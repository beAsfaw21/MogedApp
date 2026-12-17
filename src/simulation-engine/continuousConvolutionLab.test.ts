import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createDefaultConvolutionConfig,
  evaluateConvolutionAt,
  runContinuousConvolutionLab,
} from './continuousConvolutionLab';

test('Default equal rectangular pulses convolve into exact triangular waveform with 6 overlap phases', () => {
  const cfg = createDefaultConvolutionConfig();
  // A=1, T=2 centered at 0 -> y(t) = max(0, 2 - |t|)
  assert.equal(cfg.xSpec.type, 'rect');
  assert.equal(cfg.hSpec.type, 'rect');

  const noOverlapBefore = evaluateConvolutionAt(-3.0, cfg.xSpec, cfg.hSpec);
  assert.equal(noOverlapBefore.y, 0);
  assert.equal(noOverlapBefore.overlap.hasOverlap, false);
  assert.ok(noOverlapBefore.overlap.phaseLabel.includes('No Overlap'));

  const rising = evaluateConvolutionAt(-1.0, cfg.xSpec, cfg.hSpec);
  assert.ok(Math.abs(rising.y - 1.0) < 1e-6);
  assert.equal(rising.overlap.lowerLimit, -1.0);
  assert.equal(rising.overlap.upperLimit, 0.0);

  const peak = evaluateConvolutionAt(0.0, cfg.xSpec, cfg.hSpec);
  assert.ok(Math.abs(peak.y - 2.0) < 1e-6);
  assert.ok(peak.overlap.phaseLabel.includes('Maximum Overlap'));

  const falling = evaluateConvolutionAt(1.0, cfg.xSpec, cfg.hSpec);
  assert.ok(Math.abs(falling.y - 1.0) < 1e-6);
  assert.equal(falling.overlap.lowerLimit, 0.0);
  assert.equal(falling.overlap.upperLimit, 1.0);

  const noOverlapAfter = evaluateConvolutionAt(3.0, cfg.xSpec, cfg.hSpec);
  assert.equal(noOverlapAfter.y, 0);
  assert.equal(noOverlapAfter.overlap.hasOverlap, false);

  const res = runContinuousConvolutionLab(cfg);
  assert.equal(res.isDefaultEqualRect, true);
  assert.ok(Math.abs(res.currentY - 2.0) < 1e-6);
});

test('Infinite-support signals (exp * step, step * step) compute exact finite causal limits', () => {
  const cfg = createDefaultConvolutionConfig();
  // x(t) = 2 * exp(-t) u(t), h(t) = 3 * u(t) => y(t) = 6 * (1 - exp(-t)) u(t)
  cfg.xSpec = { type: 'exp', amplitude: 2.0, duration: 2.0, shift: 0.0, decayRate: 1.0 };
  cfg.hSpec = { type: 'step', amplitude: 3.0, duration: 2.0, shift: 0.0, decayRate: 1.0 };

  const pre = evaluateConvolutionAt(-0.5, cfg.xSpec, cfg.hSpec);
  assert.equal(pre.y, 0);
  assert.equal(pre.overlap.hasOverlap, false);

  const atTwo = evaluateConvolutionAt(2.0, cfg.xSpec, cfg.hSpec);
  const expected = 6 * (1 - Math.exp(-2));
  assert.ok(Math.abs(atTwo.y - expected) < 1e-5);
  assert.ok(Math.abs((atTwo.analyticalY ?? 0) - expected) < 1e-9);
  assert.equal(atTwo.overlap.lowerLimit, 0);
  assert.equal(atTwo.overlap.upperLimit, 2);

  // step * step = ramp: x=u(t-1), h=u(t+0.5) => overlap [1, t+0.5] => y(t) = max(0, t - 0.5)
  const stepX = { type: 'step' as const, amplitude: 1.0, duration: 2.0, shift: 1.0, decayRate: 1.0 };
  const stepH = { type: 'step' as const, amplitude: 1.0, duration: 2.0, shift: -0.5, decayRate: 1.0 };
  const ramp = evaluateConvolutionAt(2.5, stepX, stepH);
  assert.ok(Math.abs(ramp.y - 2.0) < 1e-5);
});

test('Dirac impulse sifting shifts and scales the partner continuous-time signal identically', () => {
  const cfg = createDefaultConvolutionConfig();
  cfg.xSpec = { type: 'tri', amplitude: 3.0, duration: 2.0, shift: 0.0, decayRate: 1.0 };
  cfg.hSpec = { type: 'impulse', amplitude: 2.0, duration: 2.0, shift: 1.5, decayRate: 1.0 };

  // y(t) = 2 * x(t - 1.5), so peak of 2*3 = 6 occurs at t = 1.5
  const atPeak = evaluateConvolutionAt(1.5, cfg.xSpec, cfg.hSpec);
  assert.equal(atPeak.y, 6.0);
  assert.equal(atPeak.overlap.isImpulseSifting, true);

  const res = runContinuousConvolutionLab({ ...cfg, currentT: 1.5 });
  assert.ok(res.hOrigImpulse !== null);
  assert.ok(res.hShiftedImpulse !== null);
  assert.ok(Math.abs(res.currentY - 6.0) < 1e-9);
});
