import type { ComplexNumber } from '../../types/virtualLabComplexImpedance';
import type { TwoPortDataset, TwoPortSParameters } from '../../types/virtualLabSParameters';
import type {
  ComplexMatrix,
  MultiportCheckStatus,
  MultiportDatasetDiagnostics,
  MultiportExcitationResult,
  MultiportFrequencyPoint,
  MultiportNetworkDataset,
  MultiportPointDiagnostics,
  MultiportPortDefinition,
  MultiportPropertyResult,
  MultiportScalarMetric,
  MultiportSourceKind,
  MultiportTerminatedReflectionResult,
} from '../../types/virtualLabMultiport';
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
  isComplexFinite,
} from './complexImpedance';
import { buildTwoPortDataset } from './sParameters';

/**
 * Pure TypeScript generalized N-port S-parameter analysis engine.
 *
 * Mathematical basis:
 * - Passivity (equal real Z0 > 0): I − S†S ≽ 0  ⇔  σ_max(S) <= 1 + tol.
 *   Eigenvalues of the Hermitian matrix H = I − S†S are computed via cyclic
 *   Jacobi diagonalization on the exact 2N×2N real symmetric block embedding
 *   [[Re(H), −Im(H)], [Im(H), Re(H)]]. Every eigenvalue of H appears with exact
 *   multiplicity 2, guaranteeing stable convergence for any finite N.
 * - Reciprocity (equal real Z0 > 0): ||S − S^T||_F <= tol.
 * - Losslessness (equal real Z0 > 0): ||I − S†S||_F <= tol.
 * - Terminated input reflection: exact Schur complement
 *     Γ_in,k = S_kk + S_kR · (diag(1/Γ_R) − S_RR)^{-1} · S_Rk
 *   rewritten without dividing by Γ_R = 0 as:
 *     Γ_in,k = S_kk + S_kR · Γ_R · (I − S_RR · Γ_R)^{-1} · S_Rk.
 */

export const MULTIPORT_PASSIVITY_TOL = 1e-9;
export const MULTIPORT_RECIPROCITY_TOL = 1e-9;
export const MULTIPORT_LOSSLESS_TOL = 1e-9;
export const MULTIPORT_Z0_REL_TOL = 1e-9;
export const MULTIPORT_SINGULARITY_TOL = 1e-12;
export const MULTIPORT_ILL_CONDITION_THRESHOLD = 1e8;

// ── Complex Matrix Helpers ───────────────────────────────────────────

export function cloneMatrix(m: ComplexMatrix): ComplexNumber[][] {
  return m.map((row) => row.map((v) => complex(v.re, v.im)));
}

export function createIdentityMatrix(n: number): ComplexNumber[][] {
  const out: ComplexNumber[][] = Array.from({ length: n }, () =>
    Array.from({ length: n }, () => complex(0, 0))
  );
  for (let i = 0; i < n; i += 1) out[i][i] = complex(1, 0);
  return out;
}

export function createZeroMatrix(rows: number, cols: number): ComplexNumber[][] {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => complex(0, 0))
  );
}

export function multiplyComplexMatrices(a: ComplexMatrix, b: ComplexMatrix): ComplexNumber[][] {
  const m = a.length;
  const kDim = a[0]?.length ?? 0;
  const n = b[0]?.length ?? 0;
  const out = createZeroMatrix(m, n);
  for (let i = 0; i < m; i += 1) {
    for (let j = 0; j < n; j += 1) {
      let re = 0;
      let im = 0;
      for (let k = 0; k < kDim; k += 1) {
        const av = a[i][k];
        const bv = b[k][j];
        re += av.re * bv.re - av.im * bv.im;
        im += av.re * bv.im + av.im * bv.re;
      }
      out[i][j] = complex(re, im);
    }
  }
  return out;
}

export function conjugateTranspose(a: ComplexMatrix): ComplexNumber[][] {
  const m = a.length;
  const n = a[0]?.length ?? 0;
  const out = createZeroMatrix(n, m);
  for (let i = 0; i < m; i += 1) {
    for (let j = 0; j < n; j += 1) {
      out[j][i] = complexConj(a[i][j]);
    }
  }
  return out;
}

export function frobeniusNorm(a: ComplexMatrix): number {
  let sumSq = 0;
  for (let i = 0; i < a.length; i += 1) {
    for (let j = 0; j < a[i].length; j += 1) {
      const v = a[i][j];
      sumSq += v.re * v.re + v.im * v.im;
    }
  }
  return Math.sqrt(sumSq);
}

export function isMatrixSquareFinite(m: ComplexMatrix, expectedDim?: number): {
  ok: boolean;
  error?: string;
} {
  if (!Array.isArray(m) || m.length === 0) {
    return { ok: false, error: 'Scattering matrix must be a non-empty 2D array.' };
  }
  const n = expectedDim ?? m.length;
  if (m.length !== n) {
    return { ok: false, error: `Expected ${n}×${n} S-matrix, received ${m.length} rows.` };
  }
  for (let i = 0; i < n; i += 1) {
    const row = m[i];
    if (!Array.isArray(row) || row.length !== n) {
      return {
        ok: false,
        error: `Malformed S-matrix row ${i + 1}: expected ${n} columns, received ${row?.length ?? 0}.`,
      };
    }
    for (let j = 0; j < n; j += 1) {
      if (!isComplexFinite(row[j])) {
        return {
          ok: false,
          error: `Non-finite complex entry at S(${i + 1},${j + 1}).`,
        };
      }
    }
  }
  return { ok: true };
}

export function areReferenceImpedancesEqual(
  z0List: readonly number[],
  relTol = MULTIPORT_Z0_REL_TOL
): boolean {
  if (z0List.length <= 1) return true;
  const first = z0List[0];
  if (!Number.isFinite(first) || first <= 0) return false;
  for (let i = 1; i < z0List.length; i += 1) {
    const z = z0List[i];
    if (!Number.isFinite(z) || z <= 0) return false;
    const scale = Math.max(first, z, 1e-12);
    if (Math.abs(z - first) > relTol * scale) return false;
  }
  return true;
}

export function validateReferenceImpedances(
  z0List: readonly number[],
  expectedPortCount: number
): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!Array.isArray(z0List) || z0List.length !== expectedPortCount) {
    errors.push(
      `Expected ${expectedPortCount} port reference impedances, received ${z0List?.length ?? 0}.`
    );
    return { ok: false, errors };
  }
  for (let i = 0; i < z0List.length; i += 1) {
    const z = z0List[i];
    if (!Number.isFinite(z) || z <= 0) {
      errors.push(
        `Invalid reference impedance at Port ${i + 1}: Z0 must be finite and strictly positive (> 0 Ω).`
      );
    }
  }
  return { ok: errors.length === 0, errors };
}

// ── Complex Linear Solver (Gaussian Elimination with Partial Pivoting) ──

export interface ComplexLinearSolveResult {
  readonly ok: boolean;
  readonly singular: boolean;
  readonly error?: string;
  /** Solution matrix X (n×k) satisfying A·X = B. */
  readonly x: ComplexNumber[][] | null;
  /** Heuristic scale-aware condition estimate (max_pivot_norm / min_pivot_mag). */
  readonly conditionEstimate: number | null;
}

/**
 * Solves A · X = B for complex square matrix A (n×n) and RHS matrix B (n×k)
 * using Gaussian elimination with partial pivoting and explicit singularity checks.
 */
export function solveComplexLinearSystem(
  aInput: ComplexMatrix,
  bInput: ComplexMatrix,
  singularityTol = MULTIPORT_SINGULARITY_TOL
): ComplexLinearSolveResult {
  const n = aInput.length;
  const kDim = bInput[0]?.length ?? 0;
  if (n === 0 || bInput.length !== n || kDim === 0) {
    return {
      ok: false,
      singular: false,
      error: 'Incompatible matrix dimensions for linear solve A·X = B.',
      x: null,
      conditionEstimate: null,
    };
  }

  const a = cloneMatrix(aInput);
  const b = cloneMatrix(bInput);
  const maxEntryMag = a.reduce(
    (mx, row) => row.reduce((rmx, v) => Math.max(rmx, complexMag(v)), mx),
    0
  );
  const effTol = singularityTol * Math.max(1, maxEntryMag);
  let maxPivot = 0;
  let minPivot = Infinity;

  for (let col = 0; col < n; col += 1) {
    let pivotRow = col;
    let bestMag = complexMag(a[col][col]);
    for (let row = col + 1; row < n; row += 1) {
      const m = complexMag(a[row][col]);
      if (m > bestMag) {
        bestMag = m;
        pivotRow = row;
      }
    }
    if (!Number.isFinite(bestMag) || bestMag <= effTol) {
      return {
        ok: false,
        singular: true,
        error: `Singular or near-singular matrix at pivot ${col + 1} (|pivot| = ${bestMag.toExponential(2)}).`,
        x: null,
        conditionEstimate: Infinity,
      };
    }
    maxPivot = Math.max(maxPivot, bestMag);
    minPivot = Math.min(minPivot, bestMag);

    if (pivotRow !== col) {
      const tmpA = a[col];
      a[col] = a[pivotRow];
      a[pivotRow] = tmpA;
      const tmpB = b[col];
      b[col] = b[pivotRow];
      b[pivotRow] = tmpB;
    }

    const pivot = a[col][col];
    for (let row = col + 1; row < n; row += 1) {
      const factor = complexDiv(a[row][col], pivot);
      if (!factor) {
        return {
          ok: false,
          singular: true,
          error: `Division singularity during elimination at row ${row + 1}.`,
          x: null,
          conditionEstimate: Infinity,
        };
      }
      a[row][col] = complex(0, 0);
      for (let j = col + 1; j < n; j += 1) {
        a[row][j] = complexSub(a[row][j], complexMul(factor, a[col][j]));
      }
      for (let j = 0; j < kDim; j += 1) {
        b[row][j] = complexSub(b[row][j], complexMul(factor, b[col][j]));
      }
    }
  }

  const x = createZeroMatrix(n, kDim);
  for (let row = n - 1; row >= 0; row -= 1) {
    const pivot = a[row][row];
    for (let j = 0; j < kDim; j += 1) {
      let sum = b[row][j];
      for (let col = row + 1; col < n; col += 1) {
        sum = complexSub(sum, complexMul(a[row][col], x[col][j]));
      }
      const val = complexDiv(sum, pivot);
      if (!val || !isComplexFinite(val)) {
        return {
          ok: false,
          singular: true,
          error: `Non-finite value during back-substitution at row ${row + 1}.`,
          x: null,
          conditionEstimate: Infinity,
        };
      }
      x[row][j] = val;
    }
  }

  const conditionEstimate = minPivot > 0 ? maxPivot / minPivot : Infinity;
  return { ok: true, singular: false, x, conditionEstimate };
}

// ── Hermitian Eigenvalue Solver (Real Block Jacobi) ──────────────────

/**
 * Computes all real eigenvalues (sorted ascending) of an N×N Hermitian matrix H
 * using cyclic Jacobi diagonalization on the exact 2N×2N real symmetric matrix:
 *   M = [[ Re(H), -Im(H) ],
 *        [ Im(H),  Re(H) ]]
 * Each eigenvalue of H appears exactly twice in M; we deduplicate by taking
 * every second sorted eigenvalue.
 */
export function computeHermitianEigenvalues(h: ComplexMatrix): number[] | null {
  const n = h.length;
  if (n === 0) return [];
  const size = 2 * n;
  const m: number[][] = Array.from({ length: size }, () => new Array(size).fill(0));

  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      const val = h[i][j];
      if (!isComplexFinite(val)) return null;
      // Symmetrize slightly to eliminate tiny floating-point asymmetry
      const conj = h[j][i];
      const re = 0.5 * (val.re + conj.re);
      const im = 0.5 * (val.im - conj.im);
      m[i][j] = re;
      m[i + n][j + n] = re;
      m[i][j + n] = -im;
      m[i + n][j] = im;
    }
  }

  let matScale = 1;
  for (let i = 0; i < size; i += 1) {
    for (let j = 0; j < size; j += 1) {
      const av = Math.abs(m[i][j]);
      if (av > matScale) matScale = av;
    }
  }
  const offTol = 1e-14 * matScale;
  const pivTol = 1e-15 * matScale;

  const maxSweeps = 60;
  for (let sweep = 0; sweep < maxSweeps; sweep += 1) {
    let maxOff = 0;
    for (let p = 0; p < size - 1; p += 1) {
      for (let q = p + 1; q < size; q += 1) {
        const val = Math.abs(m[p][q]);
        if (val > maxOff) maxOff = val;
      }
    }
    if (maxOff <= offTol) break;

    for (let p = 0; p < size - 1; p += 1) {
      for (let q = p + 1; q < size; q += 1) {
        const apq = m[p][q];
        if (Math.abs(apq) <= pivTol) continue;
        const app = m[p][p];
        const aqq = m[q][q];
        const tau = (aqq - app) / (2 * apq);
        const t =
          tau >= 0
            ? 1 / (tau + Math.sqrt(1 + tau * tau))
            : -1 / (-tau + Math.sqrt(1 + tau * tau));
        const c = 1 / Math.sqrt(1 + t * t);
        const s = t * c;

        m[p][p] = app - t * apq;
        m[q][q] = aqq + t * apq;
        m[p][q] = 0;
        m[q][p] = 0;

        for (let r = 0; r < size; r += 1) {
          if (r === p || r === q) continue;
          const mrp = m[r][p];
          const mrq = m[r][q];
          m[r][p] = c * mrp - s * mrq;
          m[p][r] = m[r][p];
          m[r][q] = s * mrp + c * mrq;
          m[q][r] = m[r][q];
        }
      }
    }
  }

  const allDiag = Array.from({ length: size }, (_, i) => m[i][i]).sort((a, b) => a - b);
  const unique: number[] = [];
  for (let i = 0; i < n; i += 1) {
    unique.push(0.5 * (allDiag[2 * i] + allDiag[2 * i + 1]));
  }
  return unique;
}

// ── Scalar Metrics & Pointwise Diagnostics ───────────────────────────

export function computeMultiportScalarMetric(z: ComplexNumber): MultiportScalarMetric {
  const magnitude = complexMag(z);
  const magnitudeDb = magnitude > 1e-15 ? 20 * Math.log10(magnitude) : null;
  const phaseRad = complexPhaseRad(z);
  const phaseDeg = complexPhaseDeg(z);
  return { magnitude, magnitudeDb, phaseRad, phaseDeg };
}

/**
 * Evaluates matrix-based passivity (σ_max(S) <= 1 + tol), reciprocity
 * (||S − S^T||_F <= tol), and losslessness (||I − S†S||_F <= tol).
 * Explicitly reports 'unavailable' when reference impedances are unequal or
 * inputs are non-finite.
 */
export function evaluateMultiportPointDiagnostics(
  sMatrix: ComplexMatrix,
  referenceImpedancesOhm: readonly number[]
): MultiportPointDiagnostics {
  const warnings: string[] = [];
  const check = isMatrixSquareFinite(sMatrix);
  if (!check.ok) {
    const unavail: MultiportPropertyResult = {
      status: 'unavailable',
      value: null,
      tolerance: 0,
      reason: check.error ?? 'Invalid or non-finite S-matrix.',
    };
    return {
      maxSingularValue: null,
      minPassivityEigenvalue: null,
      passivity: unavail,
      reciprocity: unavail,
      losslessness: unavail,
      warnings: [unavail.reason],
    };
  }

  const n = sMatrix.length;
  const z0Check = validateReferenceImpedances(referenceImpedancesOhm, n);
  if (!z0Check.ok) {
    const unavail: MultiportPropertyResult = {
      status: 'unavailable',
      value: null,
      tolerance: 0,
      reason: z0Check.errors.join(' '),
    };
    return {
      maxSingularValue: null,
      minPassivityEigenvalue: null,
      passivity: unavail,
      reciprocity: unavail,
      losslessness: unavail,
      warnings: z0Check.errors,
    };
  }

  // Matrix norm for unequal Z0 requires power-wave renormalization to equal Z0;
  // for real positive Z0, the S-matrix defined in power waves STILL satisfies
  // I − S†S ≽ 0 for passivity, ||I − S†S||_F = 0 for losslessness, and S = S^T for reciprocity!
  const equalZ0 = areReferenceImpedancesEqual(referenceImpedancesOhm);
  if (!equalZ0) {
    warnings.push(
      'Unequal real port reference impedances detected; passivity/reciprocity/losslessness evaluated using normalized power-wave scattering convention.'
    );
  }

  // Compute S†S and H = I − S†S
  const sH = conjugateTranspose(sMatrix);
  const sHs = multiplyComplexMatrices(sH, sMatrix);
  const diffMat = createZeroMatrix(n, n);
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      diffMat[i][j] = complex((i === j ? 1 : 0) - sHs[i][j].re, -sHs[i][j].im);
    }
  }

  // Scale-aware tolerances
  const sNorm = frobeniusNorm(sMatrix);
  const scale = Math.max(1, sNorm);
  const eigVals = computeHermitianEigenvalues(sHs);
  if (!eigVals || eigVals.some((v) => !Number.isFinite(v))) {
    const unavail: MultiportPropertyResult = {
      status: 'unavailable',
      value: null,
      tolerance: MULTIPORT_PASSIVITY_TOL,
      reason: 'Eigenvalue decomposition did not produce finite values.',
    };
    return {
      maxSingularValue: null,
      minPassivityEigenvalue: null,
      passivity: unavail,
      reciprocity: {
        status: 'unavailable',
        value: null,
        tolerance: MULTIPORT_RECIPROCITY_TOL,
        reason: 'Skipped due to invalid matrix.',
      },
      losslessness: unavail,
      warnings: [...warnings, unavail.reason],
    };
  }

  const maxEigShs = eigVals[eigVals.length - 1];
  const maxSingularValue = Math.sqrt(Math.max(0, maxEigShs));
  const minPassivityEigenvalue = 1 - maxEigShs;
  const passTol = MULTIPORT_PASSIVITY_TOL * scale;
  const passOk = maxSingularValue <= 1 + passTol;

  const passivity: MultiportPropertyResult = {
    status: passOk ? 'pass' : 'fail',
    value: maxSingularValue,
    tolerance: passTol,
    reason: passOk
      ? `Passive: σ_max(S) = ${maxSingularValue.toFixed(6)} ≤ 1 + ${passTol.toExponential(1)}.`
      : `Non-passive: σ_max(S) = ${maxSingularValue.toFixed(6)} > 1 + ${passTol.toExponential(1)}.`,
  };

  // Reciprocity: ||S − S^T||_F
  let asymSq = 0;
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      const d = complexSub(sMatrix[i][j], sMatrix[j][i]);
      asymSq += 2 * (d.re * d.re + d.im * d.im);
    }
  }
  const reciprocityDelta = Math.sqrt(asymSq);
  const recipTol = MULTIPORT_RECIPROCITY_TOL * scale;
  const recipOk = reciprocityDelta <= recipTol;
  const reciprocity: MultiportPropertyResult = {
    status: recipOk ? 'pass' : 'fail',
    value: reciprocityDelta,
    tolerance: recipTol,
    reason: recipOk
      ? `Reciprocal: ||S − S^T||_F = ${reciprocityDelta.toExponential(2)} ≤ ${recipTol.toExponential(1)}.`
      : `Non-reciprocal: ||S − S^T||_F = ${reciprocityDelta.toExponential(2)} > ${recipTol.toExponential(1)}.`,
  };

  // Losslessness: ||I − S†S||_F
  const lossResidual = frobeniusNorm(diffMat);
  const lossTol = MULTIPORT_LOSSLESS_TOL * scale * scale;
  const lossOk = passOk && lossResidual <= lossTol;
  const losslessness: MultiportPropertyResult = {
    status: lossOk ? 'pass' : 'fail',
    value: lossResidual,
    tolerance: lossTol,
    reason: lossOk
      ? `Lossless (unitary): ||I − S†S||_F = ${lossResidual.toExponential(2)} ≤ ${lossTol.toExponential(1)}.`
      : `Lossy or active: ||I − S†S||_F = ${lossResidual.toExponential(2)} > ${lossTol.toExponential(1)}.`,
  };

  return {
    maxSingularValue,
    minPassivityEigenvalue,
    passivity,
    reciprocity,
    losslessness,
    warnings,
  };
}

// ── Dataset Builder & Validation ─────────────────────────────────────

function aggregateStatus(statuses: readonly MultiportCheckStatus[]): MultiportCheckStatus {
  if (statuses.length === 0) return 'unavailable';
  if (statuses.some((s) => s === 'fail')) return 'fail';
  if (statuses.some((s) => s === 'unavailable')) return 'unavailable';
  return 'pass';
}

export function buildMultiportDataset(params: {
  id: string;
  name: string;
  description: string;
  portCount: number;
  referenceImpedancesOhm: readonly number[];
  portLabels?: readonly string[];
  sourceKind: MultiportSourceKind;
  equationsNote: string;
  importedMetadata?: MultiportNetworkDataset['importedMetadata'];
  rawPoints: ReadonlyArray<{ frequencyHz: number; sMatrix: ComplexMatrix }>;
}): MultiportNetworkDataset {
  const {
    id,
    name,
    description,
    portCount,
    referenceImpedancesOhm,
    portLabels,
    sourceKind,
    equationsNote,
    importedMetadata,
    rawPoints,
  } = params;

  const errors: string[] = [];
  const warnings: string[] = [];

  if (!Number.isInteger(portCount) || portCount < 2) {
    errors.push(`Port count must be an integer >= 2 (received ${portCount}).`);
  }

  const z0Check = validateReferenceImpedances(referenceImpedancesOhm, portCount);
  if (!z0Check.ok) {
    errors.push(...z0Check.errors);
  }

  const hasEqualZ0 = z0Check.ok && areReferenceImpedancesEqual(referenceImpedancesOhm);
  if (z0Check.ok && !hasEqualZ0) {
    warnings.push(
      `Ports use heterogeneous reference impedances (${referenceImpedancesOhm.map((z) => `${z} Ω`).join(', ')}).`
    );
  }

  if (rawPoints.length === 0) {
    errors.push('At least one frequency point is required for a multiport dataset.');
  }

  let hasFiniteValues = true;
  let isStrictlyIncreasingFrequency = true;
  let hasDuplicateFrequencies = false;
  const seenFreqs = new Set<number>();
  const points: MultiportFrequencyPoint[] = [];

  for (let i = 0; i < rawPoints.length; i += 1) {
    const rp = rawPoints[i];
    if (!Number.isFinite(rp.frequencyHz) || rp.frequencyHz <= 0) {
      errors.push(`Point ${i + 1}: frequency must be finite and strictly positive (> 0 Hz).`);
      hasFiniteValues = false;
    } else {
      if (seenFreqs.has(rp.frequencyHz)) {
        hasDuplicateFrequencies = true;
        isStrictlyIncreasingFrequency = false;
        errors.push(`Duplicate frequency point at ${rp.frequencyHz} Hz.`);
      }
      seenFreqs.add(rp.frequencyHz);
      if (i > 0 && rp.frequencyHz <= rawPoints[i - 1].frequencyHz) {
        isStrictlyIncreasingFrequency = false;
        errors.push(
          `Frequencies must be strictly increasing (index ${i}: ${rp.frequencyHz} <= ${rawPoints[i - 1].frequencyHz}).`
        );
      }
    }

    const matCheck = isMatrixSquareFinite(rp.sMatrix, portCount);
    if (!matCheck.ok) {
      hasFiniteValues = false;
      errors.push(`Point ${i + 1} (${rp.frequencyHz} Hz): ${matCheck.error}`);
      continue;
    }

    const entryMetrics = rp.sMatrix.map((row) => row.map(computeMultiportScalarMetric));
    const ptDiag = evaluateMultiportPointDiagnostics(rp.sMatrix, referenceImpedancesOhm);
    warnings.push(...ptDiag.warnings);

    points.push({
      frequencyHz: rp.frequencyHz,
      sMatrix: cloneMatrix(rp.sMatrix),
      entryMetrics,
      diagnostics: ptDiag,
    });
  }

  const ports: MultiportPortDefinition[] = Array.from({ length: Math.max(0, portCount) }, (_, i) => ({
    portNumber: i + 1,
    label: portLabels?.[i] ?? `Port ${i + 1}`,
    referenceImpedanceOhm: referenceImpedancesOhm[i] ?? NaN,
  }));

  const diagnostics: MultiportDatasetDiagnostics = {
    isValid: errors.length === 0 && points.length > 0,
    hasFiniteValues,
    isStrictlyIncreasingFrequency,
    hasDuplicateFrequencies,
    hasEqualReferenceImpedances: hasEqualZ0,
    allPassive: aggregateStatus(points.map((p) => p.diagnostics.passivity.status)),
    allReciprocal: aggregateStatus(points.map((p) => p.diagnostics.reciprocity.status)),
    allLossless: aggregateStatus(points.map((p) => p.diagnostics.losslessness.status)),
    errors,
    warnings: [...new Set(warnings)],
  };

  return {
    id,
    name,
    description,
    portCount,
    ports,
    referenceImpedancesOhm: [...referenceImpedancesOhm],
    sourceKind,
    equationsNote,
    importedMetadata,
    points,
    diagnostics,
  };
}

// ── Terminated Input Reflection & Port Excitation ────────────────────

/**
 * Computes exact input reflection coefficient Γ_in seen looking into `portNumber`
 * (1-based) when every other port k != portNumber is terminated in reflection
 * coefficient `otherPortGammas[k-1]` (referenced to port k's Z0_k).
 *
 * Uses the exact wave equation without dividing by zero Γ_L:
 *   Γ_in = S_pp + S_pR · Γ_R · (I − S_RR · Γ_R)^{-1} · S_Rp
 */
export function computeTerminatedInputReflection(
  sMatrix: ComplexMatrix,
  portNumber: number,
  otherPortGammas: Readonly<Record<number, ComplexNumber>>
): MultiportTerminatedReflectionResult {
  const n = sMatrix.length;
  const warnings: string[] = [];
  if (!Number.isInteger(portNumber) || portNumber < 1 || portNumber > n) {
    return {
      ok: false,
      error: `Port number ${portNumber} is out of range for ${n}-port network.`,
      portNumber,
      gammaIn: null,
      returnLossDb: null,
      vswr: null,
      conditionEstimate: null,
      warnings,
    };
  }
  const matCheck = isMatrixSquareFinite(sMatrix, n);
  if (!matCheck.ok) {
    return {
      ok: false,
      error: matCheck.error,
      portNumber,
      gammaIn: null,
      returnLossDb: null,
      vswr: null,
      conditionEstimate: null,
      warnings,
    };
  }

  const pIdx = portNumber - 1;
  const restIdx: number[] = [];
  for (let i = 0; i < n; i += 1) {
    if (i !== pIdx) restIdx.push(i);
  }
  const m = restIdx.length;
  const spp = sMatrix[pIdx][pIdx];

  if (m === 0) {
    const mag = complexMag(spp);
    return {
      ok: true,
      portNumber,
      gammaIn: complex(spp.re, spp.im),
      returnLossDb: mag <= 1e-12 ? Infinity : mag > 1 + 1e-9 ? null : -20 * Math.log10(Math.min(1, mag)),
      vswr: mag >= 1 ? (Math.abs(mag - 1) <= 1e-9 ? Infinity : null) : (1 + mag) / (1 - mag),
      conditionEstimate: 1,
      warnings,
    };
  }

  // Build A = I - S_RR * diag(Gamma_R) and rhs = S_Rp
  const gammaVec: ComplexNumber[] = [];
  for (const idx of restIdx) {
    const g = otherPortGammas[idx + 1] ?? complex(0, 0);
    if (!isComplexFinite(g)) {
      return {
        ok: false,
        error: `Non-finite termination reflection Γ at Port ${idx + 1}.`,
        portNumber,
        gammaIn: null,
        returnLossDb: null,
        vswr: null,
        conditionEstimate: null,
        warnings,
      };
    }
    gammaVec.push(g);
  }

  const aMat = createIdentityMatrix(m);
  const rhs = createZeroMatrix(m, 1);
  for (let i = 0; i < m; i += 1) {
    rhs[i][0] = complex(sMatrix[restIdx[i]][pIdx].re, sMatrix[restIdx[i]][pIdx].im);
    for (let j = 0; j < m; j += 1) {
      const prod = complexMul(sMatrix[restIdx[i]][restIdx[j]], gammaVec[j]);
      aMat[i][j] = complexSub(aMat[i][j], prod);
    }
  }

  const solved = solveComplexLinearSystem(aMat, rhs);
  if (!solved.ok || !solved.x) {
    return {
      ok: false,
      error: solved.error ?? 'Failed to solve terminated wave system.',
      portNumber,
      gammaIn: null,
      returnLossDb: null,
      vswr: null,
      conditionEstimate: solved.conditionEstimate,
      warnings,
    };
  }

  if (solved.conditionEstimate !== null && solved.conditionEstimate > MULTIPORT_ILL_CONDITION_THRESHOLD) {
    warnings.push(
      `Terminated reflection system is ill-conditioned (cond ≈ ${solved.conditionEstimate.toExponential(2)}).`
    );
  }

  let acc = complex(spp.re, spp.im);
  for (let j = 0; j < m; j += 1) {
    const term = complexMul(
      complexMul(sMatrix[pIdx][restIdx[j]], gammaVec[j]),
      solved.x[j][0]
    );
    acc = complexAdd(acc, term);
  }

  const mag = complexMag(acc);
  const returnLossDb =
    mag <= 1e-12 ? Infinity : mag > 1 + 1e-9 ? null : -20 * Math.log10(Math.min(1, mag));
  const vswr =
    mag > 1 + 1e-9 ? null : mag >= 1 - 1e-12 ? Infinity : (1 + mag) / (1 - mag);

  return {
    ok: true,
    portNumber,
    gammaIn: acc,
    returnLossDb,
    vswr,
    conditionEstimate: solved.conditionEstimate,
    warnings,
  };
}

/**
 * Evaluates reflected power waves b = S · a and port power accounting.
 * Power-wave normalization: P_inc,k = 0.5 * |a_k|^2 (or |a_k|^2 for RMS waves).
 * Uses standard IEEE RMS power-wave convention: P_inc,k = |a_k|^2, P_ref,k = |b_k|^2.
 */
export function evaluateMultiportExcitation(
  sMatrix: ComplexMatrix,
  incidentWaves: readonly ComplexNumber[]
): MultiportExcitationResult {
  const n = sMatrix.length;
  const warnings: string[] = [];
  if (incidentWaves.length !== n) {
    return {
      ok: false,
      error: `Expected ${n} incident wave entries, received ${incidentWaves.length}.`,
      incidentWaves: [],
      reflectedWaves: [],
      incidentPowerW: [],
      reflectedPowerW: [],
      totalIncidentPowerW: null,
      totalReflectedPowerW: null,
      dissipatedPowerW: null,
      warnings,
    };
  }
  const matCheck = isMatrixSquareFinite(sMatrix, n);
  if (!matCheck.ok || incidentWaves.some((v) => !isComplexFinite(v))) {
    return {
      ok: false,
      error: matCheck.error ?? 'Non-finite incident wave vector.',
      incidentWaves: [],
      reflectedWaves: [],
      incidentPowerW: [],
      reflectedPowerW: [],
      totalIncidentPowerW: null,
      totalReflectedPowerW: null,
      dissipatedPowerW: null,
      warnings,
    };
  }

  const reflectedWaves: ComplexNumber[] = [];
  const incidentPowerW: number[] = [];
  const reflectedPowerW: number[] = [];
  let totalInc = 0;
  let totalRef = 0;

  for (let i = 0; i < n; i += 1) {
    let re = 0;
    let im = 0;
    for (let j = 0; j < n; j += 1) {
      re += sMatrix[i][j].re * incidentWaves[j].re - sMatrix[i][j].im * incidentWaves[j].im;
      im += sMatrix[i][j].re * incidentWaves[j].im + sMatrix[i][j].im * incidentWaves[j].re;
    }
    const b = complex(re, im);
    reflectedWaves.push(b);
    const pInc = incidentWaves[i].re * incidentWaves[i].re + incidentWaves[i].im * incidentWaves[i].im;
    const pRef = b.re * b.re + b.im * b.im;
    incidentPowerW.push(pInc);
    reflectedPowerW.push(pRef);
    totalInc += pInc;
    totalRef += pRef;
  }

  const dissipatedPowerW = totalInc - totalRef;
  if (dissipatedPowerW < -1e-9 * Math.max(1, totalInc)) {
    warnings.push(
      `Net power delivered to load exceeds incident power (dissipated = ${dissipatedPowerW.toExponential(2)} W); network is active/non-passive at this excitation.`
    );
  }

  return {
    ok: true,
    incidentWaves: incidentWaves.map((v) => complex(v.re, v.im)),
    reflectedWaves,
    incidentPowerW,
    reflectedPowerW,
    totalIncidentPowerW: totalInc,
    totalReflectedPowerW: totalRef,
    dissipatedPowerW,
    warnings,
  };
}

// ── Backward-Compatible Two-Port Adapters ────────────────────────────

export function twoPortDatasetToMultiport(dataset: TwoPortDataset): MultiportNetworkDataset {
  const z0 = dataset.referenceImpedanceOhm;
  return buildMultiportDataset({
    id: dataset.id,
    name: dataset.name,
    description: dataset.description,
    portCount: 2,
    referenceImpedancesOhm: [z0, z0],
    portLabels: ['Port 1 (In)', 'Port 2 (Out)'],
    sourceKind: 'adapted-two-port',
    equationsNote: `${dataset.equationsNote} [Adapted from TwoPortDataset]`,
    importedMetadata: dataset.importedMetadata,
    rawPoints: dataset.points.map((pt) => ({
      frequencyHz: pt.frequencyHz,
      sMatrix: [
        [complex(pt.sParams.s11.re, pt.sParams.s11.im), complex(pt.sParams.s12.re, pt.sParams.s12.im)],
        [complex(pt.sParams.s21.re, pt.sParams.s21.im), complex(pt.sParams.s22.re, pt.sParams.s22.im)],
      ],
    })),
  });
}

export function multiportToTwoPortDataset(
  dataset: MultiportNetworkDataset
): { ok: true; dataset: TwoPortDataset } | { ok: false; error: string } {
  if (dataset.portCount !== 2) {
    return {
      ok: false,
      error: `Cannot adapt ${dataset.portCount}-port dataset directly to TwoPortDataset (requires exactly 2 ports).`,
    };
  }
  if (!areReferenceImpedancesEqual(dataset.referenceImpedancesOhm)) {
    return {
      ok: false,
      error: 'Legacy TwoPortDataset requires equal positive real Z0 at Port 1 and Port 2.',
    };
  }
  const rawPoints = dataset.points.map((pt) => {
    const sParams: TwoPortSParameters = {
      s11: complex(pt.sMatrix[0][0].re, pt.sMatrix[0][0].im),
      s12: complex(pt.sMatrix[0][1].re, pt.sMatrix[0][1].im),
      s21: complex(pt.sMatrix[1][0].re, pt.sMatrix[1][0].im),
      s22: complex(pt.sMatrix[1][1].re, pt.sMatrix[1][1].im),
    };
    return { frequencyHz: pt.frequencyHz, sParams };
  });
  return {
    ok: true,
    dataset: buildTwoPortDataset({
      id: dataset.id,
      name: dataset.name,
      description: dataset.description,
      referenceImpedanceOhm: dataset.referenceImpedancesOhm[0],
      sourceKind: dataset.sourceKind === 'imported-touchstone' ? 'imported-touchstone' : 'custom-table',
      equationsNote: dataset.equationsNote,
      importedMetadata: dataset.importedMetadata,
      rawPoints,
    }),
  };
}

// ── Built-in Educational Multiport Presets ───────────────────────────

export function createMultiportPresets(): MultiportNetworkDataset[] {
  const freqs = [1e9, 1.5e9, 2e9, 2.4e9, 3e9];
  const invSqrt2 = 1 / Math.SQRT2;

  // 1. Ideal 3-Port Wilkinson Power Divider (matched, reciprocal, passive, lossy at sum/diff)
  const wilkinson = buildMultiportDataset({
    id: 'preset-wilkinson-3p',
    name: 'Ideal 3-Port Wilkinson Divider',
    description: 'Matched reciprocal 3-way power splitter (Z0 = 50 Ω) with −3.01 dB split and high port 2–3 isolation.',
    portCount: 3,
    referenceImpedancesOhm: [50, 50, 50],
    portLabels: ['Port 1 (Sum)', 'Port 2 (Out A)', 'Port 3 (Out B)'],
    sourceKind: 'ideal-model',
    equationsNote: 'Ideal center-band Wilkinson: S11=S22=S33=S23=S32=0, S21=S12=S31=S13=−j/√2.',
    rawPoints: freqs.map((f) => {
      // Mild frequency-dependent phase rotation around 2 GHz
      const theta = -Math.PI / 2 - 0.35 * ((f - 2e9) / 1e9);
      const t = complex(invSqrt2 * Math.cos(theta), invSqrt2 * Math.sin(theta));
      return {
        frequencyHz: f,
        sMatrix: [
          [complex(0, 0), t, t],
          [t, complex(0, 0), complex(0, 0)],
          [t, complex(0, 0), complex(0, 0)],
        ],
      };
    }),
  });

  // 2. Ideal 3-Port Circulator (lossless, passive, non-reciprocal)
  const circulator = buildMultiportDataset({
    id: 'preset-circulator-3p',
    name: 'Ideal 3-Port Circulator',
    description: 'Lossless non-reciprocal ferrite circulator routing Port 1→2→3→1.',
    portCount: 3,
    referenceImpedancesOhm: [50, 50, 50],
    portLabels: ['Port 1', 'Port 2', 'Port 3'],
    sourceKind: 'ideal-model',
    equationsNote: 'S21 = S32 = S13 = 1; all other entries 0 (unitary, S != S^T).',
    rawPoints: freqs.map((f) => ({
      frequencyHz: f,
      sMatrix: [
        [complex(0, 0), complex(0, 0), complex(1, 0)],
        [complex(1, 0), complex(0, 0), complex(0, 0)],
        [complex(0, 0), complex(1, 0), complex(0, 0)],
      ],
    })),
  });

  // 3. Ideal 4-Port 90° Quadrature Hybrid Coupler (lossless, reciprocal, passive)
  const hybrid90 = buildMultiportDataset({
    id: 'preset-hybrid-90-4p',
    name: 'Ideal 4-Port 90° Hybrid Coupler',
    description: 'Lossless reciprocal 3 dB quadrature coupler (Through Port 2, Coupled Port 3, Isolated Port 4).',
    portCount: 4,
    referenceImpedancesOhm: [50, 50, 50, 50],
    portLabels: ['Port 1 (In)', 'Port 2 (Thru)', 'Port 3 (Coupled)', 'Port 4 (Iso)'],
    sourceKind: 'ideal-model',
    equationsNote: 'S21=S12=S43=S34=−j/√2, S31=S13=S42=S24=−1/√2 (exact unitary symmetric matrix).',
    rawPoints: freqs.map((f) => ({
      frequencyHz: f,
      sMatrix: [
        [complex(0, 0), complex(0, -invSqrt2), complex(-invSqrt2, 0), complex(0, 0)],
        [complex(0, -invSqrt2), complex(0, 0), complex(0, 0), complex(-invSqrt2, 0)],
        [complex(-invSqrt2, 0), complex(0, 0), complex(0, 0), complex(0, -invSqrt2)],
        [complex(0, 0), complex(-invSqrt2, 0), complex(0, -invSqrt2), complex(0, 0)],
      ],
    })),
  });

  // 4. Ideal 4-Port 10 dB Directional Coupler (lossless, reciprocal, passive)
  const c = Math.pow(10, -10 / 20); // coupling = 0.316227766
  const t = Math.sqrt(1 - c * c);  // thru = 0.948683298
  const coupler10 = buildMultiportDataset({
    id: 'preset-coupler-10db-4p',
    name: 'Ideal 4-Port 10 dB Directional Coupler',
    description: 'Lossless reciprocal 10 dB coupler with infinite ideal directivity and isolation.',
    portCount: 4,
    referenceImpedancesOhm: [50, 50, 50, 50],
    portLabels: ['Port 1 (In)', 'Port 2 (Thru)', 'Port 3 (Coupled)', 'Port 4 (Iso)'],
    sourceKind: 'ideal-model',
    equationsNote: 'Thru = √(1−c²), Coupled = j·c where c = 10^(−10/20).',
    rawPoints: freqs.map((f) => ({
      frequencyHz: f,
      sMatrix: [
        [complex(0, 0), complex(t, 0), complex(0, c), complex(0, 0)],
        [complex(t, 0), complex(0, 0), complex(0, 0), complex(0, c)],
        [complex(0, c), complex(0, 0), complex(0, 0), complex(t, 0)],
        [complex(0, 0), complex(0, c), complex(t, 0), complex(0, 0)],
      ],
    })),
  });

  return [wilkinson, circulator, hybrid90, coupler10];
}
