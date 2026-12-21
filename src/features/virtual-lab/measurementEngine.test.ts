import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  VIRTUAL_LAB_EXPERIMENTS,
  getExperimentById,
} from '../../content/virtualLab/experiments/index.ts';
import type { VirtualLabExperimentDefinition } from '../../types/virtualLabExperiments.ts';
import {
  evaluateExperimentMeasurements,
} from './experimentEngine.ts';
import {
  MEASUREMENT_DEFINITIONS,
  analyzeAmModulation,
  analyzeDsbScModulation,
  analyzeFilterResponse,
  analyzeFmModulation,
  analyzeFrequencyDomain,
  analyzeLinkPerformance,
  analyzeSimulationNode,
  analyzeSsbModulation,
  buildEngineeringReport,
  computeExtendedSignalMetrics,
  computeSignalPower,
  computeSnrDb,
  evaluateComparison,
  formatEngineeringReportCsv,
  formatEngineeringReportHtml,
  powerRatioToDb,
  voltageRatioToDb,
} from './measurementEngine.ts';
import {
  computeSingleSidedSpectrum,
  createNumericalSignal,
  runCircuitSimulation,
} from './numericalEngine.ts';
import {
  createInitialVirtualLabState,
  virtualLabReducer,
} from './virtualLabState.ts';

function buildExperimentCircuit(exp: VirtualLabExperimentDefinition) {
  let state = createInitialVirtualLabState();
  const idByType = new Map<string, string>();
  for (const req of exp.requiredComponents) {
    if (req.optional) continue;
    for (let i = 0; i < req.minCount; i++) {
      state = virtualLabReducer(state, {
        type: 'ADD_COMPONENT',
        definitionType: req.definitionType,
      });
      const added = state.components[state.components.length - 1];
      if (!idByType.has(req.definitionType)) {
        idByType.set(req.definitionType, added.id);
      }
    }
  }
  for (const rec of exp.recommendedParameters) {
    const comp = state.components.filter((c) => c.definitionType === rec.definitionType)[
      rec.instanceIndex ?? 0
    ];
    if (!comp) continue;
    state = virtualLabReducer(state, {
      type: 'UPDATE_COMPONENT_PARAM',
      componentId: comp.id,
      paramId: rec.paramId,
      value: rec.recommendedValue,
    });
  }
  for (const conn of exp.expectedConnections) {
    const srcId = idByType.get(conn.sourceType);
    const dstId = idByType.get(conn.targetType);
    if (!srcId || !dstId) continue;
    state = virtualLabReducer(state, {
      type: 'ADD_CONNECTION',
      connection: {
        sourceComponentId: srcId,
        sourceTerminalId: conn.sourceTerminalId,
        targetComponentId: dstId,
        targetTerminalId: conn.targetTerminalId,
      },
    });
  }
  return state;
}

function makeSine(freqHz: number, ampV: number, dcV = 0, fs = 8192, n = 4096) {
  const samples = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    samples[i] = dcV + ampV * Math.sin(2 * Math.PI * freqHz * (i / fs));
  }
  return createNumericalSignal({
    id: `sine-${freqHz}`,
    samples,
    sampleRateHz: fs,
    domain: 'baseband',
    sourceComponentId: 'src',
    sourceTerminalId: 'out',
    label: `Sine ${freqHz} Hz`,
    dominantFreqHz: freqHz,
  });
}

describe('Signal core statistics, power, impedance, and dB conversions', () => {
  it('computes exact RMS, peak, peak-to-peak, average, and DC offset for a biased sine wave', () => {
    const amp = 2.0;
    const dc = 0.5;
    // 100 Hz over 0.5 s => exact 50 integer cycles
    const sig = makeSine(100, amp, dc, 8192, 4096);
    const m = computeExtendedSignalMetrics(sig);

    assert.ok(Math.abs(m.peakAmplitudeV - 2.5) < 1e-3);
    assert.ok(Math.abs(m.peakToPeakV - 4.0) < 1e-3);
    assert.ok(Math.abs(m.averageValueV - dc) < 1e-3);
    assert.ok(Math.abs(m.dcOffsetV - dc) < 1e-3);
    const expectedRms = Math.sqrt(dc * dc + (amp * amp) / 2);
    assert.ok(Math.abs(m.rmsV - expectedRms) < 1e-3);
    assert.ok(Math.abs(m.normalizedPowerV2 - expectedRms * expectedRms) < 1e-3);
    assert.equal(m.physicalPowerW, null);
    assert.equal(m.referenceImpedanceOhm, null);
  });

  it('distinguishes normalized power (V^2) from physical power (W) and voltage vs power dB', () => {
    const norm = computeSignalPower(2.0);
    assert.equal(norm.unit, 'V²');
    assert.equal(norm.isNormalized, true);
    assert.equal(norm.value, 4.0);

    const phys = computeSignalPower(2.0, 50);
    assert.equal(phys.unit, 'W');
    assert.equal(phys.isNormalized, false);
    assert.ok(Math.abs(phys.value - 0.08) < 1e-12);

    // Voltage factor of 2 => +6.02 dB; power factor of 2 => +3.01 dB
    assert.ok(Math.abs(voltageRatioToDb(2) - 6.0206) < 0.01);
    assert.ok(Math.abs(powerRatioToDb(2) - 3.0103) < 0.01);
    assert.ok(Math.abs(voltageRatioToDb(0.5) - -6.0206) < 0.01);

    assert.ok(Math.abs((computeSnrDb(10, 1) ?? 0) - 10) < 1e-9);
    assert.equal(computeSnrDb(1, 0), null);
    assert.equal(computeSnrDb(1, -0.5), null);
  });

  it('exposes complete metadata for every cataloged measurement definition', () => {
    for (const def of Object.values(MEASUREMENT_DEFINITIONS)) {
      assert.ok(def.id.length > 0);
      assert.ok(def.displayName.length > 0);
      assert.ok(def.formula.length > 0);
      assert.ok(def.unit.length > 0);
      assert.ok(def.requiredInputs.length > 0);
      assert.ok(def.applicableTechniques.length > 0);
      assert.ok(def.validityConditions.length > 0);
      assert.ok(def.limitations.length > 0);
    }
  });
});

describe('Modulation analysis (AM, DSB-SC, SSB, FM)', () => {
  it('analyzes Conventional AM modulation index, carrier/sideband power, and overmodulation', () => {
    const exp = getExperimentById('exp-02-conventional-am')!;
    const state = buildExperimentCircuit(exp);
    const sim = runCircuitSimulation(state.components, state.connections);
    assert.equal(sim.status, 'ok');

    const amComp = state.components.find((c) => c.definitionType === 'am-modulator')!;
    const amOut = sim.nodeOutputs[amComp.id];
    const am = analyzeAmModulation(amOut.primarySignal!, amOut.spectrum, amComp);

    const muCfg = Number(amComp.params.modulationIndex);
    const ac = Number(amComp.params.carrierAmplitudeV);
    const expectedPc = (ac * ac) / 2;
    const expectedPt = expectedPc * (1 + (muCfg * muCfg) / 2);

    assert.ok(am.modulationIndexMeasured !== null);
    assert.ok(Math.abs(am.modulationIndexMeasured - muCfg) < 0.08);
    assert.equal(am.isOvermodulated, false);
    assert.ok(Math.abs(am.carrierPowerV2 - expectedPc) < 0.06);
    assert.ok(Math.abs(am.totalTransmittedPowerV2 - expectedPt) < 0.1);

    // Force overmodulation (mu = 1.4)
    const overState = virtualLabReducer(state, {
      type: 'UPDATE_COMPONENT_PARAM',
      componentId: amComp.id,
      paramId: 'modulationIndex',
      value: 1.4,
    });
    const overSim = runCircuitSimulation(overState.components, overState.connections);
    const overComp = overState.components.find((c) => c.definitionType === 'am-modulator')!;
    const overOut = overSim.nodeOutputs[overComp.id];
    const overAm = analyzeAmModulation(overOut.primarySignal!, overOut.spectrum, overComp);
    assert.equal(overAm.isOvermodulated, true);
    assert.ok(overAm.warnings.length > 0);
  });

  it('analyzes DSB-SC carrier suppression and coherent recovery correlation', () => {
    const exp = getExperimentById('exp-03-dsb-sc')!;
    const state = buildExperimentCircuit(exp);
    const sim = runCircuitSimulation(state.components, state.connections);
    assert.equal(sim.status, 'ok');

    const dsbComp = state.components.find((c) => c.definitionType === 'dsb-sc-modulator')!;
    const demodComp = state.components.find((c) => c.definitionType === 'coherent-demodulator')!;
    const srcComp = state.components.find((c) => c.definitionType === 'sine-source')!;
    const dsbOut = sim.nodeOutputs[dsbComp.id];
    const demodOut = demodComp ? sim.nodeOutputs[demodComp.id]?.primarySignal ?? null : null;
    const msgIn = srcComp ? sim.nodeOutputs[srcComp.id]?.primarySignal ?? null : null;

    const dsb = analyzeDsbScModulation(dsbOut.primarySignal!, dsbOut.spectrum, dsbComp, demodOut, msgIn);
    assert.ok(dsb.carrierSuppressionDb !== null && dsb.carrierSuppressionDb > 25);
    assert.ok(dsb.totalSidebandPowerV2 > 0);
    if (demodOut && msgIn) {
      assert.ok(dsb.coherentRecoveryCorrelation !== null && Math.abs(dsb.coherentRecoveryCorrelation) > 0.85);
    }
  });

  it('analyzes SSB wanted vs unwanted sideband rejection', () => {
    const exp = getExperimentById('exp-04-ssb')!;
    const state = buildExperimentCircuit(exp);
    const sim = runCircuitSimulation(state.components, state.connections);
    assert.equal(sim.status, 'ok');

    const ssbComp = state.components.find((c) => c.definitionType === 'ssb-modulator')!;
    const ssbOut = sim.nodeOutputs[ssbComp.id];
    const ssb = analyzeSsbModulation(ssbOut.primarySignal!, ssbOut.spectrum, ssbComp);

    assert.ok(ssb.unwantedSidebandRejectionDb !== null && ssb.unwantedSidebandRejectionDb > 15);
    assert.ok(ssb.desiredSidebandPowerV2 > ssb.unwantedSidebandPowerV2);
    assert.ok(ssb.occupiedBandwidthHz > 0);
  });

  it('analyzes FM frequency deviation, Carson bandwidth, and constant envelope', () => {
    const exp = getExperimentById('exp-05-fm')!;
    const state = buildExperimentCircuit(exp);
    const sim = runCircuitSimulation(state.components, state.connections);
    assert.equal(sim.status, 'ok');

    const fmComp = state.components.find((c) => c.definitionType === 'fm-modulator')!;
    const msgComp = state.components.find((c) => c.definitionType === 'sine-source')!;
    const fmOut = sim.nodeOutputs[fmComp.id];
    const msgSig = sim.nodeOutputs[msgComp.id]?.primarySignal ?? null;

    const fm = analyzeFmModulation(fmOut.primarySignal!, fmOut.spectrum, fmComp, msgSig);
    assert.ok(fm.measuredPeakDeviationHz !== null && fm.theoreticalPeakDeviationHz !== null);
    assert.ok(Math.abs(fm.measuredPeakDeviationHz - fm.theoreticalPeakDeviationHz) < 25);
    assert.ok(fm.carsonBandwidthHz !== null && fm.carsonBandwidthHz > 0);
    assert.equal(fm.isConstantEnvelope, true);
    assert.ok(fm.envelopeRipplePct !== null && fm.envelopeRipplePct < 3);
  });
});

describe('Frequency-domain, filter attenuation, and link comparison', () => {
  it('flags coarse FFT resolution and detects harmonics (THD) on distorted baseband tone', () => {
    const fs = 8192;
    const n = 256; // df = 32 Hz -> coarse resolution!
    const samples = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / fs;
      samples[i] = Math.sin(2 * Math.PI * 256 * t) + 0.1 * Math.sin(2 * Math.PI * 512 * t);
    }
    const sig = createNumericalSignal({
      id: 'distorted',
      samples,
      sampleRateHz: fs,
      domain: 'baseband',
      sourceComponentId: 'src',
      sourceTerminalId: 'out',
      label: 'Distorted Tone',
    });
    const spec = computeSingleSidedSpectrum(samples, fs, 'hann');
    const fd = analyzeFrequencyDomain(sig, spec);

    assert.equal(fd.resolutionQuality, 'approximate');
    assert.ok(fd.warnings.some((w) => w.includes('Coarse FFT bin spacing')));
    assert.equal(fd.harmonicDistortion.isMeaningful, true);
    assert.ok(Math.abs(fd.harmonicDistortion.thdPercent - 10) < 1.5);
  });

  it('measures filter passband and stopband attenuation against Butterworth theory', () => {
    const exp = getExperimentById('exp-07-filter-response')!;
    const state = buildExperimentCircuit(exp);
    const sim = runCircuitSimulation(state.components, state.connections);
    assert.equal(sim.status, 'ok');

    const lpfComp = state.components.find((c) => c.definitionType === 'lowpass-filter')!;
    const lpfOut = sim.nodeOutputs[lpfComp.id];
    const filterAnalysis = analyzeFilterResponse(
      lpfOut.primaryInputSignal!,
      lpfOut.primarySignal!,
      lpfComp
    );

    assert.ok(filterAnalysis.toneMeasurements.length >= 2);
    assert.ok(filterAnalysis.stopbandAttenuationDb !== null && filterAnalysis.stopbandAttenuationDb > 10);
    if (filterAnalysis.passbandAttenuationDb !== null) {
      assert.ok(filterAnalysis.passbandAttenuationDb < 6);
    }
  });

  it('handles compatible alignment, missing references, and mismatched sample rates in link performance', () => {
    const exp = getExperimentById('exp-06-noise-snr')!;
    const state = buildExperimentCircuit(exp);
    const sim = runCircuitSimulation(state.components, state.connections);
    assert.equal(sim.status, 'ok');

    const srcComp = state.components.find((c) => c.definitionType === 'sine-source')!;
    const awgnComp = state.components.find((c) => c.definitionType === 'awgn-channel')!;
    const link = analyzeLinkPerformance(sim.nodeOutputs[srcComp.id], sim.nodeOutputs[awgnComp.id]);

    assert.equal(link.available, true);
    assert.equal(link.sampleRateCompatible, true);
    assert.ok(link.outputSnrDb !== null && link.noiseContributionV2 !== null && link.noiseContributionV2 > 0);

    // Missing reference returns unavailable cleanly
    const missing = analyzeLinkPerformance(null, sim.nodeOutputs[awgnComp.id]);
    assert.equal(missing.available, false);
    assert.ok(missing.unavailableReason);

    // Mismatched sample rates rejected cleanly
    const mismatchedSig = makeSine(100, 1, 0, 16384, 4096);
    const mismatchedNode = {
      ...sim.nodeOutputs[srcComp.id],
      primarySignal: mismatchedSig,
    };
    const badRate = analyzeLinkPerformance(mismatchedNode, sim.nodeOutputs[awgnComp.id]);
    assert.equal(badRate.available, false);
    assert.equal(badRate.sampleRateCompatible, false);
  });
});

describe('Theoretical comparisons, report exports, and guided experiment integration', () => {
  it('evaluates match, deviation, relative error guard near zero, and unavailable status', () => {
    const match = evaluateComparison({
      id: 'c1',
      label: 'Gain',
      category: 'link',
      unit: 'dB',
      formula: '20 log10(Vout/Vin)',
      theoreticalValue: 6.0,
      measuredValue: 6.1,
      toleranceAbs: 0.2,
      explanation: 'OK',
    });
    assert.equal(match.status, 'match');
    assert.ok(Math.abs((match.relativeErrorPct ?? 0) - 1.6667) < 0.05);

    const dev = evaluateComparison({
      id: 'c2',
      label: 'SNR',
      category: 'signal',
      unit: 'dB',
      formula: '10 log10(Ps/Pn)',
      theoreticalValue: 20,
      measuredValue: 15,
      toleranceAbs: 1,
      explanation: 'Deviation',
    });
    assert.equal(dev.status, 'deviation');
    assert.equal(dev.absoluteDiff, -5);

    // Zero theory guards division by zero
    const zeroTheory = evaluateComparison({
      id: 'c3',
      label: 'DC',
      category: 'signal',
      unit: 'V',
      formula: 'mean(x)',
      theoreticalValue: 0,
      measuredValue: 0.01,
      toleranceAbs: 0.05,
      explanation: 'Zero reference',
    });
    assert.equal(zeroTheory.status, 'match');
    assert.equal(zeroTheory.relativeErrorPct, null);

    const unavail = evaluateComparison({
      id: 'c4',
      label: 'Missing',
      category: 'signal',
      unit: 'V',
      formula: '—',
      theoreticalValue: null,
      measuredValue: 1,
      toleranceAbs: 0.1,
      explanation: 'Missing',
    });
    assert.equal(unavail.status, 'unavailable');
  });

  it('generates escaped CSV and printable HTML engineering reports containing all required sections', () => {
    const exp = getExperimentById('exp-02-conventional-am')!;
    const state = buildExperimentCircuit(exp);
    const sim = runCircuitSimulation(state.components, state.connections);
    assert.equal(sim.status, 'ok');

    const amComp = state.components.find((c) => c.definitionType === 'am-modulator')!;
    const analysis = analyzeSimulationNode(sim, state.components, state.connections, amComp.id)!;
    assert.ok(analysis);

    const report = buildEngineeringReport({
      simulation: sim,
      components: state.components,
      analysis,
      experimentId: exp.id,
      experimentName: exp.title,
      studentConclusion: 'Observed carrier & sidebands; <script>test</script> "quoted, text".',
    });

    const csv = formatEngineeringReportCsv(report);
    assert.ok(csv.includes(exp.title));
    assert.ok(csv.includes('Sample Rate'));
    assert.ok(csv.includes('Theoretical Comparison'));
    assert.ok(csv.includes('""quoted, text""'));

    const html = formatEngineeringReportHtml(report);
    assert.ok(html.includes('<!doctype html>'));
    assert.ok(html.includes('Circuit Components'));
    assert.ok(html.includes('Measurement Results'));
    assert.ok(html.includes('&lt;script&gt;test&lt;/script&gt;'));
    assert.ok(!html.includes('<script>test</script>'));
  });

  it('integrates cleanly with all 7 guided experiments through evaluateExperimentMeasurements', () => {
    for (const exp of VIRTUAL_LAB_EXPERIMENTS) {
      const state = buildExperimentCircuit(exp);
      const sim = runCircuitSimulation(state.components, state.connections);
      assert.equal(sim.status, 'ok', `Experiment ${exp.id} failed simulation`);
      const rows = evaluateExperimentMeasurements(exp, sim, state.components);
      assert.ok(rows.length > 0);
      const lastNodeId = sim.nodeOrder[sim.nodeOrder.length - 1];
      const analysis = analyzeSimulationNode(sim, state.components, state.connections, lastNodeId);
      assert.ok(analysis !== null);
      assert.ok(analysis.measurements.length > 0);
    }
  });
});
