import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  MAX_RF_SWEEP_POINTS,
  MIN_RF_SWEEP_POINTS,
} from '../../types/virtualLabComplexImpedance.ts';
import {
  RF_ANALYSIS_PRESETS,
  buildRfAnalysisReportData,
  combineParallelImpedances,
  combineSeriesImpedances,
  complex,
  complexAdd,
  complexConj,
  complexDiv,
  complexMag,
  complexMul,
  complexPhaseDeg,
  complexSub,
  evaluateCapacitorImpedance,
  evaluateInductorImpedance,
  evaluateResistorImpedance,
  evaluateRfNetwork,
  fromRealImpedanceOhm,
  generateFrequencyGrid,
  getReactanceArc,
  getResistanceCircle,
  impedanceToSmithCoord,
  runFrequencySweep,
  smithCoordToNormalizedImpedance,
  computeComplexMatching,
} from './complexImpedance.ts';
import { computeImpedanceMatching } from './impedanceModel.ts';
import {
  buildRfStandaloneEngineeringReport,
  formatEngineeringReportCsv,
  formatEngineeringReportHtml,
} from './measurementEngine.ts';

function assertClose(actual: number, expected: number, tol = 1e-6, label = '') {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${label ? `${label}: ` : ''}expected ${actual} to be within ${tol} of ${expected}`
  );
}

describe('Pure Complex Arithmetic', () => {
  it('computes add, subtract, multiply, divide, conjugate, magnitude, and phase accurately', () => {
    const a = complex(3, 4);
    const b = complex(1, -2);

    assert.deepEqual(complexAdd(a, b), complex(4, 2));
    assert.deepEqual(complexSub(a, b), complex(2, 6));
    // (3+4j)(1-2j) = (3+8) + (-6+4)j = 11 - 2j
    assert.deepEqual(complexMul(a, b), complex(11, -2));
    // (3+4j)/(1-2j) = (3-8)/5 + (4+6)/5 j = -1 + 2j
    const q = complexDiv(a, b);
    assert.ok(q !== null);
    assertClose(q.re, -1, 1e-12);
    assertClose(q.im, 2, 1e-12);

    assert.deepEqual(complexConj(a), complex(3, -4));
    assertClose(complexMag(a), 5, 1e-12);
    assertClose(complexPhaseDeg(complex(1, 1)), 45, 1e-12);
    assertClose(complexPhaseDeg(complex(0, -10)), -90, 1e-12);
  });

  it('returns null on complex division by zero instead of NaN/Infinity', () => {
    assert.equal(complexDiv(complex(5, 3), complex(0, 0)), null);
  });
});

describe('Frequency-Dependent RLC Component Models', () => {
  it('evaluates resistor impedance independent of frequency', () => {
    const res1 = evaluateResistorImpedance(75, 0);
    const res2 = evaluateResistorImpedance(75, 100e6);
    assert.equal(res1.ok, true);
    assert.equal(res2.ok, true);
    assertClose(res1.value!.re, 75);
    assertClose(res1.value!.im, 0);
    assertClose(res2.value!.magnitudeOhm, 75);
    assertClose(res2.value!.phaseDeg, 0);
  });

  it('evaluates inductor impedance Z_L = j2πfL and optional explicit ESR', () => {
    // Textbook: L = 1 µH at f = 15.9154943 MHz -> X_L = 100 Ω
    const f = 100 / (2 * Math.PI * 1e-6);
    const ideal = evaluateInductorImpedance(1e-6, f);
    assert.equal(ideal.ok, true);
    assertClose(ideal.value!.re, 0, 1e-9);
    assertClose(ideal.value!.im, 100, 1e-6);
    assertClose(ideal.value!.phaseDeg, 90, 1e-6);

    const withEsr = evaluateInductorImpedance(1e-6, f, 5);
    assert.equal(withEsr.ok, true);
    assertClose(withEsr.value!.re, 5, 1e-9);
    assertClose(withEsr.value!.im, 100, 1e-6);

    // DC limit: short circuit with warning
    const dc = evaluateInductorImpedance(1e-6, 0);
    assert.equal(dc.ok, true);
    assertClose(dc.value!.magnitudeOhm, 0);
    assert.ok(dc.warnings.length > 0);
  });

  it('evaluates capacitor impedance Z_C = 1/(j2πfC) and rejects DC singularity', () => {
    // Textbook: C = 100 pF at f = 1/(2π * 100pF * 50) -> X_C = -50 Ω
    const f = 1 / (2 * Math.PI * 100e-12 * 50);
    const cap = evaluateCapacitorImpedance(100e-12, f);
    assert.equal(cap.ok, true);
    assertClose(cap.value!.re, 0, 1e-9);
    assertClose(cap.value!.im, -50, 1e-6);
    assertClose(cap.value!.phaseDeg, -90, 1e-6);

    const withEsr = evaluateCapacitorImpedance(100e-12, f, 2.5);
    assert.equal(withEsr.ok, true);
    assertClose(withEsr.value!.re, 2.5, 1e-9);
    assertClose(withEsr.value!.im, -50, 1e-6);

    // Reject DC / invalid params
    assert.equal(evaluateCapacitorImpedance(100e-12, 0).ok, false);
    assert.equal(evaluateCapacitorImpedance(100e-12, -1000).ok, false);
    assert.equal(evaluateCapacitorImpedance(0, 1e6).ok, false);
    assert.equal(evaluateInductorImpedance(-1e-6, 1e6).ok, false);
    assert.equal(evaluateResistorImpedance(0, 1e6).ok, false);
    assert.equal(evaluateInductorImpedance(1e-6, 1e6, -1).ok, false);
  });
});

describe('Series and Parallel Impedance Networks', () => {
  it('computes series RLC resonance exactly where X_L + X_C = 0', () => {
    const L = 1e-6;
    const C = 100e-12;
    const f0 = 1 / (2 * Math.PI * Math.sqrt(L * C));
    const res = evaluateRfNetwork(
      {
        topology: 'series',
        referenceImpedance: complex(50, 0),
        elements: [
          { id: 'r1', label: 'R1', kind: 'resistor', resistanceOhm: 50 },
          { id: 'l1', label: 'L1', kind: 'inductor', inductanceH: L },
          { id: 'c1', label: 'C1', kind: 'capacitor', capacitanceF: C },
        ],
      },
      f0
    );
    assert.equal(res.ok, true);
    assertClose(res.value!.re, 50, 1e-6);
    assertClose(res.value!.im, 0, 1e-4);
    assertClose(res.value!.phaseDeg, 0, 1e-4);
  });

  it('computes parallel equivalent impedance using Z1*Z2/(Z1+Z2) and catches singularities', () => {
    // Textbook: (50 + j50) || (50 - j50) = (2500 + 2500) / 100 = 50 + j0
    const par = combineParallelImpedances([complex(50, 50), complex(50, -50)]);
    assert.equal(par.ok, true);
    assertClose(par.value!.re, 50, 1e-9);
    assertClose(par.value!.im, 0, 1e-9);

    // Ideal LC parallel resonance: +j100 || -j100 -> singularity
    const singular = combineParallelImpedances([complex(0, 100), complex(0, -100)]);
    assert.equal(singular.ok, false);
    assert.match(singular.error ?? '', /singularity/i);

    // Short branch shorts the parallel network
    const shorted = combineParallelImpedances([complex(50, 25), complex(0, 0)]);
    assert.equal(shorted.ok, true);
    assertClose(shorted.value!.re, 0);
    assertClose(shorted.value!.im, 0);

    // Series empty error
    assert.equal(combineSeriesImpedances([]).ok, false);
  });
});

describe('Reflection Coefficient, Matching, and Backward Compatibility', () => {
  it('matches textbook real mismatch (ZL = 75 Ω in Z0 = 50 Ω) and existing impedanceModel', () => {
    const complexRes = computeComplexMatching(complex(75, 0), complex(50, 0));
    const legacyRes = computeImpedanceMatching(50, 75);
    assert.equal(complexRes.ok, true);
    assert.ok(legacyRes !== null);
    const m = complexRes.value!;

    // Textbook: Γ = (75 - 50)/(75 + 50) = 0.2, VSWR = 1.5, RL = -20 log10(0.2) = 13.9794 dB
    // |Γ|² = 0.04 (4% reflected), ML = -10 log10(0.96) = 0.1773 dB
    assertClose(m.reflectionCoefficient.re, 0.2, 1e-9);
    assertClose(m.reflectionCoefficient.im, 0, 1e-9);
    assertClose(m.vswr!, 1.5, 1e-9);
    assertClose(m.returnLossDb!, 13.9794000867, 1e-6);
    assertClose(m.reflectedPowerFraction!, 0.04, 1e-9);
    assertClose(m.mismatchLossDb!, 0.1772876696, 1e-6);

    // Backward compatibility with existing real-resistance model
    assertClose(m.reflectionCoefficient.re, legacyRes.reflectionCoefficient, 1e-12);
    assertClose(m.returnLossDb!, legacyRes.returnLossDb, 1e-12);
    assertClose(m.mismatchLossDb!, legacyRes.mismatchLossDb, 1e-12);
    assertClose(m.vswr!, legacyRes.vswr, 1e-12);

    const converted = fromRealImpedanceOhm(75);
    assert.deepEqual(converted, complex(75, 0));
    assert.equal(fromRealImpedanceOhm(-10), null);
  });

  it('handles matched load, short-circuit, and open-circuit limits', () => {
    // Matched load
    const match = computeComplexMatching(complex(50, 0), complex(50, 0)).value!;
    assert.equal(match.isMatched, true);
    assertClose(match.reflectionMagnitude, 0, 1e-12);
    assert.equal(match.returnLossDb, Number.POSITIVE_INFINITY);
    assertClose(match.vswr!, 1, 1e-12);
    assertClose(match.mismatchLossDb!, 0, 1e-12);

    // Short circuit: ZL = 0 -> Γ = -1, VSWR = ∞, RL = 0 dB, |Γ|² = 1
    const shortLoad = computeComplexMatching(complex(0, 0), complex(50, 0)).value!;
    assertClose(shortLoad.reflectionCoefficient.re, -1, 1e-9);
    assertClose(shortLoad.reflectionCoefficient.im, 0, 1e-9);
    assertClose(shortLoad.returnLossDb!, 0, 1e-9);
    assertClose(shortLoad.reflectedPowerFraction!, 1, 1e-9);
    assert.equal(shortLoad.vswr, Number.POSITIVE_INFINITY);

    // Open-circuit approximation: ZL = 1e12 Ω -> Γ -> +1
    const openLoad = computeComplexMatching(complex(1e12, 0), complex(50, 0)).value!;
    assertClose(openLoad.reflectionCoefficient.re, 1, 1e-6);
    assertClose(openLoad.returnLossDb!, 0, 1e-5);
  });

  it('evaluates textbook complex load ZL = 50 + j50 Ω in Z0 = 50 Ω', () => {
    // z = 1 + j1 -> Γ = j / (2 + j) = (1 + 2j)/5 = 0.2 + j0.4
    // |Γ| = 1/sqrt(5) ≈ 0.4472136, ∠Γ = atan2(0.4, 0.2) ≈ 63.4349°
    const m = computeComplexMatching(complex(50, 50), complex(50, 0)).value!;
    assertClose(m.normalizedImpedance.re, 1, 1e-9);
    assertClose(m.normalizedImpedance.im, 1, 1e-9);
    assertClose(m.reflectionCoefficient.re, 0.2, 1e-9);
    assertClose(m.reflectionCoefficient.im, 0.4, 1e-9);
    assertClose(m.reflectionMagnitude, 1 / Math.sqrt(5), 1e-9);
    assertClose(m.reflectionPhaseDeg, 63.4349488, 1e-5);
    assertClose(m.reflectedPowerFraction!, 0.2, 1e-9);
    assertClose(m.returnLossDb!, -20 * Math.log10(1 / Math.sqrt(5)), 1e-6);
    assertClose(m.mismatchLossDb!, -10 * Math.log10(0.8), 1e-6);
  });

  it('restricts |Γ|² / VSWR / ML when reference Z0 is complex or load is non-passive, and computes conjugate power transfer', () => {
    const complexZ0 = computeComplexMatching(complex(50, 20), complex(50, -10)).value!;
    assert.equal(complexZ0.isRealReference, false);
    assert.equal(complexZ0.vswr, null);
    assert.equal(complexZ0.reflectedPowerFraction, null);
    assert.equal(complexZ0.mismatchLossDb, null);
    assert.ok(complexZ0.warnings.length > 0);

    // Non-passive load Re(ZL) < 0
    const active = computeComplexMatching(complex(-25, 0), complex(50, 0)).value!;
    assert.equal(active.isPassiveLoad, false);
    assert.ok(active.reflectionMagnitude > 1);
    assert.equal(active.vswr, null);
    assert.equal(active.returnLossDb, null);

    // Conjugate match power transfer: ZS = 50 + j25, ZL = 50 - j25, VS = 10 Vrms
    // P_delivered = P_available = 100 / (4*50) = 0.5 W
    const conj = computeComplexMatching(complex(50, -25), complex(50, 0), {
      sourceImpedance: complex(50, 25),
      openCircuitSourceVrms: 10,
    }).value!;
    assert.ok(conj.powerAnalysis !== null);
    assert.equal(conj.powerAnalysis.isConjugateMatched, true);
    assertClose(conj.powerAnalysis.deliveredPowerW, 0.5, 1e-9);
    assertClose(conj.powerAnalysis.availablePowerW!, 0.5, 1e-9);
    assertClose(conj.powerAnalysis.powerTransferEfficiency!, 1, 1e-9);
  });
});

describe('Frequency Sweeps and Smith Chart Coordinate Transforms', () => {
  it('generates exact linear and logarithmic frequency grids and rejects invalid bounds', () => {
    const lin = generateFrequencyGrid({
      startHz: 1e6,
      stopHz: 5e6,
      points: 5,
      spacing: 'linear',
    });
    assert.equal(lin.ok, true);
    assert.deepEqual(lin.value, [1e6, 2e6, 3e6, 4e6, 5e6]);

    const log = generateFrequencyGrid({
      startHz: 1e3,
      stopHz: 1e6,
      points: 4,
      spacing: 'logarithmic',
    });
    assert.equal(log.ok, true);
    assertClose(log.value![0], 1e3, 1e-6);
    assertClose(log.value![1], 1e4, 1e-4);
    assertClose(log.value![2], 1e5, 1e-3);
    assertClose(log.value![3], 1e6, 1e-2);

    assert.equal(generateFrequencyGrid({ startHz: 0, stopHz: 10, points: 5, spacing: 'linear' }).ok, false);
    assert.equal(generateFrequencyGrid({ startHz: 100, stopHz: 50, points: 5, spacing: 'linear' }).ok, false);
    assert.equal(generateFrequencyGrid({ startHz: 1, stopHz: 100, points: MIN_RF_SWEEP_POINTS - 1, spacing: 'linear' }).ok, false);
    assert.equal(generateFrequencyGrid({ startHz: 1, stopHz: 100, points: MAX_RF_SWEEP_POINTS + 1, spacing: 'linear' }).ok, false);
  });

  it('runs deterministic sweep across all built-in presets and identifies resonance match', () => {
    for (const preset of RF_ANALYSIS_PRESETS) {
      const res = runFrequencySweep(preset.network, preset.sweep);
      assert.equal(res.ok, true, `Preset "${preset.id}" should sweep cleanly`);
      assert.equal(res.points.length, preset.sweep.points);
    }

    // Series RLC preset hits near-exact match at ~10 MHz
    const rlc = RF_ANALYSIS_PRESETS[0];
    const sweepRes = runFrequencySweep(rlc.network, rlc.sweep);
    assert.ok(sweepRes.bestMatchPoint !== null);
    assert.ok(
      sweepRes.bestMatchPoint.frequencyHz > 9e6 && sweepRes.bestMatchPoint.frequencyHz < 11e6
    );
    assert.ok(sweepRes.bestMatchPoint.reflectionMagnitude < 0.05);
  });

  it('computes exact Smith chart bilinear transform, inverse, and circle geometry', () => {
    // z = 1 + j1 -> Γ = 0.2 + j0.4
    const fwd = impedanceToSmithCoord(complex(50, 50), complex(50, 0));
    assert.ok(fwd !== null);
    assertClose(fwd.x, 0.2, 1e-9);
    assertClose(fwd.y, 0.4, 1e-9);

    const inv = smithCoordToNormalizedImpedance(fwd.x, fwd.y);
    assert.ok(inv !== null);
    assertClose(inv.re, 1, 1e-9);
    assertClose(inv.im, 1, 1e-9);

    // Resistance circle r = 1 -> center (0.5, 0), radius 0.5
    const r1 = getResistanceCircle(1)!;
    assertClose(r1.centerX, 0.5, 1e-12);
    assertClose(r1.centerY, 0, 1e-12);
    assertClose(r1.radius, 0.5, 1e-12);

    // Reactance arc x = +1 -> center (1, 1), radius 1
    const x1 = getReactanceArc(1)!;
    assertClose(x1.centerX, 1, 1e-12);
    assertClose(x1.centerY, 1, 1e-12);
    assertClose(x1.radius, 1, 1e-12);
    assert.equal(getReactanceArc(0), null);
  });
});

describe('RF Engineering Report Export Integration', () => {
  it('formats RF sweep, matching metrics, and scope disclaimers into CSV and HTML reports', () => {
    const preset = RF_ANALYSIS_PRESETS[0];
    const sweepRes = runFrequencySweep(preset.network, preset.sweep);
    const rfData = buildRfAnalysisReportData({
      networkLabel: preset.label,
      network: preset.network,
      sweepResult: sweepRes,
      selectedIndex: 50,
    });
    const report = buildRfStandaloneEngineeringReport(rfData);
    const csv = formatEngineeringReportCsv(report);
    const html = formatEngineeringReportHtml(report);

    assert.ok(csv.includes('RF Analysis'));
    assert.ok(csv.includes('RF Sweep Point'));
    assert.ok(csv.includes('VSWR'));
    assert.ok(csv.includes('RF Power Transfer'));
    assert.ok(csv.includes('Time-domain numerical waveform simulation'));

    assert.ok(html.includes('Complex Impedance &amp; Frequency-Domain RF Analysis'));
    assert.ok(html.includes('Return Loss'));
    assert.ok(html.includes('VSWR'));
    assert.ok(html.includes('does not modify the time-domain waveform solver'));
  });
});
