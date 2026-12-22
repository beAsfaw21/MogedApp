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
import {
  exportTouchstoneV2,
  isTouchstoneV2Content,
  parseTouchstoneAuto,
  parseTouchstoneV2,
} from './touchstoneV2.ts';
import {
  buildNoiseParameterDataset,
  computeConstantNoiseCircle,
  parseNoiseParametersCsv,
  validateAndBuildNoiseRecord,
} from './noiseParameters.ts';
import { analyzeCascadedNoise } from './cascadedNoiseAnalysis.ts';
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

// ── Touchstone v2.0 Two-Port Network & Noise Data Tests ──────────────

function makeV2NetworkOnly(overrides: {
  unit?: string;
  format?: string;
  optionLine?: string;
  ports?: number;
  orderLine?: string | null;
  matrixLine?: string | null;
  refLine?: string | null;
  freqCount?: number;
  dataLines?: string[];
  extraHeader?: string[];
  includeEnd?: boolean;
  trailingLines?: string[];
} = {}): string {
  const unit = overrides.unit ?? 'GHz';
  const format = overrides.format ?? 'RI';
  const dataLines = overrides.dataLines ?? [
    '1.0 0.1 -0.2 0.8 0.1 0.15 -0.05 0.12 0.04',
    '2.0 0.15 -0.25 0.75 0.05 0.12 -0.08 0.18 0.02',
  ];
  const lines: string[] = [
    '! Sample Touchstone v2.0 file',
    '[Version] 2.0',
    overrides.optionLine ?? `# ${unit} S ${format} R 50`,
    `[Number of Ports] ${overrides.ports ?? 2}`,
  ];
  if (overrides.orderLine !== null) {
    lines.push(overrides.orderLine ?? '[Two-Port Data Order] 21_12');
  }
  lines.push(`[Number of Frequencies] ${overrides.freqCount ?? dataLines.length}`);
  if (overrides.refLine) lines.push(overrides.refLine);
  if (overrides.matrixLine) lines.push(overrides.matrixLine);
  if (overrides.extraHeader) lines.push(...overrides.extraHeader);
  lines.push('[Network Data]');
  lines.push(...dataLines);
  if (overrides.includeEnd !== false) lines.push('[End]');
  if (overrides.trailingLines) lines.push(...overrides.trailingLines);
  return lines.join('\n') + '\n';
}

describe('Touchstone v2.0 Two-Port Network & Noise Data Parser, Validator, Exporter & Integration', () => {
  it('1. preserves Touchstone v1 .s2p regression via parseTouchstoneAuto', () => {
    const v1 = '# MHz S RI R 50\n10 0.1 0 0.9 0 0.9 0 0.1 0\n';
    assert.equal(isTouchstoneV2Content(v1), false);
    const preview = parseTouchstoneAuto(v1, { filename: 'legacy.s2p' });
    assert.equal(preview.detectedVersion, '1.0');
    assert.equal(preview.ok, true);
    assert.equal(preview.v1Result?.points.length, 1);
    assert.equal(preview.v2Result, undefined);
  });

  it('2. parses valid Touchstone v2 network-only file (.ts and .s2p)', () => {
    const text = makeV2NetworkOnly({
      extraHeader: ['[Begin Information]', 'DUT: Low-Noise Amplifier', '[End Information]'],
    });
    assert.equal(isTouchstoneV2Content(text), true);
    const res = parseTouchstoneV2(text, { filename: 'lna_net.ts' });
    assert.equal(res.ok, true);
    assert.equal(res.version, '2.0');
    assert.equal(res.portCount, 2);
    assert.equal(res.hasNetworkData, true);
    assert.equal(res.hasNoiseData, false);
    assert.equal(res.noiseDataset, null);
    assert.equal(res.networkPoints.length, 2);
    assert.deepEqual(res.informationLines, ['DUT: Low-Noise Amplifier']);
    assert.equal(res.networkMetadata?.version, '2.0');
    assert.equal(res.networkMetadata?.hasNoiseData, false);

    const preview = parseTouchstoneAuto(text, { filename: 'lna_net.s2p' });
    assert.equal(preview.detectedVersion, '2.0');
    assert.equal(preview.ok, true);
  });

  it('3. parses valid Touchstone v2 file with [Noise Data] and populates separate datasets', () => {
    const text = [
      '[Version] 2.0',
      '# GHz S RI R 50',
      '[Number of Ports] 2',
      '[Two-Port Data Order] 21_12',
      '[Number of Frequencies] 2',
      '[Number of Noise Frequencies] 2',
      '[Reference] 50 50',
      '[Matrix Format] Full',
      '[Network Data]',
      '1.0 0.1 -0.1 2.0 -0.5 0.05 0.01 0.15 -0.05',
      '2.0 0.12 -0.15 1.8 -0.6 0.06 0.02 0.2 -0.08',
      '[Noise Data]',
      '1.0 0.8 0.35 120 0.25',
      '2.0 1.1 0.42 135 0.30',
      '[End]',
    ].join('\n');

    const res = parseTouchstoneV2(text, { filename: 'lna_full.ts' });
    assert.equal(res.ok, true);
    assert.equal(res.hasNoiseData, true);
    assert.equal(res.noiseRecords.length, 2);
    assert.equal(res.unalignedNetworkFrequenciesHz.length, 0);
    assert.equal(res.unalignedNoiseFrequenciesHz.length, 0);
    assert.ok(res.networkDataset && res.noiseDataset);
    assert.equal(res.noiseDataset.sourceKind, 'imported-touchstone-v2');
    assert.equal(res.noiseMetadata?.noiseResistanceUnit, 'normalized');
    assert.equal(res.networkMetadata?.noiseResistanceUnit, 'normalized');
    approxEqual(res.noiseRecords[0].rnNormalized, 0.25, 1e-9);
    approxEqual(res.noiseRecords[0].rnOhm, 12.5, 1e-9); // 0.25 * 50 Ω = 12.5 Ω
    approxEqual(res.noiseRecords[1].rnNormalized, 0.3, 1e-9);
    approxEqual(res.noiseRecords[1].rnOhm, 15.0, 1e-9); // 0.30 * 50 Ω = 15.0 Ω
    assert.equal(res.networkMetadata?.hasNoiseData, true);
    assert.equal(res.networkMetadata?.noisePointCount, 2);
  });

  it('4. parses RI network data accurately', () => {
    const text = makeV2NetworkOnly({
      unit: 'MHz',
      format: 'RI',
      dataLines: ['100 0.1 -0.2 0.75 0.25 0.05 -0.03 0.2 0.1'],
    });
    const res = parseTouchstoneV2(text, { filename: 'ri.ts' });
    assert.equal(res.ok, true);
    approxEqual(res.networkPoints[0].sParams.s11.re, 0.1);
    approxEqual(res.networkPoints[0].sParams.s11.im, -0.2);
    approxEqual(res.networkPoints[0].sParams.s21.re, 0.75);
    approxEqual(res.networkPoints[0].sParams.s21.im, 0.25);
  });

  it('5. parses MA network data accurately', () => {
    const text = makeV2NetworkOnly({
      unit: 'GHz',
      format: 'MA',
      dataLines: ['2.4 0.5 90 0.8 -90 0.2 0 0.25 180'],
    });
    const res = parseTouchstoneV2(text, { filename: 'ma.ts' });
    assert.equal(res.ok, true);
    approxEqual(res.networkPoints[0].sParams.s11.re, 0, 1e-9);
    approxEqual(res.networkPoints[0].sParams.s11.im, 0.5, 1e-9);
    approxEqual(res.networkPoints[0].sParams.s21.im, -0.8, 1e-9);
    approxEqual(res.networkPoints[0].sParams.s22.re, -0.25, 1e-9);
  });

  it('6. parses DB network data accurately', () => {
    const text = makeV2NetworkOnly({
      unit: 'kHz',
      format: 'DB',
      dataLines: ['500 -6.020599913 0 -20 90 -20 90 0 -180'],
    });
    const res = parseTouchstoneV2(text, { filename: 'db.ts' });
    assert.equal(res.ok, true);
    approxEqual(res.networkPoints[0].sParams.s11.re, 0.5, 1e-6);
    approxEqual(res.networkPoints[0].sParams.s21.im, 0.1, 1e-6);
    approxEqual(res.networkPoints[0].sParams.s22.re, -1, 1e-6);
  });

  it('7. converts Hz, kHz, MHz, and GHz frequency units correctly', () => {
    const cases = [
      { unit: 'Hz', raw: 1000, hz: 1e3 },
      { unit: 'kHz', raw: 250, hz: 2.5e5 },
      { unit: 'MHz', raw: 145.5, hz: 1.455e8 },
      { unit: 'GHz', raw: 5.8, hz: 5.8e9 },
    ];
    for (const c of cases) {
      const text = makeV2NetworkOnly({
        unit: c.unit,
        dataLines: [`${c.raw} 0 0 1 0 1 0 0 0`],
      });
      const res = parseTouchstoneV2(text, { filename: `u_${c.unit}.ts` });
      assert.equal(res.ok, true);
      approxEqual(res.networkPoints[0].frequencyHz, c.hz, 1e-3, c.unit);
    }
  });

  it('8. handles 21_12, 12_21, Lower, and Upper matrix ordering accurately', () => {
    const p2112 = parseTouchstoneV2(
      makeV2NetworkOnly({
        orderLine: '[Two-Port Data Order] 21_12',
        dataLines: ['1.0 0.11 0.12 0.21 0.22 0.31 0.32 0.41 0.42'],
      }),
      { filename: 'order2112.ts' }
    );
    assert.equal(p2112.ok, true);
    assert.deepEqual(p2112.networkPoints[0].sParams.s21, { re: 0.21, im: 0.22 });
    assert.deepEqual(p2112.networkPoints[0].sParams.s12, { re: 0.31, im: 0.32 });

    const p1221 = parseTouchstoneV2(
      makeV2NetworkOnly({
        orderLine: '[Two-Port Data Order] 12_21',
        dataLines: ['1.0 0.11 0.12 0.31 0.32 0.21 0.22 0.41 0.42'],
      }),
      { filename: 'order1221.ts' }
    );
    assert.equal(p1221.ok, true);
    assert.deepEqual(p1221.networkPoints[0].sParams.s12, { re: 0.31, im: 0.32 });
    assert.deepEqual(p1221.networkPoints[0].sParams.s21, { re: 0.21, im: 0.22 });

    const lower = parseTouchstoneV2(
      makeV2NetworkOnly({
        orderLine: null,
        matrixLine: '[Matrix Format] Lower',
        dataLines: ['1.0 0.1 0 0.8 -0.1 0.2 0.05'],
      }),
      { filename: 'lower.ts' }
    );
    assert.equal(lower.ok, true);
    assert.deepEqual(lower.networkPoints[0].sParams.s21, { re: 0.8, im: -0.1 });
    assert.deepEqual(lower.networkPoints[0].sParams.s12, { re: 0.8, im: -0.1 });
    assert.ok(lower.diagnostics.some((d) => d.severity === 'warning' && d.field === '[Matrix Format]'));

    const upper = parseTouchstoneV2(
      makeV2NetworkOnly({
        orderLine: null,
        matrixLine: '[Matrix Format] Upper',
        dataLines: ['1.0 0.1 0 0.7 0.2 0.2 0.05'],
      }),
      { filename: 'upper.ts' }
    );
    assert.equal(upper.ok, true);
    assert.deepEqual(upper.networkPoints[0].sParams.s21, { re: 0.7, im: 0.2 });
    assert.deepEqual(upper.networkPoints[0].sParams.s12, { re: 0.7, im: 0.2 });

    // Omitted [Two-Port Data Order] for Full matrix defaults to 21_12 with warning
    const omittedOrder = parseTouchstoneV2(makeV2NetworkOnly({ orderLine: null }), {
      filename: 'default_order.ts',
    });
    assert.equal(omittedOrder.ok, true);
    assert.equal(omittedOrder.twoPortDataOrder, '21_12');
    assert.ok(omittedOrder.diagnostics.some((d) => d.field === '[Two-Port Data Order]'));
  });

  it('9. parses 5-field [Noise Data] ordering (freq, NFmin_dB, |Γopt|, ∠Γopt_deg, Rn/Z0)', () => {
    const text = [
      '[Version] 2.0',
      '# GHz S RI R 50',
      '[Number of Ports] 2',
      '[Two-Port Data Order] 21_12',
      '[Number of Frequencies] 1',
      '[Number of Noise Frequencies] 1',
      '[Network Data]',
      '2.0 0.1 0 2.0 0 0.05 0 0.1 0',
      '[Noise Data]',
      '2.0 1.25 0.5 90 0.36',
      '[End]',
    ].join('\n');
    const res = parseTouchstoneV2(text, { filename: 'noise_order.ts' });
    assert.equal(res.ok, true);
    const nr = res.noiseRecords[0];
    approxEqual(nr.frequencyHz, 2e9, 1e-3);
    approxEqual(nr.nfMinDb, 1.25, 1e-9);
    approxEqual(nr.gammaOpt.re, 0, 1e-9);
    approxEqual(nr.gammaOpt.im, 0.5, 1e-9);
    approxEqual(nr.rnNormalized, 0.36, 1e-9);
    approxEqual(nr.rnOhm, 18.0, 1e-9); // 0.36 * 50 Ω = 18.0 Ω
  });

  it('10. validates reference impedance (missing, negative, unequal ports, conflict with R)', () => {
    const missing = parseTouchstoneV2(
      makeV2NetworkOnly({ optionLine: '# GHz S RI', refLine: null }),
      { filename: 'no_r.ts' }
    );
    assert.equal(missing.ok, false);

    const neg = parseTouchstoneV2(
      makeV2NetworkOnly({ optionLine: '# GHz S RI', refLine: '[Reference] -50' }),
      { filename: 'neg_r.ts' }
    );
    assert.equal(neg.ok, false);

    const unequal = parseTouchstoneV2(
      makeV2NetworkOnly({ optionLine: '# GHz S RI', refLine: '[Reference] 50 75' }),
      { filename: 'unequal_r.ts' }
    );
    assert.equal(unequal.ok, false);

    const conflict = parseTouchstoneV2(
      makeV2NetworkOnly({ optionLine: '# GHz S RI R 50', refLine: '[Reference] 75 75' }),
      { filename: 'conflict_r.ts' }
    );
    assert.equal(conflict.ok, false);
    assert.ok(conflict.diagnostics.some((d) => d.message.toLowerCase().includes('conflicting')));
  });

  it('11. rejects incorrect port counts (1, 3, 4)', () => {
    for (const p of [1, 3, 4]) {
      const res = parseTouchstoneV2(makeV2NetworkOnly({ ports: p }), { filename: `p${p}.ts` });
      assert.equal(res.ok, false, `Should reject ${p}-port network`);
      assert.ok(res.diagnostics.some((d) => d.field === '[Number of Ports]'));
    }
  });

  it('12. rejects missing required keywords', () => {
    const noVersion = '# GHz S RI R 50\n[Number of Ports] 2\n[Number of Frequencies] 1\n[Network Data]\n1 0 0 1 0 1 0 0 0\n[End]\n';
    assert.equal(parseTouchstoneV2(noVersion, { filename: 'nover.ts' }).ok, false);

    const noPorts = '[Version] 2.0\n# GHz S RI R 50\n[Number of Frequencies] 1\n[Network Data]\n1 0 0 1 0 1 0 0 0\n[End]\n';
    assert.equal(parseTouchstoneV2(noPorts, { filename: 'noports.ts' }).ok, false);

    const noFreqCount = '[Version] 2.0\n# GHz S RI R 50\n[Number of Ports] 2\n[Network Data]\n1 0 0 1 0 1 0 0 0\n[End]\n';
    assert.equal(parseTouchstoneV2(noFreqCount, { filename: 'nofreq.ts' }).ok, false);

    const noNet = '[Version] 2.0\n# GHz S RI R 50\n[Number of Ports] 2\n[Number of Frequencies] 1\n[End]\n';
    assert.equal(parseTouchstoneV2(noNet, { filename: 'nonet.ts' }).ok, false);

    const noNoiseCount = [
      '[Version] 2.0',
      '# GHz S RI R 50',
      '[Number of Ports] 2',
      '[Number of Frequencies] 1',
      '[Network Data]',
      '1 0 0 1 0 1 0 0 0',
      '[Noise Data]',
      '1 0.8 0.2 30 10',
      '[End]',
    ].join('\n');
    const r = parseTouchstoneV2(noNoiseCount, { filename: 'nonoisecount.ts' });
    assert.equal(r.ok, false);
    assert.ok(r.diagnostics.some((d) => d.field === '[Number of Noise Frequencies]'));
  });

  it('13. rejects duplicate keywords', () => {
    const dup = makeV2NetworkOnly({ extraHeader: ['[Number of Ports] 2'] });
    const res = parseTouchstoneV2(dup, { filename: 'dup_kw.ts' });
    assert.equal(res.ok, false);
    assert.ok(res.diagnostics.some((d) => d.message.toLowerCase().includes('duplicate')));
  });

  it('14. rejects missing [End] and trailing data after [End]', () => {
    const noEnd = parseTouchstoneV2(makeV2NetworkOnly({ includeEnd: false }), { filename: 'noend.ts' });
    assert.equal(noEnd.ok, false);
    assert.ok(noEnd.diagnostics.some((d) => d.field === '[End]'));

    const trailing = parseTouchstoneV2(
      makeV2NetworkOnly({ trailingLines: ['3.0 0 0 1 0 1 0 0 0'] }),
      { filename: 'trailing.ts' }
    );
    assert.equal(trailing.ok, false);
    assert.ok(trailing.diagnostics.some((d) => d.field === 'Trailing data'));
  });

  it('15. rejects invalid section ordering', () => {
    const noiseBeforeNet = [
      '[Version] 2.0',
      '# GHz S RI R 50',
      '[Number of Ports] 2',
      '[Number of Frequencies] 1',
      '[Number of Noise Frequencies] 1',
      '[Noise Data]',
      '1.0 0.8 0.2 30 10',
      '[Network Data]',
      '1.0 0 0 1 0 1 0 0 0',
      '[End]',
    ].join('\n');
    const r1 = parseTouchstoneV2(noiseBeforeNet, { filename: 'bad_order.ts' });
    assert.equal(r1.ok, false);
    assert.ok(r1.diagnostics.some((d) => d.field === 'Section order'));

    const dataOutside = makeV2NetworkOnly({ extraHeader: ['1.0 0 0 1 0 1 0 0 0'] });
    const r2 = parseTouchstoneV2(dataOutside, { filename: 'outside.ts' });
    assert.equal(r2.ok, false);
  });

  it('16. rejects incomplete network records', () => {
    const res = parseTouchstoneV2(
      makeV2NetworkOnly({ freqCount: 1, dataLines: ['1.0 0.1 0.2 0.8 0.1'] }),
      { filename: 'inc_net.ts' }
    );
    assert.equal(res.ok, false);
    assert.ok(res.diagnostics.some((d) => d.field === '[Network Data]'));
  });

  it('17. rejects incomplete noise records', () => {
    const text = [
      '[Version] 2.0',
      '# GHz S RI R 50',
      '[Number of Ports] 2',
      '[Number of Frequencies] 1',
      '[Number of Noise Frequencies] 1',
      '[Network Data]',
      '1.0 0 0 1 0 1 0 0 0',
      '[Noise Data]',
      '1.0 0.8 0.2',
      '[End]',
    ].join('\n');
    const res = parseTouchstoneV2(text, { filename: 'inc_noise.ts' });
    assert.equal(res.ok, false);
    assert.ok(res.diagnostics.some((d) => d.field === '[Noise Data]'));
  });

  it('18. validates Γopt magnitude (< 0 error, > 1 warning)', () => {
    const makeWithGamma = (gMag: number) =>
      [
        '[Version] 2.0',
        '# GHz S RI R 50',
        '[Number of Ports] 2',
        '[Number of Frequencies] 1',
        '[Number of Noise Frequencies] 1',
        '[Network Data]',
        '1.0 0 0 1 0 1 0 0 0',
        '[Noise Data]',
        `1.0 0.8 ${gMag} 45 10`,
        '[End]',
      ].join('\n');

    const neg = parseTouchstoneV2(makeWithGamma(-0.2), { filename: 'gneg.ts' });
    assert.equal(neg.ok, false);

    const active = parseTouchstoneV2(makeWithGamma(1.2), { filename: 'gbig.ts' });
    assert.equal(active.ok, true);
    assert.ok(active.diagnostics.some((d) => d.severity === 'warning' && d.message.includes('> 1')));
  });

  it('19. rejects negative noise resistance Rn', () => {
    const text = [
      '[Version] 2.0',
      '# GHz S RI R 50',
      '[Number of Ports] 2',
      '[Number of Frequencies] 1',
      '[Number of Noise Frequencies] 1',
      '[Network Data]',
      '1.0 0 0 1 0 1 0 0 0',
      '[Noise Data]',
      '1.0 0.8 0.2 30 -5',
      '[End]',
    ].join('\n');
    const res = parseTouchstoneV2(text, { filename: 'negrn.ts' });
    assert.equal(res.ok, false);
  });

  it('20. rejects duplicate frequency records in network and noise data', () => {
    const dupNet = parseTouchstoneV2(
      makeV2NetworkOnly({
        dataLines: ['1.0 0 0 1 0 1 0 0 0', '1.0 0 0 1 0 1 0 0 0'],
      }),
      { filename: 'dupnet.ts' }
    );
    assert.equal(dupNet.ok, false);
    assert.ok(dupNet.diagnostics.some((d) => d.message.toLowerCase().includes('duplicate')));

    const dupNoise = [
      '[Version] 2.0',
      '# GHz S RI R 50',
      '[Number of Ports] 2',
      '[Number of Frequencies] 1',
      '[Number of Noise Frequencies] 2',
      '[Network Data]',
      '1.0 0 0 1 0 1 0 0 0',
      '[Noise Data]',
      '1.0 0.8 0.2 30 10',
      '1.0 0.9 0.25 35 11',
      '[End]',
    ].join('\n');
    const r = parseTouchstoneV2(dupNoise, { filename: 'dupnoise.ts' });
    assert.equal(r.ok, false);
    assert.ok(r.diagnostics.some((d) => d.message.toLowerCase().includes('duplicate')));
  });

  it('21. rejects non-ascending frequencies in network and noise data', () => {
    const descNet = parseTouchstoneV2(
      makeV2NetworkOnly({
        dataLines: ['2.0 0 0 1 0 1 0 0 0', '1.0 0 0 1 0 1 0 0 0'],
      }),
      { filename: 'descnet.ts' }
    );
    assert.equal(descNet.ok, false);
    assert.ok(descNet.diagnostics.some((d) => d.message.toLowerCase().includes('non-ascending')));

    const descNoise = [
      '[Version] 2.0',
      '# GHz S RI R 50',
      '[Number of Ports] 2',
      '[Number of Frequencies] 2',
      '[Number of Noise Frequencies] 2',
      '[Network Data]',
      '1.0 0 0 1 0 1 0 0 0',
      '2.0 0 0 1 0 1 0 0 0',
      '[Noise Data]',
      '2.0 1.0 0.2 30 10',
      '1.0 0.8 0.2 30 10',
      '[End]',
    ].join('\n');
    const r = parseTouchstoneV2(descNoise, { filename: 'descnoise.ts' });
    assert.equal(r.ok, false);
    assert.ok(r.diagnostics.some((d) => d.message.toLowerCase().includes('non-ascending')));
  });

  it('22. reports network/noise frequency misalignment with zero silent interpolation', () => {
    const text = [
      '[Version] 2.0',
      '# GHz S RI R 50',
      '[Number of Ports] 2',
      '[Number of Frequencies] 2',
      '[Number of Noise Frequencies] 2',
      '[Network Data]',
      '1.0 0 0 1 0 1 0 0 0',
      '2.0 0 0 1 0 1 0 0 0',
      '[Noise Data]',
      '1.0 0.8 0.2 30 10',
      '3.0 1.2 0.3 45 12',
      '[End]',
    ].join('\n');
    const res = parseTouchstoneV2(text, { filename: 'misaligned.ts' });
    assert.equal(res.ok, true);
    assert.equal(res.noiseRecords.length, 2); // No interpolated record added at 2.0 GHz
    assert.deepEqual(res.unalignedNetworkFrequenciesHz, [2e9]);
    assert.deepEqual(res.unalignedNoiseFrequenciesHz, [3e9]);
    assert.ok(res.diagnostics.some((d) => d.field === 'Frequency alignment' && d.severity === 'warning'));
  });

  it('23. round-trips network-only Touchstone v2 export and re-import', () => {
    const ds = buildTwoPortDataset({
      id: 'v2-rt-net',
      name: 'V2 Network Only',
      description: 'Test',
      referenceImpedanceOhm: 50,
      sourceKind: 'ideal-model',
      equationsNote: 'Test',
      rawPoints: [
        {
          frequencyHz: 1e9,
          sParams: {
            s11: complex(0.15, -0.2),
            s21: complex(0.8, 0.3),
            s12: complex(0.1, -0.05),
            s22: complex(-0.1, 0.12),
          },
        },
      ],
    });
    const exp = exportTouchstoneV2(ds, { format: 'MA', frequencyUnit: 'GHz', twoPortDataOrder: '12_21' });
    assert.equal(exp.ok, true);
    assert.equal(exp.includesNoiseData, false);
    assert.ok(exp.filename.endsWith('.ts'));

    const re = parseTouchstoneV2(exp.content, { filename: exp.filename });
    assert.equal(re.ok, true);
    assert.equal(re.twoPortDataOrder, '12_21');
    assert.equal(re.hasNoiseData, false);
    approxEqual(re.networkPoints[0].sParams.s21.re, 0.8, 1e-6);
    approxEqual(re.networkPoints[0].sParams.s12.im, -0.05, 1e-6);
  });

  it('24. round-trips network+noise Touchstone v2 export normalizing Rn/Z0 and omits noise on Z0 mismatch', () => {
    const src = [
      '[Version] 2.0',
      '# GHz S RI R 50',
      '[Number of Ports] 2',
      '[Two-Port Data Order] 21_12',
      '[Number of Frequencies] 1',
      '[Number of Noise Frequencies] 1',
      '[Network Data]',
      '2.0 0.1 -0.1 2.5 -0.4 0.04 0.01 0.15 -0.05',
      '[Noise Data]',
      '2.0 0.9 0.4 130 0.284',
      '[End]',
    ].join('\n');
    const parsed = parseTouchstoneV2(src, { filename: 'src_full.ts' });
    assert.ok(parsed.networkDataset && parsed.noiseDataset);
    approxEqual(parsed.noiseRecords[0].rnOhm, 14.2, 1e-9); // 0.284 * 50 Ω = 14.2 Ω

    const exp = exportTouchstoneV2(parsed.networkDataset, {
      format: 'RI',
      frequencyUnit: 'MHz',
      noiseDataset: parsed.noiseDataset,
    });
    assert.equal(exp.ok, true);
    assert.equal(exp.includesNoiseData, true);
    assert.ok(exp.content.includes('[Noise Data]'));
    assert.ok(exp.content.includes('Rn/Z0(dimensionless)'));
    assert.ok(exp.content.includes('0.284')); // 14.2 / 50 = 0.284

    const re = parseTouchstoneV2(exp.content, { filename: exp.filename });
    assert.equal(re.ok, true);
    assert.equal(re.hasNoiseData, true);
    approxEqual(re.noiseRecords[0].nfMinDb, 0.9, 1e-6);
    approxEqual(re.noiseRecords[0].rnNormalized, 0.284, 1e-6);
    approxEqual(re.noiseRecords[0].rnOhm, 14.2, 1e-6);

    // Mismatched Z0 omits [Noise Data] with warning
    const ds75 = buildTwoPortDataset({
      id: 'ds-75',
      name: 'Z75 Net',
      description: 'Test',
      referenceImpedanceOhm: 75,
      sourceKind: 'ideal-model',
      equationsNote: 'Test',
      rawPoints: [{ frequencyHz: 2e9, sParams: parsed.networkPoints[0].sParams }],
    });
    const expMismatch = exportTouchstoneV2(ds75, {
      format: 'RI',
      frequencyUnit: 'GHz',
      noiseDataset: parsed.noiseDataset,
    });
    assert.equal(expMismatch.ok, true);
    assert.equal(expMismatch.includesNoiseData, false);
    assert.ok(expMismatch.warnings.some((w) => w.includes('does not match')));
  });

  it('25. preserves existing Noise Parameters CSV import regression', () => {
    const csv = [
      'frequency_hz,fmin_db,gamma_opt_re,gamma_opt_im,rn_ohm,z0_ohm',
      '1000000000,0.8,0.2,-0.1,10,50',
      '2000000000,1.1,0.25,-0.15,12,50',
    ].join('\n');
    const res = parseNoiseParametersCsv(csv, 'noise.csv');
    assert.equal(res.ok, true);
    assert.equal(res.dataset?.sourceKind, 'imported-csv');
    assert.equal(res.dataset?.records.length, 2);
    approxEqual(res.dataset!.records[0].rnOhm, 10, 1e-9);
    approxEqual(res.dataset!.records[0].rnNormalized, 0.2, 1e-9);
  });

  it('26. feeds Touchstone v2 imported network+noise datasets directly into analyzeCascadedNoise', () => {
    const lnaV2 = [
      '[Version] 2.0',
      '# GHz S RI R 50',
      '[Number of Ports] 2',
      '[Two-Port Data Order] 21_12',
      '[Number of Frequencies] 1',
      '[Number of Noise Frequencies] 1',
      '[Network Data]',
      '1.0 0.1 -0.1 3.0 0.0 0.02 0.0 0.15 -0.05',
      '[Noise Data]',
      '1.0 1.0 0.25 110 0.3', // Rn/Z0 = 0.3 => Rn = 15 Ω at Z0 = 50 Ω
      '[End]',
    ].join('\n');
    const stageA = parseTouchstoneV2(lnaV2, { filename: 'stage_a.ts' });
    const stageB = parseTouchstoneV2(lnaV2, { filename: 'stage_b.ts' });
    assert.ok(stageA.networkDataset && stageA.noiseDataset);
    assert.ok(stageB.networkDataset && stageB.noiseDataset);
    approxEqual(stageA.noiseRecords[0].rnOhm, 15, 1e-9);

    const cascade = analyzeCascadedNoise({
      stages: [
        { id: 's1', name: 'LNA 1', sParameterDataset: stageA.networkDataset, noiseDataset: stageA.noiseDataset },
        { id: 's2', name: 'LNA 2', sParameterDataset: stageB.networkDataset, noiseDataset: stageB.noiseDataset },
      ],
      referenceImpedanceOhm: 50,
      sourceGamma: complex(0, 0),
      loadGamma: complex(0, 0),
    });
    assert.equal(cascade.ok, true);
    assert.equal(cascade.commonFrequenciesHz.length, 1);
    assert.equal(cascade.points[0].status, 'valid');
    assert.ok(cascade.minTotalNfPoint && Number.isFinite(cascade.minTotalNfPoint.nfDb));
  });

  it('27. surfaces Touchstone v2 version, matrix format, order, and normalized Rn/Z0 metadata in CSV/HTML reports', () => {
    const v2 = [
      '[Version] 2.0',
      '# GHz S MA R 50',
      '[Number of Ports] 2',
      '[Two-Port Data Order] 12_21',
      '[Number of Frequencies] 1',
      '[Number of Noise Frequencies] 1',
      '[Network Data]',
      '1.0 0.2 0 0.05 0 2.0 -30 0.2 0',
      '[Noise Data]',
      '1.0 0.9 0.3 120 0.24', // Rn/Z0 = 0.24 => Rn = 12 Ω
      '[End]',
    ].join('\n');
    const parsed = parseTouchstoneV2(v2, { filename: 'rf_lna_v2.ts' });
    assert.ok(parsed.networkDataset);

    const tpReport = buildTwoPortReportData({
      label: 'Imported V2: rf_lna_v2',
      mode: 'single',
      referenceImpedanceOhm: 50,
      sweepConfig: { startHz: 1e9, stopHz: 1e9, points: 1, spacing: 'linear' },
      selectedIndex: 0,
      activeDataset: parsed.networkDataset,
    });
    const report: EngineeringReportData = {
      title: 'Touchstone V2 Report Test',
      experimentId: 'two-port-ts2-test',
      experimentName: 'Two-Port Analysis',
      generatedAtIso: '2026-12-22T00:00:00.000Z',
      probedNodeName: 'Port 1/2',
      referenceNodeName: null,
      components: [],
      simulationConfig: { sampleRateHz: 0, sampleCount: 0, durationSec: 0, nyquistHz: 0, dfHz: 0 },
      measurements: [],
      comparisons: [],
      warnings: [],
      assumptions: [],
      studentConclusion: '',
      twoPortSParameters: tpReport,
    };

    const csv = formatEngineeringReportCsv(report);
    assert.ok(csv.includes('rf_lna_v2.ts'));
    assert.ok(csv.includes('Version=v2.0'));
    assert.ok(csv.includes('Order=12_21'));
    assert.ok(csv.includes('NoiseData=1 pts (file Rn/Z0 dimensionless -> internal Rn in ohm)'));

    const html = formatEngineeringReportHtml(report);
    assert.ok(html.includes('rf_lna_v2.ts'));
    assert.ok(html.includes('v2.0'));
    assert.ok(html.includes('order 12_21'));
    assert.ok(html.includes('Noise: 1 pts'));
    assert.ok(html.includes('dimensionless'));
  });

  it('28. rejects unsupported Touchstone version and unsupported keywords explicitly', () => {
    const badVer = makeV2NetworkOnly().replace('[Version] 2.0', '[Version] 3.0');
    const rVer = parseTouchstoneV2(badVer, { filename: 'v3.ts' });
    assert.equal(rVer.ok, false);
    assert.ok(rVer.diagnostics.some((d) => d.field === '[Version]'));

    const unsupportedKw = makeV2NetworkOnly({ extraHeader: ['[Mixed-Mode Order] D12 D21'] });
    const rKw = parseTouchstoneV2(unsupportedKw, { filename: 'mixed.ts' });
    assert.equal(rKw.ok, false);
    assert.ok(rKw.diagnostics.some((d) => d.message.includes('Unsupported Touchstone v2 keyword')));

    const unknownKw = makeV2NetworkOnly({ extraHeader: ['[Vendor Extension] 42'] });
    const rUnk = parseTouchstoneV2(unknownKw, { filename: 'unk.ts' });
    assert.equal(rUnk.ok, false);
    assert.ok(rUnk.diagnostics.some((d) => d.message.includes('[Vendor Extension]')));
  });

  it('29. converts normalized Rn/Z0 using Z0 = 50 Ω, 75 Ω, and 100 Ω (independent expected values)', () => {
    const cases = [
      { z0: 50, rnNorm: 0.4, expectedRnOhm: 20 },
      { z0: 75, rnNorm: 0.32, expectedRnOhm: 24 },
      { z0: 100, rnNorm: 0.175, expectedRnOhm: 17.5 },
    ];
    for (const c of cases) {
      const text = [
        '[Version] 2.0',
        `# GHz S RI R ${c.z0}`,
        '[Number of Ports] 2',
        '[Two-Port Data Order] 21_12',
        '[Number of Frequencies] 1',
        '[Number of Noise Frequencies] 1',
        `[Reference] ${c.z0} ${c.z0}`,
        '[Network Data]',
        '1.0 0.1 0 1.5 0 0.05 0 0.1 0',
        '[Noise Data]',
        `1.0 1.2 0.25 45 ${c.rnNorm}`,
        '[End]',
      ].join('\n');
      const res = parseTouchstoneV2(text, { filename: `z${c.z0}.ts` });
      assert.equal(res.ok, true, `Failed for Z0=${c.z0}`);
      approxEqual(res.noiseRecords[0].rnOhm, c.expectedRnOhm, 1e-9, `rnOhm at Z0=${c.z0}`);
      approxEqual(res.noiseRecords[0].rnNormalized, c.rnNorm, 1e-9, `rnNormalized at Z0=${c.z0}`);
      assert.equal(res.noiseMetadata?.noiseResistanceUnit, 'normalized');
    }
  });

  it('30. exports physical Rn into dimensionless Rn/Z0 at Z0 = 75 Ω independently', () => {
    const built = validateAndBuildNoiseRecord({
      frequencyHz: 1e9,
      fMinMode: 'db',
      fMinValue: 1.5,
      gammaOptMode: 'polar',
      gammaOptA: 0.3,
      gammaOptB: 60,
      rnOhm: 30, // Physical 30 Ω in 75 Ω system => Rn/Z0 = 0.4 exact
      referenceImpedanceOhm: 75,
    });
    assert.equal(built.ok, true);
    const noiseDs = buildNoiseParameterDataset({
      id: 'n-75',
      name: 'Z75 Noise',
      sourceKind: 'manual',
      records: [built.record],
    });
    const netDs = buildTwoPortDataset({
      id: 'tp-75',
      name: 'Z75 Amp',
      description: 'Test',
      referenceImpedanceOhm: 75,
      sourceKind: 'ideal-model',
      equationsNote: 'Test',
      rawPoints: [
        {
          frequencyHz: 1e9,
          sParams: { s11: complex(0.1, 0), s21: complex(2, 0), s12: complex(0.05, 0), s22: complex(0.1, 0) },
        },
      ],
    });
    const exp = exportTouchstoneV2(netDs, {
      format: 'RI',
      frequencyUnit: 'GHz',
      noiseDataset: noiseDs,
    });
    assert.equal(exp.ok, true);
    assert.ok(exp.content.includes('1 1.5 0.3 60 0.4'));
    assert.ok(exp.content.includes('Rn/Z0(dimensionless)'));
    assert.ok(!exp.content.includes('1 1.5 0.3 60 30'));
  });

  it('31. supports zero normalized resistance (Rn/Z0 = 0 => Rn = 0 Ω)', () => {
    const text = [
      '[Version] 2.0',
      '# GHz S RI R 75',
      '[Number of Ports] 2',
      '[Number of Frequencies] 1',
      '[Number of Noise Frequencies] 1',
      '[Network Data]',
      '1.0 0 0 1 0 1 0 0 0',
      '[Noise Data]',
      '1.0 0.5 0.2 30 0',
      '[End]',
    ].join('\n');
    const res = parseTouchstoneV2(text, { filename: 'zero_rn.ts' });
    assert.equal(res.ok, true);
    approxEqual(res.noiseRecords[0].rnOhm, 0, 1e-12);
    approxEqual(res.noiseRecords[0].rnNormalized, 0, 1e-12);
  });

  it('32. rejects negative normalized resistance and reports line number', () => {
    const text = [
      '[Version] 2.0',
      '# GHz S RI R 50',
      '[Number of Ports] 2',
      '[Number of Frequencies] 1',
      '[Number of Noise Frequencies] 1',
      '[Network Data]',
      '1.0 0 0 1 0 1 0 0 0',
      '[Noise Data]',
      '1.0 0.8 0.2 30 -0.15',
      '[End]',
    ].join('\n');
    const res = parseTouchstoneV2(text, { filename: 'neg_norm_rn.ts' });
    assert.equal(res.ok, false);
    assert.ok(res.diagnostics.some((d) => d.line === 9 && d.message.includes('Rn/Z0')));
  });

  it('33. rejects overflow / non-finite Rn = (Rn/Z0) * Z0 on import and non-finite export', () => {
    const overflowImport = [
      '[Version] 2.0',
      '# GHz S RI R 50',
      '[Number of Ports] 2',
      '[Number of Frequencies] 1',
      '[Number of Noise Frequencies] 1',
      '[Network Data]',
      '1.0 0 0 1 0 1 0 0 0',
      '[Noise Data]',
      '1.0 0.8 0.2 30 1e308',
      '[End]',
    ].join('\n');
    const rImp = parseTouchstoneV2(overflowImport, { filename: 'overflow.ts' });
    assert.equal(rImp.ok, false);
    assert.ok(rImp.diagnostics.some((d) => d.line === 9 && d.message.toLowerCase().includes('overflow')));

    // Non-finite export guard when physical Rn overflows division by small Z0
    const badNet = buildTwoPortDataset({
      id: 'tiny-z0',
      name: 'Tiny Z0',
      description: 'Test',
      referenceImpedanceOhm: 1e-308,
      sourceKind: 'ideal-model',
      equationsNote: 'Test',
      rawPoints: [
        {
          frequencyHz: 1e9,
          sParams: { s11: complex(0, 0), s21: complex(1, 0), s12: complex(1, 0), s22: complex(0, 0) },
        },
      ],
    });
    const badNoise = buildNoiseParameterDataset({
      id: 'huge-rn',
      name: 'Huge Rn',
      sourceKind: 'manual',
      records: [
        {
          frequencyHz: 1e9,
          fMin: 1.2,
          nfMinDb: 10 * Math.log10(1.2),
          gammaOpt: complex(0, 0),
          gammaOptMag: 0,
          gammaOptPhaseDeg: 0,
          rnOhm: 1e200,
          rnNormalized: Infinity,
          referenceImpedanceOhm: 1e-308,
        },
      ],
    });
    // Force isValid=true to test exporter's own Rn/Z0 overflow guard directly
    const expOverflow = exportTouchstoneV2(badNet, {
      format: 'RI',
      frequencyUnit: 'GHz',
      noiseDataset: { ...badNoise, isValid: true },
    });
    assert.equal(expOverflow.ok, false);
    assert.ok(expOverflow.error?.toLowerCase().includes('non-finite'));
  });

  it('34. computes constant-NF circle using correctly converted physical Rn from Touchstone v2 (Z0 = 75 Ω)', () => {
    // Independent hand calculation at Z0 = 75 Ω:
    //   NFmin = 1.0 dB => Fmin = 10^(0.1) ≈ 1.25892541179
    //   Target NF = 2.0 dB => F = 10^(0.2) ≈ 1.58489319246
    //   Γopt = 0.2 ∠ 0° => |1 + Γopt|² = 1.44
    //   File field 5: Rn/Z0 = 0.4 => physical Rn = 0.4 * 75 = 30 Ω
    //   Noise parameter N = ((F - Fmin) / (4 * (Rn/Z0))) * |1 + Γopt|²
    //                     = ((1.58489319246 - 1.25892541179) / 1.6) * 1.44
    //   Circle center CF = Γopt / (1 + N)
    const text = [
      '[Version] 2.0',
      '# GHz S RI R 75',
      '[Number of Ports] 2',
      '[Number of Frequencies] 1',
      '[Number of Noise Frequencies] 1',
      '[Network Data]',
      '1.0 0.1 0 1.5 0 0.05 0 0.1 0',
      '[Noise Data]',
      '1.0 1.0 0.2 0 0.4',
      '[End]',
    ].join('\n');
    const parsed = parseTouchstoneV2(text, { filename: 'circle_z75.ts' });
    assert.equal(parsed.ok, true);
    const rec = parsed.noiseRecords[0];
    approxEqual(rec.rnOhm, 30, 1e-9);

    const circle = computeConstantNoiseCircle(rec, 2.0);
    assert.equal(circle.status, 'valid');
    const fMin = Math.pow(10, 1.0 / 10);
    const fTarget = Math.pow(10, 2.0 / 10);
    const expectedN = ((fTarget - fMin) / (4 * 0.4)) * 1.44;
    const expectedCenterRe = 0.2 / (1 + expectedN);
    const expectedRadius =
      Math.sqrt(expectedN * expectedN + expectedN * (1 - 0.04)) / (1 + expectedN);
    assert.ok(circle.center && circle.radius !== null);
    approxEqual(circle.center.re, expectedCenterRe, 1e-9, 'CF.re');
    approxEqual(circle.center.im, 0, 1e-9, 'CF.im');
    approxEqual(circle.radius, expectedRadius, 1e-9, 'rF');
  });

  it('35. flags legacy unnormalized ohm metadata explicitly in reports without silently reinterpreting', () => {
    const baseNet = buildTwoPortDataset({
      id: 'legacy-ohm-net',
      name: 'Legacy Ohm',
      description: 'Legacy test',
      referenceImpedanceOhm: 50,
      sourceKind: 'imported-touchstone',
      equationsNote: 'Legacy',
      rawPoints: [
        {
          frequencyHz: 1e9,
          sParams: { s11: complex(0, 0), s21: complex(1, 0), s12: complex(1, 0), s22: complex(0, 0) },
        },
      ],
    });
    const withLegacyMeta = {
      ...baseNet,
      importedMetadata: {
        filename: 'legacy_ohm.ts',
        displayName: 'Legacy Ohm',
        importedAtIso: '2026-12-22T00:00:00.000Z',
        originalFormat: 'RI' as const,
        originalFrequencyUnit: 'GHz' as const,
        referenceImpedanceOhm: 50,
        pointCount: 1,
        startHz: 1e9,
        stopHz: 1e9,
        validationWarnings: [],
        version: '2.0' as const,
        portCount: 2,
        hasNoiseData: true,
        noisePointCount: 1,
        noiseResistanceUnit: 'ohm' as const,
      },
    };
    const tpReport = buildTwoPortReportData({
      label: 'Legacy Ohm Report',
      mode: 'single',
      referenceImpedanceOhm: 50,
      sweepConfig: { startHz: 1e9, stopHz: 1e9, points: 1, spacing: 'linear' },
      selectedIndex: 0,
      activeDataset: withLegacyMeta,
    });
    const report: EngineeringReportData = {
      title: 'Legacy Ohm Provenance',
      experimentId: 'legacy-ohm-test',
      experimentName: 'Two-Port Analysis',
      generatedAtIso: '2026-12-22T00:00:00.000Z',
      probedNodeName: 'Port 1/2',
      referenceNodeName: null,
      components: [],
      simulationConfig: { sampleRateHz: 0, sampleCount: 0, durationSec: 0, nyquistHz: 0, dfHz: 0 },
      measurements: [],
      comparisons: [],
      warnings: [],
      assumptions: [],
      studentConclusion: '',
      twoPortSParameters: tpReport,
    };
    const csv = formatEngineeringReportCsv(report);
    const html = formatEngineeringReportHtml(report);
    assert.ok(csv.includes('legacy unnormalized Rn in ohm; not reinterpreted'));
    assert.ok(html.includes('legacy unnormalized'));
  });
});


