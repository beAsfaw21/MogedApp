import type { ComplexNumber } from './virtualLabComplexImpedance';
import type { MatchingElementModelMap } from './virtualLabComponentModels';
import type {
  MatchingElement,
  MatchingNetworkCandidate,
  MatchingTopologyFamily,
  MatchingTopologyKind,
} from './virtualLabMatching';

/**
 * Strongly typed models for RF passive component tolerance, E-series preferred
 * value rounding, deterministic Monte Carlo yield analysis, bounded worst-case
 * corner evaluation, local finite-difference sensitivity, and v3 design export.
 *
 * Conventions (aligned with existing MogedLab RF modules):
 * - Impedances Z = R + jX (Ω), referenced to strictly positive real Z0.
 * - Component nominal values are stored strictly separately from sampled values.
 * - Non-ideal loss/parasitic models are preserved during network re-evaluation.
 * - Invalid, singular, or non-finite samples are tracked explicitly and excluded
 *   from valid-sample statistical denominators and yield denominators.
 */

export type ESeriesName = 'E12' | 'E24' | 'E48' | 'E96';

export type ToleranceElementField =
  | 'inductanceH'
  | 'capacitanceF'
  | 'resistanceOhm'
  | 'characteristicImpedanceOhm'
  | 'electricalLengthDeg';

export type ToleranceModelField = 'esrOhm' | 'qualityFactor';

export type ToleranceTarget =
  | { readonly kind: 'element'; readonly field: ToleranceElementField }
  | { readonly kind: 'model'; readonly field: ToleranceModelField };

export type ToleranceSpec =
  | { readonly mode: 'percentage'; readonly percent: number }
  | { readonly mode: 'absolute'; readonly absolute: number };

/**
 * Supported sampling distributions:
 * - 'uniform': independent uniform distribution across [nominal − Δ, nominal + Δ].
 * - 'normal-truncated': independent Gaussian distribution N(nominal, σ²) where
 *   σ = Δ / sigmaDivisor (default sigmaDivisor = 3, so ±Δ corresponds to ±3σ),
 *   truncated to [nominal − truncationSigma·σ, nominal + truncationSigma·σ]
 *   intersected with [nominal − Δ, nominal + Δ].
 */
export type ToleranceDistribution =
  | { readonly type: 'uniform' }
  | {
      readonly type: 'normal-truncated';
      readonly sigmaDivisor: number;
      readonly truncationSigma: number;
    };

export type ToleranceUnit = 'H' | 'F' | 'Ω' | 'deg' | 'unitless';

export interface ComponentToleranceEntry {
  readonly id: string;
  readonly elementId: string;
  readonly elementLabel: string;
  readonly target: ToleranceTarget;
  readonly nominalValue: number;
  readonly unit: ToleranceUnit;
  readonly enabled: boolean;
  readonly tolerance: ToleranceSpec;
  readonly distribution: ToleranceDistribution;
  /** Optional IEC 60063 E-series rounding selection (applied only when explicitly enabled). */
  readonly eSeriesSelection?: ESeriesName | null;
  /**
   * When true and eSeriesSelection is set, tolerance analysis centers sampling
   * around the selected preferred E-series value while keeping the original
   * synthesized nominal value intact and reporting the rounding deviation.
   */
  readonly usePreferredAsCenter?: boolean;
}

export interface ESeriesSelectionResult {
  readonly ok: boolean;
  readonly error?: string;
  readonly series: ESeriesName;
  readonly requestedNominal: number;
  readonly selectedValue: number;
  readonly unit: ToleranceUnit;
  readonly decadeExponent: number;
  readonly indexInDecade: number;
  readonly absoluteDeviation: number;
  readonly relativeDeviationPct: number;
  readonly note: string;
}

export type ToleranceMetricKey =
  | 'returnLossDb'
  | 'insertionLossDb'
  | 'transducerGainDb'
  | 'availableGainDb'
  | 'operatingGainDb'
  | 'bandwidthHz'
  | 'noiseFigureDb';

export type AcceptanceOperator = 'gte' | 'lte';

export interface AcceptanceCriterion {
  readonly id: string;
  readonly label: string;
  readonly metric: ToleranceMetricKey;
  readonly operator: AcceptanceOperator;
  readonly threshold: number;
  readonly unit: 'dB' | 'Hz';
  readonly enabled: boolean;
}

export interface ToleranceAnalysisConfig {
  readonly entries: readonly ComponentToleranceEntry[];
  readonly seed: number;
  readonly sampleCount: number;
  readonly sweepPoints: number;
  readonly acceptanceCriteria: readonly AcceptanceCriterion[];
  /** Maximum active parameters for exhaustive 2^k corner enumeration (default 5 → 32 corners). */
  readonly worstCaseMaxExhaustiveParams?: number;
  /** Relative central finite-difference step size in percent (default 1%). */
  readonly sensitivityPerturbationPct?: number;
  /** Evaluate passive thermal noise (still respects noiseAccountingMode to avoid double-counting). */
  readonly evaluateThermalNoise?: boolean;
}

export type ToleranceInvalidKind =
  | 'invalid-config'
  | 'out-of-domain-sample'
  | 'invalid-network'
  | 'singular-s-params'
  | 'non-finite-metric';

export interface ToleranceInvalidDiagnostic {
  readonly sampleIndex: number;
  readonly kind: ToleranceInvalidKind;
  readonly reason: string;
  readonly elementId?: string;
}

export interface MetricStatistics {
  readonly metric: ToleranceMetricKey;
  readonly label: string;
  readonly unit: 'dB' | 'Hz';
  readonly totalSamples: number;
  readonly validCount: number;
  readonly invalidCount: number;
  readonly nonFiniteCount: number;
  readonly min: number | null;
  readonly max: number | null;
  readonly mean: number | null;
  readonly median: number | null;
  /** Sample standard deviation (Bessel-corrected n − 1 denominator when n ≥ 2; 0 when n = 1). */
  readonly stdDev: number | null;
  readonly p5: number | null;
  readonly p50: number | null;
  readonly p95: number | null;
  readonly nominalValue: number | null;
  readonly nominalIsInfinite: boolean;
}

export interface ToleranceHistogramBin {
  readonly binStart: number;
  readonly binEnd: number;
  readonly count: number;
  readonly fraction: number;
}

export type WorstCaseStrategy =
  | 'exhaustive-corners'
  | 'oat-plus-sensitivity-corners'
  | 'none';

export interface WorstCaseMetricSummary {
  readonly metric: ToleranceMetricKey;
  readonly label: string;
  readonly unit: 'dB' | 'Hz';
  readonly nominalValue: number | null;
  readonly minValue: number | null;
  readonly minCornerLabel: string | null;
  readonly maxValue: number | null;
  readonly maxCornerLabel: string | null;
  readonly validCount: number;
  readonly invalidCount: number;
}

export interface WorstCaseResult {
  readonly strategy: WorstCaseStrategy;
  readonly strategyDescription: string;
  readonly activeParameterCount: number;
  readonly totalPossibleCorners: number;
  readonly evaluatedCornerCount: number;
  readonly isExhaustiveGlobalSearch: boolean;
  readonly invalidCornerCount: number;
  readonly metrics: Readonly<Record<ToleranceMetricKey, WorstCaseMetricSummary>>;
}

export interface SensitivityEntry {
  readonly elementId: string;
  readonly elementLabel: string;
  readonly targetDescription: string;
  readonly parameter: string;
  readonly unit: ToleranceUnit;
  readonly metric: ToleranceMetricKey;
  readonly metricLabel: string;
  readonly metricUnit: 'dB' | 'Hz';
  readonly nominalInput: number;
  readonly nominalOutput: number | null;
  readonly perturbationRelative: number;
  readonly perturbationAbsolute: number;
  readonly available: boolean;
  readonly reasonUnavailable?: string;
  /** Finite-difference partial derivative ∂y/∂x (metric units per input unit). */
  readonly rawDerivative: number | null;
  /** Dimensionless normalized sensitivity S_{y,x} = (x / y) · (∂y / ∂x). */
  readonly normalizedSensitivity: number | null;
  readonly interpretation: string;
}

export interface YieldCriterionResult {
  readonly criterionId: string;
  readonly label: string;
  readonly metric: ToleranceMetricKey;
  readonly operator: AcceptanceOperator;
  readonly threshold: number;
  readonly unit: 'dB' | 'Hz';
  readonly evaluatedCount: number;
  readonly passCount: number;
  readonly failCount: number;
  readonly unavailableCount: number;
  readonly passRatePct: number | null;
}

export interface YieldResult {
  readonly totalSamples: number;
  readonly validSamples: number;
  readonly invalidSamples: number;
  readonly passingSamples: number;
  readonly failingSamples: number;
  /** Estimated yield = (passing valid samples / valid samples) × 100%; null if validSamples === 0. */
  readonly estimatedYieldPct: number | null;
  readonly enabledCriteriaCount: number;
  readonly perCriterion: readonly YieldCriterionResult[];
  readonly assumptionsNote: string;
}

export interface TolerancePreferredSummary {
  readonly elementId: string;
  readonly elementLabel: string;
  readonly parameter: string;
  readonly series: ESeriesName;
  readonly requestedNominal: number;
  readonly selectedValue: number;
  readonly unit: ToleranceUnit;
  readonly absoluteDeviation: number;
  readonly relativeDeviationPct: number;
  readonly usedAsCenter: boolean;
  readonly note: string;
}

export interface ToleranceReportSummary {
  readonly seed: number;
  readonly sampleCountRequested: number;
  readonly validSampleCount: number;
  readonly invalidSampleCount: number;
  readonly invalidReasonCounts: Readonly<Record<string, number>>;
  readonly noiseAccountingMode: 'component-thermal' | 'equivalent-noise-parameters' | 'none';
  readonly physicalTempK: number;
  readonly configuredEntries: ReadonlyArray<{
    readonly elementLabel: string;
    readonly parameter: string;
    readonly nominalValue: number;
    readonly unit: ToleranceUnit;
    readonly toleranceSummary: string;
    readonly distributionSummary: string;
    readonly eSeriesSummary: string | null;
  }>;
  readonly preferredValues: readonly TolerancePreferredSummary[];
  readonly statistics: ReadonlyArray<MetricStatistics>;
  readonly worstCase: WorstCaseResult;
  readonly topSensitivities: readonly SensitivityEntry[];
  readonly yield: YieldResult;
  readonly invalidDiagnosticsSample: readonly ToleranceInvalidDiagnostic[];
  readonly assumptions: readonly string[];
  readonly limitations: readonly string[];
}

export interface ToleranceAnalysisResult {
  readonly ok: boolean;
  readonly errors: readonly string[];
  readonly warnings: readonly string[];
  readonly config: ToleranceAnalysisConfig;
  readonly seedUsed: number;
  readonly sampleCountRequested: number;
  readonly sweepPointsUsed: number;
  readonly validSampleCount: number;
  readonly invalidSampleCount: number;
  readonly noiseAccountingMode: 'component-thermal' | 'equivalent-noise-parameters' | 'none';
  readonly physicalTempK: number;
  readonly nominalMetrics: Readonly<Record<ToleranceMetricKey, number | null>>;
  readonly nominalReturnLossIsInfinite: boolean;
  readonly preferredValueSelections: readonly TolerancePreferredSummary[];
  readonly statistics: Readonly<Record<ToleranceMetricKey, MetricStatistics>>;
  readonly histograms: Readonly<Record<ToleranceMetricKey, readonly ToleranceHistogramBin[]>>;
  readonly worstCase: WorstCaseResult;
  readonly sensitivity: readonly SensitivityEntry[];
  readonly yield: YieldResult;
  readonly invalidDiagnostics: readonly ToleranceInvalidDiagnostic[];
  readonly invalidReasonCounts: Readonly<Record<string, number>>;
  readonly assumptions: readonly string[];
  readonly limitations: readonly string[];
  readonly reportSummary: ToleranceReportSummary;
}

/**
 * Versioned v3 matching-design JSON export extending v2 with optional
 * tolerance configuration ONLY (Monte Carlo sample/result arrays are never persisted).
 * v1 and v2 files remain fully importable without reinterpreting existing fields.
 */
export interface MatchingDesignExportV3 {
  readonly schema: 'mogedlab-matching-design/v3';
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
  readonly notes: readonly string[];
}
