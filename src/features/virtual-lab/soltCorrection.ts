import type { TwoPortDataset, TwoPortSParameters } from '../../types/virtualLabSParameters';
import type {
  SoltCalibrationKit,
  SoltCalibrationSolution,
  SoltDutCorrectionPoint,
  SoltDutCorrectionResult,
  SoltErrorTerms,
  SoltMeasuredDatasetInput,
  SoltUncertaintyPointSummary,
  SoltUncertaintyResult,
} from '../../types/virtualLabCalibration';
import {
  complex,
  complexAdd,
  complexDiv,
  complexMag,
  complexMul,
  complexSub,
} from './complexImpedance';
import { buildTwoPortDataset, evaluatePointDiagnostics } from './sParameters';
import { createSeededRng } from './toleranceAnalysis';
import {
  DEFAULT_SOLT_TOLERANCES,
  SOLT_ASSUMPTIONS,
  SOLT_LIMITATIONS,
  solveSoltCalibration,
} from './soltCalibration';
import { WelfordAccumulator } from './uncertaintyAnalysis';

/**
 * Exact coupled two-port DUT error correction for the classic 12-term VNA
 * error model (`12-term-classic-solt-v1`).
 *
 * Given solved error terms E and measured DUT S_M at frequency f:
 *   A = (S11M − E_DF) / E_RF,   B = (S21M − E_XF) / E_TF
 *   C = (S12M − E_XR) / E_TR,   D = (S22M − E_DR) / E_RR
 *   Δ = (1 + A·E_SF)(1 + D·E_SR) − B·C·E_LF·E_LR
 *
 * Coupled exact inverse:
 *   S11 = [A(1 + D·E_SR) − B·C·E_LF] / Δ
 *   S21 = [B(1 + D·(E_SR − E_LF))] / Δ
 *   S22 = [D(1 + A·E_SF) − B·C·E_LR] / Δ
 *   S12 = [C(1 + A·(E_SF − E_LR))] / Δ
 *
 * Preserves the raw DUT dataset completely unchanged and never silently
 * interpolates or extrapolates outside calibrated frequencies.
 */

export function correctSingleTwoPortPoint(
  sMeasured: TwoPortSParameters,
  e: SoltErrorTerms,
  singularityTol = DEFAULT_SOLT_TOLERANCES.singularityTolerance
):
  | { ok: true; sCorrected: TwoPortSParameters; detMag: number }
  | { ok: false; error: string; detMag: number | null } {
  const a = complexDiv(complexSub(sMeasured.s11, e.edf), e.erf);
  const b = complexDiv(complexSub(sMeasured.s21, e.exf), e.etf);
  const c = complexDiv(complexSub(sMeasured.s12, e.exr), e.etr);
  const d = complexDiv(complexSub(sMeasured.s22, e.edr), e.err);

  if (!a || !b || !c || !d) {
    return {
      ok: false,
      error: 'Singular tracking term (E_RF, E_TF, E_TR, or E_RR = 0) prevents DUT correction.',
      detMag: null,
    };
  }

  const onePlusASf = complexAdd(complex(1, 0), complexMul(a, e.esf));
  const onePlusDSr = complexAdd(complex(1, 0), complexMul(d, e.esr));
  const bc = complexMul(b, c);
  const det = complexSub(
    complexMul(onePlusASf, onePlusDSr),
    complexMul(bc, complexMul(e.elf, e.elr))
  );
  const detMag = complexMag(det);
  if (!Number.isFinite(detMag) || detMag <= singularityTol) {
    return {
      ok: false,
      error: `Coupled 12-term correction determinant is singular (|Δ| = ${detMag.toExponential(2)}).`,
      detMag,
    };
  }

  const s11Num = complexSub(complexMul(a, onePlusDSr), complexMul(bc, e.elf));
  const s21Num = complexMul(
    b,
    complexAdd(complex(1, 0), complexMul(d, complexSub(e.esr, e.elf)))
  );
  const s22Num = complexSub(complexMul(d, onePlusASf), complexMul(bc, e.elr));
  const s12Num = complexMul(
    c,
    complexAdd(complex(1, 0), complexMul(a, complexSub(e.esf, e.elr)))
  );

  const s11 = complexDiv(s11Num, det);
  const s21 = complexDiv(s21Num, det);
  const s22 = complexDiv(s22Num, det);
  const s12 = complexDiv(s12Num, det);

  if (!s11 || !s21 || !s22 || !s12) {
    return { ok: false, error: 'Division failed during coupled 12-term correction.', detMag };
  }

  return {
    ok: true,
    sCorrected: { s11, s12, s21, s22 },
    detMag,
  };
}

export function applySoltCorrection(params: {
  calibration: SoltCalibrationSolution;
  rawDutDataset: TwoPortDataset;
}): SoltDutCorrectionResult {
  const { calibration, rawDutDataset } = params;
  const tol = calibration.provenance.tolerances;
  const warnings: string[] = [...calibration.warnings];

  const fail = (error: string): SoltDutCorrectionResult => ({
    ok: false,
    fatalError: error,
    rawDataset: rawDutDataset,
    correctedDataset: null,
    points: [],
    correctedCount: 0,
    failedCount: rawDutDataset.points.length,
    provenance: calibration.provenance,
    warnings,
    assumptions: SOLT_ASSUMPTIONS,
    limitations: SOLT_LIMITATIONS,
  });

  if (!calibration.ok || calibration.points.length === 0) {
    return fail('Cannot apply DUT correction: calibration solution is invalid or empty.');
  }
  if (rawDutDataset.points.length === 0) {
    return fail('Measured DUT dataset contains zero frequency points.');
  }
  if (
    !Number.isFinite(rawDutDataset.referenceImpedanceOhm) ||
    Math.abs(rawDutDataset.referenceImpedanceOhm - calibration.referenceImpedanceOhm) >
      tol.impedanceMatchAbsTolOhm
  ) {
    return fail(
      `Reference impedance mismatch: DUT Z0=${rawDutDataset.referenceImpedanceOhm} Ω vs calibration Z0=${calibration.referenceImpedanceOhm} Ω.`
    );
  }

  // Strict grid alignment check (no silent interpolation or extrapolation)
  const calFreqs = calibration.frequencyGridHz;
  const dutFreqs = rawDutDataset.points.map((p) => p.frequencyHz);
  const fMinCal = calFreqs[0];
  const fMaxCal = calFreqs[calFreqs.length - 1];

  const points: SoltDutCorrectionPoint[] = [];
  const validRawPointsForDataset: Array<{ frequencyHz: number; sParams: TwoPortSParameters }> = [];
  let correctedCount = 0;
  let failedCount = 0;

  for (const dutPt of rawDutDataset.points) {
    const fHz = dutPt.frequencyHz;
    if (fHz < fMinCal - tol.frequencyMatchRelTol * Math.max(fMinCal, 1) || fHz > fMaxCal + tol.frequencyMatchRelTol * Math.max(fMaxCal, 1)) {
      failedCount += 1;
      points.push({
        frequencyHz: fHz,
        status: 'out-of-range',
        rawS: dutPt.sParams,
        correctedS: null,
        correctionDeterminantMag: null,
        isPassiveCorrected: null,
        failureReason: `DUT frequency ${fHz} Hz is outside calibration frequency grid [${fMinCal}, ${fMaxCal}] Hz (no extrapolation).`,
        warnings: [],
      });
      continue;
    }

    const calIdx = calFreqs.findIndex(
      (cf) => Math.abs(cf - fHz) <= tol.frequencyMatchRelTol * Math.max(Math.abs(fHz), Math.abs(cf), 1)
    );
    if (calIdx < 0) {
      failedCount += 1;
      points.push({
        frequencyHz: fHz,
        status: 'missing-calibration',
        rawS: dutPt.sParams,
        correctedS: null,
        correctionDeterminantMag: null,
        isPassiveCorrected: null,
        failureReason: `No exact calibration frequency matching ${fHz} Hz (no silent interpolation).`,
        warnings: [],
      });
      continue;
    }

    const calPt = calibration.points[calIdx];
    if (!calPt.errorTerms || calPt.status === 'singular' || calPt.status === 'incomplete' || calPt.status === 'invalid-standard' || calPt.status === 'out-of-range') {
      failedCount += 1;
      points.push({
        frequencyHz: fHz,
        status: calPt.status,
        rawS: dutPt.sParams,
        correctedS: null,
        correctionDeterminantMag: null,
        isPassiveCorrected: null,
        failureReason: calPt.failureReason ?? `Calibration point at ${fHz} Hz is unavailable (${calPt.status}).`,
        warnings: [...calPt.warnings],
      });
      continue;
    }

    const corr = correctSingleTwoPortPoint(dutPt.sParams, calPt.errorTerms, tol.singularityTolerance);
    if (!corr.ok) {
      failedCount += 1;
      points.push({
        frequencyHz: fHz,
        status: 'singular-correction',
        rawS: dutPt.sParams,
        correctedS: null,
        correctionDeterminantMag: corr.detMag,
        isPassiveCorrected: null,
        failureReason: corr.error,
        warnings: [...calPt.warnings],
      });
      continue;
    }

    const diag = evaluatePointDiagnostics(corr.sCorrected);
    const ptWarnings: string[] = [...calPt.warnings];
    if (!diag.isPassive) {
      ptWarnings.push('Corrected DUT is non-passive (I − S†S has negative eigenvalue); expected for active devices or noise-amplified points.');
    }

    correctedCount += 1;
    validRawPointsForDataset.push({ frequencyHz: fHz, sParams: corr.sCorrected });
    points.push({
      frequencyHz: fHz,
      status: 'corrected',
      rawS: dutPt.sParams,
      correctedS: corr.sCorrected,
      correctionDeterminantMag: corr.detMag,
      isPassiveCorrected: diag.isPassive,
      failureReason: null,
      warnings: ptWarnings,
    });
  }

  // If zero frequencies matched, fail cleanly
  if (correctedCount === 0) {
    return {
      ok: false,
      fatalError: `Zero DUT frequencies could be corrected (${failedCount}/${dutFreqs.length} failed alignment, range, or singularity checks).`,
      rawDataset: rawDutDataset,
      correctedDataset: null,
      points,
      correctedCount: 0,
      failedCount,
      provenance: calibration.provenance,
      warnings,
      assumptions: SOLT_ASSUMPTIONS,
      limitations: SOLT_LIMITATIONS,
    };
  }

  if (failedCount > 0) {
    warnings.push(`${failedCount} DUT frequency point(s) could not be corrected and are explicitly marked unavailable.`);
  }

  const correctedDataset = buildTwoPortDataset({
    id: `${rawDutDataset.id}-solt-corrected`,
    name: `${rawDutDataset.name} (SOLT Corrected)`,
    description: `Coupled ${calibration.errorModelConvention} (${calibration.completeness}) error-corrected S-parameters.`,
    referenceImpedanceOhm: rawDutDataset.referenceImpedanceOhm,
    sourceKind: 'custom-table',
    equationsNote: `Corrected via ${calibration.provenance.kitName} v${calibration.provenance.kitVersion}.`,
    rawPoints: validRawPointsForDataset,
  });

  return {
    ok: true,
    fatalError: null,
    rawDataset: rawDutDataset,
    correctedDataset,
    points,
    correctedCount,
    failedCount,
    provenance: calibration.provenance,
    warnings,
    assumptions: SOLT_ASSUMPTIONS,
    limitations: SOLT_LIMITATIONS,
  };
}

// ── Optional End-to-End Monte Carlo Uncertainty Propagation ──────────

function drawNormal(rng: () => number): number {
  const u1 = Math.max(1e-12, rng());
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

/**
 * Executes the ACTUAL SOLT calibration and coupled DUT correction pipeline
 * for each deterministic Monte Carlo draw across standard-measurement noise,
 * DUT-measurement noise, and optional shared positive-real Z0 uncertainty.
 */
export function propagateSoltUncertainty(params: {
  kit: SoltCalibrationKit;
  measurements: SoltMeasuredDatasetInput;
  rawDutDataset: TwoPortDataset;
  standardMeasReImStd: number;
  dutMeasReImStd: number;
  z0StdOhm?: number;
  sampleCount?: number;
  seed?: number;
  frequencyIndices?: readonly number[];
}): SoltUncertaintyResult {
  const sampleCount = Math.max(10, Math.min(2000, Math.trunc(params.sampleCount ?? 150)));
  const seed = params.seed ?? 42;
  const rng = createSeededRng(seed);
  const sStd = Math.max(0, params.standardMeasReImStd);
  const dStd = Math.max(0, params.dutMeasReImStd);
  const zStd = Math.max(0, params.z0StdOhm ?? 0);

  const nomFreqs = params.rawDutDataset.points.map((p) => p.frequencyHz);
  const targetIndices = params.frequencyIndices
    ? params.frequencyIndices.filter((i) => i >= 0 && i < nomFreqs.length)
    : nomFreqs.map((_, i) => i);

  const accByIdx = targetIndices.map(() => ({
    s11: new WelfordAccumulator(),
    s21: new WelfordAccumulator(),
    s12: new WelfordAccumulator(),
    s22: new WelfordAccumulator(),
    invalid: 0,
    reasons: new Map<string, number>(),
  }));

  const bump = (map: Map<string, number>, reason: string) => {
    map.set(reason, (map.get(reason) ?? 0) + 1);
  };

  for (let sIdx = 0; sIdx < sampleCount; sIdx += 1) {
    const z0Draw = zStd > 0 ? params.kit.referenceImpedanceOhm + drawNormal(rng) * zStd : params.kit.referenceImpedanceOhm;
    if (!Number.isFinite(z0Draw) || z0Draw <= 0) {
      for (const a of accByIdx) {
        a.invalid += 1;
        bump(a.reasons, 'Sampled Z0 ≤ 0 Ω');
      }
      continue;
    }

    const pertKit: SoltCalibrationKit = zStd > 0 ? { ...params.kit, referenceImpedanceOhm: z0Draw } : params.kit;
    const pertS = (s: TwoPortSParameters, sigma: number): TwoPortSParameters =>
      sigma <= 0
        ? s
        : {
            s11: complex(s.s11.re + drawNormal(rng) * sigma, s.s11.im + drawNormal(rng) * sigma),
            s12: complex(s.s12.re + drawNormal(rng) * sigma, s.s12.im + drawNormal(rng) * sigma),
            s21: complex(s.s21.re + drawNormal(rng) * sigma, s.s21.im + drawNormal(rng) * sigma),
            s22: complex(s.s22.re + drawNormal(rng) * sigma, s.s22.im + drawNormal(rng) * sigma),
          };

    const pertMeas: SoltMeasuredDatasetInput = {
      ...params.measurements,
      referenceImpedanceOhm: z0Draw,
      port1Measurements: params.measurements.port1Measurements.map((m) => ({
        ...m,
        points: m.points.map((pt) => ({
          frequencyHz: pt.frequencyHz,
          gammaMeasured:
            sStd > 0
              ? complex(pt.gammaMeasured.re + drawNormal(rng) * sStd, pt.gammaMeasured.im + drawNormal(rng) * sStd)
              : pt.gammaMeasured,
        })),
      })),
      port2Measurements: params.measurements.port2Measurements.map((m) => ({
        ...m,
        points: m.points.map((pt) => ({
          frequencyHz: pt.frequencyHz,
          gammaMeasured:
            sStd > 0
              ? complex(pt.gammaMeasured.re + drawNormal(rng) * sStd, pt.gammaMeasured.im + drawNormal(rng) * sStd)
              : pt.gammaMeasured,
        })),
      })),
      thruMeasurement: params.measurements.thruMeasurement
        ? buildTwoPortDataset({
            id: 'mc-thru',
            name: 'mc-thru',
            description: 'mc',
            referenceImpedanceOhm: z0Draw,
            sourceKind: 'custom-table',
            equationsNote: 'mc',
            rawPoints: params.measurements.thruMeasurement.points.map((pt) => ({
              frequencyHz: pt.frequencyHz,
              sParams: pertS(pt.sParams, sStd),
            })),
          })
        : null,
      isolationMeasurement: params.measurements.isolationMeasurement
        ? buildTwoPortDataset({
            id: 'mc-iso',
            name: 'mc-iso',
            description: 'mc',
            referenceImpedanceOhm: z0Draw,
            sourceKind: 'custom-table',
            equationsNote: 'mc',
            rawPoints: params.measurements.isolationMeasurement.points.map((pt) => ({
              frequencyHz: pt.frequencyHz,
              sParams: pertS(pt.sParams, sStd),
            })),
          })
        : null,
    };

    const pertDut = buildTwoPortDataset({
      id: 'mc-dut',
      name: 'mc-dut',
      description: 'mc',
      referenceImpedanceOhm: z0Draw,
      sourceKind: 'custom-table',
      equationsNote: 'mc',
      rawPoints: params.rawDutDataset.points.map((pt) => ({
        frequencyHz: pt.frequencyHz,
        sParams: pertS(pt.sParams, dStd),
      })),
    });

    const cal = solveSoltCalibration({ kit: pertKit, measurements: pertMeas });
    const corr = applySoltCorrection({ calibration: cal, rawDutDataset: pertDut });

    for (let k = 0; k < targetIndices.length; k += 1) {
      const fIdx = targetIndices[k];
      const pt = corr.points[fIdx];
      const acc = accByIdx[k];
      if (!corr.ok || !pt || !pt.correctedS) {
        acc.invalid += 1;
        bump(acc.reasons, pt?.failureReason ?? corr.fatalError ?? 'Calibration/correction failed');
        continue;
      }
      acc.s11.push(complexMag(pt.correctedS.s11));
      acc.s21.push(complexMag(pt.correctedS.s21));
      acc.s12.push(complexMag(pt.correctedS.s12));
      acc.s22.push(complexMag(pt.correctedS.s22));
    }
  }

  const points: SoltUncertaintyPointSummary[] = targetIndices.map((fIdx, k) => {
    const a = accByIdx[k];
    return {
      frequencyHz: nomFreqs[fIdx],
      validCount: a.s21.n,
      invalidCount: a.invalid,
      dutS11MagStdDev: a.s11.stdDev,
      dutS21MagStdDev: a.s21.stdDev,
      dutS12MagStdDev: a.s12.stdDev,
      dutS22MagStdDev: a.s22.stdDev,
      invalidReasons: [...a.reasons.entries()].map(([reason, count]) => ({ reason, count })),
    };
  });

  return {
    ok: true,
    fatalError: null,
    seed,
    sampleCount,
    points,
    warnings: [],
    note: 'End-to-end deterministic Monte Carlo executed the actual SOLT solver and coupled DUT correction per sample. Empirical standard deviations are conditional on the assumed input noise model and do NOT certify calibration traceability.',
  };
}
