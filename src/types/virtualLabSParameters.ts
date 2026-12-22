import type {
  ComplexNumber,
  FrequencySweepConfig,
} from './virtualLabComplexImpedance';
import type { StabilityReportData } from './virtualLabStability';
import type { GainReportData } from './virtualLabGain';
import type { NoiseParameterReportData } from './virtualLabNoiseParameters';
import type { CascadedNoiseReportData } from './virtualLabCascadedNoise';

/**
 * Strongly typed two-port S-parameter, ABCD-matrix, and cascaded RF network models.
 *
 * Scientific boundary & conventions:
 * - Equal strictly positive real reference impedance Z0 > 0 Ω at both ports.
 * - Standard ABCD cascade convention:
 *     [ V1 ]   [ A  B ] [ V2 ]
 *     [ I1 ] = [ C  D ] [ I2 ]
 *   where I1 enters Port 1 and I2 leaves Port 2.
 *   Units: A, D dimensionless; B in Ω; C in S (1/Ω).
 * - Steady-state sinusoidal frequency-domain analytical model only.
 * - Does NOT alter the time-domain numerical waveform solver or Friis noise figure.
 * - Does NOT claim full two-port Rollett stability (K–Δ / μ) analysis unless
 *   explicitly computed and validated.
 */

export interface TwoPortSParameters {
  /** Input reflection coefficient S11 = b1 / a1 |_(a2=0). */
  readonly s11: ComplexNumber;
  /** Reverse transmission coefficient S12 = b1 / a2 |_(a1=0). */
  readonly s12: ComplexNumber;
  /** Forward transmission coefficient S21 = b2 / a1 |_(a2=0). */
  readonly s21: ComplexNumber;
  /** Output reflection coefficient S22 = b2 / a2 |_(a1=0). */
  readonly s22: ComplexNumber;
}

export interface TwoPortAbcdParameters {
  /** Voltage ratio parameter A = V1/V2 |_(I2=0), dimensionless. */
  readonly a: ComplexNumber;
  /** Transfer impedance B = V1/I2 |_(V2=0), in ohms (Ω). */
  readonly b: ComplexNumber;
  /** Transfer admittance C = I1/V2 |_(I2=0), in siemens (S). */
  readonly c: ComplexNumber;
  /** Current ratio parameter D = I1/I2 |_(V2=0), dimensionless. */
  readonly d: ComplexNumber;
}

export interface SParameterScalarMetrics {
  readonly magnitude: number;
  readonly magnitudeDb: number | null;
  readonly phaseRad: number;
  readonly phaseDeg: number;
}

export interface TwoPortDerivedMetrics {
  readonly s11: SParameterScalarMetrics;
  readonly s12: SParameterScalarMetrics;
  readonly s21: SParameterScalarMetrics;
  readonly s22: SParameterScalarMetrics;
  /** Input return loss RL_in = −20 log10(|S11|) dB. `Infinity` if matched; `null` if |S11| > 1. */
  readonly returnLossInDb: number | null;
  /** Output return loss RL_out = −20 log10(|S22|) dB. `Infinity` if matched; `null` if |S22| > 1. */
  readonly returnLossOutDb: number | null;
  /** Forward transmission gain G21 = 20 log10(|S21|) dB (`null` if |S21| = 0). */
  readonly forwardGainDb: number | null;
  /** Reverse transmission gain G12 = 20 log10(|S12|) dB (`null` if |S12| = 0). */
  readonly reverseGainDb: number | null;
  /**
   * Forward insertion loss IL = −20 log10(|S21|) dB (positive for attenuation,
   * negative for insertion gain, `Infinity` if |S21| = 0).
   */
  readonly insertionLossDb: number | null;
}

export type TwoPortConversionResult<T> =
  | {
      readonly ok: true;
      readonly value: T;
      readonly singular: false;
      readonly warnings: string[];
    }
  | {
      readonly ok: false;
      readonly error: string;
      readonly singular: boolean;
      readonly warnings: string[];
    };

export interface TwoPortPointDiagnostics {
  /** True when |S21 − S12| <= reciprocity tolerance. */
  readonly isReciprocal: boolean;
  readonly reciprocityDelta: number;
  /**
   * True when I − S†S is positive semidefinite (minimum eigenvalue >= −tolerance).
   * Exact matrix passivity criterion for equal real positive port impedances.
   */
  readonly isPassive: boolean;
  /** Minimum eigenvalue of the Hermitian matrix (I − S†S). */
  readonly minPassivityEigenvalue: number;
  /** True when ||I − S†S||_F <= losslessness tolerance (implies passive + zero dissipation). */
  readonly isLossless: boolean;
  readonly losslessnessResidual: number;
  /**
   * Stability is explicitly kept separate from passivity.
   * Never inferred solely from passivity or |S11| <= 1.
   */
  readonly stabilityStatus: 'not-evaluated';
}

export interface TwoPortFrequencyPoint {
  readonly frequencyHz: number;
  readonly sParams: TwoPortSParameters;
  readonly abcd: TwoPortAbcdParameters | null;
  readonly abcdError?: string;
  readonly abcdSingular: boolean;
  readonly metrics: TwoPortDerivedMetrics;
  /** Unwrapped forward transmission phase (rad) for continuous plotting & group delay. */
  readonly unwrappedS21PhaseRad: number | null;
  /** Unwrapped reverse transmission phase (rad). */
  readonly unwrappedS12PhaseRad: number | null;
  /** Forward group delay τ_g21 = −dφ_21 / dω (seconds); null when undefined/unreliable. */
  readonly groupDelay21Sec: number | null;
  /** Reverse group delay τ_g12 = −dφ_12 / dω (seconds); null when undefined/unreliable. */
  readonly groupDelay12Sec: number | null;
  readonly diagnostics: TwoPortPointDiagnostics;
  readonly warnings: string[];
}

export interface TwoPortDatasetDiagnostics {
  readonly isValid: boolean;
  readonly hasFiniteValues: boolean;
  readonly isStrictlyIncreasingFrequency: boolean;
  readonly hasDuplicateFrequencies: boolean;
  readonly conversionSingularityCount: number;
  readonly allReciprocal: boolean;
  readonly allPassive: boolean;
  readonly allLossless: boolean;
  readonly groupDelayValidCount: number;
  readonly groupDelayPhaseJumpWarnings: number;
  /** Always explicitly distinct from passivity. */
  readonly stabilityNote: string;
  readonly propertyDistinctions: ReadonlyArray<{
    readonly property: 'Reciprocity' | 'Passivity' | 'Losslessness' | 'Stability';
    readonly definition: string;
  }>;
  readonly errors: string[];
  readonly warnings: string[];
}

export type TouchstoneFrequencyUnit = 'Hz' | 'kHz' | 'MHz' | 'GHz';
export type TouchstoneDataFormat = 'RI' | 'MA' | 'DB';

export interface TouchstoneDiagnostic {
  readonly severity: 'error' | 'warning';
  readonly line?: number;
  readonly field?: string;
  readonly message: string;
  readonly suggestion?: string;
}

export interface TouchstoneImportMetadata {
  readonly filename: string;
  readonly displayName: string;
  readonly importedAtIso: string;
  readonly originalFormat: TouchstoneDataFormat;
  readonly originalFrequencyUnit: TouchstoneFrequencyUnit;
  readonly referenceImpedanceOhm: number;
  readonly pointCount: number;
  readonly startHz: number;
  readonly stopHz: number;
  readonly fileSizeBytes?: number;
  readonly validationWarnings: readonly string[];
  /** Optional Touchstone version ('1.0' or '2.0'). Defaults to '1.0' for legacy payloads. */
  readonly version?: '1.0' | '2.0';
  readonly portCount?: number;
  readonly matrixFormat?: 'Full' | 'Lower' | 'Upper';
  readonly twoPortDataOrder?: '12_21' | '21_12';
  readonly hasNoiseData?: boolean;
  readonly noisePointCount?: number;
  readonly noiseStartHz?: number;
  readonly noiseStopHz?: number;
  readonly informationLines?: readonly string[];
  /**
   * Unit of the fifth [Noise Data] field in the source file:
   * - 'normalized': IEEE Touchstone v2.0 dimensionless Rn/Z0 (converted internally via Rn = (Rn/Z0) * Z0).
   * - 'ohm': legacy unnormalized source metadata (never silently reinterpreted).
   */
  readonly noiseResistanceUnit?: 'normalized' | 'ohm';
}

export interface TwoPortDataset {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  /** Strictly positive real reference impedance Z0 (Ω) shared by Port 1 and Port 2. */
  readonly referenceImpedanceOhm: number;
  /** Whether this dataset represents an idealized model, manual table, or imported Touchstone file. */
  readonly sourceKind: 'ideal-model' | 'custom-table' | 'imported-touchstone';
  /** Explicit model equation and assumption notes. */
  readonly equationsNote: string;
  /** Optional Touchstone provenance metadata when imported from a .s2p file. */
  readonly importedMetadata?: TouchstoneImportMetadata;
  readonly points: readonly TwoPortFrequencyPoint[];
  readonly diagnostics: TwoPortDatasetDiagnostics;
}

export type TwoPortModelKind =
  | 'matched-through'
  | 'ideal-attenuator'
  | 'series-resistor'
  | 'shunt-capacitor'
  | 'series-inductor'
  | 'transmission-line'
  | 'constant-s'
  | 'custom-dataset'
  | 'imported-touchstone';

export interface TwoPortStageConfig {
  readonly id: string;
  readonly name: string;
  readonly modelKind: TwoPortModelKind;
  readonly referenceImpedanceOhm: number;
  /** For 'ideal-attenuator': attenuation A >= 0 dB (matched two-port). */
  readonly attenuationDb?: number;
  /** For 'series-resistor': resistance R >= 0 Ω. */
  readonly resistanceOhm?: number;
  /** For 'shunt-capacitor': capacitance C > 0 F. */
  readonly capacitanceF?: number;
  /** For 'series-inductor': inductance L > 0 H. */
  readonly inductanceH?: number;
  /** For 'transmission-line': characteristic impedance Zc > 0 Ω. */
  readonly lineImpedanceOhm?: number;
  /** For 'transmission-line': physical length l >= 0 m. */
  readonly lineLengthM?: number;
  /** For 'transmission-line': velocity factor v_f in (0, 1]. */
  readonly velocityFactor?: number;
  /** For 'constant-s': user-specified complex S-parameters across the sweep. */
  readonly constantS?: TwoPortSParameters;
  /** For 'custom-dataset' or 'imported-touchstone': discrete frequency points. */
  readonly customPoints?: ReadonlyArray<{
    readonly frequencyHz: number;
    readonly sParams: TwoPortSParameters;
  }>;
  /** Optional Touchstone provenance metadata when imported from a .s2p file. */
  readonly importedMetadata?: TouchstoneImportMetadata;
}

export interface TwoPortCascadeResult {
  readonly ok: boolean;
  readonly error?: string;
  readonly stageOrder: readonly string[];
  readonly stages: readonly TwoPortDataset[];
  readonly combined: TwoPortDataset | null;
  /** Frequency points (Hz) where ABCD conversion or cascading hit a singularity. */
  readonly singularFrequenciesHz: readonly number[];
  /** Sum of individual stage insertion losses (dB) at each frequency for educational mismatch comparison. */
  readonly naiveScalarLossSumDb: ReadonlyArray<number | null>;
  /** Difference: combined IL − sum(stage IL) in dB, showing mismatch interaction effect. */
  readonly mismatchInteractionDb: ReadonlyArray<number | null>;
  readonly warnings: string[];
  readonly assumptions: string[];
}

export interface TwoPortPreset {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly equationsNote: string;
  readonly referenceImpedanceOhm: number;
  readonly sweep: FrequencySweepConfig;
  readonly stages: readonly TwoPortStageConfig[];
  readonly defaultMode: 'single' | 'cascade';
}

export interface TwoPortReportData {
  readonly label: string;
  readonly mode: 'single' | 'cascade';
  readonly referenceImpedanceOhm: number;
  readonly sweepConfig: FrequencySweepConfig;
  readonly selectedIndex: number;
  readonly activeDataset: TwoPortDataset;
  readonly cascadeStages: readonly TwoPortDataset[];
  readonly naiveScalarLossSumDb?: ReadonlyArray<number | null>;
  readonly mismatchInteractionDb?: ReadonlyArray<number | null>;
  readonly warnings: readonly string[];
  readonly assumptions: readonly string[];
  /** Optional stability analysis summary & selected-frequency details. */
  readonly stability?: StabilityReportData | null;
  /** Optional gain, gain-circle, and simultaneous conjugate matching details. */
  readonly gain?: GainReportData | null;
  /** Optional RF two-port noise parameters, noise circles, and gain/noise comparison. */
  readonly noiseParameters?: NoiseParameterReportData | null;
  /** Optional mismatch-aware cascaded RF noise-wave analysis report. */
  readonly cascadedNoise?: CascadedNoiseReportData | null;
  /** Optional automated impedance-matching synthesis report. */
  readonly matchingSynthesis?: import('./virtualLabMatching').MatchingReportData | null;
}
