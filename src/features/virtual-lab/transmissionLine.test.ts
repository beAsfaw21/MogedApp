import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  NP_TO_DB,
  SPEED_OF_LIGHT_M_PER_S,
  type TransmissionLineConfig,
} from '../../types/virtualLabTransmissionLine.ts';
import { complex } from './complexImpedance.ts';
import {
  buildTransmissionLineStandaloneReport,
  formatEngineeringReportCsv,
  formatEngineeringReportHtml,
} from './measurementEngine.ts';
import {
  TRANSMISSION_LINE_PRESETS,
  analyzeTransmissionLine,
  buildTransmissionLineReportData,
  complexExp,
  complexTanh,
  convertAttenuationToNpPerM,
  convertDbPerMToNpPerM,
  convertNpPerMToDbPerM,
  runTransmissionLineSweep,
  sampleLineRotationArc,
  sampleTransmissionLineWaves,
} from './transmissionLine.ts';

function assertClose(actual: number, expected: number, tol = 1e-5, label = '') {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${label ? `${label}: ` : ''}expected ${actual} to be within ${tol} of ${expected}`
  );
}

function makeLosslessConfig(overrides: Partial<TransmissionLineConfig> = {}): TransmissionLineConfig {
  return {
    mode: 'lossless',
    characteristicImpedance: complex(50, 0),
    lengthM: 1.0,
    frequencyHz: 100e6,
    velocityInputMode: 'velocity-factor',
    velocityFactor: 1.0,
    phaseVelocityMPerS: SPEED_OF_LIGHT_M_PER_S,
    attenuationValue: 0,
    attenuationUnit: 'db-per-m',
    loadImpedance: complex(100, 0),
    loadIsOpenCircuit: false,
    incidentVoltageVrms: 1,
    ...overrides,
  };
}

describe('Transmission-Line Wavelength, Phase Constant & Attenuation Conversions', () => {
  it('computes exact wavelength, beta, and electrical length from velocity factor and phase velocity', () => {
    const vp = 0.66 * SPEED_OF_LIGHT_M_PER_S;
    const f = 100e6;
    const expectedLambda = vp / f;
    const res = analyzeTransmissionLine(
      makeLosslessConfig({
        velocityInputMode: 'velocity-factor',
        velocityFactor: 0.66,
        frequencyHz: f,
        lengthM: expectedLambda / 4,
      })
    );
    assert.equal(res.ok, true);
    assertClose(res.phaseVelocityMPerS, vp, 1e-3);
    assertClose(res.wavelengthM, expectedLambda, 1e-8);
    assertClose(res.betaRadPerM, (2 * Math.PI) / expectedLambda, 1e-6);
    assertClose(res.electricalLengthWavelengths, 0.25, 1e-6);
    assertClose(res.electricalLengthDeg, 90, 1e-4);
    assert.equal(res.isQuarterWaveOddMultiple, true);
    assert.equal(res.isHalfWaveMultiple, false);
  });

  it('converts accurately between Np/m, dB/m, and dB/100m', () => {
    assertClose(convertNpPerMToDbPerM(1), NP_TO_DB, 1e-9);
    assertClose(convertDbPerMToNpPerM(NP_TO_DB), 1, 1e-9);
    assertClose(convertAttenuationToNpPerM(100, 'db-per-100m'), 1 / NP_TO_DB, 1e-9);
    assertClose(convertAttenuationToNpPerM(0.5, 'np-per-m'), 0.5, 1e-12);
  });

  it('evaluates numerically stable complex exponential and tanh for large attenuation', () => {
    const tReal = complexTanh(complex(50, 0));
    assert.ok(tReal !== null);
    assertClose(tReal.re, 1, 1e-12);
    assertClose(tReal.im, 0, 1e-12);

    const tNeg = complexTanh(complex(-50, 0));
    assert.ok(tNeg !== null);
    assertClose(tNeg.re, -1, 1e-12);

    // e^(j*pi) = -1
    const ejpi = complexExp(complex(0, Math.PI));
    assertClose(ejpi.re, -1, 1e-12);
    assertClose(ejpi.im, 0, 1e-12);
  });
});

describe('Lossless Transmission-Line Transformations', () => {
  it('implements quarter-wave transformer Zin = Z0^2 / ZL accurately', () => {
    // Textbook: Z0 = 50 Ω, ZL = 100 Ω, l = λ/4 -> Zin = 2500 / 100 = 25 Ω
    const lambda = SPEED_OF_LIGHT_M_PER_S / 100e6;
    const res = analyzeTransmissionLine(
      makeLosslessConfig({ lengthM: lambda / 4, loadImpedance: complex(100, 0) })
    );
    assert.equal(res.ok, true);
    assert.ok(res.inputImpedance !== null);
    assertClose(res.inputImpedance.re, 25, 1e-5);
    assertClose(res.inputImpedance.im, 0, 1e-5);

    // Matching transformer: Z0 = sqrt(50 * 100) ≈ 70.7107 Ω transforms 100 Ω -> 50 Ω
    const matchRes = analyzeTransmissionLine(
      makeLosslessConfig({
        characteristicImpedance: complex(Math.sqrt(5000), 0),
        lengthM: lambda / 4,
        loadImpedance: complex(100, 0),
      })
    );
    assert.equal(matchRes.ok, true);
    assertClose(matchRes.inputImpedance!.re, 50, 1e-4);
    assertClose(matchRes.inputImpedance!.im, 0, 1e-4);
  });

  it('repeats complex load impedance exactly every half wavelength', () => {
    const lambda = SPEED_OF_LIGHT_M_PER_S / 100e6;
    const load = complex(75, -30);
    const res = analyzeTransmissionLine(
      makeLosslessConfig({ lengthM: lambda / 2, loadImpedance: load })
    );
    assert.equal(res.ok, true);
    assert.equal(res.isHalfWaveMultiple, true);
    assertClose(res.inputImpedance!.re, load.re, 1e-6);
    assertClose(res.inputImpedance!.im, load.im, 1e-6);
    assertClose(res.gammaInput.re, res.gammaLoad.re, 1e-6);
    assertClose(res.gammaInput.im, res.gammaLoad.im, 1e-6);
  });

  it('handles open-circuit and short-circuit λ/4 and λ/8 stub limits', () => {
    const lambda = SPEED_OF_LIGHT_M_PER_S / 100e6;

    // Short-circuit λ/4 -> ideal open circuit at input
    const shortQ = analyzeTransmissionLine(
      makeLosslessConfig({ lengthM: lambda / 4, loadImpedance: complex(0, 0) })
    );
    assert.equal(shortQ.ok, true);
    assert.equal(shortQ.inputIsOpenCircuit, true);
    assertClose(shortQ.gammaLoad.re, -1, 1e-9);
    assertClose(shortQ.gammaInput.re, 1, 1e-5);

    // Open-circuit λ/4 -> ideal short circuit at input
    const openQ = analyzeTransmissionLine(
      makeLosslessConfig({ lengthM: lambda / 4, loadIsOpenCircuit: true })
    );
    assert.equal(openQ.ok, true);
    assertClose(openQ.inputImpedance!.re, 0, 1e-9);
    assertClose(openQ.inputImpedance!.im, 0, 1e-9);
    assertClose(openQ.gammaLoad.re, 1, 1e-9);
    assertClose(openQ.gammaInput.re, -1, 1e-5);

    // Short-circuit λ/8 -> Zin = +j Z0 tan(45°) = +j50 Ω
    const shortEighth = analyzeTransmissionLine(
      makeLosslessConfig({ lengthM: lambda / 8, loadImpedance: complex(0, 0) })
    );
    assert.equal(shortEighth.ok, true);
    assertClose(shortEighth.inputImpedance!.re, 0, 1e-5);
    assertClose(shortEighth.inputImpedance!.im, 50, 1e-5);

    // Open-circuit λ/8 -> Zin = -j Z0 cot(45°) = -j50 Ω
    const openEighth = analyzeTransmissionLine(
      makeLosslessConfig({ lengthM: lambda / 8, loadIsOpenCircuit: true })
    );
    assert.equal(openEighth.ok, true);
    assertClose(openEighth.inputImpedance!.re, 0, 1e-5);
    assertClose(openEighth.inputImpedance!.im, -50, 1e-5);
  });

  it('maintains constant |Γ| and rotates clockwise by 2βl on lossless lines', () => {
    const lambda = SPEED_OF_LIGHT_M_PER_S / 100e6;
    const res = analyzeTransmissionLine(
      makeLosslessConfig({ lengthM: lambda / 8, loadImpedance: complex(150, 0) })
    );
    assert.equal(res.ok, true);
    // Γ_L = (150 - 50)/(150 + 50) = +0.5
    // At l = λ/8, 2βl = π/2 -> Γ_in = 0.5 e^(-jπ/2) = -j0.5
    assertClose(res.gammaLoad.re, 0.5, 1e-9);
    assertClose(res.gammaLoad.im, 0, 1e-9);
    assertClose(res.gammaInput.re, 0, 1e-5);
    assertClose(res.gammaInput.im, -0.5, 1e-5);
    assertClose(res.reflectionMagnitudeInput, res.reflectionMagnitudeLoad, 1e-9);
    assertClose(res.vswrLoad!, 3, 1e-6);
    assertClose(res.vswrInput!, 3, 1e-6);
  });

  it('produces flat matched line with VSWR = 1 and zero reflected power', () => {
    const res = analyzeTransmissionLine(
      makeLosslessConfig({ loadImpedance: complex(50, 0), lengthM: 3.7 })
    );
    assert.equal(res.ok, true);
    assert.equal(res.isMatched, true);
    assertClose(res.vswrLoad!, 1, 1e-9);
    assertClose(res.standingWave.vMaxNormalized, 1, 1e-9);
    assertClose(res.standingWave.vMinNormalized, 1, 1e-9);
    assertClose(res.power!.reflectedPowerAtLoadW, 0, 1e-12);
    assertClose(res.power!.dissipatedLinePowerW, 0, 1e-12);
  });
});

describe('Lossy Transmission-Line Analysis & Power Accounting', () => {
  it('attenuates reflection magnitude by e^(-2αl) and separates input vs. load power', () => {
    // 10 m line at 0.3 dB/m -> total one-way attenuation = 3 dB (≈ 0.345388 Np)
    // Open circuit (Γ_L = +1): |Γ_in| = e^(-2αl) ≈ 10^(-6/20) = 0.501187
    const res = analyzeTransmissionLine(
      makeLosslessConfig({
        mode: 'lossy',
        lengthM: 10,
        attenuationValue: 0.3,
        attenuationUnit: 'db-per-m',
        loadImpedance: complex(150, 0), // Γ_L = 0.5
        incidentVoltageVrms: 10,
      })
    );
    assert.equal(res.ok, true);
    assertClose(res.attenuationTotalDb, 3.0, 1e-6);
    assertClose(res.reflectionMagnitudeLoad, 0.5, 1e-9);
    const expectedOneWay = Math.pow(10, -3 / 10); // ~0.501187 power factor
    const expectedGammaInMag = 0.5 * expectedOneWay;
    assertClose(res.reflectionMagnitudeInput, expectedGammaInMag, 1e-6);
    assert.ok(res.reflectionMagnitudeInput < res.reflectionMagnitudeLoad);

    // Power conservation: P_net,in = P_delivered,load + P_dissipated,line
    const p = res.power!;
    assertClose(p.incidentPowerAtInputW, 2.0, 1e-6); // 10^2 / 50 = 2 W
    assertClose(p.incidentPowerAtLoadW, 2.0 * expectedOneWay, 1e-6);
    assertClose(p.netPowerAtInputW, p.deliveredPowerAtLoadW + p.dissipatedLinePowerW, 1e-9);
    assert.ok(p.dissipatedLinePowerW > 0);
  });

  it('rejects invalid parameters and negative attenuation', () => {
    assert.equal(analyzeTransmissionLine(makeLosslessConfig({ frequencyHz: 0 })).ok, false);
    assert.equal(analyzeTransmissionLine(makeLosslessConfig({ lengthM: -1 })).ok, false);
    assert.equal(analyzeTransmissionLine(makeLosslessConfig({ velocityFactor: 1.5 })).ok, false);
    assert.equal(
      analyzeTransmissionLine(makeLosslessConfig({ mode: 'lossy', attenuationValue: -0.2 })).ok,
      false
    );
    assert.equal(
      analyzeTransmissionLine(makeLosslessConfig({ mode: 'lossless', characteristicImpedance: complex(50, 10) })).ok,
      false
    );
  });
});

describe('Wave Sampling, Smith Line Arc, Sweeps & Report Integration', () => {
  it('samples physically consistent standing waves and Smith chart rotation arc', () => {
    const lambda = SPEED_OF_LIGHT_M_PER_S / 100e6;
    const analysis = analyzeTransmissionLine(
      makeLosslessConfig({ lengthM: lambda, loadImpedance: complex(150, 0) })
    );
    const waves = sampleTransmissionLineWaves(analysis, { sampleCount: 65, phaseRad: 0 });
    assert.equal(waves.length, 65);
    for (const w of waves) {
      assertClose(w.totalV, w.incidentV + w.reflectedV, 1e-9);
      assert.ok(Math.abs(w.totalV) <= w.envelopeMax + 1e-9);
    }
    // Load at last sample has Vmax = 1 + 0.5 = 1.5
    assertClose(waves[waves.length - 1].envelopeMax, 1.5, 1e-4);

    // Lossless arc stays on constant |Γ| = 0.5 circle
    const arc = sampleLineRotationArc(analysis, 48);
    assert.equal(arc.length, 49);
    for (const pt of arc) {
      assertClose(Math.hypot(pt.x, pt.y), 0.5, 1e-6);
    }
  });

  it('sweeps all transmission-line presets and exports CSV and HTML reports', () => {
    for (const preset of TRANSMISSION_LINE_PRESETS) {
      const a = analyzeTransmissionLine(preset.config);
      assert.equal(a.ok, true, `Preset "${preset.id}" should analyze cleanly`);
      const sw = runTransmissionLineSweep(preset.config, preset.sweep);
      assert.equal(sw.ok, true, `Preset "${preset.id}" should sweep cleanly`);
      assert.equal(sw.points.length, preset.sweep.points);
    }

    const p = TRANSMISSION_LINE_PRESETS[2]; // Lossy coax
    const analysis = analyzeTransmissionLine(p.config);
    const sweepRes = runTransmissionLineSweep(p.config, p.sweep);
    const tlReport = buildTransmissionLineReportData({
      label: p.label,
      analysis,
      sweepResult: sweepRes,
    });
    const report = buildTransmissionLineStandaloneReport(tlReport);
    const csv = formatEngineeringReportCsv(report);
    const html = formatEngineeringReportHtml(report);

    assert.ok(csv.includes('Transmission Line'));
    assert.ok(csv.includes('Transmission Line Power'));
    assert.ok(csv.includes('TL Sweep Point'));
    assert.ok(html.includes('Transmission-Line &amp; Wave-Propagation Analysis'));
    assert.ok(html.includes('Power Accounting'));
    assert.ok(html.includes('does not modify the time-domain numerical waveform solver'));
  });
});
