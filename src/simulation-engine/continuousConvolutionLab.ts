export type ConvSignalType = 'rect' | 'tri' | 'exp' | 'step' | 'impulse';

export interface ConvSignalSpec {
  type: ConvSignalType;
  amplitude: number; // A (or impulse area)
  duration: number; // T (total width for rect, half-width for tri)
  shift: number; // t0
  decayRate: number; // a > 0 for decaying exponential
}

export interface ContinuousConvolutionConfig {
  xSpec: ConvSignalSpec;
  hSpec: ConvSignalSpec;
  currentT: number; // current shift time t
  tauMin: number;
  tauMax: number;
  tMin: number;
  tMax: number;
}

export interface ConvDomainSample {
  tau: number;
  xVal: number;
  hOrigVal: number;
  hFoldedVal: number; // h(-tau)
  hShiftedVal: number; // h(t - tau)
  productVal: number; // x(tau) * h(t - tau)
  inOverlap: boolean;
}

export interface ConvOutputSample {
  t: number;
  y: number;
}

export interface ConvImpulseMarker {
  position: number;
  area: number;
  label: string;
}

export interface OverlapLimitInfo {
  hasOverlap: boolean;
  isImpulseSifting: boolean;
  lowerLimit: number | null;
  upperLimit: number | null;
  phaseLabel: string;
  phaseDescription: string;
  limitsLatex: string;
  xHasInfiniteSupport: boolean;
  hHasInfiniteSupport: boolean;
}

export interface ContinuousConvolutionResult {
  tauSamples: ConvDomainSample[];
  outputCurve: ConvOutputSample[];
  currentY: number;
  analyticalCurrentY: number | null;
  overlapInfo: OverlapLimitInfo;
  xImpulse: ConvImpulseMarker | null;
  hOrigImpulse: ConvImpulseMarker | null;
  hShiftedImpulse: ConvImpulseMarker | null;
  outputImpulse: ConvImpulseMarker | null;
  peakTauX: number;
  peakTauH: number;
  peakProduct: number;
  peakOutput: number;
  isDefaultEqualRect: boolean;
  pairSummaryLatex: string;
}

export function createDefaultConvolutionConfig(): ContinuousConvolutionConfig {
  return {
    xSpec: {
      type: 'rect',
      amplitude: 1.0,
      duration: 2.0,
      shift: 0.0,
      decayRate: 1.0,
    },
    hSpec: {
      type: 'rect',
      amplitude: 1.0,
      duration: 2.0,
      shift: 0.0,
      decayRate: 1.0,
    },
    currentT: 0.0,
    tauMin: -6.0,
    tauMax: 6.0,
    tMin: -5.0,
    tMax: 5.0,
  };
}

export function computeConvolutionBounds(
  xSpec: ConvSignalSpec,
  hSpec: ConvSignalSpec
): { tauMin: number; tauMax: number; tMin: number; tMax: number } {
  const getRadius = (s: ConvSignalSpec) => {
    if (s.type === 'rect') return s.duration / 2 + 1.5;
    if (s.type === 'tri') return s.duration + 1.5;
    if (s.type === 'exp') return 4.0 / Math.max(0.25, s.decayRate) + 1.0;
    if (s.type === 'step') return 4.5;
    return 1.5;
  };
  const xSpan = Math.abs(xSpec.shift) + getRadius(xSpec);
  const hSpan = Math.abs(hSpec.shift) + getRadius(hSpec);
  const tauHalf = Math.min(12, Math.max(5.5, Math.ceil(Math.max(xSpan, hSpan) + 1.5)));
  const tHalf = Math.min(12, Math.max(4.5, Math.ceil(xSpan + hSpan)));
  return {
    tauMin: -tauHalf,
    tauMax: tauHalf,
    tMin: -tHalf,
    tMax: tHalf,
  };
}

export function getSignalSupport(spec: ConvSignalSpec): { lower: number; upper: number } {
  const T = Math.max(0.2, spec.duration);
  switch (spec.type) {
    case 'rect':
      return { lower: spec.shift - T / 2, upper: spec.shift + T / 2 };
    case 'tri':
      return { lower: spec.shift - T, upper: spec.shift + T };
    case 'exp':
    case 'step':
      return { lower: spec.shift, upper: Infinity };
    case 'impulse':
      return { lower: spec.shift, upper: spec.shift };
  }
}

export function evalContinuousSignal(t: number, spec: ConvSignalSpec): number {
  const u = t - spec.shift;
  const T = Math.max(0.2, spec.duration);
  switch (spec.type) {
    case 'rect':
      return Math.abs(u) <= T / 2 + 1e-12 ? spec.amplitude : 0;
    case 'tri': {
      const a = Math.abs(u) / T;
      return a <= 1 + 1e-12 ? spec.amplitude * Math.max(0, 1 - a) : 0;
    }
    case 'exp':
      return u >= -1e-12 ? spec.amplitude * Math.exp(-Math.max(0.05, spec.decayRate) * Math.max(0, u)) : 0;
    case 'step':
      return u >= -1e-12 ? spec.amplitude : 0;
    case 'impulse':
      return 0; // Represented analytically as Dirac marker
  }
}

export function computeOverlapLimits(
  t: number,
  xSpec: ConvSignalSpec,
  hSpec: ConvSignalSpec
): OverlapLimitInfo {
  const sx = getSignalSupport(xSpec);
  const sh = getSignalSupport(hSpec);
  const xInf = !Number.isFinite(sx.upper);
  const hInf = !Number.isFinite(sh.upper);

  if (xSpec.type === 'impulse' || hSpec.type === 'impulse') {
    const siftingTau =
      xSpec.type === 'impulse' ? xSpec.shift : t - hSpec.shift;
    const isBoth = xSpec.type === 'impulse' && hSpec.type === 'impulse';
    return {
      hasOverlap: true,
      isImpulseSifting: true,
      lowerLimit: siftingTau,
      upperLimit: siftingTau,
      phaseLabel: isBoth ? 'Impulse × Impulse' : 'Dirac Sifting',
      phaseDescription: isBoth
        ? `Two shifted impulses convolve into an impulse at t = ${(xSpec.shift + hSpec.shift).toFixed(2)} s.`
        : xSpec.type === 'impulse'
          ? `Input impulse samples h(t − τ) at τ = ${xSpec.shift.toFixed(2)} s, giving y(t) = Aₓ·h(t − ${xSpec.shift.toFixed(2)}).`
          : `Shifted impulse samples x(τ) at τ = t − ${hSpec.shift.toFixed(2)} = ${(t - hSpec.shift).toFixed(2)} s, giving y(t) = Aₕ·x(t − ${hSpec.shift.toFixed(2)}).`,
      limitsLatex: isBoth
        ? String.raw`y(t) = A_x A_h\,\delta\!\big(t - (${(xSpec.shift + hSpec.shift).toFixed(2)})\big)`
        : String.raw`\tau_{\text{sift}} = ${siftingTau.toFixed(2)}\text{ s}`,
      xHasInfiniteSupport: xInf,
      hHasInfiniteSupport: hInf,
    };
  }

  // h(t - tau) nonzero when sh.lower <= t - tau <= sh.upper => t - sh.upper <= tau <= t - sh.lower
  const hShiftedLower = Number.isFinite(sh.upper) ? t - sh.upper : -Infinity;
  const hShiftedUpper = t - sh.lower;

  const L = Math.max(sx.lower, hShiftedLower);
  const U = Math.min(sx.upper, hShiftedUpper);
  const hasOverlap = U > L + 1e-6;

  if (!hasOverlap) {
    const isBefore = hShiftedUpper <= sx.lower + 1e-6;
    return {
      hasOverlap: false,
      isImpulseSifting: false,
      lowerLimit: null,
      upperLimit: null,
      phaseLabel: isBefore ? '1. No Overlap (Approaching)' : '6. End of Overlap (Exited)',
      phaseDescription: isBefore
        ? `Shifted h(t−τ) ends at τ = ${hShiftedUpper.toFixed(2)} s before x(τ) begins at τ = ${sx.lower.toFixed(2)} s, so product x(τ)h(t−τ) = 0.`
        : `Shifted h(t−τ) has moved past the support of x(τ), so no overlap remains and y(t) = 0.`,
      limitsLatex: String.raw`\text{Overlap } = \varnothing \implies y(${t.toFixed(2)}) = 0`,
      xHasInfiniteSupport: xInf,
      hHasInfiniteSupport: hInf,
    };
  }

  let phaseLabel = 'Active Overlap';
  let phaseDescription = '';

  if (!xInf && !hInf) {
    const wx = sx.upper - sx.lower;
    const wh = sh.upper - sh.lower;
    const overlapLen = U - L;
    const maxLen = Math.min(wx, wh);
    if (overlapLen >= maxLen - 1e-3) {
      phaseLabel = '4. Maximum Overlap';
      phaseDescription = `Complete overlap across [${L.toFixed(2)}, ${U.toFixed(2)}] s (width ${overlapLen.toFixed(2)} s), producing peak convolution magnitude when pulses are equal.`;
    } else if (hShiftedUpper < sx.upper - 1e-3 && hShiftedLower <= sx.lower + 1e-3) {
      phaseLabel =
        overlapLen < 0.25 * maxLen ? '2. Beginning of Overlap' : '3. Increasing Overlap';
      phaseDescription = `Leading edge τ = ${hShiftedUpper.toFixed(2)} s enters x(τ); overlap [${L.toFixed(2)}, ${U.toFixed(2)}] s grows as t increases.`;
    } else {
      phaseLabel = '5. Decreasing Overlap';
      phaseDescription = `Trailing edge τ = ${hShiftedLower.toFixed(2)} s exits x(τ); overlap [${L.toFixed(2)}, ${U.toFixed(2)}] s shrinks toward zero.`;
    }
  } else {
    phaseLabel = 'Causal Overlap Interval';
    phaseDescription = `Even though ${xInf && hInf ? 'both x(t) and h(t) extend' : xInf ? 'x(t) extends' : 'h(t) extends'} to +∞, folding h(−τ) caps the upper limit at τ ≤ t − t₀ₕ, giving finite limits [${L.toFixed(2)}, ${U.toFixed(2)}] s.`;
  }

  return {
    hasOverlap: true,
    isImpulseSifting: false,
    lowerLimit: L,
    upperLimit: U,
    phaseLabel,
    phaseDescription,
    limitsLatex: String.raw`y(${t.toFixed(2)}) = \int_{${L.toFixed(2)}}^{${U.toFixed(2)}} x(\tau)\,h(${t.toFixed(2)} - \tau)\,d\tau`,
    xHasInfiniteSupport: xInf,
    hHasInfiniteSupport: hInf,
  };
}

export function evaluateConvolutionAt(
  t: number,
  xSpec: ConvSignalSpec,
  hSpec: ConvSignalSpec
): { y: number; analyticalY: number | null; overlap: OverlapLimitInfo } {
  const overlap = computeOverlapLimits(t, xSpec, hSpec);

  // Impulse analytical handling
  if (xSpec.type === 'impulse' && hSpec.type === 'impulse') {
    return { y: 0, analyticalY: 0, overlap };
  }
  if (xSpec.type === 'impulse') {
    const val = xSpec.amplitude * evalContinuousSignal(t - xSpec.shift, hSpec);
    return { y: val, analyticalY: val, overlap };
  }
  if (hSpec.type === 'impulse') {
    const val = hSpec.amplitude * evalContinuousSignal(t - hSpec.shift, xSpec);
    return { y: val, analyticalY: val, overlap };
  }

  if (!overlap.hasOverlap || overlap.lowerLimit === null || overlap.upperLimit === null) {
    return { y: 0, analyticalY: 0, overlap };
  }

  const L = overlap.lowerLimit;
  const U = overlap.upperLimit;

  // High-resolution composite midpoint quadrature strictly over [L, U]
  const steps = 400;
  const dTau = (U - L) / steps;
  let sum = 0;
  for (let i = 0; i < steps; i++) {
    const tau = L + (i + 0.5) * dTau;
    sum += evalContinuousSignal(tau, xSpec) * evalContinuousSignal(t - tau, hSpec) * dTau;
  }

  // Exact analytical formula where closed-form is straightforward (e.g. rect * rect, rect * step, exp * exp, exp * step, step * step)
  let analyticalY: number | null = null;
  if (xSpec.type === 'rect' && hSpec.type === 'rect') {
    analyticalY = xSpec.amplitude * hSpec.amplitude * Math.max(0, U - L);
  } else if (xSpec.type === 'step' && hSpec.type === 'step') {
    analyticalY = xSpec.amplitude * hSpec.amplitude * Math.max(0, U - L);
  } else if (xSpec.type === 'exp' && hSpec.type === 'step') {
    const a = Math.max(0.05, xSpec.decayRate);
    const tau0 = xSpec.shift;
    analyticalY =
      (xSpec.amplitude * hSpec.amplitude / a) *
      (Math.exp(-a * Math.max(0, L - tau0)) - Math.exp(-a * Math.max(0, U - tau0)));
  } else if (xSpec.type === 'step' && hSpec.type === 'exp') {
    const a = Math.max(0.05, hSpec.decayRate);
    const tau0 = hSpec.shift;
    // int_L^U Ax * Ah * exp(-a*(t - tau - tau0)) dtau
    analyticalY =
      (xSpec.amplitude * hSpec.amplitude / a) *
      (Math.exp(-a * (t - U - tau0)) - Math.exp(-a * (t - L - tau0)));
  }

  return { y: sum, analyticalY, overlap };
}

export function runContinuousConvolutionLab(
  rawConfig: ContinuousConvolutionConfig
): ContinuousConvolutionResult {
  const { xSpec, hSpec, currentT, tauMin, tauMax, tMin, tMax } = rawConfig;

  const tauCount = 361;
  const tauSamples: ConvDomainSample[] = [];
  const { y: currentY, analyticalY: analyticalCurrentY, overlap: overlapInfo } =
    evaluateConvolutionAt(currentT, xSpec, hSpec);

  let peakTauX = 0.5;
  let peakTauH = 0.5;
  let peakProduct = 0.25;

  for (let i = 0; i < tauCount; i++) {
    const tau = tauMin + (i / (tauCount - 1)) * (tauMax - tauMin);
    const xVal = evalContinuousSignal(tau, xSpec);
    const hOrigVal = evalContinuousSignal(tau, hSpec);
    const hFoldedVal = evalContinuousSignal(-tau, hSpec);
    const hShiftedVal = evalContinuousSignal(currentT - tau, hSpec);
    const productVal = xVal * hShiftedVal;
    const inOverlap =
      overlapInfo.hasOverlap &&
      !overlapInfo.isImpulseSifting &&
      overlapInfo.lowerLimit !== null &&
      overlapInfo.upperLimit !== null &&
      tau >= overlapInfo.lowerLimit - 1e-6 &&
      tau <= overlapInfo.upperLimit + 1e-6;

    peakTauX = Math.max(peakTauX, Math.abs(xVal));
    peakTauH = Math.max(peakTauH, Math.abs(hOrigVal), Math.abs(hFoldedVal), Math.abs(hShiftedVal));
    peakProduct = Math.max(peakProduct, Math.abs(productVal));

    tauSamples.push({
      tau,
      xVal,
      hOrigVal,
      hFoldedVal,
      hShiftedVal,
      productVal,
      inOverlap,
    });
  }

  const outCount = 241;
  const outputCurve: ConvOutputSample[] = [];
  let peakOutput = 0.5;

  for (let i = 0; i < outCount; i++) {
    const t = tMin + (i / (outCount - 1)) * (tMax - tMin);
    const { y } = evaluateConvolutionAt(t, xSpec, hSpec);
    peakOutput = Math.max(peakOutput, Math.abs(y));
    outputCurve.push({ t, y });
  }

  const xImpulse: ConvImpulseMarker | null =
    xSpec.type === 'impulse'
      ? {
          position: xSpec.shift,
          area: xSpec.amplitude,
          label: `${xSpec.amplitude.toFixed(1)}δ(τ${xSpec.shift >= 0 ? `−${xSpec.shift.toFixed(1)}` : `+${Math.abs(xSpec.shift).toFixed(1)}`})`,
        }
      : null;

  const hOrigImpulse: ConvImpulseMarker | null =
    hSpec.type === 'impulse'
      ? {
          position: hSpec.shift,
          area: hSpec.amplitude,
          label: `${hSpec.amplitude.toFixed(1)}δ(τ${hSpec.shift >= 0 ? `−${hSpec.shift.toFixed(1)}` : `+${Math.abs(hSpec.shift).toFixed(1)}`})`,
        }
      : null;

  const hShiftedImpulse: ConvImpulseMarker | null =
    hSpec.type === 'impulse'
      ? {
          position: currentT - hSpec.shift,
          area: hSpec.amplitude,
          label: `${hSpec.amplitude.toFixed(1)}δ(t−τ−${hSpec.shift.toFixed(1)})`,
        }
      : null;

  const outputImpulse: ConvImpulseMarker | null =
    xSpec.type === 'impulse' && hSpec.type === 'impulse'
      ? {
          position: xSpec.shift + hSpec.shift,
          area: xSpec.amplitude * hSpec.amplitude,
          label: `${(xSpec.amplitude * hSpec.amplitude).toFixed(2)}δ(t−${(xSpec.shift + hSpec.shift).toFixed(1)})`,
        }
      : null;

  if (xImpulse) peakTauX = Math.max(peakTauX, Math.abs(xImpulse.area) * 1.15);
  if (hOrigImpulse) peakTauH = Math.max(peakTauH, Math.abs(hOrigImpulse.area) * 1.15);
  if (outputImpulse) peakOutput = Math.max(peakOutput, Math.abs(outputImpulse.area) * 1.15);

  const isDefaultEqualRect =
    xSpec.type === 'rect' &&
    hSpec.type === 'rect' &&
    Math.abs(xSpec.duration - hSpec.duration) < 1e-6 &&
    Math.abs(xSpec.shift) < 1e-6 &&
    Math.abs(hSpec.shift) < 1e-6;

  let pairSummaryLatex = String.raw`y(t) = (x * h)(t) = \int_{-\infty}^{\infty} x(\tau)\,h(t - \tau)\,d\tau`;
  if (isDefaultEqualRect) {
    const T = xSpec.duration;
    const peak = xSpec.amplitude * hSpec.amplitude * T;
    pairSummaryLatex = String.raw`y(t) = \begin{cases} ${peak.toFixed(2)}\left(1 - \frac{|t|}{${T.toFixed(1)}}\right), & |t| \le ${T.toFixed(1)} \\ 0, & |t| > ${T.toFixed(1)} \end{cases}`;
  } else if (xSpec.type === 'rect' && hSpec.type === 'rect') {
    pairSummaryLatex = String.raw`\text{Trapezoidal Convolution: } y(t) = A_x A_h \cdot \text{overlap}\big([a_x,b_x],\,[t-b_h, t-a_h]\big)`;
  } else if (xSpec.type === 'impulse' || hSpec.type === 'impulse') {
    pairSummaryLatex = String.raw`\int_{-\infty}^{\infty} g(\tau)\,\delta(\tau - \tau_0)\,d\tau = g(\tau_0) \quad\text{(Impulse Sifting Property)}`;
  }

  return {
    tauSamples,
    outputCurve,
    currentY,
    analyticalCurrentY,
    overlapInfo,
    xImpulse,
    hOrigImpulse,
    hShiftedImpulse,
    outputImpulse,
    peakTauX,
    peakTauH,
    peakProduct,
    peakOutput,
    isDefaultEqualRect,
    pairSummaryLatex,
  };
}
