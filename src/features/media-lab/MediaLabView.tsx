import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Cpu,
  Loader2,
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
import { MediaComparisonSkeleton } from '../../components/media/MediaLoadingSkeleton';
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
  const [justReset, setJustReset] = useState<boolean>(false);

  const decodeAbortRef = useRef<AbortController | null>(null);
  const simAbortRef = useRef<AbortController | null>(null);
  const resetTimerRef = useRef<number | null>(null);

  // Cancel any in-flight work if view unmounts
  useEffect(() => {
    return () => {
      decodeAbortRef.current?.abort();
      simAbortRef.current?.abort();
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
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
    <div className="moged-container py-5 sm:py-10 lg:py-12 space-y-5 sm:space-y-8">
      {/* Header */}
      <header className="ml-feature-band rounded-2xl border p-4 sm:p-8 lg:p-10">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <div className="ml-kicker flex items-center gap-2">
              <Radio className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Real-World Media Input &amp; Communication Laboratory</span>
            </div>
            <h1 className="mt-2 ml-h1">
              Transmit Real Audio &amp; Video Through Simulated Links
            </h1>
            <p className="mt-2.5 sm:mt-3.5 max-w-[65ch] ml-body">
              Upload your own voice, music, or short video clip (up to 30 seconds), pass it through authentic analog or digital communication chains with noise and impairments, and hear or inspect the reconstructed result.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('tradeoffs')}
            className="ml-btn-secondary whitespace-nowrap shrink-0 self-start lg:self-end"
          >
            <span>Open Full Trade-off Lab</span>
            <ArrowRight className="h-4 w-4 text-[var(--ml-accent-text)]" aria-hidden="true" />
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
        <div className="ml-card min-w-0 lg:col-span-6 rounded-2xl border p-4 sm:p-6 lg:p-7 space-y-4 sm:space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--ml-border-subtle)] pb-3.5">
            <div>
              <div className="ml-kicker flex items-center gap-1.5">
                <Sliders className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Step 02 · Transmitter</span>
              </div>
              <h2 className="mt-1 ml-h2">
                {mediaKind === 'audio' ? 'Audio Modulation & Coding' : 'Video Source Coding & Modulation'}
              </h2>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="sr-only" role="status" aria-live="polite">
                {justReset ? 'Transmitter and channel defaults restored.' : ''}
              </span>
              <button
                type="button"
                onClick={() => {
                  if (mediaKind === 'audio') {
                    setAudioConfig(createDefaultAudioTransmissionConfig());
                  } else {
                    setVideoConfig(createDefaultVideoTransmissionConfig());
                  }
                  setJustReset(true);
                  if (resetTimerRef.current !== null) {
                    window.clearTimeout(resetTimerRef.current);
                  }
                  resetTimerRef.current = window.setTimeout(() => setJustReset(false), 1100);
                }}
                className={`ml-btn-quiet whitespace-nowrap shrink-0 ${
                  justReset
                    ? '!text-emerald-700 dark:!text-emerald-300'
                    : 'hover:text-[var(--ml-accent-text)]'
                }`}
              >
                {justReset ? (
                  <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                ) : (
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                )}
                <span>Reset Defaults</span>
              </button>
            </div>
          </div>

          {mediaKind === 'audio' ? (
            <>
              {/* Quick Presets */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 sm:flex-wrap sm:pb-0 sm:overflow-visible">
                <button
                  type="button"
                  onClick={() => applyAudioPreset('am-voice')}
                  className="ml-chip shrink-0 text-xs sm:text-sm"
                >
                  Preset: Over-Modulated AM
                </button>
                <button
                  type="button"
                  onClick={() => applyAudioPreset('dsb-clean')}
                  className="ml-chip shrink-0 text-xs sm:text-sm"
                >
                  Preset: Coherent DSB-SC + 20° Error
                </button>
                <button
                  type="button"
                  onClick={() => applyAudioPreset('fm-hifi')}
                  className="ml-chip shrink-0 text-xs sm:text-sm"
                >
                  Preset: Wideband FM
                </button>
                <button
                  type="button"
                  onClick={() => applyAudioPreset('qpsk-noisy')}
                  className="ml-chip shrink-0 text-xs sm:text-sm"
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
                      aria-pressed={selected}
                      onClick={() => setAudioConfig((prev) => ({ ...prev, mode: m.id }))}
                      className={`shrink-0 w-[205px] snap-start sm:w-auto min-w-0 min-h-[44px] rounded-xl border p-3 sm:p-3.5 text-left transition-all cursor-pointer ${
                        selected
                          ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)] ring-1 ring-[var(--ml-accent)]/30 text-[var(--ml-text-primary)]'
                          : 'ml-panel ml-card-interactive text-[var(--ml-text-secondary)]'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-2 text-sm sm:text-[15px] font-semibold">
                        <span className="truncate">{m.label}</span>
                        <span className="font-mono text-[11px] sm:text-xs text-[var(--ml-accent-text)] shrink-0">{m.tag}</span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {activeModeInfo && (
                <p className="ml-callout-accent text-sm sm:text-[15px] leading-relaxed text-[var(--ml-text-body)]">
                  {activeModeInfo.explanation}
                </p>
              )}

              <div className="lg:hidden">
                <button
                  type="button"
                  onClick={() => setMobileModParamsOpen((o) => !o)}
                  aria-expanded={mobileModParamsOpen}
                  className="ml-btn-secondary w-full !justify-between text-[var(--ml-accent-text)]"
                >
                  <span>{mobileModParamsOpen ? 'Hide Modulation Parameters' : 'Adjust Modulation Parameters & Rate'}</span>
                  {mobileModParamsOpen ? (
                    <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                </button>
              </div>

              {/* Mode-Specific Parameters */}
              <div className={`ml-panel rounded-xl border divide-y divide-[var(--ml-border-subtle)] ${mobileModParamsOpen ? 'block ml-reveal' : 'hidden lg:block'}`}>
                <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-4 p-3.5 sm:p-4 text-sm sm:text-[15px]">
                  <label htmlFor="audio-sample-rate" className="text-[var(--ml-text-secondary)] font-medium">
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
                    className="ml-select w-full sm:w-auto font-mono text-[var(--ml-accent-text)] cursor-pointer"
                  >
                    <option value={8000} className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">8,000 Hz (Voice Band)</option>
                    <option value={12000} className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">12,000 Hz (Wide Speech)</option>
                    <option value={16000} className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">16,000 Hz (High Fidelity)</option>
                  </select>
                </div>

                {audioConfig.mode === 'am' && (
                  <div className="space-y-2 p-3.5 sm:p-4">
                    <div className="flex items-center justify-between gap-2 text-sm sm:text-[15px]">
                      <label htmlFor="am-mu-slider" className="text-[var(--ml-text-secondary)] font-medium">
                        AM Modulation Index (μ)
                      </label>
                      <span
                        className={`rounded-md px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ${
                          audioConfig.amModulationIndex > 1.0
                            ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                            : 'bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]'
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
                      className="moged-slider w-full"
                    />
                  </div>
                )}

                {audioConfig.mode === 'fm' && (
                  <div className="space-y-2 p-3.5 sm:p-4">
                    <div className="flex items-center justify-between gap-2 text-sm sm:text-[15px]">
                      <label htmlFor="fm-beta-slider" className="text-[var(--ml-text-secondary)] font-medium">
                        FM Modulation Index (β)
                      </label>
                      <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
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
                      className="moged-slider w-full"
                    />
                  </div>
                )}

                {audioConfig.mode === 'pm' && (
                  <div className="space-y-2 p-3.5 sm:p-4">
                    <div className="flex items-center justify-between gap-2 text-sm sm:text-[15px]">
                      <label htmlFor="pm-dev-slider" className="text-[var(--ml-text-secondary)] font-medium">
                        PM Peak Phase Deviation (Δφ rad)
                      </label>
                      <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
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
                      className="moged-slider w-full"
                    />
                  </div>
                )}

                {isDigitalAudio && (
                  <div className="flex flex-wrap items-center justify-between gap-4 p-3.5 sm:p-4 text-sm sm:text-[15px]">
                    <label htmlFor="pcm-bits-select" className="text-[var(--ml-text-secondary)] font-medium">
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
                      className="ml-select w-full sm:w-auto font-mono text-[var(--ml-accent-text)] cursor-pointer"
                    >
                      <option value={4} className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">4 bits/sample (Coarse ~26 dB SQNR)</option>
                      <option value={6} className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">6 bits/sample (~38 dB SQNR)</option>
                      <option value={8} className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">8 bits/sample (~50 dB SQNR)</option>
                    </select>
                  </div>
                )}

                <div className="space-y-2 p-3.5 sm:p-4">
                  <div className="flex items-center justify-between gap-2 text-sm sm:text-[15px]">
                    <label htmlFor="audio-tx-power" className="text-[var(--ml-text-secondary)] font-medium">
                      Transmitter Gain Scale
                    </label>
                    <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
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
                    className="moged-slider w-full"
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
                  className="ml-chip shrink-0 text-xs sm:text-sm"
                >
                  Preset: Robust BPSK Link
                </button>
                <button
                  type="button"
                  onClick={() => applyVideoPreset('qpsk-balanced')}
                  className="ml-chip shrink-0 text-xs sm:text-sm"
                >
                  Preset: Balanced QPSK
                </button>
                <button
                  type="button"
                  onClick={() => applyVideoPreset('qam16-fragile')}
                  className="ml-chip shrink-0 text-xs sm:text-sm"
                >
                  Preset: Fragile 16-QAM Stream
                </button>
              </div>

              <div className="ml-callout-accent text-sm sm:text-[15px] leading-relaxed text-[var(--ml-text-body)]">
                Video clips use genuine 8×8 YCbCr 2D-DCT source coding + macroblock-row packetization transmitted over digital carrier constellations (analog AM/FM audio modes do not apply directly to digital video packets).
              </div>

              <div className="flex overflow-x-auto no-scrollbar snap-x snap-mandatory gap-2.5 pb-1 sm:grid sm:grid-cols-3 sm:gap-3 sm:overflow-visible sm:pb-0">
                {VIDEO_MODULATIONS.map((vm) => {
                  const selected = videoConfig.modulation === vm.id;
                  return (
                    <button
                      key={vm.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setVideoConfig((prev) => ({ ...prev, modulation: vm.id }))}
                      className={`shrink-0 w-[215px] snap-start sm:w-auto min-w-0 rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                        selected
                          ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)] ring-1 ring-[var(--ml-accent)]/30 text-[var(--ml-text-primary)]'
                          : 'ml-panel ml-card-interactive text-[var(--ml-text-secondary)]'
                      }`}
                    >
                      <div className="text-[15px] font-semibold text-[var(--ml-accent-text)]">{vm.label}</div>
                      <div className="mt-1 sm:mt-1.5 text-xs sm:text-sm leading-relaxed text-[var(--ml-text-muted)]">{vm.detail}</div>
                    </button>
                  );
                })}
              </div>

              <div className="lg:hidden">
                <button
                  type="button"
                  onClick={() => setMobileModParamsOpen((o) => !o)}
                  aria-expanded={mobileModParamsOpen}
                  className="ml-btn-secondary w-full !justify-between text-[var(--ml-accent-text)]"
                >
                  <span>{mobileModParamsOpen ? 'Hide Video Coding Sliders' : 'Adjust Resolution, FPS & DCT Quality'}</span>
                  {mobileModParamsOpen ? (
                    <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                </button>
              </div>

              <div className={`ml-panel rounded-xl border divide-y divide-[var(--ml-border-subtle)] ${mobileModParamsOpen ? 'block ml-reveal' : 'hidden lg:block'}`}>
                <div className="grid gap-4 sm:grid-cols-2 p-3.5 sm:p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm sm:text-[15px]">
                    <label htmlFor="video-res-tier" className="text-[var(--ml-text-secondary)] font-medium">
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
                      className="ml-select w-full sm:w-auto font-mono text-[var(--ml-accent-text)] cursor-pointer"
                    >
                      <option value="compact" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Compact (128w · Fast)</option>
                      <option value="standard" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Standard (192w)</option>
                      <option value="detailed" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Detailed (256w)</option>
                    </select>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-sm sm:text-[15px]">
                    <label htmlFor="video-fps-slider" className="text-[var(--ml-text-secondary)] font-medium flex items-center gap-2">
                      <span>Sample FPS</span>
                      <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
                        {videoConfig.fps}
                      </span>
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
                      className="moged-slider w-32"
                    />
                  </div>
                </div>

                <div className="space-y-2 p-3.5 sm:p-4">
                  <div className="flex items-center justify-between gap-2 text-sm sm:text-[15px]">
                    <label htmlFor="video-q-slider" className="text-[var(--ml-text-secondary)] font-medium">
                      2D-DCT Compression Quality Factor (Q)
                    </label>
                    <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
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
                    className="moged-slider w-full"
                  />
                </div>
              </div>
            </>
          )}
        </div>

        {/* Right: Channel Impairments + Run Simulation */}
        <div className="ml-card min-w-0 lg:col-span-6 rounded-2xl border p-4 sm:p-6 lg:p-7 flex flex-col justify-between space-y-4 sm:space-y-6">
          <div className="space-y-4 sm:space-y-5">
            <div className="flex items-start justify-between gap-2 border-b border-[var(--ml-border-subtle)] pb-3.5">
              <div>
                <div className="ml-kicker flex items-center gap-1.5">
                  <Cpu className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Step 03 · Channel</span>
                </div>
                <h2 className="mt-1 ml-h2">
                  Channel &amp; Receiver Impairments
                </h2>
              </div>
              <span className="lg:hidden rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums shrink-0">
                SNR {mediaKind === 'audio' ? audioConfig.channel.snrDb.toFixed(0) : videoConfig.channel.snrDb.toFixed(0)} dB
              </span>
            </div>

            <div className="lg:hidden">
              <button
                type="button"
                onClick={() => setMobileChannelOpen((o) => !o)}
                aria-expanded={mobileChannelOpen}
                className="ml-btn-secondary w-full !justify-between text-amber-700 dark:text-amber-300"
              >
                <span>{mobileChannelOpen ? 'Hide Channel Impairment Sliders' : 'Configure SNR, Bandwidth & Sync Errors'}</span>
                {mobileChannelOpen ? (
                  <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
              </button>
            </div>

            <div className={`${mobileChannelOpen ? 'block ml-reveal' : 'hidden lg:block'}`}>
            {mediaKind === 'audio' ? (
              <div className="ml-panel rounded-xl border divide-y divide-[var(--ml-border-subtle)]">
                {/* SNR */}
                <div className="space-y-2 p-3.5 sm:p-4">
                  <div className="flex items-center justify-between gap-2 text-sm sm:text-[15px]">
                    <label className="inline-flex min-h-[44px] items-center gap-2.5 text-[var(--ml-text-secondary)] font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={audioConfig.channel.awgnEnabled}
                        onChange={(e) =>
                          setAudioConfig((prev) => ({
                            ...prev,
                            channel: { ...prev.channel, awgnEnabled: e.target.checked },
                          }))
                        }
                        className="h-4 w-4 accent-[var(--ml-accent)]"
                      />
                      <span>AWGN Channel Noise (SNR dB)</span>
                    </label>
                    <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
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
                      className="moged-slider w-full"
                    />
                  )}
                </div>

                {/* Analog Bandwidth Limit */}
                {!isDigitalAudio && (
                  <div className="space-y-2 p-3.5 sm:p-4">
                    <div className="flex items-center justify-between gap-2 text-sm sm:text-[15px]">
                      <label className="inline-flex min-h-[44px] items-center gap-2.5 text-[var(--ml-text-secondary)] font-medium cursor-pointer">
                        <input
                          type="checkbox"
                          checked={audioConfig.channel.bandwidthLimitEnabled}
                          onChange={(e) =>
                            setAudioConfig((prev) => ({
                              ...prev,
                              channel: { ...prev.channel, bandwidthLimitEnabled: e.target.checked },
                            }))
                          }
                          className="h-4 w-4 accent-[var(--ml-accent)]"
                        />
                        <span>Channel Passband Limit (Baseband W)</span>
                      </label>
                      <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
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
                        className="moged-slider w-full"
                      />
                    )}
                  </div>
                )}

                {/* Phase Offset & Coherent Sync Error */}
                <div className="grid gap-4 sm:grid-cols-2 p-3.5 sm:p-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-sm sm:text-[15px]">
                      <label htmlFor="audio-phase-offset" className="text-[var(--ml-text-secondary)] font-medium">
                        Receiver Phase Offset
                      </label>
                      <span className="rounded-md bg-amber-500/15 px-2 py-0.5 font-mono text-xs font-semibold text-amber-800 dark:text-amber-300 tabular-nums">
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
                      className="moged-slider w-full"
                    />
                  </div>

                  {!isDigitalAudio ? (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 text-sm sm:text-[15px]">
                        <label htmlFor="audio-freq-offset" className="text-[var(--ml-text-secondary)] font-medium">
                          Carrier Freq Offset
                        </label>
                        <span className="rounded-md bg-amber-500/15 px-2 py-0.5 font-mono text-xs font-semibold text-amber-800 dark:text-amber-300 tabular-nums">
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
                        className="moged-slider w-full"
                      />
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 text-sm sm:text-[15px]">
                        <label htmlFor="audio-pkt-loss" className="text-[var(--ml-text-secondary)] font-medium">
                          Channel Packet Erasure
                        </label>
                        <span className="rounded-md bg-amber-500/15 px-2 py-0.5 font-mono text-xs font-semibold text-amber-800 dark:text-amber-300 tabular-nums">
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
                        className="moged-slider w-full"
                      />
                    </div>
                  )}
                </div>

                {/* Attenuation & Multipath */}
                <div className="grid gap-4 sm:grid-cols-2 p-3.5 sm:p-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-sm sm:text-[15px]">
                      <label htmlFor="audio-atten" className="text-[var(--ml-text-secondary)] font-medium">
                        Path Attenuation
                      </label>
                      <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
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
                      className="moged-slider w-full"
                    />
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-4 py-1 text-sm sm:text-[15px]">
                    <label className="inline-flex min-h-[44px] w-full items-center gap-2.5 text-[var(--ml-text-secondary)] font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={audioConfig.channel.multipathEnabled}
                        onChange={(e) =>
                          setAudioConfig((prev) => ({
                            ...prev,
                            channel: { ...prev.channel, multipathEnabled: e.target.checked },
                          }))
                        }
                        className="h-4 w-4 accent-[var(--ml-accent)]"
                      />
                      <span>Multipath Echo ({audioConfig.channel.multipathDelayMs} ms)</span>
                    </label>
                  </div>
                </div>
              </div>
            ) : (
              /* Video Channel Impairments */
              <div className="ml-panel rounded-xl border divide-y divide-[var(--ml-border-subtle)]">
                <div className="space-y-2 p-3.5 sm:p-4">
                  <div className="flex items-center justify-between gap-2 text-sm sm:text-[15px]">
                    <label className="inline-flex min-h-[44px] items-center gap-2.5 text-[var(--ml-text-secondary)] font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={videoConfig.channel.awgnEnabled}
                        onChange={(e) =>
                          setVideoConfig((prev) => ({
                            ...prev,
                            channel: { ...prev.channel, awgnEnabled: e.target.checked },
                          }))
                        }
                        className="h-4 w-4 accent-[var(--ml-accent)]"
                      />
                      <span>AWGN Channel SNR (dB)</span>
                    </label>
                    <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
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
                      className="moged-slider w-full"
                    />
                  )}
                </div>

                <div className="space-y-2 p-3.5 sm:p-4">
                  <div className="flex items-center justify-between gap-2 text-sm sm:text-[15px]">
                    <label htmlFor="video-pkt-loss" className="text-[var(--ml-text-secondary)] font-medium">
                      Channel Packet Erasure / Burst Drop (%)
                    </label>
                    <span className="rounded-md bg-amber-500/15 px-2 py-0.5 font-mono text-xs font-semibold text-amber-800 dark:text-amber-300 tabular-nums">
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
                    className="moged-slider w-full"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2 p-3.5 sm:p-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-sm sm:text-[15px]">
                      <label htmlFor="video-phase-offset" className="text-[var(--ml-text-secondary)] font-medium">
                        Carrier Phase Offset
                      </label>
                      <span className="rounded-md bg-amber-500/15 px-2 py-0.5 font-mono text-xs font-semibold text-amber-800 dark:text-amber-300 tabular-nums">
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
                      className="moged-slider w-full"
                    />
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-4 py-1 text-sm sm:text-[15px]">
                    <label className="inline-flex min-h-[44px] w-full items-center gap-2.5 text-[var(--ml-text-secondary)] font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={videoConfig.channel.multipathEnabled}
                        onChange={(e) =>
                          setVideoConfig((prev) => ({
                            ...prev,
                            channel: { ...prev.channel, multipathEnabled: e.target.checked },
                          }))
                        }
                        className="h-4 w-4 accent-[var(--ml-accent)]"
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
          <div className="border-t border-[var(--ml-border)] pt-5 space-y-3">
            {isRunningSim && (
              <div className="ml-reveal space-y-1.5">
                <div className="flex justify-between text-sm text-[var(--ml-accent-text)]">
                  <span>{simProgressLabel || 'Simulating transmission...'}</span>
                  <span className="font-mono tabular-nums">{simProgressPct}%</span>
                </div>
                <div
                  className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--ml-bg-inset)]"
                  role="progressbar"
                  aria-label={simProgressLabel || 'Simulation progress'}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={simProgressPct}
                >
                  <div
                    className="h-full rounded-full bg-[var(--ml-accent)] transition-all duration-150"
                    style={{ width: `${Math.min(100, Math.max(5, simProgressPct))}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              {!(audioAsset || videoAsset) ? (
                <div className="flex items-center gap-2 text-sm text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Upload {mediaKind === 'audio' ? 'an audio file' : 'a video clip'} above to begin simulation.</span>
                </div>
              ) : (
                <div className="text-sm text-[var(--ml-text-muted)]">
                  Ready to run in background DSP Web Worker
                </div>
              )}

              <div className="flex w-full sm:w-auto items-center gap-2">
                {isRunningSim ? (
                  <button
                    type="button"
                    onClick={() => simAbortRef.current?.abort()}
                    className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-rose-600/50 bg-rose-50 px-5 py-2.5 text-sm sm:text-[15px] font-semibold text-rose-800 hover:bg-rose-100 dark:border-rose-500/50 dark:bg-rose-950/40 dark:text-rose-200 dark:hover:bg-rose-900/50 sm:whitespace-nowrap cursor-pointer"
                  >
                    <Square className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Cancel Simulation</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={mediaKind === 'audio' ? !audioAsset : !videoAsset}
                    onClick={mediaKind === 'audio' ? handleRunAudioSimulation : handleRunVideoSimulation}
                    className="ml-btn-primary min-h-[44px] w-full sm:w-auto rounded-xl px-5 py-2.5 text-sm sm:text-[15px] sm:whitespace-nowrap"
                  >
                    <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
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
      {isRunningSim && !(mediaKind === 'audio' ? audioResult : videoResult) ? (
        <MediaComparisonSkeleton kind={mediaKind} />
      ) : (
        (mediaKind === 'audio' ? audioResult : videoResult) && (
          <div aria-busy={isRunningSim} className="space-y-3">
            {isRunningSim && (
              <div
                role="status"
                aria-live="polite"
                className="ml-reveal inline-flex items-center gap-2 rounded-lg border border-[var(--ml-accent)]/30 bg-[var(--ml-accent-soft)] px-3 py-1.5 text-xs font-mono font-medium text-[var(--ml-accent-text)]"
              >
                <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
                <span>Updating {mediaKind} comparison results...</span>
              </div>
            )}
            <div
              className={
                isRunningSim
                  ? 'opacity-60 pointer-events-none transition-opacity duration-150'
                  : 'transition-opacity duration-150'
              }
            >
              {mediaKind === 'audio' && audioResult && <AudioComparisonPanel result={audioResult} />}
              {mediaKind === 'video' && videoResult && <VideoComparisonPanel result={videoResult} />}
            </div>
          </div>
        )
      )}

      {/* 6. Controlled Real-Media Trade-off Experiments (A-E) */}
      <RealMediaTradeoffPanel
        audioAsset={audioAsset}
        videoAsset={videoAsset}
        activeMediaKind={mediaKind}
      />

      {/* Quick Educational Footer Note */}
      <div className="ml-card rounded-2xl border p-4 sm:p-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5 sm:gap-3 text-sm sm:text-[15px] text-[var(--ml-text-body)]">
          <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-[var(--ml-accent-text)]" aria-hidden="true" />
          <span>
            Want to compare your uploaded media side by side inside the broader Trade-off Lab curriculum? Your decoded media stays loaded while switching tabs.
          </span>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('tradeoffs')}
          className="ml-btn-quiet text-[var(--ml-accent-text)] whitespace-nowrap shrink-0 self-start"
        >
          <span>View in Trade-off Lab</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
