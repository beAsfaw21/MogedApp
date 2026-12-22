import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  NOISE_CSV_FORMAT_DOC,
  analyzeNoiseParameterDataset,
  buildNoiseParameterDataset,
  buildNoiseParameterReportData,
  compareNoiseAndGainMatching,
  computeConstantNoiseCircle,
  evaluateNoiseFigureAtSource,
  exportNoiseParametersCsv,
  findAlignedSParameterPoint,
  noiseFactorToFigureDb,
  noiseFigureDbToFactor,
  parseNoiseParametersCsv,
  validateAndBuildNoiseRecord,
  verifyNoiseCircleBoundary,
} from './noiseParameters.ts';
import {
  buildTwoPortDataset,
  buildTwoPortReportData,
} from './sParameters.ts';
import {
  buildNoiseParametersStandaloneReport,
  buildTwoPortStandaloneReport,
  formatEngineeringReportCsv,
  formatEngineeringReportHtml,
} from './measurementEngine.ts';
import {
  complex,
  complexFromPolar,
  complexMag,
} from './complexImpedance.ts';
import { solveSimultaneousConjugateMatch } from './gainAnalysis.ts';
import type { NoiseParameterRecord } from '../../types/virtualLabNoiseParameters.ts';
import type { TwoPortSParameters } from '../../types/virtualLabSParameters.ts';

function approx(actual: number, expected: number, tol = 1e-6, label = '') {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${label ? `${label}: ` : ''}expected ${expected}, got ${actual} (diff=${Math.abs(actual - expected)})`
  );
}

function makeRecord(overrides: Partial<{
  frequencyHz: number;
  fMinMode: 'db' | 'linear';
  fMinValue: number;
  gammaOptMode: 'cartesian' | 'polar';
  gammaOptA: number;
  gammaOptB: number;
  rnOhm: number;
  referenceImpedanceOhm: number;
}> = {}): NoiseParameterRecord {
  const res = validateAndBuildNoiseRecord({
    frequencyHz: overrides.frequencyHz ?? 2.4e9,
    fMinMode: overrides.fMinMode ?? 'db',
    fMinValue: overrides.fMinValue ?? 0.8,
    gammaOptMode: overrides.gammaOptMode ?? 'polar',
    gammaOptA: overrides.gammaOptA ?? 0.45,
    gammaOptB: overrides.gammaOptB ?? 120,
    rnOhm: overrides.rnOhm ?? 15,
    referenceImpedanceOhm: overrides.referenceImpedanceOhm ?? 50,
  });
  assert.equal(res.ok, true);
  return res.record;
}

// Unconditionally stable bilateral LNA-like transistor at 2.4 GHz
const STABLE_LNA: TwoPortSParameters = {
  s11: complex(0.32, -0.22),
  s12: complex(0.06, 0.03),
  s21: complex(2.1, -0.7),
  s22: complex(0.28, 0.30),
};

// Classic conditionally stable bilateral microwave FET (Pozar Ex. 12.1 style)
const CONDITIONAL_FET: TwoPortSParameters = {
  s11: complexFromPolar(0.894, (-60.6 * Math.PI) / 180),
  s21: complexFromPolar(3.122, (123.6 * Math.PI) / 180),
  s12: complexFromPolar(0.02, (62.4 * Math.PI) / 180),
  s22: complexFromPolar(0.781, (-27.6 * Math.PI) / 180),
};

describe('RF Noise Parameters, Noise Figure Analysis & Constant-NF Circles', () => {
  it('1. converts accurately between NFmin (dB) and linear noise factor Fmin', () => {
    approx(noiseFigureDbToFactor(0)!, 1, 1e-12, '0 dB -> 1');
    approx(noiseFigureDbToFactor(3)!, Math.pow(10, 0.3), 1e-12, '3 dB');
    approx(noiseFactorToFigureDb(1)!, 0, 1e-12, '1 -> 0 dB');
    approx(noiseFactorToFigureDb(2)!, 10 * Math.log10(2), 1e-12, '2 -> 3.0103 dB');
    assert.equal(noiseFigureDbToFactor(-0.5), null);
    assert.equal(noiseFactorToFigureDb(0.5), null);
    assert.equal(noiseFigureDbToFactor(Number.NaN), null);
    assert.equal(noiseFactorToFigureDb(Number.POSITIVE_INFINITY), null);

    // Record validation rejects negative NFmin (dB) and linear Fmin < 1
    assert.equal(
      validateAndBuildNoiseRecord({
        frequencyHz: 1e9,
        fMinMode: 'db',
        fMinValue: -0.2,
        gammaOptMode: 'cartesian',
        gammaOptA: 0,
        gammaOptB: 0,
        rnOhm: 10,
        referenceImpedanceOhm: 50,
      }).ok,
      false
    );
    assert.equal(
      validateAndBuildNoiseRecord({
        frequencyHz: 1e9,
        fMinMode: 'linear',
        fMinValue: 0.9,
        gammaOptMode: 'cartesian',
        gammaOptA: 0,
        gammaOptB: 0,
        rnOhm: 10,
        referenceImpedanceOhm: 50,
      }).ok,
      false
    );

    const recLinear = makeRecord({ fMinMode: 'linear', fMinValue: 1.2589254117941673 });
    approx(recLinear.nfMinDb, 1.0, 1e-9, 'linear -> dB');
  });

  it('2. returns exact F = Fmin and NF = NFmin when ΓS = Γopt', () => {
    const rec = makeRecord({ fMinMode: 'db', fMinValue: 1.2, gammaOptMode: 'polar', gammaOptA: 0.5, gammaOptB: 135 });
    const ev = evaluateNoiseFigureAtSource(rec, rec.gammaOpt);
    assert.equal(ev.status, 'valid');
    assert.equal(ev.isAtOptimum, true);
    approx(ev.noiseFactor!, rec.fMin, 1e-12, 'F at Γopt');
    approx(ev.noiseFigureDb!, rec.nfMinDb, 1e-12, 'NF at Γopt');
    approx(ev.excessNoiseFactor!, 0, 1e-12, 'excess F');
    approx(ev.excessNoiseDb!, 0, 1e-12, 'excess NF');
    approx(ev.sensitivityFPerUnitGamma!, 0, 1e-12, 'zero gradient at optimum');
  });

  it('3. computes exact noise figure for matched source termination ΓS = 0', () => {
    const rec = makeRecord({
      fMinMode: 'db',
      fMinValue: 1.0,
      gammaOptMode: 'cartesian',
      gammaOptA: 0.3,
      gammaOptB: 0.4,
      rnOhm: 25,
      referenceImpedanceOhm: 50,
    });
    const ev = evaluateNoiseFigureAtSource(rec, complex(0, 0));
    assert.equal(ev.status, 'valid');
    // Hand calculation: F = Fmin + 4*(Rn/Z0)*|Γopt|^2 / |1+Γopt|^2
    const rnNorm = 25 / 50;
    const gOptSq = 0.3 * 0.3 + 0.4 * 0.4; // 0.25
    const onePlusOptSq = 1.3 * 1.3 + 0.4 * 0.4; // 1.85
    const expectedF = rec.fMin + (4 * rnNorm * gOptSq) / onePlusOptSq;
    approx(ev.noiseFactor!, expectedF, 1e-12, 'F(ΓS=0)');
    approx(ev.noiseFigureDb!, 10 * Math.log10(expectedF), 1e-12, 'NF(ΓS=0)');
    assert.ok(ev.noiseFigureDb! > rec.nfMinDb);
  });

  it('4. computes exact noise figure for arbitrary nonzero source mismatch', () => {
    const rec = makeRecord({
      fMinMode: 'linear',
      fMinValue: 1.5,
      gammaOptMode: 'cartesian',
      gammaOptA: 0.2,
      gammaOptB: -0.3,
      rnOhm: 12.5,
      referenceImpedanceOhm: 50,
    });
    const gammaS = complex(-0.4, 0.3);
    const ev = evaluateNoiseFigureAtSource(rec, gammaS);
    assert.equal(ev.status, 'valid');
    const diffSq = (-0.4 - 0.2) ** 2 + (0.3 - (-0.3)) ** 2; // 0.72
    const oneMinusGsSq = 1 - ((-0.4) ** 2 + 0.3 ** 2); // 0.75
    const onePlusOptSq = (1 + 0.2) ** 2 + (-0.3) ** 2; // 1.53
    const expectedF = 1.5 + (4 * 0.25 * diffSq) / (oneMinusGsSq * onePlusOptSq);
    approx(ev.noiseFactor!, expectedF, 1e-12, 'F mismatch');
    approx(ev.distanceFromOpt!, Math.sqrt(diffSq), 1e-12, '|ΓS-Γopt|');
    // Verify analytical gradient magnitude via central finite difference
    const h = 1e-6;
    const fpx = evaluateNoiseFigureAtSource(rec, complex(gammaS.re + h, gammaS.im)).noiseFactor!;
    const fmx = evaluateNoiseFigureAtSource(rec, complex(gammaS.re - h, gammaS.im)).noiseFactor!;
    const fpy = evaluateNoiseFigureAtSource(rec, complex(gammaS.re, gammaS.im + h)).noiseFactor!;
    const fmy = evaluateNoiseFigureAtSource(rec, complex(gammaS.re, gammaS.im - h)).noiseFactor!;
    const fdGrad = Math.hypot((fpx - fmx) / (2 * h), (fpy - fmy) / (2 * h));
    approx(ev.sensitivityFPerUnitGamma!, fdGrad, 1e-6, '|∇F| matches FD');
  });

  it('5. handles complex Γopt entered in polar vs cartesian form identically', () => {
    const recPolar = makeRecord({ gammaOptMode: 'polar', gammaOptA: 0.6, gammaOptB: -60 });
    const recCart = makeRecord({
      gammaOptMode: 'cartesian',
      gammaOptA: 0.6 * Math.cos((-60 * Math.PI) / 180),
      gammaOptB: 0.6 * Math.sin((-60 * Math.PI) / 180),
    });
    const evP = evaluateNoiseFigureAtSource(recPolar, complex(0.1, 0.2));
    const evC = evaluateNoiseFigureAtSource(recCart, complex(0.1, 0.2));
    approx(evP.noiseFactor!, evC.noiseFactor!, 1e-12, 'polar vs cartesian F');
    approx(evP.noiseFigureDb!, evC.noiseFigureDb!, 1e-12, 'polar vs cartesian NF');
  });

  it('6. scales excess noise linearly with equivalent noise resistance Rn', () => {
    const rec1 = makeRecord({ rnOhm: 10 });
    const rec2 = makeRecord({ rnOhm: 30 });
    const gammaS = complex(0.1, -0.2);
    const ev1 = evaluateNoiseFigureAtSource(rec1, gammaS);
    const ev2 = evaluateNoiseFigureAtSource(rec2, gammaS);
    approx(ev2.excessNoiseFactor!, 3 * ev1.excessNoiseFactor!, 1e-12, 'excess F scales 3x with Rn');
  });

  it('7. computes exact constant-noise-figure circle center CF = Γopt / (1 + N)', () => {
    const rec = makeRecord({
      fMinMode: 'db',
      fMinValue: 1.0,
      gammaOptMode: 'cartesian',
      gammaOptA: 0.4,
      gammaOptB: -0.2,
      rnOhm: 20,
      referenceImpedanceOhm: 50,
    });
    const targetNfDb = 2.0;
    const circle = computeConstantNoiseCircle(rec, targetNfDb);
    assert.equal(circle.status, 'valid');
    const targetF = Math.pow(10, 0.2);
    const onePlusOptSq = 1.4 ** 2 + (-0.2) ** 2; // 2.0
    const expectedN = ((targetF - rec.fMin) * onePlusOptSq) / (4 * (20 / 50));
    approx(circle.noiseParamN!, expectedN, 1e-12, 'N');
    approx(circle.center!.re, 0.4 / (1 + expectedN), 1e-12, 'CF.re');
    approx(circle.center!.im, -0.2 / (1 + expectedN), 1e-12, 'CF.im');
  });

  it('8. computes exact constant-noise-figure circle radius rF and passive-disk flags', () => {
    const rec = makeRecord({
      fMinMode: 'db',
      fMinValue: 0.5,
      gammaOptMode: 'polar',
      gammaOptA: 0.5,
      gammaOptB: 60,
      rnOhm: 15,
      referenceImpedanceOhm: 50,
    });
    const tight = computeConstantNoiseCircle(rec, 0.8);
    assert.equal(tight.status, 'valid');
    const n = tight.noiseParamN!;
    const expectedR = Math.sqrt(n * (n + 1 - 0.25)) / (1 + n);
    approx(tight.radius!, expectedR, 1e-12, 'rF tight');
    assert.equal(tight.intersectsPassiveDisk, true);
    assert.equal(tight.liesEntirelyInPassiveDisk, true);
    assert.equal(tight.extendsOutsidePassiveDisk, false);

    // Very high target NF circle extends outside unit disk |ΓS| = 1
    const wide = computeConstantNoiseCircle(rec, 8.0);
    assert.equal(wide.status, 'valid');
    assert.equal(wide.intersectsPassiveDisk, true);
    // For passive Γopt and finite N, verify consistency of geometry flags
    const cMag = complexMag(wide.center!);
    assert.equal(wide.liesEntirelyInPassiveDisk, cMag + wide.radius! <= 1 + 1e-9);
    assert.equal(wide.extendsOutsidePassiveDisk, cMag + wide.radius! > 1 + 1e-9);
  });

  it('9. verifies direct noise-factor formula matches target NF on circle boundary points', () => {
    const rec = makeRecord({
      fMinMode: 'db',
      fMinValue: 0.9,
      gammaOptMode: 'polar',
      gammaOptA: 0.55,
      gammaOptB: 145,
      rnOhm: 18,
      referenceImpedanceOhm: 50,
    });
    for (const target of [1.2, 1.8, 2.5, 4.0]) {
      const circle = computeConstantNoiseCircle(rec, target);
      assert.equal(circle.status, 'valid');
      const v = verifyNoiseCircleBoundary(rec, circle, 24);
      assert.ok(v.checkedCount > 0, `checked passive points for ${target} dB`);
      assert.ok(v.maxErrorF < 1e-9, `maxErrorF too large: ${v.maxErrorF}`);
      assert.ok(v.maxErrorDb < 1e-9, `maxErrorDb too large: ${v.maxErrorDb}`);
    }
  });

  it('10. collapses target NF = NFmin to single optimum-point contour at Γopt', () => {
    const rec = makeRecord({ fMinMode: 'db', fMinValue: 1.5, gammaOptMode: 'cartesian', gammaOptA: 0.35, gammaOptB: -0.25 });
    const circle = computeConstantNoiseCircle(rec, 1.5);
    assert.equal(circle.status, 'optimum-point');
    approx(circle.noiseParamN!, 0, 1e-12, 'N = 0');
    approx(circle.radius!, 0, 1e-12, 'rF = 0');
    approx(circle.center!.re, rec.gammaOpt.re, 1e-12, 'center.re');
    approx(circle.center!.im, rec.gammaOpt.im, 1e-12, 'center.im');
    assert.equal(circle.liesEntirelyInPassiveDisk, true);
  });

  it('11. rejects target NF < NFmin cleanly with below-fmin status', () => {
    const rec = makeRecord({ fMinMode: 'db', fMinValue: 1.5 });
    const circle = computeConstantNoiseCircle(rec, 1.0);
    assert.equal(circle.status, 'below-fmin');
    assert.equal(circle.center, null);
    assert.equal(circle.radius, null);
    assert.equal(circle.intersectsPassiveDisk, false);
  });

  it('12. handles Rn = 0 Ω cleanly in both evaluation and circle computation', () => {
    const rec = makeRecord({ fMinMode: 'db', fMinValue: 1.2, rnOhm: 0 });
    const ev = evaluateNoiseFigureAtSource(rec, complex(-0.5, 0.4));
    assert.equal(ev.status, 'valid');
    approx(ev.noiseFactor!, rec.fMin, 1e-12, 'F = Fmin everywhere for Rn = 0');
    approx(ev.excessNoiseFactor!, 0, 1e-12);
    assert.ok(ev.diagnostics.some((d) => d.code === 'ZERO_RN'));

    const cEq = computeConstantNoiseCircle(rec, 1.2);
    assert.equal(cEq.status, 'optimum-point');

    const cAbove = computeConstantNoiseCircle(rec, 2.0);
    assert.equal(cAbove.status, 'zero-rn');
    assert.equal(cAbove.center, null);
    assert.equal(cAbove.radius, null);
  });

  it('13. distinguishes passive vs active source terminations (|ΓS| > 1)', () => {
    const rec = makeRecord();
    const passiveEv = evaluateNoiseFigureAtSource(rec, complex(0.6, 0.5));
    assert.equal(passiveEv.status, 'valid');
    assert.equal(passiveEv.isGammaSPassive, true);

    const activeEv = evaluateNoiseFigureAtSource(rec, complex(0.9, 0.8)); // |ΓS| ≈ 1.204
    assert.equal(activeEv.status, 'active-source');
    assert.equal(activeEv.isGammaSPassive, false);
    assert.equal(activeEv.noiseFactor, null);
    assert.equal(activeEv.noiseFigureDb, null);
    assert.ok(activeEv.diagnostics.some((d) => d.code === 'ACTIVE_SOURCE_TERMINATION'));

    // Also warns when |Γopt| > 1
    const warnRec = validateAndBuildNoiseRecord({
      frequencyHz: 1e9,
      fMinMode: 'db',
      fMinValue: 1.0,
      gammaOptMode: 'polar',
      gammaOptA: 1.2,
      gammaOptB: 30,
      rnOhm: 20,
      referenceImpedanceOhm: 50,
    });
    assert.equal(warnRec.ok, true);
    assert.ok(warnRec.warnings.some((w) => w.code === 'GAMMA_OPT_OUTSIDE_UNIT_DISK'));
  });

  it('14. handles singular denominators (|ΓS| = 1 and Γopt = -1)', () => {
    const rec = makeRecord();
    const unitCircleEv = evaluateNoiseFigureAtSource(rec, complex(1, 0));
    assert.equal(unitCircleEv.status, 'singular');
    assert.equal(unitCircleEv.noiseFactor, null);
    assert.ok(unitCircleEv.diagnostics.some((d) => d.code === 'SINGULAR_UNIT_GAMMA_S'));

    // Builder rejects Γopt = -1
    const buildNegOne = validateAndBuildNoiseRecord({
      frequencyHz: 1e9,
      fMinMode: 'db',
      fMinValue: 1.0,
      gammaOptMode: 'cartesian',
      gammaOptA: -1,
      gammaOptB: 0,
      rnOhm: 20,
      referenceImpedanceOhm: 50,
    });
    assert.equal(buildNegOne.ok, false);
    assert.ok(buildNegOne.diagnostics.some((d) => d.code === 'SINGULAR_GAMMA_OPT'));

    // Direct evaluator & circle function guard against manually constructed Γopt = -1
    const badRec: NoiseParameterRecord = {
      ...rec,
      gammaOpt: complex(-1, 0),
      gammaOptMag: 1,
      gammaOptPhaseDeg: 180,
    };
    assert.equal(evaluateNoiseFigureAtSource(badRec, complex(0, 0)).status, 'singular');
    assert.equal(computeConstantNoiseCircle(badRec, 2.0).status, 'singular');
  });

  it('15. validates frequency-dependent datasets (ordering, uniqueness, Z0 consistency) and summarizes broadband sweep', () => {
    const r1 = makeRecord({ frequencyHz: 1e9, fMinValue: 0.7 });
    const r2 = makeRecord({ frequencyHz: 2e9, fMinValue: 0.9 });
    const r3 = makeRecord({ frequencyHz: 3e9, fMinValue: 1.3 });

    const validDs = buildNoiseParameterDataset({
      id: 'lna-sweep',
      name: 'LNA 1-3 GHz',
      sourceKind: 'manual',
      records: [r1, r2, r3],
    });
    assert.equal(validDs.isValid, true);
    const analyzed = analyzeNoiseParameterDataset({
      dataset: validDs,
      gammaS: complex(0, 0),
      targetNfValuesDb: [1.0, 1.5, 2.5],
    });
    assert.equal(analyzed.points.length, 3);
    assert.equal(analyzed.summary.isSinglePointOnly, false);
    assert.equal(analyzed.summary.minNfPoint?.frequencyHz, 1e9);
    approx(analyzed.summary.minNfPoint!.nfMinDb, 0.7, 1e-9);

    // Out-of-order frequencies rejected
    const outOfOrder = buildNoiseParameterDataset({
      id: 'bad-order',
      name: 'Bad',
      sourceKind: 'manual',
      records: [r2, r1],
    });
    assert.equal(outOfOrder.isValid, false);
    assert.ok(outOfOrder.diagnostics.some((d) => d.code === 'NON_INCREASING_FREQUENCY'));

    // Duplicate frequencies rejected
    const dup = buildNoiseParameterDataset({
      id: 'bad-dup',
      name: 'Dup',
      sourceKind: 'manual',
      records: [r1, r1],
    });
    assert.equal(dup.isValid, false);
    assert.ok(dup.diagnostics.some((d) => d.code === 'DUPLICATE_FREQUENCY'));

    // Inconsistent Z0 rejected
    const r75 = makeRecord({ frequencyHz: 2e9, referenceImpedanceOhm: 75 });
    const badZ0 = buildNoiseParameterDataset({
      id: 'bad-z0',
      name: 'Z0',
      sourceKind: 'manual',
      records: [r1, r75],
    });
    assert.equal(badZ0.isValid, false);
    assert.ok(badZ0.diagnostics.some((d) => d.code === 'INCONSISTENT_Z0'));
  });

  it('16. never silently interpolates missing S-parameter frequencies or mismatched Z0', () => {
    const sDs = buildTwoPortDataset({
      id: 's-ds',
      name: 'S-Data',
      description: 'Test',
      referenceImpedanceOhm: 50,
      sourceKind: 'custom-table',
      equationsNote: 'Test',
      rawPoints: [
        { frequencyHz: 1e9, sParams: STABLE_LNA },
        { frequencyHz: 3e9, sParams: STABLE_LNA },
      ],
    });

    // Exact match succeeds
    const hit = findAlignedSParameterPoint(sDs, 1e9, 50);
    assert.ok(hit.sParams !== null);

    // Missing intermediate frequency returns null (no interpolation)
    const miss = findAlignedSParameterPoint(sDs, 2e9, 50);
    assert.equal(miss.sParams, null);
    assert.match(miss.note, /no silent interpolation/i);

    // Reference impedance mismatch returns null
    const zMismatch = findAlignedSParameterPoint(sDs, 1e9, 75);
    assert.equal(zMismatch.sParams, null);
    assert.match(zMismatch.note, /mismatch/i);
  });

  it('17. round-trips noise parameter CSV export/import and reports line-numbered errors', () => {
    const original = buildNoiseParameterDataset({
      id: 'orig',
      name: 'Measured LNA',
      sourceKind: 'manual',
      records: [
        makeRecord({ frequencyHz: 1e9, fMinValue: 0.6, gammaOptMode: 'cartesian', gammaOptA: 0.3, gammaOptB: 0.25, rnOhm: 12 }),
        makeRecord({ frequencyHz: 2e9, fMinValue: 0.85, gammaOptMode: 'cartesian', gammaOptA: -0.15, gammaOptB: 0.4, rnOhm: 16 }),
      ],
    });

    const csv = exportNoiseParametersCsv(original);
    assert.ok(csv.includes(NOISE_CSV_FORMAT_DOC));
    const parsed = parseNoiseParametersCsv(csv, 'measured_lna.csv', csv.length);
    assert.equal(parsed.ok, true);
    assert.equal(parsed.dataset!.sourceKind, 'imported-csv');
    assert.equal(parsed.dataset!.importedMetadata?.filename, 'measured_lna.csv');
    assert.equal(parsed.dataset!.records.length, 2);
    approx(parsed.dataset!.records[0].nfMinDb, 0.6, 1e-4, 'round-trip nfMinDb');
    approx(parsed.dataset!.records[1].gammaOpt.re, -0.15, 1e-5, 'round-trip gammaOpt.re');
    approx(parsed.dataset!.records[1].rnOhm, 16, 1e-4, 'round-trip rnOhm');

    // Rejects Touchstone v2 bracket keywords
    const tsV2 = parseNoiseParametersCsv('[Version] 2.0\n[Noise Data]\n1e9 0.5 0.2 30 0.1', 'bad.s2p');
    assert.equal(tsV2.ok, false);
    assert.ok(tsV2.diagnostics.some((d) => d.code === 'TOUCHSTONE_V2_NOT_CSV'));

    // Reports missing required header columns
    const badHeader = parseNoiseParametersCsv('freq,fmin,rn\n1e9,0.5,10', 'bad_hdr.csv');
    assert.equal(badHeader.ok, false);
    assert.ok(badHeader.diagnostics.some((d) => d.code === 'INVALID_CSV_HEADER'));

    // Reports line-numbered row error
    const badRow = parseNoiseParametersCsv(
      `${NOISE_CSV_FORMAT_DOC}\n1e9,0.5,0.2,0.1,10,50\n2e9,-0.4,0.2,0.1,10,50`,
      'bad_row.csv'
    );
    assert.equal(badRow.ok, false);
    const rowErr = badRow.diagnostics.find((d) => d.code === 'NEGATIVE_NFMIN_DB');
    assert.ok(rowErr);
    assert.equal(rowErr.line, 3);
  });

  it('18. compares noise-optimal Γopt vs gain-optimal SCM ΓMS without altering gain math', () => {
    const rec = makeRecord({
      frequencyHz: 2.4e9,
      fMinValue: 0.75,
      gammaOptMode: 'polar',
      gammaOptA: 0.55,
      gammaOptB: 130,
      rnOhm: 22,
    });
    const scm = solveSimultaneousConjugateMatch(2.4e9, STABLE_LNA);
    const gMs = scm.solutions.find((s) => s.id === scm.recommendedSolutionId)!.gammaS;

    const cmp = compareNoiseAndGainMatching({
      record: rec,
      sParams: STABLE_LNA,
      alignmentNote: 'Aligned directly.',
      selectedGammaS: complex(0.1, 0.1),
      selectedGammaL: complex(0, 0),
    });

    assert.equal(cmp.hasAlignedSParameters, true);
    assert.equal(cmp.noiseOptimal.available, true);
    assert.equal(cmp.gainOptimal.available, true);
    assert.ok(cmp.optToScmDistance! > 0.1, 'Γopt differs from ΓMS');
    assert.ok(cmp.noisePenaltyAtScmDb! > 0, 'matching for gain incurs NF penalty');
    assert.ok(cmp.gainPenaltyAtNoiseOptDb! > 0, 'matching for noise incurs G_A penalty');
    approx(cmp.gainOptimal.gammaS!.re, gMs.re, 1e-12, 'reuses exact SCM ΓMS');
    approx(cmp.noiseOptimal.noiseFigureDb!, rec.nfMinDb, 1e-12, 'NF at Γopt = NFmin');

    // Missing S-parameters keeps noise evaluation intact without fabricating gain
    const cmpNoS = compareNoiseAndGainMatching({
      record: rec,
      sParams: null,
      alignmentNote: 'No S-parameters at this frequency.',
      selectedGammaS: complex(0, 0),
      selectedGammaL: complex(0, 0),
    });
    assert.equal(cmpNoS.hasAlignedSParameters, false);
    assert.equal(cmpNoS.gainOptimal.available, false);
    assert.equal(cmpNoS.noiseOptimal.availableGain, null);
    approx(cmpNoS.noiseOptimal.noiseFigureDb!, rec.nfMinDb, 1e-12);
  });

  it('19. integrates existing stability analysis and warns on conditionally stable devices', () => {
    const rec = makeRecord({
      frequencyHz: 2.4e9,
      fMinValue: 0.65,
      gammaOptMode: 'polar',
      gammaOptA: 0.6,
      gammaOptB: 100,
      rnOhm: 15,
    });
    const cmp = compareNoiseAndGainMatching({
      record: rec,
      sParams: CONDITIONAL_FET,
      alignmentNote: 'Aligned FET.',
      selectedGammaS: rec.gammaOpt,
      selectedGammaL: complex(0, 0),
    });
    assert.equal(cmp.noiseOptimal.networkStability, 'potentially-conditionally-stable');
    assert.ok(
      cmp.noiseOptimal.warnings.some((w) => /conditionally stable|port stability/i.test(w)),
      'explicitly warns that low NF does not guarantee stability'
    );
  });

  it('20. integrates noise parameters into embedded Two-Port and standalone CSV/HTML reports with backward compatibility', () => {
    const rec = makeRecord({ frequencyHz: 2.4e9, fMinValue: 0.8 });
    const nDs = buildNoiseParameterDataset({
      id: 'n-ds',
      name: 'Bench LNA Noise',
      sourceKind: 'manual',
      records: [rec],
    });
    const sDs = buildTwoPortDataset({
      id: 's-ds',
      name: 'Bench LNA S2P',
      description: 'Test',
      referenceImpedanceOhm: 50,
      sourceKind: 'custom-table',
      equationsNote: 'Test',
      rawPoints: [{ frequencyHz: 2.4e9, sParams: STABLE_LNA }],
    });
    const cmp = compareNoiseAndGainMatching({
      record: rec,
      sParams: STABLE_LNA,
      alignmentNote: 'Aligned.',
      selectedGammaS: complex(0.1, 0.2),
      selectedGammaL: complex(0, 0),
    });
    const npReport = buildNoiseParameterReportData({
      dataset: nDs,
      selectedIndex: 0,
      selectedGammaS: complex(0.1, 0.2),
      targetNfValuesDb: [1.0, 1.5, 2.5],
      comparison: cmp,
      networkStabilityClassification: 'unconditionally-stable',
      matchedSParamsAtSelectedFreq: STABLE_LNA,
    });
    assert.ok(npReport !== null);

    // Embedded in Two-Port report
    const tp = buildTwoPortReportData({
      label: 'LNA',
      mode: 'single',
      referenceImpedanceOhm: 50,
      sweepConfig: { startHz: 2.4e9, stopHz: 2.4e9, points: 1, spacing: 'linear' },
      selectedIndex: 0,
      activeDataset: sDs,
      noiseParameters: npReport,
    });
    const embeddedReport = buildTwoPortStandaloneReport(tp);
    const embeddedCsv = formatEngineeringReportCsv(embeddedReport);
    const embeddedHtml = formatEngineeringReportHtml(embeddedReport);
    assert.ok(embeddedCsv.includes('Bench LNA Noise'));
    assert.ok(embeddedCsv.includes('Constant-NF Circle'));
    assert.ok(embeddedCsv.includes('Noise/Gain Comparison'));
    assert.ok(embeddedHtml.includes('RF Noise Parameter Analysis') || embeddedHtml.includes('Noise Parameter'));
    assert.ok(embeddedHtml.includes('Bench LNA Noise'));

    // Standalone noise report
    const standaloneReport = buildNoiseParametersStandaloneReport(npReport, 'Standalone LNA');
    const standaloneCsv = formatEngineeringReportCsv(standaloneReport);
    const standaloneHtml = formatEngineeringReportHtml(standaloneReport);
    assert.ok(standaloneCsv.includes('Bench LNA Noise'));
    assert.ok(standaloneCsv.includes('Constant-NF Circle'));
    assert.ok(standaloneHtml.includes('Standalone LNA'));
    assert.ok(standaloneHtml.includes('Γopt'));

    // Backward compatibility when noiseParameters is omitted
    const tpWithoutNoise = buildTwoPortReportData({
      label: 'Legacy Two-Port',
      mode: 'single',
      referenceImpedanceOhm: 50,
      sweepConfig: { startHz: 2.4e9, stopHz: 2.4e9, points: 1, spacing: 'linear' },
      selectedIndex: 0,
      activeDataset: sDs,
    });
    assert.equal(tpWithoutNoise.noiseParameters, undefined);
    const legacyCsv = formatEngineeringReportCsv(buildTwoPortStandaloneReport(tpWithoutNoise));
    assert.ok(legacyCsv.includes('Legacy Two-Port'));
    assert.ok(!legacyCsv.includes('Constant-NF Circle'));
  });
});
