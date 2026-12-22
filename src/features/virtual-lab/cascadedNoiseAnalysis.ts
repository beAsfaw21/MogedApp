import type { ComplexNumber } from '../../types/virtualLabComplexImpedance';
import type {
  CascadedNoiseAnalysisResult,
  CascadedNoiseFrequencyPoint,
  CascadedNoiseReportData,
  CascadedNoiseStageInput,
  CascadedNoiseStageValidation,
  CovarianceValidationResult,
  EquivalentNoiseParameters,
  FriisReferenceResult,
  NoiseWaveCovarianceMatrix,
  StageNoiseContribution,
} from '../../types/virtualLabCascadedNoise';
import {
  K_B_T0_W_PER_HZ,
  MAX_CASCADE_NOISE_STAGES,
  STANDARD_NOISE_TEMP_K,
} from '../../types/virtualLabCascadedNoise';
import type {
  NoiseParameterDiagnostic,
  NoiseParameterRecord,
} from '../../types/virtualLabNoiseParameters';
import type { TwoPortSParameters } from '../../types/virtualLabSParameters';
import {
  complex,
  complexAdd,
  complexConj,
  complexDiv,
  complexFromPolar,
  complexMag,
  complexMul,
  complexPhaseDeg,
  complexSub,
  formatFrequencyHz,
  isComplexFinite,
} from './complexImpedance';
import {
  computeAvailablePowerGain,
  computeLoadedReflections,
  computeOperatingPowerGain,
  computeTransducerPowerGain,
} from './gainAnalysis';
import { evaluateNoiseFigureAtSource } from './noiseParameters';
import {
  analyzeTwoPortStabilityPoint,
  evaluateTerminationStability,
} from './stabilityAnalysis';

// ── Numerical Tolerances & Documented Assumptions ────────────────────

export const CASCADE_SINGULARITY_TOL = 1e-12;
export const CASCADE_NEAR_SINGULAR_TOL = 1e-6;
export const CASCADE_HERMITIAN_TOL = 1e-10;
export const CASCADE_PSD_TOL = 1e-9;
export const CASCADE_FREQ_REL_TOL = 1e-6;
export const CASCADE_BOUNDARY_TOL = 1e-9;
export const CASCADE_MISMATCH_WARN_GAMMA = 0.1;

export const CASCADED_NOISE_ASSUMPTIONS: readonly string[] = [
  'Noise-wave formulation: b = S·a + c with Hermitian covariance C = E[c·c†] in W/Hz (normalized by k_B·T0 at T0 = 290 K, k_B = 1.380649e-23 J/K).',
  'All stages share equal strictly positive real port reference impedance Z0 > 0 Ω and statistically uncorrelated internal noise waves.',
  'S-parameter and covariance cascading uses exact scattering-wave connection equations (Wedge & Rutledge, IEEE MTT-40, 1992) without unstable ABCD matrix inversion.',
  'Frequencies are strictly aligned across all stage S-parameter and noise datasets (relative tolerance 1e-6); missing frequencies are never silently interpolated.',
  'Available gain (G_A), operating power gain (G_P), and transducer gain (G_T) are strictly distinguished from linear noise factor (F ≥ 1) and noise figure (NF = 10 log₁₀ F dB).',
  'By IEEE definition, overall two-port noise factor F is independent of passive load reflection Γ_L, whereas G_T, G_P, source noise at load (k_B·T0·G_T), and total output noise at load (k_B·T0·G_T·F) depend directly on Γ_L.',
  'Classical Friis is computed strictly as a matched-condition reference (Γ_S = Γ_L = 0, G_k = |S21,k|²) and is never substituted for the mismatch-aware noise-wave solver.',
  'RF stability (Rollet K, |Δ|, μ, μ′, termination stability) is evaluated via the existing stability engine and distinguished from numerical connection singularities (|1 − S22^A·S11^B| ≈ 0).',
];

// ── Internal 2×2 Complex Matrix Helpers (reuses complexImpedance.ts) ─

interface Mat2 {
  readonly m11: ComplexNumber;
  readonly m12: ComplexNumber;
  readonly m21: ComplexNumber;
  readonly m22: ComplexNumber;
}

function isSParamsFinite(s: TwoPortSParameters | null | undefined): s is TwoPortSParameters {
  return Boolean(
    s &&
      isComplexFinite(s.s11) &&
      isComplexFinite(s.s12) &&
      isComplexFinite(s.s21) &&
      isComplexFinite(s.s22)
  );
}

/** Computes exact matrix congruence M · C · M† for 2×2 complex matrices. */
function congruenceTransform(m: Mat2, c: NoiseWaveCovarianceMatrix): NoiseWaveCovarianceMatrix {
  // First compute T = M · C
  const t11 = complexAdd(complexMul(m.m11, c.c11), complexMul(m.m12, c.c21));
  const t12 = complexAdd(complexMul(m.m11, c.c12), complexMul(m.m12, c.c22));
  const t21 = complexAdd(complexMul(m.m21, c.c11), complexMul(m.m22, c.c21));
  const t22 = complexAdd(complexMul(m.m21, c.c12), complexMul(m.m22, c.c22));

  // Then compute R = T · M†
  const m11c = complexConj(m.m11);
  const m12c = complexConj(m.m12);
  const m21c = complexConj(m.m21);
  const m22c = complexConj(m.m22);

  const r11 = complexAdd(complexMul(t11, m11c), complexMul(t12, m12c));
  const r12 = complexAdd(complexMul(t11, m21c), complexMul(t12, m22c));
  const r22 = complexAdd(complexMul(t21, m21c), complexMul(t22, m22c));

  // Enforce exact conjugate symmetry to suppress rounding drift on Hermitian pairs
  const r21 = complexAdd(complexMul(t21, m11c), complexMul(t22, m12c));
  const avg12 = complex(0.5 * (r12.re + r21.re), 0.5 * (r12.im - r21.im));

  return {
    c11: complex(r11.re, 0),
    c12: avg12,
    c21: complexConj(avg12),
    c22: complex(r22.re, 0),
    normalization: c.normalization,
    referenceTempK: c.referenceTempK,
  };
}

function addCovariance(
  a: NoiseWaveCovarianceMatrix,
  b: NoiseWaveCovarianceMatrix
): NoiseWaveCovarianceMatrix {
  return {
    c11: complexAdd(a.c11, b.c11),
    c12: complexAdd(a.c12, b.c12),
    c21: complexAdd(a.c21, b.c21),
    c22: complexAdd(a.c22, b.c22),
    normalization: a.normalization,
    referenceTempK: a.referenceTempK,
  };
}

/** Evaluates quadratic form h · C · h† for row vector h = [h1, h2]. */
function evalQuadraticForm(h1: ComplexNumber, h2: ComplexNumber, c: NoiseWaveCovarianceMatrix): number {
  const h1c = complexConj(h1);
  const h2c = complexConj(h2);
  const t1 = complexAdd(complexMul(c.c11, h1c), complexMul(c.c12, h2c));
  const t2 = complexAdd(complexMul(c.c21, h1c), complexMul(c.c22, h2c));
  const res = complexAdd(complexMul(h1, t1), complexMul(h2, t2));
  return res.re;
}

/** Scales normalized covariance matrix C / (k_B·T0) into absolute W/Hz units. */
export function scaleCovarianceToAbsolute(
  cNorm: NoiseWaveCovarianceMatrix,
  referenceTempK = STANDARD_NOISE_TEMP_K
): NoiseWaveCovarianceMatrix {
  if (cNorm.normalization === 'absolute-w-per-hz') return cNorm;
  const scale = 1.380649e-23 * referenceTempK;
  return {
    c11: complex(cNorm.c11.re * scale, cNorm.c11.im * scale),
    c12: complex(cNorm.c12.re * scale, cNorm.c12.im * scale),
    c21: complex(cNorm.c21.re * scale, cNorm.c21.im * scale),
    c22: complex(cNorm.c22.re * scale, cNorm.c22.im * scale),
    normalization: 'absolute-w-per-hz',
    referenceTempK,
  };
}

/**
 * Generates Bosma's exact thermal-equilibrium noise-wave covariance for a
 * passive two-port at physical temperature T (normalized to k_B·T0):
 *   C_norm = (T / T0) · (I − S·S†)
 */
export function buildPassiveNoiseWaveCovariance(
  s: TwoPortSParameters,
  physicalTempK = STANDARD_NOISE_TEMP_K,
  referenceTempK = STANDARD_NOISE_TEMP_K
): NoiseWaveCovarianceMatrix {
  const ratio = physicalTempK / referenceTempK;
  const s11sq = s.s11.re * s.s11.re + s.s11.im * s.s11.im;
  const s12sq = s.s12.re * s.s12.re + s.s12.im * s.s12.im;
  const s21sq = s.s21.re * s.s21.re + s.s21.im * s.s21.im;
  const s22sq = s.s22.re * s.s22.re + s.s22.im * s.s22.im;
  const c12Term = complexAdd(
    complexMul(s.s11, complexConj(s.s21)),
    complexMul(s.s12, complexConj(s.s22))
  );
  const c12 = complex(-ratio * c12Term.re, -ratio * c12Term.im);
  return {
    c11: complex(ratio * (1 - s11sq - s12sq), 0),
    c12,
    c21: complexConj(c12),
    c22: complex(ratio * (1 - s21sq - s22sq), 0),
    normalization: 'normalized-kbt0',
    referenceTempK,
  };
}

// ── Covariance Matrix Validation ─────────────────────────────────────

/**
 * Validates finiteness, Hermitian symmetry, and positive semidefiniteness (via
 * exact 2×2 eigenvalues) of a noise-wave covariance matrix C = E[c·c†].
 */
export function validateCovarianceMatrix(
  c: NoiseWaveCovarianceMatrix,
  label = 'Noise-wave covariance'
): CovarianceValidationResult {
  const diagnostics: NoiseParameterDiagnostic[] = [];
  const finite =
    isComplexFinite(c.c11) &&
    isComplexFinite(c.c12) &&
    isComplexFinite(c.c21) &&
    isComplexFinite(c.c22);

  if (!finite) {
    diagnostics.push({
      severity: 'error',
      code: 'NON_FINITE_COVARIANCE',
      message: `${label} contains non-finite (NaN or Infinite) entries.`,
    });
    return {
      isValid: false,
      isFinite: false,
      isHermitian: false,
      hermitianResidual: NaN,
      isPositiveSemidefinite: false,
      eigenvalues: [NaN, NaN],
      minEigenvalue: NaN,
      maxEigenvalue: NaN,
      diagnostics,
    };
  }

  const frob = Math.sqrt(
    c.c11.re ** 2 +
      c.c11.im ** 2 +
      c.c12.re ** 2 +
      c.c12.im ** 2 +
      c.c21.re ** 2 +
      c.c21.im ** 2 +
      c.c22.re ** 2 +
      c.c22.im ** 2
  );
  const scale =
    c.normalization === 'absolute-w-per-hz'
      ? Math.max(K_B_T0_W_PER_HZ, frob)
      : Math.max(1, frob);

  const offDiagDiff = complexSub(c.c12, complexConj(c.c21));
  const hermitianResidual = Math.max(
    Math.abs(c.c11.im),
    Math.abs(c.c22.im),
    complexMag(offDiagDiff)
  );
  const isHermitian = hermitianResidual <= CASCADE_HERMITIAN_TOL * scale;
  if (!isHermitian) {
    diagnostics.push({
      severity: 'error',
      code: 'NON_HERMITIAN_COVARIANCE',
      message: `${label} violates Hermitian symmetry (residual = ${hermitianResidual.toExponential(3)}).`,
    });
  }

  // Compute exact eigenvalues of Hermitian part 0.5·(C + C†)
  const a = c.c11.re;
  const d = c.c22.re;
  const bRe = 0.5 * (c.c12.re + c.c21.re);
  const bIm = 0.5 * (c.c12.im - c.c21.im);
  const bSq = bRe * bRe + bIm * bIm;
  const trace = a + d;
  const diff = a - d;
  const disc = Math.sqrt(Math.max(0, diff * diff + 4 * bSq));
  const lambdaMin = 0.5 * (trace - disc);
  const lambdaMax = 0.5 * (trace + disc);

  const isPositiveSemidefinite = lambdaMin >= -CASCADE_PSD_TOL * scale;
  if (!isPositiveSemidefinite) {
    diagnostics.push({
      severity: 'error',
      code: 'NON_PSD_COVARIANCE',
      message: `${label} is not positive semidefinite (λ_min = ${lambdaMin.toExponential(3)}). Physically realizable noise parameters must satisfy 4·Rn·Gopt ≥ Fmin − 1.`,
    });
  }

  return {
    isValid: finite && isHermitian && isPositiveSemidefinite,
    isFinite: finite,
    isHermitian,
    hermitianResidual,
    isPositiveSemidefinite,
    eigenvalues: [lambdaMin, lambdaMax],
    minEigenvalue: lambdaMin,
    maxEigenvalue: lambdaMax,
    diagnostics,
  };
}

// ── Exact Conversion: IEEE Noise Parameters ↔ Noise-Wave Covariance ──

/**
 * Converts IEEE two-port noise parameters (Fmin, Γopt, Rn, Z0) and S-parameters
 * into the exact normalized noise-wave covariance matrix C_norm = C / (k_B·T0).
 *
 * Derivation (Hillbrand & Russer 1976; Wedge & Rutledge, IEEE MTT-40, 1992):
 *   t = 4·(Rn / Z0) / |1 + Γopt|²
 *   Chain noise-wave vector u = [a_n, b_n]^T with F(ΓS) = 1 + E[|a_n − ΓS·b_n|²] / (k_B·T0·(1−|ΓS|²)):
 *     C_u,aa = (Fmin − 1) + t·|Γopt|²
 *     C_u,bb = t − (Fmin − 1)
 *     C_u,ab = t·Γopt
 *   Scattering noise-wave transform c = M·u, M = [[S11, −1], [S21, 0]]:
 *     C_norm = M · C_u · M†   (no matrix inversion; works even when S21 = 0).
 */
export function noiseParametersToCovariance(
  sParams: TwoPortSParameters,
  record: NoiseParameterRecord,
  referenceTempK = STANDARD_NOISE_TEMP_K
): {
  ok: boolean;
  covarianceNormalized: NoiseWaveCovarianceMatrix | null;
  chainCovarianceNormalized: NoiseWaveCovarianceMatrix | null;
  chainValidation: CovarianceValidationResult | null;
  validation: CovarianceValidationResult | null;
  diagnostics: readonly NoiseParameterDiagnostic[];
} {
  const diagnostics: NoiseParameterDiagnostic[] = [];

  if (!isSParamsFinite(sParams)) {
    diagnostics.push({
      severity: 'error',
      code: 'INVALID_SPARAMS',
      message: 'S-parameters contain non-finite entries; cannot compute noise-wave covariance.',
    });
    return {
      ok: false,
      covarianceNormalized: null,
      chainCovarianceNormalized: null,
      chainValidation: null,
      validation: null,
      diagnostics,
    };
  }

  if (
    !Number.isFinite(record.fMin) ||
    record.fMin < 1 - CASCADE_BOUNDARY_TOL ||
    !Number.isFinite(record.rnOhm) ||
    record.rnOhm < 0 ||
    !Number.isFinite(record.referenceImpedanceOhm) ||
    record.referenceImpedanceOhm <= 0 ||
    !isComplexFinite(record.gammaOpt)
  ) {
    diagnostics.push({
      severity: 'error',
      code: 'INVALID_NOISE_RECORD',
      message: 'Invalid noise parameter record (requires Fmin ≥ 1, Rn ≥ 0, Z0 > 0, finite Γopt).',
    });
    return {
      ok: false,
      covarianceNormalized: null,
      chainCovarianceNormalized: null,
      chainValidation: null,
      validation: null,
      diagnostics,
    };
  }

  const onePlusOpt = complex(1 + record.gammaOpt.re, record.gammaOpt.im);
  const onePlusOptSq = onePlusOpt.re * onePlusOpt.re + onePlusOpt.im * onePlusOpt.im;
  if (onePlusOptSq <= CASCADE_SINGULARITY_TOL) {
    diagnostics.push({
      severity: 'error',
      code: 'SINGULAR_GAMMA_OPT',
      message: 'Γopt = −1 causes |1 + Γopt|² = 0; cannot construct noise-wave covariance.',
    });
    return {
      ok: false,
      covarianceNormalized: null,
      chainCovarianceNormalized: null,
      chainValidation: null,
      validation: null,
      diagnostics,
    };
  }

  const fMinMinus1 = Math.max(0, record.fMin - 1);
  const rnNorm = record.rnOhm / record.referenceImpedanceOhm;
  const t = (4 * rnNorm) / onePlusOptSq;
  const gOptSq = record.gammaOpt.re * record.gammaOpt.re + record.gammaOpt.im * record.gammaOpt.im;

  const cAb = complex(t * record.gammaOpt.re, t * record.gammaOpt.im);
  const chainCovarianceNormalized: NoiseWaveCovarianceMatrix = {
    c11: complex(fMinMinus1 + t * gOptSq, 0),
    c12: cAb,
    c21: complexConj(cAb),
    c22: complex(t - fMinMinus1, 0),
    normalization: 'normalized-kbt0',
    referenceTempK,
  };

  const chainValidation = validateCovarianceMatrix(
    chainCovarianceNormalized,
    'Chain noise-wave covariance C_u'
  );
  diagnostics.push(...chainValidation.diagnostics);

  // Transform c = M·u with M = [[S11, −1], [S21, 0]] (no division by S21!)
  const M: Mat2 = {
    m11: sParams.s11,
    m12: complex(-1, 0),
    m21: sParams.s21,
    m22: complex(0, 0),
  };
  const covarianceNormalized = congruenceTransform(M, chainCovarianceNormalized);
  const validation = validateCovarianceMatrix(
    covarianceNormalized,
    'Scattering noise-wave covariance C'
  );

  // Note: When S21 = 0, C is rank-1 even if C_u is unphysical; chainValidation catches it
  if (!chainValidation.isValid) {
    return {
      ok: false,
      covarianceNormalized,
      chainCovarianceNormalized,
      chainValidation,
      validation,
      diagnostics,
    };
  }

  if (!validation.isValid) {
    diagnostics.push(...validation.diagnostics);
    return {
      ok: false,
      covarianceNormalized,
      chainCovarianceNormalized,
      chainValidation,
      validation,
      diagnostics,
    };
  }

  return {
    ok: true,
    covarianceNormalized,
    chainCovarianceNormalized,
    chainValidation,
    validation,
    diagnostics,
  };
}

/**
 * Directly evaluates the exact two-port linear noise factor F(ΓS) from its
 * scattering matrix S and normalized noise-wave covariance C_norm = C / (k_B·T0):
 *   F(ΓS) = 1 + (h · C_norm · h†) / (|S21|² · (1 − |ΓS|²)),
 *   where h = [S21·ΓS, 1 − S11·ΓS].
 */
export function evaluateNoiseFactorFromCovariance(
  sParams: TwoPortSParameters,
  cNorm: NoiseWaveCovarianceMatrix,
  gammaS: ComplexNumber
): { ok: boolean; noiseFactor: number | null; noiseFigureDb: number | null; reason?: string } {
  if (!isSParamsFinite(sParams) || !isComplexFinite(gammaS)) {
    return { ok: false, noiseFactor: null, noiseFigureDb: null, reason: 'Non-finite S-parameters or ΓS.' };
  }
  const gSMagSq = gammaS.re * gammaS.re + gammaS.im * gammaS.im;
  if (gSMagSq > 1 + CASCADE_BOUNDARY_TOL) {
    return {
      ok: false,
      noiseFactor: null,
      noiseFigureDb: null,
      reason: `Active source termination (|ΓS| = ${Math.sqrt(gSMagSq).toFixed(4)} > 1).`,
    };
  }
  const oneMinusGsSq = 1 - gSMagSq;
  if (oneMinusGsSq <= CASCADE_SINGULARITY_TOL) {
    return {
      ok: false,
      noiseFactor: null,
      noiseFigureDb: null,
      reason: 'Lossless source boundary |ΓS| = 1 makes (1 − |ΓS|²) = 0.',
    };
  }
  const s21Sq = sParams.s21.re * sParams.s21.re + sParams.s21.im * sParams.s21.im;
  if (s21Sq <= CASCADE_SINGULARITY_TOL) {
    return {
      ok: false,
      noiseFactor: null,
      noiseFigureDb: null,
      reason: 'Zero forward transmission (|S21| ≈ 0): noise factor is undefined.',
    };
  }
  const h1 = complexMul(sParams.s21, gammaS);
  const h2 = complexSub(complex(1, 0), complexMul(sParams.s11, gammaS));
  const num = evalQuadraticForm(h1, h2, cNorm);
  const excessF = num / (s21Sq * oneMinusGsSq);
  if (!Number.isFinite(excessF) || excessF < -CASCADE_PSD_TOL) {
    return {
      ok: false,
      noiseFactor: null,
      noiseFigureDb: null,
      reason: `Unphysical negative excess noise factor (${excessF.toExponential(3)}).`,
    };
  }
  const f = Math.max(1, 1 + excessF);
  return {
    ok: true,
    noiseFactor: f,
    noiseFigureDb: 10 * Math.log10(f),
  };
}

/**
 * Recovers equivalent IEEE noise parameters (Fmin, Γopt, Rn, Z0) from a
 * cascaded two-port (S, C_norm) and cross-validates them against direct
 * noise-wave evaluation across passive test terminations.
 */
export function recoverEquivalentNoiseParameters(
  sParams: TwoPortSParameters,
  cNorm: NoiseWaveCovarianceMatrix,
  referenceImpedanceOhm: number
): EquivalentNoiseParameters {
  if (!isSParamsFinite(sParams) || !Number.isFinite(referenceImpedanceOhm) || referenceImpedanceOhm <= 0) {
    return {
      status: 'invalid-data',
      fMin: null,
      nfMinDb: null,
      gammaOpt: null,
      gammaOptMag: null,
      gammaOptPhaseDeg: null,
      isGammaOptPassive: null,
      rnOhm: null,
      rnNormalized: null,
      referenceImpedanceOhm,
      verificationMaxErrorF: null,
      verificationMaxErrorDb: null,
      verificationPointCount: 0,
      note: 'Invalid S-parameters or reference impedance.',
    };
  }

  const s21Mag = complexMag(sParams.s21);
  if (s21Mag <= CASCADE_SINGULARITY_TOL) {
    return {
      status: 'no-transmission',
      fMin: null,
      nfMinDb: null,
      gammaOpt: null,
      gammaOptMag: null,
      gammaOptPhaseDeg: null,
      isGammaOptPassive: null,
      rnOhm: null,
      rnNormalized: null,
      referenceImpedanceOhm,
      verificationMaxErrorF: null,
      verificationMaxErrorDb: null,
      verificationPointCount: 0,
      note: 'No forward transmission (|S21| ≈ 0); equivalent noise parameters cannot be recovered.',
    };
  }

  const covCheck = validateCovarianceMatrix(cNorm, 'Combined noise-wave covariance');
  if (!covCheck.isValid) {
    return {
      status: 'unphysical-covariance',
      fMin: null,
      nfMinDb: null,
      gammaOpt: null,
      gammaOptMag: null,
      gammaOptPhaseDeg: null,
      isGammaOptPassive: null,
      rnOhm: null,
      rnNormalized: null,
      referenceImpedanceOhm,
      verificationMaxErrorF: null,
      verificationMaxErrorDb: null,
      verificationPointCount: 0,
      note: 'Combined covariance failed Hermitian/PSD validation; equivalent noise parameters withheld.',
    };
  }

  const invS21 = complexDiv(complex(1, 0), sParams.s21);
  const s11OverS21 = complexDiv(sParams.s11, sParams.s21);
  if (!invS21 || !s11OverS21) {
    return {
      status: 'singular',
      fMin: null,
      nfMinDb: null,
      gammaOpt: null,
      gammaOptMag: null,
      gammaOptPhaseDeg: null,
      isGammaOptPassive: null,
      rnOhm: null,
      rnNormalized: null,
      referenceImpedanceOhm,
      verificationMaxErrorF: null,
      verificationMaxErrorDb: null,
      verificationPointCount: 0,
      note: 'Singular inversion of S21 during chain noise-wave transformation.',
    };
  }

  // Inverse transform T_n = [[0, 1/S21], [−1, S11/S21]]
  const Tn: Mat2 = {
    m11: complex(0, 0),
    m12: invS21,
    m21: complex(-1, 0),
    m22: s11OverS21,
  };
  const cu = congruenceTransform(Tn, cNorm);
  const cAa = cu.c11.re;
  const cBb = cu.c22.re;
  const cAb = cu.c12;

  const p = cAa + cBb;
  const q = complexMag(cAb);

  // Noiseless network check
  if (p <= CASCADE_SINGULARITY_TOL) {
    return {
      status: 'noiseless',
      fMin: 1,
      nfMinDb: 0,
      gammaOpt: complex(0, 0),
      gammaOptMag: 0,
      gammaOptPhaseDeg: 0,
      isGammaOptPassive: true,
      rnOhm: 0,
      rnNormalized: 0,
      referenceImpedanceOhm,
      verificationMaxErrorF: 0,
      verificationMaxErrorDb: 0,
      verificationPointCount: 1,
      note: 'Noiseless cascade (C_u ≈ 0): Fmin = 1 (0 dB), Rn = 0 Ω; Γopt is arbitrary.',
    };
  }

  const discSq = p * p - 4 * q * q;
  if (discSq < -CASCADE_PSD_TOL * Math.max(1, p * p)) {
    return {
      status: 'unphysical-covariance',
      fMin: null,
      nfMinDb: null,
      gammaOpt: null,
      gammaOptMag: null,
      gammaOptPhaseDeg: null,
      isGammaOptPassive: null,
      rnOhm: null,
      rnNormalized: null,
      referenceImpedanceOhm,
      verificationMaxErrorF: null,
      verificationMaxErrorDb: null,
      verificationPointCount: 0,
      note: 'Discriminant (C_aa + C_bb)² − 4|C_ab|² < 0; passive Γopt does not exist.',
    };
  }

  const d = Math.sqrt(Math.max(0, discSq));
  const t = 0.5 * (p + d);
  if (t <= CASCADE_SINGULARITY_TOL) {
    return {
      status: 'singular',
      fMin: null,
      nfMinDb: null,
      gammaOpt: null,
      gammaOptMag: null,
      gammaOptPhaseDeg: null,
      isGammaOptPassive: null,
      rnOhm: null,
      rnNormalized: null,
      referenceImpedanceOhm,
      verificationMaxErrorF: null,
      verificationMaxErrorDb: null,
      verificationPointCount: 0,
      note: 'Degenerate parameter t ≈ 0 prevents recovery of Γopt and Rn.',
    };
  }

  const gammaOpt = complex(cAb.re / t, cAb.im / t);
  const gammaOptMag = complexMag(gammaOpt);
  const gammaOptPhaseDeg = complexPhaseDeg(gammaOpt);
  const onePlusOptSq = (1 + gammaOpt.re) ** 2 + gammaOpt.im ** 2;
  if (onePlusOptSq <= CASCADE_SINGULARITY_TOL) {
    return {
      status: 'singular',
      fMin: null,
      nfMinDb: null,
      gammaOpt,
      gammaOptMag,
      gammaOptPhaseDeg,
      isGammaOptPassive: gammaOptMag <= 1 + CASCADE_BOUNDARY_TOL,
      rnOhm: null,
      rnNormalized: null,
      referenceImpedanceOhm,
      verificationMaxErrorF: null,
      verificationMaxErrorDb: null,
      verificationPointCount: 0,
      note: 'Recovered Γopt ≈ −1 causes singular |1 + Γopt|² = 0; Rn cannot be computed.',
    };
  }

  const fMinRaw = 1 + 0.5 * (cAa - cBb + d);
  if (!Number.isFinite(fMinRaw) || fMinRaw < 1 - CASCADE_PSD_TOL) {
    return {
      status: 'unphysical-covariance',
      fMin: null,
      nfMinDb: null,
      gammaOpt: null,
      gammaOptMag: null,
      gammaOptPhaseDeg: null,
      isGammaOptPassive: null,
      rnOhm: null,
      rnNormalized: null,
      referenceImpedanceOhm,
      verificationMaxErrorF: null,
      verificationMaxErrorDb: null,
      verificationPointCount: 0,
      note: `Recovered Fmin = ${fMinRaw} is below 1 (unphysical).`,
    };
  }

  const fMin = Math.max(1, fMinRaw);
  const nfMinDb = 10 * Math.log10(fMin);
  const rnNormalized = Math.max(0, 0.25 * t * onePlusOptSq);
  const rnOhm = rnNormalized * referenceImpedanceOhm;
  const isGammaOptPassive = gammaOptMag <= 1 + CASCADE_BOUNDARY_TOL;

  // Cross-validate reconstructed IEEE noise parameters against direct noise-wave equation
  const reconstructedRecord: NoiseParameterRecord = {
    frequencyHz: 1,
    fMin,
    nfMinDb,
    gammaOpt,
    gammaOptMag,
    gammaOptPhaseDeg,
    rnOhm,
    rnNormalized,
    referenceImpedanceOhm,
  };

  const testPoints: ComplexNumber[] = [
    complex(0, 0),
    complex(0.3, 0),
    complex(-0.3, 0.25),
    complex(0.25, -0.35),
    complexFromPolar(0.5, (120 * Math.PI) / 180),
  ];
  if (gammaOptMag < 0.999) testPoints.push(gammaOpt);

  let maxErrorF = 0;
  let maxErrorDb = 0;
  let checked = 0;
  for (const g of testPoints) {
    if (complexMag(g) >= 1 - 1e-4) continue;
    const direct = evaluateNoiseFactorFromCovariance(sParams, cNorm, g);
    const recon = evaluateNoiseFigureAtSource(reconstructedRecord, g);
    if (
      direct.ok &&
      direct.noiseFactor !== null &&
      direct.noiseFigureDb !== null &&
      recon.status === 'valid' &&
      recon.noiseFactor !== null &&
      recon.noiseFigureDb !== null
    ) {
      checked += 1;
      maxErrorF = Math.max(maxErrorF, Math.abs(direct.noiseFactor - recon.noiseFactor));
      maxErrorDb = Math.max(maxErrorDb, Math.abs(direct.noiseFigureDb - recon.noiseFigureDb));
    }
  }

  return {
    status: 'valid',
    fMin,
    nfMinDb,
    gammaOpt,
    gammaOptMag,
    gammaOptPhaseDeg,
    isGammaOptPassive,
    rnOhm,
    rnNormalized,
    referenceImpedanceOhm,
    verificationMaxErrorF: checked > 0 ? maxErrorF : null,
    verificationMaxErrorDb: checked > 0 ? maxErrorDb : null,
    verificationPointCount: checked,
    note: isGammaOptPassive
      ? `Verified across ${checked} passive ΓS points (max |ΔNF| = ${maxErrorDb.toExponential(2)} dB).`
      : `Recovered |Γopt| = ${gammaOptMag.toFixed(4)} > 1 lies outside the passive unit disk (mathematical optimum only).`,
  };
}

// ── Exact Two-Stage Scattering & Noise-Wave Cascade Step ─────────────

export interface TwoStageNoiseCascadeStepResult {
  readonly ok: boolean;
  readonly singular: boolean;
  readonly nearSingular: boolean;
  readonly denominator: ComplexNumber;
  readonly denominatorMag: number;
  readonly combinedSParams: TwoPortSParameters | null;
  readonly propagationA: Mat2 | null;
  readonly propagationB: Mat2 | null;
  readonly combinedCovariance: NoiseWaveCovarianceMatrix | null;
  readonly error?: string;
}

/**
 * Connects Stage A (left) and Stage B (right) using exact scattering-wave
 * equations (zero ABCD inversion):
 *   Δ_AB = 1 − S22^A · S11^B
 *   c^{AB} = P_A · c^A + P_B · c^B
 *   C^{AB} = P_A · C^A · P_A† + P_B · C^B · P_B†
 */
export function cascadeTwoPortNoiseStep(
  sA: TwoPortSParameters,
  cA: NoiseWaveCovarianceMatrix,
  sB: TwoPortSParameters,
  cB: NoiseWaveCovarianceMatrix
): TwoStageNoiseCascadeStepResult {
  const denominator = complexSub(complex(1, 0), complexMul(sA.s22, sB.s11));
  const denominatorMag = complexMag(denominator);

  if (!Number.isFinite(denominatorMag) || denominatorMag <= CASCADE_SINGULARITY_TOL) {
    return {
      ok: false,
      singular: true,
      nearSingular: true,
      denominator,
      denominatorMag,
      combinedSParams: null,
      propagationA: null,
      propagationB: null,
      combinedCovariance: null,
      error: `Singular interstage connection: |1 − S22^A·S11^B| = ${denominatorMag.toExponential(3)} ≤ ${CASCADE_SINGULARITY_TOL}.`,
    };
  }

  const nearSingular = denominatorMag <= CASCADE_NEAR_SINGULAR_TOL;
  const invD = complexDiv(complex(1, 0), denominator);
  if (!invD) {
    return {
      ok: false,
      singular: true,
      nearSingular: true,
      denominator,
      denominatorMag,
      combinedSParams: null,
      propagationA: null,
      propagationB: null,
      combinedCovariance: null,
      error: 'Division by zero inverting interstage denominator (1 − S22^A·S11^B).',
    };
  }

  // Exact combined two-port S-parameters
  const s11 = complexAdd(
    sA.s11,
    complexMul(complexMul(sA.s12, sB.s11), complexMul(sA.s21, invD))
  );
  const s12 = complexMul(complexMul(sA.s12, sB.s12), invD);
  const s21 = complexMul(complexMul(sB.s21, sA.s21), invD);
  const s22 = complexAdd(
    sB.s22,
    complexMul(complexMul(sB.s21, sA.s22), complexMul(sB.s12, invD))
  );

  // Exact noise-wave propagation matrices P_A and P_B
  const propagationA: Mat2 = {
    m11: complex(1, 0),
    m12: complexMul(complexMul(sA.s12, sB.s11), invD),
    m21: complex(0, 0),
    m22: complexMul(sB.s21, invD),
  };
  const propagationB: Mat2 = {
    m11: complexMul(sA.s12, invD),
    m12: complex(0, 0),
    m21: complexMul(complexMul(sB.s21, sA.s22), invD),
    m22: complex(1, 0),
  };

  const combinedCovariance = addCovariance(
    congruenceTransform(propagationA, cA),
    congruenceTransform(propagationB, cB)
  );

  return {
    ok: true,
    singular: false,
    nearSingular,
    denominator,
    denominatorMag,
    combinedSParams: { s11, s12, s21, s22 },
    propagationA,
    propagationB,
    combinedCovariance,
  };
}

// ── Frequency Grid Alignment (Zero Silent Interpolation) ─────────────

function freqMatches(a: number, b: number): boolean {
  return Math.abs(a - b) <= Math.max(1e-3, Math.max(Math.abs(a), Math.abs(b)) * CASCADE_FREQ_REL_TOL);
}

export function alignCascadeFrequencyGrids(
  stages: readonly CascadedNoiseStageInput[]
): {
  commonFrequenciesHz: number[];
  excludedFrequenciesHz: number[];
} {
  if (stages.length === 0) return { commonFrequenciesHz: [], excludedFrequenciesHz: [] };

  const allFreqs: number[] = [];
  const addUnique = (f: number) => {
    if (!Number.isFinite(f) || f <= 0) return;
    if (!allFreqs.some((x) => freqMatches(x, f))) {
      allFreqs.push(f);
    }
  };
  for (const st of stages) {
    for (const p of st.sParameterDataset.points) addUnique(p.frequencyHz);
    for (const r of st.noiseDataset.records) addUnique(r.frequencyHz);
  }
  allFreqs.sort((a, b) => a - b);

  const commonFrequenciesHz: number[] = [];
  const excludedFrequenciesHz: number[] = [];
  for (const f of allFreqs) {
    const presentEverywhere = stages.every(
      (st) =>
        st.sParameterDataset.points.some((p) => freqMatches(p.frequencyHz, f)) &&
        st.noiseDataset.records.some((r) => freqMatches(r.frequencyHz, f))
    );
    if (presentEverywhere) {
      commonFrequenciesHz.push(f);
    } else {
      excludedFrequenciesHz.push(f);
    }
  }
  return { commonFrequenciesHz, excludedFrequenciesHz };
}

// ── Stage Validation ─────────────────────────────────────────────────

export function validateCascadedNoiseStages(
  stages: readonly CascadedNoiseStageInput[],
  expectedZ0Ohm: number
): CascadedNoiseStageValidation[] {
  return stages.map((st, idx) => {
    const diagnostics: NoiseParameterDiagnostic[] = [];
    if (!Number.isFinite(expectedZ0Ohm) || expectedZ0Ohm <= 0) {
      diagnostics.push({
        severity: 'error',
        code: 'INVALID_CASCADE_Z0',
        message: 'Cascade reference impedance Z0 must be strictly positive real (> 0 Ω).',
      });
    }
    if (!st.sParameterDataset || st.sParameterDataset.points.length === 0) {
      diagnostics.push({
        severity: 'error',
        code: 'EMPTY_STAGE_SPARAMS',
        message: `Stage "${st.name}" has no S-parameter frequency points.`,
      });
    }
    if (!st.noiseDataset || st.noiseDataset.records.length === 0) {
      diagnostics.push({
        severity: 'error',
        code: 'EMPTY_STAGE_NOISE',
        message: `Stage "${st.name}" has no RF noise parameter records.`,
      });
    } else if (!st.noiseDataset.isValid) {
      diagnostics.push({
        severity: 'error',
        code: 'INVALID_STAGE_NOISE_DATASET',
        message: `Stage "${st.name}" noise parameter dataset contains validation errors.`,
      });
    }
    if (Math.abs(st.sParameterDataset.referenceImpedanceOhm - expectedZ0Ohm) > 1e-6) {
      diagnostics.push({
        severity: 'error',
        code: 'STAGE_SPARAM_Z0_MISMATCH',
        message: `Stage "${st.name}" S-parameters use Z0 = ${st.sParameterDataset.referenceImpedanceOhm} Ω, expected ${expectedZ0Ohm} Ω.`,
      });
    }
    if (Math.abs(st.noiseDataset.referenceImpedanceOhm - expectedZ0Ohm) > 1e-6) {
      diagnostics.push({
        severity: 'error',
        code: 'STAGE_NOISE_Z0_MISMATCH',
        message: `Stage "${st.name}" noise parameters use Z0 = ${st.noiseDataset.referenceImpedanceOhm} Ω, expected ${expectedZ0Ohm} Ω.`,
      });
    }
    if (
      Math.abs(st.sParameterDataset.referenceImpedanceOhm - st.noiseDataset.referenceImpedanceOhm) >
      1e-6
    ) {
      diagnostics.push({
        severity: 'error',
        code: 'STAGE_INTERNAL_Z0_MISMATCH',
        message: `Stage "${st.name}" S-parameters (${st.sParameterDataset.referenceImpedanceOhm} Ω) and noise parameters (${st.noiseDataset.referenceImpedanceOhm} Ω) have mismatched Z0.`,
      });
    }

    return {
      stageId: st.id,
      stageName: st.name,
      position: idx + 1,
      isValid: !diagnostics.some((d) => d.severity === 'error'),
      sParamSourceKind: st.sParameterDataset.sourceKind,
      noiseSourceKind: st.noiseDataset.sourceKind,
      referenceImpedanceOhm: st.sParameterDataset.referenceImpedanceOhm,
      diagnostics,
    };
  });
}

// ── Classical Matched-Condition Friis Reference ──────────────────────

function computeMatchedFriisReference(
  stages: ReadonlyArray<{
    id: string;
    name: string;
    sParams: TwoPortSParameters;
    noiseRecord: NoiseParameterRecord;
  }>,
  waveTotalF: number | null
): FriisReferenceResult {
  const stageTerms: FriisReferenceResult['stageTerms'][number][] = [];
  let cumulativeGain = 1;
  let totalF = 0;
  let valid = true;

  for (let i = 0; i < stages.length; i += 1) {
    const st = stages[i];
    const matchedEval = evaluateNoiseFigureAtSource(st.noiseRecord, complex(0, 0));
    const gainLin = st.sParams.s21.re * st.sParams.s21.re + st.sParams.s21.im * st.sParams.s21.im;
    if (matchedEval.status !== 'valid' || matchedEval.noiseFactor === null || !Number.isFinite(gainLin)) {
      valid = false;
      stageTerms.push({
        stageId: st.id,
        stageName: st.name,
        stageFMatched: matchedEval.noiseFactor,
        stageGainMatchedLinear: Number.isFinite(gainLin) ? gainLin : null,
        inputReferredTerm: null,
      });
      continue;
    }

    let term: number | null = null;
    if (i === 0) {
      term = matchedEval.noiseFactor;
      totalF += term;
    } else if (cumulativeGain > CASCADE_SINGULARITY_TOL) {
      term = (matchedEval.noiseFactor - 1) / cumulativeGain;
      totalF += term;
    } else {
      valid = false;
    }

    stageTerms.push({
      stageId: st.id,
      stageName: st.name,
      stageFMatched: matchedEval.noiseFactor,
      stageGainMatchedLinear: gainLin,
      inputReferredTerm: term,
    });
    cumulativeGain *= gainLin;
  }

  if (!valid || !Number.isFinite(totalF) || totalF < 1 - CASCADE_BOUNDARY_TOL) {
    return {
      status: 'unavailable',
      totalNoiseFactor: null,
      totalNoiseFigureDb: null,
      deltaVsWaveLinear: null,
      deltaVsWaveDb: null,
      stageTerms,
      assumptionNote:
        'Classical matched Friis reference (ΓS = ΓL = 0, G_k = |S21,k|²) could not be evaluated at this frequency.',
    };
  }

  const clampedF = Math.max(1, totalF);
  const friisDb = 10 * Math.log10(clampedF);
  const waveDb = waveTotalF !== null ? 10 * Math.log10(Math.max(1, waveTotalF)) : null;

  return {
    status: 'valid',
    totalNoiseFactor: clampedF,
    totalNoiseFigureDb: friisDb,
    deltaVsWaveLinear: waveTotalF !== null ? waveTotalF - clampedF : null,
    deltaVsWaveDb: waveDb !== null ? waveDb - friisDb : null,
    stageTerms,
    assumptionNote:
      'Reference only: assumes matched Z0 interfaces (ΓS = ΓL = 0, S11 = S22 = 0), G_k = |S21,k|², and no reverse noise feedback (S12 = 0).',
  };
}

// ── Single-Frequency Full Cascade Solver ─────────────────────────────

function solveCascadeAtFrequency(params: {
  frequencyHz: number;
  stages: ReadonlyArray<{
    id: string;
    name: string;
    sParams: TwoPortSParameters;
    noiseRecord: NoiseParameterRecord;
  }>;
  referenceImpedanceOhm: number;
  referenceTempK: number;
  sourceGamma: ComplexNumber;
  loadGamma: ComplexNumber;
}): CascadedNoiseFrequencyPoint {
  const { frequencyHz, stages, referenceImpedanceOhm, referenceTempK, sourceGamma, loadGamma } =
    params;
  const kBT0 = 1.380649e-23 * referenceTempK;
  const diagnostics: NoiseParameterDiagnostic[] = [];

  const gSMag = complexMag(sourceGamma);
  const gLMag = complexMag(loadGamma);
  const isSourcePassive = isComplexFinite(sourceGamma) && gSMag <= 1 + CASCADE_BOUNDARY_TOL;
  const isLoadPassive = isComplexFinite(loadGamma) && gLMag <= 1 + CASCADE_BOUNDARY_TOL;

  if (!isSourcePassive) {
    diagnostics.push({
      severity: 'warning',
      code: 'ACTIVE_SOURCE_TERMINATION',
      message: `Source termination |ΓS| = ${gSMag.toFixed(4)} > 1 is active; overall noise figure is withheld.`,
    });
  }
  if (!isLoadPassive) {
    diagnostics.push({
      severity: 'warning',
      code: 'ACTIVE_LOAD_TERMINATION',
      message: `Load termination |ΓL| = ${gLMag.toFixed(4)} > 1 is active (outside passive unit disk).`,
    });
  }

  // Step 1: Convert every stage's IEEE noise parameters to scattering noise-wave covariance
  const stageCovs: NoiseWaveCovarianceMatrix[] = [];
  let covInvalid = false;
  for (let i = 0; i < stages.length; i += 1) {
    const st = stages[i];
    const conv = noiseParametersToCovariance(st.sParams, st.noiseRecord, referenceTempK);
    if (!conv.ok || !conv.covarianceNormalized) {
      covInvalid = true;
      for (const d of conv.diagnostics) {
        diagnostics.push({
          ...d,
          message: `Stage ${i + 1} (${st.name}): ${d.message}`,
        });
      }
    } else {
      stageCovs.push(conv.covarianceNormalized);
    }
  }

  const baseFailure = (
    status: CascadedNoiseFrequencyPoint['status']
  ): CascadedNoiseFrequencyPoint => ({
    frequencyHz,
    status,
    referenceImpedanceOhm,
    referenceTempK,
    sourceGamma,
    loadGamma,
    isSourcePassive,
    isLoadPassive,
    combinedSParams: null,
    combinedCovarianceNormalized: null,
    combinedCovarianceAbsolute: null,
    combinedCovarianceValidation: null,
    minConnectionDenominatorMag: null,
    interfaceDenominators: [],
    availableGain: null,
    operatingGain: null,
    transducerGain: null,
    availableSourceNoisePsdWPerHz: kBT0,
    sourceOutputNoisePsdWPerHz: null,
    internalOutputNoisePsdWPerHz: null,
    totalOutputNoisePsdWPerHz: null,
    inputReferredExcessNoisePsdWPerHz: null,
    totalNoiseFactor: null,
    totalNoiseFigureDb: null,
    sourceMismatchPenaltyDb: null,
    equivalentNoiseParameters: null,
    friisReference: computeMatchedFriisReference(stages, null),
    stageContributions: [],
    dominantStageId: null,
    cascadeStability: null,
    cascadeTerminationStability: null,
    hasStabilityWarning: false,
    diagnostics,
  });

  if (covInvalid) {
    return baseFailure('invalid-covariance');
  }

  // Step 2: Forward cascade of S-parameters, total covariance, AND per-stage covariance slices
  let curS = stages[0].sParams;
  let curC = stageCovs[0];
  const prefixS: TwoPortSParameters[] = [curS]; // prefixS[k] = combined (0..k)
  const stageSliceCovs: NoiseWaveCovarianceMatrix[] = [stageCovs[0]];
  const interfaceMeta: Array<{
    fromStageId: string;
    fromStageName: string;
    toStageId: string;
    toStageName: string;
    denominator: ComplexNumber;
    magnitude: number;
    isNearSingular: boolean;
    isSingular: boolean;
  }> = [];
  let minDenomMag = Infinity;

  for (let k = 1; k < stages.length; k += 1) {
    const step = cascadeTwoPortNoiseStep(curS, curC, stages[k].sParams, stageCovs[k]);
    minDenomMag = Math.min(minDenomMag, step.denominatorMag);
    interfaceMeta.push({
      fromStageId: stages[k - 1].id,
      fromStageName: stages[k - 1].name,
      toStageId: stages[k].id,
      toStageName: stages[k].name,
      denominator: step.denominator,
      magnitude: step.denominatorMag,
      isNearSingular: step.nearSingular,
      isSingular: step.singular,
    });

    if (!step.ok || !step.combinedSParams || !step.combinedCovariance || !step.propagationA || !step.propagationB) {
      diagnostics.push({
        severity: 'error',
        code: 'SINGULAR_INTERSTAGE_CONNECTION',
        message: `At ${formatFrequencyHz(frequencyHz)} between "${stages[k - 1].name}" and "${stages[k].name}": ${step.error ?? 'Singular connection.'}`,
      });
      return {
        ...baseFailure('singular-connection'),
        minConnectionDenominatorMag: Number.isFinite(minDenomMag) ? minDenomMag : null,
        interfaceDenominators: interfaceMeta.map((m) => ({
          ...m,
          inputReflectionAtInterface: null,
          outputReflectionAtInterface: null,
          mismatchLossDb: null,
          isMismatched: true,
        })),
      };
    }

    if (step.nearSingular) {
      diagnostics.push({
        severity: 'warning',
        code: 'NEAR_SINGULAR_CONNECTION',
        message: `Near-singular interstage reflection loop between "${stages[k - 1].name}" and "${stages[k].name}" (|1 − S22^A·S11^B| = ${step.denominatorMag.toExponential(2)}). Check stability and port reflections.`,
      });
    }

    // Propagate every existing stage slice through P_A, add new stage slice through P_B
    for (let j = 0; j < stageSliceCovs.length; j += 1) {
      stageSliceCovs[j] = congruenceTransform(step.propagationA, stageSliceCovs[j]);
    }
    stageSliceCovs.push(congruenceTransform(step.propagationB, stageCovs[k]));

    curS = step.combinedSParams;
    curC = step.combinedCovariance;
    prefixS.push(curS);
  }

  // Step 3: Build suffix S-parameters suffixS[k] = combined (k..N-1) for exact effective load reflections
  const suffixS: TwoPortSParameters[] = new Array(stages.length);
  suffixS[stages.length - 1] = stages[stages.length - 1].sParams;
  for (let k = stages.length - 2; k >= 0; k -= 1) {
    const zeroCov: NoiseWaveCovarianceMatrix = {
      c11: complex(0, 0),
      c12: complex(0, 0),
      c21: complex(0, 0),
      c22: complex(0, 0),
      normalization: 'normalized-kbt0',
      referenceTempK,
    };
    const sufStep = cascadeTwoPortNoiseStep(
      stages[k].sParams,
      zeroCov,
      suffixS[k + 1],
      zeroCov
    );
    suffixS[k] = sufStep.ok && sufStep.combinedSParams ? sufStep.combinedSParams : stages[k].sParams;
  }

  // Step 4: Validate combined covariance matrix
  const combinedCovValidation = validateCovarianceMatrix(curC, 'Combined cascade noise-wave covariance');
  diagnostics.push(...combinedCovValidation.diagnostics);
  const combinedCovAbs = scaleCovarianceToAbsolute(curC, referenceTempK);

  // Step 5: Compute interface reflections and mismatch loss
  const interfaceDenominators = interfaceMeta.map((m, idx) => {
    const outRef = computeLoadedReflections(prefixS[idx], sourceGamma, complex(0, 0)).gammaOut;
    const inRef = computeLoadedReflections(suffixS[idx + 1], complex(0, 0), loadGamma).gammaIn;
    let mismatchLossDb: number | null = null;
    if (outRef && inRef) {
      const outSq = outRef.re * outRef.re + outRef.im * outRef.im;
      const inSq = inRef.re * inRef.re + inRef.im * inRef.im;
      const denomSq =
        complexMag(complexSub(complex(1, 0), complexMul(outRef, inRef))) ** 2;
      if (outSq < 1 && inSq < 1 && denomSq > CASCADE_SINGULARITY_TOL) {
        const M = ((1 - outSq) * (1 - inSq)) / denomSq;
        if (M > 0 && Number.isFinite(M)) {
          mismatchLossDb = Math.max(0, -10 * Math.log10(M));
        }
      }
    }
    const isMismatched =
      (outRef !== null && complexMag(outRef) > CASCADE_MISMATCH_WARN_GAMMA) ||
      (inRef !== null && complexMag(inRef) > CASCADE_MISMATCH_WARN_GAMMA) ||
      (mismatchLossDb !== null && mismatchLossDb > 0.05);
    return {
      ...m,
      inputReflectionAtInterface: inRef,
      outputReflectionAtInterface: outRef,
      mismatchLossDb,
      isMismatched,
    };
  });

  // Step 6: Overall power gains & stability (reusing existing engines)
  const availableGain = computeAvailablePowerGain(curS, sourceGamma);
  const operatingGain = computeOperatingPowerGain(curS, loadGamma);
  const transducerGain = computeTransducerPowerGain(curS, sourceGamma, loadGamma);

  const cascadeStability = analyzeTwoPortStabilityPoint(frequencyHz, curS);
  const cascadeTerminationStability = evaluateTerminationStability({
    frequencyHz,
    sParams: curS,
    gammaS: sourceGamma,
    gammaL: loadGamma,
    networkClassification: cascadeStability.classification,
  });

  let hasStabilityWarning =
    cascadeStability.classification === 'potentially-conditionally-stable' ||
    cascadeStability.classification === 'potentially-unstable' ||
    cascadeTerminationStability.isInputStable === false ||
    cascadeTerminationStability.isOutputStable === false;

  if (cascadeTerminationStability.isInputStable === false || cascadeTerminationStability.isOutputStable === false) {
    diagnostics.push({
      severity: 'warning',
      code: 'UNSTABLE_CASCADE_TERMINATION',
      message: `Complete cascade is unstable at the selected (ΓS, ΓL) termination at ${formatFrequencyHz(frequencyHz)} (|Γin| ≥ 1 or |Γout| ≥ 1). This is an RF stability issue, not a numerical singularity.`,
    });
  } else if (cascadeStability.classification === 'potentially-conditionally-stable') {
    diagnostics.push({
      severity: 'info',
      code: 'CONDITIONALLY_STABLE_CASCADE',
      message: `Complete cascade is potentially conditionally stable at ${formatFrequencyHz(frequencyHz)}; verify termination stability when varying ΓS or ΓL.`,
    });
  }

  // Step 7: Recover equivalent IEEE noise parameters for the complete cascade
  const eqParams = recoverEquivalentNoiseParameters(curS, curC, referenceImpedanceOhm);

  // Check source validity for end-to-end NF evaluation
  const s21Sq = curS.s21.re * curS.s21.re + curS.s21.im * curS.s21.im;
  const gSMagSq = sourceGamma.re * sourceGamma.re + sourceGamma.im * sourceGamma.im;
  const gLMagSq = loadGamma.re * loadGamma.re + loadGamma.im * loadGamma.im;
  const oneMinusGsSq = 1 - gSMagSq;
  const oneMinusGlSq = Math.max(0, 1 - gLMagSq);

  const hasTransmission = s21Sq > CASCADE_SINGULARITY_TOL;
  if (!hasTransmission) {
    diagnostics.push({
      severity: 'warning',
      code: 'NO_FORWARD_TRANSMISSION',
      message: `Cascaded |S21| ≈ 0 at ${formatFrequencyHz(frequencyHz)}; noise figure is undefined.`,
    });
  }

  let totalNoiseFactor: number | null = null;
  let totalNoiseFigureDb: number | null = null;
  let sourceOutputNoisePsdWPerHz: number | null = null;
  let internalOutputNoisePsdWPerHz: number | null = null;
  let totalOutputNoisePsdWPerHz: number | null = null;
  let inputReferredExcessNoisePsdWPerHz: number | null = null;
  let sourceMismatchPenaltyDb: number | null = null;

  // Step 8: Exact noise projection h = [S21·ΓS, 1 − S11·ΓS] & load denominator D(ΓS, ΓL)
  const h1 = complexMul(curS.s21, sourceGamma);
  const h2 = complexSub(complex(1, 0), complexMul(curS.s11, sourceGamma));
  const dTerm = complexSub(
    complexMul(
      complexSub(complex(1, 0), complexMul(curS.s11, sourceGamma)),
      complexSub(complex(1, 0), complexMul(curS.s22, loadGamma))
    ),
    complexMul(complexMul(curS.s12, curS.s21), complexMul(sourceGamma, loadGamma))
  );
  const dSq = dTerm.re * dTerm.re + dTerm.im * dTerm.im;

  const canEvalNf =
    isSourcePassive &&
    oneMinusGsSq > CASCADE_SINGULARITY_TOL &&
    hasTransmission &&
    combinedCovValidation.isValid;

  const stageExcessFs: number[] = new Array(stages.length).fill(0);
  const stageOutPsds: Array<number | null> = new Array(stages.length).fill(null);

  if (canEvalNf) {
    const denom = s21Sq * oneMinusGsSq;
    let excessSum = 0;
    for (let k = 0; k < stages.length; k += 1) {
      const quadK = evalQuadraticForm(h1, h2, stageSliceCovs[k]);
      const dFk = Math.max(0, quadK / denom);
      stageExcessFs[k] = dFk;
      excessSum += dFk;
      if (isLoadPassive && dSq > CASCADE_SINGULARITY_TOL) {
        stageOutPsds[k] = kBT0 * oneMinusGlSq * (Math.max(0, quadK) / dSq);
      }
    }
    totalNoiseFactor = Math.max(1, 1 + excessSum);
    totalNoiseFigureDb = 10 * Math.log10(totalNoiseFactor);
    inputReferredExcessNoisePsdWPerHz = kBT0 * (totalNoiseFactor - 1);

    if (eqParams.nfMinDb !== null) {
      sourceMismatchPenaltyDb = Math.max(0, totalNoiseFigureDb - eqParams.nfMinDb);
    }

    if (isLoadPassive && dSq > CASCADE_SINGULARITY_TOL) {
      const gtLin = (oneMinusGsSq * oneMinusGlSq * s21Sq) / dSq;
      sourceOutputNoisePsdWPerHz = kBT0 * gtLin;
      internalOutputNoisePsdWPerHz = stageOutPsds.reduce<number>(
        (acc, v) => acc + (v ?? 0),
        0
      );
      totalOutputNoisePsdWPerHz = sourceOutputNoisePsdWPerHz + internalOutputNoisePsdWPerHz;
    }
  }

  // Step 9: Build detailed stage-by-stage contributions
  const excessTotal = totalNoiseFactor !== null ? totalNoiseFactor - 1 : 0;
  let runningF = 1;
  let dominantStageId: string | null = null;
  let maxExcessF = -1;

  const stageContributions: StageNoiseContribution[] = stages.map((st, k) => {
    const effSource =
      k === 0
        ? sourceGamma
        : computeLoadedReflections(prefixS[k - 1], sourceGamma, complex(0, 0)).gammaOut;
    const effLoad =
      k === stages.length - 1
        ? loadGamma
        : computeLoadedReflections(suffixS[k + 1], complex(0, 0), loadGamma).gammaIn;

    const matchedEval = evaluateNoiseFigureAtSource(st.noiseRecord, complex(0, 0));
    const effEval = effSource
      ? evaluateNoiseFigureAtSource(st.noiseRecord, effSource)
      : null;

    const matchedGainLin = st.sParams.s21.re * st.sParams.s21.re + st.sParams.s21.im * st.sParams.s21.im;
    const matchedGainDb = matchedGainLin > 0 ? 10 * Math.log10(matchedGainLin) : null;

    const stAvailGain = effSource ? computeAvailablePowerGain(st.sParams, effSource) : null;
    const stTransGain =
      effSource && effLoad ? computeTransducerPowerGain(st.sParams, effSource, effLoad) : null;
    const stRefs =
      effSource && effLoad
        ? computeLoadedReflections(st.sParams, effSource, effLoad)
        : null;

    const stStab = analyzeTwoPortStabilityPoint(frequencyHz, st.sParams);
    if (
      stStab.classification === 'potentially-unstable' ||
      stStab.classification === 'potentially-conditionally-stable'
    ) {
      hasStabilityWarning = true;
      diagnostics.push({
        severity: stStab.classification === 'potentially-unstable' ? 'warning' : 'info',
        code:
          stStab.classification === 'potentially-unstable'
            ? 'UNSTABLE_STAGE'
            : 'CONDITIONALLY_STABLE_STAGE',
        message: `Stage ${k + 1} (${st.name}) is ${stStab.classification === 'potentially-unstable' ? 'potentially unstable' : 'potentially conditionally stable'} at ${formatFrequencyHz(frequencyHz)}.`,
      });
    }

    const dFk = stageExcessFs[k];
    runningF += dFk;

    if (canEvalNf && dFk > maxExcessF) {
      maxExcessF = dFk;
      dominantStageId = st.id;
    }

    const iface = k > 0 ? interfaceDenominators[k - 1] : null;
    const isInputInterfaceMismatched =
      k === 0
        ? gSMag > CASCADE_MISMATCH_WARN_GAMMA || complexMag(st.sParams.s11) > CASCADE_MISMATCH_WARN_GAMMA
        : Boolean(iface?.isMismatched);

    const mismatchNote =
      k === 0
        ? `Source |ΓS| = ${gSMag.toFixed(3)}, Stage 1 |S11| = ${complexMag(st.sParams.s11).toFixed(3)}.`
        : iface?.mismatchLossDb != null
        ? `Interface ML = ${iface.mismatchLossDb.toFixed(2)} dB, |1 − S22·S11| = ${iface.magnitude.toFixed(3)}.`
        : `Interstage |1 − S22·S11| = ${iface?.magnitude.toFixed(3) ?? '—'}.`;

    return {
      stageId: st.id,
      stageName: st.name,
      position: k + 1,
      sParams: st.sParams,
      noiseRecord: st.noiseRecord,
      standaloneMatchedNfDb: matchedEval.status === 'valid' ? matchedEval.noiseFigureDb : null,
      standaloneMatchedF: matchedEval.status === 'valid' ? matchedEval.noiseFactor : null,
      effectiveSourceGamma: effSource,
      effectiveLoadGamma: effLoad,
      stageNfAtEffectiveSourceDb:
        effEval && effEval.status === 'valid' ? effEval.noiseFigureDb : null,
      stageFAtEffectiveSource:
        effEval && effEval.status === 'valid' ? effEval.noiseFactor : null,
      matchedGainDb,
      availableGain: stAvailGain,
      transducerGain: stTransGain,
      gammaIn: stRefs?.gammaIn ?? null,
      gammaOut: stRefs?.gammaOut ?? null,
      inputReferredExcessF: dFk,
      inputReferredNoisePsdWPerHz: kBT0 * dFk,
      outputNoisePsdWPerHz: stageOutPsds[k],
      cumulativeNoiseFactor: runningF,
      cumulativeNoiseFigureDb: canEvalNf ? 10 * Math.log10(Math.max(1, runningF)) : null,
      excessNoiseContributionPercent:
        canEvalNf && excessTotal > CASCADE_SINGULARITY_TOL ? (100 * dFk) / excessTotal : null,
      totalOutputNoiseSharePercent:
        canEvalNf && totalNoiseFactor !== null ? (100 * dFk) / totalNoiseFactor : null,
      stageStability: stStab,
      interstageFeedbackMag: iface ? iface.magnitude : null,
      isInputInterfaceMismatched,
      mismatchNote,
    };
  });

  const friisReference = computeMatchedFriisReference(stages, totalNoiseFactor);

  const status: CascadedNoiseFrequencyPoint['status'] = !combinedCovValidation.isValid
    ? 'invalid-covariance'
    : !isSourcePassive
    ? 'active-source'
    : !hasTransmission
    ? 'no-transmission'
    : 'valid';

  return {
    frequencyHz,
    status,
    referenceImpedanceOhm,
    referenceTempK,
    sourceGamma,
    loadGamma,
    isSourcePassive,
    isLoadPassive,
    combinedSParams: curS,
    combinedCovarianceNormalized: curC,
    combinedCovarianceAbsolute: combinedCovAbs,
    combinedCovarianceValidation: combinedCovValidation,
    minConnectionDenominatorMag: Number.isFinite(minDenomMag) ? minDenomMag : null,
    interfaceDenominators,
    availableGain,
    operatingGain,
    transducerGain,
    availableSourceNoisePsdWPerHz: kBT0,
    sourceOutputNoisePsdWPerHz,
    internalOutputNoisePsdWPerHz,
    totalOutputNoisePsdWPerHz,
    inputReferredExcessNoisePsdWPerHz,
    totalNoiseFactor,
    totalNoiseFigureDb,
    sourceMismatchPenaltyDb,
    equivalentNoiseParameters: eqParams,
    friisReference,
    stageContributions,
    dominantStageId: excessTotal > CASCADE_SINGULARITY_TOL ? dominantStageId : null,
    cascadeStability,
    cascadeTerminationStability,
    hasStabilityWarning,
    diagnostics,
  };
}

// ── Public Multi-Stage Frequency-Sweep Entry Point ───────────────────

export function analyzeCascadedNoise(params: {
  stages: readonly CascadedNoiseStageInput[];
  referenceImpedanceOhm: number;
  sourceGamma: ComplexNumber;
  loadGamma: ComplexNumber;
  referenceTempK?: number;
}): CascadedNoiseAnalysisResult {
  const {
    stages,
    referenceImpedanceOhm,
    sourceGamma,
    loadGamma,
    referenceTempK = STANDARD_NOISE_TEMP_K,
  } = params;
  const diagnostics: NoiseParameterDiagnostic[] = [];

  if (stages.length === 0) {
    diagnostics.push({
      severity: 'error',
      code: 'NO_STAGES',
      message: 'Add at least one two-port stage (two or more for multi-stage cascading).',
    });
    return {
      ok: false,
      referenceImpedanceOhm,
      referenceTempK,
      sourceGamma,
      loadGamma,
      stageValidations: [],
      stageOrder: [],
      commonFrequenciesHz: [],
      excludedFrequenciesHz: [],
      points: [],
      validPointCount: 0,
      singularPointCount: 0,
      unstablePointCount: 0,
      minTotalNfPoint: null,
      maxTotalNfPoint: null,
      maxFriisDiscrepancyDb: null,
      diagnostics,
      assumptions: CASCADED_NOISE_ASSUMPTIONS,
    };
  }

  if (stages.length > MAX_CASCADE_NOISE_STAGES) {
    diagnostics.push({
      severity: 'error',
      code: 'TOO_MANY_STAGES',
      message: `Stage count (${stages.length}) exceeds the safe limit of ${MAX_CASCADE_NOISE_STAGES} stages.`,
    });
    return {
      ok: false,
      referenceImpedanceOhm,
      referenceTempK,
      sourceGamma,
      loadGamma,
      stageValidations: [],
      stageOrder: stages.map((s) => s.name),
      commonFrequenciesHz: [],
      excludedFrequenciesHz: [],
      points: [],
      validPointCount: 0,
      singularPointCount: 0,
      unstablePointCount: 0,
      minTotalNfPoint: null,
      maxTotalNfPoint: null,
      maxFriisDiscrepancyDb: null,
      diagnostics,
      assumptions: CASCADED_NOISE_ASSUMPTIONS,
    };
  }

  if (!Number.isFinite(referenceTempK) || referenceTempK <= 0) {
    diagnostics.push({
      severity: 'error',
      code: 'INVALID_REF_TEMP',
      message: 'Reference temperature T0 must be strictly positive (K).',
    });
  }

  const stageValidations = validateCascadedNoiseStages(stages, referenceImpedanceOhm);
  for (const sv of stageValidations) {
    diagnostics.push(...sv.diagnostics);
  }

  const hasStageErrors = stageValidations.some((sv) => !sv.isValid);
  const { commonFrequenciesHz, excludedFrequenciesHz } = alignCascadeFrequencyGrids(stages);

  if (excludedFrequenciesHz.length > 0) {
    diagnostics.push({
      severity: 'warning',
      code: 'EXCLUDED_UNALIGNED_FREQUENCIES',
      message: `${excludedFrequenciesHz.length} frequency point(s) were excluded because not all stage S-parameter and noise datasets share those frequencies (no silent interpolation is performed).`,
    });
  }

  if (hasStageErrors || commonFrequenciesHz.length === 0 || diagnostics.some((d) => d.severity === 'error')) {
    if (!hasStageErrors && commonFrequenciesHz.length === 0) {
      diagnostics.push({
        severity: 'error',
        code: 'NO_COMMON_FREQUENCIES',
        message: 'No common frequency points exist across all stage S-parameter and noise parameter datasets.',
        suggestion: 'Ensure every stage shares identical frequency points (relative tolerance 1e-6).',
      });
    }
    return {
      ok: false,
      referenceImpedanceOhm,
      referenceTempK,
      sourceGamma,
      loadGamma,
      stageValidations,
      stageOrder: stages.map((s) => s.name),
      commonFrequenciesHz,
      excludedFrequenciesHz,
      points: [],
      validPointCount: 0,
      singularPointCount: 0,
      unstablePointCount: 0,
      minTotalNfPoint: null,
      maxTotalNfPoint: null,
      maxFriisDiscrepancyDb: null,
      diagnostics,
      assumptions: CASCADED_NOISE_ASSUMPTIONS,
    };
  }

  const points: CascadedNoiseFrequencyPoint[] = commonFrequenciesHz.map((freqHz) => {
    const alignedStages = stages.map((st) => {
      const sPt = st.sParameterDataset.points.find((p) => freqMatches(p.frequencyHz, freqHz))!;
      const nRec = st.noiseDataset.records.find((r) => freqMatches(r.frequencyHz, freqHz))!;
      return {
        id: st.id,
        name: st.name,
        sParams: sPt.sParams,
        noiseRecord: nRec,
      };
    });
    return solveCascadeAtFrequency({
      frequencyHz: freqHz,
      stages: alignedStages,
      referenceImpedanceOhm,
      referenceTempK,
      sourceGamma,
      loadGamma,
    });
  });

  let validPointCount = 0;
  let singularPointCount = 0;
  let unstablePointCount = 0;
  let minTotalNfPoint: CascadedNoiseAnalysisResult['minTotalNfPoint'] = null;
  let maxTotalNfPoint: CascadedNoiseAnalysisResult['maxTotalNfPoint'] = null;
  let maxFriisDiscrepancyDb: CascadedNoiseAnalysisResult['maxFriisDiscrepancyDb'] = null;

  for (const pt of points) {
    if (pt.status === 'valid') validPointCount += 1;
    if (pt.status === 'singular-connection') singularPointCount += 1;
    if (pt.hasStabilityWarning) unstablePointCount += 1;
    if (pt.totalNoiseFigureDb !== null) {
      if (!minTotalNfPoint || pt.totalNoiseFigureDb < minTotalNfPoint.nfDb) {
        minTotalNfPoint = { frequencyHz: pt.frequencyHz, nfDb: pt.totalNoiseFigureDb };
      }
      if (!maxTotalNfPoint || pt.totalNoiseFigureDb > maxTotalNfPoint.nfDb) {
        maxTotalNfPoint = { frequencyHz: pt.frequencyHz, nfDb: pt.totalNoiseFigureDb };
      }
    }
    const delta = pt.friisReference?.deltaVsWaveDb;
    if (delta !== null && delta !== undefined) {
      if (!maxFriisDiscrepancyDb || Math.abs(delta) > Math.abs(maxFriisDiscrepancyDb.deltaDb)) {
        maxFriisDiscrepancyDb = { frequencyHz: pt.frequencyHz, deltaDb: delta };
      }
    }
  }

  return {
    ok: validPointCount > 0,
    referenceImpedanceOhm,
    referenceTempK,
    sourceGamma,
    loadGamma,
    stageValidations,
    stageOrder: stages.map((s) => s.name),
    commonFrequenciesHz,
    excludedFrequenciesHz,
    points,
    validPointCount,
    singularPointCount,
    unstablePointCount,
    minTotalNfPoint,
    maxTotalNfPoint,
    maxFriisDiscrepancyDb,
    diagnostics,
    assumptions: CASCADED_NOISE_ASSUMPTIONS,
  };
}

// ── Report Data Builder ──────────────────────────────────────────────

export function buildCascadedNoiseReportData(params: {
  label: string;
  stages: readonly CascadedNoiseStageInput[];
  result: CascadedNoiseAnalysisResult;
  selectedIndex: number;
}): CascadedNoiseReportData | null {
  const { label, stages, result, selectedIndex } = params;
  if (result.points.length === 0) return null;
  const safeIdx = Math.max(0, Math.min(selectedIndex, result.points.length - 1));
  const selectedPoint = result.points[safeIdx];
  return {
    label,
    referenceImpedanceOhm: result.referenceImpedanceOhm,
    referenceTempK: result.referenceTempK,
    sourceGamma: result.sourceGamma,
    loadGamma: result.loadGamma,
    selectedFrequencyHz: selectedPoint.frequencyHz,
    stages: stages.map((st, idx) => ({
      id: st.id,
      name: st.name,
      position: idx + 1,
      sParamDatasetName: st.sParameterDataset.name,
      sParamSourceKind: st.sParameterDataset.sourceKind,
      noiseDatasetName: st.noiseDataset.name,
      noiseSourceKind: st.noiseDataset.sourceKind,
      referenceImpedanceOhm: st.sParameterDataset.referenceImpedanceOhm,
    })),
    commonFrequenciesHz: result.commonFrequenciesHz,
    excludedFrequenciesHz: result.excludedFrequenciesHz,
    selectedPoint,
    sweepSummary: {
      validPointCount: result.validPointCount,
      totalPointCount: result.points.length,
      singularPointCount: result.singularPointCount,
      unstablePointCount: result.unstablePointCount,
      minTotalNfPoint: result.minTotalNfPoint,
      maxTotalNfPoint: result.maxTotalNfPoint,
      maxFriisDiscrepancyDb: result.maxFriisDiscrepancyDb,
    },
    points: result.points,
    diagnostics: [...result.diagnostics, ...selectedPoint.diagnostics],
    assumptions: result.assumptions,
  };
}
