import type {
  ComplexFourierCoefficient,
  FourierSeriesLabResult,
} from './fourierSeries';
import {
  normalizedSinc,
  type FourierTransformPulseConfig,
} from './fourierTransformPulse';
import type {
  SimulationConfig,
  SignalMeasurements,
  TimeSample,
} from '../types/simulation';

export interface FourierPartialSumSnapshot {
  activeHarmonicN: number;
  partialSum: number[];
  latestHarmonicWave: number[];
  rmsErrorV: number;
  capturedPowerPct: number;
  activeHarmonicAmplitudeV: number;
  activeHarmonicFreqHz: number;
}

/**
 * Computes exact partial sum x_k(t) = sum_{n=-k}^{k} c_n e^{j n omega0 t},
 * isolated k-th harmonic contribution Delta_k(t), RMS error vs x(t),
 * and exact Parseval power percentage using precomputed Fourier series coefficients.
 */
export function computeFourierPartialSumStep(
  result: FourierSeriesLabResult,
  harmonicOrder: number
): FourierPartialSumSnapshot {
  const maxAvailableN = result.coefficients.reduce(
    (mx, c) => Math.max(mx, Math.abs(c.n)),
    0
  );
  const k = Math.max(0, Math.min(maxAvailableN, Math.round(harmonicOrder)));
  const omega0 = result.omega0RadPerSec;

  const activeCoeffs: ComplexFourierCoefficient[] = [];
  const latestCoeffs: ComplexFourierCoefficient[] = [];

  for (const c of result.coefficients) {
    const absN = Math.abs(c.n);
    if (absN <= k) activeCoeffs.push(c);
    if (absN === k) latestCoeffs.push(c);
  }

  const len = result.samples.length;
  const partialSum = new Array<number>(len);
  const latestHarmonicWave = new Array<number>(len);
  let errSumSq = 0;

  for (let i = 0; i < len; i++) {
    const s = result.samples[i];
    const t = s.t;

    let sumVal = 0;
    for (const c of activeCoeffs) {
      const ang = c.n * omega0 * t;
      sumVal += c.real * Math.cos(ang) - c.imag * Math.sin(ang);
    }

    let deltaVal = 0;
    for (const c of latestCoeffs) {
      const ang = c.n * omega0 * t;
      deltaVal += c.real * Math.cos(ang) - c.imag * Math.sin(ang);
    }

    partialSum[i] = sumVal;
    latestHarmonicWave[i] = deltaVal;
    const diff = s.original - sumVal;
    errSumSq += diff * diff;
  }

  const rmsErrorV = len > 0 ? Math.sqrt(errSumSq / len) : 0;
  const partialPower = activeCoeffs.reduce(
    (acc, c) => acc + c.magnitude * c.magnitude,
    0
  );
  const capturedPowerPct =
    result.totalPowerW > 1e-12
      ? Math.min(100, (partialPower / result.totalPowerW) * 100)
      : 100;

  const posK = latestCoeffs.find((c) => c.n === k);
  const activeHarmonicAmplitudeV =
    k === 0 ? posK?.magnitude ?? 0 : (posK?.magnitude ?? 0) * 2;
  const activeHarmonicFreqHz = posK ? Math.abs(posK.freqHz) : 0;

  return {
    activeHarmonicN: k,
    partialSum,
    latestHarmonicWave,
    rmsErrorV,
    capturedPowerPct,
    activeHarmonicAmplitudeV,
    activeHarmonicFreqHz,
  };
}

export interface PulseProbeSample {
  tMs: number;
  pulseV: number;
  cosBasis: number;
  inPhaseIntegrand: number;
  quadIntegrand: number;
}

export interface PulseProbeSnapshot {
  freqHz: number;
  real: number;
  imag: number;
  magnitude: number;
  phaseDeg: number | null;
  isNearNull: boolean;
  samples: PulseProbeSample[];
}

/**
 * Evaluates the exact Continuous Fourier Transform integrand x(t)e^{-j 2 pi f t}
 * and analytical transform X(f) at a chosen probe frequency f.
 */
export function computePulseProbeIntegrand(
  config: Pick<FourierTransformPulseConfig, 'pulseType' | 'amplitude' | 'widthMs' | 'shiftMs'>,
  timeSamples: Array<{ tMs: number; amplitudeV: number }>,
  probeFreqHz: number
): PulseProbeSnapshot {
  const amp = Math.max(0.1, config.amplitude);
  const tauSec = Math.max(0.0005, config.widthMs / 1000);
  const t0Sec = config.shiftMs / 1000;

  let x0Real = 0;
  if (config.pulseType === 'rect') {
    x0Real = amp * tauSec * normalizedSinc(probeFreqHz * tauSec);
  } else {
    const s = normalizedSinc((probeFreqHz * tauSec) / 2);
    x0Real = 0.5 * amp * tauSec * s * s;
  }

  const phaseShift = -2 * Math.PI * probeFreqHz * t0Sec;
  const rawReal = x0Real * Math.cos(phaseShift);
  const rawImag = x0Real * Math.sin(phaseShift);
  const real = Math.abs(rawReal) < 1e-12 ? 0 : rawReal;
  const imag = Math.abs(rawImag) < 1e-12 ? 0 : rawImag;
  const magnitude = Math.hypot(real, imag);
  const dcValue = config.pulseType === 'rect' ? amp * tauSec : (amp * tauSec) / 2;
  const isNearNull = magnitude < Math.max(1e-9, dcValue * 1e-4);

  let phaseDeg: number | null = null;
  if (!isNearNull) {
    phaseDeg = (Math.atan2(imag, real) * 180) / Math.PI;
    if (Math.abs(phaseDeg) < 1e-9) phaseDeg = 0;
  }

  const samples: PulseProbeSample[] = timeSamples.map((pt) => {
    const tSec = pt.tMs / 1000;
    const ang = 2 * Math.PI * probeFreqHz * tSec;
    const cosBasis = Math.cos(ang);
    const sinBasis = Math.sin(ang);
    return {
      tMs: pt.tMs,
      pulseV: pt.amplitudeV,
      cosBasis,
      inPhaseIntegrand: pt.amplitudeV * cosBasis,
      quadIntegrand: -pt.amplitudeV * sinBasis,
    };
  });

  return {
    freqHz: probeFreqHz,
    real,
    imag,
    magnitude,
    phaseDeg,
    isNearNull,
    samples,
  };
}

export interface SignalChainStageReadout {
  id: 'source' | 'transmitter' | 'channel' | 'receiver';
  title: string;
  symbol: string;
  instantValue: string;
  explanation: string;
}

export function describeSignalChainSnapshot(
  config: SimulationConfig,
  measurements: SignalMeasurements,
  sample: TimeSample
): SignalChainStageReadout[] {
  const { source, txRx, channel } = config;
  const mod = txRx.modulation;

  let txExplain = '';
  if (mod === 'baseband') {
    txExplain = `Direct ${source.harmonicsCount}-term baseband transmission at ${source.frequencyHz} Hz (no RF upconversion).`;
  } else if (mod === 'am') {
    txExplain = measurements.isOverModulated
      ? `Amplitude modulates ${txRx.carrierFrequencyHz} Hz carrier with μ = ${txRx.amModulationIndex.toFixed(2)} > 1.0, causing envelope phase reversal.`
      : `Varies ${txRx.carrierFrequencyHz} Hz carrier envelope cleanly with μ = ${txRx.amModulationIndex.toFixed(2)} (efficiency ${measurements.modulationEfficiencyPct.toFixed(1)}%).`;
  } else if (mod === 'dsb-sc') {
    txExplain = `Multiplies m(t) by cos(2π·${txRx.carrierFrequencyHz}t), suppressing carrier for 100% sideband power efficiency.`;
  } else if (mod === 'ssb-usb' || mod === 'ssb-lsb') {
    txExplain = `Combines m(t) and 90°-shifted Hilbert transform m̂(t) to isolate ${mod === 'ssb-usb' ? 'upper' : 'lower'} sideband (50% BW saved).`;
  } else if (mod === 'vsb') {
    txExplain = `Shapes one full sideband plus a complementary vestigial roll-off around fc = ${txRx.carrierFrequencyHz} Hz.`;
  } else if (mod === 'fm') {
    const df = (txRx.fmBeta * source.frequencyHz).toFixed(0);
    txExplain = `Constant amplitude Ac = ${txRx.carrierAmplitude.toFixed(1)} V; frequency swings ±${df} Hz (β = ${txRx.fmBeta.toFixed(1)}) around ${txRx.carrierFrequencyHz} Hz.`;
  } else {
    txExplain = `Constant amplitude carrier phase shifts proportional to m(t) up to ±${txRx.pmDeviationRad.toFixed(1)} rad.`;
  }

  const channelParts: string[] = [];
  if (channel.attenuationDb > 0) {
    const gainPct = (Math.pow(10, -channel.attenuationDb / 20) * 100).toFixed(0);
    channelParts.push(`-${channel.attenuationDb} dB loss (${gainPct}% voltage remaining)`);
  } else {
    channelParts.push('0 dB path loss');
  }
  if (channel.awgnEnabled) {
    channelParts.push(`AWGN at ${measurements.preDetectionSnrDb.toFixed(1)} dB SNR`);
  } else {
    channelParts.push('noiseless');
  }
  if (channel.multipathEnabled) {
    channelParts.push(`echo +${channel.multipathGain.toFixed(2)}x`);
  }
  if (channel.lowPassFilterEnabled) {
    channelParts.push(`LPF ≤ ${channel.cutoffFrequencyHz} Hz`);
  }

  let rxExplain = '';
  if (mod === 'baseband') {
    rxExplain = `Baseband output matches input within ${measurements.outputSnrDb.toFixed(1)} dB Output SNR.`;
  } else if (txRx.demodulation === 'coherent' && txRx.localOscPhaseErrorDeg > 0) {
    const cosGain = Math.cos((txRx.localOscPhaseErrorDeg * Math.PI) / 180).toFixed(2);
    rxExplain = `LO phase error Δφ = ${txRx.localOscPhaseErrorDeg}° scales recovered amplitude by cos(Δφ) = ${cosGain}.`;
  } else if (mod === 'fm' && channel.awgnEnabled) {
    const gain = measurements.postDetectionSnrDb - measurements.preDetectionSnrDb;
    rxExplain = `Quadrature FM discriminator converts frequency changes back to voltage (${gain >= 0 ? `+${gain.toFixed(1)}` : gain.toFixed(1)} dB SNR processing gain).`;
  } else {
    rxExplain = `${txRx.demodulation} recovery achieves ${measurements.outputSnrDb.toFixed(1)} dB Output SNR${txRx.receiverAgcEnabled ? ' with AGC scale lock' : ''}.`;
  }

  return [
    {
      id: 'source',
      title: '1. Message Source',
      symbol: 'm(t)',
      instantValue: `${sample.message >= 0 ? '+' : ''}${sample.message.toFixed(2)} V`,
      explanation: `${source.waveform} wave at fm = ${source.frequencyHz} Hz, Am = ${source.amplitude.toFixed(1)} V, phase = ${source.phaseDeg}°.`,
    },
    {
      id: 'transmitter',
      title: '2. Tx Modulator',
      symbol: 's(t)',
      instantValue: `${sample.transmitted >= 0 ? '+' : ''}${sample.transmitted.toFixed(2)} V`,
      explanation: txExplain,
    },
    {
      id: 'channel',
      title: '3. Physical Channel',
      symbol: 'r(t)',
      instantValue: `${sample.received >= 0 ? '+' : ''}${sample.received.toFixed(2)} V`,
      explanation: `Signal experiences ${channelParts.join(', ')}.`,
    },
    {
      id: 'receiver',
      title: '4. Rx Recovered Output',
      symbol: 'm̂(t)',
      instantValue: `${sample.demodulated >= 0 ? '+' : ''}${sample.demodulated.toFixed(2)} V`,
      explanation: rxExplain,
    },
  ];
}

export function advanceCursorFloat(
  currentFloat: number,
  totalSteps: number,
  dtSeconds: number,
  stepsPerSecond: number,
  wrap = true
): number {
  if (totalSteps <= 1) return 0;
  const next = currentFloat + Math.max(0, dtSeconds) * stepsPerSecond;
  if (wrap) {
    return ((next % totalSteps) + totalSteps) % totalSteps;
  }
  return Math.min(totalSteps - 1, Math.max(0, next));
}

export function stepCursorDiscrete(
  currentIndex: number,
  totalSteps: number,
  delta: number,
  wrap = true
): number {
  if (totalSteps <= 1) return 0;
  const next = Math.round(currentIndex) + delta;
  if (wrap) {
    return ((next % totalSteps) + totalSteps) % totalSteps;
  }
  return Math.min(totalSteps - 1, Math.max(0, next));
}

export interface AmFormationPoint {
  tMs: number;
  message: number;
  messageNorm: number;
  carrier: number;
  upperEnvelope: number;
  lowerEnvelope: number;
  modulated: number;
  phaseInversionActive: boolean;
}

export interface AmFormationSnapshot {
  points: AmFormationPoint[];
  current: AmFormationPoint | null;
  maxAbsY: number;
}

/**
 * Extracts exact progressive AM/DSB/SSB signal formation components:
 * message m(t), normalized m_n(t), carrier c(t), envelope A_c[1 + mu m_n(t)], and s(t)
 * over the active prefix [0 .. activeIndex].
 */
export function computeAmFormationSnapshot(
  samples: readonly TimeSample[],
  config: SimulationConfig,
  activeIndex: number | null,
  windowLength = 320
): AmFormationSnapshot {
  const len = Math.min(windowLength, samples.length);
  if (len === 0) {
    return { points: [], current: null, maxAbsY: 1 };
  }

  const endIdx =
    activeIndex === null
      ? len - 1
      : Math.min(len - 1, Math.max(0, activeIndex));

  const ac = Math.max(0.05, config.txRx.carrierAmplitude);
  const fc = config.txRx.carrierFrequencyHz;
  const normRef = Math.max(0.1, config.source.amplitude);
  const mu = config.txRx.amModulationIndex;
  const mod = config.txRx.modulation;

  let maxAbsY = Math.max(ac, config.source.amplitude);
  for (let i = 0; i < len; i++) {
    const s = samples[i];
    const absS = Math.abs(s.transmitted);
    if (absS > maxAbsY) maxAbsY = absS;
    if (mod === 'am') {
      const mNorm = s.message / normRef;
      const envAbs = Math.abs(ac * (1 + mu * mNorm));
      if (envAbs > maxAbsY) maxAbsY = envAbs;
    }
  }

  const points: AmFormationPoint[] = new Array(endIdx + 1);
  for (let i = 0; i <= endIdx; i++) {
    const s = samples[i];
    const mNorm = s.message / normRef;
    const carrier = ac * Math.cos(2 * Math.PI * fc * s.t);
    const signedEnv = mod === 'am' ? ac * (1 + mu * mNorm) : ac * Math.abs(mNorm);
    points[i] = {
      tMs: s.t * 1000,
      message: s.message,
      messageNorm: mNorm,
      carrier,
      upperEnvelope: signedEnv,
      lowerEnvelope: -signedEnv,
      modulated: s.transmitted,
      phaseInversionActive: mod === 'am' && 1 + mu * mNorm < 0,
    };
  }

  return {
    points,
    current: points[endIdx] ?? null,
    maxAbsY: maxAbsY * 1.08,
  };
}

export interface BesselPartialTimeWaveResult {
  orderCap: number;
  timesMs: number[];
  partialWave: number[];
  idealWave: number[];
  rmsErrorV: number;
  carrierAmpV: number;
  cyclesShown: number;
  displayCarrierHz: number;
}

/**
 * Reconstructs the time-domain FM/PM signal s_k(t) using only Bessel sidebands |n| <= orderCap
 * and compares it against the ideal constant-envelope angle-modulated waveform s_ideal(t).
 */
export function computeBesselPartialTimeWave(
  summary: {
    scheme: 'fm' | 'pm';
    modIndex: number;
    messageFreqHz: number;
    carrierFreqHz: number;
    components: Array<{
      order: number;
      amplitudeV: number;
      phaseRad: number;
    }>;
  },
  orderCap: number,
  carrierAmpV = 1.0,
  sampleCount = 320
): BesselPartialTimeWaveResult {
  const fm = Math.max(100, summary.messageFreqHz);
  const cyclesShown = 1.5;
  const durationSec = cyclesShown / fm;
  const ratio = summary.carrierFreqHz / fm;
  const displayMult = Math.min(12, Math.max(6, Math.round(ratio)));
  const fcDisplay = displayMult * fm;
  const kCap = Math.max(0, Math.round(orderCap));

  const activeLines = summary.components.filter((c) => Math.abs(c.order) <= kCap);
  const timesMs = new Array<number>(sampleCount);
  const partialWave = new Array<number>(sampleCount);
  const idealWave = new Array<number>(sampleCount);

  let errSq = 0;
  for (let i = 0; i < sampleCount; i++) {
    const t = (i / Math.max(1, sampleCount - 1)) * durationSec;
    timesMs[i] = t * 1000;

    let partial = 0;
    for (const line of activeLines) {
      const freq = fcDisplay + line.order * fm;
      partial += line.amplitudeV * Math.cos(2 * Math.PI * freq * t + line.phaseRad);
    }

    const phaseArg =
      summary.scheme === 'fm'
        ? summary.modIndex * Math.sin(2 * Math.PI * fm * t)
        : summary.modIndex * Math.cos(2 * Math.PI * fm * t);
    const ideal = carrierAmpV * Math.cos(2 * Math.PI * fcDisplay * t + phaseArg);

    partialWave[i] = partial;
    idealWave[i] = ideal;
    const diff = ideal - partial;
    errSq += diff * diff;
  }

  return {
    orderCap: kCap,
    timesMs,
    partialWave,
    idealWave,
    rmsErrorV: sampleCount > 0 ? Math.sqrt(errSq / sampleCount) : 0,
    carrierAmpV,
    cyclesShown,
    displayCarrierHz: fcDisplay,
  };
}

