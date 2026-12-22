import type { ComplexNumber, FrequencySweepSpacing } from './virtualLabComplexImpedance';
import type { AttenuationUnit } from './virtualLabTransmissionLine';

/**
 * Strongly typed non-ideal RF passive component and lossy transmission-line
 * models used for loss-aware impedance-matching evaluation, sweep analysis,
 * thermal noise accounting, optimization, and reporting.
 *
 * Conventions (aligned with existing MogedLab RF modules):
 * - Impedances Z = R + jX (Ω), admittances Y = G + jB (S).
 * - Propagation constant γ = α + jβ (α in Np/m, β = ω / (c · v_f) in rad/m).
 * - Standard reference temperature T0 = 290 K, k_B = 1.380649e-23 J/K.
 * - One consistent physical parameterization per component (no silent duplicate
 *   definitions of the same loss or parasitic mechanism).
 */

export type ComponentModelMode = 'ideal' | 'non-ideal';

export type ModelValidityRegion =
  | 'valid'
  | 'approaching-srf'
  | 'near-srf'
  | 'beyond-srf'
  | 'invalid';

export type ComponentLossSpecKind = 'none' | 'esr' | 'q-at-freq';
export type EsrFrequencyScaling = 'constant' | 'sqrt-f';
export type InductorParasiticSpecKind = 'none' | 'cp' | 'srf';
export type CapacitorParasiticSpecKind = 'none' | 'esl' | 'srf';

export type LineLossFrequencyModel =
  | 'constant'
  | 'sqrt-f'
  | 'conductor-plus-dielectric';

export interface ComponentModelDiagnostic {
  readonly severity: 'error' | 'warning' | 'info';
  readonly code: string;
  readonly message: string;
  readonly frequencyHz?: number;
}

/**
 * Non-ideal inductor model: (R_s(f) + jωL) || (1 / (jωC_p)).
 * Exactly one loss spec ('none' | 'esr' | 'q-at-freq') and one parasitic spec
 * ('none' | 'cp' | 'srf') are active to avoid contradictory parameters.
 */
export interface InductorModelConfig {
  readonly kind: 'inductor';
  readonly mode: ComponentModelMode;
  readonly lossSpec: ComponentLossSpecKind;
  /** Series resistance R_s (Ω >= 0) when lossSpec === 'esr'. */
  readonly esrOhm?: number;
  /** Unloaded Q factor (> 0) when lossSpec === 'q-at-freq'. */
  readonly qualityFactor?: number;
  /** Frequency (Hz > 0) where qualityFactor is specified. */
  readonly qFrequencyHz?: number;
  /** Optional frequency scaling for R_s: constant or sqrt(f/f_ref) skin effect. */
  readonly esrScaling?: EsrFrequencyScaling;
  readonly parasiticSpec: InductorParasiticSpecKind;
  /** Parallel parasitic capacitance C_p (F >= 0) when parasiticSpec === 'cp'. */
  readonly parallelCapacitanceF?: number;
  /** Self-resonant frequency f_SRF (Hz > 0) when parasiticSpec === 'srf'. */
  readonly selfResonantFrequencyHz?: number;
  /** Physical component temperature (K > 0, defaults to 290 K). */
  readonly temperatureK?: number;
}

/**
 * Non-ideal capacitor model: R_s(f) + jωL_s + 1 / (jωC).
 * Exactly one loss spec and one parasitic spec ('none' | 'esl' | 'srf') apply.
 */
export interface CapacitorModelConfig {
  readonly kind: 'capacitor';
  readonly mode: ComponentModelMode;
  readonly lossSpec: ComponentLossSpecKind;
  /** Equivalent series resistance ESR (Ω >= 0) when lossSpec === 'esr'. */
  readonly esrOhm?: number;
  /** Unloaded Q factor (> 0) when lossSpec === 'q-at-freq'. */
  readonly qualityFactor?: number;
  /** Frequency (Hz > 0) where qualityFactor is specified. */
  readonly qFrequencyHz?: number;
  /** Optional frequency scaling for ESR: constant or sqrt(f/f_ref). */
  readonly esrScaling?: EsrFrequencyScaling;
  readonly parasiticSpec: CapacitorParasiticSpecKind;
  /** Equivalent series inductance ESL (H >= 0) when parasiticSpec === 'esl'. */
  readonly seriesInductanceH?: number;
  /** Self-resonant frequency f_SRF (Hz > 0) when parasiticSpec === 'srf'. */
  readonly selfResonantFrequencyHz?: number;
  /** Physical component temperature (K > 0, defaults to 290 K). */
  readonly temperatureK?: number;
}

/**
 * Non-ideal resistor model: (R + jωL_s) || (1 / (jωC_p)).
 */
export interface ResistorModelConfig {
  readonly kind: 'resistor';
  readonly mode: ComponentModelMode;
  /** Optional parasitic series lead inductance L_s (H >= 0). */
  readonly seriesInductanceH?: number;
  /** Optional parasitic end-to-end parallel capacitance C_p (F >= 0). */
  readonly parallelCapacitanceF?: number;
  /** Physical component temperature (K > 0, defaults to 290 K). */
  readonly temperatureK?: number;
}

/**
 * Lossy transmission-line / stub model using uniform TEM propagation
 * γ(f) = α(f) + jβ(f), β(f) = 2πf / (c · v_f).
 */
export interface TransmissionLineModelConfig {
  readonly kind: 'transmission-line';
  readonly mode: ComponentModelMode;
  readonly attenuationUnit: AttenuationUnit;
  /** Reference attenuation value (>= 0) for 'constant' or 'sqrt-f' models. */
  readonly attenuationRefValue?: number;
  /** Reference frequency (Hz > 0) at which attenuation is specified. */
  readonly attenuationRefFreqHz?: number;
  readonly lossFrequencyModel: LineLossFrequencyModel;
  /** Conductor (skin-effect ~ sqrt(f)) attenuation at ref freq for combined model. */
  readonly conductorAttenuationRefValue?: number;
  /** Dielectric (~ f) attenuation at ref freq for combined model. */
  readonly dielectricAttenuationRefValue?: number;
  /** Physical line temperature (K > 0, defaults to 290 K). */
  readonly temperatureK?: number;
}

export type ComponentModelConfig =
  | InductorModelConfig
  | CapacitorModelConfig
  | ResistorModelConfig
  | TransmissionLineModelConfig;

/** Map from MatchingElement.id to its assigned ComponentModelConfig. */
export type MatchingElementModelMap = Readonly<Record<string, ComponentModelConfig>>;

export interface EvaluatedComponentPoint {
  readonly frequencyHz: number;
  readonly valid: boolean;
  readonly validityRegion: ModelValidityRegion;
  readonly impedance: ComplexNumber | null;
  readonly admittance: ComplexNumber | null;
  readonly esrOhm: number | null;
  readonly reactanceOhm: number | null;
  /** Magnitude |X| / R (unloaded quality factor). */
  readonly qualityFactor: number | null;
  /** Signed reactive Q: +inductive, −capacitive. */
  readonly signedQualityFactor: number | null;
  readonly dissipationFactor: number | null;
  readonly selfResonantFrequencyHz: number | null;
  readonly dampedResonantFrequencyHz: number | null;
  readonly parasiticNote: string | null;
  readonly warnings: readonly string[];
}

export interface EvaluatedTransmissionLineLossPoint {
  readonly frequencyHz: number;
  readonly valid: boolean;
  readonly alphaNpPerM: number;
  readonly alphaDbPerM: number;
  readonly betaRadPerM: number;
  readonly gamma: ComplexNumber;
  readonly attenuationTotalNp: number;
  readonly attenuationTotalDb: number;
  readonly oneWayPowerFactor: number;
  readonly electricalLengthDeg: number;
  readonly warnings: readonly string[];
}

export interface ComponentSweepResult {
  readonly ok: boolean;
  readonly error?: string;
  readonly elementId: string;
  readonly label: string;
  readonly model: ComponentModelConfig;
  readonly selfResonantFrequencyHz: number | null;
  readonly derivedEsrAtRefOhm: number | null;
  readonly derivedParasiticValue: number | null;
  readonly derivedParasiticUnit: 'F' | 'H' | null;
  readonly points: readonly EvaluatedComponentPoint[];
  readonly warnings: readonly string[];
}

export interface PassiveThermalNoisePoint {
  readonly frequencyHz: number;
  readonly valid: boolean;
  /** Exact noise factor F(Γ_S) from Bosma fluctuation-dissipation theorem. */
  readonly noiseFactor: number | null;
  /** Exact noise figure NF(Γ_S) in dB. */
  readonly noiseFigureDb: number | null;
  /** Equivalent input noise temperature T_e = T0 · (F − 1) in K. */
  readonly equivalentNoiseTempK: number | null;
  /** Input-referred excess noise PSD k_B · T_e in W/Hz. */
  readonly inputExcessNoisePsdWPerHz: number | null;
  /** Consistency residual |F_Bosma − [1 + (T/T0)(1/G_A − 1)]|. */
  readonly fdtConsistencyError: number | null;
  /** Source model label to prevent double-counting. */
  readonly sourceMode: 'component-thermal' | 'equivalent-noise-parameters' | 'none';
  readonly warning?: string;
}

export interface LossAwareSweepPoint {
  readonly frequencyHz: number;
  readonly valid: boolean;
  readonly validityRegion: ModelValidityRegion;
  readonly hasWarning: boolean;
  readonly sParams: {
    readonly s11: ComplexNumber;
    readonly s21: ComplexNumber;
    readonly s12: ComplexNumber;
    readonly s22: ComplexNumber;
  } | null;
  readonly inputImpedance: ComplexNumber | null;
  readonly outputImpedance: ComplexNumber | null;
  readonly gammaMatch: ComplexNumber | null;
  readonly gammaMatchMag: number | null;
  readonly returnLossDb: number | null;
  /** 2-port insertion loss −20 log10(|S21|) in Z0 (dB). */
  readonly insertionLossDb: number | null;
  /** Available power gain G_A (dB) with configured source impedance. */
  readonly availableGainDb: number | null;
  /** Operating power gain G_P (dB) with configured load impedance. */
  readonly operatingGainDb: number | null;
  /** Transducer power gain G_T (dB) between Z_S and Z_L. */
  readonly transducerGainDb: number | null;
  readonly vswr: number | null;
  readonly smithX: number | null;
  readonly smithY: number | null;
  readonly isMatched: boolean;
  readonly thermalNoise: PassiveThermalNoisePoint | null;
  readonly warnings: readonly string[];
}

export interface LossAwareBandwidthSummary {
  readonly targetReturnLossDb: number;
  readonly maxGammaMag: number;
  readonly centerMatched: boolean;
  readonly lowerEdgeHz: number | null;
  readonly upperEdgeHz: number | null;
  readonly bandwidthHz: number | null;
  readonly fractionalBandwidthPct: number | null;
  readonly matchedPointCount: number;
  readonly totalPointCount: number;
  readonly bestReturnLossDb: number | null;
  readonly bestReturnLossHz: number | null;
}

export type MatchingNetworkClassification =
  | 'ideal-exact-match'
  | 'practical-lossy-match'
  | 'component-constrained';

export interface LossAwareEvaluationResult {
  readonly ok: boolean;
  readonly error?: string;
  readonly modelMode: ComponentModelMode;
  readonly classification: MatchingNetworkClassification;
  readonly referenceTempK: number;
  readonly physicalTempK: number;
  readonly noiseAccountingMode: 'component-thermal' | 'equivalent-noise-parameters' | 'none';
  readonly centerFrequencyHz: number;
  readonly centerPoint: LossAwareSweepPoint | null;
  readonly sweepConfig: {
    readonly startHz: number;
    readonly stopHz: number;
    readonly points: number;
    readonly spacing: FrequencySweepSpacing;
    readonly targetReturnLossDb: number;
  };
  readonly points: readonly LossAwareSweepPoint[];
  readonly bandwidth: LossAwareBandwidthSummary;
  readonly elementSummaries: ReadonlyArray<{
    readonly elementId: string;
    readonly label: string;
    readonly modelMode: ComponentModelMode;
    readonly summary: string;
    readonly selfResonantFrequencyHz: number | null;
    readonly esrAtCenterOhm: number | null;
    readonly qAtCenter: number | null;
    readonly validityAtCenter: ModelValidityRegion;
    readonly warnings: readonly string[];
  }>;
  readonly isPassiveAllPoints: boolean;
  readonly warnings: readonly string[];
  readonly assumptions: readonly string[];
}

export interface IdealVsNonIdealComparison {
  readonly ideal: LossAwareEvaluationResult;
  readonly nonIdeal: LossAwareEvaluationResult;
  readonly deltaReturnLossAtCenterDb: number | null;
  readonly deltaInsertionLossAtCenterDb: number | null;
  readonly deltaTransducerGainAtCenterDb: number | null;
  readonly deltaBandwidthHz: number | null;
  readonly deltaNoiseFigureAtCenterDb: number | null;
  readonly notes: readonly string[];
}

export type LossAwareObjectiveKind =
  | 'min-reflection'
  | 'max-transducer-gain'
  | 'max-bandwidth'
  | 'min-insertion-loss'
  | 'weighted-multi-objective';

export interface LossAwareObjectiveWeights {
  readonly reflectionWeight?: number;
  readonly transducerGainWeight?: number;
  readonly bandwidthWeight?: number;
  readonly lossWeight?: number;
}

export interface MatchingModelReportSummary {
  readonly modelMode: ComponentModelMode;
  readonly physicalTempK: number;
  readonly referenceTempK: number;
  readonly noiseAccountingMode: 'component-thermal' | 'equivalent-noise-parameters' | 'none';
  readonly elementModels: ReadonlyArray<{
    readonly elementId: string;
    readonly label: string;
    readonly model: ComponentModelConfig;
    readonly summary: string;
    readonly selfResonantFrequencyHz: number | null;
    readonly esrAtCenterOhm: number | null;
    readonly qAtCenter: number | null;
    readonly validityAtCenter: ModelValidityRegion;
    readonly warnings: readonly string[];
  }>;
  readonly comparison?: {
    readonly idealClassification: MatchingNetworkClassification;
    readonly nonIdealClassification: MatchingNetworkClassification;
    readonly idealReturnLossDb: number | null;
    readonly nonIdealReturnLossDb: number | null;
    readonly idealInsertionLossDb: number | null;
    readonly nonIdealInsertionLossDb: number | null;
    readonly idealTransducerGainDb: number | null;
    readonly nonIdealTransducerGainDb: number | null;
    readonly idealBandwidthHz: number | null;
    readonly nonIdealBandwidthHz: number | null;
    readonly idealNoiseFigureDb: number | null;
    readonly nonIdealNoiseFigureDb: number | null;
  } | null;
  readonly warnings: readonly string[];
  readonly assumptions: readonly string[];
}

/**
 * Versioned v2 matching-design JSON export extending v1 with explicit passive
 * component models and physical temperature. v1 files remain fully importable.
 */
export interface MatchingDesignExportV2 {
  readonly schema: 'mogedlab-matching-design/v2';
  readonly exportedAtIso: string;
  readonly label: string;
  readonly family: import('./virtualLabMatching').MatchingTopologyFamily;
  readonly topology: import('./virtualLabMatching').MatchingTopologyKind;
  readonly responseKind: 'lowpass' | 'highpass' | 'stub-line';
  readonly centerFrequencyHz: number;
  readonly referenceImpedanceOhm: number;
  readonly sourceImpedance: ComplexNumber;
  readonly loadImpedance: ComplexNumber;
  readonly elements: readonly import('./virtualLabMatching').MatchingElement[];
  readonly componentModels: MatchingElementModelMap;
  readonly physicalTempK: number;
  readonly referenceTempK: number;
  readonly notes: readonly string[];
}
