import type { WaveformType } from '../types/simulation';
import { computeMeanPower, generateSignalSample } from './signals';

export interface ComplexFourierCoefficient {
  n: number;
  freqHz: number;
  real: number;
  imag: number;
  magnitude: number;
  phaseRad: number | null;
  phaseDeg: number | null;
  isZero: boolean;
}

export interface FourierSeriesSample {
  t: number;
  tMs: number;
  original: number;
  reconstructed: number;
}

export interface FourierSeriesLabConfig {
  waveform: WaveformType;
  amplitude: number;
  fundamentalFreqHz: number;
  dutyCycle: number;
  harmonicsCount: number;
}

export interface FourierSeriesLabResult {
  periodSec: number;
  periodMs: number;
  omega0RadPerSec: number;
  coefficients: ComplexFourierCoefficient[];
  samples: FourierSeriesSample[];
  rmsErrorV: number;
  totalPowerW: number;
  reconstructedPowerW: number;
  powerCapturedPct: number;
}

const ZERO_MAG_THRESHOLD = 1e-6;

function normalizeZero(v: number): number {
  return Math.abs(v) < 1e-12 ? 0 : v;
}

function wrapAngleRad(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a <= -Math.PI) a += 2 * Math.PI;
  return normalizeZero(a);
}

/**
 * Computes exact analytical complex exponential Fourier series coefficients
 * c_n = (1/T0) * integral_{T0} x(t) exp(-j * n * omega0 * t) dt
 * for periodic waveforms matching signals.ts conventions.
 */
export function computeComplexFourierCoefficient(
  n: number,
  config: FourierSeriesLabConfig
): ComplexFourierCoefficient {
  const { waveform, amplitude, fundamentalFreqHz, dutyCycle } = config;
  const freqHz = n * fundamentalFreqHz;
  let real = 0;
  let imag = 0;

  if (waveform === 'sine') {
    // x(t) = A sin(2*pi*f0*t) => c_1 = -j A/2, c_{-1} = +j A/2
    if (n === 1) {
      imag = -amplitude / 2;
    } else if (n === -1) {
      imag = amplitude / 2;
    }
  } else if (waveform === 'square') {
    // Odd-symmetric +/- A square wave: c_n = -j * (2A / (n*pi)) for odd n
    if (n !== 0 && Math.abs(n) % 2 === 1) {
      imag = -(2 * amplitude) / (n * Math.PI);
    }
  } else if (waveform === 'triangle') {
    // Odd-symmetric +/- A triangle wave: |2*c_n| = 8A / (pi^2 * n^2) with alternating signs
    const absN = Math.abs(n);
    if (absN > 0 && absN % 2 === 1) {
      const k = (absN + 1) / 2;
      const altSign = k % 2 === 1 ? 1 : -1;
      const bN = (altSign * 8 * amplitude) / (Math.PI * Math.PI * absN * absN);
      // sin(n*w0*t) with n > 0 -> c_n = -j bN/2, c_{-n} = +j bN/2
      imag = n > 0 ? -bN / 2 : bN / 2;
    }
  } else {
    // Rectangular pulse train in [0, A] over [0, d*T0)
    const d = Math.min(0.95, Math.max(0.05, dutyCycle));
    if (n === 0) {
      real = amplitude * d;
      imag = 0;
    } else {
      // c_n = A*d * sinc(n*d) * exp(-j*pi*n*d)
      const angle = Math.PI * n * d;
      const magSigned = (amplitude * Math.sin(angle)) / (n * Math.PI);
      real = magSigned * Math.cos(angle);
      imag = -magSigned * Math.sin(angle);
    }
  }

  real = normalizeZero(real);
  imag = normalizeZero(imag);
  const magnitude = normalizeZero(Math.hypot(real, imag));
  const isZero = magnitude < ZERO_MAG_THRESHOLD;

  let phaseRad: number | null = null;
  let phaseDeg: number | null = null;
  if (!isZero) {
    phaseRad = wrapAngleRad(Math.atan2(imag, real));
    phaseDeg = normalizeZero((phaseRad * 180) / Math.PI);
  }

  return {
    n,
    freqHz,
    real,
    imag,
    magnitude,
    phaseRad,
    phaseDeg,
    isZero,
  };
}

/**
 * Evaluates the two-sided complex exponential Fourier series reconstruction
 * x_N(t) = sum_{n=-N}^{N} c_n exp(j * n * omega0 * t)
 * alongside full two-sided magnitude & phase spectra and Parseval power verification.
 */
export function runFourierSeriesLab(
  config: FourierSeriesLabConfig,
  periodsToDisplay = 2,
  sampleCount = 360
): FourierSeriesLabResult {
  const f0 = Math.max(1, config.fundamentalFreqHz);
  const N = Math.max(1, Math.min(25, Math.round(config.harmonicsCount)));
  const periodSec = 1 / f0;
  const periodMs = periodSec * 1000;
  const omega0RadPerSec = 2 * Math.PI * f0;

  const coefficients: ComplexFourierCoefficient[] = [];
  for (let n = -N; n <= N; n++) {
    coefficients.push(computeComplexFourierCoefficient(n, config));
  }

  const totalDuration = periodsToDisplay * periodSec;
  const samples: FourierSeriesSample[] = [];
  const origArr: number[] = [];
  const reconArr: number[] = [];
  const errArr: number[] = [];

  const sourceCfg = {
    waveform: config.waveform,
    amplitude: config.amplitude,
    frequencyHz: f0,
    phaseDeg: 0,
    dutyCycle: config.dutyCycle,
    dcOffset: 0,
    harmonicsCount: N,
  };

  for (let i = 0; i < sampleCount; i++) {
    const t = (i / (sampleCount - 1)) * totalDuration;
    const original = generateSignalSample(t, sourceCfg);

    let reconReal = 0;
    for (const c of coefficients) {
      const ang = c.n * omega0RadPerSec * t;
      reconReal += c.real * Math.cos(ang) - c.imag * Math.sin(ang);
    }

    samples.push({
      t,
      tMs: t * 1000,
      original,
      reconstructed: reconReal,
    });
    origArr.push(original);
    reconArr.push(reconReal);
    errArr.push(original - reconReal);
  }

  // Exact analytical total average power over 1 period
  let totalPowerW = 0;
  if (config.waveform === 'sine') {
    totalPowerW = (config.amplitude * config.amplitude) / 2;
  } else if (config.waveform === 'square') {
    totalPowerW = config.amplitude * config.amplitude;
  } else if (config.waveform === 'triangle') {
    totalPowerW = (config.amplitude * config.amplitude) / 3;
  } else {
    const d = Math.min(0.95, Math.max(0.05, config.dutyCycle));
    totalPowerW = config.amplitude * config.amplitude * d;
  }

  const parsevalReconPower = coefficients.reduce(
    (sum, c) => sum + c.magnitude * c.magnitude,
    0
  );
  const errPower = computeMeanPower(errArr);
  const rmsErrorV = Math.sqrt(errPower);
  const powerCapturedPct =
    totalPowerW > 1e-12
      ? Math.min(100, (parsevalReconPower / totalPowerW) * 100)
      : 100;

  return {
    periodSec,
    periodMs,
    omega0RadPerSec,
    coefficients,
    samples,
    rmsErrorV,
    totalPowerW,
    reconstructedPowerW: parsevalReconPower,
    powerCapturedPct,
  };
}
