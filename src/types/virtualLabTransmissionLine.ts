import type {
  ComplexNumber,
  FrequencySweepConfig,
} from './virtualLabComplexImpedance';

/** Speed of light in vacuum (m/s), exact SI definition. */
export const SPEED_OF_LIGHT_M_PER_S = 299_792_458;

/** Conversion factor: 1 Neper = 20 / ln(10) ≈ 8.685889638 dB. */
export const NP_TO_DB = 20 / Math.LN10;

export type TransmissionLineMode = 'lossless' | 'lossy';
export type AttenuationUnit = 'np-per-m' | 'db-per-m' | 'db-per-100m';
export type VelocityInputMode = 'velocity-factor' | 'phase-velocity';

export interface TransmissionLineConfig {
  mode: TransmissionLineMode;
  /** Characteristic impedance Z0 (Ω). Lossless lines require positive real Z0. */
  characteristicImpedance: ComplexNumber;
  /** Physical line length l (m), must be >= 0. */
  lengthM: number;
  /** Operating frequency f (Hz), must be > 0. */
  frequencyHz: number;
  velocityInputMode: VelocityInputMode;
  /** Relative phase velocity v_p / c (0 < vf <= 1). */
  velocityFactor: number;
  /** Explicit phase velocity v_p (m/s, 0 < v_p <= c). */
  phaseVelocityMPerS: number;
  /**
   * Explicit attenuation constant (used ONLY in 'lossy' mode).
   * Never invented automatically from material guesses.
   */
  attenuationValue: number;
  attenuationUnit: AttenuationUnit;
  /** Load termination impedance Z_L (Ω). Set loadIsOpenCircuit=true for ideal open (∞ Ω). */
  loadImpedance: ComplexNumber;
  /** Explicit ideal open-circuit load (Z_L → ∞, Γ_L = +1). */
  loadIsOpenCircuit?: boolean;
  /**
   * Optional incident RMS wave voltage |V+| (Vrms) at the input port for physical
   * power calculations (W). When null, waves and envelopes are normalized to 1.0 V.
   */
  incidentVoltageVrms?: number | null;
}

export interface StandingWaveMetrics {
  /** Normalized standing-wave maximum (1 + |Γ_L|), referenced to |V+| at load. */
  vMaxNormalized: number;
  /** Normalized standing-wave minimum (1 − |Γ_L|), referenced to |V+| at load. */
  vMinNormalized: number;
  /** Physical V_max (Vrms) at load if incidentVoltageVrms is supplied. */
  vMaxVrms: number | null;
  /** Physical V_min (Vrms) at load if incidentVoltageVrms is supplied. */
  vMinVrms: number | null;
  /** Standing-wave ratio at load (1 + |Γ_L|) / (1 − |Γ_L|), `Infinity` for |Γ_L|=1, `null` if non-passive. */
  vswr: number | null;
  /** Distance from load (m) to the nearest voltage maximum. */
  firstMaxFromLoadM: number | null;
  /** Distance from load (m) to the nearest voltage minimum. */
  firstMinFromLoadM: number | null;
}

export interface TransmissionLinePowerAccounting {
  /** Incident power entering the input port: P_inc,in = |V_in+|² / Z0 (W). */
  incidentPowerAtInputW: number;
  /** Reflected power leaving the input port: P_ref,in = P_inc,in · |Γ_in|² (W). */
  reflectedPowerAtInputW: number;
  /** Net power delivered into the line input: P_net,in = P_inc,in − P_ref,in (W). */
  netPowerAtInputW: number;
  /** Incident power arriving at the load: P_inc,L = P_inc,in · e^(−2αl) (W). */
  incidentPowerAtLoadW: number;
  /** Reflected power leaving the load: P_ref,L = P_inc,L · |Γ_L|² (W). */
  reflectedPowerAtLoadW: number;
  /** Net power delivered to the load: P_L = P_inc,L − P_ref,L (W). */
  deliveredPowerAtLoadW: number;
  /** Power dissipated as loss along the line: P_loss = P_net,in − P_L (W). */
  dissipatedLinePowerW: number;
  note: string;
}

export interface TransmissionLineAnalysisResult {
  ok: boolean;
  error?: string;
  mode: TransmissionLineMode;
  frequencyHz: number;
  lengthM: number;
  phaseVelocityMPerS: number;
  velocityFactor: number;
  wavelengthM: number;
  /** Phase constant β = 2π / λ (rad/m). */
  betaRadPerM: number;
  /** Attenuation constant α (Np/m). Strictly 0 in lossless mode. */
  alphaNpPerM: number;
  /** Attenuation constant (dB/m). Strictly 0 in lossless mode. */
  alphaDbPerM: number;
  /** Total one-way attenuation αl (Np). */
  attenuationTotalNp: number;
  /** Total one-way attenuation (dB). */
  attenuationTotalDb: number;
  /** Complex propagation constant γ = α + jβ (m⁻¹). */
  gamma: ComplexNumber;
  /** Electrical length βl (radians). */
  electricalLengthRad: number;
  /** Electrical length βl (degrees). */
  electricalLengthDeg: number;
  /** Electrical length in wavelengths (l / λ). */
  electricalLengthWavelengths: number;
  characteristicImpedance: ComplexNumber;
  loadImpedance: ComplexNumber | null;
  loadIsOpenCircuit: boolean;
  /** Complex input impedance Z_in (Ω); null if singular (ideal open-circuit input). */
  inputImpedance: ComplexNumber | null;
  inputIsOpenCircuit: boolean;
  normalizedLoadImpedance: ComplexNumber | null;
  normalizedInputImpedance: ComplexNumber | null;
  /** Reflection coefficient at the load Γ_L. */
  gammaLoad: ComplexNumber;
  /** Reflection coefficient at the input Γ_in = Γ_L · e^(−2γl). */
  gammaInput: ComplexNumber;
  reflectionMagnitudeLoad: number;
  reflectionPhaseLoadDeg: number;
  reflectionMagnitudeInput: number;
  reflectionPhaseInputDeg: number;
  returnLossLoadDb: number | null;
  returnLossInputDb: number | null;
  vswrLoad: number | null;
  vswrInput: number | null;
  mismatchLossLoadDb: number | null;
  mismatchLossInputDb: number | null;
  /** One-way power attenuation factor e^(−2αl) (1.0 in lossless mode). */
  oneWayPowerFactor: number;
  /** Round-trip reflection attenuation factor e^(−4αl) (1.0 in lossless mode). */
  roundTripPowerFactor: number;
  /** Reflected power fraction |Γ_L|² at the load (real positive Z0, passive load). */
  reflectedPowerFractionLoad: number | null;
  /** Reflected power fraction |Γ_in|² at the input (real positive Z0, passive load). */
  reflectedPowerFractionInput: number | null;
  standingWave: StandingWaveMetrics;
  power: TransmissionLinePowerAccounting | null;
  isQuarterWaveOddMultiple: boolean;
  isHalfWaveMultiple: boolean;
  isMatched: boolean;
  isRealZ0: boolean;
  isPassiveLoad: boolean;
  assumptions: string[];
  warnings: string[];
}

export interface WaveSamplePoint {
  /** Distance measured backward from load d ∈ [0, l] (m). */
  distanceFromLoadM: number;
  /** Position measured forward from source x = l − d ∈ [0, l] (m). */
  positionFromSourceM: number;
  /** Distance from load in wavelengths (d / λ). */
  distanceWavelengths: number;
  /** Instantaneous forward/incident voltage wave v+(x, φ). */
  incidentV: number;
  /** Instantaneous reflected voltage wave v−(x, φ). */
  reflectedV: number;
  /** Instantaneous total line voltage v(x, φ) = v+ + v−. */
  totalV: number;
  /** Upper standing-wave envelope +|V(x)|. */
  envelopeMax: number;
  /** Lower standing-wave envelope −|V(x)|. */
  envelopeMin: number;
}

export interface TransmissionLineSweepPoint {
  frequencyHz: number;
  wavelengthM: number;
  electricalLengthDeg: number;
  electricalLengthWavelengths: number;
  phaseShiftDeg: number;
  attenuationDb: number;
  inputImpedance: ComplexNumber | null;
  inputIsOpenCircuit: boolean;
  normalizedInputImpedance: ComplexNumber | null;
  gammaInput: ComplexNumber;
  reflectionMagnitudeInput: number;
  reflectionPhaseInputDeg: number;
  returnLossInputDb: number | null;
  vswrInput: number | null;
  mismatchLossInputDb: number | null;
  smithX: number;
  smithY: number;
}

export interface TransmissionLineSweepResult {
  ok: boolean;
  error?: string;
  config: FrequencySweepConfig;
  mode: TransmissionLineMode;
  points: TransmissionLineSweepPoint[];
  bestMatchPoint: TransmissionLineSweepPoint | null;
  worstMatchPoint: TransmissionLineSweepPoint | null;
  assumptions: string[];
  warnings: string[];
}

export interface TransmissionLinePreset {
  id: string;
  label: string;
  description: string;
  config: TransmissionLineConfig;
  sweep: FrequencySweepConfig;
}

export interface TransmissionLineReportData {
  label: string;
  analysis: TransmissionLineAnalysisResult;
  sweepConfig: FrequencySweepConfig;
  sweepPoints: TransmissionLineSweepPoint[];
  bestMatchPoint: TransmissionLineSweepPoint | null;
  worstMatchPoint: TransmissionLineSweepPoint | null;
}
