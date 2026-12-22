import type { ComplexNumber } from '../../types/virtualLabComplexImpedance';
import type {
  TwoPortDataset,
  TwoPortSParameters,
} from '../../types/virtualLabSParameters';
import type {
  StabilityCircle,
  StabilityClassification,
  StabilityConfig,
  StabilityDiagnostic,
  StabilityFrequencySummary,
  StabilityPointResult,
  StabilityRegionOrientation,
  StabilityReportData,
  TerminationAnalysisResult,
  TwoPortStabilityDataset,
} from '../../types/virtualLabStability';
import {
  complex,
  complexAdd,
  complexConj,
  complexDiv,
  complexMag,
  complexMul,
  complexPhaseDeg,
  complexSub,
  formatFrequencyHz,
  isComplexFinite,
} from './complexImpedance';

export const DEFAULT_SINGULARITY_TOL = 1e-12;
export const DEFAULT_BOUNDARY_TOL = 1e-9;

export const STABILITY_ASSUMPTIONS: readonly string[] = [
  'Assumes a valid linear, time-invariant two-port S-parameter representation at each frequency and equal strictly positive real reference impedance Z0 > 0 Ω.',
  'Determinant Δ = S11·S22 − S12·S21; Rollet K = (1 − |S11|² − |S22|² + |Δ|²) / (2|S12·S21|).',
  'Unconditional stability requires BOTH K > 1 and |Δ| < 1 (or equivalently μ > 1 and μ′ > 1 for non-degenerate two-ports). K > 1 alone is never sufficient.',
  'Stability circles use exact Pozar/Gonzalez conjugate centers: C_L = conj(S22 − Δ·S11*) / (|S22|² − |Δ|²) and C_S = conj(S11 − Δ·S22*) / (|S11|² − |Δ|²).',
  'Stable-side orientation is determined explicitly from test termination Γ = 0 (evaluating |Γ_in(0)| = |S11| and |Γ_out(0)| = |S22|), never assumed to be inside the circle.',
  'Passivity (I − S†S ⪰ 0) is strictly distinct from stability. Passive networks are guaranteed stable for passive terminations, while active networks can be unconditionally or conditionally stable.',
  'Does NOT cover nonlinear, large-signal, bias-network, thermal, or odd-mode/parametric amplifier oscillations.',
];

export const STABILITY_EDUCATIONAL_NOTES: ReadonlyArray<{
  readonly term: string;
  readonly formula: string;
  readonly explanation: string;
}> = [
  {
    term: 'Rollet Factor (K) & |Δ|',
    formula: 'K > 1 and |Δ| < 1',
    explanation:
      'Classical necessary and sufficient condition for unconditional stability in linear two-ports (when |S12·S21| ≠ 0). Checking K > 1 without |Δ| < 1 can misclassify an unstable network as unconditionally stable.',
  },
  {
    term: 'Edwards–Sinsky Factors (μ, μ′)',
    formula: 'μ > 1 and μ′ > 1',
    explanation:
      'Single-parameter stability measures representing the minimum distance from the origin of the Γ_L (or Γ_S) plane to the unstable region boundary. Larger μ indicates a greater margin against passive termination mismatch.',
  },
  {
    term: 'Stability Circles (Γ_S, Γ_L)',
    formula: '|Γ_in(Γ_L)| = 1, |Γ_out(Γ_S)| = 1',
    explanation:
      'Boundaries in the source and load reflection-coefficient planes separating terminations that yield |Γ_out| < 1 (or |Γ_in| < 1) from those that produce negative port resistance (|Γ| ≥ 1). Portions outside |Γ| ≤ 1 correspond to active terminations.',
  },
  {
    term: 'Conditional vs. Unstable Termination',
    formula: 'Γ_S, Γ_L with |Γ| ≤ 1',
    explanation:
      'A conditionally stable network is NOT always unstable: it oscillates only if the chosen source or load termination lies in the unstable region. Keeping Γ_S and Γ_L safely inside the stable passive region maintains linear stability at that frequency.',
  },
];

function isSParamsValid(s: TwoPortSParameters | null | undefined): s is TwoPortSParameters {
  return Boolean(
    s &&
      isComplexFinite(s.s11) &&
      isComplexFinite(s.s12) &&
      isComplexFinite(s.s21) &&
      isComplexFinite(s.s22)
  );
}

export function getStabilityClassificationLabel(cls: StabilityClassification): string {
  switch (cls) {
    case 'unconditionally-stable':
      return 'Unconditionally Stable';
    case 'potentially-conditionally-stable':
      return 'Potentially Conditionally Stable';
    case 'potentially-unstable':
      return 'Potentially Unstable';
    case 'insufficient-data':
      return 'Insufficient Data';
    case 'numerically-singular':
      return 'Numerically Singular';
  }
}

// ── Determinant, K, μ, μ′ ────────────────────────────────────────────

/** Computes complex determinant Δ = S11·S22 − S12·S21. */
export function computeDeterminant(s: TwoPortSParameters): ComplexNumber {
  return complexSub(complexMul(s.s11, s.s22), complexMul(s.s12, s.s21));
}

// ── Stability Circle Evaluation ──────────────────────────────────────

function evaluateStabilityCircle(
  plane: 'source' | 'load',
  s: TwoPortSParameters,
  delta: ComplexNumber,
  s12s21Mag: number,
  singularityTol: number,
  boundaryTol: number
): StabilityCircle {
  // Load plane: Γ_L where |Γ_in(Γ_L)| = 1; test Γ_L = 0 -> Γ_in(0) = S11
  // Source plane: Γ_S where |Γ_out(Γ_S)| = 1; test Γ_S = 0 -> Γ_out(0) = S22
  const sSelf = plane === 'load' ? s.s22 : s.s11;
  const sOther = plane === 'load' ? s.s11 : s.s22;
  const testMag = complexMag(sOther); // |Γ_in(0)| = |S11| for load; |Γ_out(0)| = |S22| for source

  const sSelfMagSq = sSelf.re * sSelf.re + sSelf.im * sSelf.im;
  const deltaMagSq = delta.re * delta.re + delta.im * delta.im;
  const denom = sSelfMagSq - deltaMagSq;

  const isTestStable =
    testMag < 1 - boundaryTol ? true : testMag > 1 + boundaryTol ? false : null;

  // Handle degenerate straight-line / half-plane case (|Sii|² − |Δ|² ≈ 0)
  if (!Number.isFinite(denom) || Math.abs(denom) <= singularityTol) {
    return {
      plane,
      status: 'degenerate-line',
      center: null,
      radius: null,
      denominator: Number.isFinite(denom) ? denom : null,
      stableRegion: 'unavailable',
      testPoint: {
        gamma: complex(0, 0),
        resultingReflectionMag: testMag,
        isTestPointStable: isTestStable,
        isInsideCircle: null,
      },
      intersectsPassiveDisk: null,
      note:
        plane === 'load'
          ? `Denominator |S22|² − |Δ|² ≈ 0; the load stability boundary degenerates into a straight line (infinite-radius circle) in the Γ_L plane.`
          : `Denominator |S11|² − |Δ|² ≈ 0; the source stability boundary degenerates into a straight line (infinite-radius circle) in the Γ_S plane.`,
    };
  }

  // Exact Pozar/Gonzalez outer conjugate: C = conj(S_self − Δ·conj(S_other)) / (|S_self|² − |Δ|²)
  const w = complexSub(sSelf, complexMul(delta, complexConj(sOther)));
  const wConj = complexConj(w);
  const center = complex(wConj.re / denom, wConj.im / denom);
  const radius = s12s21Mag / Math.abs(denom);

  if (!isComplexFinite(center) || !Number.isFinite(radius)) {
    return {
      plane,
      status: 'numerically-singular',
      center: null,
      radius: null,
      denominator: denom,
      stableRegion: 'unavailable',
      testPoint: {
        gamma: complex(0, 0),
        resultingReflectionMag: testMag,
        isTestPointStable: isTestStable,
        isInsideCircle: null,
      },
      intersectsPassiveDisk: null,
      note: `Unable to compute finite ${plane} stability circle due to numerical overflow or singularity.`,
    };
  }

  const centerMag = complexMag(center);

  // Zero-radius unilateral degenerate circle (|S12·S21| ≈ 0)
  if (radius <= singularityTol) {
    return {
      plane,
      status: 'zero-radius',
      center,
      radius: 0,
      denominator: denom,
      stableRegion: isTestStable === true ? 'outside' : isTestStable === false ? 'inside' : 'ambiguous',
      testPoint: {
        gamma: complex(0, 0),
        resultingReflectionMag: testMag,
        isTestPointStable: isTestStable,
        isInsideCircle: false,
      },
      intersectsPassiveDisk: centerMag <= 1 + boundaryTol,
      note:
        plane === 'load'
          ? `Unilateral case (|S12·S21| ≈ 0): load stability circle collapses to radius 0. Input stability depends only on |S11| = ${testMag.toFixed(4)} (${isTestStable === true ? 'stable' : isTestStable === false ? 'unstable' : 'boundary'}).`
          : `Unilateral case (|S12·S21| ≈ 0): source stability circle collapses to radius 0. Output stability depends only on |S22| = ${testMag.toFixed(4)} (${isTestStable === true ? 'stable' : isTestStable === false ? 'unstable' : 'boundary'}).`,
    };
  }

  // Test point Γ = 0 orientation check (never assume inside is stable)
  const distDiff = centerMag - radius; // < 0 => origin inside circle; > 0 => origin outside circle
  const isInsideCircle =
    distDiff < -boundaryTol ? true : distDiff > boundaryTol ? false : null;

  let stableRegion: StabilityRegionOrientation = 'ambiguous';
  let orientationNote = '';
  if (isTestStable !== null && isInsideCircle !== null) {
    if (isInsideCircle) {
      stableRegion = isTestStable ? 'inside' : 'outside';
    } else {
      stableRegion = isTestStable ? 'outside' : 'inside';
    }
    orientationNote =
      `Test point Γ_${plane === 'load' ? 'L' : 'S'} = 0 gives |Γ_${plane === 'load' ? 'in' : 'out'}| = ${testMag.toFixed(4)} (${isTestStable ? 'stable' : 'unstable'}) ` +
      `and lies ${isInsideCircle ? 'inside' : 'outside'} the circle ⇒ ${stableRegion.toUpperCase()} is stable.`;
  } else {
    orientationNote =
      isTestStable === null
        ? `Test point Γ_${plane === 'load' ? 'L' : 'S'} = 0 sits directly on the |Γ_${plane === 'load' ? 'in' : 'out'}| = 1 boundary; stable-side orientation is numerically ambiguous.`
        : `Test point Γ_${plane === 'load' ? 'L' : 'S'} = 0 lies on the stability circle boundary (|C| ≈ r); stable-side orientation is numerically ambiguous.`;
  }

  // Circle intersects or lies inside passive unit disk |Γ| <= 1 iff |C| - r <= 1
  // (also handle unit disk strictly inside circle: r - |C| <= 1 => wait: circle boundary hits unit disk iff ||C| - r| <= 1 && |C| + r >= 1)
  const intersectsPassiveDisk = centerMag - radius <= 1 + boundaryTol;

  return {
    plane,
    status: 'valid',
    center,
    radius,
    denominator: denom,
    stableRegion,
    testPoint: {
      gamma: complex(0, 0),
      resultingReflectionMag: testMag,
      isTestPointStable: isTestStable,
      isInsideCircle,
    },
    intersectsPassiveDisk,
    note: orientationNote,
  };
}

// ── Termination Analysis (Γ_S, Γ_L → Γ_in, Γ_out) ────────────────────

export function evaluateTerminationStability(params: {
  frequencyHz: number;
  sParams: TwoPortSParameters;
  gammaS: ComplexNumber;
  gammaL: ComplexNumber;
  networkClassification: StabilityClassification;
  singularityTolerance?: number;
  boundaryTolerance?: number;
}): TerminationAnalysisResult {
  const {
    frequencyHz,
    sParams,
    gammaS,
    gammaL,
    networkClassification,
    singularityTolerance = DEFAULT_SINGULARITY_TOL,
    boundaryTolerance = DEFAULT_BOUNDARY_TOL,
  } = params;

  const diagnostics: StabilityDiagnostic[] = [];
  const gammaSMag = complexMag(gammaS);
  const gammaLMag = complexMag(gammaL);
  const isGammaSPassive = gammaSMag <= 1 + boundaryTolerance;
  const isGammaLPassive = gammaLMag <= 1 + boundaryTolerance;

  if (!isGammaSPassive) {
    diagnostics.push({
      severity: 'warning',
      code: 'ACTIVE_GAMMA_S',
      message: `Source termination |Γ_S| = ${gammaSMag.toFixed(4)} > 1 represents an active (negative-resistance) termination outside the passive Smith chart unit disk.`,
    });
  }
  if (!isGammaLPassive) {
    diagnostics.push({
      severity: 'warning',
      code: 'ACTIVE_GAMMA_L',
      message: `Load termination |Γ_L| = ${gammaLMag.toFixed(4)} > 1 represents an active (negative-resistance) termination outside the passive Smith chart unit disk.`,
    });
  }

  const s12s21 = complexMul(sParams.s12, sParams.s21);

  // Γ_in = S11 + (S12·S21·Γ_L) / (1 − S22·Γ_L)
  const inDenom = complexSub(complex(1, 0), complexMul(sParams.s22, gammaL));
  const inputDenominatorSingular = complexMag(inDenom) <= singularityTolerance;
  const gammaIn = inputDenominatorSingular
    ? null
    : complexAdd(
        sParams.s11,
        complexDiv(complexMul(s12s21, gammaL), inDenom) ?? complex(NaN, NaN)
      );
  const validGammaIn = gammaIn && isComplexFinite(gammaIn) ? gammaIn : null;
  const gammaInMag = validGammaIn ? complexMag(validGammaIn) : null;

  // Γ_out = S22 + (S12·S21·Γ_S) / (1 − S11·Γ_S)
  const outDenom = complexSub(complex(1, 0), complexMul(sParams.s11, gammaS));
  const outputDenominatorSingular = complexMag(outDenom) <= singularityTolerance;
  const gammaOut = outputDenominatorSingular
    ? null
    : complexAdd(
        sParams.s22,
        complexDiv(complexMul(s12s21, gammaS), outDenom) ?? complex(NaN, NaN)
      );
  const validGammaOut = gammaOut && isComplexFinite(gammaOut) ? gammaOut : null;
  const gammaOutMag = validGammaOut ? complexMag(validGammaOut) : null;

  if (inputDenominatorSingular) {
    diagnostics.push({
      severity: 'error',
      code: 'SINGULAR_INPUT_DENOM',
      message: 'Singular denominator (1 − S22·Γ_L ≈ 0): Γ_in diverges toward infinity at this load termination.',
    });
  }
  if (outputDenominatorSingular) {
    diagnostics.push({
      severity: 'error',
      code: 'SINGULAR_OUTPUT_DENOM',
      message: 'Singular denominator (1 − S11·Γ_S ≈ 0): Γ_out diverges toward infinity at this source termination.',
    });
  }

  const isInputStable =
    gammaInMag === null
      ? null
      : gammaInMag < 1 - boundaryTolerance;
  const isOutputStable =
    gammaOutMag === null
      ? null
      : gammaOutMag < 1 - boundaryTolerance;

  const stabilityMargin =
    gammaInMag !== null && gammaOutMag !== null
      ? Math.min(1 - gammaInMag, 1 - gammaOutMag)
      : null;

  let classification: StabilityClassification = networkClassification;
  let summary = '';

  if (inputDenominatorSingular || outputDenominatorSingular) {
    classification = 'potentially-unstable';
    summary = 'Selected termination hits a pole (1 − Sii·Γ ≈ 0), producing a diverging reflection coefficient.';
  } else if (isInputStable === false || isOutputStable === false) {
    classification = 'potentially-unstable';
    summary = `Selected termination violates port stability (${isInputStable === false ? `|Γ_in| = ${gammaInMag!.toFixed(4)} ≥ 1` : ''}${isInputStable === false && isOutputStable === false ? ', ' : ''}${isOutputStable === false ? `|Γ_out| = ${gammaOutMag!.toFixed(4)} ≥ 1` : ''}).`;
  } else if (networkClassification === 'unconditionally-stable') {
    classification = 'unconditionally-stable';
    summary =
      isGammaSPassive && isGammaLPassive
        ? `Unconditionally stable network; passive terminations yield |Γ_in| = ${gammaInMag!.toFixed(4)} and |Γ_out| = ${gammaOutMag!.toFixed(4)} (both < 1).`
        : `Unconditionally stable for passive terminations, though active termination(s) were supplied.`;
  } else if (networkClassification === 'potentially-conditionally-stable') {
    classification = 'potentially-conditionally-stable';
    summary = `Stable under THIS selected termination (|Γ_in| = ${gammaInMag?.toFixed(4) ?? '—'}, |Γ_out| = ${gammaOutMag?.toFixed(4) ?? '—'}), but the network is conditionally stable — other passive terminations can trigger instability.`;
  } else {
    summary = 'Termination reflection coefficients evaluated; network-level unconditional stability is undetermined.';
  }

  return {
    frequencyHz,
    gammaS,
    gammaL,
    gammaSMag,
    gammaLMag,
    gammaSPhaseDeg: complexPhaseDeg(gammaS),
    gammaLPhaseDeg: complexPhaseDeg(gammaL),
    isGammaSPassive,
    isGammaLPassive,
    gammaIn: validGammaIn,
    gammaOut: validGammaOut,
    gammaInMag,
    gammaOutMag,
    inputDenominatorSingular,
    outputDenominatorSingular,
    isInputStable,
    isOutputStable,
    stabilityMargin,
    classification,
    summary,
    diagnostics,
  };
}

// ── Single-Frequency Stability Analysis ──────────────────────────────

function invalidCircle(plane: 'source' | 'load', note: string): StabilityCircle {
  return {
    plane,
    status: 'invalid-data',
    center: null,
    radius: null,
    denominator: null,
    stableRegion: 'unavailable',
    testPoint: {
      gamma: complex(0, 0),
      resultingReflectionMag: null,
      isTestPointStable: null,
      isInsideCircle: null,
    },
    intersectsPassiveDisk: null,
    note,
  };
}

export function analyzeTwoPortStabilityPoint(
  frequencyHz: number,
  sParams: TwoPortSParameters | null | undefined,
  config?: StabilityConfig
): StabilityPointResult {
  const singularityTol = config?.singularityTolerance ?? DEFAULT_SINGULARITY_TOL;
  const boundaryTol = config?.boundaryTolerance ?? DEFAULT_BOUNDARY_TOL;
  const diagnostics: StabilityDiagnostic[] = [];

  if (!Number.isFinite(frequencyHz) || frequencyHz <= 0 || !isSParamsValid(sParams)) {
    diagnostics.push({
      severity: 'error',
      code: 'INSUFFICIENT_DATA',
      message: 'Missing or non-finite S-parameters or invalid frequency at this point.',
    });
    return {
      frequencyHz,
      delta: null,
      deltaMag: null,
      k: null,
      mu: null,
      muPrime: null,
      satisfiesKDelta: null,
      satisfiesMuCriteria: null,
      classification: 'insufficient-data',
      unconditionalMargin: null,
      sourceCircle: invalidCircle('source', 'Unavailable due to invalid S-parameters.'),
      loadCircle: invalidCircle('load', 'Unavailable due to invalid S-parameters.'),
      terminationAnalysis: null,
      diagnostics,
    };
  }

  const s11Mag = complexMag(sParams.s11);
  const s22Mag = complexMag(sParams.s22);
  const s11MagSq = s11Mag * s11Mag;
  const s22MagSq = s22Mag * s22Mag;
  const s12s21 = complexMul(sParams.s12, sParams.s21);
  const s12s21Mag = complexMag(s12s21);

  const delta = computeDeterminant(sParams);
  const deltaMag = complexMag(delta);
  const deltaMagSq = deltaMag * deltaMag;

  // Rollet K: denominator = 2 |S12·S21|
  let k: number | null = null;
  if (2 * s12s21Mag <= singularityTol) {
    diagnostics.push({
      severity: 'warning',
      code: 'K_SINGULAR_UNILATERAL',
      message: 'Rollet K denominator 2|S12·S21| ≈ 0 (unilateral or zero-transmission point). K is left undefined rather than fabricated as Infinity.',
    });
  } else {
    const rawK = (1 - s11MagSq - s22MagSq + deltaMagSq) / (2 * s12s21Mag);
    if (Number.isFinite(rawK)) {
      k = rawK;
    } else {
      diagnostics.push({
        severity: 'error',
        code: 'K_NON_FINITE',
        message: 'Rollet K evaluated to a non-finite value.',
      });
    }
  }

  // Edwards–Sinsky μ (load plane) and μ' (source plane)
  const muDenom = complexMag(complexSub(sParams.s22, complexMul(delta, complexConj(sParams.s11)))) + s12s21Mag;
  const muPrimeDenom = complexMag(complexSub(sParams.s11, complexMul(delta, complexConj(sParams.s22)))) + s12s21Mag;

  let mu: number | null = null;
  if (muDenom <= singularityTol) {
    diagnostics.push({
      severity: 'warning',
      code: 'MU_SINGULAR',
      message: 'Edwards–Sinsky μ denominator vanishes; μ cannot be reliably evaluated at this point.',
    });
  } else {
    const rawMu = (1 - s11MagSq) / muDenom;
    if (Number.isFinite(rawMu)) mu = rawMu;
  }

  let muPrime: number | null = null;
  if (muPrimeDenom <= singularityTol) {
    diagnostics.push({
      severity: 'warning',
      code: 'MU_PRIME_SINGULAR',
      message: "Edwards–Sinsky μ' denominator vanishes; μ' cannot be reliably evaluated at this point.",
    });
  } else {
    const rawMuPrime = (1 - s22MagSq) / muPrimeDenom;
    if (Number.isFinite(rawMuPrime)) muPrime = rawMuPrime;
  }

  // Strict criteria checks (never classify from K alone!)
  const satisfiesKDelta =
    k !== null ? k > 1 + boundaryTol && deltaMag < 1 - boundaryTol : null;
  const satisfiesMuCriteria =
    mu !== null && muPrime !== null
      ? mu > 1 + boundaryTol && muPrime > 1 + boundaryTol
      : null;

  let classification: StabilityClassification;
  if (satisfiesKDelta === true || satisfiesMuCriteria === true) {
    // Cross-check consistency: both K-Δ and μ-μ' must not directly contradict each other
    if (satisfiesKDelta === false || satisfiesMuCriteria === false) {
      classification = 'potentially-conditionally-stable';
      diagnostics.push({
        severity: 'warning',
        code: 'CRITERIA_BOUNDARY_DISCREPANCY',
        message: 'K–|Δ| and μ–μ′ criteria differ near numerical tolerance; treating conservatively as potentially conditionally stable.',
      });
    } else {
      classification = 'unconditionally-stable';
    }
  } else if (satisfiesKDelta === false || satisfiesMuCriteria === false) {
    classification = 'potentially-conditionally-stable';
    if (k !== null && k > 1 + boundaryTol && deltaMag >= 1 - boundaryTol) {
      diagnostics.push({
        severity: 'info',
        code: 'K_GT_1_BUT_DELTA_GE_1',
        message: `Rollet K = ${k.toFixed(3)} > 1, but |Δ| = ${deltaMag.toFixed(3)} ≥ 1. Network is NOT unconditionally stable (K alone is insufficient).`,
      });
    }
  } else {
    classification = 'numerically-singular';
  }

  // Unconditional stability margin (positive only when strictly inside unconditional region)
  const marginCandidates: number[] = [];
  if (k !== null) marginCandidates.push(k - 1);
  marginCandidates.push(1 - deltaMag);
  if (mu !== null) marginCandidates.push(mu - 1);
  if (muPrime !== null) marginCandidates.push(muPrime - 1);
  const unconditionalMargin =
    marginCandidates.length > 0 ? Math.min(...marginCandidates) : null;

  const loadCircle = evaluateStabilityCircle(
    'load',
    sParams,
    delta,
    s12s21Mag,
    singularityTol,
    boundaryTol
  );
  const sourceCircle = evaluateStabilityCircle(
    'source',
    sParams,
    delta,
    s12s21Mag,
    singularityTol,
    boundaryTol
  );

  // Evaluate selected source/load termination if provided
  let terminationAnalysis: TerminationAnalysisResult | null = null;
  if (config?.sourceGamma || config?.loadGamma) {
    const gS = config.sourceGamma ?? complex(0, 0);
    const gL = config.loadGamma ?? complex(0, 0);
    if (isComplexFinite(gS) && isComplexFinite(gL)) {
      terminationAnalysis = evaluateTerminationStability({
        frequencyHz,
        sParams,
        gammaS: gS,
        gammaL: gL,
        networkClassification: classification,
        singularityTolerance: singularityTol,
        boundaryTolerance: boundaryTol,
      });
    } else {
      diagnostics.push({
        severity: 'error',
        code: 'INVALID_TERMINATION',
        message: 'Provided source or load reflection coefficient contains non-finite values.',
      });
    }
  }

  return {
    frequencyHz,
    delta,
    deltaMag,
    k,
    mu,
    muPrime,
    satisfiesKDelta,
    satisfiesMuCriteria,
    classification,
    unconditionalMargin,
    sourceCircle,
    loadCircle,
    terminationAnalysis,
    diagnostics,
  };
}

// ── Full Frequency-Sweep Dataset Stability Analysis ──────────────────

export function analyzeTwoPortStabilityDataset(
  dataset: TwoPortDataset,
  config?: StabilityConfig
): TwoPortStabilityDataset {
  const points: StabilityPointResult[] = dataset.points.map((pt) =>
    analyzeTwoPortStabilityPoint(pt.frequencyHz, pt.sParams, config)
  );

  let unconditionallyStableCount = 0;
  let conditionallyStableCount = 0;
  let potentiallyUnstableCount = 0;
  let insufficientDataCount = 0;
  let singularCount = 0;

  const unconditionallyStableFrequenciesHz: number[] = [];
  const notUnconditionallyStableFrequenciesHz: number[] = [];
  const invalidOrSingularFrequenciesHz: number[] = [];

  let worstKPoint: { frequencyHz: number; value: number } | null = null;
  let worstDeltaMagPoint: { frequencyHz: number; value: number } | null = null;
  let worstMuPoint: { frequencyHz: number; value: number } | null = null;
  let worstMuPrimePoint: { frequencyHz: number; value: number } | null = null;

  for (const pt of points) {
    if (pt.classification === 'unconditionally-stable') {
      unconditionallyStableCount += 1;
      unconditionallyStableFrequenciesHz.push(pt.frequencyHz);
    } else if (pt.classification === 'potentially-conditionally-stable') {
      conditionallyStableCount += 1;
      notUnconditionallyStableFrequenciesHz.push(pt.frequencyHz);
    } else if (pt.classification === 'potentially-unstable') {
      potentiallyUnstableCount += 1;
      notUnconditionallyStableFrequenciesHz.push(pt.frequencyHz);
    } else if (pt.classification === 'insufficient-data') {
      insufficientDataCount += 1;
      invalidOrSingularFrequenciesHz.push(pt.frequencyHz);
    } else {
      singularCount += 1;
      invalidOrSingularFrequenciesHz.push(pt.frequencyHz);
    }

    if (pt.k !== null && (worstKPoint === null || pt.k < worstKPoint.value)) {
      worstKPoint = { frequencyHz: pt.frequencyHz, value: pt.k };
    }
    if (
      pt.deltaMag !== null &&
      (worstDeltaMagPoint === null || pt.deltaMag > worstDeltaMagPoint.value)
    ) {
      worstDeltaMagPoint = { frequencyHz: pt.frequencyHz, value: pt.deltaMag };
    }
    if (pt.mu !== null && (worstMuPoint === null || pt.mu < worstMuPoint.value)) {
      worstMuPoint = { frequencyHz: pt.frequencyHz, value: pt.mu };
    }
    if (
      pt.muPrime !== null &&
      (worstMuPrimePoint === null || pt.muPrime < worstMuPrimePoint.value)
    ) {
      worstMuPrimePoint = { frequencyHz: pt.frequencyHz, value: pt.muPrime };
    }
  }

  let overallClassification: StabilityClassification;
  let overallSummary: string;
  if (points.length === 0 || insufficientDataCount === points.length) {
    overallClassification = 'insufficient-data';
    overallSummary = 'Insufficient valid S-parameter data to perform stability analysis.';
  } else if (singularCount === points.length) {
    overallClassification = 'numerically-singular';
    overallSummary = 'All frequency points are numerically singular; stability criteria could not be established.';
  } else if (potentiallyUnstableCount > 0) {
    overallClassification = 'potentially-unstable';
    overallSummary = `${potentiallyUnstableCount} of ${points.length} frequency point(s) show potential instability.`;
  } else if (conditionallyStableCount > 0) {
    overallClassification = 'potentially-conditionally-stable';
    overallSummary = `Conditionally stable across ${conditionallyStableCount} of ${points.length} point(s) (${unconditionallyStableCount} unconditionally stable${invalidOrSingularFrequenciesHz.length > 0 ? `, ${invalidOrSingularFrequenciesHz.length} singular/invalid` : ''}).`;
  } else if (unconditionallyStableCount === points.length) {
    overallClassification = 'unconditionally-stable';
    overallSummary = `Unconditionally stable across all ${points.length} frequency points (K > 1 and |Δ| < 1 / μ, μ′ > 1).`;
  } else {
    overallClassification = 'numerically-singular';
    overallSummary = `${unconditionallyStableCount} unconditionally stable and ${invalidOrSingularFrequenciesHz.length} singular/invalid frequency point(s).`;
  }

  const summary: StabilityFrequencySummary = {
    totalPoints: points.length,
    unconditionallyStableCount,
    conditionallyStableCount,
    potentiallyUnstableCount,
    insufficientDataCount,
    singularCount,
    unconditionallyStableFrequenciesHz,
    notUnconditionallyStableFrequenciesHz,
    invalidOrSingularFrequenciesHz,
    worstKPoint,
    worstDeltaMagPoint,
    worstMuPoint,
    worstMuPrimePoint,
    overallClassification,
    overallSummary,
  };

  return {
    datasetId: dataset.id,
    datasetName: dataset.name,
    sourceKind: dataset.sourceKind,
    referenceImpedanceOhm: dataset.referenceImpedanceOhm,
    points,
    summary,
    assumptions: STABILITY_ASSUMPTIONS,
  };
}

export function buildStabilityReportData(params: {
  stability: TwoPortStabilityDataset;
  selectedIndex: number;
  sourceGamma: ComplexNumber | null;
  loadGamma: ComplexNumber | null;
}): StabilityReportData | null {
  const { stability, selectedIndex, sourceGamma, loadGamma } = params;
  if (stability.points.length === 0) return null;
  const safeIdx = Math.max(0, Math.min(selectedIndex, stability.points.length - 1));
  const selectedPoint = stability.points[safeIdx];
  return {
    datasetName: stability.datasetName,
    sourceKind: stability.sourceKind,
    referenceImpedanceOhm: stability.referenceImpedanceOhm,
    startHz: stability.points[0].frequencyHz,
    stopHz: stability.points[stability.points.length - 1].frequencyHz,
    pointCount: stability.points.length,
    selectedFrequencyHz: selectedPoint.frequencyHz,
    selectedPoint,
    summary: stability.summary,
    sourceGamma,
    loadGamma,
    assumptions: stability.assumptions,
  };
}

/** Formats a brief single-line description of a stability circle for tables/reports. */
export function formatStabilityCircleSummary(circle: StabilityCircle): string {
  if (circle.status === 'valid' && circle.center && circle.radius !== null) {
    const sign = circle.center.im >= 0 ? '+' : '−';
    return `C=(${circle.center.re.toFixed(3)} ${sign} j${Math.abs(circle.center.im).toFixed(3)}), r=${circle.radius.toFixed(3)}, stable=${circle.stableRegion}`;
  }
  if (circle.status === 'zero-radius' && circle.center) {
    return `Zero-radius unilateral circle; stable=${circle.stableRegion}`;
  }
  if (circle.status === 'degenerate-line') {
    return 'Degenerate straight-line boundary (denominator ≈ 0)';
  }
  return `Unavailable (${circle.status})`;
}

/** Helper to summarize contiguous stable/unstable frequency bands. */
export function formatFrequencyIntervalHint(freqsHz: readonly number[]): string {
  if (freqsHz.length === 0) return 'None';
  if (freqsHz.length === 1) return formatFrequencyHz(freqsHz[0]);
  return `${formatFrequencyHz(freqsHz[0])} – ${formatFrequencyHz(freqsHz[freqsHz.length - 1])} (${freqsHz.length} pts)`;
}
