import { getComponentDefinition } from '../../content/virtualLab/componentRegistry';
import { readNumericParam } from '../../content/virtualLab/experiments/measurementHelpers';
import type {
  VirtualComponentInstance,
  VirtualConnection,
} from '../../types/virtualLab';
import type {
  CommunicationLinkPath,
  CommunicationLinkStage,
  CumulativeLinkBudget,
  LinkAnalysisDiagnostic,
  LinkBottleneckFinding,
  LinkPerformanceSummary,
  StageDependencyInfo,
  StagePerformanceMetrics,
} from '../../types/virtualLabLinkAnalysis';
import type { MeasurementQuality } from '../../types/virtualLabMeasurements';
import type {
  ComponentNodeOutput,
  NumericalSignal,
  VirtualLabSimulationResult,
} from '../../types/virtualLabSimulation';
import { analyzeCircuitGraph } from './circuitGraph';
import {
  computeImpedanceMatching,
  computePhysicalPower,
  resolveNodeImpedanceContext,
} from './impedanceModel';
import {
  analyzeAmModulation,
  analyzeDsbScModulation,
  analyzeFilterResponse,
  analyzeFmModulation,
  analyzeLinkPerformance,
  analyzeSsbModulation,
  computeExtendedSignalMetrics,
  powerRatioToDb,
  voltageRatioToDb,
} from './measurementEngine';
import { analyzeLinkNoiseFigure } from './noiseModel';

// ── Stage Classification Sets ────────────────────────────────────────

const PASSIVE_PROBE_TYPES = new Set(['oscilloscope', 'spectrum-analyzer']);
const NON_LINEAR_STAGE_TYPES = new Set([
  'am-modulator',
  'dsb-sc-modulator',
  'ssb-modulator',
  'fm-modulator',
  'pm-modulator',
  'envelope-detector',
  'coherent-demodulator',
]);
const AUX_INPUT_TERMINAL_IDS = new Set(['carrier-in', 'lo-in']);
const SOURCE_TYPES = new Set(['sine-source', 'multi-tone-source', 'carrier-oscillator']);

const MAX_ENUMERATED_PATHS = 24;

// ── Path Identification (Reusing circuitGraph.ts) ────────────────────

/**
 * Enumerates valid acyclic directed paths from signal source/root nodes to
 * receiver/output sink nodes using the existing circuit graph analyzer.
 * Auxiliary LO/carrier feeds into modulators are tracked as stage dependencies
 * rather than duplicated as competing primary paths unless no primary feed exists.
 */
export function identifyCommunicationPaths(
  components: readonly VirtualComponentInstance[],
  connections: readonly VirtualConnection[]
): {
  paths: CommunicationLinkPath[];
  diagnostics: LinkAnalysisDiagnostic[];
} {
  const graph = analyzeCircuitGraph(components, connections);
  const compMap = new Map(components.map((c) => [c.id, c]));
  const diagnostics: LinkAnalysisDiagnostic[] = [];

  if (graph.hasCycles) {
    for (const cycle of graph.cycles) {
      diagnostics.push({
        id: `link-diag-${cycle.id}`,
        severity: 'error',
        code: 'unsupported-feedback',
        title: 'Unsupported feedback loop',
        detail: cycle.reason,
        componentIds: cycle.componentIds,
        connectionIds: cycle.connectionIds,
      });
    }
  }

  if (graph.disconnectedComponentIds.length > 0 && components.length > 1) {
    diagnostics.push({
      id: 'link-diag-disconnected',
      severity: 'info',
      code: 'disconnected-components',
      title: `${graph.disconnectedComponentIds.length} disconnected component${graph.disconnectedComponentIds.length === 1 ? '' : 's'}`,
      detail: `Excluded from link paths: ${graph.disconnectedComponentIds
        .map((id) => compMap.get(id)?.displayName ?? id)
        .join(', ')}.`,
      componentIds: graph.disconnectedComponentIds,
      connectionIds: [],
    });
  }

  for (const missing of graph.incompleteRequiredInputs) {
    diagnostics.push({
      id: `link-diag-missing-${missing.componentId}-${missing.terminalId}`,
      severity: 'warning',
      code: 'incomplete-required-input',
      title: `Missing input: ${missing.componentName}`,
      detail: `Required terminal "${missing.terminalName}" is unconnected.`,
      componentIds: [missing.componentId],
      connectionIds: [],
    });
  }

  const validConnections = connections.filter(
    (c) => compMap.has(c.sourceComponentId) && compMap.has(c.targetComponentId)
  );
  const cyclicNodeSet = new Set(graph.cycles.flatMap((c) => c.componentIds));

  // Build outgoing adjacency (exclude pure aux LO/carrier edges if target has a primary input)
  const hasPrimaryIncoming = new Set<string>();
  for (const c of validConnections) {
    if (!AUX_INPUT_TERMINAL_IDS.has(c.targetTerminalId)) {
      hasPrimaryIncoming.add(c.targetComponentId);
    }
  }

  const outgoing = new Map<string, VirtualConnection[]>();
  const incomingCount = new Map<string, number>();
  for (const comp of components) {
    outgoing.set(comp.id, []);
    incomingCount.set(comp.id, 0);
  }
  for (const conn of validConnections) {
    // Skip edges that are strictly secondary carrier/LO feeds into a modulator that already has a primary feed
    const isAuxFeed =
      AUX_INPUT_TERMINAL_IDS.has(conn.targetTerminalId) &&
      hasPrimaryIncoming.has(conn.targetComponentId);
    if (!isAuxFeed) {
      outgoing.get(conn.sourceComponentId)!.push(conn);
      incomingCount.set(
        conn.targetComponentId,
        (incomingCount.get(conn.targetComponentId) ?? 0) + 1
      );
    }
  }

  // Branching nodes from graph analysis
  const branchingSourceIds = new Set(graph.branchingOutputs.map((b) => b.componentId));

  // Identify root nodes (in-degree 0 with at least one outgoing non-aux edge)
  const roots = components
    .filter((c) => (incomingCount.get(c.id) ?? 0) === 0 && (outgoing.get(c.id)?.length ?? 0) > 0)
    .sort((a, b) => {
      // Prefer genuine signal sources first, then stable ID order
      const aSrc = SOURCE_TYPES.has(a.definitionType) ? 0 : 1;
      const bSrc = SOURCE_TYPES.has(b.definitionType) ? 0 : 1;
      return aSrc !== bSrc ? aSrc - bSrc : a.id.localeCompare(b.id);
    });

  // Collect all incoming connections per component for multi-input metadata
  const allIncomingCount = new Map<string, number>();
  for (const conn of validConnections) {
    allIncomingCount.set(
      conn.targetComponentId,
      (allIncomingCount.get(conn.targetComponentId) ?? 0) + 1
    );
  }

  const rawPaths: CommunicationLinkPath[] = [];

  const dfs = (nodeId: string, nodeStack: string[], edgeStack: VirtualConnection[]) => {
    if (rawPaths.length >= MAX_ENUMERATED_PATHS) return;
    const outEdges = (outgoing.get(nodeId) ?? []).filter(
      (e) => !nodeStack.includes(e.targetComponentId)
    );

    if (outEdges.length === 0) {
      if (edgeStack.length >= 1) {
        const sinkComp = compMap.get(nodeId);
        const nodeNames = nodeStack.map((id) => compMap.get(id)?.displayName ?? id);
        const containsBranching = nodeStack.some((id) => branchingSourceIds.has(id));
        const containsMultiInputStage = nodeStack.some(
          (id) => (allIncomingCount.get(id) ?? 0) > 1
        );
        const hasUnsupportedFeedback = nodeStack.some((id) => cyclicNodeSet.has(id));
        const isComplete =
          sinkComp !== undefined &&
          (PASSIVE_PROBE_TYPES.has(sinkComp.definitionType) ||
            (outgoing.get(nodeId)?.length ?? 0) === 0);

        rawPaths.push({
          id: `path:${nodeStack.join('>')}::${edgeStack.map((e) => e.id).join(',')}`,
          label: nodeNames.join(' → '),
          componentIds: [...nodeStack],
          nodeNames,
          connectionIds: edgeStack.map((e) => e.id),
          sourceComponentId: nodeStack[0],
          sinkComponentId: nodeId,
          isComplete,
          containsBranching,
          containsMultiInputStage,
          hasUnsupportedFeedback,
          stageCount: edgeStack.length,
        });
      }
      return;
    }

    for (const edge of outEdges) {
      if (cyclicNodeSet.has(edge.sourceComponentId) && cyclicNodeSet.has(edge.targetComponentId)) {
        // Stop traversal inside unsupported feedback cycles
        continue;
      }
      nodeStack.push(edge.targetComponentId);
      edgeStack.push(edge);
      dfs(edge.targetComponentId, nodeStack, edgeStack);
      edgeStack.pop();
      nodeStack.pop();
    }
  };

  for (const root of roots) {
    dfs(root.id, [root.id], []);
  }

  // Deterministic ordering: longest paths ending in instruments first, then ID
  rawPaths.sort((a, b) => {
    const aSinkProbe = PASSIVE_PROBE_TYPES.has(compMap.get(a.sinkComponentId)?.definitionType ?? '')
      ? 0
      : 1;
    const bSinkProbe = PASSIVE_PROBE_TYPES.has(compMap.get(b.sinkComponentId)?.definitionType ?? '')
      ? 0
      : 1;
    if (aSinkProbe !== bSinkProbe) return aSinkProbe - bSinkProbe;
    if (b.stageCount !== a.stageCount) return b.stageCount - a.stageCount;
    return a.id.localeCompare(b.id);
  });

  if (rawPaths.length === 0) {
    diagnostics.push({
      id: 'link-diag-no-path',
      severity: 'info',
      code: 'no-complete-path',
      title: 'No connected signal path found',
      detail: 'Wire at least one signal source to a downstream stage or measurement instrument to run multi-stage link analysis.',
      componentIds: [],
      connectionIds: [],
    });
  } else if (rawPaths.length > 1) {
    diagnostics.push({
      id: 'link-diag-multi-path',
      severity: 'info',
      code: 'multiple-paths',
      title: `${rawPaths.length} valid signal paths detected`,
      detail: 'Select a specific path below to inspect its stage-by-stage performance and link budget.',
      componentIds: [],
      connectionIds: [],
    });
  }

  return { paths: rawPaths, diagnostics };
}

// ── Stage Dependency & Signal Helpers ────────────────────────────────

function buildStageDependencies(
  targetComp: VirtualComponentInstance,
  pathConnection: VirtualConnection,
  components: readonly VirtualComponentInstance[],
  connections: readonly VirtualConnection[]
): StageDependencyInfo[] {
  const def = getComponentDefinition(targetComp.definitionType);
  if (!def) return [];
  const compMap = new Map(components.map((c) => [c.id, c]));

  return def.terminals
    .filter((t) => t.direction === 'input')
    .map((term) => {
      const incoming = connections.find(
        (c) =>
          c.targetComponentId === targetComp.id && c.targetTerminalId === term.id
      );
      const src = incoming ? compMap.get(incoming.sourceComponentId) : undefined;
      let role: StageDependencyInfo['role'] = 'aux';
      if (AUX_INPUT_TERMINAL_IDS.has(term.id)) role = 'carrier-lo';
      else if (term.id === 'ch2') role = 'secondary-probe';
      else if (term.id === 'in' || term.id === 'message-in' || term.id === 'rf-in' || term.id === 'ch1') {
        role = 'primary-signal';
      }
      return {
        terminalId: term.id,
        terminalName: term.name,
        sourceComponentId: src?.id ?? null,
        sourceComponentName: src?.displayName ?? null,
        isPathInput: incoming?.id === pathConnection.id,
        role,
      };
    });
}

function getSignalEnteringTarget(
  srcNode: ComponentNodeOutput,
  dstNode: ComponentNodeOutput,
  conn: VirtualConnection
): NumericalSignal | null {
  return (
    dstNode.inputSignals[conn.targetTerminalId] ??
    srcNode.terminals[conn.sourceTerminalId] ??
    srcNode.primarySignal
  );
}

function getSignalExitingTarget(
  dstNode: ComponentNodeOutput,
  conn: VirtualConnection
): NumericalSignal | null {
  if (PASSIVE_PROBE_TYPES.has(dstNode.definitionType)) {
    return dstNode.inputSignals[conn.targetTerminalId] ?? dstNode.primarySignal;
  }
  return dstNode.primarySignal;
}

function summarizeModulationForStage(
  comp: VirtualComponentInstance,
  inputSig: NumericalSignal | null,
  outputSig: NumericalSignal | null,
  dstNode: ComponentNodeOutput
): { summary: string | null; amOvermodulated?: boolean; carrierSuppDb?: number | null; ssbRejectDb?: number | null } {
  if (!outputSig) return { summary: null };

  if (comp.definitionType === 'am-modulator') {
    const am = analyzeAmModulation(outputSig, dstNode.spectrum, comp);
    const mu = am.modulationIndexMeasured;
    const eff = am.measuredEfficiencyPct;
    return {
      summary: `AM: μ = ${mu !== null ? mu.toFixed(2) : '—'}, η = ${eff !== null ? `${eff.toFixed(1)}%` : '—'}${am.isOvermodulated ? ' (overmod)' : ''}`,
      amOvermodulated: am.isOvermodulated,
    };
  }
  if (comp.definitionType === 'dsb-sc-modulator') {
    const dsb = analyzeDsbScModulation(outputSig, dstNode.spectrum, comp);
    return {
      summary: `DSB-SC: carrier supp. = ${dsb.carrierSuppressionDb !== null ? `${dsb.carrierSuppressionDb.toFixed(1)} dB` : '—'}`,
      carrierSuppDb: dsb.carrierSuppressionDb,
    };
  }
  if (comp.definitionType === 'ssb-modulator') {
    const ssb = analyzeSsbModulation(outputSig, dstNode.spectrum, comp);
    return {
      summary: `SSB (${ssb.targetSideband.toUpperCase()}): rej. = ${ssb.unwantedSidebandRejectionDb !== null ? `${ssb.unwantedSidebandRejectionDb.toFixed(1)} dB` : '—'}`,
      ssbRejectDb: ssb.unwantedSidebandRejectionDb,
    };
  }
  if (comp.definitionType === 'fm-modulator') {
    const fm = analyzeFmModulation(outputSig, dstNode.spectrum, comp, inputSig);
    return {
      summary: `FM: Δf = ${fm.measuredPeakDeviationHz !== null ? `${fm.measuredPeakDeviationHz.toFixed(1)} Hz` : '—'}, BW_C = ${fm.carsonBandwidthHz !== null ? `${Math.round(fm.carsonBandwidthHz)} Hz` : '—'}`,
    };
  }
  if (comp.definitionType === 'pm-modulator') {
    const kp = readNumericParam(comp.params, 'phaseSensitivityRadPerV', 1);
    return { summary: `PM: kp = ${kp.toFixed(2)} rad/V` };
  }
  if (comp.definitionType === 'envelope-detector') {
    return { summary: 'Envelope detection (non-linear rectification + RC LPF)' };
  }
  if (comp.definitionType === 'coherent-demodulator') {
    const loPhase = readNumericParam(comp.params, 'loPhaseDeg', 0);
    const lpf = readNumericParam(comp.params, 'lpfCutoffHz', 120);
    return { summary: `Coherent mix (Δφ_LO = ${loPhase}°, LPF = ${lpf} Hz)` };
  }
  return { summary: null };
}

// ── Main Multi-Stage Link Analyzer ───────────────────────────────────

export function analyzeMultiStageLink(params: {
  components: readonly VirtualComponentInstance[];
  connections: readonly VirtualConnection[];
  simulationResult: VirtualLabSimulationResult | null;
  selectedPathId?: string | null;
}): LinkPerformanceSummary {
  const { components, connections, simulationResult, selectedPathId } = params;
  const { paths, diagnostics } = identifyCommunicationPaths(components, connections);

  if (!simulationResult || simulationResult.status !== 'ok') {
    diagnostics.push({
      id: 'link-diag-no-sim',
      severity: 'info',
      code: 'missing-simulation',
      title: 'Simulation results required',
      detail: 'Run the simulation to populate numerical stage measurements, link budget, and bottleneck findings.',
      componentIds: [],
      connectionIds: [],
    });
    const chosen = selectedPathId
      ? paths.find((p) => p.id === selectedPathId) ?? paths[0] ?? null
      : paths[0] ?? null;
    return {
      selectedPath: chosen,
      availablePaths: paths,
      requiresPathSelection: paths.length > 1,
      stages: [],
      budget: null,
      bottlenecks: [],
      diagnostics,
      hasValidMultiStageLink: false,
      assumptions: [
        'Run the circuit simulation to calculate stage-by-stage and end-to-end metrics from real numerical signals.',
      ],
    };
  }

  const selectedPath =
    (selectedPathId ? paths.find((p) => p.id === selectedPathId) : null) ??
    paths[0] ??
    null;

  if (!selectedPath) {
    return {
      selectedPath: null,
      availablePaths: paths,
      requiresPathSelection: false,
      stages: [],
      budget: null,
      bottlenecks: [],
      diagnostics,
      hasValidMultiStageLink: false,
      assumptions: [],
    };
  }

  const compMap = new Map(components.map((c) => [c.id, c]));
  const connMap = new Map(connections.map((c) => [c.id, c]));

  const stages: CommunicationLinkStage[] = [];
  const bottlenecks: LinkBottleneckFinding[] = [];
  const seenAwgnIds = new Set<string>();
  const stageAssumptions: string[] = [
    'Normalized power values use V² mean-square units. Physical power (W) is reported only when explicit positive resistance R (Ω) is configured.',
    'Additive dB gain summation includes only linear single-input stages; modulators, detectors, and passive probes are excluded from additive gain totals.',
    'Noise variance is tracked per unique AWGN channel node without double-counting upstream noise.',
  ];

  let additiveLinearGainDb = 0;
  let additiveLinearPowerGainDb = 0;
  let linearStageCount = 0;
  let hasNonLinearStages = false;
  let hasSampleRateMismatch = false;
  let channelAttenuationDb = 0;
  let hasAttenuatorStage = false;
  let totalInjectedNoisePowerV2 = 0;
  let awgnStageCount = 0;
  let totalDelayMs = 0;
  let tightestFilterBwHz: number | null = null;
  let tightestFilterLabel: string | null = null;

  for (let i = 0; i < selectedPath.connectionIds.length; i++) {
    const connId = selectedPath.connectionIds[i];
    const conn = connMap.get(connId);
    if (!conn) continue;

    const srcComp = compMap.get(conn.sourceComponentId);
    const dstComp = compMap.get(conn.targetComponentId);
    const srcNode = simulationResult.nodeOutputs[conn.sourceComponentId];
    const dstNode = simulationResult.nodeOutputs[conn.targetComponentId];
    if (!srcComp || !dstComp || !srcNode || !dstNode) continue;

    const dependencies = buildStageDependencies(dstComp, conn, components, connections);
    const hasMultipleConnectedInputs =
      dependencies.filter((d) => d.sourceComponentId !== null).length > 1;
    const isPassiveProbe = PASSIVE_PROBE_TYPES.has(dstComp.definitionType);
    const isNonLinear = NON_LINEAR_STAGE_TYPES.has(dstComp.definitionType);
    if (isNonLinear) hasNonLinearStages = true;

    const inputSig = getSignalEnteringTarget(srcNode, dstNode, conn);
    const outputSig = getSignalExitingTarget(dstNode, conn);

    const srcImpCtx = resolveNodeImpedanceContext(srcComp.id, components, connections);
    const dstImpCtx = resolveNodeImpedanceContext(dstComp.id, components, connections);

    const inMetrics = inputSig
      ? computeExtendedSignalMetrics(inputSig, srcImpCtx.activePowerImpedanceOhm)
      : null;
    const outMetrics = outputSig
      ? computeExtendedSignalMetrics(outputSig, dstImpCtx.activePowerImpedanceOhm)
      : null;

    const inPhysPower =
      inMetrics && srcImpCtx.activePowerImpedanceOhm !== null
        ? computePhysicalPower(
            inMetrics.rmsV,
            srcImpCtx.activePowerImpedanceOhm,
            srcImpCtx.activePowerImpedanceRole ?? 'reference'
          )
        : null;
    const outPhysPower =
      outMetrics && dstImpCtx.activePowerImpedanceOhm !== null
        ? computePhysicalPower(
            outMetrics.rmsV,
            dstImpCtx.activePowerImpedanceOhm,
            dstImpCtx.activePowerImpedanceRole ?? 'reference'
          )
        : null;

    // Reuse existing link comparison for delay-aligned RMS gain & SNR delta
    const linkPerf = isPassiveProbe
      ? null
      : analyzeLinkPerformance(srcNode, dstNode);

    const sampleRateCompatible =
      inputSig && outputSig
        ? Math.abs(inputSig.sampleRateHz - outputSig.sampleRateHz) < 1e-6
        : false;
    if (!sampleRateCompatible && inputSig && outputSig) {
      hasSampleRateMismatch = true;
      diagnostics.push({
        id: `link-diag-fs-${conn.id}`,
        severity: 'warning',
        code: 'sample-rate-mismatch',
        title: `Sample rate mismatch at ${dstComp.displayName}`,
        detail: `${srcComp.displayName} (${inputSig.sampleRateHz} Hz) → ${dstComp.displayName} (${outputSig.sampleRateHz} Hz).`,
        componentIds: [srcComp.id, dstComp.id],
        connectionIds: [conn.id],
      });
    }

    const warnings: string[] = [];
    if (linkPerf?.warnings) warnings.push(...linkPerf.warnings);

    let voltageGainRatio: number | null = null;
    let voltageGainDb: number | null = null;
    let voltageAttenuationDb: number | null = null;
    let powerRatioDb: number | null = null;

    if (isPassiveProbe) {
      voltageGainRatio = 1;
      voltageGainDb = 0;
      voltageAttenuationDb = 0;
      powerRatioDb = 0;
    } else if (linkPerf?.available && sampleRateCompatible) {
      voltageGainRatio = linkPerf.voltageGainRatio;
      voltageGainDb = linkPerf.voltageGainDb;
      voltageAttenuationDb = linkPerf.attenuationDb;
      // Power ratio in dB accounts for impedance difference if both are explicitly configured
      if (inPhysPower && outPhysPower && inPhysPower.powerW > 1e-18 && outPhysPower.powerW > 1e-18) {
        powerRatioDb = powerRatioToDb(outPhysPower.powerW / inPhysPower.powerW);
      } else {
        powerRatioDb = linkPerf.powerRatioDb;
      }
    }

    const appliedDelayMs = isPassiveProbe ? 0 : linkPerf?.appliedDelayMs ?? 0;
    totalDelayMs += appliedDelayMs;

    // Noise injection tracking — strictly deduplicated per AWGN component ID
    let injectedNoisePowerV2: number | null = null;
    if (
      dstComp.definitionType === 'awgn-channel' &&
      outputSig?.metadata.injectedNoisePower !== undefined &&
      !seenAwgnIds.has(dstComp.id)
    ) {
      seenAwgnIds.add(dstComp.id);
      injectedNoisePowerV2 = outputSig.metadata.injectedNoisePower;
      totalInjectedNoisePowerV2 += injectedNoisePowerV2;
      awgnStageCount += 1;
    }

    // Filter response & bandwidth limits
    let filterPassbandAttenuationDb: number | null = null;
    let filterStopbandAttenuationDb: number | null = null;
    let filterCutoffOrCenterHz: number | null = null;
    let filterBandwidthHz: number | null = null;

    if (
      (dstComp.definitionType === 'lowpass-filter' ||
        dstComp.definitionType === 'bandpass-filter') &&
      inputSig &&
      outputSig
    ) {
      const fResp = analyzeFilterResponse(inputSig, outputSig, dstComp);
      filterPassbandAttenuationDb = fResp.passbandAttenuationDb;
      filterStopbandAttenuationDb = fResp.stopbandAttenuationDb;
      filterCutoffOrCenterHz = fResp.cutoffOrCenterHz;
      filterBandwidthHz = fResp.bandwidthHz ?? fResp.cutoffOrCenterHz;
      warnings.push(...fResp.warnings);

      if (
        filterBandwidthHz !== null &&
        (tightestFilterBwHz === null || filterBandwidthHz < tightestFilterBwHz)
      ) {
        tightestFilterBwHz = filterBandwidthHz;
        tightestFilterLabel = `${dstComp.displayName} (${fResp.filterType === 'lowpass' ? `fc = ${filterCutoffOrCenterHz}` : `BW = ${filterBandwidthHz}`} Hz)`;
      }

      if (filterStopbandAttenuationDb !== null && filterStopbandAttenuationDb >= 12) {
        bottlenecks.push({
          id: `bn-filter-rej-${dstComp.id}`,
          kind: 'filter-rejection',
          severity: 'info',
          stageId: `stage:${conn.id}`,
          componentId: dstComp.id,
          componentName: dstComp.displayName,
          title: `Strong stopband rejection (${filterStopbandAttenuationDb.toFixed(1)} dB)`,
          measuredValueLabel: `${filterStopbandAttenuationDb.toFixed(1)} dB stopband loss`,
          whyItMatters:
            'Out-of-band energy is strongly attenuated; verify desired signal components lie inside the passband.',
          calculationNote: 'Measured from input vs output FFT tone bins via −20 log₁₀(|Y(f_s)| / |X(f_s)|).',
          confidence: 'approximate',
        });
      }
      if (filterPassbandAttenuationDb !== null && filterPassbandAttenuationDb >= 1.5) {
        bottlenecks.push({
          id: `bn-filter-droop-${dstComp.id}`,
          kind: 'attenuation',
          severity: 'medium',
          stageId: `stage:${conn.id}`,
          componentId: dstComp.id,
          componentName: dstComp.displayName,
          title: `Passband insertion loss (${filterPassbandAttenuationDb.toFixed(2)} dB)`,
          measuredValueLabel: `${filterPassbandAttenuationDb.toFixed(2)} dB droop`,
          whyItMatters:
            'A tone inside the nominal passband experiences measurable attenuation near the filter edge or during startup transient.',
          calculationNote: 'Measured from input vs output FFT tone bins via −20 log₁₀(|Y(f_p)| / |X(f_p)|).',
          confidence: 'approximate',
        });
      }
    }

    // Modulation-specific metrics & bottleneck checks
    const modInfo = summarizeModulationForStage(dstComp, inputSig, outputSig, dstNode);
    if (modInfo.amOvermodulated) {
      bottlenecks.push({
        id: `bn-am-overmod-${dstComp.id}`,
        kind: 'modulation-distortion',
        severity: 'high',
        stageId: `stage:${conn.id}`,
        componentId: dstComp.id,
        componentName: dstComp.displayName,
        title: 'AM overmodulation detected (μ > 1)',
        measuredValueLabel: modInfo.summary ?? 'μ > 1.0',
        whyItMatters:
          'Envelope phase reversals prevent distortion-free recovery with a simple envelope detector.',
        calculationNote: 'Estimated from AM carrier and sideband spectral tone amplitudes.',
        confidence: 'guidance',
      });
    }
    if (
      modInfo.carrierSuppDb !== undefined &&
      modInfo.carrierSuppDb !== null &&
      modInfo.carrierSuppDb < 20
    ) {
      bottlenecks.push({
        id: `bn-dsb-carrier-${dstComp.id}`,
        kind: 'carrier-suppression',
        severity: 'medium',
        stageId: `stage:${conn.id}`,
        componentId: dstComp.id,
        componentName: dstComp.displayName,
        title: 'Low DSB-SC carrier suppression',
        measuredValueLabel: `${modInfo.carrierSuppDb.toFixed(1)} dB`,
        whyItMatters:
          'Residual carrier wastes transmitter power without carrying baseband message information (educational guideline: > 20 dB).',
        calculationNote: '10 log₁₀(P_sidebands / P_residual_carrier) from FFT spectrum.',
        confidence: 'guidance',
      });
    }
    if (
      modInfo.ssbRejectDb !== undefined &&
      modInfo.ssbRejectDb !== null &&
      modInfo.ssbRejectDb < 20
    ) {
      bottlenecks.push({
        id: `bn-ssb-rej-${dstComp.id}`,
        kind: 'carrier-suppression',
        severity: 'medium',
        stageId: `stage:${conn.id}`,
        componentId: dstComp.id,
        componentName: dstComp.displayName,
        title: 'Moderate SSB unwanted-sideband rejection',
        measuredValueLabel: `${modInfo.ssbRejectDb.toFixed(1)} dB`,
        whyItMatters:
          'Residual unwanted sideband power degrades spectral efficiency and adjacent-channel cleanliness (educational guideline: > 20 dB).',
        calculationNote: '10 log₁₀(P_desired / P_unwanted) from FFT spectrum.',
        confidence: 'guidance',
      });
    }

    // Impedance mismatch bottleneck (real-resistance only)
    if (dstImpCtx.referenceImpedanceOhm !== null && dstImpCtx.loadImpedanceOhm !== null) {
      const match = computeImpedanceMatching(
        dstImpCtx.referenceImpedanceOhm,
        dstImpCtx.loadImpedanceOhm
      );
      if (match && match.reflectionMagnitude > 0.1) {
        bottlenecks.push({
          id: `bn-mismatch-${dstComp.id}`,
          kind: 'impedance-mismatch',
          severity: match.reflectionMagnitude >= 0.3 ? 'medium' : 'info',
          stageId: `stage:${conn.id}`,
          componentId: dstComp.id,
          componentName: dstComp.displayName,
          title: `Resistive impedance mismatch (|Γ| = ${match.reflectionMagnitude.toFixed(2)})`,
          measuredValueLabel: `ML = ${match.mismatchLossDb.toFixed(3)} dB`,
          whyItMatters:
            'Mismatch between R_0 and R_L reduces power transfer and produces reflections on physical lines.',
          calculationNote: `Γ = (R_L − R_0)/(R_L + R_0) with R_0 = ${match.referenceImpedanceOhm} Ω, R_L = ${match.loadImpedanceOhm} Ω (X = 0).`,
          confidence: 'exact',
        });
      }
    }

    // Accumulate linear-only cascade gains
    const isLinearCascadeStage = !isPassiveProbe && !isNonLinear && sampleRateCompatible;
    let linearCascadeNote = '';
    if (isPassiveProbe) {
      linearCascadeNote = 'Passive measurement probe — does not alter signal or contribute cascade gain/noise.';
    } else if (isNonLinear) {
      linearCascadeNote = hasMultipleConnectedInputs
        ? 'Multi-input non-linear/frequency-translating stage; excluded from additive dB gain totals.'
        : 'Non-linear or frequency-translating stage; excluded from additive dB gain totals.';
    } else if (!sampleRateCompatible) {
      linearCascadeNote = 'Incompatible sample rates — excluded from additive dB gain totals.';
    } else {
      linearCascadeNote = 'Linear cascade stage included in additive dB budget.';
      if (voltageGainDb !== null) {
        additiveLinearGainDb += voltageGainDb;
        linearStageCount += 1;
      }
      if (powerRatioDb !== null) {
        additiveLinearPowerGainDb += powerRatioDb;
      }
      if (dstComp.definitionType === 'attenuator-channel' && voltageAttenuationDb !== null) {
        channelAttenuationDb += Math.max(0, voltageAttenuationDb);
        hasAttenuatorStage = true;
      }
    }

    if (hasMultipleConnectedInputs && !isPassiveProbe) {
      diagnostics.push({
        id: `link-diag-multi-in-${dstComp.id}`,
        severity: 'info',
        code: 'multi-input-stage',
        title: `Multi-input stage: ${dstComp.displayName}`,
        detail: 'Actual input terminal dependencies (primary + carrier/LO) are recorded separately.',
        componentIds: [dstComp.id],
        connectionIds: [conn.id],
      });
    }

    const inputSnrDb = isPassiveProbe
      ? inMetrics?.snrDb ?? null
      : linkPerf?.inputSnrDb ?? inMetrics?.snrDb ?? null;
    const outputSnrDb = isPassiveProbe
      ? outMetrics?.snrDb ?? null
      : linkPerf?.outputSnrDb ?? outMetrics?.snrDb ?? null;
    const snrDeltaDb =
      inputSnrDb !== null && outputSnrDb !== null ? outputSnrDb - inputSnrDb : null;

    if (injectedNoisePowerV2 !== null && injectedNoisePowerV2 > 1e-15) {
      const targetSnr = readNumericParam(dstComp.params, 'snrDb', 10);
      bottlenecks.push({
        id: `bn-noise-${dstComp.id}`,
        kind: 'noise-injection',
        severity: targetSnr < 10 ? 'high' : targetSnr < 20 ? 'medium' : 'info',
        stageId: `stage:${conn.id}`,
        componentId: dstComp.id,
        componentName: dstComp.displayName,
        title: `AWGN noise injection (target ${targetSnr.toFixed(1)} dB SNR)`,
        measuredValueLabel:
          outputSnrDb !== null
            ? `SNR_out = ${outputSnrDb.toFixed(1)} dB`
            : `σ² = ${injectedNoisePowerV2.toExponential(2)} V²`,
        whyItMatters:
          'Additive Gaussian channel noise lowers output SNR and raises the spectral noise floor.',
        calculationNote: `Injected noise variance σ² = ${injectedNoisePowerV2.toExponential(3)} V² (deduplicated per AWGN block).`,
        confidence: 'exact',
      });
    }

    let quality: MeasurementQuality = 'precise';
    if (!inputSig || !outputSig || !sampleRateCompatible) quality = 'unavailable';
    else if (isNonLinear || (linkPerf?.transientSkippedSamples ?? 0) > 0) quality = 'approximate';
    else if (isPassiveProbe) quality = 'exact';

    const metrics: StagePerformanceMetrics = {
      inputRmsV: inMetrics?.rmsV ?? null,
      outputRmsV: outMetrics?.rmsV ?? null,
      inputPeakV: inMetrics?.peakAmplitudeV ?? null,
      outputPeakV: outMetrics?.peakAmplitudeV ?? null,
      voltageGainRatio,
      voltageGainDb,
      voltageAttenuationDb,
      powerRatioDb,
      normalizedInputPowerV2: inMetrics?.normalizedPowerV2 ?? null,
      normalizedOutputPowerV2: outMetrics?.normalizedPowerV2 ?? null,
      inputPhysicalPowerW: inPhysPower?.powerW ?? null,
      outputPhysicalPowerW: outPhysPower?.powerW ?? null,
      inputImpedanceOhm: srcImpCtx.activePowerImpedanceOhm,
      outputImpedanceOhm: dstImpCtx.activePowerImpedanceOhm,
      inputSnrDb,
      outputSnrDb,
      snrDeltaDb,
      injectedNoisePowerV2,
      occupiedBandwidthHz: outputSig ? dstNode.spectrum.occupiedBandwidthHz : null,
      filterPassbandAttenuationDb,
      filterStopbandAttenuationDb,
      filterCutoffOrCenterHz,
      filterBandwidthHz,
      modulationSummary: modInfo.summary,
      appliedDelayMs,
      alignedSampleOffset: linkPerf?.alignedSampleOffset ?? 0,
      sampleRateCompatible,
      isLinearCascadeStage,
      isPassiveProbe,
      linearCascadeNote,
    };

    stages.push({
      index: i,
      id: `stage:${conn.id}`,
      connectionId: conn.id,
      sourceComponentId: srcComp.id,
      sourceComponentName: srcComp.displayName,
      sourceType: srcComp.definitionType,
      sourceTerminalId: conn.sourceTerminalId,
      targetComponentId: dstComp.id,
      targetComponentName: dstComp.displayName,
      targetType: dstComp.definitionType,
      targetTerminalId: conn.targetTerminalId,
      signalDomain: inputSig?.domain ?? outputSig?.domain ?? 'any',
      dependencies,
      metrics,
      quality,
      warnings: Array.from(new Set(warnings)),
    });
  }

  // Highlight largest measured attenuation stage across linear non-probe stages
  let worstAttenStage: CommunicationLinkStage | null = null;
  for (const s of stages) {
    if (
      !s.metrics.isPassiveProbe &&
      s.metrics.voltageAttenuationDb !== null &&
      s.metrics.voltageAttenuationDb > 0.5 &&
      (!worstAttenStage ||
        s.metrics.voltageAttenuationDb > (worstAttenStage.metrics.voltageAttenuationDb ?? -Infinity))
    ) {
      worstAttenStage = s;
    }
  }
  if (worstAttenStage && worstAttenStage.metrics.voltageAttenuationDb !== null) {
    bottlenecks.push({
      id: `bn-max-atten-${worstAttenStage.targetComponentId}`,
      kind: 'attenuation',
      severity: worstAttenStage.metrics.voltageAttenuationDb >= 10 ? 'high' : 'medium',
      stageId: worstAttenStage.id,
      componentId: worstAttenStage.targetComponentId,
      componentName: worstAttenStage.targetComponentName,
      title: `Largest stage attenuation (${worstAttenStage.metrics.voltageAttenuationDb.toFixed(2)} dB)`,
      measuredValueLabel: `−${worstAttenStage.metrics.voltageAttenuationDb.toFixed(2)} dB`,
      whyItMatters:
        'This stage introduces the largest signal level reduction along the selected path.',
      calculationNote: `−20 log₁₀(V_out,rms / V_in,rms) comparing ${worstAttenStage.sourceComponentName} → ${worstAttenStage.targetComponentName}.`,
      confidence: worstAttenStage.metrics.isLinearCascadeStage ? 'exact' : 'approximate',
    });
  }

  // Highlight largest SNR degradation stage (only when both in & out SNR exist and drop > 0.5 dB)
  let worstSnrStage: CommunicationLinkStage | null = null;
  for (const s of stages) {
    if (
      !s.metrics.isPassiveProbe &&
      s.metrics.snrDeltaDb !== null &&
      s.metrics.snrDeltaDb < -0.5 &&
      (!worstSnrStage || s.metrics.snrDeltaDb < (worstSnrStage.metrics.snrDeltaDb ?? Infinity))
    ) {
      worstSnrStage = s;
    }
  }
  if (worstSnrStage && worstSnrStage.metrics.snrDeltaDb !== null) {
    bottlenecks.push({
      id: `bn-max-snr-drop-${worstSnrStage.targetComponentId}`,
      kind: 'snr-degradation',
      severity: worstSnrStage.metrics.snrDeltaDb <= -6 ? 'high' : 'medium',
      stageId: worstSnrStage.id,
      componentId: worstSnrStage.targetComponentId,
      componentName: worstSnrStage.targetComponentName,
      title: `Largest SNR degradation (${worstSnrStage.metrics.snrDeltaDb.toFixed(1)} dB)`,
      measuredValueLabel: `${worstSnrStage.metrics.snrDeltaDb.toFixed(1)} dB ΔSNR`,
      whyItMatters:
        'Signal-to-noise ratio drops most sharply across this stage, constraining receiver fidelity.',
      calculationNote: 'ΔSNR = SNR_out − SNR_in from measured stage input/output signals.',
      confidence: 'approximate',
    });
  }

  // Add tightest bandwidth limit finding when filter exists
  if (tightestFilterBwHz !== null && tightestFilterLabel) {
    bottlenecks.push({
      id: 'bn-bw-limit',
      kind: 'bandwidth-limit',
      severity: 'info',
      stageId: null,
      componentId: selectedPath.sinkComponentId,
      componentName: tightestFilterLabel,
      title: `Link bandwidth constrained by ${tightestFilterLabel}`,
      measuredValueLabel: `${tightestFilterBwHz.toFixed(1)} Hz`,
      whyItMatters:
        'The narrowest filter stage sets the nominal upper bound on signal bandwidth passing end-to-end.',
      calculationNote: 'Minimum nominal cutoff (LPF) or passband bandwidth (BPF) along the selected path.',
      confidence: 'exact',
    });
  }

  // Sort bottlenecks: high -> medium -> info
  const sevRank = { high: 0, medium: 1, info: 2 };
  bottlenecks.sort((a, b) => sevRank[a.severity] - sevRank[b.severity]);

  if (hasNonLinearStages) {
    diagnostics.push({
      id: 'link-diag-nonlinear',
      severity: 'info',
      code: 'nonlinear-cascade',
      title: 'Non-linear / frequency-translating stage in path',
      detail: 'Modulators and detectors are analyzed individually; their RMS change is excluded from additive linear dB gain summation.',
      componentIds: stages
        .filter((s) => !s.metrics.isLinearCascadeStage && !s.metrics.isPassiveProbe)
        .map((s) => s.targetComponentId),
      connectionIds: [],
    });
  }

  // Build Cumulative Link Budget from initial source node and final output node
  const initialStage = stages[0] ?? null;
  const finalStage = stages[stages.length - 1] ?? null;
  const initialRmsV = initialStage?.metrics.inputRmsV ?? null;
  const finalRmsV = finalStage?.metrics.outputRmsV ?? null;
  const initialNormP = initialStage?.metrics.normalizedInputPowerV2 ?? null;
  const finalNormP = finalStage?.metrics.normalizedOutputPowerV2 ?? null;
  const initialPhysP = initialStage?.metrics.inputPhysicalPowerW ?? null;
  const finalPhysP = finalStage?.metrics.outputPhysicalPowerW ?? null;
  const initialImp = initialStage?.metrics.inputImpedanceOhm ?? null;
  const finalImp = finalStage?.metrics.outputImpedanceOhm ?? null;

  const endToEndVoltageGainRatio =
    initialRmsV !== null && finalRmsV !== null && initialRmsV > 1e-12
      ? finalRmsV / initialRmsV
      : null;
  const endToEndVoltageGainDb =
    endToEndVoltageGainRatio !== null ? voltageRatioToDb(endToEndVoltageGainRatio) : null;
  const endToEndAttenuationDb =
    endToEndVoltageGainDb !== null ? -endToEndVoltageGainDb : null;

  const initialSnrDb = initialStage?.metrics.inputSnrDb ?? null;
  const finalSnrDb = finalStage?.metrics.outputSnrDb ?? null;
  const totalSnrDeltaDb =
    initialSnrDb !== null && finalSnrDb !== null ? finalSnrDb - initialSnrDb : null;

  const finalNode = simulationResult.nodeOutputs[selectedPath.sinkComponentId];
  const overallBandwidthHz =
    tightestFilterBwHz ?? finalNode?.spectrum.occupiedBandwidthHz ?? null;
  const bandwidthBasis =
    tightestFilterBwHz !== null
      ? `Tightest filter stage: ${tightestFilterLabel}`
      : finalNode
      ? 'Final node 99% occupied FFT bandwidth (no filter stage on path)'
      : null;

  const budgetWarnings: string[] = [];
  if (hasSampleRateMismatch) {
    budgetWarnings.push('Incompatible sample rates detected along the path; end-to-end gain summation is marked unreliable.');
  }
  if (hasNonLinearStages) {
    budgetWarnings.push('Path includes modulation/detection stages: additive linear dB gain reflects linear stages only; end-to-end RMS ratio is a direct signal comparison.');
  }
  if (awgnStageCount > 1) {
    budgetWarnings.push('Multiple AWGN channels present: summed noise variance assumes independent Gaussian noise sources.');
  }
  if (initialImp !== null && finalImp !== null && Math.abs(initialImp - finalImp) > 1e-6) {
    budgetWarnings.push(`Input (${initialImp} Ω) and output (${finalImp} Ω) impedances differ; voltage gain in dB does not equal power gain in dB.`);
  }

  const budget: CumulativeLinkBudget | null =
    stages.length > 0
      ? {
          isEndToEndGainValid: !hasSampleRateMismatch && endToEndVoltageGainDb !== null,
          hasNonLinearStages,
          hasSampleRateMismatch,
          additiveLinearGainDb: linearStageCount > 0 ? additiveLinearGainDb : null,
          additiveLinearPowerGainDb: linearStageCount > 0 ? additiveLinearPowerGainDb : null,
          endToEndVoltageGainRatio,
          endToEndVoltageGainDb,
          endToEndAttenuationDb,
          initialRmsV,
          finalRmsV,
          initialNormalizedPowerV2: initialNormP,
          finalNormalizedPowerV2: finalNormP,
          initialPhysicalPowerW: initialPhysP,
          finalPhysicalPowerW: finalPhysP,
          initialImpedanceOhm: initialImp,
          finalImpedanceOhm: finalImp,
          initialSnrDb,
          finalSnrDb,
          totalSnrDeltaDb,
          channelAttenuationDb: hasAttenuatorStage ? channelAttenuationDb : null,
          totalInjectedNoisePowerV2: awgnStageCount > 0 ? totalInjectedNoisePowerV2 : null,
          awgnStageCount,
          overallBandwidthHz,
          bandwidthBasis,
          totalDelayMs,
          assumptions: stageAssumptions,
          warnings: budgetWarnings,
        }
      : null;

  const friisNoise = analyzeLinkNoiseFigure({
    path: selectedPath,
    stages,
    components,
  });

  return {
    selectedPath,
    availablePaths: paths,
    requiresPathSelection: paths.length > 1,
    stages,
    budget,
    friisNoise,
    bottlenecks,
    diagnostics,
    hasValidMultiStageLink: stages.length >= 2 && !selectedPath.hasUnsupportedFeedback,
    assumptions: stageAssumptions,
  };
}
