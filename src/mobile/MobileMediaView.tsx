import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Loader2,
  Play,
  RotateCcw,
  Sliders,
  Square,
} from 'lucide-react';
import { AnimatedMediaPipeline } from '../components/media/AnimatedMediaPipeline';
import { AudioComparisonPanel } from '../components/media/AudioComparisonPanel';
import { AudioDspComparisonPanel } from '../components/media/AudioDspComparisonPanel';
import { MediaComparisonSkeleton } from '../components/media/MediaLoadingSkeleton';
import { MediaUploadZone } from '../components/media/MediaUploadZone';
import { ProcessExplanationPanel } from '../components/media/ProcessExplanationPanel';
import { StageComparisonPanel } from '../components/media/StageComparisonPanel';
import { VideoComparisonPanel } from '../components/media/VideoComparisonPanel';
import {
  getAudioProcessGuides,
  getVideoProcessGuides,
} from '../content/mediaProcessGuides';
import type { NavigateFn } from '../content/resourceNavigation';
import type { SharedUploadedMediaState } from '../features/media-lab/MediaLabView';
import { useSequentialMediaPipeline } from '../hooks/useSequentialMediaPipeline';
import {
  decodeAudioFileInBrowser,
  decodeVideoFileInBrowser,
  validateMediaFileBasic,
} from '../services/media/browserMediaDecoder';
import {
  executeAudioDspAsync,
  executeVideoFrameDspAsync,
} from '../services/media/mediaWorkerClient';
import { createDefaultAudioTransmissionConfig } from '../simulation-engine/mediaAudioDsp';
import { createDefaultAudioDspConfig } from '../simulation-engine/mediaAudioProcessing';
import {
  createDefaultVideoFrameDspConfig,
  createDefaultVideoTransmissionConfig,
} from '../simulation-engine/mediaVideoDsp';
import type { PlaybackSpeed } from '../simulation-engine/playbackClock';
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
  MediaKind,
  UploadedMediaMetadata,
  VideoAnalogModulation,
  VideoFrameDspConfig,
  VideoFrameOperation,
  VideoLabMode,
  VideoPipelineStageSnapshot,
  VideoTransmissionConfig,
  VideoTransmissionResult,
} from '../types/mediaLab';

interface MobileMediaViewProps {
  sharedMedia: SharedUploadedMediaState;
  onUpdateSharedMedia: (next: SharedUploadedMediaState) => void;
  onNavigate: NavigateFn;
}

const AUDIO_MODES: Array<{ id: AudioProcessingMode; label: string; tag: string }> = [
  { id: 'am', label: 'AM', tag: 'Envelope / Sync' },
  { id: 'dsb-sc', label: 'DSB-SC', tag: 'Coherent' },
  { id: 'ssb-usb', label: 'SSB-USB', tag: 'Upper SB' },
  { id: 'ssb-lsb', label: 'SSB-LSB', tag: 'Lower SB' },
  { id: 'vsb-am', label: 'VSB-AM', tag: 'Vestigial' },
  { id: 'fm', label: 'FM', tag: 'Wideband' },
  { id: 'pm', label: 'PM', tag: 'Phase' },
];

const AUDIO_DSP_OPS: Array<{ id: AudioDspOperation; label: string; tag: string }> = [
  { id: 'gain', label: 'Gain', tag: 'G·x[n]' },
  { id: 'lowpass', label: 'LPF', tag: '4th Butter.' },
  { id: 'highpass', label: 'HPF', tag: '4th Butter.' },
  { id: 'bandpass', label: 'BPF', tag: 'Passband' },
  { id: 'bandstop', label: 'Notch', tag: 'Reject' },
  { id: 'awgn', label: 'AWGN', tag: 'Exact SNR' },
  { id: 'distortion', label: 'Clip/Tanh', tag: 'THD' },
];

const VIDEO_MODS: Array<{ id: VideoAnalogModulation; label: string }> = [
  { id: 'vsb-am', label: 'VSB-AM (TV)' },
  { id: 'am', label: 'AM (DSB)' },
  { id: 'fm', label: 'FM (Wide)' },
];

const VIDEO_FRAME_OPS: Array<{ id: VideoFrameOperation; label: string; tag: string }> = [
  { id: 'brightness', label: 'Brightness', tag: 'Y + b' },
  { id: 'contrast', label: 'Contrast', tag: 'Scale c' },
  { id: 'grayscale', label: 'Grayscale', tag: 'BT.601' },
  { id: 'blur', label: 'Gaussian LPF', tag: 'Smooth' },
  { id: 'sharpen', label: 'Unsharp', tag: 'Edges' },
  { id: 'noise-denoise', label: 'Noise/Denoise', tag: 'Gaussian' },
  { id: 'temporal', label: 'Temporal IIR', tag: 'Frame α' },
];

export function MobileMediaView({
  sharedMedia,
  onUpdateSharedMedia,
  onNavigate,
}: MobileMediaViewProps) {
  const [maxSizeMb, setMaxSizeMb] = useState(25);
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

  const [showAdvancedParams, setShowAdvancedParams] = useState(false);
  const [showProcessGuide, setShowProcessGuide] = useState(false);
  const [justReset, setJustReset] = useState(false);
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
    if (meta?.objectUrl) URL.revokeObjectURL(meta.objectUrl);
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
      mediaKind === 'audio' ? 'Decoding audio samples...' : 'Inspecting video clip...'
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
      if (msg !== 'CANCELLED') setErrorMessage(msg);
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

  const isDspMode =
    (mediaKind === 'audio' && audioLabMode === 'dsp') ||
    (mediaKind === 'video' && videoLabMode === 'frame-dsp');

  return (
    <div className="space-y-4">
      <div className="px-0.5">
        <div className="ml-kicker">Real-Media Signal Pipeline</div>
        <h1 className="ml-h1 mt-0.5">
          Media Transmission Lab
        </h1>
      </div>

      {/* Step 1: Upload & Calibrated Test Signal Generator */}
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
        onCancelDecoding={() => {
          decodeAbortRef.current?.abort();
          setIsDecoding(false);
        }}
        onRemoveMedia={() => {
          pipeline.resetPipeline();
          setAudioDspResult(null);
          setVideoFrameDspResult(null);
          revokeOldUrl(metadata);
          onUpdateSharedMedia({
            mediaKind,
            file: null,
            metadata: null,
            audioAsset: null,
            videoAsset: null,
          });
        }}
        onSyntheticAudioGenerated={handleSyntheticAudioGenerated}
        playbackSpeed={playbackSpeed}
      />

      {/* Step 2: Compact Scheme & Channel / DSP Config */}
      <section className="ml-card rounded-2xl border p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2 border-b border-[var(--ml-border-subtle)] pb-2.5">
          <div>
            <div className="ml-kicker !text-[10.5px]">Step 02 · Processing &amp; Channel</div>
            <h2 className="ml-h2 mt-0.5">
              {mediaKind === 'audio'
                ? audioLabMode === 'modulation'
                  ? 'Transmitter & Noise Config'
                  : 'Audio DSP Operations'
                : videoLabMode === 'analog-rf'
                  ? 'Raster TX & Noise Config'
                  : 'Video Frame DSP'}
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="sr-only" role="status" aria-live="polite">
              {justReset ? 'Media settings reset to defaults.' : ''}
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
              className={`ml-btn-quiet !min-h-[40px] !px-2.5 !text-xs font-semibold shrink-0 ${
                justReset ? '!text-emerald-700 dark:!text-emerald-300' : ''
              }`}
            >
              {justReset ? (
                <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              ) : (
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Reset</span>
            </button>
          </div>
        </div>

        {/* Lab Mode Toggle */}
        <div className="ml-segmented !grid grid-cols-2 w-full" role="group" aria-label="Laboratory mode">
          {mediaKind === 'audio' ? (
            <>
              <button
                type="button"
                aria-pressed={audioLabMode === 'modulation'}
                data-active={audioLabMode === 'modulation'}
                onClick={() => setAudioLabMode('modulation')}
                className="ml-segmented-tab !min-h-[40px] w-full !px-2 text-xs"
              >
                Analog Modulation
              </button>
              <button
                type="button"
                aria-pressed={audioLabMode === 'dsp'}
                data-active={audioLabMode === 'dsp'}
                onClick={() => setAudioLabMode('dsp')}
                className="ml-segmented-tab !min-h-[40px] w-full !px-2 text-xs"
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
                className="ml-segmented-tab !min-h-[40px] w-full !px-2 text-xs"
              >
                Analog RF
              </button>
              <button
                type="button"
                aria-pressed={videoLabMode === 'frame-dsp'}
                data-active={videoLabMode === 'frame-dsp'}
                onClick={() => setVideoLabMode('frame-dsp')}
                className="ml-segmented-tab !min-h-[40px] w-full !px-2 text-xs"
              >
                Frame DSP
              </button>
            </>
          )}
        </div>

        {mediaKind === 'audio' && audioLabMode === 'dsp' ? (
          <>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {AUDIO_DSP_OPS.map((op) => (
                <button
                  key={op.id}
                  type="button"
                  aria-pressed={audioDspConfig.operation === op.id}
                  onClick={() => setAudioDspConfig((prev) => ({ ...prev, operation: op.id }))}
                  data-active={audioDspConfig.operation === op.id}
                  className="ml-chip !min-h-[44px] !px-3.5 shrink-0"
                >
                  {op.label} · {op.tag}
                </button>
              ))}
            </div>

            <div className="ml-panel rounded-xl border divide-y divide-[var(--ml-border-subtle)] px-3.5 text-sm">
              <div className="grid grid-cols-2 gap-2.5 py-3">
                <label className="space-y-1 text-xs">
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
                    <option value="two-sided" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Two-Sided [-fs/2, fs/2]</option>
                  </select>
                </label>
                <label className="space-y-1 text-xs">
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
                    <option value="hann" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Hann</option>
                    <option value="rectangular" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Rectangular</option>
                  </select>
                </label>
              </div>

              {audioDspConfig.operation === 'gain' && (
                <div className="py-3">
                  <div className="flex items-center justify-between text-xs sm:text-sm">
                    <span className="font-medium text-[var(--ml-text-body)]">Gain Factor G</span>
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
                    className="moged-slider mt-2 w-full"
                  />
                </div>
              )}

              {(audioDspConfig.operation === 'lowpass' || audioDspConfig.operation === 'highpass') && (
                <div className="py-3">
                  <div className="flex items-center justify-between text-xs sm:text-sm">
                    <span className="font-medium text-[var(--ml-text-body)]">Cutoff fc</span>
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
                    className="moged-slider mt-2 w-full"
                  />
                </div>
              )}

              {(audioDspConfig.operation === 'bandpass' || audioDspConfig.operation === 'bandstop') && (
                <div className="grid grid-cols-2 gap-3 py-3">
                  <div>
                    <div className="flex justify-between text-xs">
                      <span className="font-medium">f_L</span>
                      <span className="font-mono font-semibold text-[var(--ml-accent-text)]">{audioDspConfig.lowCutoffHz} Hz</span>
                    </div>
                    <input
                      type="range"
                      min={100}
                      max={4000}
                      step={50}
                      value={audioDspConfig.lowCutoffHz}
                      onChange={(e) => {
                        const lo = Number(e.target.value);
                        setAudioDspConfig((p) => ({ ...p, lowCutoffHz: lo, highCutoffHz: Math.max(lo + 150, p.highCutoffHz) }));
                      }}
                      aria-label="Low cutoff frequency in Hz"
                      className="moged-slider mt-2 w-full"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs">
                      <span className="font-medium">f_H</span>
                      <span className="font-mono font-semibold text-[var(--ml-accent-text)]">{audioDspConfig.highCutoffHz} Hz</span>
                    </div>
                    <input
                      type="range"
                      min={300}
                      max={7500}
                      step={50}
                      value={audioDspConfig.highCutoffHz}
                      onChange={(e) => {
                        const hi = Number(e.target.value);
                        setAudioDspConfig((p) => ({ ...p, highCutoffHz: Math.max(p.lowCutoffHz + 150, hi) }));
                      }}
                      aria-label="High cutoff frequency in Hz"
                      className="moged-slider mt-2 w-full"
                    />
                  </div>
                </div>
              )}

              {audioDspConfig.operation === 'awgn' && (
                <div className="py-3">
                  <div className="flex items-center justify-between text-xs sm:text-sm">
                    <span className="font-medium text-[var(--ml-text-body)]">Target AWGN SNR</span>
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
                    className="moged-slider mt-2 w-full"
                  />
                </div>
              )}

              {audioDspConfig.operation === 'distortion' && (
                <div className="space-y-3 py-3">
                  <label className="block space-y-1 text-xs">
                    <span className="font-medium text-[var(--ml-text-secondary)]">Nonlinearity</span>
                    <select
                      value={audioDspConfig.distortionType}
                      onChange={(e) =>
                        setAudioDspConfig((p) => ({ ...p, distortionType: e.target.value as 'hard-clip' | 'soft-tanh' }))
                      }
                      className="ml-select w-full font-mono text-[var(--ml-accent-text)]"
                    >
                      <option value="hard-clip" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Hard Clipping</option>
                      <option value="soft-tanh" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Soft tanh Saturation</option>
                    </select>
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="flex justify-between text-xs">
                        <span>Drive</span>
                        <span className="font-mono font-semibold text-[var(--ml-accent-text)]">{audioDspConfig.distortionDrive.toFixed(1)}×</span>
                      </div>
                      <input
                        type="range"
                        min={1.0}
                        max={6.0}
                        step={0.2}
                        value={audioDspConfig.distortionDrive}
                        onChange={(e) => setAudioDspConfig((p) => ({ ...p, distortionDrive: Number(e.target.value) }))}
                        aria-label="Distortion drive"
                        className="moged-slider mt-1.5 w-full"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-xs">
                        <span>Threshold τ</span>
                        <span className="font-mono font-semibold text-[var(--ml-accent-text)]">{audioDspConfig.distortionThreshold.toFixed(2)} V</span>
                      </div>
                      <input
                        type="range"
                        min={0.1}
                        max={0.95}
                        step={0.05}
                        value={audioDspConfig.distortionThreshold}
                        onChange={(e) => setAudioDspConfig((p) => ({ ...p, distortionThreshold: Number(e.target.value) }))}
                        aria-label="Distortion threshold"
                        className="moged-slider mt-1.5 w-full"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </>
        ) : mediaKind === 'audio' ? (
          <>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {AUDIO_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={audioConfig.mode === m.id}
                  onClick={() =>
                    setAudioConfig((prev) => ({ ...prev, mode: m.id }))
                  }
                  data-active={audioConfig.mode === m.id}
                  className="ml-chip !min-h-[44px] !px-3.5 shrink-0"
                >
                  {m.label} · {m.tag}
                </button>
              ))}
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 text-sm">
                <label htmlFor="mobile-media-audio-snr" className="font-medium text-[var(--ml-text-body)]">
                  Channel AWGN SNR
                </label>
                <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
                  {audioConfig.channel.awgnEnabled
                    ? `${audioConfig.channel.snrDb.toFixed(1)} dB`
                    : 'Off'}
                </span>
              </div>
              <input
                id="mobile-media-audio-snr"
                type="range"
                aria-label="Audio SNR dB"
                min={0}
                max={35}
                step={0.5}
                value={audioConfig.channel.snrDb}
                onChange={(e) =>
                  setAudioConfig((prev) => ({
                    ...prev,
                    channel: {
                      ...prev.channel,
                      awgnEnabled: true,
                      snrDb: Number(e.target.value),
                    },
                  }))
                }
                className="moged-slider mt-2 w-full"
              />
            </div>
          </>
        ) : videoLabMode === 'frame-dsp' ? (
          <>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {VIDEO_FRAME_OPS.map((op) => (
                <button
                  key={op.id}
                  type="button"
                  aria-pressed={videoFrameDspConfig.operation === op.id}
                  onClick={() => setVideoFrameDspConfig((prev) => ({ ...prev, operation: op.id }))}
                  data-active={videoFrameDspConfig.operation === op.id}
                  className="ml-chip !min-h-[44px] !px-3.5 shrink-0"
                >
                  {op.label} · {op.tag}
                </button>
              ))}
            </div>

            <div className="ml-panel rounded-xl border divide-y divide-[var(--ml-border-subtle)] px-3.5 text-sm">
              <div className="grid grid-cols-2 gap-3 py-3">
                <label className="space-y-1 text-xs">
                  <span className="font-medium text-[var(--ml-text-secondary)]">Resolution</span>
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
                    <option value="compact" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">128w Fast</option>
                    <option value="standard" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">192w Std</option>
                    <option value="detailed" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">256w Detail</option>
                  </select>
                </label>
                <div>
                  <div className="flex justify-between text-xs">
                    <span>FPS</span>
                    <span className="font-mono font-semibold text-[var(--ml-accent-text)]">{videoFrameDspConfig.fps} fps</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    step={1}
                    value={videoFrameDspConfig.fps}
                    onChange={(e) => setVideoFrameDspConfig((p) => ({ ...p, fps: Number(e.target.value) }))}
                    aria-label="Video DSP FPS"
                    className="moged-slider mt-2 w-full"
                  />
                </div>
              </div>

              {videoFrameDspConfig.operation === 'brightness' && (
                <div className="py-3">
                  <div className="flex justify-between text-xs">
                    <span>Brightness Offset b</span>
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
                    className="moged-slider mt-2 w-full"
                  />
                </div>
              )}

              {videoFrameDspConfig.operation === 'contrast' && (
                <div className="py-3">
                  <div className="flex justify-between text-xs">
                    <span>Contrast Factor c</span>
                    <span className="font-mono font-semibold text-[var(--ml-accent-text)]">{videoFrameDspConfig.contrastFactor.toFixed(2)}×</span>
                  </div>
                  <input
                    type="range"
                    min={0.3}
                    max={2.2}
                    step={0.05}
                    value={videoFrameDspConfig.contrastFactor}
                    onChange={(e) => setVideoFrameDspConfig((p) => ({ ...p, contrastFactor: Number(e.target.value) }))}
                    className="moged-slider mt-2 w-full"
                  />
                </div>
              )}

              {videoFrameDspConfig.operation === 'blur' && (
                <div className="py-3">
                  <div className="flex justify-between text-xs">
                    <span>Blur Sigma σ</span>
                    <span className="font-mono font-semibold text-[var(--ml-accent-text)]">{videoFrameDspConfig.blurSigma.toFixed(2)} px</span>
                  </div>
                  <input
                    type="range"
                    min={0.6}
                    max={2.4}
                    step={0.1}
                    value={videoFrameDspConfig.blurSigma}
                    onChange={(e) => setVideoFrameDspConfig((p) => ({ ...p, blurSigma: Number(e.target.value) }))}
                    className="moged-slider mt-2 w-full"
                  />
                </div>
              )}

              {videoFrameDspConfig.operation === 'sharpen' && (
                <div className="py-3">
                  <div className="flex justify-between text-xs">
                    <span>Sharpen Amount α</span>
                    <span className="font-mono font-semibold text-[var(--ml-accent-text)]">{videoFrameDspConfig.sharpenAmount.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={2.0}
                    step={0.1}
                    value={videoFrameDspConfig.sharpenAmount}
                    onChange={(e) => setVideoFrameDspConfig((p) => ({ ...p, sharpenAmount: Number(e.target.value) }))}
                    className="moged-slider mt-2 w-full"
                  />
                </div>
              )}

              {videoFrameDspConfig.operation === 'noise-denoise' && (
                <div className="space-y-2 py-3">
                  <div className="flex justify-between text-xs">
                    <span>Gaussian Noise σ</span>
                    <span className="font-mono font-semibold text-[var(--ml-accent-text)]">{videoFrameDspConfig.noiseStdDev}</span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={40}
                    step={1}
                    value={videoFrameDspConfig.noiseStdDev}
                    onChange={(e) => setVideoFrameDspConfig((p) => ({ ...p, noiseStdDev: Number(e.target.value) }))}
                    className="moged-slider w-full"
                  />
                  <label className="inline-flex items-center gap-2 text-xs text-[var(--ml-text-secondary)]">
                    <input
                      type="checkbox"
                      checked={videoFrameDspConfig.denoiseEnabled}
                      onChange={(e) => setVideoFrameDspConfig((p) => ({ ...p, denoiseEnabled: e.target.checked }))}
                      className="h-4 w-4 accent-[var(--ml-accent)]"
                    />
                    <span>Apply Spatial Denoising LPF</span>
                  </label>
                </div>
              )}

              {videoFrameDspConfig.operation === 'temporal' && (
                <div className="py-3">
                  <div className="flex justify-between text-xs">
                    <span>Temporal Persistence α</span>
                    <span className="font-mono font-semibold text-[var(--ml-accent-text)]">{videoFrameDspConfig.temporalAlpha.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.15}
                    max={0.85}
                    step={0.05}
                    value={videoFrameDspConfig.temporalAlpha}
                    onChange={(e) => setVideoFrameDspConfig((p) => ({ ...p, temporalAlpha: Number(e.target.value) }))}
                    className="moged-slider mt-2 w-full"
                  />
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="ml-segmented !grid grid-cols-3 w-full">
              {VIDEO_MODS.map((vm) => (
                <button
                  key={vm.id}
                  type="button"
                  aria-pressed={videoConfig.modulation === vm.id}
                  onClick={() =>
                    setVideoConfig((prev) => ({ ...prev, modulation: vm.id }))
                  }
                  data-active={videoConfig.modulation === vm.id}
                  className="ml-segmented-tab !min-h-[42px] w-full !px-2"
                >
                  {vm.label.split(' ')[0]}
                </button>
              ))}
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="font-medium text-[var(--ml-text-body)]">Channel AWGN SNR</span>
                <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
                  {videoConfig.channel.snrDb.toFixed(1)} dB
                </span>
              </div>
              <input
                type="range"
                aria-label="Video SNR dB"
                min={0}
                max={26}
                step={0.5}
                value={videoConfig.channel.snrDb}
                onChange={(e) =>
                  setVideoConfig((prev) => ({
                    ...prev,
                    channel: {
                      ...prev.channel,
                      awgnEnabled: true,
                      snrDb: Number(e.target.value),
                    },
                  }))
                }
                className="moged-slider mt-2 w-full"
              />
            </div>
          </>
        )}

        {/* Expandable Fine Parameters (Modulation / Analog RF modes) */}
        {!isDspMode && (
          <>
            <button
              type="button"
              onClick={() => setShowAdvancedParams((v) => !v)}
              aria-expanded={showAdvancedParams}
              className="ml-btn-secondary w-full justify-between !text-[var(--ml-accent-text)]"
            >
              <span className="inline-flex items-center gap-2">
                <Sliders className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Fine Parameters &amp; Impairments</span>
              </span>
              {showAdvancedParams ? (
                <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
            </button>

            {showAdvancedParams && (
              <div className="ml-reveal ml-panel divide-y divide-[var(--ml-border-subtle)] rounded-xl border px-3.5 text-sm text-[var(--ml-text-secondary)]">
                {mediaKind === 'audio' ? (
                  <>
                    <div className="py-3 space-y-2.5">
                      <label htmlFor="mobile-media-sample-rate" className="block font-medium text-[var(--ml-text-body)]">
                        Sample Rate
                      </label>
                      <select
                        id="mobile-media-sample-rate"
                        disabled={Boolean(audioConfig.preserveNativeRate)}
                        value={audioConfig.basebandSampleRateHz}
                        onChange={(e) =>
                          setAudioConfig((prev) => ({
                            ...prev,
                            basebandSampleRateHz: Number(e.target.value) as 8000 | 12000 | 16000,
                          }))
                        }
                        className="ml-select w-full !text-base font-medium !text-[var(--ml-accent-text)] disabled:opacity-50"
                      >
                        <option value={8000} className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">8,000 Hz</option>
                        <option value={12000} className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">12,000 Hz</option>
                        <option value={16000} className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">16,000 Hz</option>
                      </select>
                      <label className="inline-flex items-center gap-2 text-xs text-[var(--ml-text-secondary)]">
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
                        <span>Preserve Native Audio Sample Rate</span>
                      </label>
                    </div>

                    {audioConfig.mode === 'am' && (
                      <div className="py-3 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <label htmlFor="mobile-media-am-index" className="font-medium text-[var(--ml-text-body)]">
                            AM Index (μ)
                          </label>
                          <span
                            className={`rounded-md px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ${
                              audioConfig.amModulationIndex > 1
                                ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                                : 'bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]'
                            }`}
                          >
                            {audioConfig.amModulationIndex.toFixed(2)}
                          </span>
                        </div>
                        <input
                          id="mobile-media-am-index"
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
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-medium">AM Demodulator</span>
                          <div className="ml-segmented">
                            {(['envelope', 'coherent'] as AmDetectorType[]).map((det) => (
                              <button
                                key={det}
                                type="button"
                                aria-pressed={(audioConfig.amDetectorType ?? 'envelope') === det}
                                data-active={(audioConfig.amDetectorType ?? 'envelope') === det}
                                onClick={() => setAudioConfig((p) => ({ ...p, amDetectorType: det }))}
                                className="ml-segmented-tab !min-h-[32px] !px-2 text-xs"
                              >
                                {det === 'envelope' ? 'Envelope' : 'Coherent'}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {audioConfig.mode === 'fm' && (
                      <div className="py-3 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <label htmlFor="mobile-media-fm-beta" className="font-medium text-[var(--ml-text-body)]">
                            FM Index (β)
                          </label>
                          <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
                            {audioConfig.fmBeta.toFixed(1)}
                          </span>
                        </div>
                        <input
                          id="mobile-media-fm-beta"
                          type="range"
                          min={0.5}
                          max={5.0}
                          step={0.1}
                          value={audioConfig.fmBeta}
                          onChange={(e) =>
                            setAudioConfig((prev) => ({
                              ...prev,
                              fmBeta: Number(e.target.value),
                              fmDeviationHz: undefined,
                            }))
                          }
                          className="moged-slider w-full"
                        />
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span>Explicit Δf</span>
                          <span className="font-mono font-semibold text-[var(--ml-accent-text)]">
                            {audioConfig.fmDeviationHz ? `${audioConfig.fmDeviationHz} Hz` : 'Auto from β'}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={8000}
                          step={250}
                          value={audioConfig.fmDeviationHz ?? 0}
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            setAudioConfig((prev) => ({ ...prev, fmDeviationHz: v > 0 ? v : undefined }));
                          }}
                          aria-label="FM explicit peak deviation"
                          className="moged-slider w-full"
                        />
                      </div>
                    )}

                    {audioConfig.mode === 'pm' && (
                      <div className="py-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-[var(--ml-text-body)]">PM Peak Δφ</span>
                          <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
                            {audioConfig.pmDeviationRad.toFixed(2)} rad
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.4}
                          max={3.5}
                          step={0.1}
                          value={audioConfig.pmDeviationRad}
                          onChange={(e) => setAudioConfig((p) => ({ ...p, pmDeviationRad: Number(e.target.value) }))}
                          aria-label="PM peak phase deviation"
                          className="moged-slider mt-2 w-full"
                        />
                      </div>
                    )}

                    <div className="py-3">
                      <div className="flex items-center justify-between gap-2">
                        <label htmlFor="mobile-media-phase-offset" className="font-medium text-[var(--ml-text-body)]">
                          Phase Offset
                        </label>
                        <span className="rounded-md bg-amber-500/15 px-2 py-0.5 font-mono text-xs font-semibold text-amber-800 dark:text-amber-300 tabular-nums">
                          {audioConfig.channel.phaseOffsetDeg}°
                        </span>
                      </div>
                      <input
                        id="mobile-media-phase-offset"
                        type="range"
                        min={-90}
                        max={90}
                        step={5}
                        value={audioConfig.channel.phaseOffsetDeg}
                        onChange={(e) =>
                          setAudioConfig((prev) => ({
                            ...prev,
                            channel: {
                              ...prev.channel,
                              phaseOffsetDeg: Number(e.target.value),
                            },
                          }))
                        }
                        className="moged-slider mt-2 w-full"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 py-3">
                      <label className="space-y-1 text-xs">
                        <span className="font-medium text-[var(--ml-text-secondary)]">Spectrum Axis</span>
                        <select
                          value={audioConfig.spectrumView ?? 'one-sided'}
                          onChange={(e) =>
                            setAudioConfig((p) => ({ ...p, spectrumView: e.target.value as AudioSpectrumView }))
                          }
                          className="ml-select w-full font-mono text-[var(--ml-accent-text)]"
                        >
                          <option value="one-sided" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">One-Sided</option>
                          <option value="two-sided" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Two-Sided</option>
                        </select>
                      </label>
                      <label className="space-y-1 text-xs">
                        <span className="font-medium text-[var(--ml-text-secondary)]">FFT Window</span>
                        <select
                          value={audioConfig.windowType ?? 'hann'}
                          onChange={(e) =>
                            setAudioConfig((p) => ({ ...p, windowType: e.target.value as AudioWindowType }))
                          }
                          className="ml-select w-full font-mono text-[var(--ml-accent-text)]"
                        >
                          <option value="hann" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Hann</option>
                          <option value="rectangular" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Rectangular</option>
                        </select>
                      </label>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="py-3">
                      <div className="flex items-center justify-between gap-2">
                        <label htmlFor="mobile-media-video-bw" className="font-medium text-[var(--ml-text-body)]">
                          Video Luminance BW
                        </label>
                        <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
                          {videoConfig.videoBandwidthMhz.toFixed(1)} MHz
                        </span>
                      </div>
                      <input
                        id="mobile-media-video-bw"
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
                        className="moged-slider mt-2 w-full"
                      />
                    </div>
                    <div className="py-3">
                      <div className="flex items-center justify-between gap-2">
                        <label htmlFor="mobile-media-sync-lock" className="font-medium text-[var(--ml-text-body)]">
                          Sync Lock Strength
                        </label>
                        <span className="rounded-md bg-amber-500/15 px-2 py-0.5 font-mono text-xs font-semibold text-amber-800 dark:text-amber-300 tabular-nums">
                          {Math.round(videoConfig.syncLockStrength * 100)}%
                        </span>
                      </div>
                      <input
                        id="mobile-media-sync-lock"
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
                        className="moged-slider mt-2 w-full"
                      />
                    </div>
                  </>
                )}
              </div>
            )}
          </>
        )}

        {(pipeline.isRunning || isRunningVideoDsp) && (
          <div className="ml-reveal space-y-1.5 text-sm">
            <div className="flex justify-between font-medium text-[var(--ml-accent-text)]">
              <span>{(isRunningVideoDsp ? videoDspProgressLabel : pipeline.progressLabel) || 'Processing...'}</span>
              <span className="font-mono tabular-nums">{isRunningVideoDsp ? videoDspProgressPct : pipeline.progressPct}%</span>
            </div>
            <div
              className="h-2 w-full overflow-hidden rounded-full bg-[var(--ml-border)]"
              role="progressbar"
              aria-label={(isRunningVideoDsp ? videoDspProgressLabel : pipeline.progressLabel) || 'Simulation progress'}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={isRunningVideoDsp ? videoDspProgressPct : pipeline.progressPct}
            >
              <div
                className="h-full rounded-full bg-[var(--ml-accent)] transition-all"
                style={{ width: `${Math.min(100, Math.max(5, isRunningVideoDsp ? videoDspProgressPct : pipeline.progressPct))}%` }}
              />
            </div>
          </div>
        )}

        {!(audioAsset || videoAsset) && (
          <div className="ml-callout-accent flex items-center gap-2 text-sm text-[var(--ml-text-body)]">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <span>
              {mediaKind === 'audio'
                ? 'Upload audio or load a calibrated test signal above to run.'
                : 'Upload video above to run processing.'}
            </span>
          </div>
        )}

        {mediaKind === 'audio' && audioLabMode === 'dsp' ? (
          <button
            type="button"
            disabled={!audioAsset || isRunningAudioDsp}
            onClick={handleRunAudioDsp}
            className="ml-btn-primary flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-4 text-base font-semibold disabled:opacity-40 cursor-pointer"
          >
            {isRunningAudioDsp ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Play className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{isRunningAudioDsp ? 'Applying Audio DSP...' : 'Apply Audio DSP Operation'}</span>
          </button>
        ) : mediaKind === 'video' && videoLabMode === 'frame-dsp' ? (
          isRunningVideoDsp ? (
            <button
              type="button"
              onClick={() => dspAbortRef.current?.abort()}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-rose-500/50 bg-rose-50 text-rose-800 dark:bg-rose-950/40 px-4 text-base font-semibold dark:text-rose-200 cursor-pointer"
            >
              <Square className="h-4 w-4" aria-hidden="true" />
              <span>Cancel Frame DSP</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={!videoAsset}
              onClick={handleRunVideoFrameDsp}
              className="ml-btn-primary flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-4 text-base font-semibold disabled:opacity-40 cursor-pointer"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>Apply Video Frame DSP</span>
            </button>
          )
        ) : pipeline.isRunning ? (
          <button
            type="button"
            onClick={pipeline.cancelRun}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-rose-500/50 bg-rose-50 text-rose-800 dark:bg-rose-950/40 px-4 text-base font-semibold dark:text-rose-200 cursor-pointer"
          >
            <Square className="h-4 w-4" aria-hidden="true" />
            <span>Cancel Simulation</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={mediaKind === 'audio' ? !audioAsset : !videoAsset}
            onClick={() => pipeline.runAllStages(true)}
            className="ml-btn-primary flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-4 text-base font-semibold disabled:opacity-40 cursor-pointer"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            <span>
              {mediaKind === 'audio'
                ? 'Transmit & Demodulate Audio'
                : 'Scan, Transmit & Demodulate Video'}
            </span>
          </button>
        )}
      </section>

      {/* Pipeline Visualization (Shown in Modulation / Analog RF modes) */}
      {!isDspMode && (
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
        </>
      )}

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

      {/* Collapsible Process Explanation & Trade-off Lab Link */}
      <div className="ml-card rounded-2xl border p-4 space-y-3">
        {!isDspMode && (
          <>
            <button
              type="button"
              onClick={() => setShowProcessGuide((v) => !v)}
              aria-expanded={showProcessGuide}
              className="ml-btn-quiet flex !min-h-[44px] w-full justify-between !px-1 !text-[var(--ml-accent-text)] !font-semibold"
            >
              <span className="inline-flex items-center gap-2">
                <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Stage-by-Stage Signal Explanation</span>
              </span>
              {showProcessGuide ? (
                <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
            </button>

            {showProcessGuide && (
              <div className="ml-reveal">
                <ProcessExplanationPanel
                  kind={mediaKind}
                  guides={processGuides}
                  selectedStageIdx={pipeline.selectedStageIdx}
                  onSelectStageIdx={pipeline.setSelectedStageIdx}
                  audioStages={mediaKind === 'audio' ? liveAudioSnapshots : undefined}
                  videoStages={mediaKind === 'video' ? liveVideoSnapshots : undefined}
                />
              </div>
            )}
          </>
        )}

        <button
          type="button"
          onClick={() => onNavigate('tradeoffs')}
          className="ml-btn-secondary w-full justify-between"
        >
          <span>Compare Schemes in Trade-off Lab</span>
          <ArrowRight className="h-4 w-4 shrink-0 text-[var(--ml-accent-text)]" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
