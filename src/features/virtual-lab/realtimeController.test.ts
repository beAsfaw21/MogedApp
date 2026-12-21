import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getExperimentById } from '../../content/virtualLab/experiments/index.ts';
import type { VirtualLabExperimentDefinition } from '../../types/virtualLabExperiments.ts';
import type { OscilloscopeControlState } from '../../types/virtualLabRealtime.ts';
import type { NumericalSignal, VirtualLabSimulationResult } from '../../types/virtualLabSimulation.ts';
import {
  evaluateExperimentMeasurements,
  getExperimentProgressRecord,
  createEmptyProgressStore,
  startExperimentRecord,
  toggleProcedureStep,
  updateExperimentConclusion,
} from './experimentEngine.ts';
import { runCircuitSimulation } from './numericalEngine.ts';
import {
  DEFAULT_OSCILLOSCOPE_CONTROLS,
  RealtimeExecutionController,
  buildLiveSpectrumFrame,
  classifyParameterChange,
  estimateNoiseFloorDb,
  extractOscilloscopeFrame,
  findCircularTriggerCrossing,
} from './realtimeController.ts';
import {
  createInitialVirtualLabState,
  virtualLabReducer,
} from './virtualLabState.ts';

function makeSineSignal(
  freqHz: number,
  sampleRateHz: number,
  sampleCount: number,
  amplitudeV = 1.0,
  noiseStdV = 0
): NumericalSignal {
  const samples = new Float64Array(sampleCount);
  let seed = 1337;
  const nextRand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < sampleCount; i++) {
    const t = i / sampleRateHz;
    let noise = 0;
    if (noiseStdV > 0) {
      const u1 = Math.max(1e-7, nextRand());
      const u2 = nextRand();
      noise = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2) * noiseStdV;
    }
    samples[i] = amplitudeV * Math.sin(2 * Math.PI * freqHz * t) + noise;
  }
  return {
    id: 'sig-1',
    samples,
    sampleRateHz,
    sampleCount,
    durationSec: sampleCount / sampleRateHz,
    t0Sec: 0,
    domain: 'baseband',
    unit: 'V',
    metadata: {
      sourceComponentId: 'src-1',
      sourceTerminalId: 'out',
      label: 'Test Sine',
      peakAmplitude: amplitudeV,
      minSample: -amplitudeV,
      maxSample: amplitudeV,
      rms: amplitudeV / Math.SQRT2,
      dcOffset: 0,
      power: (amplitudeV * amplitudeV) / 2,
    },
  };
}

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

function makeFakeController() {
  let nowMs = 1000;
  let nextTimerId = 1;
  const activeTimers = new Map<unknown, { fn: () => void; ms: number }>();
  let scheduleCalls = 0;
  let clearCalls = 0;

  const controller = new RealtimeExecutionController({
    tickIntervalMs: 50,
    defaultSpectrumRefreshMs: 250,
    playbackTimeScale: 0.1,
    now: () => nowMs,
    scheduleInterval: (fn, ms) => {
      scheduleCalls++;
      const id = nextTimerId++;
      activeTimers.set(id, { fn, ms });
      return id;
    },
    clearIntervalFn: (id) => {
      clearCalls++;
      activeTimers.delete(id);
    },
  });

  return {
    controller,
    advanceWallMs: (ms: number) => {
      nowMs += ms;
    },
    getScheduleCalls: () => scheduleCalls,
    getClearCalls: () => clearCalls,
    getActiveTimerCount: () => activeTimers.size,
  };
}

function makeValidSimResult(): VirtualLabSimulationResult {
  const exp = getExperimentById('exp-01-signal-generation');
  assert.ok(exp);
  const state = buildExperimentCircuit(exp);
  return runCircuitSimulation(state.components, state.connections);
}

describe('RealtimeExecutionController', () => {
  it('manages play, pause, resume, reset, and blocks play in error state', () => {
    const harness = makeFakeController();
    const { controller } = harness;
    const simResult = makeValidSimResult();
    assert.equal(simResult.status, 'ok');

    // Without committed samples, play stays idle
    assert.equal(controller.getSnapshot().status, 'idle');
    controller.play();
    assert.equal(controller.getSnapshot().status, 'idle');
    assert.equal(harness.getActiveTimerCount(), 0);

    // Commit valid result -> play -> pause -> resume -> reset
    controller.commitSimulationResult(simResult);
    controller.play();
    assert.equal(controller.getSnapshot().status, 'running');
    assert.equal(harness.getActiveTimerCount(), 1);

    controller.stepWallDeltaMs(50);
    assert.ok(controller.getSnapshot().simTimeSec > 0);
    assert.equal(controller.getSnapshot().oscFrameCount, 1);

    controller.pause();
    assert.equal(controller.getSnapshot().status, 'paused');
    assert.equal(harness.getActiveTimerCount(), 0);
    const pausedTime = controller.getSnapshot().simTimeSec;
    assert.equal(controller.stepWallDeltaMs(50), false);
    assert.equal(controller.getSnapshot().simTimeSec, pausedTime);

    controller.resume();
    assert.equal(controller.getSnapshot().status, 'running');
    assert.equal(harness.getActiveTimerCount(), 1);

    controller.reset();
    assert.equal(controller.getSnapshot().status, 'idle');
    assert.equal(controller.getSnapshot().simTimeSec, 0);
    assert.equal(controller.getSnapshot().bufferCursorSample, 0);
    assert.equal(harness.getActiveTimerCount(), 0);

    // Error state blocks play cleanly
    controller.commitSimulationResult({
      ...simResult,
      status: 'error',
      diagnostics: [
        {
          severity: 'error',
          stage: 'validation',
          message: 'Carrier frequency must be positive.',
        },
      ],
    });
    assert.equal(controller.getSnapshot().status, 'error');
    controller.play();
    assert.equal(controller.getSnapshot().status, 'error');
    assert.equal(harness.getActiveTimerCount(), 0);
  });

  it('prevents duplicate execution loops and cleans up on dispose', () => {
    const harness = makeFakeController();
    const { controller } = harness;
    controller.commitSimulationResult(makeValidSimResult());

    let emissions = 0;
    const unsub = controller.subscribe(() => {
      emissions++;
    });

    controller.play();
    controller.play();
    controller.play();

    assert.equal(harness.getScheduleCalls(), 1);
    assert.equal(harness.getActiveTimerCount(), 1);
    assert.ok(controller.isLoopActive());

    controller.dispose();
    assert.equal(harness.getClearCalls(), 1);
    assert.equal(harness.getActiveTimerCount(), 0);
    assert.equal(controller.isLoopActive(), false);

    const before = emissions;
    controller.setSpeed(2);
    assert.equal(emissions, before); // listeners cleared
    unsub();
  });

  it('scales playback simTimeSec by speed (0.5x, 1x, 2x) without changing solver sampleRateHz', () => {
    const harness = makeFakeController();
    const { controller } = harness;
    const simResult = makeValidSimResult();
    const expectedFs = simResult.config.sampleRateHz;

    controller.commitSimulationResult(simResult);
    controller.play();

    controller.setSpeed(0.5);
    controller.stepWallDeltaMs(100);
    const dtHalf = controller.getSnapshot().simTimeSec;
    assert.equal(controller.getSnapshot().sampleRateHz, expectedFs);

    controller.reset();
    controller.commitSimulationResult(simResult);
    controller.play();
    controller.setSpeed(1);
    controller.stepWallDeltaMs(100);
    const dtOne = controller.getSnapshot().simTimeSec;
    assert.equal(controller.getSnapshot().sampleRateHz, expectedFs);

    controller.reset();
    controller.commitSimulationResult(simResult);
    controller.play();
    controller.setSpeed(2);
    controller.stepWallDeltaMs(100);
    const dtTwo = controller.getSnapshot().simTimeSec;
    assert.equal(controller.getSnapshot().sampleRateHz, expectedFs);

    assert.ok(Math.abs(dtOne / dtHalf - 2) < 1e-6);
    assert.ok(Math.abs(dtTwo / dtOne - 2) < 1e-6);
  });

  it('keeps buffer cursor and oscilloscope frame strictly bounded over many steps', () => {
    const harness = makeFakeController();
    const { controller } = harness;
    const simResult = makeValidSimResult();
    const n = simResult.config.sampleCount;

    controller.commitSimulationResult(simResult);
    controller.play();
    controller.setSpeed(2);

    for (let i = 0; i < 600; i++) {
      controller.stepWallDeltaMs(100);
      const cursor = controller.getSnapshot().bufferCursorSample;
      assert.ok(cursor >= 0 && cursor < n, `Cursor out of bounds: ${cursor}`);
    }

    const sig = makeSineSignal(250, 8192, 4096, 1.5);
    const { frame } = extractOscilloscopeFrame({
      primary: sig,
      controls: { ...DEFAULT_OSCILLOSCOPE_CONTROLS, timebaseMsPerDiv: 2 },
      bufferCursorSample: 3900, // near end of circular buffer -> must wrap cleanly
      simTimeSec: 1.25,
    });
    assert.equal(frame.primarySamples.length, frame.windowSampleCount);
    assert.ok(frame.windowSampleCount > 0 && frame.windowSampleCount <= sig.sampleCount);
  });

  it('marks state updating/stale on parameter change and clears on commit', () => {
    const harness = makeFakeController();
    const { controller } = harness;
    const simResult = makeValidSimResult();

    controller.commitSimulationResult(simResult);
    assert.equal(controller.getSnapshot().isUpdating, false);
    assert.equal(controller.getSnapshot().isStale, false);

    controller.markUpdating('Parameter updated');
    assert.equal(controller.getSnapshot().isUpdating, true);
    assert.equal(controller.getSnapshot().isStale, true);

    controller.commitSimulationResult(simResult);
    assert.equal(controller.getSnapshot().isUpdating, false);
    assert.equal(controller.getSnapshot().isStale, false);
    assert.equal(controller.getSnapshot().lastSpectrumRefreshMs, 0);
  });

  it('throttles spectrum refreshes according to refreshIntervalMs', () => {
    const harness = makeFakeController();
    const { controller } = harness;
    controller.setSpectrumRefreshInterval(250);

    // First refresh is allowed immediately
    assert.equal(controller.shouldRefreshSpectrum(), true);
    controller.recordSpectrumRefreshed();

    harness.advanceWallMs(100);
    assert.equal(controller.shouldRefreshSpectrum(), false);

    harness.advanceWallMs(149);
    assert.equal(controller.shouldRefreshSpectrum(), false);

    harness.advanceWallMs(1);
    assert.equal(controller.shouldRefreshSpectrum(), true);

    // Forced refresh (e.g., window change or node switch) bypasses interval
    controller.recordSpectrumRefreshed();
    harness.advanceWallMs(10);
    assert.equal(controller.shouldRefreshSpectrum(true), true);
  });

  it('classifies instrument-only vs circuit-recalc parameter changes accurately', () => {
    assert.equal(classifyParameterChange('oscilloscope'), 'instrument-only');
    assert.equal(classifyParameterChange('spectrum-analyzer'), 'instrument-only');
    assert.equal(classifyParameterChange('sine-generator'), 'circuit-recalc');
    assert.equal(classifyParameterChange('low-pass-filter'), 'circuit-recalc');
    assert.equal(classifyParameterChange('awgn-channel'), 'circuit-recalc');
  });
});

describe('Oscilloscope Trigger & Spectrum Helpers', () => {
  it('detects rising and falling crossings at the configured trigger level', () => {
    const sig = makeSineSignal(200, 8192, 2048, 2.0);
    const riseIdx = findCircularTriggerCrossing(sig.samples, 0, 500, 0.5, 'rising');
    const fallIdx = findCircularTriggerCrossing(sig.samples, 0, 500, 0.5, 'falling');

    assert.ok(riseIdx > 0);
    assert.ok(fallIdx > riseIdx);
    assert.ok(sig.samples[riseIdx - 1] < 0.5 && sig.samples[riseIdx] >= 0.5);
    assert.ok(sig.samples[fallIdx - 1] > 0.5 && sig.samples[fallIdx] <= 0.5);
  });

  it('supports auto free-run, normal waiting/hold, and single arm->capture->freeze', () => {
    const sig = makeSineSignal(200, 8192, 2048, 1.0);

    // Auto falls back to free-run when threshold is unreachable
    const autoNoTrig = extractOscilloscopeFrame({
      primary: sig,
      controls: {
        ...DEFAULT_OSCILLOSCOPE_CONTROLS,
        sweepMode: 'auto',
        triggerLevelV: 5.0,
      },
      bufferCursorSample: 120,
      simTimeSec: 0.1,
    });
    assert.equal(autoNoTrig.frame.triggerStatus, 'free-run');
    assert.equal(autoNoTrig.frame.bufferStartIndex, 120);

    // Normal holds previous valid frame and reports waiting when no crossing found
    const initial = extractOscilloscopeFrame({
      primary: sig,
      controls: { ...DEFAULT_OSCILLOSCOPE_CONTROLS, sweepMode: 'normal', triggerLevelV: 0.2 },
      bufferCursorSample: 0,
      simTimeSec: 0.1,
    });
    assert.equal(initial.frame.triggerStatus, 'triggered');

    const held = extractOscilloscopeFrame({
      primary: sig,
      controls: { ...DEFAULT_OSCILLOSCOPE_CONTROLS, sweepMode: 'normal', triggerLevelV: 5.0 },
      bufferCursorSample: 300,
      simTimeSec: 0.2,
      previousFrame: initial.frame,
    });
    assert.equal(held.frame.triggerStatus, 'waiting');
    assert.equal(held.frame.bufferStartIndex, initial.frame.bufferStartIndex);

    // Single mode: armed captures once, subsequent call stays frozen
    const armedControls: OscilloscopeControlState = {
      ...DEFAULT_OSCILLOSCOPE_CONTROLS,
      sweepMode: 'single',
      triggerLevelV: 0.25,
      singleArmed: true,
      singleCaptured: false,
    };
    const captured = extractOscilloscopeFrame({
      primary: sig,
      controls: armedControls,
      bufferCursorSample: 10,
      simTimeSec: 0.3,
    });
    assert.equal(captured.capturedNow, true);
    assert.equal(captured.frame.triggerStatus, 'captured');

    const frozen = extractOscilloscopeFrame({
      primary: sig,
      controls: { ...armedControls, singleArmed: false, singleCaptured: true },
      bufferCursorSample: 777,
      simTimeSec: 0.9,
      previousFrame: captured.frame,
    });
    assert.equal(frozen.capturedNow, false);
    assert.equal(frozen.frame.triggerStatus, 'captured');
    assert.equal(frozen.frame.bufferStartIndex, captured.frame.bufferStartIndex);
  });

  it('computes calibrated live spectrum frames and noise-floor estimates', () => {
    const clean = makeSineSignal(500, 8192, 4096, 1.0, 0);
    const noisy = makeSineSignal(500, 8192, 4096, 1.0, 0.25);

    const cleanFrame = buildLiveSpectrumFrame(clean, 'node-1', 'hann', 1000, 0.1);
    const noisyFrame = buildLiveSpectrumFrame(noisy, 'node-1', 'hann', 1250, 0.2);

    assert.ok(Math.abs(cleanFrame.spectrum.peakFreqHz - 500) <= cleanFrame.spectrum.dfHz * 1.5);
    assert.ok(Math.abs(cleanFrame.spectrum.peakLinear - 1.0) < 0.08);
    assert.ok(
      noisyFrame.noiseFloorDb > cleanFrame.noiseFloorDb + 15,
      `Expected noisy floor (${noisyFrame.noiseFloorDb.toFixed(1)}) > clean floor (${cleanFrame.noiseFloorDb.toFixed(1)})`
    );
    assert.equal(estimateNoiseFloorDb(cleanFrame.spectrum), cleanFrame.noiseFloorDb);
  });
});

describe('Guided Experiment Compatibility with Real-Time Runtime', () => {
  it('preserves experiment progress and circuit when resetting simulation runtime', () => {
    const exp = getExperimentById('exp-01-signal-generation');
    assert.ok(exp);

    let labState = buildExperimentCircuit(exp);
    const simResult = runCircuitSimulation(labState.components, labState.connections);
    assert.equal(simResult.status, 'ok');

    // Commit live result via reducer
    labState = virtualLabReducer(labState, {
      type: 'COMMIT_SIMULATION_RESULT',
      result: simResult,
    });
    assert.equal(labState.simulationResult?.status, 'ok');

    // Validate guided experiment measurements against real-time committed result
    const rows = evaluateExperimentMeasurements(exp, labState.simulationResult!, labState.components);
    assert.ok(rows.length > 0);
    assert.ok(rows.some((r) => r.status === 'match'));

    // Track user experiment progress
    let store = createEmptyProgressStore();
    let rec = getExperimentProgressRecord(store, exp.id);
    rec = startExperimentRecord(rec, exp.id);
    rec = toggleProcedureStep(rec, 0);
    rec = updateExperimentConclusion(rec, 'Measured carrier matched expected peak and frequency.');
    store = { ...store, records: { [exp.id]: rec } };

    // Resetting simulation clock/runtime clears only transient sim outputs, never circuit or progress
    const compCountBefore = labState.components.length;
    const connCountBefore = labState.connections.length;
    labState = virtualLabReducer(labState, { type: 'RESET_SIMULATION_RUNTIME' });

    assert.equal(labState.simulationResult, null);
    assert.equal(labState.components.length, compCountBefore);
    assert.equal(labState.connections.length, connCountBefore);
    assert.deepEqual(store.records[exp.id].completedProcedureIndices, [0]);
    assert.equal(
      store.records[exp.id].conclusionText,
      'Measured carrier matched expected peak and frequency.'
    );
  });
});
