import {
  applyChannelAttenuation,
  applyLowPassFilterZeroPhase,
  attenuationDbToLinearGain,
  computeCalibratedSpectrumAndPsd,
  demodulateAnalogSignal,
  generateBandLimitedAwgn,
  generateMessageVector,
  modulateAnalogSignal,
  toDb,
  type Ch4ModulationScheme,
  type Ch4WaveformType,
  type SpectralAnalysisResult,
  type SsbSideband,
} from './analogNoiseCore';
import { computeMeanPower } from './signals';

export type ComparisonBasis = 'equal-rx-power' | 'equal-pre-snr';
export type BasebandBwMode = 'auto' | 'manual';
export type PerfSweepAxis = 'am-index' | 'fm-dev' | 'pm-dev' | 'attenuation' | 'noise-psd';

export interface AnalogPerfConfig {
  // Message signal
  waveform: Ch4WaveformType;
  messageAmplitude: number; // V
  messageFreqHz: number; // Hz
  dutyCycle: number; // 0.1 - 0.9

  // Carrier & channel
  carrierFreqHz: number; // f_c (Hz)
  attenuationDb: number; // A_dB
  twoSidedPsdWPerHz: number; // N_0 / 2 (W/Hz)
  seed: number;

  // Minimal scheme-specific parameters
  amModulationIndex: number; // mu
  ssbSideband: SsbSideband; // 'usb' | 'lsb'
  pmPeakDeviationRad: number; // Delta phi (rad) = beta_PM
  fmPeakDeviationHz: number; // Delta f (Hz) -> beta_FM = Delta f / f_m

  // Receiver & comparison options
  comparisonBasis: ComparisonBasis;
  targetEqualRxPowerW: number; // Nominal S_R at 0 dB attenuation (default 0.5 W)
  basebandBwMode: BasebandBwMode;
  manualBasebandBwHz: number;

  // Sweep settings
  sweepAxis: PerfSweepAxis;
}

export interface TheoreticalFomStatus {
  applicable: boolean;
  value: number | null;
  formulaLatex: string;
  reasonIfInapplicable?: string;
}

export interface SchemePerfMetrics {
  scheme: Ch4ModulationScheme;
  label: string;
  demodMethod: string;
  channelBandwidthHz: number;
  basebandBandwidthHz: number;
  transmittedPowerW: number;
  receivedSignalPowerW: number; // S_R = a^2 * P_s
  preDetectionNoisePowerW: number; // P_n = N_0 * B_T
  preDetectionSnrLinear: number;
  preDetectionSnrDb: number;
  postDetectionSignalPowerW: number;
  postDetectionNoisePowerW: number;
  postDetectionTotalErrorW: number;
  postDetectionSnrLinear: number;
  postDetectionSnrDb: number;
  referenceNoisePowerW: number; // N_0 * W_bb
  referenceSnrLinear: number; // S_R / (N_0 * W_bb)
  referenceSnrDb: number;
  measuredFom: number; // SNR_post / SNR_ref (linear)
  theoreticalFom: TheoreticalFomStatus;
  distortionPct: number;
  isAboveThreshold: boolean;
  isOvermodulated: boolean;
}

export interface SchemeWaveforms {
  scheme: Ch4ModulationScheme;
  transmitted: number[];
  attenuated: number[];
  noise: number[];
  received: number[];
  demodulatedClean: number[];
  demodulatedNoisy: number[];
  spectra: {
    transmitted: SpectralAnalysisResult;
    received: SpectralAnalysisResult;
    demodulated: SpectralAnalysisResult;
  };
}

export interface SweepPoint {
  paramValue: number;
  paramLabel: string;
  byScheme: Record<
    Ch4ModulationScheme,
    {
      preSnrDb: number;
      postSnrDb: number;
      measuredFom: number;
      theoreticalFom: number | null;
    }
  >;
}

export interface AnalogPerfLabResult {
  config: AnalogPerfConfig;
  sampleRateHz: number;
  sampleCount: number;
  timeSec: number[];
  messageAc: number[];
  messageRaw: number[];
  messageSpectrum: SpectralAnalysisResult;
  derivedBetaFm: number;
  derivedBetaPm: number;
  schemes: SchemePerfMetrics[];
  waveformsByScheme: Record<Ch4ModulationScheme, SchemeWaveforms>;
}

export interface GuidedExperimentPreset {
  id: string;
  number: number;
  title: string;
  objective: string;
  expectedObservation: string;
  inspectedScheme: Ch4ModulationScheme;
  patch: Partial<AnalogPerfConfig>;
}

export const ANALOG_SCHEME_ORDER: Ch4ModulationScheme[] = [
  'am',
  'dsb-sc',
  'ssb',
  'pm',
  'fm',
];

export const SCHEME_DISPLAY_META: Record<
  Ch4ModulationScheme,
  { label: string; shortLabel: string; demodMethod: string; colorDark: string; colorLight: string }
> = {
  am: {
    label: 'Conventional AM',
    shortLabel: 'AM',
    demodMethod: 'Envelope Detector + LPF',
    colorDark: '#35c6c8',
    colorLight: '#087f8c',
  },
  'dsb-sc': {
    label: 'DSB-SC',
    shortLabel: 'DSB-SC',
    demodMethod: 'Coherent Product + LPF',
    colorDark: '#3dd6a3',
    colorLight: '#0f8a5f',
  },
  ssb: {
    label: 'SSB',
    shortLabel: 'SSB',
    demodMethod: 'Coherent Product + LPF',
    colorDark: '#9185f6',
    colorLight: '#5556b8',
  },
  pm: {
    label: 'Phase Modulation (PM)',
    shortLabel: 'PM',
    demodMethod: 'Unwrapped Phase + LPF',
    colorDark: '#6fa8ff',
    colorLight: '#2563eb',
  },
  fm: {
    label: 'Frequency Modulation (FM)',
    shortLabel: 'FM',
    demodMethod: 'Quadrature Discriminator + LPF',
    colorDark: '#f5b041',
    colorLight: '#c96a09',
  },
};

export function createDefaultAnalogPerfConfig(): AnalogPerfConfig {
  return {
    waveform: 'sine',
    messageAmplitude: 1.0,
    messageFreqHz: 50,
    dutyCycle: 0.5,
    carrierFreqHz: 2400,
    attenuationDb: 0,
    twoSidedPsdWPerHz: 1.0e-5,
    seed: 2026,
    amModulationIndex: 0.8,
    ssbSideband: 'usb',
    pmPeakDeviationRad: 2.0,
    fmPeakDeviationHz: 250,
    comparisonBasis: 'equal-rx-power',
    targetEqualRxPowerW: 0.5,
    basebandBwMode: 'auto',
    manualBasebandBwHz: 100,
    sweepAxis: 'fm-dev',
  };
}

export const GUIDED_EXPERIMENTS: GuidedExperimentPreset[] = [
  {
    id: 'exp-1-baseline',
    number: 1,
    title: '1. Baseline Low-Noise Comparison',
    objective:
      'Compare all 5 modulation schemes on a clean sinusoid at equal received power and high SNR.',
    expectedObservation:
      'DSB-SC and SSB achieve FOM ≈ 1, AM follows μ²/(2+μ²) ≈ 0.242, PM reaches ½β² = 2.0, and FM reaches ³⁄₂β² = 37.5.',
    inspectedScheme: 'fm',
    patch: createDefaultAnalogPerfConfig(),
  },
  {
    id: 'exp-2-am-overmod',
    number: 2,
    title: '2. AM Overmodulation (μ > 1)',
    objective:
      'Push AM modulation index past 1.0 (μ = 1.4) while keeping coherent and angle schemes undistorted.',
    expectedObservation:
      'Envelope reversals distort AM recovery and gate off linear AM theoretical FOM; DSB-SC, SSB, PM, and FM remain distortion-free.',
    inspectedScheme: 'am',
    patch: {
      ...createDefaultAnalogPerfConfig(),
      amModulationIndex: 1.4,
      sweepAxis: 'am-index',
    },
  },
  {
    id: 'exp-3-fm-bw-snr',
    number: 3,
    title: '3. FM Bandwidth–SNR Tradeoff',
    objective:
      'Increase FM frequency deviation Δf to 400 Hz (β_FM = 8) to observe Carson bandwidth expansion vs output SNR gain.',
    expectedObservation:
      'Pre-detection SNR drops because noise bandwidth B_T = 2(Δf + W) widens, yet post-detection SNR and FOM surge as ³⁄₂β² ≈ 96.',
    inspectedScheme: 'fm',
    patch: {
      ...createDefaultAnalogPerfConfig(),
      fmPeakDeviationHz: 400,
      sweepAxis: 'fm-dev',
    },
  },
  {
    id: 'exp-4-fm-threshold',
    number: 4,
    title: '4. FM / PM Threshold Collapse',
    objective:
      'Raise channel attenuation to 20 dB with wideband FM (Δf = 350 Hz) to force pre-detection SNR below ~10 dB.',
    expectedObservation:
      'FM/PM post-detection SNR collapses sharply below threshold due to noise spikes/clicks, whereas coherent DSB-SC and SSB degrade linearly.',
    inspectedScheme: 'fm',
    patch: {
      ...createDefaultAnalogPerfConfig(),
      attenuationDb: 20,
      twoSidedPsdWPerHz: 4.5e-5,
      fmPeakDeviationHz: 350,
      pmPeakDeviationRad: 2.5,
      sweepAxis: 'attenuation',
    },
  },
  {
    id: 'exp-5-pm-vs-fm',
    number: 5,
    title: '5. PM vs FM at Equal Peak Phase',
    objective:
      'Set β_FM = 3 (Δf = 150 Hz) and β_PM = Δφ = 3 rad on the same 50 Hz sinusoid.',
    expectedObservation:
      'FM achieves ³⁄₂β² = 13.5 while PM achieves ½β² = 4.5 (exactly 3× / +4.77 dB advantage for sinusoidal FM due to parabolic f² noise shaping).',
    inspectedScheme: 'pm',
    patch: {
      ...createDefaultAnalogPerfConfig(),
      fmPeakDeviationHz: 150,
      pmPeakDeviationRad: 3.0,
      sweepAxis: 'pm-dev',
    },
  },
  {
    id: 'exp-6-nonsine',
    number: 6,
    title: '6. Non-Sinusoidal Messages (Square & Pulse)',
    objective:
      'Transmit a bipolar square wave (f_m = 48 Hz) and inspect how harmonic power alters FOM.',
    expectedObservation:
      'Square-wave normalized power (P_norm = 1 vs 0.5 for sine) boosts AM & angle FOM above sinusoidal formulas; sinusoidal theory badges are withheld.',
    inspectedScheme: 'am',
    patch: {
      ...createDefaultAnalogPerfConfig(),
      waveform: 'square',
      messageFreqHz: 48,
      dutyCycle: 0.5,
      fmPeakDeviationHz: 240,
      sweepAxis: 'am-index',
    },
  },
  {
    id: 'exp-7-equal-presnr',
    number: 7,
    title: '7. Equal Pre-Detection SNR Basis',
    objective:
      'Compare schemes when pre-detection SNR is held equal rather than total received signal power S_R.',
    expectedObservation:
      'Wideband FM/PM require proportionally larger S_R to keep pre-detection SNR constant across B_T, shifting SNR_ref while FOM = SNR_post/SNR_ref stays coherent.',
    inspectedScheme: 'ssb',
    patch: {
      ...createDefaultAnalogPerfConfig(),
      comparisonBasis: 'equal-pre-snr',
      twoSidedPsdWPerHz: 2.0e-5,
      sweepAxis: 'fm-dev',
    },
  },
  {
    id: 'exp-8-attenuation',
    number: 8,
    title: '8. Channel Attenuation Sweep',
    objective:
      'Attenuate the transmitted signal by 12 dB while receiver noise PSD N_0/2 remains fixed.',
    expectedObservation:
      'Received power S_R = a²P_s, pre-detection SNR, and reference SNR all fall by 12 dB; above threshold, FOM remains invariant.',
    inspectedScheme: 'dsb-sc',
    patch: {
      ...createDefaultAnalogPerfConfig(),
      attenuationDb: 12,
      sweepAxis: 'attenuation',
    },
  },
  {
    id: 'exp-9-baseband-bw',
    number: 9,
    title: '9. Receiver Baseband Bandwidth W Effect',
    objective:
      'Override baseband receiver filter W manually on a 48 Hz triangular wave (setting W = 36 Hz vs W = 150 Hz).',
    expectedObservation:
      'Setting W below signal bandwidth attenuates harmonics and distorts m̂(t), whereas overly wide W admits excess baseband noise.',
    inspectedScheme: 'dsb-sc',
    patch: {
      ...createDefaultAnalogPerfConfig(),
      waveform: 'triangle',
      messageFreqHz: 48,
      basebandBwMode: 'manual',
      manualBasebandBwHz: 36,
      sweepAxis: 'noise-psd',
    },
  },
  {
    id: 'exp-10-seed',
    number: 10,
    title: '10. Seed Reproducibility Check',
    objective:
      'Inspect finite-sample statistical variance at moderate SNR with a reproducible deterministic seed.',
    expectedObservation:
      'Keeping the seed fixed yields bit-identical measured SNR and FOM; changing seed introduces realistic finite-record fluctuation around theory.',
    inspectedScheme: 'ssb',
    patch: {
      ...createDefaultAnalogPerfConfig(),
      seed: 9001,
      attenuationDb: 8,
      twoSidedPsdWPerHz: 4.0e-5,
      sweepAxis: 'noise-psd',
    },
  },
];

function computeTheoreticalFom(
  scheme: Ch4ModulationScheme,
  config: AnalogPerfConfig,
  preSnrDb: number,
  effectiveBasebandBwHz: number,
  requiredMessageBwHz: number
): TheoreticalFomStatus {
  const isSine = config.waveform === 'sine';
  const bwAdequate = effectiveBasebandBwHz >= requiredMessageBwHz - 1;
  const aboveThreshold = preSnrDb >= 10;

  if (!isSine) {
    return {
      applicable: false,
      value: null,
      formulaLatex:
        scheme === 'am'
          ? '\\frac{\\mu^2}{2+\\mu^2}'
          : scheme === 'fm'
            ? '\\frac{3}{2}\\beta_{\\text{FM}}^2'
            : scheme === 'pm'
              ? '\\frac{1}{2}\\beta_{\\text{PM}}^2'
              : '1',
      reasonIfInapplicable: 'Closed-form benchmark assumes sinusoidal message',
    };
  }

  if (!bwAdequate) {
    return {
      applicable: false,
      value: null,
      formulaLatex: '—',
      reasonIfInapplicable: 'Receiver baseband LPF truncates message spectrum',
    };
  }

  if (scheme === 'am') {
    if (config.amModulationIndex > 1) {
      return {
        applicable: false,
        value: null,
        formulaLatex: '\\frac{\\mu^2}{2+\\mu^2}',
        reasonIfInapplicable: 'Overmodulation (μ > 1) violates linear envelope assumption',
      };
    }
    if (!aboveThreshold) {
      return {
        applicable: false,
        value: null,
        formulaLatex: '\\frac{\\mu^2}{2+\\mu^2}',
        reasonIfInapplicable: 'Below ~10 dB envelope detector threshold',
      };
    }
    const muSq = config.amModulationIndex * config.amModulationIndex;
    return {
      applicable: true,
      value: muSq / (2 + muSq),
      formulaLatex: '\\frac{\\mu^2}{2+\\mu^2}',
    };
  }

  if (scheme === 'dsb-sc' || scheme === 'ssb') {
    return {
      applicable: true,
      value: 1,
      formulaLatex: '1',
    };
  }

  if (scheme === 'pm') {
    if (!aboveThreshold) {
      return {
        applicable: false,
        value: null,
        formulaLatex: '\\frac{1}{2}\\beta_{\\text{PM}}^2',
        reasonIfInapplicable: 'Below ~10 dB phase-demodulation threshold',
      };
    }
    if (config.pmPeakDeviationRad >= Math.PI) {
      return {
        applicable: false,
        value: null,
        formulaLatex: '\\frac{1}{2}\\beta_{\\text{PM}}^2',
        reasonIfInapplicable: 'Phase deviation ≥ π rad risks unwrapping slips',
      };
    }
    const betaPm = config.pmPeakDeviationRad;
    return {
      applicable: true,
      value: 0.5 * betaPm * betaPm,
      formulaLatex: '\\frac{1}{2}\\beta_{\\text{PM}}^2',
    };
  }

  // FM
  if (!aboveThreshold) {
    return {
      applicable: false,
      value: null,
      formulaLatex: '\\frac{3}{2}\\beta_{\\text{FM}}^2',
      reasonIfInapplicable: 'Below ~10 dB FM threshold (noise clicks dominate)',
    };
  }
  const betaFm = config.fmPeakDeviationHz / Math.max(1e-6, config.messageFreqHz);
  return {
    applicable: true,
    value: 1.5 * betaFm * betaFm,
    formulaLatex: '\\frac{3}{2}\\beta_{\\text{FM}}^2',
  };
}

function estimateSchemeBandwidths(
  scheme: Ch4ModulationScheme,
  config: AnalogPerfConfig,
  requiredMsgBwHz: number
): { channelBwHz: number; basebandBwHz: number } {
  const basebandBwHz =
    config.basebandBwMode === 'manual'
      ? Math.max(8, config.manualBasebandBwHz)
      : requiredMsgBwHz;

  let channelBwHz = 2 * requiredMsgBwHz;
  if (scheme === 'ssb') {
    channelBwHz = requiredMsgBwHz;
  } else if (scheme === 'fm') {
    channelBwHz = Math.max(
      2 * requiredMsgBwHz,
      2 * (config.fmPeakDeviationHz + requiredMsgBwHz)
    );
  } else if (scheme === 'pm') {
    const pmFreqDev = config.pmPeakDeviationRad * config.messageFreqHz;
    channelBwHz = Math.max(2 * requiredMsgBwHz, 2 * (pmFreqDev + requiredMsgBwHz));
  }

  return { channelBwHz, basebandBwHz };
}

function resolveSamplingForPerf(config: AnalogPerfConfig, sampleCountOverride?: number): {
  sampleRateHz: number;
  sampleCount: number;
} {
  const maxDev = Math.max(
    config.fmPeakDeviationHz,
    config.pmPeakDeviationRad * config.messageFreqHz,
    config.messageFreqHz * 5
  );
  const maxInterest = config.carrierFreqHz + maxDev + config.messageFreqHz * 4;
  let sampleRateHz = 32768;
  if (maxInterest > 14000) sampleRateHz = 65536;

  // Default 16384 @ 32768 Hz -> T = 0.5s, df = 2 Hz (exact integer cycles for even Hz freqs)
  const sampleCount = sampleCountOverride ?? (sampleRateHz >= 65536 ? 32768 : 16384);
  return { sampleRateHz, sampleCount };
}

function runCorePerfSimulation(
  config: AnalogPerfConfig,
  includeSpectra: boolean,
  sampleCountOverride?: number
): AnalogPerfLabResult {
  const { sampleRateHz, sampleCount } = resolveSamplingForPerf(config, sampleCountOverride);
  const dt = 1 / sampleRateHz;
  const timeSec = Array.from({ length: sampleCount }, (_, i) => i * dt);

  const msg = generateMessageVector(sampleCount, sampleRateHz, {
    waveform: config.waveform,
    amplitude: config.messageAmplitude,
    frequencyHz: config.messageFreqHz,
    dcOffset: 0,
    dutyCycle: config.dutyCycle,
  });

  // For unipolar pulse display in time domain, keep raw [0, A_m] separately for user inspection
  const msgRaw =
    config.waveform === 'pulse'
      ? generateMessageVector(sampleCount, sampleRateHz, {
          waveform: 'pulse',
          amplitude: config.messageAmplitude,
          frequencyHz: config.messageFreqHz,
          dcOffset: 0,
          dutyCycle: config.dutyCycle,
        }).samples
      : msg.samples;

  const requiredMsgBwHz = msg.effectiveBandwidthHz;
  const peakAc = Math.max(1e-6, msg.peakAbsAcV);
  const amKa = config.amModulationIndex / peakAc;
  const pmKp = config.pmPeakDeviationRad / peakAc;
  const fmKf = config.fmPeakDeviationHz / peakAc;

  const gainLinear = attenuationDbToLinearGain(config.attenuationDb);
  const oneSidedN0 = 2 * Math.max(1e-12, config.twoSidedPsdWPerHz);
  const nyquistHz = sampleRateHz / 2;

  const trim = Math.max(16, Math.floor(sampleCount * 0.05));
  const evalLen = Math.max(1, sampleCount - 2 * trim);

  const schemes: SchemePerfMetrics[] = [];
  const waveformsByScheme = {} as Record<Ch4ModulationScheme, SchemeWaveforms>;

  // Clean reference message filtered at receiver baseband BW to compute linear projection gain
  for (let sIdx = 0; sIdx < ANALOG_SCHEME_ORDER.length; sIdx++) {
    const scheme = ANALOG_SCHEME_ORDER[sIdx];
    const meta = SCHEME_DISPLAY_META[scheme];
    const { channelBwHz: rawChannelBw, basebandBwHz } = estimateSchemeBandwidths(
      scheme,
      config,
      requiredMsgBwHz
    );
    const channelBwHz = Math.min(nyquistHz * 0.9, rawChannelBw);

    // Reference message: FM quadrature discriminator measures midpoint average 0.5*(m[i-1]+m[i])
    const msgAligned =
      scheme === 'fm'
        ? msg.acSamples.map((v, idx, arr) => (idx > 0 ? 0.5 * (v + arr[idx - 1]) : v))
        : msg.acSamples;

    const msgTrimMean = (() => {
      let sum = 0;
      for (let i = trim; i < sampleCount - trim; i++) sum += msgAligned[i];
      return sum / evalLen;
    })();
    const msgRefTrimmed = msgAligned.slice(trim, sampleCount - trim).map((v) => v - msgTrimMean);
    let msgRefEnergy = 0;
    for (let i = 0; i < msgRefTrimmed.length; i++) {
      msgRefEnergy += msgRefTrimmed[i] * msgRefTrimmed[i];
    }
    msgRefEnergy = Math.max(1e-12, msgRefEnergy);

    // 1. Modulate at unit carrier amplitude first, then normalize transmitted power P_s
    const unitMod = modulateAnalogSignal(msg.acSamples, {
      scheme,
      carrierAmplitude: 1.0,
      carrierFreqHz: config.carrierFreqHz,
      sampleRateHz,
      amKa,
      ssbSideband: config.ssbSideband,
      pmKp,
      fmKf,
    });

    const unitPowerW = Math.max(1e-12, computeMeanPower(unitMod.transmitted));
    const desiredTxPowerW =
      config.comparisonBasis === 'equal-pre-snr'
        ? config.targetEqualRxPowerW * (channelBwHz / Math.max(1, requiredMsgBwHz))
        : config.targetEqualRxPowerW;

    const txScale = Math.sqrt(desiredTxPowerW / unitPowerW);
    const transmitted = unitMod.transmitted.map((v) => v * txScale);
    const transmittedPowerW = computeMeanPower(transmitted);

    // 2. Apply channel attenuation ONLY to s(t)
    const attenuated = applyChannelAttenuation(transmitted, gainLinear);
    const receivedSignalPowerW = gainLinear * gainLinear * transmittedPowerW;

    // 3. Band-limited AWGN at receiver input (independent of attenuation)
    const passbandRangeOverride =
      scheme === 'ssb'
        ? config.ssbSideband === 'usb'
          ? {
              lowHz: Math.max(0, config.carrierFreqHz),
              highHz: Math.min(nyquistHz, config.carrierFreqHz + channelBwHz),
            }
          : {
              lowHz: Math.max(0, config.carrierFreqHz - channelBwHz),
              highHz: Math.min(nyquistHz, config.carrierFreqHz),
            }
        : undefined;

    const awgn = generateBandLimitedAwgn({
      length: sampleCount,
      sampleRateHz,
      centerFreqHz: config.carrierFreqHz,
      bandwidthHz: channelBwHz,
      oneSidedN0,
      seed: config.seed + sIdx * 97,
      passbandRangeOverride,
    });

    const received = new Array<number>(sampleCount);
    for (let i = 0; i < sampleCount; i++) {
      received[i] = attenuated[i] + awgn.bandLimited[i];
    }

    const preDetectionNoisePowerW = Math.max(1e-18, awgn.measuredVariance);
    const preDetectionSnrLinear = receivedSignalPowerW / preDetectionNoisePowerW;
    const preDetectionSnrDb = toDb(preDetectionSnrLinear, -60);

    // 4. Demodulate both clean attenuated Rx and noisy Rx
    const demodCleanRaw = demodulateAnalogSignal(attenuated, {
      scheme,
      carrierFreqHz: config.carrierFreqHz,
      sampleRateHz,
      basebandCutoffHz: basebandBwHz,
    });
    const demodNoisyRaw = demodulateAnalogSignal(received, {
      scheme,
      carrierFreqHz: config.carrierFreqHz,
      sampleRateHz,
      basebandCutoffHz: basebandBwHz,
    });

    // For AM overmodulation (mu > 1), measure wideband envelope clipping harmonics too
    // so single-tone narrow LPF doesn't hide envelope rectification distortion.
    const isOvermodulated = scheme === 'am' && config.amModulationIndex > 1;
    const demodCleanForDist =
      isOvermodulated
        ? demodulateAnalogSignal(attenuated, {
            scheme: 'am',
            carrierFreqHz: config.carrierFreqHz,
            sampleRateHz,
            basebandCutoffHz: Math.max(basebandBwHz, config.messageFreqHz * 5),
          })
        : demodCleanRaw;

    // Remove interior DC offset and measure useful signal, output noise, and distortion
    let cleanMean = 0;
    let noisyMean = 0;
    let distMean = 0;
    for (let i = trim; i < sampleCount - trim; i++) {
      cleanMean += demodCleanRaw[i];
      noisyMean += demodNoisyRaw[i];
      distMean += demodCleanForDist[i];
    }
    cleanMean /= evalLen;
    noisyMean /= evalLen;
    distMean /= evalLen;

    const cleanTrim = new Array<number>(evalLen);
    const distTrim = new Array<number>(evalLen);
    const noisyTrim = new Array<number>(evalLen);
    const noiseOutTrim = new Array<number>(evalLen);

    for (let i = 0; i < evalLen; i++) {
      const c = demodCleanRaw[trim + i] - cleanMean;
      const n = demodNoisyRaw[trim + i] - noisyMean;
      cleanTrim[i] = c;
      distTrim[i] = demodCleanForDist[trim + i] - distMean;
      noisyTrim[i] = n;
      noiseOutTrim[i] = n - c;
    }

    // Linear correlation gain onto undistorted message m_ac(t)
    let dotCleanMsg = 0;
    let cleanEnergy = 0;
    let noiseOutEnergy = 0;
    for (let i = 0; i < evalLen; i++) {
      dotCleanMsg += distTrim[i] * msgRefTrimmed[i];
      cleanEnergy += distTrim[i] * distTrim[i];
      noiseOutEnergy += noiseOutTrim[i] * noiseOutTrim[i];
    }

    const alpha = dotCleanMsg / msgRefEnergy;
    let distortionEnergy = 0;
    let usefulEnergy = 0;
    for (let i = 0; i < evalLen; i++) {
      const target = alpha * msgRefTrimmed[i];
      const dist = distTrim[i] - target;
      usefulEnergy += target * target;
      distortionEnergy += dist * dist;
    }

    // Normalize display waveforms to message amplitude Volts so user can visually overlay m(t) vs m_hat(t)
    const displayGain = Math.abs(alpha) > 1e-9 ? 1 / alpha : 1;
    const demodulatedClean = demodCleanRaw.map((v) => (v - cleanMean) * displayGain);
    const demodulatedNoisy = demodNoisyRaw.map((v) => (v - noisyMean) * displayGain);

    const postDetectionSignalPowerW = usefulEnergy / evalLen;
    const postDetectionNoisePowerW = Math.max(1e-18, noiseOutEnergy / evalLen);
    const totalErrorPowerW = Math.max(1e-18, (noiseOutEnergy + distortionEnergy) / evalLen);
    const postDetectionSnrLinear = postDetectionSignalPowerW / totalErrorPowerW;
    const postDetectionSnrDb = toDb(postDetectionSnrLinear, -60);
    const distortionPct =
      cleanEnergy > 1e-12 ? Math.min(100, (distortionEnergy / cleanEnergy) * 100) : 0;

    // 5. Reference SNR = S_R / (N_0 * W_bb) and FOM = SNR_post / SNR_ref (linear)
    const referenceNoisePowerW = oneSidedN0 * basebandBwHz;
    const referenceSnrLinear = receivedSignalPowerW / Math.max(1e-18, referenceNoisePowerW);
    const referenceSnrDb = toDb(referenceSnrLinear, -60);
    const measuredFom = postDetectionSnrLinear / Math.max(1e-18, referenceSnrLinear);

    const theoreticalFom = computeTheoreticalFom(
      scheme,
      config,
      preDetectionSnrDb,
      basebandBwHz,
      requiredMsgBwHz
    );

    const isAboveThreshold =
      scheme === 'dsb-sc' || scheme === 'ssb' || preDetectionSnrDb >= 10;

    schemes.push({
      scheme,
      label: meta.label,
      demodMethod: meta.demodMethod,
      channelBandwidthHz: awgn.effectiveBandwidthHz,
      basebandBandwidthHz: basebandBwHz,
      transmittedPowerW,
      receivedSignalPowerW,
      preDetectionNoisePowerW,
      preDetectionSnrLinear,
      preDetectionSnrDb,
      postDetectionSignalPowerW,
      postDetectionNoisePowerW,
      postDetectionTotalErrorW: totalErrorPowerW,
      postDetectionSnrLinear,
      postDetectionSnrDb,
      referenceNoisePowerW,
      referenceSnrLinear,
      referenceSnrDb,
      measuredFom,
      theoreticalFom,
      distortionPct,
      isAboveThreshold,
      isOvermodulated,
    });

    waveformsByScheme[scheme] = {
      scheme,
      transmitted,
      attenuated,
      noise: awgn.bandLimited,
      received,
      demodulatedClean,
      demodulatedNoisy,
      spectra: includeSpectra
        ? {
            transmitted: computeCalibratedSpectrumAndPsd(transmitted, sampleRateHz),
            received: computeCalibratedSpectrumAndPsd(received, sampleRateHz),
            demodulated: computeCalibratedSpectrumAndPsd(
              applyLowPassFilterZeroPhase(demodulatedNoisy, sampleRateHz, basebandBwHz * 1.5),
              sampleRateHz
            ),
          }
        : {
            transmitted: {
              singleSidedFreqs: [],
              singleSidedMagV: [],
              singleSidedPsdWPerHz: [],
              twoSidedFreqs: [],
              twoSidedMagV: [],
              twoSidedPsdWPerHz: [],
              dfHz: 1,
            },
            received: {
              singleSidedFreqs: [],
              singleSidedMagV: [],
              singleSidedPsdWPerHz: [],
              twoSidedFreqs: [],
              twoSidedMagV: [],
              twoSidedPsdWPerHz: [],
              dfHz: 1,
            },
            demodulated: {
              singleSidedFreqs: [],
              singleSidedMagV: [],
              singleSidedPsdWPerHz: [],
              twoSidedFreqs: [],
              twoSidedMagV: [],
              twoSidedPsdWPerHz: [],
              dfHz: 1,
            },
          },
    };
  }

  return {
    config,
    sampleRateHz,
    sampleCount,
    timeSec,
    messageAc: msg.acSamples,
    messageRaw: msgRaw,
    messageSpectrum: includeSpectra
      ? computeCalibratedSpectrumAndPsd(msg.acSamples, sampleRateHz)
      : {
          singleSidedFreqs: [],
          singleSidedMagV: [],
          singleSidedPsdWPerHz: [],
          twoSidedFreqs: [],
          twoSidedMagV: [],
          twoSidedPsdWPerHz: [],
          dfHz: 1,
        },
    derivedBetaFm: config.fmPeakDeviationHz / Math.max(1e-6, config.messageFreqHz),
    derivedBetaPm: config.pmPeakDeviationRad,
    schemes,
    waveformsByScheme,
  };
}

export function runAnalogNoisePerformanceLab(
  config: AnalogPerfConfig
): AnalogPerfLabResult {
  return runCorePerfSimulation(config, true);
}

export function runModulationParameterSweep(config: AnalogPerfConfig): {
  axisLabel: string;
  axisUnit: string;
  points: SweepPoint[];
} {
  let values: number[] = [];
  let axisLabel = '';
  let axisUnit = '';

  switch (config.sweepAxis) {
    case 'am-index':
      axisLabel = 'AM Modulation Index μ';
      axisUnit = '';
      values = [0.2, 0.4, 0.6, 0.8, 1.0, 1.2, 1.4, 1.6];
      break;
    case 'fm-dev':
      axisLabel = 'FM Frequency Deviation Δf';
      axisUnit = 'Hz';
      values = [50, 100, 150, 200, 250, 320, 400, 500];
      break;
    case 'pm-dev':
      axisLabel = 'PM Peak Phase Deviation Δφ';
      axisUnit = 'rad';
      values = [0.5, 1.0, 1.5, 2.0, 2.5, 3.0];
      break;
    case 'attenuation':
      axisLabel = 'Channel Attenuation A_dB';
      axisUnit = 'dB';
      values = [0, 3, 6, 9, 12, 15, 18, 21, 24];
      break;
    case 'noise-psd':
      axisLabel = 'Noise PSD N₀/2';
      axisUnit = '×10⁻⁵ W/Hz';
      values = [0.5, 1.0, 2.0, 4.0, 8.0, 12.0, 18.0];
      break;
  }

  const points: SweepPoint[] = values.map((val) => {
    const nextCfg: AnalogPerfConfig = { ...config };
    if (config.sweepAxis === 'am-index') nextCfg.amModulationIndex = val;
    else if (config.sweepAxis === 'fm-dev') nextCfg.fmPeakDeviationHz = val;
    else if (config.sweepAxis === 'pm-dev') nextCfg.pmPeakDeviationRad = val;
    else if (config.sweepAxis === 'attenuation') nextCfg.attenuationDb = val;
    else if (config.sweepAxis === 'noise-psd') nextCfg.twoSidedPsdWPerHz = val * 1e-5;

    // Fast 8192-sample sweep (df = 4 Hz @ 32768 Hz)
    const res = runCorePerfSimulation(nextCfg, false, 8192);
    const byScheme = {} as SweepPoint['byScheme'];
    for (const s of res.schemes) {
      byScheme[s.scheme] = {
        preSnrDb: s.preDetectionSnrDb,
        postSnrDb: s.postDetectionSnrDb,
        measuredFom: s.measuredFom,
        theoreticalFom: s.theoreticalFom.value,
      };
    }

    return {
      paramValue: val,
      paramLabel: axisUnit ? `${val} ${axisUnit}` : `${val}`,
      byScheme,
    };
  });

  return { axisLabel, axisUnit, points };
}
