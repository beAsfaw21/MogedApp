import { getComponentDefinition } from '../../content/virtualLab/componentRegistry';
import {
  butterworthGainDb,
  readBooleanParam,
  readNumericParam,
  readStringParam,
  sampleSpectrumPeakAt,
} from '../../content/virtualLab/experiments/measurementHelpers';
import type { VirtualComponentInstance, VirtualConnection } from '../../types/virtualLab';
import type { RfAnalysisReportData } from '../../types/virtualLabComplexImpedance';
import type { LinkPerformanceSummary } from '../../types/virtualLabLinkAnalysis';
import type { TransmissionLineReportData } from '../../types/virtualLabTransmissionLine';
import type { TwoPortReportData } from '../../types/virtualLabSParameters';
import type { NoiseParameterReportData } from '../../types/virtualLabNoiseParameters';
import type { CascadedNoiseReportData } from '../../types/virtualLabCascadedNoise';
import type { MatchingReportData } from '../../types/virtualLabMatching';
import { formatComplex, formatFrequencyHz } from './complexImpedance';
import { describeMatchingElement } from './matchingSynthesis';
import {
  formatStabilityCircleSummary,
  getStabilityClassificationLabel,
} from './stabilityAnalysis';
import type {
  AmModulationAnalysis,
  ComparisonStatus,
  DsbScModulationAnalysis,
  EngineeringReportComponentEntry,
  EngineeringReportData,
  EngineeringReportImpedanceSummary,
  EvaluatedMeasurement,
  ExtendedSignalMetrics,
  FilterPerformanceAnalysis,
  FilterToneMeasurement,
  FmModulationAnalysis,
  FrequencyDomainAnalysis,
  HarmonicDistortionResult,
  LinkPerformanceAnalysis,
  MeasurementDefinition,
  MeasurementQuality,
  ModulationAnalysisResult,
  NodePerformanceAnalysis,
  SpectralTonePeak,
  SsbModulationAnalysis,
  TheoreticalComparison,
} from '../../types/virtualLabMeasurements';
import type {
  ComponentNodeOutput,
  NumericalSignal,
  SignalSpectrum,
  VirtualLabSimulationResult,
} from '../../types/virtualLabSimulation';
import {
  computeImpedanceMatching,
  computePhysicalPower,
  computeTheveninTransfer,
  resolveNodeImpedanceContext,
} from './impedanceModel';
import {
  computeHilbertSamples,
  computeSampleStats,
  computeSingleSidedSpectrum,
} from './numericalEngine';
import { estimateNoiseFloorDb } from './realtimeController';

// ── Reusable Unit, Ratio & dB Helpers ────────────────────────────────

/** Voltage amplitude / RMS ratio to decibels: 20 log10(V_out / V_in). */
export function voltageRatioToDb(ratio: number, floorRatio = 1e-9): number {
  return 20 * Math.log10(Math.max(Math.abs(ratio), floorRatio));
}

/** Power ratio to decibels: 10 log10(P_out / P_in). */
export function powerRatioToDb(ratio: number, floorRatio = 1e-12): number {
  return 10 * Math.log10(Math.max(Math.abs(ratio), floorRatio));
}

/**
 * Computes signal power from RMS voltage.
 * Never assumes an implicit impedance (e.g. 50 Ω or 1 Ω):
 * - When `referenceImpedanceOhm` is omitted/null, returns normalized mean-square power in V².
 * - When explicitly provided (> 0), returns physical power in W = V_rms² / R.
 */
export function computeSignalPower(
  rmsV: number,
  referenceImpedanceOhm: number | null = null
): { value: number; unit: 'V²' | 'W'; isNormalized: boolean } {
  const meanSquare = rmsV * rmsV;
  if (
    referenceImpedanceOhm !== null &&
    Number.isFinite(referenceImpedanceOhm) &&
    referenceImpedanceOhm > 0
  ) {
    return {
      value: meanSquare / referenceImpedanceOhm,
      unit: 'W',
      isNormalized: false,
    };
  }
  return {
    value: meanSquare,
    unit: 'V²',
    isNormalized: true,
  };
}

/**
 * Computes SNR in dB from signal power and noise power (10 log10(Ps / Pn)).
 * Returns null if noise power is non-positive or signal power is invalid.
 */
export function computeSnrDb(signalPowerV2: number, noisePowerV2: number): number | null {
  if (!Number.isFinite(signalPowerV2) || !Number.isFinite(noisePowerV2)) return null;
  if (signalPowerV2 < 0 || noisePowerV2 <= 1e-15) return null;
  if (signalPowerV2 <= 1e-15) return -120;
  return 10 * Math.log10(signalPowerV2 / noisePowerV2);
}

// ── Measurement Definition Catalog (UI-Independent Metadata) ─────────

export const MEASUREMENT_DEFINITIONS: Record<string, MeasurementDefinition> = {
  'peak-amplitude': {
    id: 'peak-amplitude',
    displayName: 'Peak Amplitude',
    category: 'signal',
    formula: 'V_pk = max |x[n]|',
    unit: 'V',
    requiredInputs: ['Time-domain voltage samples x[n]'],
    applicableTechniques: ['All analog signals'],
    validityConditions: 'Non-empty finite sample buffer.',
    limitations: 'Sensitive to single-sample noise spikes and turn-on transients.',
  },
  'peak-to-peak': {
    id: 'peak-to-peak',
    displayName: 'Peak-to-Peak Amplitude',
    category: 'signal',
    formula: 'V_pp = max(x[n]) − min(x[n])',
    unit: 'Vpp',
    requiredInputs: ['Time-domain voltage samples x[n]'],
    applicableTechniques: ['All analog signals'],
    validityConditions: 'Non-empty finite sample buffer.',
    limitations: 'Includes any DC offset and transient overshoot.',
  },
  'rms-voltage': {
    id: 'rms-voltage',
    displayName: 'RMS Voltage',
    category: 'signal',
    formula: 'V_rms = √((1/N) Σ x[n]²)',
    unit: 'Vrms',
    requiredInputs: ['Time-domain voltage samples x[n]'],
    applicableTechniques: ['All analog signals'],
    validityConditions: 'Representative when buffer spans multiple signal periods.',
    limitations: 'Non-integer cycles cause slight window-edge bias.',
  },
  'average-value': {
    id: 'average-value',
    displayName: 'Average Value (DC Mean)',
    category: 'signal',
    formula: 'μ_x = (1/N) Σ x[n]',
    unit: 'V',
    requiredInputs: ['Time-domain voltage samples x[n]'],
    applicableTechniques: ['All analog signals'],
    validityConditions: 'Representative over integer cycles of periodic signals.',
    limitations: 'Non-integer cycles leave residual fractional-period bias.',
  },
  'dc-offset': {
    id: 'dc-offset',
    displayName: 'DC Offset',
    category: 'signal',
    formula: 'V_dc = mean(x[n])',
    unit: 'V',
    requiredInputs: ['Time-domain voltage samples x[n]'],
    applicableTechniques: ['Baseband', 'Envelope detection', 'AM'],
    validityConditions: 'Finite buffer spanning multiple cycles.',
    limitations: 'Equals arithmetic mean; residual AC cycles introduce small error.',
  },
  'signal-power': {
    id: 'signal-power',
    displayName: 'Normalized Signal Power',
    category: 'signal',
    formula: 'P_norm = (1/N) Σ x[n]² (no load impedance assumed)',
    unit: 'V²',
    requiredInputs: ['Time-domain voltage samples x[n]'],
    applicableTechniques: ['All analog signals'],
    validityConditions: 'Impedance is not configured; divide by R (Ω) for Watts.',
    limitations: 'Normalized mean-square power only—cannot be read directly as Watts or dBm.',
  },
  'level-dbv': {
    id: 'level-dbv',
    displayName: 'Voltage Level (dBV)',
    category: 'signal',
    formula: 'L = 20 log₁₀(V_rms / 1 Vrms)',
    unit: 'dBV',
    requiredInputs: ['RMS voltage'],
    applicableTechniques: ['All analog signals'],
    validityConditions: 'V_rms > 0.',
    limitations: 'Voltage ratio referenced to 1 Vrms; not dBm unless R is specified.',
  },
  'noise-power': {
    id: 'noise-power',
    displayName: 'Noise Power',
    category: 'signal',
    formula: 'P_n = (1/N) Σ n[n]² (normalized)',
    unit: 'V²',
    requiredInputs: ['Channel injected noise metadata or reference subtraction'],
    applicableTechniques: ['AWGN Channel', 'SNR Analysis'],
    validityConditions: 'Known injected noise variance or aligned clean reference.',
    limitations: 'Stochastic finite-sample estimate fluctuates with seed and N.',
  },
  'snr-db': {
    id: 'snr-db',
    displayName: 'Signal-to-Noise Ratio (SNR)',
    category: 'signal',
    formula: 'SNR = 10 log₁₀(P_s / P_n)',
    unit: 'dB',
    requiredInputs: ['Signal power P_s', 'Noise power P_n'],
    applicableTechniques: ['AWGN Channel', 'Receiver link analysis'],
    validityConditions: 'P_n > 0 and broadband power ratio definition.',
    limitations: 'Uses power ratio (10 log₁₀), distinct from voltage ratio (20 log₁₀).',
  },
  'dominant-freq': {
    id: 'dominant-freq',
    displayName: 'Dominant AC Frequency',
    category: 'spectrum',
    formula: 'argmax_{k>0} |X[k]|',
    unit: 'Hz',
    requiredInputs: ['Single-sided FFT spectrum'],
    applicableTechniques: ['All analog signals'],
    validityConditions: 'Resolution limited to ±Δf/2 = ±fs/(2N).',
    limitations: 'Spectral leakage and window main-lobe width limit close-tone precision.',
  },
  'occupied-bw': {
    id: 'occupied-bw',
    displayName: 'Occupied Bandwidth (99%)',
    category: 'spectrum',
    formula: 'f_{99.5%} − f_{0.5%} of cumulative AC bin power',
    unit: 'Hz',
    requiredInputs: ['Single-sided FFT spectrum'],
    applicableTechniques: ['AM', 'DSB-SC', 'SSB', 'FM', 'PM'],
    validityConditions: 'Signal occupies frequencies well below Nyquist (fs/2).',
    limitations: 'Broadband noise inflates 99% power integration span.',
  },
  'noise-floor': {
    id: 'noise-floor',
    displayName: 'Estimated Noise Floor',
    category: 'spectrum',
    formula: 'median_{k>0} (20 log₁₀ |X[k]|)',
    unit: 'dBV',
    requiredInputs: ['Single-sided FFT spectrum'],
    applicableTechniques: ['AWGN Channel', 'Spectral analysis'],
    validityConditions: 'Sparse discrete tones over flat broadband floor.',
    limitations: 'Per-bin FFT noise floor depends on FFT size N and window ENBW.',
  },
  thd: {
    id: 'thd',
    displayName: 'Total Harmonic Distortion (THD)',
    category: 'spectrum',
    formula: 'THD = (√(Σ_{h=2..5} V_h²) / V_1) × 100%',
    unit: '%',
    requiredInputs: ['Single-sided FFT spectrum with clean fundamental'],
    applicableTechniques: ['Baseband tones', 'Nonlinear/envelope stages'],
    validityConditions: 'At least 2nd harmonic lies below Nyquist (fs/2).',
    limitations: 'Not meaningful for multi-tone, broadband, or modulated RF spectra.',
  },
  'am-mod-index': {
    id: 'am-mod-index',
    displayName: 'AM Modulation Index (μ)',
    category: 'modulation',
    formula: 'μ = (V_USB + V_LSB) / V_c (single-tone) or (E_max − E_min)/(E_max + E_min)',
    unit: '—',
    requiredInputs: ['AM passband waveform', 'FFT spectrum', 'Carrier frequency'],
    applicableTechniques: ['Conventional AM (DSB-LC)'],
    validityConditions: 'Carrier present; μ ≤ 1 avoids envelope polarity reversal.',
    limitations: 'Sideband formula assumes single-tone sinusoidal message.',
  },
  'am-carrier-power': {
    id: 'am-carrier-power',
    displayName: 'AM Carrier Power',
    category: 'modulation',
    formula: 'P_c = V_c² / 2 (normalized)',
    unit: 'V²',
    requiredInputs: ['FFT carrier peak V_c'],
    applicableTechniques: ['Conventional AM (DSB-LC)'],
    validityConditions: 'Resolved carrier bin in single-sided FFT.',
    limitations: 'Window leakage slightly spreads peak energy across adjacent bins.',
  },
  'am-sideband-power': {
    id: 'am-sideband-power',
    displayName: 'AM Total Sideband Power',
    category: 'modulation',
    formula: 'P_sb = P_USB + P_LSB = (V_USB² + V_LSB²) / 2',
    unit: 'V²',
    requiredInputs: ['FFT sideband peaks V_USB, V_LSB'],
    applicableTechniques: ['Conventional AM (DSB-LC)'],
    validityConditions: 'Sidebands resolved cleanly from carrier (f_m > 2·RBW).',
    limitations: 'Normalized power (V²); does not assume 50 Ω load.',
  },
  'am-total-power': {
    id: 'am-total-power',
    displayName: 'AM Total Transmitted Power',
    category: 'modulation',
    formula: 'P_t = P_c + P_USB + P_LSB = P_c (1 + μ²/2)',
    unit: 'V²',
    requiredInputs: ['Carrier and sideband powers'],
    applicableTechniques: ['Conventional AM (DSB-LC)'],
    validityConditions: 'Single-tone AM with resolved carrier and sidebands.',
    limitations: 'Normalized power (V²).',
  },
  'dsb-carrier-suppression': {
    id: 'dsb-carrier-suppression',
    displayName: 'DSB-SC Carrier Suppression',
    category: 'modulation',
    formula: 'CS = 10 log₁₀(P_sb / P_c,res)',
    unit: 'dB',
    requiredInputs: ['DSB-SC FFT spectrum', 'Nominal carrier frequency'],
    applicableTechniques: ['DSB-SC'],
    validityConditions: 'Carrier bin resolved from sidebands.',
    limitations: 'Spectral leakage sets a numerical floor even for an ideal multiplier.',
  },
  'ssb-rejection': {
    id: 'ssb-rejection',
    displayName: 'SSB Unwanted-Sideband Rejection',
    category: 'modulation',
    formula: 'ISR = 10 log₁₀(P_desired / P_unwanted)',
    unit: 'dB',
    requiredInputs: ['SSB FFT spectrum', 'Carrier frequency', 'Target sideband'],
    applicableTechniques: ['SSB (USB / LSB)'],
    validityConditions: 'Balanced sideband offset resolved from carrier.',
    limitations: 'Hilbert edge ripple or finite FFT leakage bounds measured rejection.',
  },
  'fm-deviation': {
    id: 'fm-deviation',
    displayName: 'FM Peak Frequency Deviation (Δf)',
    category: 'modulation',
    formula: 'Δf = max |f_inst(t) − f_c| via analytic Hilbert phase derivative',
    unit: 'Hz',
    requiredInputs: ['FM passband samples', 'Carrier frequency'],
    applicableTechniques: ['Frequency Modulation (FM)'],
    validityConditions: 'Narrow-to-moderate deviation within Nyquist; interior samples used.',
    limitations: 'Edge transients skipped (5% each end); noise amplifies phase derivative.',
  },
  'fm-carson-bw': {
    id: 'fm-carson-bw',
    displayName: "Carson's Rule Bandwidth",
    category: 'modulation',
    formula: 'BW_C = 2 (Δf + f_m)',
    unit: 'Hz',
    requiredInputs: ['Peak frequency deviation Δf', 'Message frequency f_m'],
    applicableTechniques: ['Frequency Modulation (FM)'],
    validityConditions: 'Approximates bandwidth containing ~98% of FM signal power.',
    limitations: 'Rule of thumb; actual Bessel sideband cutoff depends on modulation index β.',
  },
  'fm-envelope-ripple': {
    id: 'fm-envelope-ripple',
    displayName: 'FM Envelope Ripple (CV)',
    category: 'modulation',
    formula: 'CV = (std(|z[n]|) / mean(|z[n]|)) × 100%',
    unit: '%',
    requiredInputs: ['Analytic FM signal via Hilbert transform'],
    applicableTechniques: ['Frequency Modulation (FM)', 'Phase Modulation (PM)'],
    validityConditions: 'Evaluated on interior 90% of samples to avoid FFT boundary ripple.',
    limitations: 'Ideal noiseless FM has ~0% ripple; AWGN or band-limiting increases ripple.',
  },
  'link-gain-db': {
    id: 'link-gain-db',
    displayName: 'Stage Voltage Gain',
    category: 'link',
    formula: 'G_v = 20 log₁₀(V_out,rms / V_in,rms)',
    unit: 'dB',
    requiredInputs: ['Aligned input and output RMS voltages'],
    applicableTechniques: ['Amplifier', 'Attenuator', 'Filter', 'Channel'],
    validityConditions: 'Identical sampling rates; propagation delay aligned.',
    limitations: 'Voltage ratio (20 log₁₀). Equal to power dB only for equal impedances.',
  },
  'link-attenuation-db': {
    id: 'link-attenuation-db',
    displayName: 'Signal Attenuation',
    category: 'link',
    formula: 'A = −20 log₁₀(V_out,rms / V_in,rms)',
    unit: 'dB',
    requiredInputs: ['Aligned input and output RMS voltages'],
    applicableTechniques: ['Attenuator', 'Filter', 'Channel'],
    validityConditions: 'Identical sampling rates; positive value denotes loss.',
    limitations: 'For noisy outputs, total RMS includes added noise power.',
  },
  'link-power-ratio-db': {
    id: 'link-power-ratio-db',
    displayName: 'Normalized Power Ratio',
    category: 'link',
    formula: 'G_p = 10 log₁₀(P_out / P_in)',
    unit: 'dB',
    requiredInputs: ['Aligned input and output normalized powers (V²)'],
    applicableTechniques: ['All two-port stages'],
    validityConditions: 'Assumes identical reference impedance at input and output.',
    limitations: 'Without explicit impedance, absolute Watts cannot be determined.',
  },
  'link-snr-delta': {
    id: 'link-snr-delta',
    displayName: 'SNR Change Across Stage',
    category: 'link',
    formula: 'ΔSNR = SNR_out − SNR_in',
    unit: 'dB',
    requiredInputs: ['Input SNR', 'Output SNR'],
    applicableTechniques: ['AWGN Channel', 'Filter noise rejection'],
    validityConditions: 'Both input and output SNR must be estimable.',
    limitations: 'Reference input without injected noise reports unavailable input SNR.',
  },
  'filter-passband-atten': {
    id: 'filter-passband-atten',
    displayName: 'Filter Passband Attenuation',
    category: 'filter',
    formula: 'A_pass = −20 log₁₀(|Y(f_p)| / |X(f_p)|)',
    unit: 'dB',
    requiredInputs: ['Filter input and output FFT spectra'],
    applicableTechniques: ['Low-pass filter', 'Band-pass filter'],
    validityConditions: 'Input contains measurable tone inside filter passband.',
    limitations: 'FFT windowing and causal filter start-up slightly affect tone ratio.',
  },
  'filter-stopband-atten': {
    id: 'filter-stopband-atten',
    displayName: 'Filter Stopband Attenuation',
    category: 'filter',
    formula: 'A_stop = −20 log₁₀(|Y(f_s)| / |X(f_s)|)',
    unit: 'dB',
    requiredInputs: ['Filter input and output FFT spectra'],
    applicableTechniques: ['Low-pass filter', 'Band-pass filter'],
    validityConditions: 'Input contains measurable tone inside filter stopband.',
    limitations: 'Dynamic range bounded by FFT leakage floor and floating-point precision.',
  },
  'physical-power-w': {
    id: 'physical-power-w',
    displayName: 'Physical Power (W)',
    category: 'physical-power',
    formula: 'P = V_rms² / R = I_rms² · R',
    unit: 'W',
    requiredInputs: ['RMS voltage V_rms', 'Configured positive resistance R (Ω)'],
    applicableTechniques: ['Resistive load', 'Reference impedance measurement'],
    validityConditions: 'Requires explicit positive real resistance R > 0 Ω; never assumes 50 Ω.',
    limitations: 'Assumes purely resistive, frequency-independent impedance (X = 0).',
  },
  'power-dbm': {
    id: 'power-dbm',
    displayName: 'Physical Power Level (dBm)',
    category: 'physical-power',
    formula: 'P_dBm = 10 log₁₀(P / 1 mW)',
    unit: 'dBm',
    requiredInputs: ['Physical power P > 0 W'],
    applicableTechniques: ['RF / audio resistive power level'],
    validityConditions: 'Requires explicit positive resistance R > 0 Ω and nonzero signal power.',
    limitations: 'Zero signal power corresponds to −∞ dBm and is reported as unavailable.',
  },
  'power-dbw': {
    id: 'power-dbw',
    displayName: 'Physical Power Level (dBW)',
    category: 'physical-power',
    formula: 'P_dBW = 10 log₁₀(P / 1 W)',
    unit: 'dBW',
    requiredInputs: ['Physical power P > 0 W'],
    applicableTechniques: ['Link budget / transmitter power level'],
    validityConditions: 'Requires explicit positive resistance R > 0 Ω and nonzero signal power.',
    limitations: 'Zero signal power corresponds to −∞ dBW and is reported as unavailable.',
  },
  'rms-current': {
    id: 'rms-current',
    displayName: 'RMS Load Current',
    category: 'voltage-current',
    formula: 'I_rms = V_rms / R',
    unit: 'A',
    requiredInputs: ['RMS voltage V_rms', 'Configured positive resistance R (Ω)'],
    applicableTechniques: ['Ohmic resistive load'],
    validityConditions: 'Requires explicit positive real resistance R > 0 Ω.',
    limitations: 'Assumes purely resistive, linear load without reactive phase shift.',
  },
  'source-impedance': {
    id: 'source-impedance',
    displayName: 'Source Resistance (R_S)',
    category: 'impedance',
    formula: 'Configured Thevenin output resistance',
    unit: 'Ω',
    requiredInputs: ['Source/port resistance parameter'],
    applicableTechniques: ['Signal sources', 'Amplifier/channel outputs'],
    validityConditions: 'Strictly positive real resistance (R_S > 0 Ω).',
    limitations: 'Real, frequency-independent resistance only (reactance X = 0).',
  },
  'load-impedance': {
    id: 'load-impedance',
    displayName: 'Load Resistance (R_L)',
    category: 'impedance',
    formula: 'Configured termination resistance',
    unit: 'Ω',
    requiredInputs: ['Input/load resistance parameter'],
    applicableTechniques: ['Channels', 'Instruments', 'Resistive terminations'],
    validityConditions: 'Strictly positive real resistance (R_L > 0 Ω).',
    limitations: 'Real, frequency-independent resistance only (reactance X = 0).',
  },
  'reference-impedance': {
    id: 'reference-impedance',
    displayName: 'Reference Impedance (R_0)',
    category: 'impedance',
    formula: 'Configured measurement reference resistance',
    unit: 'Ω',
    requiredInputs: ['Reference resistance parameter'],
    applicableTechniques: ['Instruments', 'dBm/dBW power and matching reference'],
    validityConditions: 'Strictly positive real resistance (R_0 > 0 Ω).',
    limitations: 'Real, frequency-independent resistance only (reactance X = 0).',
  },
  'thevenin-load-voltage': {
    id: 'thevenin-load-voltage',
    displayName: 'Thevenin Load Voltage (V_L)',
    category: 'voltage-current',
    formula: 'V_L = V_S · R_L / (R_S + R_L)',
    unit: 'Vrms',
    requiredInputs: ['Open-circuit V_S (RMS)', 'Source R_S (Ω)', 'Load R_L (Ω)'],
    applicableTechniques: ['Resistive source-load divider'],
    validityConditions: 'Analytical overlay; solver waveforms remain ideal open-circuit.',
    limitations: 'Applies to single resistive source-to-load stage with no reactance.',
  },
  'thevenin-load-power': {
    id: 'thevenin-load-power',
    displayName: 'Thevenin Load Power (P_L)',
    category: 'physical-power',
    formula: 'P_L = V_L² / R_L (max V_S² / 4R_S at R_L = R_S)',
    unit: 'W',
    requiredInputs: ['Open-circuit V_S (RMS)', 'Source R_S (Ω)', 'Load R_L (Ω)'],
    applicableTechniques: ['Maximum power transfer analysis'],
    validityConditions: 'Both R_S > 0 Ω and R_L > 0 Ω must be configured.',
    limitations: 'Assumes real resistive source and load; no complex conjugate matching.',
  },
  'reflection-coefficient': {
    id: 'reflection-coefficient',
    displayName: 'Reflection Coefficient (Γ)',
    category: 'matching',
    formula: 'Γ = (R_L − R_0) / (R_L + R_0)',
    unit: '—',
    requiredInputs: ['Reference R_0 (Ω)', 'Load R_L (Ω)'],
    applicableTechniques: ['Simplified real-resistance matching'],
    validityConditions: 'Both R_0 > 0 Ω and R_L > 0 Ω configured; X = 0 assumed.',
    limitations: 'Scalar real Γ only; does not represent complex phase or SWR across frequency.',
  },
  'return-loss': {
    id: 'return-loss',
    displayName: 'Return Loss (RL)',
    category: 'matching',
    formula: 'RL = −20 log₁₀|Γ|',
    unit: 'dB',
    requiredInputs: ['Reflection coefficient magnitude |Γ|'],
    applicableTechniques: ['Simplified real-resistance matching'],
    validityConditions: 'Perfect match (|Γ| = 0) yields ∞ dB.',
    limitations: 'Valid only for ideal frequency-independent real resistances.',
  },
  'mismatch-loss': {
    id: 'mismatch-loss',
    displayName: 'Mismatch Loss (ML)',
    category: 'matching',
    formula: 'ML = −10 log₁₀(1 − |Γ|²)',
    unit: 'dB',
    requiredInputs: ['Reflection coefficient magnitude |Γ|'],
    applicableTechniques: ['Simplified real-resistance matching'],
    validityConditions: 'Perfect match (|Γ| = 0) yields 0 dB mismatch loss.',
    limitations: 'Valid only for ideal frequency-independent real resistances.',
  },
};

// ── Reusable Signal Core Statistics ──────────────────────────────────

export function computeExtendedSignalMetrics(
  signal: NumericalSignal,
  referenceImpedanceOhm: number | null = null
): ExtendedSignalMetrics {
  const stats = computeSampleStats(signal.samples);
  const power = computeSignalPower(stats.rms, referenceImpedanceOhm);
  const levelDbv = voltageRatioToDb(stats.rms, 1e-6);
  const crestFactor = stats.rms > 1e-9 ? stats.peakAmplitude / stats.rms : null;
  const noisePowerV2 =
    signal.metadata.injectedNoisePower !== undefined &&
    Number.isFinite(signal.metadata.injectedNoisePower)
      ? signal.metadata.injectedNoisePower
      : null;
  const snrDb =
    signal.metadata.snrDbActual !== undefined &&
    Number.isFinite(signal.metadata.snrDbActual)
      ? signal.metadata.snrDbActual
      : null;

  return {
    sampleCount: signal.sampleCount,
    sampleRateHz: signal.sampleRateHz,
    durationSec: signal.durationSec,
    peakAmplitudeV: stats.peakAmplitude,
    minV: stats.minSample,
    maxV: stats.maxSample,
    peakToPeakV: stats.maxSample - stats.minSample,
    averageValueV: stats.dcOffset,
    dcOffsetV: stats.dcOffset,
    rmsV: stats.rms,
    normalizedPowerV2: stats.power,
    physicalPowerW: power.isNormalized ? null : power.value,
    referenceImpedanceOhm: power.isNormalized ? null : referenceImpedanceOhm,
    levelDbv,
    crestFactor,
    noisePowerV2,
    snrDb,
  };
}

// ── Reusable Theoretical Comparison Evaluator ────────────────────────

export function evaluateComparison(params: {
  id: string;
  label: string;
  category: TheoreticalComparison['category'];
  unit: string;
  formula: string;
  theoreticalValue: number | null;
  measuredValue: number | null;
  toleranceAbs: number;
  toleranceRel?: number;
  explanation: string;
}): TheoreticalComparison {
  const theory =
    params.theoreticalValue !== null && Number.isFinite(params.theoreticalValue)
      ? params.theoreticalValue
      : null;
  const measured =
    params.measuredValue !== null && Number.isFinite(params.measuredValue)
      ? params.measuredValue
      : null;
  const toleranceRel = params.toleranceRel ?? 0;

  if (theory === null || measured === null) {
    return {
      id: params.id,
      label: params.label,
      category: params.category,
      unit: params.unit,
      formula: params.formula,
      theoreticalValue: theory,
      measuredValue: measured,
      absoluteDiff: null,
      relativeErrorPct: null,
      toleranceAbs: params.toleranceAbs,
      toleranceRel,
      status: 'unavailable',
      explanation: params.explanation,
    };
  }

  const absoluteDiff = measured - theory;
  const absDelta = Math.abs(absoluteDiff);
  const relativeErrorPct =
    Math.abs(theory) > 1e-6 ? (absDelta / Math.abs(theory)) * 100 : null;
  const allowed = Math.max(params.toleranceAbs, toleranceRel * Math.abs(theory));
  const status: ComparisonStatus = absDelta <= allowed ? 'match' : 'deviation';

  return {
    id: params.id,
    label: params.label,
    category: params.category,
    unit: params.unit,
    formula: params.formula,
    theoreticalValue: theory,
    measuredValue: measured,
    absoluteDiff,
    relativeErrorPct,
    toleranceAbs: params.toleranceAbs,
    toleranceRel,
    status,
    explanation: params.explanation,
  };
}

// ── Frequency-Domain Helper Utilities ────────────────────────────────

function findPeakInRange(
  spectrum: SignalSpectrum,
  minHz: number,
  maxHz: number
): { freqHz: number; ampV: number; magDbv: number } {
  let bestAmp = 0;
  let bestFreq = 0;
  let bestDb = -120;
  for (let i = 1; i < spectrum.freqs.length; i++) {
    const f = spectrum.freqs[i];
    if (f < minHz || f > maxHz) continue;
    if (spectrum.magLinear[i] > bestAmp) {
      bestAmp = spectrum.magLinear[i];
      bestFreq = f;
      bestDb = spectrum.magDb[i];
    }
  }
  return { freqHz: bestFreq, ampV: bestAmp, magDbv: bestDb };
}

function estimateHarmonicDistortion(
  spectrum: SignalSpectrum,
  isModulated: boolean
): HarmonicDistortionResult {
  const f1 = spectrum.peakFreqHz;
  const v1 = spectrum.peakLinear;
  if (isModulated) {
    return {
      fundamentalFreqHz: f1,
      fundamentalAmpV: v1,
      harmonicsFound: [],
      thdPercent: 0,
      thdDb: null,
      isMeaningful: false,
      reason: 'THD is defined for single-tone baseband/carrier paths, not modulated passband spectra.',
    };
  }
  if (f1 < spectrum.dfHz * 3 || v1 < 1e-4) {
    return {
      fundamentalFreqHz: f1,
      fundamentalAmpV: v1,
      harmonicsFound: [],
      thdPercent: 0,
      thdDb: null,
      isMeaningful: false,
      reason: 'No sufficiently strong AC fundamental tone above DC bin.',
    };
  }
  if (f1 * 2 >= spectrum.nyquistHz) {
    return {
      fundamentalFreqHz: f1,
      fundamentalAmpV: v1,
      harmonicsFound: [],
      thdPercent: 0,
      thdDb: null,
      isMeaningful: false,
      reason: `2nd harmonic (${(f1 * 2).toFixed(0)} Hz) exceeds Nyquist (${spectrum.nyquistHz} Hz).`,
    };
  }

  const tolHz = Math.max(spectrum.rbwHz * 1.2, spectrum.dfHz * 1.5);
  const harmonicsFound: HarmonicDistortionResult['harmonicsFound'] = [];
  let sumSq = 0;

  for (let order = 2; order <= 5; order++) {
    const targetHz = f1 * order;
    if (targetHz >= spectrum.nyquistHz - tolHz) break;
    const peak = findPeakInRange(spectrum, targetHz - tolHz, targetHz + tolHz);
    harmonicsFound.push({ order, freqHz: peak.freqHz || targetHz, amplitudePeakV: peak.ampV });
    sumSq += peak.ampV * peak.ampV;
  }

  const ratio = Math.sqrt(sumSq) / v1;
  return {
    fundamentalFreqHz: f1,
    fundamentalAmpV: v1,
    harmonicsFound,
    thdPercent: ratio * 100,
    thdDb: ratio > 1e-9 ? voltageRatioToDb(ratio) : -180,
    isMeaningful: harmonicsFound.length > 0,
  };
}

export function analyzeFrequencyDomain(
  signal: NumericalSignal,
  spectrum: SignalSpectrum,
  options?: { nominalCarrierHz?: number; isModulated?: boolean }
): FrequencyDomainAnalysis {
  const warnings: string[] = [];
  const noiseFloorDbv = estimateNoiseFloorDb(spectrum);
  const dfHz = spectrum.dfHz;
  const rbwHz = spectrum.rbwHz;

  let resolutionQuality: MeasurementQuality = 'precise';
  if (dfHz > 16) {
    resolutionQuality = 'approximate';
    warnings.push(
      `Coarse FFT bin spacing (Δf = ${dfHz.toFixed(2)} Hz); tone frequencies carry ±${(dfHz / 2).toFixed(1)} Hz uncertainty.`
    );
  } else if (dfHz > 6) {
    warnings.push(
      `Finite FFT resolution: Δf = ${dfHz.toFixed(2)} Hz, window RBW = ${rbwHz.toFixed(2)} Hz (${spectrum.windowFunction}).`
    );
  }

  // Check spectral leakage heuristic: non-integer cycles of dominant tone inside buffer
  if (spectrum.peakFreqHz > 0) {
    const cycles = spectrum.peakFreqHz * signal.durationSec;
    const frac = Math.abs(cycles - Math.round(cycles));
    if (frac > 0.08) {
      warnings.push(
        `Dominant tone (${spectrum.peakFreqHz.toFixed(1)} Hz) spans ~${cycles.toFixed(2)} cycles in the capture buffer; mild spectral leakage expected.`
      );
      if (spectrum.windowFunction === 'rectangular') {
        resolutionQuality = 'approximate';
      }
    }
  }

  const nominalCarrier = options?.nominalCarrierHz ?? signal.metadata.nominalCarrierHz;
  let detectedCarrierHz: number | null = null;
  let detectedCarrierAmpV: number | null = null;
  const sidebands: SpectralTonePeak[] = [];

  if (nominalCarrier && nominalCarrier > 0 && nominalCarrier < spectrum.nyquistHz) {
    const searchTol = Math.max(dfHz * 2, rbwHz * 1.5);
    const carrierPeak = findPeakInRange(
      spectrum,
      Math.max(dfHz, nominalCarrier - searchTol),
      Math.min(spectrum.nyquistHz - dfHz, nominalCarrier + searchTol)
    );
    detectedCarrierHz = carrierPeak.freqHz || nominalCarrier;
    detectedCarrierAmpV = carrierPeak.ampV;

    // Identify strongest LSB and USB peaks outside the carrier main lobe
    const guardHz = Math.max(dfHz * 2.5, rbwHz * 2);
    const spanSearchHz = Math.min(nominalCarrier * 0.8, 1200);
    const lsbPeak = findPeakInRange(
      spectrum,
      Math.max(dfHz, nominalCarrier - spanSearchHz),
      Math.max(dfHz, nominalCarrier - guardHz)
    );
    const usbPeak = findPeakInRange(
      spectrum,
      Math.min(spectrum.nyquistHz - dfHz, nominalCarrier + guardHz),
      Math.min(spectrum.nyquistHz - dfHz, nominalCarrier + spanSearchHz)
    );

    const floorLin = Math.pow(10, Math.min(noiseFloorDbv + 12, -10) / 20);
    if (lsbPeak.ampV > floorLin) {
      sidebands.push({
        role: 'lsb',
        freqHz: lsbPeak.freqHz,
        amplitudePeakV: lsbPeak.ampV,
        magnitudeDbv: lsbPeak.magDbv,
        powerV2: (lsbPeak.ampV * lsbPeak.ampV) / 2,
        resolutionUncertaintyHz: dfHz / 2,
      });
    }
    if (usbPeak.ampV > floorLin) {
      sidebands.push({
        role: 'usb',
        freqHz: usbPeak.freqHz,
        amplitudePeakV: usbPeak.ampV,
        magnitudeDbv: usbPeak.magDbv,
        powerV2: (usbPeak.ampV * usbPeak.ampV) / 2,
        resolutionUncertaintyHz: dfHz / 2,
      });
    }
  } else if (spectrum.peakFreqHz > 0) {
    detectedCarrierHz = spectrum.peakFreqHz;
    detectedCarrierAmpV = spectrum.peakLinear;
  }

  const harmonicDistortion = estimateHarmonicDistortion(
    spectrum,
    Boolean(options?.isModulated || (nominalCarrier && nominalCarrier > 0))
  );

  return {
    dfHz,
    rbwHz,
    nyquistHz: spectrum.nyquistHz,
    fftSize: spectrum.fftSize,
    windowFunction: spectrum.windowFunction,
    detectedCarrierHz,
    detectedCarrierAmpV,
    sidebands,
    occupiedBandwidthHz: spectrum.occupiedBandwidthHz,
    noiseFloorDbv,
    resolutionQuality,
    harmonicDistortion,
    warnings,
  };
}

// ── Modulation Analyzers ─────────────────────────────────────────────

export function analyzeAmModulation(
  signal: NumericalSignal,
  spectrum: SignalSpectrum,
  component: VirtualComponentInstance
): AmModulationAnalysis {
  const warnings: string[] = [];
  const fc =
    signal.metadata.nominalCarrierHz ?? readNumericParam(component.params, 'carrierFreqHz', 1000);
  const muConfigured = readNumericParam(component.params, 'modulationIndex', 0.5);
  const injectCarrier = readBooleanParam(component.params, 'injectCarrier', true);

  const tolHz = Math.max(spectrum.dfHz * 2, spectrum.rbwHz * 1.5);
  const carrierAmp = sampleSpectrumPeakAt(spectrum.freqs, spectrum.magLinear, fc, tolHz);
  const guardHz = Math.max(spectrum.dfHz * 2.5, spectrum.rbwHz * 2);
  const spanHz = Math.min(fc * 0.75, 1000);
  const lsb = findPeakInRange(spectrum, Math.max(spectrum.dfHz, fc - spanHz), Math.max(spectrum.dfHz, fc - guardHz));
  const usb = findPeakInRange(spectrum, Math.min(spectrum.nyquistHz - spectrum.dfHz, fc + guardHz), Math.min(spectrum.nyquistHz - spectrum.dfHz, fc + spanHz));

  const carrierPowerV2 = (carrierAmp * carrierAmp) / 2;
  const usbPowerV2 = (usb.ampV * usb.ampV) / 2;
  const lsbPowerV2 = (lsb.ampV * lsb.ampV) / 2;
  const totalSidebandPowerV2 = usbPowerV2 + lsbPowerV2;
  const totalTransmittedPowerV2 = carrierPowerV2 + totalSidebandPowerV2;

  let muMeasured: number | null = null;
  if (injectCarrier && carrierAmp > 1e-4) {
    muMeasured = (usb.ampV + lsb.ampV) / carrierAmp;
  } else if (!injectCarrier) {
    warnings.push('Carrier injection is disabled (suppressed carrier behaves like DSB-SC).');
  }

  const isOvermodulated =
    injectCarrier && ((muMeasured !== null && muMeasured > 1.02) || muConfigured > 1.0);
  if (isOvermodulated) {
    warnings.push(
      'Overmodulation detected (μ > 1.0): envelope reverses phase and distorts envelope detection.'
    );
  }

  const theoreticalEfficiencyPct =
    injectCarrier ? ((muConfigured * muConfigured) / 2 / (1 + (muConfigured * muConfigured) / 2)) * 100 : 100;
  const measuredEfficiencyPct =
    totalTransmittedPowerV2 > 1e-12
      ? (totalSidebandPowerV2 / totalTransmittedPowerV2) * 100
      : null;

  return {
    scheme: 'conventional-am',
    carrierFreqHz: fc,
    modulationIndexMeasured: muMeasured,
    modulationIndexConfigured: muConfigured,
    isOvermodulated,
    carrierPowerV2,
    usbPowerV2,
    lsbPowerV2,
    totalSidebandPowerV2,
    totalTransmittedPowerV2,
    carrierAmplitudePeakV: carrierAmp,
    usbAmplitudePeakV: usb.ampV,
    lsbAmplitudePeakV: lsb.ampV,
    theoreticalEfficiencyPct,
    measuredEfficiencyPct,
    assumptions:
      'Power values are normalized (V², no impedance assumed). Sideband-sum μ = (V_USB + V_LSB)/V_c and efficiency η assume single-tone sinusoidal modulation.',
    warnings,
  };
}

function maxLagNormalizedCorrelation(
  ref: Float64Array,
  recovered: Float64Array,
  startIdx: number,
  maxLagSamples: number
): number | null {
  const baseLen = Math.min(ref.length, recovered.length) - startIdx - maxLagSamples;
  if (baseLen < 32) return null;

  let refSum = 0;
  for (let i = 0; i < baseLen; i++) refSum += ref[startIdx + i];
  const refMean = refSum / baseLen;
  let refEnergy = 0;
  for (let i = 0; i < baseLen; i++) {
    const d = ref[startIdx + i] - refMean;
    refEnergy += d * d;
  }
  if (refEnergy < 1e-12) return null;

  let bestAbs = -1;
  let bestSigned = 0;
  const step = maxLagSamples > 64 ? 2 : 1;
  for (let lag = 0; lag <= maxLagSamples; lag += step) {
    let recSum = 0;
    for (let i = 0; i < baseLen; i++) recSum += recovered[startIdx + i + lag];
    const recMean = recSum / baseLen;
    let num = 0;
    let recEnergy = 0;
    for (let i = 0; i < baseLen; i++) {
      const da = ref[startIdx + i] - refMean;
      const db = recovered[startIdx + i + lag] - recMean;
      num += da * db;
      recEnergy += db * db;
    }
    if (recEnergy < 1e-12) continue;
    const r = num / Math.sqrt(refEnergy * recEnergy);
    if (Math.abs(r) > bestAbs) {
      bestAbs = Math.abs(r);
      bestSigned = r;
    }
  }
  return bestAbs >= 0 ? bestSigned : null;
}

export function analyzeDsbScModulation(
  signal: NumericalSignal,
  spectrum: SignalSpectrum,
  component: VirtualComponentInstance,
  recoveredOutput?: NumericalSignal | null,
  originalMessage?: NumericalSignal | null
): DsbScModulationAnalysis {
  const warnings: string[] = [];
  const fc =
    signal.metadata.nominalCarrierHz ?? readNumericParam(component.params, 'carrierFreqHz', 1000);
  const tolHz = Math.max(spectrum.dfHz * 1.5, spectrum.rbwHz);
  const residualCarrierAmp = sampleSpectrumPeakAt(spectrum.freqs, spectrum.magLinear, fc, tolHz);
  const guardHz = Math.max(spectrum.dfHz * 2.5, spectrum.rbwHz * 2);
  const spanHz = Math.min(fc * 0.75, 1000);
  const lsb = findPeakInRange(spectrum, Math.max(spectrum.dfHz, fc - spanHz), Math.max(spectrum.dfHz, fc - guardHz));
  const usb = findPeakInRange(spectrum, Math.min(spectrum.nyquistHz - spectrum.dfHz, fc + guardHz), Math.min(spectrum.nyquistHz - spectrum.dfHz, fc + spanHz));

  const residualCarrierPowerV2 = (residualCarrierAmp * residualCarrierAmp) / 2;
  const usbPowerV2 = (usb.ampV * usb.ampV) / 2;
  const lsbPowerV2 = (lsb.ampV * lsb.ampV) / 2;
  const totalSidebandPowerV2 = usbPowerV2 + lsbPowerV2;
  const carrierSuppressionDb =
    totalSidebandPowerV2 > 1e-12
      ? powerRatioToDb(totalSidebandPowerV2 / Math.max(residualCarrierPowerV2, 1e-12))
      : null;

  let coherentRecoveryCorrelation: number | null = null;
  let coherentGainRatio: number | null = null;
  if (recoveredOutput && originalMessage && recoveredOutput.sampleRateHz === originalMessage.sampleRateHz) {
    const skip = Math.floor(Math.min(recoveredOutput.sampleCount, originalMessage.sampleCount) * 0.12);
    // Search up to 25 ms causal delay to compensate for coherent-demodulator LPF group delay
    const maxLag = Math.min(
      Math.floor(Math.min(recoveredOutput.sampleCount, originalMessage.sampleCount) * 0.25),
      Math.round(0.025 * recoveredOutput.sampleRateHz)
    );
    coherentRecoveryCorrelation = maxLagNormalizedCorrelation(
      originalMessage.samples,
      recoveredOutput.samples,
      skip,
      maxLag
    );
    const inStats = computeSampleStats(originalMessage.samples.subarray(skip));
    const outStats = computeSampleStats(recoveredOutput.samples.subarray(skip));
    if (inStats.rms > 1e-6) {
      coherentGainRatio = outStats.rms / inStats.rms;
    }
  } else {
    warnings.push(
      'Connect a coherent demodulator to measure message-recovery correlation and phase-loss quality.'
    );
  }

  if (residualCarrierAmp < 1e-3) {
    warnings.push(
      'Residual carrier lies near the numerical FFT leakage floor; actual suppression may be higher.'
    );
  }

  return {
    scheme: 'dsb-sc',
    carrierFreqHz: fc,
    residualCarrierAmplitudeV: residualCarrierAmp,
    residualCarrierPowerV2,
    usbPowerV2,
    lsbPowerV2,
    totalSidebandPowerV2,
    carrierSuppressionDb,
    coherentRecoveryCorrelation,
    coherentGainRatio,
    assumptions:
      'Power values are normalized (V²). Suppression = 10 log₁₀(P_sb / P_carrier,residual). Recovery correlation skips initial 12% transient and compensates up to 25 ms LPF group delay.',
    warnings,
  };
}

export function analyzeSsbModulation(
  signal: NumericalSignal,
  spectrum: SignalSpectrum,
  component: VirtualComponentInstance
): SsbModulationAnalysis {
  const warnings: string[] = [];
  const fc =
    signal.metadata.nominalCarrierHz ?? readNumericParam(component.params, 'carrierFreqHz', 1000);
  const targetSideband: 'usb' | 'lsb' =
    readStringParam(component.params, 'sideband', 'usb') === 'lsb' ? 'lsb' : 'usb';

  const guardHz = Math.max(spectrum.dfHz * 2.5, spectrum.rbwHz * 2);
  const spanHz = Math.min(fc * 0.75, 1000);
  const lsb = findPeakInRange(spectrum, Math.max(spectrum.dfHz, fc - spanHz), Math.max(spectrum.dfHz, fc - guardHz));
  const usb = findPeakInRange(spectrum, Math.min(spectrum.nyquistHz - spectrum.dfHz, fc + guardHz), Math.min(spectrum.nyquistHz - spectrum.dfHz, fc + spanHz));

  const desired = targetSideband === 'usb' ? usb : lsb;
  const unwanted = targetSideband === 'usb' ? lsb : usb;
  const desiredPowerV2 = (desired.ampV * desired.ampV) / 2;
  const unwantedPowerV2 = (unwanted.ampV * unwanted.ampV) / 2;
  const rejectionDb =
    desiredPowerV2 > 1e-12
      ? powerRatioToDb(desiredPowerV2 / Math.max(unwantedPowerV2, 1e-12))
      : null;

  const method = readStringParam(component.params, 'implementation', 'phasing');
  if (method === 'phasing') {
    warnings.push(
      'Hilbert phasing assumes periodic boundaries; non-integer cycles introduce edge ripple that limits rejection.'
    );
  }
  if (unwanted.ampV < 1e-4) {
    warnings.push(
      'Unwanted sideband is near the numerical noise/leakage floor; rejection reported is a lower bound.'
    );
  }

  return {
    scheme: 'ssb',
    carrierFreqHz: fc,
    targetSideband,
    desiredSidebandPeakV: desired.ampV,
    unwantedSidebandPeakV: unwanted.ampV,
    desiredSidebandPowerV2: desiredPowerV2,
    unwantedSidebandPowerV2: unwantedPowerV2,
    unwantedSidebandRejectionDb: rejectionDb,
    occupiedBandwidthHz: spectrum.occupiedBandwidthHz,
    assumptions:
      'Assumes single- or multi-tone baseband message separated cleanly from carrier by > 2·RBW.',
    warnings,
  };
}

export function analyzeFmModulation(
  signal: NumericalSignal,
  spectrum: SignalSpectrum,
  component: VirtualComponentInstance,
  messageSignal?: NumericalSignal | null
): FmModulationAnalysis {
  const warnings: string[] = [];
  const fc =
    signal.metadata.nominalCarrierHz ?? readNumericParam(component.params, 'carrierFreqHz', 1200);
  const kf = readNumericParam(component.params, 'freqSensitivityHzPerV', 120);

  // Instantaneous envelope and frequency via analytic Hilbert signal
  const hilbert = computeHilbertSamples(signal.samples);
  const n = signal.sampleCount;
  const start = Math.floor(n * 0.05);
  const end = Math.ceil(n * 0.95);
  const fs = signal.sampleRateHz;

  let envSum = 0;
  let envSqSum = 0;
  let envCount = 0;
  const deviations: number[] = [];

  for (let i = start; i < end; i++) {
    const re = signal.samples[i];
    const im = hilbert[i];
    const env = Math.hypot(re, im);
    envSum += env;
    envSqSum += env * env;
    envCount++;

    if (i > start) {
      const prevRe = signal.samples[i - 1];
      const prevIm = hilbert[i - 1];
      const dPhi = Math.atan2(im * prevRe - re * prevIm, re * prevRe + im * prevIm);
      const fInst = (dPhi * fs) / (2 * Math.PI);
      if (Number.isFinite(fInst)) {
        deviations.push(Math.abs(fInst - fc));
      }
    }
  }

  let envelopeRipplePct: number | null = null;
  let isConstantEnvelope = false;
  if (envCount > 0 && envSum > 1e-9) {
    const meanEnv = envSum / envCount;
    const variance = Math.max(0, envSqSum / envCount - meanEnv * meanEnv);
    envelopeRipplePct = (Math.sqrt(variance) / meanEnv) * 100;
    isConstantEnvelope = envelopeRipplePct < 3.0;
  }

  let measuredPeakDeviationHz: number | null = null;
  if (deviations.length > 0) {
    deviations.sort((a, b) => a - b);
    // 98th percentile resists isolated phase-noise spikes while tracking peak Δf accurately
    measuredPeakDeviationHz = deviations[Math.floor(deviations.length * 0.98)];
  }

  const msgPeakV = messageSignal ? messageSignal.metadata.peakAmplitude : null;
  const msgFreqHz = messageSignal?.metadata.dominantFreqHz ?? null;
  const theoreticalPeakDeviationHz = msgPeakV !== null ? kf * msgPeakV : null;

  const refDev = measuredPeakDeviationHz ?? theoreticalPeakDeviationHz;
  const modulationIndexBeta =
    refDev !== null && msgFreqHz && msgFreqHz > 0 ? refDev / msgFreqHz : null;
  const carsonBandwidthHz =
    refDev !== null && msgFreqHz && msgFreqHz > 0 ? 2 * (refDev + msgFreqHz) : null;

  if (carsonBandwidthHz !== null && (fc + carsonBandwidthHz / 2 >= fs / 2 || fc - carsonBandwidthHz / 2 <= 0)) {
    warnings.push(
      `Carson bandwidth (~${Math.round(carsonBandwidthHz)} Hz around ${fc} Hz) approaches DC/Nyquist limits.`
    );
  }
  if (!isConstantEnvelope && envelopeRipplePct !== null) {
    warnings.push(
      `FM envelope ripple is ${envelopeRipplePct.toFixed(1)}% (> 3%); may indicate noise, filtering, or edge artifacts.`
    );
  }

  return {
    scheme: 'fm',
    carrierFreqHz: fc,
    measuredPeakDeviationHz,
    theoreticalPeakDeviationHz,
    modulationIndexBeta,
    carsonBandwidthHz,
    occupiedBandwidthHz: spectrum.occupiedBandwidthHz,
    envelopeRipplePct,
    isConstantEnvelope,
    assumptions:
      'Instantaneous frequency estimated via analytic Hilbert phase difference across interior 90% of samples (5% margin skipped per edge).',
    warnings,
  };
}

// ── Filter Response Analysis ─────────────────────────────────────────

export function analyzeFilterResponse(
  inputSignal: NumericalSignal,
  outputSignal: NumericalSignal,
  filterComp: VirtualComponentInstance
): FilterPerformanceAnalysis {
  const warnings: string[] = [];
  const filterType: 'lowpass' | 'bandpass' =
    filterComp.definitionType === 'bandpass-filter' ? 'bandpass' : 'lowpass';
  const order = Math.max(1, Math.round(readNumericParam(filterComp.params, 'order', 4)));
  const cutoffOrCenterHz =
    filterType === 'lowpass'
      ? readNumericParam(filterComp.params, 'cutoffHz', 600)
      : readNumericParam(filterComp.params, 'centerFreqHz', 1000);
  const bandwidthHz =
    filterType === 'bandpass'
      ? readNumericParam(filterComp.params, 'bandwidthHz', 300)
      : undefined;

  if (inputSignal.sampleRateHz !== outputSignal.sampleRateHz) {
    warnings.push('Incompatible sampling rates between filter input and output.');
    return {
      filterType,
      order,
      cutoffOrCenterHz,
      bandwidthHz,
      passbandAttenuationDb: null,
      stopbandAttenuationDb: null,
      toneMeasurements: [],
      warnings,
    };
  }

  const inSpec = computeSingleSidedSpectrum(inputSignal.samples, inputSignal.sampleRateHz, 'hann');
  const outSpec = computeSingleSidedSpectrum(outputSignal.samples, outputSignal.sampleRateHz, 'hann');
  const noiseFloorDb = estimateNoiseFloorDb(inSpec);
  const thresholdAmp = Math.max(0.05, Math.pow(10, (noiseFloorDb + 20) / 20));

  // Identify local spectral peaks in input signal
  const toneMeasurements: FilterToneMeasurement[] = [];
  const half = inSpec.freqs.length;
  for (let k = 2; k < half - 2; k++) {
    const a = inSpec.magLinear[k];
    if (
      a >= thresholdAmp &&
      a > inSpec.magLinear[k - 1] &&
      a >= inSpec.magLinear[k + 1] &&
      a > inSpec.magLinear[k - 2] &&
      a >= inSpec.magLinear[k + 2]
    ) {
      const f = inSpec.freqs[k];
      const outAmp = sampleSpectrumPeakAt(outSpec.freqs, outSpec.magLinear, f, Math.max(inSpec.dfHz * 1.5, 10));
      const measuredGainDb = voltageRatioToDb(outAmp / Math.max(a, 1e-9), 1e-6);

      let region: FilterToneMeasurement['region'] = 'transition';
      let theoreticalGainDb: number | null = null;
      if (filterType === 'lowpass') {
        theoreticalGainDb = butterworthGainDb(f, cutoffOrCenterHz, order);
        if (f <= cutoffOrCenterHz * 0.75) region = 'passband';
        else if (f >= cutoffOrCenterHz * 1.35) region = 'stopband';
      } else {
        const halfBw = (bandwidthHz ?? 300) / 2;
        if (Math.abs(f - cutoffOrCenterHz) <= halfBw * 0.7) region = 'passband';
        else if (Math.abs(f - cutoffOrCenterHz) >= halfBw * 1.6) region = 'stopband';
      }

      toneMeasurements.push({
        freqHz: f,
        inputAmpV: a,
        outputAmpV: outAmp,
        measuredGainDb,
        theoreticalGainDb,
        region,
      });
      if (toneMeasurements.length >= 6) break;
    }
  }

  const passTones = toneMeasurements.filter((t) => t.region === 'passband');
  const stopTones = toneMeasurements.filter((t) => t.region === 'stopband');
  const passbandAttenuationDb =
    passTones.length > 0 ? -Math.min(...passTones.map((t) => t.measuredGainDb)) : null;
  const stopbandAttenuationDb =
    stopTones.length > 0 ? -Math.min(...stopTones.map((t) => t.measuredGainDb)) : null;

  if (toneMeasurements.length === 0) {
    warnings.push('No discrete probe tones detected above the FFT noise threshold.');
  }

  return {
    filterType,
    order,
    cutoffOrCenterHz,
    bandwidthHz,
    passbandAttenuationDb,
    stopbandAttenuationDb,
    toneMeasurements,
    warnings,
  };
}

// ── Link / Stage Comparison Performance ──────────────────────────────

function estimateSpectralSnrDb(signal: NumericalSignal): number | null {
  if (signal.metadata.snrDbActual !== undefined && Number.isFinite(signal.metadata.snrDbActual)) {
    return signal.metadata.snrDbActual;
  }
  const spec = computeSingleSidedSpectrum(signal.samples, signal.sampleRateHz, 'hann');
  const floorDb = estimateNoiseFloorDb(spec);
  if (spec.peakLinear < 1e-5) return null;
  // Approximate broadband noise power across all non-DC bins relative to dominant tone power
  const binNoisePower = Math.pow(10, floorDb / 10) * 0.5;
  const totalNoisePower = binNoisePower * (spec.freqs.length - 1);
  const sigPower = (spec.peakLinear * spec.peakLinear) / 2;
  return computeSnrDb(sigPower, totalNoisePower);
}

export function analyzeLinkPerformance(
  referenceNode: ComponentNodeOutput | null,
  targetNode: ComponentNodeOutput
): LinkPerformanceAnalysis {
  const targetSig = targetNode.primarySignal;
  if (!referenceNode || !referenceNode.primarySignal) {
    return {
      available: false,
      unavailableReason: 'Select a valid upstream reference stage (with active samples) to compare.',
      referenceNodeId: referenceNode?.componentId ?? null,
      referenceNodeName: referenceNode?.componentName ?? null,
      targetNodeId: targetNode.componentId,
      targetNodeName: targetNode.componentName,
      sampleRateCompatible: false,
      appliedDelayMs: 0,
      alignedSampleOffset: 0,
      transientSkippedSamples: 0,
      inputRmsV: null,
      outputRmsV: null,
      voltageGainRatio: null,
      voltageGainDb: null,
      attenuationDb: null,
      powerRatio: null,
      powerRatioDb: null,
      inputSnrDb: null,
      outputSnrDb: null,
      snrChangeDb: null,
      noiseContributionV2: null,
      filterNoiseRejectionDb: null,
      qualitySummary: 'Unavailable — missing reference signal',
      warnings: ['No reference signal provided for stage comparison.'],
    };
  }
  if (!targetSig) {
    return {
      available: false,
      unavailableReason: 'Target node has no active output waveform.',
      referenceNodeId: referenceNode.componentId,
      referenceNodeName: referenceNode.componentName,
      targetNodeId: targetNode.componentId,
      targetNodeName: targetNode.componentName,
      sampleRateCompatible: false,
      appliedDelayMs: 0,
      alignedSampleOffset: 0,
      transientSkippedSamples: 0,
      inputRmsV: null,
      outputRmsV: null,
      voltageGainRatio: null,
      voltageGainDb: null,
      attenuationDb: null,
      powerRatio: null,
      powerRatioDb: null,
      inputSnrDb: null,
      outputSnrDb: null,
      snrChangeDb: null,
      noiseContributionV2: null,
      filterNoiseRejectionDb: null,
      qualitySummary: 'Unavailable — missing target signal',
      warnings: ['Target node produced no samples.'],
    };
  }

  const refSig = referenceNode.primarySignal;
  const warnings: string[] = [];

  if (Math.abs(refSig.sampleRateHz - targetSig.sampleRateHz) > 1e-6) {
    return {
      available: false,
      unavailableReason: `Sampling rate mismatch (${refSig.sampleRateHz} Hz vs ${targetSig.sampleRateHz} Hz).`,
      referenceNodeId: referenceNode.componentId,
      referenceNodeName: referenceNode.componentName,
      targetNodeId: targetNode.componentId,
      targetNodeName: targetNode.componentName,
      sampleRateCompatible: false,
      appliedDelayMs: 0,
      alignedSampleOffset: 0,
      transientSkippedSamples: 0,
      inputRmsV: null,
      outputRmsV: null,
      voltageGainRatio: null,
      voltageGainDb: null,
      attenuationDb: null,
      powerRatio: null,
      powerRatioDb: null,
      inputSnrDb: null,
      outputSnrDb: null,
      snrChangeDb: null,
      noiseContributionV2: null,
      filterNoiseRejectionDb: null,
      qualitySummary: 'Unavailable — incompatible sample rates',
      warnings: ['Signals must share identical sample rates before time-aligned comparison.'],
    };
  }

  const appliedDelayMs = targetSig.metadata.appliedDelayMs ?? 0;
  const alignedSampleOffset = Math.max(
    0,
    Math.round(appliedDelayMs * 1e-3 * targetSig.sampleRateHz)
  );
  const minLen = Math.min(refSig.sampleCount, targetSig.sampleCount);
  const isFilterStage =
    targetNode.definitionType === 'lowpass-filter' ||
    targetNode.definitionType === 'bandpass-filter';
  const transientSkippedSamples = isFilterStage ? Math.floor(minLen * 0.08) : 0;
  const startOut = Math.min(minLen - 16, alignedSampleOffset + transientSkippedSamples);
  const compareLen = minLen - startOut;

  if (compareLen < 16) {
    warnings.push('Overlap after delay alignment is too short for reliable RMS comparison.');
  }

  const refSlice = refSig.samples.subarray(
    transientSkippedSamples,
    Math.min(refSig.sampleCount, transientSkippedSamples + Math.max(16, compareLen))
  );
  const outSlice = targetSig.samples.subarray(
    Math.max(0, startOut),
    Math.min(targetSig.sampleCount, Math.max(0, startOut) + Math.max(16, compareLen))
  );

  const inStats = computeSampleStats(refSlice);
  const outStats = computeSampleStats(outSlice);

  const voltageGainRatio = inStats.rms > 1e-9 ? outStats.rms / inStats.rms : null;
  const voltageGainDb = voltageGainRatio !== null ? voltageRatioToDb(voltageGainRatio) : null;
  const attenuationDb = voltageGainDb !== null ? -voltageGainDb : null;
  const powerRatio = voltageGainRatio !== null ? voltageGainRatio * voltageGainRatio : null;
  const powerRatioDb = powerRatio !== null ? powerRatioToDb(powerRatio) : null;

  const inputSnrDb = refSig.metadata.snrDbActual ?? estimateSpectralSnrDb(refSig);
  const outputSnrDb = targetSig.metadata.snrDbActual ?? estimateSpectralSnrDb(targetSig);
  const snrChangeDb =
    inputSnrDb !== null && outputSnrDb !== null ? outputSnrDb - inputSnrDb : null;

  let noiseContributionV2: number | null = null;
  let filterNoiseRejectionDb: number | null = null;
  if (targetSig.metadata.injectedNoisePower !== undefined) {
    noiseContributionV2 = targetSig.metadata.injectedNoisePower;
  } else if (
    refSig.metadata.injectedNoisePower !== undefined &&
    isFilterStage &&
    outStats.power > 0
  ) {
    // Estimate remaining noise power after filtering relative to input noise floor
    const refFloor = estimateNoiseFloorDb(referenceNode.spectrum);
    const outFloor = estimateNoiseFloorDb(targetNode.spectrum);
    filterNoiseRejectionDb = refFloor - outFloor;
    noiseContributionV2 = Math.max(0, outStats.power - inStats.power);
  }

  let qualitySummary = 'Neutral pass-through';
  if (snrChangeDb !== null && Math.abs(snrChangeDb) >= 1) {
    qualitySummary =
      snrChangeDb > 0
        ? `SNR improved by +${snrChangeDb.toFixed(1)} dB`
        : `SNR degraded by ${snrChangeDb.toFixed(1)} dB`;
  } else if (attenuationDb !== null && Math.abs(attenuationDb) >= 0.5) {
    qualitySummary =
      attenuationDb > 0
        ? `Attenuated by ${attenuationDb.toFixed(2)} dB`
        : `Amplified by ${(-attenuationDb).toFixed(2)} dB`;
  }

  if (alignedSampleOffset > 0) {
    warnings.push(`Time-aligned for ${appliedDelayMs.toFixed(2)} ms propagation delay (${alignedSampleOffset} samples).`);
  }
  if (transientSkippedSamples > 0) {
    warnings.push(`Skipped first ${transientSkippedSamples} samples to reduce filter start-up transient bias.`);
  }

  return {
    available: true,
    referenceNodeId: referenceNode.componentId,
    referenceNodeName: referenceNode.componentName,
    targetNodeId: targetNode.componentId,
    targetNodeName: targetNode.componentName,
    sampleRateCompatible: true,
    appliedDelayMs,
    alignedSampleOffset,
    transientSkippedSamples,
    inputRmsV: inStats.rms,
    outputRmsV: outStats.rms,
    voltageGainRatio,
    voltageGainDb,
    attenuationDb,
    powerRatio,
    powerRatioDb,
    inputSnrDb,
    outputSnrDb,
    snrChangeDb,
    noiseContributionV2,
    filterNoiseRejectionDb,
    qualitySummary,
    warnings,
  };
}

// ── Unified Node Orchestrator ────────────────────────────────────────

function formatVal(value: number | null, decimals = 3): string {
  if (value === null || !Number.isFinite(value)) return '—';
  return value.toFixed(decimals);
}

function makeEval(
  defId: string,
  value: number | null,
  basis: string,
  options?: {
    decimals?: number;
    quality?: MeasurementQuality;
    warning?: string;
    unitOverride?: string;
  }
): EvaluatedMeasurement {
  const def = MEASUREMENT_DEFINITIONS[defId];
  const unit = options?.unitOverride ?? def.unit;
  const quality: MeasurementQuality =
    value === null ? 'unavailable' : options?.quality ?? 'precise';
  return {
    id: defId,
    definition: def,
    value,
    formattedValue: formatVal(value, options?.decimals ?? 3),
    unit,
    quality,
    basis,
    warning: options?.warning,
  };
}

function findUpstreamNode(
  simulation: VirtualLabSimulationResult,
  connections: readonly VirtualConnection[],
  targetNodeId: string,
  terminalFilter?: string
): ComponentNodeOutput | null {
  const conn = connections.find(
    (c) =>
      c.targetComponentId === targetNodeId &&
      (!terminalFilter || c.targetTerminalId === terminalFilter)
  );
  if (!conn) return null;
  return simulation.nodeOutputs[conn.sourceComponentId] ?? null;
}

export function analyzeSimulationNode(
  simulation: VirtualLabSimulationResult,
  components: readonly VirtualComponentInstance[],
  connections: readonly VirtualConnection[],
  nodeId: string,
  referenceNodeId?: string | null
): NodePerformanceAnalysis | null {
  if (simulation.status !== 'ok') return null;
  const node = simulation.nodeOutputs[nodeId];
  if (!node) return null;
  const comp = components.find((c) => c.id === nodeId);
  const warnings: string[] = [...node.warnings];
  const comparisons: TheoreticalComparison[] = [];

  const signal = node.primarySignal;
  const signalMetrics = signal ? computeExtendedSignalMetrics(signal) : null;
  const isModulated =
    node.definitionType === 'am-modulator' ||
    node.definitionType === 'dsb-sc-modulator' ||
    node.definitionType === 'ssb-modulator' ||
    node.definitionType === 'fm-modulator' ||
    node.definitionType === 'pm-modulator';

  const spectrumAnalysis = signal
    ? analyzeFrequencyDomain(signal, node.spectrum, { isModulated })
    : null;
  if (spectrumAnalysis) warnings.push(...spectrumAnalysis.warnings);

  const measurements: EvaluatedMeasurement[] = [];

  if (signalMetrics) {
    measurements.push(
      makeEval('peak-amplitude', signalMetrics.peakAmplitudeV, 'max |x[n]| across active buffer', {
        quality: 'exact',
      }),
      makeEval(
        'peak-to-peak',
        signalMetrics.peakToPeakV,
        `${signalMetrics.minV.toFixed(2)} to ${signalMetrics.maxV.toFixed(2)} V`,
        { quality: 'exact' }
      ),
      makeEval('rms-voltage', signalMetrics.rmsV, `fs = ${signalMetrics.sampleRateHz} Hz, N = ${signalMetrics.sampleCount}`, {
        quality: 'precise',
      }),
      makeEval('average-value', signalMetrics.averageValueV, 'Arithmetic sample mean', {
        quality: 'precise',
      }),
      makeEval('dc-offset', signalMetrics.dcOffsetV, 'Arithmetic sample mean', {
        quality: 'precise',
      }),
      makeEval(
        'signal-power',
        signalMetrics.normalizedPowerV2,
        'Normalized mean-square power (no load impedance configured)',
        { decimals: 4, quality: 'precise' }
      ),
      makeEval('level-dbv', signalMetrics.levelDbv, '20 log₁₀(Vrms / 1 Vrms)', {
        decimals: 2,
        quality: 'precise',
      })
    );
    if (signalMetrics.noisePowerV2 !== null) {
      measurements.push(
        makeEval('noise-power', signalMetrics.noisePowerV2, 'Injected AWGN variance (normalized V²)', {
          decimals: 5,
          quality: 'precise',
        })
      );
    }
    if (signalMetrics.snrDb !== null) {
      measurements.push(
        makeEval('snr-db', signalMetrics.snrDb, '10 log₁₀(Ps / Pn) injected', {
          decimals: 2,
          quality: 'precise',
        })
      );
    }
  }

  if (spectrumAnalysis) {
    measurements.push(
      makeEval(
        'dominant-freq',
        spectrumAnalysis.detectedCarrierHz ?? node.spectrum.peakFreqHz,
        `${node.spectrum.windowFunction} FFT, Δf = ${spectrumAnalysis.dfHz.toFixed(2)} Hz (±${(spectrumAnalysis.dfHz / 2).toFixed(1)} Hz)`,
        {
          decimals: 1,
          quality: spectrumAnalysis.resolutionQuality,
          warning: spectrumAnalysis.resolutionQuality === 'approximate' ? 'Limited FFT bin resolution.' : undefined,
        }
      ),
      makeEval(
        'occupied-bw',
        spectrumAnalysis.occupiedBandwidthHz,
        '99% cumulative AC FFT bin power',
        { decimals: 1, quality: spectrumAnalysis.resolutionQuality }
      ),
      makeEval(
        'noise-floor',
        spectrumAnalysis.noiseFloorDbv,
        'Median of non-DC single-sided FFT bins',
        { decimals: 1, quality: 'approximate' }
      ),
      makeEval(
        'thd',
        spectrumAnalysis.harmonicDistortion.isMeaningful
          ? spectrumAnalysis.harmonicDistortion.thdPercent
          : null,
        spectrumAnalysis.harmonicDistortion.isMeaningful
          ? `Harmonics 2..5 relative to ${spectrumAnalysis.harmonicDistortion.fundamentalFreqHz.toFixed(1)} Hz`
          : spectrumAnalysis.harmonicDistortion.reason ?? 'Not applicable',
        {
          decimals: 2,
          quality: spectrumAnalysis.harmonicDistortion.isMeaningful ? 'approximate' : 'unavailable',
          warning: spectrumAnalysis.harmonicDistortion.reason,
        }
      )
    );
  }

  // Modulation-specific analysis
  let modulation: ModulationAnalysisResult | null = null;
  if (signal && comp) {
    if (node.definitionType === 'am-modulator') {
      const am = analyzeAmModulation(signal, node.spectrum, comp);
      modulation = am;
      warnings.push(...am.warnings);
      measurements.push(
        makeEval('am-mod-index', am.modulationIndexMeasured, 'Sideband ratio (V_USB+V_LSB)/Vc', {
          decimals: 3,
          quality: am.modulationIndexMeasured !== null ? 'precise' : 'unavailable',
          warning: am.isOvermodulated ? 'Overmodulation (> 1.0): envelope reverses polarity.' : undefined,
        }),
        makeEval('am-carrier-power', am.carrierPowerV2, 'Vc² / 2 (normalized V²)', { decimals: 4 }),
        makeEval('am-sideband-power', am.totalSidebandPowerV2, 'P_USB + P_LSB (normalized V²)', { decimals: 4 }),
        makeEval('am-total-power', am.totalTransmittedPowerV2, 'Pc + P_USB + P_LSB (normalized V²)', { decimals: 4 })
      );
      if (am.modulationIndexConfigured !== null) {
        const ac = readNumericParam(comp.params, 'carrierAmplitudeV', 1);
        const theoryPc = readBooleanParam(comp.params, 'injectCarrier', true) ? (ac * ac) / 2 : 0;
        const theoryPsb = (ac * ac * am.modulationIndexConfigured * am.modulationIndexConfigured) / 4;
        comparisons.push(
          evaluateComparison({
            id: 'am-mu',
            label: 'AM Modulation Index (μ)',
            category: 'modulation',
            unit: '—',
            formula: 'μ = (V_USB + V_LSB) / V_c',
            theoreticalValue: am.modulationIndexConfigured,
            measuredValue: am.modulationIndexMeasured,
            toleranceAbs: 0.08,
            explanation: 'Single-tone sideband ratio matches configured μ within window-leakage margin.',
          }),
          evaluateComparison({
            id: 'am-pt',
            label: 'AM Total Power (normalized)',
            category: 'modulation',
            unit: 'V²',
            formula: 'P_t = P_c (1 + μ²/2)',
            theoreticalValue: theoryPc + theoryPsb,
            measuredValue: am.totalTransmittedPowerV2,
            toleranceAbs: 0.08,
            toleranceRel: 0.08,
            explanation: 'Normalized power sum of resolved carrier + sideband bins.',
          })
        );
      }
    } else if (node.definitionType === 'dsb-sc-modulator') {
      // Find optional downstream coherent demodulator for recovery quality
      const demodConn = connections.find(
        (c) =>
          c.sourceComponentId === node.componentId &&
          components.find((k) => k.id === c.targetComponentId)?.definitionType === 'coherent-demodulator'
      );
      const demodOut = demodConn
        ? simulation.nodeOutputs[demodConn.targetComponentId]?.primarySignal ?? null
        : null;
      const msgIn = findUpstreamNode(simulation, connections, node.componentId, 'message-in')?.primarySignal ?? null;

      const dsb = analyzeDsbScModulation(signal, node.spectrum, comp, demodOut, msgIn);
      modulation = dsb;
      warnings.push(...dsb.warnings);
      measurements.push(
        makeEval('dsb-carrier-suppression', dsb.carrierSuppressionDb, '10 log₁₀(P_sb / P_carrier,residual)', {
          decimals: 1,
          quality: dsb.residualCarrierAmplitudeV < 1e-3 ? 'approximate' : 'precise',
        })
      );
    } else if (node.definitionType === 'ssb-modulator') {
      const ssb = analyzeSsbModulation(signal, node.spectrum, comp);
      modulation = ssb;
      warnings.push(...ssb.warnings);
      measurements.push(
        makeEval('ssb-rejection', ssb.unwantedSidebandRejectionDb, '10 log₁₀(P_desired / P_unwanted)', {
          decimals: 1,
          quality: ssb.unwantedSidebandPeakV < 1e-4 ? 'approximate' : 'precise',
        })
      );
    } else if (node.definitionType === 'fm-modulator') {
      const msgIn = findUpstreamNode(simulation, connections, node.componentId, 'message-in')?.primarySignal ?? null;
      const fm = analyzeFmModulation(signal, node.spectrum, comp, msgIn);
      modulation = fm;
      warnings.push(...fm.warnings);
      measurements.push(
        makeEval('fm-deviation', fm.measuredPeakDeviationHz, '98th-pct analytic Hilbert |f_inst − fc|', {
          decimals: 1,
          quality: 'approximate',
        }),
        makeEval('fm-carson-bw', fm.carsonBandwidthHz, '2 (Δf + f_m)', {
          decimals: 1,
          quality: 'approximate',
        }),
        makeEval('fm-envelope-ripple', fm.envelopeRipplePct, 'CV of analytic envelope |z[n]| (interior 90%)', {
          decimals: 2,
          quality: 'precise',
        })
      );
      if (fm.theoreticalPeakDeviationHz !== null) {
        comparisons.push(
          evaluateComparison({
            id: 'fm-dev',
            label: 'FM Peak Deviation (Δf)',
            category: 'modulation',
            unit: 'Hz',
            formula: 'Δf = k_f · V_m,peak',
            theoreticalValue: fm.theoreticalPeakDeviationHz,
            measuredValue: fm.measuredPeakDeviationHz,
            toleranceAbs: 15,
            toleranceRel: 0.12,
            explanation: 'Discrete Hilbert phase derivative tracks theoretical Δf closely on interior samples.',
          })
        );
      }
    }
  }

  // Filter performance analysis
  let filter: FilterPerformanceAnalysis | null = null;
  if (
    comp &&
    signal &&
    (node.definitionType === 'lowpass-filter' || node.definitionType === 'bandpass-filter')
  ) {
    const inputSig = node.primaryInputSignal;
    if (inputSig) {
      filter = analyzeFilterResponse(inputSig, signal, comp);
      warnings.push(...filter.warnings);
      measurements.push(
        makeEval('filter-passband-atten', filter.passbandAttenuationDb, '−20 log₁₀(|Y(f_p)|/|X(f_p)|)', {
          decimals: 2,
          quality: filter.passbandAttenuationDb !== null ? 'approximate' : 'unavailable',
        }),
        makeEval('filter-stopband-atten', filter.stopbandAttenuationDb, '−20 log₁₀(|Y(f_s)|/|X(f_s)|)', {
          decimals: 2,
          quality: filter.stopbandAttenuationDb !== null ? 'approximate' : 'unavailable',
        })
      );
    }
  }

  // Link / stage comparison
  let refNode: ComponentNodeOutput | null = null;
  if (referenceNodeId && simulation.nodeOutputs[referenceNodeId]) {
    refNode = simulation.nodeOutputs[referenceNodeId];
  } else {
    refNode = findUpstreamNode(simulation, connections, nodeId);
  }
  const link = analyzeLinkPerformance(refNode, node);
  if (link.available) {
    warnings.push(...link.warnings);
    measurements.push(
      makeEval('link-gain-db', link.voltageGainDb, `20 log₁₀(Vout/Vin) vs ${link.referenceNodeName}`, {
        decimals: 2,
        quality: link.transientSkippedSamples > 0 ? 'approximate' : 'precise',
      }),
      makeEval('link-attenuation-db', link.attenuationDb, `−20 log₁₀(Vout/Vin) vs ${link.referenceNodeName}`, {
        decimals: 2,
        quality: link.transientSkippedSamples > 0 ? 'approximate' : 'precise',
      }),
      makeEval('link-power-ratio-db', link.powerRatioDb, `10 log₁₀(Pout/Pin) vs ${link.referenceNodeName}`, {
        decimals: 2,
        quality: 'precise',
      }),
      makeEval('link-snr-delta', link.snrChangeDb, 'SNR_out − SNR_in', {
        decimals: 2,
        quality: link.snrChangeDb !== null ? 'approximate' : 'unavailable',
      })
    );
  }

  // AWGN target comparison
  if (comp && node.definitionType === 'awgn-channel' && signalMetrics) {
    const targetSnr = readNumericParam(comp.params, 'snrDb', 10);
    comparisons.push(
      evaluateComparison({
        id: 'awgn-snr',
        label: 'AWGN Channel SNR',
        category: 'signal',
        unit: 'dB',
        formula: 'SNR = 10 log₁₀(P_s / P_n)',
        theoreticalValue: targetSnr,
        measuredValue: signalMetrics.snrDb,
        toleranceAbs: 1.0,
        explanation: 'Finite-length seeded Box-Muller Gaussian noise introduces small variance around target SNR.',
      })
    );
  }

  // Physical resistive impedance, power (W/dBm/dBW), current, Thevenin & matching overlay
  const impedanceContext = resolveNodeImpedanceContext(nodeId, components, connections);
  warnings.push(...impedanceContext.warnings);

  if (impedanceContext.sourceImpedanceOhm !== null) {
    measurements.push(
      makeEval(
        'source-impedance',
        impedanceContext.sourceImpedanceOhm,
        impedanceContext.sourceOwnerName
          ? `Configured on ${impedanceContext.sourceOwnerName}`
          : 'Configured source resistance',
        { decimals: 2, quality: 'exact' }
      )
    );
  }
  if (impedanceContext.loadImpedanceOhm !== null) {
    measurements.push(
      makeEval('load-impedance', impedanceContext.loadImpedanceOhm, 'Configured load termination', {
        decimals: 2,
        quality: 'exact',
      })
    );
  }
  if (impedanceContext.referenceImpedanceOhm !== null) {
    measurements.push(
      makeEval(
        'reference-impedance',
        impedanceContext.referenceImpedanceOhm,
        'Configured measurement reference',
        { decimals: 2, quality: 'exact' }
      )
    );
  }

  const physicalPower =
    signalMetrics && impedanceContext.activePowerImpedanceOhm !== null
      ? computePhysicalPower(
          signalMetrics.rmsV,
          impedanceContext.activePowerImpedanceOhm,
          impedanceContext.activePowerImpedanceRole ?? 'reference'
        )
      : null;

  if (physicalPower) {
    const impBasis = `R = ${physicalPower.impedanceOhm} Ω (${physicalPower.impedanceRole})`;
    measurements.push(
      makeEval('rms-current', physicalPower.rmsCurrentA, `I_rms = V_rms / R (${impBasis})`, {
        decimals: 5,
        quality: 'exact',
      }),
      makeEval('physical-power-w', physicalPower.powerW, `P = V_rms² / R (${impBasis})`, {
        decimals: 6,
        quality: 'exact',
      })
    );
    const dbmEval = makeEval(
      'power-dbm',
      physicalPower.powerDbm,
      `10 log₁₀(P / 1 mW), ${impBasis}`,
      {
        decimals: 2,
        quality: physicalPower.isZeroPower ? 'unavailable' : 'exact',
        warning: physicalPower.isZeroPower
          ? 'Zero signal power corresponds to −∞ dBm.'
          : undefined,
      }
    );
    if (physicalPower.isZeroPower) dbmEval.formattedValue = '−∞';
    measurements.push(dbmEval);

    const dbwEval = makeEval(
      'power-dbw',
      physicalPower.powerDbw,
      `10 log₁₀(P / 1 W), ${impBasis}`,
      {
        decimals: 2,
        quality: physicalPower.isZeroPower ? 'unavailable' : 'exact',
        warning: physicalPower.isZeroPower
          ? 'Zero signal power corresponds to −∞ dBW.'
          : undefined,
      }
    );
    if (physicalPower.isZeroPower) dbwEval.formattedValue = '−∞';
    measurements.push(dbwEval);
  }

  const theveninTransfer =
    signalMetrics &&
    impedanceContext.sourceImpedanceOhm !== null &&
    impedanceContext.loadImpedanceOhm !== null
      ? computeTheveninTransfer(
          signalMetrics.rmsV,
          impedanceContext.sourceImpedanceOhm,
          impedanceContext.loadImpedanceOhm
        )
      : null;

  if (theveninTransfer) {
    const thBasis = `Rs = ${theveninTransfer.sourceImpedanceOhm} Ω, RL = ${theveninTransfer.loadImpedanceOhm} Ω`;
    measurements.push(
      makeEval(
        'thevenin-load-voltage',
        theveninTransfer.loadVoltageVrms,
        `Divider ${(theveninTransfer.voltageDividerRatio * 100).toFixed(1)}% (${thBasis})`,
        { decimals: 4, quality: 'exact' }
      ),
      makeEval(
        'thevenin-load-power',
        theveninTransfer.loadPowerW,
        theveninTransfer.isMaximumPowerTransfer
          ? `Max power transfer (${thBasis})`
          : `η = ${(theveninTransfer.powerTransferEfficiency * 100).toFixed(1)}% of Pmax (${thBasis})`,
        { decimals: 6, quality: 'exact' }
      )
    );
  }

  const matching =
    impedanceContext.referenceImpedanceOhm !== null &&
    impedanceContext.loadImpedanceOhm !== null
      ? computeImpedanceMatching(
          impedanceContext.referenceImpedanceOhm,
          impedanceContext.loadImpedanceOhm
        )
      : null;

  if (matching) {
    const matchBasis = `R0 = ${matching.referenceImpedanceOhm} Ω, RL = ${matching.loadImpedanceOhm} Ω (X = 0)`;
    measurements.push(
      makeEval('reflection-coefficient', matching.reflectionCoefficient, matchBasis, {
        decimals: 4,
        quality: 'exact',
      })
    );
    const rlEval = makeEval(
      'return-loss',
      Number.isFinite(matching.returnLossDb) ? matching.returnLossDb : null,
      matching.isMatched ? `Perfect match (${matchBasis})` : matchBasis,
      {
        decimals: 2,
        quality: 'exact',
      }
    );
    if (matching.isMatched) {
      rlEval.formattedValue = '∞ (matched)';
    }
    measurements.push(rlEval);

    measurements.push(
      makeEval('mismatch-loss', matching.mismatchLossDb, matchBasis, {
        decimals: 3,
        quality: 'exact',
      })
    );
  }

  // Deduplicate warnings
  const uniqueWarnings = Array.from(new Set(warnings));

  return {
    nodeId,
    nodeName: node.componentName,
    definitionType: node.definitionType,
    signalMetrics,
    measurements,
    modulation,
    spectrum: spectrumAnalysis,
    filter,
    link,
    impedanceContext,
    physicalPower,
    theveninTransfer,
    matching,
    comparisons,
    warnings: uniqueWarnings,
  };
}

// ── Engineering Report Generation & Export ───────────────────────────

export function buildEngineeringReport(params: {
  simulation: VirtualLabSimulationResult;
  components: readonly VirtualComponentInstance[];
  analysis: NodePerformanceAnalysis;
  experimentId?: string | null;
  experimentName?: string | null;
  extraComparisons?: TheoreticalComparison[];
  linkSummary?: LinkPerformanceSummary | null;
  rfAnalysis?: RfAnalysisReportData | null;
  transmissionLine?: TransmissionLineReportData | null;
  twoPortSParameters?: TwoPortReportData | null;
  studentConclusion?: string;
}): EngineeringReportData {
  const { simulation, components, analysis } = params;
  const compEntries: EngineeringReportComponentEntry[] = components.map((c) => {
    const def = getComponentDefinition(c.definitionType);
    const imp = c.impedance;
    const hasAnyImp =
      imp &&
      (imp.sourceImpedanceOhm != null ||
        imp.loadImpedanceOhm != null ||
        imp.referenceImpedanceOhm != null ||
        imp.portImpedanceOhm != null);
    const noise = c.noise;
    const hasAnyNoise =
      noise &&
      (noise.noiseFigureDb != null ||
        noise.noiseTemperatureK != null ||
        noise.referenceTempK != null ||
        noise.noiseBandwidthHz != null);
    return {
      displayName: c.displayName,
      definitionType: c.definitionType,
      parameters: (def?.parameters ?? []).map((p) => ({
        id: p.id,
        label: p.label,
        value: String(c.params[p.id] ?? p.defaultValue),
        unit: p.unit ?? '',
      })),
      ...(hasAnyImp ? { impedance: { ...imp } } : {}),
      ...(hasAnyNoise ? { noise: { ...noise } } : {}),
    };
  });

  const impCtx = analysis.impedanceContext ?? null;
  const hasImpSummary = Boolean(
    impCtx &&
      (impCtx.sourceImpedanceOhm !== null ||
        impCtx.loadImpedanceOhm !== null ||
        impCtx.referenceImpedanceOhm !== null ||
        impCtx.portImpedanceOhm !== null)
  );
  const impedanceSummary: EngineeringReportImpedanceSummary | null =
    hasImpSummary && impCtx
      ? {
          sourceImpedanceOhm: impCtx.sourceImpedanceOhm,
          loadImpedanceOhm: impCtx.loadImpedanceOhm,
          referenceImpedanceOhm: impCtx.referenceImpedanceOhm,
          portImpedanceOhm: impCtx.portImpedanceOhm,
          powerW: analysis.physicalPower?.powerW ?? null,
          powerDbm: analysis.physicalPower?.powerDbm ?? null,
          powerDbw: analysis.physicalPower?.powerDbw ?? null,
          rmsCurrentA: analysis.physicalPower?.rmsCurrentA ?? null,
          reflectionCoefficient: analysis.matching?.reflectionCoefficient ?? null,
          returnLossDb: analysis.matching?.returnLossDb ?? null,
          mismatchLossDb: analysis.matching?.mismatchLossDb ?? null,
          isMatched: analysis.matching?.isMatched ?? null,
        }
      : null;

  const mergedComparisons = [...analysis.comparisons, ...(params.extraComparisons ?? [])];
  const assumptions = [
    'Normalized power values are reported in mean-square units (V²); physical power (W, dBm, dBW) is only reported when an explicit positive resistance R (Ω) is configured.',
    'Voltage ratios and dBV levels use 20 log₁₀(·); power ratios, dBm, dBW, and SNR use 10 log₁₀(·).',
    `FFT resolution: Δf = ${simulation.config.dfHz.toFixed(2)} Hz with sample rate fs = ${simulation.config.sampleRateHz} Hz and N = ${simulation.config.sampleCount} samples.`,
  ];
  if (analysis.physicalPower) {
    assumptions.push(analysis.physicalPower.assumptionNote);
  }
  if (analysis.theveninTransfer) {
    assumptions.push(analysis.theveninTransfer.assumptionNote);
  }
  if (analysis.matching) {
    assumptions.push(analysis.matching.assumptionNote);
  }
  if (analysis.modulation?.assumptions) {
    assumptions.push(analysis.modulation.assumptions);
  }

  if (params.linkSummary?.assumptions) {
    for (const a of params.linkSummary.assumptions) {
      if (!assumptions.includes(a)) assumptions.push(a);
    }
  }
  if (params.linkSummary?.friisNoise?.assumptions) {
    for (const a of params.linkSummary.friisNoise.assumptions) {
      if (!assumptions.includes(a)) assumptions.push(a);
    }
  }

  return {
    generatedAtIso: new Date().toISOString(),
    title: params.experimentName
      ? `${params.experimentName} — Measurement Report`
      : `Virtual Lab Report — ${analysis.nodeName}`,
    experimentId: params.experimentId ?? null,
    experimentName: params.experimentName ?? 'Freeform Virtual Lab Circuit',
    probedNodeName: analysis.nodeName,
    referenceNodeName: analysis.link?.available ? analysis.link.referenceNodeName : null,
    simulationConfig: {
      sampleRateHz: simulation.config.sampleRateHz,
      sampleCount: simulation.config.sampleCount,
      durationSec: simulation.config.durationSec,
      nyquistHz: simulation.config.nyquistHz,
      dfHz: simulation.config.dfHz,
    },
    components: compEntries,
    measurements: analysis.measurements,
    comparisons: mergedComparisons,
    impedanceSummary,
    linkSummary: params.linkSummary ?? null,
    rfAnalysis: params.rfAnalysis ?? null,
    transmissionLine: params.transmissionLine ?? null,
    twoPortSParameters: params.twoPortSParameters ?? null,
    warnings: analysis.warnings,
    assumptions: params.rfAnalysis
      ? [...assumptions, ...params.rfAnalysis.assumptions.filter((a) => !assumptions.includes(a))]
      : assumptions,
    studentConclusion: params.studentConclusion?.trim() ?? '',
  };
}

/**
 * Builds a standalone EngineeringReportData package for frequency-domain RF
 * analysis exports when no time-domain simulation result is currently active.
 */
export function buildRfStandaloneEngineeringReport(
  rfAnalysis: RfAnalysisReportData
): EngineeringReportData {
  return {
    generatedAtIso: new Date().toISOString(),
    title: `RF Impedance Analysis — ${rfAnalysis.networkLabel}`,
    experimentId: null,
    experimentName: 'Frequency-Domain Analytical RF Model',
    probedNodeName: rfAnalysis.networkLabel,
    referenceNodeName: null,
    simulationConfig: {
      sampleRateHz: 0,
      sampleCount: rfAnalysis.points.length,
      durationSec: 0,
      nyquistHz: 0,
      dfHz: 0,
    },
    components: [],
    measurements: [],
    comparisons: [],
    impedanceSummary: null,
    linkSummary: null,
    rfAnalysis,
    transmissionLine: null,
    warnings: rfAnalysis.warnings,
    assumptions: rfAnalysis.assumptions,
    studentConclusion: '',
  };
}

/**
 * Builds a standalone EngineeringReportData package for transmission-line
 * wave-propagation exports when no time-domain simulation is active.
 */
export function buildTransmissionLineStandaloneReport(
  tl: TransmissionLineReportData
): EngineeringReportData {
  return {
    generatedAtIso: new Date().toISOString(),
    title: `Transmission-Line Analysis — ${tl.label}`,
    experimentId: null,
    experimentName: 'Analytical Transmission-Line Model',
    probedNodeName: tl.label,
    referenceNodeName: null,
    simulationConfig: {
      sampleRateHz: 0,
      sampleCount: tl.sweepPoints.length,
      durationSec: 0,
      nyquistHz: 0,
      dfHz: 0,
    },
    components: [],
    measurements: [],
    comparisons: [],
    impedanceSummary: null,
    linkSummary: null,
    rfAnalysis: null,
    transmissionLine: tl,
    warnings: tl.analysis.warnings,
    assumptions: tl.analysis.assumptions,
    studentConclusion: '',
  };
}

/**
 * Builds a standalone EngineeringReportData package for two-port S-parameter
 * and cascaded RF network exports when no time-domain simulation is active.
 */
export function buildTwoPortStandaloneReport(
  twoPort: TwoPortReportData
): EngineeringReportData {
  return {
    generatedAtIso: new Date().toISOString(),
    title: `Two-Port S-Parameter Analysis — ${twoPort.label}`,
    experimentId: null,
    experimentName:
      twoPort.mode === 'cascade'
        ? 'Analytical Cascaded Two-Port RF Network'
        : 'Analytical Two-Port S-Parameter Model',
    probedNodeName: twoPort.activeDataset.name,
    referenceNodeName: null,
    simulationConfig: {
      sampleRateHz: 0,
      sampleCount: twoPort.activeDataset.points.length,
      durationSec: 0,
      nyquistHz: 0,
      dfHz: 0,
    },
    components: [],
    measurements: [],
    comparisons: [],
    impedanceSummary: null,
    linkSummary: null,
    rfAnalysis: null,
    transmissionLine: null,
    twoPortSParameters: twoPort,
    warnings: [...twoPort.warnings],
    assumptions: [
      ...twoPort.assumptions,
      ...(twoPort.noiseParameters?.assumptions ?? []),
      ...(twoPort.cascadedNoise?.assumptions ?? []),
    ],
    studentConclusion: '',
  };
}

/**
 * Builds a standalone EngineeringReportData package for RF noise parameter
 * analysis when no time-domain simulation is active.
 */
export function buildNoiseParametersStandaloneReport(
  noise: NoiseParameterReportData,
  networkLabel?: string
): EngineeringReportData {
  return {
    generatedAtIso: new Date().toISOString(),
    title: `RF Noise Parameter Analysis — ${networkLabel ?? noise.datasetName}`,
    experimentId: null,
    experimentName: 'Analytical RF Two-Port Noise Parameter Analysis',
    probedNodeName: noise.datasetName,
    referenceNodeName: null,
    simulationConfig: {
      sampleRateHz: 0,
      sampleCount: noise.pointCount,
      durationSec: 0,
      nyquistHz: 0,
      dfHz: 0,
    },
    components: [],
    measurements: [],
    comparisons: [],
    impedanceSummary: null,
    linkSummary: null,
    rfAnalysis: null,
    transmissionLine: null,
    twoPortSParameters: null,
    noiseParameters: noise,
    warnings: noise.diagnostics
      .filter((d) => d.severity === 'warning' || d.severity === 'error')
      .map((d) => d.message),
    assumptions: [...noise.assumptions],
    studentConclusion: '',
  };
}

/**
 * Builds a standalone EngineeringReportData package for mismatch-aware
 * cascaded RF noise-wave analysis when no time-domain simulation is active.
 */
export function buildCascadedNoiseStandaloneReport(
  cascade: CascadedNoiseReportData,
  labelOverride?: string
): EngineeringReportData {
  return {
    generatedAtIso: new Date().toISOString(),
    title: `Cascaded RF Noise-Wave Analysis — ${labelOverride ?? cascade.label}`,
    experimentId: null,
    experimentName: 'Mismatch-Aware Cascaded Two-Port Noise-Wave Analysis',
    probedNodeName: cascade.label,
    referenceNodeName: null,
    simulationConfig: {
      sampleRateHz: 0,
      sampleCount: cascade.points.length,
      durationSec: 0,
      nyquistHz: 0,
      dfHz: 0,
    },
    components: [],
    measurements: [],
    comparisons: [],
    impedanceSummary: null,
    linkSummary: null,
    rfAnalysis: null,
    transmissionLine: null,
    twoPortSParameters: null,
    cascadedNoise: cascade,
    warnings: cascade.diagnostics
      .filter((d) => d.severity === 'warning' || d.severity === 'error')
      .map((d) => d.message),
    assumptions: [...cascade.assumptions],
    studentConclusion: '',
  };
}

function appendMatchingSynthesisCsvRows(
  lines: string[],
  ms: MatchingReportData
): void {
  const c = ms.candidate;
  lines.push(
    [
      'Matching Synthesis Summary',
      c.label,
      `Topology=${c.topology} (${c.responseKind})`,
      `f0=${formatFrequencyHz(c.centerFrequencyHz)}; Z0=${c.referenceImpedanceOhm} Ω`,
      `ZS=${formatComplex(c.sourceImpedance, 3)} Ω; ZL=${formatComplex(c.loadImpedance, 3)} Ω`,
      `IdealMatch=${c.isIdealMatch ? 'Yes' : 'No'}; Lossless=${c.isLossless ? 'Yes' : 'No'}; Residual=${c.residualOhm.toFixed(4)} Ω; ConstraintsOK=${c.meetsConstraints ? 'Yes' : 'No'}`,
    ]
      .map(csvCell)
      .join(',')
  );
  lines.push(
    [
      'Matching Performance @ f0',
      formatFrequencyHz(c.centerFrequencyHz),
      `Zin=${formatComplex(c.inputImpedance, 4)} Ω`,
      `Γmatch=${formatComplex(c.gammaMatch, 5)} (|Γ|=${c.gammaMatchMag.toFixed(5)})`,
      `RL=${c.returnLossDb === null ? '—' : Number.isFinite(c.returnLossDb) ? `${c.returnLossDb.toFixed(2)} dB` : '∞ dB'}`,
      `VSWR=${c.vswr === null ? '—' : Number.isFinite(c.vswr) ? c.vswr.toFixed(4) : '∞'}${c.loadedQ !== null ? `; Q=${c.loadedQ.toFixed(3)}` : ''}${c.minimumQ !== null ? ` (Qmin=${c.minimumQ.toFixed(3)})` : ''}`,
    ]
      .map(csvCell)
      .join(',')
  );
  for (let i = 0; i < c.elements.length; i += 1) {
    const el = c.elements[i];
    const phys = el.lengthM !== undefined ? `; l=${(el.lengthM * 1000).toFixed(3)} mm (vf=${el.velocityFactor ?? 1})` : '';
    const elLen =
      el.electricalLengthDeg !== undefined
        ? `θ=${el.electricalLengthDeg.toFixed(2)}° (${(el.electricalLengthWavelengths ?? el.electricalLengthDeg / 360).toFixed(4)} λ)${phys}`
        : '';
    lines.push(
      [
        'Matching Element',
        `#${i + 1} ${el.label}`,
        el.kind,
        el.placement,
        describeMatchingElement(el),
        `${el.isLossless ? 'Ideal lossless' : 'Lossy (explicit R)'}${elLen ? `; ${elLen}` : ''}`,
      ]
        .map(csvCell)
        .join(',')
    );
  }
  if (ms.sweep?.ok) {
    const bw = ms.sweep.bandwidth;
    lines.push(
      [
        'Matching Bandwidth',
        `RL >= ${bw.targetReturnLossDb.toFixed(1)} dB`,
        bw.bandwidthHz !== null ? `BW=${formatFrequencyHz(bw.bandwidthHz)}` : 'Unmatched at f0',
        bw.lowerEdgeHz !== null && bw.upperEdgeHz !== null
          ? `${formatFrequencyHz(bw.lowerEdgeHz)} – ${formatFrequencyHz(bw.upperEdgeHz)}`
          : '—',
        bw.fractionalBandwidthPct !== null ? `FBW=${bw.fractionalBandwidthPct.toFixed(2)}%` : '—',
        `BestRL=${bw.bestReturnLossDb === null ? '—' : Number.isFinite(bw.bestReturnLossDb) ? `${bw.bestReturnLossDb.toFixed(2)} dB` : '∞ dB'} @ ${bw.bestReturnLossHz !== null ? formatFrequencyHz(bw.bestReturnLossHz) : '—'}`,
      ]
        .map(csvCell)
        .join(',')
    );
  }
  if (ms.optimization?.ok) {
    const opt = ms.optimization;
    lines.push(
      [
        'Matching Optimization',
        opt.improved ? 'Improved' : 'No further improvement',
        `J_before=${opt.objectiveBefore.toExponential(4)}`,
        `J_after=${opt.objectiveAfter.toExponential(4)}`,
        `Iterations=${opt.iterations}`,
        'Local bounded search; global optimum NOT guaranteed',
      ]
        .map(csvCell)
        .join(',')
    );
  }
  if (ms.tradeoff?.available) {
    const t = ms.tradeoff;
    lines.push(
      [
        'Matching Active Trade-Off',
        formatFrequencyHz(t.frequencyHz),
        `GT: ${t.originalTransducerGainDb?.toFixed(2) ?? '—'} → ${t.matchedTransducerGainDb?.toFixed(2) ?? '—'} dB`,
        `GA: ${t.originalAvailableGainDb?.toFixed(2) ?? '—'} → ${t.matchedAvailableGainDb?.toFixed(2) ?? '—'} dB`,
        `NF: ${t.originalNoiseFigureDb?.toFixed(2) ?? '—'} → ${t.matchedNoiseFigureDb?.toFixed(2) ?? '—'} dB`,
        `Stab: ${t.originalStabilityClass ? getStabilityClassificationLabel(t.originalStabilityClass) : '—'} → ${t.matchedStabilityClass ? getStabilityClassificationLabel(t.matchedStabilityClass) : '—'}`,
      ]
        .map(csvCell)
        .join(',')
    );
  }
  if (ms.componentModelReport) {
    const cm = ms.componentModelReport;
    lines.push(
      [
        'Component Models Summary',
        `Mode=${cm.modelMode}`,
        `T_phys=${cm.physicalTempK} K; T0=${cm.referenceTempK} K`,
        `NoiseMode=${cm.noiseAccountingMode}`,
        `${cm.elementModels.length} elements`,
        cm.warnings.length ? `${cm.warnings.length} validity warnings` : 'No validity warnings',
      ]
        .map(csvCell)
        .join(',')
    );
    for (const em of cm.elementModels) {
      lines.push(
        [
          'Component Model',
          em.label,
          em.model.kind,
          em.summary,
          `ESR@f0=${em.esrAtCenterOhm !== null ? `${em.esrAtCenterOhm.toFixed(4)} Ω` : '—'}; Q@f0=${em.qAtCenter !== null ? em.qAtCenter.toFixed(2) : '—'}; SRF=${em.selfResonantFrequencyHz !== null ? formatFrequencyHz(em.selfResonantFrequencyHz) : '—'}`,
          `Validity=${em.validityAtCenter}${em.warnings.length ? `; ${em.warnings.join(' | ')}` : ''}`,
        ]
          .map(csvCell)
          .join(',')
      );
    }
    if (cm.comparison) {
      const c2 = cm.comparison;
      const fDb = (v: number | null) => (v === null ? '—' : Number.isFinite(v) ? `${v.toFixed(3)} dB` : v > 0 ? '∞ dB' : '−∞ dB');
      lines.push(
        [
          'Ideal vs Non-Ideal Comparison',
          `${c2.idealClassification} → ${c2.nonIdealClassification}`,
          `RL: ${fDb(c2.idealReturnLossDb)} → ${fDb(c2.nonIdealReturnLossDb)}`,
          `IL: ${fDb(c2.idealInsertionLossDb)} → ${fDb(c2.nonIdealInsertionLossDb)}`,
          `GT: ${fDb(c2.idealTransducerGainDb)} → ${fDb(c2.nonIdealTransducerGainDb)}; BW: ${c2.idealBandwidthHz !== null ? formatFrequencyHz(c2.idealBandwidthHz) : '—'} → ${c2.nonIdealBandwidthHz !== null ? formatFrequencyHz(c2.nonIdealBandwidthHz) : '—'}`,
          `PassiveNF: ${fDb(c2.idealNoiseFigureDb)} → ${fDb(c2.nonIdealNoiseFigureDb)}`,
        ]
          .map(csvCell)
          .join(',')
      );
    }
    for (const w of cm.warnings) {
      lines.push(['Component Model Warning', '', w, '', '', ''].map(csvCell).join(','));
    }
  }
  if (ms.toleranceReport) {
    const tr = ms.toleranceReport;
    const fmtStatVal = (v: number | null, unit: 'dB' | 'Hz') => {
      if (v === null || !Number.isFinite(v)) return '—';
      return unit === 'Hz' ? formatFrequencyHz(v) : `${v.toFixed(3)} dB`;
    };
    lines.push(
      [
        'Tolerance Analysis Summary',
        `Seed=${tr.seed}`,
        `Samples=${tr.sampleCountRequested} (valid=${tr.validSampleCount}, invalid=${tr.invalidSampleCount})`,
        `T_phys=${tr.physicalTempK} K; NoiseMode=${tr.noiseAccountingMode}`,
        `Yield=${tr.yield.estimatedYieldPct !== null ? `${tr.yield.estimatedYieldPct.toFixed(2)}%` : '—'} (${tr.yield.passingSamples}/${tr.yield.validSamples} valid passing)`,
        `WorstCase=${tr.worstCase.strategy} (${tr.worstCase.evaluatedCornerCount}/${tr.worstCase.totalPossibleCorners} corners; exhaustive=${tr.worstCase.isExhaustiveGlobalSearch ? 'yes' : 'no'})`,
      ]
        .map(csvCell)
        .join(',')
    );
    for (const cfg of tr.configuredEntries) {
      lines.push(
        [
          'Tolerance Config',
          cfg.elementLabel,
          `${cfg.parameter} nom=${cfg.nominalValue.toPrecision(5)} ${cfg.unit}`,
          cfg.toleranceSummary,
          cfg.distributionSummary,
          cfg.eSeriesSummary ?? 'No E-series rounding',
        ]
          .map(csvCell)
          .join(',')
      );
    }
    for (const pv of tr.preferredValues) {
      lines.push(
        [
          'E-Series Preferred Value',
          pv.elementLabel,
          `${pv.series} (${pv.usedAsCenter ? 'Used as analysis center' : 'Reference only'})`,
          `Req=${pv.requestedNominal.toPrecision(5)} ${pv.unit} -> Sel=${pv.selectedValue.toPrecision(5)} ${pv.unit}`,
          `Δ=${pv.relativeDeviationPct >= 0 ? '+' : ''}${pv.relativeDeviationPct.toFixed(3)}%`,
          pv.note,
        ]
          .map(csvCell)
          .join(',')
      );
    }
    for (const st of tr.statistics) {
      lines.push(
        [
          'Tolerance Statistic',
          st.label,
          `valid=${st.validCount}; invalid=${st.invalidCount}; nonFinite=${st.nonFiniteCount}`,
          `nom=${st.nominalIsInfinite ? '∞' : fmtStatVal(st.nominalValue, st.unit)}`,
          `min=${fmtStatVal(st.min, st.unit)}; max=${fmtStatVal(st.max, st.unit)}; mean=${fmtStatVal(st.mean, st.unit)}; std=${fmtStatVal(st.stdDev, st.unit)}`,
          `P5=${fmtStatVal(st.p5, st.unit)}; P50=${fmtStatVal(st.p50, st.unit)}; P95=${fmtStatVal(st.p95, st.unit)}`,
        ]
          .map(csvCell)
          .join(',')
      );
    }
    for (const mKey of Object.keys(tr.worstCase.metrics) as Array<keyof typeof tr.worstCase.metrics>) {
      const wm = tr.worstCase.metrics[mKey];
      lines.push(
        [
          'Tolerance Worst-Case',
          wm.label,
          `strategy=${tr.worstCase.strategy}; exhaustive=${tr.worstCase.isExhaustiveGlobalSearch ? 'yes' : 'no'}`,
          `min=${fmtStatVal(wm.minValue, wm.unit)} (${wm.minCornerLabel ?? '—'})`,
          `max=${fmtStatVal(wm.maxValue, wm.unit)} (${wm.maxCornerLabel ?? '—'})`,
          `valid=${wm.validCount}; invalid=${wm.invalidCount}`,
        ]
          .map(csvCell)
          .join(',')
      );
    }
    for (const s of tr.topSensitivities) {
      lines.push(
        [
          'Tolerance Sensitivity',
          `${s.elementLabel}.${s.parameter}`,
          s.metricLabel,
          `S=${s.normalizedSensitivity !== null ? s.normalizedSensitivity.toFixed(4) : '—'}`,
          `dy/dx=${s.rawDerivative !== null ? s.rawDerivative.toExponential(3) : '—'} (Δ=${(s.perturbationRelative * 100).toFixed(2)}%)`,
          s.interpretation,
        ]
          .map(csvCell)
          .join(',')
      );
    }
    for (const crit of tr.yield.perCriterion) {
      lines.push(
        [
          'Tolerance Yield Criterion',
          crit.label,
          `${crit.operator === 'gte' ? '>=' : '<='} ${crit.unit === 'Hz' ? formatFrequencyHz(crit.threshold) : `${crit.threshold} dB`}`,
          `pass=${crit.passCount}; fail=${crit.failCount}; unavail=${crit.unavailableCount}`,
          `passRate=${crit.passRatePct !== null ? `${crit.passRatePct.toFixed(2)}%` : '—'}`,
          tr.yield.assumptionsNote,
        ]
          .map(csvCell)
          .join(',')
      );
    }
    for (const diag of tr.invalidDiagnosticsSample) {
      lines.push(
        [
          'Tolerance Invalid Sample',
          `#${diag.sampleIndex}`,
          diag.kind,
          diag.reason,
          '',
          '',
        ]
          .map(csvCell)
          .join(',')
      );
    }
    for (const a of tr.assumptions) {
      lines.push(['Tolerance Assumption', '', a, '', '', ''].map(csvCell).join(','));
    }
    for (const l of tr.limitations) {
      lines.push(['Tolerance Limitation', '', l, '', '', ''].map(csvCell).join(','));
    }
  }
  if (ms.environmentalReport) {
    const er = ms.environmentalReport;
    const fmtEnvVal = (v: number | null, unit: 'dB' | 'Hz') => {
      if (v === null || !Number.isFinite(v)) return '—';
      return unit === 'Hz' ? formatFrequencyHz(v) : `${v.toFixed(3)} dB`;
    };
    lines.push(
      [
        'Environmental Robustness Summary',
        `${formatFrequencyHz(er.grid.freqStartHz)} – ${formatFrequencyHz(er.grid.freqStopHz)} (${er.grid.freqPoints} pts, ${er.grid.freqSpacing})`,
        `${er.grid.tempStartC} °C – ${er.grid.tempStopC} °C (${er.grid.tempPoints} pts, T_ref=${er.grid.refTempC} °C)`,
        `valid=${er.compliance.validGridPoints}/${er.compliance.totalGridPoints}; invalid=${er.compliance.invalidGridPoints}`,
        `noise=${er.noiseAccountingMode}`,
        er.usingEducationalExampleCoeffs
          ? 'Generic educational example coefficients (NOT manufacturer specs)'
          : 'User-configured temperature coefficients',
      ]
        .map(csvCell)
        .join(',')
    );
    for (const tm of er.tempModelEntries) {
      lines.push(
        [
          'Environmental Temp Model',
          tm.elementLabel,
          tm.kind,
          tm.summary,
          `offset=${tm.offsetC} °C`,
          '',
        ]
          .map(csvCell)
          .join(',')
      );
    }
    for (const cg of er.correlationGroups) {
      lines.push(
        [
          'Environmental Correlation Group',
          cg.name,
          cg.kind,
          `members=${cg.memberCount}`,
          cg.description,
          '',
        ]
          .map(csvCell)
          .join(',')
      );
    }
    for (const stat of er.statistics) {
      lines.push(
        [
          'Environmental Grid Stat',
          stat.label,
          `nom=${stat.nominalIsInfinite ? '∞' : fmtEnvVal(stat.nominalValue, stat.unit)}`,
          `min=${fmtEnvVal(stat.min, stat.unit)}; max=${fmtEnvVal(stat.max, stat.unit)}`,
          `mean=${fmtEnvVal(stat.mean, stat.unit)}; p5=${fmtEnvVal(stat.p5, stat.unit)}; p50=${fmtEnvVal(stat.p50, stat.unit)}; p95=${fmtEnvVal(stat.p95, stat.unit)}`,
          `valid=${stat.validCount}; invalid=${stat.invalidCount}`,
        ]
          .map(csvCell)
          .join(',')
      );
    }
    for (const wp of er.worstPoints) {
      lines.push(
        [
          'Environmental Worst Point',
          wp.label,
          wp.worstDirection,
          wp.value !== null && Number.isFinite(wp.value) ? `${wp.value.toFixed(3)} ${wp.unit}` : '—',
          wp.frequencyHz !== null ? formatFrequencyHz(wp.frequencyHz) : '—',
          wp.temperatureC !== null ? `${wp.temperatureC.toFixed(2)} °C` : '—',
        ]
          .map(csvCell)
          .join(',')
      );
    }
    lines.push(
      [
        'Environmental Operating-Region Compliance',
        er.compliance.mode,
        `threshold=${er.compliance.fractionThresholdPct.toFixed(1)}%`,
        `pass=${er.compliance.passingGridPoints}/${er.compliance.validGridPoints} valid`,
        `rate=${er.compliance.passingFractionPct !== null ? `${er.compliance.passingFractionPct.toFixed(2)}%` : '—'}`,
        er.compliance.regionCompliant === null
          ? 'Indeterminate'
          : er.compliance.regionCompliant
            ? 'COMPLIANT'
            : 'NON-COMPLIANT',
      ]
        .map(csvCell)
        .join(',')
    );
    for (const pc of er.compliance.perCriterion) {
      lines.push(
        [
          'Environmental Criterion',
          pc.label,
          `${pc.operator === 'gte' ? '>=' : '<='} ${pc.threshold} dB`,
          `pass=${pc.passCount}; fail=${pc.failCount}; unavail=${pc.unavailableCount}`,
          `passRate=${pc.passRatePct !== null ? `${pc.passRatePct.toFixed(2)}%` : '—'}`,
          '',
        ]
          .map(csvCell)
          .join(',')
      );
    }
    if (er.monteCarloYield?.executed) {
      const mc = er.monteCarloYield;
      lines.push(
        [
          'Environmental Tolerance-Aware Yield',
          `seed=${mc.seedUsed}`,
          `samples=${mc.sampleCountRequested} (valid=${mc.validDesigns}, invalid=${mc.invalidDesigns})`,
          `yield=${mc.estimatedYieldPct !== null ? `${mc.estimatedYieldPct.toFixed(2)}%` : '—'}`,
          `pass=${mc.passingDesigns}/${mc.validDesigns}`,
          mc.correlationSummary,
        ]
          .map(csvCell)
          .join(',')
      );
    }
    for (const diag of er.invalidDiagnosticsSample) {
      lines.push(
        [
          'Environmental Invalid Point',
          diag.frequencyHz !== null ? formatFrequencyHz(diag.frequencyHz) : '—',
          diag.temperatureC !== null ? `${diag.temperatureC.toFixed(2)} °C` : '—',
          diag.elementId ?? '',
          diag.reason,
          '',
        ]
          .map(csvCell)
          .join(',')
      );
    }
    for (const a of er.assumptions) {
      lines.push(['Environmental Assumption', '', a, '', '', ''].map(csvCell).join(','));
    }
    for (const l of er.limitations) {
      lines.push(['Environmental Limitation', '', l, '', '', ''].map(csvCell).join(','));
    }
  }
  if (ms.robustOptimizationReport) {
    const ro = ms.robustOptimizationReport;
    const fmtNum = (v: number | null, suffix = '') =>
      v === null || !Number.isFinite(v) ? '—' : `${v.toFixed(3)}${suffix}`;
    lines.push(
      [
        'Robust Optimization Summary',
        `scenario=${ro.scenarioMode}; alg=${ro.algorithm}`,
        `obj=${ro.objectiveKind} (${ro.objectiveStatistic})`,
        `seed=${ro.seed}; iter=${ro.iterationsCompleted}; evals=${ro.evaluationsPerformed}; cache=${ro.cacheHits}`,
        `term=${ro.terminationReason}`,
        `globalOptimum=NOT guaranteed; noise=${ro.noiseAccountingMode}`,
      ]
        .map(csvCell)
        .join(',')
    );
    lines.push(
      [
        'Robust Optimization Weights',
        `RL=${ro.weights.reflection}`,
        `GT=${ro.weights.transducerGain}`,
        `IL=${ro.weights.insertionLoss}`,
        `BW=${ro.weights.bandwidth}`,
        `NF=${ro.weights.noiseFigure}; yield=${ro.weights.yield}`,
      ]
        .map(csvCell)
        .join(',')
    );
    for (const v of ro.variables) {
      lines.push(
        [
          'Robust Opt Variable',
          `${v.elementLabel}.${v.field}`,
          `enabled=${v.enabled ? 'yes' : 'no'}`,
          `nom=${v.nominalValue.toPrecision(5)} ${v.unit}`,
          `bounds=[${v.lowerBound.toPrecision(4)}, ${v.upperBound.toPrecision(4)}] ${v.unit}`,
          `E-series=${v.preferredSeries ?? 'none'}`,
        ]
          .map(csvCell)
          .join(',')
      );
    }
    for (const cr of ro.constraints) {
      lines.push(
        [
          'Robust Opt Constraint',
          cr.label,
          `enabled=${cr.enabled ? 'yes' : 'no'}`,
          cr.metric,
          `${cr.operator === 'gte' ? '>=' : '<='} ${cr.threshold} ${cr.unit}`,
          '',
        ]
          .map(csvCell)
          .join(',')
      );
    }
    lines.push(
      [
        'Robust Opt Original',
        `feasible=${ro.originalSummary.feasible ? 'yes' : 'no'}`,
        `score=${fmtNum(ro.originalSummary.objectiveScore)}`,
        `RL_nom=${fmtNum(ro.originalSummary.nominalRlDb, ' dB')}; RL_worst=${fmtNum(ro.originalSummary.worstRlDb, ' dB')}`,
        `IL_worst=${fmtNum(ro.originalSummary.worstIlDb, ' dB')}; GT_worst=${fmtNum(ro.originalSummary.worstGainDb, ' dB')}`,
        `NF_worst=${fmtNum(ro.originalSummary.worstNfDb, ' dB')}; env=${fmtNum(ro.originalSummary.envCompliancePct, '%')}; yield=${fmtNum(ro.originalSummary.yieldPct, '%')}`,
      ]
        .map(csvCell)
        .join(',')
    );
    if (ro.bestFeasibleSummary) {
      const bf = ro.bestFeasibleSummary;
      lines.push(
        [
          'Robust Opt Best Feasible',
          bf.label,
          `score=${fmtNum(bf.objectiveScore)} (${bf.isPreferredVariant ? 'preferred' : 'continuous'})`,
          `RL_nom=${fmtNum(bf.nominalRlDb, ' dB')}; RL_worst=${fmtNum(bf.worstRlDb, ' dB')}`,
          `IL_worst=${fmtNum(bf.worstIlDb, ' dB')}; GT_worst=${fmtNum(bf.worstGainDb, ' dB')}`,
          `NF_worst=${fmtNum(bf.worstNfDb, ' dB')}; env=${fmtNum(bf.envCompliancePct, '%')}; yield=${fmtNum(bf.yieldPct, '%')}`,
        ]
          .map(csvCell)
          .join(',')
      );
    }
    for (const d of ro.variableDeltas) {
      lines.push(
        [
          'Robust Opt Variable Delta',
          `${d.elementLabel}.${d.field}`,
          `orig=${d.originalNominal.toPrecision(5)} ${d.unit}`,
          `opt=${d.optimizedValue.toPrecision(5)} ${d.unit}`,
          `Δ=${d.relativeDeltaPct.toFixed(2)}%`,
          d.preferredValue !== null ? `pref=${d.preferredValue.toPrecision(5)} ${d.unit} (${d.preferredDeviationPct?.toFixed(2) ?? '—'}%)` : '',
        ]
          .map(csvCell)
          .join(',')
      );
    }
    for (const a of ro.assumptions) {
      lines.push(['Robust Opt Assumption', '', a, '', '', ''].map(csvCell).join(','));
    }
    for (const l of ro.limitations) {
      lines.push(['Robust Opt Limitation', '', l, '', '', ''].map(csvCell).join(','));
    }
  }
  for (const a of ms.assumptions) {
    lines.push(['Matching Assumption', '', a, '', '', ''].map(csvCell).join(','));
  }
  for (const l of ms.limitations) {
    lines.push(['Matching Limitation', '', l, '', '', ''].map(csvCell).join(','));
  }
}

function renderMatchingSynthesisHtml(ms: MatchingReportData): string {
  const c = ms.candidate;
  const fmtRl = (v: number | null) =>
    v === null ? '—' : Number.isFinite(v) ? `${v.toFixed(2)} dB` : '∞ dB';
  const fmtVswr = (v: number | null) =>
    v === null ? '—' : Number.isFinite(v) ? v.toFixed(3) : '∞';
  const elemRows = c.elements
    .map(
      (el, idx) =>
        `<tr><td>#${idx + 1} ${escapeHtml(el.label)}</td><td>${escapeHtml(el.kind)}</td><td>${escapeHtml(el.placement)}</td><td class="num">${escapeHtml(describeMatchingElement(el))}</td><td>${el.isLossless ? 'Ideal lossless' : 'Lossy (explicit R)'}${el.lengthM !== undefined ? ` · l = ${(el.lengthM * 1000).toFixed(2)} mm` : ''}</td></tr>`
    )
    .join('');
  const bw = ms.sweep?.ok ? ms.sweep.bandwidth : null;
  const bwHtml = bw
    ? `<tr><td>Matching Bandwidth (RL ≥ ${bw.targetReturnLossDb.toFixed(1)} dB)</td><td class="num">${bw.bandwidthHz !== null ? escapeHtml(formatFrequencyHz(bw.bandwidthHz)) : '—'}</td><td>${bw.lowerEdgeHz !== null && bw.upperEdgeHz !== null ? `${escapeHtml(formatFrequencyHz(bw.lowerEdgeHz))} – ${escapeHtml(formatFrequencyHz(bw.upperEdgeHz))}${bw.fractionalBandwidthPct !== null ? ` (${bw.fractionalBandwidthPct.toFixed(2)}%)` : ''}` : 'Unmatched at center frequency'}</td></tr>`
    : '';
  const optHtml = ms.optimization?.ok
    ? `<tr><td>Band Optimization (Local Bounded)</td><td class="num">${ms.optimization.objectiveBefore.toExponential(3)} → ${ms.optimization.objectiveAfter.toExponential(3)}</td><td>${ms.optimization.iterations} iterations · Local optimum only (global optimum NOT guaranteed)</td></tr>`
    : '';
  const tr = ms.tradeoff;
  const tradeoffHtml =
    tr?.available
      ? `<h4>Active Two-Port Trade-Off @ ${escapeHtml(formatFrequencyHz(tr.frequencyHz))}</h4>
  <table>
    <thead><tr><th>Metric</th><th>Original Γ<sub>S</sub></th><th>Matched Γ<sub>S</sub></th></tr></thead>
    <tbody>
      <tr><td>Transducer Gain (G<sub>T</sub>)</td><td class="num">${tr.originalTransducerGainDb !== null ? `${tr.originalTransducerGainDb.toFixed(2)} dB` : '—'}</td><td class="num">${tr.matchedTransducerGainDb !== null ? `${tr.matchedTransducerGainDb.toFixed(2)} dB` : '—'}</td></tr>
      <tr><td>Available Gain (G<sub>A</sub>)</td><td class="num">${tr.originalAvailableGainDb !== null ? `${tr.originalAvailableGainDb.toFixed(2)} dB` : '—'}</td><td class="num">${tr.matchedAvailableGainDb !== null ? `${tr.matchedAvailableGainDb.toFixed(2)} dB` : '—'}</td></tr>
      <tr><td>Operating Gain (G<sub>P</sub>)</td><td class="num">${tr.originalOperatingGainDb !== null ? `${tr.originalOperatingGainDb.toFixed(2)} dB` : '—'}</td><td class="num">${tr.matchedOperatingGainDb !== null ? `${tr.matchedOperatingGainDb.toFixed(2)} dB` : '—'}</td></tr>
      <tr><td>Noise Figure (NF)</td><td class="num">${tr.originalNoiseFigureDb !== null ? `${tr.originalNoiseFigureDb.toFixed(2)} dB` : '—'}</td><td class="num">${tr.matchedNoiseFigureDb !== null ? `${tr.matchedNoiseFigureDb.toFixed(2)} dB` : '—'}</td></tr>
      <tr><td>Stability Class</td><td>${tr.originalStabilityClass ? escapeHtml(getStabilityClassificationLabel(tr.originalStabilityClass)) : '—'}</td><td>${tr.matchedStabilityClass ? escapeHtml(getStabilityClassificationLabel(tr.matchedStabilityClass)) : '—'}</td></tr>
    </tbody>
  </table>`
      : '';
  const assumptionsHtml = ms.assumptions.length
    ? `<p class="meta"><strong>Assumptions:</strong> ${ms.assumptions.map(escapeHtml).join(' ')}</p>`
    : '';
  const limitationsHtml = ms.limitations.length
    ? `<p class="meta"><strong>Limitations:</strong> ${ms.limitations.map(escapeHtml).join(' ')}</p>`
    : '';
  const cm = ms.componentModelReport;
  const fmtDbOpt = (v: number | null) =>
    v === null ? '—' : Number.isFinite(v) ? `${v.toFixed(2)} dB` : v > 0 ? '∞ dB' : '−∞ dB';
  const modelHtml = cm
    ? `<h4>Non-Ideal Component Models &amp; Loss-Aware Comparison</h4>
  <p class="meta">Mode: <strong>${escapeHtml(cm.modelMode)}</strong> · T<sub>phys</sub> = ${cm.physicalTempK} K · T<sub>0</sub> = ${cm.referenceTempK} K · Thermal noise accounting: ${escapeHtml(cm.noiseAccountingMode)}</p>
  <table>
    <thead><tr><th>Element</th><th>Kind</th><th>Model</th><th>ESR / Q @ f<sub>0</sub></th><th>SRF</th><th>Validity</th></tr></thead>
    <tbody>
      ${cm.elementModels
        .map(
          (em) =>
            `<tr><td>${escapeHtml(em.label)}</td><td>${escapeHtml(em.model.kind)}</td><td>${escapeHtml(em.summary)}</td><td class="num">${em.esrAtCenterOhm !== null ? `${em.esrAtCenterOhm.toFixed(3)} Ω` : '—'} / ${em.qAtCenter !== null ? em.qAtCenter.toFixed(1) : '—'}</td><td class="num">${em.selfResonantFrequencyHz !== null ? escapeHtml(formatFrequencyHz(em.selfResonantFrequencyHz)) : '—'}</td><td>${escapeHtml(em.validityAtCenter)}</td></tr>`
        )
        .join('')}
    </tbody>
  </table>
  ${
    cm.comparison
      ? `<table>
    <thead><tr><th>Metric @ f<sub>0</sub></th><th>Ideal (${escapeHtml(cm.comparison.idealClassification)})</th><th>Non-Ideal (${escapeHtml(cm.comparison.nonIdealClassification)})</th></tr></thead>
    <tbody>
      <tr><td>Return Loss</td><td class="num">${fmtDbOpt(cm.comparison.idealReturnLossDb)}</td><td class="num">${fmtDbOpt(cm.comparison.nonIdealReturnLossDb)}</td></tr>
      <tr><td>Insertion Loss</td><td class="num">${fmtDbOpt(cm.comparison.idealInsertionLossDb)}</td><td class="num">${fmtDbOpt(cm.comparison.nonIdealInsertionLossDb)}</td></tr>
      <tr><td>Transducer Gain (G<sub>T</sub>)</td><td class="num">${fmtDbOpt(cm.comparison.idealTransducerGainDb)}</td><td class="num">${fmtDbOpt(cm.comparison.nonIdealTransducerGainDb)}</td></tr>
      <tr><td>Matching Bandwidth</td><td class="num">${cm.comparison.idealBandwidthHz !== null ? escapeHtml(formatFrequencyHz(cm.comparison.idealBandwidthHz)) : '—'}</td><td class="num">${cm.comparison.nonIdealBandwidthHz !== null ? escapeHtml(formatFrequencyHz(cm.comparison.nonIdealBandwidthHz)) : '—'}</td></tr>
      <tr><td>Passive Thermal NF</td><td class="num">${fmtDbOpt(cm.comparison.idealNoiseFigureDb)}</td><td class="num">${fmtDbOpt(cm.comparison.nonIdealNoiseFigureDb)}</td></tr>
    </tbody>
  </table>`
      : ''
  }
  ${cm.warnings.length ? `<p class="meta"><strong>Component Model Warnings:</strong> ${cm.warnings.map(escapeHtml).join(' ')}</p>` : ''}`
    : '';
  const trRep = ms.toleranceReport;
  const fmtTolVal = (v: number | null, unit: 'dB' | 'Hz') => {
    if (v === null || !Number.isFinite(v)) return '—';
    return unit === 'Hz' ? escapeHtml(formatFrequencyHz(v)) : `${v.toFixed(2)} dB`;
  };
  const toleranceHtml = trRep
    ? `<h4>Tolerance, Sensitivity &amp; Manufacturing Yield Analysis</h4>
  <p class="meta">Seed: <strong>${trRep.seed}</strong> · Samples: <strong>${trRep.sampleCountRequested}</strong> (${trRep.validSampleCount} valid, ${trRep.invalidSampleCount} invalid) · Estimated Yield: <strong>${trRep.yield.estimatedYieldPct !== null ? `${trRep.yield.estimatedYieldPct.toFixed(2)}%` : '—'}</strong> (${trRep.yield.passingSamples}/${trRep.yield.validSamples} valid passing) · Worst-case: <strong>${escapeHtml(trRep.worstCase.strategy)}</strong> (${trRep.worstCase.evaluatedCornerCount}/${trRep.worstCase.totalPossibleCorners} corners; ${trRep.worstCase.isExhaustiveGlobalSearch ? 'exhaustive global' : 'bounded non-exhaustive'})</p>
  <table>
    <thead><tr><th>Element</th><th>Parameter</th><th>Nominal</th><th>Tolerance</th><th>Distribution</th><th>E-Series</th></tr></thead>
    <tbody>
      ${trRep.configuredEntries
        .map(
          (e) =>
            `<tr><td>${escapeHtml(e.elementLabel)}</td><td>${escapeHtml(e.parameter)}</td><td class="num">${e.nominalValue.toPrecision(5)} ${escapeHtml(e.unit)}</td><td>${escapeHtml(e.toleranceSummary)}</td><td>${escapeHtml(e.distributionSummary)}</td><td>${escapeHtml(e.eSeriesSummary ?? '—')}</td></tr>`
        )
        .join('')}
    </tbody>
  </table>
  <table>
    <thead><tr><th>Metric</th><th>Nominal</th><th>Min / Max</th><th>Mean ± σ</th><th>P5 / P50 / P95</th><th>Valid / Invalid</th></tr></thead>
    <tbody>
      ${trRep.statistics
        .map(
          (s) =>
            `<tr><td>${escapeHtml(s.label)}</td><td class="num">${s.nominalIsInfinite ? '∞' : fmtTolVal(s.nominalValue, s.unit)}</td><td class="num">${fmtTolVal(s.min, s.unit)} / ${fmtTolVal(s.max, s.unit)}</td><td class="num">${fmtTolVal(s.mean, s.unit)} ± ${s.stdDev !== null && Number.isFinite(s.stdDev) ? (s.unit === 'Hz' ? escapeHtml(formatFrequencyHz(s.stdDev)) : `${s.stdDev.toFixed(2)} dB`) : '—'}</td><td class="num">${fmtTolVal(s.p5, s.unit)} / ${fmtTolVal(s.p50, s.unit)} / ${fmtTolVal(s.p95, s.unit)}</td><td class="num">${s.validCount} / ${s.invalidCount}</td></tr>`
        )
        .join('')}
    </tbody>
  </table>
  ${
    trRep.yield.perCriterion.length
      ? `<table>
    <thead><tr><th>Acceptance Criterion</th><th>Limit</th><th>Pass / Fail / Unavail</th><th>Pass Rate</th></tr></thead>
    <tbody>
      ${trRep.yield.perCriterion
        .map(
          (cr) =>
            `<tr><td>${escapeHtml(cr.label)}</td><td class="num">${cr.operator === 'gte' ? '≥' : '≤'} ${cr.unit === 'Hz' ? escapeHtml(formatFrequencyHz(cr.threshold)) : `${cr.threshold} dB`}</td><td class="num">${cr.passCount} / ${cr.failCount} / ${cr.unavailableCount}</td><td class="num">${cr.passRatePct !== null ? `${cr.passRatePct.toFixed(2)}%` : '—'}</td></tr>`
        )
        .join('')}
    </tbody>
  </table>`
      : ''
  }
  ${
    trRep.topSensitivities.length
      ? `<table>
    <thead><tr><th>Component.Param</th><th>Metric</th><th>Normalized S<sub>y,x</sub></th><th>∂y/∂x</th></tr></thead>
    <tbody>
      ${trRep.topSensitivities
        .map(
          (s) =>
            `<tr><td>${escapeHtml(s.elementLabel)}.${escapeHtml(s.parameter)}</td><td>${escapeHtml(s.metricLabel)}</td><td class="num">${s.normalizedSensitivity !== null ? s.normalizedSensitivity.toFixed(4) : '—'}</td><td class="num">${s.rawDerivative !== null ? s.rawDerivative.toExponential(3) : '—'}</td></tr>`
        )
        .join('')}
    </tbody>
  </table>`
      : ''
  }
  <p class="meta"><strong>Worst-Case Strategy:</strong> ${escapeHtml(trRep.worstCase.strategyDescription)}</p>
  <p class="meta"><strong>Tolerance Assumptions:</strong> ${trRep.assumptions.map(escapeHtml).join(' ')}</p>
  <p class="meta"><strong>Tolerance Limitations:</strong> ${trRep.limitations.map(escapeHtml).join(' ')}</p>`
    : '';
  const erRep = ms.environmentalReport;
  const fmtEnvValHtml = (v: number | null, unit: 'dB' | 'Hz') => {
    if (v === null || !Number.isFinite(v)) return '—';
    return unit === 'Hz' ? escapeHtml(formatFrequencyHz(v)) : `${v.toFixed(2)} dB`;
  };
  const environmentalHtml = erRep
    ? `<h4>Frequency–Temperature Robustness Analysis</h4>
  <p class="meta">Grid: <strong>${escapeHtml(formatFrequencyHz(erRep.grid.freqStartHz))} – ${escapeHtml(formatFrequencyHz(erRep.grid.freqStopHz))}</strong> (${erRep.grid.freqPoints} pts, ${escapeHtml(erRep.grid.freqSpacing)}, f<sub>ref</sub>=${escapeHtml(formatFrequencyHz(erRep.grid.refFrequencyHz))}) × <strong>${erRep.grid.tempStartC} °C – ${erRep.grid.tempStopC} °C</strong> (${erRep.grid.tempPoints} pts, T<sub>ref</sub>=${erRep.grid.refTempC} °C) · Noise accounting: <strong>${escapeHtml(erRep.noiseAccountingMode)}</strong>${erRep.usingEducationalExampleCoeffs ? ' · <em>Generic educational example coefficients (NOT manufacturer specs)</em>' : ''}</p>
  <p class="meta"><strong>Operating-Region Compliance (Deterministic Grid):</strong> ${erRep.compliance.regionCompliant === null ? 'Indeterminate' : erRep.compliance.regionCompliant ? 'COMPLIANT' : 'NON-COMPLIANT'} · Mode: ${escapeHtml(erRep.compliance.mode)}${erRep.compliance.mode === 'fraction-threshold' ? ` (≥ ${erRep.compliance.fractionThresholdPct.toFixed(1)}%)` : ''} · ${erRep.compliance.passingGridPoints}/${erRep.compliance.validGridPoints} valid grid points passing (${erRep.compliance.passingFractionPct !== null ? `${erRep.compliance.passingFractionPct.toFixed(2)}%` : '—'}); ${erRep.compliance.invalidGridPoints} invalid excluded.${erRep.monteCarloYield?.executed ? `<br/><strong>Tolerance-Aware Manufacturing Yield (Statistical, Separate from Grid Compliance):</strong> ${erRep.monteCarloYield.estimatedYieldPct !== null ? `${erRep.monteCarloYield.estimatedYieldPct.toFixed(2)}%` : '—'} (${erRep.monteCarloYield.passingDesigns}/${erRep.monteCarloYield.validDesigns} valid sampled designs passing; ${erRep.monteCarloYield.invalidDesigns} invalid; seed=${erRep.monteCarloYield.seedUsed}; ${escapeHtml(erRep.monteCarloYield.correlationSummary)})` : ''}</p>
  <table>
    <thead><tr><th>Element</th><th>Kind</th><th>Temperature Model</th><th>Local Offset ΔT</th></tr></thead>
    <tbody>
      ${erRep.tempModelEntries
        .map(
          (tm) =>
            `<tr><td>${escapeHtml(tm.elementLabel)}</td><td>${escapeHtml(tm.kind)}</td><td>${escapeHtml(tm.summary)}</td><td class="num">${tm.offsetC.toFixed(1)} °C</td></tr>`
        )
        .join('')}
    </tbody>
  </table>
  ${
    erRep.correlationGroups.length
      ? `<table>
    <thead><tr><th>Correlation Group</th><th>Kind</th><th>Members</th><th>Specification</th></tr></thead>
    <tbody>
      ${erRep.correlationGroups
        .map(
          (cg) =>
            `<tr><td>${escapeHtml(cg.name)}</td><td>${escapeHtml(cg.kind)}</td><td class="num">${cg.memberCount}</td><td>${escapeHtml(cg.description)}</td></tr>`
        )
        .join('')}
    </tbody>
  </table>`
      : ''
  }
  <table>
    <thead><tr><th>Worst Operating Point</th><th>Direction</th><th>Worst Value</th><th>f @ Worst</th><th>T @ Worst</th><th>Nominal @ Ref</th></tr></thead>
    <tbody>
      ${erRep.worstPoints
        .map(
          (wp) =>
            `<tr><td>${escapeHtml(wp.label)}</td><td>${escapeHtml(wp.worstDirection)}</td><td class="num">${wp.value !== null && Number.isFinite(wp.value) ? `${wp.value.toFixed(2)} ${escapeHtml(wp.unit)}` : '—'}</td><td class="num">${wp.frequencyHz !== null ? escapeHtml(formatFrequencyHz(wp.frequencyHz)) : '—'}</td><td class="num">${wp.temperatureC !== null ? `${wp.temperatureC.toFixed(1)} °C` : '—'}</td><td class="num">${wp.nominalAtRefValue !== null && Number.isFinite(wp.nominalAtRefValue) ? `${wp.nominalAtRefValue.toFixed(2)} ${escapeHtml(wp.unit)}` : '—'}</td></tr>`
        )
        .join('')}
    </tbody>
  </table>
  <table>
    <thead><tr><th>Metric (Across Valid Grid Points)</th><th>Nominal @ Ref</th><th>Min / Max</th><th>Mean</th><th>P5 / P50 / P95</th><th>Valid / Invalid</th></tr></thead>
    <tbody>
      ${erRep.statistics
        .map(
          (s) =>
            `<tr><td>${escapeHtml(s.label)}</td><td class="num">${s.nominalIsInfinite ? '∞' : fmtEnvValHtml(s.nominalValue, s.unit)}</td><td class="num">${fmtEnvValHtml(s.min, s.unit)} / ${fmtEnvValHtml(s.max, s.unit)}</td><td class="num">${fmtEnvValHtml(s.mean, s.unit)}</td><td class="num">${fmtEnvValHtml(s.p5, s.unit)} / ${fmtEnvValHtml(s.p50, s.unit)} / ${fmtEnvValHtml(s.p95, s.unit)}</td><td class="num">${s.validCount} / ${s.invalidCount}</td></tr>`
        )
        .join('')}
    </tbody>
  </table>
  ${
    erRep.compliance.perCriterion.length
      ? `<table>
    <thead><tr><th>Environmental Criterion</th><th>Limit</th><th>Pass / Fail / Unavail</th><th>Pass Rate</th></tr></thead>
    <tbody>
      ${erRep.compliance.perCriterion
        .map(
          (cr) =>
            `<tr><td>${escapeHtml(cr.label)}</td><td class="num">${cr.operator === 'gte' ? '≥' : '≤'} ${cr.threshold} dB</td><td class="num">${cr.passCount} / ${cr.failCount} / ${cr.unavailableCount}</td><td class="num">${cr.passRatePct !== null ? `${cr.passRatePct.toFixed(2)}%` : '—'}</td></tr>`
        )
        .join('')}
    </tbody>
  </table>`
      : ''
  }
  <p class="meta"><strong>Environmental Assumptions:</strong> ${erRep.assumptions.map(escapeHtml).join(' ')}</p>
  <p class="meta"><strong>Environmental Limitations:</strong> ${erRep.limitations.map(escapeHtml).join(' ')}</p>`
    : '';
  const roRep = ms.robustOptimizationReport;
  const fmtRoNum = (v: number | null, suffix = '') =>
    v === null || !Number.isFinite(v) ? '—' : `${v.toFixed(2)}${suffix}`;
  const robustOptHtml = roRep
    ? `<h4>Robust RF Matching Network Optimization</h4>
  <p class="meta">Scenario: <strong>${escapeHtml(roRep.scenarioMode)}</strong> · Algorithm: <strong>${escapeHtml(roRep.algorithm)}</strong> (global optimum NOT guaranteed) · Objective: <strong>${escapeHtml(roRep.objectiveKind)}</strong> (${escapeHtml(roRep.objectiveStatistic)}, minimized normalized scalar score) · Seed: <strong>${roRep.seed}</strong> · Noise: <strong>${escapeHtml(roRep.noiseAccountingMode)}</strong><br/>
  Iterations: <strong>${roRep.iterationsCompleted}</strong> · Evaluations: <strong>${roRep.evaluationsPerformed}</strong> (cache hits: ${roRep.cacheHits}) · Termination: <strong>${escapeHtml(roRep.terminationReason)}</strong> — ${escapeHtml(roRep.terminationMessage)}</p>
  <table>
    <thead><tr><th>Variable</th><th>Enabled</th><th>Nominal</th><th>Bounds</th><th>E-Series</th></tr></thead>
    <tbody>
      ${roRep.variables
        .map(
          (v) =>
            `<tr><td>${escapeHtml(v.elementLabel)}.${escapeHtml(v.field)}</td><td>${v.enabled ? 'Yes' : 'Fixed'}</td><td class="num">${v.nominalValue.toPrecision(5)} ${escapeHtml(v.unit)}</td><td class="num">[${v.lowerBound.toPrecision(4)}, ${v.upperBound.toPrecision(4)}] ${escapeHtml(v.unit)}</td><td>${escapeHtml(v.preferredSeries ?? '—')}</td></tr>`
        )
        .join('')}
    </tbody>
  </table>
  <table>
    <thead><tr><th>Comparison Role</th><th>Feasible</th><th>Obj Score (↓)</th><th>Nom RL</th><th>Worst RL</th><th>Worst IL</th><th>Worst G<sub>T</sub></th><th>Worst NF</th><th>Env / Yield</th></tr></thead>
    <tbody>
      <tr><td>Original Design</td><td>${roRep.originalSummary.feasible ? 'Yes' : 'No'}</td><td class="num">${fmtRoNum(roRep.originalSummary.objectiveScore)}</td><td class="num">${fmtRoNum(roRep.originalSummary.nominalRlDb, ' dB')}</td><td class="num">${fmtRoNum(roRep.originalSummary.worstRlDb, ' dB')}</td><td class="num">${fmtRoNum(roRep.originalSummary.worstIlDb, ' dB')}</td><td class="num">${fmtRoNum(roRep.originalSummary.worstGainDb, ' dB')}</td><td class="num">${fmtRoNum(roRep.originalSummary.worstNfDb, ' dB')}</td><td class="num">${fmtRoNum(roRep.originalSummary.envCompliancePct, '%')} / ${fmtRoNum(roRep.originalSummary.yieldPct, '%')}</td></tr>
      ${
        roRep.bestFeasibleSummary
          ? `<tr><td>Best Feasible (${roRep.bestFeasibleSummary.isPreferredVariant ? 'Preferred E-Series' : 'Continuous'})</td><td>Yes</td><td class="num">${fmtRoNum(roRep.bestFeasibleSummary.objectiveScore)}</td><td class="num">${fmtRoNum(roRep.bestFeasibleSummary.nominalRlDb, ' dB')}</td><td class="num">${fmtRoNum(roRep.bestFeasibleSummary.worstRlDb, ' dB')}</td><td class="num">${fmtRoNum(roRep.bestFeasibleSummary.worstIlDb, ' dB')}</td><td class="num">${fmtRoNum(roRep.bestFeasibleSummary.worstGainDb, ' dB')}</td><td class="num">${fmtRoNum(roRep.bestFeasibleSummary.worstNfDb, ' dB')}</td><td class="num">${fmtRoNum(roRep.bestFeasibleSummary.envCompliancePct, '%')} / ${fmtRoNum(roRep.bestFeasibleSummary.yieldPct, '%')}</td></tr>`
          : `<tr><td colspan="9">No feasible candidate found within configured budget/constraints.</td></tr>`
      }
    </tbody>
  </table>
  <p class="meta"><strong>Robust Optimization Assumptions:</strong> ${roRep.assumptions.map(escapeHtml).join(' ')}</p>
  <p class="meta"><strong>Robust Optimization Limitations:</strong> ${roRep.limitations.map(escapeHtml).join(' ')}</p>`
    : '';
  return `<h3>Automated RF Impedance-Matching Network Synthesis</h3>
  <p class="meta"><strong>${escapeHtml(c.label)}</strong> · Topology: ${escapeHtml(c.topology)} (${escapeHtml(c.responseKind)}) · f<sub>0</sub> = ${escapeHtml(formatFrequencyHz(c.centerFrequencyHz))} · Z<sub>0</sub> = ${c.referenceImpedanceOhm} Ω<br/>
  Z<sub>S</sub> = ${escapeHtml(formatComplex(c.sourceImpedance, 3))} Ω · Z<sub>L</sub> = ${escapeHtml(formatComplex(c.loadImpedance, 3))} Ω · Target Z<sub>in</sub> = Z<sub>S</sub>* = ${escapeHtml(formatComplex(c.targetInputImpedance, 3))} Ω · ${c.isLossless ? 'Ideal lossless network' : 'Includes explicit resistive loss'}</p>
  <table>
    <thead><tr><th>Metric</th><th>Value</th><th>Notes</th></tr></thead>
    <tbody>
      <tr><td>Verified Input Impedance (Z<sub>in</sub>)</td><td class="num">${escapeHtml(formatComplex(c.inputImpedance, 4))} Ω</td><td>Residual vs Z<sub>S</sub>*: ${c.residualOhm.toFixed(4)} Ω</td></tr>
      <tr><td>Reflection Coefficient (Γ<sub>match</sub>)</td><td class="num">${escapeHtml(formatComplex(c.gammaMatch, 4))}</td><td>|Γ<sub>match</sub>| = ${c.gammaMatchMag.toFixed(5)}</td></tr>
      <tr><td>Return Loss / VSWR</td><td class="num">${fmtRl(c.returnLossDb)} / ${fmtVswr(c.vswr)}</td><td>${c.loadedQ !== null ? `Q = ${c.loadedQ.toFixed(3)}` : '—'}${c.minimumQ !== null ? ` (Q<sub>min</sub> = ${c.minimumQ.toFixed(3)})` : ''}</td></tr>
      ${bwHtml}
      ${optHtml}
    </tbody>
  </table>
  ${elemRows ? `<table><thead><tr><th>Element</th><th>Kind</th><th>Placement</th><th>Value / Electrical Length</th><th>Model</th></tr></thead><tbody>${elemRows}</tbody></table>` : ''}
  ${tradeoffHtml}
  ${modelHtml}
  ${toleranceHtml}
  ${environmentalHtml}
  ${robustOptHtml}
  ${assumptionsHtml}
  ${limitationsHtml}`;
}

function appendCascadedNoiseCsvRows(
  lines: string[],
  cn: CascadedNoiseReportData
): void {
  const pt = cn.selectedPoint;
  lines.push(
    [
      'Cascaded Noise Summary',
      cn.label,
      `${cn.stages.length} stages`,
      `Z0=${cn.referenceImpedanceOhm} Ω; T0=${cn.referenceTempK} K`,
      `ΓS=${formatComplex(cn.sourceGamma, 4)}; ΓL=${formatComplex(cn.loadGamma, 4)}`,
      `${cn.sweepSummary.validPointCount}/${cn.sweepSummary.totalPointCount} valid; excluded=${cn.excludedFrequenciesHz.length}; singular=${cn.sweepSummary.singularPointCount}; unstable=${cn.sweepSummary.unstablePointCount}`,
    ]
      .map(csvCell)
      .join(',')
  );
  for (const st of cn.stages) {
    lines.push(
      [
        'Cascaded Noise Stage Config',
        `#${st.position} ${st.name}`,
        `S=${st.sParamDatasetName} (${st.sParamSourceKind})`,
        `Noise=${st.noiseDatasetName} (${st.noiseSourceKind})`,
        `Z0=${st.referenceImpedanceOhm} Ω`,
        '',
      ]
        .map(csvCell)
        .join(',')
    );
  }
  lines.push(
    [
      'Cascaded Noise @ Selected Freq',
      formatFrequencyHz(cn.selectedFrequencyHz),
      pt.totalNoiseFigureDb !== null ? `NF=${pt.totalNoiseFigureDb.toFixed(4)} dB (F=${pt.totalNoiseFactor?.toFixed(6) ?? '—'})` : pt.status,
      `GA=${pt.availableGain?.db != null ? `${pt.availableGain.db.toFixed(2)} dB` : '—'}; GP=${pt.operatingGain?.db != null ? `${pt.operatingGain.db.toFixed(2)} dB` : '—'}; GT=${pt.transducerGain?.db != null ? `${pt.transducerGain.db.toFixed(2)} dB` : '—'}`,
      pt.equivalentNoiseParameters?.status === 'valid'
        ? `Eq: NFmin=${pt.equivalentNoiseParameters.nfMinDb?.toFixed(3)} dB; Γopt=${formatComplex(pt.equivalentNoiseParameters.gammaOpt!, 3)}; Rn=${pt.equivalentNoiseParameters.rnOhm?.toFixed(2)} Ω`
        : `Eq: ${pt.equivalentNoiseParameters?.status ?? 'unavailable'}`,
      pt.friisReference?.status === 'valid'
        ? `Friis Ref=${pt.friisReference.totalNoiseFigureDb?.toFixed(4)} dB (Δ=${pt.friisReference.deltaVsWaveDb?.toFixed(4)} dB)`
        : 'Friis=unavailable',
    ]
      .map(csvCell)
      .join(',')
  );
  lines.push(
    [
      'Cascaded Noise PSD',
      formatFrequencyHz(cn.selectedFrequencyHz),
      `kBT0=${pt.availableSourceNoisePsdWPerHz.toExponential(3)} W/Hz`,
      `SrcOut=${pt.sourceOutputNoisePsdWPerHz !== null ? pt.sourceOutputNoisePsdWPerHz.toExponential(3) : '—'} W/Hz`,
      `IntOut=${pt.internalOutputNoisePsdWPerHz !== null ? pt.internalOutputNoisePsdWPerHz.toExponential(3) : '—'} W/Hz`,
      `TotOut=${pt.totalOutputNoisePsdWPerHz !== null ? pt.totalOutputNoisePsdWPerHz.toExponential(3) : '—'} W/Hz`,
    ]
      .map(csvCell)
      .join(',')
  );
  for (const sc of pt.stageContributions) {
    lines.push(
      [
        'Cascaded Noise Contribution',
        `#${sc.position} ${sc.stageName}`,
        `StandaloneNF=${sc.standaloneMatchedNfDb !== null ? sc.standaloneMatchedNfDb.toFixed(3) : '—'} dB`,
        `GA=${sc.availableGain?.db != null ? `${sc.availableGain.db.toFixed(2)} dB` : '—'}`,
        `ΔF_in=${sc.inputReferredExcessF.toFixed(6)} (${sc.excessNoiseContributionPercent !== null ? `${sc.excessNoiseContributionPercent.toFixed(2)}%` : '—'})`,
        `CumulNF=${sc.cumulativeNoiseFigureDb !== null ? `${sc.cumulativeNoiseFigureDb.toFixed(3)} dB` : '—'}; Stab=${getStabilityClassificationLabel(sc.stageStability.classification)}; ${sc.mismatchNote}`,
      ]
        .map(csvCell)
        .join(',')
    );
  }
  for (const d of cn.diagnostics) {
    lines.push(
      ['Cascaded Noise Diagnostic', d.code, d.message, '', d.severity, d.suggestion ?? '']
        .map(csvCell)
        .join(',')
    );
  }
}

function renderCascadedNoiseHtml(cn: CascadedNoiseReportData): string {
  const pt = cn.selectedPoint;
  const stageRows = pt.stageContributions
    .map(
      (sc) =>
        `<tr><td>#${sc.position} ${escapeHtml(sc.stageName)}${sc.stageId === pt.dominantStageId ? ' <strong>(Dominant)</strong>' : ''}</td><td class="num">${sc.availableGain?.db != null ? `${sc.availableGain.db.toFixed(2)} dB` : '—'}</td><td class="num">${sc.standaloneMatchedNfDb !== null ? `${sc.standaloneMatchedNfDb.toFixed(3)} dB` : '—'}</td><td class="num">${sc.inputReferredExcessF.toFixed(5)}</td><td class="num">${sc.excessNoiseContributionPercent !== null ? `${sc.excessNoiseContributionPercent.toFixed(1)}%` : '—'}</td><td class="num">${sc.cumulativeNoiseFigureDb !== null ? `${sc.cumulativeNoiseFigureDb.toFixed(3)} dB` : '—'}</td><td><small>${escapeHtml(getStabilityClassificationLabel(sc.stageStability.classification))} · ${escapeHtml(sc.mismatchNote)}</small></td></tr>`
    )
    .join('');
  const eq = pt.equivalentNoiseParameters;
  const friis = pt.friisReference;
  return `<h3>Mismatch-Aware Cascaded RF Noise-Wave Analysis</h3>
  <p class="meta"><strong>${escapeHtml(cn.label)}</strong> · ${cn.stages.length} stages · Z<sub>0</sub> = ${cn.referenceImpedanceOhm} Ω · T<sub>0</sub> = ${cn.referenceTempK} K · f = ${escapeHtml(formatFrequencyHz(cn.selectedFrequencyHz))}<br/>
  Γ<sub>S</sub> = ${escapeHtml(formatComplex(cn.sourceGamma, 4))} · Γ<sub>L</sub> = ${escapeHtml(formatComplex(cn.loadGamma, 4))} · Valid points: ${cn.sweepSummary.validPointCount}/${cn.sweepSummary.totalPointCount} · Excluded unaligned: ${cn.excludedFrequenciesHz.length}</p>
  <table>
    <thead><tr><th>Metric</th><th>Value</th><th>Notes</th></tr></thead>
    <tbody>
      <tr><td>Total Noise Figure (Noise-Wave)</td><td class="num">${pt.totalNoiseFigureDb !== null ? `${pt.totalNoiseFigureDb.toFixed(3)} dB` : '—'}</td><td>F = ${pt.totalNoiseFactor !== null ? pt.totalNoiseFactor.toFixed(5) : escapeHtml(pt.status)}</td></tr>
      <tr><td>Matched Friis Reference</td><td class="num">${friis?.totalNoiseFigureDb != null ? `${friis.totalNoiseFigureDb.toFixed(3)} dB` : '—'}</td><td>${friis?.deltaVsWaveDb != null ? `Wave − Friis = ${friis.deltaVsWaveDb.toFixed(3)} dB` : 'Unavailable'}</td></tr>
      <tr><td>Power Gains (G<sub>A</sub> / G<sub>P</sub> / G<sub>T</sub>)</td><td class="num">${pt.availableGain?.db != null ? `${pt.availableGain.db.toFixed(2)}` : '—'} / ${pt.operatingGain?.db != null ? `${pt.operatingGain.db.toFixed(2)}` : '—'} / ${pt.transducerGain?.db != null ? `${pt.transducerGain.db.toFixed(2)}` : '—'} dB</td><td>Available, operating, and transducer gains</td></tr>
      <tr><td>Equivalent Noise Parameters</td><td class="num">${eq?.status === 'valid' ? `NFmin=${eq.nfMinDb?.toFixed(3)} dB, Rn=${eq.rnOhm?.toFixed(2)} Ω` : escapeHtml(eq?.status ?? 'unavailable')}</td><td>${eq?.gammaOpt ? `Γopt = ${escapeHtml(formatComplex(eq.gammaOpt, 3))} · ` : ''}${escapeHtml(eq?.note ?? '')}</td></tr>
      <tr><td>Output Noise PSD (Total / Source / Internal)</td><td class="num">${pt.totalOutputNoisePsdWPerHz !== null ? pt.totalOutputNoisePsdWPerHz.toExponential(2) : '—'} W/Hz</td><td>Src: ${pt.sourceOutputNoisePsdWPerHz !== null ? pt.sourceOutputNoisePsdWPerHz.toExponential(2) : '—'} · Int: ${pt.internalOutputNoisePsdWPerHz !== null ? pt.internalOutputNoisePsdWPerHz.toExponential(2) : '—'} W/Hz</td></tr>
      <tr><td>Cascade Stability</td><td class="num">${pt.cascadeStability ? escapeHtml(getStabilityClassificationLabel(pt.cascadeStability.classification)) : '—'}</td><td>${pt.cascadeTerminationStability ? escapeHtml(getStabilityClassificationLabel(pt.cascadeTerminationStability.classification)) : '—'}</td></tr>
    </tbody>
  </table>
  ${stageRows ? `<table><thead><tr><th>Stage</th><th>G<sub>A</sub></th><th>Standalone NF</th><th>ΔF<sub>in</sub></th><th>Share</th><th>Cumul. NF</th><th>Stability &amp; Mismatch</th></tr></thead><tbody>${stageRows}</tbody></table>` : ''}`;
}

function appendNoiseParameterCsvRows(
  lines: string[],
  np: NoiseParameterReportData
): void {
  const rec = np.selectedRecord;
  const ev = np.selectedEvaluation;
  lines.push(
    [
      'RF Noise Summary',
      np.datasetName,
      np.sourceKind,
      `Z0=${np.referenceImpedanceOhm} Ω`,
      `${formatFrequencyHz(np.startHz)} → ${formatFrequencyHz(np.stopHz)}`,
      `${np.pointCount} pts${np.importedMetadata ? `; file=${np.importedMetadata.filename}` : ''}`,
    ]
      .map(csvCell)
      .join(',')
  );
  lines.push(
    [
      'RF Noise @ Selected Freq',
      formatFrequencyHz(np.selectedFrequencyHz),
      `NFmin=${rec.nfMinDb.toFixed(3)} dB (Fmin=${rec.fMin.toFixed(5)})`,
      `Rn=${rec.rnOhm.toFixed(3)} Ω (rn=${rec.rnNormalized.toFixed(4)})`,
      `Γopt=${rec.gammaOptMag.toFixed(4)} ∠${rec.gammaOptPhaseDeg.toFixed(1)}°`,
      np.networkStabilityClassification
        ? `Network Stability=${getStabilityClassificationLabel(np.networkStabilityClassification)}`
        : 'Stability=not-evaluated',
    ]
      .map(csvCell)
      .join(',')
  );
  lines.push(
    [
      'RF Noise Evaluation',
      `ΓS=${formatComplex(ev.gammaS, 4)} (${ev.isGammaSPassive ? 'passive' : 'active'})`,
      ev.noiseFigureDb !== null ? `${ev.noiseFigureDb.toFixed(3)} dB` : '—',
      ev.noiseFactor !== null ? `F=${ev.noiseFactor.toFixed(5)}` : ev.status,
      ev.excessNoiseDb !== null ? `ΔNF=+${ev.excessNoiseDb.toFixed(3)} dB` : '—',
      ev.note,
    ]
      .map(csvCell)
      .join(',')
  );
  for (const c of np.activeCircles) {
    lines.push(
      [
        'Constant-NF Circle',
        `Target ${c.targetNfDb.toFixed(2)} dB (F=${c.targetNoiseFactor.toFixed(4)})`,
        c.status,
        c.noiseParamN !== null ? `N=${c.noiseParamN.toFixed(4)}` : '—',
        c.center && c.radius !== null ? `C=${formatComplex(c.center, 4)}; r=${c.radius.toFixed(4)}` : '—',
        c.note,
      ]
        .map(csvCell)
        .join(',')
    );
  }
  if (np.comparison) {
    const cmp = np.comparison;
    const pts = [cmp.noiseOptimal, cmp.gainOptimal, cmp.selected];
    for (const op of pts) {
      lines.push(
        [
          'Noise/Gain Comparison',
          op.label,
          op.noiseFigureDb !== null ? `NF=${op.noiseFigureDb.toFixed(3)} dB` : op.available ? '—' : 'unavailable',
          op.availableGain?.db != null ? `GA=${op.availableGain.db.toFixed(2)} dB` : 'GA=—',
          op.terminationStability ? getStabilityClassificationLabel(op.terminationStability) : getStabilityClassificationLabel(op.networkStability),
          op.available
            ? `ΓS=${op.gammaSMag?.toFixed(4)} ∠${op.gammaSPhaseDeg?.toFixed(1)}°; GT=${op.transducerGain?.db != null ? `${op.transducerGain.db.toFixed(2)} dB` : '—'}`
            : op.unavailableReason ?? '',
        ]
          .map(csvCell)
          .join(',')
      );
    }
  }
  for (const r of np.records) {
    lines.push(
      [
        'Noise Record',
        r.frequencyHz.toPrecision(6),
        r.nfMinDb.toFixed(4),
        `Fmin=${r.fMin.toFixed(5)}`,
        `Rn=${r.rnOhm.toFixed(3)} Ω`,
        `Γopt=${formatComplex(r.gammaOpt, 4)}`,
      ]
        .map(csvCell)
        .join(',')
    );
  }
  for (const d of np.diagnostics) {
    lines.push(
      ['Noise Diagnostic', d.code, d.message, '', d.severity, d.suggestion ?? '']
        .map(csvCell)
        .join(',')
    );
  }
}

function renderNoiseParameterHtml(np: NoiseParameterReportData): string {
  const rec = np.selectedRecord;
  const ev = np.selectedEvaluation;
  const circleRows = np.activeCircles
    .map(
      (c) =>
        `<tr><td class="num">${c.targetNfDb.toFixed(2)} dB</td><td class="num">${c.targetNoiseFactor.toFixed(4)}</td><td>${escapeHtml(c.status)}</td><td class="num">${c.noiseParamN !== null ? c.noiseParamN.toFixed(3) : '—'}</td><td class="num">${c.center ? escapeHtml(formatComplex(c.center, 4)) : '—'}</td><td class="num">${c.radius !== null ? c.radius.toFixed(4) : '—'}</td><td><small>${escapeHtml(c.note)}</small></td></tr>`
    )
    .join('');
  const cmpHtml = np.comparison
    ? `<h4>Noise-Optimal vs. Gain-Optimal Source Matching</h4>
  <p class="meta">${escapeHtml(np.comparison.summary)}</p>
  <table>
    <thead><tr><th>Operating Point</th><th>Γ<sub>S</sub></th><th>NF (dB)</th><th>G<sub>A</sub> (dB)</th><th>G<sub>T</sub> (dB)</th><th>Stability</th></tr></thead>
    <tbody>${[np.comparison.noiseOptimal, np.comparison.gainOptimal, np.comparison.selected]
      .map(
        (op) =>
          `<tr><td><strong>${escapeHtml(op.label)}</strong></td><td class="num">${op.gammaSMag !== null && op.gammaSPhaseDeg !== null ? `${op.gammaSMag.toFixed(3)} ∠${op.gammaSPhaseDeg.toFixed(1)}°` : '—'}</td><td class="num">${op.noiseFigureDb !== null ? op.noiseFigureDb.toFixed(3) : '—'}</td><td class="num">${op.availableGain?.db != null ? op.availableGain.db.toFixed(2) : '—'}</td><td class="num">${op.transducerGain?.db != null ? op.transducerGain.db.toFixed(2) : '—'}</td><td>${escapeHtml(getStabilityClassificationLabel(op.terminationStability ?? op.networkStability))}</td></tr>`
      )
      .join('')}</tbody>
  </table>`
    : '';
  const diagHtml =
    np.diagnostics.length > 0
      ? `<ul>${np.diagnostics.map((d) => `<li><strong>${escapeHtml(d.severity)}:</strong> ${escapeHtml(d.message)}</li>`).join('')}</ul>`
      : '';
  return `<h3>RF Two-Port Noise Parameters &amp; Constant-NF Circles</h3>
  <p class="meta"><strong>${escapeHtml(np.datasetName)}</strong> (provenance: ${escapeHtml(np.sourceKind)}${np.importedMetadata ? ` · file: <code>${escapeHtml(np.importedMetadata.filename)}</code>` : ''}) · Z<sub>0</sub> = ${np.referenceImpedanceOhm} Ω · ${escapeHtml(formatFrequencyHz(np.startHz))} → ${escapeHtml(formatFrequencyHz(np.stopHz))} (${np.pointCount} pts)<br/>
  Selected frequency: <strong>${escapeHtml(formatFrequencyHz(np.selectedFrequencyHz))}</strong> · Stability: ${escapeHtml(np.networkStabilityClassification ? getStabilityClassificationLabel(np.networkStabilityClassification) : 'Not evaluated')}</p>
  <table>
    <thead><tr><th>Parameter @ ${escapeHtml(formatFrequencyHz(np.selectedFrequencyHz))}</th><th>Value</th><th>Notes</th></tr></thead>
    <tbody>
      <tr><td>Minimum Noise Figure (NF<sub>min</sub>) / Factor (F<sub>min</sub>)</td><td class="num">${rec.nfMinDb.toFixed(3)} dB (F = ${rec.fMin.toFixed(5)})</td><td>Optimum achievable noise floor</td></tr>
      <tr><td>Optimum Source Reflection (Γ<sub>opt</sub>)</td><td class="num">${rec.gammaOptMag.toFixed(4)} ∠${rec.gammaOptPhaseDeg.toFixed(1)}° (${escapeHtml(formatComplex(rec.gammaOpt, 4))})</td><td>Complex Γ<sub>S</sub> minimizing NF</td></tr>
      <tr><td>Equivalent Noise Resistance (R<sub>n</sub> / r<sub>n</sub>)</td><td class="num">${rec.rnOhm.toFixed(3)} Ω (r<sub>n</sub> = ${rec.rnNormalized.toFixed(4)})</td><td>Mismatch sensitivity weighting</td></tr>
      <tr><td>Selected Source (Γ<sub>S</sub>)</td><td class="num">${ev.gammaSMag.toFixed(4)} ∠${ev.gammaSPhaseDeg.toFixed(1)}°</td><td>${ev.isGammaSPassive ? 'Passive (|ΓS| ≤ 1)' : 'Active (|ΓS| > 1)'}</td></tr>
      <tr><td>Calculated Noise Figure (NF) / Factor (F)</td><td class="num">${ev.noiseFigureDb !== null ? `${ev.noiseFigureDb.toFixed(3)} dB (F = ${ev.noiseFactor?.toFixed(5)})` : '—'}</td><td>${escapeHtml(ev.note)}</td></tr>
    </tbody>
  </table>
  ${circleRows ? `<h4>Constant-Noise-Figure Circles</h4><table><thead><tr><th>Target NF</th><th>F</th><th>Status</th><th>N</th><th>C<sub>F</sub></th><th>r<sub>F</sub></th><th>Notes</th></tr></thead><tbody>${circleRows}</tbody></table>` : ''}
  ${cmpHtml}
  ${diagHtml}`;
}

function csvCell(raw: string | number | null | undefined): string {
  const str = raw === null || raw === undefined ? '' : String(raw);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatEngineeringReportCsv(report: EngineeringReportData): string {
  const lines: string[] = [];
  lines.push(['Section', 'Field', 'Value', 'Unit', 'Quality/Status', 'Details'].map(csvCell).join(','));
  lines.push(['Metadata', 'Title', report.title, '', '', report.generatedAtIso].map(csvCell).join(','));
  lines.push(['Metadata', 'Experiment', report.experimentName, '', '', report.experimentId ?? 'sandbox'].map(csvCell).join(','));
  lines.push(['Metadata', 'Probed Node', report.probedNodeName, '', '', report.referenceNodeName ? `Ref: ${report.referenceNodeName}` : 'No ref'].map(csvCell).join(','));
  lines.push(['Simulation', 'Sample Rate', report.simulationConfig.sampleRateHz, 'Hz', '', `N = ${report.simulationConfig.sampleCount}`].map(csvCell).join(','));
  lines.push(['Simulation', 'Duration', report.simulationConfig.durationSec.toFixed(6), 's', '', `Δf = ${report.simulationConfig.dfHz.toFixed(2)} Hz`].map(csvCell).join(','));

  for (const c of report.components) {
    const paramSummary = c.parameters.map((p) => `${p.id}=${p.value}${p.unit ? ` ${p.unit}` : ''}`).join('; ');
    const impParts: string[] = [];
    if (c.impedance?.sourceImpedanceOhm != null) impParts.push(`Rs=${c.impedance.sourceImpedanceOhm} Ω`);
    if (c.impedance?.loadImpedanceOhm != null) impParts.push(`RL=${c.impedance.loadImpedanceOhm} Ω`);
    if (c.impedance?.referenceImpedanceOhm != null) impParts.push(`R0=${c.impedance.referenceImpedanceOhm} Ω`);
    if (c.impedance?.portImpedanceOhm != null) impParts.push(`Rport=${c.impedance.portImpedanceOhm} Ω`);
    if (c.noise?.noiseFigureDb != null) impParts.push(`NF=${c.noise.noiseFigureDb} dB`);
    if (c.noise?.noiseTemperatureK != null) impParts.push(`Te=${c.noise.noiseTemperatureK} K`);
    if (c.noise?.referenceTempK != null) impParts.push(`T0/T=${c.noise.referenceTempK} K`);
    if (c.noise?.noiseBandwidthHz != null) impParts.push(`B_noise=${c.noise.noiseBandwidthHz} Hz`);
    const details = impParts.length > 0 ? `${paramSummary}${paramSummary ? '; ' : ''}${impParts.join('; ')}` : paramSummary;
    lines.push(['Component', c.displayName, c.definitionType, '', '', details].map(csvCell).join(','));
  }

  if (report.impedanceSummary) {
    const s = report.impedanceSummary;
    if (s.sourceImpedanceOhm !== null) lines.push(['Impedance Summary', 'Source Resistance (Rs)', s.sourceImpedanceOhm, 'Ω', '', ''].map(csvCell).join(','));
    if (s.loadImpedanceOhm !== null) lines.push(['Impedance Summary', 'Load Resistance (RL)', s.loadImpedanceOhm, 'Ω', '', ''].map(csvCell).join(','));
    if (s.referenceImpedanceOhm !== null) lines.push(['Impedance Summary', 'Reference Impedance (R0)', s.referenceImpedanceOhm, 'Ω', '', ''].map(csvCell).join(','));
    if (s.portImpedanceOhm !== null) lines.push(['Impedance Summary', 'Port Impedance (Rport)', s.portImpedanceOhm, 'Ω', '', ''].map(csvCell).join(','));
    if (s.rmsCurrentA !== null) lines.push(['Impedance Summary', 'RMS Current', s.rmsCurrentA.toFixed(6), 'A', '', 'I_rms = V_rms / R'].map(csvCell).join(','));
    if (s.powerW !== null) lines.push(['Impedance Summary', 'Physical Power', s.powerW.toFixed(6), 'W', '', 'P = V_rms² / R'].map(csvCell).join(','));
    if (s.powerW !== null) lines.push(['Impedance Summary', 'Physical Power (dBm)', s.powerDbm !== null ? s.powerDbm.toFixed(2) : '−∞', 'dBm', '', '10 log₁₀(P / 1 mW)'].map(csvCell).join(','));
    if (s.powerW !== null) lines.push(['Impedance Summary', 'Physical Power (dBW)', s.powerDbw !== null ? s.powerDbw.toFixed(2) : '−∞', 'dBW', '', '10 log₁₀(P / 1 W)'].map(csvCell).join(','));
    if (s.reflectionCoefficient !== null) lines.push(['Impedance Summary', 'Reflection Coefficient (Γ)', s.reflectionCoefficient.toFixed(4), '—', s.isMatched ? 'matched' : 'mismatch', 'Γ = (RL − R0) / (RL + R0)'].map(csvCell).join(','));
    if (s.returnLossDb !== null) lines.push(['Impedance Summary', 'Return Loss (RL)', Number.isFinite(s.returnLossDb) ? s.returnLossDb.toFixed(2) : '∞ (matched)', 'dB', s.isMatched ? 'matched' : 'mismatch', 'RL = −20 log₁₀|Γ|'].map(csvCell).join(','));
    if (s.mismatchLossDb !== null) lines.push(['Impedance Summary', 'Mismatch Loss (ML)', s.mismatchLossDb.toFixed(3), 'dB', s.isMatched ? 'matched' : 'mismatch', 'ML = −10 log₁₀(1 − |Γ|²)'].map(csvCell).join(','));
  }

  for (const m of report.measurements) {
    lines.push(
      [
        `Measurement (${m.definition.category})`,
        m.definition.displayName,
        m.formattedValue,
        m.unit,
        m.quality,
        `${m.definition.formula} | ${m.basis}${m.warning ? ` | Warning: ${m.warning}` : ''}`,
      ]
        .map(csvCell)
        .join(',')
    );
  }

  for (const cmp of report.comparisons) {
    lines.push(
      [
        'Theoretical Comparison',
        cmp.label,
        cmp.measuredValue !== null ? cmp.measuredValue.toFixed(4) : '—',
        cmp.unit,
        cmp.status,
        `Theory=${cmp.theoreticalValue !== null ? cmp.theoreticalValue.toFixed(4) : '—'}; Diff=${cmp.absoluteDiff !== null ? cmp.absoluteDiff.toFixed(4) : '—'}; RelErr%=${cmp.relativeErrorPct !== null ? cmp.relativeErrorPct.toFixed(2) : '—'}; TolAbs=${cmp.toleranceAbs}`,
      ]
        .map(csvCell)
        .join(',')
    );
  }

  if (report.linkSummary?.selectedPath) {
    const ls = report.linkSummary;
    const p = ls.selectedPath;
    if (p) {
      lines.push(
        ['Link Path', 'Selected Path', p.label, '', p.isComplete ? 'complete' : 'partial', `${p.stageCount} stages; IDs=${p.componentIds.join('>')}`]
          .map(csvCell)
          .join(',')
      );
      for (const st of ls.stages) {
        const m = st.metrics;
        lines.push(
          [
            'Link Stage',
            `${st.index + 1}. ${st.sourceComponentName} → ${st.targetComponentName}`,
            m.voltageGainDb !== null ? m.voltageGainDb.toFixed(2) : '—',
            'dB (Gv)',
            st.quality,
            `Vin=${m.inputRmsV !== null ? m.inputRmsV.toFixed(4) : '—'} Vrms; Vout=${m.outputRmsV !== null ? m.outputRmsV.toFixed(4) : '—'} Vrms; ΔSNR=${m.snrDeltaDb !== null ? m.snrDeltaDb.toFixed(2) : '—'} dB${m.modulationSummary ? `; ${m.modulationSummary}` : ''}; ${m.linearCascadeNote}`,
          ]
            .map(csvCell)
            .join(',')
        );
      }
      if (ls.budget) {
        const b = ls.budget;
        lines.push(['Link Budget', 'Initial → Final RMS', b.initialRmsV !== null && b.finalRmsV !== null ? `${b.initialRmsV.toFixed(4)} → ${b.finalRmsV.toFixed(4)}` : '—', 'Vrms', b.isEndToEndGainValid ? 'valid' : 'unavailable', 'Measured end-to-end'].map(csvCell).join(','));
        if (b.endToEndVoltageGainDb !== null) lines.push(['Link Budget', 'End-to-End Voltage Gain', b.endToEndVoltageGainDb.toFixed(2), 'dB', b.hasNonLinearStages ? 'non-linear path' : 'linear', '20 log₁₀(V_out / V_in)'].map(csvCell).join(','));
        if (b.additiveLinearGainDb !== null) lines.push(['Link Budget', 'Additive Linear Gain (linear stages only)', b.additiveLinearGainDb.toFixed(2), 'dB', 'linear-only', 'Excludes modulators, detectors, probes'].map(csvCell).join(','));
        if (b.channelAttenuationDb !== null) lines.push(['Link Budget', 'Channel Attenuation', b.channelAttenuationDb.toFixed(2), 'dB', 'exact', 'Sum of attenuator-channel stages'].map(csvCell).join(','));
        if (b.totalInjectedNoisePowerV2 !== null) lines.push(['Link Budget', 'Deduplicated Injected Noise', b.totalInjectedNoisePowerV2.toExponential(3), 'V²', `${b.awgnStageCount} AWGN`, 'Summed per unique AWGN node'].map(csvCell).join(','));
        if (b.overallBandwidthHz !== null) lines.push(['Link Budget', 'Overall Bandwidth', b.overallBandwidthHz.toFixed(1), 'Hz', '', b.bandwidthBasis ?? ''].map(csvCell).join(','));
        if (b.totalDelayMs > 0) lines.push(['Link Budget', 'Total Propagation Delay', b.totalDelayMs.toFixed(2), 'ms', '', ''].map(csvCell).join(','));
      }
      for (const bn of ls.bottlenecks) {
        lines.push(
          ['Link Bottleneck', bn.title, bn.measuredValueLabel, '', `${bn.severity}/${bn.confidence}`, `${bn.componentName}: ${bn.whyItMatters} (${bn.calculationNote})`]
            .map(csvCell)
            .join(',')
        );
      }
      if (ls.friisNoise) {
        const fn = ls.friisNoise;
        lines.push(
          [
            'Noise Figure Summary',
            'Friis Cascade Valid',
            fn.valid ? 'true' : 'false',
            '',
            fn.valid ? 'valid' : 'unavailable',
            `T0=${fn.referenceTempK} K; B=${fn.noiseBandwidthHz ?? 'unset'} Hz; Plane=${fn.referencePlane ?? '—'}`,
          ]
            .map(csvCell)
            .join(',')
        );
        if (fn.valid) {
          if (fn.totalNoiseFactor !== null) {
            lines.push(['Noise Figure Summary', 'Total Noise Factor (F)', fn.totalNoiseFactor.toFixed(6), '—', 'exact', 'Friis linear power-gain cascade'].map(csvCell).join(','));
          }
          if (fn.totalNoiseFigureDb !== null) {
            lines.push(['Noise Figure Summary', 'Total Noise Figure (NF)', fn.totalNoiseFigureDb.toFixed(3), 'dB', 'exact', '10 log₁₀(F_total)'].map(csvCell).join(','));
          }
          if (fn.totalNoiseTemperatureK !== null) {
            lines.push(['Noise Figure Summary', 'Equivalent Noise Temperature (Te)', fn.totalNoiseTemperatureK.toFixed(2), 'K', 'exact', 'T0 · (F_total − 1)'].map(csvCell).join(','));
          }
          if (fn.totalInputReferredNoisePowerW !== null) {
            lines.push(['Noise Figure Summary', 'Input-Referred Noise Power', fn.totalInputReferredNoisePowerW.toExponential(4), 'W', 'exact', `k·(T0+Te)·B at B=${fn.noiseBandwidthHz} Hz`].map(csvCell).join(','));
          }
          if (fn.dominantStageName) {
            lines.push(['Noise Figure Summary', 'Dominant Noise Stage', fn.dominantStageName, '', '', 'Highest excess noise contribution'].map(csvCell).join(','));
          }
          for (const st of fn.stages) {
            lines.push(
              [
                'Friis Stage',
                `${st.index + 1}. ${st.componentName}`,
                st.noiseFigureDb.toFixed(3),
                'dB (NF)',
                st.source,
                `G_lin=${st.linearPowerGain.toFixed(4)}; G_dB=${st.powerGainDb.toFixed(2)}; F=${st.noiseFactor.toFixed(4)}; PrevG=${st.precedingGainProduct.toFixed(4)}; Term=${st.friisTerm.toFixed(5)}; Share=${st.contributionSharePct.toFixed(2)}%; Sens(-1dB)=${st.sensitivityDbPer1DbStageNf.toFixed(4)} dB`,
              ]
                .map(csvCell)
                .join(',')
            );
          }
        }
        for (const ms of fn.missingSpecifications) {
          lines.push(['Noise Figure Missing', 'Missing Specification', ms, '', 'unavailable', ''].map(csvCell).join(','));
        }
        for (const us of fn.unsupportedStages) {
          lines.push(['Noise Figure Unsupported', 'Unsupported Stage', us, '', 'unavailable', ''].map(csvCell).join(','));
        }
        for (const nw of fn.warnings) {
          lines.push(['Noise Figure Warning', '', nw, '', 'warning', ''].map(csvCell).join(','));
        }
      }
    }
  }

  if (report.rfAnalysis) {
    const rf = report.rfAnalysis;
    lines.push(['RF Analysis', 'Network', rf.networkLabel, '', rf.topology, rf.elementsSummary].map(csvCell).join(','));
    lines.push(['RF Analysis', 'Reference Impedance (Z0)', formatComplex(rf.referenceImpedance, 4), 'Ω', rf.isRealReference ? 'real' : 'complex', 'Γ = (ZL − Z0) / (ZL + Z0)'].map(csvCell).join(','));
    lines.push(['RF Analysis', 'Sweep Configuration', `${formatFrequencyHz(rf.sweepConfig.startHz)} → ${formatFrequencyHz(rf.sweepConfig.stopHz)}`, rf.sweepConfig.spacing, `${rf.sweepConfig.points} pts`, 'Analytical frequency-domain model only'].map(csvCell).join(','));
    if (rf.bestMatchPoint) {
      lines.push(['RF Analysis', 'Best Match', formatFrequencyHz(rf.bestMatchPoint.frequencyHz), '', `|Γ|=${rf.bestMatchPoint.reflectionMagnitude.toFixed(4)}`, `Z=${formatComplex(rf.bestMatchPoint.loadImpedance, 3)} Ω; RL=${rf.bestMatchPoint.returnLossDb === null ? '—' : Number.isFinite(rf.bestMatchPoint.returnLossDb) ? rf.bestMatchPoint.returnLossDb.toFixed(2) : '∞'} dB`].map(csvCell).join(','));
    }
    if (rf.worstMatchPoint) {
      lines.push(['RF Analysis', 'Worst Match', formatFrequencyHz(rf.worstMatchPoint.frequencyHz), '', `|Γ|=${rf.worstMatchPoint.reflectionMagnitude.toFixed(4)}`, `Z=${formatComplex(rf.worstMatchPoint.loadImpedance, 3)} Ω; RL=${rf.worstMatchPoint.returnLossDb === null ? '—' : Number.isFinite(rf.worstMatchPoint.returnLossDb) ? rf.worstMatchPoint.returnLossDb.toFixed(2) : '∞'} dB`].map(csvCell).join(','));
    }
    if (rf.powerAnalysis) {
      const pa = rf.powerAnalysis;
      lines.push(['RF Power Transfer', 'Delivered Power (PL)', pa.deliveredPowerW.toExponential(4), 'W', pa.isConjugateMatched ? 'conjugate-matched' : 'mismatch', pa.note].map(csvCell).join(','));
      if (pa.availablePowerW !== null) {
        lines.push(['RF Power Transfer', 'Available Power (Pav)', pa.availablePowerW.toExponential(4), 'W', '', `VS=${pa.openCircuitSourceVrms} Vrms; ZS=${formatComplex(pa.sourceImpedance, 2)} Ω`].map(csvCell).join(','));
      }
    }
    lines.push(['RF Sweep Header', 'Frequency (Hz)', 'Re(ZL) (Ω)', 'Im(ZL) (Ω)', '|Γ| / ∠Γ (°)', 'RL (dB); VSWR; ML (dB); |Γ|²'].map(csvCell).join(','));
    for (const pt of rf.points) {
      const rl = pt.returnLossDb === null ? '—' : Number.isFinite(pt.returnLossDb) ? pt.returnLossDb.toFixed(2) : '∞';
      const vswr = pt.vswr === null ? '—' : Number.isFinite(pt.vswr) ? pt.vswr.toFixed(3) : '∞';
      const ml = pt.mismatchLossDb === null ? '—' : Number.isFinite(pt.mismatchLossDb) ? pt.mismatchLossDb.toFixed(3) : '∞';
      const pref = pt.reflectedPowerFraction === null ? '—' : pt.reflectedPowerFraction.toFixed(4);
      lines.push(
        [
          'RF Sweep Point',
          pt.frequencyHz.toPrecision(6),
          pt.loadImpedance.re.toFixed(4),
          pt.loadImpedance.im.toFixed(4),
          `${pt.reflectionMagnitude.toFixed(5)} ∠${pt.reflectionPhaseDeg.toFixed(2)}°`,
          `RL=${rl}; VSWR=${vswr}; ML=${ml}; |Γ|²=${pref}`,
        ]
          .map(csvCell)
          .join(',')
      );
    }
  }

  if (report.transmissionLine) {
    const tl = report.transmissionLine;
    const a = tl.analysis;
    lines.push(['Transmission Line', 'Label', tl.label, '', a.mode, `l=${a.lengthM} m; f=${formatFrequencyHz(a.frequencyHz)}; vf=${a.velocityFactor.toFixed(4)}`].map(csvCell).join(','));
    lines.push(['Transmission Line', 'Characteristic Impedance (Z0)', formatComplex(a.characteristicImpedance, 4), 'Ω', a.isRealZ0 ? 'real' : 'complex', `γ=${formatComplex(a.gamma, 4)} m⁻¹`].map(csvCell).join(','));
    lines.push(['Transmission Line', 'Electrical Length', a.electricalLengthWavelengths.toFixed(5), 'λ', `${a.electricalLengthDeg.toFixed(2)}°`, `λ=${a.wavelengthM.toFixed(5)} m; β=${a.betaRadPerM.toFixed(4)} rad/m`].map(csvCell).join(','));
    lines.push(['Transmission Line', 'Attenuation (αl)', a.attenuationTotalDb.toFixed(4), 'dB', `${a.attenuationTotalNp.toFixed(4)} Np`, `α=${a.alphaDbPerM.toFixed(4)} dB/m`].map(csvCell).join(','));
    lines.push(['Transmission Line', 'Load Impedance (ZL)', a.loadIsOpenCircuit ? '∞ (Open)' : a.loadImpedance ? formatComplex(a.loadImpedance, 3) : '—', 'Ω', '', `ΓL=${formatComplex(a.gammaLoad, 4)}`].map(csvCell).join(','));
    lines.push(['Transmission Line', 'Input Impedance (Zin)', a.inputIsOpenCircuit ? '∞ (Open)' : a.inputImpedance ? formatComplex(a.inputImpedance, 3) : '—', 'Ω', '', `Γin=${formatComplex(a.gammaInput, 4)}`].map(csvCell).join(','));
    lines.push(['Transmission Line', 'VSWR (Load / Input)', `${a.vswrLoad !== null ? (Number.isFinite(a.vswrLoad) ? a.vswrLoad.toFixed(3) : '∞') : '—'} / ${a.vswrInput !== null ? (Number.isFinite(a.vswrInput) ? a.vswrInput.toFixed(3) : '∞') : '—'}`, '—', '', `RL_in=${a.returnLossInputDb !== null ? (Number.isFinite(a.returnLossInputDb) ? a.returnLossInputDb.toFixed(2) : '∞') : '—'} dB`].map(csvCell).join(','));
    if (a.power) {
      lines.push(['Transmission Line Power', 'Input Net → Load Delivered', `${(a.power.netPowerAtInputW * 1e3).toFixed(4)} → ${(a.power.deliveredPowerAtLoadW * 1e3).toFixed(4)}`, 'mW', '', `Loss=${(a.power.dissipatedLinePowerW * 1e3).toFixed(4)} mW; ${a.power.note}`].map(csvCell).join(','));
    }
    for (const pt of tl.sweepPoints) {
      lines.push(
        [
          'TL Sweep Point',
          pt.frequencyHz.toPrecision(6),
          pt.inputIsOpenCircuit ? '∞' : pt.inputImpedance ? formatComplex(pt.inputImpedance, 2) : '—',
          'Ω',
          `${pt.electricalLengthWavelengths.toFixed(4)} λ`,
          `Γin=${pt.reflectionMagnitudeInput.toFixed(4)} ∠${pt.reflectionPhaseInputDeg.toFixed(1)}°; αl=${pt.attenuationDb.toFixed(3)} dB`,
        ]
          .map(csvCell)
          .join(',')
      );
    }
  }

  if (report.twoPortSParameters) {
    const tp = report.twoPortSParameters;
    const ds = tp.activeDataset;
    lines.push(['Two-Port S-Parameters', 'Network', tp.label, '', tp.mode, `Active=${ds.name}; Z0=${tp.referenceImpedanceOhm} Ω; Source=${ds.sourceKind}`].map(csvCell).join(','));
    lines.push(['Two-Port S-Parameters', 'Sweep', `${formatFrequencyHz(tp.sweepConfig.startHz)} → ${formatFrequencyHz(tp.sweepConfig.stopHz)}`, tp.sweepConfig.spacing, `${ds.points.length} pts`, ds.equationsNote].map(csvCell).join(','));
    const importedEntries = [
      ...(ds.importedMetadata ? [{ scope: 'Active Dataset', meta: ds.importedMetadata }] : []),
      ...tp.cascadeStages
        .filter((s) => s.importedMetadata && s.id !== ds.id)
        .map((s) => ({ scope: `Stage: ${s.name}`, meta: s.importedMetadata! })),
    ];
    for (const entry of importedEntries) {
      const m = entry.meta;
      const warnSummary = m.validationWarnings.length > 0 ? m.validationWarnings.join(' | ') : 'None';
      const v2Extras: string[] = [];
      if (m.version) v2Extras.push(`Version=v${m.version}`);
      if (m.portCount) v2Extras.push(`Ports=${m.portCount}`);
      if (m.matrixFormat) v2Extras.push(`Matrix=${m.matrixFormat}`);
      if (m.twoPortDataOrder) v2Extras.push(`Order=${m.twoPortDataOrder}`);
      if (m.hasNoiseData !== undefined) {
        const rnUnitDesc =
          m.noiseResistanceUnit === 'normalized'
            ? ' (file Rn/Z0 dimensionless -> internal Rn in ohm)'
            : m.noiseResistanceUnit === 'ohm'
            ? ' (legacy unnormalized Rn in ohm; not reinterpreted)'
            : '';
        v2Extras.push(
          m.hasNoiseData
            ? `NoiseData=${m.noisePointCount ?? 0} pts${rnUnitDesc}`
            : 'NoiseData=None'
        );
      }
      const notes = [
        ...v2Extras,
        `Range=${formatFrequencyHz(m.startHz)} → ${formatFrequencyHz(m.stopHz)}`,
        `Warnings=${warnSummary}`,
      ].join('; ');
      lines.push(
        [
          'Touchstone Import Metadata',
          entry.scope,
          m.filename,
          `${m.originalFrequencyUnit} S ${m.originalFormat}`,
          `Z0=${m.referenceImpedanceOhm} Ω; ${m.pointCount} pts`,
          notes,
        ]
          .map(csvCell)
          .join(',')
      );
    }
    if (tp.cascadeStages.length >= 2) {
      lines.push(['Two-Port Cascade', 'Stage Order', tp.cascadeStages.map((s) => s.name).join(' → '), '', `${tp.cascadeStages.length} stages`, 'Exact ABCD matrix product T_total = T1·T2·…·Tn'].map(csvCell).join(','));
      for (let sIdx = 0; sIdx < tp.cascadeStages.length; sIdx += 1) {
        const st = tp.cascadeStages[sIdx];
        const pt = st.points[Math.min(tp.selectedIndex, st.points.length - 1)];
        if (pt) {
          lines.push(['Two-Port Stage', `${sIdx + 1}. ${st.name} @ ${formatFrequencyHz(pt.frequencyHz)}`, pt.metrics.insertionLossDb !== null && Number.isFinite(pt.metrics.insertionLossDb) ? pt.metrics.insertionLossDb.toFixed(2) : '—', 'dB (IL)', pt.diagnostics.isPassive ? 'passive' : 'non-passive', `|S11|=${pt.metrics.s11.magnitude.toFixed(4)}; |S21|=${pt.metrics.s21.magnitude.toFixed(4)} ∠${pt.metrics.s21.phaseDeg.toFixed(1)}°`].map(csvCell).join(','));
        }
      }
    }
    lines.push(['Two-Port Diagnostics', 'Reciprocity / Passivity / Losslessness / Stability', `${ds.diagnostics.allReciprocal ? 'Yes' : 'No'} / ${ds.diagnostics.allPassive ? 'Yes' : 'No'} / ${ds.diagnostics.allLossless ? 'Yes' : 'No'} / ${tp.stability ? getStabilityClassificationLabel(tp.stability.summary.overallClassification) : 'Not evaluated'}`, '', `${ds.diagnostics.conversionSingularityCount} singularities`, ds.diagnostics.stabilityNote].map(csvCell).join(','));
    if (tp.stability) {
      const st = tp.stability;
      const sp = st.selectedPoint;
      const fmtNum = (v: number | null) => (v === null || !Number.isFinite(v) ? '—' : v.toFixed(4));
      lines.push(
        [
          'Stability Summary',
          st.datasetName,
          getStabilityClassificationLabel(st.summary.overallClassification),
          `${st.summary.unconditionallyStableCount}/${st.summary.totalPoints} unconditional`,
          `Z0=${st.referenceImpedanceOhm} Ω; ${formatFrequencyHz(st.startHz)} → ${formatFrequencyHz(st.stopHz)}`,
          st.summary.overallSummary,
        ]
          .map(csvCell)
          .join(',')
      );
      lines.push(
        [
          'Stability @ Selected Freq',
          formatFrequencyHz(st.selectedFrequencyHz),
          `K=${fmtNum(sp.k)}; |Δ|=${fmtNum(sp.deltaMag)}`,
          `μ=${fmtNum(sp.mu)}; μ'=${fmtNum(sp.muPrime)}`,
          getStabilityClassificationLabel(sp.classification),
          `Δ=${sp.delta ? formatComplex(sp.delta, 4) : '—'}`,
        ]
          .map(csvCell)
          .join(',')
      );
      lines.push(
        ['Stability Circle (Load Γ_L)', formatFrequencyHz(st.selectedFrequencyHz), sp.loadCircle.status, sp.loadCircle.stableRegion, '', formatStabilityCircleSummary(sp.loadCircle)]
          .map(csvCell)
          .join(',')
      );
      lines.push(
        ['Stability Circle (Source Γ_S)', formatFrequencyHz(st.selectedFrequencyHz), sp.sourceCircle.status, sp.sourceCircle.stableRegion, '', formatStabilityCircleSummary(sp.sourceCircle)]
          .map(csvCell)
          .join(',')
      );
      if (sp.terminationAnalysis) {
        const ta = sp.terminationAnalysis;
        lines.push(
          [
            'Stability Termination',
            `Γ_S=${formatComplex(ta.gammaS, 3)}; Γ_L=${formatComplex(ta.gammaL, 3)}`,
            `Γ_in=${ta.gammaIn ? formatComplex(ta.gammaIn, 3) : 'singular'}`,
            `Γ_out=${ta.gammaOut ? formatComplex(ta.gammaOut, 3) : 'singular'}`,
            `Margin=${fmtNum(ta.stabilityMargin)}`,
            ta.summary,
          ]
            .map(csvCell)
            .join(',')
        );
      }
      if (sp.diagnostics.length > 0) {
        lines.push(
          ['Stability Diagnostics', formatFrequencyHz(st.selectedFrequencyHz), `${sp.diagnostics.length} note(s)`, '', '', sp.diagnostics.map((d) => `${d.severity}:${d.message}`).join(' | ')]
            .map(csvCell)
            .join(',')
        );
      }
    }
    if (tp.gain) {
      const gn = tp.gain;
      const ev = gn.selectedEvaluation;
      const scm = gn.selectedScm;
      const fmtDb = (v: number | null) => (v === null || !Number.isFinite(v) ? '—' : `${v.toFixed(2)} dB`);
      lines.push(
        [
          'Gain Summary',
          gn.datasetName,
          `G_T=${fmtDb(ev.transducerGain.db)}; G_A=${fmtDb(ev.availableGain.db)}; G_P=${fmtDb(ev.operatingGain.db)}`,
          `MAG=${fmtDb(ev.mag.db)}; MSG=${fmtDb(ev.msg.db)}`,
          `Z0=${gn.referenceImpedanceOhm} Ω; f=${formatFrequencyHz(gn.selectedFrequencyHz)}`,
          gn.summary.overallNote,
        ]
          .map(csvCell)
          .join(',')
      );
      lines.push(
        [
          'Gain Terminations & Stability',
          formatFrequencyHz(gn.selectedFrequencyHz),
          `Γ_S=${formatComplex(ev.gammaS, 3)} (${ev.isGammaSPassive ? 'passive' : 'active'})`,
          `Γ_L=${formatComplex(ev.gammaL, 3)} (${ev.isGammaLPassive ? 'passive' : 'active'})`,
          getStabilityClassificationLabel(ev.stabilityClassification),
          `Source=${gn.sourceKind}; MAG status=${ev.mag.status}; MSG status=${ev.msg.status}`,
        ]
          .map(csvCell)
          .join(',')
      );
      const rec = scm.solutions.find((s) => s.id === scm.recommendedSolutionId) ?? null;
      lines.push(
        [
          'Simultaneous Conjugate Match',
          formatFrequencyHz(gn.selectedFrequencyHz),
          scm.status,
          rec ? `Γ_MS=${rec.gammaSMag.toFixed(3)} ∠${rec.gammaSPhaseDeg.toFixed(1)}°` : 'None',
          rec ? `Γ_ML=${rec.gammaLMag.toFixed(3)} ∠${rec.gammaLPhaseDeg.toFixed(1)}°` : 'None',
          scm.summary,
        ]
          .map(csvCell)
          .join(',')
      );
    }
    if (tp.noiseParameters) {
      appendNoiseParameterCsvRows(lines, tp.noiseParameters);
    }
    if (tp.cascadedNoise) {
      appendCascadedNoiseCsvRows(lines, tp.cascadedNoise);
    }
    if (tp.matchingSynthesis) {
      appendMatchingSynthesisCsvRows(lines, tp.matchingSynthesis);
    }
    lines.push(['Two-Port Header', 'Frequency (Hz)', 'S11 (mag ∠deg)', 'S12 (mag ∠deg)', 'S21 (mag ∠deg); S22 (mag ∠deg)', 'RL_in (dB); IL (dB); τg21 (s); A; B(Ω); C(S); D'].map(csvCell).join(','));
    for (let i = 0; i < ds.points.length; i += 1) {
      const pt = ds.points[i];
      const rlIn = pt.metrics.returnLossInDb === null ? '—' : Number.isFinite(pt.metrics.returnLossInDb) ? pt.metrics.returnLossInDb.toFixed(2) : '∞';
      const il = pt.metrics.insertionLossDb === null ? '—' : Number.isFinite(pt.metrics.insertionLossDb) ? pt.metrics.insertionLossDb.toFixed(2) : '∞';
      const gd = pt.groupDelay21Sec !== null && Number.isFinite(pt.groupDelay21Sec) ? pt.groupDelay21Sec.toExponential(3) : '—';
      const abcdStr = pt.abcd
        ? `A=${formatComplex(pt.abcd.a, 3)}; B=${formatComplex(pt.abcd.b, 2)}; C=${formatComplex(pt.abcd.c, 4)}; D=${formatComplex(pt.abcd.d, 3)}`
        : 'ABCD=singular';
      lines.push(
        [
          'Two-Port Point',
          pt.frequencyHz.toPrecision(6),
          `${pt.metrics.s11.magnitude.toFixed(4)} ∠${pt.metrics.s11.phaseDeg.toFixed(1)}°`,
          `${pt.metrics.s12.magnitude.toFixed(4)} ∠${pt.metrics.s12.phaseDeg.toFixed(1)}°`,
          `S21=${pt.metrics.s21.magnitude.toFixed(4)} ∠${pt.metrics.s21.phaseDeg.toFixed(1)}°; S22=${pt.metrics.s22.magnitude.toFixed(4)} ∠${pt.metrics.s22.phaseDeg.toFixed(1)}°`,
          `RL=${rlIn}; IL=${il}; τg21=${gd}; ${abcdStr}`,
        ]
          .map(csvCell)
          .join(',')
      );
    }
  }

  if (report.noiseParameters && !report.twoPortSParameters?.noiseParameters) {
    appendNoiseParameterCsvRows(lines, report.noiseParameters);
  }
  if (report.cascadedNoise && !report.twoPortSParameters?.cascadedNoise) {
    appendCascadedNoiseCsvRows(lines, report.cascadedNoise);
  }

  for (const w of report.warnings) {
    lines.push(['Warning', '', w, '', '', ''].map(csvCell).join(','));
  }
  for (const a of report.assumptions) {
    lines.push(['Assumption', '', a, '', '', ''].map(csvCell).join(','));
  }
  if (report.studentConclusion) {
    lines.push(['Conclusion', 'Student Conclusion', report.studentConclusion, '', '', ''].map(csvCell).join(','));
  }

  return lines.join('\n');
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatEngineeringReportHtml(report: EngineeringReportData): string {
  const componentRows = report.components
    .map((c) => {
      const paramsText = c.parameters
        .map((p) => `${escapeHtml(p.label)}: ${escapeHtml(p.value)}${p.unit ? ` ${escapeHtml(p.unit)}` : ''}`)
        .join(' · ');
      const impParts: string[] = [];
      if (c.impedance?.sourceImpedanceOhm != null) impParts.push(`R<sub>S</sub>: ${escapeHtml(String(c.impedance.sourceImpedanceOhm))} Ω`);
      if (c.impedance?.loadImpedanceOhm != null) impParts.push(`R<sub>L</sub>: ${escapeHtml(String(c.impedance.loadImpedanceOhm))} Ω`);
      if (c.impedance?.referenceImpedanceOhm != null) impParts.push(`R<sub>0</sub>: ${escapeHtml(String(c.impedance.referenceImpedanceOhm))} Ω`);
      if (c.impedance?.portImpedanceOhm != null) impParts.push(`R<sub>port</sub>: ${escapeHtml(String(c.impedance.portImpedanceOhm))} Ω`);
      if (c.noise?.noiseFigureDb != null) impParts.push(`NF: ${escapeHtml(String(c.noise.noiseFigureDb))} dB`);
      if (c.noise?.noiseTemperatureK != null) impParts.push(`T<sub>e</sub>: ${escapeHtml(String(c.noise.noiseTemperatureK))} K`);
      if (c.noise?.referenceTempK != null) impParts.push(`T<sub>0</sub>/T: ${escapeHtml(String(c.noise.referenceTempK))} K`);
      if (c.noise?.noiseBandwidthHz != null) impParts.push(`B<sub>noise</sub>: ${escapeHtml(String(c.noise.noiseBandwidthHz))} Hz`);
      const combined = impParts.length > 0 ? `${paramsText}${paramsText ? ' · ' : ''}${impParts.join(' · ')}` : paramsText;
      return `<tr><td><strong>${escapeHtml(c.displayName)}</strong></td><td>${escapeHtml(c.definitionType)}</td><td>${combined || '—'}</td></tr>`;
    })
    .join('');

  const impedanceRows: string[] = [];
  if (report.impedanceSummary) {
    const s = report.impedanceSummary;
    if (s.sourceImpedanceOhm !== null) impedanceRows.push(`<tr><td>Source Resistance (R<sub>S</sub>)</td><td class="num">${s.sourceImpedanceOhm.toFixed(2)}</td><td>Ω</td></tr>`);
    if (s.loadImpedanceOhm !== null) impedanceRows.push(`<tr><td>Load Resistance (R<sub>L</sub>)</td><td class="num">${s.loadImpedanceOhm.toFixed(2)}</td><td>Ω</td></tr>`);
    if (s.referenceImpedanceOhm !== null) impedanceRows.push(`<tr><td>Reference Impedance (R<sub>0</sub>)</td><td class="num">${s.referenceImpedanceOhm.toFixed(2)}</td><td>Ω</td></tr>`);
    if (s.portImpedanceOhm !== null) impedanceRows.push(`<tr><td>Port Impedance (R<sub>port</sub>)</td><td class="num">${s.portImpedanceOhm.toFixed(2)}</td><td>Ω</td></tr>`);
    if (s.rmsCurrentA !== null) impedanceRows.push(`<tr><td>RMS Load Current (I<sub>rms</sub>)</td><td class="num">${s.rmsCurrentA.toFixed(6)}</td><td>A</td></tr>`);
    if (s.powerW !== null) impedanceRows.push(`<tr><td>Physical Power (P)</td><td class="num">${s.powerW.toFixed(6)}</td><td>W</td></tr>`);
    if (s.powerW !== null) impedanceRows.push(`<tr><td>Physical Power Level (dBm)</td><td class="num">${s.powerDbm !== null ? s.powerDbm.toFixed(2) : '−∞'}</td><td>dBm</td></tr>`);
    if (s.powerW !== null) impedanceRows.push(`<tr><td>Physical Power Level (dBW)</td><td class="num">${s.powerDbw !== null ? s.powerDbw.toFixed(2) : '−∞'}</td><td>dBW</td></tr>`);
    if (s.reflectionCoefficient !== null) impedanceRows.push(`<tr><td>Reflection Coefficient (Γ)</td><td class="num">${s.reflectionCoefficient.toFixed(4)}</td><td>—</td></tr>`);
    if (s.returnLossDb !== null) impedanceRows.push(`<tr><td>Return Loss (RL)</td><td class="num">${Number.isFinite(s.returnLossDb) ? s.returnLossDb.toFixed(2) : '∞ (matched)'}</td><td>dB</td></tr>`);
    if (s.mismatchLossDb !== null) impedanceRows.push(`<tr><td>Mismatch Loss (ML)</td><td class="num">${s.mismatchLossDb.toFixed(3)}</td><td>dB</td></tr>`);
  }
  const impedanceSummaryHtml =
    impedanceRows.length > 0
      ? `<h2>Impedance, Physical Power &amp; Matching Summary</h2>
  <table>
    <thead><tr><th>Quantity</th><th>Value</th><th>Unit</th></tr></thead>
    <tbody>${impedanceRows.join('')}</tbody>
  </table>`
      : '';

  const measurementRows = report.measurements
    .map(
      (m) =>
        `<tr><td>${escapeHtml(m.definition.displayName)}</td><td class="num">${escapeHtml(m.formattedValue)}</td><td>${escapeHtml(m.unit)}</td><td>${escapeHtml(m.quality)}</td><td><code>${escapeHtml(m.definition.formula)}</code><br><small>${escapeHtml(m.basis)}${m.warning ? ` — <em>${escapeHtml(m.warning)}</em>` : ''}</small></td></tr>`
    )
    .join('');

  const comparisonRows = report.comparisons
    .map(
      (c) =>
        `<tr><td>${escapeHtml(c.label)}</td><td class="num">${c.theoreticalValue !== null ? c.theoreticalValue.toFixed(3) : '—'}</td><td class="num">${c.measuredValue !== null ? c.measuredValue.toFixed(3) : '—'}</td><td class="num">${c.absoluteDiff !== null ? `${c.absoluteDiff >= 0 ? '+' : ''}${c.absoluteDiff.toFixed(3)}` : '—'}</td><td class="num">${c.relativeErrorPct !== null ? `${c.relativeErrorPct.toFixed(1)}%` : '—'}</td><td>${escapeHtml(c.status)}</td></tr>`
    )
    .join('');

  const warningsHtml =
    report.warnings.length > 0
      ? `<h2>Warnings &amp; Diagnostics</h2><ul>${report.warnings.map((w) => `<li>${escapeHtml(w)}</li>`).join('')}</ul>`
      : '';

  let linkSummaryHtml = '';
  if (report.linkSummary?.selectedPath) {
    const ls = report.linkSummary;
    const p = ls.selectedPath;
    if (p) {
      const stageRows = ls.stages
        .map((st) => {
          const m = st.metrics;
          return `<tr><td>${st.index + 1}</td><td>${escapeHtml(st.sourceComponentName)} → <strong>${escapeHtml(st.targetComponentName)}</strong></td><td class="num">${m.inputRmsV !== null ? m.inputRmsV.toFixed(4) : '—'}</td><td class="num">${m.outputRmsV !== null ? m.outputRmsV.toFixed(4) : '—'}</td><td class="num">${m.voltageGainDb !== null ? `${m.voltageGainDb >= 0 ? '+' : ''}${m.voltageGainDb.toFixed(2)}` : '—'}</td><td class="num">${m.snrDeltaDb !== null ? `${m.snrDeltaDb >= 0 ? '+' : ''}${m.snrDeltaDb.toFixed(1)}` : '—'}</td><td><small>${escapeHtml(m.modulationSummary ?? m.linearCascadeNote)}</small></td></tr>`;
        })
        .join('');
      const b = ls.budget;
      const budgetRows: string[] = [];
      if (b) {
        budgetRows.push(`<tr><td>Initial → Final RMS Voltage</td><td class="num">${b.initialRmsV !== null && b.finalRmsV !== null ? `${b.initialRmsV.toFixed(4)} → ${b.finalRmsV.toFixed(4)}` : '—'}</td><td>Vrms</td></tr>`);
        if (b.endToEndVoltageGainDb !== null) budgetRows.push(`<tr><td>End-to-End RMS Ratio (20 log<sub>10</sub>)</td><td class="num">${b.endToEndVoltageGainDb >= 0 ? '+' : ''}${b.endToEndVoltageGainDb.toFixed(2)}</td><td>dB</td></tr>`);
        if (b.additiveLinearGainDb !== null) budgetRows.push(`<tr><td>Additive Linear Gain (linear stages only)</td><td class="num">${b.additiveLinearGainDb >= 0 ? '+' : ''}${b.additiveLinearGainDb.toFixed(2)}</td><td>dB</td></tr>`);
        if (b.initialPhysicalPowerW !== null || b.finalPhysicalPowerW !== null) budgetRows.push(`<tr><td>Initial → Final Physical Power</td><td class="num">${b.initialPhysicalPowerW !== null ? b.initialPhysicalPowerW.toFixed(6) : '—'} → ${b.finalPhysicalPowerW !== null ? b.finalPhysicalPowerW.toFixed(6) : '—'}</td><td>W</td></tr>`);
        if (b.channelAttenuationDb !== null) budgetRows.push(`<tr><td>Channel Attenuation</td><td class="num">${b.channelAttenuationDb.toFixed(2)}</td><td>dB</td></tr>`);
        if (b.totalInjectedNoisePowerV2 !== null) budgetRows.push(`<tr><td>Injected AWGN Noise (${b.awgnStageCount} node${b.awgnStageCount === 1 ? '' : 's'})</td><td class="num">${b.totalInjectedNoisePowerV2.toExponential(3)}</td><td>V²</td></tr>`);
        if (b.overallBandwidthHz !== null) budgetRows.push(`<tr><td>Overall Bandwidth (${escapeHtml(b.bandwidthBasis ?? 'estimate')})</td><td class="num">${b.overallBandwidthHz.toFixed(1)}</td><td>Hz</td></tr>`);
      }
      const bnHtml =
        ls.bottlenecks.length > 0
          ? `<h3>Bottleneck Findings</h3><ul>${ls.bottlenecks
              .map(
                (bn) =>
                  `<li><strong>${escapeHtml(bn.title)}</strong> (${escapeHtml(bn.severity)} · ${escapeHtml(bn.confidence)}) — ${escapeHtml(bn.whyItMatters)} <small>[${escapeHtml(bn.calculationNote)}]</small></li>`
              )
              .join('')}</ul>`
          : '';
      let friisHtml = '';
      if (ls.friisNoise) {
        const fn = ls.friisNoise;
        if (fn.valid && fn.totalNoiseFigureDb !== null) {
          const friisStageRows = fn.stages
            .map(
              (st) =>
                `<tr><td>${st.index + 1}</td><td>${escapeHtml(st.componentName)}</td><td class="num">${st.powerGainDb >= 0 ? '+' : ''}${st.powerGainDb.toFixed(2)}</td><td class="num">${st.linearPowerGain.toFixed(3)}</td><td class="num">${st.noiseFigureDb.toFixed(2)}</td><td class="num">${st.noiseFactor.toFixed(4)}</td><td class="num">${st.precedingGainProduct.toFixed(3)}</td><td class="num">${st.friisTerm.toFixed(4)}</td><td class="num">${st.contributionSharePct.toFixed(1)}%</td><td class="num">${st.sensitivityDbPer1DbStageNf.toFixed(3)} dB</td></tr>`
            )
            .join('');
          const summaryRows = [
            `<tr><td>Reference Temperature (T<sub>0</sub>)</td><td class="num">${fn.referenceTempK}</td><td>K</td></tr>`,
            `<tr><td>Noise Bandwidth (B)</td><td class="num">${fn.noiseBandwidthHz !== null ? fn.noiseBandwidthHz.toFixed(1) : 'unset'}</td><td>${fn.noiseBandwidthHz !== null ? 'Hz' : '—'}</td></tr>`,
            `<tr><td>Total Noise Factor (F<sub>total</sub>)</td><td class="num">${fn.totalNoiseFactor !== null ? fn.totalNoiseFactor.toFixed(5) : '—'}</td><td>—</td></tr>`,
            `<tr><td>Total Noise Figure (NF<sub>total</sub>)</td><td class="num">${fn.totalNoiseFigureDb.toFixed(3)}</td><td>dB</td></tr>`,
            `<tr><td>Equivalent Input Noise Temperature (T<sub>e</sub>)</td><td class="num">${fn.totalNoiseTemperatureK !== null ? fn.totalNoiseTemperatureK.toFixed(2) : '—'}</td><td>K</td></tr>`,
            ...(fn.totalInputReferredNoisePowerW !== null
              ? [`<tr><td>Input-Referred Noise Power (k(T<sub>0</sub>+T<sub>e</sub>)B)</td><td class="num">${fn.totalInputReferredNoisePowerW.toExponential(3)}</td><td>W</td></tr>`]
              : []),
            ...(fn.dominantStageName
              ? [`<tr><td>Dominant Noise Stage</td><td>${escapeHtml(fn.dominantStageName)}</td><td>—</td></tr>`]
              : []),
          ].join('');
          const warnHtml =
            fn.warnings.length > 0
              ? `<ul>${fn.warnings.map((w) => `<li>${escapeHtml(w)}</li>`).join('')}</ul>`
              : '';
          friisHtml = `<h3>Cascaded Noise Figure (Friis Analytical Model)</h3>
  <p class="meta">Reference plane: ${escapeHtml(fn.referencePlane ?? '—')} · Separate from time-domain AWGN injection / measured SNR.</p>
  <table><thead><tr><th>Quantity</th><th>Value</th><th>Unit</th></tr></thead><tbody>${summaryRows}</tbody></table>
  <table><thead><tr><th>#</th><th>Stage</th><th>G (dB)</th><th>G<sub>lin</sub></th><th>NF (dB)</th><th>F</th><th>Prev G</th><th>Term</th><th>Share</th><th>ΔNF (−1 dB)</th></tr></thead><tbody>${friisStageRows}</tbody></table>
  ${warnHtml}`;
        } else {
          const items = [
            ...fn.unsupportedStages.map((s) => `<li><strong>Unsupported stage:</strong> ${escapeHtml(s)}</li>`),
            ...fn.missingSpecifications.map((s) => `<li><strong>Missing specification:</strong> ${escapeHtml(s)}</li>`),
            ...fn.warnings.map((w) => `<li>${escapeHtml(w)}</li>`),
          ].join('');
          friisHtml = `<h3>Cascaded Noise Figure (Friis Analytical Model)</h3>
  <p class="meta">Unavailable for this path (T<sub>0</sub> = ${fn.referenceTempK} K; B = ${fn.noiseBandwidthHz !== null ? `${fn.noiseBandwidthHz} Hz` : 'unset'}). Total NF is never fabricated from incomplete data.</p>
  ${items ? `<ul>${items}</ul>` : ''}`;
        }
      }
      linkSummaryHtml = `<h2>Multi-Stage Link Analysis</h2>
  <p class="meta"><strong>Selected Path:</strong> ${escapeHtml(p.label)} (${p.stageCount} stages${p.isComplete ? ', complete' : ', partial'})</p>
  <table>
    <thead><tr><th>#</th><th>Stage</th><th>V<sub>in</sub> (Vrms)</th><th>V<sub>out</sub> (Vrms)</th><th>G<sub>v</sub> (dB)</th><th>ΔSNR (dB)</th><th>Notes</th></tr></thead>
    <tbody>${stageRows}</tbody>
  </table>
  ${
    budgetRows.length > 0
      ? `<h3>Cumulative Link Budget</h3><table><thead><tr><th>Quantity</th><th>Value</th><th>Unit</th></tr></thead><tbody>${budgetRows.join('')}</tbody></table>`
      : ''
  }
  ${friisHtml}
  ${bnHtml}`;
    }
  }

  let rfAnalysisHtml = '';
  if (report.rfAnalysis) {
    const rf = report.rfAnalysis;
    const sampledPoints =
      rf.points.length <= 25
        ? rf.points
        : rf.points.filter((_, idx) => idx === 0 || idx === rf.points.length - 1 || idx % Math.ceil(rf.points.length / 20) === 0);
    const rfRows = sampledPoints
      .map((pt) => {
        const rl = pt.returnLossDb === null ? '—' : Number.isFinite(pt.returnLossDb) ? `${pt.returnLossDb.toFixed(2)} dB` : '∞';
        const vswr = pt.vswr === null ? '—' : Number.isFinite(pt.vswr) ? `${pt.vswr.toFixed(2)}:1` : '∞';
        const ml = pt.mismatchLossDb === null ? '—' : Number.isFinite(pt.mismatchLossDb) ? `${pt.mismatchLossDb.toFixed(3)} dB` : '∞';
        return `<tr><td class="num">${escapeHtml(formatFrequencyHz(pt.frequencyHz))}</td><td class="num">${escapeHtml(formatComplex(pt.loadImpedance, 2))}</td><td class="num">${pt.reflectionMagnitude.toFixed(4)} ∠${pt.reflectionPhaseDeg.toFixed(1)}°</td><td class="num">${rl}</td><td class="num">${vswr}</td><td class="num">${ml}</td></tr>`;
      })
      .join('');
    const bestWorstHtml =
      rf.bestMatchPoint && rf.worstMatchPoint
        ? `<p class="meta">Best match: <strong>${escapeHtml(formatFrequencyHz(rf.bestMatchPoint.frequencyHz))}</strong> (|Γ|=${rf.bestMatchPoint.reflectionMagnitude.toFixed(4)}) · Worst match: <strong>${escapeHtml(formatFrequencyHz(rf.worstMatchPoint.frequencyHz))}</strong> (|Γ|=${rf.worstMatchPoint.reflectionMagnitude.toFixed(4)})</p>`
        : '';
    const powerHtml = rf.powerAnalysis
      ? `<p class="meta"><strong>Source Power Transfer:</strong> P<sub>delivered</sub> = ${(rf.powerAnalysis.deliveredPowerW * 1e3).toFixed(4)} mW · P<sub>available</sub> = ${rf.powerAnalysis.availablePowerW !== null ? `${(rf.powerAnalysis.availablePowerW * 1e3).toFixed(4)} mW` : '—'} (V<sub>S</sub> = ${rf.powerAnalysis.openCircuitSourceVrms} Vrms, Z<sub>S</sub> = ${escapeHtml(formatComplex(rf.powerAnalysis.sourceImpedance, 2))} Ω).</p>`
      : '';
    rfAnalysisHtml = `<h2>Complex Impedance &amp; Frequency-Domain RF Analysis</h2>
  <p class="meta"><strong>${escapeHtml(rf.networkLabel)}</strong> (${escapeHtml(rf.topology)}) · ${escapeHtml(rf.elementsSummary)}<br/>
  Reference Z<sub>0</sub> = ${escapeHtml(formatComplex(rf.referenceImpedance, 3))} Ω (${rf.isRealReference ? 'real' : 'complex'}) · Sweep: ${escapeHtml(formatFrequencyHz(rf.sweepConfig.startHz))} → ${escapeHtml(formatFrequencyHz(rf.sweepConfig.stopHz))} (${rf.sweepConfig.points} pts, ${escapeHtml(rf.sweepConfig.spacing)})<br/>
  <em>Scope note: Analytical steady-state frequency-domain model; does not modify the time-domain waveform solver or Friis cascaded noise-figure calculation.</em></p>
  ${bestWorstHtml}
  ${powerHtml}
  <table>
    <thead><tr><th>Frequency</th><th>Z<sub>L</sub> (Ω)</th><th>Γ</th><th>Return Loss</th><th>VSWR</th><th>Mismatch Loss</th></tr></thead>
    <tbody>${rfRows}</tbody>
  </table>
  ${rf.points.length > sampledPoints.length ? `<p class="meta">Showing ${sampledPoints.length} of ${rf.points.length} sweep points (full table included in CSV export).</p>` : ''}`;
  }

  let transmissionLineHtml = '';
  if (report.transmissionLine) {
    const tl = report.transmissionLine;
    const a = tl.analysis;
    const sampled =
      tl.sweepPoints.length <= 20
        ? tl.sweepPoints
        : tl.sweepPoints.filter((_, idx) => idx === 0 || idx === tl.sweepPoints.length - 1 || idx % Math.ceil(tl.sweepPoints.length / 18) === 0);
    const tlRows = sampled
      .map(
        (pt) =>
          `<tr><td class="num">${escapeHtml(formatFrequencyHz(pt.frequencyHz))}</td><td class="num">${pt.electricalLengthWavelengths.toFixed(3)} λ</td><td class="num">${pt.inputIsOpenCircuit ? '∞' : pt.inputImpedance ? escapeHtml(formatComplex(pt.inputImpedance, 2)) : '—'}</td><td class="num">${pt.reflectionMagnitudeInput.toFixed(4)} ∠${pt.reflectionPhaseInputDeg.toFixed(1)}°</td><td class="num">${pt.attenuationDb.toFixed(3)} dB</td></tr>`
      )
      .join('');
    transmissionLineHtml = `<h2>Transmission-Line &amp; Wave-Propagation Analysis</h2>
  <p class="meta"><strong>${escapeHtml(tl.label)}</strong> (${escapeHtml(a.mode)}) · Z<sub>0</sub> = ${escapeHtml(formatComplex(a.characteristicImpedance, 3))} Ω · l = ${a.lengthM} m · f = ${escapeHtml(formatFrequencyHz(a.frequencyHz))} · v<sub>f</sub> = ${a.velocityFactor.toFixed(3)} · λ = ${a.wavelengthM.toFixed(4)} m<br/>
  γ = ${escapeHtml(formatComplex(a.gamma, 4))} m⁻¹ · Electrical length = ${a.electricalLengthWavelengths.toFixed(4)} λ (${a.electricalLengthDeg.toFixed(1)}°) · αl = ${a.attenuationTotalDb.toFixed(3)} dB (${a.attenuationTotalNp.toFixed(4)} Np)<br/>
  Z<sub>L</sub> = ${a.loadIsOpenCircuit ? '∞ (Open)' : a.loadImpedance ? escapeHtml(formatComplex(a.loadImpedance, 2)) : '—'} Ω → Z<sub>in</sub> = ${a.inputIsOpenCircuit ? '∞ (Open)' : a.inputImpedance ? escapeHtml(formatComplex(a.inputImpedance, 2)) : '—'} Ω · |Γ<sub>L</sub>| = ${a.reflectionMagnitudeLoad.toFixed(4)} → |Γ<sub>in</sub>| = ${a.reflectionMagnitudeInput.toFixed(4)}<br/>
  <em>Scope note: Analytical steady-state frequency-domain model; does not modify the time-domain numerical waveform solver.</em></p>
  ${a.power ? `<p class="meta"><strong>Power Accounting:</strong> P<sub>net,in</sub> = ${(a.power.netPowerAtInputW * 1e3).toFixed(3)} mW → P<sub>load</sub> = ${(a.power.deliveredPowerAtLoadW * 1e3).toFixed(3)} mW (Line loss: ${(a.power.dissipatedLinePowerW * 1e3).toFixed(3)} mW).</p>` : ''}
  ${tlRows ? `<table><thead><tr><th>Frequency</th><th>l/λ</th><th>Z<sub>in</sub> (Ω)</th><th>Γ<sub>in</sub></th><th>Atten (dB)</th></tr></thead><tbody>${tlRows}</tbody></table>` : ''}`;
  }

  let twoPortHtml = '';
  if (report.twoPortSParameters) {
    const tp = report.twoPortSParameters;
    const ds = tp.activeDataset;
    const sampled =
      ds.points.length <= 20
        ? ds.points
        : ds.points.filter((_, idx) => idx === 0 || idx === ds.points.length - 1 || idx % Math.ceil(ds.points.length / 18) === 0);
    const tpRows = sampled
      .map((pt) => {
        const rl = pt.metrics.returnLossInDb === null ? '—' : Number.isFinite(pt.metrics.returnLossInDb) ? `${pt.metrics.returnLossInDb.toFixed(2)} dB` : '∞';
        const il = pt.metrics.insertionLossDb === null ? '—' : Number.isFinite(pt.metrics.insertionLossDb) ? `${pt.metrics.insertionLossDb.toFixed(2)} dB` : '∞';
        return `<tr><td class="num">${escapeHtml(formatFrequencyHz(pt.frequencyHz))}</td><td class="num">${pt.metrics.s11.magnitude.toFixed(4)} ∠${pt.metrics.s11.phaseDeg.toFixed(1)}°</td><td class="num">${pt.metrics.s21.magnitude.toFixed(4)} ∠${pt.metrics.s21.phaseDeg.toFixed(1)}°</td><td class="num">${pt.metrics.s12.magnitude.toFixed(4)} ∠${pt.metrics.s12.phaseDeg.toFixed(1)}°</td><td class="num">${pt.metrics.s22.magnitude.toFixed(4)} ∠${pt.metrics.s22.phaseDeg.toFixed(1)}°</td><td class="num">${rl}</td><td class="num">${il}</td></tr>`;
      })
      .join('');
    const stagesHtml =
      tp.cascadeStages.length >= 2
        ? `<p class="meta"><strong>Cascade Order (${tp.cascadeStages.length} stages):</strong> ${tp.cascadeStages.map((s, i) => `T<sub>${i + 1}</sub>: ${escapeHtml(s.name)}`).join(' → ')}</p>`
        : '';
    const importedEntries = [
      ...(ds.importedMetadata ? [{ scope: 'Active Dataset', meta: ds.importedMetadata }] : []),
      ...tp.cascadeStages
        .filter((s) => s.importedMetadata && s.id !== ds.id)
        .map((s) => ({ scope: `Stage: ${s.name}`, meta: s.importedMetadata! })),
    ];
    const importedMetaHtml =
      importedEntries.length > 0
        ? `<h3>Imported Touchstone (.s2p) Source Metadata</h3><table><thead><tr><th>Scope</th><th>File</th><th>Format / Unit</th><th>Z<sub>0</sub></th><th>Range &amp; Points</th><th>Warnings</th></tr></thead><tbody>${importedEntries
            .map(({ scope, meta }) => {
              const details: string[] = [];
              if (meta.version) details.push(`v${meta.version}`);
              if (meta.portCount) details.push(`${meta.portCount}-port`);
              if (meta.matrixFormat) details.push(meta.matrixFormat);
              if (meta.twoPortDataOrder) details.push(`order ${meta.twoPortDataOrder}`);
              const versionSuffix = details.length > 0 ? ` (${escapeHtml(details.join(', '))})` : '';
              const rnUnitHtml =
                meta.noiseResistanceUnit === 'normalized'
                  ? ' (file R<sub>n</sub>/Z<sub>0</sub> dimensionless → internal R<sub>n</sub> in Ω)'
                  : meta.noiseResistanceUnit === 'ohm'
                  ? ' (legacy unnormalized R<sub>n</sub> in Ω; not reinterpreted)'
                  : '';
              const noiseInfo =
                meta.hasNoiseData !== undefined
                  ? meta.hasNoiseData
                    ? `<br/>Noise: ${meta.noisePointCount ?? 0} pts${rnUnitHtml}`
                    : `<br/>Noise: None`
                  : '';
              return `<tr><td>${escapeHtml(scope)}</td><td><code>${escapeHtml(meta.filename)}</code>${versionSuffix}</td><td>${escapeHtml(meta.originalFrequencyUnit)} S ${escapeHtml(meta.originalFormat)}</td><td class="num">${meta.referenceImpedanceOhm} Ω</td><td>${escapeHtml(formatFrequencyHz(meta.startHz))} → ${escapeHtml(formatFrequencyHz(meta.stopHz))} (${meta.pointCount} pts)${noiseInfo}</td><td>${meta.validationWarnings.length > 0 ? escapeHtml(meta.validationWarnings.join('; ')) : 'None'}</td></tr>`;
            })
            .join('')}</tbody></table>`
        : '';
    const stabilityStatusLabel = tp.stability
      ? getStabilityClassificationLabel(tp.stability.summary.overallClassification)
      : 'Not evaluated';
    let stabilityHtml = '';
    if (tp.stability) {
      const st = tp.stability;
      const sp = st.selectedPoint;
      const fmtNum = (v: number | null) => (v === null || !Number.isFinite(v) ? '—' : v.toFixed(4));
      const termRow = sp.terminationAnalysis
        ? `<p class="meta"><strong>Termination Check:</strong> Γ<sub>S</sub> = ${escapeHtml(formatComplex(sp.terminationAnalysis.gammaS, 3))} (${sp.terminationAnalysis.isGammaSPassive ? 'passive' : 'active'}), Γ<sub>L</sub> = ${escapeHtml(formatComplex(sp.terminationAnalysis.gammaL, 3))} (${sp.terminationAnalysis.isGammaLPassive ? 'passive' : 'active'}) → |Γ<sub>in</sub>| = ${fmtNum(sp.terminationAnalysis.gammaInMag)}, |Γ<sub>out</sub>| = ${fmtNum(sp.terminationAnalysis.gammaOutMag)}, margin = ${fmtNum(sp.terminationAnalysis.stabilityMargin)}. <em>${escapeHtml(sp.terminationAnalysis.summary)}</em></p>`
        : '';
      const diagHtml =
        sp.diagnostics.length > 0
          ? `<ul>${sp.diagnostics.map((d) => `<li><strong>${escapeHtml(d.severity)}:</strong> ${escapeHtml(d.message)}</li>`).join('')}</ul>`
          : '';
      stabilityHtml = `<h3>RF Two-Port Stability Analysis (Linear Small-Signal)</h3>
  <p class="meta"><strong>Overall (${st.summary.totalPoints} pts, ${escapeHtml(formatFrequencyHz(st.startHz))} → ${escapeHtml(formatFrequencyHz(st.stopHz))}):</strong> ${escapeHtml(getStabilityClassificationLabel(st.summary.overallClassification))} · ${escapeHtml(st.summary.overallSummary)}<br/>
  <em>Scope: K &gt; 1 AND |Δ| &lt; 1 (or μ, μ′ &gt; 1) required for unconditional stability. Passivity is distinct from stability; nonlinear/bias stability is not modeled.</em></p>
  <table>
    <thead><tr><th>Metric @ ${escapeHtml(formatFrequencyHz(st.selectedFrequencyHz))}</th><th>Value</th><th>Criterion / Notes</th></tr></thead>
    <tbody>
      <tr><td>Rollet Stability Factor (K)</td><td class="num">${fmtNum(sp.k)}</td><td>K &gt; 1 (requires |Δ| &lt; 1)</td></tr>
      <tr><td>Determinant (Δ) / |Δ|</td><td class="num">${sp.delta ? escapeHtml(formatComplex(sp.delta, 4)) : '—'} (|Δ| = ${fmtNum(sp.deltaMag)})</td><td>|Δ| &lt; 1</td></tr>
      <tr><td>Edwards–Sinsky μ / μ′</td><td class="num">${fmtNum(sp.mu)} / ${fmtNum(sp.muPrime)}</td><td>μ &gt; 1 and μ′ &gt; 1</td></tr>
      <tr><td>Classification @ Point</td><td class="num">${escapeHtml(getStabilityClassificationLabel(sp.classification))}</td><td>${sp.unconditionalMargin !== null ? `Margin = ${sp.unconditionalMargin.toFixed(4)}` : '—'}</td></tr>
      <tr><td>Load Stability Circle (Γ<sub>L</sub>)</td><td colspan="2">${escapeHtml(formatStabilityCircleSummary(sp.loadCircle))}</td></tr>
      <tr><td>Source Stability Circle (Γ<sub>S</sub>)</td><td colspan="2">${escapeHtml(formatStabilityCircleSummary(sp.sourceCircle))}</td></tr>
    </tbody>
  </table>
  ${termRow}
  ${diagHtml}`;
    }
    let gainHtml = '';
    if (tp.gain) {
      const gn = tp.gain;
      const ev = gn.selectedEvaluation;
      const scm = gn.selectedScm;
      const fmtDb = (v: number | null) => (v === null || !Number.isFinite(v) ? '—' : `${v.toFixed(2)} dB`);
      const rec = scm.solutions.find((s) => s.id === scm.recommendedSolutionId) ?? null;
      gainHtml = `<h3>RF Amplifier Gain &amp; Simultaneous Conjugate Matching</h3>
  <p class="meta"><strong>${escapeHtml(gn.datasetName)}</strong> (${escapeHtml(gn.sourceKind)}) · Z<sub>0</sub> = ${gn.referenceImpedanceOhm} Ω · f = ${escapeHtml(formatFrequencyHz(gn.selectedFrequencyHz))} · ${escapeHtml(gn.summary.overallNote)}<br/>
  <em>Scope: MAG valid only under unconditional stability (K &gt; 1, |Δ| &lt; 1). MSG is a classical stabilization limit. Noise circles (F<sub>min</sub>, Γ<sub>opt</sub>, R<sub>n</sub>) are not included.</em></p>
  <table>
    <thead><tr><th>Gain Metric</th><th>Value</th><th>Status / Notes</th></tr></thead>
    <tbody>
      <tr><td>Transducer Power Gain (G<sub>T</sub>)</td><td class="num">${fmtDb(ev.transducerGain.db)}</td><td>${escapeHtml(ev.transducerGain.status)}</td></tr>
      <tr><td>Available Power Gain (G<sub>A</sub>)</td><td class="num">${fmtDb(ev.availableGain.db)}</td><td>${escapeHtml(ev.availableGain.status)}</td></tr>
      <tr><td>Operating Power Gain (G<sub>P</sub>)</td><td class="num">${fmtDb(ev.operatingGain.db)}</td><td>${escapeHtml(ev.operatingGain.status)}</td></tr>
      <tr><td>Maximum Available Gain (MAG)</td><td class="num">${fmtDb(ev.mag.db)}</td><td>${escapeHtml(ev.mag.status)}</td></tr>
      <tr><td>Maximum Stable Gain (MSG)</td><td class="num">${fmtDb(ev.msg.db)}</td><td>${escapeHtml(ev.msg.status)}</td></tr>
      <tr><td>SCM Feasibility</td><td class="num">${escapeHtml(scm.status)}</td><td>${rec ? `Γ<sub>MS</sub> = ${rec.gammaSMag.toFixed(3)} ∠${rec.gammaSPhaseDeg.toFixed(1)}°, Γ<sub>ML</sub> = ${rec.gammaLMag.toFixed(3)} ∠${rec.gammaLPhaseDeg.toFixed(1)}°` : escapeHtml(scm.summary)}</td></tr>
    </tbody>
  </table>`;
    }
    const noiseParamHtml = tp.noiseParameters
      ? renderNoiseParameterHtml(tp.noiseParameters)
      : '';
    const cascadedNoiseHtml = tp.cascadedNoise
      ? renderCascadedNoiseHtml(tp.cascadedNoise)
      : '';
    const matchingSynthesisHtml = tp.matchingSynthesis
      ? renderMatchingSynthesisHtml(tp.matchingSynthesis)
      : '';
    twoPortHtml = `<h2>Two-Port S-Parameter &amp; Cascaded Network Analysis</h2>
  <p class="meta"><strong>${escapeHtml(tp.label)}</strong> (${escapeHtml(tp.mode)}) · Z<sub>0</sub> = ${tp.referenceImpedanceOhm} Ω · Source: ${escapeHtml(ds.sourceKind)}<br/>
  Reciprocal: ${ds.diagnostics.allReciprocal ? 'Yes' : 'No'} · Passive (I − S†S ⪰ 0): ${ds.diagnostics.allPassive ? 'Yes' : 'No'} · Lossless (S†S = I): ${ds.diagnostics.allLossless ? 'Yes' : 'No'} · Stability: ${escapeHtml(stabilityStatusLabel)}<br/>
  <em>${escapeHtml(ds.equationsNote)}</em></p>
  ${importedMetaHtml}
  ${stagesHtml}
  ${tpRows ? `<table><thead><tr><th>Frequency</th><th>S11</th><th>S21</th><th>S12</th><th>S22</th><th>RL<sub>in</sub></th><th>IL</th></tr></thead><tbody>${tpRows}</tbody></table>` : ''}
  ${ds.points.length > sampled.length ? `<p class="meta">Showing ${sampled.length} of ${ds.points.length} frequency points (full table + ABCD matrix included in CSV export).</p>` : ''}
  ${stabilityHtml}
  ${gainHtml}
  ${noiseParamHtml}
  ${cascadedNoiseHtml}
  ${matchingSynthesisHtml}`;
  }

  const standaloneNoiseHtml =
    report.noiseParameters && !report.twoPortSParameters?.noiseParameters
      ? `<h2>RF Noise Parameter Analysis</h2>${renderNoiseParameterHtml(report.noiseParameters)}`
      : '';
  const standaloneCascadedNoiseHtml =
    report.cascadedNoise && !report.twoPortSParameters?.cascadedNoise
      ? `<h2>Cascaded RF Noise-Wave Analysis</h2>${renderCascadedNoiseHtml(report.cascadedNoise)}`
      : '';

  const conclusionHtml = report.studentConclusion
    ? `<h2>Student Conclusion</h2><p class="conclusion">${escapeHtml(report.studentConclusion)}</p>`
    : '';

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(report.title)}</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; color: #111827; margin: 28px; line-height: 1.45; font-size: 12px; }
  h1 { font-size: 20px; margin: 0 0 4px; }
  h2 { font-size: 14px; margin: 20px 0 8px; border-bottom: 1px solid #d1d5db; padding-bottom: 3px; }
  .meta { color: #4b5563; font-size: 11px; margin-bottom: 14px; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; }
  th, td { border: 1px solid #e5e7eb; padding: 6px 8px; text-align: left; vertical-align: top; }
  th { background: #f3f4f6; font-weight: 600; font-size: 11px; }
  td.num { font-family: ui-monospace, monospace; text-align: right; white-space: nowrap; }
  code { font-family: ui-monospace, monospace; font-size: 10.5px; color: #1f2937; }
  small { color: #4b5563; }
  .conclusion { background: #f9fafb; border: 1px solid #e5e7eb; padding: 10px; border-radius: 6px; white-space: pre-wrap; }
  @media print { body { margin: 12mm; } }
</style>
</head>
<body>
  <h1>${escapeHtml(report.title)}</h1>
  <div class="meta">
    Experiment: ${escapeHtml(report.experimentName)} · Probed Node: ${escapeHtml(report.probedNodeName)}
    ${report.referenceNodeName ? ` · Reference Stage: ${escapeHtml(report.referenceNodeName)}` : ''}<br/>
    Generated: ${escapeHtml(report.generatedAtIso)}${report.simulationConfig.sampleRateHz > 0 ? ` · fs = ${report.simulationConfig.sampleRateHz} Hz · N = ${report.simulationConfig.sampleCount} · Duration = ${report.simulationConfig.durationSec.toFixed(4)} s · Δf = ${report.simulationConfig.dfHz.toFixed(2)} Hz` : ''}
  </div>

  ${
    report.components.length > 0
      ? `<h2>Circuit Components &amp; Parameters</h2>
  <table>
    <thead><tr><th>Component</th><th>Type</th><th>Parameters</th></tr></thead>
    <tbody>${componentRows}</tbody>
  </table>`
      : ''
  }

  ${impedanceSummaryHtml}

  ${
    report.measurements.length > 0
      ? `<h2>Measurement Results</h2>
  <table>
    <thead><tr><th>Metric</th><th>Value</th><th>Unit</th><th>Quality</th><th>Formula &amp; Notes</th></tr></thead>
    <tbody>${measurementRows}</tbody>
  </table>`
      : ''
  }

  ${
    report.comparisons.length > 0
      ? `<h2>Theoretical Comparisons</h2>
  <table>
    <thead><tr><th>Parameter</th><th>Theory</th><th>Measured</th><th>Abs. Diff</th><th>Rel. Err.</th><th>Status</th></tr></thead>
    <tbody>${comparisonRows}</tbody>
  </table>`
      : ''
  }

  ${linkSummaryHtml}

  ${rfAnalysisHtml}

  ${transmissionLineHtml}

  ${twoPortHtml}

  ${standaloneNoiseHtml}

  ${standaloneCascadedNoiseHtml}

  ${warningsHtml}

  <h2>Assumptions &amp; Methodology</h2>
  <ul>${report.assumptions.map((a) => `<li>${escapeHtml(a)}</li>`).join('')}</ul>

  ${conclusionHtml}
</body>
</html>`;
}
