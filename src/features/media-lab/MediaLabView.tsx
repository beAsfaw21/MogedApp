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
import { AudioDspComparisonPanel } from '../../components/media/AudioDspComparisonPanel';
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
import {
  executeAudioDspAsync,
  executeVideoFrameDspAsync,
} from '../../services/media/mediaWorkerClient';
import { createDefaultAudioTransmissionConfig } from '../../simulation-engine/mediaAudioDsp';
import { createDefaultAudioDspConfig } from '../../simulation-engine/mediaAudioProcessing';
import {
  createDefaultVideoFrameDspConfig,
  createDefaultVideoTransmissionConfig,
} from '../../simulation-engine/mediaVideoDsp';
import type { PlaybackSpeed } from '../../simulation-engine/playbackClock';
import type {
  AmDetectorType,
  AudioDspConfig,
  AudioDspOperation,
  AudioDspResult,
  AudioLabMode,
  AudioPipelineStageSnapshot,
  AudioProcessingMode,
  AudioSpectrumView,
  AudioTransmissionConfig,
  AudioWindowType,
  DecodedAudioAsset,
  DecodedVideoAsset,
  MediaKind,
  UploadedMediaMetadata,
  VideoAnalogModulation,
  VideoFrameDspConfig,
  VideoFrameOperation,
  VideoLabMode,
  VideoPipelineStageSnapshot,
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
    tag: 'Envelope / Coherent',
    explanation: 'Carrier + both sidebands. Simple envelope detection works for μ ≤ 1.0; coherent detection prevents over-modulation distortion.',
  },
  {
    id: 'dsb-sc',
    label: 'DSB-SC',
    tag: '100% Sideband Pwr',
    explanation: 'Suppresses the carrier (100% power efficiency) and requires phase-locked coherent LO demodulation.',
  },
  {
    id: 'ssb-usb',
    label: 'SSB-USB',
    tag: 'Upper Sideband',
    explanation: 'Cancels the lower sideband via Hilbert phase-shift, halving RF bandwidth to W Hz while keeping 100% sideband power.',
  },
  {
    id: 'ssb-lsb',
    label: 'SSB-LSB',
    tag: 'Lower Sideband',
    explanation: 'Retains only the lower RF sideband via Hilbert subtraction, halving RF bandwidth to W Hz.',
  },
  {
    id: 'vsb-am',
    label: 'VSB-AM',
    tag: 'Vestigial Filter',
    explanation: 'Asymmetric vestigial sideband filter preserves DC/low-frequency waveform integrity without sharp Hilbert cutoffs.',
  },
  {
    id: 'fm',
    label: 'FM (Angle)',
    tag: 'Constant Envelope',
    explanation: 'Trades Carson RF bandwidth 2(Δf + W) for strong noise suppression above the ~10 dB FM threshold.',
  },
  {
    id: 'pm',
    label: 'PM (Angle)',
    tag: 'Phase Mod',
    explanation: 'Modulates instantaneous carrier phase proportionally to message amplitude m(t).',
  },
];

const AUDIO_DSP_OPS: Array<{
  id: AudioDspOperation;
  label: string;
  tag: string;
}> = [
  { id: 'gain', label: 'Gain y[n]=G·x[n]', tag: 'Scaling & Clip' },
  { id: 'lowpass', label: 'Low-Pass Filter', tag: '4th-Ord Butter.' },
  { id: 'highpass', label: 'High-Pass Filter', tag: '4th-Ord Butter.' },
  { id: 'bandpass', label: 'Band-Pass Filter', tag: 'Passband' },
  { id: 'bandstop', label: 'Band-Stop Notch', tag: 'Reject Band' },
  { id: 'awgn', label: 'Add AWGN Noise', tag: 'Exact SNR dB' },
  { id: 'distortion', label: 'Clipping / Tanh', tag: 'THD Harmonics' },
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

const VIDEO_FRAME_OPS: Array<{
  id: VideoFrameOperation;
  label: string;
  detail: string;
}> = [
  { id: 'brightness', label: 'Brightness Y + b', detail: 'Linear luminance shift across frames with [0,255] clip check' },
  { id: 'contrast', label: 'Contrast Scale', detail: 'Expand or compress intensity spread around mid-gray 128' },
  { id: 'grayscale', label: 'BT.601 Grayscale', detail: 'Exact luminance Y = 0.299R + 0.587G + 0.114B projection' },
  { id: 'blur', label: '2D Gaussian LPF', detail: 'Separable spatial smoothing attenuating high-freq edges' },
  { id: 'sharpen', label: 'Unsharp Sharpen', detail: 'High-pass edge boost I + α(I − Gσ*I)' },
  { id: 'noise-denoise', label: 'Noise + Denoise', detail: 'Spatial Gaussian noise + optional LPF MSE reduction' },
  { id: 'temporal', label: 'Temporal IIR', detail: 'Multi-frame recursive filter Y_t = (1−α)I_t + αY_{t−1}' },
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

  const [audioLabMode, setAudioLabMode] = useState<AudioLabMode>('modulation');
  const [videoLabMode, setVideoLabMode] = useState<VideoLabMode>('analog-rf');

  const [audioConfig, setAudioConfig] = useState<AudioTransmissionConfig>(() =>
    createDefaultAudioTransmissionConfig()
  );
  const [audioDspConfig, setAudioDspConfig] = useState<AudioDspConfig>(() =>
    createDefaultAudioDspConfig()
  );
  const [audioDspResult, setAudioDspResult] = useState<AudioDspResult | null>(null);
  const [isRunningAudioDsp, setIsRunningAudioDsp] = useState(false);

  const [videoConfig, setVideoConfig] = useState<VideoTransmissionConfig>(() =>
    createDefaultVideoTransmissionConfig()
  );
  const [videoFrameDspConfig, setVideoFrameDspConfig] = useState<VideoFrameDspConfig>(() =>
    createDefaultVideoFrameDspConfig()
  );
  const [videoFrameDspResult, setVideoFrameDspResult] = useState<VideoTransmissionResult | null>(null);
  const [isRunningVideoDsp, setIsRunningVideoDsp] = useState(false);
  const [videoDspProgressPct, setVideoDspProgressPct] = useState(0);
  const [videoDspProgressLabel, setVideoDspProgressLabel] = useState('');

  const [mobileModParamsOpen, setMobileModParamsOpen] = useState<boolean>(false);
  const [mobileChannelOpen, setMobileChannelOpen] = useState<boolean>(false);
  const [justReset, setJustReset] = useState<boolean>(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<PlaybackSpeed>(1);

  const decodeAbortRef = useRef<AbortController | null>(null);
  const dspAbortRef = useRef<AbortController | null>(null);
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
      dspAbortRef.current?.abort();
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
    setAudioDspResult(null);
    setVideoFrameDspResult(null);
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
    setAudioDspResult(null);
    setVideoFrameDspResult(null);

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
        const activeFps = videoLabMode === 'frame-dsp' ? videoFrameDspConfig.fps : videoConfig.fps;
        const activeTier =
          videoLabMode === 'frame-dsp' ? videoFrameDspConfig.resolutionTier : videoConfig.resolutionTier;
        const decoded = await decodeVideoFileInBrowser(
          selectedFile,
          maxSizeMb,
          activeFps,
          activeTier,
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

  const handleSyntheticAudioGenerated = (decoded: {
    metadata: UploadedMediaMetadata;
    audio: DecodedAudioAsset;
  }) => {
    setErrorMessage(null);
    pipeline.resetPipeline();
    setAudioDspResult(null);
    revokeOldUrl(metadata);
    onUpdateSharedMedia({
      mediaKind: 'audio',
      file: null,
      metadata: decoded.metadata,
      audioAsset: decoded.audio,
      videoAsset: null,
    });
  };

  const handleRunAudioDsp = async () => {
    if (!audioAsset || isRunningAudioDsp) return;
    setErrorMessage(null);
    dspAbortRef.current?.abort();
    const ctrl = new AbortController();
    dspAbortRef.current = ctrl;
    setIsRunningAudioDsp(true);
    try {
      const res = await executeAudioDspAsync(
        audioAsset.samples,
        audioAsset.sampleRateHz,
        audioDspConfig,
        { signal: ctrl.signal }
      );
      if (!ctrl.signal.aborted) {
        setAudioDspResult(res);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Audio DSP failed.';
      if (msg !== 'CANCELLED') setErrorMessage(msg);
    } finally {
      setIsRunningAudioDsp(false);
    }
  };

  const handleRunVideoFrameDsp = async () => {
    if (!videoAsset || isRunningVideoDsp) return;
    setErrorMessage(null);
    dspAbortRef.current?.abort();
    const ctrl = new AbortController();
    dspAbortRef.current = ctrl;
    setIsRunningVideoDsp(true);
    setVideoDspProgressPct(8);
    setVideoDspProgressLabel('Preparing video frames...');
    try {
      let activeVideo = videoAsset;
      const targetW =
        videoFrameDspConfig.resolutionTier === 'compact'
          ? 128
          : videoFrameDspConfig.resolutionTier === 'standard'
            ? 192
            : 256;
      if (
        file &&
        (Math.abs(videoAsset.fps - videoFrameDspConfig.fps) > 0.75 ||
          videoAsset.analysisWidth !== targetW)
      ) {
        const reDecoded = await decodeVideoFileInBrowser(
          file,
          maxSizeMb,
          videoFrameDspConfig.fps,
          videoFrameDspConfig.resolutionTier,
          (pct, msg) => {
            setVideoDspProgressPct(Math.round(pct * 0.3));
            setVideoDspProgressLabel(msg);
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

      const res = await executeVideoFrameDspAsync(
        activeVideo.frames,
        activeVideo.audio,
        videoFrameDspConfig,
        {
          signal: ctrl.signal,
          onProgress: (pct, msg) => {
            setVideoDspProgressPct(pct);
            setVideoDspProgressLabel(msg);
          },
        }
      );
      if (!ctrl.signal.aborted) {
        setVideoFrameDspResult(res);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Video DSP failed.';
      if (msg !== 'CANCELLED') setErrorMessage(msg);
    } finally {
      setIsRunningVideoDsp(false);
      setVideoDspProgressPct(0);
      setVideoDspProgressLabel('');
    }
  };

  const handleCancelDecoding = () => {
    decodeAbortRef.current?.abort();
    setIsDecoding(false);
    setDecodeProgressPct(0);
  };

  const handleRemoveMedia = () => {
    pipeline.resetPipeline();
    setAudioDspResult(null);
    setVideoFrameDspResult(null);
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
        onSyntheticAudioGenerated={handleSyntheticAudioGenerated}
        playbackSpeed={playbackSpeed}
      />

      {/* 2. Communication System Configuration + Channel Impairments / Direct DSP */}
      <section
        className="grid gap-4 sm:gap-6 lg:grid-cols-12"
        aria-label="Communication link and DSP configuration"
      >
        {/* Left: Transmitter & Modulation / Direct DSP */}
        <div className="ml-card min-w-0 lg:col-span-6 rounded-2xl border p-4 sm:p-6 lg:p-7 space-y-4 sm:space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--ml-border-subtle)] pb-3.5">
            <div>
              <div className="ml-kicker flex items-center gap-1.5">
                <Sliders className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Step 02 · Processing &amp; Transmitter</span>
              </div>
              <h2 className="mt-1 ml-h2">
                {mediaKind === 'audio'
                  ? audioLabMode === 'modulation'
                    ? 'Analog Audio Modulation'
                    : 'Audio Signal Processing (DSP)'
                  : videoLabMode === 'analog-rf'
                    ? 'Analog Raster Video Modulation'
                    : 'Video Frame Processing (DSP)'}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="ml-segmented" role="group" aria-label="Laboratory mode">
                {mediaKind === 'audio' ? (
                  <>
                    <button
                      type="button"
                      aria-pressed={audioLabMode === 'modulation'}
                      data-active={audioLabMode === 'modulation'}
                      onClick={() => setAudioLabMode('modulation')}
                      className="ml-segmented-tab !min-h-[36px] !px-2.5 text-xs"
                    >
                      Analog Modulation
                    </button>
                    <button
                      type="button"
                      aria-pressed={audioLabMode === 'dsp'}
                      data-active={audioLabMode === 'dsp'}
                      onClick={() => setAudioLabMode('dsp')}
                      className="ml-segmented-tab !min-h-[36px] !px-2.5 text-xs"
                    >
                      Audio DSP
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      aria-pressed={videoLabMode === 'analog-rf'}
                      data-active={videoLabMode === 'analog-rf'}
                      onClick={() => setVideoLabMode('analog-rf')}
                      className="ml-segmented-tab !min-h-[36px] !px-2.5 text-xs"
                    >
                      Analog RF
                    </button>
                    <button
                      type="button"
                      aria-pressed={videoLabMode === 'frame-dsp'}
                      data-active={videoLabMode === 'frame-dsp'}
                      onClick={() => setVideoLabMode('frame-dsp')}
                      className="ml-segmented-tab !min-h-[36px] !px-2.5 text-xs"
                    >
                      Frame DSP
                    </button>
                  </>
                )}
              </div>

              <span className="sr-only" role="status" aria-live="polite">
                {justReset ? 'Transmitter and channel defaults restored.' : ''}
              </span>
              <button
                type="button"
                onClick={() => {
                  if (mediaKind === 'audio') {
                    setAudioConfig(createDefaultAudioTransmissionConfig());
                    setAudioDspConfig(createDefaultAudioDspConfig());
                  } else {
                    setVideoConfig(createDefaultVideoTransmissionConfig());
                    setVideoFrameDspConfig(createDefaultVideoFrameDspConfig());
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

          {mediaKind === 'audio' && audioLabMode === 'dsp' ? (
            <>
              <div className="ml-callout-accent text-sm sm:text-[15px] leading-relaxed text-[var(--ml-text-body)]">
                Apply exact discrete-time operations directly to your un-normalized audio samples y[n] and inspect amplitude scaling, Butterworth |H(f)| filter responses, additive SNR verification, and nonlinear THD harmonics.
              </div>
              <div className="flex overflow-x-auto no-scrollbar snap-x snap-mandatory gap-2.5 pb-1 sm:grid sm:grid-cols-2 sm:overflow-visible sm:pb-0">
                {AUDIO_DSP_OPS.map((op) => {
                  const selected = audioDspConfig.operation === op.id;
                  return (
                    <button
                      key={op.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setAudioDspConfig((prev) => ({ ...prev, operation: op.id }))}
                      className={`shrink-0 w-[205px] snap-start sm:w-auto min-w-0 min-h-[44px] rounded-xl border p-3 text-left transition-all cursor-pointer ${
                        selected
                          ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)] ring-1 ring-[var(--ml-accent)]/30 text-[var(--ml-text-primary)]'
                          : 'ml-panel ml-card-interactive text-[var(--ml-text-secondary)]'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-2 text-sm font-semibold">
                        <span className="truncate">{op.label}</span>
                        <span className="font-mono text-[11px] text-[var(--ml-accent-text)] shrink-0">{op.tag}</span>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="ml-panel rounded-xl border divide-y divide-[var(--ml-border-subtle)]">
                <div className="grid gap-3 sm:grid-cols-2 p-3.5 sm:p-4">
                  <label className="space-y-1 text-xs sm:text-sm">
                    <span className="font-medium text-[var(--ml-text-secondary)]">Spectrum View</span>
                    <select
                      value={audioDspConfig.spectrumView}
                      onChange={(e) =>
                        setAudioDspConfig((prev) => ({
                          ...prev,
                          spectrumView: e.target.value as AudioSpectrumView,
                        }))
                      }
                      className="ml-select w-full font-mono text-[var(--ml-accent-text)]"
                    >
                      <option value="one-sided" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">One-Sided [0, fs/2]</option>
                      <option value="two-sided" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Two-Sided [-fs/2, +fs/2]</option>
                    </select>
                  </label>

                  <label className="space-y-1 text-xs sm:text-sm">
                    <span className="font-medium text-[var(--ml-text-secondary)]">FFT Window</span>
                    <select
                      value={audioDspConfig.windowType}
                      onChange={(e) =>
                        setAudioDspConfig((prev) => ({
                          ...prev,
                          windowType: e.target.value as AudioWindowType,
                        }))
                      }
                      className="ml-select w-full font-mono text-[var(--ml-accent-text)]"
                    >
                      <option value="hann" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Hann (Low Leakage)</option>
                      <option value="rectangular" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Rectangular (Narrow Lobe)</option>
                    </select>
                  </label>
                </div>

                {audioDspConfig.operation === 'gain' && (
                  <div className="space-y-2 p-3.5 sm:p-4">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-[var(--ml-text-secondary)]">Linear Gain Factor G</span>
                      <span className="font-mono font-semibold text-[var(--ml-accent-text)]">{audioDspConfig.gainFactor.toFixed(2)}×</span>
                    </div>
                    <input
                      type="range"
                      min={0.1}
                      max={3.0}
                      step={0.05}
                      value={audioDspConfig.gainFactor}
                      onChange={(e) => setAudioDspConfig((p) => ({ ...p, gainFactor: Number(e.target.value) }))}
                      aria-label="Audio DSP gain factor"
                      className="moged-slider w-full"
                    />
                  </div>
                )}

                {(audioDspConfig.operation === 'lowpass' || audioDspConfig.operation === 'highpass') && (
                  <div className="space-y-2 p-3.5 sm:p-4">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-[var(--ml-text-secondary)]">-3 dB Cutoff Frequency fc</span>
                      <span className="font-mono font-semibold text-[var(--ml-accent-text)]">{audioDspConfig.cutoffHz} Hz</span>
                    </div>
                    <input
                      type="range"
                      min={150}
                      max={7000}
                      step={50}
                      value={audioDspConfig.cutoffHz}
                      onChange={(e) => setAudioDspConfig((p) => ({ ...p, cutoffHz: Number(e.target.value) }))}
                      aria-label="Filter cutoff frequency in Hz"
                      className="moged-slider w-full"
                    />
                  </div>
                )}

                {(audioDspConfig.operation === 'bandpass' || audioDspConfig.operation === 'bandstop') && (
                  <div className="grid gap-3.5 sm:grid-cols-2 p-3.5 sm:p-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs sm:text-sm">
                        <span className="font-medium text-[var(--ml-text-secondary)]">Low Cutoff (f_L)</span>
                        <span className="font-mono font-semibold text-[var(--ml-accent-text)]">{audioDspConfig.lowCutoffHz} Hz</span>
                      </div>
                      <input
                        type="range"
                        min={100}
                        max={4000}
                        step={50}
                        value={audioDspConfig.lowCutoffHz}
                        onChange={(e) => {
                          const nextLow = Number(e.target.value);
                          setAudioDspConfig((p) => ({
                            ...p,
                            lowCutoffHz: nextLow,
                            highCutoffHz: Math.max(nextLow + 150, p.highCutoffHz),
                          }));
                        }}
                        aria-label="Low cutoff frequency in Hz"
                        className="moged-slider w-full"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs sm:text-sm">
                        <span className="font-medium text-[var(--ml-text-secondary)]">High Cutoff (f_H)</span>
                        <span className="font-mono font-semibold text-[var(--ml-accent-text)]">{audioDspConfig.highCutoffHz} Hz</span>
                      </div>
                      <input
                        type="range"
                        min={300}
                        max={7500}
                        step={50}
                        value={audioDspConfig.highCutoffHz}
                        onChange={(e) => {
                          const nextHigh = Number(e.target.value);
                          setAudioDspConfig((p) => ({
                            ...p,
                            highCutoffHz: Math.max(p.lowCutoffHz + 150, nextHigh),
                          }));
                        }}
                        aria-label="High cutoff frequency in Hz"
                        className="moged-slider w-full"
                      />
                    </div>
                  </div>
                )}

                {audioDspConfig.operation === 'awgn' && (
                  <div className="space-y-2 p-3.5 sm:p-4">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-[var(--ml-text-secondary)]">Target AWGN SNR</span>
                      <span className="font-mono font-semibold text-[var(--ml-accent-text)]">{audioDspConfig.targetSnrDb.toFixed(1)} dB</span>
                    </div>
                    <input
                      type="range"
                      min={-5}
                      max={35}
                      step={0.5}
                      value={audioDspConfig.targetSnrDb}
                      onChange={(e) => setAudioDspConfig((p) => ({ ...p, targetSnrDb: Number(e.target.value) }))}
                      aria-label="Target AWGN SNR in dB"
                      className="moged-slider w-full"
                    />
                  </div>
                )}

                {audioDspConfig.operation === 'distortion' && (
                  <div className="space-y-3 p-3.5 sm:p-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="space-y-1 text-xs sm:text-sm">
                        <span className="font-medium text-[var(--ml-text-secondary)]">Nonlinearity</span>
                        <select
                          value={audioDspConfig.distortionType}
                          onChange={(e) =>
                            setAudioDspConfig((p) => ({
                              ...p,
                              distortionType: e.target.value as 'hard-clip' | 'soft-tanh',
                            }))
                          }
                          className="ml-select w-full font-mono text-[var(--ml-accent-text)]"
                        >
                          <option value="hard-clip" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Hard Clipping</option>
                          <option value="soft-tanh" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Soft tanh Saturation</option>
                        </select>
                      </label>
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs sm:text-sm">
                          <span className="font-medium text-[var(--ml-text-secondary)]">Pre-Drive Gain</span>
                          <span className="font-mono font-semibold text-[var(--ml-accent-text)]">{audioDspConfig.distortionDrive.toFixed(1)}×</span>
                        </div>
                        <input
                          type="range"
                          min={1.0}
                          max={6.0}
                          step={0.2}
                          value={audioDspConfig.distortionDrive}
                          onChange={(e) => setAudioDspConfig((p) => ({ ...p, distortionDrive: Number(e.target.value) }))}
                          aria-label="Distortion pre-drive gain"
                          className="moged-slider w-full"
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs sm:text-sm">
                        <span className="font-medium text-[var(--ml-text-secondary)]">Clip / Saturation Threshold τ</span>
                        <span className="font-mono font-semibold text-[var(--ml-accent-text)]">{audioDspConfig.distortionThreshold.toFixed(2)} V</span>
                      </div>
                      <input
                        type="range"
                        min={0.1}
                        max={0.95}
                        step={0.05}
                        value={audioDspConfig.distortionThreshold}
                        onChange={(e) => setAudioDspConfig((p) => ({ ...p, distortionThreshold: Number(e.target.value) }))}
                        aria-label="Distortion threshold in volts"
                        className="moged-slider w-full"
                      />
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : mediaKind === 'audio' ? (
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
                <div className="space-y-3 p-3.5 sm:p-4 text-sm sm:text-[15px]">
                  <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-4">
                    <label htmlFor="audio-sample-rate" className="text-[var(--ml-text-secondary)] font-medium">
                      Baseband Processing Rate
                    </label>
                    <select
                      id="audio-sample-rate"
                      disabled={Boolean(audioConfig.preserveNativeRate)}
                      value={audioConfig.basebandSampleRateHz}
                      onChange={(e) =>
                        setAudioConfig((prev) => ({
                          ...prev,
                          basebandSampleRateHz: Number(e.target.value) as 8000 | 12000 | 16000,
                        }))
                      }
                      className="ml-select w-full sm:w-auto font-mono text-[var(--ml-accent-text)] cursor-pointer disabled:opacity-50"
                    >
                      <option value={8000} className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">8,000 Hz (Voice Band)</option>
                      <option value={12000} className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">12,000 Hz (Wide Speech)</option>
                      <option value={16000} className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">16,000 Hz (High Fidelity)</option>
                    </select>
                  </div>
                  <label className="inline-flex items-center gap-2.5 text-xs sm:text-sm text-[var(--ml-text-secondary)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(audioConfig.preserveNativeRate)}
                      onChange={(e) =>
                        setAudioConfig((prev) => ({
                          ...prev,
                          preserveNativeRate: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-[var(--ml-accent)]"
                    />
                    <span>Preserve Native Audio Sample Rate (no baseband resampling)</span>
                  </label>
                </div>

                {audioConfig.mode === 'am' && (
                  <div className="space-y-3 p-3.5 sm:p-4">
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
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm pt-1">
                      <span className="font-medium text-[var(--ml-text-secondary)]">AM Demodulator</span>
                      <div className="ml-segmented">
                        {(['envelope', 'coherent'] as AmDetectorType[]).map((det) => (
                          <button
                            key={det}
                            type="button"
                            aria-pressed={(audioConfig.amDetectorType ?? 'envelope') === det}
                            data-active={(audioConfig.amDetectorType ?? 'envelope') === det}
                            onClick={() => setAudioConfig((prev) => ({ ...prev, amDetectorType: det }))}
                            className="ml-segmented-tab !min-h-[34px] !px-2.5 text-xs"
                          >
                            {det === 'envelope' ? 'Envelope Diode' : 'Coherent Sync'}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {audioConfig.mode === 'fm' && (
                  <div className="space-y-3 p-3.5 sm:p-4">
                    <div className="flex items-center justify-between gap-2 text-sm sm:text-[15px]">
                      <label htmlFor="fm-beta-slider" className="text-[var(--ml-text-secondary)] font-medium">
                        FM Modulation Index (β)
                      </label>
                      <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
                        β = {audioConfig.fmBeta.toFixed(1)}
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
                        setAudioConfig((prev) => ({ ...prev, fmBeta: Number(e.target.value), fmDeviationHz: undefined }))
                      }
                      className="moged-slider w-full"
                    />
                    <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                      <label htmlFor="fm-dev-slider" className="text-[var(--ml-text-secondary)] font-medium">
                        Explicit Peak Deviation Δf (optional)
                      </label>
                      <span className="font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
                        {audioConfig.fmDeviationHz ? `${audioConfig.fmDeviationHz} Hz` : 'Auto from β'}
                      </span>
                    </div>
                    <input
                      id="fm-dev-slider"
                      type="range"
                      min={0}
                      max={8000}
                      step={250}
                      value={audioConfig.fmDeviationHz ?? 0}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setAudioConfig((prev) => ({
                          ...prev,
                          fmDeviationHz: v > 0 ? v : undefined,
                        }));
                      }}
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

                {/* TX Power Scale + Spectrum Display Options */}
                <div className="space-y-3 p-3.5 sm:p-4">
                  <div className="flex items-center justify-between gap-2 text-sm sm:text-[15px]">
                    <label htmlFor="audio-tx-power" className="text-[var(--ml-text-secondary)] font-medium">
                      Carrier Amplitude Scale (A_c)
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
                  <div className="grid gap-3 sm:grid-cols-2 pt-1">
                    <label className="space-y-1 text-xs">
                      <span className="font-medium text-[var(--ml-text-secondary)]">Spectrum Axis</span>
                      <select
                        value={audioConfig.spectrumView ?? 'one-sided'}
                        onChange={(e) =>
                          setAudioConfig((prev) => ({
                            ...prev,
                            spectrumView: e.target.value as AudioSpectrumView,
                          }))
                        }
                        className="ml-select w-full font-mono text-[var(--ml-accent-text)]"
                      >
                        <option value="one-sided" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">One-Sided [0, fs/2]</option>
                        <option value="two-sided" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Two-Sided [-fs/2, +fs/2]</option>
                      </select>
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="font-medium text-[var(--ml-text-secondary)]">FFT Window</span>
                      <select
                        value={audioConfig.windowType ?? 'hann'}
                        onChange={(e) =>
                          setAudioConfig((prev) => ({
                            ...prev,
                            windowType: e.target.value as AudioWindowType,
                          }))
                        }
                        className="ml-select w-full font-mono text-[var(--ml-accent-text)]"
                      >
                        <option value="hann" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Hann Window</option>
                        <option value="rectangular" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Rectangular</option>
                      </select>
                    </label>
                  </div>
                </div>
              </div>
            </>
          ) : videoLabMode === 'frame-dsp' ? (
            /* Frame Processing DSP Controls */
            <>
              <div className="ml-callout-accent text-sm sm:text-[15px] leading-relaxed text-[var(--ml-text-body)]">
                Apply spatial &amp; temporal pixel-domain filters in chronological frame order and inspect MSE, PSNR, SSIM, and BT.601 luminance histograms.
              </div>
              <div className="flex overflow-x-auto no-scrollbar snap-x snap-mandatory gap-2.5 pb-1 sm:grid sm:grid-cols-2 sm:gap-2.5 sm:overflow-visible sm:pb-0">
                {VIDEO_FRAME_OPS.map((op) => {
                  const selected = videoFrameDspConfig.operation === op.id;
                  return (
                    <button
                      key={op.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setVideoFrameDspConfig((prev) => ({ ...prev, operation: op.id }))}
                      className={`shrink-0 w-[210px] snap-start sm:w-auto min-w-0 rounded-xl border p-3 text-left transition-all cursor-pointer ${
                        selected
                          ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)] ring-1 ring-[var(--ml-accent)]/30 text-[var(--ml-text-primary)]'
                          : 'ml-panel ml-card-interactive text-[var(--ml-text-secondary)]'
                      }`}
                    >
                      <div className="text-sm font-semibold text-[var(--ml-accent-text)]">{op.label}</div>
                      <div className="mt-0.5 text-xs leading-snug text-[var(--ml-text-muted)]">{op.detail}</div>
                    </button>
                  );
                })}
              </div>

              <div className="ml-panel rounded-xl border divide-y divide-[var(--ml-border-subtle)]">
                <div className="grid gap-4 sm:grid-cols-2 p-3.5 sm:p-4">
                  <label className="space-y-1 text-xs sm:text-sm">
                    <span className="font-medium text-[var(--ml-text-secondary)]">Frame Resolution</span>
                    <select
                      value={videoFrameDspConfig.resolutionTier}
                      onChange={(e) =>
                        setVideoFrameDspConfig((prev) => ({
                          ...prev,
                          resolutionTier: e.target.value as VideoFrameDspConfig['resolutionTier'],
                        }))
                      }
                      className="ml-select w-full font-mono text-[var(--ml-accent-text)]"
                    >
                      <option value="compact" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Compact (128w · Fast)</option>
                      <option value="standard" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Standard (192w)</option>
                      <option value="detailed" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Detailed (256w)</option>
                    </select>
                  </label>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs sm:text-sm">
                      <span className="font-medium text-[var(--ml-text-secondary)]">Sample FPS</span>
                      <span className="font-mono font-semibold text-[var(--ml-accent-text)]">{videoFrameDspConfig.fps} fps</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={10}
                      step={1}
                      value={videoFrameDspConfig.fps}
                      onChange={(e) => setVideoFrameDspConfig((p) => ({ ...p, fps: Number(e.target.value) }))}
                      aria-label="Video DSP sample FPS"
                      className="moged-slider w-full"
                    />
                  </div>
                </div>

                {videoFrameDspConfig.operation === 'brightness' && (
                  <div className="space-y-2 p-3.5 sm:p-4">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-[var(--ml-text-secondary)]">Brightness Offset b</span>
                      <span className="font-mono font-semibold text-[var(--ml-accent-text)]">
                        {videoFrameDspConfig.brightnessOffset > 0 ? `+${videoFrameDspConfig.brightnessOffset}` : videoFrameDspConfig.brightnessOffset}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-80}
                      max={80}
                      step={4}
                      value={videoFrameDspConfig.brightnessOffset}
                      onChange={(e) => setVideoFrameDspConfig((p) => ({ ...p, brightnessOffset: Number(e.target.value) }))}
                      aria-label="Brightness offset"
                      className="moged-slider w-full"
                    />
                  </div>
                )}

                {videoFrameDspConfig.operation === 'contrast' && (
                  <div className="space-y-2 p-3.5 sm:p-4">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-[var(--ml-text-secondary)]">Contrast Scale Factor c</span>
                      <span className="font-mono font-semibold text-[var(--ml-accent-text)]">{videoFrameDspConfig.contrastFactor.toFixed(2)}×</span>
                    </div>
                    <input
                      type="range"
                      min={0.3}
                      max={2.2}
                      step={0.05}
                      value={videoFrameDspConfig.contrastFactor}
                      onChange={(e) => setVideoFrameDspConfig((p) => ({ ...p, contrastFactor: Number(e.target.value) }))}
                      aria-label="Contrast scale factor"
                      className="moged-slider w-full"
                    />
                  </div>
                )}

                {videoFrameDspConfig.operation === 'blur' && (
                  <div className="space-y-2 p-3.5 sm:p-4">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-[var(--ml-text-secondary)]">Gaussian Blur Radius σ</span>
                      <span className="font-mono font-semibold text-[var(--ml-accent-text)]">{videoFrameDspConfig.blurSigma.toFixed(2)} px</span>
                    </div>
                    <input
                      type="range"
                      min={0.6}
                      max={2.4}
                      step={0.1}
                      value={videoFrameDspConfig.blurSigma}
                      onChange={(e) => setVideoFrameDspConfig((p) => ({ ...p, blurSigma: Number(e.target.value) }))}
                      aria-label="Gaussian blur sigma"
                      className="moged-slider w-full"
                    />
                  </div>
                )}

                {videoFrameDspConfig.operation === 'sharpen' && (
                  <div className="space-y-2 p-3.5 sm:p-4">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-[var(--ml-text-secondary)]">Unsharp Mask Amount α</span>
                      <span className="font-mono font-semibold text-[var(--ml-accent-text)]">{videoFrameDspConfig.sharpenAmount.toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min={0.2}
                      max={2.0}
                      step={0.1}
                      value={videoFrameDspConfig.sharpenAmount}
                      onChange={(e) => setVideoFrameDspConfig((p) => ({ ...p, sharpenAmount: Number(e.target.value) }))}
                      aria-label="Sharpen amount"
                      className="moged-slider w-full"
                    />
                  </div>
                )}

                {videoFrameDspConfig.operation === 'noise-denoise' && (
                  <div className="space-y-3 p-3.5 sm:p-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium text-[var(--ml-text-secondary)]">Gaussian Pixel Noise σ</span>
                        <span className="font-mono font-semibold text-[var(--ml-accent-text)]">{videoFrameDspConfig.noiseStdDev}</span>
                      </div>
                      <input
                        type="range"
                        min={5}
                        max={40}
                        step={1}
                        value={videoFrameDspConfig.noiseStdDev}
                        onChange={(e) => setVideoFrameDspConfig((p) => ({ ...p, noiseStdDev: Number(e.target.value) }))}
                        aria-label="Spatial Gaussian noise standard deviation"
                        className="moged-slider w-full"
                      />
                    </div>
                    <label className="inline-flex items-center gap-2.5 text-sm text-[var(--ml-text-secondary)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={videoFrameDspConfig.denoiseEnabled}
                        onChange={(e) => setVideoFrameDspConfig((p) => ({ ...p, denoiseEnabled: e.target.checked }))}
                        className="h-4 w-4 accent-[var(--ml-accent)]"
                      />
                      <span>Apply Spatial Gaussian Denoising LPF</span>
                    </label>
                  </div>
                )}

                {videoFrameDspConfig.operation === 'temporal' && (
                  <div className="space-y-2 p-3.5 sm:p-4">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-[var(--ml-text-secondary)]">Temporal Persistence α</span>
                      <span className="font-mono font-semibold text-[var(--ml-accent-text)]">{videoFrameDspConfig.temporalAlpha.toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min={0.15}
                      max={0.85}
                      step={0.05}
                      value={videoFrameDspConfig.temporalAlpha}
                      onChange={(e) => setVideoFrameDspConfig((p) => ({ ...p, temporalAlpha: Number(e.target.value) }))}
                      aria-label="Temporal IIR alpha"
                      className="moged-slider w-full"
                    />
                  </div>
                )}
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
                  <span>
                    {(mediaKind === 'audio' && audioLabMode === 'dsp') || (mediaKind === 'video' && videoLabMode === 'frame-dsp')
                      ? 'Step 03 · Execution & Diagnostics'
                      : 'Step 03 · Channel'}
                  </span>
                </div>
                <h2 className="mt-1 ml-h2">
                  {(mediaKind === 'audio' && audioLabMode === 'dsp') || (mediaKind === 'video' && videoLabMode === 'frame-dsp')
                    ? 'Direct DSP Run & Measurement Notes'
                    : 'Channel & Receiver Impairments'}
                </h2>
              </div>
              {((mediaKind === 'audio' && audioLabMode === 'modulation') || (mediaKind === 'video' && videoLabMode === 'analog-rf')) && (
                <span className="lg:hidden rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums shrink-0">
                  SNR {mediaKind === 'audio' ? audioConfig.channel.snrDb.toFixed(0) : videoConfig.channel.snrDb.toFixed(0)} dB
                </span>
              )}
            </div>

            {(mediaKind === 'audio' && audioLabMode === 'dsp') ? (
              <div className="ml-panel rounded-xl border p-4 space-y-3 text-sm text-[var(--ml-text-body)]">
                <div className="font-semibold text-[var(--ml-accent-text)]">Audio DSP Scientific Checks</div>
                <ul className="space-y-1.5 list-disc pl-5 text-xs sm:text-sm">
                  <li>Original signal amplitude is never silently normalized—you can verify exact voltage scaling y[n] = G·x[n] and rail clipping above ±1.0 V.</li>
                  <li>Filters run zero-phase forward-backward IIR so time waveforms align sample-for-sample with the input, overlaid with analytical |H(f)|.</li>
                  <li>Spectrum resolution Δf = fs / N_FFT and dominant frequency use parabolic sub-bin interpolation.</li>
                </ul>
              </div>
            ) : (mediaKind === 'video' && videoLabMode === 'frame-dsp') ? (
              <div className="ml-panel rounded-xl border p-4 space-y-3 text-sm text-[var(--ml-text-body)]">
                <div className="font-semibold text-[var(--ml-accent-text)]">Video Frame DSP Scientific Checks</div>
                <ul className="space-y-1.5 list-disc pl-5 text-xs sm:text-sm">
                  <li>Frames are processed strictly in extracted chronological RGB/BT.601 luminance order.</li>
                  <li>Compare Original vs Processed using 3-Up + |Δ|×4 Error Map, Interactive Split-Screen Wipe, and 32-bin Luminance Histogram.</li>
                  <li>MSE, PSNR, and SSIM quantify pixel fidelity relative to the extracted input frames rather than subjective appeal.</li>
                </ul>
              </div>
            ) : (
            <>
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
            </>
            )}
          </div>

          {/* Transmit & Demodulate / Run DSP Action Bar */}
          <div className="border-t border-[var(--ml-border)] pt-5 space-y-3">
            {(pipeline.isRunning || isRunningVideoDsp) && (
              <div className="ml-reveal space-y-1.5">
                <div className="flex justify-between text-sm text-[var(--ml-accent-text)]">
                  <span>{(isRunningVideoDsp ? videoDspProgressLabel : pipeline.progressLabel) || 'Processing...'}</span>
                  <span className="font-mono tabular-nums">{isRunningVideoDsp ? videoDspProgressPct : pipeline.progressPct}%</span>
                </div>
                <div
                  className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--ml-bg-inset)]"
                  role="progressbar"
                  aria-label="Simulation progress"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={isRunningVideoDsp ? videoDspProgressPct : pipeline.progressPct}
                >
                  <div
                    className="h-full rounded-full bg-[var(--ml-accent)] transition-all duration-150"
                    style={{ width: `${Math.min(100, Math.max(5, isRunningVideoDsp ? videoDspProgressPct : pipeline.progressPct))}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              {!(audioAsset || videoAsset) ? (
                <div className="flex items-center gap-2 text-sm text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {mediaKind === 'audio'
                      ? 'Upload an audio file or load a test signal above to begin.'
                      : 'Upload a video clip above to begin.'}
                  </span>
                </div>
              ) : (
                <div className="text-sm text-[var(--ml-text-muted)]">
                  Ready for local browser Web Worker execution
                </div>
              )}

              <div className="flex w-full sm:w-auto items-center gap-2">
                {mediaKind === 'audio' && audioLabMode === 'dsp' ? (
                  <button
                    type="button"
                    disabled={!audioAsset || isRunningAudioDsp}
                    onClick={handleRunAudioDsp}
                    className="ml-btn-primary min-h-[44px] w-full sm:w-auto rounded-xl px-5 py-2.5 text-sm sm:text-[15px] sm:whitespace-nowrap disabled:opacity-40"
                  >
                    {isRunningAudioDsp ? (
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                    ) : (
                      <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
                    )}
                    <span>{isRunningAudioDsp ? 'Applying DSP...' : 'Apply Audio DSP Operation'}</span>
                  </button>
                ) : mediaKind === 'video' && videoLabMode === 'frame-dsp' ? (
                  isRunningVideoDsp ? (
                    <button
                      type="button"
                      onClick={() => dspAbortRef.current?.abort()}
                      className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-rose-600/50 bg-rose-50 px-5 py-2.5 text-sm font-semibold text-rose-800 dark:bg-rose-950/40 dark:text-rose-200 cursor-pointer"
                    >
                      <Square className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Cancel Frame DSP</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!videoAsset}
                      onClick={handleRunVideoFrameDsp}
                      className="ml-btn-primary min-h-[44px] w-full sm:w-auto rounded-xl px-5 py-2.5 text-sm sm:text-[15px] sm:whitespace-nowrap disabled:opacity-40"
                    >
                      <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Apply Video Frame DSP</span>
                    </button>
                  )
                ) : pipeline.isRunning ? (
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

      {/* 3. Sequential Stage-by-Stage Signal Processing Pipeline (Shown in Modulation / Analog RF modes) */}
      {((mediaKind === 'audio' && audioLabMode === 'modulation') ||
        (mediaKind === 'video' && videoLabMode === 'analog-rf')) && (
        <>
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

          <StageComparisonPanel
            kind={mediaKind}
            selectedStageIdx={pipeline.selectedStageIdx}
            audioArtifacts={pipeline.audioArtifacts}
            videoArtifacts={pipeline.videoArtifacts}
            playbackSpeed={playbackSpeed}
            onPlaybackSpeedChange={setPlaybackSpeed}
            videoFps={videoConfig.fps}
          />

          <ProcessExplanationPanel
            kind={mediaKind}
            guides={processGuides}
            selectedStageIdx={pipeline.selectedStageIdx}
            onSelectStageIdx={pipeline.setSelectedStageIdx}
            audioStages={mediaKind === 'audio' ? liveAudioSnapshots : undefined}
            videoStages={mediaKind === 'video' ? liveVideoSnapshots : undefined}
          />
        </>
      )}

      {/* 5. Original vs Processed / Recovered Evaluation */}
      {mediaKind === 'audio' && audioLabMode === 'dsp' ? (
        audioDspResult && (
          <AudioDspComparisonPanel
            result={audioDspResult}
            playbackSpeed={playbackSpeed}
            onPlaybackSpeedChange={setPlaybackSpeed}
          />
        )
      ) : mediaKind === 'video' && videoLabMode === 'frame-dsp' ? (
        videoFrameDspResult && (
          <VideoComparisonPanel
            result={videoFrameDspResult}
            playbackSpeed={playbackSpeed}
            onPlaybackSpeedChange={setPlaybackSpeed}
          />
        )
      ) : pipeline.isRunning &&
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
