import type { ComplexNumber } from '../../types/virtualLabComplexImpedance';
import type {
  TwoPortDataset,
  TwoPortSParameters,
} from '../../types/virtualLabSParameters';
import type {
  DeembeddingConfig,
  DeembeddingResult,
} from '../../types/virtualLabDeembedding';
import type {
  MatchingNetworkCandidate,
  MatchingSweepConfig,
} from '../../types/virtualLabMatching';
import type { MatchingElementModelMap } from '../../types/virtualLabComponentModels';
import type {
  ComplexSParamUncertaintySpec,
  DeembeddingUncertaintyOutputKey,
  DeembeddingUncertaintyPointResult,
  DeembeddingUncertaintyResult,
  FirstOrderOutputResult,
  InvalidSampleReasonCount,
  ReferenceImpedanceUncertaintySpec,
  SensitivityEntryResult,
  TwoPortUncertaintyOutputKey,
  UncertaintyCorrelationConfig,
  UncertaintyInterval,
  UncertaintyOutputStatistics,
  UncertaintyPropagationResult,
  UncertaintySamplingConfig,
  UncertaintySource,
} from '../../types/virtualLabUncertainty';
import {
  complex,
  complexFromPolar,
  complexMag,
  complexPhaseDeg,
} from './complexImpedance';
import { buildTwoPortDataset } from './sParameters';
import { deembedTwoPortFixtures } from './deembedding';
import { evaluateMatchingNetworkLossAware } from './lossAwareMatching';
import { computePercentileSorted, createSeededRng } from './toleranceAnalysis';
import { validateAndFactorCorrelationMatrix } from './environmentalRobustness';

/**
 * Pure, reproducible RF Measurement Uncertainty Quantification & Error
 * Propagation engine.
 *
 * Reuses MogedLab's existing:
 * - Mulberry32 deterministic PRNG (`toleranceAnalysis.ts`)
 * - Spectral PSD correlation validator (`environmentalRobustness.ts`)
 * - Percentile interpolation helper (`toleranceAnalysis.ts`)
 * - Two-port dataset & de-embedding engines (`sParameters.ts`, `deembedding.ts`)
 * - Loss-aware matching evaluation (`lossAwareMatching.ts`)
 *
 * Does NOT modify any nominal RF analytical equations.
 */

export const DEFAULT_UNCERTAINTY_SAMPLING: UncertaintySamplingConfig = {
  analysisMode: 'both',
  sampleCount: 400,
  seed: 42,
  coverageFactor: 2,
  finiteDiffRelStep: 1e-4,
  minValidSamplesForIntervals: 20,
};

export const UNCERTAINTY_ASSUMPTIONS: readonly string[] = [
  'Standard uncertainty u(x) denotes 1σ standard deviation. Expanded uncertainty U(x) = k · u(x) scales u(x) by coverage factor k. Bounded uncertainty ±a defines hard limits [x−a, x+a].',
  'First-order propagation u_y² ≈ J Σ_x Jᵀ is a LOCAL linear approximation around the nominal operating point and may lose accuracy for strongly nonlinear, discontinuous, or ill-conditioned responses.',
  'Correlated sampling uses a validated symmetric PSD correlation matrix factored via Jacobi eigendecomposition (L·Lᵀ = R) with a Gaussian copula for uniform marginals.',
  'Correlation coefficients summarize linear/rank association only and do NOT uniquely specify an arbitrary joint probability distribution.',
  'Empirical Monte Carlo percentile intervals [P5, P95] represent central 90% sample summaries conditional on the chosen input model and finite sample count — they are NOT guaranteed worst-case bounds.',
  'Numerical uncertainty (floating-point round-off, matrix conditioning κ₂) is reported separately from physical measurement uncertainty.',
];

export const UNCERTAINTY_LIMITATIONS: readonly string[] = [
  'Output intervals are valid only to the extent that the supplied input uncertainty distributions, magnitudes, and correlations reflect reality. A narrow interval is NOT proof of measurement accuracy or laboratory traceability.',
  'No calibration traceability certificate is asserted without external traceable measurement standards.',
  'Monte Carlo results use the deterministic 32-bit Mulberry32 PRNG; identical configuration and seed reproduce identical sequences in this engine, though transcendentals (log/cos/exp) can differ at the ULP level across JavaScript runtimes.',
  'Invalid, singular, or out-of-domain samples are counted explicitly and never silently dropped or replaced.',
];

export const REPRODUCIBILITY_NOTE =
  'Deterministic Mulberry32 PRNG (uint32 seed) reproduces identical sample sequences for a fixed configuration. Minor ULP-level differences in transcendental math functions can occur across different JavaScript runtimes.';

// ── Unit & Quantifier Conversions ────────────────────────────────────

export function resolveStandardUncertainty(src: UncertaintySource): number {
  const v = Math.max(0, src.value);
  if (!Number.isFinite(v)) return Number.NaN;
  if (src.quantifierKind === 'standard') return v;
  if (src.quantifierKind === 'expanded') {
    const k = src.coverageFactor ?? 2;
    return k > 0 && Number.isFinite(k) ? v / k : Number.NaN;
  }
  // bounded half-width a
  if (src.distribution === 'uniform') return v / Math.sqrt(3);
  return v / 3;
}

export function resolveUniformHalfWidth(src: UncertaintySource): number {
  const v = Math.max(0, src.value);
  if (src.quantifierKind === 'bounded') return v;
  return resolveStandardUncertainty(src) * Math.sqrt(3);
}

export function dbStdToLinearMagStd(nominalMag: number, dbStd: number): number {
  if (!Number.isFinite(nominalMag) || nominalMag <= 0 || !Number.isFinite(dbStd) || dbStd < 0) {
    return 0;
  }
  // First-order / symmetric scale: d|S|/ddB = |S| * ln(10) / 20
  return nominalMag * (Math.log(10) / 20) * dbStd;
}

export function phaseToRad(value: number, unit: 'deg' | 'rad'): number {
  return unit === 'deg' ? (value * Math.PI) / 180 : value;
}

export function phaseToDeg(value: number, unit: 'deg' | 'rad'): number {
  return unit === 'rad' ? (value * 180) / Math.PI : value;
}

// ── Gaussian Copula & Online Welford Statistics ──────────────────────

function standardNormalCdf(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const z = Math.abs(x) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * z);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const erf = 1 - (((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t) * Math.exp(-z * z);
  return 0.5 * (1 + sign * erf);
}

function drawStandardNormal(rng: () => number): number {
  const u1 = Math.max(1e-12, rng());
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

export class WelfordAccumulator {
  private count = 0;
  private meanVal = 0;
  private m2 = 0;
  private minVal = Number.POSITIVE_INFINITY;
  private maxVal = Number.NEGATIVE_INFINITY;
  readonly values: number[] = [];

  push(x: number): void {
    this.count += 1;
    const delta = x - this.meanVal;
    this.meanVal += delta / this.count;
    const delta2 = x - this.meanVal;
    this.m2 += delta * delta2;
    if (x < this.minVal) this.minVal = x;
    if (x > this.maxVal) this.maxVal = x;
    this.values.push(x);
  }

  get n(): number {
    return this.count;
  }

  get mean(): number | null {
    return this.count > 0 ? this.meanVal : null;
  }

  get stdDev(): number | null {
    if (this.count < 2) return this.count === 1 ? 0 : null;
    const variance = Math.max(0, this.m2 / (this.count - 1));
    return Math.sqrt(variance);
  }

  get min(): number | null {
    return this.count > 0 ? this.minVal : null;
  }

  get max(): number | null {
    return this.count > 0 ? this.maxVal : null;
  }
}

function buildReasonCounts(map: Map<string, number>): InvalidSampleReasonCount[] {
  return [...map.entries()]
    .map(([reason, count]) => ({ reason, count }))
    .sort((a, b) => b.count - a.count);
}

function summarizeOutput(params: {
  outputKey: string;
  label: string;
  unit: string;
  nominalValue: number | null;
  totalSamples: number;
  acc: WelfordAccumulator;
  invalidCount: number;
  invalidReasons: Map<string, number>;
  coverageFactor: number;
  minValidSamplesForIntervals: number;
  extraWarnings?: readonly string[];
}): UncertaintyOutputStatistics {
  const { acc, coverageFactor, minValidSamplesForIntervals } = params;
  const warnings: string[] = [...(params.extraWarnings ?? [])];
  const validCount = acc.n;

  if (validCount === 0) {
    warnings.push('Zero valid Monte Carlo samples; no statistics or intervals can be computed.');
    return {
      outputKey: params.outputKey,
      label: params.label,
      unit: params.unit,
      nominalValue: params.nominalValue !== null && Number.isFinite(params.nominalValue) ? params.nominalValue : null,
      totalSamples: params.totalSamples,
      validCount: 0,
      invalidCount: params.invalidCount,
      mean: null,
      median: null,
      stdDev: null,
      standardUncertainty: null,
      expandedUncertainty: null,
      coverageFactor,
      min: null,
      max: null,
      p5: null,
      p50: null,
      p95: null,
      confidenceInterval: null,
      invalidReasons: buildReasonCounts(params.invalidReasons),
      warnings,
    };
  }

  const sorted = [...acc.values].sort((a, b) => a - b);
  const p5 = computePercentileSorted(sorted, 0.05);
  const p50 = computePercentileSorted(sorted, 0.5);
  const p95 = computePercentileSorted(sorted, 0.95);
  const stdDev = acc.stdDev;
  const expanded = stdDev !== null ? stdDev * coverageFactor : null;

  let confidenceInterval: UncertaintyInterval | null = null;
  if (validCount >= minValidSamplesForIntervals && p5 !== null && p95 !== null) {
    confidenceInterval = {
      kind: 'percentile-p5-p95',
      label: 'Empirical 90% Interval [P5, P95]',
      lower: p5,
      upper: p95,
      nominalLevelPct: 90,
      isGuaranteedWorstCase: false,
      note: 'Empirical sample percentile summary (not a guaranteed worst-case bound).',
    };
  } else {
    warnings.push(
      `Insufficient valid samples (${validCount} < ${minValidSamplesForIntervals}) to report a reliable percentile interval [P5, P95].`
    );
  }

  return {
    outputKey: params.outputKey,
    label: params.label,
    unit: params.unit,
    nominalValue: params.nominalValue !== null && Number.isFinite(params.nominalValue) ? params.nominalValue : null,
    totalSamples: params.totalSamples,
    validCount,
    invalidCount: params.invalidCount,
    mean: acc.mean,
    median: p50,
    stdDev,
    standardUncertainty: stdDev,
    expandedUncertainty: expanded,
    coverageFactor,
    min: acc.min,
    max: acc.max,
    p5,
    p50,
    p95,
    confidenceInterval,
    invalidReasons: buildReasonCounts(params.invalidReasons),
    warnings,
  };
}

// ── Generic Validated Vector Validation & Sampling ───────────────────

export function validateUncertaintySourcesAndCorrelation(
  sources: readonly UncertaintySource[],
  correlation: UncertaintyCorrelationConfig
): {
  ok: boolean;
  errors: string[];
  warnings: string[];
  matrix: number[][];
  sqrtFactor: number[][] | null;
  minEigenvalue: number | null;
  isSingularPsd: boolean;
} {
  const n = sources.length;
  const errors: string[] = [];
  const warnings: string[] = [];

  for (const s of sources) {
    if (!Number.isFinite(s.nominalValue)) {
      errors.push(`Source "${s.label}" has non-finite nominal value.`);
    }
    if (!Number.isFinite(s.value) || s.value < 0) {
      errors.push(`Source "${s.label}" uncertainty value must be finite and ≥ 0.`);
    }
    if (s.quantifierKind === 'expanded' && (!Number.isFinite(s.coverageFactor ?? 2) || (s.coverageFactor ?? 2) <= 0)) {
      errors.push(`Source "${s.label}" coverage factor k must be > 0.`);
    }
    if (s.domain === 'reference-impedance' && s.nominalValue <= 0) {
      errors.push(`Reference impedance source "${s.label}" must have strictly positive real nominal Z0 > 0 Ω.`);
    }
  }

  const identityMatrix: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))
  );

  if (errors.length > 0) {
    return {
      ok: false,
      errors,
      warnings,
      matrix: identityMatrix,
      sqrtFactor: null,
      minEigenvalue: null,
      isSingularPsd: false,
    };
  }

  if (correlation.mode === 'independent' || n === 0) {
    return {
      ok: true,
      errors: [],
      warnings,
      matrix: identityMatrix,
      sqrtFactor: identityMatrix,
      minEigenvalue: n > 0 ? 1 : null,
      isSingularPsd: false,
    };
  }

  if (!correlation.matrix || correlation.matrix.length !== n) {
    errors.push(
      `Correlation matrix dimension (${correlation.matrix?.length ?? 0}) must match active source count (${n}).`
    );
    return {
      ok: false,
      errors,
      warnings,
      matrix: identityMatrix,
      sqrtFactor: null,
      minEigenvalue: null,
      isSingularPsd: false,
    };
  }

  const factored = validateAndFactorCorrelationMatrix(correlation.matrix);
  if (!factored.ok || !factored.sqrtFactor) {
    return {
      ok: false,
      errors: [...factored.errors],
      warnings: [...factored.warnings],
      matrix: correlation.matrix.map((row) => [...row]),
      sqrtFactor: null,
      minEigenvalue: factored.minEigenvalue,
      isSingularPsd: factored.isSingularPsd,
    };
  }

  return {
    ok: true,
    errors: [],
    warnings: [...factored.warnings],
    matrix: correlation.matrix.map((row) => [...row]),
    sqrtFactor: factored.sqrtFactor.map((row) => [...row]),
    minEigenvalue: factored.minEigenvalue,
    isSingularPsd: factored.isSingularPsd,
  };
}

function drawCorrelatedVector(
  sources: readonly UncertaintySource[],
  sqrtFactor: readonly (readonly number[])[],
  rng: () => number
): { values: number[]; invalidReason: string | null } {
  const n = sources.length;
  const z = new Array<number>(n);
  for (let i = 0; i < n; i += 1) z[i] = drawStandardNormal(rng);

  const out = new Array<number>(n);
  for (let i = 0; i < n; i += 1) {
    const s = sources[i];
    if (!s.enabled || s.value <= 0) {
      out[i] = s.nominalValue;
      continue;
    }

    let y = 0;
    const row = sqrtFactor[i];
    for (let k = 0; k < n; k += 1) y += row[k] * z[k];

    let x: number;
    if (s.distribution === 'uniform') {
      const u = standardNormalCdf(y);
      const a = resolveUniformHalfWidth(s);
      x = s.nominalValue + (2 * u - 1) * a;
    } else if (s.distribution === 'normal') {
      const sigma = resolveStandardUncertainty(s);
      x = s.nominalValue + y * sigma;
    } else {
      const sigma = resolveStandardUncertainty(s);
      const truncSigma = s.truncationSigma ?? 3;
      const maxDelta =
        s.quantifierKind === 'bounded'
          ? s.value
          : Math.max(0, truncSigma * sigma);
      const delta = y * sigma;
      if (Math.abs(delta) > maxDelta) {
        return { values: out, invalidReason: `Truncated-normal bound exceeded for ${s.label}` };
      }
      x = s.nominalValue + delta;
    }

    if (!Number.isFinite(x)) {
      return { values: out, invalidReason: `Non-finite sampled input for ${s.label}` };
    }
    if (s.minBound !== undefined && x < s.minBound) {
      return { values: out, invalidReason: `Sample below lower bound (${s.minBound}) for ${s.label}` };
    }
    if (s.maxBound !== undefined && x > s.maxBound) {
      return { values: out, invalidReason: `Sample above upper bound (${s.maxBound}) for ${s.label}` };
    }
    if (s.domain === 'reference-impedance' && x <= 0) {
      return { values: out, invalidReason: `Non-positive sampled reference impedance Z0 ≤ 0 Ω` };
    }
    out[i] = x;
  }
  return { values: out, invalidReason: null };
}

// ── Generic First-Order Sensitivity & Monte Carlo Propagation ────────

export interface GenericPropagationSpec {
  readonly label: string;
  readonly sources: readonly UncertaintySource[];
  readonly outputs: ReadonlyArray<{ readonly key: string; readonly label: string; readonly unit: string }>;
  readonly correlation: UncertaintyCorrelationConfig;
  readonly sampling: UncertaintySamplingConfig;
  readonly evaluate: (inputVector: readonly number[]) =>
    | { ok: true; values: Readonly<Record<string, number | null>> }
    | { ok: false; reason: string };
}

export function propagateUncertainty(spec: GenericPropagationSpec): UncertaintyPropagationResult {
  const { sources, outputs, correlation, sampling, evaluate } = spec;
  const activeValidation = validateUncertaintySourcesAndCorrelation(sources, correlation);
  const baseWarnings = [...activeValidation.warnings];

  if (!activeValidation.ok || !activeValidation.sqrtFactor) {
    return {
      ok: false,
      fatalError: activeValidation.errors.join(' | '),
      analysisLabel: spec.label,
      analysisMode: sampling.analysisMode,
      seed: sampling.seed,
      sampleCount: sampling.sampleCount,
      coverageFactor: sampling.coverageFactor,
      correlationMode: correlation.mode,
      correlationMinEigenvalue: activeValidation.minEigenvalue,
      correlationIsSingularPsd: activeValidation.isSingularPsd,
      sources,
      firstOrderOutputs: [],
      monteCarloOutputs: [],
      invalidSampleCount: 0,
      invalidReasons: [],
      warnings: baseWarnings,
      assumptions: UNCERTAINTY_ASSUMPTIONS,
      limitations: UNCERTAINTY_LIMITATIONS,
      reproducibilityNote: REPRODUCIBILITY_NOTE,
    };
  }

  if (!Number.isFinite(sampling.sampleCount) || sampling.sampleCount < 1) {
    return {
      ok: false,
      fatalError: 'Sample count must be a positive integer (≥ 1).',
      analysisLabel: spec.label,
      analysisMode: sampling.analysisMode,
      seed: sampling.seed,
      sampleCount: sampling.sampleCount,
      coverageFactor: sampling.coverageFactor,
      correlationMode: correlation.mode,
      correlationMinEigenvalue: activeValidation.minEigenvalue,
      correlationIsSingularPsd: activeValidation.isSingularPsd,
      sources,
      firstOrderOutputs: [],
      monteCarloOutputs: [],
      invalidSampleCount: 0,
      invalidReasons: [],
      warnings: baseWarnings,
      assumptions: UNCERTAINTY_ASSUMPTIONS,
      limitations: UNCERTAINTY_LIMITATIONS,
      reproducibilityNote: REPRODUCIBILITY_NOTE,
    };
  }

  const nominalVec = sources.map((s) => s.nominalValue);
  const nomEval = evaluate(nominalVec);
  const n = sources.length;
  const stdU = sources.map((s) => (s.enabled ? resolveStandardUncertainty(s) : 0));
  const corrMatrix = activeValidation.matrix;
  const firstOrderOutputs: FirstOrderOutputResult[] = [];

  if (sampling.analysisMode === 'sensitivity' || sampling.analysisMode === 'both') {
    for (const outMeta of outputs) {
      const nomY = nomEval.ok ? nomEval.values[outMeta.key] ?? null : null;
      const warnings: string[] = [];
      const sensitivities: SensitivityEntryResult[] = [];
      const jacobian: Array<number | null> = new Array(n).fill(null);
      let anyMissing = false;

      if (!nomEval.ok) {
        warnings.push(`Nominal evaluation unavailable: ${nomEval.reason}`);
      }

      for (let i = 0; i < n; i += 1) {
        const src = sources[i];
        const scale = Math.max(Math.abs(src.nominalValue), stdU[i], 1e-6);
        const h = sampling.finiteDiffRelStep * scale;
        const plus = [...nominalVec];
        const minus = [...nominalVec];
        plus[i] = src.nominalValue + h;
        minus[i] = src.nominalValue - h;

        const ePlus = evaluate(plus);
        const eMinus = evaluate(minus);
        const yPlus = ePlus.ok ? ePlus.values[outMeta.key] ?? null : null;
        const yMinus = eMinus.ok ? eMinus.values[outMeta.key] ?? null : null;

        if (yPlus === null || yMinus === null || !Number.isFinite(yPlus) || !Number.isFinite(yMinus)) {
          anyMissing = true;
          sensitivities.push({
            sourceId: src.id,
            sourceLabel: src.label,
            unit: src.unit,
            nominalInput: src.nominalValue,
            perturbationStep: h,
            inputStdUncertainty: stdU[i],
            partialDerivative: null,
            normalizedSensitivity: null,
            uncertaintyContribution: null,
            varianceContributionPct: null,
            status: 'singular',
            note: 'Finite-difference perturbation hit singular or non-finite domain.',
          });
          continue;
        }

        const deriv = (yPlus - yMinus) / (2 * h);
        jacobian[i] = deriv;
        const contrib = Math.abs(deriv) * stdU[i];
        const isZeroNomY = nomY === null || !Number.isFinite(nomY) || Math.abs(nomY) <= 1e-15;
        const normSens = isZeroNomY ? null : (src.nominalValue / nomY!) * deriv;

        sensitivities.push({
          sourceId: src.id,
          sourceLabel: src.label,
          unit: src.unit,
          nominalInput: src.nominalValue,
          perturbationStep: h,
          inputStdUncertainty: stdU[i],
          partialDerivative: deriv,
          normalizedSensitivity: normSens,
          uncertaintyContribution: contrib,
          varianceContributionPct: null,
          status: isZeroNomY ? 'zero-nominal' : 'valid',
          ...(isZeroNomY ? { note: 'Normalized sensitivity undefined because nominal output y ≈ 0.' } : {}),
        });
      }

      // Compute exact covariance propagation u_y² = J Σ_x Jᵀ
      let combinedVar: number | null = anyMissing ? null : 0;
      let diagVarSum = 0;
      for (let i = 0; i < n; i += 1) {
        if (jacobian[i] !== null) {
          diagVarSum += jacobian[i]! * stdU[i] * (jacobian[i]! * stdU[i]);
        }
      }
      if (!anyMissing && combinedVar !== null) {
        for (let i = 0; i < n; i += 1) {
          for (let j = 0; j < n; j += 1) {
            const covIj = corrMatrix[i][j] * stdU[i] * stdU[j];
            combinedVar += jacobian[i]! * covIj * jacobian[j]!;
          }
        }
        if (combinedVar < 0 && combinedVar > -1e-15) combinedVar = 0;
        if (combinedVar < 0 || !Number.isFinite(combinedVar)) {
          warnings.push('First-order variance became negative or non-finite.');
          combinedVar = null;
        }
      }

      const finalSens = sensitivities.map((s) => ({
        ...s,
        varianceContributionPct:
          s.uncertaintyContribution !== null && diagVarSum > 0
            ? ((s.uncertaintyContribution * s.uncertaintyContribution) / diagVarSum) * 100
            : s.uncertaintyContribution === 0
              ? 0
              : null,
      }));

      const combinedStd = combinedVar !== null ? Math.sqrt(combinedVar) : null;
      const expanded = combinedStd !== null ? combinedStd * sampling.coverageFactor : null;
      const expandedInterval: UncertaintyInterval | null =
        nomY !== null && Number.isFinite(nomY) && expanded !== null
          ? {
              kind: 'expanded-normal-approx',
              label: `Expanded First-Order (k=${sampling.coverageFactor})`,
              lower: nomY - expanded,
              upper: nomY + expanded,
              nominalLevelPct: sampling.coverageFactor === 2 ? 95 : 68,
              isGuaranteedWorstCase: false,
              note: 'Local linear approximation y₀ ± k·u_y assuming approximate normality.',
            }
          : null;

      firstOrderOutputs.push({
        outputKey: outMeta.key,
        label: outMeta.label,
        unit: outMeta.unit,
        nominalValue: nomY !== null && Number.isFinite(nomY) ? nomY : null,
        combinedStdUncertainty: combinedStd,
        expandedUncertainty: expanded,
        coverageFactor: sampling.coverageFactor,
        expandedInterval,
        sensitivities: finalSens,
        isLocalLinearApproximation: true,
        warnings,
      });
    }
  }

  const monteCarloOutputs: UncertaintyOutputStatistics[] = [];
  let globalInvalidSamples = 0;
  const globalInvalidReasons = new Map<string, number>();

  if (sampling.analysisMode === 'monte-carlo' || sampling.analysisMode === 'both') {
    const rng = createSeededRng(sampling.seed);
    const accMap = new Map<string, WelfordAccumulator>();
    const outInvalidCounts = new Map<string, number>();
    const outInvalidReasons = new Map<string, Map<string, number>>();

    for (const o of outputs) {
      accMap.set(o.key, new WelfordAccumulator());
      outInvalidCounts.set(o.key, 0);
      outInvalidReasons.set(o.key, new Map());
    }

    const recordInvalidOut = (key: string, reason: string) => {
      outInvalidCounts.set(key, (outInvalidCounts.get(key) ?? 0) + 1);
      const m = outInvalidReasons.get(key)!;
      m.set(reason, (m.get(reason) ?? 0) + 1);
    };

    for (let sIdx = 0; sIdx < sampling.sampleCount; sIdx += 1) {
      const draw = drawCorrelatedVector(sources, activeValidation.sqrtFactor, rng);
      if (draw.invalidReason !== null) {
        globalInvalidSamples += 1;
        globalInvalidReasons.set(
          draw.invalidReason,
          (globalInvalidReasons.get(draw.invalidReason) ?? 0) + 1
        );
        for (const o of outputs) recordInvalidOut(o.key, draw.invalidReason);
        continue;
      }

      const ev = evaluate(draw.values);
      if (!ev.ok) {
        globalInvalidSamples += 1;
        globalInvalidReasons.set(ev.reason, (globalInvalidReasons.get(ev.reason) ?? 0) + 1);
        for (const o of outputs) recordInvalidOut(o.key, ev.reason);
        continue;
      }

      for (const o of outputs) {
        const val = ev.values[o.key];
        if (val === null || val === undefined || !Number.isFinite(val)) {
          recordInvalidOut(o.key, 'Non-finite or unavailable output');
        } else {
          accMap.get(o.key)!.push(val);
        }
      }
    }

    for (const o of outputs) {
      const nomY = nomEval.ok ? nomEval.values[o.key] ?? null : null;
      monteCarloOutputs.push(
        summarizeOutput({
          outputKey: o.key,
          label: o.label,
          unit: o.unit,
          nominalValue: nomY,
          totalSamples: sampling.sampleCount,
          acc: accMap.get(o.key)!,
          invalidCount: outInvalidCounts.get(o.key) ?? 0,
          invalidReasons: outInvalidReasons.get(o.key)!,
          coverageFactor: sampling.coverageFactor,
          minValidSamplesForIntervals: sampling.minValidSamplesForIntervals,
        })
      );
    }
  }

  return {
    ok: true,
    fatalError: null,
    analysisLabel: spec.label,
    analysisMode: sampling.analysisMode,
    seed: sampling.seed,
    sampleCount: sampling.sampleCount,
    coverageFactor: sampling.coverageFactor,
    correlationMode: correlation.mode,
    correlationMinEigenvalue: activeValidation.minEigenvalue,
    correlationIsSingularPsd: activeValidation.isSingularPsd,
    sources,
    firstOrderOutputs,
    monteCarloOutputs,
    invalidSampleCount: globalInvalidSamples,
    invalidReasons: buildReasonCounts(globalInvalidReasons),
    warnings: baseWarnings,
    assumptions: UNCERTAINTY_ASSUMPTIONS,
    limitations: UNCERTAINTY_LIMITATIONS,
    reproducibilityNote: REPRODUCIBILITY_NOTE,
  };
}

// ── Two-Port S-Parameter Output Evaluation & Uncertainty ─────────────

export function evaluateTwoPortUncertaintyMetrics(
  s: TwoPortSParameters
): Record<TwoPortUncertaintyOutputKey, number | null> {
  const s11Mag = complexMag(s.s11);
  const s22Mag = complexMag(s.s22);
  const s21Mag = complexMag(s.s21);
  const s12Mag = complexMag(s.s12);
  return {
    s11Mag,
    s11PhaseDeg: s11Mag > 1e-15 ? complexPhaseDeg(s.s11) : null,
    s22Mag,
    s22PhaseDeg: s22Mag > 1e-15 ? complexPhaseDeg(s.s22) : null,
    s21Mag,
    s21PhaseDeg: s21Mag > 1e-15 ? complexPhaseDeg(s.s21) : null,
    s12Mag,
    s12PhaseDeg: s12Mag > 1e-15 ? complexPhaseDeg(s.s12) : null,
    returnLossInDb: s11Mag > 1e-12 && s11Mag <= 1 ? -20 * Math.log10(s11Mag) : null,
    insertionLossDb: s21Mag > 1e-12 ? -20 * Math.log10(s21Mag) : null,
    gammaInMag: s11Mag,
    vswrIn: s11Mag >= 0 && s11Mag < 1 - 1e-12 ? (1 + s11Mag) / (1 - s11Mag) : null,
  };
}

export const TWO_PORT_UNCERTAINTY_OUTPUT_META: ReadonlyArray<{
  readonly key: TwoPortUncertaintyOutputKey;
  readonly label: string;
  readonly unit: string;
}> = [
  { key: 's11Mag', label: '|S11|', unit: 'lin' },
  { key: 's11PhaseDeg', label: '∠S11', unit: 'deg' },
  { key: 's22Mag', label: '|S22|', unit: 'lin' },
  { key: 's22PhaseDeg', label: '∠S22', unit: 'deg' },
  { key: 's21Mag', label: '|S21|', unit: 'lin' },
  { key: 's21PhaseDeg', label: '∠S21', unit: 'deg' },
  { key: 's12Mag', label: '|S12|', unit: 'lin' },
  { key: 's12PhaseDeg', label: '∠S12', unit: 'deg' },
  { key: 'returnLossInDb', label: 'Return Loss', unit: 'dB' },
  { key: 'insertionLossDb', label: 'Insertion Loss', unit: 'dB' },
  { key: 'gammaInMag', label: '|Γ_in|', unit: 'lin' },
  { key: 'vswrIn', label: 'VSWR', unit: '1' },
];

export function buildComplexSParamSources(
  prefix: string,
  labelPrefix: string,
  domain: UncertaintySource['domain'],
  s: TwoPortSParameters,
  spec: ComplexSParamUncertaintySpec
): { ok: true; sources: UncertaintySource[]; correlation: UncertaintyCorrelationConfig } | { ok: false; error: string } {
  if (spec.mode === 'mag-phase' && !spec.assumeMagPhaseIndependent) {
    return {
      ok: false,
      error: `${labelPrefix}: magnitude and phase uncertainties cannot be assumed independent silently. Enable "Assume mag/phase independent" explicitly or switch to Re/Im mode.`,
    };
  }

  const keys: ReadonlyArray<'s11' | 's12' | 's21' | 's22'> = ['s11', 's12', 's21', 's22'];
  const sources: UncertaintySource[] = [];
  const corrPairs: Array<[number, number, number]> = [];

  for (const k of keys) {
    const z = s[k];
    const upper = k.toUpperCase();
    if (spec.mode === 're-im') {
      const idxRe = sources.length;
      sources.push({
        id: `${prefix}-${k}-re`,
        label: `${labelPrefix} Re(${upper})`,
        meaning: `Real part uncertainty of ${upper}`,
        domain,
        nominalValue: z.re,
        unit: 'unitless',
        distribution: spec.distribution,
        quantifierKind: spec.quantifierKind,
        value: spec.reUncertainty,
        coverageFactor: spec.coverageFactor,
        enabled: spec.reUncertainty > 0,
      });
      sources.push({
        id: `${prefix}-${k}-im`,
        label: `${labelPrefix} Im(${upper})`,
        meaning: `Imaginary part uncertainty of ${upper}`,
        domain,
        nominalValue: z.im,
        unit: 'unitless',
        distribution: spec.distribution,
        quantifierKind: spec.quantifierKind,
        value: spec.imUncertainty,
        coverageFactor: spec.coverageFactor,
        enabled: spec.imUncertainty > 0,
      });
      if (spec.reImCorrelation && spec.reImCorrelation !== 0) {
        corrPairs.push([idxRe, idxRe + 1, spec.reImCorrelation]);
      }
    } else {
      const mag = complexMag(z);
      const phDeg = mag > 1e-15 ? complexPhaseDeg(z) : 0;
      sources.push({
        id: `${prefix}-${k}-mag`,
        label: `${labelPrefix} |${upper}|`,
        meaning: `Magnitude uncertainty of ${upper}`,
        domain,
        nominalValue: mag,
        unit: spec.magUnit === 'dB' ? 'dB' : 'unitless',
        distribution: spec.distribution,
        quantifierKind: spec.quantifierKind,
        value: spec.magUncertainty,
        coverageFactor: spec.coverageFactor,
        minBound: 0,
        enabled: spec.magUncertainty > 0,
      });
      sources.push({
        id: `${prefix}-${k}-phase`,
        label: `${labelPrefix} ∠${upper}`,
        meaning: `Phase uncertainty of ${upper}`,
        domain,
        nominalValue: phDeg,
        unit: 'deg',
        distribution: spec.distribution,
        quantifierKind: spec.quantifierKind,
        value: spec.phaseUnit === 'rad' ? phaseToDeg(spec.phaseUncertainty, 'rad') : spec.phaseUncertainty,
        coverageFactor: spec.coverageFactor,
        enabled: spec.phaseUncertainty > 0,
      });
    }
  }

  if (corrPairs.length === 0) {
    return { ok: true, sources, correlation: { mode: 'independent' } };
  }
  const n = sources.length;
  const mat: number[][] = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
  for (const [a, b, rho] of corrPairs) {
    mat[a][b] = rho;
    mat[b][a] = rho;
  }
  return { ok: true, sources, correlation: { mode: 'matrix', matrix: mat } };
}

function reconstructSFromVector(
  vec: readonly number[],
  offset: number,
  spec: ComplexSParamUncertaintySpec,
  nominal: TwoPortSParameters
): TwoPortSParameters {
  const mk = (idx: number, nomZ: ComplexNumber): ComplexNumber => {
    if (spec.mode === 're-im') {
      return complex(vec[idx], vec[idx + 1]);
    }
    const magRaw = vec[idx];
    const phaseDeg = vec[idx + 1];
    const nomMag = complexMag(nomZ);
    const mag =
      spec.magUnit === 'dB' && nomMag > 0
        ? nomMag * Math.pow(10, (magRaw - nomMag) / 20)
        : Math.max(0, magRaw);
    return complexFromPolar(mag, (phaseDeg * Math.PI) / 180);
  };
  return {
    s11: mk(offset, nominal.s11),
    s12: mk(offset + 2, nominal.s12),
    s21: mk(offset + 4, nominal.s21),
    s22: mk(offset + 6, nominal.s22),
  };
}

export function propagateTwoPortSParameterUncertainty(params: {
  label: string;
  sParams: TwoPortSParameters;
  spec: ComplexSParamUncertaintySpec;
  sampling: UncertaintySamplingConfig;
  selectedOutputs?: readonly TwoPortUncertaintyOutputKey[];
}): UncertaintyPropagationResult {
  const built = buildComplexSParamSources('dut', params.label, 's-parameter', params.sParams, params.spec);
  if (!built.ok) {
    return {
      ok: false,
      fatalError: built.error,
      analysisLabel: params.label,
      analysisMode: params.sampling.analysisMode,
      seed: params.sampling.seed,
      sampleCount: params.sampling.sampleCount,
      coverageFactor: params.sampling.coverageFactor,
      correlationMode: 'independent',
      correlationMinEigenvalue: null,
      correlationIsSingularPsd: false,
      sources: [],
      firstOrderOutputs: [],
      monteCarloOutputs: [],
      invalidSampleCount: 0,
      invalidReasons: [],
      warnings: [],
      assumptions: UNCERTAINTY_ASSUMPTIONS,
      limitations: UNCERTAINTY_LIMITATIONS,
      reproducibilityNote: REPRODUCIBILITY_NOTE,
    };
  }
  const outputMeta = params.selectedOutputs
    ? TWO_PORT_UNCERTAINTY_OUTPUT_META.filter((m) => params.selectedOutputs!.includes(m.key))
    : TWO_PORT_UNCERTAINTY_OUTPUT_META;

  return propagateUncertainty({
    label: params.label,
    sources: built.sources,
    outputs: outputMeta,
    correlation: built.correlation,
    sampling: params.sampling,
    evaluate: (vec) => {
      const s = reconstructSFromVector(vec, 0, params.spec, params.sParams);
      return { ok: true, values: evaluateTwoPortUncertaintyMetrics(s) };
    },
  });
}

// ── De-Embedding Uncertainty Propagation (Actual Engine) ─────────────

function makeSinglePtDataset(
  id: string,
  name: string,
  fHz: number,
  z0: number,
  s: TwoPortSParameters
): TwoPortDataset {
  return buildTwoPortDataset({
    id,
    name,
    description: name,
    referenceImpedanceOhm: z0,
    sourceKind: 'custom-table',
    equationsNote: 'Perturbed Monte Carlo sample',
    rawPoints: [{ frequencyHz: fHz, sParams: s }],
  });
}

const DEEMBED_UNC_OUTPUT_META: ReadonlyArray<{
  readonly key: DeembeddingUncertaintyOutputKey;
  readonly label: string;
  readonly unit: string;
}> = [
  { key: 'dutS11Mag', label: 'DUT |S11|', unit: 'lin' },
  { key: 'dutS21Mag', label: 'DUT |S21|', unit: 'lin' },
  { key: 'dutS12Mag', label: 'DUT |S12|', unit: 'lin' },
  { key: 'dutS22Mag', label: 'DUT |S22|', unit: 'lin' },
  { key: 'dutReturnLossInDb', label: 'DUT RL_in', unit: 'dB' },
  { key: 'dutInsertionLossDb', label: 'DUT IL', unit: 'dB' },
];

export function propagateDeembeddingUncertainty(params: {
  config: DeembeddingConfig;
  measuredSpec?: ComplexSParamUncertaintySpec | null;
  leftFixtureSpec?: ComplexSParamUncertaintySpec | null;
  rightFixtureSpec?: ComplexSParamUncertaintySpec | null;
  referenceImpedanceSpec?: ReferenceImpedanceUncertaintySpec | null;
  sampling: UncertaintySamplingConfig;
  frequencyIndices?: readonly number[];
}): DeembeddingUncertaintyResult {
  const nominalDeembedding: DeembeddingResult = deembedTwoPortFixtures(params.config);
  const baseWarnings: string[] = [];

  if (!nominalDeembedding.ok) {
    return {
      ok: false,
      fatalError: nominalDeembedding.fatalError ?? 'Nominal de-embedding failed; cannot propagate uncertainty.',
      measuredDatasetName: params.config.measuredDataset.name,
      leftFixtureName: params.config.leftFixture.name,
      rightFixtureName: params.config.rightFixture.name,
      referenceImpedanceOhm: params.config.measuredDataset.referenceImpedanceOhm,
      nominalDeembedding,
      seed: params.sampling.seed,
      sampleCount: params.sampling.sampleCount,
      coverageFactor: params.sampling.coverageFactor,
      points: [],
      warnings: baseWarnings,
      assumptions: UNCERTAINTY_ASSUMPTIONS,
      limitations: UNCERTAINTY_LIMITATIONS,
    };
  }

  const indices = params.frequencyIndices
    ? params.frequencyIndices.filter((i) => i >= 0 && i < nominalDeembedding.points.length)
    : nominalDeembedding.points.map((_, i) => i);

  const z0Nom = params.config.measuredDataset.referenceImpedanceOhm;
  const zeroSpec: ComplexSParamUncertaintySpec = {
    mode: 're-im',
    distribution: 'normal',
    quantifierKind: 'standard',
    reUncertainty: 0,
    imUncertainty: 0,
    magUncertainty: 0,
    magUnit: 'linear',
    phaseUncertainty: 0,
    phaseUnit: 'deg',
    assumeMagPhaseIndependent: true,
  };
  const mSpec = params.measuredSpec ?? zeroSpec;
  const lSpec = params.leftFixtureSpec ?? zeroSpec;
  const rSpec = params.rightFixtureSpec ?? zeroSpec;

  const pointResults: DeembeddingUncertaintyPointResult[] = [];

  for (const idx of indices) {
    const nomPt = nominalDeembedding.points[idx];
    const fHz = nomPt.frequencyHz;
    const sources: UncertaintySource[] = [];

    const mBuilt = buildComplexSParamSources('m', 'Measured', 's-parameter', nomPt.measuredS, mSpec);
    const lBuilt = buildComplexSParamSources('fl', 'Left Fix', 'left-fixture', nomPt.leftFixtureS, lSpec);
    const rBuilt = buildComplexSParamSources('fr', 'Right Fix', 'right-fixture', nomPt.rightFixtureS, rSpec);
    if (!mBuilt.ok || !lBuilt.ok || !rBuilt.ok) {
      return {
        ok: false,
        fatalError: (!mBuilt.ok ? mBuilt.error : !lBuilt.ok ? lBuilt.error : !rBuilt.ok ? rBuilt.error : 'Invalid spec'),
        measuredDatasetName: params.config.measuredDataset.name,
        leftFixtureName: params.config.leftFixture.name,
        rightFixtureName: params.config.rightFixture.name,
        referenceImpedanceOhm: z0Nom,
        nominalDeembedding,
        seed: params.sampling.seed,
        sampleCount: params.sampling.sampleCount,
        coverageFactor: params.sampling.coverageFactor,
        points: pointResults,
        warnings: baseWarnings,
        assumptions: UNCERTAINTY_ASSUMPTIONS,
        limitations: UNCERTAINTY_LIMITATIONS,
      };
    }

    sources.push(...mBuilt.sources, ...lBuilt.sources, ...rBuilt.sources);
    const hasZ0Unc = Boolean(params.referenceImpedanceSpec && params.referenceImpedanceSpec.stdUncertaintyOhm > 0);
    const z0Offset = sources.length;
    if (params.referenceImpedanceSpec) {
      sources.push({
        id: 'z0-shared',
        label: 'System Z0',
        meaning: 'Positive real shared reference impedance uncertainty',
        domain: 'reference-impedance',
        nominalValue: params.referenceImpedanceSpec.nominalZ0Ohm,
        unit: 'ohm',
        distribution: params.referenceImpedanceSpec.distribution,
        quantifierKind: params.referenceImpedanceSpec.quantifierKind,
        value: params.referenceImpedanceSpec.stdUncertaintyOhm,
        coverageFactor: params.referenceImpedanceSpec.coverageFactor,
        minBound: 1e-6,
        enabled: hasZ0Unc,
      });
    }

    const ptProp = propagateUncertainty({
      label: `De-Embedding @ ${fHz} Hz`,
      sources,
      outputs: DEEMBED_UNC_OUTPUT_META,
      correlation: { mode: 'independent' },
      sampling: {
        ...params.sampling,
        seed: (params.sampling.seed + idx * 7919) >>> 0,
      },
      evaluate: (vec) => {
        const sM = reconstructSFromVector(vec, 0, mSpec, nomPt.measuredS);
        const sL = reconstructSFromVector(vec, 8, lSpec, nomPt.leftFixtureS);
        const sR = reconstructSFromVector(vec, 16, rSpec, nomPt.rightFixtureS);
        const z0Sample = params.referenceImpedanceSpec ? vec[z0Offset] : z0Nom;
        if (!Number.isFinite(z0Sample) || z0Sample <= 0) {
          return { ok: false, reason: 'Sampled reference impedance Z0 ≤ 0 Ω' };
        }
        const run = deembedTwoPortFixtures({
          method: params.config.method,
          measuredDataset: makeSinglePtDataset('mc-m', 'M', fHz, z0Sample, sM),
          leftFixture: makeSinglePtDataset('mc-l', 'FL', fHz, z0Sample, sL),
          rightFixture: makeSinglePtDataset('mc-r', 'FR', fHz, z0Sample, sR),
          thresholds: params.config.thresholds,
        });
        const rPt = run.points[0];
        if (!run.ok || !rPt || !rPt.deembeddedS) {
          return { ok: false, reason: rPt?.failureReason ?? run.fatalError ?? 'De-embedding singular' };
        }
        const dS = rPt.deembeddedS;
        const s11Mag = complexMag(dS.s11);
        const s21Mag = complexMag(dS.s21);
        return {
          ok: true,
          values: {
            dutS11Mag: s11Mag,
            dutS21Mag: s21Mag,
            dutS12Mag: complexMag(dS.s12),
            dutS22Mag: complexMag(dS.s22),
            dutReturnLossInDb: s11Mag > 1e-12 && s11Mag <= 1 ? -20 * Math.log10(s11Mag) : null,
            dutInsertionLossDb: s21Mag > 1e-12 ? -20 * Math.log10(s21Mag) : null,
          },
        };
      },
    });

    if (!ptProp.ok) {
      return {
        ok: false,
        fatalError: ptProp.fatalError ?? `Uncertainty propagation failed at ${fHz} Hz.`,
        measuredDatasetName: params.config.measuredDataset.name,
        leftFixtureName: params.config.leftFixture.name,
        rightFixtureName: params.config.rightFixture.name,
        referenceImpedanceOhm: z0Nom,
        nominalDeembedding,
        seed: params.sampling.seed,
        sampleCount: params.sampling.sampleCount,
        coverageFactor: params.sampling.coverageFactor,
        points: pointResults,
        warnings: baseWarnings,
        assumptions: UNCERTAINTY_ASSUMPTIONS,
        limitations: UNCERTAINTY_LIMITATIONS,
      };
    }

    const maxK = nomPt.numerical.maxFixtureConditionNumber;
    const amplificationWarning =
      nomPt.status === 'ill-conditioned' ||
      nomPt.status === 'singular' ||
      (maxK !== null && maxK >= 50);
    const ptWarnings = [...ptProp.warnings];
    if (amplificationWarning) {
      const msg = `Uncertainty amplification warning: fixture κ₂(T̃) = ${maxK?.toFixed(1) ?? 'singular'} — de-embedded uncertainty estimates may be unreliable.`;
      ptWarnings.push(msg);
      if (!baseWarnings.includes(msg)) baseWarnings.push(msg);
    }

    pointResults.push({
      frequencyHz: fHz,
      nominalStatus: nomPt.status,
      maxFixtureConditionNumber: maxK,
      amplificationWarning,
      nominalMeasuredS21Db: nomPt.metrics.measuredS21Db,
      nominalDutS21Db: nomPt.metrics.dutS21Db,
      outputs: ptProp.monteCarloOutputs,
      firstOrder: ptProp.firstOrderOutputs,
      invalidSampleCount: ptProp.invalidSampleCount,
      warnings: ptWarnings,
    });
  }

  return {
    ok: true,
    fatalError: null,
    measuredDatasetName: params.config.measuredDataset.name,
    leftFixtureName: params.config.leftFixture.name,
    rightFixtureName: params.config.rightFixture.name,
    referenceImpedanceOhm: z0Nom,
    nominalDeembedding,
    seed: params.sampling.seed,
    sampleCount: params.sampling.sampleCount,
    coverageFactor: params.sampling.coverageFactor,
    points: pointResults,
    warnings: baseWarnings,
    assumptions: UNCERTAINTY_ASSUMPTIONS,
    limitations: UNCERTAINTY_LIMITATIONS,
  };
}

// ── Matching Network Uncertainty Propagation (Loss-Aware Reuse) ──────

export function propagateMatchingNetworkUncertainty(params: {
  candidate: MatchingNetworkCandidate;
  sweepConfig: MatchingSweepConfig;
  modelMap?: MatchingElementModelMap;
  relativeStdPct: number;
  sampling: UncertaintySamplingConfig;
}): UncertaintyPropagationResult {
  const sources: UncertaintySource[] = params.candidate.elements.map((el) => {
    const isL = el.kind === 'series-l' || el.kind === 'shunt-l';
    const isC = el.kind === 'series-c' || el.kind === 'shunt-c';
    const isR = el.kind === 'series-r' || el.kind === 'shunt-r';
    const nominal = isL
      ? el.inductanceH ?? 0
      : isC
        ? el.capacitanceF ?? 0
        : isR
          ? el.resistanceOhm ?? 0
          : el.electricalLengthDeg ?? 0;
    return {
      id: `match-${el.id}`,
      label: el.label,
      meaning: `Component value uncertainty for ${el.label}`,
      domain: 'matching-element',
      nominalValue: nominal,
      unit: isL ? 'H' : isC ? 'F' : isR ? 'ohm' : 'deg',
      distribution: 'normal',
      quantifierKind: 'standard',
      value: Math.abs(nominal) * (params.relativeStdPct / 100),
      minBound: 1e-18,
      enabled: nominal > 0 && params.relativeStdPct > 0,
    };
  });

  return propagateUncertainty({
    label: `Matching Network (${params.candidate.topology})`,
    sources,
    outputs: [
      { key: 'returnLossDb', label: 'Return Loss @ f₀', unit: 'dB' },
      { key: 'insertionLossDb', label: 'Insertion Loss @ f₀', unit: 'dB' },
      { key: 'transducerGainDb', label: 'Transducer Gain @ f₀', unit: 'dB' },
    ],
    correlation: { mode: 'independent' },
    sampling: params.sampling,
    evaluate: (vec) => {
      const elements = params.candidate.elements.map((el, i) => {
        const val = vec[i];
        if (el.kind === 'series-l' || el.kind === 'shunt-l') return { ...el, inductanceH: val };
        if (el.kind === 'series-c' || el.kind === 'shunt-c') return { ...el, capacitanceF: val };
        if (el.kind === 'series-r' || el.kind === 'shunt-r') return { ...el, resistanceOhm: val };
        return { ...el, electricalLengthDeg: val };
      });
      const ev = evaluateMatchingNetworkLossAware({
        candidate: { ...params.candidate, elements },
        sweepConfig: params.sweepConfig,
        modelMap: params.modelMap,
      });
      const cp = ev.centerPoint;
      if (!cp) return { ok: false, reason: 'Center-frequency evaluation unavailable' };
      return {
        ok: true,
        values: {
          returnLossDb: cp.returnLossDb,
          insertionLossDb: cp.insertionLossDb,
          transducerGainDb: cp.transducerGainDb,
        },
      };
    },
  });
}
