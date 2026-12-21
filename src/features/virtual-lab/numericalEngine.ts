import {
  getComponentDefinition,
  validateComponentParams,
} from '../../content/virtualLab/componentRegistry';
import { fftInPlace } from '../../simulation-engine/fourier';
import { createSeededRng } from '../../simulation-engine/signals';
import { analyzeCircuitGraph } from './circuitGraph';
import type {
  VirtualComponentInstance,
  VirtualConnection,
  VirtualParameterValue,
} from '../../types/virtualLab';
import type {
  ComponentNodeOutput,
  NumericalSignal,
  SignalMeasurements,
  SignalSpectrum,
  SignalWindowFunction,
  SimulationDiagnostic,
  SpectrumDisplayScale,
  TriggerMode,
  VirtualLabSimulationConfig,
  VirtualLabSimulationResult,
} from '../../types/virtualLabSimulation';

// ── Topology Signature ───────────────────────────────────────────────

/**
 * Deterministic fingerprint of circuit components, parameters, and wiring.
 * Used to detect when previously computed simulation results have gone stale.
 */
export function computeTopologySignature(
  components: readonly VirtualComponentInstance[],
  connections: readonly VirtualConnection[]
): string {
  const compPart = components
    .map((c) => {
      const entries = Object.keys(c.params)
        .sort()
        .map((k) => `${k}=${String(c.params[k])}`)
        .join(',');
      return `${c.id}:${c.definitionType}:{${entries}}`;
    })
    .sort()
    .join('|');
  const connPart = connections
    .map(
      (w) =>
        `${w.id}:${w.sourceComponentId}.${w.sourceTerminalId}->${w.targetComponentId}.${w.targetTerminalId}`
    )
    .sort()
    .join('|');
  return `${compPart}#${connPart}`;
}

// ── Signal Construction & Statistics ─────────────────────────────────

export function computeSampleStats(samples: Float64Array): {
  minSample: number;
  maxSample: number;
  peakAmplitude: number;
  dcOffset: number;
  power: number;
  rms: number;
} {
  const n = samples.length;
  if (n === 0) {
    return {
      minSample: 0,
      maxSample: 0,
      peakAmplitude: 0,
      dcOffset: 0,
      power: 0,
      rms: 0,
    };
  }
  let minSample = samples[0];
  let maxSample = samples[0];
  let sum = 0;
  let sumSq = 0;
  for (let i = 0; i < n; i++) {
    const v = samples[i];
    if (v < minSample) minSample = v;
    if (v > maxSample) maxSample = v;
    sum += v;
    sumSq += v * v;
  }
  const dcOffset = sum / n;
  const power = sumSq / n;
  return {
    minSample,
    maxSample,
    peakAmplitude: Math.max(Math.abs(minSample), Math.abs(maxSample)),
    dcOffset,
    power,
    rms: Math.sqrt(power),
  };
}

export function createNumericalSignal(params: {
  id: string;
  samples: Float64Array;
  sampleRateHz: number;
  domain: NumericalSignal['domain'];
  sourceComponentId: string;
  sourceTerminalId: string;
  label: string;
  nominalCarrierHz?: number;
  dominantFreqHz?: number;
  snrDbActual?: number;
  injectedNoisePower?: number;
  appliedLinearGain?: number;
  modulationIndexMeasured?: number;
  appliedDelayMs?: number;
  notes?: string[];
}): NumericalSignal {
  if (!Number.isFinite(params.sampleRateHz) || params.sampleRateHz <= 0) {
    throw new Error(`Invalid sampling rate: ${params.sampleRateHz} Hz.`);
  }
  const sampleCount = params.samples.length;
  if (sampleCount === 0) {
    throw new Error(`Signal "${params.label}" has zero samples.`);
  }

  const stats = computeSampleStats(params.samples);
  return {
    id: params.id,
    samples: params.samples,
    sampleRateHz: params.sampleRateHz,
    sampleCount,
    durationSec: sampleCount / params.sampleRateHz,
    t0Sec: 0,
    domain: params.domain,
    unit: 'V',
    metadata: {
      sourceComponentId: params.sourceComponentId,
      sourceTerminalId: params.sourceTerminalId,
      label: params.label,
      nominalCarrierHz: params.nominalCarrierHz,
      dominantFreqHz: params.dominantFreqHz,
      peakAmplitude: stats.peakAmplitude,
      minSample: stats.minSample,
      maxSample: stats.maxSample,
      rms: stats.rms,
      dcOffset: stats.dcOffset,
      power: stats.power,
      snrDbActual: params.snrDbActual,
      injectedNoisePower: params.injectedNoisePower,
      appliedLinearGain: params.appliedLinearGain,
      modulationIndexMeasured: params.modulationIndexMeasured,
      appliedDelayMs: params.appliedDelayMs,
      notes: params.notes,
    },
  };
}

// ── Sampling Configuration ───────────────────────────────────────────

function nextPowerOfTwo(n: number): number {
  let p = 1;
  while (p < n) p <<= 1;
  return p;
}

/**
 * Selects a scientifically sound power-of-two sampling rate and buffer size
 * based on the highest frequency configured in the circuit. Ensures Nyquist
 * is well above carriers and sidebands while keeping execution fast in-browser.
 */
export function selectSimulationConfig(
  components: readonly VirtualComponentInstance[],
  override?: Partial<Pick<VirtualLabSimulationConfig, 'sampleRateHz' | 'sampleCount'>>
): VirtualLabSimulationConfig {
  let maxFreqHz = 1000;
  let minMessageFreqHz = 50;

  for (const comp of components) {
    const p = comp.params;
    const fc = Number(p.carrierFreqHz ?? p.loFreqHz ?? p.centerFreqHz ?? 0);
    if (Number.isFinite(fc) && fc > maxFreqHz) maxFreqHz = fc;

    const cutoff = Number(p.cutoffHz ?? p.lpfCutoffHz ?? 0);
    if (Number.isFinite(cutoff) && cutoff > maxFreqHz) maxFreqHz = cutoff;

    const fm = Number(p.frequencyHz ?? 0);
    if (Number.isFinite(fm) && fm > 0) {
      if (fm > maxFreqHz) maxFreqHz = fm;
      if (fm < minMessageFreqHz) minMessageFreqHz = fm;
    }

    const f1 = Number(p.freq1Hz ?? 0);
    const f2 = Number(p.freq2Hz ?? 0);
    if (Number.isFinite(f1) && f1 > 0) {
      if (f1 > maxFreqHz) maxFreqHz = f1;
      if (f1 < minMessageFreqHz) minMessageFreqHz = f1;
    }
    if (Number.isFinite(f2) && f2 > 0) {
      if (f2 > maxFreqHz) maxFreqHz = f2;
    }
  }

  // Ensure fs >= 8 * maxFreqHz for clean FM sidebands, envelope fidelity, and smooth plots
  let sampleRateHz = override?.sampleRateHz ?? 16384;
  if (!override?.sampleRateHz) {
    if (maxFreqHz > 16000) sampleRateHz = 131072;
    else if (maxFreqHz > 8000) sampleRateHz = 65536;
    else if (maxFreqHz > 4000) sampleRateHz = 32768;
    else if (maxFreqHz > 1800) sampleRateHz = 16384;
    else sampleRateHz = 8192;
  }

  // Choose N so at least ~4 cycles of minMessageFreqHz fit inside the capture buffer, bounded for UI responsiveness
  const minSamplesForCycles = Math.ceil((4 / Math.max(1, minMessageFreqHz)) * sampleRateHz);
  const autoCount = Math.min(16384, Math.max(4096, nextPowerOfTwo(minSamplesForCycles)));
  const sampleCount = override?.sampleCount ? nextPowerOfTwo(override.sampleCount) : autoCount;

  return {
    sampleRateHz,
    sampleCount,
    durationSec: sampleCount / sampleRateHz,
    nyquistHz: sampleRateHz / 2,
    dfHz: sampleRateHz / sampleCount,
  };
}

// ── FFT Spectrum Analysis ────────────────────────────────────────────

/**
 * Computes a calibrated single-sided amplitude spectrum (linear V peak and dBV)
 * with coherent-gain compensation and ENBW calculation for the selected window.
 */
export function computeSingleSidedSpectrum(
  samples: Float64Array,
  sampleRateHz: number,
  windowFunction: SignalWindowFunction = 'hann'
): SignalSpectrum {
  const n = nextPowerOfTwo(samples.length);
  const re = new Float64Array(n);
  const im = new Float64Array(n);

  let windowSum = 0;
  let windowSqSum = 0;
  const denom = Math.max(1, samples.length - 1);

  for (let i = 0; i < samples.length; i++) {
    let w = 1;
    if (windowFunction === 'hann') {
      w = 0.5 * (1 - Math.cos((2 * Math.PI * i) / denom));
    } else if (windowFunction === 'hamming') {
      w = 0.54 - 0.46 * Math.cos((2 * Math.PI * i) / denom);
    }
    re[i] = samples[i] * w;
    windowSum += w;
    windowSqSum += w * w;
  }

  fftInPlace(re, im, false);

  const half = n >> 1;
  const dfHz = sampleRateHz / n;
  const coherentGain = windowSum > 0 ? windowSum / samples.length : 1;
  const enbwBins =
    windowSum > 0 ? (samples.length * windowSqSum) / (windowSum * windowSum) : 1;
  const rbwHz = enbwBins * dfHz;

  const freqs = new Float64Array(half);
  const magLinear = new Float64Array(half);
  const magDb = new Float64Array(half);

  let peakFreqHz = 0;
  let peakLinear = 0;
  let peakDb = -120;
  let totalAcPower = 0;

  for (let k = 0; k < half; k++) {
    const f = k * dfHz;
    freqs[k] = f;
    const rawMag = Math.hypot(re[k], im[k]);
    const scale =
      k === 0
        ? 1 / (samples.length * coherentGain)
        : 2 / (samples.length * coherentGain);
    const amp = rawMag * scale;
    const db = 20 * Math.log10(Math.max(amp, 1e-6));
    magLinear[k] = amp;
    magDb[k] = db;

    // Exclude DC bin when identifying dominant AC tone peak
    if (k > 0) {
      totalAcPower += amp * amp * 0.5;
      if (amp > peakLinear) {
        peakLinear = amp;
        peakDb = db;
        peakFreqHz = f;
      }
    }
  }

  // Fallback to DC if signal is purely constant
  if (peakLinear < 1e-9 && magLinear[0] > 0) {
    peakFreqHz = 0;
    peakLinear = magLinear[0];
    peakDb = magDb[0];
  }

  // 99% power occupied bandwidth across AC bins
  let occupiedBandwidthHz = 0;
  if (totalAcPower > 1e-12) {
    const targetLow = 0.005 * totalAcPower;
    const targetHigh = 0.995 * totalAcPower;
    let cum = 0;
    let fLow = freqs[1] ?? 0;
    let fHigh = fLow;
    let lowFound = false;
    for (let k = 1; k < half; k++) {
      cum += magLinear[k] * magLinear[k] * 0.5;
      if (!lowFound && cum >= targetLow) {
        fLow = freqs[k];
        lowFound = true;
      }
      if (cum >= targetHigh) {
        fHigh = freqs[k];
        break;
      }
    }
    occupiedBandwidthHz = Math.max(dfHz, fHigh - fLow);
  }

  return {
    freqs,
    magLinear,
    magDb,
    dfHz,
    nyquistHz: sampleRateHz / 2,
    fftSize: n,
    windowFunction,
    rbwHz,
    peakFreqHz,
    peakLinear,
    peakDb,
    occupiedBandwidthHz,
  };
}

// ── Hilbert Transform (Float64Array) ─────────────────────────────────

/**
 * Computes the discrete Hilbert transform via FFT frequency-domain phase shift:
 * H(f) = -j sgn(f) for positive bins, +j for negative bins, 0 at DC and Nyquist.
 * Note: Assumes periodic boundary conditions; non-integer cycles cause edge ripples.
 */
export function computeHilbertSamples(samples: Float64Array): Float64Array {
  const n = samples.length;
  const fftN = nextPowerOfTwo(n);
  const re = new Float64Array(fftN);
  const im = new Float64Array(fftN);
  re.set(samples);

  fftInPlace(re, im, false);

  const half = fftN >> 1;
  // Build analytic signal Z[k] = 2*X[k] (1..N/2-1), X[k] (0, N/2), 0 (N/2+1..N-1)
  for (let k = 1; k < half; k++) {
    re[k] *= 2;
    im[k] *= 2;
  }
  for (let k = half + 1; k < fftN; k++) {
    re[k] = 0;
    im[k] = 0;
  }

  fftInPlace(re, im, true);
  return fftN === n ? im : im.slice(0, n);
}

// ── Causal IIR Biquad Filtering ──────────────────────────────────────

interface BiquadCoeffs {
  b0: number;
  b1: number;
  b2: number;
  a1: number;
  a2: number;
}

function applyBiquadSection(input: Float64Array, c: BiquadCoeffs): Float64Array {
  const n = input.length;
  const out = new Float64Array(n);
  // Direct Form II Transposed for numerical stability
  let z1 = 0;
  let z2 = 0;
  for (let i = 0; i < n; i++) {
    const x = input[i];
    const y = c.b0 * x + z1;
    z1 = c.b1 * x - c.a1 * y + z2;
    z2 = c.b2 * x - c.a2 * y;
    out[i] = y;
  }
  return out;
}

function applyFirstOrderLowpass(
  input: Float64Array,
  sampleRateHz: number,
  cutoffHz: number
): Float64Array {
  const wc = Math.tan((Math.PI * cutoffHz) / sampleRateHz);
  const norm = 1 / (1 + wc);
  const b0 = wc * norm;
  const b1 = b0;
  const a1 = (wc - 1) * norm;

  const n = input.length;
  const out = new Float64Array(n);
  let xPrev = 0;
  let yPrev = 0;
  for (let i = 0; i < n; i++) {
    const x = input[i];
    const y = b0 * x + b1 * xPrev - a1 * yPrev;
    out[i] = y;
    xPrev = x;
    yPrev = y;
  }
  return out;
}

function makeLowpassBiquad(
  sampleRateHz: number,
  cutoffHz: number,
  q: number
): BiquadCoeffs {
  const omega = (2 * Math.PI * cutoffHz) / sampleRateHz;
  const sinW = Math.sin(omega);
  const cosW = Math.cos(omega);
  const alpha = sinW / (2 * Math.max(0.1, q));
  const invA0 = 1 / (1 + alpha);
  return {
    b0: ((1 - cosW) / 2) * invA0,
    b1: (1 - cosW) * invA0,
    b2: ((1 - cosW) / 2) * invA0,
    a1: -2 * cosW * invA0,
    a2: (1 - alpha) * invA0,
  };
}

function makeBandpassBiquad(
  sampleRateHz: number,
  centerFreqHz: number,
  q: number
): BiquadCoeffs {
  const omega = (2 * Math.PI * centerFreqHz) / sampleRateHz;
  const sinW = Math.sin(omega);
  const cosW = Math.cos(omega);
  const alpha = sinW / (2 * Math.max(0.1, q));
  const invA0 = 1 / (1 + alpha);
  // Constant 0 dB peak gain bandpass (RBJ cookbook)
  return {
    b0: alpha * invA0,
    b1: 0,
    b2: -alpha * invA0,
    a1: -2 * cosW * invA0,
    a2: (1 - alpha) * invA0,
  };
}

/**
 * Applies a causal cascaded low-pass filter (Butterworth, Chebyshev-like ripple,
 * or Bessel-like damped Q approximation). Startup transients are preserved.
 */
export function applyCausalLowpassFilter(
  input: Float64Array,
  sampleRateHz: number,
  cutoffHz: number,
  order: number,
  topology: string
): Float64Array {
  const safeOrder = Math.max(1, Math.min(8, Math.round(order)));
  const maxFc = sampleRateHz * 0.45;
  const fc = Math.max(1, Math.min(maxFc, cutoffHz));

  let signal = input;
  const sectionCount = Math.floor(safeOrder / 2);

  for (let s = 0; s < sectionCount; s++) {
    // True Butterworth pole angles
    const poleAngle = (Math.PI * (2 * s + 1)) / (2 * safeOrder);
    let q = 1 / (2 * Math.cos(poleAngle));
    // Clamp cosine near pi/2 only at very high order
    if (!Number.isFinite(q) || q > 20) q = 20;

    let sectionFc = fc;
    if (topology === 'chebyshev') {
      // Sharper transition with mild passband peaking (approximates Type I 1 dB ripple)
      q *= 1.32;
    } else if (topology === 'bessel') {
      // Lower Q for maximally flat group delay and minimal overshoot
      q = Math.max(0.5, q * 0.72);
      sectionFc = Math.min(maxFc, fc * 1.15);
    }

    signal = applyBiquadSection(signal, makeLowpassBiquad(sampleRateHz, sectionFc, q));
  }

  if (safeOrder % 2 === 1) {
    signal = applyFirstOrderLowpass(signal, sampleRateHz, fc);
  }

  return signal;
}

/**
 * Applies a causal cascaded band-pass filter using constant-0dB-peak RBJ sections.
 */
export function applyCausalBandpassFilter(
  input: Float64Array,
  sampleRateHz: number,
  centerFreqHz: number,
  bandwidthHz: number,
  order: number
): Float64Array {
  const safeOrder = Math.max(1, Math.min(8, Math.round(order)));
  const f0 = Math.max(5, Math.min(sampleRateHz * 0.45, centerFreqHz));
  const bw = Math.max(5, Math.min(sampleRateHz * 0.45, bandwidthHz));
  const sectionCount = Math.max(1, Math.round(safeOrder / 2));

  // Scale section Q slightly so cascaded -3 dB width matches requested bandwidthHz
  const cascadeFactor = Math.sqrt(Math.pow(2, 1 / sectionCount) - 1);
  const q = Math.max(0.35, Math.min(40, (f0 / bw) * cascadeFactor));

  let signal = input;
  for (let s = 0; s < sectionCount; s++) {
    signal = applyBiquadSection(signal, makeBandpassBiquad(sampleRateHz, f0, q));
  }
  return signal;
}

/**
 * Extracts a normalized unit-amplitude carrier reference from an external
 * connected carrier oscillator signal so downstream mixers preserve phase
 * and frequency without introducing arbitrary amplitude gain.
 */
function normalizeUnitCarrier(carrier: NumericalSignal): Float64Array {
  const peak = carrier.metadata.peakAmplitude;
  if (peak < 1e-9) return new Float64Array(carrier.sampleCount);
  const out = new Float64Array(carrier.sampleCount);
  const inv = 1 / peak;
  for (let i = 0; i < carrier.sampleCount; i++) {
    out[i] = carrier.samples[i] * inv;
  }
  return out;
}

// ── Measurements Builder ─────────────────────────────────────────────

export function buildSignalMeasurements(
  signal: NumericalSignal,
  spectrum: SignalSpectrum
): SignalMeasurements {
  const m = signal.metadata;
  return {
    peakAmplitudeV: m.peakAmplitude,
    minV: m.minSample,
    maxV: m.maxSample,
    peakToPeakV: m.maxSample - m.minSample,
    rmsV: m.rms,
    dcOffsetV: m.dcOffset,
    meanPowerV2: m.power,
    powerDbv: 20 * Math.log10(Math.max(m.rms, 1e-6)),
    dominantFreqHz: spectrum.peakFreqHz,
    occupiedBandwidthHz: spectrum.occupiedBandwidthHz,
    measuredSnrDb: m.snrDbActual,
    estimatedModulationIndex: m.modulationIndexMeasured,
    nominalCarrierHz: m.nominalCarrierHz,
    appliedDelayMs: m.appliedDelayMs,
  };
}

// ── Trigger Alignment for Oscilloscope ───────────────────────────────

function findTriggerIndex(
  samples: Float64Array,
  mode: TriggerMode
): number {
  if (mode === 'auto' || samples.length < 4) return 0;
  const stats = computeSampleStats(samples);
  const level = stats.dcOffset;
  const searchLimit = Math.floor(samples.length * 0.5);
  for (let i = 1; i < searchLimit; i++) {
    const prev = samples[i - 1];
    const curr = samples[i];
    if (mode === 'rising' && prev < level && curr >= level) return i;
    if (mode === 'falling' && prev > level && curr <= level) return i;
  }
  return 0;
}

// ── Component Execution Context ──────────────────────────────────────

interface ProcessorContext {
  component: VirtualComponentInstance;
  params: Record<string, VirtualParameterValue>;
  inputs: Record<string, NumericalSignal>;
  config: VirtualLabSimulationConfig;
  warnings: string[];
}

interface ProcessorOutput {
  terminals: Record<string, NumericalSignal>;
  modelNote: string;
  primaryTerminalId?: string;
  spectrumOverride?: SignalSpectrum;
  analyzerSpanHz?: number;
  analyzerScale?: SpectrumDisplayScale;
  analyzerWindow?: SignalWindowFunction;
  scopeCapture?: ComponentNodeOutput['scopeCapture'];
}

type ComponentProcessor = (ctx: ProcessorContext) => ProcessorOutput;

function makeId(componentId: string, terminalId: string): string {
  return `${componentId}:${terminalId}`;
}

const PROCESSORS: Record<string, ComponentProcessor> = {
  'sine-source': ({ component, params, config, warnings }) => {
    const freqHz = Number(params.frequencyHz);
    const ampV = Number(params.amplitudeV);
    const phaseRad = (Number(params.phaseDeg) * Math.PI) / 180;
    const dcV = Number(params.dcOffsetV);

    if (freqHz >= config.nyquistHz) {
      warnings.push(
        `Configured frequency ${freqHz} Hz exceeds Nyquist (${config.nyquistHz} Hz); aliasing occurs.`
      );
    }

    const out = new Float64Array(config.sampleCount);
    const twoPiF = 2 * Math.PI * freqHz;
    const dt = 1 / config.sampleRateHz;
    for (let i = 0; i < config.sampleCount; i++) {
      out[i] = ampV * Math.cos(twoPiF * (i * dt) + phaseRad) + dcV;
    }

    return {
      primaryTerminalId: 'out',
      modelNote: 'Idealized continuous cosine sampled uniformly at fs.',
      terminals: {
        out: createNumericalSignal({
          id: makeId(component.id, 'out'),
          samples: out,
          sampleRateHz: config.sampleRateHz,
          domain: 'baseband',
          sourceComponentId: component.id,
          sourceTerminalId: 'out',
          label: `${component.displayName} (Out)`,
          dominantFreqHz: freqHz,
        }),
      },
    };
  },

  'multi-tone-source': ({ component, params, config, warnings }) => {
    const f1 = Number(params.freq1Hz);
    const a1 = Number(params.amp1V);
    const f2 = Number(params.freq2Hz);
    const a2 = Number(params.amp2V);

    if (f1 >= config.nyquistHz || f2 >= config.nyquistHz) {
      warnings.push(
        `One or more tones exceed Nyquist (${config.nyquistHz} Hz); aliasing occurs.`
      );
    }

    const out = new Float64Array(config.sampleCount);
    const w1 = 2 * Math.PI * f1;
    const w2 = 2 * Math.PI * f2;
    const dt = 1 / config.sampleRateHz;
    for (let i = 0; i < config.sampleCount; i++) {
      const t = i * dt;
      out[i] = a1 * Math.cos(w1 * t) + a2 * Math.cos(w2 * t);
    }

    return {
      primaryTerminalId: 'out',
      modelNote: 'Linear superposition of two sinusoidal baseband tones.',
      terminals: {
        out: createNumericalSignal({
          id: makeId(component.id, 'out'),
          samples: out,
          sampleRateHz: config.sampleRateHz,
          domain: 'baseband',
          sourceComponentId: component.id,
          sourceTerminalId: 'out',
          label: `${component.displayName} (Out)`,
          dominantFreqHz: a1 >= a2 ? f1 : f2,
        }),
      },
    };
  },

  'carrier-oscillator': ({ component, params, config, warnings }) => {
    const fc = Number(params.carrierFreqHz);
    const ac = Number(params.carrierAmplitudeV);
    const phaseRad = (Number(params.phaseDeg) * Math.PI) / 180;

    if (fc >= config.nyquistHz) {
      warnings.push(
        `Carrier frequency ${fc} Hz exceeds Nyquist (${config.nyquistHz} Hz); aliasing occurs.`
      );
    }

    const out = new Float64Array(config.sampleCount);
    const wc = 2 * Math.PI * fc;
    const dt = 1 / config.sampleRateHz;
    for (let i = 0; i < config.sampleCount; i++) {
      out[i] = ac * Math.cos(wc * (i * dt) + phaseRad);
    }

    return {
      primaryTerminalId: 'out',
      modelNote: 'Phase-stable sinusoidal RF/IF carrier reference.',
      terminals: {
        out: createNumericalSignal({
          id: makeId(component.id, 'out'),
          samples: out,
          sampleRateHz: config.sampleRateHz,
          domain: 'passband',
          sourceComponentId: component.id,
          sourceTerminalId: 'out',
          label: `${component.displayName} (Carrier)`,
          nominalCarrierHz: fc,
          dominantFreqHz: fc,
        }),
      },
    };
  },

  'am-modulator': ({ component, params, inputs, config, warnings }) => {
    const msg = inputs['message-in'];
    if (!msg) {
      throw new Error(`${component.displayName} requires a connected "Msg" input.`);
    }

    const fcParam = Number(params.carrierFreqHz);
    const mu = Number(params.modulationIndex);
    const ac = Number(params.carrierAmplitudeV);
    const injectCarrier = Boolean(params.injectCarrier);

    const extCarrier = inputs['carrier-in'];
    const unitCarrier = extCarrier ? normalizeUnitCarrier(extCarrier) : null;
    const fcEffective = extCarrier?.metadata.nominalCarrierHz ?? fcParam;

    if (!extCarrier && fcParam >= config.nyquistHz) {
      warnings.push(`Carrier ${fcParam} Hz exceeds Nyquist (${config.nyquistHz} Hz).`);
    }
    if (injectCarrier && mu > 1.0) {
      warnings.push(
        `Over-modulation (μ = ${mu.toFixed(2)} > 1.0): envelope reverses polarity and causes distortion in envelope detection.`
      );
    }

    const normRef = Math.max(msg.metadata.peakAmplitude, 1e-9);
    const out = new Float64Array(config.sampleCount);
    const wc = 2 * Math.PI * fcParam;
    const dt = 1 / config.sampleRateHz;

    for (let i = 0; i < config.sampleCount; i++) {
      const mNorm = msg.samples[i] / normRef;
      const carrierVal = unitCarrier ? unitCarrier[i] : Math.cos(wc * (i * dt));
      const envelope = (injectCarrier ? 1 : 0) + mu * mNorm;
      out[i] = ac * envelope * carrierVal;
    }

    return {
      primaryTerminalId: 'rf-out',
      modelNote: extCarrier
        ? 'Conventional AM (DSB-LC) driven by external carrier input.'
        : 'Conventional AM (DSB-LC) using internal carrier oscillator; normalized to input message peak so μ controls modulation depth.',
      terminals: {
        'rf-out': createNumericalSignal({
          id: makeId(component.id, 'rf-out'),
          samples: out,
          sampleRateHz: config.sampleRateHz,
          domain: 'passband',
          sourceComponentId: component.id,
          sourceTerminalId: 'rf-out',
          label: `${component.displayName} (Out)`,
          nominalCarrierHz: fcEffective,
          dominantFreqHz: fcEffective,
          modulationIndexMeasured: mu,
        }),
      },
    };
  },

  'dsb-sc-modulator': ({ component, params, inputs, config, warnings }) => {
    const msg = inputs['message-in'];
    if (!msg) {
      throw new Error(`${component.displayName} requires a connected "Msg" input.`);
    }

    const fcParam = Number(params.carrierFreqHz);
    const ac = Number(params.carrierAmplitudeV);
    const phaseRad = (Number(params.carrierPhaseDeg) * Math.PI) / 180;
    const extCarrier = inputs['carrier-in'];
    const unitCarrier = extCarrier ? normalizeUnitCarrier(extCarrier) : null;
    const fcEffective = extCarrier?.metadata.nominalCarrierHz ?? fcParam;

    if (!extCarrier && fcParam >= config.nyquistHz) {
      warnings.push(`Carrier ${fcParam} Hz exceeds Nyquist (${config.nyquistHz} Hz).`);
    }

    const out = new Float64Array(config.sampleCount);
    const wc = 2 * Math.PI * fcParam;
    const dt = 1 / config.sampleRateHz;
    for (let i = 0; i < config.sampleCount; i++) {
      const c = unitCarrier ? unitCarrier[i] : Math.cos(wc * (i * dt) + phaseRad);
      out[i] = ac * msg.samples[i] * c;
    }

    return {
      primaryTerminalId: 'rf-out',
      modelNote: 'Balanced product modulator: s(t) = Ac · m(t) · c_unit(t), suppressing the discrete carrier tone.',
      terminals: {
        'rf-out': createNumericalSignal({
          id: makeId(component.id, 'rf-out'),
          samples: out,
          sampleRateHz: config.sampleRateHz,
          domain: 'passband',
          sourceComponentId: component.id,
          sourceTerminalId: 'rf-out',
          label: `${component.displayName} (Out)`,
          nominalCarrierHz: fcEffective,
          dominantFreqHz: fcEffective,
        }),
      },
    };
  },

  'ssb-modulator': ({ component, params, inputs, config, warnings }) => {
    const msg = inputs['message-in'];
    if (!msg) {
      throw new Error(`${component.displayName} requires a connected "Msg" input.`);
    }

    const sideband = String(params.sideband) === 'lsb' ? 'lsb' : 'usb';
    const method = String(params.implementation) === 'filter' ? 'filter' : 'phasing';
    const fc = Number(params.carrierFreqHz);
    const ac = Number(params.carrierAmplitudeV);

    if (fc >= config.nyquistHz * 0.9) {
      warnings.push(`Carrier ${fc} Hz is close to Nyquist (${config.nyquistHz} Hz); upper sideband may alias.`);
    }

    const out = new Float64Array(config.sampleCount);
    const wc = 2 * Math.PI * fc;
    const dt = 1 / config.sampleRateHz;

    if (method === 'phasing') {
      const mHat = computeHilbertSamples(msg.samples);
      const sign = sideband === 'usb' ? -1 : 1;
      for (let i = 0; i < config.sampleCount; i++) {
        const angle = wc * (i * dt);
        out[i] = ac * (msg.samples[i] * Math.cos(angle) + sign * mHat[i] * Math.sin(angle));
      }
      warnings.push(
        'Hilbert phasing method assumes periodic signal boundaries; non-integer cycles introduce mild edge ripple.'
      );
    } else {
      // Sideband filter method: generate DSB-SC then apply sharp FFT-domain brick-wall sideband mask
      const n = nextPowerOfTwo(config.sampleCount);
      const re = new Float64Array(n);
      const im = new Float64Array(n);
      for (let i = 0; i < config.sampleCount; i++) {
        re[i] = 2 * ac * msg.samples[i] * Math.cos(wc * (i * dt));
      }
      fftInPlace(re, im, false);
      const df = config.sampleRateHz / n;
      for (let k = 0; k < n; k++) {
        const f = k <= n / 2 ? k * df : (n - k) * df;
        if (sideband === 'usb' && f <= fc + df * 0.5) {
          re[k] = 0;
          im[k] = 0;
        } else if (sideband === 'lsb' && f >= fc - df * 0.5) {
          re[k] = 0;
          im[k] = 0;
        }
      }
      fftInPlace(re, im, true);
      out.set(re.subarray(0, config.sampleCount));
    }

    return {
      primaryTerminalId: 'rf-out',
      modelNote:
        method === 'phasing'
          ? `SSB (${sideband.toUpperCase()}) generated via FFT discrete Hilbert transform phasing.`
          : `SSB (${sideband.toUpperCase()}) generated by DSB-SC modulation followed by ideal frequency-domain sideband selection.`,
      terminals: {
        'rf-out': createNumericalSignal({
          id: makeId(component.id, 'rf-out'),
          samples: out,
          sampleRateHz: config.sampleRateHz,
          domain: 'passband',
          sourceComponentId: component.id,
          sourceTerminalId: 'rf-out',
          label: `${component.displayName} (Out)`,
          nominalCarrierHz: fc,
        }),
      },
    };
  },

  'fm-modulator': ({ component, params, inputs, config, warnings }) => {
    const msg = inputs['message-in'];
    if (!msg) {
      throw new Error(`${component.displayName} requires a connected "Msg" input.`);
    }

    const fc = Number(params.carrierFreqHz);
    const kf = Number(params.freqSensitivityHzPerV);
    const ac = Number(params.carrierAmplitudeV);
    const dt = 1 / config.sampleRateHz;

    const peakDeviationHz = kf * msg.metadata.peakAmplitude;
    const msgDomFreq = msg.metadata.dominantFreqHz ?? 50;
    const carsonBwHz = 2 * (peakDeviationHz + msgDomFreq);

    if (fc + carsonBwHz / 2 >= config.nyquistHz || fc - carsonBwHz / 2 <= 0) {
      warnings.push(
        `FM Carson bandwidth (~${Math.round(carsonBwHz)} Hz around ${fc} Hz) approaches spectral limits [0, ${config.nyquistHz} Hz].`
      );
    }

    // Trapezoidal numerical integration of m(t) for instantaneous phase phi(t)
    const out = new Float64Array(config.sampleCount);
    let integral = 0;
    const wc = 2 * Math.PI * fc;
    for (let i = 0; i < config.sampleCount; i++) {
      if (i > 0) {
        integral += 0.5 * (msg.samples[i - 1] + msg.samples[i]) * dt;
      }
      out[i] = ac * Math.cos(wc * (i * dt) + 2 * Math.PI * kf * integral);
    }

    return {
      primaryTerminalId: 'rf-out',
      modelNote: `FM VCO integrating m(t) via trapezoidal rule (kf = ${kf} Hz/V, peak Δf ≈ ${peakDeviationHz.toFixed(1)} Hz, Carson BW ≈ ${Math.round(carsonBwHz)} Hz).`,
      terminals: {
        'rf-out': createNumericalSignal({
          id: makeId(component.id, 'rf-out'),
          samples: out,
          sampleRateHz: config.sampleRateHz,
          domain: 'passband',
          sourceComponentId: component.id,
          sourceTerminalId: 'rf-out',
          label: `${component.displayName} (Out)`,
          nominalCarrierHz: fc,
          dominantFreqHz: fc,
        }),
      },
    };
  },

  'pm-modulator': ({ component, params, inputs, config, warnings }) => {
    const msg = inputs['message-in'];
    if (!msg) {
      throw new Error(`${component.displayName} requires a connected "Msg" input.`);
    }

    const fc = Number(params.carrierFreqHz);
    const kp = Number(params.phaseSensitivityRadPerV);
    const ac = Number(params.carrierAmplitudeV);
    const dt = 1 / config.sampleRateHz;
    const wc = 2 * Math.PI * fc;

    const out = new Float64Array(config.sampleCount);
    let maxInstDevHz = 0;
    for (let i = 0; i < config.sampleCount; i++) {
      if (i > 0) {
        const dmdt = (msg.samples[i] - msg.samples[i - 1]) / dt;
        const dev = Math.abs((kp * dmdt) / (2 * Math.PI));
        if (dev > maxInstDevHz) maxInstDevHz = dev;
      }
      out[i] = ac * Math.cos(wc * (i * dt) + kp * msg.samples[i]);
    }

    if (fc + maxInstDevHz >= config.nyquistHz || fc - maxInstDevHz <= 0) {
      warnings.push(
        `PM instantaneous frequency swing (~±${Math.round(maxInstDevHz)} Hz around ${fc} Hz) approaches Nyquist limits.`
      );
    }

    return {
      primaryTerminalId: 'rf-out',
      modelNote: `Phase modulator: s(t) = Ac cos(2πfct + kp·m(t)), kp = ${kp} rad/V (peak Δφ = ${(kp * msg.metadata.peakAmplitude).toFixed(2)} rad).`,
      terminals: {
        'rf-out': createNumericalSignal({
          id: makeId(component.id, 'rf-out'),
          samples: out,
          sampleRateHz: config.sampleRateHz,
          domain: 'passband',
          sourceComponentId: component.id,
          sourceTerminalId: 'rf-out',
          label: `${component.displayName} (Out)`,
          nominalCarrierHz: fc,
          dominantFreqHz: fc,
        }),
      },
    };
  },

  'lowpass-filter': ({ component, params, inputs, config, warnings }) => {
    const input = inputs['in'];
    if (!input) {
      throw new Error(`${component.displayName} requires a connected "In" input.`);
    }

    const cutoffHz = Number(params.cutoffHz);
    const order = Number(params.order);
    const topology = String(params.topology || 'butterworth');

    if (cutoffHz >= config.nyquistHz * 0.9) {
      warnings.push(
        `Cutoff ${cutoffHz} Hz exceeds 90% of Nyquist (${config.nyquistHz} Hz); clamped to ${(config.sampleRateHz * 0.45).toFixed(0)} Hz for stability.`
      );
    }
    warnings.push(
      'Causal IIR filter produces a physical startup transient and phase lag near the cutoff frequency.'
    );

    const out = applyCausalLowpassFilter(
      input.samples,
      config.sampleRateHz,
      cutoffHz,
      order,
      topology
    );

    return {
      primaryTerminalId: 'out',
      modelNote: `Causal order-${order} ${topology} low-pass filter (fc = ${cutoffHz} Hz) using cascaded biquad sections.`,
      terminals: {
        out: createNumericalSignal({
          id: makeId(component.id, 'out'),
          samples: out,
          sampleRateHz: config.sampleRateHz,
          domain: input.domain,
          sourceComponentId: component.id,
          sourceTerminalId: 'out',
          label: `${component.displayName} (Out)`,
          nominalCarrierHz: input.metadata.nominalCarrierHz,
        }),
      },
    };
  },

  'bandpass-filter': ({ component, params, inputs, config, warnings }) => {
    const input = inputs['in'];
    if (!input) {
      throw new Error(`${component.displayName} requires a connected "In" input.`);
    }

    const fc = Number(params.centerFreqHz);
    const bw = Number(params.bandwidthHz);
    const order = Number(params.order);

    if (fc - bw / 2 <= 0 || fc + bw / 2 >= config.nyquistHz) {
      warnings.push(
        `Passband [${Math.max(0, fc - bw / 2).toFixed(0)}, ${(fc + bw / 2).toFixed(0)}] Hz exceeds baseband/Nyquist bounds.`
      );
    }
    warnings.push(
      'Causal IIR band-pass filter includes ringing/startup transients proportional to filter Q.'
    );

    const out = applyCausalBandpassFilter(
      input.samples,
      config.sampleRateHz,
      fc,
      bw,
      order
    );

    return {
      primaryTerminalId: 'out',
      modelNote: `Causal order-${order} band-pass filter (fc = ${fc} Hz, BW = ${bw} Hz) with 0 dB center gain.`,
      terminals: {
        out: createNumericalSignal({
          id: makeId(component.id, 'out'),
          samples: out,
          sampleRateHz: config.sampleRateHz,
          domain: 'passband',
          sourceComponentId: component.id,
          sourceTerminalId: 'out',
          label: `${component.displayName} (Out)`,
          nominalCarrierHz: fc,
        }),
      },
    };
  },

  'gain-stage': ({ component, params, inputs, config }) => {
    const input = inputs['in'];
    if (!input) {
      throw new Error(`${component.displayName} requires a connected "In" input.`);
    }

    const gainDb = Number(params.gainDb);
    const invert = Boolean(params.invertPolarity);
    const linearGain = Math.pow(10, gainDb / 20) * (invert ? -1 : 1);

    const out = new Float64Array(input.sampleCount);
    for (let i = 0; i < input.sampleCount; i++) {
      out[i] = input.samples[i] * linearGain;
    }

    return {
      primaryTerminalId: 'out',
      modelNote: `Linear voltage gain: ${gainDb >= 0 ? '+' : ''}${gainDb} dB (×${linearGain.toFixed(3)})${invert ? ', inverted 180°' : ''}.`,
      terminals: {
        out: createNumericalSignal({
          id: makeId(component.id, 'out'),
          samples: out,
          sampleRateHz: config.sampleRateHz,
          domain: input.domain,
          sourceComponentId: component.id,
          sourceTerminalId: 'out',
          label: `${component.displayName} (Out)`,
          nominalCarrierHz: input.metadata.nominalCarrierHz,
          appliedLinearGain: linearGain,
        }),
      },
    };
  },

  'envelope-detector': ({ component, params, inputs, config, warnings }) => {
    const input = inputs['in'];
    if (!input) {
      throw new Error(`${component.displayName} requires a connected "RF In" input.`);
    }

    const rcMs = Number(params.rcTimeConstantMs);
    const tauSec = Math.max(1e-5, rcMs * 1e-3);
    const diodeDropV = Number(params.diodeDropV);
    const removeDc = Boolean(params.removeDc);
    const dt = 1 / config.sampleRateHz;
    const decayFactor = Math.exp(-dt / tauSec);

    const out = new Float64Array(config.sampleCount);
    let vCap = 0;
    for (let i = 0; i < config.sampleCount; i++) {
      const rectified = input.samples[i] - diodeDropV;
      if (rectified > vCap) {
        vCap = rectified;
      } else {
        vCap *= decayFactor;
      }
      out[i] = vCap;
    }

    // Remove steady-state DC offset after initial 10% startup window when DC blocker is enabled
    if (removeDc) {
      const trim = Math.floor(config.sampleCount * 0.1);
      let mean = 0;
      let count = 0;
      for (let i = trim; i < config.sampleCount; i++) {
        mean += out[i];
        count += 1;
      }
      mean = count > 0 ? mean / count : 0;
      for (let i = 0; i < config.sampleCount; i++) {
        out[i] -= mean;
      }
    }

    warnings.push(
      'Diode + RC envelope detector exhibits charging startup, carrier ripple when RC is too small, and diagonal clipping when RC is too large.'
    );

    const fc = input.metadata.nominalCarrierHz;
    if (fc && tauSec < 2 / fc) {
      warnings.push(
        `RC time constant (${rcMs} ms) is short relative to carrier period (${(1000 / fc).toFixed(2)} ms); expect noticeable carrier ripple.`
      );
    }

    return {
      primaryTerminalId: 'out',
      modelNote: `Physical non-coherent diode + RC discharge model (τ = ${rcMs} ms, Vf = ${diodeDropV} V${removeDc ? ', DC-blocked' : ''}).`,
      terminals: {
        out: createNumericalSignal({
          id: makeId(component.id, 'out'),
          samples: out,
          sampleRateHz: config.sampleRateHz,
          domain: 'baseband',
          sourceComponentId: component.id,
          sourceTerminalId: 'out',
          label: `${component.displayName} (Msg Out)`,
        }),
      },
    };
  },

  'coherent-demodulator': ({ component, params, inputs, config, warnings }) => {
    const rf = inputs['rf-in'];
    if (!rf) {
      throw new Error(`${component.displayName} requires a connected "RF In" input.`);
    }

    const loFreq = Number(params.loFreqHz);
    const loPhaseRad = (Number(params.loPhaseDeg) * Math.PI) / 180;
    const lpfCutoff = Number(params.lpfCutoffHz);
    const extLo = inputs['lo-in'];
    const unitLo = extLo ? normalizeUnitCarrier(extLo) : null;

    if (Math.abs(Number(params.loPhaseDeg)) > 0 && !extLo) {
      const cosErr = Math.cos(loPhaseRad);
      warnings.push(
        `LO phase error (${params.loPhaseDeg}°) scales recovered baseband amplitude by cos(Δφ) = ${cosErr.toFixed(3)}.`
      );
    }
    if (!extLo && rf.metadata.nominalCarrierHz && Math.abs(loFreq - rf.metadata.nominalCarrierHz) > 0.5) {
      warnings.push(
        `LO frequency (${loFreq} Hz) differs from nominal carrier (${rf.metadata.nominalCarrierHz} Hz); output will beat at Δf = ${Math.abs(loFreq - rf.metadata.nominalCarrierHz).toFixed(1)} Hz.`
      );
    }

    const mixed = new Float64Array(config.sampleCount);
    const wLo = 2 * Math.PI * loFreq;
    const dt = 1 / config.sampleRateHz;
    for (let i = 0; i < config.sampleCount; i++) {
      const loVal = unitLo ? unitLo[i] : Math.cos(wLo * (i * dt) + loPhaseRad);
      mixed[i] = rf.samples[i] * 2 * loVal;
    }

    const out = applyCausalLowpassFilter(
      mixed,
      config.sampleRateHz,
      lpfCutoff,
      4,
      'butterworth'
    );

    return {
      primaryTerminalId: 'out',
      modelNote: extLo
        ? `Product detector (2×r(t)·LO_ext(t)) followed by causal 4th-order Butterworth LPF (${lpfCutoff} Hz).`
        : `Product detector (2×r(t)·cos(2π·${loFreq}t + ${params.loPhaseDeg}°)) followed by causal 4th-order Butterworth LPF (${lpfCutoff} Hz).`,
      terminals: {
        out: createNumericalSignal({
          id: makeId(component.id, 'out'),
          samples: out,
          sampleRateHz: config.sampleRateHz,
          domain: 'baseband',
          sourceComponentId: component.id,
          sourceTerminalId: 'out',
          label: `${component.displayName} (Out)`,
        }),
      },
    };
  },

  'awgn-channel': ({ component, params, inputs, config, warnings }) => {
    const input = inputs['in'];
    if (!input) {
      throw new Error(`${component.displayName} requires a connected "Tx In" input.`);
    }

    const targetSnrDb = Number(params.snrDb);
    const noiseBw = Number(params.noiseBandwidthHz);
    const bandwidthLimited = Boolean(params.bandwidthLimited);
    const seed = Number.parseInt(String(params.noiseSeed), 10) || 42;

    const signalPower = input.metadata.power;
    if (signalPower < 1e-12) {
      warnings.push('Input signal power is near zero; AWGN channel could not scale noise relative to SNR.');
    }

    // Target noise variance calibrated to input signal power so measured SNR matches targetSnrDb
    const targetNoisePower =
      signalPower > 1e-12 ? signalPower / Math.pow(10, targetSnrDb / 10) : 0;
    const rng = createSeededRng(seed);

    const rawNoise = new Float64Array(config.sampleCount);
    for (let i = 0; i < config.sampleCount; i += 2) {
      const u1 = Math.max(1e-12, rng());
      const u2 = rng();
      const mag = Math.sqrt(-2 * Math.log(u1));
      rawNoise[i] = mag * Math.cos(2 * Math.PI * u2);
      if (i + 1 < config.sampleCount) {
        rawNoise[i + 1] = mag * Math.sin(2 * Math.PI * u2);
      }
    }

    let noiseSeq: Float64Array;
    let effectiveBwHz = config.nyquistHz;
    if (bandwidthLimited && signalPower > 1e-12) {
      const maxCutoff = config.sampleRateHz * 0.45;
      const clampedBw = Math.min(Math.max(10, noiseBw), maxCutoff);
      if (noiseBw > maxCutoff) {
        warnings.push(
          `Requested noise bandwidth (${noiseBw} Hz) exceeds 90% of Nyquist (${config.nyquistHz} Hz); clamped to ${clampedBw.toFixed(0)} Hz.`
        );
      }
      effectiveBwHz = clampedBw;
      const filtered = applyCausalLowpassFilter(
        rawNoise,
        config.sampleRateHz,
        clampedBw,
        4,
        'butterworth'
      );
      let filtSumSq = 0;
      for (let i = 0; i < config.sampleCount; i++) filtSumSq += filtered[i] * filtered[i];
      const filtVar = filtSumSq / config.sampleCount;
      const scale = filtVar > 1e-15 ? Math.sqrt(targetNoisePower / filtVar) : 0;
      noiseSeq = new Float64Array(config.sampleCount);
      for (let i = 0; i < config.sampleCount; i++) {
        noiseSeq[i] = filtered[i] * scale;
      }
      warnings.push(
        `Band-limited mode active: 4th-order Butterworth LPF at ${clampedBw.toFixed(0)} Hz (effective PSD ≈ ${(targetNoisePower / clampedBw).toExponential(2)} V²/Hz; not an ideal brick-wall filter).`
      );
    } else {
      const stdDev = Math.sqrt(targetNoisePower);
      noiseSeq = new Float64Array(config.sampleCount);
      for (let i = 0; i < config.sampleCount; i++) {
        noiseSeq[i] = rawNoise[i] * stdDev;
      }
      if (noiseBw < config.nyquistHz * 0.9) {
        warnings.push(
          `Full-band Gaussian noise variance was scaled for SNR = ${targetSnrDb} dB (reference BW parameter ${noiseBw} Hz < Nyquist ${config.nyquistHz} Hz). Enable Bandwidth-Limited Noise to filter the noise sequence.`
        );
      }
    }

    const out = new Float64Array(config.sampleCount);
    let actualNoiseSumSq = 0;
    for (let i = 0; i < config.sampleCount; i++) {
      out[i] = input.samples[i] + noiseSeq[i];
      actualNoiseSumSq += noiseSeq[i] * noiseSeq[i];
    }

    const injectedNoisePower = actualNoiseSumSq / config.sampleCount;
    const snrDbActual =
      signalPower > 1e-12 && injectedNoisePower > 1e-15
        ? 10 * Math.log10(signalPower / injectedNoisePower)
        : undefined;

    return {
      primaryTerminalId: 'out',
      modelNote: `${bandwidthLimited ? `Band-limited AWGN (Butterworth-4 LPF @ ${effectiveBwHz.toFixed(0)} Hz` : 'Zero-mean AWGN (full-band Box-Muller'}, seed ${seed}): target ${targetSnrDb} dB, measured ${snrDbActual !== undefined ? `${snrDbActual.toFixed(2)} dB` : 'N/A'}.`,
      terminals: {
        out: createNumericalSignal({
          id: makeId(component.id, 'out'),
          samples: out,
          sampleRateHz: config.sampleRateHz,
          domain: input.domain,
          sourceComponentId: component.id,
          sourceTerminalId: 'out',
          label: `${component.displayName} (Rx Out)`,
          nominalCarrierHz: input.metadata.nominalCarrierHz,
          snrDbActual,
          injectedNoisePower,
        }),
      },
    };
  },

  'attenuator-channel': ({ component, params, inputs, config }) => {
    const input = inputs['in'];
    if (!input) {
      throw new Error(`${component.displayName} requires a connected "In" input.`);
    }

    const attenuationDb = Number(params.attenuationDb);
    const delayMs = Number(params.delayMs);
    // Power loss in dB maps to voltage amplitude ratio 10^(-dB/20)
    const voltageScale = Math.pow(10, -attenuationDb / 20);
    const delaySamples = Math.max(0, Math.round(delayMs * 1e-3 * config.sampleRateHz));

    const out = new Float64Array(config.sampleCount);
    for (let i = delaySamples; i < config.sampleCount; i++) {
      out[i] = input.samples[i - delaySamples] * voltageScale;
    }

    return {
      primaryTerminalId: 'out',
      modelNote: `Path loss −${attenuationDb} dB (voltage ×${voltageScale.toFixed(4)}, power ×${Math.pow(10, -attenuationDb / 10).toFixed(4)}) with ${delayMs.toFixed(1)} ms (${delaySamples}-sample) causal delay.`,
      terminals: {
        out: createNumericalSignal({
          id: makeId(component.id, 'out'),
          samples: out,
          sampleRateHz: config.sampleRateHz,
          domain: input.domain,
          sourceComponentId: component.id,
          sourceTerminalId: 'out',
          label: `${component.displayName} (Out)`,
          nominalCarrierHz: input.metadata.nominalCarrierHz,
          appliedLinearGain: voltageScale,
          appliedDelayMs: delayMs,
        }),
      },
    };
  },

  oscilloscope: ({ component, params, inputs, config }) => {
    const ch1 = inputs['ch1'];
    if (!ch1) {
      throw new Error(`${component.displayName} requires a signal connected to "CH1".`);
    }
    const ch2 = inputs['ch2'];
    const timebaseMsPerDiv = Number(params.timebaseMsPerDiv);
    const verticalVPerDiv = Number(params.verticalVPerDiv);
    const triggerModeRaw = String(params.triggerMode || 'rising');
    const triggerMode: TriggerMode =
      triggerModeRaw === 'falling' || triggerModeRaw === 'auto' ? triggerModeRaw : 'rising';

    const triggerSampleIndex = findTriggerIndex(ch1.samples, triggerMode);
    // 10 horizontal graticule divisions
    const windowSampleCount = Math.min(
      config.sampleCount,
      Math.max(64, Math.round((timebaseMsPerDiv * 10 * 1e-3) * config.sampleRateHz))
    );

    const ch1Spec = computeSingleSidedSpectrum(ch1.samples, config.sampleRateHz, 'hann');
    const ch1Measurements = buildSignalMeasurements(ch1, ch1Spec);
    const ch2Measurements = ch2
      ? buildSignalMeasurements(
          ch2,
          computeSingleSidedSpectrum(ch2.samples, config.sampleRateHz, 'hann')
        )
      : undefined;

    // Pure observer: exposes input signals without mutating them
    return {
      primaryTerminalId: 'ch1',
      modelNote: `Dual-channel passive probe (${timebaseMsPerDiv} ms/div, ${verticalVPerDiv} V/div, trigger: ${triggerMode}).`,
      terminals: {},
      spectrumOverride: ch1Spec,
      scopeCapture: {
        timebaseMsPerDiv,
        verticalVPerDiv,
        triggerMode,
        triggerSampleIndex,
        windowSampleCount,
        ch1,
        ch2,
        ch1Measurements,
        ch2Measurements,
      },
    };
  },

  'spectrum-analyzer': ({ component, params, inputs, config }) => {
    const input = inputs['in'];
    if (!input) {
      throw new Error(`${component.displayName} requires a signal connected to "RF In".`);
    }

    const spanHz = Number(params.spanHz);
    const winRaw = String(params.windowFunction || 'hann');
    const windowFn: SignalWindowFunction =
      winRaw === 'hamming' || winRaw === 'rectangular' ? winRaw : 'hann';
    const scale: SpectrumDisplayScale =
      String(params.displayScale) === 'linear' ? 'linear' : 'db';

    const spectrum = computeSingleSidedSpectrum(input.samples, config.sampleRateHz, windowFn);

    // Pure observer: exposes spectrum without mutating input samples
    return {
      primaryTerminalId: 'in',
      modelNote: `Passive FFT analyzer (${windowFn} window, RBW ≈ ${spectrum.rbwHz.toFixed(1)} Hz, Δf = ${spectrum.dfHz.toFixed(2)} Hz).`,
      terminals: {},
      spectrumOverride: spectrum,
      analyzerSpanHz: Math.min(spanHz, config.nyquistHz),
      analyzerScale: scale,
      analyzerWindow: windowFn,
    };
  },
};

// ── Main Engine Runner ───────────────────────────────────────────────

/**
 * Executes a complete circuit simulation along the validated topological
 * execution order. Never mutates inputs; returns structured outputs and
 * honest diagnostics identifying any affected component and stage.
 */
export function runCircuitSimulation(
  components: readonly VirtualComponentInstance[],
  connections: readonly VirtualConnection[],
  configOverride?: Partial<Pick<VirtualLabSimulationConfig, 'sampleRateHz' | 'sampleCount'>>
): VirtualLabSimulationResult {
  const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const topologySignature = computeTopologySignature(components, connections);
  const config = selectSimulationConfig(components, configOverride);
  const diagnostics: SimulationDiagnostic[] = [];

  if (components.length === 0) {
    return {
      status: 'error',
      topologySignature,
      config,
      executionOrder: [],
      nodeOutputs: {},
      nodeOrder: [],
      diagnostics: [
        {
          severity: 'warning',
          stage: 'topology',
          message: 'No components are placed on the workbench.',
        },
      ],
      executedAt: Date.now(),
      elapsedMs: 0,
    };
  }

  // 1. Validate topology
  const analysis = analyzeCircuitGraph(components, connections);
  if (analysis.cycles.length > 0) {
    for (const cycle of analysis.cycles) {
      diagnostics.push({
        severity: 'error',
        stage: 'topology',
        message: cycle.reason,
        componentId: cycle.componentIds[0],
      });
    }
    return {
      status: 'error',
      topologySignature,
      config,
      executionOrder: [],
      nodeOutputs: {},
      nodeOrder: [],
      diagnostics,
      executedAt: Date.now(),
      elapsedMs:
        (typeof performance !== 'undefined' ? performance.now() : Date.now()) - startTime,
    };
  }

  // 2. Validate component parameters
  const componentMap = new Map(components.map((c) => [c.id, c]));
  let hasParamError = false;
  for (const comp of components) {
    const def = getComponentDefinition(comp.definitionType);
    if (!def) {
      hasParamError = true;
      diagnostics.push({
        severity: 'error',
        stage: 'parameters',
        componentId: comp.id,
        componentName: comp.displayName,
        message: `Unknown component definition "${comp.definitionType}".`,
      });
      continue;
    }
    const errors = validateComponentParams(def, comp.params);
    for (const [paramId, errMsg] of Object.entries(errors)) {
      hasParamError = true;
      diagnostics.push({
        severity: 'error',
        stage: `parameter:${paramId}`,
        componentId: comp.id,
        componentName: comp.displayName,
        message: `${comp.displayName}: ${errMsg}`,
      });
    }
  }
  if (hasParamError) {
    return {
      status: 'error',
      topologySignature,
      config,
      executionOrder: analysis.executionOrder,
      nodeOutputs: {},
      nodeOrder: [],
      diagnostics,
      executedAt: Date.now(),
      elapsedMs:
        (typeof performance !== 'undefined' ? performance.now() : Date.now()) - startTime,
    };
  }

  // Report missing required inputs cleanly without blocking independent valid subcircuits
  for (const missing of analysis.incompleteRequiredInputs) {
    diagnostics.push({
      severity: 'warning',
      stage: 'topology',
      componentId: missing.componentId,
      componentName: missing.componentName,
      message: `${missing.componentName} has an unconnected required input "${missing.terminalName}". It will be skipped until wired.`,
    });
  }

  // 3. Execute components in topological order
  const producedSignals = new Map<string, NumericalSignal>();
  const nodeOutputs: Record<string, ComponentNodeOutput> = {};
  const nodeOrder: string[] = [];

  for (const compId of analysis.executionOrder) {
    const comp = componentMap.get(compId);
    if (!comp) continue;
    const def = getComponentDefinition(comp.definitionType);
    if (!def) continue;

    // Resolve incoming signals from connected edges
    const inputs: Record<string, NumericalSignal> = {};
    let missingRequired = false;
    for (const term of def.terminals) {
      if (term.direction !== 'input') continue;
      const conn = connections.find(
        (c) => c.targetComponentId === comp.id && c.targetTerminalId === term.id
      );
      if (conn) {
        const sig = producedSignals.get(
          makeId(conn.sourceComponentId, conn.sourceTerminalId)
        );
        if (sig) {
          inputs[term.id] = sig;
        }
      }
      if (term.required && !inputs[term.id]) {
        missingRequired = true;
      }
    }

    if (missingRequired) {
      continue;
    }

    const processor = PROCESSORS[comp.definitionType];
    if (!processor) {
      diagnostics.push({
        severity: 'error',
        stage: 'execution',
        componentId: comp.id,
        componentName: comp.displayName,
        message: `No numerical model implemented for "${comp.definitionType}".`,
      });
      continue;
    }

    const warnings: string[] = [];
    try {
      const result = processor({
        component: comp,
        params: comp.params,
        inputs,
        config,
        warnings,
      });

      for (const [termId, sig] of Object.entries(result.terminals)) {
        producedSignals.set(makeId(comp.id, termId), sig);
      }

      const firstInputKey = Object.keys(inputs)[0];
      const primaryInputSignal = firstInputKey ? inputs[firstInputKey] : null;
      const primarySignal =
        (result.primaryTerminalId && result.terminals[result.primaryTerminalId]) ||
        Object.values(result.terminals)[0] ||
        primaryInputSignal;

      if (!primarySignal) continue;

      const spectrum =
        result.spectrumOverride ??
        computeSingleSidedSpectrum(primarySignal.samples, config.sampleRateHz, 'hann');
      const measurements = buildSignalMeasurements(primarySignal, spectrum);

      nodeOutputs[comp.id] = {
        componentId: comp.id,
        componentName: comp.displayName,
        definitionType: comp.definitionType,
        terminals: result.terminals,
        inputSignals: inputs,
        primarySignal,
        primaryInputSignal,
        spectrum,
        measurements,
        scopeCapture: result.scopeCapture,
        analyzerSpanHz: result.analyzerSpanHz,
        analyzerScale: result.analyzerScale,
        analyzerWindow: result.analyzerWindow,
        warnings,
        modelNote: result.modelNote,
      };
      nodeOrder.push(comp.id);

      for (const w of warnings) {
        diagnostics.push({
          severity: 'warning',
          stage: comp.definitionType,
          componentId: comp.id,
          componentName: comp.displayName,
          message: `${comp.displayName}: ${w}`,
        });
      }
    } catch (err) {
      diagnostics.push({
        severity: 'error',
        stage: comp.definitionType,
        componentId: comp.id,
        componentName: comp.displayName,
        message:
          err instanceof Error
            ? err.message
            : `Execution failed for ${comp.displayName}.`,
      });
    }
  }

  const elapsedMs =
    (typeof performance !== 'undefined' ? performance.now() : Date.now()) - startTime;

  const hasExecError = diagnostics.some((d) => d.severity === 'error');
  const status = nodeOrder.length > 0 && !hasExecError ? 'ok' : 'error';

  diagnostics.unshift({
    severity: status === 'ok' ? 'info' : 'error',
    stage: 'solver',
    message:
      status === 'ok'
        ? `Executed ${nodeOrder.length} block${nodeOrder.length === 1 ? '' : 's'} at fs = ${config.sampleRateHz} Hz (N = ${config.sampleCount}, Δf = ${config.dfHz.toFixed(2)} Hz) in ${elapsedMs.toFixed(1)} ms.`
        : 'Simulation did not produce valid outputs. Review the errors above.',
  });

  return {
    status,
    topologySignature,
    config,
    executionOrder: analysis.executionOrder,
    nodeOutputs,
    nodeOrder,
    diagnostics,
    executedAt: Date.now(),
    elapsedMs,
  };
}
