import type { ComplexNumber } from './virtualLabComplexImpedance';
import type { TwoPortDataset } from './virtualLabSParameters';
import type { StabilityClassification } from './virtualLabStability';

/**
 * Strongly typed linear RF amplifier power-gain, constant-gain contour,
 * and simultaneous conjugate matching (SCM) models.
 *
 * Conventions:
 * - Equal strictly positive real reference impedance Z0 > 0 Ω at both ports.
 * - Power-wave reflection coefficients Γ_S, Γ_L referenced to Z0.
 * - Operating power gain G_P = P_L / P_in (independent of Γ_S).
 * - Available power gain G_A = P_avn / P_avs (independent of Γ_L).
 * - Transducer power gain G_T = P_L / P_avs.
 * - Linear-to-dB conversion: G_dB = 10 log10(G) for strictly positive finite G.
 * - Noise circles (F_min, Γ_opt, R_n) are intentionally out of scope.
 */

export type GainValidityStatus =
  | 'valid'
  | 'unstable-region'
  | 'singular'
  | 'zero-transmission'
  | 'invalid-data';

export interface GainScalarResult {
  readonly linear: number | null;
  readonly db: number | null;
  readonly status: GainValidityStatus;
  readonly note?: string;
}

export interface GainDiagnostic {
  readonly severity: 'info' | 'warning' | 'error';
  readonly code: string;
  readonly message: string;
}

export interface GainEvaluationPoint {
  readonly frequencyHz: number;
  readonly referenceImpedanceOhm: number;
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
  readonly operatingGain: GainScalarResult; // G_P
  readonly availableGain: GainScalarResult; // G_A
  readonly transducerGain: GainScalarResult; // G_T
  readonly mag: GainScalarResult; // Maximum Available Gain (only valid when unconditionally stable)
  readonly msg: GainScalarResult; // Maximum Stable Gain (|S21/S12|, classical conditional reference)
  readonly stabilityClassification: StabilityClassification;
  readonly diagnostics: readonly GainDiagnostic[];
}

export type GainCircleKind = 'operating' | 'available' | 'transducer-load' | 'transducer-source';
export type GainCircleStatus =
  | 'valid'
  | 'not-achievable'
  | 'degenerate-line'
  | 'point-match'
  | 'singular'
  | 'invalid-data';

export interface GainCircle {
  readonly kind: GainCircleKind;
  readonly plane: 'source' | 'load';
  readonly targetGainDb: number;
  readonly targetGainLinear: number;
  readonly normalizedGain: number | null; // g_p = G_P/|S21|^2 or g_a = G_A/|S21|^2
  readonly status: GainCircleStatus;
  readonly center: ComplexNumber | null;
  readonly radius: number | null;
  /** True when the circle overlaps or sits inside the passive unit disk |Γ| <= 1. */
  readonly intersectsPassiveDisk: boolean | null;
  /** Sampled contour points when rendering or validating numerically. */
  readonly note: string;
}

export interface ScmSolution {
  readonly id: string;
  readonly label: string;
  readonly method: 'analytical-quadratic' | 'analytical-symmetric' | 'unilateral-exact';
  readonly gammaS: ComplexNumber;
  readonly gammaL: ComplexNumber;
  readonly gammaSMag: number;
  readonly gammaLMag: number;
  readonly gammaSPhaseDeg: number;
  readonly gammaLPhaseDeg: number;
  readonly isGammaSPassive: boolean;
  readonly isGammaLPassive: boolean;
  readonly isFeasible: boolean; // both passive AND both ports stable (|Γ_in| < 1, |Γ_out| < 1)
  readonly gammaIn: ComplexNumber | null;
  readonly gammaOut: ComplexNumber | null;
  /** Coupled equation residuals: |Γ_S - Γ_in*| and |Γ_L - Γ_out*|. */
  readonly sourceResidual: number | null;
  readonly loadResidual: number | null;
  readonly operatingGain: GainScalarResult;
  readonly availableGain: GainScalarResult;
  readonly transducerGain: GainScalarResult;
  readonly stabilityClassification: StabilityClassification;
  readonly stabilityMargin: number | null;
  readonly notes: readonly string[];
}

export type ScmStatus =
  | 'feasible-solution'
  | 'no-passive-solution'
  | 'conditionally-unstable'
  | 'singular'
  | 'invalid-data';

export interface ScmAnalysisResult {
  readonly frequencyHz: number;
  readonly status: ScmStatus;
  readonly solutions: readonly ScmSolution[];
  readonly recommendedSolutionId: string | null;
  readonly summary: string;
  readonly diagnostics: readonly GainDiagnostic[];
}

export interface GainFrequencyPoint {
  readonly frequencyHz: number;
  readonly evaluation: GainEvaluationPoint;
  readonly scm: ScmAnalysisResult;
}

export interface TwoPortGainDataset {
  readonly datasetId: string;
  readonly datasetName: string;
  readonly sourceKind: TwoPortDataset['sourceKind'];
  readonly referenceImpedanceOhm: number;
  readonly gammaS: ComplexNumber;
  readonly gammaL: ComplexNumber;
  readonly points: readonly GainFrequencyPoint[];
  readonly summary: {
    readonly totalPoints: number;
    readonly magValidCount: number;
    readonly msgValidCount: number;
    readonly scmFeasibleCount: number;
    readonly peakTransducerGainDb: { readonly frequencyHz: number; readonly value: number } | null;
    readonly peakMagDb: { readonly frequencyHz: number; readonly value: number } | null;
    readonly overallNote: string;
  };
  readonly assumptions: readonly string[];
}

export interface GainReportData {
  readonly datasetName: string;
  readonly sourceKind: TwoPortDataset['sourceKind'];
  readonly referenceImpedanceOhm: number;
  readonly startHz: number;
  readonly stopHz: number;
  readonly pointCount: number;
  readonly selectedFrequencyHz: number;
  readonly selectedEvaluation: GainEvaluationPoint;
  readonly selectedScm: ScmAnalysisResult;
  readonly activeGainCircles: readonly GainCircle[];
  readonly summary: TwoPortGainDataset['summary'];
  readonly assumptions: readonly string[];
}
