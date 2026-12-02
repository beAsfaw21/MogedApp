import type { SimulationConfig, SimulationResult, TimeSample } from '../types/simulation';
import { applyIdealLowPassFilter, buildSpectrumComparison } from './fourier';
import { computeAnalyticAndComplexEnvelope } from './hilbert';
import {
  besselJ,
  computeCarsonBandwidth,
  demodulateSignal,
  modulateSignalCalibrated,
} from './modulation';
import {
  computeMeanPower,
  generateAwgn,
  generateFourierPartialSum,
  generateSignalSample,
} from './signals';

export function createDefaultSimulationConfig(): SimulationConfig {
  return {
    sampleRateHz: 8192,
    sampleCount: 1024,
    noiseSeed: 42,
    source: {
      waveform: 'sine',
      amplitude: 1.0,
      frequencyHz: 40,
      phaseDeg: 0,
      dutyCycle: 0.5,
      dcOffset: 0,
      harmonicsCount: 7,
    },
    txRx: {
      modulation: 'am',
      carrierFrequencyHz: 640,
      carrierAmplitude: 1.0,
      amModulationIndex: 0.75,
      fmBeta: 2.5,
      pmDeviationRad: 1.5,
      demodulation: 'envelope',
      localOscPhaseErrorDeg: 0,
    },
    channel: {
      attenuationDb: 0,
      awgnEnabled: true,
      snrDb: 18,
      lowPassFilterEnabled: false,
      cutoffFrequencyHz: 1800,
      multipathEnabled: false,
      multipathDelayMs: 1.5,
      multipathGain: 0.35,
    },
  };
}

/**
 * Executes the complete scientific communications simulation pipeline:
 * Source -> Transmitter -> Channel (Attenuation, Multipath, AWGN, LPF) -> Receiver -> Displays & Metrics
 */
export function runSimulation(config: SimulationConfig): SimulationResult {
  const { sampleRateHz, sampleCount, source, txRx, channel, noiseSeed } = config;
  const dt = 1 / sampleRateHz;

  const message = new Array<number>(sampleCount);
  const fourierApprox = new Array<number>(sampleCount);

  for (let i = 0; i < sampleCount; i++) {
    const t = i * dt;
    message[i] = generateSignalSample(t, source);
    fourierApprox[i] = generateFourierPartialSum(t, source);
  }

  const transmitted = modulateSignalCalibrated(message, config);

  // Channel Stage 1: Attenuation & Optional Multipath Echo
  const attenGain = Math.pow(10, -channel.attenuationDb / 20);
  const delaySamples = Math.max(1, Math.round((channel.multipathDelayMs / 1000) * sampleRateHz));

  const cleanChannel = new Array<number>(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    let val = transmitted[i] * attenGain;
    if (channel.multipathEnabled && i >= delaySamples) {
      val += channel.multipathGain * transmitted[i - delaySamples] * attenGain;
    }
    cleanChannel[i] = val;
  }

  // Channel Stage 2: Calibrated AWGN
  const rxSignalPowerW = Math.max(1e-9, computeMeanPower(cleanChannel));
  const targetSnrLinear = Math.pow(10, channel.snrDb / 10);
  const targetNoisePowerW = channel.awgnEnabled ? rxSignalPowerW / targetSnrLinear : 0;
  const noiseVector = generateAwgn(sampleCount, targetNoisePowerW, noiseSeed);

  let received = new Array<number>(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    received[i] = cleanChannel[i] + noiseVector[i];
  }

  // Channel Stage 3: Optional Channel Bandwidth Low-Pass Filter
  if (channel.lowPassFilterEnabled) {
    received = applyIdealLowPassFilter(received, sampleRateHz, channel.cutoffFrequencyHz);
  }

  // Actual measured noise power after channel operations
  const residualNoise = received.map((v, i) => v - cleanChannel[i]);
  const measuredNoisePowerW = computeMeanPower(residualNoise);

  // Demodulator & Analytic Signal
  const demodulated = demodulateSignal(received, config);
  const analyticSource = computeAnalyticAndComplexEnvelope(
    transmitted,
    sampleRateHz,
    txRx.carrierFrequencyHz
  );

  // Build synchronized time sample series
  const samples: TimeSample[] = new Array<TimeSample>(sampleCount);
  let peakTxAmplitudeV = 0;
  for (let i = 0; i < sampleCount; i++) {
    const absTx = Math.abs(transmitted[i]);
    if (absTx > peakTxAmplitudeV) peakTxAmplitudeV = absTx;
    samples[i] = {
      t: i * dt,
      message: message[i],
      fourierApprox: fourierApprox[i],
      transmitted: transmitted[i],
      received: received[i],
      demodulated: demodulated[i],
      envelope: analyticSource.envelope[i],
      hilbert: analyticSource.hilbert[i],
    };
  }

  const iqTrajectory = samples.slice(0, Math.min(360, sampleCount)).map((s, idx) => ({
    i: analyticSource.complexEnvelopeI[idx],
    q: analyticSource.complexEnvelopeQ[idx],
    t: s.t,
  }));

  const spectrum = buildSpectrumComparison(message, transmitted, received, sampleRateHz);

  // Dominant Tx frequency bin & occupied bandwidth (-20 dB below peak)
  let peakBinIdx = 0;
  let peakMag = -1;
  for (let i = 0; i < spectrum.length; i++) {
    if (spectrum[i].txMagLinear > peakMag) {
      peakMag = spectrum[i].txMagLinear;
      peakBinIdx = i;
    }
  }
  const threshold = peakMag * 0.1;
  let minOccupiedFreq = spectrum[peakBinIdx]?.freqHz ?? 0;
  let maxOccupiedFreq = minOccupiedFreq;
  for (let i = 0; i < spectrum.length; i++) {
    if (spectrum[i].txMagLinear >= threshold) {
      if (spectrum[i].freqHz < minOccupiedFreq) minOccupiedFreq = spectrum[i].freqHz;
      if (spectrum[i].freqHz > maxOccupiedFreq) maxOccupiedFreq = spectrum[i].freqHz;
    }
  }

  const messagePowerW = computeMeanPower(message);
  const txPowerW = computeMeanPower(transmitted);
  const preDetectionSnrDb =
    measuredNoisePowerW > 1e-12
      ? 10 * Math.log10(rxSignalPowerW / measuredNoisePowerW)
      : 60;

  // Post-detection SNR estimate comparing demodulated vs ideal scaled message
  const msgRms = Math.sqrt(Math.max(1e-12, messagePowerW));
  const demRms = Math.sqrt(Math.max(1e-12, computeMeanPower(demodulated)));
  const scaleFactor = demRms > 1e-9 ? msgRms / demRms : 1;
  let errPower = 0;
  for (let i = 0; i < sampleCount; i++) {
    const diff = demodulated[i] * scaleFactor - message[i];
    errPower += diff * diff;
  }
  errPower /= sampleCount;
  const postDetectionSnrDb =
    errPower > 1e-12 ? Math.min(60, 10 * Math.log10(messagePowerW / errPower)) : 60;

  const carsonBandwidthHz = computeCarsonBandwidth(txRx, source.frequencyHz);
  const occupiedBandwidthHz = Math.max(source.frequencyHz, maxOccupiedFreq - minOccupiedFreq);

  const mu = txRx.amModulationIndex;
  const modulationEfficiencyPct =
    txRx.modulation === 'am'
      ? ((mu * mu) / (2 + mu * mu)) * 100
      : txRx.modulation === 'dsb-sc' || txRx.modulation === 'fm' || txRx.modulation === 'pm'
      ? 100
      : 100;

  const nyquistWarning =
    txRx.modulation !== 'baseband' &&
    txRx.carrierFrequencyHz + carsonBandwidthHz / 2 >= sampleRateHz / 2;

  const besselSidebands = Array.from({ length: 7 }, (_, order) => ({
    order,
    amplitude: Math.abs(txRx.carrierAmplitude * besselJ(order, txRx.fmBeta)),
  }));

  return {
    samples,
    spectrum,
    iqTrajectory,
    besselSidebands,
    measurements: {
      messagePowerW,
      txPowerW,
      rxSignalPowerW,
      noisePowerW: measuredNoisePowerW,
      preDetectionSnrDb,
      postDetectionSnrDb,
      peakTxAmplitudeV,
      rmsTxAmplitudeV: Math.sqrt(txPowerW),
      carsonBandwidthHz,
      occupiedBandwidthHz,
      modulationEfficiencyPct,
      isOverModulated: txRx.modulation === 'am' && txRx.amModulationIndex > 1.0,
      nyquistWarning,
      dominantTxFreqHz: spectrum[peakBinIdx]?.freqHz ?? 0,
    },
  };
}
