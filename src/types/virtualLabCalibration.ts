import type { ComplexNumber } from './virtualLabComplexImpedance';
import type { TwoPortDataset, TwoPortSParameters } from './virtualLabSParameters';

/**
 * Strongly typed models for Two-Port SOLT (Short-Open-Load-Thru) VNA
 * calibration and coupled error correction using the classic Keysight / HP
 * 12-term error model (`12-term-classic-solt-v1`).
 *
 * Conventions (internally consistent across solver, correction, reports, and
 * independent verification):
 * - Forward (Port 1 → Port 2): E_DF, E_SF, E_RF, E_LF, E_TF, E_XF
 * - Reverse (Port 2 → Port 1): E_DR, E_SR, E_RR, E_LR, E_TR, E_XR
 * - Equal strictly positive real port reference impedance Z0 > 0 Ω.
 * - Isolation terms E_XF, E_XR are either measured explicitly with matched
 *   loads at both ports ('full-12-term-measured-isolation') OR explicitly
 *   assumed zero ('10-term-isolation-assumed-zero'). Never silently omitted.
 */

export const SOLT_ERROR_MODEL_CONVENTION = '12-term-classic-solt-v1' as const;
export const SOLT_RECORD_SCHEMA_V1 = 'mogedlab-rf-solt-calibration/v1' as const;

export type SoltErrorModelConvention = typeof SOLT_ERROR_MODEL_CONVENTION;

export type SoltIsolationMode =
  | 'measured-isolation'
  | 'assumed-zero-10-term';

export type SoltCalibrationCompleteness =
  | 'full-12-term-measured-isolation'
  | '10-term-isolation-assumed-zero'
  | 'incomplete';

export type SoltStandardKind = 'short' | 'open' | 'load' | 'thru';

export interface SoltOffsetLineModel {
  /** One-way electrical delay τ (seconds, ≥ 0). */
  readonly offsetDelayS: number;
  /** Offset conductor loss at 1 GHz (Ω/s, ≥ 0). 0 = lossless. */
  readonly offsetLossOhmPerS: number;
  /** Offset line nominal characteristic impedance Z0_off (Ω, > 0). */
  readonly offsetZ0Ohm: number;
}

export interface SoltPolynomialModel {
  /** c0 + c1·f + c2·f² + c3·f³ (H for short inductance, F for open capacitance). */
  readonly c0: number;
  readonly c1: number;
  readonly c2: number;
  readonly c3: number;
}

export interface SoltStandardDefinition {
  readonly id: string;
  readonly label: string;
  readonly kind: SoltStandardKind;
  readonly isIdeal: boolean;
  readonly modelVersion: string;
  readonly referencePlaneNote: string;
  /** Explicit frequency validity window (Hz). */
  readonly minFrequencyHz: number;
  readonly maxFrequencyHz: number;
  /** Optional offset line model (applies to short, open, load, or thru). */
  readonly offsetLine?: SoltOffsetLineModel;
  /** Parasitic inductance polynomial L(f) in H for non-ideal short. */
  readonly shortInductance?: SoltPolynomialModel;
  /** Fringing capacitance polynomial C(f) in F for non-ideal open. */
  readonly openCapacitance?: SoltPolynomialModel;
  /** Load termination impedance Z_L (Ω) for non-ideal load; defaults to system Z0. */
  readonly loadImpedanceOhm?: ComplexNumber;
  /** Optional explicit reflection coefficient override for constant one-port standards. */
  readonly explicitGamma?: ComplexNumber;
  /** Optional explicit thru loss in dB at DC/constant (educational non-ideal thru). */
  readonly thruInsertionLossDb?: number;
}

export interface SoltCalibrationKit {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly version: string;
  readonly isEducationalPreset: boolean;
  readonly referenceImpedanceOhm: number;
  readonly minFrequencyHz: number;
  readonly maxFrequencyHz: number;
  readonly port1Standards: readonly SoltStandardDefinition[];
  readonly port2Standards: readonly SoltStandardDefinition[];
  readonly thruStandard: SoltStandardDefinition;
  readonly notes: readonly string[];
}

export interface SoltMeasuredOnePortStandard {
  readonly standardId: string;
  readonly port: 1 | 2;
  /** Frequency-ordered measured complex reflection samples (Γ_M). */
  readonly points: ReadonlyArray<{
    readonly frequencyHz: number;
    readonly gammaMeasured: ComplexNumber;
  }>;
  readonly sourceName: string;
}

export interface SoltMeasuredDatasetInput {
  readonly referenceImpedanceOhm: number;
  readonly port1Measurements: readonly SoltMeasuredOnePortStandard[];
  readonly port2Measurements: readonly SoltMeasuredOnePortStandard[];
  /** Measured Thru two-port S-parameters (S11, S12, S21, S22). */
  readonly thruMeasurement: TwoPortDataset | null;
  /** Optional separate Isolation measurement (both ports terminated in matched loads). */
  readonly isolationMeasurement: TwoPortDataset | null;
  readonly isolationMode: SoltIsolationMode;
  readonly measuredAtIso?: string;
}

export interface SoltErrorTerms {
  /** Forward Directivity */
  readonly edf: ComplexNumber;
  /** Forward Source Match */
  readonly esf: ComplexNumber;
  /** Forward Reflection Tracking */
  readonly erf: ComplexNumber;
  /** Forward Load Match */
  readonly elf: ComplexNumber;
  /** Forward Transmission Tracking */
  readonly etf: ComplexNumber;
  /** Forward Isolation / Leakage */
  readonly exf: ComplexNumber;
  /** Reverse Directivity */
  readonly edr: ComplexNumber;
  /** Reverse Source Match */
  readonly esr: ComplexNumber;
  /** Reverse Reflection Tracking */
  readonly err: ComplexNumber;
  /** Reverse Load Match */
  readonly elr: ComplexNumber;
  /** Reverse Transmission Tracking */
  readonly etr: ComplexNumber;
  /** Reverse Isolation / Leakage */
  readonly exr: ComplexNumber;
}

export type SoltPointStatus =
  | 'valid'
  | 'ill-conditioned'
  | 'incomplete'
  | 'invalid-standard'
  | 'singular'
  | 'out-of-range';

export interface SoltFrequencyResiduals {
  readonly port1Rms: number | null;
  readonly port1Max: number | null;
  readonly port1PerStandard: ReadonlyArray<{
    readonly standardId: string;
    readonly magnitude: number;
  }>;
  readonly port2Rms: number | null;
  readonly port2Max: number | null;
  readonly port2PerStandard: ReadonlyArray<{
    readonly standardId: string;
    readonly magnitude: number;
  }>;
  readonly thruForwardS11Residual: number | null;
  readonly thruForwardS21Residual: number | null;
  readonly thruReverseS22Residual: number | null;
  readonly thruReverseS12Residual: number | null;
  readonly note: string;
}

export interface SoltFrequencyConditioning {
  readonly port1Kappa2: number | null;
  readonly port2Kappa2: number | null;
  readonly port1Rank: number;
  readonly port2Rank: number;
  readonly thruForwardDenomMag: number | null;
  readonly thruReverseDenomMag: number | null;
  readonly maxKappa2: number | null;
  /** First-order sensitivity indicator: amplified relative error bound (≈ κ₂). */
  readonly sensitivityIndicator: number | null;
}

export interface SoltFrequencyPointSolution {
  readonly frequencyHz: number;
  readonly status: SoltPointStatus;
  readonly errorTerms: SoltErrorTerms | null;
  readonly residuals: SoltFrequencyResiduals;
  readonly conditioning: SoltFrequencyConditioning;
  readonly assumedTerms: readonly string[];
  readonly unavailableTerms: readonly string[];
  readonly failureReason: string | null;
  readonly warnings: readonly string[];
}

export interface SoltSolverTolerances {
  readonly singularityTolerance: number;
  readonly illConditionedThreshold: number;
  readonly frequencyMatchRelTol: number;
  readonly impedanceMatchAbsTolOhm: number;
  readonly minStandardSeparation: number;
}

export interface SoltCalibrationProvenance {
  readonly errorModelConvention: SoltErrorModelConvention;
  readonly completeness: SoltCalibrationCompleteness;
  readonly isolationMode: SoltIsolationMode;
  readonly kitId: string;
  readonly kitName: string;
  readonly kitVersion: string;
  readonly calibratedAtIso: string;
  readonly referenceImpedanceOhm: number;
  readonly minValidFrequencyHz: number;
  readonly maxValidFrequencyHz: number;
  readonly port1StandardIds: readonly string[];
  readonly port2StandardIds: readonly string[];
  readonly thruStandardId: string;
  readonly isolationSourceName: string | null;
  readonly standardModelVersions: Readonly<Record<string, string>>;
  readonly tolerances: SoltSolverTolerances;
  readonly assumedTerms: readonly string[];
  readonly unsupportedTerms: readonly string[];
}

export interface SoltCalibrationSolution {
  readonly ok: boolean;
  readonly fatalError: string | null;
  readonly errorModelConvention: SoltErrorModelConvention;
  readonly completeness: SoltCalibrationCompleteness;
  readonly isolationMode: SoltIsolationMode;
  readonly referenceImpedanceOhm: number;
  readonly frequencyGridHz: readonly number[];
  readonly points: readonly SoltFrequencyPointSolution[];
  readonly validCount: number;
  readonly illConditionedCount: number;
  readonly singularCount: number;
  readonly incompleteCount: number;
  readonly outOfRangeCount: number;
  readonly provenance: SoltCalibrationProvenance;
  readonly warnings: readonly string[];
  readonly assumptions: readonly string[];
  readonly limitations: readonly string[];
}

export interface SoltDutCorrectionPoint {
  readonly frequencyHz: number;
  readonly status: SoltPointStatus | 'corrected' | 'singular-correction' | 'missing-calibration';
  readonly rawS: TwoPortSParameters;
  readonly correctedS: TwoPortSParameters | null;
  readonly correctionDeterminantMag: number | null;
  readonly isPassiveCorrected: boolean | null;
  readonly failureReason: string | null;
  readonly warnings: readonly string[];
}

export interface SoltDutCorrectionResult {
  readonly ok: boolean;
  readonly fatalError: string | null;
  readonly rawDataset: TwoPortDataset;
  readonly correctedDataset: TwoPortDataset | null;
  readonly points: readonly SoltDutCorrectionPoint[];
  readonly correctedCount: number;
  readonly failedCount: number;
  readonly provenance: SoltCalibrationProvenance;
  readonly warnings: readonly string[];
  readonly assumptions: readonly string[];
  readonly limitations: readonly string[];
}

export interface SoltUncertaintyPointSummary {
  readonly frequencyHz: number;
  readonly validCount: number;
  readonly invalidCount: number;
  readonly dutS11MagStdDev: number | null;
  readonly dutS21MagStdDev: number | null;
  readonly dutS12MagStdDev: number | null;
  readonly dutS22MagStdDev: number | null;
  readonly invalidReasons: ReadonlyArray<{ readonly reason: string; readonly count: number }>;
}

export interface SoltUncertaintyResult {
  readonly ok: boolean;
  readonly fatalError: string | null;
  readonly seed: number;
  readonly sampleCount: number;
  readonly points: readonly SoltUncertaintyPointSummary[];
  readonly warnings: readonly string[];
  readonly note: string;
}

export interface SoltCalibrationRecordV1 {
  readonly schema: typeof SOLT_RECORD_SCHEMA_V1;
  readonly recordId: string;
  readonly createdAtIso: string;
  readonly provenance: SoltCalibrationProvenance;
  readonly kit: SoltCalibrationKit;
  readonly frequencyGridHz: readonly number[];
  readonly summary: {
    readonly ok: boolean;
    readonly validCount: number;
    readonly illConditionedCount: number;
    readonly singularCount: number;
    readonly outOfRangeCount: number;
    readonly maxPort1Residual: number | null;
    readonly maxPort2Residual: number | null;
    readonly maxKappa2: number | null;
  };
  readonly notes: readonly string[];
}

export interface SoltReportData {
  readonly title: string;
  readonly generatedAtIso: string;
  readonly kit: SoltCalibrationKit;
  readonly solution: SoltCalibrationSolution;
  readonly correction?: SoltDutCorrectionResult | null;
  readonly uncertainty?: SoltUncertaintyResult | null;
  readonly record: SoltCalibrationRecordV1;
}
