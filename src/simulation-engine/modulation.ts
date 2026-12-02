import type { SimulationConfig, TxRxConfig } from '../types/simulation';
import { applyIdealLowPassFilter } from './fourier';
import { computeAnalyticAndComplexEnvelope } from './hilbert';

/**
 * Computes Bessel function of the first kind J_n(x) using power series expansion.
 * Accurate for FM modulation indices in communications (0 <= beta <= 20).
 */
export function besselJ(n: number, x: number): number {
  const absN = Math.abs(Math.round(n));
  let sum = 0;
  let term = Math.pow(x / 2, absN) / factorial(absN);
  for (let k = 0; k < 45; k++) {
    sum += term;
    const denom = (k + 1) * (k + 1 + absN);
    term *= -(x * x) / (4 * denom);
    if (Math.abs(term) < 1e-14) break;
  }
  if (n < 0 && absN % 2 !== 0) {
    return -sum;
  }
  return sum;
}

function factorial(n: number): number {
  let res = 1;
  for (let i = 2; i <= n; i++) res *= i;
  return res;
}

/**
 * Computes theoretical transmission bandwidth using Carson's rule.
 */
export function computeCarsonBandwidth(
  txRx: TxRxConfig,
  messageFreqHz: number
): number {
  switch (txRx.modulation) {
    case 'baseband':
      return messageFreqHz;
    case 'am':
    case 'dsb-sc':
      return 2 * messageFreqHz;
    case 'fm':
      return 2 * (txRx.fmBeta + 1) * messageFreqHz;
    case 'pm':
      return 2 * (txRx.pmDeviationRad + 1) * messageFreqHz;
  }
}

/**
 * Modulates a baseband message vector m[n] according to the selected Tx scheme.
 */
export function modulateSignal(
  message: readonly number[],
  sampleRateHz: number,
  sourceAmplitude: number,
  txRx: TxRxConfig
): number[] {
  const n = message.length;
  const out = new Array<number>(n);
  const normRef = Math.max(0.1, sourceAmplitude);

  if (txRx.modulation === 'baseband') {
    for (let i = 0; i < n; i++) out[i] = message[i];
    return out;
  }

  let phaseIntegral = 0;
  const dt = 1 / sampleRateHz;

  for (let i = 0; i < n; i++) {
    const t = i * dt;
    const wcT = 2 * Math.PI * txRx.carrierFrequencyHz * t;
    const mNorm = message[i] / normRef;

    switch (txRx.modulation) {
      case 'am':
        out[i] = txRx.carrierAmplitude * (1 + txRx.amModulationIndex * mNorm) * Math.cos(wcT);
        break;
      case 'dsb-sc':
        out[i] = txRx.carrierAmplitude * mNorm * Math.cos(wcT);
        break;
      case 'fm': {
        if (i > 0) {
          const prevNorm = message[i - 1] / normRef;
          phaseIntegral += 0.5 * (mNorm + prevNorm) * dt;
        }
        // Instantaneous frequency deviation df = beta * fm
        // Using nominal message frequency scale from beta * 2*pi * integral?
        // Actually in engine.ts we pass messageFreqHz or use peak deviation:
        // Let's keep modulateSignal self-contained via helper modulateWithMessageFreq!
        out[i] = txRx.carrierAmplitude * Math.cos(wcT + txRx.fmBeta * 2 * Math.PI * 100 * phaseIntegral);
        break;
      }
      case 'pm':
        out[i] = txRx.carrierAmplitude * Math.cos(wcT + txRx.pmDeviationRad * mNorm);
        break;
    }
  }

  return out;
}

/**
 * Exact modulator taking messageFreqHz so FM modulation index beta = delta_f / f_m is calibrated.
 */
export function modulateSignalCalibrated(
  message: readonly number[],
  config: SimulationConfig
): number[] {
  const { sampleRateHz, source, txRx } = config;
  const n = message.length;
  const out = new Array<number>(n);
  const normRef = Math.max(0.1, source.amplitude);

  if (txRx.modulation === 'baseband') {
    for (let i = 0; i < n; i++) out[i] = message[i];
    return out;
  }

  let phaseIntegral = 0;
  const dt = 1 / sampleRateHz;
  const deltaF = txRx.fmBeta * source.frequencyHz;

  for (let i = 0; i < n; i++) {
    const t = i * dt;
    const wcT = 2 * Math.PI * txRx.carrierFrequencyHz * t;
    const mNorm = message[i] / normRef;

    switch (txRx.modulation) {
      case 'am':
        out[i] = txRx.carrierAmplitude * (1 + txRx.amModulationIndex * mNorm) * Math.cos(wcT);
        break;
      case 'dsb-sc':
        out[i] = txRx.carrierAmplitude * mNorm * Math.cos(wcT);
        break;
      case 'fm': {
        if (i > 0) {
          const prevNorm = message[i - 1] / normRef;
          phaseIntegral += 0.5 * (mNorm + prevNorm) * dt;
        }
        out[i] = txRx.carrierAmplitude * Math.cos(wcT + 2 * Math.PI * deltaF * phaseIntegral);
        break;
      }
      case 'pm':
        out[i] = txRx.carrierAmplitude * Math.cos(wcT + txRx.pmDeviationRad * mNorm);
        break;
    }
  }

  return out;
}

/**
 * Demodulates the received signal r(t) back toward baseband message estimate.
 */
export function demodulateSignal(
  received: readonly number[],
  config: SimulationConfig
): number[] {
  const { sampleRateHz, source, txRx } = config;
  const n = received.length;
  const cutoff = Math.min(sampleRateHz * 0.45, Math.max(source.frequencyHz * 3.5, 120));

  if (txRx.demodulation === 'none' || txRx.modulation === 'baseband') {
    return applyIdealLowPassFilter(received, sampleRateHz, cutoff);
  }

  if (txRx.demodulation === 'envelope') {
    const analytic = computeAnalyticAndComplexEnvelope(
      received,
      sampleRateHz,
      txRx.carrierFrequencyHz
    );
    const lpf = applyIdealLowPassFilter(analytic.envelope, sampleRateHz, cutoff);
    const mean = lpf.reduce((acc, v) => acc + v, 0) / n;
    const scale = txRx.modulation === 'am' ? Math.max(0.05, txRx.amModulationIndex) : 1;
    return lpf.map((v) => ((v - mean) / (Math.max(0.1, txRx.carrierAmplitude) * scale)) * source.amplitude);
  }

  if (txRx.demodulation === 'coherent') {
    const phiErrRad = (txRx.localOscPhaseErrorDeg * Math.PI) / 180;
    const mixed = new Array<number>(n);
    for (let i = 0; i < n; i++) {
      const t = i / sampleRateHz;
      const lo = 2 * Math.cos(2 * Math.PI * txRx.carrierFrequencyHz * t + phiErrRad);
      mixed[i] = received[i] * lo;
    }
    const lpf = applyIdealLowPassFilter(mixed, sampleRateHz, cutoff);
    if (txRx.modulation === 'am') {
      const mean = lpf.reduce((acc, v) => acc + v, 0) / n;
      return lpf.map(
        (v) =>
          ((v - mean) / (Math.max(0.1, txRx.carrierAmplitude) * Math.max(0.05, txRx.amModulationIndex))) *
          source.amplitude
      );
    }
    return lpf.map((v) => (v / Math.max(0.1, txRx.carrierAmplitude)) * source.amplitude);
  }

  // Quadrature / analytic FM frequency discriminator
  const analytic = computeAnalyticAndComplexEnvelope(
    received,
    sampleRateHz,
    txRx.carrierFrequencyHz
  );
  const instFreq = new Array<number>(n).fill(0);
  const deltaF = Math.max(1, txRx.fmBeta * source.frequencyHz);

  for (let i = 1; i < n; i++) {
    const i0 = analytic.complexEnvelopeI[i - 1];
    const q0 = analytic.complexEnvelopeQ[i - 1];
    const i1 = analytic.complexEnvelopeI[i];
    const q1 = analytic.complexEnvelopeQ[i];
    // Phase difference via complex conjugate multiplication: z1 * conj(z0)
    const re = i1 * i0 + q1 * q0;
    const im = q1 * i0 - i1 * q0;
    const dPhi = Math.atan2(im, re);
    const freqHz = (dPhi * sampleRateHz) / (2 * Math.PI);
    instFreq[i] = (freqHz / deltaF) * source.amplitude;
  }
  instFreq[0] = instFreq[1] ?? 0;

  return applyIdealLowPassFilter(instFreq, sampleRateHz, cutoff);
}
