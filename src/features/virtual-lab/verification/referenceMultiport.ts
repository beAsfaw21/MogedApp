import {
  refAdd,
  refC,
  refConj,
  refDiv,
  refMagSq,
  refMul,
  refSub,
  type RefComplex,
} from './referenceMath';

/**
 * Independent analytical reference formulas and matrix identities for
 * multiport N-port S-parameter verification.
 *
 * CRITICAL: Zero imports from production RF modules and purely deterministic.
 */

export type RefMatrix = readonly (readonly RefComplex[])[];

export function refMatVec(s: RefMatrix, a: readonly RefComplex[]): RefComplex[] {
  return s.map((row) =>
    row.reduce((acc, entry, j) => refAdd(acc, refMul(entry, a[j])), refC(0, 0))
  );
}

export function refMatMul(a: RefMatrix, b: RefMatrix): RefComplex[][] {
  const rows = a.length;
  const inner = a[0]?.length ?? 0;
  const cols = b[0]?.length ?? 0;
  const out: RefComplex[][] = [];
  for (let i = 0; i < rows; i += 1) {
    const row: RefComplex[] = [];
    for (let j = 0; j < cols; j += 1) {
      let sum = refC(0, 0);
      for (let k = 0; k < inner; k += 1) {
        sum = refAdd(sum, refMul(a[i][k], b[k][j]));
      }
      row.push(sum);
    }
    out.push(row);
  }
  return out;
}

export function refHermitian(a: RefMatrix): RefComplex[][] {
  const rows = a.length;
  const cols = a[0]?.length ?? 0;
  const out: RefComplex[][] = [];
  for (let j = 0; j < cols; j += 1) {
    const row: RefComplex[] = [];
    for (let i = 0; i < rows; i += 1) {
      row.push(refConj(a[i][j]));
    }
    out.push(row);
  }
  return out;
}

export function refFrobeniusDiffTranspose(s: RefMatrix): number {
  const n = s.length;
  let sumSq = 0;
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      sumSq += refMagSq(refSub(s[i][j], s[j][i]));
    }
  }
  return Math.sqrt(sumSq);
}

export function refUnitaryResidual(s: RefMatrix): number {
  const n = s.length;
  const sHs = refMatMul(refHermitian(s), s);
  let sumSq = 0;
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      const target = i === j ? refC(1, 0) : refC(0, 0);
      sumSq += refMagSq(refSub(target, sHs[i][j]));
    }
  }
  return Math.sqrt(sumSq);
}

/**
 * Independent power-balance computation:
 *   P_diss(a) = a†(I − S†S)a = Σ|a_k|^2 − Σ|b_k|^2,  where b = S·a.
 * A passive network guarantees P_diss(a) >= 0 for every incident wave vector a.
 */
export function refDissipatedPower(s: RefMatrix, a: readonly RefComplex[]): {
  incidentW: number;
  reflectedW: number;
  dissipatedW: number;
  b: RefComplex[];
} {
  const b = refMatVec(s, a);
  const incidentW = a.reduce((sum, v) => sum + refMagSq(v), 0);
  const reflectedW = b.reduce((sum, v) => sum + refMagSq(v), 0);
  return { incidentW, reflectedW, dissipatedW: incidentW - reflectedW, b };
}

/**
 * Closed-form reference matrix: ideal center-band 3-port Wilkinson power divider.
 * Matched (Sii = 0), reciprocal (S = S^T), passive (σ_max = 1), lossy (||I − S†S||_F = 1).
 */
export function refWilkinson3P(): RefComplex[][] {
  const t = refC(0, -1 / Math.SQRT2);
  return [
    [refC(0), t, t],
    [t, refC(0), refC(0)],
    [t, refC(0), refC(0)],
  ];
}

/**
 * Closed-form reference matrix: ideal 3-port circulator (1 → 2 → 3 → 1).
 * Unitary (lossless), passive (σ_max = 1), strictly non-reciprocal.
 */
export function refCirculator3P(): RefComplex[][] {
  return [
    [refC(0), refC(0), refC(1)],
    [refC(1), refC(0), refC(0)],
    [refC(0), refC(1), refC(0)],
  ];
}

/**
 * Closed-form reference matrix: ideal 4-port 90° quadrature hybrid coupler.
 * Unitary (lossless), reciprocal (symmetric), passive (σ_max = 1), matched (Sii = 0).
 */
export function refHybrid90_4P(): RefComplex[][] {
  const q = 1 / Math.SQRT2;
  const j = refC(0, -q);
  const m = refC(-q, 0);
  return [
    [refC(0), j, m, refC(0)],
    [j, refC(0), refC(0), m],
    [m, refC(0), refC(0), j],
    [refC(0), m, j, refC(0)],
  ];
}

/**
 * Closed-form reference matrix: reciprocal matched passive-violating 2-port!
 * Every individual entry satisfies |Sij| = 0.7 < 1, yet σ_max(S) = 1.4 > 1
 * (proving elementwise magnitude checks fail to catch non-passivity).
 */
export function refSubUnityNonPassive2P(): RefComplex[][] {
  return [
    [refC(0.7), refC(0.7)],
    [refC(0.7), refC(0.7)],
  ];
}

/**
 * Exact closed-form two-port cascade via Mason's non-touching loop rule (NO matrix solver):
 *   Δ = 1 − S22^A · S11^B
 *   S11 = S11^A + (S12^A · S21^A · S11^B) / Δ
 *   S21 = (S21^A · S21^B) / Δ
 *   S12 = (S12^A · S12^B) / Δ
 *   S22 = S22^B + (S12^B · S21^B · S22^A) / Δ
 */
export function refCascadeTwoPortExact(a: RefMatrix, b: RefMatrix): RefComplex[][] {
  const delta = refSub(refC(1), refMul(a[1][1], b[0][0]));
  const s11 = refAdd(a[0][0], refDiv(refMul(refMul(a[0][1], a[1][0]), b[0][0]), delta));
  const s21 = refDiv(refMul(a[1][0], b[1][0]), delta);
  const s12 = refDiv(refMul(a[0][1], b[0][1]), delta);
  const s22 = refAdd(b[1][1], refDiv(refMul(refMul(b[0][1], b[1][0]), a[1][1]), delta));
  return [
    [s11, s12],
    [s21, s22],
  ];
}

/**
 * Closed-form exact input reflection of a 2-port terminated in load Γ_L:
 *   Γ_in = S11 + (S12 · S21 · Γ_L) / (1 − S22 · Γ_L)
 */
export function refTwoPortGammaIn(s: RefMatrix, gammaL: RefComplex): RefComplex {
  const denom = refSub(refC(1), refMul(s[1][1], gammaL));
  return refAdd(s[0][0], refDiv(refMul(refMul(s[0][1], s[1][0]), gammaL), denom));
}

/**
 * Closed-form exact reduction of a 3-port Wilkinson divider (S23 = S32 = 0,
 * S11 = S22 = S33 = 0, S21 = S12 = S31 = S13 = t) when Port 3 is terminated in Γ_3:
 *   Since a_3 = Γ_3 · b_3 = Γ_3 · t · a_1:
 *     b_1 = t · a_2 + t^2 · Γ_3 · a_1  ⇒  S11_eq = t^2 · Γ_3,  S12_eq = t
 *     b_2 = t · a_1                     ⇒  S21_eq = t,          S22_eq = 0
 */
export function refWilkinsonTerminatedPort3(t: RefComplex, gamma3: RefComplex): RefComplex[][] {
  return [
    [refMul(refMul(t, t), gamma3), t],
    [t, refC(0)],
  ];
}
