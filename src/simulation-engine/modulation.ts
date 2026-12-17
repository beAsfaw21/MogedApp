import type { SimulationConfig, TxRxConfig } from '../types/simulation';
import { applyIdealLowPassFilter, fftInPlace } from './fourier';
import { computeAnalyticAndComplexEnvelope } from './hilbert';

/**
 * Computes Bessel function of the first kind J_n(x) for integer order n.
 * Uses Miller's downward recurrence with Neumann normalization so J_n(x) stays
 * accurate to near machine precision even for large modulation indices (beta >= 10)
 * and high sideband orders.
 */
export function besselJ(n: number, x: number): number {
  const order = Math.round(n);
  const absN = Math.abs(order);
  const absX = Math.abs(x);

  if (absX < 1e-15) {
    return absN === 0 ? 1 : 0;
  }

  // Starting order well above both absN and absX so downward recurrence converges cleanly
  const mStart = Math.max(absN + 30, Math.ceil(absX * 2.2) + 30);
  const jVals = new Float64Array(mStart + 2);
  jVals[mStart] = 1e-30;
  jVals[mStart + 1] = 0;

  let rescale = 1;
  for (let k = mStart; k >= 1; k--) {
    let next = (2 * k * jVals[k]) / absX - jVals[k + 1];
    if (Math.abs(next) > 1e100) {
      const factor = 1e-100;
      for (let i = k; i <= mStart; i++) {
        jVals[i] *= factor;
      }
      next *= factor;
      rescale *= factor;
    }
    jVals[k - 1] = next;
  }
  void rescale;

  // Normalize via J_0(x) + 2 * sum_{m=1}^{inf} J_{2m}(x) = 1
  let norm = jVals[0];
  for (let k = 2; k <= mStart; k += 2) {
    norm += 2 * jVals[k];
  }

  let result = jVals[absN] / norm;

  // Symmetry: J_{-n}(x) = (-1)^n J_n(x) and J_n(-x) = (-1)^n J_n(x)
  const signFlip =
    ((order < 0 && absN % 2 !== 0) ? -1 : 1) *
    ((x < 0 && absN % 2 !== 0) ? -1 : 1);

  return result * signFlip;
}

/**
 * Computes theoretical transmission bandwidth and spectral bounds [startHz, endHz].
 */
export function computeBandwidthBounds(
  txRx: TxRxConfig,
  messageFreqHz: number
): { bandwidthHz: number; startHz: number; endHz: number } {
  const fc = txRx.carrierFrequencyHz;
  switch (txRx.modulation) {
    case 'baseband':
      return { bandwidthHz: messageFreqHz, startHz: 0, endHz: messageFreqHz };
    case 'am':
    case 'dsb-sc':
      return {
        bandwidthHz: 2 * messageFreqHz,
        startHz: Math.max(0, fc - messageFreqHz),
        endHz: fc + messageFreqHz,
      };
    case 'ssb-usb':
      return {
        bandwidthHz: messageFreqHz,
        startHz: fc,
        endHz: fc + messageFreqHz,
      };
    case 'ssb-lsb':
      return {
        bandwidthHz: messageFreqHz,
        startHz: Math.max(0, fc - messageFreqHz),
        endHz: fc,
      };
    case 'vsb': {
      const fv = 0.25 * messageFreqHz;
      return {
        bandwidthHz: messageFreqHz + fv,
        startHz: Math.max(0, fc - fv),
        endHz: fc + messageFreqHz,
      };
    }
    case 'fm': {
      const bw = 2 * (txRx.fmBeta + 1) * messageFreqHz;
      return {
        bandwidthHz: bw,
        startHz: Math.max(0, fc - bw / 2),
        endHz: fc + bw / 2,
      };
    }
    case 'pm': {
      const bw = 2 * (txRx.pmDeviationRad + 1) * messageFreqHz;
      return {
        bandwidthHz: bw,
        startHz: Math.max(0, fc - bw / 2),
        endHz: fc + bw / 2,
      };
    }
  }
}

export function computeCarsonBandwidth(
  txRx: TxRxConfig,
  messageFreqHz: number
): number {
  return computeBandwidthBounds(txRx, messageFreqHz).bandwidthHz;
}

/**
 * Applies a complementary vestigial sideband shaping filter H_vsb(f) around +/- fc
 * satisfying H(fc + f) + H(fc - f) = 1 over the vestigial band |f| <= fv
 * while passing the full upper sideband and attenuating the lower sideband beyond fv.
 * Note: VSB passband scaling multiplies by 2 so coherent demodulation recovers 100% amplitude.
 */
function applyVsbVestigialFilter(
  dsbSignal: readonly number[],
  sampleRateHz: number,
  carrierFreqHz: number,
  vestigialHz: number
): number[] {
  const n = dsbSignal.length;
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  for (let i = 0; i < n; i++) re[i] = dsbSignal[i];

  fftInPlace(re, im, false);
  const df = sampleRateHz / n;
  const fv = Math.max(1, vestigialHz);

  for (let k = 0; k < n; k++) {
    const absFreq = k <= n / 2 ? k * df : (n - k) * df;
    const offset = absFreq - carrierFreqHz;

    let h = 0;
    if (offset >= fv) {
      h = 1.0;
    } else if (offset <= -fv) {
      h = 0.0;
    } else {
      // Raised-cosine / linear odd-symmetric vestigial transition around fc
      h = 0.5 * (1 + Math.sin((Math.PI * offset) / (2 * fv)));
    }
    // Scale by 2 in passband so coherent 2*cos(wc*t) LPF demodulation yields exact unit message gain
    const gain = 2 * h;
    re[k] *= gain;
    im[k] *= gain;
  }

  fftInPlace(re, im, true);
  return Array.from(re);
}

/**
 * Exact modulator taking messageFreqHz so FM modulation index beta = delta_f / f_m is calibrated,
 * SSB-USB / SSB-LSB use the Hilbert transform, and VSB uses a complementary vestigial filter.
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

  let messageHilbert: number[] | null = null;
  if (txRx.modulation === 'ssb-usb' || txRx.modulation === 'ssb-lsb') {
    messageHilbert = computeAnalyticAndComplexEnvelope(
      message,
      sampleRateHz,
      0
    ).hilbert;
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
        out[i] =
          txRx.carrierAmplitude *
          (1 + txRx.amModulationIndex * mNorm) *
          Math.cos(wcT);
        break;
      case 'dsb-sc':
      case 'vsb':
        out[i] = txRx.carrierAmplitude * mNorm * Math.cos(wcT);
        break;
      case 'ssb-usb': {
        const mHatNorm = (messageHilbert?.[i] ?? 0) / normRef;
        out[i] =
          txRx.carrierAmplitude *
          (mNorm * Math.cos(wcT) - mHatNorm * Math.sin(wcT));
        break;
      }
      case 'ssb-lsb': {
        const mHatNorm = (messageHilbert?.[i] ?? 0) / normRef;
        out[i] =
          txRx.carrierAmplitude *
          (mNorm * Math.cos(wcT) + mHatNorm * Math.sin(wcT));
        break;
      }
      case 'fm': {
        if (i > 0) {
          const prevNorm = message[i - 1] / normRef;
          phaseIntegral += 0.5 * (mNorm + prevNorm) * dt;
        }
        out[i] =
          txRx.carrierAmplitude *
          Math.cos(wcT + 2 * Math.PI * deltaF * phaseIntegral);
        break;
      }
      case 'pm':
        out[i] =
          txRx.carrierAmplitude *
          Math.cos(wcT + txRx.pmDeviationRad * mNorm);
        break;
    }
  }

  if (txRx.modulation === 'vsb') {
    const vestigialHz = Math.max(8, 0.25 * source.frequencyHz);
    return applyVsbVestigialFilter(out, sampleRateHz, txRx.carrierFrequencyHz, vestigialHz);
  }

  return out;
}

/**
 * Demodulates the received signal r(t) back toward baseband message estimate.
 */
export function demodulateSignal(
  received: readonly number[],
  config: SimulationConfig,
  effectiveChannelGain = 1.0
): number[] {
  const { sampleRateHz, source, txRx } = config;
  const n = received.length;
  const cutoff = Math.min(
    sampleRateHz * 0.45,
    Math.max(source.frequencyHz * 3.5, 140)
  );

  const agcScale = txRx.receiverAgcEnabled
    ? 1 / Math.max(0.02, effectiveChannelGain)
    : 1;
  const rx = agcScale === 1 ? received : received.map((v) => v * agcScale);
  const effCarrierAmp =
    txRx.carrierAmplitude *
    (txRx.receiverAgcEnabled ? 1 : effectiveChannelGain);

  if (txRx.demodulation === 'none' || txRx.modulation === 'baseband') {
    return applyIdealLowPassFilter(rx, sampleRateHz, cutoff);
  }

  if (txRx.demodulation === 'envelope') {
    const analytic = computeAnalyticAndComplexEnvelope(
      rx,
      sampleRateHz,
      txRx.carrierFrequencyHz
    );
    const lpf = applyIdealLowPassFilter(analytic.envelope, sampleRateHz, cutoff);
    if (txRx.modulation === 'am') {
      const denom = Math.max(0.05, effCarrierAmp * txRx.amModulationIndex);
      return lpf.map((v) => ((v - effCarrierAmp) / denom) * source.amplitude);
    }
    return lpf.map(
      (v) => (v / Math.max(0.05, effCarrierAmp)) * source.amplitude
    );
  }

  if (txRx.demodulation === 'coherent') {
    const phaseActive =
      txRx.localOscPhaseErrorEnabled ?? txRx.localOscPhaseErrorDeg !== 0;
    const freqActive =
      txRx.localOscFreqErrorEnabled ?? (txRx.localOscFreqErrorHz ?? 0) !== 0;
    const phiErrRad = phaseActive
      ? (txRx.localOscPhaseErrorDeg * Math.PI) / 180
      : 0;
    const freqErrHz = freqActive ? (txRx.localOscFreqErrorHz ?? 0) : 0;

    const mixed = new Array<number>(n);
    for (let i = 0; i < n; i++) {
      const t = i / sampleRateHz;
      const lo =
        2 *
        Math.cos(
          2 * Math.PI * (txRx.carrierFrequencyHz + freqErrHz) * t + phiErrRad
        );
      mixed[i] = rx[i] * lo;
    }
    const lpf = applyIdealLowPassFilter(mixed, sampleRateHz, cutoff);
    if (txRx.modulation === 'am') {
      let carrierDcRef = effCarrierAmp * Math.cos(phiErrRad);
      if (Math.abs(freqErrHz) > 1e-6) {
        const trim = Math.floor(n * 0.05);
        let meanDc = 0;
        let count = 0;
        for (let i = trim; i < n - trim; i++) {
          meanDc += lpf[i];
          count++;
        }
        carrierDcRef = count > 0 ? meanDc / count : 0;
      }
      const denom = Math.max(0.05, effCarrierAmp * txRx.amModulationIndex);
      return lpf.map((v) => ((v - carrierDcRef) / denom) * source.amplitude);
    }
    return lpf.map(
      (v) => (v / Math.max(0.05, effCarrierAmp)) * source.amplitude
    );
  }

  const analytic = computeAnalyticAndComplexEnvelope(
    rx,
    sampleRateHz,
    txRx.carrierFrequencyHz
  );

  if (txRx.demodulation === 'phase-pm') {
    const unwrapped = new Array<number>(n).fill(0);
    let prevAngle = Math.atan2(
      analytic.complexEnvelopeQ[0] ?? 0,
      analytic.complexEnvelopeI[0] ?? 1
    );
    unwrapped[0] = prevAngle;
    let offset = 0;

    for (let i = 1; i < n; i++) {
      const angle = Math.atan2(
        analytic.complexEnvelopeQ[i],
        analytic.complexEnvelopeI[i]
      );
      let diff = angle - prevAngle;
      while (diff > Math.PI) diff -= 2 * Math.PI;
      while (diff < -Math.PI) diff += 2 * Math.PI;
      offset += diff;
      unwrapped[i] = unwrapped[0] + offset;
      prevAngle = angle;
    }

    const kp = Math.max(0.05, txRx.pmDeviationRad);
    const scaled = unwrapped.map((phi) => (phi / kp) * source.amplitude);
    return applyIdealLowPassFilter(scaled, sampleRateHz, cutoff);
  }

  // Quadrature / analytic FM frequency discriminator
  const instFreq = new Array<number>(n).fill(0);
  const deltaF = Math.max(1, txRx.fmBeta * source.frequencyHz);

  for (let i = 1; i < n; i++) {
    const i0 = analytic.complexEnvelopeI[i - 1];
    const q0 = analytic.complexEnvelopeQ[i - 1];
    const i1 = analytic.complexEnvelopeI[i];
    const q1 = analytic.complexEnvelopeQ[i];
    const re = i1 * i0 + q1 * q0;
    const im = q1 * i0 - i1 * q0;
    const dPhi = Math.atan2(im, re);
    const freqHz = (dPhi * sampleRateHz) / (2 * Math.PI);
    instFreq[i] = (freqHz / deltaF) * source.amplitude;
  }
  instFreq[0] = instFreq[1] ?? 0;

  return applyIdealLowPassFilter(instFreq, sampleRateHz, cutoff);
}
