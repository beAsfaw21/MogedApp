import {
  applyLowPassFilterZeroPhase,
  computeCalibratedSpectrumAndPsd,
  demodulateAnalogSignal,
  generateBandLimitedAwgn,
  generateMessageVector,
  modulateAnalogSignal,
  toDb,
  type Ch4WaveformType,
  type SpectralAnalysisResult,
} from './analogNoiseCore';
import { fftInPlace } from './fourier';
import { computeMeanPower } from './signals';

export type TauPresetMode = '50us' | '75us' | 'custom';
export type ReceiverCaseId = 'A' | 'B' | 'C';
export type PreDeChannelBwMode = 'auto' | 'manual';

export interface FmPreDeEmphasisConfig {
  // Message signal generator
  waveform: Ch4WaveformType;
  messageAmplitude: number; // A_m (V)
  messageFreqHz: number; // f_m (Hz)
  dcOffset: number; // V
  dutyCycle: number; // [0.1, 0.9] for square / pulse

  // Pre-emphasis & de-emphasis filters
  preEmphasisEnabled: boolean;
  tauPreset: TauPresetMode;
  customTauUs: number; // microseconds (10..200)

  // FM modulation
  carrierAmplitude: number; // A_c (V)
  carrierFreqHz: number; // f_c (Hz)
  peakFreqDeviationHz: number; // nominal Delta f (Hz) at 1 V reference amplitude

  // Channel & receiver bandwidth
  twoSidedPsdWPerHz: number; // N_0 / 2 (W/Hz)
  channelBwMode: PreDeChannelBwMode;
  manualChannelBwHz: number; // Hz
  basebandBwHz: number; // W_bb (Hz) post-detection LPF cutoff
  seed: number;
}

export interface FilterCurvePoint {
  freqHz: number;
  hPeMag: number;
  hPeMagDb: number;
  hPePhaseDeg: number;
  hDeMag: number;
  hDeMagDb: number;
  hDePhaseDeg: number;
  hCompMag: number;
  hCompMagDb: number;
  hCompPhaseDeg: number;
}

export interface ImpulsePoint {
  timeUs: number;
  valuePerMs: number;
}

export interface NoisePsdComparisonPoint {
  freqHz: number;
  simBeforeWPerHz: number;
  simAfterWPerHz: number;
  theoryBeforeWPerHz: number;
  theoryAfterWPerHz: number;
}

export interface ReceiverCaseMetrics {
  caseId: ReceiverCaseId;
  title: string;
  subtitle: string;
  preDetectionSnrLinear: number;
  preDetectionSnrDb: number;
  postDetectionBeforeDeSnrDb: number;
  postDetectionSnrLinear: number;
  postDetectionSnrDb: number;
  recoveredMessagePowerW: number;
  outputNoisePowerW: number;
  snrImprovementVsADb: number;
  messageDistortionPct: number;
  theoreticalMessageGainMag: number;
}

export interface FmPreDeGuidedExperiment {
  id: string;
  number: number;
  title: string;
  objective: string;
  expectedObservation: string;
  focusCase: ReceiverCaseId | 'all';
  patch: Partial<FmPreDeEmphasisConfig>;
}

export interface FmPreDeEmphasisResult {
  config: FmPreDeEmphasisConfig;
  sampleRateHz: number;
  sampleCount: number;
  durationSec: number;
  timeSec: number[];

  // Time constants & cutoff
  tauUs: number;
  tauSec: number;
  cutoffFreqHz: number;

  // Baseband & pre-emphasized message signals
  messageOriginal: number[];
  messagePreEmphasized: number[];
  messageBasebandRef: number[];

  // Modulated FM signals & instantaneous frequencies
  fmSignalA: number[];
  fmSignalB: number[];
  instFreqAHz: number[];
  instFreqBHz: number[];

  // Identical channel AWGN realization
  channelNoise: number[];
  receivedFmA: number[];
  receivedFmB: number[];

  // Receiver outputs (3 cases)
  recoveredA: number[];
  recoveredB: number[];
  recoveredC: number[];
  noiseResidualA: number[];
  noiseResidualB: number[];
  noiseResidualC: number[];

  // Spectra
  spectra: {
    messageOriginal: SpectralAnalysisResult;
    messagePreEmphasized: SpectralAnalysisResult;
    fmA: SpectralAnalysisResult;
    fmB: SpectralAnalysisResult;
    recoveredA: SpectralAnalysisResult;
    recoveredB: SpectralAnalysisResult;
    recoveredC: SpectralAnalysisResult;
  };

  // Panel B filter curves
  filterCurves: FilterCurvePoint[];
  deEmphasisImpulse: ImpulsePoint[];

  // Panel C noise PSD & integrated power comparison
  noisePsdCurves: NoisePsdComparisonPoint[];
  integratedNoiseSimBeforeW: number;
  integratedNoiseSimAfterW: number;
  integratedNoiseTheoryBeforeW: number;
  integratedNoiseTheoryAfterW: number;
  theoreticalDeEmphasisGainDb: number;

  // Modulation & bandwidth readouts
  kfHzPerV: number;
  peakDevAHz: number;
  peakDevBHz: number;
  carsonBwAHz: number;
  carsonBwBHz: number;
  occupiedBw99AHz: number;
  occupiedBw99BHz: number;
  channelNoiseBwHz: number;
  channelNoisePowerW: number;

  // SNR comparison table
  cases: ReceiverCaseMetrics[];
  deltaSnrCMinusADb: number;
}

export const FM_PRE_DE_SAMPLE_RATE_HZ = 1_024_000;
export const FM_PRE_DE_SAMPLE_COUNT = 16_384;

export function resolveTauUs(config: Pick<FmPreDeEmphasisConfig, 'tauPreset' | 'customTauUs'>): number {
  if (config.tauPreset === '50us') return 50;
  if (config.tauPreset === '75us') return 75;
  return Math.min(250, Math.max(5, config.customTauUs));
}

export function createDefaultFmPreDeConfig(): FmPreDeEmphasisConfig {
  return {
    waveform: 'sine',
    messageAmplitude: 1.0,
    messageFreqHz: 5000,
    dcOffset: 0,
    dutyCycle: 0.5,
    preEmphasisEnabled: true,
    tauPreset: '75us',
    customTauUs: 75,
    carrierAmplitude: 1.0,
    carrierFreqHz: 240_000,
    peakFreqDeviationHz: 18_000,
    twoSidedPsdWPerHz: 1.2e-7,
    channelBwMode: 'auto',
    manualChannelBwHz: 100_000,
    basebandBwHz: 15_000,
    seed: 4242,
  };
}

export const FM_PRE_DE_EXPERIMENTS: FmPreDeGuidedExperiment[] = [
  {
    id: 'prede-exp-1',
    number: 1,
    title: '1. Enable & Disable Pre-Emphasis',
    objective:
      'Toggle pre-emphasis on vs. off at fm = 5 kHz (above f1 = 2.12 kHz) and inspect the message waveform and spectrum.',
    expectedObservation:
      'When enabled, pre-emphasis boosts the 5 kHz message by |H_pe(5 kHz)| ≈ 2.56× (+8.2 dB) and widens System B’s FM spectrum; disabling it collapses System B back to System A.',
    focusCase: 'all',
    patch: {
      ...createDefaultFmPreDeConfig(),
      waveform: 'sine',
      messageFreqHz: 5000,
      preEmphasisEnabled: true,
      tauPreset: '75us',
    },
  },
  {
    id: 'prede-exp-2',
    number: 2,
    title: '2. De-Emphasis Alone (Case B Distortion)',
    objective:
      'Isolate Case B (de-emphasis without pre-emphasis) on a 6 kHz tone or triangle wave to observe both noise reduction and message attenuation.',
    expectedObservation:
      'High-frequency noise drops sharply, but the 6 kHz wanted message also shrinks by 1/√(1+(6/2.12)²) ≈ 0.33× (−9.5 dB), producing heavy spectral distortion.',
    focusCase: 'B',
    patch: {
      ...createDefaultFmPreDeConfig(),
      waveform: 'triangle',
      messageFreqHz: 3500,
      preEmphasisEnabled: true,
      tauPreset: '75us',
    },
  },
  {
    id: 'prede-exp-3',
    number: 3,
    title: '3. Matched Pre- & De-Emphasis Restoration',
    objective:
      'Compare Case C (matched τ = 75 μs pre-emphasis + de-emphasis) against Case A and Case B.',
    expectedObservation:
      'Because H_pe(f)·H_de(f) = 1, Case C restores full original amplitude and waveform shape while suppressing high-frequency discriminator hiss.',
    focusCase: 'C',
    patch: {
      ...createDefaultFmPreDeConfig(),
      waveform: 'sine',
      messageFreqHz: 6000,
      preEmphasisEnabled: true,
      tauPreset: '75us',
    },
  },
  {
    id: 'prede-exp-4',
    number: 4,
    title: '4. Compare 50 μs (EU) vs. 75 μs (NA)',
    objective:
      'Switch between 50 μs (f1 ≈ 3.18 kHz) and 75 μs (f1 ≈ 2.12 kHz) to compare cutoff frequency, noise reduction, and pre-emphasized FM bandwidth.',
    expectedObservation:
      '75 μs starts boosting earlier (2.12 kHz) and delivers ~2.7 dB more de-emphasis noise reduction than 50 μs, at the cost of wider high-frequency FM deviation.',
    focusCase: 'all',
    patch: {
      ...createDefaultFmPreDeConfig(),
      waveform: 'sine',
      messageFreqHz: 5000,
      tauPreset: '50us',
    },
  },
  {
    id: 'prede-exp-5',
    number: 5,
    title: '5. Increase Message Frequency (fm = 9 kHz)',
    objective:
      'Raise fm to 9 kHz and observe how pre-emphasis boost, FM Carson bandwidth, Case B attenuation, and Case C SNR evolve.',
    expectedObservation:
      'At 9 kHz (≫ f1), |H_pe| exceeds 4.3×, widening FM deviation in System B while Case B collapses to 23% message amplitude and Case C holds full signal fidelity.',
    focusCase: 'all',
    patch: {
      ...createDefaultFmPreDeConfig(),
      waveform: 'sine',
      messageFreqHz: 9000,
      peakFreqDeviationHz: 14_000,
      basebandBwHz: 15_000,
      tauPreset: '75us',
    },
  },
  {
    id: 'prede-exp-6',
    number: 6,
    title: '6. Elevated Channel Noise Inspection',
    objective:
      'Increase channel noise PSD N0/2 to 2.0×10⁻⁷ W/Hz and compare recovered waveform clarity across Cases A, B, and C.',
    expectedObservation:
      'Case A exhibits strong high-frequency fuzz on the recovered wave; Case C preserves clean waveform tracking with > +12 dB output SNR gain.',
    focusCase: 'all',
    patch: {
      ...createDefaultFmPreDeConfig(),
      waveform: 'sine',
      messageFreqHz: 4500,
      twoSidedPsdWPerHz: 2.0e-7,
      tauPreset: '75us',
    },
  },
  {
    id: 'prede-exp-7',
    number: 7,
    title: '7. Vary FM Frequency Deviation (Δf = 35 kHz)',
    objective:
      'Increase nominal FM frequency deviation from 18 kHz to 35 kHz and observe bandwidth expansion alongside post-detection SNR.',
    expectedObservation:
      'Raising Δf lifts baseline SNR_post across all three cases (~+5.8 dB) and widens Carson bandwidth, while matched de-emphasis still adds the full +13.2 dB ΔSNR bonus.',
    focusCase: 'all',
    patch: {
      ...createDefaultFmPreDeConfig(),
      waveform: 'sine',
      messageFreqHz: 5000,
      peakFreqDeviationHz: 35_000,
      tauPreset: '75us',
    },
  },
  {
    id: 'prede-exp-8',
    number: 8,
    title: '8. Compare All Three Receiver Cases (Square Wave)',
    objective:
      'Drive both systems with a 2 kHz square wave so harmonics span both below and above f1 = 2.12 kHz.',
    expectedObservation:
      'Pre-emphasis spikes square transitions before modulation; Case B rounds/attenuates edges due to uncompensated low-pass de-emphasis, while Case C restores crisp square edges cleanly.',
    focusCase: 'all',
    patch: {
      ...createDefaultFmPreDeConfig(),
      waveform: 'square',
      messageFreqHz: 2000,
      peakFreqDeviationHz: 15_000,
      tauPreset: '75us',
    },
  },
  {
    id: 'prede-exp-9',
    number: 9,
    title: '9. Simulated vs. Theoretical Noise Spectra',
    objective:
      'Inspect Panel C’s noise PSD graph comparing simulated demodulator noise against analytical f² and f²/(1+(2πfτ)²) laws.',
    expectedObservation:
      'Before de-emphasis, simulated demodulator noise rises parabolically as f²; after de-emphasis, the spectrum flattens above f1 ≈ 2.12 kHz.',
    focusCase: 'A',
    patch: {
      ...createDefaultFmPreDeConfig(),
      waveform: 'sine',
      messageFreqHz: 4000,
      twoSidedPsdWPerHz: 1.5e-7,
      tauPreset: '75us',
    },
  },
  {
    id: 'prede-exp-10',
    number: 10,
    title: '10. Measure Net SNR Improvement ΔSNR',
    objective:
      'Quantify ΔSNR = SNR_post,C − SNR_post,A across identical channel noise realizations and verify against theoretical de-emphasis gain.',
    expectedObservation:
      'Pre-detection SNR stays nearly identical between System A and System B, while post-detection SNR improves by ΔSNR ≈ +13 dB (75 μs, W = 15 kHz).',
    focusCase: 'C',
    patch: {
      ...createDefaultFmPreDeConfig(),
      waveform: 'sine',
      messageFreqHz: 5000,
      twoSidedPsdWPerHz: 1.2e-7,
      tauPreset: '75us',
      basebandBwHz: 15_000,
    },
  },
];

/**
 * Applies first-order pre-emphasis H_pe(f) = 1 + j*2*pi*f*tau in the exact frequency domain,
 * optionally band-limiting strictly above passbandLimitHz (> basebandBwHz) to prevent discrete-step
 * Dirac aliasing on discontinuous square/pulse waveforms.
 */
export function applyPreEmphasisFilter(
  signal: readonly number[],
  sampleRateHz: number,
  tauSec: number,
  passbandLimitHz?: number
): number[] {
  const n = signal.length;
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  for (let i = 0; i < n; i++) re[i] = signal[i];

  fftInPlace(re, im, false);
  const half = n >> 1;
  const df = sampleRateHz / n;
  const nyquist = sampleRateHz / 2;

  for (let k = 0; k < n; k++) {
    const signedFreq = k <= half ? k * df : (k - n) * df;
    const absFreq = Math.abs(signedFreq);

    if (passbandLimitHz !== undefined && absFreq > passbandLimitHz) {
      re[k] = 0;
      im[k] = 0;
      continue;
    }
    if (k === half && nyquist > 0) {
      // Keep Nyquist bin real
      continue;
    }

    // H_pe(f) = 1 + j * 2 * pi * f * tau
    const imagPart = 2 * Math.PI * signedFreq * tauSec;
    const r = re[k];
    const i = im[k];
    re[k] = r - i * imagPart;
    im[k] = r * imagPart + i;
  }

  fftInPlace(re, im, true);
  return Array.from(re);
}

/**
 * Applies first-order de-emphasis H_de(f) = 1 / (1 + j*2*pi*f*tau) in the exact frequency domain.
 */
export function applyDeEmphasisFilter(
  signal: readonly number[],
  sampleRateHz: number,
  tauSec: number
): number[] {
  const n = signal.length;
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  for (let i = 0; i < n; i++) re[i] = signal[i];

  fftInPlace(re, im, false);
  const half = n >> 1;
  const df = sampleRateHz / n;

  for (let k = 0; k < n; k++) {
    const signedFreq = k <= half ? k * df : (k - n) * df;
    const wTau = 2 * Math.PI * signedFreq * tauSec;
    if (k === half) {
      const magDen = 1 + wTau * wTau;
      re[k] = re[k] / Math.sqrt(magDen);
      im[k] = 0;
      continue;
    }
    // 1 / (1 + j*w*tau) = (1 - j*w*tau) / (1 + (w*tau)^2)
    const denom = 1 + wTau * wTau;
    const hr = 1 / denom;
    const hi = -wTau / denom;
    const r = re[k];
    const i = im[k];
    re[k] = r * hr - i * hi;
    im[k] = r * hi + i * hr;
  }

  fftInPlace(re, im, true);
  return Array.from(re);
}

function sliceInteriorAc(
  arr: readonly number[],
  trimSamples: number
): { ac: number[]; mean: number; variance: number } {
  const start = Math.min(trimSamples, Math.floor(arr.length * 0.1));
  const end = Math.max(start + 1, arr.length - start);
  const count = end - start;
  let sum = 0;
  for (let i = start; i < end; i++) sum += arr[i];
  const mean = sum / count;
  const ac = new Array<number>(count);
  let sq = 0;
  for (let i = start; i < end; i++) {
    const v = arr[i] - mean;
    ac[i - start] = v;
    sq += v * v;
  }
  return { ac, mean, variance: sq / count };
}

function measure99OccupiedBwHz(
  spec: SpectralAnalysisResult,
  carrierFreqHz: number,
  maxHalfSpanHz: number
): number {
  const freqs = spec.singleSidedFreqs;
  const psd = spec.singleSidedPsdWPerHz;
  let totalPower = 0;
  const binPowers: Array<{ offset: number; power: number }> = [];

  for (let i = 0; i < freqs.length; i++) {
    const offset = Math.abs(freqs[i] - carrierFreqHz);
    if (offset <= maxHalfSpanHz) {
      const p = psd[i] * spec.dfHz;
      totalPower += p;
      binPowers.push({ offset, power: p });
    }
  }

  if (totalPower <= 0) return 0;
  binPowers.sort((a, b) => a.offset - b.offset);

  let accum = 0;
  const target = 0.99 * totalPower;
  for (const b of binPowers) {
    accum += b.power;
    if (accum >= target) {
      return 2 * b.offset;
    }
  }
  return 2 * maxHalfSpanHz;
}

function smoothPsdInBand(
  freqs: readonly number[],
  psd: readonly number[],
  maxFreqHz: number,
  numBinsOut = 32
): Array<{ freqHz: number; value: number }> {
  const inBandIdx: number[] = [];
  for (let i = 0; i < freqs.length; i++) {
    if (freqs[i] > 0 && freqs[i] <= maxFreqHz) {
      inBandIdx.push(i);
    }
  }
  if (inBandIdx.length === 0) return [];

  const step = Math.max(1, Math.floor(inBandIdx.length / numBinsOut));
  const out: Array<{ freqHz: number; value: number }> = [];

  for (let s = 0; s < inBandIdx.length; s += step) {
    const end = Math.min(inBandIdx.length, s + step);
    let fSum = 0;
    let pSum = 0;
    const cnt = end - s;
    for (let j = s; j < end; j++) {
      const idx = inBandIdx[j];
      fSum += freqs[idx];
      pSum += psd[idx];
    }
    out.push({
      freqHz: fSum / cnt,
      value: pSum / cnt,
    });
  }
  return out;
}

export function runFmPreDeEmphasisLab(
  config: FmPreDeEmphasisConfig
): FmPreDeEmphasisResult {
  const sampleRateHz = FM_PRE_DE_SAMPLE_RATE_HZ;
  const sampleCount = FM_PRE_DE_SAMPLE_COUNT;
  const dt = 1 / sampleRateHz;
  const durationSec = sampleCount * dt;
  const timeSec = new Array<number>(sampleCount);
  for (let i = 0; i < sampleCount; i++) timeSec[i] = i * dt;

  const tauUs = resolveTauUs(config);
  const tauSec = tauUs * 1e-6;
  const cutoffFreqHz = 1 / (2 * Math.PI * tauSec);

  // Ensure baseband cutoff covers at least the fundamental tone
  const basebandBwHz = Math.max(config.basebandBwHz, config.messageFreqHz * 1.15);

  // 1. Generate original message signal (reusing shared Ch4 generator)
  const msgVec = generateMessageVector(sampleCount, sampleRateHz, {
    waveform: config.waveform,
    amplitude: config.messageAmplitude,
    frequencyHz: config.messageFreqHz,
    dcOffset: config.dcOffset,
    dutyCycle: config.dutyCycle,
  });
  const messageOriginal = msgVec.samples;

  // Band-limit discontinuous edges slightly above audio band for modulation safety
  // while keeping pure tones 100% untouched.
  const txBasebandCapHz = Math.min(
    sampleRateHz * 0.12,
    Math.max(26_000, basebandBwHz * 1.6, config.messageFreqHz * 3)
  );
  const messageSourceTx =
    config.waveform === 'sine'
      ? messageOriginal
      : applyLowPassFilterZeroPhase(messageOriginal, sampleRateHz, txBasebandCapHz);

  // 2. Apply Pre-emphasis filter H_pe(f) = 1 + j*2*pi*f*tau (when enabled)
  const messagePreEmphasized = config.preEmphasisEnabled
    ? applyPreEmphasisFilter(messageSourceTx, sampleRateHz, tauSec, txBasebandCapHz)
    : [...messageSourceTx];

  // 3. FM Modulation (System A uses original message; System B uses pre-emphasized message)
  // Nominal kf is normalized to 1 V reference so changing Am changes deviation naturally
  const kfHzPerV = config.peakFreqDeviationHz;
  const modA = modulateAnalogSignal(messageSourceTx, {
    scheme: 'fm',
    carrierAmplitude: config.carrierAmplitude,
    carrierFreqHz: config.carrierFreqHz,
    sampleRateHz,
    amKa: 0.75,
    ssbSideband: 'usb',
    pmKp: 1,
    fmKf: kfHzPerV,
  });
  const modB = modulateAnalogSignal(messagePreEmphasized, {
    scheme: 'fm',
    carrierAmplitude: config.carrierAmplitude,
    carrierFreqHz: config.carrierFreqHz,
    sampleRateHz,
    amKa: 0.75,
    ssbSideband: 'usb',
    pmKp: 1,
    fmKf: kfHzPerV,
  });

  // Compute AC peak deviations & Carson bandwidths (do NOT assume identical bandwidths!)
  const acA = sliceInteriorAc(messageSourceTx, 64).ac;
  const acB = sliceInteriorAc(messagePreEmphasized, 64).ac;
  let peakAbsA = 0;
  let peakAbsB = 0;
  for (let i = 0; i < acA.length; i++) {
    const a = Math.abs(acA[i]);
    if (a > peakAbsA) peakAbsA = a;
  }
  for (let i = 0; i < acB.length; i++) {
    const b = Math.abs(acB[i]);
    if (b > peakAbsB) peakAbsB = b;
  }
  const peakDevAHz = kfHzPerV * peakAbsA;
  const peakDevBHz = kfHzPerV * peakAbsB;

  const effectiveMsgBwForCarson =
    config.waveform === 'sine'
      ? config.messageFreqHz
      : Math.min(basebandBwHz, msgVec.effectiveBandwidthHz);

  const carsonBwAHz = 2 * (peakDevAHz + effectiveMsgBwForCarson);
  const carsonBwBHz = 2 * (peakDevBHz + effectiveMsgBwForCarson);

  // 4. Channel bandwidth & identical band-limited AWGN realization
  const maxSafeHalfChannel = Math.max(
    15_000,
    Math.min(config.carrierFreqHz - 10_000, sampleRateHz / 2 - config.carrierFreqHz - 10_000)
  );
  const autoChannelBwHz = Math.min(
    2 * maxSafeHalfChannel,
    Math.max(50_000, carsonBwAHz, carsonBwBHz)
  );
  const channelNoiseBwHz =
    config.channelBwMode === 'manual'
      ? Math.min(2 * maxSafeHalfChannel, Math.max(25_000, config.manualChannelBwHz))
      : autoChannelBwHz;

  const oneSidedN0 = 2 * Math.max(0, config.twoSidedPsdWPerHz);
  const awgn = generateBandLimitedAwgn({
    length: sampleCount,
    sampleRateHz,
    centerFreqHz: config.carrierFreqHz,
    bandwidthHz: channelNoiseBwHz,
    oneSidedN0,
    seed: config.seed,
  });
  const channelNoise = awgn.bandLimited;

  const receivedFmA = new Array<number>(sampleCount);
  const receivedFmB = new Array<number>(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    receivedFmA[i] = modA.transmitted[i] + channelNoise[i];
    receivedFmB[i] = modB.transmitted[i] + channelNoise[i];
  }

  // 5. Demodulate clean & noisy FM signals (reusing shared FM quadrature discriminator)
  const scaleInvKf = 1 / Math.max(1e-6, kfHzPerV);
  const demodCleanA = demodulateAnalogSignal(modA.transmitted, {
    scheme: 'fm',
    carrierFreqHz: config.carrierFreqHz,
    sampleRateHz,
    basebandCutoffHz: basebandBwHz,
  }).map((v) => v * scaleInvKf);

  const demodNoisyA = demodulateAnalogSignal(receivedFmA, {
    scheme: 'fm',
    carrierFreqHz: config.carrierFreqHz,
    sampleRateHz,
    basebandCutoffHz: basebandBwHz,
  }).map((v) => v * scaleInvKf);

  const demodCleanB = demodulateAnalogSignal(modB.transmitted, {
    scheme: 'fm',
    carrierFreqHz: config.carrierFreqHz,
    sampleRateHz,
    basebandCutoffHz: basebandBwHz,
  }).map((v) => v * scaleInvKf);

  const demodNoisyB = demodulateAnalogSignal(receivedFmB, {
    scheme: 'fm',
    carrierFreqHz: config.carrierFreqHz,
    sampleRateHz,
    basebandCutoffHz: basebandBwHz,
  }).map((v) => v * scaleInvKf);

  // 6. Construct the three receiver cases:
  //    Case A: Neither pre-emphasis nor de-emphasis
  //    Case B: De-emphasis without pre-emphasis
  //    Case C: Matched pre-emphasis + de-emphasis
  const cleanA = demodCleanA;
  const noisyA = demodNoisyA;

  const cleanB = applyDeEmphasisFilter(demodCleanA, sampleRateHz, tauSec);
  const noisyB = applyDeEmphasisFilter(demodNoisyA, sampleRateHz, tauSec);

  const cleanC = applyDeEmphasisFilter(demodCleanB, sampleRateHz, tauSec);
  const noisyC = applyDeEmphasisFilter(demodNoisyB, sampleRateHz, tauSec);

  // Exact noise residuals per case (for PSD & power measurement)
  const noiseResidualA = new Array<number>(sampleCount);
  const noiseResidualB = new Array<number>(sampleCount);
  const noiseResidualC = new Array<number>(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    noiseResidualA[i] = noisyA[i] - cleanA[i];
    noiseResidualB[i] = noisyB[i] - cleanB[i];
    noiseResidualC[i] = noisyC[i] - cleanC[i];
  }

  // Reference clean message inside baseband bandwidth aligned with trapezoidal FM phase integral
  const messageBandLimited = applyLowPassFilterZeroPhase(
    messageSourceTx,
    sampleRateHz,
    basebandBwHz
  );
  const messageBasebandRef = new Array<number>(sampleCount);
  messageBasebandRef[0] = messageBandLimited[0];
  for (let i = 1; i < sampleCount; i++) {
    messageBasebandRef[i] = 0.5 * (messageBandLimited[i - 1] + messageBandLimited[i]);
  }

  // Steady-state interior window (remove 5% edges to avoid circular boundary transients)
  const trim = Math.floor(sampleCount * 0.05);
  const refAc = sliceInteriorAc(messageBasebandRef, trim);
  const refPower = Math.max(1e-12, refAc.variance);

  const psA = computeMeanPower(modA.transmitted);
  const psB = computeMeanPower(modB.transmitted);
  const pnChannel = Math.max(1e-18, awgn.measuredVariance);

  const preSnrALinear = psA / pnChannel;
  const preSnrBLinear = psB / pnChannel;

  const evalCase = (
    caseId: ReceiverCaseId,
    title: string,
    subtitle: string,
    cleanOut: readonly number[],
    noiseOut: readonly number[],
    preSnrLinear: number,
    postBeforeDeDb: number,
    theoGainMag: number
  ): ReceiverCaseMetrics => {
    const sigAc = sliceInteriorAc(cleanOut, trim);
    const nAc = sliceInteriorAc(noiseOut, trim);
    const sigPower = Math.max(1e-15, sigAc.variance);
    const noisePower = Math.max(1e-18, nAc.variance);
    const postSnrLinear = sigPower / noisePower;
    const postSnrDb = toDb(postSnrLinear, -60);

    // RMS distortion relative to original band-limited baseband message
    let errSq = 0;
    for (let i = 0; i < refAc.ac.length; i++) {
      const diff = sigAc.ac[i] - refAc.ac[i];
      errSq += diff * diff;
    }
    const rmsDistortionPct = 100 * Math.sqrt(errSq / (refAc.ac.length * refPower));

    return {
      caseId,
      title,
      subtitle,
      preDetectionSnrLinear: preSnrLinear,
      preDetectionSnrDb: toDb(preSnrLinear, -60),
      postDetectionBeforeDeSnrDb: postBeforeDeDb,
      postDetectionSnrLinear: postSnrLinear,
      postDetectionSnrDb: postSnrDb,
      recoveredMessagePowerW: sigPower,
      outputNoisePowerW: noisePower,
      snrImprovementVsADb: 0,
      messageDistortionPct: rmsDistortionPct,
      theoreticalMessageGainMag: theoGainMag,
    };
  };

  // Pre-compute post-detection SNR before de-emphasis for System A and System B
  const postBeforeDeA = toDb(
    Math.max(1e-15, sliceInteriorAc(demodCleanA, trim).variance) /
      Math.max(1e-18, sliceInteriorAc(noiseResidualA, trim).variance),
    -60
  );
  const noiseBeforeDeB = demodNoisyB.map((v, i) => v - demodCleanB[i]);
  const postBeforeDeB = toDb(
    Math.max(1e-15, sliceInteriorAc(demodCleanB, trim).variance) /
      Math.max(1e-18, sliceInteriorAc(noiseBeforeDeB, trim).variance),
    -60
  );

  const fRatio = config.messageFreqHz / cutoffFreqHz;
  const hDeToneMag = 1 / Math.sqrt(1 + fRatio * fRatio);
  const hPeToneMag = config.preEmphasisEnabled ? Math.sqrt(1 + fRatio * fRatio) : 1;

  const caseA = evalCase(
    'A',
    'Case A · Conventional FM',
    'No pre-emphasis, no de-emphasis',
    cleanA,
    noiseResidualA,
    preSnrALinear,
    postBeforeDeA,
    1.0
  );
  const caseB = evalCase(
    'B',
    'Case B · De-emphasis Only',
    'No pre-emphasis, de-emphasis applied',
    cleanB,
    noiseResidualB,
    preSnrALinear,
    postBeforeDeA,
    hDeToneMag
  );
  const caseC = evalCase(
    'C',
    config.preEmphasisEnabled
      ? 'Case C · Matched Pre + De-emphasis'
      : 'Case C · Pre-emphasis Bypassed + De-emphasis',
    config.preEmphasisEnabled
      ? 'Matched H_pe(f)·H_de(f) = 1'
      : 'Pre-emphasis OFF → behaves like Case B',
    cleanC,
    noiseResidualC,
    preSnrBLinear,
    postBeforeDeB,
    hPeToneMag * hDeToneMag
  );

  caseB.snrImprovementVsADb = caseB.postDetectionSnrDb - caseA.postDetectionSnrDb;
  caseC.snrImprovementVsADb = caseC.postDetectionSnrDb - caseA.postDetectionSnrDb;

  // 7. Compute calibrated spectra for Panels A and C
  const specMsgOrig = computeCalibratedSpectrumAndPsd(messageSourceTx, sampleRateHz);
  const specMsgPe = computeCalibratedSpectrumAndPsd(messagePreEmphasized, sampleRateHz);
  const specFmA = computeCalibratedSpectrumAndPsd(modA.transmitted, sampleRateHz);
  const specFmB = computeCalibratedSpectrumAndPsd(modB.transmitted, sampleRateHz);
  const specRecA = computeCalibratedSpectrumAndPsd(noisyA, sampleRateHz);
  const specRecB = computeCalibratedSpectrumAndPsd(noisyB, sampleRateHz);
  const specRecC = computeCalibratedSpectrumAndPsd(noisyC, sampleRateHz);

  const occupiedBw99AHz = measure99OccupiedBwHz(specFmA, config.carrierFreqHz, maxSafeHalfChannel);
  const occupiedBw99BHz = measure99OccupiedBwHz(specFmB, config.carrierFreqHz, maxSafeHalfChannel);

  // 8. Panel B: Filter magnitude, phase, complementary response, and impulse response
  const filterMaxFreqHz = Math.max(20_000, Math.round(basebandBwHz * 1.4));
  const filterCurves: FilterCurvePoint[] = [];
  const curveSteps = 96;
  for (let i = 0; i <= curveSteps; i++) {
    const f = (i / curveSteps) * filterMaxFreqHz;
    const ratio = f / cutoffFreqHz;
    const magPe = Math.sqrt(1 + ratio * ratio);
    const magDe = 1 / magPe;
    const phasePeDeg = (Math.atan(ratio) * 180) / Math.PI;
    const phaseDeDeg = -phasePeDeg;
    const compMag = magPe * magDe; // = 1 identically
    filterCurves.push({
      freqHz: f,
      hPeMag: magPe,
      hPeMagDb: 20 * Math.log10(magPe),
      hPePhaseDeg: phasePeDeg,
      hDeMag: magDe,
      hDeMagDb: 20 * Math.log10(magDe),
      hDePhaseDeg: phaseDeDeg,
      hCompMag: compMag,
      hCompMagDb: 20 * Math.log10(compMag),
      hCompPhaseDeg: phasePeDeg + phaseDeDeg,
    });
  }

  const deEmphasisImpulse: ImpulsePoint[] = [];
  const impMaxUs = Math.max(250, tauUs * 5);
  for (let i = 0; i <= 80; i++) {
    const tUs = (i / 80) * impMaxUs;
    const tSec = tUs * 1e-6;
    // h_de(t) = (1 / tau) * exp(-t / tau), scaled in ms^-1 for clean axis numbers
    const valPerMs = (1e-3 / tauSec) * Math.exp(-tSec / tauSec);
    deEmphasisImpulse.push({ timeUs: tUs, valuePerMs: valPerMs });
  }

  // 9. Panel C: Noise PSD analysis (before & after de-emphasis, simulated & theoretical)
  // Use centered power-of-2 interior window (N/2 = 8192) to satisfy radix-2 FFT and avoid edge transients.
  const psdWindowLen = sampleCount >> 1;
  const psdStart = (sampleCount - psdWindowLen) >> 1;
  const specNoiseBefore = computeCalibratedSpectrumAndPsd(
    noiseResidualA.slice(psdStart, psdStart + psdWindowLen),
    sampleRateHz
  );
  const specNoiseAfter = computeCalibratedSpectrumAndPsd(
    noiseResidualC.slice(psdStart, psdStart + psdWindowLen),
    sampleRateHz
  );

  const smoothBefore = smoothPsdInBand(
    specNoiseBefore.singleSidedFreqs,
    specNoiseBefore.singleSidedPsdWPerHz,
    basebandBwHz,
    30
  );
  const smoothAfter = smoothPsdInBand(
    specNoiseAfter.singleSidedFreqs,
    specNoiseAfter.singleSidedPsdWPerHz,
    basebandBwHz,
    30
  );

  const acSq = config.carrierAmplitude * config.carrierAmplitude;
  const kfSq = kfHzPerV * kfHzPerV;
  const theoPrefactor = (2 * oneSidedN0) / Math.max(1e-12, acSq * kfSq);

  const noisePsdCurves: NoisePsdComparisonPoint[] = smoothBefore.map((pt, idx) => {
    const f = pt.freqHz;
    const theoryBefore = theoPrefactor * f * f;
    const denom = 1 + Math.pow(f / cutoffFreqHz, 2);
    const theoryAfter = theoryBefore / denom;
    return {
      freqHz: f,
      simBeforeWPerHz: pt.value,
      simAfterWPerHz: smoothAfter[idx]?.value ?? pt.value / denom,
      theoryBeforeWPerHz: theoryBefore,
      theoryAfterWPerHz: theoryAfter,
    };
  });

  // Integrated noise power before & after de-emphasis
  const wOverF1 = basebandBwHz / cutoffFreqHz;
  const integratedNoiseTheoryBeforeW =
    (theoPrefactor * Math.pow(basebandBwHz, 3)) / 3;
  const integratedNoiseTheoryAfterW =
    theoPrefactor * Math.pow(cutoffFreqHz, 3) * (wOverF1 - Math.atan(wOverF1));
  const theoreticalDeEmphasisGainDb = toDb(
    integratedNoiseTheoryBeforeW / Math.max(1e-24, integratedNoiseTheoryAfterW),
    0
  );

  return {
    config: { ...config, basebandBwHz },
    sampleRateHz,
    sampleCount,
    durationSec,
    timeSec,
    tauUs,
    tauSec,
    cutoffFreqHz,
    messageOriginal,
    messagePreEmphasized,
    messageBasebandRef,
    fmSignalA: modA.transmitted,
    fmSignalB: modB.transmitted,
    instFreqAHz: modA.instFreqHz,
    instFreqBHz: modB.instFreqHz,
    channelNoise,
    receivedFmA,
    receivedFmB,
    recoveredA: noisyA,
    recoveredB: noisyB,
    recoveredC: noisyC,
    noiseResidualA,
    noiseResidualB,
    noiseResidualC,
    spectra: {
      messageOriginal: specMsgOrig,
      messagePreEmphasized: specMsgPe,
      fmA: specFmA,
      fmB: specFmB,
      recoveredA: specRecA,
      recoveredB: specRecB,
      recoveredC: specRecC,
    },
    filterCurves,
    deEmphasisImpulse,
    noisePsdCurves,
    integratedNoiseSimBeforeW: caseA.outputNoisePowerW,
    integratedNoiseSimAfterW: caseC.outputNoisePowerW,
    integratedNoiseTheoryBeforeW,
    integratedNoiseTheoryAfterW,
    theoreticalDeEmphasisGainDb,
    kfHzPerV,
    peakDevAHz,
    peakDevBHz,
    carsonBwAHz,
    carsonBwBHz,
    occupiedBw99AHz,
    occupiedBw99BHz,
    channelNoiseBwHz,
    channelNoisePowerW: awgn.measuredVariance,
    cases: [caseA, caseB, caseC],
    deltaSnrCMinusADb: caseC.postDetectionSnrDb - caseA.postDetectionSnrDb,
  };
}
