import test from 'node:test';
import assert from 'node:assert/strict';
import { besselJ } from './modulation';
import {
  BETA_SWEEP_PRESETS,
  createDefaultBesselCarsonConfig,
  runBesselCarsonLab,
} from './besselCarsonLab';

test('besselJ satisfies Parseval power identity across modulation index sweep presets', () => {
  for (const beta of BETA_SWEEP_PRESETS) {
    let sum = besselJ(0, beta) ** 2;
    for (let n = 1; n <= 40; n++) {
      sum += 2 * besselJ(n, beta) ** 2;
    }
    assert.ok(
      Math.abs(sum - 1) < 1e-10,
      `Parseval power sum failed at beta=${beta}: got ${sum}`
    );
  }

  // First J0 carrier null occurs at beta ≈ 2.4048
  assert.ok(Math.abs(besselJ(0, 2.405)) < 0.001);
});

test('runBesselCarsonLab computes exact Carson bandwidth, power inside/outside B_spec, and FM vs PM comparison', () => {
  const cfg = createDefaultBesselCarsonConfig();
  cfg.beta = 5.0; // Broadcast FM example: fm = 5 kHz -> deltaF = 25 kHz, Carson BT = 60 kHz
  cfg.messageFreqHz = 5000;
  cfg.carrierAmpV = 1.0;
  cfg.loadResistanceOhm = 1.0;
  cfg.specifiedBandwidthHz = 60000;
  cfg.couplingMode = 'synchronized';

  const res = runBesselCarsonLab(cfg);

  assert.equal(res.fm.totalPowerW, 0.5);
  assert.equal(res.pm.totalPowerW, 0.5);
  assert.equal(res.fm.carsonBandwidthHz, 60000);
  assert.equal(res.pm.carsonBandwidthHz, 60000);

  // At beta = 5, Carson BW captures ~99.33% of total power
  assert.ok(res.fm.carsonPowerPct > 99 && res.fm.carsonPowerPct < 99.6);
  assert.ok(Math.abs(res.fm.powerInsideW + res.fm.powerOutsideW - res.fm.totalPowerW) < 1e-12);
  assert.equal(res.fm.powerInsidePct, res.fm.carsonPowerPct);

  // Under synchronized beta_FM = deltaPhi_PM, FM and PM have matching sideband magnitudes and power
  assert.equal(res.fm.significantMaxOrder, res.pm.significantMaxOrder);
  assert.equal(res.fm.powerInsideW, res.pm.powerInsideW);

  // Under fixed-sensitivity mode, doubling messageFreqHz halves FM beta while keeping PM deltaPhi fixed
  const fixedCfg = {
    ...cfg,
    couplingMode: 'fixed-sensitivity' as const,
    referenceFmHz: 5000,
    messageFreqHz: 10000,
  };
  const fixedRes = runBesselCarsonLab(fixedCfg);
  assert.equal(fixedRes.fm.peakFreqDeviationHz, 25000);
  assert.equal(fixedRes.fm.modIndex, 2.5);
  assert.equal(fixedRes.pm.modIndex, 5.0);
  assert.equal(fixedRes.pm.peakFreqDeviationHz, 50000);
});
