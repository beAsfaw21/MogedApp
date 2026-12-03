import test from 'node:test';
import assert from 'node:assert/strict';
import { runHilbertTransformLab } from './hilbertLab';

test('Hilbert lab turns cosine into sine and applies +/-90 deg phase shift in two-sided spectrum', () => {
  const res = runHilbertTransformLab({
    waveform: 'sine',
    amplitude: 1.0,
    frequencyHz: 64, // exact integer multiple of df = 4 Hz
    pulseWidthMs: 20,
  });

  const posTone = res.spectrum.find((s) => Math.abs(s.freqHz - 64) < 1e-6)!;
  const negTone = res.spectrum.find((s) => Math.abs(s.freqHz + 64) < 1e-6)!;

  // Magnitude preserved at f = +/- 64 Hz
  assert.ok(Math.abs(posTone.origMag - posTone.hilbertMag) < 1e-9);
  assert.ok(Math.abs(negTone.origMag - negTone.hilbertMag) < 1e-9);

  // Cos has phase 0; H(cos) = sin has phase -90 deg at +f0 and +90 deg at -f0
  assert.ok(Math.abs(posTone.origPhaseDeg!) < 1e-9);
  assert.ok(Math.abs(posTone.hilbertPhaseDeg! + 90) < 1e-9);
  assert.ok(Math.abs(negTone.origPhaseDeg!) < 1e-9);
  assert.ok(Math.abs(negTone.hilbertPhaseDeg! - 90) < 1e-9);
});

test('Hilbert lab distinguishes isolated single rectangular pulse from periodic square wave', () => {
  const singlePulse = runHilbertTransformLab({
    waveform: 'single-rect-pulse',
    amplitude: 1.0,
    frequencyHz: 48,
    pulseWidthMs: 20,
  });

  const periodicSquare = runHilbertTransformLab({
    waveform: 'periodic-square',
    amplitude: 1.0,
    frequencyHz: 48,
    pulseWidthMs: 20,
  });

  // Single pulse has continuous broadband spectral bins; periodic square only populates odd harmonics
  const nonZeroPulseBins = singlePulse.spectrum.filter((b) => b.origMag > 0.005).length;
  const nonZeroSquareBins = periodicSquare.spectrum.filter((b) => b.origMag > 0.005).length;
  assert.ok(nonZeroPulseBins > nonZeroSquareBins);

  // Single pulse edges exhibit sharp logarithmic spikes exceeding unit pulse amplitude
  const maxPulseHilbert = Math.max(...singlePulse.timeSamples.map((p) => Math.abs(p.hilbert)));
  assert.ok(maxPulseHilbert > 1.2, `Expected logarithmic edge spike > 1.2, got ${maxPulseHilbert}`);

  // Triangle wave transforms peaks smoothly (non-quarter-cycle behavior)
  const tri = runHilbertTransformLab({
    waveform: 'triangle',
    amplitude: 1.0,
    frequencyHz: 48,
    pulseWidthMs: 20,
  });
  assert.ok(tri.waveformBehaviorSummary.includes('harmonic'));
});
