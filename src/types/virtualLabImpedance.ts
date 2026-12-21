/**
 * Strongly typed real-resistance impedance configuration and analysis models.
 *
 * Scope boundary: Supports real positive resistances only (Ω). Complex and
 * frequency-dependent impedances Z(ω) = R(ω) + jX(ω) are intentionally deferred.
 */

export const IMPEDANCE_PRESETS_OHM = [50, 75, 600] as const;

export type ImpedancePresetOhm = (typeof IMPEDANCE_PRESETS_OHM)[number];

export type ImpedanceRole = 'source' | 'load' | 'reference' | 'port';

export interface ComponentImpedanceConfig {
  /** Output / Thevenin source resistance Rs (Ω). */
  sourceImpedanceOhm?: number | null;
  /** Input / termination load resistance RL (Ω). */
  loadImpedanceOhm?: number | null;
  /** Measurement reference impedance R0 (Ω) for W, dBm, dBW, and matching. */
  referenceImpedanceOhm?: number | null;
  /** Characteristic port resistance (Ω) for two-port blocks where supported. */
  portImpedanceOhm?: number | null;
}

export interface ImpedanceSupportSpec {
  supportsSource: boolean;
  supportsLoad: boolean;
  supportsReference: boolean;
  supportsPort: boolean;
  /** Honest engineering note describing why controls are shown or omitted. */
  note: string;
}

export interface ImpedanceValidationResult {
  valid: boolean;
  value: number | null;
  error?: string;
}

export interface PhysicalPowerResult {
  impedanceOhm: number;
  impedanceRole: ImpedanceRole;
  rmsVoltageV: number;
  /** I_rms = V_rms / R (A). */
  rmsCurrentA: number;
  /** P = V_rms² / R (W). */
  powerW: number;
  /** Cross-check P = I_rms² · R (W). */
  powerFromCurrentW: number;
  /** P_dBm = 10 log10(P / 1 mW). Null when P === 0 (mathematically -∞ dBm). */
  powerDbm: number | null;
  /** P_dBW = 10 log10(P / 1 W). Null when P === 0 (mathematically -∞ dBW). */
  powerDbw: number | null;
  /** True when P === 0 so UI displays -∞ / unavailable cleanly. */
  isZeroPower: boolean;
  /** Explicit statement of assumption. */
  assumptionNote: string;
}

export interface TheveninTransferResult {
  /** Open-circuit RMS source voltage Vs (Vrms). */
  openCircuitVoltageVrms: number;
  sourceImpedanceOhm: number;
  loadImpedanceOhm: number;
  /** Voltage divider ratio RL / (RS + RL). */
  voltageDividerRatio: number;
  /** Delivered RMS load voltage VL = VS · RL / (RS + RL). */
  loadVoltageVrms: number;
  /** Load current IL = VS / (RS + RL) = VL / RL. */
  loadCurrentArms: number;
  /** Delivered load power PL = VL² / RL (W). */
  loadPowerW: number;
  /** Maximum available power Pmax = VS² / (4 RS) when RL === RS (W). */
  maxAvailablePowerW: number;
  /** Fraction of maximum available power delivered: PL / Pmax. */
  powerTransferEfficiency: number;
  /** True when RL matches RS within 0.1%. */
  isMaximumPowerTransfer: boolean;
  assumptionNote: string;
}

export interface ImpedanceMatchingResult {
  referenceImpedanceOhm: number;
  loadImpedanceOhm: number;
  /** Real reflection coefficient Γ = (RL − R0) / (RL + R0), in (-1, 1). */
  reflectionCoefficient: number;
  /** |Γ| */
  reflectionMagnitude: number;
  /** True when |Γ| < 1e-6 (RL ≈ R0). */
  isMatched: boolean;
  /** Return loss RL = −20 log10(|Γ|) dB. `Infinity` when matched (|Γ| === 0). */
  returnLossDb: number;
  /** Mismatch loss ML = −10 log10(1 − |Γ|²) dB. 0 dB when matched. */
  mismatchLossDb: number;
  /** Simplified real-resistance VSWR = (1 + |Γ|) / (1 − |Γ|). */
  vswr: number;
  assumptionNote: string;
}

export interface ResolvedNodeImpedanceContext {
  sourceImpedanceOhm: number | null;
  sourceOwnerName: string | null;
  loadImpedanceOhm: number | null;
  referenceImpedanceOhm: number | null;
  portImpedanceOhm: number | null;
  /** Active resistance used for physical power / current calculations (reference > load > port). */
  activePowerImpedanceOhm: number | null;
  activePowerImpedanceRole: ImpedanceRole | null;
  warnings: string[];
}
