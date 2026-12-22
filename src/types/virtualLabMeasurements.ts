import type {
  ImpedanceMatchingResult,
  PhysicalPowerResult,
  ResolvedNodeImpedanceContext,
  TheveninTransferResult,
} from './virtualLabImpedance';
import type { RfAnalysisReportData } from './virtualLabComplexImpedance';
import type { LinkPerformanceSummary } from './virtualLabLinkAnalysis';
import type { TransmissionLineReportData } from './virtualLabTransmissionLine';
import type { TwoPortReportData } from './virtualLabSParameters';
import type { NoiseParameterReportData } from './virtualLabNoiseParameters';
import type { CascadedNoiseReportData } from './virtualLabCascadedNoise';
import type { SignalWindowFunction } from './virtualLabSimulation';

export type MeasurementCategory =
  | 'signal'
  | 'physical-power'
  | 'voltage-current'
  | 'impedance'
  | 'matching'
  | 'modulation'
  | 'spectrum'
  | 'link'
  | 'filter';

export type MeasurementQuality =
  | 'exact'
  | 'precise'
  | 'approximate'
  | 'unavailable';

export interface MeasurementDefinition {
  id: string;
  displayName: string;
  category: MeasurementCategory;
  /** Human-readable mathematical formula or calculation method. */
  formula: string;
  unit: string;
  requiredInputs: string[];
  applicableTechniques: string[];
  validityConditions: string;
  limitations: string;
}

export interface EvaluatedMeasurement {
  id: string;
  definition: MeasurementDefinition;
  value: number | null;
  formattedValue: string;
  unit: string;
  quality: MeasurementQuality;
  /** Optional concise note describing numerical basis (e.g., fs, N, window, delay alignment). */
  basis: string;
  /** Warning shown when measurement is approximate, noisy, or unavailable. */
  warning?: string;
}

export type ComparisonStatus = 'match' | 'deviation' | 'unavailable';

export interface TheoreticalComparison {
  id: string;
  label: string;
  category: MeasurementCategory;
  unit: string;
  formula: string;
  theoreticalValue: number | null;
  measuredValue: number | null;
  /** measured - theoretical */
  absoluteDiff: number | null;
  /** |measured - theoretical| / |theoretical| * 100 when |theoretical| > 1e-6 */
  relativeErrorPct: number | null;
  toleranceAbs: number;
  toleranceRel: number;
  status: ComparisonStatus;
  explanation: string;
}

// ── Signal Core Metrics ──────────────────────────────────────────────

export interface ExtendedSignalMetrics {
  sampleCount: number;
  sampleRateHz: number;
  durationSec: number;
  peakAmplitudeV: number;
  minV: number;
  maxV: number;
  peakToPeakV: number;
  averageValueV: number;
  dcOffsetV: number;
  rmsV: number;
  /** Normalized mean-square power (V^2) when no impedance is configured. */
  normalizedPowerV2: number;
  /** Physical power (W) only when referenceImpedanceOhm is explicitly supplied. */
  physicalPowerW: number | null;
  referenceImpedanceOhm: number | null;
  /** RMS voltage level referenced to 1 Vrms (20 log10(Vrms / 1)). */
  levelDbv: number;
  /** Crest factor = Vpeak / Vrms (dimensionless). */
  crestFactor: number | null;
  /** Optional noise power (V^2) and SNR (dB) when known from channel metadata or reference comparison. */
  noisePowerV2: number | null;
  snrDb: number | null;
}

// ── Modulation Analysis Results ──────────────────────────────────────

export interface AmModulationAnalysis {
  scheme: 'conventional-am';
  carrierFreqHz: number;
  modulationIndexMeasured: number | null;
  modulationIndexConfigured: number | null;
  isOvermodulated: boolean;
  carrierPowerV2: number;
  usbPowerV2: number;
  lsbPowerV2: number;
  totalSidebandPowerV2: number;
  totalTransmittedPowerV2: number;
  carrierAmplitudePeakV: number;
  usbAmplitudePeakV: number;
  lsbAmplitudePeakV: number;
  /** Theoretical η = (μ²/2) / (1 + μ²/2) * 100% for single-tone AM. */
  theoreticalEfficiencyPct: number | null;
  measuredEfficiencyPct: number | null;
  assumptions: string;
  warnings: string[];
}

export interface DsbScModulationAnalysis {
  scheme: 'dsb-sc';
  carrierFreqHz: number;
  residualCarrierAmplitudeV: number;
  residualCarrierPowerV2: number;
  usbPowerV2: number;
  lsbPowerV2: number;
  totalSidebandPowerV2: number;
  /** 10 log10(P_sidebands / P_carrier) — higher means stronger carrier suppression. */
  carrierSuppressionDb: number | null;
  /** Coherent recovery correlation coefficient against input message (when available). */
  coherentRecoveryCorrelation: number | null;
  /** Coherent recovery gain / phase loss cos(Δφ) estimate (when available). */
  coherentGainRatio: number | null;
  assumptions: string;
  warnings: string[];
}

export interface SsbModulationAnalysis {
  scheme: 'ssb';
  carrierFreqHz: number;
  targetSideband: 'usb' | 'lsb';
  desiredSidebandPeakV: number;
  unwantedSidebandPeakV: number;
  desiredSidebandPowerV2: number;
  unwantedSidebandPowerV2: number;
  /** 10 log10(P_desired / P_unwanted) — higher means cleaner single sideband. */
  unwantedSidebandRejectionDb: number | null;
  occupiedBandwidthHz: number;
  assumptions: string;
  warnings: string[];
}

export interface FmModulationAnalysis {
  scheme: 'fm';
  carrierFreqHz: number;
  /** Estimated peak frequency deviation (Hz) from analytic Hilbert phase derivative or kf * Vp. */
  measuredPeakDeviationHz: number | null;
  theoreticalPeakDeviationHz: number | null;
  modulationIndexBeta: number | null;
  carsonBandwidthHz: number | null;
  occupiedBandwidthHz: number;
  /** Envelope coefficient of variation (std(env) / mean(env) * 100); ideal FM is ~0%. */
  envelopeRipplePct: number | null;
  isConstantEnvelope: boolean;
  assumptions: string;
  warnings: string[];
}

export type ModulationAnalysisResult =
  | AmModulationAnalysis
  | DsbScModulationAnalysis
  | SsbModulationAnalysis
  | FmModulationAnalysis;

// ── Frequency-Domain Analysis ────────────────────────────────────────

export interface SpectralTonePeak {
  role: 'carrier' | 'usb' | 'lsb' | 'tone' | 'harmonic';
  freqHz: number;
  amplitudePeakV: number;
  magnitudeDbv: number;
  powerV2: number;
  /** Half-bin uncertainty ±dfHz / 2 due to discrete FFT grid. */
  resolutionUncertaintyHz: number;
}

export interface HarmonicDistortionResult {
  fundamentalFreqHz: number;
  fundamentalAmpV: number;
  harmonicsFound: Array<{ order: number; freqHz: number; amplitudePeakV: number }>;
  /** Total harmonic distortion ratio (%) = sqrt(sum(V_h^2)) / V_1 * 100. */
  thdPercent: number;
  /** THD in dB relative to fundamental = 20 log10(THD_ratio). */
  thdDb: number | null;
  isMeaningful: boolean;
  reason?: string;
}

export interface FrequencyDomainAnalysis {
  dfHz: number;
  rbwHz: number;
  nyquistHz: number;
  fftSize: number;
  windowFunction: SignalWindowFunction;
  detectedCarrierHz: number | null;
  detectedCarrierAmpV: number | null;
  sidebands: SpectralTonePeak[];
  occupiedBandwidthHz: number;
  noiseFloorDbv: number;
  /** Resolution/leakage honesty flag. */
  resolutionQuality: MeasurementQuality;
  harmonicDistortion: HarmonicDistortionResult;
  warnings: string[];
}

// ── Filter Response Analysis ─────────────────────────────────────────

export interface FilterToneMeasurement {
  freqHz: number;
  inputAmpV: number;
  outputAmpV: number;
  measuredGainDb: number;
  theoreticalGainDb: number | null;
  region: 'passband' | 'transition' | 'stopband';
}

export interface FilterPerformanceAnalysis {
  filterType: 'lowpass' | 'bandpass';
  order: number;
  cutoffOrCenterHz: number;
  bandwidthHz?: number;
  passbandAttenuationDb: number | null;
  stopbandAttenuationDb: number | null;
  toneMeasurements: FilterToneMeasurement[];
  warnings: string[];
}

// ── Link / Stage Comparison Performance ──────────────────────────────

export interface LinkPerformanceAnalysis {
  available: boolean;
  unavailableReason?: string;
  referenceNodeId: string | null;
  referenceNodeName: string | null;
  targetNodeId: string;
  targetNodeName: string;
  sampleRateCompatible: boolean;
  appliedDelayMs: number;
  alignedSampleOffset: number;
  transientSkippedSamples: number;
  inputRmsV: number | null;
  outputRmsV: number | null;
  /** Voltage ratio Vout_rms / Vin_rms (dimensionless). */
  voltageGainRatio: number | null;
  /** 20 log10(Vout_rms / Vin_rms). */
  voltageGainDb: number | null;
  /** Positive when signal is attenuated: -voltageGainDb. */
  attenuationDb: number | null;
  /** Normalized power ratio Pout / Pin = (Vout_rms / Vin_rms)^2. */
  powerRatio: number | null;
  /** 10 log10(Pout / Pin). */
  powerRatioDb: number | null;
  inputSnrDb: number | null;
  outputSnrDb: number | null;
  snrChangeDb: number | null;
  /** Difference in estimated noise power (V^2, normalized) when measurable. */
  noiseContributionV2: number | null;
  /** Noise-power reduction (dB) achieved by a filter stage when noise-only delta is available. */
  filterNoiseRejectionDb: number | null;
  qualitySummary: string;
  warnings: string[];
}

// ── Unified Node Analysis Result ─────────────────────────────────────

export interface NodePerformanceAnalysis {
  nodeId: string;
  nodeName: string;
  definitionType: string;
  signalMetrics: ExtendedSignalMetrics | null;
  measurements: EvaluatedMeasurement[];
  modulation: ModulationAnalysisResult | null;
  spectrum: FrequencyDomainAnalysis | null;
  filter: FilterPerformanceAnalysis | null;
  link: LinkPerformanceAnalysis | null;
  impedanceContext?: ResolvedNodeImpedanceContext | null;
  physicalPower?: PhysicalPowerResult | null;
  theveninTransfer?: TheveninTransferResult | null;
  matching?: ImpedanceMatchingResult | null;
  comparisons: TheoreticalComparison[];
  warnings: string[];
}

// ── Engineering Report Export Data ───────────────────────────────────

export interface EngineeringReportComponentEntry {
  displayName: string;
  definitionType: string;
  parameters: Array<{ id: string; label: string; value: string; unit: string }>;
  impedance?: {
    sourceImpedanceOhm?: number | null;
    loadImpedanceOhm?: number | null;
    referenceImpedanceOhm?: number | null;
    portImpedanceOhm?: number | null;
  };
  noise?: {
    noiseFigureDb?: number | null;
    noiseTemperatureK?: number | null;
    referenceTempK?: number | null;
    noiseBandwidthHz?: number | null;
  };
}

export interface EngineeringReportImpedanceSummary {
  sourceImpedanceOhm: number | null;
  loadImpedanceOhm: number | null;
  referenceImpedanceOhm: number | null;
  portImpedanceOhm: number | null;
  powerW: number | null;
  powerDbm: number | null;
  powerDbw: number | null;
  rmsCurrentA: number | null;
  reflectionCoefficient: number | null;
  returnLossDb: number | null;
  mismatchLossDb: number | null;
  isMatched: boolean | null;
}

export interface EngineeringReportData {
  generatedAtIso: string;
  title: string;
  experimentId: string | null;
  experimentName: string;
  probedNodeName: string;
  referenceNodeName: string | null;
  simulationConfig: {
    sampleRateHz: number;
    sampleCount: number;
    durationSec: number;
    nyquistHz: number;
    dfHz: number;
  };
  components: EngineeringReportComponentEntry[];
  measurements: EvaluatedMeasurement[];
  comparisons: TheoreticalComparison[];
  impedanceSummary?: EngineeringReportImpedanceSummary | null;
  linkSummary?: LinkPerformanceSummary | null;
  rfAnalysis?: RfAnalysisReportData | null;
  transmissionLine?: TransmissionLineReportData | null;
  twoPortSParameters?: TwoPortReportData | null;
  noiseParameters?: NoiseParameterReportData | null;
  cascadedNoise?: CascadedNoiseReportData | null;
  warnings: string[];
  assumptions: string[];
  studentConclusion: string;
}
