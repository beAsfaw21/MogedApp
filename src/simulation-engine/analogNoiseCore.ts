import { fftInPlace } from './fourier';
import { computeMeanPower, createSeededRng } from './signals';

export type Ch4WaveformType = 'sine' | 'triangle' | 'pulse' | 'square';
export type Ch4ModulationScheme = 'am' | 'dsb-sc' | 'ssb' | 'pm' | 'fm';
export type SsbSideband = 'usb' | 'lsb';

export interface MessageWaveformParams {
  waveform: Ch4WaveformType;
  amplitude: number; // A_m (V)
  frequencyHz: number; // f_m (Hz)
  dcOffset: number; // V
  dutyCycle: number; // [0.05, 0.95] for pulse and square
}

export interface GeneratedMessageSignal {
  samples: number[];
  acSamples: number[];
  dcMean: number;
  powerTotalW: number;
  powerAcW: number;
  peakAbsAcV: number;
  effectiveBandwidthHz: number;
}

/**
 * Generates a single sample of the four selectable Chapter 4 waveforms.
 * Distinguishes strictly between:
 *  - 'pulse': unipolar rectangular pulse train in [0, A_m] + dcOffset
 *  - 'square': bipolar square wave in [-A_m, +A_m] + dcOffset
 */
export function sampleCh4Waveform(t: number, params: MessageWaveformParams): number {
  const { waveform, amplitude, frequencyHz, dcOffset, dutyCycle } = params;
  const cycles = frequencyHz * t;
  const frac = ((cycles % 1) + 1) % 1;
  const clampedDuty = Math.min(0.95, Math.max(0.05, dutyCycle));

  let ac = 0;
  switch (waveform) {
    case 'sine':
      ac = amplitude * Math.sin(2 * Math.PI * frequencyHz * t);
      break;
    case 'triangle':
      if (frac < 0.25) {
        ac = amplitude * (4 * frac);
      } else if (frac < 0.75) {
        ac = amplitude * (2 - 4 * frac);
      } else {
        ac = amplitude * (4 * frac - 4);
      }
      break;
    case 'pulse':
      ac = frac < clampedDuty ? amplitude : 0;
      break;
    case 'square':
      ac = frac < clampedDuty ? amplitude : -amplitude;
      break;
  }

  return ac + dcOffset;
}

/**
 * Generates a full time-domain message vector along with AC-coupled version and power metrics.
 */
export function generateMessageVector(
  sampleCount: number,
  sampleRateHz: number,
  params: MessageWaveformParams
): GeneratedMessageSignal {
  const dt = 1 / sampleRateHz;
  const samples = new Array<number>(sampleCount);
  let sum = 0;

  for (let i = 0; i < sampleCount; i++) {
    const val = sampleCh4Waveform(i * dt, params);
    samples[i] = val;
    sum += val;
  }

  const dcMean = sum / Math.max(1, sampleCount);
  const acSamples = new Array<number>(sampleCount);
  let peakAbsAcV = 0;
  for (let i = 0; i < sampleCount; i++) {
    const ac = samples[i] - dcMean;
    acSamples[i] = ac;
    const absAc = Math.abs(ac);
    if (absAc > peakAbsAcV) peakAbsAcV = absAc;
  }

  const powerTotalW = computeMeanPower(samples);
  const powerAcW = computeMeanPower(acSamples);

  // Effective message bandwidth W used for filtering and spectral bounds
  let harmonicMultiplier = 1;
  if (params.waveform === 'triangle') harmonicMultiplier = 3;
  else if (params.waveform === 'square' || params.waveform === 'pulse') harmonicMultiplier = 5;

  return {
    samples,
    acSamples,
    dcMean,
    powerTotalW,
    powerAcW,
    peakAbsAcV: Math.max(1e-6, peakAbsAcV),
    effectiveBandwidthHz: params.frequencyHz * harmonicMultiplier,
  };
}

/**
 * Exact frequency-domain discrete Hilbert transform of a real signal.
 * Multiplies positive frequencies by -j and negative frequencies by +j.
 */
export function computeHilbertTransform(signal: readonly number[]): number[] {
  const n = signal.length;
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  for (let i = 0; i < n; i++) re[i] = signal[i];

  fftInPlace(re, im, false);

  const half = n >> 1;
  // DC and Nyquist -> 0
  re[0] = 0;
  im[0] = 0;
  re[half] = 0;
  im[half] = 0;

  // Positive freqs: multiply by -j => (a + jb)(-j) = b - ja
  for (let k = 1; k < half; k++) {
    const r = re[k];
    const i = im[k];
    re[k] = i;
    im[k] = -r;
  }
  // Negative freqs: multiply by +j => (a + jb)(j) = -b + ja
  for (let k = half + 1; k < n; k++) {
    const r = re[k];
    const i = im[k];
    re[k] = -i;
    im[k] = r;
  }

  fftInPlace(re, im, true);
  return Array.from(re);
}

/**
 * Extracts complex baseband envelope z_bb(t) = I(t) + j Q(t) centered at carrierFreqHz.
 * Includes exact positive-frequency analytic projection (2 * u(f)) so baseband has unit gain.
 */
export function extractComplexBaseband(
  passbandSignal: readonly number[],
  sampleRateHz: number,
  carrierFreqHz: number
): { iComp: number[]; qComp: number[]; envelope: number[] } {
  const n = passbandSignal.length;
  const hilbert = computeHilbertTransform(passbandSignal);
  const iComp = new Array<number>(n);
  const qComp = new Array<number>(n);
  const envelope = new Array<number>(n);
  const dt = 1 / sampleRateHz;

  for (let k = 0; k < n; k++) {
    const xr = passbandSignal[k];
    const xi = hilbert[k];
    envelope[k] = Math.hypot(xr, xi);

    const phi = 2 * Math.PI * carrierFreqHz * (k * dt);
    const cosP = Math.cos(phi);
    const sinP = Math.sin(phi);
    // z(t) * e^{-j w_c t}
    iComp[k] = xr * cosP + xi * sinP;
    qComp[k] = xi * cosP - xr * sinP;
  }

  return { iComp, qComp, envelope };
}

/**
 * Ideal zero-phase frequency-domain bandpass filter over positive passband [lowHz, highHz].
 * Zeroes DC when lowHz > 0. Optionally rescales passband by exact bandwidth ratio sqrt(targetBw / actualBinBw)
 * to eliminate finite-bin quantization error in noise power calibration.
 */
export function applyBandpassFilter(
  signal: readonly number[],
  sampleRateHz: number,
  lowHz: number,
  highHz: number,
  rescaleToTargetBw?: number
): { filtered: number[]; binBandwidthHz: number } {
  const n = signal.length;
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  for (let i = 0; i < n; i++) re[i] = signal[i];

  fftInPlace(re, im, false);
  const df = sampleRateHz / n;
  const half = n >> 1;

  let passedBinWeight = 0;
  for (let k = 0; k < n; k++) {
    const absFreq = k <= half ? k * df : (n - k) * df;
    const inBand =
      absFreq >= Math.max(0, lowHz) &&
      absFreq <= Math.min(sampleRateHz / 2, highHz) &&
      !(lowHz > 0 && k === 0);

    if (!inBand) {
      re[k] = 0;
      im[k] = 0;
    } else {
      // Positive-frequency equivalent bin weight (DC and Nyquist count 0.5 in positive band)
      passedBinWeight += k === 0 || k === half ? 0.5 : 0.5;
    }
  }

  const binBandwidthHz = passedBinWeight * df;

  if (rescaleToTargetBw !== undefined && rescaleToTargetBw > 0 && binBandwidthHz > 0) {
    const scale = Math.sqrt(rescaleToTargetBw / binBandwidthHz);
    for (let k = 0; k < n; k++) {
      re[k] *= scale;
      im[k] *= scale;
    }
  }

  fftInPlace(re, im, true);
  return {
    filtered: Array.from(re),
    binBandwidthHz,
  };
}

/**
 * Ideal zero-phase lowpass filter over [0, cutoffHz].
 */
export function applyLowPassFilterZeroPhase(
  signal: readonly number[],
  sampleRateHz: number,
  cutoffHz: number
): number[] {
  return applyBandpassFilter(signal, sampleRateHz, 0, cutoffHz).filtered;
}

export function attenuationDbToLinearGain(attenuationDb: number): number {
  return Math.pow(10, -attenuationDb / 20);
}

export function linearGainToAttenuationDb(gain: number): number {
  const safe = Math.max(1e-6, gain);
  return -20 * Math.log10(safe);
}

export function applyChannelAttenuation(
  signal: readonly number[],
  gainLinear: number
): number[] {
  const out = new Array<number>(signal.length);
  for (let i = 0; i < signal.length; i++) {
    out[i] = signal[i] * gainLinear;
  }
  return out;
}

export interface BandLimitedAwgnOptions {
  length: number;
  sampleRateHz: number;
  centerFreqHz: number;
  bandwidthHz: number;
  oneSidedN0: number; // W/Hz (so two-sided PSD = oneSidedN0 / 2)
  seed: number;
  passbandRangeOverride?: { lowHz: number; highHz: number };
}

export interface BandLimitedAwgnResult {
  rawWhite: number[];
  bandLimited: number[];
  passbandLowHz: number;
  passbandHighHz: number;
  effectiveBandwidthHz: number;
  theoreticalVariance: number;
  measuredVariance: number;
  measuredMean: number;
}

/**
 * Generates statistically independent zero-mean white Gaussian noise with two-sided PSD N0/2,
 * then truly band-limits it via a frequency-domain brick-wall bandpass filter of width B.
 */
export function generateBandLimitedAwgn(
  opts: BandLimitedAwgnOptions
): BandLimitedAwgnResult {
  const {
    length,
    sampleRateHz,
    centerFreqHz,
    bandwidthHz,
    oneSidedN0,
    seed,
    passbandRangeOverride,
  } = opts;

  const nyquist = sampleRateHz / 2;
  const lowHz = passbandRangeOverride
    ? Math.max(0, passbandRangeOverride.lowHz)
    : Math.max(0, centerFreqHz - bandwidthHz / 2);
  const highHz = passbandRangeOverride
    ? Math.min(nyquist, passbandRangeOverride.highHz)
    : Math.min(nyquist, centerFreqHz + bandwidthHz / 2);

  const effectiveBw = Math.max(0, highHz - lowHz);
  const theoreticalVariance = Math.max(0, oneSidedN0 * effectiveBw);

  const rawWhite = new Array<number>(length);
  if (oneSidedN0 <= 0 || effectiveBw <= 0) {
    rawWhite.fill(0);
    return {
      rawWhite,
      bandLimited: new Array<number>(length).fill(0),
      passbandLowHz: lowHz,
      passbandHighHz: highHz,
      effectiveBandwidthHz: effectiveBw,
      theoreticalVariance: 0,
      measuredVariance: 0,
      measuredMean: 0,
    };
  }

  // Raw white noise across [-fs/2, +fs/2] has variance = (N0/2) * fs
  const whiteVariance = (oneSidedN0 / 2) * sampleRateHz;
  const whiteStd = Math.sqrt(whiteVariance);
  const rng = createSeededRng(seed);

  for (let i = 0; i < length; i += 2) {
    const u1 = Math.max(1e-12, rng());
    const u2 = rng();
    const mag = whiteStd * Math.sqrt(-2.0 * Math.log(u1));
    rawWhite[i] = mag * Math.cos(2 * Math.PI * u2);
    if (i + 1 < length) {
      rawWhite[i + 1] = mag * Math.sin(2 * Math.PI * u2);
    }
  }

  // Truly band-limit the white noise using ideal zero-phase frequency-domain bandpass filtering
  const { filtered: bandLimited } = applyBandpassFilter(
    rawWhite,
    sampleRateHz,
    lowHz,
    highHz,
    effectiveBw
  );

  let sum = 0;
  for (let i = 0; i < length; i++) sum += bandLimited[i];
  const measuredMean = sum / Math.max(1, length);

  let sumSq = 0;
  for (let i = 0; i < length; i++) {
    const d = bandLimited[i] - measuredMean;
    sumSq += d * d;
  }
  const measuredVariance = sumSq / Math.max(1, length);

  return {
    rawWhite,
    bandLimited,
    passbandLowHz: lowHz,
    passbandHighHz: highHz,
    effectiveBandwidthHz: effectiveBw,
    theoreticalVariance,
    measuredVariance,
    measuredMean,
  };
}

export interface ModulateParams {
  scheme: Ch4ModulationScheme;
  carrierAmplitude: number; // A_c
  carrierFreqHz: number; // f_c
  sampleRateHz: number; // f_s
  amKa: number; // k_a in s(t) = Ac[1 + k_a m(t)] cos(wc t)
  ssbSideband: SsbSideband;
  pmKp: number; // k_p (rad/V) in s(t) = Ac cos(wc t + k_p m(t))
  fmKf: number; // k_f (Hz/V) in s(t) = Ac cos(wc t + 2*pi*k_f * int m(t) dt)
}

export interface ModulatedOutput {
  transmitted: number[];
  instFreqHz: number[];
  instPhaseRad: number[];
}

/**
 * Pure modular analog modulator implementing exact textbook time-domain equations
 * for AM (DSB-LC), DSB-SC, SSB (Hilbert phasing), PM, and FM.
 */
export function modulateAnalogSignal(
  message: readonly number[],
  params: ModulateParams
): ModulatedOutput {
  const n = message.length;
  const dt = 1 / params.sampleRateHz;
  const transmitted = new Array<number>(n);
  const instFreqHz = new Array<number>(n).fill(params.carrierFreqHz);
  const instPhaseRad = new Array<number>(n).fill(0);

  const hilbertMsg = params.scheme === 'ssb' ? computeHilbertTransform(message) : null;
  let integralM = 0;

  for (let i = 0; i < n; i++) {
    const t = i * dt;
    const wcT = 2 * Math.PI * params.carrierFreqHz * t;
    const m = message[i];

    switch (params.scheme) {
      case 'am':
        transmitted[i] = params.carrierAmplitude * (1 + params.amKa * m) * Math.cos(wcT);
        break;
      case 'dsb-sc':
        transmitted[i] = params.carrierAmplitude * m * Math.cos(wcT);
        break;
      case 'ssb': {
        const mHat = hilbertMsg?.[i] ?? 0;
        const sign = params.ssbSideband === 'usb' ? -1 : 1;
        transmitted[i] =
          params.carrierAmplitude * (m * Math.cos(wcT) + sign * mHat * Math.sin(wcT));
        break;
      }
      case 'pm': {
        const phi = params.pmKp * m;
        instPhaseRad[i] = phi;
        const dMdt =
          i > 0 && i < n - 1
            ? (message[i + 1] - message[i - 1]) / (2 * dt)
            : i === 0 && n > 1
              ? (message[1] - message[0]) / dt
              : n > 1
                ? (message[n - 1] - message[n - 2]) / dt
                : 0;
        instFreqHz[i] = params.carrierFreqHz + (params.pmKp / (2 * Math.PI)) * dMdt;
        transmitted[i] = params.carrierAmplitude * Math.cos(wcT + phi);
        break;
      }
      case 'fm': {
        if (i > 0) {
          integralM += 0.5 * (message[i - 1] + m) * dt;
        }
        const phi = 2 * Math.PI * params.fmKf * integralM;
        instPhaseRad[i] = phi;
        instFreqHz[i] = params.carrierFreqHz + params.fmKf * m;
        transmitted[i] = params.carrierAmplitude * Math.cos(wcT + phi);
        break;
      }
    }
  }

  return { transmitted, instFreqHz, instPhaseRad };
}

export interface DemodulateParams {
  scheme: Ch4ModulationScheme;
  carrierFreqHz: number;
  sampleRateHz: number;
  basebandCutoffHz: number;
}

/**
 * Mathematically grounded demodulators for all five analog schemes:
 *  - AM: Envelope detection |z(t)| followed by baseband LPF & DC removal
 *  - DSB-SC / SSB: Coherent synchronous product detection 2*cos(wc*t) + LPF
 *  - PM: Unwrapped analytic phase demodulation + LPF
 *  - FM: Quadrature discrete phase-difference discriminator + LPF
 */
export function demodulateAnalogSignal(
  received: readonly number[],
  params: DemodulateParams
): number[] {
  const { scheme, carrierFreqHz, sampleRateHz, basebandCutoffHz } = params;
  const n = received.length;
  const cutoff = Math.min(sampleRateHz * 0.45, Math.max(4, basebandCutoffHz));

  if (scheme === 'am') {
    const { envelope } = extractComplexBaseband(received, sampleRateHz, carrierFreqHz);
    const lpf = applyLowPassFilterZeroPhase(envelope, sampleRateHz, cutoff);
    // Remove carrier DC bias in interior steady-state window
    const start = Math.min(32, Math.floor(n * 0.05));
    const end = Math.max(start + 1, n - start);
    let mean = 0;
    for (let i = start; i < end; i++) mean += lpf[i];
    mean /= end - start;
    return lpf.map((v) => v - mean);
  }

  if (scheme === 'dsb-sc' || scheme === 'ssb') {
    const dt = 1 / sampleRateHz;
    const mixed = new Array<number>(n);
    for (let i = 0; i < n; i++) {
      mixed[i] = received[i] * 2 * Math.cos(2 * Math.PI * carrierFreqHz * (i * dt));
    }
    return applyLowPassFilterZeroPhase(mixed, sampleRateHz, cutoff);
  }

  const { iComp, qComp } = extractComplexBaseband(received, sampleRateHz, carrierFreqHz);

  if (scheme === 'pm') {
    const unwrapped = new Array<number>(n);
    let prev = Math.atan2(qComp[0] ?? 0, iComp[0] ?? 1);
    unwrapped[0] = prev;
    let offset = 0;

    for (let i = 1; i < n; i++) {
      const angle = Math.atan2(qComp[i], iComp[i]);
      let diff = angle - prev;
      while (diff > Math.PI) diff -= 2 * Math.PI;
      while (diff < -Math.PI) diff += 2 * Math.PI;
      offset += diff;
      unwrapped[i] = unwrapped[0] + offset;
      prev = angle;
    }

    const lpf = applyLowPassFilterZeroPhase(unwrapped, sampleRateHz, cutoff);
    const start = Math.min(32, Math.floor(n * 0.05));
    const end = Math.max(start + 1, n - start);
    let mean = 0;
    for (let i = start; i < end; i++) mean += lpf[i];
    mean /= end - start;
    return lpf.map((v) => v - mean);
  }

  // FM quadrature frequency discriminator
  const instFreqOffset = new Array<number>(n);
  instFreqOffset[0] = 0;
  for (let i = 1; i < n; i++) {
    const re = iComp[i] * iComp[i - 1] + qComp[i] * qComp[i - 1];
    const im = qComp[i] * iComp[i - 1] - iComp[i] * qComp[i - 1];
    const dPhi = Math.atan2(im, re);
    instFreqOffset[i] = (dPhi * sampleRateHz) / (2 * Math.PI);
  }
  instFreqOffset[0] = instFreqOffset[1] ?? 0;

  return applyLowPassFilterZeroPhase(instFreqOffset, sampleRateHz, cutoff);
}

export interface SpectralAnalysisResult {
  singleSidedFreqs: number[];
  singleSidedMagV: number[];
  singleSidedPsdWPerHz: number[]; // PSD over positive freqs [0, fs/2) -> integral equals total power
  twoSidedFreqs: number[];
  twoSidedMagV: number[];
  twoSidedPsdWPerHz: number[]; // Two-sided PSD over [-fs/2, fs/2) -> integral equals total power
  dfHz: number;
}

/**
 * Computes calibrated single-sided and two-sided magnitude spectra and Power Spectral Density (PSD).
 * Uses Hann window with coherent amplitude gain compensation (for tones) and ENBW normalization (for PSD).
 */
export function computeCalibratedSpectrumAndPsd(
  signal: readonly number[],
  sampleRateHz: number
): SpectralAnalysisResult {
  const n = signal.length;
  const re = new Float64Array(n);
  const im = new Float64Array(n);

  let winSum = 0;
  let winSqSum = 0;
  for (let i = 0; i < n; i++) {
    const w = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (n - 1)));
    winSum += w;
    winSqSum += w * w;
    re[i] = signal[i] * w;
  }

  fftInPlace(re, im, false);
  const half = n >> 1;
  const dfHz = sampleRateHz / n;

  const singleSidedFreqs = new Array<number>(half);
  const singleSidedMagV = new Array<number>(half);
  const singleSidedPsdWPerHz = new Array<number>(half);

  for (let k = 0; k < half; k++) {
    const mag = Math.hypot(re[k], im[k]);
    singleSidedFreqs[k] = k * dfHz;
    // Coherent amplitude normalization for sinusoidal tones
    const ampScale = k === 0 ? 1 / winSum : 2 / winSum;
    singleSidedMagV[k] = mag * ampScale;

    // Power Spectral Density normalization: sum_k(PSD[k] * df) = mean(x^2)
    const twoSidedBinPsd = (mag * mag) / (sampleRateHz * winSqSum);
    singleSidedPsdWPerHz[k] = k === 0 ? twoSidedBinPsd : 2 * twoSidedBinPsd;
  }

  const twoSidedFreqs = new Array<number>(n);
  const twoSidedMagV = new Array<number>(n);
  const twoSidedPsdWPerHz = new Array<number>(n);

  for (let idx = 0; idx < n; idx++) {
    const signedK = idx - half;
    const bin = signedK >= 0 ? signedK : n + signedK;
    const mag = Math.hypot(re[bin], im[bin]);
    twoSidedFreqs[idx] = signedK * dfHz;
    twoSidedMagV[idx] = mag / winSum;
    twoSidedPsdWPerHz[idx] = (mag * mag) / (sampleRateHz * winSqSum);
  }

  return {
    singleSidedFreqs,
    singleSidedMagV,
    singleSidedPsdWPerHz,
    twoSidedFreqs,
    twoSidedMagV,
    twoSidedPsdWPerHz,
    dfHz,
  };
}

export interface NoiseHistogramBin {
  center: number;
  empiricalPdf: number;
  theoreticalPdf: number;
  count: number;
}

export function computeGaussianHistogram(
  samples: readonly number[],
  theoreticalVariance: number,
  binCount = 31
): NoiseHistogramBin[] {
  const n = samples.length;
  if (n === 0 || theoreticalVariance <= 1e-18) {
    return [];
  }

  const sigma = Math.sqrt(theoreticalVariance);
  const rangeHalf = 4.0 * sigma;
  const minVal = -rangeHalf;
  const maxVal = rangeHalf;
  const binWidth = (maxVal - minVal) / binCount;
  const counts = new Array<number>(binCount).fill(0);

  for (let i = 0; i < n; i++) {
    const idx = Math.floor((samples[i] - minVal) / binWidth);
    if (idx >= 0 && idx < binCount) {
      counts[idx]++;
    }
  }

  const invSqrt2PiSigma = 1 / Math.sqrt(2 * Math.PI * theoreticalVariance);

  return counts.map((count, idx) => {
    const center = minVal + (idx + 0.5) * binWidth;
    const empiricalPdf = count / (n * binWidth);
    const theoreticalPdf =
      invSqrt2PiSigma * Math.exp(-(center * center) / (2 * theoreticalVariance));
    return { center, empiricalPdf, theoreticalPdf, count };
  });
}

export function toDb(linear: number, floorDb = -120): number {
  if (!Number.isFinite(linear) || linear <= 0) return floorDb;
  return Math.max(floorDb, 10 * Math.log10(linear));
}
