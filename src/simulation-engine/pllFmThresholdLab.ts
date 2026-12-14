export type PllMessageWaveform = 'sine' | 'square' | 'triangle';
export type PllCoupledEditTarget = 'kf' | 'deltaF' | 'beta';
export type PllLoopFilterTopology = 'lag-lead' | 'active-pi';
export type PllLockState = 'locked' | 'slipping' | 'unlocked';
export type PllBlockId = 'fm-input' | 'phase-detector' | 'loop-filter' | 'control-voltage' | 'vco';

export interface PllFmConfig {
  // FM Input Generator
  waveform: PllMessageWaveform;
  carrierAmpAc: number; // V
  carrierFreqHz: number; // Hz (fc)
  carrierPhaseRad: number; // rad (phi_c)
  messageAmpAm: number; // V
  messageFreqHz: number; // Hz (fm)
  kfHzPerV: number; // Hz/V
  deltaFHz: number; // Hz (kf * Am)
  beta: number; // deltaF / fm

  // Channel AWGN
  awgnEnabled: boolean;
  cnrDb: number; // Pre-detection CNR in dB
  limiterEnabled: boolean; // Hard/soft envelope limiter before Phase Detector

  // PLL Parameters
  filterTopology: PllLoopFilterTopology;
  kdVPerRad: number; // Phase detector gain (V/rad)
  kvHzPerV: number; // VCO sensitivity (Hz/V)
  vcoFreeFreqHz: number; // Free-running VCO frequency f_free (Hz)
  vcoInitPhaseRad: number; // Initial VCO phase (rad)
  loopBandwidthHz: number; // Natural frequency fn (Hz)
  dampingFactor: number; // Damping ratio zeta

  // Optional dynamic step-disturbance scenario (for Loss-of-Lock & Reacquisition experiment)
  stepDisturbanceEnabled: boolean;
  stepOffsetHz: number; // Temporary carrier step outside/inside lock range during middle third
}

export interface PllTimeSeriesSample {
  t: number; // seconds
  message: number; // m(t)
  fmClean: number; // s_FM(t)
  channelInput: number; // r(t) = s_FM(t) + n(t)
  phaseDetectorOut: number; // u_pd(t)
  controlVoltage: number; // v(t) raw loop filter output
  recoveredMessage: number; // calibrated & AC-coupled m_hat(t)
  vcoSignal: number; // cos(theta_vco)
  instInputFreqHz: number; // fc(t) + kf*m(t)
  instVcoFreqHz: number; // f_free + Kv*v(t)
  phaseErrorRad: number; // wrapped theta_in - theta_vco in [-pi, pi]
  phaseErrorUnwrappedRad: number; // unwrapped difference for cycle-slip detection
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
  lockState: PllLockState;
  acquisitionTimeMs: number | null;
  cycleSlipCount: number;
  steadyStatePhaseErrorRmsRad: number;
  steadyStateFreqErrorRmsHz: number;
  steadyStateControlDcV: number;
  expectedControlDcV: number;
  expectedGainVPerUnitMsg: number;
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
  id: string;
  title: string;
  subtitle: string;
  goal: string;
  whatToWatch: string;
  patch: Partial<PllFmConfig>;
}

export const PLL_EXPERIMENTS: PllExperimentPreset[] = [
  {
    id: 'pll-exp-1',
    title: 'Exp 1 · Acquisition & Locking',
    subtitle: 'Pull-in from initial frequency & phase offset',
    goal: 'Observe how an initially detuned VCO generates a beat note at the Phase Detector and pulls into phase lock across the acquisition transient.',
    whatToWatch:
      'Watch Phase Error θₑ(t) spiral toward zero and VCO instantaneous frequency converge onto f_c + k_f m(t) within the first few milliseconds.',
    patch: {
      waveform: 'sine',
      carrierAmpAc: 1.0,
      carrierFreqHz: 2000,
      carrierPhaseRad: 1.2,
      messageAmpAm: 0.4,
      messageFreqHz: 40,
      kfHzPerV: 120,
      awgnEnabled: false,
      cnrDb: 24,
      limiterEnabled: true,
      filterTopology: 'lag-lead',
      kdVPerRad: 1.2,
      kvHzPerV: 750,
      vcoFreeFreqHz: 1840,
      vcoInitPhaseRad: 0,
      loopBandwidthHz: 180,
      dampingFactor: 0.72,
      stepDisturbanceEnabled: false,
      stepOffsetHz: 0,
    },
  },
  {
    id: 'pll-exp-2',
    title: 'Exp 2 · FM Tracking & Demodulation',
    subtitle: 'Linear message recovery via v(t)',
    goal: 'Verify that in lock, the VCO control voltage v(t) linearly reproduces m(t) scaled by k_f / K_v for sinusoidal, triangular, and square FM.',
    whatToWatch:
      'Compare m(t) and m̂(t) in the synchronized plot and inspect the flat closed-loop gain |H_PLL(f)| across f_m.',
    patch: {
      waveform: 'triangle',
      carrierAmpAc: 1.0,
      carrierFreqHz: 2000,
      carrierPhaseRad: 0,
      messageAmpAm: 1.0,
      messageFreqHz: 40,
      kfHzPerV: 180,
      awgnEnabled: false,
      cnrDb: 24,
      limiterEnabled: true,
      filterTopology: 'lag-lead',
      kdVPerRad: 1.2,
      kvHzPerV: 900,
      vcoFreeFreqHz: 2000,
      vcoInitPhaseRad: 0,
      loopBandwidthHz: 240,
      dampingFactor: 0.75,
      stepDisturbanceEnabled: false,
      stepOffsetHz: 0,
    },
  },
  {
    id: 'pll-exp-3',
    title: 'Exp 3 · Loop Bandwidth Trade-Off',
    subtitle: 'Narrow tracking vs. fast distortion-free response',
    goal: 'Explore how loop bandwidth f_n trades high-frequency message tracking (sharp square edges) against noise and 2f_c ripple rejection.',
    whatToWatch:
      'Try toggling f_n between 45 Hz (sluggish rounding) and 280 Hz (crisp square edges, higher noise bandwidth).',
    patch: {
      waveform: 'square',
      carrierAmpAc: 1.0,
      carrierFreqHz: 2000,
      carrierPhaseRad: 0,
      messageAmpAm: 1.0,
      messageFreqHz: 40,
      kfHzPerV: 160,
      awgnEnabled: true,
      cnrDb: 16,
      limiterEnabled: true,
      filterTopology: 'lag-lead',
      kdVPerRad: 1.2,
      kvHzPerV: 900,
      vcoFreeFreqHz: 2000,
      vcoInitPhaseRad: 0,
      loopBandwidthHz: 55,
      dampingFactor: 0.7,
      stepDisturbanceEnabled: false,
      stepOffsetHz: 0,
    },
  },
  {
    id: 'pll-exp-4',
    title: 'Exp 4 · Loss of Lock & Reacquisition',
    subtitle: 'Exceeding hold-in range & recovery inside capture range',
    goal: 'Drive the loop outside its hold-in lock limit Δf_L with a temporary carrier frequency step, then restore f_c inside capture range Δf_C to observe reacquisition.',
    whatToWatch:
      'Watch cycle slips erupt and v(t) break into a beat oscillation during the middle window, then snap back into lock once f_c returns.',
    patch: {
      waveform: 'sine',
      carrierAmpAc: 1.0,
      carrierFreqHz: 2000,
      carrierPhaseRad: 0,
      messageAmpAm: 0.8,
      messageFreqHz: 40,
      kfHzPerV: 140,
      awgnEnabled: false,
      cnrDb: 24,
      limiterEnabled: true,
      filterTopology: 'lag-lead',
      kdVPerRad: 1.0,
      kvHzPerV: 550,
      vcoFreeFreqHz: 2000,
      vcoInitPhaseRad: 0,
      loopBandwidthHz: 180,
      dampingFactor: 0.7,
      stepDisturbanceEnabled: true,
      stepOffsetHz: 720,
    },
  },
  {
    id: 'pll-exp-5',
    title: 'Exp 5 · AWGN & FM Threshold Effect',
    subtitle: 'Cycle-slip click collapse below ~10 dB CNR',
    goal: 'Lower input CNR into the threshold knee (~7–10 dB) to witness noise-induced 2π cycle slips creating sharp output spikes and steep SNR_out degradation.',
    whatToWatch:
      'Inspect the SNR_out vs. CNR_in curve below and slide CNR between 18 dB (clean FM gain) and 6 dB (threshold breakdown).',
    patch: {
      waveform: 'sine',
      carrierAmpAc: 1.0,
      carrierFreqHz: 2000,
      carrierPhaseRad: 0,
      messageAmpAm: 1.0,
      messageFreqHz: 40,
      kfHzPerV: 200,
      awgnEnabled: true,
      cnrDb: 5,
      limiterEnabled: true,
      filterTopology: 'lag-lead',
      kdVPerRad: 1.2,
      kvHzPerV: 900,
      vcoFreeFreqHz: 2000,
      vcoInitPhaseRad: 0,
      loopBandwidthHz: 160,
      dampingFactor: 0.72,
      stepDisturbanceEnabled: false,
      stepOffsetHz: 0,
    },
  },
];

export function createDefaultPllFmConfig(): PllFmConfig {
  const kf = 160;
  const am = 1.0;
  const fm = 40;
  const deltaF = kf * am;
  return {
    waveform: 'sine',
    carrierAmpAc: 1.0,
    carrierFreqHz: 2000,
    carrierPhaseRad: 0,
    messageAmpAm: am,
    messageFreqHz: fm,
    kfHzPerV: kf,
    deltaFHz: deltaF,
    beta: deltaF / fm,
    awgnEnabled: true,
    cnrDb: 18,
    limiterEnabled: true,
    filterTopology: 'lag-lead',
    kdVPerRad: 1.2,
    kvHzPerV: 900,
    vcoFreeFreqHz: 2000,
    vcoInitPhaseRad: 0,
    loopBandwidthHz: 220,
    dampingFactor: 0.72,
    stepDisturbanceEnabled: false,
    stepOffsetHz: 0,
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
    // Keep kf and deltaF fixed physically when fm changes; beta adjusts as deltaF / fm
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

function sampleWaveform(waveform: PllMessageWaveform, freqHz: number, amp: number, t: number): number {
  const phase = ((t * freqHz) % 1 + 1) % 1;
  if (waveform === 'sine') {
    return amp * Math.sin(2 * Math.PI * freqHz * t);
  }
  if (waveform === 'square') {
    // Slightly band-limited edge (~15 harmonics) for realistic physical FM modulation
    let sum = 0;
    for (let k = 1; k <= 15; k += 2) {
      sum += Math.sin(2 * Math.PI * k * freqHz * t) / k;
    }
    return amp * (4 / Math.PI) * sum;
  }
  // Triangle wave (-1..+1 peak)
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

  // Bandpass shape noise strictly around carrier fc ± rfBwHz/2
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
  acquisitionTimeMs: number | null;
  cycleSlipCount: number;
  steadyPhaseErrRmsRad: number;
  steadyFreqErrRmsHz: number;
  steadyControlDcV: number;
  expectedControlDcV: number;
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
  const messageCycles = Math.max(3, Math.min(6, Math.round(cfg.messageFreqHz * 0.085)));
  const durationSec = Math.max(0.05, messageCycles / Math.max(10, cfg.messageFreqHz));
  const fs = N / durationSec;
  const dt = 1 / fs;

  const rfBandwidthHz = Math.max(
    120,
    2 * (cfg.deltaFHz + cfg.messageFreqHz * (cfg.waveform === 'sine' ? 1 : 2.5))
  );

  const Kd = Math.max(0.1, cfg.kdVPerRad);
  const Kv = Math.max(50, cfg.kvHzPerV); // Hz/V
  const KvRad = 2 * Math.PI * Kv;
  const Kloop = Kd * KvRad; // rad/s
  const omegaN = 2 * Math.PI * Math.max(15, cfg.loopBandwidthHz);
  const zeta = Math.max(0.15, Math.min(2.0, cfg.dampingFactor));

  const tau1 = Math.max(1e-5, Kloop / (omegaN * omegaN));
  const tau2 =
    cfg.filterTopology === 'active-pi'
      ? (2 * zeta) / omegaN
      : Math.max(0.05 / omegaN, (2 * zeta) / omegaN - 1 / Kloop);

  // Hold-in (lock) range and capture range (for lag-lead, finite; for active-pi, wide pull-in)
  const lockRangeHz = Kd * Kv;
  const captureRangeHz =
    cfg.filterTopology === 'active-pi'
      ? lockRangeHz * 0.95
      : Math.min(
          lockRangeHz,
          Math.max(
            0.25 * lockRangeHz,
            lockRangeHz * Math.sqrt(Math.min(1, (tau2 + 1 / Kloop) / tau1))
          )
        );

  const mArr = new Float64Array(N);
  const instFcArr = new Float64Array(N);
  const thetaInArr = new Float64Array(N);
  const fmCleanArr = new Float64Array(N);

  let thetaIn = cfg.carrierPhaseRad;
  let fmPowerSum = 0;

  for (let i = 0; i < N; i++) {
    const t = i * dt;
    const m = sampleWaveform(cfg.waveform, cfg.messageFreqHz, cfg.messageAmpAm, t);
    mArr[i] = m;

    // Optional step disturbance in middle third of window for Exp 4 (Loss of lock & reacquisition)
    let fStep = 0;
    if (cfg.stepDisturbanceEnabled) {
      if (i >= Math.floor(N * 0.3) && i < Math.floor(N * 0.62)) {
        fStep = cfg.stepOffsetHz;
      }
    }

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

  // Analytic Hilbert envelope / limiter preparation for soft/hard bandpass limiting
  // Note: A bandpass hard limiter keeps zero-crossings / instantaneous phase of r(t) while stabilizing amplitude at Ac.
  const limiterScale = new Float64Array(N);
  if (cfg.limiterEnabled) {
    // Compute quadrature via FFT Hilbert transform to extract envelope of r(t) cleanly
    const hRe = new Float64Array(N);
    const hIm = new Float64Array(N);
    hRe.set(channelArr);
    radix2Fft(hRe, hIm, false);
    for (let k = 0; k < N; k++) {
      if (k === 0 || k === N / 2) {
        // leave DC/Nyquist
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

  // Closed-loop sample-by-sample PLL integration
  let thetaVco = cfg.vcoInitPhaseRad;
  let filterState = 0; // State variable x for loop filter
  let prevPd = 0;
  let controlV = 0;

  // 2-pole cascade guard LPF well above fn/fm (~0.65*fc) to reject the 2*fc multiplier sum product cleanly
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

    // Multiplier Phase Detector: 2 * r_norm(t) * (-sin(theta_vco))
    // = sin(theta_in - theta_vco) - sin(theta_in + theta_vco) + noise*quad
    const uPd = 2 * Kd * rScaled * vcoQuad;
    pdOutArr[i] = uPd;

    // Loop filter state-space step (bilinear trapezoidal integration for high stability)
    if (cfg.filterTopology === 'active-pi') {
      filterState += (0.5 * dt / tau1) * (uPd + prevPd);
      controlV = filterState + (tau2 / tau1) * uPd;
    } else {
      // Lag-lead F(s) = (1 + s*tau2) / (1 + s*tau1)
      // Write F(s) = tau2/tau1 + (1 - tau2/tau1)/(1 + s*tau1)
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

    // Advance VCO phase
    thetaVco += 2 * Math.PI * instVcoFreq * dt;
  }

  // Analyze steady-state region snapped to integer message periods so periodic message DC integrates to zero
  const samplesPerCycle = Math.max(10, Math.round(fs / Math.max(5, cfg.messageFreqHz)));
  const minSteadyStart = Math.floor(N * 0.38);
  const availableSteadySamples = N - minSteadyStart;
  const fullSteadyCycles = Math.max(1, Math.floor(availableSteadySamples / samplesPerCycle));
  const steadyStart = Math.max(0, N - fullSteadyCycles * samplesPerCycle);
  const steadyEnd = cfg.stepDisturbanceEnabled ? Math.floor(N * 0.28) : N;
  const evalStart = cfg.stepDisturbanceEnabled ? Math.floor(N * 0.72) : steadyStart;
  const evalEnd = N;

  // Count cycle slips over steady region (2*pi jumps in unwrapped phase error difference)
  let cycleSlipCount = 0;
  let lastSlipAnchor = phaseErrUnwrappedArr[evalStart];
  for (let i = evalStart + 1; i < evalEnd; i++) {
    const delta = phaseErrUnwrappedArr[i] - lastSlipAnchor;
    if (Math.abs(delta) >= Math.PI * 1.85) {
      cycleSlipCount += Math.max(1, Math.round(Math.abs(delta) / (2 * Math.PI)));
      lastSlipAnchor = phaseErrUnwrappedArr[i];
    }
  }
  // If step disturbance is active, also check slip count across the whole run to verify loss of lock occurred
  let totalSlipsAll = 0;
  if (cfg.stepDisturbanceEnabled) {
    let anchor = phaseErrUnwrappedArr[Math.floor(N * 0.3)];
    for (let i = Math.floor(N * 0.3) + 1; i < Math.floor(N * 0.65); i++) {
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
  const evalLen = Math.max(1, evalEnd - evalStart);

  for (let i = evalStart; i < evalEnd; i++) {
    const pe = phaseErrWrappedArr[i];
    phaseErrSqSum += pe * pe;
    const fe = instFcArr[i] - vcoFreqArr[i];
    freqErrSqSum += fe * fe;
    ctrlDcSum += ctrlRawArr[i];
    msgMean += mArr[i];
  }
  const steadyPhaseErrRmsRad = Math.sqrt(phaseErrSqSum / evalLen);
  const steadyFreqErrRmsHz = Math.sqrt(freqErrSqSum / evalLen);
  const steadyControlDcV = ctrlDcSum / evalLen;
  msgMean /= evalLen;

  // Expected DC offset when locked: (fc - f_free) / Kv
  const expectedControlDcV = (cfg.carrierFreqHz - cfg.vcoFreeFreqHz) / Kv;

  // Calibrated & AC-coupled recovered message passed through realistic 4th-order Butterworth baseband LPF (cutoff W_audio)
  // This preserves passband gain at fm while attenuating 2*fc PD ripple and out-of-band noise above W_audio.
  const scaleToMsg = Kv / Math.max(1e-6, cfg.kfHzPerV);
  const rawRecArr = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    rawRecArr[i] = scaleToMsg * (ctrlRawArr[i] - steadyControlDcV) + msgMean;
  }
  const wAudioHz = Math.min(
    cfg.carrierFreqHz * 0.38,
    Math.max(cfg.messageFreqHz * (cfg.waveform === 'sine' ? 1.6 : 7.5), 65)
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

  // Acquisition time: earliest sample where |phase error| remains < 0.55 rad for >= 3 ms (or remaining window)
  const sustainSamples = Math.max(12, Math.round(0.003 * fs));
  let acquisitionTimeMs: number | null = null;
  for (let i = 0; i < (cfg.stepDisturbanceEnabled ? steadyEnd : N - sustainSamples); i++) {
    let ok = true;
    for (let j = i; j < Math.min(N, i + sustainSamples); j++) {
      if (Math.abs(phaseErrWrappedArr[j]) > 0.65) {
        ok = false;
        break;
      }
    }
    if (ok) {
      acquisitionTimeMs = (i * dt) * 1000;
      break;
    }
  }

  // Genuine Lock State based purely on simulated loop errors and slips
  let lockState: PllLockState = 'locked';
  if (cfg.stepDisturbanceEnabled) {
    // Check whether the final reacquired tail is locked vs unlocked
    let tailErrSq = 0;
    const tailStart = Math.floor(N * 0.78);
    const tailLen = Math.max(1, N - tailStart);
    for (let i = tailStart; i < N; i++) {
      tailErrSq += phaseErrWrappedArr[i] * phaseErrWrappedArr[i];
    }
    const tailRms = Math.sqrt(tailErrSq / tailLen);
    lockState = tailRms < 0.55 ? 'locked' : tailRms < 1.1 ? 'slipping' : 'unlocked';
  } else if (cycleSlipCount >= 4 || steadyPhaseErrRmsRad >= 1.15) {
    lockState = 'unlocked';
  } else if (cycleSlipCount >= 1 || steadyPhaseErrRmsRad >= 0.52) {
    lockState = 'slipping';
  }

  // Recovered message SNR, MSE, and correlation over eval window (compensating causal loop group delay <= 8 ms)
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
      acquisitionTimeMs,
      cycleSlipCount,
      steadyPhaseErrRmsRad,
      steadyFreqErrRmsHz,
      steadyControlDcV,
      expectedControlDcV,
      recoveredSnrDb,
      recoveredMse,
      recoveredCorrelation,
    };
  }

  const samples: PllTimeSeriesSample[] = new Array(N);
  for (let i = 0; i < N; i++) {
    samples[i] = {
      t: i * dt,
      message: mArr[i],
      fmClean: fmCleanArr[i],
      channelInput: channelArr[i],
      phaseDetectorOut: pdOutArr[i],
      controlVoltage: ctrlRawArr[i],
      recoveredMessage: recMsgArr[i],
      vcoSignal: vcoArr[i],
      instInputFreqHz: instFcArr[i],
      instVcoFreqHz: vcoFreqArr[i],
      phaseErrorRad: phaseErrWrappedArr[i],
      phaseErrorUnwrappedRad: phaseErrUnwrappedArr[i],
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
    acquisitionTimeMs,
    cycleSlipCount,
    steadyPhaseErrRmsRad,
    steadyFreqErrRmsHz,
    steadyControlDcV,
    expectedControlDcV,
    recoveredSnrDb,
    recoveredMse,
    recoveredCorrelation,
  };
}

function computeSpectrumDb(signal: number[], n: number): Float64Array {
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  const start = Math.max(0, signal.length - n);
  for (let i = 0; i < n; i++) {
    const w = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (n - 1)));
    re[i] = signal[start + i] * w;
  }
  radix2Fft(re, im, false);
  const out = new Float64Array(n / 2 + 1);
  for (let k = 0; k <= n / 2; k++) {
    const mag = Math.hypot(re[k], im[k]) / (n * 0.25);
    out[k] = 20 * Math.log10(Math.max(1e-5, mag));
  }
  return out;
}

export function computeTheoreticalFmSnrOutDb(
  cfg: PllFmConfig,
  cnrDb: number,
  rfBandwidthHz: number
): number {
  // Above threshold for sinusoidal FM:
  // SNR_out = (3/2) * beta^2 * (B_RF / W) * CNR_in
  const W = Math.max(5, cfg.messageFreqHz * (cfg.waveform === 'sine' ? 1 : 2));
  const cnrLin = Math.pow(10, cnrDb / 10);
  const snrOutLin = 1.5 * cfg.beta * cfg.beta * (rfBandwidthHz / W) * cnrLin;
  return 10 * Math.log10(Math.max(1e-6, snrOutLin));
}

export function runPllFmThresholdLab(config: PllFmConfig): PllFmResult {
  const cfg = reconcilePllFmCoupling(config, 'kf');
  const core = runCorePllSimulation(cfg, 1337, false);

  // Build synchronized FFT spectrum (over steady-state 1024-point window)
  const fftN = 1024;
  const fmDb = computeSpectrumDb(
    core.samples.map((s) => s.channelInput),
    fftN
  );
  const pdDb = computeSpectrumDb(
    core.samples.map((s) => s.phaseDetectorOut),
    fftN
  );
  const ctrlDb = computeSpectrumDb(
    core.samples.map((s) => s.controlVoltage - core.steadyControlDcV),
    fftN
  );
  const recDb = computeSpectrumDb(
    core.samples.map((s) => s.recoveredMessage),
    fftN
  );
  const msgDb = computeSpectrumDb(
    core.samples.map((s) => s.message),
    fftN
  );

  const df = core.sampleRateHz / fftN;
  const maxFreqHz = Math.min(core.sampleRateHz * 0.45, Math.max(3200, cfg.carrierFreqHz * 2.4));
  const maxBin = Math.min(fftN / 2, Math.floor(maxFreqHz / df));
  const spectrum: PllSpectrumPoint[] = [];
  for (let k = 0; k <= maxBin; k++) {
    spectrum.push({
      freqHz: k * df,
      fmMagDb: fmDb[k],
      pdMagDb: pdDb[k],
      controlMagDb: ctrlDb[k],
      recoveredMagDb: recDb[k],
      messageMagDb: msgDb[k],
    });
  }

  // Loop Filter H_LF(f) & Closed-loop H_PLL(f) Bode curves (log-spaced 5 Hz .. 3000 Hz)
  const omegaN = 2 * Math.PI * Math.max(15, cfg.loopBandwidthHz);
  const zeta = Math.max(0.15, Math.min(2.0, cfg.dampingFactor));
  const filterResponse: PllFilterResponsePoint[] = [];
  const steps = 64;
  for (let i = 0; i <= steps; i++) {
    const freqHz = 5 * Math.pow(3000 / 5, i / steps);
    const w = 2 * Math.PI * freqHz;

    // Loop filter F(jw)
    let lfRe = 0;
    let lfIm = 0;
    if (cfg.filterTopology === 'active-pi') {
      // (1 + j*w*tau2) / (j*w*tau1) = tau2/tau1 - j / (w*tau1)
      lfRe = core.tau2Sec / core.tau1Sec;
      lfIm = -1 / Math.max(1e-9, w * core.tau1Sec);
    } else {
      // (1 + j*w*tau2) / (1 + j*w*tau1)
      const den = 1 + (w * core.tau1Sec) ** 2;
      lfRe = (1 + w * w * core.tau1Sec * core.tau2Sec) / den;
      lfIm = (w * (core.tau2Sec - core.tau1Sec)) / den;
    }
    const lfMag = Math.hypot(lfRe, lfIm);
    const lfPhaseDeg = (Math.atan2(lfIm, lfRe) * 180) / Math.PI;

    // Closed-loop 2nd-order transfer function H_PLL(jw)
    const numRe = omegaN * omegaN;
    const numIm = 2 * zeta * omegaN * w;
    const denRe = omegaN * omegaN - w * w;
    const denIm = 2 * zeta * omegaN * w;
    const clMag = Math.hypot(numRe, numIm) / Math.max(1e-9, Math.hypot(denRe, denIm));

    filterResponse.push({
      freqHz,
      loopFilterMagDb: 20 * Math.log10(Math.max(1e-5, lfMag)),
      loopFilterPhaseDeg: lfPhaseDeg,
      closedLoopMagDb: 20 * Math.log10(Math.max(1e-5, clMag)),
    });
  }

  // Emergent SNR_out vs CNR_in threshold sweep (actually simulating the closed-loop PLL across CNRs)
  const thresholdCurve: PllThresholdCurvePoint[] = [];
  let thresholdCnrEstimateDb = 7;
  let foundThreshold = false;
  for (let cnr = 0; cnr <= 26; cnr += 2) {
    const sweepCfg: PllFmConfig = {
      ...cfg,
      awgnEnabled: true,
      cnrDb: cnr,
      stepDisturbanceEnabled: false,
    };
    const t1 = runCorePllSimulation(sweepCfg, 4100 + cnr * 17, true);
    const t2 = runCorePllSimulation(sweepCfg, 7919 + cnr * 31, true);
    const avgSnr = 0.5 * (t1.recoveredSnrDb + t2.recoveredSnrDb);
    const maxSlips = Math.max(t1.cycleSlipCount, t2.cycleSlipCount);
    const worstState: PllLockState =
      t1.lockState === 'unlocked' || t2.lockState === 'unlocked'
        ? 'unlocked'
        : t1.lockState === 'slipping' || t2.lockState === 'slipping'
          ? 'slipping'
          : 'locked';
    const theoryDb = computeTheoreticalFmSnrOutDb(cfg, cnr, core.rfBandwidthHz);
    if (!foundThreshold && worstState === 'locked' && maxSlips === 0 && avgSnr > 18) {
      thresholdCnrEstimateDb = cnr;
      foundThreshold = true;
    }
    thresholdCurve.push({
      cnrDb: cnr,
      simulatedSnrOutDb: avgSnr,
      theoreticalSnrOutDb: theoryDb,
      cycleSlips: maxSlips,
      lockState: worstState,
    });
  }

  const theoreticalSnrOutDb = computeTheoreticalFmSnrOutDb(
    cfg,
    cfg.awgnEnabled ? cfg.cnrDb : 30,
    core.rfBandwidthHz
  );

  return {
    config: cfg,
    samples: core.samples,
    spectrum,
    filterResponse,
    thresholdCurve,
    metrics: {
      sampleRateHz: core.sampleRateHz,
      durationSec: core.durationSec,
      rfBandwidthHz: core.rfBandwidthHz,
      loopFilterTau1Sec: core.tau1Sec,
      loopFilterTau2Sec: core.tau2Sec,
      lockRangeHz: core.lockRangeHz,
      captureRangeHz: core.captureRangeHz,
      initialFreqOffsetHz: cfg.carrierFreqHz - cfg.vcoFreeFreqHz,
      lockState: core.lockState,
      acquisitionTimeMs: core.acquisitionTimeMs,
      cycleSlipCount: core.cycleSlipCount,
      steadyStatePhaseErrorRmsRad: core.steadyPhaseErrRmsRad,
      steadyStateFreqErrorRmsHz: core.steadyFreqErrRmsHz,
      steadyStateControlDcV: core.steadyControlDcV,
      expectedControlDcV: core.expectedControlDcV,
      expectedGainVPerUnitMsg: cfg.kfHzPerV / Math.max(1e-6, cfg.kvHzPerV),
      recoveredSnrDb: core.recoveredSnrDb,
      recoveredMse: core.recoveredMse,
      recoveredCorrelation: core.recoveredCorrelation,
      theoreticalSnrOutDb,
      thresholdCnrEstimateDb,
    },
  };
}
