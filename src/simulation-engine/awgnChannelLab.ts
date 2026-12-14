import {
  applyChannelAttenuation,
  attenuationDbToLinearGain,
  computeCalibratedSpectrumAndPsd,
  computeGaussianHistogram,
  generateBandLimitedAwgn,
  generateMessageVector,
  linearGainToAttenuationDb,
  modulateAnalogSignal,
  toDb,
  type Ch4ModulationScheme,
  type Ch4WaveformType,
  type NoiseHistogramBin,
  type SpectralAnalysisResult,
  type SsbSideband,
} from './analogNoiseCore';
import { computeMeanPower } from './signals';

export const BOLTZMANN_J_PER_K = 1.380649e-23;

export type AwgnBandwidthMode = 'auto' | 'manual';
export type AwgnNoiseInputMode = 'psd-sigma-snr' | 'thermal-ktb';
export type AttenuationInputMode = 'db' | 'linear';

export interface AwgnChannelLabConfig {
  // Message generator
  waveform: Ch4WaveformType;
  messageAmplitude: number; // V
  messageFreqHz: number; // Hz
  dcOffset: number; // V
  dutyCycle: number; // 0.1 - 0.9

  // Modulator
  scheme: Ch4ModulationScheme;
  carrierAmplitude: number; // A_c (V)
  carrierFreqHz: number; // f_c (Hz)
  amModulationIndex: number; // mu (allows > 1 for overmodulation)
  ssbSideband: SsbSideband;
  pmKpRadPerV: number; // k_p (rad/V)
  fmKfHzPerV: number; // k_f (Hz/V)

  // Attenuation (applied to s(t) BEFORE receiver noise)
  attenuationDb: number; // A_dB >= 0

  // AWGN Channel
  noiseInputMode: AwgnNoiseInputMode;
  twoSidedPsdWPerHz: number; // N_0 / 2 (W/Hz)
  bandwidthMode: AwgnBandwidthMode;
  manualBandwidthHz: number; // B_manual (Hz)
  temperatureK: number; // Thermal noise T (K)
  txReferencePowerDbm: number; // Physical calibration level for kTB mode (dBm)
  seed: number;
}

export interface AwgnChannelMeasurements {
  sampleRateHz: number;
  sampleCount: number;
  durationSec: number;

  // Message & Modulation metrics
  messageBandwidthHz: number;
  occupiedBandwidthHz: number;
  channelNoiseBandwidthHz: number;
  passbandLowHz: number;
  passbandHighHz: number;
  effectiveModIndex: number;
  isOvermodulated: boolean;
  peakFreqDeviationHz: number;
  peakPhaseDeviationRad: number;

  // Power metrics (Simulation units: W into 1-ohm reference)
  messagePowerTotalW: number;
  messagePowerAcW: number;
  transmittedSignalPowerW: number;
  attenuationDb: number;
  attenuationLinearGain: number;
  receivedSignalPowerW: number; // a^2 * P_s
  noiseVarianceTheoreticalW: number; // N_0 * B
  noiseVarianceMeasuredW: number;
  rawWhiteNoiseVarianceW: number;
  noiseMeanTheoreticalV: number;
  noiseMeanMeasuredV: number;
  totalReceivedPowerW: number; // E[r^2]

  // PSD & SNR metrics
  oneSidedN0WPerHz: number;
  twoSidedPsdWPerHz: number;
  preDetectionSnrTheoreticalLinear: number;
  preDetectionSnrTheoreticalDb: number;
  preDetectionSnrMeasuredLinear: number;
  preDetectionSnrMeasuredDb: number;

  // Thermal calibration metrics (P_n = k_B * T * B)
  thermalNoisePowerW: number;
  thermalNoisePowerDbm: number;
  thermalN0WPerHz: number;
  thermalRxSignalPowerDbm: number;
}

export interface AwgnChannelLabResult {
  config: AwgnChannelLabConfig;
  timeSec: number[];
  message: number[];
  transmitted: number[];
  attenuated: number[];
  noise: number[];
  rawWhiteNoise: number[];
  received: number[];
  instFreqHz: number[];
  instPhaseRad: number[];
  spectra: {
    message: SpectralAnalysisResult;
    transmitted: SpectralAnalysisResult;
    noise: SpectralAnalysisResult;
    received: SpectralAnalysisResult;
  };
  noiseHistogram: NoiseHistogramBin[];
  measurements: AwgnChannelMeasurements;
}

export function createDefaultAwgnChannelConfig(): AwgnChannelLabConfig {
  return {
    waveform: 'sine',
    messageAmplitude: 1.0,
    messageFreqHz: 50,
    dcOffset: 0,
    dutyCycle: 0.5,
    scheme: 'am',
    carrierAmplitude: 1.0,
    carrierFreqHz: 1200,
    amModulationIndex: 0.75,
    ssbSideband: 'usb',
    pmKpRadPerV: 1.5,
    fmKfHzPerV: 150,
    attenuationDb: 3,
    noiseInputMode: 'psd-sigma-snr',
    twoSidedPsdWPerHz: 4.0e-5,
    bandwidthMode: 'auto',
    manualBandwidthHz: 400,
    temperatureK: 290,
    txReferencePowerDbm: -124,
    seed: 1337,
  };
}

/**
 * Estimates message bandwidth W_m and modulated signal occupied bandwidth B_occ.
 */
export function estimateAwgnSignalBandwidths(config: AwgnChannelLabConfig): {
  messageBandwidthHz: number;
  occupiedBandwidthHz: number;
  peakFreqDeviationHz: number;
  peakPhaseDeviationRad: number;
} {
  let harmonicOrder = 1;
  if (config.waveform === 'triangle') harmonicOrder = 3;
  else if (config.waveform === 'square' || config.waveform === 'pulse') harmonicOrder = 5;

  const messageBandwidthHz = Math.max(10, config.messageFreqHz * harmonicOrder);
  const peakAcV = Math.max(1e-6, config.messageAmplitude);

  let occupiedBandwidthHz = 2 * messageBandwidthHz;
  let peakFreqDeviationHz = 0;
  let peakPhaseDeviationRad = 0;

  if (config.scheme === 'ssb') {
    occupiedBandwidthHz = messageBandwidthHz;
  } else if (config.scheme === 'fm') {
    peakFreqDeviationHz = Math.abs(config.fmKfHzPerV) * peakAcV;
    occupiedBandwidthHz = Math.max(2 * messageBandwidthHz, 2 * (peakFreqDeviationHz + messageBandwidthHz));
  } else if (config.scheme === 'pm') {
    peakPhaseDeviationRad = Math.abs(config.pmKpRadPerV) * peakAcV;
    peakFreqDeviationHz = peakPhaseDeviationRad * config.messageFreqHz;
    occupiedBandwidthHz = Math.max(2 * messageBandwidthHz, 2 * (peakFreqDeviationHz + messageBandwidthHz));
  }

  return {
    messageBandwidthHz,
    occupiedBandwidthHz,
    peakFreqDeviationHz,
    peakPhaseDeviationRad,
  };
}

export function resolveSamplingForAwgn(config: AwgnChannelLabConfig): {
  sampleRateHz: number;
  sampleCount: number;
} {
  const { occupiedBandwidthHz } = estimateAwgnSignalBandwidths(config);
  const maxInterestHz = Math.max(
    config.carrierFreqHz + occupiedBandwidthHz * 0.75,
    config.carrierFreqHz + config.manualBandwidthHz * 0.75
  );

  let sampleRateHz = 16384;
  if (maxInterestHz > 14000) sampleRateHz = 65536;
  else if (maxInterestHz > 6200) sampleRateHz = 32768;

  // Keep df = 4 Hz (0.25 s window) so spectral peaks & noise PSD integrate cleanly
  const sampleCount = Math.round(sampleRateHz / 4);
  return { sampleRateHz, sampleCount };
}

export function resolveChannelNoiseBandwidthHz(
  config: AwgnChannelLabConfig,
  nyquistHz: number
): number {
  const { occupiedBandwidthHz } = estimateAwgnSignalBandwidths(config);
  const rawBw =
    config.bandwidthMode === 'auto'
      ? Math.max(40, occupiedBandwidthHz)
      : Math.max(20, config.manualBandwidthHz);
  return Math.min(nyquistHz * 0.9, rawBw);
}

/**
 * Computes exact un-noised transmitted signal power P_s without running full noise/FFT stack,
 * enabling smooth coupled parameter updates for N0/2, sigma^2, and SNR(dB).
 */
export function computeTransmittedSignalStats(config: AwgnChannelLabConfig): {
  transmittedPowerW: number;
  receivedSignalPowerW: number;
  noiseBandwidthHz: number;
} {
  const { sampleRateHz, sampleCount } = resolveSamplingForAwgn(config);
  const msg = generateMessageVector(sampleCount, sampleRateHz, {
    waveform: config.waveform,
    amplitude: config.messageAmplitude,
    frequencyHz: config.messageFreqHz,
    dcOffset: config.dcOffset,
    dutyCycle: config.dutyCycle,
  });

  const amPeakRef = Math.max(1e-6, config.messageAmplitude);
  const mod = modulateAnalogSignal(msg.samples, {
    scheme: config.scheme,
    carrierAmplitude: config.carrierAmplitude,
    carrierFreqHz: config.carrierFreqHz,
    sampleRateHz,
    amKa: config.amModulationIndex / amPeakRef,
    ssbSideband: config.ssbSideband,
    pmKp: config.pmKpRadPerV,
    fmKf: config.fmKfHzPerV,
  });

  const transmittedPowerW = computeMeanPower(mod.transmitted);
  const gain = attenuationDbToLinearGain(config.attenuationDb);
  const receivedSignalPowerW = gain * gain * transmittedPowerW;
  const noiseBandwidthHz = resolveChannelNoiseBandwidthHz(config, sampleRateHz / 2);

  return { transmittedPowerW, receivedSignalPowerW, noiseBandwidthHz };
}

export function updateConfigFromTwoSidedPsd(
  config: AwgnChannelLabConfig,
  twoSidedPsdWPerHz: number
): AwgnChannelLabConfig {
  return {
    ...config,
    noiseInputMode: 'psd-sigma-snr',
    twoSidedPsdWPerHz: Math.max(1e-8, twoSidedPsdWPerHz),
  };
}

export function updateConfigFromNoiseVariance(
  config: AwgnChannelLabConfig,
  targetVarianceW: number
): AwgnChannelLabConfig {
  const { noiseBandwidthHz } = computeTransmittedSignalStats(config);
  const twoSidedPsd = Math.max(1e-8, targetVarianceW / (2 * Math.max(1, noiseBandwidthHz)));
  return {
    ...config,
    noiseInputMode: 'psd-sigma-snr',
    twoSidedPsdWPerHz: twoSidedPsd,
  };
}

export function updateConfigFromTargetSnrDb(
  config: AwgnChannelLabConfig,
  targetSnrDb: number
): AwgnChannelLabConfig {
  const { receivedSignalPowerW, noiseBandwidthHz } = computeTransmittedSignalStats(config);
  const targetSnrLinear = Math.pow(10, targetSnrDb / 10);
  const targetVariance = receivedSignalPowerW / Math.max(1e-9, targetSnrLinear);
  const twoSidedPsd = Math.max(1e-8, targetVariance / (2 * Math.max(1, noiseBandwidthHz)));
  return {
    ...config,
    noiseInputMode: 'psd-sigma-snr',
    twoSidedPsdWPerHz: twoSidedPsd,
  };
}

export function updateConfigFromAttenuationDb(
  config: AwgnChannelLabConfig,
  attenuationDb: number
): AwgnChannelLabConfig {
  return {
    ...config,
    attenuationDb: Math.min(40, Math.max(0, attenuationDb)),
  };
}

export function updateConfigFromLinearGain(
  config: AwgnChannelLabConfig,
  gainLinear: number
): AwgnChannelLabConfig {
  const clampedGain = Math.min(1, Math.max(0.01, gainLinear));
  return {
    ...config,
    attenuationDb: Number(linearGainToAttenuationDb(clampedGain).toFixed(2)),
  };
}

/**
 * Runs the complete Chapter 4 Part 1 AWGN communication chain:
 * Message m(t) -> Modulator s(t) -> Attenuation a*s(t) -> Band-limited AWGN n(t) -> Received r(t) = a*s(t) + n(t).
 */
export function runAwgnChannelLab(config: AwgnChannelLabConfig): AwgnChannelLabResult {
  const { sampleRateHz, sampleCount } = resolveSamplingForAwgn(config);
  const dt = 1 / sampleRateHz;
  const timeSec = Array.from({ length: sampleCount }, (_, i) => i * dt);

  // 1. Message generator
  const msg = generateMessageVector(sampleCount, sampleRateHz, {
    waveform: config.waveform,
    amplitude: config.messageAmplitude,
    frequencyHz: config.messageFreqHz,
    dcOffset: config.dcOffset,
    dutyCycle: config.dutyCycle,
  });

  // 2. Modulation
  const amPeakRef = Math.max(1e-6, config.messageAmplitude);
  const amKa = config.amModulationIndex / amPeakRef;
  const mod = modulateAnalogSignal(msg.samples, {
    scheme: config.scheme,
    carrierAmplitude: config.carrierAmplitude,
    carrierFreqHz: config.carrierFreqHz,
    sampleRateHz,
    amKa,
    ssbSideband: config.ssbSideband,
    pmKp: config.pmKpRadPerV,
    fmKf: config.fmKfHzPerV,
  });

  let minEnvelopeFactor = 1;
  if (config.scheme === 'am') {
    for (let i = 0; i < sampleCount; i++) {
      const envFactor = 1 + amKa * msg.samples[i];
      if (envFactor < minEnvelopeFactor) minEnvelopeFactor = envFactor;
    }
  }
  const isOvermodulated = config.scheme === 'am' && minEnvelopeFactor < 0;

  // 3. Channel attenuation applied strictly to s(t), NEVER to n(t)
  const gainLinear = attenuationDbToLinearGain(config.attenuationDb);
  const attenuated = applyChannelAttenuation(mod.transmitted, gainLinear);

  const transmittedSignalPowerW = computeMeanPower(mod.transmitted);
  const receivedSignalPowerW = gainLinear * gainLinear * transmittedSignalPowerW;

  // 4. Band-limited AWGN channel
  const bwInfo = estimateAwgnSignalBandwidths(config);
  const nyquistHz = sampleRateHz / 2;
  const channelNoiseBandwidthHz = resolveChannelNoiseBandwidthHz(config, nyquistHz);

  // Resolve effective one-sided N0 in simulation units (and thermal physical equivalents)
  const thermalN0WPerHz = BOLTZMANN_J_PER_K * Math.max(1, config.temperatureK);
  const thermalNoisePowerW = thermalN0WPerHz * channelNoiseBandwidthHz;
  const thermalNoisePowerDbm = 10 * Math.log10(Math.max(1e-30, thermalNoisePowerW * 1000));
  const thermalTxPowerW = Math.pow(10, (config.txReferencePowerDbm - 30) / 10);
  const thermalRxSignalPowerW = gainLinear * gainLinear * thermalTxPowerW;
  const thermalRxSignalPowerDbm =
    10 * Math.log10(Math.max(1e-30, thermalRxSignalPowerW * 1000));

  let effectiveOneSidedN0: number;
  if (config.noiseInputMode === 'thermal-ktb') {
    // Match physical thermal SNR (P_s,tx_phys / (kTB)) using fixed TX power reference so
    // noise power remains independent of channel attenuation a.
    const simNoisePowerFromThermal =
      transmittedSignalPowerW * (thermalNoisePowerW / Math.max(1e-30, thermalTxPowerW));
    effectiveOneSidedN0 = simNoisePowerFromThermal / Math.max(1, channelNoiseBandwidthHz);
  } else {
    effectiveOneSidedN0 = 2 * Math.max(0, config.twoSidedPsdWPerHz);
  }

  // Passband alignment: symmetric around f_c for AM/DSB-SC/PM/FM; single-sided for SSB
  const passbandRangeOverride =
    config.scheme === 'ssb'
      ? config.ssbSideband === 'usb'
        ? {
            lowHz: Math.max(0, config.carrierFreqHz),
            highHz: Math.min(nyquistHz, config.carrierFreqHz + channelNoiseBandwidthHz),
          }
        : {
            lowHz: Math.max(0, config.carrierFreqHz - channelNoiseBandwidthHz),
            highHz: Math.min(nyquistHz, config.carrierFreqHz),
          }
      : undefined;

  const awgn = generateBandLimitedAwgn({
    length: sampleCount,
    sampleRateHz,
    centerFreqHz: config.carrierFreqHz,
    bandwidthHz: channelNoiseBandwidthHz,
    oneSidedN0: effectiveOneSidedN0,
    seed: config.seed,
    passbandRangeOverride,
  });

  // 5. Received signal r(t) = a * s(t) + n(t)
  const received = new Array<number>(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    received[i] = attenuated[i] + awgn.bandLimited[i];
  }

  const totalReceivedPowerW = computeMeanPower(received);
  const rawWhiteNoiseVarianceW = computeMeanPower(awgn.rawWhite);

  const preDetectionSnrTheoreticalLinear =
    awgn.theoreticalVariance > 0
      ? receivedSignalPowerW / awgn.theoreticalVariance
      : Number.POSITIVE_INFINITY;
  const preDetectionSnrMeasuredLinear =
    awgn.measuredVariance > 0
      ? receivedSignalPowerW / awgn.measuredVariance
      : Number.POSITIVE_INFINITY;

  const effectiveModIndex =
    config.scheme === 'am'
      ? config.amModulationIndex
      : config.scheme === 'fm'
        ? bwInfo.peakFreqDeviationHz / Math.max(1e-6, config.messageFreqHz)
        : config.scheme === 'pm'
          ? bwInfo.peakPhaseDeviationRad
          : 1;

  return {
    config,
    timeSec,
    message: msg.samples,
    transmitted: mod.transmitted,
    attenuated,
    noise: awgn.bandLimited,
    rawWhiteNoise: awgn.rawWhite,
    received,
    instFreqHz: mod.instFreqHz,
    instPhaseRad: mod.instPhaseRad,
    spectra: {
      message: computeCalibratedSpectrumAndPsd(msg.samples, sampleRateHz),
      transmitted: computeCalibratedSpectrumAndPsd(mod.transmitted, sampleRateHz),
      noise: computeCalibratedSpectrumAndPsd(awgn.bandLimited, sampleRateHz),
      received: computeCalibratedSpectrumAndPsd(received, sampleRateHz),
    },
    noiseHistogram: computeGaussianHistogram(
      awgn.bandLimited,
      Math.max(1e-12, awgn.theoreticalVariance),
      31
    ),
    measurements: {
      sampleRateHz,
      sampleCount,
      durationSec: sampleCount / sampleRateHz,
      messageBandwidthHz: bwInfo.messageBandwidthHz,
      occupiedBandwidthHz: bwInfo.occupiedBandwidthHz,
      channelNoiseBandwidthHz: awgn.effectiveBandwidthHz,
      passbandLowHz: awgn.passbandLowHz,
      passbandHighHz: awgn.passbandHighHz,
      effectiveModIndex,
      isOvermodulated,
      peakFreqDeviationHz: bwInfo.peakFreqDeviationHz,
      peakPhaseDeviationRad: bwInfo.peakPhaseDeviationRad,
      messagePowerTotalW: msg.powerTotalW,
      messagePowerAcW: msg.powerAcW,
      transmittedSignalPowerW,
      attenuationDb: config.attenuationDb,
      attenuationLinearGain: gainLinear,
      receivedSignalPowerW,
      noiseVarianceTheoreticalW: awgn.theoreticalVariance,
      noiseVarianceMeasuredW: awgn.measuredVariance,
      rawWhiteNoiseVarianceW,
      noiseMeanTheoreticalV: 0,
      noiseMeanMeasuredV: awgn.measuredMean,
      totalReceivedPowerW,
      oneSidedN0WPerHz: effectiveOneSidedN0,
      twoSidedPsdWPerHz: effectiveOneSidedN0 / 2,
      preDetectionSnrTheoreticalLinear,
      preDetectionSnrTheoreticalDb: toDb(preDetectionSnrTheoreticalLinear, -60),
      preDetectionSnrMeasuredLinear,
      preDetectionSnrMeasuredDb: toDb(preDetectionSnrMeasuredLinear, -60),
      thermalNoisePowerW,
      thermalNoisePowerDbm,
      thermalN0WPerHz,
      thermalRxSignalPowerDbm,
    },
  };
}
