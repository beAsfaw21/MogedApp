import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  analyzeTwoPortGainDataset,
  buildGainReportData,
  computeAvailablePowerGain,
  computeConstantGainCircle,
  computeLoadedReflections,
  computeMaxGains,
  computeOperatingPowerGain,
  computeTransducerPowerGain,
  evaluateTwoPortGainPoint,
  linearGainToDb,
  solveSimultaneousConjugateMatch,
} from './gainAnalysis.ts';
import {
  buildTwoPortDataset,
  buildTwoPortReportData,
} from './sParameters.ts';
import { parseTouchstoneS2P } from './touchstone.ts';
import { analyzeTwoPortStabilityPoint } from './stabilityAnalysis.ts';
import {
  complex,
  complexAdd,
  complexConj,
  complexFromPolar,
  complexMag,
  complexSub,
} from './complexImpedance.ts';
import {
  formatEngineeringReportCsv,
  formatEngineeringReportHtml,
} from './measurementEngine.ts';
import type { TwoPortSParameters } from '../../types/virtualLabSParameters.ts';
import type { EngineeringReportData } from '../../types/virtualLabMeasurements.ts';

function approx(actual: number, expected: number, tol = 1e-6, label = '') {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${label ? `${label}: ` : ''}expected ${expected}, got ${actual} (diff=${Math.abs(actual - expected)})`
  );
}

// Non-reciprocal bilateral unconditionally stable transistor-like network
const BILATERAL_STABLE: TwoPortSParameters = {
  s11: complex(0.3, -0.2),
  s12: complex(0.08, 0.04),
  s21: complex(1.8, -0.6),
  s22: complex(0.25, 0.35),
};

// Classic conditionally stable bilateral microwave transistor (Pozar Ex. 12.1 style)
const CONDITIONAL_FET: TwoPortSParameters = {
  s11: complexFromPolar(0.894, (-60.6 * Math.PI) / 180),
  s21: complexFromPolar(3.122, (123.6 * Math.PI) / 180),
  s12: complexFromPolar(0.02, (62.4 * Math.PI) / 180),
  s22: complexFromPolar(0.781, (-27.6 * Math.PI) / 180),
};

// 6 dB matched attenuator (S12 = S21 = 0.5, S11 = S22 = 0)
const ATTENUATOR_6DB: TwoPortSParameters = {
  s11: complex(0, 0),
  s12: complex(0.5, 0),
  s21: complex(0.5, 0),
  s22: complex(0, 0),
};

describe('RF Gain Circles & Simultaneous Conjugate Matching', () => {
  it('1. computes exact unity gains for an ideal matched through network', () => {
    const through: TwoPortSParameters = {
      s11: complex(0, 0),
      s12: complex(1, 0),
      s21: complex(1, 0),
      s22: complex(0, 0),
    };
    const gp = computeOperatingPowerGain(through, complex(0, 0));
    const ga = computeAvailablePowerGain(through, complex(0, 0));
    const gt = computeTransducerPowerGain(through, complex(0, 0), complex(0, 0));
    const maxG = computeMaxGains(1e9, through);

    assert.equal(gp.status, 'valid');
    assert.equal(ga.status, 'valid');
    assert.equal(gt.status, 'valid');
    approx(gp.linear!, 1, 1e-12, 'G_P');
    approx(gp.db!, 0, 1e-12, 'G_P dB');
    approx(ga.linear!, 1, 1e-12, 'G_A');
    approx(ga.db!, 0, 1e-12, 'G_A dB');
    approx(gt.linear!, 1, 1e-12, 'G_T');
    approx(gt.db!, 0, 1e-12, 'G_T dB');
    // Through sits on K=1, |Δ|=1 boundary so MAG must be suppressed while MSG = 0 dB
    assert.equal(maxG.mag.status, 'unstable-region');
    assert.equal(maxG.msg.status, 'valid');
    approx(maxG.msg.db!, 0, 1e-12, 'MSG dB');
  });

  it('2. computes exact gains, MAG, and MSG for a 6 dB matched attenuator', () => {
    const gp = computeOperatingPowerGain(ATTENUATOR_6DB, complex(0, 0));
    const ga = computeAvailablePowerGain(ATTENUATOR_6DB, complex(0, 0));
    const gt = computeTransducerPowerGain(ATTENUATOR_6DB, complex(0, 0), complex(0, 0));
    const maxG = computeMaxGains(2e9, ATTENUATOR_6DB);
    const expectedDb = 10 * Math.log10(0.25);

    approx(gp.linear!, 0.25, 1e-12, 'G_P');
    approx(gp.db!, expectedDb, 1e-9, 'G_P dB');
    approx(ga.linear!, 0.25, 1e-12, 'G_A');
    approx(gt.linear!, 0.25, 1e-12, 'G_T');
    assert.equal(maxG.mag.status, 'valid');
    approx(maxG.mag.linear!, 0.25, 1e-9, 'MAG');
    approx(maxG.mag.db!, expectedDb, 1e-9, 'MAG dB');
    assert.equal(maxG.msg.status, 'valid');
    approx(maxG.msg.db!, 0, 1e-12, 'MSG dB');
  });

  it('3. computes available power gain G_A with complex source mismatch independently of Γ_L', () => {
    const gS = complex(0.35, -0.4);
    const ev1 = evaluateTwoPortGainPoint(1e9, 50, BILATERAL_STABLE, gS, complex(0, 0));
    const ev2 = evaluateTwoPortGainPoint(1e9, 50, BILATERAL_STABLE, gS, complex(-0.5, 0.3));
    const direct = computeAvailablePowerGain(BILATERAL_STABLE, gS);

    assert.equal(ev1.availableGain.status, 'valid');
    assert.equal(ev2.availableGain.status, 'valid');
    approx(ev1.availableGain.linear!, ev2.availableGain.linear!, 1e-12, 'G_A independent of Γ_L');
    approx(ev1.availableGain.linear!, direct.linear!, 1e-12, 'G_A direct');

    // Manual formula check: [(1-|Γ_S|^2)|S21|^2] / [(1-|Γ_out|^2)|1-S11*Γ_S|^2]
    const gSMagSq = gS.re * gS.re + gS.im * gS.im;
    const s21MagSq = BILATERAL_STABLE.s21.re ** 2 + BILATERAL_STABLE.s21.im ** 2;
    const { gammaOut, outDenom } = computeLoadedReflections(BILATERAL_STABLE, gS, complex(0, 0));
    const expected =
      ((1 - gSMagSq) * s21MagSq) /
      ((1 - complexMag(gammaOut!) ** 2) * complexMag(outDenom) ** 2);
    approx(direct.linear!, expected, 1e-12, 'G_A manual formula');
  });

  it('4. computes operating power gain G_P with complex load mismatch independently of Γ_S', () => {
    const gL = complex(-0.25, 0.45);
    const ev1 = evaluateTwoPortGainPoint(1e9, 50, BILATERAL_STABLE, complex(0, 0), gL);
    const ev2 = evaluateTwoPortGainPoint(1e9, 50, BILATERAL_STABLE, complex(0.6, -0.2), gL);
    const direct = computeOperatingPowerGain(BILATERAL_STABLE, gL);

    assert.equal(ev1.operatingGain.status, 'valid');
    assert.equal(ev2.operatingGain.status, 'valid');
    approx(ev1.operatingGain.linear!, ev2.operatingGain.linear!, 1e-12, 'G_P independent of Γ_S');
    approx(ev1.operatingGain.linear!, direct.linear!, 1e-12, 'G_P direct');

    const gLMagSq = gL.re * gL.re + gL.im * gL.im;
    const s21MagSq = BILATERAL_STABLE.s21.re ** 2 + BILATERAL_STABLE.s21.im ** 2;
    const { gammaIn, inDenom } = computeLoadedReflections(BILATERAL_STABLE, complex(0, 0), gL);
    const expected =
      ((1 - gLMagSq) * s21MagSq) /
      ((1 - complexMag(gammaIn!) ** 2) * complexMag(inDenom) ** 2);
    approx(direct.linear!, expected, 1e-12, 'G_P manual formula');
  });

  it('5. computes transducer power gain G_T on a non-reciprocal bilateral network (S12 ≠ S21)', () => {
    const gS = complex(0.2, 0.3);
    const gL = complex(-0.3, 0.25);
    const gt = computeTransducerPowerGain(BILATERAL_STABLE, gS, gL);
    const ga = computeAvailablePowerGain(BILATERAL_STABLE, gS);
    const gp = computeOperatingPowerGain(BILATERAL_STABLE, gL);

    assert.equal(gt.status, 'valid');
    assert.notEqual(
      complexMag(complexSub(BILATERAL_STABLE.s12, BILATERAL_STABLE.s21)),
      0,
      'network must be non-reciprocal'
    );
    // Fundamental identity: for passive stable networks, G_T <= G_A and G_T <= G_P
    assert.ok(gt.linear! <= ga.linear! + 1e-12, 'G_T <= G_A');
    assert.ok(gt.linear! <= gp.linear! + 1e-12, 'G_T <= G_P');
    // Verify equivalent factorized form G_T = G_A(Γ_S) * (1-|Γ_L|^2)(1-|Γ_out|^2) / |1 - Γ_out*Γ_L|^2
    const { gammaOut } = computeLoadedReflections(BILATERAL_STABLE, gS, gL);
    const mismatch = complexSub(complex(1, 0), complex(
      gammaOut!.re * gL.re - gammaOut!.im * gL.im,
      gammaOut!.re * gL.im + gammaOut!.im * gL.re
    ));
    const expected =
      ga.linear! *
      (((1 - complexMag(gL) ** 2) * (1 - complexMag(gammaOut!) ** 2)) /
        (complexMag(mismatch) ** 2));
    approx(gt.linear!, expected, 1e-10, 'G_T factorized identity');
  });

  it('6. computes loaded Γ_in / Γ_out and detects singular denominators', () => {
    const sSingular: TwoPortSParameters = {
      s11: complex(0.5, 0),
      s12: complex(0.2, 0),
      s21: complex(1.0, 0),
      s22: complex(2.0, 0),
    };
    // 1 - S22*Γ_L = 0 when Γ_L = 0.5
    const refl = computeLoadedReflections(sSingular, complex(0, 0), complex(0.5, 0));
    assert.equal(refl.inSingular, true);
    assert.equal(refl.gammaIn, null);
    assert.equal(refl.outSingular, false);
    assert.ok(refl.gammaOut !== null);
    const gp = computeOperatingPowerGain(sSingular, complex(0.5, 0));
    assert.equal(gp.status, 'singular');
    assert.equal(gp.linear, null);
  });

  it('7. converts linear gain to dB and rejects zero, negative, and non-finite inputs', () => {
    approx(linearGainToDb(1)!, 0, 1e-12);
    approx(linearGainToDb(10)!, 10, 1e-12);
    approx(linearGainToDb(100)!, 20, 1e-12);
    approx(linearGainToDb(0.25)!, -6.020599913, 1e-6);
    assert.equal(linearGainToDb(0), null);
    assert.equal(linearGainToDb(-5), null);
    assert.equal(linearGainToDb(Number.NaN), null);
    assert.equal(linearGainToDb(Number.POSITIVE_INFINITY), null);
  });

  it('8. verifies constant available-gain (G_A) circles in Γ_S plane across 8 angles', () => {
    const targetDb = 6.0;
    const circle = computeConstantGainCircle({
      kind: 'available',
      sParams: BILATERAL_STABLE,
      targetGainDb: targetDb,
      frequencyHz: 1e9,
    });
    assert.equal(circle.status, 'valid');
    assert.equal(circle.plane, 'source');
    assert.ok(circle.center && circle.radius !== null && circle.radius > 0);

    for (let i = 0; i < 8; i++) {
      const theta = (i * 2 * Math.PI) / 8;
      const gS = complexAdd(circle.center, complexFromPolar(circle.radius, theta));
      if (complexMag(gS) >= 0.999) continue; // only evaluate inside passive disk
      const ga = computeAvailablePowerGain(BILATERAL_STABLE, gS);
      assert.equal(ga.status, 'valid', `angle ${i} should give valid G_A`);
      approx(ga.db!, targetDb, 1e-6, `G_A on circle angle ${i}`);
    }
  });

  it('9. verifies constant operating-gain (G_P) circles in Γ_L plane across 8 angles', () => {
    const targetDb = 6.0;
    const circle = computeConstantGainCircle({
      kind: 'operating',
      sParams: BILATERAL_STABLE,
      targetGainDb: targetDb,
      frequencyHz: 1e9,
    });
    assert.equal(circle.status, 'valid');
    assert.equal(circle.plane, 'load');
    assert.ok(circle.center && circle.radius !== null && circle.radius > 0);

    for (let i = 0; i < 8; i++) {
      const theta = (i * 2 * Math.PI) / 8;
      const gL = complexAdd(circle.center, complexFromPolar(circle.radius, theta));
      if (complexMag(gL) >= 0.999) continue;
      const gp = computeOperatingPowerGain(BILATERAL_STABLE, gL);
      assert.equal(gp.status, 'valid', `angle ${i} should give valid G_P`);
      approx(gp.db!, targetDb, 1e-6, `G_P on circle angle ${i}`);
    }
  });

  it('10. verifies constant transducer-gain (G_T) circles against direct computeTransducerPowerGain', () => {
    const fixedS = complex(0.2, -0.15);
    const maxAvail = computeAvailablePowerGain(BILATERAL_STABLE, fixedS);
    const targetDb = maxAvail.db! - 2.0;

    const loadCircle = computeConstantGainCircle({
      kind: 'transducer-load',
      sParams: BILATERAL_STABLE,
      targetGainDb: targetDb,
      fixedGamma: fixedS,
    });
    assert.equal(loadCircle.status, 'valid');
    assert.equal(loadCircle.plane, 'load');
    assert.ok(loadCircle.center && loadCircle.radius !== null && loadCircle.radius > 0);

    for (let i = 0; i < 8; i++) {
      const theta = (i * 2 * Math.PI) / 8;
      const gL = complexAdd(loadCircle.center, complexFromPolar(loadCircle.radius, theta));
      const gt = computeTransducerPowerGain(BILATERAL_STABLE, fixedS, gL);
      assert.equal(gt.status, 'valid');
      approx(gt.db!, targetDb, 1e-6, `G_T load circle angle ${i}`);
    }

    // Target exceeding G_A(Γ_S) must be marked not-achievable
    const tooHigh = computeConstantGainCircle({
      kind: 'transducer-load',
      sParams: BILATERAL_STABLE,
      targetGainDb: maxAvail.db! + 1.0,
      fixedGamma: fixedS,
    });
    assert.equal(tooHigh.status, 'not-achievable');
    assert.equal(tooHigh.center, null);

    // Also verify transducer-source circle
    const fixedL = complex(-0.15, 0.25);
    const maxOp = computeOperatingPowerGain(BILATERAL_STABLE, fixedL);
    const srcCircle = computeConstantGainCircle({
      kind: 'transducer-source',
      sParams: BILATERAL_STABLE,
      targetGainDb: maxOp.db! - 1.5,
      fixedGamma: fixedL,
    });
    assert.equal(srcCircle.status, 'valid');
    assert.equal(srcCircle.plane, 'source');
    for (let i = 0; i < 8; i++) {
      const theta = (i * 2 * Math.PI) / 8;
      const gS = complexAdd(srcCircle.center!, complexFromPolar(srcCircle.radius!, theta));
      const gt = computeTransducerPowerGain(BILATERAL_STABLE, gS, fixedL);
      assert.equal(gt.status, 'valid');
      approx(gt.db!, maxOp.db! - 1.5, 1e-6, `G_T source circle angle ${i}`);
    }
  });

  it('11. solves simultaneous conjugate matching on an unconditionally stable non-reciprocal bilateral network', () => {
    const stab = analyzeTwoPortStabilityPoint(1e9, BILATERAL_STABLE);
    assert.equal(stab.classification, 'unconditionally-stable');

    const scm = solveSimultaneousConjugateMatch(1e9, BILATERAL_STABLE);
    assert.equal(scm.status, 'feasible-solution');
    assert.ok(scm.recommendedSolutionId !== null);
    const rec = scm.solutions.find((sol) => sol.id === scm.recommendedSolutionId)!;
    assert.equal(rec.isFeasible, true);
    assert.equal(rec.isGammaSPassive, true);
    assert.equal(rec.isGammaLPassive, true);
    assert.ok(rec.gammaSMag < 1 && rec.gammaLMag < 1);
  });

  it('12. satisfies coupled SCM equations (Γ_S=Γ_in*, Γ_L=Γ_out*) and G_T = G_A = G_P = MAG', () => {
    const scm = solveSimultaneousConjugateMatch(1e9, BILATERAL_STABLE);
    const maxG = computeMaxGains(1e9, BILATERAL_STABLE);
    const rec = scm.solutions.find((sol) => sol.id === scm.recommendedSolutionId)!;

    assert.ok(rec.sourceResidual !== null && rec.sourceResidual < 1e-9, `source residual=${rec.sourceResidual}`);
    assert.ok(rec.loadResidual !== null && rec.loadResidual < 1e-9, `load residual=${rec.loadResidual}`);
    approx(complexMag(complexSub(rec.gammaS, complexConj(rec.gammaIn!))), 0, 1e-9);
    approx(complexMag(complexSub(rec.gammaL, complexConj(rec.gammaOut!))), 0, 1e-9);

    approx(rec.transducerGain.db!, maxG.mag.db!, 1e-7, 'G_T == MAG');
    approx(rec.availableGain.db!, maxG.mag.db!, 1e-7, 'G_A == MAG');
    approx(rec.operatingGain.db!, maxG.mag.db!, 1e-7, 'G_P == MAG');
  });

  it('13. separates feasible passive root from infeasible active root, and rejects conditionally stable SCM', () => {
    const scmStable = solveSimultaneousConjugateMatch(1e9, BILATERAL_STABLE);
    assert.equal(scmStable.solutions.length, 2);
    const feasible = scmStable.solutions.filter((s) => s.isFeasible);
    const infeasible = scmStable.solutions.filter((s) => !s.isFeasible);
    assert.equal(feasible.length, 1);
    assert.equal(infeasible.length, 1);
    assert.equal(scmStable.recommendedSolutionId, feasible[0].id);

    const scmCond = solveSimultaneousConjugateMatch(1e9, CONDITIONAL_FET);
    assert.equal(scmCond.status, 'no-passive-solution');
    assert.equal(scmCond.recommendedSolutionId, null);
  });

  it('14. flags active terminations (|Γ| > 1) and refuses to emit fake finite G_T', () => {
    const ev = evaluateTwoPortGainPoint(
      1e9,
      50,
      BILATERAL_STABLE,
      complex(1.2, 0),
      complex(0, 0)
    );
    assert.equal(ev.isGammaSPassive, false);
    assert.equal(ev.isGammaLPassive, true);
    assert.equal(ev.transducerGain.status, 'invalid-data');
    assert.equal(ev.transducerGain.linear, null);
    assert.equal(ev.availableGain.status, 'invalid-data');
    assert.ok(ev.diagnostics.some((d) => d.code === 'ACTIVE_GAMMA_S'));
  });

  it('15. verifies stability-aware SCM solution carries classification and positive stability margin', () => {
    const scm = solveSimultaneousConjugateMatch(1e9, BILATERAL_STABLE);
    const rec = scm.solutions.find((sol) => sol.id === scm.recommendedSolutionId)!;
    assert.equal(rec.stabilityClassification, 'unconditionally-stable');
    assert.ok(rec.stabilityMargin !== null && rec.stabilityMargin > 0);
  });

  it('16. enforces MAG vs MSG validity conditions across stable, conditional, and unilateral networks', () => {
    // Conditional FET: K < 1 => MAG suppressed, MSG valid
    const condMax = computeMaxGains(1e9, CONDITIONAL_FET);
    assert.equal(condMax.mag.status, 'unstable-region');
    assert.equal(condMax.mag.db, null);
    assert.equal(condMax.msg.status, 'valid');
    approx(condMax.msg.linear!, 3.122 / 0.02, 1e-6, 'MSG = |S21/S12|');

    // Unilateral network (S12 = 0): G_TU,max computed, MSG singular
    const uni: TwoPortSParameters = {
      s11: complex(0.5, 0),
      s12: complex(0, 0),
      s21: complex(2.0, 0),
      s22: complex(0.4, 0),
    };
    const uniMax = computeMaxGains(1e9, uni);
    assert.equal(uniMax.mag.status, 'valid');
    approx(uniMax.mag.linear!, 4 / ((1 - 0.25) * (1 - 0.16)), 1e-9, 'G_TU,max');
    assert.equal(uniMax.msg.status, 'singular');

    const uniScm = solveSimultaneousConjugateMatch(1e9, uni);
    assert.equal(uniScm.status, 'feasible-solution');
    const uniSol = uniScm.solutions[0];
    assert.equal(uniSol.method, 'unilateral-exact');
    approx(uniSol.gammaS.re, 0.5, 1e-12);
    approx(uniSol.gammaL.re, 0.4, 1e-12);
  });

  it('17. analyzes frequency-dependent gain sweeps with mixed stable and conditional points', () => {
    const ds = buildTwoPortDataset({
      id: 'mixed-sweep',
      name: 'Mixed Stability Amp',
      description: 'Test sweep',
      referenceImpedanceOhm: 50,
      sourceKind: 'ideal-model',
      equationsNote: 'Test',
      rawPoints: [
        { frequencyHz: 1e9, sParams: CONDITIONAL_FET },
        { frequencyHz: 2e9, sParams: BILATERAL_STABLE },
        { frequencyHz: 3e9, sParams: ATTENUATOR_6DB },
      ],
    });
    const sweep = analyzeTwoPortGainDataset(ds, complex(0, 0), complex(0, 0));
    assert.equal(sweep.summary.totalPoints, 3);
    assert.equal(sweep.summary.magValidCount, 2);
    assert.equal(sweep.summary.msgValidCount, 3);
    assert.equal(sweep.summary.scmFeasibleCount, 2);
    assert.ok(sweep.summary.peakMagDb !== null);
    assert.equal(sweep.summary.peakMagDb.frequencyHz, 2e9);
    assert.ok(sweep.summary.peakTransducerGainDb !== null);
  });

  it('18. handles singular, zero-transmission, non-finite, and degenerate gain circle inputs gracefully', () => {
    const zeroS21: TwoPortSParameters = {
      s11: complex(0.2, 0),
      s12: complex(0.1, 0),
      s21: complex(0, 0),
      s22: complex(0.2, 0),
    };
    assert.equal(computeOperatingPowerGain(zeroS21, complex(0, 0)).status, 'zero-transmission');
    assert.equal(computeAvailablePowerGain(zeroS21, complex(0, 0)).status, 'zero-transmission');
    assert.equal(computeTransducerPowerGain(zeroS21, complex(0, 0), complex(0, 0)).status, 'zero-transmission');
    assert.equal(computeConstantGainCircle({ kind: 'operating', sParams: zeroS21, targetGainDb: 0 }).status, 'singular');

    const nanS: TwoPortSParameters = {
      s11: complex(Number.NaN, 0),
      s12: complex(0.1, 0),
      s21: complex(1, 0),
      s22: complex(0.1, 0),
    };
    assert.equal(computeOperatingPowerGain(nanS, complex(0, 0)).status, 'invalid-data');
    assert.equal(solveSimultaneousConjugateMatch(1e9, nanS).status, 'invalid-data');
    assert.equal(computeConstantGainCircle({ kind: 'available', sParams: nanS, targetGainDb: 0 }).status, 'invalid-data');

    // Circle above MAG for unconditionally stable network is not achievable
    const maxG = computeMaxGains(1e9, BILATERAL_STABLE);
    const impossible = computeConstantGainCircle({
      kind: 'operating',
      sParams: BILATERAL_STABLE,
      targetGainDb: maxG.mag.db! + 2.0,
      frequencyHz: 1e9,
    });
    assert.equal(impossible.status, 'not-achievable');
    assert.equal(impossible.center, null);
  });

  it('19. integrates seamlessly with imported Touchstone v1 .s2p bilateral datasets', () => {
    const s2pText = [
      '! Bilateral stable RF amplifier sample',
      '# GHz S MA R 50',
      '1.0  0.36 -33.7  1.90 -18.4  0.09  26.6  0.43  54.5',
      '2.0  0.30 -40.0  1.50 -25.0  0.08  20.0  0.35  45.0',
    ].join('\n');
    const parsed = parseTouchstoneS2P(s2pText, { filename: 'bjt_amp.s2p' });
    assert.equal(parsed.ok, true);
    assert.ok(parsed.dataset !== null);

    const gainDs = analyzeTwoPortGainDataset(parsed.dataset, complex(0, 0), complex(0, 0));
    assert.equal(gainDs.points.length, 2);
    assert.equal(gainDs.sourceKind, 'imported-touchstone');
    assert.equal(gainDs.summary.scmFeasibleCount, 2);
    assert.equal(gainDs.summary.magValidCount, 2);

    const scm0 = gainDs.points[0].scm;
    assert.equal(scm0.status, 'feasible-solution');
    const rec = scm0.solutions.find((sol) => sol.id === scm0.recommendedSolutionId)!;
    assert.ok(rec.sourceResidual! < 1e-9);
    assert.ok(rec.loadResidual! < 1e-9);
  });

  it('20. emits gain & SCM metrics in CSV/HTML reports and preserves backward compatibility without gain', () => {
    const ds = buildTwoPortDataset({
      id: 'gain-report-test',
      name: 'Bilateral Amp Stage',
      description: 'Test',
      referenceImpedanceOhm: 50,
      sourceKind: 'ideal-model',
      equationsNote: 'Test',
      rawPoints: [{ frequencyHz: 1e9, sParams: BILATERAL_STABLE }],
    });
    const gainDs = analyzeTwoPortGainDataset(ds, complex(0, 0), complex(0, 0));
    const circle = computeConstantGainCircle({
      kind: 'operating',
      sParams: BILATERAL_STABLE,
      targetGainDb: 5,
      frequencyHz: 1e9,
    });
    const gainReport = buildGainReportData({
      gainDataset: gainDs,
      selectedIndex: 0,
      activeGainCircles: [circle],
    })!;

    const baseReport: EngineeringReportData = {
      title: 'Gain & SCM Verification Report',
      experimentId: 'gain-test',
      experimentName: 'Two-Port Gain & SCM',
      generatedAtIso: '2026-12-22T00:00:00.000Z',
      probedNodeName: 'Port 1/2',
      referenceNodeName: null,
      components: [],
      simulationConfig: { sampleRateHz: 0, sampleCount: 0, durationSec: 0, nyquistHz: 0, dfHz: 0 },
      measurements: [],
      comparisons: [],
      warnings: [],
      assumptions: ['Linear small-signal gain analysis only'],
      studentConclusion: '',
      twoPortSParameters: buildTwoPortReportData({
        label: 'Bilateral Amp',
        mode: 'single',
        referenceImpedanceOhm: 50,
        sweepConfig: { startHz: 1e9, stopHz: 1e9, points: 1, spacing: 'linear' },
        selectedIndex: 0,
        activeDataset: ds,
        gain: gainReport,
      }),
    };

    const csv = formatEngineeringReportCsv(baseReport);
    assert.ok(csv.includes('Gain Summary'));
    assert.ok(csv.includes('Gain Terminations & Stability'));
    assert.ok(csv.includes('Simultaneous Conjugate Match'));
    assert.ok(csv.includes('G_T='));
    assert.ok(csv.includes('MAG='));
    assert.ok(csv.includes('MSG='));

    const html = formatEngineeringReportHtml(baseReport);
    assert.ok(html.includes('RF Amplifier Gain &amp; Simultaneous Conjugate Matching'));
    assert.ok(html.includes('Noise circles'));
    assert.ok(html.includes('SCM'));

    // Backward compatibility: omitting `gain` must not emit gain sections
    const legacyReport: EngineeringReportData = {
      ...baseReport,
      twoPortSParameters: buildTwoPortReportData({
        label: 'Legacy Two-Port',
        mode: 'single',
        referenceImpedanceOhm: 50,
        sweepConfig: { startHz: 1e9, stopHz: 1e9, points: 1, spacing: 'linear' },
        selectedIndex: 0,
        activeDataset: ds,
      }),
    };
    const legacyCsv = formatEngineeringReportCsv(legacyReport);
    const legacyHtml = formatEngineeringReportHtml(legacyReport);
    assert.equal(legacyCsv.includes('Gain Summary'), false);
    assert.equal(legacyHtml.includes('RF Amplifier Gain &amp; Simultaneous Conjugate Matching'), false);
  });
});
