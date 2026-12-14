import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createDefaultPllFmConfig,
  PLL_EXPERIMENTS,
  reconcilePllFmCoupling,
  runPllFmThresholdLab,
} from './pllFmThresholdLab';

describe('pllFmThresholdLab', () => {
  it('couples kf, deltaF, and beta consistently without circular drift', () => {
    const base = createDefaultPllFmConfig();
    const byBeta = reconcilePllFmCoupling({ ...base, beta: 5.0 }, 'beta');
    assert.ok(Math.abs(byBeta.deltaFHz - 5.0 * byBeta.messageFreqHz) < 1e-6);
    assert.ok(Math.abs(byBeta.kfHzPerV - byBeta.deltaFHz / byBeta.messageAmpAm) < 1e-6);

    const byDeltaF = reconcilePllFmCoupling({ ...base, deltaFHz: 240 }, 'deltaF');
    assert.ok(Math.abs(byDeltaF.beta - 240 / byDeltaF.messageFreqHz) < 1e-6);
    assert.ok(Math.abs(byDeltaF.kfHzPerV - 240 / byDeltaF.messageAmpAm) < 1e-6);
  });

  it('tracks FM cleanly when locked and preserves DC offset (fc - f_free)/Kv on control voltage', () => {
    const cfg = reconcilePllFmCoupling(
      {
        ...createDefaultPllFmConfig(),
        carrierFreqHz: 2000,
        vcoFreeFreqHz: 1840,
        kvHzPerV: 900,
        awgnEnabled: false,
      },
      'kf'
    );
    const res = runPllFmThresholdLab(cfg);
    assert.equal(res.metrics.lockState, 'locked');
    assert.ok(res.metrics.recoveredCorrelation > 0.98, `Expected high correlation, got ${res.metrics.recoveredCorrelation}`);
    assert.ok(res.metrics.recoveredSnrDb > 22, `Expected high SNR, got ${res.metrics.recoveredSnrDb}`);
    const expectedDc = (2000 - 1840) / 900;
    assert.ok(
      Math.abs(res.metrics.steadyStateControlDcV - expectedDc) < 0.04,
      `Control DC ${res.metrics.steadyStateControlDcV} should track ${expectedDc}`
    );
  });

  it('exhibits emergent threshold degradation and cycle slips at very low CNR vs high CNR', () => {
    const highCnr = runPllFmThresholdLab({
      ...createDefaultPllFmConfig(),
      awgnEnabled: true,
      cnrDb: 22,
    });
    const lowCnr = runPllFmThresholdLab({
      ...createDefaultPllFmConfig(),
      awgnEnabled: true,
      cnrDb: 0,
    });
    assert.ok(
      highCnr.metrics.recoveredSnrDb > lowCnr.metrics.recoveredSnrDb + 12,
      `High CNR SNR (${highCnr.metrics.recoveredSnrDb}) should strongly exceed 0 dB CNR (${lowCnr.metrics.recoveredSnrDb})`
    );
    assert.notEqual(lowCnr.metrics.lockState, 'locked');
    assert.ok(
      lowCnr.thresholdCurve[0].cycleSlips >= 1,
      `0 dB threshold curve point should register cycle slips (${lowCnr.thresholdCurve[0].cycleSlips})`
    );
  });

  it('detects loss of lock when frequency offset exceeds hold-in range and executes all 5 presets cleanly', () => {
    const outOfLock = runPllFmThresholdLab({
      ...createDefaultPllFmConfig(),
      vcoFreeFreqHz: 3400, // 1400 Hz away, well beyond lockRangeHz=1080
      awgnEnabled: false,
    });
    assert.equal(outOfLock.metrics.lockState, 'unlocked');
    assert.ok(outOfLock.metrics.cycleSlipCount >= 4);

    for (const exp of PLL_EXPERIMENTS) {
      const merged = reconcilePllFmCoupling(
        { ...createDefaultPllFmConfig(), ...exp.patch },
        'kf'
      );
      const res = runPllFmThresholdLab(merged);
      assert.ok(res.samples.length > 500);
      assert.ok(res.thresholdCurve.length >= 10);
      assert.ok(Number.isFinite(res.metrics.recoveredSnrDb));
    }
  });
});
