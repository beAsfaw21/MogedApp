import type { TerminalSignalDomain } from './virtualLab';

export type SignalWindowFunction = 'hann' | 'hamming' | 'rectangular';

export type SpectrumDisplayScale = 'db' | 'linear';

export type TriggerMode = 'rising' | 'falling' | 'auto';

export interface NumericalSignalMetadata {
  sourceComponentId: string;
  sourceTerminalId: string;
  label: string;
  nominalCarrierHz?: number;
  dominantFreqHz?: number;
  peakAmplitude: number;
  minSample: number;
  maxSample: number;
  rms: number;
  dcOffset: number;
  power: number;
  /** Actual measured SNR (dB) produced by an AWGN channel stage. */
  snrDbActual?: number;
  /** Noise variance (V^2) injected by an AWGN channel stage. */
  injectedNoisePower?: number;
  /** Actual linear voltage gain applied by an amplifier/attenuator stage. */
  appliedLinearGain?: number;
  /** Measured AM modulation index (envelope variation depth) when applicable. */
  modulationIndexMeasured?: number;
  /** Delay introduced in milliseconds (e.g. path attenuator propagation delay). */
  appliedDelayMs?: number;
  /** Model notes describing assumptions, edge effects, or clipping. */
  notes?: string[];
}

/**
 * Core typed numerical signal flowing between Virtual Lab circuit blocks.
 * Uses Float64Array to avoid unnecessary copying and preserve IEEE-754 precision.
 */
export interface NumericalSignal {
  id: string;
  samples: Float64Array;
  sampleRateHz: number;
  sampleCount: number;
  durationSec: number;
  t0Sec: number;
  domain: TerminalSignalDomain;
  unit: 'V';
  metadata: NumericalSignalMetadata;
}

export interface SignalSpectrum {
  freqs: Float64Array;
  magLinear: Float64Array;
  magDb: Float64Array;
  dfHz: number;
  nyquistHz: number;
  fftSize: number;
  windowFunction: SignalWindowFunction;
  rbwHz: number;
  peakFreqHz: number;
  peakLinear: number;
  peakDb: number;
  /** 99% power occupied bandwidth estimated from single-sided FFT bins. */
  occupiedBandwidthHz: number;
}

export interface SignalMeasurements {
  peakAmplitudeV: number;
  minV: number;
  maxV: number;
  peakToPeakV: number;
  rmsV: number;
  dcOffsetV: number;
  meanPowerV2: number;
  powerDbv: number;
  dominantFreqHz: number;
  occupiedBandwidthHz: number;
  measuredSnrDb?: number;
  estimatedModulationIndex?: number;
  nominalCarrierHz?: number;
  appliedDelayMs?: number;
}

export interface ScopeCaptureInfo {
  timebaseMsPerDiv: number;
  verticalVPerDiv: number;
  triggerMode: TriggerMode;
  triggerSampleIndex: number;
  windowSampleCount: number;
  ch1?: NumericalSignal;
  ch2?: NumericalSignal;
  ch1Measurements?: SignalMeasurements;
  ch2Measurements?: SignalMeasurements;
}

export interface ComponentNodeOutput {
  componentId: string;
  componentName: string;
  definitionType: string;
  terminals: Record<string, NumericalSignal>;
  inputSignals: Record<string, NumericalSignal>;
  primarySignal: NumericalSignal | null;
  primaryInputSignal: NumericalSignal | null;
  spectrum: SignalSpectrum;
  measurements: SignalMeasurements;
  scopeCapture?: ScopeCaptureInfo;
  analyzerSpanHz?: number;
  analyzerScale?: SpectrumDisplayScale;
  analyzerWindow?: SignalWindowFunction;
  warnings: string[];
  modelNote: string;
}

export interface SimulationDiagnostic {
  severity: 'info' | 'warning' | 'error';
  stage: string;
  message: string;
  componentId?: string;
  componentName?: string;
}

export interface VirtualLabSimulationConfig {
  sampleRateHz: number;
  sampleCount: number;
  durationSec: number;
  nyquistHz: number;
  dfHz: number;
}

export interface VirtualLabSimulationResult {
  status: 'ok' | 'error';
  topologySignature: string;
  config: VirtualLabSimulationConfig;
  executionOrder: string[];
  nodeOutputs: Record<string, ComponentNodeOutput>;
  nodeOrder: string[];
  diagnostics: SimulationDiagnostic[];
  executedAt: number;
  elapsedMs: number;
}
