import type { ComplexNumber } from './virtualLabComplexImpedance';
import type { TwoPortDataset } from './virtualLabSParameters';
import type { DeembeddingResult } from './virtualLabDeembedding';

/**
 * Strongly typed models for RF Measurement Uncertainty Quantification &
 * Error Propagation (GUM-aligned terminology).
 *
 * Terminology distinctions (NEVER used interchangeably):
 * - Standard uncertainty u(x): estimated 1σ standard deviation of the input.
 * - Expanded uncertainty U(x) = k · u(x): interval half-width at coverage factor k.
 * - Bounded uncertainty ±a: hard deterministic interval (e.g., Uniform[x-a, x+a]).
 * - Percentile / confidence interval [P5, P95]: empirical 90% central sample
 *   interval from finite Monte Carlo draws — NOT a guaranteed worst-case bound.
 * - Numerical uncertainty (round-off / conditioning) is tracked distinctly from
 *   physical measurement uncertainty.
 */

export type UncertaintyDistributionType =
  | 'uniform'
  | 'normal'
  | 'truncated-normal';

export type UncertaintyQuantifierKind =
  | 'standard'   // parameter value is 1σ standard deviation u(x)
  | 'expanded'   // parameter value is expanded U = k·u(x) with coverageFactor k
  | 'bounded';   // parameter value is half-width a of hard interval [x-a, x+a]

export type UncertaintyUnit =
  | 'unitless'
  | 'dB'
  | 'deg'
  | 'rad'
  | 'ohm'
  | 'Hz'
  | 'H'
  | 'F'
  | 'pct';

export type ComplexUncertaintyMode = 're-im' | 'mag-phase';
export type MagnitudeUncertaintyUnit = 'linear' | 'dB';
export type PhaseUncertaintyUnit = 'deg' | 'rad';

export interface UncertaintySource {
  readonly id: string;
  readonly label: string;
  readonly meaning: string;
  readonly domain: 's-parameter' | 'reference-impedance' | 'left-fixture' | 'right-fixture' | 'matching-element';
  readonly nominalValue: number;
  readonly unit: UncertaintyUnit;
  readonly distribution: UncertaintyDistributionType;
  readonly quantifierKind: UncertaintyQuantifierKind;
  /** Numeric magnitude interpreted strictly according to quantifierKind. */
  readonly value: number;
  /** Required when quantifierKind === 'expanded' (typically k = 2). */
  readonly coverageFactor?: number;
  /** Required when distribution === 'truncated-normal' (multiple of σ). */
  readonly truncationSigma?: number;
  /** Optional physical domain bounds preventing unphysical samples (e.g., Z0 > 0). */
  readonly minBound?: number;
  readonly maxBound?: number;
  readonly enabled: boolean;
}

export interface ComplexSParamUncertaintySpec {
  readonly mode: ComplexUncertaintyMode;
  readonly distribution: UncertaintyDistributionType;
  readonly quantifierKind: UncertaintyQuantifierKind;
  readonly coverageFactor?: number;
  /** Real & imaginary uncertainties (used when mode === 're-im'). */
  readonly reUncertainty: number;
  readonly imUncertainty: number;
  /** Optional explicit correlation between Re and Im (default 0). */
  readonly reImCorrelation?: number;
  /** Magnitude & phase uncertainties (used when mode === 'mag-phase'). */
  readonly magUncertainty: number;
  readonly magUnit: MagnitudeUncertaintyUnit;
  readonly phaseUncertainty: number;
  readonly phaseUnit: PhaseUncertaintyUnit;
  /**
   * Must be explicitly set true by the user when assuming magnitude and phase
   * uncertainties are statistically independent.
   */
  readonly assumeMagPhaseIndependent: boolean;
}

export interface ReferenceImpedanceUncertaintySpec {
  readonly nominalZ0Ohm: number;
  readonly stdUncertaintyOhm: number;
  readonly distribution: UncertaintyDistributionType;
  readonly quantifierKind: UncertaintyQuantifierKind;
  readonly coverageFactor?: number;
}

export interface FixtureUncertaintySpec {
  readonly leftFixtureSpec: ComplexSParamUncertaintySpec | null;
  readonly rightFixtureSpec: ComplexSParamUncertaintySpec | null;
}

export interface UncertaintyCorrelationConfig {
  readonly mode: 'independent' | 'matrix';
  /** Square n×n symmetric PSD correlation matrix matching active source order. */
  readonly matrix?: readonly (readonly number[])[];
}

export interface UncertaintySamplingConfig {
  readonly analysisMode: 'sensitivity' | 'monte-carlo' | 'both';
  readonly sampleCount: number;
  readonly seed: number;
  /** Coverage factor k used when reporting expanded uncertainty U = k · u_c. */
  readonly coverageFactor: number;
  /** Relative step fraction for central finite-difference Jacobian. */
  readonly finiteDiffRelStep: number;
  /** Minimum valid sample count required before emitting percentile intervals. */
  readonly minValidSamplesForIntervals: number;
}

export interface UncertaintyInterval {
  readonly kind: 'percentile-p5-p95' | 'expanded-normal-approx';
  readonly label: string;
  readonly lower: number | null;
  readonly upper: number | null;
  readonly nominalLevelPct: number;
  readonly isGuaranteedWorstCase: false;
  readonly note: string;
}

export interface InvalidSampleReasonCount {
  readonly reason: string;
  readonly count: number;
}

export interface UncertaintyOutputStatistics {
  readonly outputKey: string;
  readonly label: string;
  readonly unit: string;
  readonly nominalValue: number | null;
  readonly totalSamples: number;
  readonly validCount: number;
  readonly invalidCount: number;
  readonly mean: number | null;
  readonly median: number | null;
  /** Sample standard deviation (Bessel-corrected, Welford online algorithm). */
  readonly stdDev: number | null;
  /** Combined standard uncertainty (equals stdDev for valid MC draws). */
  readonly standardUncertainty: number | null;
  /** Expanded uncertainty U = k · u_c using configured coverage factor k. */
  readonly expandedUncertainty: number | null;
  readonly coverageFactor: number;
  readonly min: number | null;
  readonly max: number | null;
  readonly p5: number | null;
  readonly p50: number | null;
  readonly p95: number | null;
  readonly confidenceInterval: UncertaintyInterval | null;
  readonly invalidReasons: readonly InvalidSampleReasonCount[];
  readonly warnings: readonly string[];
}

export interface SensitivityEntryResult {
  readonly sourceId: string;
  readonly sourceLabel: string;
  readonly unit: UncertaintyUnit;
  readonly nominalInput: number;
  readonly perturbationStep: number;
  readonly inputStdUncertainty: number;
  /** Partial derivative ∂y/∂x_i via central finite difference. */
  readonly partialDerivative: number | null;
  /** Normalized dimensionless sensitivity S_i = (x_i / y) · ∂y/∂x_i. */
  readonly normalizedSensitivity: number | null;
  /** First-order uncertainty contribution |∂y/∂x_i| · u(x_i) in output units. */
  readonly uncertaintyContribution: number | null;
  /** Fraction of diagonal variance contribution (0..100%). */
  readonly varianceContributionPct: number | null;
  readonly status: 'valid' | 'zero-nominal' | 'singular' | 'unavailable';
  readonly note?: string;
}

export interface FirstOrderOutputResult {
  readonly outputKey: string;
  readonly label: string;
  readonly unit: string;
  readonly nominalValue: number | null;
  /** Combined standard uncertainty u_y = sqrt(J Σ_x J^T) (local linear approximation). */
  readonly combinedStdUncertainty: number | null;
  /** Expanded uncertainty U_y = k · u_y. */
  readonly expandedUncertainty: number | null;
  readonly coverageFactor: number;
  readonly expandedInterval: UncertaintyInterval | null;
  readonly sensitivities: readonly SensitivityEntryResult[];
  readonly isLocalLinearApproximation: true;
  readonly warnings: readonly string[];
}

export interface UncertaintyPropagationResult {
  readonly ok: boolean;
  readonly fatalError: string | null;
  readonly analysisLabel: string;
  readonly analysisMode: UncertaintySamplingConfig['analysisMode'];
  readonly seed: number;
  readonly sampleCount: number;
  readonly coverageFactor: number;
  readonly correlationMode: UncertaintyCorrelationConfig['mode'];
  readonly correlationMinEigenvalue: number | null;
  readonly correlationIsSingularPsd: boolean;
  readonly sources: readonly UncertaintySource[];
  readonly firstOrderOutputs: readonly FirstOrderOutputResult[];
  readonly monteCarloOutputs: readonly UncertaintyOutputStatistics[];
  readonly invalidSampleCount: number;
  readonly invalidReasons: readonly InvalidSampleReasonCount[];
  readonly warnings: readonly string[];
  readonly assumptions: readonly string[];
  readonly limitations: readonly string[];
  readonly reproducibilityNote: string;
}

export type TwoPortUncertaintyOutputKey =
  | 's11Mag'
  | 's11PhaseDeg'
  | 's22Mag'
  | 's22PhaseDeg'
  | 's21Mag'
  | 's21PhaseDeg'
  | 's12Mag'
  | 's12PhaseDeg'
  | 'returnLossInDb'
  | 'insertionLossDb'
  | 'gammaInMag'
  | 'vswrIn';

export type DeembeddingUncertaintyOutputKey =
  | 'dutS11Mag'
  | 'dutS21Mag'
  | 'dutS12Mag'
  | 'dutS22Mag'
  | 'dutReturnLossInDb'
  | 'dutInsertionLossDb';

export interface DeembeddingUncertaintyPointResult {
  readonly frequencyHz: number;
  readonly nominalStatus: DeembeddingResult['points'][number]['status'];
  readonly maxFixtureConditionNumber: number | null;
  readonly amplificationWarning: boolean;
  readonly nominalMeasuredS21Db: number | null;
  readonly nominalDutS21Db: number | null;
  readonly outputs: readonly UncertaintyOutputStatistics[];
  readonly firstOrder: readonly FirstOrderOutputResult[];
  readonly invalidSampleCount: number;
  readonly warnings: readonly string[];
}

export interface DeembeddingUncertaintyResult {
  readonly ok: boolean;
  readonly fatalError: string | null;
  readonly measuredDatasetName: string;
  readonly leftFixtureName: string;
  readonly rightFixtureName: string;
  readonly referenceImpedanceOhm: number;
  readonly nominalDeembedding: DeembeddingResult;
  readonly seed: number;
  readonly sampleCount: number;
  readonly coverageFactor: number;
  readonly points: readonly DeembeddingUncertaintyPointResult[];
  readonly warnings: readonly string[];
  readonly assumptions: readonly string[];
  readonly limitations: readonly string[];
}

export const UNCERTAINTY_RECORD_SCHEMA_V1 = 'mogedlab-rf-uncertainty-record/v1' as const;

export interface RfUncertaintyRecordV1 {
  readonly schema: typeof UNCERTAINTY_RECORD_SCHEMA_V1;
  readonly recordId: string;
  readonly createdAtIso: string;
  readonly targetKind: 'two-port-s-parameters' | 'deembedding' | 'matching-network' | 'generic';
  readonly targetName: string;
  readonly frequencyHz: number | null;
  readonly referenceImpedanceOhm: number;
  readonly sources: readonly UncertaintySource[];
  readonly correlation: UncertaintyCorrelationConfig;
  readonly sampling: UncertaintySamplingConfig;
  readonly resultSummary: {
    readonly ok: boolean;
    readonly invalidSampleCount: number;
    readonly outputs: ReadonlyArray<{
      readonly outputKey: string;
      readonly label: string;
      readonly unit: string;
      readonly nominalValue: number | null;
      readonly mean: number | null;
      readonly stdDev: number | null;
      readonly expandedUncertainty: number | null;
      readonly p5: number | null;
      readonly p50: number | null;
      readonly p95: number | null;
      readonly validCount: number;
      readonly invalidCount: number;
    }>;
  };
  readonly warnings: readonly string[];
  readonly reproducibilityNote: string;
  readonly notes: readonly string[];
}

export interface UncertaintyReportData {
  readonly title: string;
  readonly generatedAtIso: string;
  readonly propagation: UncertaintyPropagationResult | null;
  readonly deembedding: DeembeddingUncertaintyResult | null;
  readonly record: RfUncertaintyRecordV1;
}

export interface ComplexUncertaintySample {
  readonly re: number;
  readonly im: number;
  readonly value: ComplexNumber;
}
