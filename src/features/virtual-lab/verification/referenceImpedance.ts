import { type RefComplex, refC, refDiv, refMag, refSub, refAdd } from './referenceMath';

/**
 * Independent analytical reference equations for complex impedance,
 * reflection coefficient, return loss, and VSWR.
 * Zero imports from production RF modules.
 */

/** Series RLC impedance: Z = R + j(ωL − 1/(ωC)). */
export function refSeriesRlcImpedance(
  rOhm: number,
  lH: number,
  cF: number,
  freqHz: number
): RefComplex {
  const omega = 2 * Math.PI * freqHz;
  const x = omega * lH - 1 / (omega * cF);
  return refC(rOhm, x);
}

/** Parallel RLC impedance: Y = 1/R + j(ωC − 1/(ωL)), Z = 1/Y. */
export function refParallelRlcImpedance(
  rOhm: number,
  lH: number,
  cF: number,
  freqHz: number
): RefComplex {
  const omega = 2 * Math.PI * freqHz;
  const g = 1 / rOhm;
  const b = omega * cF - 1 / (omega * lH);
  return refDiv(refC(1, 0), refC(g, b));
}

/** Reflection coefficient Γ = (Z − Z0) / (Z + Z0) for real positive Z0. */
export function refReflectionCoeff(z: RefComplex, z0Ohm: number): RefComplex {
  const z0 = refC(z0Ohm, 0);
  return refDiv(refSub(z, z0), refAdd(z, z0));
}

/** Positive return loss convention: RL = −20 log10(|Γ|). */
export function refReturnLossDb(gamma: RefComplex): number {
  const m = refMag(gamma);
  if (m <= 0) return Infinity;
  return -20 * Math.log10(m);
}

/** Standing wave ratio: VSWR = (1 + |Γ|) / (1 − |Γ|). */
export function refVswr(gamma: RefComplex): number {
  const m = refMag(gamma);
  if (m >= 1) return Infinity;
  return (1 + m) / (1 - m);
}
