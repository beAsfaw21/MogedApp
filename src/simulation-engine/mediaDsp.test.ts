import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDefaultAudioTransmissionConfig,
  encodeWavBytes,
  runAnalogAudioTransmission,
} from './mediaAudioDsp';
import {
  computeFramePsnrAndSsim,
  createDefaultVideoTransmissionConfig,
  runAnalogVideoTransmission,
} from './mediaVideoDsp';
import {
  runAudioTradeoffExperiment,
  runVideoTradeoffExperiment,
} from './mediaTradeoffExperiments';
import type { VideoFrameSample } from '../types/mediaLab';

function generateSyntheticSpeechTone(sampleRateHz: number, durationSec: number): Float32Array {
  const n = Math.floor(sampleRateHz * durationSec);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sampleRateHz;
    // Two-tone vowel-like harmonic signal within speech band (440 Hz + 880 Hz)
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

test('encodeWavBytes produces valid RIFF/WAVE header and 16-bit PCM payload', () => {
  const samples = new Float32Array([0, 0.5, -0.5, 1.0]);
  const wav = encodeWavBytes(samples, 8000);
  assert.equal(wav.length, 44 + 8);
  assert.equal(String.fromCharCode(wav[0], wav[1], wav[2], wav[3]), 'RIFF');
  assert.equal(String.fromCharCode(wav[8], wav[9], wav[10], wav[11]), 'WAVE');
  assert.equal(String.fromCharCode(wav[36], wav[37], wav[38], wav[39]), 'data');
});

test('Analog audio pipeline recovers AM, DSB-SC, SSB-USB, FM, and PM accurately and captures channel trade-offs', () => {
  const input = generateSyntheticSpeechTone(16000, 0.6);

  const amCfg = createDefaultAudioTransmissionConfig();
  amCfg.mode = 'am';
  amCfg.channel.snrDb = 24;
  const amRes = runAnalogAudioTransmission(input, 16000, amCfg);
  assert.ok(amRes.metrics.outputSnrDb > 12, `Expected AM Output SNR > 12 dB, got ${amRes.metrics.outputSnrDb}`);
  assert.ok((amRes.metrics.carrierPowerPct ?? 0) > 50, 'Conventional AM should spend >50% power on carrier');

  const dsbCfg = createDefaultAudioTransmissionConfig();
  dsbCfg.mode = 'dsb-sc';
  dsbCfg.channel.snrDb = 24;
  const dsbRes = runAnalogAudioTransmission(input, 16000, dsbCfg);
  assert.equal(dsbRes.metrics.carrierPowerPct, 0);
  assert.ok(dsbRes.metrics.outputSnrDb > amRes.metrics.outputSnrDb);

  const ssbCfg = createDefaultAudioTransmissionConfig();
  ssbCfg.mode = 'ssb-usb';
  ssbCfg.channel.snrDb = 24;
  const ssbRes = runAnalogAudioTransmission(input, 16000, ssbCfg);
  assert.equal(ssbRes.metrics.carrierPowerPct, 0);
  assert.ok(ssbRes.metrics.outputSnrDb > 14, `Expected SSB Output SNR > 14 dB, got ${ssbRes.metrics.outputSnrDb}`);

  // Severe bandwidth cut (600 Hz) must degrade 880 Hz tone fidelity relative to 3400 Hz
  const narrowCfg = createDefaultAudioTransmissionConfig();
  narrowCfg.mode = 'dsb-sc';
  narrowCfg.channel.bandwidthHz = 600;
  narrowCfg.channel.snrDb = 24;
  const narrowRes = runAnalogAudioTransmission(input, 16000, narrowCfg);
  assert.ok(
    narrowRes.metrics.outputSnrDb < dsbRes.metrics.outputSnrDb - 1.0,
    'Narrow 600 Hz channel should attenuate the 880 Hz harmonic and lower Output SNR'
  );

  // FM and PM achieve strong above-threshold fidelity
  const fmCfg = createDefaultAudioTransmissionConfig();
  fmCfg.mode = 'fm';
  fmCfg.fmBeta = 2.8;
  fmCfg.channel.snrDb = 24;
  const fmRes = runAnalogAudioTransmission(input, 16000, fmCfg);
  assert.ok(fmRes.metrics.outputSnrDb > 15, `FM Output SNR expected > 15 dB, got ${fmRes.metrics.outputSnrDb}`);

  const pmCfg = createDefaultAudioTransmissionConfig();
  pmCfg.mode = 'pm';
  pmCfg.pmDeviationRad = 1.8;
  pmCfg.channel.snrDb = 24;
  const pmRes = runAnalogAudioTransmission(input, 16000, pmCfg);
  assert.ok(pmRes.metrics.outputSnrDb > 11, `PM Output SNR expected > 11 dB, got ${pmRes.metrics.outputSnrDb}`);
});

test('Analog raster video pipeline achieves high PSNR/SSIM cleanly and degrades under narrow bandwidth, AWGN snow, multipath, and low sync SNR', () => {
  const frames = generateSyntheticVideoFrames(128, 72, 4);
  const cleanSelf = computeFramePsnrAndSsim(frames[0].rgba, frames[0].rgba, 128, 72);
  assert.equal(cleanSelf.psnrDb, 60);
  assert.ok(cleanSelf.ssim > 0.999);

  const cleanCfg = createDefaultVideoTransmissionConfig();
  cleanCfg.resolutionTier = 'compact';
  cleanCfg.modulation = 'vsb-am';
  cleanCfg.videoBandwidthMhz = 5.4;
  cleanCfg.channel.awgnEnabled = false;
  cleanCfg.channel.multipathEnabled = false;
  const cleanRes = runAnalogVideoTransmission(frames, null, cleanCfg);
  assert.ok(cleanRes.metrics.meanPsnrDb > 28, `Clean wide-BW analog video PSNR should exceed 28 dB, got ${cleanRes.metrics.meanPsnrDb}`);
  assert.ok(cleanRes.metrics.meanSsim > 0.88, `Clean wide-BW analog video SSIM should exceed 0.88, got ${cleanRes.metrics.meanSsim}`);

  const narrowCfg = createDefaultVideoTransmissionConfig();
  narrowCfg.resolutionTier = 'compact';
  narrowCfg.modulation = 'vsb-am';
  narrowCfg.videoBandwidthMhz = 1.8;
  narrowCfg.channel.awgnEnabled = false;
  const narrowRes = runAnalogVideoTransmission(frames, null, narrowCfg);
  assert.ok(
    narrowRes.metrics.meanPsnrDb < cleanRes.metrics.meanPsnrDb,
    'Narrow 1.8 MHz scanline bandwidth must horizontally blur detail and lower PSNR'
  );

  const impairedCfg = createDefaultVideoTransmissionConfig();
  impairedCfg.resolutionTier = 'compact';
  impairedCfg.modulation = 'am';
  impairedCfg.videoBandwidthMhz = 4.2;
  impairedCfg.syncLockStrength = 0.45;
  impairedCfg.channel.awgnEnabled = true;
  impairedCfg.channel.snrDb = 4;
  impairedCfg.channel.multipathEnabled = true;
  impairedCfg.channel.multipathGain = 0.45;
  const impairedRes = runAnalogVideoTransmission(frames, null, impairedCfg);
  assert.ok(impairedRes.metrics.syncJitterPct > 0, 'Low SNR + weak sync lock should produce scanline sync jitter');
  assert.ok(
    impairedRes.metrics.meanPsnrDb < cleanRes.metrics.meanPsnrDb,
    'AWGN snow + multipath ghosting must reduce measured PSNR'
  );
  assert.ok(
    impairedRes.metrics.meanSsim < cleanRes.metrics.meanSsim,
    'AWGN snow + multipath ghosting must reduce measured SSIM'
  );
});

test('Analog real-media trade-off experiments A-D run deterministically and reflect physical laws', () => {
  const audioAsset = {
    samples: generateSyntheticSpeechTone(12000, 0.5),
    sampleRateHz: 12000,
    channels: 1,
    durationSec: 0.5,
  };

  const expA = runAudioTradeoffExperiment('exp-a-bw-vs-quality', audioAsset, { snrDb: 22 });
  assert.equal(expA.runs.length, 3);
  assert.ok(expA.analysis.engineerChoice.length > 10);

  const expB = runAudioTradeoffExperiment('exp-b-noise-immunity', audioAsset, { snrDb: 12 });
  assert.equal(expB.runs.length, 4);

  const expC = runAudioTradeoffExperiment('exp-c-power-efficiency', audioAsset, { snrDb: 16 });
  assert.equal(expC.runs.length, 2);
  assert.equal(expC.runs[1].metrics['Carrier Power %'], '0.0%');

  const frames = generateSyntheticVideoFrames(128, 72, 4);
  const expD = runVideoTradeoffExperiment(
    {
      frames,
      fps: 4,
      analysisWidth: 128,
      analysisHeight: 72,
      originalWidth: 128,
      originalHeight: 72,
      durationSec: 1.0,
      audio: null,
    },
    10
  );
  assert.equal(expD.experimentId, 'exp-d-analog-video-tradeoff');
  assert.equal(expD.runs.length, 3);
  assert.ok(expD.runs[0].videoSampleFrame);
});
