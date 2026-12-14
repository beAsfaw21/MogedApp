import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeFsplDb,
  convertDbmToUnit,
  convertTxPowerToDbm,
  createDefaultRadioLinkConfig,
  ENGINEERING_CHALLENGES,
  runRadioLinkBudgetLab,
} from './radioLinkBudgetLab';

test('Unit conversions and FSPL match canonical 92.45 + 20 log10(R_km) + 20 log10(f_GHz) formula', () => {
  assert.ok(Math.abs(convertTxPowerToDbm(1, 'W') - 30) < 1e-6);
  assert.ok(Math.abs(convertTxPowerToDbm(100, 'mW') - 20) < 1e-6);
  assert.ok(Math.abs(convertDbmToUnit(30, 'W') - 1) < 1e-6);

  // 10 km at 2.4 GHz => 92.45 + 20 + 7.604 = 120.05 dB
  const fspl = computeFsplDb(10, 2.4);
  assert.ok(Math.abs(fspl - 120.05) < 0.08, `Expected ~120.05 dB, got ${fspl}`);
});

test('Fresnel zone clearance and 4/3-Earth bulge trigger knife-edge diffraction loss when obstructed', () => {
  const cfg = createDefaultRadioLinkConfig();
  cfg.freqGhz = 2.4;
  cfg.distanceKm = 10;
  cfg.txHeightM = 45;
  cfg.rxHeightM = 45;
  cfg.obstacleFraction = 0.5;
  cfg.obstacleHeightM = 10; // low obstacle => full >60% clearance

  const clearRes = runRadioLinkBudgetLab(cfg);
  assert.ok(clearRes.fresnel60Cleared);
  assert.equal(clearRes.diffractionLossDb, 0);

  // Raise obstacle into the 1st Fresnel zone
  const blockedRes = runRadioLinkBudgetLab({
    ...cfg,
    obstacleHeightM: 44, // intersects LOS + bulge
  });
  assert.equal(blockedRes.fresnel60Cleared, false);
  assert.ok(
    blockedRes.diffractionLossDb > 6.0,
    `Expected >6 dB diffraction loss when LOS is grazed/blocked, got ${blockedRes.diffractionLossDb}`
  );
  assert.ok(blockedRes.avgRslDbm < clearRes.avgRslDbm - 6);
});

test('All five propagation models compute distinct average vs instantaneous curves', () => {
  const base = createDefaultRadioLinkConfig();
  const freeSpace = runRadioLinkBudgetLab({ ...base, propagationModel: 'free-space' });
  const logDist = runRadioLinkBudgetLab({
    ...base,
    propagationModel: 'log-distance',
    pathLossExponent: 3.4,
  });
  const twoRay = runRadioLinkBudgetLab({
    ...base,
    propagationModel: 'two-ray',
    txHeightM: 12,
    rxHeightM: 4,
  });
  const rayleigh = runRadioLinkBudgetLab({ ...base, propagationModel: 'rayleigh' });
  const rician = runRadioLinkBudgetLab({ ...base, propagationModel: 'rician', ricianKDb: 9 });

  assert.ok(logDist.modelAvgPathLossDb > freeSpace.modelAvgPathLossDb + 15);
  assert.ok(twoRay.distanceCurve.some((p) => Math.abs(p.instRslDbm - p.avgRslDbm) > 0.5));
  assert.ok(rayleigh.distanceCurve.some((p) => Math.abs(p.instRslDbm - p.avgRslDbm) > 2));
  assert.ok(rician.distanceCurve.some((p) => Math.abs(p.instRslDbm - p.avgRslDbm) > 0.5));
});

test('Engineering Design Challenge evaluates tower height and antenna gain requirements accurately', () => {
  const ch1 = ENGINEERING_CHALLENGES[0]; // 12 km 2.4 GHz, 38 m ridge, >=15 dB margin, <=30 dBm
  const failing = runRadioLinkBudgetLab({
    ...createDefaultRadioLinkConfig(),
    activeChallengeId: ch1.id,
    freqGhz: ch1.freqGhz,
    distanceKm: ch1.distanceKm,
    obstacleFraction: ch1.obstacleFraction,
    obstacleHeightM: ch1.obstacleHeightM,
    txHeightM: 35,
    rxHeightM: 35,
    txPowerDbm: 20,
    txGainDbi: 6,
    rxGainDbi: 6,
  });
  assert.equal(failing.challengeStatus.passed, false);

  const passing = runRadioLinkBudgetLab({
    ...createDefaultRadioLinkConfig(),
    activeChallengeId: ch1.id,
    freqGhz: ch1.freqGhz,
    distanceKm: ch1.distanceKm,
    obstacleFraction: ch1.obstacleFraction,
    obstacleHeightM: ch1.obstacleHeightM,
    txHeightM: 58,
    rxHeightM: 58,
    txPowerDbm: 28,
    txGainDbi: 22,
    rxGainDbi: 22,
  });
  assert.equal(passing.challengeStatus.passed, true);
});
