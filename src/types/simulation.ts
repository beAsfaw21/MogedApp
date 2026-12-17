export type WaveformType = 'sine' | 'square' | 'triangle' | 'pulse';

export type ModulationScheme =
  | 'baseband'
  | 'am'
  | 'dsb-sc'
  | 'ssb-usb'
  | 'ssb-lsb'
  | 'vsb'
  | 'fm'
  | 'pm';

export type DemodulationScheme =
  | 'none'
  | 'envelope'
  | 'coherent'
  | 'quadrature-fm'
  | 'phase-pm';

export interface SourceConfig {
  waveform: WaveformType;
  amplitude: number; // Volts (V)
  frequencyHz: number; // Hz
  phaseDeg: number; // Degrees
  dutyCycle: number; // 0.1 to 0.9 for pulse
  dcOffset: number; // Volts (V)
  harmonicsCount: number; // For Fourier partial-sum synthesis comparison
}

export interface TxRxConfig {
  modulation: ModulationScheme;
  carrierFrequencyHz: number; // Hz
  carrierAmplitude: number; // Volts (V)
  amModulationIndex: number; // mu (0.1 to 1.8)
  fmBeta: number; // Modulation index beta for FM (0.2 to 8)
  pmDeviationRad: number; // Phase sensitivity kp * Am (rad)
  demodulation: DemodulationScheme;
  localOscPhaseErrorEnabled?: boolean; // Enables coherent LO phase offset
  localOscPhaseErrorDeg: number; // Coherent receiver phase offset (degrees)
  localOscFreqErrorEnabled?: boolean; // Enables coherent LO frequency offset
  localOscFreqErrorHz?: number; // Coherent receiver frequency offset (Hz)
  receiverAgcEnabled: boolean; // Compensates channel path attenuation at receiver
}

export interface ChannelConfig {
  attenuationDb: number; // 0 to 20 dB
  awgnEnabled: boolean;
  snrDb: number; // -5 to 35 dB
  lowPassFilterEnabled: boolean;
  cutoffFrequencyHz: number; // Hz
  multipathEnabled: boolean;
  multipathDelayMs: number;
  multipathGain: number; // 0 to 0.8
}

export interface SimulationConfig {
  sampleRateHz: number;
  sampleCount: number; // Must be power of 2 for Radix-2 FFT (e.g., 1024 or 2048)
  noiseSeed: number;
  source: SourceConfig;
  txRx: TxRxConfig;
  channel: ChannelConfig;
}

export interface TimeSample {
  t: number; // seconds
  message: number; // m(t)
  fourierApprox: number; // N-term Fourier partial sum of m(t)
  transmitted: number; // s(t)
  received: number; // r(t) after channel
  demodulated: number; // m_hat(t)
  envelope: number; // |z(t)| analytic envelope
  hilbert: number; // Hilbert transform m_hat_hilbert(t)
  instPhaseRad?: number; // Instantaneous phase deviation or unwrapped phase (rad)
  instFreqHz?: number; // Instantaneous frequency f_i(t) (Hz)
}

export interface SpectrumBin {
  freqHz: number;
  messageMagDb: number;
  txMagDb: number;
  rxMagDb: number;
  txMagLinear: number;
  txPhaseDeg?: number | null;
}

export interface IQSample {
  i: number;
  q: number;
  t: number;
}

export interface SignalMeasurements {
  messagePowerW: number;
  txPowerW: number;
  carrierPowerW: number;
  sidebandPowerW: number;
  rxSignalPowerW: number;
  noisePowerW: number;
  preDetectionSnrDb: number;
  postDetectionSnrDb: number;
  outputSnrDb: number;
  peakTxAmplitudeV: number;
  rmsTxAmplitudeV: number;
  carsonBandwidthHz: number;
  bandwidthStartHz: number;
  bandwidthEndHz: number;
  occupiedBandwidthHz: number;
  modulationEfficiencyPct: number;
  isOverModulated: boolean;
  nyquistWarning: boolean;
  dominantTxFreqHz: number;
  effectiveSampleRateHz?: number;
  nyquistLimitHz?: number;
  freqResolutionHz?: number;
}

export interface SimulationResult {
  samples: TimeSample[];
  spectrum: SpectrumBin[];
  iqTrajectory: IQSample[];
  measurements: SignalMeasurements;
  besselSidebands: Array<{ order: number; amplitude: number }>;
}
