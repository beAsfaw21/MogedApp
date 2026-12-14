import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createDefaultEnergyPowerConfig,
  createDefaultSymmetryConfig,
  runEnergyPowerLab,
  runSymmetryDecompLab,
} from './energyPowerSymmetryLab';

test('Module A classifies rect and decaying exponential as energy signals with exact integrals', () => {
  // Rectangular pulse: E = A^2 * T, P = 0
  const rectCfg = createDefaultEnergyPowerConfig();
  rectCfg.signalType = 'rect';
  rectCfg.amplitude = 3.0;
  rectCfg.rectWidth = 2.0;
  rectCfg.obsHalfSpan = 4.0;
  const rectRes = runEnergyPowerLab(rectCfg);
  assert.equal(rectRes.classification, 'energy');
  assert.equal(rectRes.analyticEnergyInf, 18.0);
  assert.equal(rectRes.analyticPowerInf, 0);
  assert.ok(Math.abs(rectRes.windowNumericEnergy - 18.0) < 0.05);
  assert.ok(Math.abs(rectRes.windowAnalyticPower - 18.0 / 8.0) < 1e-9);

  // Decaying exponential: E = A^2 / (2a), P = 0
  const expCfg = createDefaultEnergyPowerConfig();
  expCfg.signalType = 'decay-exp';
  expCfg.amplitude = 2.0;
  expCfg.rateA = 0.5;
  expCfg.obsHalfSpan = 6.0;
  const expRes = runEnergyPowerLab(expCfg);
  assert.equal(expRes.classification, 'energy');
  assert.equal(expRes.analyticEnergyInf, 4.0);
  assert.equal(expRes.analyticPowerInf, 0);
  assert.ok(Math.abs(expRes.windowAnalyticEnergy - expRes.windowNumericEnergy) < 1e-3);
});

test('Module A classifies sinusoid as power signal and growing exponential as neither', () => {
  const sinCfg = createDefaultEnergyPowerConfig();
  sinCfg.signalType = 'sinusoid';
  sinCfg.amplitude = 2.0;
  sinCfg.freqHz = 1.0;
  sinCfg.obsHalfSpan = 4.0;
  const sinRes = runEnergyPowerLab(sinCfg);
  assert.equal(sinRes.classification, 'power');
  assert.equal(sinRes.analyticEnergyInf, null);
  assert.equal(sinRes.analyticPowerInf, 2.0);
  assert.ok(Math.abs(sinRes.windowNumericPower - 2.0) < 1e-3);

  const growCfg = createDefaultEnergyPowerConfig();
  growCfg.signalType = 'grow-exp';
  growCfg.amplitude = 1.0;
  growCfg.rateA = 0.5;
  growCfg.obsHalfSpan = 3.0;
  const growRes = runEnergyPowerLab(growCfg);
  assert.equal(growRes.classification, 'neither');
  assert.equal(growRes.analyticEnergyInf, null);
  assert.equal(growRes.analyticPowerInf, null);
  assert.ok(Math.abs(growRes.windowAnalyticEnergy - growRes.windowNumericEnergy) < 1e-2);
});

test('Module B enforces symmetry identities, special cases (cos/sin), reconstruction, and energy orthogonality', () => {
  // Pure cosine: xe = x, xo = 0
  const cosCfg = createDefaultSymmetryConfig();
  cosCfg.signalType = 'cos';
  cosCfg.shiftT0 = 0;
  const cosRes = runSymmetryDecompLab(cosCfg);
  assert.ok(cosRes.maxReconstructionError < 1e-12);
  assert.ok(cosRes.maxEvenSymmetryError < 1e-12);
  assert.ok(cosRes.samples.every((p) => Math.abs(p.xOdd) < 1e-12));

  // Pure sine: xe = 0, xo = x
  const sinCfg = createDefaultSymmetryConfig();
  sinCfg.signalType = 'sin';
  sinCfg.shiftT0 = 0;
  const sinRes = runSymmetryDecompLab(sinCfg);
  assert.ok(sinRes.maxReconstructionError < 1e-12);
  assert.ok(sinRes.maxOddSymmetryError < 1e-12);
  assert.ok(sinRes.samples.every((p) => Math.abs(p.xEven) < 1e-12));

  // Shifted rectangular pulse & custom combo: both even and odd nonzero, E_x = E_xe + E_xo
  for (const type of ['shifted-rect', 'custom-combo'] as const) {
    const cfg = createDefaultSymmetryConfig();
    cfg.signalType = type;
    const res = runSymmetryDecompLab(cfg);
    assert.ok(res.maxReconstructionError < 1e-12);
    assert.ok(res.maxEvenSymmetryError < 1e-12);
    assert.ok(res.maxOddSymmetryError < 1e-12);
    assert.ok(res.energyEven > 0.1 && res.energyOdd > 0.1);
    assert.ok(res.energyOrthogonalityDiff < 1e-9);
  }
});
