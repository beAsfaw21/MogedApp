import { fftInPlace } from './fourier';

export interface AnalyticSignalResult {
  hilbert: number[];
  envelope: number[];
  instantaneousPhaseRad: number[];
  complexEnvelopeI: number[];
  complexEnvelopeQ: number[];
}

/**
 * Computes the discrete Hilbert transform via FFT frequency-domain phase shifting:
 * H(f) = -j * sgn(f) for positive frequencies, +j for negative frequencies, 0 at DC & Nyquist.
 * Also derives the analytic signal z(t) = x(t) + j*x_hat(t) and baseband complex envelope
 * z_tilde(t) = z(t) * exp(-j * 2*pi*fc*t) = I(t) + j*Q(t).
 */
export function computeAnalyticAndComplexEnvelope(
  signal: readonly number[],
  sampleRateHz: number,
  carrierFreqHz: number
): AnalyticSignalResult {
  const n = signal.length;
  const re = new Float64Array(n);
  const im = new Float64Array(n);

  for (let i = 0; i < n; i++) {
    re[i] = signal[i];
  }

  fftInPlace(re, im, false);

  // Build analytic signal spectrum Z[k] = 2*X[k] for 1..N/2-1, X[k] at 0 and N/2, 0 for N/2+1..N-1
  const half = n >> 1;
  for (let k = 1; k < half; k++) {
    re[k] *= 2;
    im[k] *= 2;
  }
  for (let k = half + 1; k < n; k++) {
    re[k] = 0;
    im[k] = 0;
  }

  fftInPlace(re, im, true);

  const hilbert = new Array<number>(n);
  const envelope = new Array<number>(n);
  const instantaneousPhaseRad = new Array<number>(n);
  const complexEnvelopeI = new Array<number>(n);
  const complexEnvelopeQ = new Array<number>(n);

  for (let i = 0; i < n; i++) {
    const xReal = signal[i];
    const xImag = im[i];
    hilbert[i] = xImag;
    envelope[i] = Math.hypot(xReal, xImag);
    instantaneousPhaseRad[i] = Math.atan2(xImag, xReal);

    const t = i / sampleRateHz;
    const angle = 2 * Math.PI * carrierFreqHz * t;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

    // z(t) * exp(-j * wc * t) = (xReal + j*xImag) * (cosA - j*sinA)
    complexEnvelopeI[i] = xReal * cosA + xImag * sinA;
    complexEnvelopeQ[i] = xImag * cosA - xReal * sinA;
  }

  return {
    hilbert,
    envelope,
    instantaneousPhaseRad,
    complexEnvelopeI,
    complexEnvelopeQ,
  };
}
