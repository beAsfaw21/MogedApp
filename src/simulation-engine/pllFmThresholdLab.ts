export type PllMessageWaveform = 'sine' | 'square' | 'triangle' | 'two-tone';
export type PllCoupledEditTarget = 'kf' | 'deltaF' | 'beta';
export type PllLoopFilterTopology = 'lag-lead' | 'active-pi';
export type PllLockState = 'locked' | 'slipping' | 'unlocked';
export type PllDemoId = 'pll-demo-a' | 'pll-demo-b' | 'pll-demo-c' | 'pll-demo-d';

export interface PllFmConfig {
  demoId: PllDemoId;
  // FM Input Generator
  waveform: PllMessageWaveform;
  carrierAmpAc: number; // V
  carrierFreqHz: number; // Hz (fc)
  carrierPhaseRad: number; // rad (phi_c)
  messageAmpAm: number; // V
  messageFreqHz: number; // Hz (fm or fast tone in two-tone)
  lowToneFreqHz: number; // Hz (baseband slow component in two-tone)
  kfHzPerV: number; // Hz/V
  deltaFHz: number; // Hz (kf * Am)
  beta: number; // deltaF / fm

  // Optional Channel AWGN (kept off by default for focused PLL demonstrations)
  awgnEnabled: boolean;
  cnrDb: number;
  limiterEnabled: boolean;

  // PLL Parameters
  filterTopology: PllLoopFilterTopology;
  kdVPerRad: number; // Phase detector gain (V/rad)
  kvHzPerV: number; // VCO sensitivity (Hz/V)
  vcoFreeFreqHz: number; // Free-running VCO frequency f_free (Hz)
  vcoInitPhaseRad: number; // Initial VCO phase (rad)
  loopBandwidthHz: number; // Natural frequency fn (Hz)
  dampingFactor: number; // Damping ratio zeta

  // Demo D: Lock Range vs Capture Range excursion profile
  stepDisturbanceEnabled: boolean;
  lockCaptureProfileEnabled: boolean;
  stepOffsetHz: number; // Excursion outside Lock Range
  midReturnOffsetHz: number; // Return between Capture Range and Lock Range
  insideCaptureOffsetHz: number; // Final return inside Capture Range
}

export interface PllTimeSeriesSample {
  t: number; // seconds
  message: number; // m(t)
  expectedControlV: number; // (Kf / Kv) * m(t) + (fc - f_free)/Kv
  fmClean: number; // s_FM(t)
  channelInput: number; // r(t)
  phaseDetectorOut: number; // u_pd(t)
  controlVoltage: number; // v(t) raw loop filter output
  controlVoltageAc: number; // v(t) - steady DC offset
  recoveredMessage: number; // (Kv / Kf) * controlVoltageAc
  vcoSignal: number; // cos(theta_vco)
  instInputFreqHz: number; // fc(t) + kf*m(t)
  instVcoFreqHz: number; // f_free + Kv*v(t)
  phaseErrorRad: number; // wrapped theta_in - theta_vco in [-pi, pi]
  phaseErrorUnwrappedRad: number;
  lockZonePhase: 'locked-baseline' | 'outside-lock' | 'between-capture-lock' | 'inside-capture';
}

export interface PllSpectrumPoint {
  freqHz: number;
  fmMagDb: number;
  pdMagDb: number;
  controlMagDb: number;
  recoveredMagDb: number;
  messageMagDb: number;
}

export interface PllFilterResponsePoint {
  freqHz: number;
  loopFilterMagDb: number;
  loopFilterPhaseDeg: number;
  closedLoopMagDb: number;
}

export interface PllThresholdCurvePoint {
  cnrDb: number;
  simulatedSnrOutDb: number;
  theoreticalSnrOutDb: number;
  cycleSlips: number;
  lockState: PllLockState;
}

export interface PllMetrics {
  sampleRateHz: number;
  durationSec: number;
  rfBandwidthHz: number;
  loopFilterTau1Sec: number;
  loopFilterTau2Sec: number;
  lockRangeHz: number;
  captureRangeHz: number;
  initialFreqOffsetHz: number;
  initialPhaseErrorRad: number;
  lockState: PllLockState;
  stage3MidLocked: boolean;
  stage4ReacquiredLocked: boolean;
  acquisitionTimeMs: number | null;
  cycleSlipCount: number;
  steadyStatePhaseErrorRmsRad: number;
  steadyStateFreqErrorRmsHz: number;
  steadyStateControlDcV: number;
  expectedControlDcV: number;
  expectedGainVPerUnitMsg: number;
  smallAngleMaxDiff: number;
  recoveredSnrDb: number;
  recoveredMse: number;
  recoveredCorrelation: number;
  theoreticalSnrOutDb: number;
  thresholdCnrEstimateDb: number;
}

export interface PllFmResult {
  config: PllFmConfig;
  samples: PllTimeSeriesSample[];
  spectrum: PllSpectrumPoint[];
  filterResponse: PllFilterResponsePoint[];
  thresholdCurve: PllThresholdCurvePoint[];
  metrics: PllMetrics;
}

export interface PllExperimentPreset {
  id: PllDemoId;
  code: 'A' | 'B' | 'C' | 'D';
  title: string;
  subtitle: string;
  goal: string;
  whatToWatch: string;
  patch: Partial<PllFmConfig>;
}

export const PLL_EXPERIMENTS: PllExperimentPreset[] = [
  {
    id: 'pll-demo-a',
    code: 'A',
    title: 'A. Initial Frequency Offset & Acquisition Error',
    subtitle: 'Large initial Δf pulls phase error through an acquisition transient',
    goal: 'Observe how a substantial initial frequency offset Δf_init = f_c − f_free produces an initial beat oscillation and phase error θ_e(t), which the negative-feedback loop pulls toward phase lock.',
    whatToWatch:
      'Notice the large initial frequency gap and phase-error swings in the first milliseconds, then watch f_VCO(t) pull onto f_i(t) as θ_e(t) settles.',
    patch: {
      demoId: 'pll-demo-a',
      waveform: 'sine',
      carrierAmpAc: 1.0,
      carrierFreqHz: 2000,
      carrierPhaseRad: 1.1,
      messageAmpAm: 0.4,
      messageFreqHz: 25,
      lowToneFreqHz: 25,
      kfHzPerV: 110,
      awgnEnabled: false,
      limiterEnabled: true,
      filterTopology: 'lag-lead',
      kdVPerRad: 1.2,
      kvHzPerV: 750,
      vcoFreeFreqHz: 1740,
      vcoInitPhaseRad: 0,
      loopBandwidthHz: 145,
      dampingFactor: 0.72,
      stepDisturbanceEnabled: false,
      lockCaptureProfileEnabled: false,
      stepOffsetHz: 0,
    },
  },
  {
    id: 'pll-demo-b',
    code: 'B',
    title: 'B. Loop Bandwidth & Unlocked Operation',
    subtitle: 'Insufficient loop bandwidth rejects fast variations & breaks tracking',
    goal: 'Compare an insufficiently narrow loop bandwidth f_n against a sufficiently wide f_n when the input carries high-frequency modulation components.',
    whatToWatch:
      'With narrow loop bandwidth (f_n = 38 Hz), rapid input components are rejected, θ_e(t) breaks lock/slips, and v(t) is severely distorted. Raise f_n to 280 Hz to restore clean locked tracking.',
    patch: {
      demoId: 'pll-demo-b',
      waveform: 'two-tone',
      carrierAmpAc: 1.0,
      carrierFreqHz: 2000,
      carrierPhaseRad: 0,
      messageAmpAm: 1.0,
      messageFreqHz: 170,
      lowToneFreqHz: 30,
      kfHzPerV: 320,
      awgnEnabled: false,
      limiterEnabled: true,
      filterTopology: 'lag-lead',
      kdVPerRad: 1.2,
      kvHzPerV: 900,
      vcoFreeFreqHz: 2000,
      vcoInitPhaseRad: 0,
      loopBandwidthHz: 38,
      dampingFactor: 0.7,
      stepDisturbanceEnabled: false,
      lockCaptureProfileEnabled: false,
      stepOffsetHz: 0,
    },
  },
  {
    id: 'pll-demo-c',
    code: 'C',
    title: 'C. Small Phase Error & Message Reconstruction',
    subtitle: 'Linear locked tracking gives v(t) ≈ [Kf / Kv] m(t)',
    goal: 'Verify that when locked with small phase error (sin θ_e ≈ θ_e), the PLL output control voltage v(t) is directly proportional to the message m(t) with scale Kf / Kv.',
    whatToWatch:
      'Adjust Kf and Kv and observe v(t) scaling identically to the theoretical [Kf / Kv] m(t) dashed reference while |θ_e(t)| stays small.',
    patch: {
      demoId: 'pll-demo-c',
      waveform: 'sine',
      carrierAmpAc: 1.0,
      carrierFreqHz: 2000,
      carrierPhaseRad: 0,
      messageAmpAm: 1.0,
      messageFreqHz: 35,
      lowToneFreqHz: 35,
      kfHzPerV: 180,
      awgnEnabled: false,
      limiterEnabled: true,
      filterTopology: 'lag-lead',
      kdVPerRad: 1.2,
      kvHzPerV: 900,
      vcoFreeFreqHz: 2000,
      vcoInitPhaseRad: 0,
      loopBandwidthHz: 280,
      dampingFactor: 0.75,
      stepDisturbanceEnabled: false,
      lockCaptureProfileEnabled: false,
      stepOffsetHz: 0,
    },
  },
  {
    id: 'pll-demo-d',
    code: 'D',
    title: 'D. Exiting Lock Range & Re-entering Capture Range',
    subtitle: 'Distinguishing Lock Range (±Δf_L) from narrower Capture Range (±Δf_C)',
    goal: 'Sweep the input frequency outside Lock Range (±Δf_L) to break tracking, pause between Capture Range and Lock Range to confirm it stays unlocked, then re-enter Capture Range (±Δf_C) to reacquire lock.',
    whatToWatch:
      'In Phase 3 (between ±Δf_C and ±Δf_L), the unlocked loop STILL cannot lock until Phase 4 brings the input inside ±Δf_C.',
    patch: {
      demoId: 'pll-demo-d',
      waveform: 'sine',
      carrierAmpAc: 1.0,
      carrierFreqHz: 2000,
      carrierPhaseRad: 0,
      messageAmpAm: 0.25,
      messageFreqHz: 30,
      lowToneFreqHz: 30,
      kfHzPerV: 100,
      awgnEnabled: false,
      limiterEnabled: true,
      filterTopology: 'lag-lead',
      kdVPerRad: 1.0,
      kvHzPerV: 700,
      vcoFreeFreqHz: 2000,
      vcoInitPhaseRad: 0,
      loopBandwidthHz: 95,
      dampingFactor: 0.7,
      stepDisturbanceEnabled: true,
      lockCaptureProfileEnabled: true,
      stepOffsetHz: 860,
      midReturnOffsetHz: 520,
      insideCaptureOffsetHz: 110,
    },
  },
];

export function createDefaultPllFmConfig(): PllFmConfig {
  const first = PLL_EXPERIMENTS[0].patch;
  const kf = first.kfHzPerV ?? 110;
  const am = first.messageAmpAm ?? 0.4;
  const fm = first.messageFreqHz ?? 25;
  const deltaF = kf * am;
  return {
    demoId: 'pll-demo-a',
    waveform: 'sine',
    carrierAmpAc: 1.0,
    carrierFreqHz: 2000,
    carrierPhaseRad: 1.1,
    messageAmpAm: am,
    messageFreqHz: fm,
    lowToneFreqHz: 25,
    kfHzPerV: kf,
    deltaFHz: deltaF,
    beta: deltaF / fm,
    awgnEnabled: false,
    cnrDb: 24,
    limiterEnabled: true,
    filterTopology: 'lag-lead',
    kdVPerRad: 1.2,
    kvHzPerV: 750,
    vcoFreeFreqHz: 1740,
    vcoInitPhaseRad: 0,
    loopBandwidthHz: 145,
    dampingFactor: 0.72,
    stepDisturbanceEnabled: false,
    lockCaptureProfileEnabled: false,
    stepOffsetHz: 860,
    midReturnOffsetHz: 520,
    insideCaptureOffsetHz: 110,
    ...first,
  };
}

export function reconcilePllFmCoupling(
  config: PllFmConfig,
  edited: PllCoupledEditTarget | 'am' | 'fm'
): PllFmConfig {
  const Am = Math.max(0.1, config.messageAmpAm);
  const fm = Math.max(5, config.messageFreqHz);
  let kf = Math.max(5, config.kfHzPerV);
  let deltaF = Math.max(5, config.deltaFHz);
  let beta = Math.max(0.05, config.beta);

  if (edited === 'kf' || edited === 'am') {
    deltaF = kf * Am;
    beta = deltaF / fm;
  } else if (edited === 'deltaF') {
    kf = deltaF / Am;
    beta = deltaF / fm;
  } else if (edited === 'beta') {
    deltaF = beta * fm;
    kf = deltaF / Am;
  } else if (edited === 'fm') {
    deltaF = kf * Am;
    beta = deltaF / fm;
  }

  return {
    ...config,
    messageAmpAm: Am,
    messageFreqHz: fm,
    kfHzPerV: kf,
    deltaFHz: deltaF,
    beta,
  };
}

function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleWaveform(
  waveform: PllMessageWaveform,
  freqHz: number,
  lowToneFreqHz: number,
  amp: number,
  t: number
): number {
  if (waveform === 'two-tone') {
    return (
      amp *
      (0.55 * Math.sin(2 * Math.PI * lowToneFreqHz * t) +
        0.55 * Math.sin(2 * Math.PI * freqHz * t))
    );
  }
  const phase = ((t * freqHz) % 1 + 1) % 1;
  if (waveform === 'sine') {
    return amp * Math.sin(2 * Math.PI * freqHz * t);
  }
  if (waveform === 'square') {
    let sum = 0;
    for (let k = 1; k <= 15; k += 2) {
      sum += Math.sin(2 * Math.PI * k * freqHz * t) / k;
    }
    return amp * (4 / Math.PI) * sum;
  }
  return amp * (1 - 4 * Math.abs(Math.round(phase - 0.25) - (phase - 0.25)));
}

function wrapToPi(rad: number): number {
  let x = (rad + Math.PI) % (2 * Math.PI);
  if (x < 0) x += 2 * Math.PI;
  return x - Math.PI;
}

function radix2Fft(re: Float64Array, im: Float64Array, inverse = false): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) {
      j ^= bit;
    }
    j ^= bit;
    if (i < j) {
      const tr = re[i];
      re[i] = re[j];
      re[j] = tr;
      const ti = im[i];
      im[i] = im[j];
      im[j] = ti;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = ((inverse ? 2 : -2) * Math.PI) / len;
    const wLenRe = Math.cos(ang);
    const wLenIm = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let wRe = 1;
      let wIm = 0;
      for (let j = 0; j < len / 2; j++) {
        const uRe = re[i + j];
        const uIm = im[i + j];
        const vRe = re[i + j + len / 2] * wRe - im[i + j + len / 2] * wIm;
        const vIm = re[i + j + len / 2] * wIm + im[i + j + len / 2] * wRe;
        re[i + j] = uRe + vRe;
        im[i + j] = uIm + vIm;
        re[i + j + len / 2] = uRe - vRe;
        im[i + j + len / 2] = uIm - vIm;
        const nextWRe = wRe * wLenRe - wIm * wLenIm;
        wIm = wRe * wLenIm + wIm * wLenRe;
        wRe = nextWRe;
      }
    }
  }
  if (inverse) {
    for (let i = 0; i < n; i++) {
      re[i] /= n;
      im[i] /= n;
    }
  }
}

function generateBandlimitedAwgn(
  n: number,
  fs: number,
  fc: number,
  rfBwHz: number,
  targetSignalPower: number,
  cnrDb: number,
  seed: number
): Float64Array {
  const rand = createMulberry32(seed);
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  for (let i = 0; i < n; i += 2) {
    const u1 = Math.max(1e-12, rand());
    const u2 = rand();
    const r = Math.sqrt(-2 * Math.log(u1));
    re[i] = r * Math.cos(2 * Math.PI * u2);
    if (i + 1 < n) {
      re[i + 1] = r * Math.sin(2 * Math.PI * u2);
    }
  }

  radix2Fft(re, im, false);
  const df = fs / n;
  const fLow = Math.max(20, fc - rfBwHz * 0.55);
  const fHigh = Math.min(fs * 0.48, fc + rfBwHz * 0.55);
  for (let k = 0; k < n; k++) {
    const f = k <= n / 2 ? k * df : (n - k) * df;
    if (f < fLow || f > fHigh) {
      re[k] = 0;
      im[k] = 0;
    }
  }
  radix2Fft(re, im, true);

  let pNoise = 0;
  for (let i = 0; i < n; i++) {
    pNoise += re[i] * re[i];
  }
  pNoise = Math.max(1e-18, pNoise / n);

  const cnrLin = Math.pow(10, cnrDb / 10);
  const desiredNoisePower = targetSignalPower / Math.max(1e-6, cnrLin);
  const scale = Math.sqrt(desiredNoisePower / pNoise);
  for (let i = 0; i < n; i++) {
    re[i] *= scale;
  }
  return re;
}

interface CoreLoopRunOutput {
  samples: PllTimeSeriesSample[];
  sampleRateHz: number;
  durationSec: number;
  rfBandwidthHz: number;
  tau1Sec: number;
  tau2Sec: number;
  lockRangeHz: number;
  captureRangeHz: number;
  lockState: PllLockState;
  stage3MidLocked: boolean;
  stage4ReacquiredLocked: boolean;
  acquisitionTimeMs: number | null;
  cycleSlipCount: number;
  steadyPhaseErrRmsRad: number;
  steadyFreqErrRmsHz: number;
  steadyControlDcV: number;
  expectedControlDcV: number;
  smallAngleMaxDiff: number;
  recoveredSnrDb: number;
  recoveredMse: number;
  recoveredCorrelation: number;
}

function runCorePllSimulation(
  cfg: PllFmConfig,
  seed: number,
  lightweight = false
): CoreLoopRunOutput {
  const N = 2048;
  let durationSec = 0.1;
  if (cfg.lockCaptureProfileEnabled) {
    durationSec = 0.16;
  } else if (cfg.waveform === 'two-tone') {
    durationSec = 0.1;
  } else {
    const messageCycles = Math.max(3, Math.min(5, Math.round(cfg.messageFreqHz * 0.085)));
    durationSec = Math.max(0.06, messageCycles / Math.max(10, cfg.messageFreqHz));
  }
  const fs = N / durationSec;
  const dt = 1 / fs;

  const rfBandwidthHz = Math.max(
    120,
    2 * (cfg.deltaFHz + cfg.messageFreqHz * (cfg.waveform === 'sine' ? 1 : 2.5))
  );

  const Kd = Math.max(0.1, cfg.kdVPerRad);
  const Kv = Math.max(50, cfg.kvHzPerV);
  const KvRad = 2 * Math.PI * Kv;
  const Kloop = Kd * KvRad; // rad/s
  const omegaN = 2 * Math.PI * Math.max(15, cfg.loopBandwidthHz);
  const zeta = Math.max(0.15, Math.min(2.0, cfg.dampingFactor));

  const tau1 = Math.max(1e-5, Kloop / (omegaN * omegaN));
  const tau2 =
    cfg.filterTopology === 'active-pi'
      ? (2 * zeta) / omegaN
      : Math.max(0.05 / omegaN, (2 * zeta) / omegaN - 1 / Kloop);

  // Hold-in (lock) range and capture range
  const lockRangeHz = Kd * Kv;
  const captureRangeHz =
    cfg.filterTopology === 'active-pi'
      ? lockRangeHz * 0.95
      : Math.min(
          lockRangeHz * 0.92,
          Math.max(
            0.2 * lockRangeHz,
            lockRangeHz * Math.sqrt(Math.min(1, (tau2 + 1 / Kloop) / tau1))
          )
        );

  const mArr = new Float64Array(N);
  const instFcArr = new Float64Array(N);
  const thetaInArr = new Float64Array(N);
  const fmCleanArr = new Float64Array(N);
  const zoneArr: PllTimeSeriesSample['lockZonePhase'][] = new Array(N);

  let thetaIn = cfg.carrierPhaseRad;
  let fmPowerSum = 0;

  for (let i = 0; i < N; i++) {
    const t = i * dt;
    const m = sampleWaveform(cfg.waveform, cfg.messageFreqHz, cfg.lowToneFreqHz, cfg.messageAmpAm, t);
    mArr[i] = m;

    let fStep = 0;
    let zone: PllTimeSeriesSample['lockZonePhase'] = 'locked-baseline';
    if (cfg.lockCaptureProfileEnabled) {
      const frac = i / N;
      if (frac < 0.2) {
        fStep = 0;
        zone = 'locked-baseline';
      } else if (frac < 0.46) {
        fStep = cfg.stepOffsetHz;
        zone = 'outside-lock';
      } else if (frac < 0.72) {
        fStep = cfg.midReturnOffsetHz;
        zone = 'between-capture-lock';
      } else {
        fStep = cfg.insideCaptureOffsetHz;
        zone = 'inside-capture';
      }
    } else if (cfg.stepDisturbanceEnabled) {
      if (i >= Math.floor(N * 0.3) && i < Math.floor(N * 0.62)) {
        fStep = cfg.stepOffsetHz;
        zone = 'outside-lock';
      }
    }
    zoneArr[i] = zone;

    const instFc = cfg.carrierFreqHz + fStep + cfg.kfHzPerV * m;
    instFcArr[i] = instFc;

    const sClean = cfg.carrierAmpAc * Math.cos(thetaIn);
    fmCleanArr[i] = sClean;
    thetaInArr[i] = thetaIn;
    fmPowerSum += sClean * sClean;

    thetaIn += 2 * Math.PI * instFc * dt;
  }

  const signalPower = Math.max(1e-9, fmPowerSum / N);
  const noiseArr = cfg.awgnEnabled
    ? generateBandlimitedAwgn(N, fs, cfg.carrierFreqHz, rfBandwidthHz, signalPower, cfg.cnrDb, seed)
    : new Float64Array(N);

  const channelArr = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    channelArr[i] = fmCleanArr[i] + noiseArr[i];
  }

  const limiterScale = new Float64Array(N);
  if (cfg.limiterEnabled) {
    const hRe = new Float64Array(N);
    const hIm = new Float64Array(N);
    hRe.set(channelArr);
    radix2Fft(hRe, hIm, false);
    for (let k = 0; k < N; k++) {
      if (k === 0 || k === N / 2) {
        // Keep DC/Nyquist
      } else if (k < N / 2) {
        hRe[k] *= 2;
        hIm[k] *= 2;
      } else {
        hRe[k] = 0;
        hIm[k] = 0;
      }
    }
    radix2Fft(hRe, hIm, true);
    for (let i = 0; i < N; i++) {
      const env = Math.hypot(hRe[i], hIm[i]);
      limiterScale[i] = env > 1e-4 ? 1 / env : 1 / Math.max(0.1, cfg.carrierAmpAc);
    }
  } else {
    const norm = 1 / Math.max(0.1, cfg.carrierAmpAc);
    for (let i = 0; i < N; i++) {
      limiterScale[i] = norm;
    }
  }

  let thetaVco = cfg.vcoInitPhaseRad;
  let filterState = 0;
  let prevPd = 0;
  let controlV = 0;

  const fGuard = Math.max((omegaN / (2 * Math.PI)) * 3.8, cfg.carrierFreqHz * 0.65);
  const alphaGuard = (2 * Math.PI * fGuard * dt) / (1 + 2 * Math.PI * fGuard * dt);
  let guardStage1 = 0;
  let filteredControl = 0;

  const pdOutArr = new Float64Array(N);
  const ctrlRawArr = new Float64Array(N);
  const vcoArr = new Float64Array(N);
  const vcoFreqArr = new Float64Array(N);
  const phaseErrWrappedArr = new Float64Array(N);
  const phaseErrUnwrappedArr = new Float64Array(N);

  for (let i = 0; i < N; i++) {
    const rScaled = channelArr[i] * limiterScale[i];
    const vcoCos = Math.cos(thetaVco);
    const vcoQuad = -Math.sin(thetaVco);

    const uPd = 2 * Kd * rScaled * vcoQuad;
    pdOutArr[i] = uPd;

    if (cfg.filterTopology === 'active-pi') {
      filterState += ((0.5 * dt) / tau1) * (uPd + prevPd);
      controlV = filterState + (tau2 / tau1) * uPd;
    } else {
      const cDirect = tau2 / tau1;
      const aPole = dt / (2 * tau1 + dt);
      const decay = (2 * tau1 - dt) / (2 * tau1 + dt);
      filterState = decay * filterState + (1 - cDirect) * aPole * (uPd + prevPd);
      controlV = filterState + cDirect * uPd;
    }
    prevPd = uPd;

    guardStage1 += alphaGuard * (controlV - guardStage1);
    filteredControl += alphaGuard * (guardStage1 - filteredControl);
    ctrlRawArr[i] = filteredControl;
    vcoArr[i] = vcoCos;

    const instVcoFreq = cfg.vcoFreeFreqHz + Kv * filteredControl;
    vcoFreqArr[i] = instVcoFreq;

    const rawDiff = thetaInArr[i] - thetaVco;
    phaseErrWrappedArr[i] = wrapToPi(rawDiff);
    phaseErrUnwrappedArr[i] = rawDiff;

    thetaVco += 2 * Math.PI * instVcoFreq * dt;
  }

  const samplesPerCycle = Math.max(10, Math.round(fs / Math.max(5, cfg.messageFreqHz)));
  const minSteadyStart = Math.floor(N * 0.42);
  const availableSteadySamples = N - minSteadyStart;
  const fullSteadyCycles = Math.max(1, Math.floor(availableSteadySamples / samplesPerCycle));
  const steadyStart = Math.max(0, N - fullSteadyCycles * samplesPerCycle);
  const steadyEnd = cfg.lockCaptureProfileEnabled
    ? Math.floor(N * 0.2)
    : cfg.stepDisturbanceEnabled
      ? Math.floor(N * 0.28)
      : N;
  const evalStart = cfg.lockCaptureProfileEnabled
    ? Math.floor(N * 0.84)
    : cfg.stepDisturbanceEnabled
      ? Math.floor(N * 0.72)
      : steadyStart;
  const evalEnd = N;

  let cycleSlipCount = 0;
  let lastSlipAnchor = phaseErrUnwrappedArr[evalStart];
  for (let i = evalStart + 1; i < evalEnd; i++) {
    const delta = phaseErrUnwrappedArr[i] - lastSlipAnchor;
    if (Math.abs(delta) >= Math.PI * 1.85) {
      cycleSlipCount += Math.max(1, Math.round(Math.abs(delta) / (2 * Math.PI)));
      lastSlipAnchor = phaseErrUnwrappedArr[i];
    }
  }

  if (cfg.stepDisturbanceEnabled || cfg.lockCaptureProfileEnabled) {
    let totalSlipsAll = 0;
    const slipWinStart = Math.floor(N * 0.22);
    const slipWinEnd = Math.floor(N * 0.7);
    let anchor = phaseErrUnwrappedArr[slipWinStart];
    for (let i = slipWinStart + 1; i < slipWinEnd; i++) {
      const d = phaseErrUnwrappedArr[i] - anchor;
      if (Math.abs(d) >= Math.PI * 1.85) {
        totalSlipsAll += 1;
        anchor = phaseErrUnwrappedArr[i];
      }
    }
    cycleSlipCount = Math.max(cycleSlipCount, totalSlipsAll);
  }

  let phaseErrSqSum = 0;
  let freqErrSqSum = 0;
  let ctrlDcSum = 0;
  let msgMean = 0;
  let smallAngleMaxDiff = 0;
  const evalLen = Math.max(1, evalEnd - evalStart);

  for (let i = evalStart; i < evalEnd; i++) {
    const pe = phaseErrWrappedArr[i];
    phaseErrSqSum += pe * pe;
    smallAngleMaxDiff = Math.max(smallAngleMaxDiff, Math.abs(Math.sin(pe) - pe));
    const fe = instFcArr[i] - vcoFreqArr[i];
    freqErrSqSum += fe * fe;
    ctrlDcSum += ctrlRawArr[i];
    msgMean += mArr[i];
  }
  const steadyPhaseErrRmsRad = Math.sqrt(phaseErrSqSum / evalLen);
  const steadyFreqErrRmsHz = Math.sqrt(freqErrSqSum / evalLen);
  const steadyControlDcV = ctrlDcSum / evalLen;
  msgMean /= evalLen;

  const tailOffsetHz = cfg.lockCaptureProfileEnabled ? cfg.insideCaptureOffsetHz : 0;
  const expectedControlDcV = (cfg.carrierFreqHz + tailOffsetHz - cfg.vcoFreeFreqHz) / Kv;

  // Recover scaled message m_hat(t) = (Kv / Kf) * (v(t) - DC) + mean(m)
  const scaleToMsg = Kv / Math.max(1e-6, cfg.kfHzPerV);
  const rawRecArr = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    rawRecArr[i] = scaleToMsg * (ctrlRawArr[i] - steadyControlDcV) + msgMean;
  }
  const wAudioHz = Math.min(
    cfg.carrierFreqHz * 0.38,
    Math.max(cfg.messageFreqHz * (cfg.waveform === 'sine' ? 1.8 : 4.5), 140)
  );
  const lpfRe = new Float64Array(N);
  const lpfIm = new Float64Array(N);
  lpfRe.set(rawRecArr);
  radix2Fft(lpfRe, lpfIm, false);
  const dfLpf = fs / N;
  for (let k = 0; k < N; k++) {
    const f = k <= N / 2 ? k * dfLpf : (N - k) * dfLpf;
    const h = 1 / Math.sqrt(1 + Math.pow(f / wAudioHz, 8));
    lpfRe[k] *= h;
    lpfIm[k] *= h;
  }
  radix2Fft(lpfRe, lpfIm, true);
  const recMsgArr = lpfRe;

  // Acquisition time
  const sustainSamples = Math.max(12, Math.round(0.003 * fs));
  let acquisitionTimeMs: number | null = null;
  const acqSearchLimit = cfg.lockCaptureProfileEnabled
    ? steadyEnd
    : cfg.stepDisturbanceEnabled
      ? steadyEnd
      : N - sustainSamples;
  for (let i = 0; i < acqSearchLimit; i++) {
    let ok = true;
    for (let j = i; j < Math.min(N, i + sustainSamples); j++) {
      if (Math.abs(phaseErrWrappedArr[j]) > 0.65) {
        ok = false;
        break;
      }
    }
    if (ok) {
      acquisitionTimeMs = i * dt * 1000;
      break;
    }
  }

  // Stage 3 & Stage 4 status for Demo D
  let stage3MidLocked = true;
  let stage4ReacquiredLocked = true;
  if (cfg.lockCaptureProfileEnabled) {
    const s3Start = Math.floor(N * 0.52);
    const s3End = Math.floor(N * 0.71);
    let s3ErrSq = 0;
    let s3Slips = 0;
    let anchor = phaseErrUnwrappedArr[s3Start];
    for (let i = s3Start; i < s3End; i++) {
      s3ErrSq += phaseErrWrappedArr[i] * phaseErrWrappedArr[i];
      if (Math.abs(phaseErrUnwrappedArr[i] - anchor) >= Math.PI * 1.85) {
        s3Slips += 1;
        anchor = phaseErrUnwrappedArr[i];
      }
    }
    const s3Rms = Math.sqrt(s3ErrSq / Math.max(1, s3End - s3Start));
    stage3MidLocked = s3Slips === 0 && s3Rms < 0.55;

    const s4Start = Math.floor(N * 0.86);
    let s4ErrSq = 0;
    for (let i = s4Start; i < N; i++) {
      s4ErrSq += phaseErrWrappedArr[i] * phaseErrWrappedArr[i];
    }
    const s4Rms = Math.sqrt(s4ErrSq / Math.max(1, N - s4Start));
    stage4ReacquiredLocked = s4Rms < 0.55;
  }

  const maxLag = Math.min(Math.floor(evalLen * 0.25), Math.round(0.008 * fs));
  let bestLag = 0;
  let bestCross = -Infinity;
  for (let lag = 0; lag <= maxLag; lag++) {
    let c = 0;
    for (let i = evalStart + lag; i < evalEnd; i++) {
      c += mArr[i - lag] * recMsgArr[i];
    }
    if (c > bestCross) {
      bestCross = c;
      bestLag = lag;
    }
  }

  let refP = 0;
  let errP = 0;
  let recP = 0;
  let cross = 0;
  const alignedLen = Math.max(1, evalEnd - (evalStart + bestLag));
  for (let i = evalStart + bestLag; i < evalEnd; i++) {
    const m = mArr[i - bestLag];
    const r = recMsgArr[i];
    const d = r - m;
    refP += m * m;
    recP += r * r;
    errP += d * d;
    cross += m * r;
  }
  const recoveredMse = errP / alignedLen;
  const recoveredSnrDb = Math.max(
    -15,
    Math.min(55, 10 * Math.log10(Math.max(1e-12, refP) / Math.max(1e-12, errP)))
  );
  const recoveredCorrelation =
    refP > 1e-12 && recP > 1e-12 ? cross / Math.sqrt(refP * recP) : 0;

  let lockState: PllLockState = 'locked';
  if (cfg.lockCaptureProfileEnabled) {
    lockState = stage4ReacquiredLocked ? 'locked' : 'unlocked';
  } else if (cfg.stepDisturbanceEnabled) {
    let tailErrSq = 0;
    const tailStart = Math.floor(N * 0.78);
    const tailLen = Math.max(1, N - tailStart);
    for (let i = tailStart; i < N; i++) {
      tailErrSq += phaseErrWrappedArr[i] * phaseErrWrappedArr[i];
    }
    const tailRms = Math.sqrt(tailErrSq / tailLen);
    lockState = tailRms < 0.55 ? 'locked' : tailRms < 1.1 ? 'slipping' : 'unlocked';
  } else if (
    cycleSlipCount >= 3 ||
    steadyPhaseErrRmsRad >= 0.85 ||
    (cfg.waveform === 'two-tone' && recoveredCorrelation < 0.75)
  ) {
    lockState = 'unlocked';
  } else if (cycleSlipCount >= 1 || steadyPhaseErrRmsRad >= 0.52) {
    lockState = 'slipping';
  }

  if (lightweight) {
    return {
      samples: [],
      sampleRateHz: fs,
      durationSec,
      rfBandwidthHz,
      tau1Sec: tau1,
      tau2Sec: tau2,
      lockRangeHz,
      captureRangeHz,
      lockState,
      stage3MidLocked,
      stage4ReacquiredLocked,
      acquisitionTimeMs,
      cycleSlipCount,
      steadyPhaseErrRmsRad,
      steadyFreqErrRmsHz,
      steadyControlDcV,
      expectedControlDcV,
      smallAngleMaxDiff,
      recoveredSnrDb,
      recoveredMse,
      recoveredCorrelation,
    };
  }

  const expectedSlope = cfg.kfHzPerV / Kv;
  const staticDc = (cfg.carrierFreqHz - cfg.vcoFreeFreqHz) / Kv;
  const samples: PllTimeSeriesSample[] = new Array(N);
  for (let i = 0; i < N; i++) {
    samples[i] = {
      t: i * dt,
      message: mArr[i],
      expectedControlV: expectedSlope * mArr[i] + staticDc,
      fmClean: fmCleanArr[i],
      channelInput: channelArr[i],
      phaseDetectorOut: pdOutArr[i],
      controlVoltage: ctrlRawArr[i],
      controlVoltageAc: ctrlRawArr[i] - steadyControlDcV,
      recoveredMessage: recMsgArr[i],
      vcoSignal: vcoArr[i],
      instInputFreqHz: instFcArr[i],
      instVcoFreqHz: vcoFreqArr[i],
      phaseErrorRad: phaseErrWrappedArr[i],
      phaseErrorUnwrappedRad: phaseErrUnwrappedArr[i],
      lockZonePhase: zoneArr[i],
    };
  }

  return {
    samples,
    sampleRateHz: fs,
    durationSec,
    rfBandwidthHz,
    tau1Sec: tau1,
    tau2Sec: tau2,
    lockRangeHz,
    captureRangeHz,
    lockState,
    stage3MidLocked,
    stage4ReacquiredLocked,
    acquisitionTimeMs,
    cycleSlipCount,
    steadyPhaseErrRmsRad,
    steadyFreqErrRmsHz,
    steadyControlDcV,
    expectedControlDcV,
    smallAngleMaxDiff,
    recoveredSnrDb,
    recoveredMse,
    recoveredCorrelation,
  };
}

export function computeTheoreticalFmSnrOutDb(
  cfg: PllFmConfig,
  cnrDb: number,
  rfBandwidthHz: number
): number {
  const W = Math.max(5, cfg.messageFreqHz * (cfg.waveform === 'sine' ? 1 : 2));
  const cnrLin = Math.pow(10, cnrDb / 10);
  const snrOutLin = 1.5 * cfg.beta * cfg.beta * (rfBandwidthHz / W) * cnrLin;
  return 10 * Math.log10(Math.max(1e-6, snrOutLin));
}

export function runPllFmThresholdLab(config: PllFmConfig): PllFmResult {
  const cfg = reconcilePllFmCoupling(config, 'kf');
  const core = runCorePllSimulation(cfg, 1337, false);

  const theoreticalSnrOutDb = computeTheoreticalFmSnrOutDb(
    cfg,
    cfg.awgnEnabled ? cfg.cnrDb : 30,
    core.rfBandwidthHz
  );

  return {
    config: cfg,
    samples: core.samples,
    spectrum: [],
    filterResponse: [],
    thresholdCurve: [],
    metrics: {
      sampleRateHz: core.sampleRateHz,
      durationSec: core.durationSec,
      rfBandwidthHz: core.rfBandwidthHz,
      loopFilterTau1Sec: core.tau1Sec,
      loopFilterTau2Sec: core.tau2Sec,
      lockRangeHz: core.lockRangeHz,
      captureRangeHz: core.captureRangeHz,
      initialFreqOffsetHz: cfg.carrierFreqHz - cfg.vcoFreeFreqHz,
      initialPhaseErrorRad: wrapToPi(cfg.carrierPhaseRad - cfg.vcoInitPhaseRad),
      lockState: core.lockState,
      stage3MidLocked: core.stage3MidLocked,
      stage4ReacquiredLocked: core.stage4ReacquiredLocked,
      acquisitionTimeMs: core.acquisitionTimeMs,
      cycleSlipCount: core.cycleSlipCount,
      steadyStatePhaseErrorRmsRad: core.steadyPhaseErrRmsRad,
      steadyStateFreqErrorRmsHz: core.steadyFreqErrRmsHz,
      steadyStateControlDcV: core.steadyControlDcV,
      expectedControlDcV: core.expectedControlDcV,
      expectedGainVPerUnitMsg: cfg.kfHzPerV / Math.max(1e-6, cfg.kvHzPerV),
      smallAngleMaxDiff: core.smallAngleMaxDiff,
      recoveredSnrDb: core.recoveredSnrDb,
      recoveredMse: core.recoveredMse,
      recoveredCorrelation: core.recoveredCorrelation,
      theoreticalSnrOutDb,
      thresholdCnrEstimateDb: 8,
    },
  };
}
