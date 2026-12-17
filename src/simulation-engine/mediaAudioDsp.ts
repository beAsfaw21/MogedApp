import type {
  AudioPipelineStageSnapshot,
  AudioTransmissionConfig,
  AudioTransmissionResult,
  MediaChannelConfig,
} from '../types/mediaLab';
import { fftInPlace } from './fourier';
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
    carrierFrequencyHz: 14000,
    amModulationIndex: 0.8,
    fmBeta: 2.5,
    pmDeviationRad: 1.8,
    txPowerScale: 1.0,
    receiverAgcEnabled: true,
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

  // Simple pre-averaging anti-alias kernel when downsampling significantly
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

/**
 * Normalizes audio peak to <= 0.90 while preserving relative silence.
 */
export function normalizeAudioPeak(samples: Float32Array, targetPeak = 0.9): Float32Array {
  let maxAbs = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = Math.abs(samples[i]);
    if (a > maxAbs) maxAbs = a;
  }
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
 * Applies a frequency-domain low-pass or bandpass filter via block overlap-save/add FFT.
 */
export function applyBlockBandFilter(
  samples: Float32Array,
  sampleRateHz: number,
  lowCutHz: number,
  highCutHz: number
): Float32Array {
  const n = samples.length;
  if (n === 0) return new Float32Array(0);
  const blockSize = 1024;
  const hop = 512;
  const out = new Float32Array(n);
  const weight = new Float32Array(n);

  const re = new Float64Array(blockSize);
  const im = new Float64Array(blockSize);
  const hann = new Float64Array(blockSize);
  for (let i = 0; i < blockSize; i++) {
    hann[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (blockSize - 1)));
  }

  const df = sampleRateHz / blockSize;
  const lo = Math.max(0, lowCutHz);
  const hi = Math.min(sampleRateHz / 2, highCutHz);

  for (let start = 0; start < n; start += hop) {
    re.fill(0);
    im.fill(0);
    const copyLen = Math.min(blockSize, n - start);
    for (let i = 0; i < copyLen; i++) {
      re[i] = samples[start + i] * hann[i];
    }

    fftInPlace(re, im, false);
    for (let k = 0; k < blockSize; k++) {
      const freq = k <= blockSize / 2 ? k * df : (blockSize - k) * df;
      if (freq < lo || freq > hi) {
        re[k] = 0;
        im[k] = 0;
      }
    }
    fftInPlace(re, im, true);

    for (let i = 0; i < copyLen; i++) {
      out[start + i] += re[i] * hann[i];
      weight[start + i] += hann[i] * hann[i];
    }
  }

  for (let i = 0; i < n; i++) {
    if (weight[i] > 1e-6) {
      out[i] /= weight[i];
    }
  }
  return out;
}

/**
 * Computes block Hilbert transform via overlap-add FFT for real signals of arbitrary length.
 */
export function computeBlockHilbert(samples: Float32Array): Float32Array {
  const n = samples.length;
  if (n === 0) return new Float32Array(0);
  const blockSize = 1024;
  const hop = 512;
  const out = new Float32Array(n);
  const weight = new Float32Array(n);
  const re = new Float64Array(blockSize);
  const im = new Float64Array(blockSize);
  const hann = new Float64Array(blockSize);
  for (let i = 0; i < blockSize; i++) {
    hann[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (blockSize - 1)));
  }

  for (let start = 0; start < n; start += hop) {
    re.fill(0);
    im.fill(0);
    const copyLen = Math.min(blockSize, n - start);
    for (let i = 0; i < copyLen; i++) {
      re[i] = samples[start + i] * hann[i];
    }

    fftInPlace(re, im, false);
    const half = blockSize >> 1;
    for (let k = 1; k < half; k++) {
      re[k] *= 2;
      im[k] *= 2;
    }
    for (let k = half + 1; k < blockSize; k++) {
      re[k] = 0;
      im[k] = 0;
    }
    fftInPlace(re, im, true);

    for (let i = 0; i < copyLen; i++) {
      out[start + i] += im[i] * hann[i];
      weight[start + i] += hann[i] * hann[i];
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
 * Computes Welch-averaged single-sided magnitude spectrum (dB) over an arbitrary length signal.
 */
export function computeAudioSpectrum(
  samples: Float32Array,
  sampleRateHz: number,
  fftSize = 512
): Array<{ freqHz: number; db: number }> {
  const n = samples.length;
  if (n === 0) return [];
  const half = fftSize >> 1;
  const accumPow = new Float64Array(half);
  const re = new Float64Array(fftSize);
  const im = new Float64Array(fftSize);
  const hann = new Float64Array(fftSize);
  for (let i = 0; i < fftSize; i++) {
    hann[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (fftSize - 1)));
  }

  const hop = fftSize >> 1;
  let blocks = 0;
  for (let start = 0; start + fftSize <= n || blocks === 0; start += hop) {
    re.fill(0);
    im.fill(0);
    const copyLen = Math.min(fftSize, n - start);
    for (let i = 0; i < copyLen; i++) {
      re[i] = samples[start + i] * hann[i];
    }
    fftInPlace(re, im, false);
    for (let k = 0; k < half; k++) {
      const mag = Math.hypot(re[k], im[k]) * (k === 0 ? 1 : 2) / (fftSize * 0.5);
      accumPow[k] += mag * mag;
    }
    blocks++;
    if (start + fftSize >= n || blocks >= 48) break;
  }

  const out: Array<{ freqHz: number; db: number }> = [];
  for (let k = 0; k < half; k++) {
    const rmsMag = Math.sqrt(accumPow[k] / Math.max(1, blocks));
    out.push({
      freqHz: (k * sampleRateHz) / fftSize,
      db: Math.max(-90, 20 * Math.log10(Math.max(rmsMag, 1e-5))),
    });
  }
  return out;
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

export function computeOutputSnrDb(reference: Float32Array, recovered: Float32Array): number {
  const len = Math.min(reference.length, recovered.length);
  if (len < 16) return 0;
  // Gain-align recovered signal via optimal scalar projection to avoid minor gain bias
  let dot = 0;
  let refPow = 0;
  let recPow = 0;
  for (let i = 0; i < len; i++) {
    dot += reference[i] * recovered[i];
    refPow += reference[i] * reference[i];
    recPow += recovered[i] * recovered[i];
  }
  const gain = recPow > 1e-12 ? Math.max(0.05, Math.min(10, dot / recPow)) : 1;

  let errPow = 0;
  for (let i = 0; i < len; i++) {
    const diff = reference[i] - recovered[i] * gain;
    errPow += diff * diff;
  }
  const mse = errPow / len;
  const sig = refPow / len;
  if (mse <= 1e-12) return 60;
  return Math.max(-20, Math.min(60, 10 * Math.log10(Math.max(1e-12, sig) / mse)));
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

/**
 * Runs genuine end-to-end Analog Audio Transmission (AM, DSB-SC, SSB-USB, FM, PM)
 * on uploaded continuous audio recordings.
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

  onProgress?.(8, 'Resampling & normalizing analog baseband audio');
  const fsBase = config.basebandSampleRateHz;
  const resampled = normalizeAudioPeak(resampleLinear(clippedInput, inputRateHz, fsBase), 0.9);
  if (shouldCancel?.()) throw new Error('CANCELLED');

  // Apply baseband pre-filter to respect channel bandwidth
  const baseCutoff = Math.min(
    fsBase * 0.44,
    config.channel.bandwidthLimitEnabled ? config.channel.bandwidthHz : fsBase * 0.44
  );
  const sourceMessage = applyBlockBandFilter(resampled, fsBase, 0, baseCutoff);

  // Upsample for passband RF carrier modulation (8x for FM/PM Carson headroom, 4x for linear AM/DSB/SSB)
  const upsampleFactor = config.mode === 'fm' || config.mode === 'pm' ? 8 : 4;
  const fsRf = fsBase * upsampleFactor;
  const msgRf = resampleLinear(sourceMessage, fsBase, fsRf);
  const nRf = msgRf.length;

  // Keep carrier near fsRf/4..0.28*fsRf so both upper sidebands and 2*fc mixer images stay alias-free
  const safeFc = Math.min(fsRf * 0.28, Math.max(fsBase * 0.9, config.carrierFrequencyHz));
  const ac = Math.max(0.2, config.txPowerScale);

  onProgress?.(28, `Modulating (${config.mode.toUpperCase()})`);
  const txRf = new Float32Array(nRf);
  const dt = 1 / fsRf;

  let msgHilbert: Float32Array | null = null;
  if (config.mode === 'ssb-usb') {
    msgHilbert = computeBlockHilbert(msgRf);
  }

  let phaseIntegral = 0;
  const fmPeakFreqDevHz = Math.min(
    safeFc * 0.45,
    config.fmBeta * Math.min(2000, baseCutoff)
  );

  for (let i = 0; i < nRf; i++) {
    const wcT = 2 * Math.PI * safeFc * (i * dt);
    const m = msgRf[i];

    switch (config.mode) {
      case 'am':
        txRf[i] = ac * (1 + config.amModulationIndex * m) * Math.cos(wcT);
        break;
      case 'dsb-sc':
        txRf[i] = ac * m * Math.cos(wcT);
        break;
      case 'ssb-usb': {
        const mh = msgHilbert?.[i] ?? 0;
        txRf[i] = ac * (m * Math.cos(wcT) - mh * Math.sin(wcT));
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
  if (shouldCancel?.()) throw new Error('CANCELLED');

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

  const rxSignalPowerW = Math.max(1e-9, computeMeanSquare(cleanChannel));
  const targetSnrLinear = Math.pow(10, config.channel.snrDb / 10);
  const noisePowerW = config.channel.awgnEnabled ? rxSignalPowerW / targetSnrLinear : 0;
  const noiseVec = generateGaussianNoise(nRf, noisePowerW, 42);

  const interfAmp = config.channel.interferenceEnabled
    ? Math.sqrt(2 * rxSignalPowerW * Math.pow(10, config.channel.interferenceLevelDb / 10))
    : 0;
  const interfFreq = safeFc + Math.min(1800, baseCutoff * 0.55);

  let rxRf: Float32Array = new Float32Array(nRf);
  for (let i = 0; i < nRf; i++) {
    const interf = interfAmp > 0 ? interfAmp * Math.sin(2 * Math.PI * interfFreq * (i * dt)) : 0;
    rxRf[i] = cleanChannel[i] + noiseVec[i] + interf;
  }

  if (config.channel.bandwidthLimitEnabled || config.channel.channelType === 'bandlimited-awgn') {
    const bwSpan =
      config.mode === 'ssb-usb'
        ? config.channel.bandwidthHz
        : config.mode === 'fm' || config.mode === 'pm'
        ? Math.max(config.channel.bandwidthHz * 2, 2 * (config.fmBeta + 1) * Math.min(3400, config.channel.bandwidthHz))
        : config.channel.bandwidthHz * 2;
    const loCut = config.mode === 'ssb-usb' ? safeFc - 150 : Math.max(100, safeFc - bwSpan / 2);
    const hiCut =
      config.mode === 'ssb-usb'
        ? safeFc + config.channel.bandwidthHz
        : Math.min(fsRf * 0.48, safeFc + bwSpan / 2);
    rxRf = applyBlockBandFilter(rxRf, fsRf, loCut, hiCut);
  }
  if (shouldCancel?.()) throw new Error('CANCELLED');

  onProgress?.(74, 'Demodulating & filtering audio');
  const agcScale = config.receiverAgcEnabled ? 1 / Math.max(0.02, attenGain) : 1;
  const effAc = ac * (config.receiverAgcEnabled ? 1 : attenGain);
  const rxScaled = new Float32Array(nRf);
  for (let i = 0; i < nRf; i++) rxScaled[i] = rxRf[i] * agcScale;

  const demodRf = new Float32Array(nRf);
  const phiErrRad = (config.channel.phaseOffsetDeg * Math.PI) / 180;
  const rxFc = safeFc + config.channel.carrierFreqOffsetHz;

  if (config.mode === 'am') {
    const hilb = computeBlockHilbert(rxScaled);
    const envRaw = new Float32Array(nRf);
    for (let i = 0; i < nRf; i++) {
      envRaw[i] = Math.hypot(rxScaled[i], hilb[i]);
    }
    const envFilt = applyBlockBandFilter(envRaw, fsRf, 0, baseCutoff);
    const denom = Math.max(0.05, effAc * config.amModulationIndex);
    for (let i = 0; i < nRf; i++) {
      demodRf[i] = (envFilt[i] - effAc) / denom;
    }
  } else if (config.mode === 'dsb-sc' || config.mode === 'ssb-usb') {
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
      Math.max(baseCutoff * 1.35, fmPeakFreqDevHz + baseCutoff)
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
      let unwrapped = prev;
      const kp = Math.max(0.1, config.pmDeviationRad);
      demodRf[0] = unwrapped / kp;
      for (let i = 1; i < nRf; i++) {
        const ang = Math.atan2(qFilt[i], iFilt[i]);
        let diff = ang - prev;
        while (diff > Math.PI) diff -= 2 * Math.PI;
        while (diff < -Math.PI) diff += 2 * Math.PI;
        unwrapped += diff;
        prev = ang;
        demodRf[i] = unwrapped / kp;
      }
    }
  }

  const recBaseRaw = resampleLinear(demodRf, fsRf, fsBase);
  const recFiltered = applyBlockBandFilter(recBaseRaw, fsBase, 20, baseCutoff);

  let clippedCount = 0;
  const recovered = new Float32Array(Math.min(resampled.length, recFiltered.length));
  for (let i = 0; i < recovered.length; i++) {
    const v = recFiltered[i];
    if (Math.abs(v) > 1.0) clippedCount++;
    recovered[i] = Math.max(-1, Math.min(1, v));
  }

  onProgress?.(92, 'Computing spectral & quality metrics');
  const origAligned = resampled.subarray(0, recovered.length);
  const origSpec = computeAudioSpectrum(origAligned, fsBase, 512);
  const recSpec = computeAudioSpectrum(recovered, fsBase, 512);
  const txPowerW = computeMeanSquare(txRf);
  const measuredNoiseW = Math.max(0, computeMeanSquare(rxRf) - rxSignalPowerW);
  const preDetectionSnrDb =
    measuredNoiseW > 1e-12 ? 10 * Math.log10(rxSignalPowerW / measuredNoiseW) : 60;
  const outputSnrDb = computeOutputSnrDb(origAligned, recovered);
  const spectralCorrelation = computeSpectrumCorrelation(origSpec, recSpec);

  const carrierPowerW = config.mode === 'am' ? (ac * ac) / 2 : 0;
  const carrierPowerPct =
    config.mode === 'am' && txPowerW > 1e-9 ? Math.min(100, (carrierPowerW / txPowerW) * 100) : 0;
  const sidebandPowerPct = 100 - carrierPowerPct;

  const effBw =
    config.mode === 'ssb-usb'
      ? baseCutoff
      : config.mode === 'am' || config.mode === 'dsb-sc'
      ? 2 * baseCutoff
      : 2 * (config.fmBeta + 1) * baseCutoff;

  const stages: AudioPipelineStageSnapshot[] = buildAnalogAudioStages(
    origAligned,
    txRf,
    rxRf,
    recovered,
    fsBase,
    fsRf,
    config,
    txPowerW,
    preDetectionSnrDb,
    outputSnrDb
  );

  onProgress?.(100, 'Complete');
  return {
    config,
    originalResampled: origAligned,
    recoveredSamples: recovered,
    sampleRateHz: fsBase,
    originalEnvelope: computeWaveformEnvelope(origAligned),
    recoveredEnvelope: computeWaveformEnvelope(recovered),
    originalSpectrum: origSpec,
    recoveredSpectrum: recSpec,
    stages,
    metrics: {
      mode: config.mode,
      basebandSampleRateHz: fsBase,
      rfSampleRateHz: fsRf,
      effectiveBandwidthHz: effBw,
      txPowerW,
      carrierPowerPct,
      sidebandPowerPct,
      preDetectionSnrDb,
      outputSnrDb,
      spectralCorrelation,
      clippingPct: (clippedCount / Math.max(1, recovered.length)) * 100,
      processingTimeMs: performance.now() - t0,
    },
    assumptions: [
      `Uploaded audio conditioned to baseband rate ${fsBase} Hz and upsampled ${upsampleFactor}× to simulation RF rate fs_RF = ${fsRf} Hz around fc = ${Math.round(safeFc)} Hz.`,
      `Input normalized to 0.90 V peak so modulation index μ = ${config.amModulationIndex.toFixed(2)} and FM β = ${config.fmBeta.toFixed(2)} reflect real continuous-wave dynamics.`,
      `AWGN calibrated across simulated RF channel at SNR = ${config.channel.snrDb.toFixed(1)} dB with deterministic PRNG seed = 42.`,
    ],
  };
}

function buildAnalogAudioStages(
  orig: Float32Array,
  txRf: Float32Array,
  rxRf: Float32Array,
  rec: Float32Array,
  fsBase: number,
  fsRf: number,
  config: AudioTransmissionConfig,
  txPowerW: number,
  preSnrDb: number,
  outSnrDb: number
): AudioPipelineStageSnapshot[] {
  const snipBase = Math.min(160, orig.length);
  const snipRf = Math.min(160, txRf.length);
  return [
    {
      id: 'source',
      label: 'Original Baseband m(t)',
      summary: `Conditioned at ${fsBase} Hz and peak-normalized to 0.90 V.`,
      metrics: [
        { label: 'Baseband Rate', value: `${fsBase} Hz` },
        { label: 'Samples', value: orig.length.toLocaleString() },
      ],
      waveformPreview: Array.from(orig.subarray(0, snipBase)),
      spectrumPreviewDb: computeAudioSpectrum(orig, fsBase, 256).slice(0, 96),
    },
    {
      id: 'modulator',
      label: `${config.mode.toUpperCase()} Modulator`,
      summary: `Carrier fc = ${config.carrierFrequencyHz} Hz at fs_RF = ${fsRf} Hz.`,
      metrics: [
        { label: 'Tx Power', value: `${txPowerW.toFixed(3)} W` },
        { label: 'Carrier', value: `${config.carrierFrequencyHz} Hz` },
      ],
      waveformPreview: Array.from(txRf.subarray(0, snipRf)),
      spectrumPreviewDb: computeAudioSpectrum(txRf, fsRf, 256).slice(0, 96),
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
      spectrumPreviewDb: computeAudioSpectrum(rxRf, fsRf, 256).slice(0, 96),
    },
    {
      id: 'demodulator',
      label: 'Recovered Audio m̂(t)',
      summary: `Demodulated and low-pass reconstructed back to ${fsBase} Hz audio.`,
      metrics: [
        { label: 'Output SNR', value: `${outSnrDb.toFixed(1)} dB` },
        { label: 'Baseband Rate', value: `${fsBase} Hz` },
      ],
      waveformPreview: Array.from(rec.subarray(0, snipBase)),
      spectrumPreviewDb: computeAudioSpectrum(rec, fsBase, 256).slice(0, 96),
    },
  ];
}
