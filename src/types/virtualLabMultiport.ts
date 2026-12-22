import type { ComplexNumber } from './virtualLabComplexImpedance';
import type {
  TouchstoneDataFormat,
  TouchstoneDiagnostic,
  TouchstoneFrequencyUnit,
  TouchstoneImportMetadata,
} from './virtualLabSParameters';

/**
 * Generalized N-port RF scattering-parameter models supporting 2-, 3-, and 4-port
 * networks (and arbitrary N >= 2 algebraically where applicable).
 *
 * Conventions:
 * - Complex values reuse MogedLab's internal Cartesian ComplexNumber ({ re, im }).
 * - Matrix entries are 0-indexed internally: matrix[row][col] corresponds to
 *   S_{row+1, col+1} = b_{row+1} / a_{col+1} |_(a_k = 0 for k != col+1).
 * - Port reference impedances are tracked explicitly per port (strictly positive
 *   real Z0_k > 0 Ω). Operations requiring equal Z0 check explicitly.
 * - Frequency-domain dataset records are strictly separate from UI state and
 *   from network interconnection configurations.
 */

export type SupportedMultiportCount = 2 | 3 | 4;

/** Row-major N×N complex scattering matrix (matrix[i][j] = S_{i+1, j+1}). */
export type ComplexMatrix = ReadonlyArray<ReadonlyArray<ComplexNumber>>;

export type MultiportCheckStatus = 'pass' | 'fail' | 'unavailable';

export interface MultiportScalarMetric {
  readonly magnitude: number;
  readonly magnitudeDb: number | null;
  readonly phaseRad: number;
  readonly phaseDeg: number;
}

export interface MultiportPropertyResult {
  readonly status: MultiportCheckStatus;
  /** Numeric residual or extremal quantity (e.g. σ_max(S), ||S−S^T||_F, ||I−S†S||_F). */
  readonly value: number | null;
  readonly tolerance: number;
  readonly reason: string;
}

export interface MultiportPointDiagnostics {
  /** Largest singular value σ_max(S) (sqrt of max eigenvalue of S†S). Null if unavailable. */
  readonly maxSingularValue: number | null;
  /** Minimum eigenvalue λ_min(I − S†S). Non-negative (>= −tol) iff passive for equal Z0. */
  readonly minPassivityEigenvalue: number | null;
  /** Matrix-based passivity check using σ_max(S) <= 1 + tol (equal real Z0 > 0). */
  readonly passivity: MultiportPropertyResult;
  /** Reciprocity check using ||S − S^T||_F <= tol (equal real Z0 > 0). */
  readonly reciprocity: MultiportPropertyResult;
  /** Losslessness check using ||I − S†S||_F <= tol (equal real Z0 > 0). */
  readonly losslessness: MultiportPropertyResult;
  readonly warnings: readonly string[];
}

export interface MultiportFrequencyPoint {
  readonly frequencyHz: number;
  /** N×N complex scattering matrix: sMatrix[outputPortIdx][inputPortIdx]. */
  readonly sMatrix: ComplexMatrix;
  /** Precomputed scalar magnitude/phase metrics for each entry [row][col]. */
  readonly entryMetrics: ReadonlyArray<ReadonlyArray<MultiportScalarMetric>>;
  readonly diagnostics: MultiportPointDiagnostics;
}

export interface MultiportDatasetDiagnostics {
  readonly isValid: boolean;
  readonly hasFiniteValues: boolean;
  readonly isStrictlyIncreasingFrequency: boolean;
  readonly hasDuplicateFrequencies: boolean;
  readonly hasEqualReferenceImpedances: boolean;
  readonly allPassive: MultiportCheckStatus;
  readonly allReciprocal: MultiportCheckStatus;
  readonly allLossless: MultiportCheckStatus;
  readonly errors: readonly string[];
  readonly warnings: readonly string[];
}

export interface MultiportPortDefinition {
  /** 1-based port number in external network ordering. */
  readonly portNumber: number;
  readonly label: string;
  /** Strictly positive real reference impedance Z0 (Ω) for this port. */
  readonly referenceImpedanceOhm: number;
}

export type MultiportSourceKind =
  | 'ideal-model'
  | 'custom-table'
  | 'imported-touchstone'
  | 'adapted-two-port'
  | 'interconnected';

/**
 * Pure frequency-domain N-port network dataset.
 * Strictly separated from UI state and interconnection configurations.
 */
export interface MultiportNetworkDataset {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly portCount: number;
  readonly ports: readonly MultiportPortDefinition[];
  /** Explicit per-port positive real reference impedances in port order (Ω). */
  readonly referenceImpedancesOhm: readonly number[];
  readonly sourceKind: MultiportSourceKind;
  readonly equationsNote: string;
  readonly importedMetadata?: TouchstoneImportMetadata & {
    readonly referenceImpedancesOhm?: readonly number[];
    readonly matrixOrderNote?: string;
  };
  readonly points: readonly MultiportFrequencyPoint[];
  readonly diagnostics: MultiportDatasetDiagnostics;
}

// ── Multiport Excitation & Terminated Response ───────────────────────

export interface MultiportTerminatedReflectionResult {
  readonly ok: boolean;
  readonly error?: string;
  readonly portNumber: number;
  readonly gammaIn: ComplexNumber | null;
  readonly returnLossDb: number | null;
  readonly vswr: number | null;
  readonly conditionEstimate: number | null;
  readonly warnings: readonly string[];
}

export interface MultiportExcitationResult {
  readonly ok: boolean;
  readonly error?: string;
  readonly incidentWaves: readonly ComplexNumber[];
  readonly reflectedWaves: readonly ComplexNumber[];
  readonly incidentPowerW: readonly number[];
  readonly reflectedPowerW: readonly number[];
  readonly totalIncidentPowerW: number | null;
  readonly totalReflectedPowerW: number | null;
  readonly dissipatedPowerW: number | null;
  readonly warnings: readonly string[];
}

// ── Multiport Network Interconnection Configuration & Results ────────

export interface InterconnectionPortRef {
  readonly networkId: string;
  /** 1-based port index on the referenced network. */
  readonly portNumber: number;
}

/** Connects two distinct internal ports directly (ideal zero-length junction). */
export interface InternalPortConnection {
  readonly id: string;
  readonly from: InterconnectionPortRef;
  readonly to: InterconnectionPortRef;
}

/** Optional explicit termination on an otherwise unconnected port. */
export interface PortTerminationSpec {
  readonly port: InterconnectionPortRef;
  /** Reflection coefficient Γ_L at that port's reference impedance Z0. */
  readonly gammaLoad: ComplexNumber;
  readonly label?: string;
}

/** Explicit mapping defining the order and labels of external ports. */
export interface ExternalPortMapping {
  /** 1-based port number in the resulting equivalent network. */
  readonly externalPortNumber: number;
  readonly label: string;
  readonly source: InterconnectionPortRef;
}

/**
 * Pure interconnection configuration (distinct from both input network datasets
 * and the computed equivalent MultiportNetworkDataset).
 */
export interface MultiportInterconnectionConfig {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  /** Internal port-to-port pairs connected directly (zero-length wave connection). */
  readonly internalConnections: readonly InternalPortConnection[];
  /** Optional explicit passive/arbitrary terminations Γ_L on unconnected ports. */
  readonly terminations?: readonly PortTerminationSpec[];
  /** Explicit external port list and ordering. */
  readonly externalPorts: readonly ExternalPortMapping[];
  /** Optional tolerance for reference-impedance equality matching (Ω). */
  readonly impedanceMatchRelTol?: number;
  /** Optional singularity threshold for (Γ_conn − S_II) pivot magnitude. */
  readonly singularityTolerance?: number;
  /** Optional warning threshold for estimated condition number. */
  readonly illConditionWarningThreshold?: number;
}

export interface InterconnectionDiagnostic {
  readonly severity: 'error' | 'warning' | 'info';
  readonly code: string;
  readonly frequencyHz?: number;
  readonly message: string;
}

export interface MultiportInterconnectionResult {
  readonly ok: boolean;
  readonly config: MultiportInterconnectionConfig;
  readonly equivalentNetwork: MultiportNetworkDataset | null;
  readonly externalPortMap: readonly ExternalPortMapping[];
  readonly internalConnectionCount: number;
  readonly terminatedPortCount: number;
  readonly singularFrequenciesHz: readonly number[];
  readonly illConditionedFrequenciesHz: readonly number[];
  readonly maxConditionEstimate: number | null;
  readonly diagnostics: readonly InterconnectionDiagnostic[];
  readonly assumptions: readonly string[];
}

// ── Multiport Touchstone v1 / v2 Types ───────────────────────────────

export interface MultiportTouchstoneParseResult {
  readonly ok: boolean;
  readonly version: '1.0' | '2.0' | null;
  readonly filename: string;
  readonly portCount: number | null;
  readonly frequencyUnit: TouchstoneFrequencyUnit | null;
  readonly parameter: string | null;
  readonly format: TouchstoneDataFormat | null;
  readonly referenceImpedancesOhm: readonly number[];
  readonly matrixFormat: 'Full' | 'Lower' | 'Upper' | null;
  readonly declaredFrequencyCount: number | null;
  readonly informationLines: readonly string[];
  readonly comments: readonly string[];
  readonly matrixOrderNote: string;
  readonly dataset: MultiportNetworkDataset | null;
  readonly diagnostics: readonly TouchstoneDiagnostic[];
}

export interface MultiportTouchstoneExportResult {
  readonly ok: boolean;
  readonly error?: string;
  readonly filename: string;
  readonly content: string;
  readonly warnings: readonly string[];
}

export interface MultiportReportData {
  readonly title: string;
  readonly generatedAtIso: string;
  readonly dataset: MultiportNetworkDataset;
  readonly selectedFrequencyIndex: number;
  readonly interconnection?: MultiportInterconnectionResult | null;
  readonly assumptions: readonly string[];
  readonly warnings: readonly string[];
}
