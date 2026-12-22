import {
  type RefComplex,
  refAdd,
  refC,
  refDiv,
  refMul,
} from './referenceMath';
import {
  refAbcdToS,
  refCascadeAbcd,
  refSeriesAbcd,
  refShuntAbcd,
  type RefSParams,
} from './referenceTwoPort';

/**
 * Independent analytical reference equations for L-section impedance matching
 * networks (purely resistive source and load terminations).
 * Zero imports from production RF modules.
 */

export interface RefLSectionSolution {
  readonly topology: 'shunt-load-series-source' | 'series-load-shunt-source';
  readonly variant: 'low-pass' | 'high-pass';
  readonly qFactor: number;
  readonly shuntElementType: 'C' | 'L';
  readonly seriesElementType: 'L' | 'C';
  readonly shuntValue: number; // Farads for C, Henries for L
  readonly seriesValue: number; // Henries for L, Farads for C
  readonly zInAtDesignOhm: RefComplex;
  readonly sParamsAtDesign: RefSParams;
}

/**
 * Exact textbook L-section synthesis between resistive R_S > 0 and R_L > 0
 * at frequency f_0 (Hz).
 *
 * Case 1: R_L > R_S  -> shunt reactance at load side, series reactance toward source.
 *   Q = sqrt(R_L / R_S - 1)
 *   |X_p| = R_L / Q   (shunt reactance)
 *   |X_s| = Q * R_S   (series reactance)
 *
 * Case 2: R_L < R_S  -> series reactance at load side, shunt reactance at source.
 *   Q = sqrt(R_S / R_L - 1)
 *   |X_s| = Q * R_L
 *   |X_p| = R_S / Q
 */
export function refSynthesizeLSection(
  rSourceOhm: number,
  rLoadOhm: number,
  freqHz: number,
  variant: 'low-pass' | 'high-pass'
): RefLSectionSolution {
  const omega = 2 * Math.PI * freqHz;
  const rHigh = Math.max(rSourceOhm, rLoadOhm);
  const rLow = Math.min(rSourceOhm, rLoadOhm);
  const qFactor = Math.sqrt(Math.max(0, rHigh / rLow - 1));
  const xShuntMag = qFactor > 0 ? rHigh / qFactor : Infinity;
  const xSeriesMag = qFactor * rLow;

  const isLowPass = variant === 'low-pass';
  const shuntElementType: 'C' | 'L' = isLowPass ? 'C' : 'L';
  const seriesElementType: 'L' | 'C' = isLowPass ? 'L' : 'C';

  // Reactance values in Farads / Henries
  const shuntValue = isLowPass
    ? 1 / (omega * xShuntMag)
    : xShuntMag / omega;
  const seriesValue = isLowPass
    ? xSeriesMag / omega
    : 1 / (omega * xSeriesMag);

  const zSeries = isLowPass ? refC(0, omega * seriesValue) : refC(0, -1 / (omega * seriesValue));
  const yShunt = isLowPass ? refC(0, omega * shuntValue) : refC(0, -1 / (omega * shuntValue));

  const tSeries = refSeriesAbcd(zSeries);
  const tShunt = refShuntAbcd(yShunt);

  if (rLoadOhm >= rSourceOhm) {
    // Source -> series -> shunt -> load
    const tTotal = refCascadeAbcd(tSeries, tShunt);
    const zLoad = refC(rLoadOhm, 0);
    const zInAtDesignOhm = refDiv(
      refAdd(refMul(tTotal.a, zLoad), tTotal.b),
      refAdd(refMul(tTotal.c, zLoad), tTotal.d)
    );
    return {
      topology: 'shunt-load-series-source',
      variant,
      qFactor,
      shuntElementType,
      seriesElementType,
      shuntValue,
      seriesValue,
      zInAtDesignOhm,
      sParamsAtDesign: refAbcdToS(tTotal, rSourceOhm),
    };
  }

  // Source -> shunt -> series -> load
  const tTotal = refCascadeAbcd(tShunt, tSeries);
  const zLoad = refC(rLoadOhm, 0);
  const zInAtDesignOhm = refDiv(
    refAdd(refMul(tTotal.a, zLoad), tTotal.b),
    refAdd(refMul(tTotal.c, zLoad), tTotal.d)
  );
  return {
    topology: 'series-load-shunt-source',
    variant,
    qFactor,
    shuntElementType,
    seriesElementType,
    shuntValue,
    seriesValue,
    zInAtDesignOhm,
    sParamsAtDesign: refAbcdToS(tTotal, rSourceOhm),
  };
}
