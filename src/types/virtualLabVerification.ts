/**
 * Strongly typed models for the MogedLab RF Analysis Verification, Validation,
 * and Reproducible Benchmark Suite.
 *
 * Scientific classification (strictly separated):
 * - 'independent-reference': expected values computed by standalone analytical
 *   equations that DO NOT import the production module under test.
 * - 'cross-module-consistency': compares two mathematically equivalent production
 *   representations (NOT labeled as independent validation).
 * - 'numerical-stability': verifies explicit boundary/singularity/non-finite
 *   handling (valid, structured warning, rejected, or unavailable).
 */

export type VerificationDomain =
  | 'impedance'
  | 'transmission-line'
  | 'two-port'
  | 'stability'
  | 'gain'
  | 'noise'
  | 'matching'
  | 'component-model'
  | 'tolerance'
  | 'environmental'
  | 'robust-optimization'
  | 'touchstone'
  | 'boundary';

export type VerificationMethodKind =
  | 'independent-reference'
  | 'cross-module-consistency'
  | 'numerical-stability';

export type VerificationStatus = 'pass' | 'fail' | 'unavailable';

export interface NumericalToleranceSpec {
  /** Absolute tolerance ε_abs (>= 0). */
  readonly abs: number;
  /** Relative tolerance ε_rel (>= 0). */
  readonly rel: number;
  /** Engineering justification for the chosen tolerance. */
  readonly rationale: string;
}

export interface ComparisonEvaluation {
  readonly passed: boolean;
  readonly status: VerificationStatus;
  readonly actual: number | null;
  readonly expected: number | null;
  readonly absError: number | null;
  readonly relError: number | null;
  readonly allowedError: number | null;
  readonly message: string;
}

export interface BenchmarkScalarMetricResult {
  readonly metric: string;
  readonly unit: string;
  readonly actual: number | null;
  readonly expected: number | null;
  readonly absError: number | null;
  readonly relError: number | null;
  readonly tolerance: NumericalToleranceSpec;
  readonly status: VerificationStatus;
  readonly note?: string;
}

export interface VerificationBenchmarkResult {
  readonly id: string;
  readonly domain: VerificationDomain;
  readonly methodKind: VerificationMethodKind;
  readonly title: string;
  readonly description: string;
  readonly inputSummary: string;
  readonly derivation: string;
  readonly assumptions: readonly string[];
  readonly implementationVersion: string;
  readonly seed?: number;
  readonly status: VerificationStatus;
  readonly metrics: readonly BenchmarkScalarMetricResult[];
  readonly diagnostics: readonly string[];
}

export type VerificationSuiteId =
  | 'all'
  | 'independent-references'
  | 'cross-module-consistency'
  | 'numerical-stability';

export interface VerificationSuiteResult {
  readonly reportId: string;
  readonly generatedAtIso: string;
  readonly applicationVersion: string;
  readonly schemaVersion: 'mogedlab-verification-report/v1';
  readonly suiteId: VerificationSuiteId;
  readonly domainFilter: VerificationDomain | 'all';
  readonly totalCount: number;
  readonly passCount: number;
  readonly failCount: number;
  readonly unavailableCount: number;
  readonly results: readonly VerificationBenchmarkResult[];
  readonly assumptions: readonly string[];
  readonly limitations: readonly string[];
}

export type ReproducibleAnalysisKind =
  | 'matching-synthesis'
  | 'tolerance-analysis'
  | 'environmental-robustness'
  | 'robust-optimization'
  | 'rf-benchmark-suite';

/**
 * Versioned reproducible analysis record storing ONLY configuration and compact
 * summary status (never large waveform, grid, or Monte Carlo sample arrays).
 * Distinguishes configuration reproducibility from numerical result reproducibility.
 */
export interface RfAnalysisRecordV1 {
  readonly schema: 'mogedlab-rf-analysis-record/v1';
  readonly recordId: string;
  readonly createdAtIso: string;
  readonly applicationVersion: string;
  readonly analysisType: ReproducibleAnalysisKind;
  readonly referenceImpedanceOhm: number;
  readonly frequencyConfig: {
    readonly startHz: number;
    readonly stopHz: number;
    readonly points: number;
    readonly spacing: 'linear' | 'logarithmic';
    readonly centerFrequencyHz: number;
  };
  readonly temperatureConfig: {
    readonly physicalTempK: number;
    readonly referenceTempK: number;
    readonly sweepStartC?: number;
    readonly sweepStopC?: number;
    readonly sweepPoints?: number;
  };
  readonly noiseAccountingMode: 'component-thermal' | 'equivalent-noise-parameters' | 'none';
  readonly seed: number | null;
  readonly samplingAssumptions: readonly string[];
  readonly matchingDesignConfig?: Readonly<Record<string, unknown>> | null;
  readonly componentModelsConfig?: Readonly<Record<string, unknown>> | null;
  readonly toleranceConfig?: Readonly<Record<string, unknown>> | null;
  readonly correlationConfig?: Readonly<Record<string, unknown>> | null;
  readonly optimizationConfig?: Readonly<Record<string, unknown>> | null;
  readonly resultSummary: {
    readonly status: 'pass' | 'fail' | 'unavailable' | 'recorded';
    readonly metrics: Readonly<Record<string, number | string | boolean | null>>;
  };
  readonly notes: readonly string[];
}
