import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  AlertCircle,
  Film,
  HardDrive,
  Info,
  Music,
  RefreshCw,
  ShieldCheck,
  Sliders,
  Trash2,
  UploadCloud,
  Waves,
  X,
} from 'lucide-react';
import type { PlaybackSpeed } from '../../simulation-engine/playbackClock';
import type {
  DecodedAudioAsset,
  MediaKind,
  UploadedMediaMetadata,
} from '../../types/mediaLab';
import {
  MAX_MEDIA_DURATION_SEC,
  synthesizeAudioAssetFromTestSignal,
} from '../../services/media/browserMediaDecoder';
import type { TestSignalSpec } from '../../simulation-engine/mediaAudioProcessing';
import { MediaDecodePreviewSkeleton } from './MediaLoadingSkeleton';

interface MediaUploadZoneProps {
  mediaKind: MediaKind;
  onMediaKindChange: (kind: MediaKind) => void;
  maxSizeMb: number;
  onMaxSizeMbChange: (sizeMb: number) => void;
  metadata: UploadedMediaMetadata | null;
  isDecoding: boolean;
  decodeProgressPct: number;
  decodeStatusText: string;
  errorMessage: string | null;
  onDismissError: () => void;
  onFileSelected: (file: File) => void;
  onCancelDecoding: () => void;
  onRemoveMedia: () => void;
  onSyntheticAudioGenerated?: (decoded: {
    metadata: UploadedMediaMetadata;
    audio: DecodedAudioAsset;
  }) => void;
  playbackSpeed?: PlaybackSpeed;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function MediaUploadZone({
  mediaKind,
  onMediaKindChange,
  maxSizeMb,
  onMaxSizeMbChange,
  metadata,
  isDecoding,
  decodeProgressPct,
  decodeStatusText,
  errorMessage,
  onDismissError,
  onFileSelected,
  onCancelDecoding,
  onRemoveMedia,
  onSyntheticAudioGenerated,
  playbackSpeed = 1,
}: MediaUploadZoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [showGenerator, setShowGenerator] = useState(false);
  const [testSpec, setTestSpec] = useState<TestSignalSpec>({
    waveform: 'sine',
    amplitude: 0.6,
    frequencyHz: 440,
    secondFrequencyHz: 880,
    sampleRateHz: 16000,
    durationSec: 1.5,
  });

  useEffect(() => {
    if (previewAudioRef.current) {
      previewAudioRef.current.playbackRate = playbackSpeed;
    }
    if (previewVideoRef.current) {
      previewVideoRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed, metadata?.objectUrl]);

  const acceptAttr =
    mediaKind === 'audio'
      ? '.mp3,.wav,.m4a,.ogg,.aac,.flac,audio/*'
      : '.mp4,.webm,.mov,.m4v,video/*';

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onFileSelected(file);
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileSelected(file);
    }
    e.target.value = '';
  };

  const triggerPicker = () => {
    inputRef.current?.click();
  };

  const handleGenerateTestSignal = () => {
    if (!onSyntheticAudioGenerated) return;
    const generated = synthesizeAudioAssetFromTestSignal(testSpec);
    onSyntheticAudioGenerated(generated);
  };

  return (
    <section
      className="ml-card rounded-2xl border p-4 sm:p-6 lg:p-7 space-y-4 sm:space-y-5"
      aria-label="Real-world media input"
    >
      <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between border-b border-[var(--ml-border-subtle)] pb-4">
        <div className="min-w-0">
          <div className="ml-kicker mb-1">Step 01 · Local Browser Media Source</div>
          <h2 className="ml-h2">
            1. Media Source Input (Max {MAX_MEDIA_DURATION_SEC}s)
          </h2>
          <p className="mt-1 ml-body-sm">
            Upload real audio/video clips or synthesize a calibrated test waveform; original amplitude and sample timing are preserved without silent normalization.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          {/* Audio / Video Type Toggle */}
          <div
            className="ml-segmented max-w-full flex-wrap sm:flex-nowrap"
            role="group"
            aria-label="Select media type"
          >
            <button
              type="button"
              onClick={() => onMediaKindChange('audio')}
              disabled={isDecoding}
              aria-pressed={mediaKind === 'audio'}
              data-active={mediaKind === 'audio'}
              className="ml-segmented-tab"
            >
              <Music className="h-4 w-4" aria-hidden="true" />
              <span>Audio</span>
            </button>
            <button
              type="button"
              onClick={() => onMediaKindChange('video')}
              disabled={isDecoding}
              aria-pressed={mediaKind === 'video'}
              data-active={mediaKind === 'video'}
              className="ml-segmented-tab"
            >
              <Film className="h-4 w-4" aria-hidden="true" />
              <span>Video (&le; 30s)</span>
            </button>
          </div>

          {/* Configurable Max File Size */}
          <label className="ml-panel inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3 sm:px-3.5 py-2 text-sm sm:text-[15px] text-[var(--ml-text-secondary)] focus-within:border-[var(--ml-accent)] focus-within:ring-2 focus-within:ring-[var(--ml-accent)]">
            <HardDrive className="h-4 w-4 text-[var(--ml-text-muted)]" aria-hidden="true" />
            <span>Limit:</span>
            <select
              value={maxSizeMb}
              onChange={(e) => onMaxSizeMbChange(Number(e.target.value))}
              aria-label="Maximum upload file size limit"
              className="bg-transparent text-sm sm:text-[15px] font-mono font-semibold text-[var(--ml-accent-text)] focus:outline-none cursor-pointer"
            >
              <option value={10} className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">10 MB</option>
              <option value={25} className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">25 MB</option>
              <option value={50} className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">50 MB</option>
            </select>
          </label>
        </div>
      </div>

      {/* Hidden File Input (kept mounted so Replace works seamlessly) */}
      <input
        ref={inputRef}
        type="file"
        accept={acceptAttr}
        onChange={handleInputChange}
        aria-label={mediaKind === 'audio' ? 'Upload audio file' : 'Upload video file'}
        className="sr-only"
      />

      {/* Validation / Decoding Error Banner */}
      {errorMessage && (
        <div
          role="alert"
          className="ml-reveal flex items-start justify-between gap-3 rounded-xl border border-rose-300 bg-rose-50 p-3.5 sm:p-4 text-sm sm:text-[15px] text-rose-900 dark:border-rose-500/40 dark:bg-rose-950/30 dark:text-rose-200"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />
            <div className="leading-relaxed break-words">{errorMessage}</div>
          </div>
          <button
            type="button"
            onClick={onDismissError}
            aria-label="Dismiss error message"
            className="shrink-0 min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg p-1.5 text-rose-700 hover:bg-rose-100 dark:text-rose-300 dark:hover:bg-rose-900/40 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Decoding Progress State */}
      {isDecoding ? (
        <div role="status" aria-live="polite" className="ml-reveal space-y-4">
          <div className="rounded-xl border border-[var(--ml-accent)]/35 bg-[var(--ml-accent-soft)] p-4 sm:p-6 space-y-3">
            <div className="flex items-center justify-between gap-3 text-sm sm:text-[15px]">
              <span className="font-medium text-[var(--ml-accent-text)]">{decodeStatusText || 'Decoding media locally...'}</span>
              <span className="font-mono text-[var(--ml-text-body)] tabular-nums">{decodeProgressPct}%</span>
            </div>
            <div
              role="progressbar"
              aria-label="Media decoding progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={decodeProgressPct}
              className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--ml-bg-inset)]"
            >
              <div
                className="h-full rounded-full bg-[var(--ml-accent)] transition-all duration-150"
                style={{ width: `${Math.min(100, Math.max(4, decodeProgressPct))}%` }}
              />
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onCancelDecoding}
                className="ml-btn-secondary"
              >
                Cancel Decoding
              </button>
            </div>
          </div>
          <MediaDecodePreviewSkeleton kind={mediaKind} />
        </div>
      ) : metadata ? (
        /* Uploaded & Decoded Preview Card */
        <div className="ml-panel ml-reveal grid gap-4 sm:gap-6 rounded-xl border p-4 sm:p-6 lg:grid-cols-12 lg:items-center">
          <div className="min-w-0 lg:col-span-7 space-y-3.5 sm:space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-mono text-emerald-700 dark:text-emerald-400">
                  Validated {metadata.isSynthesized ? 'Calibrated Test ' : ''}{metadata.kind === 'audio' ? 'Audio' : 'Video'} Source · {metadata.durationSec.toFixed(2)}s / {MAX_MEDIA_DURATION_SEC}s max
                </div>
                <h3 className="mt-1 truncate ml-h3" title={metadata.name}>
                  {metadata.name}
                </h3>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:gap-3 text-sm sm:grid-cols-3 xl:grid-cols-4">
              <div className="ml-metric-tile !bg-[var(--ml-bg-surface)]">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Duration</div>
                <div className="mt-0.5 truncate font-mono text-sm sm:text-base font-bold text-[var(--ml-text-primary)] tabular-nums">
                  {metadata.durationSec.toFixed(2)} s
                </div>
              </div>
              <div className="ml-metric-tile !bg-[var(--ml-bg-surface)]">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Size / Format</div>
                <div className="mt-0.5 truncate font-mono text-xs sm:text-sm font-bold text-[var(--ml-text-primary)] tabular-nums" title={metadata.encodingLabel ?? metadata.mimeType}>
                  {formatBytes(metadata.sizeBytes)} · {metadata.encodingLabel ? metadata.encodingLabel.split(' ')[0] : 'PCM'}
                </div>
              </div>

              {metadata.kind === 'audio' ? (
                <>
                  <div className="ml-metric-tile !bg-[var(--ml-bg-surface)]">
                    <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Sample Rate</div>
                    <div className="mt-0.5 truncate font-mono text-sm sm:text-base font-bold text-[var(--ml-accent-text)] tabular-nums">
                      {(metadata.audioSampleRateHz ?? 0).toLocaleString()} Hz
                    </div>
                  </div>
                  <div className="ml-metric-tile !bg-[var(--ml-bg-surface)]">
                    <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Channels</div>
                    <div className="mt-0.5 truncate font-mono text-sm sm:text-base font-bold text-[var(--ml-text-primary)] tabular-nums">
                      {metadata.audioChannels === 1 ? 'Mono (1)' : `${metadata.audioChannels ?? 1} ch → Mono`}
                    </div>
                  </div>
                  <div className="ml-metric-tile !bg-[var(--ml-bg-surface)]">
                    <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Sample Count</div>
                    <div className="mt-0.5 truncate font-mono text-sm sm:text-base font-bold text-[var(--ml-text-primary)] tabular-nums">
                      {(metadata.audioSampleCount ?? 0).toLocaleString()}
                    </div>
                  </div>
                  <div className="ml-metric-tile !bg-[var(--ml-bg-surface)]">
                    <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Peak Amp</div>
                    <div className="mt-0.5 truncate font-mono text-sm sm:text-base font-bold text-[var(--ml-accent-text)] tabular-nums">
                      {(metadata.audioPeakAmplitude ?? 0).toFixed(3)} V
                    </div>
                  </div>
                  <div className="ml-metric-tile !bg-[var(--ml-bg-surface)]">
                    <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">RMS Amp</div>
                    <div className="mt-0.5 truncate font-mono text-sm sm:text-base font-bold text-[var(--ml-text-primary)] tabular-nums">
                      {(metadata.audioRmsAmplitude ?? 0).toFixed(3)} V
                    </div>
                  </div>
                  <div className="ml-metric-tile !bg-[var(--ml-bg-surface)]">
                    <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Encoding</div>
                    <div className="mt-0.5 truncate font-mono text-xs font-bold text-[var(--ml-text-primary)]" title={metadata.encodingLabel}>
                      {metadata.audioBitDepth ? `${metadata.audioBitDepth}-bit ` : ''}{metadata.encodingLabel ?? 'Decoded PCM'}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="ml-metric-tile !bg-[var(--ml-bg-surface)]">
                    <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Source Res</div>
                    <div className="mt-0.5 truncate font-mono text-sm sm:text-base font-bold text-[var(--ml-accent-text)] tabular-nums">
                      {metadata.videoWidth}×{metadata.videoHeight}
                    </div>
                  </div>
                  <div className="ml-metric-tile !bg-[var(--ml-bg-surface)]">
                    <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Aspect Ratio</div>
                    <div className="mt-0.5 truncate font-mono text-xs sm:text-sm font-bold text-[var(--ml-text-primary)] tabular-nums">
                      {metadata.videoAspectRatioLabel ?? '—'}
                    </div>
                  </div>
                  <div className="ml-metric-tile !bg-[var(--ml-bg-surface)]">
                    <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Extracted Frames</div>
                    <div className="mt-0.5 truncate font-mono text-xs sm:text-sm font-bold text-[var(--ml-text-primary)] tabular-nums">
                      {metadata.videoExtractedFrames ?? '—'} @ {(metadata.videoExtractedFps ?? 0).toFixed(1)} fps
                    </div>
                  </div>
                  <div className="ml-metric-tile !bg-[var(--ml-bg-surface)]">
                    <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Audio Track</div>
                    <div className="mt-0.5 truncate font-mono text-xs sm:text-sm font-bold text-[var(--ml-text-primary)]">
                      {metadata.hasAudioTrack ? `Detected (${metadata.audioSampleRateHz ?? ''} Hz)` : 'Silent'}
                    </div>
                  </div>
                </>
              )}
            </div>

            {metadata.kind === 'video' && metadata.videoIsFrameCapped && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Subsampled evenly to {metadata.videoExtractedFrames} frames ({(metadata.videoExtractedFps ?? 0).toFixed(1)} fps) across the {metadata.durationSec.toFixed(1)}s clip to keep browser frame-by-frame raster DSP responsive.
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-0.5">
              <button
                type="button"
                onClick={triggerPicker}
                className="ml-btn-secondary"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Replace File</span>
              </button>
              {mediaKind === 'audio' && onSyntheticAudioGenerated && (
                <button
                  type="button"
                  onClick={() => setShowGenerator((v) => !v)}
                  aria-expanded={showGenerator}
                  className="ml-btn-secondary text-[var(--ml-accent-text)]"
                >
                  <Waves className="h-4 w-4" aria-hidden="true" />
                  <span>{showGenerator ? 'Hide Test Signal Generator' : 'Test Signal Generator'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onRemoveMedia}
                className="ml-btn-secondary !text-[var(--ml-text-muted)] hover:!border-rose-500/50 hover:!text-rose-700 dark:hover:!text-rose-300"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Remove</span>
              </button>
            </div>
          </div>

          <div className="min-w-0 lg:col-span-5">
            <div className="ml-card rounded-xl border p-3.5 sm:p-4">
              <div className="mb-2 text-sm font-medium text-[var(--ml-text-secondary)]">
                Original {metadata.isSynthesized ? 'Synthesized ' : 'Uploaded '}Preview
              </div>
              {metadata.kind === 'audio' ? (
                <audio
                  ref={previewAudioRef}
                  controls
                  src={metadata.objectUrl}
                  onLoadedMetadata={(e) => {
                    e.currentTarget.playbackRate = playbackSpeed;
                  }}
                  aria-label="Original uploaded audio preview"
                  className="w-full max-w-full min-w-0"
                />
              ) : (
                <video
                  ref={previewVideoRef}
                  controls
                  playsInline
                  src={metadata.objectUrl}
                  onLoadedMetadata={(e) => {
                    e.currentTarget.playbackRate = playbackSpeed;
                  }}
                  aria-label="Original uploaded video preview"
                  className="max-h-52 sm:max-h-56 w-full rounded-lg bg-black object-contain"
                />
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Drag-and-Drop Empty State */
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={handleDrop}
          className={`rounded-2xl border-2 border-dashed p-5 sm:p-9 text-center transition-colors ${
            isDragOver
              ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)]'
              : 'ml-panel border-[var(--ml-border-strong)] hover:border-[var(--ml-accent)]/60'
          }`}
        >
          <div className="mx-auto flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-2xl bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)] ring-1 ring-[var(--ml-accent)]/20">
            <UploadCloud className="h-6 w-6 sm:h-7 sm:w-7" aria-hidden="true" />
          </div>
          <div className="mt-3 sm:mt-4 ml-h3">
            {mediaKind === 'audio'
              ? 'Drop an audio file here, browse, or generate a calibrated test wave'
              : 'Drop a short video clip (<= 30s) here or browse'}
          </div>
          <p className="mt-1.5 ml-body-sm">
            {mediaKind === 'audio'
              ? `Supported: MP3, WAV, M4A, OGG · Max ${MAX_MEDIA_DURATION_SEC}s duration · Up to ${maxSizeMb} MB`
              : `Supported: MP4, WebM, MOV · Strict ${MAX_MEDIA_DURATION_SEC}s max duration · Up to ${maxSizeMb} MB`}
          </p>
          <div className="mt-4 sm:mt-6 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={triggerPicker}
              className="ml-btn-primary min-h-[44px] rounded-xl px-5 sm:px-6 py-2.5 text-[15px]"
            >
              <UploadCloud className="h-4 w-4" aria-hidden="true" />
              <span>Select {mediaKind === 'audio' ? 'Audio File' : 'Video Clip'}</span>
            </button>
            {mediaKind === 'audio' && onSyntheticAudioGenerated && (
              <button
                type="button"
                onClick={() => setShowGenerator((v) => !v)}
                aria-expanded={showGenerator}
                className="ml-btn-secondary min-h-[44px] rounded-xl px-4 py-2.5 text-[15px] text-[var(--ml-accent-text)]"
              >
                <Waves className="h-4 w-4" aria-hidden="true" />
                <span>{showGenerator ? 'Hide Test Generator' : 'Built-in Test Signal Generator'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Built-in Calibrated Test Signal Generator (Audio Mode) */}
      {mediaKind === 'audio' && onSyntheticAudioGenerated && showGenerator && (
        <div className="ml-reveal ml-panel rounded-xl border p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ml-border-subtle)] pb-3">
            <div className="flex items-center gap-2 text-sm sm:text-[15px] font-semibold text-[var(--ml-accent-text)]">
              <Sliders className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Calibrated Baseband Test Signal Synthesizer</span>
            </div>
            <span className="font-mono text-xs text-[var(--ml-text-muted)]">
              Exact physical amplitude · Zero silent normalization
            </span>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            <label className="space-y-1.5 text-xs sm:text-sm">
              <span className="font-medium text-[var(--ml-text-secondary)]">Waveform Shape</span>
              <select
                value={testSpec.waveform}
                onChange={(e) =>
                  setTestSpec((prev) => ({
                    ...prev,
                    waveform: e.target.value as TestSignalSpec['waveform'],
                  }))
                }
                className="ml-select w-full font-mono text-[var(--ml-accent-text)]"
              >
                <option value="sine" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Pure Sine Wave</option>
                <option value="two-tone" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Two-Tone Superposition</option>
                <option value="square" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Square Wave (Odd Harmonics)</option>
                <option value="triangle" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Triangle Wave</option>
              </select>
            </label>

            <label className="space-y-1.5 text-xs sm:text-sm">
              <span className="font-medium text-[var(--ml-text-secondary)]">Sample Rate (fs)</span>
              <select
                value={testSpec.sampleRateHz}
                onChange={(e) =>
                  setTestSpec((prev) => ({
                    ...prev,
                    sampleRateHz: Number(e.target.value),
                  }))
                }
                className="ml-select w-full font-mono text-[var(--ml-accent-text)]"
              >
                <option value={8000} className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">8,000 Hz</option>
                <option value={12000} className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">12,000 Hz</option>
                <option value={16000} className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">16,000 Hz</option>
                <option value={44100} className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">44,100 Hz</option>
              </select>
            </label>

            <div className="space-y-1.5 text-xs sm:text-sm">
              <div className="flex items-center justify-between">
                <span className="font-medium text-[var(--ml-text-secondary)]">Peak Amplitude</span>
                <span className="font-mono font-semibold text-[var(--ml-accent-text)] tabular-nums">
                  {testSpec.amplitude.toFixed(2)} V
                </span>
              </div>
              <input
                type="range"
                min={0.1}
                max={1.0}
                step={0.05}
                value={testSpec.amplitude}
                onChange={(e) =>
                  setTestSpec((prev) => ({ ...prev, amplitude: Number(e.target.value) }))
                }
                aria-label="Test signal amplitude in volts"
                className="moged-slider w-full"
              />
            </div>

            <div className="space-y-1.5 text-xs sm:text-sm">
              <div className="flex items-center justify-between">
                <span className="font-medium text-[var(--ml-text-secondary)]">
                  {testSpec.waveform === 'two-tone' ? 'Tone 1 Freq (f₁)' : 'Fundamental Freq (f₀)'}
                </span>
                <span className="font-mono font-semibold text-[var(--ml-accent-text)] tabular-nums">
                  {testSpec.frequencyHz} Hz
                </span>
              </div>
              <input
                type="range"
                min={100}
                max={3200}
                step={20}
                value={testSpec.frequencyHz}
                onChange={(e) =>
                  setTestSpec((prev) => ({ ...prev, frequencyHz: Number(e.target.value) }))
                }
                aria-label="Test signal primary frequency in Hz"
                className="moged-slider w-full"
              />
            </div>

            {testSpec.waveform === 'two-tone' && (
              <div className="space-y-1.5 text-xs sm:text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-[var(--ml-text-secondary)]">Tone 2 Freq (f₂)</span>
                  <span className="font-mono font-semibold text-[var(--ml-accent-text)] tabular-nums">
                    {testSpec.secondFrequencyHz} Hz
                  </span>
                </div>
                <input
                  type="range"
                  min={150}
                  max={3600}
                  step={20}
                  value={testSpec.secondFrequencyHz}
                  onChange={(e) =>
                    setTestSpec((prev) => ({ ...prev, secondFrequencyHz: Number(e.target.value) }))
                  }
                  aria-label="Test signal second frequency in Hz"
                  className="moged-slider w-full"
                />
              </div>
            )}

            <div className="space-y-1.5 text-xs sm:text-sm">
              <div className="flex items-center justify-between">
                <span className="font-medium text-[var(--ml-text-secondary)]">Duration</span>
                <span className="font-mono font-semibold text-[var(--ml-accent-text)] tabular-nums">
                  {testSpec.durationSec.toFixed(1)} s
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={3.0}
                step={0.5}
                value={testSpec.durationSec}
                onChange={(e) =>
                  setTestSpec((prev) => ({ ...prev, durationSec: Number(e.target.value) }))
                }
                aria-label="Test signal duration in seconds"
                className="moged-slider w-full"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-xs text-[var(--ml-text-muted)]">
              Ideal for verifying FFT Δf, Gain clipping thresholds, Butterworth filter cutoffs, and Bessel FM sidebands.
            </span>
            <button
              type="button"
              onClick={handleGenerateTestSignal}
              className="ml-btn-primary !min-h-[42px] !rounded-xl !px-4 text-xs sm:text-sm"
            >
              <Waves className="h-4 w-4" aria-hidden="true" />
              <span>Load Synthesized Audio</span>
            </button>
          </div>
        </div>
      )}

      {/* Local Privacy Notice */}
      <div className="flex items-start sm:items-center gap-2 ml-label">
        <ShieldCheck className="mt-0.5 sm:mt-0 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
        <span>
          All media decoding, modulation, channel noise injection, and demodulation execute locally inside your browser—your files are never uploaded to external servers.
        </span>
      </div>
    </section>
  );
}
