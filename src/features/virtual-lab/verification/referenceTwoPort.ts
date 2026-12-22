import {
  type RefComplex,
  refAdd,
  refC,
  refConj,
  refDiv,
  refMag,
  refMagSq,
  refMul,
  refSub,
} from './referenceMath';

/**
 * Independent analytical reference calculations for two-port ABCD matrices,
 * S-parameter conversion, stability (Δ, K, μ, μ′), and power gains.
 * Zero imports from production RF modules.
 */

export interface RefAbcd {
  readonly a: RefComplex;
  readonly b: RefComplex;
  readonly c: RefComplex;
  readonly d: RefComplex;
}

export interface RefSParams {
  readonly s11: RefComplex;
  readonly s12: RefComplex;
  readonly s21: RefComplex;
  readonly s22: RefComplex;
}

/** Series impedance ABCD: [[1, Z], [0, 1]]. */
export const refSeriesAbcd = (z: RefComplex): RefAbcd => ({
  a: refC(1, 0),
  b: z,
  c: refC(0, 0),
  d: refC(1, 0),
});

/** Shunt admittance ABCD: [[1, 0], [Y, 1]]. */
export const refShuntAbcd = (y: RefComplex): RefAbcd => ({
  a: refC(1, 0),
  b: refC(0, 0),
  c: y,
  d: refC(1, 0),
});

/** Matrix multiplication T1 · T2. */
export const refCascadeAbcd = (t1: RefAbcd, t2: RefAbcd): RefAbcd => ({
  a: refAdd(refMul(t1.a, t2.a), refMul(t1.b, t2.c)),
  b: refAdd(refMul(t1.a, t2.b), refMul(t1.b, t2.d)),
  c: refAdd(refMul(t1.c, t2.a), refMul(t1.d, t2.c)),
  d: refAdd(refMul(t1.c, t2.b), refMul(t1.d, t2.d)),
});

/** Equal-Z0 ABCD -> S conversion (Pozar Table 4.2). */
export function refAbcdToS(t: RefAbcd, z0Ohm: number): RefSParams {
  const z0 = refC(z0Ohm, 0);
  const bOverZ0 = refDiv(t.b, z0);
  const cTimesZ0 = refMul(t.c, z0);
  const denom = refAdd(refAdd(t.a, bOverZ0), refAdd(cTimesZ0, t.d));
  const det = refSub(refMul(t.a, t.d), refMul(t.b, t.c));
  return {
    s11: refDiv(refSub(refAdd(t.a, bOverZ0), refAdd(cTimesZ0, t.d)), denom),
    s12: refDiv(refMul(refC(2, 0), det), denom),
    s21: refDiv(refC(2, 0), denom),
    s22: refDiv(refAdd(refSub(refSub(bOverZ0, t.a), cTimesZ0), t.d), denom),
  };
}

/** Independent stability determinant Δ, Rollet K, Edwards–Sinsky μ and μ′. */
export function refStabilityFactors(s: RefSParams): {
  delta: RefComplex;
  deltaMag: number;
  k: number | null;
  mu: number | null;
  muPrime: number | null;
} {
  const s12s21 = refMul(s.s12, s.s21);
  const delta = refSub(refMul(s.s11, s.s22), s12s21);
  const deltaMag = refMag(delta);
  const s11Sq = refMagSq(s.s11);
  const s22Sq = refMagSq(s.s22);
  const s12s21Mag = refMag(s12s21);

  const k =
    s12s21Mag > 1e-12
      ? (1 - s11Sq - s22Sq + deltaMag * deltaMag) / (2 * s12s21Mag)
      : null;

  const muDen = refMag(refSub(s.s22, refMul(delta, refConj(s.s11)))) + s12s21Mag;
  const muPrimeDen = refMag(refSub(s.s11, refMul(delta, refConj(s.s22)))) + s12s21Mag;

  return {
    delta,
    deltaMag,
    k,
    mu: muDen > 1e-12 ? (1 - s11Sq) / muDen : null,
    muPrime: muPrimeDen > 1e-12 ? (1 - s22Sq) / muPrimeDen : null,
  };
}

/** Transducer power gain G_T for arbitrary passive terminations Γ_S, Γ_L. */
export function refTransducerGainLinear(
  s: RefSParams,
  gammaS: RefComplex,
  gammaL: RefComplex
): number {
  const num = (1 - refMagSq(gammaS)) * refMagSq(s.s21) * (1 - refMagSq(gammaL));
  const t1 = refMul(
    refSub(refC(1, 0), refMul(s.s11, gammaS)),
    refSub(refC(1, 0), refMul(s.s22, gammaL))
  );
  const t2 = refMul(refMul(s.s12, s.s21), refMul(gammaS, gammaL));
  const den = refMagSq(refSub(t1, t2));
  return num / den;
}
