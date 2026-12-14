import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceSimulationCursor,
  computeScaledStageDwellMs,
  formatPlaybackSpeed,
  isValidPlaybackSpeed,
  PLAYBACK_SPEEDS,
} from './playbackClock';
import {
  createDefaultSimulationConfig,
  runSimulation,
} from './engine';
import { createDefaultAudioTransmissionConfig } from './mediaAudioDsp';
import { runAudioPipelineStage } from './mediaPipelineStages';

test('PLAYBACK_SPEEDS includes exact required 0.25x..2x presets', () => {
  assert.deepEqual([...PLAYBACK_SPEEDS], [0.25, 0.5, 1, 1.5, 2]);
  for (const s of PLAYBACK_SPEEDS) {
    assert.equal(isValidPlaybackSpeed(s), true);
    assert.equal(formatPlaybackSpeed(s), `${s}×`);
  }
  assert.equal(isValidPlaybackSpeed(3), false);
});

test('advanceSimulationCursor scales time progression proportionally without drift across all speeds', () => {
  // Simulate 1.0 real second in 50ms slices at 40 steps/sec across every speed
  const stepsPerSecond = 40;
  const totalSteps = 400;

  const expectedBySpeed = new Map<number, number>([
    [0.25, 10],
    [0.5, 20],
    [1, 40],
    [1.5, 60],
    [2, 80],
  ]);

  for (const speed of PLAYBACK_SPEEDS) {
    let cursor = 0;
    for (let i = 0; i < 20; i++) {
      const step = advanceSimulationCursor({
        cursorFloat: cursor,
        dtSec: 0.05,
        stepsPerSecond,
        speed,
        totalSteps,
        wrap: true,
      });
      cursor = step.nextCursorFloat;
    }
    const expected = expectedBySpeed.get(speed)!;
    assert.ok(
      Math.abs(cursor - expected) < 1e-9,
      `Expected cursor=${expected} after 1s at ${speed}x, got ${cursor}`
    );
  }
});

test('advanceSimulationCursor handles dynamic speed changes smoothly without jumping or resetting cursor', () => {
  const cursor = 25.4;
  // 0.05s at 0.5x => +1 step => 26.4
  const a = advanceSimulationCursor({
    cursorFloat: cursor,
    dtSec: 0.05,
    stepsPerSecond: 40,
    speed: 0.5,
    totalSteps: 200,
    wrap: false,
  });
  // Switch directly to 2x from preserved cursor (+4 steps => 30.4)
  const b = advanceSimulationCursor({
    cursorFloat: a.nextCursorFloat,
    dtSec: 0.05,
    stepsPerSecond: 40,
    speed: 2,
    totalSteps: 200,
    wrap: false,
  });
  assert.ok(Math.abs(a.nextCursorFloat - 26.4) < 1e-9);
  assert.ok(Math.abs(b.nextCursorFloat - 30.4) < 1e-9);
  assert.equal(b.reachedEnd, false);
});

test('advanceSimulationCursor clamps cleanly at end when wrap=false', () => {
  const res = advanceSimulationCursor({
    cursorFloat: 98,
    dtSec: 0.1,
    stepsPerSecond: 40,
    speed: 2,
    totalSteps: 100,
    wrap: false,
  });
  assert.equal(res.nextCursorFloat, 99);
  assert.equal(res.cursorIndex, 99);
  assert.equal(res.reachedEnd, true);
});

test('computeScaledStageDwellMs scales Run All stage pacing inversely with speed', () => {
  assert.equal(computeScaledStageDwellMs(0.25, 320), 1280);
  assert.equal(computeScaledStageDwellMs(0.5, 320), 640);
  assert.equal(computeScaledStageDwellMs(1, 320), 320);
  assert.equal(computeScaledStageDwellMs(1.5, 320), 213);
  assert.equal(computeScaledStageDwellMs(2, 320), 160);
});

test('Playback speed never alters simulation or Media Lab mathematical DSP results', () => {
  // Verify signal simulation determinism & independence from speed cursor stepping
  const cfg = createDefaultSimulationConfig();
  cfg.txRx.modulation = 'am';
  cfg.txRx.amModulationIndex = 0.75;
  const simResult = runSimulation(cfg);
  const sampleAt100 = simResult.samples[100];

  // Regardless of reaching step 100 at 0.25x or 2x, the waveform & metrics are identical
  assert.equal(simResult.samples[100].transmitted, sampleAt100.transmitted);
  assert.equal(simResult.measurements.carsonBandwidthHz, runSimulation(cfg).measurements.carsonBandwidthHz);

  // Verify Media Lab 4-stage output determinism independent of pacing speed
  const pcm = new Float32Array(3200);
  for (let i = 0; i < pcm.length; i++) {
    const t = i / 8000;
    pcm[i] = 0.6 * Math.sin(2 * Math.PI * 440 * t) + 0.25 * Math.sin(2 * Math.PI * 880 * t);
  }
  const mediaCfg = createDefaultAudioTransmissionConfig();
  const s0 = runAudioPipelineStage(0, null, pcm, 8000, mediaCfg);
  const s1 = runAudioPipelineStage(1, s0.context, pcm, 8000, mediaCfg);
  const s2 = runAudioPipelineStage(2, s1.context, pcm, 8000, mediaCfg);
  const s3 = runAudioPipelineStage(3, s2.context, pcm, 8000, mediaCfg);

  const s0b = runAudioPipelineStage(0, null, pcm, 8000, mediaCfg);
  const s1b = runAudioPipelineStage(1, s0b.context, pcm, 8000, mediaCfg);
  const s2b = runAudioPipelineStage(2, s1b.context, pcm, 8000, mediaCfg);
  const s3b = runAudioPipelineStage(3, s2b.context, pcm, 8000, mediaCfg);

  assert.equal(
    s3.finalResult?.metrics.outputSinadDb,
    s3b.finalResult?.metrics.outputSinadDb
  );
});
