import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDefaultAudioTransmissionConfig,
  runAnalogAudioTransmission,
} from './mediaAudioDsp';
import {
  createDefaultVideoTransmissionConfig,
  runAnalogVideoTransmission,
} from './mediaVideoDsp';
import {
  buildVideoStageComparisonMetrics,
  getEarliestInvalidatedAudioStage,
  getEarliestInvalidatedVideoStage,
  runAllAudioStages,
  runAllVideoStages,
  runAudioPipelineStage,
  runVideoPipelineStage,
} from './mediaPipelineStages';
import type { VideoFrameSample } from '../types/mediaLab';

function generateSyntheticSpeechTone(sampleRateHz: number, durationSec: number): Float32Array {
  const n = Math.floor(sampleRateHz * durationSec);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sampleRateHz;
    out[i] = 0.65 * Math.sin(2 * Math.PI * 440 * t) + 0.3 * Math.sin(2 * Math.PI * 880 * t);
  }
  return out;
}

function generateSyntheticVideoFrames(width: number, height: number, count: number): VideoFrameSample[] {
  const frames: VideoFrameSample[] = [];
  for (let f = 0; f < count; f++) {
    const rgba = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4;
        const wave = Math.round(127 + 90 * Math.sin((x + f * 6) * 0.14) * Math.cos(y * 0.1));
        rgba[idx] = Math.min(255, Math.max(0, wave));
        rgba[idx + 1] = Math.min(255, Math.max(0, Math.round((x / width) * 200)));
        rgba[idx + 2] = Math.min(255, Math.max(0, Math.round((y / height) * 200)));
        rgba[idx + 3] = 255;
      }
    }
    frames.push({
      index: f,
      timestampSec: f * 0.25,
      width,
      height,
      rgba,
    });
  }
  return frames;
}

test('Sequential Analog Audio stages 0->1->2->3 match runAnalogAudioTransmission identically and mark RF stages non-playable', () => {
  const input = generateSyntheticSpeechTone(16000, 0.45);
  const cfg = createDefaultAudioTransmissionConfig();
  cfg.mode = 'am';
  cfg.amModulationIndex = 0.75;
  cfg.channel.snrDb = 20;

  const monoResult = runAnalogAudioTransmission(input, 16000, cfg);
  const seq = runAllAudioStages(input, 16000, cfg);

  assert.equal(seq.artifacts.length, 4);
  assert.equal(seq.artifacts[0].isPlayableAudio, true);
  assert.equal(seq.artifacts[1].isPlayableAudio, false);
  assert.equal(seq.artifacts[2].isPlayableAudio, false);
  assert.equal(seq.artifacts[3].isPlayableAudio, true);

  assert.ok(
    Math.abs(seq.finalResult.metrics.outputSnrDb - monoResult.metrics.outputSnrDb) < 1e-6,
    'Sequential analog output SNR must match one-shot pipeline'
  );
  assert.equal(seq.finalResult.recoveredSamples.length, monoResult.recoveredSamples.length);
  for (let i = 0; i < seq.finalResult.recoveredSamples.length; i += 20) {
    assert.ok(
      Math.abs(seq.finalResult.recoveredSamples[i] - monoResult.recoveredSamples[i]) < 1e-6
    );
  }
});

test('Sequential Analog FM Audio stages execute cleanly step-by-step and preserve phase-continuity', () => {
  const input = generateSyntheticSpeechTone(12000, 0.4);
  const cfg = createDefaultAudioTransmissionConfig();
  cfg.mode = 'fm';
  cfg.fmBeta = 2.6;
  cfg.channel.snrDb = 22;

  const monoResult = runAnalogAudioTransmission(input, 12000, cfg);

  const s0 = runAudioPipelineStage(0, null, input, 12000, cfg);
  assert.equal(s0.artifact.isPlayableAudio, true);
  const s1 = runAudioPipelineStage(1, s0.context, input, 12000, cfg);
  assert.equal(s1.artifact.isPlayableAudio, false);
  assert.ok(s1.context.txRf && s1.context.txRf.length > 0);
  const s2 = runAudioPipelineStage(2, s1.context, input, 12000, cfg);
  assert.equal(s2.artifact.isPlayableAudio, false);
  const s3 = runAudioPipelineStage(3, s2.context, input, 12000, cfg);
  assert.equal(s3.artifact.isPlayableAudio, true);
  assert.ok(s3.finalResult);

  assert.ok(
    Math.abs(s3.finalResult.metrics.outputSnrDb - monoResult.metrics.outputSnrDb) < 1e-6
  );
});

test('Sequential Analog Video stages isolate raster bandwidth limit (Stage 1), RF snow/jitter (Stage 2), and de-emphasis (Stage 3)', () => {
  const frames = generateSyntheticVideoFrames(128, 72, 4);
  const audioAsset = {
    samples: generateSyntheticSpeechTone(8000, 0.5),
    sampleRateHz: 8000,
    channels: 1,
    durationSec: 0.5,
  };
  const cfg = createDefaultVideoTransmissionConfig();
  cfg.resolutionTier = 'compact';
  cfg.modulation = 'fm';
  cfg.videoBandwidthMhz = 4.2;
  cfg.preEmphasisEnabled = true;
  cfg.syncLockStrength = 0.55;
  cfg.channel.snrDb = 8;
  cfg.channel.multipathEnabled = true;
  cfg.channel.multipathGain = 0.35;

  const monoResult = runAnalogVideoTransmission(frames, audioAsset, cfg);
  const seq = runAllVideoStages(frames, audioAsset, cfg);

  assert.equal(seq.artifacts.length, 4);
  const stage1Psnr =
    seq.artifacts[1].frameMetrics.reduce((a, b) => a + b.psnrDb, 0) /
    seq.artifacts[1].frameMetrics.length;
  const stage2Psnr =
    seq.artifacts[2].frameMetrics.reduce((a, b) => a + b.psnrDb, 0) /
    seq.artifacts[2].frameMetrics.length;

  assert.ok(stage1Psnr > 25, `Stage 1 pre-channel raster PSNR expected > 25 dB, got ${stage1Psnr}`);
  assert.ok(
    stage2Psnr < stage1Psnr,
    `Stage 2 RF snow/ghosting/jitter (${stage2Psnr.toFixed(2)}) must drop PSNR below clean Stage 1 (${stage1Psnr.toFixed(2)})`
  );
  assert.ok(seq.finalResult.metrics.syncJitterPct > 0);
  assert.ok(
    Math.abs(seq.finalResult.metrics.meanPsnrDb - monoResult.metrics.meanPsnrDb) < 1e-6,
    'Final demodulated video PSNR must match one-shot analog video pipeline'
  );
  assert.ok(
    Math.abs(seq.finalResult.metrics.meanSsim - monoResult.metrics.meanSsim) < 1e-6
  );

  // Stage comparison helper checks Stage 1 vs Stage 3
  const cmp = buildVideoStageComparisonMetrics(seq.artifacts[1], seq.artifacts[3]);
  assert.equal(cmp.pairFrameMetrics.length, 4);
  assert.ok(cmp.deltaPsnrDb <= 0);
});

test('Running downstream stage before prerequisite stage throws explicit engineering error', () => {
  const input = generateSyntheticSpeechTone(8000, 0.25);
  const cfg = createDefaultAudioTransmissionConfig();
  assert.throws(() => runAudioPipelineStage(2, null, input, 8000, cfg), /before upstream stages/i);

  const frames = generateSyntheticVideoFrames(128, 72, 2);
  const vcfg = createDefaultVideoTransmissionConfig();
  vcfg.resolutionTier = 'compact';
  assert.throws(() => runVideoPipelineStage(1, null, frames, null, vcfg), /before upstream stages/i);
});

test('Downstream invalidation detects exact earliest affected stage for Analog Audio and Video parameters', () => {
  const aBase = createDefaultAudioTransmissionConfig();
  const aCh = { ...aBase, channel: { ...aBase.channel, snrDb: 8 } };
  assert.equal(getEarliestInvalidatedAudioStage(aBase, aCh), 2);

  const aMod = { ...aBase, amModulationIndex: 1.1 };
  assert.equal(getEarliestInvalidatedAudioStage(aBase, aMod), 1);

  const aRate = { ...aBase, basebandSampleRateHz: 16000 as const };
  assert.equal(getEarliestInvalidatedAudioStage(aBase, aRate), 0);

  const aAgc = { ...aBase, receiverAgcEnabled: false };
  assert.equal(getEarliestInvalidatedAudioStage(aBase, aAgc), 3);

  const vBase = createDefaultVideoTransmissionConfig();
  const vFps = { ...vBase, fps: 8 };
  assert.equal(getEarliestInvalidatedVideoStage(vBase, vFps), 0);

  const vBw = { ...vBase, videoBandwidthMhz: 2.4 };
  assert.equal(getEarliestInvalidatedVideoStage(vBase, vBw), 1);

  const vMod = { ...vBase, modulation: 'fm' as const };
  assert.equal(getEarliestInvalidatedVideoStage(vBase, vMod), 2);

  assert.equal(getEarliestInvalidatedAudioStage(aBase, aBase), null);
  assert.equal(getEarliestInvalidatedVideoStage(vBase, vBase), null);
});
