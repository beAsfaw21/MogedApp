import {
  refAdd,
  refC,
  refCosh,
  refDiv,
  refMul,
  refSinh,
  refSub,
  type RefComplex,
} from './referenceMath';

/**
 * Standalone, zero-production-import reference calculations for Two-Port
 * 12-Term SOLT VNA calibration verification.
 *
 * CRITICAL: Must NOT import any production RF, S-parameter, de-embedding, or
 * SOLT calibration modules.
 */

export interface RefTwoPort {
  readonly s11: RefComplex;
  readonly s12: RefComplex;
  readonly s21: RefComplex;
  readonly s22: RefComplex;
}

export interface RefSoltErrors {
  readonly edf: RefComplex;
  readonly esf: RefComplex;
  readonly erf: RefComplex;
  readonly elf: RefComplex;
  readonly etf: RefComplex;
  readonly exf: RefComplex;
  readonly edr: RefComplex;
  readonly esr: RefComplex;
  readonly err: RefComplex;
  readonly elr: RefComplex;
  readonly etr: RefComplex;
  readonly exr: RefComplex;
}

export function refShortInductiveGamma(lH: number, fHz: number, z0: number): RefComplex {
  const z = refC(0, 2 * Math.PI * fHz * lH);
  return refDiv(refSub(z, refC(z0)), refAdd(z, refC(z0)));
}

export function refOpenCapacitiveGamma(cF: number, fHz: number, z0: number): RefComplex {
  const z0Y = refC(0, 2 * Math.PI * fHz * cF * z0);
  return refDiv(refSub(refC(1), z0Y), refAdd(refC(1), z0Y));
}

export function refOffsetDelayGamma(gammaTerm: RefComplex, delayS: number, fHz: number): RefComplex {
  const theta = -4 * Math.PI * fHz * delayS; // round-trip phase e^{-j 2 β l}
  return refMul(gammaTerm, refC(Math.cos(theta), Math.sin(theta)));
}

export function refLosslessThruS(delayS: number, zc: number, fHz: number, z0: number): RefTwoPort {
  const gl = refC(0, 2 * Math.PI * fHz * delayS);
  const a = refCosh(gl);
  const b = refMul(refC(zc), refSinh(gl));
  const c = refDiv(refSinh(gl), refC(zc));
  const d = a;
  const denom = refAdd(refAdd(a, refDiv(b, refC(z0))), refAdd(refMul(c, refC(z0)), d));
  const s11 = refDiv(refSub(refAdd(a, refDiv(b, refC(z0))), refAdd(refMul(c, refC(z0)), d)), denom);
  const s21 = refDiv(refC(2), denom);
  const s12 = refDiv(refMul(refC(2), refSub(refMul(a, d), refMul(b, c))), denom);
  const s22 = refDiv(refSub(refAdd(refMul(refC(-1), a), refDiv(b, refC(z0))), refSub(refMul(c, refC(z0)), d)), denom);
  return { s11, s12, s21, s22 };
}

export function refOnePortForward(gamma: RefComplex, ed: RefComplex, es: RefComplex, er: RefComplex): RefComplex {
  return refAdd(ed, refDiv(refMul(er, gamma), refSub(refC(1), refMul(es, gamma))));
}

export function refTwoPortForward12(s: RefTwoPort, e: RefSoltErrors): RefTwoPort {
  const dS = refSub(refMul(s.s11, s.s22), refMul(s.s21, s.s12));
  const dF = refAdd(
    refSub(refSub(refC(1), refMul(e.esf, s.s11)), refMul(e.elf, s.s22)),
    refMul(refMul(e.esf, e.elf), dS)
  );
  const dR = refAdd(
    refSub(refSub(refC(1), refMul(e.esr, s.s22)), refMul(e.elr, s.s11)),
    refMul(refMul(e.esr, e.elr), dS)
  );
  return {
    s11: refAdd(e.edf, refDiv(refMul(e.erf, refSub(s.s11, refMul(e.elf, dS))), dF)),
    s21: refAdd(e.exf, refDiv(refMul(e.etf, s.s21), dF)),
    s22: refAdd(e.edr, refDiv(refMul(e.err, refSub(s.s22, refMul(e.elr, dS))), dR)),
    s12: refAdd(e.exr, refDiv(refMul(e.etr, s.s12), dR)),
  };
}
