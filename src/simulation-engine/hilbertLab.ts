import { fftInPlace } from './fourier';

export type HilbertWaveformChoice =
  | 'triangle'
  | 'sine'
  | 'single-rect-pulse'
  | 'periodic-square';

export interface HilbertLabConfig {
  waveform: HilbertWaveformChoice;
  amplitude: number;
  frequencyHz: number; // Used for periodic sine, triangle, square
  pulseWidthMs: number; // Used specifically for single rectangular pulse
}

export interface HilbertTimePoint {
  tMs: number;
  original: number;
  hilbert: number;
  envelope: number;
}

export interface HilbertSpectrumPoint {
  freqHz: number;
  origMag: number;
  hilbertMag: number;
  origPhaseDeg: number | null;
  hilbertPhaseDeg: number | null;
}

export interface HilbertLabResult {
  timeSamples: HilbertTimePoint[];
  spectrum: HilbertSpectrumPoint[];
  sampleRateHz: number;
  fftSize: number;
  maxFreqDisplayHz: number;
  waveformBehaviorSummary: string;
  numericalLimitationNote: string;
}

function normalizeZero(v: number): number {
  return Math.abs(v) < 1e-12 ? 0 : v;
}

function wrapDeg(rad: number): number {
  let deg = (rad * 180) / Math.PI;
  while (deg > 180) deg -= 360;
  while (deg <= -180) deg += 360;
  return normalizeZero(deg);
}

/**
 * Computes the FFT-based Hilbert transform X_hat(f) = -j sgn(f) X(f)
 * and extracts two-sided Original & Transformed magnitude and phase spectra
 * across four distinct waveforms, explicitly distinguishing an isolated single
 * rectangular pulse from a periodic square wave.
 */
export function runHilbertTransformLab(config: HilbertLabConfig): HilbertLabResult {
  const sampleRateHz = 4096;
  const n = 1024; // 0.25 second observation window, df = 4 Hz
  const durationSec = n / sampleRateHz;
  const amp = Math.max(0.1, config.amplitude);
  const f0 = Math.max(8, config.frequencyHz);

  const signal = new Array<number>(n).fill(0);
  const tArr = new Array<number>(n);

  for (let i = 0; i < n; i++) {
    const t = i / sampleRateHz;
    tArr[i] = t;

    if (config.waveform === 'sine') {
      // cos(2*pi*f0*t) -> Hilbert transform is sin(2*pi*f0*t)
      signal[i] = amp * Math.cos(2 * Math.PI * f0 * t);
    } else if (config.waveform === 'triangle') {
      const cycles = f0 * t;
      const frac = ((cycles % 1) + 1) % 1;
      if (frac < 0.25) signal[i] = amp * (4 * frac);
      else if (frac < 0.75) signal[i] = amp * (2 - 4 * frac);
      else signal[i] = amp * (4 * frac - 4);
    } else if (config.waveform === 'periodic-square') {
      signal[i] = Math.sin(2 * Math.PI * f0 * t) >= 0 ? amp : -amp;
    } else {
      // Single non-periodic rectangular pulse centered at midpoint of observation window
      const tCenter = durationSec / 2;
      const halfTau = Math.max(0.002, config.pulseWidthMs / 1000) / 2;
      signal[i] = Math.abs(t - tCenter) <= halfTau ? amp : 0;
    }
  }

  // Forward FFT of original signal
  const origRe = new Float64Array(n);
  const origIm = new Float64Array(n);
  for (let i = 0; i < n; i++) origRe[i] = signal[i];
  fftInPlace(origRe, origIm, false);

  // Hilbert spectrum: H(f) = -j for f > 0 (1..N/2-1), +j for f < 0 (N/2+1..N-1), 0 at DC & Nyquist
  // Multiply (R + j I) by (-j): (R + jI)(-j) = I - jR
  // Multiply (R + j I) by (+j): (R + jI)(+j) = -I + jR
  const hilbRe = new Float64Array(n);
  const hilbIm = new Float64Array(n);
  const half = n >> 1;

  hilbRe[0] = 0;
  hilbIm[0] = 0;
  for (let k = 1; k < half; k++) {
    hilbRe[k] = origIm[k];
    hilbIm[k] = -origRe[k];
  }
  hilbRe[half] = 0;
  hilbIm[half] = 0;
  for (let k = half + 1; k < n; k++) {
    hilbRe[k] = -origIm[k];
    hilbIm[k] = origRe[k];
  }

  // Inverse FFT for Hilbert time waveform
  const invRe = new Float64Array(hilbRe);
  const invIm = new Float64Array(hilbIm);
  fftInPlace(invRe, invIm, true);

  // Slice an interior/representative display window so periodic cycles and single pulse both read cleanly
  const displayCycles = 3;
  const targetDuration =
    config.waveform === 'single-rect-pulse'
      ? Math.min(durationSec, Math.max(0.06, (config.pulseWidthMs / 1000) * 4.5))
      : Math.min(durationSec, displayCycles / f0);

  let startIdx = 0;
  let endIdx = Math.min(n - 1, Math.round(targetDuration * sampleRateHz));
  if (config.waveform === 'single-rect-pulse') {
    const centerIdx = Math.floor(n / 2);
    const halfSamples = Math.floor((targetDuration * sampleRateHz) / 2);
    startIdx = Math.max(0, centerIdx - halfSamples);
    endIdx = Math.min(n - 1, centerIdx + halfSamples);
  }

  const timeSamples: HilbertTimePoint[] = [];
  const tStartMs = tArr[startIdx] * 1000;
  for (let i = startIdx; i <= endIdx; i++) {
    const origVal = signal[i];
    const hilbVal = invRe[i];
    timeSamples.push({
      tMs: tArr[i] * 1000 - (config.waveform === 'single-rect-pulse' ? durationSec * 500 : tStartMs),
      original: origVal,
      hilbert: hilbVal,
      envelope: Math.hypot(origVal, hilbVal),
    });
  }

  // Build two-sided magnitude and phase spectra within [-maxFreqDisplayHz, +maxFreqDisplayHz]
  const maxFreqDisplayHz =
    config.waveform === 'single-rect-pulse'
      ? Math.min(800, Math.max(240, Math.ceil((4000 / Math.max(4, config.pulseWidthMs)) / 40) * 40))
      : Math.min(600, Math.max(160, Math.ceil((f0 * 5.5) / 40) * 40));
  const df = sampleRateHz / n;
  const maxBin = Math.min(half - 1, Math.floor(maxFreqDisplayHz / df));

  let peakOrigMag = 1e-9;
  for (let k = 0; k <= maxBin; k++) {
    const m = Math.hypot(origRe[k], origIm[k]) / n;
    if (m > peakOrigMag) peakOrigMag = m;
  }
  const magThreshold = Math.max(1e-6, peakOrigMag * 0.015);

  const spectrum: HilbertSpectrumPoint[] = [];
  for (let kSigned = -maxBin; kSigned <= maxBin; kSigned++) {
    const binIdx = kSigned >= 0 ? kSigned : n + kSigned;
    const freqHz = kSigned * df;
    const origMag = Math.hypot(origRe[binIdx], origIm[binIdx]) / n;
    const hilbertMag = Math.hypot(hilbRe[binIdx], hilbIm[binIdx]) / n;

    const origPhaseDeg =
      origMag >= magThreshold ? wrapDeg(Math.atan2(origIm[binIdx], origRe[binIdx])) : null;
    const hilbertPhaseDeg =
      hilbertMag >= magThreshold ? wrapDeg(Math.atan2(hilbIm[binIdx], hilbRe[binIdx])) : null;

    spectrum.push({
      freqHz,
      origMag,
      hilbertMag,
      origPhaseDeg,
      hilbertPhaseDeg,
    });
  }

  let waveformBehaviorSummary = '';
  if (config.waveform === 'sine') {
    waveformBehaviorSummary =
      'Only a pure single-frequency sinusoid undergoes a simple quarter-cycle shift: cos(2πf₀t) transforms cleanly into sin(2πf₀t).';
  } else if (config.waveform === 'triangle') {
    waveformBehaviorSummary =
      'Because a triangle wave sums odd harmonics weighted by 1/n², shifting every harmonic by −90° rounds the sharp peaks into smoother cosine-like lobes rather than shifting the shape rigidly.';
  } else if (config.waveform === 'single-rect-pulse') {
    waveformBehaviorSummary =
      'An isolated single rectangular pulse does NOT shift by a quarter cycle—its exact continuous Hilbert transform (A/π)·ln|(t + τ/2)/(t − τ/2)| produces sharp logarithmic spikes at both pulse edges and slow 1/t tails.';
  } else {
    waveformBehaviorSummary =
      'A periodic square wave is NOT simply time-shifted either: shifting every 1/n odd sine harmonic by −90° turns it into a logarithmic-peaked periodic cusp wave with spikes at every step discontinuity.';
  }

  const numericalLimitationNote =
    'Numerical Note: This simulation computes the discrete Hilbert transform over a finite N = 1024 window using an FFT multiplier H[k] = −j sgn(f) with H(0) = 0 (DC suppressed). Finite windowing assumes periodic extension and produces Gibbs/edge ringing near vertical discontinuities.';

  return {
    timeSamples,
    spectrum,
    sampleRateHz,
    fftSize: n,
    maxFreqDisplayHz,
    waveformBehaviorSummary,
    numericalLimitationNote,
  };
}
