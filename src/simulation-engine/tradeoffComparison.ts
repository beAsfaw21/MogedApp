import type { SimulationConfig, SimulationResult, WaveformType } from '../types/simulation';
import type { CompetingMethodSpec, InteractiveComparisonConfig } from '../types/tradeoff';
import { createDefaultSimulationConfig, runSimulation } from './engine';
import { computeMeanPower, generateFourierPartialSum, generateSignalSample } from './signals';

export interface MethodSimulationComparisonEntry {
  method: CompetingMethodSpec;
  config: SimulationConfig;
  result: SimulationResult;
  theoreticalBandwidthHz: number;
  theoreticalEfficiencyPct: number | null;
  theoreticalFomLinear: number | null;
  theoreticalOutputSnrDb: number | null;
}

export interface SnrSweepPoint {
  channelSnrDb: number;
  metricsByMethodId: Record<
    string,
    {
      preDetectionSnrDb: number;
      postDetectionSnrDb: number;
      outputSinadDb: number;
    }
  >;
}

export interface SynchronizedComparisonReport {
  entries: MethodSimulationComparisonEntry[];
  snrSweep: SnrSweepPoint[];
  sharedAssumptions: string[];
}

export interface SharedComparisonConditions {
  waveform: WaveformType;
  messageFreqHz: number;
  harmonicsCount: number;
  amModulationIndex: number;
  fmBeta: number;
  pmDeviationRad: number;
  loPhaseErrorDeg: number;
  awgnEnabled: boolean;
  snrDb: number;
}

export function buildDefaultConditions(
  ic: InteractiveComparisonConfig
): SharedComparisonConditions {
  return {
    waveform: ic.defaultConditions.waveform ?? 'sine',
    messageFreqHz: ic.defaultConditions.messageFreqHz ?? 40,
    harmonicsCount: ic.defaultConditions.harmonicsCount ?? 7,
    amModulationIndex: ic.defaultConditions.amModulationIndex ?? 0.8,
    fmBeta: ic.defaultConditions.fmBeta ?? 3.0,
    pmDeviationRad: ic.defaultConditions.pmDeviationRad ?? 1.8,
    loPhaseErrorDeg: ic.defaultConditions.loPhaseErrorDeg ?? 0,
    awgnEnabled: ic.defaultConditions.awgnEnabled ?? true,
    snrDb: ic.defaultConditions.snrDb ?? 16,
  };
}

/**
 * Computes closed-form theoretical benchmarks for single-tone sinusoidal modulation
 * so students can directly compare theory against simulated DSP values.
 */
export function computeTheoreticalBenchmark(
  method: CompetingMethodSpec,
  conditions: SharedComparisonConditions
): {
  bandwidthHz: number;
  efficiencyPct: number | null;
  fomLinear: number | null;
  outputSnrDb: number | null;
} {
  const preset = method.simulationPreset;
  const fm = conditions.messageFreqHz;
  if (!preset) {
    return { bandwidthHz: fm, efficiencyPct: null, fomLinear: null, outputSnrDb: null };
  }

  const mod = preset.modulation;
  const mu = preset.amModulationIndex ?? conditions.amModulationIndex;
  const beta = preset.useFixedNbfmBeta ?? preset.fmBeta ?? conditions.fmBeta;
  const deltaTheta = preset.pmDeviationRad ?? conditions.pmDeviationRad;

  let bandwidthHz = fm;
  let efficiencyPct: number | null = 100;
  let fomLinear: number | null = 1;

  if (mod === 'baseband') {
    bandwidthHz = fm;
    efficiencyPct = 100;
    fomLinear = 1;
  } else if (mod === 'am') {
    bandwidthHz = 2 * fm;
    if (conditions.waveform === 'sine') {
      efficiencyPct = ((mu * mu) / (2 + mu * mu)) * 100;
      fomLinear = mu <= 1 ? (mu * mu) / (2 + mu * mu) : null;
    } else {
      efficiencyPct = null;
      fomLinear = null;
    }
  } else if (mod === 'dsb-sc') {
    bandwidthHz = 2 * fm;
    efficiencyPct = 100;
    const phiRad = ((preset.localOscPhaseErrorDeg ?? conditions.loPhaseErrorDeg) * Math.PI) / 180;
    fomLinear = preset.demodulation === 'coherent' ? Math.pow(Math.cos(phiRad), 2) : null;
  } else if (mod === 'ssb-usb' || mod === 'ssb-lsb') {
    bandwidthHz = fm;
    efficiencyPct = 100;
    fomLinear = preset.demodulation === 'coherent' ? 1.0 : null;
  } else if (mod === 'vsb') {
    bandwidthHz = 1.25 * fm;
    efficiencyPct = 100;
    fomLinear = preset.demodulation === 'coherent' ? 1.0 : null;
  } else if (mod === 'fm') {
    bandwidthHz = 2 * (beta + 1) * fm;
    efficiencyPct = 100;
    fomLinear =
      conditions.waveform === 'sine' && conditions.snrDb >= 10
        ? 1.5 * beta * beta
        : null;
  } else if (mod === 'pm') {
    bandwidthHz = 2 * (deltaTheta + 1) * fm;
    efficiencyPct = 100;
    fomLinear =
      conditions.waveform === 'sine' && conditions.snrDb >= 10
        ? 0.5 * deltaTheta * deltaTheta
        : null;
  }

  let outputSnrDb: number | null = null;
  if (conditions.awgnEnabled && fomLinear !== null && fomLinear > 0) {
    // Benchmark channel SNR gamma = S_R / (N0 * W), while simulated channel injects noise over Nyquist B_sim = fs/2.
    // Adjusted benchmark gamma referenced to pre-detection SNR over Carson BW:
    // Here we compute theoretical relative scaling from simulated pre-detection gamma_sim = P_rx / (N_0 * fm).
    outputSnrDb = conditions.snrDb + 10 * Math.log10(fomLinear);
  }

  return { bandwidthHz, efficiencyPct, fomLinear, outputSnrDb };
}

/**
 * Runs synchronized DSP simulations across multiple competing methods under strictly identical
 * source waveforms, sample rate, sample count, carrier frequency, and noise seed.
 */
export function runSynchronizedComparison(
  methods: readonly CompetingMethodSpec[],
  conditions: SharedComparisonConditions,
  options?: { includeSnrSweep?: boolean }
): SynchronizedComparisonReport {
  const activeMethods = methods.filter((m) => Boolean(m.simulationPreset));

  const buildConfigForMethod = (
    method: CompetingMethodSpec,
    snrOverrideDb?: number
  ): SimulationConfig => {
    const cfg = createDefaultSimulationConfig();
    const preset = method.simulationPreset!;
    cfg.source.waveform = conditions.waveform;
    cfg.source.frequencyHz = conditions.messageFreqHz;
    cfg.source.harmonicsCount = conditions.harmonicsCount;

    cfg.txRx.modulation = preset.modulation;
    cfg.txRx.demodulation = preset.demodulation;
    cfg.txRx.amModulationIndex = preset.amModulationIndex ?? conditions.amModulationIndex;
    cfg.txRx.fmBeta = preset.useFixedNbfmBeta ?? preset.fmBeta ?? conditions.fmBeta;
    cfg.txRx.pmDeviationRad = preset.pmDeviationRad ?? conditions.pmDeviationRad;
    cfg.txRx.localOscPhaseErrorDeg =
      preset.localOscPhaseErrorDeg ?? conditions.loPhaseErrorDeg;

    cfg.channel.awgnEnabled =
      snrOverrideDb !== undefined ? true : conditions.awgnEnabled;
    cfg.channel.snrDb = snrOverrideDb ?? conditions.snrDb;
    return cfg;
  };

  const entries: MethodSimulationComparisonEntry[] = activeMethods.map((method) => {
    const cfg = buildConfigForMethod(method);
    const result = runSimulation(cfg);
    const theory = computeTheoreticalBenchmark(method, conditions);
    return {
      method,
      config: cfg,
      result,
      theoreticalBandwidthHz: theory.bandwidthHz,
      theoreticalEfficiencyPct: theory.efficiencyPct,
      theoreticalFomLinear: theory.fomLinear,
      theoreticalOutputSnrDb: theory.outputSnrDb,
    };
  });

  const snrSweep: SnrSweepPoint[] = [];
  if (options?.includeSnrSweep && activeMethods.length > 0) {
    const snrPoints = [2, 6, 10, 14, 18, 22, 26];
    for (const snr of snrPoints) {
      const metricsByMethodId: SnrSweepPoint['metricsByMethodId'] = {};
      for (const method of activeMethods) {
        const cfg = buildConfigForMethod(method, snr);
        const res = runSimulation(cfg);
        metricsByMethodId[method.id] = {
          preDetectionSnrDb: res.measurements.preDetectionSnrDb,
          postDetectionSnrDb: res.measurements.postDetectionSnrDb,
          outputSinadDb: res.measurements.outputSinadDb,
        };
      }
      snrSweep.push({ channelSnrDb: snr, metricsByMethodId });
    }
  }

  return {
    entries,
    snrSweep,
    sharedAssumptions: [
      `Equivalent message source: ${conditions.waveform}, fm = ${conditions.messageFreqHz} Hz, Am = 1.0 V.`,
      `Identical carrier fc = 640 Hz, fs = 8192 Hz (N = 1024 samples), deterministic AWGN seed = 42.`,
      conditions.awgnEnabled
        ? `Target RF channel SNR = ${conditions.snrDb} dB referenced to total transmitted power.`
        : 'Channel AWGN noise disabled (noiseless distortion & spectral comparison).',
    ],
  };
}

export interface FourierTruncationMetrics {
  waveform: WaveformType;
  harmonicsCount: number;
  rmsErrorV: number;
  powerCapturedPct: number;
  peakOvershootPct: number;
}

/**
 * Evaluates Fourier partial-sum convergence accuracy vs. Gibbs overshoot across waveforms.
 */
export function computeFourierConvergenceMetrics(
  waveform: WaveformType,
  frequencyHz: number,
  harmonicsCount: number
): FourierTruncationMetrics {
  const cfg = createDefaultSimulationConfig();
  cfg.source.waveform = waveform;
  cfg.source.frequencyHz = frequencyHz;
  cfg.source.harmonicsCount = harmonicsCount;

  const exact: number[] = [];
  const approx: number[] = [];
  const errors: number[] = [];
  let maxApprox = 0;

  for (let i = 0; i < cfg.sampleCount; i++) {
    const t = i / cfg.sampleRateHz;
    const x = generateSignalSample(t, cfg.source);
    const xHat = generateFourierPartialSum(t, cfg.source);
    exact.push(x);
    approx.push(xHat);
    errors.push(x - xHat);
    if (Math.abs(xHat) > maxApprox) maxApprox = Math.abs(xHat);
  }

  const totalPower = Math.max(1e-9, computeMeanPower(exact));
  const errPower = computeMeanPower(errors);
  const approxPower = computeMeanPower(approx);
  const rmsErrorV = Math.sqrt(errPower);
  const powerCapturedPct = Math.min(100, (approxPower / totalPower) * 100);
  const peakOvershootPct =
    ((maxApprox - cfg.source.amplitude) / cfg.source.amplitude) * 100;

  return {
    waveform,
    harmonicsCount,
    rmsErrorV,
    powerCapturedPct,
    peakOvershootPct: Math.max(0, peakOvershootPct),
  };
}
