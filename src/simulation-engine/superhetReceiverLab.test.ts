import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDefaultSuperhetConfig,
  runSuperhetReceiverLab,
  SUPERHET_PRESETS,
} from './superhetReceiverLab';

test('Superheterodyne mixer generates both difference (f_IF) and sum (f_RF + f_LO) products', () => {
  const cfg = createDefaultSuperhetConfig();
  cfg.desiredRfKhz = 1000;
  cfg.tunedRfKhz = 1000;
  cfg.ifFreqKhz = 455;
  cfg.loSide = 'high-side';
  cfg.imageEnabled = false;
  cfg.adjacentEnabled = false;

  const res = runSuperhetReceiverLab(cfg);
  assert.equal(res.effectiveLoKhz, 1455);
  assert.equal(res.desiredMixedIfKhz, 455);
  assert.equal(res.sumProductKhz, 2455);
  assert.equal(res.imageFreqKhz, 1910);

  // Verify real FFT of mixer output contains strong peaks near 455 kHz and 2455 kHz
  const nearIf = res.spectrum.filter((p) => Math.abs(p.freqKhz - 455) < 40);
  const nearSum = res.spectrum.filter((p) => Math.abs(p.freqKhz - 2455) < 40);
  const maxIfDbm = Math.max(...nearIf.map((p) => p.mixerOutDbm));
  const maxSumDbm = Math.max(...nearSum.map((p) => p.mixerOutDbm));
  const noiseMid = res.spectrum.filter((p) => Math.abs(p.freqKhz - 1200) < 40);
  const midFloorDbm = Math.max(...noiseMid.map((p) => p.mixerOutDbm));

  assert.ok(maxIfDbm > midFloorDbm + 15, `Expected mixer IF peak (${maxIfDbm}) above floor (${midFloorDbm})`);
  assert.ok(maxSumDbm > midFloorDbm + 15, `Expected mixer sum peak (${maxSumDbm}) above floor (${midFloorDbm})`);
});

test('Image Frequency Experiment proves IF filter alone cannot reject image once mixed', () => {
  const expPatch = SUPERHET_PRESETS.find((p) => p.id === 'image-experiment')!.patch;
  const noPreselect = runSuperhetReceiverLab({
    ...createDefaultSuperhetConfig(),
    ...expPatch,
    rfPreselectorEnabled: false,
  });

  // Even with idealized 8th-order IF filter, image lands right at f_IF so IF rejection ~ 0 dB
  assert.ok(
    noPreselect.imageIfRejectionDb < 0.5,
    `Expected ~0 dB IF rejection at image frequency, got ${noPreselect.imageIfRejectionDb}`
  );
  assert.ok(
    noPreselect.totalImageRejectionRatioDb < 1.0,
    `Expected <1 dB total IRR without preselector, got ${noPreselect.totalImageRejectionRatioDb}`
  );
  assert.ok(
    noPreselect.imageLeakageRatio > 1.0,
    `Expected severe image bleed-through without preselector, got ${noPreselect.imageLeakageRatio}`
  );

  // Now enable selective RF preselector: IRR surges and baseband fidelity recovers
  const withPreselect = runSuperhetReceiverLab({
    ...createDefaultSuperhetConfig(),
    ...expPatch,
    rfPreselectorEnabled: true,
    rfFilterOrder: 4,
    rfFilterBwKhz: 140,
  });
  assert.ok(
    withPreselect.totalImageRejectionRatioDb > 40,
    `Expected >40 dB IRR with preselector enabled, got ${withPreselect.totalImageRejectionRatioDb}`
  );
  assert.ok(
    withPreselect.messageCorrelation > 0.9,
    `Expected clean recovery (>0.9), got ${withPreselect.messageCorrelation}`
  );
});

test('AGC attenuates chain gain on strong RF signals to prevent saturation', () => {
  const agcPatch = SUPERHET_PRESETS.find((p) => p.id === 'agc-fading')!.patch;
  const agcOn = runSuperhetReceiverLab({
    ...createDefaultSuperhetConfig(),
    ...agcPatch,
    agcEnabled: true,
  });
  const agcOff = runSuperhetReceiverLab({
    ...createDefaultSuperhetConfig(),
    ...agcPatch,
    agcEnabled: false,
  });

  assert.equal(agcOn.agcActive, true);
  assert.ok(agcOn.agcAttenuationDb > 20, `Expected >20 dB AGC backoff, got ${agcOn.agcAttenuationDb}`);
  assert.ok(
    agcOn.messageCorrelation > agcOff.messageCorrelation,
    `Expected AGC ON correlation (${agcOn.messageCorrelation}) > AGC OFF (${agcOff.messageCorrelation})`
  );
});

test('10.7 MHz FM broadcast preset calculates exact low/high tuning ratios, Friis NF, and SFDR', () => {
  const fmPatch = SUPERHET_PRESETS.find((p) => p.id === 'fm-10_7mhz')!.patch;
  const fmRes = runSuperhetReceiverLab({
    ...createDefaultSuperhetConfig(),
    ...fmPatch,
  });

  assert.equal(fmRes.effectiveLoKhz, 98500 + 10700);
  assert.equal(fmRes.imageFreqKhz, 98500 + 21400);
  assert.ok(fmRes.cascadedNfDb > fmRes.config.rfAmpNfDb && fmRes.cascadedNfDb < 8);
  assert.ok(fmRes.sfdrDb > 40);
  assert.ok(fmRes.loTuningRatioHigh < fmRes.loTuningRatioLow);
  assert.ok(fmRes.messageCorrelation > 0.93);
});
