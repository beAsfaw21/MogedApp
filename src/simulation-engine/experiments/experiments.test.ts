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

test('Satellite link engine models Friis FSPL, FM/PM constant envelope, C/N0, delay, and Doppler', () => {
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

  const pmLink = runSatelliteLinkSimulation({ ...defaults, modulation: 'pm', fmBeta: 2.0 });
  assert.ok(Number.isFinite(pmLink.postDetectionSnrDb));
  assert.ok(pmLink.occupiedBandwidthKhz > 0);
  assert.ok(sBandFm.cn0DbHz > 40);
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

test('Optical fiber engine applies chromatic dispersion and recovers analog envelope via LTI CD compensation', () => {
  const defaults = APPLICATION_EXPERIMENT_REGISTRY['optical-fiber'].defaultParams;
  const withCdc = runOpticalFiberSimulation({ ...defaults, modulation: 'analog-fm' });
  const withoutCdc = runOpticalFiberSimulation({
    ...defaults,
    modulation: 'analog-fm',
    cdCompensationEnabled: false,
  });

  assert.ok(
    withoutCdc.evmPct > withCdc.evmPct + 10,
    'Disabling chromatic dispersion compensation must increase envelope EVM substantially'
  );
  assert.ok(withCdc.outputSnrDb > withoutCdc.outputSnrDb);

  const amMode = runOpticalFiberSimulation({ ...defaults, modulation: 'analog-am' });
  assert.ok(Number.isFinite(amMode.outputSnrDb));

  const shortSpan = runOpticalFiberSimulation({ ...defaults, fiberLengthKm: 20 });
  const longSpan = runOpticalFiberSimulation({ ...defaults, fiberLengthKm: 140 });
  assert.ok(
    shortSpan.osnrDb > longSpan.osnrDb + 15,
    'Longer fiber span attenuation must degrade EDFA OSNR'
  );
});

test('Phased MIMO engine computes ULA beam gain, pointing penalty, multipath response, and LTI equalization', () => {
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
  assert.ok(misaligned.effectiveSnrDb < aligned16.effectiveSnrDb);

  const unequalized = runWirelessMimoSimulation({
    ...defaults,
    delaySpreadNs: 280,
    channelEqualizerEnabled: false,
  });
  const equalized = runWirelessMimoSimulation({
    ...defaults,
    delaySpreadNs: 280,
    channelEqualizerEnabled: true,
  });
  assert.ok(
    equalized.distortionPct < unequalized.distortionPct,
    'LTI channel equalization must lower waveform distortion under multipath'
  );
  assert.ok(equalized.channelFrequencyResponse.length > 0);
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

test('SDR engine computes quadrature I/Q imbalance IRR and LTI FIR filter cutoff response', () => {
  const defaults = APPLICATION_EXPERIMENT_REGISTRY.sdr.defaultParams;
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

  const wideFilter = runSdrPlatformSimulation({ ...defaults, lpfCutoffRatio: 0.42 });
  const narrowFilter = runSdrPlatformSimulation({ ...defaults, lpfCutoffRatio: 0.14 });
  assert.ok(wideFilter.lpfCutoffHz > narrowFilter.lpfCutoffHz);
  assert.ok(Number.isFinite(balanced.outputSnrDb));

  for (const mod of ['ssb-usb', 'am', 'dsb-sc', 'fm'] as const) {
    const out = runSdrPlatformSimulation({ ...defaults, modulation: mod });
    assert.ok(out.spectrumDb.length > 0);
    assert.ok(out.filterResponseDb.length > 0);
  }
});

test('Analog experiment engines compute satellite delay/Doppler, optical nonlinearity warning, MIMO path loss, Aviation AM, and Radar grating lobes', () => {
  // Satellite: FM deviation Carson BW, delay, signed Doppler
  const satDef = APPLICATION_EXPERIMENT_REGISTRY['satellite-telemetry'].defaultParams;
  const satApproaching = runSatelliteLinkSimulation({
    ...satDef,
    fmBeta: 1.5,
    radialVelocityKms: 4.5,
  });
  const satReceding = runSatelliteLinkSimulation({
    ...satDef,
    fmBeta: 4.0,
    radialVelocityKms: -4.5,
  });
  assert.ok(satReceding.occupiedBandwidthKhz > satApproaching.occupiedBandwidthKhz);
  assert.ok(satApproaching.propagationDelayMs > 0);
  assert.ok(satApproaching.dopplerShiftKhz > 0 && satReceding.dopplerShiftKhz < 0);

  // Optical: launch power and nonlinear Kerr warning
  const optDef = APPLICATION_EXPERIMENT_REGISTRY['optical-fiber'].defaultParams;
  const optLinear = runOpticalFiberSimulation({ ...optDef, launchPowerDbm: 0 });
  const optNonlinear = runOpticalFiberSimulation({ ...optDef, launchPowerDbm: 6 });
  assert.equal(optLinear.nonlinearPenaltyWarning, null);
  assert.ok(optNonlinear.nonlinearPenaltyWarning !== null);
  assert.ok(optNonlinear.osnrDb > optLinear.osnrDb);

  // MIMO: distance + NLOS penalty + Shannon capacity
  const mimoDef = APPLICATION_EXPERIMENT_REGISTRY['massive-mimo'].defaultParams;
  const mimoLos = runWirelessMimoSimulation({ ...mimoDef, userDistanceM: 100, channelCondition: 'los' });
  const mimoNlos = runWirelessMimoSimulation({ ...mimoDef, userDistanceM: 300, channelCondition: 'nlos-blocked' });
  assert.ok(mimoNlos.effectiveSnrDb < mimoLos.effectiveSnrDb - 15);
  assert.ok(mimoLos.shannonBoundBpsHz > 0 && mimoLos.channelCapacityMbps > mimoNlos.channelCapacityMbps);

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
