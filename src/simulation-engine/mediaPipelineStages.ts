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
  normalizeAudioPeak,
  resampleLinear,
  runAnalogAudioTransmission,
} from './mediaAudioDsp';
import {
  computeAnalogVideoLinkParams,
  computeFramePsnrAndSsim,
  rasterScanAndBandlimitFrame,
  reconstructAnalogVideoFrame,
  transmitAnalogVideoFrameThroughChannel,
} from './mediaVideoDsp';
import { createSeededRng } from './signals';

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
    a.multipathGain === b.multipathGain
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

  if (
    prev.carrierFrequencyHz !== next.carrierFrequencyHz ||
    prev.amModulationIndex !== next.amModulationIndex ||
    prev.fmBeta !== next.fmBeta ||
    prev.pmDeviationRad !== next.pmDeviationRad ||
    prev.txPowerScale !== next.txPowerScale
  ) {
    return 1;
  }

  if (!channelConfigEqual(prev.channel, next.channel)) {
    return 2;
  }

  if (prev.receiverAgcEnabled !== next.receiverAgcEnabled) {
    return 3;
  }

  return null;
}

/**
 * Determines the earliest analog video pipeline stage (0..3) invalidated by a parameter edit.
 */
export function getEarliestInvalidatedVideoStage(
  prev: VideoTransmissionConfig,
  next: VideoTransmissionConfig
): MediaStageIndex | null {
  if (
    prev.fps !== next.fps ||
    prev.resolutionTier !== next.resolutionTier ||
    prev.audioModulation !== next.audioModulation
  ) {
    return 0;
  }

  if (
    prev.videoBandwidthMhz !== next.videoBandwidthMhz ||
    prev.preEmphasisEnabled !== next.preEmphasisEnabled ||
    prev.txPowerScale !== next.txPowerScale
  ) {
    return 1;
  }

  if (
    prev.modulation !== next.modulation ||
    prev.fmDeviationMhz !== next.fmDeviationMhz ||
    prev.syncLockStrength !== next.syncLockStrength ||
    prev.rfCarrierMhzLabel !== next.rfCarrierMhzLabel ||
    !channelConfigEqual(prev.channel, next.channel)
  ) {
    return 2;
  }

  return null;
}

/**
 * Executes a single sequential stage (0..3) of the Analog Audio pipeline,
 * explicitly consuming the intermediate waveform buffer from the preceding stage.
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

  if (shouldCancel?.()) throw new Error('CANCELLED');

  if (stageIndex === 0) {
    onProgress?.(20, 'Stage 1/4: Conditioning baseband audio message m(t)');
    const maxAudioSec = 30;
    const clippedInput = rawSamples.subarray(
      0,
      Math.min(rawSamples.length, Math.floor(maxAudioSec * inputRateHz))
    );
    const fsBase = config.basebandSampleRateHz;
    const resampled = normalizeAudioPeak(
      resampleLinear(clippedInput, inputRateHz, fsBase),
      0.9
    );
    const baseCutoff = Math.min(
      fsBase * 0.44,
      config.channel.bandwidthLimitEnabled ? config.channel.bandwidthHz : fsBase * 0.44
    );
    const sourceMessage = applyBlockBandFilter(resampled, fsBase, 0, baseCutoff);

    const upsampleFactor = config.mode === 'fm' || config.mode === 'pm' ? 8 : 4;
    const fsRf = fsBase * upsampleFactor;
    const safeFc = Math.min(fsRf * 0.28, Math.max(fsBase * 0.9, config.carrierFrequencyHz));
    const ac = Math.max(0.2, config.txPowerScale);
    const fmPeakFreqDevHz = Math.min(safeFc * 0.45, config.fmBeta * Math.min(2000, baseCutoff));

    const ctx: AudioStageExecutionContext = {
      configSnapshot: config,
      fsBase,
      fsRf,
      safeFc,
      ac,
      baseCutoff,
      fmPeakFreqDevHz,
      originalResampled: resampled,
      sourceMessage,
    };

    const spec = computeAudioSpectrum(sourceMessage, fsBase, 256).slice(0, 96);
    const durationMs = performance.now() - t0;

    const artifact: AudioStageArtifact = {
      stageIndex: 0,
      id: 'source',
      shortTitle: 'Input Message m(t)',
      label: 'Original Baseband m(t)',
      summary: `Resampled at ${fsBase} Hz, peak-normalized to 0.90 V, and pre-filtered at ${Math.round(baseCutoff)} Hz.`,
      isPlayableAudio: true,
      audioNote: `Baseband audio preview ready at ${fsBase} Hz.`,
      sampleRateHz: fsBase,
      audioSamples: resampled,
      waveformPreview: Array.from(sourceMessage.subarray(0, Math.min(180, sourceMessage.length))),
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

  // Stage 3: Demodulate & Reconstruct Audio
  onProgress?.(92, 'Stage 4/4: Demodulating RF & reconstructing baseband audio');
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
        summary: `Conditioned at ${fsBase} Hz and peak-normalized to 0.90 V.`,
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
        summary: `Demodulated and low-pass reconstructed back to ${fsBase} Hz baseband audio.`,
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
      basebandSampleRateHz: fsBase,
      rfSampleRateHz: fsRf,
      effectiveBandwidthHz: effBw,
      txPowerW,
      carrierPowerPct,
      sidebandPowerPct,
      preDetectionSnrDb,
      outputSnrDb,
      spectralCorrelation,
      clippingPct: (clippedCount / Math.max(1, recovered.length)) * 100,
      processingTimeMs: durationMs,
    },
    assumptions: [
      `Uploaded audio conditioned at fs_base = ${fsBase} Hz and upsampled to fs_RF = ${fsRf} Hz around fc = ${Math.round(safeFc)} Hz.`,
      `Input normalized to 0.90 V peak so modulation index μ = ${config.amModulationIndex.toFixed(2)} and FM β = ${config.fmBeta.toFixed(2)} reflect real waveform dynamics.`,
      `AWGN calibrated across simulated RF channel at SNR = ${config.channel.snrDb.toFixed(1)} dB with deterministic PRNG seed = 42.`,
    ],
  };

  const artifact: AudioStageArtifact = {
    stageIndex: 3,
    id: 'demodulator',
    shortTitle: 'Recovered Audio m̂(t)',
    label: 'Recovered Audio m̂(t)',
    summary: `Demodulated (${config.mode.toUpperCase()}) and low-pass filtered back to ${fsBase} Hz playable audio.`,
    isPlayableAudio: true,
    audioNote: `Final demodulated audio ready at ${fsBase} Hz (Output SNR ${outputSnrDb.toFixed(1)} dB).`,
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
 * Executes all 4 analog audio stages sequentially and returns every intermediate stage artifact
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

/**
 * Executes a single sequential stage (0..3) of the Analog Raster-Scanned Video + Sound Subcarrier pipeline.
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
  const link = computeAnalogVideoLinkParams(config);
  const chromaSubcarrierMhz = Number((config.videoBandwidthMhz * 0.85).toFixed(2));

  if (stageIndex === 0) {
    onProgress?.(20, 'Stage 1/4: Preparing source YUV video frames & analog sound');
    let audioResampled: Float32Array | null = null;
    let audioSampleRateHz: number | null = null;
    if (audioAsset && audioAsset.samples.length > 0) {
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
      const out0 = runAudioPipelineStage(0, null, audioAsset.samples, audioAsset.sampleRateHz, audioCfg);
      audioResampled = out0.context.originalResampled;
      audioSampleRateHz = out0.context.fsBase;
    }

    const frameMetrics: VideoFrameMetric[] = frames.map((f) => ({
      frameIndex: f.index,
      timestampSec: f.timestampSec,
      psnrDb: 60,
      ssim: 1,
      scanLinesTotal: height,
      syncJitterLines: 0,
      ghostingErrorRms: 0,
    }));

    const ctx: VideoStageExecutionContext = {
      configSnapshot: config,
      width,
      height,
      effSnrDb: link.effSnrDb,
      occupiedRfBandwidthMhz: link.occupiedRfBandwidthMhz,
      carrierPowerPct: link.carrierPowerPct,
      sourceFrames: frames,
      audioResampled,
      audioSampleRateHz,
    };

    const durationMs = performance.now() - t0;
    const durationSec = Math.max(0.25, frames.length / Math.max(1, config.fps));
    const artifact: VideoStageArtifact = {
      stageIndex: 0,
      id: 'source',
      shortTitle: 'Source Frames & YUV',
      label: 'Source Frames & YUV',
      summary: `Extracted ${frames.length} RGB frames (${width}×${height} @ ${config.fps} fps) over ${durationSec.toFixed(1)} s.`,
      frames,
      frameMetrics,
      audioSamples: audioResampled,
      audioSampleRateHz,
      audioNote: audioResampled
        ? `Synchronized baseband audio track conditioned at ${audioSampleRateHz} Hz.`
        : 'Video clip contains no audio track.',
      metrics: [
        { label: 'Resolution', value: `${width}×${height}` },
        { label: 'Frame Rate', value: `${config.fps} fps` },
        { label: 'Scanlines/Frame', value: `${height}` },
      ],
      durationMs,
    };
    return { stageIndex: 0, artifact, context: ctx };
  }

  if (!prevContext) {
    throw new Error(`Cannot run video stage ${stageIndex} before upstream stages complete.`);
  }

  if (stageIndex === 1) {
    onProgress?.(45, 'Stage 2/4: Raster scanning & applying video bandwidth LPF');
    const sourceFrames = prevContext.sourceFrames;
    const scannedFrames: VideoFrameSample[] = [];
    const scannedFrameMetrics: VideoFrameMetric[] = [];

    for (let fIdx = 0; fIdx < sourceFrames.length; fIdx++) {
      if (shouldCancel?.()) throw new Error('CANCELLED');
      const orig = sourceFrames[fIdx];
      const scanned = rasterScanAndBandlimitFrame(orig, config, link);
      scannedFrames.push(scanned);
      const { psnrDb, ssim } = computeFramePsnrAndSsim(orig.rgba, scanned.rgba, width, height);
      scannedFrameMetrics.push({
        frameIndex: orig.index,
        timestampSec: orig.timestampSec,
        psnrDb,
        ssim,
        scanLinesTotal: height,
        syncJitterLines: 0,
        ghostingErrorRms: 0,
      });
    }

    const meanScanPsnr =
      scannedFrameMetrics.reduce((acc, m) => acc + m.psnrDb, 0) /
      Math.max(1, scannedFrameMetrics.length);
    const durationMs = performance.now() - t0;

    const ctx: VideoStageExecutionContext = {
      ...prevContext,
      configSnapshot: config,
      effSnrDb: link.effSnrDb,
      occupiedRfBandwidthMhz: link.occupiedRfBandwidthMhz,
      carrierPowerPct: link.carrierPowerPct,
      scannedFrames,
      scannedFrameMetrics,
    };

    const artifact: VideoStageArtifact = {
      stageIndex: 1,
      id: 'scanner',
      shortTitle: 'Raster Scan & LPF',
      label: 'Raster Scan & BW Filter',
      summary: `Horizontal scanline sweep bandlimited to ${config.videoBandwidthMhz.toFixed(1)} MHz luma (${config.preEmphasisEnabled ? 'Pre-emphasis On' : 'Flat'}).`,
      frames: scannedFrames,
      frameMetrics: scannedFrameMetrics,
      audioSamples: null,
      audioSampleRateHz: prevContext.audioSampleRateHz ?? null,
      audioNote: prevContext.audioResampled
        ? `Sound modulated onto ${config.audioModulation.toUpperCase()} RF audio subcarrier.`
        : 'No audio track.',
      metrics: [
        { label: 'Video BW', value: `${config.videoBandwidthMhz.toFixed(1)} MHz` },
        { label: 'Scan PSNR', value: `${meanScanPsnr.toFixed(2)} dB` },
        { label: 'Chroma Subcarrier', value: `${chromaSubcarrierMhz.toFixed(2)} MHz` },
      ],
      durationMs,
    };
    return { stageIndex: 1, artifact, context: ctx };
  }

  if (stageIndex === 2) {
    onProgress?.(72, `Stage 3/4: Propagating over ${config.modulation.toUpperCase()} analog RF channel`);
    const scannedFrames = prevContext.scannedFrames;
    if (!scannedFrames) {
      throw new Error('Missing raster-scanned frames from Stage 2.');
    }

    const rng = createSeededRng(2048);
    const sourceFrames = prevContext.sourceFrames;
    const channelFrames: VideoFrameSample[] = [];
    const channelFrameMetrics: VideoFrameMetric[] = [];
    let syncJitterLinesTotal = 0;

    for (let fIdx = 0; fIdx < scannedFrames.length; fIdx++) {
      if (shouldCancel?.()) throw new Error('CANCELLED');
      const orig = sourceFrames[fIdx];
      const scanned = scannedFrames[fIdx];
      const { channelFrame, syncJitterLines, ghostingErrorRms } =
        transmitAnalogVideoFrameThroughChannel(scanned, config, link, rng);

      syncJitterLinesTotal += syncJitterLines;
      channelFrames.push(channelFrame);
      const { psnrDb, ssim } = computeFramePsnrAndSsim(orig.rgba, channelFrame.rgba, width, height);
      channelFrameMetrics.push({
        frameIndex: orig.index,
        timestampSec: orig.timestampSec,
        psnrDb,
        ssim,
        scanLinesTotal: height,
        syncJitterLines,
        ghostingErrorRms,
      });
    }

    let audioRecovered: Float32Array | null = null;
    let audioOutputSnrDb: number | null = null;
    if (audioAsset && audioAsset.samples.length > 0) {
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
      audioRecovered = audioRes.recoveredSamples;
      audioOutputSnrDb = audioRes.metrics.outputSnrDb;
    }

    const totalScanLines = sourceFrames.length * height;
    const syncJitterPct = (syncJitterLinesTotal / Math.max(1, totalScanLines)) * 100;
    const meanChannelPsnr =
      channelFrameMetrics.reduce((acc, m) => acc + m.psnrDb, 0) /
      Math.max(1, channelFrameMetrics.length);
    const durationMs = performance.now() - t0;

    const ctx: VideoStageExecutionContext = {
      ...prevContext,
      configSnapshot: config,
      effSnrDb: link.effSnrDb,
      occupiedRfBandwidthMhz: link.occupiedRfBandwidthMhz,
      carrierPowerPct: link.carrierPowerPct,
      channelFrames,
      channelFrameMetrics,
      syncJitterLinesTotal,
      totalScanLines,
      audioRecovered,
      audioOutputSnrDb,
    };

    const artifact: VideoStageArtifact = {
      stageIndex: 2,
      id: 'channel',
      shortTitle: `${config.modulation.toUpperCase()} Channel`,
      label: `${config.modulation.toUpperCase()} RF Channel`,
      summary: `Raw RF channel output at eff SNR ${link.effSnrDb.toFixed(1)} dB showing snow, ghosting, and horizontal sync jitter before receiver de-emphasis.`,
      frames: channelFrames,
      frameMetrics: channelFrameMetrics,
      audioSamples: null,
      audioSampleRateHz: prevContext.audioSampleRateHz ?? null,
      audioNote: prevContext.audioResampled
        ? `Analog ${config.audioModulation.toUpperCase()} sound subcarrier passing through noisy RF channel.`
        : 'No audio track.',
      metrics: [
        { label: 'Occupied RF BW', value: `${link.occupiedRfBandwidthMhz.toFixed(1)} MHz` },
        { label: 'Sync Jitter', value: `${syncJitterPct.toFixed(1)}%` },
        { label: 'Raw PSNR', value: `${meanChannelPsnr.toFixed(2)} dB` },
      ],
      durationMs,
    };
    return { stageIndex: 2, artifact, context: ctx };
  }

  // Stage 3: Final Analog Demodulator & De-emphasis Reconstruction
  onProgress?.(94, 'Stage 4/4: Applying de-emphasis filter & computing PSNR/SSIM');
  const channelFrames = prevContext.channelFrames;
  const channelFrameMetrics = prevContext.channelFrameMetrics;
  if (!channelFrames || !channelFrameMetrics) {
    throw new Error('Missing noisy channel frames from Stage 3.');
  }

  const sourceFrames = prevContext.sourceFrames;
  const recoveredFrames: VideoFrameSample[] = [];
  const frameMetrics: VideoFrameMetric[] = [];
  let noisyFramesCount = 0;

  for (let fIdx = 0; fIdx < channelFrames.length; fIdx++) {
    if (shouldCancel?.()) throw new Error('CANCELLED');
    const orig = sourceFrames[fIdx];
    const recovered = reconstructAnalogVideoFrame(channelFrames[fIdx], config, link);
    recoveredFrames.push(recovered);

    const { psnrDb, ssim } = computeFramePsnrAndSsim(orig.rgba, recovered.rgba, width, height);
    const chMetric = channelFrameMetrics[fIdx];
    if (psnrDb < 26 || chMetric.syncJitterLines > 0) {
      noisyFramesCount++;
    }
    frameMetrics.push({
      frameIndex: orig.index,
      timestampSec: orig.timestampSec,
      psnrDb,
      ssim,
      scanLinesTotal: height,
      syncJitterLines: chMetric.syncJitterLines,
      ghostingErrorRms: chMetric.ghostingErrorRms,
    });
  }

  const durationSec = Math.max(0.25, sourceFrames.length / Math.max(1, config.fps));
  const meanPsnrDb =
    frameMetrics.reduce((acc, m) => acc + m.psnrDb, 0) / Math.max(1, frameMetrics.length);
  const minPsnrDb = Math.min(...frameMetrics.map((m) => m.psnrDb));
  const meanSsim =
    frameMetrics.reduce((acc, m) => acc + m.ssim, 0) / Math.max(1, frameMetrics.length);
  const totalScanLines = prevContext.totalScanLines ?? sourceFrames.length * height;
  const syncJitterLinesTotal = prevContext.syncJitterLinesTotal ?? 0;
  const syncJitterPct = (syncJitterLinesTotal / Math.max(1, totalScanLines)) * 100;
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
        label: 'Source Frames & YUV',
        summary: `Extracted ${sourceFrames.length} RGB frames (${width}×${height} @ ${config.fps} fps) over ${durationSec.toFixed(1)} s.`,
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
    ],
    metrics: {
      modulation: config.modulation,
      resolutionWidth: width,
      resolutionHeight: height,
      fps: config.fps,
      frameCount: sourceFrames.length,
      videoBandwidthMhz: config.videoBandwidthMhz,
      occupiedRfBandwidthMhz: link.occupiedRfBandwidthMhz,
      chromaSubcarrierMhz,
      carrierPowerPct: link.carrierPowerPct,
      syncJitterPct,
      meanPsnrDb,
      minPsnrDb,
      meanSsim,
      noisyFramesCount,
      audioOutputSnrDb: prevContext.audioOutputSnrDb ?? null,
      processingTimeMs: durationMs,
    },
    assumptions: [
      `Frames scanned line-by-line into continuous ITU-R BT.601 luminance Y(x) (${config.videoBandwidthMhz.toFixed(1)} MHz LPF) and chrominance U/V(x) scanline waveforms.`,
      `Transmitted via analog ${config.modulation.toUpperCase()} over ${link.occupiedRfBandwidthMhz.toFixed(1)} MHz RF passband around ${config.rfCarrierMhzLabel.toFixed(2)} MHz (eff SNR ${link.effSnrDb.toFixed(1)} dB).`,
      `Receiver applies ${config.preEmphasisEnabled ? 'de-emphasis snow filtering' : 'baseband scanline LPF'} and measures per-frame PSNR and SSIM against original frames.`,
    ],
  };

  const artifact: VideoStageArtifact = {
    stageIndex: 3,
    id: 'receiver',
    shortTitle: 'Demodulated Video',
    label: 'Demodulator & De-emphasis',
    summary: `Reconstructed ${recoveredFrames.length} frames via analog detection and ${config.preEmphasisEnabled ? 'de-emphasis LPF' : 'scanline LPF'}.`,
    frames: recoveredFrames,
    frameMetrics,
    audioSamples: prevContext.audioRecovered ?? null,
    audioSampleRateHz: prevContext.audioSampleRateHz ?? null,
    audioNote: prevContext.audioRecovered
      ? `Demodulated ${config.audioModulation.toUpperCase()} sound subcarrier ready (Output SNR ${prevContext.audioOutputSnrDb?.toFixed(1) ?? '—'} dB).`
      : 'No audio track.',
    metrics: [
      { label: 'Mean PSNR', value: `${meanPsnrDb.toFixed(2)} dB` },
      { label: 'Mean SSIM', value: meanSsim.toFixed(3) },
      { label: 'Noisy Frames', value: `${noisyFramesCount}/${sourceFrames.length}` },
    ],
    durationMs,
  };

  onProgress?.(100, 'Analog video reconstruction complete');
  return {
    stageIndex: 3,
    artifact,
    context: { ...prevContext, result: finalResult },
    finalResult,
  };
}

/**
 * Executes all 4 analog video stages sequentially using the modular stage runners.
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
