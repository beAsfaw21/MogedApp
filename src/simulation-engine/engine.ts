import type { SimulationConfig, SimulationResult, TimeSample } from '../types/simulation';
import { applyIdealLowPassFilter, buildSpectrumComparison } from './fourier';
import { computeAnalyticAndComplexEnvelope } from './hilbert';
import {
  besselJ,
  computeBandwidthBounds,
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
      localOscFreqErrorHz: 0,
      receiverAgcEnabled: true,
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
 * Ensures sampleRateHz and sampleCount scale cleanly as matched powers of 2
 * whenever carrierFrequencyHz + occupied bandwidth approaches the Nyquist limit,
 * keeping frequency resolution df = sampleRateHz / sampleCount constant.
 */
export function ensureAdequateSampling(config: SimulationConfig): SimulationConfig {
  if (config.txRx.modulation === 'baseband') return config;
  const bw = computeBandwidthBounds(config.txRx, config.source.frequencyHz);
  const requiredNyquist = bw.endHz * 2.4;
  let fs = config.sampleRateHz;
  let n = config.sampleCount;
  while (fs / 2 < requiredNyquist && fs < 131072) {
    fs *= 2;
    n *= 2;
  }
  if (fs === config.sampleRateHz && n === config.sampleCount) return config;
  return {
    ...config,
    sampleRateHz: fs,
    sampleCount: n,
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

  // Instantaneous phase deviation (rad) and instantaneous frequency f_i(t) (Hz)
  const instPhaseRad = new Array<number>(sampleCount).fill(0);
  const instFreqHz = new Array<number>(sampleCount).fill(txRx.carrierFrequencyHz);
  const normRef = Math.max(0.1, source.amplitude);
  if (txRx.modulation === 'fm') {
    const deltaF = txRx.fmBeta * source.frequencyHz;
    let phaseInt = 0;
    for (let i = 0; i < sampleCount; i++) {
      const mNorm = message[i] / normRef;
      if (i > 0) {
        const prevNorm = message[i - 1] / normRef;
        phaseInt += 0.5 * (mNorm + prevNorm) * dt;
      }
      instPhaseRad[i] = 2 * Math.PI * deltaF * phaseInt;
      instFreqHz[i] = txRx.carrierFrequencyHz + deltaF * mNorm;
    }
  } else if (txRx.modulation === 'pm') {
    for (let i = 0; i < sampleCount; i++) {
      const mNorm = message[i] / normRef;
      instPhaseRad[i] = txRx.pmDeviationRad * mNorm;
      const dMdt =
        i > 0 && i < sampleCount - 1
          ? (message[i + 1] - message[i - 1]) / (2 * dt * normRef)
          : i === 0 && sampleCount > 1
            ? (message[1] - message[0]) / (dt * normRef)
            : sampleCount > 1
              ? (message[sampleCount - 1] - message[sampleCount - 2]) / (dt * normRef)
              : 0;
      instFreqHz[i] = txRx.carrierFrequencyHz + (txRx.pmDeviationRad / (2 * Math.PI)) * dMdt;
    }
  }

  // Channel Stage 1: Attenuation & Optional Multipath Echo
  const attenGain = Math.pow(10, -channel.attenuationDb / 20);
  const delaySamples = Math.max(
    1,
    Math.round((channel.multipathDelayMs / 1000) * sampleRateHz)
  );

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
  const targetNoisePowerW = channel.awgnEnabled
    ? rxSignalPowerW / targetSnrLinear
    : 0;
  const noiseVector = generateAwgn(sampleCount, targetNoisePowerW, noiseSeed);

  let received = new Array<number>(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    received[i] = cleanChannel[i] + noiseVector[i];
  }

  let cleanFiltered = cleanChannel;
  // Channel Stage 3: Optional Channel Bandwidth Low-Pass Filter
  if (channel.lowPassFilterEnabled) {
    received = applyIdealLowPassFilter(
      received,
      sampleRateHz,
      channel.cutoffFrequencyHz
    );
    cleanFiltered = applyIdealLowPassFilter(
      cleanChannel,
      sampleRateHz,
      channel.cutoffFrequencyHz
    );
  }

  // Actual measured noise power after channel operations
  const residualNoise = received.map((v, i) => v - cleanFiltered[i]);
  const measuredNoisePowerW = computeMeanPower(residualNoise);

  // Demodulator (plus clean reference for true post-detection SNR)
  const demodulated = demodulateSignal(received, config, attenGain);
  const demodClean = channel.awgnEnabled
    ? demodulateSignal(cleanFiltered, config, attenGain)
    : demodulated;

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
      instPhaseRad: instPhaseRad[i],
      instFreqHz: instFreqHz[i],
    };
  }

  const iqTrajectory = samples.slice(0, Math.min(360, sampleCount)).map((s, idx) => ({
    i: analyticSource.complexEnvelopeI[idx],
    q: analyticSource.complexEnvelopeQ[idx],
    t: s.t,
  }));

  const spectrum = buildSpectrumComparison(
    message,
    transmitted,
    received,
    sampleRateHz
  );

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

  // Steady-state interior window [48 .. N-48] avoids FFT/Hilbert boundary ripple
  const startW = Math.min(48, Math.floor(sampleCount * 0.1));
  const endW = Math.max(startW + 1, sampleCount - startW);
  const interiorLen = endW - startW;

  let cleanDemPower = 0;
  let outNoisePower = 0;
  let outSigPower = 0;
  let outErrPower = 0;

  for (let i = startW; i < endW; i++) {
    cleanDemPower += demodClean[i] * demodClean[i];
    const nDiff = demodulated[i] - demodClean[i];
    outNoisePower += nDiff * nDiff;

    outSigPower += message[i] * message[i];
    const mDiff = demodulated[i] - message[i];
    outErrPower += mDiff * mDiff;
  }
  cleanDemPower /= interiorLen;
  outNoisePower /= interiorLen;
  outSigPower /= interiorLen;
  outErrPower /= interiorLen;

  const postDetectionSnrDb =
    !channel.awgnEnabled || outNoisePower <= 1e-12
      ? 60
      : Math.max(-20, Math.min(60, 10 * Math.log10(Math.max(1e-12, cleanDemPower) / outNoisePower)));

  const outputSnrDb =
    outErrPower <= 1e-12
      ? 60
      : Math.max(-20, Math.min(60, 10 * Math.log10(Math.max(1e-12, outSigPower) / outErrPower)));

  const bwBounds = computeBandwidthBounds(txRx, source.frequencyHz);
  const carsonBandwidthHz = bwBounds.bandwidthHz;
  const occupiedBandwidthHz = Math.max(
    source.frequencyHz,
    maxOccupiedFreq - minOccupiedFreq
  );

  let carrierPowerW = 0;
  if (txRx.modulation === 'am') {
    carrierPowerW = (txRx.carrierAmplitude * txRx.carrierAmplitude) / 2;
  } else if (txRx.modulation === 'fm') {
    const j0Amp = txRx.carrierAmplitude * besselJ(0, txRx.fmBeta);
    carrierPowerW = (j0Amp * j0Amp) / 2;
  }
  const sidebandPowerW = Math.max(0, txPowerW - carrierPowerW);

  const modulationEfficiencyPct =
    txRx.modulation === 'am' && txPowerW > 1e-9
      ? Math.min(100, (sidebandPowerW / txPowerW) * 100)
      : 100;

  const nyquistWarning =
    txRx.modulation !== 'baseband' && bwBounds.endHz >= sampleRateHz / 2;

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
      carrierPowerW,
      sidebandPowerW,
      rxSignalPowerW,
      noisePowerW: measuredNoisePowerW,
      preDetectionSnrDb,
      postDetectionSnrDb,
      outputSnrDb,
      peakTxAmplitudeV,
      rmsTxAmplitudeV: Math.sqrt(txPowerW),
      carsonBandwidthHz,
      bandwidthStartHz: bwBounds.startHz,
      bandwidthEndHz: bwBounds.endHz,
      occupiedBandwidthHz,
      modulationEfficiencyPct,
      isOverModulated: txRx.modulation === 'am' && txRx.amModulationIndex > 1.0,
      nyquistWarning,
      dominantTxFreqHz: spectrum[peakBinIdx]?.freqHz ?? 0,
      effectiveSampleRateHz: sampleRateHz,
      nyquistLimitHz: sampleRateHz / 2,
      freqResolutionHz: sampleRateHz / sampleCount,
    },
  };
}
