import type { ComplexNumber } from './virtualLabComplexImpedance';
import type { GainScalarResult } from './virtualLabGain';
import type { TwoPortSParameters } from './virtualLabSParameters';
import type { StabilityClassification } from './virtualLabStability';

/**
 * Strongly typed frequency-dependent RF two-port noise parameters (IEEE / Pozar / Gonzalez)
 * and constant-noise-figure circle analysis models.
 *
 * Units & naming discipline:
 * - Linear noise factor: `fMin`, `noiseFactor` (dimensionless ratio >= 1).
 * - Noise figure in dB: `nfMinDb`, `noiseFigureDb`, `targetNfDb` (dB >= 0).
 * - Equivalent noise resistance: `rnOhm` (ohms Ω >= 0).
 * - Normalized noise resistance: `rnNormalized` = Rn / Z0 (dimensionless >= 0).
 * - Reference impedance: `referenceImpedanceOhm` (strictly positive real Z0 > 0 Ω).
 * - Optimum source reflection coefficient: `gammaOpt` (complex, referenced to Z0).
 * - NEVER store a dB value in a linear noise factor field.
 */

export type NoiseDatasetSourceKind = 'manual' | 'imported-csv' | 'imported-touchstone-v2';

export type NoiseValidationSeverity = 'error' | 'warning' | 'info';

export interface NoiseParameterDiagnostic {
  readonly severity: NoiseValidationSeverity;
  readonly code: string;
  readonly line?: number;
  readonly field?: string;
  readonly message: string;
  readonly suggestion?: string;
}

/** Single frequency record of two-port RF noise parameters. */
export interface NoiseParameterRecord {
  /** Positive finite frequency in Hz. */
  readonly frequencyHz: number;
  /** Minimum linear noise factor Fmin (>= 1, dimensionless). */
  readonly fMin: number;
  /** Minimum noise figure NFmin = 10 log10(Fmin) (dB >= 0). */
  readonly nfMinDb: number;
  /** Complex optimum source reflection coefficient Γopt referenced to Z0. */
  readonly gammaOpt: ComplexNumber;
  /** Magnitude |Γopt| (>= 0). */
  readonly gammaOptMag: number;
  /** Phase ∠Γopt in degrees. */
  readonly gammaOptPhaseDeg: number;
  /** Equivalent noise resistance Rn in ohms (>= 0). */
  readonly rnOhm: number;
  /** Normalized noise resistance rn = Rn / Z0 (>= 0, dimensionless). */
  readonly rnNormalized: number;
  /** Strictly positive real reference impedance Z0 in ohms. */
  readonly referenceImpedanceOhm: number;
}

/** Raw user-entered / imported noise parameter input before validation. */
export interface NoiseParameterRawInput {
  readonly frequencyHz: number;
  readonly fMinMode: 'db' | 'linear';
  readonly fMinValue: number;
  readonly gammaOptMode: 'cartesian' | 'polar';
  readonly gammaOptA: number; // re or magnitude
  readonly gammaOptB: number; // im or phaseDeg
  readonly rnOhm: number;
  readonly referenceImpedanceOhm: number;
}

/** Provenance metadata for imported noise parameter CSV datasets. */
export interface NoiseCsvImportMetadata {
  readonly filename: string;
  readonly importedAtIso: string;
  readonly pointCount: number;
  readonly startHz: number;
  readonly stopHz: number;
  readonly referenceImpedanceOhm: number;
  readonly fileSizeBytes?: number;
  readonly validationWarnings: readonly string[];
  /** Optional Touchstone provenance metadata when imported from a v2 .s2p/.ts file. */
  readonly sourceVersion?: '2.0';
  readonly sourceFrequencyUnit?: 'Hz' | 'kHz' | 'MHz' | 'GHz';
  readonly sourceNetworkFormat?: 'RI' | 'MA' | 'DB';
  /**
   * Unit of the fifth [Noise Data] field in the source file:
   * - 'normalized': IEEE Touchstone v2.0 dimensionless Rn/Z0 (converted internally to rnOhm = (Rn/Z0) * Z0).
   * - 'ohm': legacy unnormalized source metadata (never silently reinterpreted).
   */
  readonly noiseResistanceUnit?: 'normalized' | 'ohm';
}

/** Validated frequency-dependent RF noise parameter dataset. */
export interface NoiseParameterDataset {
  readonly id: string;
  readonly name: string;
  readonly sourceKind: NoiseDatasetSourceKind;
  readonly referenceImpedanceOhm: number;
  readonly records: readonly NoiseParameterRecord[];
  readonly importedMetadata?: NoiseCsvImportMetadata;
  readonly isValid: boolean;
  readonly diagnostics: readonly NoiseParameterDiagnostic[];
}

export type NoiseEvaluationStatus =
  | 'valid'
  | 'active-source'
  | 'singular'
  | 'invalid-data';

/** Result of evaluating F and NF at a specific source reflection coefficient ΓS. */
export interface NoiseFigureEvaluation {
  readonly status: NoiseEvaluationStatus;
  readonly frequencyHz: number;
  readonly referenceImpedanceOhm: number;
  readonly gammaS: ComplexNumber;
  readonly gammaSMag: number;
  readonly gammaSPhaseDeg: number;
  readonly isGammaSPassive: boolean;
  readonly fMin: number | null;
  readonly nfMinDb: number | null;
  readonly rnOhm: number | null;
  readonly rnNormalized: number | null;
  readonly gammaOpt: ComplexNumber | null;
  /** Calculated linear noise factor F (>= 1). Null when undefined/active/singular. */
  readonly noiseFactor: number | null;
  /** Calculated noise figure NF = 10 log10(F) (dB). Null when undefined/active/singular. */
  readonly noiseFigureDb: number | null;
  /** Excess noise factor above minimum: F − Fmin. */
  readonly excessNoiseFactor: number | null;
  /** Excess noise figure above minimum: NF − NFmin (dB). */
  readonly excessNoiseDb: number | null;
  /** Complex mismatch vector distance |ΓS − Γopt|. */
  readonly distanceFromOpt: number | null;
  /** Magnitude of gradient |∂F / ∂ΓS| (linear noise factor per unit |ΔΓS|). */
  readonly sensitivityFPerUnitGamma: number | null;
  /** Magnitude of gradient |∂NF / ∂ΓS| (dB per unit |ΔΓS|). */
  readonly sensitivityDbPerUnitGamma: number | null;
  /** True when ΓS equals Γopt within numerical tolerance. */
  readonly isAtOptimum: boolean;
  readonly note: string;
  readonly diagnostics: readonly NoiseParameterDiagnostic[];
}

export type NoiseCircleStatus =
  | 'valid'
  | 'optimum-point'
  | 'below-fmin'
  | 'zero-rn'
  | 'invalid-domain'
  | 'singular'
  | 'invalid-data';

/** Constant-noise-figure circle in the ΓS complex plane. */
export interface ConstantNoiseCircle {
  readonly status: NoiseCircleStatus;
  readonly targetNfDb: number;
  readonly targetNoiseFactor: number;
  readonly fMin: number;
  readonly nfMinDb: number;
  /** Normalized noise-circle parameter N = (F - Fmin)|1 + Γopt|^2 / (4·Rn/Z0). */
  readonly noiseParamN: number | null;
  /** Circle center CF = Γopt / (1 + N). */
  readonly center: ComplexNumber | null;
  /** Circle radius rF = sqrt(N(N + 1 - |Γopt|^2)) / (1 + N). */
  readonly radius: number | null;
  /** True when circle intersects or sits inside passive unit disk |ΓS| <= 1. */
  readonly intersectsPassiveDisk: boolean | null;
  /** True when entire circle lies inside passive unit disk |ΓS| <= 1. */
  readonly liesEntirelyInPassiveDisk: boolean | null;
  /** True when part of circle extends outside passive unit disk |ΓS| > 1. */
  readonly extendsOutsidePassiveDisk: boolean | null;
  readonly note: string;
}

/** Evaluated noise analysis at a single frequency record. */
export interface NoiseFrequencyAnalysisPoint {
  readonly frequencyHz: number;
  readonly record: NoiseParameterRecord;
  readonly evaluation: NoiseFigureEvaluation;
  readonly circles: readonly ConstantNoiseCircle[];
}

/** Comparison point for noise-optimal vs. gain-optimal vs. user-selected source matching. */
export interface SourceMatchingOperatingPoint {
  readonly id: 'noise-opt' | 'gain-opt' | 'selected';
  readonly label: string;
  readonly available: boolean;
  readonly unavailableReason?: string;
  readonly gammaS: ComplexNumber | null;
  readonly gammaSMag: number | null;
  readonly gammaSPhaseDeg: number | null;
  readonly isGammaSPassive: boolean | null;
  readonly gammaL: ComplexNumber | null;
  readonly noiseFactor: number | null;
  readonly noiseFigureDb: number | null;
  readonly excessNoiseDb: number | null;
  readonly availableGain: GainScalarResult | null;
  readonly operatingGain: GainScalarResult | null;
  readonly transducerGain: GainScalarResult | null;
  readonly networkStability: StabilityClassification;
  readonly terminationStability: StabilityClassification | null;
  readonly isTerminationStable: boolean | null;
  readonly stabilityMargin: number | null;
  readonly warnings: readonly string[];
}

export interface NoiseGainComparison {
  readonly frequencyHz: number;
  readonly hasAlignedSParameters: boolean;
  readonly alignmentNote: string;
  readonly noiseOptimal: SourceMatchingOperatingPoint;
  readonly gainOptimal: SourceMatchingOperatingPoint;
  readonly selected: SourceMatchingOperatingPoint;
  /** Distance |Γopt − ΓMS| showing divergence between noise and gain optima. */
  readonly optToScmDistance: number | null;
  /** Difference NF(ΓMS) − NFmin (dB): noise penalty of choosing max gain. */
  readonly noisePenaltyAtScmDb: number | null;
  /** Difference G_A(ΓMS) − G_A(Γopt) (dB): gain penalty of choosing min noise. */
  readonly gainPenaltyAtNoiseOptDb: number | null;
  readonly summary: string;
}

/** Complete frequency-dependent noise analysis summary. */
export interface NoiseAnalysisSummary {
  readonly datasetName: string;
  readonly sourceKind: NoiseDatasetSourceKind;
  readonly referenceImpedanceOhm: number;
  readonly startHz: number;
  readonly stopHz: number;
  readonly pointCount: number;
  readonly minNfPoint: { readonly frequencyHz: number; readonly nfMinDb: number } | null;
  readonly maxNfAtSelectedGammaPoint: { readonly frequencyHz: number; readonly noiseFigureDb: number } | null;
  readonly minNfAtSelectedGammaPoint: { readonly frequencyHz: number; readonly noiseFigureDb: number } | null;
  readonly isSinglePointOnly: boolean;
  readonly note: string;
}

/** Serializable report payload embedded in TwoPortReportData or standalone noise reports. */
export interface NoiseParameterReportData {
  readonly datasetName: string;
  readonly sourceKind: NoiseDatasetSourceKind;
  readonly referenceImpedanceOhm: number;
  readonly importedMetadata?: NoiseCsvImportMetadata;
  readonly startHz: number;
  readonly stopHz: number;
  readonly pointCount: number;
  readonly selectedFrequencyHz: number;
  readonly selectedRecord: NoiseParameterRecord;
  readonly selectedEvaluation: NoiseFigureEvaluation;
  readonly targetNfValuesDb: readonly number[];
  readonly activeCircles: readonly ConstantNoiseCircle[];
  readonly comparison: NoiseGainComparison | null;
  readonly networkStabilityClassification: StabilityClassification | null;
  readonly matchedSParamsAtSelectedFreq: TwoPortSParameters | null;
  readonly records: readonly NoiseParameterRecord[];
  readonly diagnostics: readonly NoiseParameterDiagnostic[];
  readonly summary: NoiseAnalysisSummary;
  readonly assumptions: readonly string[];
}

export interface NoiseCsvParseResult {
  readonly ok: boolean;
  readonly filename: string;
  readonly dataset: NoiseParameterDataset | null;
  readonly diagnostics: readonly NoiseParameterDiagnostic[];
}
