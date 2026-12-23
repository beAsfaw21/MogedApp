import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SOLT_RECORD_SCHEMA_V1 } from '../../types/virtualLabCalibration.ts';
import { complex, complexMag } from './complexImpedance.ts';
import { buildTwoPortDataset } from './sParameters.ts';
import { exportTouchstoneS2P, parseTouchstoneS2P } from './touchstone.ts';
import {
  applySoltForwardErrorModel,
  createSyntheticSoltDemoBundle,
  solveSoltCalibration,
} from './soltCalibration.ts';
import {
  applySoltCorrection,
  propagateSoltUncertainty,
} from './soltCorrection.ts';
import {
  buildSoltRecordV1,
  buildSoltReportData,
  exportSoltRecordV1Json,
  formatSoltReportCsv,
  formatSoltReportHtml,
  importSoltRecordV1Json,
} from './soltReports.ts';

describe('soltCalibration — non-ideal 12-term round-trip & diagnostics', () => {
  it('recovers ground-truth DUT accurately across all 19 frequencies with non-ideal standards', () => {
    const demo = createSyntheticSoltDemoBundle('non-ideal');
    const sol = solveSoltCalibration({ kit: demo.kit, measurements: demo.measurements });
    assert.equal(sol.ok, true);
    assert.equal(sol.completeness, 'full-12-term-measured-isolation');
    assert.equal(sol.validCount, 19);
    assert.equal(sol.singularCount, 0);

    const corr = applySoltCorrection({ calibration: sol, rawDutDataset: demo.measuredDutDataset });
    assert.equal(corr.ok, true);
    assert.equal(corr.correctedCount, 19);
    assert.equal(corr.failedCount, 0);

    for (let i = 0; i < demo.trueDutDataset.points.length; i += 1) {
      const truth = demo.trueDutDataset.points[i].sParams;
      const got = corr.points[i].correctedS!;
      assert.ok(Math.abs(got.s11.re - truth.s11.re) < 1e-10);
      assert.ok(Math.abs(got.s11.im - truth.s11.im) < 1e-10);
      assert.ok(Math.abs(got.s21.re - truth.s21.re) < 1e-10);
      assert.ok(Math.abs(got.s21.im - truth.s21.im) < 1e-10);
      assert.ok(Math.abs(got.s12.re - truth.s12.re) < 1e-10);
      assert.ok(Math.abs(got.s22.re - truth.s22.re) < 1e-10);
    }
  });

  it('rejects Z0 mismatch and unaligned DUT frequencies without silent interpolation', () => {
    const demo = createSyntheticSoltDemoBundle('ideal');
    const sol = solveSoltCalibration({ kit: demo.kit, measurements: demo.measurements });
    assert.equal(sol.ok, true);

    const wrongZ0Dut = buildTwoPortDataset({
      id: 'bad-z0',
      name: 'bad-z0',
      description: '75 ohm DUT',
      referenceImpedanceOhm: 75,
      sourceKind: 'custom-table',
      equationsNote: 'test',
      rawPoints: demo.measuredDutDataset.points.map((p) => ({ frequencyHz: p.frequencyHz, sParams: p.sParams })),
    });
    const rZ0 = applySoltCorrection({ calibration: sol, rawDutDataset: wrongZ0Dut });
    assert.equal(rZ0.ok, false);
    assert.match(rZ0.fatalError ?? '', /mismatch/i);

    const unalignedDut = buildTwoPortDataset({
      id: 'unaligned',
      name: 'unaligned',
      description: 'shifted freq',
      referenceImpedanceOhm: 50,
      sourceKind: 'custom-table',
      equationsNote: 'test',
      rawPoints: [{ frequencyHz: 1.123e9, sParams: demo.measuredDutDataset.points[0].sParams }],
    });
    const rUnaligned = applySoltCorrection({ calibration: sol, rawDutDataset: unalignedDut });
    assert.equal(rUnaligned.ok, false);
    assert.equal(rUnaligned.points[0]?.status, 'missing-calibration');
  });

  it('propagates end-to-end SOLT uncertainty by running the actual solver per sample', () => {
    const demo = createSyntheticSoltDemoBundle('ideal');
    const unc = propagateSoltUncertainty({
      kit: demo.kit,
      measurements: demo.measurements,
      rawDutDataset: demo.measuredDutDataset,
      standardMeasReImStd: 0.002,
      dutMeasReImStd: 0.003,
      sampleCount: 40,
      seed: 123,
      frequencyIndices: [0, 5],
    });
    assert.equal(unc.ok, true);
    assert.equal(unc.points.length, 2);
    assert.ok((unc.points[0].dutS21MagStdDev ?? 0) > 0);
    assert.equal(unc.points[0].validCount, 40);
  });

  it('round-trips corrected DUT via Touchstone .s2p and validates JSON v1 records & reports', () => {
    const demo = createSyntheticSoltDemoBundle('non-ideal');
    const sol = solveSoltCalibration({ kit: demo.kit, measurements: demo.measurements });
    const corr = applySoltCorrection({ calibration: sol, rawDutDataset: demo.measuredDutDataset });
    assert.ok(corr.correctedDataset);

    const expS2p = exportTouchstoneS2P(corr.correctedDataset, { format: 'RI', frequencyUnit: 'GHz' });
    assert.equal(expS2p.ok, true);
    const parsed = parseTouchstoneS2P(expS2p.content, { filename: 'corr.s2p' });
    assert.equal(parsed.ok, true);
    assert.equal(parsed.dataset?.points.length, 19);
    assert.ok(
      Math.abs(
        complexMag(parsed.dataset!.points[0].sParams.s21) -
          complexMag(corr.correctedDataset.points[0].sParams.s21)
      ) < 1e-6
    );

    const record = buildSoltRecordV1({ kit: demo.kit, solution: sol, notes: ['Test record'] });
    const json = exportSoltRecordV1Json(record);
    const imp = importSoltRecordV1Json(json);
    assert.equal(imp.ok, true);
    if (imp.ok) {
      assert.equal(imp.record.schema, SOLT_RECORD_SCHEMA_V1);
      assert.equal(imp.warnings.length, 0);
    }

    const badSchema = JSON.parse(json);
    badSchema.schema = 'bad/v99';
    assert.equal(importSoltRecordV1Json(JSON.stringify(badSchema)).ok, false);

    const report = buildSoltReportData({
      title: 'SOLT Report Test',
      kit: demo.kit,
      solution: sol,
      correction: corr,
      record,
    });
    const csv = formatSoltReportCsv(report);
    assert.ok(csv.includes('12-term-classic-solt-v1'));
    assert.ok(csv.includes('full-12-term-measured-isolation'));
    assert.ok(csv.includes('Limitation'));

    const html = formatSoltReportHtml(report);
    assert.ok(html.includes('SOLT Report Test'));
    assert.ok(html.includes('Raw vs. Coupled 12-Term Corrected DUT'));
    assert.ok(html.includes('calibration traceability'));
  });

  it('handles singular tracking/determinant in forward error model safely', () => {
    const idErr = {
      edf: complex(0, 0), esf: complex(0, 0), erf: complex(1, 0), elf: complex(0, 0), etf: complex(1, 0), exf: complex(0, 0),
      edr: complex(0, 0), esr: complex(0, 0), err: complex(1, 0), elr: complex(0, 0), etr: complex(1, 0), exr: complex(0, 0),
    };
    const res = applySoltForwardErrorModel(
      { s11: complex(0.1, 0), s12: complex(0.5, 0), s21: complex(0.5, 0), s22: complex(0.1, 0) },
      idErr
    );
    assert.equal(res.ok, true);
  });
});
