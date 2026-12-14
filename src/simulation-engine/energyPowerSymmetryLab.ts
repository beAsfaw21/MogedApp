export type EnergyPowerSignalType = 'rect' | 'decay-exp' | 'sinusoid' | 'grow-exp';

export type SignalClassification = 'energy' | 'power' | 'neither';

export interface EnergyPowerConfig {
  signalType: EnergyPowerSignalType;
  amplitude: number; // A
  rectWidth: number; // T (pulse duration for rect, in s)
  rateA: number; // a > 0 (for decay/grow exp, in s^-1)
  freqHz: number; // f0 (for sinusoid, in Hz)
  phaseDeg: number; // phi (for sinusoid, in deg)
  obsHalfSpan: number; // T_obs > 0, window is [-T_obs, +T_obs]
}

export interface EnergyPowerTimePoint {
  t: number;
  x: number;
  xSq: number;
}

export interface EnergyPowerIntervalPoint {
  tau: number;
  energyAnalytic: number;
  powerAnalytic: number;
  energyNumeric: number;
  powerNumeric: number;
}

export interface EnergyPowerResult {
  timeSamples: EnergyPowerTimePoint[];
  intervalCurve: EnergyPowerIntervalPoint[];
  classification: SignalClassification;
  analyticEnergyInf: number | null; // null => +infinity
  analyticPowerInf: number | null; // null => +infinity
  windowAnalyticEnergy: number;
  windowAnalyticPower: number;
  windowNumericEnergy: number;
  windowNumericPower: number;
  signalLatex: string;
  energyAnalyticLatex: string;
  powerAnalyticLatex: string;
  classificationNote: string;
}

export function createDefaultEnergyPowerConfig(): EnergyPowerConfig {
  return {
    signalType: 'rect',
    amplitude: 2.0,
    rectWidth: 2.0,
    rateA: 0.8,
    freqHz: 0.5,
    phaseDeg: 0,
    obsHalfSpan: 4.0,
  };
}

export function evalEnergyPowerSignal(t: number, cfg: EnergyPowerConfig): number {
  const A = cfg.amplitude;
  switch (cfg.signalType) {
    case 'rect': {
      const T = Math.max(0.1, cfg.rectWidth);
      return Math.abs(t) <= T / 2 ? A : 0;
    }
    case 'decay-exp': {
      const a = Math.max(0.05, cfg.rateA);
      return t >= 0 ? A * Math.exp(-a * t) : 0;
    }
    case 'sinusoid': {
      const phiRad = (cfg.phaseDeg * Math.PI) / 180;
      return A * Math.cos(2 * Math.PI * cfg.freqHz * t + phiRad);
    }
    case 'grow-exp': {
      const a = Math.max(0.05, cfg.rateA);
      return t >= 0 ? A * Math.exp(a * t) : 0;
    }
  }
}

function analyticWindowEnergy(tau: number, cfg: EnergyPowerConfig): number {
  const A = cfg.amplitude;
  const A2 = A * A;
  if (tau <= 0) return 0;

  switch (cfg.signalType) {
    case 'rect': {
      const T = Math.max(0.1, cfg.rectWidth);
      return A2 * Math.min(T, 2 * tau);
    }
    case 'decay-exp': {
      const a = Math.max(0.05, cfg.rateA);
      return (A2 / (2 * a)) * (1 - Math.exp(-2 * a * tau));
    }
    case 'sinusoid': {
      const w = 2 * Math.PI * cfg.freqHz;
      const phiRad = (cfg.phaseDeg * Math.PI) / 180;
      if (Math.abs(w) < 1e-9) {
        return A2 * Math.cos(phiRad) * Math.cos(phiRad) * 2 * tau;
      }
      // \int_{-\tau}^{\tau} A^2 cos^2(w t + phi) dt = A^2 * [tau + sin(2*w*tau)*cos(2*phi)/(2*w)]
      return A2 * (tau + (Math.sin(2 * w * tau) * Math.cos(2 * phiRad)) / (2 * w));
    }
    case 'grow-exp': {
      const a = Math.max(0.05, cfg.rateA);
      return (A2 / (2 * a)) * (Math.exp(2 * a * tau) - 1);
    }
  }
}

export function runEnergyPowerLab(rawCfg: EnergyPowerConfig): EnergyPowerResult {
  const cfg: EnergyPowerConfig = {
    ...rawCfg,
    amplitude: Math.max(0.1, rawCfg.amplitude),
    rectWidth: Math.max(0.2, rawCfg.rectWidth),
    rateA: Math.max(0.1, Math.min(1.8, rawCfg.rateA)),
    freqHz: Math.max(0.1, rawCfg.freqHz),
    obsHalfSpan: Math.max(0.5, Math.min(8.0, rawCfg.obsHalfSpan)),
  };

  const Tobs = cfg.obsHalfSpan;
  const timeCount = 401;
  const timeSamples: EnergyPowerTimePoint[] = [];

  for (let i = 0; i < timeCount; i++) {
    const t = -Tobs + (i / (timeCount - 1)) * (2 * Tobs);
    const x = evalEnergyPowerSignal(t, cfg);
    timeSamples.push({ t, x, xSq: x * x });
  }

  // High-resolution cumulative numerical integral over [0, Tobs] using midpoint quadrature on |x(t)|^2 + |x(-t)|^2
  const curveSteps = 200;
  const subPerStep = 8;
  const dTau = Tobs / curveSteps;
  const subDt = dTau / subPerStep;
  const intervalCurve: EnergyPowerIntervalPoint[] = [];
  let runningNumEnergy = 0;

  for (let k = 1; k <= curveSteps; k++) {
    const tauStart = (k - 1) * dTau;
    for (let s = 0; s < subPerStep; s++) {
      const tMid = tauStart + (s + 0.5) * subDt;
      const xPos = evalEnergyPowerSignal(tMid, cfg);
      const xNeg = evalEnergyPowerSignal(-tMid, cfg);
      runningNumEnergy += (xPos * xPos + xNeg * xNeg) * subDt;
    }
    const tau = k * dTau;
    const energyAnalytic = analyticWindowEnergy(tau, cfg);
    const powerAnalytic = energyAnalytic / (2 * tau);
    const powerNumeric = runningNumEnergy / (2 * tau);
    intervalCurve.push({
      tau,
      energyAnalytic,
      powerAnalytic,
      energyNumeric: runningNumEnergy,
      powerNumeric,
    });
  }

  const last = intervalCurve[intervalCurve.length - 1];
  const windowAnalyticEnergy = last?.energyAnalytic ?? 0;
  const windowAnalyticPower = last?.powerAnalytic ?? 0;
  const windowNumericEnergy = last?.energyNumeric ?? 0;
  const windowNumericPower = last?.powerNumeric ?? 0;

  const A = cfg.amplitude;
  let classification: SignalClassification = 'energy';
  let analyticEnergyInf: number | null = null;
  let analyticPowerInf: number | null = null;
  let signalLatex = '';
  let energyAnalyticLatex = '';
  let powerAnalyticLatex = '';
  let classificationNote = '';

  switch (cfg.signalType) {
    case 'rect': {
      const E = A * A * cfg.rectWidth;
      classification = 'energy';
      analyticEnergyInf = E;
      analyticPowerInf = 0;
      signalLatex = String.raw`x(t) = A\,\operatorname{rect}\!\left(\frac{t}{T}\right), \quad A=${A.toFixed(1)},\; T=${cfg.rectWidth.toFixed(1)}\text{ s}`;
      energyAnalyticLatex = String.raw`E = A^2 T = ${E.toFixed(3)}\text{ J}`;
      powerAnalyticLatex = String.raw`P = \lim_{T_{\text{obs}}\to\infty}\frac{E}{2T_{\text{obs}}} = 0\text{ W}`;
      classificationNote =
        'Time-limited bounded pulse: total energy E(T_obs) saturates to A²T once 2T_obs ≥ T, forcing average power P(T_obs) = E/(2T_obs) → 0 as T_obs → ∞.';
      break;
    }
    case 'decay-exp': {
      const E = (A * A) / (2 * cfg.rateA);
      classification = 'energy';
      analyticEnergyInf = E;
      analyticPowerInf = 0;
      signalLatex = String.raw`x(t) = A e^{-a t} u(t), \quad A=${A.toFixed(1)},\; a=${cfg.rateA.toFixed(2)}\text{ s}^{-1}`;
      energyAnalyticLatex = String.raw`E = \int_0^\infty A^2 e^{-2at}dt = \frac{A^2}{2a} = ${E.toFixed(3)}\text{ J}`;
      powerAnalyticLatex = String.raw`P = \lim_{T_{\text{obs}}\to\infty}\frac{1}{2T_{\text{obs}}}\frac{A^2}{2a}\left(1 - e^{-2aT_{\text{obs}}}\right) = 0\text{ W}`;
      classificationNote =
        'Infinite-duration yet square-integrable signal: E(T_obs) converges exponentially to A²/(2a), while dividing by 2T_obs drives P(T_obs) → 0.';
      break;
    }
    case 'sinusoid': {
      const P = (A * A) / 2;
      classification = 'power';
      analyticEnergyInf = null;
      analyticPowerInf = P;
      signalLatex = String.raw`x(t) = A\cos(2\pi f_0 t + \phi), \quad A=${A.toFixed(1)},\; f_0=${cfg.freqHz.toFixed(2)}\text{ Hz},\; \phi=${cfg.phaseDeg.toFixed(0)}^\circ`;
      energyAnalyticLatex = String.raw`E = \lim_{T_{\text{obs}}\to\infty}\int_{-T_{\text{obs}}}^{T_{\text{obs}}} A^2\cos^2(2\pi f_0 t+\phi)\,dt = \infty`;
      powerAnalyticLatex = String.raw`P = \frac{A^2}{2} = ${P.toFixed(3)}\text{ W}`;
      classificationNote =
        'Eternal periodic wave: cumulative energy grows linearly without bound (E(T_obs) ≈ (A²/2)·2T_obs → ∞), while average power P(T_obs) converges to A²/2.';
      break;
    }
    case 'grow-exp': {
      classification = 'neither';
      analyticEnergyInf = null;
      analyticPowerInf = null;
      signalLatex = String.raw`x(t) = A e^{a t} u(t), \quad A=${A.toFixed(1)},\; a=${cfg.rateA.toFixed(2)}\text{ s}^{-1}`;
      energyAnalyticLatex = String.raw`E = \int_0^\infty A^2 e^{2at}dt = \infty`;
      powerAnalyticLatex = String.raw`P = \lim_{T_{\text{obs}}\to\infty}\frac{A^2}{4a T_{\text{obs}}}\left(e^{2aT_{\text{obs}}} - 1\right) = \infty`;
      classificationNote =
        'Unbounded causal growth: both total energy E(T_obs) and average power P(T_obs) diverge exponentially to +∞, so it is neither an energy nor a power signal.';
      break;
    }
  }

  return {
    timeSamples,
    intervalCurve,
    classification,
    analyticEnergyInf,
    analyticPowerInf,
    windowAnalyticEnergy,
    windowAnalyticPower,
    windowNumericEnergy,
    windowNumericPower,
    signalLatex,
    energyAnalyticLatex,
    powerAnalyticLatex,
    classificationNote,
  };
}

// =============================================================================
// MODULE B: EVEN AND ODD SIGNAL DECOMPOSITION
// =============================================================================

export type SymmetrySignalType =
  | 'rect'
  | 'tri'
  | 'exp'
  | 'cos'
  | 'sin'
  | 'shifted-rect'
  | 'custom-combo';

export type ElementaryComboType = 'rect' | 'tri' | 'exp' | 'cos' | 'sin';

export interface SymmetryDecompConfig {
  signalType: SymmetrySignalType;
  amplitude: number; // A
  width: number; // T (pulse width or half-width)
  freqHz: number; // f0
  rateA: number; // a > 0 for exp
  shiftT0: number; // t0
  timeSpan: number; // graph span [-timeSpan, +timeSpan]
  // Custom combination x(t) = w1 * g1(t) + w2 * g2(t)
  comp1Type: ElementaryComboType;
  comp1Weight: number;
  comp1Shift: number;
  comp2Type: ElementaryComboType;
  comp2Weight: number;
  comp2Shift: number;
}

export interface SymmetrySamplePoint {
  t: number;
  x: number;
  xRev: number; // x(-t)
  xEven: number; // (x(t) + x(-t))/2
  xOdd: number; // (x(t) - x(-t))/2
  twoEven: number; // x(t) + x(-t)
  twoOdd: number; // x(t) - x(-t)
  reconstructed: number; // xEven + xOdd
}

export interface SymmetryDecompResult {
  samples: SymmetrySamplePoint[];
  peakAbs: number;
  maxReconstructionError: number;
  maxEvenSymmetryError: number;
  maxOddSymmetryError: number;
  energyTotal: number;
  energyEven: number;
  energyOdd: number;
  energyOrthogonalityDiff: number;
  signalLatex: string;
  specialCaseBadge: string;
  specialCaseNote: string;
}

export function createDefaultSymmetryConfig(): SymmetryDecompConfig {
  return {
    signalType: 'shifted-rect',
    amplitude: 2.0,
    width: 2.0,
    freqHz: 0.5,
    rateA: 0.8,
    shiftT0: 1.2,
    timeSpan: 5.0,
    comp1Type: 'rect',
    comp1Weight: 1.0,
    comp1Shift: 1.0,
    comp2Type: 'sin',
    comp2Weight: 0.8,
    comp2Shift: 0.0,
  };
}

function evalElementaryShape(
  t: number,
  kind: ElementaryComboType,
  amp: number,
  width: number,
  freqHz: number,
  rateA: number,
  shift: number
): number {
  const tau = t - shift;
  const W = Math.max(0.2, width);
  switch (kind) {
    case 'rect':
      return Math.abs(tau) <= W / 2 ? amp : 0;
    case 'tri': {
      const u = Math.abs(tau) / W;
      return u <= 1 ? amp * (1 - u) : 0;
    }
    case 'exp':
      return tau >= 0 ? amp * Math.exp(-Math.max(0.1, rateA) * tau) : 0;
    case 'cos':
      return amp * Math.cos(2 * Math.PI * freqHz * tau);
    case 'sin':
      return amp * Math.sin(2 * Math.PI * freqHz * tau);
  }
}

export function evalSymmetrySignal(t: number, cfg: SymmetryDecompConfig): number {
  switch (cfg.signalType) {
    case 'rect':
      return evalElementaryShape(t, 'rect', cfg.amplitude, cfg.width, cfg.freqHz, cfg.rateA, cfg.shiftT0);
    case 'tri':
      return evalElementaryShape(t, 'tri', cfg.amplitude, cfg.width, cfg.freqHz, cfg.rateA, cfg.shiftT0);
    case 'exp':
      return evalElementaryShape(t, 'exp', cfg.amplitude, cfg.width, cfg.freqHz, cfg.rateA, cfg.shiftT0);
    case 'cos':
      return evalElementaryShape(t, 'cos', cfg.amplitude, cfg.width, cfg.freqHz, cfg.rateA, cfg.shiftT0);
    case 'sin':
      return evalElementaryShape(t, 'sin', cfg.amplitude, cfg.width, cfg.freqHz, cfg.rateA, cfg.shiftT0);
    case 'shifted-rect':
      return evalElementaryShape(t, 'rect', cfg.amplitude, cfg.width, cfg.freqHz, cfg.rateA, cfg.shiftT0);
    case 'custom-combo': {
      const g1 = evalElementaryShape(t, cfg.comp1Type, cfg.amplitude, cfg.width, cfg.freqHz, cfg.rateA, cfg.comp1Shift);
      const g2 = evalElementaryShape(t, cfg.comp2Type, cfg.amplitude, cfg.width, cfg.freqHz, cfg.rateA, cfg.comp2Shift);
      return cfg.comp1Weight * g1 + cfg.comp2Weight * g2;
    }
  }
}

export function runSymmetryDecompLab(rawCfg: SymmetryDecompConfig): SymmetryDecompResult {
  const cfg: SymmetryDecompConfig = {
    ...rawCfg,
    amplitude: Math.max(0.1, rawCfg.amplitude),
    width: Math.max(0.2, rawCfg.width),
    freqHz: Math.max(0.1, rawCfg.freqHz),
    rateA: Math.max(0.1, rawCfg.rateA),
    timeSpan: Math.max(2.0, rawCfg.timeSpan),
  };

  const count = 401; // odd count so t = 0 and symmetric pairs t / -t line up identically
  const span = cfg.timeSpan;
  const samples: SymmetrySamplePoint[] = [];
  let peakAbs = 0.5;
  let maxReconstructionError = 0;

  for (let i = 0; i < count; i++) {
    const t = -span + (i / (count - 1)) * (2 * span);
    const x = evalSymmetrySignal(t, cfg);
    const xRev = evalSymmetrySignal(-t, cfg);
    const twoEven = x + xRev;
    const twoOdd = x - xRev;
    const xEven = 0.5 * twoEven;
    const xOdd = 0.5 * twoOdd;
    const reconstructed = xEven + xOdd;

    peakAbs = Math.max(peakAbs, Math.abs(x), Math.abs(xRev), Math.abs(twoEven), Math.abs(twoOdd));
    maxReconstructionError = Math.max(maxReconstructionError, Math.abs(x - reconstructed));

    samples.push({
      t,
      x,
      xRev,
      xEven,
      xOdd,
      twoEven,
      twoOdd,
      reconstructed,
    });
  }

  let maxEvenSymmetryError = 0;
  let maxOddSymmetryError = 0;
  const dt = (2 * span) / (count - 1);
  let energyTotal = 0;
  let energyEven = 0;
  let energyOdd = 0;

  for (let i = 0; i < count; i++) {
    const revIdx = count - 1 - i;
    const pt = samples[i];
    const ptRev = samples[revIdx];
    maxEvenSymmetryError = Math.max(maxEvenSymmetryError, Math.abs(pt.xEven - ptRev.xEven));
    maxOddSymmetryError = Math.max(maxOddSymmetryError, Math.abs(pt.xOdd + ptRev.xOdd));

    const w = i === 0 || i === count - 1 ? 0.5 : 1;
    energyTotal += w * pt.x * pt.x * dt;
    energyEven += w * pt.xEven * pt.xEven * dt;
    energyOdd += w * pt.xOdd * pt.xOdd * dt;
  }

  const energyOrthogonalityDiff = Math.abs(energyTotal - (energyEven + energyOdd));

  const isZeroShift = Math.abs(cfg.shiftT0) < 1e-4;
  let signalLatex = '';
  let specialCaseBadge = 'Mixed Symmetry';
  let specialCaseNote =
    'A signal lacking pure even or odd symmetry decomposes into both nonzero even x_e(t) and odd x_o(t) components.';

  switch (cfg.signalType) {
    case 'rect':
      signalLatex = isZeroShift
        ? String.raw`x(t) = A\operatorname{rect}\!\left(\frac{t}{T}\right)`
        : String.raw`x(t) = A\operatorname{rect}\!\left(\frac{t - t_0}{T}\right)`;
      if (isZeroShift) {
        specialCaseBadge = 'Purely Even (x_o(t) = 0)';
        specialCaseNote = 'Centered at t = 0: x(-t) = x(t), so x_e(t) = x(t) and x_o(t) = 0 identically.';
      } else {
        specialCaseBadge = 'Shifted Pulse (Even + Odd)';
        specialCaseNote = `Shifting by t₀ = ${cfg.shiftT0.toFixed(1)} s breaks even symmetry: x_e(t) places half-height pulses at ±t₀, while x_o(t) adds antisymmetric ±half-height pulses.`;
      }
      break;
    case 'tri':
      signalLatex = isZeroShift
        ? String.raw`x(t) = A\operatorname{tri}\!\left(\frac{t}{T}\right)`
        : String.raw`x(t) = A\operatorname{tri}\!\left(\frac{t - t_0}{T}\right)`;
      if (isZeroShift) {
        specialCaseBadge = 'Purely Even (x_o(t) = 0)';
        specialCaseNote = 'Symmetric centered triangle: x_e(t) = x(t) and x_o(t) = 0.';
      }
      break;
    case 'exp':
      signalLatex = isZeroShift
        ? String.raw`x(t) = A e^{-a t} u(t)`
        : String.raw`x(t) = A e^{-a(t - t_0)} u(t - t_0)`;
      specialCaseBadge = 'Causal Exponential (Even + Odd)';
      specialCaseNote =
        'One-sided causal signals (zero for t < 0) always require both x_e(t) and x_o(t) so they cancel identically for t < 0.';
      break;
    case 'cos':
      signalLatex = isZeroShift
        ? String.raw`x(t) = A\cos(2\pi f_0 t)`
        : String.raw`x(t) = A\cos(2\pi f_0 (t - t_0))`;
      if (isZeroShift) {
        specialCaseBadge = 'Purely Even: x_e(t) = x(t), x_o(t) = 0';
        specialCaseNote =
          'Because cos(-θ) = cos(θ), an unshifted cosine satisfies x(-t) = x(t), making x_e(t) = cos(2πf₀t) and x_o(t) = 0.';
      } else {
        specialCaseBadge = 'Phase-Shifted Cosine (Even + Odd)';
        specialCaseNote =
          'Shifting cos(2πf₀t) by t₀ introduces a sine term via cos(θ−θ₀) = cosθ cosθ₀ + sinθ sinθ₀, producing both even and odd parts.';
      }
      break;
    case 'sin':
      signalLatex = isZeroShift
        ? String.raw`x(t) = A\sin(2\pi f_0 t)`
        : String.raw`x(t) = A\sin(2\pi f_0 (t - t_0))`;
      if (isZeroShift) {
        specialCaseBadge = 'Purely Odd: x_e(t) = 0, x_o(t) = x(t)';
        specialCaseNote =
          'Because sin(-θ) = -sin(θ), an unshifted sine satisfies x(-t) = -x(t), making x_e(t) = 0 and x_o(t) = sin(2πf₀t).';
      } else {
        specialCaseBadge = 'Phase-Shifted Sine (Even + Odd)';
        specialCaseNote =
          'Shifting sin(2πf₀t) by t₀ introduces a cosine component, producing nonzero x_e(t) and x_o(t).';
      }
      break;
    case 'shifted-rect':
      signalLatex = String.raw`x(t) = A\operatorname{rect}\!\left(\frac{t - t_0}{T}\right), \quad t_0=${cfg.shiftT0.toFixed(1)}\text{ s}`;
      specialCaseBadge = isZeroShift ? 'Purely Even (t₀ = 0)' : 'Time-Shifted Pulse (Even + Odd)';
      specialCaseNote = isZeroShift
        ? 'At t₀ = 0, the pulse is symmetric about the vertical axis so x_o(t) = 0.'
        : 'Even though the pulse shape itself is symmetric around its center, shifting it away from t = 0 generates both even and odd parts whose negative-time lobe cancels when added.';
      break;
    case 'custom-combo':
      signalLatex = String.raw`x(t) = ${cfg.comp1Weight.toFixed(1)}\,g_1(t) + ${cfg.comp2Weight.toFixed(1)}\,g_2(t)`;
      specialCaseBadge = 'Custom Superposition';
      specialCaseNote =
        'Linearity of symmetry decomposition ensures that the even (odd) part of a weighted sum equals the weighted sum of individual even (odd) parts.';
      break;
  }

  return {
    samples,
    peakAbs,
    maxReconstructionError,
    maxEvenSymmetryError,
    maxOddSymmetryError,
    energyTotal,
    energyEven,
    energyOdd,
    energyOrthogonalityDiff,
    signalLatex,
    specialCaseBadge,
    specialCaseNote,
  };
}
