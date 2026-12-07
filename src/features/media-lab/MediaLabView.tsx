import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Cpu,
  Play,
  Radio,
  RotateCcw,
  Sliders,
  Sparkles,
  Square,
} from 'lucide-react';
import type { AppRoute } from '../../components/layout/Navbar';
import { AnimatedMediaPipeline } from '../../components/media/AnimatedMediaPipeline';
import { AudioComparisonPanel } from '../../components/media/AudioComparisonPanel';
import { MediaUploadZone } from '../../components/media/MediaUploadZone';
import { ProcessExplanationPanel } from '../../components/media/ProcessExplanationPanel';
import { RealMediaTradeoffPanel } from '../../components/media/RealMediaTradeoffPanel';
import { VideoComparisonPanel } from '../../components/media/VideoComparisonPanel';
import {
  getAudioProcessGuides,
  getVideoProcessGuides,
} from '../../content/mediaProcessGuides';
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
    explanation: 'Simple envelope detection, but wastes >=66% of transmitter power on the carrier.',
  },
  {
    id: 'dsb-sc',
    label: 'DSB-SC',
    tag: 'Analog · Coherent',
    explanation: '100% power efficiency in sidebands; requires phase-locked coherent receiver LO.',
  },
  {
    id: 'ssb-usb',
    label: 'SSB-USB',
    tag: 'Analog · Half BW',
    explanation: 'Cuts RF bandwidth in half (W Hz) while preserving 100% sideband power.',
  },
  {
    id: 'fm',
    label: 'FM (Angle)',
    tag: 'Analog · Wideband',
    explanation: 'Trades extra Carson bandwidth (2(β+1)W) for high-SNR noise suppression.',
  },
  {
    id: 'pm',
    label: 'PM (Angle)',
    tag: 'Analog · Phase',
    explanation: 'Modulates instantaneous phase directly in proportion to signal amplitude.',
  },
  {
    id: 'digital-bpsk',
    label: 'PCM + BPSK',
    tag: 'Digital · 1 bit/sym',
    explanation: 'Quantizes audio to PCM bits and transmits antipodal ±1 symbols for max robustness.',
  },
  {
    id: 'digital-qpsk',
    label: 'PCM + QPSK',
    tag: 'Digital · 2 bits/sym',
    explanation: 'Doubles spectral efficiency over BPSK at nearly identical per-bit noise immunity.',
  },
  {
    id: 'digital-16qam',
    label: 'PCM + 16-QAM',
    tag: 'Digital · 4 bits/sym',
    explanation: 'Cuts symbol bandwidth 4× vs BPSK, but needs higher SNR to prevent PCM bit flips.',
  },
];

const VIDEO_MODULATIONS: Array<{
  id: VideoDigitalModulation;
  label: string;
  detail: string;
}> = [
  { id: 'bpsk', label: 'BPSK (1 bit/sym)', detail: 'Maximum noise immunity · Widest symbol bandwidth' },
  { id: 'qpsk', label: 'QPSK (2 bits/sym)', detail: 'Balanced efficiency & robustness for streaming' },
  { id: '16qam', label: '16-QAM (4 bits/sym)', detail: 'High spectral efficiency · Vulnerable below ~15 dB SNR' },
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
  const [selectedPipelineStageIdx, setSelectedPipelineStageIdx] = useState<number>(0);
  const [mobileModParamsOpen, setMobileModParamsOpen] = useState<boolean>(false);
  const [mobileChannelOpen, setMobileChannelOpen] = useState<boolean>(false);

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
    setSelectedPipelineStageIdx(0);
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
  const processGuides =
    mediaKind === 'audio'
      ? getAudioProcessGuides(
          audioConfig.mode,
          audioConfig.basebandSampleRateHz,
          audioConfig.bitsPerSample
        )
      : getVideoProcessGuides(
          videoConfig.modulation,
          videoConfig.fps,
          videoConfig.qualityFactor
        );

  return (
    <main className="moged-container py-5 sm:py-10 lg:py-12 space-y-5 sm:space-y-8">
      {/* Header */}
      <header className="rounded-2xl border border-slate-200 bg-white shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] p-4 sm:p-8 lg:p-10">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <div className="flex items-center gap-2 text-xs sm:text-[15px] font-medium text-cyan-700 dark:text-cyan-400">
              <Radio className="h-4 w-4 sm:h-4.5 sm:w-4.5 shrink-0" aria-hidden="true" />
              <span>Real-World Media Input &amp; Communication Laboratory</span>
            </div>
            <h1 className="mt-1.5 sm:mt-2 font-display text-[24px] sm:text-[38px] lg:text-[42px] font-bold tracking-tight text-slate-900 dark:text-white leading-[1.15]">
              Transmit Real Audio &amp; Video Through Simulated Links
            </h1>
            <p className="mt-2 sm:mt-3.5 text-sm sm:text-[18px] leading-[1.6] sm:leading-[1.7] text-slate-600 dark:text-slate-300">
              Upload your own voice, music, or short video clip (up to 30 seconds), pass it through authentic analog or digital communication chains with noise and impairments, and hear or inspect the reconstructed result.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('tradeoffs')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 sm:px-5 py-2.5 text-sm sm:text-[15px] font-medium text-slate-700 hover:border-cyan-600/50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-cyan-500/50 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer self-start"
          >
            <span>Open Full Trade-off Lab</span>
            <ArrowRight className="h-4 w-4 text-cyan-700 dark:text-cyan-400" aria-hidden="true" />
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
        className="grid gap-4 sm:gap-6 lg:grid-cols-12"
        aria-label="Communication link and channel configuration"
      >
        {/* Left: Transmitter & Modulation */}
        <div className="min-w-0 lg:col-span-6 rounded-2xl border border-slate-200 bg-white shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] p-4 sm:p-6 lg:p-7 space-y-4 sm:space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Sliders className="h-5 w-5 text-cyan-700 dark:text-cyan-400 shrink-0" aria-hidden="true" />
              <h2 className="font-display text-lg sm:text-2xl font-bold text-slate-900 dark:text-white">
                {mediaKind === 'audio' ? '2. Audio Modulation & Coding' : '2. Video Source Coding & Modulation'}
              </h2>
            </div>

            <button
              type="button"
              onClick={() =>
                mediaKind === 'audio'
                  ? setAudioConfig(createDefaultAudioTransmissionConfig())
                  : setVideoConfig(createDefaultVideoTransmissionConfig())
              }
              className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-cyan-700 dark:text-slate-300 dark:hover:text-cyan-300 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Reset Defaults</span>
            </button>
          </div>

          {mediaKind === 'audio' ? (
            <>
              {/* Quick Presets */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 sm:flex-wrap sm:pb-0 sm:overflow-visible">
                <button
                  type="button"
                  onClick={() => applyAudioPreset('am-voice')}
                  className="min-h-[44px] sm:min-h-[40px] whitespace-nowrap shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs sm:text-sm text-slate-700 hover:border-cyan-600/50 dark:border-slate-800 dark:bg-[#070b16] dark:text-slate-200 dark:hover:border-cyan-500/50 cursor-pointer"
                >
                  Preset: Over-Modulated AM
                </button>
                <button
                  type="button"
                  onClick={() => applyAudioPreset('dsb-clean')}
                  className="min-h-[44px] sm:min-h-[40px] whitespace-nowrap shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs sm:text-sm text-slate-700 hover:border-cyan-600/50 dark:border-slate-800 dark:bg-[#070b16] dark:text-slate-200 dark:hover:border-cyan-500/50 cursor-pointer"
                >
                  Preset: Coherent DSB-SC + 20° Error
                </button>
                <button
                  type="button"
                  onClick={() => applyAudioPreset('fm-hifi')}
                  className="min-h-[44px] sm:min-h-[40px] whitespace-nowrap shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs sm:text-sm text-slate-700 hover:border-cyan-600/50 dark:border-slate-800 dark:bg-[#070b16] dark:text-slate-200 dark:hover:border-cyan-500/50 cursor-pointer"
                >
                  Preset: Wideband FM
                </button>
                <button
                  type="button"
                  onClick={() => applyAudioPreset('qpsk-noisy')}
                  className="min-h-[44px] sm:min-h-[40px] whitespace-nowrap shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs sm:text-sm text-slate-700 hover:border-cyan-600/50 dark:border-slate-800 dark:bg-[#070b16] dark:text-slate-200 dark:hover:border-cyan-500/50 cursor-pointer"
                >
                  Preset: Low-SNR Digital QPSK
                </button>
              </div>

              {/* Audio Scheme Selector */}
              <div className="flex overflow-x-auto no-scrollbar snap-x snap-mandatory gap-2.5 pb-1 sm:grid sm:grid-cols-2 sm:overflow-visible sm:pb-0">
                {AUDIO_MODES.map((m) => {
                  const selected = audioConfig.mode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setAudioConfig((prev) => ({ ...prev, mode: m.id }))}
                      className={`shrink-0 w-[205px] snap-start sm:w-auto min-w-0 min-h-[44px] rounded-xl border p-3 sm:p-3.5 text-left transition-colors cursor-pointer ${
                        selected
                          ? 'border-cyan-600/70 bg-cyan-50 text-cyan-950 dark:border-cyan-500/70 dark:bg-cyan-500/10 dark:text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-[#070b16] dark:text-slate-200 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-2 text-sm sm:text-[15px] font-semibold">
                        <span className="truncate">{m.label}</span>
                        <span className="font-mono text-[11px] sm:text-xs text-cyan-700 dark:text-cyan-400 shrink-0">{m.tag}</span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {activeModeInfo && (
                <p className="rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#070b16] p-3.5 sm:p-4 text-sm sm:text-[15px] leading-relaxed text-slate-700 dark:text-slate-200">
                  {activeModeInfo.explanation}
                </p>
              )}

              <div className="lg:hidden">
                <button
                  type="button"
                  onClick={() => setMobileModParamsOpen((o) => !o)}
                  aria-expanded={mobileModParamsOpen}
                  className="flex w-full min-h-[44px] items-center justify-between gap-2 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm font-medium text-cyan-700 dark:border-slate-700 dark:bg-[#070b16] dark:text-cyan-300 cursor-pointer"
                >
                  <span>{mobileModParamsOpen ? 'Hide Modulation Parameters' : 'Adjust Modulation Parameters & Rate'}</span>
                  {mobileModParamsOpen ? <ChevronUp className="h-4 w-4 shrink-0" /> : <ChevronDown className="h-4 w-4 shrink-0" />}
                </button>
              </div>

              {/* Mode-Specific Parameters */}
              <div className={`space-y-4 pt-1 ${mobileModParamsOpen ? 'block' : 'hidden lg:block'}`}>
                <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-4 text-sm sm:text-[15px]">
                  <label htmlFor="audio-sample-rate" className="text-slate-700 dark:text-slate-200 font-medium">
                    Baseband Processing Rate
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
                    className="w-full sm:w-auto min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-cyan-700 dark:border-slate-700 dark:bg-[#070b16] dark:text-cyan-300 cursor-pointer"
                  >
                    <option value={8000} className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">8,000 Hz (Voice Band)</option>
                    <option value={12000} className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">12,000 Hz (Wide Speech)</option>
                    <option value={16000} className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">16,000 Hz (High Fidelity)</option>
                  </select>
                </div>

                {audioConfig.mode === 'am' && (
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm sm:text-[15px]">
                      <label htmlFor="am-mu-slider" className="text-slate-700 dark:text-slate-200 font-medium">
                        AM Modulation Index (μ)
                      </label>
                      <span
                        className={`font-mono font-semibold tabular-nums ${
                          audioConfig.amModulationIndex > 1.0 ? 'text-amber-700 dark:text-amber-300' : 'text-cyan-700 dark:text-cyan-300'
                        }`}
                      >
                        {audioConfig.amModulationIndex.toFixed(2)}
                        {audioConfig.amModulationIndex > 1.0 ? ' (Over-Modulated!)' : ''}
                      </span>
                    </div>
                    <input
                      id="am-mu-slider"
                      type="range"
                      min={0.2}
                      max={1.4}
                      step={0.05}
                      value={audioConfig.amModulationIndex}
                      onChange={(e) =>
                        setAudioConfig((prev) => ({
                          ...prev,
                          amModulationIndex: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-cyan-600 dark:accent-cyan-400 cursor-pointer"
                    />
                  </div>
                )}

                {audioConfig.mode === 'fm' && (
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm sm:text-[15px]">
                      <label htmlFor="fm-beta-slider" className="text-slate-700 dark:text-slate-200 font-medium">
                        FM Modulation Index (β)
                      </label>
                      <span className="font-mono font-semibold text-cyan-700 dark:text-cyan-300 tabular-nums">
                        {audioConfig.fmBeta.toFixed(1)}
                      </span>
                    </div>
                    <input
                      id="fm-beta-slider"
                      type="range"
                      min={0.5}
                      max={5.0}
                      step={0.1}
                      value={audioConfig.fmBeta}
                      onChange={(e) =>
                        setAudioConfig((prev) => ({ ...prev, fmBeta: Number(e.target.value) }))
                      }
                      className="w-full accent-cyan-600 dark:accent-cyan-400 cursor-pointer"
                    />
                  </div>
                )}

                {audioConfig.mode === 'pm' && (
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm sm:text-[15px]">
                      <label htmlFor="pm-dev-slider" className="text-slate-700 dark:text-slate-200 font-medium">
                        PM Peak Phase Deviation (Δφ rad)
                      </label>
                      <span className="font-mono font-semibold text-cyan-700 dark:text-cyan-300 tabular-nums">
                        {audioConfig.pmDeviationRad.toFixed(2)} rad
                      </span>
                    </div>
                    <input
                      id="pm-dev-slider"
                      type="range"
                      min={0.4}
                      max={3.5}
                      step={0.1}
                      value={audioConfig.pmDeviationRad}
                      onChange={(e) =>
                        setAudioConfig((prev) => ({
                          ...prev,
                          pmDeviationRad: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-cyan-600 dark:accent-cyan-400 cursor-pointer"
                    />
                  </div>
                )}

                {isDigitalAudio && (
                  <div className="flex flex-wrap items-center justify-between gap-4 text-sm sm:text-[15px]">
                    <label htmlFor="pcm-bits-select" className="text-slate-700 dark:text-slate-200 font-medium">
                      PCM Quantization Depth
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
                      className="w-full sm:w-auto min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-cyan-700 dark:border-slate-700 dark:bg-[#070b16] dark:text-cyan-300 cursor-pointer"
                    >
                      <option value={4} className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">4 bits/sample (Coarse ~26 dB SQNR)</option>
                      <option value={6} className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">6 bits/sample (~38 dB SQNR)</option>
                      <option value={8} className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">8 bits/sample (~50 dB SQNR)</option>
                    </select>
                  </div>
                )}

                <div className="space-y-2">
                  <div className="flex justify-between text-sm sm:text-[15px]">
                    <label htmlFor="audio-tx-power" className="text-slate-700 dark:text-slate-200 font-medium">
                      Transmitter Gain Scale
                    </label>
                    <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                      {audioConfig.txPowerScale.toFixed(2)}×
                    </span>
                  </div>
                  <input
                    id="audio-tx-power"
                    type="range"
                    min={0.5}
                    max={2.0}
                    step={0.1}
                    value={audioConfig.txPowerScale}
                    onChange={(e) =>
                      setAudioConfig((prev) => ({
                        ...prev,
                        txPowerScale: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-cyan-600 dark:accent-cyan-400 cursor-pointer"
                  />
                </div>
              </div>
            </>
          ) : (
            /* Video Source Coding & Digital Modulation Controls */
            <>
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 sm:flex-wrap sm:pb-0 sm:overflow-visible">
                <button
                  type="button"
                  onClick={() => applyVideoPreset('bpsk-robust')}
                  className="min-h-[44px] sm:min-h-[40px] whitespace-nowrap shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs sm:text-sm text-slate-700 hover:border-cyan-600/50 dark:border-slate-800 dark:bg-[#070b16] dark:text-slate-200 dark:hover:border-cyan-500/50 cursor-pointer"
                >
                  Preset: Robust BPSK Link
                </button>
                <button
                  type="button"
                  onClick={() => applyVideoPreset('qpsk-balanced')}
                  className="min-h-[44px] sm:min-h-[40px] whitespace-nowrap shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs sm:text-sm text-slate-700 hover:border-cyan-600/50 dark:border-slate-800 dark:bg-[#070b16] dark:text-slate-200 dark:hover:border-cyan-500/50 cursor-pointer"
                >
                  Preset: Balanced QPSK
                </button>
                <button
                  type="button"
                  onClick={() => applyVideoPreset('qam16-fragile')}
                  className="min-h-[44px] sm:min-h-[40px] whitespace-nowrap shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs sm:text-sm text-slate-700 hover:border-cyan-600/50 dark:border-slate-800 dark:bg-[#070b16] dark:text-slate-200 dark:hover:border-cyan-500/50 cursor-pointer"
                >
                  Preset: Fragile 16-QAM Stream
                </button>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#070b16] p-3.5 sm:p-4 text-sm sm:text-[15px] leading-relaxed text-slate-700 dark:text-slate-200">
                Video clips use genuine 8×8 YCbCr 2D-DCT source coding + macroblock-row packetization transmitted over digital carrier constellations (analog AM/FM audio modes do not apply directly to digital video packets).
              </div>

              <div className="flex overflow-x-auto no-scrollbar snap-x snap-mandatory gap-2.5 pb-1 sm:grid sm:grid-cols-3 sm:gap-3 sm:overflow-visible sm:pb-0">
                {VIDEO_MODULATIONS.map((vm) => {
                  const selected = videoConfig.modulation === vm.id;
                  return (
                    <button
                      key={vm.id}
                      type="button"
                      onClick={() => setVideoConfig((prev) => ({ ...prev, modulation: vm.id }))}
                      className={`shrink-0 w-[215px] snap-start sm:w-auto min-w-0 rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                        selected
                          ? 'border-cyan-600/70 bg-cyan-50 text-cyan-950 dark:border-cyan-500/70 dark:bg-cyan-500/10 dark:text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-[#070b16] dark:text-slate-200 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="text-[15px] font-semibold text-cyan-700 dark:text-cyan-300">{vm.label}</div>
                      <div className="mt-1 sm:mt-1.5 text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300">{vm.detail}</div>
                    </button>
                  );
                })}
              </div>

              <div className="lg:hidden">
                <button
                  type="button"
                  onClick={() => setMobileModParamsOpen((o) => !o)}
                  aria-expanded={mobileModParamsOpen}
                  className="flex w-full min-h-[44px] items-center justify-between gap-2 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm font-medium text-cyan-700 dark:border-slate-700 dark:bg-[#070b16] dark:text-cyan-300 cursor-pointer"
                >
                  <span>{mobileModParamsOpen ? 'Hide Video Coding Sliders' : 'Adjust Resolution, FPS & DCT Quality'}</span>
                  {mobileModParamsOpen ? <ChevronUp className="h-4 w-4 shrink-0" /> : <ChevronDown className="h-4 w-4 shrink-0" />}
                </button>
              </div>

              <div className={`space-y-4 pt-1 ${mobileModParamsOpen ? 'block' : 'hidden lg:block'}`}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm sm:text-[15px]">
                    <label htmlFor="video-res-tier" className="text-slate-700 dark:text-slate-200 font-medium">
                      Analysis Resolution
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
                      className="w-full sm:w-auto min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-cyan-700 dark:border-slate-700 dark:bg-[#070b16] dark:text-cyan-300 cursor-pointer"
                    >
                      <option value="compact" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Compact (128w · Fast)</option>
                      <option value="standard" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Standard (192w)</option>
                      <option value="detailed" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Detailed (256w)</option>
                    </select>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-sm sm:text-[15px]">
                    <label htmlFor="video-fps-slider" className="text-slate-700 dark:text-slate-200 font-medium">
                      Sample FPS: <span className="font-mono text-cyan-700 dark:text-cyan-300">{videoConfig.fps}</span>
                    </label>
                    <input
                      id="video-fps-slider"
                      type="range"
                      min={1}
                      max={10}
                      step={1}
                      value={videoConfig.fps}
                      onChange={(e) =>
                        setVideoConfig((prev) => ({ ...prev, fps: Number(e.target.value) }))
                      }
                      className="w-32 accent-cyan-600 dark:accent-cyan-400 cursor-pointer"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between text-sm sm:text-[15px]">
                    <label htmlFor="video-q-slider" className="text-slate-700 dark:text-slate-200 font-medium">
                      2D-DCT Compression Quality Factor (Q)
                    </label>
                    <span className="font-mono font-semibold text-cyan-700 dark:text-cyan-300 tabular-nums">
                      Q = {videoConfig.qualityFactor}
                    </span>
                  </div>
                  <input
                    id="video-q-slider"
                    type="range"
                    min={15}
                    max={95}
                    step={5}
                    value={videoConfig.qualityFactor}
                    onChange={(e) =>
                      setVideoConfig((prev) => ({
                        ...prev,
                        qualityFactor: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-cyan-600 dark:accent-cyan-400 cursor-pointer"
                  />
                </div>
              </div>
            </>
          )}
        </div>

        {/* Right: Channel Impairments + Run Simulation */}
        <div className="min-w-0 lg:col-span-6 rounded-2xl border border-slate-200 bg-white shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] p-4 sm:p-6 lg:p-7 flex flex-col justify-between space-y-4 sm:space-y-6">
          <div className="space-y-4 sm:space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Cpu className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
                <h2 className="font-display text-lg sm:text-2xl font-bold text-slate-900 dark:text-white">
                  3. Channel &amp; Receiver Impairments
                </h2>
              </div>
              <span className="lg:hidden font-mono text-xs text-cyan-700 dark:text-cyan-300 tabular-nums shrink-0">
                SNR {mediaKind === 'audio' ? audioConfig.channel.snrDb.toFixed(0) : videoConfig.channel.snrDb.toFixed(0)} dB
              </span>
            </div>

            <div className="lg:hidden">
              <button
                type="button"
                onClick={() => setMobileChannelOpen((o) => !o)}
                aria-expanded={mobileChannelOpen}
                className="flex w-full min-h-[44px] items-center justify-between gap-2 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm font-medium text-amber-700 dark:border-slate-700 dark:bg-[#070b16] dark:text-amber-300 cursor-pointer"
              >
                <span>{mobileChannelOpen ? 'Hide Channel Impairment Sliders' : 'Configure SNR, Bandwidth & Sync Errors'}</span>
                {mobileChannelOpen ? <ChevronUp className="h-4 w-4 shrink-0" /> : <ChevronDown className="h-4 w-4 shrink-0" />}
              </button>
            </div>

            <div className={`${mobileChannelOpen ? 'block' : 'hidden lg:block'}`}>
            {mediaKind === 'audio' ? (
              <div className="space-y-5">
                {/* SNR */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm sm:text-[15px]">
                    <label className="inline-flex items-center gap-2.5 text-slate-700 dark:text-slate-200 font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={audioConfig.channel.awgnEnabled}
                        onChange={(e) =>
                          setAudioConfig((prev) => ({
                            ...prev,
                            channel: { ...prev.channel, awgnEnabled: e.target.checked },
                          }))
                        }
                        className="h-4 w-4 accent-cyan-600 dark:accent-cyan-400"
                      />
                      <span>AWGN Channel Noise (SNR dB)</span>
                    </label>
                    <span className="font-mono font-semibold text-cyan-700 dark:text-cyan-300 tabular-nums">
                      {audioConfig.channel.awgnEnabled
                        ? `${audioConfig.channel.snrDb.toFixed(1)} dB`
                        : 'Noise Off'}
                    </span>
                  </div>
                  {audioConfig.channel.awgnEnabled && (
                    <input
                      type="range"
                      min={0}
                      max={35}
                      step={0.5}
                      value={audioConfig.channel.snrDb}
                      onChange={(e) =>
                        setAudioConfig((prev) => ({
                          ...prev,
                          channel: { ...prev.channel, snrDb: Number(e.target.value) },
                        }))
                      }
                      aria-label="Audio channel SNR in dB"
                      className="w-full accent-cyan-600 dark:accent-cyan-400 cursor-pointer"
                    />
                  )}
                </div>

                {/* Analog Bandwidth Limit */}
                {!isDigitalAudio && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm sm:text-[15px]">
                      <label className="inline-flex items-center gap-2.5 text-slate-700 dark:text-slate-200 font-medium cursor-pointer">
                        <input
                          type="checkbox"
                          checked={audioConfig.channel.bandwidthLimitEnabled}
                          onChange={(e) =>
                            setAudioConfig((prev) => ({
                              ...prev,
                              channel: { ...prev.channel, bandwidthLimitEnabled: e.target.checked },
                            }))
                          }
                          className="h-4 w-4 accent-cyan-600 dark:accent-cyan-400"
                        />
                        <span>Channel Passband Limit (Baseband W)</span>
                      </label>
                      <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                        {audioConfig.channel.bandwidthLimitEnabled
                          ? `${audioConfig.channel.bandwidthHz} Hz`
                          : 'Unrestricted'}
                      </span>
                    </div>
                    {audioConfig.channel.bandwidthLimitEnabled && (
                      <input
                        type="range"
                        min={600}
                        max={7500}
                        step={100}
                        value={audioConfig.channel.bandwidthHz}
                        onChange={(e) =>
                          setAudioConfig((prev) => ({
                            ...prev,
                            channel: { ...prev.channel, bandwidthHz: Number(e.target.value) },
                          }))
                        }
                        aria-label="Channel bandwidth limit in Hz"
                        className="w-full accent-cyan-600 dark:accent-cyan-400 cursor-pointer"
                      />
                    )}
                  </div>
                )}

                {/* Phase Offset & Coherent Sync Error */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm sm:text-[15px]">
                      <label htmlFor="audio-phase-offset" className="text-slate-700 dark:text-slate-200 font-medium">
                        Receiver Phase Offset
                      </label>
                      <span className="font-mono text-amber-700 dark:text-amber-300 tabular-nums">
                        {audioConfig.channel.phaseOffsetDeg}°
                      </span>
                    </div>
                    <input
                      id="audio-phase-offset"
                      type="range"
                      min={-90}
                      max={90}
                      step={5}
                      value={audioConfig.channel.phaseOffsetDeg}
                      onChange={(e) =>
                        setAudioConfig((prev) => ({
                          ...prev,
                          channel: { ...prev.channel, phaseOffsetDeg: Number(e.target.value) },
                        }))
                      }
                      className="w-full accent-amber-600 dark:accent-amber-400 cursor-pointer"
                    />
                  </div>

                  {!isDigitalAudio ? (
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm sm:text-[15px]">
                        <label htmlFor="audio-freq-offset" className="text-slate-700 dark:text-slate-200 font-medium">
                          Carrier Freq Offset
                        </label>
                        <span className="font-mono text-amber-700 dark:text-amber-300 tabular-nums">
                          {audioConfig.channel.carrierFreqOffsetHz} Hz
                        </span>
                      </div>
                      <input
                        id="audio-freq-offset"
                        type="range"
                        min={0}
                        max={120}
                        step={5}
                        value={audioConfig.channel.carrierFreqOffsetHz}
                        onChange={(e) =>
                          setAudioConfig((prev) => ({
                            ...prev,
                            channel: {
                              ...prev.channel,
                              carrierFreqOffsetHz: Number(e.target.value),
                            },
                          }))
                        }
                        className="w-full accent-amber-600 dark:accent-amber-400 cursor-pointer"
                      />
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm sm:text-[15px]">
                        <label htmlFor="audio-pkt-loss" className="text-slate-700 dark:text-slate-200 font-medium">
                          Channel Packet Erasure
                        </label>
                        <span className="font-mono text-amber-700 dark:text-amber-300 tabular-nums">
                          {audioConfig.channel.packetLossPct}%
                        </span>
                      </div>
                      <input
                        id="audio-pkt-loss"
                        type="range"
                        min={0}
                        max={25}
                        step={1}
                        value={audioConfig.channel.packetLossPct}
                        onChange={(e) =>
                          setAudioConfig((prev) => ({
                            ...prev,
                            channel: { ...prev.channel, packetLossPct: Number(e.target.value) },
                          }))
                        }
                        className="w-full accent-amber-600 dark:accent-amber-400 cursor-pointer"
                      />
                    </div>
                  )}
                </div>

                {/* Attenuation & Multipath */}
                <div className="grid gap-4 sm:grid-cols-2 pt-1">
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm sm:text-[15px]">
                      <label htmlFor="audio-atten" className="text-slate-700 dark:text-slate-200 font-medium">
                        Path Attenuation
                      </label>
                      <span className="font-mono text-slate-700 dark:text-slate-200 tabular-nums">
                        {audioConfig.channel.attenuationDb} dB
                      </span>
                    </div>
                    <input
                      id="audio-atten"
                      type="range"
                      min={0}
                      max={18}
                      step={1}
                      value={audioConfig.channel.attenuationDb}
                      onChange={(e) =>
                        setAudioConfig((prev) => ({
                          ...prev,
                          channel: { ...prev.channel, attenuationDb: Number(e.target.value) },
                        }))
                      }
                      className="w-full accent-cyan-600 dark:accent-cyan-400 cursor-pointer"
                    />
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#070b16] px-4 py-2.5 text-sm sm:text-[15px]">
                    <label className="inline-flex items-center gap-2.5 text-slate-700 dark:text-slate-200 font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={audioConfig.channel.multipathEnabled}
                        onChange={(e) =>
                          setAudioConfig((prev) => ({
                            ...prev,
                            channel: { ...prev.channel, multipathEnabled: e.target.checked },
                          }))
                        }
                        className="h-4 w-4 accent-cyan-600 dark:accent-cyan-400"
                      />
                      <span>Multipath Echo ({audioConfig.channel.multipathDelayMs} ms)</span>
                    </label>
                  </div>
                </div>
              </div>
            ) : (
              /* Video Channel Impairments */
              <div className="space-y-5">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm sm:text-[15px]">
                    <label className="inline-flex items-center gap-2.5 text-slate-700 dark:text-slate-200 font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={videoConfig.channel.awgnEnabled}
                        onChange={(e) =>
                          setVideoConfig((prev) => ({
                            ...prev,
                            channel: { ...prev.channel, awgnEnabled: e.target.checked },
                          }))
                        }
                        className="h-4 w-4 accent-cyan-600 dark:accent-cyan-400"
                      />
                      <span>AWGN Channel SNR (dB)</span>
                    </label>
                    <span className="font-mono font-semibold text-cyan-700 dark:text-cyan-300 tabular-nums">
                      {videoConfig.channel.awgnEnabled
                        ? `${videoConfig.channel.snrDb.toFixed(1)} dB`
                        : 'Noise Off'}
                    </span>
                  </div>
                  {videoConfig.channel.awgnEnabled && (
                    <input
                      type="range"
                      min={0}
                      max={26}
                      step={0.5}
                      value={videoConfig.channel.snrDb}
                      onChange={(e) =>
                        setVideoConfig((prev) => ({
                          ...prev,
                          channel: { ...prev.channel, snrDb: Number(e.target.value) },
                        }))
                      }
                      aria-label="Video channel SNR in dB"
                      className="w-full accent-cyan-600 dark:accent-cyan-400 cursor-pointer"
                    />
                  )}
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between text-sm sm:text-[15px]">
                    <label htmlFor="video-pkt-loss" className="text-slate-700 dark:text-slate-200 font-medium">
                      Channel Packet Erasure / Burst Drop (%)
                    </label>
                    <span className="font-mono font-semibold text-amber-700 dark:text-amber-300 tabular-nums">
                      {videoConfig.channel.packetLossPct}%
                    </span>
                  </div>
                  <input
                    id="video-pkt-loss"
                    type="range"
                    min={0}
                    max={30}
                    step={1}
                    value={videoConfig.channel.packetLossPct}
                    onChange={(e) =>
                      setVideoConfig((prev) => ({
                        ...prev,
                        channel: { ...prev.channel, packetLossPct: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-amber-600 dark:accent-amber-400 cursor-pointer"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm sm:text-[15px]">
                      <label htmlFor="video-phase-offset" className="text-slate-700 dark:text-slate-200 font-medium">
                        Carrier Phase Offset
                      </label>
                      <span className="font-mono text-amber-700 dark:text-amber-300 tabular-nums">
                        {videoConfig.channel.phaseOffsetDeg}°
                      </span>
                    </div>
                    <input
                      id="video-phase-offset"
                      type="range"
                      min={-45}
                      max={45}
                      step={5}
                      value={videoConfig.channel.phaseOffsetDeg}
                      onChange={(e) =>
                        setVideoConfig((prev) => ({
                          ...prev,
                          channel: { ...prev.channel, phaseOffsetDeg: Number(e.target.value) },
                        }))
                      }
                      className="w-full accent-amber-600 dark:accent-amber-400 cursor-pointer"
                    />
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#070b16] px-4 py-2.5 text-sm sm:text-[15px]">
                    <label className="inline-flex items-center gap-2.5 text-slate-700 dark:text-slate-200 font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={videoConfig.channel.multipathEnabled}
                        onChange={(e) =>
                          setVideoConfig((prev) => ({
                            ...prev,
                            channel: { ...prev.channel, multipathEnabled: e.target.checked },
                          }))
                        }
                        className="h-4 w-4 accent-cyan-600 dark:accent-cyan-400"
                      />
                      <span>Fading ISI Penalty</span>
                    </label>
                  </div>
                </div>
              </div>
            )}
            </div>
          </div>

          {/* Transmit & Demodulate Action Bar */}
          <div className="border-t border-slate-200 dark:border-slate-800 pt-5 space-y-3">
            {isRunningSim && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-sm text-cyan-700 dark:text-cyan-300">
                  <span>{simProgressLabel || 'Simulating transmission...'}</span>
                  <span className="font-mono tabular-nums">{simProgressPct}%</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-cyan-600 dark:bg-cyan-400 transition-all duration-150"
                    style={{ width: `${Math.min(100, Math.max(5, simProgressPct))}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              {!(audioAsset || videoAsset) ? (
                <div className="flex items-center gap-2 text-sm text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                  <span>Upload {mediaKind === 'audio' ? 'an audio file' : 'a video clip'} above to begin simulation.</span>
                </div>
              ) : (
                <div className="text-sm text-slate-600 dark:text-slate-300">
                  Ready to run in background DSP Web Worker
                </div>
              )}

              <div className="flex w-full sm:w-auto items-center gap-2">
                {isRunningSim ? (
                  <button
                    type="button"
                    onClick={() => simAbortRef.current?.abort()}
                    className="inline-flex min-h-[46px] w-full sm:w-auto items-center justify-center gap-2 rounded-lg border border-rose-600/50 bg-rose-50 px-4 sm:px-5 py-2.5 text-sm sm:text-[15px] font-semibold text-rose-800 hover:bg-rose-100 dark:border-rose-500/50 dark:bg-rose-950/40 dark:text-rose-200 dark:hover:bg-rose-900/50 sm:whitespace-nowrap cursor-pointer"
                  >
                    <Square className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Cancel Simulation</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={mediaKind === 'audio' ? !audioAsset : !videoAsset}
                    onClick={mediaKind === 'audio' ? handleRunAudioSimulation : handleRunVideoSimulation}
                    className="inline-flex min-h-[46px] w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-cyan-700 px-4 sm:px-6 py-2.5 text-sm sm:text-[15px] font-semibold text-white transition-colors hover:bg-cyan-800 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-40 sm:whitespace-nowrap cursor-pointer"
                  >
                    <Play className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                    <span>
                      {mediaKind === 'audio'
                        ? 'Transmit & Demodulate Audio'
                        : 'Encode, Transmit & Decode Video'}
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
        selectedStageIdx={selectedPipelineStageIdx}
        onSelectStageIdx={setSelectedPipelineStageIdx}
      />

      {/* 4. Synchronized Beginner-Friendly Step-by-Step Process Explanation */}
      <ProcessExplanationPanel
        kind={mediaKind}
        guides={processGuides}
        selectedStageIdx={selectedPipelineStageIdx}
        onSelectStageIdx={setSelectedPipelineStageIdx}
        audioStages={mediaKind === 'audio' ? audioResult?.stages : undefined}
        videoStages={mediaKind === 'video' ? videoResult?.stages : undefined}
      />

      {/* 5. Original vs Recovered Media Evaluation */}
      {mediaKind === 'audio' && audioResult && <AudioComparisonPanel result={audioResult} />}
      {mediaKind === 'video' && videoResult && <VideoComparisonPanel result={videoResult} />}

      {/* 6. Controlled Real-Media Trade-off Experiments (A-E) */}
      <RealMediaTradeoffPanel
        audioAsset={audioAsset}
        videoAsset={videoAsset}
        activeMediaKind={mediaKind}
      />

      {/* Quick Educational Footer Note */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] p-4 sm:p-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5 sm:gap-3 text-sm sm:text-[15px] text-slate-700 dark:text-slate-200">
          <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-cyan-700 dark:text-cyan-400" aria-hidden="true" />
          <span>
            Want to compare your uploaded media side by side inside the broader Trade-off Lab curriculum? Your decoded media stays loaded while switching tabs.
          </span>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('tradeoffs')}
          className="inline-flex min-h-[44px] items-center gap-2 text-sm sm:text-[15px] font-semibold text-cyan-700 hover:text-cyan-800 dark:text-cyan-400 dark:hover:text-cyan-300 whitespace-nowrap shrink-0 cursor-pointer self-start"
        >
          <span>View in Trade-off Lab</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </main>
  );
}
