import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeFirstFresnelRadiusM,
  computeFsplDb,
  createDefaultRadioLinkConfig,
  runRadioLinkBudgetLab,
} from './radioLinkBudgetLab';

test('FSPL matches 32.44 + 20 log10(d_km) + 20 log10(f_MHz) = 92.45 + 20 log10(d_km) + 20 log10(f_GHz) and Friis Pr', () => {
  // 10 km at 2.4 GHz (2400 MHz) => 32.4478 + 20 + 67.6042 = 120.052 dB
  const fspl = computeFsplDb(10, 2.4);
  const formulaMhz = 32.44 + 20 * Math.log10(10) + 20 * Math.log10(2400);
  const formulaGhz = 92.45 + 20 * Math.log10(10) + 20 * Math.log10(2.4);

  assert.ok(Math.abs(fspl - formulaMhz) < 0.02);
  assert.ok(Math.abs(fspl - formulaGhz) < 0.02);

  // Doubling distance adds +6.0206 dB
  const fsplDoubleDist = computeFsplDb(20, 2.4);
  assert.ok(Math.abs(fsplDoubleDist - fspl - 6.0206) < 0.01);

  const res = runRadioLinkBudgetLab({
    ...createDefaultRadioLinkConfig(),
    txPowerDbm: 20,
    txGainDbi: 10,
    rxGainDbi: 15,
    distanceKm: 10,
    freqGhz: 2.4,
  });

  const expectedPr = 20 + 10 + 15 - fspl;
  assert.ok(Math.abs(res.receivedPowerDbm - expectedPr) < 1e-6);
});

test('First Fresnel Zone radius r1 = sqrt(lambda * d1 * d2 / (d1 + d2)) and 60% clearance rule', () => {
  const cfg = createDefaultRadioLinkConfig();
  cfg.freqGhz = 2.4;
  cfg.distanceKm = 10;
  cfg.txHeightM = 45;
  cfg.rxHeightM = 45;
  cfg.obstacleFraction = 0.5;
  cfg.obstacleHeightM = 10; // well below 0.6 r1 clearance

  const clearRes = runRadioLinkBudgetLab(cfg);
  const lambda = 299792458 / (2.4 * 1e9);
  const expectedR1 = computeFirstFresnelRadiusM(lambda, 5000, 5000);
  assert.ok(Math.abs(clearRes.fresnelR1AtObsM - expectedR1) < 1e-6);
  assert.ok(clearRes.fresnelR1AtObsM >= clearRes.fresnelR1MaxMidpointM - 1e-6);
  assert.ok(clearRes.fresnel60Cleared);

  // Raise obstacle inside 60% Fresnel zone boundary while still below LOS
  const intrudedRes = runRadioLinkBudgetLab({
    ...cfg,
    obstacleHeightM: Math.round(clearRes.losHeightAtObsM - 0.3 * clearRes.fresnelR1AtObsM),
  });
  assert.equal(intrudedRes.fresnel60Cleared, false);
  assert.ok(intrudedRes.clearanceMeters > 0);
  assert.ok(intrudedRes.clearancePct < 60);
});
