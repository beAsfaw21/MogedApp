import type {
  AudioStageArtifact,
  AudioStageExecutionContext,
  AudioStageExecutionOutput,
  AudioTransmissionConfig,
  AudioTransmissionResult,
  DecodedAudioAsset,
  MediaStageIndex,
  VideoFrameMetric,
  VideoFrameSample,
  VideoStageArtifact,
  VideoStageExecutionContext,
  VideoStageExecutionOutput,
  VideoTransmissionConfig,
  VideoTransmissionResult,
} from '../types/mediaLab';
import {
  applyBlockBandFilter,
  computeAudioSpectrum,
  computeBlockHilbert,
  computeMeanSquare,
  computeOutputSnrDb,
  computeSpectrumCorrelation,
  computeWaveformEnvelope,
  generateGaussianNoise,
  isDigitalAudioMode,
  normalizeAudioPeak,
  resampleLinear,
} from './mediaAudioDsp';
import {
  buildScaledQMatrix,
  computeFramePsnrAndSsim,
  dct8x8,
  idct8x8,
  modulateAndDemodulatePacketBytes,
  ZIGZAG_ORDER,
} from './mediaVideoDsp';
import { createSeededRng } from './signals';

function getAudioBitDepthInfo(mode: AudioTransmissionConfig['mode']): number {
  return mode === 'digital-bpsk' ? 1 : mode === 'digital-qpsk' ? 2 : 4;
}

function channelConfigEqual(
  a: AudioTransmissionConfig['channel'],
  b: AudioTransmissionConfig['channel']
): boolean {
  return (
    a.channelType === b.channelType &&
    a.awgnEnabled === b.awgnEnabled &&
    a.snrDb === b.snrDb &&
    a.attenuationDb === b.attenuationDb &&
    a.bandwidthHz === b.bandwidthHz &&
    a.bandwidthLimitEnabled === b.bandwidthLimitEnabled &&
    a.carrierFreqOffsetHz === b.carrierFreqOffsetHz &&
    a.phaseOffsetDeg === b.phaseOffsetDeg &&
    a.interferenceEnabled === b.interferenceEnabled &&
    a.interferenceLevelDb === b.interferenceLevelDb &&
    a.multipathEnabled === b.multipathEnabled &&
    a.multipathDelayMs === b.multipathDelayMs &&
    a.multipathGain === b.multipathGain &&
    a.packetLossPct === b.packetLossPct
  );
}

/**
 * Determines the earliest audio pipeline stage (0..3) invalidated by a parameter edit,
 * or null if completed stage outputs remain valid.
 */
export function getEarliestInvalidatedAudioStage(
  prev: AudioTransmissionConfig,
  next: AudioTransmissionConfig
): MediaStageIndex | null {
  if (
    prev.mode !== next.mode ||
    prev.basebandSampleRateHz !== next.basebandSampleRateHz ||
    prev.channel.bandwidthLimitEnabled !== next.channel.bandwidthLimitEnabled ||
    prev.channel.bandwidthHz !== next.channel.bandwidthHz
  ) {
    return 0;
  }

  const nextDigital = isDigitalAudioMode(next.mode);
  if (nextDigital) {
    if (prev.bitsPerSample !== next.bitsPerSample) {
      return 1;
    }
  } else {
    if (
      prev.carrierFrequencyHz !== next.carrierFrequencyHz ||
      prev.amModulationIndex !== next.amModulationIndex ||
      prev.fmBeta !== next.fmBeta ||
      prev.pmDeviationRad !== next.pmDeviationRad ||
      prev.txPowerScale !== next.txPowerScale
    ) {
      return 1;
    }
  }

  if (!channelConfigEqual(prev.channel, next.channel)) {
    return 2;
  }

  if (!nextDigital && prev.receiverAgcEnabled !== next.receiverAgcEnabled) {
    return 3;
  }

  return null;
}

/**
 * Determines the earliest video pipeline stage (0..3) invalidated by a parameter edit.
 */
export function getEarliestInvalidatedVideoStage(
  prev: VideoTransmissionConfig,
  next: VideoTransmissionConfig
): MediaStageIndex | null {
  if (prev.fps !== next.fps || prev.resolutionTier !== next.resolutionTier) {
    return 0;
  }

  if (
    prev.qualityFactor !== next.qualityFactor ||
    prev.audioBitsPerSample !== next.audioBitsPerSample ||
    prev.txPowerScale !== next.txPowerScale ||
    prev.channel.bandwidthLimitEnabled !== next.channel.bandwidthLimitEnabled ||
    prev.channel.bandwidthHz !== next.channel.bandwidthHz
  ) {
    return 1;
  }

  if (
    prev.modulation !== next.modulation ||
    prev.digitalCarrierGHzLabel !== next.digitalCarrierGHzLabel ||
    !channelConfigEqual(prev.channel, next.channel)
  ) {
    return 2;
  }

  return null;
}

/**
 * Executes a single sequential stage (0..3) of the Analog OR Digital Audio pipeline,
 * explicitly consuming the intermediate buffer/bits from the preceding stage.
 */
export function runAudioPipelineStage(
  stageIndex: MediaStageIndex,
  prevContext: AudioStageExecutionContext | null,
  rawSamples: Float32Array,
  inputRateHz: number,
  config: AudioTransmissionConfig,
  onProgress?: (pct: number, label: string) => void,
  shouldCancel?: () => boolean
): AudioStageExecutionOutput {
  const t0 = performance.now();
  const isDigital = isDigitalAudioMode(config.mode);

  if (shouldCancel?.()) throw new Error('CANCELLED');

  if (stageIndex === 0) {
    onProgress?.(20, 'Stage 1/4: Conditioning baseband PCM audio');
    const maxAudioSec = 30;
    const clippedInput = rawSamples.subarray(
      0,
      Math.min(rawSamples.length, Math.floor(maxAudioSec * inputRateHz))
    );
    const fsBase = config.basebandSampleRateHz;
    const targetPeak = isDigital ? 0.92 : 0.9;
    const resampled = normalizeAudioPeak(
      resampleLinear(clippedInput, inputRateHz, fsBase),
      targetPeak
    );
    const cutoffFrac = isDigital ? 0.45 : 0.44;
    const baseCutoff = Math.min(
      fsBase * cutoffFrac,
      config.channel.bandwidthLimitEnabled ? config.channel.bandwidthHz : fsBase * cutoffFrac
    );
    const sourceMessage = applyBlockBandFilter(resampled, fsBase, 0, baseCutoff);

    const upsampleFactor = config.mode === 'fm' || config.mode === 'pm' ? 8 : 4;
    const fsRf = isDigital ? fsBase : fsBase * upsampleFactor;
    const safeFc = Math.min(fsRf * 0.28, Math.max(fsBase * 0.9, config.carrierFrequencyHz));
    const ac = Math.max(0.2, config.txPowerScale);
    const fmPeakFreqDevHz = Math.min(safeFc * 0.45, config.fmBeta * Math.min(2000, baseCutoff));

    const ctx: AudioStageExecutionContext = {
      configSnapshot: config,
      isDigital,
      fsBase,
      fsRf,
      safeFc,
      ac,
      baseCutoff,
      fmPeakFreqDevHz,
      originalResampled: resampled,
      sourceMessage,
    };

    const previewSamples = isDigital ? resampled : sourceMessage;
    const spec = computeAudioSpectrum(previewSamples, fsBase, 256).slice(0, 96);
    const durationMs = performance.now() - t0;

    const artifact: AudioStageArtifact = {
      stageIndex: 0,
      id: 'source',
      shortTitle: isDigital ? 'Baseband PCM' : 'Input Message m(t)',
      label: isDigital ? 'Original PCM Source' : 'Original Baseband m(t)',
      summary: isDigital
        ? `Sampled at ${fsBase} Hz and bandlimited to ${Math.round(baseCutoff)} Hz.`
        : `Sampled at ${fsBase} Hz, peak-normalized to 0.90 V, and pre-filtered at ${Math.round(baseCutoff)} Hz.`,
      isPlayableAudio: true,
      audioNote: `Baseband PCM WAV ready at ${fsBase} Hz.`,
      sampleRateHz: fsBase,
      audioSamples: resampled,
      waveformPreview: Array.from(previewSamples.subarray(0, Math.min(180, previewSamples.length))),
      envelope: computeWaveformEnvelope(resampled),
      spectrumDb: spec,
      metrics: [
        { label: 'Sample Rate', value: `${fsBase} Hz` },
        { label: 'Samples', value: resampled.length.toLocaleString() },
        { label: 'LPF Cutoff', value: `${Math.round(baseCutoff)} Hz` },
      ],
      durationMs,
    };

    return { stageIndex: 0, artifact, context: ctx };
  }

  if (!prevContext) {
    throw new Error(`Cannot run audio stage ${stageIndex} before upstream stages complete.`);
  }

  if (stageIndex === 1) {
    if (isDigital) {
      onProgress?.(45, 'Stage 2/4: Uniform PCM quantization & packetization');
      const bandFiltered = prevContext.sourceMessage ?? prevContext.originalResampled;
      const fsBase = prevContext.fsBase;
      const n = bandFiltered.length;
      const bitsPerSample = config.bitsPerSample;
      const levels = 1 << bitsPerSample;
      const maxCode = levels - 1;
      const bitRateBps = fsBase * bitsPerSample;

      const txBits = new Uint8Array(n * bitsPerSample);
      const quantizedClean = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const norm01 = Math.max(0, Math.min(1, (bandFiltered[i] + 1) * 0.5));
        const code = Math.min(maxCode, Math.max(0, Math.round(norm01 * maxCode)));
        quantizedClean[i] = (code / maxCode) * 2 - 1;
        for (let b = 0; b < bitsPerSample; b++) {
          txBits[i * bitsPerSample + (bitsPerSample - 1 - b)] = (code >> b) & 1;
        }
      }
      const quantizationSnrDb = computeOutputSnrDb(prevContext.originalResampled, quantizedClean);
      const packetBits = 512;
      const totalPackets = Math.ceil(txBits.length / packetBits);
      const spec = computeAudioSpectrum(quantizedClean, fsBase, 256).slice(0, 96);
      const durationMs = performance.now() - t0;

      const ctx: AudioStageExecutionContext = {
        ...prevContext,
        configSnapshot: config,
        quantizedClean,
        txBits,
        quantizationSnrDb,
        totalPackets,
        totalBits: txBits.length,
        bitRateBps,
      };

      const artifact: AudioStageArtifact = {
        stageIndex: 1,
        id: 'encoder',
        shortTitle: `${bitsPerSample}-bit PCM`,
        label: `${bitsPerSample}-bit PCM & Packetizer`,
        summary: `${levels} quantization levels producing ${bitRateBps.toLocaleString()} bps in ${totalPackets} packets (before channel noise).`,
        isPlayableAudio: true,
        audioNote: `Playable quantized PCM (${bitsPerSample}-bit, SQNR ${quantizationSnrDb.toFixed(1)} dB) before channel transmission.`,
        sampleRateHz: fsBase,
        audioSamples: quantizedClean,
        waveformPreview: Array.from(quantizedClean.subarray(0, Math.min(180, quantizedClean.length))),
        envelope: computeWaveformEnvelope(quantizedClean),
        spectrumDb: spec,
        metrics: [
          { label: 'Bit Rate', value: `${(bitRateBps / 1000).toFixed(1)} kbps` },
          { label: 'Quant. SNR', value: `${quantizationSnrDb.toFixed(1)} dB` },
          { label: 'Packets', value: totalPackets.toLocaleString() },
        ],
        durationMs,
      };

      return { stageIndex: 1, artifact, context: ctx };
    }

    onProgress?.(45, `Stage 2/4: Modulating onto ${config.mode.toUpperCase()} RF carrier`);
    const { fsBase, fsRf, safeFc, baseCutoff } = prevContext;
    const ac = Math.max(0.2, config.txPowerScale);
    const fmPeakFreqDevHz = Math.min(safeFc * 0.45, config.fmBeta * Math.min(2000, baseCutoff));
    const sourceMessage = prevContext.sourceMessage ?? prevContext.originalResampled;
    const msgRf = resampleLinear(sourceMessage, fsBase, fsRf);
    const nRf = msgRf.length;
    const txRf = new Float32Array(nRf);
    const dt = 1 / fsRf;

    const msgHilbert = config.mode === 'ssb-usb' ? computeBlockHilbert(msgRf) : null;
    let phaseIntegral = 0;

    for (let i = 0; i < nRf; i++) {
      const wcT = 2 * Math.PI * safeFc * (i * dt);
      const m = msgRf[i];

      switch (config.mode) {
        case 'am':
          txRf[i] = ac * (1 + config.amModulationIndex * m) * Math.cos(wcT);
          break;
        case 'dsb-sc':
          txRf[i] = ac * m * Math.cos(wcT);
          break;
        case 'ssb-usb': {
          const mh = msgHilbert?.[i] ?? 0;
          txRf[i] = ac * (m * Math.cos(wcT) - mh * Math.sin(wcT));
          break;
        }
        case 'fm': {
          if (i > 0) phaseIntegral += 0.5 * (m + msgRf[i - 1]) * dt;
          txRf[i] = ac * Math.cos(wcT + 2 * Math.PI * fmPeakFreqDevHz * phaseIntegral);
          break;
        }
        case 'pm':
          txRf[i] = ac * Math.cos(wcT + config.pmDeviationRad * m);
          break;
        default:
          txRf[i] = ac * m * Math.cos(wcT);
      }
    }

    const txPowerW = computeMeanSquare(txRf);
    const specRf = computeAudioSpectrum(txRf, fsRf, 512).slice(0, 128);
    const durationMs = performance.now() - t0;

    const ctx: AudioStageExecutionContext = {
      ...prevContext,
      configSnapshot: config,
      ac,
      fmPeakFreqDevHz,
      txRf,
      txPowerW,
    };

    const artifact: AudioStageArtifact = {
      stageIndex: 1,
      id: 'modulator',
      shortTitle: `${config.mode.toUpperCase()} RF`,
      label: `${config.mode.toUpperCase()} RF Modulator`,
      summary: `Modulated onto passband carrier fc = ${Math.round(safeFc)} Hz at fs_RF = ${fsRf} Hz.`,
      isPlayableAudio: false,
      audioNote: `Passband RF carrier at ${Math.round(safeFc)} Hz (fs_RF = ${fsRf} Hz) cannot be played directly as speaker audio — inspect waveform & RF spectrum.`,
      sampleRateHz: fsRf,
      waveformPreview: Array.from(txRf.subarray(0, Math.min(200, txRf.length))),
      envelope: computeWaveformEnvelope(txRf),
      spectrumDb: specRf,
      metrics: [
        { label: 'Tx Power', value: `${txPowerW.toFixed(3)} W` },
        { label: 'Carrier fc', value: `${Math.round(safeFc)} Hz` },
        { label: 'RF Rate', value: `${fsRf} Hz` },
      ],
      durationMs,
    };

    return { stageIndex: 1, artifact, context: ctx };
  }

  if (stageIndex === 2) {
    if (isDigital) {
      onProgress?.(70, `Stage 3/4: Transmitting over ${config.mode.toUpperCase()} channel`);
      const txBits = prevContext.txBits;
      if (!txBits) {
        throw new Error('Missing encoded bitstream from Stage 2.');
      }
      const fsBase = prevContext.fsBase;
      const n = prevContext.originalResampled.length;
      const bitsPerSample = config.bitsPerSample;
      const maxCode = (1 << bitsPerSample) - 1;
      const bitsPerSym = getAudioBitDepthInfo(config.mode);
      const packetBits = 512;
      const totalPackets = Math.ceil(txBits.length / packetBits);

      const rxBits = new Uint8Array(txBits.length);
      const rng = createSeededRng(1042);

      const attenPenaltyDb = Math.max(0, config.channel.attenuationDb * 0.35);
      const bwPenaltyDb =
        config.channel.bandwidthLimitEnabled && config.channel.bandwidthHz < 2400
          ? ((2400 - config.channel.bandwidthHz) / 2400) * 4.5
          : 0;
      const effSnrDb = config.channel.snrDb - attenPenaltyDb - bwPenaltyDb;
      const snrLinear = Math.pow(10, effSnrDb / 10);
      const noiseStd = config.channel.awgnEnabled
        ? Math.sqrt(1 / (2 * Math.max(1e-4, snrLinear)))
        : 0;
      const phaseRad = (config.channel.phaseOffsetDeg * Math.PI) / 180;
      const cosP = Math.cos(phaseRad);
      const sinP = Math.sin(phaseRad);

      const gaussPair = (): [number, number] => {
        const u1 = Math.max(1e-12, rng());
        const u2 = rng();
        const m = noiseStd * Math.sqrt(-2 * Math.log(u1));
        return [m * Math.cos(2 * Math.PI * u2), m * Math.sin(2 * Math.PI * u2)];
      };

      let bitErrors = 0;
      let lostPackets = 0;

      for (let p = 0; p < totalPackets; p++) {
        const pktStart = p * packetBits;
        const pktEnd = Math.min(txBits.length, pktStart + packetBits);
        const pktDropped =
          config.channel.packetLossPct > 0 && rng() * 100 < config.channel.packetLossPct;

        if (pktDropped) {
          lostPackets++;
          for (let b = pktStart; b < pktEnd; b++) {
            rxBits[b] = 0;
            if (txBits[b] !== 0) bitErrors++;
          }
          continue;
        }

        for (let idx = pktStart; idx < pktEnd; idx += bitsPerSym) {
          let sI = 0;
          let sQ = 0;
          if (bitsPerSym === 1) {
            sI = txBits[idx] === 1 ? 1 : -1;
          } else if (bitsPerSym === 2) {
            sI = txBits[idx] === 1 ? 1 / Math.SQRT2 : -1 / Math.SQRT2;
            sQ = (txBits[idx + 1] ?? 0) === 1 ? 1 / Math.SQRT2 : -1 / Math.SQRT2;
          } else {
            const b0 = txBits[idx];
            const b1 = txBits[idx + 1] ?? 0;
            const b2 = txBits[idx + 2] ?? 0;
            const b3 = txBits[idx + 3] ?? 0;
            const levelI = (b0 ? 1 : -1) * (b1 ? 3 : 1);
            const levelQ = (b2 ? 1 : -1) * (b3 ? 3 : 1);
            sI = levelI / Math.sqrt(10);
            sQ = levelQ / Math.sqrt(10);
          }

          const [nI, nQ] = gaussPair();
          const rotI = sI * cosP - sQ * sinP;
          const rotQ = sI * sinP + sQ * cosP;
          const rI = rotI + nI;
          const rQ = rotQ + nQ;

          const decBits = [0, 0, 0, 0];
          if (bitsPerSym === 1) {
            decBits[0] = rI >= 0 ? 1 : 0;
          } else if (bitsPerSym === 2) {
            decBits[0] = rI >= 0 ? 1 : 0;
            decBits[1] = rQ >= 0 ? 1 : 0;
          } else {
            const thresh = 2 / Math.sqrt(10);
            decBits[0] = rI >= 0 ? 1 : 0;
            decBits[1] = Math.abs(rI) >= thresh ? 1 : 0;
            decBits[2] = rQ >= 0 ? 1 : 0;
            decBits[3] = Math.abs(rQ) >= thresh ? 1 : 0;
          }

          for (let k = 0; k < bitsPerSym && idx + k < pktEnd; k++) {
            rxBits[idx + k] = decBits[k];
            if (decBits[k] !== txBits[idx + k]) bitErrors++;
          }
        }
      }

      // Unpack hard-decision PCM directly (prior to final LPF smoothing) so students can hear/see raw bit flips
      const rxUnpackedRaw = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        let code = 0;
        for (let b = 0; b < bitsPerSample; b++) {
          const bit = rxBits[i * bitsPerSample + (bitsPerSample - 1 - b)];
          code |= bit << b;
        }
        rxUnpackedRaw[i] = Math.max(-1, Math.min(1, (code / maxCode) * 2 - 1));
      }

      const measuredBer = bitErrors / Math.max(1, txBits.length);
      const packetLossMeasuredPct = (lostPackets / Math.max(1, totalPackets)) * 100;
      const bitRateBps = prevContext.bitRateBps ?? fsBase * bitsPerSample;
      const symbolRateHz = bitRateBps / bitsPerSym;
      const spec = computeAudioSpectrum(rxUnpackedRaw, fsBase, 256).slice(0, 96);
      const durationMs = performance.now() - t0;

      const ctx: AudioStageExecutionContext = {
        ...prevContext,
        configSnapshot: config,
        rxBits,
        rxUnpackedRaw,
        effSnrDb,
        bitErrors,
        lostPackets,
        totalPackets,
        symbolRateHz,
      };

      const artifact: AudioStageArtifact = {
        stageIndex: 2,
        id: 'channel',
        shortTitle: `${config.mode.replace('digital-', '').toUpperCase()} Channel`,
        label: `${config.mode.replace('digital-', '').toUpperCase()} Channel`,
        summary: `Symbol rate ${(symbolRateHz / 1000).toFixed(1)} kbaud under ${effSnrDb.toFixed(1)} dB effective SNR; raw hard-decision PCM before DAC LPF.`,
        isPlayableAudio: true,
        audioNote: `Playable raw unpacked PCM immediately out of hard-decision demapper (BER ${measuredBer.toExponential(2)}, before LPF smoothing).`,
        sampleRateHz: fsBase,
        audioSamples: rxUnpackedRaw,
        waveformPreview: Array.from(rxUnpackedRaw.subarray(0, Math.min(180, rxUnpackedRaw.length))),
        envelope: computeWaveformEnvelope(rxUnpackedRaw),
        spectrumDb: spec,
        metrics: [
          { label: 'Measured BER', value: measuredBer.toExponential(2) },
          { label: 'Packet Loss', value: `${packetLossMeasuredPct.toFixed(1)}%` },
          { label: 'Eff. SNR', value: `${effSnrDb.toFixed(1)} dB` },
        ],
        durationMs,
      };

      return { stageIndex: 2, artifact, context: ctx };
    }

    onProgress?.(70, 'Stage 3/4: Applying RF channel impairments');
    const txRf = prevContext.txRf;
    if (!txRf) {
      throw new Error('Missing modulated RF signal from Stage 2.');
    }

    const { fsRf, safeFc, baseCutoff } = prevContext;
    const nRf = txRf.length;
    const dt = 1 / fsRf;
    const attenGain = Math.pow(10, -config.channel.attenuationDb / 20);
    const delaySamples = Math.max(1, Math.round((config.channel.multipathDelayMs / 1000) * fsRf));
    const cleanChannel = new Float32Array(nRf);

    for (let i = 0; i < nRf; i++) {
      let val = txRf[i] * attenGain;
      if (
        (config.channel.multipathEnabled || config.channel.channelType === 'multipath-fading') &&
        i >= delaySamples
      ) {
        val += config.channel.multipathGain * txRf[i - delaySamples] * attenGain;
      }
      cleanChannel[i] = val;
    }

    const rxSignalPowerW = Math.max(1e-9, computeMeanSquare(cleanChannel));
    const targetSnrLinear = Math.pow(10, config.channel.snrDb / 10);
    const noisePowerW = config.channel.awgnEnabled ? rxSignalPowerW / targetSnrLinear : 0;
    const noiseVec = generateGaussianNoise(nRf, noisePowerW, 42);

    const interfAmp = config.channel.interferenceEnabled
      ? Math.sqrt(2 * rxSignalPowerW * Math.pow(10, config.channel.interferenceLevelDb / 10))
      : 0;
    const interfFreq = safeFc + Math.min(1800, baseCutoff * 0.55);

    let rxRf: Float32Array = new Float32Array(nRf);
    for (let i = 0; i < nRf; i++) {
      const interf = interfAmp > 0 ? interfAmp * Math.sin(2 * Math.PI * interfFreq * (i * dt)) : 0;
      rxRf[i] = cleanChannel[i] + noiseVec[i] + interf;
    }

    if (config.channel.bandwidthLimitEnabled || config.channel.channelType === 'bandlimited-awgn') {
      const bwSpan =
        config.mode === 'ssb-usb'
          ? config.channel.bandwidthHz
          : config.mode === 'fm' || config.mode === 'pm'
          ? Math.max(
              config.channel.bandwidthHz * 2,
              2 * (config.fmBeta + 1) * Math.min(3400, config.channel.bandwidthHz)
            )
          : config.channel.bandwidthHz * 2;
      const loCut = config.mode === 'ssb-usb' ? safeFc - 150 : Math.max(100, safeFc - bwSpan / 2);
      const hiCut =
        config.mode === 'ssb-usb'
          ? safeFc + config.channel.bandwidthHz
          : Math.min(fsRf * 0.48, safeFc + bwSpan / 2);
      rxRf = applyBlockBandFilter(rxRf, fsRf, loCut, hiCut);
    }

    const measuredNoiseW = Math.max(0, computeMeanSquare(rxRf) - rxSignalPowerW);
    const preDetectionSnrDb =
      measuredNoiseW > 1e-12 ? 10 * Math.log10(rxSignalPowerW / measuredNoiseW) : 60;
    const specRf = computeAudioSpectrum(rxRf, fsRf, 512).slice(0, 128);
    const durationMs = performance.now() - t0;

    const ctx: AudioStageExecutionContext = {
      ...prevContext,
      configSnapshot: config,
      rxRf,
      rxSignalPowerW,
      preDetectionSnrDb,
    };

    const artifact: AudioStageArtifact = {
      stageIndex: 2,
      id: 'channel',
      shortTitle: 'Channel r(t)',
      label: 'Noisy Channel r(t)',
      summary: `AWGN ${config.channel.awgnEnabled ? `${config.channel.snrDb} dB` : 'Off'}, Atten ${config.channel.attenuationDb} dB, Multipath ${config.channel.multipathEnabled ? 'On' : 'Off'}.`,
      isPlayableAudio: false,
      audioNote: `Passband channel output r(t) at fs_RF = ${fsRf} Hz must be demodulated before audio playback — inspect RF trace & spectrum.`,
      sampleRateHz: fsRf,
      waveformPreview: Array.from(rxRf.subarray(0, Math.min(200, rxRf.length))),
      envelope: computeWaveformEnvelope(rxRf),
      spectrumDb: specRf,
      metrics: [
        { label: 'Pre-Det SNR', value: `${preDetectionSnrDb.toFixed(1)} dB` },
        { label: 'Attenuation', value: `-${config.channel.attenuationDb.toFixed(1)} dB` },
        { label: 'Phase Offset', value: `${config.channel.phaseOffsetDeg}°` },
      ],
      durationMs,
    };

    return { stageIndex: 2, artifact, context: ctx };
  }

  // Stage 3: Receiver Reconstruction & Final Result
  if (isDigital) {
    onProgress?.(92, 'Stage 4/4: Applying baseband LPF & computing audio metrics');
    const rxRaw = prevContext.rxUnpackedRaw;
    if (!rxRaw) {
      throw new Error('Missing channel-unpacked PCM from Stage 3.');
    }
    const { fsBase, baseCutoff, originalResampled } = prevContext;
    const recovered = applyBlockBandFilter(rxRaw, fsBase, 20, baseCutoff);
    for (let i = 0; i < recovered.length; i++) {
      recovered[i] = Math.max(-1, Math.min(1, recovered[i]));
    }

    const origSpec = computeAudioSpectrum(originalResampled, fsBase, 512);
    const recSpec = computeAudioSpectrum(recovered, fsBase, 512);
    const outputSnrDb = computeOutputSnrDb(originalResampled, recovered);
    const spectralCorrelation = computeSpectrumCorrelation(origSpec, recSpec);
    const bitErrors = prevContext.bitErrors ?? 0;
    const totalBits = prevContext.totalBits ?? 1;
    const measuredBer = bitErrors / Math.max(1, totalBits);
    const lostPackets = prevContext.lostPackets ?? 0;
    const totalPackets = prevContext.totalPackets ?? 1;
    const packetLossMeasuredPct = (lostPackets / Math.max(1, totalPackets)) * 100;
    const bitRateBps = prevContext.bitRateBps ?? fsBase * config.bitsPerSample;
    const bitsPerSym = getAudioBitDepthInfo(config.mode);
    const symbolRateHz = prevContext.symbolRateHz ?? bitRateBps / bitsPerSym;
    const occupiedBwHz = symbolRateHz * 1.25;
    const effSnrDb = prevContext.effSnrDb ?? config.channel.snrDb;
    const quantizationSnrDb = prevContext.quantizationSnrDb ?? 0;

    const previewSnip = Array.from(originalResampled.subarray(0, Math.min(160, originalResampled.length)));
    const quantizedSnip = Array.from(
      (prevContext.quantizedClean ?? originalResampled).subarray(
        0,
        Math.min(160, originalResampled.length)
      )
    );
    const recSnip = Array.from(recovered.subarray(0, Math.min(160, recovered.length)));
    const durationMs = performance.now() - t0;

    const finalResult: AudioTransmissionResult = {
      config,
      originalResampled,
      recoveredSamples: recovered,
      sampleRateHz: fsBase,
      originalEnvelope: computeWaveformEnvelope(originalResampled),
      recoveredEnvelope: computeWaveformEnvelope(recovered),
      originalSpectrum: origSpec,
      recoveredSpectrum: recSpec,
      stages: [
        {
          id: 'source',
          label: 'Original PCM Source',
          summary: `Sampled at ${fsBase} Hz and bandlimited to ${Math.round(baseCutoff)} Hz.`,
          metrics: [
            { label: 'Sample Rate', value: `${fsBase} Hz` },
            { label: 'Duration', value: `${(originalResampled.length / fsBase).toFixed(2)} s` },
          ],
          waveformPreview: previewSnip,
          spectrumPreviewDb: origSpec.slice(0, 96),
        },
        {
          id: 'encoder',
          label: `${config.bitsPerSample}-bit PCM & Packetizer`,
          summary: `${1 << config.bitsPerSample} quantization levels producing ${bitRateBps.toLocaleString()} bps in ${totalPackets} packets.`,
          metrics: [
            { label: 'Bit Rate', value: `${(bitRateBps / 1000).toFixed(1)} kbps` },
            { label: 'Quant. SNR', value: `${quantizationSnrDb.toFixed(1)} dB` },
          ],
          waveformPreview: quantizedSnip,
          spectrumPreviewDb: origSpec.slice(0, 96),
        },
        {
          id: 'channel',
          label: `${config.mode.replace('digital-', '').toUpperCase()} Channel`,
          summary: `Symbol rate ${(symbolRateHz / 1000).toFixed(1)} kbaud under ${effSnrDb.toFixed(1)} dB effective SNR.`,
          metrics: [
            { label: 'Measured BER', value: measuredBer.toExponential(2) },
            { label: 'Packet Loss', value: `${packetLossMeasuredPct.toFixed(1)}%` },
          ],
          waveformPreview: Array.from(rxRaw.subarray(0, Math.min(160, rxRaw.length))),
          spectrumPreviewDb: recSpec.slice(0, 96),
        },
        {
          id: 'recovered',
          label: 'Decoded Audio Output',
          summary: `Reconstructed audio after hard-decision demapping and ${Math.round(baseCutoff)} Hz LPF.`,
          metrics: [
            { label: 'End-to-End Output SNR', value: `${outputSnrDb.toFixed(1)} dB` },
            { label: 'Spectral Corr', value: `${(spectralCorrelation * 100).toFixed(1)}%` },
          ],
          waveformPreview: recSnip,
          spectrumPreviewDb: recSpec.slice(0, 96),
        },
      ],
      metrics: {
        mode: config.mode,
        isDigital: true,
        basebandSampleRateHz: fsBase,
        rfSampleRateHz: symbolRateHz,
        effectiveBandwidthHz: occupiedBwHz,
        bitRateBps,
        txPowerW: config.txPowerScale * config.txPowerScale,
        carrierPowerPct: null,
        sidebandPowerPct: null,
        preDetectionSnrDb: effSnrDb,
        outputSnrDb,
        spectralCorrelation,
        clippingPct: 0,
        bitErrors,
        totalBits,
        measuredBer,
        packetLossMeasuredPct,
        quantizationSnrDb,
        processingTimeMs: durationMs,
      },
      assumptions: [
        `Uniform ${config.bitsPerSample}-bit mid-rise PCM quantizer at fs = ${fsBase} Hz (bit rate ${(bitRateBps / 1000).toFixed(1)} kbps).`,
        `Complex baseband ${config.mode.replace('digital-', '').toUpperCase()} constellation normalized to unit average symbol energy Es = 1.`,
        `Hard-decision receiver without FEC; bit errors flip PCM code bits directly and packet drops zero-fill lost payloads.`,
      ],
    };

    const artifact: AudioStageArtifact = {
      stageIndex: 3,
      id: 'recovered',
      shortTitle: 'Final Decoded WAV',
      label: 'Decoded Audio Output',
      summary: `Reconstructed audio after hard-decision demapping and ${Math.round(baseCutoff)} Hz DAC LPF.`,
      isPlayableAudio: true,
      audioNote: `Final filtered audio WAV ready at ${fsBase} Hz (Output SNR ${outputSnrDb.toFixed(1)} dB).`,
      sampleRateHz: fsBase,
      audioSamples: recovered,
      waveformPreview: Array.from(recovered.subarray(0, Math.min(180, recovered.length))),
      envelope: finalResult.recoveredEnvelope,
      spectrumDb: recSpec.slice(0, 96),
      metrics: [
        { label: 'Output SNR', value: `${outputSnrDb.toFixed(1)} dB` },
        { label: 'Spectral Corr', value: `${(spectralCorrelation * 100).toFixed(1)}%` },
        { label: 'BER', value: measuredBer.toExponential(2) },
      ],
      durationMs,
    };

    return {
      stageIndex: 3,
      artifact,
      context: { ...prevContext, recoveredSamples: recovered, result: finalResult },
      finalResult,
    };
  }

  // Analog Stage 3: Demodulate & Reconstruct Audio
  onProgress?.(92, 'Stage 4/4: Demodulating RF & reconstructing baseband WAV');
  const rxRf = prevContext.rxRf;
  if (!rxRf) {
    throw new Error('Missing received RF waveform from Stage 3.');
  }

  const {
    fsBase,
    fsRf,
    safeFc,
    ac,
    baseCutoff,
    fmPeakFreqDevHz,
    originalResampled,
    txRf,
    txPowerW = 0,
    preDetectionSnrDb = 60,
  } = prevContext;

  const nRf = rxRf.length;
  const dt = 1 / fsRf;
  const attenGain = Math.pow(10, -config.channel.attenuationDb / 20);
  const agcScale = config.receiverAgcEnabled ? 1 / Math.max(0.02, attenGain) : 1;
  const effAc = ac * (config.receiverAgcEnabled ? 1 : attenGain);
  const rxScaled = new Float32Array(nRf);
  for (let i = 0; i < nRf; i++) rxScaled[i] = rxRf[i] * agcScale;

  const demodRf = new Float32Array(nRf);
  const phiErrRad = (config.channel.phaseOffsetDeg * Math.PI) / 180;
  const rxFc = safeFc + config.channel.carrierFreqOffsetHz;

  if (config.mode === 'am') {
    const hilb = computeBlockHilbert(rxScaled);
    const envRaw = new Float32Array(nRf);
    for (let i = 0; i < nRf; i++) envRaw[i] = Math.hypot(rxScaled[i], hilb[i]);
    const envFilt = applyBlockBandFilter(envRaw, fsRf, 0, baseCutoff);
    const denom = Math.max(0.05, effAc * config.amModulationIndex);
    for (let i = 0; i < nRf; i++) demodRf[i] = (envFilt[i] - effAc) / denom;
  } else if (config.mode === 'dsb-sc' || config.mode === 'ssb-usb') {
    const mixed = new Float32Array(nRf);
    for (let i = 0; i < nRf; i++) {
      mixed[i] = rxScaled[i] * 2 * Math.cos(2 * Math.PI * rxFc * (i * dt) + phiErrRad);
    }
    const baseFilt = applyBlockBandFilter(mixed, fsRf, 0, baseCutoff);
    const normDiv = Math.max(0.05, effAc);
    for (let i = 0; i < nRf; i++) demodRf[i] = baseFilt[i] / normDiv;
  } else {
    const iMix = new Float32Array(nRf);
    const qMix = new Float32Array(nRf);
    for (let i = 0; i < nRf; i++) {
      const angle = 2 * Math.PI * rxFc * (i * dt);
      iMix[i] = 2 * rxScaled[i] * Math.cos(angle);
      qMix[i] = -2 * rxScaled[i] * Math.sin(angle);
    }
    const rfSideCutoff = Math.min(
      safeFc * 0.85,
      Math.max(baseCutoff * 1.35, fmPeakFreqDevHz + baseCutoff)
    );
    const iFilt = applyBlockBandFilter(iMix, fsRf, 0, rfSideCutoff);
    const qFilt = applyBlockBandFilter(qMix, fsRf, 0, rfSideCutoff);

    if (config.mode === 'fm') {
      const devSafe = Math.max(100, fmPeakFreqDevHz);
      for (let i = 1; i < nRf; i++) {
        const re = iFilt[i] * iFilt[i - 1] + qFilt[i] * qFilt[i - 1];
        const im = qFilt[i] * iFilt[i - 1] - iFilt[i] * qFilt[i - 1];
        const dPhi = Math.atan2(im, re);
        demodRf[i] = ((dPhi * fsRf) / (2 * Math.PI)) / devSafe;
      }
      demodRf[0] = demodRf[1] ?? 0;
    } else {
      let prev = Math.atan2(qFilt[0] ?? 0, iFilt[0] ?? 1);
      let unwrapped = prev;
      const kp = Math.max(0.1, config.pmDeviationRad);
      demodRf[0] = unwrapped / kp;
      for (let i = 1; i < nRf; i++) {
        const ang = Math.atan2(qFilt[i], iFilt[i]);
        let diff = ang - prev;
        while (diff > Math.PI) diff -= 2 * Math.PI;
        while (diff < -Math.PI) diff += 2 * Math.PI;
        unwrapped += diff;
        prev = ang;
        demodRf[i] = unwrapped / kp;
      }
    }
  }

  const recBaseRaw = resampleLinear(demodRf, fsRf, fsBase);
  const recFiltered = applyBlockBandFilter(recBaseRaw, fsBase, 20, baseCutoff);
  let clippedCount = 0;
  const recovered = new Float32Array(Math.min(originalResampled.length, recFiltered.length));
  for (let i = 0; i < recovered.length; i++) {
    const v = recFiltered[i];
    if (Math.abs(v) > 1.0) clippedCount++;
    recovered[i] = Math.max(-1, Math.min(1, v));
  }

  const origAligned = originalResampled.subarray(0, recovered.length);
  const origSpec = computeAudioSpectrum(origAligned, fsBase, 512);
  const recSpec = computeAudioSpectrum(recovered, fsBase, 512);
  const outputSnrDb = computeOutputSnrDb(origAligned, recovered);
  const spectralCorrelation = computeSpectrumCorrelation(origSpec, recSpec);

  const carrierPowerW = config.mode === 'am' ? (ac * ac) / 2 : 0;
  const carrierPowerPct =
    config.mode === 'am' && txPowerW > 1e-9 ? Math.min(100, (carrierPowerW / txPowerW) * 100) : 0;
  const sidebandPowerPct = 100 - carrierPowerPct;
  const effBw =
    config.mode === 'ssb-usb'
      ? baseCutoff
      : config.mode === 'am' || config.mode === 'dsb-sc'
      ? 2 * baseCutoff
      : 2 * (config.fmBeta + 1) * baseCutoff;

  const snipBase = Math.min(160, origAligned.length);
  const txArr = txRf ?? new Float32Array(0);
  const snipRf = Math.min(160, txArr.length);
  const durationMs = performance.now() - t0;

  const finalResult: AudioTransmissionResult = {
    config,
    originalResampled: origAligned,
    recoveredSamples: recovered,
    sampleRateHz: fsBase,
    originalEnvelope: computeWaveformEnvelope(origAligned),
    recoveredEnvelope: computeWaveformEnvelope(recovered),
    originalSpectrum: origSpec,
    recoveredSpectrum: recSpec,
    stages: [
      {
        id: 'source',
        label: 'Original Baseband m(t)',
        summary: `Sampled at ${fsBase} Hz and peak-normalized to 0.90 V.`,
        metrics: [
          { label: 'Sample Rate', value: `${fsBase} Hz` },
          { label: 'Samples', value: origAligned.length.toLocaleString() },
        ],
        waveformPreview: Array.from(origAligned.subarray(0, snipBase)),
        spectrumPreviewDb: computeAudioSpectrum(origAligned, fsBase, 256).slice(0, 96),
      },
      {
        id: 'modulator',
        label: `${config.mode.toUpperCase()} Modulator`,
        summary: `Carrier fc = ${config.carrierFrequencyHz} Hz at fs_RF = ${fsRf} Hz.`,
        metrics: [
          { label: 'Tx Power', value: `${txPowerW.toFixed(3)} W` },
          { label: 'Carrier', value: `${config.carrierFrequencyHz} Hz` },
        ],
        waveformPreview: Array.from(txArr.subarray(0, snipRf)),
        spectrumPreviewDb: computeAudioSpectrum(txArr, fsRf, 256).slice(0, 96),
      },
      {
        id: 'channel',
        label: 'Noisy Channel r(t)',
        summary: `AWGN ${config.channel.awgnEnabled ? `${config.channel.snrDb} dB` : 'Off'}, Atten ${config.channel.attenuationDb} dB.`,
        metrics: [
          { label: 'Pre-Det SNR', value: `${preDetectionSnrDb.toFixed(1)} dB` },
          { label: 'Phase Offset', value: `${config.channel.phaseOffsetDeg}°` },
        ],
        waveformPreview: Array.from(rxRf.subarray(0, snipRf)),
        spectrumPreviewDb: computeAudioSpectrum(rxRf, fsRf, 256).slice(0, 96),
      },
      {
        id: 'demodulator',
        label: 'Recovered Audio m̂(t)',
        summary: `Demodulated and low-pass reconstructed back to ${fsBase} Hz PCM.`,
        metrics: [
          { label: 'Output SNR', value: `${outputSnrDb.toFixed(1)} dB` },
          { label: 'Sample Rate', value: `${fsBase} Hz` },
        ],
        waveformPreview: Array.from(recovered.subarray(0, snipBase)),
        spectrumPreviewDb: computeAudioSpectrum(recovered, fsBase, 256).slice(0, 96),
      },
    ],
    metrics: {
      mode: config.mode,
      isDigital: false,
      basebandSampleRateHz: fsBase,
      rfSampleRateHz: fsRf,
      effectiveBandwidthHz: effBw,
      bitRateBps: null,
      txPowerW,
      carrierPowerPct,
      sidebandPowerPct,
      preDetectionSnrDb,
      outputSnrDb,
      spectralCorrelation,
      clippingPct: (clippedCount / Math.max(1, recovered.length)) * 100,
      bitErrors: null,
      totalBits: null,
      measuredBer: null,
      packetLossMeasuredPct: null,
      quantizationSnrDb: null,
      processingTimeMs: durationMs,
    },
    assumptions: [
      `Uploaded audio resampled to fs_base = ${fsBase} Hz (Nyquist ${fsBase / 2} Hz) and upsampled to fs_RF = ${fsRf} Hz around fc = ${Math.round(safeFc)} Hz.`,
      `Input normalized to 0.90 V peak so modulation index μ = ${config.amModulationIndex.toFixed(2)} and FM β = ${config.fmBeta.toFixed(2)} reflect real waveform dynamics.`,
      `AWGN calibrated across simulated RF channel at SNR = ${config.channel.snrDb.toFixed(1)} dB with deterministic PRNG seed = 42.`,
    ],
  };

  const artifact: AudioStageArtifact = {
    stageIndex: 3,
    id: 'demodulator',
    shortTitle: 'Recovered Audio m̂(t)',
    label: 'Recovered Audio m̂(t)',
    summary: `Demodulated (${config.mode.toUpperCase()}) and low-pass filtered back to ${fsBase} Hz playable WAV.`,
    isPlayableAudio: true,
    audioNote: `Final demodulated WAV ready at ${fsBase} Hz (Output SNR ${outputSnrDb.toFixed(1)} dB).`,
    sampleRateHz: fsBase,
    audioSamples: recovered,
    waveformPreview: Array.from(recovered.subarray(0, Math.min(180, recovered.length))),
    envelope: finalResult.recoveredEnvelope,
    spectrumDb: recSpec.slice(0, 96),
    metrics: [
      { label: 'Output SNR', value: `${outputSnrDb.toFixed(1)} dB` },
      { label: 'Spectral Corr', value: `${(spectralCorrelation * 100).toFixed(1)}%` },
      { label: 'Clipping', value: `${finalResult.metrics.clippingPct.toFixed(2)}%` },
    ],
    durationMs,
  };

  onProgress?.(100, 'Audio pipeline complete');
  return {
    stageIndex: 3,
    artifact,
    context: { ...prevContext, recoveredSamples: recovered, result: finalResult },
    finalResult,
  };
}

/**
 * Executes all 4 audio stages sequentially and returns every intermediate stage artifact
 * alongside the complete end-to-end AudioTransmissionResult.
 */
export function runAllAudioStages(
  rawSamples: Float32Array,
  inputRateHz: number,
  config: AudioTransmissionConfig,
  onProgress?: (pct: number, label: string) => void,
  shouldCancel?: () => boolean
): {
  artifacts: AudioStageArtifact[];
  context: AudioStageExecutionContext;
  finalResult: AudioTransmissionResult;
} {
  const artifacts: AudioStageArtifact[] = [];
  let ctx: AudioStageExecutionContext | null = null;
  let finalResult: AudioTransmissionResult | undefined;

  for (const s of [0, 1, 2, 3] as const) {
    const out = runAudioPipelineStage(s, ctx, rawSamples, inputRateHz, config, onProgress, shouldCancel);
    artifacts.push(out.artifact);
    ctx = out.context;
    if (out.finalResult) finalResult = out.finalResult;
  }

  if (!ctx || !finalResult) {
    throw new Error('Audio pipeline failed to emit final stage result.');
  }
  return { artifacts, context: ctx, finalResult };
}

function decodeDctRowIntoRgba(
  rowBytes: Uint8Array,
  recRgba: Uint8ClampedArray,
  by: number,
  width: number,
  blocksX: number,
  yCoeffsKeep: number,
  cCoeffsKeep: number,
  qMatrix: Float64Array,
  yDct: Float64Array,
  cbDct: Float64Array,
  crDct: Float64Array,
  yIdct: Float64Array,
  cbIdct: Float64Array,
  crIdct: Float64Array
): void {
  let cursor = 0;
  for (let bx = 0; bx < blocksX; bx++) {
    yDct.fill(0);
    cbDct.fill(0);
    crDct.fill(0);

    for (let k = 0; k < yCoeffsKeep; k++) {
      const z = ZIGZAG_ORDER[k];
      const raw = rowBytes[cursor++];
      const signed = raw > 127 ? raw - 256 : raw;
      yDct[z] = signed * qMatrix[z];
    }
    for (let k = 0; k < cCoeffsKeep; k++) {
      const z = ZIGZAG_ORDER[k];
      const raw = rowBytes[cursor++];
      const signed = raw > 127 ? raw - 256 : raw;
      cbDct[z] = signed * qMatrix[z] * 1.4;
    }
    for (let k = 0; k < cCoeffsKeep; k++) {
      const z = ZIGZAG_ORDER[k];
      const raw = rowBytes[cursor++];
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

/**
 * Executes a single sequential stage (0..3) of the packetized 8x8 YCbCr 2D-DCT Video + Audio pipeline.
 */
export function runVideoPipelineStage(
  stageIndex: MediaStageIndex,
  prevContext: VideoStageExecutionContext | null,
  frames: VideoFrameSample[],
  audioAsset: DecodedAudioAsset | null,
  config: VideoTransmissionConfig,
  onProgress?: (pct: number, label: string) => void,
  shouldCancel?: () => boolean
): VideoStageExecutionOutput {
  const t0 = performance.now();
  if (frames.length === 0) {
    throw new Error('No video frames extracted for transmission.');
  }
  if (shouldCancel?.()) throw new Error('CANCELLED');

  const width = frames[0].width;
  const height = frames[0].height;
  const blocksX = Math.floor(width / 8);
  const blocksY = Math.floor(height / 8);
  const yCoeffsKeep = Math.max(6, Math.min(32, Math.round((config.qualityFactor / 100) * 30)));
  const cCoeffsKeep = Math.max(3, Math.min(12, Math.round((config.qualityFactor / 100) * 10)));
  const bytesPerBlock = yCoeffsKeep + 2 * cCoeffsKeep;
  const qMatrix = buildScaledQMatrix(config.qualityFactor);
  const attenPenaltyDb = Math.max(0, config.channel.attenuationDb * 0.35);
  const multipathPenaltyDb =
    config.channel.multipathEnabled || config.channel.channelType === 'multipath-fading'
      ? config.channel.multipathGain * 6.0
      : 0;
  const effSnrDb = config.channel.snrDb - attenPenaltyDb - multipathPenaltyDb;

  if (stageIndex === 0) {
    onProgress?.(20, 'Stage 1/4: Preparing source RGB frames & audio track');
    let audioResampled: Float32Array | null = null;
    let audioSampleRateHz: number | null = null;
    if (audioAsset && audioAsset.samples.length > 0) {
      const audioCfg: AudioTransmissionConfig = {
        mode: 'digital-qpsk',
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
      const out0 = runAudioPipelineStage(0, null, audioAsset.samples, audioAsset.sampleRateHz, audioCfg);
      audioResampled = out0.context.originalResampled;
      audioSampleRateHz = out0.context.fsBase;
    }

    const frameMetrics: VideoFrameMetric[] = frames.map((f) => ({
      frameIndex: f.index,
      timestampSec: f.timestampSec,
      psnrDb: 60,
      ssim: 1,
      packetsTotal: blocksY,
      packetsLost: 0,
      bitErrors: 0,
    }));

    const ctx: VideoStageExecutionContext = {
      configSnapshot: config,
      width,
      height,
      blocksX,
      blocksY,
      yCoeffsKeep,
      cCoeffsKeep,
      bytesPerBlock,
      qMatrix,
      effSnrDb,
      sourceFrames: frames,
      audioResampled,
      audioSampleRateHz,
    };

    const durationMs = performance.now() - t0;
    const durationSec = Math.max(0.25, frames.length / Math.max(1, config.fps));
    const artifact: VideoStageArtifact = {
      stageIndex: 0,
      id: 'source',
      shortTitle: 'Source Frames',
      label: 'Original Video Frames + Audio',
      summary: `Extracted ${frames.length} RGB frames (${width}×${height} @ ${config.fps} fps) over ${durationSec.toFixed(1)} s.`,
      frames,
      frameMetrics,
      audioSamples: audioResampled,
      audioSampleRateHz,
      audioNote: audioResampled
        ? `Synchronized audio sampled at ${audioSampleRateHz} Hz.`
        : 'Video clip contains no audio track.',
      metrics: [
        { label: 'Resolution', value: `${width}×${height}` },
        { label: 'Frame Rate', value: `${config.fps} fps` },
        { label: 'Macroblocks', value: `${blocksX * blocksY}/frame` },
      ],
      durationMs,
    };
    return { stageIndex: 0, artifact, context: ctx };
  }

  if (!prevContext) {
    throw new Error(`Cannot run video stage ${stageIndex} before upstream stages complete.`);
  }

  const yDct = new Float64Array(64);
  const cbDct = new Float64Array(64);
  const crDct = new Float64Array(64);
  const yIdct = new Float64Array(64);
  const cbIdct = new Float64Array(64);
  const crIdct = new Float64Array(64);

  if (stageIndex === 1) {
    onProgress?.(45, 'Stage 2/4: Running 8×8 YCbCr 2D-DCT quantization & packetization');
    const sourceFrames = prevContext.sourceFrames;
    const yBlock = new Float64Array(64);
    const cbBlock = new Float64Array(64);
    const crBlock = new Float64Array(64);

    const encodedPackets: Uint8Array[][] = [];
    const compressedFrames: VideoFrameSample[] = [];
    const compressedFrameMetrics: VideoFrameMetric[] = [];
    let totalPackets = 0;
    let totalBits = 0;

    for (let fIdx = 0; fIdx < sourceFrames.length; fIdx++) {
      if (shouldCancel?.()) throw new Error('CANCELLED');
      const orig = sourceFrames[fIdx];
      const framePackets: Uint8Array[] = [];
      const recRgba = new Uint8ClampedArray(orig.rgba.length);

      for (let by = 0; by < blocksY; by++) {
        const rowBytes = new Uint8Array(blocksX * bytesPerBlock);
        let cursor = 0;

        for (let bx = 0; bx < blocksX; bx++) {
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

        framePackets.push(rowBytes);
        totalPackets++;
        totalBits += rowBytes.length * 8;

        // Decode clean quantized slice immediately so students can inspect pure DCT compression before channel noise
        decodeDctRowIntoRgba(
          rowBytes,
          recRgba,
          by,
          width,
          blocksX,
          yCoeffsKeep,
          cCoeffsKeep,
          qMatrix,
          yDct,
          cbDct,
          crDct,
          yIdct,
          cbIdct,
          crIdct
        );
      }

      encodedPackets.push(framePackets);
      compressedFrames.push({
        index: orig.index,
        timestampSec: orig.timestampSec,
        width,
        height,
        rgba: recRgba,
      });
      const { psnrDb, ssim } = computeFramePsnrAndSsim(orig.rgba, recRgba, width, height);
      compressedFrameMetrics.push({
        frameIndex: orig.index,
        timestampSec: orig.timestampSec,
        psnrDb,
        ssim,
        packetsTotal: blocksY,
        packetsLost: 0,
        bitErrors: 0,
      });
    }

    // Audio encoder stage 1
    let audioQuantizedClean: Float32Array | null = null;
    let audioTxBits: Uint8Array | null = null;
    let audioBitRateKbps = 0;
    if (audioAsset && audioAsset.samples.length > 0) {
      const audioCfg: AudioTransmissionConfig = {
        mode:
          config.modulation === 'bpsk'
            ? 'digital-bpsk'
            : config.modulation === 'qpsk'
            ? 'digital-qpsk'
            : 'digital-16qam',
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
      const a0 = runAudioPipelineStage(0, null, audioAsset.samples, audioAsset.sampleRateHz, audioCfg);
      const a1 = runAudioPipelineStage(1, a0.context, audioAsset.samples, audioAsset.sampleRateHz, audioCfg);
      audioQuantizedClean = a1.context.quantizedClean ?? null;
      audioTxBits = a1.context.txBits ?? null;
      audioBitRateKbps = (a1.context.bitRateBps ?? 0) / 1000;
    }

    const videoBitRateKbps = (blocksX * blocksY * bytesPerBlock * 8 * config.fps) / 1000;
    const totalBitRateKbps = videoBitRateKbps + audioBitRateKbps;
    const meanCompPsnr =
      compressedFrameMetrics.reduce((acc, m) => acc + m.psnrDb, 0) /
      Math.max(1, compressedFrameMetrics.length);
    const durationMs = performance.now() - t0;

    const ctx: VideoStageExecutionContext = {
      ...prevContext,
      configSnapshot: config,
      width,
      height,
      blocksX,
      blocksY,
      yCoeffsKeep,
      cCoeffsKeep,
      bytesPerBlock,
      qMatrix,
      effSnrDb,
      encodedPackets,
      compressedFrames,
      compressedFrameMetrics,
      totalPackets,
      totalBits,
      audioQuantizedClean,
      audioTxBits,
      audioBitRateKbps,
    };

    const artifact: VideoStageArtifact = {
      stageIndex: 1,
      id: 'encoder',
      shortTitle: '2D-DCT Encoder',
      label: '8×8 2D-DCT & Packetizer',
      summary: `YCbCr 8×8 DCT quantized at Q=${config.qualityFactor} into ${totalPackets} slice packets (pre-channel compression preview).`,
      frames: compressedFrames,
      frameMetrics: compressedFrameMetrics,
      audioSamples: audioQuantizedClean,
      audioSampleRateHz: prevContext.audioSampleRateHz ?? null,
      audioNote: audioQuantizedClean
        ? `${config.audioBitsPerSample}-bit quantized PCM audio before channel errors.`
        : 'No audio track.',
      metrics: [
        { label: 'Total Bitrate', value: `${totalBitRateKbps.toFixed(1)} kbps` },
        { label: 'DCT PSNR', value: `${meanCompPsnr.toFixed(2)} dB` },
        { label: 'Packets', value: totalPackets.toLocaleString() },
      ],
      durationMs,
    };
    return { stageIndex: 1, artifact, context: ctx };
  }

  if (stageIndex === 2) {
    onProgress?.(72, `Stage 3/4: Transmitting packets over ${config.modulation.toUpperCase()} channel`);
    const encodedPackets = prevContext.encodedPackets;
    if (!encodedPackets) {
      throw new Error('Missing encoded macroblock packets from Stage 2.');
    }

    const rng = createSeededRng(2048);
    const sourceFrames = prevContext.sourceFrames;
    const rxPackets: Array<Array<{ bytes: Uint8Array; dropped: boolean; bitErrors: number }>> = [];
    const channelFrames: VideoFrameSample[] = [];
    const channelFrameMetrics: VideoFrameMetric[] = [];
    let lostPackets = 0;
    let totalBitErrors = 0;

    for (let fIdx = 0; fIdx < sourceFrames.length; fIdx++) {
      if (shouldCancel?.()) throw new Error('CANCELLED');
      const orig = sourceFrames[fIdx];
      const frameRxPackets: Array<{ bytes: Uint8Array; dropped: boolean; bitErrors: number }> = [];
      const recRgba = new Uint8ClampedArray(orig.rgba.length);
      let framePacketsLost = 0;
      let frameBitErrors = 0;

      for (let by = 0; by < blocksY; by++) {
        const rowBytes = encodedPackets[fIdx][by];
        const pktDropped =
          config.channel.packetLossPct > 0 && rng() * 100 < config.channel.packetLossPct;

        if (pktDropped) {
          lostPackets++;
          framePacketsLost++;
          frameRxPackets.push({ bytes: new Uint8Array(rowBytes.length), dropped: true, bitErrors: 0 });
          // Un-concealed erasure bar so students see the raw channel loss BEFORE Stage 4 concealment
          for (let y = 0; y < 8; y++) {
            const rowStart = (by * 8 + y) * width * 4;
            const rowEnd = rowStart + width * 4;
            for (let p = rowStart; p < rowEnd; p += 4) {
              recRgba[p] = 28;
              recRgba[p + 1] = 34;
              recRgba[p + 2] = 44;
              recRgba[p + 3] = 255;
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
        frameRxPackets.push({
          bytes: txResult.rxBytes,
          dropped: false,
          bitErrors: txResult.bitErrors,
        });

        decodeDctRowIntoRgba(
          txResult.rxBytes,
          recRgba,
          by,
          width,
          blocksX,
          yCoeffsKeep,
          cCoeffsKeep,
          qMatrix,
          yDct,
          cbDct,
          crDct,
          yIdct,
          cbIdct,
          crIdct
        );
      }

      rxPackets.push(frameRxPackets);
      channelFrames.push({
        index: orig.index,
        timestampSec: orig.timestampSec,
        width,
        height,
        rgba: recRgba,
      });
      const { psnrDb, ssim } = computeFramePsnrAndSsim(orig.rgba, recRgba, width, height);
      channelFrameMetrics.push({
        frameIndex: orig.index,
        timestampSec: orig.timestampSec,
        psnrDb,
        ssim,
        packetsTotal: blocksY,
        packetsLost: framePacketsLost,
        bitErrors: frameBitErrors,
      });
    }

    // Channel audio stage
    let audioRxRaw: Float32Array | null = null;
    let audioRxBits: Uint8Array | null = null;
    let audioBitErrors = 0;
    let audioTotalBits = 0;
    let audioRecovered: Float32Array | null = null;
    let audioOutputSnrDb: number | null = null;

    if (audioAsset && audioAsset.samples.length > 0) {
      const audioCfg: AudioTransmissionConfig = {
        mode:
          config.modulation === 'bpsk'
            ? 'digital-bpsk'
            : config.modulation === 'qpsk'
            ? 'digital-qpsk'
            : 'digital-16qam',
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
      const a0 = runAudioPipelineStage(0, null, audioAsset.samples, audioAsset.sampleRateHz, audioCfg);
      const a1 = runAudioPipelineStage(1, a0.context, audioAsset.samples, audioAsset.sampleRateHz, audioCfg);
      const a2 = runAudioPipelineStage(2, a1.context, audioAsset.samples, audioAsset.sampleRateHz, audioCfg);
      const a3 = runAudioPipelineStage(3, a2.context, audioAsset.samples, audioAsset.sampleRateHz, audioCfg);
      audioRxRaw = a2.context.rxUnpackedRaw ?? null;
      audioRxBits = a2.context.rxBits ?? null;
      audioBitErrors = a2.context.bitErrors ?? 0;
      audioTotalBits = a2.context.totalBits ?? 0;
      audioRecovered = a3.finalResult?.recoveredSamples ?? null;
      audioOutputSnrDb = a3.finalResult?.metrics.outputSnrDb ?? null;
    }

    const totalBitsAll = (prevContext.totalBits ?? 0) + audioTotalBits;
    const totalBitErrorsAll = totalBitErrors + audioBitErrors;
    const totalPackets = prevContext.totalPackets ?? sourceFrames.length * blocksY;
    const measuredBer = totalBitErrorsAll / Math.max(1, totalBitsAll);
    const packetLossPct = (lostPackets / Math.max(1, totalPackets)) * 100;
    const meanChannelPsnr =
      channelFrameMetrics.reduce((acc, m) => acc + m.psnrDb, 0) /
      Math.max(1, channelFrameMetrics.length);
    const durationMs = performance.now() - t0;

    const ctx: VideoStageExecutionContext = {
      ...prevContext,
      configSnapshot: config,
      effSnrDb,
      rxPackets,
      channelFrames,
      channelFrameMetrics,
      lostPackets,
      totalBitErrors: totalBitErrorsAll,
      totalBits: totalBitsAll,
      audioRxBits,
      audioRxRaw,
      audioRecovered,
      audioOutputSnrDb,
      audioBitErrors,
      audioTotalBits,
    };

    const artifact: VideoStageArtifact = {
      stageIndex: 2,
      id: 'channel',
      shortTitle: `${config.modulation.toUpperCase()} Channel`,
      label: `${config.modulation.toUpperCase()} Digital Channel`,
      summary: `Un-concealed channel output at eff SNR ${effSnrDb.toFixed(1)} dB showing real dropped packet rows and bit errors.`,
      frames: channelFrames,
      frameMetrics: channelFrameMetrics,
      audioSamples: audioRxRaw,
      audioSampleRateHz: prevContext.audioSampleRateHz ?? null,
      audioNote: audioRxRaw
        ? `Raw channel-corrupted digital audio before final DAC LPF.`
        : 'No audio track.',
      metrics: [
        { label: 'Measured BER', value: measuredBer.toExponential(2) },
        { label: 'Packet Loss', value: `${packetLossPct.toFixed(1)}%` },
        { label: 'Raw PSNR', value: `${meanChannelPsnr.toFixed(2)} dB` },
      ],
      durationMs,
    };
    return { stageIndex: 2, artifact, context: ctx };
  }

  // Stage 3: Final IDCT Decoder & Temporal Error Concealment
  onProgress?.(94, 'Stage 4/4: Applying temporal error concealment & final PSNR/SSIM');
  const rxPackets = prevContext.rxPackets;
  const channelFrameMetrics = prevContext.channelFrameMetrics;
  if (!rxPackets || !channelFrameMetrics) {
    throw new Error('Missing received channel packets from Stage 3.');
  }

  const sourceFrames = prevContext.sourceFrames;
  const recoveredFrames: VideoFrameSample[] = [];
  const frameMetrics: VideoFrameMetric[] = [];
  let corruptedFramesCount = 0;

  for (let fIdx = 0; fIdx < sourceFrames.length; fIdx++) {
    if (shouldCancel?.()) throw new Error('CANCELLED');
    const orig = sourceFrames[fIdx];
    const recRgba = new Uint8ClampedArray(orig.rgba.length);
    const prevRgba = fIdx > 0 ? recoveredFrames[fIdx - 1].rgba : null;

    let framePacketsLost = 0;
    let frameBitErrors = 0;

    for (let by = 0; by < blocksY; by++) {
      const pkt = rxPackets[fIdx][by];
      if (pkt.dropped) {
        framePacketsLost++;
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

      frameBitErrors += pkt.bitErrors;
      decodeDctRowIntoRgba(
        pkt.bytes,
        recRgba,
        by,
        width,
        blocksX,
        yCoeffsKeep,
        cCoeffsKeep,
        qMatrix,
        yDct,
        cbDct,
        crDct,
        yIdct,
        cbIdct,
        crIdct
      );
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
  }

  const durationSec = Math.max(0.25, sourceFrames.length / Math.max(1, config.fps));
  const videoBitRateKbps = (blocksX * blocksY * bytesPerBlock * 8 * config.fps) / 1000;
  const audioBitRateKbps = prevContext.audioBitRateKbps ?? 0;
  const totalBitRateKbps = videoBitRateKbps + audioBitRateKbps;
  const bitsPerSym = config.modulation === 'bpsk' ? 1 : config.modulation === 'qpsk' ? 2 : 4;
  const channelBandwidthHz = ((totalBitRateKbps * 1000) / bitsPerSym) * 1.25;

  const meanPsnrDb =
    frameMetrics.reduce((acc, m) => acc + m.psnrDb, 0) / Math.max(1, frameMetrics.length);
  const minPsnrDb = Math.min(...frameMetrics.map((m) => m.psnrDb));
  const meanSsim =
    frameMetrics.reduce((acc, m) => acc + m.ssim, 0) / Math.max(1, frameMetrics.length);
  const totalPackets = prevContext.totalPackets ?? sourceFrames.length * blocksY;
  const lostPackets = prevContext.lostPackets ?? 0;
  const totalBits = prevContext.totalBits ?? 1;
  const totalBitErrors = prevContext.totalBitErrors ?? 0;
  const measuredBer = totalBitErrors / Math.max(1, totalBits);
  const packetLossPct = (lostPackets / Math.max(1, totalPackets)) * 100;
  const durationMs = performance.now() - t0;

  const finalResult: VideoTransmissionResult = {
    config,
    originalFrames: sourceFrames,
    recoveredFrames,
    frameMetrics,
    recoveredAudio: prevContext.audioRecovered ?? null,
    originalAudioResampled: prevContext.audioResampled ?? null,
    audioSampleRateHz: prevContext.audioSampleRateHz ?? null,
    stages: [
      {
        id: 'source',
        label: 'Original Video Frames + Audio',
        summary: `Extracted ${sourceFrames.length} RGB frames (${width}×${height} @ ${config.fps} fps) over ${durationSec.toFixed(1)} s.`,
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
    ],
    metrics: {
      modulation: config.modulation,
      resolutionWidth: width,
      resolutionHeight: height,
      fps: config.fps,
      frameCount: sourceFrames.length,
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
      audioOutputSnrDb: prevContext.audioOutputSnrDb ?? null,
      processingTimeMs: durationMs,
    },
    assumptions: [
      `Frames quantized via real 8×8 YCbCr 2D-DCT keeping ${yCoeffsKeep} luminance & ${cCoeffsKeep}×2 chroma ZigZag coefficients per block (Q = ${config.qualityFactor}).`,
      `Each macroblock row forms 1 packet serialized to bits and transmitted via ${config.modulation.toUpperCase()} over AWGN (eff SNR ${effSnrDb.toFixed(1)} dB).`,
      `Dropped packets trigger temporal error concealment from the previous decoded frame; PSNR and SSIM are measured pixel-by-pixel against extracted source frames.`,
    ],
  };

  const artifact: VideoStageArtifact = {
    stageIndex: 3,
    id: 'decoder',
    shortTitle: 'Final Concealed Video',
    label: 'IDCT Decoder & Concealment',
    summary: `Reconstructed ${recoveredFrames.length} frames with temporal row concealment on dropped packets.`,
    frames: recoveredFrames,
    frameMetrics,
    audioSamples: prevContext.audioRecovered ?? null,
    audioSampleRateHz: prevContext.audioSampleRateHz ?? null,
    audioNote: prevContext.audioRecovered
      ? `Final reconstructed synchronized digital audio ready (Output SNR ${prevContext.audioOutputSnrDb?.toFixed(1) ?? '—'} dB).`
      : 'No audio track.',
    metrics: [
      { label: 'Mean PSNR', value: `${meanPsnrDb.toFixed(2)} dB` },
      { label: 'Mean SSIM', value: meanSsim.toFixed(3) },
      { label: 'Corrupted Frames', value: `${corruptedFramesCount}/${sourceFrames.length}` },
    ],
    durationMs,
  };

  onProgress?.(100, 'Video pipeline complete');
  return {
    stageIndex: 3,
    artifact,
    context: { ...prevContext, result: finalResult },
    finalResult,
  };
}

/**
 * Executes all 4 video stages sequentially using the exact same modular stage runners.
 */
export function runAllVideoStages(
  frames: VideoFrameSample[],
  audioAsset: DecodedAudioAsset | null,
  config: VideoTransmissionConfig,
  onProgress?: (pct: number, label: string) => void,
  shouldCancel?: () => boolean
): {
  artifacts: VideoStageArtifact[];
  context: VideoStageExecutionContext;
  finalResult: VideoTransmissionResult;
} {
  const artifacts: VideoStageArtifact[] = [];
  let ctx: VideoStageExecutionContext | null = null;
  let finalResult: VideoTransmissionResult | undefined;

  for (const s of [0, 1, 2, 3] as const) {
    const out = runVideoPipelineStage(s, ctx, frames, audioAsset, config, onProgress, shouldCancel);
    artifacts.push(out.artifact);
    ctx = out.context;
    if (out.finalResult) finalResult = out.finalResult;
  }

  if (!ctx || !finalResult) {
    throw new Error('Video pipeline failed to emit final stage result.');
  }
  return { artifacts, context: ctx, finalResult };
}

/**
 * Computes direct comparison metrics between two completed video stage artifacts (Stage A vs Stage B).
 */
export function buildVideoStageComparisonMetrics(
  stageA: VideoStageArtifact,
  stageB: VideoStageArtifact
): {
  deltaPsnrDb: number;
  deltaSsim: number;
  pairFrameMetrics: Array<{ frameIndex: number; pairPsnrDb: number; pairSsim: number }>;
  meanPairPsnrDb: number;
  meanPairSsim: number;
} {
  const meanPsnrA =
    stageA.frameMetrics.reduce((acc, m) => acc + m.psnrDb, 0) /
    Math.max(1, stageA.frameMetrics.length);
  const meanPsnrB =
    stageB.frameMetrics.reduce((acc, m) => acc + m.psnrDb, 0) /
    Math.max(1, stageB.frameMetrics.length);
  const meanSsimA =
    stageA.frameMetrics.reduce((acc, m) => acc + m.ssim, 0) /
    Math.max(1, stageA.frameMetrics.length);
  const meanSsimB =
    stageB.frameMetrics.reduce((acc, m) => acc + m.ssim, 0) /
    Math.max(1, stageB.frameMetrics.length);

  const count = Math.min(stageA.frames.length, stageB.frames.length);
  const pairFrameMetrics: Array<{ frameIndex: number; pairPsnrDb: number; pairSsim: number }> = [];
  let sumPairPsnr = 0;
  let sumPairSsim = 0;
  for (let i = 0; i < count; i++) {
    const fA = stageA.frames[i];
    const fB = stageB.frames[i];
    const { psnrDb, ssim } = computeFramePsnrAndSsim(fA.rgba, fB.rgba, fA.width, fA.height);
    pairFrameMetrics.push({ frameIndex: fA.index, pairPsnrDb: psnrDb, pairSsim: ssim });
    sumPairPsnr += psnrDb;
    sumPairSsim += ssim;
  }

  return {
    deltaPsnrDb: meanPsnrB - meanPsnrA,
    deltaSsim: meanSsimB - meanSsimA,
    pairFrameMetrics,
    meanPairPsnrDb: sumPairPsnr / Math.max(1, count),
    meanPairSsim: sumPairSsim / Math.max(1, count),
  };
}
