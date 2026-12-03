import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Cpu,
  Play,
  Radio,
  RotateCcw,
  Sliders,
  Sparkles,
  Square,
} from 'lucide-react';
import { ParameterSlider } from '../../components/ui/ParameterSlider';
import type { AppRoute } from '../../components/layout/Navbar';
import { AnimatedMediaPipeline } from '../../components/media/AnimatedMediaPipeline';
import { AudioComparisonPanel } from '../../components/media/AudioComparisonPanel';
import { MediaUploadZone } from '../../components/media/MediaUploadZone';
import { RealMediaTradeoffPanel } from '../../components/media/RealMediaTradeoffPanel';
import { VideoComparisonPanel } from '../../components/media/VideoComparisonPanel';
import {
  decodeAudioFileInBrowser,
  decodeVideoFileInBrowser,
  validateMediaFileBasic,
} from '../../services/media/browserMediaDecoder';
import {
  executeAudioTransmissionAsync,
  executeVideoTransmissionAsync,
} from '../../services/media/mediaWorkerClient';
import {
  createDefaultAudioTransmissionConfig,
  isDigitalAudioMode,
} from '../../simulation-engine/mediaAudioDsp';
import { createDefaultVideoTransmissionConfig } from '../../simulation-engine/mediaVideoDsp';
import type {
  AudioProcessingMode,
  AudioTransmissionConfig,
  AudioTransmissionResult,
  DecodedAudioAsset,
  DecodedVideoAsset,
  MediaKind,
  UploadedMediaMetadata,
  VideoDigitalModulation,
  VideoTransmissionConfig,
  VideoTransmissionResult,
} from '../../types/mediaLab';

export interface SharedUploadedMediaState {
  mediaKind: MediaKind;
  file: File | null;
  metadata: UploadedMediaMetadata | null;
  audioAsset: DecodedAudioAsset | null;
  videoAsset: DecodedVideoAsset | null;
}

interface MediaLabViewProps {
  sharedMedia: SharedUploadedMediaState;
  onUpdateSharedMedia: (next: SharedUploadedMediaState) => void;
  onNavigate: (route: AppRoute) => void;
}

const AUDIO_MODES: Array<{
  id: AudioProcessingMode;
  label: string;
  tag: string;
  explanation: string;
}> = [
  {
    id: 'am',
    label: 'Conventional AM',
    tag: 'Analog · Envelope',
    explanation: 'Standard Amplitude Modulation (AM) uses a simple envelope detector, but spends two-thirds or more of transmit power just on the carrier wave.',
  },
  {
    id: 'dsb-sc',
    label: 'DSB-SC',
    tag: 'Analog · Coherent',
    explanation: 'Double-Sideband Suppressed-Carrier (DSB-SC) puts 100% of transmit power into the message, but the receiver must lock onto the exact carrier phase.',
  },
  {
    id: 'ssb-usb',
    label: 'SSB-USB',
    tag: 'Analog · Half BW',
    explanation: 'Single-Sideband Upper Sideband (SSB-USB) cuts radio bandwidth in half while keeping 100% of transmit power in the signal.',
  },
  {
    id: 'fm',
    label: 'FM (Angle)',
    tag: 'Analog · Wideband',
    explanation: 'Frequency Modulation (FM) uses extra radio bandwidth so it can push down background channel noise much better.',
  },
  {
    id: 'pm',
    label: 'PM (Angle)',
    tag: 'Analog · Phase',
    explanation: 'Phase Modulation (PM) changes the carrier phase directly in proportion to the audio waveform.',
  },
  {
    id: 'digital-bpsk',
    label: 'PCM + BPSK',
    tag: 'Digital · 1 bit/sym',
    explanation: 'Pulse-Code Modulation (PCM) with Binary Phase Shift Keying (BPSK) sends 1 bit per symbol using ±1 levels for maximum protection against noise.',
  },
  {
    id: 'digital-qpsk',
    label: 'PCM + QPSK',
    tag: 'Digital · 2 bits/sym',
    explanation: 'Quadrature Phase Shift Keying (QPSK) sends 2 bits per symbol, doubling data speed over BPSK with nearly the same bit-error protection.',
  },
  {
    id: 'digital-16qam',
    label: 'PCM + 16-QAM',
    tag: 'Digital · 4 bits/sym',
    explanation: '16-QAM (Quadrature Amplitude Modulation) sends 4 bits per symbol to save bandwidth, but needs a cleaner channel to avoid audio glitches.',
  },
];

const VIDEO_MODULATIONS: Array<{
  id: VideoDigitalModulation;
  label: string;
  detail: string;
}> = [
  { id: 'bpsk', label: 'BPSK (1 bit/sym)', detail: 'Strongest noise protection · Uses widest symbol bandwidth' },
  { id: 'qpsk', label: 'QPSK (2 bits/sym)', detail: 'Good balance of speed and reliability for video streaming' },
  { id: '16qam', label: '16-QAM (4 bits/sym)', detail: 'Fastest bit packing · Needs at least ~15 dB channel SNR' },
];

export function MediaLabView({
  sharedMedia,
  onUpdateSharedMedia,
  onNavigate,
}: MediaLabViewProps) {
  const [maxSizeMb, setMaxSizeMb] = useState<number>(25);
  const [isDecoding, setIsDecoding] = useState(false);
  const [decodeProgressPct, setDecodeProgressPct] = useState(0);
  const [decodeStatusText, setDecodeStatusText] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [audioConfig, setAudioConfig] = useState<AudioTransmissionConfig>(() =>
    createDefaultAudioTransmissionConfig()
  );
  const [videoConfig, setVideoConfig] = useState<VideoTransmissionConfig>(() =>
    createDefaultVideoTransmissionConfig()
  );

  const [isRunningSim, setIsRunningSim] = useState(false);
  const [simProgressPct, setSimProgressPct] = useState(0);
  const [simProgressLabel, setSimProgressLabel] = useState('');

  const [audioResult, setAudioResult] = useState<AudioTransmissionResult | null>(null);
  const [videoResult, setVideoResult] = useState<VideoTransmissionResult | null>(null);

  const decodeAbortRef = useRef<AbortController | null>(null);
  const simAbortRef = useRef<AbortController | null>(null);

  // Cancel any in-flight work if view unmounts
  useEffect(() => {
    return () => {
      decodeAbortRef.current?.abort();
      simAbortRef.current?.abort();
    };
  }, []);

  const { mediaKind, file, metadata, audioAsset, videoAsset } = sharedMedia;
  const isDigitalAudio = isDigitalAudioMode(audioConfig.mode);

  const revokeOldUrl = (meta: UploadedMediaMetadata | null) => {
    if (meta?.objectUrl) {
      URL.revokeObjectURL(meta.objectUrl);
    }
  };

  const handleMediaKindChange = (nextKind: MediaKind) => {
    if (nextKind === mediaKind) return;
    setErrorMessage(null);
    setAudioResult(null);
    setVideoResult(null);
    revokeOldUrl(metadata);
    onUpdateSharedMedia({
      mediaKind: nextKind,
      file: null,
      metadata: null,
      audioAsset: null,
      videoAsset: null,
    });
  };

  const handleFileSelected = async (selectedFile: File) => {
    setErrorMessage(null);
    setAudioResult(null);
    setVideoResult(null);

    const basic = validateMediaFileBasic(selectedFile, mediaKind, maxSizeMb);
    if (!basic.ok) {
      setErrorMessage(basic.error);
      return;
    }

    decodeAbortRef.current?.abort();
    const abortCtrl = new AbortController();
    decodeAbortRef.current = abortCtrl;

    setIsDecoding(true);
    setDecodeProgressPct(8);
    setDecodeStatusText(
      mediaKind === 'audio' ? 'Decoding audio samples locally...' : 'Inspecting video stream...'
    );

    try {
      if (mediaKind === 'audio') {
        const decoded = await decodeAudioFileInBrowser(selectedFile, maxSizeMb);
        if (abortCtrl.signal.aborted) {
          URL.revokeObjectURL(decoded.metadata.objectUrl);
          return;
        }
        revokeOldUrl(metadata);
        onUpdateSharedMedia({
          mediaKind: 'audio',
          file: selectedFile,
          metadata: decoded.metadata,
          audioAsset: decoded.audio,
          videoAsset: null,
        });
      } else {
        const decoded = await decodeVideoFileInBrowser(
          selectedFile,
          maxSizeMb,
          videoConfig.fps,
          videoConfig.resolutionTier,
          (pct, msg) => {
            setDecodeProgressPct(pct);
            setDecodeStatusText(msg);
          },
          abortCtrl.signal
        );
        revokeOldUrl(metadata);
        onUpdateSharedMedia({
          mediaKind: 'video',
          file: selectedFile,
          metadata: decoded.metadata,
          audioAsset: null,
          videoAsset: decoded.video,
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to decode selected file.';
      if (msg !== 'CANCELLED') {
        setErrorMessage(msg);
      }
    } finally {
      setIsDecoding(false);
      setDecodeProgressPct(0);
      setDecodeStatusText('');
    }
  };

  const handleCancelDecoding = () => {
    decodeAbortRef.current?.abort();
    setIsDecoding(false);
    setDecodeProgressPct(0);
  };

  const handleRemoveMedia = () => {
    simAbortRef.current?.abort();
    setErrorMessage(null);
    setAudioResult(null);
    setVideoResult(null);
    revokeOldUrl(metadata);
    onUpdateSharedMedia({
      mediaKind,
      file: null,
      metadata: null,
      audioAsset: null,
      videoAsset: null,
    });
  };

  const handleRunAudioSimulation = async () => {
    if (!audioAsset) return;
    setErrorMessage(null);
    simAbortRef.current?.abort();
    const ctrl = new AbortController();
    simAbortRef.current = ctrl;

    setIsRunningSim(true);
    setSimProgressPct(5);
    setSimProgressLabel('Preparing audio baseband');

    try {
      const result = await executeAudioTransmissionAsync(
        audioAsset.samples,
        audioAsset.sampleRateHz,
        audioConfig,
        {
          signal: ctrl.signal,
          onProgress: (pct, label) => {
            setSimProgressPct(pct);
            setSimProgressLabel(label);
          },
        }
      );
      setAudioResult(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Audio simulation failed.';
      if (msg !== 'CANCELLED') setErrorMessage(msg);
    } finally {
      setIsRunningSim(false);
    }
  };

  const handleRunVideoSimulation = async () => {
    if (!videoAsset) return;
    setErrorMessage(null);
    simAbortRef.current?.abort();
    const ctrl = new AbortController();
    simAbortRef.current = ctrl;

    setIsRunningSim(true);
    setSimProgressPct(4);
    setSimProgressLabel('Preparing video frames');

    try {
      let activeVideo = videoAsset;

      // Re-extract frames cleanly if student altered resolutionTier or fps after initial decode
      const targetWidthCheck =
        videoConfig.resolutionTier === 'compact'
          ? 128
          : videoConfig.resolutionTier === 'standard'
            ? 192
            : 256;
      const fpsChanged = Math.abs(videoAsset.fps - videoConfig.fps) > 0.75;
      const tierChanged = videoAsset.analysisWidth !== targetWidthCheck;

      if (file && (fpsChanged || tierChanged)) {
        const reDecoded = await decodeVideoFileInBrowser(
          file,
          maxSizeMb,
          videoConfig.fps,
          videoConfig.resolutionTier,
          (pct, msg) => {
            setSimProgressPct(Math.round(pct * 0.3));
            setSimProgressLabel(msg);
          },
          ctrl.signal
        );
        revokeOldUrl(metadata);
        onUpdateSharedMedia({
          mediaKind: 'video',
          file,
          metadata: reDecoded.metadata,
          audioAsset: null,
          videoAsset: reDecoded.video,
        });
        activeVideo = reDecoded.video;
      }

      const result = await executeVideoTransmissionAsync(
        activeVideo.frames,
        activeVideo.audio,
        videoConfig,
        {
          signal: ctrl.signal,
          onProgress: (pct, label) => {
            setSimProgressPct(Math.max(10, pct));
            setSimProgressLabel(label);
          },
        }
      );
      setVideoResult(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Video simulation failed.';
      if (msg !== 'CANCELLED') setErrorMessage(msg);
    } finally {
      setIsRunningSim(false);
    }
  };

  const applyAudioPreset = (presetId: 'fm-hifi' | 'am-voice' | 'dsb-clean' | 'qpsk-noisy') => {
    const base = createDefaultAudioTransmissionConfig();
    if (presetId === 'fm-hifi') {
      base.mode = 'fm';
      base.basebandSampleRateHz = 12000;
      base.fmBeta = 3.2;
      base.channel.snrDb = 22;
      base.channel.bandwidthLimitEnabled = false;
    } else if (presetId === 'am-voice') {
      base.mode = 'am';
      base.amModulationIndex = 1.15;
      base.channel.bandwidthLimitEnabled = true;
      base.channel.bandwidthHz = 2800;
      base.channel.snrDb = 16;
    } else if (presetId === 'dsb-clean') {
      base.mode = 'dsb-sc';
      base.basebandSampleRateHz = 12000;
      base.channel.snrDb = 18;
      base.channel.phaseOffsetDeg = 20;
    } else {
      base.mode = 'digital-qpsk';
      base.bitsPerSample = 8;
      base.channel.snrDb = 9;
      base.channel.packetLossPct = 2;
    }
    setAudioConfig(base);
  };

  const applyVideoPreset = (presetId: 'bpsk-robust' | 'qpsk-balanced' | 'qam16-fragile') => {
    const base = createDefaultVideoTransmissionConfig();
    if (presetId === 'bpsk-robust') {
      base.modulation = 'bpsk';
      base.qualityFactor = 40;
      base.channel.snrDb = 7;
      base.channel.packetLossPct = 0;
    } else if (presetId === 'qpsk-balanced') {
      base.modulation = 'qpsk';
      base.qualityFactor = 68;
      base.channel.snrDb = 13;
      base.channel.packetLossPct = 1;
    } else {
      base.modulation = '16qam';
      base.qualityFactor = 86;
      base.channel.snrDb = 10;
      base.channel.packetLossPct = 5;
    }
    setVideoConfig(base);
  };

  const activeModeInfo = AUDIO_MODES.find((m) => m.id === audioConfig.mode);

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      {/* Header */}
      <header className="rounded-xl border border-slate-800 bg-[#0b1120] p-6 sm:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <div className="flex items-center gap-2 moged-support font-semibold text-cyan-400">
              <Radio className="h-4 w-4" aria-hidden="true" />
              <span>Real Audio &amp; Video Communication Studio</span>
            </div>
            <h1 className="mt-2 moged-page-title text-white">
              Send Real Audio &amp; Video Through Simulated Links
            </h1>
            <p className="mt-3 moged-lead text-slate-300">
              Upload your own voice, music, or short video clip (up to 30 seconds), send it through real analog or digital modulation with noise and channel errors, and hear or watch what arrives at the receiver.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('tradeoffs')}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 moged-control font-medium text-slate-200 hover:border-cyan-500/50 hover:text-white cursor-pointer self-start shrink-0"
          >
            <span>Open Trade-off Lab</span>
            <ArrowRight className="h-4 w-4 text-cyan-400" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* 1. Media Upload & Preview */}
      <MediaUploadZone
        mediaKind={mediaKind}
        onMediaKindChange={handleMediaKindChange}
        maxSizeMb={maxSizeMb}
        onMaxSizeMbChange={setMaxSizeMb}
        metadata={metadata}
        isDecoding={isDecoding}
        decodeProgressPct={decodeProgressPct}
        decodeStatusText={decodeStatusText}
        errorMessage={errorMessage}
        onDismissError={() => setErrorMessage(null)}
        onFileSelected={handleFileSelected}
        onCancelDecoding={handleCancelDecoding}
        onRemoveMedia={handleRemoveMedia}
      />

      {/* 2. Communication System Configuration + Channel Impairments */}
      <section
        className="grid gap-6 lg:grid-cols-12"
        aria-label="Communication link and channel configuration"
      >
        {/* Left: Transmitter & Modulation */}
        <div className="min-w-0 lg:col-span-6 rounded-xl border border-slate-800 bg-[#0b1120] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sliders className="h-5 w-5 text-cyan-400" aria-hidden="true" />
              <h2 className="moged-section-title text-white">
                {mediaKind === 'audio' ? '2. Audio Modulation & Coding' : '2. Video Coding & Modulation'}
              </h2>
            </div>

            <button
              type="button"
              onClick={() =>
                mediaKind === 'audio'
                  ? setAudioConfig(createDefaultAudioTransmissionConfig())
                  : setVideoConfig(createDefaultVideoTransmissionConfig())
              }
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md px-2.5 py-1.5 moged-support text-slate-300 hover:bg-slate-800 hover:text-cyan-300 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Reset Defaults</span>
            </button>
          </div>

          {mediaKind === 'audio' ? (
            <>
              {/* Quick Presets */}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => applyAudioPreset('am-voice')}
                  className="min-h-[38px] rounded-md border border-slate-800 bg-[#070b16] px-3 py-1.5 text-[13px] font-medium text-slate-200 hover:border-cyan-500/50 cursor-pointer"
                >
                  Preset: Over-Modulated AM
                </button>
                <button
                  type="button"
                  onClick={() => applyAudioPreset('dsb-clean')}
                  className="min-h-[38px] rounded-md border border-slate-800 bg-[#070b16] px-3 py-1.5 text-[13px] font-medium text-slate-200 hover:border-cyan-500/50 cursor-pointer"
                >
                  Preset: DSB-SC + 20° Phase Error
                </button>
                <button
                  type="button"
                  onClick={() => applyAudioPreset('fm-hifi')}
                  className="min-h-[38px] rounded-md border border-slate-800 bg-[#070b16] px-3 py-1.5 text-[13px] font-medium text-slate-200 hover:border-cyan-500/50 cursor-pointer"
                >
                  Preset: Wideband FM
                </button>
                <button
                  type="button"
                  onClick={() => applyAudioPreset('qpsk-noisy')}
                  className="min-h-[38px] rounded-md border border-slate-800 bg-[#070b16] px-3 py-1.5 text-[13px] font-medium text-slate-200 hover:border-cyan-500/50 cursor-pointer"
                >
                  Preset: Noisy Digital QPSK
                </button>
              </div>

              {/* Audio Scheme Selector */}
              <div className="grid gap-2.5 sm:grid-cols-2">
                {AUDIO_MODES.map((m) => {
                  const selected = audioConfig.mode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setAudioConfig((prev) => ({ ...prev, mode: m.id }))}
                      className={`min-h-[50px] rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                        selected
                          ? 'border-cyan-500/70 bg-cyan-500/10 text-white'
                          : 'border-slate-800 bg-[#070b16] text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[14px] font-semibold">
                        <span>{m.label}</span>
                        <span className="font-mono text-[12px] text-cyan-400">{m.tag}</span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {activeModeInfo && (
                <p className="rounded-lg border border-slate-800 bg-[#070b16] p-3.5 moged-support text-slate-300">
                  {activeModeInfo.explanation}
                </p>
              )}

              {/* Mode-Specific Parameters */}
              <div className="space-y-4 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800/75 bg-[#060913]/55 p-3">
                  <label htmlFor="audio-sample-rate" className="moged-control font-medium text-slate-200">
                    Audio Sample Rate
                  </label>
                  <select
                    id="audio-sample-rate"
                    value={audioConfig.basebandSampleRateHz}
                    onChange={(e) =>
                      setAudioConfig((prev) => ({
                        ...prev,
                        basebandSampleRateHz: Number(e.target.value) as 8000 | 12000 | 16000,
                      }))
                    }
                    className="min-h-[40px] rounded-md border border-slate-700 bg-[#070b16] px-3 py-1.5 font-mono text-[14px] text-cyan-300 cursor-pointer"
                  >
                    <option value={8000}>8,000 Hz (Phone Speech)</option>
                    <option value={12000}>12,000 Hz (Clear Voice)</option>
                    <option value={16000}>16,000 Hz (Wide Audio)</option>
                  </select>
                </div>

                {audioConfig.mode === 'am' && (
                  <ParameterSlider
                    label="AM Modulation Index (μ)"
                    value={audioConfig.amModulationIndex}
                    displayValue={`${audioConfig.amModulationIndex.toFixed(2)}${audioConfig.amModulationIndex > 1.0 ? ' (Over-Mod!)' : ''}`}
                    min={0.2}
                    max={1.4}
                    step={0.05}
                    defaultValue={0.85}
                    accent={audioConfig.amModulationIndex > 1.0 ? 'amber' : 'cyan'}
                    description="Controls how deeply the audio message changes the carrier amplitude."
                    higherEffect="Stronger message power, but going above 1.0 causes envelope distortion."
                    lowerEffect="Safe envelope detection, but wastes more power on the carrier wave."
                    onChange={(v) =>
                      setAudioConfig((prev) => ({ ...prev, amModulationIndex: v }))
                    }
                  />
                )}

                {audioConfig.mode === 'fm' && (
                  <ParameterSlider
                    label="FM Modulation Index (β)"
                    value={audioConfig.fmBeta}
                    displayValue={audioConfig.fmBeta.toFixed(1)}
                    min={0.5}
                    max={5.0}
                    step={0.1}
                    defaultValue={2.5}
                    description="Sets how wide the carrier frequency swings with audio loudness."
                    higherEffect="Stronger noise protection, but requires more radio bandwidth."
                    lowerEffect="Uses narrower bandwidth, with less noise suppression."
                    onChange={(v) => setAudioConfig((prev) => ({ ...prev, fmBeta: v }))}
                  />
                )}

                {audioConfig.mode === 'pm' && (
                  <ParameterSlider
                    label="PM Peak Phase Deviation (Δφ)"
                    value={audioConfig.pmDeviationRad}
                    displayValue={`${audioConfig.pmDeviationRad.toFixed(2)} rad`}
                    unit="rad"
                    min={0.4}
                    max={3.5}
                    step={0.1}
                    defaultValue={1.8}
                    description="Maximum carrier phase shift caused by the audio signal peaks."
                    higherEffect="Better protection against channel noise, using wider bandwidth."
                    lowerEffect="Smaller phase swing and narrower spectrum."
                    onChange={(v) =>
                      setAudioConfig((prev) => ({ ...prev, pmDeviationRad: v }))
                    }
                  />
                )}

                {isDigitalAudio && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800/75 bg-[#060913]/55 p-3">
                    <label htmlFor="pcm-bits-select" className="moged-control font-medium text-slate-200">
                      PCM Bits per Sample
                    </label>
                    <select
                      id="pcm-bits-select"
                      value={audioConfig.bitsPerSample}
                      onChange={(e) =>
                        setAudioConfig((prev) => ({
                          ...prev,
                          bitsPerSample: Number(e.target.value) as 4 | 6 | 8,
                        }))
                      }
                      className="min-h-[40px] rounded-md border border-slate-700 bg-[#070b16] px-3 py-1.5 font-mono text-[14px] text-cyan-300 cursor-pointer"
                    >
                      <option value={4}>4 bits/sample (Rough ~26 dB SQNR)</option>
                      <option value={6}>6 bits/sample (~38 dB SQNR)</option>
                      <option value={8}>8 bits/sample (Clear ~50 dB SQNR)</option>
                    </select>
                  </div>
                )}

                <ParameterSlider
                  label="Transmitter Gain Scale"
                  value={audioConfig.txPowerScale}
                  displayValue={`${audioConfig.txPowerScale.toFixed(2)}×`}
                  unit="×"
                  min={0.5}
                  max={2.0}
                  step={0.1}
                  defaultValue={1.0}
                  description="Scales the transmitted signal amplitude before it enters the channel."
                  higherEffect="Boosts transmitted signal strength above channel noise."
                  lowerEffect="Weakens the signal so background noise becomes easier to hear."
                  onChange={(v) =>
                    setAudioConfig((prev) => ({ ...prev, txPowerScale: v }))
                  }
                />
              </div>
            </>
          ) : (
            /* Video Source Coding & Digital Modulation Controls */
            <>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => applyVideoPreset('bpsk-robust')}
                  className="min-h-[38px] rounded-md border border-slate-800 bg-[#070b16] px-3 py-1.5 text-[13px] font-medium text-slate-200 hover:border-cyan-500/50 cursor-pointer"
                >
                  Preset: Robust BPSK Link
                </button>
                <button
                  type="button"
                  onClick={() => applyVideoPreset('qpsk-balanced')}
                  className="min-h-[38px] rounded-md border border-slate-800 bg-[#070b16] px-3 py-1.5 text-[13px] font-medium text-slate-200 hover:border-cyan-500/50 cursor-pointer"
                >
                  Preset: Balanced QPSK
                </button>
                <button
                  type="button"
                  onClick={() => applyVideoPreset('qam16-fragile')}
                  className="min-h-[38px] rounded-md border border-slate-800 bg-[#070b16] px-3 py-1.5 text-[13px] font-medium text-slate-200 hover:border-cyan-500/50 cursor-pointer"
                >
                  Preset: Fragile 16-QAM Stream
                </button>
              </div>

              <div className="rounded-lg border border-slate-800 bg-[#070b16] p-3.5 moged-support text-slate-300">
                Video clips are compressed using 8×8 YCbCr 2D Discrete Cosine Transform (2D-DCT) blocks, grouped into row packets, and sent with digital constellations (analog AM/FM audio modes cannot carry high-rate digital video packets).
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                {VIDEO_MODULATIONS.map((vm) => {
                  const selected = videoConfig.modulation === vm.id;
                  return (
                    <button
                      key={vm.id}
                      type="button"
                      onClick={() => setVideoConfig((prev) => ({ ...prev, modulation: vm.id }))}
                      className={`min-h-[82px] rounded-lg border p-3.5 text-left transition-colors cursor-pointer ${
                        selected
                          ? 'border-cyan-500/70 bg-cyan-500/10 text-white'
                          : 'border-slate-800 bg-[#070b16] text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <div className="text-[14px] font-semibold text-cyan-300">{vm.label}</div>
                      <div className="mt-1 text-[13px] leading-snug text-slate-300">{vm.detail}</div>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-4 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800/75 bg-[#060913]/55 p-3">
                  <label htmlFor="video-res-tier" className="moged-control font-medium text-slate-200">
                    Processing Resolution
                  </label>
                  <select
                    id="video-res-tier"
                    value={videoConfig.resolutionTier}
                    onChange={(e) =>
                      setVideoConfig((prev) => ({
                        ...prev,
                        resolutionTier: e.target.value as VideoTransmissionConfig['resolutionTier'],
                      }))
                    }
                    className="min-h-[40px] rounded-md border border-slate-700 bg-[#070b16] px-3 py-1.5 font-mono text-[14px] text-cyan-300 cursor-pointer"
                  >
                    <option value="compact">Compact (128px wide · Fast)</option>
                    <option value="standard">Standard (192px wide)</option>
                    <option value="detailed">Detailed (256px wide)</option>
                  </select>
                </div>

                <ParameterSlider
                  label="Sample Frame Rate"
                  value={videoConfig.fps}
                  displayValue={`${videoConfig.fps} fps`}
                  unit="fps"
                  min={1}
                  max={10}
                  step={1}
                  defaultValue={5}
                  description="How many video frames per second are sampled and transmitted."
                  higherEffect="Smoother motion, but sends more packets per second."
                  lowerEffect="Faster browser simulation with fewer frames."
                  onChange={(v) => setVideoConfig((prev) => ({ ...prev, fps: v }))}
                />

                <ParameterSlider
                  label="Compression Quality Factor (Q)"
                  value={videoConfig.qualityFactor}
                  displayValue={`Q = ${videoConfig.qualityFactor}`}
                  min={15}
                  max={95}
                  step={5}
                  defaultValue={65}
                  description="Sets how finely the 2D-DCT encoder keeps image detail."
                  higherEffect="Sharper picture detail, but creates a larger bitstream."
                  lowerEffect="Smaller bitstream, with visible compression blocks."
                  onChange={(v) => setVideoConfig((prev) => ({ ...prev, qualityFactor: v }))}
                />
              </div>
            </>
          )}
        </div>

        {/* Right: Channel Impairments + Run Simulation */}
        <div className="min-w-0 lg:col-span-6 rounded-xl border border-slate-800 bg-[#0b1120] p-5 sm:p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Cpu className="h-5 w-5 text-amber-400" aria-hidden="true" />
              <h2 className="moged-section-title text-white">
                3. Channel Noise &amp; Link Problems
              </h2>
            </div>

            {mediaKind === 'audio' ? (
              <div className="space-y-4">
                {/* SNR */}
                <div className="rounded-lg border border-slate-800/75 bg-[#060913]/55 p-3 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <label className="inline-flex min-h-[36px] items-center gap-2.5 moged-control font-medium text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={audioConfig.channel.awgnEnabled}
                        onChange={(e) =>
                          setAudioConfig((prev) => ({
                            ...prev,
                            channel: { ...prev.channel, awgnEnabled: e.target.checked },
                          }))
                        }
                        className="h-4 w-4 accent-cyan-400"
                      />
                      <span>Add Background Noise (AWGN Channel)</span>
                    </label>
                    <span className="font-mono text-[15px] font-semibold text-cyan-300">
                      {audioConfig.channel.awgnEnabled
                        ? `${audioConfig.channel.snrDb.toFixed(1)} dB`
                        : 'Noise Off'}
                    </span>
                  </div>
                  {audioConfig.channel.awgnEnabled && (
                    <ParameterSlider
                      label="Signal-to-Noise Ratio (SNR)"
                      value={audioConfig.channel.snrDb}
                      displayValue={`${audioConfig.channel.snrDb.toFixed(1)} dB`}
                      unit="dB"
                      min={0}
                      max={35}
                      step={0.5}
                      defaultValue={18}
                      compact
                      description="Strength of the signal compared to random Gaussian channel noise."
                      higherEffect="Cleaner audio with less hiss or fewer bit errors."
                      lowerEffect="Stronger hiss or frequent digital bit glitches."
                      onChange={(v) =>
                        setAudioConfig((prev) => ({
                          ...prev,
                          channel: { ...prev.channel, snrDb: v },
                        }))
                      }
                    />
                  )}
                </div>

                {/* Analog Bandwidth Limit */}
                {!isDigitalAudio && (
                  <div className="rounded-lg border border-slate-800/75 bg-[#060913]/55 p-3 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <label className="inline-flex min-h-[36px] items-center gap-2.5 moged-control font-medium text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={audioConfig.channel.bandwidthLimitEnabled}
                          onChange={(e) =>
                            setAudioConfig((prev) => ({
                              ...prev,
                              channel: { ...prev.channel, bandwidthLimitEnabled: e.target.checked },
                            }))
                          }
                          className="h-4 w-4 accent-cyan-400"
                        />
                        <span>Limit Channel Frequency Width</span>
                      </label>
                      <span className="font-mono text-[15px] font-semibold text-white">
                        {audioConfig.channel.bandwidthLimitEnabled
                          ? `${audioConfig.channel.bandwidthHz} Hz`
                          : 'Unrestricted'}
                      </span>
                    </div>
                    {audioConfig.channel.bandwidthLimitEnabled && (
                      <ParameterSlider
                        label="Passband Cutoff Frequency"
                        value={audioConfig.channel.bandwidthHz}
                        displayValue={`${audioConfig.channel.bandwidthHz} Hz`}
                        unit="Hz"
                        min={600}
                        max={7500}
                        step={100}
                        defaultValue={3400}
                        compact
                        description="Removes audio frequencies above this cutoff to model a narrow channel."
                        higherEffect="Preserves crisp speech consonants and high musical notes."
                        lowerEffect="Muffles sound like an old telephone line."
                        onChange={(v) =>
                          setAudioConfig((prev) => ({
                            ...prev,
                            channel: { ...prev.channel, bandwidthHz: v },
                          }))
                        }
                      />
                    )}
                  </div>
                )}

                {/* Phase Offset & Coherent Sync Error */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <ParameterSlider
                    label="Receiver Phase Offset"
                    value={audioConfig.channel.phaseOffsetDeg}
                    displayValue={`${audioConfig.channel.phaseOffsetDeg}°`}
                    unit="deg"
                    min={-90}
                    max={90}
                    step={5}
                    defaultValue={0}
                    accent="amber"
                    compact
                    description="Angle mismatch between transmitter and receiver local oscillators."
                    higherEffect="Shrinks coherent output by cos(φ); hits zero at ±90°."
                    onChange={(v) =>
                      setAudioConfig((prev) => ({
                        ...prev,
                        channel: { ...prev.channel, phaseOffsetDeg: v },
                      }))
                    }
                  />

                  {!isDigitalAudio ? (
                    <ParameterSlider
                      label="Carrier Frequency Offset"
                      value={audioConfig.channel.carrierFreqOffsetHz}
                      displayValue={`${audioConfig.channel.carrierFreqOffsetHz} Hz`}
                      unit="Hz"
                      min={0}
                      max={120}
                      step={5}
                      defaultValue={0}
                      accent="amber"
                      compact
                      description="Tuning drift between transmitter and receiver carrier frequencies."
                      higherEffect="Creates beating volume swings or pitch shift in coherent links."
                      onChange={(v) =>
                        setAudioConfig((prev) => ({
                          ...prev,
                          channel: { ...prev.channel, carrierFreqOffsetHz: v },
                        }))
                      }
                    />
                  ) : (
                    <ParameterSlider
                      label="Lost Packet Rate"
                      value={audioConfig.channel.packetLossPct}
                      displayValue={`${audioConfig.channel.packetLossPct}%`}
                      unit="%"
                      min={0}
                      max={25}
                      step={1}
                      defaultValue={0}
                      accent="amber"
                      compact
                      description="Percentage of digital audio packets dropped in the channel."
                      higherEffect="Causes noticeable brief gaps or repeated audio frames."
                      onChange={(v) =>
                        setAudioConfig((prev) => ({
                          ...prev,
                          channel: { ...prev.channel, packetLossPct: v },
                        }))
                      }
                    />
                  )}
                </div>

                {/* Attenuation & Multipath */}
                <div className="grid gap-4 sm:grid-cols-2 pt-1">
                  <ParameterSlider
                    label="Path Signal Loss"
                    value={audioConfig.channel.attenuationDb}
                    displayValue={`${audioConfig.channel.attenuationDb} dB`}
                    unit="dB"
                    min={0}
                    max={18}
                    step={1}
                    defaultValue={0}
                    compact
                    description="Signal weakening over distance before reaching the receiver."
                    higherEffect="Lowers signal level relative to fixed receiver noise."
                    onChange={(v) =>
                      setAudioConfig((prev) => ({
                        ...prev,
                        channel: { ...prev.channel, attenuationDb: v },
                      }))
                    }
                  />

                  <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#070b16] px-4 py-3">
                    <label className="inline-flex min-h-[36px] items-center gap-2.5 moged-control font-medium text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={audioConfig.channel.multipathEnabled}
                        onChange={(e) =>
                          setAudioConfig((prev) => ({
                            ...prev,
                            channel: { ...prev.channel, multipathEnabled: e.target.checked },
                          }))
                        }
                        className="h-4 w-4 accent-cyan-400"
                      />
                      <span>Add Multipath Echo ({audioConfig.channel.multipathDelayMs} ms)</span>
                    </label>
                  </div>
                </div>
              </div>
            ) : (
              /* Video Channel Impairments */
              <div className="space-y-4">
                <div className="rounded-lg border border-slate-800/75 bg-[#060913]/55 p-3 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <label className="inline-flex min-h-[36px] items-center gap-2.5 moged-control font-medium text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={videoConfig.channel.awgnEnabled}
                        onChange={(e) =>
                          setVideoConfig((prev) => ({
                            ...prev,
                            channel: { ...prev.channel, awgnEnabled: e.target.checked },
                          }))
                        }
                        className="h-4 w-4 accent-cyan-400"
                      />
                      <span>Add Background Noise (AWGN Channel)</span>
                    </label>
                    <span className="font-mono text-[15px] font-semibold text-cyan-300">
                      {videoConfig.channel.awgnEnabled
                        ? `${videoConfig.channel.snrDb.toFixed(1)} dB`
                        : 'Noise Off'}
                    </span>
                  </div>
                  {videoConfig.channel.awgnEnabled && (
                    <ParameterSlider
                      label="Signal-to-Noise Ratio (SNR)"
                      value={videoConfig.channel.snrDb}
                      displayValue={`${videoConfig.channel.snrDb.toFixed(1)} dB`}
                      unit="dB"
                      min={0}
                      max={26}
                      step={0.5}
                      defaultValue={14}
                      compact
                      description="Channel signal strength compared to random Gaussian noise."
                      higherEffect="Fewer bit errors so video frames stay sharp."
                      lowerEffect="More bit flips that scramble 8×8 compression blocks."
                      onChange={(v) =>
                        setVideoConfig((prev) => ({
                          ...prev,
                          channel: { ...prev.channel, snrDb: v },
                        }))
                      }
                    />
                  )}
                </div>

                <ParameterSlider
                  label="Dropped Video Packets (%)"
                  value={videoConfig.channel.packetLossPct}
                  displayValue={`${videoConfig.channel.packetLossPct}%`}
                  unit="%"
                  min={0}
                  max={30}
                  step={1}
                  defaultValue={1}
                  accent="amber"
                  description="Share of frame row packets lost during wireless transmission."
                  higherEffect="Forces the decoder to freeze or copy more missing frame slices."
                  lowerEffect="Smoother motion with fewer missing picture rows."
                  onChange={(v) =>
                    setVideoConfig((prev) => ({
                      ...prev,
                      channel: { ...prev.channel, packetLossPct: v },
                    }))
                  }
                />

                <div className="grid gap-4 sm:grid-cols-2">
                  <ParameterSlider
                    label="Carrier Phase Offset"
                    value={videoConfig.channel.phaseOffsetDeg}
                    displayValue={`${videoConfig.channel.phaseOffsetDeg}°`}
                    unit="deg"
                    min={-45}
                    max={45}
                    step={5}
                    defaultValue={0}
                    accent="amber"
                    compact
                    description="Phase tilt on received QPSK/16-QAM constellation symbols."
                    higherEffect="Rotates symbols toward neighbor boundaries, raising bit errors."
                    onChange={(v) =>
                      setVideoConfig((prev) => ({
                        ...prev,
                        channel: { ...prev.channel, phaseOffsetDeg: v },
                      }))
                    }
                  />

                  <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#070b16] px-4 py-3">
                    <label className="inline-flex min-h-[36px] items-center gap-2.5 moged-control font-medium text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={videoConfig.channel.multipathEnabled}
                        onChange={(e) =>
                          setVideoConfig((prev) => ({
                            ...prev,
                            channel: { ...prev.channel, multipathEnabled: e.target.checked },
                          }))
                        }
                        className="h-4 w-4 accent-cyan-400"
                      />
                      <span>Inter-Symbol Interference (ISI)</span>
                    </label>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Transmit & Demodulate Action Bar */}
          <div className="border-t border-slate-800 pt-4 space-y-3">
            {isRunningSim && (
              <div className="space-y-1.5">
                <div className="flex justify-between moged-support text-cyan-300">
                  <span>{simProgressLabel || 'Running simulation...'}</span>
                  <span className="font-mono">{simProgressPct}%</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-cyan-400 transition-all duration-150"
                    style={{ width: `${Math.min(100, Math.max(5, simProgressPct))}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              {!(audioAsset || videoAsset) ? (
                <div className="flex items-center gap-2 moged-support text-amber-300">
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Upload {mediaKind === 'audio' ? 'an audio file' : 'a video clip'} above to start.</span>
                </div>
              ) : (
                <div className="moged-support text-slate-400">
                  Ready to process locally in a background Web Worker
                </div>
              )}

              <div className="flex items-center gap-2">
                {isRunningSim ? (
                  <button
                    type="button"
                    onClick={() => simAbortRef.current?.abort()}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-rose-500/50 bg-rose-950/40 px-5 py-2.5 moged-control font-semibold text-rose-200 hover:bg-rose-900/50 cursor-pointer"
                  >
                    <Square className="h-4 w-4" aria-hidden="true" />
                    <span>Cancel Simulation</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={mediaKind === 'audio' ? !audioAsset : !videoAsset}
                    onClick={mediaKind === 'audio' ? handleRunAudioSimulation : handleRunVideoSimulation}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-cyan-500 px-6 py-2.5 moged-control font-semibold text-slate-950 transition-colors hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                  >
                    <Play className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {mediaKind === 'audio'
                        ? 'Send & Recover Audio'
                        : 'Encode, Send & Decode Video'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Animated End-to-End Signal Flow */}
      <AnimatedMediaPipeline
        kind={mediaKind}
        audioStages={mediaKind === 'audio' ? audioResult?.stages : undefined}
        videoStages={mediaKind === 'video' ? videoResult?.stages : undefined}
        isRunning={isRunningSim}
        activeProgressPct={simProgressPct}
        activeProgressLabel={simProgressLabel}
      />

      {/* 4. Original vs Recovered Media Evaluation */}
      {mediaKind === 'audio' && audioResult && <AudioComparisonPanel result={audioResult} />}
      {mediaKind === 'video' && videoResult && <VideoComparisonPanel result={videoResult} />}

      {/* 5. Controlled Real-Media Trade-off Experiments (A-E) */}
      <RealMediaTradeoffPanel
        audioAsset={audioAsset}
        videoAsset={videoAsset}
        activeMediaKind={mediaKind}
      />

      {/* Quick Educational Footer Note */}
      <div className="rounded-xl border border-slate-800 bg-[#0b1120] p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5 moged-support text-slate-300">
          <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-cyan-400" aria-hidden="true" />
          <span>
            Want to compare your uploaded clip inside the broader Trade-off Lab? Your loaded media stays ready while you switch pages.
          </span>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('tradeoffs')}
          className="inline-flex min-h-[40px] items-center gap-2 moged-control font-semibold text-cyan-400 hover:text-cyan-300 whitespace-nowrap shrink-0 cursor-pointer self-start"
        >
          <span>Open Trade-off Lab</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </main>
  );
}
