// @ts-expect-error bun:test types are provided by the Bun runtime
import { describe, expect, it } from 'bun:test';
import type { MatchingElementModelMap } from '../../types/virtualLabComponentModels';
import type { MatchingNetworkCandidate, MatchingSweepConfig } from '../../types/virtualLabMatching';
import type { ToleranceAnalysisConfig } from '../../types/virtualLabTolerance';
import { complex } from './complexImpedance';
import { createDefaultNonIdealModelForElement } from './componentModels';
import {
  evaluateMatchingNetworkLossAware,
  exportMatchingDesignV2Json,
} from './lossAwareMatching';
import {
  buildMatchingReportData,
  exportMatchingDesignJson,
  matchingCandidateToTwoPortDataset,
  synthesizeMatchingNetworks,
} from './matchingSynthesis';
import {
  buildTwoPortStandaloneReport,
  formatEngineeringReportCsv,
  formatEngineeringReportHtml,
} from './measurementEngine';
import {
  MAX_TOLERANCE_SAMPLES,
  buildHistogramBins,
  computeMetricStatistics,
  computePercentileSorted,
  createDefaultToleranceConfig,
  createSeededRng,
  exportMatchingDesignV3Json,
  getESeriesDecadeValues,
  importMatchingDesignV1V2V3Json,
  runToleranceAnalysis,
  sampleToleranceValue,
  selectNearestESeriesValue,
  validateToleranceConfig,
} from './toleranceAnalysis';

function makeTestLNetwork(): {
  candidate: MatchingNetworkCandidate;
  sweepConfig: MatchingSweepConfig;
} {
  const synth = synthesizeMatchingNetworks({
    sourceImpedance: complex(50, 0),
    loadImpedance: complex(125, -40),
    referenceImpedanceOhm: 50,
    centerFrequencyHz: 1e9,
    topologyFilter: 'l-shunt-first',
  });
  expect(synth.ok).toBe(true);
  expect(synth.candidates.length).toBeGreaterThan(0);
  const candidate = synth.candidates[0];
  const sweepConfig: MatchingSweepConfig = {
    startHz: 0.7e9,
    stopHz: 1.3e9,
    points: 31,
    spacing: 'linear',
    centerFrequencyHz: 1e9,
    targetReturnLossDb: 15,
  };
  return { candidate, sweepConfig };
}

function makeNonIdealMap(candidate: MatchingNetworkCandidate): MatchingElementModelMap {
  const map: Record<string, ReturnType<typeof createDefaultNonIdealModelForElement>> = {};
  for (const el of candidate.elements) {
    map[el.id] = createDefaultNonIdealModelForElement(el, candidate.centerFrequencyHz);
  }
  return map;
}

describe('E-series preferred values (IEC 60063)', () => {
  it('generates exact decade lengths and known IEC 60063 values for E12/E24/E48/E96', () => {
    const e12 = getESeriesDecadeValues('E12');
    const e24 = getESeriesDecadeValues('E24');
    const e48 = getESeriesDecadeValues('E48');
    const e96 = getESeriesDecadeValues('E96');

    expect(e12.length).toBe(12);
    expect(e24.length).toBe(24);
    expect(e48.length).toBe(48);
    expect(e96.length).toBe(96);

    expect(e12).toEqual([1.0, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2]);
    expect(e24).toContain(2.4);
    expect(e24).toContain(5.1);
    expect(e24).toContain(9.1);
    expect(e48[0]).toBe(1.0);
    expect(e48[1]).toBe(1.05);
    expect(e96[0]).toBe(1.0);
    expect(e96[1]).toBe(1.02);
    expect(e96[2]).toBe(1.05);
    expect(e96[95]).toBe(9.76);
  });

  it('scales cleanly across decades without floating-point rounding drift', () => {
    const ind = selectNearestESeriesValue(4.68e-9, 'E12', 'H');
    expect(ind.ok).toBe(true);
    expect(ind.selectedValue).toBe(4.7e-9);
    expect(ind.decadeExponent).toBe(-9);
    expect(ind.relativeDeviationPct).toBeCloseTo(((4.7 - 4.68) / 4.68) * 100, 6);

    const cap = selectNearestESeriesValue(2.19e-12, 'E24', 'F');
    expect(cap.ok).toBe(true);
    expect(cap.selectedValue).toBe(2.2e-12);
    expect(cap.decadeExponent).toBe(-12);

    const res = selectNearestESeriesValue(49.9, 'E96', 'Ω');
    expect(res.ok).toBe(true);
    expect(res.selectedValue).toBe(49.9);
    expect(res.absoluteDeviation).toBeCloseTo(0, 12);
  });

  it('handles decade boundaries using geometric midpoint selection', () => {
    // Geometric midpoint between 8.2 and 10.0 is sqrt(82) ≈ 9.0554
    const below = selectNearestESeriesValue(9.0e-9, 'E12', 'H');
    expect(below.selectedValue).toBe(8.2e-9);

    const above = selectNearestESeriesValue(9.5e-9, 'E12', 'H');
    expect(above.selectedValue).toBe(1e-8);
    expect(above.decadeExponent).toBe(-8);

    // Exact decade power stays at 1.0 of its decade
    const exact = selectNearestESeriesValue(1e-9, 'E24', 'H');
    expect(exact.selectedValue).toBe(1e-9);
    expect(exact.decadeExponent).toBe(-9);
    expect(exact.relativeDeviationPct).toBe(0);
  });

  it('rejects non-positive and non-finite inputs explicitly', () => {
    expect(selectNearestESeriesValue(0, 'E24', 'Ω').ok).toBe(false);
    expect(selectNearestESeriesValue(-10, 'E12', 'Ω').ok).toBe(false);
    expect(selectNearestESeriesValue(NaN, 'E48', 'H').ok).toBe(false);
    expect(selectNearestESeriesValue(Infinity, 'E96', 'F').ok).toBe(false);
  });
});

describe('Deterministic sampling and validation', () => {
  it('reproduces identical sequences for fixed seeds and diverges across seeds', () => {
    const a = createSeededRng(12345);
    const b = createSeededRng(12345);
    const c = createSeededRng(54321);
    const seqA = Array.from({ length: 10 }, () => a());
    const seqB = Array.from({ length: 10 }, () => b());
    const seqC = Array.from({ length: 10 }, () => c());
    expect(seqA).toEqual(seqB);
    expect(seqA).not.toEqual(seqC);
  });

  it('enforces strict bounds on uniform and truncated normal samples', () => {
    const rngU = createSeededRng(7);
    for (let i = 0; i < 500; i += 1) {
      const s = sampleToleranceValue(100, { mode: 'percentage', percent: 5 }, { type: 'uniform' }, rngU);
      expect(s).toBeGreaterThanOrEqual(95);
      expect(s).toBeLessThanOrEqual(105);
    }

    const rngN = createSeededRng(99);
    const normSamples: number[] = [];
    for (let i = 0; i < 500; i += 1) {
      const s = sampleToleranceValue(
        100,
        { mode: 'percentage', percent: 6 },
        { type: 'normal-truncated', sigmaDivisor: 3, truncationSigma: 3 },
        rngN
      );
      expect(s).toBeGreaterThanOrEqual(94);
      expect(s).toBeLessThanOrEqual(106);
      normSamples.push(s);
    }
    const mean = normSamples.reduce((a, b) => a + b, 0) / normSamples.length;
    expect(Math.abs(mean - 100)).toBeLessThan(0.5);
  });

  it('validates tolerance configs and sample-count bounds before execution', () => {
    const { candidate } = makeTestLNetwork();
    const base = createDefaultToleranceConfig(candidate);

    expect(validateToleranceConfig(base, candidate).ok).toBe(true);
    expect(validateToleranceConfig({ ...base, sampleCount: 0 }, candidate).ok).toBe(false);
    expect(validateToleranceConfig({ ...base, sampleCount: MAX_TOLERANCE_SAMPLES + 1 }, candidate).ok).toBe(false);
    expect(validateToleranceConfig({ ...base, sweepPoints: 2 }, candidate).ok).toBe(false);
    expect(validateToleranceConfig({ ...base, seed: NaN }, candidate).ok).toBe(false);
    expect(
      validateToleranceConfig(
        {
          ...base,
          entries: [
            {
              ...base.entries[0],
              tolerance: { mode: 'percentage', percent: 100 },
            },
          ],
        },
        candidate
      ).ok
    ).toBe(false);
    expect(
      validateToleranceConfig(
        {
          ...base,
          entries: [
            {
              ...base.entries[0],
              distribution: { type: 'normal-truncated', sigmaDivisor: 0, truncationSigma: 3 },
            },
          ],
        },
        candidate
      ).ok
    ).toBe(false);
  });
});

describe('Statistical aggregation and histograms', () => {
  it('computes exact known mean, sample stdDev, and linear-interpolated percentiles', () => {
    const vals = [10, 20, 30, 40, 50];
    const st = computeMetricStatistics({
      metric: 'returnLossDb',
      rawValues: vals,
      totalSamples: 6,
      invalidSampleCount: 1,
      nominalValue: 30,
    });
    expect(st.validCount).toBe(5);
    expect(st.invalidCount).toBe(1);
    expect(st.min).toBe(10);
    expect(st.max).toBe(50);
    expect(st.mean).toBeCloseTo(30, 12);
    expect(st.median).toBeCloseTo(30, 12);
    expect(st.stdDev).toBeCloseTo(Math.sqrt(250), 12);
    expect(st.p5).toBeCloseTo(computePercentileSorted(vals, 0.05)!, 12);
    expect(st.p95).toBeCloseTo(computePercentileSorted(vals, 0.95)!, 12);
  });

  it('handles zero-variance, empty, and non-finite datasets safely', () => {
    const zeroVar = computeMetricStatistics({
      metric: 'insertionLossDb',
      rawValues: [1.5, 1.5, 1.5],
      totalSamples: 3,
      invalidSampleCount: 0,
      nominalValue: 1.5,
    });
    expect(zeroVar.stdDev).toBe(0);
    expect(buildHistogramBins([1.5, 1.5, 1.5]).length).toBe(1);

    const empty = computeMetricStatistics({
      metric: 'noiseFigureDb',
      rawValues: [NaN, Infinity, null],
      totalSamples: 3,
      invalidSampleCount: 1,
      nominalValue: null,
    });
    expect(empty.validCount).toBe(0);
    expect(empty.nonFiniteCount).toBe(3);
    expect(empty.mean).toBeNull();
    expect(empty.stdDev).toBeNull();
    expect(buildHistogramBins([NaN, Infinity, null])).toEqual([]);
  });
});

describe('Actual RF network re-evaluation, sensitivity, worst-case, and yield', () => {
  it('reproduces nominal non-ideal results exactly with zero tolerance', () => {
    const { candidate, sweepConfig } = makeTestLNetwork();
    const modelMap = makeNonIdealMap(candidate);
    const nom = evaluateMatchingNetworkLossAware({
      candidate,
      sweepConfig,
      modelMap,
      physicalTempK: 290,
      noiseAccountingMode: 'component-thermal',
    });
    const cfg = createDefaultToleranceConfig(candidate, {
      defaultPercent: 0,
      sampleCount: 12,
      seed: 42,
    });
    const res = runToleranceAnalysis({
      candidate,
      sweepConfig,
      modelMap,
      config: cfg,
      physicalTempK: 290,
      noiseAccountingMode: 'component-thermal',
    });

    expect(res.ok).toBe(true);
    expect(res.validSampleCount).toBe(12);
    expect(res.invalidSampleCount).toBe(0);
    expect(res.statistics.insertionLossDb.stdDev).toBeCloseTo(0, 12);
    expect(res.statistics.insertionLossDb.mean).toBeCloseTo(nom.centerPoint!.insertionLossDb!, 10);
    expect(res.statistics.transducerGainDb.mean).toBeCloseTo(nom.centerPoint!.transducerGainDb!, 10);
    expect(res.statistics.noiseFigureDb.mean).toBeCloseTo(nom.centerPoint!.thermalNoise!.noiseFigureDb!, 10);
  });

  it('produces reproducible non-zero variance with active non-ideal losses and respects noise accounting mode', () => {
    const { candidate, sweepConfig } = makeTestLNetwork();
    const modelMap = makeNonIdealMap(candidate);
    const cfg = createDefaultToleranceConfig(candidate, {
      defaultPercent: 8,
      sampleCount: 80,
      seed: 777,
    });

    const run1 = runToleranceAnalysis({
      candidate,
      sweepConfig,
      modelMap,
      config: cfg,
      noiseAccountingMode: 'component-thermal',
    });
    const run2 = runToleranceAnalysis({
      candidate,
      sweepConfig,
      modelMap,
      config: cfg,
      noiseAccountingMode: 'component-thermal',
    });

    expect(run1.statistics.returnLossDb.stdDev!).toBeGreaterThan(0);
    expect(run1.statistics.transducerGainDb.stdDev!).toBeGreaterThan(0);
    expect(run1.statistics.returnLossDb.mean).toBe(run2.statistics.returnLossDb.mean);
    expect(run1.statistics.noiseFigureDb.validCount).toBe(80);
    // Passive network has positive insertion loss & NF > 0 dB
    expect(run1.statistics.insertionLossDb.min!).toBeGreaterThan(0);
    expect(run1.statistics.noiseFigureDb.min!).toBeGreaterThan(0);

    // Suppressing thermal noise prevents double-counting with IEEE noise parameters
    const suppressed = runToleranceAnalysis({
      candidate,
      sweepConfig,
      modelMap,
      config: cfg,
      noiseAccountingMode: 'equivalent-noise-parameters',
    });
    expect(suppressed.statistics.noiseFigureDb.validCount).toBe(0);
    expect(suppressed.nominalMetrics.noiseFigureDb).toBeNull();
    expect(suppressed.warnings.some((w) => w.includes('double-counting'))).toBe(true);
  });

  it('uses exhaustive corner evaluation for small networks and bounded non-exhaustive search for >5 params', () => {
    const { candidate, sweepConfig } = makeTestLNetwork();
    const modelMap = makeNonIdealMap(candidate);
    const cfgSmall = createDefaultToleranceConfig(candidate, { defaultPercent: 5, sampleCount: 25 });
    const resSmall = runToleranceAnalysis({ candidate, sweepConfig, modelMap, config: cfgSmall });
    expect(resSmall.worstCase.strategy).toBe('exhaustive-corners');
    expect(resSmall.worstCase.isExhaustiveGlobalSearch).toBe(true);
    expect(resSmall.worstCase.evaluatedCornerCount).toBe(2 ** candidate.elements.length);

    // Synthesize 6-parameter network config (using pi + model params) to trigger bounded non-exhaustive search
    const piSynth = synthesizeMatchingNetworks({
      sourceImpedance: complex(50, 0),
      loadImpedance: complex(150, 0),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: 1e9,
      topologyFilter: 'pi-lowpass',
      targetQ: 3.5,
    });
    const piCand = piSynth.candidates[0];
    const piModels = makeNonIdealMap(piCand);
    const basePi = createDefaultToleranceConfig(piCand, { defaultPercent: 5, sampleCount: 20 });
    const entriesWithModels = [
      ...basePi.entries,
      ...piCand.elements.map((el) => ({
        id: `tol-model-${el.id}`,
        elementId: el.id,
        elementLabel: `${el.label} Q`,
        target: { kind: 'model' as const, field: 'qualityFactor' as const },
        nominalValue: (piModels[el.id] as { qualityFactor?: number }).qualityFactor ?? 45,
        unit: 'unitless' as const,
        enabled: true,
        tolerance: { mode: 'percentage' as const, percent: 10 },
        distribution: { type: 'uniform' as const },
      })),
    ];
    // 6 active params with worstCaseMaxExhaustiveParams = 5
    const resLarge = runToleranceAnalysis({
      candidate: piCand,
      sweepConfig,
      modelMap: piModels,
      config: { ...basePi, entries: entriesWithModels, worstCaseMaxExhaustiveParams: 5 },
    });
    expect(resLarge.worstCase.activeParameterCount).toBe(6);
    expect(resLarge.worstCase.strategy).toBe('oat-plus-sensitivity-corners');
    expect(resLarge.worstCase.isExhaustiveGlobalSearch).toBe(false);
    expect(resLarge.worstCase.totalPossibleCorners).toBe(64);
    expect(resLarge.worstCase.evaluatedCornerCount).toBeLessThan(64);
  });

  it('tracks out-of-domain invalid samples separately and excludes them from yield denominator', () => {
    const { candidate, sweepConfig } = makeTestLNetwork();
    const modelMap = makeNonIdealMap(candidate);
    const base = createDefaultToleranceConfig(candidate, { sampleCount: 60, seed: 11 });
    // Force an absolute tolerance larger than nominal inductance so ~half of samples become <= 0
    const badIndEntry = {
      ...base.entries[0],
      tolerance: { mode: 'absolute' as const, absolute: base.entries[0].nominalValue * 1.5 },
      distribution: { type: 'uniform' as const },
    };
    const cfg: ToleranceAnalysisConfig = {
      ...base,
      entries: [badIndEntry, ...base.entries.slice(1)],
      acceptanceCriteria: [
        {
          id: 'pass-all',
          label: 'Return Loss >= 0 dB',
          metric: 'returnLossDb',
          operator: 'gte',
          threshold: 0,
          unit: 'dB',
          enabled: true,
        },
      ],
    };

    const res = runToleranceAnalysis({ candidate, sweepConfig, modelMap, config: cfg });
    expect(res.ok).toBe(true);
    expect(res.invalidSampleCount).toBeGreaterThan(0);
    expect(res.validSampleCount + res.invalidSampleCount).toBe(60);
    // All VALID passive samples satisfy RL >= 0 dB, so yield over valid samples is 100%, never poisoned by invalid count
    expect(res.yield.estimatedYieldPct).toBeCloseTo(100, 10);
    expect(res.yield.invalidSamples).toBe(res.invalidSampleCount);
    expect(res.yield.validSamples).toBe(res.validSampleCount);
  });

  it('evaluates all-pass, none-pass, and mixed multi-criteria yield correctly', () => {
    const { candidate, sweepConfig } = makeTestLNetwork();
    const modelMap = makeNonIdealMap(candidate);
    const base = createDefaultToleranceConfig(candidate, { defaultPercent: 10, sampleCount: 60, seed: 202 });

    const allPass = runToleranceAnalysis({
      candidate,
      sweepConfig,
      modelMap,
      config: {
        ...base,
        acceptanceCriteria: [
          { id: 'c1', label: 'RL >= 1', metric: 'returnLossDb', operator: 'gte', threshold: 1, unit: 'dB', enabled: true },
        ],
      },
    });
    expect(allPass.yield.estimatedYieldPct).toBe(100);

    const nonePass = runToleranceAnalysis({
      candidate,
      sweepConfig,
      modelMap,
      config: {
        ...base,
        acceptanceCriteria: [
          { id: 'c2', label: 'RL >= 100', metric: 'returnLossDb', operator: 'gte', threshold: 100, unit: 'dB', enabled: true },
        ],
      },
    });
    expect(nonePass.yield.estimatedYieldPct).toBe(0);

    const mixed = runToleranceAnalysis({
      candidate,
      sweepConfig,
      modelMap,
      config: {
        ...base,
        acceptanceCriteria: [
          { id: 'c3', label: 'RL >= 18', metric: 'returnLossDb', operator: 'gte', threshold: 18, unit: 'dB', enabled: true },
          { id: 'c4', label: 'IL <= 5', metric: 'insertionLossDb', operator: 'lte', threshold: 5, unit: 'dB', enabled: true },
        ],
      },
    });
    expect(mixed.yield.passingSamples + mixed.yield.failingSamples).toBe(mixed.validSampleCount);
    expect(mixed.yield.estimatedYieldPct!).toBeGreaterThanOrEqual(0);
    expect(mixed.yield.estimatedYieldPct!).toBeLessThanOrEqual(100);
  });

  it('computes finite-difference sensitivity for non-ideal networks and handles ideal RL=∞ safely', () => {
    const { candidate, sweepConfig } = makeTestLNetwork();
    const modelMap = makeNonIdealMap(candidate);
    const cfg = createDefaultToleranceConfig(candidate, { defaultPercent: 5, sampleCount: 20 });

    const nonIdealRes = runToleranceAnalysis({ candidate, sweepConfig, modelMap, config: cfg });
    const rlSens = nonIdealRes.sensitivity.filter((s) => s.metric === 'returnLossDb');
    expect(rlSens.length).toBeGreaterThan(0);
    expect(rlSens.some((s) => s.available && Number.isFinite(s.normalizedSensitivity))).toBe(true);

    // Ideal exact L-network has RL = Infinity -> sensitivity gracefully unavailable
    const idealRes = runToleranceAnalysis({ candidate, sweepConfig, config: cfg });
    const idealRlSens = idealRes.sensitivity.filter((s) => s.metric === 'returnLossDb');
    expect(idealRlSens.every((s) => !s.available)).toBe(true);
  });
});

describe('Persistence (v1/v2/v3) and engineering report integration', () => {
  it('automatically imports v1, v2, and v3 designs and rejects invalid v3 toleranceConfig', () => {
    const { candidate } = makeTestLNetwork();
    const modelMap = makeNonIdealMap(candidate);
    const tolCfg = createDefaultToleranceConfig(candidate, { defaultPercent: 5, sampleCount: 50 });

    const v1Json = exportMatchingDesignJson(candidate);
    const v1Res = importMatchingDesignV1V2V3Json(v1Json);
    expect(v1Res.ok).toBe(true);
    expect(v1Res.schemaVersion).toBe('v1');
    expect(v1Res.toleranceConfig).toBeNull();

    const v2Json = exportMatchingDesignV2Json({ candidate, componentModels: modelMap, physicalTempK: 300 });
    const v2Res = importMatchingDesignV1V2V3Json(v2Json);
    expect(v2Res.ok).toBe(true);
    expect(v2Res.schemaVersion).toBe('v2');
    expect(v2Res.physicalTempK).toBe(300);
    expect(v2Res.toleranceConfig).toBeNull();

    const v3Json = exportMatchingDesignV3Json({
      candidate,
      componentModels: modelMap,
      physicalTempK: 305,
      toleranceConfig: tolCfg,
    });
    const parsedV3 = JSON.parse(v3Json) as Record<string, unknown>;
    expect(parsedV3.schema).toBe('mogedlab-matching-design/v3');
    // Must not persist Monte Carlo result arrays
    expect(parsedV3.results).toBeUndefined();
    expect(parsedV3.samples).toBeUndefined();

    const v3Res = importMatchingDesignV1V2V3Json(v3Json);
    expect(v3Res.ok).toBe(true);
    expect(v3Res.schemaVersion).toBe('v3');
    expect(v3Res.physicalTempK).toBe(305);
    expect(v3Res.toleranceConfig?.sampleCount).toBe(50);

    // Invalid v3 tolerance config is rejected cleanly
    const badV3 = JSON.stringify({
      ...parsedV3,
      toleranceConfig: { ...tolCfg, sampleCount: 999999 },
    });
    expect(importMatchingDesignV1V2V3Json(badV3).ok).toBe(false);
  });

  it('includes tolerance, E-series, statistics, worst-case, sensitivity, and yield in CSV and HTML reports', () => {
    const { candidate, sweepConfig } = makeTestLNetwork();
    const modelMap = makeNonIdealMap(candidate);
    const cfg = createDefaultToleranceConfig(candidate, { defaultPercent: 5, sampleCount: 40, seed: 101 });
    const cfgWithESeries: ToleranceAnalysisConfig = {
      ...cfg,
      entries: cfg.entries.map((e, i) =>
        i === 0 ? { ...e, eSeriesSelection: 'E24', usePreferredAsCenter: false } : e
      ),
    };
    const tolRes = runToleranceAnalysis({ candidate, sweepConfig, modelMap, config: cfgWithESeries });
    const matchingReport = buildMatchingReportData({
      candidate,
      toleranceReport: tolRes.reportSummary,
    });

    const ds = matchingCandidateToTwoPortDataset(candidate, [candidate.centerFrequencyHz]);
    const report = buildTwoPortStandaloneReport({
      label: 'Tolerance Test Report',
      mode: 'single',
      referenceImpedanceOhm: 50,
      sweepConfig: { startHz: 1e9, stopHz: 1e9, points: 1, spacing: 'linear' },
      selectedIndex: 0,
      activeDataset: ds,
      cascadeStages: [],
      warnings: [],
      assumptions: [],
      matchingSynthesis: matchingReport,
    });

    const csv = formatEngineeringReportCsv(report);
    const html = formatEngineeringReportHtml(report);

    expect(csv).toContain('Tolerance Analysis Summary');
    expect(csv).toContain('E-Series Preferred Value');
    expect(csv).toContain('Tolerance Statistic');
    expect(csv).toContain('Tolerance Worst-Case');
    expect(csv).toContain('Tolerance Yield Criterion');
    expect(csv).toContain('Seed=101');

    expect(html).toContain('Tolerance, Sensitivity &amp; Manufacturing Yield Analysis');
    expect(html).toContain('Estimated Yield:');
    expect(html).toContain('Worst-Case Strategy:');
    expect(html).toContain('Tolerance Limitations:');
  });
});
