import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BOLTZMANN_CONSTANT,
  STANDARD_REFERENCE_TEMP_K,
} from '../../types/virtualLabNoise.ts';
import {
  analyzeLinkNoiseFigure,
  componentSupportsAnyNoise,
  computeFriisCascade,
  computeThermalNoise,
  getComponentNoiseSupport,
  nfDbToNoiseFactor,
  noiseFactorToNfDb,
  noiseFactorToTemp,
  noiseTempToFactor,
  passiveLossToNoiseFactor,
  validateNoiseBandwidthHz,
  validateNoiseFigureDb,
  validateTemperatureK,
} from './noiseModel.ts';
import { analyzeMultiStageLink } from './linkAnalysis.ts';
import {
  analyzeSimulationNode,
  buildEngineeringReport,
  formatEngineeringReportCsv,
  formatEngineeringReportHtml,
} from './measurementEngine.ts';
import { runCircuitSimulation } from './numericalEngine.ts';
import {
  createInitialVirtualLabState,
  virtualLabReducer,
} from './virtualLabState.ts';

function addComp(
  state: ReturnType<typeof createInitialVirtualLabState>,
  definitionType: string,
  params?: Record<string, number | string | boolean>
) {
  let next = virtualLabReducer(state, { type: 'ADD_COMPONENT', definitionType });
  const id = next.components[next.components.length - 1].id;
  if (params) {
    for (const [paramId, value] of Object.entries(params)) {
      next = virtualLabReducer(next, {
        type: 'UPDATE_COMPONENT_PARAM',
        componentId: id,
        paramId,
        value,
      });
    }
  }
  return { state: next, id };
}

function wire(
  state: ReturnType<typeof createInitialVirtualLabState>,
  sourceComponentId: string,
  sourceTerminalId: string,
  targetComponentId: string,
  targetTerminalId: string
) {
  return virtualLabReducer(state, {
    type: 'ADD_CONNECTION',
    connection: {
      sourceComponentId,
      sourceTerminalId,
      targetComponentId,
      targetTerminalId,
    },
  });
}

describe('Component Noise Capability Matrix', () => {
  it('enables NF/Te only on gain-stage and passive thermal on attenuator-channel', () => {
    assert.equal(componentSupportsAnyNoise('gain-stage'), true);
    const amp = getComponentNoiseSupport('gain-stage');
    assert.equal(amp.supportsNoiseFigure, true);
    assert.equal(amp.supportsNoiseTemp, true);
    assert.equal(amp.supportsPassiveThermal, false);

    assert.equal(componentSupportsAnyNoise('attenuator-channel'), true);
    const atten = getComponentNoiseSupport('attenuator-channel');
    assert.equal(atten.supportsPassiveThermal, true);
    assert.equal(atten.supportsNoiseFigure, false);

    for (const unsupported of [
      'sine-source',
      'am-modulator',
      'fm-modulator',
      'envelope-detector',
      'awgn-channel',
      'oscilloscope',
      'spectrum-analyzer',
      'summer',
    ]) {
      assert.equal(
        componentSupportsAnyNoise(unsupported),
        false,
        `${unsupported} should not advertise arbitrary noise figure support`
      );
    }
  });
});

describe('Noise Conversions & Validators', () => {
  it('converts between NF (dB), F, and Te (K) accurately', () => {
    // 0 dB -> F = 1 -> Te = 0 K
    assert.equal(nfDbToNoiseFactor(0), 1);
    assert.equal(noiseFactorToNfDb(1), 0);
    assert.equal(noiseFactorToTemp(1, 290), 0);
    assert.equal(noiseTempToFactor(0, 290), 1);

    // 3 dB -> F ≈ 1.9952623 -> Te ≈ 288.626 K at T0 = 290 K
    const f3 = nfDbToNoiseFactor(3)!;
    assert.ok(Math.abs(f3 - 1.9952623) < 1e-6);
    assert.ok(Math.abs(noiseFactorToNfDb(f3)! - 3) < 1e-9);
    const te3 = noiseFactorToTemp(f3, 290)!;
    assert.ok(Math.abs(te3 - 290 * (f3 - 1)) < 1e-9);
    assert.ok(Math.abs(noiseTempToFactor(te3, 290)! - f3) < 1e-9);

    // Reference temperature change: T0 = 300 K
    const te300 = noiseFactorToTemp(2, 300)!;
    assert.ok(Math.abs(te300 - 300) < 1e-9);
    assert.ok(Math.abs(noiseTempToFactor(300, 300)! - 2) < 1e-9);
  });

  it('rejects negative, zero (where disallowed), NaN, and infinite values', () => {
    assert.equal(validateNoiseFigureDb(-0.1).valid, false);
    assert.equal(validateNoiseFigureDb(NaN).valid, false);
    assert.equal(validateNoiseFigureDb(Infinity).valid, false);
    assert.equal(validateNoiseFigureDb(0).valid, true);
    assert.equal(validateNoiseFigureDb('').value, null);

    assert.equal(validateTemperatureK(0, false).valid, false);
    assert.equal(validateTemperatureK(-10, false).valid, false);
    assert.equal(validateTemperatureK(0, true).valid, true);
    assert.equal(validateTemperatureK(-1, true).valid, false);
    assert.equal(validateTemperatureK(NaN).valid, false);

    assert.equal(validateNoiseBandwidthHz(0).valid, false);
    assert.equal(validateNoiseBandwidthHz(-1000).valid, false);
    assert.equal(validateNoiseBandwidthHz(Infinity).valid, false);
    assert.equal(validateNoiseBandwidthHz(1e6).value, 1e6);

    assert.equal(nfDbToNoiseFactor(-1), null);
    assert.equal(noiseFactorToNfDb(0.9), null);
    assert.equal(noiseTempToFactor(-5, 290), null);
    assert.equal(noiseTempToFactor(100, 0), null);
  });
});

describe('Thermal Noise Calculations', () => {
  it('matches textbook Pn = kTB at 290 K across bandwidths', () => {
    const r1Hz = computeThermalNoise({ temperatureK: 290, bandwidthHz: 1 })!;
    assert.ok(Math.abs(r1Hz.availableNoisePowerW - BOLTZMANN_CONSTANT * 290) < 1e-30);
    assert.ok(Math.abs(r1Hz.availableNoisePsdWPerHz - 4.0038821e-21) < 1e-27);
    assert.ok(Math.abs((r1Hz.availableNoisePowerDbm ?? 0) - -173.975) < 0.01);
    // No resistance given -> voltage noise MUST be null (no implicit 50 Ω)
    assert.equal(r1Hz.resistanceOhm, null);
    assert.equal(r1Hz.openCircuitVoltageRmsV, null);
    assert.equal(r1Hz.openCircuitVoltageVarianceV2, null);

    const r1kHz = computeThermalNoise({ temperatureK: 290, bandwidthHz: 1e3 })!;
    assert.ok(Math.abs((r1kHz.availableNoisePowerDbm ?? 0) - -143.975) < 0.01);

    const r1MHz = computeThermalNoise({ temperatureK: 290, bandwidthHz: 1e6 })!;
    assert.ok(Math.abs((r1MHz.availableNoisePowerDbm ?? 0) - -113.975) < 0.01);
  });

  it('computes open-circuit Johnson-Nyquist voltage noise sqrt(4kTRB) only when R > 0 is explicit', () => {
    const res = computeThermalNoise({
      temperatureK: 290,
      bandwidthHz: 1e6,
      resistanceOhm: 50,
    })!;
    const expectedVar = 4 * BOLTZMANN_CONSTANT * 290 * 50 * 1e6;
    const expectedRms = Math.sqrt(expectedVar);
    assert.equal(res.resistanceOhm, 50);
    assert.ok(Math.abs(res.openCircuitVoltageVarianceV2! - expectedVar) < 1e-20);
    assert.ok(Math.abs(res.openCircuitVoltageRmsV! - expectedRms) < 1e-12);
    // ≈ 0.89486 µVrms
    assert.ok(Math.abs(res.openCircuitVoltageRmsV! * 1e6 - 0.89486) < 0.001);

    // Invalid R must return null
    assert.equal(
      computeThermalNoise({ temperatureK: 290, bandwidthHz: 1e6, resistanceOhm: 0 }),
      null
    );
    assert.equal(
      computeThermalNoise({ temperatureK: 290, bandwidthHz: 1e6, resistanceOhm: -50 }),
      null
    );
  });
});

describe('Passive Attenuation Thermal Equilibrium', () => {
  it('computes F = 1 + (L - 1)(T / T0)', () => {
    const L6 = Math.pow(10, 6 / 10); // 6 dB loss ≈ 3.9810717
    const fAt290 = passiveLossToNoiseFactor(L6, 290, 290)!;
    assert.ok(Math.abs(fAt290 - L6) < 1e-9);
    assert.ok(Math.abs(noiseFactorToNfDb(fAt290)! - 6) < 1e-9);

    const fHot = passiveLossToNoiseFactor(L6, 580, 290)!;
    assert.ok(Math.abs(fHot - (1 + (L6 - 1) * 2)) < 1e-9);

    const fCold = passiveLossToNoiseFactor(L6, 77, 290)!;
    assert.ok(fCold < fAt290);
    assert.ok(Math.abs(fCold - (1 + (L6 - 1) * (77 / 290))) < 1e-9);
  });
});

describe('Friis Cascaded Noise-Figure Formula', () => {
  it('matches textbook 2-stage cascade (LNA + noisy stage)', () => {
    // Stage 1 (LNA): G1 = 20 dB (100), NF1 = 1 dB -> F1 ≈ 1.258925
    // Stage 2 (Amp): G2 = 10 dB (10),  NF2 = 10 dB -> F2 = 10
    // F_total = 1.2589254 + (10 - 1)/100 = 1.3489254 -> NF_total ≈ 1.29988 dB
    const res = computeFriisCascade(
      [
        {
          componentId: 'lna',
          componentName: 'LNA',
          definitionType: 'gain-stage',
          linearPowerGain: 100,
          noiseFigureDb: 1,
        },
        {
          componentId: 'amp2',
          componentName: 'IF Amp',
          definitionType: 'gain-stage',
          linearPowerGain: 10,
          noiseFigureDb: 10,
        },
      ],
      { referenceTempK: 290, noiseBandwidthHz: 1e6 }
    );

    assert.equal(res.valid, true);
    const f1 = Math.pow(10, 0.1);
    const fExpected = f1 + 9 / 100;
    const nfExpected = 10 * Math.log10(fExpected);
    assert.ok(Math.abs(res.totalNoiseFactor! - fExpected) < 1e-7);
    assert.ok(Math.abs(res.totalNoiseFigureDb! - nfExpected) < 1e-6);
    assert.ok(Math.abs(res.totalNoiseFigureDb! - 1.30) < 0.005);
    assert.equal(res.dominantStageId, 'lna');
    assert.ok(res.totalInputReferredNoisePowerW !== null);
    assert.ok(Math.abs(res.stages[0].friisTerm - f1) < 1e-9);
    assert.ok(Math.abs(res.stages[1].friisTerm - 0.09) < 1e-9);
    const shareSum = res.stages.reduce((s, x) => s + x.contributionSharePct, 0);
    assert.ok(Math.abs(shareSum - 100) < 1e-6);
    // Improving stage 1 NF by 1 dB should lower total NF more than improving stage 2
    assert.ok(
      res.stages[0].sensitivityDbPer1DbStageNf < res.stages[1].sensitivityDbPer1DbStageNf
    );
  });

  it('matches textbook 3-stage cascade with passive cable loss first', () => {
    // Stage 1 (Cable): 3 dB loss -> G1 = 0.501187, F1 = L1 = 1.995262 at 290 K
    // Stage 2 (LNA):   G2 = 15 dB (31.622777), NF2 = 2 dB (F2 = 1.584893)
    // Stage 3 (Post):  G3 = 10 dB (10),        NF3 = 8 dB (F3 = 6.309573)
    const l1 = Math.pow(10, 3 / 10);
    const g1 = 1 / l1;
    const g2 = Math.pow(10, 15 / 10);
    const f2 = Math.pow(10, 2 / 10);
    const g3 = Math.pow(10, 10 / 10);
    const f3 = Math.pow(10, 8 / 10);

    const res = computeFriisCascade([
      {
        componentId: 'cable',
        componentName: 'Coax Loss',
        definitionType: 'attenuator-channel',
        linearPowerGain: g1,
        isPassiveAttenuator: true,
        physicalTempK: 290,
      },
      {
        componentId: 'lna',
        componentName: 'LNA',
        definitionType: 'gain-stage',
        linearPowerGain: g2,
        noiseFigureDb: 2,
      },
      {
        componentId: 'post',
        componentName: 'Post Amp',
        definitionType: 'gain-stage',
        linearPowerGain: g3,
        noiseFigureDb: 8,
      },
    ]);

    assert.equal(res.valid, true);
    const fExpected = l1 + (f2 - 1) / g1 + (f3 - 1) / (g1 * g2);
    assert.ok(Math.abs(res.totalNoiseFactor! - fExpected) < 1e-7);
    assert.ok(Math.abs(res.totalNoiseFigureDb! - 10 * Math.log10(fExpected)) < 1e-6);
    assert.equal(res.dominantStageId, 'lna');
    // Note: without noiseBandwidthHz, input-referred noise power W must be omitted (null)
    assert.equal(res.totalInputReferredNoisePowerW, null);
    assert.ok(res.warnings.some((w) => w.includes('bandwidth')));
  });

  it('rejects missing noise specs, zero/negative gain, invalid T0, and nonlinear/AWGN stages', () => {
    const missingSpec = computeFriisCascade([
      {
        componentId: 'a1',
        componentName: 'Amp 1',
        definitionType: 'gain-stage',
        linearPowerGain: 10,
      },
    ]);
    assert.equal(missingSpec.valid, false);
    assert.equal(missingSpec.totalNoiseFigureDb, null);
    assert.ok(missingSpec.missingSpecifications.length > 0);

    const badGain = computeFriisCascade([
      {
        componentId: 'a1',
        componentName: 'Bad Amp',
        definitionType: 'gain-stage',
        linearPowerGain: 0,
        noiseFigureDb: 2,
      },
      {
        componentId: 'a2',
        componentName: 'Neg Amp',
        definitionType: 'gain-stage',
        linearPowerGain: -5,
        noiseFigureDb: 2,
      },
    ]);
    assert.equal(badGain.valid, false);
    assert.equal(badGain.totalNoiseFigureDb, null);
    assert.equal(badGain.missingSpecifications.length, 2);

    const badT0 = computeFriisCascade(
      [
        {
          componentId: 'a1',
          componentName: 'Amp 1',
          definitionType: 'gain-stage',
          linearPowerGain: 10,
          noiseFigureDb: 2,
        },
      ],
      { referenceTempK: 0 }
    );
    assert.equal(badT0.valid, false);
    assert.equal(badT0.totalNoiseFigureDb, null);

    const withAwgn = computeFriisCascade([
      {
        componentId: 'a1',
        componentName: 'LNA',
        definitionType: 'gain-stage',
        linearPowerGain: 100,
        noiseFigureDb: 1.5,
      },
      {
        componentId: 'ch',
        componentName: 'AWGN',
        definitionType: 'awgn-channel',
        linearPowerGain: null,
        isLinearSupported: false,
        unsupportedReason: 'External AWGN channel',
      },
    ]);
    assert.equal(withAwgn.valid, false);
    assert.equal(withAwgn.totalNoiseFigureDb, null);
    assert.equal(withAwgn.unsupportedStages.length, 1);
  });

  it('keeps attenuator physical temperature separate from cascade reference temperature T0', () => {
    let state = createInitialVirtualLabState();
    const s1 = addComp(state, 'sine-source', { frequencyHz: 1000, amplitudeV: 1 });
    state = s1.state;
    const s2 = addComp(state, 'gain-stage', { gainDb: 20 });
    state = s2.state;
    const s3 = addComp(state, 'attenuator-channel', { attenuationDb: 6 });
    state = s3.state;
    const s4 = addComp(state, 'oscilloscope');
    state = s4.state;

    state = wire(state, s1.id, 'out', s2.id, 'in');
    state = wire(state, s2.id, 'out', s3.id, 'in');
    state = wire(state, s3.id, 'out', s4.id, 'ch1');

    state = virtualLabReducer(state, {
      type: 'UPDATE_COMPONENT_NOISE',
      componentId: s2.id,
      noise: { noiseFigureDb: 2, referenceTempK: 290, noiseBandwidthHz: 10000 },
    });
    // Hot attenuator at 580 K (2 * T0)
    state = virtualLabReducer(state, {
      type: 'UPDATE_COMPONENT_NOISE',
      componentId: s3.id,
      noise: { referenceTempK: 580 },
    });

    const sim = runCircuitSimulation(state.components, state.connections);
    assert.equal(sim.status, 'ok');
    const link = analyzeMultiStageLink({
      components: state.components,
      connections: state.connections,
      simulationResult: sim,
    });
    const fn = link.friisNoise!;
    assert.equal(fn.valid, true);
    assert.equal(fn.referenceTempK, STANDARD_REFERENCE_TEMP_K);
    const l6 = Math.pow(10, 6 / 10);
    const expectedF2 = 1 + (l6 - 1) * (580 / 290);
    assert.ok(Math.abs(fn.stages[1].noiseFactor - expectedF2) < 1e-6);
  });
});

describe('Bandwidth-Limited AWGN Mode', () => {
  it('filters noise spectrum when bandwidthLimited is true and clamps near Nyquist', () => {
    let state = createInitialVirtualLabState();
    const gen = addComp(state, 'sine-source', { frequencyHz: 1000, amplitudeV: 1 });
    state = gen.state;
    const awgn = addComp(state, 'awgn-channel', {
      snrDb: 10,
      noiseBandwidthHz: 2500,
      bandwidthLimited: true,
      noiseSeed: '123',
    });
    state = awgn.state;
    state = wire(state, gen.id, 'out', awgn.id, 'in');
    const simLimited = runCircuitSimulation(
      state.components,
      state.connections,
      { sampleRateHz: 40000, sampleCount: 4096 }
    );
    assert.equal(simLimited.status, 'ok');
    const nodeLim = simLimited.nodeOutputs[awgn.id];
    assert.ok(nodeLim.modelNote?.includes('Band-limited AWGN'));
    assert.ok(nodeLim.warnings.some((w) => w.includes('Butterworth')));

    // Compare passband vs stopband spectral power (excluding the 1 kHz tone)
    const spec = nodeLim.spectrum;
    let lowSum = 0;
    let lowCount = 0;
    let highSum = 0;
    let highCount = 0;
    for (let i = 0; i < spec.freqs.length; i++) {
      const f = spec.freqs[i];
      const mag = spec.magLinear[i];
      if (f >= 200 && f <= 2000 && Math.abs(f - 1000) > 150) {
        lowSum += mag * mag;
        lowCount++;
      } else if (f >= 10000 && f <= 18000) {
        highSum += mag * mag;
        highCount++;
      }
    }
    const lowAvg = lowSum / Math.max(1, lowCount);
    const highAvg = highSum / Math.max(1, highCount);
    assert.ok(
      lowAvg > highAvg * 10,
      `Expected low-band noise PSD (${lowAvg}) to strongly exceed stopband PSD (${highAvg})`
    );

    // Nyquist clamp warning when requested BW > 0.45 * sampleRateHz (19.5 kHz > 18 kHz at fs=40 kHz)
    state = virtualLabReducer(state, {
      type: 'UPDATE_COMPONENT_PARAM',
      componentId: awgn.id,
      paramId: 'noiseBandwidthHz',
      value: 19500,
    });
    const simClamped = runCircuitSimulation(
      state.components,
      state.connections,
      { sampleRateHz: 40000, sampleCount: 2048 }
    );
    assert.equal(simClamped.status, 'ok');
    assert.ok(
      simClamped.nodeOutputs[awgn.id].warnings.some((w) => w.includes('clamped'))
    );
  });

  it('preserves full-band default behavior when bandwidthLimited is false', () => {
    let state = createInitialVirtualLabState();
    const gen = addComp(state, 'sine-source', { frequencyHz: 1000, amplitudeV: 1 });
    state = gen.state;
    const awgn = addComp(state, 'awgn-channel', {
      snrDb: 12,
      noiseBandwidthHz: 5000,
      bandwidthLimited: false,
      noiseSeed: '42',
    });
    state = awgn.state;
    state = wire(state, gen.id, 'out', awgn.id, 'in');
    const sim = runCircuitSimulation(state.components, state.connections, {
      sampleRateHz: 40000,
      sampleCount: 4096,
    });
    const node = sim.nodeOutputs[awgn.id];
    assert.ok(node.modelNote?.includes('full-band'));
    assert.ok(Math.abs((node.primarySignal?.metadata.snrDbActual ?? 0) - 12) < 0.1);
  });
});

describe('State Reducer, Link Analysis & Report Integration', () => {
  it('UPDATE_COMPONENT_NOISE preserves simulationResult and integrates into link analysis & reports', () => {
    let state = createInitialVirtualLabState();
    const src = addComp(state, 'sine-source', { frequencyHz: 1000, amplitudeV: 1 });
    state = src.state;
    const lna = addComp(state, 'gain-stage', { gainDb: 20 });
    state = lna.state;
    const amp2 = addComp(state, 'gain-stage', { gainDb: 10 });
    state = amp2.state;
    const scope = addComp(state, 'oscilloscope');
    state = scope.state;

    state = wire(state, src.id, 'out', lna.id, 'in');
    state = wire(state, lna.id, 'out', amp2.id, 'in');
    state = wire(state, amp2.id, 'out', scope.id, 'ch1');

    const sim = runCircuitSimulation(state.components, state.connections);
    state = { ...state, simulationResult: sim };

    // Updating noise config must NOT clear simulationResult
    state = virtualLabReducer(state, {
      type: 'UPDATE_COMPONENT_NOISE',
      componentId: lna.id,
      noise: { noiseFigureDb: 1, referenceTempK: 290, noiseBandwidthHz: 50000 },
    });
    state = virtualLabReducer(state, {
      type: 'UPDATE_COMPONENT_NOISE',
      componentId: amp2.id,
      noise: { noiseFigureDb: 10 },
    });
    assert.equal(state.simulationResult, sim);

    const link = analyzeMultiStageLink({
      components: state.components,
      connections: state.connections,
      simulationResult: sim,
    });
    assert.ok(link.friisNoise?.valid);
    assert.ok(Math.abs(link.friisNoise!.totalNoiseFigureDb! - 1.30) < 0.01);

    const analysis = analyzeSimulationNode(
      sim,
      state.components,
      state.connections,
      scope.id
    )!;
    const report = buildEngineeringReport({
      simulation: sim,
      components: state.components,
      analysis,
      linkSummary: link,
    });

    const csv = formatEngineeringReportCsv(report);
    const html = formatEngineeringReportHtml(report);
    assert.ok(csv.includes('Noise Figure Summary'));
    assert.ok(csv.includes('Friis Stage'));
    assert.ok(csv.includes('NF=1 dB'));
    assert.ok(html.includes('Cascaded Noise Figure (Friis Analytical Model)'));
    assert.ok(html.includes('Total Noise Figure'));

    // Backward compatibility: report without friisNoise still exports cleanly
    const legacyReport = buildEngineeringReport({
      simulation: sim,
      components: state.components,
      analysis,
      linkSummary: { ...link, friisNoise: undefined },
    });
    const legacyCsv = formatEngineeringReportCsv(legacyReport);
    const legacyHtml = formatEngineeringReportHtml(legacyReport);
    assert.ok(!legacyCsv.includes('Noise Figure Summary'));
    assert.ok(!legacyHtml.includes('Cascaded Noise Figure (Friis Analytical Model)'));
  });

  it('rejects AWGN channel inside Friis without double-counting', () => {
    let state = createInitialVirtualLabState();
    const src = addComp(state, 'sine-source', { frequencyHz: 1000, amplitudeV: 1 });
    state = src.state;
    const ch = addComp(state, 'awgn-channel', { snrDb: 15, noiseSeed: '7' });
    state = ch.state;
    const lna = addComp(state, 'gain-stage', { gainDb: 15 });
    state = lna.state;
    state = wire(state, src.id, 'out', ch.id, 'in');
    state = wire(state, ch.id, 'out', lna.id, 'in');

    state = virtualLabReducer(state, {
      type: 'UPDATE_COMPONENT_NOISE',
      componentId: lna.id,
      noise: { noiseFigureDb: 2 },
    });

    const sim = runCircuitSimulation(state.components, state.connections);
    const link = analyzeMultiStageLink({
      components: state.components,
      connections: state.connections,
      simulationResult: sim,
    });
    assert.equal(link.friisNoise?.valid, false);
    assert.equal(link.friisNoise?.totalNoiseFigureDb, null);
    assert.ok(link.friisNoise?.unsupportedStages.some((u) => u.includes('AWGN')));

    // Also verify direct helper call
    const direct = analyzeLinkNoiseFigure({
      path: link.selectedPath!,
      stages: link.stages,
      components: state.components,
    });
    assert.equal(direct.valid, false);
  });
});
