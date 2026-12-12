import assert from 'node:assert/strict';
import test from 'node:test';
import { engineeringApplications } from '../../content/applications';
import {
  ALL_EXPERIMENT_DEFINITIONS,
  APPLICATION_EXPERIMENT_REGISTRY,
  getExperimentByApplicationId,
  isValidExperimentId,
} from '../../content/experiments/experimentRegistry';
import { runBroadcastRadioSimulation } from './broadcastRadioEngine';
import { runOpticalFiberSimulation } from './opticalFiberEngine';
import { runRadarPulseDopplerSimulation } from './radarPulseDopplerEngine';
import { runSatelliteLinkSimulation } from './satelliteLinkEngine';
import { runSdrPlatformSimulation } from './sdrPlatformEngine';
import { runWirelessMimoSimulation } from './wirelessMimoEngine';

test('Experiment registry maps all 6 engineering applications cleanly', () => {
  assert.equal(engineeringApplications.length, 6);
  assert.equal(ALL_EXPERIMENT_DEFINITIONS.length, 6);

  const seenIds = new Set<string>();
  for (const app of engineeringApplications) {
    assert.ok(app.experimentId, `Missing experimentId on ${app.id}`);
    assert.ok(isValidExperimentId(app.experimentId), `Invalid experimentId ${app.experimentId}`);
    assert.ok(!seenIds.has(app.experimentId), `Duplicate experimentId ${app.experimentId}`);
    seenIds.add(app.experimentId);

    const byApp = getExperimentByApplicationId(app.id);
    assert.ok(byApp, `Registry lookup failed for applicationId ${app.id}`);
    assert.equal(byApp.experimentId, app.experimentId);
    assert.ok(byApp.guidedSteps.length >= 3);
    assert.ok(byApp.assumptions.length >= 2);
  }

  assert.equal(isValidExperimentId('unknown-module'), false);
  assert.equal(isValidExperimentId(null), false);
});

test('Satellite link engine models Friis FSPL, FM gain, and digital BPSK/QPSK BER', () => {
  const defaults = APPLICATION_EXPERIMENT_REGISTRY['satellite-telemetry'].defaultParams;
  const sBandFm = runSatelliteLinkSimulation(defaults);
  const kaBandFm = runSatelliteLinkSimulation({
    ...defaults,
    band: 'ka-band',
    carrierFreqGHz: 26.5,
  });

  assert.ok(
    kaBandFm.fsplDb > sBandFm.fsplDb + 18,
    'Ka-band FSPL must exceed S-band FSPL by >18 dB at equal slant range'
  );
  assert.ok(
    sBandFm.postDetectionSnrDb > sBandFm.preDetectionSnrDb,
    'Wideband FM should provide post-detection SNR gain above threshold'
  );
  assert.equal(sBandFm.digitalBer, null);

  const qpsk = runSatelliteLinkSimulation({ ...defaults, modulation: 'qpsk' });
  const stressedBpsk = runSatelliteLinkSimulation({
    ...defaults,
    band: 'ka-band',
    carrierFreqGHz: 26.5,
    modulation: 'bpsk',
    slantRangeKm: 36000,
    rxAntennaGainDbi: 38,
  });
  assert.ok(qpsk.digitalBer !== null && Number.isFinite(qpsk.digitalBer));
  assert.ok(stressedBpsk.digitalBer !== null && stressedBpsk.digitalBer > 0.01 && stressedBpsk.digitalBer < 0.5);
});

test('Radar engine compresses LFM chirp range resolution and extracts signed Doppler shift', () => {
  const defaults = APPLICATION_EXPERIMENT_REGISTRY['pulse-doppler-radar'].defaultParams;
  const compressed = runRadarPulseDopplerSimulation(defaults);
  const uncompressed = runRadarPulseDopplerSimulation({
    ...defaults,
    pulseCompressionEnabled: false,
  });

  assert.ok(
    compressed.effectiveRangeResM < uncompressed.uncompressedRangeResM * 0.05,
    'LFM pulse compression must drastically improve range resolution'
  );
  assert.ok(
    Math.abs(compressed.estimatedRangeKm - defaults.targetRangeKm) < 1.0,
    'Matched filter peak should locate target within 1 km'
  );
  assert.ok(compressed.compressionGainDb > 15);
  assert.ok(compressed.dopplerShiftHz > 0);

  const receding = runRadarPulseDopplerSimulation({
    ...defaults,
    targetVelocityMps: -200,
  });
  assert.ok(receding.dopplerShiftHz < 0, 'Negative radial velocity must produce negative Doppler shift');
});

test('Optical fiber engine applies chromatic dispersion and recovers constellation via DSP CDC', () => {
  const defaults = APPLICATION_EXPERIMENT_REGISTRY['optical-fiber'].defaultParams;
  const withCdc = runOpticalFiberSimulation({ ...defaults, modulation: '16qam' });
  const withoutCdc = runOpticalFiberSimulation({
    ...defaults,
    modulation: '16qam',
    cdCompensationEnabled: false,
  });

  assert.ok(
    withoutCdc.evmPct > withCdc.evmPct + 10,
    'Disabling chromatic dispersion compensation must increase EVM substantially'
  );

  const shortSpan = runOpticalFiberSimulation({ ...defaults, fiberLengthKm: 20 });
  const longSpan = runOpticalFiberSimulation({ ...defaults, fiberLengthKm: 140 });
  assert.ok(
    shortSpan.osnrDb > longSpan.osnrDb + 15,
    'Longer fiber span attenuation must degrade EDFA OSNR'
  );
});

test('Massive MIMO engine computes ULA beam gain, pointing penalty, and OFDM equalization', () => {
  const defaults = APPLICATION_EXPERIMENT_REGISTRY['massive-mimo'].defaultParams;
  const aligned16 = runWirelessMimoSimulation(defaults);
  const aligned64 = runWirelessMimoSimulation({ ...defaults, antennaCount: 64 });
  const misaligned = runWirelessMimoSimulation({
    ...defaults,
    steeringAngleDeg: -30,
    userAngleDeg: 30,
  });

  assert.ok(aligned64.beamGainDb > aligned16.beamGainDb + 4);
  assert.ok(misaligned.beamGainDb < aligned16.beamGainDb - 8);
  assert.ok(misaligned.measuredBer >= aligned16.measuredBer);

  const unequalized = runWirelessMimoSimulation({
    ...defaults,
    delaySpreadNs: 280,
    ofdmEqualizationEnabled: false,
  });
  const equalized = runWirelessMimoSimulation({
    ...defaults,
    delaySpreadNs: 280,
    ofdmEqualizationEnabled: true,
  });
  assert.ok(
    equalized.evmPct < unequalized.evmPct,
    '1-tap OFDM equalization must lower constellation EVM under multipath'
  );
});

test('Broadcast radio engine compares AM and FM at equal SNR and detects over-modulation', () => {
  const defaults = APPLICATION_EXPERIMENT_REGISTRY['radio-broadcasting'].defaultParams;
  const amRes = runBroadcastRadioSimulation(defaults);
  const fmRes = runBroadcastRadioSimulation({ ...defaults, mode: 'fm' });

  assert.equal(amRes.comparisonCounterpart.mode, 'fm');
  assert.equal(fmRes.comparisonCounterpart.mode, 'am');
  assert.ok(
    fmRes.activeResult.measurements.postDetectionSnrDb >
      amRes.activeResult.measurements.postDetectionSnrDb
  );

  const overMod = runBroadcastRadioSimulation({ ...defaults, amModulationIndex: 1.35 });
  assert.equal(overMod.activeResult.measurements.isOverModulated, true);
});

test('SDR engine computes ADC quantization SQNR and I/Q imbalance image rejection ratio', () => {
  const defaults = APPLICATION_EXPERIMENT_REGISTRY.sdr.defaultParams;
  const adc16 = runSdrPlatformSimulation({ ...defaults, adcBits: 16 });
  const adc4 = runSdrPlatformSimulation({ ...defaults, adcBits: 4 });

  assert.ok(adc16.measuredSqnrDb > adc4.measuredSqnrDb + 20);

  const balanced = runSdrPlatformSimulation(defaults);
  const imbalanced = runSdrPlatformSimulation({
    ...defaults,
    iqGainImbalancePct: 20,
    iqPhaseImbalanceDeg: 18,
  });
  assert.ok(
    imbalanced.imageRejectionRatioDb < balanced.imageRejectionRatioDb - 20,
    'I/Q gain/phase mismatch must degrade Image Rejection Ratio'
  );

  const aliased = runSdrPlatformSimulation({
    ...defaults,
    sampleRateKsps: 4096,
    toneFreqHz: 3200,
  });
  assert.equal(aliased.nyquistFreqHz, 2048);
  assert.equal(aliased.isAliased, true);
  assert.equal(aliased.apparentToneHz, 896);
  assert.equal(aliased.fftBinResolutionHz, 8);
});

test('Upgraded engines compute digital satellite Eb/N0, optical nonlinearity warning, MIMO path loss, Aviation AM, and Radar grating lobes', () => {
  // Satellite: Eb/N0, delay, Doppler
  const satDef = APPLICATION_EXPERIMENT_REGISTRY['satellite-telemetry'].defaultParams;
  const satLowRate = runSatelliteLinkSimulation({
    ...satDef,
    modulation: 'qpsk',
    dataRateKbps: 64,
    radialVelocityKms: 4.5,
  });
  const satHighRate = runSatelliteLinkSimulation({
    ...satDef,
    modulation: 'qpsk',
    dataRateKbps: 512,
    radialVelocityKms: -4.5,
  });
  assert.ok(satLowRate.ebNoDb > satHighRate.ebNoDb + 8.5, '8x data rate must reduce Eb/N0 by ~9 dB');
  assert.ok(satLowRate.propagationDelayMs > 0);
  assert.ok(satLowRate.dopplerShiftKhz > 0 && satHighRate.dopplerShiftKhz < 0);

  // Optical: launch power and nonlinear Kerr warning
  const optDef = APPLICATION_EXPERIMENT_REGISTRY['optical-fiber'].defaultParams;
  const optLinear = runOpticalFiberSimulation({ ...optDef, launchPowerDbm: 0 });
  const optNonlinear = runOpticalFiberSimulation({ ...optDef, launchPowerDbm: 6 });
  assert.equal(optLinear.nonlinearPenaltyWarning, null);
  assert.ok(optNonlinear.nonlinearPenaltyWarning !== null);
  assert.ok(optNonlinear.osnrDb > optLinear.osnrDb);

  // MIMO: distance + NLOS penalty + Shannon capacity upper bound
  const mimoDef = APPLICATION_EXPERIMENT_REGISTRY['massive-mimo'].defaultParams;
  const mimoLos = runWirelessMimoSimulation({ ...mimoDef, userDistanceM: 100, channelCondition: 'los' });
  const mimoNlos = runWirelessMimoSimulation({ ...mimoDef, userDistanceM: 300, channelCondition: 'nlos-blocked' });
  assert.ok(mimoNlos.effectiveSnrDb < mimoLos.effectiveSnrDb - 15);
  assert.ok(mimoLos.shannonBoundBpsHz >= mimoLos.spectralEfficiencyBpsHz);

  // Broadcast: Aviation VHF AM service mode
  const bcDef = APPLICATION_EXPERIMENT_REGISTRY['radio-broadcasting'].defaultParams;
  const bcAv = runBroadcastRadioSimulation({ ...bcDef, mode: 'am', amService: 'vhf-aviation' });
  assert.equal(bcAv.amService, 'vhf-aviation');
  assert.ok(bcAv.stationLabel.includes('Aviation VHF AM'));
  assert.equal(bcAv.occupiedBandwidthKhz, 8.33);

  // Radar: ULA grating lobe at d/lambda = 0.9 steered to 45 deg, plus range folding
  const radDef = APPLICATION_EXPERIMENT_REGISTRY['pulse-doppler-radar'].defaultParams;
  const radGrating = runRadarPulseDopplerSimulation({
    ...radDef,
    elementSpacingLambda: 0.9,
    steeringAngleDeg: 45,
    prfKhz: 12,
    targetRangeKm: 18,
  });
  assert.equal(radGrating.hasGratingLobe, true);
  assert.ok(radGrating.gratingLobeAngleDeg !== null);
  assert.equal(radGrating.isRangeAmbiguous, true);
  assert.ok(radGrating.apparentRangeKm < radGrating.unambiguousRangeKm);
});
