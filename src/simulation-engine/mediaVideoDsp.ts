import type {
  AudioTransmissionConfig,
  DecodedAudioAsset,
  VideoDigitalModulation,
  VideoFrameMetric,
  VideoFrameSample,
  VideoPipelineStageSnapshot,
  VideoTransmissionConfig,
  VideoTransmissionResult,
} from '../types/mediaLab';
import { createDefaultMediaChannelConfig, runDigitalAudioTransmission } from './mediaAudioDsp';
import { createSeededRng } from './signals';

export function createDefaultVideoTransmissionConfig(): VideoTransmissionConfig {
  return {
    modulation: 'qpsk',
    fps: 4,
    resolutionTier: 'standard',
    qualityFactor: 65,
    txPowerScale: 1.0,
    digitalCarrierGHzLabel: 2.4,
    audioBitsPerSample: 8,
    channel: {
      ...createDefaultMediaChannelConfig(),
      snrDb: 12,
      bandwidthHz: 1_500_000,
      packetLossPct: 1,
    },
  };
}

export function getTargetDimensionsForTier(
  tier: VideoTransmissionConfig['resolutionTier'],
  aspectRatio: number
): { width: number; height: number } {
  const safeRatio = Number.isFinite(aspectRatio) && aspectRatio > 0.2 && aspectRatio < 5 ? aspectRatio : 16 / 9;
  const baseW = tier === 'compact' ? 128 : tier === 'standard' ? 192 : 256;
  const rawH = Math.round(baseW / safeRatio);
  const height = Math.max(64, Math.min(256, Math.round(rawH / 8) * 8));
  return { width: baseW, height };
}

// Precompute 8x8 orthonormal Type-II DCT basis matrix
const DCT_COS = (() => {
  const m = new Float64Array(64);
  for (let u = 0; u < 8; u++) {
    const alpha = u === 0 ? Math.sqrt(1 / 8) : Math.sqrt(2 / 8);
    for (let x = 0; x < 8; x++) {
      m[u * 8 + x] = alpha * Math.cos(((2 * x + 1) * u * Math.PI) / 16);
    }
  }
  return m;
})();

// Standard ITU/JPEG luminance quantization matrix (8x8)
const BASE_Q_MATRIX = [
  16, 11, 10, 16, 24, 40, 51, 61,
  12, 12, 14, 19, 26, 58, 60, 55,
  14, 13, 16, 24, 40, 57, 69, 56,
  14, 17, 22, 29, 51, 87, 80, 62,
  18, 22, 37, 56, 68, 109, 103, 77,
  24, 35, 55, 64, 81, 104, 113, 92,
  49, 64, 78, 87, 103, 121, 120, 101,
  72, 92, 95, 98, 112, 100, 103, 99,
];

export const ZIGZAG_ORDER = [
  0, 1, 8, 16, 9, 2, 3, 10,
  17, 24, 32, 25, 18, 11, 4, 5,
  12, 19, 26, 33, 40, 48, 41, 34,
  27, 20, 13, 6, 7, 14, 21, 28,
  35, 42, 49, 56, 57, 50, 43, 36,
  29, 22, 15, 23, 30, 37, 44, 51,
  58, 59, 52, 45, 38, 31, 39, 46,
  53, 60, 61, 54, 47, 55, 62, 63,
];

export function buildScaledQMatrix(qualityFactor: number): Float64Array {
  const q = Math.max(10, Math.min(98, qualityFactor));
  const scale = q < 50 ? 5000 / q : 200 - 2 * q;
  const out = new Float64Array(64);
  for (let i = 0; i < 64; i++) {
    out[i] = Math.max(1, Math.min(255, Math.floor((BASE_Q_MATRIX[i] * scale + 50) / 100)));
  }
  return out;
}

export function dct8x8(block: Float64Array, out: Float64Array): void {
  const temp = new Float64Array(64);
  for (let r = 0; r < 8; r++) {
    for (let u = 0; u < 8; u++) {
      let sum = 0;
      for (let x = 0; x < 8; x++) {
        sum += block[r * 8 + x] * DCT_COS[u * 8 + x];
      }
      temp[r * 8 + u] = sum;
    }
  }
  for (let c = 0; c < 8; c++) {
    for (let v = 0; v < 8; v++) {
      let sum = 0;
      for (let y = 0; y < 8; y++) {
        sum += temp[y * 8 + c] * DCT_COS[v * 8 + y];
      }
      out[v * 8 + c] = sum;
    }
  }
}

export function idct8x8(coeffs: Float64Array, out: Float64Array): void {
  const temp = new Float64Array(64);
  for (let r = 0; r < 8; r++) {
    for (let x = 0; x < 8; x++) {
      let sum = 0;
      for (let u = 0; u < 8; u++) {
        sum += coeffs[r * 8 + u] * DCT_COS[u * 8 + x];
      }
      temp[r * 8 + x] = sum;
    }
  }
  for (let c = 0; c < 8; c++) {
    for (let y = 0; y < 8; y++) {
      let sum = 0;
      for (let v = 0; v < 8; v++) {
        sum += temp[v * 8 + c] * DCT_COS[v * 8 + y];
      }
      out[y * 8 + c] = sum;
    }
  }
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

export function modulateAndDemodulatePacketBytes(
  txBytes: Uint8Array,
  modulation: VideoDigitalModulation,
  effSnrDb: number,
  phaseOffsetDeg: number,
  awgnEnabled: boolean,
  rng: () => number
): { rxBytes: Uint8Array; bitErrors: number; totalBits: number } {
  const totalBits = txBytes.length * 8;
  const rxBytes = new Uint8Array(txBytes.length);
  const bitsPerSym = modulation === 'bpsk' ? 1 : modulation === 'qpsk' ? 2 : 4;

  const snrLin = Math.pow(10, effSnrDb / 10);
  const noiseStd = awgnEnabled ? Math.sqrt(1 / (2 * Math.max(1e-4, snrLin))) : 0;
  const phaseRad = (phaseOffsetDeg * Math.PI) / 180;
  const cosP = Math.cos(phaseRad);
  const sinP = Math.sin(phaseRad);

  let bitErrors = 0;
  let bitIdx = 0;

  const getBit = (idx: number): number => {
    if (idx >= totalBits) return 0;
    return (txBytes[idx >> 3] >> (7 - (idx & 7))) & 1;
  };
  const setBit = (idx: number, val: number) => {
    if (idx >= totalBits) return;
    if (val) rxBytes[idx >> 3] |= 1 << (7 - (idx & 7));
  };

  while (bitIdx < totalBits) {
    let sI = 0;
    let sQ = 0;
    const b0 = getBit(bitIdx);
    const b1 = getBit(bitIdx + 1);
    const b2 = getBit(bitIdx + 2);
    const b3 = getBit(bitIdx + 3);

    if (bitsPerSym === 1) {
      sI = b0 ? 1 : -1;
    } else if (bitsPerSym === 2) {
      sI = b0 ? 1 / Math.SQRT2 : -1 / Math.SQRT2;
      sQ = b1 ? 1 / Math.SQRT2 : -1 / Math.SQRT2;
    } else {
      const lI = (b0 ? 1 : -1) * (b1 ? 3 : 1);
      const lQ = (b2 ? 1 : -1) * (b3 ? 3 : 1);
      sI = lI / Math.sqrt(10);
      sQ = lQ / Math.sqrt(10);
    }

    const u1 = Math.max(1e-12, rng());
    const u2 = rng();
    const mag = noiseStd * Math.sqrt(-2 * Math.log(u1));
    const nI = mag * Math.cos(2 * Math.PI * u2);
    const nQ = mag * Math.sin(2 * Math.PI * u2);

    const rI = sI * cosP - sQ * sinP + nI;
    const rQ = sI * sinP + sQ * cosP + nQ;

    const dec = [0, 0, 0, 0];
    if (bitsPerSym === 1) {
      dec[0] = rI >= 0 ? 1 : 0;
    } else if (bitsPerSym === 2) {
      dec[0] = rI >= 0 ? 1 : 0;
      dec[1] = rQ >= 0 ? 1 : 0;
    } else {
      const th = 2 / Math.sqrt(10);
      dec[0] = rI >= 0 ? 1 : 0;
      dec[1] = Math.abs(rI) >= th ? 1 : 0;
      dec[2] = rQ >= 0 ? 1 : 0;
      dec[3] = Math.abs(rQ) >= th ? 1 : 0;
    }

    const expected = [b0, b1, b2, b3];
    for (let k = 0; k < bitsPerSym && bitIdx + k < totalBits; k++) {
      setBit(bitIdx + k, dec[k]);
      if (dec[k] !== expected[k]) bitErrors++;
    }
    bitIdx += bitsPerSym;
  }

  return { rxBytes, bitErrors, totalBits };
}

/**
 * Runs genuine packetized 2D-DCT YCbCr digital video transmission + optional synchronized digital audio transmission.
 */
export function runDigitalVideoTransmission(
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
  const blocksX = Math.floor(width / 8);
  const blocksY = Math.floor(height / 8);
  const qMatrix = buildScaledQMatrix(config.qualityFactor);

  // Number of ZigZag DCT coefficients retained scales cleanly with Quality Factor (8..28 coeffs/block)
  const yCoeffsKeep = Math.max(6, Math.min(32, Math.round((config.qualityFactor / 100) * 30)));
  const cCoeffsKeep = Math.max(3, Math.min(12, Math.round((config.qualityFactor / 100) * 10)));

  const rng = createSeededRng(2048);
  const attenPenaltyDb = Math.max(0, config.channel.attenuationDb * 0.35);
  const multipathPenaltyDb =
    config.channel.multipathEnabled || config.channel.channelType === 'multipath-fading'
      ? config.channel.multipathGain * 6.0
      : 0;
  const effSnrDb = config.channel.snrDb - attenPenaltyDb - multipathPenaltyDb;

  const yBlock = new Float64Array(64);
  const cbBlock = new Float64Array(64);
  const crBlock = new Float64Array(64);
  const yDct = new Float64Array(64);
  const cbDct = new Float64Array(64);
  const crDct = new Float64Array(64);
  const yIdct = new Float64Array(64);
  const cbIdct = new Float64Array(64);
  const crIdct = new Float64Array(64);

  const recoveredFrames: VideoFrameSample[] = [];
  const frameMetrics: VideoFrameMetric[] = [];

  let totalPackets = 0;
  let lostPackets = 0;
  let totalBits = 0;
  let totalBitErrors = 0;
  let corruptedFramesCount = 0;

  // Each block serializes: yCoeffsKeep bytes + 2 * cCoeffsKeep bytes (int8 quantized DCT)
  const bytesPerBlock = yCoeffsKeep + 2 * cCoeffsKeep;

  for (let fIdx = 0; fIdx < frames.length; fIdx++) {
    if (shouldCancel?.()) throw new Error('CANCELLED');
    const orig = frames[fIdx];
    const recRgba = new Uint8ClampedArray(orig.rgba.length);
    const prevRgba = fIdx > 0 ? recoveredFrames[fIdx - 1].rgba : null;

    let framePacketsLost = 0;
    let frameBitErrors = 0;

    // Packetize 1 macroblock row (blocksX blocks) per network/transport packet
    for (let by = 0; by < blocksY; by++) {
      const rowBytes = new Uint8Array(blocksX * bytesPerBlock);
      let cursor = 0;

      for (let bx = 0; bx < blocksX; bx++) {
        // RGB -> centered YCbCr [-128..127]
        for (let y = 0; y < 8; y++) {
          for (let x = 0; x < 8; x++) {
            const pIdx = ((by * 8 + y) * width + (bx * 8 + x)) * 4;
            const r = orig.rgba[pIdx];
            const g = orig.rgba[pIdx + 1];
            const b = orig.rgba[pIdx + 2];
            const lum = 0.299 * r + 0.587 * g + 0.114 * b;
            const cb = -0.168736 * r - 0.331264 * g + 0.5 * b;
            const cr = 0.5 * r - 0.418688 * g - 0.081312 * b;
            yBlock[y * 8 + x] = lum - 128;
            cbBlock[y * 8 + x] = cb;
            crBlock[y * 8 + x] = cr;
          }
        }

        dct8x8(yBlock, yDct);
        dct8x8(cbBlock, cbDct);
        dct8x8(crBlock, crDct);

        for (let k = 0; k < yCoeffsKeep; k++) {
          const z = ZIGZAG_ORDER[k];
          const qVal = Math.max(-127, Math.min(127, Math.round(yDct[z] / qMatrix[z])));
          rowBytes[cursor++] = qVal & 0xff;
        }
        for (let k = 0; k < cCoeffsKeep; k++) {
          const z = ZIGZAG_ORDER[k];
          const qVal = Math.max(-127, Math.min(127, Math.round(cbDct[z] / (qMatrix[z] * 1.4))));
          rowBytes[cursor++] = qVal & 0xff;
        }
        for (let k = 0; k < cCoeffsKeep; k++) {
          const z = ZIGZAG_ORDER[k];
          const qVal = Math.max(-127, Math.min(127, Math.round(crDct[z] / (qMatrix[z] * 1.4))));
          rowBytes[cursor++] = qVal & 0xff;
        }
      }

      totalPackets++;
      totalBits += rowBytes.length * 8;

      const pktDropped =
        config.channel.packetLossPct > 0 && rng() * 100 < config.channel.packetLossPct;

      if (pktDropped) {
        lostPackets++;
        framePacketsLost++;
        // Temporal concealment: copy block row from previous decoded frame or mid-gray
        for (let y = 0; y < 8; y++) {
          const rowStart = (by * 8 + y) * width * 4;
          const rowEnd = rowStart + width * 4;
          if (prevRgba) {
            recRgba.set(prevRgba.subarray(rowStart, rowEnd), rowStart);
          } else {
            for (let p = rowStart; p < rowEnd; p += 4) {
              recRgba[p] = 88;
              recRgba[p + 1] = 96;
              recRgba[p + 2] = 112;
              recRgba[p + 3] = 255;
            }
          }
        }
        continue;
      }

      const txResult = modulateAndDemodulatePacketBytes(
        rowBytes,
        config.modulation,
        effSnrDb,
        config.channel.phaseOffsetDeg,
        config.channel.awgnEnabled,
        rng
      );
      totalBitErrors += txResult.bitErrors;
      frameBitErrors += txResult.bitErrors;

      // Reconstruct row blocks from received packet bytes
      let rxCursor = 0;
      for (let bx = 0; bx < blocksX; bx++) {
        yDct.fill(0);
        cbDct.fill(0);
        crDct.fill(0);

        for (let k = 0; k < yCoeffsKeep; k++) {
          const z = ZIGZAG_ORDER[k];
          const raw = txResult.rxBytes[rxCursor++];
          const signed = raw > 127 ? raw - 256 : raw;
          yDct[z] = signed * qMatrix[z];
        }
        for (let k = 0; k < cCoeffsKeep; k++) {
          const z = ZIGZAG_ORDER[k];
          const raw = txResult.rxBytes[rxCursor++];
          const signed = raw > 127 ? raw - 256 : raw;
          cbDct[z] = signed * qMatrix[z] * 1.4;
        }
        for (let k = 0; k < cCoeffsKeep; k++) {
          const z = ZIGZAG_ORDER[k];
          const raw = txResult.rxBytes[rxCursor++];
          const signed = raw > 127 ? raw - 256 : raw;
          crDct[z] = signed * qMatrix[z] * 1.4;
        }

        idct8x8(yDct, yIdct);
        idct8x8(cbDct, cbIdct);
        idct8x8(crDct, crIdct);

        for (let y = 0; y < 8; y++) {
          for (let x = 0; x < 8; x++) {
            const pIdx = ((by * 8 + y) * width + (bx * 8 + x)) * 4;
            const lum = yIdct[y * 8 + x] + 128;
            const cb = cbIdct[y * 8 + x];
            const cr = crIdct[y * 8 + x];
            recRgba[pIdx] = Math.max(0, Math.min(255, Math.round(lum + 1.402 * cr)));
            recRgba[pIdx + 1] = Math.max(
              0,
              Math.min(255, Math.round(lum - 0.344136 * cb - 0.714136 * cr))
            );
            recRgba[pIdx + 2] = Math.max(0, Math.min(255, Math.round(lum + 1.772 * cb)));
            recRgba[pIdx + 3] = 255;
          }
        }
      }
    }

    recoveredFrames.push({
      index: orig.index,
      timestampSec: orig.timestampSec,
      width,
      height,
      rgba: recRgba,
    });

    const { psnrDb, ssim } = computeFramePsnrAndSsim(orig.rgba, recRgba, width, height);
    if (framePacketsLost > 0 || frameBitErrors > 0) {
      corruptedFramesCount++;
    }
    frameMetrics.push({
      frameIndex: orig.index,
      timestampSec: orig.timestampSec,
      psnrDb,
      ssim,
      packetsTotal: blocksY,
      packetsLost: framePacketsLost,
      bitErrors: frameBitErrors,
    });

    const pct = Math.round(10 + ((fIdx + 1) / frames.length) * 72);
    onProgress?.(pct, `Transmitting video frame ${fIdx + 1} / ${frames.length}`);
  }

  // Synchronized audio stream digital transmission if audio track exists
  let recoveredAudio: Float32Array | null = null;
  let originalAudioResampled: Float32Array | null = null;
  let audioSampleRateHz: number | null = null;
  let audioOutputSnrDb: number | null = null;
  let audioBitRateKbps = 0;

  if (audioAsset && audioAsset.samples.length > 0) {
    onProgress?.(86, 'Transmitting synchronized digital audio track');
    const audioMod: AudioTransmissionConfig['mode'] =
      config.modulation === 'bpsk'
        ? 'digital-bpsk'
        : config.modulation === 'qpsk'
        ? 'digital-qpsk'
        : 'digital-16qam';
    const audioCfg: AudioTransmissionConfig = {
      mode: audioMod,
      basebandSampleRateHz: 8000,
      carrierFrequencyHz: 14000,
      amModulationIndex: 0.8,
      fmBeta: 2.5,
      pmDeviationRad: 1.8,
      txPowerScale: config.txPowerScale,
      receiverAgcEnabled: true,
      bitsPerSample: config.audioBitsPerSample,
      channel: config.channel,
    };
    const audioRes = runDigitalAudioTransmission(audioAsset.samples, audioAsset.sampleRateHz, audioCfg);
    recoveredAudio = audioRes.recoveredSamples;
    originalAudioResampled = audioRes.originalResampled;
    audioSampleRateHz = audioRes.sampleRateHz;
    audioOutputSnrDb = audioRes.metrics.outputSnrDb;
    audioBitRateKbps = (audioRes.metrics.bitRateBps ?? 0) / 1000;
    totalBits += audioRes.metrics.totalBits ?? 0;
    totalBitErrors += audioRes.metrics.bitErrors ?? 0;
  }

  const durationSec = Math.max(0.25, frames.length / Math.max(1, config.fps));
  const videoBitRateKbps = (blocksX * blocksY * bytesPerBlock * 8 * config.fps) / 1000;
  const totalBitRateKbps = videoBitRateKbps + audioBitRateKbps;
  const bitsPerSym = config.modulation === 'bpsk' ? 1 : config.modulation === 'qpsk' ? 2 : 4;
  const channelBandwidthHz = ((totalBitRateKbps * 1000) / bitsPerSym) * 1.25;

  const meanPsnrDb =
    frameMetrics.reduce((acc, m) => acc + m.psnrDb, 0) / Math.max(1, frameMetrics.length);
  const minPsnrDb = Math.min(...frameMetrics.map((m) => m.psnrDb));
  const meanSsim =
    frameMetrics.reduce((acc, m) => acc + m.ssim, 0) / Math.max(1, frameMetrics.length);
  const measuredBer = totalBitErrors / Math.max(1, totalBits);
  const packetLossPct = (lostPackets / Math.max(1, totalPackets)) * 100;

  const stages: VideoPipelineStageSnapshot[] = [
    {
      id: 'source',
      label: 'Original Video Frames + Audio',
      summary: `Extracted ${frames.length} RGB frames (${width}×${height} @ ${config.fps} fps) over ${durationSec.toFixed(1)} s.`,
      metrics: [
        { label: 'Resolution', value: `${width}×${height}` },
        { label: 'Frame Rate', value: `${config.fps} fps` },
      ],
    },
    {
      id: 'encoder',
      label: '8×8 2D-DCT & Packetizer',
      summary: `YCbCr 8×8 DCT quantized at Q=${config.qualityFactor} into ${totalPackets} slice packets.`,
      metrics: [
        { label: 'Total Bitrate', value: `${totalBitRateKbps.toFixed(1)} kbps` },
        { label: 'Packets', value: totalPackets.toLocaleString() },
      ],
    },
    {
      id: 'channel',
      label: `${config.modulation.toUpperCase()} Digital Channel`,
      summary: `Effective SNR ${effSnrDb.toFixed(1)} dB with ${config.channel.packetLossPct.toFixed(1)}% packet erasure setting.`,
      metrics: [
        { label: 'Measured BER', value: measuredBer.toExponential(2) },
        { label: 'Packet Loss', value: `${packetLossPct.toFixed(1)}%` },
      ],
    },
    {
      id: 'decoder',
      label: 'IDCT Decoder & Concealment',
      summary: `Reconstructed ${recoveredFrames.length} frames with temporal row concealment on dropped packets.`,
      metrics: [
        { label: 'Mean PSNR', value: `${meanPsnrDb.toFixed(2)} dB` },
        { label: 'Mean SSIM', value: meanSsim.toFixed(3) },
      ],
    },
  ];

  onProgress?.(100, 'Video reconstruction complete');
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
      videoBitRateKbps,
      audioBitRateKbps,
      totalBitRateKbps,
      channelBandwidthHz,
      totalPackets,
      lostPackets,
      packetLossPct,
      totalBits,
      bitErrors: totalBitErrors,
      measuredBer,
      meanPsnrDb,
      minPsnrDb,
      meanSsim,
      corruptedFramesCount,
      audioOutputSnrDb,
      processingTimeMs: performance.now() - t0,
    },
    assumptions: [
      `Frames quantized via real 8×8 YCbCr 2D-DCT keeping ${yCoeffsKeep} luminance & ${cCoeffsKeep}×2 chroma ZigZag coefficients per block (Q = ${config.qualityFactor}).`,
      `Each macroblock row forms 1 packet serialized to bits and transmitted via ${config.modulation.toUpperCase()} over AWGN (eff SNR ${effSnrDb.toFixed(1)} dB).`,
      `Dropped packets trigger temporal error concealment from the previous decoded frame; PSNR and SSIM are measured pixel-by-pixel against extracted source frames.`,
    ],
  };
}
