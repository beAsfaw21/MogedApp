import type { ComplexNumber } from './virtualLabComplexImpedance';
import type { GainScalarResult } from './virtualLabGain';
import type {
  NoiseDatasetSourceKind,
  NoiseParameterDiagnostic,
  NoiseParameterDataset,
  NoiseParameterRecord,
} from './virtualLabNoiseParameters';
import type {
  TwoPortDataset,
  TwoPortSParameters,
} from './virtualLabSParameters';
import type {
  StabilityClassification,
  StabilityPointResult,
  TerminationAnalysisResult,
} from './virtualLabStability';

/**
 * Strongly typed mismatch-aware cascaded RF two-port noise-wave analysis models.
 *
 * Mathematical convention (Wedge & Rutledge, IEEE MTT-40, 1992; Hillbrand & Russer, 1976):
 *   b = S·a + c,    C = E[c·c†]   (units: W/Hz, normalized to 1 Hz bandwidth)
 *   C_norm = C / (k_B · T0)       (dimensionless noise-wave covariance at T0 = 290 K)
 *
 * where:
 *   k_B = 1.380649e-23 J/K (exact SI Boltzmann constant)
 *   T0  = 290 K            (IEEE standard reference noise temperature)
 *   Equal strictly positive real reference impedance Z0 > 0 Ω across all stages.
 *
 * Physical distinctions strictly enforced:
 * - Available gain (G_A), operating gain (G_P), and transducer gain (G_T).
 * - Linear noise factor (F >= 1) vs. noise figure in dB (NF = 10 log10(F) >= 0).
 * - Available source noise power spectral density (k_B·T0) vs. output noise PSD.
 * - Exact noise-wave covariance cascade vs. classical matched-condition Friis reference.
 * - Numerical connection singularity (|1 − S22^A·S11^B| ≈ 0) vs. RF instability.
 */

/** Exact SI Boltzmann constant (J/K). */
export const BOLTZMANN_CONSTANT_J_PER_K = 1.380649e-23;

/** IEEE standard noise reference temperature T0 (K). */
export const STANDARD_NOISE_TEMP_K = 290;

/** Reference thermal noise power spectral density k_B · T0 (W/Hz). */
export const K_B_T0_W_PER_HZ = BOLTZMANN_CONSTANT_J_PER_K * STANDARD_NOISE_TEMP_K;

/** Safe application limit for arbitrary cascaded stage count. */
export const MAX_CASCADE_NOISE_STAGES = 12;

/** 2×2 complex Hermitian noise-wave correlation matrix C = E[c·c†]. */
export interface NoiseWaveCovarianceMatrix {
  /** Auto-correlation E[|c1|^2] (real >= 0). */
  readonly c11: ComplexNumber;
  /** Cross-correlation E[c1·c2*]. */
  readonly c12: ComplexNumber;
  /** Cross-correlation E[c2·c1*] = conj(c12). */
  readonly c21: ComplexNumber;
  /** Auto-correlation E[|c2|^2] (real >= 0). */
  readonly c22: ComplexNumber;
  /** Representation units: dimensionless normalized to k_B·T0, or absolute W/Hz. */
  readonly normalization: 'normalized-kbt0' | 'absolute-w-per-hz';
  /** Reference noise temperature T0 (K) associated with the normalization. */
  readonly referenceTempK: number;
}

/** Hermitian symmetry and positive-semidefiniteness validation diagnostics for a 2×2 covariance matrix. */
export interface CovarianceValidationResult {
  readonly isValid: boolean;
  readonly isFinite: boolean;
  readonly isHermitian: boolean;
  readonly hermitianResidual: number;
  readonly isPositiveSemidefinite: boolean;
  readonly eigenvalues: readonly [number, number];
  readonly minEigenvalue: number;
  readonly maxEigenvalue: number;
  readonly diagnostics: readonly NoiseParameterDiagnostic[];
}

/** Complete input configuration for one stage in a mismatch-aware noise cascade. */
export interface CascadedNoiseStageInput {
  readonly id: string;
  readonly name: string;
  readonly sParameterDataset: TwoPortDataset;
  readonly noiseDataset: NoiseParameterDataset;
}

/** Validation summary for a single cascade stage before solving. */
export interface CascadedNoiseStageValidation {
  readonly stageId: string;
  readonly stageName: string;
  readonly position: number; // 1-based
  readonly isValid: boolean;
  readonly sParamSourceKind: TwoPortDataset['sourceKind'];
  readonly noiseSourceKind: NoiseDatasetSourceKind;
  readonly referenceImpedanceOhm: number;
  readonly diagnostics: readonly NoiseParameterDiagnostic[];
}

/** Reconstructed equivalent IEEE noise parameters for the complete cascaded two-port. */
export interface EquivalentNoiseParameters {
  readonly status: 'valid' | 'noiseless' | 'no-transmission' | 'singular' | 'unphysical-covariance' | 'invalid-data';
  readonly fMin: number | null;
  readonly nfMinDb: number | null;
  readonly gammaOpt: ComplexNumber | null;
  readonly gammaOptMag: number | null;
  readonly gammaOptPhaseDeg: number | null;
  readonly isGammaOptPassive: boolean | null;
  readonly rnOhm: number | null;
  readonly rnNormalized: number | null;
  readonly referenceImpedanceOhm: number;
  /** Maximum discrepancy |F_wave − F_reconstructed| checked across passive test terminations. */
  readonly verificationMaxErrorF: number | null;
  readonly verificationMaxErrorDb: number | null;
  readonly verificationPointCount: number;
  readonly note: string;
}

/** Per-stage mismatch & exact input-referred noise contribution at one frequency. */
export interface StageNoiseContribution {
  readonly stageId: string;
  readonly stageName: string;
  readonly position: number; // 1-based
  /** Individual stage S-parameters at this frequency. */
  readonly sParams: TwoPortSParameters;
  /** Individual stage IEEE noise record at this frequency. */
  readonly noiseRecord: NoiseParameterRecord;
  /** Standalone stage noise figure at matched source ΓS = 0 (dB). */
  readonly standaloneMatchedNfDb: number | null;
  /** Standalone stage noise factor at matched source ΓS = 0 (linear). */
  readonly standaloneMatchedF: number | null;
  /** Source reflection coefficient presented to THIS stage's input port (looking back toward source). */
  readonly effectiveSourceGamma: ComplexNumber | null;
  /** Load reflection coefficient presented to THIS stage's output port (looking toward load). */
  readonly effectiveLoadGamma: ComplexNumber | null;
  /** Stage noise figure at its actual effective source reflection Γ_{S,k} (dB). */
  readonly stageNfAtEffectiveSourceDb: number | null;
  /** Stage noise factor at its actual effective source reflection Γ_{S,k}. */
  readonly stageFAtEffectiveSource: number | null;
  /** Stage matched forward power gain |S21,k|^2 (dB). */
  readonly matchedGainDb: number | null;
  /** Stage available power gain G_{A,k} driven by effective source Γ_{S,k}. */
  readonly availableGain: GainScalarResult | null;
  /** Stage transducer power gain G_{T,k} with effective source and load. */
  readonly transducerGain: GainScalarResult | null;
  /** Input reflection coefficient looking into stage k with effective load. */
  readonly gammaIn: ComplexNumber | null;
  /** Output reflection coefficient looking out of stage k with effective source. */
  readonly gammaOut: ComplexNumber | null;
  /** Exact input-referred excess noise factor contribution ΔF_k (linear, >= 0). */
  readonly inputReferredExcessF: number;
  /** Input-referred excess noise power spectral density k_B·T0·ΔF_k (W/Hz). */
  readonly inputReferredNoisePsdWPerHz: number;
  /** Output noise wave PSD contributed by stage k at the load (W/Hz). */
  readonly outputNoisePsdWPerHz: number | null;
  /**
   * Cumulative chain excess noise factor up to stage k: 1 + Σ_{j=1..k} ΔF_j.
   * Converges identically to total cascade F at stage N.
   */
  readonly cumulativeNoiseFactor: number;
  /** Cumulative chain noise figure in dB up to stage k. */
  readonly cumulativeNoiseFigureDb: number | null;
  /**
   * Share of total excess noise: 100 · ΔF_k / (F_total − 1).
   * Null when F_total ≈ 1 (noiseless cascade).
   */
  readonly excessNoiseContributionPercent: number | null;
  /** Share of total output noise including source thermal noise: 100 · ΔF_k / F_total. */
  readonly totalOutputNoiseSharePercent: number | null;
  /** Individual stage stability analysis at this frequency. */
  readonly stageStability: StabilityPointResult;
  /** Interstage feedback factor |1 − S22_prev · S11_k| with the preceding stage (null for Stage 1). */
  readonly interstageFeedbackMag: number | null;
  /** True when the input interface of this stage has significant mismatch (|Γ_out,prev| > 0.1 or |S11,k| > 0.1). */
  readonly isInputInterfaceMismatched: boolean;
  /** Interstage mismatch reflection factor |Γ_out,prev − Γ_in,k*| / ... diagnostic note. */
  readonly mismatchNote: string;
}

/** Classical matched-condition Friis reference calculation at one frequency. */
export interface FriisReferenceResult {
  readonly status: 'valid' | 'unavailable';
  /** Total linear noise factor predicted by matched Friis formula. */
  readonly totalNoiseFactor: number | null;
  /** Total noise figure predicted by matched Friis formula (dB). */
  readonly totalNoiseFigureDb: number | null;
  /** Difference: F_wave − F_Friis (linear). */
  readonly deltaVsWaveLinear: number | null;
  /** Difference: NF_wave − NF_Friis (dB). */
  readonly deltaVsWaveDb: number | null;
  /** Per-stage Friis matched noise factor F_k(ΓS = 0) and matched gain |S21,k|^2. */
  readonly stageTerms: ReadonlyArray<{
    readonly stageId: string;
    readonly stageName: string;
    readonly stageFMatched: number | null;
    readonly stageGainMatchedLinear: number | null;
    readonly inputReferredTerm: number | null;
  }>;
  readonly assumptionNote: string;
}

/** Complete diagnostic and analytical result at a single common frequency point. */
export interface CascadedNoiseFrequencyPoint {
  readonly frequencyHz: number;
  readonly status:
    | 'valid'
    | 'singular-connection'
    | 'active-source'
    | 'invalid-covariance'
    | 'no-transmission'
    | 'missing-data'
    | 'invalid-data';
  readonly referenceImpedanceOhm: number;
  readonly referenceTempK: number;
  readonly sourceGamma: ComplexNumber;
  readonly loadGamma: ComplexNumber;
  readonly isSourcePassive: boolean;
  readonly isLoadPassive: boolean;
  /** Overall cascaded two-port S-parameters. */
  readonly combinedSParams: TwoPortSParameters | null;
  /** Overall normalized noise-wave covariance matrix C / (k_B·T0). */
  readonly combinedCovarianceNormalized: NoiseWaveCovarianceMatrix | null;
  /** Overall absolute noise-wave covariance matrix C = E[c·c†] (W/Hz). */
  readonly combinedCovarianceAbsolute: NoiseWaveCovarianceMatrix | null;
  /** Validation diagnostics for the combined covariance matrix. */
  readonly combinedCovarianceValidation: CovarianceValidationResult | null;
  /** Minimum connection denominator |1 − S22^A·S11^B| across all internal interfaces. */
  readonly minConnectionDenominatorMag: number | null;
  /** Exact connection denominators at each internal interface (length N − 1). */
  readonly interfaceDenominators: ReadonlyArray<{
    readonly fromStageId: string;
    readonly fromStageName: string;
    readonly toStageId: string;
    readonly toStageName: string;
    readonly denominator: ComplexNumber;
    readonly magnitude: number;
    readonly isNearSingular: boolean;
    readonly isSingular: boolean;
    readonly inputReflectionAtInterface: ComplexNumber | null;
    readonly outputReflectionAtInterface: ComplexNumber | null;
    readonly mismatchLossDb: number | null;
    readonly isMismatched: boolean;
  }>;
  /** Overall power gains (strictly distinguished). */
  readonly availableGain: GainScalarResult | null;
  readonly operatingGain: GainScalarResult | null;
  readonly transducerGain: GainScalarResult | null;
  /** Available source thermal noise PSD: k_B·T0 (W/Hz). */
  readonly availableSourceNoisePsdWPerHz: number;
  /** Source thermal noise PSD delivered to the load: k_B·T0·G_T (W/Hz). */
  readonly sourceOutputNoisePsdWPerHz: number | null;
  /** Internally generated network noise PSD delivered to the load (W/Hz). */
  readonly internalOutputNoisePsdWPerHz: number | null;
  /** Total noise PSD delivered to the load: k_B·T0·G_T·F_total (W/Hz). */
  readonly totalOutputNoisePsdWPerHz: number | null;
  /** Total input-referred excess noise PSD: k_B·T0·(F_total − 1) (W/Hz). */
  readonly inputReferredExcessNoisePsdWPerHz: number | null;
  /** Overall mismatch-aware noise factor F_total (linear >= 1). */
  readonly totalNoiseFactor: number | null;
  /** Overall mismatch-aware noise figure NF_total = 10 log10(F_total) (dB). */
  readonly totalNoiseFigureDb: number | null;
  /** Source mismatch penalty relative to the cascade's own NFmin: NF_total − NFmin_total (dB). */
  readonly sourceMismatchPenaltyDb: number | null;
  /** Reconstructed equivalent IEEE noise parameters of the complete cascade. */
  readonly equivalentNoiseParameters: EquivalentNoiseParameters | null;
  /** Classical matched-condition Friis reference comparison. */
  readonly friisReference: FriisReferenceResult | null;
  /** Exact per-stage contribution breakdown (length N when valid). */
  readonly stageContributions: readonly StageNoiseContribution[];
  /** Dominant excess-noise contributor stage (by exact input-referred ΔF_k, never raw NF_k). */
  readonly dominantStageId: string | null;
  /** Complete cascade stability evaluation (reuses stabilityAnalysis.ts). */
  readonly cascadeStability: StabilityPointResult | null;
  /** Selected source/load termination stability for the complete cascade. */
  readonly cascadeTerminationStability: TerminationAnalysisResult | null;
  /** True if any stage or the cascade is unstable at the selected terminations. */
  readonly hasStabilityWarning: boolean;
  /** Diagnostics collected at this frequency point. */
  readonly diagnostics: readonly NoiseParameterDiagnostic[];
}

/** Complete frequency-sweep result of the mismatch-aware cascaded RF noise-wave engine. */
export interface CascadedNoiseAnalysisResult {
  readonly ok: boolean;
  readonly referenceImpedanceOhm: number;
  readonly referenceTempK: number;
  readonly sourceGamma: ComplexNumber;
  readonly loadGamma: ComplexNumber;
  readonly stageValidations: readonly CascadedNoiseStageValidation[];
  readonly stageOrder: readonly string[];
  /** Strictly aligned common frequency grid (Hz) — zero silent interpolation. */
  readonly commonFrequenciesHz: readonly number[];
  /** Frequencies present in at least one stage dataset but excluded due to missing alignment. */
  readonly excludedFrequenciesHz: readonly number[];
  readonly points: readonly CascadedNoiseFrequencyPoint[];
  readonly validPointCount: number;
  readonly singularPointCount: number;
  readonly unstablePointCount: number;
  readonly minTotalNfPoint: { readonly frequencyHz: number; readonly nfDb: number } | null;
  readonly maxTotalNfPoint: { readonly frequencyHz: number; readonly nfDb: number } | null;
  readonly maxFriisDiscrepancyDb: { readonly frequencyHz: number; readonly deltaDb: number } | null;
  readonly diagnostics: readonly NoiseParameterDiagnostic[];
  readonly assumptions: readonly string[];
}

/** Serializable report payload for CSV and printable HTML exports. */
export interface CascadedNoiseReportData {
  readonly label: string;
  readonly referenceImpedanceOhm: number;
  readonly referenceTempK: number;
  readonly sourceGamma: ComplexNumber;
  readonly loadGamma: ComplexNumber;
  readonly selectedFrequencyHz: number;
  readonly stages: ReadonlyArray<{
    readonly id: string;
    readonly name: string;
    readonly position: number;
    readonly sParamDatasetName: string;
    readonly sParamSourceKind: TwoPortDataset['sourceKind'];
    readonly noiseDatasetName: string;
    readonly noiseSourceKind: NoiseDatasetSourceKind;
    readonly referenceImpedanceOhm: number;
  }>;
  readonly commonFrequenciesHz: readonly number[];
  readonly excludedFrequenciesHz: readonly number[];
  readonly selectedPoint: CascadedNoiseFrequencyPoint;
  readonly sweepSummary: {
    readonly validPointCount: number;
    readonly totalPointCount: number;
    readonly singularPointCount: number;
    readonly unstablePointCount: number;
    readonly minTotalNfPoint: { readonly frequencyHz: number; readonly nfDb: number } | null;
    readonly maxTotalNfPoint: { readonly frequencyHz: number; readonly nfDb: number } | null;
    readonly maxFriisDiscrepancyDb: { readonly frequencyHz: number; readonly deltaDb: number } | null;
  };
  readonly points: readonly CascadedNoiseFrequencyPoint[];
  readonly diagnostics: readonly NoiseParameterDiagnostic[];
  readonly assumptions: readonly string[];
}
