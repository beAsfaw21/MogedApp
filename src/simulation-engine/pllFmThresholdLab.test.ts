import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createDefaultPllFmConfig,
  PLL_EXPERIMENTS,
  reconcilePllFmCoupling,
  runPllFmThresholdLab,
} from './pllFmThresholdLab';

describe('pllFmThresholdLab (4 focused demonstrations)', () => {
  it('couples kf, deltaF, and beta consistently', () => {
    const base = createDefaultPllFmConfig();
    const byBeta = reconcilePllFmCoupling({ ...base, beta: 5.0 }, 'beta');
    assert.ok(Math.abs(byBeta.deltaFHz - 5.0 * byBeta.messageFreqHz) < 1e-6);
    assert.ok(Math.abs(byBeta.kfHzPerV - byBeta.deltaFHz / byBeta.messageAmpAm) < 1e-6);
  });

  it('Demo A: pulls in from a large initial frequency offset and locks cleanly', () => {
    const demoA = PLL_EXPERIMENTS.find((e) => e.id === 'pll-demo-a')!;
    const res = runPllFmThresholdLab(
      reconcilePllFmCoupling({ ...createDefaultPllFmConfig(), ...demoA.patch }, 'kf')
    );
    assert.ok(Math.abs(res.metrics.initialFreqOffsetHz) >= 200);
    assert.equal(res.metrics.lockState, 'locked');
    assert.ok(res.metrics.acquisitionTimeMs !== null && res.metrics.acquisitionTimeMs > 0);
  });

  it('Demo B: insufficient loop bandwidth fails to track high-frequency modulation vs wide bandwidth locked', () => {
    const demoB = PLL_EXPERIMENTS.find((e) => e.id === 'pll-demo-b')!;
    const narrow = runPllFmThresholdLab(
      reconcilePllFmCoupling(
        { ...createDefaultPllFmConfig(), ...demoB.patch, loopBandwidthHz: 38 },
        'kf'
      )
    );
    const wide = runPllFmThresholdLab(
      reconcilePllFmCoupling(
        { ...createDefaultPllFmConfig(), ...demoB.patch, loopBandwidthHz: 280 },
        'kf'
      )
    );

    assert.notEqual(narrow.metrics.lockState, 'locked');
    assert.equal(wide.metrics.lockState, 'locked');
    assert.ok(
      wide.metrics.recoveredCorrelation > narrow.metrics.recoveredCorrelation + 0.15,
      `Wide B_L correlation (${wide.metrics.recoveredCorrelation}) should clearly exceed narrow B_L (${narrow.metrics.recoveredCorrelation})`
    );
  });

  it('Demo C: satisfies small-phase-error approximation and v(t) ≈ [Kf/Kv] m(t) scaling', () => {
    const demoC = PLL_EXPERIMENTS.find((e) => e.id === 'pll-demo-c')!;
    const baseCfg = reconcilePllFmCoupling({ ...createDefaultPllFmConfig(), ...demoC.patch }, 'kf');
    const res1 = runPllFmThresholdLab(baseCfg);
    assert.equal(res1.metrics.lockState, 'locked');
    assert.ok(res1.metrics.steadyStatePhaseErrorRmsRad < 0.25);
    assert.ok(res1.metrics.smallAngleMaxDiff < 0.02);
    assert.ok(res1.metrics.recoveredCorrelation > 0.98);

    const doubledKf = runPllFmThresholdLab(
      reconcilePllFmCoupling({ ...baseCfg, kfHzPerV: baseCfg.kfHzPerV * 2 }, 'kf')
    );
    assert.ok(
      Math.abs(doubledKf.metrics.expectedGainVPerUnitMsg - 2 * res1.metrics.expectedGainVPerUnitMsg) < 1e-6
    );
  });

  it('Demo D: loses lock outside ±Δf_L, stays unlocked between Δf_C and Δf_L, and reacquires inside ±Δf_C', () => {
    const demoD = PLL_EXPERIMENTS.find((e) => e.id === 'pll-demo-d')!;
    const res = runPllFmThresholdLab(
      reconcilePllFmCoupling({ ...createDefaultPllFmConfig(), ...demoD.patch }, 'kf')
    );
    assert.ok(res.metrics.captureRangeHz < res.metrics.lockRangeHz);
    assert.ok(res.metrics.cycleSlipCount >= 1, 'Excursion outside Lock Range must trigger cycle slips');
    assert.equal(res.metrics.stage3MidLocked, false, 'Phase 3 between Δf_C and Δf_L must remain unlocked');
    assert.equal(res.metrics.stage4ReacquiredLocked, true, 'Phase 4 inside Δf_C must reacquire lock');
  });
});
