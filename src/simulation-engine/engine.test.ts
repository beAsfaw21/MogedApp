import test from 'node:test';
import assert from 'node:assert/strict';
import { computeSingleSidedMagnitude } from './fourier';
import { computeAnalyticAndComplexEnvelope } from './hilbert';
import { besselJ, computeCarsonBandwidth } from './modulation';
import { computeMeanPower, generateFourierPartialSum, generateSignalSample } from './signals';
import { createDefaultSimulationConfig, runSimulation } from './engine';

test('pure sine wave average power equals A^2 / 2', () => {
  const cfg = createDefaultSimulationConfig();
  cfg.source.waveform = 'sine';
  cfg.source.amplitude = 2.0;
  cfg.source.frequencyHz = 64;
  cfg.source.dcOffset = 0;

  const samples: number[] = [];
  for (let i = 0; i < 1024; i++) {
    samples.push(generateSignalSample(i / 8192, cfg.source));
  }

  const power = computeMeanPower(samples);
  assert.ok(Math.abs(power - 2.0) < 1e-4, `Expected power ~2.0, got ${power}`);
});

test('FFT identifies exact carrier frequency peak for coherent sinusoid', () => {
  const sampleRateHz = 8192;
  const n = 1024;
  const targetFreq = 640; // exact bin 80 * 8 Hz
  const signal = Array.from({ length: n }, (_, i) => 1.5 * Math.sin((2 * Math.PI * targetFreq * i) / sampleRateHz));

  const spec = computeSingleSidedMagnitude(signal, sampleRateHz, true);
  let peakIdx = 0;
  for (let i = 1; i < spec.linear.length; i++) {
    if (spec.linear[i] > spec.linear[peakIdx]) peakIdx = i;
  }

  assert.equal(spec.freqs[peakIdx], targetFreq);
  assert.ok(Math.abs(spec.linear[peakIdx] - 1.5) < 0.05);
});

test('Fourier partial sum demonstrates Gibbs overshoot on square wave discontinuity', () => {
  const cfg = createDefaultSimulationConfig();
  cfg.source.waveform = 'square';
  cfg.source.amplitude = 1.0;
  cfg.source.frequencyHz = 40;
  cfg.source.harmonicsCount = 25;

  let maxVal = 0;
  for (let i = 0; i < 1024; i++) {
    const val = generateFourierPartialSum(i / 8192, cfg.source);
    if (val > maxVal) maxVal = val;
  }

  // Gibbs overshoot is ~1.179 for unit amplitude square wave
  assert.ok(maxVal > 1.12 && maxVal < 1.25, `Expected Gibbs overshoot ~1.18, got ${maxVal}`);
});

test('Hilbert transform shifts cosine to sine with unit envelope', () => {
  const sampleRateHz = 8192;
  const n = 1024;
  const freq = 128;
  const signal = Array.from({ length: n }, (_, i) => Math.cos((2 * Math.PI * freq * i) / sampleRateHz));

  const analytic = computeAnalyticAndComplexEnvelope(signal, sampleRateHz, freq);
  // Check interior points away from boundary
  for (let i = 100; i < 900; i += 50) {
    const expectedSin = Math.sin((2 * Math.PI * freq * i) / sampleRateHz);
    assert.ok(
      Math.abs(analytic.hilbert[i] - expectedSin) < 1e-3,
      `Hilbert mismatch at ${i}: got ${analytic.hilbert[i]}, expected ${expectedSin}`
    );
    assert.ok(Math.abs(analytic.envelope[i] - 1.0) < 1e-3);
  }
});

test('Carson rule and Bessel identity J0^2 + 2*sum(Jn^2) ~= 1 hold for FM', () => {
  const cfg = createDefaultSimulationConfig();
  cfg.txRx.modulation = 'fm';
  cfg.txRx.fmBeta = 3.0;

  const bw = computeCarsonBandwidth(cfg.txRx, 50);
  assert.equal(bw, 2 * (3.0 + 1) * 50);

  let sumSq = besselJ(0, 3.0) ** 2;
  for (let n = 1; n <= 12; n++) {
    sumSq += 2 * besselJ(n, 3.0) ** 2;
  }
  assert.ok(Math.abs(sumSq - 1.0) < 1e-6, `Bessel power conservation failed: ${sumSq}`);
});

test('runSimulation detects AM over-modulation and calibrates AWGN SNR accurately', () => {
  const cfg = createDefaultSimulationConfig();
  cfg.txRx.modulation = 'am';
  cfg.txRx.amModulationIndex = 1.4;
  cfg.channel.awgnEnabled = true;
  cfg.channel.snrDb = 12;

  const res = runSimulation(cfg);
  assert.equal(res.measurements.isOverModulated, true);
  assert.ok(
    Math.abs(res.measurements.preDetectionSnrDb - 12) < 1.5,
    `Expected SNR ~12 dB, got ${res.measurements.preDetectionSnrDb}`
  );
});
