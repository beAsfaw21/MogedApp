import type { TerminalSignalDomain } from './virtualLab';
import type { MeasurementQuality } from './virtualLabMeasurements';
import type { FriisCascadeResult } from './virtualLabNoise';

export type LinkDiagnosticSeverity = 'info' | 'warning' | 'error';

export type LinkDiagnosticCode =
  | 'unsupported-feedback'
  | 'disconnected-components'
  | 'incomplete-required-input'
  | 'multiple-paths'
  | 'no-complete-path'
  | 'sample-rate-mismatch'
  | 'multi-input-stage'
  | 'nonlinear-cascade'
  | 'missing-simulation';

export interface LinkAnalysisDiagnostic {
  id: string;
  severity: LinkDiagnosticSeverity;
  code: LinkDiagnosticCode;
  title: string;
  detail: string;
  componentIds: string[];
  connectionIds: string[];
}

export interface CommunicationLinkPath {
  /** Deterministic path identifier derived from ordered component & connection IDs. */
  id: string;
  label: string;
  componentIds: string[];
  nodeNames: string[];
  connectionIds: string[];
  sourceComponentId: string;
  sinkComponentId: string;
  /** True when the path terminates at an instrument/sink node (or leaf with no outgoing wires). */
  isComplete: boolean;
  /** True when any node along this path fans out to more than one downstream target. */
  containsBranching: boolean;
  /** True when any stage along this path consumes more than one input terminal. */
  containsMultiInputStage: boolean;
  hasUnsupportedFeedback: boolean;
  /** Number of stage transitions (edges) in this path. */
  stageCount: number;
}

export interface StageDependencyInfo {
  terminalId: string;
  terminalName: string;
  sourceComponentId: string | null;
  sourceComponentName: string | null;
  isPathInput: boolean;
  role: 'primary-signal' | 'carrier-lo' | 'secondary-probe' | 'aux';
}

export interface StagePerformanceMetrics {
  inputRmsV: number | null;
  outputRmsV: number | null;
  inputPeakV: number | null;
  outputPeakV: number | null;
  /** Linear RMS ratio V_out / V_in (dimensionless). */
  voltageGainRatio: number | null;
  /** 20 log10(V_out / V_in) in dB. */
  voltageGainDb: number | null;
  /** Positive loss: -voltageGainDb. */
  voltageAttenuationDb: number | null;
  /** 10 log10(P_out / P_in) when equal/compatible reference basis applies. */
  powerRatioDb: number | null;
  normalizedInputPowerV2: number | null;
  normalizedOutputPowerV2: number | null;
  /** Physical power (W) populated ONLY when explicit positive resistance R is configured. */
  inputPhysicalPowerW: number | null;
  outputPhysicalPowerW: number | null;
  inputImpedanceOhm: number | null;
  outputImpedanceOhm: number | null;
  inputSnrDb: number | null;
  outputSnrDb: number | null;
  snrDeltaDb: number | null;
  /** Noise variance (V²) injected directly by this stage (AWGN only, never double-counted). */
  injectedNoisePowerV2: number | null;
  occupiedBandwidthHz: number | null;
  filterPassbandAttenuationDb: number | null;
  filterStopbandAttenuationDb: number | null;
  filterCutoffOrCenterHz: number | null;
  filterBandwidthHz: number | null;
  modulationSummary: string | null;
  appliedDelayMs: number;
  alignedSampleOffset: number;
  sampleRateCompatible: boolean;
  /** False for non-linear / frequency-translating stages (modulators, detectors). */
  isLinearCascadeStage: boolean;
  /** False for passive measurement probes (oscilloscope, spectrum analyzer). */
  isPassiveProbe: boolean;
  linearCascadeNote: string;
}

export interface CommunicationLinkStage {
  index: number;
  id: string;
  connectionId: string;
  sourceComponentId: string;
  sourceComponentName: string;
  sourceType: string;
  sourceTerminalId: string;
  targetComponentId: string;
  targetComponentName: string;
  targetType: string;
  targetTerminalId: string;
  signalDomain: TerminalSignalDomain;
  dependencies: StageDependencyInfo[];
  metrics: StagePerformanceMetrics;
  quality: MeasurementQuality;
  warnings: string[];
}

export interface CumulativeLinkBudget {
  isEndToEndGainValid: boolean;
  hasNonLinearStages: boolean;
  hasSampleRateMismatch: boolean;
  /** Sum of linear-stage voltage gains (dB) only — never mixes modulators or probes. */
  additiveLinearGainDb: number | null;
  /** Sum of linear-stage normalized power gains (10 log10(Pout/Pin)) under equal-Z basis. */
  additiveLinearPowerGainDb: number | null;
  /** Direct measured RMS ratio from initial source to final output node. */
  endToEndVoltageGainRatio: number | null;
  endToEndVoltageGainDb: number | null;
  endToEndAttenuationDb: number | null;
  initialRmsV: number | null;
  finalRmsV: number | null;
  initialNormalizedPowerV2: number | null;
  finalNormalizedPowerV2: number | null;
  initialPhysicalPowerW: number | null;
  finalPhysicalPowerW: number | null;
  initialImpedanceOhm: number | null;
  finalImpedanceOhm: number | null;
  initialSnrDb: number | null;
  finalSnrDb: number | null;
  totalSnrDeltaDb: number | null;
  /** Sum of explicit attenuator-channel losses (dB) along this path. */
  channelAttenuationDb: number | null;
  /** Deduplicated sum of injected AWGN noise variance (V²) along this path. */
  totalInjectedNoisePowerV2: number | null;
  awgnStageCount: number;
  overallBandwidthHz: number | null;
  bandwidthBasis: string | null;
  totalDelayMs: number;
  assumptions: string[];
  warnings: string[];
}

export type BottleneckKind =
  | 'attenuation'
  | 'snr-degradation'
  | 'noise-injection'
  | 'filter-rejection'
  | 'modulation-distortion'
  | 'carrier-suppression'
  | 'bandwidth-limit'
  | 'impedance-mismatch';

export interface LinkBottleneckFinding {
  id: string;
  kind: BottleneckKind;
  severity: 'high' | 'medium' | 'info';
  stageId: string | null;
  componentId: string;
  componentName: string;
  title: string;
  measuredValueLabel: string;
  whyItMatters: string;
  calculationNote: string;
  /** Distinguishes exact physical findings from educational threshold guidance. */
  confidence: 'exact' | 'approximate' | 'guidance';
}

export interface LinkPerformanceSummary {
  selectedPath: CommunicationLinkPath | null;
  availablePaths: CommunicationLinkPath[];
  requiresPathSelection: boolean;
  stages: CommunicationLinkStage[];
  budget: CumulativeLinkBudget | null;
  bottlenecks: LinkBottleneckFinding[];
  diagnostics: LinkAnalysisDiagnostic[];
  friisNoise?: FriisCascadeResult | null;
  hasValidMultiStageLink: boolean;
  assumptions: string[];
}
