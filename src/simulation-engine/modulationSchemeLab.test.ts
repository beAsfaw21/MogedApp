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

  it('models AM channel attenuation, coherent LO phase/frequency error, and noncoherent envelope immunity consistently', () => {
    // 1. Noncoherent envelope AM must ignore coherent LO phase/frequency mismatch
    const envBase = runModulationSchemeLab({
      ...createDefaultSchemeLabConfig('am'),
      demodulator: 'envelope-detector',
      awgnEnabled: true,
      channelSnrDb: 20,
      phaseErrorEnabled: false,
      freqErrorEnabled: false,
    });
    const envWithLoOffsets = runModulationSchemeLab({
      ...createDefaultSchemeLabConfig('am'),
      demodulator: 'envelope-detector',
      awgnEnabled: true,
      channelSnrDb: 20,
      phaseErrorEnabled: true,
      phaseErrorDeg: 85,
      freqErrorEnabled: true,
      freqErrorHz: 15,
    });
    assert.ok(
      Math.abs(envBase.metrics.outputSnrDb - envWithLoOffsets.metrics.outputSnrDb) < 0.05,
      'Noncoherent envelope detection must not artificially apply LO phase/freq errors'
    );

    // 2. Coherent DSB-SC suffers cos(phi) amplitude loss under phase error and severe distortion under freq error
    const dsbBase = runModulationSchemeLab({
      ...createDefaultSchemeLabConfig('dsb-sc'),
      awgnEnabled: true,
      channelSnrDb: 22,
      phaseErrorEnabled: false,
      freqErrorEnabled: false,
    });
    const dsbPhase60 = runModulationSchemeLab({
      ...createDefaultSchemeLabConfig('dsb-sc'),
      awgnEnabled: true,
      channelSnrDb: 22,
      phaseErrorEnabled: true,
      phaseErrorDeg: 60,
    });
    assert.ok(
      Math.abs(dsbPhase60.metrics.recoveredAmplitudeV - 0.5 * dsbBase.metrics.recoveredAmplitudeV) < 0.08
    );
    assert.ok(dsbPhase60.metrics.outputSnrDb < dsbBase.metrics.outputSnrDb - 3.5);

    const dsbFreqErr = runModulationSchemeLab({
      ...createDefaultSchemeLabConfig('dsb-sc'),
      awgnEnabled: true,
      channelSnrDb: 22,
      freqErrorEnabled: true,
      freqErrorHz: 8,
    });
    assert.ok(dsbFreqErr.metrics.recoveryCorrelation < 0.5);
    assert.ok(dsbFreqErr.metrics.outputSnrDb < dsbBase.metrics.outputSnrDb - 10);

    // 3. Channel attenuation scales Rx power by 10^(-A/10) without degrading SNR when signal & channel noise scale equally
    const dsbAtten6 = runModulationSchemeLab({
      ...createDefaultSchemeLabConfig('dsb-sc'),
      awgnEnabled: true,
      channelSnrDb: 22,
      channelAttenuationDb: 6,
    });
    assert.ok(
      Math.abs(dsbAtten6.metrics.rxPowerW / dsbBase.metrics.rxPowerW - Math.pow(10, -0.6)) < 0.02
    );
    assert.ok(
      Math.abs(dsbAtten6.metrics.outputSnrDb - dsbBase.metrics.outputSnrDb) < 0.25,
      'Equal attenuation on signal and channel noise must preserve Output SNR'
    );
  });

  it('generates conventional AM distinctly via Switch Modulator and Square-Law Modulator before BPF cleanup', () => {
    const peakAt = (freqs: readonly number[], mags: readonly number[], targetHz: number) => {
      let best = 0;
      for (let i = 0; i < freqs.length; i++) {
        if (Math.abs(freqs[i] - targetHz) <= 10 && mags[i] > best) {
          best = mags[i];
        }
      }
      return best;
    };

    const sw = runModulationSchemeLab({
      ...createDefaultSchemeLabConfig('am'),
      implementation: 'switch-modulator',
      carrierFreqHz: 1000,
      messageFreqHz: 40,
      amModIndex: 0.65,
    });
    const sq = runModulationSchemeLab({
      ...createDefaultSchemeLabConfig('am'),
      implementation: 'square-law',
      squareLawA1: 1.0,
      squareLawA2: 0.5,
      carrierFreqHz: 1000,
      messageFreqHz: 40,
      amModIndex: 0.65,
    });

    // Switch Modulator pre-BPF signal has 3fc ± fm sidebands and 4fc harmonic; Square-Law pre-BPF signal has 2fm & 2fc (no 3fc ± fm or 4fc)
    const swPre3fcUsb = peakAt(sw.probes['pre-mod'].spectrumFreqsHz, sw.probes['pre-mod'].spectrumMagLinear, 3040);
    const swPre4fc = peakAt(sw.probes['pre-mod'].spectrumFreqsHz, sw.probes['pre-mod'].spectrumMagLinear, 4000);
    const sqPre3fcUsb = peakAt(sq.probes['pre-mod'].spectrumFreqsHz, sq.probes['pre-mod'].spectrumMagLinear, 3040);
    const sqPre4fc = peakAt(sq.probes['pre-mod'].spectrumFreqsHz, sq.probes['pre-mod'].spectrumMagLinear, 4000);
    const sqPre2fm = peakAt(sq.probes['pre-mod'].spectrumFreqsHz, sq.probes['pre-mod'].spectrumMagLinear, 80);
    const sqPre2fc = peakAt(sq.probes['pre-mod'].spectrumFreqsHz, sq.probes['pre-mod'].spectrumMagLinear, 2000);

    assert.ok(swPre3fcUsb > 0.04, `Switch modulator pre-BPF should produce 3fc + fm sideband, got ${swPre3fcUsb}`);
    assert.ok(swPre4fc > 0.03, `Switch modulator pre-BPF should produce 4fc harmonic, got ${swPre4fc}`);
    assert.ok(sqPre3fcUsb < 0.005, `Square-law pre-BPF should not produce 3fc + fm sideband, got ${sqPre3fcUsb}`);
    assert.ok(sqPre4fc < 0.005, `Square-law pre-BPF should not produce 4fc harmonic, got ${sqPre4fc}`);
    assert.ok(sqPre2fm > 0.05, `Square-law pre-BPF should produce 2fm harmonic, got ${sqPre2fm}`);
    assert.ok(sqPre2fc > 0.5, `Square-law pre-BPF should produce 2fc harmonic, got ${sqPre2fc}`);

    // After bandpass filtering around fc, both suppress out-of-band harmonics and yield consistent AM output
    const swOut3fc = peakAt(sw.probes.modulated.spectrumFreqsHz, sw.probes.modulated.spectrumMagLinear, 3000);
    const sqOut2fc = peakAt(sq.probes.modulated.spectrumFreqsHz, sq.probes.modulated.spectrumMagLinear, 2000);
    assert.ok(swOut3fc < 0.01);
    assert.ok(sqOut2fc < 0.01);

    let maxDiff = 0;
    for (let i = 0; i < sw.modulated.length; i++) {
      const diff = Math.abs(sw.modulated[i] - sq.modulated[i]);
      if (diff > maxDiff) maxDiff = diff;
    }
    assert.ok(maxDiff < 1e-4, `Filtered AM outputs should be consistent, maxDiff=${maxDiff}`);
    assert.ok(sw.metrics.recoveryCorrelation > 0.96);
    assert.ok(sq.metrics.recoveryCorrelation > 0.96);
  });
});

