import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  attenuationDbToLinearGain,
  generateMessageVector,
} from './analogNoiseCore';
import {
  BOLTZMANN_J_PER_K,
  createDefaultAwgnChannelConfig,
  runAwgnChannelLab,
  updateConfigFromNoiseVariance,
  updateConfigFromTargetSnrDb,
  updateConfigFromTwoSidedPsd,
} from './awgnChannelLab';
import {
  createDefaultAnalogPerfConfig,
  GUIDED_EXPERIMENTS,
  runAnalogNoisePerformanceLab,
  runModulationParameterSweep,
} from './analogNoisePerformanceLab';

describe('Chapter 4 Part 1 — AWGN Channel Simulation', () => {
  it('distinguishes unipolar rectangular pulse train from bipolar square wave', () => {
    const pulse = generateMessageVector(2048, 8192, {
      waveform: 'pulse',
      amplitude: 1.5,
      frequencyHz: 40,
      dcOffset: 0,
      dutyCycle: 0.25,
    });
    const square = generateMessageVector(2048, 8192, {
      waveform: 'square',
      amplitude: 1.5,
      frequencyHz: 40,
      dcOffset: 0,
      dutyCycle: 0.25,
    });

    assert.ok(Math.min(...pulse.samples) >= -1e-9, 'Unipolar pulse must stay >= 0');
    assert.ok(Math.abs(Math.max(...pulse.samples) - 1.5) < 1e-6);
    assert.ok(Math.abs(pulse.dcMean - 1.5 * 0.25) < 0.02);

    assert.ok(Math.abs(Math.min(...square.samples) + 1.5) < 1e-6, 'Bipolar square must hit -Am');
    assert.ok(Math.abs(Math.max(...square.samples) - 1.5) < 1e-6, 'Bipolar square must hit +Am');
    assert.ok(Math.abs(square.dcMean - 1.5 * (2 * 0.25 - 1)) < 0.02);
  });

  it('scales band-limited AWGN variance linearly with N0/2 and bandwidth B and matches Gaussian PDF', () => {
    const cfg1 = {
      ...createDefaultAwgnChannelConfig(),
      bandwidthMode: 'manual' as const,
      manualBandwidthHz: 400,
      twoSidedPsdWPerHz: 5e-5,
      seed: 101,
    };
    const res1 = runAwgnChannelLab(cfg1);

    // Theoretical variance = N0 * B = 2 * (N0/2) * B = 2 * 5e-5 * 400 = 0.04
    assert.ok(Math.abs(res1.measurements.noiseVarianceTheoreticalW - 0.04) < 1e-6);
    assert.ok(Math.abs(res1.measurements.noiseMeanMeasuredV) < 0.02);
    assert.ok(
      Math.abs(
        res1.measurements.noiseVarianceMeasuredW -
          res1.measurements.noiseVarianceTheoreticalW
      ) < 0.008
    );

    // Doubling B and N0/2 -> 4x variance
    const cfg2 = {
      ...cfg1,
      manualBandwidthHz: 800,
      twoSidedPsdWPerHz: 1e-4,
    };
    const res2 = runAwgnChannelLab(cfg2);
    assert.ok(Math.abs(res2.measurements.noiseVarianceTheoreticalW - 0.16) < 1e-6);

    // Gaussian histogram center peak should closely match theoretical N(0, sigma^2) PDF
    const centerBin = res1.noiseHistogram[Math.floor(res1.noiseHistogram.length / 2)];
    assert.ok(centerBin.theoreticalPdf > 0);
    assert.ok(
      Math.abs(centerBin.empiricalPdf - centerBin.theoreticalPdf) /
        centerBin.theoreticalPdf <
        0.25
    );
  });

  it('verifies thermal noise calibration Pn = k_B * T * B and coupled N0/2, sigma^2, SNR setters', () => {
    const base = createDefaultAwgnChannelConfig();
    const withSnr = updateConfigFromTargetSnrDb(base, 20);
    const rSnr = runAwgnChannelLab(withSnr);
    assert.ok(Math.abs(rSnr.measurements.preDetectionSnrTheoreticalDb - 20) < 0.05);

    const withVar = updateConfigFromNoiseVariance(base, 0.05);
    const rVar = runAwgnChannelLab(withVar);
    assert.ok(Math.abs(rVar.measurements.noiseVarianceTheoreticalW - 0.05) < 1e-4);

    const withPsd = updateConfigFromTwoSidedPsd(base, 2e-5);
    assert.equal(withPsd.twoSidedPsdWPerHz, 2e-5);

    const thermal = runAwgnChannelLab({
      ...base,
      noiseInputMode: 'thermal-ktb',
      temperatureK: 290,
      bandwidthMode: 'manual',
      manualBandwidthHz: 1000,
    });
    const expectedThermalW = BOLTZMANN_J_PER_K * 290 * 1000;
    assert.ok(
      Math.abs(thermal.measurements.thermalNoisePowerW - expectedThermalW) /
        expectedThermalW <
        1e-6
    );
  });

  it('applies attenuation ONLY to s(t) and keeps receiver noise power independent of attenuation', () => {
    const base = {
      ...createDefaultAwgnChannelConfig(),
      scheme: 'dsb-sc' as const,
      attenuationDb: 0,
      seed: 555,
    };
    const r0 = runAwgnChannelLab(base);
    const r6 = runAwgnChannelLab({ ...base, attenuationDb: 6 });

    const expectedGain = attenuationDbToLinearGain(6);
    assert.ok(Math.abs(r6.measurements.attenuationLinearGain - expectedGain) < 1e-6);
    assert.ok(
      Math.abs(
        r6.measurements.receivedSignalPowerW -
          expectedGain * expectedGain * r0.measurements.transmittedSignalPowerW
      ) < 1e-6
    );
    // Receiver noise must be completely unaffected by attenuation
    assert.ok(
      Math.abs(r6.measurements.noiseVarianceMeasuredW - r0.measurements.noiseVarianceMeasuredW) <
        1e-9
    );
    // Pre-detection SNR must drop by exactly 6 dB
    assert.ok(
      Math.abs(
        r0.measurements.preDetectionSnrMeasuredDb -
          r6.measurements.preDetectionSnrMeasuredDb -
          6
      ) < 0.05
    );
  });

  it('verifies AM overmodulation, DSB-SC carrier suppression, SSB sideband selection, and PM/FM spectra', () => {
    const base = createDefaultAwgnChannelConfig();

    // AM overmodulation
    const amOver = runAwgnChannelLab({
      ...base,
      scheme: 'am',
      amModulationIndex: 1.35,
    });
    assert.equal(amOver.measurements.isOvermodulated, true);

    // DSB-SC carrier suppression at f_c
    const dsb = runAwgnChannelLab({
      ...base,
      scheme: 'dsb-sc',
      carrierFreqHz: 1200,
      messageFreqHz: 50,
    });
    const dsbSpec = dsb.spectra.transmitted;
    const idxFc = dsbSpec.singleSidedFreqs.findIndex((f) => Math.abs(f - 1200) < 3);
    const idxUsb = dsbSpec.singleSidedFreqs.findIndex((f) => Math.abs(f - 1250) < 3);
    assert.ok(idxFc >= 0 && idxUsb >= 0);
    assert.ok(
      dsbSpec.singleSidedMagV[idxFc] < 0.05 * dsbSpec.singleSidedMagV[idxUsb],
      'DSB-SC carrier component must be suppressed'
    );

    // SSB USB vs LSB selection
    const usb = runAwgnChannelLab({
      ...base,
      scheme: 'ssb',
      ssbSideband: 'usb',
      carrierFreqHz: 1200,
      messageFreqHz: 60,
    });
    const lsb = runAwgnChannelLab({
      ...base,
      scheme: 'ssb',
      ssbSideband: 'lsb',
      carrierFreqHz: 1200,
      messageFreqHz: 60,
    });
    const usbIdxPlus = usb.spectra.transmitted.singleSidedFreqs.findIndex(
      (f) => Math.abs(f - 1260) < 3
    );
    const usbIdxMinus = usb.spectra.transmitted.singleSidedFreqs.findIndex(
      (f) => Math.abs(f - 1140) < 3
    );
    assert.ok(
      usb.spectra.transmitted.singleSidedMagV[usbIdxPlus] >
        10 * usb.spectra.transmitted.singleSidedMagV[usbIdxMinus]
    );
    assert.ok(
      lsb.spectra.transmitted.singleSidedMagV[usbIdxMinus] >
        10 * lsb.spectra.transmitted.singleSidedMagV[usbIdxPlus]
    );

    // FM instantaneous frequency and modulation index
    const fm = runAwgnChannelLab({
      ...base,
      scheme: 'fm',
      fmKfHzPerV: 150,
      messageAmplitude: 1.0,
      messageFreqHz: 50,
    });
    assert.ok(Math.abs(fm.measurements.effectiveModIndex - 3.0) < 1e-6);
    assert.ok(Math.max(...fm.instFreqHz) > 1340);
    assert.ok(Math.min(...fm.instFreqHz) < 1060);
  });

  it('computes theoretical band-limited AWGN PSD, ensemble averaging variance reduction, and Parseval integral consistency', () => {
    const res = runAwgnChannelLab({
      ...createDefaultAwgnChannelConfig(),
      bandwidthMode: 'manual',
      manualBandwidthHz: 600,
      twoSidedPsdWPerHz: 4e-5,
      psdEstimationMode: 'ensemble-averaging',
      averagingCount: 36,
      seed: 2025,
    });

    const exp = res.psdExperiment;
    const m = res.measurements;

    // 1. Theoretical band-limited AWGN PSD matches N0 inside passband and 0 outside
    const n0 = m.oneSidedN0WPerHz;
    let inBandCount = 0;
    let outBandNonZero = 0;
    const passSingleBins: number[] = [];
    const passAvgBins: number[] = [];
    for (let k = 0; k < exp.singleSidedFreqs.length; k++) {
      const f = exp.singleSidedFreqs[k];
      if (f >= m.passbandLowHz + 16 && f <= m.passbandHighHz - 16) {
        inBandCount++;
        assert.ok(Math.abs(exp.theoreticalSingleSidedPsd[k] - n0) < 1e-9);
        passSingleBins.push(exp.singleRealizationSingleSidedPsd[k]);
        passAvgBins.push(exp.averagedSingleSidedPsd[k]);
      } else if (f < m.passbandLowHz - 16 || f > m.passbandHighHz + 16) {
        if (exp.theoreticalSingleSidedPsd[k] !== 0) outBandNonZero++;
      }
    }
    assert.ok(inBandCount > 40);
    assert.equal(outBandNonZero, 0);

    // 2. Ensemble averaging significantly reduces bin-to-bin PSD standard deviation vs single realization
    const stdDev = (arr: number[]) => {
      const mean = arr.reduce((a, b) => a + b, 0) / arr.length;
      const v = arr.reduce((a, b) => a + (b - mean) * (b - mean), 0) / arr.length;
      return Math.sqrt(v);
    };
    const stdSingle = stdDev(passSingleBins);
    const stdAvg = stdDev(passAvgBins);
    assert.ok(stdAvg < 0.35 * stdSingle, `Averaged std (${stdAvg}) must be much smaller than single (${stdSingle})`);

    // 3. Parseval integral: sum(PSD * df) ~= sigma^2
    assert.ok(Math.abs(exp.parsevalTheoreticalW - m.noiseVarianceTheoreticalW) / m.noiseVarianceTheoreticalW < 0.03);
    assert.ok(Math.abs(exp.parsevalSingleW - m.noiseVarianceMeasuredW) / m.noiseVarianceMeasuredW < 0.08);
    assert.ok(Math.abs(exp.parsevalAveragedW - m.noiseVarianceTheoreticalW) / m.noiseVarianceTheoreticalW < 0.08);
  });
});

describe('Chapter 4 Part 2/3 — SNR & Figure of Merit Comparison', () => {
  it('computes FOM = SNR_post / SNR_ref matching sinusoidal theoretical formulas across all 5 schemes', () => {
    const seeds = Array.from({ length: 16 }, (_, i) => 101 + i * 73);
    const sigSums: Record<string, number> = { am: 0, 'dsb-sc': 0, ssb: 0, pm: 0, fm: 0 };
    const errSums: Record<string, number> = { am: 0, 'dsb-sc': 0, ssb: 0, pm: 0, fm: 0 };
    const refSums: Record<string, number> = { am: 0, 'dsb-sc': 0, ssb: 0, pm: 0, fm: 0 };
    const theoValues: Record<string, number> = {};
    let lastByScheme: Record<string, ReturnType<typeof runAnalogNoisePerformanceLab>['schemes'][number]> = {};

    for (const seed of seeds) {
      const res = runAnalogNoisePerformanceLab({
        ...createDefaultAnalogPerfConfig(),
        waveform: 'sine',
        messageFreqHz: 100,
        amModulationIndex: 0.8,
        pmPeakDeviationRad: 2.0,
        fmPeakDeviationHz: 500, // beta_FM = 5
        twoSidedPsdWPerHz: 4e-6, // High SNR well above threshold
        attenuationDb: 0,
        seed,
      });
      for (const s of res.schemes) {
        assert.equal(s.theoreticalFom.applicable, true, `${s.scheme} theory should apply`);
        assert.ok(s.theoreticalFom.value !== null);
        // Verify linear FOM definition uses Reference SNR (NOT Pre-detection SNR)
        const recomputedFom = s.postDetectionSnrLinear / s.referenceSnrLinear;
        assert.ok(Math.abs(s.measuredFom - recomputedFom) < 1e-9);
        sigSums[s.scheme] += s.postDetectionSignalPowerW;
        errSums[s.scheme] += s.postDetectionTotalErrorW;
        refSums[s.scheme] += s.referenceSnrLinear;
        theoValues[s.scheme] = s.theoreticalFom.value;
      }
      lastByScheme = Object.fromEntries(res.schemes.map((s) => [s.scheme, s]));
    }

    for (const scheme of Object.keys(sigSums)) {
      const ensembleSnrPost = sigSums[scheme] / errSums[scheme];
      const ensembleRefSnr = refSums[scheme] / seeds.length;
      const ensembleFom = ensembleSnrPost / ensembleRefSnr;
      const theo = theoValues[scheme];
      const relErr = Math.abs(ensembleFom - theo) / theo;
      assert.ok(
        relErr < 0.18,
        `${scheme} ensemble FOM (${ensembleFom.toFixed(3)}) should match theory (${theo.toFixed(3)}) within 18%, got ${(relErr * 100).toFixed(1)}%`
      );
    }

    // Check DSB-SC pre-detection SNR is ~3 dB below SSB while post-detection SNR is equal
    const preSsb = sigSums['ssb'] / errSums['ssb'];
    const postSsbDb = 10 * Math.log10(preSsb);
    const postDsbDb = 10 * Math.log10(sigSums['dsb-sc'] / errSums['dsb-sc']);
    assert.ok(Math.abs(postSsbDb - postDsbDb) < 0.6);
    assert.ok(
      Math.abs(
        lastByScheme['ssb'].preDetectionSnrDb -
          lastByScheme['dsb-sc'].preDetectionSnrDb -
          3.01
      ) < 0.8
    );

    // FM should achieve ~3x PM FOM at equal beta = 3
    const eqBeta = runAnalogNoisePerformanceLab({
      ...createDefaultAnalogPerfConfig(),
      pmPeakDeviationRad: 3.0,
      fmPeakDeviationHz: 150, // beta = 3
      twoSidedPsdWPerHz: 4e-6,
    });
    const eqMap = Object.fromEntries(eqBeta.schemes.map((s) => [s.scheme, s]));
    assert.ok(eqMap['fm'].measuredFom > 2.3 * eqMap['pm'].measuredFom);
  });

  it('gates theoretical FOM when assumptions fail (non-sinusoid, AM overmodulation, threshold collapse)', () => {
    // Non-sinusoidal square wave
    const sq = runAnalogNoisePerformanceLab({
      ...createDefaultAnalogPerfConfig(),
      waveform: 'square',
      messageFreqHz: 48,
    });
    for (const s of sq.schemes) {
      assert.equal(s.theoreticalFom.applicable, false);
      assert.equal(s.theoreticalFom.value, null);
    }

    // AM overmodulation
    const amOver = runAnalogNoisePerformanceLab({
      ...createDefaultAnalogPerfConfig(),
      amModulationIndex: 1.4,
    });
    const amEntry = amOver.schemes.find((s) => s.scheme === 'am');
    assert.ok(amEntry);
    assert.equal(amEntry.isOvermodulated, true);
    assert.equal(amEntry.theoreticalFom.applicable, false);
    assert.ok(amEntry.distortionPct > 5);

    // Below threshold FM collapse
    const thresh = runAnalogNoisePerformanceLab({
      ...createDefaultAnalogPerfConfig(),
      attenuationDb: 22,
      twoSidedPsdWPerHz: 5e-5,
      fmPeakDeviationHz: 350,
    });
    const fmEntry = thresh.schemes.find((s) => s.scheme === 'fm');
    assert.ok(fmEntry);
    assert.equal(fmEntry.isAboveThreshold, false);
    assert.equal(fmEntry.theoreticalFom.applicable, false);
  });

  it('reproduces results identically with fixed seed and executes all 10 guided experiments & sweeps', () => {
    for (const exp of GUIDED_EXPERIMENTS) {
      const cfg = { ...createDefaultAnalogPerfConfig(), ...exp.patch };
      const r1 = runAnalogNoisePerformanceLab(cfg);
      const r2 = runAnalogNoisePerformanceLab(cfg);
      assert.equal(r1.schemes.length, 5);
      for (let i = 0; i < 5; i++) {
        assert.equal(
          r1.schemes[i].measuredFom,
          r2.schemes[i].measuredFom,
          `${exp.id} must be deterministic for seed ${cfg.seed}`
        );
        assert.ok(Number.isFinite(r1.schemes[i].postDetectionSnrDb));
      }
    }

    const sweep = runModulationParameterSweep(createDefaultAnalogPerfConfig());
    assert.ok(sweep.points.length >= 6);
  });
});

import {
  createDefaultFmPreDeConfig,
  runFmPreDeEmphasisLab,
} from './fmPreDeEmphasisLab';

describe('Chapter 4 Part 3 — FM Pre-Emphasis & De-Emphasis Simulation', () => {
  it('verifies exact first-order filter responses, cutoff f1, impulse response, and H_pe * H_de = 1', () => {
    const res75 = runFmPreDeEmphasisLab({
      ...createDefaultFmPreDeConfig(),
      tauPreset: '75us',
    });
    const res50 = runFmPreDeEmphasisLab({
      ...createDefaultFmPreDeConfig(),
      tauPreset: '50us',
    });

    assert.ok(Math.abs(res75.cutoffFreqHz - 1 / (2 * Math.PI * 75e-6)) < 1e-6);
    assert.ok(Math.abs(res50.cutoffFreqHz - 1 / (2 * Math.PI * 50e-6)) < 1e-6);

    for (const pt of res75.filterCurves) {
      assert.ok(Math.abs(pt.hCompMag - 1) < 1e-9, 'H_pe * H_de magnitude must be 1');
      assert.ok(Math.abs(pt.hCompPhaseDeg) < 1e-9, 'H_pe * H_de net phase must be 0 deg');
    }

    // At t = 0, impulse h_de(0) = 1/tau (in ms^-1: 1000 / tauUs)
    assert.ok(Math.abs(res75.deEmphasisImpulse[0].valuePerMs - 1000 / 75) < 1e-6);
    // 75 us suppresses more noise across [0, 15 kHz] than 50 us
    assert.ok(res75.theoreticalDeEmphasisGainDb > res50.theoreticalDeEmphasisGainDb + 2.0);
  });

  it('expands pre-emphasized FM deviation and occupied bandwidth and matches Original FM when disabled', () => {
    const on = runFmPreDeEmphasisLab({
      ...createDefaultFmPreDeConfig(),
      waveform: 'sine',
      messageFreqHz: 6000,
      preEmphasisEnabled: true,
      tauPreset: '75us',
    });
    const off = runFmPreDeEmphasisLab({
      ...createDefaultFmPreDeConfig(),
      waveform: 'sine',
      messageFreqHz: 6000,
      preEmphasisEnabled: false,
      tauPreset: '75us',
    });

    assert.ok(
      on.peakDevPreEmphasizedHz > 2.5 * on.peakDevOriginalHz,
      'Pre-emphasized FM deviation must grow with pre-emphasis'
    );
    assert.ok(on.carsonBwPreEmphasizedHz > on.carsonBwOriginalHz);
    assert.ok(on.occupiedBw99PreEmphasizedHz > on.occupiedBw99OriginalHz);
    assert.equal(on.fmOriginalSignal.length, on.fmPreEmphasizedSignal.length);

    // When disabled, Pre-Emphasized Message FM collapses identically to Original Message FM
    assert.ok(Math.abs(off.peakDevPreEmphasizedHz - off.peakDevOriginalHz) < 1e-6);
    assert.ok(Math.abs(off.carsonBwPreEmphasizedHz - off.carsonBwOriginalHz) < 1e-6);
    const maxSampleDiff = off.fmOriginalSignal.reduce(
      (acc, v, idx) => Math.max(acc, Math.abs(v - off.fmPreEmphasizedSignal[idx])),
      0
    );
    assert.ok(maxSampleDiff < 1e-9);
  });

  it('shows Case B attenuates wanted high-frequency message while Case C restores m(t) and improves SNR', () => {
    const res = runFmPreDeEmphasisLab({
      ...createDefaultFmPreDeConfig(),
      waveform: 'sine',
      messageFreqHz: 6000,
      tauPreset: '75us',
      twoSidedPsdWPerHz: 1.2e-7,
      seed: 4242,
    });
    const [caseA, caseB, caseC] = res.cases;

    // Pre-detection SNR is NOT improved by pre-emphasis
    assert.ok(Math.abs(caseC.preDetectionSnrDb - caseA.preDetectionSnrDb) < 0.25);

    // Case B attenuates both noise AND message -> large distortion vs original m(t)
    assert.ok(caseB.outputNoisePowerW < 0.2 * caseA.outputNoisePowerW);
    assert.ok(caseB.recoveredMessagePowerW < 0.2 * caseA.recoveredMessagePowerW);
    assert.ok(caseB.messageDistortionPct > 50);

    // Case C restores original message while keeping noise suppressed
    assert.ok(caseC.messageDistortionPct < 3.0);
    assert.ok(
      Math.abs(caseC.recoveredMessagePowerW - caseA.recoveredMessagePowerW) /
        caseA.recoveredMessagePowerW <
        0.04
    );
    assert.ok(caseC.outputNoisePowerW < 0.2 * caseA.outputNoisePowerW);
    assert.ok(res.deltaSnrCMinusADb > 10.0);
    assert.ok(Math.abs(res.deltaSnrCMinusADb - res.theoreticalDeEmphasisGainDb) < 2.2);
  });

  it('reproduces f^2 noise shaping in simulation deterministically for fixed seed across waveforms', () => {
    const res = runFmPreDeEmphasisLab(createDefaultFmPreDeConfig());
    const pts = res.noisePsdCurves;
    const lowAvg =
      pts.slice(0, 6).reduce((acc, p) => acc + p.simBeforeWPerHz, 0) / 6;
    const highAvg =
      pts.slice(-6).reduce((acc, p) => acc + p.simBeforeWPerHz, 0) / 6;
    assert.ok(highAvg > 8 * lowAvg, 'Demodulator noise PSD before de-emphasis must grow ~f^2');

    const highAfterAvg =
      pts.slice(-6).reduce((acc, p) => acc + p.simAfterWPerHz, 0) / 6;
    assert.ok(highAfterAvg < 0.15 * highAvg, 'De-emphasis must slash high-frequency noise PSD');

    for (const waveform of ['sine', 'triangle', 'square', 'pulse'] as const) {
      const cfg = { ...createDefaultFmPreDeConfig(), waveform, seed: 4242 };
      const r1 = runFmPreDeEmphasisLab(cfg);
      const r2 = runFmPreDeEmphasisLab(cfg);
      assert.equal(r1.deltaSnrCMinusADb, r2.deltaSnrCMinusADb);
      assert.ok(Number.isFinite(r1.cases[2].postDetectionSnrDb));
    }
  });
});

