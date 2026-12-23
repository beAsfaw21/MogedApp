import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { complex, complexMag, complexSub } from './complexImpedance.ts';
import {
  abcdToS,
  buildTwoPortDataset,
  multiplyAbcdMatrices,
  sToAbcd,
} from './sParameters.ts';
import { exportTouchstoneS2P, parseTouchstoneS2P } from './touchstone.ts';
import {
  characterizeSymmetric2xThru,
  computeNormalizedAbcdConditionNumber,
  createDeembeddingPresets,
  deembedTwoPortFixtures,
  invertAbcdMatrix,
} from './deembedding.ts';
import {
  buildDeembeddingReportData,
  formatDeembeddingReportCsv,
  formatDeembeddingReportHtml,
} from './deembeddingReports.ts';
import type { TwoPortSParameters } from '../../types/virtualLabSParameters.ts';

function approx(actual: number, expected: number, tol = 1e-8, label = '') {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${label ? `${label}: ` : ''}expected ${expected}, got ${actual} (diff=${Math.abs(actual - expected)})`
  );
}

function makeDs(id: string, name: string, s: TwoPortSParameters, fHz = 1e9, z0 = 50) {
  return buildTwoPortDataset({
    id,
    name,
    description: name,
    referenceImpedanceOhm: z0,
    sourceKind: 'ideal-model',
    equationsNote: 'Unit test dataset',
    rawPoints: [{ frequencyHz: fHz, sParams: s }],
  });
}

function cascade3(l: TwoPortSParameters, d: TwoPortSParameters, r: TwoPortSParameters, z0 = 50): TwoPortSParameters {
  const tl = sToAbcd(l, z0);
  const td = sToAbcd(d, z0);
  const tr = sToAbcd(r, z0);
  if (!tl.ok || !td.ok || !tr.ok) throw new Error('test cascade sToAbcd failed');
  const s = abcdToS(multiplyAbcdMatrices(multiplyAbcdMatrices(tl.value, td.value), tr.value), z0);
  if (!s.ok) throw new Error('test cascade abcdToS failed');
  return s.value;
}

describe('RF Fixture De-Embedding, 2x-Thru Characterization & Reports', () => {
  const identity: TwoPortSParameters = {
    s11: complex(0, 0),
    s12: complex(1, 0),
    s21: complex(1, 0),
    s22: complex(0, 0),
  };

  it('computes scale-invariant normalized ABCD spectral condition number', () => {
    const idAbcd = { a: complex(1, 0), b: complex(0, 0), c: complex(0, 0), d: complex(1, 0) };
    approx(computeNormalizedAbcdConditionNumber(idAbcd, 50)!, 1, 1e-12, 'Identity κ₂');
    approx(computeNormalizedAbcdConditionNumber(idAbcd, 75)!, 1, 1e-12, 'Identity κ₂ at 75 Ω');

    // Matched 20 dB attenuator: S21=0.1 -> κ₂ = 100
    const att20 = Math.pow(10, -20 / 20);
    const tAtt = sToAbcd({ s11: complex(0, 0), s12: complex(att20, 0), s21: complex(att20, 0), s22: complex(0, 0) }, 50);
    assert.ok(tAtt.ok);
    approx(computeNormalizedAbcdConditionNumber(tAtt.value, 50)!, 100, 1e-6, '20 dB pad κ₂');
  });

  it('inverts non-reciprocal ABCD matrices and rejects singular det(T) = 0', () => {
    const tNonRecip = {
      a: complex(1.4, -0.3),
      b: complex(22, 15),
      c: complex(0.01, -0.005),
      d: complex(0.85, 0.4),
    };
    const inv = invertAbcdMatrix(tNonRecip);
    assert.equal(inv.ok, true);
    if (!inv.ok) return;
    const prod = multiplyAbcdMatrices(tNonRecip, inv.inverse);
    approx(prod.a.re, 1, 1e-12);
    approx(prod.a.im, 0, 1e-12);
    approx(prod.b.re, 0, 1e-11);
    approx(prod.c.re, 0, 1e-12);
    approx(prod.d.re, 1, 1e-12);

    const singular = { a: complex(1, 0), b: complex(2, 0), c: complex(2, 0), d: complex(4, 0) };
    const invBad = invertAbcdMatrix(singular);
    assert.equal(invBad.ok, false);
  });

  it('de-embeds asymmetric fixtures accurately and keeps raw measured dataset immutable', () => {
    const presets = createDeembeddingPresets();
    const measured = presets.presets.find((p) => p.id === presets.defaultMeasuredId)!.dataset;
    const left = presets.presets.find((p) => p.id === presets.defaultLeftFixtureId)!.dataset;
    const right = presets.presets.find((p) => p.id === presets.defaultRightFixtureId)!.dataset;
    const dutRef = presets.presets.find((p) => p.id === presets.defaultKnownDutId)!.dataset;
    const origS21Re = measured.points[5].sParams.s21.re;

    const res = deembedTwoPortFixtures({
      method: 'known-fixtures-abcd',
      measuredDataset: measured,
      leftFixture: left,
      rightFixture: right,
      knownDutReference: dutRef,
    });

    assert.equal(res.ok, true);
    assert.equal(res.summary.validCount, measured.points.length);
    assert.equal(res.summary.singularCount, 0);
    assert.ok(res.summary.maxReferenceError !== null && res.summary.maxReferenceError < 1e-10);
    assert.ok(res.summary.maxRecascadeResidual !== null && res.summary.maxRecascadeResidual < 1e-10);
    assert.equal(measured.points[5].sParams.s21.re, origS21Re, 'raw measured data must remain immutable');
    assert.equal(res.deembeddedDataset?.points.length, measured.points.length);
  });

  it('flags non-passive recovered active DUT as diagnostic warning without treating it as failure', () => {
    const activeDut: TwoPortSParameters = {
      s11: complex(0.2, -0.1),
      s12: complex(0.05, 0.02),
      s21: complex(3.0, -0.5),
      s22: complex(0.15, 0.2),
    };
    const fix: TwoPortSParameters = {
      s11: complex(0.1, -0.05),
      s12: complex(0.85, -0.2),
      s21: complex(0.85, -0.2),
      s22: complex(0.1, -0.05),
    };
    const meas = cascade3(fix, activeDut, fix);
    const res = deembedTwoPortFixtures({
      method: 'known-fixtures-abcd',
      measuredDataset: makeDs('m-act', 'Measured Active', meas),
      leftFixture: makeDs('l-act', 'FL', fix),
      rightFixture: makeDs('r-act', 'FR', fix),
    });
    assert.equal(res.ok, true);
    assert.equal(res.summary.nonPassiveCount, 1);
    assert.equal(res.summary.nonReciprocalCount, 1);
    assert.equal(res.points[0].physicalDiagnostics?.isPassive, false);
    assert.equal(res.points[0].physicalDiagnostics?.isReciprocal, false);
    assert.ok(res.points[0].warnings.some((w) => w.includes('passivity')));
  });

  it('handles partial-band singular frequencies without omitting them from result points or reports', () => {
    const goodFix: TwoPortSParameters = {
      s11: complex(0.05, 0),
      s12: complex(0.9, -0.1),
      s21: complex(0.9, -0.1),
      s22: complex(0.05, 0),
    };
    const badFix: TwoPortSParameters = {
      s11: complex(0.5, 0),
      s12: complex(0.5, 0),
      s21: complex(0, 0),
      s22: complex(0.5, 0),
    };
    const dut: TwoPortSParameters = {
      s11: complex(0.1, 0),
      s12: complex(0.7, 0),
      s21: complex(0.7, 0),
      s22: complex(0.1, 0),
    };
    const dsM = buildTwoPortDataset({
      id: 'm-part',
      name: 'Partial Band Measured',
      description: 'test',
      referenceImpedanceOhm: 50,
      sourceKind: 'custom-table',
      equationsNote: 'test',
      rawPoints: [
        { frequencyHz: 1e9, sParams: cascade3(goodFix, dut, identity) },
        { frequencyHz: 2e9, sParams: dut },
      ],
    });
    const dsL = buildTwoPortDataset({
      id: 'l-part',
      name: 'Partial Band Left Fix',
      description: 'test',
      referenceImpedanceOhm: 50,
      sourceKind: 'custom-table',
      equationsNote: 'test',
      rawPoints: [
        { frequencyHz: 1e9, sParams: goodFix },
        { frequencyHz: 2e9, sParams: badFix },
      ],
    });
    const dsR = buildTwoPortDataset({
      id: 'r-part',
      name: 'Identity Right Fix',
      description: 'test',
      referenceImpedanceOhm: 50,
      sourceKind: 'ideal-model',
      equationsNote: 'test',
      rawPoints: [
        { frequencyHz: 1e9, sParams: identity },
        { frequencyHz: 2e9, sParams: identity },
      ],
    });

    const res = deembedTwoPortFixtures({
      method: 'known-fixtures-abcd',
      measuredDataset: dsM,
      leftFixture: dsL,
      rightFixture: dsR,
    });
    assert.equal(res.ok, true);
    assert.equal(res.hasOmittedPointsInDataset, true);
    assert.equal(res.failedFrequenciesHz.length, 1);
    assert.equal(res.failedFrequenciesHz[0], 2e9);
    assert.equal(res.points.length, 2);
    assert.equal(res.points[0].status, 'valid');
    assert.equal(res.points[1].status, 'singular');
    assert.equal(res.deembeddedDataset?.points.length, 1);

    const report = buildDeembeddingReportData(res);
    const csv = formatDeembeddingReportCsv(report);
    const html = formatDeembeddingReportHtml(report);
    assert.ok(csv.includes('2000000000,singular'));
    assert.ok(html.includes('2 GHz'));
    assert.ok(html.includes('singular'));
  });

  it('extracts symmetric reciprocal 2x-Thru sweep accurately and rejects asymmetric/non-reciprocal 2x-Thru', () => {
    const presets = createDeembeddingPresets();
    const thru2x = presets.presets.find((p) => p.id === presets.defaultThru2xId)!.dataset;
    const trueHalf = presets.presets.find((p) => p.id === presets.defaultLeftFixtureId)!.dataset;

    const ext = characterizeSymmetric2xThru(thru2x);
    assert.equal(ext.ok, true);
    assert.equal(ext.isEducationalApproximation, true);
    assert.ok(ext.leftFixtureDataset && ext.rightFixtureDataset);
    assert.equal(ext.summary.validCount, thru2x.points.length);
    assert.ok(ext.summary.maxReconstructionResidual !== null && ext.summary.maxReconstructionResidual < 1e-10);

    for (let i = 0; i < trueHalf.points.length; i += 1) {
      const got = ext.leftFixtureDataset!.points[i].sParams;
      const exp = trueHalf.points[i].sParams;
      approx(complexMag(complexSub(got.s11, exp.s11)), 0, 1e-8, `S11 at idx ${i}`);
      approx(complexMag(complexSub(got.s21, exp.s21)), 0, 1e-8, `S21 at idx ${i}`);
    }

    // Asymmetric 2x-Thru must be refused
    const asym2x = makeDs('asym-2x', 'Asym 2x', {
      s11: complex(0.3, 0),
      s12: complex(0.7, 0),
      s21: complex(0.7, 0),
      s22: complex(0.05, 0),
    });
    const asymRes = characterizeSymmetric2xThru(asym2x);
    assert.equal(asymRes.ok, false);
    assert.equal(asymRes.summary.symmetryViolatedCount, 1);
    assert.equal(asymRes.points[0].status, 'symmetry-violated');

    // Non-reciprocal 2x-Thru must be refused
    const nonRecip2x = makeDs('nr-2x', 'Non-Recip 2x', {
      s11: complex(0.1, 0),
      s12: complex(0.4, 0),
      s21: complex(0.9, 0),
      s22: complex(0.1, 0),
    });
    const nrRes = characterizeSymmetric2xThru(nonRecip2x);
    assert.equal(nrRes.ok, false);
    assert.equal(nrRes.summary.reciprocityViolatedCount, 1);
    assert.equal(nrRes.points[0].status, 'reciprocity-violated');
  });

  it('supports Touchstone .s2p round-trip export with provenance comments and rejects Z0/grid mismatch', () => {
    const dut: TwoPortSParameters = {
      s11: complex(0.18, -0.22),
      s12: complex(0.65, -0.15),
      s21: complex(0.65, -0.15),
      s22: complex(0.12, 0.19),
    };
    const fix: TwoPortSParameters = {
      s11: complex(0.08, -0.04),
      s12: complex(0.88, -0.25),
      s21: complex(0.88, -0.25),
      s22: complex(0.06, 0.03),
    };
    const meas = cascade3(fix, dut, fix);
    const res = deembedTwoPortFixtures({
      method: 'known-fixtures-abcd',
      measuredDataset: makeDs('m-ts-ut', 'MeasuredSample', meas, 2.4e9, 50),
      leftFixture: makeDs('l-ts-ut', 'LeftFix', fix, 2.4e9, 50),
      rightFixture: makeDs('r-ts-ut', 'RightFix', fix, 2.4e9, 50),
    });
    assert.ok(res.deembeddedDataset);
    const exp = exportTouchstoneS2P(res.deembeddedDataset!, {
      frequencyUnit: 'GHz',
      format: 'RI',
      comments: ['De-embedded DUT provenance check'],
    });
    assert.equal(exp.ok, true);
    assert.ok(exp.content.includes('De-embedded DUT provenance check'));
    const imp = parseTouchstoneS2P(exp.content, { filename: 'recovered.s2p' });
    assert.equal(imp.ok, true);
    const got = imp.dataset!.points[0].sParams;
    approx(got.s11.re, dut.s11.re, 1e-6);
    approx(got.s21.im, dut.s21.im, 1e-6);

    // Mismatched Z0 must fail
    const badZ0 = deembedTwoPortFixtures({
      method: 'known-fixtures-abcd',
      measuredDataset: makeDs('m50', 'M50', meas, 2.4e9, 50),
      leftFixture: makeDs('l75', 'L75', fix, 2.4e9, 75),
      rightFixture: makeDs('r50', 'R50', fix, 2.4e9, 50),
    });
    assert.equal(badZ0.ok, false);
    assert.ok(badZ0.fatalError?.includes('impedance'));

    // Mismatched grid length must fail
    const ds2pt = buildTwoPortDataset({
      id: 'l-2pt',
      name: 'TwoPoint',
      description: 'Two point',
      referenceImpedanceOhm: 50,
      sourceKind: 'ideal-model',
      equationsNote: 'test',
      rawPoints: [
        { frequencyHz: 1e9, sParams: fix },
        { frequencyHz: 2e9, sParams: fix },
      ],
    });
    const badGrid = deembedTwoPortFixtures({
      method: 'known-fixtures-abcd',
      measuredDataset: makeDs('m1', 'M1', meas, 1e9, 50),
      leftFixture: ds2pt,
      rightFixture: makeDs('r1', 'R1', fix, 1e9, 50),
    });
    assert.equal(badGrid.ok, false);
    assert.ok(badGrid.fatalError?.includes('Frequency grid mismatch'));
  });

  it('generates complete CSV and printable HTML reports with provenance, diagnostics, and limitations', () => {
    const presets = createDeembeddingPresets();
    const measured = presets.presets.find((p) => p.id === presets.defaultMeasuredId)!.dataset;
    const left = presets.presets.find((p) => p.id === presets.defaultLeftFixtureId)!.dataset;
    const right = presets.presets.find((p) => p.id === presets.defaultRightFixtureId)!.dataset;
    const thru2x = characterizeSymmetric2xThru(
      presets.presets.find((p) => p.id === presets.defaultThru2xId)!.dataset
    );
    const res = deembedTwoPortFixtures({
      method: 'symmetric-2x-thru-educational',
      measuredDataset: measured,
      leftFixture: left,
      rightFixture: right,
      thru2xSourceDataset: presets.presets.find((p) => p.id === presets.defaultThru2xId)!.dataset,
    });
    const rep = buildDeembeddingReportData(res, thru2x);
    const csv = formatDeembeddingReportCsv(rep);
    const html = formatDeembeddingReportHtml(rep);

    assert.ok(csv.includes('EducationalApproximation,YES'));
    assert.ok(csv.includes('MaxFixtureConditionNumber'));
    assert.ok(csv.includes('Assumption'));
    assert.ok(csv.includes('Limitation'));

    assert.ok(html.includes('RF Fixture De-Embedding Report'));
    assert.ok(html.includes('2x-Thru Characterization (Educational Approximation)'));
    assert.ok(html.includes('Reference-Plane Definition'));
    assert.ok(html.includes('Scientific Limitations'));
  });
});
