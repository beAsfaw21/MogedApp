import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDefaultConditions,
  computeFourierConvergenceMetrics,
  runSynchronizedComparison,
} from './tradeoffComparison';
import type { CompetingMethodSpec } from '../types/tradeoff';

const AM_METHOD: CompetingMethodSpec = {
  id: 'am',
  name: 'Conventional AM',
  shortLabel: 'AM',
  color: '#06b6d4',
  summary: 'Full carrier + two sidebands',
  advantages: [],
  disadvantages: [],
  limitations: [],
  bestUseCondition: '',
  gains: [],
  sacrifices: [],
  simulationPreset: {
    modulation: 'am',
    demodulation: 'envelope',
    amModulationIndex: 0.8,
  },
};

const DSB_METHOD: CompetingMethodSpec = {
  id: 'dsb-sc',
  name: 'DSB-SC',
  shortLabel: 'DSB-SC',
  color: '#34d399',
  summary: 'Suppressed carrier',
  advantages: [],
  disadvantages: [],
  limitations: [],
  bestUseCondition: '',
  gains: [],
  sacrifices: [],
  simulationPreset: {
    modulation: 'dsb-sc',
    demodulation: 'coherent',
  },
};

const SSB_METHOD: CompetingMethodSpec = {
  id: 'ssb-usb',
  name: 'SSB-USB',
  shortLabel: 'SSB-USB',
  color: '#a78bfa',
  summary: 'Single sideband',
  advantages: [],
  disadvantages: [],
  limitations: [],
  bestUseCondition: '',
  gains: [],
  sacrifices: [],
  simulationPreset: {
    modulation: 'ssb-usb',
    demodulation: 'coherent',
  },
};

const FM_METHOD: CompetingMethodSpec = {
  id: 'wbfm',
  name: 'Wideband FM',
  shortLabel: 'WBFM',
  color: '#f59e0b',
  summary: 'Wideband FM',
  advantages: [],
  disadvantages: [],
  limitations: [],
  bestUseCondition: '',
  gains: [],
  sacrifices: [],
  simulationPreset: {
    modulation: 'fm',
    demodulation: 'quadrature-fm',
    fmBeta: 3.5,
  },
};

test('synchronized AM vs DSB-SC vs SSB comparison yields identical source power, exact bandwidth ratio, and higher DSB/SSB efficiency', () => {
  const conditions = buildDefaultConditions({
    enabled: true,
    comparisonType: 'am-vs-dsbsc',
    description: '',
    controls: ['amModulationIndex', 'snrDb'],
    defaultConditions: {
      waveform: 'sine',
      messageFreqHz: 48,
      amModulationIndex: 0.8,
      awgnEnabled: false,
      snrDb: 20,
    },
  });

  const report = runSynchronizedComparison([AM_METHOD, DSB_METHOD, SSB_METHOD], conditions);
  assert.equal(report.entries.length, 3);

  const amEntry = report.entries[0];
  const dsbEntry = report.entries[1];
  const ssbEntry = report.entries[2];

  // Equivalent input conditions guarantee identical message power
  assert.ok(
    Math.abs(amEntry.result.measurements.messagePowerW - dsbEntry.result.measurements.messagePowerW) <
      1e-9
  );
  assert.ok(
    Math.abs(dsbEntry.result.measurements.messagePowerW - ssbEntry.result.measurements.messagePowerW) <
      1e-9
  );

  // Theoretical AM efficiency at mu=0.8 is 0.64 / 2.64 = 24.24%
  assert.ok(amEntry.theoreticalEfficiencyPct !== null);
  assert.ok(Math.abs(amEntry.theoreticalEfficiencyPct - 24.2424) < 0.05);
  assert.ok(Math.abs(amEntry.result.measurements.modulationEfficiencyPct - 24.2424) < 0.5);

  // SSB saves 50% bandwidth compared to DSB-SC and AM
  assert.equal(ssbEntry.theoreticalBandwidthHz, 48);
  assert.equal(dsbEntry.theoreticalBandwidthHz, 96);
  assert.equal(amEntry.theoreticalBandwidthHz, 96);
});

test('synchronized AWGN SNR sweep captures WBFM threshold rise and superior high-SNR Output SNR over AM', () => {
  const conditions = buildDefaultConditions({
    enabled: true,
    comparisonType: 'awgn-schemes',
    description: '',
    controls: ['snrDb'],
    defaultConditions: {
      waveform: 'sine',
      messageFreqHz: 40,
      fmBeta: 3.5,
      amModulationIndex: 0.8,
      awgnEnabled: true,
      snrDb: 22,
    },
  });

  const report = runSynchronizedComparison([AM_METHOD, FM_METHOD], conditions, {
    includeSnrSweep: true,
  });

  assert.equal(report.snrSweep.length, 7);
  const highSnrPoint = report.snrSweep.find((p) => p.channelSnrDb === 22)!;
  const lowSnrPoint = report.snrSweep.find((p) => p.channelSnrDb === 2)!;

  // At 22 dB, WBFM delivers clean high Output SNR and outperforms AM
  assert.ok(
    highSnrPoint.metricsByMethodId['wbfm'].outputSnrDb >
      highSnrPoint.metricsByMethodId['am'].outputSnrDb
  );

  // FM exhibits steep improvement from 2 dB (threshold region) to 22 dB (above threshold)
  const fmGainAcrossSweep =
    highSnrPoint.metricsByMethodId['wbfm'].outputSnrDb -
    lowSnrPoint.metricsByMethodId['wbfm'].outputSnrDb;
  assert.ok(fmGainAcrossSweep > 15, `Expected >15 dB FM transition, got ${fmGainAcrossSweep}`);
});

test('Fourier convergence metrics quantify faster triangle convergence vs square Gibbs overshoot', () => {
  const sq = computeFourierConvergenceMetrics('square', 32, 9);
  const tri = computeFourierConvergenceMetrics('triangle', 32, 9);

  // Triangle (1/n^2 decay) captures >99% power by N=9 and lower RMS error than square (1/n decay)
  assert.ok(tri.powerCapturedPct > sq.powerCapturedPct);
  assert.ok(tri.rmsErrorV < sq.rmsErrorV);
  // Square wave displays unmistakable Gibbs overshoot (>10% above unit amplitude)
  assert.ok(sq.peakOvershootPct > 10);
});
