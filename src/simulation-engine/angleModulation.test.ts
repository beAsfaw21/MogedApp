import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultAngleLabConfig, runAngleModulationLab } from './angleModulation';

test('FM and PM run under strictly identical signal, carrier, sampling, load, and noise conditions', () => {
  const cfg = createDefaultAngleLabConfig();
  cfg.carrierFreqHz = 1800; // manual higher carrier frequency triggers scaled sampling
  cfg.fmBeta = 3.0;
  cfg.pmDeviationRad = 3.0;
  cfg.messageFreqHz = 40;

  const res = runAngleModulationLab(cfg);

  assert.equal(res.fmSimConfig.sampleRateHz, res.pmSimConfig.sampleRateHz);
  assert.equal(res.fmSimConfig.sampleCount, res.pmSimConfig.sampleCount);
  assert.ok(res.nyquistLimitHz > cfg.carrierFreqHz + res.fmResult.measurements.carsonBandwidthHz / 2);
  assert.equal(res.freqResolutionHz, res.effectiveSampleRateHz / res.effectiveSampleCount);

  // Constant-envelope angle modulation power matches Ac^2 / (2R) within 1%
  const fmPowerErr = Math.abs(res.fmResult.measurements.txPowerW - 0.5);
  const pmPowerErr = Math.abs(res.pmResult.measurements.txPowerW - 0.5);
  assert.ok(fmPowerErr < 0.01, `FM power error too high: ${fmPowerErr}`);
  assert.ok(pmPowerErr < 0.01, `PM power error too high: ${pmPowerErr}`);

  // All 4 non-SNR breakdowns exist with complete side-by-side FM/PM fields
  assert.equal(res.breakdowns.length, 4);
  assert.equal(
    res.breakdowns.some((b) => (b.id as string) === 'snr'),
    false
  );
  for (const b of res.breakdowns) {
    assert.ok(b.measurementName.length > 0);
    assert.ok(b.equationLatex.length > 0);
    assert.ok(b.fmEquationLatex.length > 0);
    assert.ok(b.pmEquationLatex.length > 0);
    assert.ok(b.variables.length >= 3);
    assert.ok(b.liveValuesUsed.length >= 3);
    assert.ok(b.substitutionLatex.length > 0);
    assert.ok(b.fmSubstitutionLatex.length > 0);
    assert.ok(b.pmSubstitutionLatex.length > 0);
    assert.ok(b.activeResultText.length > 0);
    assert.ok(b.fmResultText.length > 0);
    assert.ok(b.pmResultText.length > 0);
    assert.ok(b.beginnerExplanation.length > 10);
  }

  // Identical conditions check: matched beta -> identical peak deviation and Carson BW
  assert.equal(res.identicalConditions.areIndicesMatched, true);
  assert.equal(res.identicalConditions.fm.beta, 3.0);
  assert.equal(res.identicalConditions.pm.beta, 3.0);
  assert.equal(res.identicalConditions.fm.peakFreqDevHz, 120);
  assert.equal(res.identicalConditions.pm.peakFreqDevHz, 120);
  assert.equal(res.identicalConditions.fm.doubleFmDeltaFHz, 120);
  assert.equal(res.identicalConditions.pm.doubleFmDeltaFHz, 240);
});

test('two-sided verified FFT locates carrier and sidebands symmetrically at +/- fc', () => {
  const cfg = createDefaultAngleLabConfig();
  cfg.activeMode = 'fm';
  cfg.carrierFreqHz = 640;
  cfg.fmBeta = 0.4; // J0(0.4) > J1(0.4) so carrier peak dominates symmetrically at +/- fc
  cfg.awgnEnabled = false;
  const res = runAngleModulationLab(cfg);

  const posPeak = res.activeTwoSidedFft.freqs.reduce((bestIdx, f, i) => {
    if (f <= 0) return bestIdx;
    return res.activeTwoSidedFft.magLinear[i] > res.activeTwoSidedFft.magLinear[bestIdx] ? i : bestIdx;
  }, Math.floor(res.activeTwoSidedFft.freqs.length / 2));

  const negPeak = res.activeTwoSidedFft.freqs.reduce((bestIdx, f, i) => {
    if (f >= 0) return bestIdx;
    return res.activeTwoSidedFft.magLinear[i] > res.activeTwoSidedFft.magLinear[bestIdx] ? i : bestIdx;
  }, 0);

  assert.equal(res.activeTwoSidedFft.freqs[posPeak], 640);
  assert.equal(res.activeTwoSidedFft.freqs[negPeak], -640);
  assert.ok(
    Math.abs(res.activeTwoSidedFft.magLinear[posPeak] - res.activeTwoSidedFft.magLinear[negPeak]) < 1e-6
  );
});
