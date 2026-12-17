import test from 'node:test';
import assert from 'node:assert/strict';
import { computeSingleSidedMagnitude } from './fourier';
import { computeAnalyticAndComplexEnvelope } from './hilbert';
import { besselJ, computeCarsonBandwidth } from './modulation';
import { computeMeanPower, generateFourierPartialSum, generateSignalSample } from './signals';
import { createDefaultSimulationConfig, ensureAdequateSampling, runSimulation } from './engine';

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

  assert.ok(maxVal > 1.12 && maxVal < 1.25, `Expected Gibbs overshoot ~1.18, got ${maxVal}`);
});

test('Hilbert transform shifts cosine to sine with unit envelope', () => {
  const sampleRateHz = 8192;
  const n = 1024;
  const freq = 128;
  const signal = Array.from({ length: n }, (_, i) => Math.cos((2 * Math.PI * freq * i) / sampleRateHz));

  const analytic = computeAnalyticAndComplexEnvelope(signal, sampleRateHz, freq);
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

test('SSB-USB and SSB-LSB suppress opposite sideband and halve bandwidth', () => {
  const cfg = createDefaultSimulationConfig();
  cfg.source.waveform = 'sine';
  cfg.source.frequencyHz = 48; // exact bin
  cfg.txRx.carrierFrequencyHz = 640;
  cfg.channel.awgnEnabled = false;

  cfg.txRx.modulation = 'ssb-usb';
  cfg.txRx.demodulation = 'coherent';
  const usb = runSimulation(cfg);
  assert.equal(usb.measurements.dominantTxFreqHz, 688);
  assert.equal(usb.measurements.carsonBandwidthHz, 48);
  assert.ok(usb.measurements.outputSnrDb > 25, `Expected clean USB demod, got Output SNR=${usb.measurements.outputSnrDb}`);

  cfg.txRx.modulation = 'ssb-lsb';
  const lsb = runSimulation(cfg);
  assert.equal(lsb.measurements.dominantTxFreqHz, 592);
  assert.equal(lsb.measurements.carsonBandwidthHz, 48);
  assert.ok(lsb.measurements.outputSnrDb > 25, `Expected clean LSB demod, got Output SNR=${lsb.measurements.outputSnrDb}`);
});

test('DSB-SC coherent detection obeys cos(phi_err) attenuation and quadrature null', () => {
  const cfg = createDefaultSimulationConfig();
  cfg.txRx.modulation = 'dsb-sc';
  cfg.txRx.demodulation = 'coherent';
  cfg.channel.awgnEnabled = false;

  cfg.txRx.localOscPhaseErrorDeg = 0;
  const zeroErr = runSimulation(cfg);
  const rmsZero = Math.sqrt(computeMeanPower(zeroErr.samples.slice(100, 900).map((s) => s.demodulated)));

  cfg.txRx.localOscPhaseErrorDeg = 60;
  const sixtyErr = runSimulation(cfg);
  const rmsSixty = Math.sqrt(computeMeanPower(sixtyErr.samples.slice(100, 900).map((s) => s.demodulated)));

  cfg.txRx.localOscPhaseErrorDeg = 90;
  const ninetyErr = runSimulation(cfg);
  const rmsNinety = Math.sqrt(computeMeanPower(ninetyErr.samples.slice(100, 900).map((s) => s.demodulated)));

  assert.ok(Math.abs(rmsSixty / rmsZero - 0.5) < 0.03, `Expected 0.5 cos(60) attenuation, got ${rmsSixty / rmsZero}`);
  assert.ok(rmsNinety < 0.02, `Expected quadrature null at 90 deg, got ${rmsNinety}`);
});

test('PM modulation and phase-PM demodulation accurately recover baseband message', () => {
  const cfg = createDefaultSimulationConfig();
  cfg.source.waveform = 'sine';
  cfg.source.amplitude = 1.2;
  cfg.txRx.modulation = 'pm';
  cfg.txRx.pmDeviationRad = 1.6;
  cfg.txRx.demodulation = 'phase-pm';
  cfg.channel.awgnEnabled = false;

  const res = runSimulation(cfg);
  assert.ok(res.measurements.outputSnrDb > 30, `Expected high PM recovery Output SNR, got ${res.measurements.outputSnrDb}`);
});

test('runSimulation detects AM over-modulation Output SNR drop and calibrates AWGN SNR accurately', () => {
  const cfg = createDefaultSimulationConfig();
  cfg.txRx.modulation = 'am';
  cfg.txRx.demodulation = 'envelope';
  cfg.txRx.amModulationIndex = 0.8;
  cfg.channel.awgnEnabled = false;
  const linearAm = runSimulation(cfg);

  cfg.txRx.amModulationIndex = 1.45;
  const overModAm = runSimulation(cfg);
  assert.equal(overModAm.measurements.isOverModulated, true);
  assert.ok(linearAm.measurements.outputSnrDb > 25);
  assert.ok(overModAm.measurements.outputSnrDb < 14, `Expected Output SNR drop on over-modulation, got ${overModAm.measurements.outputSnrDb}`);

  cfg.txRx.amModulationIndex = 0.8;
  cfg.channel.awgnEnabled = true;
  cfg.channel.snrDb = 12;
  const noisy = runSimulation(cfg);
  assert.ok(
    Math.abs(noisy.measurements.preDetectionSnrDb - 12) < 1.5,
    `Expected pre-detection SNR ~12 dB, got ${noisy.measurements.preDetectionSnrDb}`
  );
  assert.ok(noisy.measurements.postDetectionSnrDb > noisy.measurements.preDetectionSnrDb);
});

test('VSB modulation passes upper sideband + vestigial filter cleanly and coherent demod recovers message', () => {
  const cfg = createDefaultSimulationConfig();
  cfg.source.waveform = 'sine';
  cfg.source.frequencyHz = 48;
  cfg.txRx.modulation = 'vsb';
  cfg.txRx.demodulation = 'coherent';
  cfg.txRx.carrierFrequencyHz = 640;
  cfg.channel.awgnEnabled = false;

  const res = runSimulation(cfg);
  assert.equal(res.measurements.carsonBandwidthHz, 48 * 1.25);
  assert.ok(res.measurements.outputSnrDb > 25, `Expected clean VSB demod, got Output SNR=${res.measurements.outputSnrDb}`);
});

test('ensureAdequateSampling scales sampleRateHz and sampleCount for high manual carrier frequencies', () => {
  const cfg = createDefaultSimulationConfig();
  cfg.txRx.modulation = 'am';
  cfg.txRx.carrierFrequencyHz = 2400;
  const scaled = ensureAdequateSampling(cfg);
  assert.ok(scaled.sampleRateHz >= 16384);
  assert.equal(scaled.sampleRateHz / scaled.sampleCount, cfg.sampleRateHz / cfg.sampleCount);
});
