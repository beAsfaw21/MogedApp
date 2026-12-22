import {
  type RefComplex,
  refAdd,
  refC,
  refDiv,
  refMul,
  refTanh,
} from './referenceMath';

/**
 * Independent analytical reference equations for uniform lossless and lossy
 * transmission lines. Zero imports from production RF modules.
 */

export const REF_SPEED_OF_LIGHT = 299792458;

/** Lossless line input impedance: Z_in = Z0 · (Z_L + j Z0 tan βl) / (Z0 + j Z_L tan βl). */
export function refLosslessLineInputImpedance(
  z0Ohm: number,
  zLoad: RefComplex,
  betaRadPerM: number,
  lengthM: number
): RefComplex {
  const bl = betaRadPerM * lengthM;
  const t = Math.tan(bl);
  const num = refAdd(zLoad, refC(0, z0Ohm * t));
  const den = refAdd(refC(z0Ohm, 0), refMul(refC(0, t), zLoad));
  return refMul(refC(z0Ohm, 0), refDiv(num, den));
}

/** Lossy line input impedance: Z_in = Z0 · (Z_L + Z0 tanh(γl)) / (Z0 + Z_L tanh(γl)). */
export function refLossyLineInputImpedance(
  z0: RefComplex,
  zLoad: RefComplex,
  gammaPerM: RefComplex,
  lengthM: number
): RefComplex {
  const gl = refMul(gammaPerM, refC(lengthM, 0));
  const th = refTanh(gl);
  const num = refAdd(zLoad, refMul(z0, th));
  const den = refAdd(z0, refMul(zLoad, th));
  return refMul(z0, refDiv(num, den));
}

/** Exact quarter-wave transformer: Z_in = Z0² / Z_L. */
export function refQuarterWaveZin(z0Ohm: number, zLoad: RefComplex): RefComplex {
  return refDiv(refC(z0Ohm * z0Ohm, 0), zLoad);
}

/** Exact phase constant β = 2πf / (vf · c). */
export function refBetaRadPerM(freqHz: number, velocityFactor: number): number {
  return (2 * Math.PI * freqHz) / (velocityFactor * REF_SPEED_OF_LIGHT);
}
