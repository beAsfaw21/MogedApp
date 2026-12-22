import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildTwoPortDataset,
  buildTwoPortReportData,
  cascadeTwoPortDatasets,
} from './sParameters.ts';
import {
  exportTouchstoneS2P,
  isTouchstoneS2PFilename,
  parseTouchstoneS2P,
} from './touchstone.ts';
import { complex } from './complexImpedance.ts';
import {
  formatEngineeringReportCsv,
  formatEngineeringReportHtml,
} from './measurementEngine.ts';
import type { EngineeringReportData } from '../../types/virtualLabMeasurements.ts';

function approxEqual(actual: number, expected: number, tol = 1e-6, label = '') {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${label ? `${label}: ` : ''}expected ${expected}, got ${actual} (diff=${Math.abs(actual - expected)})`
  );
}

describe('Touchstone v1 .s2p Parser, Validator, Exporter & Integration', () => {
  it('1. parses valid RI (Real-Imaginary) .s2p file with exact values', () => {
    const content = [
      '! Sample RI two-port',
      '# MHz S RI R 50',
      '10 0.1 -0.2 0.7 0.1 0.65 -0.05 0.15 0.05',
    ].join('\n');

    const res = parseTouchstoneS2P(content, { filename: 'amp_ri.s2p' });
    assert.equal(res.ok, true);
    assert.equal(res.points.length, 1);
    assert.equal(res.option?.format, 'RI');
    assert.equal(res.option?.referenceImpedanceOhm, 50);
    approxEqual(res.points[0].frequencyHz, 10e6, 1e-6, 'frequencyHz');
    approxEqual(res.points[0].sParams.s11.re, 0.1, 1e-9, 's11.re');
    approxEqual(res.points[0].sParams.s11.im, -0.2, 1e-9, 's11.im');
    approxEqual(res.points[0].sParams.s21.re, 0.7, 1e-9, 's21.re');
    approxEqual(res.points[0].sParams.s12.re, 0.65, 1e-9, 's12.re');
    approxEqual(res.points[0].sParams.s22.im, 0.05, 1e-9, 's22.im');
  });

  it('2. parses valid MA (Magnitude-Angle deg) .s2p file and converts to complex', () => {
    const content = [
      '# GHz S MA R 50',
      '2.4 0.5 90 0.8 -90 0.8 -90 0.25 180',
    ].join('\n');

    const res = parseTouchstoneS2P(content, { filename: 'filter_ma.s2p' });
    assert.equal(res.ok, true);
    approxEqual(res.points[0].frequencyHz, 2.4e9, 1e-3, 'freq');
    approxEqual(res.points[0].sParams.s11.re, 0, 1e-9, 's11.re');
    approxEqual(res.points[0].sParams.s11.im, 0.5, 1e-9, 's11.im');
    approxEqual(res.points[0].sParams.s21.re, 0, 1e-9, 's21.re');
    approxEqual(res.points[0].sParams.s21.im, -0.8, 1e-9, 's21.im');
    approxEqual(res.points[0].sParams.s22.re, -0.25, 1e-9, 's22.re');
    approxEqual(res.points[0].sParams.s22.im, 0, 1e-9, 's22.im');
  });

  it('3. parses valid DB (dB-Angle deg) .s2p file and converts magnitude correctly', () => {
    const content = [
      '# kHz S DB R 75',
      '500 -6.020599913 0 -20 90 -20 90 0 -180',
    ].join('\n');

    const res = parseTouchstoneS2P(content, { filename: 'pad_db.s2p' });
    assert.equal(res.ok, true);
    assert.equal(res.option?.referenceImpedanceOhm, 75);
    approxEqual(res.points[0].frequencyHz, 500e3, 1e-6, 'freq');
    approxEqual(res.points[0].sParams.s11.re, 0.5, 1e-6, 's11.re');
    approxEqual(res.points[0].sParams.s11.im, 0, 1e-6, 's11.im');
    approxEqual(res.points[0].sParams.s21.re, 0, 1e-6, 's21.re');
    approxEqual(res.points[0].sParams.s21.im, 0.1, 1e-6, 's21.im');
    approxEqual(res.points[0].sParams.s22.re, -1, 1e-6, 's22.re');
  });

  it('4. scales Hz, kHz, MHz, and GHz frequency units accurately (case-insensitive)', () => {
    const cases: Array<{ unit: string; raw: number; expectedHz: number }> = [
      { unit: 'Hz', raw: 1000, expectedHz: 1e3 },
      { unit: 'kHz', raw: 250, expectedHz: 2.5e5 },
      { unit: 'mhz', raw: 145.5, expectedHz: 1.455e8 },
      { unit: 'GHZ', raw: 5.8, expectedHz: 5.8e9 },
    ];
    for (const c of cases) {
      const text = `# ${c.unit} S RI R 50\n${c.raw} 0 0 1 0 1 0 0 0\n`;
      const res = parseTouchstoneS2P(text, { filename: `unit_${c.unit}.s2p` });
      assert.equal(res.ok, true, `Failed for ${c.unit}`);
      approxEqual(res.points[0].frequencyHz, c.expectedHz, 1e-3, `freq ${c.unit}`);
    }
  });

  it('5. strictly interprets two-port ordering as frequency S11 S21 S12 S22 (not S12 before S21)', () => {
    const text = [
      '# MHz S RI R 50',
      '100 0.11 0.12 0.21 0.22 0.31 0.32 0.41 0.42',
    ].join('\n');

    const res = parseTouchstoneS2P(text, { filename: 'nonreciprocal.s2p' });
    assert.equal(res.ok, true);
    const s = res.points[0].sParams;
    assert.deepEqual(s.s11, { re: 0.11, im: 0.12 });
    assert.deepEqual(s.s21, { re: 0.21, im: 0.22 });
    assert.deepEqual(s.s12, { re: 0.31, im: 0.32 });
    assert.deepEqual(s.s22, { re: 0.41, im: 0.42 });
    assert.equal(res.dataset?.diagnostics.allReciprocal, false);
  });

  it('6. handles full-line comments, inline comments, and blank lines', () => {
    const text = [
      '',
      '! Header comment 1',
      '   ! Indented comment 2',
      '# MHz S RI R 50 ! inline option comment',
      '',
      '50 0.1 0 0.9 0 0.9 0 0.1 0 ! inline data comment',
      '   ! separator comment',
      '100 0.2 0 0.8 0 0.8 0 0.2 0',
      '',
    ].join('\n');

    const res = parseTouchstoneS2P(text, { filename: 'comments.s2p' });
    assert.equal(res.ok, true);
    assert.equal(res.points.length, 2);
    assert.ok(res.comments.some((c) => c.includes('Header comment 1')));
    assert.ok(res.comments.some((c) => c.includes('inline data comment')));
  });

  it('7. parses multi-line records wrapped across arbitrary lines', () => {
    const text = [
      '# MHz S RI R 50',
      '10',
      '  0.1 0.0',
      '  0.9 -0.1',
      '  0.9 -0.1',
      '  0.1 0.0',
      '20 0.2 0.0 0.8 -0.2 ! wrap mid-record',
      '0.8 -0.2 0.2 0.0',
    ].join('\n');

    const res = parseTouchstoneS2P(text, { filename: 'multiline.s2p' });
    assert.equal(res.ok, true);
    assert.equal(res.points.length, 2);
    approxEqual(res.points[0].frequencyHz, 10e6, 1e-6);
    approxEqual(res.points[1].frequencyHz, 20e6, 1e-6);
    approxEqual(res.points[1].sParams.s22.re, 0.2, 1e-9);
  });

  it('8. extracts explicit positive real reference impedance R', () => {
    const text = '# MHz S RI R 100\n10 0 0 1 0 1 0 0 0\n';
    const res = parseTouchstoneS2P(text, { filename: 'z100.s2p' });
    assert.equal(res.ok, true);
    assert.equal(res.option?.referenceImpedanceOhm, 100);
    assert.equal(res.dataset?.referenceImpedanceOhm, 100);
    assert.equal(res.metadata?.referenceImpedanceOhm, 100);
  });

  it('9. rejects missing, duplicate, unsupported, or invalid option lines without assuming 50 Ω', () => {
    const badCases = [
      { name: 'missing option', text: '10 0 0 1 0 1 0 0 0\n' },
      { name: 'missing R', text: '# MHz S RI\n10 0 0 1 0 1 0 0 0\n' },
      { name: 'zero R', text: '# MHz S RI R 0\n10 0 0 1 0 1 0 0 0\n' },
      { name: 'negative R', text: '# MHz S RI R -50\n10 0 0 1 0 1 0 0 0\n' },
      { name: 'unsupported param Y', text: '# MHz Y RI R 50\n10 0 0 1 0 1 0 0 0\n' },
      { name: 'duplicate option line', text: '# MHz S RI R 50\n# GHz S MA R 50\n10 0 0 1 0 1 0 0 0\n' },
      { name: 'duplicate format', text: '# MHz S RI MA R 50\n10 0 0 1 0 1 0 0 0\n' },
      { name: 'unknown token', text: '# MHz S RI R 50 FOO\n10 0 0 1 0 1 0 0 0\n' },
    ];
    for (const c of badCases) {
      const res = parseTouchstoneS2P(c.text, { filename: 'bad.s2p' });
      assert.equal(res.ok, false, `Expected failure for: ${c.name}`);
      assert.ok(res.diagnostics.some((d) => d.severity === 'error'), `Missing error diagnostic for: ${c.name}`);
    }
  });

  it('10. rejects invalid and non-finite numeric tokens with line numbers', () => {
    const text = '# MHz S RI R 50\n10 0.1 NaN 0.9 0 0.9 0 0.1 0\n20 abc 0 0.9 0 0.9 0 0.1 0\n';
    const res = parseTouchstoneS2P(text, { filename: 'nan.s2p' });
    assert.equal(res.ok, false);
    assert.ok(res.diagnostics.some((d) => d.line === 2 && d.message.includes('NaN')));
    assert.ok(res.diagnostics.some((d) => d.line === 3 && d.message.includes('abc')));
  });

  it('11. rejects incomplete two-port records', () => {
    const text = '# MHz S RI R 50\n10 0.1 0.0 0.9 0.0 0.9\n';
    const res = parseTouchstoneS2P(text, { filename: 'incomplete.s2p' });
    assert.equal(res.ok, false);
    assert.ok(res.diagnostics.some((d) => d.field === 'Record completeness'));
  });

  it('12. rejects duplicate, non-increasing, zero, and negative frequencies', () => {
    const dup = parseTouchstoneS2P(
      '# MHz S RI R 50\n10 0 0 1 0 1 0 0 0\n10 0 0 1 0 1 0 0 0\n',
      { filename: 'dup.s2p' }
    );
    assert.equal(dup.ok, false);
    assert.ok(dup.diagnostics.some((d) => d.message.toLowerCase().includes('duplicate')));

    const dec = parseTouchstoneS2P(
      '# MHz S RI R 50\n20 0 0 1 0 1 0 0 0\n10 0 0 1 0 1 0 0 0\n',
      { filename: 'dec.s2p' }
    );
    assert.equal(dec.ok, false);
    assert.ok(dec.diagnostics.some((d) => d.message.toLowerCase().includes('non-increasing')));

    const zero = parseTouchstoneS2P('# MHz S RI R 50\n0 0 0 1 0 1 0 0 0\n', {
      filename: 'zero.s2p',
    });
    assert.equal(zero.ok, false);

    const neg = parseTouchstoneS2P('# MHz S RI R 50\n-5 0 0 1 0 1 0 0 0\n', {
      filename: 'neg.s2p',
    });
    assert.equal(neg.ok, false);
  });

  it('13. rejects empty files and header-only datasets with no records', () => {
    const emptyRes = parseTouchstoneS2P('   \n  ', { filename: 'empty.s2p' });
    assert.equal(emptyRes.ok, false);

    const headerOnly = parseTouchstoneS2P('! only comment\n# MHz S RI R 50\n', {
      filename: 'header_only.s2p',
    });
    assert.equal(headerOnly.ok, false);
    assert.ok(headerOnly.diagnostics.some((d) => d.field === 'Dataset'));
  });

  it('14. rejects non-.s2p file extensions cleanly', () => {
    assert.equal(isTouchstoneS2PFilename('good.s2p'), true);
    assert.equal(isTouchstoneS2PFilename('GOOD.S2P'), true);
    assert.equal(isTouchstoneS2PFilename('oneport.s1p'), false);
    assert.equal(isTouchstoneS2PFilename('notes.txt'), false);

    const res = parseTouchstoneS2P('# MHz S RI R 50\n10 0 0 1 0 1 0 0 0\n', {
      filename: 'oneport.s1p',
    });
    assert.equal(res.ok, false);
    assert.ok(res.diagnostics.some((d) => d.field === 'File extension'));
  });

  it('15. explicitly rejects unsupported Touchstone v2 bracketed syntax', () => {
    const v2 = [
      '[Version] 2.0',
      '# GHz S MA R 50',
      '[Number of Ports] 2',
      '[Two-Port Data Order] 21_12',
      '[Network Data]',
      '1.0 0.1 0 0.9 0 0.9 0 0.1 0',
      '[End]',
    ].join('\n');

    const res = parseTouchstoneS2P(v2, { filename: 'v2_network.s2p' });
    assert.equal(res.ok, false);
    assert.ok(res.diagnostics.some((d) => d.field === 'Touchstone version'));
  });

  it('16. round-trips RI export and re-import preserving values and ordering', () => {
    const original = buildTwoPortDataset({
      id: 'rt-ri',
      name: 'Nonreciprocal RI Test',
      description: 'Test',
      referenceImpedanceOhm: 50,
      sourceKind: 'ideal-model',
      equationsNote: 'Test',
      rawPoints: [
        {
          frequencyHz: 10e6,
          sParams: {
            s11: complex(0.12, -0.34),
            s21: complex(0.75, -0.22),
            s12: complex(0.18, 0.41),
            s22: complex(-0.08, 0.19),
          },
        },
        {
          frequencyHz: 25e6,
          sParams: {
            s11: complex(0.2, -0.1),
            s21: complex(0.6, -0.5),
            s12: complex(0.1, 0.2),
            s22: complex(0.05, 0.15),
          },
        },
      ],
    });

    const exp = exportTouchstoneS2P(original, { format: 'RI', frequencyUnit: 'MHz' });
    assert.equal(exp.ok, true);
    assert.equal(exp.warnings.length, 0);

    const imp = parseTouchstoneS2P(exp.content, { filename: exp.filename });
    assert.equal(imp.ok, true);
    assert.equal(imp.points.length, 2);
    approxEqual(imp.points[0].frequencyHz, 10e6, 1e-1);
    approxEqual(imp.points[0].sParams.s21.re, 0.75, 1e-7);
    approxEqual(imp.points[0].sParams.s12.im, 0.41, 1e-7);
  });

  it('17. round-trips MA export and re-import preserving complex phase', () => {
    const original = buildTwoPortDataset({
      id: 'rt-ma',
      name: 'Phase MA Test',
      description: 'Test',
      referenceImpedanceOhm: 75,
      sourceKind: 'ideal-model',
      equationsNote: 'Test',
      rawPoints: [
        {
          frequencyHz: 1.5e9,
          sParams: {
            s11: complex(-0.3, 0.4), // 2nd quadrant
            s21: complex(-0.5, -0.5), // 3rd quadrant
            s12: complex(0.2, -0.3), // 4th quadrant
            s22: complex(0.1, 0.2), // 1st quadrant
          },
        },
      ],
    });

    const exp = exportTouchstoneS2P(original, { format: 'MA', frequencyUnit: 'GHz' });
    assert.equal(exp.ok, true);
    const imp = parseTouchstoneS2P(exp.content, { filename: exp.filename });
    assert.equal(imp.ok, true);
    assert.equal(imp.option?.referenceImpedanceOhm, 75);
    for (const k of ['s11', 's21', 's12', 's22'] as const) {
      approxEqual(imp.points[0].sParams[k].re, original.points[0].sParams[k].re, 1e-6, `${k}.re`);
      approxEqual(imp.points[0].sParams[k].im, original.points[0].sParams[k].im, 1e-6, `${k}.im`);
    }
  });

  it('18. round-trips DB export and clamps exact-zero magnitudes with warning', () => {
    const original = buildTwoPortDataset({
      id: 'rt-db',
      name: 'Matched Zero DB Test',
      description: 'Test',
      referenceImpedanceOhm: 50,
      sourceKind: 'ideal-model',
      equationsNote: 'Test',
      rawPoints: [
        {
          frequencyHz: 100e6,
          sParams: {
            s11: complex(0, 0),
            s21: complex(0.5, -0.25),
            s12: complex(0.5, -0.25),
            s22: complex(0, 0),
          },
        },
      ],
    });

    const exp = exportTouchstoneS2P(original, { format: 'DB', frequencyUnit: 'MHz' });
    assert.equal(exp.ok, true);
    assert.ok(exp.warnings.length > 0);
    assert.ok(exp.content.includes('-300'));

    const imp = parseTouchstoneS2P(exp.content, { filename: exp.filename });
    assert.equal(imp.ok, true);
    approxEqual(imp.points[0].sParams.s11.re, 0, 1e-12);
    approxEqual(imp.points[0].sParams.s21.re, 0.5, 1e-6);
    approxEqual(imp.points[0].sParams.s21.im, -0.25, 1e-6);
  });

  it('19. cascades compatible imported datasets and rejects Z0 or frequency-grid mismatches', () => {
    const tsA = parseTouchstoneS2P(
      '# MHz S RI R 50\n10 0 0 0.5 0 0.5 0 0 0\n20 0 0 0.5 0 0.5 0 0 0\n',
      { filename: 'pad_a.s2p' }
    );
    const tsB = parseTouchstoneS2P(
      '# MHz S RI R 50\n10 0 0 0.5 0 0.5 0 0 0\n20 0 0 0.5 0 0.5 0 0 0\n',
      { filename: 'pad_b.s2p' }
    );
    assert.ok(tsA.dataset && tsB.dataset);

    const okCascade = cascadeTwoPortDatasets([tsA.dataset, tsB.dataset]);
    assert.equal(okCascade.ok, true);
    assert.ok(okCascade.combined);
    approxEqual(okCascade.combined.points[0].sParams.s21.re, 0.25, 1e-9, 'cascaded S21');

    const ts75 = parseTouchstoneS2P(
      '# MHz S RI R 75\n10 0 0 0.5 0 0.5 0 0 0\n20 0 0 0.5 0 0.5 0 0 0\n',
      { filename: 'pad_75.s2p' }
    );
    assert.ok(ts75.dataset);
    const zMismatch = cascadeTwoPortDatasets([tsA.dataset, ts75.dataset]);
    assert.equal(zMismatch.ok, false);
    assert.ok(zMismatch.error?.toLowerCase().includes('impedance mismatch'));

    const tsGrid = parseTouchstoneS2P(
      '# MHz S RI R 50\n10 0 0 0.5 0 0.5 0 0 0\n30 0 0 0.5 0 0.5 0 0 0\n',
      { filename: 'pad_grid.s2p' }
    );
    assert.ok(tsGrid.dataset);
    const fMismatch = cascadeTwoPortDatasets([tsA.dataset, tsGrid.dataset]);
    assert.equal(fMismatch.ok, false);
    assert.ok(fMismatch.error?.toLowerCase().includes('frequency grid mismatch'));
  });

  it('20. includes imported Touchstone metadata in CSV and HTML engineering reports without duplicating raw data', () => {
    const parsed = parseTouchstoneS2P(
      '# MHz S MA R 50\n100 0.2 0 0.8 -30 0.8 -30 0.2 0\n',
      { filename: 'lna_stage.s2p', fileSizeBytes: 128 }
    );
    assert.ok(parsed.dataset);

    const tpReport = buildTwoPortReportData({
      label: 'Imported: lna_stage',
      mode: 'single',
      referenceImpedanceOhm: 50,
      sweepConfig: { startHz: 100e6, stopHz: 100e6, points: 1, spacing: 'linear' },
      selectedIndex: 0,
      activeDataset: parsed.dataset,
    });

    const report: EngineeringReportData = {
      title: 'Touchstone Verification Report',
      experimentId: 'two-port-touchstone-test',
      experimentName: 'Two-Port Analysis',
      generatedAtIso: '2026-12-22T00:00:00.000Z',
      probedNodeName: 'Port 1/2',
      referenceNodeName: null,
      components: [],
      simulationConfig: { sampleRateHz: 0, sampleCount: 0, durationSec: 0, nyquistHz: 0, dfHz: 0 },
      measurements: [],
      comparisons: [],
      warnings: [],
      assumptions: ['Analytical two-port S-parameter import'],
      studentConclusion: '',
      twoPortSParameters: tpReport,
    };

    const csv = formatEngineeringReportCsv(report);
    assert.ok(csv.includes('Touchstone Import Metadata'));
    assert.ok(csv.includes('lna_stage.s2p'));
    assert.ok(csv.includes('MHz S MA'));
    assert.ok(csv.includes('Z0=50 Ω; 1 pts'));

    const html = formatEngineeringReportHtml(report);
    assert.ok(html.includes('Imported Touchstone (.s2p) Source Metadata'));
    assert.ok(html.includes('lna_stage.s2p'));
    assert.ok(html.includes('MHz S MA'));
    assert.ok(html.includes('50 Ω'));
  });
});
