import type {
  BenchmarkScalarMetricResult,
  NumericalToleranceSpec,
  VerificationBenchmarkResult,
  VerificationDomain,
  VerificationStatus,
  VerificationSuiteId,
  VerificationSuiteResult,
} from '../../../types/virtualLabVerification';
import { complex, evaluateRfNetwork } from '../complexImpedance';
import { analyzeTransmissionLine } from '../transmissionLine';
import { abcdToS } from '../sParameters';
import { analyzeTwoPortStabilityPoint } from '../stabilityAnalysis';
import { computeTransducerPowerGain } from '../gainAnalysis';
import {
  buildNoiseParameterDataset,
  noiseFactorToFigureDb,
  validateAndBuildNoiseRecord,
} from '../noiseParameters';
import { analyzeCascadedNoise, buildPassiveNoiseWaveCovariance } from '../cascadedNoiseAnalysis';
import { buildTwoPortDataset } from '../sParameters';
import { synthesizeMatchingNetworks } from '../matchingSynthesis';
import { compareScalar, refC, refMag } from './referenceMath';
import {
  refParallelRlcImpedance,
  refReflectionCoeff,
  refReturnLossDb,
  refSeriesRlcImpedance,
  refVswr,
} from './referenceImpedance';
import {
  refBetaRadPerM,
  refLossyLineInputImpedance,
  refQuarterWaveZin,
  REF_SPEED_OF_LIGHT,
} from './referenceTransmissionLine';
import {
  refAbcdToS,
  refSeriesAbcd,
  refShuntAbcd,
  refStabilityFactors,
  refTransducerGainLinear,
} from './referenceTwoPort';
import {
  refDbToLinear,
  refLinearToDb,
  refMatchedAttenuatorNoiseFactor,
  refMatchedFriisFactor,
} from './referenceNoise';
import { refSynthesizeLSection } from './referenceMatching';
import { BENCHMARK_CATALOG, TOLERANCES, type BenchmarkDescriptor } from './referenceCases';
import {
  runCrossModuleConsistencyChecks,
  runNumericalStabilityChecks,
} from './crossValidation';
import {
  MOGEDLAB_APP_VERSION,
  VERIFICATION_REPORT_SCHEMA_V1,
} from './verificationRecords';

/**
 * Pure TypeScript orchestrator for the MogedLab RF Analysis Verification,
 * Validation, and Reproducible Benchmark Suite.
 *
 * Strictly separates:
 * - 'independent-reference' (zero circular imports)
 * - 'cross-module-consistency' (internal equivalence)
 * - 'numerical-stability' (boundary & non-finite rejection)
 */

function getDescriptor(id: string): BenchmarkDescriptor {
  const found = BENCHMARK_CATALOG.find((d) => d.id === id);
  if (!found) throw new Error(`Unknown benchmark descriptor "${id}".`);
  return found;
}

function makeMetric(
  metric: string,
  unit: string,
  actual: number | null | undefined,
  expected: number | null | undefined,
  tolerance: NumericalToleranceSpec,
  note?: string
): BenchmarkScalarMetricResult {
  const ev = compareScalar(actual, expected, tolerance);
  return {
    metric,
    unit,
    actual: ev.actual,
    expected: ev.expected,
    absError: ev.absError,
    relError: ev.relError,
    tolerance,
    status: ev.status,
    note: note ?? ev.message,
  };
}

function finalizeResult(
  id: string,
  inputSummary: string,
  metrics: readonly BenchmarkScalarMetricResult[],
  diagnostics: readonly string[] = []
): VerificationBenchmarkResult {
  const desc = getDescriptor(id);
  let status: VerificationStatus = 'pass';
  if (metrics.length === 0) status = 'unavailable';
  else if (metrics.some((m) => m.status === 'fail')) status = 'fail';
  else if (metrics.some((m) => m.status === 'unavailable')) status = 'unavailable';
  return {
    id: desc.id,
    domain: desc.domain,
    methodKind: desc.methodKind,
    title: desc.title,
    description: desc.description,
    inputSummary,
    derivation: desc.derivation,
    assumptions: desc.assumptions,
    implementationVersion: desc.implementationVersion,
    seed: desc.seed,
    status,
    metrics,
    diagnostics,
  };
}

export function runIndependentReferenceChecks(): VerificationBenchmarkResult[] {
  const results: VerificationBenchmarkResult[] = [];
  const z0 = 50;

  // 1. Series RLC at 100 MHz
  {
    const f = 100e6;
    const zRef = refSeriesRlcImpedance(50, 100e-9, 20e-12, f);
    const gRef = refReflectionCoeff(zRef, z0);
    const rlRef = refReturnLossDb(gRef);
    const vswrRef = refVswr(gRef);

    const net = evaluateRfNetwork(
      {
        topology: 'series',
        referenceImpedance: complex(z0, 0),
        elements: [
          { id: 'r', kind: 'resistor', label: 'R', resistanceOhm: 50 },
          { id: 'l', kind: 'inductor', label: 'L', inductanceH: 100e-9 },
          { id: 'c', kind: 'capacitor', label: 'C', capacitanceF: 20e-12 },
        ],
      },
      f
    );
    const zAct = net.ok && net.value ? net.value : null;
    const gAct = zAct ? refReflectionCoeff(refC(zAct.re, zAct.im), z0) : null;

    results.push(
      finalizeResult('IMP-SERIES-RLC-01', 'R=50 Ω, L=100 nH, C=20 pF at 100 MHz, Z0=50 Ω', [
        makeMetric('Re(Z)', 'Ω', zAct?.re, zRef.re, TOLERANCES.impedanceOhm),
        makeMetric('Im(Z)', 'Ω', zAct?.im, zRef.im, TOLERANCES.impedanceOhm),
        makeMetric('|Γ|', '1', gAct ? refMag(gAct) : null, refMag(gRef), TOLERANCES.reflection),
        makeMetric('Return Loss', 'dB', gAct ? refReturnLossDb(gAct) : null, rlRef, TOLERANCES.decibels),
        makeMetric('VSWR', '1', gAct ? refVswr(gAct) : null, vswrRef, TOLERANCES.vswr),
      ])
    );
  }

  // 2. Parallel RLC at exact resonance
  {
    const lH = 100e-9;
    const cF = 25e-12;
    const f0 = 1 / (2 * Math.PI * Math.sqrt(lH * cF));
    const zRef = refParallelRlcImpedance(50, lH, cF, f0);
    const net = evaluateRfNetwork(
      {
        topology: 'parallel',
        referenceImpedance: complex(z0, 0),
        elements: [
          { id: 'r', kind: 'resistor', label: 'R', resistanceOhm: 50 },
          { id: 'l', kind: 'inductor', label: 'L', inductanceH: 100e-9 },
          { id: 'c', kind: 'capacitor', label: 'C', capacitanceF: 25e-12 },
        ],
      },
      f0
    );
    const zAct = net.ok && net.value ? net.value : null;
    results.push(
      finalizeResult('IMP-PARALLEL-RLC-RES-01', `R=50 Ω, L=100 nH, C=25 pF at f0=${(f0 / 1e6).toFixed(3)} MHz`, [
        makeMetric('Re(Z)', 'Ω', zAct?.re, zRef.re, TOLERANCES.impedanceOhm),
        makeMetric('Im(Z)', 'Ω', zAct?.im, zRef.im, TOLERANCES.impedanceOhm),
      ])
    );
  }

  // 3. Lossless quarter-wave transformer
  {
    const f = 1e9;
    const lambda = REF_SPEED_OF_LIGHT / f;
    const zInRef = refQuarterWaveZin(50, refC(100, 0));
    const tl = analyzeTransmissionLine({
      mode: 'lossless',
      characteristicImpedance: complex(50, 0),
      lengthM: lambda / 4,
      frequencyHz: f,
      velocityInputMode: 'velocity-factor',
      velocityFactor: 1,
      phaseVelocityMPerS: REF_SPEED_OF_LIGHT,
      attenuationValue: 0,
      attenuationUnit: 'np-per-m',
      loadImpedance: complex(100, 0),
    });
    results.push(
      finalizeResult('TL-QW-TRANSFORM-01', 'Z0=50 Ω, Z_L=100 Ω, l=λ/4 at 1 GHz', [
        makeMetric('Re(Z_in)', 'Ω', tl.inputImpedance?.re, zInRef.re, TOLERANCES.impedanceOhm),
        makeMetric('Im(Z_in)', 'Ω', tl.inputImpedance?.im, zInRef.im, TOLERANCES.impedanceOhm),
      ])
    );
  }

  // 4. Lossy transmission line input impedance
  {
    const f = 2e9;
    const alpha = 0.25;
    const vf = 0.68;
    const lengthM = 0.15;
    const beta = refBetaRadPerM(f, vf);
    const zInRef = refLossyLineInputImpedance(
      refC(50, 0),
      refC(120, -40),
      refC(alpha, beta),
      lengthM
    );
    const tl = analyzeTransmissionLine({
      mode: 'lossy',
      characteristicImpedance: complex(50, 0),
      lengthM,
      frequencyHz: f,
      velocityInputMode: 'velocity-factor',
      velocityFactor: vf,
      phaseVelocityMPerS: vf * REF_SPEED_OF_LIGHT,
      attenuationValue: alpha,
      attenuationUnit: 'np-per-m',
      loadImpedance: complex(120, -40),
    });
    results.push(
      finalizeResult('TL-LOSSY-LINE-01', 'Z0=50 Ω, α=0.25 Np/m, vf=0.68, l=0.15 m, Z_L=120−j40 Ω at 2 GHz', [
        makeMetric('Re(Z_in)', 'Ω', tl.inputImpedance?.re, zInRef.re, TOLERANCES.impedanceOhm),
        makeMetric('Im(Z_in)', 'Ω', tl.inputImpedance?.im, zInRef.im, TOLERANCES.impedanceOhm),
      ])
    );
  }

  // 5. Series 50 Ω resistor two-port S-parameters
  {
    const sRef = refAbcdToS(refSeriesAbcd(refC(50, 0)), z0);
    const sRes = abcdToS(
      { a: complex(1, 0), b: complex(50, 0), c: complex(0, 0), d: complex(1, 0) },
      z0
    );
    const sAct = sRes.ok ? sRes.value : null;
    results.push(
      finalizeResult('TP-SERIES-RES-01', 'Series R=50 Ω in Z0=50 Ω system', [
        makeMetric('S11.re', '1', sAct?.s11.re, sRef.s11.re, TOLERANCES.exactDouble),
        makeMetric('S21.re', '1', sAct?.s21.re, sRef.s21.re, TOLERANCES.exactDouble),
        makeMetric('S12.re', '1', sAct?.s12.re, sRef.s12.re, TOLERANCES.exactDouble),
        makeMetric('S22.re', '1', sAct?.s22.re, sRef.s22.re, TOLERANCES.exactDouble),
      ])
    );
  }

  // 6. Shunt 50 Ω resistor two-port S-parameters
  {
    const sRef = refAbcdToS(refShuntAbcd(refC(1 / 50, 0)), z0);
    const sRes = abcdToS(
      { a: complex(1, 0), b: complex(0, 0), c: complex(1 / 50, 0), d: complex(1, 0) },
      z0
    );
    const sAct = sRes.ok ? sRes.value : null;
    results.push(
      finalizeResult('TP-SHUNT-RES-01', 'Shunt R=50 Ω (Y=0.02 S) in Z0=50 Ω system', [
        makeMetric('S11.re', '1', sAct?.s11.re, sRef.s11.re, TOLERANCES.exactDouble),
        makeMetric('S21.re', '1', sAct?.s21.re, sRef.s21.re, TOLERANCES.exactDouble),
        makeMetric('S12.re', '1', sAct?.s12.re, sRef.s12.re, TOLERANCES.exactDouble),
        makeMetric('S22.re', '1', sAct?.s22.re, sRef.s22.re, TOLERANCES.exactDouble),
      ])
    );
  }

  // 7. Stability factors (Δ, K, μ, μ′)
  {
    const s = {
      s11: complex(0.3, -0.2),
      s12: complex(0.05, 0.02),
      s21: complex(2.8, 0.6),
      s22: complex(0.25, 0.15),
    };
    const refStab = refStabilityFactors(s);
    const actStab = analyzeTwoPortStabilityPoint(1e9, s);
    results.push(
      finalizeResult('STB-ROLLET-MU-01', 'Active two-port at 1 GHz', [
        makeMetric('|Δ|', '1', actStab.deltaMag, refStab.deltaMag, TOLERANCES.twoPortCascade),
        makeMetric('Rollet K', '1', actStab.k, refStab.k, TOLERANCES.twoPortCascade),
        makeMetric('Edwards–Sinsky μ', '1', actStab.mu, refStab.mu, TOLERANCES.twoPortCascade),
        makeMetric('Edwards–Sinsky μ′', '1', actStab.muPrime, refStab.muPrime, TOLERANCES.twoPortCascade),
      ])
    );
  }

  // 8. Transducer power gain G_T
  {
    const s = {
      s11: complex(0.25, -0.1),
      s12: complex(0.04, 0.01),
      s21: complex(3.1, -0.4),
      s22: complex(0.2, 0.15),
    };
    const gS = complex(0.3, 0.2);
    const gL = complex(-0.2, 0.25);
    const refGt = refTransducerGainLinear(s, gS, gL);
    const actGt = computeTransducerPowerGain(s, gS, gL);
    results.push(
      finalizeResult('GAIN-TRANSDUCER-01', 'Active two-port, Γ_S=0.3+j0.2, Γ_L=−0.2+j0.25', [
        makeMetric('G_T (linear)', 'lin', actGt.linear, refGt, TOLERANCES.twoPortCascade),
        makeMetric('G_T (dB)', 'dB', actGt.db, refLinearToDb(refGt), TOLERANCES.decibels),
      ])
    );
  }

  // 9. Passive matched attenuator thermal noise (290 K & 350 K)
  {
    const lossDb = 6;
    const lossLin = refDbToLinear(lossDb);
    const s21 = 1 / Math.sqrt(lossLin);
    const sAtt = {
      s11: complex(0, 0),
      s12: complex(s21, 0),
      s21: complex(s21, 0),
      s22: complex(0, 0),
    };
    const cov290 = buildPassiveNoiseWaveCovariance(sAtt, 290, 290);
    const cov350 = buildPassiveNoiseWaveCovariance(sAtt, 350, 290);
    // For matched attenuator, F = 1 + c22 / |S21|^2
    const fAct290 = 1 + cov290.c22.re / (s21 * s21);
    const fAct350 = 1 + cov350.c22.re / (s21 * s21);
    const fRef290 = refMatchedAttenuatorNoiseFactor(lossLin, 290, 290);
    const fRef350 = refMatchedAttenuatorNoiseFactor(lossLin, 350, 290);
    results.push(
      finalizeResult('NOISE-ATTEN-01', 'Matched 6 dB attenuator at T=290 K and T=350 K (T0=290 K)', [
        makeMetric('F at 290 K', 'lin', fAct290, fRef290, TOLERANCES.noiseFactor),
        makeMetric('NF at 290 K', 'dB', fAct290 ? noiseFactorToFigureDb(fAct290) : null, lossDb, TOLERANCES.decibels),
        makeMetric('F at 350 K', 'lin', fAct350, fRef350, TOLERANCES.noiseFactor),
      ])
    );
  }

  // 10. Classical 3-stage matched Friis cascade
  {
    const f = 1e9;
    const specs = [
      { id: 's1', name: 'LNA', gDb: 15, nfDb: 1.0 },
      { id: 's2', name: 'Filter', gDb: -2, nfDb: 2.0 },
      { id: 's3', name: 'IF Amp', gDb: 20, nfDb: 5.0 },
    ];
    const refF = refMatchedFriisFactor(
      specs.map((sp) => ({
        noiseFactorLin: refDbToLinear(sp.nfDb),
        availableGainLin: refDbToLinear(sp.gDb),
      }))
    );
    const stages = specs.map((sp) => {
      const s21 = Math.sqrt(refDbToLinear(sp.gDb));
      const sDataset = buildTwoPortDataset({
        id: `${sp.id}-s`,
        name: sp.name,
        description: 'Matched unilateral stage',
        referenceImpedanceOhm: 50,
        sourceKind: 'ideal-model',
        equationsNote: 'Matched unilateral',
        rawPoints: [{ frequencyHz: f, sParams: { s11: complex(0, 0), s12: complex(0, 0), s21: complex(s21, 0), s22: complex(0, 0) } }],
      });
      const fMinLin = refDbToLinear(sp.nfDb);
      const rnOhm = Math.max(25, ((fMinLin - 1) / (4 * (1 / 50))) * 1.2);
      const nr = validateAndBuildNoiseRecord({
        frequencyHz: f,
        fMinMode: 'db',
        fMinValue: sp.nfDb,
        gammaOptMode: 'cartesian',
        gammaOptA: 0,
        gammaOptB: 0,
        rnOhm,
        referenceImpedanceOhm: 50,
      });
      const noiseDataset = buildNoiseParameterDataset({
        id: `${sp.id}-n`,
        name: `${sp.name} Noise`,
        sourceKind: 'manual',
        records: nr.ok ? [nr.record] : [],
      });
      return { id: sp.id, name: sp.name, sParameterDataset: sDataset, noiseDataset };
    });
    const cas = analyzeCascadedNoise({
      stages,
      referenceImpedanceOhm: 50,
      sourceGamma: complex(0, 0),
      loadGamma: complex(0, 0),
      referenceTempK: 290,
    });
    const pt = cas.ok ? cas.points[0] : null;
    results.push(
      finalizeResult('NOISE-FRIIS-01', 'LNA(15dB/1dB) + Filter(-2dB/2dB) + Amp(20dB/5dB)', [
        makeMetric('Total F', 'lin', pt?.totalNoiseFactor, refF, TOLERANCES.noiseFactor),
        makeMetric('Total NF', 'dB', pt?.totalNoiseFigureDb, refLinearToDb(refF), TOLERANCES.decibels),
      ])
    );
  }

  // 11. Ideal L-section matching synthesis (50 Ω → 200 Ω at 1 GHz)
  {
    const f = 1e9;
    const refLp = refSynthesizeLSection(50, 200, f, 'low-pass');
    const syn = synthesizeMatchingNetworks({
      sourceImpedance: complex(50, 0),
      loadImpedance: complex(200, 0),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: f,
      topologyFilter: 'l',
    });
    const lpCand = syn.candidates.find((c) => c.responseKind === 'lowpass');
    const actL = lpCand?.elements.find((e) => e.kind === 'series-l' || e.kind === 'shunt-l')?.inductanceH ?? null;
    const actC = lpCand?.elements.find((e) => e.kind === 'series-c' || e.kind === 'shunt-c')?.capacitanceF ?? null;
    results.push(
      finalizeResult('MATCH-L-SEC-01', 'R_S=50 Ω → R_L=200 Ω low-pass L-section at 1 GHz', [
        makeMetric('Loaded Q', '1', lpCand?.loadedQ, refLp.qFactor, TOLERANCES.matchingElement),
        makeMetric('Series L', 'H', actL, refLp.seriesValue, TOLERANCES.matchingElement),
        makeMetric('Shunt C', 'F', actC, refLp.shuntValue, TOLERANCES.matchingElement),
      ])
    );
  }

  return results;
}

export interface RunVerificationSuiteOptions {
  readonly suiteId?: VerificationSuiteId;
  readonly domainFilter?: VerificationDomain | 'all';
}

export function runVerificationSuite(
  options: RunVerificationSuiteOptions = {}
): VerificationSuiteResult {
  const suiteId: VerificationSuiteId = options.suiteId ?? 'all';
  const domainFilter: VerificationDomain | 'all' = options.domainFilter ?? 'all';

  let collected: VerificationBenchmarkResult[] = [];
  if (suiteId === 'all' || suiteId === 'independent-references') {
    collected = collected.concat(runIndependentReferenceChecks());
  }
  if (suiteId === 'all' || suiteId === 'cross-module-consistency') {
    collected = collected.concat(runCrossModuleConsistencyChecks());
  }
  if (suiteId === 'all' || suiteId === 'numerical-stability') {
    collected = collected.concat(runNumericalStabilityChecks());
  }

  const filtered =
    domainFilter === 'all'
      ? collected
      : collected.filter((r) => r.domain === domainFilter);

  const passCount = filtered.filter((r) => r.status === 'pass').length;
  const failCount = filtered.filter((r) => r.status === 'fail').length;
  const unavailableCount = filtered.filter((r) => r.status === 'unavailable').length;

  return {
    reportId: `verify-${suiteId}-${Date.now().toString(36)}`,
    generatedAtIso: new Date().toISOString(),
    applicationVersion: MOGEDLAB_APP_VERSION,
    schemaVersion: VERIFICATION_REPORT_SCHEMA_V1,
    suiteId,
    domainFilter,
    totalCount: filtered.length,
    passCount,
    failCount,
    unavailableCount,
    results: filtered,
    assumptions: [
      'IEEE standard reference noise temperature T0 = 290 K.',
      'Strictly positive real reference impedance Z0 > 0 Ω for S-parameters.',
      'Equal-port ABCD cascade ordering T_total = T1 · T2 · … · Tn (source → load).',
      'Deterministic seeded PRNG for stochastic consistency checks.',
    ],
    limitations: [
      'Independent reference modules verify mathematical agreement with analytical formulas only; they do not represent laboratory hardware measurements or external certification.',
      'Cross-module consistency tests verify internal equivalence between production modules and are never classified as independent validation.',
      'Unavailable metrics or missing data are explicitly reported as unavailable and never counted as passing.',
    ],
  };
}
