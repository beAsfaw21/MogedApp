import test from 'node:test';
import assert from 'node:assert/strict';
import { runFourierSeriesLab } from './fourierSeries.ts';
import { runFourierTransformPulseLab } from './fourierTransformPulse.ts';
import { createDefaultSimulationConfig, runSimulation } from './engine.ts';
import {
  advanceCursorFloat,
  computeFourierPartialSumStep,
  computePulseProbeIntegrand,
  describeSignalChainSnapshot,
  stepCursorDiscrete,
} from './dynamicVisualization.ts';

test('computeFourierPartialSumStep reproduces full reconstruction at k=N and monotonically reduces RMSE', () => {
  const fsResult = runFourierSeriesLab({
    waveform: 'square',
    amplitude: 2.0,
    fundamentalFreqHz: 50,
    dutyCycle: 0.5,
    harmonicsCount: 9,
  });

  const step1 = computeFourierPartialSumStep(fsResult, 1);
  const step3 = computeFourierPartialSumStep(fsResult, 3);
  const step9 = computeFourierPartialSumStep(fsResult, 9);

  assert.equal(step1.activeHarmonicN, 1);
  assert.equal(step3.activeHarmonicN, 3);
  assert.equal(step9.activeHarmonicN, 9);

  assert.ok(step3.rmsErrorV < step1.rmsErrorV, 'adding odd harmonics must lower RMSE');
  assert.ok(step9.rmsErrorV < step3.rmsErrorV, 'N=9 must beat N=3 RMSE');
  assert.ok(step3.capturedPowerPct > step1.capturedPowerPct, 'Parseval power % must grow monotonically');

  // Exact agreement with precomputed N-term reconstruction
  for (let i = 0; i < fsResult.samples.length; i++) {
    assert.ok(
      Math.abs(step9.partialSum[i] - fsResult.samples[i].reconstructed) < 1e-9,
      `sample ${i} partial sum must match full reconstruction`
    );
  }
});

test('computePulseProbeIntegrand reaches spectral null at f_null = 1/tau with zero magnitude', () => {
  const pulseCfg = {
    pulseType: 'rect' as const,
    amplitude: 2.0,
    widthMs: 4.0,
    shiftMs: 0.0,
    maxFreqHz: 1000,
    resolutionPoints: 321,
  };
  const pulseResult = runFourierTransformPulseLab(pulseCfg);

  const dcProbe = computePulseProbeIntegrand(pulseCfg, pulseResult.timeSamples, 0);
  assert.ok(Math.abs(dcProbe.magnitude - pulseResult.dcValue) < 1e-6);

  // First null at 1 / 0.004s = 250 Hz
  const nullProbe = computePulseProbeIntegrand(pulseCfg, pulseResult.timeSamples, 250);
  assert.equal(nullProbe.isNearNull, true);
  assert.ok(nullProbe.magnitude < 1e-6);
});

test('describeSignalChainSnapshot accurately reflects over-modulation, attenuation, and LO error', () => {
  const cfg = createDefaultSimulationConfig();
  cfg.txRx.modulation = 'am';
  cfg.txRx.amModulationIndex = 1.4;
  cfg.channel.attenuationDb = 6;
  const res = runSimulation(cfg);

  const stages = describeSignalChainSnapshot(cfg, res.measurements, res.samples[10]);
  assert.equal(stages.length, 4);
  assert.match(stages[1].explanation, /phase reversal/i);
  assert.match(stages[2].explanation, /-6 dB loss/);
});

test('cursor helpers wrap and clamp deterministically', () => {
  assert.equal(advanceCursorFloat(9.5, 10, 0.5, 2, true), 0.5);
  assert.equal(advanceCursorFloat(9.5, 10, 0.5, 2, false), 9);
  assert.equal(stepCursorDiscrete(0, 10, -1, true), 9);
  assert.equal(stepCursorDiscrete(0, 10, -1, false), 0);
});
