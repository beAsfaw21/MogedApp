import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDefaultAudioTransmissionConfig,
  runAnalogAudioTransmission,
  runDigitalAudioTransmission,
} from './mediaAudioDsp';
import {
  createDefaultVideoTransmissionConfig,
  runDigitalVideoTransmission,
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
    Math.abs(seq.finalResult.metrics.outputSinadDb - monoResult.metrics.outputSinadDb) < 1e-6,
    'Sequential analog output SINAD must match one-shot pipeline'
  );
  assert.equal(seq.finalResult.recoveredSamples.length, monoResult.recoveredSamples.length);
  for (let i = 0; i < seq.finalResult.recoveredSamples.length; i += 20) {
    assert.ok(
      Math.abs(seq.finalResult.recoveredSamples[i] - monoResult.recoveredSamples[i]) < 1e-6
    );
  }
});

test('Sequential Digital Audio stages preserve PCM playability in stages 0,1,2,3 and match runDigitalAudioTransmission', () => {
  const input = generateSyntheticSpeechTone(8000, 0.4);
  const cfg = createDefaultAudioTransmissionConfig();
  cfg.mode = 'digital-qpsk';
  cfg.bitsPerSample = 6;
  cfg.channel.snrDb = 10;
  cfg.channel.packetLossPct = 5;

  const monoResult = runDigitalAudioTransmission(input, 8000, cfg);

  const s0 = runAudioPipelineStage(0, null, input, 8000, cfg);
  assert.equal(s0.artifact.isPlayableAudio, true);
  const s1 = runAudioPipelineStage(1, s0.context, input, 8000, cfg);
  assert.equal(s1.artifact.isPlayableAudio, true);
  assert.ok(s1.context.txBits && s1.context.txBits.length > 0);
  const s2 = runAudioPipelineStage(2, s1.context, input, 8000, cfg);
  assert.equal(s2.artifact.isPlayableAudio, true);
  const s3 = runAudioPipelineStage(3, s2.context, input, 8000, cfg);
  assert.equal(s3.artifact.isPlayableAudio, true);
  assert.ok(s3.finalResult);

  assert.equal(s3.finalResult.metrics.bitErrors, monoResult.metrics.bitErrors);
  assert.ok(
    Math.abs(s3.finalResult.metrics.outputSinadDb - monoResult.metrics.outputSinadDb) < 1e-6
  );
});

test('Sequential Digital Video stages isolate DCT compression (Stage 1), raw erasures (Stage 2), and concealment (Stage 3)', () => {
  const frames = generateSyntheticVideoFrames(128, 72, 4);
  const audioAsset = {
    samples: generateSyntheticSpeechTone(8000, 0.5),
    sampleRateHz: 8000,
    channels: 1,
    durationSec: 0.5,
  };
  const cfg = createDefaultVideoTransmissionConfig();
  cfg.resolutionTier = 'compact';
  cfg.qualityFactor = 60;
  cfg.modulation = 'qpsk';
  cfg.channel.snrDb = 14;
  cfg.channel.packetLossPct = 22;

  const monoResult = runDigitalVideoTransmission(frames, audioAsset, cfg);
  const seq = runAllVideoStages(frames, audioAsset, cfg);

  assert.equal(seq.artifacts.length, 4);
  // Stage 1 clean compressed DCT must have zero packet drops and higher PSNR than Stage 2 un-concealed channel
  const stage1Psnr =
    seq.artifacts[1].frameMetrics.reduce((a, b) => a + b.psnrDb, 0) /
    seq.artifacts[1].frameMetrics.length;
  const stage2Psnr =
    seq.artifacts[2].frameMetrics.reduce((a, b) => a + b.psnrDb, 0) /
    seq.artifacts[2].frameMetrics.length;

  assert.ok(stage1Psnr > 25, `Stage 1 pure DCT PSNR expected > 25 dB, got ${stage1Psnr}`);
  assert.ok(
    stage2Psnr < stage1Psnr,
    `Stage 2 channel packet erasures (${stage2Psnr.toFixed(2)}) must drop PSNR below clean Stage 1 (${stage1Psnr.toFixed(2)})`
  );
  assert.ok(seq.finalResult.metrics.lostPackets > 0);
  assert.ok(
    Math.abs(seq.finalResult.metrics.meanPsnrDb - monoResult.metrics.meanPsnrDb) < 1e-6,
    'Final concealed video PSNR must match one-shot video pipeline'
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

test('Downstream invalidation detects exact earliest affected stage for Audio and Video parameters', () => {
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

  const vQual = { ...vBase, qualityFactor: 35 };
  assert.equal(getEarliestInvalidatedVideoStage(vBase, vQual), 1);

  const vMod = { ...vBase, modulation: '16qam' as const };
  assert.equal(getEarliestInvalidatedVideoStage(vBase, vMod), 2);

  assert.equal(getEarliestInvalidatedAudioStage(aBase, aBase), null);
  assert.equal(getEarliestInvalidatedVideoStage(vBase, vBase), null);
});
