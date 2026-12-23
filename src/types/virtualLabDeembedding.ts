import type { ComplexNumber } from './virtualLabComplexImpedance';
import type {
  TwoPortAbcdParameters,
  TwoPortDataset,
  TwoPortPointDiagnostics,
  TwoPortSParameters,
} from './virtualLabSParameters';

/**
 * Strongly typed models for RF fixture de-embedding, simplified 2x-Thru
 * fixture characterization, and measurement reference-plane analysis.
 *
 * Scientific & architectural rules:
 * - Raw measured datasets and fixture datasets are treated as immutable inputs.
 * - Equal strictly positive real port reference impedance Z0 > 0 Ω is required
 *   for every participating two-port network (no silent renormalization).
 * - Identical strictly increasing frequency grids are required (no silent
 *   interpolation).
 * - Normalized dimensionless ABCD parameters T_tilde = [[A, B/Z0], [C*Z0, D]]
 *   are used for scale-invariant conditioning estimates and inverse checks.
 * - Analytical/result objects are strictly separated from React UI state.
 */

export type DeembeddingMethod =
  | 'known-fixtures-abcd'
  | 'symmetric-2x-thru-educational';

export type DeembeddingPointStatus =
  | 'valid'
  | 'ill-conditioned'
  | 'singular'
  | 'invalid-input'
  | 'unavailable';

export type DeembeddingDiagnosticSeverity = 'info' | 'warning' | 'error';

export interface DeembeddingDiagnostic {
  readonly severity: DeembeddingDiagnosticSeverity;
  readonly code: string;
  readonly frequencyHz?: number;
  readonly message: string;
}

export interface DeembeddingReferencePlanes {
  readonly measurementInputLabel: string;
  readonly leftFixtureBoundaryLabel: string;
  readonly dutInputPlaneLabel: string;
  readonly dutOutputPlaneLabel: string;
  readonly rightFixtureBoundaryLabel: string;
  readonly measurementOutputLabel: string;
  /** Conceptual explanation clarifying mathematical plane shift vs physical change. */
  readonly physicalNote: string;
}

export interface DeembeddingProvenance {
  readonly method: DeembeddingMethod;
  readonly methodLabel: string;
  readonly measuredDatasetId: string;
  readonly measuredDatasetName: string;
  readonly measuredSourceKind: TwoPortDataset['sourceKind'];
  readonly leftFixtureId: string;
  readonly leftFixtureName: string;
  readonly leftFixtureSourceKind: TwoPortDataset['sourceKind'];
  readonly rightFixtureId: string;
  readonly rightFixtureName: string;
  readonly rightFixtureSourceKind: TwoPortDataset['sourceKind'];
  readonly thru2xDatasetId?: string;
  readonly thru2xDatasetName?: string;
  readonly knownDutReferenceId?: string;
  readonly knownDutReferenceName?: string;
  readonly referenceImpedanceOhm: number;
  readonly pointCount: number;
  readonly startHz: number | null;
  readonly stopHz: number | null;
  readonly frequencyGridSignature: string;
  readonly generatedAtIso: string;
  readonly isEducationalApproximation: boolean;
}

export interface DeembeddingThresholds {
  /** Threshold below which |S21|, |Δ|, or |det(T)| is treated as singular. */
  readonly singularityTolerance: number;
  /** Normalized ABCD spectral condition number warning threshold. */
  readonly illConditionedThreshold: number;
  /** Max allowed relative frequency mismatch between aligned grids. */
  readonly frequencyMatchRelTol: number;
  /** Max allowed Z0 mismatch (Ω). */
  readonly impedanceMatchAbsTolOhm: number;
  /** Tolerance for reciprocal symmetry checks in 2x-Thru characterization. */
  readonly symmetryTolerance: number;
  /** Tolerance for reciprocity checks (|S21 - S12|). */
  readonly reciprocityTolerance: number;
}

export interface DeembeddingConfig {
  readonly method: DeembeddingMethod;
  readonly measuredDataset: TwoPortDataset;
  readonly leftFixture: TwoPortDataset;
  readonly rightFixture: TwoPortDataset;
  /** Optional known DUT reference dataset used strictly for verification/comparison. */
  readonly knownDutReference?: TwoPortDataset | null;
  /** Optional source 2x-Thru dataset for provenance when fixtures come from 2x-Thru extraction. */
  readonly thru2xSourceDataset?: TwoPortDataset | null;
  /** Optional custom human-readable reference-plane labels. */
  readonly referencePlanes?: Partial<DeembeddingReferencePlanes>;
  /** Optional overrides for numerical thresholds. */
  readonly thresholds?: Partial<DeembeddingThresholds>;
}

export interface FixtureContributionMetrics {
  readonly insertionLossDb: number | null;
  readonly s21PhaseDeg: number | null;
  readonly s21PhaseRad: number | null;
  readonly s11Mag: number;
  readonly s22Mag: number;
}

export interface DeembeddingPointMetrics {
  readonly leftFixture: FixtureContributionMetrics;
  readonly rightFixture: FixtureContributionMetrics;
  readonly measuredS21Db: number | null;
  readonly dutS21Db: number | null;
  readonly deltaS21Db: number | null;
  readonly measuredS21PhaseDeg: number | null;
  readonly dutS21PhaseDeg: number | null;
  readonly deltaS21PhaseDeg: number | null;
  readonly measuredS11Db: number | null;
  readonly dutS11Db: number | null;
  readonly deltaS11Db: number | null;
  readonly measuredS12Db: number | null;
  readonly dutS12Db: number | null;
  readonly measuredS22Db: number | null;
  readonly dutS22Db: number | null;
}

export interface DeembeddingPointNumericalDiagnostics {
  readonly leftAbcdValid: boolean;
  readonly rightAbcdValid: boolean;
  readonly measuredAbcdValid: boolean;
  readonly leftInvertible: boolean;
  readonly rightInvertible: boolean;
  readonly leftDetMag: number | null;
  readonly rightDetMag: number | null;
  readonly leftConditionNumber: number | null;
  readonly rightConditionNumber: number | null;
  readonly measuredConditionNumber: number | null;
  readonly maxFixtureConditionNumber: number | null;
  /** Reconstruction residual ||S_measured - S(T_L · T_D · T_R)||_F. */
  readonly recascadeResidualFrobenius: number | null;
  /** Normalized ABCD residual ||T_L·T_D·T_R - T_M||_F / max(1, ||T_M||_F). */
  readonly abcdResidualRel: number | null;
  /** Inverse check max(||T_L·T_L⁻¹ - I||_F, ||T_R·T_R⁻¹ - I||_F). */
  readonly inverseIdentityResidual: number | null;
  readonly outputsFinite: boolean;
}

export interface DeembeddingReferenceComparison {
  readonly s11AbsError: number;
  readonly s12AbsError: number;
  readonly s21AbsError: number;
  readonly s22AbsError: number;
  readonly maxAbsError: number;
  readonly frobeniusError: number;
}

export interface DeembeddingFrequencyPointResult {
  readonly frequencyHz: number;
  readonly status: DeembeddingPointStatus;
  readonly measuredS: TwoPortSParameters;
  readonly leftFixtureS: TwoPortSParameters;
  readonly rightFixtureS: TwoPortSParameters;
  readonly deembeddedS: TwoPortSParameters | null;
  readonly deembeddedAbcd: TwoPortAbcdParameters | null;
  readonly metrics: DeembeddingPointMetrics;
  readonly numerical: DeembeddingPointNumericalDiagnostics;
  readonly physicalDiagnostics: TwoPortPointDiagnostics | null;
  readonly referenceComparison: DeembeddingReferenceComparison | null;
  readonly failureReason: string | null;
  readonly warnings: readonly string[];
}

export interface DeembeddingSummary {
  readonly totalPoints: number;
  readonly validCount: number;
  readonly illConditionedCount: number;
  readonly singularCount: number;
  readonly invalidInputCount: number;
  readonly unavailableCount: number;
  readonly maxFixtureConditionNumber: number | null;
  readonly maxRecascadeResidual: number | null;
  readonly maxReferenceError: number | null;
  readonly passiveCount: number;
  readonly nonPassiveCount: number;
  readonly reciprocalCount: number;
  readonly nonReciprocalCount: number;
  readonly losslessCount: number;
  readonly overallNote: string;
}

export interface DeembeddingResult {
  readonly ok: boolean;
  readonly fatalError: string | null;
  readonly provenance: DeembeddingProvenance;
  readonly referencePlanes: DeembeddingReferencePlanes;
  readonly thresholds: DeembeddingThresholds;
  /** Immutable original measured dataset reference. */
  readonly measuredDataset: TwoPortDataset;
  /** Immutable left fixture dataset reference. */
  readonly leftFixture: TwoPortDataset;
  /** Immutable right fixture dataset reference. */
  readonly rightFixture: TwoPortDataset;
  /**
   * Reconstructed TwoPortDataset containing ONLY valid/ill-conditioned recovered
   * frequency points (never fabricates failed points). Null if zero valid points.
   */
  readonly deembeddedDataset: TwoPortDataset | null;
  /** True when deembeddedDataset omitted one or more failed/unavailable frequencies. */
  readonly hasOmittedPointsInDataset: boolean;
  /** Frequencies (Hz) where recovery failed or was unavailable. */
  readonly failedFrequenciesHz: readonly number[];
  readonly points: readonly DeembeddingFrequencyPointResult[];
  readonly summary: DeembeddingSummary;
  readonly diagnostics: readonly DeembeddingDiagnostic[];
  readonly assumptions: readonly string[];
  readonly limitations: readonly string[];
}

// ── Simplified Symmetric 2x-Thru Characterization Types ──────────────

export type Thru2xPointStatus =
  | 'valid'
  | 'ill-conditioned'
  | 'symmetry-violated'
  | 'reciprocity-violated'
  | 'singular'
  | 'invalid-input';

export interface Thru2xFrequencyPointResult {
  readonly frequencyHz: number;
  readonly status: Thru2xPointStatus;
  readonly measured2xS: TwoPortSParameters;
  readonly extractedFixtureS: TwoPortSParameters | null;
  readonly symmetryDelta: number | null; // |S11 - S22|
  readonly reciprocityDelta: number | null; // |S21 - S12|
  readonly conditionNumber2x: number | null;
  readonly reconstructionResidualFrobenius: number | null;
  readonly phaseBranchFlipped: boolean;
  readonly failureReason: string | null;
  readonly warnings: readonly string[];
}

export interface Thru2xCharacterizationResult {
  readonly ok: boolean;
  readonly fatalError: string | null;
  readonly methodLabel: string;
  readonly isEducationalApproximation: true;
  readonly sourceDatasetId: string;
  readonly sourceDatasetName: string;
  readonly referenceImpedanceOhm: number;
  /** Extracted single half-fixture dataset usable for BOTH left and mirrored right fixture. */
  readonly leftFixtureDataset: TwoPortDataset | null;
  readonly rightFixtureDataset: TwoPortDataset | null;
  readonly points: readonly Thru2xFrequencyPointResult[];
  readonly summary: {
    readonly totalPoints: number;
    readonly validCount: number;
    readonly illConditionedCount: number;
    readonly symmetryViolatedCount: number;
    readonly reciprocityViolatedCount: number;
    readonly singularCount: number;
    readonly maxSymmetryDelta: number | null;
    readonly maxReciprocityDelta: number | null;
    readonly maxReconstructionResidual: number | null;
    readonly overallNote: string;
  };
  readonly assumptions: readonly string[];
  readonly limitations: readonly string[];
  readonly diagnostics: readonly DeembeddingDiagnostic[];
}

export interface DeembeddingReportData {
  readonly title: string;
  readonly generatedAtIso: string;
  readonly result: DeembeddingResult;
  readonly thru2x?: Thru2xCharacterizationResult | null;
}

export interface TwoPortFixturePreset {
  readonly id: string;
  readonly label: string;
  readonly role: 'measured' | 'left-fixture' | 'right-fixture' | 'dut-reference' | 'thru-2x';
  readonly description: string;
  readonly dataset: TwoPortDataset;
}

export interface DeembeddingComplexPair {
  readonly measured: ComplexNumber;
  readonly deembedded: ComplexNumber | null;
}
