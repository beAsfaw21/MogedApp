import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createDefaultFourierPropertiesConfig,
  evalPulseTime,
  normalizedSinc,
  runFourierPropertiesLab,
} from './fourierPropertiesLab';

/**
 * High-resolution numerical CTFT quadrature:
 * X(f) = \int_{-L}^{L} y(t) e^{-j 2\pi f t} dt
 */
function numericalFt(
  fn: (tSec: number) => { re: number; im: number },
  fHz: number,
  halfSpanSec = 0.04,
  steps = 8000
): { re: number; im: number } {
  const dt = (2 * halfSpanSec) / steps;
  let re = 0;
  let im = 0;
  for (let i = 0; i < steps; i++) {
    const t = -halfSpanSec + (i + 0.5) * dt;
    const val = fn(t);
    const angle = -2 * Math.PI * fHz * t;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    re += (val.re * c - val.im * s) * dt;
    im += (val.re * s + val.im * c) * dt;
  }
  return { re, im };
}

test('Analytical rect and tri pulse transforms match numerical quadrature', () => {
  for (const pulseShape of ['rect', 'tri'] as const) {
    const cfg = createDefaultFourierPropertiesConfig();
    cfg.pulseShape = pulseShape;
    cfg.amplitude = 2.0;
    cfg.durationMs = 4.0;
    cfg.baseShiftMs = 1.5;
    cfg.activeProperty = 'time-shifting';
    cfg.timeShiftMs = 2.0;

    const res = runFourierPropertiesLab(cfg);
    const T = cfg.durationMs / 1000;
    const tBase = cfg.baseShiftMs / 1000;
    const t0 = cfg.timeShiftMs / 1000;

    for (const fTest of [0, 125, 250, -350]) {
      const pt = res.spectrum.reduce((a, b) =>
        Math.abs(b.freqHz - fTest) < Math.abs(a.freqHz - fTest) ? b : a
      );
      const numOrig = numericalFt(
        (t) => ({ re: evalPulseTime(t, pulseShape, cfg.amplitude, T, tBase), im: 0 }),
        pt.freqHz
      );
      const numTrans = numericalFt(
        (t) => ({ re: evalPulseTime(t - t0, pulseShape, cfg.amplitude, T, tBase), im: 0 }),
        pt.freqHz
      );

      assert.ok(Math.abs(pt.origReal - numOrig.re) < 1e-4, `${pulseShape} origRe mismatch at ${pt.freqHz}`);
      assert.ok(Math.abs(pt.origImag - numOrig.im) < 1e-4, `${pulseShape} origIm mismatch at ${pt.freqHz}`);
      assert.ok(Math.abs(pt.transReal - numTrans.re) < 1e-4, `${pulseShape} transRe mismatch at ${pt.freqHz}`);
      assert.ok(Math.abs(pt.transImag - numTrans.im) < 1e-4, `${pulseShape} transIm mismatch at ${pt.freqHz}`);
      // Time shift preserves magnitude
      assert.ok(Math.abs(pt.origMag - pt.transMag) < 1e-9);
    }
  }
});

test('Frequency shifting, linearity, time scaling, and frequency differentiation match numerical quadrature', () => {
  const base = createDefaultFourierPropertiesConfig();
  base.durationMs = 4.0;
  base.amplitude = 2.0;
  base.baseShiftMs = 0.5;
  const T = base.durationMs / 1000;
  const tBase = base.baseShiftMs / 1000;

  // 1. Frequency shifting (complex exp & real cosine)
  for (const mode of ['complex-exp', 'real-cosine'] as const) {
    const cfg = { ...base, activeProperty: 'freq-shifting' as const, freqShiftMode: mode, freqShiftHz: 300 };
    const res = runFourierPropertiesLab(cfg);
    const pt = res.spectrum.find((p) => Math.abs(p.freqHz - 300) < 1e-6)!;
    const num = numericalFt((t) => {
      const x = evalPulseTime(t, cfg.pulseShape, cfg.amplitude, T, tBase);
      const ang = 2 * Math.PI * cfg.freqShiftHz * t;
      return mode === 'complex-exp'
        ? { re: x * Math.cos(ang), im: x * Math.sin(ang) }
        : { re: x * Math.cos(ang), im: 0 };
    }, pt.freqHz);
    assert.ok(Math.abs(pt.transReal - num.re) < 1e-4);
    assert.ok(Math.abs(pt.transImag - num.im) < 1e-4);
  }

  // 2. Linearity
  {
    const cfg = {
      ...base,
      activeProperty: 'linearity' as const,
      weightA: 1.5,
      weightB: -0.7,
      secondPulseShape: 'tri' as const,
      secondDurationMs: 2.5,
      secondShiftMs: -1.5,
    };
    const res = runFourierPropertiesLab(cfg);
    const T2 = cfg.secondDurationMs / 1000;
    const t2 = cfg.secondShiftMs / 1000;
    const pt = res.spectrum.find((p) => Math.abs(p.freqHz - 200) < 1e-6)!;
    const num = numericalFt(
      (t) => ({
        re:
          cfg.weightA * evalPulseTime(t, cfg.pulseShape, cfg.amplitude, T, tBase) +
          cfg.weightB * evalPulseTime(t, cfg.secondPulseShape, cfg.amplitude, T2, t2),
        im: 0,
      }),
      pt.freqHz
    );
    assert.ok(Math.abs(pt.transReal - num.re) < 1e-4);
    assert.ok(Math.abs(pt.transImag - num.im) < 1e-4);
  }

  // 3. Time scaling (positive & negative a)
  for (const scaleA of [2.0, -1.5]) {
    const cfg = { ...base, activeProperty: 'time-scaling' as const, timeScaleA: scaleA };
    const res = runFourierPropertiesLab(cfg);
    const pt = res.spectrum.find((p) => Math.abs(p.freqHz - 150) < 1e-6)!;
    const num = numericalFt(
      (t) => ({ re: evalPulseTime(scaleA * t, cfg.pulseShape, cfg.amplitude, T, tBase), im: 0 }),
      pt.freqHz
    );
    assert.ok(Math.abs(pt.transReal - num.re) < 1e-4);
    assert.ok(Math.abs(pt.transImag - num.im) < 1e-4);
  }

  // 4. Frequency differentiation: t*x(t) <-> (j / 2pi) * dX/df (rect & tri, including f=0)
  for (const pulseShape of ['rect', 'tri'] as const) {
    const cfg = { ...base, pulseShape, activeProperty: 'freq-diff' as const };
    const res = runFourierPropertiesLab(cfg);
    for (const fTest of [0, 180, -240]) {
      const pt = res.spectrum.reduce((a, b) =>
        Math.abs(b.freqHz - fTest) < Math.abs(a.freqHz - fTest) ? b : a
      );
      const num = numericalFt(
        (t) => ({ re: t * evalPulseTime(t, pulseShape, cfg.amplitude, T, tBase), im: 0 }),
        pt.freqHz
      );
      assert.ok(Math.abs(pt.transReal - num.re) < 1e-6, `freq-diff re mismatch (${pulseShape}, f=${pt.freqHz})`);
      assert.ok(Math.abs(pt.transImag - num.im) < 1e-6, `freq-diff im mismatch (${pulseShape}, f=${pt.freqHz})`);
    }
  }
});

test('Time differentiation (rect distributional impulses & tri slope) and Duality/Dual-Shift match exact formulas', () => {
  const base = createDefaultFourierPropertiesConfig();
  base.durationMs = 4.0;
  base.amplitude = 2.0;
  base.baseShiftMs = 0.0;
  const T = base.durationMs / 1000;

  // Rect time-diff: distributional derivative +A*delta(t+T/2) - A*delta(t-T/2) -> j*2*A*sin(pi*f*T)
  const rectDiff = runFourierPropertiesLab({ ...base, pulseShape: 'rect', activeProperty: 'time-diff' });
  assert.equal(rectDiff.impulses.length, 2);
  const ptR = rectDiff.spectrum.find((p) => Math.abs(p.freqHz - 125) < 1e-6)!;
  assert.ok(Math.abs(ptR.transReal) < 1e-9);
  assert.ok(Math.abs(ptR.transImag - 2 * base.amplitude * Math.sin(Math.PI * 125 * T)) < 1e-6);

  // Tri time-diff: continuous piecewise slope matches numerical quadrature
  const triDiff = runFourierPropertiesLab({ ...base, pulseShape: 'tri', activeProperty: 'time-diff' });
  assert.equal(triDiff.impulses.length, 0);
  const ptT = triDiff.spectrum.find((p) => Math.abs(p.freqHz - 150) < 1e-6)!;
  const numTriDiff = numericalFt((t) => {
    if (t > -T && t < 0) return { re: base.amplitude / T, im: 0 };
    if (t > 0 && t < T) return { re: -base.amplitude / T, im: 0 };
    return { re: 0, im: 0 };
  }, ptT.freqHz);
  assert.ok(Math.abs(ptT.transReal - numTriDiff.re) < 1e-3);
  assert.ok(Math.abs(ptT.transImag - numTriDiff.im) < 1e-3);

  // Duality: sinc(B*t) <-> (1/B)*rect(f/B)
  const dualRes = runFourierPropertiesLab({
    ...base,
    pulseShape: 'rect',
    activeProperty: 'duality-shift',
    dualMode: 'duality',
    dualityBandwidthHz: 250,
  });
  const ptInside = dualRes.spectrum.find((p) => Math.abs(p.freqHz - 50) < 1e-6)!;
  const ptOutside = dualRes.spectrum.find((p) => Math.abs(p.freqHz - 400) < 1e-6)!;
  assert.ok(Math.abs(ptInside.transMag - base.amplitude / 250) < 1e-9);
  assert.ok(Math.abs(ptOutside.transMag) < 1e-9);

  // Check sinc(0) === 1
  assert.equal(normalizedSinc(0), 1);

  // Combined shift matches numerical quadrature
  const comb = runFourierPropertiesLab({
    ...base,
    activeProperty: 'duality-shift',
    dualMode: 'combined-shift',
    timeShiftMs: 2.0,
    freqShiftHz: 250,
  });
  const ptC = comb.spectrum.find((p) => Math.abs(p.freqHz - 300) < 1e-6)!;
  const numComb = numericalFt((t) => {
    const x = evalPulseTime(t - 0.002, base.pulseShape, base.amplitude, T, 0);
    const ang = 2 * Math.PI * 250 * t;
    return { re: x * Math.cos(ang), im: x * Math.sin(ang) };
  }, ptC.freqHz);
  assert.ok(Math.abs(ptC.transReal - numComb.re) < 1e-4);
  assert.ok(Math.abs(ptC.transImag - numComb.im) < 1e-4);
});
