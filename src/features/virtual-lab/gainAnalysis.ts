import type { ComplexNumber } from '../../types/virtualLabComplexImpedance';
import type {
  TwoPortDataset,
  TwoPortSParameters,
} from '../../types/virtualLabSParameters';
import type {
  GainCircle,
  GainCircleKind,
  GainDiagnostic,
  GainEvaluationPoint,
  GainFrequencyPoint,
  GainReportData,
  GainScalarResult,
  ScmAnalysisResult,
  ScmSolution,
  ScmStatus,
  TwoPortGainDataset,
} from '../../types/virtualLabGain';
import {
  complex,
  complexAdd,
  complexConj,
  complexDiv,
  complexMag,
  complexMul,
  complexPhaseDeg,
  complexSub,
  isComplexFinite,
} from './complexImpedance';
import {
  analyzeTwoPortStabilityPoint,
  computeDeterminant,
  evaluateTerminationStability,
} from './stabilityAnalysis';

const SINGULAR_TOL = 1e-12;
const BOUNDARY_TOL = 1e-9;

export const GAIN_ASSUMPTIONS: readonly string[] = [
  'Assumes a valid linear, time-invariant two-port S-parameter network referenced to equal strictly positive real port impedance Z0 > 0 Ω.',
  'Power-wave gain definitions: G_P = P_L/P_in (operating), G_A = P_avn/P_avs (available), G_T = P_L/P_avs (transducer).',
  'Constant-gain circles use exact outer complex-conjugate centers derived directly from the bilateral G_P, G_A, and G_T equations.',
  'MAG = |S21/S12|·(K − √(K²−1)) is ONLY valid and physically achievable when unconditional stability holds (K > 1 and |Δ| < 1).',
  'MSG = |S21/S12| is the classical stability-factor limit as K → 1⁺ for bilateral networks; it is NOT guaranteed stable without passive stabilization.',
  'Simultaneous conjugate matching (Γ_S = Γ_in*, Γ_L = Γ_out*) is solved as a coupled bilateral system and checked for passive feasibility (|Γ| ≤ 1) and stability.',
  'Noise-figure circles (F_min, Γ_opt, R_n) are NOT modeled here because standard .s2p files omit noise parameters.',
];

export const GAIN_EDUCATIONAL_NOTES: ReadonlyArray<{
  readonly title: string;
  readonly formula: string;
  readonly detail: string;
}> = [
  {
    title: 'Operating (G_P), Available (G_A) & Transducer (G_T)',
    formula: 'G_T ≤ G_A and G_T ≤ G_P (passive stable loads)',
    detail:
      'G_P depends only on Γ_L (power delivered to load divided by power entering the network). G_A depends only on Γ_S (maximum power available at output divided by power available from source). G_T depends on BOTH Γ_S and Γ_L and equals both G_P and G_A at a conjugate match.',
  },
  {
    title: 'MAG vs. MSG',
    formula: 'MAG = |S21/S12|(K − √(K²−1)), MSG = |S21/S12|',
    detail:
      'MAG exists strictly when the network is unconditionally stable (K > 1 and |Δ| < 1). When K ≤ 1, MAG is undefined — MSG gives the upper gain limit reachable only after resistive stabilization brings K to 1.',
  },
  {
    title: 'Simultaneous Conjugate Match (SCM)',
    formula: 'Γ_S = Γ_in*, Γ_L = Γ_out*',
    detail:
      'Because S12 couples output back to input, matching one port shifts the impedance seen at the other. A feasible passive SCM exists only when both required Γ_MS and Γ_ML lie inside the passive unit disk (|Γ| ≤ 1) and satisfy stability.',
  },
];

function isSParamsFinite(s: TwoPortSParameters | null | undefined): s is TwoPortSParameters {
  return Boolean(
    s &&
      isComplexFinite(s.s11) &&
      isComplexFinite(s.s12) &&
      isComplexFinite(s.s21) &&
      isComplexFinite(s.s22)
  );
}

export function linearGainToDb(linear: number): number | null {
  if (!Number.isFinite(linear) || linear <= 0) return null;
  return 10 * Math.log10(linear);
}

function makeGainResult(
  linear: number | null,
  status: GainScalarResult['status'],
  note?: string
): GainScalarResult {
  if (linear === null || !Number.isFinite(linear) || linear <= 0) {
    return { linear: null, db: null, status, note };
  }
  return {
    linear,
    db: 10 * Math.log10(linear),
    status: 'valid',
    note,
  };
}

function invalidGainResult(status: GainScalarResult['status'], note: string): GainScalarResult {
  return { linear: null, db: null, status, note };
}

// ── Core Reflection Coefficients & Power Gains ───────────────────────

export function computeLoadedReflections(
  s: TwoPortSParameters,
  gammaS: ComplexNumber,
  gammaL: ComplexNumber
): {
  gammaIn: ComplexNumber | null;
  gammaOut: ComplexNumber | null;
  inDenom: ComplexNumber;
  outDenom: ComplexNumber;
  inSingular: boolean;
  outSingular: boolean;
} {
  const s12s21 = complexMul(s.s12, s.s21);
  const inDenom = complexSub(complex(1, 0), complexMul(s.s22, gammaL));
  const outDenom = complexSub(complex(1, 0), complexMul(s.s11, gammaS));
  const inSingular = complexMag(inDenom) <= SINGULAR_TOL;
  const outSingular = complexMag(outDenom) <= SINGULAR_TOL;

  const gammaIn = inSingular
    ? null
    : (() => {
        const q = complexDiv(complexMul(s12s21, gammaL), inDenom);
        return q ? complexAdd(s.s11, q) : null;
      })();
  const gammaOut = outSingular
    ? null
    : (() => {
        const q = complexDiv(complexMul(s12s21, gammaS), outDenom);
        return q ? complexAdd(s.s22, q) : null;
      })();

  return {
    gammaIn: gammaIn && isComplexFinite(gammaIn) ? gammaIn : null,
    gammaOut: gammaOut && isComplexFinite(gammaOut) ? gammaOut : null,
    inDenom,
    outDenom,
    inSingular,
    outSingular,
  };
}

/**
 * Operating power gain:
 *   G_P = [(1 − |Γ_L|²) |S21|²] / [(1 − |Γ_in|²) |1 − S22·Γ_L|²]
 */
export function computeOperatingPowerGain(
  s: TwoPortSParameters,
  gammaL: ComplexNumber
): GainScalarResult {
  if (!isSParamsFinite(s) || !isComplexFinite(gammaL)) {
    return invalidGainResult('invalid-data', 'Non-finite S-parameters or load reflection coefficient.');
  }
  const s21Mag = complexMag(s.s21);
  if (s21Mag <= SINGULAR_TOL) {
    return invalidGainResult('zero-transmission', '|S21| ≈ 0; forward power gain is zero (−∞ dB).');
  }
  const gLMagSq = gammaL.re * gammaL.re + gammaL.im * gammaL.im;
  const { gammaIn, inDenom, inSingular } = computeLoadedReflections(s, complex(0, 0), gammaL);
  if (inSingular || !gammaIn) {
    return invalidGainResult('singular', 'Denominator (1 − S22·Γ_L) ≈ 0.');
  }
  const gInMagSq = gammaIn.re * gammaIn.re + gammaIn.im * gammaIn.im;
  if (1 - gInMagSq <= SINGULAR_TOL) {
    return invalidGainResult(
      'unstable-region',
      `Input reflection |Γ_in| = ${Math.sqrt(gInMagSq).toFixed(4)} ≥ 1; operating power gain G_P is undefined or negative in this termination region.`
    );
  }
  if (1 - gLMagSq <= 0) {
    return invalidGainResult(
      'invalid-data',
      `Load |Γ_L| = ${Math.sqrt(gLMagSq).toFixed(4)} ≥ 1 yields non-positive net delivered power ratio (1 − |Γ_L|² ≤ 0).`
    );
  }
  const denom = (1 - gInMagSq) * (inDenom.re * inDenom.re + inDenom.im * inDenom.im);
  if (denom <= SINGULAR_TOL) {
    return invalidGainResult('singular', 'Operating power gain denominator vanishes.');
  }
  const gp = ((1 - gLMagSq) * s21Mag * s21Mag) / denom;
  return makeGainResult(gp, 'valid');
}

/**
 * Available power gain:
 *   G_A = [(1 − |Γ_S|²) |S21|²] / [(1 − |Γ_out|²) |1 − S11·Γ_S|²]
 */
export function computeAvailablePowerGain(
  s: TwoPortSParameters,
  gammaS: ComplexNumber
): GainScalarResult {
  if (!isSParamsFinite(s) || !isComplexFinite(gammaS)) {
    return invalidGainResult('invalid-data', 'Non-finite S-parameters or source reflection coefficient.');
  }
  const s21Mag = complexMag(s.s21);
  if (s21Mag <= SINGULAR_TOL) {
    return invalidGainResult('zero-transmission', '|S21| ≈ 0; forward available gain is zero (−∞ dB).');
  }
  const gSMagSq = gammaS.re * gammaS.re + gammaS.im * gammaS.im;
  const { gammaOut, outDenom, outSingular } = computeLoadedReflections(s, gammaS, complex(0, 0));
  if (outSingular || !gammaOut) {
    return invalidGainResult('singular', 'Denominator (1 − S11·Γ_S) ≈ 0.');
  }
  const gOutMagSq = gammaOut.re * gammaOut.re + gammaOut.im * gammaOut.im;
  if (1 - gOutMagSq <= SINGULAR_TOL) {
    return invalidGainResult(
      'unstable-region',
      `Output reflection |Γ_out| = ${Math.sqrt(gOutMagSq).toFixed(4)} ≥ 1; available power gain G_A is undefined or negative in this termination region.`
    );
  }
  if (1 - gSMagSq <= 0) {
    return invalidGainResult(
      'invalid-data',
      `Source |Γ_S| = ${Math.sqrt(gSMagSq).toFixed(4)} ≥ 1 yields non-positive available source power ratio (1 − |Γ_S|² ≤ 0).`
    );
  }
  const denom = (1 - gOutMagSq) * (outDenom.re * outDenom.re + outDenom.im * outDenom.im);
  if (denom <= SINGULAR_TOL) {
    return invalidGainResult('singular', 'Available power gain denominator vanishes.');
  }
  const ga = ((1 - gSMagSq) * s21Mag * s21Mag) / denom;
  return makeGainResult(ga, 'valid');
}

/**
 * Transducer power gain:
 *   G_T = [(1 − |Γ_S|²) |S21|² (1 − |Γ_L|²)] / |(1 − S11·Γ_S)(1 − S22·Γ_L) − S12·S21·Γ_S·Γ_L|²
 */
export function computeTransducerPowerGain(
  s: TwoPortSParameters,
  gammaS: ComplexNumber,
  gammaL: ComplexNumber
): GainScalarResult {
  if (!isSParamsFinite(s) || !isComplexFinite(gammaS) || !isComplexFinite(gammaL)) {
    return invalidGainResult('invalid-data', 'Non-finite S-parameters or termination reflection coefficients.');
  }
  const s21Mag = complexMag(s.s21);
  if (s21Mag <= SINGULAR_TOL) {
    return invalidGainResult('zero-transmission', '|S21| ≈ 0; forward transducer gain is zero (−∞ dB).');
  }
  const gSMagSq = gammaS.re * gammaS.re + gammaS.im * gammaS.im;
  const gLMagSq = gammaL.re * gammaL.re + gammaL.im * gammaL.im;
  if (1 - gSMagSq <= 0 || 1 - gLMagSq <= 0) {
    return invalidGainResult(
      'invalid-data',
      'Transducer power gain requires passive source and load terminations (|Γ_S| < 1 and |Γ_L| < 1) so 1 − |Γ|² > 0.'
    );
  }
  const t1 = complexMul(
    complexSub(complex(1, 0), complexMul(s.s11, gammaS)),
    complexSub(complex(1, 0), complexMul(s.s22, gammaL))
  );
  const t2 = complexMul(complexMul(s.s12, s.s21), complexMul(gammaS, gammaL));
  const denomC = complexSub(t1, t2);
  const denom = denomC.re * denomC.re + denomC.im * denomC.im;
  if (!Number.isFinite(denom) || denom <= SINGULAR_TOL) {
    return invalidGainResult('singular', 'Transducer gain denominator |(1−S11Γ_S)(1−S22Γ_L) − S12S21Γ_SΓ_L|² ≈ 0.');
  }
  const gt = ((1 - gSMagSq) * s21Mag * s21Mag * (1 - gLMagSq)) / denom;
  return makeGainResult(gt, 'valid');
}

// ── Maximum Available Gain (MAG) & Maximum Stable Gain (MSG) ─────────

export function computeMaxGains(
  frequencyHz: number,
  s: TwoPortSParameters
): { mag: GainScalarResult; msg: GainScalarResult; diagnostics: GainDiagnostic[] } {
  const diagnostics: GainDiagnostic[] = [];
  if (!isSParamsFinite(s)) {
    return {
      mag: invalidGainResult('invalid-data', 'Non-finite S-parameters.'),
      msg: invalidGainResult('invalid-data', 'Non-finite S-parameters.'),
      diagnostics: [{ severity: 'error', code: 'INVALID_S', message: 'Invalid S-parameters for MAG/MSG.' }],
    };
  }

  const s21Mag = complexMag(s.s21);
  const s12Mag = complexMag(s.s12);
  const stab = analyzeTwoPortStabilityPoint(frequencyHz, s);

  if (s21Mag <= SINGULAR_TOL) {
    return {
      mag: invalidGainResult('zero-transmission', '|S21| ≈ 0; forward gain is zero.'),
      msg: invalidGainResult('zero-transmission', '|S21| ≈ 0; MSG is zero.'),
      diagnostics,
    };
  }

  // Unilateral case (|S12| ≈ 0): MAG is |S21|^2 / ((1−|S11|^2)(1−|S22|^2)) if |S11|<1 & |S22|<1
  if (s12Mag <= SINGULAR_TOL) {
    const s11Sq = s.s11.re * s.s11.re + s.s11.im * s.s11.im;
    const s22Sq = s.s22.re * s.s22.re + s.s22.im * s.s22.im;
    const msg = invalidGainResult('singular', 'Unilateral network (|S12| ≈ 0); classical MSG = |S21/S12| diverges.');
    if (s11Sq < 1 - BOUNDARY_TOL && s22Sq < 1 - BOUNDARY_TOL) {
      const magUni = (s21Mag * s21Mag) / ((1 - s11Sq) * (1 - s22Sq));
      return {
        mag: makeGainResult(magUni, 'valid', 'Unilateral maximum transducer gain G_TU,max (since |S12| ≈ 0 and |S11|, |S22| < 1).'),
        msg,
        diagnostics: [
          {
            severity: 'info',
            code: 'UNILATERAL_MAG',
            message: 'Unilateral approximation (|S12| ≈ 0): computed G_TU,max = |S21|² / ((1−|S11|²)(1−|S22|²)).',
          },
        ],
      };
    }
    return {
      mag: invalidGainResult('unstable-region', 'Unilateral network has |S11| ≥ 1 or |S22| ≥ 1; no finite passive MAG.'),
      msg,
      diagnostics,
    };
  }

  const ratio = s21Mag / s12Mag;
  const msg = makeGainResult(
    ratio,
    'valid',
    stab.classification === 'unconditionally-stable'
      ? 'Reference upper limit MSG = |S21/S12| (network is unconditionally stable, so MAG ≤ MSG is valid).'
      : 'Classical MSG = |S21/S12| (network is NOT unconditionally stable; stabilization is required to approach MSG safely).'
  );

  // MAG is strictly valid ONLY when unconditionally stable (K > 1 and |Δ| < 1)
  if (stab.classification === 'unconditionally-stable' && stab.k !== null && stab.k > 1) {
    const disc = Math.max(0, stab.k * stab.k - 1);
    const magLin = ratio * (stab.k - Math.sqrt(disc));
    return {
      mag: makeGainResult(magLin, 'valid', 'MAG valid: network satisfies K > 1 and |Δ| < 1.'),
      msg,
      diagnostics,
    };
  }

  return {
    mag: invalidGainResult(
      'unstable-region',
      `MAG is undefined because unconditional stability is NOT satisfied (${stab.k !== null ? `K = ${stab.k.toFixed(3)}` : 'K singular'}, ${stab.deltaMag !== null ? `|Δ| = ${stab.deltaMag.toFixed(3)}` : '|Δ| unavailable'}). Use MSG only as a theoretical stabilization limit.`
    ),
    msg,
    diagnostics: [
      {
        severity: 'info',
        code: 'MAG_UNAVAILABLE',
        message: 'MAG suppressed because network is not unconditionally stable (K > 1 and |Δ| < 1 required).',
      },
    ],
  };
}

// ── Simultaneous Conjugate Matching (SCM) ────────────────────────────

export function solveSimultaneousConjugateMatch(
  frequencyHz: number,
  s: TwoPortSParameters
): ScmAnalysisResult {
  const diagnostics: GainDiagnostic[] = [];
  if (!isSParamsFinite(s)) {
    return {
      frequencyHz,
      status: 'invalid-data',
      solutions: [],
      recommendedSolutionId: null,
      summary: 'Cannot solve SCM: missing or non-finite S-parameters.',
      diagnostics: [{ severity: 'error', code: 'INVALID_S', message: 'Non-finite S-parameters.' }],
    };
  }

  const s11Sq = s.s11.re * s.s11.re + s.s11.im * s.s11.im;
  const s22Sq = s.s22.re * s.s22.re + s.s22.im * s.s22.im;
  const s12s21 = complexMul(s.s12, s.s21);
  const s12s21Mag = complexMag(s12s21);
  const delta = computeDeterminant(s);
  const deltaSq = delta.re * delta.re + delta.im * delta.im;

  const evaluateCandidate = (
    id: string,
    label: string,
    method: ScmSolution['method'],
    gammaS: ComplexNumber,
    gammaL: ComplexNumber
  ): ScmSolution => {
    const stabPt = analyzeTwoPortStabilityPoint(frequencyHz, s, { sourceGamma: gammaS, loadGamma: gammaL });
    const term = evaluateTerminationStability({
      frequencyHz,
      sParams: s,
      gammaS,
      gammaL,
      networkClassification: stabPt.classification,
    });
    const gp = computeOperatingPowerGain(s, gammaL);
    const ga = computeAvailablePowerGain(s, gammaS);
    const gt = computeTransducerPowerGain(s, gammaS, gammaL);
    const sourceResidual = term.gammaIn ? complexMag(complexSub(gammaS, complexConj(term.gammaIn))) : null;
    const loadResidual = term.gammaOut ? complexMag(complexSub(gammaL, complexConj(term.gammaOut))) : null;

    const isFeasible =
      term.isGammaSPassive &&
      term.isGammaLPassive &&
      term.isInputStable === true &&
      term.isOutputStable === true;

    const notes: string[] = [];
    if (!term.isGammaSPassive || !term.isGammaLPassive) {
      notes.push('Requires active termination (|Γ| > 1) — NOT physically realizable with passive matching.');
    }
    if (term.isInputStable === false || term.isOutputStable === false) {
      notes.push('Violates port stability condition (|Γ_in| ≥ 1 or |Γ_out| ≥ 1).');
    }
    if (isFeasible) {
      notes.push('Both Γ_S and Γ_L are passive (|Γ| ≤ 1) and satisfy coupled conjugate match conditions.');
    }

    return {
      id,
      label,
      method,
      gammaS,
      gammaL,
      gammaSMag: complexMag(gammaS),
      gammaLMag: complexMag(gammaL),
      gammaSPhaseDeg: complexPhaseDeg(gammaS),
      gammaLPhaseDeg: complexPhaseDeg(gammaL),
      isGammaSPassive: term.isGammaSPassive,
      isGammaLPassive: term.isGammaLPassive,
      isFeasible,
      gammaIn: term.gammaIn,
      gammaOut: term.gammaOut,
      sourceResidual,
      loadResidual,
      operatingGain: gp,
      availableGain: ga,
      transducerGain: gt,
      stabilityClassification: term.classification,
      stabilityMargin: term.stabilityMargin,
      notes,
    };
  };

  // Unilateral exact solution (|S12·S21| ≈ 0)
  if (s12s21Mag <= SINGULAR_TOL) {
    const gS = complexConj(s.s11);
    const gL = complexConj(s.s22);
    const sol = evaluateCandidate('scm-uni', 'Unilateral Exact Match', 'unilateral-exact', gS, gL);
    const feasible = sol.isFeasible;
    return {
      frequencyHz,
      status: feasible ? 'feasible-solution' : 'no-passive-solution',
      solutions: [sol],
      recommendedSolutionId: feasible ? sol.id : null,
      summary: feasible
        ? 'Unilateral exact SCM found: Γ_S = S11*, Γ_L = S22* (both passive).'
        : 'Unilateral match requires |S11| ≥ 1 or |S22| ≥ 1 (not passively realizable).',
      diagnostics: [
        {
          severity: 'info',
          code: 'UNILATERAL_SCM',
          message: 'Coupling |S12·S21| ≈ 0; solved exact decoupled conjugate match Γ_S = S11*, Γ_L = S22*.',
        },
      ],
    };
  }

  const B1 = 1 + s11Sq - s22Sq - deltaSq;
  const C1 = complexSub(s.s11, complexMul(delta, complexConj(s.s22)));
  const c1Mag = complexMag(C1);

  // Symmetric / matched-port case (|C1| ≈ 0)
  if (c1Mag <= SINGULAR_TOL) {
    const gS = complex(0, 0);
    const gL = complex(0, 0);
    const sol = evaluateCandidate('scm-sym', 'Matched-Port Symmetric Match', 'analytical-symmetric', gS, gL);
    const feasible = sol.isFeasible;
    return {
      frequencyHz,
      status: feasible ? 'feasible-solution' : 'conditionally-unstable',
      solutions: [sol],
      recommendedSolutionId: feasible ? sol.id : null,
      summary: feasible
        ? 'Symmetric matched solution: Γ_S = 0, Γ_L = 0 (already conjugate matched to Z0).'
        : 'Symmetric point Γ_S = Γ_L = 0 is not stable/passive.',
      diagnostics,
    };
  }

  const disc1 = B1 * B1 - 4 * c1Mag * c1Mag;
  if (disc1 <= BOUNDARY_TOL) {
    const stabPt = analyzeTwoPortStabilityPoint(frequencyHz, s);
    return {
      frequencyHz,
      status: 'no-passive-solution',
      solutions: [],
      recommendedSolutionId: null,
      summary:
        stabPt.k !== null && stabPt.k <= 1 + BOUNDARY_TOL
          ? `No passive simultaneous conjugate match exists because K = ${stabPt.k.toFixed(3)} ≤ 1 (network is conditionally stable / boundary).`
          : 'No real-root SCM solution exists (discriminant B₁² − 4|C₁|² ≤ 0).',
      diagnostics: [
        {
          severity: 'warning',
          code: 'SCM_NO_PASSIVE_ROOT',
          message: 'Coupled SCM quadratic has negative or zero discriminant; simultaneous conjugate match is unattainable.',
        },
      ],
    };
  }

  const sqrtDisc = Math.sqrt(disc1);
  // Solve C1·Γ_S² − B1·Γ_S + C1* = 0 for both signs, then pair with exact coupled Γ_L = Γ_out(Γ_S)*
  const solutions: ScmSolution[] = [];
  for (const sign of [-1, 1] as const) {
    const num = complex(B1 + sign * sqrtDisc, 0);
    const denom = complex(2 * C1.re, 2 * C1.im);
    const gS = complexDiv(num, denom);
    if (!gS || !isComplexFinite(gS)) continue;
    const { gammaOut } = computeLoadedReflections(s, gS, complex(0, 0));
    if (!gammaOut) continue;
    const gL = complexConj(gammaOut);
    solutions.push(
      evaluateCandidate(
        sign === -1 ? 'scm-minus' : 'scm-plus',
        sign === -1 ? 'Analytical Branch (−)' : 'Analytical Branch (+)',
        'analytical-quadratic',
        gS,
        gL
      )
    );
  }

  // Sort feasible passive solution first, never recommend an infeasible solution
  solutions.sort((a, b) => Number(b.isFeasible) - Number(a.isFeasible));
  const feasibleSol = solutions.find((sol) => sol.isFeasible) ?? null;

  let status: ScmStatus;
  let summary: string;
  if (feasibleSol) {
    status = 'feasible-solution';
    summary = `Feasible SCM found (${feasibleSol.label}): Γ_S = ${feasibleSol.gammaSMag.toFixed(3)} ∠${feasibleSol.gammaSPhaseDeg.toFixed(1)}°, Γ_L = ${feasibleSol.gammaLMag.toFixed(3)} ∠${feasibleSol.gammaLPhaseDeg.toFixed(1)}° (G_T = ${feasibleSol.transducerGain.db?.toFixed(2) ?? '—'} dB).`;
  } else if (solutions.length > 0) {
    status = 'no-passive-solution';
    summary = 'Mathematical SCM root(s) exist, but none satisfy passive & stable criteria (|Γ| ≤ 1 and |Γ_in|, |Γ_out| < 1).';
    diagnostics.push({
      severity: 'warning',
      code: 'SCM_INFEASIBLE',
      message: 'All mathematical SCM roots lie outside the passive unit disk or fail port stability; no solution is recommended.',
    });
  } else {
    status = 'singular';
    summary = 'SCM calculation hit a numerical singularity.';
  }

  return {
    frequencyHz,
    status,
    solutions,
    recommendedSolutionId: feasibleSol ? feasibleSol.id : null,
    summary,
    diagnostics,
  };
}

// ── Constant-Gain Circles (Exact Bilateral Equations) ────────────────

/**
 * Computes exact constant-gain circle for:
 * - 'operating' (G_P in Γ_L plane)
 * - 'available' (G_A in Γ_S plane)
 * - 'transducer-load' (G_T in Γ_L plane for fixed Γ_S)
 * - 'transducer-source' (G_T in Γ_S plane for fixed Γ_L)
 */
export function computeConstantGainCircle(params: {
  kind: GainCircleKind;
  sParams: TwoPortSParameters;
  targetGainDb: number;
  fixedGamma?: ComplexNumber;
  frequencyHz?: number;
}): GainCircle {
  const { kind, sParams: s, targetGainDb, fixedGamma = complex(0, 0), frequencyHz = 1e9 } = params;
  const plane: 'source' | 'load' =
    kind === 'available' || kind === 'transducer-source' ? 'source' : 'load';
  const targetGainLinear = Math.pow(10, targetGainDb / 10);

  if (!isSParamsFinite(s) || !Number.isFinite(targetGainDb) || !Number.isFinite(targetGainLinear) || targetGainLinear <= 0) {
    return {
      kind,
      plane,
      targetGainDb,
      targetGainLinear,
      normalizedGain: null,
      status: 'invalid-data',
      center: null,
      radius: null,
      intersectsPassiveDisk: null,
      note: 'Invalid S-parameters or non-finite target gain.',
    };
  }

  const s21MagSq = s.s21.re * s.s21.re + s.s21.im * s.s21.im;
  if (s21MagSq <= SINGULAR_TOL) {
    return {
      kind,
      plane,
      targetGainDb,
      targetGainLinear,
      normalizedGain: null,
      status: 'singular',
      center: null,
      radius: null,
      intersectsPassiveDisk: null,
      note: '|S21| ≈ 0; constant-gain circles are undefined.',
    };
  }

  // Handle transducer load/source circle for a fixed opposite termination
  if (kind === 'transducer-load' || kind === 'transducer-source') {
    if (!isComplexFinite(fixedGamma)) {
      return {
        kind,
        plane,
        targetGainDb,
        targetGainLinear,
        normalizedGain: null,
        status: 'invalid-data',
        center: null,
        radius: null,
        intersectsPassiveDisk: null,
        note: 'Fixed termination reflection coefficient is non-finite.',
      };
    }
    const baseGain =
      kind === 'transducer-load'
        ? computeAvailablePowerGain(s, fixedGamma)
        : computeOperatingPowerGain(s, fixedGamma);
    const { gammaOut, gammaIn } =
      kind === 'transducer-load'
        ? computeLoadedReflections(s, fixedGamma, complex(0, 0))
        : computeLoadedReflections(s, complex(0, 0), fixedGamma);
    const refGamma = kind === 'transducer-load' ? gammaOut : gammaIn;

    if (baseGain.status !== 'valid' || baseGain.linear === null || !refGamma) {
      return {
        kind,
        plane,
        targetGainDb,
        targetGainLinear,
        normalizedGain: null,
        status: 'singular',
        center: null,
        radius: null,
        intersectsPassiveDisk: null,
        note: `Cannot construct G_T circle: ${baseGain.note ?? 'opposite port reflection unavailable'}.`,
      };
    }

    const ratio = targetGainLinear / baseGain.linear;
    if (ratio > 1 + BOUNDARY_TOL) {
      return {
        kind,
        plane,
        targetGainDb,
        targetGainLinear,
        normalizedGain: ratio,
        status: 'not-achievable',
        center: null,
        radius: null,
        intersectsPassiveDisk: false,
        note: `Target G_T = ${targetGainDb.toFixed(2)} dB exceeds the ceiling ${baseGain.db!.toFixed(2)} dB at the fixed opposite termination.`,
      };
    }

    const refMagSq = refGamma.re * refGamma.re + refGamma.im * refGamma.im;
    const oneMinusRefSq = 1 - refMagSq;
    if (oneMinusRefSq <= SINGULAR_TOL) {
      return {
        kind,
        plane,
        targetGainDb,
        targetGainLinear,
        normalizedGain: ratio,
        status: 'singular',
        center: null,
        radius: null,
        intersectsPassiveDisk: null,
        note: 'Opposite port reflection |Γ| ≥ 1; passive transducer circle degenerates.',
      };
    }

    const m = ratio / oneMinusRefSq;
    const denom = 1 + m * refMagSq;
    const refConj = complexConj(refGamma);
    const center = complex((m * refConj.re) / denom, (m * refConj.im) / denom);
    const disc = Math.max(0, 1 - ratio);
    const radius = Math.sqrt(disc) / denom;
    const centerMag = complexMag(center);

    return {
      kind,
      plane,
      targetGainDb,
      targetGainLinear,
      normalizedGain: ratio,
      status: radius <= BOUNDARY_TOL ? 'point-match' : 'valid',
      center,
      radius,
      intersectsPassiveDisk: centerMag - radius <= 1 + BOUNDARY_TOL,
      note:
        radius <= BOUNDARY_TOL
          ? `Exact conjugate match point at G_T = ${targetGainDb.toFixed(2)} dB (fixed opposite port).`
          : `Exact G_T mismatch circle for fixed opposite termination (max ${baseGain.db!.toFixed(2)} dB).`,
    };
  }

  // Bilateral Operating (G_P in Γ_L plane) or Available (G_A in Γ_S plane)
  const gNorm = targetGainLinear / s21MagSq;
  const delta = computeDeterminant(s);
  const sSelf = kind === 'operating' ? s.s22 : s.s11;
  const sOther = kind === 'operating' ? s.s11 : s.s22;
  const sSelfSq = sSelf.re * sSelf.re + sSelf.im * sSelf.im;
  const deltaSq = delta.re * delta.re + delta.im * delta.im;
  const D = sSelfSq - deltaSq; // D2 for operating, D1 for available
  const C = complexSub(sSelf, complexMul(delta, complexConj(sOther))); // C2 or C1
  const CConj = complexConj(C);
  const s12s21Mag = complexMag(complexMul(s.s12, s.s21));

  const stab = analyzeTwoPortStabilityPoint(frequencyHz, s);
  const K = stab.k;

  const denom = 1 + gNorm * D;
  if (Math.abs(denom) <= SINGULAR_TOL) {
    return {
      kind,
      plane,
      targetGainDb,
      targetGainLinear,
      normalizedGain: gNorm,
      status: 'degenerate-line',
      center: null,
      radius: null,
      intersectsPassiveDisk: null,
      note: `Denominator (1 + g·D) ≈ 0 at ${targetGainDb.toFixed(2)} dB; contour degenerates into a straight line.`,
    };
  }

  // Exact discriminant expanded directly without losing precision for unilateral networks (K null)
  const sOtherSq = sOther.re * sOther.re + sOther.im * sOther.im;
  const discDirect =
    gNorm * gNorm * (C.re * C.re + C.im * C.im) +
    (1 - gNorm * (1 - sOtherSq)) * (1 + gNorm * D);
  const disc =
    K !== null && Number.isFinite(K)
      ? 1 - 2 * K * s12s21Mag * gNorm + s12s21Mag * s12s21Mag * gNorm * gNorm
      : discDirect;

  if (disc < -BOUNDARY_TOL) {
    return {
      kind,
      plane,
      targetGainDb,
      targetGainLinear,
      normalizedGain: gNorm,
      status: 'not-achievable',
      center: null,
      radius: null,
      intersectsPassiveDisk: false,
      note: `Target ${kind === 'operating' ? 'G_P' : 'G_A'} = ${targetGainDb.toFixed(2)} dB is not achievable (negative circle discriminant).`,
    };
  }

  const center = complex((gNorm * CConj.re) / denom, (gNorm * CConj.im) / denom);
  const radius = Math.sqrt(Math.max(0, disc)) / Math.abs(denom);
  const centerMag = complexMag(center);

  return {
    kind,
    plane,
    targetGainDb,
    targetGainLinear,
    normalizedGain: gNorm,
    status: radius <= BOUNDARY_TOL ? 'point-match' : 'valid',
    center,
    radius,
    intersectsPassiveDisk: centerMag - radius <= 1 + BOUNDARY_TOL,
    note:
      radius <= BOUNDARY_TOL
        ? `Circle collapses to a point (optimal conjugate match) at ${targetGainDb.toFixed(2)} dB.`
        : `Exact bilateral constant ${kind === 'operating' ? 'G_P' : 'G_A'} circle (g = ${gNorm.toFixed(3)}).`,
  };
}

// ── Single-Point & Frequency-Sweep Evaluators ────────────────────────

export function evaluateTwoPortGainPoint(
  frequencyHz: number,
  referenceImpedanceOhm: number,
  sParams: TwoPortSParameters,
  gammaS: ComplexNumber,
  gammaL: ComplexNumber
): GainEvaluationPoint {
  const diagnostics: GainDiagnostic[] = [];
  const stab = analyzeTwoPortStabilityPoint(frequencyHz, sParams, { sourceGamma: gammaS, loadGamma: gammaL });
  const { gammaIn, gammaOut } = computeLoadedReflections(sParams, gammaS, gammaL);
  const operatingGain = computeOperatingPowerGain(sParams, gammaL);
  const availableGain = computeAvailablePowerGain(sParams, gammaS);
  const transducerGain = computeTransducerPowerGain(sParams, gammaS, gammaL);
  const maxGains = computeMaxGains(frequencyHz, sParams);
  diagnostics.push(...maxGains.diagnostics);

  const gSMag = complexMag(gammaS);
  const gLMag = complexMag(gammaL);
  const isGammaSPassive = gSMag <= 1 + BOUNDARY_TOL;
  const isGammaLPassive = gLMag <= 1 + BOUNDARY_TOL;

  if (!isGammaSPassive) {
    diagnostics.push({
      severity: 'warning',
      code: 'ACTIVE_GAMMA_S',
      message: `Source |Γ_S| = ${gSMag.toFixed(4)} > 1 is active (outside passive unit disk).`,
    });
  }
  if (!isGammaLPassive) {
    diagnostics.push({
      severity: 'warning',
      code: 'ACTIVE_GAMMA_L',
      message: `Load |Γ_L| = ${gLMag.toFixed(4)} > 1 is active (outside passive unit disk).`,
    });
  }

  return {
    frequencyHz,
    referenceImpedanceOhm,
    gammaS,
    gammaL,
    gammaSMag: gSMag,
    gammaLMag: gLMag,
    gammaSPhaseDeg: complexPhaseDeg(gammaS),
    gammaLPhaseDeg: complexPhaseDeg(gammaL),
    isGammaSPassive,
    isGammaLPassive,
    gammaIn,
    gammaOut,
    gammaInMag: gammaIn ? complexMag(gammaIn) : null,
    gammaOutMag: gammaOut ? complexMag(gammaOut) : null,
    operatingGain,
    availableGain,
    transducerGain,
    mag: maxGains.mag,
    msg: maxGains.msg,
    stabilityClassification: stab.terminationAnalysis?.classification ?? stab.classification,
    diagnostics,
  };
}

export function analyzeTwoPortGainDataset(
  dataset: TwoPortDataset,
  gammaS: ComplexNumber,
  gammaL: ComplexNumber
): TwoPortGainDataset {
  const points: GainFrequencyPoint[] = dataset.points.map((pt) => ({
    frequencyHz: pt.frequencyHz,
    evaluation: evaluateTwoPortGainPoint(
      pt.frequencyHz,
      dataset.referenceImpedanceOhm,
      pt.sParams,
      gammaS,
      gammaL
    ),
    scm: solveSimultaneousConjugateMatch(pt.frequencyHz, pt.sParams),
  }));

  let magValidCount = 0;
  let msgValidCount = 0;
  let scmFeasibleCount = 0;
  let peakTransducerGainDb: { frequencyHz: number; value: number } | null = null;
  let peakMagDb: { frequencyHz: number; value: number } | null = null;

  for (const pt of points) {
    if (pt.evaluation.mag.status === 'valid' && pt.evaluation.mag.db !== null) {
      magValidCount += 1;
      if (peakMagDb === null || pt.evaluation.mag.db > peakMagDb.value) {
        peakMagDb = { frequencyHz: pt.frequencyHz, value: pt.evaluation.mag.db };
      }
    }
    if (pt.evaluation.msg.status === 'valid' && pt.evaluation.msg.db !== null) {
      msgValidCount += 1;
    }
    if (pt.scm.status === 'feasible-solution') {
      scmFeasibleCount += 1;
    }
    if (pt.evaluation.transducerGain.status === 'valid' && pt.evaluation.transducerGain.db !== null) {
      if (peakTransducerGainDb === null || pt.evaluation.transducerGain.db > peakTransducerGainDb.value) {
        peakTransducerGainDb = { frequencyHz: pt.frequencyHz, value: pt.evaluation.transducerGain.db };
      }
    }
  }

  const overallNote =
    points.length === 0
      ? 'No frequency points available for gain analysis.'
      : `Feasible SCM at ${scmFeasibleCount}/${points.length} point(s); MAG valid at ${magValidCount}/${points.length}; MSG available at ${msgValidCount}/${points.length}.`;

  return {
    datasetId: dataset.id,
    datasetName: dataset.name,
    sourceKind: dataset.sourceKind,
    referenceImpedanceOhm: dataset.referenceImpedanceOhm,
    gammaS,
    gammaL,
    points,
    summary: {
      totalPoints: points.length,
      magValidCount,
      msgValidCount,
      scmFeasibleCount,
      peakTransducerGainDb,
      peakMagDb,
      overallNote,
    },
    assumptions: GAIN_ASSUMPTIONS,
  };
}

export function buildGainReportData(params: {
  gainDataset: TwoPortGainDataset;
  selectedIndex: number;
  activeGainCircles: readonly GainCircle[];
}): GainReportData | null {
  const { gainDataset, selectedIndex, activeGainCircles } = params;
  if (gainDataset.points.length === 0) return null;
  const safeIdx = Math.max(0, Math.min(selectedIndex, gainDataset.points.length - 1));
  const pt = gainDataset.points[safeIdx];
  return {
    datasetName: gainDataset.datasetName,
    sourceKind: gainDataset.sourceKind,
    referenceImpedanceOhm: gainDataset.referenceImpedanceOhm,
    startHz: gainDataset.points[0].frequencyHz,
    stopHz: gainDataset.points[gainDataset.points.length - 1].frequencyHz,
    pointCount: gainDataset.points.length,
    selectedFrequencyHz: pt.frequencyHz,
    selectedEvaluation: pt.evaluation,
    selectedScm: pt.scm,
    activeGainCircles,
    summary: gainDataset.summary,
    assumptions: gainDataset.assumptions,
  };
}
