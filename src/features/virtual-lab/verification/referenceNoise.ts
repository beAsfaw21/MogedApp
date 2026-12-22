import {
  type RefComplex,
  refAdd,
  refC,
  refMagSq,
  refSub,
} from './referenceMath';

/**
 * Independent analytical reference equations for RF thermal noise,
 * matched Friis cascade, attenuator noise figure, and noise parameters.
 * Zero imports from production RF modules.
 */

export const REF_T0_KELVIN = 290;
export const REF_BOLTZMANN_J_PER_K = 1.380649e-23;

/** Linear power/noise ratio -> dB: 10 log10(x). */
export function refLinearToDb(ratio: number): number {
  if (!Number.isFinite(ratio) || ratio <= 0) return NaN;
  return 10 * Math.log10(ratio);
}

/** dB -> linear ratio: 10^(db/10). */
export function refDbToLinear(db: number): number {
  if (!Number.isFinite(db)) return NaN;
  return Math.pow(10, db / 10);
}

/**
 * Classical matched Friis noise factor for cascaded stages:
 *   F_total = F_1 + (F_2 - 1)/G_1 + (F_3 - 1)/(G_1 G_2) + ...
 */
export function refMatchedFriisFactor(
  stages: ReadonlyArray<{ readonly noiseFactorLin: number; readonly availableGainLin: number }>
): number {
  if (stages.length === 0) return 1;
  let total = stages[0].noiseFactorLin;
  let cumulativeGain = stages[0].availableGainLin;
  for (let i = 1; i < stages.length; i++) {
    if (!(cumulativeGain > 0)) return NaN;
    total += (stages[i].noiseFactorLin - 1) / cumulativeGain;
    cumulativeGain *= stages[i].availableGainLin;
  }
  return total;
}

/**
 * Exact noise factor of a matched passive attenuator with loss factor L >= 1
 * (where L = 1 / G_available) at physical temperature T_phys, referenced to T0:
 *   F = 1 + (L - 1) * (T_phys / T0)
 * At T_phys = T0, this simplifies identically to F = L (NF_dB = Loss_dB).
 */
export function refMatchedAttenuatorNoiseFactor(
  lossLin: number,
  physicalTempK = REF_T0_KELVIN,
  referenceTempK = REF_T0_KELVIN
): number {
  if (!(lossLin >= 1) || !(physicalTempK >= 0) || !(referenceTempK > 0)) return NaN;
  return 1 + (lossLin - 1) * (physicalTempK / referenceTempK);
}

/**
 * Bosma / Haus–Adler passive thermal noise factor for any passive two-port
 * given its available power gain G_A (0 < G_A <= 1):
 *   F = 1 + ((1 - G_A) / G_A) * (T_phys / T0)
 */
export function refPassiveThermalNoiseFactor(
  availableGainLin: number,
  physicalTempK = REF_T0_KELVIN,
  referenceTempK = REF_T0_KELVIN
): number {
  if (!(availableGainLin > 0) || availableGainLin > 1 + 1e-12) return NaN;
  if (!(physicalTempK >= 0) || !(referenceTempK > 0)) return NaN;
  const g = Math.min(availableGainLin, 1);
  return 1 + ((1 - g) / g) * (physicalTempK / referenceTempK);
}

/**
 * IEEE standard admittance-form noise factor equation:
 *   F(Y_S) = F_min + (R_n / G_S) * |Y_S - Y_opt|^2
 */
export function refNoiseFactorFromParams(
  fMinLin: number,
  rNOhm: number,
  yOpt: RefComplex,
  yS: RefComplex
): number {
  const gS = yS.re;
  if (!(gS > 0)) return NaN;
  const diff = refSub(yS, yOpt);
  return fMinLin + (rNOhm / gS) * refMagSq(diff);
}

/**
 * Convert source reflection coefficient Γ_S to normalized admittance Y_S = (1 - Γ_S) / (Z0 (1 + Γ_S)).
 */
export function refGammaToAdmittance(gamma: RefComplex, z0Ohm: number): RefComplex {
  const one = refC(1, 0);
  const num = refSub(one, gamma);
  const den = refAdd(one, gamma);
  const denomMagSq = refMagSq(den);
  if (denomMagSq <= 0 || !(z0Ohm > 0)) return refC(NaN, NaN);
  const normY: RefComplex = {
    re: (num.re * den.re + num.im * den.im) / denomMagSq,
    im: (num.im * den.re - num.re * den.im) / denomMagSq,
  };
  return refC(normY.re / z0Ohm, normY.im / z0Ohm);
}
