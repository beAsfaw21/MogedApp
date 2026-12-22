import type { ComplexNumber } from '../../types/virtualLabComplexImpedance';
import type {
  ComponentModelMode,
  IdealVsNonIdealComparison,
  LossAwareBandwidthSummary,
  LossAwareEvaluationResult,
  LossAwareObjectiveKind,
  LossAwareObjectiveWeights,
  LossAwareSweepPoint,
  MatchingDesignExportV2,
  MatchingElementModelMap,
  MatchingModelReportSummary,
  MatchingNetworkClassification,
  ModelValidityRegion,
} from '../../types/virtualLabComponentModels';
import type {
  MatchingComponentConstraints,
  MatchingDesignExportV1,
  MatchingElement,
  MatchingNetworkCandidate,
  MatchingOptimizationResult,
  MatchingSweepConfig,
} from '../../types/virtualLabMatching';
import type { TwoPortAbcdParameters } from '../../types/virtualLabSParameters';
import { SPEED_OF_LIGHT_M_PER_S } from '../../types/virtualLabTransmissionLine';
import {
  complex,
  complexAdd,
  complexDiv,
  complexMag,
  complexMul,
  complexSub,
  generateFrequencyGrid,
  impedanceToSmithCoord,
  isComplexFinite,
} from './complexImpedance';
import { STANDARD_NOISE_TEMP_K } from '../../types/virtualLabCascadedNoise';
import {
  COMPONENT_MODEL_ASSUMPTIONS,
  describeComponentModel,
  evaluateInductorPoint,
  evaluateCapacitorPoint,
  evaluateResistorPoint,
  evaluateMatchingElementWithModel,
  evaluatePassiveThermalNoise,
  getEffectiveModelForElement,
} from './componentModels';
import { abcdToS, multiplyAbcdMatrices } from './sParameters';
import {
  computeGeneralizedReflection,
  computeInputImpedanceFromAbcd,
  computeOutputImpedanceFromAbcd,
  evaluateMatchingSweep,
  importMatchingDesignJson,
} from './matchingSynthesis';

const SINGULAR_TOL = 1e-12;

function identityAbcd(): TwoPortAbcdParameters {
  return {
    a: complex(1, 0),
    b: complex(0, 0),
    c: complex(0, 0),
    d: complex(1, 0),
  };
}

function worstValidity(a: ModelValidityRegion, b: ModelValidityRegion): ModelValidityRegion {
  const rank: Record<ModelValidityRegion, number> = {
    valid: 0,
    'approaching-srf': 1,
    'near-srf': 2,
    'beyond-srf': 3,
    invalid: 4,
  };
  return rank[b] > rank[a] ? b : a;
}

function reflectionToReturnLossDb(gammaMag: number): number | null {
  if (!Number.isFinite(gammaMag) || gammaMag < 0) return null;
  if (gammaMag <= 1e-12) return Infinity;
  return -20 * Math.log10(gammaMag);
}

function reflectionToVswr(gammaMag: number): number | null {
  if (!Number.isFinite(gammaMag) || gammaMag < 0) return null;
  if (gammaMag >= 1 - 1e-12) return Infinity;
  return (1 + gammaMag) / (1 - gammaMag);
}

function linToDb(val: number): number | null {
  if (!Number.isFinite(val)) return null;
  if (val <= 0) return -Infinity;
  return 10 * Math.log10(val);
}

function isTwoPortPassive(s: { s11: ComplexNumber; s12: ComplexNumber; s21: ComplexNumber; s22: ComplexNumber }): boolean {
  // Check I − S†S ⪰ 0 using exact 2x2 Hermitian principal minors
  const s11sq = s.s11.re * s.s11.re + s.s11.im * s.s11.im;
  const s21sq = s.s21.re * s.s21.re + s.s21.im * s.s21.im;
  const s12sq = s.s12.re * s.s12.re + s.s12.im * s.s12.im;
  const s22sq = s.s22.re * s.s22.re + s.s22.im * s.s22.im;
  const h11 = 1 - s11sq - s21sq;
  const h22 = 1 - s12sq - s22sq;
  const h12re = -(s.s11.re * s.s12.re + s.s11.im * s.s12.im + s.s21.re * s.s22.re + s.s21.im * s.s22.im);
  const h12im = -(s.s11.re * s.s12.im - s.s11.im * s.s12.re + s.s21.re * s.s22.im - s.s21.im * s.s22.re);
  const det = h11 * h22 - (h12re * h12re + h12im * h12im);
  const tol = 1e-6;
  return h11 >= -tol && h22 >= -tol && det >= -tol;
}

/**
 * Computes exact power gains (G_A, G_P, G_T) between arbitrary passive complex
 * source Z_S and load Z_L referenced to real positive Z0:
 *   Γ_S = (Z_S − Z0)/(Z_S + Z0),  Γ_L = (Z_L − Z0)/(Z_L + Z0)
 */
function computeArbitraryTerminationGainsDb(
  s: { s11: ComplexNumber; s12: ComplexNumber; s21: ComplexNumber; s22: ComplexNumber },
  zSource: ComplexNumber,
  zLoad: ComplexNumber,
  z0Ohm: number
): { availableGainDb: number | null; operatingGainDb: number | null; transducerGainDb: number | null } {
  const z0 = complex(z0Ohm, 0);
  const gS = complexDiv(complexSub(zSource, z0), complexAdd(zSource, z0));
  const gL = complexDiv(complexSub(zLoad, z0), complexAdd(zLoad, z0));
  if (!gS || !gL) {
    return { availableGainDb: null, operatingGainDb: null, transducerGainDb: null };
  }
  const gSMagSq = gS.re * gS.re + gS.im * gS.im;
  const gLMagSq = gL.re * gL.re + gL.im * gL.im;
  const s21MagSq = s.s21.re * s.s21.re + s.s21.im * s.s21.im;
  const s12s21 = complexMul(s.s12, s.s21);

  const dIn = complexSub(complex(1, 0), complexMul(s.s11, gS));
  const dOut = complexSub(complex(1, 0), complexMul(s.s22, gL));
  const dInSq = dIn.re * dIn.re + dIn.im * dIn.im;
  const dOutSq = dOut.re * dOut.re + dOut.im * dOut.im;

  // Γ_in = S11 + S12·S21·Γ_L / (1 − S22·Γ_L)
  // Γ_out = S22 + S12·S21·Γ_S / (1 − S11·Γ_S)
  let operatingGainDb: number | null = null;
  let transducerGainDb: number | null = null;
  if (dOutSq > SINGULAR_TOL) {
    const gIn = complexAdd(s.s11, complexDiv(complexMul(s12s21, gL), dOut)!);
    const gInSq = gIn.re * gIn.re + gIn.im * gIn.im;
    if (gInSq < 1 - 1e-12 && gLMagSq < 1 - 1e-12) {
      operatingGainDb = linToDb((s21MagSq * (1 - gLMagSq)) / (dOutSq * (1 - gInSq)));
    }
    const denomT = complexSub(complex(1, 0), complexMul(gS, gIn));
    const denomTSq = denomT.re * denomT.re + denomT.im * denomT.im;
    if (denomTSq > SINGULAR_TOL && gSMagSq < 1 - 1e-12 && gLMagSq < 1 - 1e-12) {
      transducerGainDb = linToDb(((1 - gSMagSq) * s21MagSq * (1 - gLMagSq)) / (dOutSq * denomTSq));
    }
  }

  let availableGainDb: number | null = null;
  if (dInSq > SINGULAR_TOL && gSMagSq < 1 - 1e-12) {
    const gOut = complexAdd(s.s22, complexDiv(complexMul(s12s21, gS), dIn)!);
    const gOutSq = gOut.re * gOut.re + gOut.im * gOut.im;
    if (gOutSq < 1 - 1e-12) {
      availableGainDb = linToDb(((1 - gSMagSq) * s21MagSq) / (dInSq * (1 - gOutSq)));
    }
  }

  return { availableGainDb, operatingGainDb, transducerGainDb };
}

function computeBandwidthSummary(
  points: readonly LossAwareSweepPoint[],
  centerFrequencyHz: number,
  targetReturnLossDb: number
): LossAwareBandwidthSummary {
  const maxGammaMag = 10 ** (-targetReturnLossDb / 20);
  if (points.length === 0) {
    return {
      targetReturnLossDb,
      maxGammaMag,
      centerMatched: false,
      lowerEdgeHz: null,
      upperEdgeHz: null,
      bandwidthHz: null,
      fractionalBandwidthPct: null,
      matchedPointCount: 0,
      totalPointCount: 0,
      bestReturnLossDb: null,
      bestReturnLossHz: null,
    };
  }

  let matchedCount = 0;
  let bestRl: number | null = null;
  let bestRlHz: number | null = null;
  let centerIdx = 0;
  let minFreqDiff = Infinity;

  points.forEach((p, idx) => {
    if (p.isMatched) matchedCount += 1;
    if (p.valid && p.returnLossDb !== null && (bestRl === null || p.returnLossDb > bestRl)) {
      bestRl = p.returnLossDb;
      bestRlHz = p.frequencyHz;
    }
    const diff = Math.abs(p.frequencyHz - centerFrequencyHz);
    if (diff < minFreqDiff) {
      minFreqDiff = diff;
      centerIdx = idx;
    }
  });

  const centerMatched = points[centerIdx]?.isMatched ?? false;
  if (!centerMatched) {
    return {
      targetReturnLossDb,
      maxGammaMag,
      centerMatched: false,
      lowerEdgeHz: null,
      upperEdgeHz: null,
      bandwidthHz: null,
      fractionalBandwidthPct: null,
      matchedPointCount: matchedCount,
      totalPointCount: points.length,
      bestReturnLossDb: bestRl,
      bestReturnLossHz: bestRlHz,
    };
  }

  let lo = centerIdx;
  while (lo > 0 && points[lo - 1].isMatched) lo -= 1;
  let hi = centerIdx;
  while (hi < points.length - 1 && points[hi + 1].isMatched) hi += 1;

  const lowerEdgeHz = points[lo].frequencyHz;
  const upperEdgeHz = points[hi].frequencyHz;
  const bandwidthHz = upperEdgeHz - lowerEdgeHz;
  const fractionalBandwidthPct = centerFrequencyHz > 0 ? (bandwidthHz / centerFrequencyHz) * 100 : null;

  return {
    targetReturnLossDb,
    maxGammaMag,
    centerMatched: true,
    lowerEdgeHz,
    upperEdgeHz,
    bandwidthHz,
    fractionalBandwidthPct,
    matchedPointCount: matchedCount,
    totalPointCount: points.length,
    bestReturnLossDb: bestRl,
    bestReturnLossHz: bestRlHz,
  };
}

function evaluateNetworkAbcdWithModels(
  elements: readonly MatchingElement[],
  frequencyHz: number,
  modelMap: MatchingElementModelMap | null | undefined,
  forceIdeal: boolean
): {
  abcd: TwoPortAbcdParameters | null;
  validityRegion: ModelValidityRegion;
  warnings: readonly string[];
} {
  let acc = identityAbcd();
  let worst: ModelValidityRegion = 'valid';
  const warnings: string[] = [];
  for (const el of elements) {
    const model = forceIdeal ? null : getEffectiveModelForElement(el, modelMap);
    const res = evaluateMatchingElementWithModel(el, frequencyHz, model);
    worst = worstValidity(worst, res.validityRegion);
    res.warnings.forEach((w) => warnings.push(`${el.label}: ${w}`));
    if (!res.abcd) {
      return { abcd: null, validityRegion: 'invalid', warnings };
    }
    acc = multiplyAbcdMatrices(acc, res.abcd);
  }
  return { abcd: acc, validityRegion: worst, warnings };
}

function classifyNetworkOutcome(
  modelMode: ComponentModelMode,
  centerPoint: LossAwareSweepPoint | null,
  candidateMeetsConstraints: boolean
): MatchingNetworkClassification {
  if (!candidateMeetsConstraints) return 'component-constrained';
  if (
    modelMode === 'ideal' &&
    centerPoint &&
    centerPoint.valid &&
    centerPoint.gammaMatchMag !== null &&
    centerPoint.gammaMatchMag <= 1e-4
  ) {
    return 'ideal-exact-match';
  }
  return 'practical-lossy-match';
}

// ── Primary Loss-Aware Matching Network Evaluator ────────────────────

export function evaluateMatchingNetworkLossAware(params: {
  candidate: MatchingNetworkCandidate;
  sweepConfig: MatchingSweepConfig;
  modelMap?: MatchingElementModelMap | null;
  forceIdeal?: boolean;
  physicalTempK?: number;
  referenceTempK?: number;
  noiseAccountingMode?: 'component-thermal' | 'equivalent-noise-parameters' | 'none';
}): LossAwareEvaluationResult {
  const {
    candidate,
    sweepConfig,
    modelMap,
    forceIdeal = false,
    physicalTempK = STANDARD_NOISE_TEMP_K,
    referenceTempK = STANDARD_NOISE_TEMP_K,
    noiseAccountingMode = 'component-thermal',
  } = params;

  const hasAnyNonIdeal =
    !forceIdeal &&
    candidate.elements.some((el) => getEffectiveModelForElement(el, modelMap).mode === 'non-ideal');
  const modelMode: ComponentModelMode = hasAnyNonIdeal ? 'non-ideal' : 'ideal';
  const maxGammaMag = 10 ** (-sweepConfig.targetReturnLossDb / 20);
  const warnings: string[] = [];

  const gridRes = generateFrequencyGrid({
    startHz: sweepConfig.startHz,
    stopHz: sweepConfig.stopHz,
    points: sweepConfig.points,
    spacing: sweepConfig.spacing,
  });

  if (!gridRes.ok || !gridRes.value) {
    return {
      ok: false,
      error: gridRes.ok ? 'Unable to generate frequency grid.' : gridRes.error,
      modelMode,
      classification: 'component-constrained',
      referenceTempK,
      physicalTempK,
      noiseAccountingMode,
      centerFrequencyHz: candidate.centerFrequencyHz,
      centerPoint: null,
      sweepConfig: {
        startHz: sweepConfig.startHz,
        stopHz: sweepConfig.stopHz,
        points: sweepConfig.points,
        spacing: sweepConfig.spacing,
        targetReturnLossDb: sweepConfig.targetReturnLossDb,
      },
      points: [],
      bandwidth: computeBandwidthSummary([], candidate.centerFrequencyHz, sweepConfig.targetReturnLossDb),
      elementSummaries: [],
      isPassiveAllPoints: true,
      warnings: [],
      assumptions: COMPONENT_MODEL_ASSUMPTIONS,
    };
  }

  const z0 = candidate.referenceImpedanceOhm;
  const zS = candidate.sourceImpedance;
  const zL = candidate.loadImpedance;
  const gSForNoise = complexDiv(complexSub(zS, complex(z0, 0)), complexAdd(zS, complex(z0, 0))) ?? complex(0, 0);

  let isPassiveAll = true;
  const warningSet = new Set<string>();
  const points: LossAwareSweepPoint[] = [];

  const evalSingleFreq = (fHz: number): LossAwareSweepPoint => {
    const net = evaluateNetworkAbcdWithModels(candidate.elements, fHz, modelMap, forceIdeal);
    net.warnings.forEach((w) => warningSet.add(w));
    if (!net.abcd) {
      return {
        frequencyHz: fHz,
        valid: false,
        validityRegion: net.validityRegion,
        hasWarning: net.warnings.length > 0,
        sParams: null,
        inputImpedance: null,
        outputImpedance: null,
        gammaMatch: null,
        gammaMatchMag: null,
        returnLossDb: null,
        insertionLossDb: null,
        availableGainDb: null,
        operatingGainDb: null,
        transducerGainDb: null,
        vswr: null,
        smithX: null,
        smithY: null,
        isMatched: false,
        thermalNoise: null,
        warnings: net.warnings,
      };
    }

    const sRes = abcdToS(net.abcd, z0);
    if (!sRes.ok || !isComplexFinite(sRes.value.s11) || !isComplexFinite(sRes.value.s21)) {
      return {
        frequencyHz: fHz,
        valid: false,
        validityRegion: 'invalid',
        hasWarning: true,
        sParams: null,
        inputImpedance: null,
        outputImpedance: null,
        gammaMatch: null,
        gammaMatchMag: null,
        returnLossDb: null,
        insertionLossDb: null,
        availableGainDb: null,
        operatingGainDb: null,
        transducerGainDb: null,
        vswr: null,
        smithX: null,
        smithY: null,
        isMatched: false,
        thermalNoise: null,
        warnings: [...net.warnings, 'S-parameter conversion singular at this frequency.'],
      };
    }

    const s = sRes.value;
    if (!isTwoPortPassive(s)) {
      isPassiveAll = false;
      warningSet.add('Numerical passivity violation detected at one or more frequencies.');
    }

    const zIn = computeInputImpedanceFromAbcd(net.abcd, zL);
    const zOut = computeOutputImpedanceFromAbcd(net.abcd, zS);
    const gMatch = zIn ? computeGeneralizedReflection(zIn, zS) : null;
    const gMag = gMatch ? complexMag(gMatch) : null;
    const returnLossDb = gMag !== null ? reflectionToReturnLossDb(gMag) : null;
    const vswr = gMag !== null ? reflectionToVswr(gMag) : null;
    const s21Mag = complexMag(s.s21);
    const insertionLossDb = s21Mag > 1e-12 ? -20 * Math.log10(s21Mag) : Infinity;
    const gains = computeArbitraryTerminationGainsDb(s, zS, zL, z0);
    const smith = zIn ? impedanceToSmithCoord(zIn, complex(z0, 0)) : null;

    const tnRaw = evaluatePassiveThermalNoise({
      sParams: s,
      sourceGamma: gSForNoise,
      physicalTempK,
      referenceTempK,
      noiseAccountingMode,
    });
    const thermalNoise = { ...tnRaw, frequencyHz: fHz };

    const isMatched =
      net.validityRegion !== 'invalid' &&
      gMag !== null &&
      Number.isFinite(gMag) &&
      gMag <= maxGammaMag;

    return {
      frequencyHz: fHz,
      valid: true,
      validityRegion: net.validityRegion,
      hasWarning: net.warnings.length > 0,
      sParams: s,
      inputImpedance: zIn,
      outputImpedance: zOut,
      gammaMatch: gMatch,
      gammaMatchMag: gMag,
      returnLossDb,
      insertionLossDb,
      availableGainDb: gains.availableGainDb,
      operatingGainDb: gains.operatingGainDb,
      transducerGainDb: gains.transducerGainDb,
      vswr,
      smithX: smith ? smith.x : null,
      smithY: smith ? smith.y : null,
      isMatched,
      thermalNoise,
      warnings: net.warnings,
    };
  };

  for (const fHz of gridRes.value) {
    points.push(evalSingleFreq(fHz));
  }

  const centerPoint = evalSingleFreq(candidate.centerFrequencyHz);
  const bandwidth = computeBandwidthSummary(points, candidate.centerFrequencyHz, sweepConfig.targetReturnLossDb);

  const elementSummaries = candidate.elements.map((el) => {
    const m = forceIdeal ? null : getEffectiveModelForElement(el, modelMap);
    const eff = m ?? { kind: 'inductor', mode: 'ideal', lossSpec: 'none', parasiticSpec: 'none' };
    let srfHz: number | null = null;
    let esrAtCenterOhm: number | null = null;
    let qAtCenter: number | null = null;
    let validityAtCenter: ModelValidityRegion = 'valid';
    let elWarnings: readonly string[] = [];

    if (m && m.mode === 'non-ideal') {
      if (m.kind === 'inductor' && el.inductanceH) {
        const pt = evaluateInductorPoint(el.inductanceH, candidate.centerFrequencyHz, m);
        srfHz = pt.selfResonantFrequencyHz;
        esrAtCenterOhm = pt.esrOhm;
        qAtCenter = pt.qualityFactor;
        validityAtCenter = pt.validityRegion;
        elWarnings = pt.warnings;
      } else if (m.kind === 'capacitor' && el.capacitanceF) {
        const pt = evaluateCapacitorPoint(el.capacitanceF, candidate.centerFrequencyHz, m);
        srfHz = pt.selfResonantFrequencyHz;
        esrAtCenterOhm = pt.esrOhm;
        qAtCenter = pt.qualityFactor;
        validityAtCenter = pt.validityRegion;
        elWarnings = pt.warnings;
      } else if (m.kind === 'resistor' && el.resistanceOhm !== undefined) {
        const pt = evaluateResistorPoint(el.resistanceOhm, candidate.centerFrequencyHz, m);
        srfHz = pt.selfResonantFrequencyHz;
        esrAtCenterOhm = pt.esrOhm;
        qAtCenter = pt.qualityFactor;
        validityAtCenter = pt.validityRegion;
        elWarnings = pt.warnings;
      }
    }

    return {
      elementId: el.id,
      label: el.label,
      modelMode: (m ? m.mode : 'ideal') as ComponentModelMode,
      summary: m ? describeComponentModel(el, m) : 'Ideal lossless',
      selfResonantFrequencyHz: srfHz,
      esrAtCenterOhm,
      qAtCenter,
      validityAtCenter,
      warnings: elWarnings,
    };
  });

  if (noiseAccountingMode === 'equivalent-noise-parameters') {
    warnings.push('Thermal noise from component models suppressed because equivalent IEEE noise parameters are selected (prevents double-counting).');
  }
  warningSet.forEach((w) => warnings.push(w));

  return {
    ok: true,
    modelMode,
    classification: classifyNetworkOutcome(modelMode, centerPoint, candidate.meetsConstraints),
    referenceTempK,
    physicalTempK,
    noiseAccountingMode,
    centerFrequencyHz: candidate.centerFrequencyHz,
    centerPoint,
    sweepConfig: {
      startHz: sweepConfig.startHz,
      stopHz: sweepConfig.stopHz,
      points: sweepConfig.points,
      spacing: sweepConfig.spacing,
      targetReturnLossDb: sweepConfig.targetReturnLossDb,
    },
    points,
    bandwidth,
    elementSummaries,
    isPassiveAllPoints: isPassiveAll,
    warnings,
    assumptions: COMPONENT_MODEL_ASSUMPTIONS,
  };
}

// ── Ideal vs Non-Ideal Comparison ────────────────────────────────────

export function compareIdealVsNonIdeal(params: {
  candidate: MatchingNetworkCandidate;
  sweepConfig: MatchingSweepConfig;
  modelMap: MatchingElementModelMap;
  physicalTempK?: number;
  referenceTempK?: number;
  noiseAccountingMode?: 'component-thermal' | 'equivalent-noise-parameters' | 'none';
}): IdealVsNonIdealComparison {
  const ideal = evaluateMatchingNetworkLossAware({
    candidate: params.candidate,
    sweepConfig: params.sweepConfig,
    modelMap: null,
    forceIdeal: true,
    physicalTempK: params.physicalTempK,
    referenceTempK: params.referenceTempK,
    noiseAccountingMode: params.noiseAccountingMode,
  });
  const nonIdeal = evaluateMatchingNetworkLossAware({
    candidate: params.candidate,
    sweepConfig: params.sweepConfig,
    modelMap: params.modelMap,
    forceIdeal: false,
    physicalTempK: params.physicalTempK,
    referenceTempK: params.referenceTempK,
    noiseAccountingMode: params.noiseAccountingMode,
  });

  const subFinite = (a: number | null | undefined, b: number | null | undefined): number | null => {
    if (a === null || a === undefined || b === null || b === undefined) return null;
    if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
    return a - b;
  };

  const ic = ideal.centerPoint;
  const nc = nonIdeal.centerPoint;
  const deltaRl = subFinite(nc?.returnLossDb, ic?.returnLossDb);
  const deltaIl = subFinite(nc?.insertionLossDb, ic?.insertionLossDb);
  const deltaGt = subFinite(nc?.transducerGainDb, ic?.transducerGainDb);
  const deltaBw = subFinite(nonIdeal.bandwidth.bandwidthHz, ideal.bandwidth.bandwidthHz);
  const deltaNf = subFinite(nc?.thermalNoise?.noiseFigureDb, ic?.thermalNoise?.noiseFigureDb);

  const notes: string[] = [
    `Ideal classification: ${ideal.classification}. Non-ideal classification: ${nonIdeal.classification}.`,
  ];
  if (deltaGt !== null) {
    notes.push(`Transducer gain shift at f0 due to finite Q/ESR/line loss: ${deltaGt.toFixed(3)} dB.`);
  }
  if (deltaNf !== null) {
    notes.push(`Passive thermal noise figure increase at f0: +${Math.max(0, deltaNf).toFixed(3)} dB.`);
  }
  if (nonIdeal.points.some((p) => p.validityRegion === 'near-srf' || p.validityRegion === 'beyond-srf')) {
    notes.push('One or more frequencies enter near/beyond self-resonance (validity warnings shown on plots).');
  }

  return {
    ideal,
    nonIdeal,
    deltaReturnLossAtCenterDb: deltaRl,
    deltaInsertionLossAtCenterDb: deltaIl,
    deltaTransducerGainAtCenterDb: deltaGt,
    deltaBandwidthHz: deltaBw,
    deltaNoiseFigureAtCenterDb: deltaNf,
    notes,
  };
}

// ── Loss-Aware Bounded Local Optimization ────────────────────────────

export interface LossAwareOptimizationResult extends MatchingOptimizationResult {
  readonly objectiveKind: LossAwareObjectiveKind;
  readonly modelMode: ComponentModelMode;
  readonly idealVsNonIdealAfter: IdealVsNonIdealComparison;
}

function scoreLossAwareObjective(
  evalRes: LossAwareEvaluationResult,
  objectiveKind: LossAwareObjectiveKind,
  weights?: LossAwareObjectiveWeights
): number {
  const validPts = evalRes.points.filter((p) => p.valid);
  if (validPts.length === 0) return Infinity;

  const meanGammaSq =
    validPts.reduce((acc, p) => acc + (p.gammaMatchMag !== null ? p.gammaMatchMag * p.gammaMatchMag : 1), 0) /
    validPts.length;
  const meanGtLin =
    validPts.reduce((acc, p) => {
      if (p.transducerGainDb === null || !Number.isFinite(p.transducerGainDb)) return acc;
      return acc + 10 ** (p.transducerGainDb / 10);
    }, 0) / validPts.length;
  const meanLossDb =
    validPts.reduce((acc, p) => acc + (p.insertionLossDb !== null && Number.isFinite(p.insertionLossDb) ? p.insertionLossDb : 20), 0) /
    validPts.length;
  const bwFrac =
    evalRes.bandwidth.bandwidthHz !== null && evalRes.centerFrequencyHz > 0
      ? evalRes.bandwidth.bandwidthHz / evalRes.centerFrequencyHz
      : 0;

  // All objectives formulated as minimization scores
  switch (objectiveKind) {
    case 'min-reflection':
      return meanGammaSq;
    case 'max-transducer-gain':
      return -meanGtLin;
    case 'max-bandwidth':
      return -bwFrac + 0.05 * meanGammaSq;
    case 'min-insertion-loss':
      return meanLossDb;
    case 'weighted-multi-objective': {
      const wR = weights?.reflectionWeight ?? 1.0;
      const wG = weights?.transducerGainWeight ?? 1.0;
      const wB = weights?.bandwidthWeight ?? 0.5;
      const wL = weights?.lossWeight ?? 0.5;
      return wR * meanGammaSq + wG * (1 - meanGtLin) + wB * (1 - bwFrac) + wL * (meanLossDb / 10);
    }
  }
}

function stubPhysicalLengthM(deg: number, f0: number, vf: number): number {
  return (deg / 360) * ((SPEED_OF_LIGHT_M_PER_S * vf) / f0);
}

/**
 * Bounded local coordinate search optimizing passive component values with
 * non-ideal component models included. Does NOT guarantee global optimality.
 */
export function optimizeMatchingLossAware(params: {
  candidate: MatchingNetworkCandidate;
  sweepConfig: MatchingSweepConfig;
  modelMap: MatchingElementModelMap;
  objectiveKind?: LossAwareObjectiveKind;
  objectiveWeights?: LossAwareObjectiveWeights;
  constraints?: MatchingComponentConstraints;
  physicalTempK?: number;
  referenceTempK?: number;
  maxIterations?: number;
}): LossAwareOptimizationResult {
  const {
    candidate,
    sweepConfig,
    modelMap,
    objectiveKind = 'weighted-multi-objective',
    objectiveWeights,
    constraints,
    physicalTempK = STANDARD_NOISE_TEMP_K,
    referenceTempK = STANDARD_NOISE_TEMP_K,
  } = params;
  const maxIter = Math.max(5, Math.min(120, params.maxIterations ?? 32));

  const initialComp = compareIdealVsNonIdeal({
    candidate,
    sweepConfig,
    modelMap,
    physicalTempK,
    referenceTempK,
  });
  const initialSweep = evaluateMatchingSweep(candidate, sweepConfig);
  const objBefore = scoreLossAwareObjective(initialComp.nonIdeal, objectiveKind, objectiveWeights);

  if (!initialComp.nonIdeal.ok || !initialSweep.ok) {
    return {
      ok: false,
      error: initialComp.nonIdeal.error ?? initialSweep.error ?? 'Invalid sweep for loss-aware optimization.',
      objectiveKind,
      modelMode: initialComp.nonIdeal.modelMode,
      objectiveDescription: `Loss-aware objective: ${objectiveKind}`,
      objectiveBefore: Infinity,
      objectiveAfter: Infinity,
      iterations: 0,
      improved: false,
      optimizedCandidate: candidate,
      optimizedSweep: initialSweep,
      idealVsNonIdealAfter: initialComp,
      isGlobalOptimumGuaranteed: false,
      notes: [],
    };
  }

  type Tunable = { index: number; field: 'inductanceH' | 'capacitanceF' | 'electricalLengthDeg'; min: number; max: number };
  const tunable: Tunable[] = [];
  candidate.elements.forEach((el, index) => {
    if (el.inductanceH !== undefined && el.inductanceH > 0) {
      tunable.push({
        index,
        field: 'inductanceH',
        min: Math.max(1e-13, constraints?.minInductanceH ?? el.inductanceH * 0.25),
        max: constraints?.maxInductanceH ?? el.inductanceH * 4,
      });
    } else if (el.capacitanceF !== undefined && el.capacitanceF > 0) {
      tunable.push({
        index,
        field: 'capacitanceF',
        min: Math.max(1e-16, constraints?.minCapacitanceF ?? el.capacitanceF * 0.25),
        max: constraints?.maxCapacitanceF ?? el.capacitanceF * 4,
      });
    } else if (el.electricalLengthDeg !== undefined && el.electricalLengthDeg > 0) {
      tunable.push({
        index,
        field: 'electricalLengthDeg',
        min: Math.max(0.5, constraints?.minElectricalLengthDeg ?? 0.5),
        max: Math.min(179.5, constraints?.maxElectricalLengthDeg ?? 179.5),
      });
    }
  });

  let bestElements = candidate.elements.map((e) => ({ ...e }));
  let bestObj = objBefore;
  let stepRel = 0.12;
  let iter = 0;

  while (iter < maxIter && stepRel > 5e-4 && tunable.length > 0) {
    let improvedRound = false;
    for (const p of tunable) {
      const cur = bestElements[p.index][p.field] ?? 0;
      const trials =
        p.field === 'electricalLengthDeg'
          ? [cur + stepRel * 20, cur - stepRel * 20]
          : [cur * (1 + stepRel), cur / (1 + stepRel)];
      for (const raw of trials) {
        const clamped = Math.max(p.min, Math.min(p.max, raw));
        if (Math.abs(clamped - cur) <= 1e-18) continue;
        const nextEls = bestElements.map((e, idx) => {
          if (idx !== p.index) return e;
          if (p.field === 'electricalLengthDeg') {
            const vf = e.velocityFactor ?? 1;
            return {
              ...e,
              electricalLengthDeg: clamped,
              electricalLengthWavelengths: clamped / 360,
              lengthM: stubPhysicalLengthM(clamped, candidate.centerFrequencyHz, vf),
            };
          }
          return { ...e, [p.field]: clamped };
        });
        const trialCand: MatchingNetworkCandidate = { ...candidate, elements: nextEls };
        const trialEval = evaluateMatchingNetworkLossAware({
          candidate: trialCand,
          sweepConfig,
          modelMap,
          physicalTempK,
          referenceTempK,
        });
        const score = scoreLossAwareObjective(trialEval, objectiveKind, objectiveWeights);
        if (Number.isFinite(score) && score < bestObj - 1e-9) {
          bestObj = score;
          bestElements = nextEls;
          improvedRound = true;
        }
      }
    }
    if (!improvedRound) stepRel *= 0.5;
    iter += 1;
  }

  const optimizedCandidate: MatchingNetworkCandidate = {
    ...candidate,
    id: `${candidate.id}-loss-opt`,
    label: `${candidate.label} (Loss-Aware Opt)`,
    elements: bestElements,
    notes: [
      ...candidate.notes,
      `Local bounded loss-aware optimization (${objectiveKind}): J ${objBefore.toExponential(3)} → ${bestObj.toExponential(3)}. Global optimum NOT guaranteed.`,
    ],
  };
  const afterComp = compareIdealVsNonIdeal({
    candidate: optimizedCandidate,
    sweepConfig,
    modelMap,
    physicalTempK,
    referenceTempK,
  });
  const afterSweep = evaluateMatchingSweep(optimizedCandidate, sweepConfig);

  return {
    ok: true,
    objectiveKind,
    modelMode: afterComp.nonIdeal.modelMode,
    objectiveDescription: `Loss-aware bounded local search (${objectiveKind})`,
    objectiveBefore: objBefore,
    objectiveAfter: bestObj,
    iterations: iter,
    improved: bestObj < objBefore - 1e-9,
    optimizedCandidate,
    optimizedSweep: afterSweep,
    idealVsNonIdealAfter: afterComp,
    isGlobalOptimumGuaranteed: false,
    notes: [
      'Bounded coordinate pattern search with passive bounds and active non-ideal component models.',
      'Local optimum only — global optimality is NOT guaranteed.',
    ],
  };
}

// ── Versioned v2 JSON Export / Backward-Compatible v1+v2 Import ─────

export function exportMatchingDesignV2Json(params: {
  candidate: MatchingNetworkCandidate;
  componentModels: MatchingElementModelMap;
  physicalTempK?: number;
  referenceTempK?: number;
}): string {
  const payload: MatchingDesignExportV2 = {
    schema: 'mogedlab-matching-design/v2',
    exportedAtIso: new Date().toISOString(),
    label: params.candidate.label,
    family: params.candidate.family,
    topology: params.candidate.topology,
    responseKind: params.candidate.responseKind,
    centerFrequencyHz: params.candidate.centerFrequencyHz,
    referenceImpedanceOhm: params.candidate.referenceImpedanceOhm,
    sourceImpedance: params.candidate.sourceImpedance,
    loadImpedance: params.candidate.loadImpedance,
    elements: params.candidate.elements,
    componentModels: params.componentModels,
    physicalTempK: params.physicalTempK ?? STANDARD_NOISE_TEMP_K,
    referenceTempK: params.referenceTempK ?? STANDARD_NOISE_TEMP_K,
    notes: params.candidate.notes,
  };
  return JSON.stringify(payload, null, 2);
}

export function importMatchingDesignAutoJson(rawJson: string): {
  ok: boolean;
  schemaVersion?: 'v1' | 'v2';
  error?: string;
  candidate?: MatchingNetworkCandidate;
  componentModels?: MatchingElementModelMap;
  physicalTempK?: number;
  referenceTempK?: number;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'Invalid JSON syntax in matching design file.' };
  }
  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Matching design JSON must be an object.' };
  }
  const obj = parsed as Record<string, unknown>;

  // Backward-compatible v1 path
  if (obj.schema === 'mogedlab-matching-design/v1') {
    const resV1 = importMatchingDesignJson(rawJson);
    if (!resV1.ok || !resV1.candidate) {
      return { ok: false, error: resV1.error };
    }
    return {
      ok: true,
      schemaVersion: 'v1',
      candidate: resV1.candidate,
      componentModels: {},
      physicalTempK: STANDARD_NOISE_TEMP_K,
      referenceTempK: STANDARD_NOISE_TEMP_K,
    };
  }

  if (obj.schema !== 'mogedlab-matching-design/v2') {
    return {
      ok: false,
      error: `Unsupported matching design schema "${String(obj.schema)}". Expected "mogedlab-matching-design/v1" or "mogedlab-matching-design/v2".`,
    };
  }

  const v2 = obj as unknown as MatchingDesignExportV2;
  // Reuse v1 structural & passive element validator via synthetic v1 envelope
  const v1Envelope: MatchingDesignExportV1 = {
    schema: 'mogedlab-matching-design/v1',
    exportedAtIso: v2.exportedAtIso,
    label: v2.label,
    family: v2.family,
    topology: v2.topology,
    responseKind: v2.responseKind,
    centerFrequencyHz: v2.centerFrequencyHz,
    referenceImpedanceOhm: v2.referenceImpedanceOhm,
    sourceImpedance: v2.sourceImpedance,
    loadImpedance: v2.loadImpedance,
    elements: v2.elements,
    notes: v2.notes,
  };
  const baseRes = importMatchingDesignJson(JSON.stringify(v1Envelope));
  if (!baseRes.ok || !baseRes.candidate) {
    return { ok: false, error: baseRes.error };
  }
  const pTemp = Number(v2.physicalTempK ?? STANDARD_NOISE_TEMP_K);
  const rTemp = Number(v2.referenceTempK ?? STANDARD_NOISE_TEMP_K);
  if (!Number.isFinite(pTemp) || pTemp <= 0 || !Number.isFinite(rTemp) || rTemp <= 0) {
    return { ok: false, error: 'Design physicalTempK and referenceTempK must be finite and > 0 K.' };
  }

  return {
    ok: true,
    schemaVersion: 'v2',
    candidate: baseRes.candidate,
    componentModels: v2.componentModels && typeof v2.componentModels === 'object' ? v2.componentModels : {},
    physicalTempK: pTemp,
    referenceTempK: rTemp,
  };
}

// ── Report Summary Builder ───────────────────────────────────────────

export function buildMatchingModelReportSummary(params: {
  candidate: MatchingNetworkCandidate;
  modelMap: MatchingElementModelMap;
  comparison?: IdealVsNonIdealComparison | null;
  physicalTempK?: number;
  referenceTempK?: number;
  noiseAccountingMode?: 'component-thermal' | 'equivalent-noise-parameters' | 'none';
}): MatchingModelReportSummary {
  const {
    candidate,
    modelMap,
    comparison = null,
    physicalTempK = STANDARD_NOISE_TEMP_K,
    referenceTempK = STANDARD_NOISE_TEMP_K,
    noiseAccountingMode = 'component-thermal',
  } = params;
  const activeMode: ComponentModelMode = candidate.elements.some(
    (el) => getEffectiveModelForElement(el, modelMap).mode === 'non-ideal'
  )
    ? 'non-ideal'
    : 'ideal';

  const elementModels = candidate.elements.map((el) => {
    const model = getEffectiveModelForElement(el, modelMap);
    const sum = comparison?.nonIdeal.elementSummaries.find((s) => s.elementId === el.id);
    return {
      elementId: el.id,
      label: el.label,
      model,
      summary: describeComponentModel(el, model),
      selfResonantFrequencyHz: sum?.selfResonantFrequencyHz ?? null,
      esrAtCenterOhm: sum?.esrAtCenterOhm ?? null,
      qAtCenter: sum?.qAtCenter ?? null,
      validityAtCenter: sum?.validityAtCenter ?? 'valid',
      warnings: sum?.warnings ?? [],
    };
  });

  return {
    modelMode: activeMode,
    physicalTempK,
    referenceTempK,
    noiseAccountingMode,
    elementModels,
    comparison: comparison
      ? {
          idealClassification: comparison.ideal.classification,
          nonIdealClassification: comparison.nonIdeal.classification,
          idealReturnLossDb: comparison.ideal.centerPoint?.returnLossDb ?? null,
          nonIdealReturnLossDb: comparison.nonIdeal.centerPoint?.returnLossDb ?? null,
          idealInsertionLossDb: comparison.ideal.centerPoint?.insertionLossDb ?? null,
          nonIdealInsertionLossDb: comparison.nonIdeal.centerPoint?.insertionLossDb ?? null,
          idealTransducerGainDb: comparison.ideal.centerPoint?.transducerGainDb ?? null,
          nonIdealTransducerGainDb: comparison.nonIdeal.centerPoint?.transducerGainDb ?? null,
          idealBandwidthHz: comparison.ideal.bandwidth.bandwidthHz,
          nonIdealBandwidthHz: comparison.nonIdeal.bandwidth.bandwidthHz,
          idealNoiseFigureDb: comparison.ideal.centerPoint?.thermalNoise?.noiseFigureDb ?? null,
          nonIdealNoiseFigureDb: comparison.nonIdeal.centerPoint?.thermalNoise?.noiseFigureDb ?? null,
        }
      : null,
    warnings: comparison?.nonIdeal.warnings ?? [],
    assumptions: COMPONENT_MODEL_ASSUMPTIONS,
  };
}
