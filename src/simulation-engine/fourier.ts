import type { SpectrumBin } from '../types/simulation';

/**
 * In-place Cooley-Tukey Radix-2 FFT.
 * Length N must be a power of 2.
 */
export function fftInPlace(re: Float64Array, im: Float64Array, inverse = false): void {
  const n = re.length;
  if (n <= 1 || (n & (n - 1)) !== 0) {
    throw new Error(`FFT length must be a power of 2, received ${n}`);
  }

  // Bit-reversal permutation
  let j = 0;
  for (let i = 0; i < n; i++) {
    if (i < j) {
      const tr = re[i];
      const ti = im[i];
      re[i] = re[j];
      im[i] = im[j];
      re[j] = tr;
      im[j] = ti;
    }
    let m = n >> 1;
    while (m >= 1 && j >= m) {
      j -= m;
      m >>= 1;
    }
    j += m;
  }

  // Butterfly stages
  const direction = inverse ? 1 : -1;
  for (let size = 2; size <= n; size <<= 1) {
    const halfSize = size >> 1;
    const angleStep = (direction * 2 * Math.PI) / size;
    const wStepRe = Math.cos(angleStep);
    const wStepIm = Math.sin(angleStep);

    for (let start = 0; start < n; start += size) {
      let wRe = 1;
      let wIm = 0;
      for (let k = 0; k < halfSize; k++) {
        const evenIdx = start + k;
        const oddIdx = evenIdx + halfSize;

        const tRe = wRe * re[oddIdx] - wIm * im[oddIdx];
        const tIm = wRe * im[oddIdx] + wIm * re[oddIdx];

        re[oddIdx] = re[evenIdx] - tRe;
        im[oddIdx] = im[evenIdx] - tIm;
        re[evenIdx] += tRe;
        im[evenIdx] += tIm;

        const nextWRe = wRe * wStepRe - wIm * wStepIm;
        wIm = wRe * wStepIm + wIm * wStepRe;
        wRe = nextWRe;
      }
    }
  }

  if (inverse) {
    for (let i = 0; i < n; i++) {
      re[i] /= n;
      im[i] /= n;
    }
  }
}

/**
 * Computes single-sided calibrated amplitude spectrum (linear and dBV) for real signals.
 */
export function computeSingleSidedMagnitude(
  signal: readonly number[],
  sampleRateHz: number,
  useHannWindow = true
): { freqs: number[]; linear: number[]; db: number[] } {
  const n = signal.length;
  const re = new Float64Array(n);
  const im = new Float64Array(n);

  // Coherent gain correction for Hann window = 0.5
  const windowGain = useHannWindow ? 0.5 : 1.0;

  for (let i = 0; i < n; i++) {
    const w = useHannWindow ? 0.5 * (1 - Math.cos((2 * Math.PI * i) / (n - 1))) : 1;
    re[i] = signal[i] * w;
  }

  fftInPlace(re, im, false);

  const half = n >> 1;
  const freqs = new Array<number>(half);
  const linear = new Array<number>(half);
  const db = new Array<number>(half);

  for (let k = 0; k < half; k++) {
    freqs[k] = (k * sampleRateHz) / n;
    const mag = Math.hypot(re[k], im[k]);
    const scale = k === 0 ? 1 / (n * windowGain) : 2 / (n * windowGain);
    const amp = mag * scale;
    linear[k] = amp;
    db[k] = 20 * Math.log10(Math.max(amp, 1e-6));
  }

  return { freqs, linear, db };
}

/**
 * Applies an ideal frequency-domain zero-phase low-pass filter to a real signal.
 */
export function applyIdealLowPassFilter(
  signal: readonly number[],
  sampleRateHz: number,
  cutoffHz: number
): number[] {
  const n = signal.length;
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    re[i] = signal[i];
  }

  fftInPlace(re, im, false);

  const df = sampleRateHz / n;
  for (let k = 0; k < n; k++) {
    const freq = k <= n / 2 ? k * df : (n - k) * df;
    if (freq > cutoffHz) {
      re[k] = 0;
      im[k] = 0;
    }
  }

  fftInPlace(re, im, true);
  return Array.from(re);
}

export interface VerifiedTwoSidedSpectrum {
  freqs: number[];
  magLinear: number[];
  magDb: number[];
  phaseDeg: Array<number | null>;
  dfHz: number;
  nyquistHz: number;
  fftSize: number;
  windowType: 'hann' | 'rectangular';
}

/**
 * Computes a verified two-sided FFT magnitude and phase spectrum over [-fs/2, +fs/2)
 * with explicit coherent gain compensation and noise-floor phase masking.
 */
export function computeVerifiedTwoSidedSpectrum(
  signal: readonly number[],
  sampleRateHz: number,
  useHannWindow = true
): VerifiedTwoSidedSpectrum {
  const n = signal.length;
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  const windowGain = useHannWindow ? 0.5 : 1.0;

  for (let i = 0; i < n; i++) {
    const w = useHannWindow ? 0.5 * (1 - Math.cos((2 * Math.PI * i) / (n - 1))) : 1;
    re[i] = signal[i] * w;
  }

  fftInPlace(re, im, false);

  const half = n >> 1;
  const dfHz = sampleRateHz / n;
  const nyquistHz = sampleRateHz / 2;

  const rawMags = new Array<number>(n);
  let peakMag = 1e-12;
  for (let k = 0; k < n; k++) {
    const m = Math.hypot(re[k], im[k]) / (n * windowGain);
    rawMags[k] = m;
    if (m > peakMag) peakMag = m;
  }
  const phaseMaskCutoff = Math.max(1e-6, peakMag * 0.01);

  const freqs: number[] = new Array<number>(n);
  const magLinear: number[] = new Array<number>(n);
  const magDb: number[] = new Array<number>(n);
  const phaseDeg: Array<number | null> = new Array<number | null>(n);

  // Arrange from -N/2 .. -1, 0, +1 .. N/2-1
  for (let idx = 0; idx < n; idx++) {
    const signedK = idx - half;
    const bin = signedK >= 0 ? signedK : n + signedK;
    const amp = rawMags[bin];
    freqs[idx] = signedK * dfHz;
    magLinear[idx] = amp;
    magDb[idx] = 20 * Math.log10(Math.max(amp, 1e-6));

    if (amp >= phaseMaskCutoff) {
      let deg = (Math.atan2(im[bin], re[bin]) * 180) / Math.PI;
      while (deg > 180) deg -= 360;
      while (deg <= -180) deg += 360;
      if (Math.abs(deg) < 1e-9 || Object.is(deg, -0)) deg = 0;
      phaseDeg[idx] = deg;
    } else {
      phaseDeg[idx] = null;
    }
  }

  return {
    freqs,
    magLinear,
    magDb,
    phaseDeg,
    dfHz,
    nyquistHz,
    fftSize: n,
    windowType: useHannWindow ? 'hann' : 'rectangular',
  };
}

export function buildSpectrumComparison(
  message: readonly number[],
  transmitted: readonly number[],
  received: readonly number[],
  sampleRateHz: number
): SpectrumBin[] {
  const msgSpec = computeSingleSidedMagnitude(message, sampleRateHz, true);
  const txSpec = computeSingleSidedMagnitude(transmitted, sampleRateHz, true);
  const rxSpec = computeSingleSidedMagnitude(received, sampleRateHz, true);

  return msgSpec.freqs.map((freqHz, idx) => ({
    freqHz,
    messageMagDb: msgSpec.db[idx],
    txMagDb: txSpec.db[idx],
    rxMagDb: rxSpec.db[idx],
    txMagLinear: txSpec.linear[idx],
  }));
}
