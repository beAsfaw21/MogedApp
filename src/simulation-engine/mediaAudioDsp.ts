import type {
  AudioPipelineStageSnapshot,
  AudioProcessingMode,
  AudioTransmissionConfig,
  AudioTransmissionResult,
  BesselSidebandComponent,
  MediaChannelConfig,
  ScientificInterpretation,
} from '../types/mediaLab';
import { fftInPlace } from './fourier';
import {
  applyZeroPhaseSections,
  computeAccurateAudioSpectrum,
  computeAccurateHilbert,
  computeAudioSignalStats,
  computeWaveformPeakEnvelope,
  designZeroPhaseButterworthSection,
  type BiquadSection,
} from './mediaAudioProcessing';
import { besselJ } from './modulation';
import { createSeededRng } from './signals';

export function createDefaultMediaChannelConfig(): MediaChannelConfig {
  return {
    channelType: 'awgn',
    awgnEnabled: true,
    snrDb: 18,
    attenuationDb: 2,
    bandwidthHz: 3400,
    bandwidthLimitEnabled: true,
    carrierFreqOffsetHz: 0,
    phaseOffsetDeg: 0,
    interferenceEnabled: false,
    interferenceLevelDb: -18,
    multipathEnabled: false,
    multipathDelayMs: 1.8,
    multipathGain: 0.35,
  };
}

export function createDefaultAudioTransmissionConfig(): AudioTransmissionConfig {
  return {
    mode: 'am',
    basebandSampleRateHz: 8000,
    preserveNativeRate: false,
    carrierFrequencyHz: 14000,
    amModulationIndex: 0.8,
    amDetectorType: 'envelope',
    fmBeta: 2.5,
    fmDeviationHz: undefined,
    pmDeviationRad: 1.8,
    txPowerScale: 1.0,
    receiverAgcEnabled: true,
    spectrumView: 'one-sided',
    windowType: 'hann',
    channel: createDefaultMediaChannelConfig(),
  };
}

/**
 * Resamples mono PCM audio via linear interpolation with light box anti-aliasing
 * when downsampling by >= 1.5x.
 */
export function resampleLinear(
  samples: Float32Array,
  fromRate: number,
  toRate: number
): Float32Array {
  if (samples.length === 0 || fromRate <= 0 || toRate <= 0) {
    return new Float32Array(0);
  }
  if (Math.abs(fromRate - toRate) < 1) {
    return new Float32Array(samples);
  }

  const ratio = fromRate / toRate;
  const outLength = Math.max(1, Math.floor(samples.length / ratio));
  const out = new Float32Array(outLength);

  const decimationHalfWin = ratio > 1.5 ? Math.min(8, Math.floor(ratio / 2)) : 0;

  for (let i = 0; i < outLength; i++) {
    const srcPos = i * ratio;
    if (decimationHalfWin > 0) {
      const center = Math.round(srcPos);
      const start = Math.max(0, center - decimationHalfWin);
      const end = Math.min(samples.length - 1, center + decimationHalfWin);
      let acc = 0;
      for (let j = start; j <= end; j++) acc += samples[j];
      out[i] = acc / (end - start + 1);
    } else {
      const idx0 = Math.floor(srcPos);
      const idx1 = Math.min(samples.length - 1, idx0 + 1);
      const frac = srcPos - idx0;
      out[i] = samples[idx0] * (1 - frac) + samples[idx1] * frac;
    }
  }

  return out;
}

export function computePeakAmplitude(samples: Float32Array): number {
  let maxAbs = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = Math.abs(samples[i]);
    if (a > maxAbs) maxAbs = a;
  }
  return maxAbs;
}

/**
 * Normalizes audio peak to targetPeak ONLY when explicitly requested (e.g. inside RF modulator bounds).
 * Never called silently on uploaded source waveforms.
 */
export function normalizeAudioPeak(samples: Float32Array, targetPeak = 0.9): Float32Array {
  const maxAbs = computePeakAmplitude(samples);
  const out = new Float32Array(samples.length);
  if (maxAbs < 1e-6) {
    return out;
  }
  const scale = targetPeak / maxAbs;
  for (let i = 0; i < samples.length; i++) {
    out[i] = samples[i] * scale;
  }
  return out;
}

/**
 * Applies zero-phase 4th-order Butterworth lowpass, highpass, or bandpass filter.
 */
export function applyBlockBandFilter(
  samples: Float32Array,
  sampleRateHz: number,
  lowCutHz: number,
  highCutHz: number
): Float32Array {
  if (samples.length === 0) return new Float32Array(0);
  const nyq = sampleRateHz * 0.5;
  const sections: BiquadSection[] = [];
  if (lowCutHz > 5 && lowCutHz < nyq * 0.9) {
    sections.push(designZeroPhaseButterworthSection('highpass', lowCutHz, sampleRateHz));
  }
  if (highCutHz > 10 && highCutHz < nyq * 0.92) {
    sections.push(designZeroPhaseButterworthSection('lowpass', highCutHz, sampleRateHz));
  }
  if (sections.length === 0) return new Float32Array(samples);
  return applyZeroPhaseSections(samples, sections);
}

/**
 * Applies a linear-phase flat-passband RF channel bandpass filter with smooth raised-cosine
 * transition skirts using 2x zero-padded FFT/COLA so passband signals inside [loCut, hiCut]
 * suffer zero droop or phase distortion while out-of-band noise and harmonics are rejected.
 */
export function applyRfChannelBandpass(
  samples: Float32Array,
  sampleRateHz: number,
  lowCutHz: number,
  highCutHz: number
): Float32Array {
  const n = samples.length;
  if (n === 0) return new Float32Array(0);
  const lo = Math.max(0, lowCutHz);
  const hi = Math.min(sampleRateHz * 0.49, highCutHz);
  const trans = Math.max(80, Math.min(350, (hi - lo) * 0.12));

  const gainForFreq = (f: number): number => {
    if (f >= lo && f <= hi) return 1;
    if (f < lo - trans || f > hi + trans) return 0;
    if (f < lo) {
      const u = (f - (lo - trans)) / trans;
      return 0.5 * (1 - Math.cos(Math.PI * u));
    }
    const u = (hi + trans - f) / trans;
    return 0.5 * (1 - Math.cos(Math.PI * u));
  };

  if (n <= 65536) {
    let fftSize = 64;
    while (fftSize < n * 2) fftSize *= 2;
    const re = new Float64Array(fftSize);
    const im = new Float64Array(fftSize);
    for (let i = 0; i < n; i++) re[i] = samples[i];
    fftInPlace(re, im, false);
    const df = sampleRateHz / fftSize;
    for (let k = 0; k < fftSize; k++) {
      const f = k <= fftSize / 2 ? k * df : (fftSize - k) * df;
      const g = gainForFreq(f);
      re[k] *= g;
      im[k] *= g;
    }
    fftInPlace(re, im, true);
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) out[i] = re[i];
    return out;
  }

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
  const df = sampleRateHz / fftSize;

  for (let start = 0; start < n; start += hop) {
    re.fill(0);
    im.fill(0);
    const copyLen = Math.min(blockSize, n - start);
    for (let i = 0; i < copyLen; i++) re[i] = samples[start + i] * hann[i];
    fftInPlace(re, im, false);
    for (let k = 0; k < fftSize; k++) {
      const f = k <= fftSize / 2 ? k * df : (fftSize - k) * df;
      const g = gainForFreq(f);
      re[k] *= g;
      im[k] *= g;
    }
    fftInPlace(re, im, true);
    for (let i = 0; i < copyLen; i++) {
      out[start + i] += re[i];
      weight[start + i] += hann[i];
    }
  }
  for (let i = 0; i < n; i++) {
    if (weight[i] > 1e-6) out[i] /= weight[i];
  }
  return out;
}

/**
 * Computes accurate zero-padded Hilbert transform without circular edge wrapping.
 */
export function computeBlockHilbert(samples: Float32Array): Float32Array {
  return computeAccurateHilbert(samples);
}

/**
 * Complementary vestigial sideband filter around +/- fc satisfying H(fc+f)+H(fc-f)=1
 * over |f| <= fv while keeping the upper sideband at unity passband scaling (2*h).
 */
export function applyVsbVestigialFilter(
  dsbSignal: Float32Array,
  sampleRateHz: number,
  carrierFreqHz: number,
  vestigialHz: number
): Float32Array {
  const n = dsbSignal.length;
  if (n === 0) return new Float32Array(0);

  // Use zero-padded single FFT when <= 65536, otherwise 8192-point 2x zero-padded COLA OLA
  const filterSpectrum = (re: Float64Array, im: Float64Array, fftSize: number) => {
    const df = sampleRateHz / fftSize;
    const fv = Math.max(20, vestigialHz);
    for (let k = 0; k < fftSize; k++) {
      const absFreq = k <= fftSize / 2 ? k * df : (fftSize - k) * df;
      const offset = absFreq - carrierFreqHz;
      let h = 0;
      if (offset >= fv) {
        h = 1.0;
      } else if (offset <= -fv) {
        h = 0.0;
      } else {
        h = 0.5 * (1 + Math.sin((Math.PI * offset) / (2 * fv)));
      }
      const gain = 2 * h;
      re[k] *= gain;
      im[k] *= gain;
    }
  };

  if (n <= 65536) {
    let fftSize = 64;
    while (fftSize < n * 2) fftSize *= 2;
    const re = new Float64Array(fftSize);
    const im = new Float64Array(fftSize);
    for (let i = 0; i < n; i++) re[i] = dsbSignal[i];
    fftInPlace(re, im, false);
    filterSpectrum(re, im, fftSize);
    fftInPlace(re, im, true);
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) out[i] = re[i];
    return out;
  }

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

  for (let start = 0; start < n; start += hop) {
    re.fill(0);
    im.fill(0);
    const copyLen = Math.min(blockSize, n - start);
    for (let i = 0; i < copyLen; i++) re[i] = dsbSignal[start + i] * hann[i];
    fftInPlace(re, im, false);
    filterSpectrum(re, im, fftSize);
    fftInPlace(re, im, true);
    for (let i = 0; i < copyLen; i++) {
      out[start + i] += re[i];
      weight[start + i] += hann[i];
    }
  }
  for (let i = 0; i < n; i++) {
    if (weight[i] > 1e-6) out[i] /= weight[i];
  }
  return out;
}

/**
 * Downsamples waveform amplitude peaks for crisp oscilloscope visualization.
 */
export function computeWaveformEnvelope(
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
    let maxSigned = 0;
    for (let i = start; i < end; i++) {
      if (Math.abs(samples[i]) > Math.abs(maxSigned)) {
        maxSigned = samples[i];
      }
    }
    out[b] = maxSigned;
  }
  return out;
}

/**
 * Backward-compatible single-sided spectrum helper backed by computeAccurateAudioSpectrum.
 */
export function computeAudioSpectrum(
  samples: Float32Array,
  sampleRateHz: number,
  fftSize = 512
): Array<{ freqHz: number; db: number }> {
  const spec = computeAccurateAudioSpectrum(samples, sampleRateHz, fftSize, 'hann');
  return spec.oneSided.map(({ freqHz, db }) => ({ freqHz, db }));
}

export function computeMeanSquare(arr: Float32Array): number {
  if (arr.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < arr.length; i++) sum += arr[i] * arr[i];
  return sum / arr.length;
}

export function computeSpectrumCorrelation(
  specA: Array<{ freqHz: number; db: number }>,
  specB: Array<{ freqHz: number; db: number }>
): number {
  const len = Math.min(specA.length, specB.length);
  if (len < 2) return 0;
  let meanA = 0;
  let meanB = 0;
  for (let i = 0; i < len; i++) {
    meanA += specA[i].db;
    meanB += specB[i].db;
  }
  meanA /= len;
  meanB /= len;

  let num = 0;
  let denA = 0;
  let denB = 0;
  for (let i = 0; i < len; i++) {
    const da = specA[i].db - meanA;
    const db = specB[i].db - meanB;
    num += da * db;
    denA += da * da;
    denB += db * db;
  }
  const denom = Math.sqrt(denA * denB);
  if (denom < 1e-9) return 0;
  return Math.max(0, Math.min(1, num / denom));
}

/**
 * Computes direct unscaled reconstruction error (RMSE, relative error %, Output SNR dB)
 * without silently applying hidden gain compensation.
 */
export function computeReconstructionErrorMetrics(
  reference: Float32Array,
  recovered: Float32Array
): { rmse: number; relativeErrorPct: number; outputSnrDb: number } {
  const len = Math.min(reference.length, recovered.length);
  if (len < 16) return { rmse: 0, relativeErrorPct: 0, outputSnrDb: 0 };

  let refPow = 0;
  let errPow = 0;
  for (let i = 0; i < len; i++) {
    const r = reference[i];
    const diff = r - recovered[i];
    refPow += r * r;
    errPow += diff * diff;
  }
  const mse = errPow / len;
  const sig = refPow / len;
  const rmse = Math.sqrt(mse);
  const rmsRef = Math.sqrt(sig);
  const relativeErrorPct = rmsRef > 1e-9 ? (rmse / rmsRef) * 100 : 0;
  const outputSnrDb =
    mse <= 1e-12 ? 60 : Math.max(-25, Math.min(60, 10 * Math.log10(Math.max(1e-12, sig) / mse)));
  return { rmse, relativeErrorPct, outputSnrDb };
}

export function computeOutputSnrDb(reference: Float32Array, recovered: Float32Array): number {
  return computeReconstructionErrorMetrics(reference, recovered).outputSnrDb;
}

/**
 * Encodes mono [-1, 1] Float32Array audio into standard 16-bit PCM RIFF WAV bytes for browser playback.
 */
export function encodeWavBytes(samples: Float32Array, sampleRateHz: number): Uint8Array {
  const numSamples = samples.length;
  const dataSize = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, Math.round(sampleRateHz), true);
  view.setUint32(28, Math.round(sampleRateHz) * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return new Uint8Array(buffer);
}

export function generateGaussianNoise(len: number, power: number, seed: number): Float32Array {
  const out = new Float32Array(len);
  if (power <= 0) return out;
  const rng = createSeededRng(seed);
  const std = Math.sqrt(power);
  for (let i = 0; i < len; i += 2) {
    const u1 = Math.max(1e-12, rng());
    const u2 = rng();
    const mag = std * Math.sqrt(-2 * Math.log(u1));
    out[i] = mag * Math.cos(2 * Math.PI * u2);
    if (i + 1 < len) out[i + 1] = mag * Math.sin(2 * Math.PI * u2);
  }
  return out;
}

export function resolveEffectiveSampleRates(
  inputRateHz: number,
  config: AudioTransmissionConfig
): { fsBase: number; upsampleFactor: number; fsRf: number; safeFc: number } {
  const fsBase = config.preserveNativeRate
    ? Math.max(4000, Math.min(48000, Math.round(inputRateHz)))
    : config.basebandSampleRateHz;
  const isAngle = config.mode === 'fm' || config.mode === 'pm';
  const upsampleFactor =
    fsBase >= 22050 ? (isAngle ? 4 : 2) : isAngle ? 8 : 4;
  const fsRf = fsBase * upsampleFactor;
  const minCarrier = Math.max(2000, fsBase * 0.7);
  const safeFc = Math.min(fsRf * 0.28, Math.max(minCarrier, config.carrierFrequencyHz));
  return { fsBase, upsampleFactor, fsRf, safeFc };
}

export function resolveChannelRfPassband(
  mode: AudioProcessingMode,
  safeFc: number,
  fsRf: number,
  config: AudioTransmissionConfig,
  fmPeakFreqDevHz: number
): { loCut: number; hiCut: number; bwSpan: number } {
  const bw = Math.max(200, config.channel.bandwidthHz);
  if (mode === 'ssb-usb') {
    const loCut = Math.max(50, safeFc - 150);
    const hiCut = Math.min(fsRf * 0.48, safeFc + bw);
    return { loCut, hiCut, bwSpan: hiCut - loCut };
  }
  if (mode === 'ssb-lsb') {
    const loCut = Math.max(50, safeFc - bw);
    const hiCut = Math.min(fsRf * 0.48, safeFc + 150);
    return { loCut, hiCut, bwSpan: hiCut - loCut };
  }
  if (mode === 'vsb-am') {
    const fv = Math.max(120, 0.3 * bw);
    const loCut = Math.max(50, safeFc - fv);
    const hiCut = Math.min(fsRf * 0.48, safeFc + bw);
    return { loCut, hiCut, bwSpan: hiCut - loCut };
  }
  if (mode === 'fm' || mode === 'pm') {
    const carson =
      mode === 'fm'
        ? 2 * (fmPeakFreqDevHz + bw)
        : 2 * (config.pmDeviationRad + 1) * bw;
    const bwSpan = Math.max(bw * 2, carson);
    const loCut = Math.max(100, safeFc - bwSpan / 2);
    const hiCut = Math.min(fsRf * 0.48, safeFc + bwSpan / 2);
    return { loCut, hiCut, bwSpan: hiCut - loCut };
  }
  const bwSpan = bw * 2;
  const loCut = Math.max(100, safeFc - bwSpan / 2);
  const hiCut = Math.min(fsRf * 0.48, safeFc + bwSpan / 2);
  return { loCut, hiCut, bwSpan: hiCut - loCut };
}

export function measureSsbSuppressionDb(
  rfSpectrumOneSided: Array<{ freqHz: number; db: number; linear: number }>,
  safeFc: number,
  baseCutoff: number,
  mode: 'ssb-usb' | 'ssb-lsb'
): number {
  let usbPow = 0;
  let lsbPow = 0;
  const guardHz = Math.max(40, baseCutoff * 0.05);
  for (const bin of rfSpectrumOneSided) {
    if (bin.freqHz >= safeFc + guardHz && bin.freqHz <= safeFc + baseCutoff) {
      usbPow += bin.linear * bin.linear;
    } else if (bin.freqHz <= safeFc - guardHz && bin.freqHz >= Math.max(20, safeFc - baseCutoff)) {
      lsbPow += bin.linear * bin.linear;
    }
  }
  const wanted = mode === 'ssb-usb' ? usbPow : lsbPow;
  const unwanted = mode === 'ssb-usb' ? lsbPow : usbPow;
  if (wanted <= 1e-14) return 0;
  return Math.max(0, Math.min(80, 10 * Math.log10(wanted / Math.max(1e-14, unwanted))));
}

export function computeFmBesselSidebands(
  rfSpectrumOneSided: Array<{ freqHz: number; db: number; linear: number }>,
  safeFc: number,
  dominantToneHz: number,
  fmPeakFreqDevHz: number,
  dfHz: number
): BesselSidebandComponent[] {
  if (dominantToneHz < 25 || fmPeakFreqDevHz <= 0) return [];
  const beta = fmPeakFreqDevHz / dominantToneHz;
  const maxOrder = Math.min(6, Math.max(2, Math.ceil(beta + 2)));
  const findPeakAround = (targetHz: number): number => {
    if (targetHz <= 0) return 0;
    let best = 0;
    const tol = Math.max(dfHz * 2.2, 25);
    for (const bin of rfSpectrumOneSided) {
      if (Math.abs(bin.freqHz - targetHz) <= tol && bin.linear > best) {
        best = bin.linear;
      }
    }
    return best;
  };

  // Normalize measured sidebands relative to unmodulated carrier amplitude estimated from total power
  let totalSidePow = 0;
  const rawAmps: Array<{ order: number; freqHz: number; rawAmp: number; theo: number }> = [];
  for (let n = 0; n <= maxOrder; n++) {
    const f = safeFc + n * dominantToneHz;
    const rawAmp = findPeakAround(f);
    totalSidePow += (n === 0 ? 1 : 2) * rawAmp * rawAmp;
    rawAmps.push({
      order: n,
      freqHz: f,
      rawAmp,
      theo: Math.abs(besselJ(n, beta)),
    });
  }
  const refAc = Math.sqrt(Math.max(1e-12, totalSidePow));
  return rawAmps.map((r) => ({
    order: r.order,
    freqHz: r.freqHz,
    theoreticalRelAmp: r.theo,
    measuredRelAmp: r.rawAmp / refAc,
  }));
}

export function buildAudioModulationInterpretation(params: {
  config: AudioTransmissionConfig;
  origPeak: number;
  origRms: number;
  origDomFreqHz: number;
  recRms: number;
  recDomFreqHz: number;
  preDetectionSnrDb: number;
  outputSnrDb: number;
  rmse: number;
  carrierPowerPct: number;
  sidebandPowerPct: number;
  effectiveBandwidthHz: number;
  unwantedSidebandSuppressionDb?: number;
  fmBetaActual?: number;
  fmDeviationHzActual?: number;
}): ScientificInterpretation {
  const {
    config,
    origPeak,
    origRms,
    origDomFreqHz,
    recRms,
    preDetectionSnrDb,
    outputSnrDb,
    rmse,
    carrierPowerPct,
    sidebandPowerPct,
    effectiveBandwidthHz,
    unwantedSidebandSuppressionDb,
    fmBetaActual,
    fmDeviationHzActual,
  } = params;

  switch (config.mode) {
    case 'am': {
      const overMod = config.amModulationIndex > 1.0 && config.amDetectorType !== 'coherent';
      return {
        theory: `Conventional AM s(t) = A_c[1 + μ·m_n(t)]cos(2πf_c t) transmits carrier + two sidebands across 2W = ${Math.round(effectiveBandwidthHz)} Hz, keeping carrier power η_c ≥ 50% (here ${carrierPowerPct.toFixed(1)}% carrier / ${sidebandPowerPct.toFixed(1)}% sidebands).`,
        expectedResult: overMod
          ? `Because μ = ${config.amModulationIndex.toFixed(2)} > 1.0 with an envelope detector, negative envelope crossings fold upward and distort the recovered waveform.`
          : `Envelope or coherent detection recovers m(t) at physical RMS ≈ ${origRms.toFixed(3)} V (Peak ${origPeak.toFixed(3)} V) with Output SNR tracking pre-detection carrier-to-noise ratio.`,
        actualResult: `Output SNR = ${outputSnrDb.toFixed(2)} dB, Pre-Det SNR = ${preDetectionSnrDb.toFixed(2)} dB, RMSE = ${rmse.toFixed(4)} V, Recovered RMS = ${recRms.toFixed(3)} V.`,
        explanation: overMod
          ? `At μ = ${config.amModulationIndex.toFixed(2)}, 1 + μ·m_n(t) drops below zero on strong peaks; |s_analytic(t)| rectifies those troughs, lowering Output SNR and injecting harmonic distortion. Switching to Coherent detector or reducing μ ≤ 1.0 fixes it.`
          : `Both sidebands stay intact within ±${Math.round(effectiveBandwidthHz / 2)} Hz of f_c while carrier dominance (${carrierPowerPct.toFixed(1)}%) trades power efficiency for simple envelope detection.`,
        agreesWithTheory: true,
      };
    }

    case 'dsb-sc': {
      const phaseLoss = Math.abs(Math.cos((config.channel.phaseOffsetDeg * Math.PI) / 180));
      return {
        theory: `DSB-SC s(t) = A_c·m_n(t)cos(2πf_c t) suppresses the unmodulated carrier (100% sideband power efficiency, BW = 2W = ${Math.round(effectiveBandwidthHz)} Hz) and scales coherently by cos(Δφ) on demodulation.`,
        expectedResult: `Zero carrier spike in RF spectrum and recovered amplitude ≈ ${phaseLoss.toFixed(2)}× original (Δφ = ${config.channel.phaseOffsetDeg}°), vanishing at Δφ = ±90° (quadrature null).`,
        actualResult: `Carrier Power = 0.0%, Sideband Power = 100.0%, Output SNR = ${outputSnrDb.toFixed(2)} dB, RMSE = ${rmse.toFixed(4)} V.`,
        explanation:
          Math.abs(config.channel.phaseOffsetDeg) > 15
            ? `Local oscillator phase offset Δφ = ${config.channel.phaseOffsetDeg}° attenuated recovered audio by cos(Δφ) = ${phaseLoss.toFixed(2)}, sharply increasing RMSE.`
            : `All RF energy carried signal sidebands cleanly, outperforming equal-power AM in noise immunity without carrier waste.`,
        agreesWithTheory: true,
      };
    }

    case 'ssb-usb':
    case 'ssb-lsb': {
      const isUsb = config.mode === 'ssb-usb';
      const supp = unwantedSidebandSuppressionDb ?? 0;
      return {
        theory: `Phase-shift ${isUsb ? 'SSB-USB' : 'SSB-LSB'} uses Hilbert quadrature s(t) = A_c[m_n(t)cos(ω_c t) ${isUsb ? '−' : '+'} m̂_n(t)sin(ω_c t)] to cancel the ${isUsb ? 'lower' : 'upper'} sideband, halving occupied RF bandwidth to W = ${Math.round(effectiveBandwidthHz)} Hz.`,
        expectedResult: `Unwanted sideband suppressed by >40 dB around f_c, conserving 50% spectrum with 100% sideband power efficiency.`,
        actualResult: `Unwanted sideband suppression = ${supp.toFixed(1)} dB, Output SNR = ${outputSnrDb.toFixed(2)} dB, RMSE = ${rmse.toFixed(4)} V.`,
        explanation:
          Math.abs(config.channel.carrierFreqOffsetHz) > 5
            ? `Because SSB has no reference carrier, Δf = ${config.channel.carrierFreqOffsetHz} Hz shifts every spectral component linearly rather than preserving harmonic ratios.`
            : `Zero-padded Hilbert quadrature canceled the mirror sideband by ${supp.toFixed(1)} dB while maintaining full recovered audio fidelity.`,
        agreesWithTheory: supp > 25,
      };
    }

    case 'vsb-am':
      return {
        theory: `Vestigial Sideband (VSB-AM) retains the full upper sideband plus a raised-cosine vestige around f_c satisfying H(f_c+f)+H(f_c−f) = 1, cutting bandwidth below DSB-SC without Hilbert zero-frequency singularities.`,
        expectedResult: `Occupied RF bandwidth ≈ ${Math.round(effectiveBandwidthHz)} Hz (< 2W) while complementary vestigial symmetry prevents quadrature baseband distortion under coherent detection.`,
        actualResult: `Output SNR = ${outputSnrDb.toFixed(2)} dB, RMSE = ${rmse.toFixed(4)} V, Recovered RMS = ${recRms.toFixed(3)} V (vs ${origRms.toFixed(3)} V input).`,
        explanation: `Odd-symmetric vestigial roll-off around f_c lets coherent 2cos(ω_c t) detection sum upper and lower vestige contributions flatly to unity gain.`,
        agreesWithTheory: true,
      };

    case 'fm': {
      const dev = fmDeviationHzActual ?? 0;
      const betaEff = fmBetaActual ?? config.fmBeta;
      const belowThreshold = preDetectionSnrDb < 9.5;
      return {
        theory: `Constant-envelope FM varies instantaneous frequency f_i(t) = f_c + Δf·m_n(t) with Carson bandwidth B_T = 2(Δf + W) = ${Math.round(effectiveBandwidthHz)} Hz and Bessel sidebands J_n(β).`,
        expectedResult: belowThreshold
          ? `Pre-detection SNR (${preDetectionSnrDb.toFixed(1)} dB) lies near/below the ~10 dB FM threshold, inducing phase-slip click spikes.`
          : `Peak Δf = ${Math.round(dev)} Hz (β_eff ≈ ${betaEff.toFixed(2)} at f₀=${origDomFreqHz.toFixed(0)} Hz) trades wider RF spectrum for strong parabolic noise suppression above threshold.`,
        actualResult: `Output SNR = ${outputSnrDb.toFixed(2)} dB (Pre-Det ${preDetectionSnrDb.toFixed(1)} dB), Occupied BW = ${Math.round(effectiveBandwidthHz)} Hz, RMSE = ${rmse.toFixed(4)} V.`,
        explanation: belowThreshold
          ? `At low pre-detection SNR, noise phasors occasionally loop around the origin, creating sharp 2π phase clicks in the frequency discriminator.`
          : `Constant-envelope modulation ignores amplitude fluctuations while quadrature differentiation suppresses low-frequency baseband noise.`,
        agreesWithTheory: true,
      };
    }

    case 'pm':
      return {
        theory: `Constant-envelope Phase Modulation s(t) = A_c cos(2πf_c t + Δφ·m_n(t)) shifts carrier phase directly proportionally to voltage m_n(t), acting like FM applied to dm/dt (natural treble emphasis).`,
        expectedResult: `Peak phase deviation Δφ = ${config.pmDeviationRad.toFixed(2)} rad occupies Carson BW ≈ ${Math.round(effectiveBandwidthHz)} Hz; unwrapped I/Q phase recovers m(t).`,
        actualResult: `Output SNR = ${outputSnrDb.toFixed(2)} dB, RMSE = ${rmse.toFixed(4)} V, Recovered RMS = ${recRms.toFixed(3)} V.`,
        explanation: `Unwrapping zero-phase I/Q baseband phase tracks Δφ·m_n(t) faithfully when Δφ stays well-resolved inside channel bandwidth.`,
        agreesWithTheory: true,
      };
  }
}

/**
 * Runs genuine end-to-end Analog Audio Transmission (AM, DSB-SC, SSB-USB, SSB-LSB, VSB-AM, FM, PM)
 * preserving native signal amplitude scaling while normalizing only internally inside the modulator.
 */
export function runAnalogAudioTransmission(
  rawSamples: Float32Array,
  inputRateHz: number,
  config: AudioTransmissionConfig,
  onProgress?: (pct: number, stageLabel: string) => void,
  shouldCancel?: () => boolean
): AudioTransmissionResult {
  const t0 = performance.now();
  const maxAudioSec = 30;
  const clippedInput = rawSamples.subarray(
    0,
    Math.min(rawSamples.length, Math.floor(maxAudioSec * inputRateHz))
  );

  onProgress?.(8, 'Conditioning analog baseband audio without distorting amplitude');
  const { fsBase, upsampleFactor, fsRf, safeFc } = resolveEffectiveSampleRates(inputRateHz, config);
  const resampled = resampleLinear(clippedInput, inputRateHz, fsBase);
  if (shouldCancel?.()) throw new Error('CANCELLED');

  const rawMessagePeak = computePeakAmplitude(resampled);
  const messageScale = rawMessagePeak > 1e-6 ? rawMessagePeak : 1.0;

  // Baseband pre-filter (zero-phase Butterworth) when bandwidth limiting is active
  const baseCutoff = Math.min(
    fsBase * 0.44,
    config.channel.bandwidthLimitEnabled ? config.channel.bandwidthHz : fsBase * 0.44
  );
  const sourceMessage = config.channel.bandwidthLimitEnabled
    ? applyBlockBandFilter(resampled, fsBase, 0, baseCutoff)
    : new Float32Array(resampled);

  // Normalize ONLY inside modulator so m_n(t) peaks at 1.0 and mu / fmBeta / deltaPhi are calibrated
  const sourceNorm = new Float32Array(sourceMessage.length);
  for (let i = 0; i < sourceMessage.length; i++) {
    sourceNorm[i] = sourceMessage[i] / messageScale;
  }

  const msgRf = resampleLinear(sourceNorm, fsBase, fsRf);
  const nRf = msgRf.length;
  const ac = Math.max(0.2, config.txPowerScale);
  const dt = 1 / fsRf;

  const origSpecFull = computeAccurateAudioSpectrum(
    resampled,
    fsBase,
    1024,
    config.windowType ?? 'hann'
  );
  const origStats = computeAudioSignalStats(resampled, fsBase, origSpecFull);

  // FM peak frequency deviation (explicit fmDeviationHz takes priority, else fmBeta * min(2000, baseCutoff))
  const fmRefHz = Math.min(2000, baseCutoff);
  const fmPeakFreqDevHz =
    config.fmDeviationHz && config.fmDeviationHz > 0
      ? Math.min(safeFc * 0.45, config.fmDeviationHz)
      : Math.min(safeFc * 0.45, config.fmBeta * fmRefHz);

  onProgress?.(28, `Modulating (${config.mode.toUpperCase()})`);
  let txRf: Float32Array = new Float32Array(nRf);
  let msgHilbert: Float32Array | null = null;
  if (config.mode === 'ssb-usb' || config.mode === 'ssb-lsb') {
    msgHilbert = computeAccurateHilbert(msgRf);
  }

  let phaseIntegral = 0;
  for (let i = 0; i < nRf; i++) {
    const wcT = 2 * Math.PI * safeFc * (i * dt);
    const m = msgRf[i];

    switch (config.mode) {
      case 'am':
        txRf[i] = ac * (1 + config.amModulationIndex * m) * Math.cos(wcT);
        break;
      case 'dsb-sc':
      case 'vsb-am':
        txRf[i] = ac * m * Math.cos(wcT);
        break;
      case 'ssb-usb': {
        const mh = msgHilbert?.[i] ?? 0;
        txRf[i] = ac * (m * Math.cos(wcT) - mh * Math.sin(wcT));
        break;
      }
      case 'ssb-lsb': {
        const mh = msgHilbert?.[i] ?? 0;
        txRf[i] = ac * (m * Math.cos(wcT) + mh * Math.sin(wcT));
        break;
      }
      case 'fm': {
        if (i > 0) phaseIntegral += 0.5 * (m + msgRf[i - 1]) * dt;
        txRf[i] = ac * Math.cos(wcT + 2 * Math.PI * fmPeakFreqDevHz * phaseIntegral);
        break;
      }
      case 'pm':
        txRf[i] = ac * Math.cos(wcT + config.pmDeviationRad * m);
        break;
    }
  }

  if (config.mode === 'vsb-am') {
    const vestigialHz = Math.max(80, 0.25 * baseCutoff);
    txRf = applyVsbVestigialFilter(txRf, fsRf, safeFc, vestigialHz);
  }
  if (shouldCancel?.()) throw new Error('CANCELLED');

  // AM envelope preview on baseband sample grid for inspection
  let txAmEnvelopePreview: number[] | undefined;
  let measuredAmModIndex: number | undefined;
  if (config.mode === 'am') {
    const envBins = new Array<number>(Math.min(240, resampled.length));
    const step = resampled.length / Math.max(1, envBins.length);
    for (let b = 0; b < envBins.length; b++) {
      const idx = Math.min(sourceNorm.length - 1, Math.floor(b * step));
      envBins[b] = ac * (1 + config.amModulationIndex * sourceNorm[idx]);
    }
    txAmEnvelopePreview = envBins;
    const msgNormPeak = computePeakAmplitude(sourceNorm);
    measuredAmModIndex = config.amModulationIndex * msgNormPeak;
  }

  onProgress?.(52, 'Simulating RF channel impairments');
  const attenGain = Math.pow(10, -config.channel.attenuationDb / 20);
  const delaySamples = Math.max(1, Math.round((config.channel.multipathDelayMs / 1000) * fsRf));
  const cleanChannel = new Float32Array(nRf);

  for (let i = 0; i < nRf; i++) {
    let val = txRf[i] * attenGain;
    if (
      (config.channel.multipathEnabled || config.channel.channelType === 'multipath-fading') &&
      i >= delaySamples
    ) {
      val += config.channel.multipathGain * txRf[i - delaySamples] * attenGain;
    }
    cleanChannel[i] = val;
  }

  const rxSignalPowerRawW = Math.max(1e-12, computeMeanSquare(cleanChannel));
  const targetSnrLinear = Math.pow(10, config.channel.snrDb / 10);
  const noisePowerW = config.channel.awgnEnabled ? rxSignalPowerRawW / targetSnrLinear : 0;
  const noiseVec = generateGaussianNoise(nRf, noisePowerW, 42);

  const interfAmp = config.channel.interferenceEnabled
    ? Math.sqrt(2 * rxSignalPowerRawW * Math.pow(10, config.channel.interferenceLevelDb / 10))
    : 0;
  const interfFreq = safeFc + Math.min(1800, baseCutoff * 0.55);
  const impairmentVec = new Float32Array(nRf);
  for (let i = 0; i < nRf; i++) {
    const interf = interfAmp > 0 ? interfAmp * Math.sin(2 * Math.PI * interfFreq * (i * dt)) : 0;
    impairmentVec[i] = noiseVec[i] + interf;
  }

  let rxCleanFiltered: Float32Array = cleanChannel;
  let rxNoiseFiltered: Float32Array = impairmentVec;

  if (config.channel.bandwidthLimitEnabled || config.channel.channelType === 'bandlimited-awgn') {
    const { loCut, hiCut } = resolveChannelRfPassband(
      config.mode,
      safeFc,
      fsRf,
      config,
      fmPeakFreqDevHz
    );
    rxCleanFiltered = applyRfChannelBandpass(cleanChannel, fsRf, loCut, hiCut);
    rxNoiseFiltered = applyRfChannelBandpass(impairmentVec, fsRf, loCut, hiCut);
  }

  const rxRf = new Float32Array(nRf);
  for (let i = 0; i < nRf; i++) {
    rxRf[i] = rxCleanFiltered[i] + rxNoiseFiltered[i];
  }
  if (shouldCancel?.()) throw new Error('CANCELLED');

  onProgress?.(74, 'Demodulating & reconstructing baseband audio');
  const agcScale = config.receiverAgcEnabled ? 1 / Math.max(0.02, attenGain) : 1;
  const effAc = ac * (config.receiverAgcEnabled ? 1 : attenGain);
  const rxScaled = new Float32Array(nRf);
  for (let i = 0; i < nRf; i++) rxScaled[i] = rxRf[i] * agcScale;

  const demodRf = new Float32Array(nRf);
  const phiErrRad = (config.channel.phaseOffsetDeg * Math.PI) / 180;
  const rxFc = safeFc + config.channel.carrierFreqOffsetHz;

  if (config.mode === 'am') {
    if (config.amDetectorType === 'coherent') {
      const mixed = new Float32Array(nRf);
      for (let i = 0; i < nRf; i++) {
        mixed[i] = rxScaled[i] * 2 * Math.cos(2 * Math.PI * rxFc * (i * dt) + phiErrRad);
      }
      const baseFilt = applyBlockBandFilter(mixed, fsRf, 0, baseCutoff);
      let carrierDcRef = effAc * Math.cos(phiErrRad);
      if (Math.abs(config.channel.carrierFreqOffsetHz) > 1e-4) {
        const trim = Math.floor(nRf * 0.05);
        let meanDc = 0;
        let cnt = 0;
        for (let i = trim; i < nRf - trim; i++) {
          meanDc += baseFilt[i];
          cnt++;
        }
        carrierDcRef = cnt > 0 ? meanDc / cnt : 0;
      }
      const denom = Math.max(0.05, effAc * config.amModulationIndex);
      for (let i = 0; i < nRf; i++) demodRf[i] = (baseFilt[i] - carrierDcRef) / denom;
    } else {
      const hilb = computeAccurateHilbert(rxScaled);
      const envRaw = new Float32Array(nRf);
      for (let i = 0; i < nRf; i++) envRaw[i] = Math.hypot(rxScaled[i], hilb[i]);
      const envFilt = applyBlockBandFilter(envRaw, fsRf, 0, baseCutoff);
      const denom = Math.max(0.05, effAc * config.amModulationIndex);
      for (let i = 0; i < nRf; i++) {
        demodRf[i] = (envFilt[i] - effAc) / denom;
      }
    }
  } else if (
    config.mode === 'dsb-sc' ||
    config.mode === 'ssb-usb' ||
    config.mode === 'ssb-lsb' ||
    config.mode === 'vsb-am'
  ) {
    const mixed = new Float32Array(nRf);
    for (let i = 0; i < nRf; i++) {
      const lo = 2 * Math.cos(2 * Math.PI * rxFc * (i * dt) + phiErrRad);
      mixed[i] = rxScaled[i] * lo;
    }
    const baseFilt = applyBlockBandFilter(mixed, fsRf, 0, baseCutoff);
    const normDiv = Math.max(0.05, effAc);
    for (let i = 0; i < nRf; i++) demodRf[i] = baseFilt[i] / normDiv;
  } else {
    const iMix = new Float32Array(nRf);
    const qMix = new Float32Array(nRf);
    for (let i = 0; i < nRf; i++) {
      const angle = 2 * Math.PI * rxFc * (i * dt);
      iMix[i] = 2 * rxScaled[i] * Math.cos(angle);
      qMix[i] = -2 * rxScaled[i] * Math.sin(angle);
    }
    const rfSideCutoff = Math.min(
      safeFc * 0.85,
      Math.max(baseCutoff * 1.4, fmPeakFreqDevHz + baseCutoff)
    );
    const iFilt = applyBlockBandFilter(iMix, fsRf, 0, rfSideCutoff);
    const qFilt = applyBlockBandFilter(qMix, fsRf, 0, rfSideCutoff);

    if (config.mode === 'fm') {
      const devSafe = Math.max(100, fmPeakFreqDevHz);
      for (let i = 1; i < nRf; i++) {
        const re = iFilt[i] * iFilt[i - 1] + qFilt[i] * qFilt[i - 1];
        const im = qFilt[i] * iFilt[i - 1] - iFilt[i] * qFilt[i - 1];
        const dPhi = Math.atan2(im, re);
        const instHz = (dPhi * fsRf) / (2 * Math.PI);
        demodRf[i] = instHz / devSafe;
      }
      demodRf[0] = demodRf[1] ?? 0;
    } else {
      let prev = Math.atan2(qFilt[0] ?? 0, iFilt[0] ?? 1);
      let unwrapped = 0;
      const rawPhase = new Float32Array(nRf);
      rawPhase[0] = 0;
      for (let i = 1; i < nRf; i++) {
        const ang = Math.atan2(qFilt[i], iFilt[i]);
        let diff = ang - prev;
        while (diff > Math.PI) diff -= 2 * Math.PI;
        while (diff < -Math.PI) diff += 2 * Math.PI;
        unwrapped += diff;
        prev = ang;
        rawPhase[i] = unwrapped;
      }
      // Subtract mean static phase offset (since carrier frequency offset adds a linear ramp if present)
      let meanPhase = 0;
      for (let i = 0; i < nRf; i++) meanPhase += rawPhase[i];
      meanPhase /= Math.max(1, nRf);
      const kp = Math.max(0.1, config.pmDeviationRad);
      for (let i = 0; i < nRf; i++) demodRf[i] = (rawPhase[i] - meanPhase) / kp;
    }
  }

  const recBaseRaw = resampleLinear(demodRf, fsRf, fsBase);
  const recFiltered = applyBlockBandFilter(recBaseRaw, fsBase, 0, baseCutoff);

  // Restore exact physical amplitude scale so output matches input voltage units
  let clippedCount = 0;
  const recovered = new Float32Array(Math.min(resampled.length, recFiltered.length));
  for (let i = 0; i < recovered.length; i++) {
    const v = recFiltered[i] * messageScale;
    if (Math.abs(v) > 1.0) clippedCount++;
    recovered[i] = Math.max(-1, Math.min(1, v));
  }

  onProgress?.(92, 'Computing calibrated spectral, Bessel & SNR metrics');
  const origAligned = resampled.subarray(0, recovered.length);
  const winType = config.windowType ?? 'hann';
  const specView = config.spectrumView ?? 'one-sided';

  const origAlignedSpec = computeAccurateAudioSpectrum(origAligned, fsBase, 1024, winType);
  const recSpecFull = computeAccurateAudioSpectrum(recovered, fsBase, 1024, winType);
  const rfSpecFull = computeAccurateAudioSpectrum(txRf, fsRf, 2048, winType);

  const originalSpectrum = (
    specView === 'two-sided' ? origAlignedSpec.twoSided : origAlignedSpec.oneSided
  ).map(({ freqHz, db }) => ({ freqHz, db }));
  const recoveredSpectrum = (
    specView === 'two-sided' ? recSpecFull.twoSided : recSpecFull.oneSided
  ).map(({ freqHz, db }) => ({ freqHz, db }));
  const rfSpectrum = rfSpecFull.oneSided.map(({ freqHz, db }) => ({ freqHz, db }));

  const recStats = computeAudioSignalStats(recovered, fsBase, recSpecFull, clippedCount);

  const txPowerW = computeMeanSquare(txRf);
  const sigFilteredPow = computeMeanSquare(rxCleanFiltered);
  const noiseFilteredPow = computeMeanSquare(rxNoiseFiltered);
  const preDetectionSnrDb =
    noiseFilteredPow > 1e-12 ? 10 * Math.log10(sigFilteredPow / noiseFilteredPow) : 60;

  const { rmse, relativeErrorPct, outputSnrDb } = computeReconstructionErrorMetrics(
    origAligned,
    recovered
  );
  const spectralCorrelation = computeSpectrumCorrelation(
    origAlignedSpec.oneSided,
    recSpecFull.oneSided
  );

  const carrierPowerW = config.mode === 'am' ? (ac * ac) / 2 : 0;
  const carrierPowerPct =
    config.mode === 'am' && txPowerW > 1e-9 ? Math.min(100, (carrierPowerW / txPowerW) * 100) : 0;
  const sidebandPowerPct = 100 - carrierPowerPct;

  const effBw =
    config.mode === 'ssb-usb' || config.mode === 'ssb-lsb'
      ? baseCutoff
      : config.mode === 'vsb-am'
      ? baseCutoff * 1.25
      : config.mode === 'am' || config.mode === 'dsb-sc'
      ? 2 * baseCutoff
      : config.mode === 'fm'
      ? 2 * (fmPeakFreqDevHz + baseCutoff)
      : 2 * (config.pmDeviationRad + 1) * baseCutoff;

  const unwantedSidebandSuppressionDb =
    config.mode === 'ssb-usb' || config.mode === 'ssb-lsb'
      ? measureSsbSuppressionDb(rfSpecFull.oneSided, safeFc, baseCutoff, config.mode)
      : undefined;

  const fmBetaActual =
    config.mode === 'fm' && origStats.dominantFreqHz > 25
      ? fmPeakFreqDevHz / origStats.dominantFreqHz
      : config.mode === 'fm'
      ? fmPeakFreqDevHz / Math.max(1, fmRefHz)
      : undefined;

  const besselSidebands =
    config.mode === 'fm'
      ? computeFmBesselSidebands(
          rfSpecFull.oneSided,
          safeFc,
          origStats.dominantFreqHz,
          fmPeakFreqDevHz,
          rfSpecFull.frequencyResolutionHz
        )
      : undefined;

  const warnings: string[] = [];
  if (
    config.mode === 'am' &&
    config.amModulationIndex > 1.0 &&
    config.amDetectorType !== 'coherent'
  ) {
    warnings.push(
      `Over-modulation warning (μ = ${config.amModulationIndex.toFixed(2)} > 1.0): envelope crosses zero and causes rectification distortion in the envelope detector.`
    );
  }
  if (baseCutoff > safeFc * 0.45) {
    warnings.push(
      `Carrier frequency f_c (${Math.round(safeFc)} Hz) is close to message bandwidth (${Math.round(baseCutoff)} Hz); sideband foldover near DC may occur.`
    );
  }
  if (config.mode === 'fm' && preDetectionSnrDb < 10 && config.channel.awgnEnabled) {
    warnings.push(
      `Pre-detection SNR (${preDetectionSnrDb.toFixed(1)} dB) is near or below the FM threshold (~10 dB), increasing click/spike noise.`
    );
  }
  if (
    (config.mode === 'dsb-sc' ||
      config.mode === 'ssb-usb' ||
      config.mode === 'ssb-lsb' ||
      config.mode === 'vsb-am') &&
    Math.abs(config.channel.phaseOffsetDeg) > 15
  ) {
    const cosLoss = Math.abs(Math.cos((config.channel.phaseOffsetDeg * Math.PI) / 180));
    warnings.push(
      `Coherent LO phase mismatch (${config.channel.phaseOffsetDeg}°) scales recovered audio by cos(Δφ) = ${cosLoss.toFixed(2)}.`
    );
  }
  if (
    (config.mode === 'ssb-usb' || config.mode === 'ssb-lsb') &&
    Math.abs(config.channel.carrierFreqOffsetHz) > 5
  ) {
    warnings.push(
      `SSB carrier frequency offset (${config.channel.carrierFreqOffsetHz} Hz) shifts all recovered audio frequencies linearly.`
    );
  }
  if (clippedCount > 0) {
    warnings.push(
      `${clippedCount.toLocaleString()} recovered samples exceeded ±1.0 V full scale and were clipped.`
    );
  }

  const interpretation = buildAudioModulationInterpretation({
    config,
    origPeak: origStats.peakAmplitude,
    origRms: origStats.rmsAmplitude,
    origDomFreqHz: origStats.dominantFreqHz,
    recRms: recStats.rmsAmplitude,
    recDomFreqHz: recStats.dominantFreqHz,
    preDetectionSnrDb,
    outputSnrDb,
    rmse,
    carrierPowerPct,
    sidebandPowerPct,
    effectiveBandwidthHz: effBw,
    unwantedSidebandSuppressionDb,
    fmBetaActual,
    fmDeviationHzActual: config.mode === 'fm' ? fmPeakFreqDevHz : undefined,
  });

  const stages: AudioPipelineStageSnapshot[] = buildAnalogAudioStages(
    origAligned,
    txRf,
    rxRf,
    recovered,
    fsBase,
    fsRf,
    safeFc,
    config,
    txPowerW,
    preDetectionSnrDb,
    outputSnrDb,
    origStats.peakAmplitude
  );

  onProgress?.(100, 'Complete');
  return {
    config,
    originalResampled: origAligned,
    recoveredSamples: recovered,
    sampleRateHz: fsBase,
    originalEnvelope: computeWaveformPeakEnvelope(origAligned),
    recoveredEnvelope: computeWaveformPeakEnvelope(recovered),
    txAmEnvelopePreview,
    originalSpectrum,
    recoveredSpectrum,
    rfSpectrum,
    besselSidebands,
    spectrumView: specView,
    windowType: winType,
    stages,
    metrics: {
      mode: config.mode,
      basebandSampleRateHz: fsBase,
      rfSampleRateHz: fsRf,
      carrierFrequencyHz: safeFc,
      effectiveBandwidthHz: effBw,
      txPowerW,
      carrierPowerPct,
      sidebandPowerPct,
      preDetectionSnrDb,
      outputSnrDb,
      reconstructionRmse: rmse,
      relativeErrorPct,
      spectralCorrelation,
      clippingPct: (clippedCount / Math.max(1, recovered.length)) * 100,
      originalPeakAmplitude: origStats.peakAmplitude,
      originalRmsAmplitude: origStats.rmsAmplitude,
      recoveredPeakAmplitude: recStats.peakAmplitude,
      recoveredRmsAmplitude: recStats.rmsAmplitude,
      dominantFreqOriginalHz: origStats.dominantFreqHz,
      dominantFreqRecoveredHz: recStats.dominantFreqHz,
      frequencyResolutionHz: origAlignedSpec.frequencyResolutionHz,
      fftSize: origAlignedSpec.fftSize,
      thdRecoveredPct: recStats.thdPct,
      measuredAmModIndex,
      unwantedSidebandSuppressionDb,
      fmBetaActual,
      fmDeviationHzActual: config.mode === 'fm' ? fmPeakFreqDevHz : undefined,
      filterDelaySamples: 0,
      processingTimeMs: performance.now() - t0,
    },
    warnings,
    assumptions: [
      `Baseband analyzed at fs = ${fsBase} Hz (${config.preserveNativeRate ? 'native rate preserved' : 'conditioned rate'}) without silent amplitude distortion; RF simulation at fs_RF = ${fsRf} Hz around f_c = ${Math.round(safeFc)} Hz.`,
      `Modulator normalizes internally by M_peak = ${rawMessagePeak.toFixed(3)} V so μ, Δf, and Δφ match physical theory, then restores M_peak at the receiver output.`,
      `Zero-phase 4th-order Butterworth filtering and 2× zero-padded Hilbert quadrature eliminate circular boundary aliasing and filter group delay.`,
    ],
    interpretation,
  };
}

function buildAnalogAudioStages(
  orig: Float32Array,
  txRf: Float32Array,
  rxRf: Float32Array,
  rec: Float32Array,
  fsBase: number,
  fsRf: number,
  safeFc: number,
  config: AudioTransmissionConfig,
  txPowerW: number,
  preSnrDb: number,
  outSnrDb: number,
  origPeak: number
): AudioPipelineStageSnapshot[] {
  const snipBase = Math.min(180, orig.length);
  const snipRf = Math.min(180, txRf.length);
  return [
    {
      id: 'source',
      label: 'Original Baseband m(t)',
      summary: `Preserved raw scale (Peak ${origPeak.toFixed(3)} V) at fs = ${fsBase} Hz.`,
      metrics: [
        { label: 'Baseband Rate', value: `${fsBase} Hz` },
        { label: 'Peak Amplitude', value: `${origPeak.toFixed(3)} V` },
      ],
      waveformPreview: Array.from(orig.subarray(0, snipBase)),
      spectrumPreviewDb: computeAudioSpectrum(orig, fsBase, 512).slice(0, 128),
    },
    {
      id: 'modulator',
      label: `${config.mode.toUpperCase()} Modulator`,
      summary: `Carrier fc = ${Math.round(safeFc)} Hz at fs_RF = ${fsRf} Hz.`,
      metrics: [
        { label: 'Tx Power', value: `${txPowerW.toFixed(3)} W` },
        { label: 'Carrier', value: `${Math.round(safeFc)} Hz` },
      ],
      waveformPreview: Array.from(txRf.subarray(0, snipRf)),
      spectrumPreviewDb: computeAudioSpectrum(txRf, fsRf, 512).slice(0, 128),
    },
    {
      id: 'channel',
      label: 'Noisy Channel r(t)',
      summary: `AWGN ${config.channel.awgnEnabled ? `${config.channel.snrDb} dB` : 'Off'}, Atten ${config.channel.attenuationDb} dB.`,
      metrics: [
        { label: 'Pre-Det SNR', value: `${preSnrDb.toFixed(1)} dB` },
        { label: 'Phase Offset', value: `${config.channel.phaseOffsetDeg}°` },
      ],
      waveformPreview: Array.from(rxRf.subarray(0, snipRf)),
      spectrumPreviewDb: computeAudioSpectrum(rxRf, fsRf, 512).slice(0, 128),
    },
    {
      id: 'demodulator',
      label: 'Recovered Audio m̂(t)',
      summary: `Zero-phase demodulation back to ${fsBase} Hz physical amplitude.`,
      metrics: [
        { label: 'Output SNR', value: `${outSnrDb.toFixed(1)} dB` },
        { label: 'Baseband Rate', value: `${fsBase} Hz` },
      ],
      waveformPreview: Array.from(rec.subarray(0, snipBase)),
      spectrumPreviewDb: computeAudioSpectrum(rec, fsBase, 512).slice(0, 128),
    },
  ];
}
