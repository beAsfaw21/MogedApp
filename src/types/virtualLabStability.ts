import type { ComplexNumber } from './virtualLabComplexImpedance';
import type { TwoPortDataset } from './virtualLabSParameters';

/**
 * Strongly typed linear two-port RF stability analysis models.
 *
 * Conventions (Pozar / Gonzalez):
 * - Equal strictly positive real reference impedance Z0 > 0 Ω at both ports.
 * - Determinant: Δ = S11·S22 − S12·S21
 * - Rollet K: K = (1 − |S11|² − |S22|² + |Δ|²) / (2|S12·S21|)
 * - Edwards–Sinsky:
 *     μ  = (1 − |S11|²) / (|S22 − Δ·S11*| + |S12·S21|)   (load plane)
 *     μ' = (1 − |S22|²) / (|S11 − Δ·S22*| + |S12·S21|)   (source plane)
 * - Stability circles (exact outer complex conjugate):
 *     C_L = conj(S22 − Δ·S11*) / (|S22|² − |Δ|²),  r_L = |S12·S21| / ||S22|² − |Δ|²|
 *     C_S = conj(S11 − Δ·S22*) / (|S11|² − |Δ|²),  r_S = |S12·S21| / ||S11|² − |Δ|²|
 * - Small-signal linear analysis only; does NOT model nonlinear, bias, thermal,
 *   or odd-mode/parametric amplifier oscillations.
 */

export type StabilityClassification =
  | 'unconditionally-stable'
  | 'potentially-conditionally-stable'
  | 'potentially-unstable'
  | 'insufficient-data'
  | 'numerically-singular';

export type StabilityRegionOrientation =
  | 'inside'
  | 'outside'
  | 'ambiguous'
  | 'unavailable';

export type StabilityCircleStatus =
  | 'valid'
  | 'degenerate-line'
  | 'zero-radius'
  | 'invalid-data'
  | 'numerically-singular';

export interface StabilityConfig {
  /** Tolerance for treating denominators as numerically singular (default 1e-12). */
  readonly singularityTolerance?: number;
  /** Tolerance around unit magnitude / unity factor boundaries (default 1e-9). */
  readonly boundaryTolerance?: number;
  /** Optional source reflection coefficient Γ_S for termination evaluation. */
  readonly sourceGamma?: ComplexNumber;
  /** Optional load reflection coefficient Γ_L for termination evaluation. */
  readonly loadGamma?: ComplexNumber;
}

export interface StabilityCircle {
  readonly plane: 'source' | 'load';
  readonly status: StabilityCircleStatus;
  /** Center C_S or C_L in the Γ_S or Γ_L complex plane (null if singular/invalid). */
  readonly center: ComplexNumber | null;
  /** Radius r_S or r_L (null if singular/invalid). */
  readonly radius: number | null;
  /** Denominator |Sii|² − |Δ|² used in the circle equation. */
  readonly denominator: number | null;
  /** Whether the interior or exterior of the circle is stable (determined by test point Γ=0). */
  readonly stableRegion: StabilityRegionOrientation;
  /** Diagnostic test point used to orient the stable side. */
  readonly testPoint: {
    readonly gamma: ComplexNumber;
    readonly resultingReflectionMag: number | null;
    readonly isTestPointStable: boolean | null;
    readonly isInsideCircle: boolean | null;
  };
  /** True if the circle intersects or lies inside the passive unit disk |Γ| <= 1. */
  readonly intersectsPassiveDisk: boolean | null;
  /** Explanation of circle validity, orientation, or degeneracy. */
  readonly note: string;
}

export interface StabilityDiagnostic {
  readonly severity: 'info' | 'warning' | 'error';
  readonly code: string;
  readonly message: string;
}

export interface TerminationAnalysisResult {
  readonly frequencyHz: number;
  readonly gammaS: ComplexNumber;
  readonly gammaL: ComplexNumber;
  readonly gammaSMag: number;
  readonly gammaLMag: number;
  readonly gammaSPhaseDeg: number;
  readonly gammaLPhaseDeg: number;
  readonly isGammaSPassive: boolean;
  readonly isGammaLPassive: boolean;
  readonly gammaIn: ComplexNumber | null;
  readonly gammaOut: ComplexNumber | null;
  readonly gammaInMag: number | null;
  readonly gammaOutMag: number | null;
  readonly inputDenominatorSingular: boolean;
  readonly outputDenominatorSingular: boolean;
  /** True if |Γ_in| < 1 − tol (input port stable under Γ_L). */
  readonly isInputStable: boolean | null;
  /** True if |Γ_out| < 1 − tol (output port stable under Γ_S). */
  readonly isOutputStable: boolean | null;
  /** Signed distance margin from |Γ|=1 boundary: min(1 − |Γ_in|, 1 − |Γ_out|). Positive = stable. */
  readonly stabilityMargin: number | null;
  /** Overall classification considering BOTH unconditional criteria and selected terminations. */
  readonly classification: StabilityClassification;
  readonly summary: string;
  readonly diagnostics: readonly StabilityDiagnostic[];
}

export interface StabilityPointResult {
  readonly frequencyHz: number;
  /** Complex determinant Δ = S11·S22 − S12·S21. */
  readonly delta: ComplexNumber | null;
  readonly deltaMag: number | null;
  /** Rollet stability factor K (null if |S12·S21| ≈ 0 or invalid). */
  readonly k: number | null;
  /** Edwards–Sinsky load stability factor μ (null if singular/invalid). */
  readonly mu: number | null;
  /** Edwards–Sinsky source stability factor μ' (null if singular/invalid). */
  readonly muPrime: number | null;
  /** Whether K > 1 AND |Δ| < 1 are strictly satisfied. */
  readonly satisfiesKDelta: boolean | null;
  /** Whether μ > 1 AND μ' > 1 are strictly satisfied. */
  readonly satisfiesMuCriteria: boolean | null;
  /** Network-level classification independent of specific termination choice. */
  readonly classification: StabilityClassification;
  /** Margin to unconditional stability boundary (min(K−1, 1−|Δ|, μ−1, μ'−1) over available factors). */
  readonly unconditionalMargin: number | null;
  readonly sourceCircle: StabilityCircle;
  readonly loadCircle: StabilityCircle;
  readonly terminationAnalysis: TerminationAnalysisResult | null;
  readonly diagnostics: readonly StabilityDiagnostic[];
}

export interface StabilityFrequencySummary {
  readonly totalPoints: number;
  readonly unconditionallyStableCount: number;
  readonly conditionallyStableCount: number;
  readonly potentiallyUnstableCount: number;
  readonly insufficientDataCount: number;
  readonly singularCount: number;
  readonly unconditionallyStableFrequenciesHz: readonly number[];
  readonly notUnconditionallyStableFrequenciesHz: readonly number[];
  readonly invalidOrSingularFrequenciesHz: readonly number[];
  /** Point with lowest K across valid points (null if none). */
  readonly worstKPoint: { readonly frequencyHz: number; readonly value: number } | null;
  /** Point with highest |Δ| across valid points (null if none). */
  readonly worstDeltaMagPoint: { readonly frequencyHz: number; readonly value: number } | null;
  /** Point with lowest μ across valid points (null if none). */
  readonly worstMuPoint: { readonly frequencyHz: number; readonly value: number } | null;
  /** Point with lowest μ' across valid points (null if none). */
  readonly worstMuPrimePoint: { readonly frequencyHz: number; readonly value: number } | null;
  readonly overallClassification: StabilityClassification;
  readonly overallSummary: string;
}

export interface TwoPortStabilityDataset {
  readonly datasetId: string;
  readonly datasetName: string;
  readonly sourceKind: TwoPortDataset['sourceKind'];
  readonly referenceImpedanceOhm: number;
  readonly points: readonly StabilityPointResult[];
  readonly summary: StabilityFrequencySummary;
  readonly assumptions: readonly string[];
}

export interface StabilityReportData {
  readonly datasetName: string;
  readonly sourceKind: TwoPortDataset['sourceKind'];
  readonly referenceImpedanceOhm: number;
  readonly startHz: number;
  readonly stopHz: number;
  readonly pointCount: number;
  readonly selectedFrequencyHz: number;
  readonly selectedPoint: StabilityPointResult;
  readonly summary: StabilityFrequencySummary;
  readonly sourceGamma: ComplexNumber | null;
  readonly loadGamma: ComplexNumber | null;
  readonly assumptions: readonly string[];
}
