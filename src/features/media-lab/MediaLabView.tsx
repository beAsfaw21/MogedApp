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
import { StageComparisonPanel } from '../../components/media/StageComparisonPanel';
import { VideoComparisonPanel } from '../../components/media/VideoComparisonPanel';
import {
  getAudioProcessGuides,
  getVideoProcessGuides,
} from '../../content/mediaProcessGuides';
import { useSequentialMediaPipeline } from '../../hooks/useSequentialMediaPipeline';
import {
  decodeAudioFileInBrowser,
  decodeVideoFileInBrowser,
  validateMediaFileBasic,
} from '../../services/media/browserMediaDecoder';
import { createDefaultAudioTransmissionConfig } from '../../simulation-engine/mediaAudioDsp';
import { createDefaultVideoTransmissionConfig } from '../../simulation-engine/mediaVideoDsp';
import type { PlaybackSpeed } from '../../simulation-engine/playbackClock';
import type {
  AudioPipelineStageSnapshot,
  AudioProcessingMode,
  AudioTransmissionConfig,
  DecodedAudioAsset,
  DecodedVideoAsset,
  MediaKind,
  UploadedMediaMetadata,
  VideoAnalogModulation,
  VideoPipelineStageSnapshot,
  VideoTransmissionConfig,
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
];

const VIDEO_MODULATIONS: Array<{
  id: VideoAnalogModulation;
  label: string;
  detail: string;
}> = [
  { id: 'vsb-am', label: 'VSB-AM (Broadcast)', detail: 'Vestigial sideband · Fits 4.2 MHz video into 6 MHz channel' },
  { id: 'am', label: 'Double-Sideband AM', detail: '2× baseband RF width · Carrier wastes power & adds snow' },
  { id: 'fm', label: 'Analog FM Video', detail: 'Wideband Carson sweep · Suppresses snow above ~9 dB threshold' },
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

  const [mobileModParamsOpen, setMobileModParamsOpen] = useState<boolean>(false);
  const [mobileChannelOpen, setMobileChannelOpen] = useState<boolean>(false);
  const [justReset, setJustReset] = useState<boolean>(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<PlaybackSpeed>(1);

  const decodeAbortRef = useRef<AbortController | null>(null);
  const resetTimerRef = useRef<number | null>(null);

  const { mediaKind, file, metadata, audioAsset, videoAsset } = sharedMedia;

  const pipeline = useSequentialMediaPipeline({
    mediaKind,
    audioAsset,
    videoAsset,
    videoFile: file,
    videoMetadata: metadata,
    maxSizeMb,
    audioConfig,
    videoConfig,
    playbackSpeed,
    onVideoReDecoded: (nextVideo, nextMeta) => {
      onUpdateSharedMedia({
        mediaKind: 'video',
        file,
        metadata: nextMeta,
        audioAsset: null,
        videoAsset: nextVideo,
      });
    },
  });

  // Cancel any in-flight decode work if view unmounts
  useEffect(() => {
    return () => {
      decodeAbortRef.current?.abort();
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  const revokeOldUrl = (meta: UploadedMediaMetadata | null) => {
    if (meta?.objectUrl) {
      URL.revokeObjectURL(meta.objectUrl);
    }
  };

  const handleMediaKindChange = (nextKind: MediaKind) => {
    if (nextKind === mediaKind) return;
    setErrorMessage(null);
    pipeline.resetAll();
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
    pipeline.resetPipeline();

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
    pipeline.resetPipeline();
    setErrorMessage(null);
    revokeOldUrl(metadata);
    onUpdateSharedMedia({
      mediaKind,
      file: null,
      metadata: null,
      audioAsset: null,
      videoAsset: null,
    });
  };

  const applyAudioPreset = (presetId: 'fm-hifi' | 'am-voice' | 'dsb-clean' | 'ssb-narrow') => {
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
      base.mode = 'ssb-usb';
      base.basebandSampleRateHz = 12000;
      base.channel.bandwidthLimitEnabled = true;
      base.channel.bandwidthHz = 2600;
      base.channel.carrierFreqOffsetHz = 25;
      base.channel.snrDb = 16;
    }
    setAudioConfig(base);
  };

  const applyVideoPreset = (presetId: 'vsb-broadcast' | 'am-ghosting' | 'fm-wideband') => {
    const base = createDefaultVideoTransmissionConfig();
    if (presetId === 'vsb-broadcast') {
      base.modulation = 'vsb-am';
      base.videoBandwidthMhz = 4.2;
      base.preEmphasisEnabled = true;
      base.syncLockStrength = 0.85;
      base.channel.snrDb = 18;
      base.channel.multipathEnabled = false;
    } else if (presetId === 'am-ghosting') {
      base.modulation = 'am';
      base.videoBandwidthMhz = 3.0;
      base.preEmphasisEnabled = false;
      base.syncLockStrength = 0.6;
      base.channel.snrDb = 12;
      base.channel.multipathEnabled = true;
      base.channel.multipathGain = 0.45;
      base.channel.multipathDelayMs = 3;
    } else {
      base.modulation = 'fm';
      base.videoBandwidthMhz = 5.0;
      base.fmDeviationMhz = 4.5;
      base.preEmphasisEnabled = true;
      base.syncLockStrength = 0.8;
      base.channel.snrDb = 11;
      base.channel.multipathEnabled = false;
    }
    setVideoConfig(base);
  };

  const activeModeInfo = AUDIO_MODES.find((m) => m.id === audioConfig.mode);
  const processGuides =
    mediaKind === 'audio'
      ? getAudioProcessGuides(
          audioConfig.mode,
          audioConfig.basebandSampleRateHz
        )
      : getVideoProcessGuides(
          videoConfig.modulation,
          videoConfig.fps,
          videoConfig.videoBandwidthMhz
        );

  const liveAudioSnapshots: AudioPipelineStageSnapshot[] | undefined =
    pipeline.audioResult?.stages ??
    (pipeline.audioArtifacts.some(Boolean)
      ? pipeline.audioArtifacts.filter(Boolean).map((a) => ({
          id: a!.id as AudioPipelineStageSnapshot['id'],
          label: a!.label,
          summary: a!.summary,
          metrics: a!.metrics,
          waveformPreview: a!.waveformPreview,
          spectrumPreviewDb: a!.spectrumDb,
        }))
      : undefined);

  const liveVideoSnapshots: VideoPipelineStageSnapshot[] | undefined =
    pipeline.videoResult?.stages ??
    (pipeline.videoArtifacts.some(Boolean)
      ? pipeline.videoArtifacts.filter(Boolean).map((v) => ({
          id: v!.id as VideoPipelineStageSnapshot['id'],
          label: v!.label,
          summary: v!.summary,
          metrics: v!.metrics,
        }))
      : undefined);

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
              Transmit Real Audio &amp; Video Through Analog Links
            </h1>
            <p className="mt-2.5 sm:mt-3.5 max-w-[65ch] ml-body">
              Upload your own voice, music, or short video clip (up to 30 seconds), pass it through authentic analog modulation chains (AM, DSB-SC, SSB, FM, PM, and VSB-AM raster video) with noise and impairments, and hear or inspect the reconstructed result.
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
        errorMessage={errorMessage ?? pipeline.simError}
        onDismissError={() => {
          setErrorMessage(null);
          pipeline.setSimError(null);
        }}
        onFileSelected={handleFileSelected}
        onCancelDecoding={handleCancelDecoding}
        onRemoveMedia={handleRemoveMedia}
        playbackSpeed={playbackSpeed}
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
                {mediaKind === 'audio' ? 'Analog Audio Modulation' : 'Analog Raster Video Modulation'}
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
                  onClick={() => applyAudioPreset('ssb-narrow')}
                  className="ml-chip shrink-0 text-xs sm:text-sm"
                >
                  Preset: Narrow SSB + 25 Hz Drift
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

                {/* TX Power Scale follows below */}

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
            /* Analog Raster Video Controls */
            <>
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 sm:flex-wrap sm:pb-0 sm:overflow-visible">
                <button
                  type="button"
                  onClick={() => applyVideoPreset('vsb-broadcast')}
                  className="ml-chip shrink-0 text-xs sm:text-sm"
                >
                  Preset: Broadcast VSB-AM
                </button>
                <button
                  type="button"
                  onClick={() => applyVideoPreset('am-ghosting')}
                  className="ml-chip shrink-0 text-xs sm:text-sm"
                >
                  Preset: AM + Multipath Ghosting
                </button>
                <button
                  type="button"
                  onClick={() => applyVideoPreset('fm-wideband')}
                  className="ml-chip shrink-0 text-xs sm:text-sm"
                >
                  Preset: Wideband FM Video
                </button>
              </div>

              <div className="ml-callout-accent text-sm sm:text-[15px] leading-relaxed text-[var(--ml-text-body)]">
                Video frames are raster-scanned line-by-line into continuous ITU-R BT.601 luminance Y(x) and chrominance U/V(x) signals, bandlimited in MHz, and transmitted via VSB-AM, AM, or wideband FM with a synchronized analog audio subcarrier.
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
                  <span>{mobileModParamsOpen ? 'Hide Video Raster Sliders' : 'Adjust Resolution, FPS & Video BW'}</span>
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
                      Raster Resolution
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
                    <label htmlFor="video-bw-slider" className="text-[var(--ml-text-secondary)] font-medium">
                      Luminance Video Bandwidth (MHz)
                    </label>
                    <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
                      {videoConfig.videoBandwidthMhz.toFixed(1)} MHz
                    </span>
                  </div>
                  <input
                    id="video-bw-slider"
                    type="range"
                    min={1.5}
                    max={6.0}
                    step={0.3}
                    value={videoConfig.videoBandwidthMhz}
                    onChange={(e) =>
                      setVideoConfig((prev) => ({
                        ...prev,
                        videoBandwidthMhz: Number(e.target.value),
                      }))
                    }
                    className="moged-slider w-full"
                  />
                </div>

                {videoConfig.modulation === 'fm' && (
                  <div className="space-y-2 p-3.5 sm:p-4">
                    <div className="flex items-center justify-between gap-2 text-sm sm:text-[15px]">
                      <label htmlFor="video-fm-dev-slider" className="text-[var(--ml-text-secondary)] font-medium">
                        FM Peak Frequency Deviation (Δf)
                      </label>
                      <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
                        {videoConfig.fmDeviationMhz.toFixed(1)} MHz
                      </span>
                    </div>
                    <input
                      id="video-fm-dev-slider"
                      type="range"
                      min={1.5}
                      max={6.0}
                      step={0.3}
                      value={videoConfig.fmDeviationMhz}
                      onChange={(e) =>
                        setVideoConfig((prev) => ({
                          ...prev,
                          fmDeviationMhz: Number(e.target.value),
                        }))
                      }
                      className="moged-slider w-full"
                    />
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2 p-3.5 sm:p-4">
                  <label className="inline-flex min-h-[44px] items-center gap-2.5 text-sm sm:text-[15px] text-[var(--ml-text-secondary)] font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={videoConfig.preEmphasisEnabled}
                      onChange={(e) =>
                        setVideoConfig((prev) => ({
                          ...prev,
                          preEmphasisEnabled: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-[var(--ml-accent)]"
                    />
                    <span>Pre-Emphasis / De-Emphasis</span>
                  </label>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm sm:text-[15px]">
                    <label htmlFor="video-audio-mod" className="text-[var(--ml-text-secondary)] font-medium">
                      Sound Subcarrier
                    </label>
                    <select
                      id="video-audio-mod"
                      value={videoConfig.audioModulation}
                      onChange={(e) =>
                        setVideoConfig((prev) => ({
                          ...prev,
                          audioModulation: e.target.value as 'am' | 'fm',
                        }))
                      }
                      className="ml-select w-full sm:w-auto font-mono text-[var(--ml-accent-text)] cursor-pointer"
                    >
                      <option value="fm" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">FM Audio (Broadcast)</option>
                      <option value="am" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">AM Audio</option>
                    </select>
                  </div>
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

                {/* Phase Offset & Carrier Freq Offset */}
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
                    <label htmlFor="video-sync-lock" className="text-[var(--ml-text-secondary)] font-medium">
                      Receiver Horizontal Sync Lock Strength
                    </label>
                    <span className="rounded-md bg-amber-500/15 px-2 py-0.5 font-mono text-xs font-semibold text-amber-800 dark:text-amber-300 tabular-nums">
                      {Math.round(videoConfig.syncLockStrength * 100)}%
                    </span>
                  </div>
                  <input
                    id="video-sync-lock"
                    type="range"
                    min={0.3}
                    max={1.0}
                    step={0.05}
                    value={videoConfig.syncLockStrength}
                    onChange={(e) =>
                      setVideoConfig((prev) => ({
                        ...prev,
                        syncLockStrength: Number(e.target.value),
                      }))
                    }
                    className="moged-slider w-full"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2 p-3.5 sm:p-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-sm sm:text-[15px]">
                      <label htmlFor="video-phase-offset" className="text-[var(--ml-text-secondary)] font-medium">
                        Chroma Subcarrier Phase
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
                      <span>Multipath Ghosting Echo</span>
                    </label>
                  </div>
                </div>
              </div>
            )}
            </div>
          </div>

          {/* Transmit & Demodulate Action Bar */}
          <div className="border-t border-[var(--ml-border)] pt-5 space-y-3">
            {pipeline.isRunning && (
              <div className="ml-reveal space-y-1.5">
                <div className="flex justify-between text-sm text-[var(--ml-accent-text)]">
                  <span>{pipeline.progressLabel || 'Simulating transmission...'}</span>
                  <span className="font-mono tabular-nums">{pipeline.progressPct}%</span>
                </div>
                <div
                  className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--ml-bg-inset)]"
                  role="progressbar"
                  aria-label={pipeline.progressLabel || 'Simulation progress'}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={pipeline.progressPct}
                >
                  <div
                    className="h-full rounded-full bg-[var(--ml-accent)] transition-all duration-150"
                    style={{ width: `${Math.min(100, Math.max(5, pipeline.progressPct))}%` }}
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
                  Ready for stage-by-stage or full automatic Web Worker processing
                </div>
              )}

              <div className="flex w-full sm:w-auto items-center gap-2">
                {pipeline.isRunning ? (
                  <button
                    type="button"
                    onClick={pipeline.cancelRun}
                    className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-rose-600/50 bg-rose-50 px-5 py-2.5 text-sm sm:text-[15px] font-semibold text-rose-800 hover:bg-rose-100 dark:border-rose-500/50 dark:bg-rose-950/40 dark:text-rose-200 dark:hover:bg-rose-900/50 sm:whitespace-nowrap cursor-pointer"
                  >
                    <Square className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Cancel Simulation</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={mediaKind === 'audio' ? !audioAsset : !videoAsset}
                    onClick={() => pipeline.runAllStages(true)}
                    className="ml-btn-primary min-h-[44px] w-full sm:w-auto rounded-xl px-5 py-2.5 text-sm sm:text-[15px] sm:whitespace-nowrap"
                  >
                    <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {mediaKind === 'audio'
                        ? 'Transmit & Demodulate Audio'
                        : 'Scan, Transmit & Demodulate Video'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Sequential Stage-by-Stage Signal Processing Pipeline */}
      <AnimatedMediaPipeline
        kind={mediaKind}
        hasMedia={mediaKind === 'audio' ? Boolean(audioAsset) : Boolean(videoAsset)}
        audioStages={mediaKind === 'audio' ? liveAudioSnapshots : undefined}
        videoStages={mediaKind === 'video' ? liveVideoSnapshots : undefined}
        audioArtifacts={pipeline.audioArtifacts}
        videoArtifacts={pipeline.videoArtifacts}
        stageStatuses={pipeline.stageStatuses}
        staleFromStage={pipeline.staleFromStage}
        nextStageIdx={pipeline.nextStageIdx}
        isRunning={pipeline.isRunning}
        runMode={pipeline.runMode}
        isPausedAuto={pipeline.isPausedAuto}
        activeProgressPct={pipeline.progressPct}
        activeProgressLabel={pipeline.progressLabel}
        selectedStageIdx={pipeline.selectedStageIdx}
        onSelectStageIdx={pipeline.setSelectedStageIdx}
        onRunNextStage={pipeline.runNextStage}
        onRunAllStages={() => pipeline.runAllStages(false)}
        onPauseAuto={pipeline.pauseAuto}
        onRestartPipeline={pipeline.resetPipeline}
        defaultStageTitles={processGuides.map((g, i) => `${i + 1}. ${g.shortTitle}`)}
        playbackSpeed={playbackSpeed}
        onPlaybackSpeedChange={setPlaybackSpeed}
      />

      {/* 3b. Intermediate Stage Buffer Inspector & Any-Two-Stage A/B Diff */}
      <StageComparisonPanel
        kind={mediaKind}
        selectedStageIdx={pipeline.selectedStageIdx}
        audioArtifacts={pipeline.audioArtifacts}
        videoArtifacts={pipeline.videoArtifacts}
        playbackSpeed={playbackSpeed}
        onPlaybackSpeedChange={setPlaybackSpeed}
        videoFps={videoConfig.fps}
      />

      {/* 4. Synchronized Beginner-Friendly Step-by-Step Process Explanation */}
      <ProcessExplanationPanel
        kind={mediaKind}
        guides={processGuides}
        selectedStageIdx={pipeline.selectedStageIdx}
        onSelectStageIdx={pipeline.setSelectedStageIdx}
        audioStages={mediaKind === 'audio' ? liveAudioSnapshots : undefined}
        videoStages={mediaKind === 'video' ? liveVideoSnapshots : undefined}
      />

      {/* 5. Original vs Recovered End-to-End Evaluation */}
      {pipeline.isRunning &&
      !(mediaKind === 'audio' ? pipeline.audioResult : pipeline.videoResult) &&
      pipeline.selectedStageIdx === 3 ? (
        <MediaComparisonSkeleton kind={mediaKind} />
      ) : (
        (mediaKind === 'audio' ? pipeline.audioResult : pipeline.videoResult) && (
          <div aria-busy={pipeline.isRunning} className="space-y-3">
            {pipeline.isRunning && (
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
                pipeline.isRunning
                  ? 'opacity-60 pointer-events-none transition-opacity duration-150'
                  : 'transition-opacity duration-150'
              }
            >
              {mediaKind === 'audio' && pipeline.audioResult && (
                <AudioComparisonPanel
                  result={pipeline.audioResult}
                  playbackSpeed={playbackSpeed}
                  onPlaybackSpeedChange={setPlaybackSpeed}
                />
              )}
              {mediaKind === 'video' && pipeline.videoResult && (
                <VideoComparisonPanel
                  result={pipeline.videoResult}
                  playbackSpeed={playbackSpeed}
                  onPlaybackSpeedChange={setPlaybackSpeed}
                />
              )}
            </div>
          </div>
        )
      )}

      {/* 6. Controlled Real-Media Trade-off Experiments (A-D) */}
      <RealMediaTradeoffPanel
        audioAsset={audioAsset}
        videoAsset={videoAsset}
        activeMediaKind={mediaKind}
        playbackSpeed={playbackSpeed}
        onPlaybackSpeedChange={setPlaybackSpeed}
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
