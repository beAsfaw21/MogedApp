// @ts-expect-error bun:test types are provided by the Bun runtime
import { describe, expect, it } from 'bun:test';
import type { MatchingElementModelMap } from '../../types/virtualLabComponentModels';
import type { MatchingNetworkCandidate, MatchingSweepConfig } from '../../types/virtualLabMatching';
import type { EnvironmentalRobustnessConfig } from '../../types/virtualLabEnvironmentalRobustness';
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
  createDefaultToleranceConfig,
  createSeededRng,
  exportMatchingDesignV3Json,
} from './toleranceAnalysis';
import {
  MAX_ENV_GRID_CELLS,
  applyLinearTempCoeff,
  buildCombinedCorrelationMatrix,
  buildFrequencyTemperatureGrid,
  celsiusToKelvin,
  createDefaultEnvironmentalConfig,
  createEducationalTempModelsForCandidate,
  drawCorrelatedToleranceVector,
  exportMatchingDesignV4Json,
  importMatchingDesignV1V2V3V4Json,
  runEnvironmentalRobustnessAnalysis,
  validateAndFactorCorrelationMatrix,
} from './environmentalRobustness';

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
    startHz: 0.8e9,
    stopHz: 1.2e9,
    points: 11,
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

describe('Temperature-dependent parameter models', () => {
  it('reproduces reference value at zero coefficient or at reference temperature', () => {
    const r0 = applyLinearTempCoeff(10e-9, 0, 85, 25);
    expect(r0).toBeCloseTo(10e-9, 18);

    const rRef = applyLinearTempCoeff(5e-12, -500, 25, 25);
    expect(rRef).toBeCloseTo(5e-12, 18);
  });

  it('applies positive and negative linear coefficients accurately', () => {
    // 10 nH with +1000 ppm/°C at ΔT = +50 °C -> +5% = 10.5 nH
    const pos = applyLinearTempCoeff(10e-9, 1000, 75, 25);
    expect(pos).toBeCloseTo(10.5e-9, 15);

    // 10 pF with -1000 ppm/°C at ΔT = +50 °C -> -5% = 9.5 pF
    const neg = applyLinearTempCoeff(10e-12, -1000, 75, 25);
    expect(neg).toBeCloseTo(9.5e-12, 18);
  });

  it('evaluates non-positive linear projections faithfully without clamping', () => {
    // -20000 ppm/°C * +60 °C = -1.2 -> factor = -0.2 (non-positive!)
    const bad = applyLinearTempCoeff(10e-9, -20000, 85, 25);
    expect(bad).toBeLessThan(0);

    // Exact zero also un-clamped
    const zero = applyLinearTempCoeff(10e-9, -10000, 125, 25);
    expect(zero).toBeCloseTo(0, 18);
  });

  it('converts Celsius to Kelvin accurately and provides clearly distinct educational defaults', () => {
    expect(celsiusToKelvin(25)).toBeCloseTo(298.15, 6);
    expect(celsiusToKelvin(-273.15)).toBeCloseTo(0, 6);

    const { candidate } = makeTestLNetwork();
    const edu = createEducationalTempModelsForCandidate(candidate);
    expect(Object.keys(edu).length).toBe(candidate.elements.length);
  });
});

describe('Frequency-temperature grid construction & validation', () => {
  it('supports single-point (1x1) grid and exact linear/logarithmic boundaries', () => {
    const { candidate, sweepConfig } = makeTestLNetwork();
    const base = createDefaultEnvironmentalConfig(candidate, sweepConfig);

    const single = buildFrequencyTemperatureGrid({
      ...base.grid,
      freqStartHz: 1e9,
      freqStopHz: 1e9,
      freqPoints: 1,
      tempStartC: 25,
      tempStopC: 25,
      tempPoints: 1,
    });
    expect(single.ok).toBe(true);
    expect(single.frequenciesHz).toEqual([1e9]);
    expect(single.temperaturesC).toEqual([25]);

    const logGrid = buildFrequencyTemperatureGrid({
      ...base.grid,
      freqStartHz: 500e6,
      freqStopHz: 2e9,
      freqPoints: 5,
      freqSpacing: 'logarithmic',
      tempStartC: -40,
      tempStopC: 85,
      tempPoints: 6,
    });
    expect(logGrid.ok).toBe(true);
    expect(logGrid.frequenciesHz.length).toBe(5);
    expect(logGrid.frequenciesHz[0]).toBeCloseTo(500e6, 2);
    expect(logGrid.frequenciesHz[4]).toBeCloseTo(2e9, 2);
    // Midpoint of 500 MHz and 2 GHz on log scale is 1 GHz
    expect(logGrid.frequenciesHz[2]).toBeCloseTo(1e9, 1);
    expect(logGrid.temperaturesC[0]).toBeCloseTo(-40, 6);
    expect(logGrid.temperaturesC[5]).toBeCloseTo(85, 6);
  });

  it('rejects invalid grids (sub-absolute-zero, reversed bounds, excessive cell count)', () => {
    const { candidate, sweepConfig } = makeTestLNetwork();
    const base = createDefaultEnvironmentalConfig(candidate, sweepConfig);

    const subZero = buildFrequencyTemperatureGrid({ ...base.grid, tempStartC: -280 });
    expect(subZero.ok).toBe(false);

    const revFreq = buildFrequencyTemperatureGrid({
      ...base.grid,
      freqStartHz: 2e9,
      freqStopHz: 1e9,
    });
    expect(revFreq.ok).toBe(false);

    const tooLarge = buildFrequencyTemperatureGrid({
      ...base.grid,
      freqPoints: 61,
      tempPoints: 25, // 1525 > MAX_ENV_GRID_CELLS (1000)
    });
    expect(tooLarge.ok).toBe(false);
    expect(MAX_ENV_GRID_CELLS).toBe(1000);
  });
});

describe('Correlation matrix validation, PSD factorization & Gaussian copula sampling', () => {
  it('accepts identity, valid SPD, and singular PSD matrices (ρ = +1, ρ = -1)', () => {
    const id = validateAndFactorCorrelationMatrix([
      [1, 0],
      [0, 1],
    ]);
    expect(id.ok).toBe(true);
    expect(id.isSingularPsd).toBe(false);

    const plusOne = validateAndFactorCorrelationMatrix([
      [1, 1],
      [1, 1],
    ]);
    expect(plusOne.ok).toBe(true);
    expect(plusOne.isSingularPsd).toBe(true);
    expect(plusOne.sqrtFactor).not.toBeNull();

    const minusOne = validateAndFactorCorrelationMatrix([
      [1, -1],
      [-1, 1],
    ]);
    expect(minusOne.ok).toBe(true);
    expect(minusOne.isSingularPsd).toBe(true);
  });

  it('rejects asymmetric, non-unit-diagonal, out-of-bounds, and indefinite matrices', () => {
    expect(
      validateAndFactorCorrelationMatrix([
        [1, 0.5],
        [0.4, 1],
      ]).ok
    ).toBe(false);

    expect(
      validateAndFactorCorrelationMatrix([
        [1.1, 0],
        [0, 1],
      ]).ok
    ).toBe(false);

    expect(
      validateAndFactorCorrelationMatrix([
        [1, 1.2],
        [1.2, 1],
      ]).ok
    ).toBe(false);

    // 3x3 equicorrelation with ρ = -0.8 has min eigenvalue 1 + 2*(-0.8) = -0.6 (indefinite!)
    const indefinite = validateAndFactorCorrelationMatrix([
      [1, -0.8, -0.8],
      [-0.8, 1, -0.8],
      [-0.8, -0.8, 1],
    ]);
    expect(indefinite.ok).toBe(false);
    expect(indefinite.minEigenvalue).not.toBeNull();
    expect(indefinite.minEigenvalue!).toBeLessThan(0);
  });

  it('produces reproducible correlated draws matching ρ = +1 and ρ = -1', () => {
    const tol = {
      id: 'c1',
      elementId: 'e1',
      elementLabel: 'L1',
      target: { kind: 'element' as const, field: 'inductanceH' as const },
      unit: 'H' as const,
      nominalValue: 10e-9,
      tolerance: { mode: 'percentage' as const, percent: 10 },
      distribution: { type: 'uniform' as const },
      enabled: true,
    };
    const tol2 = { ...tol, id: 'c2', elementLabel: 'L2' };
    const entries = [tol, tol2];

    const posMat = buildCombinedCorrelationMatrix(entries, [
      {
        id: 'g-pos',
        name: 'Matched',
        kind: 'matched-array',
        memberEntryIds: ['c1', 'c2'],
        correlationCoefficient: 1,
      },
    ]);
    expect(posMat.ok).toBe(true);
    expect(posMat.sqrtFactor).not.toBeNull();
    const rngA = createSeededRng(777);
    const rngB = createSeededRng(777);
    const drawA = drawCorrelatedToleranceVector(entries, posMat.sqrtFactor!, rngA);
    const drawB = drawCorrelatedToleranceVector(entries, posMat.sqrtFactor!, rngB);
    expect(drawA).toEqual(drawB);
    expect(drawA[0]).toBeCloseTo(drawA[1], 12);

    const negMat = buildCombinedCorrelationMatrix(entries, [
      {
        id: 'g-neg',
        name: 'Anti',
        kind: 'custom',
        memberEntryIds: ['c1', 'c2'],
        correlationCoefficient: -1,
      },
    ]);
    expect(negMat.ok).toBe(true);
    expect(negMat.sqrtFactor).not.toBeNull();
    const drawNeg = drawCorrelatedToleranceVector(entries, negMat.sqrtFactor!, createSeededRng(321));
    // Opposite relative deviation around nominal for symmetric uniform ±10%
    expect(drawNeg[0] - 10e-9).toBeCloseTo(-(drawNeg[1] - 10e-9), 14);
  });
});

describe('Environmental network evaluation & RF engine reuse', () => {
  it('reproduces existing evaluateMatchingNetworkLossAware at zero temp coeffs and single frequency', () => {
    const { candidate, sweepConfig } = makeTestLNetwork();
    const modelMap = makeNonIdealMap(candidate);
    const refTempC = 25;
    const refTempK = celsiusToKelvin(refTempC);

    const baseline = evaluateMatchingNetworkLossAware({
      candidate,
      sweepConfig,
      modelMap,
      physicalTempK: refTempK,
      noiseAccountingMode: 'component-thermal',
    });

    const envCfg: EnvironmentalRobustnessConfig = {
      ...createDefaultEnvironmentalConfig(candidate, sweepConfig),
      grid: {
        freqStartHz: candidate.centerFrequencyHz,
        freqStopHz: candidate.centerFrequencyHz,
        freqPoints: 1,
        freqSpacing: 'linear',
        refFrequencyHz: candidate.centerFrequencyHz,
        tempStartC: refTempC,
        tempStopC: refTempC,
        tempPoints: 1,
        refTempC,
      },
    };

    const res = runEnvironmentalRobustnessAnalysis({
      candidate,
      modelMap,
      config: envCfg,
      noiseAccountingMode: 'component-thermal',
    });
    expect(res.ok).toBe(true);
    expect(res.gridPoints.length).toBe(1);
    const pt = res.gridPoints[0];
    expect(pt.valid).toBe(true);
    expect(baseline.centerPoint).not.toBeNull();
    expect(pt.returnLossDb).toBeCloseTo(baseline.centerPoint!.returnLossDb!, 4);
    expect(pt.insertionLossDb).toBeCloseTo(baseline.centerPoint!.insertionLossDb!, 4);
    expect(pt.noiseFigureDb).toBeCloseTo(baseline.centerPoint!.thermalNoise!.noiseFigureDb!, 4);
  });

  it('changes thermal noise with temperature and suppresses it in equivalent-noise-parameters mode', () => {
    const { candidate, sweepConfig } = makeTestLNetwork();
    const modelMap = makeNonIdealMap(candidate);
    const base = createDefaultEnvironmentalConfig(candidate, sweepConfig);
    const cfg: EnvironmentalRobustnessConfig = {
      ...base,
      grid: {
        ...base.grid,
        freqStartHz: candidate.centerFrequencyHz,
        freqStopHz: candidate.centerFrequencyHz,
        freqPoints: 1,
        tempStartC: -40,
        tempStopC: 125,
        tempPoints: 3,
      },
    };

    const resThermal = runEnvironmentalRobustnessAnalysis({
      candidate,
      modelMap,
      config: cfg,
      noiseAccountingMode: 'component-thermal',
    });
    expect(resThermal.ok).toBe(true);
    const nfCold = resThermal.gridPoints[0].noiseFigureDb!;
    const nfHot = resThermal.gridPoints[2].noiseFigureDb!;
    expect(nfHot).toBeGreaterThan(nfCold);

    const resSuppressed = runEnvironmentalRobustnessAnalysis({
      candidate,
      modelMap,
      config: cfg,
      noiseAccountingMode: 'equivalent-noise-parameters',
    });
    expect(resSuppressed.ok).toBe(true);
    expect(resSuppressed.gridPoints[0].noiseFigureDb).toBeNull();
    expect(resSuppressed.warnings.some((w) => w.includes('double-counting'))).toBe(true);
  });

  it('tracks invalid temperature-evaluated points without clamping or interpolating', () => {
    const { candidate, sweepConfig } = makeTestLNetwork();
    const modelMap = makeNonIdealMap(candidate);
    const base = createDefaultEnvironmentalConfig(candidate, sweepConfig);
    const firstEl = candidate.elements[0];
    const extremeModel =
      firstEl.kind === 'series-l' || firstEl.kind === 'shunt-l'
        ? {
            kind: 'inductor' as const,
            inductanceTempCoeffPpmPerC: -25000,
            esrTempCoeffPpmPerC: 0,
          }
        : {
            kind: 'capacitor' as const,
            capacitanceTempCoeffPpmPerC: -25000,
            esrTempCoeffPpmPerC: 0,
          };

    const cfg: EnvironmentalRobustnessConfig = {
      ...base,
      grid: {
        ...base.grid,
        freqStartHz: candidate.centerFrequencyHz,
        freqStopHz: candidate.centerFrequencyHz,
        freqPoints: 1,
        tempStartC: 25,
        tempStopC: 85,
        tempPoints: 3, // 25, 55, 85 -> at 85 °C, ΔT=60 -> factor = -0.5 (invalid)
      },
      tempModels: {
        ...base.tempModels,
        [firstEl.id]: extremeModel,
      },
    };

    const res = runEnvironmentalRobustnessAnalysis({ candidate, modelMap, config: cfg });
    expect(res.ok).toBe(true);
    expect(res.invalidGridPointCount).toBeGreaterThan(0);
    expect(res.validGridPointCount).toBeLessThan(res.gridPoints.length);
    expect(res.invalidDiagnostics.length).toBeGreaterThan(0);
    expect(res.compliance.invalidGridPoints).toBe(res.invalidGridPointCount);
  });
});

describe('Operating-region compliance vs tolerance-aware yield', () => {
  it('distinguishes deterministic grid compliance from statistical tolerance-aware yield', () => {
    const { candidate, sweepConfig } = makeTestLNetwork();
    const modelMap = makeNonIdealMap(candidate);
    const tolCfg = createDefaultToleranceConfig(candidate, {
      targetReturnLossDb: 12,
    });
    const base = createDefaultEnvironmentalConfig(candidate, sweepConfig);

    // Passing case with modest threshold
    const passCfg: EnvironmentalRobustnessConfig = {
      ...base,
      grid: {
        ...base.grid,
        freqPoints: 5,
        tempPoints: 3,
      },
      criteria: [
        {
          id: 'rl',
          label: 'Return Loss',
          metric: 'returnLossDb',
          operator: 'gte',
          threshold: 5,
          unit: 'dB',
          enabled: true,
        },
      ],
      complianceMode: 'all-valid-points',
      includeToleranceMonteCarlo: true,
      monteCarloSampleCount: 20,
      seed: 42,
    };

    const resPass = runEnvironmentalRobustnessAnalysis({
      candidate,
      modelMap,
      config: passCfg,
      toleranceConfig: tolCfg,
    });
    expect(resPass.ok).toBe(true);
    expect(resPass.compliance.regionCompliant).toBe(true);
    expect(resPass.monteCarloYield).not.toBeNull();
    expect(resPass.monteCarloYield!.executed).toBe(true);
    expect(resPass.monteCarloYield!.validDesigns).toBeGreaterThan(0);

    // Failing strict criterion under all-valid-points vs fraction-threshold
    const failCfg: EnvironmentalRobustnessConfig = {
      ...passCfg,
      includeToleranceMonteCarlo: false,
      criteria: [
        {
          id: 'rl',
          label: 'Return Loss',
          metric: 'returnLossDb',
          operator: 'gte',
          threshold: 60,
          unit: 'dB',
          enabled: true,
        },
      ],
    };
    const resFail = runEnvironmentalRobustnessAnalysis({ candidate, modelMap, config: failCfg });
    expect(resFail.ok).toBe(true);
    expect(resFail.compliance.regionCompliant).toBe(false);
    expect(resFail.compliance.failingGridPoints).toBeGreaterThan(0);
  });
});

describe('Persistence (v1/v2/v3/v4) and CSV/HTML engineering reports', () => {
  it('auto-imports v1, v2, v3, and v4 JSON and keeps v4 free of grid/result arrays', () => {
    const { candidate, sweepConfig } = makeTestLNetwork();
    const modelMap = makeNonIdealMap(candidate);
    const tolCfg = createDefaultToleranceConfig(candidate);
    const envCfg: EnvironmentalRobustnessConfig = {
      ...createDefaultEnvironmentalConfig(candidate, sweepConfig),
      tempModels: createEducationalTempModelsForCandidate(candidate),
      usingEducationalExampleCoeffs: true,
    };

    const v1Json = exportMatchingDesignJson(candidate);
    const v1 = importMatchingDesignV1V2V3V4Json(v1Json);
    expect(v1.ok).toBe(true);
    expect(v1.schemaVersion).toBe('v1');
    expect(v1.environmentalConfig).toBeNull();

    const v2Json = exportMatchingDesignV2Json({ candidate, componentModels: modelMap });
    const v2 = importMatchingDesignV1V2V3V4Json(v2Json);
    expect(v2.ok).toBe(true);
    expect(v2.schemaVersion).toBe('v2');
    expect(v2.environmentalConfig).toBeNull();

    const v3Json = exportMatchingDesignV3Json({
      candidate,
      componentModels: modelMap,
      toleranceConfig: tolCfg,
    });
    const v3 = importMatchingDesignV1V2V3V4Json(v3Json);
    expect(v3.ok).toBe(true);
    expect(v3.schemaVersion).toBe('v3');
    expect(v3.toleranceConfig).not.toBeNull();
    expect(v3.environmentalConfig).toBeNull();

    const v4Json = exportMatchingDesignV4Json({
      candidate,
      componentModels: modelMap,
      toleranceConfig: tolCfg,
      environmentalConfig: envCfg,
    });
    const parsedV4 = JSON.parse(v4Json) as Record<string, unknown>;
    expect(parsedV4.schema).toBe('mogedlab-matching-design/v4');
    // Must NOT persist large grid or Monte Carlo result arrays
    expect('gridPoints' in parsedV4).toBe(false);
    expect('monteCarloYield' in parsedV4).toBe(false);
    expect('results' in parsedV4).toBe(false);

    const v4 = importMatchingDesignV1V2V3V4Json(v4Json);
    expect(v4.ok).toBe(true);
    expect(v4.schemaVersion).toBe('v4');
    expect(v4.environmentalConfig?.usingEducationalExampleCoeffs).toBe(true);

    // Reject corrupted v4 environmentalConfig
    const badV4Json = JSON.stringify({
      ...parsedV4,
      environmentalConfig: {
        ...envCfg,
        grid: { ...envCfg.grid, tempStartC: -500 },
      },
    });
    expect(importMatchingDesignV1V2V3V4Json(badV4Json).ok).toBe(false);
  });

  it('includes environmental sections in CSV and HTML engineering reports', () => {
    const { candidate, sweepConfig } = makeTestLNetwork();
    const modelMap = makeNonIdealMap(candidate);
    const tolCfg = createDefaultToleranceConfig(candidate);
    const envCfg: EnvironmentalRobustnessConfig = {
      ...createDefaultEnvironmentalConfig(candidate, sweepConfig),
      tempModels: createEducationalTempModelsForCandidate(candidate),
      usingEducationalExampleCoeffs: true,
      grid: {
        ...createDefaultEnvironmentalConfig(candidate, sweepConfig).grid,
        freqPoints: 5,
        tempPoints: 3,
      },
      includeToleranceMonteCarlo: true,
      monteCarloSampleCount: 10,
    };

    const envRes = runEnvironmentalRobustnessAnalysis({
      candidate,
      modelMap,
      config: envCfg,
      toleranceConfig: tolCfg,
    });
    expect(envRes.ok).toBe(true);

    const matchingReport = buildMatchingReportData({
      candidate,
      environmentalReport: envRes.reportSummary,
    });
    const ds = matchingCandidateToTwoPortDataset(candidate, [candidate.centerFrequencyHz]);
    const report = buildTwoPortStandaloneReport({
      label: 'Environmental Robustness Test Report',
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

    expect(csv).toContain('Environmental Robustness Summary');
    expect(csv).toContain('Environmental Temp Model');
    expect(csv).toContain('Environmental Worst Point');
    expect(csv).toContain('Environmental Operating-Region Compliance');
    expect(csv).toContain('Environmental Tolerance-Aware Yield');

    expect(html).toContain('Frequency–Temperature Robustness Analysis');
    expect(html).toContain('Operating-Region Compliance (Deterministic Grid):');
    expect(html).toContain('Tolerance-Aware Manufacturing Yield (Statistical, Separate from Grid Compliance):');
    expect(html).toContain('Environmental Limitations:');
  });
});
