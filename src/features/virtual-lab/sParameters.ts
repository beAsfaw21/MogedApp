import type {
  ComplexNumber,
  FrequencySweepConfig,
} from '../../types/virtualLabComplexImpedance';
import type { StabilityReportData } from '../../types/virtualLabStability';
import type { GainReportData } from '../../types/virtualLabGain';
import { SPEED_OF_LIGHT_M_PER_S } from '../../types/virtualLabTransmissionLine';
import type {
  SParameterScalarMetrics,
  TouchstoneImportMetadata,
  TwoPortAbcdParameters,
  TwoPortCascadeResult,
  TwoPortConversionResult,
  TwoPortDataset,
  TwoPortDatasetDiagnostics,
  TwoPortDerivedMetrics,
  TwoPortFrequencyPoint,
  TwoPortPointDiagnostics,
  TwoPortPreset,
  TwoPortReportData,
  TwoPortSParameters,
  TwoPortStageConfig,
} from '../../types/virtualLabSParameters';
import type { NoiseParameterReportData } from '../../types/virtualLabNoiseParameters';
import type { CascadedNoiseReportData } from '../../types/virtualLabCascadedNoise';
import {
  complex,
  complexAdd,
  complexConj,
  complexDiv,
  complexMag,
  complexMul,
  complexPhaseDeg,
  complexPhaseRad,
  complexSub,
  formatFrequencyHz,
  generateFrequencyGrid,
  isComplexFinite,
} from './complexImpedance';

const TWO_PI = 2 * Math.PI;
const SINGULARITY_TOL = 1e-12;
const RECIPROCITY_TOL = 1e-6;
const PASSIVITY_TOL = 1e-6;
const LOSSLESS_TOL = 1e-6;
const GROUP_DELAY_MIN_MAG = 1e-9;
const GROUP_DELAY_STEP_WARN_RAD = Math.PI / 2;

export const TWO_PORT_CONVENTIONS_NOTE =
  'Equal positive real reference impedance Z0 > 0 Ω at both ports. Standard ABCD cascade convention: [V1; I1] = [A B; C D] · [V2; I2] with I1 entering Port 1 and I2 leaving Port 2 (B in Ω, C in S). Cascading multiplies ABCD matrices in stage order: T_total = T1 · T2 · … · Tn.';

export const TWO_PORT_PROPERTY_DISTINCTIONS: TwoPortDatasetDiagnostics['propertyDistinctions'] = [
  {
    property: 'Reciprocity',
    definition: 'S21 = S12 (equivalently AD − BC = 1 for equal Z0). Passive RLC and transmission-line networks are reciprocal; isolators and amplifiers are generally non-reciprocal.',
  },
  {
    property: 'Passivity',
    definition: 'I − S†S is positive semidefinite (min eigenvalue ≥ 0). The network cannot generate net RF power for any passive excitation.',
  },
  {
    property: 'Losslessness',
    definition: 'S†S = I (unitary scattering matrix). Every lossless network is passive, but a passive lossy network (e.g., attenuator or resistor) is NOT lossless.',
  },
  {
    property: 'Stability',
    definition: 'Distinct from passivity: unconditional/conditional stability requires Rollett K–Δ or μ-factor conditions across source/load terminations. Passivity alone is never reported here as a full RF stability proof.',
  },
];

// ── Pure Complex Two-Port Helpers ────────────────────────────────────

function isSParamsFinite(s: TwoPortSParameters): boolean {
  return (
    isComplexFinite(s.s11) &&
    isComplexFinite(s.s12) &&
    isComplexFinite(s.s21) &&
    isComplexFinite(s.s22)
  );
}

function isAbcdFinite(t: TwoPortAbcdParameters): boolean {
  return (
    isComplexFinite(t.a) &&
    isComplexFinite(t.b) &&
    isComplexFinite(t.c) &&
    isComplexFinite(t.d)
  );
}

function computeScalarMetrics(value: ComplexNumber): SParameterScalarMetrics {
  const magnitude = complexMag(value);
  const phaseRad = complexPhaseRad(value);
  const phaseDeg = complexPhaseDeg(value);
  const magnitudeDb = magnitude > 1e-15 ? 20 * Math.log10(magnitude) : null;
  return { magnitude, magnitudeDb, phaseRad, phaseDeg };
}

/**
 * Computes scalar magnitudes, phases (rad & deg), return losses, forward/reverse
 * gains, and insertion loss from complex two-port S-parameters.
 */
export function computeTwoPortMetrics(s: TwoPortSParameters): TwoPortDerivedMetrics {
  const s11 = computeScalarMetrics(s.s11);
  const s12 = computeScalarMetrics(s.s12);
  const s21 = computeScalarMetrics(s.s21);
  const s22 = computeScalarMetrics(s.s22);

  const calcReturnLoss = (mag: number): number | null => {
    if (mag > 1 + 1e-9) return null;
    if (mag <= 1e-12) return Number.POSITIVE_INFINITY;
    return -20 * Math.log10(Math.min(1, mag));
  };

  const forwardGainDb = s21.magnitude > 1e-15 ? 20 * Math.log10(s21.magnitude) : null;
  const reverseGainDb = s12.magnitude > 1e-15 ? 20 * Math.log10(s12.magnitude) : null;
  const insertionLossDb =
    s21.magnitude <= 1e-15 ? Number.POSITIVE_INFINITY : -20 * Math.log10(s21.magnitude);

  return {
    s11,
    s12,
    s21,
    s22,
    returnLossInDb: calcReturnLoss(s11.magnitude),
    returnLossOutDb: calcReturnLoss(s22.magnitude),
    forwardGainDb,
    reverseGainDb,
    insertionLossDb,
  };
}

// ── Pointwise Reciprocity, Passivity & Losslessness Diagnostics ──────

/**
 * Evaluates reciprocity (|S21 − S12|), exact Hermitian passivity
 * (min eigenvalue of I − S†S), and losslessness (||I − S†S||_F).
 * Does NOT equate passivity with full RF stability.
 */
export function evaluatePointDiagnostics(s: TwoPortSParameters): TwoPortPointDiagnostics {
  const reciprocityDelta = complexMag(complexSub(s.s21, s.s12));
  const isReciprocal = reciprocityDelta <= RECIPROCITY_TOL;

  // Compute Hermitian matrix M = I − S†S
  // (S†S)_11 = |S11|² + |S21|²
  // (S†S)_22 = |S12|² + |S22|²
  // (S†S)_12 = S11* S12 + S21* S22
  const s11Sq = s.s11.re * s.s11.re + s.s11.im * s.s11.im;
  const s21Sq = s.s21.re * s.s21.re + s.s21.im * s.s21.im;
  const s12Sq = s.s12.re * s.s12.re + s.s12.im * s.s12.im;
  const s22Sq = s.s22.re * s.s22.re + s.s22.im * s.s22.im;

  const m11 = 1 - (s11Sq + s21Sq);
  const m22 = 1 - (s12Sq + s22Sq);
  const cross = complexAdd(
    complexMul(complexConj(s.s11), s.s12),
    complexMul(complexConj(s.s21), s.s22)
  );
  const m12Mag = complexMag(cross);

  // Exact smallest eigenvalue of 2×2 Hermitian matrix M
  const diff = m11 - m22;
  const disc = Math.sqrt(diff * diff + 4 * m12Mag * m12Mag);
  const minPassivityEigenvalue = 0.5 * (m11 + m22 - disc);
  const isPassive = minPassivityEigenvalue >= -PASSIVITY_TOL;

  // Frobenius norm of I − S†S measures deviation from unitary/lossless scattering
  const losslessnessResidual = Math.sqrt(m11 * m11 + m22 * m22 + 2 * m12Mag * m12Mag);
  const isLossless = losslessnessResidual <= LOSSLESS_TOL;

  return {
    isReciprocal,
    reciprocityDelta,
    isPassive,
    minPassivityEigenvalue,
    isLossless,
    losslessnessResidual,
    stabilityStatus: 'not-evaluated',
  };
}

// ── Exact S ↔ ABCD Conversion (Equal Real Positive Z0) ───────────────

/**
 * Converts two-port S-parameters to ABCD transmission parameters assuming
 * equal strictly positive real reference impedance Z0 > 0 Ω at both ports:
 *
 *   A = ((1 + S11)(1 − S22) + S12·S21) / (2·S21)
 *   B = Z0 · ((1 + S11)(1 + S22) − S12·S21) / (2·S21)
 *   C = ((1 − S11)(1 − S22) − S12·S21) / (2·Z0·S21)
 *   D = ((1 − S11)(1 + S22) + S12·S21) / (2·S21)
 *
 * Explicitly reports a singularity when |S21| → 0.
 */
export function sToAbcd(
  s: TwoPortSParameters,
  referenceImpedanceOhm: number
): TwoPortConversionResult<TwoPortAbcdParameters> {
  if (!Number.isFinite(referenceImpedanceOhm) || referenceImpedanceOhm <= 0) {
    return {
      ok: false,
      singular: false,
      error: 'Reference impedance Z0 must be a finite strictly positive real resistance (> 0 Ω).',
      warnings: [],
    };
  }
  if (!isSParamsFinite(s)) {
    return {
      ok: false,
      singular: false,
      error: 'All S-parameters (S11, S12, S21, S22) must contain finite complex values.',
      warnings: [],
    };
  }

  const twoS21 = complexMul(complex(2, 0), s.s21);
  if (complexMag(twoS21) <= 2 * SINGULARITY_TOL) {
    return {
      ok: false,
      singular: true,
      error: 'S-to-ABCD singularity: S21 ≈ 0 (zero forward transmission yields division by zero).',
      warnings: [],
    };
  }

  const one = complex(1, 0);
  const onePlusS11 = complexAdd(one, s.s11);
  const oneMinusS11 = complexSub(one, s.s11);
  const onePlusS22 = complexAdd(one, s.s22);
  const oneMinusS22 = complexSub(one, s.s22);
  const s12s21 = complexMul(s.s12, s.s21);
  const z0 = complex(referenceImpedanceOhm, 0);
  const twoZ0S21 = complexMul(twoS21, z0);

  const a = complexDiv(complexAdd(complexMul(onePlusS11, oneMinusS22), s12s21), twoS21);
  const b = complexDiv(
    complexMul(z0, complexSub(complexMul(onePlusS11, onePlusS22), s12s21)),
    twoS21
  );
  const c = complexDiv(complexSub(complexMul(oneMinusS11, oneMinusS22), s12s21), twoZ0S21);
  const d = complexDiv(complexAdd(complexMul(oneMinusS11, onePlusS22), s12s21), twoS21);

  if (!a || !b || !c || !d || !isAbcdFinite({ a, b, c, d })) {
    return {
      ok: false,
      singular: true,
      error: 'S-to-ABCD conversion overflowed or encountered a numerical singularity.',
      warnings: [],
    };
  }

  return { ok: true, singular: false, value: { a, b, c, d }, warnings: [] };
}

/**
 * Inverse conversion from ABCD transmission parameters to two-port S-parameters
 * using the exact same cascade convention and equal positive real Z0 > 0 Ω:
 *
 *   Δ = A + B/Z0 + C·Z0 + D
 *   S11 = (A + B/Z0 − C·Z0 − D) / Δ
 *   S12 = 2·(A·D − B·C) / Δ
 *   S21 = 2 / Δ
 *   S22 = (−A + B/Z0 − C·Z0 + D) / Δ
 *
 * Explicitly reports a singularity when |Δ| → 0.
 */
export function abcdToS(
  t: TwoPortAbcdParameters,
  referenceImpedanceOhm: number
): TwoPortConversionResult<TwoPortSParameters> {
  if (!Number.isFinite(referenceImpedanceOhm) || referenceImpedanceOhm <= 0) {
    return {
      ok: false,
      singular: false,
      error: 'Reference impedance Z0 must be a finite strictly positive real resistance (> 0 Ω).',
      warnings: [],
    };
  }
  if (!isAbcdFinite(t)) {
    return {
      ok: false,
      singular: false,
      error: 'All ABCD parameters (A, B, C, D) must contain finite complex values.',
      warnings: [],
    };
  }

  const z0 = complex(referenceImpedanceOhm, 0);
  const bOverZ0 = complexDiv(t.b, z0);
  if (!bOverZ0) {
    return {
      ok: false,
      singular: true,
      error: 'ABCD-to-S singularity normalizing B / Z0.',
      warnings: [],
    };
  }
  const cTimesZ0 = complexMul(t.c, z0);

  const delta = complexAdd(complexAdd(t.a, bOverZ0), complexAdd(cTimesZ0, t.d));
  if (complexMag(delta) <= SINGULARITY_TOL) {
    return {
      ok: false,
      singular: true,
      error: 'ABCD-to-S singularity: Δ = A + B/Z0 + C·Z0 + D ≈ 0.',
      warnings: [],
    };
  }

  const negA = complex(-t.a.re, -t.a.im);
  const s11Num = complexSub(complexSub(complexAdd(t.a, bOverZ0), cTimesZ0), t.d);
  const det = complexSub(complexMul(t.a, t.d), complexMul(t.b, t.c));
  const s12Num = complexMul(complex(2, 0), det);
  const s21Num = complex(2, 0);
  const s22Num = complexAdd(complexSub(complexAdd(negA, bOverZ0), cTimesZ0), t.d);

  const s11 = complexDiv(s11Num, delta);
  const s12 = complexDiv(s12Num, delta);
  const s21 = complexDiv(s21Num, delta);
  const s22 = complexDiv(s22Num, delta);

  if (!s11 || !s12 || !s21 || !s22 || !isSParamsFinite({ s11, s12, s21, s22 })) {
    return {
      ok: false,
      singular: true,
      error: 'ABCD-to-S conversion overflowed or hit a numerical singularity.',
      warnings: [],
    };
  }

  return { ok: true, singular: false, value: { s11, s12, s21, s22 }, warnings: [] };
}

/** Complex 2×2 ABCD matrix multiplication: T_total = T1 · T2. */
export function multiplyAbcdMatrices(
  t1: TwoPortAbcdParameters,
  t2: TwoPortAbcdParameters
): TwoPortAbcdParameters {
  return {
    a: complexAdd(complexMul(t1.a, t2.a), complexMul(t1.b, t2.c)),
    b: complexAdd(complexMul(t1.a, t2.b), complexMul(t1.b, t2.d)),
    c: complexAdd(complexMul(t1.c, t2.a), complexMul(t1.d, t2.c)),
    d: complexAdd(complexMul(t1.c, t2.b), complexMul(t1.d, t2.d)),
  };
}

// ── Phase Unwrapping & Group Delay ───────────────────────────────────

function unwrapPhaseArray(
  phasesRad: ReadonlyArray<number | null>
): Array<number | null> {
  const out: Array<number | null> = new Array(phasesRad.length).fill(null);
  let prevUnwrapped: number | null = null;
  for (let i = 0; i < phasesRad.length; i += 1) {
    const p = phasesRad[i];
    if (p === null || !Number.isFinite(p)) {
      prevUnwrapped = null;
      continue;
    }
    if (prevUnwrapped === null) {
      out[i] = p;
      prevUnwrapped = p;
    } else {
      let delta = p - prevUnwrapped;
      while (delta > Math.PI) delta -= TWO_PI;
      while (delta < -Math.PI) delta += TWO_PI;
      const next: number = prevUnwrapped + delta;
      out[i] = next;
      prevUnwrapped = next;
    }
  }
  return out;
}

function computeGroupDelayArray(
  frequenciesHz: readonly number[],
  unwrappedPhasesRad: ReadonlyArray<number | null>,
  magnitudes: readonly number[]
): { delays: Array<number | null>; largeJumpWarnings: number } {
  const n = frequenciesHz.length;
  const delays: Array<number | null> = new Array(n).fill(null);
  let largeJumpWarnings = 0;

  if (n < 2) return { delays, largeJumpWarnings };

  for (let i = 0; i < n; i += 1) {
    const pCur = unwrappedPhasesRad[i];
    if (pCur === null || magnitudes[i] <= GROUP_DELAY_MIN_MAG) continue;

    // Prefer central difference for interior points, one-sided at boundaries
    let left = i - 1;
    let right = i + 1;
    const hasLeft =
      left >= 0 &&
      unwrappedPhasesRad[left] !== null &&
      magnitudes[left] > GROUP_DELAY_MIN_MAG &&
      frequenciesHz[i] > frequenciesHz[left];
    const hasRight =
      right < n &&
      unwrappedPhasesRad[right] !== null &&
      magnitudes[right] > GROUP_DELAY_MIN_MAG &&
      frequenciesHz[right] > frequenciesHz[i];

    if (hasLeft && hasRight) {
      const dPhi = unwrappedPhasesRad[right]! - unwrappedPhasesRad[left]!;
      const df = frequenciesHz[right] - frequenciesHz[left];
      if (Math.abs(unwrappedPhasesRad[right]! - pCur) > GROUP_DELAY_STEP_WARN_RAD ||
          Math.abs(pCur - unwrappedPhasesRad[left]!) > GROUP_DELAY_STEP_WARN_RAD) {
        largeJumpWarnings += 1;
      }
      if (df > 0 && Number.isFinite(dPhi)) {
        delays[i] = -dPhi / (TWO_PI * df);
      }
    } else if (hasRight) {
      const dPhi = unwrappedPhasesRad[right]! - pCur;
      const df = frequenciesHz[right] - frequenciesHz[i];
      if (Math.abs(dPhi) > GROUP_DELAY_STEP_WARN_RAD) largeJumpWarnings += 1;
      if (df > 0 && Number.isFinite(dPhi)) {
        delays[i] = -dPhi / (TWO_PI * df);
      }
    } else if (hasLeft) {
      const dPhi = pCur - unwrappedPhasesRad[left]!;
      const df = frequenciesHz[i] - frequenciesHz[left];
      if (Math.abs(dPhi) > GROUP_DELAY_STEP_WARN_RAD) largeJumpWarnings += 1;
      if (df > 0 && Number.isFinite(dPhi)) {
        delays[i] = -dPhi / (TWO_PI * df);
      }
    }
  }

  return { delays, largeJumpWarnings };
}

// ── Dataset Builder & Validator ──────────────────────────────────────

/**
 * Validates and constructs a full TwoPortDataset from raw (frequency, S-matrix) points,
 * computing scalar metrics, ABCD matrices, phase unwrapping, group delay, and diagnostics.
 */
export function buildTwoPortDataset(params: {
  id: string;
  name: string;
  description: string;
  referenceImpedanceOhm: number;
  sourceKind: 'ideal-model' | 'custom-table' | 'imported-touchstone';
  equationsNote: string;
  importedMetadata?: TouchstoneImportMetadata;
  rawPoints: ReadonlyArray<{ frequencyHz: number; sParams: TwoPortSParameters }>;
}): TwoPortDataset {
  const {
    id,
    name,
    description,
    referenceImpedanceOhm,
    sourceKind,
    equationsNote,
    importedMetadata,
    rawPoints,
  } = params;
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!Number.isFinite(referenceImpedanceOhm) || referenceImpedanceOhm <= 0) {
    errors.push('Reference impedance Z0 must be a finite strictly positive real resistance (> 0 Ω).');
  }
  if (rawPoints.length === 0) {
    errors.push('At least one frequency point is required to evaluate a two-port network.');
  }

  let hasFiniteValues = true;
  let isStrictlyIncreasingFrequency = true;
  let hasDuplicateFrequencies = false;
  const seenFreqs = new Set<number>();

  for (let i = 0; i < rawPoints.length; i += 1) {
    const pt = rawPoints[i];
    if (!Number.isFinite(pt.frequencyHz) || pt.frequencyHz <= 0) {
      hasFiniteValues = false;
      errors.push(`Invalid frequency at point ${i + 1}: must be finite and > 0 Hz.`);
    }
    if (!isSParamsFinite(pt.sParams)) {
      hasFiniteValues = false;
      errors.push(`Non-finite complex S-parameter at point ${i + 1} (${formatFrequencyHz(pt.frequencyHz)}).`);
    }
    if (seenFreqs.has(pt.frequencyHz)) {
      hasDuplicateFrequencies = true;
    }
    seenFreqs.add(pt.frequencyHz);
    if (i > 0 && pt.frequencyHz <= rawPoints[i - 1].frequencyHz) {
      isStrictlyIncreasingFrequency = false;
    }
  }

  if (hasDuplicateFrequencies) {
    errors.push('Duplicate frequency points detected; frequency grid must be unique.');
  }
  if (!isStrictlyIncreasingFrequency && rawPoints.length > 1) {
    errors.push('Frequency points must be ordered in strictly increasing order.');
  }

  const freqs = rawPoints.map((p) => p.frequencyHz);
  const s21Mags = rawPoints.map((p) =>
    isSParamsFinite(p.sParams) ? complexMag(p.sParams.s21) : 0
  );
  const s12Mags = rawPoints.map((p) =>
    isSParamsFinite(p.sParams) ? complexMag(p.sParams.s12) : 0
  );
  const rawS21Phases = rawPoints.map((p, i) =>
    isSParamsFinite(p.sParams) && s21Mags[i] > GROUP_DELAY_MIN_MAG
      ? complexPhaseRad(p.sParams.s21)
      : null
  );
  const rawS12Phases = rawPoints.map((p, i) =>
    isSParamsFinite(p.sParams) && s12Mags[i] > GROUP_DELAY_MIN_MAG
      ? complexPhaseRad(p.sParams.s12)
      : null
  );

  const canUnwrap = isStrictlyIncreasingFrequency && !hasDuplicateFrequencies && rawPoints.length >= 2;
  const unwrapped21 = canUnwrap ? unwrapPhaseArray(rawS21Phases) : rawS21Phases;
  const unwrapped12 = canUnwrap ? unwrapPhaseArray(rawS12Phases) : rawS12Phases;
  const gd21 = canUnwrap
    ? computeGroupDelayArray(freqs, unwrapped21, s21Mags)
    : { delays: new Array<number | null>(rawPoints.length).fill(null), largeJumpWarnings: 0 };
  const gd12 = canUnwrap
    ? computeGroupDelayArray(freqs, unwrapped12, s12Mags)
    : { delays: new Array<number | null>(rawPoints.length).fill(null), largeJumpWarnings: 0 };

  let conversionSingularityCount = 0;
  let allReciprocal = rawPoints.length > 0;
  let allPassive = rawPoints.length > 0;
  let allLossless = rawPoints.length > 0;
  let groupDelayValidCount = 0;

  const points: TwoPortFrequencyPoint[] = rawPoints.map((raw, i) => {
    const ptWarnings: string[] = [];
    const finitePt = isSParamsFinite(raw.sParams);
    const metrics = finitePt
      ? computeTwoPortMetrics(raw.sParams)
      : computeTwoPortMetrics({
          s11: complex(0, 0),
          s12: complex(0, 0),
          s21: complex(0, 0),
          s22: complex(0, 0),
        });
    const ptDiag = finitePt
      ? evaluatePointDiagnostics(raw.sParams)
      : {
          isReciprocal: false,
          reciprocityDelta: Number.NaN,
          isPassive: false,
          minPassivityEigenvalue: Number.NaN,
          isLossless: false,
          losslessnessResidual: Number.NaN,
          stabilityStatus: 'not-evaluated' as const,
        };

    if (!ptDiag.isReciprocal) allReciprocal = false;
    if (!ptDiag.isPassive) allPassive = false;
    if (!ptDiag.isLossless) allLossless = false;

    const abcdRes = sToAbcd(raw.sParams, referenceImpedanceOhm);
    let abcd: TwoPortAbcdParameters | null = null;
    let abcdError: string | undefined;
    let abcdSingular = false;
    if (abcdRes.ok) {
      abcd = abcdRes.value;
    } else {
      abcdError = abcdRes.error;
      abcdSingular = abcdRes.singular;
      if (abcdRes.singular) conversionSingularityCount += 1;
      ptWarnings.push(abcdRes.error);
    }

    if (gd21.delays[i] !== null) groupDelayValidCount += 1;

    return {
      frequencyHz: raw.frequencyHz,
      sParams: raw.sParams,
      abcd,
      abcdError,
      abcdSingular,
      metrics,
      unwrappedS21PhaseRad: unwrapped21[i] ?? null,
      unwrappedS12PhaseRad: unwrapped12[i] ?? null,
      groupDelay21Sec: gd21.delays[i] ?? null,
      groupDelay12Sec: gd12.delays[i] ?? null,
      diagnostics: ptDiag,
      warnings: ptWarnings,
    };
  });

  if (conversionSingularityCount > 0) {
    warnings.push(
      `ABCD conversion singular at ${conversionSingularityCount} frequency point${conversionSingularityCount === 1 ? '' : 's'} (S21 ≈ 0).`
    );
  }
  if (gd21.largeJumpWarnings > 0) {
    warnings.push(
      `Phase changes by more than 90° between adjacent points at ${gd21.largeJumpWarnings} interval(s); increase sweep points for more reliable group delay.`
    );
  }
  if (!allPassive && hasFiniteValues) {
    warnings.push(
      'One or more points fail the passive matrix check (I − S†S has negative eigenvalue), indicating active/gain behavior or non-passive data.'
    );
  }

  return {
    id,
    name,
    description,
    referenceImpedanceOhm,
    sourceKind,
    equationsNote,
    ...(importedMetadata ? { importedMetadata } : {}),
    points,
    diagnostics: {
      isValid: errors.length === 0,
      hasFiniteValues,
      isStrictlyIncreasingFrequency,
      hasDuplicateFrequencies,
      conversionSingularityCount,
      allReciprocal,
      allPassive,
      allLossless,
      groupDelayValidCount,
      groupDelayPhaseJumpWarnings: gd21.largeJumpWarnings,
      stabilityNote:
        'Stability (Rollett K–Δ / μ-factor) is NOT evaluated in this module and must never be inferred from passivity alone.',
      propertyDistinctions: TWO_PORT_PROPERTY_DISTINCTIONS,
      errors,
      warnings,
    },
  };
}

// ── Analytical Two-Port Stage Generators ─────────────────────────────

export function evaluateStageSParameters(
  stage: TwoPortStageConfig,
  frequencyHz: number
): TwoPortConversionResult<TwoPortSParameters> {
  const z0 = stage.referenceImpedanceOhm;
  if (!Number.isFinite(z0) || z0 <= 0) {
    return {
      ok: false,
      singular: false,
      error: `${stage.name}: reference impedance Z0 must be > 0 Ω.`,
      warnings: [],
    };
  }

  switch (stage.modelKind) {
    case 'matched-through':
      return {
        ok: true,
        singular: false,
        value: {
          s11: complex(0, 0),
          s12: complex(1, 0),
          s21: complex(1, 0),
          s22: complex(0, 0),
        },
        warnings: [],
      };

    case 'ideal-attenuator': {
      const attDb = stage.attenuationDb ?? 0;
      if (!Number.isFinite(attDb) || attDb < 0) {
        return {
          ok: false,
          singular: false,
          error: `${stage.name}: attenuation must be finite and ≥ 0 dB.`,
          warnings: [],
        };
      }
      const k = Math.pow(10, -attDb / 20);
      return {
        ok: true,
        singular: false,
        value: {
          s11: complex(0, 0),
          s12: complex(k, 0),
          s21: complex(k, 0),
          s22: complex(0, 0),
        },
        warnings: [],
      };
    }

    case 'series-resistor': {
      const r = stage.resistanceOhm ?? 0;
      if (!Number.isFinite(r) || r < 0) {
        return {
          ok: false,
          singular: false,
          error: `${stage.name}: series resistance R must be finite and ≥ 0 Ω.`,
          warnings: [],
        };
      }
      return abcdToS(
        {
          a: complex(1, 0),
          b: complex(r, 0),
          c: complex(0, 0),
          d: complex(1, 0),
        },
        z0
      );
    }

    case 'shunt-capacitor': {
      const c = stage.capacitanceF ?? 0;
      if (!Number.isFinite(c) || c <= 0) {
        return {
          ok: false,
          singular: false,
          error: `${stage.name}: shunt capacitance C must be finite and > 0 F.`,
          warnings: [],
        };
      }
      const yc = complex(0, TWO_PI * frequencyHz * c);
      return abcdToS(
        {
          a: complex(1, 0),
          b: complex(0, 0),
          c: yc,
          d: complex(1, 0),
        },
        z0
      );
    }

    case 'series-inductor': {
      const l = stage.inductanceH ?? 0;
      if (!Number.isFinite(l) || l <= 0) {
        return {
          ok: false,
          singular: false,
          error: `${stage.name}: series inductance L must be finite and > 0 H.`,
          warnings: [],
        };
      }
      const zl = complex(0, TWO_PI * frequencyHz * l);
      return abcdToS(
        {
          a: complex(1, 0),
          b: zl,
          c: complex(0, 0),
          d: complex(1, 0),
        },
        z0
      );
    }

    case 'transmission-line': {
      const zc = stage.lineImpedanceOhm ?? z0;
      const lengthM = stage.lineLengthM ?? 0;
      const vf = stage.velocityFactor ?? 0.66;
      if (!Number.isFinite(zc) || zc <= 0) {
        return {
          ok: false,
          singular: false,
          error: `${stage.name}: line impedance Zc must be finite and > 0 Ω.`,
          warnings: [],
        };
      }
      if (!Number.isFinite(lengthM) || lengthM < 0) {
        return {
          ok: false,
          singular: false,
          error: `${stage.name}: line length must be finite and ≥ 0 m.`,
          warnings: [],
        };
      }
      if (!Number.isFinite(vf) || vf <= 0 || vf > 1) {
        return {
          ok: false,
          singular: false,
          error: `${stage.name}: velocity factor must be in (0, 1].`,
          warnings: [],
        };
      }
      const vp = vf * SPEED_OF_LIGHT_M_PER_S;
      const beta = (TWO_PI * frequencyHz) / vp;
      const theta = beta * lengthM;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      return abcdToS(
        {
          a: complex(cosT, 0),
          b: complex(0, zc * sinT),
          c: complex(0, sinT / zc),
          d: complex(cosT, 0),
        },
        z0
      );
    }

    case 'constant-s': {
      if (!stage.constantS || !isSParamsFinite(stage.constantS)) {
        return {
          ok: false,
          singular: false,
          error: `${stage.name}: constant S-parameters must have finite real and imaginary values.`,
          warnings: [],
        };
      }
      return { ok: true, singular: false, value: stage.constantS, warnings: [] };
    }

    case 'custom-dataset':
    case 'imported-touchstone':
      return {
        ok: false,
        singular: false,
        error: 'Discrete S-parameter datasets must be evaluated via buildTwoPortDatasetFromStage.',
        warnings: [],
      };
  }
}

function getStageEquationsNote(stage: TwoPortStageConfig): string {
  switch (stage.modelKind) {
    case 'matched-through':
      return 'Ideal matched through: S11 = S22 = 0, S21 = S12 = 1 (A = D = 1, B = C = 0).';
    case 'ideal-attenuator':
      return `Ideal matched attenuator (${stage.attenuationDb ?? 0} dB): S11 = S22 = 0, S21 = S12 = 10^(−A/20).`;
    case 'series-resistor':
      return `Ideal series resistor (R = ${stage.resistanceOhm ?? 0} Ω): A = D = 1, B = R, C = 0.`;
    case 'shunt-capacitor':
      return `Ideal shunt capacitor (C = ${((stage.capacitanceF ?? 0) * 1e12).toFixed(2)} pF): A = D = 1, B = 0, C = j2πfC.`;
    case 'series-inductor':
      return `Ideal series inductor (L = ${((stage.inductanceH ?? 0) * 1e9).toFixed(2)} nH): A = D = 1, B = j2πfL, C = 0.`;
    case 'transmission-line':
      return `Ideal lossless line (Zc = ${stage.lineImpedanceOhm ?? stage.referenceImpedanceOhm} Ω, l = ${stage.lineLengthM ?? 0} m, vf = ${stage.velocityFactor ?? 0.66}): A = D = cos(βl), B = jZc·sin(βl), C = j·sin(βl)/Zc.`;
    case 'constant-s':
      return 'User-configured constant complex S-matrix across the sweep.';
    case 'custom-dataset':
      return 'User-supplied discrete frequency-dependent S-parameter dataset (not measured commercial data).';
    case 'imported-touchstone':
      return stage.importedMetadata
        ? `Imported Touchstone v1 (.s2p) dataset "${stage.importedMetadata.filename}" (${stage.importedMetadata.originalFormat}, ${stage.importedMetadata.originalFrequencyUnit}, R=${stage.importedMetadata.referenceImpedanceOhm} Ω).`
        : 'Imported Touchstone v1 (.s2p) two-port S-parameter dataset.';
  }
}

export function buildTwoPortDatasetFromStage(
  stage: TwoPortStageConfig,
  sweepConfig: FrequencySweepConfig
): { ok: true; dataset: TwoPortDataset } | { ok: false; error: string } {
  if (stage.modelKind === 'custom-dataset' || stage.modelKind === 'imported-touchstone') {
    const rawPoints = stage.customPoints ?? [];
    const dataset = buildTwoPortDataset({
      id: stage.id,
      name: stage.name,
      description:
        stage.modelKind === 'imported-touchstone' && stage.importedMetadata
          ? `Imported from ${stage.importedMetadata.filename} (${stage.importedMetadata.originalFormat}, ${stage.importedMetadata.originalFrequencyUnit}, Z0=${stage.importedMetadata.referenceImpedanceOhm} Ω).`
          : 'User-supplied discrete S-parameter table.',
      referenceImpedanceOhm: stage.referenceImpedanceOhm,
      sourceKind: stage.modelKind === 'imported-touchstone' ? 'imported-touchstone' : 'custom-table',
      equationsNote: getStageEquationsNote(stage),
      importedMetadata: stage.importedMetadata,
      rawPoints,
    });
    if (!dataset.diagnostics.isValid) {
      return { ok: false, error: dataset.diagnostics.errors[0] ?? 'Invalid discrete dataset.' };
    }
    return { ok: true, dataset };
  }

  const grid = generateFrequencyGrid(sweepConfig);
  if (!grid.ok || !grid.value) {
    return { ok: false, error: grid.error ?? 'Invalid frequency sweep.' };
  }

  const rawPoints: Array<{ frequencyHz: number; sParams: TwoPortSParameters }> = [];
  for (const fHz of grid.value) {
    const res = evaluateStageSParameters(stage, fHz);
    if (!res.ok) {
      return { ok: false, error: res.error };
    }
    rawPoints.push({ frequencyHz: fHz, sParams: res.value });
  }

  const dataset = buildTwoPortDataset({
    id: stage.id,
    name: stage.name,
    description: getStageEquationsNote(stage),
    referenceImpedanceOhm: stage.referenceImpedanceOhm,
    sourceKind: 'ideal-model',
    equationsNote: getStageEquationsNote(stage),
    rawPoints,
  });

  return { ok: true, dataset };
}

// ── Cascaded Two-Port Evaluation (ABCD Multiplication) ───────────────

const FREQ_MATCH_REL_TOL = 1e-9;

function areFrequencyGridsCompatible(
  a: readonly TwoPortFrequencyPoint[],
  b: readonly TwoPortFrequencyPoint[]
): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    const fa = a[i].frequencyHz;
    const fb = b[i].frequencyHz;
    const tol = Math.max(1e-6, Math.abs(fa) * FREQ_MATCH_REL_TOL);
    if (Math.abs(fa - fb) > tol) return false;
  }
  return true;
}

/**
 * Cascades two or more validated two-port datasets in the exact supplied order:
 *   T_total(f) = T_1(f) · T_2(f) · … · T_n(f)
 *
 * Strictly requires:
 * - Equal positive real reference impedance Z0 across all stages.
 * - Matching frequency grids (no silent interpolation).
 * - Valid non-singular ABCD matrices at each point.
 */
export function cascadeTwoPortDatasets(
  datasets: readonly TwoPortDataset[],
  options?: { id?: string; name?: string }
): TwoPortCascadeResult {
  const assumptions: string[] = [
    TWO_PORT_CONVENTIONS_NOTE,
    'Cascading uses exact complex ABCD matrix multiplication (preserves reflection phase and multiple internal bounces).',
    'Never assumes that summing stage insertion losses in dB equals the true cascaded response of mismatched networks.',
  ];
  const warnings: string[] = [];

  const fail = (error: string): TwoPortCascadeResult => ({
    ok: false,
    error,
    stageOrder: datasets.map((d) => d.id),
    stages: datasets,
    combined: null,
    singularFrequenciesHz: [],
    naiveScalarLossSumDb: [],
    mismatchInteractionDb: [],
    warnings,
    assumptions,
  });

  if (datasets.length < 2) {
    return fail('Cascading requires at least 2 two-port network stages.');
  }

  const z0 = datasets[0].referenceImpedanceOhm;
  if (!Number.isFinite(z0) || z0 <= 0) {
    return fail('Stage 1 has an invalid reference impedance Z0 (must be > 0 Ω).');
  }

  for (let sIdx = 0; sIdx < datasets.length; sIdx += 1) {
    const ds = datasets[sIdx];
    if (!ds.diagnostics.isValid) {
      return fail(`Stage ${sIdx + 1} (${ds.name}) is invalid: ${ds.diagnostics.errors[0] ?? 'check inputs.'}`);
    }
    if (Math.abs(ds.referenceImpedanceOhm - z0) > Math.max(1e-9, z0 * 1e-9)) {
      return fail(
        `Reference impedance mismatch: Stage 1 (${datasets[0].name}) uses Z0 = ${z0} Ω, while Stage ${sIdx + 1} (${ds.name}) uses Z0 = ${ds.referenceImpedanceOhm} Ω. All cascaded stages must share the same positive real Z0.`
      );
    }
    if (sIdx > 0 && !areFrequencyGridsCompatible(datasets[0].points, ds.points)) {
      return fail(
        `Frequency grid mismatch between Stage 1 (${datasets[0].name}) and Stage ${sIdx + 1} (${ds.name}). Exact matching frequency grids are required (no silent interpolation).`
      );
    }
  }

  const nFreq = datasets[0].points.length;
  const combinedRaw: Array<{ frequencyHz: number; sParams: TwoPortSParameters }> = [];
  const singularFrequenciesHz: number[] = [];
  const naiveScalarLossSumDb: Array<number | null> = [];
  const mismatchInteractionDb: Array<number | null> = [];

  for (let i = 0; i < nFreq; i += 1) {
    const fHz = datasets[0].points[i].frequencyHz;

    // Check for any stage ABCD singularity at this frequency
    let stageSingular = false;
    let tTotal = datasets[0].points[i].abcd;
    if (!tTotal) {
      stageSingular = true;
    } else {
      for (let sIdx = 1; sIdx < datasets.length; sIdx += 1) {
        const tNext = datasets[sIdx].points[i].abcd;
        if (!tNext) {
          stageSingular = true;
          break;
        }
        tTotal = multiplyAbcdMatrices(tTotal, tNext);
      }
    }

    if (stageSingular || !tTotal) {
      singularFrequenciesHz.push(fHz);
      warnings.push(
        `Cascade skipped singularity at ${formatFrequencyHz(fHz)} (one or more stages had singular ABCD matrix).`
      );
      continue;
    }

    const sRes = abcdToS(tTotal, z0);
    if (!sRes.ok) {
      singularFrequenciesHz.push(fHz);
      warnings.push(
        `Cascade ABCD-to-S singularity at ${formatFrequencyHz(fHz)}: ${sRes.error}`
      );
      continue;
    }

    combinedRaw.push({ frequencyHz: fHz, sParams: sRes.value });

    // Compute naive scalar dB insertion-loss sum for educational comparison
    let sumIl = 0;
    let sumOk = true;
    for (const ds of datasets) {
      const il = ds.points[i].metrics.insertionLossDb;
      if (il === null || !Number.isFinite(il)) {
        sumOk = false;
        break;
      }
      sumIl += il;
    }
    const combinedIl = computeTwoPortMetrics(sRes.value).insertionLossDb;
    if (sumOk && combinedIl !== null && Number.isFinite(combinedIl)) {
      naiveScalarLossSumDb.push(sumIl);
      mismatchInteractionDb.push(combinedIl - sumIl);
    } else {
      naiveScalarLossSumDb.push(null);
      mismatchInteractionDb.push(null);
    }
  }

  if (combinedRaw.length === 0) {
    return fail('Cascaded network hit numerical singularities at every frequency point.');
  }

  const combinedName =
    options?.name ?? `Cascade: ${datasets.map((d) => d.name).join(' → ')}`;
  const combined = buildTwoPortDataset({
    id: options?.id ?? 'cascaded-network',
    name: combinedName,
    description: `Exact ABCD cascade of ${datasets.length} stages in order: ${datasets.map((d) => d.name).join(' → ')}.`,
    referenceImpedanceOhm: z0,
    sourceKind: 'ideal-model',
    equationsNote: 'T_total(f) = T_1(f) · T_2(f) · … · T_n(f), converted back to S-parameters at shared Z0.',
    rawPoints: combinedRaw,
  });

  if (singularFrequenciesHz.length > 0) {
    warnings.push(
      `Omitted ${singularFrequenciesHz.length} singular frequency point${singularFrequenciesHz.length === 1 ? '' : 's'} from the cascaded result.`
    );
  }

  return {
    ok: true,
    stageOrder: datasets.map((d) => d.id),
    stages: datasets,
    combined,
    singularFrequenciesHz,
    naiveScalarLossSumDb,
    mismatchInteractionDb,
    warnings: [...new Set([...warnings, ...combined.diagnostics.warnings])],
    assumptions,
  };
}

// ── Educational Two-Port Presets ─────────────────────────────────────

export const TWO_PORT_PRESETS: readonly TwoPortPreset[] = [
  {
    id: 'matched-through',
    label: 'Matched Through Network',
    description: 'Ideal zero-length lossless connection (S11 = S22 = 0, S21 = S12 = 1).',
    equationsNote: 'Idealized model: A = D = 1, B = C = 0. Zero reflection, 0 dB insertion loss.',
    referenceImpedanceOhm: 50,
    sweep: { startHz: 10e6, stopHz: 200e6, points: 41, spacing: 'linear' },
    defaultMode: 'single',
    stages: [
      {
        id: 'thru-1',
        name: 'Matched Through',
        modelKind: 'matched-through',
        referenceImpedanceOhm: 50,
      },
    ],
  },
  {
    id: 'ideal-6db-attenuator',
    label: 'Ideal 6 dB Matched Attenuator',
    description: 'Passive reciprocal matched pad (|S21| = |S12| = 0.5012, RL = ∞).',
    equationsNote: 'Idealized model: S11 = S22 = 0, S21 = S12 = 10^(−6/20). Passive but NOT lossless.',
    referenceImpedanceOhm: 50,
    sweep: { startHz: 10e6, stopHz: 200e6, points: 41, spacing: 'linear' },
    defaultMode: 'single',
    stages: [
      {
        id: 'att-6db',
        name: '6 dB Pad',
        modelKind: 'ideal-attenuator',
        referenceImpedanceOhm: 50,
        attenuationDb: 6,
      },
    ],
  },
  {
    id: 'reciprocal-series-r',
    label: 'Reciprocal Series Resistor (50 Ω)',
    description: 'Mismatched reciprocal two-port: S11 = S22 = 1/3, S21 = S12 = 2/3.',
    equationsNote: 'Idealized model: A = D = 1, B = R (50 Ω), C = 0. Exact textbook passive lossy two-port.',
    referenceImpedanceOhm: 50,
    sweep: { startHz: 10e6, stopHz: 200e6, points: 41, spacing: 'linear' },
    defaultMode: 'single',
    stages: [
      {
        id: 'ser-r-50',
        name: 'Series 50 Ω',
        modelKind: 'series-resistor',
        referenceImpedanceOhm: 50,
        resistanceOhm: 50,
      },
    ],
  },
  {
    id: 'lossless-tline-2port',
    label: 'Lossless Transmission-Line Two-Port',
    description: '75 Ω line (0.5 m, vf = 0.66) inside a 50 Ω system showing periodic λ/2 nulls and group delay.',
    equationsNote: 'Idealized model: A = D = cos(βl), B = jZc·sin(βl), C = j·sin(βl)/Zc. Lossless & reciprocal.',
    referenceImpedanceOhm: 50,
    sweep: { startHz: 10e6, stopHz: 500e6, points: 99, spacing: 'linear' },
    defaultMode: 'single',
    stages: [
      {
        id: 'tl-75',
        name: '75 Ω Line (0.5 m)',
        modelKind: 'transmission-line',
        referenceImpedanceOhm: 50,
        lineImpedanceOhm: 75,
        lineLengthM: 0.5,
        velocityFactor: 0.66,
      },
    ],
  },
  {
    id: 'mismatched-shunt-c',
    label: 'Mismatched Shunt Capacitor (31.8 pF)',
    description: 'Simple reactive low-pass two-port (f_c ≈ 200 MHz in 50 Ω system with 50 Ω source & load).',
    equationsNote: 'Idealized model: A = D = 1, B = 0, C = j2πfC. Lossless reactive mismatch.',
    referenceImpedanceOhm: 50,
    sweep: { startHz: 10e6, stopHz: 500e6, points: 99, spacing: 'linear' },
    defaultMode: 'single',
    stages: [
      {
        id: 'shunt-c-1',
        name: 'Shunt 31.8 pF',
        modelKind: 'shunt-capacitor',
        referenceImpedanceOhm: 50,
        capacitanceF: 31.83e-12,
      },
    ],
  },
  {
    id: 'two-stage-cascade',
    label: 'Two-Stage Cascaded RF Network',
    description: 'Mismatched series 50 Ω stage cascaded with a 75 Ω lossless line showing standing-wave interaction.',
    equationsNote: 'Demonstrates T_total = T1 · T2 vs. naive dB insertion-loss summation.',
    referenceImpedanceOhm: 50,
    sweep: { startHz: 10e6, stopHz: 500e6, points: 99, spacing: 'linear' },
    defaultMode: 'cascade',
    stages: [
      {
        id: 'stg-r',
        name: 'Series 50 Ω',
        modelKind: 'series-resistor',
        referenceImpedanceOhm: 50,
        resistanceOhm: 50,
      },
      {
        id: 'stg-tl',
        name: '75 Ω Line (0.5 m)',
        modelKind: 'transmission-line',
        referenceImpedanceOhm: 50,
        lineImpedanceOhm: 75,
        lineLengthM: 0.5,
        velocityFactor: 0.66,
      },
    ],
  },
];

// ── Report Builder ───────────────────────────────────────────────────

export function buildTwoPortReportData(params: {
  label: string;
  mode: 'single' | 'cascade';
  referenceImpedanceOhm: number;
  sweepConfig: FrequencySweepConfig;
  selectedIndex: number;
  activeDataset: TwoPortDataset;
  cascadeStages?: readonly TwoPortDataset[];
  naiveScalarLossSumDb?: ReadonlyArray<number | null>;
  mismatchInteractionDb?: ReadonlyArray<number | null>;
  warnings?: readonly string[];
  assumptions?: readonly string[];
  stability?: StabilityReportData | null;
  gain?: GainReportData | null;
  noiseParameters?: NoiseParameterReportData | null;
  cascadedNoise?: CascadedNoiseReportData | null;
  matchingSynthesis?: import('../../types/virtualLabMatching').MatchingReportData | null;
}): TwoPortReportData {
  return {
    label: params.label,
    mode: params.mode,
    referenceImpedanceOhm: params.referenceImpedanceOhm,
    sweepConfig: params.sweepConfig,
    selectedIndex: params.selectedIndex,
    activeDataset: params.activeDataset,
    cascadeStages: params.cascadeStages ?? [],
    naiveScalarLossSumDb: params.naiveScalarLossSumDb,
    mismatchInteractionDb: params.mismatchInteractionDb,
    warnings: params.warnings ?? params.activeDataset.diagnostics.warnings,
    assumptions: params.assumptions ?? [
      TWO_PORT_CONVENTIONS_NOTE,
      'Idealized analytical models are NOT measured commercial RF component datasets.',
      params.stability
        ? 'Linear two-port RF stability (K, |Δ|, μ, μ′, stability circles) evaluated explicitly; distinct from passivity.'
        : params.activeDataset.diagnostics.stabilityNote,
    ],
    ...(params.stability ? { stability: params.stability } : {}),
    ...(params.gain ? { gain: params.gain } : {}),
    ...(params.noiseParameters ? { noiseParameters: params.noiseParameters } : {}),
    ...(params.cascadedNoise ? { cascadedNoise: params.cascadedNoise } : {}),
    ...(params.matchingSynthesis ? { matchingSynthesis: params.matchingSynthesis } : {}),
  };
}

/**
 * Parses a pasted CSV/TSV table of S-parameters in rectangular or polar (mag, deg) form.
 * Header is optional; expected columns per line:
 *   freqHz, S11re, S11im, S12re, S12im, S21re, S21im, S22re, S22im
 */
export function parseCustomSParameterCsv(
  text: string
): {
  ok: true;
  points: Array<{ frequencyHz: number; sParams: TwoPortSParameters }>;
} | { ok: false; error: string } {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#') && !l.startsWith('!'));

  if (lines.length === 0) {
    return { ok: false, error: 'Paste at least one row with 9 numeric values (f, S11re, S11im, S12re, S12im, S21re, S21im, S22re, S22im).' };
  }

  const points: Array<{ frequencyHz: number; sParams: TwoPortSParameters }> = [];
  for (let i = 0; i < lines.length; i += 1) {
    const parts = lines[i].split(/[\s,;]+/).filter(Boolean);
    if (parts.length < 9) {
      // Allow skipping a single header row
      if (i === 0 && parts.some((p) => Number.isNaN(Number(p)))) continue;
      return { ok: false, error: `Row ${i + 1}: expected 9 numeric columns, found ${parts.length}.` };
    }
    const nums = parts.slice(0, 9).map(Number);
    if (nums.some((v) => !Number.isFinite(v))) {
      if (i === 0) continue;
      return { ok: false, error: `Row ${i + 1}: contains non-numeric or non-finite values.` };
    }
    const [frequencyHz, s11r, s11i, s12r, s12i, s21r, s21i, s22r, s22i] = nums;
    if (frequencyHz <= 0) {
      return { ok: false, error: `Row ${i + 1}: frequency must be > 0 Hz.` };
    }
    points.push({
      frequencyHz,
      sParams: {
        s11: complex(s11r, s11i),
        s12: complex(s12r, s12i),
        s21: complex(s21r, s21i),
        s22: complex(s22r, s22i),
      },
    });
  }

  if (points.length === 0) {
    return { ok: false, error: 'No valid numeric S-parameter rows were found.' };
  }
  return { ok: true, points };
}
