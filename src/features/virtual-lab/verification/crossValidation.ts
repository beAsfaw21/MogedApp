import type {
  BenchmarkScalarMetricResult,
  NumericalToleranceSpec,
  VerificationBenchmarkResult,
  VerificationStatus,
} from '../../../types/virtualLabVerification';
import type { ComplexNumber } from '../../../types/virtualLabComplexImpedance';
import type { TwoPortSParameters } from '../../../types/virtualLabSParameters';
import {
  complex,
  complexAdd,
  complexDiv,
  complexMag,
  complexMul,
  complexSub,
  evaluateRfNetwork,
} from '../complexImpedance';
import { analyzeTransmissionLine } from '../transmissionLine';
import {
  abcdToS,
  buildTwoPortDataset,
  cascadeTwoPortDatasets,
  multiplyAbcdMatrices,
  sToAbcd,
} from '../sParameters';
import { analyzeTwoPortStabilityPoint } from '../stabilityAnalysis';
import { computeTransducerPowerGain } from '../gainAnalysis';
import {
  buildNoiseParameterDataset,
  evaluateNoiseFigureAtSource,
  validateAndBuildNoiseRecord,
} from '../noiseParameters';
import {
  analyzeCascadedNoise,
  buildPassiveNoiseWaveCovariance,
  evaluateNoiseFactorFromCovariance,
  noiseParametersToCovariance,
} from '../cascadedNoiseAnalysis';
import { exportTouchstoneS2P, parseTouchstoneS2P } from '../touchstone';
import { exportTouchstoneV2, parseTouchstoneV2 } from '../touchstoneV2';
import {
  complexCosh,
  complexSinh,
  createDefaultNonIdealModelForElement,
  evaluateInductorPoint,
} from '../componentModels';
import { evaluateMatchingNetworkLossAware } from '../lossAwareMatching';
import { synthesizeMatchingNetworks } from '../matchingSynthesis';
import {
  createDefaultToleranceConfig,
  runToleranceAnalysis,
  selectNearestESeriesValue,
} from '../toleranceAnalysis';
import {
  createDefaultEnvironmentalConfig,
  runEnvironmentalRobustnessAnalysis,
  validateAndFactorCorrelationMatrix,
} from '../environmentalRobustness';
import {
  createDefaultRobustOptimizationConfig,
  runRobustOptimization,
} from '../robustOptimization';
import { compareScalar } from './referenceMath';
import { BENCHMARK_CATALOG, TOLERANCES, type BenchmarkDescriptor } from './referenceCases';

/**
 * Cross-module consistency checks ('cross-module-consistency') and
 * numerical stability boundary checks ('numerical-stability').
 *
 * SCIENTIFIC CLASSIFICATION NOTE:
 * Cross-module checks compare two equivalent production code paths. They are
 * NEVER labeled as independent analytical validation.
 */

function getDescriptor(id: string): BenchmarkDescriptor {
  const found = BENCHMARK_CATALOG.find((d) => d.id === id);
  if (!found) {
    throw new Error(`Missing benchmark catalog descriptor for ID "${id}".`);
  }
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

function makeBoolCheck(
  metric: string,
  passed: boolean,
  unavailable: boolean,
  expectedFlag: number,
  actualFlag: number,
  note: string
): BenchmarkScalarMetricResult {
  const status: VerificationStatus = unavailable ? 'unavailable' : passed ? 'pass' : 'fail';
  return {
    metric,
    unit: 'flag',
    actual: actualFlag,
    expected: expectedFlag,
    absError: unavailable ? null : Math.abs(actualFlag - expectedFlag),
    relError: null,
    tolerance: {
      abs: 0,
      rel: 0,
      rationale: 'Exact discrete contract / boundary-handling boolean assertion.',
    },
    status,
    note,
  };
}

function aggregateStatus(metrics: readonly BenchmarkScalarMetricResult[]): VerificationStatus {
  if (metrics.length === 0) return 'unavailable';
  if (metrics.some((m) => m.status === 'fail')) return 'fail';
  if (metrics.some((m) => m.status === 'unavailable')) return 'unavailable';
  return 'pass';
}

function finalizeResult(
  id: string,
  inputSummary: string,
  metrics: readonly BenchmarkScalarMetricResult[],
  diagnostics: readonly string[] = []
): VerificationBenchmarkResult {
  const desc = getDescriptor(id);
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
    status: aggregateStatus(metrics),
    metrics,
    diagnostics,
  };
}

/** Synthesizes a standard 50 Ω → 150 Ω L-section candidate at 1 GHz for tests. */
function makeStandardMatchingCandidate() {
  const res = synthesizeMatchingNetworks({
    sourceImpedance: complex(50, 0),
    loadImpedance: complex(150, 0),
    referenceImpedanceOhm: 50,
    centerFrequencyHz: 1e9,
    topologyFilter: 'l',
  });
  return res.ok && res.candidates.length > 0 ? res.candidates[0] : null;
}

function buildMatchedUnilateralStage(
  id: string,
  name: string,
  freqHz: number,
  gainLinear: number,
  nfDb: number
) {
  const s21 = Math.sqrt(gainLinear);
  const sParams: TwoPortSParameters = {
    s11: complex(0, 0),
    s12: complex(0, 0),
    s21: complex(s21, 0),
    s22: complex(0, 0),
  };
  const sDataset = buildTwoPortDataset({
    id: `${id}-s`,
    name,
    description: 'Matched unilateral synthetic stage',
    referenceImpedanceOhm: 50,
    sourceKind: 'ideal-model',
    equationsNote: 'Ideal unilateral matched gain block',
    rawPoints: [{ frequencyHz: freqHz, sParams }],
  });
  const fMinLin = Math.pow(10, nfDb / 10);
  const gOpt = 1 / 50;
  const rnOhm = Math.max(25, ((fMinLin - 1) / (4 * gOpt)) * 1.2);
  const nRec = validateAndBuildNoiseRecord({
    frequencyHz: freqHz,
    fMinMode: 'db',
    fMinValue: nfDb,
    gammaOptMode: 'cartesian',
    gammaOptA: 0,
    gammaOptB: 0,
    rnOhm,
    referenceImpedanceOhm: 50,
  });
  if (!nRec.ok) return null;
  const noiseDataset = buildNoiseParameterDataset({
    id: `${id}-n`,
    name: `${name} Noise`,
    sourceKind: 'manual',
    records: [nRec.record],
  });
  return { id, name, sParameterDataset: sDataset, noiseDataset };
}

// ── Cross-Module Consistency Suite (12 checks) ───────────────────────

export function runCrossModuleConsistencyChecks(): VerificationBenchmarkResult[] {
  const results: VerificationBenchmarkResult[] = [];

  // 1. Complex impedance Γ vs equivalent shunt-terminated series S11
  {
    const freqHz = 500e6;
    const z0 = 50;
    const netRes = evaluateRfNetwork(
      {
        topology: 'series',
        referenceImpedance: complex(z0, 0),
        elements: [
          { id: 'r1', kind: 'resistor', label: 'R1', resistanceOhm: 75 },
          { id: 'l1', kind: 'inductor', label: 'L1', inductanceH: 15e-9 },
        ],
      },
      freqHz
    );
    const z = netRes.ok && netRes.value ? netRes.value : null;
    if (!z) {
      results.push(
        finalizeResult(
          'XMOD-IMP-REFLECT-01',
          'R=75 Ω + L=15 nH at 500 MHz, Z0=50 Ω',
          [makeBoolCheck('network-eval', false, true, 1, 0, netRes.error ?? 'Evaluation failed.')],
          [netRes.error ?? 'evaluateRfNetwork returned unavailable.']
        )
      );
    } else {
      const zC = complex(z.re, z.im);
      const gammaFromZ = complexDiv(
        complexSub(zC, complex(z0, 0)),
        complexAdd(zC, complex(z0, 0))
      );
      // Series Z = z - z0 in series with matched 50 Ω port has input Z_in = z
      const seriesDelta = complexSub(zC, complex(z0, 0));
      const abcdS = abcdToS(
        { a: complex(1, 0), b: seriesDelta, c: complex(0, 0), d: complex(1, 0) },
        z0
      );
      const sVal = abcdS.ok ? abcdS.value : null;
      results.push(
        finalizeResult('XMOD-IMP-REFLECT-01', 'R=75 Ω + L=15 nH at 500 MHz, Z0=50 Ω', [
          makeMetric('Re(Γ) vs Re(S11)', '1', gammaFromZ?.re, sVal?.s11.re, TOLERANCES.reflection),
          makeMetric('Im(Γ) vs Im(S11)', '1', gammaFromZ?.im, sVal?.s11.im, TOLERANCES.reflection),
        ])
      );
    }
  }

  // 2. Transmission line Z_in vs equivalent ABCD matrix bilinear transform
  {
    const freqHz = 1e9;
    const z0 = complex(50, 0);
    const zL = complex(80, -30);
    const tl = analyzeTransmissionLine({
      mode: 'lossy',
      characteristicImpedance: z0,
      lengthM: 0.08,
      frequencyHz: freqHz,
      velocityInputMode: 'velocity-factor',
      velocityFactor: 0.7,
      phaseVelocityMPerS: 0.7 * 299792458,
      attenuationValue: 0.4,
      attenuationUnit: 'np-per-m',
      loadImpedance: zL,
    });
    if (!tl.ok || !tl.inputImpedance) {
      results.push(
        finalizeResult(
          'XMOD-TL-ABCD-01',
          'Lossy 50 Ω line, α=0.4 Np/m, l=0.08 m, vf=0.7 at 1 GHz',
          [makeBoolCheck('tl-eval', false, true, 1, 0, tl.error ?? 'Unavailable')],
          [tl.error ?? 'analyzeTransmissionLine failed.']
        )
      );
    } else {
      const gl = complex(tl.gamma.re * tl.lengthM, tl.gamma.im * tl.lengthM);
      const ch = complexCosh(gl);
      const sh = complexSinh(gl);
      const a = ch;
      const b = complexMul(z0, sh);
      const c = complex(sh.re / z0.re, sh.im / z0.re);
      const d = ch;
      const num = complexAdd(complexMul(a, zL), b);
      const den = complexAdd(complexMul(c, zL), d);
      const zInAbcd = complexDiv(num, den);
      results.push(
        finalizeResult('XMOD-TL-ABCD-01', 'Lossy 50 Ω line, α=0.4 Np/m, l=0.08 m, vf=0.7 at 1 GHz', [
          makeMetric('Re(Z_in)', 'Ω', tl.inputImpedance.re, zInAbcd?.re, TOLERANCES.impedanceOhm),
          makeMetric('Im(Z_in)', 'Ω', tl.inputImpedance.im, zInAbcd?.im, TOLERANCES.impedanceOhm),
        ])
      );
    }
  }

  // 3. ABCD matrix cascade vs two-port dataset cascade
  {
    const z0 = 50;
    const freqHz = 2e9;
    const t1 = { a: complex(1, 0), b: complex(25, 10), c: complex(0, 0), d: complex(1, 0) };
    const t2 = { a: complex(1, 0), b: complex(0, 0), c: complex(0.01, 0.005), d: complex(1, 0) };
    const s1Res = abcdToS(t1, z0);
    const s2Res = abcdToS(t2, z0);
    const sCasRes = abcdToS(multiplyAbcdMatrices(t1, t2), z0);
    const s1 = s1Res.ok ? s1Res.value : null;
    const s2 = s2Res.ok ? s2Res.value : null;
    const sCasDirect = sCasRes.ok ? sCasRes.value : null;
    if (!s1 || !s2 || !sCasDirect) {
      results.push(
        finalizeResult('XMOD-ABCD-CASCADE-01', 'Series + shunt cascade at 2 GHz, Z0=50 Ω', [
          makeBoolCheck('abcd-init', false, true, 1, 0, 'ABCD conversion unavailable.'),
        ])
      );
    } else {
      const ds1 = buildTwoPortDataset({
        id: 'xmod-s1',
        name: 'Stage 1',
        description: 'Series Z',
        referenceImpedanceOhm: z0,
        sourceKind: 'ideal-model',
        equationsNote: 'Series',
        rawPoints: [{ frequencyHz: freqHz, sParams: s1 }],
      });
      const ds2 = buildTwoPortDataset({
        id: 'xmod-s2',
        name: 'Stage 2',
        description: 'Shunt Y',
        referenceImpedanceOhm: z0,
        sourceKind: 'ideal-model',
        equationsNote: 'Shunt',
        rawPoints: [{ frequencyHz: freqHz, sParams: s2 }],
      });
      const casRes = cascadeTwoPortDatasets([ds1, ds2]);
      const pCas = casRes.ok && casRes.combined ? casRes.combined.points[0]?.sParams : null;
      results.push(
        finalizeResult('XMOD-ABCD-CASCADE-01', 'Series + shunt cascade at 2 GHz, Z0=50 Ω', [
          makeMetric('Re(S11)', '1', pCas?.s11.re, sCasDirect.s11.re, TOLERANCES.twoPortCascade),
          makeMetric('Im(S11)', '1', pCas?.s11.im, sCasDirect.s11.im, TOLERANCES.twoPortCascade),
          makeMetric('Re(S21)', '1', pCas?.s21.re, sCasDirect.s21.re, TOLERANCES.twoPortCascade),
          makeMetric('Im(S21)', '1', pCas?.s21.im, sCasDirect.s21.im, TOLERANCES.twoPortCascade),
        ])
      );
    }
  }

  // 4. Noise parameter equation vs covariance noise factor
  {
    const sParams: TwoPortSParameters = {
      s11: complex(0.15, -0.1),
      s12: complex(0.02, 0.01),
      s21: complex(3.0, 0.5),
      s22: complex(0.1, 0.05),
    };
    const recRes = validateAndBuildNoiseRecord({
      frequencyHz: 1e9,
      fMinMode: 'db',
      fMinValue: 1.5,
      gammaOptMode: 'polar',
      gammaOptA: 0.35,
      gammaOptB: 45,
      rnOhm: 20,
      referenceImpedanceOhm: 50,
    });
    if (!recRes.ok) {
      results.push(
        finalizeResult('XMOD-NOISE-PARAMS-01', 'LNA noise record at 1 GHz, Γ_S=0', [
          makeBoolCheck('noise-rec', false, true, 1, 0, 'Noise record invalid.'),
        ])
      );
    } else {
      const fEq = evaluateNoiseFigureAtSource(recRes.record, complex(0, 0));
      const covRes = noiseParametersToCovariance(sParams, recRes.record, 290);
      const fCov =
        covRes.ok && covRes.covarianceNormalized
          ? evaluateNoiseFactorFromCovariance(sParams, covRes.covarianceNormalized, complex(0, 0))
          : null;
      results.push(
        finalizeResult('XMOD-NOISE-PARAMS-01', 'LNA noise record at 1 GHz, Γ_S=0', [
          makeMetric('Noise factor F(Γ_S=0)', 'lin', fCov?.noiseFactor, fEq.noiseFactor, TOLERANCES.noiseFactor),
          makeMetric('Noise figure NF(Γ_S=0)', 'dB', fCov?.noiseFigureDb, fEq.noiseFigureDb, TOLERANCES.decibels),
        ])
      );
    }
  }

  // 5. Cascaded noise wave analysis vs classical Friis (matched unilateral)
  {
    const freqHz = 2.4e9;
    const st1 = buildMatchedUnilateralStage('st1', 'LNA', freqHz, 10, 1.2);
    const st2 = buildMatchedUnilateralStage('st2', 'Mixer', freqHz, 0.5, 6.0);
    if (!st1 || !st2) {
      results.push(
        finalizeResult('XMOD-NOISE-FRIIS-01', 'Matched LNA (10 dB, 1.2 dB NF) + Mixer (−3 dB, 6 dB NF)', [
          makeBoolCheck('stage-init', false, true, 1, 0, 'Stage creation failed.'),
        ])
      );
    } else {
      const cas = analyzeCascadedNoise({
        stages: [st1, st2],
        referenceImpedanceOhm: 50,
        sourceGamma: complex(0, 0),
        loadGamma: complex(0, 0),
        referenceTempK: 290,
      });
      const pt = cas.ok ? cas.points[0] : null;
      results.push(
        finalizeResult('XMOD-NOISE-FRIIS-01', 'Matched LNA (10 dB, 1.2 dB NF) + Mixer (−3 dB, 6 dB NF)', [
          makeMetric(
            'Wave vs Friis total F',
            'lin',
            pt?.totalNoiseFactor,
            pt?.friisReference?.totalNoiseFactor,
            TOLERANCES.noiseFactor
          ),
          makeMetric(
            'Wave vs Friis total NF',
            'dB',
            pt?.totalNoiseFigureDb,
            pt?.friisReference?.totalNoiseFigureDb,
            TOLERANCES.decibels
          ),
        ])
      );
    }
  }

  // 6 & 7. Touchstone v1 and v2 round trips
  {
    const ds = buildTwoPortDataset({
      id: 'ts-rt',
      name: 'VerificationSample',
      description: 'Two-point synthetic network',
      referenceImpedanceOhm: 50,
      sourceKind: 'ideal-model',
      equationsNote: 'Synthetic two-point dataset',
      rawPoints: [
        {
          frequencyHz: 1e9,
          sParams: {
            s11: complex(0.2, -0.15),
            s12: complex(0.05, 0.02),
            s21: complex(0.8, -0.3),
            s22: complex(0.18, 0.12),
          },
        },
        {
          frequencyHz: 2e9,
          sParams: {
            s11: complex(0.35, -0.05),
            s12: complex(0.04, 0.03),
            s21: complex(0.72, -0.4),
            s22: complex(0.25, 0.1),
          },
        },
      ],
    });

    const v1Exp = exportTouchstoneS2P(ds, { frequencyUnit: 'MHz', format: 'RI' });
    const v1Imp = v1Exp.ok ? parseTouchstoneS2P(v1Exp.content, { filename: 'verify.s2p' }) : null;
    const p1 = v1Imp?.ok && v1Imp.dataset ? v1Imp.dataset.points[0]?.sParams : null;
    results.push(
      finalizeResult('XMOD-TS-V1-ROUNDTRIP-01', '2-point .s2p v1 RI round trip (1 GHz, 2 GHz)', [
        makeMetric('S11.re (1 GHz)', '1', p1?.s11.re, ds.points[0].sParams.s11.re, TOLERANCES.touchstoneRoundTrip),
        makeMetric('S21.im (1 GHz)', '1', p1?.s21.im, ds.points[0].sParams.s21.im, TOLERANCES.touchstoneRoundTrip),
        makeMetric('Point count', 'count', v1Imp?.dataset?.points.length, 2, TOLERANCES.exactDouble),
      ])
    );

    const v2Exp = exportTouchstoneV2(ds, {
      frequencyUnit: 'MHz',
      format: 'RI',
      twoPortDataOrder: '21_12',
    });
    const v2Imp = v2Exp.ok ? parseTouchstoneV2(v2Exp.content, { filename: 'verify_v2.s2p' }) : null;
    const p2 = v2Imp?.ok && v2Imp.networkDataset ? v2Imp.networkDataset.points[1]?.sParams : null;
    results.push(
      finalizeResult('XMOD-TS-V2-ROUNDTRIP-01', '2-point Touchstone v2.0 RI round trip (1 GHz, 2 GHz)', [
        makeMetric('S11.re (2 GHz)', '1', p2?.s11.re, ds.points[1].sParams.s11.re, TOLERANCES.touchstoneRoundTrip),
        makeMetric('S21.re (2 GHz)', '1', p2?.s21.re, ds.points[1].sParams.s21.re, TOLERANCES.touchstoneRoundTrip),
        makeMetric('Point count', 'count', v2Imp?.networkDataset?.points.length, 2, TOLERANCES.exactDouble),
      ])
    );
  }

  // 8. Zero-loss line equivalence (lossy α=0 vs lossless)
  {
    const base = {
      characteristicImpedance: complex(50, 0),
      lengthM: 0.05,
      frequencyHz: 1.5e9,
      velocityInputMode: 'velocity-factor' as const,
      velocityFactor: 0.66,
      phaseVelocityMPerS: 0.66 * 299792458,
      attenuationValue: 0,
      attenuationUnit: 'np-per-m' as const,
      loadImpedance: complex(30, 45),
    };
    const lossy0 = analyzeTransmissionLine({ ...base, mode: 'lossy' });
    const lossless = analyzeTransmissionLine({ ...base, mode: 'lossless' });
    results.push(
      finalizeResult('XMOD-TL-ZEROLOSS-01', '50 Ω line, α=0 Np/m vs lossless mode at 1.5 GHz', [
        makeMetric('Re(Z_in)', 'Ω', lossy0.inputImpedance?.re, lossless.inputImpedance?.re, TOLERANCES.impedanceOhm),
        makeMetric('Im(Z_in)', 'Ω', lossy0.inputImpedance?.im, lossless.inputImpedance?.im, TOLERANCES.impedanceOhm),
      ])
    );
  }

  // 9. Zero-tolerance MC vs nominal matching evaluation
  {
    const candidate = makeStandardMatchingCandidate();
    if (!candidate) {
      results.push(
        finalizeResult('XMOD-TOL-ZERO-01', 'L-section 50→150 Ω at 1 GHz, 0% tolerance', [
          makeBoolCheck('cand', false, true, 1, 0, 'Synthesis returned no candidates.'),
        ])
      );
    } else {
      const sweepConfig = {
        startHz: 0.8e9,
        stopHz: 1.2e9,
        centerFrequencyHz: 1e9,
        points: 11,
        spacing: 'linear' as const,
        targetReturnLossDb: 15,
      };
      const tolCfg = createDefaultToleranceConfig(candidate, {
        defaultPercent: 0,
        sampleCount: 10,
        seed: 42,
        targetReturnLossDb: 15,
      });
      const zeroTolCfg = {
        ...tolCfg,
        entries: tolCfg.entries.map((e) => ({
          ...e,
          tolerance: { ...e.tolerance, value: 0 },
        })),
      };
      const modelMap = Object.fromEntries(
        candidate.elements.map((el) => [el.id, createDefaultNonIdealModelForElement(el, 1e9)])
      );
      const tolRes = runToleranceAnalysis({
        candidate,
        sweepConfig,
        modelMap,
        config: zeroTolCfg,
      });
      const nomEval = evaluateMatchingNetworkLossAware({
        candidate,
        sweepConfig,
        modelMap,
      });
      results.push(
        finalizeResult('XMOD-TOL-ZERO-01', 'Lossy L-section 50→150 Ω at 1 GHz, 0% tolerance, seed=42', [
          makeMetric(
            'Mean RL vs Nominal RL',
            'dB',
            tolRes.statistics.returnLossDb.mean,
            nomEval.centerPoint?.returnLossDb,
            TOLERANCES.decibels
          ),
          makeMetric(
            'RL std dev (must be 0)',
            'dB',
            tolRes.statistics.returnLossDb.stdDev,
            0,
            TOLERANCES.exactDouble
          ),
          makeMetric(
            'Mean IL vs Nominal IL',
            'dB',
            tolRes.statistics.insertionLossDb.mean,
            nomEval.centerPoint?.insertionLossDb,
            TOLERANCES.decibels
          ),
          makeMetric(
            'IL std dev (must be 0)',
            'dB',
            tolRes.statistics.insertionLossDb.stdDev,
            0,
            TOLERANCES.exactDouble
          ),
        ])
      );
    }
  }

  // 10. Zero temperature coefficient vs reference temperature evaluation
  {
    const candidate = makeStandardMatchingCandidate();
    if (!candidate) {
      results.push(
        finalizeResult('XMOD-ENV-ZEROTC-01', 'L-section 50→150 Ω, zero TC, −40°C to +85°C', [
          makeBoolCheck('cand', false, true, 1, 0, 'Synthesis returned no candidates.'),
        ])
      );
    } else {
      const envCfg = createDefaultEnvironmentalConfig(candidate, {
        startHz: 0.9e9,
        stopHz: 1.1e9,
        centerFrequencyHz: 1e9,
        targetReturnLossDb: 15,
      });
      const envRes = runEnvironmentalRobustnessAnalysis({
        candidate,
        config: {
          ...envCfg,
          grid: {
            ...envCfg.grid,
            freqStartHz: 0.9e9,
            freqStopHz: 1.1e9,
            freqPoints: 5,
            tempStartC: -40,
            tempStopC: 85,
            tempPoints: 5,
          },
          includeToleranceMonteCarlo: false,
        },
      });
      const nF = envRes.frequenciesHz.length;
      const centerFIdx = Math.floor(nF / 2);
      const rlCold = envRes.gridPoints[0 * nF + centerFIdx]?.returnLossDb;
      const rlHot = envRes.gridPoints[(envRes.temperaturesC.length - 1) * nF + centerFIdx]?.returnLossDb;
      results.push(
        finalizeResult('XMOD-ENV-ZEROTC-01', 'L-section 50→150 Ω, zero TC, −40°C to +85°C', [
          makeMetric('RL(−40°C) vs RL(+85°C) at center', 'dB', rlCold, rlHot, TOLERANCES.decibels),
        ])
      );
    }
  }

  // 11. Direct candidate evaluation vs robust optimizer baseline evaluation
  {
    const candidate = makeStandardMatchingCandidate();
    if (!candidate) {
      results.push(
        finalizeResult('XMOD-OPT-DIRECT-01', 'L-section 50→150 Ω robust optimizer baseline', [
          makeBoolCheck('cand', false, true, 1, 0, 'Synthesis returned no candidates.'),
        ])
      );
    } else {
      const sweepConfig = {
        startHz: 0.9e9,
        stopHz: 1.1e9,
        centerFrequencyHz: 1e9,
        points: 5,
        spacing: 'linear' as const,
        targetReturnLossDb: 15,
      };
      const optCfg = createDefaultRobustOptimizationConfig(candidate, sweepConfig);
      const optRes = runRobustOptimization({
        candidate,
        sweepConfig,
        config: {
          ...optCfg,
          budget: {
            ...optCfg.budget,
            maxIterations: 1,
            maxEvaluations: 2,
            seed: 101,
            multiStartCount: 1,
          },
          algorithm: 'coordinate-search',
          evaluatePreferredValues: false,
        },
      });
      const directEval = evaluateMatchingNetworkLossAware({
        candidate,
        sweepConfig,
      });
      const directWorstRl = directEval.points.reduce(
        (acc, p) => (p.returnLossDb !== null && p.returnLossDb < acc ? p.returnLossDb : acc),
        Infinity
      );
      results.push(
        finalizeResult('XMOD-OPT-DIRECT-01', 'L-section 50→150 Ω, seed=101, 5 freq points', [
          makeMetric(
            'Optimizer baseline vs direct worst RL',
            'dB',
            optRes.originalEvaluation?.metrics.worstReturnLossDb,
            Number.isFinite(directWorstRl) ? directWorstRl : null,
            TOLERANCES.optimizationConsistency
          ),
        ])
      );
    }
  }

  // 12. Preferred-value candidate evaluation vs direct matching evaluation
  {
    const candidate = makeStandardMatchingCandidate();
    if (!candidate || candidate.elements.length < 2) {
      results.push(
        finalizeResult('XMOD-MATCH-PREF-01', 'E24 preferred-value snap on 50→150 Ω L-section', [
          makeBoolCheck('cand', false, true, 1, 0, 'Synthesis returned no candidates.'),
        ])
      );
    } else {
      const snappedElements = candidate.elements.map((el) => {
        if ((el.kind === 'series-l' || el.kind === 'shunt-l') && el.inductanceH) {
          const s = selectNearestESeriesValue(el.inductanceH, 'E24', 'H');
          return s.ok ? { ...el, inductanceH: s.selectedValue } : el;
        }
        if ((el.kind === 'series-c' || el.kind === 'shunt-c') && el.capacitanceF) {
          const s = selectNearestESeriesValue(el.capacitanceF, 'E24', 'F');
          return s.ok ? { ...el, capacitanceF: s.selectedValue } : el;
        }
        return el;
      });
      const snappedCandidate = { ...candidate, elements: snappedElements };
      const sweepConfig = {
        startHz: 0.9e9,
        stopHz: 1.1e9,
        centerFrequencyHz: 1e9,
        points: 5,
        spacing: 'linear' as const,
        targetReturnLossDb: 15,
      };
      const direct = evaluateMatchingNetworkLossAware({ candidate: snappedCandidate, sweepConfig });
      const tolCfg = createDefaultToleranceConfig(snappedCandidate, {
        defaultPercent: 0,
        sampleCount: 1,
        seed: 7,
      });
      const tolRes = runToleranceAnalysis({
        candidate: snappedCandidate,
        sweepConfig,
        config: {
          ...tolCfg,
          entries: tolCfg.entries.map((e) => ({
            ...e,
            tolerance: { ...e.tolerance, value: 0 },
          })),
        },
      });
      results.push(
        finalizeResult('XMOD-MATCH-PREF-01', 'E24 snapped L-section at 1 GHz (5-pt sweep)', [
          makeMetric(
            'Snapped direct RL vs tolerance nominal RL',
            'dB',
            tolRes.nominalMetrics.returnLossDb,
            direct.centerPoint?.returnLossDb,
            TOLERANCES.decibels
          ),
        ])
      );
    }
  }

  return results;
}

// ── Numerical Stability Boundary Checks (7 suites) ───────────────────

export function runNumericalStabilityChecks(): VerificationBenchmarkResult[] {
  const results: VerificationBenchmarkResult[] = [];

  // 1. Extreme impedances (near-zero, very large, open, short)
  {
    const shortRes = analyzeTransmissionLine({
      mode: 'lossless',
      characteristicImpedance: complex(50, 0),
      lengthM: 0,
      frequencyHz: 1e9,
      velocityInputMode: 'velocity-factor',
      velocityFactor: 1,
      phaseVelocityMPerS: 299792458,
      attenuationValue: 0,
      attenuationUnit: 'np-per-m',
      loadImpedance: complex(0, 0),
    });
    const openRes = analyzeTransmissionLine({
      mode: 'lossless',
      characteristicImpedance: complex(50, 0),
      lengthM: 0,
      frequencyHz: 1e9,
      velocityInputMode: 'velocity-factor',
      velocityFactor: 1,
      phaseVelocityMPerS: 299792458,
      attenuationValue: 0,
      attenuationUnit: 'np-per-m',
      loadImpedance: complex(0, 0),
      loadIsOpenCircuit: true,
    });
    const tinyZ = evaluateRfNetwork(
      {
        topology: 'single',
        referenceImpedance: complex(50, 0),
        elements: [{ id: 'r', kind: 'resistor', label: 'R', resistanceOhm: 1e-6 }],
      },
      1e9
    );
    const hugeZ = evaluateRfNetwork(
      {
        topology: 'single',
        referenceImpedance: complex(50, 0),
        elements: [{ id: 'r', kind: 'resistor', label: 'R', resistanceOhm: 1e9 }],
      },
      1e9
    );
    results.push(
      finalizeResult('BND-IMP-EXTREMES-01', 'Short (0Ω), Open (∞Ω), 1 μΩ, 1 GΩ at Z0=50 Ω', [
        makeMetric('Short Γ_L.re', '1', shortRes.gammaLoad.re, -1, TOLERANCES.reflection),
        makeMetric('Open Γ_L.re', '1', openRes.gammaLoad.re, 1, TOLERANCES.reflection),
        makeBoolCheck('Tiny Z finite', Boolean(tinyZ.ok && tinyZ.value && Number.isFinite(tinyZ.value.re)), false, 1, tinyZ.ok ? 1 : 0, '1 μΩ remains finite.'),
        makeBoolCheck('Huge Z finite', Boolean(hugeZ.ok && hugeZ.value && Number.isFinite(hugeZ.value.re)), false, 1, hugeZ.ok ? 1 : 0, '1 GΩ remains finite.'),
      ])
    );
  }

  // 2. Very low (1 Hz) and very high (100 GHz) frequencies
  {
    const net = {
      topology: 'series' as const,
      referenceImpedance: complex(50, 0),
      elements: [
        { id: 'r', kind: 'resistor' as const, label: 'R', resistanceOhm: 50 },
        { id: 'c', kind: 'capacitor' as const, label: 'C', capacitanceF: 10e-12 },
      ],
    };
    const lowF = evaluateRfNetwork(net, 1);
    const highF = evaluateRfNetwork(net, 100e9);
    results.push(
      finalizeResult('BND-FREQ-EXTREMES-01', 'Series 50 Ω + 10 pF at 1 Hz and 100 GHz', [
        makeBoolCheck('1 Hz finite', Boolean(lowF.ok && lowF.value && Number.isFinite(lowF.value.im)), false, 1, lowF.ok ? 1 : 0, 'Low frequency stays finite.'),
        makeBoolCheck('100 GHz finite', Boolean(highF.ok && highF.value && Number.isFinite(highF.value.im)), false, 1, highF.ok ? 1 : 0, 'High frequency stays finite.'),
      ])
    );
  }

  // 3. Near-singular ABCD / zero transmission (S21 = 0)
  {
    const conv = sToAbcd(
      {
        s11: complex(1, 0),
        s12: complex(0, 0),
        s21: complex(0, 0),
        s22: complex(1, 0),
      },
      50
    );
    results.push(
      finalizeResult('BND-ABCD-SINGULAR-01', 'S21 = 0, S12 = 0, Z0 = 50 Ω', [
        makeBoolCheck(
          'Explicitly flagged singular',
          !conv.ok && conv.singular,
          false,
          1,
          !conv.ok && conv.singular ? 1 : 0,
          conv.ok ? 'Unexpected success.' : conv.error
        ),
      ])
    );
  }

  // 4. Stability-circle singularity & |Γ| = 1 boundary
  {
    const stab = analyzeTwoPortStabilityPoint(1e9, {
      s11: complex(0.3, 0),
      s12: complex(0, 0),
      s21: complex(2, 0),
      s22: complex(0.2, 0),
    });
    const passiveCov = buildPassiveNoiseWaveCovariance(
      {
        s11: complex(0, 0),
        s12: complex(1, 0),
        s21: complex(1, 0),
        s22: complex(0, 0),
      },
      290,
      290
    );
    const gtBoundary = computeTransducerPowerGain(
      { s11: complex(0, 0), s12: complex(0, 0), s21: complex(1, 0), s22: complex(0, 0) },
      complex(1, 0),
      complex(0, 0)
    );
    results.push(
      finalizeResult('BND-STABILITY-SING-01', 'Unilateral S12=0 & lossless |Γ_S|=1 boundary', [
        makeBoolCheck(
          'Unilateral K is null (not Inf/NaN)',
          stab.k === null,
          false,
          1,
          stab.k === null ? 1 : 0,
          'Stability reports K unavailable when S12·S21 = 0.'
        ),
        makeBoolCheck(
          'Lossless passive noise cov is zero',
          Math.abs(passiveCov.c11.re) < 1e-12,
          false,
          1,
          Math.abs(passiveCov.c11.re) < 1e-12 ? 1 : 0,
          'Zero-loss thru produces zero thermal noise covariance.'
        ),
        makeBoolCheck(
          '|Γ_S|=1 gain explicitly rejected',
          gtBoundary.status !== 'valid',
          false,
          1,
          gtBoundary.status !== 'valid' ? 1 : 0,
          gtBoundary.note ?? 'Rejected passive boundary |Γ_S|=1.'
        ),
      ])
    );
  }

  // 5. Near-SRF component model & high-loss transmission line
  {
    const el = {
      id: 'l-srf',
      kind: 'series-l' as const,
      label: 'L_srf',
      inductanceH: 10e-9,
      placement: 'Series test element',
      isLossless: true,
    };
    const model = createDefaultNonIdealModelForElement(el, 1e9);
    const pt =
      model.kind === 'inductor'
        ? evaluateInductorPoint(10e-9, 2.5e9, model)
        : null;
    const highLoss = analyzeTransmissionLine({
      mode: 'lossy',
      characteristicImpedance: complex(50, 0),
      lengthM: 2,
      frequencyHz: 1e9,
      velocityInputMode: 'velocity-factor',
      velocityFactor: 0.7,
      phaseVelocityMPerS: 0.7 * 299792458,
      attenuationValue: 10,
      attenuationUnit: 'np-per-m',
      loadImpedance: complex(0, 0),
    });
    results.push(
      finalizeResult('BND-COMP-NEAR-SRF-01', '10 nH inductor near SRF & αl = 20 Np line', [
        makeBoolCheck(
          'Inductor eval finite',
          Boolean(pt && pt.valid && pt.impedance && Number.isFinite(complexMag(pt.impedance))),
          false,
          1,
          pt?.valid ? 1 : 0,
          'Non-ideal inductor stays finite near SRF.'
        ),
        makeMetric(
          'High-loss short line Z_in.re → Z0',
          'Ω',
          highLoss.inputImpedance?.re,
          50,
          { abs: 1e-6, rel: 1e-6, rationale: 'At αl = 20 Np, tanh(20) ≈ 1 within 1e-17.' }
        ),
      ])
    );
  }

  // 6. Correlation matrix near PSD boundary vs indefinite
  {
    const psdBoundary = validateAndFactorCorrelationMatrix([
      [1, 1],
      [1, 1],
    ]);
    const nonPsd = validateAndFactorCorrelationMatrix([
      [1, 0.99, -0.99],
      [0.99, 1, 0.99],
      [-0.99, 0.99, 1],
    ]);
    results.push(
      finalizeResult('BND-CORR-PSD-01', '2×2 ρ=1 (PSD boundary) vs 3×3 indefinite matrix', [
        makeBoolCheck(
          'PSD boundary (ρ=1) accepted',
          psdBoundary.ok,
          false,
          1,
          psdBoundary.ok ? 1 : 0,
          psdBoundary.errors.join('; ') || 'Accepted singular PSD matrix.'
        ),
        makeBoolCheck(
          'Indefinite 3×3 rejected',
          !nonPsd.ok,
          false,
          1,
          !nonPsd.ok ? 1 : 0,
          nonPsd.errors.join('; ') || 'Expected non-PSD rejection.'
        ),
      ])
    );
  }

  // 7. Very low/high Q, zero variance, and non-finite input rejection
  {
    const nanStab = analyzeTwoPortStabilityPoint(NaN, {
      s11: complex(0, 0),
      s12: complex(0, 0),
      s21: complex(1, 0),
      s22: complex(0, 0),
    });
    const nanAbcd = sToAbcd(
      { s11: complex(NaN, 0), s12: complex(0, 0), s21: complex(1, 0), s22: complex(0, 0) },
      50
    );
    const nanGain = computeTransducerPowerGain(
      { s11: complex(Infinity, 0), s12: complex(0, 0), s21: complex(1, 0), s22: complex(0, 0) },
      complex(0, 0),
      complex(0, 0)
    );
    const negZ0 = sToAbcd(
      { s11: complex(0, 0), s12: complex(1, 0), s21: complex(1, 0), s22: complex(0, 0) },
      -50
    );
    results.push(
      finalizeResult('BND-Q-AND-NONFINITE-01', 'NaN freq, NaN S11, Infinity S11, negative Z0', [
        makeBoolCheck('NaN freq rejected', nanStab.classification === 'insufficient-data', false, 1, nanStab.classification === 'insufficient-data' ? 1 : 0, 'Returned insufficient-data.'),
        makeBoolCheck('NaN S11 rejected', !nanAbcd.ok, false, 1, !nanAbcd.ok ? 1 : 0, nanAbcd.ok ? 'Unexpected success' : nanAbcd.error),
        makeBoolCheck('Infinity S11 rejected', nanGain.status === 'invalid-data', false, 1, nanGain.status === 'invalid-data' ? 1 : 0, nanGain.note ?? 'Rejected non-finite input.'),
        makeBoolCheck('Negative Z0 rejected', !negZ0.ok, false, 1, !negZ0.ok ? 1 : 0, negZ0.ok ? 'Unexpected success' : negZ0.error),
      ])
    );
  }

  return results;
}
