import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  componentSupportsAnyImpedance,
  computeImpedanceMatching,
  computePhysicalPower,
  computePowerFromCurrent,
  computeTheveninTransfer,
  getComponentImpedanceSupport,
  resolveNodeImpedanceContext,
  sanitizeImpedanceConfig,
  validateImpedanceOhm,
} from './impedanceModel.ts';
import {
  analyzeSimulationNode,
  buildEngineeringReport,
  computeSignalPower,
  formatEngineeringReportCsv,
  formatEngineeringReportHtml,
} from './measurementEngine.ts';
import { createNumericalSignal, runCircuitSimulation } from './numericalEngine.ts';
import {
  createInitialVirtualLabState,
  virtualLabReducer,
} from './virtualLabState.ts';

function buildSimpleSourceScopeCircuit() {
  let state = createInitialVirtualLabState();
  state = virtualLabReducer(state, {
    type: 'ADD_COMPONENT',
    definitionType: 'sine-source',
    position: { x: 80, y: 120 },
  });
  const sourceId = state.components[0].id;
  state = virtualLabReducer(state, {
    type: 'UPDATE_COMPONENT_PARAM',
    componentId: sourceId,
    paramId: 'amplitudeV',
    value: Math.SQRT2, // V_rms = 1.0 V
  });
  state = virtualLabReducer(state, {
    type: 'UPDATE_COMPONENT_PARAM',
    componentId: sourceId,
    paramId: 'frequencyHz',
    value: 50,
  });

  state = virtualLabReducer(state, {
    type: 'ADD_COMPONENT',
    definitionType: 'oscilloscope',
    position: { x: 340, y: 120 },
  });
  const scopeId = state.components[1].id;

  state = virtualLabReducer(state, {
    type: 'ADD_CONNECTION',
    connection: {
      sourceComponentId: sourceId,
      sourceTerminalId: 'out',
      targetComponentId: scopeId,
      targetTerminalId: 'ch1',
    },
  });

  return { state, sourceId, scopeId };
}

describe('Impedance validation & capability matrix', () => {
  it('accepts valid positive resistances and empty unset values', () => {
    assert.deepEqual(validateImpedanceOhm(50), { valid: true, value: 50 });
    assert.deepEqual(validateImpedanceOhm(75.5), { valid: true, value: 75.5 });
    assert.deepEqual(validateImpedanceOhm('600'), { valid: true, value: 600 });
    assert.deepEqual(validateImpedanceOhm(null), { valid: true, value: null });
    assert.deepEqual(validateImpedanceOhm(undefined), { valid: true, value: null });
    assert.deepEqual(validateImpedanceOhm(''), { valid: true, value: null });
  });

  it('rejects zero, negative, NaN, Infinity, and non-numeric resistance values', () => {
    for (const bad of [0, -1, -50, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 'abc', '0']) {
      const res = validateImpedanceOhm(bad);
      assert.equal(res.valid, false, `Expected ${String(bad)} to be invalid`);
      assert.equal(res.value, null);
      assert.ok(res.error && res.error.length > 0);
    }
  });

  it('sanitizes invalid entries to null without throwing', () => {
    const clean = sanitizeImpedanceConfig({
      sourceImpedanceOhm: 50,
      loadImpedanceOhm: -75,
      referenceImpedanceOhm: Number.NaN,
      portImpedanceOhm: 600,
    });
    assert.equal(clean.sourceImpedanceOhm, 50);
    assert.equal(clean.loadImpedanceOhm, null);
    assert.equal(clean.referenceImpedanceOhm, null);
    assert.equal(clean.portImpedanceOhm, 600);
  });

  it('exposes impedance settings only on physically modeled blocks, not abstract DSP blocks', () => {
    assert.equal(componentSupportsAnyImpedance('sine-source'), true);
    assert.equal(getComponentImpedanceSupport('sine-source').supportsSource, true);
    assert.equal(getComponentImpedanceSupport('sine-source').supportsLoad, false);

    assert.equal(componentSupportsAnyImpedance('gain-stage'), true);
    assert.equal(componentSupportsAnyImpedance('attenuator-channel'), true);
    assert.equal(componentSupportsAnyImpedance('awgn-channel'), true);
    assert.equal(componentSupportsAnyImpedance('oscilloscope'), true);
    assert.equal(componentSupportsAnyImpedance('spectrum-analyzer'), true);

    for (const dspType of [
      'am-modulator',
      'dsb-sc-modulator',
      'ssb-modulator',
      'fm-modulator',
      'pm-modulator',
      'lowpass-filter',
      'bandpass-filter',
      'envelope-detector',
      'coherent-demodulator',
    ]) {
      assert.equal(
        componentSupportsAnyImpedance(dspType),
        false,
        `Abstract DSP block ${dspType} must not expose impedance settings`
      );
    }
  });
});

describe('Physical power, current, dBm, and dBW calculations', () => {
  it('computes P = V^2/R, I = V/R, and matches P = I^2*R cross-check', () => {
    const res = computePhysicalPower(10, 50, 'load');
    assert.ok(res);
    assert.ok(Math.abs(res.powerW - 2.0) < 1e-12);
    assert.ok(Math.abs(res.rmsCurrentA - 0.2) < 1e-12);
    assert.ok(Math.abs(res.powerFromCurrentW - res.powerW) < 1e-12);
    assert.equal(res.isZeroPower, false);

    const fromCurrent = computePowerFromCurrent(0.2, 50);
    assert.ok(fromCurrent);
    assert.ok(Math.abs(fromCurrent.powerW - 2.0) < 1e-12);
    assert.ok(Math.abs(fromCurrent.voltageVrms - 10.0) < 1e-12);
  });

  it('converts 1 W and 1 mW accurately to dBW and dBm', () => {
    // 1 W into 50 Ω -> V_rms = sqrt(50)
    const oneWatt = computePhysicalPower(Math.sqrt(50), 50, 'reference');
    assert.ok(oneWatt);
    assert.ok(Math.abs(oneWatt.powerW - 1.0) < 1e-12);
    assert.ok(oneWatt.powerDbw !== null && Math.abs(oneWatt.powerDbw - 0.0) < 1e-9);
    assert.ok(oneWatt.powerDbm !== null && Math.abs(oneWatt.powerDbm - 30.0) < 1e-9);

    // 1 mW into 50 Ω -> V_rms = sqrt(0.05)
    const oneMw = computePhysicalPower(Math.sqrt(0.05), 50, 'reference');
    assert.ok(oneMw);
    assert.ok(Math.abs(oneMw.powerW - 1e-3) < 1e-12);
    assert.ok(oneMw.powerDbm !== null && Math.abs(oneMw.powerDbm - 0.0) < 1e-9);
    assert.ok(oneMw.powerDbw !== null && Math.abs(oneMw.powerDbw - -30.0) < 1e-9);
  });

  it('handles zero power cleanly without producing -Infinity or NaN', () => {
    const zero = computePhysicalPower(0, 50, 'load');
    assert.ok(zero);
    assert.equal(zero.powerW, 0);
    assert.equal(zero.rmsCurrentA, 0);
    assert.equal(zero.isZeroPower, true);
    assert.equal(zero.powerDbm, null);
    assert.equal(zero.powerDbw, null);
  });

  it('preserves normalized V^2 power behavior when no impedance is configured', () => {
    const normalized = computeSignalPower(2, null);
    assert.equal(normalized.isNormalized, true);
    assert.equal(normalized.unit, 'V²');
    assert.ok(Math.abs(normalized.value - 4) < 1e-12);

    const physical = computeSignalPower(2, 50);
    assert.equal(physical.isNormalized, false);
    assert.equal(physical.unit, 'W');
    assert.ok(Math.abs(physical.value - 0.08) < 1e-12);
  });
});

describe('Thevenin resistive divider & matching calculations', () => {
  it('models maximum power transfer when RL = RS', () => {
    const th = computeTheveninTransfer(10, 50, 50);
    assert.ok(th);
    assert.ok(Math.abs(th.voltageDividerRatio - 0.5) < 1e-12);
    assert.ok(Math.abs(th.loadVoltageVrms - 5.0) < 1e-12);
    assert.ok(Math.abs(th.loadCurrentArms - 0.1) < 1e-12);
    assert.ok(Math.abs(th.loadPowerW - 0.5) < 1e-12);
    assert.ok(Math.abs(th.maxAvailablePowerW - 0.5) < 1e-12);
    assert.ok(Math.abs(th.powerTransferEfficiency - 1.0) < 1e-12);
    assert.equal(th.isMaximumPowerTransfer, true);
  });

  it('models mismatched Thevenin power transfer below Pmax', () => {
    const th = computeTheveninTransfer(10, 50, 150);
    assert.ok(th);
    assert.ok(Math.abs(th.loadVoltageVrms - 7.5) < 1e-12);
    assert.ok(Math.abs(th.loadPowerW - 0.375) < 1e-12);
    assert.ok(Math.abs(th.powerTransferEfficiency - 0.75) < 1e-12);
    assert.equal(th.isMaximumPowerTransfer, false);
  });

  it('computes matched impedance (Γ = 0, RL = ∞, ML = 0, VSWR = 1)', () => {
    const m = computeImpedanceMatching(50, 50);
    assert.ok(m);
    assert.equal(m.isMatched, true);
    assert.ok(Math.abs(m.reflectionCoefficient) < 1e-12);
    assert.equal(m.returnLossDb, Number.POSITIVE_INFINITY);
    assert.equal(m.mismatchLossDb, 0);
    assert.ok(Math.abs(m.vswr - 1.0) < 1e-12);
  });

  it('computes mismatched real-resistance Γ, RL, ML, and VSWR for 75 Ω on 50 Ω', () => {
    const m = computeImpedanceMatching(50, 75);
    assert.ok(m);
    assert.equal(m.isMatched, false);
    assert.ok(Math.abs(m.reflectionCoefficient - 0.2) < 1e-12);
    assert.ok(Math.abs(m.returnLossDb - 13.979400086720377) < 1e-6);
    assert.ok(Math.abs(m.mismatchLossDb - 0.17728766960431593) < 1e-6);
    assert.ok(Math.abs(m.vswr - 1.5) < 1e-12);
  });
});

describe('Simulation integration, reducer behavior, and report exports', () => {
  it('never invents a default 50 Ω impedance when none is configured', () => {
    const { state, scopeId } = buildSimpleSourceScopeCircuit();
    const ctx = resolveNodeImpedanceContext(scopeId, state.components, state.connections);
    assert.equal(ctx.sourceImpedanceOhm, null);
    assert.equal(ctx.loadImpedanceOhm, null);
    assert.equal(ctx.referenceImpedanceOhm, null);
    assert.equal(ctx.activePowerImpedanceOhm, null);

    const sim = runCircuitSimulation(state.components, state.connections);
    const analysis = analyzeSimulationNode(sim, state.components, state.connections, scopeId);
    assert.ok(analysis);
    assert.equal(analysis.physicalPower, null);
    assert.equal(analysis.matching, null);
    assert.equal(analysis.theveninTransfer, null);
    assert.equal(
      analysis.measurements.some((m) => m.definition.category === 'physical-power'),
      false
    );
  });

  it('preserves existing simulationResult when UPDATE_COMPONENT_IMPEDANCE runs', () => {
    const { state, scopeId, sourceId } = buildSimpleSourceScopeCircuit();
    const sim = runCircuitSimulation(state.components, state.connections);
    const withSim = { ...state, simulationResult: sim };

    const afterSrcImp = virtualLabReducer(withSim, {
      type: 'UPDATE_COMPONENT_IMPEDANCE',
      componentId: sourceId,
      impedance: { sourceImpedanceOhm: 50 },
    });
    assert.equal(afterSrcImp.simulationResult, sim);

    const afterScopeImp = virtualLabReducer(afterSrcImp, {
      type: 'UPDATE_COMPONENT_IMPEDANCE',
      componentId: scopeId,
      impedance: { loadImpedanceOhm: 75, referenceImpedanceOhm: 50 },
    });
    assert.equal(afterScopeImp.simulationResult, sim);

    const analysis = analyzeSimulationNode(
      sim,
      afterScopeImp.components,
      afterScopeImp.connections,
      scopeId
    );
    assert.ok(analysis);
    assert.ok(analysis.physicalPower);
    assert.ok(analysis.theveninTransfer);
    assert.ok(analysis.matching);
    assert.equal(analysis.physicalPower.impedanceOhm, 50);
    assert.ok(Math.abs(analysis.matching.reflectionCoefficient - 0.2) < 1e-9);
    // Normalized V^2 remains present and distinct
    assert.ok(analysis.signalMetrics);
    assert.ok(analysis.measurements.some((m) => m.id === 'signal-power'));
    assert.ok(analysis.measurements.some((m) => m.id === 'physical-power-w'));
    assert.ok(analysis.measurements.some((m) => m.id === 'power-dbm'));
    assert.ok(analysis.measurements.some((m) => m.id === 'power-dbw'));
    assert.ok(analysis.measurements.some((m) => m.id === 'rms-current'));

    const report = buildEngineeringReport({
      simulation: sim,
      components: afterScopeImp.components,
      analysis,
    });
    assert.ok(report.impedanceSummary);
    assert.equal(report.impedanceSummary.sourceImpedanceOhm, 50);
    assert.equal(report.impedanceSummary.loadImpedanceOhm, 75);
    assert.equal(report.impedanceSummary.referenceImpedanceOhm, 50);

    const csv = formatEngineeringReportCsv(report);
    assert.match(csv, /Impedance Summary/);
    assert.match(csv, /Physical Power \(dBm\)/);
    assert.match(csv, /Reflection Coefficient/);
    assert.match(csv, /Return Loss/);
    assert.match(csv, /Mismatch Loss/);
    assert.match(csv, /Rs=50 Ω/);

    const html = formatEngineeringReportHtml(report);
    assert.match(html, /Impedance, Physical Power &amp; Matching Summary/);
    assert.match(html, /dBm/);
    assert.match(html, /Reflection Coefficient/);
    assert.match(html, /Simplified real-resistance matching/);
  });

  it('formats matched return loss as ∞ (matched) and zero power dBm/dBW as −∞', () => {
    const { state, scopeId } = buildSimpleSourceScopeCircuit();
    const next = virtualLabReducer(state, {
      type: 'UPDATE_COMPONENT_IMPEDANCE',
      componentId: scopeId,
      impedance: { loadImpedanceOhm: 50, referenceImpedanceOhm: 50 },
    });

    const sim = runCircuitSimulation(next.components, next.connections);
    const scopeOut = sim.nodeOutputs[scopeId];
    assert.ok(scopeOut && scopeOut.primarySignal);
    const zeroSamples = new Float64Array(scopeOut.primarySignal.samples.length);
    const zeroSim = {
      ...sim,
      nodeOutputs: {
        ...sim.nodeOutputs,
        [scopeId]: {
          ...scopeOut,
          primarySignal: createNumericalSignal({
            id: scopeOut.primarySignal.id,
            samples: zeroSamples,
            sampleRateHz: scopeOut.primarySignal.sampleRateHz,
            domain: scopeOut.primarySignal.domain,
            sourceComponentId: scopeId,
            sourceTerminalId: 'ch1',
            label: 'Zero Signal',
          }),
        },
      },
    };
    const analysis = analyzeSimulationNode(zeroSim, next.components, next.connections, scopeId);
    assert.ok(analysis);
    const dbmRow = analysis.measurements.find((m) => m.id === 'power-dbm');
    const dbwRow = analysis.measurements.find((m) => m.id === 'power-dbw');
    const rlRow = analysis.measurements.find((m) => m.id === 'return-loss');
    assert.equal(dbmRow?.formattedValue, '−∞');
    assert.equal(dbwRow?.formattedValue, '−∞');
    assert.equal(rlRow?.formattedValue, '∞ (matched)');
  });
});
