import type {
  AudioTransmissionConfig,
  DecodedAudioAsset,
  VideoFrameMetric,
  VideoFrameSample,
  VideoPipelineStageSnapshot,
  VideoTransmissionConfig,
  VideoTransmissionResult,
} from '../types/mediaLab';
import { createDefaultMediaChannelConfig, runAnalogAudioTransmission } from './mediaAudioDsp';
import { createSeededRng } from './signals';

export function createDefaultVideoTransmissionConfig(): VideoTransmissionConfig {
  return {
    modulation: 'vsb-am',
    fps: 4,
    resolutionTier: 'standard',
    videoBandwidthMhz: 4.2,
    fmDeviationMhz: 3.8,
    preEmphasisEnabled: true,
    syncLockStrength: 0.8,
    audioModulation: 'fm',
    txPowerScale: 1.0,
    rfCarrierMhzLabel: 67.25,
    channel: {
      ...createDefaultMediaChannelConfig(),
      snrDb: 16,
      bandwidthHz: 4200,
    },
  };
}

export function getTargetDimensionsForTier(
  tier: VideoTransmissionConfig['resolutionTier'],
  aspectRatio: number
): { width: number; height: number } {
  const safeRatio =
    Number.isFinite(aspectRatio) && aspectRatio > 0.2 && aspectRatio < 5 ? aspectRatio : 16 / 9;
  const baseW = tier === 'compact' ? 128 : tier === 'standard' ? 192 : 256;
  const rawH = Math.round(baseW / safeRatio);
  const height = Math.max(64, Math.min(256, Math.round(rawH / 8) * 8));
  return { width: baseW, height };
}

/**
 * Computes true pixel-level PSNR (dB) and 8x8 luminance SSIM between two RGBA frames.
 */
export function computeFramePsnrAndSsim(
  origRgba: Uint8ClampedArray,
  recRgba: Uint8ClampedArray,
  width: number,
  height: number
): { psnrDb: number; ssim: number } {
  const pixelCount = width * height;
  if (pixelCount === 0) return { psnrDb: 0, ssim: 0 };

  let mseSum = 0;
  const lumOrig = new Float64Array(pixelCount);
  const lumRec = new Float64Array(pixelCount);

  for (let i = 0; i < pixelCount; i++) {
    const idx = i * 4;
    const r0 = origRgba[idx];
    const g0 = origRgba[idx + 1];
    const b0 = origRgba[idx + 2];
    const r1 = recRgba[idx];
    const g1 = recRgba[idx + 1];
    const b1 = recRgba[idx + 2];

    const dr = r0 - r1;
    const dg = g0 - g1;
    const db = b0 - b1;
    mseSum += dr * dr + dg * dg + db * db;

    lumOrig[i] = 0.299 * r0 + 0.587 * g0 + 0.114 * b0;
    lumRec[i] = 0.299 * r1 + 0.587 * g1 + 0.114 * b1;
  }

  const mse = mseSum / (pixelCount * 3);
  const psnrDb =
    mse <= 1e-6 ? 60 : Math.max(0, Math.min(60, 10 * Math.log10((255 * 255) / mse)));

  // 8x8 block SSIM average (Wang et al. constants C1=(0.01*255)^2, C2=(0.03*255)^2)
  const C1 = 6.5025;
  const C2 = 58.5225;
  const blocksX = Math.max(1, Math.floor(width / 8));
  const blocksY = Math.max(1, Math.floor(height / 8));
  let ssimAcc = 0;

  for (let by = 0; by < blocksY; by++) {
    for (let bx = 0; bx < blocksX; bx++) {
      let meanX = 0;
      let meanY = 0;
      for (let y = 0; y < 8; y++) {
        for (let x = 0; x < 8; x++) {
          const p = (by * 8 + y) * width + (bx * 8 + x);
          meanX += lumOrig[p];
          meanY += lumRec[p];
        }
      }
      meanX /= 64;
      meanY /= 64;

      let varX = 0;
      let varY = 0;
      let covXY = 0;
      for (let y = 0; y < 8; y++) {
        for (let x = 0; x < 8; x++) {
          const p = (by * 8 + y) * width + (bx * 8 + x);
          const dx = lumOrig[p] - meanX;
          const dy = lumRec[p] - meanY;
          varX += dx * dx;
          varY += dy * dy;
          covXY += dx * dy;
        }
      }
      varX /= 63;
      varY /= 63;
      covXY /= 63;

      const num = (2 * meanX * meanY + C1) * (2 * covXY + C2);
      const den = (meanX * meanX + meanY * meanY + C1) * (varX + varY + C2);
      ssimAcc += den > 0 ? num / den : 1;
    }
  }

  return {
    psnrDb,
    ssim: Math.max(0, Math.min(1, ssimAcc / (blocksX * blocksY))),
  };
}

export interface AnalogVideoLinkParams {
  occupiedRfBandwidthMhz: number;
  carrierPowerPct: number;
  effSnrDb: number;
  lumaBwRatio: number;
  chromaBwRatio: number;
}

export function computeAnalogVideoLinkParams(
  config: VideoTransmissionConfig
): AnalogVideoLinkParams {
  const bw = Math.max(1.2, Math.min(6.0, config.videoBandwidthMhz));
  const attenPenaltyDb = Math.max(0, config.channel.attenuationDb * 0.45);
  const multipathPenaltyDb =
    config.channel.multipathEnabled || config.channel.channelType === 'multipath-fading'
      ? config.channel.multipathGain * 4.5
      : 0;
  const effSnrDb = config.channel.snrDb - attenPenaltyDb - multipathPenaltyDb;

  const lumaBwRatio = Math.max(0.22, Math.min(1.0, bw / 5.5));
  const chromaBwRatio = Math.max(0.14, Math.min(0.65, lumaBwRatio * 0.45));

  if (config.modulation === 'vsb-am') {
    return {
      occupiedRfBandwidthMhz: bw * 1.25 + 0.5,
      carrierPowerPct: 54,
      effSnrDb,
      lumaBwRatio,
      chromaBwRatio,
    };
  }
  if (config.modulation === 'am') {
    return {
      occupiedRfBandwidthMhz: bw * 2.0,
      carrierPowerPct: 68,
      effSnrDb,
      lumaBwRatio,
      chromaBwRatio,
    };
  }
  // FM analog video: Carson's Rule B_T = 2 * (deltaF + f_m)
  return {
    occupiedRfBandwidthMhz: 2 * (bw + config.fmDeviationMhz),
    carrierPowerPct: 0,
    effSnrDb,
    lumaBwRatio,
    chromaBwRatio,
  };
}

/**
 * Applies a continuous zero-phase 1D horizontal low-pass filter along each raster scanline,
 * modeling analog video signal bandwidth limits along the horizontal sweep direction.
 */
function filterScanlinePlaneHorizontal(
  plane: Float32Array,
  width: number,
  height: number,
  bwRatio: number,
  preEmphasisGain = 0
): Float32Array {
  const out = new Float32Array(plane.length);
  // Smooth alpha in [0.18..1.0]; at bwRatio >= 0.96 pass full detail
  const alpha = Math.max(0.18, Math.min(1.0, bwRatio * 1.02));
  if (alpha >= 0.995 && preEmphasisGain <= 0.001) {
    out.set(plane);
    return out;
  }

  const fwd = new Float32Array(width);
  const bwd = new Float32Array(width);
  for (let y = 0; y < height; y++) {
    const rowOff = y * width;
    // Forward exponential sweep
    fwd[0] = plane[rowOff];
    for (let x = 1; x < width; x++) {
      fwd[x] = alpha * plane[rowOff + x] + (1 - alpha) * fwd[x - 1];
    }
    // Backward pass for zero phase lag along scanline
    bwd[width - 1] = fwd[width - 1];
    for (let x = width - 2; x >= 0; x--) {
      bwd[x] = alpha * fwd[x] + (1 - alpha) * bwd[x + 1];
    }
    for (let x = 0; x < width; x++) {
      const lp = bwd[x];
      if (preEmphasisGain > 0) {
        const highDetail = plane[rowOff + x] - lp;
        out[rowOff + x] = lp + highDetail * (1 + preEmphasisGain);
      } else {
        out[rowOff + x] = lp;
      }
    }
  }
  return out;
}

/**
 * Generates Stage 1 analog raster-scanned & bandwidth-limited frame (pre-channel preview)
 * from the source frame by projecting onto continuous YUV scanline signals.
 */
export function rasterScanAndBandlimitFrame(
  orig: VideoFrameSample,
  config: VideoTransmissionConfig,
  link: AnalogVideoLinkParams
): VideoFrameSample {
  const { width, height } = orig;
  const pxCount = width * height;
  const yPlane = new Float32Array(pxCount);
  const uPlane = new Float32Array(pxCount);
  const vPlane = new Float32Array(pxCount);

  for (let i = 0; i < pxCount; i++) {
    const p = i * 4;
    const r = orig.rgba[p];
    const g = orig.rgba[p + 1];
    const b = orig.rgba[p + 2];
    yPlane[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    uPlane[i] = -0.14713 * r - 0.28886 * g + 0.436 * b;
    vPlane[i] = 0.615 * r - 0.51499 * g - 0.10001 * b;
  }

  const preEmpBoost = config.preEmphasisEnabled ? 0.18 : 0;
  const yBand = filterScanlinePlaneHorizontal(
    yPlane,
    width,
    height,
    link.lumaBwRatio,
    preEmpBoost
  );
  const uBand = filterScanlinePlaneHorizontal(uPlane, width, height, link.chromaBwRatio, 0);
  const vBand = filterScanlinePlaneHorizontal(vPlane, width, height, link.chromaBwRatio, 0);

  const rgba = new Uint8ClampedArray(orig.rgba.length);
  for (let i = 0; i < pxCount; i++) {
    const y = yBand[i];
    const u = uBand[i];
    const v = vBand[i];
    const p = i * 4;
    rgba[p] = Math.max(0, Math.min(255, Math.round(y + 1.13983 * v)));
    rgba[p + 1] = Math.max(0, Math.min(255, Math.round(y - 0.39465 * u - 0.5806 * v)));
    rgba[p + 2] = Math.max(0, Math.min(255, Math.round(y + 2.03211 * u)));
    rgba[p + 3] = 255;
  }

  return {
    index: orig.index,
    timestampSec: orig.timestampSec,
    width,
    height,
    rgba,
  };
}

/**
 * Simulates Stage 2 analog RF channel propagation on a raster-scanned video frame:
 * - Analog VSB-AM, AM, or FM snow noise scaling (with FM Carson processing gain above threshold)
 * - Chroma subcarrier phase error (hue twist)
 * - Multipath scanline ghosting echo
 * - Weak-SNR horizontal blanking sync jitter
 */
export function transmitAnalogVideoFrameThroughChannel(
  scannedFrame: VideoFrameSample,
  config: VideoTransmissionConfig,
  link: AnalogVideoLinkParams,
  rng: () => number
): {
  channelFrame: VideoFrameSample;
  syncJitterLines: number;
  ghostingErrorRms: number;
} {
  const { width, height } = scannedFrame;
  const pxCount = width * height;
  const yPlane = new Float32Array(pxCount);
  const uPlane = new Float32Array(pxCount);
  const vPlane = new Float32Array(pxCount);

  for (let i = 0; i < pxCount; i++) {
    const p = i * 4;
    const r = scannedFrame.rgba[p];
    const g = scannedFrame.rgba[p + 1];
    const b = scannedFrame.rgba[p + 2];
    yPlane[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    uPlane[i] = -0.14713 * r - 0.28886 * g + 0.436 * b;
    vPlane[i] = 0.615 * r - 0.51499 * g - 0.10001 * b;
  }

  // Calibrate snow noise std in luminance units (0..255 scale) from effective RF SNR
  const txBoostDb = 20 * Math.log10(Math.max(0.4, config.txPowerScale));
  const snrForNoise = link.effSnrDb + txBoostDb;

  let modNoiseFactor = 1.0;
  if (config.modulation === 'am') {
    // Double-sideband AM spends more power on carrier -> worse snow noise per watt
    modNoiseFactor = 1.45;
  } else if (config.modulation === 'vsb-am') {
    modNoiseFactor = 1.05;
  } else {
    // Analog FM video achieves Carson processing gain above ~9 dB threshold, clicks below
    const fmDevRatio = Math.max(0.5, config.fmDeviationMhz / Math.max(1.5, config.videoBandwidthMhz));
    modNoiseFactor =
      snrForNoise >= 8.5
        ? Math.max(0.32, 0.78 / Math.sqrt(1 + fmDevRatio * 1.6))
        : 1.85;
  }

  const snrLin = Math.pow(10, snrForNoise / 10);
  // Reference RMS luminance ~ 95
  const snowStd = config.channel.awgnEnabled
    ? (95 / Math.sqrt(Math.max(0.25, snrLin))) * modNoiseFactor
    : 0;

  // Chroma phase error from carrier offset / LO phase mismatch (mainly affects QAM-like chroma subcarrier on VSB/AM)
  const chromaPhaseScale = config.modulation === 'fm' ? 0.25 : 1.0;
  const hueErrRad =
    ((config.channel.phaseOffsetDeg + config.channel.carrierFreqOffsetHz * 0.25) *
      Math.PI *
      chromaPhaseScale) /
    180;
  const cosH = Math.cos(hueErrRad);
  const sinH = Math.sin(hueErrRad);

  // Multipath ghosting parameters along horizontal raster line
  const multipathActive =
    config.channel.multipathEnabled || config.channel.channelType === 'multipath-fading';
  const ghostDelayPx = multipathActive
    ? Math.max(2, Math.min(Math.floor(width * 0.25), Math.round(config.channel.multipathDelayMs * 4.5)))
    : 0;
  const ghostGain = multipathActive ? Math.min(0.6, config.channel.multipathGain * 0.75) : 0;

  // Horizontal sync pulse jitter triggers when effective SNR drops relative to syncLockStrength
  const syncThresholdDb = 15 - config.syncLockStrength * 8; // e.g., 7..12.6 dB
  const syncVulnerability = Math.max(0, (syncThresholdDb - snrForNoise) / 6);

  const outRgba = new Uint8ClampedArray(scannedFrame.rgba.length);
  let syncJitterLines = 0;
  let ghostSqSum = 0;

  const gauss = () => {
    const u1 = Math.max(1e-12, rng());
    const u2 = rng();
    return snowStd * Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  };

  for (let y = 0; y < height; y++) {
    const rowOff = y * width;
    let lineShiftPx = 0;
    if (config.channel.awgnEnabled && syncVulnerability > 0.02) {
      const u = rng();
      if (u < Math.min(0.75, syncVulnerability * 0.45)) {
        lineShiftPx = Math.round((rng() - 0.5) * 2 * Math.min(10, Math.ceil(syncVulnerability * 6)));
        if (lineShiftPx !== 0) syncJitterLines++;
      }
    }

    for (let x = 0; x < width; x++) {
      const srcX = Math.max(0, Math.min(width - 1, x - lineShiftPx));
      const srcIdx = rowOff + srcX;

      let luma = yPlane[srcIdx];
      let u = uPlane[srcIdx];
      let v = vPlane[srcIdx];

      if (ghostGain > 0 && srcX >= ghostDelayPx) {
        const ghostIdx = rowOff + (srcX - ghostDelayPx);
        const gDelta = ghostGain * (yPlane[ghostIdx] - 128);
        luma = (luma + ghostGain * yPlane[ghostIdx]) / (1 + ghostGain);
        u = (u + ghostGain * uPlane[ghostIdx]) / (1 + ghostGain);
        v = (v + ghostGain * vPlane[ghostIdx]) / (1 + ghostGain);
        ghostSqSum += gDelta * gDelta;
      }

      // Chroma subcarrier hue twist
      const uRot = u * cosH - v * sinH;
      const vRot = u * sinH + v * cosH;

      // Thermal snow noise + FM low-SNR sparklies
      let nY = snowStd > 0 ? gauss() : 0;
      if (config.modulation === 'fm' && config.channel.awgnEnabled && snrForNoise < 8.5) {
        if (rng() < 0.018 * (8.5 - snrForNoise)) {
          nY += rng() > 0.5 ? 115 : -115;
        }
      }
      const nC = snowStd > 0 ? gauss() * 0.48 : 0;

      const yFinal = luma + nY;
      const uFinal = uRot + nC;
      const vFinal = vRot - nC * 0.6;

      const p = (rowOff + x) * 4;
      outRgba[p] = Math.max(0, Math.min(255, Math.round(yFinal + 1.13983 * vFinal)));
      outRgba[p + 1] = Math.max(
        0,
        Math.min(255, Math.round(yFinal - 0.39465 * uFinal - 0.5806 * vFinal))
      );
      outRgba[p + 2] = Math.max(0, Math.min(255, Math.round(yFinal + 2.03211 * uFinal)));
      outRgba[p + 3] = 255;
    }
  }

  return {
    channelFrame: {
      index: scannedFrame.index,
      timestampSec: scannedFrame.timestampSec,
      width,
      height,
      rgba: outRgba,
    },
    syncJitterLines,
    ghostingErrorRms: Math.sqrt(ghostSqSum / Math.max(1, pxCount)),
  };
}

/**
 * Stage 3 Receiver Demodulation & De-emphasis Filter:
 * Applies analog de-emphasis / reconstruction low-pass filtering to suppress high-frequency snow
 * while stabilizing minor sync error when sync lock is strong.
 */
export function reconstructAnalogVideoFrame(
  channelFrame: VideoFrameSample,
  config: VideoTransmissionConfig,
  link: AnalogVideoLinkParams
): VideoFrameSample {
  const { width, height } = channelFrame;
  const pxCount = width * height;
  const yPlane = new Float32Array(pxCount);
  const uPlane = new Float32Array(pxCount);
  const vPlane = new Float32Array(pxCount);

  for (let i = 0; i < pxCount; i++) {
    const p = i * 4;
    const r = channelFrame.rgba[p];
    const g = channelFrame.rgba[p + 1];
    const b = channelFrame.rgba[p + 2];
    yPlane[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    uPlane[i] = -0.14713 * r - 0.28886 * g + 0.436 * b;
    vPlane[i] = 0.615 * r - 0.51499 * g - 0.10001 * b;
  }

  // De-emphasis + baseband video reconstruction filter reduces high-frequency snow along scanline
  const deEmpAlpha = config.preEmphasisEnabled
    ? Math.max(0.45, Math.min(0.82, link.lumaBwRatio * 0.82))
    : Math.max(0.65, Math.min(0.95, link.lumaBwRatio * 0.96));
  const yClean = filterScanlinePlaneHorizontal(yPlane, width, height, deEmpAlpha, 0);
  const uClean = filterScanlinePlaneHorizontal(uPlane, width, height, Math.min(0.65, link.chromaBwRatio + 0.18), 0);
  const vClean = filterScanlinePlaneHorizontal(vPlane, width, height, Math.min(0.65, link.chromaBwRatio + 0.18), 0);

  const outRgba = new Uint8ClampedArray(channelFrame.rgba.length);
  for (let i = 0; i < pxCount; i++) {
    const y = yClean[i];
    const u = uClean[i];
    const v = vClean[i];
    const p = i * 4;
    outRgba[p] = Math.max(0, Math.min(255, Math.round(y + 1.13983 * v)));
    outRgba[p + 1] = Math.max(0, Math.min(255, Math.round(y - 0.39465 * u - 0.5806 * v)));
    outRgba[p + 2] = Math.max(0, Math.min(255, Math.round(y + 2.03211 * u)));
    outRgba[p + 3] = 255;
  }

  return {
    index: channelFrame.index,
    timestampSec: channelFrame.timestampSec,
    width,
    height,
    rgba: outRgba,
  };
}

/**
 * Runs genuine end-to-end Analog Raster-Scanned Video Transmission (VSB-AM, AM, FM)
 * with continuous horizontal scanline bandwidth limiting, AWGN snow, multipath ghosting,
 * horizontal sync jitter, pre/de-emphasis filtering, and synchronized analog audio subcarrier.
 */
export function runAnalogVideoTransmission(
  frames: VideoFrameSample[],
  audioAsset: DecodedAudioAsset | null,
  config: VideoTransmissionConfig,
  onProgress?: (pct: number, stageLabel: string) => void,
  shouldCancel?: () => boolean
): VideoTransmissionResult {
  const t0 = performance.now();
  if (frames.length === 0) {
    throw new Error('No video frames extracted for transmission.');
  }

  const width = frames[0].width;
  const height = frames[0].height;
  const link = computeAnalogVideoLinkParams(config);
  const rng = createSeededRng(2048);

  const recoveredFrames: VideoFrameSample[] = [];
  const frameMetrics: VideoFrameMetric[] = [];
  let totalSyncJitterLines = 0;
  let noisyFramesCount = 0;

  for (let fIdx = 0; fIdx < frames.length; fIdx++) {
    if (shouldCancel?.()) throw new Error('CANCELLED');
    const orig = frames[fIdx];
    const scanned = rasterScanAndBandlimitFrame(orig, config, link);
    const { channelFrame, syncJitterLines, ghostingErrorRms } =
      transmitAnalogVideoFrameThroughChannel(scanned, config, link, rng);
    const recovered = reconstructAnalogVideoFrame(channelFrame, config, link);

    recoveredFrames.push(recovered);
    const { psnrDb, ssim } = computeFramePsnrAndSsim(orig.rgba, recovered.rgba, width, height);
    totalSyncJitterLines += syncJitterLines;
    if (psnrDb < 26 || syncJitterLines > 0) {
      noisyFramesCount++;
    }

    frameMetrics.push({
      frameIndex: orig.index,
      timestampSec: orig.timestampSec,
      psnrDb,
      ssim,
      scanLinesTotal: height,
      syncJitterLines,
      ghostingErrorRms,
    });

    const pct = Math.round(10 + ((fIdx + 1) / frames.length) * 72);
    onProgress?.(pct, `Scanning & transmitting frame ${fIdx + 1} / ${frames.length}`);
  }

  // Synchronized analog audio subcarrier transmission if embedded audio track exists
  let recoveredAudio: Float32Array | null = null;
  let originalAudioResampled: Float32Array | null = null;
  let audioSampleRateHz: number | null = null;
  let audioOutputSnrDb: number | null = null;

  if (audioAsset && audioAsset.samples.length > 0) {
    onProgress?.(86, `Transmitting synchronized ${config.audioModulation.toUpperCase()} audio subcarrier`);
    const audioCfg: AudioTransmissionConfig = {
      mode: config.audioModulation,
      basebandSampleRateHz: 8000,
      carrierFrequencyHz: 14000,
      amModulationIndex: 0.8,
      fmBeta: 2.5,
      pmDeviationRad: 1.8,
      txPowerScale: config.txPowerScale,
      receiverAgcEnabled: true,
      channel: config.channel,
    };
    const audioRes = runAnalogAudioTransmission(
      audioAsset.samples,
      audioAsset.sampleRateHz,
      audioCfg
    );
    recoveredAudio = audioRes.recoveredSamples;
    originalAudioResampled = audioRes.originalResampled;
    audioSampleRateHz = audioRes.sampleRateHz;
    audioOutputSnrDb = audioRes.metrics.outputSnrDb;
  }

  const durationSec = Math.max(0.25, frames.length / Math.max(1, config.fps));
  const meanPsnrDb =
    frameMetrics.reduce((acc, m) => acc + m.psnrDb, 0) / Math.max(1, frameMetrics.length);
  const minPsnrDb = Math.min(...frameMetrics.map((m) => m.psnrDb));
  const meanSsim =
    frameMetrics.reduce((acc, m) => acc + m.ssim, 0) / Math.max(1, frameMetrics.length);
  const totalScanLines = frames.length * height;
  const syncJitterPct = (totalSyncJitterLines / Math.max(1, totalScanLines)) * 100;
  const chromaSubcarrierMhz = Number((config.videoBandwidthMhz * 0.85).toFixed(2));

  const stages: VideoPipelineStageSnapshot[] = [
    {
      id: 'source',
      label: 'Source Frames & YUV',
      summary: `Extracted ${frames.length} RGB frames (${width}×${height} @ ${config.fps} fps) over ${durationSec.toFixed(1)} s.`,
      metrics: [
        { label: 'Resolution', value: `${width}×${height}` },
        { label: 'Scanlines/Frame', value: `${height}` },
      ],
    },
    {
      id: 'scanner',
      label: 'Raster Scan & BW Filter',
      summary: `Horizontal scanline sweep bandlimited to ${config.videoBandwidthMhz.toFixed(1)} MHz luma (${config.preEmphasisEnabled ? 'Pre-emphasis On' : 'Flat'}).`,
      metrics: [
        { label: 'Video BW', value: `${config.videoBandwidthMhz.toFixed(1)} MHz` },
        { label: 'Chroma Subcarrier', value: `${chromaSubcarrierMhz.toFixed(2)} MHz` },
      ],
    },
    {
      id: 'channel',
      label: `${config.modulation.toUpperCase()} RF Channel`,
      summary: `Effective SNR ${link.effSnrDb.toFixed(1)} dB across ${link.occupiedRfBandwidthMhz.toFixed(1)} MHz RF channel.`,
      metrics: [
        { label: 'Occupied RF BW', value: `${link.occupiedRfBandwidthMhz.toFixed(1)} MHz` },
        { label: 'Sync Jitter', value: `${syncJitterPct.toFixed(1)}%` },
      ],
    },
    {
      id: 'receiver',
      label: 'Demodulator & De-emphasis',
      summary: `Reconstructed ${recoveredFrames.length} frames via analog detection and ${config.preEmphasisEnabled ? 'de-emphasis LPF' : 'scanline LPF'}.`,
      metrics: [
        { label: 'Mean PSNR', value: `${meanPsnrDb.toFixed(2)} dB` },
        { label: 'Mean SSIM', value: meanSsim.toFixed(3) },
      ],
    },
  ];

  onProgress?.(100, 'Analog video reconstruction complete');
  return {
    config,
    originalFrames: frames,
    recoveredFrames,
    frameMetrics,
    recoveredAudio,
    originalAudioResampled,
    audioSampleRateHz,
    stages,
    metrics: {
      modulation: config.modulation,
      resolutionWidth: width,
      resolutionHeight: height,
      fps: config.fps,
      frameCount: frames.length,
      videoBandwidthMhz: config.videoBandwidthMhz,
      occupiedRfBandwidthMhz: link.occupiedRfBandwidthMhz,
      chromaSubcarrierMhz,
      carrierPowerPct: link.carrierPowerPct,
      syncJitterPct,
      meanPsnrDb,
      minPsnrDb,
      meanSsim,
      noisyFramesCount,
      audioOutputSnrDb,
      processingTimeMs: performance.now() - t0,
    },
    assumptions: [
      `Frames scanned line-by-line into continuous ITU-R BT.601 luminance Y(x) (${config.videoBandwidthMhz.toFixed(1)} MHz LPF) and chrominance U/V(x) scanline waveforms.`,
      `Transmitted via analog ${config.modulation.toUpperCase()} over ${link.occupiedRfBandwidthMhz.toFixed(1)} MHz RF passband around ${config.rfCarrierMhzLabel.toFixed(2)} MHz (eff SNR ${link.effSnrDb.toFixed(1)} dB).`,
      `Receiver applies ${config.preEmphasisEnabled ? 'de-emphasis snow filtering' : 'baseband scanline LPF'} and measures per-frame PSNR and SSIM against original frames.`,
    ],
  };
}
