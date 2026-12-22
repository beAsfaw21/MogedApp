import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CASCADE_HERMITIAN_TOL,
  analyzeCascadedNoise,
  buildCascadedNoiseReportData,
  buildPassiveNoiseWaveCovariance,
  cascadeTwoPortNoiseStep,
  evaluateNoiseFactorFromCovariance,
  noiseParametersToCovariance,
  recoverEquivalentNoiseParameters,
  scaleCovarianceToAbsolute,
  validateCovarianceMatrix,
} from './cascadedNoiseAnalysis.ts';
import {
  buildNoiseParameterDataset,
  evaluateNoiseFigureAtSource,
  validateAndBuildNoiseRecord,
} from './noiseParameters.ts';
import {
  buildTwoPortDataset,
  buildTwoPortReportData,
  sToAbcd,
  multiplyAbcdMatrices,
  abcdToS,
} from './sParameters.ts';
import {
  buildCascadedNoiseStandaloneReport,
  buildTwoPortStandaloneReport,
  formatEngineeringReportCsv,
  formatEngineeringReportHtml,
} from './measurementEngine.ts';
import {
  complex,
  complexFromPolar,
  complexMag,
} from './complexImpedance.ts';
import {
  K_B_T0_W_PER_HZ,
  STANDARD_NOISE_TEMP_K,
  type CascadedNoiseStageInput,
  type NoiseWaveCovarianceMatrix,
} from '../../types/virtualLabCascadedNoise.ts';
import type { NoiseParameterRecord } from '../../types/virtualLabNoiseParameters.ts';
import type { TwoPortSParameters } from '../../types/virtualLabSParameters.ts';

function approx(actual: number, expected: number, tol = 1e-6, label = '') {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${label ? `${label}: ` : ''}expected ${expected}, got ${actual} (diff=${Math.abs(actual - expected)})`
  );
}

function makeNoiseRec(params: {
  frequencyHz?: number;
  nfMinDb: number;
  gammaOpt?: { re: number; im: number };
  rnOhm: number;
  z0?: number;
}): NoiseParameterRecord {
  const r = validateAndBuildNoiseRecord({
    frequencyHz: params.frequencyHz ?? 2.4e9,
    fMinMode: 'db',
    fMinValue: params.nfMinDb,
    gammaOptMode: 'cartesian',
    gammaOptA: params.gammaOpt?.re ?? 0,
    gammaOptB: params.gammaOpt?.im ?? 0,
    rnOhm: params.rnOhm,
    referenceImpedanceOhm: params.z0 ?? 50,
  });
  assert.equal(r.ok, true);
  return r.record;
}

/** Exact physically realizable IEEE noise parameters of an ideal matched attenuator of power loss L >= 1 at T0. */
function makeMatchedAttenuatorStage(id: string, name: string, lossDb: number, freqs: number[], z0 = 50): CascadedNoiseStageInput {
  const L = Math.pow(10, lossDb / 10);
  const s21 = 1 / Math.sqrt(L);
  const sParams: TwoPortSParameters = {
    s11: complex(0, 0),
    s12: complex(s21, 0),
    s21: complex(s21, 0),
    s22: complex(0, 0),
  };
  // Exact derived Rn for matched attenuator: 4*(Rn/Z0) = L - 1/L
  const rnOhm = ((L - 1 / L) / 4) * z0;
  return {
    id,
    name,
    sParameterDataset: buildTwoPortDataset({
      id: `${id}-s`,
      name: `${name} S2P`,
      description: `${lossDb} dB matched attenuator`,
      referenceImpedanceOhm: z0,
      sourceKind: 'ideal-model',
      equationsNote: 'Matched attenuator',
      rawPoints: freqs.map((f) => ({ frequencyHz: f, sParams })),
    }),
    noiseDataset: buildNoiseParameterDataset({
      id: `${id}-n`,
      name: `${name} Noise`,
      sourceKind: 'manual',
      records: freqs.map((f) => makeNoiseRec({ frequencyHz: f, nfMinDb: lossDb, rnOhm, z0 })),
    }),
  };
}

function makeStage(params: {
  id: string;
  name: string;
  freqs: number[];
  sParams: TwoPortSParameters;
  noiseRecs: NoiseParameterRecord[];
  z0?: number;
}): CascadedNoiseStageInput {
  const z0 = params.z0 ?? 50;
  return {
    id: params.id,
    name: params.name,
    sParameterDataset: buildTwoPortDataset({
      id: `${params.id}-s`,
      name: `${params.name} S2P`,
      description: params.name,
      referenceImpedanceOhm: z0,
      sourceKind: 'custom-table',
      equationsNote: 'Deterministic fixture',
      rawPoints: params.freqs.map((f) => ({ frequencyHz: f, sParams: params.sParams })),
    }),
    noiseDataset: buildNoiseParameterDataset({
      id: `${params.id}-n`,
      name: `${params.name} Noise`,
      sourceKind: 'manual',
      records: params.noiseRecs,
    }),
  };
}

// Physically realizable active matched stage (unilateral gain 15 dB, NFmin = 1.5 dB, Γopt = 0, Rn = 20 Ω)
const MATCHED_LNA_S: TwoPortSParameters = {
  s11: complex(0, 0),
  s12: complex(0, 0),
  s21: complex(Math.pow(10, 15 / 20), 0), // +15 dB power gain (31.6228x)
  s22: complex(0, 0),
};

// Bilateral mismatched LNA (unconditionally stable)
const MISMATCHED_LNA_S: TwoPortSParameters = {
  s11: complex(0.45, -0.25),
  s12: complex(0.08, 0.04),
  s21: complex(3.2, -1.1),
  s22: complex(0.38, 0.22),
};

// Bilateral mismatched second stage (mixer/amp)
const MISMATCHED_STAGE2_S: TwoPortSParameters = {
  s11: complex(-0.42, 0.30),
  s12: complex(0.06, -0.03),
  s21: complex(1.9, 0.6),
  s22: complex(0.25, -0.18),
};

// Conditionally stable FET (Pozar Ex. 12.1 style)
const CONDITIONAL_FET_S: TwoPortSParameters = {
  s11: complexFromPolar(0.894, (-60.6 * Math.PI) / 180),
  s21: complexFromPolar(3.122, (123.6 * Math.PI) / 180),
  s12: complexFromPolar(0.02, (62.4 * Math.PI) / 180),
  s22: complexFromPolar(0.781, (-27.6 * Math.PI) / 180),
};

describe('Mismatch-Aware Cascaded RF Noise-Wave Analysis', () => {
  it('1. single-stage cascade reproduces original IEEE noise parameters identically', () => {
    const rec = makeNoiseRec({
      frequencyHz: 2.4e9,
      nfMinDb: 1.2,
      gammaOpt: { re: 0.35, im: -0.22 },
      rnOhm: 22,
      z0: 50,
    });
    const st = makeStage({
      id: 's1',
      name: 'Single LNA',
      freqs: [2.4e9],
      sParams: MISMATCHED_LNA_S,
      noiseRecs: [rec],
    });
    const gammaS = complex(-0.2, 0.3);
    const res = analyzeCascadedNoise({
      stages: [st],
      referenceImpedanceOhm: 50,
      sourceGamma: gammaS,
      loadGamma: complex(0.1, -0.15),
    });
    assert.equal(res.ok, true);
    const pt = res.points[0];
    assert.equal(pt.status, 'valid');

    const directSingle = evaluateNoiseFigureAtSource(rec, gammaS);
    approx(pt.totalNoiseFactor!, directSingle.noiseFactor!, 1e-10, 'single-stage F matches');
    approx(pt.totalNoiseFigureDb!, directSingle.noiseFigureDb!, 1e-10, 'single-stage NF matches');

    const eq = pt.equivalentNoiseParameters!;
    assert.equal(eq.status, 'valid');
    approx(eq.fMin!, rec.fMin, 1e-10, 'recovered Fmin');
    approx(eq.nfMinDb!, rec.nfMinDb, 1e-10, 'recovered NFmin');
    approx(eq.gammaOpt!.re, rec.gammaOpt.re, 1e-10, 'recovered Γopt.re');
    approx(eq.gammaOpt!.im, rec.gammaOpt.im, 1e-10, 'recovered Γopt.im');
    approx(eq.rnOhm!, rec.rnOhm, 1e-9, 'recovered Rn');
  });

  it('2. two matched stages agree exactly with classical Friis formula', () => {
    const f = 1e9;
    const s1 = makeStage({
      id: 'lna',
      name: 'Matched LNA',
      freqs: [f],
      sParams: MATCHED_LNA_S,
      noiseRecs: [makeNoiseRec({ frequencyHz: f, nfMinDb: 1.5, rnOhm: 20 })],
    });
    const s2 = makeMatchedAttenuatorStage('pad', 'Matched 6 dB Pad', 6, [f]);

    const res = analyzeCascadedNoise({
      stages: [s1, s2],
      referenceImpedanceOhm: 50,
      sourceGamma: complex(0, 0),
      loadGamma: complex(0, 0),
    });
    assert.equal(res.ok, true);
    const pt = res.points[0];

    // Independent hand calculation: F_tot = F1 + (F2 - 1)/G1
    const f1 = Math.pow(10, 1.5 / 10);
    const g1 = Math.pow(10, 15 / 10);
    const f2 = Math.pow(10, 6 / 10);
    const expectedF = f1 + (f2 - 1) / g1;
    approx(pt.totalNoiseFactor!, expectedF, 1e-10, '2-stage wave == hand Friis');
    approx(pt.friisReference!.totalNoiseFactor!, expectedF, 1e-10, 'Friis ref');
    approx(pt.friisReference!.deltaVsWaveDb!, 0, 1e-10, 'zero discrepancy when matched');
  });

  it('3. three matched stages agree exactly with classical Friis formula', () => {
    const f = 2e9;
    const s1 = makeMatchedAttenuatorStage('a1', '3 dB Input Pad', 3, [f]);
    const s2 = makeStage({
      id: 'a2',
      name: '15 dB LNA',
      freqs: [f],
      sParams: MATCHED_LNA_S,
      noiseRecs: [makeNoiseRec({ frequencyHz: f, nfMinDb: 2.0, rnOhm: 25 })],
    });
    const s3 = makeMatchedAttenuatorStage('a3', '10 dB Output Pad', 10, [f]);

    const res = analyzeCascadedNoise({
      stages: [s1, s2, s3],
      referenceImpedanceOhm: 50,
      sourceGamma: complex(0, 0),
      loadGamma: complex(0, 0),
    });
    assert.equal(res.ok, true);
    const pt = res.points[0];

    const f1 = Math.pow(10, 3 / 10);
    const g1 = 1 / f1;
    const f2 = Math.pow(10, 2 / 10);
    const g2 = Math.pow(10, 15 / 10);
    const f3 = Math.pow(10, 10 / 10);
    const expectedF = f1 + (f2 - 1) / g1 + (f3 - 1) / (g1 * g2);
    approx(pt.totalNoiseFactor!, expectedF, 1e-10, '3-stage wave == hand Friis');
    approx(pt.friisReference!.deltaVsWaveDb!, 0, 1e-10, 'zero Friis delta');
    // Stage contribution sum equals F_total - 1 exactly
    const sumDf = pt.stageContributions.reduce((acc, sc) => acc + sc.inputReferredExcessF, 0);
    approx(1 + sumDf, expectedF, 1e-10, 'sum(ΔFk) == F_total - 1');
    const sumPct = pt.stageContributions.reduce(
      (acc, sc) => acc + (sc.excessNoiseContributionPercent ?? 0),
      0
    );
    approx(sumPct, 100, 1e-9, 'contribution percentages sum to 100%');
  });

  it('4. mismatched interstage connections diverge significantly from naive matched Friis', () => {
    const f = 2.4e9;
    const s1 = makeStage({
      id: 'st1',
      name: 'Mismatched Amp 1',
      freqs: [f],
      sParams: MISMATCHED_LNA_S,
      noiseRecs: [makeNoiseRec({ frequencyHz: f, nfMinDb: 1.5, gammaOpt: { re: 0.4, im: 0.2 }, rnOhm: 25 })],
    });
    const s2 = makeStage({
      id: 'st2',
      name: 'Mismatched Amp 2',
      freqs: [f],
      sParams: MISMATCHED_STAGE2_S,
      noiseRecs: [makeNoiseRec({ frequencyHz: f, nfMinDb: 5.0, gammaOpt: { re: -0.3, im: 0.35 }, rnOhm: 45 })],
    });

    const res = analyzeCascadedNoise({
      stages: [s1, s2],
      referenceImpedanceOhm: 50,
      sourceGamma: complex(0, 0),
      loadGamma: complex(0, 0),
    });
    assert.equal(res.ok, true);
    const pt = res.points[0];
    assert.equal(pt.interfaceDenominators[0].isMismatched, true);
    assert.ok(
      Math.abs(pt.friisReference!.deltaVsWaveDb!) > 0.1,
      `Expected mismatch divergence > 0.1 dB, got ${pt.friisReference!.deltaVsWaveDb}`
    );
  });

  it('5. source mismatch ΓS directly changes total noise figure and matches equivalent parameters', () => {
    const f = 2.4e9;
    const s1 = makeStage({
      id: 'st1',
      name: 'LNA',
      freqs: [f],
      sParams: MISMATCHED_LNA_S,
      noiseRecs: [makeNoiseRec({ frequencyHz: f, nfMinDb: 1.1, gammaOpt: { re: 0.45, im: 0.25 }, rnOhm: 22 })],
    });
    const s2 = makeMatchedAttenuatorStage('pad', '3 dB Pad', 3, [f]);

    const resMatched = analyzeCascadedNoise({
      stages: [s1, s2],
      referenceImpedanceOhm: 50,
      sourceGamma: complex(0, 0),
      loadGamma: complex(0, 0),
    });
    const eqOpt = resMatched.points[0].equivalentNoiseParameters!.gammaOpt!;
    const resOpt = analyzeCascadedNoise({
      stages: [s1, s2],
      referenceImpedanceOhm: 50,
      sourceGamma: eqOpt,
      loadGamma: complex(0, 0),
    });
    const resBad = analyzeCascadedNoise({
      stages: [s1, s2],
      referenceImpedanceOhm: 50,
      sourceGamma: complex(-0.6, -0.3),
      loadGamma: complex(0, 0),
    });

    assert.ok(resOpt.points[0].totalNoiseFigureDb! < resMatched.points[0].totalNoiseFigureDb!);
    assert.ok(resBad.points[0].totalNoiseFigureDb! > resMatched.points[0].totalNoiseFigureDb!);
    approx(
      resOpt.points[0].totalNoiseFigureDb!,
      resMatched.points[0].equivalentNoiseParameters!.nfMinDb!,
      1e-9,
      'NF at Γopt_tot equals NFmin_tot'
    );
  });

  it('6. load mismatch ΓL leaves IEEE noise factor invariant while changing GT and output noise PSD', () => {
    const f = 2.4e9;
    const s1 = makeStage({
      id: 'st1',
      name: 'LNA',
      freqs: [f],
      sParams: MISMATCHED_LNA_S,
      noiseRecs: [makeNoiseRec({ frequencyHz: f, nfMinDb: 1.2, gammaOpt: { re: 0.3, im: 0.2 }, rnOhm: 20 })],
    });
    const s2 = makeMatchedAttenuatorStage('pad', '3 dB Pad', 3, [f]);

    const res0 = analyzeCascadedNoise({
      stages: [s1, s2],
      referenceImpedanceOhm: 50,
      sourceGamma: complex(0.1, 0),
      loadGamma: complex(0, 0),
    });
    const resM = analyzeCascadedNoise({
      stages: [s1, s2],
      referenceImpedanceOhm: 50,
      sourceGamma: complex(0.1, 0),
      loadGamma: complex(0.65, -0.3),
    });

    const p0 = res0.points[0];
    const pM = resM.points[0];
    // IEEE F_total is load-independent
    approx(p0.totalNoiseFactor!, pM.totalNoiseFactor!, 1e-10, 'F invariant to ΓL');
    // Transducer gain and output noise PSD MUST change with ΓL
    assert.ok(Math.abs(p0.transducerGain!.linear! - pM.transducerGain!.linear!) > 0.5);
    assert.ok(Math.abs(p0.totalOutputNoisePsdWPerHz! - pM.totalOutputNoisePsdWPerHz!) > 0);
    // Exact relation: P_n,out = k_B·T0·G_T·F_total
    approx(
      pM.totalOutputNoisePsdWPerHz! / K_B_T0_W_PER_HZ,
      pM.transducerGain!.linear! * pM.totalNoiseFactor!,
      1e-9,
      'P_out = kBT0 * G_T * F'
    );
    // Exact source output noise relation: P_src,out = k_B·T0·G_T
    approx(
      pM.sourceOutputNoisePsdWPerHz! / K_B_T0_W_PER_HZ,
      pM.transducerGain!.linear!,
      1e-9,
      'P_src = kBT0 * G_T'
    );
  });

  it('7. stage reordering changes cascade NF as expected (LNA first vs attenuator first)', () => {
    const f = 1e9;
    const lna = makeStage({
      id: 'lna',
      name: 'LNA',
      freqs: [f],
      sParams: MATCHED_LNA_S,
      noiseRecs: [makeNoiseRec({ frequencyHz: f, nfMinDb: 1.5, rnOhm: 20 })],
    });
    const pad = makeMatchedAttenuatorStage('pad', '6 dB Pad', 6, [f]);

    const lnaFirst = analyzeCascadedNoise({
      stages: [lna, pad],
      referenceImpedanceOhm: 50,
      sourceGamma: complex(0, 0),
      loadGamma: complex(0, 0),
    });
    const padFirst = analyzeCascadedNoise({
      stages: [pad, lna],
      referenceImpedanceOhm: 50,
      sourceGamma: complex(0, 0),
      loadGamma: complex(0, 0),
    });

    assert.ok(
      padFirst.points[0].totalNoiseFigureDb! > lnaFirst.points[0].totalNoiseFigureDb! + 5,
      'putting 6 dB attenuator before LNA increases total NF by > 5 dB'
    );
    assert.equal(padFirst.points[0].dominantStageId, 'pad');
    assert.equal(lnaFirst.points[0].dominantStageId, 'lna');
  });

  it('8. scattering-wave S-parameter cascade matches independent ABCD cascade to machine precision', () => {
    const f = 2.4e9;
    const s1 = makeStage({
      id: 'a',
      name: 'A',
      freqs: [f],
      sParams: MISMATCHED_LNA_S,
      noiseRecs: [makeNoiseRec({ frequencyHz: f, nfMinDb: 1.5, rnOhm: 20 })],
    });
    const s2 = makeStage({
      id: 'b',
      name: 'B',
      freqs: [f],
      sParams: MISMATCHED_STAGE2_S,
      noiseRecs: [makeNoiseRec({ frequencyHz: f, nfMinDb: 2.5, rnOhm: 25 })],
    });
    const res = analyzeCascadedNoise({
      stages: [s1, s2],
      referenceImpedanceOhm: 50,
      sourceGamma: complex(0, 0),
      loadGamma: complex(0, 0),
    });
    const sComb = res.points[0].combinedSParams!;

    // Independent ABCD multiplication reference
    const a1 = sToAbcd(MISMATCHED_LNA_S, 50);
    const a2 = sToAbcd(MISMATCHED_STAGE2_S, 50);
    assert.equal(a1.ok, true);
    assert.equal(a2.ok, true);
    const sRef = abcdToS(multiplyAbcdMatrices(a1.value, a2.value), 50);
    assert.equal(sRef.ok, true);

    approx(sComb.s11.re, sRef.value.s11.re, 1e-10, 'S11.re');
    approx(sComb.s11.im, sRef.value.s11.im, 1e-10, 'S11.im');
    approx(sComb.s12.re, sRef.value.s12.re, 1e-10, 'S12.re');
    approx(sComb.s21.re, sRef.value.s21.re, 1e-10, 'S21.re');
    approx(sComb.s21.im, sRef.value.s21.im, 1e-10, 'S21.im');
    approx(sComb.s22.re, sRef.value.s22.re, 1e-10, 'S22.re');
  });

  it('9. noise-wave covariance propagation matches Bosma thermal equilibrium theorem for passive cascade', () => {
    const f = 1e9;
    // Arbitrary passive mismatched attenuator-like reciprocal two-port: S = 0.5*[[0.2, 0.7], [0.7, 0.2]]
    const sPassiveA: TwoPortSParameters = {
      s11: complex(0.2, -0.1),
      s12: complex(0.55, 0.1),
      s21: complex(0.55, 0.1),
      s22: complex(-0.15, 0.2),
    };
    const sPassiveB: TwoPortSParameters = {
      s11: complex(0.25, 0.15),
      s12: complex(0.5, -0.15),
      s21: complex(0.5, -0.15),
      s22: complex(0.1, -0.25),
    };
    const cA = buildPassiveNoiseWaveCovariance(sPassiveA, STANDARD_NOISE_TEMP_K);
    const cB = buildPassiveNoiseWaveCovariance(sPassiveB, STANDARD_NOISE_TEMP_K);
    const step = cascadeTwoPortNoiseStep(sPassiveA, cA, sPassiveB, cB);
    assert.equal(step.ok, true);

    // Bosma theorem: cascading two passive networks at T0 MUST yield C_tot = kBT0 * (I - S_tot * S_tot†)
    const bosmaRef = buildPassiveNoiseWaveCovariance(step.combinedSParams!, STANDARD_NOISE_TEMP_K);
    approx(step.combinedCovariance!.c11.re, bosmaRef.c11.re, 1e-12, 'Bosma C11');
    approx(step.combinedCovariance!.c22.re, bosmaRef.c22.re, 1e-12, 'Bosma C22');
    approx(step.combinedCovariance!.c12.re, bosmaRef.c12.re, 1e-12, 'Bosma C12.re');
    approx(step.combinedCovariance!.c12.im, bosmaRef.c12.im, 1e-12, 'Bosma C12.im');

    // Check absolute W/Hz scaling
    const absCov = scaleCovarianceToAbsolute(step.combinedCovariance!, STANDARD_NOISE_TEMP_K);
    assert.equal(absCov.normalization, 'absolute-w-per-hz');
    approx(absCov.c11.re, bosmaRef.c11.re * K_B_T0_W_PER_HZ, 1e-32, 'absolute W/Hz scale');
  });

  it('10. detects violations of Hermitian symmetry in covariance matrices', () => {
    const nonHerm: NoiseWaveCovarianceMatrix = {
      c11: complex(1.0, 0),
      c12: complex(0.3, 0.2),
      c21: complex(0.3, 0.2), // NOT conj(c12)!
      c22: complex(1.0, 0),
      normalization: 'normalized-kbt0',
      referenceTempK: STANDARD_NOISE_TEMP_K,
    };
    const v = validateCovarianceMatrix(nonHerm);
    assert.equal(v.isValid, false);
    assert.equal(v.isHermitian, false);
    assert.ok(v.hermitianResidual > CASCADE_HERMITIAN_TOL);
    assert.ok(v.diagnostics.some((d) => d.code === 'NON_HERMITIAN_COVARIANCE'));
  });

  it('11. detects non-positive-semidefinite covariance matrices (unphysical noise parameters)', () => {
    // Violates 4*Rn*Gopt >= Fmin - 1 (Fmin = 6 dB -> Fmin - 1 = 2.98, but Rn = 1 Ω gives t = 0.08)
    const badRec = makeNoiseRec({
      frequencyHz: 1e9,
      nfMinDb: 6.0,
      gammaOpt: { re: 0, im: 0 },
      rnOhm: 1,
      z0: 50,
    });
    const conv = noiseParametersToCovariance(MATCHED_LNA_S, badRec);
    assert.equal(conv.ok, false);
    assert.equal(conv.chainValidation?.isPositiveSemidefinite, false);
    assert.ok(conv.diagnostics.some((d) => d.code === 'NON_PSD_COVARIANCE'));

    // Also test direct eigenvalue check
    const negEig: NoiseWaveCovarianceMatrix = {
      c11: complex(0.5, 0),
      c12: complex(1.0, 0),
      c21: complex(1.0, 0),
      c22: complex(0.5, 0),
      normalization: 'normalized-kbt0',
      referenceTempK: STANDARD_NOISE_TEMP_K,
    };
    const v = validateCovarianceMatrix(negEig);
    assert.equal(v.isPositiveSemidefinite, false);
    approx(v.minEigenvalue, -0.5, 1e-12);
  });

  it('12. detects singular network connection equations (1 - S22^A * S11^B = 0)', () => {
    const sA: TwoPortSParameters = {
      s11: complex(0, 0),
      s12: complex(0.5, 0),
      s21: complex(0.5, 0),
      s22: complex(1, 0),
    };
    const sB: TwoPortSParameters = {
      s11: complex(1, 0),
      s12: complex(0.5, 0),
      s21: complex(0.5, 0),
      s22: complex(0, 0),
    };
    const zeroCov = buildPassiveNoiseWaveCovariance(
      { s11: complex(0, 0), s12: complex(1, 0), s21: complex(1, 0), s22: complex(0, 0) }
    );
    const step = cascadeTwoPortNoiseStep(sA, zeroCov, sB, zeroCov);
    assert.equal(step.ok, false);
    assert.equal(step.singular, true);

    const f = 1e9;
    const stA = makeStage({
      id: 'sa',
      name: 'Short Out',
      freqs: [f],
      sParams: sA,
      noiseRecs: [makeNoiseRec({ frequencyHz: f, nfMinDb: 1.0, rnOhm: 20 })],
    });
    const stB = makeStage({
      id: 'sb',
      name: 'Short In',
      freqs: [f],
      sParams: sB,
      noiseRecs: [makeNoiseRec({ frequencyHz: f, nfMinDb: 1.0, rnOhm: 20 })],
    });
    const res = analyzeCascadedNoise({
      stages: [stA, stB],
      referenceImpedanceOhm: 50,
      sourceGamma: complex(0, 0),
      loadGamma: complex(0, 0),
    });
    assert.equal(res.points[0].status, 'singular-connection');
    assert.equal(res.singularPointCount, 1);
  });

  it('13. rejects mismatched or invalid reference impedances Z0', () => {
    const f = 1e9;
    const s50 = makeMatchedAttenuatorStage('s50', '50Ω Stage', 3, [f], 50);
    const s75 = makeMatchedAttenuatorStage('s75', '75Ω Stage', 3, [f], 75);
    const res = analyzeCascadedNoise({
      stages: [s50, s75],
      referenceImpedanceOhm: 50,
      sourceGamma: complex(0, 0),
      loadGamma: complex(0, 0),
    });
    assert.equal(res.ok, false);
    assert.ok(res.diagnostics.some((d) => d.code === 'STAGE_SPARAM_Z0_MISMATCH'));
  });

  it('14. handles missing frequency data cleanly without crashing', () => {
    const s1 = makeMatchedAttenuatorStage('s1', 'Stage 1', 3, [1e9, 2e9]);
    const s2 = makeMatchedAttenuatorStage('s2', 'Stage 2', 3, [3e9, 4e9]);
    const res = analyzeCascadedNoise({
      stages: [s1, s2],
      referenceImpedanceOhm: 50,
      sourceGamma: complex(0, 0),
      loadGamma: complex(0, 0),
    });
    assert.equal(res.ok, false);
    assert.equal(res.commonFrequenciesHz.length, 0);
    assert.ok(res.diagnostics.some((d) => d.code === 'NO_COMMON_FREQUENCIES'));
  });

  it('15. excludes unaligned frequencies rather than silently interpolating', () => {
    const s1 = makeMatchedAttenuatorStage('s1', 'Stage 1', 3, [1e9, 2e9, 3e9]);
    const s2 = makeMatchedAttenuatorStage('s2', 'Stage 2', 3, [1e9, 3e9]);
    const res = analyzeCascadedNoise({
      stages: [s1, s2],
      referenceImpedanceOhm: 50,
      sourceGamma: complex(0, 0),
      loadGamma: complex(0, 0),
    });
    assert.equal(res.ok, true);
    assert.deepEqual(res.commonFrequenciesHz, [1e9, 3e9]);
    assert.deepEqual(res.excludedFrequenciesHz, [2e9]);
    assert.ok(res.diagnostics.some((d) => d.code === 'EXCLUDED_UNALIGNED_FREQUENCIES'));
  });

  it('16. recovers equivalent noise parameters (Fmin, Γopt, Rn) accurately for multi-stage bilateral cascade', () => {
    const f = 2.4e9;
    const s1 = makeStage({
      id: 'st1',
      name: 'Stage 1',
      freqs: [f],
      sParams: MISMATCHED_LNA_S,
      noiseRecs: [makeNoiseRec({ frequencyHz: f, nfMinDb: 1.0, gammaOpt: { re: 0.4, im: -0.2 }, rnOhm: 20 })],
    });
    const s2 = makeStage({
      id: 'st2',
      name: 'Stage 2',
      freqs: [f],
      sParams: MISMATCHED_STAGE2_S,
      noiseRecs: [makeNoiseRec({ frequencyHz: f, nfMinDb: 4.0, gammaOpt: { re: -0.25, im: 0.3 }, rnOhm: 35 })],
    });
    const res = analyzeCascadedNoise({
      stages: [s1, s2],
      referenceImpedanceOhm: 50,
      sourceGamma: complex(0, 0),
      loadGamma: complex(0, 0),
    });
    const eq = res.points[0].equivalentNoiseParameters!;
    assert.equal(eq.status, 'valid');
    assert.ok(eq.fMin! >= 1);
    assert.ok(eq.rnOhm! > 0);
    assert.ok(eq.verificationPointCount >= 5);
    assert.ok(eq.verificationMaxErrorDb! < 1e-9, `max error ${eq.verificationMaxErrorDb}`);
  });

  it('17. verifies direct noise-wave F(ΓS) agrees with reconstructed IEEE equation across passive grid', () => {
    const f = 2.4e9;
    const s1 = makeStage({
      id: 'st1',
      name: 'Stage 1',
      freqs: [f],
      sParams: MISMATCHED_LNA_S,
      noiseRecs: [makeNoiseRec({ frequencyHz: f, nfMinDb: 1.3, gammaOpt: { re: 0.3, im: 0.25 }, rnOhm: 18 })],
    });
    const s2 = makeStage({
      id: 'st2',
      name: 'Stage 2',
      freqs: [f],
      sParams: MISMATCHED_STAGE2_S,
      noiseRecs: [makeNoiseRec({ frequencyHz: f, nfMinDb: 3.5, gammaOpt: { re: -0.2, im: -0.3 }, rnOhm: 28 })],
    });
    const res = analyzeCascadedNoise({
      stages: [s1, s2],
      referenceImpedanceOhm: 50,
      sourceGamma: complex(0, 0),
      loadGamma: complex(0, 0),
    });
    const pt = res.points[0];
    const eq = pt.equivalentNoiseParameters!;
    const eqRec = makeNoiseRec({
      frequencyHz: f,
      nfMinDb: eq.nfMinDb!,
      gammaOpt: eq.gammaOpt!,
      rnOhm: eq.rnOhm!,
      z0: 50,
    });

    const probes = [
      complex(0, 0),
      complex(0.4, 0.2),
      complex(-0.5, 0.3),
      complex(0.1, -0.6),
      complexFromPolar(0.7, (145 * Math.PI) / 180),
    ];
    for (const g of probes) {
      const wave = evaluateNoiseFactorFromCovariance(
        pt.combinedSParams!,
        pt.combinedCovarianceNormalized!,
        g
      );
      const ieee = evaluateNoiseFigureAtSource(eqRec, g);
      assert.equal(wave.ok, true);
      assert.equal(ieee.status, 'valid');
      approx(wave.noiseFactor!, ieee.noiseFactor!, 1e-9, `agree at ${g.re}+j${g.im}`);
    }
  });

  it('18. integrates stability diagnostics and distinguishes conditional instability from singularity', () => {
    const f = 2.4e9;
    const fet = makeStage({
      id: 'fet',
      name: 'Conditional FET',
      freqs: [f],
      sParams: CONDITIONAL_FET_S,
      noiseRecs: [makeNoiseRec({ frequencyHz: f, nfMinDb: 0.9, gammaOpt: { re: 0.5, im: 0.3 }, rnOhm: 25 })],
    });
    const pad = makeMatchedAttenuatorStage('pad', '1 dB Pad', 1, [f]);
    const res = analyzeCascadedNoise({
      stages: [fet, pad],
      referenceImpedanceOhm: 50,
      sourceGamma: complex(0, 0),
      loadGamma: complex(0, 0),
    });
    const pt = res.points[0];
    assert.equal(pt.status, 'valid'); // NOT a numerical singularity
    assert.equal(pt.hasStabilityWarning, true);
    assert.equal(pt.stageContributions[0].stageStability.classification, 'potentially-conditionally-stable');
    assert.ok(res.unstablePointCount === 1);
  });

  it('19. rejects invalid/empty stage datasets and stages exceeding safe limit', () => {
    const emptyRes = analyzeCascadedNoise({
      stages: [],
      referenceImpedanceOhm: 50,
      sourceGamma: complex(0, 0),
      loadGamma: complex(0, 0),
    });
    assert.equal(emptyRes.ok, false);
    assert.ok(emptyRes.diagnostics.some((d) => d.code === 'NO_STAGES'));

    const manyStages = Array.from({ length: 13 }, (_, i) =>
      makeMatchedAttenuatorStage(`p${i}`, `Pad ${i}`, 1, [1e9])
    );
    const tooMany = analyzeCascadedNoise({
      stages: manyStages,
      referenceImpedanceOhm: 50,
      sourceGamma: complex(0, 0),
      loadGamma: complex(0, 0),
    });
    assert.equal(tooMany.ok, false);
    assert.ok(tooMany.diagnostics.some((d) => d.code === 'TOO_MANY_STAGES'));
  });

  it('20. integrates cascaded noise results into embedded Two-Port and standalone CSV/HTML reports', () => {
    const f = 2.4e9;
    const s1 = makeStage({
      id: 'st1',
      name: 'Input LNA',
      freqs: [f],
      sParams: MISMATCHED_LNA_S,
      noiseRecs: [makeNoiseRec({ frequencyHz: f, nfMinDb: 1.2, rnOhm: 20 })],
    });
    const s2 = makeMatchedAttenuatorStage('pad', '6 dB Pad', 6, [f]);
    const res = analyzeCascadedNoise({
      stages: [s1, s2],
      referenceImpedanceOhm: 50,
      sourceGamma: complex(0, 0),
      loadGamma: complex(0, 0),
    });
    const reportPayload = buildCascadedNoiseReportData({
      label: 'Receiver Chain',
      stages: [s1, s2],
      result: res,
      selectedIndex: 0,
    })!;

    // Embedded in Two-Port report
    const tp = buildTwoPortReportData({
      label: 'RX Two-Port',
      mode: 'cascade',
      referenceImpedanceOhm: 50,
      sweepConfig: { startHz: f, stopHz: f, points: 1, spacing: 'linear' },
      selectedIndex: 0,
      activeDataset: s1.sParameterDataset,
      cascadedNoise: reportPayload,
    });
    const embCsv = formatEngineeringReportCsv(buildTwoPortStandaloneReport(tp));
    const embHtml = formatEngineeringReportHtml(buildTwoPortStandaloneReport(tp));
    assert.ok(embCsv.includes('Cascaded Noise Summary'));
    assert.ok(embCsv.includes('Cascaded Noise Contribution'));
    assert.ok(embHtml.includes('Mismatch-Aware Cascaded RF Noise-Wave Analysis'));
    assert.ok(embHtml.includes('Receiver Chain'));

    // Standalone report
    const stReport = buildCascadedNoiseStandaloneReport(reportPayload, 'Standalone RX');
    const stCsv = formatEngineeringReportCsv(stReport);
    const stHtml = formatEngineeringReportHtml(stReport);
    assert.ok(stCsv.includes('Cascaded Noise PSD'));
    assert.ok(stHtml.includes('Standalone RX'));
    assert.ok(stHtml.includes('Input LNA'));
  });

  it('21. preserves full backward compatibility for legacy Two-Port reports without cascadedNoise', () => {
    const s1 = makeMatchedAttenuatorStage('s1', 'Legacy Stage', 3, [1e9]);
    const tpLegacy = buildTwoPortReportData({
      label: 'Legacy Report',
      mode: 'single',
      referenceImpedanceOhm: 50,
      sweepConfig: { startHz: 1e9, stopHz: 1e9, points: 1, spacing: 'linear' },
      selectedIndex: 0,
      activeDataset: s1.sParameterDataset,
    });
    assert.equal(tpLegacy.cascadedNoise, undefined);
    const csv = formatEngineeringReportCsv(buildTwoPortStandaloneReport(tpLegacy));
    const html = formatEngineeringReportHtml(buildTwoPortStandaloneReport(tpLegacy));
    assert.ok(csv.includes('Legacy Report'));
    assert.ok(!csv.includes('Cascaded Noise Summary'));
    assert.ok(!html.includes('Mismatch-Aware Cascaded RF Noise-Wave Analysis'));
  });

  it('22. flags near-singular interstage loops and handles zero-transmission recovery gracefully', () => {
    const f = 1e9;
    // Near-singular: S22^A * S11^B = 0.9999999 => |1 - prod| = 1e-7 <= 1e-6 (near-singular warning)
    const sA: TwoPortSParameters = {
      s11: complex(0, 0),
      s12: complex(0.01, 0),
      s21: complex(0.01, 0),
      s22: complex(0.9999999, 0),
    };
    const sB: TwoPortSParameters = {
      s11: complex(1, 0),
      s12: complex(0.01, 0),
      s21: complex(0.01, 0),
      s22: complex(0, 0),
    };
    const stA = makeStage({
      id: 'na',
      name: 'NearSing A',
      freqs: [f],
      sParams: sA,
      noiseRecs: [makeNoiseRec({ frequencyHz: f, nfMinDb: 1.0, rnOhm: 20 })],
    });
    const stB = makeStage({
      id: 'nb',
      name: 'NearSing B',
      freqs: [f],
      sParams: sB,
      noiseRecs: [makeNoiseRec({ frequencyHz: f, nfMinDb: 1.0, rnOhm: 20 })],
    });
    const res = analyzeCascadedNoise({
      stages: [stA, stB],
      referenceImpedanceOhm: 50,
      sourceGamma: complex(0, 0),
      loadGamma: complex(0, 0),
    });
    assert.ok(
      res.points[0].diagnostics.some((d) => d.code === 'NEAR_SINGULAR_CONNECTION'),
      'emits NEAR_SINGULAR_CONNECTION warning'
    );

    // Zero forward transmission S21 = 0: recovery reports no-transmission cleanly
    const zeroS: TwoPortSParameters = {
      s11: complex(0, 0),
      s12: complex(0, 0),
      s21: complex(0, 0),
      s22: complex(0, 0),
    };
    const cZero = buildPassiveNoiseWaveCovariance(zeroS);
    const eqZero = recoverEquivalentNoiseParameters(zeroS, cZero, 50);
    assert.equal(eqZero.status, 'no-transmission');
    assert.equal(eqZero.fMin, null);
    assert.ok(complexMag(complex(0, 0)) === 0);
  });
});
