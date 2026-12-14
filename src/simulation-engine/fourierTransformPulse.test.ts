import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizedSinc, runFourierTransformPulseLab } from './fourierTransformPulse';

test('normalizedSinc handles zero and exact integer nulls cleanly', () => {
  assert.equal(normalizedSinc(0), 1);
  assert.ok(Math.abs(normalizedSinc(1)) < 1e-12);
  assert.ok(Math.abs(normalizedSinc(0.5) - 2 / Math.PI) < 1e-12);
});

test('single rectangular pulse CFT matches exact analytical sinc transform and width-bandwidth reciprocity', () => {
  const narrow = runFourierTransformPulseLab({
    pulseType: 'rect',
    amplitude: 2.0,
    widthMs: 4,
    shiftMs: 0,
    maxFreqHz: 1000,
    resolutionPoints: 401,
  });

  const wide = runFourierTransformPulseLab({
    pulseType: 'rect',
    amplitude: 2.0,
    widthMs: 8,
    shiftMs: 0,
    maxFreqHz: 1000,
    resolutionPoints: 401,
  });

  // X(0) = A * tau
  assert.ok(Math.abs(narrow.dcValue - 2.0 * 0.004) < 1e-12);
  // First null frequency f_null = 1/tau = 250 Hz for 4 ms, 125 Hz for 8 ms
  assert.ok(Math.abs(narrow.firstNullHz - 250) < 1e-9);
  assert.ok(Math.abs(wide.firstNullHz - 125) < 1e-9);

  // Zero-shift real symmetry -> Im{X(f)} = 0
  const centerBin = narrow.spectrum.find((s) => Math.abs(s.freqHz) < 1e-9)!;
  assert.ok(Math.abs(centerBin.real - narrow.dcValue) < 1e-12);
  assert.equal(centerBin.imag, 0);
  assert.equal(centerBin.phaseDeg, 0);

  // Negative/positive frequency conjugate symmetry
  const neg = narrow.spectrum[50];
  const pos = narrow.spectrum[narrow.spectrum.length - 1 - 50];
  assert.ok(Math.abs(neg.freqHz + pos.freqHz) < 1e-9);
  assert.ok(Math.abs(neg.magnitude - pos.magnitude) < 1e-12);
});

test('time shift t0 rotates phase without changing magnitude |X(f)| for triangular single pulse', () => {
  const unshifted = runFourierTransformPulseLab({
    pulseType: 'triangle',
    amplitude: 1.5,
    widthMs: 6,
    shiftMs: 0,
    maxFreqHz: 800,
    resolutionPoints: 201,
  });
  const shifted = runFourierTransformPulseLab({
    pulseType: 'triangle',
    amplitude: 1.5,
    widthMs: 6,
    shiftMs: 3,
    maxFreqHz: 800,
    resolutionPoints: 201,
  });

  assert.ok(Math.abs(shifted.firstNullHz - 2 / 0.006) < 1e-6);
  for (let i = 0; i < unshifted.spectrum.length; i++) {
    assert.ok(Math.abs(unshifted.spectrum[i].magnitude - shifted.spectrum[i].magnitude) < 1e-12);
  }
  const hasNonZeroImag = shifted.spectrum.some((p) => Math.abs(p.imag) > 1e-5);
  assert.equal(hasNonZeroImag, true);
});
