/**
 * Strongly typed physical noise modeling and cascaded Friis noise-figure types.
 *
 * Units are explicitly encoded in field names:
 * - Power: W (or dBm)
 * - Voltage variance: V²
 * - Power spectral density (PSD): W/Hz
 * - Noise temperature: K
 * - Noise factor (F): dimensionless linear ratio (>= 1)
 * - Noise figure (NF): dB (>= 0)
 * - Bandwidth: Hz (> 0)
 */

/** Exact SI 2019 Boltzmann constant (J/K). */
export const BOLTZMANN_CONSTANT = 1.380649e-23;

/** IEEE standard reference temperature T0 (K). */
export const STANDARD_REFERENCE_TEMP_K = 290;

export interface NoiseSupportSpec {
  supportsNoiseFigure: boolean;
  supportsNoiseTemp: boolean;
  supportsReferenceTemp: boolean;
  supportsPassiveThermal: boolean;
  note: string;
}

export interface ComponentNoiseConfig {
  /** Stage noise figure NF (dB, >= 0). */
  noiseFigureDb?: number | null;
  /** Equivalent input noise temperature Te (K, >= 0). */
  noiseTemperatureK?: number | null;
  /** Reference or physical stage temperature T0 / T (K, > 0). */
  referenceTempK?: number | null;
  /** Optional equivalent noise bandwidth B (Hz, > 0) for thermal/input-referred noise power. */
  noiseBandwidthHz?: number | null;
}

export interface NoiseValidationResult {
  valid: boolean;
  value: number | null;
  error?: string;
}

export interface ThermalNoiseResult {
  temperatureK: number;
  bandwidthHz: number;
  resistanceOhm: number | null;
  /** Available thermal noise power Pn = k·T·B (W). */
  availableNoisePowerW: number;
  /** Available thermal noise power in dBm: 10 log10(Pn / 1 mW). */
  availableNoisePowerDbm: number | null;
  /** One-sided thermal noise power spectral density k·T (W/Hz). */
  availableNoisePsdWPerHz: number;
  /** Open-circuit resistor RMS noise voltage sqrt(4·k·T·R·B) (Vrms). Null if R is unset. */
  openCircuitVoltageRmsV: number | null;
  /** Open-circuit resistor noise voltage variance 4·k·T·R·B (V²). Null if R is unset. */
  openCircuitVoltageVarianceV2: number | null;
  assumptionNote: string;
}

export interface FriisStageInput {
  componentId: string;
  componentName: string;
  definitionType: string;
  /** Available linear POWER gain G_i (> 0). NOT voltage gain! */
  linearPowerGain: number | null;
  /** Stage noise figure NF (dB, >= 0). */
  noiseFigureDb?: number | null;
  /** Optional equivalent input noise temperature Te (K, >= 0). */
  noiseTemperatureK?: number | null;
  /** Optional physical temperature T (K, > 0) for passive attenuating stages. */
  physicalTempK?: number | null;
  /** True when the stage is a passive attenuating block obeying thermal equilibrium. */
  isPassiveAttenuator?: boolean;
  /** False for nonlinear / frequency-translating / AWGN stages incompatible with Friis. */
  isLinearSupported?: boolean;
  unsupportedReason?: string;
}

export type StageNoiseSpecSource =
  | 'configured-nf'
  | 'configured-te'
  | 'passive-thermal-loss'
  | 'unavailable';

export interface FriisStageResult {
  index: number;
  componentId: string;
  componentName: string;
  definitionType: string;
  linearPowerGain: number;
  powerGainDb: number;
  /** Product of preceding stages' linear power gains G1 · G2 · ... · G_{i-1}. */
  precedingGainProduct: number;
  noiseFactor: number;
  noiseFigureDb: number;
  noiseTemperatureK: number;
  /** Term added to Friis cascade: F1 for stage 1, (Fi - 1) / prod(G_{<i}) for stage i >= 2. */
  friisTerm: number;
  /** Excess noise factor contribution (Fi - 1) / prod(G_{<i}). */
  excessNoiseContribution: number;
  /** Share (%) of total excess noise factor (F_total - 1). */
  contributionSharePct: number;
  cumulativeNoiseFactor: number;
  cumulativeNoiseFigureDb: number;
  /** Equivalent input-referred noise power contribution k·Te_ref·B (W) when B is known. */
  equivalentInputNoisePowerW: number | null;
  /** Equivalent output noise power contribution referred after stage (W) when B is known. */
  equivalentOutputNoisePowerW: number | null;
  /** Change in total NF (dB) if this stage's NF improves by 1 dB (negative = improvement). */
  sensitivityDbPer1DbStageNf: number;
  source: StageNoiseSpecSource;
  note: string;
}

export interface FriisCascadeResult {
  valid: boolean;
  referenceTempK: number;
  noiseBandwidthHz: number | null;
  referencePlane: string | null;
  totalNoiseFactor: number | null;
  totalNoiseFigureDb: number | null;
  totalNoiseTemperatureK: number | null;
  /** Total equivalent input-referred noise power k·(T0 + Te_total)·B (W) when B is known. */
  totalInputReferredNoisePowerW: number | null;
  /** Total excess input-referred noise power k·Te_total·B (W) when B is known. */
  totalExcessNoisePowerW: number | null;
  dominantStageId: string | null;
  dominantStageName: string | null;
  stages: FriisStageResult[];
  missingSpecifications: string[];
  unsupportedStages: string[];
  assumptions: string[];
  warnings: string[];
}
