import type { ComplexNumber, FrequencySweepSpacing } from './virtualLabComplexImpedance';
import type { MatchingElementModelMap } from './virtualLabComponentModels';
import type {
  MatchingElement,
  MatchingNetworkCandidate,
  MatchingTopologyFamily,
  MatchingTopologyKind,
} from './virtualLabMatching';
import type {
  AcceptanceCriterion,
  MetricStatistics,
  ToleranceAnalysisConfig,
  ToleranceMetricKey,
} from './virtualLabTolerance';

/**
 * Strongly typed models for RF Matching Network Frequency–Temperature Robustness
 * Analysis and correlated component variation modeling.
 *
 * Linear temperature coefficient equation (units: ppm/°C, where 1 ppm/°C = 1e-6 / °C):
 *   X(T) = X(T_ref) · [1 + α_X · (T − T_ref)]
 *
 * Thermal equilibrium noise temperature follows Kelvin:
 *   T_K = T_C + 273.15   (strictly > 0 K)
 *
 * Separation of physical concepts:
 * - Ambient temperature grid axis T_ambient (°C) shared across the network.
 * - Optional per-element temperature offset ΔT_i (°C) relative to T_ambient.
 * - Explicit temperature coefficients α_X (ppm/°C) anchored at referenceTempC.
 * - Manufacturing tolerance correlation groups (Gaussian copula / Cholesky / PSD
 *   eigendecomposition), strictly distinct from shared ambient temperature.
 */

export type TempCoeffSpecKind =
  | 'inductor'
  | 'capacitor'
  | 'resistor'
  | 'transmission-line';

export interface InductorTempModelConfig {
  readonly kind: 'inductor';
  /** Inductance temperature coefficient α_L in ppm/°C. */
  readonly inductanceTempCoeffPpmPerC: number;
  /** Series resistance / ESR temperature coefficient α_Rs in ppm/°C (used when lossSpec === 'esr'). */
  readonly esrTempCoeffPpmPerC: number;
  /** Optional Q factor temperature coefficient α_Q in ppm/°C (used when lossSpec === 'q-at-freq'). */
  readonly qTempCoeffPpmPerC?: number;
  /** Optional local temperature offset relative to shared ambient temperature (°C). */
  readonly temperatureOffsetC?: number;
}

export interface CapacitorTempModelConfig {
  readonly kind: 'capacitor';
  /** Capacitance temperature coefficient α_C in ppm/°C. */
  readonly capacitanceTempCoeffPpmPerC: number;
  /** ESR temperature coefficient α_ESR in ppm/°C (used when lossSpec === 'esr'). */
  readonly esrTempCoeffPpmPerC: number;
  /** Optional Q factor temperature coefficient α_Q in ppm/°C (used when lossSpec === 'q-at-freq'). */
  readonly qTempCoeffPpmPerC?: number;
  /** Optional local temperature offset relative to shared ambient temperature (°C). */
  readonly temperatureOffsetC?: number;
}

export interface ResistorTempModelConfig {
  readonly kind: 'resistor';
  /** Resistance temperature coefficient α_R in ppm/°C. */
  readonly resistanceTempCoeffPpmPerC: number;
  /** Optional local temperature offset relative to shared ambient temperature (°C). */
  readonly temperatureOffsetC?: number;
}

export interface TransmissionLineTempModelConfig {
  readonly kind: 'transmission-line';
  /** Attenuation constant temperature coefficient α_α in ppm/°C (lossy lines only). */
  readonly attenuationTempCoeffPpmPerC: number;
  /**
   * Optional combined effective electrical-length temperature coefficient in ppm/°C
   * (captures thermal expansion and substrate dielectric thermal drift Δ(l√ε_r)/l√ε_r).
   */
  readonly electricalLengthTempCoeffPpmPerC?: number;
  /** Optional local temperature offset relative to shared ambient temperature (°C). */
  readonly temperatureOffsetC?: number;
}

export type ElementTempModelConfig =
  | InductorTempModelConfig
  | CapacitorTempModelConfig
  | ResistorTempModelConfig
  | TransmissionLineTempModelConfig;

export type ElementTempModelMap = Readonly<Record<string, ElementTempModelConfig>>;

export interface FrequencyTemperatureGridConfig {
  readonly freqStartHz: number;
  readonly freqStopHz: number;
  readonly freqPoints: number;
  readonly freqSpacing: FrequencySweepSpacing;
  readonly refFrequencyHz: number;
  readonly tempStartC: number;
  readonly tempStopC: number;
  readonly tempPoints: number;
  readonly refTempC: number;
}

export type CorrelationGroupKind =
  | 'manufacturing-batch'
  | 'matched-array'
  | 'shared-thermal-env'
  | 'custom';

export interface CorrelationGroup {
  readonly id: string;
  readonly name: string;
  readonly kind: CorrelationGroupKind;
  /** Member entry IDs referencing ToleranceAnalysisConfig.entries[].id. */
  readonly memberEntryIds: readonly string[];
  /** Pairwise correlation coefficient ρ ∈ [−1, 1] used when no explicit matrix is supplied. */
  readonly correlationCoefficient: number;
  /** Optional explicit symmetric PSD correlation matrix aligned with memberEntryIds. */
  readonly explicitMatrix?: ReadonlyArray<ReadonlyArray<number>>;
}

export interface EnvironmentalComplianceCriterion {
  readonly id: string;
  readonly label: string;
  readonly metric: 'returnLossDb' | 'insertionLossDb' | 'transducerGainDb' | 'noiseFigureDb';
  readonly operator: 'gte' | 'lte';
  readonly threshold: number;
  readonly unit: 'dB';
  readonly enabled: boolean;
}

export type OperatingRegionComplianceMode = 'all-valid-points' | 'fraction-threshold';

export interface EnvironmentalRobustnessConfig {
  readonly grid: FrequencyTemperatureGridConfig;
  readonly tempModels: ElementTempModelMap;
  /** Whether generic educational coefficients were loaded (for transparent disclosure). */
  readonly usingEducationalExampleCoeffs?: boolean;
  readonly targetReturnLossDb: number;
  readonly criteria: readonly EnvironmentalComplianceCriterion[];
  readonly complianceMode: OperatingRegionComplianceMode;
  /** Minimum fraction (%) of valid points passing when complianceMode === 'fraction-threshold'. */
  readonly complianceFractionThresholdPct: number;
  /** Optional manufacturing tolerance correlation groups (independent when empty). */
  readonly correlationGroups: readonly CorrelationGroup[];
  /** Enable tolerance-aware Monte Carlo across the frequency–temperature grid. */
  readonly includeToleranceMonteCarlo: boolean;
  /** Bounded Monte Carlo sample count when includeToleranceMonteCarlo === true. */
  readonly monteCarloSampleCount: number;
  readonly seed: number;
  /** Optional bandwidth acceptance criterion (Hz) for tolerance-aware sampling. */
  readonly minBandwidthHz?: number | null;
  readonly acceptanceCriteria?: readonly AcceptanceCriterion[];
}

export interface CorrelationValidationResult {
  readonly ok: boolean;
  readonly errors: readonly string[];
  readonly warnings: readonly string[];
  readonly minEigenvalue: number | null;
  readonly isSingularPsd: boolean;
  /** Square-root factor L such that L · L^T = R (from symmetric Jacobi eigendecomposition). */
  readonly sqrtFactor: ReadonlyArray<ReadonlyArray<number>> | null;
}

export interface EnvGridPointMetrics {
  readonly freqIndex: number;
  readonly tempIndex: number;
  readonly frequencyHz: number;
  readonly temperatureC: number;
  readonly temperatureK: number;
  readonly valid: boolean;
  readonly invalidReason?: string;
  readonly returnLossDb: number | null;
  readonly insertionLossDb: number | null;
  readonly transducerGainDb: number | null;
  readonly availableGainDb: number | null;
  readonly operatingGainDb: number | null;
  readonly noiseFigureDb: number | null;
  readonly passesAllCriteria: boolean | null;
}

export interface WorstOperatingPointSummary {
  readonly metric: 'returnLossDb' | 'insertionLossDb' | 'transducerGainDb' | 'noiseFigureDb';
  readonly label: string;
  readonly unit: 'dB';
  /** Direction defining "worst": 'min' for RL/G_T, 'max' for IL/NF. */
  readonly worstDirection: 'min' | 'max';
  readonly value: number | null;
  readonly frequencyHz: number | null;
  readonly temperatureC: number | null;
  readonly nominalAtRefValue: number | null;
}

export interface TemperatureTracePoint {
  readonly temperatureC: number;
  readonly value: number | null;
  readonly valid: boolean;
  readonly reason?: string;
}

export interface ElementTemperatureTrace {
  readonly elementId: string;
  readonly elementLabel: string;
  readonly parameterLabel: string;
  readonly unit: string;
  readonly coeffPpmPerC: number;
  readonly referenceValue: number;
  readonly points: readonly TemperatureTracePoint[];
}

export interface OperatingRegionComplianceResult {
  readonly mode: OperatingRegionComplianceMode;
  readonly fractionThresholdPct: number;
  readonly totalGridPoints: number;
  readonly validGridPoints: number;
  readonly invalidGridPoints: number;
  readonly passingGridPoints: number;
  readonly failingGridPoints: number;
  readonly passingFractionPct: number | null;
  readonly completeRegionEvaluated: boolean;
  readonly regionCompliant: boolean | null;
  readonly perCriterion: ReadonlyArray<{
    readonly criterionId: string;
    readonly label: string;
    readonly metric: EnvironmentalComplianceCriterion['metric'];
    readonly operator: 'gte' | 'lte';
    readonly threshold: number;
    readonly evaluatedCount: number;
    readonly passCount: number;
    readonly failCount: number;
    readonly unavailableCount: number;
    readonly passRatePct: number | null;
  }>;
  readonly note: string;
}

export interface EnvironmentalMonteCarloYieldResult {
  readonly executed: boolean;
  readonly sampleCountRequested: number;
  readonly validDesigns: number;
  readonly invalidDesigns: number;
  readonly passingDesigns: number;
  readonly failingDesigns: number;
  /** Estimated manufacturing yield across sampled designs (%) over validDesigns denominator. */
  readonly estimatedYieldPct: number | null;
  readonly seedUsed: number;
  readonly correlationUsed: boolean;
  readonly correlationSummary: string;
  /** Aggregate worst-case metric statistics across valid sampled designs. */
  readonly designWorstReturnLossStats: MetricStatistics | null;
  readonly designWorstInsertionLossStats: MetricStatistics | null;
  readonly designWorstGainStats: MetricStatistics | null;
  readonly designWorstNoiseFigureStats: MetricStatistics | null;
  readonly assumptionsNote: string;
}

export interface EnvironmentalInvalidDiagnostic {
  readonly frequencyHz: number | null;
  readonly temperatureC: number | null;
  readonly elementId?: string;
  readonly reason: string;
}

export interface EnvironmentalReportSummary {
  readonly grid: FrequencyTemperatureGridConfig;
  readonly usingEducationalExampleCoeffs: boolean;
  readonly noiseAccountingMode: 'component-thermal' | 'equivalent-noise-parameters' | 'none';
  readonly tempModelEntries: ReadonlyArray<{
    readonly elementLabel: string;
    readonly kind: TempCoeffSpecKind;
    readonly summary: string;
    readonly offsetC: number;
  }>;
  readonly correlationGroups: ReadonlyArray<{
    readonly name: string;
    readonly kind: CorrelationGroupKind;
    readonly memberCount: number;
    readonly description: string;
  }>;
  readonly statistics: ReadonlyArray<MetricStatistics>;
  readonly worstPoints: ReadonlyArray<WorstOperatingPointSummary>;
  readonly compliance: OperatingRegionComplianceResult;
  readonly monteCarloYield: EnvironmentalMonteCarloYieldResult | null;
  readonly invalidDiagnosticsSample: readonly EnvironmentalInvalidDiagnostic[];
  readonly invalidReasonCounts: Readonly<Record<string, number>>;
  readonly assumptions: readonly string[];
  readonly limitations: readonly string[];
}

export interface EnvironmentalRobustnessResult {
  readonly ok: boolean;
  readonly errors: readonly string[];
  readonly warnings: readonly string[];
  readonly config: EnvironmentalRobustnessConfig;
  readonly frequenciesHz: readonly number[];
  readonly temperaturesC: readonly number[];
  readonly noiseAccountingMode: 'component-thermal' | 'equivalent-noise-parameters' | 'none';
  /** Flat row-major grid indexed as [tempIndex * frequenciesHz.length + freqIndex]. */
  readonly gridPoints: readonly EnvGridPointMetrics[];
  readonly validGridPointCount: number;
  readonly invalidGridPointCount: number;
  readonly statistics: Readonly<Record<ToleranceMetricKey, MetricStatistics>>;
  readonly worstPoints: ReadonlyArray<WorstOperatingPointSummary>;
  readonly temperatureTraces: readonly ElementTemperatureTrace[];
  readonly compliance: OperatingRegionComplianceResult;
  readonly monteCarloYield: EnvironmentalMonteCarloYieldResult | null;
  readonly invalidDiagnostics: readonly EnvironmentalInvalidDiagnostic[];
  readonly invalidReasonCounts: Readonly<Record<string, number>>;
  readonly assumptions: readonly string[];
  readonly limitations: readonly string[];
  readonly reportSummary: EnvironmentalReportSummary;
}

/**
 * Versioned v4 matching-design JSON export extending v3 with optional
 * environmentalConfig ONLY (no grid or Monte Carlo result arrays persisted).
 * v1, v2, and v3 files remain fully importable.
 */
export interface MatchingDesignExportV4 {
  readonly schema: 'mogedlab-matching-design/v4';
  readonly exportedAtIso: string;
  readonly label: string;
  readonly family: MatchingTopologyFamily;
  readonly topology: MatchingTopologyKind;
  readonly responseKind: 'lowpass' | 'highpass' | 'stub-line';
  readonly centerFrequencyHz: number;
  readonly referenceImpedanceOhm: number;
  readonly sourceImpedance: ComplexNumber;
  readonly loadImpedance: ComplexNumber;
  readonly elements: readonly MatchingElement[];
  readonly componentModels: MatchingElementModelMap;
  readonly physicalTempK: number;
  readonly referenceTempK: number;
  readonly toleranceConfig?: ToleranceAnalysisConfig | null;
  readonly environmentalConfig?: EnvironmentalRobustnessConfig | null;
  readonly notes: readonly string[];
}
