import type { SourceConfig } from '../types/simulation';

/**
 * Generates a single sample of a periodic waveform at time t (seconds).
 */
export function generateSignalSample(t: number, source: SourceConfig): number {
  const { amplitude, frequencyHz, phaseDeg, dutyCycle, dcOffset, waveform } = source;
  const phaseRad = (phaseDeg * Math.PI) / 180;
  const angle = 2 * Math.PI * frequencyHz * t + phaseRad;

  // Normalized phase in [0, 1)
  const cycles = frequencyHz * t + phaseDeg / 360;
  const frac = ((cycles % 1) + 1) % 1;

  let ac = 0;
  switch (waveform) {
    case 'sine':
      ac = amplitude * Math.sin(angle);
      break;
    case 'square':
      ac = Math.sin(angle) >= 0 ? amplitude : -amplitude;
      break;
    case 'triangle':
      // Triangle wave in [-amplitude, +amplitude] starting at 0 rising
      if (frac < 0.25) {
        ac = amplitude * (4 * frac);
      } else if (frac < 0.75) {
        ac = amplitude * (2 - 4 * frac);
      } else {
        ac = amplitude * (4 * frac - 4);
      }
      break;
    case 'pulse': {
      const clampedDuty = Math.min(0.95, Math.max(0.05, dutyCycle));
      ac = frac < clampedDuty ? amplitude : 0;
      break;
    }
  }

  return ac + dcOffset;
}

/**
 * Computes the analytical N-term Fourier series partial sum at time t.
 * Used to demonstrate harmonic convergence and Gibbs phenomenon.
 */
export function generateFourierPartialSum(t: number, source: SourceConfig): number {
  const { amplitude, frequencyHz, phaseDeg, dutyCycle, dcOffset, waveform, harmonicsCount } = source;
  const N = Math.max(1, Math.min(100, Math.round(harmonicsCount)));
  const omega = 2 * Math.PI * frequencyHz;
  const phaseRad = (phaseDeg * Math.PI) / 180;
  const theta = omega * t + phaseRad;

  if (waveform === 'sine') {
    return dcOffset + amplitude * Math.sin(theta);
  }

  if (waveform === 'square') {
    let sum = 0;
    for (let k = 1; k <= N; k++) {
      const n = 2 * k - 1;
      sum += Math.sin(n * theta) / n;
    }
    return dcOffset + ((4 * amplitude) / Math.PI) * sum;
  }

  if (waveform === 'triangle') {
    let sum = 0;
    for (let k = 1; k <= N; k++) {
      const n = 2 * k - 1;
      const sign = k % 2 === 1 ? 1 : -1;
      sum += (sign * Math.sin(n * theta)) / (n * n);
    }
    return dcOffset + ((8 * amplitude) / (Math.PI * Math.PI)) * sum;
  }

  // Pulse train [0, A] with duty cycle d, shifted so pulse starts at frac = 0
  const d = Math.min(0.95, Math.max(0.05, dutyCycle));
  const pulseCenterOffset = Math.PI * d;
  let sum = amplitude * d;
  for (let n = 1; n <= N; n++) {
    const coeff = (2 * amplitude * Math.sin(n * Math.PI * d)) / (n * Math.PI);
    sum += coeff * Math.cos(n * (theta - pulseCenterOffset));
  }
  return dcOffset + sum;
}

/**
 * Computes average signal power: (1/N) * sum(x[n]^2).
 */
export function computeMeanPower(samples: readonly number[]): number {
  if (samples.length === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < samples.length; i++) {
    sumSq += samples[i] * samples[i];
  }
  return sumSq / samples.length;
}

/**
 * Deterministic PRNG (Mulberry32) for repeatable laboratory experiments and unit tests.
 */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates zero-mean Additive White Gaussian Noise (AWGN) with specified variance (power).
 */
export function generateAwgn(length: number, noisePower: number, seed: number): number[] {
  const out = new Array<number>(length);
  if (noisePower <= 0) {
    out.fill(0);
    return out;
  }

  const rng = createSeededRng(seed);
  const stdDev = Math.sqrt(noisePower);

  for (let i = 0; i < length; i += 2) {
    const u1 = Math.max(1e-12, rng());
    const u2 = rng();
    const mag = stdDev * Math.sqrt(-2.0 * Math.log(u1));
    const z0 = mag * Math.cos(2.0 * Math.PI * u2);
    const z1 = mag * Math.sin(2.0 * Math.PI * u2);
    out[i] = z0;
    if (i + 1 < length) {
      out[i + 1] = z1;
    }
  }

  return out;
}
