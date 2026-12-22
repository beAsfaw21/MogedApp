import type { ComplexNumber } from './virtualLabComplexImpedance';
import type {
  MatchingElementModelMap,
  ModelValidityRegion,
} from './virtualLabComponentModels';
import type { EnvironmentalRobustnessConfig } from './virtualLabEnvironmentalRobustness';
import type {
  MatchingElement,
  MatchingNetworkCandidate,
  MatchingSweepConfig,
  MatchingTopologyFamily,
  MatchingTopologyKind,
} from './virtualLabMatching';
import type {
  ESeriesName,
  MetricStatistics,
  ToleranceAnalysisConfig,
} from './virtualLabTolerance';

/**
 * Strongly typed models for Robust RF Matching Network Synthesis and
 * Multi-Condition Optimization.
 *
 * Conventions:
 * - Return Loss RL = -20 log10(|Γ_match|) >= 0 dB (higher RL = better match).
 * - Insertion Loss IL = -20 log10(|S21|) >= 0 dB (lower IL = better transmission).
 * - Transducer Gain G_T in dB (higher G_T = better power transfer).
 * - Passive Thermal NF in dB from Bosma FDT (lower NF = better noise performance).
 * - All optimization objectives are converted internally into a strictly defined
 *   MINIMIZATION scalar score (lower score = better), while reporting raw RF metrics
 *   separately with explicit units and directions.
 * - Never claims global optimality for bounded local/multi-start search.
 */

export type RobustOptParameterField =
  | 'inductanceH'
  | 'capacitanceF'
  | 'resistanceOhm'
  | 'characteristicImpedanceOhm'
  | 'electricalLengthDeg'
  | 'lengthM';

export type RobustOptUnit = 'H' | 'F' | 'Ω' | 'deg' | 'm';

export interface RobustOptDecisionVariable {
  readonly id: string;
  readonly elementId: string;
  readonly elementLabel: string;
  readonly field: RobustOptParameterField;
  readonly unit: RobustOptUnit;
  readonly nominalValue: number;
  readonly lowerBound: number;
  readonly upperBound: number;
  /** Optional relative/absolute search step resolution. */
  readonly stepResolution?: number | null;
  /** Optional IEC 60063 E-series preferred-value rounding constraint (L, C, R). */
  readonly preferredSeries?: ESeriesName | null;
  /** Fixed parameters remain at nominalValue and are not altered during search. */
  readonly enabled: boolean;
}

export type RobustOptScenarioMode =
  | 'nominal'
  | 'frequency'
  | 'environmental'
  | 'tolerance'
  | 'combined';

export type RobustOptObjectiveKind =
  | 'min-worst-reflection'
  | 'max-worst-transducer-gain'
  | 'min-worst-insertion-loss'
  | 'max-min-bandwidth'
  | 'min-worst-noise-figure'
  | 'max-manufacturing-yield'
  | 'weighted-multi-objective';

export type RobustOptObjectiveStatistic =
  | 'worst-case'
  | 'mean'
  | 'percentile-95'
  | 'yield';

export interface RobustOptObjectiveWeights {
  readonly reflection: number;
  readonly transducerGain: number;
  readonly insertionLoss: number;
  readonly bandwidth: number;
  readonly noiseFigure: number;
  readonly yield: number;
}

export interface RobustOptNormalizationScales {
  /** Reference reflection / return-loss scale (dB). */
  readonly returnLossScaleDb: number;
  /** Reference transducer gain scale (dB). */
  readonly transducerGainScaleDb: number;
  /** Reference insertion loss scale (dB). */
  readonly insertionLossScaleDb: number;
  /** Reference bandwidth scale (Hz). */
  readonly bandwidthScaleHz: number;
  /** Reference noise figure scale (dB). */
  readonly noiseFigureScaleDb: number;
  /** Reference manufacturing yield scale (%). */
  readonly yieldScalePct: number;
}

export type RobustOptConstraintMetric =
  | 'returnLossDb'
  | 'insertionLossDb'
  | 'transducerGainDb'
  | 'bandwidthHz'
  | 'noiseFigureDb'
  | 'environmentalCompliancePct'
  | 'manufacturingYieldPct'
  | 'srfRatio';

export interface RobustOptConstraint {
  readonly id: string;
  readonly label: string;
  readonly metric: RobustOptConstraintMetric;
  readonly operator: 'gte' | 'lte';
  readonly threshold: number;
  readonly unit: 'dB' | 'Hz' | '%' | 'ratio';
  readonly enabled: boolean;
}

export type RobustOptAlgorithmKind =
  | 'coordinate-search'
  | 'coarse-to-fine'
  | 'multi-start-coordinate';

export type RobustOptComplianceMode = 'all-valid-points' | 'fraction-threshold';

export interface RobustOptSearchBudget {
  readonly maxIterations: number;
  readonly maxEvaluations: number;
  readonly multiStartCount: number;
  readonly convergenceTol: number;
  readonly seed: number;
  /** Bounded scenario caps to avoid runaway grid x MC multiplication. */
  readonly maxFreqPoints: number;
  readonly maxTempPoints: number;
  readonly maxToleranceSamples: number;
}

export interface RobustOptimizationConfig {
  readonly variables: readonly RobustOptDecisionVariable[];
  readonly scenarioMode: RobustOptScenarioMode;
  readonly objectiveKind: RobustOptObjectiveKind;
  readonly objectiveStatistic: RobustOptObjectiveStatistic;
  readonly weights: RobustOptObjectiveWeights;
  readonly normalization: RobustOptNormalizationScales;
  readonly constraints: readonly RobustOptConstraint[];
  readonly algorithm: RobustOptAlgorithmKind;
  readonly budget: RobustOptSearchBudget;
  readonly complianceMode: RobustOptComplianceMode;
  /** Percentage threshold when complianceMode === 'fraction-threshold'. */
  readonly complianceFractionThresholdPct: number;
  /** When true, also refine/evaluate preferred E-series values after continuous search. */
  readonly evaluatePreferredValues: boolean;
  /** Enforce strict SRF margin (f_max <= srfRatio * SRF) on inductors/capacitors with SRF. */
  readonly enforceSrfMargin: boolean;
  readonly minSrfRatio: number;
  /** Target return loss (dB) defining passband bandwidth. */
  readonly targetReturnLossDb: number;
}

export interface RobustOptConstraintCheck {
  readonly constraintId: string;
  readonly label: string;
  readonly metric: RobustOptConstraintMetric;
  readonly operator: 'gte' | 'lte';
  readonly threshold: number;
  readonly unit: RobustOptConstraint['unit'];
  readonly measuredValue: number | null;
  readonly passed: boolean;
  /** Non-negative violation magnitude in the metric's unit (0 when passed, null if unavailable). */
  readonly violationMagnitude: number | null;
  readonly reason?: string;
}

export interface RobustOptObjectiveContribution {
  readonly term: keyof RobustOptObjectiveWeights;
  readonly label: string;
  readonly rawValue: number | null;
  readonly unit: 'dB' | 'Hz' | '%';
  readonly normalizedTerm: number | null;
  readonly weight: number;
  readonly weightedContribution: number | null;
  readonly available: boolean;
}

export interface RobustOptCompactMetrics {
  readonly nominalReturnLossDb: number | null;
  readonly nominalInsertionLossDb: number | null;
  readonly nominalTransducerGainDb: number | null;
  readonly nominalNoiseFigureDb: number | null;
  readonly nominalBandwidthHz: number | null;
  readonly worstReturnLossDb: number | null;
  readonly worstInsertionLossDb: number | null;
  readonly worstTransducerGainDb: number | null;
  readonly worstNoiseFigureDb: number | null;
  readonly minBandwidthHz: number | null;
  readonly meanReturnLossDb: number | null;
  readonly meanInsertionLossDb: number | null;
  readonly meanTransducerGainDb: number | null;
  readonly meanNoiseFigureDb: number | null;
  readonly p95InsertionLossDb: number | null;
  readonly p95NoiseFigureDb: number | null;
  readonly worstFreqHz: number | null;
  readonly worstTempC: number | null;
  readonly envCompliancePct: number | null;
  readonly envCompliant: boolean | null;
  readonly manufacturingYieldPct: number | null;
  readonly worstValidityRegion: ModelValidityRegion;
  readonly minSrfMarginRatio: number | null;
  readonly validOperatingPoints: number;
  readonly invalidOperatingPoints: number;
  readonly totalOperatingPoints: number;
  readonly returnLossStats: MetricStatistics | null;
  readonly insertionLossStats: MetricStatistics | null;
}

export interface RobustOptCandidateEvaluation {
  readonly evalIndex: number;
  readonly iteration: number;
  readonly label: string;
  readonly isPreferredVariant: boolean;
  readonly variableValues: Readonly<Record<string, number>>;
  readonly objectiveScore: number | null;
  readonly objectiveDirection: 'minimize-score';
  readonly objectiveContributions: readonly RobustOptObjectiveContribution[];
  readonly metrics: RobustOptCompactMetrics;
  readonly feasible: boolean;
  readonly passedConstraints: readonly RobustOptConstraintCheck[];
  readonly failedConstraints: readonly RobustOptConstraintCheck[];
  readonly numericalFailures: number;
  readonly invalidReasons: readonly string[];
  readonly cacheHit: boolean;
}

export interface RobustOptHistoryPoint {
  readonly evalIndex: number;
  readonly iteration: number;
  readonly objectiveScore: number | null;
  readonly bestFeasibleScore: number | null;
  readonly feasible: boolean;
  readonly isPreferredVariant: boolean;
  readonly manufacturingYieldPct: number | null;
  readonly worstReturnLossDb: number | null;
  readonly worstInsertionLossDb: number | null;
}

export type RobustOptTerminationReason =
  | 'converged'
  | 'evaluation-budget'
  | 'iteration-budget'
  | 'no-feasible-candidate'
  | 'cancelled'
  | 'numerical-failure';

export interface RobustOptVariableDelta {
  readonly variableId: string;
  readonly elementLabel: string;
  readonly field: RobustOptParameterField;
  readonly unit: RobustOptUnit;
  readonly originalNominal: number;
  readonly optimizedValue: number;
  readonly preferredValue: number | null;
  readonly absoluteDelta: number;
  readonly relativeDeltaPct: number;
  readonly preferredDeviationPct: number | null;
}

export interface RobustOptComparisonEntry {
  readonly role: 'original' | 'nominal-loss-aware' | 'robust-continuous' | 'robust-preferred';
  readonly label: string;
  readonly objectiveScore: number | null;
  readonly feasible: boolean;
  readonly failedConstraintCount: number;
  readonly metrics: RobustOptCompactMetrics;
  readonly elementValues: readonly RobustOptVariableDelta[];
}

export interface RobustOptParetoPoint {
  readonly evalIndex: number;
  readonly label: string;
  readonly feasible: boolean;
  readonly worstReturnLossDb: number;
  readonly worstInsertionLossDb: number;
  readonly manufacturingYieldPct: number | null;
  readonly objectiveScore: number | null;
}

export interface RobustOptReportSummary {
  readonly scenarioMode: RobustOptScenarioMode;
  readonly algorithm: RobustOptAlgorithmKind;
  readonly objectiveKind: RobustOptObjectiveKind;
  readonly objectiveStatistic: RobustOptObjectiveStatistic;
  readonly weights: RobustOptObjectiveWeights;
  readonly normalization: RobustOptNormalizationScales;
  readonly noiseAccountingMode: 'component-thermal' | 'equivalent-noise-parameters' | 'none';
  readonly seed: number;
  readonly iterationsCompleted: number;
  readonly evaluationsPerformed: number;
  readonly cacheHits: number;
  readonly terminationReason: RobustOptTerminationReason;
  readonly terminationMessage: string;
  readonly isGlobalOptimumGuaranteed: false;
  readonly variables: ReadonlyArray<{
    readonly elementLabel: string;
    readonly field: RobustOptParameterField;
    readonly unit: RobustOptUnit;
    readonly nominalValue: number;
    readonly lowerBound: number;
    readonly upperBound: number;
    readonly enabled: boolean;
    readonly preferredSeries: ESeriesName | null;
  }>;
  readonly constraints: readonly RobustOptConstraint[];
  readonly originalSummary: {
    readonly feasible: boolean;
    readonly objectiveScore: number | null;
    readonly nominalRlDb: number | null;
    readonly worstRlDb: number | null;
    readonly worstIlDb: number | null;
    readonly worstGainDb: number | null;
    readonly worstNfDb: number | null;
    readonly envCompliancePct: number | null;
    readonly yieldPct: number | null;
  };
  readonly bestFeasibleSummary: {
    readonly label: string;
    readonly isPreferredVariant: boolean;
    readonly objectiveScore: number | null;
    readonly nominalRlDb: number | null;
    readonly worstRlDb: number | null;
    readonly worstIlDb: number | null;
    readonly worstGainDb: number | null;
    readonly worstNfDb: number | null;
    readonly minBandwidthHz: number | null;
    readonly envCompliancePct: number | null;
    readonly yieldPct: number | null;
    readonly worstFreqHz: number | null;
    readonly worstTempC: number | null;
    readonly failedConstraintCount: number;
  } | null;
  readonly variableDeltas: readonly RobustOptVariableDelta[];
  readonly assumptions: readonly string[];
  readonly limitations: readonly string[];
}

export interface RobustOptimizationResult {
  readonly ok: boolean;
  readonly errors: readonly string[];
  readonly warnings: readonly string[];
  readonly config: RobustOptimizationConfig;
  readonly noiseAccountingMode: 'component-thermal' | 'equivalent-noise-parameters' | 'none';
  readonly terminationReason: RobustOptTerminationReason;
  readonly terminationMessage: string;
  readonly iterationsCompleted: number;
  readonly evaluationsPerformed: number;
  readonly cacheHits: number;
  readonly isGlobalOptimumGuaranteed: false;
  readonly originalEvaluation: RobustOptCandidateEvaluation | null;
  readonly nominalLossAwareEvaluation: RobustOptCandidateEvaluation | null;
  readonly bestFeasibleEvaluation: RobustOptCandidateEvaluation | null;
  readonly bestObjectiveInfeasibleEvaluation: RobustOptCandidateEvaluation | null;
  readonly preferredCandidateEvaluation: RobustOptCandidateEvaluation | null;
  readonly optimizedCandidate: MatchingNetworkCandidate | null;
  readonly preferredCandidate: MatchingNetworkCandidate | null;
  readonly variableDeltas: readonly RobustOptVariableDelta[];
  readonly comparison: readonly RobustOptComparisonEntry[];
  readonly history: readonly RobustOptHistoryPoint[];
  readonly paretoSample: readonly RobustOptParetoPoint[];
  readonly assumptions: readonly string[];
  readonly limitations: readonly string[];
  readonly reportSummary: RobustOptReportSummary | null;
}

/**
 * Versioned v5 matching-design JSON export extending v4 with optional
 * robustOptimizationConfig ONLY (no candidate histories, grid arrays, or MC arrays).
 * v1, v2, v3, and v4 files remain fully importable.
 */
export interface MatchingDesignExportV5 {
  readonly schema: 'mogedlab-matching-design/v5';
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
  readonly robustOptimizationConfig?: RobustOptimizationConfig | null;
  readonly notes: readonly string[];
}
