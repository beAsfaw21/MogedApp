import type {
  ComponentEducationMeta,
  LearningMode,
  ParameterEducationMeta,
  VirtualComponentDefinition,
  VirtualComponentInstance,
  VirtualConnection,
} from '../../types/virtualLab';
import type {
  ComponentNodeOutput,
  VirtualLabSimulationResult,
} from '../../types/virtualLabSimulation';
import {
  analyzeAmModulation,
  analyzeDsbScModulation,
  analyzeFmModulation,
  analyzeSsbModulation,
} from './measurementEngine';

export const LEARNING_MODES: readonly LearningMode[] = [
  'beginner',
  'intermediate',
  'advanced',
] as const;

export const LEARNING_MODE_STORAGE_KEY = 'mogedlab.virtualLab.learningMode.v1';
export const ONBOARDING_STORAGE_KEY = 'mogedlab.virtualLab.onboarding.v1';

export interface LearningModeMeta {
  id: LearningMode;
  label: string;
  shortLabel: string;
  description: string;
}

export const LEARNING_MODE_META: Record<LearningMode, LearningModeMeta> = {
  beginner: {
    id: 'beginner',
    label: 'Beginner',
    shortLabel: 'Beginner',
    description:
      'Essential controls, plain-language guidance, starter values, and common pitfalls.',
  },
  intermediate: {
    id: 'intermediate',
    label: 'Intermediate',
    shortLabel: 'Interm.',
    description:
      'All core parameters plus engineering measurements, impedance, and practical RF context.',
  },
  advanced: {
    id: 'advanced',
    label: 'Advanced',
    shortLabel: 'Advanced',
    description:
      'Full technical controls, noise/RF analysis tools, calibration, equations, and diagnostics.',
  },
};

export interface OnboardingStateV1 {
  version: 1;
  dismissed: boolean;
  collapsed: boolean;
  /** Tracks whether the student manually inspected outputs or switched to a result view. */
  inspectedOutput: boolean;
  /** Tracks whether the student adjusted at least one parameter on a placed block. */
  configuredComponent: boolean;
}

export interface OnboardingStepStatus {
  id:
    | 'choose-component'
    | 'place-component'
    | 'connect-path'
    | 'configure-component'
    | 'run-simulation'
    | 'inspect-results';
  number: number;
  title: string;
  shortHint: string;
  completed: boolean;
}

export interface SimulationExplanationFact {
  label: string;
  value: string;
}

export interface SimulationExplanationCalloutData {
  scheme: 'am' | 'dsb-sc' | 'ssb' | 'fm';
  badge: string;
  title: string;
  summary: string;
  tone: 'info' | 'warning' | 'good';
  keyFacts: SimulationExplanationFact[];
  takeaways: string[];
  technicalDetails: string[];
  sourceComponentName: string;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function isLearningMode(value: unknown): value is LearningMode {
  return value === 'beginner' || value === 'intermediate' || value === 'advanced';
}

/**
 * Loads the persisted global learning mode, falling back safely to 'beginner'
 * if storage is unavailable, empty, or malformed.
 */
export function loadLearningMode(storage: StorageLike | null = getDefaultStorage()): LearningMode {
  if (!storage) return 'beginner';
  try {
    const raw = storage.getItem(LEARNING_MODE_STORAGE_KEY);
    if (!raw) return 'beginner';
    if (isLearningMode(raw)) return raw;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === 'string' && isLearningMode(parsed)) return parsed;
    if (
      parsed &&
      typeof parsed === 'object' &&
      'mode' in parsed &&
      isLearningMode((parsed as { mode: unknown }).mode)
    ) {
      return (parsed as { mode: LearningMode }).mode;
    }
    return 'beginner';
  } catch {
    return 'beginner';
  }
}

export function saveLearningMode(
  mode: LearningMode,
  storage: StorageLike | null = getDefaultStorage()
): boolean {
  if (!storage || !isLearningMode(mode)) return false;
  try {
    storage.setItem(LEARNING_MODE_STORAGE_KEY, JSON.stringify({ version: 1, mode }));
    return true;
  } catch {
    return false;
  }
}

export function createDefaultOnboardingState(): OnboardingStateV1 {
  return {
    version: 1,
    dismissed: false,
    collapsed: false,
    inspectedOutput: false,
    configuredComponent: false,
  };
}

export function loadOnboardingState(
  storage: StorageLike | null = getDefaultStorage()
): OnboardingStateV1 {
  const fallback = createDefaultOnboardingState();
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(ONBOARDING_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return fallback;
    const obj = parsed as Record<string, unknown>;
    return {
      version: 1,
      dismissed: Boolean(obj.dismissed),
      collapsed: Boolean(obj.collapsed),
      inspectedOutput: Boolean(obj.inspectedOutput),
      configuredComponent: Boolean(obj.configuredComponent),
    };
  } catch {
    return fallback;
  }
}

export function saveOnboardingState(
  state: OnboardingStateV1,
  storage: StorageLike | null = getDefaultStorage()
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

/**
 * Derives live onboarding checklist completion strictly from real workspace state.
 */
export function deriveOnboardingSteps(input: {
  components: readonly VirtualComponentInstance[];
  connections: readonly VirtualConnection[];
  simulationResult: VirtualLabSimulationResult | null;
  onboarding: OnboardingStateV1;
  selectedComponentId?: string | null;
}): OnboardingStepStatus[] {
  const hasComponent = input.components.length > 0;
  const hasConnection = input.connections.length > 0;
  const hasConfigured =
    input.onboarding.configuredComponent ||
    (hasComponent && input.selectedComponentId !== null && input.selectedComponentId !== undefined && hasConnection);
  const hasSimRun =
    input.simulationResult !== null && input.simulationResult.status === 'ok';
  const hasInspected = hasSimRun && input.onboarding.inspectedOutput;

  return [
    {
      id: 'choose-component',
      number: 1,
      title: 'Choose a component',
      shortHint: 'Browse Sources, Modulation, or Instruments in the Library.',
      completed: hasComponent,
    },
    {
      id: 'place-component',
      number: 2,
      title: 'Place on workbench',
      shortHint: 'Click or drag blocks onto the grid to start your signal chain.',
      completed: hasComponent && input.components.length >= 2,
    },
    {
      id: 'connect-path',
      number: 3,
      title: 'Connect the signal path',
      shortHint: 'Click an output pin (right side) then a matching input pin (left side).',
      completed: hasConnection,
    },
    {
      id: 'configure-component',
      number: 4,
      title: 'Configure parameters',
      shortHint: 'Select a block and tune frequency, amplitude, or modulation in Properties.',
      completed: hasConfigured,
    },
    {
      id: 'run-simulation',
      number: 5,
      title: 'Run simulation',
      shortHint: 'Press Run / Play in the top toolbar to compute waveforms.',
      completed: hasSimRun,
    },
    {
      id: 'inspect-results',
      number: 6,
      title: 'Inspect waveforms & metrics',
      shortHint: 'Switch between Time Domain, Frequency Domain, and Measurements below.',
      completed: hasInspected,
    },
  ];
}

export function getParameterVisibilityLevel(
  paramEducation?: ParameterEducationMeta
): LearningMode {
  return paramEducation?.level ?? 'beginner';
}

export function isLevelVisibleInMode(
  itemLevel: LearningMode,
  currentMode: LearningMode
): boolean {
  if (currentMode === 'advanced') return true;
  if (currentMode === 'intermediate') return itemLevel !== 'advanced';
  return itemLevel === 'beginner';
}

/**
 * Returns complete, safe educational metadata even if a component lacks an `education` entry.
 */
export function getSafeComponentEducation(
  definition: VirtualComponentDefinition | null | undefined
): ComponentEducationMeta {
  if (!definition) {
    return {
      purpose: 'Educational documentation is not available for this component.',
      inputExplanation: 'No terminal input documentation is available.',
      outputExplanation: 'No terminal output documentation is available.',
      parameterExplanations: {},
      practicalExample: 'Select a registered Virtual Lab component to view a practical example.',
      commonMistakes: [],
    };
  }
  if (definition.education) {
    return definition.education;
  }

  const inputs = definition.terminals.filter((t) => t.direction === 'input');
  const outputs = definition.terminals.filter((t) => t.direction === 'output');

  return {
    purpose: definition.description,
    inputExplanation:
      inputs.length > 0
        ? `Accepts ${inputs.map((t) => `${t.name} (${t.domain})`).join(', ')}.`
        : 'No signal input required; this block generates its own signal.',
    outputExplanation:
      outputs.length > 0
        ? `Outputs ${outputs.map((t) => `${t.name} (${t.domain})`).join(', ')}.`
        : 'No signal output; this block terminates the signal path for measurement.',
    parameterExplanations: {},
    practicalExample: `Use ${definition.displayName} within a ${definition.category} stage of an analog communication chain.`,
    commonMistakes: [],
  };
}

function findUpstreamMessageSignal(
  modCompId: string,
  connections: readonly VirtualConnection[],
  simulationResult: VirtualLabSimulationResult
) {
  const msgConn = connections.find(
    (c) => c.targetComponentId === modCompId && c.targetTerminalId === 'message-in'
  );
  if (!msgConn) return null;
  const srcOut = simulationResult.nodeOutputs[msgConn.sourceComponentId];
  return srcOut?.terminals[msgConn.sourceTerminalId] ?? srcOut?.primarySignal ?? null;
}

function findDownstreamCoherentPair(
  modCompId: string,
  components: readonly VirtualComponentInstance[],
  connections: readonly VirtualConnection[],
  simulationResult: VirtualLabSimulationResult
) {
  const outConns = connections.filter((c) => c.sourceComponentId === modCompId);
  for (const conn of outConns) {
    const targetComp = components.find((c) => c.id === conn.targetComponentId);
    if (targetComp?.definitionType === 'coherent-demodulator') {
      const recovered = simulationResult.nodeOutputs[targetComp.id]?.primarySignal ?? null;
      if (recovered) return recovered;
    }
  }
  return null;
}

function formatHz(hz: number): string {
  if (!Number.isFinite(hz)) return '—';
  return hz >= 1000 ? `${(hz / 1000).toFixed(2)} kHz` : `${hz.toFixed(1)} Hz`;
}

/**
 * Generates live, simulation-derived educational interpretation for AM, DSB-SC,
 * SSB, and FM nodes using existing measurementEngine analyzers.
 * Returns null if the inspected node (or circuit) has no supported modulation result.
 */
export function buildSimulationExplanation(input: {
  activeNode: ComponentNodeOutput | null;
  components: readonly VirtualComponentInstance[];
  connections: readonly VirtualConnection[];
  simulationResult: VirtualLabSimulationResult | null;
}): SimulationExplanationCalloutData | null {
  const { activeNode, components, connections, simulationResult } = input;
  if (!activeNode || !simulationResult || simulationResult.status !== 'ok') {
    return null;
  }

  const supportedTypes = new Set([
    'am-modulator',
    'dsb-sc-modulator',
    'ssb-modulator',
    'fm-modulator',
  ]);

  // Prefer the currently probed node if it is a modulator; otherwise look for
  // an active modulator node in the simulation so students inspecting a scope/spectrum
  // still see the relevant live modulation interpretation.
  let targetNode: ComponentNodeOutput | null = null;
  if (supportedTypes.has(activeNode.definitionType) && activeNode.primarySignal) {
    targetNode = activeNode;
  } else {
    for (let i = simulationResult.nodeOrder.length - 1; i >= 0; i -= 1) {
      const candidate = simulationResult.nodeOutputs[simulationResult.nodeOrder[i]];
      if (candidate && supportedTypes.has(candidate.definitionType) && candidate.primarySignal) {
        targetNode = candidate;
        break;
      }
    }
  }

  if (!targetNode || !targetNode.primarySignal) return null;
  const modComp = components.find((c) => c.id === targetNode.componentId);
  if (!modComp) return null;

  const signal = targetNode.primarySignal;
  const spectrum = targetNode.spectrum;
  const msgSignal = findUpstreamMessageSignal(modComp.id, connections, simulationResult);
  const msgDomHz = msgSignal?.metadata.dominantFreqHz ?? null;

  if (targetNode.definitionType === 'am-modulator') {
    const am = analyzeAmModulation(signal, spectrum, modComp);
    const injectCarrier = Boolean(modComp.params.injectCarrier ?? true);
    const estBwHz =
      msgDomHz && msgDomHz > 0 ? 2 * msgDomHz : spectrum.occupiedBandwidthHz;
    const muConfigured = am.modulationIndexConfigured;
    const effTheoretical = am.theoreticalEfficiencyPct;
    const muDisplay =
      am.modulationIndexMeasured !== null
        ? am.modulationIndexMeasured.toFixed(2)
        : muConfigured !== null
        ? muConfigured.toFixed(2)
        : '—';
    const effDisplay =
      am.measuredEfficiencyPct !== null
        ? `${am.measuredEfficiencyPct.toFixed(1)}%`
        : effTheoretical !== null
        ? `${effTheoretical.toFixed(1)}%`
        : '—';

    let title = 'Conventional AM (DSB-LC) signal';
    let summary =
      'The carrier amplitude rises and falls smoothly with the message signal. Both upper and lower sidebands carry the same message information.';
    let tone: 'info' | 'warning' | 'good' = 'good';

    if (!injectCarrier) {
      title = 'AM carrier tone disabled (suppressed carrier)';
      summary =
        'With Transmit Carrier Tone turned off, no discrete carrier is sent—the output behaves like DSB-SC and a simple envelope detector will distort it.';
      tone = 'warning';
    } else if (am.isOvermodulated) {
      title = 'Overmodulation detected (μ > 1.0)';
      summary = `At μ ≈ ${muDisplay}, the envelope crosses zero and reverses phase. A diode envelope detector cannot recover the original message cleanly.`;
      tone = 'warning';
    } else if (muConfigured !== null && muConfigured < 0.35) {
      title = 'Lightly modulated AM (μ < 0.35)';
      summary =
        effTheoretical !== null
          ? `Most transmitted power (${(100 - effTheoretical).toFixed(1)}%) sits in the unmodulated carrier while the sidebands remain weak.`
          : 'Most transmitted power sits in the unmodulated carrier while the sidebands remain weak.';
      tone = 'info';
    }

    const takeaways: string[] = [
      injectCarrier
        ? am.isOvermodulated
          ? 'Lower Modulation Index (μ) to ≤ 1.0 (e.g., 0.7) for distortion-free envelope detection.'
          : 'An Envelope Detector can recover the message directly because the carrier keeps the envelope positive.'
        : 'Switch to a Coherent Detector or re-enable Transmit Carrier Tone to use an Envelope Detector.',
      `Theoretical AM transmission bandwidth is 2·fm${msgDomHz ? ` ≈ ${formatHz(estBwHz)}` : ''} centered at fc = ${formatHz(am.carrierFreqHz)}.`,
    ];

    const technicalDetails: string[] = [
      `s(t) = Ac[1 + μ·m_n(t)]cos(2πfct) with configured μ = ${muConfigured !== null ? muConfigured.toFixed(2) : '—'}.`,
      `Carrier peak Vc = ${am.carrierAmplitudePeakV.toFixed(3)} V, USB peak = ${am.usbAmplitudePeakV.toFixed(3)} V, LSB peak = ${am.lsbAmplitudePeakV.toFixed(3)} V.`,
      `Measured power efficiency η = ${effDisplay} (single-tone theoretical maximum is 33.3% at μ = 1.0).`,
      am.assumptions,
    ];

    return {
      scheme: 'am',
      badge: 'AM · DSB-LC',
      title,
      summary,
      tone,
      keyFacts: [
        { label: 'Modulation Index (μ)', value: am.modulationIndexMeasured !== null ? `${muDisplay} (meas)` : `${muDisplay} (cfg)` },
        { label: 'Carrier (fc)', value: formatHz(am.carrierFreqHz) },
        { label: 'Est. BW (2·W)', value: formatHz(estBwHz) },
        { label: 'Sideband Eff. (η)', value: effDisplay },
      ],
      takeaways,
      technicalDetails,
      sourceComponentName: targetNode.componentName,
    };
  }

  if (targetNode.definitionType === 'dsb-sc-modulator') {
    const originalMsg = msgSignal;
    const recovered = findDownstreamCoherentPair(
      modComp.id,
      components,
      connections,
      simulationResult
    );
    const dsb = analyzeDsbScModulation(signal, spectrum, modComp, recovered, originalMsg);
    const estBwHz =
      msgDomHz && msgDomHz > 0 ? 2 * msgDomHz : spectrum.occupiedBandwidthHz;
    const suppDisplay =
      dsb.carrierSuppressionDb !== null
        ? `${dsb.carrierSuppressionDb.toFixed(1)} dB`
        : '—';
    const corrDisplay =
      dsb.coherentRecoveryCorrelation !== null
        ? dsb.coherentRecoveryCorrelation.toFixed(3)
        : 'Not connected';

    const hasLowCorr =
      dsb.coherentRecoveryCorrelation !== null &&
      Math.abs(dsb.coherentRecoveryCorrelation) < 0.7;

    return {
      scheme: 'dsb-sc',
      badge: 'DSB-SC',
      title: hasLowCorr
        ? 'Coherent recovery shows attenuation or distortion'
        : 'Suppressed-carrier double-sideband signal',
      summary:
        'The carrier tone is removed so transmitter power goes directly into the upper and lower sidebands. A synchronized Coherent Detector is required to recover m(t).',
      tone: hasLowCorr ? 'warning' : 'info',
      keyFacts: [
        { label: 'Carrier (fc)', value: formatHz(dsb.carrierFreqHz) },
        { label: 'Carrier Suppression', value: suppDisplay },
        { label: 'Est. BW (2·W)', value: formatHz(estBwHz) },
        { label: 'Recovery Corr.', value: corrDisplay },
      ],
      takeaways: [
        'Because the carrier is suppressed, an Envelope Detector cannot track polarity reversals in m(t).',
        dsb.coherentRecoveryCorrelation !== null
          ? `Coherent recovery correlation is ${corrDisplay}. If LO phase error Δφ drifts toward 90°, output amplitude drops by cos(Δφ) to zero.`
          : 'Attach a Coherent Detector matched to fc to measure message recovery quality.',
      ],
      technicalDetails: [
        's(t) = Ac·m(t)·cos(2πfct + φc). Bandwidth remains 2·W, identical to conventional AM.',
        `USB power = ${dsb.usbPowerV2.toExponential(2)} V², LSB power = ${dsb.lsbPowerV2.toExponential(2)} V², residual carrier = ${dsb.residualCarrierPowerV2.toExponential(2)} V².`,
        dsb.assumptions,
      ],
      sourceComponentName: targetNode.componentName,
    };
  }

  if (targetNode.definitionType === 'ssb-modulator') {
    const ssb = analyzeSsbModulation(signal, spectrum, modComp);
    const sbLabel = ssb.targetSideband.toUpperCase();
    const otherSb = ssb.targetSideband === 'usb' ? 'LSB' : 'USB';
    const rejDisplay =
      ssb.unwantedSidebandRejectionDb !== null
        ? `${ssb.unwantedSidebandRejectionDb.toFixed(1)} dB`
        : '—';
    const estBwHz = msgDomHz && msgDomHz > 0 ? msgDomHz : ssb.occupiedBandwidthHz;

    return {
      scheme: 'ssb',
      badge: `SSB · ${sbLabel}`,
      title: `Single-sideband (${sbLabel}) saves 50% bandwidth`,
      summary: `Only the ${sbLabel} is transmitted while the carrier and ${otherSb} are suppressed, cutting spectral occupancy in half compared with AM or DSB-SC.`,
      tone: 'good',
      keyFacts: [
        { label: 'Selected Sideband', value: sbLabel },
        { label: `${otherSb} Rejection`, value: rejDisplay },
        { label: 'Carrier (fc)', value: formatHz(ssb.carrierFreqHz) },
        { label: 'Est. BW (W)', value: formatHz(estBwHz) },
      ],
      takeaways: [
        `Inspect Frequency Domain around ${formatHz(ssb.carrierFreqHz)}: the peak sits on the ${ssb.targetSideband === 'usb' ? 'higher' : 'lower'} side only.`,
        'Like DSB-SC, SSB requires a Coherent Detector matched to the original carrier frequency for distortion-free audio recovery.',
      ],
      technicalDetails: [
        'SSB phasing combines I/Q paths using the Hilbert transform: s(t) = Ac[m(t)cos(2πfct) ∓ m̂(t)sin(2πfct)].',
        `Desired (${sbLabel}) peak = ${ssb.desiredSidebandPeakV.toFixed(3)} V; unwanted (${otherSb}) peak = ${ssb.unwantedSidebandPeakV.toFixed(3)} V.`,
        `Measured 99% occupied bandwidth from FFT = ${formatHz(ssb.occupiedBandwidthHz)}.`,
        ssb.assumptions,
      ],
      sourceComponentName: targetNode.componentName,
    };
  }

  // FM modulator
  const fm = analyzeFmModulation(signal, spectrum, modComp, msgSignal);
  const peakDevHz = fm.measuredPeakDeviationHz ?? fm.theoreticalPeakDeviationHz;
  const beta = fm.modulationIndexBeta;
  const carsonHz = fm.carsonBandwidthHz;
  const regime =
    beta === null
      ? 'FM'
      : beta < 0.5
      ? 'Narrowband FM (NBFM)'
      : 'Wideband FM (WBFM)';

  return {
    scheme: 'fm',
    badge: beta !== null && beta < 0.5 ? 'NBFM' : 'WBFM',
    title: `${regime} with ${fm.isConstantEnvelope ? 'constant envelope' : 'envelope ripple'}`,
    summary: fm.isConstantEnvelope
      ? 'Information is encoded in instantaneous frequency shifts around fc while the signal amplitude stays nearly flat—making FM resilient to amplitude noise.'
      : `Envelope ripple is ${fm.envelopeRipplePct?.toFixed(1) ?? '—'}%, above the 3% constant-envelope threshold (check filtering, noise, or sample-rate limits).`,
    tone: fm.isConstantEnvelope ? 'good' : 'warning',
    keyFacts: [
      { label: 'Mod. Index (β)', value: beta !== null ? beta.toFixed(2) : '—' },
      { label: 'Peak Dev. (Δf)', value: peakDevHz !== null ? formatHz(peakDevHz) : '—' },
      { label: "Carson's BW", value: carsonHz !== null ? formatHz(carsonHz) : '—' },
      {
        label: 'Envelope Ripple',
        value: fm.envelopeRipplePct !== null ? `${fm.envelopeRipplePct.toFixed(1)}%` : '—',
      },
    ],
    takeaways: [
      beta !== null && beta < 0.5
        ? 'Low β produces mostly a carrier and one sideband pair (BW ≈ 2·fm).'
        : "Higher β spreads energy into multiple Bessel sideband pairs, widening occupied bandwidth per Carson's rule: BT ≈ 2(Δf + fm).",
      'Look at Time Domain: the wave squeezes closer together when m(t) is positive and stretches when m(t) is negative, while peak height stays constant.',
    ],
    technicalDetails: [
      `s(t) = Ac cos(2πfct + 2πkf ∫m(τ)dτ) with measured 99% occupied BW = ${formatHz(fm.occupiedBandwidthHz)}.`,
      fm.theoreticalPeakDeviationHz !== null
        ? `Theoretical Δf = kf·|m|max = ${formatHz(fm.theoreticalPeakDeviationHz)}; measured Δf = ${peakDevHz !== null ? formatHz(peakDevHz) : '—'}.`
        : 'Connect a baseband source directly to Msg to compute theoretical Δf = kf·|m|max.',
      fm.assumptions,
    ],
    sourceComponentName: targetNode.componentName,
  };
}
