import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAccurateAudioSpectrum,
  computeAudioSignalStats,
  createDefaultAudioDspConfig,
  generateTestAudioSignal,
  runAudioDspOperation,
} from './mediaAudioProcessing';
import {
  createDefaultAudioTransmissionConfig,
  runAnalogAudioTransmission,
} from './mediaAudioDsp';
import {
  createDefaultVideoFrameDspConfig,
  runVideoFrameDspOperation,
} from './mediaVideoDsp';
import { besselJ } from './modulation';
import type { VideoFrameSample } from '../types/mediaLab';

function makeMovingSquareFrames(width: number, height: number, count: number): VideoFrameSample[] {
  const frames: VideoFrameSample[] = [];
  for (let f = 0; f < count; f++) {
    const rgba = new Uint8ClampedArray(width * height * 4);
    const sqX0 = 12 + f * 18;
    const sqY0 = 16;
    const sqSize = 20;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const p = (y * width + x) * 4;
        const inSquare = x >= sqX0 && x < sqX0 + sqSize && y >= sqY0 && y < sqY0 + sqSize;
        if (inSquare) {
          rgba[p] = 175;
          rgba[p + 1] = 165;
          rgba[p + 2] = 95;
        } else {
          rgba[p] = 85;
          rgba[p + 1] = 105;
          rgba[p + 2] = 135;
        }
        rgba[p + 3] = 255;
      }
    }
    frames.push({ index: f, timestampSec: f * 0.25, width, height, rgba });
  }
  return frames;
}

test('1. Calibrated test signal generator preserves physical amplitude and RMS without silent normalization', () => {
  const fs = 16000;
  const amp = 0.4;
  const sine = generateTestAudioSignal({
    waveform: 'sine',
    amplitude: amp,
    frequencyHz: 1000,
    secondFrequencyHz: 2000,
    sampleRateHz: fs,
    durationSec: 0.5,
  });
  assert.equal(sine.length, fs * 0.5);
  const stats = computeAudioSignalStats(sine, fs);
  assert.ok(Math.abs(stats.peakAmplitude - amp) < 1e-4);
  assert.ok(Math.abs(stats.rmsAmplitude - amp / Math.SQRT2) < 1e-3);
  assert.ok(Math.abs(stats.dominantFreqHz - 1000) < 2.0);
  assert.ok(Math.abs(stats.durationSec - 0.5) < 1e-6);

  const square = generateTestAudioSignal({
    waveform: 'square',
    amplitude: 0.3,
    frequencyHz: 500,
    secondFrequencyHz: 1000,
    sampleRateHz: fs,
    durationSec: 0.25,
  });
  const sqStats = computeAudioSignalStats(square, fs);
  assert.ok(Math.abs(sqStats.peakAmplitude - 0.3) < 1e-4);
  assert.ok(Math.abs(sqStats.rmsAmplitude - 0.3) < 1e-3);

  const tri = generateTestAudioSignal({
    waveform: 'triangle',
    amplitude: 0.6,
    frequencyHz: 500,
    secondFrequencyHz: 1000,
    sampleRateHz: fs,
    durationSec: 0.25,
  });
  const triStats = computeAudioSignalStats(tri, fs);
  assert.ok(Math.abs(triStats.rmsAmplitude - 0.6 / Math.sqrt(3)) < 5e-3);

  const twoTone = generateTestAudioSignal({
    waveform: 'two-tone',
    amplitude: 0.8,
    frequencyHz: 400,
    secondFrequencyHz: 1400,
    sampleRateHz: fs,
    durationSec: 0.5,
  });
  const twoSpec = computeAccurateAudioSpectrum(twoTone, fs, 1024, 'hann');
  const bin400 = twoSpec.oneSided.reduce((best, b) =>
    Math.abs(b.freqHz - 400) < Math.abs(best.freqHz - 400) ? b : best
  );
  const bin1400 = twoSpec.oneSided.reduce((best, b) =>
    Math.abs(b.freqHz - 1400) < Math.abs(best.freqHz - 1400) ? b : best
  );
  assert.ok(bin400.db > -12 && bin1400.db > -12, 'Both tones should appear prominently');
});

test('2. Linear gain y[n] = G*x[n] scales amplitude faithfully, preserves frequency, and detects clipping above +-1.0 V', () => {
  const fs = 16000;
  const x = generateTestAudioSignal({
    waveform: 'sine',
    amplitude: 0.4,
    frequencyHz: 1000,
    secondFrequencyHz: 2000,
    sampleRateHz: fs,
    durationSec: 0.4,
  });

  const cfgHalf = createDefaultAudioDspConfig();
  cfgHalf.operation = 'gain';
  cfgHalf.gainFactor = 0.5;
  const resHalf = runAudioDspOperation(x, fs, cfgHalf);
  assert.ok(Math.abs(resHalf.processedStats.peakAmplitude - 0.2) < 1e-3);
  assert.ok(Math.abs(resHalf.processedStats.dominantFreqHz - 1000) < 2.0);
  assert.equal(resHalf.processedStats.clippedSampleCount, 0);

  const cfgClip = createDefaultAudioDspConfig();
  cfgClip.operation = 'gain';
  cfgClip.gainFactor = 3.5; // 0.4 * 3.5 = 1.4 > 1.0 -> clips
  const resClip = runAudioDspOperation(x, fs, cfgClip);
  assert.ok(Math.abs(resClip.processedStats.peakAmplitude - 1.0) < 1e-4);
  assert.ok(resClip.processedStats.clippingPct > 10);
  assert.ok(resClip.warnings.some((w) => w.toLowerCase().includes('clipping')));
});

test('3. Zero-phase 4th-order Butterworth LPF/HPF/BPF and Notch BSF match analytical |H(f)| at cutoff and stopband', () => {
  const fs = 16000;
  const twoTone = generateTestAudioSignal({
    waveform: 'two-tone',
    amplitude: 0.8,
    frequencyHz: 500,
    secondFrequencyHz: 4000,
    sampleRateHz: fs,
    durationSec: 0.5,
  });

  // LPF at fc = 1500 Hz preserves 500 Hz and strongly attenuates 4000 Hz
  const lpfCfg = createDefaultAudioDspConfig();
  lpfCfg.operation = 'lowpass';
  lpfCfg.cutoffHz = 1500;
  const lpfRes = runAudioDspOperation(twoTone, fs, lpfCfg);
  assert.ok(lpfRes.filterResponseDb && lpfRes.filterResponseDb.length > 10);
  const atCutoff = lpfRes.filterResponseDb.reduce((best, p) =>
    Math.abs(p.freqHz - 1500) < Math.abs(best.freqHz - 1500) ? p : best
  );
  assert.ok(Math.abs(atCutoff.db - -3.01) < 0.8, `Expected ~-3 dB near fc=1500 Hz, got ${atCutoff.db}`);
  const bin500 = lpfRes.processedSpectrum.reduce((b, p) => (Math.abs(p.freqHz - 500) < Math.abs(b.freqHz - 500) ? p : b));
  const bin4000 = lpfRes.processedSpectrum.reduce((b, p) => (Math.abs(p.freqHz - 4000) < Math.abs(b.freqHz - 4000) ? p : b));
  assert.ok(bin500.db - bin4000.db > 30, 'LPF should pass 500 Hz and attenuate 4000 Hz by >30 dB');

  // HPF at fc = 1500 Hz preserves 4000 Hz and attenuates 500 Hz
  const hpfCfg = createDefaultAudioDspConfig();
  hpfCfg.operation = 'highpass';
  hpfCfg.cutoffHz = 1500;
  const hpfRes = runAudioDspOperation(twoTone, fs, hpfCfg);
  const hBin500 = hpfRes.processedSpectrum.reduce((b, p) => (Math.abs(p.freqHz - 500) < Math.abs(b.freqHz - 500) ? p : b));
  const hBin4000 = hpfRes.processedSpectrum.reduce((b, p) => (Math.abs(p.freqHz - 4000) < Math.abs(b.freqHz - 4000) ? p : b));
  assert.ok(hBin4000.db - hBin500.db > 30, 'HPF should pass 4000 Hz and attenuate 500 Hz by >30 dB');

  // BPF [1000, 2200] Hz on (500 Hz + 1600 Hz)
  const midTone = generateTestAudioSignal({
    waveform: 'two-tone',
    amplitude: 0.8,
    frequencyHz: 400,
    secondFrequencyHz: 1600,
    sampleRateHz: fs,
    durationSec: 0.5,
  });
  const bpfCfg = createDefaultAudioDspConfig();
  bpfCfg.operation = 'bandpass';
  bpfCfg.lowCutoffHz = 1000;
  bpfCfg.highCutoffHz = 2400;
  const bpfRes = runAudioDspOperation(midTone, fs, bpfCfg);
  const b400 = bpfRes.processedSpectrum.reduce((b, p) => (Math.abs(p.freqHz - 400) < Math.abs(b.freqHz - 400) ? p : b));
  const b1600 = bpfRes.processedSpectrum.reduce((b, p) => (Math.abs(p.freqHz - 1600) < Math.abs(b.freqHz - 1600) ? p : b));
  assert.ok(b1600.db - b400.db > 23, `BPF should pass 1600 Hz and reject 400 Hz by >23 dB, got ${(b1600.db - b400.db).toFixed(2)} dB`);

  // Notch BSF [1300, 1900] Hz rejects 1600 Hz and preserves 400 Hz
  const bsfCfg = createDefaultAudioDspConfig();
  bsfCfg.operation = 'bandstop';
  bsfCfg.lowCutoffHz = 1300;
  bsfCfg.highCutoffHz = 1900;
  const bsfRes = runAudioDspOperation(midTone, fs, bsfCfg);
  const s400 = bsfRes.processedSpectrum.reduce((b, p) => (Math.abs(p.freqHz - 400) < Math.abs(b.freqHz - 400) ? p : b));
  const s1600 = bsfRes.processedSpectrum.reduce((b, p) => (Math.abs(p.freqHz - 1600) < Math.abs(b.freqHz - 1600) ? p : b));
  assert.ok(s400.db - s1600.db > 25, 'Notch BSF should reject 1600 Hz and preserve 400 Hz');
});

test('4. AWGN matches independently measured SNR across target SNR settings', () => {
  const fs = 16000;
  const x = generateTestAudioSignal({
    waveform: 'sine',
    amplitude: 0.25,
    frequencyHz: 800,
    secondFrequencyHz: 1600,
    sampleRateHz: fs,
    durationSec: 0.6,
  });

  for (const target of [10, 20]) {
    const cfg = createDefaultAudioDspConfig();
    cfg.operation = 'awgn';
    cfg.targetSnrDb = target;
    const res = runAudioDspOperation(x, fs, cfg);
    assert.ok(res.measuredSnrDb !== undefined);
    assert.ok(
      Math.abs(res.measuredSnrDb - target) < 0.8,
      `Expected measured AWGN SNR near ${target} dB, got ${res.measuredSnrDb}`
    );
  }
});

test('5. Nonlinear distortion (hard-clip and soft-tanh) introduces odd harmonics and elevates THD', () => {
  const fs = 16000;
  const x = generateTestAudioSignal({
    waveform: 'sine',
    amplitude: 0.5,
    frequencyHz: 500,
    secondFrequencyHz: 1000,
    sampleRateHz: fs,
    durationSec: 0.5,
  });

  const cleanStats = computeAudioSignalStats(x, fs);
  assert.ok((cleanStats.thdPct ?? 0) < 0.5, 'Pure sine THD should be < 0.5%');

  const hardCfg = createDefaultAudioDspConfig();
  hardCfg.operation = 'distortion';
  hardCfg.distortionType = 'hard-clip';
  hardCfg.distortionDrive = 3.0;
  hardCfg.distortionThreshold = 0.4;
  const hardRes = runAudioDspOperation(x, fs, hardCfg);
  assert.ok((hardRes.processedStats.thdPct ?? 0) > 10, `Expected elevated THD on hard clipping, got ${hardRes.processedStats.thdPct}`);

  const tanhCfg = createDefaultAudioDspConfig();
  tanhCfg.operation = 'distortion';
  tanhCfg.distortionType = 'soft-tanh';
  tanhCfg.distortionDrive = 3.5;
  tanhCfg.distortionThreshold = 0.4;
  const tanhRes = runAudioDspOperation(x, fs, tanhCfg);
  assert.ok((tanhRes.processedStats.thdPct ?? 0) > 5, `Expected elevated THD on soft tanh saturation, got ${tanhRes.processedStats.thdPct}`);
});

test('6. AM carrier/sideband power split and over-modulation envelope vs coherent detection', () => {
  const fs = 16000;
  const x = generateTestAudioSignal({
    waveform: 'sine',
    amplitude: 0.6,
    frequencyHz: 600,
    secondFrequencyHz: 1200,
    sampleRateHz: fs,
    durationSec: 0.5,
  });

  // mu = 0.5 -> carrierPct = 1 / (1 + 0.25/2) = 88.9%
  const cfg05 = createDefaultAudioTransmissionConfig();
  cfg05.mode = 'am';
  cfg05.amModulationIndex = 0.5;
  cfg05.channel.awgnEnabled = false;
  const res05 = runAnalogAudioTransmission(x, fs, cfg05);
  assert.ok(Math.abs((res05.metrics.carrierPowerPct ?? 0) - 88.9) < 2.5);

  // mu = 1.0 -> carrierPct = 1 / (1 + 1/2) = 66.7%
  const cfg10 = createDefaultAudioTransmissionConfig();
  cfg10.mode = 'am';
  cfg10.amModulationIndex = 1.0;
  cfg10.channel.awgnEnabled = false;
  const res10 = runAnalogAudioTransmission(x, fs, cfg10);
  assert.ok(Math.abs((res10.metrics.carrierPowerPct ?? 0) - 66.7) < 2.5);

  // mu = 1.25 over-modulated: envelope detector distorts; coherent detector recovers cleanly
  const envOver = createDefaultAudioTransmissionConfig();
  envOver.mode = 'am';
  envOver.amModulationIndex = 1.25;
  envOver.amDetectorType = 'envelope';
  envOver.channel.awgnEnabled = false;
  const resEnvOver = runAnalogAudioTransmission(x, fs, envOver);

  const cohOver = createDefaultAudioTransmissionConfig();
  cohOver.mode = 'am';
  cohOver.amModulationIndex = 1.25;
  cohOver.amDetectorType = 'coherent';
  cohOver.channel.awgnEnabled = false;
  const resCohOver = runAnalogAudioTransmission(x, fs, cohOver);

  assert.ok(resEnvOver.warnings.length > 0, 'Over-modulated envelope AM must warn');
  assert.ok(
    resCohOver.metrics.reconstructionRmse < resEnvOver.metrics.reconstructionRmse * 0.5,
    `Coherent detector RMSE (${resCohOver.metrics.reconstructionRmse}) should beat distorted envelope detector RMSE (${resEnvOver.metrics.reconstructionRmse})`
  );
});

test('7. DSB-SC obeys cos(deltaPhi) coherent amplitude scaling and 90-degree quadrature null', () => {
  const fs = 16000;
  const x = generateTestAudioSignal({
    waveform: 'sine',
    amplitude: 0.7,
    frequencyHz: 500,
    secondFrequencyHz: 1000,
    sampleRateHz: fs,
    durationSec: 0.4,
  });

  const cfg0 = createDefaultAudioTransmissionConfig();
  cfg0.mode = 'dsb-sc';
  cfg0.channel.awgnEnabled = false;
  cfg0.channel.phaseOffsetDeg = 0;
  const res0 = runAnalogAudioTransmission(x, fs, cfg0);

  const cfg45 = createDefaultAudioTransmissionConfig();
  cfg45.mode = 'dsb-sc';
  cfg45.channel.awgnEnabled = false;
  cfg45.channel.phaseOffsetDeg = 45;
  const res45 = runAnalogAudioTransmission(x, fs, cfg45);
  const ratio = res45.metrics.recoveredRmsAmplitude / Math.max(1e-6, res0.metrics.recoveredRmsAmplitude);
  assert.ok(Math.abs(ratio - Math.SQRT1_2) < 0.04, `Expected cos(45°)=0.707 amplitude ratio, got ${ratio}`);

  const cfg90 = createDefaultAudioTransmissionConfig();
  cfg90.mode = 'dsb-sc';
  cfg90.channel.awgnEnabled = false;
  cfg90.channel.phaseOffsetDeg = 90;
  const res90 = runAnalogAudioTransmission(x, fs, cfg90);
  assert.ok(
    res90.metrics.recoveredRmsAmplitude < res0.metrics.recoveredRmsAmplitude * 0.05,
    '90-degree phase error must produce quadrature null in DSB-SC'
  );
});

test('8. SSB-USB, SSB-LSB achieve >35 dB unwanted sideband suppression and VSB-AM recovers faithfully', () => {
  const fs = 16000;
  const x = generateTestAudioSignal({
    waveform: 'sine',
    amplitude: 0.65,
    frequencyHz: 900,
    secondFrequencyHz: 1800,
    sampleRateHz: fs,
    durationSec: 0.5,
  });

  for (const mode of ['ssb-usb', 'ssb-lsb'] as const) {
    const cfg = createDefaultAudioTransmissionConfig();
    cfg.mode = mode;
    cfg.channel.awgnEnabled = false;
    const res = runAnalogAudioTransmission(x, fs, cfg);
    assert.ok(
      (res.metrics.unwantedSidebandSuppressionDb ?? 0) > 35,
      `${mode.toUpperCase()} unwanted sideband suppression expected > 35 dB, got ${res.metrics.unwantedSidebandSuppressionDb}`
    );
    assert.ok(res.metrics.outputSnrDb > 22, `${mode.toUpperCase()} clean SNR expected > 22 dB, got ${res.metrics.outputSnrDb}`);
  }

  const vsbCfg = createDefaultAudioTransmissionConfig();
  vsbCfg.mode = 'vsb-am';
  vsbCfg.channel.awgnEnabled = false;
  const vsbRes = runAnalogAudioTransmission(x, fs, vsbCfg);
  assert.ok(vsbRes.metrics.outputSnrDb > 20, `VSB-AM clean SNR expected > 20 dB, got ${vsbRes.metrics.outputSnrDb}`);
});

test('9. FM satisfies Carson rule BW, Bessel Jn(beta) sideband amplitudes, and PM recovers phase faithfully', () => {
  const fs = 16000;
  const fTone = 1000;
  const x = generateTestAudioSignal({
    waveform: 'sine',
    amplitude: 0.7,
    frequencyHz: fTone,
    secondFrequencyHz: 2000,
    sampleRateHz: fs,
    durationSec: 0.5,
  });

  const fmCfg = createDefaultAudioTransmissionConfig();
  fmCfg.mode = 'fm';
  fmCfg.fmDeviationHz = 2400; // beta = 2400 / 1000 = 2.4 -> J0(2.4) ~ 0
  fmCfg.channel.bandwidthLimitEnabled = true;
  fmCfg.channel.bandwidthHz = 3400;
  fmCfg.channel.awgnEnabled = false;
  const fmRes = runAnalogAudioTransmission(x, fs, fmCfg);

  const expectedCarson = 2 * (2400 + 3400);
  assert.ok(Math.abs(fmRes.metrics.effectiveBandwidthHz - expectedCarson) < 10);
  assert.ok(fmRes.besselSidebands && fmRes.besselSidebands.length >= 5);
  const n0 = fmRes.besselSidebands.find((b) => b.order === 0)!;
  const n1 = fmRes.besselSidebands.find((b) => b.order === 1)!;
  assert.ok(Math.abs(n0.theoreticalRelAmp - Math.abs(besselJ(0, 2.4))) < 0.03);
  assert.ok(Math.abs(n1.theoreticalRelAmp - Math.abs(besselJ(1, 2.4))) < 0.03);
  assert.ok(Math.abs(n1.measuredRelAmp - n1.theoreticalRelAmp) < 0.12);
  assert.ok(fmRes.metrics.outputSnrDb > 20);

  const pmCfg = createDefaultAudioTransmissionConfig();
  pmCfg.mode = 'pm';
  pmCfg.pmDeviationRad = 1.5;
  pmCfg.channel.awgnEnabled = false;
  const pmRes = runAnalogAudioTransmission(x, fs, pmCfg);
  assert.ok(pmRes.metrics.outputSnrDb > 18);
});

test('10. Video Frame DSP operations obey pixel, BT.601 luminance, spatial LPF/HPF, denoising, and temporal physics', () => {
  const frames = makeMovingSquareFrames(96, 64, 4);

  // Brightness +30
  const bCfg = createDefaultVideoFrameDspConfig();
  bCfg.operation = 'brightness';
  bCfg.brightnessOffset = 30;
  const bRes = runVideoFrameDspOperation(frames, null, bCfg);
  assert.ok(
    Math.abs((bRes.metrics.procMeanBrightness - bRes.metrics.origMeanBrightness) - 30) < 1.5,
    'Brightness +30 should shift mean luma by ~30'
  );
  const sumHistOrig = bRes.histogram.originalCounts.reduce((a, b) => a + b, 0);
  const sumHistProc = bRes.histogram.processedCounts.reduce((a, b) => a + b, 0);
  assert.equal(bRes.histogram.originalCounts.length, 32);
  assert.ok(Math.abs(sumHistOrig - 100) < 0.5 && Math.abs(sumHistProc - 100) < 0.5);

  // Contrast 1.5x expands luminance std
  const cCfg = createDefaultVideoFrameDspConfig();
  cCfg.operation = 'contrast';
  cCfg.contrastFactor = 1.5;
  const cRes = runVideoFrameDspOperation(frames, null, cCfg);
  assert.ok(cRes.metrics.procMeanContrastStd > cRes.metrics.origMeanContrastStd * 1.25);

  // Grayscale preserves BT.601 luma and produces R=G=B
  const gCfg = createDefaultVideoFrameDspConfig();
  gCfg.operation = 'grayscale';
  const gRes = runVideoFrameDspOperation(frames, null, gCfg);
  const p0 = gRes.recoveredFrames[0].rgba;
  assert.equal(p0[0], p0[1]);
  assert.equal(p0[1], p0[2]);
  assert.ok(Math.abs(gRes.metrics.procMeanBrightness - gRes.metrics.origMeanBrightness) < 1.0);

  // Gaussian Blur lowers contrast std
  const blurCfg = createDefaultVideoFrameDspConfig();
  blurCfg.operation = 'blur';
  blurCfg.blurSigma = 1.6;
  const blurRes = runVideoFrameDspOperation(frames, null, blurCfg);
  assert.ok(blurRes.metrics.procMeanContrastStd < blurRes.metrics.origMeanContrastStd);

  // Unsharp Sharpen increases contrast std
  const shCfg = createDefaultVideoFrameDspConfig();
  shCfg.operation = 'sharpen';
  shCfg.sharpenAmount = 1.2;
  const shRes = runVideoFrameDspOperation(frames, null, shCfg);
  assert.ok(shRes.metrics.procMeanContrastStd > shRes.metrics.origMeanContrastStd);

  // Noise + Denoise reduces MSE relative to noisy unfiltered frames
  const noisyCfg = createDefaultVideoFrameDspConfig();
  noisyCfg.operation = 'noise-denoise';
  noisyCfg.noiseStdDev = 24;
  noisyCfg.denoiseEnabled = false;
  const noisyOnly = runVideoFrameDspOperation(frames, null, noisyCfg);

  const denoiseCfg = { ...noisyCfg, denoiseEnabled: true };
  const denoised = runVideoFrameDspOperation(frames, null, denoiseCfg);
  assert.ok(
    denoised.metrics.meanMse < noisyOnly.metrics.meanMse * 0.75,
    `Spatial LPF denoising MSE (${denoised.metrics.meanMse}) should be significantly below raw noisy MSE (${noisyOnly.metrics.meanMse})`
  );

  // Temporal IIR creates trailing ghosting on moving square frames (frame 1 has MSE > 0, frame 0 has MSE == 0)
  const tempCfg = createDefaultVideoFrameDspConfig();
  tempCfg.operation = 'temporal';
  tempCfg.temporalAlpha = 0.6;
  const tempRes = runVideoFrameDspOperation(frames, null, tempCfg);
  assert.equal(tempRes.frameMetrics[0].mse, 0);
  assert.ok(tempRes.frameMetrics[1].mse > 10, 'Causal temporal IIR should blend previous frame into moving frame 1');
});
