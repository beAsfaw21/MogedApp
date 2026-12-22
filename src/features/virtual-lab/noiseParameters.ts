import type { ComplexNumber } from '../../types/virtualLabComplexImpedance';
import type {
  ConstantNoiseCircle,
  NoiseAnalysisSummary,
  NoiseCsvImportMetadata,
  NoiseCsvParseResult,
  NoiseDatasetSourceKind,
  NoiseFigureEvaluation,
  NoiseFrequencyAnalysisPoint,
  NoiseGainComparison,
  NoiseParameterDataset,
  NoiseParameterDiagnostic,
  NoiseParameterRawInput,
  NoiseParameterRecord,
  NoiseParameterReportData,
  SourceMatchingOperatingPoint,
} from '../../types/virtualLabNoiseParameters';
import type { TwoPortDataset, TwoPortSParameters } from '../../types/virtualLabSParameters';
import {
  complex,
  complexFromPolar,
  complexMag,
  complexPhaseDeg,
  complexSub,
  formatFrequencyHz,
  isComplexFinite,
} from './complexImpedance';
import {
  computeAvailablePowerGain,
  computeOperatingPowerGain,
  computeTransducerPowerGain,
  solveSimultaneousConjugateMatch,
} from './gainAnalysis';
import {
  analyzeTwoPortStabilityPoint,
  evaluateTerminationStability,
} from './stabilityAnalysis';

export const NOISE_SINGULARITY_TOL = 1e-12;
export const NOISE_BOUNDARY_TOL = 1e-9;
export const NOISE_FREQ_MATCH_REL_TOL = 1e-6;

export const NOISE_PARAMETER_ASSUMPTIONS: readonly string[] = [
  'Uses the standard IEEE/Pozar two-port linear noise-factor equation F = Fmin + [4(Rn/Z0)|ΓS − Γopt|²] / [(1 − |ΓS|²)|1 + Γopt|²] with equal strictly positive real reference impedance Z0 > 0 Ω.',
  'Linear noise factor F (dimensionless ≥ 1) and noise figure NF = 10 log₁₀(F) (dB ≥ 0) are strictly separated.',
  'Passive source terminations require |ΓS| ≤ 1. Active terminations (|ΓS| > 1) are explicitly flagged and excluded from passive NF calculations.',
  'Constant-noise-figure circles outside the unit disk |ΓS| = 1 represent mathematical contours only, not passively realizable source terminations.',
  'Noise parameters (Fmin, Γopt, Rn) are never inferred from ordinary S-parameters and missing frequency points are never silently interpolated.',
  'Optimum noise matching (ΓS = Γopt) generally differs from simultaneous conjugate gain matching (ΓS = ΓMS) and does not guarantee RF stability.',
  'Mismatch-corrected cascaded noise figure across multi-stage two-ports is deferred to a separate analysis.',
];

export const NOISE_CSV_FORMAT_DOC =
  'frequency_hz,fmin_db,gamma_opt_re,gamma_opt_im,rn_ohm,z0_ohm';

// ── Unit & Representation Conversions ────────────────────────────────

/** Converts NF in dB (>= 0) to linear noise factor F (>= 1). */
export function noiseFigureDbToFactor(nfDb: number): number | null {
  if (!Number.isFinite(nfDb) || nfDb < -NOISE_BOUNDARY_TOL) return null;
  if (nfDb < 0) return 1;
  return Math.pow(10, nfDb / 10);
}

/** Converts linear noise factor F (>= 1) to NF in dB (>= 0). */
export function noiseFactorToFigureDb(f: number): number | null {
  if (!Number.isFinite(f) || f < 1 - NOISE_BOUNDARY_TOL) return null;
  return 10 * Math.log10(Math.max(1, f));
}

// ── Record Validation & Construction ─────────────────────────────────

export function validateAndBuildNoiseRecord(
  raw: NoiseParameterRawInput,
  indexOrLine?: number
): { ok: true; record: NoiseParameterRecord; warnings: NoiseParameterDiagnostic[] } | {
  ok: false;
  diagnostics: NoiseParameterDiagnostic[];
} {
  const diagnostics: NoiseParameterDiagnostic[] = [];
  const warnings: NoiseParameterDiagnostic[] = [];
  const line = indexOrLine;

  if (!Number.isFinite(raw.frequencyHz) || raw.frequencyHz <= 0) {
    diagnostics.push({
      severity: 'error',
      code: 'INVALID_FREQUENCY',
      line,
      field: 'frequencyHz',
      message: 'Frequency must be a strictly positive finite number (Hz).',
      suggestion: 'Enter a frequency > 0 Hz (for example, 1000000000 for 1 GHz).',
    });
  }

  if (!Number.isFinite(raw.referenceImpedanceOhm) || raw.referenceImpedanceOhm <= 0) {
    diagnostics.push({
      severity: 'error',
      code: 'INVALID_Z0',
      line,
      field: 'referenceImpedanceOhm',
      message: 'Reference impedance Z0 must be a strictly positive finite real resistance (Ω).',
      suggestion: 'Use a positive real value such as 50 Ω or 75 Ω.',
    });
  }

  if (!Number.isFinite(raw.rnOhm) || raw.rnOhm < 0) {
    diagnostics.push({
      severity: 'error',
      code: 'INVALID_RN',
      line,
      field: 'rnOhm',
      message: 'Equivalent noise resistance Rn must be a non-negative finite value (Ω).',
      suggestion: 'Enter Rn ≥ 0 Ω (typically a few ohms to tens of ohms for RF transistors).',
    });
  }

  let fMin: number | null = null;
  let nfMinDb: number | null = null;
  if (!Number.isFinite(raw.fMinValue)) {
    diagnostics.push({
      severity: 'error',
      code: 'INVALID_FMIN',
      line,
      field: 'fMin',
      message: `Minimum noise ${raw.fMinMode === 'db' ? 'figure (dB)' : 'factor (linear)'} must be finite.`,
    });
  } else if (raw.fMinMode === 'db') {
    if (raw.fMinValue < 0) {
      diagnostics.push({
        severity: 'error',
        code: 'NEGATIVE_NFMIN_DB',
        line,
        field: 'fMin',
        message: `NFmin = ${raw.fMinValue} dB is physically invalid (must be ≥ 0 dB, corresponding to Fmin ≥ 1).`,
        suggestion: 'Enter NFmin ≥ 0 dB (for example, 0.8 dB for a low-noise amplifier).',
      });
    } else {
      nfMinDb = raw.fMinValue;
      fMin = Math.pow(10, raw.fMinValue / 10);
    }
  } else {
    if (raw.fMinValue < 1) {
      diagnostics.push({
        severity: 'error',
        code: 'FMIN_LT_ONE',
        line,
        field: 'fMin',
        message: `Fmin = ${raw.fMinValue} is physically invalid (linear noise factor must be ≥ 1).`,
        suggestion: 'If entering noise figure in dB, switch the input mode to "NFmin (dB)".',
      });
    } else {
      fMin = raw.fMinValue;
      nfMinDb = 10 * Math.log10(raw.fMinValue);
    }
  }

  let gammaOpt: ComplexNumber | null = null;
  if (!Number.isFinite(raw.gammaOptA) || !Number.isFinite(raw.gammaOptB)) {
    diagnostics.push({
      severity: 'error',
      code: 'INVALID_GAMMA_OPT',
      line,
      field: 'gammaOpt',
      message: 'Optimum source reflection coefficient Γopt components must be finite numbers.',
    });
  } else if (raw.gammaOptMode === 'polar') {
    if (raw.gammaOptA < 0) {
      diagnostics.push({
        severity: 'error',
        code: 'NEGATIVE_GAMMA_OPT_MAG',
        line,
        field: 'gammaOpt',
        message: `|Γopt| = ${raw.gammaOptA} cannot be negative.`,
        suggestion: 'Enter a non-negative magnitude |Γopt| ≥ 0 and phase angle in degrees.',
      });
    } else {
      gammaOpt = complexFromPolar(raw.gammaOptA, (raw.gammaOptB * Math.PI) / 180);
    }
  } else {
    gammaOpt = complex(raw.gammaOptA, raw.gammaOptB);
  }

  if (gammaOpt && isComplexFinite(gammaOpt)) {
    const gMag = complexMag(gammaOpt);
    if (gMag > 1 + NOISE_BOUNDARY_TOL) {
      warnings.push({
        severity: 'warning',
        code: 'GAMMA_OPT_OUTSIDE_UNIT_DISK',
        line,
        field: 'gammaOpt',
        message: `|Γopt| = ${gMag.toFixed(4)} > 1 lies outside the passive unit disk; optimum noise match is not passively realizable.`,
      });
    }
    if (complexMag(complex(1 + gammaOpt.re, gammaOpt.im)) <= NOISE_SINGULARITY_TOL) {
      diagnostics.push({
        severity: 'error',
        code: 'SINGULAR_GAMMA_OPT',
        line,
        field: 'gammaOpt',
        message: 'Γopt = −1 causes |1 + Γopt|² = 0, making the standard two-port noise equation singular.',
      });
    }
  }

  if (diagnostics.length > 0 || !gammaOpt || fMin === null || nfMinDb === null) {
    return { ok: false, diagnostics };
  }

  return {
    ok: true,
    record: {
      frequencyHz: raw.frequencyHz,
      fMin,
      nfMinDb,
      gammaOpt,
      gammaOptMag: complexMag(gammaOpt),
      gammaOptPhaseDeg: complexPhaseDeg(gammaOpt),
      rnOhm: raw.rnOhm,
      rnNormalized: raw.rnOhm / raw.referenceImpedanceOhm,
      referenceImpedanceOhm: raw.referenceImpedanceOhm,
    },
    warnings,
  };
}

/** Validates ordering, uniqueness, and Z0 consistency across multiple records. */
export function buildNoiseParameterDataset(params: {
  id: string;
  name: string;
  sourceKind: NoiseDatasetSourceKind;
  records: readonly NoiseParameterRecord[];
  importedMetadata?: NoiseCsvImportMetadata;
  extraDiagnostics?: readonly NoiseParameterDiagnostic[];
}): NoiseParameterDataset {
  const diagnostics: NoiseParameterDiagnostic[] = [...(params.extraDiagnostics ?? [])];
  const { records } = params;

  if (records.length === 0) {
    diagnostics.push({
      severity: 'error',
      code: 'EMPTY_DATASET',
      message: 'Noise parameter dataset contains no valid frequency records.',
    });
    return {
      id: params.id,
      name: params.name,
      sourceKind: params.sourceKind,
      referenceImpedanceOhm: 50,
      records: [],
      importedMetadata: params.importedMetadata,
      isValid: false,
      diagnostics,
    };
  }

  const z0 = records[0].referenceImpedanceOhm;
  let prevFreq = -Infinity;
  const seenFreqs = new Set<number>();

  for (let i = 0; i < records.length; i += 1) {
    const rec = records[i];
    if (!Number.isFinite(rec.frequencyHz) || rec.frequencyHz <= 0) {
      diagnostics.push({
        severity: 'error',
        code: 'INVALID_FREQUENCY',
        line: i + 1,
        field: 'frequencyHz',
        message: `Record ${i + 1} has an invalid non-positive frequency (${rec.frequencyHz} Hz).`,
      });
    }
    if (seenFreqs.has(rec.frequencyHz)) {
      diagnostics.push({
        severity: 'error',
        code: 'DUPLICATE_FREQUENCY',
        line: i + 1,
        field: 'frequencyHz',
        message: `Duplicate frequency record at ${formatFrequencyHz(rec.frequencyHz)}. Frequencies must be unique.`,
      });
    } else {
      seenFreqs.add(rec.frequencyHz);
    }
    if (i > 0 && rec.frequencyHz <= prevFreq) {
      diagnostics.push({
        severity: 'error',
        code: 'NON_INCREASING_FREQUENCY',
        line: i + 1,
        field: 'frequencyHz',
        message: `Frequency ${formatFrequencyHz(rec.frequencyHz)} is not strictly greater than previous record ${formatFrequencyHz(prevFreq)}.`,
        suggestion: 'Sort frequency records in strictly ascending order.',
      });
    }
    prevFreq = rec.frequencyHz;

    if (Math.abs(rec.referenceImpedanceOhm - z0) > 1e-9) {
      diagnostics.push({
        severity: 'error',
        code: 'INCONSISTENT_Z0',
        line: i + 1,
        field: 'referenceImpedanceOhm',
        message: `Reference impedance Z0 = ${rec.referenceImpedanceOhm} Ω does not match dataset Z0 = ${z0} Ω.`,
        suggestion: 'Ensure all frequency records share the same positive real reference impedance Z0.',
      });
    }
    if (!Number.isFinite(rec.fMin) || rec.fMin < 1 - NOISE_BOUNDARY_TOL) {
      diagnostics.push({
        severity: 'error',
        code: 'FMIN_LT_ONE',
        line: i + 1,
        field: 'fMin',
        message: `Record ${i + 1} has invalid linear Fmin = ${rec.fMin} (must be ≥ 1).`,
      });
    }
    if (!Number.isFinite(rec.rnOhm) || rec.rnOhm < 0) {
      diagnostics.push({
        severity: 'error',
        code: 'INVALID_RN',
        line: i + 1,
        field: 'rnOhm',
        message: `Record ${i + 1} has invalid Rn = ${rec.rnOhm} Ω (must be ≥ 0).`,
      });
    }
    if (!isComplexFinite(rec.gammaOpt)) {
      diagnostics.push({
        severity: 'error',
        code: 'INVALID_GAMMA_OPT',
        line: i + 1,
        field: 'gammaOpt',
        message: `Record ${i + 1} has non-finite Γopt.`,
      });
    } else if (rec.gammaOptMag > 1 + NOISE_BOUNDARY_TOL) {
      diagnostics.push({
        severity: 'warning',
        code: 'GAMMA_OPT_OUTSIDE_UNIT_DISK',
        line: i + 1,
        field: 'gammaOpt',
        message: `At ${formatFrequencyHz(rec.frequencyHz)}, |Γopt| = ${rec.gammaOptMag.toFixed(4)} > 1 (outside passive unit disk).`,
      });
    }
  }

  const hasErrors = diagnostics.some((d) => d.severity === 'error');
  return {
    id: params.id,
    name: params.name,
    sourceKind: params.sourceKind,
    referenceImpedanceOhm: z0,
    records,
    importedMetadata: params.importedMetadata,
    isValid: !hasErrors,
    diagnostics,
  };
}

// ── Core Two-Port Noise Factor Equation ──────────────────────────────

/**
 * Evaluates the exact IEEE/Pozar two-port noise factor:
 *   F = Fmin + [4·(Rn/Z0)·|ΓS − Γopt|²] / [(1 − |ΓS|²)·|1 + Γopt|²]
 *   NF = 10·log10(F)
 */
export function evaluateNoiseFigureAtSource(
  record: NoiseParameterRecord,
  gammaS: ComplexNumber
): NoiseFigureEvaluation {
  const diagnostics: NoiseParameterDiagnostic[] = [];

  if (
    !Number.isFinite(record.frequencyHz) ||
    record.frequencyHz <= 0 ||
    !Number.isFinite(record.fMin) ||
    record.fMin < 1 - NOISE_BOUNDARY_TOL ||
    !Number.isFinite(record.rnOhm) ||
    record.rnOhm < 0 ||
    !Number.isFinite(record.referenceImpedanceOhm) ||
    record.referenceImpedanceOhm <= 0 ||
    !isComplexFinite(record.gammaOpt) ||
    !isComplexFinite(gammaS)
  ) {
    diagnostics.push({
      severity: 'error',
      code: 'INVALID_NOISE_INPUT',
      message: 'Noise parameter record or source reflection coefficient ΓS contains invalid or non-finite values.',
    });
    return {
      status: 'invalid-data',
      frequencyHz: record.frequencyHz,
      referenceImpedanceOhm: record.referenceImpedanceOhm,
      gammaS,
      gammaSMag: NaN,
      gammaSPhaseDeg: NaN,
      isGammaSPassive: false,
      fMin: null,
      nfMinDb: null,
      rnOhm: null,
      rnNormalized: null,
      gammaOpt: null,
      noiseFactor: null,
      noiseFigureDb: null,
      excessNoiseFactor: null,
      excessNoiseDb: null,
      distanceFromOpt: null,
      sensitivityFPerUnitGamma: null,
      sensitivityDbPerUnitGamma: null,
      isAtOptimum: false,
      note: 'Invalid or non-finite inputs.',
      diagnostics,
    };
  }

  const fMin = Math.max(1, record.fMin);
  const nfMinDb = 10 * Math.log10(fMin);
  const rnNorm = record.rnOhm / record.referenceImpedanceOhm;
  const gSMag = complexMag(gammaS);
  const gSMagSq = gammaS.re * gammaS.re + gammaS.im * gammaS.im;
  const gSPhaseDeg = complexPhaseDeg(gammaS);
  const diffVec = complexSub(gammaS, record.gammaOpt);
  const diffSq = diffVec.re * diffVec.re + diffVec.im * diffVec.im;
  const diffMag = Math.sqrt(diffSq);
  const isAtOptimum = diffMag <= 1e-9;

  // Check passive vs active source termination explicitly
  const isGammaSPassive = gSMag <= 1 + NOISE_BOUNDARY_TOL;
  if (gSMag > 1 + NOISE_BOUNDARY_TOL) {
    diagnostics.push({
      severity: 'warning',
      code: 'ACTIVE_SOURCE_TERMINATION',
      field: 'gammaS',
      message: `Source termination |ΓS| = ${gSMag.toFixed(4)} > 1 is ACTIVE (outside the passive unit disk). The passive two-port noise factor formula is not valid here.`,
      suggestion: 'Choose a passive termination with |ΓS| < 1.',
    });
    return {
      status: 'active-source',
      frequencyHz: record.frequencyHz,
      referenceImpedanceOhm: record.referenceImpedanceOhm,
      gammaS,
      gammaSMag: gSMag,
      gammaSPhaseDeg: gSPhaseDeg,
      isGammaSPassive: false,
      fMin,
      nfMinDb,
      rnOhm: record.rnOhm,
      rnNormalized: rnNorm,
      gammaOpt: record.gammaOpt,
      noiseFactor: null,
      noiseFigureDb: null,
      excessNoiseFactor: null,
      excessNoiseDb: null,
      distanceFromOpt: diffMag,
      sensitivityFPerUnitGamma: null,
      sensitivityDbPerUnitGamma: null,
      isAtOptimum: false,
      note: `Active source termination (|ΓS| = ${gSMag.toFixed(4)} > 1): noise figure is withheld rather than computed from a negative (1 − |ΓS|²) denominator.`,
      diagnostics,
    };
  }

  // Singular denominator check: |1 + Γopt|² ≈ 0 or (1 - |ΓS|²) ≈ 0
  const onePlusOptRe = 1 + record.gammaOpt.re;
  const onePlusOptIm = record.gammaOpt.im;
  const onePlusOptSq = onePlusOptRe * onePlusOptRe + onePlusOptIm * onePlusOptIm;
  if (onePlusOptSq <= NOISE_SINGULARITY_TOL) {
    diagnostics.push({
      severity: 'error',
      code: 'SINGULAR_ONE_PLUS_GAMMA_OPT',
      field: 'gammaOpt',
      message: 'Singular denominator |1 + Γopt|² ≈ 0 (Γopt = −1). Noise factor is undefined.',
    });
    return {
      status: 'singular',
      frequencyHz: record.frequencyHz,
      referenceImpedanceOhm: record.referenceImpedanceOhm,
      gammaS,
      gammaSMag: gSMag,
      gammaSPhaseDeg: gSPhaseDeg,
      isGammaSPassive,
      fMin,
      nfMinDb,
      rnOhm: record.rnOhm,
      rnNormalized: rnNorm,
      gammaOpt: record.gammaOpt,
      noiseFactor: null,
      noiseFigureDb: null,
      excessNoiseFactor: null,
      excessNoiseDb: null,
      distanceFromOpt: diffMag,
      sensitivityFPerUnitGamma: null,
      sensitivityDbPerUnitGamma: null,
      isAtOptimum: false,
      note: 'Undefined: |1 + Γopt|² vanishes.',
      diagnostics,
    };
  }

  const oneMinusGsSq = 1 - gSMagSq;
  if (oneMinusGsSq <= NOISE_SINGULARITY_TOL) {
    diagnostics.push({
      severity: 'error',
      code: 'SINGULAR_UNIT_GAMMA_S',
      field: 'gammaS',
      message: `Lossless-boundary source termination |ΓS| = ${gSMag.toFixed(4)} yields (1 − |ΓS|²) ≈ 0. Noise factor diverges as available source power vanishes.`,
      suggestion: 'Use an interior passive termination with |ΓS| < 1.',
    });
    return {
      status: 'singular',
      frequencyHz: record.frequencyHz,
      referenceImpedanceOhm: record.referenceImpedanceOhm,
      gammaS,
      gammaSMag: gSMag,
      gammaSPhaseDeg: gSPhaseDeg,
      isGammaSPassive,
      fMin,
      nfMinDb,
      rnOhm: record.rnOhm,
      rnNormalized: rnNorm,
      gammaOpt: record.gammaOpt,
      noiseFactor: null,
      noiseFigureDb: null,
      excessNoiseFactor: null,
      excessNoiseDb: null,
      distanceFromOpt: diffMag,
      sensitivityFPerUnitGamma: null,
      sensitivityDbPerUnitGamma: null,
      isAtOptimum: false,
      note: 'Undefined: |ΓS| = 1 yields zero denominator (1 − |ΓS|²).',
      diagnostics,
    };
  }

  const coeff = (4 * rnNorm) / onePlusOptSq;
  const excessNoiseFactor = isAtOptimum || rnNorm === 0 ? 0 : (coeff * diffSq) / oneMinusGsSq;
  const noiseFactor = fMin + excessNoiseFactor;
  const noiseFigureDb = 10 * Math.log10(noiseFactor);
  const excessNoiseDb = noiseFigureDb - nfMinDb;

  // Exact analytical gradient magnitude |∇_{ΓS} F| and |∇_{ΓS} NF|
  const dFdu = coeff * ((2 * diffVec.re * oneMinusGsSq + 2 * gammaS.re * diffSq) / (oneMinusGsSq * oneMinusGsSq));
  const dFdv = coeff * ((2 * diffVec.im * oneMinusGsSq + 2 * gammaS.im * diffSq) / (oneMinusGsSq * oneMinusGsSq));
  const sensitivityFPerUnitGamma = isAtOptimum || rnNorm === 0 ? 0 : Math.hypot(dFdu, dFdv);
  const sensitivityDbPerUnitGamma =
    noiseFactor > 0 ? (10 / (Math.LN10 * noiseFactor)) * sensitivityFPerUnitGamma : 0;

  if (rnNorm === 0) {
    diagnostics.push({
      severity: 'info',
      code: 'ZERO_RN',
      message: 'Rn = 0 Ω: noise factor is insensitive to source mismatch and equals Fmin for all |ΓS| < 1.',
    });
  }

  return {
    status: 'valid',
    frequencyHz: record.frequencyHz,
    referenceImpedanceOhm: record.referenceImpedanceOhm,
    gammaS,
    gammaSMag: gSMag,
    gammaSPhaseDeg: gSPhaseDeg,
    isGammaSPassive,
    fMin,
    nfMinDb,
    rnOhm: record.rnOhm,
    rnNormalized: rnNorm,
    gammaOpt: record.gammaOpt,
    noiseFactor,
    noiseFigureDb,
    excessNoiseFactor,
    excessNoiseDb,
    distanceFromOpt: diffMag,
    sensitivityFPerUnitGamma,
    sensitivityDbPerUnitGamma,
    isAtOptimum,
    note: isAtOptimum
      ? 'At optimum noise match (ΓS = Γopt): F = Fmin.'
      : rnNorm === 0
      ? 'Rn = 0 Ω: F = Fmin everywhere inside |ΓS| < 1.'
      : `Mismatch penalty: +${excessNoiseDb.toFixed(3)} dB above NFmin = ${nfMinDb.toFixed(2)} dB.`,
    diagnostics,
  };
}

// ── Exact Constant-Noise-Figure Circles ──────────────────────────────

/**
 * Computes the exact constant-noise-figure circle in the ΓS plane:
 *   N  = [(F − Fmin)·|1 + Γopt|²] / [4·(Rn / Z0)]
 *   CF = Γopt / (1 + N)
 *   rF = sqrt(N · (N + 1 − |Γopt|²)) / (1 + N)
 */
export function computeConstantNoiseCircle(
  record: NoiseParameterRecord,
  targetNfDb: number
): ConstantNoiseCircle {
  if (
    !Number.isFinite(targetNfDb) ||
    !Number.isFinite(record.fMin) ||
    record.fMin < 1 - NOISE_BOUNDARY_TOL ||
    !Number.isFinite(record.rnOhm) ||
    record.rnOhm < 0 ||
    !Number.isFinite(record.referenceImpedanceOhm) ||
    record.referenceImpedanceOhm <= 0 ||
    !isComplexFinite(record.gammaOpt)
  ) {
    return {
      status: 'invalid-data',
      targetNfDb,
      targetNoiseFactor: NaN,
      fMin: record.fMin,
      nfMinDb: record.nfMinDb,
      noiseParamN: null,
      center: null,
      radius: null,
      intersectsPassiveDisk: null,
      liesEntirelyInPassiveDisk: null,
      extendsOutsidePassiveDisk: null,
      note: 'Invalid noise parameters or non-finite target noise figure.',
    };
  }

  const fMin = Math.max(1, record.fMin);
  const nfMinDb = 10 * Math.log10(fMin);
  const targetF = Math.pow(10, targetNfDb / 10);

  if (targetNfDb < nfMinDb - 1e-7) {
    return {
      status: 'below-fmin',
      targetNfDb,
      targetNoiseFactor: targetF,
      fMin,
      nfMinDb,
      noiseParamN: null,
      center: null,
      radius: null,
      intersectsPassiveDisk: false,
      liesEntirelyInPassiveDisk: false,
      extendsOutsidePassiveDisk: false,
      note: `Target NF = ${targetNfDb.toFixed(2)} dB is below NFmin = ${nfMinDb.toFixed(2)} dB and cannot be achieved.`,
    };
  }

  const rnNorm = record.rnOhm / record.referenceImpedanceOhm;
  const gOptMag = complexMag(record.gammaOpt);
  const gOptMagSq = gOptMag * gOptMag;
  const onePlusOptRe = 1 + record.gammaOpt.re;
  const onePlusOptIm = record.gammaOpt.im;
  const onePlusOptSq = onePlusOptRe * onePlusOptRe + onePlusOptIm * onePlusOptIm;

  if (onePlusOptSq <= NOISE_SINGULARITY_TOL) {
    return {
      status: 'singular',
      targetNfDb,
      targetNoiseFactor: targetF,
      fMin,
      nfMinDb,
      noiseParamN: null,
      center: null,
      radius: null,
      intersectsPassiveDisk: null,
      liesEntirelyInPassiveDisk: null,
      extendsOutsidePassiveDisk: null,
      note: 'Singular denominator |1 + Γopt|² ≈ 0; circle is undefined.',
    };
  }

  // Exact optimum point case (NF ≈ NFmin)
  if (Math.abs(targetNfDb - nfMinDb) <= 1e-7) {
    const inside = gOptMag <= 1 + NOISE_BOUNDARY_TOL;
    return {
      status: 'optimum-point',
      targetNfDb,
      targetNoiseFactor: fMin,
      fMin,
      nfMinDb,
      noiseParamN: 0,
      center: record.gammaOpt,
      radius: 0,
      intersectsPassiveDisk: inside,
      liesEntirelyInPassiveDisk: inside,
      extendsOutsidePassiveDisk: !inside,
      note: 'Target NF equals NFmin: contour collapses to the single optimum point Γopt.',
    };
  }

  // Special case: Rn = 0 with F > Fmin
  if (rnNorm <= NOISE_SINGULARITY_TOL) {
    return {
      status: 'zero-rn',
      targetNfDb,
      targetNoiseFactor: targetF,
      fMin,
      nfMinDb,
      noiseParamN: null,
      center: null,
      radius: null,
      intersectsPassiveDisk: false,
      liesEntirelyInPassiveDisk: false,
      extendsOutsidePassiveDisk: false,
      note: `Rn = 0 Ω: noise factor equals Fmin (${nfMinDb.toFixed(2)} dB) everywhere for |ΓS| < 1, so no finite contour exists at ${targetNfDb.toFixed(2)} dB.`,
    };
  }

  const N = ((targetF - fMin) * onePlusOptSq) / (4 * rnNorm);
  const radicand = N * (N + 1 - gOptMagSq);
  if (!Number.isFinite(N) || !Number.isFinite(radicand) || radicand < -NOISE_BOUNDARY_TOL) {
    return {
      status: 'invalid-domain',
      targetNfDb,
      targetNoiseFactor: targetF,
      fMin,
      nfMinDb,
      noiseParamN: Number.isFinite(N) ? N : null,
      center: null,
      radius: null,
      intersectsPassiveDisk: false,
      liesEntirelyInPassiveDisk: false,
      extendsOutsidePassiveDisk: false,
      note: 'Noise circle discriminant N(N + 1 − |Γopt|²) < 0 (possible when |Γopt| > 1).',
    };
  }

  const denom = 1 + N;
  const center = complex(record.gammaOpt.re / denom, record.gammaOpt.im / denom);
  const radius = Math.sqrt(Math.max(0, radicand)) / denom;
  const centerMag = complexMag(center);

  const intersectsPassiveDisk = centerMag - radius <= 1 + NOISE_BOUNDARY_TOL;
  const liesEntirelyInPassiveDisk = centerMag + radius <= 1 + NOISE_BOUNDARY_TOL;
  const extendsOutsidePassiveDisk = centerMag + radius > 1 + NOISE_BOUNDARY_TOL;

  return {
    status: 'valid',
    targetNfDb,
    targetNoiseFactor: targetF,
    fMin,
    nfMinDb,
    noiseParamN: N,
    center,
    radius,
    intersectsPassiveDisk,
    liesEntirelyInPassiveDisk,
    extendsOutsidePassiveDisk,
    note: extendsOutsidePassiveDisk
      ? `N = ${N.toFixed(3)}. Part of contour lies outside |ΓS| = 1 (active region shown dashed; not passively realizable).`
      : `N = ${N.toFixed(3)}. Entire contour lies within the passive unit disk |ΓS| ≤ 1.`,
  };
}

/**
 * Validates a computed constant-noise-figure circle by sampling passive boundary
 * points and evaluating the direct noise-factor formula.
 */
export function verifyNoiseCircleBoundary(
  record: NoiseParameterRecord,
  circle: ConstantNoiseCircle,
  sampleCount = 16
): { checkedCount: number; maxErrorF: number; maxErrorDb: number } {
  if (circle.status !== 'valid' || !circle.center || circle.radius === null) {
    return { checkedCount: 0, maxErrorF: 0, maxErrorDb: 0 };
  }
  let checkedCount = 0;
  let maxErrorF = 0;
  let maxErrorDb = 0;
  for (let i = 0; i < sampleCount; i += 1) {
    const theta = (2 * Math.PI * i) / sampleCount;
    const gS = complex(
      circle.center.re + circle.radius * Math.cos(theta),
      circle.center.im + circle.radius * Math.sin(theta)
    );
    if (complexMag(gS) >= 1 - 1e-4) continue; // skip boundary/active points
    const ev = evaluateNoiseFigureAtSource(record, gS);
    if (ev.status !== 'valid' || ev.noiseFactor === null || ev.noiseFigureDb === null) continue;
    checkedCount += 1;
    maxErrorF = Math.max(maxErrorF, Math.abs(ev.noiseFactor - circle.targetNoiseFactor));
    maxErrorDb = Math.max(maxErrorDb, Math.abs(ev.noiseFigureDb - circle.targetNfDb));
  }
  return { checkedCount, maxErrorF, maxErrorDb };
}

// ── Frequency-Dependent Dataset Evaluation ───────────────────────────

export function analyzeNoiseParameterDataset(params: {
  dataset: NoiseParameterDataset;
  gammaS: ComplexNumber;
  targetNfValuesDb: readonly number[];
}): {
  points: NoiseFrequencyAnalysisPoint[];
  summary: NoiseAnalysisSummary;
} {
  const { dataset, gammaS, targetNfValuesDb } = params;
  const points: NoiseFrequencyAnalysisPoint[] = dataset.records.map((rec) => ({
    frequencyHz: rec.frequencyHz,
    record: rec,
    evaluation: evaluateNoiseFigureAtSource(rec, gammaS),
    circles: targetNfValuesDb.map((t) => computeConstantNoiseCircle(rec, t)),
  }));

  let minNfPoint: NoiseAnalysisSummary['minNfPoint'] = null;
  let minNfAtSelectedGammaPoint: NoiseAnalysisSummary['minNfAtSelectedGammaPoint'] = null;
  let maxNfAtSelectedGammaPoint: NoiseAnalysisSummary['maxNfAtSelectedGammaPoint'] = null;

  for (const pt of points) {
    if (!minNfPoint || pt.record.nfMinDb < minNfPoint.nfMinDb) {
      minNfPoint = { frequencyHz: pt.frequencyHz, nfMinDb: pt.record.nfMinDb };
    }
    if (pt.evaluation.status === 'valid' && pt.evaluation.noiseFigureDb !== null) {
      if (
        !minNfAtSelectedGammaPoint ||
        pt.evaluation.noiseFigureDb < minNfAtSelectedGammaPoint.noiseFigureDb
      ) {
        minNfAtSelectedGammaPoint = {
          frequencyHz: pt.frequencyHz,
          noiseFigureDb: pt.evaluation.noiseFigureDb,
        };
      }
      if (
        !maxNfAtSelectedGammaPoint ||
        pt.evaluation.noiseFigureDb > maxNfAtSelectedGammaPoint.noiseFigureDb
      ) {
        maxNfAtSelectedGammaPoint = {
          frequencyHz: pt.frequencyHz,
          noiseFigureDb: pt.evaluation.noiseFigureDb,
        };
      }
    }
  }

  const isSinglePointOnly = points.length <= 1;
  const startHz = points.length > 0 ? points[0].frequencyHz : 0;
  const stopHz = points.length > 0 ? points[points.length - 1].frequencyHz : 0;

  return {
    points,
    summary: {
      datasetName: dataset.name,
      sourceKind: dataset.sourceKind,
      referenceImpedanceOhm: dataset.referenceImpedanceOhm,
      startHz,
      stopHz,
      pointCount: points.length,
      minNfPoint,
      minNfAtSelectedGammaPoint,
      maxNfAtSelectedGammaPoint,
      isSinglePointOnly,
      note:
        points.length === 0
          ? 'No noise parameter records loaded.'
          : isSinglePointOnly
          ? `Single-frequency record at ${formatFrequencyHz(startHz)}. Add or import multiple frequencies for broadband noise curves.`
          : `${points.length} measured/entered noise records spanning ${formatFrequencyHz(startHz)} – ${formatFrequencyHz(stopHz)}. Missing frequencies are never silently interpolated.`,
    },
  };
}

/** Finds an exact matching S-parameter frequency point (no interpolation). */
export function findAlignedSParameterPoint(
  sDataset: TwoPortDataset | null | undefined,
  frequencyHz: number,
  noiseZ0Ohm: number
): { sParams: TwoPortSParameters | null; note: string } {
  if (!sDataset || sDataset.points.length === 0) {
    return { sParams: null, note: 'No active two-port S-parameter dataset available.' };
  }
  if (Math.abs(sDataset.referenceImpedanceOhm - noiseZ0Ohm) > 1e-6) {
    return {
      sParams: null,
      note: `Reference impedance mismatch: S-parameters use Z0 = ${sDataset.referenceImpedanceOhm} Ω while noise parameters use Z0 = ${noiseZ0Ohm} Ω.`,
    };
  }
  const match = sDataset.points.find(
    (p) => Math.abs(p.frequencyHz - frequencyHz) <= Math.max(1e-3, frequencyHz * NOISE_FREQ_MATCH_REL_TOL)
  );
  if (!match) {
    return {
      sParams: null,
      note: `No exact S-parameter point at ${formatFrequencyHz(frequencyHz)} (no silent interpolation is performed).`,
    };
  }
  return {
    sParams: match.sParams,
    note: `Aligned directly with S-parameter point at ${formatFrequencyHz(match.frequencyHz)} (Z0 = ${noiseZ0Ohm} Ω).`,
  };
}

// ── Noise-Aware & Stability-Aware Source Matching Comparison ─────────

function buildOperatingPoint(params: {
  id: SourceMatchingOperatingPoint['id'];
  label: string;
  record: NoiseParameterRecord;
  sParams: TwoPortSParameters | null;
  gammaS: ComplexNumber | null;
  gammaL: ComplexNumber | null;
  unavailableReason?: string;
}): SourceMatchingOperatingPoint {
  const { id, label, record, sParams, gammaS, gammaL, unavailableReason } = params;
  const stabPt = sParams
    ? analyzeTwoPortStabilityPoint(record.frequencyHz, sParams)
    : null;
  const networkStability = stabPt?.classification ?? 'insufficient-data';

  if (!gammaS) {
    return {
      id,
      label,
      available: false,
      unavailableReason: unavailableReason ?? 'No source termination ΓS available.',
      gammaS: null,
      gammaSMag: null,
      gammaSPhaseDeg: null,
      isGammaSPassive: null,
      gammaL,
      noiseFactor: null,
      noiseFigureDb: null,
      excessNoiseDb: null,
      availableGain: null,
      operatingGain: null,
      transducerGain: null,
      networkStability,
      terminationStability: null,
      isTerminationStable: null,
      stabilityMargin: null,
      warnings: unavailableReason ? [unavailableReason] : [],
    };
  }

  const noiseEval = evaluateNoiseFigureAtSource(record, gammaS);
  const gSMag = complexMag(gammaS);
  const gSPhaseDeg = complexPhaseDeg(gammaS);
  const isGammaSPassive = gSMag <= 1 + NOISE_BOUNDARY_TOL;
  const warnings: string[] = [];

  if (!isGammaSPassive) {
    warnings.push(`Source |ΓS| = ${gSMag.toFixed(4)} > 1 is active (not passively realizable).`);
  }

  const effectiveLoad = gammaL ?? complex(0, 0);
  const availableGain = sParams ? computeAvailablePowerGain(sParams, gammaS) : null;
  const operatingGain = sParams ? computeOperatingPowerGain(sParams, effectiveLoad) : null;
  const transducerGain = sParams
    ? computeTransducerPowerGain(sParams, gammaS, effectiveLoad)
    : null;

  let terminationStability = null as SourceMatchingOperatingPoint['terminationStability'];
  let isTerminationStable: boolean | null = null;
  let stabilityMargin: number | null = null;

  if (sParams && stabPt) {
    const term = evaluateTerminationStability({
      frequencyHz: record.frequencyHz,
      sParams,
      gammaS,
      gammaL: effectiveLoad,
      networkClassification: stabPt.classification,
    });
    terminationStability = term.classification;
    isTerminationStable =
      term.isInputStable !== null && term.isOutputStable !== null
        ? term.isInputStable && term.isOutputStable
        : null;
    stabilityMargin = term.stabilityMargin;
    if (isTerminationStable === false) {
      warnings.push('Selected termination violates port stability (|Γin| ≥ 1 or |Γout| ≥ 1).');
    } else if (stabPt.classification === 'potentially-conditionally-stable') {
      warnings.push(
        'Network is conditionally stable: low noise figure does NOT guarantee unconditional stability across all terminations.'
      );
    }
  }

  return {
    id,
    label,
    available: true,
    gammaS,
    gammaSMag: gSMag,
    gammaSPhaseDeg: gSPhaseDeg,
    isGammaSPassive,
    gammaL: effectiveLoad,
    noiseFactor: noiseEval.noiseFactor,
    noiseFigureDb: noiseEval.noiseFigureDb,
    excessNoiseDb: noiseEval.excessNoiseDb,
    availableGain,
    operatingGain,
    transducerGain,
    networkStability,
    terminationStability,
    isTerminationStable,
    stabilityMargin,
    warnings,
  };
}

export function compareNoiseAndGainMatching(params: {
  record: NoiseParameterRecord;
  sParams: TwoPortSParameters | null;
  alignmentNote: string;
  selectedGammaS: ComplexNumber;
  selectedGammaL: ComplexNumber;
}): NoiseGainComparison {
  const { record, sParams, alignmentNote, selectedGammaS, selectedGammaL } = params;

  const noiseOptimal = buildOperatingPoint({
    id: 'noise-opt',
    label: 'Noise-Optimal (ΓS = Γopt)',
    record,
    sParams,
    gammaS: record.gammaOpt,
    gammaL: selectedGammaL,
  });

  const scm = sParams ? solveSimultaneousConjugateMatch(record.frequencyHz, sParams) : null;
  const recommendedScm =
    scm?.solutions.find((s) => s.id === scm.recommendedSolutionId) ?? null;

  const gainOptimal = buildOperatingPoint({
    id: 'gain-opt',
    label: 'Gain-Optimal SCM (ΓS = ΓMS)',
    record,
    sParams,
    gammaS: recommendedScm ? recommendedScm.gammaS : null,
    gammaL: recommendedScm ? recommendedScm.gammaL : null,
    unavailableReason: !sParams
      ? alignmentNote
      : scm?.summary ?? 'No passive feasible SCM solution exists at this frequency.',
  });

  const selected = buildOperatingPoint({
    id: 'selected',
    label: 'Selected Source (ΓS)',
    record,
    sParams,
    gammaS: selectedGammaS,
    gammaL: selectedGammaL,
  });

  const optToScmDistance = recommendedScm
    ? complexMag(complexSub(record.gammaOpt, recommendedScm.gammaS))
    : null;

  const noisePenaltyAtScmDb =
    gainOptimal.noiseFigureDb !== null
      ? gainOptimal.noiseFigureDb - record.nfMinDb
      : null;

  const gainPenaltyAtNoiseOptDb =
    gainOptimal.availableGain?.db != null && noiseOptimal.availableGain?.db != null
      ? gainOptimal.availableGain.db - noiseOptimal.availableGain.db
      : null;

  let summary = '';
  if (!sParams) {
    summary = `Noise optimum evaluated at Γopt = ${record.gammaOptMag.toFixed(3)} ∠${record.gammaOptPhaseDeg.toFixed(1)}°. ${alignmentNote}`;
  } else if (!recommendedScm) {
    summary = `Optimum noise match is Γopt = ${record.gammaOptMag.toFixed(3)} ∠${record.gammaOptPhaseDeg.toFixed(1)}°; no passive SCM gain optimum exists at this frequency (check stability).`;
  } else if (optToScmDistance !== null && optToScmDistance < 1e-3) {
    summary = 'Γopt and simultaneous conjugate match ΓMS nearly coincide at this frequency.';
  } else {
    summary = `Γopt and ΓMS differ by |ΔΓ| = ${optToScmDistance?.toFixed(3) ?? '—'}. Matching purely for gain costs ${noisePenaltyAtScmDb !== null ? `+${noisePenaltyAtScmDb.toFixed(2)} dB` : '—'} in NF${gainPenaltyAtNoiseOptDb !== null ? `; matching purely for noise costs ${gainPenaltyAtNoiseOptDb.toFixed(2)} dB in available gain G_A` : ''}. Choose a compromise ΓS using noise & gain circles alongside stability bounds.`;
  }

  return {
    frequencyHz: record.frequencyHz,
    hasAlignedSParameters: sParams !== null,
    alignmentNote,
    noiseOptimal,
    gainOptimal,
    selected,
    optToScmDistance,
    noisePenaltyAtScmDb,
    gainPenaltyAtNoiseOptDb,
    summary,
  };
}

// ── Noise Parameter CSV Import / Export ──────────────────────────────

const REQUIRED_CSV_HEADERS = [
  'frequency_hz',
  'fmin_db',
  'gamma_opt_re',
  'gamma_opt_im',
  'rn_ohm',
  'z0_ohm',
] as const;

export function parseNoiseParametersCsv(
  csvText: string,
  filename = 'noise_parameters.csv',
  fileSizeBytes?: number
): NoiseCsvParseResult {
  const diagnostics: NoiseParameterDiagnostic[] = [];
  const rawLines = csvText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');

  let headerIdx = -1;
  let headerCols: string[] = [];

  for (let i = 0; i < rawLines.length; i += 1) {
    const trimmed = rawLines[i].trim();
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('!')) continue;
    // Detect accidental Touchstone file
    if (trimmed.startsWith('[')) {
      diagnostics.push({
        severity: 'error',
        code: 'TOUCHSTONE_V2_NOT_CSV',
        line: i + 1,
        message: 'Detected Touchstone v2 bracket keyword instead of documented Noise Parameter CSV headers.',
        suggestion: `Provide a CSV with header: ${NOISE_CSV_FORMAT_DOC}`,
      });
      return { ok: false, filename, dataset: null, diagnostics };
    }
    const cols = trimmed.split(',').map((c) => c.trim().toLowerCase());
    headerIdx = i;
    headerCols = cols;
    break;
  }

  if (headerIdx === -1) {
    diagnostics.push({
      severity: 'error',
      code: 'EMPTY_CSV',
      message: 'Noise parameter CSV file is empty or contains only comments.',
    });
    return { ok: false, filename, dataset: null, diagnostics };
  }

  const missingHeaders = REQUIRED_CSV_HEADERS.filter((h) => !headerCols.includes(h));
  if (missingHeaders.length > 0) {
    diagnostics.push({
      severity: 'error',
      code: 'INVALID_CSV_HEADER',
      line: headerIdx + 1,
      message: `Missing required CSV header column(s): ${missingHeaders.join(', ')}.`,
      suggestion: `Expected header row: ${NOISE_CSV_FORMAT_DOC}`,
    });
    return { ok: false, filename, dataset: null, diagnostics };
  }

  const colIndex = Object.fromEntries(
    REQUIRED_CSV_HEADERS.map((h) => [h, headerCols.indexOf(h)])
  ) as Record<(typeof REQUIRED_CSV_HEADERS)[number], number>;

  const records: NoiseParameterRecord[] = [];
  for (let i = headerIdx + 1; i < rawLines.length; i += 1) {
    const trimmed = rawLines[i].trim();
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('!')) continue;
    const parts = trimmed.split(',').map((c) => c.trim());
    if (parts.length < REQUIRED_CSV_HEADERS.length) {
      diagnostics.push({
        severity: 'error',
        code: 'INCOMPLETE_CSV_ROW',
        line: i + 1,
        message: `Row has ${parts.length} column(s); expected at least ${REQUIRED_CSV_HEADERS.length}.`,
      });
      continue;
    }

    const nums = REQUIRED_CSV_HEADERS.map((h) => Number(parts[colIndex[h]]));
    const built = validateAndBuildNoiseRecord(
      {
        frequencyHz: nums[0],
        fMinMode: 'db',
        fMinValue: nums[1],
        gammaOptMode: 'cartesian',
        gammaOptA: nums[2],
        gammaOptB: nums[3],
        rnOhm: nums[4],
        referenceImpedanceOhm: nums[5],
      },
      i + 1
    );

    if (!built.ok) {
      diagnostics.push(...built.diagnostics);
    } else {
      diagnostics.push(...built.warnings);
      records.push(built.record);
    }
  }

  const hasParseErrors = diagnostics.some((d) => d.severity === 'error');
  if (hasParseErrors || records.length === 0) {
    if (records.length === 0 && !hasParseErrors) {
      diagnostics.push({
        severity: 'error',
        code: 'NO_DATA_ROWS',
        message: 'CSV contains a valid header but no noise parameter data rows.',
      });
    }
    return { ok: false, filename, dataset: null, diagnostics };
  }

  const warningsOnly = diagnostics
    .filter((d) => d.severity === 'warning')
    .map((d) => d.message);

  const meta: NoiseCsvImportMetadata = {
    filename,
    importedAtIso: new Date().toISOString(),
    pointCount: records.length,
    startHz: records[0].frequencyHz,
    stopHz: records[records.length - 1].frequencyHz,
    referenceImpedanceOhm: records[0].referenceImpedanceOhm,
    fileSizeBytes,
    validationWarnings: warningsOnly,
  };

  const dataset = buildNoiseParameterDataset({
    id: `noise-csv-${Date.now()}`,
    name: filename.replace(/\.csv$/i, ''),
    sourceKind: 'imported-csv',
    records,
    importedMetadata: meta,
    extraDiagnostics: diagnostics,
  });

  if (!dataset.isValid) {
    return { ok: false, filename, dataset: null, diagnostics: dataset.diagnostics };
  }

  return { ok: true, filename, dataset, diagnostics: dataset.diagnostics };
}

export function exportNoiseParametersCsv(dataset: NoiseParameterDataset): string {
  const lines: string[] = [
    `# MogedLab RF Noise Parameters CSV (${dataset.sourceKind})`,
    `# Dataset: ${dataset.name} | Z0 = ${dataset.referenceImpedanceOhm} ohm`,
    NOISE_CSV_FORMAT_DOC,
  ];
  for (const r of dataset.records) {
    lines.push(
      [
        r.frequencyHz.toPrecision(8),
        r.nfMinDb.toFixed(4),
        r.gammaOpt.re.toFixed(6),
        r.gammaOpt.im.toFixed(6),
        r.rnOhm.toFixed(4),
        r.referenceImpedanceOhm.toFixed(4),
      ].join(',')
    );
  }
  return lines.join('\n');
}

// ── Report Builder ───────────────────────────────────────────────────

export function buildNoiseParameterReportData(params: {
  dataset: NoiseParameterDataset;
  selectedIndex: number;
  selectedGammaS: ComplexNumber;
  targetNfValuesDb: readonly number[];
  comparison: NoiseGainComparison | null;
  networkStabilityClassification: NoiseParameterReportData['networkStabilityClassification'];
  matchedSParamsAtSelectedFreq: TwoPortSParameters | null;
}): NoiseParameterReportData | null {
  const { dataset, selectedIndex, selectedGammaS, targetNfValuesDb } = params;
  if (dataset.records.length === 0) return null;
  const { points, summary } = analyzeNoiseParameterDataset({
    dataset,
    gammaS: selectedGammaS,
    targetNfValuesDb,
  });
  const safeIdx = Math.max(0, Math.min(selectedIndex, points.length - 1));
  const pt = points[safeIdx];
  return {
    datasetName: dataset.name,
    sourceKind: dataset.sourceKind,
    referenceImpedanceOhm: dataset.referenceImpedanceOhm,
    importedMetadata: dataset.importedMetadata,
    startHz: summary.startHz,
    stopHz: summary.stopHz,
    pointCount: summary.pointCount,
    selectedFrequencyHz: pt.frequencyHz,
    selectedRecord: pt.record,
    selectedEvaluation: pt.evaluation,
    targetNfValuesDb: [...targetNfValuesDb],
    activeCircles: pt.circles,
    comparison: params.comparison,
    networkStabilityClassification: params.networkStabilityClassification,
    matchedSParamsAtSelectedFreq: params.matchedSParamsAtSelectedFreq,
    records: dataset.records,
    diagnostics: [...dataset.diagnostics, ...pt.evaluation.diagnostics],
    summary,
    assumptions: NOISE_PARAMETER_ASSUMPTIONS,
  };
}
