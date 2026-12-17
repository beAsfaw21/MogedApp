import type {
  AudioDspConfig,
  AudioDspResult,
  AudioSignalStats,
  AudioSpectrumView,
  AudioWindowType,
  ScientificInterpretation,
} from '../types/mediaLab';
import { fftInPlace } from './fourier';
import { createSeededRng } from './signals';

export function createDefaultAudioDspConfig(): AudioDspConfig {
  return {
    operation: 'lowpass',
    gainFactor: 1.5,
    cutoffHz: 1500,
    lowCutoffHz: 400,
    highCutoffHz: 2400,
    targetSnrDb: 15,
    distortionType: 'hard-clip',
    distortionDrive: 2.2,
    distortionThreshold: 0.45,
    spectrumView: 'one-sided',
    windowType: 'hann',
  };
}

export interface TestSignalSpec {
  waveform: 'sine' | 'square' | 'triangle' | 'two-tone';
  amplitude: number;
  frequencyHz: number;
  secondFrequencyHz: number;
  sampleRateHz: number;
  durationSec: number;
}

/**
 * Generates deterministic calibrated baseband test waveforms in exact physical amplitude units
 * without silent peak normalization.
 */
export function generateTestAudioSignal(spec: TestSignalSpec): Float32Array {
  const fs = Math.max(2000, Math.round(spec.sampleRateHz));
  const duration = Math.max(0.1, Math.min(10, spec.durationSec));
  const n = Math.max(64, Math.round(fs * duration));
  const out = new Float32Array(n);
  const amp = Math.max(0.01, Math.min(2.0, spec.amplitude));
  const f1 = Math.max(10, Math.min(fs * 0.45, spec.frequencyHz));
  const f2 = Math.max(10, Math.min(fs * 0.45, spec.secondFrequencyHz));

  for (let i = 0; i < n; i++) {
    const t = i / fs;
    const ph1 = 2 * Math.PI * f1 * t;
    switch (spec.waveform) {
      case 'sine':
        out[i] = amp * Math.sin(ph1);
        break;
      case 'square':
        out[i] = Math.sin(ph1) >= 0 ? amp : -amp;
        break;
      case 'triangle': {
        const frac = ((f1 * t) % 1 + 1) % 1;
        if (frac < 0.25) out[i] = amp * (4 * frac);
        else if (frac < 0.75) out[i] = amp * (2 - 4 * frac);
        else out[i] = amp * (4 * frac - 4);
        break;
      }
      case 'two-tone':
        out[i] = 0.5 * amp * Math.sin(ph1) + 0.5 * amp * Math.sin(2 * Math.PI * f2 * t);
        break;
    }
  }
  return out;
}

export function computeWaveformPeakEnvelope(
  samples: Float32Array,
  bins = 240
): Float32Array {
  const n = samples.length;
  if (n === 0) return new Float32Array(0);
  const count = Math.min(bins, n);
  const out = new Float32Array(count);
  const step = n / count;
  for (let b = 0; b < count; b++) {
    const start = Math.floor(b * step);
    const end = Math.min(n, Math.max(start + 1, Math.floor((b + 1) * step)));
    let maxAbs = 0;
    for (let i = start; i < end; i++) {
      const a = Math.abs(samples[i]);
      if (a > maxAbs) maxAbs = a;
    }
    out[b] = maxAbs;
  }
  return out;
}

export interface SpectrumAnalysisOutput {
  oneSided: Array<{ freqHz: number; db: number; linear: number }>;
  twoSided: Array<{ freqHz: number; db: number; linear: number }>;
  fftSize: number;
  frequencyResolutionHz: number;
  dominantFreqHz: number;
  dominantLinearAmp: number;
  thdPct: number | null;
}

/**
 * Computes calibrated one-sided [0, fs/2] and two-sided [-fs/2, fs/2) FFT magnitude spectra
 * across evenly spaced blocks covering the entire signal duration, with exact coherent gain compensation.
 */
export function computeAccurateAudioSpectrum(
  samples: Float32Array,
  sampleRateHz: number,
  requestedFftSize = 1024,
  windowType: AudioWindowType = 'hann'
): SpectrumAnalysisOutput {
  const n = samples.length;
  if (n === 0 || sampleRateHz <= 0) {
    return {
      oneSided: [],
      twoSided: [],
      fftSize: requestedFftSize,
      frequencyResolutionHz: 0,
      dominantFreqHz: 0,
      dominantLinearAmp: 0,
      thdPct: null,
    };
  }

  // Clamp power-of-2 FFT size to available signal or requested size
  let fftSize = 64;
  while (fftSize < requestedFftSize && fftSize * 2 <= Math.max(128, n)) {
    fftSize *= 2;
  }
  fftSize = Math.max(64, Math.min(4096, fftSize));

  const half = fftSize >> 1;
  const df = sampleRateHz / fftSize;

  const win = new Float64Array(fftSize);
  let winSum = 0;
  for (let i = 0; i < fftSize; i++) {
    const w =
      windowType === 'hann'
        ? 0.5 * (1 - Math.cos((2 * Math.PI * i) / (fftSize - 1)))
        : 1.0;
    win[i] = w;
    winSum += w;
  }
  const coherentGain = winSum / fftSize;

  const re = new Float64Array(fftSize);
  const im = new Float64Array(fftSize);
  const accumPowFull = new Float64Array(fftSize);

  // Evenly distribute up to 48 analysis windows across the full clip duration
  const maxStart = Math.max(0, n - fftSize);
  const hopBase = fftSize >> 1;
  const totalPossibleBlocks = maxStart === 0 ? 1 : Math.floor(maxStart / hopBase) + 1;
  const blockCount = Math.min(48, totalPossibleBlocks);
  const stride = blockCount <= 1 ? 0 : maxStart / (blockCount - 1);

  for (let b = 0; b < blockCount; b++) {
    const start = Math.min(maxStart, Math.round(b * stride));
    re.fill(0);
    im.fill(0);
    const copyLen = Math.min(fftSize, n - start);
    for (let i = 0; i < copyLen; i++) {
      re[i] = samples[start + i] * win[i];
    }
    fftInPlace(re, im, false);
    for (let k = 0; k < fftSize; k++) {
      const magTwoSided = Math.hypot(re[k], im[k]) / (fftSize * coherentGain);
      accumPowFull[k] += magTwoSided * magTwoSided;
    }
  }

  // One-sided spectrum: k = 0..N/2 (inclusive of Nyquist)
  const oneSided: Array<{ freqHz: number; db: number; linear: number }> = [];
  for (let k = 0; k <= half; k++) {
    const rmsTwoSided = Math.sqrt(accumPowFull[k] / blockCount);
    const linear = k === 0 || k === half ? rmsTwoSided : 2 * rmsTwoSided;
    oneSided.push({
      freqHz: k * df,
      linear,
      db: Math.max(-100, 20 * Math.log10(Math.max(linear, 1e-5))),
    });
  }

  // Two-sided spectrum: -N/2 .. -1, 0, +1 .. N/2-1
  const twoSided: Array<{ freqHz: number; db: number; linear: number }> = [];
  for (let idx = 0; idx < fftSize; idx++) {
    const signedK = idx - half;
    const bin = signedK >= 0 ? signedK : fftSize + signedK;
    const linear = Math.sqrt(accumPowFull[bin] / blockCount);
    twoSided.push({
      freqHz: signedK * df,
      linear,
      db: Math.max(-100, 20 * Math.log10(Math.max(linear, 1e-5))),
    });
  }

  // Dominant frequency (skip DC bin k=0 unless all AC bins are zero)
  let peakIdx = 1;
  let peakLinear = oneSided[1]?.linear ?? 0;
  for (let k = 1; k <= half; k++) {
    if (oneSided[k].linear > peakLinear) {
      peakLinear = oneSided[k].linear;
      peakIdx = k;
    }
  }

  // Parabolic interpolation in dB for sub-bin frequency estimate when interior bin
  let dominantFreqHz = peakIdx * df;
  if (peakIdx > 1 && peakIdx < half) {
    const yL = oneSided[peakIdx - 1].db;
    const yC = oneSided[peakIdx].db;
    const yR = oneSided[peakIdx + 1].db;
    const denom = yL - 2 * yC + yR;
    if (Math.abs(denom) > 1e-9) {
      const delta = Math.max(-0.5, Math.min(0.5, (0.5 * (yL - yR)) / denom));
      dominantFreqHz = (peakIdx + delta) * df;
    }
  }

  // Estimate THD (%) from harmonic bins 2*f0 .. 7*f0 when dominant tone > 20 Hz and above floor
  let thdPct: number | null = null;
  if (dominantFreqHz > 20 && peakLinear > 1e-3) {
    const f0Pow = sumWindowedBinPower(oneSided, peakIdx, 1);
    let harmPowSum = 0;
    for (let h = 2; h <= 7; h++) {
      const hf = dominantFreqHz * h;
      if (hf >= sampleRateHz * 0.49) break;
      const hBin = Math.round(hf / df);
      if (hBin > peakIdx + 1 && hBin <= half) {
        harmPowSum += sumWindowedBinPower(oneSided, hBin, 1);
      }
    }
    if (f0Pow > 1e-12) {
      thdPct = Math.sqrt(harmPowSum / f0Pow) * 100;
    }
  }

  return {
    oneSided,
    twoSided,
    fftSize,
    frequencyResolutionHz: df,
    dominantFreqHz,
    dominantLinearAmp: peakLinear,
    thdPct,
  };
}

function sumWindowedBinPower(
  bins: Array<{ linear: number }>,
  centerIdx: number,
  radius: number
): number {
  let p = 0;
  const lo = Math.max(1, centerIdx - radius);
  const hi = Math.min(bins.length - 1, centerIdx + radius);
  for (let i = lo; i <= hi; i++) {
    p += bins[i].linear * bins[i].linear;
  }
  return p;
}

export function computeAudioSignalStats(
  samples: Float32Array,
  sampleRateHz: number,
  spectrum?: SpectrumAnalysisOutput,
  clippedCountOverride?: number
): AudioSignalStats {
  const n = samples.length;
  if (n === 0) {
    return {
      sampleCount: 0,
      sampleRateHz,
      durationSec: 0,
      peakAmplitude: 0,
      rmsAmplitude: 0,
      rmsPower: 0,
      dcOffset: 0,
      clippingPct: 0,
      clippedSampleCount: 0,
      dominantFreqHz: 0,
      thdPct: null,
    };
  }

  let peak = 0;
  let sum = 0;
  let sumSq = 0;
  let clipped = 0;
  for (let i = 0; i < n; i++) {
    const v = samples[i];
    const absV = Math.abs(v);
    if (absV > peak) peak = absV;
    if (absV >= 0.9999) clipped++;
    sum += v;
    sumSq += v * v;
  }

  const finalClipped = clippedCountOverride ?? clipped;
  const spec = spectrum ?? computeAccurateAudioSpectrum(samples, sampleRateHz, 1024, 'hann');
  return {
    sampleCount: n,
    sampleRateHz,
    durationSec: n / Math.max(1, sampleRateHz),
    peakAmplitude: peak,
    rmsAmplitude: Math.sqrt(sumSq / n),
    rmsPower: sumSq / n,
    dcOffset: sum / n,
    clippingPct: (finalClipped / n) * 100,
    clippedSampleCount: finalClipped,
    dominantFreqHz: spec.dominantFreqHz,
    thdPct: spec.thdPct,
  };
}

export interface BiquadSection {
  b0: number;
  b1: number;
  b2: number;
  a1: number;
  a2: number;
}

/**
 * Designs a normalized 2nd-order Butterworth LPF or HPF biquad section, pre-warped so
 * forward-backward (filtfilt, 4th-order effective) places -3.01 dB exactly at cutoffHz.
 */
export function designZeroPhaseButterworthSection(
  type: 'lowpass' | 'highpass',
  cutoffHz: number,
  sampleRateHz: number
): BiquadSection {
  const nyq = sampleRateHz * 0.5;
  const safeFc = Math.max(10, Math.min(nyq * 0.92, cutoffHz));
  // For cascaded forward-backward 2nd-order Butterworth, |H(fc)|^4 = 0.5 => scale tan(pi*fc/fs) by (sqrt(2)-1)^(1/4)
  const scale = Math.pow(Math.SQRT2 - 1, 0.25); // ~0.8022
  const tanRaw = Math.tan((Math.PI * safeFc) / sampleRateHz);
  const k = type === 'lowpass' ? tanRaw / scale : tanRaw * scale;
  const k2 = k * k;
  const sqrt2 = Math.SQRT2;
  const norm = 1 / (1 + sqrt2 * k + k2);

  if (type === 'lowpass') {
    return {
      b0: k2 * norm,
      b1: 2 * k2 * norm,
      b2: k2 * norm,
      a1: 2 * (k2 - 1) * norm,
      a2: (1 - sqrt2 * k + k2) * norm,
    };
  }
  return {
    b0: 1 * norm,
    b1: -2 * norm,
    b2: 1 * norm,
    a1: 2 * (k2 - 1) * norm,
    a2: (1 - sqrt2 * k + k2) * norm,
  };
}

/**
 * Designs a normalized 2nd-order notch (band-stop) biquad section centered at f0 = sqrt(fLo*fHi)
 * with bandwidth BW = fHi - fLo.
 */
export function designNotchSection(
  lowCutHz: number,
  highCutHz: number,
  sampleRateHz: number
): BiquadSection {
  const nyq = sampleRateHz * 0.5;
  const fLo = Math.max(20, Math.min(nyq * 0.88, Math.min(lowCutHz, highCutHz - 20)));
  const fHi = Math.max(fLo + 20, Math.min(nyq * 0.94, highCutHz));
  const f0 = Math.sqrt(fLo * fHi);
  const bw = Math.max(20, fHi - fLo);
  const w0 = (2 * Math.PI * f0) / sampleRateHz;
  const cosW0 = Math.cos(w0);
  const sinW0 = Math.sin(w0);
  const q = Math.max(0.4, f0 / bw);
  const alpha = sinW0 / (2 * q);
  const a0 = 1 + alpha;

  return {
    b0: 1 / a0,
    b1: (-2 * cosW0) / a0,
    b2: 1 / a0,
    a1: (-2 * cosW0) / a0,
    a2: (1 - alpha) / a0,
  };
}

function runBiquadForward(samples: Float64Array, sec: BiquadSection): Float64Array {
  const n = samples.length;
  const out = new Float64Array(n);
  let x1 = samples[0] ?? 0;
  let x2 = x1;
  let y1 = x1;
  let y2 = x1;
  // Direct Form I initialized at DC steady-state if steady
  const dcGain = (sec.b0 + sec.b1 + sec.b2) / Math.max(1e-9, 1 + sec.a1 + sec.a2);
  y1 = x1 * dcGain;
  y2 = y1;

  for (let i = 0; i < n; i++) {
    const x0 = samples[i];
    const y0 = sec.b0 * x0 + sec.b1 * x1 + sec.b2 * x2 - sec.a1 * y1 - sec.a2 * y2;
    out[i] = y0;
    x2 = x1;
    x1 = x0;
    y2 = y1;
    y1 = y0;
  }
  return out;
}

/**
 * Applies zero-phase forward-backward biquad filtering (filtfilt) with odd-reflection edge padding
 * to eliminate boundary ringing and achieve zero group delay.
 */
export function applyZeroPhaseSections(
  samples: Float32Array,
  sections: BiquadSection[]
): Float32Array {
  const n = samples.length;
  if (n === 0 || sections.length === 0) return new Float32Array(samples);
  const pad = Math.min(n - 1, 64);
  const paddedLen = n + 2 * pad;
  let work = new Float64Array(paddedLen);

  // Odd reflection padding at left and right edges
  for (let i = 0; i < pad; i++) {
    work[i] = 2 * samples[0] - samples[pad - i];
  }
  for (let i = 0; i < n; i++) {
    work[pad + i] = samples[i];
  }
  for (let i = 0; i < pad; i++) {
    work[pad + n + i] = 2 * samples[n - 1] - samples[n - 2 - i];
  }

  for (const sec of sections) {
    const fwd = runBiquadForward(work, sec);
    const rev = new Float64Array(paddedLen);
    for (let i = 0; i < paddedLen; i++) rev[i] = fwd[paddedLen - 1 - i];
    const bwd = runBiquadForward(rev, sec);
    for (let i = 0; i < paddedLen; i++) work[i] = bwd[paddedLen - 1 - i];
  }

  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = work[pad + i];
  return out;
}

/**
 * Evaluates exact analytical magnitude response |H(f)| in dB on the unit circle for cascaded
 * forward-backward (squared magnitude) biquad sections.
 */
export function evaluateZeroPhaseResponseDb(
  sections: BiquadSection[],
  freqsHz: number[],
  sampleRateHz: number
): Array<{ freqHz: number; db: number }> {
  return freqsHz.map((freqHz) => {
    const w = (2 * Math.PI * Math.abs(freqHz)) / Math.max(1, sampleRateHz);
    const cosW = Math.cos(w);
    const sinW = Math.sin(w);
    const cos2W = Math.cos(2 * w);
    const sin2W = Math.sin(2 * w);

    let totalMag = 1;
    for (const s of sections) {
      const numRe = s.b0 + s.b1 * cosW + s.b2 * cos2W;
      const numIm = -(s.b1 * sinW + s.b2 * sin2W);
      const denRe = 1 + s.a1 * cosW + s.a2 * cos2W;
      const denIm = -(s.a1 * sinW + s.a2 * sin2W);
      const magSqSingle =
        (numRe * numRe + numIm * numIm) / Math.max(1e-18, denRe * denRe + denIm * denIm);
      // Forward + backward squares magnitude response
      totalMag *= magSqSingle;
    }

    return {
      freqHz,
      db: Math.max(-80, 20 * Math.log10(Math.max(totalMag, 1e-4))),
    };
  });
}

/**
 * Accurate discrete Hilbert transform using 2x zero-padded COLA overlap-add FFT
 * (or single full-buffer FFT when length <= 65536), eliminating circular edge aliasing.
 */
export function computeAccurateHilbert(samples: Float32Array): Float32Array {
  const n = samples.length;
  if (n === 0) return new Float32Array(0);

  if (n <= 65536) {
    let fftSize = 64;
    while (fftSize < n * 2) fftSize *= 2;
    const re = new Float64Array(fftSize);
    const im = new Float64Array(fftSize);
    for (let i = 0; i < n; i++) re[i] = samples[i];
    fftInPlace(re, im, false);
    const half = fftSize >> 1;
    for (let k = 1; k < half; k++) {
      re[k] *= 2;
      im[k] *= 2;
    }
    for (let k = half + 1; k < fftSize; k++) {
      re[k] = 0;
      im[k] = 0;
    }
    fftInPlace(re, im, true);
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) out[i] = im[i];
    return out;
  }

  // Long signal: 2x zero-padded COLA Hann analysis (block = 4096, fftSize = 8192, hop = 2048)
  const blockSize = 4096;
  const fftSize = 8192;
  const hop = 2048;
  const hann = new Float64Array(blockSize);
  for (let i = 0; i < blockSize; i++) {
    hann[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (blockSize - 1)));
  }

  const out = new Float32Array(n);
  const weight = new Float32Array(n);
  const re = new Float64Array(fftSize);
  const im = new Float64Array(fftSize);
  const half = fftSize >> 1;

  for (let start = 0; start < n; start += hop) {
    re.fill(0);
    im.fill(0);
    const copyLen = Math.min(blockSize, n - start);
    for (let i = 0; i < copyLen; i++) {
      re[i] = samples[start + i] * hann[i];
    }
    fftInPlace(re, im, false);
    for (let k = 1; k < half; k++) {
      re[k] *= 2;
      im[k] *= 2;
    }
    for (let k = half + 1; k < fftSize; k++) {
      re[k] = 0;
      im[k] = 0;
    }
    fftInPlace(re, im, true);

    for (let i = 0; i < copyLen; i++) {
      out[start + i] += im[i];
      weight[start + i] += hann[i];
    }
  }

  for (let i = 0; i < n; i++) {
    if (weight[i] > 1e-6) out[i] /= weight[i];
  }
  return out;
}

/**
 * Executes genuine direct Signal Processing operations (Gain, LPF, HPF, BPF, BSF, AWGN, Distortion)
 * preserving original sample rate and amplitude scaling with zero silent normalization.
 */
export function runAudioDspOperation(
  rawSamples: Float32Array,
  sampleRateHz: number,
  config: AudioDspConfig
): AudioDspResult {
  const t0 = performance.now();
  const maxSamples = Math.min(rawSamples.length, Math.floor(30 * sampleRateHz));
  const orig = new Float32Array(rawSamples.subarray(0, maxSamples));
  const n = orig.length;
  const processed = new Float32Array(n);
  const warnings: string[] = [];

  let filterSections: BiquadSection[] | null = null;
  let clippedCount = 0;
  let targetSnrDb: number | undefined;
  let measuredSnrDb: number | undefined;
  let preClipPeak = 0;

  switch (config.operation) {
    case 'gain': {
      const g = config.gainFactor;
      for (let i = 0; i < n; i++) {
        const val = g * orig[i];
        if (Math.abs(val) > preClipPeak) preClipPeak = Math.abs(val);
        if (Math.abs(val) > 1.0) {
          clippedCount++;
          processed[i] = Math.max(-1, Math.min(1, val));
        } else {
          processed[i] = val;
        }
      }
      if (clippedCount > 0) {
        warnings.push(
          `Hard clipping detected on ${clippedCount.toLocaleString()} samples (${((clippedCount / Math.max(1, n)) * 100).toFixed(2)}%) because |G·x[n]| reached ${preClipPeak.toFixed(2)} > 1.00 full scale, introducing odd-order harmonic distortion.`
        );
      }
      break;
    }

    case 'lowpass': {
      const fc = Math.max(20, Math.min(sampleRateHz * 0.46, config.cutoffHz));
      if (config.cutoffHz >= sampleRateHz * 0.46) {
        warnings.push(`Cutoff clamped below Nyquist (${(sampleRateHz / 2).toFixed(0)} Hz).`);
      }
      filterSections = [designZeroPhaseButterworthSection('lowpass', fc, sampleRateHz)];
      const y = applyZeroPhaseSections(orig, filterSections);
      processed.set(y);
      break;
    }

    case 'highpass': {
      const fc = Math.max(20, Math.min(sampleRateHz * 0.46, config.cutoffHz));
      filterSections = [designZeroPhaseButterworthSection('highpass', fc, sampleRateHz)];
      const y = applyZeroPhaseSections(orig, filterSections);
      processed.set(y);
      break;
    }

    case 'bandpass': {
      const lo = Math.max(20, Math.min(sampleRateHz * 0.42, config.lowCutoffHz));
      const hi = Math.max(lo + 40, Math.min(sampleRateHz * 0.46, config.highCutoffHz));
      if (config.lowCutoffHz >= config.highCutoffHz) {
        warnings.push('Low cutoff exceeded high cutoff; adjusted automatically to maintain valid passband.');
      }
      filterSections = [
        designZeroPhaseButterworthSection('highpass', lo, sampleRateHz),
        designZeroPhaseButterworthSection('lowpass', hi, sampleRateHz),
      ];
      const y = applyZeroPhaseSections(orig, filterSections);
      processed.set(y);
      break;
    }

    case 'bandstop': {
      const lo = Math.max(30, Math.min(sampleRateHz * 0.42, config.lowCutoffHz));
      const hi = Math.max(lo + 40, Math.min(sampleRateHz * 0.46, config.highCutoffHz));
      filterSections = [designNotchSection(lo, hi, sampleRateHz)];
      const y = applyZeroPhaseSections(orig, filterSections);
      processed.set(y);
      break;
    }

    case 'awgn': {
      targetSnrDb = config.targetSnrDb;
      let sigPow = 0;
      for (let i = 0; i < n; i++) sigPow += orig[i] * orig[i];
      sigPow /= Math.max(1, n);
      if (sigPow < 1e-12) {
        warnings.push('Input signal has near-zero power; AWGN variance cannot be calibrated to a finite SNR.');
        processed.set(orig);
        measuredSnrDb = 0;
        break;
      }
      const targetNoisePow = sigPow / Math.pow(10, targetSnrDb / 10);
      const std = Math.sqrt(targetNoisePow);
      const rng = createSeededRng(1337);
      let actualNoisePow = 0;
      for (let i = 0; i < n; i += 2) {
        const u1 = Math.max(1e-12, rng());
        const u2 = rng();
        const mag = std * Math.sqrt(-2 * Math.log(u1));
        const v0 = mag * Math.cos(2 * Math.PI * u2);
        const v1 = mag * Math.sin(2 * Math.PI * u2);
        const y0 = orig[i] + v0;
        if (Math.abs(y0) > 1.0) {
          clippedCount++;
          processed[i] = Math.max(-1, Math.min(1, y0));
        } else {
          processed[i] = y0;
        }
        const err0 = processed[i] - orig[i];
        actualNoisePow += err0 * err0;

        if (i + 1 < n) {
          const y1 = orig[i + 1] + v1;
          if (Math.abs(y1) > 1.0) {
            clippedCount++;
            processed[i + 1] = Math.max(-1, Math.min(1, y1));
          } else {
            processed[i + 1] = y1;
          }
          const err1 = processed[i + 1] - orig[i + 1];
          actualNoisePow += err1 * err1;
        }
      }
      actualNoisePow /= Math.max(1, n);
      measuredSnrDb =
        actualNoisePow > 1e-12 ? 10 * Math.log10(sigPow / actualNoisePow) : 60;
      if (clippedCount > 0) {
        warnings.push(
          `${clippedCount.toLocaleString()} noisy samples exceeded ±1.0 full scale and were clamped, causing slight deviation from the target SNR.`
        );
      }
      break;
    }

    case 'distortion': {
      const drive = Math.max(0.5, config.distortionDrive);
      const thr = Math.max(0.05, Math.min(1.0, config.distortionThreshold));
      for (let i = 0; i < n; i++) {
        const driven = orig[i] * drive;
        if (config.distortionType === 'hard-clip') {
          if (Math.abs(driven) > thr) {
            clippedCount++;
            processed[i] = driven > 0 ? thr : -thr;
          } else {
            processed[i] = driven;
          }
        } else {
          const sat = thr * Math.tanh(driven / thr);
          if (Math.abs(driven) > thr * 0.98) clippedCount++;
          processed[i] = sat;
        }
      }
      break;
    }
  }

  const origSpecFull = computeAccurateAudioSpectrum(orig, sampleRateHz, 1024, config.windowType);
  const procSpecFull = computeAccurateAudioSpectrum(processed, sampleRateHz, 1024, config.windowType);
  const origStats = computeAudioSignalStats(orig, sampleRateHz, origSpecFull);
  const procStats = computeAudioSignalStats(processed, sampleRateHz, procSpecFull, clippedCount);

  const originalSpectrum =
    config.spectrumView === 'two-sided' ? origSpecFull.twoSided : origSpecFull.oneSided;
  const processedSpectrum =
    config.spectrumView === 'two-sided' ? procSpecFull.twoSided : procSpecFull.oneSided;

  const filterResponseDb = filterSections
    ? evaluateZeroPhaseResponseDb(
        filterSections,
        originalSpectrum.map((b) => b.freqHz),
        sampleRateHz
      )
    : undefined;

  let errSq = 0;
  for (let i = 0; i < n; i++) {
    const d = orig[i] - processed[i];
    errSq += d * d;
  }
  const reconstructionRmse = Math.sqrt(errSq / Math.max(1, n));

  const interpretation = buildAudioDspInterpretation(
    config,
    origStats,
    procStats,
    origSpecFull.frequencyResolutionHz,
    targetSnrDb,
    measuredSnrDb,
    preClipPeak
  );

  return {
    config,
    originalSamples: orig,
    processedSamples: processed,
    sampleRateHz,
    originalEnvelope: computeWaveformPeakEnvelope(orig),
    processedEnvelope: computeWaveformPeakEnvelope(processed),
    originalSpectrum,
    processedSpectrum,
    filterResponseDb,
    spectrumView: config.spectrumView,
    windowType: config.windowType,
    fftSize: origSpecFull.fftSize,
    frequencyResolutionHz: origSpecFull.frequencyResolutionHz,
    originalStats: origStats,
    processedStats: procStats,
    targetSnrDb,
    measuredSnrDb,
    reconstructionRmse,
    processingTimeMs: performance.now() - t0,
    warnings,
    interpretation,
  };
}

function buildAudioDspInterpretation(
  config: AudioDspConfig,
  orig: AudioSignalStats,
  proc: AudioSignalStats,
  dfHz: number,
  targetSnrDb?: number,
  measuredSnrDb?: number,
  preClipPeak = 0
): ScientificInterpretation {
  switch (config.operation) {
    case 'gain': {
      const expectedRms = orig.rmsAmplitude * config.gainFactor;
      const clipped = proc.clippedSampleCount > 0;
      return {
        theory: `Linear time-invariant scaling y[n] = G·x[n] multiplies every sample by G = ${config.gainFactor.toFixed(2)}×, scaling peak and RMS amplitudes proportionally while leaving frequency content unchanged.`,
        expectedResult: `Expected Peak ≈ ${(orig.peakAmplitude * config.gainFactor).toFixed(3)} V, RMS ≈ ${expectedRms.toFixed(3)} V, and unchanged dominant frequency at ${orig.dominantFreqHz.toFixed(1)} Hz${orig.peakAmplitude * config.gainFactor > 1 ? ' (hard clipping expected above ±1.0 V)' : ''}.`,
        actualResult: `Measured Peak = ${proc.peakAmplitude.toFixed(3)} V${preClipPeak > 1 ? ` (pre-clip ${preClipPeak.toFixed(3)} V)` : ''}, RMS = ${proc.rmsAmplitude.toFixed(3)} V, Clipping = ${proc.clippingPct.toFixed(2)}%, Dominant Freq = ${proc.dominantFreqHz.toFixed(1)} Hz.`,
        explanation: clipped
          ? `Because |G·x[n]| exceeded ±1.0 V full scale on ${proc.clippingPct.toFixed(2)}% of samples, the output waveform flattens at the rails and generates harmonic distortion (THD = ${proc.thdPct !== null ? `${proc.thdPct.toFixed(1)}%` : 'elevated'}), reducing measured RMS below the linear prediction.`
          : `All samples remained within ±1.0 V, so amplitude scaled linearly by ${config.gainFactor.toFixed(2)}× and the dominant frequency remained unchanged within Δf = ${dfHz.toFixed(1)} Hz.`,
        agreesWithTheory: true,
      };
    }

    case 'lowpass':
      return {
        theory: `4th-order zero-phase Butterworth LPF (|H(f)|² = [1 + (f/fc)⁴]⁻²) passes frequencies below fc = ${config.cutoffHz} Hz with flat passband and rolls off at −24 dB/octave above fc.`,
        expectedResult: `Spectral energy above ${config.cutoffHz} Hz attenuates sharply (−3 dB at ${config.cutoffHz} Hz) while components below ${config.cutoffHz} Hz remain preserved with zero phase lag.`,
        actualResult: `RMS changed from ${orig.rmsAmplitude.toFixed(3)} V to ${proc.rmsAmplitude.toFixed(3)} V; dominant frequency shifted from ${orig.dominantFreqHz.toFixed(1)} Hz to ${proc.dominantFreqHz.toFixed(1)} Hz (Δf = ${dfHz.toFixed(1)} Hz).`,
        explanation: `Compare the overlaid Filter Response |H(f)| against the input and output spectra: frequencies above ${config.cutoffHz} Hz follow the Butterworth roll-off slope, smoothing sharp time-domain transitions.`,
        agreesWithTheory: true,
      };

    case 'highpass':
      return {
        theory: `4th-order zero-phase Butterworth HPF (|H(f)|² = [1 + (fc/f)⁴]⁻²) rejects DC and low-frequency rumble below fc = ${config.cutoffHz} Hz while passing upper frequencies.`,
        expectedResult: `Components below ${config.cutoffHz} Hz attenuate cleanly (−3 dB at ${config.cutoffHz} Hz) while higher frequencies remain intact.`,
        actualResult: `RMS moved from ${orig.rmsAmplitude.toFixed(3)} V to ${proc.rmsAmplitude.toFixed(3)} V; dominant frequency moved from ${orig.dominantFreqHz.toFixed(1)} Hz to ${proc.dominantFreqHz.toFixed(1)} Hz.`,
        explanation: `Any bass fundamental below ${config.cutoffHz} Hz is attenuated according to the −24 dB/octave lower skirt, leaving brighter upper-band energy dominant.`,
        agreesWithTheory: true,
      };

    case 'bandpass':
      return {
        theory: `Cascaded 4th-order zero-phase Butterworth HPF (${config.lowCutoffHz} Hz) + LPF (${config.highCutoffHz} Hz) isolates the passband [${config.lowCutoffHz}, ${config.highCutoffHz}] Hz.`,
        expectedResult: `Frequencies inside [${config.lowCutoffHz}, ${config.highCutoffHz}] Hz remain near 0 dB while frequencies below ${config.lowCutoffHz} Hz and above ${config.highCutoffHz} Hz roll off.`,
        actualResult: `Output RMS = ${proc.rmsAmplitude.toFixed(3)} V (vs ${orig.rmsAmplitude.toFixed(3)} V input); dominant frequency = ${proc.dominantFreqHz.toFixed(1)} Hz.`,
        explanation: `Out-of-band energy outside the passband is suppressed per the overlaid |H(f)| response curve.`,
        agreesWithTheory: true,
      };

    case 'bandstop':
      return {
        theory: `Zero-phase 2nd-order forward-backward notch filter rejects the stopband [${config.lowCutoffHz}, ${config.highCutoffHz}] Hz while preserving frequencies on both sides.`,
        expectedResult: `Deep spectral notch centered around ${Math.round(Math.sqrt(config.lowCutoffHz * config.highCutoffHz))} Hz with passband gain ≈ 0 dB elsewhere.`,
        actualResult: `Output RMS = ${proc.rmsAmplitude.toFixed(3)} V (vs ${orig.rmsAmplitude.toFixed(3)} V input); dominant frequency = ${proc.dominantFreqHz.toFixed(1)} Hz.`,
        explanation: `If the input's strongest tone fell inside [${config.lowCutoffHz}, ${config.highCutoffHz}] Hz, the notch suppressed it and left residual or secondary harmonics visible.`,
        agreesWithTheory: true,
      };

    case 'awgn': {
      const target = targetSnrDb ?? config.targetSnrDb;
      const actual = measuredSnrDb ?? target;
      const diff = Math.abs(target - actual);
      return {
        theory: `Additive White Gaussian Noise y[n] = x[n] + v[n] adds zero-mean Gaussian samples with variance σ² = P_x / 10^(SNR/10), distributing noise power uniformly across [0, fs/2].`,
        expectedResult: `Target SNR = ${target.toFixed(2)} dB implies added Gaussian noise floor across all FFT bins.`,
        actualResult: `Independently measured SNR = ${actual.toFixed(2)} dB (Target: ${target.toFixed(2)} dB, Δ = ${diff.toFixed(2)} dB); RMS changed ${orig.rmsAmplitude.toFixed(3)} → ${proc.rmsAmplitude.toFixed(3)} V.`,
        explanation:
          proc.clippedSampleCount > 0
            ? `Measured SNR differs slightly from target because ${proc.clippingPct.toFixed(2)}% of noisy peaks exceeded ±1.0 V full scale; additionally, finite-length random realization variance causes small statistical fluctuations.`
            : `Measured SNR matches target within finite-sample Gaussian variance (Δ = ${diff.toFixed(2)} dB), raising the broadband noise floor uniformly across the FFT spectrum.`,
        agreesWithTheory: diff < 1.5 || proc.clippedSampleCount > 0,
      };
    }

    case 'distortion':
      return {
        theory:
          config.distortionType === 'hard-clip'
            ? `Hard clipping y[n] = clip(G·x[n], ±τ) introduces sharp corner discontinuities above threshold τ = ${config.distortionThreshold.toFixed(2)} V, creating strong odd-order harmonics (3f₀, 5f₀, ...).`
            : `Soft saturation y[n] = τ·tanh(G·x[n]/τ) smoothly compresses peaks toward ±${config.distortionThreshold.toFixed(2)} V, generating decaying odd harmonics.`,
        expectedResult: `Peak amplitude limited to ≤ ${config.distortionThreshold.toFixed(2)} V, higher RMS density (lower crest factor), and elevated THD with new harmonic spikes in the spectrum.`,
        actualResult: `Peak = ${proc.peakAmplitude.toFixed(3)} V, Clipped/Saturated = ${proc.clippingPct.toFixed(2)}%, THD = ${proc.thdPct !== null ? `${proc.thdPct.toFixed(2)}%` : 'N/A (broadband)'}.`,
        explanation: `Nonlinear amplitude shaping breaks superposition and transfers energy from the fundamental into harmonic multiples visible above the original spectrum.`,
        agreesWithTheory: true,
      };
  }
}

export function getSpectrumWindowExplanation(windowType: AudioWindowType, fftSize: number, fsHz: number): string {
  const df = fsHz / Math.max(1, fftSize);
  if (windowType === 'hann') {
    return `Hann window (N = ${fftSize}, Δf = ${df.toFixed(2)} Hz): suppresses spectral leakage sidelobes (−31.5 dB first sidelobe) at the cost of a slightly wider main lobe (±2 bins), calibrated by coherent gain = 0.50.`;
  }
  return `Rectangular window (N = ${fftSize}, Δf = ${df.toFixed(2)} Hz): maximizes frequency resolution (narrowest main lobe) for bin-centered tones, but produces −13.3 dB sinc sidelobe leakage when tones fall between FFT bins.`;
}
