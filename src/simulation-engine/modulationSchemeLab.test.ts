import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createDefaultSchemeLabConfig,
  runModulationSchemeLab,
  SCHEME_ORDER,
  switchSchemeConfig,
} from './modulationSchemeLab';

describe('modulationSchemeLab', () => {
  it('simulates all six modulation schemes cleanly with finite samples and strong default recovery', () => {
    for (const scheme of SCHEME_ORDER) {
      const cfg = createDefaultSchemeLabConfig(scheme);
      const res = runModulationSchemeLab(cfg);

      assert.equal(res.message.length, res.fftSize);
      assert.equal(res.modulated.length, res.fftSize);
      assert.equal(res.recovered.length, res.fftSize);
      assert.ok(res.blockDiagramNodes.length === 5, `${scheme} should have 5 block diagram nodes`);
      assert.ok(Number.isFinite(res.metrics.txPowerW) && res.metrics.txPowerW > 0);
      assert.ok(
        res.metrics.recoveryCorrelation > 0.9,
        `${scheme} expected correlation > 0.9, got ${res.metrics.recoveryCorrelation}`
      );
    }
  });

  it('demonstrates AM under-modulation, 100% modulation, overmodulation envelope failure, and coherent AM recovery', () => {
    const base = createDefaultSchemeLabConfig('am');

    const under = runModulationSchemeLab({ ...base, amModIndex: 0.5, demodulator: 'envelope-detector' });
    assert.equal(under.metrics.amRegime, 'under');
    assert.ok(under.metrics.recoveryCorrelation > 0.95);

    const critical = runModulationSchemeLab({ ...base, amModIndex: 1.0, demodulator: 'envelope-detector' });
    assert.equal(critical.metrics.amRegime, 'critical');
    assert.ok(critical.metrics.recoveryCorrelation > 0.92);

    const overEnv = runModulationSchemeLab({ ...base, amModIndex: 1.5, demodulator: 'envelope-detector' });
    assert.equal(overEnv.metrics.amRegime, 'over');
    assert.equal(overEnv.diagnosticTone, 'warning');
    assert.ok(
      overEnv.metrics.recoveryNrmsePct > 25,
      `Overmodulated AM envelope detector should suffer heavy distortion, got NRMSE=${overEnv.metrics.recoveryNrmsePct}`
    );

    const overCoh = runModulationSchemeLab({ ...base, amModIndex: 1.5, demodulator: 'coherent-detector' });
    assert.ok(
      overCoh.metrics.recoveryCorrelation > 0.97,
      `Coherent detector should recover overmodulated AM linearly, got corr=${overCoh.metrics.recoveryCorrelation}`
    );
  });

  it('suppresses carrier in DSB-SC and demonstrates quadrature null at 90 deg LO phase offset', () => {
    const base = createDefaultSchemeLabConfig('dsb-sc');
    const locked = runModulationSchemeLab(base);
    assert.ok(locked.metrics.carrierSuppressionDb > 25);
    assert.ok(locked.metrics.recoveryCorrelation > 0.98);

    const quadNull = runModulationSchemeLab({ ...base, loPhaseDeg: 90 });
    assert.ok(
      quadNull.metrics.recoveryGainRatio < 0.05,
      `90 deg LO phase error should collapse output, got gain=${quadNull.metrics.recoveryGainRatio}`
    );
  });

  it('suppresses unwanted sideband in SSB Filter and Phasing methods and swaps USB/LSB spectrum', () => {
    const phasingUsb = runModulationSchemeLab({
      ...createDefaultSchemeLabConfig('ssb'),
      implementation: 'phasing-method',
      ssbSideband: 'usb',
    });
    assert.ok(phasingUsb.metrics.unwantedSidebandSuppressionDb > 30);
    assert.ok(phasingUsb.metrics.recoveryCorrelation > 0.97);

    const filterLsb = runModulationSchemeLab({
      ...createDefaultSchemeLabConfig('ssb'),
      implementation: 'filter-method',
      ssbSideband: 'lsb',
    });
    assert.ok(filterLsb.metrics.unwantedSidebandSuppressionDb > 20);
    assert.ok(filterLsb.metrics.recoveryCorrelation > 0.95);
  });

  it('verifies WBFM Armstrong multiplier and PLL demodulator plus PM differentiator equivalence', () => {
    const wbfmCfg = switchSchemeConfig(createDefaultSchemeLabConfig('am'), 'wbfm');
    const wbfmPll = runModulationSchemeLab({
      ...wbfmCfg,
      implementation: 'armstrong-multiplier',
      demodulator: 'pll-fm-demod',
      pllLoopBwHz: 420,
    });
    assert.ok(wbfmPll.metrics.modulationIndexOrBeta >= 3.5);
    assert.ok(wbfmPll.metrics.besselOrders && wbfmPll.metrics.besselOrders.length >= 5);
    assert.ok(
      wbfmPll.metrics.recoveryCorrelation > 0.92,
      `WBFM PLL recovery correlation expected > 0.92, got ${wbfmPll.metrics.recoveryCorrelation}`
    );

    const pmDirect = runModulationSchemeLab({
      ...createDefaultSchemeLabConfig('pm'),
      implementation: 'direct-phase-mod',
      demodulator: 'phase-discriminator',
    });
    const pmDiffFm = runModulationSchemeLab({
      ...createDefaultSchemeLabConfig('pm'),
      implementation: 'differentiator-fm',
      demodulator: 'fm-integrator-demod',
    });
    assert.ok(pmDirect.metrics.recoveryCorrelation > 0.98);
    assert.ok(pmDiffFm.metrics.recoveryCorrelation > 0.95);
  });
});
