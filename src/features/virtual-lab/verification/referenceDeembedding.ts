import {
  type RefComplex,
  refAdd,
  refC,
  refDiv,
  refMag,
  refMul,
  refSub,
} from './referenceMath';
import type { RefSParams } from './referenceTwoPort';

/**
 * Independent analytical reference implementation for two-port fixture
 * de-embedding using WAVE-SCATTERING TRANSFER (T) PARAMETERS:
 *
 *   [ b1 ]   [ T11  T12 ] [ a2 ]
 *   [ a1 ] = [ T21  T22 ] [ b2 ]
 *
 *   T11 = -(S11*S22 - S12*S21) / S21
 *   T12 =  S11 / S21
 *   T21 = -S22 / S21
 *   T22 =  1 / S21
 *
 * Intentionally uses a DIFFERENT network representation than production
 * deembedding.ts (which uses normalized ABCD) and imports ZERO production
 * RF modules.
 */

export interface RefWaveT {
  readonly t11: RefComplex;
  readonly t12: RefComplex;
  readonly t21: RefComplex;
  readonly t22: RefComplex;
}

export function refSToWaveT(s: RefSParams): RefWaveT {
  const delta = refSub(refMul(s.s11, s.s22), refMul(s.s12, s.s21));
  return {
    t11: refDiv(refC(-delta.re, -delta.im), s.s21),
    t12: refDiv(s.s11, s.s21),
    t21: refDiv(refC(-s.s22.re, -s.s22.im), s.s21),
    t22: refDiv(refC(1, 0), s.s21),
  };
}

export function refWaveTToS(t: RefWaveT): RefSParams {
  const det = refSub(refMul(t.t11, t.t22), refMul(t.t12, t.t21));
  return {
    s11: refDiv(t.t12, t.t22),
    s12: refDiv(det, t.t22),
    s21: refDiv(refC(1, 0), t.t22),
    s22: refDiv(refC(-t.t21.re, -t.t21.im), t.t22),
  };
}

export function refMulWaveT(p: RefWaveT, q: RefWaveT): RefWaveT {
  return {
    t11: refAdd(refMul(p.t11, q.t11), refMul(p.t12, q.t21)),
    t12: refAdd(refMul(p.t11, q.t12), refMul(p.t12, q.t22)),
    t21: refAdd(refMul(p.t21, q.t11), refMul(p.t22, q.t21)),
    t22: refAdd(refMul(p.t21, q.t12), refMul(p.t22, q.t22)),
  };
}

export function refInvWaveT(t: RefWaveT): RefWaveT {
  const det = refSub(refMul(t.t11, t.t22), refMul(t.t12, t.t21));
  return {
    t11: refDiv(t.t22, det),
    t12: refDiv(refC(-t.t12.re, -t.t12.im), det),
    t21: refDiv(refC(-t.t21.re, -t.t21.im), det),
    t22: refDiv(t.t11, det),
  };
}

/** Forward cascade M = F_L ★ D ★ F_R in wave T-parameters. */
export function refCascadeThreeS(
  left: RefSParams,
  dut: RefSParams,
  right: RefSParams
): RefSParams {
  const tL = refSToWaveT(left);
  const tD = refSToWaveT(dut);
  const tR = refSToWaveT(right);
  return refWaveTToS(refMulWaveT(refMulWaveT(tL, tD), tR));
}

/** Independent de-embedding D = F_L⁻¹ ★ M ★ F_R⁻¹ in wave T-parameters. */
export function refDeembedThreeS(
  measured: RefSParams,
  left: RefSParams,
  right: RefSParams
): RefSParams {
  const tLInv = refInvWaveT(refSToWaveT(left));
  const tM = refSToWaveT(measured);
  const tRInv = refInvWaveT(refSToWaveT(right));
  return refWaveTToS(refMulWaveT(refMulWaveT(tLInv, tM), tRInv));
}

/** Exact analytical uniform lossless line S-parameters for independent 2x-Thru tests. */
export function refLosslessLineS(
  zcOhm: number,
  z0Ohm: number,
  thetaRad: number
): RefSParams {
  const c = Math.cos(thetaRad);
  const s = Math.sin(thetaRad);
  const r = zcOhm / z0Ohm + z0Ohm / zcOhm;
  const d = zcOhm / z0Ohm - z0Ohm / zcOhm;
  const denom = refC(2 * c, r * s);
  return {
    s11: refDiv(refC(0, d * s), denom),
    s12: refDiv(refC(2, 0), denom),
    s21: refDiv(refC(2, 0), denom),
    s22: refDiv(refC(0, d * s), denom),
  };
}

export function refMaxSError(a: RefSParams, b: RefSParams): number {
  return Math.max(
    refMag(refSub(a.s11, b.s11)),
    refMag(refSub(a.s12, b.s12)),
    refMag(refSub(a.s21, b.s21)),
    refMag(refSub(a.s22, b.s22))
  );
}
