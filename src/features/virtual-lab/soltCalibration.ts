import type { ComplexNumber } from '../../types/virtualLabComplexImpedance';
import type { TwoPortAbcdParameters, TwoPortSParameters } from '../../types/virtualLabSParameters';
import {
  SOLT_ERROR_MODEL_CONVENTION,
  type SoltCalibrationCompleteness,
  type SoltCalibrationKit,
  type SoltCalibrationProvenance,
  type SoltCalibrationSolution,
  type SoltErrorTerms,
  type SoltFrequencyConditioning,
  type SoltFrequencyPointSolution,
  type SoltFrequencyResiduals,
  type SoltMeasuredDatasetInput,
  type SoltOffsetLineModel,
  type SoltPointStatus,
  type SoltPolynomialModel,
  type SoltSolverTolerances,
  type SoltStandardDefinition,
} from '../../types/virtualLabCalibration';
import {
  complex,
  complexAdd,
  complexConj,
  complexDiv,
  complexMag,
  complexMul,
  complexSub,
  generateFrequencyGrid,
  isComplexFinite,
} from './complexImpedance';
import { abcdToS, buildTwoPortDataset } from './sParameters';

/**
 * Pure Two-Port SOLT (Short-Open-Load-Thru) VNA calibration solver using the
 * classic Keysight / HP / Rytting 12-term error model (`12-term-classic-solt-v1`).
 *
 * Forward model (Port 1 → Port 2), with ΔS = S11·S22 − S21·S12,
 * D_F = 1 − E_SF·S11 − E_LF·S22 + E_SF·E_LF·ΔS:
 *   S11M = E_DF + E_RF · (S11 − E_LF·ΔS) / D_F
 *   S21M = E_XF + E_TF · S21 / D_F
 *
 * Reverse model (Port 2 → Port 1), with
 * D_R = 1 − E_SR·S22 − E_LR·S11 + E_SR·E_LR·ΔS:
 *   S22M = E_DR + E_RR · (S22 − E_LR·ΔS) / D_R
 *   S12M = E_XR + E_TR · S12 / D_R
 *
 * One-port error terms (E_D, E_S, E_R) are solved per port via complex
 * Householder QR least squares (supporting overdetermined m ≥ 3 standards
 * without squaring κ₂), with explicit rank and spectral condition checks.
 */

export const DEFAULT_SOLT_TOLERANCES: SoltSolverTolerances = {
  singularityTolerance: 1e-12,
  illConditionedThreshold: 100,
  frequencyMatchRelTol: 1e-6,
  impedanceMatchAbsTolOhm: 1e-9,
  minStandardSeparation: 1e-3,
};

export const SOLT_ASSUMPTIONS: readonly string[] = [
  'Uses the documented classic Keysight / HP 12-term two-port error model (12-term-classic-solt-v1) with equal strictly positive real reference impedance Z0 > 0 Ω at both ports.',
  'Forward (E_DF, E_SF, E_RF, E_LF, E_TF, E_XF) and reverse (E_DR, E_SR, E_RR, E_LR, E_TR, E_XR) error terms are solved independently per frequency without silent interpolation or extrapolation.',
  'Isolation terms E_XF and E_XR are either measured explicitly with matched loads at both ports (full 12-term) OR explicitly assumed zero (10-term). Never silently omitted.',
  'One-port error equations are solved using complex Householder QR least squares with spectral condition number κ₂(A) monitoring and no silent regularization.',
  'Thru load-match and transmission-tracking terms support both ideal zero-length Thru and arbitrary known non-ideal Thru S-parameters (delay, loss, mismatch).',
];

export const SOLT_LIMITATIONS: readonly string[] = [
  'Small calibration residuals confirm mathematical fit to the supplied standard models, NOT absolute physical accuracy or laboratory calibration traceability.',
  'Non-ideal preset parameters are illustrative educational examples only; real measurements require manufacturer-characterized calibration-kit definitions.',
  '10-term mode (isolation assumed zero) cannot remove direct port-to-port crosstalk leakage.',
  'Equal positive real Z0 is assumed at both ports; differential/mixed-mode and multiport (N > 2) SOLT calibrations are outside this two-port solver.',
  'Errors in the standard models, cable flexure after calibration, temperature drift, and connector repeatability directly propagate into corrected DUT results.',
];

// ── Complex Hyperbolic Helpers ───────────────────────────────────────

function complexCosh(z: ComplexNumber): ComplexNumber {
  return complex(Math.cosh(z.re) * Math.cos(z.im), Math.sinh(z.re) * Math.sin(z.im));
}

function complexSinh(z: ComplexNumber): ComplexNumber {
  return complex(Math.sinh(z.re) * Math.cos(z.im), Math.cosh(z.re) * Math.sin(z.im));
}

function complexTanh(z: ComplexNumber): ComplexNumber | null {
  return complexDiv(complexSinh(z), complexCosh(z));
}

function evaluatePolynomial(poly: SoltPolynomialModel, fHz: number): number {
  return poly.c0 + fHz * (poly.c1 + fHz * (poly.c2 + fHz * poly.c3));
}

function isOffsetLineActive(offset?: SoltOffsetLineModel): offset is SoltOffsetLineModel {
  return Boolean(offset && (offset.offsetDelayS > 0 || offset.offsetLossOhmPerS > 0));
}

function computeOffsetLineParams(
  offset: SoltOffsetLineModel,
  fHz: number
): { zc: ComplexNumber; gammaL: ComplexNumber } {
  const fSafe = Math.max(fHz, 1e-6);
  const lossFactor = offset.offsetLossOhmPerS > 0 ? Math.sqrt(fHz / 1e9) : 0;
  const zc =
    offset.offsetLossOhmPerS > 0
      ? complex(
          offset.offsetZ0Ohm + offset.offsetLossOhmPerS / (4 * Math.PI * fSafe),
          -offset.offsetLossOhmPerS / (4 * Math.PI * fSafe)
        )
      : complex(offset.offsetZ0Ohm, 0);
  const alphaL =
    offset.offsetLossOhmPerS > 0
      ? (offset.offsetLossOhmPerS * offset.offsetDelayS) / (2 * offset.offsetZ0Ohm) * lossFactor
      : 0;
  const betaL = 2 * Math.PI * fHz * offset.offsetDelayS + alphaL;
  return { zc, gammaL: complex(alphaL, betaL) };
}

function transformGammaThroughOffset(
  gammaTerm: ComplexNumber,
  offset: SoltOffsetLineModel | undefined,
  z0: number,
  fHz: number
): ComplexNumber | null {
  if (!isOffsetLineActive(offset)) return gammaTerm;
  const { zc, gammaL } = computeOffsetLineParams(offset, fHz);
  const th = complexTanh(gammaL);
  if (!th) return null;

  // Term impedance from Gamma relative to Z0
  const oneMinusG = complexSub(complex(1, 0), gammaTerm);
  const onePlusG = complexAdd(complex(1, 0), gammaTerm);

  let zIn: ComplexNumber | null;
  if (complexMag(oneMinusG) <= 1e-15) {
    // Open circuit at termination: Z_in = Z_c / tanh(gammaL)
    zIn = complexDiv(zc, th);
  } else {
    const zTerm = complexDiv(complexMul(complex(z0, 0), onePlusG), oneMinusG);
    if (!zTerm) return null;
    const num = complexAdd(zTerm, complexMul(zc, th));
    const den = complexAdd(zc, complexMul(zTerm, th));
    const ratio = complexDiv(num, den);
    if (!ratio) return null;
    zIn = complexMul(zc, ratio);
  }

  if (!zIn) return complex(1, 0);
  return complexDiv(complexSub(zIn, complex(z0, 0)), complexAdd(zIn, complex(z0, 0)));
}

// ── Standard Response Evaluators ─────────────────────────────────────

export function evaluateOnePortStandard(
  std: SoltStandardDefinition,
  frequencyHz: number,
  z0Ohm: number
): { ok: true; gamma: ComplexNumber } | { ok: false; error: string } {
  if (!Number.isFinite(frequencyHz) || frequencyHz < 0) {
    return { ok: false, error: `Invalid frequency ${frequencyHz} Hz.` };
  }
  if (!Number.isFinite(z0Ohm) || z0Ohm <= 0) {
    return { ok: false, error: `Reference impedance Z0 must be finite and > 0 Ω.` };
  }
  if (frequencyHz < std.minFrequencyHz - 1e-9 || frequencyHz > std.maxFrequencyHz + 1e-9) {
    return {
      ok: false,
      error: `Frequency ${frequencyHz} Hz is outside standard "${std.label}" validity range [${std.minFrequencyHz}, ${std.maxFrequencyHz}] Hz.`,
    };
  }
  if (std.kind === 'thru') {
    return { ok: false, error: `Thru standard "${std.label}" cannot be evaluated as a one-port reflection standard.` };
  }
  if (std.offsetLine && std.offsetLine.offsetZ0Ohm <= 0) {
    return { ok: false, error: `Standard "${std.label}" offset Z0 must be > 0 Ω.` };
  }

  let gammaTerm: ComplexNumber;
  if (std.explicitGamma) {
    if (!isComplexFinite(std.explicitGamma)) {
      return { ok: false, error: `Standard "${std.label}" explicit Γ is non-finite.` };
    }
    gammaTerm = std.explicitGamma;
  } else if (std.isIdeal) {
    gammaTerm =
      std.kind === 'short'
        ? complex(-1, 0)
        : std.kind === 'open'
          ? complex(1, 0)
          : complex(0, 0);
  } else if (std.kind === 'short') {
    const lEff = std.shortInductance ? evaluatePolynomial(std.shortInductance, frequencyHz) : 0;
    const zShort = complex(0, 2 * Math.PI * frequencyHz * lEff);
    const g = complexDiv(complexSub(zShort, complex(z0Ohm, 0)), complexAdd(zShort, complex(z0Ohm, 0)));
    if (!g) return { ok: false, error: `Singular reflection calculation for short "${std.label}".` };
    gammaTerm = g;
  } else if (std.kind === 'open') {
    const cEff = std.openCapacitance ? evaluatePolynomial(std.openCapacitance, frequencyHz) : 0;
    const yOpen = complex(0, 2 * Math.PI * frequencyHz * cEff);
    const z0Y = complexMul(complex(z0Ohm, 0), yOpen);
    const g = complexDiv(complexSub(complex(1, 0), z0Y), complexAdd(complex(1, 0), z0Y));
    if (!g) return { ok: false, error: `Singular reflection calculation for open "${std.label}".` };
    gammaTerm = g;
  } else {
    // Load
    const zLoad = std.loadImpedanceOhm ?? complex(z0Ohm, 0);
    if (!isComplexFinite(zLoad)) {
      return { ok: false, error: `Standard "${std.label}" load impedance is non-finite.` };
    }
    const g = complexDiv(complexSub(zLoad, complex(z0Ohm, 0)), complexAdd(zLoad, complex(z0Ohm, 0)));
    if (!g) return { ok: false, error: `Singular reflection calculation for load "${std.label}".` };
    gammaTerm = g;
  }

  const finalG = std.isIdeal
    ? gammaTerm
    : transformGammaThroughOffset(gammaTerm, std.offsetLine, z0Ohm, frequencyHz);
  if (!finalG || !isComplexFinite(finalG)) {
    return { ok: false, error: `Failed to evaluate offset line for standard "${std.label}".` };
  }
  return { ok: true, gamma: finalG };
}

export function evaluateThruStandard(
  std: SoltStandardDefinition,
  frequencyHz: number,
  z0Ohm: number
): { ok: true; sParams: TwoPortSParameters } | { ok: false; error: string } {
  if (std.kind !== 'thru') {
    return { ok: false, error: `Standard "${std.label}" is not a Thru standard.` };
  }
  if (!Number.isFinite(frequencyHz) || frequencyHz < 0) {
    return { ok: false, error: `Invalid frequency ${frequencyHz} Hz.` };
  }
  if (!Number.isFinite(z0Ohm) || z0Ohm <= 0) {
    return { ok: false, error: `Reference impedance Z0 must be finite and > 0 Ω.` };
  }
  if (frequencyHz < std.minFrequencyHz - 1e-9 || frequencyHz > std.maxFrequencyHz + 1e-9) {
    return {
      ok: false,
      error: `Frequency ${frequencyHz} Hz is outside Thru "${std.label}" validity range [${std.minFrequencyHz}, ${std.maxFrequencyHz}] Hz.`,
    };
  }
  if (std.isIdeal || (!isOffsetLineActive(std.offsetLine) && !(std.thruInsertionLossDb && std.thruInsertionLossDb > 0))) {
    return {
      ok: true,
      sParams: {
        s11: complex(0, 0),
        s12: complex(1, 0),
        s21: complex(1, 0),
        s22: complex(0, 0),
      },
    };
  }

  if (isOffsetLineActive(std.offsetLine)) {
    if (std.offsetLine.offsetZ0Ohm <= 0) {
      return { ok: false, error: `Thru offset Z0 must be > 0 Ω.` };
    }
    const { zc, gammaL } = computeOffsetLineParams(std.offsetLine, frequencyHz);
    const ch = complexCosh(gammaL);
    const sh = complexSinh(gammaL);
    const abcd: TwoPortAbcdParameters = {
      a: ch,
      b: complexMul(zc, sh),
      c: complexDiv(sh, zc) ?? complex(0, 0),
      d: ch,
    };
    const conv = abcdToS(abcd, z0Ohm);
    if (!conv.ok) {
      return { ok: false, error: conv.error };
    }
    if (std.thruInsertionLossDb && std.thruInsertionLossDb > 0) {
      const att = Math.pow(10, -std.thruInsertionLossDb / 20);
      return {
        ok: true,
        sParams: {
          s11: conv.value.s11,
          s12: complexMul(conv.value.s12, complex(att, 0)),
          s21: complexMul(conv.value.s21, complex(att, 0)),
          s22: conv.value.s22,
        },
      };
    }
    return { ok: true, sParams: conv.value };
  }

  const att = Math.pow(10, -(std.thruInsertionLossDb ?? 0) / 20);
  return {
    ok: true,
    sParams: {
      s11: complex(0, 0),
      s12: complex(att, 0),
      s21: complex(att, 0),
      s22: complex(0, 0),
    },
  };
}

// ── Exact Forward 12-Term Error Model ────────────────────────────────

export function applySoltForwardErrorModel(
  sTrue: TwoPortSParameters,
  e: SoltErrorTerms
): { ok: true; sMeasured: TwoPortSParameters } | { ok: false; error: string } {
  const deltaS = complexSub(complexMul(sTrue.s11, sTrue.s22), complexMul(sTrue.s21, sTrue.s12));
  const df = complexAdd(
    complexSub(
      complexSub(complex(1, 0), complexMul(e.esf, sTrue.s11)),
      complexMul(e.elf, sTrue.s22)
    ),
    complexMul(complexMul(e.esf, e.elf), deltaS)
  );
  const dr = complexAdd(
    complexSub(
      complexSub(complex(1, 0), complexMul(e.esr, sTrue.s22)),
      complexMul(e.elr, sTrue.s11)
    ),
    complexMul(complexMul(e.esr, e.elr), deltaS)
  );

  const s11Ratio = complexDiv(
    complexSub(sTrue.s11, complexMul(e.elf, deltaS)),
    df
  );
  const s21Ratio = complexDiv(sTrue.s21, df);
  const s22Ratio = complexDiv(
    complexSub(sTrue.s22, complexMul(e.elr, deltaS)),
    dr
  );
  const s12Ratio = complexDiv(sTrue.s12, dr);

  if (!s11Ratio || !s21Ratio || !s22Ratio || !s12Ratio) {
    return { ok: false, error: 'Singular forward 12-term error-model denominator.' };
  }

  return {
    ok: true,
    sMeasured: {
      s11: complexAdd(e.edf, complexMul(e.erf, s11Ratio)),
      s21: complexAdd(e.exf, complexMul(e.etf, s21Ratio)),
      s22: complexAdd(e.edr, complexMul(e.err, s22Ratio)),
      s12: complexAdd(e.exr, complexMul(e.etr, s12Ratio)),
    },
  };
}

// ── Complex Householder QR Least-Squares (m × 3) & Conditioning ──────

function realSymmetricEigenvaluesJacobi(mat: number[][]): number[] {
  const n = mat.length;
  const a = mat.map((row) => [...row]);
  for (let iter = 0; iter < 120; iter += 1) {
    let p = 0;
    let q = 1;
    let maxOff = 0;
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
    if (maxOff < 1e-14) break;
    const app = a[p][p];
    const aqq = a[q][q];
    const apq = a[p][q];
    const phi = 0.5 * Math.atan2(2 * apq, aqq - app);
    const c = Math.cos(phi);
    const s = Math.sin(phi);
    for (let i = 0; i < n; i += 1) {
      if (i !== p && i !== q) {
        const aip = a[i][p];
        const aiq = a[i][q];
        a[i][p] = c * aip - s * aiq;
        a[p][i] = a[i][p];
        a[i][q] = s * aip + c * aiq;
        a[q][i] = a[i][q];
      }
    }
    a[p][p] = c * c * app - 2 * s * c * apq + s * s * aqq;
    a[q][q] = s * s * app + 2 * s * c * apq + c * c * aqq;
    a[p][q] = 0;
    a[q][p] = 0;
  }
  return Array.from({ length: n }, (_, i) => a[i][i]).sort((x, y) => y - x);
}

/**
 * Solves min ||A x - b||_2 for complex A (m x 3, m >= 3) via complex
 * Householder QR transformations (no normal-equation squaring of κ₂).
 * Returns solution x, rank, and exact spectral condition number κ₂(A).
 */
function solveComplexLeastSquares3(
  aRows: readonly (readonly ComplexNumber[])[],
  bVec: readonly ComplexNumber[],
  singularityTol: number
):
  | { ok: true; x: [ComplexNumber, ComplexNumber, ComplexNumber]; rank: number; kappa2: number }
  | { ok: false; error: string; rank: number; kappa2: number | null } {
  const m = aRows.length;
  const n = 3;
  if (m < n) {
    return {
      ok: false,
      error: `Underdetermined one-port system: ${m} standard(s) provided, minimum ${n} required.`,
      rank: m,
      kappa2: null,
    };
  }

  // Deep copy into mutable working matrices
  const R: ComplexNumber[][] = aRows.map((row) => row.map((z) => complex(z.re, z.im)));
  const rhs: ComplexNumber[] = bVec.map((z) => complex(z.re, z.im));

  // Frobenius norm of A for relative rank tolerance
  let frobSq = 0;
  for (let i = 0; i < m; i += 1) {
    for (let j = 0; j < n; j += 1) {
      frobSq += R[i][j].re * R[i][j].re + R[i][j].im * R[i][j].im;
    }
  }
  const frob = Math.sqrt(frobSq);
  if (!Number.isFinite(frob) || frob <= singularityTol) {
    return { ok: false, error: 'Design matrix norm is zero or non-finite.', rank: 0, kappa2: null };
  }

  // Complex Householder QR
  for (let k = 0; k < n; k += 1) {
    let normSq = 0;
    for (let i = k; i < m; i += 1) {
      normSq += R[i][k].re * R[i][k].re + R[i][k].im * R[i][k].im;
    }
    const colNorm = Math.sqrt(normSq);
    if (colNorm <= 1e-18) continue;

    // Choose phase so v[0] = x[0] + e^{jθ} ||x|| avoids cancellation
    const x0 = R[k][k];
    const x0Mag = complexMag(x0);
    const phase = x0Mag > 1e-18 ? complex(x0.re / x0Mag, x0.im / x0Mag) : complex(1, 0);
    const alpha = complex(phase.re * colNorm, phase.im * colNorm);

    const v: ComplexNumber[] = [];
    v.push(complexAdd(x0, alpha));
    for (let i = k + 1; i < m; i += 1) v.push(R[i][k]);

    let vNormSq = 0;
    for (const vi of v) vNormSq += vi.re * vi.re + vi.im * vi.im;
    if (vNormSq <= 1e-30) continue;

    // Apply H = I - 2 v v^H / (v^H v) to remaining columns of R
    for (let j = k; j < n; j += 1) {
      let dot = complex(0, 0);
      for (let i = k; i < m; i += 1) {
        dot = complexAdd(dot, complexMul(complexConj(v[i - k]), R[i][j]));
      }
      const scale = complex((2 * dot.re) / vNormSq, (2 * dot.im) / vNormSq);
      for (let i = k; i < m; i += 1) {
        R[i][j] = complexSub(R[i][j], complexMul(v[i - k], scale));
      }
    }

    // Apply H to rhs
    let dotB = complex(0, 0);
    for (let i = k; i < m; i += 1) {
      dotB = complexAdd(dotB, complexMul(complexConj(v[i - k]), rhs[i]));
    }
    const scaleB = complex((2 * dotB.re) / vNormSq, (2 * dotB.im) / vNormSq);
    for (let i = k; i < m; i += 1) {
      rhs[i] = complexSub(rhs[i], complexMul(v[i - k], scaleB));
    }
  }

  // Exact spectral singular values of 3x3 upper triangular R via real 6x6 embedding of H = R^H R
  const H: ComplexNumber[][] = Array.from({ length: n }, () =>
    Array.from({ length: n }, () => complex(0, 0))
  );
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      let sum = complex(0, 0);
      for (let r = 0; r < n; r += 1) {
        sum = complexAdd(sum, complexMul(complexConj(R[r][i]), R[r][j]));
      }
      H[i][j] = sum;
    }
  }
  const real6: number[][] = Array.from({ length: 6 }, () => new Array<number>(6).fill(0));
  for (let i = 0; i < 3; i += 1) {
    for (let j = 0; j < 3; j += 1) {
      real6[i][j] = H[i][j].re;
      real6[i][j + 3] = -H[i][j].im;
      real6[i + 3][j] = H[i][j].im;
      real6[i + 3][j + 3] = H[i][j].re;
    }
  }
  const eigs = realSymmetricEigenvaluesJacobi(real6);
  // Each eigenvalue appears twice
  const sVals = [
    Math.sqrt(Math.max(0, eigs[0])),
    Math.sqrt(Math.max(0, eigs[2])),
    Math.sqrt(Math.max(0, eigs[4])),
  ];
  const rankTol = Math.max(singularityTol, 1e-12) * sVals[0];
  const rank = sVals.filter((s) => s > rankTol).length;
  const kappa2 = sVals[2] > 0 ? sVals[0] / sVals[2] : Number.POSITIVE_INFINITY;

  // Check diagonal rank before back-substitution
  const diagTol = Math.max(singularityTol, 1e-12) * frob;
  if (
    rank < 3 ||
    complexMag(R[0][0]) <= diagTol ||
    complexMag(R[1][1]) <= diagTol ||
    complexMag(R[2][2]) <= diagTol
  ) {
    return {
      ok: false,
      error: `Singular or rank-deficient one-port calibration matrix (rank=${rank}/3, κ₂=${Number.isFinite(kappa2) ? kappa2.toExponential(2) : '∞'}).`,
      rank,
      kappa2: Number.isFinite(kappa2) ? kappa2 : null,
    };
  }

  // Back substitution on upper-triangular R[0..2][0..2]
  const x: [ComplexNumber, ComplexNumber, ComplexNumber] = [
    complex(0, 0),
    complex(0, 0),
    complex(0, 0),
  ];
  for (let i = n - 1; i >= 0; i -= 1) {
    let acc = rhs[i];
    for (let j = i + 1; j < n; j += 1) {
      acc = complexSub(acc, complexMul(R[i][j], x[j]));
    }
    const solved = complexDiv(acc, R[i][i]);
    if (!solved || !isComplexFinite(solved)) {
      return { ok: false, error: 'Back-substitution failed due to singular pivot.', rank, kappa2 };
    }
    x[i] = solved;
  }

  return { ok: true, x, rank, kappa2 };
}

function solveOnePortTerms(
  standards: ReadonlyArray<{ id: string; gammaTrue: ComplexNumber; gammaMeas: ComplexNumber }>,
  tol: SoltSolverTolerances
):
  | {
      ok: true;
      ed: ComplexNumber;
      es: ComplexNumber;
      er: ComplexNumber;
      rank: number;
      kappa2: number;
      rmsResidual: number;
      maxResidual: number;
      perStandard: Array<{ standardId: string; magnitude: number }>;
    }
  | {
      ok: false;
      status: SoltPointStatus;
      error: string;
      rank: number;
      kappa2: number | null;
    } {
  if (standards.length < 3) {
    return {
      ok: false,
      status: 'incomplete',
      error: `Need at least 3 reflection standards (Short, Open, Load); got ${standards.length}.`,
      rank: standards.length,
      kappa2: null,
    };
  }

  // Check pairwise distinctness of known standard responses
  let distinctCount = 1;
  for (let i = 1; i < standards.length; i += 1) {
    let isNew = true;
    for (let j = 0; j < i; j += 1) {
      if (complexMag(complexSub(standards[i].gammaTrue, standards[j].gammaTrue)) < tol.minStandardSeparation) {
        isNew = false;
        break;
      }
    }
    if (isNew) distinctCount += 1;
  }
  if (distinctCount < 3) {
    return {
      ok: false,
      status: 'singular',
      error: `Insufficient distinct reflection standards (${distinctCount}/3 unique Γ values within separation ${tol.minStandardSeparation}).`,
      rank: distinctCount,
      kappa2: null,
    };
  }

  // Linear system: E_D + (Γ_i * Γ_Mi) * E_S - Γ_i * Δ_e = Γ_Mi, where Δ_e = E_D * E_S - E_R
  const aRows: ComplexNumber[][] = [];
  const bVec: ComplexNumber[] = [];
  for (const s of standards) {
    if (!isComplexFinite(s.gammaTrue) || !isComplexFinite(s.gammaMeas)) {
      return {
        ok: false,
        status: 'invalid-standard',
        error: `Standard "${s.id}" has non-finite complex reflection value.`,
        rank: 0,
        kappa2: null,
      };
    }
    const gTrue = s.gammaTrue;
    const gMeas = s.gammaMeas;
    aRows.push([complex(1, 0), complexMul(gTrue, gMeas), complex(-gTrue.re, -gTrue.im)]);
    bVec.push(gMeas);
  }

  const qr = solveComplexLeastSquares3(aRows, bVec, tol.singularityTolerance);
  if (!qr.ok) {
    return {
      ok: false,
      status: 'singular',
      error: qr.error,
      rank: qr.rank,
      kappa2: qr.kappa2,
    };
  }

  const [ed, es, deltaE] = qr.x;
  const er = complexSub(complexMul(ed, es), deltaE);
  if (complexMag(er) <= tol.singularityTolerance) {
    return {
      ok: false,
      status: 'singular',
      error: 'Solved reflection tracking term |E_R| is numerically zero (singular tracking).',
      rank: qr.rank,
      kappa2: qr.kappa2,
    };
  }

  // Compute exact measurement-domain residuals Γ_M,i − (E_D + E_R*Γ_i / (1 − E_S*Γ_i))
  let sqSum = 0;
  let maxRes = 0;
  const perStandard: Array<{ standardId: string; magnitude: number }> = [];
  for (const s of standards) {
    const den = complexSub(complex(1, 0), complexMul(es, s.gammaTrue));
    const pred = complexDiv(complexMul(er, s.gammaTrue), den);
    const gammaHat = pred ? complexAdd(ed, pred) : complex(Number.NaN, Number.NaN);
    const resMag = isComplexFinite(gammaHat) ? complexMag(complexSub(s.gammaMeas, gammaHat)) : Number.POSITIVE_INFINITY;
    perStandard.push({ standardId: s.id, magnitude: resMag });
    sqSum += resMag * resMag;
    if (resMag > maxRes) maxRes = resMag;
  }

  return {
    ok: true,
    ed,
    es,
    er,
    rank: qr.rank,
    kappa2: qr.kappa2,
    rmsResidual: Math.sqrt(sqSum / standards.length),
    maxResidual: maxRes,
    perStandard,
  };
}

function findMatchingIndex(
  freqs: readonly number[],
  targetHz: number,
  relTol: number
): number {
  for (let i = 0; i < freqs.length; i += 1) {
    const scale = Math.max(Math.abs(targetHz), Math.abs(freqs[i]), 1);
    if (Math.abs(freqs[i] - targetHz) <= relTol * scale) return i;
  }
  return -1;
}

function emptyResiduals(note: string): SoltFrequencyResiduals {
  return {
    port1Rms: null,
    port1Max: null,
    port1PerStandard: [],
    port2Rms: null,
    port2Max: null,
    port2PerStandard: [],
    thruForwardS11Residual: null,
    thruForwardS21Residual: null,
    thruReverseS22Residual: null,
    thruReverseS12Residual: null,
    note,
  };
}

function emptyConditioning(): SoltFrequencyConditioning {
  return {
    port1Kappa2: null,
    port2Kappa2: null,
    port1Rank: 0,
    port2Rank: 0,
    thruForwardDenomMag: null,
    thruReverseDenomMag: null,
    maxKappa2: null,
    sensitivityIndicator: null,
  };
}

// ── Main Two-Port 12-Term SOLT Solver ────────────────────────────────

export function solveSoltCalibration(params: {
  kit: SoltCalibrationKit;
  measurements: SoltMeasuredDatasetInput;
  tolerances?: Partial<SoltSolverTolerances>;
}): SoltCalibrationSolution {
  const { kit, measurements } = params;
  const tol: SoltSolverTolerances = { ...DEFAULT_SOLT_TOLERANCES, ...(params.tolerances ?? {}) };
  const warnings: string[] = [];

  const standardModelVersions: Record<string, string> = {};
  for (const s of [...kit.port1Standards, ...kit.port2Standards, kit.thruStandard]) {
    standardModelVersions[s.id] = s.modelVersion;
  }

  const baseAssumedTerms =
    measurements.isolationMode === 'assumed-zero-10-term' ? ['E_XF (assumed 0)', 'E_XR (assumed 0)'] : [];

  const baseProvenance: SoltCalibrationProvenance = {
    errorModelConvention: SOLT_ERROR_MODEL_CONVENTION,
    completeness:
      measurements.isolationMode === 'measured-isolation'
        ? 'full-12-term-measured-isolation'
        : '10-term-isolation-assumed-zero',
    isolationMode: measurements.isolationMode,
    kitId: kit.id,
    kitName: kit.name,
    kitVersion: kit.version,
    calibratedAtIso: measurements.measuredAtIso ?? new Date().toISOString(),
    referenceImpedanceOhm: kit.referenceImpedanceOhm,
    minValidFrequencyHz: kit.minFrequencyHz,
    maxValidFrequencyHz: kit.maxFrequencyHz,
    port1StandardIds: measurements.port1Measurements.map((m) => m.standardId),
    port2StandardIds: measurements.port2Measurements.map((m) => m.standardId),
    thruStandardId: kit.thruStandard.id,
    isolationSourceName: measurements.isolationMeasurement?.name ?? null,
    standardModelVersions,
    tolerances: tol,
    assumedTerms: baseAssumedTerms,
    unsupportedTerms: [],
  };

  const fail = (error: string, completeness: SoltCalibrationCompleteness = 'incomplete'): SoltCalibrationSolution => ({
    ok: false,
    fatalError: error,
    errorModelConvention: SOLT_ERROR_MODEL_CONVENTION,
    completeness,
    isolationMode: measurements.isolationMode,
    referenceImpedanceOhm: kit.referenceImpedanceOhm,
    frequencyGridHz: [],
    points: [],
    validCount: 0,
    illConditionedCount: 0,
    singularCount: 0,
    incompleteCount: 0,
    outOfRangeCount: 0,
    provenance: { ...baseProvenance, completeness },
    warnings,
    assumptions: SOLT_ASSUMPTIONS,
    limitations: SOLT_LIMITATIONS,
  });

  if (!Number.isFinite(kit.referenceImpedanceOhm) || kit.referenceImpedanceOhm <= 0) {
    return fail('Calibration kit reference impedance Z0 must be finite and strictly positive.');
  }
  if (
    !Number.isFinite(measurements.referenceImpedanceOhm) ||
    Math.abs(measurements.referenceImpedanceOhm - kit.referenceImpedanceOhm) > tol.impedanceMatchAbsTolOhm
  ) {
    return fail(
      `Reference impedance mismatch: kit Z0=${kit.referenceImpedanceOhm} Ω vs measurements Z0=${measurements.referenceImpedanceOhm} Ω.`
    );
  }
  if (!measurements.thruMeasurement || measurements.thruMeasurement.points.length === 0) {
    return fail('Missing required Thru standard measurement dataset.');
  }
  if (Math.abs(measurements.thruMeasurement.referenceImpedanceOhm - kit.referenceImpedanceOhm) > tol.impedanceMatchAbsTolOhm) {
    return fail(
      `Thru measurement Z0 (${measurements.thruMeasurement.referenceImpedanceOhm} Ω) does not match kit Z0 (${kit.referenceImpedanceOhm} Ω).`
    );
  }
  if (measurements.port1Measurements.length < 3) {
    return fail(`Incomplete Port 1 calibration: ${measurements.port1Measurements.length} standard(s) supplied, minimum 3 required.`);
  }
  if (measurements.port2Measurements.length < 3) {
    return fail(`Incomplete Port 2 calibration: ${measurements.port2Measurements.length} standard(s) supplied, minimum 3 required.`);
  }
  if (measurements.isolationMode === 'measured-isolation') {
    if (!measurements.isolationMeasurement || measurements.isolationMeasurement.points.length === 0) {
      return fail(
        'Isolation mode is "measured-isolation" but no isolation measurement dataset was provided. Supply an isolation measurement or explicitly select "assumed-zero-10-term".'
      );
    }
    if (
      Math.abs(measurements.isolationMeasurement.referenceImpedanceOhm - kit.referenceImpedanceOhm) >
      tol.impedanceMatchAbsTolOhm
    ) {
      return fail(
        `Isolation measurement Z0 (${measurements.isolationMeasurement.referenceImpedanceOhm} Ω) does not match kit Z0 (${kit.referenceImpedanceOhm} Ω).`
      );
    }
  } else {
    warnings.push(
      '10-term mode active: isolation terms E_XF and E_XR are explicitly assumed zero (not measured). Direct port-to-port leakage is not removed.'
    );
  }

  // Canonical frequency grid comes from Thru measurement (strictly increasing, no interpolation)
  const freqGrid = measurements.thruMeasurement.points.map((p) => p.frequencyHz);
  for (let i = 1; i < freqGrid.length; i += 1) {
    if (freqGrid[i] <= freqGrid[i - 1]) {
      return fail(`Thru measurement frequency grid must be strictly increasing (index ${i}).`);
    }
  }

  // Verify every measured standard aligns strictly with Thru frequency grid (no silent interpolation)
  const checkAligned = (label: string, freqs: readonly number[]): string | null => {
    if (freqs.length !== freqGrid.length) {
      return `Frequency-grid mismatch for "${label}": ${freqs.length} points vs Thru ${freqGrid.length} points (no silent interpolation).`;
    }
    for (let i = 0; i < freqGrid.length; i += 1) {
      const scale = Math.max(Math.abs(freqGrid[i]), Math.abs(freqs[i]), 1);
      if (Math.abs(freqs[i] - freqGrid[i]) > tol.frequencyMatchRelTol * scale) {
        return `Frequency-grid mismatch for "${label}" at index ${i}: ${freqs[i]} Hz vs ${freqGrid[i]} Hz.`;
      }
    }
    return null;
  };

  for (const m of measurements.port1Measurements) {
    const err = checkAligned(`Port 1 standard ${m.standardId}`, m.points.map((p) => p.frequencyHz));
    if (err) return fail(err);
  }
  for (const m of measurements.port2Measurements) {
    const err = checkAligned(`Port 2 standard ${m.standardId}`, m.points.map((p) => p.frequencyHz));
    if (err) return fail(err);
  }
  if (measurements.isolationMode === 'measured-isolation' && measurements.isolationMeasurement) {
    const err = checkAligned(
      'Isolation measurement',
      measurements.isolationMeasurement.points.map((p) => p.frequencyHz)
    );
    if (err) return fail(err);
  }

  const p1StdMap = new Map(kit.port1Standards.map((s) => [s.id, s]));
  const p2StdMap = new Map(kit.port2Standards.map((s) => [s.id, s]));

  const points: SoltFrequencyPointSolution[] = [];
  let validCount = 0;
  let illConditionedCount = 0;
  let singularCount = 0;
  let incompleteCount = 0;
  let outOfRangeCount = 0;

  for (let idx = 0; idx < freqGrid.length; idx += 1) {
    const fHz = freqGrid[idx];
    const ptWarnings: string[] = [];

    if (fHz < kit.minFrequencyHz - 1e-9 || fHz > kit.maxFrequencyHz + 1e-9) {
      outOfRangeCount += 1;
      points.push({
        frequencyHz: fHz,
        status: 'out-of-range',
        errorTerms: null,
        residuals: emptyResiduals('Frequency outside calibration kit validity range.'),
        conditioning: emptyConditioning(),
        assumedTerms: baseAssumedTerms,
        unavailableTerms: ['E_DF', 'E_SF', 'E_RF', 'E_LF', 'E_TF', 'E_DR', 'E_SR', 'E_RR', 'E_LR', 'E_TR'],
        failureReason: `Frequency ${fHz} Hz is outside kit range [${kit.minFrequencyHz}, ${kit.maxFrequencyHz}] Hz.`,
        warnings: ptWarnings,
      });
      continue;
    }

    // Evaluate Port 1 standards
    const p1EvalList: Array<{ id: string; gammaTrue: ComplexNumber; gammaMeas: ComplexNumber }> = [];
    let stdErr: string | null = null;
    for (const m of measurements.port1Measurements) {
      const def = p1StdMap.get(m.standardId);
      if (!def) {
        stdErr = `Unknown Port 1 standard definition "${m.standardId}".`;
        break;
      }
      const ev = evaluateOnePortStandard(def, fHz, kit.referenceImpedanceOhm);
      if (!ev.ok) {
        stdErr = ev.error;
        break;
      }
      p1EvalList.push({ id: m.standardId, gammaTrue: ev.gamma, gammaMeas: m.points[idx].gammaMeasured });
    }
    if (stdErr) {
      const isRange = stdErr.includes('outside standard');
      if (isRange) outOfRangeCount += 1;
      else singularCount += 1;
      points.push({
        frequencyHz: fHz,
        status: isRange ? 'out-of-range' : 'invalid-standard',
        errorTerms: null,
        residuals: emptyResiduals(stdErr),
        conditioning: emptyConditioning(),
        assumedTerms: baseAssumedTerms,
        unavailableTerms: ['E_DF', 'E_SF', 'E_RF', 'E_LF', 'E_TF', 'E_DR', 'E_SR', 'E_RR', 'E_LR', 'E_TR'],
        failureReason: stdErr,
        warnings: ptWarnings,
      });
      continue;
    }

    // Evaluate Port 2 standards
    const p2EvalList: Array<{ id: string; gammaTrue: ComplexNumber; gammaMeas: ComplexNumber }> = [];
    for (const m of measurements.port2Measurements) {
      const def = p2StdMap.get(m.standardId);
      if (!def) {
        stdErr = `Unknown Port 2 standard definition "${m.standardId}".`;
        break;
      }
      const ev = evaluateOnePortStandard(def, fHz, kit.referenceImpedanceOhm);
      if (!ev.ok) {
        stdErr = ev.error;
        break;
      }
      p2EvalList.push({ id: m.standardId, gammaTrue: ev.gamma, gammaMeas: m.points[idx].gammaMeasured });
    }
    if (stdErr) {
      const isRange = stdErr.includes('outside standard');
      if (isRange) outOfRangeCount += 1;
      else singularCount += 1;
      points.push({
        frequencyHz: fHz,
        status: isRange ? 'out-of-range' : 'invalid-standard',
        errorTerms: null,
        residuals: emptyResiduals(stdErr),
        conditioning: emptyConditioning(),
        assumedTerms: baseAssumedTerms,
        unavailableTerms: ['E_DF', 'E_SF', 'E_RF', 'E_LF', 'E_TF', 'E_DR', 'E_SR', 'E_RR', 'E_LR', 'E_TR'],
        failureReason: stdErr,
        warnings: ptWarnings,
      });
      continue;
    }

    const p1Sol = solveOnePortTerms(p1EvalList, tol);
    const p2Sol = solveOnePortTerms(p2EvalList, tol);
    if (!p1Sol.ok || !p2Sol.ok) {
      const reason = !p1Sol.ok ? `Port 1: ${p1Sol.error}` : !p2Sol.ok ? `Port 2: ${p2Sol.error}` : 'One-port solver failed.';
      const st = !p1Sol.ok ? p1Sol.status : !p2Sol.ok ? p2Sol.status : 'singular';
      if (st === 'incomplete') incompleteCount += 1;
      else singularCount += 1;
      points.push({
        frequencyHz: fHz,
        status: st,
        errorTerms: null,
        residuals: emptyResiduals(reason),
        conditioning: {
          ...emptyConditioning(),
          port1Kappa2: p1Sol.kappa2,
          port2Kappa2: p2Sol.kappa2,
          port1Rank: p1Sol.rank,
          port2Rank: p2Sol.rank,
        },
        assumedTerms: baseAssumedTerms,
        unavailableTerms: ['E_DF', 'E_SF', 'E_RF', 'E_LF', 'E_TF', 'E_DR', 'E_SR', 'E_RR', 'E_LR', 'E_TR'],
        failureReason: reason,
        warnings: ptWarnings,
      });
      continue;
    }

    // Evaluate Thru standard true response
    const thruEval = evaluateThruStandard(kit.thruStandard, fHz, kit.referenceImpedanceOhm);
    if (!thruEval.ok) {
      const isRange = thruEval.error.includes('outside Thru');
      if (isRange) outOfRangeCount += 1;
      else singularCount += 1;
      points.push({
        frequencyHz: fHz,
        status: isRange ? 'out-of-range' : 'invalid-standard',
        errorTerms: null,
        residuals: emptyResiduals(thruEval.error),
        conditioning: {
          ...emptyConditioning(),
          port1Kappa2: p1Sol.kappa2,
          port2Kappa2: p2Sol.kappa2,
          port1Rank: p1Sol.rank,
          port2Rank: p2Sol.rank,
        },
        assumedTerms: baseAssumedTerms,
        unavailableTerms: ['E_LF', 'E_TF', 'E_LR', 'E_TR'],
        failureReason: thruEval.error,
        warnings: ptWarnings,
      });
      continue;
    }

    // Isolation terms
    const exf =
      measurements.isolationMode === 'measured-isolation' && measurements.isolationMeasurement
        ? measurements.isolationMeasurement.points[idx].sParams.s21
        : complex(0, 0);
    const exr =
      measurements.isolationMode === 'measured-isolation' && measurements.isolationMeasurement
        ? measurements.isolationMeasurement.points[idx].sParams.s12
        : complex(0, 0);

    // Solve Load Match & Transmission Tracking from measured Thru S_TM and known S_T
    const sT = thruEval.sParams;
    const sTM = measurements.thruMeasurement.points[idx].sParams;
    const deltaT = complexSub(complexMul(sT.s11, sT.s22), complexMul(sT.s21, sT.s12));

    const gF = complexDiv(complexSub(sTM.s11, p1Sol.ed), p1Sol.er);
    const gR = complexDiv(complexSub(sTM.s22, p2Sol.ed), p2Sol.er);
    if (!gF || !gR) {
      singularCount += 1;
      points.push({
        frequencyHz: fHz,
        status: 'singular',
        errorTerms: null,
        residuals: emptyResiduals('Reflection tracking E_R is singular during Thru solve.'),
        conditioning: emptyConditioning(),
        assumedTerms: baseAssumedTerms,
        unavailableTerms: ['E_LF', 'E_TF', 'E_LR', 'E_TR'],
        failureReason: 'Singular reflection tracking term during Thru solve.',
        warnings: ptWarnings,
      });
      continue;
    }

    // Forward load match: E_LF = [gF(1 - E_SF*T11) - T11] / [gF(T22 - E_SF*ΔT) - ΔT]
    const numF = complexSub(
      complexMul(gF, complexSub(complex(1, 0), complexMul(p1Sol.es, sT.s11))),
      sT.s11
    );
    const denF = complexSub(
      complexMul(gF, complexSub(sT.s22, complexMul(p1Sol.es, deltaT))),
      deltaT
    );
    const elf = complexDiv(numF, denF);

    // Reverse load match: E_LR = [gR(1 - E_SR*T22) - T22] / [gR(T11 - E_SR*ΔT) - ΔT]
    const numR = complexSub(
      complexMul(gR, complexSub(complex(1, 0), complexMul(p2Sol.es, sT.s22))),
      sT.s22
    );
    const denR = complexSub(
      complexMul(gR, complexSub(sT.s11, complexMul(p2Sol.es, deltaT))),
      deltaT
    );
    const elr = complexDiv(numR, denR);

    const denFMag = complexMag(denF);
    const denRMag = complexMag(denR);
    if (!elf || !elr || denFMag <= tol.singularityTolerance || denRMag <= tol.singularityTolerance) {
      singularCount += 1;
      points.push({
        frequencyHz: fHz,
        status: 'singular',
        errorTerms: null,
        residuals: emptyResiduals('Singular load-match denominator in Thru solution.'),
        conditioning: {
          port1Kappa2: p1Sol.kappa2,
          port2Kappa2: p2Sol.kappa2,
          port1Rank: p1Sol.rank,
          port2Rank: p2Sol.rank,
          thruForwardDenomMag: denFMag,
          thruReverseDenomMag: denRMag,
          maxKappa2: Math.max(p1Sol.kappa2, p2Sol.kappa2),
          sensitivityIndicator: Math.max(p1Sol.kappa2, p2Sol.kappa2),
        },
        assumedTerms: baseAssumedTerms,
        unavailableTerms: ['E_LF', 'E_TF', 'E_LR', 'E_TR'],
        failureReason: 'Thru load-match equation denominator is numerically singular.',
        warnings: ptWarnings,
      });
      continue;
    }

    const dft = complexAdd(
      complexSub(complexSub(complex(1, 0), complexMul(p1Sol.es, sT.s11)), complexMul(elf, sT.s22)),
      complexMul(complexMul(p1Sol.es, elf), deltaT)
    );
    const drt = complexAdd(
      complexSub(complexSub(complex(1, 0), complexMul(p2Sol.es, sT.s22)), complexMul(elr, sT.s11)),
      complexMul(complexMul(p2Sol.es, elr), deltaT)
    );
    const etf = complexDiv(complexMul(complexSub(sTM.s21, exf), dft), sT.s21);
    const etr = complexDiv(complexMul(complexSub(sTM.s12, exr), drt), sT.s12);

    if (
      !etf ||
      !etr ||
      complexMag(etf) <= tol.singularityTolerance ||
      complexMag(etr) <= tol.singularityTolerance
    ) {
      singularCount += 1;
      points.push({
        frequencyHz: fHz,
        status: 'singular',
        errorTerms: null,
        residuals: emptyResiduals('Transmission tracking term E_T is singular (Thru transmission zero or open).'),
        conditioning: {
          port1Kappa2: p1Sol.kappa2,
          port2Kappa2: p2Sol.kappa2,
          port1Rank: p1Sol.rank,
          port2Rank: p2Sol.rank,
          thruForwardDenomMag: denFMag,
          thruReverseDenomMag: denRMag,
          maxKappa2: Math.max(p1Sol.kappa2, p2Sol.kappa2),
          sensitivityIndicator: Math.max(p1Sol.kappa2, p2Sol.kappa2),
        },
        assumedTerms: baseAssumedTerms,
        unavailableTerms: ['E_TF', 'E_TR'],
        failureReason: 'Solved transmission tracking |E_TF| or |E_TR| is numerically zero.',
        warnings: ptWarnings,
      });
      continue;
    }

    const terms: SoltErrorTerms = {
      edf: p1Sol.ed,
      esf: p1Sol.es,
      erf: p1Sol.er,
      elf,
      etf,
      exf,
      edr: p2Sol.ed,
      esr: p2Sol.es,
      err: p2Sol.er,
      elr,
      etr,
      exr,
    };

    // Thru forward/reverse residual consistency check
    const thruFwd = applySoltForwardErrorModel(sT, terms);
    const thruRes11 = thruFwd.ok ? complexMag(complexSub(sTM.s11, thruFwd.sMeasured.s11)) : null;
    const thruRes21 = thruFwd.ok ? complexMag(complexSub(sTM.s21, thruFwd.sMeasured.s21)) : null;
    const thruRes22 = thruFwd.ok ? complexMag(complexSub(sTM.s22, thruFwd.sMeasured.s22)) : null;
    const thruRes12 = thruFwd.ok ? complexMag(complexSub(sTM.s12, thruFwd.sMeasured.s12)) : null;

    const maxKappa = Math.max(p1Sol.kappa2, p2Sol.kappa2);
    const isIllCond = maxKappa >= tol.illConditionedThreshold;
    if (isIllCond) {
      illConditionedCount += 1;
      ptWarnings.push(
        `Poorly conditioned calibration matrix: max κ₂(A) = ${maxKappa.toFixed(1)} ≥ ${tol.illConditionedThreshold}. Small standard errors can amplify strongly.`
      );
    } else {
      validCount += 1;
    }

    points.push({
      frequencyHz: fHz,
      status: isIllCond ? 'ill-conditioned' : 'valid',
      errorTerms: terms,
      residuals: {
        port1Rms: p1Sol.rmsResidual,
        port1Max: p1Sol.maxResidual,
        port1PerStandard: p1Sol.perStandard,
        port2Rms: p2Sol.rmsResidual,
        port2Max: p2Sol.maxResidual,
        port2PerStandard: p2Sol.perStandard,
        thruForwardS11Residual: thruRes11,
        thruForwardS21Residual: thruRes21,
        thruReverseS22Residual: thruRes22,
        thruReverseS12Residual: thruRes12,
        note: 'Calibration residuals reflect mathematical fit consistency with the supplied standard models — they do NOT prove physical accuracy or DUT uncertainty.',
      },
      conditioning: {
        port1Kappa2: p1Sol.kappa2,
        port2Kappa2: p2Sol.kappa2,
        port1Rank: p1Sol.rank,
        port2Rank: p2Sol.rank,
        thruForwardDenomMag: denFMag,
        thruReverseDenomMag: denRMag,
        maxKappa2: maxKappa,
        sensitivityIndicator: maxKappa,
      },
      assumedTerms: baseAssumedTerms,
      unavailableTerms: [],
      failureReason: null,
      warnings: ptWarnings,
    });
  }

  const anySolved = validCount + illConditionedCount > 0;
  return {
    ok: anySolved,
    fatalError: anySolved ? null : 'No frequency points produced a valid SOLT calibration solution.',
    errorModelConvention: SOLT_ERROR_MODEL_CONVENTION,
    completeness: baseProvenance.completeness,
    isolationMode: measurements.isolationMode,
    referenceImpedanceOhm: kit.referenceImpedanceOhm,
    frequencyGridHz: freqGrid,
    points,
    validCount,
    illConditionedCount,
    singularCount,
    incompleteCount,
    outOfRangeCount,
    provenance: baseProvenance,
    warnings,
    assumptions: SOLT_ASSUMPTIONS,
    limitations: SOLT_LIMITATIONS,
  };
}

// ── Educational Presets & Synthetic Demo Bundle ──────────────────────

export function createIdealSoltKit(
  referenceImpedanceOhm = 50,
  minFrequencyHz = 100e6,
  maxFrequencyHz = 6e9
): SoltCalibrationKit {
  const mk = (id: string, label: string, kind: SoltStandardDefinition['kind']): SoltStandardDefinition => ({
    id,
    label,
    kind,
    isIdeal: true,
    modelVersion: 'ideal-v1',
    referencePlaneNote: 'Coincident with test-port reference plane (zero electrical delay, zero loss, zero parasitics).',
    minFrequencyHz,
    maxFrequencyHz,
  });
  return {
    id: 'mogedlab-ideal-solt',
    name: 'Ideal SOLT Kit (Educational)',
    description: 'Ideal Short (Γ=−1), Open (Γ=+1), Matched Load (Γ=0), and zero-length Thru (S21=S12=1).',
    version: '1.0.0',
    isEducationalPreset: true,
    referenceImpedanceOhm,
    minFrequencyHz,
    maxFrequencyHz,
    port1Standards: [mk('p1-short', 'Port 1 Ideal Short', 'short'), mk('p1-open', 'Port 1 Ideal Open', 'open'), mk('p1-load', 'Port 1 Ideal Load', 'load')],
    port2Standards: [mk('p2-short', 'Port 2 Ideal Short', 'short'), mk('p2-open', 'Port 2 Ideal Open', 'open'), mk('p2-load', 'Port 2 Ideal Load', 'load')],
    thruStandard: mk('thru', 'Ideal Zero-Length Thru', 'thru'),
    notes: ['Educational ideal standard definitions. Not tied to any physical laboratory calibration kit.'],
  };
}

export function createEducationalNonIdealSoltKit(
  referenceImpedanceOhm = 50,
  minFrequencyHz = 100e6,
  maxFrequencyHz = 6e9
): SoltCalibrationKit {
  return {
    id: 'mogedlab-edu-nonideal-solt',
    name: 'Non-Ideal 3.5 mm Demo Kit (Educational)',
    description: 'Illustrative non-ideal SOLT kit with offset delays, conductor loss, short inductance, open fringing capacitance, and imperfect load.',
    version: '1.0.0',
    isEducationalPreset: true,
    referenceImpedanceOhm,
    minFrequencyHz,
    maxFrequencyHz,
    port1Standards: [
      {
        id: 'p1-short',
        label: 'Port 1 Offset Short',
        kind: 'short',
        isIdeal: false,
        modelVersion: 'poly-offset-v1',
        referencePlaneNote: 'Short plane offset by τ = 16.5 ps with parasitic inductance L0 = 1.2 pH.',
        minFrequencyHz,
        maxFrequencyHz,
        offsetLine: { offsetDelayS: 16.5e-12, offsetLossOhmPerS: 2.2e9, offsetZ0Ohm: referenceImpedanceOhm },
        shortInductance: { c0: 1.2e-12, c1: -1.5e-24, c2: 0, c3: 0 },
      },
      {
        id: 'p1-open',
        label: 'Port 1 Offset Open',
        kind: 'open',
        isIdeal: false,
        modelVersion: 'poly-offset-v1',
        referencePlaneNote: 'Open plane offset by τ = 18.0 ps with fringing capacitance C0 = 42 fF.',
        minFrequencyHz,
        maxFrequencyHz,
        offsetLine: { offsetDelayS: 18.0e-12, offsetLossOhmPerS: 2.2e9, offsetZ0Ohm: referenceImpedanceOhm },
        openCapacitance: { c0: 42e-15, c1: -1.2e-27, c2: 0, c3: 0 },
      },
      {
        id: 'p1-load',
        label: 'Port 1 Mismatched Load',
        kind: 'load',
        isIdeal: false,
        modelVersion: 'fixed-z-v1',
        referencePlaneNote: 'Non-ideal broadband load modeled as Z_L = 50.8 + j0.4 Ω.',
        minFrequencyHz,
        maxFrequencyHz,
        loadImpedanceOhm: complex(referenceImpedanceOhm + 0.8, 0.4),
      },
    ],
    port2Standards: [
      {
        id: 'p2-short',
        label: 'Port 2 Offset Short',
        kind: 'short',
        isIdeal: false,
        modelVersion: 'poly-offset-v1',
        referencePlaneNote: 'Short plane offset by τ = 16.5 ps with parasitic inductance L0 = 1.2 pH.',
        minFrequencyHz,
        maxFrequencyHz,
        offsetLine: { offsetDelayS: 16.5e-12, offsetLossOhmPerS: 2.2e9, offsetZ0Ohm: referenceImpedanceOhm },
        shortInductance: { c0: 1.2e-12, c1: -1.5e-24, c2: 0, c3: 0 },
      },
      {
        id: 'p2-open',
        label: 'Port 2 Offset Open',
        kind: 'open',
        isIdeal: false,
        modelVersion: 'poly-offset-v1',
        referencePlaneNote: 'Open plane offset by τ = 18.0 ps with fringing capacitance C0 = 42 fF.',
        minFrequencyHz,
        maxFrequencyHz,
        offsetLine: { offsetDelayS: 18.0e-12, offsetLossOhmPerS: 2.2e9, offsetZ0Ohm: referenceImpedanceOhm },
        openCapacitance: { c0: 42e-15, c1: -1.2e-27, c2: 0, c3: 0 },
      },
      {
        id: 'p2-load',
        label: 'Port 2 Mismatched Load',
        kind: 'load',
        isIdeal: false,
        modelVersion: 'fixed-z-v1',
        referencePlaneNote: 'Non-ideal broadband load modeled as Z_L = 50.6 − j0.3 Ω.',
        minFrequencyHz,
        maxFrequencyHz,
        loadImpedanceOhm: complex(referenceImpedanceOhm + 0.6, -0.3),
      },
    ],
    thruStandard: {
      id: 'thru',
      label: 'Offset Lossy Thru',
      kind: 'thru',
      isIdeal: false,
      modelVersion: 'offset-line-v1',
      referencePlaneNote: 'Finite-length Thru with τ = 24 ps, loss = 1.8 GΩ/s, Z0_off = 50 Ω.',
      minFrequencyHz,
      maxFrequencyHz,
      offsetLine: { offsetDelayS: 24e-12, offsetLossOhmPerS: 1.8e9, offsetZ0Ohm: referenceImpedanceOhm },
    },
    notes: [
      'EDUCATIONAL EXAMPLE ONLY — parameters are illustrative and do NOT represent a real vendor calibration certificate.',
    ],
  };
}

export function createSyntheticSoltDemoBundle(kitKind: 'non-ideal' | 'ideal' = 'non-ideal') {
  const z0 = 50;
  const fStart = 500e6;
  const fStop = 5e9;
  const fRes = generateFrequencyGrid({ startHz: fStart, stopHz: fStop, points: 19, spacing: 'linear' });
  const freqs: readonly number[] = fRes.ok && fRes.value ? fRes.value : [1e9, 2e9, 3e9];
  const kit = kitKind === 'ideal' ? createIdealSoltKit(z0, fStart, fStop) : createEducationalNonIdealSoltKit(z0, fStart, fStop);

  // Realistic smooth synthetic VNA error box across frequency
  const errorAtFreq = (fHz: number): SoltErrorTerms => {
    const fn = fHz / 1e9;
    const ph = -0.35 * fn;
    const rot = (mag: number, angle: number) => complex(mag * Math.cos(angle), mag * Math.sin(angle));
    return {
      edf: rot(0.045 + 0.004 * fn, -0.7 * fn),
      esf: rot(0.09 + 0.006 * fn, 0.5 * fn),
      erf: rot(0.92 - 0.015 * fn, ph),
      elf: rot(0.08 + 0.005 * fn, -0.4 * fn),
      etf: rot(0.86 - 0.02 * fn, -0.65 * fn),
      exf: rot(0.0018, 1.1 * fn),
      edr: rot(0.04 + 0.003 * fn, 0.6 * fn),
      esr: rot(0.085 + 0.005 * fn, -0.45 * fn),
      err: rot(0.91 - 0.012 * fn, ph - 0.1),
      elr: rot(0.075 + 0.004 * fn, 0.35 * fn),
      etr: rot(0.85 - 0.018 * fn, -0.62 * fn),
      exr: rot(0.0015, -0.9 * fn),
    };
  };

  // True illustrative DUT: slightly mismatched 6 dB attenuator + phase delay
  const trueDutAtFreq = (fHz: number): TwoPortSParameters => {
    const fn = fHz / 1e9;
    const ang = -0.42 * fn;
    const s21 = complex(0.5 * Math.cos(ang), 0.5 * Math.sin(ang));
    const s11 = complex(0.14 * Math.cos(0.5 * fn), -0.14 * Math.sin(0.5 * fn));
    const s22 = complex(0.11 * Math.cos(-0.3 * fn), 0.11 * Math.sin(-0.3 * fn));
    return { s11, s12: s21, s21, s22 };
  };

  const p1Meas = kit.port1Standards.map((std) => ({
    standardId: std.id,
    port: 1 as const,
    sourceName: `Synthetic ${std.label}`,
    points: freqs.map((fHz) => {
      const e = errorAtFreq(fHz);
      const ev = evaluateOnePortStandard(std, fHz, z0);
      const g = ev.ok ? ev.gamma : complex(0, 0);
      const den = complexSub(complex(1, 0), complexMul(e.esf, g));
      const gM = complexAdd(e.edf, complexDiv(complexMul(e.erf, g), den) ?? complex(0, 0));
      return { frequencyHz: fHz, gammaMeasured: gM };
    }),
  }));

  const p2Meas = kit.port2Standards.map((std) => ({
    standardId: std.id,
    port: 2 as const,
    sourceName: `Synthetic ${std.label}`,
    points: freqs.map((fHz) => {
      const e = errorAtFreq(fHz);
      const ev = evaluateOnePortStandard(std, fHz, z0);
      const g = ev.ok ? ev.gamma : complex(0, 0);
      const den = complexSub(complex(1, 0), complexMul(e.esr, g));
      const gM = complexAdd(e.edr, complexDiv(complexMul(e.err, g), den) ?? complex(0, 0));
      return { frequencyHz: fHz, gammaMeasured: gM };
    }),
  }));

  const thruDataset = buildTwoPortDataset({
    id: 'solt-demo-thru',
    name: 'Synthetic Measured Thru',
    description: 'Synthetic uncalibrated Thru measurement with 12-term VNA errors applied.',
    referenceImpedanceOhm: z0,
    sourceKind: 'custom-table',
    equationsNote: 'Generated by exact forward 12-term error model.',
    rawPoints: freqs.map((fHz) => {
      const e = errorAtFreq(fHz);
      const ev = evaluateThruStandard(kit.thruStandard, fHz, z0);
      const sT = ev.ok ? ev.sParams : { s11: complex(0, 0), s12: complex(1, 0), s21: complex(1, 0), s22: complex(0, 0) };
      const fw = applySoltForwardErrorModel(sT, e);
      return { frequencyHz: fHz, sParams: fw.ok ? fw.sMeasured : sT };
    }),
  });

  const isolationDataset = buildTwoPortDataset({
    id: 'solt-demo-iso',
    name: 'Synthetic Isolation (Matched Loads)',
    description: 'Separate matched-load isolation measurement yielding E_XF and E_XR.',
    referenceImpedanceOhm: z0,
    sourceKind: 'custom-table',
    equationsNote: 'S21M_iso = E_XF, S12M_iso = E_XR.',
    rawPoints: freqs.map((fHz) => {
      const e = errorAtFreq(fHz);
      return {
        frequencyHz: fHz,
        sParams: { s11: e.edf, s21: e.exf, s12: e.exr, s22: e.edr },
      };
    }),
  });

  const trueDutDataset = buildTwoPortDataset({
    id: 'solt-demo-dut-true',
    name: 'Reference True DUT (Synthetic)',
    description: 'Known ground-truth DUT for verification comparison.',
    referenceImpedanceOhm: z0,
    sourceKind: 'ideal-model',
    equationsNote: 'Known mismatched 6 dB attenuator with electrical phase delay.',
    rawPoints: freqs.map((fHz) => ({ frequencyHz: fHz, sParams: trueDutAtFreq(fHz) })),
  });

  const measuredDutDataset = buildTwoPortDataset({
    id: 'solt-demo-dut-meas',
    name: 'Synthetic Measured DUT (Uncalibrated)',
    description: 'Ground-truth DUT corrupted by the 12-term VNA error box.',
    referenceImpedanceOhm: z0,
    sourceKind: 'custom-table',
    equationsNote: 'Generated by applySoltForwardErrorModel(S_true, E).',
    rawPoints: freqs.map((fHz) => {
      const e = errorAtFreq(fHz);
      const fw = applySoltForwardErrorModel(trueDutAtFreq(fHz), e);
      return { frequencyHz: fHz, sParams: fw.ok ? fw.sMeasured : trueDutAtFreq(fHz) };
    }),
  });

  return {
    kit,
    measurements: {
      referenceImpedanceOhm: z0,
      port1Measurements: p1Meas,
      port2Measurements: p2Meas,
      thruMeasurement: thruDataset,
      isolationMeasurement: isolationDataset,
      isolationMode: 'measured-isolation' as const,
      measuredAtIso: '2026-01-01T00:00:00.000Z',
    } satisfies SoltMeasuredDatasetInput,
    measuredDutDataset,
    trueDutDataset,
    findMatchingIndex,
  };
}
