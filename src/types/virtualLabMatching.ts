import type { ComplexNumber, FrequencySweepSpacing } from './virtualLabComplexImpedance';
import type { StabilityClassification } from './virtualLabStability';

/**
 * Strongly typed models for automated passive RF impedance-matching network
 * synthesis, frequency-band evaluation, Smith-chart path tracing, bounded
 * optimization, active-device trade-off comparisons, and versioned design export.
 *
 * Conventions (aligned with existing MogedLab RF modules):
 * - Impedances Z = R + jX in ohms (Ω); admittances Y = G + jB in siemens (S).
 * - Reflection coefficient Γ = (Z − Z0) / (Z + Z0) referenced to positive real Z0.
 * - Smith chart coordinates (x, y) = (Re(Γ), Im(Γ)) inside the passive unit disk |Γ| <= 1.
 * - ABCD ordering: T_total = T1 · T2 · … · Tn from source port (Port 1) to load port (Port 2).
 * - Element list ordering in MatchingNetworkCandidate.elements: source port → load port.
 * - Conjugate power-transfer match target looking from source into matching network: Z_in = Z_S*.
 * - Ideal lossless elements have zero hidden parasitics; lossy resistors are explicit.
 */

export type MatchingElementKind =
  | 'series-r'
  | 'series-l'
  | 'series-c'
  | 'shunt-r'
  | 'shunt-l'
  | 'shunt-c'
  | 'tx-line'
  | 'open-stub-shunt'
  | 'short-stub-shunt'
  | 'open-stub-series'
  | 'short-stub-series';

export interface MatchingElement {
  readonly id: string;
  readonly kind: MatchingElementKind;
  readonly label: string;
  /** Resistance in Ω (>= 0) for resistor elements. */
  readonly resistanceOhm?: number;
  /** Inductance in H (> 0) for inductor elements. */
  readonly inductanceH?: number;
  /** Capacitance in F (> 0) for capacitor elements. */
  readonly capacitanceF?: number;
  /** Characteristic impedance Zc in Ω (> 0) for transmission lines and stubs. */
  readonly characteristicImpedanceOhm?: number;
  /** Electrical length θ in degrees (>= 0) at design center frequency for lines and stubs. */
  readonly electricalLengthDeg?: number;
  /** Electrical length in wavelengths (l/λ) at design center frequency. */
  readonly electricalLengthWavelengths?: number;
  /** Relative velocity factor v_f = v_p / c in (0, 1] for physical length calculation. */
  readonly velocityFactor?: number;
  /** Physical length in meters at design center frequency. */
  readonly lengthM?: number;
  /** Explicit placement description (e.g., "Shunt at Load", "Series toward Source"). */
  readonly placement: string;
  /** Whether the element is idealized lossless (true unless explicit resistance > 0). */
  readonly isLossless: boolean;
}

export type MatchingTopologyFamily = 'l' | 'pi' | 't' | 'stub';

export type MatchingTopologyKind =
  | 'l-series-first'
  | 'l-shunt-first'
  | 'pi-lowpass'
  | 'pi-highpass'
  | 't-lowpass'
  | 't-highpass'
  | 'shunt-stub-open'
  | 'shunt-stub-short'
  | 'series-stub-open'
  | 'series-stub-short';

export interface MatchingComponentConstraints {
  readonly minInductanceH?: number;
  readonly maxInductanceH?: number;
  readonly minCapacitanceF?: number;
  readonly maxCapacitanceF?: number;
  readonly minElectricalLengthDeg?: number;
  readonly maxElectricalLengthDeg?: number;
}

export interface MatchingDiagnostic {
  readonly severity: 'error' | 'warning' | 'info';
  readonly code: string;
  readonly message: string;
  readonly detail?: string;
}

export interface MatchingSynthesisRequest {
  readonly sourceImpedance: ComplexNumber;
  readonly loadImpedance: ComplexNumber;
  /** Strictly positive real reference impedance Z0 (Ω) for S-parameters and Smith chart. */
  readonly referenceImpedanceOhm: number;
  /** Design operating/center frequency f0 (Hz, strictly > 0). */
  readonly centerFrequencyHz: number;
  /** Which topology family or specific topology to synthesize. */
  readonly topologyFilter: 'all' | MatchingTopologyFamily | MatchingTopologyKind;
  /** Target loaded quality factor Q for Pi and T networks (optional; auto-selected above Qmin if omitted). */
  readonly targetQ?: number;
  /** Characteristic impedance Zc (Ω) for transmission-line and stub matching sections. */
  readonly lineCharacteristicImpedanceOhm?: number;
  /** Velocity factor v_f in (0, 1] for physical length computation on lines and stubs. */
  readonly velocityFactor?: number;
  /** Optional physical component bounds. */
  readonly constraints?: MatchingComponentConstraints;
}

export interface MatchingSmithPoint {
  readonly x: number; // Re(Γ)
  readonly y: number; // Im(Γ)
  readonly impedance: ComplexNumber;
  readonly label?: string;
}

export interface MatchingTransformStep {
  readonly stepIndex: number;
  readonly elementId: string | null;
  readonly elementKind: MatchingElementKind | 'load-start';
  readonly description: string;
  readonly movementType: 'start' | 'series' | 'shunt' | 'tx-line' | 'stub';
  readonly impedanceAfter: ComplexNumber;
  readonly normalizedImpedanceAfter: ComplexNumber;
  readonly gammaAfter: ComplexNumber;
  readonly smithAfter: { readonly x: number; readonly y: number };
  /** Intermediate trajectory samples traced from previous step to this step on the Smith chart. */
  readonly pathPoints: ReadonlyArray<MatchingSmithPoint>;
}

export interface MatchingNetworkCandidate {
  readonly id: string;
  readonly family: MatchingTopologyFamily;
  readonly topology: MatchingTopologyKind;
  readonly responseKind: 'lowpass' | 'highpass' | 'stub-line';
  readonly label: string;
  readonly summary: string;
  readonly centerFrequencyHz: number;
  readonly referenceImpedanceOhm: number;
  readonly sourceImpedance: ComplexNumber;
  readonly loadImpedance: ComplexNumber;
  /** Target input impedance for conjugate power transfer match: Z_S*. */
  readonly targetInputImpedance: ComplexNumber;
  /** Elements ordered from source port (Port 1) → load port (Port 2). */
  readonly elements: readonly MatchingElement[];
  /** Independently verified input impedance looking from source into network+load. */
  readonly inputImpedance: ComplexNumber;
  /** Independently verified output impedance looking from load into network+source. */
  readonly outputImpedance: ComplexNumber;
  /** Complex reflection coefficient relative to Z_S*: (Z_in − Z_S*) / (Z_in + Z_S). */
  readonly gammaMatch: ComplexNumber;
  readonly gammaMatchMag: number;
  /** Complex reflection coefficient relative to Z0 (S11 of two-port alone). */
  readonly s11Z0: ComplexNumber;
  readonly returnLossDb: number | null;
  readonly vswr: number | null;
  readonly loadedQ: number | null;
  readonly minimumQ: number | null;
  readonly residualOhm: number;
  readonly isLossless: boolean;
  readonly isIdealMatch: boolean;
  readonly meetsConstraints: boolean;
  readonly constraintViolations: readonly string[];
  readonly transformSteps: readonly MatchingTransformStep[];
  readonly referencePlaneNote: string;
  readonly notes: readonly string[];
  readonly diagnostics: readonly MatchingDiagnostic[];
}

export interface MatchingSynthesisResult {
  readonly ok: boolean;
  readonly request: MatchingSynthesisRequest;
  readonly candidates: readonly MatchingNetworkCandidate[];
  readonly infeasibleTopologies: ReadonlyArray<{
    readonly topology: MatchingTopologyKind;
    readonly reason: string;
  }>;
  readonly diagnostics: readonly MatchingDiagnostic[];
  readonly assumptions: readonly string[];
}

export interface MatchingSweepConfig {
  readonly startHz: number;
  readonly stopHz: number;
  readonly points: number;
  readonly spacing: FrequencySweepSpacing;
  readonly centerFrequencyHz: number;
  /** Target minimum return loss (dB) defining the matching passband. */
  readonly targetReturnLossDb: number;
  /** Optional explicit max |Γ| threshold (derived from targetReturnLossDb if omitted). */
  readonly maxGammaMag?: number;
}

export interface MatchingSweepPoint {
  readonly frequencyHz: number;
  readonly sParams: {
    readonly s11: ComplexNumber;
    readonly s21: ComplexNumber;
    readonly s12: ComplexNumber;
    readonly s22: ComplexNumber;
  };
  readonly inputImpedance: ComplexNumber | null;
  readonly outputImpedance: ComplexNumber | null;
  readonly gammaMatch: ComplexNumber | null;
  readonly gammaMatchMag: number | null;
  readonly returnLossDb: number | null;
  readonly insertionLossDb: number | null;
  readonly vswr: number | null;
  readonly transducerGainDb: number | null;
  readonly smithX: number | null;
  readonly smithY: number | null;
  readonly isMatched: boolean;
}

export interface MatchingBandwidthSummary {
  readonly targetReturnLossDb: number;
  readonly maxGammaMag: number;
  readonly centerMatched: boolean;
  /** Passband edge frequencies around centerFrequencyHz (Hz), null if unmatched at center. */
  readonly lowerEdgeHz: number | null;
  readonly upperEdgeHz: number | null;
  readonly bandwidthHz: number | null;
  readonly fractionalBandwidthPct: number | null;
  readonly matchedPointCount: number;
  readonly totalPointCount: number;
  readonly bestReturnLossDb: number | null;
  readonly bestReturnLossHz: number | null;
}

export interface MatchingSweepResult {
  readonly ok: boolean;
  readonly error?: string;
  readonly config: MatchingSweepConfig;
  readonly points: readonly MatchingSweepPoint[];
  readonly bandwidth: MatchingBandwidthSummary;
  readonly warnings: readonly string[];
}

export interface MatchingOptimizationResult {
  readonly ok: boolean;
  readonly error?: string;
  readonly objectiveDescription: string;
  readonly objectiveBefore: number;
  readonly objectiveAfter: number;
  readonly iterations: number;
  readonly improved: boolean;
  readonly optimizedCandidate: MatchingNetworkCandidate;
  readonly optimizedSweep: MatchingSweepResult;
  readonly isGlobalOptimumGuaranteed: false;
  readonly notes: readonly string[];
}

export interface MatchingTradeoffComparison {
  readonly available: boolean;
  readonly frequencyHz: number;
  readonly referenceImpedanceOhm: number;
  readonly reasonUnavailable?: string;
  readonly originalGammaS: ComplexNumber;
  readonly matchedGammaS: ComplexNumber;
  readonly originalTransducerGainDb: number | null;
  readonly matchedTransducerGainDb: number | null;
  readonly originalAvailableGainDb: number | null;
  readonly matchedAvailableGainDb: number | null;
  readonly originalOperatingGainDb: number | null;
  readonly matchedOperatingGainDb: number | null;
  readonly originalNoiseFigureDb: number | null;
  readonly matchedNoiseFigureDb: number | null;
  readonly noiseAvailable: boolean;
  readonly originalStabilityClass: StabilityClassification | null;
  readonly matchedStabilityClass: StabilityClassification | null;
  readonly originalStabilityMargin: number | null;
  readonly matchedStabilityMargin: number | null;
  readonly notes: readonly string[];
}

export interface MatchingDesignExportV1 {
  readonly schema: 'mogedlab-matching-design/v1';
  readonly exportedAtIso: string;
  readonly label: string;
  readonly family: MatchingTopologyFamily;
  readonly topology: MatchingTopologyKind;
  readonly responseKind: 'lowpass' | 'highpass' | 'stub-line';
  readonly centerFrequencyHz: number;
  readonly referenceImpedanceOhm: number;
  readonly sourceImpedance: ComplexNumber;
  readonly loadImpedance: ComplexNumber;
  readonly elements: readonly MatchingElement[];
  readonly notes: readonly string[];
}

export interface MatchingReportData {
  readonly candidate: MatchingNetworkCandidate;
  readonly sweep?: MatchingSweepResult | null;
  readonly optimization?: MatchingOptimizationResult | null;
  readonly tradeoff?: MatchingTradeoffComparison | null;
  readonly componentModelReport?: import('./virtualLabComponentModels').MatchingModelReportSummary | null;
  readonly toleranceReport?: import('./virtualLabTolerance').ToleranceReportSummary | null;
  readonly environmentalReport?: import('./virtualLabEnvironmentalRobustness').EnvironmentalReportSummary | null;
  readonly robustOptimizationReport?: import('./virtualLabRobustOptimization').RobustOptReportSummary | null;
  readonly assumptions: readonly string[];
  readonly limitations: readonly string[];
}
