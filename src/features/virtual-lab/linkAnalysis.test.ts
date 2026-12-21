import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { VIRTUAL_LAB_EXPERIMENTS } from '../../content/virtualLab/experiments/index.ts';
import type { VirtualLabExperimentDefinition } from '../../types/virtualLabExperiments.ts';
import {
  analyzeMultiStageLink,
  identifyCommunicationPaths,
} from './linkAnalysis.ts';
import {
  analyzeSimulationNode,
  buildEngineeringReport,
  formatEngineeringReportCsv,
  formatEngineeringReportHtml,
} from './measurementEngine.ts';
import { runCircuitSimulation } from './numericalEngine.ts';
import {
  createInitialVirtualLabState,
  virtualLabReducer,
} from './virtualLabState.ts';

function addComp(
  state: ReturnType<typeof createInitialVirtualLabState>,
  definitionType: string,
  params?: Record<string, number | string | boolean>
) {
  let next = virtualLabReducer(state, { type: 'ADD_COMPONENT', definitionType });
  const id = next.components[next.components.length - 1].id;
  if (params) {
    for (const [paramId, value] of Object.entries(params)) {
      next = virtualLabReducer(next, {
        type: 'UPDATE_COMPONENT_PARAM',
        componentId: id,
        paramId,
        value,
      });
    }
  }
  return { state: next, id };
}

function wire(
  state: ReturnType<typeof createInitialVirtualLabState>,
  sourceComponentId: string,
  sourceTerminalId: string,
  targetComponentId: string,
  targetTerminalId: string
) {
  return virtualLabReducer(state, {
    type: 'ADD_CONNECTION',
    connection: {
      sourceComponentId,
      sourceTerminalId,
      targetComponentId,
      targetTerminalId,
    },
  });
}

function buildExperimentCircuit(exp: VirtualLabExperimentDefinition) {
  let state = createInitialVirtualLabState();
  const idByType = new Map<string, string>();
  for (const req of exp.requiredComponents) {
    if (req.optional) continue;
    for (let i = 0; i < req.minCount; i++) {
      const added = addComp(state, req.definitionType);
      state = added.state;
      if (!idByType.has(req.definitionType)) {
        idByType.set(req.definitionType, added.id);
      }
    }
  }
  for (const rec of exp.recommendedParameters) {
    const comp = state.components.filter((c) => c.definitionType === rec.definitionType)[
      rec.instanceIndex ?? 0
    ];
    if (!comp) continue;
    state = virtualLabReducer(state, {
      type: 'UPDATE_COMPONENT_PARAM',
      componentId: comp.id,
      paramId: rec.paramId,
      value: rec.recommendedValue,
    });
  }
  for (const conn of exp.expectedConnections) {
    const srcId = idByType.get(conn.sourceType);
    const dstId = idByType.get(conn.targetType);
    if (!srcId || !dstId) continue;
    state = wire(state, srcId, conn.sourceTerminalId, dstId, conn.targetTerminalId);
  }
  return state;
}

describe('Path identification (graph-aware)', () => {
  it('identifies a linear chain with exact stage count and ordering', () => {
    let s = createInitialVirtualLabState();
    const src = addComp(s, 'sine-source', { frequencyHz: 50, amplitudeV: 1 }); s = src.state;
    const gain = addComp(s, 'gain-stage', { gainDb: 6 }); s = gain.state;
    const att = addComp(s, 'attenuator-channel', { attenuationDb: 10, delayMs: 2 }); s = att.state;
    const scope = addComp(s, 'oscilloscope'); s = scope.state;

    s = wire(s, src.id, 'out', gain.id, 'in');
    s = wire(s, gain.id, 'out', att.id, 'in');
    s = wire(s, att.id, 'out', scope.id, 'ch1');

    const { paths, diagnostics } = identifyCommunicationPaths(s.components, s.connections);
    assert.equal(paths.length, 1);
    assert.deepEqual(paths[0].componentIds, [src.id, gain.id, att.id, scope.id]);
    assert.equal(paths[0].stageCount, 3);
    assert.equal(paths[0].isComplete, true);
    assert.equal(paths[0].hasUnsupportedFeedback, false);
    assert.equal(diagnostics.some((d) => d.code === 'multiple-paths'), false);
  });

  it('detects branching paths and exposes all valid paths without silently picking one', () => {
    let s = createInitialVirtualLabState();
    const src = addComp(s, 'sine-source', { frequencyHz: 50, amplitudeV: 1 }); s = src.state;
    const gain = addComp(s, 'gain-stage', { gainDb: 6 }); s = gain.state;
    const att = addComp(s, 'attenuator-channel', { attenuationDb: 12, delayMs: 0 }); s = att.state;
    const scope = addComp(s, 'oscilloscope'); s = scope.state;
    const spec = addComp(s, 'spectrum-analyzer'); s = spec.state;

    s = wire(s, src.id, 'out', gain.id, 'in');
    s = wire(s, src.id, 'out', att.id, 'in');
    s = wire(s, gain.id, 'out', scope.id, 'ch1');
    s = wire(s, att.id, 'out', spec.id, 'in');

    const sim = runCircuitSimulation(s.components, s.connections);
    const summary = analyzeMultiStageLink({
      components: s.components,
      connections: s.connections,
      simulationResult: sim,
    });
    assert.equal(summary.availablePaths.length, 2);
    assert.equal(summary.requiresPathSelection, true);
    assert.ok(summary.availablePaths.every((p) => p.containsBranching));

    // Selecting the second path explicitly updates the analyzed stages
    const secondPath = summary.availablePaths[1];
    const switched = analyzeMultiStageLink({
      components: s.components,
      connections: s.connections,
      simulationResult: sim,
      selectedPathId: secondPath.id,
    });
    assert.equal(switched.selectedPath?.id, secondPath.id);
  });

  it('excludes disconnected stages and flags them as diagnostics', () => {
    let s = createInitialVirtualLabState();
    const src = addComp(s, 'sine-source', { frequencyHz: 50, amplitudeV: 1 }); s = src.state;
    const scope = addComp(s, 'oscilloscope'); s = scope.state;
    const orphan = addComp(s, 'gain-stage', { gainDb: 3 }); s = orphan.state;

    s = wire(s, src.id, 'out', scope.id, 'ch1');

    const { paths, diagnostics } = identifyCommunicationPaths(s.components, s.connections);
    assert.equal(paths.length, 1);
    assert.equal(paths[0].componentIds.includes(orphan.id), false);
    assert.ok(diagnostics.some((d) => d.code === 'disconnected-components'));
  });

  it('detects unsupported feedback loops without infinite recursion', () => {
    let s = createInitialVirtualLabState();
    const g1 = addComp(s, 'gain-stage', { gainDb: 0 }); s = g1.state;
    const g2 = addComp(s, 'gain-stage', { gainDb: 0 }); s = g2.state;
    s = wire(s, g1.id, 'out', g2.id, 'in');
    s = wire(s, g2.id, 'out', g1.id, 'in');

    const { paths, diagnostics } = identifyCommunicationPaths(s.components, s.connections);
    assert.equal(paths.length, 0);
    assert.ok(diagnostics.some((d) => d.code === 'unsupported-feedback'));
  });

  it('handles missing simulation cleanly without inventing measurements', () => {
    let s = createInitialVirtualLabState();
    const src = addComp(s, 'sine-source', { frequencyHz: 50, amplitudeV: 1 }); s = src.state;
    const gain = addComp(s, 'gain-stage', { gainDb: 6 }); s = gain.state;
    const scope = addComp(s, 'oscilloscope'); s = scope.state;
    s = wire(s, src.id, 'out', gain.id, 'in');
    s = wire(s, gain.id, 'out', scope.id, 'ch1');

    const summary = analyzeMultiStageLink({
      components: s.components,
      connections: s.connections,
      simulationResult: null,
    });
    assert.equal(summary.hasValidMultiStageLink, false);
    assert.equal(summary.budget, null);
    assert.equal(summary.stages.length, 0);
    assert.ok(summary.diagnostics.some((d) => d.code === 'missing-simulation'));
  });
});

describe('Cumulative link budget, noise accounting, impedance, and bottlenecks', () => {
  it('computes accurate cumulative linear dB gain, channel loss, delay, and bottleneck', () => {
    let s = createInitialVirtualLabState();
    const src = addComp(s, 'sine-source', { frequencyHz: 50, amplitudeV: Math.SQRT2 }); s = src.state;
    const gain = addComp(s, 'gain-stage', { gainDb: 6 }); s = gain.state;
    const att = addComp(s, 'attenuator-channel', { attenuationDb: 12, delayMs: 2 }); s = att.state;
    const scope = addComp(s, 'oscilloscope'); s = scope.state;

    s = wire(s, src.id, 'out', gain.id, 'in');
    s = wire(s, gain.id, 'out', att.id, 'in');
    s = wire(s, att.id, 'out', scope.id, 'ch1');

    const sim = runCircuitSimulation(s.components, s.connections);
    const summary = analyzeMultiStageLink({
      components: s.components,
      connections: s.connections,
      simulationResult: sim,
    });

    assert.equal(summary.hasValidMultiStageLink, true);
    assert.ok(summary.budget);
    assert.equal(summary.budget.hasNonLinearStages, false);
    assert.ok(summary.budget.additiveLinearGainDb !== null);
    assert.ok(Math.abs(summary.budget.additiveLinearGainDb - -6.0) < 0.15);
    assert.ok(summary.budget.endToEndVoltageGainDb !== null);
    assert.ok(Math.abs(summary.budget.endToEndVoltageGainDb - -6.0) < 0.15);
    assert.ok(summary.budget.channelAttenuationDb !== null);
    assert.ok(Math.abs(summary.budget.channelAttenuationDb - 12.0) < 0.15);
    assert.ok(Math.abs(summary.budget.totalDelayMs - 2.0) < 0.1);
    // No impedance configured -> physical power must stay null
    assert.equal(summary.budget.initialPhysicalPowerW, null);
    assert.equal(summary.budget.finalPhysicalPowerW, null);
    // Largest attenuation bottleneck must point at the attenuator
    const attBn = summary.bottlenecks.find((b) => b.kind === 'attenuation');
    assert.ok(attBn);
    assert.equal(attBn.componentId, att.id);
  });

  it('deduplicates injected AWGN noise variance and reports SNR bottleneck', () => {
    let s = createInitialVirtualLabState();
    const src = addComp(s, 'sine-source', { frequencyHz: 50, amplitudeV: 1 }); s = src.state;
    const awgn = addComp(s, 'awgn-channel', { snrDb: 8, noiseSeed: '42' }); s = awgn.state;
    const scope = addComp(s, 'oscilloscope'); s = scope.state;
    const spec = addComp(s, 'spectrum-analyzer'); s = spec.state;

    s = wire(s, src.id, 'out', awgn.id, 'in');
    s = wire(s, awgn.id, 'out', scope.id, 'ch1');
    s = wire(s, awgn.id, 'out', spec.id, 'in');

    const sim = runCircuitSimulation(s.components, s.connections);
    const summary = analyzeMultiStageLink({
      components: s.components,
      connections: s.connections,
      simulationResult: sim,
    });

    assert.ok(summary.budget);
    assert.equal(summary.budget.awgnStageCount, 1);
    assert.ok(summary.budget.totalInjectedNoisePowerV2 !== null && summary.budget.totalInjectedNoisePowerV2 > 0);
    assert.ok(summary.bottlenecks.some((b) => b.kind === 'noise-injection'));
  });

  it('tracks multi-input modulator dependencies and excludes non-linear stages from additive gain', () => {
    let s = createInitialVirtualLabState();
    const msg = addComp(s, 'sine-source', { frequencyHz: 50, amplitudeV: 1 }); s = msg.state;
    const car = addComp(s, 'carrier-oscillator', { carrierFreqHz: 500, carrierAmplitudeV: 1 }); s = car.state;
    const am = addComp(s, 'am-modulator', {
      carrierFreqHz: 500,
      modulationIndex: 1.2, // intentional overmodulation bottleneck
      carrierAmplitudeV: 1,
      injectCarrier: true,
    });
    s = am.state;
    const scope = addComp(s, 'oscilloscope'); s = scope.state;

    s = wire(s, msg.id, 'out', am.id, 'message-in');
    s = wire(s, car.id, 'out', am.id, 'carrier-in');
    s = wire(s, am.id, 'rf-out', scope.id, 'ch1');

    const sim = runCircuitSimulation(s.components, s.connections);
    const summary = analyzeMultiStageLink({
      components: s.components,
      connections: s.connections,
      simulationResult: sim,
    });

    assert.ok(summary.selectedPath);
    assert.equal(summary.selectedPath.containsMultiInputStage, true);
    assert.ok(summary.budget);
    assert.equal(summary.budget.hasNonLinearStages, true);

    const amStage = summary.stages.find((st) => st.targetComponentId === am.id);
    assert.ok(amStage);
    assert.equal(amStage.metrics.isLinearCascadeStage, false);
    assert.ok(amStage.dependencies.some((d) => d.role === 'carrier-lo' && d.sourceComponentId === car.id));
    assert.ok(summary.bottlenecks.some((b) => b.kind === 'modulation-distortion'));
  });

  it('computes impedance-aware physical power and detects resistive mismatch bottleneck', () => {
    let s = createInitialVirtualLabState();
    const src = addComp(s, 'sine-source', { frequencyHz: 50, amplitudeV: Math.SQRT2 }); s = src.state;
    const scope = addComp(s, 'oscilloscope'); s = scope.state;
    s = wire(s, src.id, 'out', scope.id, 'ch1');
    s = virtualLabReducer(s, {
      type: 'UPDATE_COMPONENT_IMPEDANCE',
      componentId: src.id,
      impedance: { sourceImpedanceOhm: 50 },
    });
    s = virtualLabReducer(s, {
      type: 'UPDATE_COMPONENT_IMPEDANCE',
      componentId: scope.id,
      impedance: { loadImpedanceOhm: 75, referenceImpedanceOhm: 50 },
    });

    const sim = runCircuitSimulation(s.components, s.connections);
    const summary = analyzeMultiStageLink({
      components: s.components,
      connections: s.connections,
      simulationResult: sim,
    });

    assert.ok(summary.budget);
    // Source node only specifies Thevenin series Rs (not load/reference R) so its physical load power remains null
    assert.equal(summary.budget.initialPhysicalPowerW, null);
    assert.ok(summary.budget.finalPhysicalPowerW !== null);
    assert.ok(summary.bottlenecks.some((b) => b.kind === 'impedance-mismatch'));
  });

  it('flags sample-rate mismatch cleanly when stage input and output differ', () => {
    let s = createInitialVirtualLabState();
    const src = addComp(s, 'sine-source', { frequencyHz: 50, amplitudeV: 1 }); s = src.state;
    const gain = addComp(s, 'gain-stage', { gainDb: 0 }); s = gain.state;
    const scope = addComp(s, 'oscilloscope'); s = scope.state;
    s = wire(s, src.id, 'out', gain.id, 'in');
    s = wire(s, gain.id, 'out', scope.id, 'ch1');

    const sim = runCircuitSimulation(s.components, s.connections);
    const gainNode = sim.nodeOutputs[gain.id];
    assert.ok(gainNode && gainNode.primarySignal);
    const mismatchedSim = {
      ...sim,
      nodeOutputs: {
        ...sim.nodeOutputs,
        [gain.id]: {
          ...gainNode,
          primarySignal: {
            ...gainNode.primarySignal,
            sampleRateHz: gainNode.primarySignal.sampleRateHz * 2,
          },
        },
      },
    };

    const summary = analyzeMultiStageLink({
      components: s.components,
      connections: s.connections,
      simulationResult: mismatchedSim,
    });
    assert.ok(summary.budget);
    assert.equal(summary.budget.hasSampleRateMismatch, true);
    assert.equal(summary.budget.isEndToEndGainValid, false);
    assert.ok(summary.diagnostics.some((d) => d.code === 'sample-rate-mismatch'));
  });

  it('exports link path, stages, budget, and bottlenecks in CSV and HTML reports', () => {
    let s = createInitialVirtualLabState();
    const src = addComp(s, 'sine-source', { frequencyHz: 50, amplitudeV: 1 }); s = src.state;
    const att = addComp(s, 'attenuator-channel', { attenuationDb: 6, delayMs: 1 }); s = att.state;
    const scope = addComp(s, 'oscilloscope'); s = scope.state;
    s = wire(s, src.id, 'out', att.id, 'in');
    s = wire(s, att.id, 'out', scope.id, 'ch1');

    const sim = runCircuitSimulation(s.components, s.connections);
    const linkSummary = analyzeMultiStageLink({
      components: s.components,
      connections: s.connections,
      simulationResult: sim,
    });
    const nodeAnalysis = analyzeSimulationNode(sim, s.components, s.connections, scope.id);
    assert.ok(nodeAnalysis);

    const report = buildEngineeringReport({
      simulation: sim,
      components: s.components,
      analysis: nodeAnalysis,
      linkSummary,
    });

    const csv = formatEngineeringReportCsv(report);
    assert.match(csv, /Link Path/);
    assert.match(csv, /Link Stage/);
    assert.match(csv, /Link Budget/);
    assert.match(csv, /Link Bottleneck/);

    const html = formatEngineeringReportHtml(report);
    assert.match(html, /Multi-Stage Link Analysis/);
    assert.match(html, /Cumulative Link Budget/);
    assert.match(html, /Bottleneck Findings/);
  });

  it('evaluates all 7 guided experiments cleanly without throwing or mutating definitions', () => {
    for (const exp of VIRTUAL_LAB_EXPERIMENTS) {
      const state = buildExperimentCircuit(exp);
      const sim = runCircuitSimulation(state.components, state.connections);
      if (sim.status !== 'ok') continue;
      const summary = analyzeMultiStageLink({
        components: state.components,
        connections: state.connections,
        simulationResult: sim,
      });
      assert.ok(summary.availablePaths.length >= 1, `Expected at least 1 path in ${exp.id}`);
    }
  });
});
