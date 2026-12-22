import type {
  ComponentModelConfig,
  MatchingElementModelMap,
} from '../../types/virtualLabComponentModels';
import type {
  CorrelationGroup,
  CorrelationValidationResult,
  ElementTempModelConfig,
  ElementTempModelMap,
  ElementTemperatureTrace,
  EnvGridPointMetrics,
  EnvironmentalComplianceCriterion,
  EnvironmentalInvalidDiagnostic,
  EnvironmentalMonteCarloYieldResult,
  EnvironmentalReportSummary,
  EnvironmentalRobustnessConfig,
  EnvironmentalRobustnessResult,
  FrequencyTemperatureGridConfig,
  MatchingDesignExportV4,
  OperatingRegionComplianceResult,
  TemperatureTracePoint,
  WorstOperatingPointSummary,
} from '../../types/virtualLabEnvironmentalRobustness';
import type {
  MatchingElement,
  MatchingNetworkCandidate,
  MatchingSweepConfig,
} from '../../types/virtualLabMatching';
import type {
  ComponentToleranceEntry,
  MetricStatistics,
  ToleranceAnalysisConfig,
  ToleranceMetricKey,
} from '../../types/virtualLabTolerance';
import { STANDARD_NOISE_TEMP_K } from '../../types/virtualLabCascadedNoise';
import { SPEED_OF_LIGHT_M_PER_S } from '../../types/virtualLabTransmissionLine';
import { generateFrequencyGrid } from './complexImpedance';
import { getEffectiveModelForElement } from './componentModels';
import { evaluateMatchingNetworkLossAware } from './lossAwareMatching';
import {
  TOLERANCE_METRIC_KEYS,
  computeMetricStatistics,
  createSeededRng,
  importMatchingDesignV1V2V3Json,
  resolveHalfTolerance,
  validateToleranceConfig,
} from './toleranceAnalysis';

// ── Bounds & Scientific Metadata ─────────────────────────────────────

export const ABSOLUTE_ZERO_C = -273.15;
export const MIN_ENV_FREQ_POINTS = 1;
export const MAX_ENV_FREQ_POINTS = 61;
export const DEFAULT_ENV_FREQ_POINTS = 15;
export const MIN_ENV_TEMP_POINTS = 1;
export const MAX_ENV_TEMP_POINTS = 25;
export const DEFAULT_ENV_TEMP_POINTS = 7;
export const MAX_ENV_GRID_CELLS = 1000;
export const MAX_ENV_MC_SAMPLES = 300;
export const DEFAULT_ENV_MC_SAMPLES = 60;
export const MAX_ENV_MC_EVAL_BUDGET = 40000; // hard cap: sampleCount * gridCells
export const CORRELATION_TOL = 1e-9;
export const PSD_EIGENVALUE_TOL = 1e-9;
export const MAX_STORED_ENV_DIAGNOSTICS = 50;

export const ENVIRONMENTAL_ASSUMPTIONS: readonly string[] = [
  'Temperature drift uses the explicit linear coefficient model X(T) = X(T_ref) · [1 + α_X · (T − T_ref)] with α_X in ppm/°C (1e-6 / °C). Higher-order polynomial drift, hysteresis, and aging are not modeled.',
  'Each temperature slice evaluates an isolated copy of the nominal network through evaluateMatchingNetworkLossAware(), preserving actual non-ideal component models, ABCD cascading, S-parameters, and Bosma FDT passive thermal noise at physical temperature T_K = T_C + 273.15 K.',
  'Correlated manufacturing variations use a validated symmetric positive-semidefinite (PSD) correlation matrix factored via Jacobi eigendecomposition (L · L^T = R), handling singular PSD cases such as ρ = ±1 safely.',
  'Gaussian copula mapping preserves exact Uniform[c − Δ, c + Δ] marginals while inducing target rank/linear correlation; truncated normal draws enforce |x − c| ≤ min(Δ, truncationSigma · σ) jointly.',
  'Manufacturing tolerance correlation, shared ambient temperature, per-element temperature offset ΔT_i, and temperature coefficients α_X are modeled as strictly distinct physical quantities.',
  'Operating-region compliance evaluates the deterministic frequency–temperature grid and is reported separately from statistical manufacturing yield across sampled designs.',
];

export const ENVIRONMENTAL_LIMITATIONS: readonly string[] = [
  'Default temperature coefficients are 0 ppm/°C. Any optional educational example coefficients are generic illustrations ONLY and must NOT be interpreted as manufacturer datasheet specifications.',
  'Invalid, non-positive, singular, or out-of-domain temperature-evaluated parameters are never clamped silently; affected operating points are marked invalid and excluded from valid-point aggregation and interpolation.',
  'No interpolation is performed across invalid grid points when plotting heatmaps or computing worst-case metrics.',
  'Estimated tolerance-aware environmental yield is conditional on the finite sample count, configured tolerances, correlations, distributions, and random seed.',
  'Passive thermal noise strictly respects noiseAccountingMode to avoid double-counting against equivalent IEEE noise parameters.',
];

// ── Temperature Helpers & Factories ──────────────────────────────────

export function celsiusToKelvin(tempC: number): number {
  return tempC + 273.15;
}

export function applyLinearTempCoeff(
  refValue: number,
  coeffPpmPerC: number,
  tempC: number,
  refTempC: number
): number {
  return refValue * (1 + coeffPpmPerC * 1e-6 * (tempC - refTempC));
}

export function createNeutralTempModelForElement(
  el: MatchingElement
): ElementTempModelConfig {
  switch (el.kind) {
    case 'series-l':
    case 'shunt-l':
      return {
        kind: 'inductor',
        inductanceTempCoeffPpmPerC: 0,
        esrTempCoeffPpmPerC: 0,
        qTempCoeffPpmPerC: 0,
        temperatureOffsetC: 0,
      };
    case 'series-c':
    case 'shunt-c':
      return {
        kind: 'capacitor',
        capacitanceTempCoeffPpmPerC: 0,
        esrTempCoeffPpmPerC: 0,
        qTempCoeffPpmPerC: 0,
        temperatureOffsetC: 0,
      };
    case 'series-r':
    case 'shunt-r':
      return {
        kind: 'resistor',
        resistanceTempCoeffPpmPerC: 0,
        temperatureOffsetC: 0,
      };
    case 'tx-line':
    case 'open-stub-shunt':
    case 'short-stub-shunt':
    case 'open-stub-series':
    case 'short-stub-series':
      return {
        kind: 'transmission-line',
        attenuationTempCoeffPpmPerC: 0,
        electricalLengthTempCoeffPpmPerC: 0,
        temperatureOffsetC: 0,
      };
  }
}

/**
 * Generic educational example temperature coefficients ONLY (NOT manufacturer
 * datasheet specs). Useful for demonstrating thermal detuning behavior.
 */
export function createEducationalTempModelsForCandidate(
  candidate: MatchingNetworkCandidate
): ElementTempModelMap {
  const map: Record<string, ElementTempModelConfig> = {};
  for (const el of candidate.elements) {
    switch (el.kind) {
      case 'series-l':
      case 'shunt-l':
        map[el.id] = {
          kind: 'inductor',
          inductanceTempCoeffPpmPerC: 150,
          esrTempCoeffPpmPerC: 3900,
          qTempCoeffPpmPerC: -1500,
          temperatureOffsetC: 0,
        };
        break;
      case 'series-c':
      case 'shunt-c':
        map[el.id] = {
          kind: 'capacitor',
          capacitanceTempCoeffPpmPerC: -120,
          esrTempCoeffPpmPerC: 1500,
          qTempCoeffPpmPerC: -800,
          temperatureOffsetC: 0,
        };
        break;
      case 'series-r':
      case 'shunt-r':
        map[el.id] = {
          kind: 'resistor',
          resistanceTempCoeffPpmPerC: 200,
          temperatureOffsetC: 0,
        };
        break;
      case 'tx-line':
      case 'open-stub-shunt':
      case 'short-stub-shunt':
      case 'open-stub-series':
      case 'short-stub-series':
        map[el.id] = {
          kind: 'transmission-line',
          attenuationTempCoeffPpmPerC: 1800,
          electricalLengthTempCoeffPpmPerC: 60,
          temperatureOffsetC: 0,
        };
        break;
    }
  }
  return map;
}

export function createDefaultEnvironmentalConfig(
  candidate: MatchingNetworkCandidate,
  sweepConfig?: Partial<MatchingSweepConfig>
): EnvironmentalRobustnessConfig {
  const f0 = candidate.centerFrequencyHz;
  const startHz = sweepConfig?.startHz ?? Math.max(1, f0 * 0.8);
  const stopHz = sweepConfig?.stopHz ?? f0 * 1.2;
  const targetRl = sweepConfig?.targetReturnLossDb ?? 15;
  const tempModels: Record<string, ElementTempModelConfig> = {};
  for (const el of candidate.elements) {
    tempModels[el.id] = createNeutralTempModelForElement(el);
  }
  const criteria: EnvironmentalComplianceCriterion[] = [
    {
      id: 'env-rl',
      label: 'Return Loss',
      metric: 'returnLossDb',
      operator: 'gte',
      threshold: Math.max(1, targetRl),
      unit: 'dB',
      enabled: true,
    },
    {
      id: 'env-il',
      label: 'Insertion Loss',
      metric: 'insertionLossDb',
      operator: 'lte',
      threshold: 2.0,
      unit: 'dB',
      enabled: false,
    },
    {
      id: 'env-gt',
      label: 'Transducer Gain G_T',
      metric: 'transducerGainDb',
      operator: 'gte',
      threshold: -1.5,
      unit: 'dB',
      enabled: false,
    },
    {
      id: 'env-nf',
      label: 'Passive Thermal NF',
      metric: 'noiseFigureDb',
      operator: 'lte',
      threshold: 2.0,
      unit: 'dB',
      enabled: false,
    },
  ];
  return {
    grid: {
      freqStartHz: startHz,
      freqStopHz: stopHz,
      freqPoints: DEFAULT_ENV_FREQ_POINTS,
      freqSpacing: sweepConfig?.spacing ?? 'linear',
      refFrequencyHz: f0,
      tempStartC: -40,
      tempStopC: 85,
      tempPoints: DEFAULT_ENV_TEMP_POINTS,
      refTempC: 25,
    },
    tempModels,
    usingEducationalExampleCoeffs: false,
    targetReturnLossDb: targetRl,
    criteria,
    complianceMode: 'all-valid-points',
    complianceFractionThresholdPct: 95,
    correlationGroups: [],
    includeToleranceMonteCarlo: false,
    monteCarloSampleCount: DEFAULT_ENV_MC_SAMPLES,
    seed: 42,
    minBandwidthHz: null,
  };
}

export function describeTempModel(m: ElementTempModelConfig): string {
  switch (m.kind) {
    case 'inductor':
      return `α_L=${m.inductanceTempCoeffPpmPerC} ppm/°C, α_Rs=${m.esrTempCoeffPpmPerC} ppm/°C${m.qTempCoeffPpmPerC !== undefined ? `, α_Q=${m.qTempCoeffPpmPerC} ppm/°C` : ''}`;
    case 'capacitor':
      return `α_C=${m.capacitanceTempCoeffPpmPerC} ppm/°C, α_ESR=${m.esrTempCoeffPpmPerC} ppm/°C${m.qTempCoeffPpmPerC !== undefined ? `, α_Q=${m.qTempCoeffPpmPerC} ppm/°C` : ''}`;
    case 'resistor':
      return `α_R=${m.resistanceTempCoeffPpmPerC} ppm/°C`;
    case 'transmission-line':
      return `α_attn=${m.attenuationTempCoeffPpmPerC} ppm/°C${m.electricalLengthTempCoeffPpmPerC !== undefined ? `, α_len=${m.electricalLengthTempCoeffPpmPerC} ppm/°C` : ''}`;
  }
}

// ── Deterministic Frequency–Temperature Grid Construction ────────────

export function buildFrequencyTemperatureGrid(
  grid: FrequencyTemperatureGridConfig
): {
  ok: boolean;
  errors: string[];
  frequenciesHz: number[];
  temperaturesC: number[];
} {
  const errors: string[] = [];
  if (!Number.isFinite(grid.freqStartHz) || !Number.isFinite(grid.freqStopHz) || grid.freqStartHz <= 0 || grid.freqStopHz <= 0) {
    errors.push('Grid start and stop frequencies must be finite and strictly > 0 Hz.');
  }
  if (grid.freqStopHz < grid.freqStartHz) {
    errors.push('Grid stop frequency must be ≥ start frequency.');
  }
  if (!Number.isInteger(grid.freqPoints) || grid.freqPoints < MIN_ENV_FREQ_POINTS || grid.freqPoints > MAX_ENV_FREQ_POINTS) {
    errors.push(`Frequency point count must be an integer between ${MIN_ENV_FREQ_POINTS} and ${MAX_ENV_FREQ_POINTS}.`);
  }
  if (grid.freqPoints >= 2 && grid.freqStopHz <= grid.freqStartHz) {
    errors.push('Multi-point frequency sweep requires freqStopHz > freqStartHz.');
  }
  if (!Number.isFinite(grid.refFrequencyHz) || grid.refFrequencyHz <= 0) {
    errors.push('Reference frequency must be finite and strictly > 0 Hz.');
  }

  if (!Number.isFinite(grid.tempStartC) || !Number.isFinite(grid.tempStopC)) {
    errors.push('Grid start and stop temperatures must be finite (°C).');
  }
  if (celsiusToKelvin(grid.tempStartC) <= 0 || celsiusToKelvin(grid.tempStopC) <= 0) {
    errors.push('Temperatures must be strictly above absolute zero (−273.15 °C).');
  }
  if (grid.tempStopC < grid.tempStartC) {
    errors.push('Grid stop temperature must be ≥ start temperature.');
  }
  if (!Number.isInteger(grid.tempPoints) || grid.tempPoints < MIN_ENV_TEMP_POINTS || grid.tempPoints > MAX_ENV_TEMP_POINTS) {
    errors.push(`Temperature point count must be an integer between ${MIN_ENV_TEMP_POINTS} and ${MAX_ENV_TEMP_POINTS}.`);
  }
  if (grid.tempPoints >= 2 && grid.tempStopC <= grid.tempStartC) {
    errors.push('Multi-point temperature sweep requires tempStopC > tempStartC.');
  }
  if (!Number.isFinite(grid.refTempC) || celsiusToKelvin(grid.refTempC) <= 0) {
    errors.push('Reference temperature must be finite and strictly above absolute zero (−273.15 °C).');
  }
  if (errors.length === 0 && grid.freqPoints * grid.tempPoints > MAX_ENV_GRID_CELLS) {
    errors.push(
      `Grid size (${grid.freqPoints} × ${grid.tempPoints} = ${grid.freqPoints * grid.tempPoints}) exceeds safety limit of ${MAX_ENV_GRID_CELLS} points.`
    );
  }

  if (errors.length > 0) {
    return { ok: false, errors, frequenciesHz: [], temperaturesC: [] };
  }

  let frequenciesHz: number[];
  if (grid.freqPoints === 1) {
    frequenciesHz = [grid.freqStartHz];
  } else {
    const fRes = generateFrequencyGrid({
      startHz: grid.freqStartHz,
      stopHz: grid.freqStopHz,
      points: grid.freqPoints,
      spacing: grid.freqSpacing,
    });
    if (!fRes.ok || !fRes.value) {
      return {
        ok: false,
        errors: [fRes.error ?? 'Unable to generate frequency grid.'],
        frequenciesHz: [],
        temperaturesC: [],
      };
    }
    frequenciesHz = fRes.value;
  }

  const temperaturesC: number[] = [];
  if (grid.tempPoints === 1) {
    temperaturesC.push(grid.tempStartC);
  } else {
    const step = (grid.tempStopC - grid.tempStartC) / (grid.tempPoints - 1);
    for (let i = 0; i < grid.tempPoints; i += 1) {
      temperaturesC.push(i === grid.tempPoints - 1 ? grid.tempStopC : grid.tempStartC + i * step);
    }
  }

  return { ok: true, errors: [], frequenciesHz, temperaturesC };
}

// ── Symmetric Jacobi Eigendecomposition & PSD Correlation Validation ─

/**
 * Exact symmetric Jacobi eigendecomposition A = V · diag(λ) · V^T for small
 * correlation matrices (n ≤ 32). Handles singular PSD matrices (e.g., ρ = ±1)
 * accurately without unpivoted Cholesky failure.
 */
function jacobiSymmetricEigen(matrix: readonly (readonly number[])[]): {
  eigenvalues: number[];
  eigenvectors: number[][];
} {
  const n = matrix.length;
  const a: number[][] = matrix.map((row) => [...row]);
  const v: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))
  );

  const maxSweeps = Math.max(50, n * n * 15);
  for (let sweep = 0; sweep < maxSweeps; sweep += 1) {
    let maxOff = 0;
    let p = 0;
    let q = 1;
    for (let i = 0; i < n; i += 1) {
      for (let j = i + 1; j < n; j += 1) {
        const val = Math.abs(a[i][j]);
        if (val > maxOff) {
          maxOff = val;
          p = i;
          q = j;
        }
      }
    }
    if (maxOff <= 1e-13) break;

    const app = a[p][p];
    const aqq = a[q][q];
    const apq = a[p][q];
    const tau = (aqq - app) / (2 * apq);
    const t = tau >= 0 ? 1 / (tau + Math.sqrt(1 + tau * tau)) : -1 / (-tau + Math.sqrt(1 + tau * tau));
    const c = 1 / Math.sqrt(1 + t * t);
    const s = t * c;

    a[p][p] = app - t * apq;
    a[q][q] = aqq + t * apq;
    a[p][q] = 0;
    a[q][p] = 0;

    for (let k = 0; k < n; k += 1) {
      if (k !== p && k !== q) {
        const akp = a[k][p];
        const akq = a[k][q];
        a[k][p] = c * akp - s * akq;
        a[p][k] = a[k][p];
        a[k][q] = s * akp + c * akq;
        a[q][k] = a[k][q];
      }
    }

    for (let k = 0; k < n; k += 1) {
      const vkp = v[k][p];
      const vkq = v[k][q];
      v[k][p] = c * vkp - s * vkq;
      v[k][q] = s * vkp + c * vkq;
    }
  }

  return {
    eigenvalues: Array.from({ length: n }, (_, i) => a[i][i]),
    eigenvectors: v,
  };
}

/**
 * Validates a correlation matrix for dimensions, finiteness, symmetry, unit
 * diagonal, bounds [−1, 1], and positive semidefiniteness (PSD).
 * Returns square-root factor L such that L · L^T = R when valid.
 */
export function validateAndFactorCorrelationMatrix(
  matrix: readonly (readonly number[])[]
): CorrelationValidationResult {
  const n = matrix.length;
  const errors: string[] = [];
  const warnings: string[] = [];

  if (n === 0) {
    return {
      ok: true,
      errors: [],
      warnings: [],
      minEigenvalue: null,
      isSingularPsd: false,
      sqrtFactor: [],
    };
  }

  for (let i = 0; i < n; i += 1) {
    if (!Array.isArray(matrix[i]) || matrix[i].length !== n) {
      errors.push(`Correlation matrix must be square (${n}×${n}). Row ${i} has length ${matrix[i]?.length ?? 0}.`);
      return { ok: false, errors, warnings, minEigenvalue: null, isSingularPsd: false, sqrtFactor: null };
    }
  }

  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      const val = matrix[i][j];
      if (!Number.isFinite(val)) {
        errors.push(`Correlation entry R[${i}][${j}] must be finite.`);
      } else if (val < -1 - CORRELATION_TOL || val > 1 + CORRELATION_TOL) {
        errors.push(`Correlation entry R[${i}][${j}] = ${val} is outside [−1, 1].`);
      }
      if (i === j && Math.abs(val - 1) > CORRELATION_TOL) {
        errors.push(`Correlation matrix diagonal R[${i}][${i}] must equal 1 (got ${val}).`);
      }
      if (j > i && Math.abs(val - matrix[j][i]) > CORRELATION_TOL) {
        errors.push(`Correlation matrix is not symmetric: R[${i}][${j}] = ${val} ≠ R[${j}][${i}] = ${matrix[j][i]}.`);
      }
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors, warnings, minEigenvalue: null, isSingularPsd: false, sqrtFactor: null };
  }

  const { eigenvalues, eigenvectors } = jacobiSymmetricEigen(matrix);
  const minEig = Math.min(...eigenvalues);
  if (minEig < -PSD_EIGENVALUE_TOL) {
    errors.push(
      `Correlation matrix is NOT positive semidefinite (min eigenvalue λ_min = ${minEig.toExponential(3)} < −${PSD_EIGENVALUE_TOL}).`
    );
    return { ok: false, errors, warnings, minEigenvalue: minEig, isSingularPsd: false, sqrtFactor: null };
  }

  const isSingularPsd = eigenvalues.some((ev) => ev <= PSD_EIGENVALUE_TOL);
  if (isSingularPsd) {
    warnings.push(
      `Correlation matrix is positive semidefinite but singular (λ_min = ${minEig.toExponential(2)}); factored safely via spectral square root L = V·diag(√λ).`
    );
  }

  const sqrtFactor: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  for (let i = 0; i < n; i += 1) {
    for (let k = 0; k < n; k += 1) {
      const s = eigenvalues[k] > 0 ? Math.sqrt(eigenvalues[k]) : 0;
      sqrtFactor[i][k] = eigenvectors[i][k] * s;
    }
  }

  return {
    ok: true,
    errors: [],
    warnings,
    minEigenvalue: minEig,
    isSingularPsd,
    sqrtFactor,
  };
}

/**
 * Builds and validates the combined n×n correlation matrix across active
 * tolerance entries from configured CorrelationGroups.
 */
export function buildCombinedCorrelationMatrix(
  entries: readonly ComponentToleranceEntry[],
  groups: readonly CorrelationGroup[]
): CorrelationValidationResult & { matrix: number[][] } {
  const n = entries.length;
  const matrix: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))
  );
  const indexById = new Map<string, number>();
  entries.forEach((e, idx) => indexById.set(e.id, idx));

  const seenPair = new Set<string>();
  const overlapErrors: string[] = [];

  for (const g of groups) {
    const indices = g.memberEntryIds
      .map((id) => indexById.get(id))
      .filter((idx): idx is number => idx !== undefined);
    const uniqueIdx = [...new Set(indices)];
    if (uniqueIdx.length < 2) continue;

    if (g.explicitMatrix) {
      if (g.explicitMatrix.length !== g.memberEntryIds.length) {
        overlapErrors.push(
          `Correlation group "${g.name}" explicitMatrix dimension (${g.explicitMatrix.length}) does not match member count (${g.memberEntryIds.length}).`
        );
        continue;
      }
      const groupVal = validateAndFactorCorrelationMatrix(g.explicitMatrix);
      if (!groupVal.ok) {
        overlapErrors.push(...groupVal.errors.map((e) => `[Group "${g.name}"] ${e}`));
        continue;
      }
      for (let a = 0; a < g.memberEntryIds.length; a += 1) {
        const ia = indexById.get(g.memberEntryIds[a]);
        if (ia === undefined) continue;
        for (let b = a + 1; b < g.memberEntryIds.length; b += 1) {
          const ib = indexById.get(g.memberEntryIds[b]);
          if (ib === undefined || ia === ib) continue;
          const key = ia < ib ? `${ia}:${ib}` : `${ib}:${ia}`;
          if (seenPair.has(key)) {
            overlapErrors.push(`Entries overlap across multiple correlation groups ("${g.name}").`);
          }
          seenPair.add(key);
          const rho = g.explicitMatrix[a][b];
          matrix[ia][ib] = rho;
          matrix[ib][ia] = rho;
        }
      }
    } else {
      if (!Number.isFinite(g.correlationCoefficient) || g.correlationCoefficient < -1 || g.correlationCoefficient > 1) {
        overlapErrors.push(
          `Correlation group "${g.name}" coefficient ρ = ${g.correlationCoefficient} must be within [−1, 1].`
        );
        continue;
      }
      for (let a = 0; a < uniqueIdx.length; a += 1) {
        for (let b = a + 1; b < uniqueIdx.length; b += 1) {
          const ia = uniqueIdx[a];
          const ib = uniqueIdx[b];
          const key = ia < ib ? `${ia}:${ib}` : `${ib}:${ia}`;
          if (seenPair.has(key)) {
            overlapErrors.push(`Entries overlap across multiple correlation groups ("${g.name}").`);
          }
          seenPair.add(key);
          matrix[ia][ib] = g.correlationCoefficient;
          matrix[ib][ia] = g.correlationCoefficient;
        }
      }
    }
  }

  if (overlapErrors.length > 0) {
    return {
      ok: false,
      errors: overlapErrors,
      warnings: [],
      minEigenvalue: null,
      isSingularPsd: false,
      sqrtFactor: null,
      matrix,
    };
  }

  const factored = validateAndFactorCorrelationMatrix(matrix);
  return { ...factored, matrix };
}

/** Standard normal CDF Φ(x) using Abramowitz & Stegun 7.1.26 erf approximation (< 1.5e-7 error). */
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

/**
 * Generates a reproducible vector of correlated component values using the
 * spectral square-root factor L (L·L^T = R).
 * - Uniform entries use Gaussian copula u_i = Φ(y_i) preserving exact Uniform marginals.
 * - Normal-truncated entries scale y_i·σ_i and reject out-of-truncation vectors jointly.
 */
export function drawCorrelatedToleranceVector(
  entries: readonly ComponentToleranceEntry[],
  sqrtFactor: readonly (readonly number[])[],
  rng: () => number
): number[] {
  const n = entries.length;
  const z = new Array<number>(n);
  const y = new Array<number>(n);
  const out = new Array<number>(n);

  for (let attempt = 0; attempt < 64; attempt += 1) {
    for (let i = 0; i < n; i += 1) z[i] = drawStandardNormal(rng);
    let allValid = true;

    for (let i = 0; i < n; i += 1) {
      let acc = 0;
      const row = sqrtFactor[i];
      for (let k = 0; k < n; k += 1) acc += row[k] * z[k];
      y[i] = acc;

      const entry = entries[i];
      const halfTol = resolveHalfTolerance(entry.nominalValue, entry.tolerance);
      if (halfTol <= 0) {
        out[i] = entry.nominalValue;
      } else if (entry.distribution.type === 'uniform') {
        const u = standardNormalCdf(acc);
        out[i] = entry.nominalValue + (u * 2 - 1) * halfTol;
      } else {
        const sigma = halfTol / entry.distribution.sigmaDivisor;
        const maxDelta = Math.min(halfTol, entry.distribution.truncationSigma * sigma);
        const delta = acc * sigma;
        if (Math.abs(delta) > maxDelta) {
          allValid = false;
          break;
        }
        out[i] = entry.nominalValue + delta;
      }
    }

    if (allValid) return out;
  }

  // Deterministic clamp fallback if joint truncation missed 64 draws
  for (let i = 0; i < n; i += 1) {
    const entry = entries[i];
    const halfTol = resolveHalfTolerance(entry.nominalValue, entry.tolerance);
    if (halfTol <= 0) {
      out[i] = entry.nominalValue;
    } else if (entry.distribution.type === 'uniform') {
      const u = standardNormalCdf(y[i]);
      out[i] = entry.nominalValue + (u * 2 - 1) * halfTol;
    } else {
      const sigma = halfTol / entry.distribution.sigmaDivisor;
      const maxDelta = Math.min(halfTol, entry.distribution.truncationSigma * sigma);
      const clamped = Math.max(-maxDelta, Math.min(maxDelta, y[i] * sigma));
      out[i] = entry.nominalValue + clamped;
    }
  }
  return out;
}

// ── Temperature-Dependent Network Materializer ───────────────────────

function materializeNetworkAtTemperature(params: {
  baseElements: readonly MatchingElement[];
  baseModels: MatchingElementModelMap;
  tempModels: ElementTempModelMap;
  ambientTempC: number;
  refTempC: number;
  centerFrequencyHz: number;
}): {
  ok: boolean;
  error?: string;
  elementId?: string;
  elements: MatchingElement[];
  modelMap: Record<string, ComponentModelConfig>;
  effectiveTempK: number;
} {
  const clonedElements: MatchingElement[] = [];
  const clonedModels: Record<string, ComponentModelConfig> = {};

  for (const el of params.baseElements) {
    const baseModel = getEffectiveModelForElement(el, params.baseModels);
    const tm = params.tempModels[el.id];
    const localTempC = params.ambientTempC + (tm?.temperatureOffsetC ?? 0);
    const localTempK = celsiusToKelvin(localTempC);
    if (!Number.isFinite(localTempK) || localTempK <= 0) {
      return {
        ok: false,
        elementId: el.id,
        error: `${el.label} local temperature ${localTempC.toFixed(2)} °C is at or below absolute zero.`,
        elements: [],
        modelMap: {},
        effectiveTempK: NaN,
      };
    }

    let nextEl: MatchingElement = { ...el };
    let nextModel: ComponentModelConfig = { ...baseModel, temperatureK: localTempK };

    if (tm) {
      if (tm.kind === 'inductor' && nextEl.inductanceH !== undefined) {
        const lVal = applyLinearTempCoeff(nextEl.inductanceH, tm.inductanceTempCoeffPpmPerC, localTempC, params.refTempC);
        if (!Number.isFinite(lVal) || lVal <= 0) {
          return {
            ok: false,
            elementId: el.id,
            error: `${el.label} inductance L(${localTempC.toFixed(1)} °C) = ${lVal} H is nonphysical (must be > 0).`,
            elements: [],
            modelMap: {},
            effectiveTempK: localTempK,
          };
        }
        nextEl = { ...nextEl, inductanceH: lVal };
        if (nextModel.kind === 'inductor' && nextModel.mode === 'non-ideal') {
          if (nextModel.lossSpec === 'esr' && nextModel.esrOhm !== undefined) {
            const rs = applyLinearTempCoeff(nextModel.esrOhm, tm.esrTempCoeffPpmPerC, localTempC, params.refTempC);
            if (!Number.isFinite(rs) || rs < 0) {
              return {
                ok: false,
                elementId: el.id,
                error: `${el.label} ESR(${localTempC.toFixed(1)} °C) = ${rs} Ω is nonphysical (must be ≥ 0).`,
                elements: [],
                modelMap: {},
                effectiveTempK: localTempK,
              };
            }
            nextModel = { ...nextModel, esrOhm: rs };
          } else if (nextModel.lossSpec === 'q-at-freq' && nextModel.qualityFactor !== undefined && tm.qTempCoeffPpmPerC !== undefined) {
            const qVal = applyLinearTempCoeff(nextModel.qualityFactor, tm.qTempCoeffPpmPerC, localTempC, params.refTempC);
            if (!Number.isFinite(qVal) || qVal <= 0) {
              return {
                ok: false,
                elementId: el.id,
                error: `${el.label} Q(${localTempC.toFixed(1)} °C) = ${qVal} is nonphysical (must be > 0).`,
                elements: [],
                modelMap: {},
                effectiveTempK: localTempK,
              };
            }
            nextModel = { ...nextModel, qualityFactor: qVal };
          }
        }
      } else if (tm.kind === 'capacitor' && nextEl.capacitanceF !== undefined) {
        const cVal = applyLinearTempCoeff(nextEl.capacitanceF, tm.capacitanceTempCoeffPpmPerC, localTempC, params.refTempC);
        if (!Number.isFinite(cVal) || cVal <= 0) {
          return {
            ok: false,
            elementId: el.id,
            error: `${el.label} capacitance C(${localTempC.toFixed(1)} °C) = ${cVal} F is nonphysical (must be > 0).`,
            elements: [],
            modelMap: {},
            effectiveTempK: localTempK,
          };
        }
        nextEl = { ...nextEl, capacitanceF: cVal };
        if (nextModel.kind === 'capacitor' && nextModel.mode === 'non-ideal') {
          if (nextModel.lossSpec === 'esr' && nextModel.esrOhm !== undefined) {
            const esr = applyLinearTempCoeff(nextModel.esrOhm, tm.esrTempCoeffPpmPerC, localTempC, params.refTempC);
            if (!Number.isFinite(esr) || esr < 0) {
              return {
                ok: false,
                elementId: el.id,
                error: `${el.label} ESR(${localTempC.toFixed(1)} °C) = ${esr} Ω is nonphysical (must be ≥ 0).`,
                elements: [],
                modelMap: {},
                effectiveTempK: localTempK,
              };
            }
            nextModel = { ...nextModel, esrOhm: esr };
          } else if (nextModel.lossSpec === 'q-at-freq' && nextModel.qualityFactor !== undefined && tm.qTempCoeffPpmPerC !== undefined) {
            const qVal = applyLinearTempCoeff(nextModel.qualityFactor, tm.qTempCoeffPpmPerC, localTempC, params.refTempC);
            if (!Number.isFinite(qVal) || qVal <= 0) {
              return {
                ok: false,
                elementId: el.id,
                error: `${el.label} Q(${localTempC.toFixed(1)} °C) = ${qVal} is nonphysical (must be > 0).`,
                elements: [],
                modelMap: {},
                effectiveTempK: localTempK,
              };
            }
            nextModel = { ...nextModel, qualityFactor: qVal };
          }
        }
      } else if (tm.kind === 'resistor' && nextEl.resistanceOhm !== undefined) {
        const rVal = applyLinearTempCoeff(nextEl.resistanceOhm, tm.resistanceTempCoeffPpmPerC, localTempC, params.refTempC);
        if (!Number.isFinite(rVal) || rVal < 0) {
          return {
            ok: false,
            elementId: el.id,
            error: `${el.label} resistance R(${localTempC.toFixed(1)} °C) = ${rVal} Ω is nonphysical (must be ≥ 0).`,
            elements: [],
            modelMap: {},
            effectiveTempK: localTempK,
          };
        }
        nextEl = { ...nextEl, resistanceOhm: rVal };
      } else if (tm.kind === 'transmission-line') {
        const lenCoeff = tm.electricalLengthTempCoeffPpmPerC ?? 0;
        if (lenCoeff !== 0 && nextEl.lengthM !== undefined) {
          const nextLen = applyLinearTempCoeff(nextEl.lengthM, lenCoeff, localTempC, params.refTempC);
          if (!Number.isFinite(nextLen) || nextLen < 0) {
            return {
              ok: false,
              elementId: el.id,
              error: `${el.label} effective length(${localTempC.toFixed(1)} °C) = ${nextLen} m is nonphysical.`,
              elements: [],
              modelMap: {},
              effectiveTempK: localTempK,
            };
          }
          const nextDeg =
            nextEl.electricalLengthDeg !== undefined
              ? applyLinearTempCoeff(nextEl.electricalLengthDeg, lenCoeff, localTempC, params.refTempC)
              : undefined;
          nextEl = {
            ...nextEl,
            lengthM: nextLen,
            electricalLengthDeg: nextDeg,
            electricalLengthWavelengths: nextDeg !== undefined ? nextDeg / 360 : nextEl.electricalLengthWavelengths,
          };
        }
        if (nextModel.kind === 'transmission-line' && nextModel.mode === 'non-ideal') {
          if (nextModel.lossFrequencyModel === 'conductor-plus-dielectric') {
            const ac = applyLinearTempCoeff(
              nextModel.conductorAttenuationRefValue ?? 0,
              tm.attenuationTempCoeffPpmPerC,
              localTempC,
              params.refTempC
            );
            const ad = applyLinearTempCoeff(
              nextModel.dielectricAttenuationRefValue ?? 0,
              tm.attenuationTempCoeffPpmPerC,
              localTempC,
              params.refTempC
            );
            if (!Number.isFinite(ac) || ac < 0 || !Number.isFinite(ad) || ad < 0) {
              return {
                ok: false,
                elementId: el.id,
                error: `${el.label} attenuation(${localTempC.toFixed(1)} °C) is nonphysical (must be ≥ 0).`,
                elements: [],
                modelMap: {},
                effectiveTempK: localTempK,
              };
            }
            nextModel = {
              ...nextModel,
              conductorAttenuationRefValue: ac,
              dielectricAttenuationRefValue: ad,
            };
          } else {
            const alpha = applyLinearTempCoeff(
              nextModel.attenuationRefValue ?? 0,
              tm.attenuationTempCoeffPpmPerC,
              localTempC,
              params.refTempC
            );
            if (!Number.isFinite(alpha) || alpha < 0) {
              return {
                ok: false,
                elementId: el.id,
                error: `${el.label} attenuation(${localTempC.toFixed(1)} °C) = ${alpha} is nonphysical (must be ≥ 0).`,
                elements: [],
                modelMap: {},
                effectiveTempK: localTempK,
              };
            }
            nextModel = { ...nextModel, attenuationRefValue: alpha };
          }
        }
      }
    }

    clonedElements.push(nextEl);
    clonedModels[el.id] = nextModel;
  }

  return {
    ok: true,
    elements: clonedElements,
    modelMap: clonedModels,
    effectiveTempK: celsiusToKelvin(params.ambientTempC),
  };
}

// ── Element Temperature Traces ───────────────────────────────────────

function buildTemperatureTraces(
  candidate: MatchingNetworkCandidate,
  baseModels: MatchingElementModelMap,
  tempModels: ElementTempModelMap,
  temperaturesC: readonly number[],
  refTempC: number
): ElementTemperatureTrace[] {
  const traces: ElementTemperatureTrace[] = [];
  for (const el of candidate.elements) {
    const tm = tempModels[el.id];
    if (!tm) continue;
    const offset = tm.temperatureOffsetC ?? 0;

    if (tm.kind === 'inductor' && el.inductanceH !== undefined) {
      traces.push({
        elementId: el.id,
        elementLabel: el.label,
        parameterLabel: 'Inductance L',
        unit: 'H',
        coeffPpmPerC: tm.inductanceTempCoeffPpmPerC,
        referenceValue: el.inductanceH,
        points: temperaturesC.map((t) => {
          const val = applyLinearTempCoeff(el.inductanceH!, tm.inductanceTempCoeffPpmPerC, t + offset, refTempC);
          return Number.isFinite(val) && val > 0
            ? { temperatureC: t, value: val, valid: true }
            : { temperatureC: t, value: null, valid: false, reason: 'Nonphysical L ≤ 0' };
        }),
      });
    } else if (tm.kind === 'capacitor' && el.capacitanceF !== undefined) {
      traces.push({
        elementId: el.id,
        elementLabel: el.label,
        parameterLabel: 'Capacitance C',
        unit: 'F',
        coeffPpmPerC: tm.capacitanceTempCoeffPpmPerC,
        referenceValue: el.capacitanceF,
        points: temperaturesC.map((t) => {
          const val = applyLinearTempCoeff(el.capacitanceF!, tm.capacitanceTempCoeffPpmPerC, t + offset, refTempC);
          return Number.isFinite(val) && val > 0
            ? { temperatureC: t, value: val, valid: true }
            : { temperatureC: t, value: null, valid: false, reason: 'Nonphysical C ≤ 0' };
        }),
      });
    } else if (tm.kind === 'resistor' && el.resistanceOhm !== undefined) {
      traces.push({
        elementId: el.id,
        elementLabel: el.label,
        parameterLabel: 'Resistance R',
        unit: 'Ω',
        coeffPpmPerC: tm.resistanceTempCoeffPpmPerC,
        referenceValue: el.resistanceOhm,
        points: temperaturesC.map((t) => {
          const val = applyLinearTempCoeff(el.resistanceOhm!, tm.resistanceTempCoeffPpmPerC, t + offset, refTempC);
          return Number.isFinite(val) && val >= 0
            ? { temperatureC: t, value: val, valid: true }
            : { temperatureC: t, value: null, valid: false, reason: 'Nonphysical R < 0' };
        }),
      });
    } else if (tm.kind === 'transmission-line') {
      const m = getEffectiveModelForElement(el, baseModels);
      if (m.kind === 'transmission-line' && m.mode === 'non-ideal') {
        const refAlpha = m.attenuationRefValue ?? m.conductorAttenuationRefValue ?? 0;
        traces.push({
          elementId: el.id,
          elementLabel: el.label,
          parameterLabel: `Attenuation α`,
          unit: m.attenuationUnit,
          coeffPpmPerC: tm.attenuationTempCoeffPpmPerC,
          referenceValue: refAlpha,
          points: temperaturesC.map((t) => {
            const val = applyLinearTempCoeff(refAlpha, tm.attenuationTempCoeffPpmPerC, t + offset, refTempC);
            return Number.isFinite(val) && val >= 0
              ? { temperatureC: t, value: val, valid: true }
              : { temperatureC: t, value: null, valid: false, reason: 'Nonphysical α < 0' };
          }),
        });
      }
      if (el.electricalLengthDeg !== undefined) {
        const coeff = tm.electricalLengthTempCoeffPpmPerC ?? 0;
        traces.push({
          elementId: el.id,
          elementLabel: el.label,
          parameterLabel: 'Electrical Length θ',
          unit: 'deg',
          coeffPpmPerC: coeff,
          referenceValue: el.electricalLengthDeg,
          points: temperaturesC.map((t) => {
            const val = applyLinearTempCoeff(el.electricalLengthDeg!, coeff, t + offset, refTempC);
            return Number.isFinite(val) && val >= 0
              ? { temperatureC: t, value: val, valid: true }
              : { temperatureC: t, value: null, valid: false, reason: 'Nonphysical θ < 0' };
          }),
        });
      }
    }
  }
  return traces;
}

// ── Grid Evaluator (Reuses evaluateMatchingNetworkLossAware) ─────────

function evaluateGridSliceAtTemperature(params: {
  candidate: MatchingNetworkCandidate;
  baseElements: readonly MatchingElement[];
  baseModels: MatchingElementModelMap;
  config: EnvironmentalRobustnessConfig;
  frequenciesHz: readonly number[];
  ambientTempC: number;
  tempIndex: number;
  noiseAccountingMode: 'component-thermal' | 'equivalent-noise-parameters' | 'none';
}): EnvGridPointMetrics[] {
  const mat = materializeNetworkAtTemperature({
    baseElements: params.baseElements,
    baseModels: params.baseModels,
    tempModels: params.config.tempModels,
    ambientTempC: params.ambientTempC,
    refTempC: params.config.grid.refTempC,
    centerFrequencyHz: params.config.grid.refFrequencyHz,
  });

  const ambientTempK = celsiusToKelvin(params.ambientTempC);
  if (!mat.ok) {
    return params.frequenciesHz.map((fHz, fIdx) => ({
      freqIndex: fIdx,
      tempIndex: params.tempIndex,
      frequencyHz: fHz,
      temperatureC: params.ambientTempC,
      temperatureK: ambientTempK,
      valid: false,
      invalidReason: mat.error ?? 'Invalid temperature-dependent parameter.',
      returnLossDb: null,
      insertionLossDb: null,
      transducerGainDb: null,
      availableGainDb: null,
      operatingGainDb: null,
      noiseFigureDb: null,
      passesAllCriteria: null,
    }));
  }

  const trialCandidate: MatchingNetworkCandidate = {
    ...params.candidate,
    elements: mat.elements,
    centerFrequencyHz:
      params.frequenciesHz.length === 1
        ? params.frequenciesHz[0]
        : params.config.grid.refFrequencyHz,
  };

  const sweepCfg: MatchingSweepConfig =
    params.frequenciesHz.length === 1
      ? {
          startHz: Math.max(1, params.frequenciesHz[0] * 0.999),
          stopHz: params.frequenciesHz[0] * 1.001,
          points: 2,
          spacing: 'linear',
          centerFrequencyHz: params.frequenciesHz[0],
          targetReturnLossDb: params.config.targetReturnLossDb,
        }
      : {
          startHz: params.config.grid.freqStartHz,
          stopHz: params.config.grid.freqStopHz,
          points: params.config.grid.freqPoints,
          spacing: params.config.grid.freqSpacing,
          centerFrequencyHz: params.config.grid.refFrequencyHz,
          targetReturnLossDb: params.config.targetReturnLossDb,
        };

  const evalRes = evaluateMatchingNetworkLossAware({
    candidate: trialCandidate,
    sweepConfig: sweepCfg,
    modelMap: mat.modelMap,
    physicalTempK: ambientTempK,
    referenceTempK: STANDARD_NOISE_TEMP_K,
    noiseAccountingMode: params.noiseAccountingMode,
  });

  if (!evalRes.ok) {
    return params.frequenciesHz.map((fHz, fIdx) => ({
      freqIndex: fIdx,
      tempIndex: params.tempIndex,
      frequencyHz: fHz,
      temperatureC: params.ambientTempC,
      temperatureK: ambientTempK,
      valid: false,
      invalidReason: evalRes.error ?? 'Network evaluation failed.',
      returnLossDb: null,
      insertionLossDb: null,
      transducerGainDb: null,
      availableGainDb: null,
      operatingGainDb: null,
      noiseFigureDb: null,
      passesAllCriteria: null,
    }));
  }

  const enabledCriteria = params.config.criteria.filter((c) => c.enabled);

  return params.frequenciesHz.map((fHz, fIdx) => {
    const pt = params.frequenciesHz.length === 1 ? evalRes.centerPoint : evalRes.points[fIdx];
    if (!pt || !pt.valid || !pt.sParams) {
      return {
        freqIndex: fIdx,
        tempIndex: params.tempIndex,
        frequencyHz: fHz,
        temperatureC: params.ambientTempC,
        temperatureK: ambientTempK,
        valid: false,
        invalidReason: pt?.warnings?.[0] ?? 'Singular or invalid network evaluation.',
        returnLossDb: null,
        insertionLossDb: null,
        transducerGainDb: null,
        availableGainDb: null,
        operatingGainDb: null,
        noiseFigureDb: null,
        passesAllCriteria: null,
      };
    }

    const row: EnvGridPointMetrics = {
      freqIndex: fIdx,
      tempIndex: params.tempIndex,
      frequencyHz: fHz,
      temperatureC: params.ambientTempC,
      temperatureK: ambientTempK,
      valid: true,
      returnLossDb: pt.returnLossDb,
      insertionLossDb: pt.insertionLossDb,
      transducerGainDb: pt.transducerGainDb,
      availableGainDb: pt.availableGainDb,
      operatingGainDb: pt.operatingGainDb,
      noiseFigureDb: pt.thermalNoise?.valid ? pt.thermalNoise.noiseFigureDb : null,
      passesAllCriteria: null,
    };

    if (enabledCriteria.length === 0) {
      return { ...row, passesAllCriteria: true };
    }
    let passAll = true;
    for (const crit of enabledCriteria) {
      const val = row[crit.metric];
      if (val === null || Number.isNaN(val)) {
        passAll = false;
        break;
      }
      if (crit.operator === 'gte' ? val < crit.threshold : val > crit.threshold) {
        passAll = false;
        break;
      }
    }
    return { ...row, passesAllCriteria: passAll };
  });
}

// ── Compliance & Worst-Point Helpers ─────────────────────────────────

function computeCompliance(
  gridPoints: readonly EnvGridPointMetrics[],
  config: EnvironmentalRobustnessConfig
): OperatingRegionComplianceResult {
  const enabled = config.criteria.filter((c) => c.enabled);
  const totalGridPoints = gridPoints.length;
  let validGridPoints = 0;
  let invalidGridPoints = 0;
  let passingGridPoints = 0;
  let failingGridPoints = 0;

  const perCritCounts = enabled.map(() => ({
    evaluatedCount: 0,
    passCount: 0,
    failCount: 0,
    unavailableCount: 0,
  }));

  for (const pt of gridPoints) {
    if (!pt.valid) {
      invalidGridPoints += 1;
      continue;
    }
    validGridPoints += 1;
    if (pt.passesAllCriteria) passingGridPoints += 1;
    else failingGridPoints += 1;

    for (let i = 0; i < enabled.length; i += 1) {
      const crit = enabled[i];
      const v = pt[crit.metric];
      if (v === null || Number.isNaN(v)) {
        perCritCounts[i].unavailableCount += 1;
      } else {
        perCritCounts[i].evaluatedCount += 1;
        const pass = crit.operator === 'gte' ? v >= crit.threshold : v <= crit.threshold;
        if (pass) perCritCounts[i].passCount += 1;
        else perCritCounts[i].failCount += 1;
      }
    }
  }

  const completeRegionEvaluated = invalidGridPoints === 0 && totalGridPoints > 0;
  const passingFractionPct =
    validGridPoints > 0 ? (passingGridPoints / validGridPoints) * 100 : null;

  let regionCompliant: boolean | null = null;
  if (validGridPoints > 0) {
    if (config.complianceMode === 'all-valid-points') {
      regionCompliant = completeRegionEvaluated && failingGridPoints === 0;
    } else {
      regionCompliant =
        passingFractionPct !== null &&
        passingFractionPct >= config.complianceFractionThresholdPct;
    }
  }

  return {
    mode: config.complianceMode,
    fractionThresholdPct: config.complianceFractionThresholdPct,
    totalGridPoints,
    validGridPoints,
    invalidGridPoints,
    passingGridPoints,
    failingGridPoints,
    passingFractionPct,
    completeRegionEvaluated,
    regionCompliant,
    perCriterion: enabled.map((crit, idx) => {
      const cnt = perCritCounts[idx];
      return {
        criterionId: crit.id,
        label: crit.label,
        metric: crit.metric,
        operator: crit.operator,
        threshold: crit.threshold,
        evaluatedCount: cnt.evaluatedCount,
        passCount: cnt.passCount,
        failCount: cnt.failCount,
        unavailableCount: cnt.unavailableCount,
        passRatePct: cnt.evaluatedCount > 0 ? (cnt.passCount / cnt.evaluatedCount) * 100 : null,
      };
    }),
    note:
      config.complianceMode === 'all-valid-points'
        ? 'Requires every grid point to be valid and satisfy all enabled criteria (distinct from statistical manufacturing yield).'
        : `Requires ≥ ${config.complianceFractionThresholdPct}% of valid grid points to satisfy all enabled criteria (invalid points excluded and flagged separately).`,
  };
}

function findWorstOperatingPoints(
  gridPoints: readonly EnvGridPointMetrics[],
  refMetrics: {
    returnLossDb: number | null;
    insertionLossDb: number | null;
    transducerGainDb: number | null;
    noiseFigureDb: number | null;
  }
): WorstOperatingPointSummary[] {
  const specs: ReadonlyArray<{
    metric: WorstOperatingPointSummary['metric'];
    label: string;
    dir: 'min' | 'max';
  }> = [
    { metric: 'returnLossDb', label: 'Return Loss (lowest / worst)', dir: 'min' },
    { metric: 'insertionLossDb', label: 'Insertion Loss (highest / worst)', dir: 'max' },
    { metric: 'transducerGainDb', label: 'Transducer Gain G_T (lowest / worst)', dir: 'min' },
    { metric: 'noiseFigureDb', label: 'Passive Thermal NF (highest / worst)', dir: 'max' },
  ];

  return specs.map((spec) => {
    let bestVal: number | null = null;
    let bestF: number | null = null;
    let bestT: number | null = null;

    for (const pt of gridPoints) {
      if (!pt.valid) continue;
      const v = pt[spec.metric];
      if (v === null || !Number.isFinite(v)) continue;
      const isWorse =
        bestVal === null ||
        (spec.dir === 'min' ? v < bestVal : v > bestVal);
      if (isWorse) {
        bestVal = v;
        bestF = pt.frequencyHz;
        bestT = pt.temperatureC;
      }
    }

    const nomVal = refMetrics[spec.metric];
    return {
      metric: spec.metric,
      label: spec.label,
      unit: 'dB',
      worstDirection: spec.dir,
      value: bestVal,
      frequencyHz: bestF,
      temperatureC: bestT,
      nominalAtRefValue: nomVal !== null && Number.isFinite(nomVal) ? nomVal : null,
    };
  });
}

// ── Main Orchestrator ────────────────────────────────────────────────

export function validateEnvironmentalConfig(
  config: EnvironmentalRobustnessConfig,
  toleranceConfig?: ToleranceAnalysisConfig | null,
  candidate?: MatchingNetworkCandidate | null
): { ok: boolean; errors: string[]; warnings: string[]; frequenciesHz: number[]; temperaturesC: number[] } {
  const gridRes = buildFrequencyTemperatureGrid(config.grid);
  const errors = [...gridRes.errors];
  const warnings: string[] = [];

  if (!Number.isFinite(config.targetReturnLossDb) || config.targetReturnLossDb <= 0) {
    errors.push('Target return loss must be finite and > 0 dB.');
  }
  if (
    !Number.isFinite(config.complianceFractionThresholdPct) ||
    config.complianceFractionThresholdPct < 0 ||
    config.complianceFractionThresholdPct > 100
  ) {
    errors.push('Compliance fraction threshold must be within [0%, 100%].');
  }
  if (!Number.isFinite(config.seed)) {
    errors.push('Random seed must be finite.');
  }

  for (const [elId, tm] of Object.entries(config.tempModels)) {
    const offset = tm.temperatureOffsetC ?? 0;
    if (!Number.isFinite(offset)) {
      errors.push(`Temperature offset for "${elId}" must be finite.`);
    }
    if (tm.kind === 'inductor') {
      if (!Number.isFinite(tm.inductanceTempCoeffPpmPerC) || !Number.isFinite(tm.esrTempCoeffPpmPerC)) {
        errors.push(`Inductor "${elId}" temperature coefficients must be finite.`);
      }
    } else if (tm.kind === 'capacitor') {
      if (!Number.isFinite(tm.capacitanceTempCoeffPpmPerC) || !Number.isFinite(tm.esrTempCoeffPpmPerC)) {
        errors.push(`Capacitor "${elId}" temperature coefficients must be finite.`);
      }
    } else if (tm.kind === 'resistor') {
      if (!Number.isFinite(tm.resistanceTempCoeffPpmPerC)) {
        errors.push(`Resistor "${elId}" temperature coefficient must be finite.`);
      }
    } else if (tm.kind === 'transmission-line') {
      if (!Number.isFinite(tm.attenuationTempCoeffPpmPerC)) {
        errors.push(`Transmission line "${elId}" attenuation temperature coefficient must be finite.`);
      }
    }
  }

  if (config.includeToleranceMonteCarlo) {
    if (
      !Number.isInteger(config.monteCarloSampleCount) ||
      config.monteCarloSampleCount < 1 ||
      config.monteCarloSampleCount > MAX_ENV_MC_SAMPLES
    ) {
      errors.push(`Environmental Monte Carlo sample count must be an integer in [1, ${MAX_ENV_MC_SAMPLES}].`);
    }
    const gridCells = config.grid.freqPoints * config.grid.tempPoints;
    if (config.monteCarloSampleCount * gridCells > MAX_ENV_MC_EVAL_BUDGET) {
      errors.push(
        `Combined evaluation budget (${config.monteCarloSampleCount} samples × ${gridCells} grid pts = ${config.monteCarloSampleCount * gridCells}) exceeds safety limit of ${MAX_ENV_MC_EVAL_BUDGET}. Reduce samples or grid resolution.`
      );
    }
    if (!toleranceConfig) {
      errors.push('Tolerance configuration is required when tolerance-aware Monte Carlo is enabled.');
    } else {
      const tolVal = validateToleranceConfig(toleranceConfig, candidate);
      if (!tolVal.ok) errors.push(...tolVal.errors);
      warnings.push(...tolVal.warnings);

      const activeTolEntries = toleranceConfig.entries.filter((e) => e.enabled);
      if (config.correlationGroups.length > 0 && activeTolEntries.length > 0) {
        const corr = buildCombinedCorrelationMatrix(activeTolEntries, config.correlationGroups);
        if (!corr.ok) errors.push(...corr.errors);
        warnings.push(...corr.warnings);
      }
    }
  } else if (config.correlationGroups.length > 0 && toleranceConfig) {
    // Still validate correlation groups eagerly so invalid matrices fail loudly
    const activeTolEntries = toleranceConfig.entries.filter((e) => e.enabled);
    if (activeTolEntries.length > 0) {
      const corr = buildCombinedCorrelationMatrix(activeTolEntries, config.correlationGroups);
      if (!corr.ok) errors.push(...corr.errors);
      warnings.push(...corr.warnings);
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    frequenciesHz: gridRes.frequenciesHz,
    temperaturesC: gridRes.temperaturesC,
  };
}

function applySampleToBaseElements(
  baseElements: readonly MatchingElement[],
  entries: readonly ComponentToleranceEntry[],
  sampledValues: readonly number[],
  refFreqHz: number
): { ok: true; elements: MatchingElement[] } | { ok: false; reason: string } {
  const cloned = baseElements.map((e) => ({ ...e }));
  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    const v = sampledValues[i];
    if (entry.target.kind !== 'element') continue;
    const mustPos =
      entry.target.field === 'inductanceH' ||
      entry.target.field === 'capacitanceF' ||
      entry.target.field === 'characteristicImpedanceOhm';
    if (!Number.isFinite(v) || (mustPos ? v <= 0 : v < 0)) {
      return {
        ok: false,
        reason: `Sampled ${entry.elementLabel}.${entry.target.field} = ${String(v)} is out of physical domain.`,
      };
    }
    const idx = cloned.findIndex((e) => e.id === entry.elementId);
    if (idx === -1) continue;
    if (entry.target.field === 'electricalLengthDeg') {
      const vf = cloned[idx].velocityFactor ?? 1;
      cloned[idx] = {
        ...cloned[idx],
        electricalLengthDeg: v,
        electricalLengthWavelengths: v / 360,
        lengthM: (v / 360) * ((SPEED_OF_LIGHT_M_PER_S * vf) / refFreqHz),
      };
    } else {
      cloned[idx] = { ...cloned[idx], [entry.target.field]: v };
    }
  }
  return { ok: true, elements: cloned };
}

function buildEmptyResult(
  config: EnvironmentalRobustnessConfig,
  errors: string[],
  warnings: string[],
  noiseAccountingMode: 'component-thermal' | 'equivalent-noise-parameters' | 'none'
): EnvironmentalRobustnessResult {
  const stats = {} as Record<ToleranceMetricKey, MetricStatistics>;
  for (const m of TOLERANCE_METRIC_KEYS) {
    stats[m] = computeMetricStatistics({
      metric: m,
      rawValues: [],
      totalSamples: 0,
      invalidSampleCount: 0,
      nominalValue: null,
    });
  }
  const compliance: OperatingRegionComplianceResult = {
    mode: config.complianceMode,
    fractionThresholdPct: config.complianceFractionThresholdPct,
    totalGridPoints: 0,
    validGridPoints: 0,
    invalidGridPoints: 0,
    passingGridPoints: 0,
    failingGridPoints: 0,
    passingFractionPct: null,
    completeRegionEvaluated: false,
    regionCompliant: null,
    perCriterion: [],
    note: 'Unavailable due to invalid configuration.',
  };
  return {
    ok: false,
    errors,
    warnings,
    config,
    frequenciesHz: [],
    temperaturesC: [],
    noiseAccountingMode,
    gridPoints: [],
    validGridPointCount: 0,
    invalidGridPointCount: 0,
    statistics: stats,
    worstPoints: [],
    temperatureTraces: [],
    compliance,
    monteCarloYield: null,
    invalidDiagnostics: [],
    invalidReasonCounts: {},
    assumptions: ENVIRONMENTAL_ASSUMPTIONS,
    limitations: ENVIRONMENTAL_LIMITATIONS,
    reportSummary: {
      grid: config.grid,
      usingEducationalExampleCoeffs: Boolean(config.usingEducationalExampleCoeffs),
      noiseAccountingMode,
      tempModelEntries: [],
      correlationGroups: [],
      statistics: Object.values(stats),
      worstPoints: [],
      compliance,
      monteCarloYield: null,
      invalidDiagnosticsSample: [],
      invalidReasonCounts: {},
      assumptions: ENVIRONMENTAL_ASSUMPTIONS,
      limitations: ENVIRONMENTAL_LIMITATIONS,
    },
  };
}

/**
 * Executes deterministic RF Frequency–Temperature Robustness Analysis and
 * optional correlated tolerance-aware environmental yield analysis.
 */
export function runEnvironmentalRobustnessAnalysis(params: {
  candidate: MatchingNetworkCandidate;
  modelMap?: MatchingElementModelMap | null;
  config: EnvironmentalRobustnessConfig;
  toleranceConfig?: ToleranceAnalysisConfig | null;
  noiseAccountingMode?: 'component-thermal' | 'equivalent-noise-parameters' | 'none';
}): EnvironmentalRobustnessResult {
  const { candidate, config, toleranceConfig = null } = params;
  const baseModels: MatchingElementModelMap = params.modelMap ?? {};
  const noiseAccountingMode = params.noiseAccountingMode ?? 'component-thermal';

  const val = validateEnvironmentalConfig(config, toleranceConfig, candidate);
  if (!val.ok) {
    return buildEmptyResult(config, val.errors, val.warnings, noiseAccountingMode);
  }

  const warnings = [...val.warnings];
  if (noiseAccountingMode === 'equivalent-noise-parameters') {
    warnings.push(
      'Passive thermal noise suppressed to prevent double-counting with IEEE equivalent noise parameters.'
    );
  }
  if (config.usingEducationalExampleCoeffs) {
    warnings.push(
      'Using generic educational example temperature coefficients (NOT manufacturer datasheet specifications).'
    );
  }

  const { frequenciesHz, temperaturesC } = val;
  const gridPoints: EnvGridPointMetrics[] = [];
  const invalidDiagnostics: EnvironmentalInvalidDiagnostic[] = [];
  const invalidReasonCounts: Record<string, number> = {};

  for (let tIdx = 0; tIdx < temperaturesC.length; tIdx += 1) {
    const slice = evaluateGridSliceAtTemperature({
      candidate,
      baseElements: candidate.elements,
      baseModels,
      config,
      frequenciesHz,
      ambientTempC: temperaturesC[tIdx],
      tempIndex: tIdx,
      noiseAccountingMode,
    });
    for (const pt of slice) {
      gridPoints.push(pt);
      if (!pt.valid) {
        const reason = pt.invalidReason ?? 'Invalid operating point.';
        invalidReasonCounts[reason] = (invalidReasonCounts[reason] ?? 0) + 1;
        if (invalidDiagnostics.length < MAX_STORED_ENV_DIAGNOSTICS) {
          invalidDiagnostics.push({
            frequencyHz: pt.frequencyHz,
            temperatureC: pt.temperatureC,
            reason,
          });
        }
      }
    }
  }

  // Evaluate exact nominal reference point (refFrequencyHz, refTempC)
  const refSlice = evaluateGridSliceAtTemperature({
    candidate,
    baseElements: candidate.elements,
    baseModels,
    config: { ...config, grid: { ...config.grid, freqPoints: 1 } },
    frequenciesHz: [config.grid.refFrequencyHz],
    ambientTempC: config.grid.refTempC,
    tempIndex: 0,
    noiseAccountingMode,
  });
  const refPt = refSlice[0];

  let validGridPointCount = 0;
  let invalidGridPointCount = 0;
  const series: Record<ToleranceMetricKey, Array<number | null>> = {
    returnLossDb: [],
    insertionLossDb: [],
    transducerGainDb: [],
    availableGainDb: [],
    operatingGainDb: [],
    bandwidthHz: [],
    noiseFigureDb: [],
  };
  for (const pt of gridPoints) {
    if (!pt.valid) {
      invalidGridPointCount += 1;
      continue;
    }
    validGridPointCount += 1;
    series.returnLossDb.push(pt.returnLossDb);
    series.insertionLossDb.push(pt.insertionLossDb);
    series.transducerGainDb.push(pt.transducerGainDb);
    series.availableGainDb.push(pt.availableGainDb);
    series.operatingGainDb.push(pt.operatingGainDb);
    series.noiseFigureDb.push(pt.noiseFigureDb);
  }

  const statistics = {} as Record<ToleranceMetricKey, MetricStatistics>;
  for (const m of TOLERANCE_METRIC_KEYS) {
    const nomVal =
      m === 'bandwidthHz'
        ? null
        : refPt?.valid
        ? refPt[m]
        : null;
    statistics[m] = computeMetricStatistics({
      metric: m,
      rawValues: series[m],
      totalSamples: gridPoints.length,
      invalidSampleCount: invalidGridPointCount,
      nominalValue: nomVal,
    });
  }

  const worstPoints = findWorstOperatingPoints(gridPoints, {
    returnLossDb: refPt?.valid ? refPt.returnLossDb : null,
    insertionLossDb: refPt?.valid ? refPt.insertionLossDb : null,
    transducerGainDb: refPt?.valid ? refPt.transducerGainDb : null,
    noiseFigureDb: refPt?.valid ? refPt.noiseFigureDb : null,
  });
  const compliance = computeCompliance(gridPoints, config);
  const temperatureTraces = buildTemperatureTraces(
    candidate,
    baseModels,
    config.tempModels,
    temperaturesC,
    config.grid.refTempC
  );

  // Optional tolerance-aware correlated Monte Carlo across the frequency–temperature grid
  let monteCarloYield: EnvironmentalMonteCarloYieldResult | null = null;
  if (config.includeToleranceMonteCarlo && toleranceConfig) {
    const activeEntries = toleranceConfig.entries.filter((e) => e.enabled && e.target.kind === 'element');
    const hasCorrelation = config.correlationGroups.length > 0 && activeEntries.length > 0;
    const corrInfo = hasCorrelation
      ? buildCombinedCorrelationMatrix(activeEntries, config.correlationGroups)
      : {
          ok: true,
          errors: [],
          warnings: [],
          minEigenvalue: 1,
          isSingularPsd: false,
          sqrtFactor: activeEntries.map((_, i) =>
            activeEntries.map((__, j) => (i === j ? 1 : 0))
          ),
        };

    const rng = createSeededRng(config.seed);
    let validDesigns = 0;
    let invalidDesigns = 0;
    let passingDesigns = 0;
    let failingDesigns = 0;
    const worstRlPerDesign: Array<number | null> = [];
    const worstIlPerDesign: Array<number | null> = [];
    const worstGtPerDesign: Array<number | null> = [];
    const worstNfPerDesign: Array<number | null> = [];

    for (let s = 0; s < config.monteCarloSampleCount; s += 1) {
      const sampledVals =
        activeEntries.length > 0 && corrInfo.sqrtFactor
          ? drawCorrelatedToleranceVector(activeEntries, corrInfo.sqrtFactor, rng)
          : [];
      const applied = applySampleToBaseElements(
        candidate.elements,
        activeEntries,
        sampledVals,
        config.grid.refFrequencyHz
      );
      if (!applied.ok) {
        invalidDesigns += 1;
        continue;
      }

      // Process temperature slices incrementally (never store full grids for every sample!)
      let sampleValid = true;
      let sampleGridValidPts = 0;
      let sampleGridPassPts = 0;
      let sampleWorstRl: number | null = null;
      let sampleWorstIl: number | null = null;
      let sampleWorstGt: number | null = null;
      let sampleWorstNf: number | null = null;

      for (let tIdx = 0; tIdx < temperaturesC.length; tIdx += 1) {
        const slice = evaluateGridSliceAtTemperature({
          candidate,
          baseElements: applied.elements,
          baseModels,
          config,
          frequenciesHz,
          ambientTempC: temperaturesC[tIdx],
          tempIndex: tIdx,
          noiseAccountingMode,
        });
        for (const pt of slice) {
          if (!pt.valid) {
            sampleValid = false;
            continue;
          }
          sampleGridValidPts += 1;
          if (pt.passesAllCriteria) sampleGridPassPts += 1;
          if (pt.returnLossDb !== null && Number.isFinite(pt.returnLossDb)) {
            if (sampleWorstRl === null || pt.returnLossDb < sampleWorstRl) sampleWorstRl = pt.returnLossDb;
          }
          if (pt.insertionLossDb !== null && Number.isFinite(pt.insertionLossDb)) {
            if (sampleWorstIl === null || pt.insertionLossDb > sampleWorstIl) sampleWorstIl = pt.insertionLossDb;
          }
          if (pt.transducerGainDb !== null && Number.isFinite(pt.transducerGainDb)) {
            if (sampleWorstGt === null || pt.transducerGainDb < sampleWorstGt) sampleWorstGt = pt.transducerGainDb;
          }
          if (pt.noiseFigureDb !== null && Number.isFinite(pt.noiseFigureDb)) {
            if (sampleWorstNf === null || pt.noiseFigureDb > sampleWorstNf) sampleWorstNf = pt.noiseFigureDb;
          }
        }
      }

      if (sampleGridValidPts === 0) {
        invalidDesigns += 1;
        continue;
      }

      validDesigns += 1;
      worstRlPerDesign.push(sampleWorstRl);
      worstIlPerDesign.push(sampleWorstIl);
      worstGtPerDesign.push(sampleWorstGt);
      worstNfPerDesign.push(sampleWorstNf);

      const passDesign =
        config.complianceMode === 'all-valid-points'
          ? sampleValid && sampleGridPassPts === sampleGridValidPts
          : (sampleGridPassPts / sampleGridValidPts) * 100 >= config.complianceFractionThresholdPct;

      if (passDesign) passingDesigns += 1;
      else failingDesigns += 1;
    }

    monteCarloYield = {
      executed: true,
      sampleCountRequested: config.monteCarloSampleCount,
      validDesigns,
      invalidDesigns,
      passingDesigns,
      failingDesigns,
      estimatedYieldPct: validDesigns > 0 ? (passingDesigns / validDesigns) * 100 : null,
      seedUsed: config.seed,
      correlationUsed: hasCorrelation,
      correlationSummary: hasCorrelation
        ? `${config.correlationGroups.length} correlation group(s) via Jacobi spectral square root${corrInfo.isSingularPsd ? ' (singular PSD handled safely)' : ''}`
        : 'Independent component sampling (default)',
      designWorstReturnLossStats: computeMetricStatistics({
        metric: 'returnLossDb',
        rawValues: worstRlPerDesign,
        totalSamples: config.monteCarloSampleCount,
        invalidSampleCount: invalidDesigns,
        nominalValue: worstPoints.find((w) => w.metric === 'returnLossDb')?.value ?? null,
      }),
      designWorstInsertionLossStats: computeMetricStatistics({
        metric: 'insertionLossDb',
        rawValues: worstIlPerDesign,
        totalSamples: config.monteCarloSampleCount,
        invalidSampleCount: invalidDesigns,
        nominalValue: worstPoints.find((w) => w.metric === 'insertionLossDb')?.value ?? null,
      }),
      designWorstGainStats: computeMetricStatistics({
        metric: 'transducerGainDb',
        rawValues: worstGtPerDesign,
        totalSamples: config.monteCarloSampleCount,
        invalidSampleCount: invalidDesigns,
        nominalValue: worstPoints.find((w) => w.metric === 'transducerGainDb')?.value ?? null,
      }),
      designWorstNoiseFigureStats: computeMetricStatistics({
        metric: 'noiseFigureDb',
        rawValues: worstNfPerDesign,
        totalSamples: config.monteCarloSampleCount,
        invalidSampleCount: invalidDesigns,
        nominalValue: worstPoints.find((w) => w.metric === 'noiseFigureDb')?.value ?? null,
      }),
      assumptionsNote:
        'Statistical manufacturing yield across sampled designs evaluated over the entire frequency–temperature grid (distinct from deterministic grid compliance). Invalid designs excluded from denominator.',
    };
  }

  const reportSummary: EnvironmentalReportSummary = {
    grid: config.grid,
    usingEducationalExampleCoeffs: Boolean(config.usingEducationalExampleCoeffs),
    noiseAccountingMode,
    tempModelEntries: candidate.elements
      .filter((el) => Boolean(config.tempModels[el.id]))
      .map((el) => {
        const tm = config.tempModels[el.id];
        return {
          elementLabel: el.label,
          kind: tm.kind,
          summary: describeTempModel(tm),
          offsetC: tm.temperatureOffsetC ?? 0,
        };
      }),
    correlationGroups: config.correlationGroups.map((g) => ({
      name: g.name,
      kind: g.kind,
      memberCount: g.memberEntryIds.length,
      description: g.explicitMatrix
        ? `Explicit ${g.explicitMatrix.length}×${g.explicitMatrix.length} matrix`
        : `Uniform pairwise ρ = ${g.correlationCoefficient.toFixed(3)}`,
    })),
    statistics: TOLERANCE_METRIC_KEYS.map((m) => statistics[m]),
    worstPoints,
    compliance,
    monteCarloYield,
    invalidDiagnosticsSample: invalidDiagnostics.slice(0, 15),
    invalidReasonCounts,
    assumptions: ENVIRONMENTAL_ASSUMPTIONS,
    limitations: ENVIRONMENTAL_LIMITATIONS,
  };

  return {
    ok: true,
    errors: [],
    warnings,
    config,
    frequenciesHz,
    temperaturesC,
    noiseAccountingMode,
    gridPoints,
    validGridPointCount,
    invalidGridPointCount,
    statistics,
    worstPoints,
    temperatureTraces,
    compliance,
    monteCarloYield,
    invalidDiagnostics,
    invalidReasonCounts,
    assumptions: ENVIRONMENTAL_ASSUMPTIONS,
    limitations: ENVIRONMENTAL_LIMITATIONS,
    reportSummary,
  };
}

// ── Versioned v4 JSON Export & Automatic v1/v2/v3/v4 Import ──────────

export function exportMatchingDesignV4Json(params: {
  candidate: MatchingNetworkCandidate;
  componentModels: MatchingElementModelMap;
  physicalTempK?: number;
  referenceTempK?: number;
  toleranceConfig?: ToleranceAnalysisConfig | null;
  environmentalConfig?: EnvironmentalRobustnessConfig | null;
}): string {
  const payload: MatchingDesignExportV4 = {
    schema: 'mogedlab-matching-design/v4',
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
    notes: params.candidate.notes,
  };
  return JSON.stringify(payload, null, 2);
}

export function importMatchingDesignV1V2V3V4Json(rawJson: string): {
  ok: boolean;
  schemaVersion?: 'v1' | 'v2' | 'v3' | 'v4';
  error?: string;
  candidate?: MatchingNetworkCandidate;
  componentModels?: MatchingElementModelMap;
  physicalTempK?: number;
  referenceTempK?: number;
  toleranceConfig?: ToleranceAnalysisConfig | null;
  environmentalConfig?: EnvironmentalRobustnessConfig | null;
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
    obj.schema === 'mogedlab-matching-design/v3'
  ) {
    const legacy = importMatchingDesignV1V2V3Json(rawJson);
    if (!legacy.ok) return { ok: false, error: legacy.error };
    return { ...legacy, environmentalConfig: null };
  }

  if (obj.schema !== 'mogedlab-matching-design/v4') {
    return {
      ok: false,
      error: `Unsupported matching design schema "${String(obj.schema)}". Expected v1, v2, v3, or v4.`,
    };
  }

  const v4 = obj as unknown as MatchingDesignExportV4;
  const v3Envelope = {
    schema: 'mogedlab-matching-design/v3',
    exportedAtIso: v4.exportedAtIso,
    label: v4.label,
    family: v4.family,
    topology: v4.topology,
    responseKind: v4.responseKind,
    centerFrequencyHz: v4.centerFrequencyHz,
    referenceImpedanceOhm: v4.referenceImpedanceOhm,
    sourceImpedance: v4.sourceImpedance,
    loadImpedance: v4.loadImpedance,
    elements: v4.elements,
    componentModels: v4.componentModels,
    physicalTempK: v4.physicalTempK,
    referenceTempK: v4.referenceTempK,
    toleranceConfig: v4.toleranceConfig ?? null,
    notes: v4.notes,
  };
  const baseRes = importMatchingDesignV1V2V3Json(JSON.stringify(v3Envelope));
  if (!baseRes.ok || !baseRes.candidate) {
    return { ok: false, error: baseRes.error };
  }

  let environmentalConfig: EnvironmentalRobustnessConfig | null = null;
  if (v4.environmentalConfig !== undefined && v4.environmentalConfig !== null) {
    const envVal = validateEnvironmentalConfig(
      v4.environmentalConfig,
      baseRes.toleranceConfig ?? null,
      baseRes.candidate
    );
    if (!envVal.ok) {
      return {
        ok: false,
        error: `Invalid environmentalConfig in v4 design: ${envVal.errors.join(' ')}`,
      };
    }
    environmentalConfig = v4.environmentalConfig;
  }

  return {
    ok: true,
    schemaVersion: 'v4',
    candidate: baseRes.candidate,
    componentModels: baseRes.componentModels ?? {},
    physicalTempK: baseRes.physicalTempK ?? STANDARD_NOISE_TEMP_K,
    referenceTempK: baseRes.referenceTempK ?? STANDARD_NOISE_TEMP_K,
    toleranceConfig: baseRes.toleranceConfig ?? null,
    environmentalConfig,
  };
}
