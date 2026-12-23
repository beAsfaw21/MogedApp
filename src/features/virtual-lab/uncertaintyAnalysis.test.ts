import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type {
  ComplexSParamUncertaintySpec,
  UncertaintySource,
} from '../../types/virtualLabUncertainty.ts';
import { UNCERTAINTY_RECORD_SCHEMA_V1 } from '../../types/virtualLabUncertainty.ts';
import { complex } from './complexImpedance.ts';
import { buildTwoPortDataset } from './sParameters.ts';
import { createDeembeddingPresets, deembedTwoPortFixtures } from './deembedding.ts';
import { synthesizeMatchingNetworks } from './matchingSynthesis.ts';
import {
  DEFAULT_UNCERTAINTY_SAMPLING,
  WelfordAccumulator,
  dbStdToLinearMagStd,
  phaseToDeg,
  phaseToRad,
  propagateDeembeddingUncertainty,
  propagateMatchingNetworkUncertainty,
  propagateTwoPortSParameterUncertainty,
  propagateUncertainty,
  resolveStandardUncertainty,
  resolveUniformHalfWidth,
} from './uncertaintyAnalysis.ts';
import {
  buildUncertaintyRecordV1,
  buildUncertaintyReportData,
  exportUncertaintyRecordV1Json,
  formatUncertaintyReportCsv,
  formatUncertaintyReportHtml,
  importUncertaintyRecordV1Json,
} from './uncertaintyReports.ts';

function makeReImSpec(overrides: Partial<ComplexSParamUncertaintySpec> = {}): ComplexSParamUncertaintySpec {
  return {
    mode: 're-im',
    distribution: 'normal',
    quantifierKind: 'standard',
    reUncertainty: 0.01,
    imUncertainty: 0.01,
    magUncertainty: 0.01,
    magUnit: 'linear',
    phaseUncertainty: 1,
    phaseUnit: 'deg',
    assumeMagPhaseIndependent: false,
    ...overrides,
  };
}

function singleDataset(
  id: string,
  s: { s11: [number, number]; s12: [number, number]; s21: [number, number]; s22: [number, number] },
  z0 = 50
) {
  return buildTwoPortDataset({
    id,
    name: id,
    description: id,
    referenceImpedanceOhm: z0,
    sourceKind: 'ideal-model',
    equationsNote: 'test',
    rawPoints: [
      {
        frequencyHz: 1e9,
        sParams: {
          s11: complex(s.s11[0], s.s11[1]),
          s12: complex(s.s12[0], s.s12[1]),
          s21: complex(s.s21[0], s.s21[1]),
          s22: complex(s.s22[0], s.s22[1]),
        },
      },
    ],
  });
}

describe('uncertaintyAnalysis — unit & quantifier conversions', () => {
  it('converts standard, expanded, and bounded quantifiers accurately', () => {
    const base: UncertaintySource = {
      id: 's',
      label: 's',
      meaning: 'test',
      domain: 's-parameter',
      nominalValue: 0.5,
      unit: 'unitless',
      distribution: 'normal',
      quantifierKind: 'standard',
      value: 0.02,
      enabled: true,
    };

    assert.equal(resolveStandardUncertainty(base), 0.02);
    assert.equal(
      resolveStandardUncertainty({ ...base, quantifierKind: 'expanded', value: 0.04, coverageFactor: 2 }),
      0.02
    );
    assert.ok(
      Math.abs(
        resolveStandardUncertainty({ ...base, quantifierKind: 'bounded', distribution: 'uniform', value: Math.sqrt(3) }) - 1
      ) < 1e-12
    );
    assert.ok(
      Math.abs(
        resolveStandardUncertainty({ ...base, quantifierKind: 'bounded', distribution: 'normal', value: 0.06 }) - 0.02
      ) < 1e-12
    );
    assert.ok(
      Math.abs(resolveUniformHalfWidth({ ...base, quantifierKind: 'standard', value: 1 }) - Math.sqrt(3)) < 1e-12
    );
    assert.equal(resolveUniformHalfWidth({ ...base, quantifierKind: 'bounded', value: 0.05 }), 0.05);
  });

  it('converts dB magnitude uncertainty and phase units accurately', () => {
    const lin = dbStdToLinearMagStd(0.5, 0.2);
    const expected = 0.5 * (Math.log(10) / 20) * 0.2;
    assert.ok(Math.abs(lin - expected) < 1e-12);
    assert.equal(dbStdToLinearMagStd(0, 0.2), 0);
    assert.equal(dbStdToLinearMagStd(0.5, -0.1), 0);

    assert.ok(Math.abs(phaseToRad(180, 'deg') - Math.PI) < 1e-12);
    assert.equal(phaseToRad(0.5, 'rad'), 0.5);
    assert.ok(Math.abs(phaseToDeg(Math.PI, 'rad') - 180) < 1e-12);
    assert.equal(phaseToDeg(45, 'deg'), 45);
  });
});

describe('uncertaintyAnalysis — WelfordAccumulator numerical stability', () => {
  it('computes accurate mean and sample stdDev even with large constant offset', () => {
    const acc = new WelfordAccumulator();
    const offset = 1e9;
    const deltas = [1, 2, 3, 4, 5];
    for (const d of deltas) acc.push(offset + d);

    assert.equal(acc.n, 5);
    assert.ok(Math.abs((acc.mean ?? 0) - (offset + 3)) < 1e-6);
    assert.ok(Math.abs((acc.stdDev ?? 0) - Math.sqrt(2.5)) < 1e-6);
    assert.equal(acc.min, offset + 1);
    assert.equal(acc.max, offset + 5);
  });
});

describe('uncertaintyAnalysis — two-port S-parameter propagation', () => {
  const sParams = {
    s11: complex(0.2, -0.1),
    s12: complex(0.05, 0.02),
    s21: complex(0.7, -0.25),
    s22: complex(0.15, 0.1),
  };

  it('propagates Re/Im uncertainty with non-zero correlation and matches deterministic seed', () => {
    const run = () =>
      propagateTwoPortSParameterUncertainty({
        label: 'Test DUT',
        sParams,
        spec: makeReImSpec({ reUncertainty: 0.015, imUncertainty: 0.015, reImCorrelation: 0.65 }),
        sampling: { ...DEFAULT_UNCERTAINTY_SAMPLING, sampleCount: 250, seed: 314 },
      });

    const r1 = run();
    const r2 = run();
    assert.equal(r1.ok, true);
    assert.equal(r1.correlationMode, 'matrix');
    assert.equal(r1.monteCarloOutputs.length, 12);
    assert.equal(r1.firstOrderOutputs.length, 12);

    const s21Mc1 = r1.monteCarloOutputs.find((o) => o.outputKey === 's21Mag');
    const s21Mc2 = r2.monteCarloOutputs.find((o) => o.outputKey === 's21Mag');
    assert.ok(s21Mc1 && s21Mc2);
    assert.equal(s21Mc1.mean, s21Mc2.mean);
    assert.equal(s21Mc1.stdDev, s21Mc2.stdDev);
    assert.equal(s21Mc1.p95, s21Mc2.p95);
    assert.ok(s21Mc1.confidenceInterval !== null);
    assert.equal(s21Mc1.confidenceInterval.isGuaranteedWorstCase, false);
  });

  it('rejects mag-phase mode when assumeMagPhaseIndependent is false, succeeds when true', () => {
    const rejected = propagateTwoPortSParameterUncertainty({
      label: 'MagPhase Rejected',
      sParams,
      spec: makeReImSpec({
        mode: 'mag-phase',
        magUncertainty: 0.02,
        phaseUncertainty: 2,
        assumeMagPhaseIndependent: false,
      }),
      sampling: { ...DEFAULT_UNCERTAINTY_SAMPLING, sampleCount: 100, seed: 7 },
    });
    assert.equal(rejected.ok, false);
    assert.match(rejected.fatalError ?? '', /independent/i);

    const accepted = propagateTwoPortSParameterUncertainty({
      label: 'MagPhase Accepted',
      sParams,
      spec: makeReImSpec({
        mode: 'mag-phase',
        magUncertainty: 0.02,
        magUnit: 'linear',
        phaseUncertainty: 2,
        phaseUnit: 'deg',
        assumeMagPhaseIndependent: true,
      }),
      sampling: { ...DEFAULT_UNCERTAINTY_SAMPLING, sampleCount: 200, seed: 7 },
    });
    assert.equal(accepted.ok, true);
    const s21Mag = accepted.monteCarloOutputs.find((o) => o.outputKey === 's21Mag');
    assert.ok(s21Mag && (s21Mag.stdDev ?? 0) > 0.01);
  });

  it('supports dB magnitude uncertainty mode in mag-phase propagation', () => {
    const res = propagateTwoPortSParameterUncertainty({
      label: 'MagPhase dB',
      sParams,
      spec: makeReImSpec({
        mode: 'mag-phase',
        magUncertainty: 0.25,
        magUnit: 'dB',
        phaseUncertainty: 1.5,
        phaseUnit: 'deg',
        assumeMagPhaseIndependent: true,
      }),
      sampling: { ...DEFAULT_UNCERTAINTY_SAMPLING, sampleCount: 250, seed: 19 },
    });
    assert.equal(res.ok, true);
    const s21Fo = res.firstOrderOutputs.find((o) => o.outputKey === 's21Mag');
    assert.ok(s21Fo && s21Fo.combinedStdUncertainty !== null && s21Fo.combinedStdUncertainty > 0);
  });
});

describe('uncertaintyAnalysis — de-embedding integration & immutability', () => {
  it('propagates measured, left/right fixture, and positive-real Z0 uncertainty without mutating inputs', () => {
    const bundle = createDeembeddingPresets();
    const measuredPreset = bundle.presets.find((x) => x.id === bundle.defaultMeasuredId)!;
    const leftPreset = bundle.presets.find((x) => x.id === bundle.defaultLeftFixtureId)!;
    const rightPreset = bundle.presets.find((x) => x.id === bundle.defaultRightFixtureId)!;
    const measuredSnap = JSON.stringify(measuredPreset.dataset.points);
    const leftSnap = JSON.stringify(leftPreset.dataset.points);
    const rightSnap = JSON.stringify(rightPreset.dataset.points);

    const cfg = {
      method: 'known-fixtures-abcd' as const,
      measuredDataset: measuredPreset.dataset,
      leftFixture: leftPreset.dataset,
      rightFixture: rightPreset.dataset,
    };
    const directNom = deembedTwoPortFixtures(cfg);

    const unc = propagateDeembeddingUncertainty({
      config: cfg,
      measuredSpec: makeReImSpec({ reUncertainty: 0.005, imUncertainty: 0.005 }),
      leftFixtureSpec: makeReImSpec({ reUncertainty: 0.005, imUncertainty: 0.005 }),
      rightFixtureSpec: makeReImSpec({ reUncertainty: 0.005, imUncertainty: 0.005 }),
      referenceImpedanceSpec: {
        nominalZ0Ohm: 50,
        stdUncertaintyOhm: 0.5,
        distribution: 'normal',
        quantifierKind: 'standard',
      },
      sampling: { ...DEFAULT_UNCERTAINTY_SAMPLING, sampleCount: 60, seed: 42 },
      frequencyIndices: [0, 5],
    });

    assert.equal(unc.ok, true);
    assert.equal(unc.points.length, 2);
    assert.equal(
      unc.points[0].nominalDutS21Db,
      directNom.points[0].metrics.dutS21Db
    );
    assert.equal(
      unc.points[1].nominalDutS21Db,
      directNom.points[5].metrics.dutS21Db
    );
    const s21Stat = unc.points[0].outputs.find((o) => o.outputKey === 'dutS21Mag');
    assert.ok(s21Stat && (s21Stat.stdDev ?? 0) > 0);

    // Ensure raw input datasets remain completely immutable
    assert.equal(JSON.stringify(measuredPreset.dataset.points), measuredSnap);
    assert.equal(JSON.stringify(leftPreset.dataset.points), leftSnap);
    assert.equal(JSON.stringify(rightPreset.dataset.points), rightSnap);
  });

  it('rejects non-positive nominal Z0 in referenceImpedanceSpec', () => {
    const idS = {
      s11: [0, 0] as [number, number],
      s12: [1, 0] as [number, number],
      s21: [1, 0] as [number, number],
      s22: [0, 0] as [number, number],
    };
    const res = propagateDeembeddingUncertainty({
      config: {
        method: 'known-fixtures-abcd',
        measuredDataset: singleDataset('m-z0', idS, 50),
        leftFixture: singleDataset('l-z0', idS, 50),
        rightFixture: singleDataset('r-z0', idS, 50),
      },
      referenceImpedanceSpec: {
        nominalZ0Ohm: -50,
        stdUncertaintyOhm: 1,
        distribution: 'normal',
        quantifierKind: 'standard',
      },
      sampling: { ...DEFAULT_UNCERTAINTY_SAMPLING, sampleCount: 30 },
    });
    assert.equal(res.ok, false);
  });
});

describe('uncertaintyAnalysis — matching network reuse', () => {
  it('propagates component tolerance uncertainty through evaluateMatchingNetworkLossAware', () => {
    const synth = synthesizeMatchingNetworks({
      sourceImpedance: complex(50, 0),
      loadImpedance: complex(15, -20),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: 1e9,
      topologyFilter: 'l',
    });
    assert.equal(synth.ok, true);
    assert.ok(synth.candidates.length > 0);

    const candidate = synth.candidates[0];
    const unc = propagateMatchingNetworkUncertainty({
      candidate,
      sweepConfig: {
        startHz: 0.5e9,
        stopHz: 1.5e9,
        points: 11,
        spacing: 'linear',
        centerFrequencyHz: 1e9,
        targetReturnLossDb: 15,
      },
      relativeStdPct: 5,
      sampling: { ...DEFAULT_UNCERTAINTY_SAMPLING, sampleCount: 80, seed: 101 },
    });

    assert.equal(unc.ok, true);
    const il = unc.monteCarloOutputs.find((o) => o.outputKey === 'insertionLossDb');
    const rl = unc.monteCarloOutputs.find((o) => o.outputKey === 'returnLossDb');
    assert.ok(il && il.validCount === 80 && (il.stdDev ?? 0) >= 0);
    assert.ok(rl && rl.validCount === 80 && (rl.stdDev ?? 0) >= 0);
  });
});

describe('uncertaintyReports — JSON v1 record, CSV, and HTML exports', () => {
  it('round-trips JSON v1 record, warns on unknown extra field, and rejects bad inputs', () => {
    const prop = propagateUncertainty({
      label: 'Report test',
      sources: [
        {
          id: 'x',
          label: 'X',
          meaning: 'test',
          domain: 's-parameter',
          nominalValue: 1,
          unit: 'unitless',
          distribution: 'normal',
          quantifierKind: 'standard',
          value: 0.05,
          enabled: true,
        },
      ],
      outputs: [{ key: 'y', label: 'Y', unit: 'lin' }],
      correlation: { mode: 'independent' },
      sampling: { ...DEFAULT_UNCERTAINTY_SAMPLING, sampleCount: 50, seed: 99 },
      evaluate: (v) => ({ ok: true, values: { y: 2 * v[0] } }),
    });

    const record = buildUncertaintyRecordV1({
      targetKind: 'two-port-s-parameters',
      targetName: 'Amplifier A',
      frequencyHz: 2.4e9,
      referenceImpedanceOhm: 50,
      sources: prop.sources,
      correlation: { mode: 'independent' },
      sampling: { ...DEFAULT_UNCERTAINTY_SAMPLING, sampleCount: 50, seed: 99 },
      propagation: prop,
      notes: ['Verification export'],
    });

    const json = exportUncertaintyRecordV1Json(record);
    const imported = importUncertaintyRecordV1Json(json);
    assert.equal(imported.ok, true);
    if (imported.ok) {
      assert.equal(imported.record.schema, UNCERTAINTY_RECORD_SCHEMA_V1);
      assert.equal(imported.record.targetName, 'Amplifier A');
      assert.equal(imported.record.sampling.seed, 99);
      assert.equal(imported.warnings.length, 0);
    }

    // Extra field warning
    const withExtra = JSON.parse(json);
    withExtra.customTag = 'future-v2';
    const importedExtra = importUncertaintyRecordV1Json(JSON.stringify(withExtra));
    assert.equal(importedExtra.ok, true);
    if (importedExtra.ok) {
      assert.ok(importedExtra.warnings.some((w) => w.includes('customTag')));
    }

    // Reject wrong schema
    const badSchema = JSON.parse(json);
    badSchema.schema = 'wrong-schema/v9';
    assert.equal(importUncertaintyRecordV1Json(JSON.stringify(badSchema)).ok, false);

    // Reject negative Z0
    const badZ0 = JSON.parse(json);
    badZ0.referenceImpedanceOhm = -50;
    assert.equal(importUncertaintyRecordV1Json(JSON.stringify(badZ0)).ok, false);

    // Reject oversized payload
    const oversized = ' '.repeat(260_000);
    assert.equal(importUncertaintyRecordV1Json(oversized).ok, false);

    // CSV & HTML reports contain required scientific disclosures
    const report = buildUncertaintyReportData({
      title: 'RF Uncertainty Report',
      propagation: prop,
      record,
    });
    const csv = formatUncertaintyReportCsv(report);
    assert.ok(csv.includes('UNCERTAINTY') || csv.includes('mogedlab-rf-uncertainty-record/v1'));
    assert.ok(csv.includes('Seed,99'));
    assert.ok(csv.includes('CoverageFactor,2'));
    assert.ok(csv.includes('NormSensitivity_Si'));
    assert.ok(csv.includes('NOT guaranteed worst-case bounds'));
    assert.ok(csv.includes('GlobalInvalidSamples,0'));
    assert.ok(csv.includes('Limitation'));

    const html = formatUncertaintyReportHtml(report);
    assert.ok(html.includes('RF Uncertainty Report'));
    assert.ok(html.includes('Seed: 99'));
    assert.ok(html.includes('NOT a guaranteed worst-case bound'));
    assert.ok(html.includes('Reproducibility &amp; Limitations'));
  });
});
