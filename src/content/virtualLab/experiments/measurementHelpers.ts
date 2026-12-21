/**
 * Pure mathematical and spectral helper utilities shared by analog experiment
 * definitions. Zero React or DOM dependencies.
 */

export function sampleSpectrumPeakAt(
  freqs: Float64Array,
  magLinear: Float64Array,
  targetHz: number,
  toleranceHz = 14
): number {
  let best = 0;
  for (let i = 0; i < freqs.length; i++) {
    if (Math.abs(freqs[i] - targetHz) <= toleranceHz && magLinear[i] > best) {
      best = magLinear[i];
    }
  }
  return best;
}

/**
 * Computes Bessel function of the first kind J_n(x) for integer order n >= 0
 * using convergent power series expansion (accurate for |x| <= 12).
 */
export function besselJ(order: number, x: number): number {
  const n = Math.max(0, Math.round(order));
  const halfX = x / 2;
  let sum = 0;
  for (let m = 0; m <= 28; m++) {
    let factM = 1;
    let factMN = 1;
    for (let k = 2; k <= m; k++) factM *= k;
    for (let k = 2; k <= m + n; k++) factMN *= k;
    const term = Math.pow(-1, m) * Math.pow(halfX, 2 * m + n) / (factM * factMN);
    sum += term;
    if (Math.abs(term) < 1e-12 && m > n) break;
  }
  return sum;
}

export function butterworthGainMag(
  freqHz: number,
  cutoffHz: number,
  order: number
): number {
  const safeFc = Math.max(1e-6, cutoffHz);
  const safeOrder = Math.max(1, Math.round(order));
  return 1 / Math.sqrt(1 + Math.pow(Math.max(0, freqHz) / safeFc, 2 * safeOrder));
}

export function butterworthGainDb(
  freqHz: number,
  cutoffHz: number,
  order: number
): number {
  const mag = butterworthGainMag(freqHz, cutoffHz, order);
  return 20 * Math.log10(Math.max(mag, 1e-9));
}

export function readNumericParam(
  params: Record<string, number | string | boolean> | undefined,
  paramId: string,
  fallback: number
): number {
  if (!params) return fallback;
  const val = Number(params[paramId]);
  return Number.isFinite(val) ? val : fallback;
}

export function readBooleanParam(
  params: Record<string, number | string | boolean> | undefined,
  paramId: string,
  fallback: boolean
): boolean {
  if (!params || params[paramId] === undefined) return fallback;
  return Boolean(params[paramId]);
}

export function readStringParam(
  params: Record<string, number | string | boolean> | undefined,
  paramId: string,
  fallback: string
): string {
  if (!params || params[paramId] === undefined) return fallback;
  return String(params[paramId]);
}
