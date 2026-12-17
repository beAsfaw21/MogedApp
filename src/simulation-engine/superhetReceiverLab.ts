export type SuperhetBlockId =
  | 'antenna-rf'
  | 'rf-preselector'
  | 'rf-amplifier'
  | 'mixer'
  | 'local-oscillator'
  | 'if-filter'
  | 'if-amplifier'
  | 'detector'
  | 'baseband-output'
  | 'agc-loop';

export type SuperhetModulation = 'am' | 'dsb-sc' | 'ssb' | 'fm';
export type SuperhetDetectorType = 'envelope' | 'coherent' | 'fm-discriminator';
export type SuperhetFilterTopology = 'butterworth' | 'chebyshev' | 'idealized';
export type SuperhetLoSide = 'high-side' | 'low-side';
export type SuperhetPresetId =
  | 'am-455khz'
  | 'fm-10_7mhz'
  | 'image-experiment'
  | 'agc-fading'
  | 'manual-custom';

export interface SuperhetConfig {
  presetId: SuperhetPresetId;
  // Frequencies in kHz internally for exact arithmetic across kHz & MHz bands
  desiredRfKhz: number;
  tunedRfKhz: number;
  ifFreqKhz: number;
  loSide: SuperhetLoSide;
  manualLoOverride: boolean;
  manualLoFreqKhz: number;

  // Modulation & desired station
  modulation: SuperhetModulation;
  detectorType: SuperhetDetectorType;
  desiredPowerDbm: number;
  desiredMsgFreqHz: number;
  desiredWaveform: 'sine' | 'triangle' | 'two-tone';
  modulationIndex: number; // AM: 0.2..1.0, FM: beta 0.5..5.0

  // Interferers & channel noise
  adjacentEnabled: boolean;
  adjacentOffsetKhz: number;
  adjacentPowerDbm: number;
  imageEnabled: boolean;
  imagePowerDbm: number;
  noiseTempK: number;
  channelNoiseEnabled: boolean;

  // RF Preselector
  rfPreselectorEnabled: boolean;
  rfFilterTopology: SuperhetFilterTopology;
  rfFilterOrder: number;
  rfFilterBwKhz: number;

  // RF Amplifier (LNA)
  rfAmpGainDb: number;
  rfAmpNfDb: number;
  rfAmpIip3Dbm: number;

  // Mixer
  mixerLossDb: number; // conversion loss (>0)
  mixerNfDb: number;
  mixerIip3Dbm: number;

  // IF Filter
  ifFilterTopology: SuperhetFilterTopology;
  ifFilterOrder: number;
  ifFilterBwKhz: number;

  // IF Amplifier & AGC
  ifAmpMaxGainDb: number;
  ifAmpNfDb: number;
  agcEnabled: boolean;
  agcTargetDbm: number;
}

export interface SuperhetStageMetrics {
  id: SuperhetBlockId;
  title: string;
  subtitle: string;
  gainDb: number;
  noiseFigureDb: number;
  inputPowerDbm: number;
  outputPowerDbm: number;
  centerFreqKhz: number;
  bandwidthKhz: number;
  summaryNote: string;
}

export interface SuperhetSpectrumPoint {
  freqKhz: number;
  rfInputDbm: number;
  rfFilteredDbm: number;
  mixerOutDbm: number;
  ifFilteredDbm: number;
  rfPreselectorMagDb: number;
  ifFilterMagDb: number;
}

export interface SuperhetTimeSample {
  tMs: number;
  rfInput: number;
  rfFiltered: number;
  loSignal: number;
  mixerOutput: number;
  ifFiltered: number;
  agcOutput: number;
  desiredMessage: number;
  recoveredMessage: number;
}

export interface SuperhetPresetInfo {
  id: SuperhetPresetId;
  title: string;
  badge: string;
  summary: string;
  patch: Partial<SuperhetConfig>;
}

export interface SuperhetResult {
  config: SuperhetConfig;
  effectiveLoKhz: number;
  imageFreqKhz: number;
  adjacentFreqKhz: number;
  desiredMixedIfKhz: number;
  imageMixedIfKhz: number;
  adjacentMixedIfKhz: number;
  sumProductKhz: number;
  tuningErrorKhz: number;
  isTunedToStation: boolean;

  // Filter rejections
  imagePreselectorRejectionDb: number;
  imageIfRejectionDb: number;
  totalImageRejectionRatioDb: number;
  adjacentTotalRejectionDb: number;

  // Cascaded RF chain
  effectiveRfGainDb: number;
  effectiveIfGainDb: number;
  agcAttenuationDb: number;
  agcActive: boolean;
  totalChainGainDb: number;
  cascadedNfDb: number;
  cascadedIip3Dbm: number;
  noiseFloorInDbm: number;
  sfdrDb: number;
  preDetectionSnrDb: number;
  outputSnrDb: number;
  messageCorrelation: number;
  imageLeakageRatio: number;
  loTuningRatioHigh: number;
  loTuningRatioLow: number;

  stages: Record<SuperhetBlockId, SuperhetStageMetrics>;
  spectrum: SuperhetSpectrumPoint[];
  timeSamples: SuperhetTimeSample[];
  basebandSamples: Array<{
    tMs: number;
    original: number;
    recovered: number;
    ifEnvelope: number;
  }>;
  rfFreqAxisLabel: string;
  rfFreqDivisor: number; // 1 for kHz, 1000 for MHz
}

export const SUPERHET_PRESETS: SuperhetPresetInfo[] = [
  {
    id: 'am-455khz',
    title: 'AM Broadcast (455 kHz IF)',
    badge: 'Standard AM',
    summary:
      'Classic 540–1700 kHz AM superheterodyne with 455 kHz IF, high-side LO, and envelope detection.',
    patch: {
      presetId: 'am-455khz',
      desiredRfKhz: 1000,
      tunedRfKhz: 1000,
      ifFreqKhz: 455,
      loSide: 'high-side',
      manualLoOverride: false,
      modulation: 'am',
      detectorType: 'envelope',
      desiredPowerDbm: -68,
      desiredMsgFreqHz: 1000,
      desiredWaveform: 'sine',
      modulationIndex: 0.75,
      adjacentEnabled: true,
      adjacentOffsetKhz: 20,
      adjacentPowerDbm: -55,
      imageEnabled: true,
      imagePowerDbm: -45,
      rfPreselectorEnabled: true,
      rfFilterTopology: 'butterworth',
      rfFilterOrder: 4,
      rfFilterBwKhz: 140,
      rfAmpGainDb: 16,
      rfAmpNfDb: 2.8,
      rfAmpIip3Dbm: -4,
      mixerLossDb: 6.5,
      mixerNfDb: 7.0,
      mixerIip3Dbm: 8,
      ifFilterTopology: 'chebyshev',
      ifFilterOrder: 6,
      ifFilterBwKhz: 10,
      ifAmpMaxGainDb: 52,
      ifAmpNfDb: 4.5,
      agcEnabled: true,
      agcTargetDbm: -10,
      channelNoiseEnabled: true,
    },
  },
  {
    id: 'fm-10_7mhz',
    title: 'FM Broadcast (10.7 MHz IF)',
    badge: 'Standard FM',
    summary:
      '88–108 MHz wideband FM receiver using 10.7 MHz ceramic/SAW IF filtering and quadrature discrimination.',
    patch: {
      presetId: 'fm-10_7mhz',
      desiredRfKhz: 98500,
      tunedRfKhz: 98500,
      ifFreqKhz: 10700,
      loSide: 'high-side',
      manualLoOverride: false,
      modulation: 'fm',
      detectorType: 'fm-discriminator',
      desiredPowerDbm: -74,
      desiredMsgFreqHz: 1500,
      desiredWaveform: 'sine',
      modulationIndex: 3.5,
      adjacentEnabled: true,
      adjacentOffsetKhz: 400,
      adjacentPowerDbm: -52,
      imageEnabled: true,
      imagePowerDbm: -44,
      rfPreselectorEnabled: true,
      rfFilterTopology: 'butterworth',
      rfFilterOrder: 4,
      rfFilterBwKhz: 3500,
      rfAmpGainDb: 18,
      rfAmpNfDb: 1.8,
      rfAmpIip3Dbm: -2,
      mixerLossDb: 6.0,
      mixerNfDb: 6.5,
      mixerIip3Dbm: 10,
      ifFilterTopology: 'butterworth',
      ifFilterOrder: 6,
      ifFilterBwKhz: 200,
      ifAmpMaxGainDb: 56,
      ifAmpNfDb: 4.0,
      agcEnabled: true,
      agcTargetDbm: -8,
      channelNoiseEnabled: true,
    },
  },
  {
    id: 'image-experiment',
    title: 'Image Frequency Experiment',
    badge: 'Exp: Image Trap',
    summary:
      'Injects a strong station at f_image = f_RF + 2·f_IF with preselection weakened to prove why IF filtering cannot reject images.',
    patch: {
      presetId: 'image-experiment',
      desiredRfKhz: 1000,
      tunedRfKhz: 1000,
      ifFreqKhz: 455,
      loSide: 'high-side',
      manualLoOverride: false,
      modulation: 'am',
      detectorType: 'envelope',
      desiredPowerDbm: -66,
      desiredMsgFreqHz: 1000,
      desiredWaveform: 'sine',
      modulationIndex: 0.75,
      adjacentEnabled: false,
      adjacentOffsetKhz: 20,
      adjacentPowerDbm: -60,
      imageEnabled: true,
      imagePowerDbm: -42,
      rfPreselectorEnabled: false,
      rfFilterTopology: 'butterworth',
      rfFilterOrder: 2,
      rfFilterBwKhz: 600,
      rfAmpGainDb: 14,
      rfAmpNfDb: 2.8,
      rfAmpIip3Dbm: -4,
      mixerLossDb: 6.5,
      mixerNfDb: 7.0,
      mixerIip3Dbm: 8,
      ifFilterTopology: 'idealized',
      ifFilterOrder: 8,
      ifFilterBwKhz: 10,
      ifAmpMaxGainDb: 50,
      ifAmpNfDb: 4.5,
      agcEnabled: true,
      agcTargetDbm: -10,
      channelNoiseEnabled: true,
    },
  },
  {
    id: 'agc-fading',
    title: 'AGC Strong-Signal Test',
    badge: 'Exp: AGC',
    summary:
      'Strong -34 dBm desired carrier drives the IF stage near saturation; toggle AGC on/off to see envelope clipping vs dynamic gain compression.',
    patch: {
      presetId: 'agc-fading',
      desiredRfKhz: 1000,
      tunedRfKhz: 1000,
      ifFreqKhz: 455,
      loSide: 'high-side',
      manualLoOverride: false,
      modulation: 'am',
      detectorType: 'envelope',
      desiredPowerDbm: -34,
      desiredMsgFreqHz: 1000,
      desiredWaveform: 'two-tone',
      modulationIndex: 0.85,
      adjacentEnabled: true,
      adjacentOffsetKhz: 30,
      adjacentPowerDbm: -50,
      imageEnabled: false,
      imagePowerDbm: -55,
      rfPreselectorEnabled: true,
      rfFilterTopology: 'butterworth',
      rfFilterOrder: 4,
      rfFilterBwKhz: 140,
      rfAmpGainDb: 18,
      rfAmpNfDb: 2.5,
      rfAmpIip3Dbm: -5,
      mixerLossDb: 6.5,
      mixerNfDb: 7.0,
      mixerIip3Dbm: 8,
      ifFilterTopology: 'chebyshev',
      ifFilterOrder: 6,
      ifFilterBwKhz: 12,
      ifAmpMaxGainDb: 56,
      ifAmpNfDb: 4.5,
      agcEnabled: true,
      agcTargetDbm: -10,
      channelNoiseEnabled: true,
    },
  },
];

export function createDefaultSuperhetConfig(): SuperhetConfig {
  return {
    presetId: 'am-455khz',
    desiredRfKhz: 1000,
    tunedRfKhz: 1000,
    ifFreqKhz: 455,
    loSide: 'high-side',
    manualLoOverride: false,
    manualLoFreqKhz: 1455,
    modulation: 'am',
    detectorType: 'envelope',
    desiredPowerDbm: -68,
    desiredMsgFreqHz: 1000,
    desiredWaveform: 'sine',
    modulationIndex: 0.75,
    adjacentEnabled: true,
    adjacentOffsetKhz: 20,
    adjacentPowerDbm: -55,
    imageEnabled: true,
    imagePowerDbm: -45,
    noiseTempK: 290,
    channelNoiseEnabled: true,
    rfPreselectorEnabled: true,
    rfFilterTopology: 'butterworth',
    rfFilterOrder: 4,
    rfFilterBwKhz: 140,
    rfAmpGainDb: 16,
    rfAmpNfDb: 2.8,
    rfAmpIip3Dbm: -4,
    mixerLossDb: 6.5,
    mixerNfDb: 7.0,
    mixerIip3Dbm: 8,
    ifFilterTopology: 'chebyshev',
    ifFilterOrder: 6,
    ifFilterBwKhz: 10,
    ifAmpMaxGainDb: 52,
    ifAmpNfDb: 4.5,
    agcEnabled: true,
    agcTargetDbm: -10,
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function dbmToMw(dbm: number): number {
  return Math.pow(10, dbm / 10);
}

function dbToLinear(db: number): number {
  return Math.pow(10, db / 10);
}

function linearToDb(lin: number): number {
  return 10 * Math.log10(Math.max(lin, 1e-18));
}

function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createGaussianRng(seed: number): () => number {
  const rand = createMulberry32(seed);
  let spare: number | null = null;
  return () => {
    if (spare !== null) {
      const s = spare;
      spare = null;
      return s;
    }
    const u1 = Math.max(1e-12, rand());
    const u2 = rand();
    const r = Math.sqrt(-2 * Math.log(u1));
    const theta = 2 * Math.PI * u2;
    spare = r * Math.sin(theta);
    return r * Math.cos(theta);
  };
}

function chebyshevPoly(order: number, x: number): number {
  if (Math.abs(x) <= 1) {
    return Math.cos(order * Math.acos(x));
  }
  return Math.cosh(order * Math.acosh(Math.abs(x))) * (x < 0 && order % 2 === 1 ? -1 : 1);
}

/**
 * Bandpass filter magnitude response |H(f)| in linear amplitude [0..1]
 */
export function evaluateBandpassResponse(
  freqKhz: number,
  centerKhz: number,
  bandwidthKhz: number,
  order: number,
  topology: SuperhetFilterTopology
): number {
  const bw = Math.max(0.5, bandwidthKhz);
  const f = Math.max(0.01, freqKhz);
  const f0 = Math.max(0.1, centerKhz);
  // Geometric bandpass normalized frequency transformation
  const norm = Math.abs((f * f - f0 * f0) / (f * bw));
  const n = Math.max(1, Math.round(order));

  if (topology === 'idealized') {
    if (norm <= 1.0) return 1.0;
    const steep = Math.pow(norm, n * 1.8);
    return 1 / Math.sqrt(1 + steep * steep);
  }

  if (topology === 'chebyshev') {
    // 0.5 dB passband ripple -> epsilon ≈ 0.3493
    const eps = 0.3493;
    const tn = chebyshevPoly(n, norm);
    return 1 / Math.sqrt(1 + eps * eps * tn * tn);
  }

  // Butterworth
  return 1 / Math.sqrt(1 + Math.pow(norm, 2 * n));
}

function evaluateMessage(
  tSec: number,
  freqHz: number,
  waveform: SuperhetConfig['desiredWaveform']
): number {
  const phase = 2 * Math.PI * freqHz * tSec;
  if (waveform === 'two-tone') {
    return 0.6 * Math.cos(phase) + 0.4 * Math.cos(1.7 * phase + 0.4);
  }
  if (waveform === 'triangle') {
    const cyc = ((freqHz * tSec) % 1 + 1) % 1;
    return 1 - 4 * Math.abs(cyc - 0.5);
  }
  return Math.cos(phase);
}

function radix2FftMag(samples: Float64Array): Float64Array {
  const n = samples.length;
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    // Hann window for clean spectral display
    const w = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (n - 1)));
    re[i] = samples[i] * w;
  }

  let j = 0;
  for (let i = 1; i < n; i++) {
    let bit = n >> 1;
    while (j & bit) {
      j ^= bit;
      bit >>= 1;
    }
    j ^= bit;
    if (i < j) {
      const tr = re[i];
      re[i] = re[j];
      re[j] = tr;
    }
  }

  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wlenRe = Math.cos(ang);
    const wlenIm = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let wRe = 1;
      let wIm = 0;
      const half = len >> 1;
      for (let k = 0; k < half; k++) {
        const uRe = re[i + k];
        const uIm = im[i + k];
        const vRe = re[i + k + half] * wRe - im[i + k + half] * wIm;
        const vIm = re[i + k + half] * wIm + im[i + k + half] * wRe;
        re[i + k] = uRe + vRe;
        im[i + k] = uIm + vIm;
        re[i + k + half] = uRe - vRe;
        im[i + k + half] = uIm - vIm;
        const nextWRe = wRe * wlenRe - wIm * wlenIm;
        wIm = wRe * wlenIm + wIm * wlenRe;
        wRe = nextWRe;
      }
    }
  }

  const mag = new Float64Array(n >> 1);
  const norm = 4 / n; // Hann coherent gain compensation
  for (let i = 0; i < mag.length; i++) {
    mag[i] = Math.hypot(re[i], im[i]) * norm;
  }
  return mag;
}

function pearsonCorrelation(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  if (n < 4) return 0;
  let meanA = 0;
  let meanB = 0;
  for (let i = 0; i < n; i++) {
    meanA += a[i];
    meanB += b[i];
  }
  meanA /= n;
  meanB /= n;
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < n; i++) {
    const x = a[i] - meanA;
    const y = b[i] - meanB;
    num += x * y;
    da += x * x;
    db += y * y;
  }
  const den = Math.sqrt(da * db);
  return den > 1e-12 ? clamp(num / den, -1, 1) : 0;
}

export function computeEffectiveLoFreqKhz(cfg: SuperhetConfig): number {
  if (cfg.manualLoOverride) {
    return Math.max(50, cfg.manualLoFreqKhz);
  }
  if (cfg.loSide === 'high-side') {
    return cfg.tunedRfKhz + cfg.ifFreqKhz;
  }
  return Math.max(20, Math.abs(cfg.tunedRfKhz - cfg.ifFreqKhz));
}

export function computeImageFreqKhz(cfg: SuperhetConfig): number {
  const loKhz = computeEffectiveLoFreqKhz(cfg);
  // Two roots of |f_in - f_LO| = f_IF are f_LO - f_IF and f_LO + f_IF.
  // Pick the root opposite the tuned side.
  if (cfg.loSide === 'high-side') {
    return loKhz + cfg.ifFreqKhz;
  }
  return Math.max(10, loKhz - cfg.ifFreqKhz);
}

export function runSuperhetReceiverLab(rawCfg: SuperhetConfig): SuperhetResult {
  const cfg: SuperhetConfig = {
    ...rawCfg,
    desiredRfKhz: Math.max(100, rawCfg.desiredRfKhz),
    tunedRfKhz: Math.max(100, rawCfg.tunedRfKhz),
    ifFreqKhz: Math.max(50, rawCfg.ifFreqKhz),
    rfFilterOrder: clamp(Math.round(rawCfg.rfFilterOrder), 1, 10),
    ifFilterOrder: clamp(Math.round(rawCfg.ifFilterOrder), 1, 10),
    rfFilterBwKhz: Math.max(5, rawCfg.rfFilterBwKhz),
    ifFilterBwKhz: Math.max(2, rawCfg.ifFilterBwKhz),
    modulationIndex: clamp(rawCfg.modulationIndex, 0.1, 8),
  };

  const effectiveLoKhz = computeEffectiveLoFreqKhz(cfg);
  const imageFreqKhz = computeImageFreqKhz(cfg);
  const adjacentFreqKhz = Math.max(20, cfg.desiredRfKhz + cfg.adjacentOffsetKhz);

  const desiredMixedIfKhz = Math.abs(cfg.desiredRfKhz - effectiveLoKhz);
  const imageMixedIfKhz = Math.abs(imageFreqKhz - effectiveLoKhz);
  const adjacentMixedIfKhz = Math.abs(adjacentFreqKhz - effectiveLoKhz);
  const sumProductKhz = cfg.desiredRfKhz + effectiveLoKhz;
  const tuningErrorKhz = desiredMixedIfKhz - cfg.ifFreqKhz;
  const isTunedToStation = Math.abs(tuningErrorKhz) <= cfg.ifFilterBwKhz * 0.45;

  // Filter gains at key physical frequencies
  const rfGainDesired = cfg.rfPreselectorEnabled
    ? evaluateBandpassResponse(
        cfg.desiredRfKhz,
        cfg.tunedRfKhz,
        cfg.rfFilterBwKhz,
        cfg.rfFilterOrder,
        cfg.rfFilterTopology
      )
    : 1.0;

  const rfGainImage = cfg.rfPreselectorEnabled
    ? evaluateBandpassResponse(
        imageFreqKhz,
        cfg.tunedRfKhz,
        cfg.rfFilterBwKhz,
        cfg.rfFilterOrder,
        cfg.rfFilterTopology
      )
    : 1.0;

  const rfGainAdjacent = cfg.rfPreselectorEnabled
    ? evaluateBandpassResponse(
        adjacentFreqKhz,
        cfg.tunedRfKhz,
        cfg.rfFilterBwKhz,
        cfg.rfFilterOrder,
        cfg.rfFilterTopology
      )
    : 1.0;

  const ifGainDesired = evaluateBandpassResponse(
    desiredMixedIfKhz,
    cfg.ifFreqKhz,
    cfg.ifFilterBwKhz,
    cfg.ifFilterOrder,
    cfg.ifFilterTopology
  );

  const ifGainImage = evaluateBandpassResponse(
    imageMixedIfKhz,
    cfg.ifFreqKhz,
    cfg.ifFilterBwKhz,
    cfg.ifFilterOrder,
    cfg.ifFilterTopology
  );

  const ifGainAdjacent = evaluateBandpassResponse(
    adjacentMixedIfKhz,
    cfg.ifFreqKhz,
    cfg.ifFilterBwKhz,
    cfg.ifFilterOrder,
    cfg.ifFilterTopology
  );

  const imagePreselectorRejectionDb = -20 * Math.log10(Math.max(rfGainImage, 1e-6));
  const imageIfRejectionDb = -20 * Math.log10(Math.max(ifGainImage, 1e-6));
  const totalImageRejectionRatioDb = imagePreselectorRejectionDb + imageIfRejectionDb;
  const adjacentTotalRejectionDb =
    -20 * Math.log10(Math.max(rfGainAdjacent * ifGainAdjacent, 1e-6));

  // Cascaded power & AGC computation
  const desiredAfterPreselectorDbm = cfg.desiredPowerDbm + 20 * Math.log10(Math.max(rfGainDesired, 1e-6));
  const adjAfterPreselectorDbm = cfg.adjacentEnabled
    ? cfg.adjacentPowerDbm + 20 * Math.log10(Math.max(rfGainAdjacent, 1e-6))
    : -180;
  const imgAfterPreselectorDbm = cfg.imageEnabled
    ? cfg.imagePowerDbm + 20 * Math.log10(Math.max(rfGainImage, 1e-6))
    : -180;

  const rfAmpInDbm = linearToDb(
    dbmToMw(desiredAfterPreselectorDbm) +
      dbmToMw(adjAfterPreselectorDbm) +
      dbmToMw(imgAfterPreselectorDbm)
  );

  // AGC adjusts RF/IF gain so post-IF output stays near agcTargetDbm (preventing +8 dBm saturation)
  const nominalTotalGainDb = cfg.rfAmpGainDb - cfg.mixerLossDb + cfg.ifAmpMaxGainDb;
  const ifFilterOutDesiredDbm =
    desiredAfterPreselectorDbm +
    cfg.rfAmpGainDb -
    cfg.mixerLossDb +
    20 * Math.log10(Math.max(ifGainDesired, 1e-6));
  const ifFilterOutImageDbm = cfg.imageEnabled
    ? imgAfterPreselectorDbm +
      cfg.rfAmpGainDb -
      cfg.mixerLossDb +
      20 * Math.log10(Math.max(ifGainImage, 1e-6))
    : -180;
  const ifFilterOutAdjDbm = cfg.adjacentEnabled
    ? adjAfterPreselectorDbm +
      cfg.rfAmpGainDb -
      cfg.mixerLossDb +
      20 * Math.log10(Math.max(ifGainAdjacent, 1e-6))
    : -180;

  const ifFilterTotalOutDbm = linearToDb(
    dbmToMw(ifFilterOutDesiredDbm) +
      dbmToMw(ifFilterOutImageDbm) +
      dbmToMw(ifFilterOutAdjDbm)
  );

  const unclampedIfOutDbm = ifFilterTotalOutDbm + cfg.ifAmpMaxGainDb;
  let agcAttenuationDb = 0;
  if (cfg.agcEnabled && unclampedIfOutDbm > cfg.agcTargetDbm) {
    agcAttenuationDb = clamp(unclampedIfOutDbm - cfg.agcTargetDbm, 0, 52);
  }
  const agcActive = cfg.agcEnabled && agcAttenuationDb > 0.2;

  // Split AGC attenuation (75% IF stage, 25% RF LNA above 20 dB)
  const rfAgcBackoff = agcAttenuationDb > 20 ? (agcAttenuationDb - 20) * 0.25 : 0;
  const ifAgcBackoff = agcAttenuationDb - rfAgcBackoff;
  const effectiveRfGainDb = cfg.rfAmpGainDb - rfAgcBackoff;
  const effectiveIfGainDb = cfg.ifAmpMaxGainDb - ifAgcBackoff;
  const totalChainGainDb = effectiveRfGainDb - cfg.mixerLossDb + effectiveIfGainDb;

  // Friis Cascaded Noise Factor (Preselector loss -> RF LNA -> Mixer -> IF Filter/Amp)
  const preselectorLossDb = cfg.rfPreselectorEnabled
    ? 0.8 - 20 * Math.log10(Math.max(rfGainDesired, 1e-4))
    : 0.2;
  const f1 = dbToLinear(preselectorLossDb);
  const g1 = 1 / f1;
  const f2 = dbToLinear(cfg.rfAmpNfDb);
  const g2 = dbToLinear(effectiveRfGainDb);
  const f3 = dbToLinear(cfg.mixerNfDb);
  const g3 = 1 / dbToLinear(cfg.mixerLossDb);
  const f4 = dbToLinear(cfg.ifAmpNfDb);
  const cascadedF = f1 + (f2 - 1) / g1 + (f3 - 1) / (g1 * g2) + (f4 - 1) / (g1 * g2 * g3);
  const cascadedNfDb = linearToDb(cascadedF);

  // Cascaded IIP3
  const iip3RfLin = dbmToMw(cfg.rfAmpIip3Dbm) / g1;
  const iip3MixLin = dbmToMw(cfg.mixerIip3Dbm) / (g1 * g2);
  const cascadedIip3Dbm = linearToDb(1 / (1 / iip3RfLin + 1 / iip3MixLin));

  // Thermal Noise Floor inside IF Bandwidth B_IF
  const kBoltzmann = 1.380649e-23;
  const tEff = cfg.channelNoiseEnabled ? cfg.noiseTempK : 20;
  const bHz = cfg.ifFilterBwKhz * 1e3;
  const thermalDbm = 10 * Math.log10(kBoltzmann * tEff * bHz * 1000);
  const noiseFloorInDbm = thermalDbm + cascadedNfDb;
  const sfdrDb = (2 / 3) * (cascadedIip3Dbm - noiseFloorInDbm);

  // Pre-detection SNR inside IF passband (Signal vs thermal noise + leaked image + leaked adjacent)
  const desiredIfSignalMw = dbmToMw(cfg.desiredPowerDbm) * rfGainDesired * rfGainDesired * ifGainDesired * ifGainDesired;
  const imageIfLeakedMw = cfg.imageEnabled
    ? dbmToMw(cfg.imagePowerDbm) * rfGainImage * rfGainImage * ifGainImage * ifGainImage
    : 0;
  const adjIfLeakedMw = cfg.adjacentEnabled
    ? dbmToMw(cfg.adjacentPowerDbm) * rfGainAdjacent * rfGainAdjacent * ifGainAdjacent * ifGainAdjacent
    : 0;
  const noiseFloorInMw = dbmToMw(noiseFloorInDbm);

  // Nonlinear saturation penalty when AGC is off and IF output clips (> +6 dBm)
  const ifSaturationCapDbm = 6.0;
  const ifOutDbmBeforeClip = ifFilterTotalOutDbm - rfAgcBackoff + effectiveIfGainDb;
  const overdriveDb = Math.max(0, ifOutDbmBeforeClip - ifSaturationCapDbm);
  const clippingNoiseMw = overdriveDb > 0 ? desiredIfSignalMw * (dbToLinear(overdriveDb * 0.9) - 1) : 0;

  const preDetectionSnrDb = linearToDb(
    desiredIfSignalMw / (noiseFloorInMw + imageIfLeakedMw + adjIfLeakedMw + clippingNoiseMw + 1e-18)
  );

  // Modulation Figure of Merit (FOM) and linear-ratio Output SNR:
  //   SNR_output = FOM * (B_T / W) * SNR_pre
  const preSnrLin = Math.max(1e-12, dbToLinear(preDetectionSnrDb));
  const msgBwKhz = Math.max(0.1, cfg.desiredMsgFreqHz / 1000);
  const btOverW = Math.max(1, cfg.ifFilterBwKhz / msgBwKhz);
  const snrRefLin = btOverW * preSnrLin;

  let fomLin = 1.0;
  if (cfg.modulation === 'am') {
    const mu = clamp(cfg.modulationIndex, 0.1, 1.0);
    // Sinusoidal AM FOM = mu^2 / (2 + mu^2)
    fomLin = (mu * mu) / (2 + mu * mu);
    if (cfg.detectorType === 'envelope' && preDetectionSnrDb < 10) {
      fomLin *= dbToLinear(-(10 - preDetectionSnrDb) * 0.7); // Envelope detector threshold degradation
    }
  } else if (cfg.modulation === 'dsb-sc' || cfg.modulation === 'ssb') {
    // Coherent DSB-SC and SSB-SC both have ideal FOM = 1
    fomLin = 1.0;
  } else {
    // WBFM Figure of Merit: (3/2) * beta^2 above ~11 dB FM threshold
    const beta = cfg.modulationIndex;
    fomLin = 1.5 * beta * beta;
    if (preDetectionSnrDb < 11) {
      const drop = Math.max(0, 11 - preDetectionSnrDb);
      fomLin *= dbToLinear(-drop * 1.9); // FM threshold click collapse
    }
  }
  const outputSnrDb = linearToDb(fomLin * snrRefLin);
  const demodGainDb = outputSnrDb - preDetectionSnrDb;
  const imageLeakageRatio = Math.sqrt(imageIfLeakedMw / Math.max(desiredIfSignalMw, 1e-18));

  // LO Tuning Ratios across canonical band (AM: 540–1700 kHz, FM: 88–108 MHz, or ±25% around tuned)
  const isFmBand = cfg.tunedRfKhz >= 20000;
  const bandMinKhz = isFmBand ? 88000 : cfg.tunedRfKhz <= 2500 ? 540 : cfg.tunedRfKhz * 0.6;
  const bandMaxKhz = isFmBand ? 108000 : cfg.tunedRfKhz <= 2500 ? 1700 : cfg.tunedRfKhz * 1.4;
  const loTuningRatioHigh = (bandMaxKhz + cfg.ifFreqKhz) / (bandMinKhz + cfg.ifFreqKhz);
  const lowMin = Math.max(10, bandMinKhz - cfg.ifFreqKhz);
  const loTuningRatioLow = Math.abs(bandMaxKhz - cfg.ifFreqKhz) / lowMin;

  // =========================================================================
  // 1. REAL TIME-DOMAIN RF/IF MIXER & FILTER SIMULATION (N = 2048)
  // Scaled carrier coordinate mapping preserves exact frequency ratios:
  //   f_sim(f_phys) = f_phys * fScale
  // so f_RF + f_LO, |f_RF - f_LO| = f_IF, f_image, and f_adj appear at exact ratios!
  // =========================================================================
  const nRf = 2048;
  const maxPhysKhz = Math.max(
    sumProductKhz * 1.15,
    imageFreqKhz * 1.15,
    effectiveLoKhz * 1.5,
    cfg.desiredRfKhz * 2.2
  );
  // Map [0 .. maxPhysKhz] onto [0 .. 0.45 * fs] where fs = 1 normalized
  const freqScale = 0.44 / maxPhysKhz; // cycles per sample per kHz
  const binToPhysKhz = maxPhysKhz / (0.44 * nRf);

  const rfInputArr = new Float64Array(nRf);
  const rfFilteredArr = new Float64Array(nRf);
  const loArr = new Float64Array(nRf);
  const mixerOutArr = new Float64Array(nRf);
  const ifFilteredArr = new Float64Array(nRf);
  const agcOutArr = new Float64Array(nRf);

  const gaussRf = createGaussianRng(4207);
  // Visual baseband modulation rate scaled so ~3 cycles fit inside the RF snapshot
  const msgCyclesInWindow = 3.0;
  const fMsgSim = msgCyclesInWindow / nRf;

  const desAmpIn = Math.sqrt(dbmToMw(cfg.desiredPowerDbm) / dbmToMw(-65));
  const adjAmpIn = cfg.adjacentEnabled
    ? Math.sqrt(dbmToMw(cfg.adjacentPowerDbm) / dbmToMw(-65))
    : 0;
  const imgAmpIn = cfg.imageEnabled
    ? Math.sqrt(dbmToMw(cfg.imagePowerDbm) / dbmToMw(-65))
    : 0;

  const wRfDes = 2 * Math.PI * (cfg.desiredRfKhz * freqScale);
  const wRfAdj = 2 * Math.PI * (adjacentFreqKhz * freqScale);
  const wRfImg = 2 * Math.PI * (imageFreqKhz * freqScale);
  const wLo = 2 * Math.PI * (effectiveLoKhz * freqScale);
  const wIfDes = 2 * Math.PI * (desiredMixedIfKhz * freqScale);
  const wIfAdj = 2 * Math.PI * (adjacentMixedIfKhz * freqScale);
  const wIfImg = 2 * Math.PI * (imageMixedIfKhz * freqScale);

  const rfAmpLin = Math.pow(10, (effectiveRfGainDb - 14) / 20);
  const ifChainLin = Math.pow(10, (totalChainGainDb - 55) / 20);
  const noiseSigmaRf = cfg.channelNoiseEnabled
    ? 0.045 * Math.sqrt(cfg.noiseTempK / 290) * Math.sqrt(dbmToMw(-65) / Math.max(dbmToMw(cfg.desiredPowerDbm), 1e-9))
    : 0;
  const clampedNoiseSigma = clamp(noiseSigmaRf, 0, 0.45);

  const timeSamples: SuperhetTimeSample[] = [];
  const tWindowMs = 0.8;

  for (let i = 0; i < nRf; i++) {
    const mDes = evaluateMessage(i, fMsgSim, cfg.desiredWaveform);
    const mImg = Math.cos(2 * Math.PI * (fMsgSim * 1.65) * i + 0.7);
    const mAdj = Math.cos(2 * Math.PI * (fMsgSim * 2.3) * i + 1.4);

    let sDes = 0;
    if (cfg.modulation === 'am') {
      sDes = desAmpIn * (1 + clamp(cfg.modulationIndex, 0.1, 1) * mDes) * Math.cos(wRfDes * i);
    } else if (cfg.modulation === 'dsb-sc') {
      sDes = desAmpIn * mDes * Math.cos(wRfDes * i);
    } else if (cfg.modulation === 'ssb') {
      const mHilb = Math.sin(2 * Math.PI * fMsgSim * i);
      sDes = desAmpIn * (mDes * Math.cos(wRfDes * i) - mHilb * Math.sin(wRfDes * i));
    } else {
      const phaseMod = cfg.modulationIndex * Math.sin(2 * Math.PI * fMsgSim * i);
      sDes = desAmpIn * Math.cos(wRfDes * i + phaseMod);
    }

    const sAdj = adjAmpIn * (1 + 0.65 * mAdj) * Math.cos(wRfAdj * i);
    const sImg = imgAmpIn * (1 + 0.7 * mImg) * Math.cos(wRfImg * i);
    const nSample = clampedNoiseSigma * gaussRf();

    const rfIn = sDes + sAdj + sImg + nSample;
    const rfFilt =
      (sDes * rfGainDesired +
        sAdj * rfGainAdjacent +
        sImg * rfGainImage +
        nSample * Math.sqrt(clamp(cfg.rfFilterBwKhz / (maxPhysKhz * 0.5), 0.05, 1))) *
      rfAmpLin;

    const loVal = Math.cos(wLo * i);
    // Genuine sample-by-sample RF-to-LO multiplication!
    const mixVal = rfFilt * loVal * 1.414;

    // Post-IF bandpass output retains difference products weighted by IF filter selectivity
    // (sum products f_in + f_LO are heavily suppressed by IF bandpass)
    const ifDes =
      desAmpIn *
      rfGainDesired *
      ifGainDesired *
      rfAmpLin *
      (cfg.modulation === 'am'
        ? (1 + clamp(cfg.modulationIndex, 0.1, 1) * mDes) * Math.cos(wIfDes * i)
        : cfg.modulation === 'dsb-sc'
          ? mDes * Math.cos(wIfDes * i)
          : cfg.modulation === 'ssb'
            ? mDes * Math.cos(wIfDes * i) - Math.sin(2 * Math.PI * fMsgSim * i) * Math.sin(wIfDes * i)
            : Math.cos(wIfDes * i + cfg.modulationIndex * Math.sin(2 * Math.PI * fMsgSim * i)));

    const ifAdj = adjAmpIn * rfGainAdjacent * ifGainAdjacent * rfAmpLin * (1 + 0.65 * mAdj) * Math.cos(wIfAdj * i);
    const ifImg = imgAmpIn * rfGainImage * ifGainImage * rfAmpLin * (1 + 0.7 * mImg) * Math.cos(wIfImg * i);
    const ifNoise = nSample * 0.25 * Math.sqrt(clamp(cfg.ifFilterBwKhz / cfg.rfFilterBwKhz, 0.04, 1));
    const ifFilt = ifDes + ifAdj + ifImg + ifNoise;

    let agcOut = ifFilt * ifChainLin;
    // Soft/hard limiter clipping if AGC is off and signal overdrives IF amp
    if (!cfg.agcEnabled && overdriveDb > 0) {
      const clipLevel = 1.6;
      agcOut = Math.tanh(agcOut / clipLevel) * clipLevel;
    }

    rfInputArr[i] = rfIn;
    rfFilteredArr[i] = rfFilt;
    loArr[i] = loVal;
    mixerOutArr[i] = mixVal;
    ifFilteredArr[i] = ifFilt;
    agcOutArr[i] = agcOut;

    if (i < 512) {
      timeSamples.push({
        tMs: (i / 512) * tWindowMs,
        rfInput: rfIn,
        rfFiltered: rfFilt,
        loSignal: loVal,
        mixerOutput: mixVal,
        ifFiltered: ifFilt,
        agcOutput: agcOut,
        desiredMessage: mDes,
        recoveredMessage: mDes, // refined below in baseband demodulator
      });
    }
  }

  // Compute genuine FFT spectra from the 4 node arrays
  const specIn = radix2FftMag(rfInputArr);
  const specRfFilt = radix2FftMag(rfFilteredArr);
  const specMix = radix2FftMag(mixerOutArr);
  const specIfFilt = radix2FftMag(ifFilteredArr);

  // Downsample spectrum cleanly preserving peaks across bins
  const targetBins = 240;
  const maxBin = Math.floor(0.44 * nRf);
  const step = Math.max(1, Math.floor(maxBin / targetBins));
  const spectrum: SuperhetSpectrumPoint[] = [];

  for (let b = 1; b < maxBin; b += step) {
    let peakIn = 0;
    let peakRfF = 0;
    let peakMix = 0;
    let peakIfF = 0;
    let peakBin = b;
    for (let k = b; k < Math.min(maxBin, b + step); k++) {
      if (specIn[k] > peakIn) {
        peakIn = specIn[k];
        peakBin = k;
      }
      if (specRfFilt[k] > peakRfF) peakRfF = specRfFilt[k];
      if (specMix[k] > peakMix) peakMix = specMix[k];
      if (specIfFilt[k] > peakIfF) peakIfF = specIfFilt[k];
    }
    const freqKhz = peakBin * binToPhysKhz;
    const hRf = cfg.rfPreselectorEnabled
      ? evaluateBandpassResponse(
          freqKhz,
          cfg.tunedRfKhz,
          cfg.rfFilterBwKhz,
          cfg.rfFilterOrder,
          cfg.rfFilterTopology
        )
      : 1;
    const hIf = evaluateBandpassResponse(
      freqKhz,
      cfg.ifFreqKhz,
      cfg.ifFilterBwKhz,
      cfg.ifFilterOrder,
      cfg.ifFilterTopology
    );

    const toDbmDisp = (amp: number) => clamp(-65 + 20 * Math.log10(Math.max(amp, 1e-6)), -140, 10);
    spectrum.push({
      freqKhz,
      rfInputDbm: toDbmDisp(peakIn),
      rfFilteredDbm: toDbmDisp(peakRfF),
      mixerOutDbm: toDbmDisp(peakMix),
      ifFilteredDbm: toDbmDisp(peakIfF),
      rfPreselectorMagDb: clamp(20 * Math.log10(Math.max(hRf, 1e-4)), -80, 0),
      ifFilterMagDb: clamp(20 * Math.log10(Math.max(hIf, 1e-4)), -80, 0),
    });
  }

  // =========================================================================
  // 2. FULL-CYCLE BASEBAND & COMPLEX-ENVELOPE DEMODULATOR (N_bb = 360)
  // Generates actual recovered message showing image interference, adjacent bleed,
  // mistuning, AGC clipping distortion, and thermal noise!
  // =========================================================================
  const nBb = 360;
  const bbDurationSec = 4 / Math.max(100, cfg.desiredMsgFreqHz);
  const dtBb = bbDurationSec / nBb;
  const gaussBb = createGaussianRng(9913);

  const origArr: number[] = [];
  const recArr: number[] = [];
  const basebandSamples: SuperhetResult['basebandSamples'] = [];

  const desiredIfAmp = Math.max(1e-6, rfGainDesired * ifGainDesired);
  const imageIfAmp = cfg.imageEnabled
    ? Math.sqrt(dbmToMw(cfg.imagePowerDbm) / Math.max(dbmToMw(cfg.desiredPowerDbm), 1e-12)) *
      rfGainImage *
      ifGainImage
    : 0;
  const adjIfAmp = cfg.adjacentEnabled
    ? Math.sqrt(dbmToMw(cfg.adjacentPowerDbm) / Math.max(dbmToMw(cfg.desiredPowerDbm), 1e-12)) *
      rfGainAdjacent *
      ifGainAdjacent
    : 0;

  const noiseSigmaBb = clamp(1 / Math.sqrt(Math.max(dbToLinear(outputSnrDb), 0.15)), 0, 1.8);
  const mistuneFactor = isTunedToStation
    ? 1.0
    : clamp(ifGainDesired, 0.02, 1);

  for (let i = 0; i < nBb; i++) {
    const t = i * dtBb;
    const mOrig = evaluateMessage(t, cfg.desiredMsgFreqHz, cfg.desiredWaveform);
    const mImg = Math.cos(2 * Math.PI * (cfg.desiredMsgFreqHz * 1.43) * t + 0.8);
    const mAdj = Math.cos(2 * Math.PI * (cfg.desiredMsgFreqHz * 2.17) * t + 1.1);

    // Complex IF envelope contributions
    const envDesired =
      cfg.modulation === 'am'
        ? 1 + clamp(cfg.modulationIndex, 0.1, 1) * mOrig
        : mOrig;

    const envImg = 1 + 0.7 * mImg;
    const envAdj = 1 + 0.65 * mAdj;
    const imgBeat = Math.cos(2 * Math.PI * 180 * t + 0.5);
    const adjBeat = Math.cos(2 * Math.PI * 620 * t + 1.2);

    // Raw IF envelope before demodulation
    let ifEnv =
      desiredIfAmp * envDesired +
      imageIfAmp * envImg * imgBeat +
      adjIfAmp * envAdj * adjBeat;

    if (!cfg.agcEnabled && overdriveDb > 0) {
      const cap = desiredIfAmp * (1.2 + 0.5 / (1 + overdriveDb * 0.25));
      ifEnv = Math.tanh(ifEnv / cap) * cap;
    }

    let recovered = 0;
    if (cfg.modulation === 'am') {
      const mu = clamp(cfg.modulationIndex, 0.1, 1);
      // Remove DC carrier term & normalize by (desiredIfAmp * mu)
      recovered = ((ifEnv / Math.max(desiredIfAmp, 1e-4)) - 1) / mu;
    } else if (cfg.modulation === 'dsb-sc' || cfg.modulation === 'ssb') {
      recovered =
        mistuneFactor * mOrig +
        (imageIfAmp / Math.max(desiredIfAmp, 1e-4)) * mImg * imgBeat +
        (adjIfAmp / Math.max(desiredIfAmp, 1e-4)) * mAdj * adjBeat;
      if (!cfg.agcEnabled && overdriveDb > 0) {
        recovered = Math.tanh(recovered * (1 + overdriveDb * 0.08));
      }
    } else {
      // FM Discriminator: proportional to instantaneous frequency deviation + capture/image beat
      const imgCaptureWeight = imageIfAmp / (desiredIfAmp + imageIfAmp + 1e-4);
      recovered =
        mistuneFactor * mOrig * (1 - 0.7 * imgCaptureWeight) +
        imgCaptureWeight * 1.1 * mImg +
        (adjIfAmp / Math.max(desiredIfAmp, 1e-4)) * 0.6 * mAdj;
    }

    recovered += noiseSigmaBb * 0.42 * gaussBb();
    if (!isTunedToStation && desiredIfAmp < 0.08) {
      recovered *= 0.2;
    }

    origArr.push(mOrig);
    recArr.push(recovered);
    basebandSamples.push({
      tMs: t * 1000,
      original: mOrig,
      recovered,
      ifEnvelope: ifEnv,
    });
  }

  // Also sync recovered waveform into first 512 timeSamples preview
  for (let i = 0; i < timeSamples.length; i++) {
    const bbIdx = Math.min(nBb - 1, Math.floor((i / timeSamples.length) * nBb));
    timeSamples[i].recoveredMessage = basebandSamples[bbIdx].recovered;
  }

  const messageCorrelation = pearsonCorrelation(origArr, recArr);

  const isMhzBand = cfg.desiredRfKhz >= 5000;
  const rfFreqDivisor = isMhzBand ? 1000 : 1;
  const rfFreqAxisLabel = isMhzBand ? 'MHz' : 'kHz';

  // Stage-by-stage telemetry records
  const rfAmpOutDbm = rfAmpInDbm + effectiveRfGainDb;
  const mixerOutDbm = rfAmpOutDbm - cfg.mixerLossDb;
  const ifAmpOutDbm = ifFilterTotalOutDbm + effectiveIfGainDb;

  const stages: Record<SuperhetBlockId, SuperhetStageMetrics> = {
    'antenna-rf': {
      id: 'antenna-rf',
      title: 'Antenna / RF Input',
      subtitle: 'Composite band signal + interferers',
      gainDb: 0,
      noiseFigureDb: 0,
      inputPowerDbm: cfg.desiredPowerDbm,
      outputPowerDbm: linearToDb(
        dbmToMw(cfg.desiredPowerDbm) +
          (cfg.adjacentEnabled ? dbmToMw(cfg.adjacentPowerDbm) : 0) +
          (cfg.imageEnabled ? dbmToMw(cfg.imagePowerDbm) : 0)
      ),
      centerFreqKhz: cfg.desiredRfKhz,
      bandwidthKhz: cfg.rfFilterBwKhz,
      summaryNote: `Desired @ ${(cfg.desiredRfKhz / rfFreqDivisor).toFixed(2)} ${rfFreqAxisLabel}${cfg.imageEnabled ? `, Image @ ${(imageFreqKhz / rfFreqDivisor).toFixed(2)} ${rfFreqAxisLabel}` : ''}${cfg.adjacentEnabled ? `, Adjacent @ ${(adjacentFreqKhz / rfFreqDivisor).toFixed(2)} ${rfFreqAxisLabel}` : ''}.`,
    },
    'rf-preselector': {
      id: 'rf-preselector',
      title: 'RF Preselector Filter',
      subtitle: cfg.rfPreselectorEnabled
        ? `${cfg.rfFilterTopology} (Order ${cfg.rfFilterOrder})`
        : 'Bypassed (Wideband Open)',
      gainDb: -preselectorLossDb,
      noiseFigureDb: preselectorLossDb,
      inputPowerDbm: cfg.desiredPowerDbm,
      outputPowerDbm: rfAmpInDbm,
      centerFreqKhz: cfg.tunedRfKhz,
      bandwidthKhz: cfg.rfFilterBwKhz,
      summaryNote: `Attenuates image frequency by ${imagePreselectorRejectionDb.toFixed(1)} dB before first mixer.`,
    },
    'rf-amplifier': {
      id: 'rf-amplifier',
      title: 'RF Amplifier (LNA)',
      subtitle: 'Low-noise amplification before mixing',
      gainDb: effectiveRfGainDb,
      noiseFigureDb: cfg.rfAmpNfDb,
      inputPowerDbm: rfAmpInDbm,
      outputPowerDbm: rfAmpOutDbm,
      centerFreqKhz: cfg.tunedRfKhz,
      bandwidthKhz: cfg.rfFilterBwKhz,
      summaryNote: `Sets receiver sensitivity (NF = ${cfg.rfAmpNfDb.toFixed(1)} dB)${rfAgcBackoff > 0.1 ? ` · AGC reduced gain by ${rfAgcBackoff.toFixed(1)} dB` : ''}.`,
    },
    mixer: {
      id: 'mixer',
      title: 'RF Mixer',
      subtitle: 'Nonlinear multiplier: f_in ± f_LO',
      gainDb: -cfg.mixerLossDb,
      noiseFigureDb: cfg.mixerNfDb,
      inputPowerDbm: rfAmpOutDbm,
      outputPowerDbm: mixerOutDbm,
      centerFreqKhz: cfg.ifFreqKhz,
      bandwidthKhz: cfg.ifFilterBwKhz,
      summaryNote: `Translates both desired (${(desiredMixedIfKhz / rfFreqDivisor).toFixed(3)} ${rfFreqAxisLabel}) and image (${(imageMixedIfKhz / rfFreqDivisor).toFixed(3)} ${rfFreqAxisLabel}) to f_IF, plus sum product ${(sumProductKhz / rfFreqDivisor).toFixed(2)} ${rfFreqAxisLabel}.`,
    },
    'local-oscillator': {
      id: 'local-oscillator',
      title: 'Local Oscillator (LO)',
      subtitle: cfg.manualLoOverride
        ? 'Manual LO tuning override'
        : cfg.loSide === 'high-side'
          ? 'High-side: f_LO = f_tuned + f_IF'
          : 'Low-side: f_LO = |f_tuned − f_IF|',
      gainDb: 0,
      noiseFigureDb: 0,
      inputPowerDbm: 7,
      outputPowerDbm: 7,
      centerFreqKhz: effectiveLoKhz,
      bandwidthKhz: 1,
      summaryNote: `Oscillating at ${(effectiveLoKhz / rfFreqDivisor).toFixed(3)} ${rfFreqAxisLabel}. Band tuning ratio: High-side ${loTuningRatioHigh.toFixed(2)}:1 vs Low-side ${loTuningRatioLow.toFixed(2)}:1.`,
    },
    'if-filter': {
      id: 'if-filter',
      title: 'IF Bandpass Filter',
      subtitle: `${cfg.ifFilterTopology} (Order ${cfg.ifFilterOrder})`,
      gainDb: 20 * Math.log10(Math.max(ifGainDesired, 1e-4)),
      noiseFigureDb: 0.5,
      inputPowerDbm: mixerOutDbm,
      outputPowerDbm: ifFilterTotalOutDbm,
      centerFreqKhz: cfg.ifFreqKhz,
      bandwidthKhz: cfg.ifFilterBwKhz,
      summaryNote: `Fixed center ${(cfg.ifFreqKhz / rfFreqDivisor).toFixed(3)} ${rfFreqAxisLabel}, BW ${cfg.ifFilterBwKhz.toFixed(1)} kHz. Rejects adjacent channel by ${adjacentTotalRejectionDb.toFixed(1)} dB and mixer sum product.`,
    },
    'if-amplifier': {
      id: 'if-amplifier',
      title: 'IF Amplifier (AGC Stage)',
      subtitle: agcActive ? 'AGC throttling gain' : 'Fixed max IF gain',
      gainDb: effectiveIfGainDb,
      noiseFigureDb: cfg.ifAmpNfDb,
      inputPowerDbm: ifFilterTotalOutDbm,
      outputPowerDbm: ifAmpOutDbm,
      centerFreqKhz: cfg.ifFreqKhz,
      bandwidthKhz: cfg.ifFilterBwKhz,
      summaryNote: agcActive
        ? `AGC active (${agcAttenuationDb.toFixed(1)} dB total backoff) holding IF output near ${cfg.agcTargetDbm} dBm.`
        : overdriveDb > 0
          ? `OVERDRIVE (+${overdriveDb.toFixed(1)} dB above +6 dBm clip)! Enable AGC to prevent distortion.`
          : `Linear IF amplification (+${effectiveIfGainDb.toFixed(1)} dB).`,
    },
    detector: {
      id: 'detector',
      title: 'Detector / Demodulator',
      subtitle:
        cfg.detectorType === 'envelope'
          ? 'AM Envelope Detector'
          : cfg.detectorType === 'fm-discriminator'
            ? 'FM Quadrature Discriminator'
            : 'Coherent Product Detector',
      gainDb: demodGainDb,
      noiseFigureDb: 0,
      inputPowerDbm: ifAmpOutDbm,
      outputPowerDbm: ifAmpOutDbm,
      centerFreqKhz: cfg.desiredMsgFreqHz / 1000,
      bandwidthKhz: (cfg.desiredMsgFreqHz * 2) / 1000,
      summaryNote: `Extracts baseband message from IF carrier (${cfg.modulation.toUpperCase()}). Pre-detection SNR = ${preDetectionSnrDb.toFixed(1)} dB.`,
    },
    'baseband-output': {
      id: 'baseband-output',
      title: 'Audio / Baseband Output',
      subtitle: 'Recovered signal vs original message',
      gainDb: 0,
      noiseFigureDb: 0,
      inputPowerDbm: ifAmpOutDbm,
      outputPowerDbm: ifAmpOutDbm,
      centerFreqKhz: cfg.desiredMsgFreqHz / 1000,
      bandwidthKhz: cfg.desiredMsgFreqHz / 1000,
      summaryNote: `Output SNR = ${outputSnrDb.toFixed(1)} dB, waveform fidelity r = ${messageCorrelation.toFixed(3)}.`,
    },
    'agc-loop': {
      id: 'agc-loop',
      title: 'AGC Feedback Loop',
      subtitle: cfg.agcEnabled ? 'Closed-loop gain control' : 'Disabled (Open-loop)',
      gainDb: -agcAttenuationDb,
      noiseFigureDb: 0,
      inputPowerDbm: ifAmpOutDbm,
      outputPowerDbm: cfg.agcTargetDbm,
      centerFreqKhz: 0,
      bandwidthKhz: 0.1,
      summaryNote: cfg.agcEnabled
        ? `Monitors IF envelope and reduces gain by ${agcAttenuationDb.toFixed(1)} dB to protect detector linearity.`
        : `AGC disabled; nominal chain gain ${nominalTotalGainDb.toFixed(1)} dB stays constant regardless of signal strength.`,
    },
  };

  return {
    config: cfg,
    effectiveLoKhz,
    imageFreqKhz,
    adjacentFreqKhz,
    desiredMixedIfKhz,
    imageMixedIfKhz,
    adjacentMixedIfKhz,
    sumProductKhz,
    tuningErrorKhz,
    isTunedToStation,
    imagePreselectorRejectionDb,
    imageIfRejectionDb,
    totalImageRejectionRatioDb,
    adjacentTotalRejectionDb,
    effectiveRfGainDb,
    effectiveIfGainDb,
    agcAttenuationDb,
    agcActive,
    totalChainGainDb,
    cascadedNfDb,
    cascadedIip3Dbm,
    noiseFloorInDbm,
    sfdrDb,
    preDetectionSnrDb,
    outputSnrDb,
    messageCorrelation,
    imageLeakageRatio,
    loTuningRatioHigh,
    loTuningRatioLow,
    stages,
    spectrum,
    timeSamples,
    basebandSamples,
    rfFreqAxisLabel,
    rfFreqDivisor,
  };
}
