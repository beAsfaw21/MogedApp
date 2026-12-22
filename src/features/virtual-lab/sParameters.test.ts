import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SPEED_OF_LIGHT_M_PER_S } from '../../types/virtualLabTransmissionLine.ts';
import type { TwoPortSParameters } from '../../types/virtualLabSParameters.ts';
import {
  complex,
  complexMag,
  computeComplexMatching,
} from './complexImpedance.ts';
import {
  TWO_PORT_PRESETS,
  abcdToS,
  buildTwoPortDataset,
  buildTwoPortDatasetFromStage,
  buildTwoPortReportData,
  cascadeTwoPortDatasets,
  computeTwoPortMetrics,
  evaluatePointDiagnostics,
  multiplyAbcdMatrices,
  parseCustomSParameterCsv,
  sToAbcd,
} from './sParameters.ts';
import {
  buildTwoPortStandaloneReport,
  formatEngineeringReportCsv,
  formatEngineeringReportHtml,
} from './measurementEngine.ts';

function assertClose(actual: number, expected: number, tol = 1e-6) {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `Expected ${actual} to be within ${tol} of ${expected} (diff=${Math.abs(actual - expected)})`
  );
}

function assertComplexClose(
  actual: { re: number; im: number },
  expected: { re: number; im: number },
  tol = 1e-6
) {
  assertClose(actual.re, expected.re, tol);
  assertClose(actual.im, expected.im, tol);
}

describe('Two-Port S-Parameter Analysis & RF Network Cascading', () => {
  // 1. Matched through network
  it('evaluates matched through network accurately', () => {
    const res = buildTwoPortDatasetFromStage(
      {
        id: 'thru',
        name: 'Through',
        modelKind: 'matched-through',
        referenceImpedanceOhm: 50,
      },
      { startHz: 10e6, stopHz: 100e6, points: 5, spacing: 'linear' }
    );
    assert.equal(res.ok, true);
    if (!res.ok) return;
    const pt = res.dataset.points[0];
    assertComplexClose(pt.sParams.s11, complex(0, 0));
    assertComplexClose(pt.sParams.s22, complex(0, 0));
    assertComplexClose(pt.sParams.s21, complex(1, 0));
    assertComplexClose(pt.sParams.s12, complex(1, 0));
    assert.equal(pt.metrics.returnLossInDb, Number.POSITIVE_INFINITY);
    assertClose(pt.metrics.insertionLossDb!, 0, 1e-9);
    assert.equal(pt.diagnostics.isReciprocal, true);
    assert.equal(pt.diagnostics.isPassive, true);
    assert.equal(pt.diagnostics.isLossless, true);
    assert.equal(pt.diagnostics.stabilityStatus, 'not-evaluated');
  });

  // 2. Known reflection coefficients (series 50 Ω resistor in 50 Ω system)
  it('computes exact reflection coefficients for a series resistor', () => {
    const res = buildTwoPortDatasetFromStage(
      {
        id: 'r50',
        name: 'Series 50 Ω',
        modelKind: 'series-resistor',
        referenceImpedanceOhm: 50,
        resistanceOhm: 50,
      },
      { startHz: 10e6, stopHz: 50e6, points: 3, spacing: 'linear' }
    );
    assert.equal(res.ok, true);
    if (!res.ok) return;
    const pt = res.dataset.points[0];
    assertComplexClose(pt.sParams.s11, complex(1 / 3, 0));
    assertComplexClose(pt.sParams.s22, complex(1 / 3, 0));
    assertComplexClose(pt.sParams.s21, complex(2 / 3, 0));
    assertComplexClose(pt.sParams.s12, complex(2 / 3, 0));
    assertClose(pt.metrics.returnLossInDb!, -20 * Math.log10(1 / 3), 1e-6);
    assertClose(pt.metrics.insertionLossDb!, -20 * Math.log10(2 / 3), 1e-6);
  });

  // 3. Known attenuation network
  it('computes ideal 6 dB matched attenuator accurately', () => {
    const res = buildTwoPortDatasetFromStage(
      {
        id: 'att6',
        name: '6 dB Attenuator',
        modelKind: 'ideal-attenuator',
        referenceImpedanceOhm: 50,
        attenuationDb: 6,
      },
      { startHz: 1e6, stopHz: 100e6, points: 5, spacing: 'linear' }
    );
    assert.equal(res.ok, true);
    if (!res.ok) return;
    const k = Math.pow(10, -6 / 20);
    const pt = res.dataset.points[2];
    assertComplexClose(pt.sParams.s21, complex(k, 0));
    assertComplexClose(pt.sParams.s12, complex(k, 0));
    assertClose(pt.metrics.insertionLossDb!, 6, 1e-6);
    assertClose(pt.metrics.forwardGainDb!, -6, 1e-6);
    assert.equal(pt.diagnostics.isPassive, true);
    assert.equal(pt.diagnostics.isReciprocal, true);
    assert.equal(pt.diagnostics.isLossless, false);
  });

  // 4. Forward and reverse transmission (asymmetric / non-reciprocal)
  it('distinguishes forward (S21) and reverse (S12) transmission and zero magnitude', () => {
    const m = computeTwoPortMetrics({
      s11: complex(0.1, 0),
      s12: complex(0, 0),
      s21: complex(0.5, 0.5),
      s22: complex(0.2, -0.1),
    });
    assertClose(m.s21.magnitude, Math.SQRT1_2, 1e-6);
    assertClose(m.s21.phaseDeg, 45, 1e-6);
    assertClose(m.s21.phaseRad, Math.PI / 4, 1e-6);
    assertClose(m.forwardGainDb!, 20 * Math.log10(Math.SQRT1_2), 1e-6);
    assert.equal(m.s12.magnitude, 0);
    assert.equal(m.s12.magnitudeDb, null);
    assert.equal(m.reverseGainDb, null);
  });

  // 5. S-to-ABCD conversion
  it('converts textbook S-parameters to ABCD accurately', () => {
    const sThru: TwoPortSParameters = {
      s11: complex(0, 0),
      s12: complex(1, 0),
      s21: complex(1, 0),
      s22: complex(0, 0),
    };
    const tThru = sToAbcd(sThru, 50);
    assert.equal(tThru.ok, true);
    if (!tThru.ok) return;
    assertComplexClose(tThru.value.a, complex(1, 0));
    assertComplexClose(tThru.value.b, complex(0, 0));
    assertComplexClose(tThru.value.c, complex(0, 0));
    assertComplexClose(tThru.value.d, complex(1, 0));

    const tSeries = sToAbcd(
      {
        s11: complex(1 / 3, 0),
        s12: complex(2 / 3, 0),
        s21: complex(2 / 3, 0),
        s22: complex(1 / 3, 0),
      },
      50
    );
    assert.equal(tSeries.ok, true);
    if (!tSeries.ok) return;
    assertComplexClose(tSeries.value.a, complex(1, 0));
    assertComplexClose(tSeries.value.b, complex(50, 0));
    assertComplexClose(tSeries.value.c, complex(0, 0));
    assertComplexClose(tSeries.value.d, complex(1, 0));
  });

  // 6. ABCD-to-S conversion
  it('converts lossless transmission-line ABCD parameters to exact S-parameters', () => {
    const theta = Math.PI / 2;
    const sRes = abcdToS(
      {
        a: complex(Math.cos(theta), 0),
        b: complex(0, 50 * Math.sin(theta)),
        c: complex(0, Math.sin(theta) / 50),
        d: complex(Math.cos(theta), 0),
      },
      50
    );
    assert.equal(sRes.ok, true);
    if (!sRes.ok) return;
    assertComplexClose(sRes.value.s11, complex(0, 0));
    assertComplexClose(sRes.value.s22, complex(0, 0));
    assertComplexClose(sRes.value.s21, complex(0, -1));
    assertComplexClose(sRes.value.s12, complex(0, -1));
  });

  // 7. Round-trip S -> ABCD -> S accuracy (including non-reciprocal complex network)
  it('preserves full complex precision across S -> ABCD -> S round-trip', () => {
    const original: TwoPortSParameters = {
      s11: complex(0.24, -0.31),
      s12: complex(0.08, 0.15),
      s21: complex(0.62, -0.42),
      s22: complex(-0.18, 0.27),
    };
    const abcd = sToAbcd(original, 75);
    assert.equal(abcd.ok, true);
    if (!abcd.ok) return;
    const roundTrip = abcdToS(abcd.value, 75);
    assert.equal(roundTrip.ok, true);
    if (!roundTrip.ok) return;
    assertComplexClose(roundTrip.value.s11, original.s11, 1e-9);
    assertComplexClose(roundTrip.value.s12, original.s12, 1e-9);
    assertComplexClose(roundTrip.value.s21, original.s21, 1e-9);
    assertComplexClose(roundTrip.value.s22, original.s22, 1e-9);
  });

  // 8. Two-network cascading
  it('cascades two attenuators and matches exact sum (since matched)', () => {
    const sweep = { startHz: 10e6, stopHz: 100e6, points: 5, spacing: 'linear' as const };
    const a1 = buildTwoPortDatasetFromStage(
      { id: 'a1', name: '3 dB', modelKind: 'ideal-attenuator', referenceImpedanceOhm: 50, attenuationDb: 3 },
      sweep
    );
    const a2 = buildTwoPortDatasetFromStage(
      { id: 'a2', name: '6 dB', modelKind: 'ideal-attenuator', referenceImpedanceOhm: 50, attenuationDb: 6 },
      sweep
    );
    assert.equal(a1.ok && a2.ok, true);
    if (!a1.ok || !a2.ok) return;

    const cascade = cascadeTwoPortDatasets([a1.dataset, a2.dataset]);
    assert.equal(cascade.ok, true);
    assert.ok(cascade.combined !== null);
    const pt = cascade.combined!.points[0];
    assertClose(pt.metrics.insertionLossDb!, 9, 1e-6);
    assertClose(cascade.mismatchInteractionDb[0]!, 0, 1e-6);
  });

  // 9. Multiple-network cascading (3 mismatched stages vs naive dB sum)
  it('cascades three networks via ABCD and reveals mismatch interaction vs naive dB sum', () => {
    const sweep = { startHz: 10e6, stopHz: 200e6, points: 11, spacing: 'linear' as const };
    const s1 = buildTwoPortDatasetFromStage(
      { id: 'r1', name: 'Series 50 Ω', modelKind: 'series-resistor', referenceImpedanceOhm: 50, resistanceOhm: 50 },
      sweep
    );
    const s2 = buildTwoPortDatasetFromStage(
      {
        id: 'tl',
        name: '75 Ω Line',
        modelKind: 'transmission-line',
        referenceImpedanceOhm: 50,
        lineImpedanceOhm: 75,
        lineLengthM: 0.5,
        velocityFactor: 0.66,
      },
      sweep
    );
    const s3 = buildTwoPortDatasetFromStage(
      { id: 'r2', name: 'Series 50 Ω B', modelKind: 'series-resistor', referenceImpedanceOhm: 50, resistanceOhm: 50 },
      sweep
    );
    assert.equal(s1.ok && s2.ok && s3.ok, true);
    if (!s1.ok || !s2.ok || !s3.ok) return;

    const cascade = cascadeTwoPortDatasets([s1.dataset, s2.dataset, s3.dataset]);
    assert.equal(cascade.ok, true);
    const i = 4;
    const tManual = multiplyAbcdMatrices(
      multiplyAbcdMatrices(s1.dataset.points[i].abcd!, s2.dataset.points[i].abcd!),
      s3.dataset.points[i].abcd!
    );
    const sManual = abcdToS(tManual, 50);
    assert.equal(sManual.ok, true);
    if (!sManual.ok) return;
    assertComplexClose(cascade.combined!.points[i].sParams.s21, sManual.value.s21, 1e-9);
    const maxInteraction = Math.max(
      ...cascade.mismatchInteractionDb.filter((v): v is number => v !== null).map((v) => Math.abs(v))
    );
    assert.ok(maxInteraction > 0.1);
  });

  // 10. Network-order dependence for asymmetric networks
  it('produces different S11/S22 when asymmetric cascade order is reversed', () => {
    const sweep = { startHz: 10e6, stopHz: 50e6, points: 3, spacing: 'linear' as const };
    const rStage = buildTwoPortDatasetFromStage(
      { id: 'r', name: 'Series 50 Ω', modelKind: 'series-resistor', referenceImpedanceOhm: 50, resistanceOhm: 50 },
      sweep
    );
    const cStage = buildTwoPortDatasetFromStage(
      { id: 'c', name: 'Shunt 50 pF', modelKind: 'shunt-capacitor', referenceImpedanceOhm: 50, capacitanceF: 50e-12 },
      sweep
    );
    assert.equal(rStage.ok && cStage.ok, true);
    if (!rStage.ok || !cStage.ok) return;

    const rc = cascadeTwoPortDatasets([rStage.dataset, cStage.dataset]);
    const cr = cascadeTwoPortDatasets([cStage.dataset, rStage.dataset]);
    assert.equal(rc.ok && cr.ok, true);
    const idx = 2;
    const s11Diff = complexMag({
      re: rc.combined!.points[idx].sParams.s11.re - cr.combined!.points[idx].sParams.s11.re,
      im: rc.combined!.points[idx].sParams.s11.im - cr.combined!.points[idx].sParams.s11.im,
    });
    assert.ok(s11Diff > 0.05);
  });

  // 11. Compatible and incompatible frequency grids & Z0
  it('rejects incompatible frequency grids and mismatched Z0 rather than interpolating silently', () => {
    const a = buildTwoPortDatasetFromStage(
      { id: 'a', name: 'A', modelKind: 'matched-through', referenceImpedanceOhm: 50 },
      { startHz: 10e6, stopHz: 100e6, points: 5, spacing: 'linear' }
    );
    const bDiffGrid = buildTwoPortDatasetFromStage(
      { id: 'b', name: 'B', modelKind: 'matched-through', referenceImpedanceOhm: 50 },
      { startHz: 10e6, stopHz: 120e6, points: 5, spacing: 'linear' }
    );
    const cDiffZ0 = buildTwoPortDatasetFromStage(
      { id: 'c', name: 'C', modelKind: 'matched-through', referenceImpedanceOhm: 75 },
      { startHz: 10e6, stopHz: 100e6, points: 5, spacing: 'linear' }
    );
    assert.equal(a.ok && bDiffGrid.ok && cDiffZ0.ok, true);
    if (!a.ok || !bDiffGrid.ok || !cDiffZ0.ok) return;

    const gridFail = cascadeTwoPortDatasets([a.dataset, bDiffGrid.dataset]);
    assert.equal(gridFail.ok, false);
    assert.ok(gridFail.error?.includes('Frequency grid mismatch'));

    const z0Fail = cascadeTwoPortDatasets([a.dataset, cDiffZ0.dataset]);
    assert.equal(z0Fail.ok, false);
    assert.ok(z0Fail.error?.includes('Reference impedance mismatch'));
  });

  // 12. Singular conversion cases
  it('flags singular S-to-ABCD (S21=0) and ABCD-to-S (Δ=0) conversions explicitly', () => {
    const sSing = sToAbcd(
      {
        s11: complex(1, 0),
        s12: complex(0, 0),
        s21: complex(0, 0),
        s22: complex(1, 0),
      },
      50
    );
    assert.equal(sSing.ok, false);
    assert.equal(sSing.singular, true);

    const abcdSing = abcdToS(
      {
        a: complex(0, 0),
        b: complex(0, 0),
        c: complex(0, 0),
        d: complex(0, 0),
      },
      50
    );
    assert.equal(abcdSing.ok, false);
    assert.equal(abcdSing.singular, true);
  });

  // 13. Reciprocity checks
  it('distinguishes reciprocal from non-reciprocal two-port networks', () => {
    const rec = evaluatePointDiagnostics({
      s11: complex(0.2, 0),
      s12: complex(0.5, -0.2),
      s21: complex(0.5, -0.2),
      s22: complex(0.2, 0),
    });
    assert.equal(rec.isReciprocal, true);

    const nonRec = evaluatePointDiagnostics({
      s11: complex(0, 0),
      s12: complex(0.01, 0),
      s21: complex(0.95, 0),
      s22: complex(0, 0),
    });
    assert.equal(nonRec.isReciprocal, false);
  });

  // 14. Passivity & losslessness checks (without claiming stability)
  it('applies exact Hermitian matrix passivity check and never claims stability', () => {
    const passiveLossy = evaluatePointDiagnostics({
      s11: complex(0, 0),
      s12: complex(0.5, 0),
      s21: complex(0.5, 0),
      s22: complex(0, 0),
    });
    assert.equal(passiveLossy.isPassive, true);
    assert.equal(passiveLossy.isLossless, false);
    assert.equal(passiveLossy.stabilityStatus, 'not-evaluated');

    const active = evaluatePointDiagnostics({
      s11: complex(0.1, 0),
      s12: complex(0.05, 0),
      s21: complex(2.0, 0),
      s22: complex(0.1, 0),
    });
    assert.equal(active.isPassive, false);
    assert.ok(active.minPassivityEigenvalue < 0);
    assert.equal(active.stabilityStatus, 'not-evaluated');
  });

  // 15. Frequency-response preset checks
  it('evaluates all built-in educational presets cleanly', () => {
    for (const preset of TWO_PORT_PRESETS) {
      const built = preset.stages.map((st) => buildTwoPortDatasetFromStage(st, preset.sweep));
      for (const b of built) {
        assert.equal(b.ok, true);
      }
      if (preset.defaultMode === 'cascade') {
        const c = cascadeTwoPortDatasets(
          built.flatMap((b) => (b.ok ? [b.dataset] : []))
        );
        assert.equal(c.ok, true);
        assert.ok(c.combined !== null);
      }
    }
  });

  // 16. Group-delay calculation & invalid-data handling
  it('computes exact constant group delay τ = l / v_p for a matched lossless line', () => {
    const lengthM = 0.5;
    const vf = 0.66;
    const expectedDelaySec = lengthM / (vf * SPEED_OF_LIGHT_M_PER_S);
    const res = buildTwoPortDatasetFromStage(
      {
        id: 'tl-gd',
        name: 'Matched 50 Ω Line',
        modelKind: 'transmission-line',
        referenceImpedanceOhm: 50,
        lineImpedanceOhm: 50,
        lineLengthM: lengthM,
        velocityFactor: vf,
      },
      { startHz: 10e6, stopHz: 200e6, points: 51, spacing: 'linear' }
    );
    assert.equal(res.ok, true);
    if (!res.ok) return;
    const midPt = res.dataset.points[25];
    assertClose(midPt.groupDelay21Sec!, expectedDelaySec, 1e-12);
    assert.equal(res.dataset.diagnostics.groupDelayValidCount, 51);

    const dupDs = buildTwoPortDataset({
      id: 'dup',
      name: 'Dup',
      description: 'dup',
      referenceImpedanceOhm: 50,
      sourceKind: 'custom-table',
      equationsNote: '',
      rawPoints: [
        {
          frequencyHz: 10e6,
          sParams: { s11: complex(0, 0), s12: complex(1, 0), s21: complex(1, 0), s22: complex(0, 0) },
        },
        {
          frequencyHz: 10e6,
          sParams: { s11: complex(0, 0), s12: complex(1, 0), s21: complex(1, 0), s22: complex(0, 0) },
        },
      ],
    });
    assert.equal(dupDs.diagnostics.isValid, false);
    assert.equal(dupDs.diagnostics.hasDuplicateFrequencies, true);
    assert.equal(dupDs.points[0].groupDelay21Sec, null);
  });

  // 17. CSV & HTML report generation (standalone)
  it('generates valid CSV and HTML standalone two-port reports', () => {
    const preset = TWO_PORT_PRESETS[5];
    const d1 = buildTwoPortDatasetFromStage(preset.stages[0], preset.sweep);
    const d2 = buildTwoPortDatasetFromStage(preset.stages[1], preset.sweep);
    assert.equal(d1.ok && d2.ok, true);
    if (!d1.ok || !d2.ok) return;
    const cascade = cascadeTwoPortDatasets([d1.dataset, d2.dataset]);
    assert.equal(cascade.ok && cascade.combined !== null, true);

    const tpReport = buildTwoPortReportData({
      label: preset.label,
      mode: 'cascade',
      referenceImpedanceOhm: 50,
      sweepConfig: preset.sweep,
      selectedIndex: 10,
      activeDataset: cascade.combined!,
      cascadeStages: [d1.dataset, d2.dataset],
    });
    const full = buildTwoPortStandaloneReport(tpReport);
    const csv = formatEngineeringReportCsv(full);
    const html = formatEngineeringReportHtml(full);

    assert.ok(csv.includes('Two-Port S-Parameters'));
    assert.ok(csv.includes('Two-Port Cascade'));
    assert.ok(csv.includes('Stability'));
    assert.ok(csv.includes('ABCD'));
    assert.ok(html.includes('Two-Port S-Parameter &amp; Cascaded Network Analysis'));
    assert.ok(html.includes('Cascade Order (2 stages)'));
    assert.ok(html.includes('Stability: Not evaluated'));
  });

  // 18. Custom CSV parser + preservation of existing complex impedance matching
  it('parses custom CSV S-parameter tables and preserves existing complexImpedance API', () => {
    const parsed = parseCustomSParameterCsv(`# comment
10000000, 0.2, 0.0, 0.7, -0.1, 0.7, -0.1, 0.2, 0.0
50000000, 0.25, -0.1, 0.65, -0.2, 0.65, -0.2, 0.25, -0.1`);
    assert.equal(parsed.ok, true);
    if (parsed.ok) {
      assert.equal(parsed.points.length, 2);
      assert.equal(parsed.points[1].frequencyHz, 50e6);
    }

    const match = computeComplexMatching(complex(75, 0), complex(50, 0));
    assert.equal(match.ok, true);
    assertClose(match.value!.reflectionMagnitude, 0.2, 1e-6);
    assertClose(match.value!.vswr!, 1.5, 1e-6);
  });
});
