/**
 * Strongly typed complex impedance and frequency-domain RF analysis models.
 *
 * Scientific boundary:
 * - Provides an analytical, steady-state frequency-domain model Z(ω) = R + jX.
 * - Does NOT alter the existing time-domain numerical waveform solver.
 * - Does NOT perform full cascaded S-parameter analysis or mismatch-corrected
 *   Friis noise-figure calculations.
 */

export const MAX_RF_SWEEP_POINTS = 501;
export const MIN_RF_SWEEP_POINTS = 2;

export interface ComplexNumber {
  readonly re: number;
  readonly im: number;
}

export interface ComplexImpedance extends ComplexNumber {
  /** Evaluation frequency in hertz (Hz). */
  readonly frequencyHz: number;
  /** |Z| = sqrt(R² + X²) in ohms (Ω). */
  readonly magnitudeOhm: number;
  /** ∠Z = atan2(X, R) in radians. */
  readonly phaseRad: number;
  /** ∠Z in degrees (−180° to +180°]. */
  readonly phaseDeg: number;
}

export type RfElementKind = 'resistor' | 'inductor' | 'capacitor';

export interface RfElementConfig {
  id: string;
  label: string;
  kind: RfElementKind;
  /**
   * For 'resistor': required resistance R > 0 Ω.
   * For 'inductor' / 'capacitor': optional explicit equivalent series resistance (ESR) >= 0 Ω.
   * Never invented automatically when undefined.
   */
  resistanceOhm?: number | null;
  /** For 'inductor': required inductance L > 0 H. */
  inductanceH?: number | null;
  /** For 'capacitor': required capacitance C > 0 F. */
  capacitanceF?: number | null;
}

export type RfNetworkTopology = 'single' | 'series' | 'parallel';

export interface RfNetworkConfig {
  topology: RfNetworkTopology;
  elements: RfElementConfig[];
  /** Reference impedance Z0 (Ω). Real positive Z0 is required for standard VSWR / |Γ|² power fraction. */
  referenceImpedance: ComplexNumber;
  /** Optional explicit complex source impedance ZS (Ω) for analytical delivered vs. available power. */
  sourceImpedance?: ComplexNumber | null;
  /** Optional open-circuit RMS source voltage VS (Vrms) for analytical power transfer comparison. */
  openCircuitSourceVrms?: number | null;
}

export interface RfEvaluationResult<T> {
  ok: boolean;
  value?: T;
  error?: string;
  warnings: string[];
}

export interface ComplexPowerTransferAnalysis {
  sourceImpedance: ComplexNumber;
  loadImpedance: ComplexNumber;
  openCircuitSourceVrms: number;
  /** Complex load current phasor I = VS / (ZS + ZL) (A_rms). */
  loadCurrentPhasor: ComplexNumber;
  /** |I| (A_rms). */
  loadCurrentMagnitudeA: number;
  /** Real power delivered to load: P_L = |I|² · Re(Z_L) (W). */
  deliveredPowerW: number;
  /** Maximum available source power (conjugate match Z_L = Z_S*): P_av = V_S² / (4 · Re(Z_S)) (W). */
  availablePowerW: number | null;
  /** Ratio P_L / P_av (0 to 1 for passive source & load). */
  powerTransferEfficiency: number | null;
  /** Transducer mismatch loss in dB: −10 log10(P_L / P_av). */
  transducerMismatchLossDb: number | null;
  /** True when |Z_L − Z_S*| / |Z_S| < 1e-3. */
  isConjugateMatched: boolean;
  note: string;
}

export interface ComplexMatchingResult {
  loadImpedance: ComplexNumber;
  referenceImpedance: ComplexNumber;
  /** True when |Im(Z0)| <= 1e-12 and Re(Z0) > 0. */
  isRealReference: boolean;
  /** True when Re(ZL) >= 0. */
  isPassiveLoad: boolean;
  /** Normalized load impedance z = ZL / Z0. */
  normalizedImpedance: ComplexNumber;
  /** Complex reflection coefficient Γ = (ZL − Z0) / (ZL + Z0). */
  reflectionCoefficient: ComplexNumber;
  /** |Γ| */
  reflectionMagnitude: number;
  /** ∠Γ in radians. */
  reflectionPhaseRad: number;
  /** ∠Γ in degrees. */
  reflectionPhaseDeg: number;
  /** Return loss RL = −20 log10(|Γ|) dB. `Infinity` when matched; `null` if non-passive (|Γ| > 1). */
  returnLossDb: number | null;
  /**
   * VSWR = (1 + |Γ|) / (1 − |Γ|).
   * Valid only for real positive Z0 and passive load (|Γ| <= 1). `Infinity` at |Γ| = 1.
   */
  vswr: number | null;
  /**
   * Reflected power fraction P_ref / P_inc = |Γ|².
   * Strictly reported only when reference Z0 is real positive and load is passive (Re(ZL) >= 0).
   */
  reflectedPowerFraction: number | null;
  /**
   * Mismatch loss ML = −10 log10(1 − |Γ|²) dB.
   * Strictly reported only when reference Z0 is real positive and load is passive.
   */
  mismatchLossDb: number | null;
  /** Optional complex source-load delivered vs. available power analysis (distinct from voltage gain). */
  powerAnalysis: ComplexPowerTransferAnalysis | null;
  /** True when |Γ| < 1e-6. */
  isMatched: boolean;
  assumptions: string[];
  warnings: string[];
}

export type FrequencySweepSpacing = 'linear' | 'logarithmic';

export interface FrequencySweepConfig {
  startHz: number;
  stopHz: number;
  points: number;
  spacing: FrequencySweepSpacing;
}

export interface FrequencySweepPoint {
  frequencyHz: number;
  loadImpedance: ComplexImpedance;
  normalizedImpedance: ComplexNumber;
  reflectionCoefficient: ComplexNumber;
  reflectionMagnitude: number;
  reflectionPhaseDeg: number;
  returnLossDb: number | null;
  vswr: number | null;
  reflectedPowerFraction: number | null;
  mismatchLossDb: number | null;
  /** Exact Smith chart horizontal coordinate: Re(Γ). */
  smithX: number;
  /** Exact Smith chart vertical coordinate: Im(Γ). */
  smithY: number;
  isPassiveLoad: boolean;
  warnings: string[];
}

export interface FrequencySweepResult {
  ok: boolean;
  error?: string;
  config: FrequencySweepConfig;
  referenceImpedance: ComplexNumber;
  isRealReference: boolean;
  topology: RfNetworkTopology;
  points: FrequencySweepPoint[];
  bestMatchPoint: FrequencySweepPoint | null;
  worstMatchPoint: FrequencySweepPoint | null;
  assumptions: string[];
  warnings: string[];
}

export interface SmithCircleGeometry {
  value: number;
  centerX: number;
  centerY: number;
  radius: number;
}

export interface RfPresetDefinition {
  id: string;
  label: string;
  description: string;
  network: RfNetworkConfig;
  sweep: FrequencySweepConfig;
}

export interface RfAnalysisReportData {
  networkLabel: string;
  topology: RfNetworkTopology;
  elementsSummary: string;
  referenceImpedance: ComplexNumber;
  isRealReference: boolean;
  sweepConfig: FrequencySweepConfig;
  selectedPoint: FrequencySweepPoint | null;
  bestMatchPoint: FrequencySweepPoint | null;
  worstMatchPoint: FrequencySweepPoint | null;
  points: FrequencySweepPoint[];
  powerAnalysis?: ComplexPowerTransferAnalysis | null;
  assumptions: string[];
  warnings: string[];
}
