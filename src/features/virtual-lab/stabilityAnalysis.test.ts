import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  analyzeTwoPortStabilityDataset,
  analyzeTwoPortStabilityPoint,
  buildStabilityReportData,
  computeDeterminant,
  evaluateTerminationStability,
} from './stabilityAnalysis.ts';
import {
  buildTwoPortDataset,
  buildTwoPortReportData,
} from './sParameters.ts';
import {
  complex,
  complexFromPolar,
  complexMag,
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

describe('RF Two-Port Stability Analysis & Stability Circles', () => {
  it('1. evaluates ideal matched through on the unconditional stability boundary (K=1, |Δ|=1, μ=1, μ′=1)', () => {
    const s: TwoPortSParameters = {
      s11: complex(0, 0),
      s12: complex(1, 0),
      s21: complex(1, 0),
      s22: complex(0, 0),
    };
    const res = analyzeTwoPortStabilityPoint(1e9, s);
    assert.ok(res.delta && res.deltaMag !== null);
    approx(res.delta.re, -1, 1e-12, 'Δ.re');
    approx(res.delta.im, 0, 1e-12, 'Δ.im');
    approx(res.deltaMag, 1, 1e-12, '|Δ|');
    approx(res.k!, 1, 1e-12, 'K');
    approx(res.mu!, 1, 1e-12, 'μ');
    approx(res.muPrime!, 1, 1e-12, "μ'");
    assert.equal(res.satisfiesKDelta, false);
    assert.equal(res.classification, 'potentially-conditionally-stable');
  });

  it('2. classifies ideal 6 dB matched attenuator as unconditionally stable with exact analytical factors', () => {
    const s: TwoPortSParameters = {
      s11: complex(0, 0),
      s12: complex(0.5, 0),
      s21: complex(0.5, 0),
      s22: complex(0, 0),
    };
    const res = analyzeTwoPortStabilityPoint(2e9, s);
    approx(res.deltaMag!, 0.25, 1e-12, '|Δ|');
    approx(res.k!, 2.125, 1e-12, 'K');
    approx(res.mu!, 4, 1e-12, 'μ');
    approx(res.muPrime!, 4, 1e-12, "μ'");
    assert.equal(res.satisfiesKDelta, true);
    assert.equal(res.satisfiesMuCriteria, true);
    assert.equal(res.classification, 'unconditionally-stable');
  });

  it('3. classifies known conditionally stable microwave transistor as potentially conditionally stable', () => {
    // Classic Pozar Example 12.1 style FET (conditionally stable, |S11|<1, |S22|<1, K<1)
    const s: TwoPortSParameters = {
      s11: complexFromPolar(0.894, (-60.6 * Math.PI) / 180),
      s21: complexFromPolar(3.122, (123.6 * Math.PI) / 180),
      s12: complexFromPolar(0.02, (62.4 * Math.PI) / 180),
      s22: complexFromPolar(0.781, (-27.6 * Math.PI) / 180),
    };
    const res = analyzeTwoPortStabilityPoint(1e9, s);
    assert.ok(res.k !== null && res.k < 1, `Expected K < 1, got ${res.k}`);
    assert.ok(res.mu !== null && res.mu < 1, `Expected μ < 1, got ${res.mu}`);
    assert.equal(res.satisfiesKDelta, false);
    assert.equal(res.classification, 'potentially-conditionally-stable');
  });

  it('4. detects unstable termination condition and classifies as potentially-unstable', () => {
    // Simple active stage with |S11| = 0.5, |S22| = 0.8, S12 = S21 = 0.8
    const s: TwoPortSParameters = {
      s11: complex(0.5, 0),
      s12: complex(0.8, 0),
      s21: complex(0.8, 0),
      s22: complex(0.8, 0),
    };
    const term = evaluateTerminationStability({
      frequencyHz: 1e9,
      sParams: s,
      gammaS: complex(0, 0),
      gammaL: complex(0.9, 0), // drives |Γ_in| > 1
      networkClassification: 'potentially-conditionally-stable',
    });
    assert.ok(term.gammaInMag !== null && term.gammaInMag > 1);
    assert.equal(term.isInputStable, false);
    assert.equal(term.classification, 'potentially-unstable');
    assert.ok(term.stabilityMargin !== null && term.stabilityMargin < 0);
  });

  it('5. computes complex determinant Δ = S11·S22 − S12·S21 accurately', () => {
    const s: TwoPortSParameters = {
      s11: complex(0.3, 0.4),
      s22: complex(0.5, -0.2),
      s12: complex(0.1, 0.2),
      s21: complex(0.7, -0.1),
    };
    // S11*S22 = (0.15 + 0.08) + j(0.20 - 0.06) = 0.23 + j0.14
    // S12*S21 = (0.07 + 0.02) + j(0.14 - 0.01) = 0.09 + j0.13
    // Δ = 0.14 + j0.01
    const d = computeDeterminant(s);
    approx(d.re, 0.14, 1e-12);
    approx(d.im, 0.01, 1e-12);
  });

  it('6. never classifies K > 1 with |Δ| >= 1 as unconditionally stable', () => {
    // Construct network with |S11|=0, |S22|=0, S12=S21=1.2 => Δ=-1.44 (|Δ|>1), K=(1+1.44^2)/(2*1.44)=1.067>1!
    const s: TwoPortSParameters = {
      s11: complex(0, 0),
      s12: complex(1.2, 0),
      s21: complex(1.2, 0),
      s22: complex(0, 0),
    };
    const res = analyzeTwoPortStabilityPoint(1e9, s);
    assert.ok(res.k! > 1, 'Expected K > 1');
    assert.ok(res.deltaMag! > 1, 'Expected |Δ| > 1');
    assert.equal(res.satisfiesKDelta, false);
    assert.equal(res.classification, 'potentially-conditionally-stable');
    assert.ok(res.diagnostics.some((d) => d.code === 'K_GT_1_BUT_DELTA_GE_1'));
  });

  it('7. computes Edwards–Sinsky μ and μ′ consistently with K–|Δ| criteria', () => {
    const s: TwoPortSParameters = {
      s11: complex(0.2, -0.3),
      s12: complex(0.1, 0.05),
      s21: complex(2.0, -0.5),
      s22: complex(0.3, -0.2),
    };
    const res = analyzeTwoPortStabilityPoint(2.4e9, s);
    assert.equal(res.satisfiesKDelta, res.satisfiesMuCriteria);
    assert.ok(res.mu !== null && res.muPrime !== null);
    assert.equal(res.classification, res.satisfiesKDelta ? 'unconditionally-stable' : 'potentially-conditionally-stable');
  });

  it('8. verifies exact source stability circle maps directly to |Γ_out(Γ_S)| = 1 around its perimeter', () => {
    const s: TwoPortSParameters = {
      s11: complex(0.4, -0.5),
      s12: complex(0.15, 0.1),
      s21: complex(1.8, 0.6),
      s22: complex(0.3, 0.4),
    };
    const res = analyzeTwoPortStabilityPoint(3e9, s);
    const sc = res.sourceCircle;
    assert.equal(sc.status, 'valid');
    assert.ok(sc.center && sc.radius !== null);

    for (let k = 0; k < 8; k += 1) {
      const theta = (k * Math.PI) / 4;
      const gS = complex(
        sc.center.re + sc.radius * Math.cos(theta),
        sc.center.im + sc.radius * Math.sin(theta)
      );
      const t = evaluateTerminationStability({
        frequencyHz: 3e9,
        sParams: s,
        gammaS: gS,
        gammaL: complex(0, 0),
        networkClassification: res.classification,
      });
      assert.ok(t.gammaOutMag !== null);
      approx(t.gammaOutMag, 1.0, 1e-6, `|Γ_out| at θ=${theta}`);
    }
  });

  it('9. verifies exact load stability circle maps directly to |Γ_in(Γ_L)| = 1 around its perimeter', () => {
    const s: TwoPortSParameters = {
      s11: complex(0, 0),
      s12: complex(0.5, 0),
      s21: complex(0.5, 0),
      s22: complex(0, 0.6), // pure imaginary S22 catches missing complex conjugate bug!
    };
    const res = analyzeTwoPortStabilityPoint(1e9, s);
    const lc = res.loadCircle;
    assert.equal(lc.status, 'valid');
    assert.ok(lc.center && lc.radius !== null);
    approx(lc.center.re, 0, 1e-9, 'C_L.re');
    approx(lc.center.im, -0.6 / (0.36 - 0.0625), 1e-6, 'C_L.im (must have outer conjugate)');

    for (let k = 0; k < 8; k += 1) {
      const theta = (k * Math.PI) / 4;
      const gL = complex(
        lc.center.re + lc.radius * Math.cos(theta),
        lc.center.im + lc.radius * Math.sin(theta)
      );
      const t = evaluateTerminationStability({
        frequencyHz: 1e9,
        sParams: s,
        gammaS: complex(0, 0),
        gammaL: gL,
        networkClassification: res.classification,
      });
      assert.ok(t.gammaInMag !== null);
      approx(t.gammaInMag, 1.0, 1e-6, `|Γ_in| at θ=${theta}`);
    }
  });

  it('10. determines stable region orientation from test point Γ=0 (both outside and inside cases)', () => {
    // Case A: |S11| < 1 and origin outside circle => OUTSIDE is stable
    const stableOutside = analyzeTwoPortStabilityPoint(1e9, {
      s11: complex(0.2, 0),
      s12: complex(0.5, 0),
      s21: complex(0.5, 0),
      s22: complex(0, 0.6),
    });
    assert.equal(stableOutside.loadCircle.testPoint.isTestPointStable, true);
    assert.equal(stableOutside.loadCircle.testPoint.isInsideCircle, false);
    assert.equal(stableOutside.loadCircle.stableRegion, 'outside');

    // Case B: |S11| < 1 with |S22| < |Δ| (D_L < 0) => origin is INSIDE circle and stable => INSIDE is stable!
    const stableInside = analyzeTwoPortStabilityPoint(1e9, {
      s11: complex(0.2, 0),
      s12: complex(0.8, 0),
      s21: complex(0.8, 0),
      s22: complex(0.2, 0),
    });
    assert.equal(stableInside.loadCircle.testPoint.isTestPointStable, true);
    assert.equal(stableInside.loadCircle.testPoint.isInsideCircle, true);
    assert.equal(stableInside.loadCircle.stableRegion, 'inside');

    // Case C: |S11| = 1.2 > 1 (unstable at Γ_L=0) with origin INSIDE circle => OUTSIDE is stable!
    const unstableOriginInside = analyzeTwoPortStabilityPoint(1e9, {
      s11: complex(1.2, 0),
      s12: complex(0.5, 0),
      s21: complex(0.5, 0),
      s22: complex(0.2, 0),
    });
    assert.equal(unstableOriginInside.loadCircle.testPoint.isTestPointStable, false);
    assert.equal(unstableOriginInside.loadCircle.testPoint.isInsideCircle, true);
    assert.equal(unstableOriginInside.loadCircle.stableRegion, 'outside');
  });

  it('11. calculates Γ_in and Γ_out accurately for complex terminations', () => {
    const s: TwoPortSParameters = {
      s11: complex(0.2, -0.1),
      s12: complex(0.1, 0.2),
      s21: complex(0.8, -0.3),
      s22: complex(0.3, 0.1),
    };
    const term = evaluateTerminationStability({
      frequencyHz: 1e9,
      sParams: s,
      gammaS: complex(0, 0),
      gammaL: complex(0, 0),
      networkClassification: 'unconditionally-stable',
    });
    approx(term.gammaIn!.re, 0.2, 1e-12);
    approx(term.gammaIn!.im, -0.1, 1e-12);
    approx(term.gammaOut!.re, 0.3, 1e-12);
    approx(term.gammaOut!.im, 0.1, 1e-12);
    assert.ok(term.stabilityMargin !== null && term.stabilityMargin > 0);
  });

  it('12. validates passive terminations (|Γ| <= 1)', () => {
    const term = evaluateTerminationStability({
      frequencyHz: 1e9,
      sParams: { s11: complex(0, 0), s12: complex(0.5, 0), s21: complex(0.5, 0), s22: complex(0, 0) },
      gammaS: complex(0.6, 0.8), // |Γ| = 1.0 exactly
      gammaL: complex(0.3, -0.4), // |Γ| = 0.5
      networkClassification: 'unconditionally-stable',
    });
    assert.equal(term.isGammaSPassive, true);
    assert.equal(term.isGammaLPassive, true);
    approx(complexMag(term.gammaS), 1.0, 1e-12);
  });

  it('13. flags active terminations (|Γ| > 1) explicitly with warning diagnostics', () => {
    const term = evaluateTerminationStability({
      frequencyHz: 1e9,
      sParams: { s11: complex(0, 0), s12: complex(0.5, 0), s21: complex(0.5, 0), s22: complex(0, 0) },
      gammaS: complex(1.2, 0),
      gammaL: complex(0, -1.1),
      networkClassification: 'unconditionally-stable',
    });
    assert.equal(term.isGammaSPassive, false);
    assert.equal(term.isGammaLPassive, false);
    assert.ok(term.diagnostics.some((d) => d.code === 'ACTIVE_GAMMA_S'));
    assert.ok(term.diagnostics.some((d) => d.code === 'ACTIVE_GAMMA_L'));
  });

  it('14. handles degenerate straight-line circle (|Sii|² = |Δ|²) and unilateral zero-radius cases cleanly', () => {
    // Degenerate line: S11=0, S22=0.5, S12=0.5, S21=1.0 => Δ = -0.5, |S22|² - |Δ|² = 0!
    const degen = analyzeTwoPortStabilityPoint(1e9, {
      s11: complex(0, 0),
      s12: complex(0.5, 0),
      s21: complex(1.0, 0),
      s22: complex(0.5, 0),
    });
    assert.equal(degen.loadCircle.status, 'degenerate-line');
    assert.equal(degen.loadCircle.center, null);
    assert.equal(degen.loadCircle.radius, null);

    // Unilateral: S12 = 0 => K denominator = 0 (must be null, NOT Infinity!)
    const uni = analyzeTwoPortStabilityPoint(1e9, {
      s11: complex(0.4, 0),
      s12: complex(0, 0),
      s21: complex(2.0, 0),
      s22: complex(0.5, 0),
    });
    assert.equal(uni.k, null);
    assert.ok(uni.diagnostics.some((d) => d.code === 'K_SINGULAR_UNILATERAL'));
  });

  it('15. analyzes frequency-dependent datasets and identifies mixed stability regimes & worst margins', () => {
    const ds = buildTwoPortDataset({
      id: 'sweep-mix',
      name: 'Mixed Stability Sweep',
      description: 'Test',
      referenceImpedanceOhm: 50,
      sourceKind: 'ideal-model',
      equationsNote: 'Test',
      rawPoints: [
        // f1: unconditionally stable attenuator
        {
          frequencyHz: 1e9,
          sParams: { s11: complex(0, 0), s12: complex(0.5, 0), s21: complex(0.5, 0), s22: complex(0, 0) },
        },
        // f2: conditionally stable active point
        {
          frequencyHz: 2e9,
          sParams: { s11: complex(0.6, 0), s12: complex(0.5, 0), s21: complex(2.0, 0), s22: complex(0.6, 0) },
        },
        // f3: unconditional 3 dB attenuator
        {
          frequencyHz: 3e9,
          sParams: { s11: complex(0, 0), s12: complex(0.707, 0), s21: complex(0.707, 0), s22: complex(0, 0) },
        },
      ],
    });

    const st = analyzeTwoPortStabilityDataset(ds);
    assert.equal(st.summary.totalPoints, 3);
    assert.equal(st.summary.unconditionallyStableCount, 2);
    assert.equal(st.summary.conditionallyStableCount, 1);
    assert.equal(st.summary.overallClassification, 'potentially-conditionally-stable');
    assert.equal(st.summary.worstKPoint?.frequencyHz, 2e9);
    assert.deepEqual(st.summary.notUnconditionallyStableFrequenciesHz, [2e9]);
  });

  it('16. returns insufficient-data classification for missing/non-finite S-parameters', () => {
    const bad = analyzeTwoPortStabilityPoint(1e9, {
      s11: complex(Number.NaN, 0),
      s12: complex(0.5, 0),
      s21: complex(0.5, 0),
      s22: complex(0, 0),
    });
    assert.equal(bad.classification, 'insufficient-data');
    assert.equal(bad.k, null);
    assert.equal(bad.mu, null);
    assert.equal(bad.loadCircle.status, 'invalid-data');
  });

  it('17. handles boundary conditions near K = 1 and μ = 1 conservatively', () => {
    // Slightly below K = 1 (attenuator perturbed slightly)
    const eps = 1e-10;
    const justAtBoundary = analyzeTwoPortStabilityPoint(1e9, {
      s11: complex(0, 0),
      s12: complex(1 - eps, 0),
      s21: complex(1, 0),
      s22: complex(0, 0),
    });
    assert.equal(justAtBoundary.satisfiesKDelta, false);
    assert.equal(justAtBoundary.classification, 'potentially-conditionally-stable');

    // Clearly above K = 1 with |Δ| < 1
    const clearlyAbove = analyzeTwoPortStabilityPoint(1e9, {
      s11: complex(0, 0),
      s12: complex(0.95, 0),
      s21: complex(0.95, 0),
      s22: complex(0, 0),
    });
    assert.equal(clearlyAbove.classification, 'unconditionally-stable');
  });

  it('18. includes stability metrics, circles, terminations, and scope disclaimers in CSV and HTML reports', () => {
    const ds = buildTwoPortDataset({
      id: 'rep-test',
      name: '6 dB Reference Pad',
      description: 'Test',
      referenceImpedanceOhm: 50,
      sourceKind: 'ideal-model',
      equationsNote: 'Test',
      rawPoints: [
        {
          frequencyHz: 1e9,
          sParams: { s11: complex(0, 0), s12: complex(0.5, 0), s21: complex(0.5, 0), s22: complex(0, 0) },
        },
      ],
    });
    const st = analyzeTwoPortStabilityDataset(ds, {
      sourceGamma: complex(0.1, 0),
      loadGamma: complex(-0.1, 0.2),
    });
    const stReport = buildStabilityReportData({
      stability: st,
      selectedIndex: 0,
      sourceGamma: complex(0.1, 0),
      loadGamma: complex(-0.1, 0.2),
    });
    const tpReport = buildTwoPortReportData({
      label: '6 dB Pad Stability Test',
      mode: 'single',
      referenceImpedanceOhm: 50,
      sweepConfig: { startHz: 1e9, stopHz: 1e9, points: 1, spacing: 'linear' },
      selectedIndex: 0,
      activeDataset: ds,
      stability: stReport,
    });

    const report: EngineeringReportData = {
      title: 'Stability Verification Report',
      experimentId: 'stability-test',
      experimentName: 'Two-Port Stability',
      generatedAtIso: '2026-12-22T00:00:00.000Z',
      probedNodeName: 'Port 1/2',
      referenceNodeName: null,
      components: [],
      simulationConfig: { sampleRateHz: 0, sampleCount: 0, durationSec: 0, nyquistHz: 0, dfHz: 0 },
      measurements: [],
      comparisons: [],
      warnings: [],
      assumptions: ['Linear small-signal stability only'],
      studentConclusion: '',
      twoPortSParameters: tpReport,
    };

    const csv = formatEngineeringReportCsv(report);
    assert.ok(csv.includes('Stability Summary'));
    assert.ok(csv.includes('K=2.1250'));
    assert.ok(csv.includes('Unconditionally Stable'));
    assert.ok(csv.includes('Stability Circle (Load Γ_L)'));
    assert.ok(csv.includes('Stability Termination'));

    const html = formatEngineeringReportHtml(report);
    assert.ok(html.includes('RF Two-Port Stability Analysis'));
    assert.ok(html.includes('2.1250'));
    assert.ok(html.includes('Unconditionally Stable'));
    assert.ok(html.includes('Passivity is distinct from stability'));
  });
});
