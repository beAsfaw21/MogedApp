import type {
  MatchingElementModelMap,
  ModelValidityRegion,
} from '../../types/virtualLabComponentModels';
import type { EnvironmentalRobustnessConfig } from '../../types/virtualLabEnvironmentalRobustness';
import type {
  MatchingElement,
  MatchingNetworkCandidate,
  MatchingSweepConfig,
} from '../../types/virtualLabMatching';
import type {
  ESeriesName,
  ToleranceAnalysisConfig,
} from '../../types/virtualLabTolerance';
import type {
  MatchingDesignExportV5,
  RobustOptAlgorithmKind,
  RobustOptCandidateEvaluation,
  RobustOptCompactMetrics,
  RobustOptComparisonEntry,
  RobustOptConstraint,
  RobustOptConstraintCheck,
  RobustOptDecisionVariable,
  RobustOptHistoryPoint,
  RobustOptObjectiveContribution,
  RobustOptObjectiveWeights,
  RobustOptParameterField,
  RobustOptParetoPoint,
  RobustOptReportSummary,
  RobustOptTerminationReason,
  RobustOptUnit,
  RobustOptVariableDelta,
  RobustOptimizationConfig,
  RobustOptimizationResult,
} from '../../types/virtualLabRobustOptimization';
import { STANDARD_NOISE_TEMP_K } from '../../types/virtualLabCascadedNoise';
import { SPEED_OF_LIGHT_M_PER_S } from '../../types/virtualLabTransmissionLine';
import {
  getEffectiveModelForElement,
  resolveCapacitorParams,
  resolveInductorParams,
} from './componentModels';
import {
  MAX_ENV_GRID_CELLS,
  MAX_ENV_MC_EVAL_BUDGET,
  createDefaultEnvironmentalConfig,
  exportMatchingDesignV4Json,
  importMatchingDesignV1V2V3V4Json,
  runEnvironmentalRobustnessAnalysis,
  validateEnvironmentalConfig,
} from './environmentalRobustness';
import {
  evaluateMatchingNetworkLossAware,
  optimizeMatchingLossAware,
} from './lossAwareMatching';
import {
  createDefaultToleranceConfig,
  createSeededRng,
  runToleranceAnalysis,
  selectNearestESeriesValue,
  validateToleranceConfig,
} from './toleranceAnalysis';

// ── Explicit Bounds & Engineering Metadata ───────────────────────────

export const MIN_ROBUST_OPT_ITERATIONS = 1;
export const MAX_ROBUST_OPT_ITERATIONS = 60;
export const DEFAULT_ROBUST_OPT_ITERATIONS = 15;
export const MIN_ROBUST_OPT_EVALUATIONS = 1;
export const MAX_ROBUST_OPT_EVALUATIONS = 250;
export const DEFAULT_ROBUST_OPT_EVALUATIONS = 60;
export const MAX_ROBUST_OPT_MULTISTART = 6;
export const MAX_ROBUST_OPT_FREQ_POINTS = 41;
export const MAX_ROBUST_OPT_TEMP_POINTS = 15;
export const MAX_ROBUST_OPT_TOL_SAMPLES = 150;
export const DEFAULT_ROBUST_OPT_FREQ_POINTS = 11;
export const DEFAULT_ROBUST_OPT_TEMP_POINTS = 5;
export const DEFAULT_ROBUST_OPT_TOL_SAMPLES = 30;
export const DEFAULT_MIN_SRF_RATIO = 1.2;

export const ROBUST_OPT_ASSUMPTIONS: readonly string[] = [
  'Every candidate is an immutable clone evaluated through existing MogedLab analytical RF engines (evaluateMatchingNetworkLossAware, runEnvironmentalRobustnessAnalysis, runToleranceAnalysis) using identical scenario settings.',
  'Return Loss follows the positive dB convention RL = −20 log₁₀(|Γ_match|); higher RL is better match. Insertion Loss IL = −20 log₁₀(|S₂₁|) is minimized; Transducer Gain G_T is maximized; passive thermal NF is minimized.',
  'All objective functions are mapped internally to a documented minimization scalar score (lower = better); raw RF metrics retain their original engineering units and directions.',
  'Weighted multi-objective scores normalize each active metric by its configured positive reference scale before applying normalized weights (weights sum to 1).',
  'Passive thermal noise uses Bosma fluctuation-dissipation theorem at Kelvin temperature and respects noiseAccountingMode (suppressed under equivalent-noise-parameters to avoid double-counting).',
  'Fixed-seed Mulberry32 PRNG guarantees reproducible multi-start and tolerance-aware optimization runs.',
];

export const ROBUST_OPT_LIMITATIONS: readonly string[] = [
  'Bounded coordinate, coarse-to-fine, and multi-start searches are deterministic local/sampled heuristics and do NOT guarantee a global optimum.',
  'Preferred E-series (E12/E24/E48/E96) selection performs mathematical decade rounding only and does NOT imply commercial part availability, ratings, or part numbers.',
  'When evaluating a bounded Pareto comparison, only evaluated candidates are compared — the subset is NOT guaranteed to represent the complete theoretical Pareto frontier.',
  'Candidates with invalid, singular, missing, or SRF-violating operating points are never marked feasible under strict all-valid-points compliance.',
  'Missing metrics are excluded explicitly from weighted multi-objective normalization rather than silently replaced with zero.',
];

const VALIDITY_RANK: Readonly<Record<ModelValidityRegion, number>> = {
  valid: 0,
  'approaching-srf': 1,
  'near-srf': 2,
  'beyond-srf': 3,
  invalid: 4,
};

function worstValidity(a: ModelValidityRegion, b: ModelValidityRegion): ModelValidityRegion {
  return VALIDITY_RANK[b] > VALIDITY_RANK[a] ? b : a;
}

function physicalLengthMFromElectricalDeg(
  deg: number,
  freqHz: number,
  velocityFactor: number
): number {
  const lambdaM = (SPEED_OF_LIGHT_M_PER_S * velocityFactor) / freqHz;
  return (deg / 360) * lambdaM;
}

function electricalDegFromPhysicalLengthM(
  lengthM: number,
  freqHz: number,
  velocityFactor: number
): number {
  const lambdaM = (SPEED_OF_LIGHT_M_PER_S * velocityFactor) / freqHz;
  return (lengthM / lambdaM) * 360;
}

function isESeriesSupportedField(field: RobustOptParameterField): boolean {
  return field === 'inductanceH' || field === 'capacitanceF' || field === 'resistanceOhm';
}

function finiteOrNull(v: number | null | undefined): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function safeFiniteMax(vals: readonly (number | null)[]): number | null {
  let out: number | null = null;
  for (const v of vals) {
    if (v !== null && Number.isFinite(v)) {
      if (out === null || v > out) out = v;
    }
  }
  return out;
}

function safeFiniteMin(vals: readonly (number | null)[]): number | null {
  let out: number | null = null;
  for (const v of vals) {
    if (v !== null && Number.isFinite(v)) {
      if (out === null || v < out) out = v;
    }
  }
  return out;
}

function safeMean(vals: readonly (number | null)[]): number | null {
  let sum = 0;
  let count = 0;
  for (const v of vals) {
    if (v !== null && Number.isFinite(v)) {
      sum += v;
      count += 1;
    }
  }
  return count > 0 ? sum / count : null;
}

function safePercentile(vals: readonly (number | null)[], p: number): number | null {
  const finite = vals.filter((v): v is number => v !== null && Number.isFinite(v)).sort((a, b) => a - b);
  if (finite.length === 0) return null;
  if (finite.length === 1) return finite[0];
  const pos = (p / 100) * (finite.length - 1);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  const frac = pos - lo;
  return finite[lo] + (finite[hi] - finite[lo]) * frac;
}

// ── Decision Variable Extraction & Default Config ────────────────────

export function extractSupportedDecisionVariables(
  candidate: MatchingNetworkCandidate
): RobustOptDecisionVariable[] {
  const vars: RobustOptDecisionVariable[] = [];
  for (const el of candidate.elements) {
    if (el.inductanceH !== undefined && el.inductanceH > 0) {
      vars.push({
        id: `${el.id}:inductanceH`,
        elementId: el.id,
        elementLabel: el.label,
        field: 'inductanceH',
        unit: 'H',
        nominalValue: el.inductanceH,
        lowerBound: Math.max(1e-13, el.inductanceH * 0.4),
        upperBound: el.inductanceH * 2.5,
        stepResolution: null,
        preferredSeries: null,
        enabled: true,
      });
    }
    if (el.capacitanceF !== undefined && el.capacitanceF > 0) {
      vars.push({
        id: `${el.id}:capacitanceF`,
        elementId: el.id,
        elementLabel: el.label,
        field: 'capacitanceF',
        unit: 'F',
        nominalValue: el.capacitanceF,
        lowerBound: Math.max(1e-16, el.capacitanceF * 0.4),
        upperBound: el.capacitanceF * 2.5,
        stepResolution: null,
        preferredSeries: null,
        enabled: true,
      });
    }
    if (el.resistanceOhm !== undefined && el.resistanceOhm > 0) {
      vars.push({
        id: `${el.id}:resistanceOhm`,
        elementId: el.id,
        elementLabel: el.label,
        field: 'resistanceOhm',
        unit: 'Ω',
        nominalValue: el.resistanceOhm,
        lowerBound: Math.max(1e-3, el.resistanceOhm * 0.5),
        upperBound: el.resistanceOhm * 2.0,
        stepResolution: null,
        preferredSeries: null,
        enabled: false,
      });
    }
    if (el.characteristicImpedanceOhm !== undefined && el.characteristicImpedanceOhm > 0) {
      vars.push({
        id: `${el.id}:characteristicImpedanceOhm`,
        elementId: el.id,
        elementLabel: el.label,
        field: 'characteristicImpedanceOhm',
        unit: 'Ω',
        nominalValue: el.characteristicImpedanceOhm,
        lowerBound: Math.max(10, el.characteristicImpedanceOhm * 0.6),
        upperBound: Math.min(200, el.characteristicImpedanceOhm * 1.6),
        stepResolution: null,
        preferredSeries: null,
        enabled: false,
      });
    }
    if (el.electricalLengthDeg !== undefined && el.electricalLengthDeg > 0) {
      vars.push({
        id: `${el.id}:electricalLengthDeg`,
        elementId: el.id,
        elementLabel: el.label,
        field: 'electricalLengthDeg',
        unit: 'deg',
        nominalValue: el.electricalLengthDeg,
        lowerBound: Math.max(1, el.electricalLengthDeg * 0.4),
        upperBound: Math.min(179, el.electricalLengthDeg * 1.8),
        stepResolution: null,
        preferredSeries: null,
        enabled: true,
      });
    }
    if (el.lengthM !== undefined && el.lengthM > 0) {
      vars.push({
        id: `${el.id}:lengthM`,
        elementId: el.id,
        elementLabel: el.label,
        field: 'lengthM',
        unit: 'm',
        nominalValue: el.lengthM,
        lowerBound: Math.max(1e-5, el.lengthM * 0.4),
        upperBound: el.lengthM * 1.8,
        stepResolution: null,
        preferredSeries: null,
        enabled: false,
      });
    }
  }
  return vars;
}

export function createDefaultRobustOptimizationConfig(
  candidate: MatchingNetworkCandidate,
  sweepConfig?: Partial<MatchingSweepConfig>
): RobustOptimizationConfig {
  const targetRl = sweepConfig?.targetReturnLossDb ?? 15;
  const f0 = candidate.centerFrequencyHz;
  const spanHz =
    sweepConfig?.startHz !== undefined && sweepConfig?.stopHz !== undefined
      ? Math.max(1, sweepConfig.stopHz - sweepConfig.startHz)
      : Math.max(1, f0 * 0.4);
  return {
    variables: extractSupportedDecisionVariables(candidate),
    scenarioMode: 'frequency',
    objectiveKind: 'min-worst-reflection',
    objectiveStatistic: 'worst-case',
    weights: {
      reflection: 0.4,
      transducerGain: 0.2,
      insertionLoss: 0.2,
      bandwidth: 0.1,
      noiseFigure: 0.1,
      yield: 0,
    },
    normalization: {
      returnLossScaleDb: 20,
      transducerGainScaleDb: 3,
      insertionLossScaleDb: 3,
      bandwidthScaleHz: spanHz,
      noiseFigureScaleDb: 3,
      yieldScalePct: 100,
    },
    constraints: [
      {
        id: 'ro-rl',
        label: 'Worst Return Loss',
        metric: 'returnLossDb',
        operator: 'gte',
        threshold: Math.max(1, targetRl - 3),
        unit: 'dB',
        enabled: true,
      },
      {
        id: 'ro-il',
        label: 'Worst Insertion Loss',
        metric: 'insertionLossDb',
        operator: 'lte',
        threshold: 3,
        unit: 'dB',
        enabled: false,
      },
      {
        id: 'ro-gt',
        label: 'Worst Transducer Gain',
        metric: 'transducerGainDb',
        operator: 'gte',
        threshold: -3,
        unit: 'dB',
        enabled: false,
      },
      {
        id: 'ro-bw',
        label: 'Minimum Bandwidth',
        metric: 'bandwidthHz',
        operator: 'gte',
        threshold: Math.max(1, spanHz * 0.15),
        unit: 'Hz',
        enabled: false,
      },
      {
        id: 'ro-nf',
        label: 'Worst Passive Thermal NF',
        metric: 'noiseFigureDb',
        operator: 'lte',
        threshold: 3,
        unit: 'dB',
        enabled: false,
      },
      {
        id: 'ro-env',
        label: 'Env Operating Compliance',
        metric: 'environmentalCompliancePct',
        operator: 'gte',
        threshold: 95,
        unit: '%',
        enabled: false,
      },
      {
        id: 'ro-yield',
        label: 'Manufacturing Yield',
        metric: 'manufacturingYieldPct',
        operator: 'gte',
        threshold: 85,
        unit: '%',
        enabled: false,
      },
    ],
    algorithm: 'coarse-to-fine',
    budget: {
      maxIterations: DEFAULT_ROBUST_OPT_ITERATIONS,
      maxEvaluations: DEFAULT_ROBUST_OPT_EVALUATIONS,
      multiStartCount: 3,
      convergenceTol: 1e-4,
      seed: 42,
      maxFreqPoints: DEFAULT_ROBUST_OPT_FREQ_POINTS,
      maxTempPoints: DEFAULT_ROBUST_OPT_TEMP_POINTS,
      maxToleranceSamples: DEFAULT_ROBUST_OPT_TOL_SAMPLES,
    },
    complianceMode: 'all-valid-points',
    complianceFractionThresholdPct: 95,
    evaluatePreferredValues: true,
    enforceSrfMargin: false,
    minSrfRatio: DEFAULT_MIN_SRF_RATIO,
    targetReturnLossDb: targetRl,
  };
}

// ── Validation ───────────────────────────────────────────────────────

export function validateRobustOptimizationConfig(
  config: RobustOptimizationConfig,
  candidate: MatchingNetworkCandidate
): { ok: boolean; errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];

  const elById = new Map(candidate.elements.map((el) => [el.id, el]));
  const seenIds = new Set<string>();
  const activeLengthPairs = new Set<string>();

  for (const v of config.variables) {
    if (seenIds.has(v.id)) {
      errors.push(`Duplicate decision variable ID "${v.id}".`);
    }
    seenIds.add(v.id);
    const el = elById.get(v.elementId);
    if (!el) {
      errors.push(`Decision variable "${v.id}" references missing element "${v.elementId}".`);
      continue;
    }
    const curVal = el[v.field];
    if (curVal === undefined || !Number.isFinite(curVal) || curVal <= 0) {
      if (v.enabled) {
        errors.push(`Variable "${v.elementLabel}.${v.field}" is not supported/positive on this element.`);
      }
    }
    if (!Number.isFinite(v.lowerBound) || !Number.isFinite(v.upperBound)) {
      errors.push(`Variable "${v.elementLabel}.${v.field}" has non-finite bounds.`);
    } else if (v.lowerBound <= 0) {
      errors.push(`Variable "${v.elementLabel}.${v.field}" lower bound must be strictly positive.`);
    } else if (v.upperBound <= v.lowerBound) {
      errors.push(`Variable "${v.elementLabel}.${v.field}" upper bound must exceed lower bound.`);
    }
    if (v.field === 'electricalLengthDeg' && (v.upperBound >= 180 || v.lowerBound < 0.1)) {
      if (v.enabled) {
        warnings.push(
          `Electrical length bounds for ${v.elementLabel} should stay inside (0.1°, 180°) to avoid stub/line singularities.`
        );
      }
    }
    if (v.stepResolution !== null && v.stepResolution !== undefined) {
      if (!Number.isFinite(v.stepResolution) || v.stepResolution <= 0) {
        errors.push(`Variable "${v.elementLabel}.${v.field}" stepResolution must be > 0.`);
      }
    }
    if (v.preferredSeries && !isESeriesSupportedField(v.field)) {
      errors.push(`E-series preferred values are only supported on L, C, and R (not ${v.field}).`);
    }
    if (v.enabled && (v.field === 'electricalLengthDeg' || v.field === 'lengthM')) {
      if (activeLengthPairs.has(v.elementId)) {
        errors.push(
          `Element "${v.elementLabel}" cannot simultaneously optimize both electricalLengthDeg and lengthM (coupled physical parameters).`
        );
      }
      activeLengthPairs.add(v.elementId);
    }
  }

  const enabledVars = config.variables.filter((v) => v.enabled);
  if (enabledVars.length === 0) {
    errors.push('At least one optimization decision variable must be enabled.');
  }

  // Budget validation
  const b = config.budget;
  if (!Number.isInteger(b.maxIterations) || b.maxIterations < MIN_ROBUST_OPT_ITERATIONS || b.maxIterations > MAX_ROBUST_OPT_ITERATIONS) {
    errors.push(`maxIterations must be an integer in [${MIN_ROBUST_OPT_ITERATIONS}, ${MAX_ROBUST_OPT_ITERATIONS}].`);
  }
  if (!Number.isInteger(b.maxEvaluations) || b.maxEvaluations < MIN_ROBUST_OPT_EVALUATIONS || b.maxEvaluations > MAX_ROBUST_OPT_EVALUATIONS) {
    errors.push(`maxEvaluations must be an integer in [${MIN_ROBUST_OPT_EVALUATIONS}, ${MAX_ROBUST_OPT_EVALUATIONS}].`);
  }
  if (!Number.isInteger(b.multiStartCount) || b.multiStartCount < 1 || b.multiStartCount > MAX_ROBUST_OPT_MULTISTART) {
    errors.push(`multiStartCount must be an integer in [1, ${MAX_ROBUST_OPT_MULTISTART}].`);
  }
  if (!Number.isFinite(b.convergenceTol) || b.convergenceTol < 0) {
    errors.push('convergenceTol must be a non-negative finite number.');
  }
  if (!Number.isFinite(b.seed)) {
    errors.push('seed must be a finite number.');
  }
  if (!Number.isInteger(b.maxFreqPoints) || b.maxFreqPoints < 1 || b.maxFreqPoints > MAX_ROBUST_OPT_FREQ_POINTS) {
    errors.push(`maxFreqPoints must be an integer in [1, ${MAX_ROBUST_OPT_FREQ_POINTS}].`);
  }
  if (!Number.isInteger(b.maxTempPoints) || b.maxTempPoints < 1 || b.maxTempPoints > MAX_ROBUST_OPT_TEMP_POINTS) {
    errors.push(`maxTempPoints must be an integer in [1, ${MAX_ROBUST_OPT_TEMP_POINTS}].`);
  }
  if (!Number.isInteger(b.maxToleranceSamples) || b.maxToleranceSamples < 1 || b.maxToleranceSamples > MAX_ROBUST_OPT_TOL_SAMPLES) {
    errors.push(`maxToleranceSamples must be an integer in [1, ${MAX_ROBUST_OPT_TOL_SAMPLES}].`);
  }

  // Prevent runaway combined grid * MC * candidate evaluations
  if (config.scenarioMode === 'combined') {
    const perEvalBudget = b.maxFreqPoints * b.maxTempPoints * b.maxToleranceSamples;
    if (perEvalBudget > MAX_ENV_MC_EVAL_BUDGET) {
      errors.push(
        `Combined per-candidate work (${perEvalBudget}) exceeds cap ${MAX_ENV_MC_EVAL_BUDGET}. Reduce freq/temp points or tolerance samples.`
      );
    }
  }
  if (
    (config.scenarioMode === 'environmental' || config.scenarioMode === 'combined') &&
    b.maxFreqPoints * b.maxTempPoints > MAX_ENV_GRID_CELLS
  ) {
    errors.push(`Environmental grid (${b.maxFreqPoints} × ${b.maxTempPoints}) exceeds cap ${MAX_ENV_GRID_CELLS}.`);
  }

  // Objective weights & normalization
  const w = config.weights;
  const weightEntries = Object.entries(w) as Array<[keyof RobustOptObjectiveWeights, number]>;
  let wSum = 0;
  for (const [k, val] of weightEntries) {
    if (!Number.isFinite(val) || val < 0) {
      errors.push(`Objective weight "${k}" must be finite and >= 0.`);
    } else {
      wSum += val;
    }
  }
  if (config.objectiveKind === 'weighted-multi-objective' && wSum <= 1e-12) {
    errors.push('Weighted multi-objective optimization requires at least one positive weight.');
  }

  const n = config.normalization;
  for (const [k, val] of Object.entries(n)) {
    if (!Number.isFinite(val) || val <= 0) {
      errors.push(`Normalization scale "${k}" must be finite and strictly positive.`);
    }
  }

  if (
    config.complianceFractionThresholdPct < 0 ||
    config.complianceFractionThresholdPct > 100 ||
    !Number.isFinite(config.complianceFractionThresholdPct)
  ) {
    errors.push('complianceFractionThresholdPct must be within [0, 100].');
  }
  if (!Number.isFinite(config.targetReturnLossDb) || config.targetReturnLossDb <= 0) {
    errors.push('targetReturnLossDb must be strictly positive.');
  }
  if (!Number.isFinite(config.minSrfRatio) || config.minSrfRatio <= 1) {
    errors.push('minSrfRatio must be strictly greater than 1.');
  }

  for (const cr of config.constraints) {
    if (!Number.isFinite(cr.threshold)) {
      errors.push(`Constraint "${cr.label}" threshold must be finite.`);
    }
    if ((cr.unit === 'Hz' || cr.unit === 'ratio') && cr.threshold <= 0) {
      errors.push(`Constraint "${cr.label}" threshold must be strictly positive.`);
    }
    if (cr.unit === '%' && (cr.threshold < 0 || cr.threshold > 100)) {
      errors.push(`Constraint "${cr.label}" threshold must be within [0, 100]%.`);
    }
  }

  if (
    config.objectiveKind === 'max-manufacturing-yield' &&
    config.scenarioMode !== 'tolerance' &&
    config.scenarioMode !== 'combined'
  ) {
    errors.push(
      'Yield objective ("max-manufacturing-yield") requires scenarioMode "tolerance" or "combined".'
    );
  }

  return { ok: errors.length === 0, errors, warnings };
}

// ── Immutable Candidate Materialization & SRF Evaluation ─────────────

function clampToVariableBounds(
  raw: number,
  v: RobustOptDecisionVariable
): number {
  let val = Math.max(v.lowerBound, Math.min(v.upperBound, raw));
  if (v.stepResolution && v.stepResolution > 0) {
    const snapped = Math.round((val - v.lowerBound) / v.stepResolution) * v.stepResolution + v.lowerBound;
    val = Math.max(v.lowerBound, Math.min(v.upperBound, snapped));
  }
  return val;
}

export function applyDecisionVariablesToCandidate(
  baseCandidate: MatchingNetworkCandidate,
  variables: readonly RobustOptDecisionVariable[],
  valuesByVarId: Readonly<Record<string, number>>
): MatchingNetworkCandidate {
  const byEl = new Map<string, RobustOptDecisionVariable[]>();
  for (const v of variables) {
    if (!v.enabled) continue;
    const arr = byEl.get(v.elementId) ?? [];
    arr.push(v);
    byEl.set(v.elementId, arr);
  }

  const nextElements: MatchingElement[] = baseCandidate.elements.map((el) => {
    const elVars = byEl.get(el.id);
    if (!elVars || elVars.length === 0) return { ...el };
    let next: MatchingElement = { ...el };
    for (const v of elVars) {
      const raw = valuesByVarId[v.id];
      if (raw === undefined || !Number.isFinite(raw)) continue;
      const clamped = clampToVariableBounds(raw, v);
      if (v.field === 'electricalLengthDeg') {
        const vf = next.velocityFactor ?? 1;
        next = {
          ...next,
          electricalLengthDeg: clamped,
          electricalLengthWavelengths: clamped / 360,
          lengthM: physicalLengthMFromElectricalDeg(clamped, baseCandidate.centerFrequencyHz, vf),
        };
      } else if (v.field === 'lengthM') {
        const vf = next.velocityFactor ?? 1;
        const deg = electricalDegFromPhysicalLengthM(clamped, baseCandidate.centerFrequencyHz, vf);
        next = {
          ...next,
          lengthM: clamped,
          electricalLengthDeg: deg,
          electricalLengthWavelengths: deg / 360,
        };
      } else {
        next = { ...next, [v.field]: clamped };
      }
    }
    return next;
  });

  return {
    ...baseCandidate,
    elements: nextElements,
  };
}

function evaluateMinSrfMarginRatio(
  candidate: MatchingNetworkCandidate,
  modelMap: MatchingElementModelMap,
  fMaxHz: number
): { minRatio: number | null; errors: string[] } {
  const errors: string[] = [];
  let minRatio: number | null = null;
  for (const el of candidate.elements) {
    const model = getEffectiveModelForElement(el, modelMap);
    if (model.kind === 'inductor' && el.inductanceH !== undefined && model.mode === 'non-ideal') {
      const res = resolveInductorParams(el.inductanceH, model);
      if (res.error) {
        errors.push(`${el.label}: ${res.error}`);
      } else if (res.srfHz !== null && fMaxHz > 0) {
        const ratio = res.srfHz / fMaxHz;
        minRatio = minRatio === null ? ratio : Math.min(minRatio, ratio);
      }
    } else if (model.kind === 'capacitor' && el.capacitanceF !== undefined && model.mode === 'non-ideal') {
      const res = resolveCapacitorParams(el.capacitanceF, model);
      if (res.error) {
        errors.push(`${el.label}: ${res.error}`);
      } else if (res.srfHz !== null && fMaxHz > 0) {
        const ratio = res.srfHz / fMaxHz;
        minRatio = minRatio === null ? ratio : Math.min(minRatio, ratio);
      }
    }
  }
  return { minRatio, errors };
}

// ── Objective & Constraint Scoring ───────────────────────────────────

function normalizeWeights(w: RobustOptObjectiveWeights): RobustOptObjectiveWeights {
  const sum =
    w.reflection +
    w.transducerGain +
    w.insertionLoss +
    w.bandwidth +
    w.noiseFigure +
    w.yield;
  if (sum <= 1e-12) return { reflection: 0, transducerGain: 0, insertionLoss: 0, bandwidth: 0, noiseFigure: 0, yield: 0 };
  return {
    reflection: w.reflection / sum,
    transducerGain: w.transducerGain / sum,
    insertionLoss: w.insertionLoss / sum,
    bandwidth: w.bandwidth / sum,
    noiseFigure: w.noiseFigure / sum,
    yield: w.yield / sum,
  };
}

function selectStatisticValue(
  stat: RobustOptimizationConfig['objectiveStatistic'],
  worstVal: number | null,
  meanVal: number | null,
  p95Val: number | null,
  fallbackWorst: number | null
): number | null {
  switch (stat) {
    case 'worst-case':
      return worstVal;
    case 'mean':
      return meanVal;
    case 'percentile-95':
      return p95Val ?? fallbackWorst;
    case 'yield':
      return worstVal;
  }
}

function computeObjectiveScore(
  metrics: RobustOptCompactMetrics,
  config: RobustOptimizationConfig
): { score: number | null; contributions: RobustOptObjectiveContribution[] } {
  const norm = config.normalization;
  const stat = config.objectiveStatistic;

  const rlVal = selectStatisticValue(stat, metrics.worstReturnLossDb, metrics.meanReturnLossDb, null, metrics.worstReturnLossDb);
  const ilVal = selectStatisticValue(stat, metrics.worstInsertionLossDb, metrics.meanInsertionLossDb, metrics.p95InsertionLossDb, metrics.worstInsertionLossDb);
  const gtVal = selectStatisticValue(stat, metrics.worstTransducerGainDb, metrics.meanTransducerGainDb, null, metrics.worstTransducerGainDb);
  const nfVal = selectStatisticValue(stat, metrics.worstNoiseFigureDb, metrics.meanNoiseFigureDb, metrics.p95NoiseFigureDb, metrics.worstNoiseFigureDb);
  const bwVal = metrics.minBandwidthHz ?? metrics.nominalBandwidthHz;
  const yieldVal = metrics.manufacturingYieldPct;

  // Normalized minimization terms (lower = better)
  const termRl = rlVal !== null && Number.isFinite(rlVal) ? -rlVal / norm.returnLossScaleDb : null;
  const termGt = gtVal !== null && Number.isFinite(gtVal) ? -gtVal / norm.transducerGainScaleDb : null;
  const termIl = ilVal !== null && Number.isFinite(ilVal) ? ilVal / norm.insertionLossScaleDb : null;
  const termBw = bwVal !== null && Number.isFinite(bwVal) ? -bwVal / norm.bandwidthScaleHz : null;
  const termNf = nfVal !== null && Number.isFinite(nfVal) ? nfVal / norm.noiseFigureScaleDb : null;
  const termYield = yieldVal !== null && Number.isFinite(yieldVal) ? -yieldVal / norm.yieldScalePct : null;

  const rawByTerm: ReadonlyArray<{
    term: keyof RobustOptObjectiveWeights;
    label: string;
    rawValue: number | null;
    unit: 'dB' | 'Hz' | '%';
    normalizedTerm: number | null;
  }> = [
    { term: 'reflection', label: 'Return Loss (higher=better)', rawValue: rlVal, unit: 'dB', normalizedTerm: termRl },
    { term: 'transducerGain', label: 'Transducer Gain G_T (higher=better)', rawValue: gtVal, unit: 'dB', normalizedTerm: termGt },
    { term: 'insertionLoss', label: 'Insertion Loss (lower=better)', rawValue: ilVal, unit: 'dB', normalizedTerm: termIl },
    { term: 'bandwidth', label: 'Passband Bandwidth (higher=better)', rawValue: bwVal, unit: 'Hz', normalizedTerm: termBw },
    { term: 'noiseFigure', label: 'Passive Thermal NF (lower=better)', rawValue: nfVal, unit: 'dB', normalizedTerm: termNf },
    { term: 'yield', label: 'Manufacturing Yield (higher=better)', rawValue: yieldVal, unit: '%', normalizedTerm: termYield },
  ];

  const nw = normalizeWeights(config.weights);

  if (config.objectiveKind === 'weighted-multi-objective') {
    let weightedSum = 0;
    let activeWeightSum = 0;
    const contributions: RobustOptObjectiveContribution[] = rawByTerm.map((t) => {
      const w = nw[t.term];
      const available = t.normalizedTerm !== null && Number.isFinite(t.normalizedTerm);
      if (w > 0 && available) {
        const wc = w * t.normalizedTerm!;
        weightedSum += wc;
        activeWeightSum += w;
        return { ...t, weight: w, weightedContribution: wc, available: true };
      }
      return { ...t, weight: w, weightedContribution: null, available };
    });
    return {
      score: activeWeightSum > 1e-12 ? weightedSum / activeWeightSum : null,
      contributions,
    };
  }

  let selectedKey: keyof RobustOptObjectiveWeights = 'reflection';
  switch (config.objectiveKind) {
    case 'min-worst-reflection':
      selectedKey = 'reflection';
      break;
    case 'max-worst-transducer-gain':
      selectedKey = 'transducerGain';
      break;
    case 'min-worst-insertion-loss':
      selectedKey = 'insertionLoss';
      break;
    case 'max-min-bandwidth':
      selectedKey = 'bandwidth';
      break;
    case 'min-worst-noise-figure':
      selectedKey = 'noiseFigure';
      break;
    case 'max-manufacturing-yield':
      selectedKey = 'yield';
      break;
  }

  const contributions: RobustOptObjectiveContribution[] = rawByTerm.map((t) => {
    const isSel = t.term === selectedKey;
    const available = t.normalizedTerm !== null && Number.isFinite(t.normalizedTerm);
    return {
      ...t,
      weight: isSel ? 1 : 0,
      weightedContribution: isSel && available ? t.normalizedTerm : null,
      available,
    };
  });
  const sel = rawByTerm.find((t) => t.term === selectedKey);
  return {
    score: sel && sel.normalizedTerm !== null && Number.isFinite(sel.normalizedTerm)
      ? sel.normalizedTerm
      : null,
    contributions,
  };
}

function measureConstraintMetric(
  metric: RobustOptConstraint['metric'],
  metrics: RobustOptCompactMetrics
): number | null {
  switch (metric) {
    case 'returnLossDb':
      return metrics.worstReturnLossDb;
    case 'insertionLossDb':
      return metrics.worstInsertionLossDb;
    case 'transducerGainDb':
      return metrics.worstTransducerGainDb;
    case 'bandwidthHz':
      return metrics.minBandwidthHz ?? metrics.nominalBandwidthHz;
    case 'noiseFigureDb':
      return metrics.worstNoiseFigureDb;
    case 'environmentalCompliancePct':
      return metrics.envCompliancePct;
    case 'manufacturingYieldPct':
      return metrics.manufacturingYieldPct;
    case 'srfRatio':
      return metrics.minSrfMarginRatio;
  }
}

function evaluateConstraints(
  metrics: RobustOptCompactMetrics,
  config: RobustOptimizationConfig,
  objectiveScore: number | null,
  srfErrors: readonly string[]
): {
  feasible: boolean;
  passed: RobustOptConstraintCheck[];
  failed: RobustOptConstraintCheck[];
} {
  const passed: RobustOptConstraintCheck[] = [];
  const failed: RobustOptConstraintCheck[] = [];

  for (const cr of config.constraints) {
    if (!cr.enabled) continue;
    const measured = measureConstraintMetric(cr.metric, metrics);
    if (measured === null || !Number.isFinite(measured)) {
      failed.push({
        constraintId: cr.id,
        label: cr.label,
        metric: cr.metric,
        operator: cr.operator,
        threshold: cr.threshold,
        unit: cr.unit,
        measuredValue: null,
        passed: false,
        violationMagnitude: null,
        reason: `Metric "${cr.metric}" is unavailable under the selected scenario/noise mode.`,
      });
      continue;
    }
    const ok = cr.operator === 'gte' ? measured >= cr.threshold - 1e-9 : measured <= cr.threshold + 1e-9;
    const viol = ok
      ? 0
      : cr.operator === 'gte'
        ? cr.threshold - measured
        : measured - cr.threshold;
    const rec: RobustOptConstraintCheck = {
      constraintId: cr.id,
      label: cr.label,
      metric: cr.metric,
      operator: cr.operator,
      threshold: cr.threshold,
      unit: cr.unit,
      measuredValue: measured,
      passed: ok,
      violationMagnitude: viol,
      reason: ok ? undefined : `Measured ${measured.toPrecision(4)} ${cr.unit} violates ${cr.operator === 'gte' ? '≥' : '≤'} ${cr.threshold} ${cr.unit}.`,
    };
    if (ok) passed.push(rec);
    else failed.push(rec);
  }

  if (config.enforceSrfMargin) {
    const ratio = metrics.minSrfMarginRatio;
    if (srfErrors.length > 0) {
      failed.push({
        constraintId: 'sys-srf-model',
        label: 'Component SRF Validity',
        metric: 'srfRatio',
        operator: 'gte',
        threshold: config.minSrfRatio,
        unit: 'ratio',
        measuredValue: ratio,
        passed: false,
        violationMagnitude: null,
        reason: srfErrors.join(' '),
      });
    } else if (ratio !== null) {
      const ok = ratio >= config.minSrfRatio - 1e-9;
      const rec: RobustOptConstraintCheck = {
        constraintId: 'sys-srf-margin',
        label: 'SRF Margin Ratio (SRF / f_max)',
        metric: 'srfRatio',
        operator: 'gte',
        threshold: config.minSrfRatio,
        unit: 'ratio',
        measuredValue: ratio,
        passed: ok,
        violationMagnitude: ok ? 0 : config.minSrfRatio - ratio,
        reason: ok ? undefined : `SRF/f_max = ${ratio.toFixed(2)} < ${config.minSrfRatio.toFixed(2)}.`,
      };
      if (ok) passed.push(rec);
      else failed.push(rec);
    }
  }

  // Strict validity checks: missing objective or invalid points under all-valid-points
  const hasObjective = objectiveScore !== null && Number.isFinite(objectiveScore);
  const validFraction =
    metrics.totalOperatingPoints > 0
      ? (metrics.validOperatingPoints / metrics.totalOperatingPoints) * 100
      : 0;
  const validityOk =
    config.complianceMode === 'all-valid-points'
      ? metrics.invalidOperatingPoints === 0 && metrics.validOperatingPoints > 0
      : validFraction >= config.complianceFractionThresholdPct - 1e-9 && metrics.validOperatingPoints > 0;

  if (!validityOk) {
    failed.push({
      constraintId: 'sys-validity',
      label: 'Operating-Point Validity',
      metric: 'environmentalCompliancePct',
      operator: 'gte',
      threshold: config.complianceMode === 'all-valid-points' ? 100 : config.complianceFractionThresholdPct,
      unit: '%',
      measuredValue: validFraction,
      passed: false,
      violationMagnitude:
        (config.complianceMode === 'all-valid-points' ? 100 : config.complianceFractionThresholdPct) -
        validFraction,
      reason: `${metrics.invalidOperatingPoints}/${metrics.totalOperatingPoints} invalid operating point(s).`,
    });
  }

  return {
    feasible: failed.length === 0 && hasObjective && srfErrors.length === 0,
    passed,
    failed,
  };
}

// ── Multi-Condition Candidate Evaluator (Reuses Existing Engines) ────

function buildBoundedSweep(
  baseSweep: MatchingSweepConfig,
  config: RobustOptimizationConfig
): MatchingSweepConfig {
  return {
    ...baseSweep,
    points: Math.max(5, Math.min(config.budget.maxFreqPoints, baseSweep.points)),
    targetReturnLossDb: config.targetReturnLossDb,
  };
}

function buildBoundedEnvConfig(
  candidate: MatchingNetworkCandidate,
  sweepConfig: MatchingSweepConfig,
  baseEnvConfig: EnvironmentalRobustnessConfig | null | undefined,
  config: RobustOptimizationConfig,
  withToleranceMc: boolean
): EnvironmentalRobustnessConfig {
  const src = baseEnvConfig ?? createDefaultEnvironmentalConfig(candidate, sweepConfig);
  return {
    ...src,
    grid: {
      ...src.grid,
      freqPoints: Math.min(src.grid.freqPoints, config.budget.maxFreqPoints),
      tempPoints: Math.min(src.grid.tempPoints, config.budget.maxTempPoints),
    },
    targetReturnLossDb: config.targetReturnLossDb,
    complianceMode: config.complianceMode,
    complianceFractionThresholdPct: config.complianceFractionThresholdPct,
    includeToleranceMonteCarlo: withToleranceMc,
    monteCarloSampleCount: Math.min(src.monteCarloSampleCount, config.budget.maxToleranceSamples),
    seed: config.budget.seed,
  };
}

function buildBoundedTolConfig(
  candidate: MatchingNetworkCandidate,
  sweepConfig: MatchingSweepConfig,
  baseTolConfig: ToleranceAnalysisConfig | null | undefined,
  config: RobustOptimizationConfig
): ToleranceAnalysisConfig {
  const src =
    baseTolConfig ??
    createDefaultToleranceConfig(candidate, {
      targetReturnLossDb: config.targetReturnLossDb,
    });
  // Keep tolerances relative to each candidate's own nominal values (no silent shift)
  const byEl = new Map(candidate.elements.map((el) => [el.id, el]));
  const syncedEntries = src.entries.map((entry) => {
    const el = byEl.get(entry.elementId);
    if (!el || entry.target.kind !== 'element') return entry;
    const fieldVal = el[entry.target.field as keyof MatchingElement];
    return typeof fieldVal === 'number' && Number.isFinite(fieldVal) && fieldVal > 0
      ? { ...entry, nominalValue: fieldVal }
      : entry;
  });
  return {
    ...src,
    entries: syncedEntries,
    sampleCount: Math.min(src.sampleCount, config.budget.maxToleranceSamples),
    sweepPoints: Math.max(5, Math.min(config.budget.maxFreqPoints, src.sweepPoints)),
    seed: config.budget.seed,
  };
}

function buildEvalCacheKey(params: {
  varValues: Readonly<Record<string, number>>;
  config: RobustOptimizationConfig;
  modelMap: MatchingElementModelMap;
  sweepConfig: MatchingSweepConfig;
  envConfig: EnvironmentalRobustnessConfig | null;
  tolConfig: ToleranceAnalysisConfig | null;
  physicalTempK: number;
  noiseAccountingMode: string;
}): string {
  return JSON.stringify({
    v: Object.keys(params.varValues)
      .sort()
      .map((k) => [k, Number(params.varValues[k].toPrecision(12))]),
    sm: params.config.scenarioMode,
    ok: params.config.objectiveKind,
    os: params.config.objectiveStatistic,
    w: params.config.weights,
    n: params.config.normalization,
    cm: params.config.complianceMode,
    cf: params.config.complianceFractionThresholdPct,
    srf: params.config.enforceSrfMargin ? params.config.minSrfRatio : null,
    cr: params.config.constraints.filter((c) => c.enabled),
    rlT: params.config.targetReturnLossDb,
    seed: params.config.budget.seed,
    tK: params.physicalTempK,
    nm: params.noiseAccountingMode,
    mm: params.modelMap,
    sw: {
      a: params.sweepConfig.startHz,
      b: params.sweepConfig.stopHz,
      p: params.sweepConfig.points,
      s: params.sweepConfig.spacing,
    },
    ec: params.envConfig
      ? {
          g: params.envConfig.grid,
          tm: params.envConfig.tempModels,
          cg: params.envConfig.correlationGroups,
          mc: params.envConfig.includeToleranceMonteCarlo ? params.envConfig.monteCarloSampleCount : 0,
        }
      : null,
    tc: params.tolConfig
      ? {
          sc: params.tolConfig.sampleCount,
          sp: params.tolConfig.sweepPoints,
          en: params.tolConfig.entries.map((e) => ({
            id: e.id,
            en: e.enabled,
            t: e.tolerance,
            d: e.distribution,
          })),
          ac: params.tolConfig.acceptanceCriteria,
        }
      : null,
  });
}

function evaluateCandidateMetrics(params: {
  candidate: MatchingNetworkCandidate;
  sweepConfig: MatchingSweepConfig;
  modelMap: MatchingElementModelMap;
  config: RobustOptimizationConfig;
  envConfig: EnvironmentalRobustnessConfig | null;
  tolConfig: ToleranceAnalysisConfig | null;
  physicalTempK: number;
  referenceTempK: number;
  noiseAccountingMode: 'component-thermal' | 'equivalent-noise-parameters' | 'none';
}): { metrics: RobustOptCompactMetrics; invalidReasons: string[]; numericalFailures: number; srfErrors: string[] } {
  const { candidate, modelMap, config, physicalTempK, referenceTempK, noiseAccountingMode } = params;
  const boundedSweep = buildBoundedSweep(params.sweepConfig, config);
  const fMaxHz =
    config.scenarioMode === 'environmental' || config.scenarioMode === 'combined'
      ? Math.max(boundedSweep.stopHz, params.envConfig?.grid.freqStopHz ?? boundedSweep.stopHz)
      : boundedSweep.stopHz;
  const srf = evaluateMinSrfMarginRatio(candidate, modelMap, fMaxHz);
  const invalidReasons: string[] = [];
  let numericalFailures = 0;

  // Baseline nominal loss-aware evaluation
  const nomEval = evaluateMatchingNetworkLossAware({
    candidate,
    sweepConfig: boundedSweep,
    modelMap,
    physicalTempK,
    referenceTempK,
    noiseAccountingMode,
  });

  if (!nomEval.ok) {
    numericalFailures += 1;
    invalidReasons.push(nomEval.error ?? 'Loss-aware evaluation failed.');
    return {
      metrics: {
        nominalReturnLossDb: null,
        nominalInsertionLossDb: null,
        nominalTransducerGainDb: null,
        nominalNoiseFigureDb: null,
        nominalBandwidthHz: null,
        worstReturnLossDb: null,
        worstInsertionLossDb: null,
        worstTransducerGainDb: null,
        worstNoiseFigureDb: null,
        minBandwidthHz: null,
        meanReturnLossDb: null,
        meanInsertionLossDb: null,
        meanTransducerGainDb: null,
        meanNoiseFigureDb: null,
        p95InsertionLossDb: null,
        p95NoiseFigureDb: null,
        worstFreqHz: null,
        worstTempC: null,
        envCompliancePct: null,
        envCompliant: null,
        manufacturingYieldPct: null,
        worstValidityRegion: 'invalid',
        minSrfMarginRatio: srf.minRatio,
        validOperatingPoints: 0,
        invalidOperatingPoints: 1,
        totalOperatingPoints: 1,
        returnLossStats: null,
        insertionLossStats: null,
      },
      invalidReasons,
      numericalFailures,
      srfErrors: srf.errors,
    };
  }

  const cp = nomEval.centerPoint;
  const nomRl = finiteOrNull(cp?.returnLossDb);
  const nomIl = finiteOrNull(cp?.insertionLossDb);
  const nomGt = finiteOrNull(cp?.transducerGainDb);
  const nomNf =
    noiseAccountingMode === 'component-thermal'
      ? finiteOrNull(cp?.thermalNoise?.noiseFigureDb)
      : null;
  const nomBw = finiteOrNull(nomEval.bandwidth?.bandwidthHz);

  // Scenario dispatch (strictly reuses existing engines)
  if (config.scenarioMode === 'nominal') {
    const valid = cp?.valid ? 1 : 0;
    const invalid = cp?.valid ? 0 : 1;
    if (invalid > 0) invalidReasons.push('Center-frequency operating point is invalid.');
    return {
      metrics: {
        nominalReturnLossDb: nomRl,
        nominalInsertionLossDb: nomIl,
        nominalTransducerGainDb: nomGt,
        nominalNoiseFigureDb: nomNf,
        nominalBandwidthHz: nomBw,
        worstReturnLossDb: nomRl,
        worstInsertionLossDb: nomIl,
        worstTransducerGainDb: nomGt,
        worstNoiseFigureDb: nomNf,
        minBandwidthHz: nomBw,
        meanReturnLossDb: nomRl,
        meanInsertionLossDb: nomIl,
        meanTransducerGainDb: nomGt,
        meanNoiseFigureDb: nomNf,
        p95InsertionLossDb: nomIl,
        p95NoiseFigureDb: nomNf,
        worstFreqHz: candidate.centerFrequencyHz,
        worstTempC: physicalTempK - 273.15,
        envCompliancePct: null,
        envCompliant: null,
        manufacturingYieldPct: null,
        worstValidityRegion: cp?.validityRegion ?? 'invalid',
        minSrfMarginRatio: srf.minRatio,
        validOperatingPoints: valid,
        invalidOperatingPoints: invalid,
        totalOperatingPoints: 1,
        returnLossStats: null,
        insertionLossStats: null,
      },
      invalidReasons,
      numericalFailures,
      srfErrors: srf.errors,
    };
  }

  if (config.scenarioMode === 'frequency') {
    const validPts = nomEval.points.filter((p) => p.valid);
    const invalidPts = nomEval.points.length - validPts.length;
    if (invalidPts > 0) invalidReasons.push(`${invalidPts} invalid frequency point(s).`);

    const rls = validPts.map((p) => finiteOrNull(p.returnLossDb));
    const ils = validPts.map((p) => finiteOrNull(p.insertionLossDb));
    const gts = validPts.map((p) => finiteOrNull(p.transducerGainDb));
    const nfs =
      noiseAccountingMode === 'component-thermal'
        ? validPts.map((p) => finiteOrNull(p.thermalNoise?.noiseFigureDb))
        : [];
    let worstFreqHz: number | null = null;
    const worstRl = safeFiniteMin(rls);
    if (worstRl !== null) {
      const wp = validPts.find((p) => p.returnLossDb === worstRl);
      worstFreqHz = wp?.frequencyHz ?? null;
    }

    return {
      metrics: {
        nominalReturnLossDb: nomRl,
        nominalInsertionLossDb: nomIl,
        nominalTransducerGainDb: nomGt,
        nominalNoiseFigureDb: nomNf,
        nominalBandwidthHz: nomBw,
        worstReturnLossDb: worstRl,
        worstInsertionLossDb: safeFiniteMax(ils),
        worstTransducerGainDb: safeFiniteMin(gts),
        worstNoiseFigureDb: safeFiniteMax(nfs),
        minBandwidthHz: nomBw,
        meanReturnLossDb: safeMean(rls),
        meanInsertionLossDb: safeMean(ils),
        meanTransducerGainDb: safeMean(gts),
        meanNoiseFigureDb: safeMean(nfs),
        p95InsertionLossDb: safePercentile(ils, 95),
        p95NoiseFigureDb: safePercentile(nfs, 95),
        worstFreqHz,
        worstTempC: physicalTempK - 273.15,
        envCompliancePct: null,
        envCompliant: null,
        manufacturingYieldPct: null,
        worstValidityRegion: nomEval.points.reduce<ModelValidityRegion>(
          (acc, p) => worstValidity(acc, p.validityRegion),
          'valid'
        ),
        minSrfMarginRatio: srf.minRatio,
        validOperatingPoints: validPts.length,
        invalidOperatingPoints: invalidPts,
        totalOperatingPoints: nomEval.points.length,
        returnLossStats: null,
        insertionLossStats: null,
      },
      invalidReasons,
      numericalFailures,
      srfErrors: srf.errors,
    };
  }

  if (config.scenarioMode === 'tolerance') {
    const boundedTol = buildBoundedTolConfig(candidate, boundedSweep, params.tolConfig, config);
    const tolRes = runToleranceAnalysis({
      candidate,
      sweepConfig: boundedSweep,
      modelMap,
      config: boundedTol,
      physicalTempK,
      referenceTempK,
      noiseAccountingMode,
    });
    if (!tolRes.ok) {
      numericalFailures += 1;
      invalidReasons.push(...tolRes.errors);
    } else if (tolRes.invalidSampleCount > 0) {
      invalidReasons.push(`${tolRes.invalidSampleCount} invalid tolerance sample(s).`);
    }
    const rlStat = tolRes.statistics.returnLossDb;
    const ilStat = tolRes.statistics.insertionLossDb;
    const gtStat = tolRes.statistics.transducerGainDb;
    const nfStat = tolRes.statistics.noiseFigureDb;
    const bwStat = tolRes.statistics.bandwidthHz;
    return {
      metrics: {
        nominalReturnLossDb: nomRl,
        nominalInsertionLossDb: nomIl,
        nominalTransducerGainDb: nomGt,
        nominalNoiseFigureDb: nomNf,
        nominalBandwidthHz: nomBw,
        worstReturnLossDb: finiteOrNull(rlStat.min),
        worstInsertionLossDb: finiteOrNull(ilStat.max),
        worstTransducerGainDb: finiteOrNull(gtStat.min),
        worstNoiseFigureDb: noiseAccountingMode === 'component-thermal' ? finiteOrNull(nfStat.max) : null,
        minBandwidthHz: finiteOrNull(bwStat.min),
        meanReturnLossDb: finiteOrNull(rlStat.mean),
        meanInsertionLossDb: finiteOrNull(ilStat.mean),
        meanTransducerGainDb: finiteOrNull(gtStat.mean),
        meanNoiseFigureDb: noiseAccountingMode === 'component-thermal' ? finiteOrNull(nfStat.mean) : null,
        p95InsertionLossDb: finiteOrNull(ilStat.p95),
        p95NoiseFigureDb: noiseAccountingMode === 'component-thermal' ? finiteOrNull(nfStat.p95) : null,
        worstFreqHz: candidate.centerFrequencyHz,
        worstTempC: physicalTempK - 273.15,
        envCompliancePct: null,
        envCompliant: null,
        manufacturingYieldPct: tolRes.ok ? tolRes.yield.estimatedYieldPct : null,
        worstValidityRegion: nomEval.points.reduce<ModelValidityRegion>(
          (acc, p) => worstValidity(acc, p.validityRegion),
          'valid'
        ),
        minSrfMarginRatio: srf.minRatio,
        validOperatingPoints: tolRes.validSampleCount,
        invalidOperatingPoints: tolRes.invalidSampleCount,
        totalOperatingPoints: tolRes.validSampleCount + tolRes.invalidSampleCount,
        returnLossStats: rlStat,
        insertionLossStats: ilStat,
      },
      invalidReasons,
      numericalFailures,
      srfErrors: srf.errors,
    };
  }

  // 'environmental' or 'combined'
  const withMc = config.scenarioMode === 'combined';
  const boundedEnv = buildBoundedEnvConfig(candidate, boundedSweep, params.envConfig, config, withMc);
  const boundedTol = withMc
    ? buildBoundedTolConfig(candidate, boundedSweep, params.tolConfig, config)
    : null;
  const envRes = runEnvironmentalRobustnessAnalysis({
    candidate,
    modelMap,
    config: boundedEnv,
    toleranceConfig: boundedTol,
    noiseAccountingMode,
  });

  if (!envRes.ok) {
    numericalFailures += 1;
    invalidReasons.push(...envRes.errors);
  } else if (envRes.invalidGridPointCount > 0) {
    invalidReasons.push(`${envRes.invalidGridPointCount} invalid env grid point(s).`);
  }

  const wRl = envRes.worstPoints.find((w) => w.metric === 'returnLossDb');
  const wIl = envRes.worstPoints.find((w) => w.metric === 'insertionLossDb');
  const wGt = envRes.worstPoints.find((w) => w.metric === 'transducerGainDb');
  const wNf = envRes.worstPoints.find((w) => w.metric === 'noiseFigureDb');
  const rlStat = envRes.statistics.returnLossDb;
  const ilStat = envRes.statistics.insertionLossDb;
  const gtStat = envRes.statistics.transducerGainDb;
  const nfStat = envRes.statistics.noiseFigureDb;

  const validTotal = envRes.validGridPointCount + (envRes.monteCarloYield?.validDesigns ?? 0);
  const invalidTotal = envRes.invalidGridPointCount + (envRes.monteCarloYield?.invalidDesigns ?? 0);

  return {
    metrics: {
      nominalReturnLossDb: nomRl,
      nominalInsertionLossDb: nomIl,
      nominalTransducerGainDb: nomGt,
      nominalNoiseFigureDb: nomNf,
      nominalBandwidthHz: nomBw,
      worstReturnLossDb: finiteOrNull(wRl?.value ?? rlStat.min),
      worstInsertionLossDb: finiteOrNull(wIl?.value ?? ilStat.max),
      worstTransducerGainDb: finiteOrNull(wGt?.value ?? gtStat.min),
      worstNoiseFigureDb:
        noiseAccountingMode === 'component-thermal'
          ? finiteOrNull(wNf?.value ?? nfStat.max)
          : null,
      minBandwidthHz: nomBw,
      meanReturnLossDb: finiteOrNull(rlStat.mean),
      meanInsertionLossDb: finiteOrNull(ilStat.mean),
      meanTransducerGainDb: finiteOrNull(gtStat.mean),
      meanNoiseFigureDb:
        noiseAccountingMode === 'component-thermal' ? finiteOrNull(nfStat.mean) : null,
      p95InsertionLossDb: finiteOrNull(ilStat.p95),
      p95NoiseFigureDb:
        noiseAccountingMode === 'component-thermal' ? finiteOrNull(nfStat.p95) : null,
      worstFreqHz: wRl?.frequencyHz ?? candidate.centerFrequencyHz,
      worstTempC: wRl?.temperatureC ?? physicalTempK - 273.15,
      envCompliancePct: envRes.ok ? envRes.compliance.passingFractionPct : null,
      envCompliant: envRes.ok ? envRes.compliance.regionCompliant : null,
      manufacturingYieldPct: envRes.monteCarloYield?.executed
        ? envRes.monteCarloYield.estimatedYieldPct
        : null,
      worstValidityRegion: (() => {
        const nomWorst = nomEval.points.reduce<ModelValidityRegion>(
          (acc, p) => worstValidity(acc, p.validityRegion),
          'valid'
        );
        return envRes.invalidGridPointCount > 0 ? worstValidity(nomWorst, 'invalid') : nomWorst;
      })(),
      minSrfMarginRatio: srf.minRatio,
      validOperatingPoints: validTotal,
      invalidOperatingPoints: invalidTotal,
      totalOperatingPoints: validTotal + invalidTotal,
      returnLossStats: rlStat,
      insertionLossStats: ilStat,
    },
    invalidReasons,
    numericalFailures,
    srfErrors: srf.errors,
  };
}

// ── Main Bounded Deterministic Optimization Engine ───────────────────

function buildVariableDeltas(
  variables: readonly RobustOptDecisionVariable[],
  optValues: Readonly<Record<string, number>>,
  prefValues?: Readonly<Record<string, number>> | null
): RobustOptVariableDelta[] {
  return variables.map((v) => {
    const opt = optValues[v.id] ?? v.nominalValue;
    const pref = prefValues ? (prefValues[v.id] ?? null) : null;
    const absDelta = opt - v.nominalValue;
    const relPct = v.nominalValue !== 0 ? (absDelta / v.nominalValue) * 100 : 0;
    const prefPct =
      pref !== null && opt !== 0 ? ((pref - opt) / opt) * 100 : null;
    return {
      variableId: v.id,
      elementLabel: v.elementLabel,
      field: v.field,
      unit: v.unit,
      originalNominal: v.nominalValue,
      optimizedValue: opt,
      preferredValue: pref,
      absoluteDelta: absDelta,
      relativeDeltaPct: relPct,
      preferredDeviationPct: prefPct,
    };
  });
}

function buildParetoSample(
  evals: readonly RobustOptCandidateEvaluation[]
): RobustOptParetoPoint[] {
  const valid = evals.filter(
    (e) =>
      e.metrics.worstReturnLossDb !== null &&
      Number.isFinite(e.metrics.worstReturnLossDb) &&
      e.metrics.worstInsertionLossDb !== null &&
      Number.isFinite(e.metrics.worstInsertionLossDb)
  );
  // Keep non-dominated subset maximizing worstReturnLossDb & minimizing worstInsertionLossDb
  const nonDom: RobustOptParetoPoint[] = [];
  for (const a of valid) {
    const aRl = a.metrics.worstReturnLossDb!;
    const aIl = a.metrics.worstInsertionLossDb!;
    const dominated = valid.some((b) => {
      if (b.evalIndex === a.evalIndex) return false;
      const bRl = b.metrics.worstReturnLossDb!;
      const bIl = b.metrics.worstInsertionLossDb!;
      const betterOrEq = bRl >= aRl - 1e-9 && bIl <= aIl + 1e-9;
      const strictlyBetter = bRl > aRl + 1e-9 || bIl < aIl - 1e-9;
      return betterOrEq && strictlyBetter;
    });
    if (!dominated) {
      nonDom.push({
        evalIndex: a.evalIndex,
        label: a.label,
        feasible: a.feasible,
        worstReturnLossDb: aRl,
        worstInsertionLossDb: aIl,
        manufacturingYieldPct: a.metrics.manufacturingYieldPct,
        objectiveScore: a.objectiveScore,
      });
    }
  }
  return nonDom.sort((x, y) => x.worstReturnLossDb - y.worstReturnLossDb).slice(0, 24);
}

function buildEmptyRobustResult(
  config: RobustOptimizationConfig,
  errors: readonly string[],
  warnings: readonly string[],
  noiseAccountingMode: 'component-thermal' | 'equivalent-noise-parameters' | 'none',
  reason: RobustOptTerminationReason,
  message: string
): RobustOptimizationResult {
  return {
    ok: false,
    errors,
    warnings,
    config,
    noiseAccountingMode,
    terminationReason: reason,
    terminationMessage: message,
    iterationsCompleted: 0,
    evaluationsPerformed: 0,
    cacheHits: 0,
    isGlobalOptimumGuaranteed: false,
    originalEvaluation: null,
    nominalLossAwareEvaluation: null,
    bestFeasibleEvaluation: null,
    bestObjectiveInfeasibleEvaluation: null,
    preferredCandidateEvaluation: null,
    optimizedCandidate: null,
    preferredCandidate: null,
    variableDeltas: [],
    comparison: [],
    history: [],
    paretoSample: [],
    assumptions: ROBUST_OPT_ASSUMPTIONS,
    limitations: ROBUST_OPT_LIMITATIONS,
    reportSummary: null,
  };
}

export interface RobustOptimizationProgress {
  readonly evaluationsPerformed: number;
  readonly maxEvaluations: number;
  readonly iteration: number;
  readonly maxIterations: number;
  readonly bestFeasibleScore: number | null;
}

export function runRobustOptimization(params: {
  candidate: MatchingNetworkCandidate;
  sweepConfig: MatchingSweepConfig;
  modelMap?: MatchingElementModelMap | null;
  config: RobustOptimizationConfig;
  envConfig?: EnvironmentalRobustnessConfig | null;
  tolConfig?: ToleranceAnalysisConfig | null;
  physicalTempK?: number;
  referenceTempK?: number;
  noiseAccountingMode?: 'component-thermal' | 'equivalent-noise-parameters' | 'none';
  shouldCancel?: () => boolean;
  onProgress?: (p: RobustOptimizationProgress) => void;
}): RobustOptimizationResult {
  const {
    candidate,
    sweepConfig,
    config,
    envConfig = null,
    tolConfig = null,
    physicalTempK = STANDARD_NOISE_TEMP_K,
    referenceTempK = STANDARD_NOISE_TEMP_K,
    shouldCancel,
    onProgress,
  } = params;
  const modelMap: MatchingElementModelMap = params.modelMap ?? {};
  const noiseAccountingMode = params.noiseAccountingMode ?? 'component-thermal';

  const val = validateRobustOptimizationConfig(config, candidate);
  if (!val.ok) {
    return buildEmptyRobustResult(
      config,
      val.errors,
      val.warnings,
      noiseAccountingMode,
      'numerical-failure',
      val.errors.join(' ')
    );
  }

  const warnings = [...val.warnings];
  if (noiseAccountingMode === 'equivalent-noise-parameters') {
    warnings.push(
      'Passive thermal noise suppressed to prevent double-counting with IEEE equivalent noise parameters.'
    );
  }
  if (config.scenarioMode === 'environmental' || config.scenarioMode === 'combined') {
    const ec = buildBoundedEnvConfig(
      candidate,
      buildBoundedSweep(sweepConfig, config),
      envConfig,
      config,
      config.scenarioMode === 'combined'
    );
    if (ec.usingEducationalExampleCoeffs) {
      warnings.push(
        'Environmental scenario uses generic educational example temperature coefficients (NOT manufacturer specs).'
      );
    }
  }

  const activeVars = config.variables.filter((v) => v.enabled);
  const initialValues: Record<string, number> = {};
  for (const v of config.variables) {
    initialValues[v.id] = v.nominalValue;
  }

  const cache = new Map<string, RobustOptCandidateEvaluation>();
  const allEvals: RobustOptCandidateEvaluation[] = [];
  const history: RobustOptHistoryPoint[] = [];
  let evalCount = 0;
  let cacheHits = 0;
  let numericalFailCount = 0;

  const searchState: {
    bestFeasible: RobustOptCandidateEvaluation | null;
    bestObjInfeasible: RobustOptCandidateEvaluation | null;
    terminationReason: RobustOptTerminationReason;
  } = {
    bestFeasible: null,
    bestObjInfeasible: null,
    terminationReason: 'iteration-budget',
  };
  let cancelled = false;
  const hasESeriesVars = activeVars.some((v) => v.preferredSeries && isESeriesSupportedField(v.field));
  const searchEvalLimit =
    config.evaluatePreferredValues && hasESeriesVars && config.budget.maxEvaluations > 2
      ? config.budget.maxEvaluations - 1
      : config.budget.maxEvaluations;

  const isBetterScore = (candScore: number | null, refScore: number | null): boolean => {
    if (candScore === null || !Number.isFinite(candScore)) return false;
    if (refScore === null || !Number.isFinite(refScore)) return true;
    return candScore < refScore - config.budget.convergenceTol * 0.01;
  };

  const evaluatePoint = (
    varValues: Readonly<Record<string, number>>,
    iteration: number,
    label: string,
    isPreferredVariant = false
  ): RobustOptCandidateEvaluation => {
    const clamped: Record<string, number> = { ...initialValues };
    for (const v of activeVars) {
      clamped[v.id] = clampToVariableBounds(varValues[v.id] ?? v.nominalValue, v);
    }
    const key = buildEvalCacheKey({
      varValues: clamped,
      config,
      modelMap,
      sweepConfig,
      envConfig,
      tolConfig,
      physicalTempK,
      noiseAccountingMode,
    });
    const cached = cache.get(key);
    if (cached) {
      cacheHits += 1;
      return { ...cached, cacheHit: true };
    }

    const trialCand = applyDecisionVariablesToCandidate(candidate, config.variables, clamped);
    const { metrics, invalidReasons, numericalFailures, srfErrors } = evaluateCandidateMetrics({
      candidate: trialCand,
      sweepConfig,
      modelMap,
      config,
      envConfig,
      tolConfig,
      physicalTempK,
      referenceTempK,
      noiseAccountingMode,
    });
    numericalFailCount += numericalFailures;
    const { score, contributions } = computeObjectiveScore(metrics, config);
    const { feasible, passed, failed } = evaluateConstraints(metrics, config, score, srfErrors);

    evalCount += 1;
    const rec: RobustOptCandidateEvaluation = {
      evalIndex: evalCount,
      iteration,
      label,
      isPreferredVariant,
      variableValues: clamped,
      objectiveScore: score,
      objectiveDirection: 'minimize-score',
      objectiveContributions: contributions,
      metrics,
      feasible,
      passedConstraints: passed,
      failedConstraints: failed,
      numericalFailures,
      invalidReasons,
      cacheHit: false,
    };

    cache.set(key, rec);
    allEvals.push(rec);

    if (feasible) {
      if (!searchState.bestFeasible || isBetterScore(score, searchState.bestFeasible.objectiveScore)) {
        searchState.bestFeasible = rec;
      }
    } else if (score !== null && Number.isFinite(score)) {
      if (!searchState.bestObjInfeasible || isBetterScore(score, searchState.bestObjInfeasible.objectiveScore)) {
        searchState.bestObjInfeasible = rec;
      }
    }

    history.push({
      evalIndex: rec.evalIndex,
      iteration,
      objectiveScore: rec.objectiveScore,
      bestFeasibleScore: searchState.bestFeasible?.objectiveScore ?? null,
      feasible: rec.feasible,
      isPreferredVariant,
      manufacturingYieldPct: rec.metrics.manufacturingYieldPct,
      worstReturnLossDb: rec.metrics.worstReturnLossDb,
      worstInsertionLossDb: rec.metrics.worstInsertionLossDb,
    });

    onProgress?.({
      evaluationsPerformed: evalCount,
      maxEvaluations: config.budget.maxEvaluations,
      iteration,
      maxIterations: config.budget.maxIterations,
      bestFeasibleScore: searchState.bestFeasible?.objectiveScore ?? null,
    });

    return rec;
  };

  // Helper to compare two candidates honoring feasibility priority
  const isPreferredCandidate = (
    a: RobustOptCandidateEvaluation,
    b: RobustOptCandidateEvaluation
  ): boolean => {
    if (a.feasible && !b.feasible) return true;
    if (!a.feasible && b.feasible) return false;
    if (a.feasible && b.feasible) return isBetterScore(a.objectiveScore, b.objectiveScore);
    // Both infeasible: prefer smaller failed constraint count, then smaller violation sum, then score
    if (a.failedConstraints.length !== b.failedConstraints.length) {
      return a.failedConstraints.length < b.failedConstraints.length;
    }
    const violA = a.failedConstraints.reduce((acc, c) => acc + (c.violationMagnitude ?? 1), 0);
    const violB = b.failedConstraints.reduce((acc, c) => acc + (c.violationMagnitude ?? 1), 0);
    if (Math.abs(violA - violB) > 1e-9) return violA < violB;
    return isBetterScore(a.objectiveScore, b.objectiveScore);
  };

  // 1. Evaluate original user-selected design
  const originalEval = evaluatePoint(initialValues, 0, 'Original Nominal Design');

  // 2. Evaluate existing nominal loss-aware optimized design (for fair comparison when applicable)
  let nominalLossAwareEval: RobustOptCandidateEvaluation | null = null;
  if (evalCount < config.budget.maxEvaluations && !shouldCancel?.()) {
    const laRes = optimizeMatchingLossAware({
      candidate,
      sweepConfig: buildBoundedSweep(sweepConfig, config),
      modelMap,
      physicalTempK,
      referenceTempK,
      maxIterations: 20,
    });
    if (laRes.ok) {
      const laVals: Record<string, number> = { ...initialValues };
      for (const v of activeVars) {
        const el = laRes.optimizedCandidate.elements.find((e) => e.id === v.elementId);
        const fv = el?.[v.field];
        if (typeof fv === 'number' && Number.isFinite(fv) && fv > 0) {
          laVals[v.id] = fv;
        }
      }
      nominalLossAwareEval = evaluatePoint(laVals, 0, 'Nominal Loss-Aware Baseline');
    }
  }

  // 3. Execute selected bounded deterministic search algorithm
  const rng = createSeededRng(config.budget.seed);
  let terminationMessage = '';
  let iterationsCompleted = 0;

  const runCoordinateRefinement = (
    startVals: Readonly<Record<string, number>>,
    initialStepFrac: number,
    iterLimit: number,
    startTag: string
  ): RobustOptCandidateEvaluation => {
    let current = evaluatePoint(startVals, iterationsCompleted, `${startTag} Start`);
    let currentVals: Record<string, number> = { ...current.variableValues };
    let stepFrac = initialStepFrac;
    let localIter = 0;

    while (
      localIter < iterLimit &&
      iterationsCompleted < config.budget.maxIterations &&
      evalCount < searchEvalLimit
    ) {
      if (shouldCancel?.()) {
        cancelled = true;
        break;
      }
      let improved = false;
      const beforeScore = current.objectiveScore;

      for (const v of activeVars) {
        if (evalCount >= searchEvalLimit || shouldCancel?.()) {
          if (shouldCancel?.()) cancelled = true;
          break;
        }
        const span = v.upperBound - v.lowerBound;
        const delta = span * stepFrac;
        const base = currentVals[v.id] ?? v.nominalValue;
        const trials = [base + delta, base - delta];

        for (const raw of trials) {
          if (evalCount >= searchEvalLimit || shouldCancel?.()) {
            if (shouldCancel?.()) cancelled = true;
            break;
          }
          const clamped = clampToVariableBounds(raw, v);
          if (Math.abs(clamped - base) <= 1e-18) continue;
          const nextVals = { ...currentVals, [v.id]: clamped };
          const ev = evaluatePoint(
            nextVals,
            iterationsCompleted + 1,
            `${startTag} It.${iterationsCompleted + 1} (${v.elementLabel})`
          );
          if (isPreferredCandidate(ev, current)) {
            current = ev;
            currentVals = { ...ev.variableValues };
            improved = true;
          }
        }
      }

      iterationsCompleted += 1;
      localIter += 1;
      if (cancelled) break;

      if (!improved) {
        stepFrac *= 0.5;
        if (stepFrac < Math.max(1e-4, config.budget.convergenceTol)) {
          searchState.terminationReason = 'converged';
          break;
        }
      } else if (
        beforeScore !== null &&
        current.objectiveScore !== null &&
        Math.abs(beforeScore - current.objectiveScore) < config.budget.convergenceTol &&
        stepFrac < 0.02
      ) {
        searchState.terminationReason = 'converged';
        break;
      }
    }
    return current;
  };

  if (config.algorithm === 'coordinate-search') {
    runCoordinateRefinement(initialValues, 0.15, config.budget.maxIterations, 'Coord');
  } else if (config.algorithm === 'coarse-to-fine') {
    // Coarse sweep across each variable independently (3 interior probes), then fine coordinate search
    let seedBest = originalEval;
    for (const v of activeVars) {
      if (evalCount >= searchEvalLimit || shouldCancel?.()) {
        if (shouldCancel?.()) cancelled = true;
        break;
      }
      for (const frac of [0.25, 0.5, 0.75]) {
        if (evalCount >= searchEvalLimit || shouldCancel?.()) {
          if (shouldCancel?.()) cancelled = true;
          break;
        }
        const probeVal = v.lowerBound + (v.upperBound - v.lowerBound) * frac;
        const probe = evaluatePoint(
          { ...seedBest.variableValues, [v.id]: probeVal },
          iterationsCompleted + 1,
          `Coarse ${v.elementLabel}`
        );
        if (isPreferredCandidate(probe, seedBest)) {
          seedBest = probe;
        }
      }
    }
    if (!cancelled && evalCount < searchEvalLimit) {
      runCoordinateRefinement(seedBest.variableValues, 0.12, config.budget.maxIterations, 'Fine');
    }
  } else {
    // 'multi-start-coordinate'
    const starts: Record<string, number>[] = [{ ...initialValues }];
    for (let s = 1; s < config.budget.multiStartCount; s += 1) {
      const sv: Record<string, number> = { ...initialValues };
      for (const v of activeVars) {
        sv[v.id] = v.lowerBound + rng() * (v.upperBound - v.lowerBound);
      }
      starts.push(sv);
    }
    const perStartIter = Math.max(1, Math.ceil(config.budget.maxIterations / starts.length));
    for (let s = 0; s < starts.length; s += 1) {
      if (evalCount >= searchEvalLimit || iterationsCompleted >= config.budget.maxIterations) {
        break;
      }
      if (shouldCancel?.()) {
        cancelled = true;
        break;
      }
      runCoordinateRefinement(starts[s], 0.15, perStartIter, `Start-${s + 1}`);
    }
  }

  // 4. Optional preferred E-series rounding & verification around best candidate
  let preferredEval: RobustOptCandidateEvaluation | null = null;
  let preferredCand: MatchingNetworkCandidate | null = null;
  const anchorForPref = searchState.bestFeasible ?? searchState.bestObjInfeasible ?? originalEval;

  if (
    !cancelled &&
    config.evaluatePreferredValues &&
    hasESeriesVars &&
    evalCount < config.budget.maxEvaluations
  ) {
    const prefVals: Record<string, number> = { ...anchorForPref.variableValues };
    let changed = false;
    for (const v of activeVars) {
      if (!v.preferredSeries || !isESeriesSupportedField(v.field)) continue;
      const curVal = anchorForPref.variableValues[v.id] ?? v.nominalValue;
      const sel = selectNearestESeriesValue(
        curVal,
        v.preferredSeries,
        v.unit as 'H' | 'F' | 'Ω'
      );
      if (sel.ok && sel.selectedValue >= v.lowerBound && sel.selectedValue <= v.upperBound) {
        prefVals[v.id] = sel.selectedValue;
        changed = true;
      } else if (sel.ok) {
        warnings.push(
          `Preferred ${v.preferredSeries} value (${sel.selectedValue.toPrecision(4)} ${v.unit}) for ${v.elementLabel}.${v.field} falls outside configured bounds.`
        );
      }
    }
    if (changed) {
      preferredEval = evaluatePoint(prefVals, iterationsCompleted, 'Preferred E-Series Variant', true);
      preferredCand = applyDecisionVariablesToCandidate(
        candidate,
        config.variables,
        preferredEval.variableValues
      );
    }
  }

  // 5. Determine explicit termination reason
  const finalBestFeasible = searchState.bestFeasible;
  const finalBestInfeasible = searchState.bestObjInfeasible;
  let terminationReason: RobustOptTerminationReason = searchState.terminationReason;

  if (cancelled) {
    terminationReason = 'cancelled';
    terminationMessage = 'Optimization cancelled by user before completion.';
  } else if (finalBestFeasible === null && numericalFailCount > 0 && allEvals.every((e) => e.objectiveScore === null)) {
    terminationReason = 'numerical-failure';
    terminationMessage = 'All candidate evaluations failed numerically.';
  } else if (finalBestFeasible === null) {
    terminationReason = 'no-feasible-candidate';
    terminationMessage = `Evaluated ${evalCount} candidate(s), but none satisfied all active constraints and validity checks.`;
  } else if (terminationReason === 'converged') {
    terminationMessage = `Converged locally after ${iterationsCompleted} iteration(s) and ${evalCount} evaluation(s). Global optimum is NOT guaranteed.`;
  } else if (evalCount >= config.budget.maxEvaluations) {
    terminationReason = 'evaluation-budget';
    terminationMessage = `Reached evaluation budget (${evalCount}/${config.budget.maxEvaluations}). Best feasible candidate preserved.`;
  } else {
    terminationReason = 'iteration-budget';
    terminationMessage = `Reached iteration budget (${iterationsCompleted}/${config.budget.maxIterations}). Best feasible candidate preserved.`;
  }

  const bestContinuous =
    finalBestFeasible && !finalBestFeasible.isPreferredVariant
      ? finalBestFeasible
      : (allEvals.find((e) => e.feasible && !e.isPreferredVariant) ?? finalBestFeasible);

  const optimizedCand = finalBestFeasible
    ? applyDecisionVariablesToCandidate(
        candidate,
        config.variables,
        finalBestFeasible.variableValues
      )
    : null;

  const variableDeltas = buildVariableDeltas(
    config.variables,
    (finalBestFeasible ?? anchorForPref).variableValues,
    preferredEval?.variableValues ?? null
  );

  // Build comparison table (Original, Nominal Loss-Aware, Robust Continuous, Robust Preferred)
  const comparison: RobustOptComparisonEntry[] = [
    {
      role: 'original',
      label: originalEval.label,
      objectiveScore: originalEval.objectiveScore,
      feasible: originalEval.feasible,
      failedConstraintCount: originalEval.failedConstraints.length,
      metrics: originalEval.metrics,
      elementValues: buildVariableDeltas(config.variables, originalEval.variableValues),
    },
  ];
  if (nominalLossAwareEval) {
    comparison.push({
      role: 'nominal-loss-aware',
      label: nominalLossAwareEval.label,
      objectiveScore: nominalLossAwareEval.objectiveScore,
      feasible: nominalLossAwareEval.feasible,
      failedConstraintCount: nominalLossAwareEval.failedConstraints.length,
      metrics: nominalLossAwareEval.metrics,
      elementValues: buildVariableDeltas(config.variables, nominalLossAwareEval.variableValues),
    });
  }
  if (bestContinuous) {
    comparison.push({
      role: 'robust-continuous',
      label: bestContinuous.label,
      objectiveScore: bestContinuous.objectiveScore,
      feasible: bestContinuous.feasible,
      failedConstraintCount: bestContinuous.failedConstraints.length,
      metrics: bestContinuous.metrics,
      elementValues: buildVariableDeltas(config.variables, bestContinuous.variableValues),
    });
  }
  if (preferredEval) {
    comparison.push({
      role: 'robust-preferred',
      label: preferredEval.label,
      objectiveScore: preferredEval.objectiveScore,
      feasible: preferredEval.feasible,
      failedConstraintCount: preferredEval.failedConstraints.length,
      metrics: preferredEval.metrics,
      elementValues: buildVariableDeltas(config.variables, preferredEval.variableValues),
    });
  }

  const reportSummary: RobustOptReportSummary = {
    scenarioMode: config.scenarioMode,
    algorithm: config.algorithm,
    objectiveKind: config.objectiveKind,
    objectiveStatistic: config.objectiveStatistic,
    weights: config.weights,
    normalization: config.normalization,
    noiseAccountingMode,
    seed: config.budget.seed,
    iterationsCompleted,
    evaluationsPerformed: evalCount,
    cacheHits,
    terminationReason,
    terminationMessage,
    isGlobalOptimumGuaranteed: false,
    variables: config.variables.map((v) => ({
      elementLabel: v.elementLabel,
      field: v.field,
      unit: v.unit,
      nominalValue: v.nominalValue,
      lowerBound: v.lowerBound,
      upperBound: v.upperBound,
      enabled: v.enabled,
      preferredSeries: v.preferredSeries ?? null,
    })),
    constraints: config.constraints,
    originalSummary: {
      feasible: originalEval.feasible,
      objectiveScore: originalEval.objectiveScore,
      nominalRlDb: originalEval.metrics.nominalReturnLossDb,
      worstRlDb: originalEval.metrics.worstReturnLossDb,
      worstIlDb: originalEval.metrics.worstInsertionLossDb,
      worstGainDb: originalEval.metrics.worstTransducerGainDb,
      worstNfDb: originalEval.metrics.worstNoiseFigureDb,
      envCompliancePct: originalEval.metrics.envCompliancePct,
      yieldPct: originalEval.metrics.manufacturingYieldPct,
    },
    bestFeasibleSummary: finalBestFeasible
      ? {
          label: finalBestFeasible.label,
          isPreferredVariant: finalBestFeasible.isPreferredVariant,
          objectiveScore: finalBestFeasible.objectiveScore,
          nominalRlDb: finalBestFeasible.metrics.nominalReturnLossDb,
          worstRlDb: finalBestFeasible.metrics.worstReturnLossDb,
          worstIlDb: finalBestFeasible.metrics.worstInsertionLossDb,
          worstGainDb: finalBestFeasible.metrics.worstTransducerGainDb,
          worstNfDb: finalBestFeasible.metrics.worstNoiseFigureDb,
          minBandwidthHz: finalBestFeasible.metrics.minBandwidthHz,
          envCompliancePct: finalBestFeasible.metrics.envCompliancePct,
          yieldPct: finalBestFeasible.metrics.manufacturingYieldPct,
          worstFreqHz: finalBestFeasible.metrics.worstFreqHz,
          worstTempC: finalBestFeasible.metrics.worstTempC,
          failedConstraintCount: finalBestFeasible.failedConstraints.length,
        }
      : null,
    variableDeltas,
    assumptions: ROBUST_OPT_ASSUMPTIONS,
    limitations: ROBUST_OPT_LIMITATIONS,
  };

  return {
    ok: true,
    errors: [],
    warnings,
    config,
    noiseAccountingMode,
    terminationReason,
    terminationMessage,
    iterationsCompleted,
    evaluationsPerformed: evalCount,
    cacheHits,
    isGlobalOptimumGuaranteed: false,
    originalEvaluation: originalEval,
    nominalLossAwareEvaluation: nominalLossAwareEval,
    bestFeasibleEvaluation: finalBestFeasible,
    bestObjectiveInfeasibleEvaluation: finalBestInfeasible,
    preferredCandidateEvaluation: preferredEval,
    optimizedCandidate: optimizedCand,
    preferredCandidate: preferredCand,
    variableDeltas,
    comparison,
    history,
    paretoSample: buildParetoSample(allEvals),
    assumptions: ROBUST_OPT_ASSUMPTIONS,
    limitations: ROBUST_OPT_LIMITATIONS,
    reportSummary,
  };
}

// ── Versioned v5 JSON Export & Automatic v1/v2/v3/v4/v5 Import ───────

export function exportMatchingDesignV5Json(params: {
  candidate: MatchingNetworkCandidate;
  componentModels: MatchingElementModelMap;
  physicalTempK?: number;
  referenceTempK?: number;
  toleranceConfig?: ToleranceAnalysisConfig | null;
  environmentalConfig?: EnvironmentalRobustnessConfig | null;
  robustOptimizationConfig?: RobustOptimizationConfig | null;
}): string {
  const payload: MatchingDesignExportV5 = {
    schema: 'mogedlab-matching-design/v5',
    exportedAtIso: new Date().toISOString(),
    label: params.candidate.label,
    family: params.candidate.family,
    topology: params.candidate.topology,
    responseKind: params.candidate.responseKind,
    centerFrequencyHz: params.candidate.centerFrequencyHz,
    referenceImpedanceOhm: params.candidate.referenceImpedanceOhm,
    sourceImpedance: params.candidate.sourceImpedance,
    loadImpedance: params.candidate.loadImpedance,
    elements: params.candidate.elements,
    componentModels: params.componentModels,
    physicalTempK: params.physicalTempK ?? STANDARD_NOISE_TEMP_K,
    referenceTempK: params.referenceTempK ?? STANDARD_NOISE_TEMP_K,
    toleranceConfig: params.toleranceConfig ?? null,
    environmentalConfig: params.environmentalConfig ?? null,
    robustOptimizationConfig: params.robustOptimizationConfig ?? null,
    notes: params.candidate.notes,
  };
  return JSON.stringify(payload, null, 2);
}

export function importMatchingDesignV1V2V3V4V5Json(rawJson: string): {
  ok: boolean;
  schemaVersion?: 'v1' | 'v2' | 'v3' | 'v4' | 'v5';
  error?: string;
  candidate?: MatchingNetworkCandidate;
  componentModels?: MatchingElementModelMap;
  physicalTempK?: number;
  referenceTempK?: number;
  toleranceConfig?: ToleranceAnalysisConfig | null;
  environmentalConfig?: EnvironmentalRobustnessConfig | null;
  robustOptimizationConfig?: RobustOptimizationConfig | null;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'Invalid JSON syntax in matching design file.' };
  }
  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Matching design JSON must be an object.' };
  }
  const obj = parsed as Record<string, unknown>;

  if (
    obj.schema === 'mogedlab-matching-design/v1' ||
    obj.schema === 'mogedlab-matching-design/v2' ||
    obj.schema === 'mogedlab-matching-design/v3' ||
    obj.schema === 'mogedlab-matching-design/v4'
  ) {
    const legacy = importMatchingDesignV1V2V3V4Json(rawJson);
    if (!legacy.ok) return { ok: false, error: legacy.error };
    return { ...legacy, robustOptimizationConfig: null };
  }

  if (obj.schema !== 'mogedlab-matching-design/v5') {
    return {
      ok: false,
      error: `Unsupported matching design schema "${String(obj.schema)}". Expected v1, v2, v3, v4, or v5.`,
    };
  }

  const v5 = obj as unknown as MatchingDesignExportV5;
  const v4Json = exportMatchingDesignV4Json({
    candidate: {
      id: `imported-${v5.topology}`,
      family: v5.family,
      topology: v5.topology,
      responseKind: v5.responseKind,
      label: v5.label,
      summary: v5.label,
      centerFrequencyHz: v5.centerFrequencyHz,
      referenceImpedanceOhm: v5.referenceImpedanceOhm,
      sourceImpedance: v5.sourceImpedance,
      loadImpedance: v5.loadImpedance,
      targetInputImpedance: { re: v5.sourceImpedance.re, im: -v5.sourceImpedance.im },
      elements: v5.elements,
      inputImpedance: v5.sourceImpedance,
      outputImpedance: v5.loadImpedance,
      gammaMatch: { re: 0, im: 0 },
      gammaMatchMag: 0,
      s11Z0: { re: 0, im: 0 },
      returnLossDb: null,
      vswr: null,
      loadedQ: null,
      minimumQ: null,
      residualOhm: 0,
      isLossless: true,
      isIdealMatch: false,
      meetsConstraints: true,
      constraintViolations: [],
      transformSteps: [],
      referencePlaneNote: '',
      notes: v5.notes ?? [],
      diagnostics: [],
    },
    componentModels: v5.componentModels ?? {},
    physicalTempK: v5.physicalTempK,
    referenceTempK: v5.referenceTempK,
    toleranceConfig: v5.toleranceConfig ?? null,
    environmentalConfig: v5.environmentalConfig ?? null,
  });

  const baseRes = importMatchingDesignV1V2V3V4Json(v4Json);
  if (!baseRes.ok || !baseRes.candidate) {
    return { ok: false, error: baseRes.error };
  }

  let robustOptimizationConfig: RobustOptimizationConfig | null = null;
  if (v5.robustOptimizationConfig !== undefined && v5.robustOptimizationConfig !== null) {
    const rVal = validateRobustOptimizationConfig(v5.robustOptimizationConfig, baseRes.candidate);
    if (!rVal.ok) {
      return {
        ok: false,
        error: `Invalid robustOptimizationConfig in v5 design: ${rVal.errors.join(' ')}`,
      };
    }
    robustOptimizationConfig = v5.robustOptimizationConfig;
  }

  if (baseRes.toleranceConfig) {
    const tVal = validateToleranceConfig(baseRes.toleranceConfig, baseRes.candidate);
    if (!tVal.ok) {
      return { ok: false, error: `Invalid toleranceConfig in v5 design: ${tVal.errors.join(' ')}` };
    }
  }
  if (baseRes.environmentalConfig) {
    const eVal = validateEnvironmentalConfig(
      baseRes.environmentalConfig,
      baseRes.toleranceConfig ?? null,
      baseRes.candidate
    );
    if (!eVal.ok) {
      return { ok: false, error: `Invalid environmentalConfig in v5 design: ${eVal.errors.join(' ')}` };
    }
  }

  return {
    ok: true,
    schemaVersion: 'v5',
    candidate: baseRes.candidate,
    componentModels: baseRes.componentModels ?? {},
    physicalTempK: baseRes.physicalTempK ?? STANDARD_NOISE_TEMP_K,
    referenceTempK: baseRes.referenceTempK ?? STANDARD_NOISE_TEMP_K,
    toleranceConfig: baseRes.toleranceConfig ?? null,
    environmentalConfig: baseRes.environmentalConfig ?? null,
    robustOptimizationConfig,
  };
}
