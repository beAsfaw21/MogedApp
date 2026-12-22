import type { MatchingElementModelMap } from '../../types/virtualLabComponentModels';
import type {
  MatchingDesignExportV1,
  MatchingElement,
  MatchingNetworkCandidate,
  MatchingSweepConfig,
} from '../../types/virtualLabMatching';
import type {
  AcceptanceCriterion,
  ComponentToleranceEntry,
  ESeriesName,
  ESeriesSelectionResult,
  MatchingDesignExportV3,
  MetricStatistics,
  SensitivityEntry,
  ToleranceAnalysisConfig,
  ToleranceAnalysisResult,
  ToleranceDistribution,
  ToleranceElementField,
  ToleranceHistogramBin,
  ToleranceInvalidDiagnostic,
  ToleranceMetricKey,
  TolerancePreferredSummary,
  ToleranceReportSummary,
  ToleranceSpec,
  ToleranceUnit,
  WorstCaseMetricSummary,
  WorstCaseResult,
  YieldCriterionResult,
  YieldResult,
} from '../../types/virtualLabTolerance';
import type { MatchingDesignExportV2 } from '../../types/virtualLabComponentModels';
import { STANDARD_NOISE_TEMP_K } from '../../types/virtualLabCascadedNoise';
import { SPEED_OF_LIGHT_M_PER_S } from '../../types/virtualLabTransmissionLine';
import { getEffectiveModelForElement } from './componentModels';
import {
  evaluateMatchingNetworkLossAware,
  exportMatchingDesignV2Json,
  importMatchingDesignAutoJson,
} from './lossAwareMatching';
import { importMatchingDesignJson } from './matchingSynthesis';

// ── Bounds & Scientific Metadata ─────────────────────────────────────

export const MIN_TOLERANCE_SAMPLES = 1;
export const MAX_TOLERANCE_SAMPLES = 5000;
export const DEFAULT_TOLERANCE_SAMPLES = 300;
export const MIN_TOLERANCE_SWEEP_POINTS = 5;
export const MAX_TOLERANCE_SWEEP_POINTS = 101;
export const DEFAULT_TOLERANCE_SWEEP_POINTS = 31;
export const DEFAULT_WORST_CASE_EXHAUSTIVE_LIMIT = 5;
export const DEFAULT_SENSITIVITY_PERTURBATION_PCT = 1;
export const DEFAULT_HISTOGRAM_BINS = 14;
export const MAX_STORED_INVALID_DIAGNOSTICS = 50;

export const TOLERANCE_METRIC_META: Readonly<
  Record<ToleranceMetricKey, { readonly label: string; readonly unit: 'dB' | 'Hz' }>
> = {
  returnLossDb: { label: 'Return Loss @ f₀', unit: 'dB' },
  insertionLossDb: { label: 'Insertion Loss @ f₀', unit: 'dB' },
  transducerGainDb: { label: 'Transducer Gain G_T @ f₀', unit: 'dB' },
  availableGainDb: { label: 'Available Gain G_A @ f₀', unit: 'dB' },
  operatingGainDb: { label: 'Operating Gain G_P @ f₀', unit: 'dB' },
  bandwidthHz: { label: 'Matching Bandwidth', unit: 'Hz' },
  noiseFigureDb: { label: 'Passive Thermal NF @ f₀', unit: 'dB' },
};

export const TOLERANCE_METRIC_KEYS: readonly ToleranceMetricKey[] = [
  'returnLossDb',
  'insertionLossDb',
  'transducerGainDb',
  'availableGainDb',
  'operatingGainDb',
  'bandwidthHz',
  'noiseFigureDb',
];

export const TOLERANCE_ASSUMPTIONS: readonly string[] = [
  'Every Monte Carlo, worst-case, and sensitivity evaluation constructs an isolated copy of the nominal network and re-evaluates actual element ABCD matrices, S-parameters, power gains, bandwidth, and Bosma FDT passive thermal noise.',
  'Random sampling uses the deterministic 32-bit Mulberry32 PRNG (no Math.random()) so identical configurations and seeds reproduce identical results.',
  'By default, component variations are sampled independently across parameters.',
  'Normal distributions are parameterized as σ = Δ / sigmaDivisor (default sigmaDivisor = 3, so configured ±Δ equals ±3σ) and explicitly truncated to min(truncationSigma·σ, Δ) around the center value.',
  'Sample standard deviation uses Bessel’s correction (n − 1 denominator) when n ≥ 2; percentiles use linear interpolation between sorted order statistics.',
  'Passive thermal noise strictly respects the active noiseAccountingMode to avoid double-counting against equivalent IEEE noise parameters.',
];

export const TOLERANCE_LIMITATIONS: readonly string[] = [
  'Estimated manufacturing yield is conditional on the configured component distributions, tolerances, seed, and finite sample count.',
  'IEC 60063 E-series preferred values are mathematically rounded decade values only; selection does NOT imply commercial availability, voltage/power rating adequacy, or part numbers.',
  'Local sensitivity derivatives S_{y,x} = (x/y)(∂y/∂x) are valid only for small perturbations around the nominal operating point and differ from global Monte Carlo correlation.',
  'When the number of active parameters exceeds the exhaustive corner limit, worst-case evaluation uses bounded one-factor-at-a-time plus sensitivity-guided corners and is NOT an exhaustive global guarantee.',
  'Invalid, singular, or out-of-domain samples are excluded from valid-sample statistical and yield denominators and reported separately.',
  'Component-to-component correlation (e.g., thermal tracking or matching array tracking) is not modeled in independent sampling mode.',
];

// ── IEC 60063 E-Series Preferred Values ──────────────────────────────

/**
 * Standard IEC 60063 preferred values for E12 and E24 (which incorporate the
 * historical rounded decade adjustments such as 2.7, 3.3, 3.9, 4.7, 8.2).
 */
const E12_DECADE: readonly number[] = [
  1.0, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2,
];

const E24_DECADE: readonly number[] = [
  1.0, 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 2.0, 2.2, 2.4, 2.7, 3.0,
  3.3, 3.6, 3.9, 4.3, 4.7, 5.1, 5.6, 6.2, 6.8, 7.5, 8.2, 9.1,
];

function generateLogDecadeSeries(count: number): readonly number[] {
  const values: number[] = [];
  for (let i = 0; i < count; i += 1) {
    // 3 significant figures (2 decimal places on [1.00, 10.00))
    const raw = Math.round(10 ** (i / count) * 100) / 100;
    values.push(raw);
  }
  return values;
}

const E48_DECADE: readonly number[] = generateLogDecadeSeries(48);
const E96_DECADE: readonly number[] = generateLogDecadeSeries(96);

const E_SERIES_DECADE_MAP: Readonly<Record<ESeriesName, readonly number[]>> = {
  E12: E12_DECADE,
  E24: E24_DECADE,
  E48: E48_DECADE,
  E96: E96_DECADE,
};

/**
 * Returns the exact normalized decade mantissa table [1.0, 10) for an E-series.
 * Returns a fresh copy to preserve immutability.
 */
export function getESeriesDecadeValues(series: ESeriesName): number[] {
  return [...E_SERIES_DECADE_MAP[series]];
}

/**
 * Scales a decade mantissa by 10^exponent without binary floating-point drift
 * (e.g., scaleDecimal(4.7, -9) === 4.7e-9 exactly).
 */
function scaleDecimalExact(mantissa: number, exponent: number): number {
  const roundedStr = mantissa.toFixed(2).replace(/\.?0+$/, '');
  const dotIdx = roundedStr.indexOf('.');
  if (dotIdx === -1) {
    return Number(`${roundedStr}e${exponent}`);
  }
  const fracLen = roundedStr.length - dotIdx - 1;
  const digits = roundedStr.replace('.', '');
  return Number(`${digits}e${exponent - fracLen}`);
}

/**
 * Selects the nearest IEC 60063 E-series preferred value to `requestedNominal`
 * using logarithmic (geometric-midpoint) distance across decades.
 */
export function selectNearestESeriesValue(
  requestedNominal: number,
  series: ESeriesName,
  unit: ToleranceUnit = 'unitless'
): ESeriesSelectionResult {
  if (!Number.isFinite(requestedNominal) || requestedNominal <= 0) {
    return {
      ok: false,
      error: 'Requested nominal value must be finite and strictly greater than 0 for E-series selection.',
      series,
      requestedNominal,
      selectedValue: NaN,
      unit,
      decadeExponent: 0,
      indexInDecade: -1,
      absoluteDeviation: NaN,
      relativeDeviationPct: NaN,
      note: 'Invalid nominal value.',
    };
  }

  const table = E_SERIES_DECADE_MAP[series];
  let exponent = Math.floor(Math.log10(requestedNominal));
  let normalized = requestedNominal / 10 ** exponent;

  // Guard against binary float edge cases at exact decade powers (e.g., 1e-9 / 1e-9 = 0.9999999999999999 or 10.0)
  if (normalized >= 10) {
    exponent += 1;
    normalized = requestedNominal / 10 ** exponent;
  } else if (normalized < 1) {
    exponent -= 1;
    normalized = requestedNominal / 10 ** exponent;
  }

  const logNorm = Math.log10(normalized);
  let bestDist = Infinity;
  let bestMantissa = table[0];
  let bestIndex = 0;
  let bestExponent = exponent;

  for (let i = 0; i < table.length; i += 1) {
    const m = table[i];
    const dist = Math.abs(logNorm - Math.log10(m));
    if (dist < bestDist - 1e-15) {
      bestDist = dist;
      bestMantissa = m;
      bestIndex = i;
      bestExponent = exponent;
    }
  }

  // Also check 1.0 of the next decade (geometric boundary between 8.2/9.1/9.76 and 10.0)
  const nextDecadeDist = Math.abs(logNorm - 1);
  if (nextDecadeDist < bestDist - 1e-15) {
    bestMantissa = 1.0;
    bestIndex = 0;
    bestExponent = exponent + 1;
  }

  const selectedValue = scaleDecimalExact(bestMantissa, bestExponent);
  const absoluteDeviation = selectedValue - requestedNominal;
  const relativeDeviationPct = (absoluteDeviation / requestedNominal) * 100;

  return {
    ok: true,
    series,
    requestedNominal,
    selectedValue,
    unit,
    decadeExponent: bestExponent,
    indexInDecade: bestIndex,
    absoluteDeviation,
    relativeDeviationPct,
    note: `Mathematical IEC 60063 ${series} preferred value only. Commercial availability and ratings are not asserted.`,
  };
}

// ── Deterministic Seeded PRNG & Samplers ─────────────────────────────

/**
 * Deterministic 32-bit Mulberry32 PRNG returning uniform floats in [0, 1).
 * Pure, dependency-free, and reproducible across JS runtimes for a fixed uint32 seed.
 */
export function createSeededRng(seed: number): () => number {
  let state = Math.trunc(seed) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function drawStandardNormal(rng: () => number): number {
  const u1 = Math.max(1e-12, rng());
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

/** Computes the symmetric half-tolerance Δ in the parameter's physical units. */
export function resolveHalfTolerance(centerValue: number, tolerance: ToleranceSpec): number {
  if (tolerance.mode === 'percentage') {
    return Math.abs(centerValue) * (tolerance.percent / 100);
  }
  return tolerance.absolute;
}

/**
 * Draws a single deterministic sample around `centerValue` honoring the
 * configured tolerance limit and distribution.
 *
 * - 'uniform': U[center − Δ, center + Δ]
 * - 'normal-truncated': N(center, (Δ/sigmaDivisor)²) truncated to
 *   |x − center| <= min(Δ, truncationSigma · σ)
 */
export function sampleToleranceValue(
  centerValue: number,
  tolerance: ToleranceSpec,
  distribution: ToleranceDistribution,
  rng: () => number
): number {
  const halfTol = resolveHalfTolerance(centerValue, tolerance);
  if (!Number.isFinite(halfTol) || halfTol <= 0) {
    return centerValue;
  }

  if (distribution.type === 'uniform') {
    const u = rng() * 2 - 1;
    return centerValue + u * halfTol;
  }

  // Truncated normal: σ = Δ / sigmaDivisor, hard-truncated inside min(Δ, truncationSigma·σ)
  const sigma = halfTol / distribution.sigmaDivisor;
  const maxAbsDelta = Math.min(halfTol, distribution.truncationSigma * sigma);
  const maxZ = sigma > 0 ? maxAbsDelta / sigma : 0;

  for (let attempt = 0; attempt < 64; attempt += 1) {
    const z = drawStandardNormal(rng);
    if (Math.abs(z) <= maxZ) {
      return centerValue + z * sigma;
    }
  }
  // Extremely rare deterministic fallback (< 10^-55 probability for maxZ >= 1.5)
  const clamped = Math.max(-maxZ, Math.min(maxZ, drawStandardNormal(rng)));
  return centerValue + clamped * sigma;
}

// ── Default Configuration Builders & Validation ──────────────────────

function getElementPrimarySpec(el: MatchingElement): {
  field: ToleranceElementField;
  nominal: number;
  unit: ToleranceUnit;
} | null {
  switch (el.kind) {
    case 'series-l':
    case 'shunt-l':
      return el.inductanceH !== undefined ? { field: 'inductanceH', nominal: el.inductanceH, unit: 'H' } : null;
    case 'series-c':
    case 'shunt-c':
      return el.capacitanceF !== undefined ? { field: 'capacitanceF', nominal: el.capacitanceF, unit: 'F' } : null;
    case 'series-r':
    case 'shunt-r':
      return el.resistanceOhm !== undefined ? { field: 'resistanceOhm', nominal: el.resistanceOhm, unit: 'Ω' } : null;
    case 'tx-line':
    case 'open-stub-shunt':
    case 'short-stub-shunt':
    case 'open-stub-series':
    case 'short-stub-series':
      return el.electricalLengthDeg !== undefined
        ? { field: 'electricalLengthDeg', nominal: el.electricalLengthDeg, unit: 'deg' }
        : null;
  }
}

export function createDefaultAcceptanceCriteria(
  targetReturnLossDb = 15,
  nominalCenterFrequencyHz = 1e9
): AcceptanceCriterion[] {
  return [
    {
      id: 'crit-rl',
      label: 'Return Loss @ f₀',
      metric: 'returnLossDb',
      operator: 'gte',
      threshold: Math.max(1, targetReturnLossDb),
      unit: 'dB',
      enabled: true,
    },
    {
      id: 'crit-il',
      label: 'Insertion Loss @ f₀',
      metric: 'insertionLossDb',
      operator: 'lte',
      threshold: 2.0,
      unit: 'dB',
      enabled: false,
    },
    {
      id: 'crit-gt',
      label: 'Transducer Gain G_T @ f₀',
      metric: 'transducerGainDb',
      operator: 'gte',
      threshold: -1.5,
      unit: 'dB',
      enabled: false,
    },
    {
      id: 'crit-bw',
      label: 'Matching Bandwidth',
      metric: 'bandwidthHz',
      operator: 'gte',
      threshold: nominalCenterFrequencyHz * 0.05,
      unit: 'Hz',
      enabled: false,
    },
    {
      id: 'crit-nf',
      label: 'Passive Thermal NF @ f₀',
      metric: 'noiseFigureDb',
      operator: 'lte',
      threshold: 2.0,
      unit: 'dB',
      enabled: false,
    },
  ];
}

export function createDefaultToleranceConfig(
  candidate: MatchingNetworkCandidate,
  options?: {
    targetReturnLossDb?: number;
    defaultPercent?: number;
    seed?: number;
    sampleCount?: number;
  }
): ToleranceAnalysisConfig {
  const defaultPercent = options?.defaultPercent ?? 5;
  const entries: ComponentToleranceEntry[] = [];
  for (const el of candidate.elements) {
    const spec = getElementPrimarySpec(el);
    if (!spec) continue;
    entries.push({
      id: `tol-${el.id}-${spec.field}`,
      elementId: el.id,
      elementLabel: el.label,
      target: { kind: 'element', field: spec.field },
      nominalValue: spec.nominal,
      unit: spec.unit,
      enabled: true,
      tolerance: { mode: 'percentage', percent: defaultPercent },
      distribution: { type: 'uniform' },
      eSeriesSelection: null,
      usePreferredAsCenter: false,
    });
  }

  return {
    entries,
    seed: options?.seed ?? 42,
    sampleCount: options?.sampleCount ?? DEFAULT_TOLERANCE_SAMPLES,
    sweepPoints: DEFAULT_TOLERANCE_SWEEP_POINTS,
    acceptanceCriteria: createDefaultAcceptanceCriteria(
      options?.targetReturnLossDb ?? 15,
      candidate.centerFrequencyHz
    ),
    worstCaseMaxExhaustiveParams: DEFAULT_WORST_CASE_EXHAUSTIVE_LIMIT,
    sensitivityPerturbationPct: DEFAULT_SENSITIVITY_PERTURBATION_PCT,
    evaluateThermalNoise: true,
  };
}

function isStrictlyPositiveField(entry: ComponentToleranceEntry): boolean {
  if (entry.target.kind === 'element') {
    return (
      entry.target.field === 'inductanceH' ||
      entry.target.field === 'capacitanceF' ||
      entry.target.field === 'characteristicImpedanceOhm'
    );
  }
  return entry.target.field === 'qualityFactor';
}

export function validateToleranceConfig(
  config: ToleranceAnalysisConfig,
  candidate?: MatchingNetworkCandidate | null
): { ok: boolean; errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!Number.isFinite(config.seed)) {
    errors.push('Random seed must be a finite number.');
  }
  if (
    !Number.isInteger(config.sampleCount) ||
    config.sampleCount < MIN_TOLERANCE_SAMPLES ||
    config.sampleCount > MAX_TOLERANCE_SAMPLES
  ) {
    errors.push(
      `Sample count must be an integer between ${MIN_TOLERANCE_SAMPLES} and ${MAX_TOLERANCE_SAMPLES}.`
    );
  }
  if (
    !Number.isInteger(config.sweepPoints) ||
    config.sweepPoints < MIN_TOLERANCE_SWEEP_POINTS ||
    config.sweepPoints > MAX_TOLERANCE_SWEEP_POINTS
  ) {
    errors.push(
      `Sweep point count must be an integer between ${MIN_TOLERANCE_SWEEP_POINTS} and ${MAX_TOLERANCE_SWEEP_POINTS}.`
    );
  }
  if (
    config.sensitivityPerturbationPct !== undefined &&
    (!Number.isFinite(config.sensitivityPerturbationPct) ||
      config.sensitivityPerturbationPct <= 0 ||
      config.sensitivityPerturbationPct > 25)
  ) {
    errors.push('Sensitivity perturbation must be finite and within (0%, 25%].');
  }
  if (
    config.worstCaseMaxExhaustiveParams !== undefined &&
    (!Number.isInteger(config.worstCaseMaxExhaustiveParams) ||
      config.worstCaseMaxExhaustiveParams < 1 ||
      config.worstCaseMaxExhaustiveParams > 8)
  ) {
    errors.push('Worst-case exhaustive parameter limit must be an integer between 1 and 8.');
  }

  const elementIds = candidate ? new Set(candidate.elements.map((e) => e.id)) : null;
  for (const entry of config.entries) {
    if (elementIds && !elementIds.has(entry.elementId)) {
      errors.push(`Tolerance entry "${entry.elementLabel}" references missing element ID "${entry.elementId}".`);
    }
    const mustBePositive = isStrictlyPositiveField(entry);
    if (!Number.isFinite(entry.nominalValue) || (mustBePositive ? entry.nominalValue <= 0 : entry.nominalValue < 0)) {
      errors.push(
        `Nominal value for ${entry.elementLabel} (${entry.target.field}) must be finite and ${mustBePositive ? '> 0' : '≥ 0'}.`
      );
    }
    if (entry.tolerance.mode === 'percentage') {
      if (!Number.isFinite(entry.tolerance.percent) || entry.tolerance.percent < 0) {
        errors.push(`Percentage tolerance for ${entry.elementLabel} must be finite and ≥ 0%.`);
      } else if (mustBePositive && entry.tolerance.percent >= 100) {
        errors.push(
          `Percentage tolerance for strictly positive ${entry.elementLabel} (${entry.target.field}) must be < 100%.`
        );
      }
    } else {
      if (!Number.isFinite(entry.tolerance.absolute) || entry.tolerance.absolute < 0) {
        errors.push(`Absolute tolerance for ${entry.elementLabel} must be finite and ≥ 0.`);
      } else if (mustBePositive && entry.tolerance.absolute >= entry.nominalValue && entry.enabled) {
        warnings.push(
          `Absolute tolerance ±${entry.tolerance.absolute} for ${entry.elementLabel} can generate non-positive samples (these will be tracked as invalid).`
        );
      }
    }
    if (entry.distribution.type === 'normal-truncated') {
      if (!Number.isFinite(entry.distribution.sigmaDivisor) || entry.distribution.sigmaDivisor <= 0) {
        errors.push(`Normal distribution sigmaDivisor for ${entry.elementLabel} must be finite and > 0.`);
      }
      if (!Number.isFinite(entry.distribution.truncationSigma) || entry.distribution.truncationSigma <= 0) {
        errors.push(`Normal distribution truncationSigma for ${entry.elementLabel} must be finite and > 0.`);
      }
    }
    if (entry.eSeriesSelection && mustBePositive && entry.nominalValue > 0) {
      const sel = selectNearestESeriesValue(entry.nominalValue, entry.eSeriesSelection, entry.unit);
      if (!sel.ok) {
        errors.push(sel.error ?? `Invalid E-series selection for ${entry.elementLabel}.`);
      }
    }
  }

  for (const crit of config.acceptanceCriteria) {
    if (!Number.isFinite(crit.threshold)) {
      errors.push(`Acceptance criterion "${crit.label}" threshold must be finite.`);
    }
  }

  return { ok: errors.length === 0, errors, warnings };
}

// ── Network Cloning & Actual Re-Evaluation ───────────────────────────

interface ScalarMetricsSnapshot {
  valid: boolean;
  reason?: string;
  kind?: ToleranceInvalidDiagnostic['kind'];
  values: Record<ToleranceMetricKey, number | null>;
  returnLossIsInfinite: boolean;
}

function emptyMetricsRecord(): Record<ToleranceMetricKey, number | null> {
  return {
    returnLossDb: null,
    insertionLossDb: null,
    transducerGainDb: null,
    availableGainDb: null,
    operatingGainDb: null,
    bandwidthHz: null,
    noiseFigureDb: null,
  };
}

function applyEntryValueToCopy(
  elements: MatchingElement[],
  modelMap: Record<string, import('../../types/virtualLabComponentModels').ComponentModelConfig>,
  entry: ComponentToleranceEntry,
  value: number,
  centerFrequencyHz: number
): { ok: true } | { ok: false; reason: string } {
  const mustBePositive = isStrictlyPositiveField(entry);
  if (!Number.isFinite(value) || (mustBePositive ? value <= 0 : value < 0)) {
    return {
      ok: false,
      reason: `Sampled ${entry.elementLabel}.${entry.target.field} = ${String(value)} is out of physical domain (${mustBePositive ? '> 0' : '≥ 0'}).`,
    };
  }

  const idx = elements.findIndex((e) => e.id === entry.elementId);
  if (idx === -1) {
    return { ok: false, reason: `Element ID "${entry.elementId}" not found.` };
  }

  if (entry.target.kind === 'element') {
    const el = elements[idx];
    if (entry.target.field === 'electricalLengthDeg') {
      const vf = el.velocityFactor ?? 1;
      const lengthM = (value / 360) * ((SPEED_OF_LIGHT_M_PER_S * vf) / centerFrequencyHz);
      elements[idx] = {
        ...el,
        electricalLengthDeg: value,
        electricalLengthWavelengths: value / 360,
        lengthM,
      };
    } else {
      elements[idx] = {
        ...el,
        [entry.target.field]: value,
      };
    }
    return { ok: true };
  }

  // Non-ideal model parameter perturbation
  const current = modelMap[entry.elementId];
  if (!current || current.mode !== 'non-ideal') {
    return {
      ok: false,
      reason: `Model parameter "${entry.target.field}" requires non-ideal mode on ${entry.elementLabel}.`,
    };
  }
  if (current.kind !== 'inductor' && current.kind !== 'capacitor') {
    return {
      ok: false,
      reason: `Model parameter "${entry.target.field}" is only supported on inductor/capacitor models.`,
    };
  }
  if (entry.target.field === 'esrOhm') {
    modelMap[entry.elementId] = { ...current, lossSpec: 'esr', esrOhm: value };
  } else {
    modelMap[entry.elementId] = { ...current, lossSpec: 'q-at-freq', qualityFactor: value };
  }
  return { ok: true };
}

function evaluateNetworkSnapshot(params: {
  candidate: MatchingNetworkCandidate;
  sweepConfig: MatchingSweepConfig;
  modelMap: MatchingElementModelMap | null | undefined;
  entries: readonly ComponentToleranceEntry[];
  values: readonly number[];
  physicalTempK: number;
  referenceTempK: number;
  noiseAccountingMode: 'component-thermal' | 'equivalent-noise-parameters' | 'none';
}): ScalarMetricsSnapshot {
  const clonedElements = params.candidate.elements.map((e) => ({ ...e }));
  const clonedModels: Record<string, import('../../types/virtualLabComponentModels').ComponentModelConfig> = {};
  for (const el of params.candidate.elements) {
    clonedModels[el.id] = { ...getEffectiveModelForElement(el, params.modelMap) };
  }

  for (let i = 0; i < params.entries.length; i += 1) {
    const applied = applyEntryValueToCopy(
      clonedElements,
      clonedModels,
      params.entries[i],
      params.values[i],
      params.candidate.centerFrequencyHz
    );
    if (!applied.ok) {
      return {
        valid: false,
        kind: 'out-of-domain-sample',
        reason: applied.reason,
        values: emptyMetricsRecord(),
        returnLossIsInfinite: false,
      };
    }
  }

  const trialCandidate: MatchingNetworkCandidate = {
    ...params.candidate,
    elements: clonedElements,
  };

  const res = evaluateMatchingNetworkLossAware({
    candidate: trialCandidate,
    sweepConfig: params.sweepConfig,
    modelMap: clonedModels,
    physicalTempK: params.physicalTempK,
    referenceTempK: params.referenceTempK,
    noiseAccountingMode: params.noiseAccountingMode,
  });

  if (!res.ok) {
    return {
      valid: false,
      kind: 'invalid-network',
      reason: res.error ?? 'Network evaluation failed.',
      values: emptyMetricsRecord(),
      returnLossIsInfinite: false,
    };
  }

  const cp = res.centerPoint;
  if (!cp || !cp.valid || !cp.sParams) {
    const warningMsg = cp?.warnings?.[0] ?? 'Center-frequency ABCD or S-parameter evaluation failed.';
    return {
      valid: false,
      kind: warningMsg.toLowerCase().includes('s-parameter') ? 'singular-s-params' : 'invalid-network',
      reason: warningMsg,
      values: emptyMetricsRecord(),
      returnLossIsInfinite: false,
    };
  }

  const returnLossIsInfinite = cp.returnLossDb === Infinity;
  const values: Record<ToleranceMetricKey, number | null> = {
    returnLossDb: cp.returnLossDb,
    insertionLossDb: cp.insertionLossDb,
    transducerGainDb: cp.transducerGainDb,
    availableGainDb: cp.availableGainDb,
    operatingGainDb: cp.operatingGainDb,
    bandwidthHz: res.bandwidth.centerMatched ? res.bandwidth.bandwidthHz : 0,
    noiseFigureDb: cp.thermalNoise?.valid ? cp.thermalNoise.noiseFigureDb : null,
  };

  return {
    valid: true,
    values,
    returnLossIsInfinite,
  };
}

// ── Statistical Aggregation & Histograms ─────────────────────────────

/** Linear-interpolated quantile p ∈ [0, 1] on an already-sorted ascending array. */
export function computePercentileSorted(sortedAsc: readonly number[], p: number): number | null {
  const n = sortedAsc.length;
  if (n === 0) return null;
  if (n === 1) return sortedAsc[0];
  const clamped = Math.max(0, Math.min(1, p));
  const idx = clamped * (n - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sortedAsc[lo];
  const frac = idx - lo;
  return sortedAsc[lo] * (1 - frac) + sortedAsc[hi] * frac;
}

export function computeMetricStatistics(params: {
  metric: ToleranceMetricKey;
  rawValues: ReadonlyArray<number | null>;
  totalSamples: number;
  invalidSampleCount: number;
  nominalValue: number | null;
}): MetricStatistics {
  const meta = TOLERANCE_METRIC_META[params.metric];
  const finite: number[] = [];
  let nonFiniteCount = 0;

  for (const v of params.rawValues) {
    if (v === null) {
      nonFiniteCount += 1;
    } else if (!Number.isFinite(v)) {
      nonFiniteCount += 1;
    } else {
      finite.push(v);
    }
  }

  const validCount = finite.length;
  const nominalIsInfinite = params.nominalValue !== null && !Number.isFinite(params.nominalValue);

  if (validCount === 0) {
    return {
      metric: params.metric,
      label: meta.label,
      unit: meta.unit,
      totalSamples: params.totalSamples,
      validCount: 0,
      invalidCount: params.invalidSampleCount,
      nonFiniteCount,
      min: null,
      max: null,
      mean: null,
      median: null,
      stdDev: null,
      p5: null,
      p50: null,
      p95: null,
      nominalValue: params.nominalValue !== null && Number.isFinite(params.nominalValue) ? params.nominalValue : null,
      nominalIsInfinite,
    };
  }

  finite.sort((a, b) => a - b);
  const min = finite[0];
  const max = finite[validCount - 1];
  let sum = 0;
  for (let i = 0; i < validCount; i += 1) sum += finite[i];
  const mean = sum / validCount;

  let stdDev = 0;
  if (validCount >= 2) {
    let sq = 0;
    for (let i = 0; i < validCount; i += 1) {
      const d = finite[i] - mean;
      sq += d * d;
    }
    stdDev = Math.sqrt(sq / (validCount - 1));
  }

  const p5 = computePercentileSorted(finite, 0.05);
  const p50 = computePercentileSorted(finite, 0.5);
  const p95 = computePercentileSorted(finite, 0.95);

  return {
    metric: params.metric,
    label: meta.label,
    unit: meta.unit,
    totalSamples: params.totalSamples,
    validCount,
    invalidCount: params.invalidSampleCount,
    nonFiniteCount,
    min,
    max,
    mean,
    median: p50,
    stdDev,
    p5,
    p50,
    p95,
    nominalValue: params.nominalValue !== null && Number.isFinite(params.nominalValue) ? params.nominalValue : null,
    nominalIsInfinite,
  };
}

export function buildHistogramBins(
  rawValues: ReadonlyArray<number | null>,
  binCount = DEFAULT_HISTOGRAM_BINS
): ToleranceHistogramBin[] {
  const finite = rawValues.filter((v): v is number => v !== null && Number.isFinite(v));
  if (finite.length === 0) return [];
  const min = Math.min(...finite);
  const max = Math.max(...finite);
  if (Math.abs(max - min) <= 1e-12) {
    return [{ binStart: min, binEnd: max, count: finite.length, fraction: 1 }];
  }
  const nBins = Math.max(3, Math.min(30, Math.round(binCount)));
  const width = (max - min) / nBins;
  const counts = new Array<number>(nBins).fill(0);
  for (const v of finite) {
    const idx = Math.min(nBins - 1, Math.max(0, Math.floor((v - min) / width)));
    counts[idx] += 1;
  }
  return counts.map((count, i) => ({
    binStart: min + i * width,
    binEnd: min + (i + 1) * width,
    count,
    fraction: count / finite.length,
  }));
}

// ── Sensitivity Analysis (Central Finite Differences) ────────────────

function computeLocalSensitivity(params: {
  candidate: MatchingNetworkCandidate;
  sweepConfig: MatchingSweepConfig;
  modelMap: MatchingElementModelMap | null | undefined;
  activeEntries: readonly ComponentToleranceEntry[];
  centerValues: readonly number[];
  nominalSnapshot: ScalarMetricsSnapshot;
  perturbationPct: number;
  physicalTempK: number;
  referenceTempK: number;
  noiseAccountingMode: 'component-thermal' | 'equivalent-noise-parameters' | 'none';
}): SensitivityEntry[] {
  const results: SensitivityEntry[] = [];
  const relStep = params.perturbationPct / 100;
  const targetMetrics: readonly ToleranceMetricKey[] = [
    'returnLossDb',
    'insertionLossDb',
    'transducerGainDb',
    'bandwidthHz',
    'noiseFigureDb',
  ];

  for (let i = 0; i < params.activeEntries.length; i += 1) {
    const entry = params.activeEntries[i];
    const x0 = params.centerValues[i];
    const dx = Math.abs(x0) * relStep;
    const targetDesc =
      entry.target.kind === 'element'
        ? entry.target.field
        : `model.${entry.target.field}`;

    if (!Number.isFinite(dx) || dx <= 0) {
      for (const metric of targetMetrics) {
        const meta = TOLERANCE_METRIC_META[metric];
        results.push({
          elementId: entry.elementId,
          elementLabel: entry.elementLabel,
          targetDescription: targetDesc,
          parameter: entry.target.field,
          unit: entry.unit,
          metric,
          metricLabel: meta.label,
          metricUnit: meta.unit,
          nominalInput: x0,
          nominalOutput: params.nominalSnapshot.values[metric],
          perturbationRelative: relStep,
          perturbationAbsolute: 0,
          available: false,
          reasonUnavailable: 'Nominal input value is zero or non-finite; relative perturbation undefined.',
          rawDerivative: null,
          normalizedSensitivity: null,
          interpretation: 'Unavailable (zero nominal input).',
        });
      }
      continue;
    }

    const plusValues = [...params.centerValues];
    const minusValues = [...params.centerValues];
    plusValues[i] = x0 + dx;
    minusValues[i] = x0 - dx;

    const plusSnap = evaluateNetworkSnapshot({
      candidate: params.candidate,
      sweepConfig: params.sweepConfig,
      modelMap: params.modelMap,
      entries: params.activeEntries,
      values: plusValues,
      physicalTempK: params.physicalTempK,
      referenceTempK: params.referenceTempK,
      noiseAccountingMode: params.noiseAccountingMode,
    });
    const minusSnap = evaluateNetworkSnapshot({
      candidate: params.candidate,
      sweepConfig: params.sweepConfig,
      modelMap: params.modelMap,
      entries: params.activeEntries,
      values: minusValues,
      physicalTempK: params.physicalTempK,
      referenceTempK: params.referenceTempK,
      noiseAccountingMode: params.noiseAccountingMode,
    });

    for (const metric of targetMetrics) {
      const meta = TOLERANCE_METRIC_META[metric];
      const y0 = params.nominalSnapshot.values[metric];
      const yp = plusSnap.valid ? plusSnap.values[metric] : null;
      const ym = minusSnap.valid ? minusSnap.values[metric] : null;

      if (
        y0 === null ||
        !Number.isFinite(y0) ||
        yp === null ||
        !Number.isFinite(yp) ||
        ym === null ||
        !Number.isFinite(ym)
      ) {
        const reason =
          y0 !== null && !Number.isFinite(y0)
            ? 'Nominal metric is non-finite (e.g., exact ideal match RL = ∞ dB); local derivative undefined.'
            : 'Metric unavailable or non-finite at perturbed point.';
        results.push({
          elementId: entry.elementId,
          elementLabel: entry.elementLabel,
          targetDescription: targetDesc,
          parameter: entry.target.field,
          unit: entry.unit,
          metric,
          metricLabel: meta.label,
          metricUnit: meta.unit,
          nominalInput: x0,
          nominalOutput: y0 !== null && Number.isFinite(y0) ? y0 : null,
          perturbationRelative: relStep,
          perturbationAbsolute: dx,
          available: false,
          reasonUnavailable: reason,
          rawDerivative: null,
          normalizedSensitivity: null,
          interpretation: 'Unavailable.',
        });
        continue;
      }

      const rawDerivative = (yp - ym) / (2 * dx);
      let normalizedSensitivity: number | null = null;
      let interpretation = '';

      if (Math.abs(y0) <= 1e-12) {
        normalizedSensitivity = null;
        interpretation = `Local ∂y/∂x = ${rawDerivative.toExponential(3)} ${meta.unit}/${entry.unit} (normalized S_{y,x} undefined because nominal y ≈ 0).`;
      } else {
        normalizedSensitivity = (x0 / y0) * rawDerivative;
        interpretation = `A +1% change in ${entry.elementLabel} shifts ${meta.label} by ≈ ${(normalizedSensitivity * 1).toFixed(3)}% locally (∂y/∂x = ${rawDerivative.toExponential(2)}).`;
      }

      results.push({
        elementId: entry.elementId,
        elementLabel: entry.elementLabel,
        targetDescription: targetDesc,
        parameter: entry.target.field,
        unit: entry.unit,
        metric,
        metricLabel: meta.label,
        metricUnit: meta.unit,
        nominalInput: x0,
        nominalOutput: y0,
        perturbationRelative: relStep,
        perturbationAbsolute: dx,
        available: true,
        rawDerivative,
        normalizedSensitivity,
        interpretation,
      });
    }
  }

  return results;
}

// ── Bounded Worst-Case Corner Analysis ───────────────────────────────

function computeWorstCaseCorners(params: {
  candidate: MatchingNetworkCandidate;
  sweepConfig: MatchingSweepConfig;
  modelMap: MatchingElementModelMap | null | undefined;
  activeEntries: readonly ComponentToleranceEntry[];
  centerValues: readonly number[];
  nominalSnapshot: ScalarMetricsSnapshot;
  sensitivity: readonly SensitivityEntry[];
  maxExhaustiveParams: number;
  physicalTempK: number;
  referenceTempK: number;
  noiseAccountingMode: 'component-thermal' | 'equivalent-noise-parameters' | 'none';
}): WorstCaseResult {
  const k = params.activeEntries.length;
  const emptyMetrics = {} as Record<ToleranceMetricKey, WorstCaseMetricSummary>;
  for (const m of TOLERANCE_METRIC_KEYS) {
    const meta = TOLERANCE_METRIC_META[m];
    const nom = params.nominalSnapshot.values[m];
    emptyMetrics[m] = {
      metric: m,
      label: meta.label,
      unit: meta.unit,
      nominalValue: nom !== null && Number.isFinite(nom) ? nom : null,
      minValue: null,
      minCornerLabel: null,
      maxValue: null,
      maxCornerLabel: null,
      validCount: 0,
      invalidCount: 0,
    };
  }

  if (k === 0) {
    return {
      strategy: 'none',
      strategyDescription: 'No active tolerance parameters configured.',
      activeParameterCount: 0,
      totalPossibleCorners: 0,
      evaluatedCornerCount: 0,
      isExhaustiveGlobalSearch: true,
      invalidCornerCount: 0,
      metrics: emptyMetrics,
    };
  }

  const totalPossibleCorners = 2 ** k;
  const halfTols = params.activeEntries.map((entry, idx) =>
    resolveHalfTolerance(params.centerValues[idx], entry.tolerance)
  );

  const cornerVectors: Array<{ label: string; signs: number[] }> = [];
  const seenKeys = new Set<string>();
  const addCorner = (signs: number[], label: string) => {
    const key = signs.join(',');
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    cornerVectors.push({ label, signs });
  };

  let strategy: WorstCaseResult['strategy'];
  let strategyDescription: string;
  let isExhaustiveGlobalSearch: boolean;

  if (k <= params.maxExhaustiveParams) {
    strategy = 'exhaustive-corners';
    isExhaustiveGlobalSearch = true;
    strategyDescription = `Exhaustive evaluation of all 2^${k} = ${totalPossibleCorners} tolerance-limit corners.`;
    for (let mask = 0; mask < totalPossibleCorners; mask += 1) {
      const signs = new Array<number>(k);
      const parts: string[] = [];
      for (let i = 0; i < k; i += 1) {
        const s = (mask >> i) & 1 ? 1 : -1;
        signs[i] = s;
        parts.push(`${params.activeEntries[i].elementLabel}:${s > 0 ? '+' : '−'}`);
      }
      addCorner(signs, parts.join(', '));
    }
  } else {
    strategy = 'oat-plus-sensitivity-corners';
    isExhaustiveGlobalSearch = false;
    // 1. One-factor-at-a-time corners (2k evaluations)
    for (let i = 0; i < k; i += 1) {
      const neg = new Array<number>(k).fill(0);
      neg[i] = -1;
      addCorner(neg, `OAT ${params.activeEntries[i].elementLabel}:−`);
      const pos = new Array<number>(k).fill(0);
      pos[i] = 1;
      addCorner(pos, `OAT ${params.activeEntries[i].elementLabel}:+`);
    }
    // 2. Sensitivity-guided combination corners over top m parameters
    const m = Math.min(params.maxExhaustiveParams, k);
    const rankScores = params.activeEntries.map((entry, idx) => {
      const entriesForEl = params.sensitivity.filter(
        (s) => s.elementId === entry.elementId && s.parameter === entry.target.field && s.available
      );
      const bestScore = entriesForEl.reduce((acc, s) => {
        const score = Math.abs(s.normalizedSensitivity ?? 0);
        return score > acc ? score : acc;
      }, 0);
      return { idx, score: bestScore };
    });
    rankScores.sort((a, b) => b.score - a.score);
    const topIndices = rankScores.slice(0, m).map((r) => r.idx);
    const topCombos = 2 ** m;
    for (let mask = 0; mask < topCombos; mask += 1) {
      const signs = new Array<number>(k).fill(0);
      const parts: string[] = [];
      for (let j = 0; j < m; j += 1) {
        const idx = topIndices[j];
        const s = (mask >> j) & 1 ? 1 : -1;
        signs[idx] = s;
        parts.push(`${params.activeEntries[idx].elementLabel}:${s > 0 ? '+' : '−'}`);
      }
      addCorner(signs, `SensCorner(${parts.join(', ')})`);
    }
    strategyDescription = `Bounded OAT (2×${k}) + sensitivity-guided corners (2^${m}) over top ${m} parameters. NOT an exhaustive global search of all 2^${k} = ${totalPossibleCorners} corners.`;
  }

  let invalidCornerCount = 0;
  const mutableMetrics = new Map<
    ToleranceMetricKey,
    {
      minValue: number | null;
      minCornerLabel: string | null;
      maxValue: number | null;
      maxCornerLabel: string | null;
      validCount: number;
      invalidCount: number;
    }
  >();
  for (const m of TOLERANCE_METRIC_KEYS) {
    mutableMetrics.set(m, {
      minValue: null,
      minCornerLabel: null,
      maxValue: null,
      maxCornerLabel: null,
      validCount: 0,
      invalidCount: 0,
    });
  }

  for (const corner of cornerVectors) {
    const cornerVals = params.centerValues.map((c, idx) => c + corner.signs[idx] * halfTols[idx]);
    const snap = evaluateNetworkSnapshot({
      candidate: params.candidate,
      sweepConfig: params.sweepConfig,
      modelMap: params.modelMap,
      entries: params.activeEntries,
      values: cornerVals,
      physicalTempK: params.physicalTempK,
      referenceTempK: params.referenceTempK,
      noiseAccountingMode: params.noiseAccountingMode,
    });
    if (!snap.valid) {
      invalidCornerCount += 1;
      for (const m of TOLERANCE_METRIC_KEYS) {
        mutableMetrics.get(m)!.invalidCount += 1;
      }
      continue;
    }
    for (const m of TOLERANCE_METRIC_KEYS) {
      const bucket = mutableMetrics.get(m)!;
      const v = snap.values[m];
      if (v === null || !Number.isFinite(v)) {
        bucket.invalidCount += 1;
        continue;
      }
      bucket.validCount += 1;
      if (bucket.minValue === null || v < bucket.minValue) {
        bucket.minValue = v;
        bucket.minCornerLabel = corner.label;
      }
      if (bucket.maxValue === null || v > bucket.maxValue) {
        bucket.maxValue = v;
        bucket.maxCornerLabel = corner.label;
      }
    }
  }

  const finalMetrics = {} as Record<ToleranceMetricKey, WorstCaseMetricSummary>;
  for (const m of TOLERANCE_METRIC_KEYS) {
    const b = mutableMetrics.get(m)!;
    const base = emptyMetrics[m];
    finalMetrics[m] = {
      ...base,
      minValue: b.minValue,
      minCornerLabel: b.minCornerLabel,
      maxValue: b.maxValue,
      maxCornerLabel: b.maxCornerLabel,
      validCount: b.validCount,
      invalidCount: b.invalidCount,
    };
  }

  return {
    strategy,
    strategyDescription,
    activeParameterCount: k,
    totalPossibleCorners,
    evaluatedCornerCount: cornerVectors.length,
    isExhaustiveGlobalSearch,
    invalidCornerCount,
    metrics: finalMetrics,
  };
}

// ── Yield Evaluation ─────────────────────────────────────────────────

function evaluateCriterion(value: number | null, crit: AcceptanceCriterion): boolean | null {
  if (value === null || Number.isNaN(value)) return null;
  if (crit.operator === 'gte') return value >= crit.threshold;
  return value <= crit.threshold;
}

// ── Main Orchestrator ────────────────────────────────────────────────

function formatToleranceSpecSummary(spec: ToleranceSpec, unit: ToleranceUnit): string {
  return spec.mode === 'percentage' ? `±${spec.percent}%` : `±${spec.absolute} ${unit}`;
}

function formatDistributionSummary(dist: ToleranceDistribution): string {
  if (dist.type === 'uniform') return 'Uniform [−Δ, +Δ]';
  return `Truncated Normal (Δ = ${dist.sigmaDivisor}σ, trunc ±${dist.truncationSigma}σ)`;
}

function buildEmptyToleranceResult(
  config: ToleranceAnalysisConfig,
  errors: string[],
  warnings: string[],
  noiseAccountingMode: 'component-thermal' | 'equivalent-noise-parameters' | 'none',
  physicalTempK: number
): ToleranceAnalysisResult {
  const emptyStats = {} as Record<ToleranceMetricKey, MetricStatistics>;
  const emptyHist = {} as Record<ToleranceMetricKey, readonly ToleranceHistogramBin[]>;
  const emptyWc = {} as Record<ToleranceMetricKey, WorstCaseMetricSummary>;
  for (const m of TOLERANCE_METRIC_KEYS) {
    const meta = TOLERANCE_METRIC_META[m];
    emptyStats[m] = computeMetricStatistics({
      metric: m,
      rawValues: [],
      totalSamples: 0,
      invalidSampleCount: 0,
      nominalValue: null,
    });
    emptyHist[m] = [];
    emptyWc[m] = {
      metric: m,
      label: meta.label,
      unit: meta.unit,
      nominalValue: null,
      minValue: null,
      minCornerLabel: null,
      maxValue: null,
      maxCornerLabel: null,
      validCount: 0,
      invalidCount: 0,
    };
  }
  const emptyYield: YieldResult = {
    totalSamples: 0,
    validSamples: 0,
    invalidSamples: 0,
    passingSamples: 0,
    failingSamples: 0,
    estimatedYieldPct: null,
    enabledCriteriaCount: config.acceptanceCriteria.filter((c) => c.enabled).length,
    perCriterion: [],
    assumptionsNote: 'Yield unavailable because analysis configuration is invalid.',
  };
  const worstCase: WorstCaseResult = {
    strategy: 'none',
    strategyDescription: 'Not evaluated due to invalid configuration.',
    activeParameterCount: 0,
    totalPossibleCorners: 0,
    evaluatedCornerCount: 0,
    isExhaustiveGlobalSearch: true,
    invalidCornerCount: 0,
    metrics: emptyWc,
  };
  return {
    ok: false,
    errors,
    warnings,
    config,
    seedUsed: config.seed,
    sampleCountRequested: config.sampleCount,
    sweepPointsUsed: config.sweepPoints,
    validSampleCount: 0,
    invalidSampleCount: 0,
    noiseAccountingMode,
    physicalTempK,
    nominalMetrics: emptyMetricsRecord(),
    nominalReturnLossIsInfinite: false,
    preferredValueSelections: [],
    statistics: emptyStats,
    histograms: emptyHist,
    worstCase,
    sensitivity: [],
    yield: emptyYield,
    invalidDiagnostics: [],
    invalidReasonCounts: {},
    assumptions: TOLERANCE_ASSUMPTIONS,
    limitations: TOLERANCE_LIMITATIONS,
    reportSummary: {
      seed: config.seed,
      sampleCountRequested: config.sampleCount,
      validSampleCount: 0,
      invalidSampleCount: 0,
      invalidReasonCounts: {},
      noiseAccountingMode,
      physicalTempK,
      configuredEntries: [],
      preferredValues: [],
      statistics: Object.values(emptyStats),
      worstCase,
      topSensitivities: [],
      yield: emptyYield,
      invalidDiagnosticsSample: [],
      assumptions: TOLERANCE_ASSUMPTIONS,
      limitations: TOLERANCE_LIMITATIONS,
    },
  };
}

/**
 * Executes deterministic RF component tolerance, E-series preferred-value,
 * Monte Carlo statistical, bounded worst-case, local sensitivity, and
 * manufacturing yield analysis against the actual network engine.
 */
export function runToleranceAnalysis(params: {
  candidate: MatchingNetworkCandidate;
  sweepConfig: MatchingSweepConfig;
  modelMap?: MatchingElementModelMap | null;
  config: ToleranceAnalysisConfig;
  physicalTempK?: number;
  referenceTempK?: number;
  noiseAccountingMode?: 'component-thermal' | 'equivalent-noise-parameters' | 'none';
}): ToleranceAnalysisResult {
  const {
    candidate,
    sweepConfig,
    modelMap,
    config,
    physicalTempK = STANDARD_NOISE_TEMP_K,
    referenceTempK = STANDARD_NOISE_TEMP_K,
  } = params;
  const requestedNoiseMode = params.noiseAccountingMode ?? 'component-thermal';
  const effectiveNoiseMode =
    config.evaluateThermalNoise === false ? 'none' : requestedNoiseMode;

  const validation = validateToleranceConfig(config, candidate);
  if (!validation.ok) {
    return buildEmptyToleranceResult(
      config,
      validation.errors,
      validation.warnings,
      effectiveNoiseMode,
      physicalTempK
    );
  }

  const warnings = [...validation.warnings];
  if (requestedNoiseMode === 'equivalent-noise-parameters') {
    warnings.push(
      'Passive thermal noise suppressed to prevent double-counting with IEEE equivalent noise parameters.'
    );
  }

  // Bounded sweep config for tolerance re-evaluation
  const tolSweepConfig: MatchingSweepConfig = {
    ...sweepConfig,
    points: config.sweepPoints,
  };

  // Resolve E-series preferred value selections without modifying original nominal model
  const preferredValueSelections: TolerancePreferredSummary[] = [];
  const centerByEntryId = new Map<string, number>();

  for (const entry of config.entries) {
    let center = entry.nominalValue;
    if (entry.eSeriesSelection && entry.nominalValue > 0) {
      const sel = selectNearestESeriesValue(entry.nominalValue, entry.eSeriesSelection, entry.unit);
      if (sel.ok) {
        const usedAsCenter = Boolean(entry.usePreferredAsCenter);
        if (usedAsCenter) center = sel.selectedValue;
        preferredValueSelections.push({
          elementId: entry.elementId,
          elementLabel: entry.elementLabel,
          parameter: entry.target.field,
          series: sel.series,
          requestedNominal: sel.requestedNominal,
          selectedValue: sel.selectedValue,
          unit: sel.unit,
          absoluteDeviation: sel.absoluteDeviation,
          relativeDeviationPct: sel.relativeDeviationPct,
          usedAsCenter,
          note: sel.note,
        });
      }
    }
    centerByEntryId.set(entry.id, center);
  }

  // True nominal evaluation (always against the unmodified synthesized nominal candidate)
  const nominalSnapshot = evaluateNetworkSnapshot({
    candidate,
    sweepConfig: tolSweepConfig,
    modelMap,
    entries: [],
    values: [],
    physicalTempK,
    referenceTempK,
    noiseAccountingMode: effectiveNoiseMode,
  });

  const activeEntries = config.entries.filter((e) => e.enabled);
  const centerValues = activeEntries.map((e) => centerByEntryId.get(e.id) ?? e.nominalValue);
  const analysisBaseSnapshot = activeEntries.some((e) => e.usePreferredAsCenter && e.eSeriesSelection)
    ? evaluateNetworkSnapshot({
        candidate,
        sweepConfig: tolSweepConfig,
        modelMap,
        entries: activeEntries,
        values: centerValues,
        physicalTempK,
        referenceTempK,
        noiseAccountingMode: effectiveNoiseMode,
      })
    : nominalSnapshot;

  // Deterministic Monte Carlo loop (stores only compact scalar metrics, never full sweeps)
  const rng = createSeededRng(config.seed);
  const validSeries: Record<ToleranceMetricKey, Array<number | null>> = {
    returnLossDb: [],
    insertionLossDb: [],
    transducerGainDb: [],
    availableGainDb: [],
    operatingGainDb: [],
    bandwidthHz: [],
    noiseFigureDb: [],
  };

  const enabledCriteria = config.acceptanceCriteria.filter((c) => c.enabled);
  const critCounts = enabledCriteria.map(() => ({
    evaluatedCount: 0,
    passCount: 0,
    failCount: 0,
    unavailableCount: 0,
  }));

  let validSampleCount = 0;
  let invalidSampleCount = 0;
  let passingSamples = 0;
  let failingSamples = 0;
  const invalidDiagnostics: ToleranceInvalidDiagnostic[] = [];
  const invalidReasonCounts: Record<string, number> = {};

  const recordInvalid = (sampleIndex: number, kind: ToleranceInvalidDiagnostic['kind'], reason: string) => {
    invalidSampleCount += 1;
    invalidReasonCounts[reason] = (invalidReasonCounts[reason] ?? 0) + 1;
    if (invalidDiagnostics.length < MAX_STORED_INVALID_DIAGNOSTICS) {
      invalidDiagnostics.push({ sampleIndex, kind, reason });
    }
  };

  for (let sIdx = 0; sIdx < config.sampleCount; sIdx += 1) {
    const sampledValues = activeEntries.map((entry, i) =>
      sampleToleranceValue(centerValues[i], entry.tolerance, entry.distribution, rng)
    );

    const snap = evaluateNetworkSnapshot({
      candidate,
      sweepConfig: tolSweepConfig,
      modelMap,
      entries: activeEntries,
      values: sampledValues,
      physicalTempK,
      referenceTempK,
      noiseAccountingMode: effectiveNoiseMode,
    });

    if (!snap.valid) {
      recordInvalid(sIdx, snap.kind ?? 'invalid-network', snap.reason ?? 'Invalid sample.');
      continue;
    }

    validSampleCount += 1;
    for (const m of TOLERANCE_METRIC_KEYS) {
      validSeries[m].push(snap.values[m]);
    }

    // Evaluate every enabled acceptance criterion on this valid sample
    let samplePassesAll = true;
    for (let cIdx = 0; cIdx < enabledCriteria.length; cIdx += 1) {
      const crit = enabledCriteria[cIdx];
      const verdict = evaluateCriterion(snap.values[crit.metric], crit);
      if (verdict === null) {
        critCounts[cIdx].unavailableCount += 1;
        samplePassesAll = false;
      } else {
        critCounts[cIdx].evaluatedCount += 1;
        if (verdict) {
          critCounts[cIdx].passCount += 1;
        } else {
          critCounts[cIdx].failCount += 1;
          samplePassesAll = false;
        }
      }
    }

    if (enabledCriteria.length > 0) {
      if (samplePassesAll) passingSamples += 1;
      else failingSamples += 1;
    }
  }

  // Statistical aggregation & histograms
  const statistics = {} as Record<ToleranceMetricKey, MetricStatistics>;
  const histograms = {} as Record<ToleranceMetricKey, readonly ToleranceHistogramBin[]>;
  for (const m of TOLERANCE_METRIC_KEYS) {
    statistics[m] = computeMetricStatistics({
      metric: m,
      rawValues: validSeries[m],
      totalSamples: config.sampleCount,
      invalidSampleCount,
      nominalValue: nominalSnapshot.values[m],
    });
    histograms[m] = buildHistogramBins(validSeries[m], DEFAULT_HISTOGRAM_BINS);
  }

  // Sensitivity analysis around active center values
  const sensitivity = computeLocalSensitivity({
    candidate,
    sweepConfig: tolSweepConfig,
    modelMap,
    activeEntries,
    centerValues,
    nominalSnapshot: analysisBaseSnapshot,
    perturbationPct: config.sensitivityPerturbationPct ?? DEFAULT_SENSITIVITY_PERTURBATION_PCT,
    physicalTempK,
    referenceTempK,
    noiseAccountingMode: effectiveNoiseMode,
  });

  // Bounded worst-case corner evaluation
  const worstCase = computeWorstCaseCorners({
    candidate,
    sweepConfig: tolSweepConfig,
    modelMap,
    activeEntries,
    centerValues,
    nominalSnapshot: analysisBaseSnapshot,
    sensitivity,
    maxExhaustiveParams: config.worstCaseMaxExhaustiveParams ?? DEFAULT_WORST_CASE_EXHAUSTIVE_LIMIT,
    physicalTempK,
    referenceTempK,
    noiseAccountingMode: effectiveNoiseMode,
  });

  // Yield summary (invalid samples strictly excluded from denominator)
  const perCriterion: YieldCriterionResult[] = enabledCriteria.map((crit, idx) => {
    const cnt = critCounts[idx];
    return {
      criterionId: crit.id,
      label: crit.label,
      metric: crit.metric,
      operator: crit.operator,
      threshold: crit.threshold,
      unit: crit.unit,
      evaluatedCount: cnt.evaluatedCount,
      passCount: cnt.passCount,
      failCount: cnt.failCount,
      unavailableCount: cnt.unavailableCount,
      passRatePct:
        cnt.evaluatedCount > 0 ? (cnt.passCount / cnt.evaluatedCount) * 100 : null,
    };
  });

  const yieldResult: YieldResult = {
    totalSamples: config.sampleCount,
    validSamples: validSampleCount,
    invalidSamples: invalidSampleCount,
    passingSamples: enabledCriteria.length > 0 ? passingSamples : validSampleCount,
    failingSamples: enabledCriteria.length > 0 ? failingSamples : 0,
    estimatedYieldPct:
      validSampleCount === 0
        ? null
        : enabledCriteria.length === 0
        ? 100
        : (passingSamples / validSampleCount) * 100,
    enabledCriteriaCount: enabledCriteria.length,
    perCriterion,
    assumptionsNote:
      'Statistical estimate conditional on configured distributions, tolerances, seed, and finite sample count. Invalid samples are excluded from the valid-sample denominator and reported separately.',
  };

  if (invalidSampleCount > 0) {
    warnings.push(
      `${invalidSampleCount} of ${config.sampleCount} sampled configuration(s) were invalid or singular and excluded from statistics and yield denominators.`
    );
  }
  if (nominalSnapshot.returnLossIsInfinite) {
    warnings.push(
      'Nominal return loss is infinite (exact ideal match |Γ| ≤ 1e−12); RL statistical mean/std exclude non-finite samples and local RL sensitivity is unavailable.'
    );
  }

  const topSensitivities = [...sensitivity]
    .filter((s) => s.available && s.normalizedSensitivity !== null)
    .sort((a, b) => Math.abs(b.normalizedSensitivity!) - Math.abs(a.normalizedSensitivity!))
    .slice(0, 12);

  const reportSummary: ToleranceReportSummary = {
    seed: config.seed,
    sampleCountRequested: config.sampleCount,
    validSampleCount,
    invalidSampleCount,
    invalidReasonCounts,
    noiseAccountingMode: effectiveNoiseMode,
    physicalTempK,
    configuredEntries: config.entries.map((e) => {
      const pref = preferredValueSelections.find(
        (p) => p.elementId === e.elementId && p.parameter === e.target.field
      );
      return {
        elementLabel: e.elementLabel,
        parameter: e.target.field,
        nominalValue: e.nominalValue,
        unit: e.unit,
        toleranceSummary: e.enabled ? formatToleranceSpecSummary(e.tolerance, e.unit) : 'Disabled (fixed)',
        distributionSummary: formatDistributionSummary(e.distribution),
        eSeriesSummary: pref
          ? `${pref.series} → ${pref.selectedValue.toPrecision(4)} ${pref.unit} (${pref.relativeDeviationPct >= 0 ? '+' : ''}${pref.relativeDeviationPct.toFixed(2)}%${pref.usedAsCenter ? ', centered' : ', reference only'})`
          : null,
      };
    }),
    preferredValues: preferredValueSelections,
    statistics: TOLERANCE_METRIC_KEYS.map((m) => statistics[m]),
    worstCase,
    topSensitivities,
    yield: yieldResult,
    invalidDiagnosticsSample: invalidDiagnostics.slice(0, 15),
    assumptions: TOLERANCE_ASSUMPTIONS,
    limitations: TOLERANCE_LIMITATIONS,
  };

  return {
    ok: true,
    errors: [],
    warnings,
    config,
    seedUsed: config.seed,
    sampleCountRequested: config.sampleCount,
    sweepPointsUsed: config.sweepPoints,
    validSampleCount,
    invalidSampleCount,
    noiseAccountingMode: effectiveNoiseMode,
    physicalTempK,
    nominalMetrics: nominalSnapshot.values,
    nominalReturnLossIsInfinite: nominalSnapshot.returnLossIsInfinite,
    preferredValueSelections,
    statistics,
    histograms,
    worstCase,
    sensitivity,
    yield: yieldResult,
    invalidDiagnostics,
    invalidReasonCounts,
    assumptions: TOLERANCE_ASSUMPTIONS,
    limitations: TOLERANCE_LIMITATIONS,
    reportSummary,
  };
}

// ── Versioned v3 JSON Export & Backward-Compatible v1/v2/v3 Import ──

/**
 * Exports a matching network design using `mogedlab-matching-design/v3`,
 * extending v2 with optional tolerance configuration only (never persisting
 * large Monte Carlo result arrays).
 */
export function exportMatchingDesignV3Json(params: {
  candidate: MatchingNetworkCandidate;
  componentModels: MatchingElementModelMap;
  physicalTempK?: number;
  referenceTempK?: number;
  toleranceConfig?: ToleranceAnalysisConfig | null;
}): string {
  const payload: MatchingDesignExportV3 = {
    schema: 'mogedlab-matching-design/v3',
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
    notes: params.candidate.notes,
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Imports v1, v2, or v3 matching design JSON automatically.
 * Never reinterprets v1/v2 fields; validates optional v3 toleranceConfig strictly.
 */
export function importMatchingDesignV1V2V3Json(rawJson: string): {
  ok: boolean;
  schemaVersion?: 'v1' | 'v2' | 'v3';
  error?: string;
  candidate?: MatchingNetworkCandidate;
  componentModels?: MatchingElementModelMap;
  physicalTempK?: number;
  referenceTempK?: number;
  toleranceConfig?: ToleranceAnalysisConfig | null;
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

  if (obj.schema === 'mogedlab-matching-design/v1' || obj.schema === 'mogedlab-matching-design/v2') {
    const legacy = importMatchingDesignAutoJson(rawJson);
    if (!legacy.ok) return { ok: false, error: legacy.error };
    return {
      ...legacy,
      toleranceConfig: null,
    };
  }

  if (obj.schema !== 'mogedlab-matching-design/v3') {
    return {
      ok: false,
      error: `Unsupported matching design schema "${String(obj.schema)}". Expected v1, v2, or v3.`,
    };
  }

  const v3 = obj as unknown as MatchingDesignExportV3;
  // Reuse v2/v1 structural & passive element validator via synthetic v2 envelope
  const v2Envelope: MatchingDesignExportV2 = {
    schema: 'mogedlab-matching-design/v2',
    exportedAtIso: v3.exportedAtIso,
    label: v3.label,
    family: v3.family,
    topology: v3.topology,
    responseKind: v3.responseKind,
    centerFrequencyHz: v3.centerFrequencyHz,
    referenceImpedanceOhm: v3.referenceImpedanceOhm,
    sourceImpedance: v3.sourceImpedance,
    loadImpedance: v3.loadImpedance,
    elements: v3.elements,
    componentModels: v3.componentModels,
    physicalTempK: v3.physicalTempK,
    referenceTempK: v3.referenceTempK,
    notes: v3.notes,
  };
  const baseRes = importMatchingDesignAutoJson(JSON.stringify(v2Envelope));
  if (!baseRes.ok || !baseRes.candidate) {
    return { ok: false, error: baseRes.error };
  }

  let toleranceConfig: ToleranceAnalysisConfig | null = null;
  if (v3.toleranceConfig !== undefined && v3.toleranceConfig !== null) {
    const val = validateToleranceConfig(v3.toleranceConfig, baseRes.candidate);
    if (!val.ok) {
      return {
        ok: false,
        error: `Invalid toleranceConfig in v3 design: ${val.errors.join(' ')}`,
      };
    }
    toleranceConfig = v3.toleranceConfig;
  }

  return {
    ok: true,
    schemaVersion: 'v3',
    candidate: baseRes.candidate,
    componentModels: baseRes.componentModels ?? {},
    physicalTempK: baseRes.physicalTempK ?? STANDARD_NOISE_TEMP_K,
    referenceTempK: baseRes.referenceTempK ?? STANDARD_NOISE_TEMP_K,
    toleranceConfig,
  };
}

// Re-export untouched legacy helpers for convenience without duplicating code
export { exportMatchingDesignV2Json, importMatchingDesignJson };
export type { MatchingDesignExportV1 };
