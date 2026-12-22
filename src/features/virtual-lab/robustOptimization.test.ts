// @ts-expect-error bun:test types are provided by the Bun runtime
import { describe, expect, it } from 'bun:test';
import type { MatchingElementModelMap } from '../../types/virtualLabComponentModels';
import type { MatchingNetworkCandidate, MatchingSweepConfig } from '../../types/virtualLabMatching';
import type { RobustOptimizationConfig } from '../../types/virtualLabRobustOptimization';
import { complex } from './complexImpedance';
import { createDefaultNonIdealModelForElement } from './componentModels';
import {
  createDefaultEnvironmentalConfig,
  createEducationalTempModelsForCandidate,
  exportMatchingDesignV4Json,
} from './environmentalRobustness';
import { exportMatchingDesignV2Json } from './lossAwareMatching';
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
  createDefaultToleranceConfig,
  exportMatchingDesignV3Json,
} from './toleranceAnalysis';
import {
  applyDecisionVariablesToCandidate,
  createDefaultRobustOptimizationConfig,
  exportMatchingDesignV5Json,
  importMatchingDesignV1V2V3V4V5Json,
  runRobustOptimization,
  validateRobustOptimizationConfig,
} from './robustOptimization';

function makeTestLNetwork(): {
  candidate: MatchingNetworkCandidate;
  sweepConfig: MatchingSweepConfig;
  modelMap: MatchingElementModelMap;
} {
  const synth = synthesizeMatchingNetworks({
    sourceImpedance: complex(50, 0),
    loadImpedance: complex(125, -40),
    referenceImpedanceOhm: 50,
    centerFrequencyHz: 1e9,
    topologyFilter: 'l-shunt-first',
  });
  expect(synth.ok).toBe(true);
  const candidate = synth.candidates[0];
  const sweepConfig: MatchingSweepConfig = {
    startHz: 0.8e9,
    stopHz: 1.2e9,
    points: 11,
    spacing: 'linear',
    centerFrequencyHz: 1e9,
    targetReturnLossDb: 12,
  };
  const modelMap: Record<string, ReturnType<typeof createDefaultNonIdealModelForElement>> = {};
  for (const el of candidate.elements) {
    modelMap[el.id] = createDefaultNonIdealModelForElement(el, candidate.centerFrequencyHz);
  }
  return { candidate, sweepConfig, modelMap };
}

describe('Robust optimization configuration validation', () => {
  it('accepts default config and rejects invalid bounds, weights, and budgets', () => {
    const { candidate, sweepConfig } = makeTestLNetwork();
    const def = createDefaultRobustOptimizationConfig(candidate, sweepConfig);
    expect(validateRobustOptimizationConfig(def, candidate).ok).toBe(true);

    // Inverted bounds
    const badBounds: RobustOptimizationConfig = {
      ...def,
      variables: def.variables.map((v, i) =>
        i === 0 ? { ...v, lowerBound: v.upperBound * 2 } : v
      ),
    };
    expect(validateRobustOptimizationConfig(badBounds, candidate).ok).toBe(false);

    // All-zero weights in weighted multi-objective
    const zeroW: RobustOptimizationConfig = {
      ...def,
      objectiveKind: 'weighted-multi-objective',
      weights: {
        reflection: 0,
        transducerGain: 0,
        insertionLoss: 0,
        bandwidth: 0,
        noiseFigure: 0,
        yield: 0,
      },
    };
    expect(validateRobustOptimizationConfig(zeroW, candidate).ok).toBe(false);

    // Yield objective without tolerance/combined scenario
    const badYield: RobustOptimizationConfig = {
      ...def,
      scenarioMode: 'frequency',
      objectiveKind: 'max-manufacturing-yield',
    };
    expect(validateRobustOptimizationConfig(badYield, candidate).ok).toBe(false);

    // Excessive eval budget
    const badBudget: RobustOptimizationConfig = {
      ...def,
      budget: { ...def.budget, maxEvaluations: 99999 },
    };
    expect(validateRobustOptimizationConfig(badBudget, candidate).ok).toBe(false);

    // No enabled variables
    const noneEnabled: RobustOptimizationConfig = {
      ...def,
      variables: def.variables.map((v) => ({ ...v, enabled: false })),
    };
    expect(validateRobustOptimizationConfig(noneEnabled, candidate).ok).toBe(false);
  });

  it('rejects E-series preferred values on non-L/C/R parameters and invalid normalization scales', () => {
    const synth = synthesizeMatchingNetworks({
      sourceImpedance: complex(50, 0),
      loadImpedance: complex(100, 0),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: 1e9,
      topologyFilter: 'shunt-stub-open',
    });
    expect(synth.ok).toBe(true);
    const stubCand = synth.candidates[0];
    const cfg = createDefaultRobustOptimizationConfig(stubCand);

    const badESeries: RobustOptimizationConfig = {
      ...cfg,
      variables: cfg.variables.map((v) =>
        v.field === 'electricalLengthDeg' ? { ...v, preferredSeries: 'E24' } : v
      ),
    };
    expect(validateRobustOptimizationConfig(badESeries, stubCand).ok).toBe(false);

    const badNorm: RobustOptimizationConfig = {
      ...cfg,
      normalization: { ...cfg.normalization, returnLossScaleDb: 0 },
    };
    expect(validateRobustOptimizationConfig(badNorm, stubCand).ok).toBe(false);
  });
});

describe('Deterministic bounded search, bounds enforcement & best-feasible preservation', () => {
  it('reproduces identical optimization results for fixed seeds across runs', () => {
    const { candidate, sweepConfig, modelMap } = makeTestLNetwork();
    const cfg: RobustOptimizationConfig = {
      ...createDefaultRobustOptimizationConfig(candidate, sweepConfig),
      algorithm: 'multi-start-coordinate',
      budget: {
        ...createDefaultRobustOptimizationConfig(candidate, sweepConfig).budget,
        maxEvaluations: 28,
        maxIterations: 8,
        seed: 1234,
      },
      constraints: [
        {
          id: 'rl',
          label: 'Worst RL',
          metric: 'returnLossDb',
          operator: 'gte',
          threshold: 1,
          unit: 'dB',
          enabled: true,
        },
      ],
    };

    const a = runRobustOptimization({ candidate, sweepConfig, modelMap, config: cfg });
    const b = runRobustOptimization({ candidate, sweepConfig, modelMap, config: cfg });
    expect(a.ok).toBe(true);
    expect(b.ok).toBe(true);
    expect(a.evaluationsPerformed).toBe(b.evaluationsPerformed);
    expect(a.bestFeasibleEvaluation?.objectiveScore).toBe(b.bestFeasibleEvaluation?.objectiveScore);
    expect(a.terminationReason).toBe(b.terminationReason);
    expect(a.isGlobalOptimumGuaranteed).toBe(false);
  });

  it('enforces variable bounds strictly and preserves best feasible candidate without mutation', () => {
    const { candidate, sweepConfig, modelMap } = makeTestLNetwork();
    const origEls = candidate.elements.map((e) => ({ ...e }));
    const cfg = createDefaultRobustOptimizationConfig(candidate, sweepConfig);

    // Apply out-of-bounds value -> clamped strictly to configured bounds
    const clampedCand = applyDecisionVariablesToCandidate(candidate, cfg.variables, {
      [cfg.variables[0].id]: cfg.variables[0].upperBound * 100,
    });
    const firstVar = cfg.variables[0];
    expect(clampedCand.elements[0][firstVar.field]).toBeCloseTo(firstVar.upperBound, 15);
    // Original candidate never mutated
    expect(candidate.elements).toEqual(origEls);

    const runCfg: RobustOptimizationConfig = {
      ...cfg,
      budget: { ...cfg.budget, maxEvaluations: 20, maxIterations: 6 },
      constraints: [
        {
          id: 'rl',
          label: 'Worst RL',
          metric: 'returnLossDb',
          operator: 'gte',
          threshold: 1,
          unit: 'dB',
          enabled: true,
        },
      ],
    };
    const res = runRobustOptimization({ candidate, sweepConfig, modelMap, config: runCfg });
    expect(res.ok).toBe(true);
    expect(res.bestFeasibleEvaluation).not.toBeNull();
    // Best feasible score must be <= original feasible score when original is feasible
    if (res.originalEvaluation?.feasible) {
      expect(res.bestFeasibleEvaluation!.objectiveScore!).toBeLessThanOrEqual(
        res.originalEvaluation.objectiveScore! + 1e-9
      );
    }
    expect(candidate.elements).toEqual(origEls);
  });

  it('reports no-feasible-candidate when constraints are unsatisfiable and supports cancellation', () => {
    const { candidate, sweepConfig, modelMap } = makeTestLNetwork();
    const base = createDefaultRobustOptimizationConfig(candidate, sweepConfig);

    const infeasibleCfg: RobustOptimizationConfig = {
      ...base,
      budget: { ...base.budget, maxEvaluations: 12, maxIterations: 4 },
      constraints: [
        {
          id: 'rl-impossible',
          label: 'Impossible RL',
          metric: 'returnLossDb',
          operator: 'gte',
          threshold: 95,
          unit: 'dB',
          enabled: true,
        },
      ],
    };
    const infRes = runRobustOptimization({ candidate, sweepConfig, modelMap, config: infeasibleCfg });
    expect(infRes.ok).toBe(true);
    expect(infRes.bestFeasibleEvaluation).toBeNull();
    expect(infRes.terminationReason).toBe('no-feasible-candidate');

    // Immediate cancellation
    const cancelRes = runRobustOptimization({
      candidate,
      sweepConfig,
      modelMap,
      config: base,
      shouldCancel: () => true,
    });
    expect(cancelRes.ok).toBe(true);
    expect(cancelRes.terminationReason).toBe('cancelled');
  });
});

describe('Multi-condition RF evaluation, objectives, noise accounting & preferred values', () => {
  it('supports environmental, tolerance, and combined scenarios with thermal noise accounting respected', () => {
    const { candidate, sweepConfig, modelMap } = makeTestLNetwork();
    const tolCfg = createDefaultToleranceConfig(candidate, { targetReturnLossDb: 10 });
    const envCfg = {
      ...createDefaultEnvironmentalConfig(candidate, sweepConfig),
      tempModels: createEducationalTempModelsForCandidate(candidate),
      usingEducationalExampleCoeffs: true,
      grid: {
        ...createDefaultEnvironmentalConfig(candidate, sweepConfig).grid,
        freqPoints: 5,
        tempPoints: 3,
      },
    };
    const base = createDefaultRobustOptimizationConfig(candidate, sweepConfig);

    // Environmental mode with suppressed thermal noise (no double-counting)
    const envRes = runRobustOptimization({
      candidate,
      sweepConfig,
      modelMap,
      envConfig: envCfg,
      noiseAccountingMode: 'equivalent-noise-parameters',
      config: {
        ...base,
        scenarioMode: 'environmental',
        objectiveKind: 'weighted-multi-objective',
        budget: { ...base.budget, maxEvaluations: 8, maxIterations: 3 },
        constraints: [],
      },
    });
    expect(envRes.ok).toBe(true);
    expect(envRes.originalEvaluation?.metrics.worstNoiseFigureDb).toBeNull();
    expect(envRes.originalEvaluation?.metrics.envCompliancePct).not.toBeNull();
    expect(envRes.warnings.some((w) => w.includes('double-counting'))).toBe(true);

    // Tolerance mode maximizing manufacturing yield
    const tolRes = runRobustOptimization({
      candidate,
      sweepConfig,
      modelMap,
      tolConfig: tolCfg,
      config: {
        ...base,
        scenarioMode: 'tolerance',
        objectiveKind: 'max-manufacturing-yield',
        budget: { ...base.budget, maxEvaluations: 6, maxIterations: 2, maxToleranceSamples: 12 },
        constraints: [],
      },
    });
    expect(tolRes.ok).toBe(true);
    expect(tolRes.originalEvaluation?.metrics.manufacturingYieldPct).not.toBeNull();
    expect(tolRes.bestFeasibleEvaluation?.objectiveContributions.some((c) => c.term === 'yield' && c.weight === 1)).toBe(true);

    // Combined mode (f x T x tolerance)
    const combRes = runRobustOptimization({
      candidate,
      sweepConfig,
      modelMap,
      envConfig: envCfg,
      tolConfig: tolCfg,
      config: {
        ...base,
        scenarioMode: 'combined',
        objectiveKind: 'min-worst-insertion-loss',
        budget: {
          ...base.budget,
          maxEvaluations: 5,
          maxIterations: 2,
          maxFreqPoints: 5,
          maxTempPoints: 3,
          maxToleranceSamples: 8,
        },
        constraints: [],
      },
    });
    expect(combRes.ok).toBe(true);
    expect(combRes.originalEvaluation?.metrics.manufacturingYieldPct).not.toBeNull();
    expect(combRes.originalEvaluation?.metrics.envCompliancePct).not.toBeNull();
  });

  it('evaluates E12/E24 preferred-value variant alongside continuous optimized candidate', () => {
    const { candidate, sweepConfig, modelMap } = makeTestLNetwork();
    const base = createDefaultRobustOptimizationConfig(candidate, sweepConfig);
    const prefCfg: RobustOptimizationConfig = {
      ...base,
      evaluatePreferredValues: true,
      variables: base.variables.map((v) =>
        v.field === 'inductanceH'
          ? { ...v, preferredSeries: 'E24' as const }
          : v.field === 'capacitanceF'
            ? { ...v, preferredSeries: 'E12' as const }
            : v
      ),
      budget: { ...base.budget, maxEvaluations: 16, maxIterations: 4 },
      constraints: [],
    };
    const res = runRobustOptimization({ candidate, sweepConfig, modelMap, config: prefCfg });
    expect(res.ok).toBe(true);
    expect(res.preferredCandidateEvaluation).not.toBeNull();
    expect(res.comparison.some((c) => c.role === 'robust-preferred')).toBe(true);
    expect(res.variableDeltas.some((d) => d.preferredValue !== null)).toBe(true);
  });

  it('uses positive return-loss direction (higher RL = lower minimized objective score)', () => {
    const { candidate, sweepConfig, modelMap } = makeTestLNetwork();
    const base = createDefaultRobustOptimizationConfig(candidate, sweepConfig);
    const res = runRobustOptimization({
      candidate,
      sweepConfig,
      modelMap,
      config: {
        ...base,
        scenarioMode: 'nominal',
        objectiveKind: 'min-worst-reflection',
        budget: { ...base.budget, maxEvaluations: 10, maxIterations: 3 },
        constraints: [],
      },
    });
    expect(res.ok).toBe(true);
    const orig = res.originalEvaluation!;
    const rl = orig.metrics.worstReturnLossDb!;
    expect(rl).toBeGreaterThan(0);
    // Score = -RL / returnLossScaleDb
    expect(orig.objectiveScore).toBeCloseTo(-rl / base.normalization.returnLossScaleDb, 5);
  });
});

describe('Persistence (v1/v2/v3/v4/v5) and engineering report integration', () => {
  it('auto-imports v1 through v5 and keeps v5 free of candidate histories and result arrays', () => {
    const { candidate, sweepConfig, modelMap } = makeTestLNetwork();
    const tolCfg = createDefaultToleranceConfig(candidate);
    const envCfg = createDefaultEnvironmentalConfig(candidate, sweepConfig);
    const robCfg = createDefaultRobustOptimizationConfig(candidate, sweepConfig);

    expect(importMatchingDesignV1V2V3V4V5Json(exportMatchingDesignJson(candidate)).schemaVersion).toBe('v1');
    expect(
      importMatchingDesignV1V2V3V4V5Json(
        exportMatchingDesignV2Json({ candidate, componentModels: modelMap })
      ).schemaVersion
    ).toBe('v2');
    expect(
      importMatchingDesignV1V2V3V4V5Json(
        exportMatchingDesignV3Json({ candidate, componentModels: modelMap, toleranceConfig: tolCfg })
      ).schemaVersion
    ).toBe('v3');
    expect(
      importMatchingDesignV1V2V3V4V5Json(
        exportMatchingDesignV4Json({
          candidate,
          componentModels: modelMap,
          toleranceConfig: tolCfg,
          environmentalConfig: envCfg,
        })
      ).schemaVersion
    ).toBe('v4');

    const v5Json = exportMatchingDesignV5Json({
      candidate,
      componentModels: modelMap,
      toleranceConfig: tolCfg,
      environmentalConfig: envCfg,
      robustOptimizationConfig: robCfg,
    });
    const parsed = JSON.parse(v5Json) as Record<string, unknown>;
    expect(parsed.schema).toBe('mogedlab-matching-design/v5');
    expect('history' in parsed).toBe(false);
    expect('comparison' in parsed).toBe(false);
    expect('paretoSample' in parsed).toBe(false);

    const imported = importMatchingDesignV1V2V3V4V5Json(v5Json);
    expect(imported.ok).toBe(true);
    expect(imported.schemaVersion).toBe('v5');
    expect(imported.robustOptimizationConfig).not.toBeNull();

    // Corrupt v5 robustOptimizationConfig must be rejected
    const badV5 = JSON.stringify({
      ...parsed,
      robustOptimizationConfig: { ...robCfg, budget: { ...robCfg.budget, maxEvaluations: -5 } },
    });
    expect(importMatchingDesignV1V2V3V4V5Json(badV5).ok).toBe(false);
  });

  it('includes robust optimization sections in CSV and printable HTML engineering reports', () => {
    const { candidate, sweepConfig, modelMap } = makeTestLNetwork();
    const cfg: RobustOptimizationConfig = {
      ...createDefaultRobustOptimizationConfig(candidate, sweepConfig),
      budget: { ...createDefaultRobustOptimizationConfig(candidate, sweepConfig).budget, maxEvaluations: 12, maxIterations: 3 },
      constraints: [],
    };
    const res = runRobustOptimization({ candidate, sweepConfig, modelMap, config: cfg });
    expect(res.ok).toBe(true);
    expect(res.reportSummary).not.toBeNull();

    const matchingReport = buildMatchingReportData({
      candidate,
      robustOptimizationReport: res.reportSummary,
    });
    const ds = matchingCandidateToTwoPortDataset(candidate, [candidate.centerFrequencyHz]);
    const report = buildTwoPortStandaloneReport({
      label: 'Robust Optimization Report Test',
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

    expect(csv).toContain('Robust Optimization Summary');
    expect(csv).toContain('Robust Opt Variable');
    expect(csv).toContain('Robust Opt Original');
    expect(csv).toContain('Robust Opt Best Feasible');
    expect(csv).toContain('Robust Opt Limitation');

    expect(html).toContain('Robust RF Matching Network Optimization');
    expect(html).toContain('global optimum NOT guaranteed');
    expect(html).toContain('Robust Optimization Limitations:');
  });
});
