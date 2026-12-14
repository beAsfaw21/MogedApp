import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeComplexFourierCoefficient,
  runFourierSeriesLab,
} from './fourierSeries';

test('complex Fourier series of pure sine produces conjugate imaginary pair c_+1 and c_-1 and suppresses others', () => {
  const res = runFourierSeriesLab({
    waveform: 'sine',
    amplitude: 2.0,
    fundamentalFreqHz: 50,
    dutyCycle: 0.5,
    harmonicsCount: 5,
  });

  const cMinus1 = res.coefficients.find((c) => c.n === -1)!;
  const c0 = res.coefficients.find((c) => c.n === 0)!;
  const cPlus1 = res.coefficients.find((c) => c.n === 1)!;
  const cPlus2 = res.coefficients.find((c) => c.n === 2)!;

  assert.ok(Math.abs(cPlus1.real) < 1e-9);
  assert.ok(Math.abs(cPlus1.imag - -1.0) < 1e-9);
  assert.ok(Math.abs(cPlus1.magnitude - 1.0) < 1e-9);
  assert.equal(cPlus1.phaseDeg, -90);
  assert.equal(cPlus1.isZero, false);

  assert.ok(Math.abs(cMinus1.imag - 1.0) < 1e-9);
  assert.equal(cMinus1.phaseDeg, 90);

  assert.equal(c0.isZero, true);
  assert.equal(c0.phaseDeg, null);
  assert.equal(cPlus2.isZero, true);
  assert.equal(cPlus2.phaseDeg, null);
  assert.ok(res.powerCapturedPct > 99.9);
  assert.ok(res.rmsErrorV < 1e-6);
});

test('rectangular pulse train complex coefficients obey A*d*sinc(nd)*exp(-j*pi*n*d)', () => {
  const cfg = {
    waveform: 'pulse' as const,
    amplitude: 4.0,
    fundamentalFreqHz: 100,
    dutyCycle: 0.25,
    harmonicsCount: 8,
  };
  const c0 = computeComplexFourierCoefficient(0, cfg);
  assert.ok(Math.abs(c0.real - 1.0) < 1e-9);
  assert.equal(c0.phaseDeg, 0);

  // At d = 0.25, n = 4 gives sin(pi * 4 * 0.25) = sin(pi) = 0 -> suppressed spectral null!
  const c4 = computeComplexFourierCoefficient(4, cfg);
  assert.equal(c4.isZero, true);
  assert.equal(c4.phaseDeg, null);

  // Two-sided conjugate symmetry: c_{-1} = conj(c_{+1})
  const c1 = computeComplexFourierCoefficient(1, cfg);
  const cMinus1 = computeComplexFourierCoefficient(-1, cfg);
  assert.ok(Math.abs(c1.real - cMinus1.real) < 1e-9);
  assert.ok(Math.abs(c1.imag + cMinus1.imag) < 1e-9);
  assert.ok(Math.abs(c1.magnitude - cMinus1.magnitude) < 1e-9);
});

test('square and triangle wave convergence match Parseval theorem', () => {
  const sq = runFourierSeriesLab({
    waveform: 'square',
    amplitude: 1.0,
    fundamentalFreqHz: 50,
    dutyCycle: 0.5,
    harmonicsCount: 15,
  });
  const tri = runFourierSeriesLab({
    waveform: 'triangle',
    amplitude: 1.0,
    fundamentalFreqHz: 50,
    dutyCycle: 0.5,
    harmonicsCount: 15,
  });

  assert.ok(tri.powerCapturedPct > 99.9);
  assert.ok(sq.powerCapturedPct > 94);
  assert.ok(tri.rmsErrorV < sq.rmsErrorV);
});
