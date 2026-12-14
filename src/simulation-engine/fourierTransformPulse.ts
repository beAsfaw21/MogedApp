export type SinglePulseType = 'rect' | 'triangle';

export interface FourierTransformPulseConfig {
  pulseType: SinglePulseType;
  amplitude: number; // V
  widthMs: number; // Total pulse width tau in ms
  shiftMs: number; // Center position t0 in ms
  maxFreqHz: number; // Display range [-maxFreqHz, +maxFreqHz]
  resolutionPoints: number; // Number of continuous frequency samples
}

export interface PulseTimeSample {
  tMs: number;
  amplitudeV: number;
}

export interface ContinuousSpectrumPoint {
  freqHz: number;
  real: number;
  imag: number;
  magnitude: number;
  phaseDeg: number | null;
  isNearNull: boolean;
}

export interface FourierTransformPulseResult {
  timeSamples: PulseTimeSample[];
  spectrum: ContinuousSpectrumPoint[];
  firstNullHz: number;
  dcValue: number; // X(0)
  totalEnergyJ: number;
  tauSec: number;
  t0Sec: number;
}

const NULL_MAG_RATIO = 1e-4;

/**
 * Normalized sinc function: sinc(u) = sin(pi * u) / (pi * u) with sinc(0) = 1.
 */
export function normalizedSinc(u: number): number {
  if (Math.abs(u) < 1e-9) return 1;
  const piU = Math.PI * u;
  return Math.sin(piU) / piU;
}

function normalizeZero(v: number): number {
  return Math.abs(v) < 1e-12 ? 0 : v;
}

/**
 * Evaluates a strictly non-periodic single pulse in time and its exact
 * analytical Continuous Fourier Transform X(f) across negative and positive frequencies.
 */
export function runFourierTransformPulseLab(
  config: FourierTransformPulseConfig
): FourierTransformPulseResult {
  const amp = Math.max(0.1, config.amplitude);
  const tauSec = Math.max(0.0005, config.widthMs / 1000);
  const t0Sec = config.shiftMs / 1000;
  const maxFreqHz = Math.max(100, config.maxFreqHz);
  const freqPoints = Math.max(101, Math.round(config.resolutionPoints) | 1); // ensure odd so f=0 is exact

  // Time window centered to always capture shifted pulse comfortably
  const halfSpanMs = Math.max(15, config.widthMs * 2.2 + Math.abs(config.shiftMs) + 4);
  const timeCount = 321;
  const timeSamples: PulseTimeSample[] = [];
  const halfTau = tauSec / 2;

  for (let i = 0; i < timeCount; i++) {
    const tMs = -halfSpanMs + (i / (timeCount - 1)) * (2 * halfSpanMs);
    const tSec = tMs / 1000;
    const dt = Math.abs(tSec - t0Sec);

    let amplitudeV = 0;
    if (config.pulseType === 'rect') {
      amplitudeV = dt <= halfTau ? amp : 0;
    } else {
      // Single triangular pulse of total support width tau (half-width tau/2)
      amplitudeV = dt <= halfTau ? amp * (1 - dt / halfTau) : 0;
    }
    timeSamples.push({ tMs, amplitudeV });
  }

  // Peak magnitude X(0) for clean spectral-null masking on phase plot
  const dcValue = config.pulseType === 'rect' ? amp * tauSec : (amp * tauSec) / 2;
  const firstNullHz = config.pulseType === 'rect' ? 1 / tauSec : 2 / tauSec;
  const totalEnergyJ =
    config.pulseType === 'rect' ? amp * amp * tauSec : (amp * amp * tauSec) / 3;

  const magNullCutoff = Math.max(1e-9, dcValue * NULL_MAG_RATIO);
  const spectrum: ContinuousSpectrumPoint[] = [];

  for (let i = 0; i < freqPoints; i++) {
    const freqHz = -maxFreqHz + (i / (freqPoints - 1)) * (2 * maxFreqHz);

    // Base zero-centered real transform X0(f)
    let x0Real = 0;
    if (config.pulseType === 'rect') {
      x0Real = amp * tauSec * normalizedSinc(freqHz * tauSec);
    } else {
      const s = normalizedSinc((freqHz * tauSec) / 2);
      x0Real = 0.5 * amp * tauSec * s * s;
    }

    // Apply time-shift property: X(f) = X0(f) * exp(-j * 2*pi*f*t0)
    const phaseShift = -2 * Math.PI * freqHz * t0Sec;
    const real = normalizeZero(x0Real * Math.cos(phaseShift));
    const imag = normalizeZero(x0Real * Math.sin(phaseShift));
    const magnitude = normalizeZero(Math.hypot(real, imag));
    const isNearNull = magnitude < magNullCutoff;

    let phaseDeg: number | null = null;
    if (!isNearNull) {
      const rad = Math.atan2(imag, real);
      phaseDeg = normalizeZero((rad * 180) / Math.PI);
      if (Object.is(phaseDeg, -0)) phaseDeg = 0;
    }

    spectrum.push({
      freqHz,
      real,
      imag,
      magnitude,
      phaseDeg,
      isNearNull,
    });
  }

  return {
    timeSamples,
    spectrum,
    firstNullHz,
    dcValue,
    totalEnergyJ,
    tauSec,
    t0Sec,
  };
}
