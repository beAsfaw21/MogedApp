import { applyIdealLowPassFilter, computeSingleSidedMagnitude, fftInPlace } from './fourier';
import { computeAnalyticAndComplexEnvelope } from './hilbert';
import { besselJ } from './modulation';

export type SchemeId = 'am' | 'dsb-sc' | 'ssb' | 'nbfm' | 'wbfm' | 'pm';

export type AmImplId = 'switch-modulator' | 'square-law';
export type DsbImplId = 'balanced-modulator' | 'product-modulator';
export type SsbImplId = 'filter-method' | 'phasing-method';
export type NbfmImplId = 'armstrong-indirect' | 'direct-vco';
export type WbfmImplId = 'armstrong-multiplier' | 'direct-vco-wideband';
export type PmImplId = 'direct-phase-mod' | 'differentiator-fm';

export type SchemeImplId =
  | AmImplId
  | DsbImplId
  | SsbImplId
  | NbfmImplId
  | WbfmImplId
  | PmImplId;

export type AmDemodId = 'envelope-detector' | 'coherent-detector';
export type DsbDemodId = 'coherent-detector';
export type SsbDemodId = 'coherent-product';
export type NbfmDemodId = 'slope-detector' | 'quadrature-discriminator';
export type WbfmDemodId = 'limiter-discriminator' | 'pll-fm-demod';
export type PmDemodId = 'phase-discriminator' | 'fm-integrator-demod';

export type SchemeDemodId =
  | AmDemodId
  | DsbDemodId
  | SsbDemodId
  | NbfmDemodId
  | WbfmDemodId
  | PmDemodId;

export type LabMessageWaveform = 'sine' | 'two-tone' | 'triangle' | 'square';
export type SsbSideband = 'usb' | 'lsb';
export type ProbeNodeId =
  | 'message'
  | 'pre-mod'
  | 'modulated'
  | 'demod-raw'
  | 'recovered';

export interface ModulationSchemeLabConfig {
  scheme: SchemeId;
  implementation: SchemeImplId;
  demodulator: SchemeDemodId;

  // Message signal
  messageWaveform: LabMessageWaveform;
  messageAmpV: number;
  messageFreqHz: number;

  // Carrier
  carrierAmpV: number;
  carrierFreqHz: number;
  carrierPhaseDeg: number;

  // AM parameters (mu = ka * Am / Ac) & Square-Law coefficients
  amModIndex: number;
  envelopeRcMs: number;
  squareLawA1?: number;
  squareLawA2?: number;

  // DSB / SSB / Coherent LO & Filter
  loFreqHz: number;
  loPhaseDeg: number;
  lpfCutoffHz: number;
  lpfOrder: 1 | 2 | 4;

  // Channel & Receiver Impairments (Chapter 2 AM + general link controls)
  channelAttenuationDb?: number;
  phaseErrorEnabled?: boolean;
  phaseErrorDeg?: number;
  freqErrorEnabled?: boolean;
  freqErrorHz?: number;
  awgnEnabled?: boolean;
  channelSnrDb?: number;
  receiverAgcEnabled?: boolean;

  // SSB specific
  ssbSideband: SsbSideband;
  ssbFilterBwHz: number;
  ssbFilterSharpness: number; // transition skirt width in Hz

  // FM / PM specific
  fmDeviationHz: number; // delta f
  wbfmMultiplierN: 4 | 8 | 12 | 16;
  pllLoopBwHz: number;
  pmSensitivityRadPerV: number; // kp (rad/V)
}

export interface ProbeSignalData {
  id: ProbeNodeId;
  label: string;
  shortLabel: string;
  description: string;
  unit: string;
  samples: number[];
  spectrumFreqsHz: number[];
  spectrumMagLinear: number[];
  spectrumMagDb: number[];
}

export interface BlockDiagramNode {
  id: string;
  title: string;
  subtitle: string;
  formula?: string;
  probeId?: ProbeNodeId;
  role: 'source' | 'process' | 'channel' | 'demod' | 'output';
}

export interface SchemeMetrics {
  bandwidthHz: number;
  bandwidthStartHz: number;
  bandwidthEndHz: number;
  txPowerW: number;
  rxPowerW: number;
  preDetectionSnrDb: number;
  outputSnrDb: number;
  recoveredAmplitudeV: number;
  carrierPowerW: number;
  sidebandPowerW: number;
  powerEfficiencyPct: number;
  carrierSuppressionDb: number;
  unwantedSidebandSuppressionDb: number;
  modulationIndexOrBeta: number;
  peakPhaseDevRad: number;
  peakFreqDevHz: number;
  recoveryCorrelation: number;
  recoveryNrmsePct: number;
  recoveryGainRatio: number;
  amRegime?: 'under' | 'critical' | 'over';
  envelopeRcStatus?: 'optimal' | 'ripple' | 'diagonal-clipping';
  besselOrders?: Array<{ n: number; jn: number; freqUpperHz: number; freqLowerHz: number }>;
}

export interface ModulationSchemeLabResult {
  sampleRateHz: number;
  fftSize: number;
  timeSec: number[];
  timeMs: number[];
  message: number[];
  recovered: number[];
  modulated: number[];
  received: number[];
  preModAux: number[];
  demodRaw: number[];
  envelopeTrace: number[];
  probes: Record<ProbeNodeId, ProbeSignalData>;
  blockDiagramNodes: BlockDiagramNode[];
  metrics: SchemeMetrics;
  activeEquationLatex: string;
  activeEquationLabel: string;
  diagnosticTitle: string;
  diagnosticDetail: string;
  diagnosticTone: 'nominal' | 'warning' | 'info';
}

export interface SchemeMetadata {
  id: SchemeId;
  name: string;
  shortName: string;
  summary: string;
  implementations: Array<{ id: SchemeImplId; label: string; summary: string }>;
  demodulators: Array<{ id: SchemeDemodId; label: string; summary: string }>;
}

export const SCHEME_CATALOG: Record<SchemeId, SchemeMetadata> = {
  am: {
    id: 'am',
    name: 'Conventional AM (DSB-LC)',
    shortName: 'Conventional AM',
    summary:
      'Transmits a full carrier alongside symmetric double sidebands so a simple diode-RC envelope detector can track amplitude when μ ≤ 1.',
    implementations: [
      {
        id: 'switch-modulator',
        label: 'Switch Modulator (Carrier-Gated Diode Switch + BPF)',
        summary:
          'Gates v_in(t) = Ac cos(ωct) + (π/4)μAc mₙ(t) with a carrier-frequency switching pulse train gp(t) ∈ {0,1}, then bandpass-filters around fc.',
      },
      {
        id: 'square-law',
        label: 'Square-Law Modulator (Nonlinear a₁x + a₂x² + BPF)',
        summary:
          'Feeds x(t) = Ac cos(ωct) + m_d(t) into y(t) = a₁x(t) + a₂x²(t) so the cross-product 2a₂Ac m_d(t)cos(ωct) forms both sidebands before bandpass filtering.',
      },
    ],
    demodulators: [
      {
        id: 'envelope-detector',
        label: 'Envelope Detector (Diode + RC)',
        summary: 'Half-wave rectifier and RC peak follower; simple but distorts when μ > 1 or RC is poorly tuned.',
      },
      {
        id: 'coherent-detector',
        label: 'Coherent (Synchronous) Detector',
        summary: 'Product LO mixer + LPF + DC block; recovers AM linearly even for μ > 1 when phase-locked.',
      },
    ],
  },
  'dsb-sc': {
    id: 'dsb-sc',
    name: 'Double-Sideband Suppressed Carrier (DSB-SC)',
    shortName: 'DSB-SC',
    summary:
      'Eliminates the wasteful carrier spike (100% power efficiency in sidebands), introducing 180° phase reversals that require synchronous detection.',
    implementations: [
      {
        id: 'balanced-modulator',
        label: 'Balanced Modulator',
        summary: 'Subtracts two opposing AM paths [1 + mn(t)] and [1 − mn(t)] to cancel the carrier term.',
      },
      {
        id: 'product-modulator',
        label: 'Product Modulator',
        summary: 'Directly multiplies normalized message m(t) by cos(ωc t + φc).',
      },
    ],
    demodulators: [
      {
        id: 'coherent-detector',
        label: 'Coherent (Synchronous) Detector',
        summary: 'Multiplies r(t) by synchronized 2 cos(ωLO t + φLO) followed by low-pass filtering.',
      },
    ],
  },
  ssb: {
    id: 'ssb',
    name: 'Single-Sideband Modulation (SSB)',
    shortName: 'SSB',
    summary:
      'Suppresses both the carrier and one sideband, halving RF bandwidth (B = fm) while preserving 100% modulation power efficiency.',
    implementations: [
      {
        id: 'filter-method',
        label: 'Filter Method (DSB-SC + Bandpass Filter)',
        summary: 'Generates DSB-SC and isolates USB or LSB via a sharp sideband-selecting bandpass filter.',
      },
      {
        id: 'phasing-method',
        label: 'Phasing Method (Hilbert 90° Cancellation)',
        summary: 'Combines I and Q Hilbert branches m(t)cos(ωc t) ∓ m̂(t)sin(ωc t) to cancel the unwanted sideband.',
      },
    ],
    demodulators: [
      {
        id: 'coherent-product',
        label: 'Coherent / Product Detector',
        summary: 'Shifts the single sideband back to baseband using 2 cos(ωLO t + φLO) and a low-pass filter.',
      },
    ],
  },
  nbfm: {
    id: 'nbfm',
    name: 'Narrowband FM (NBFM)',
    shortName: 'Narrowband FM',
    summary:
      'Small modulation index (β ≪ 1, typically β ≤ 0.3) concentrates spectral energy near fc ± fm with bandwidth ≈ 2fm.',
    implementations: [
      {
        id: 'armstrong-indirect',
        label: 'Indirect (Armstrong) NBFM Modulator',
        summary: 'Integrates m(t), modulates a quadrature carrier −Ac φ(t) sin(ωc t), and adds the unmodulated carrier.',
      },
      {
        id: 'direct-vco',
        label: 'Direct VCO Modulator',
        summary: 'Drives instantaneous frequency ωi(t) = ωc + 2π kf m(t) directly for constant-envelope NBFM.',
      },
    ],
    demodulators: [
      {
        id: 'slope-detector',
        label: 'Slope Detector (Differentiator + Envelope)',
        summary: 'Converts frequency variations into amplitude variations via differentiation, then applies an envelope detector.',
      },
      {
        id: 'quadrature-discriminator',
        label: 'Quadrature Frequency Discriminator',
        summary: 'Extracts instantaneous frequency deviation (1/2π) dθ/dt from the analytic complex envelope.',
      },
    ],
  },
  wbfm: {
    id: 'wbfm',
    name: 'Wideband FM (WBFM)',
    shortName: 'Wideband FM',
    summary:
      'Large modulation index (β > 1) spreads carrier energy across many Bessel sidebands J_n(β) inside Carson bandwidth 2(β + 1)fm for high noise immunity.',
    implementations: [
      {
        id: 'armstrong-multiplier',
        label: 'Indirect Armstrong + Frequency Multiplier (×N)',
        summary: 'Generates NBFM at index β₀ = β/N and passes through a ×N frequency multiplier chain.',
      },
      {
        id: 'direct-vco-wideband',
        label: 'Direct Wideband VCO Modulator',
        summary: 'Directly modulates carrier phase φ(t) = 2π kf ∫ m(τ) dτ with wide frequency deviation Δf.',
      },
    ],
    demodulators: [
      {
        id: 'limiter-discriminator',
        label: 'Hard Limiter + FM Discriminator',
        summary: 'Clips envelope variations, differentiates frequency-modulated phase, and recovers envelope.',
      },
      {
        id: 'pll-fm-demod',
        label: 'Phase-Locked Loop (PLL) Demodulator',
        summary: 'Closed-loop VCO + phase detector + loop filter tracks instantaneous phase so loop control voltage recovers m(t).',
      },
    ],
  },
  pm: {
    id: 'pm',
    name: 'Phase Modulation (PM)',
    shortName: 'Phase Modulation',
    summary:
      'Varies instantaneous carrier phase directly in proportion to message amplitude: θ(t) = ωc t + φc + kp m(t).',
    implementations: [
      {
        id: 'direct-phase-mod',
        label: 'Direct Phase Modulator',
        summary: 'Directly offsets carrier phase by kp m(t) with constant envelope Ac.',
      },
      {
        id: 'differentiator-fm',
        label: 'Differentiator + FM Modulator',
        summary: 'Differentiates m(t) before feeding an FM modulator, demonstrating exact PM/FM duality.',
      },
    ],
    demodulators: [
      {
        id: 'phase-discriminator',
        label: 'Coherent Phase Discriminator',
        summary: 'Unwraps baseband complex envelope phase relative to synchronized LO reference.',
      },
      {
        id: 'fm-integrator-demod',
        label: 'FM Discriminator + Integrator',
        summary: 'Extracts instantaneous frequency deviation dθ/dt and integrates back to phase θ(t).',
      },
    ],
  },
};

export const SCHEME_ORDER: SchemeId[] = ['am', 'dsb-sc', 'ssb', 'nbfm', 'wbfm', 'pm'];

export function createDefaultSchemeLabConfig(scheme: SchemeId = 'am'): ModulationSchemeLabConfig {
  const base: ModulationSchemeLabConfig = {
    scheme,
    implementation: SCHEME_CATALOG[scheme].implementations[0].id,
    demodulator: SCHEME_CATALOG[scheme].demodulators[0].id,
    messageWaveform: 'sine',
    messageAmpV: 1.0,
    messageFreqHz: 40,
    carrierAmpV: 2.0,
    carrierFreqHz: 1000,
    carrierPhaseDeg: 0,
    amModIndex: 0.65,
    envelopeRcMs: 4.5,
    squareLawA1: 1.0,
    squareLawA2: 0.5,
    loFreqHz: 1000,
    loPhaseDeg: 0,
    lpfCutoffHz: 180,
    lpfOrder: 4,
    channelAttenuationDb: 0,
    phaseErrorEnabled: false,
    phaseErrorDeg: 0,
    freqErrorEnabled: false,
    freqErrorHz: 0,
    awgnEnabled: false,
    channelSnrDb: 20,
    receiverAgcEnabled: true,
    ssbSideband: 'usb',
    ssbFilterBwHz: 140,
    ssbFilterSharpness: 16,
    fmDeviationHz: 12, // NBFM default beta = 12/40 = 0.3
    wbfmMultiplierN: 8,
    pllLoopBwHz: 320,
    pmSensitivityRadPerV: 1.8,
  };

  if (scheme === 'wbfm') {
    base.fmDeviationHz = 160; // beta = 160/40 = 4.0
    base.carrierFreqHz = 1200;
    base.loFreqHz = 1200;
  } else if (scheme === 'nbfm') {
    base.fmDeviationHz = 12; // beta = 0.3
    base.demodulator = 'quadrature-discriminator';
  } else if (scheme === 'ssb') {
    base.lpfCutoffHz = 160;
  }

  return base;
}

export function switchSchemeConfig(
  prev: ModulationSchemeLabConfig,
  nextScheme: SchemeId
): ModulationSchemeLabConfig {
  const defaults = createDefaultSchemeLabConfig(nextScheme);
  return {
    ...prev,
    scheme: nextScheme,
    implementation: SCHEME_CATALOG[nextScheme].implementations[0].id,
    demodulator: SCHEME_CATALOG[nextScheme].demodulators[0].id,
    fmDeviationHz:
      nextScheme === 'nbfm'
        ? Math.min(20, Math.max(4, Math.round(0.3 * prev.messageFreqHz)))
        : nextScheme === 'wbfm'
          ? Math.max(80, Math.round(4.0 * prev.messageFreqHz))
          : prev.fmDeviationHz,
    loFreqHz: prev.carrierFreqHz,
    lpfCutoffHz: defaults.lpfCutoffHz,
  };
}

function generateWaveformSample(
  waveform: LabMessageWaveform,
  t: number,
  freqHz: number,
  ampV: number
): number {
  const w = 2 * Math.PI * freqHz;
  switch (waveform) {
    case 'sine':
      return ampV * Math.cos(w * t);
    case 'two-tone':
      return ampV * (0.62 * Math.cos(w * t) + 0.38 * Math.cos(2 * w * t));
    case 'triangle': {
      const phase = ((freqHz * t) % 1 + 1) % 1;
      const tri = 1 - 4 * Math.abs(Math.round(phase - 0.25) - (phase - 0.25));
      return ampV * tri;
    }
    case 'square': {
      // Smooth band-limited square wave (first 7 odd harmonics) normalized to peak ~ ampV
      let sum = 0;
      for (let k = 1; k <= 13; k += 2) {
        sum += (1 / k) * Math.sin(k * w * t);
      }
      return ampV * (sum / 0.92);
    }
  }
}

/**
 * Applies an N-th order Butterworth low-pass filter in the frequency domain
 * (zero-phase or causal-magnitude roll-off) so filter order 1/2/4 and cutoff f_c
 * accurately govern harmonic suppression and passband droop.
 */
function applyButterworthLowPass(
  signal: readonly number[],
  sampleRateHz: number,
  cutoffHz: number,
  order: 1 | 2 | 4
): number[] {
  const n = signal.length;
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  for (let i = 0; i < n; i++) re[i] = signal[i];
  fftInPlace(re, im, false);

  const df = sampleRateHz / n;
  const fc = Math.max(4, cutoffHz);
  const twoN = 2 * order;

  for (let k = 0; k < n; k++) {
    const f = k <= n / 2 ? k * df : (n - k) * df;
    const mag = 1 / Math.sqrt(1 + Math.pow(f / fc, twoN));
    re[k] *= mag;
    im[k] *= mag;
  }

  fftInPlace(re, im, true);
  return Array.from(re);
}

/**
 * Applies a bandpass sideband filter for the SSB Filter Method.
 * Passes [fc, fc + bw] for USB or [fc - bw, fc] for LSB with configurable transition skirt.
 */
function applySsbBandpassFilter(
  dsbSignal: readonly number[],
  sampleRateHz: number,
  carrierFreqHz: number,
  sideband: SsbSideband,
  filterBwHz: number,
  skirtHz: number
): number[] {
  const n = dsbSignal.length;
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  for (let i = 0; i < n; i++) re[i] = dsbSignal[i];
  fftInPlace(re, im, false);

  const df = sampleRateHz / n;
  const halfSkirt = Math.max(2, skirtHz / 2);

  for (let k = 0; k < n; k++) {
    const absFreq = k <= n / 2 ? k * df : (n - k) * df;
    let h = 0;
    if (sideband === 'usb') {
      const fLow = carrierFreqHz;
      const fHigh = carrierFreqHz + filterBwHz;
      const lowRamp =
        absFreq <= fLow - halfSkirt
          ? 0
          : absFreq >= fLow + halfSkirt
            ? 1
            : 0.5 * (1 + Math.sin((Math.PI * (absFreq - fLow)) / (2 * halfSkirt)));
      const highRamp =
        absFreq >= fHigh + halfSkirt
          ? 0
          : absFreq <= fHigh - halfSkirt
            ? 1
            : 0.5 * (1 - Math.sin((Math.PI * (absFreq - fHigh)) / (2 * halfSkirt)));
      h = lowRamp * highRamp;
    } else {
      const fLow = Math.max(0, carrierFreqHz - filterBwHz);
      const fHigh = carrierFreqHz;
      const lowRamp =
        absFreq <= fLow - halfSkirt
          ? 0
          : absFreq >= fLow + halfSkirt
            ? 1
            : 0.5 * (1 + Math.sin((Math.PI * (absFreq - fLow)) / (2 * halfSkirt)));
      const highRamp =
        absFreq >= fHigh + halfSkirt
          ? 0
          : absFreq <= fHigh - halfSkirt
            ? 1
            : 0.5 * (1 - Math.sin((Math.PI * (absFreq - fHigh)) / (2 * halfSkirt)));
      h = lowRamp * highRamp;
    }
    // Scale passband by 2 so demodulated amplitude matches coherent SSB convention
    const gain = 2 * h;
    re[k] *= gain;
    im[k] *= gain;
  }

  fftInPlace(re, im, true);
  return Array.from(re);
}

/**
 * Zero-phase RF bandpass filter centered at fc with raised-cosine transition skirts.
 * Isolates the conventional AM band [fc - halfBw, fc + halfBw] while rejecting
 * DC, baseband, 2fm, 2fc, and odd switching harmonics (3fc, 5fc, ...).
 */
function applyCarrierBandpassFilter(
  signal: readonly number[],
  sampleRateHz: number,
  carrierFreqHz: number,
  passHalfBwHz: number,
  skirtHz: number,
  passbandGain = 1
): number[] {
  const n = signal.length;
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  for (let i = 0; i < n; i++) re[i] = signal[i];
  fftInPlace(re, im, false);

  const df = sampleRateHz / n;
  const fLow = Math.max(20, carrierFreqHz - passHalfBwHz);
  const fHigh = Math.min(sampleRateHz * 0.48, carrierFreqHz + passHalfBwHz);
  const halfSkirt = Math.max(4, skirtHz / 2);

  for (let k = 0; k < n; k++) {
    const absFreq = k <= n / 2 ? k * df : (n - k) * df;
    const lowRamp =
      absFreq <= fLow - halfSkirt
        ? 0
        : absFreq >= fLow + halfSkirt
          ? 1
          : 0.5 * (1 + Math.sin((Math.PI * (absFreq - fLow)) / (2 * halfSkirt)));
    const highRamp =
      absFreq >= fHigh + halfSkirt
        ? 0
        : absFreq <= fHigh - halfSkirt
          ? 1
          : 0.5 * (1 - Math.sin((Math.PI * (absFreq - fHigh)) / (2 * halfSkirt)));
    const gain = passbandGain * lowRamp * highRamp;
    re[k] *= gain;
    im[k] *= gain;
  }

  fftInPlace(re, im, true);
  return Array.from(re);
}

/**
 * Exact time-domain diode + parallel RC envelope follower.
 */
function runDiodeRcEnvelopeDetector(
  signal: readonly number[],
  sampleRateHz: number,
  rcMs: number
): number[] {
  const n = signal.length;
  const out = new Array<number>(n);
  const dt = 1 / sampleRateHz;
  const tauSec = Math.max(1e-5, rcMs / 1000);
  const decay = Math.exp(-dt / tauSec);

  // Initialize near first local peak over one carrier period so startup transient doesn't skew steady-state metrics
  let vCap = Math.max(0, signal[0] ?? 0);
  const initSamples = Math.min(n, 32);
  for (let i = 0; i < initSamples; i++) {
    if (signal[i] > vCap) vCap = signal[i];
  }

  for (let i = 0; i < n; i++) {
    const vDecay = vCap * decay;
    const vIn = signal[i];
    vCap = vIn > vDecay ? vIn : vDecay;
    out[i] = vCap;
  }
  return out;
}

/**
 * Second-order complex/quadrature PLL FM demodulator tracking instantaneous phase.
 */
function runPllFmDemodulator(
  signal: readonly number[],
  sampleRateHz: number,
  carrierFreqHz: number,
  loopBwHz: number,
  deltaFHz: number,
  messageAmpV: number
): { demodulated: number[]; pllFreqError: number[] } {
  const n = signal.length;
  const dt = 1 / sampleRateHz;
  const analytic = computeAnalyticAndComplexEnvelope(signal, sampleRateHz, carrierFreqHz);

  // Loop filter gains for critically damped 2nd-order PLL (zeta = 0.707)
  const wn = 2 * Math.PI * Math.max(40, Math.min(1800, loopBwHz));
  const zeta = 0.707;
  const kp = 2 * zeta * wn;
  const ki = wn * wn;

  let vcoPhase = Math.atan2(analytic.complexEnvelopeQ[0] ?? 0, analytic.complexEnvelopeI[0] ?? 1);
  let integrator = 0;
  const pllFreqError = new Array<number>(n).fill(0);

  for (let i = 0; i < n; i++) {
    const inI = analytic.complexEnvelopeI[i];
    const inQ = analytic.complexEnvelopeQ[i];
    const mag = Math.max(1e-6, Math.hypot(inI, inQ));
    const normI = inI / mag;
    const normQ = inQ / mag;

    // Phase detector output sin(theta_in - vcoPhase)
    const vcoCos = Math.cos(vcoPhase);
    const vcoSin = Math.sin(vcoPhase);
    const phaseErr = normQ * vcoCos - normI * vcoSin;

    integrator += ki * phaseErr * dt;
    const instOmegaOffset = kp * phaseErr + integrator;
    vcoPhase += instOmegaOffset * dt;

    const instFreqHz = instOmegaOffset / (2 * Math.PI);
    pllFreqError[i] = (instFreqHz / Math.max(1, deltaFHz)) * messageAmpV;
  }

  return { demodulated: pllFreqError, pllFreqError };
}

function buildProbeData(
  id: ProbeNodeId,
  label: string,
  shortLabel: string,
  description: string,
  unit: string,
  samples: number[],
  sampleRateHz: number
): ProbeSignalData {
  // Use Hann window for clean spectral peak estimation across arbitrary frequencies
  const spec = computeSingleSidedMagnitude(samples, sampleRateHz, true);
  return {
    id,
    label,
    shortLabel,
    description,
    unit,
    samples,
    spectrumFreqsHz: spec.freqs,
    spectrumMagLinear: spec.linear,
    spectrumMagDb: spec.db,
  };
}

function computeRecoveryMetrics(
  original: readonly number[],
  recovered: readonly number[]
): { correlation: number; nrmsePct: number; gainRatio: number } {
  // Trim initial 5% edge samples for startup/boundary transient immunity
  const n = original.length;
  const start = Math.floor(n * 0.06);
  const end = Math.floor(n * 0.94);
  const count = Math.max(1, end - start);

  let meanO = 0;
  let meanR = 0;
  for (let i = start; i < end; i++) {
    meanO += original[i];
    meanR += recovered[i];
  }
  meanO /= count;
  meanR /= count;

  let num = 0;
  let varO = 0;
  let varR = 0;
  let sqErr = 0;
  for (let i = start; i < end; i++) {
    const doVal = original[i] - meanO;
    const drVal = recovered[i] - meanR;
    num += doVal * drVal;
    varO += doVal * doVal;
    varR += drVal * drVal;
    const diff = original[i] - recovered[i];
    sqErr += diff * diff;
  }

  const denom = Math.sqrt(varO * varR);
  const correlation = denom > 1e-12 ? num / denom : 0;
  const rmsO = Math.sqrt(varO / count);
  const rmsR = Math.sqrt(varR / count);
  const gainRatio = rmsO > 1e-12 ? rmsR / rmsO : 1;
  const rmse = Math.sqrt(sqErr / count);
  const nrmsePct = rmsO > 1e-12 ? Math.min(200, (rmse / rmsO) * 100) : 0;

  return { correlation, nrmsePct, gainRatio };
}

function generateDeterministicAwgn(
  length: number,
  noisePowerW: number,
  seed: number
): number[] {
  if (noisePowerW <= 0) return new Array<number>(length).fill(0);
  const std = Math.sqrt(noisePowerW);
  const out = new Array<number>(length);
  let state = (seed >>> 0) || 1;
  const nextRand = () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return Math.max(1e-12, (state + 0.5) / 4294967296);
  };
  for (let i = 0; i < length; i += 2) {
    const u1 = nextRand();
    const u2 = nextRand();
    const mag = std * Math.sqrt(-2 * Math.log(u1));
    out[i] = mag * Math.cos(2 * Math.PI * u2);
    if (i + 1 < length) {
      out[i + 1] = mag * Math.sin(2 * Math.PI * u2);
    }
  }
  return out;
}

export function runModulationSchemeLab(
  config: ModulationSchemeLabConfig
): ModulationSchemeLabResult {
  const sampleRateHz = 16384;
  const fftSize = 4096;
  const dt = 1 / sampleRateHz;

  const timeSec = new Array<number>(fftSize);
  const timeMs = new Array<number>(fftSize);
  const message = new Array<number>(fftSize);

  for (let i = 0; i < fftSize; i++) {
    const t = i * dt;
    timeSec[i] = t;
    timeMs[i] = t * 1000;
    message[i] = generateWaveformSample(
      config.messageWaveform,
      t,
      config.messageFreqHz,
      config.messageAmpV
    );
  }

  const ampRef = Math.max(0.05, config.messageAmpV);
  const mNorm = message.map((v) => v / ampRef);
  const phiCRad = (config.carrierPhaseDeg * Math.PI) / 180;
  const effectiveLoFreqHz = config.freqErrorEnabled
    ? config.carrierFreqHz + (config.freqErrorHz ?? 0)
    : config.loFreqHz;
  const effectiveLoPhaseDeg = config.phaseErrorEnabled
    ? config.carrierPhaseDeg + (config.phaseErrorDeg ?? 0)
    : config.loPhaseDeg;
  const phiLoRad = (effectiveLoPhaseDeg * Math.PI) / 180;

  // Compute numerical derivative and integral of mNorm for FM/PM modes
  const mNormInt = new Array<number>(fftSize).fill(0);
  const mNormDeriv = new Array<number>(fftSize).fill(0);
  for (let i = 1; i < fftSize; i++) {
    mNormInt[i] = mNormInt[i - 1] + 0.5 * (mNorm[i] + mNorm[i - 1]) * dt;
    mNormDeriv[i] = (mNorm[i] - mNorm[i - 1]) / dt;
  }
  mNormDeriv[0] = mNormDeriv[1] ?? 0;

  // Pre-modulation / branch signal and Modulated signal s(t)
  let preModAux = new Array<number>(fftSize).fill(0);
  let modulated = new Array<number>(fftSize).fill(0);
  const envelopeTrace = new Array<number>(fftSize).fill(0);

  let preModLabel = 'Modulator Branch';
  let preModShort = 'Branch';
  let preModDesc = 'Intermediate modulation branch signal.';
  let preModUnit = 'V';

  if (config.scheme === 'am') {
    const amImpl: AmImplId =
      config.implementation === 'square-law' ? 'square-law' : 'switch-modulator';
    const msgHarmFactor =
      config.messageWaveform === 'sine'
        ? 1.5
        : config.messageWaveform === 'two-tone'
          ? 2.5
          : 7.5;
    const bpfHalfBwHz = Math.min(
      config.carrierFreqHz * 0.43,
      Math.max(config.messageFreqHz * msgHarmFactor + 28, 120)
    );
    const bpfSkirtHz = Math.max(24, Math.min(72, config.carrierFreqHz * 0.08));

    if (amImpl === 'switch-modulator') {
      preModLabel = 'Switched Waveform v_sw(t) = v_in(t)·gp(t)';
      preModShort = 'v_sw(t)';
      preModDesc =
        'Carrier-frequency switching pulse train gp(t) gates v_in(t) = Ac cos(ωct) + (π/4)μAc mₙ(t), creating baseband, fc ± fm, 2fc, and 3fc harmonics before BPF.';

      // Band-limited periodic switching wave gp(t) = 1/2 + (2/π) Σ (-1)^((k-1)/2)/k cos(k θc)
      // kept safely below Nyquist so odd harmonics don't alias into the fc passband.
      const maxHarmFreq = 0.47 * sampleRateHz - config.carrierFreqHz - config.messageFreqHz * 2;
      const maxOddK = Math.max(1, Math.floor(maxHarmFreq / Math.max(100, config.carrierFreqHz)));

      const switched = new Array<number>(fftSize);
      for (let i = 0; i < fftSize; i++) {
        const t = timeSec[i];
        const thetaC = 2 * Math.PI * config.carrierFreqHz * t + phiCRad;
        let gp = 0.5;
        let sign = 1;
        for (let k = 1; k <= maxOddK; k += 2) {
          gp += (2 / Math.PI) * (sign / k) * Math.cos(k * thetaC);
          sign = -sign;
        }
        const vIn =
          config.carrierAmpV * Math.cos(thetaC) +
          (Math.PI / 4) * config.amModIndex * config.carrierAmpV * mNorm[i];
        switched[i] = vIn * gp;
        envelopeTrace[i] = Math.abs(config.carrierAmpV * (1 + config.amModIndex * mNorm[i]));
      }
      preModAux = switched;
      // Ideal/RF bandpass centered at fc with gain 2 compensates the 1/2 switching duty-cycle factor
      modulated = applyCarrierBandpassFilter(
        switched,
        sampleRateHz,
        config.carrierFreqHz,
        bpfHalfBwHz,
        bpfSkirtHz,
        2
      );
    } else {
      const a1 = Math.max(0.2, config.squareLawA1 ?? 1.0);
      const a2 = Math.max(0.1, config.squareLawA2 ?? 0.5);
      preModLabel = 'Square-Law Output y(t) = a₁x(t) + a₂x²(t)';
      preModShort = 'y(t) Nonlin.';
      preModDesc =
        'Nonlinear device output containing DC, fm, 2fm, 2fc, and the AM cross-product 2a₂Ac m_d(t)cos(ωct) prior to bandpass filtering.';

      const nonlinearOut = new Array<number>(fftSize);
      for (let i = 0; i < fftSize; i++) {
        const t = timeSec[i];
        const thetaC = 2 * Math.PI * config.carrierFreqHz * t + phiCRad;
        const mDrive = ((a1 * config.amModIndex) / (2 * a2)) * mNorm[i];
        const x = config.carrierAmpV * Math.cos(thetaC) + mDrive;
        nonlinearOut[i] = a1 * x + a2 * x * x;
        envelopeTrace[i] = Math.abs(config.carrierAmpV * (1 + config.amModIndex * mNorm[i]));
      }
      preModAux = nonlinearOut;
      // Bandpass filter isolates fc ± fm and normalizes a1 gain so s(t) = Ac[1 + μ mₙ(t)]cos(ωct + φc)
      modulated = applyCarrierBandpassFilter(
        nonlinearOut,
        sampleRateHz,
        config.carrierFreqHz,
        bpfHalfBwHz,
        bpfSkirtHz,
        1 / a1
      );
    }
  } else if (config.scheme === 'dsb-sc') {
    if (config.implementation === 'balanced-modulator') {
      preModLabel = 'Upper Balanced AM Branch s₊(t)';
      preModShort = 'Bal. Branch';
      preModDesc = 'Upper balanced AM branch ½Ac[1 + mn(t)]cos(ωc t + φc) before subtracting s₋(t).';
      for (let i = 0; i < fftSize; i++) {
        const t = timeSec[i];
        const carrier = Math.cos(2 * Math.PI * config.carrierFreqHz * t + phiCRad);
        const sPlus = 0.5 * config.carrierAmpV * (1 + mNorm[i]) * carrier;
        const sMinus = 0.5 * config.carrierAmpV * (1 - mNorm[i]) * carrier;
        preModAux[i] = sPlus;
        modulated[i] = sPlus - sMinus;
        envelopeTrace[i] = config.carrierAmpV * Math.abs(mNorm[i]);
      }
    } else {
      preModLabel = 'Unmodulated Carrier Reference c(t)';
      preModShort = 'Carrier Ref';
      preModDesc = 'Local carrier cos(ωc t + φc) fed to the product multiplier.';
      for (let i = 0; i < fftSize; i++) {
        const t = timeSec[i];
        const carrier = Math.cos(2 * Math.PI * config.carrierFreqHz * t + phiCRad);
        preModAux[i] = config.carrierAmpV * carrier;
        modulated[i] = config.carrierAmpV * mNorm[i] * carrier;
        envelopeTrace[i] = config.carrierAmpV * Math.abs(mNorm[i]);
      }
    }
  } else if (config.scheme === 'ssb') {
    const dsb = new Array<number>(fftSize);
    for (let i = 0; i < fftSize; i++) {
      const t = timeSec[i];
      dsb[i] =
        config.carrierAmpV *
        mNorm[i] *
        Math.cos(2 * Math.PI * config.carrierFreqHz * t + phiCRad);
    }
    if (config.implementation === 'filter-method') {
      preModLabel = 'DSB-SC Pre-Filter Signal';
      preModShort = 'DSB Pre-BPF';
      preModDesc = 'Double-sideband suppressed-carrier signal prior to sideband bandpass filtering.';
      preModAux = dsb;
      modulated = applySsbBandpassFilter(
        dsb,
        sampleRateHz,
        config.carrierFreqHz,
        config.ssbSideband,
        config.ssbFilterBwHz,
        config.ssbFilterSharpness
      );
    } else {
      const hilb = computeAnalyticAndComplexEnvelope(mNorm, sampleRateHz, 0).hilbert;
      preModLabel = 'Hilbert Quadrature Message m̂(t)';
      preModShort = 'Hilbert m̂(t)';
      preModDesc = '90°-phase-shifted message generated by the Hilbert transformer for quadrature cancellation.';
      preModAux = hilb.map((v) => v * config.messageAmpV);
      const sign = config.ssbSideband === 'usb' ? -1 : 1;
      for (let i = 0; i < fftSize; i++) {
        const t = timeSec[i];
        const angle = 2 * Math.PI * config.carrierFreqHz * t + phiCRad;
        modulated[i] =
          config.carrierAmpV * (mNorm[i] * Math.cos(angle) + sign * hilb[i] * Math.sin(angle));
      }
    }
    const envAnalytic = computeAnalyticAndComplexEnvelope(
      modulated,
      sampleRateHz,
      config.carrierFreqHz
    );
    for (let i = 0; i < fftSize; i++) envelopeTrace[i] = envAnalytic.envelope[i];
  } else if (config.scheme === 'nbfm') {
    const phaseDev = mNormInt.map((val) => 2 * Math.PI * config.fmDeviationHz * val);
    preModLabel = 'Integrated Phase Deviation φ(t)';
    preModShort = 'Phase φ(t)';
    preModDesc = 'Time integral 2π kf ∫ m(τ) dτ driving narrowband angle modulation.';
    preModUnit = 'rad';
    preModAux = phaseDev;

    for (let i = 0; i < fftSize; i++) {
      const t = timeSec[i];
      const wcT = 2 * Math.PI * config.carrierFreqHz * t + phiCRad;
      if (config.implementation === 'armstrong-indirect') {
        // Indirect Armstrong linear NBFM: Ac*cos(wc*t) - Ac*phi(t)*sin(wc*t)
        modulated[i] =
          config.carrierAmpV * (Math.cos(wcT) - phaseDev[i] * Math.sin(wcT));
        envelopeTrace[i] = config.carrierAmpV * Math.hypot(1, phaseDev[i]);
      } else {
        modulated[i] = config.carrierAmpV * Math.cos(wcT + phaseDev[i]);
        envelopeTrace[i] = config.carrierAmpV;
      }
    }
  } else if (config.scheme === 'wbfm') {
    const multN = config.wbfmMultiplierN;
    const phaseDev = mNormInt.map((val) => 2 * Math.PI * config.fmDeviationHz * val);
    if (config.implementation === 'armstrong-multiplier') {
      preModLabel = `NBFM Stage (÷${multN}, β₀=${(config.fmDeviationHz / Math.max(1, config.messageFreqHz) / multN).toFixed(2)})`;
      preModShort = `NBFM ÷${multN}`;
      preModDesc = `Low-index NBFM generated at fc/${multN} before the ×${multN} frequency multiplier.`;
      const fcSub = config.carrierFreqHz / multN;
      for (let i = 0; i < fftSize; i++) {
        const t = timeSec[i];
        const subAngle = 2 * Math.PI * fcSub * t + phiCRad / multN;
        const subPhi = phaseDev[i] / multN;
        preModAux[i] = config.carrierAmpV * (Math.cos(subAngle) - subPhi * Math.sin(subAngle));
        modulated[i] =
          config.carrierAmpV *
          Math.cos(2 * Math.PI * config.carrierFreqHz * t + phiCRad + phaseDev[i]);
        envelopeTrace[i] = config.carrierAmpV;
      }
    } else {
      preModLabel = 'Instantaneous Frequency Deviation Δf·mn(t)';
      preModShort = 'Inst. Δf(t)';
      preModDesc = 'Instantaneous frequency shift around carrier fc driven into wideband VCO.';
      preModUnit = 'Hz';
      for (let i = 0; i < fftSize; i++) {
        const t = timeSec[i];
        preModAux[i] = config.fmDeviationHz * mNorm[i];
        modulated[i] =
          config.carrierAmpV *
          Math.cos(2 * Math.PI * config.carrierFreqHz * t + phiCRad + phaseDev[i]);
        envelopeTrace[i] = config.carrierAmpV;
      }
    }
  } else {
    // PM
    const kpAmp = config.pmSensitivityRadPerV * config.messageAmpV;
    if (config.implementation === 'differentiator-fm') {
      preModLabel = 'Differentiated Message kp·dm/dt';
      preModShort = 'dm/dt';
      preModDesc = 'Time derivative of m(t) fed into an FM modulator to realize exact PM.';
      preModUnit = 'rad/s';
      let intDeriv = 0;
      for (let i = 0; i < fftSize; i++) {
        const t = timeSec[i];
        preModAux[i] = kpAmp * mNormDeriv[i];
        if (i > 0) {
          intDeriv += 0.5 * (preModAux[i] + preModAux[i - 1]) * dt;
        }
        // Align integration constant with mNorm[0]
        const phase = kpAmp * mNorm[0] + intDeriv;
        modulated[i] =
          config.carrierAmpV *
          Math.cos(2 * Math.PI * config.carrierFreqHz * t + phiCRad + phase);
        envelopeTrace[i] = config.carrierAmpV;
      }
    } else {
      preModLabel = 'Instantaneous Phase Modulation θm(t)';
      preModShort = 'Phase θm(t)';
      preModDesc = 'Direct phase shift kp·m(t) applied to carrier phase.';
      preModUnit = 'rad';
      for (let i = 0; i < fftSize; i++) {
        const t = timeSec[i];
        const thetaM = kpAmp * mNorm[i];
        preModAux[i] = thetaM;
        modulated[i] =
          config.carrierAmpV *
          Math.cos(2 * Math.PI * config.carrierFreqHz * t + phiCRad + thetaM);
        envelopeTrace[i] = config.carrierAmpV;
      }
    }
  }

  // --- CHANNEL STAGE (ATTENUATION & CALIBRATED AWGN BEFORE DEMODULATION) ---
  const attenuationDb = Math.max(0, config.channelAttenuationDb ?? 0);
  const attenGain = Math.pow(10, -attenuationDb / 20);
  const cleanReceived = modulated.map((v) => v * attenGain);
  const rxSignalPowerW = Math.max(
    1e-12,
    cleanReceived.reduce((s, v) => s + v * v, 0) / fftSize
  );
  const awgnActive = Boolean(config.awgnEnabled);
  const targetSnrLinear = Math.pow(10, (config.channelSnrDb ?? 20) / 10);
  // Signal and channel noise attenuate equally across the path, so SNR at channel output stays targetSnrLinear
  const targetNoisePowerW = awgnActive ? rxSignalPowerW / targetSnrLinear : 0;
  const channelNoise = generateDeterministicAwgn(fftSize, targetNoisePowerW, 42);
  const received = cleanReceived.map((v, i) => v + channelNoise[i]);
  const measuredNoisePowerW =
    channelNoise.reduce((s, v) => s + v * v, 0) / fftSize;

  const useAgc = config.receiverAgcEnabled ?? true;
  const agcScale = useAgc ? 1 / Math.max(0.02, attenGain) : 1;
  const rxSig = agcScale === 1 ? received : received.map((v) => v * agcScale);
  const effCarrierAmpV = config.carrierAmpV * (useAgc ? 1 : attenGain);

  // --- DEMODULATION STAGE ---
  let demodRaw = new Array<number>(fftSize).fill(0);
  let recovered = new Array<number>(fftSize).fill(0);
  let demodRawLabel = 'Detector Raw Output';
  let demodRawShort = 'Det. Raw';
  let demodRawDesc = 'Raw signal exiting the demodulator core prior to final LPF / DC scaling.';

  const effLpfCutoff = Math.min(sampleRateHz * 0.44, Math.max(20, config.lpfCutoffHz));

  if (config.scheme === 'am' && config.demodulator === 'envelope-detector') {
    demodRawLabel = 'Diode + RC Envelope Follower v_RC(t)';
    demodRawShort = 'RC Envelope';
    demodRawDesc = 'Noncoherent diode-RC peak follower (unaffected by coherent LO phase or frequency offsets).';
    const rcOut = runDiodeRcEnvelopeDetector(rxSig, sampleRateHz, config.envelopeRcMs);
    demodRaw = rcOut;

    // Remove DC mean (coupling capacitor) and scale by 1 / (Ac * mu / Am)
    let meanRc = 0;
    const trim = Math.floor(fftSize * 0.05);
    for (let i = trim; i < fftSize - trim; i++) meanRc += rcOut[i];
    meanRc /= Math.max(1, fftSize - 2 * trim);

    const denom = Math.max(0.05, effCarrierAmpV * Math.max(0.05, config.amModIndex));
    const centered = rcOut.map((v) => ((v - meanRc) / denom) * config.messageAmpV);
    recovered = centered;
  } else if (
    (config.scheme === 'am' && config.demodulator === 'coherent-detector') ||
    config.scheme === 'dsb-sc' ||
    config.scheme === 'ssb'
  ) {
    demodRawLabel = 'Product Mixer Output r(t)·2cos(ωLO t + φLO)';
    demodRawShort = 'Mixer Out';
    demodRawDesc = 'Mixed baseband + 2fc sum components before the receiver low-pass filter.';
    for (let i = 0; i < fftSize; i++) {
      const t = timeSec[i];
      const lo = 2 * Math.cos(2 * Math.PI * effectiveLoFreqHz * t + phiLoRad);
      demodRaw[i] = rxSig[i] * lo;
    }

    const filtered = applyButterworthLowPass(
      demodRaw,
      sampleRateHz,
      effLpfCutoff,
      config.lpfOrder
    );

    if (config.scheme === 'am') {
      // Remove constant DC carrier term while preserving time-varying Δf beat distortion if LO drifts
      let meanF = 0;
      const trim = Math.floor(fftSize * 0.05);
      for (let i = trim; i < fftSize - trim; i++) meanF += filtered[i];
      meanF /= Math.max(1, fftSize - 2 * trim);
      const denom = Math.max(0.05, effCarrierAmpV * Math.max(0.05, config.amModIndex));
      recovered = filtered.map((v) => ((v - meanF) / denom) * config.messageAmpV);
    } else {
      recovered = filtered.map(
        (v) => (v / Math.max(0.05, effCarrierAmpV)) * config.messageAmpV
      );
    }
  } else if (config.scheme === 'nbfm' && config.demodulator === 'slope-detector') {
    demodRawLabel = 'Differentiator Output d[s(t)]/dt';
    demodRawShort = 'Diff Out';
    demodRawDesc = 'Frequency-to-amplitude conversion: envelope scales linearly with ωc + Δω(t).';
    const diffSig = new Array<number>(fftSize).fill(0);
    for (let i = 1; i < fftSize - 1; i++) {
      diffSig[i] = (rxSig[i + 1] - rxSig[i - 1]) / (2 * dt);
    }
    diffSig[0] = diffSig[1];
    diffSig[fftSize - 1] = diffSig[fftSize - 2];

    // Normalize derivative by carrier angular frequency so amplitude ~ Ac * (1 + delta_f(t)/fc)
    const wc = Math.max(1, 2 * Math.PI * config.carrierFreqHz);
    const normDiff = diffSig.map((v) => v / wc);
    demodRaw = normDiff;

    const env = computeAnalyticAndComplexEnvelope(
      normDiff,
      sampleRateHz,
      config.carrierFreqHz
    ).envelope;
    const filteredEnv = applyButterworthLowPass(env, sampleRateHz, effLpfCutoff, config.lpfOrder);
    let meanE = 0;
    const trim = Math.floor(fftSize * 0.05);
    for (let i = trim; i < fftSize - trim; i++) meanE += filteredEnv[i];
    meanE /= Math.max(1, fftSize - 2 * trim);

    const scale =
      (config.carrierFreqHz / Math.max(1, config.fmDeviationHz)) *
      (config.messageAmpV / Math.max(0.1, effCarrierAmpV));
    recovered = filteredEnv.map((v) => (v - meanE) * scale);
  } else if (
    (config.scheme === 'nbfm' && config.demodulator === 'quadrature-discriminator') ||
    (config.scheme === 'wbfm' && config.demodulator === 'limiter-discriminator')
  ) {
    const isLimiter = config.demodulator === 'limiter-discriminator';
    demodRawLabel = isLimiter
      ? 'Hard-Limited & Discriminated Δf(t)'
      : 'Quadrature Discriminator Δf(t)';
    demodRawShort = isLimiter ? 'Limiter Disc.' : 'Quad. Disc.';
    demodRawDesc = isLimiter
      ? 'Hard limiter removes amplitude ripples before instantaneous frequency discrimination.'
      : 'Analytic phase derivative (1/2π) dθ/dt proportional to instantaneous frequency offset.';

    const inputSig = isLimiter
      ? rxSig.map((v) => (v >= 0 ? config.carrierAmpV : -config.carrierAmpV))
      : rxSig;

    // Bandpass around carrier if hard limited to strip odd harmonics
    const cleaned = isLimiter
      ? applyIdealLowPassFilter(inputSig, sampleRateHz, Math.min(sampleRateHz * 0.45, config.carrierFreqHz * 2.1))
      : inputSig;

    const analytic = computeAnalyticAndComplexEnvelope(
      cleaned,
      sampleRateHz,
      config.carrierFreqHz
    );
    const instFreq = new Array<number>(fftSize).fill(0);
    const deltaF = Math.max(1, config.fmDeviationHz);
    for (let i = 1; i < fftSize; i++) {
      const i0 = analytic.complexEnvelopeI[i - 1];
      const q0 = analytic.complexEnvelopeQ[i - 1];
      const i1 = analytic.complexEnvelopeI[i];
      const q1 = analytic.complexEnvelopeQ[i];
      const re = i1 * i0 + q1 * q0;
      const im = q1 * i0 - i1 * q0;
      const dPhi = Math.atan2(im, re);
      const freqHz = (dPhi * sampleRateHz) / (2 * Math.PI);
      instFreq[i] = (freqHz / deltaF) * config.messageAmpV;
    }
    instFreq[0] = instFreq[1] ?? 0;
    demodRaw = instFreq;
    recovered = applyButterworthLowPass(instFreq, sampleRateHz, effLpfCutoff, config.lpfOrder);
  } else if (config.scheme === 'wbfm' && config.demodulator === 'pll-fm-demod') {
    demodRawLabel = 'PLL Loop Filter Control Signal';
    demodRawShort = 'PLL Control';
    demodRawDesc = 'Loop filter control voltage tracking instantaneous frequency deviation.';
    const pll = runPllFmDemodulator(
      rxSig,
      sampleRateHz,
      config.carrierFreqHz,
      config.pllLoopBwHz,
      config.fmDeviationHz,
      config.messageAmpV
    );
    demodRaw = pll.pllFreqError;
    recovered = applyButterworthLowPass(
      pll.demodulated,
      sampleRateHz,
      effLpfCutoff,
      config.lpfOrder
    );
  } else if (config.scheme === 'pm' && config.demodulator === 'phase-discriminator') {
    demodRawLabel = 'Unwrapped Baseband Phase θ(t)/kp';
    demodRawShort = 'Phase Det.';
    demodRawDesc = 'Instantaneous phase relative to synchronized LO reference.';
    const analytic = computeAnalyticAndComplexEnvelope(
      rxSig,
      sampleRateHz,
      effectiveLoFreqHz
    );
    const unwrapped = new Array<number>(fftSize).fill(0);
    let prevAngle = Math.atan2(
      analytic.complexEnvelopeQ[0] ?? 0,
      analytic.complexEnvelopeI[0] ?? 1
    );
    unwrapped[0] = prevAngle;
    let offset = 0;
    for (let i = 1; i < fftSize; i++) {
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
    // Remove carrier phase offset + LO phase offset so zero-mean signal tracks m(t)
    const trim = Math.floor(fftSize * 0.05);
    let meanPhi = 0;
    for (let i = trim; i < fftSize - trim; i++) meanPhi += unwrapped[i];
    meanPhi /= Math.max(1, fftSize - 2 * trim);

    const kp = Math.max(0.05, config.pmSensitivityRadPerV);
    const scaled = unwrapped.map((phi) => (phi - meanPhi) / kp);
    demodRaw = scaled;
    recovered = applyButterworthLowPass(scaled, sampleRateHz, effLpfCutoff, config.lpfOrder);
  } else {
    // PM: fm-integrator-demod
    demodRawLabel = 'FM Discriminator Output dθ/dt';
    demodRawShort = 'Freq Disc.';
    demodRawDesc = 'Instantaneous frequency derivative prior to integration back to phase.';
    const analytic = computeAnalyticAndComplexEnvelope(
      rxSig,
      sampleRateHz,
      effectiveLoFreqHz
    );
    const instOmega = new Array<number>(fftSize).fill(0);
    for (let i = 1; i < fftSize; i++) {
      const i0 = analytic.complexEnvelopeI[i - 1];
      const q0 = analytic.complexEnvelopeQ[i - 1];
      const i1 = analytic.complexEnvelopeI[i];
      const q1 = analytic.complexEnvelopeQ[i];
      const dPhi = Math.atan2(q1 * i0 - i1 * q0, i1 * i0 + q1 * q0);
      instOmega[i] = dPhi * sampleRateHz;
    }
    instOmega[0] = instOmega[1] ?? 0;
    // Remove average frequency offset if LO differs slightly from fc
    let meanW = 0;
    const trim = Math.floor(fftSize * 0.05);
    for (let i = trim; i < fftSize - trim; i++) meanW += instOmega[i];
    meanW /= Math.max(1, fftSize - 2 * trim);
    const zeroMeanW = instOmega.map((w) => w - meanW);
    demodRaw = zeroMeanW.map((w) => w / Math.max(1, 2 * Math.PI * config.messageFreqHz));

    const integrated = new Array<number>(fftSize).fill(0);
    for (let i = 1; i < fftSize; i++) {
      integrated[i] = integrated[i - 1] + 0.5 * (zeroMeanW[i] + zeroMeanW[i - 1]) * dt;
    }
    let meanInt = 0;
    for (let i = trim; i < fftSize - trim; i++) meanInt += integrated[i];
    meanInt /= Math.max(1, fftSize - 2 * trim);
    const kp = Math.max(0.05, config.pmSensitivityRadPerV);
    const scaled = integrated.map((v) => (v - meanInt) / kp);
    recovered = applyButterworthLowPass(scaled, sampleRateHz, effLpfCutoff, config.lpfOrder);
  }

  // --- PROBES ---
  const probes: Record<ProbeNodeId, ProbeSignalData> = {
    message: buildProbeData(
      'message',
      'Original Message m(t)',
      'm(t)',
      'Configured baseband source waveform.',
      'V',
      message,
      sampleRateHz
    ),
    'pre-mod': buildProbeData(
      'pre-mod',
      preModLabel,
      preModShort,
      preModDesc,
      preModUnit,
      preModAux,
      sampleRateHz
    ),
    modulated: buildProbeData(
      'modulated',
      attenuationDb > 0 || awgnActive
        ? `Tx s(t) & Received r(t) (−${attenuationDb.toFixed(0)} dB)`
        : 'Modulated RF Signal s(t)',
      's(t)',
      attenuationDb > 0 || awgnActive
        ? 'Transmitted RF waveform s(t) overlaid with channel-attenuated received signal r(t).'
        : 'Transmitted modulated waveform and RF spectrum.',
      'V',
      modulated,
      sampleRateHz
    ),
    'demod-raw': buildProbeData(
      'demod-raw',
      demodRawLabel,
      demodRawShort,
      demodRawDesc,
      'V',
      demodRaw,
      sampleRateHz
    ),
    recovered: buildProbeData(
      'recovered',
      'Recovered Message m̂(t)',
      'm̂(t)',
      'Final demodulated baseband waveform after filtering/scaling.',
      'V',
      recovered,
      sampleRateHz
    ),
  };

  // --- METRICS ---
  const txPowerW = modulated.reduce((s, v) => s + v * v, 0) / fftSize;
  const rxPowerW = rxSignalPowerW;
  const modSpec = probes.modulated;
  const binIndexAt = (freqHz: number) => {
    let best = 0;
    let bestDiff = Infinity;
    for (let k = 0; k < modSpec.spectrumFreqsHz.length; k++) {
      const diff = Math.abs(modSpec.spectrumFreqsHz[k] - freqHz);
      if (diff < bestDiff) {
        bestDiff = diff;
        best = k;
      }
    }
    return best;
  };
  const peakNear = (centerHz: number, halfSpanHz: number) => {
    let bestAmp = 1e-6;
    for (let k = 0; k < modSpec.spectrumFreqsHz.length; k++) {
      const f = modSpec.spectrumFreqsHz[k];
      if (Math.abs(f - centerHz) <= halfSpanHz) {
        if (modSpec.spectrumMagLinear[k] > bestAmp) {
          bestAmp = modSpec.spectrumMagLinear[k];
        }
      }
    }
    return bestAmp;
  };

  const carrierLineAmp = peakNear(config.carrierFreqHz, 8);
  const usbLineAmp = peakNear(config.carrierFreqHz + config.messageFreqHz, 12);
  const lsbLineAmp = peakNear(Math.max(0, config.carrierFreqHz - config.messageFreqHz), 12);
  const peakOverall = Math.max(carrierLineAmp, usbLineAmp, lsbLineAmp, 1e-6);

  let carrierPowerW = 0;
  let sidebandPowerW = txPowerW;
  let powerEfficiencyPct = 100;
  let carrierSuppressionDb = 40;
  let unwantedSidebandSuppressionDb = 0;
  let bandwidthHz = 2 * config.messageFreqHz;
  let bandwidthStartHz = Math.max(0, config.carrierFreqHz - config.messageFreqHz);
  let bandwidthEndHz = config.carrierFreqHz + config.messageFreqHz;
  let modulationIndexOrBeta = config.amModIndex;
  let peakPhaseDevRad = 0;
  let peakFreqDevHz = 0;
  let amRegime: SchemeMetrics['amRegime'];
  let envelopeRcStatus: SchemeMetrics['envelopeRcStatus'];
  let besselOrders: SchemeMetrics['besselOrders'];

  if (config.scheme === 'am') {
    const mu = config.amModIndex;
    const meanM2 = mNorm.reduce((s, v) => s + v * v, 0) / fftSize;
    carrierPowerW = 0.5 * config.carrierAmpV * config.carrierAmpV;
    sidebandPowerW = carrierPowerW * mu * mu * meanM2;
    const totalAnalytical = carrierPowerW + sidebandPowerW;
    powerEfficiencyPct = totalAnalytical > 0 ? (sidebandPowerW / totalAnalytical) * 100 : 0;
    carrierSuppressionDb = 20 * Math.log10(Math.max(1e-6, peakOverall / Math.max(1e-6, carrierLineAmp)));
    amRegime = mu < 0.98 ? 'under' : mu <= 1.02 ? 'critical' : 'over';

    const minRcMs = (1000 / Math.max(100, config.carrierFreqHz)) * 1.4;
    const maxRcMs =
      (1000 / (2 * Math.PI * Math.max(1, config.messageFreqHz) * Math.max(0.1, mu))) *
      Math.sqrt(Math.max(0.05, 1 - Math.min(0.95, mu * mu * 0.5)));
    if (config.envelopeRcMs < minRcMs) {
      envelopeRcStatus = 'ripple';
    } else if (config.envelopeRcMs > maxRcMs * 1.55) {
      envelopeRcStatus = 'diagonal-clipping';
    } else {
      envelopeRcStatus = 'optimal';
    }
  } else if (config.scheme === 'dsb-sc') {
    carrierPowerW = 0;
    sidebandPowerW = txPowerW;
    powerEfficiencyPct = 100;
    const sbRef = Math.max(usbLineAmp, lsbLineAmp, 1e-6);
    carrierSuppressionDb = 20 * Math.log10(Math.max(1, sbRef / Math.max(1e-6, carrierLineAmp)));
    modulationIndexOrBeta = 1;
  } else if (config.scheme === 'ssb') {
    carrierPowerW = 0;
    sidebandPowerW = txPowerW;
    powerEfficiencyPct = 100;
    bandwidthHz = config.messageFreqHz;
    if (config.ssbSideband === 'usb') {
      bandwidthStartHz = config.carrierFreqHz;
      bandwidthEndHz = config.carrierFreqHz + config.messageFreqHz;
      unwantedSidebandSuppressionDb =
        20 * Math.log10(Math.max(1, usbLineAmp / Math.max(1e-6, lsbLineAmp)));
      carrierSuppressionDb =
        20 * Math.log10(Math.max(1, usbLineAmp / Math.max(1e-6, carrierLineAmp)));
    } else {
      bandwidthStartHz = Math.max(0, config.carrierFreqHz - config.messageFreqHz);
      bandwidthEndHz = config.carrierFreqHz;
      unwantedSidebandSuppressionDb =
        20 * Math.log10(Math.max(1, lsbLineAmp / Math.max(1e-6, usbLineAmp)));
      carrierSuppressionDb =
        20 * Math.log10(Math.max(1, lsbLineAmp / Math.max(1e-6, carrierLineAmp)));
    }
    modulationIndexOrBeta = 1;
  } else if (config.scheme === 'nbfm' || config.scheme === 'wbfm') {
    const beta = config.fmDeviationHz / Math.max(1, config.messageFreqHz);
    modulationIndexOrBeta = beta;
    peakPhaseDevRad = beta;
    peakFreqDevHz = config.fmDeviationHz;
    bandwidthHz = config.scheme === 'nbfm' ? 2 * config.messageFreqHz : 2 * (beta + 1) * config.messageFreqHz;
    bandwidthStartHz = Math.max(0, config.carrierFreqHz - bandwidthHz / 2);
    bandwidthEndHz = config.carrierFreqHz + bandwidthHz / 2;
    carrierPowerW = 0.5 * config.carrierAmpV * config.carrierAmpV * besselJ(0, beta) ** 2;
    sidebandPowerW = Math.max(0, txPowerW - carrierPowerW);
    powerEfficiencyPct = 100;
    carrierSuppressionDb = 0;

    const maxOrder = config.scheme === 'nbfm' ? 2 : Math.min(8, Math.ceil(beta + 2));
    besselOrders = [];
    for (let n = 0; n <= maxOrder; n++) {
      besselOrders.push({
        n,
        jn: besselJ(n, beta),
        freqUpperHz: config.carrierFreqHz + n * config.messageFreqHz,
        freqLowerHz: Math.max(0, config.carrierFreqHz - n * config.messageFreqHz),
      });
    }
  } else {
    // PM
    const kpAmp = config.pmSensitivityRadPerV * config.messageAmpV;
    modulationIndexOrBeta = kpAmp;
    peakPhaseDevRad = kpAmp;
    const maxDeriv =
      config.messageWaveform === 'sine'
        ? 2 * Math.PI * config.messageFreqHz
        : config.messageWaveform === 'two-tone'
          ? 2 * Math.PI * config.messageFreqHz * (0.62 + 0.76)
          : 4 * config.messageFreqHz;
    peakFreqDevHz = (kpAmp * maxDeriv) / (2 * Math.PI);
    bandwidthHz = 2 * (kpAmp + 1) * config.messageFreqHz;
    bandwidthStartHz = Math.max(0, config.carrierFreqHz - bandwidthHz / 2);
    bandwidthEndHz = config.carrierFreqHz + bandwidthHz / 2;
    carrierPowerW = 0.5 * config.carrierAmpV * config.carrierAmpV * besselJ(0, kpAmp) ** 2;
    sidebandPowerW = Math.max(0, txPowerW - carrierPowerW);
    powerEfficiencyPct = 100;
    carrierSuppressionDb = 0;
  }

  void binIndexAt;
  const recovery = computeRecoveryMetrics(message, recovered);

  const startW = Math.floor(fftSize * 0.06);
  const endW = Math.floor(fftSize * 0.94);
  const interiorLen = Math.max(1, endW - startW);
  let sigSq = 0;
  let errSq = 0;
  let recMaxAbs = 0;
  for (let i = startW; i < endW; i++) {
    sigSq += message[i] * message[i];
    const d = recovered[i] - message[i];
    errSq += d * d;
    const absR = Math.abs(recovered[i]);
    if (absR > recMaxAbs) recMaxAbs = absR;
  }
  sigSq /= interiorLen;
  errSq /= interiorLen;

  const preDetectionSnrDb =
    awgnActive && measuredNoisePowerW > 1e-12
      ? 10 * Math.log10(rxPowerW / measuredNoisePowerW)
      : 60;
  const outputSnrDb =
    errSq <= 1e-12
      ? 60
      : Math.max(-20, Math.min(60, 10 * Math.log10(Math.max(1e-12, sigSq) / errSq)));
  const recoveredAmplitudeV = recMaxAbs;

  // --- BLOCK DIAGRAM NODES ---
  const blockDiagramNodes = buildBlockDiagramNodes(config);

  // --- ACTIVE EQUATION & DIAGNOSTICS ---
  const { latex, label } = buildActiveEquation(config);
  const diagnostic = buildDiagnosticNote(config, {
    amRegime,
    envelopeRcStatus,
    carrierSuppressionDb,
    unwantedSidebandSuppressionDb,
    modulationIndexOrBeta,
    recovery,
  });

  return {
    sampleRateHz,
    fftSize,
    timeSec,
    timeMs,
    message,
    recovered,
    modulated,
    received,
    preModAux,
    demodRaw,
    envelopeTrace,
    probes,
    blockDiagramNodes,
    metrics: {
      bandwidthHz,
      bandwidthStartHz,
      bandwidthEndHz,
      txPowerW,
      rxPowerW,
      preDetectionSnrDb,
      outputSnrDb,
      recoveredAmplitudeV,
      carrierPowerW,
      sidebandPowerW,
      powerEfficiencyPct,
      carrierSuppressionDb,
      unwantedSidebandSuppressionDb,
      modulationIndexOrBeta,
      peakPhaseDevRad,
      peakFreqDevHz,
      recoveryCorrelation: recovery.correlation,
      recoveryNrmsePct: recovery.nrmsePct,
      recoveryGainRatio: recovery.gainRatio,
      amRegime,
      envelopeRcStatus,
      besselOrders,
    },
    activeEquationLatex: latex,
    activeEquationLabel: label,
    diagnosticTitle: diagnostic.title,
    diagnosticDetail: diagnostic.detail,
    diagnosticTone: diagnostic.tone,
  };
}

function buildBlockDiagramNodes(config: ModulationSchemeLabConfig): BlockDiagramNode[] {
  const src: BlockDiagramNode = {
    id: 'src',
    title: 'Message Source',
    subtitle: `${config.messageWaveform} · ${config.messageFreqHz} Hz · ${config.messageAmpV.toFixed(1)} V`,
    formula: 'm(t)',
    probeId: 'message',
    role: 'source',
  };

  let modPre: BlockDiagramNode;
  let modOut: BlockDiagramNode;
  if (config.scheme === 'am') {
    const isSquareLaw = config.implementation === 'square-law';
    const a1 = Math.max(0.2, config.squareLawA1 ?? 1.0);
    const a2 = Math.max(0.1, config.squareLawA2 ?? 0.5);
    modPre = {
      id: 'mod-pre',
      title: isSquareLaw ? 'Combiner + Square-Law' : 'Carrier-Gated Switch',
      subtitle: isSquareLaw
        ? `a₁=${a1.toFixed(1)}, a₂=${a2.toFixed(2)} · 2a₂Ac m_d(t)cos(ωct)`
        : `gp(t) ∈ {0,1} @ fc=${config.carrierFreqHz} Hz · μ=${config.amModIndex.toFixed(2)}`,
      formula: isSquareLaw ? 'y(t) = a₁x + a₂x²' : 'v_sw(t) = v_in·gp(t)',
      probeId: 'pre-mod',
      role: 'process',
    };
    modOut = {
      id: 'mod-out',
      title: 'Bandpass Filter @ fc',
      subtitle: isSquareLaw
        ? `Isolates fc ± fm · Rejects DC, fm, 2fm, 2fc`
        : `Isolates fc ± fm · Rejects DC, fm, 2fc, 3fc`,
      formula: 's_AM(t)',
      probeId: 'modulated',
      role: 'channel',
    };
  } else if (config.scheme === 'dsb-sc') {
    modPre = {
      id: 'mod-pre',
      title:
        config.implementation === 'balanced-modulator'
          ? 'Balanced AM Branches'
          : 'Carrier Oscillator',
      subtitle:
        config.implementation === 'balanced-modulator'
          ? 's₊(t) − s₋(t) carrier cancel'
          : `cos(2π·${config.carrierFreqHz}t + φc)`,
      formula: config.implementation === 'balanced-modulator' ? 's₊(t)' : 'c(t)',
      probeId: 'pre-mod',
      role: 'process',
    };
    modOut = {
      id: 'mod-out',
      title:
        config.implementation === 'balanced-modulator'
          ? 'Balanced Modulator'
          : 'Product Modulator',
      subtitle: 'Carrier suppressed',
      formula: 's_DSB(t)',
      probeId: 'modulated',
      role: 'channel',
    };
  } else if (config.scheme === 'ssb') {
    modPre = {
      id: 'mod-pre',
      title:
        config.implementation === 'filter-method'
          ? 'DSB-SC Pre-Stage'
          : 'Hilbert 90° Shifter',
      subtitle:
        config.implementation === 'filter-method'
          ? 'Generates USB + LSB'
          : 'Produces quadrature m̂(t)',
      formula: config.implementation === 'filter-method' ? 's_DSB(t)' : 'm̂(t)',
      probeId: 'pre-mod',
      role: 'process',
    };
    modOut = {
      id: 'mod-out',
      title:
        config.implementation === 'filter-method'
          ? `Sideband BPF (${config.ssbSideband.toUpperCase()})`
          : `Phasing Combiner (${config.ssbSideband.toUpperCase()})`,
      subtitle:
        config.implementation === 'filter-method'
          ? `BW = ${config.ssbFilterBwHz} Hz`
          : 'Quadrature cancellation',
      formula: `s_${config.ssbSideband.toUpperCase()}(t)`,
      probeId: 'modulated',
      role: 'channel',
    };
  } else if (config.scheme === 'nbfm') {
    modPre = {
      id: 'mod-pre',
      title:
        config.implementation === 'armstrong-indirect'
          ? 'Integrator + Quad Mix'
          : 'Phase Integrator',
      subtitle: `Δf = ${config.fmDeviationHz} Hz · β = ${(config.fmDeviationHz / Math.max(1, config.messageFreqHz)).toFixed(2)}`,
      formula: 'φ(t) = 2πkf∫m',
      probeId: 'pre-mod',
      role: 'process',
    };
    modOut = {
      id: 'mod-out',
      title:
        config.implementation === 'armstrong-indirect'
          ? 'Armstrong NBFM Sum'
          : 'Direct VCO Output',
      subtitle: `fc = ${config.carrierFreqHz} Hz`,
      formula: 's_NBFM(t)',
      probeId: 'modulated',
      role: 'channel',
    };
  } else if (config.scheme === 'wbfm') {
    modPre = {
      id: 'mod-pre',
      title:
        config.implementation === 'armstrong-multiplier'
          ? `Armstrong NBFM (÷${config.wbfmMultiplierN})`
          : 'Wideband Deviation',
      subtitle:
        config.implementation === 'armstrong-multiplier'
          ? `fc/${config.wbfmMultiplierN} = ${(config.carrierFreqHz / config.wbfmMultiplierN).toFixed(0)} Hz`
          : `Δf = ${config.fmDeviationHz} Hz`,
      formula:
        config.implementation === 'armstrong-multiplier'
          ? 's_NBFM(t)'
          : 'Δf·mₙ(t)',
      probeId: 'pre-mod',
      role: 'process',
    };
    modOut = {
      id: 'mod-out',
      title:
        config.implementation === 'armstrong-multiplier'
          ? `×${config.wbfmMultiplierN} Freq Multiplier`
          : 'Wideband VCO',
      subtitle: `β = ${(config.fmDeviationHz / Math.max(1, config.messageFreqHz)).toFixed(2)}`,
      formula: 's_WBFM(t)',
      probeId: 'modulated',
      role: 'channel',
    };
  } else {
    modPre = {
      id: 'mod-pre',
      title:
        config.implementation === 'differentiator-fm'
          ? 'Differentiator'
          : 'Phase Scaler',
      subtitle: `kp = ${config.pmSensitivityRadPerV.toFixed(2)} rad/V`,
      formula: config.implementation === 'differentiator-fm' ? 'kp·dm/dt' : 'kp·m(t)',
      probeId: 'pre-mod',
      role: 'process',
    };
    modOut = {
      id: 'mod-out',
      title:
        config.implementation === 'differentiator-fm'
          ? 'FM Modulator Stage'
          : 'Direct Phase Modulator',
      subtitle: `fc = ${config.carrierFreqHz} Hz`,
      formula: 's_PM(t)',
      probeId: 'modulated',
      role: 'channel',
    };
  }

  let demodCore: BlockDiagramNode;
  if (config.demodulator === 'envelope-detector') {
    demodCore = {
      id: 'demod-core',
      title: 'Diode + RC Detector',
      subtitle: `τ = RC = ${config.envelopeRcMs.toFixed(1)} ms`,
      formula: 'v_RC(t)',
      probeId: 'demod-raw',
      role: 'demod',
    };
  } else if (
    config.demodulator === 'coherent-detector' ||
    config.demodulator === 'coherent-product'
  ) {
    const shownFreq = config.freqErrorEnabled
      ? config.carrierFreqHz + (config.freqErrorHz ?? 0)
      : config.loFreqHz;
    const shownPhase = config.phaseErrorEnabled
      ? config.carrierPhaseDeg + (config.phaseErrorDeg ?? 0)
      : config.loPhaseDeg;
    demodCore = {
      id: 'demod-core',
      title: 'Coherent LO Mixer',
      subtitle: `f_LO = ${shownFreq} Hz · φ_LO = ${shownPhase}°`,
      formula: 'r(t)·2cos(ω_LO t + φ_LO)',
      probeId: 'demod-raw',
      role: 'demod',
    };
  } else if (config.demodulator === 'slope-detector') {
    demodCore = {
      id: 'demod-core',
      title: 'Slope Differentiator',
      subtitle: 'd/dt + Envelope',
      formula: 'd[s(t)]/dt',
      probeId: 'demod-raw',
      role: 'demod',
    };
  } else if (
    config.demodulator === 'quadrature-discriminator' ||
    config.demodulator === 'limiter-discriminator'
  ) {
    demodCore = {
      id: 'demod-core',
      title:
        config.demodulator === 'limiter-discriminator'
          ? 'Limiter + Discriminator'
          : 'Quad. Discriminator',
      subtitle: 'Extracts (1/2π) dθ/dt',
      formula: 'Δf(t)',
      probeId: 'demod-raw',
      role: 'demod',
    };
  } else if (config.demodulator === 'pll-fm-demod') {
    demodCore = {
      id: 'demod-core',
      title: 'PLL Track Loop',
      subtitle: `Loop BW = ${config.pllLoopBwHz} Hz`,
      formula: 'v_ctrl(t)',
      probeId: 'demod-raw',
      role: 'demod',
    };
  } else if (config.demodulator === 'phase-discriminator') {
    demodCore = {
      id: 'demod-core',
      title: 'Phase Discriminator',
      subtitle: `Ref f_LO = ${config.loFreqHz} Hz`,
      formula: 'θ(t)/kp',
      probeId: 'demod-raw',
      role: 'demod',
    };
  } else {
    demodCore = {
      id: 'demod-core',
      title: 'Freq. Discriminator',
      subtitle: 'Extracts dθ/dt → ∫dt',
      formula: 'dθ/dt',
      probeId: 'demod-raw',
      role: 'demod',
    };
  }

  const outNode: BlockDiagramNode = {
    id: 'out',
    title:
      config.demodulator === 'envelope-detector'
        ? 'DC Block + Recovered'
        : `LPF (${config.lpfOrder}th, ${config.lpfCutoffHz} Hz)`,
    subtitle: 'Baseband Output',
    formula: 'm̂(t)',
    probeId: 'recovered',
    role: 'output',
  };

  return [src, modPre, modOut, demodCore, outNode];
}

function buildActiveEquation(config: ModulationSchemeLabConfig): {
  label: string;
  latex: string;
} {
  switch (config.scheme) {
    case 'am': {
      const isSquareLaw = config.implementation === 'square-law';
      return {
        label: isSquareLaw
          ? 'Conventional AM via Square-Law Modulator & Bandpass Filter'
          : 'Conventional AM via Switch Modulator & Bandpass Filter',
        latex: isSquareLaw
          ? String.raw`y(t) = a_1 x(t) + a_2 x^2(t), \;\; x(t)=A_c\cos\theta_c + m_d(t) \;\xrightarrow{\text{BPF}@f_c}\; s_{\text{AM}}(t) = A_c'\!\left[1 + \mu m_n(t)\right]\cos(\omega_c t + \phi_c)`
          : String.raw`v_{\text{sw}}(t) = \left[A_c\cos\theta_c + \frac{\pi}{4}\mu A_c m_n(t)\right] g_p(t) \;\xrightarrow{\text{BPF}@f_c}\; s_{\text{AM}}(t) = A_c\!\left[1 + \mu m_n(t)\right]\cos(\omega_c t + \phi_c)`,
      };
    }
    case 'dsb-sc':
      return {
        label:
          config.implementation === 'balanced-modulator'
            ? 'DSB-SC Balanced Modulator & Coherent Recovery'
            : 'DSB-SC Product Modulator & Coherent Recovery',
        latex:
          config.implementation === 'balanced-modulator'
            ? String.raw`s_{\text{DSB}}(t) = \frac{A_c}{2}[1+m_n(t)]\cos\theta_c - \frac{A_c}{2}[1-m_n(t)]\cos\theta_c = A_c m_n(t)\cos(\omega_c t + \phi_c)`
            : String.raw`s_{\text{DSB}}(t) = A_c m_n(t)\cos(\omega_c t + \phi_c), \quad \hat{m}(t) \propto \cos(2\pi\Delta f t + \Delta\phi)\,m(t)`,
      };
    case 'ssb':
      return {
        label:
          config.implementation === 'filter-method'
            ? `SSB ${config.ssbSideband.toUpperCase()} via Filter Method`
            : `SSB ${config.ssbSideband.toUpperCase()} via Hilbert Phasing Method`,
        latex:
          config.ssbSideband === 'usb'
            ? String.raw`s_{\text{USB}}(t) = A_c\big[m_n(t)\cos(\omega_c t + \phi_c) - \hat{m}_n(t)\sin(\omega_c t + \phi_c)\big], \quad B = f_m`
            : String.raw`s_{\text{LSB}}(t) = A_c\big[m_n(t)\cos(\omega_c t + \phi_c) + \hat{m}_n(t)\sin(\omega_c t + \phi_c)\big], \quad B = f_m`,
      };
    case 'nbfm':
      return {
        label:
          config.implementation === 'armstrong-indirect'
            ? 'Narrowband FM (Indirect Armstrong Approximation)'
            : 'Narrowband FM (Direct VCO)',
        latex:
          config.implementation === 'armstrong-indirect'
            ? String.raw`s_{\text{NBFM}}(t) \approx A_c\cos(\omega_c t + \phi_c) - A_c\phi(t)\sin(\omega_c t + \phi_c), \quad \beta = \frac{\Delta f}{f_m} \ll 1`
            : String.raw`s_{\text{NBFM}}(t) = A_c\cos\!\left(\omega_c t + \phi_c + 2\pi k_f\int_0^t m(\tau)\,d\tau\right), \quad B \approx 2f_m`,
      };
    case 'wbfm':
      return {
        label: 'Wideband FM & Bessel / Carson Spectrum',
        latex: String.raw`s_{\text{WBFM}}(t) = A_c \sum_{n=-\infty}^{\infty} J_n(\beta)\cos\!\big((\omega_c + n\omega_m)t + \phi_c\big), \quad B_T \approx 2(\beta + 1)f_m`,
      };
    case 'pm':
      return {
        label:
          config.implementation === 'differentiator-fm'
            ? 'Phase Modulation via Differentiator + FM Equivalence'
            : 'Direct Phase Modulation (PM)',
        latex: String.raw`s_{\text{PM}}(t) = A_c\cos\!\big(\omega_c t + \phi_c + k_p m(t)\big), \quad \Delta\theta = k_p A_m, \quad \Delta f_{\text{peak}} = \frac{k_p}{2\pi}\max\left|\frac{dm}{dt}\right|`,
      };
  }
}

function buildDiagnosticNote(
  config: ModulationSchemeLabConfig,
  info: {
    amRegime?: SchemeMetrics['amRegime'];
    envelopeRcStatus?: SchemeMetrics['envelopeRcStatus'];
    carrierSuppressionDb: number;
    unwantedSidebandSuppressionDb: number;
    modulationIndexOrBeta: number;
    recovery: { correlation: number; nrmsePct: number; gainRatio: number };
  }
): { title: string; detail: string; tone: 'nominal' | 'warning' | 'info' } {
  const effectiveLoFreqHz = config.freqErrorEnabled
    ? config.carrierFreqHz + (config.freqErrorHz ?? 0)
    : config.loFreqHz;
  const effectiveLoPhaseDeg = config.phaseErrorEnabled
    ? config.carrierPhaseDeg + (config.phaseErrorDeg ?? 0)
    : config.loPhaseDeg;
  const df = effectiveLoFreqHz - config.carrierFreqHz;
  const dphi = ((effectiveLoPhaseDeg - config.carrierPhaseDeg + 540) % 360) - 180;

  if (config.scheme === 'am') {
    if (info.amRegime === 'over' && config.demodulator === 'envelope-detector') {
      return {
        title: `Overmodulation Distortion (μ = ${config.amModIndex.toFixed(2)} > 1.0)`,
        detail:
          'When μ > 1, 1 + μ mₙ(t) crosses below zero and flips the carrier phase by 180°. The diode-RC envelope detector tracks |1 + μ mₙ(t)|, rectifying negative troughs into severe harmonic distortion. Switch to Coherent Detector or reduce μ ≤ 1.0.',
        tone: 'warning',
      };
    }
    if (info.amRegime === 'over' && config.demodulator === 'coherent-detector') {
      return {
        title: `Overmodulated AM Recovered via Coherent LO (μ = ${config.amModIndex.toFixed(2)})`,
        detail:
          'Unlike an envelope detector, synchronous multiplication preserves the sign of 1 + μ mₙ(t) during 180° carrier phase reversals, recovering m(t) linearly when LO frequency and phase match the carrier.',
        tone: 'info',
      };
    }
    if (config.demodulator === 'envelope-detector' && info.envelopeRcStatus === 'ripple') {
      return {
        title: `Envelope RC Constant Too Small (τ = ${config.envelopeRcMs.toFixed(1)} ms)`,
        detail:
          'The capacitor discharges noticeably between carrier peaks (τ too close to 1/fc), leaving high-frequency carrier ripple on the recovered envelope. Increase τ into the optimal band 1/fc ≪ RC ≪ 1/(μωm).',
        tone: 'warning',
      };
    }
    if (config.demodulator === 'envelope-detector' && info.envelopeRcStatus === 'diagonal-clipping') {
      return {
        title: `Diagonal Clipping Risk (τ = ${config.envelopeRcMs.toFixed(1)} ms too large)`,
        detail:
          'RC discharge is slower than the falling slope of the modulating envelope, causing flat exponential decay tails (diagonal clipping). Lower τ to track fast message drops.',
        tone: 'warning',
      };
    }
    if (config.demodulator === 'coherent-detector' && (Math.abs(df) > 1 || Math.abs(dphi) > 15)) {
      return {
        title: `LO Synchronization Offset (Δf = ${df} Hz, Δφ = ${dphi.toFixed(0)}°)`,
        detail:
          'Any carrier frequency mismatch Δf produces slow beating cos(2πΔf·t), while phase mismatch Δφ scales recovered amplitude by cos(Δφ) and collapses toward zero at ±90°.',
        tone: 'warning',
      };
    }
    const amMethodNote =
      config.implementation === 'square-law'
        ? 'Square-Law stage y(t) = a₁x + a₂x² creates both AM sidebands via the 2a₂Ac m_d(t)cos(ωct) cross-product before the fc bandpass filter strips DC, 2fm, and 2fc.'
        : 'Switch Modulator gates v_in(t) with gp(t) ∈ {0,1} to form carrier + sidebands plus odd harmonics (3fc, 5fc) before the fc bandpass filter isolates s_AM(t).';
    return {
      title:
        info.amRegime === 'critical'
          ? '100% Critical Modulation (μ = 1.00)'
          : `Linear AM Envelope (μ = ${config.amModIndex.toFixed(2)})`,
      detail: `${amMethodNote} ${
        info.amRegime === 'critical'
          ? 'Envelope reaches zero without phase inversion (33.3% sinusoidal efficiency).'
          : 'Carrier allows simple noncoherent envelope detection when 1/fc ≪ RC ≪ 1/(μωm).'
      }`,
      tone: 'nominal',
    };
  }

  if (config.scheme === 'dsb-sc') {
    if (Math.abs(df) > 1) {
      return {
        title: `Coherent LO Frequency Drift (Δf = ${df} Hz)`,
        detail:
          'Suppressed-carrier DSB-SC has no carrier reference line; an LO offset Δf multiplies the recovered message by cos(2πΔf t + Δφ), causing periodic phase inversion.',
        tone: 'warning',
      };
    }
    if (Math.abs(Math.abs(dphi) - 90) <= 15) {
      return {
        title: `Quadrature Null Effect (Δφ = ${dphi.toFixed(0)}°)`,
        detail:
          'At Δφ = ±90°, the local oscillator is orthogonal to the transmitted carrier, collapsing recovered output toward zero because cos(±90°) = 0.',
        tone: 'warning',
      };
    }
    return {
      title: `Carrier Suppressed (${info.carrierSuppressionDb.toFixed(1)} dB) · 100% Sideband Power`,
      detail:
        'Look at the spectrum: no line remains at fc. Because DSB-SC undergoes 180° carrier phase reversals whenever m(t) crosses zero, an envelope detector would output |m(t)|; coherent detection is essential.',
      tone: 'nominal',
    };
  }

  if (config.scheme === 'ssb') {
    if (Math.abs(df) > 1) {
      return {
        title: `SSB Frequency Translation Offset (Δf = ${df} Hz)`,
        detail:
          'Unlike DSB-SC (which beats in amplitude), an LO frequency offset Δf shifts every recovered frequency component by Δf (harmonic pitch shift distortion).',
        tone: 'warning',
      };
    }
    if (Math.abs(dphi) > 15) {
      return {
        title: `SSB Hilbert Phase Distortion (Δφ = ${dphi.toFixed(0)}°)`,
        detail:
          'An LO phase error Δφ mixes m(t)cos(Δφ) with ±m̂(t)sin(Δφ). Notice how triangle or square waveforms visibly warp even though a single sinusoid merely shifts phase.',
        tone: 'warning',
      };
    }
    return {
      title: `${config.ssbSideband.toUpperCase()} Selected · Unwanted Sideband Suppressed ${info.unwantedSidebandSuppressionDb.toFixed(1)} dB`,
      detail:
        config.implementation === 'filter-method'
          ? 'Filter method isolates one sideband via bandpass selectivity; widening the transition skirt or narrowing filter bandwidth trades off unwanted sideband leakage vs message fidelity.'
          : 'Phasing method uses the 90° Hilbert transform to cancel the unwanted sideband across all baseband frequencies simultaneously, halving RF bandwidth to B = fm.',
      tone: 'nominal',
    };
  }

  if (config.scheme === 'nbfm') {
    if (info.modulationIndexOrBeta > 0.45 && config.implementation === 'armstrong-indirect') {
      return {
        title: `Armstrong Small-Angle Approximation Exceeded (β = ${info.modulationIndexOrBeta.toFixed(2)})`,
        detail:
          'Indirect Armstrong NBFM uses cos(θ) ≈ 1 and sin(θ) ≈ θ, which holds cleanly only for β ≤ 0.3. Above 0.45, envelope ripple √(1+φ²) and harmonic distortion appear.',
        tone: 'warning',
      };
    }
    return {
      title: `Narrowband FM Regime (β = ${info.modulationIndexOrBeta.toFixed(2)}, B ≈ 2fm)`,
      detail:
        'Only the carrier J₀(β) and first sideband pair J₁(β) carry significant energy, giving bandwidth 2fm similar to AM while encoding information in instantaneous frequency.',
      tone: 'nominal',
    };
  }

  if (config.scheme === 'wbfm') {
    if (config.demodulator === 'pll-fm-demod' && config.pllLoopBwHz < config.fmDeviationHz * 1.1) {
      return {
        title: `PLL Loop Bandwidth Narrow Relative to Δf (${config.pllLoopBwHz} Hz vs Δf = ${config.fmDeviationHz} Hz)`,
        detail:
          'If the PLL loop bandwidth is too small to track fast wide frequency swings Δf, cycle slipping or slew-rate distortion occurs. Increase PLL Loop BW.',
        tone: 'warning',
      };
    }
    return {
      title: `Wideband FM (β = ${info.modulationIndexOrBeta.toFixed(2)} · Carson BW = ${(2 * (info.modulationIndexOrBeta + 1) * config.messageFreqHz).toFixed(0)} Hz)`,
      detail:
        'Multiple Bessel sideband pairs Jₙ(β) spread across Carson bandwidth B_T = 2(β+1)fm while maintaining a strictly constant envelope Ac.',
      tone: 'nominal',
    };
  }

  // PM
  return {
    title: `Phase Modulation (Δθ = ${config.pmSensitivityRadPerV * config.messageAmpV >= 0 ? (config.pmSensitivityRadPerV * config.messageAmpV).toFixed(2) : '0'} rad)`,
    detail:
      config.implementation === 'differentiator-fm'
        ? 'Differentiating m(t) before an FM modulator produces the exact same waveform s_PM(t) as direct phase modulation, demonstrating the calculus duality between PM and FM.'
        : 'Carrier phase tracks kp·m(t) directly while envelope stays constant at Ac; notice peak instantaneous frequency deviation grows linearly with message frequency fm.',
    tone: 'nominal',
  };
}
