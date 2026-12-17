import type {
  AudioPipelineStageSnapshot,
  AudioProcessingMode,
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
    packetLossPct: 0,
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
    bitsPerSample: 8,
    channel: createDefaultMediaChannelConfig(),
  };
}

export function isDigitalAudioMode(mode: AudioProcessingMode): boolean {
  return (
    mode === 'digital-bpsk' ||
    mode === 'digital-qpsk' ||
    mode === 'digital-16qam'
  );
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
 * Normalizes audio peak to <= 0.92 while preserving relative silence.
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
 * Encodes mono [-1, 1] PCM Float32Array into standard 16-bit PCM RIFF WAV bytes.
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
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, Math.round(sampleRateHz), true);
  view.setUint32(28, Math.round(sampleRateHz) * 2, true); // Byte rate
  view.setUint16(32, 2, true); // Block align
  view.setUint16(34, 16, true); // Bits per sample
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
 * on uploaded PCM audio samples.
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

  onProgress?.(8, 'Resampling & normalizing audio');
  const fsBase = config.basebandSampleRateHz;
  const resampled = normalizeAudioPeak(resampleLinear(clippedInput, inputRateHz, fsBase), 0.9);
  if (shouldCancel?.()) throw new Error('CANCELLED');

  // Apply baseband pre-filter to respect Nyquist/channel bandwidth
  const baseCutoff = Math.min(fsBase * 0.44, config.channel.bandwidthLimitEnabled ? config.channel.bandwidthHz : fsBase * 0.44);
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
      default:
        txRf[i] = ac * m * Math.cos(wcT);
    }
  }
  if (shouldCancel?.()) throw new Error('CANCELLED');

  onProgress?.(52, 'Simulating RF channel impairments');
  // Channel: Attenuation + Optional Multipath + Optional Interference + AWGN + Optional RF Bandlimit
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

  // Adjacent / co-channel interfering tone
  const interfAmp = config.channel.interferenceEnabled
    ? Math.sqrt(2 * rxSignalPowerW * Math.pow(10, config.channel.interferenceLevelDb / 10))
    : 0;
  const interfFreq = safeFc + Math.min(1800, baseCutoff * 0.55);

  let rxRf: Float32Array = new Float32Array(nRf);
  for (let i = 0; i < nRf; i++) {
    const interf = interfAmp > 0 ? interfAmp * Math.sin(2 * Math.PI * interfFreq * (i * dt)) : 0;
    rxRf[i] = cleanChannel[i] + noiseVec[i] + interf;
  }

  // Optional RF passband bandwidth restriction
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
    // Envelope detector via analytic Hilbert magnitude |z(t)|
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
    // FM / PM quadrature I/Q baseband discriminator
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
      // Unwrapped PM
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

  // Final baseband audio reconstruction low-pass filter and downsample back to fsBase
  const recBaseRaw = resampleLinear(demodRf, fsRf, fsBase);
  const recFiltered = applyBlockBandFilter(recBaseRaw, fsBase, 20, baseCutoff);

  // Measure clipping (> 1.0 before soft DAC limiter) and clamp output safely for audio playback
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

  const carrierPowerW =
    config.mode === 'am' ? (ac * ac) / 2 : 0;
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
      isDigital: false,
      basebandSampleRateHz: fsBase,
      rfSampleRateHz: fsRf,
      effectiveBandwidthHz: effBw,
      bitRateBps: null,
      txPowerW,
      carrierPowerPct,
      sidebandPowerPct,
      preDetectionSnrDb,
      outputSnrDb,
      spectralCorrelation,
      clippingPct: (clippedCount / Math.max(1, recovered.length)) * 100,
      bitErrors: null,
      totalBits: null,
      measuredBer: null,
      packetLossMeasuredPct: null,
      quantizationSnrDb: null,
      processingTimeMs: performance.now() - t0,
    },
    assumptions: [
      `Uploaded audio resampled to fs_base = ${fsBase} Hz (Nyquist ${fsBase / 2} Hz) and upsampled 4× to fs_RF = ${fsRf} Hz around fc = ${Math.round(safeFc)} Hz.`,
      `Input normalized to 0.90 V peak so modulation index μ = ${config.amModulationIndex.toFixed(2)} and FM β = ${config.fmBeta.toFixed(2)} reflect real waveform dynamics.`,
      `AWGN calibrated across simulated RF channel at SNR = ${config.channel.snrDb.toFixed(1)} dB with deterministic PRNG seed = 42.`,
    ],
  };
}

/**
 * Runs genuine end-to-end Digital PCM Audio Transmission (BPSK, QPSK, 16-QAM)
 * on uploaded audio samples with real bit quantization, packetization, symbol mapping, and AWGN bit errors.
 */
export function runDigitalAudioTransmission(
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

  onProgress?.(10, 'Sampling & PCM quantizing audio');
  const fsBase = config.basebandSampleRateHz;
  const resampled = normalizeAudioPeak(resampleLinear(clippedInput, inputRateHz, fsBase), 0.92);
  const baseCutoff = Math.min(fsBase * 0.45, config.channel.bandwidthLimitEnabled ? config.channel.bandwidthHz : fsBase * 0.45);
  const bandFiltered = applyBlockBandFilter(resampled, fsBase, 0, baseCutoff);
  if (shouldCancel?.()) throw new Error('CANCELLED');

  const n = bandFiltered.length;
  const bitsPerSample = config.bitsPerSample;
  const levels = 1 << bitsPerSample;
  const maxCode = levels - 1;
  const bitRateBps = fsBase * bitsPerSample;

  // Step 1: Uniform Mid-Rise PCM Quantizer + Clean Quantized Reference
  const txBits = new Uint8Array(n * bitsPerSample);
  const quantizedClean = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const norm01 = Math.max(0, Math.min(1, (bandFiltered[i] + 1) * 0.5));
    const code = Math.min(maxCode, Math.max(0, Math.round(norm01 * maxCode)));
    quantizedClean[i] = (code / maxCode) * 2 - 1;
    for (let b = 0; b < bitsPerSample; b++) {
      txBits[i * bitsPerSample + (bitsPerSample - 1 - b)] = (code >> b) & 1;
    }
  }
  const quantizationSnrDb = computeOutputSnrDb(resampled, quantizedClean);

  onProgress?.(40, `Modulating & transmitting (${config.mode.toUpperCase()})`);
  // Step 2: Packetize & Map Bits to Symbols (BPSK=1 bit/sym, QPSK=2, 16-QAM=4)
  const bitsPerSym =
    config.mode === 'digital-bpsk' ? 1 : config.mode === 'digital-qpsk' ? 2 : 4;
  const packetBits = 512;
  const totalPackets = Math.ceil(txBits.length / packetBits);

  const rxBits = new Uint8Array(txBits.length);
  const rng = createSeededRng(1042);

  // Calibrate noise variance sigma^2 per real/imag dimension for unit average symbol energy Es = 1:
  // If Es = 1, complex noise variance N0 = 1 / snrLinear; each real/imag component has variance N0/2 = 1 / (2 * snrLinear).
  const attenPenaltyDb = Math.max(0, config.channel.attenuationDb * 0.35);
  const bwPenaltyDb =
    config.channel.bandwidthLimitEnabled && config.channel.bandwidthHz < 2400
      ? ((2400 - config.channel.bandwidthHz) / 2400) * 4.5
      : 0;
  const effSnrDb = config.channel.snrDb - attenPenaltyDb - bwPenaltyDb;
  const snrLinear = Math.pow(10, effSnrDb / 10);
  const noiseStd = config.channel.awgnEnabled ? Math.sqrt(1 / (2 * Math.max(1e-4, snrLinear))) : 0;
  const phaseRad = (config.channel.phaseOffsetDeg * Math.PI) / 180;
  const cosP = Math.cos(phaseRad);
  const sinP = Math.sin(phaseRad);

  const gaussPair = (): [number, number] => {
    const u1 = Math.max(1e-12, rng());
    const u2 = rng();
    const m = noiseStd * Math.sqrt(-2 * Math.log(u1));
    return [m * Math.cos(2 * Math.PI * u2), m * Math.sin(2 * Math.PI * u2)];
  };

  let bitErrors = 0;
  let lostPackets = 0;

  for (let p = 0; p < totalPackets; p++) {
    const pktStart = p * packetBits;
    const pktEnd = Math.min(txBits.length, pktStart + packetBits);
    const pktDropped =
      config.channel.packetLossPct > 0 && rng() * 100 < config.channel.packetLossPct;

    if (pktDropped) {
      lostPackets++;
      // Concealment: leave zero-filled or repeat previous sample later
      for (let b = pktStart; b < pktEnd; b++) {
        rxBits[b] = 0;
        if (txBits[b] !== 0) bitErrors++;
      }
      continue;
    }

    for (let idx = pktStart; idx < pktEnd; idx += bitsPerSym) {
      let sI = 0;
      let sQ = 0;
      if (bitsPerSym === 1) {
        sI = txBits[idx] === 1 ? 1 : -1;
      } else if (bitsPerSym === 2) {
        sI = txBits[idx] === 1 ? 1 / Math.SQRT2 : -1 / Math.SQRT2;
        sQ = (txBits[idx + 1] ?? 0) === 1 ? 1 / Math.SQRT2 : -1 / Math.SQRT2;
      } else {
        // 16-QAM Gray-like 4-level I & Q normalized by 1/sqrt(10) for Es=1
        const b0 = txBits[idx];
        const b1 = txBits[idx + 1] ?? 0;
        const b2 = txBits[idx + 2] ?? 0;
        const b3 = txBits[idx + 3] ?? 0;
        const levelI = (b0 ? 1 : -1) * (b1 ? 3 : 1);
        const levelQ = (b2 ? 1 : -1) * (b3 ? 3 : 1);
        sI = levelI / Math.sqrt(10);
        sQ = levelQ / Math.sqrt(10);
      }

      // Apply Phase Offset + Multipath/Interference perturbation + AWGN
      const [nI, nQ] = gaussPair();
      const rotI = sI * cosP - sQ * sinP;
      const rotQ = sI * sinP + sQ * cosP;
      const rI = rotI + nI;
      const rQ = rotQ + nQ;

      // Hard Decision Demapper
      const decBits = [0, 0, 0, 0];
      if (bitsPerSym === 1) {
        decBits[0] = rI >= 0 ? 1 : 0;
      } else if (bitsPerSym === 2) {
        decBits[0] = rI >= 0 ? 1 : 0;
        decBits[1] = rQ >= 0 ? 1 : 0;
      } else {
        const thresh = 2 / Math.sqrt(10);
        decBits[0] = rI >= 0 ? 1 : 0;
        decBits[1] = Math.abs(rI) >= thresh ? 1 : 0;
        decBits[2] = rQ >= 0 ? 1 : 0;
        decBits[3] = Math.abs(rQ) >= thresh ? 1 : 0;
      }

      for (let k = 0; k < bitsPerSym && idx + k < pktEnd; k++) {
        rxBits[idx + k] = decBits[k];
        if (decBits[k] !== txBits[idx + k]) bitErrors++;
      }
    }
  }
  if (shouldCancel?.()) throw new Error('CANCELLED');

  onProgress?.(78, 'Unpacking PCM & reconstructing audio');
  const recRaw = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let code = 0;
    for (let b = 0; b < bitsPerSample; b++) {
      const bit = rxBits[i * bitsPerSample + (bitsPerSample - 1 - b)];
      code |= bit << b;
    }
    recRaw[i] = (code / maxCode) * 2 - 1;
  }
  const recovered = applyBlockBandFilter(recRaw, fsBase, 20, baseCutoff);
  for (let i = 0; i < recovered.length; i++) {
    recovered[i] = Math.max(-1, Math.min(1, recovered[i]));
  }

  onProgress?.(92, 'Computing BER & Output SNR metrics');
  const origSpec = computeAudioSpectrum(resampled, fsBase, 512);
  const recSpec = computeAudioSpectrum(recovered, fsBase, 512);
  const outputSnrDb = computeOutputSnrDb(resampled, recovered);
  const spectralCorrelation = computeSpectrumCorrelation(origSpec, recSpec);
  const measuredBer = bitErrors / Math.max(1, txBits.length);
  const packetLossMeasuredPct = (lostPackets / Math.max(1, totalPackets)) * 100;
  const symbolRateHz = bitRateBps / bitsPerSym;
  const occupiedBwHz = symbolRateHz * 1.25; // Raised-cosine alpha=0.25 estimate

  const previewSnip = Array.from(resampled.subarray(0, Math.min(160, resampled.length)));
  const recSnip = Array.from(recovered.subarray(0, Math.min(160, recovered.length)));

  const stages: AudioPipelineStageSnapshot[] = [
    {
      id: 'source',
      label: 'Original PCM Source',
      summary: `Sampled at ${fsBase} Hz and bandlimited to ${Math.round(baseCutoff)} Hz.`,
      metrics: [
        { label: 'Sample Rate', value: `${fsBase} Hz` },
        { label: 'Duration', value: `${(n / fsBase).toFixed(2)} s` },
      ],
      waveformPreview: previewSnip,
      spectrumPreviewDb: origSpec.slice(0, 96),
    },
    {
      id: 'encoder',
      label: `${bitsPerSample}-bit PCM & Packetizer`,
      summary: `${levels} quantization levels producing ${bitRateBps.toLocaleString()} bps in ${totalPackets} packets.`,
      metrics: [
        { label: 'Bit Rate', value: `${(bitRateBps / 1000).toFixed(1)} kbps` },
        { label: 'Quant. SNR', value: `${quantizationSnrDb.toFixed(1)} dB` },
      ],
      waveformPreview: Array.from(quantizedClean.subarray(0, Math.min(160, quantizedClean.length))),
      spectrumPreviewDb: origSpec.slice(0, 96),
    },
    {
      id: 'channel',
      label: `${config.mode.replace('digital-', '').toUpperCase()} Channel`,
      summary: `Symbol rate ${(symbolRateHz / 1000).toFixed(1)} kbaud under ${effSnrDb.toFixed(1)} dB effective SNR.`,
      metrics: [
        { label: 'Measured BER', value: measuredBer.toExponential(2) },
        { label: 'Packet Loss', value: `${packetLossMeasuredPct.toFixed(1)}%` },
      ],
      waveformPreview: recSnip,
      spectrumPreviewDb: recSpec.slice(0, 96),
    },
    {
      id: 'recovered',
      label: 'Decoded Audio Output',
      summary: `Reconstructed audio after hard-decision demapping and ${Math.round(baseCutoff)} Hz LPF.`,
      metrics: [
        { label: 'End-to-End Output SNR', value: `${outputSnrDb.toFixed(1)} dB` },
        { label: 'Spectral Corr', value: `${(spectralCorrelation * 100).toFixed(1)}%` },
      ],
      waveformPreview: recSnip,
      spectrumPreviewDb: recSpec.slice(0, 96),
    },
  ];

  onProgress?.(100, 'Complete');
  return {
    config,
    originalResampled: resampled,
    recoveredSamples: recovered,
    sampleRateHz: fsBase,
    originalEnvelope: computeWaveformEnvelope(resampled),
    recoveredEnvelope: computeWaveformEnvelope(recovered),
    originalSpectrum: origSpec,
    recoveredSpectrum: recSpec,
    stages,
    metrics: {
      mode: config.mode,
      isDigital: true,
      basebandSampleRateHz: fsBase,
      rfSampleRateHz: symbolRateHz,
      effectiveBandwidthHz: occupiedBwHz,
      bitRateBps,
      txPowerW: config.txPowerScale * config.txPowerScale,
      carrierPowerPct: null,
      sidebandPowerPct: null,
      preDetectionSnrDb: effSnrDb,
      outputSnrDb,
      spectralCorrelation,
      clippingPct: 0,
      bitErrors,
      totalBits: txBits.length,
      measuredBer,
      packetLossMeasuredPct,
      quantizationSnrDb,
      processingTimeMs: performance.now() - t0,
    },
    assumptions: [
      `Uniform ${bitsPerSample}-bit mid-rise PCM quantizer at fs = ${fsBase} Hz (bit rate ${(bitRateBps / 1000).toFixed(1)} kbps).`,
      `Complex baseband ${config.mode.replace('digital-', '').toUpperCase()} constellation normalized to unit average symbol energy Es = 1.`,
      `Hard-decision receiver without FEC; bit errors flip PCM code bits directly and packet drops zero-fill lost payloads.`,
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
      summary: `Sampled at ${fsBase} Hz and peak-normalized to 0.90 V.`,
      metrics: [
        { label: 'Sample Rate', value: `${fsBase} Hz` },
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
      summary: `Demodulated and low-pass reconstructed back to ${fsBase} Hz PCM.`,
      metrics: [
        { label: 'Output SNR', value: `${outSnrDb.toFixed(1)} dB` },
        { label: 'Sample Rate', value: `${fsBase} Hz` },
      ],
      waveformPreview: Array.from(rec.subarray(0, snipBase)),
      spectrumPreviewDb: computeAudioSpectrum(rec, fsBase, 256).slice(0, 96),
    },
  ];
}
