export type PropertyPulseShape = 'rect' | 'tri';

export type FourierPropertyId =
  | 'time-shifting'
  | 'freq-shifting'
  | 'linearity'
  | 'time-diff'
  | 'time-scaling'
  | 'freq-diff'
  | 'duality-shift';

export type FreqShiftMode = 'complex-exp' | 'real-cosine';
export type DualMode = 'duality' | 'combined-shift';

export interface FourierPropertiesConfig {
  pulseShape: PropertyPulseShape;
  amplitude: number; // A in V
  durationMs: number; // T in ms
  baseShiftMs: number; // Base time position t_base in ms
  maxFreqHz: number; // Display span [-maxFreqHz, +maxFreqHz]
  activeProperty: FourierPropertyId;

  // Property-specific parameters
  timeShiftMs: number; // t0 for time-shifting & combined-shift
  freqShiftHz: number; // f0 for freq-shifting & combined-shift
  freqShiftMode: FreqShiftMode; // complex exponential vs real cosine

  // Linearity second signal & weights
  weightA: number;
  weightB: number;
  secondPulseShape: PropertyPulseShape;
  secondDurationMs: number;
  secondShiftMs: number;

  // Time scaling factor a (non-zero)
  timeScaleA: number;

  // Duality & Dual-shift
  dualMode: DualMode;
  dualityBandwidthHz: number; // B in Hz for sinc(Bt) <-> (1/B)rect(f/B)
}

export interface DiracImpulseMarker {
  tMs: number;
  weightV: number; // Impulse area in V (which equals V·s/s)
  label: string;
}

export interface DomainTimePoint {
  tMs: number;
  origReal: number;
  origImag: number;
  transReal: number;
  transImag: number;
  aux1Real?: number; // e.g., a*x1(t) for linearity
  aux2Real?: number; // e.g., b*x2(t) for linearity
}

export interface DomainFreqPoint {
  freqHz: number;
  origReal: number;
  origImag: number;
  origMag: number;
  origPhaseDeg: number | null;
  transReal: number;
  transImag: number;
  transMag: number;
  transPhaseDeg: number | null;
  aux1Mag?: number;
  aux2Mag?: number;
}

export interface PropertySummaryMeta {
  id: FourierPropertyId;
  title: string;
  shortTitle: string;
  identityLatex: string;
  originalLatex: string;
  transformedLatex: string;
  explanation: string;
  whatChanges: string;
  whatStaysUnchanged: string;
  timeUnitsLabel: string;
  transTimeUnitsLabel: string;
  freqUnitsLabel: string;
  transFreqUnitsLabel: string;
  usesSeparateTransTimeAxis: boolean;
  usesSeparateTransFreqAxis: boolean;
  isTransTimeComplex: boolean;
}

export interface FourierPropertiesResult {
  timeSamples: DomainTimePoint[];
  spectrum: DomainFreqPoint[];
  impulses: DiracImpulseMarker[];
  meta: PropertySummaryMeta;
  origPeakTime: number;
  transPeakTime: number;
  origPeakMag: number;
  transPeakMag: number;
  origEnergyJ: number;
  transEnergyJ: number | null; // null if infinite energy (e.g. ideal impulse derivative of rect)
}

export function createDefaultFourierPropertiesConfig(): FourierPropertiesConfig {
  return {
    pulseShape: 'rect',
    amplitude: 2.0,
    durationMs: 4.0,
    baseShiftMs: 0.0,
    maxFreqHz: 1000,
    activeProperty: 'time-shifting',
    timeShiftMs: 2.5,
    freqShiftHz: 350,
    freqShiftMode: 'complex-exp',
    weightA: 1.0,
    weightB: 0.8,
    secondPulseShape: 'tri',
    secondDurationMs: 2.5,
    secondShiftMs: 2.0,
    timeScaleA: 2.0,
    dualMode: 'duality',
    dualityBandwidthHz: 250,
  };
}

/**
 * Normalized sinc(u) = sin(pi * u) / (pi * u), with sinc(0) = 1.
 */
export function normalizedSinc(u: number): number {
  if (Math.abs(u) < 1e-7) {
    const piU = Math.PI * u;
    return 1 - (piU * piU) / 6;
  }
  const piU = Math.PI * u;
  return Math.sin(piU) / piU;
}

/**
 * Derivative d/du [sinc(u)] with exact Taylor expansion near u = 0 to prevent 0/0 cancellation.
 */
export function normalizedSincDerivative(u: number): number {
  if (Math.abs(u) < 1e-4) {
    const pi2 = Math.PI * Math.PI;
    return (-pi2 * u) / 3 + (pi2 * pi2 * u * u * u) / 30;
  }
  const piU = Math.PI * u;
  return (piU * Math.cos(piU) - Math.sin(piU)) / (Math.PI * u * u);
}

/**
 * Evaluate base pulse x(t) = A * pulse((t - tBase) / T).
 * - rect(u) = 1 for |u| <= 0.5 (duration T)
 * - tri(u)  = max(0, 1 - |u|) for |u| <= 1 (half-width T, total support 2T)
 */
export function evalPulseTime(
  tSec: number,
  shape: PropertyPulseShape,
  amp: number,
  tSecWidth: number,
  shiftSec: number
): number {
  const u = (tSec - shiftSec) / tSecWidth;
  if (shape === 'rect') {
    return Math.abs(u) <= 0.5 ? amp : 0;
  }
  const absU = Math.abs(u);
  return absU <= 1 ? amp * (1 - absU) : 0;
}

/**
 * Exact Continuous Fourier Transform X(f) = \int x(t) e^{-j 2\pi f t} dt
 * for x(t) = A * pulse((t - shiftSec) / tSecWidth).
 */
export function evalPulseFreq(
  fHz: number,
  shape: PropertyPulseShape,
  amp: number,
  tSecWidth: number,
  shiftSec: number
): { real: number; imag: number } {
  const s = normalizedSinc(fHz * tSecWidth);
  const x0 = shape === 'rect' ? amp * tSecWidth * s : amp * tSecWidth * s * s;
  const angle = -2 * Math.PI * fHz * shiftSec;
  return {
    real: x0 * Math.cos(angle),
    imag: x0 * Math.sin(angle),
  };
}

/**
 * Exact derivative dX/df of X(f) = \int x(t) e^{-j 2\pi f t} dt.
 */
export function evalPulseFreqDerivative(
  fHz: number,
  shape: PropertyPulseShape,
  amp: number,
  tSecWidth: number,
  shiftSec: number
): { real: number; imag: number } {
  const u = fHz * tSecWidth;
  const s = normalizedSinc(u);
  const ds = normalizedSincDerivative(u);
  const x0 = shape === 'rect' ? amp * tSecWidth * s : amp * tSecWidth * s * s;
  const dx0df =
    shape === 'rect'
      ? amp * tSecWidth * tSecWidth * ds
      : 2 * amp * tSecWidth * tSecWidth * s * ds;

  // d/df [X0(f) * e^{-j2*pi*f*t0}] = (dx0df - j*2*pi*t0*X0(f)) * e^{-j2*pi*f*t0}
  const innerReal = dx0df;
  const innerImag = -2 * Math.PI * shiftSec * x0;
  const angle = -2 * Math.PI * fHz * shiftSec;
  const c = Math.cos(angle);
  const sn = Math.sin(angle);
  return {
    real: innerReal * c - innerImag * sn,
    imag: innerReal * sn + innerImag * c,
  };
}

function cleanZero(v: number): number {
  return Math.abs(v) < 1e-13 ? 0 : v;
}

function computePhaseDeg(real: number, imag: number, mag: number, cutoff: number): number | null {
  if (mag < cutoff) return null;
  let deg = (Math.atan2(imag, real) * 180) / Math.PI;
  if (Math.abs(deg) < 1e-9) deg = 0;
  // Normalize -180 to +180 cleanly
  if (deg <= -179.999) deg = 180;
  return deg;
}

export function computeNonZeroScale(a: number): number {
  if (Math.abs(a) < 0.15) return a < 0 ? -0.25 : 0.25;
  return a;
}

export function runFourierPropertiesLab(
  rawConfig: FourierPropertiesConfig
): FourierPropertiesResult {
  const amp = Math.max(0.1, rawConfig.amplitude);
  const T = Math.max(0.0005, rawConfig.durationMs / 1000);
  const tBase = rawConfig.baseShiftMs / 1000;
  const maxFreqHz = Math.max(200, rawConfig.maxFreqHz);
  const shape = rawConfig.pulseShape;
  const scaleA = computeNonZeroScale(rawConfig.timeScaleA);

  // Determine comfortable time window covering both original and transformed signals
  let halfSpanMs = Math.max(14, rawConfig.durationMs * 2.5 + Math.abs(rawConfig.baseShiftMs) + 4);
  if (rawConfig.activeProperty === 'time-shifting') {
    halfSpanMs = Math.max(
      halfSpanMs,
      rawConfig.durationMs * 2.2 + Math.abs(rawConfig.baseShiftMs + rawConfig.timeShiftMs) + 4
    );
  } else if (rawConfig.activeProperty === 'linearity') {
    halfSpanMs = Math.max(
      halfSpanMs,
      rawConfig.secondDurationMs * 2.2 + Math.abs(rawConfig.secondShiftMs) + 4
    );
  } else if (rawConfig.activeProperty === 'time-scaling') {
    const scaledSpan = (rawConfig.durationMs * 2.2 + Math.abs(rawConfig.baseShiftMs)) / Math.abs(scaleA) + 4;
    halfSpanMs = Math.max(halfSpanMs, Math.min(45, scaledSpan));
  } else if (rawConfig.activeProperty === 'duality-shift' && rawConfig.dualMode === 'duality') {
    const lobeMs = (4 / Math.max(50, rawConfig.dualityBandwidthHz)) * 1000;
    halfSpanMs = Math.max(halfSpanMs, Math.min(36, lobeMs));
  } else if (rawConfig.activeProperty === 'duality-shift' && rawConfig.dualMode === 'combined-shift') {
    halfSpanMs = Math.max(
      halfSpanMs,
      rawConfig.durationMs * 2.2 + Math.abs(rawConfig.baseShiftMs + rawConfig.timeShiftMs) + 4
    );
  }

  const timeCount = 401;
  const freqCount = 401; // odd count so f = 0 is sampled exactly

  const timeSamples: DomainTimePoint[] = [];
  const impulses: DiracImpulseMarker[] = [];

  const t0 = rawConfig.timeShiftMs / 1000;
  const f0 = rawConfig.freqShiftHz;
  const T2 = Math.max(0.0005, rawConfig.secondDurationMs / 1000);
  const t2 = rawConfig.secondShiftMs / 1000;
  const B = Math.max(50, rawConfig.dualityBandwidthHz);

  // Track impulses for time differentiation of rectangular pulse
  if (rawConfig.activeProperty === 'time-diff' && shape === 'rect') {
    const tRisingMs = (tBase - T / 2) * 1000;
    const tFallingMs = (tBase + T / 2) * 1000;
    impulses.push(
      { tMs: tRisingMs, weightV: amp, label: `+${amp.toFixed(1)}δ(t${tRisingMs >= 0 ? `−${tRisingMs.toFixed(1)}` : `+${Math.abs(tRisingMs).toFixed(1)}`}ms)` },
      { tMs: tFallingMs, weightV: -amp, label: `−${amp.toFixed(1)}δ(t${tFallingMs >= 0 ? `−${tFallingMs.toFixed(1)}` : `+${Math.abs(tFallingMs).toFixed(1)}`}ms)` }
    );
  }

  let origPeakTime = 0;
  let transPeakTime = 0;

  for (let i = 0; i < timeCount; i++) {
    const tMs = -halfSpanMs + (i / (timeCount - 1)) * (2 * halfSpanMs);
    const tSec = tMs / 1000;

    const origReal = evalPulseTime(tSec, shape, amp, T, tBase);
    const origImag = 0;
    let transReal = 0;
    let transImag = 0;
    let aux1Real: number | undefined;
    let aux2Real: number | undefined;

    switch (rawConfig.activeProperty) {
      case 'time-shifting': {
        transReal = evalPulseTime(tSec - t0, shape, amp, T, tBase);
        break;
      }
      case 'freq-shifting': {
        const angle = 2 * Math.PI * f0 * tSec;
        if (rawConfig.freqShiftMode === 'complex-exp') {
          transReal = origReal * Math.cos(angle);
          transImag = origReal * Math.sin(angle);
        } else {
          transReal = origReal * Math.cos(angle);
          transImag = 0;
        }
        break;
      }
      case 'linearity': {
        const x1 = origReal;
        const x2 = evalPulseTime(tSec, rawConfig.secondPulseShape, amp, T2, t2);
        aux1Real = rawConfig.weightA * x1;
        aux2Real = rawConfig.weightB * x2;
        transReal = aux1Real + aux2Real;
        break;
      }
      case 'time-diff': {
        if (shape === 'rect') {
          // Derivative is 0 away from discontinuities (Dirac impulses at edges)
          transReal = 0;
        } else {
          // Triangular pulse slope in V/ms (= 1e-3 * V/s) so values sit in intuitive range
          const dt = tSec - tBase;
          const tMsWidth = rawConfig.durationMs;
          if (dt > -T && dt < 0) {
            transReal = amp / tMsWidth; // V/ms
          } else if (dt > 0 && dt < T) {
            transReal = -amp / tMsWidth; // V/ms
          } else {
            transReal = 0;
          }
        }
        break;
      }
      case 'time-scaling': {
        transReal = evalPulseTime(scaleA * tSec, shape, amp, T, tBase);
        break;
      }
      case 'freq-diff': {
        // y(t) = t * x(t), plotted in mV·s (which equals tMs * V)
        transReal = tMs * origReal;
        break;
      }
      case 'duality-shift': {
        if (rawConfig.dualMode === 'duality') {
          // g(t) = A * sinc(B * t) or A * sinc^2(B * t)
          const u = B * tSec;
          const s = normalizedSinc(u);
          transReal = shape === 'rect' ? amp * s : amp * s * s;
        } else {
          // Combined shift: x(t - t0) * exp(j2*pi*f0*t)
          const shifted = evalPulseTime(tSec - t0, shape, amp, T, tBase);
          const angle = 2 * Math.PI * f0 * tSec;
          transReal = shifted * Math.cos(angle);
          transImag = shifted * Math.sin(angle);
        }
        break;
      }
    }

    origPeakTime = Math.max(origPeakTime, Math.hypot(origReal, origImag));
    transPeakTime = Math.max(transPeakTime, Math.hypot(transReal, transImag));

    timeSamples.push({
      tMs,
      origReal,
      origImag,
      transReal,
      transImag,
      aux1Real,
      aux2Real,
    });
  }

  if (rawConfig.activeProperty === 'time-diff' && shape === 'rect') {
    transPeakTime = amp * 1.25;
  }

  // Frequency domain evaluation
  const spectrumRaw: Array<{
    freqHz: number;
    origReal: number;
    origImag: number;
    origMag: number;
    transReal: number;
    transImag: number;
    transMag: number;
    aux1Mag?: number;
    aux2Mag?: number;
  }> = [];

  let origPeakMag = 0;
  let transPeakMag = 0;

  for (let i = 0; i < freqCount; i++) {
    const freqHz = -maxFreqHz + (i / (freqCount - 1)) * (2 * maxFreqHz);
    const orig = evalPulseFreq(freqHz, shape, amp, T, tBase);
    const origMag = Math.hypot(orig.real, orig.imag);
    let transReal = 0;
    let transImag = 0;
    let aux1Mag: number | undefined;
    let aux2Mag: number | undefined;

    switch (rawConfig.activeProperty) {
      case 'time-shifting': {
        const ang = -2 * Math.PI * freqHz * t0;
        const c = Math.cos(ang);
        const s = Math.sin(ang);
        transReal = orig.real * c - orig.imag * s;
        transImag = orig.real * s + orig.imag * c;
        break;
      }
      case 'freq-shifting': {
        if (rawConfig.freqShiftMode === 'complex-exp') {
          const shifted = evalPulseFreq(freqHz - f0, shape, amp, T, tBase);
          transReal = shifted.real;
          transImag = shifted.imag;
        } else {
          const upper = evalPulseFreq(freqHz - f0, shape, amp, T, tBase);
          const lower = evalPulseFreq(freqHz + f0, shape, amp, T, tBase);
          transReal = 0.5 * (upper.real + lower.real);
          transImag = 0.5 * (upper.imag + lower.imag);
        }
        break;
      }
      case 'linearity': {
        const x1F = orig;
        const x2F = evalPulseFreq(freqHz, rawConfig.secondPulseShape, amp, T2, t2);
        const r1 = rawConfig.weightA * x1F.real;
        const im1 = rawConfig.weightA * x1F.imag;
        const r2 = rawConfig.weightB * x2F.real;
        const im2 = rawConfig.weightB * x2F.imag;
        aux1Mag = Math.hypot(r1, im1);
        aux2Mag = Math.hypot(r2, im2);
        transReal = r1 + r2;
        transImag = im1 + im2;
        break;
      }
      case 'time-diff': {
        // j * 2 * pi * f * X(f)
        const w = 2 * Math.PI * freqHz;
        transReal = -w * orig.imag;
        transImag = w * orig.real;
        break;
      }
      case 'time-scaling': {
        const invAbsA = 1 / Math.abs(scaleA);
        const scaled = evalPulseFreq(freqHz / scaleA, shape, amp, T, tBase);
        transReal = invAbsA * scaled.real;
        transImag = invAbsA * scaled.imag;
        break;
      }
      case 'freq-diff': {
        // (j / (2*pi)) * dX/df
        const dX = evalPulseFreqDerivative(freqHz, shape, amp, T, tBase);
        const factor = 1 / (2 * Math.PI);
        transReal = -factor * dX.imag;
        transImag = factor * dX.real;
        break;
      }
      case 'duality-shift': {
        if (rawConfig.dualMode === 'duality') {
          // rect-duality: A*sinc(B*t) <-> (A/B)*rect(f/B)
          // tri-duality:  A*sinc^2(B*t) <-> (A/B)*tri(f/B)
          const u = freqHz / B;
          if (shape === 'rect') {
            transReal = Math.abs(u) <= 0.5 ? amp / B : 0;
          } else {
            transReal = Math.abs(u) <= 1 ? (amp / B) * (1 - Math.abs(u)) : 0;
          }
          transImag = 0;
        } else {
          // Combined shift: x(t - t0)*exp(j2*pi*f0*t) <-> X(f - f0)*exp(-j2*pi*(f - f0)*t0)
          const shifted = evalPulseFreq(freqHz - f0, shape, amp, T, tBase);
          const ang = -2 * Math.PI * (freqHz - f0) * t0;
          const c = Math.cos(ang);
          const s = Math.sin(ang);
          transReal = shifted.real * c - shifted.imag * s;
          transImag = shifted.real * s + shifted.imag * c;
        }
        break;
      }
    }

    const transMag = Math.hypot(transReal, transImag);
    origPeakMag = Math.max(origPeakMag, origMag);
    transPeakMag = Math.max(transPeakMag, transMag);

    spectrumRaw.push({
      freqHz,
      origReal: cleanZero(orig.real),
      origImag: cleanZero(orig.imag),
      origMag: cleanZero(origMag),
      transReal: cleanZero(transReal),
      transImag: cleanZero(transImag),
      transMag: cleanZero(transMag),
      aux1Mag,
      aux2Mag,
    });
  }

  const origCutoff = Math.max(1e-9, origPeakMag * 1e-4);
  const transCutoff = Math.max(1e-11, transPeakMag * 1e-4);
  const spectrum: DomainFreqPoint[] = spectrumRaw.map((pt) => ({
    ...pt,
    origPhaseDeg: computePhaseDeg(pt.origReal, pt.origImag, pt.origMag, origCutoff),
    transPhaseDeg: computePhaseDeg(pt.transReal, pt.transImag, pt.transMag, transCutoff),
  }));

  // Analytical energies (into 1 ohm load)
  const origEnergyJ = amp * amp * T * (shape === 'rect' ? 1 : 2 / 3);
  let transEnergyJ: number | null = origEnergyJ;
  switch (rawConfig.activeProperty) {
    case 'time-shifting':
      transEnergyJ = origEnergyJ;
      break;
    case 'freq-shifting':
      transEnergyJ =
        rawConfig.freqShiftMode === 'complex-exp'
          ? origEnergyJ
          : 0.5 * origEnergyJ * (1 + Math.exp(-1e6)); // approx 0.5 * E when separated; compute via discrete Parseval below
      if (rawConfig.freqShiftMode === 'real-cosine') {
        const dt = T / 200;
        let acc = 0;
        const span = shape === 'rect' ? T / 2 : T;
        for (let k = -400; k <= 400; k++) {
          const tau = (k / 400) * span;
          const xVal = evalPulseTime(tBase + tau, shape, amp, T, tBase);
          const yVal = xVal * Math.cos(2 * Math.PI * f0 * (tBase + tau));
          acc += yVal * yVal * (span / 400);
        }
        transEnergyJ = acc;
        void dt;
      }
      break;
    case 'linearity': {
      // Numerical energy across time span
      let acc = 0;
      const dt = (2 * halfSpanMs) / 1000 / (timeCount - 1);
      for (const s of timeSamples) {
        acc += s.transReal * s.transReal * dt;
      }
      transEnergyJ = acc;
      break;
    }
    case 'time-diff':
      transEnergyJ = shape === 'rect' ? null : (2 * amp * amp) / T;
      break;
    case 'time-scaling':
      transEnergyJ = origEnergyJ / Math.abs(scaleA);
      break;
    case 'freq-diff': {
      let acc = 0;
      const dt = (2 * halfSpanMs) / 1000 / (timeCount - 1);
      for (const s of timeSamples) {
        const ySI = s.transReal * 1e-3;
        acc += ySI * ySI * dt;
      }
      transEnergyJ = acc;
      break;
    }
    case 'duality-shift':
      if (rawConfig.dualMode === 'duality') {
        transEnergyJ = (amp * amp) / B * (shape === 'rect' ? 1 : 2 / 3);
      } else {
        transEnergyJ = origEnergyJ;
      }
      break;
  }

  const meta = buildPropertyMeta(rawConfig, scaleA);

  return {
    timeSamples,
    spectrum,
    impulses,
    meta,
    origPeakTime: Math.max(0.5, origPeakTime),
    transPeakTime: Math.max(1e-6, transPeakTime),
    origPeakMag: Math.max(1e-6, origPeakMag),
    transPeakMag: Math.max(1e-9, transPeakMag),
    origEnergyJ,
    transEnergyJ,
  };
}

function buildPropertyMeta(
  cfg: FourierPropertiesConfig,
  scaleA: number
): PropertySummaryMeta {
  const pulseFn = cfg.pulseShape === 'rect' ? String.raw`\operatorname{rect}` : String.raw`\operatorname{tri}`;
  const xBaseLatex =
    Math.abs(cfg.baseShiftMs) < 1e-6
      ? String.raw`x(t) = A\,${pulseFn}\!\left(\frac{t}{T}\right)`
      : String.raw`x(t) = A\,${pulseFn}\!\left(\frac{t - t_{\text{base}}}{T}\right)`;
  const xSpecBase =
    cfg.pulseShape === 'rect'
      ? String.raw`A T\,\operatorname{sinc}(f T)`
      : String.raw`A T\,\operatorname{sinc}^2(f T)`;
  const shiftPhase =
    Math.abs(cfg.baseShiftMs) < 1e-6 ? '' : String.raw`e^{-j2\pi f t_{\text{base}}}`;

  switch (cfg.activeProperty) {
    case 'time-shifting':
      return {
        id: 'time-shifting',
        title: '1. Time Shifting',
        shortTitle: 'Time Shift',
        identityLatex: String.raw`x(t - t_0) \;\longleftrightarrow\; X(f)\,e^{-j2\pi f t_0}`,
        originalLatex: String.raw`${xBaseLatex} \;\longleftrightarrow\; ${xSpecBase}${shiftPhase}`,
        transformedLatex: String.raw`y(t) = x(t - t_0) \;\longleftrightarrow\; Y(f) = X(f)\,e^{-j2\pi f t_0}`,
        explanation:
          'Delaying a pulse by t₀ (> 0) or advancing it (< 0) shifts every spectral sinusoid by the exact same time offset, rotating its phase linearly with frequency without altering spectral amplitudes.',
        whatChanges:
          'Phase spectrum ∠Y(f) tilts by −2πf t₀ rad (−360°·f·t₀); Re{Y(f)} and Im{Y(f)} oscillate faster.',
        whatStaysUnchanged:
          'Magnitude spectrum |Y(f)| = |X(f)|, spectral nulls, and total signal energy remain strictly invariant.',
        timeUnitsLabel: 'V',
        transTimeUnitsLabel: 'V',
        freqUnitsLabel: 'mV·s',
        transFreqUnitsLabel: 'mV·s',
        usesSeparateTransTimeAxis: false,
        usesSeparateTransFreqAxis: false,
        isTransTimeComplex: false,
      };
    case 'freq-shifting':
      return cfg.freqShiftMode === 'complex-exp'
        ? {
            id: 'freq-shifting',
            title: '2. Frequency Shifting (Complex Modulation)',
            shortTitle: 'Freq Shift',
            identityLatex: String.raw`x(t)\,e^{j2\pi f_0 t} \;\longleftrightarrow\; X(f - f_0)`,
            originalLatex: String.raw`${xBaseLatex} \;\longleftrightarrow\; ${xSpecBase}${shiftPhase}`,
            transformedLatex: String.raw`y(t) = x(t)\,e^{j2\pi f_0 t} \;\longleftrightarrow\; Y(f) = X(f - f_0)`,
            explanation:
              'Multiplying by the complex exponential e^{j2πf₀t} translates the entire baseband spectrum rightward by +f₀ Hz (single-sided shift). In time, y(t) becomes complex-valued with Re{y(t)} = x(t)cos(2πf₀t) and Im{y(t)} = x(t)sin(2πf₀t).',
            whatChanges:
              'Center of spectrum moves from 0 Hz to +f₀ Hz; time waveform gains quadrature oscillation.',
            whatStaysUnchanged:
              'Spectral magnitude shape, bandwidth, and total energy remain unchanged; envelope |y(t)| equals |x(t)|.',
            timeUnitsLabel: 'V',
            transTimeUnitsLabel: 'V',
            freqUnitsLabel: 'mV·s',
            transFreqUnitsLabel: 'mV·s',
            usesSeparateTransTimeAxis: false,
            usesSeparateTransFreqAxis: false,
            isTransTimeComplex: true,
          }
        : {
            id: 'freq-shifting',
            title: '2. Frequency Shifting (Real Cosine Modulation)',
            shortTitle: 'Freq Shift',
            identityLatex: String.raw`x(t)\cos(2\pi f_0 t) \;\longleftrightarrow\; \tfrac{1}{2}\big[X(f - f_0) + X(f + f_0)\big]`,
            originalLatex: String.raw`${xBaseLatex} \;\longleftrightarrow\; ${xSpecBase}${shiftPhase}`,
            transformedLatex: String.raw`y(t) = x(t)\cos(2\pi f_0 t) \;\longleftrightarrow\; \tfrac{1}{2}X(f-f_0) + \tfrac{1}{2}X(f+f_0)`,
            explanation:
              'Because cos(2πf₀t) = ½(e^{j2πf₀t} + e^{−j2πf₀t}), real-valued DSB-SC modulation produces two half-amplitude spectral copies centered at +f₀ and −f₀, keeping y(t) real and Y(−f) = Y*(f) Hermitian symmetric.',
            whatChanges:
              'Spectrum splits into two symmetric copies at ±f₀ with peak scaled by ½; energy drops by ~½ when copies are separated.',
            whatStaysUnchanged:
              'Each sideband preserves the exact pulse spectral shape and null-to-null width.',
            timeUnitsLabel: 'V',
            transTimeUnitsLabel: 'V',
            freqUnitsLabel: 'mV·s',
            transFreqUnitsLabel: 'mV·s',
            usesSeparateTransTimeAxis: false,
            usesSeparateTransFreqAxis: false,
            isTransTimeComplex: false,
          };
    case 'linearity':
      return {
        id: 'linearity',
        title: '3. Linearity (Superposition)',
        shortTitle: 'Linearity',
        identityLatex: String.raw`a\,x_1(t) + b\,x_2(t) \;\longleftrightarrow\; a\,X_1(f) + b\,X_2(f)`,
        originalLatex: String.raw`x_1(t) = A\,${pulseFn}\!\left(\frac{t - t_{\text{base}}}{T}\right) \;\longleftrightarrow\; X_1(f)`,
        transformedLatex: String.raw`y(t) = a\,x_1(t) + b\,x_2(t) \;\longleftrightarrow\; Y(f) = a\,X_1(f) + b\,X_2(f)`,
        explanation:
          'Because the Fourier integral is a linear operator, scaling and summing pulses in time produces the identical linear combination in frequency. Complex transforms add vectorially (real + imaginary), causing constructive or destructive interference in |Y(f)|.',
        whatChanges:
          'Combined waveform y(t) and complex spectrum Y(f) reflect weighted interference between X₁(f) and X₂(f).',
        whatStaysUnchanged:
          'Linearity holds exactly for any real or complex weights a, b and any pulse combination.',
        timeUnitsLabel: 'V',
        transTimeUnitsLabel: 'V',
        freqUnitsLabel: 'mV·s',
        transFreqUnitsLabel: 'mV·s',
        usesSeparateTransTimeAxis: false,
        usesSeparateTransFreqAxis: false,
        isTransTimeComplex: false,
      };
    case 'time-diff':
      return {
        id: 'time-diff',
        title: '4. Differentiation in Time',
        shortTitle: 'Time Diff',
        identityLatex: String.raw`\frac{dx(t)}{dt} \;\longleftrightarrow\; j2\pi f\,X(f)`,
        originalLatex: String.raw`${xBaseLatex} \;\longleftrightarrow\; ${xSpecBase}${shiftPhase}`,
        transformedLatex:
          cfg.pulseShape === 'rect'
            ? String.raw`\frac{dx}{dt} = A\delta\!\left(t + \tfrac{T}{2} - t_{\text{base}}\right) - A\delta\!\left(t - \tfrac{T}{2} - t_{\text{base}}\right) \;\longleftrightarrow\; j2\pi f\,X(f)`
            : String.raw`\frac{dx}{dt} = \pm\frac{A}{T}\;\text{(biphasic step)} \;\longleftrightarrow\; j2\pi f\,X(f)`,
        explanation:
          cfg.pulseShape === 'rect'
            ? 'A rectangular pulse has zero slope everywhere except at its rising and falling step edges, where its distributional derivative consists of two Dirac impulses ±A δ(t − t_edge). Multiplying X(f) by j2πf cancels the 1/f sinc decay—showing why step edges carry infinite energy across high frequencies.'
            : 'Differentiating a triangular pulse yields a biphasic square wave of slopes ±A/T. In frequency, multiplying by j2πf nulls DC (Y(0) = 0), shifts phase by ±90°, and amplifies high-frequency components proportionally to |f|.',
        whatChanges:
          'DC component vanishes (Y(0) = 0); high frequencies are weighted by 2π|f| and phase shifts by +90° (f > 0) / −90° (f < 0).',
        whatStaysUnchanged:
          'Spectral zero crossings of X(f) remain nulls of j2πf X(f), with an extra zero forced at f = 0.',
        timeUnitsLabel: 'V',
        transTimeUnitsLabel: cfg.pulseShape === 'rect' ? 'V (δ area)' : 'V/ms',
        freqUnitsLabel: 'mV·s',
        transFreqUnitsLabel: 'V',
        usesSeparateTransTimeAxis: true,
        usesSeparateTransFreqAxis: true,
        isTransTimeComplex: false,
      };
    case 'time-scaling':
      return {
        id: 'time-scaling',
        title: '5. Time Scaling & Reversal',
        shortTitle: 'Time Scale',
        identityLatex: String.raw`x(a t) \;\longleftrightarrow\; \frac{1}{|a|}\,X\!\left(\frac{f}{a}\right) \quad (a \neq 0)`,
        originalLatex: String.raw`${xBaseLatex} \;\longleftrightarrow\; ${xSpecBase}${shiftPhase}`,
        transformedLatex: String.raw`y(t) = x(${scaleA.toFixed(2)} t) \;\longleftrightarrow\; Y(f) = \frac{1}{${Math.abs(scaleA).toFixed(2)}}\,X\!\left(\frac{f}{${scaleA.toFixed(2)}}\right)`,
        explanation:
          'Compressing time (|a| > 1) stretches the spectrum by |a| while dividing amplitude by |a| so pulse area is preserved. Expanding time (|a| < 1) narrows the spectrum and boosts its peak. Negative a (< 0) also reverses time and reflects frequency f → −f.',
        whatChanges:
          'Pulse duration scales as 1/|a|, first spectral null moves by |a|, peak magnitude scales as 1/|a|, and negative a flips time & phase.',
        whatStaysUnchanged:
          'Time-bandwidth product remains constant; normalized spectral lobe shape (sinc or sinc²) is preserved.',
        timeUnitsLabel: 'V',
        transTimeUnitsLabel: 'V',
        freqUnitsLabel: 'mV·s',
        transFreqUnitsLabel: 'mV·s',
        usesSeparateTransTimeAxis: false,
        usesSeparateTransFreqAxis: false,
        isTransTimeComplex: false,
      };
    case 'freq-diff':
      return {
        id: 'freq-diff',
        title: '6. Differentiation in Frequency',
        shortTitle: 'Freq Diff',
        identityLatex: String.raw`t\,x(t) \;\longleftrightarrow\; \frac{j}{2\pi}\,\frac{dX(f)}{df}`,
        originalLatex: String.raw`${xBaseLatex} \;\longleftrightarrow\; ${xSpecBase}${shiftPhase}`,
        transformedLatex: String.raw`y(t) = t\,x(t) \;\longleftrightarrow\; Y(f) = \frac{j}{2\pi}\,\frac{dX(f)}{df}`,
        explanation:
          'Differentiating X(f) with respect to frequency f corresponds to multiplying x(t) by −j2πt in time. Multiplying by t emphasizes time values far from the origin and zeroes t = 0.',
        whatChanges:
          'Multiplying by t turns an even centered pulse into an odd time waveform and shifts spectral peaks to points where X(f) has steepest slope.',
        whatStaysUnchanged:
          'Time support duration of y(t) = t x(t) cannot exceed the original pulse support.',
        timeUnitsLabel: 'V',
        transTimeUnitsLabel: 'mV·s',
        freqUnitsLabel: 'mV·s',
        transFreqUnitsLabel: 'µV·s²',
        usesSeparateTransTimeAxis: true,
        usesSeparateTransFreqAxis: true,
        isTransTimeComplex: false,
      };
    case 'duality-shift':
      return cfg.dualMode === 'duality'
        ? {
            id: 'duality-shift',
            title: '7. Time–Frequency Duality',
            shortTitle: 'Duality',
            identityLatex: String.raw`g(t) \leftrightarrow G(f) \;\Longrightarrow\; G(t) \leftrightarrow g(-f)`,
            originalLatex: String.raw`${xBaseLatex} \;\longleftrightarrow\; ${xSpecBase}${shiftPhase}`,
            transformedLatex:
              cfg.pulseShape === 'rect'
                ? String.raw`y(t) = A\,\operatorname{sinc}(B t) \;\longleftrightarrow\; Y(f) = \frac{A}{B}\,\operatorname{rect}\!\left(\frac{f}{B}\right)`
                : String.raw`y(t) = A\,\operatorname{sinc}^2(B t) \;\longleftrightarrow\; Y(f) = \frac{A}{B}\,\operatorname{tri}\!\left(\frac{f}{B}\right)`,
            explanation:
              cfg.pulseShape === 'rect'
                ? 'Because the forward and inverse CTFT kernels differ only by the sign of j, swapping time and frequency turns a sinc waveform into an ideal brick-wall rectangular spectrum of total width B Hz.'
                : 'Duality turns a sinc² waveform in time into a strictly bandlimited triangular spectrum of half-width B Hz (total span 2B Hz) in frequency.',
            whatChanges:
              'Pulse shape and spectral shape exchange domains: a time-limited pulse has an infinite sinc spectrum, while a sinc time pulse is strictly bandlimited!',
            whatStaysUnchanged:
              'Total transform symmetry and energy conservation hold across the swapped pair.',
            timeUnitsLabel: 'V',
            transTimeUnitsLabel: 'V',
            freqUnitsLabel: 'mV·s',
            transFreqUnitsLabel: 'mV·s',
            usesSeparateTransTimeAxis: false,
            usesSeparateTransFreqAxis: false,
            isTransTimeComplex: false,
          }
        : {
            id: 'duality-shift',
            title: '7. Combined Time & Frequency Shifting',
            shortTitle: 'Dual Shift',
            identityLatex: String.raw`x(t - t_0)\,e^{j2\pi f_0 t} \;\longleftrightarrow\; X(f - f_0)\,e^{-j2\pi (f - f_0) t_0}`,
            originalLatex: String.raw`${xBaseLatex} \;\longleftrightarrow\; ${xSpecBase}${shiftPhase}`,
            transformedLatex: String.raw`y(t) = x(t-t_0)\,e^{j2\pi f_0 t} \;\longleftrightarrow\; X(f-f_0)\,e^{-j2\pi (f-f_0)t_0}`,
            explanation:
              'Applying both a time delay t₀ and a frequency modulation f₀ shifts the spectrum center to +f₀ while tilting the phase linearly around f = f₀ by −2π(f − f₀)t₀.',
            whatChanges:
              'Both time center (by +t₀), spectral center (by +f₀), and linear phase slope change together.',
            whatStaysUnchanged:
              'Shifted spectral magnitude profile |Y(f)| = |X(f − f₀)| retains the exact shape and energy of |X(f)|.',
            timeUnitsLabel: 'V',
            transTimeUnitsLabel: 'V',
            freqUnitsLabel: 'mV·s',
            transFreqUnitsLabel: 'mV·s',
            usesSeparateTransTimeAxis: false,
            usesSeparateTransFreqAxis: false,
            isTransTimeComplex: true,
          };
  }
}
