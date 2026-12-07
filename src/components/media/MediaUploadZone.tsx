import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  AlertCircle,
  Film,
  HardDrive,
  Music,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import type { MediaKind, UploadedMediaMetadata } from '../../types/mediaLab';
import { MAX_MEDIA_DURATION_SEC } from '../../services/media/browserMediaDecoder';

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
}: MediaUploadZoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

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

  return (
    <section
      className="ml-card rounded-2xl border p-4 sm:p-6 lg:p-7 space-y-4 sm:space-y-5"
      aria-label="Real-world media input"
    >
      <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="font-display text-lg sm:text-2xl font-bold text-[#17243a] dark:text-white">
            1. Media Source Input (Max {MAX_MEDIA_DURATION_SEC}s)
          </h2>
          <p className="mt-1 text-sm sm:text-base text-[#344763] dark:text-slate-300">
            Upload real audio or video clips to process through modulation, noisy channels, and receiver recovery.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          {/* Audio / Video Type Toggle */}
          <div
            className="ml-panel inline-flex rounded-xl border p-1"
            role="group"
            aria-label="Select media type"
          >
            <button
              type="button"
              onClick={() => onMediaKindChange('audio')}
              disabled={isDecoding}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg px-3.5 sm:px-4 py-2 text-sm sm:text-[15px] font-medium transition-colors cursor-pointer ${
                mediaKind === 'audio'
                  ? 'bg-[#087f8c] text-white font-semibold dark:bg-[#35c6c8]/15 dark:text-[#47d3d5]'
                  : 'text-[#344763] hover:text-[#17243a] dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <Music className="h-4 w-4" aria-hidden="true" />
              <span>Audio</span>
            </button>
            <button
              type="button"
              onClick={() => onMediaKindChange('video')}
              disabled={isDecoding}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg px-3.5 sm:px-4 py-2 text-sm sm:text-[15px] font-medium transition-colors cursor-pointer ${
                mediaKind === 'video'
                  ? 'bg-[#087f8c] text-white font-semibold dark:bg-[#35c6c8]/15 dark:text-[#47d3d5]'
                  : 'text-[#344763] hover:text-[#17243a] dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <Film className="h-4 w-4" aria-hidden="true" />
              <span>Video (&le; 30s)</span>
            </button>
          </div>

          {/* Configurable Max File Size */}
          <label className="ml-panel inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3 sm:px-3.5 py-2 text-sm sm:text-[15px] text-[#243652] dark:text-slate-200">
            <HardDrive className="h-4 w-4 text-[#52647b] dark:text-slate-400" aria-hidden="true" />
            <span>Limit:</span>
            <select
              value={maxSizeMb}
              onChange={(e) => onMaxSizeMbChange(Number(e.target.value))}
              aria-label="Maximum upload file size limit"
              className="bg-transparent text-base sm:text-[15px] font-mono text-[#066d78] dark:text-[#47d3d5] focus:outline-none cursor-pointer"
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
          className="flex items-start justify-between gap-3 rounded-xl border border-rose-300 bg-rose-50 p-3.5 sm:p-4 text-sm sm:text-[15px] text-rose-900 dark:border-rose-500/40 dark:bg-rose-950/30 dark:text-rose-200"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <AlertCircle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />
            <div className="leading-relaxed break-words">{errorMessage}</div>
          </div>
          <button
            type="button"
            onClick={onDismissError}
            aria-label="Dismiss error message"
            className="shrink-0 min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded p-1.5 text-rose-700 hover:bg-rose-100 dark:text-rose-300 dark:hover:bg-rose-900/40 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Decoding Progress State */}
      {isDecoding ? (
        <div className="rounded-xl border border-[#087f8c]/35 bg-[#e3f4f6]/60 p-4 sm:p-6 space-y-3 dark:border-[#35c6c8]/35 dark:bg-[#141920]">
          <div className="flex items-center justify-between gap-3 text-sm sm:text-[15px]">
            <span className="font-medium text-[#066d78] dark:text-[#47d3d5]">{decodeStatusText || 'Decoding media locally...'}</span>
            <span className="font-mono text-[#344763] dark:text-[#b5bfcc] tabular-nums">{decodeProgressPct}%</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#d8e1ed] dark:bg-[#2b3440]">
            <div
              className="h-full rounded-full bg-[#087f8c] dark:bg-[#35c6c8] transition-all duration-150"
              style={{ width: `${Math.min(100, Math.max(4, decodeProgressPct))}%` }}
            />
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onCancelDecoding}
              className="min-h-[44px] rounded-lg border border-[#c2cfe0] bg-white px-3.5 py-2 text-sm text-[#243652] hover:border-[#087f8c] hover:text-[#17243a] dark:border-[#3e4856] dark:bg-transparent dark:text-[#e2e8f0] dark:hover:border-[#35c6c8]/55 dark:hover:text-[#f1f4f8] cursor-pointer"
            >
              Cancel Decoding
            </button>
          </div>
        </div>
      ) : metadata ? (
        /* Uploaded & Decoded Preview Card */
        <div className="ml-panel grid gap-4 sm:gap-6 rounded-xl border p-3.5 sm:p-6 lg:grid-cols-12 lg:items-center">
          <div className="min-w-0 lg:col-span-6 space-y-3.5 sm:space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-mono text-emerald-700 dark:text-emerald-400">
                  Validated {metadata.kind === 'audio' ? 'Audio' : 'Video'} Source · {metadata.durationSec.toFixed(2)}s / {MAX_MEDIA_DURATION_SEC}s max
                </div>
                <h3 className="mt-1 truncate font-display text-base sm:text-xl font-semibold text-[#17243a] dark:text-white" title={metadata.name}>
                  {metadata.name}
                </h3>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:gap-3 text-sm sm:grid-cols-4">
              <div className="ml-card min-w-0 rounded-lg border px-3 py-2.5 dark:border-[#303945]">
                <div className="text-xs sm:text-sm text-[#52647b] dark:text-slate-400">Duration</div>
                <div className="mt-0.5 truncate font-mono text-sm sm:text-base font-semibold text-[#17243a] dark:text-white tabular-nums">
                  {metadata.durationSec.toFixed(2)} s
                </div>
              </div>
              <div className="ml-card min-w-0 rounded-lg border px-3 py-2.5 dark:border-[#303945]">
                <div className="text-xs sm:text-sm text-[#52647b] dark:text-slate-400">File Size</div>
                <div className="mt-0.5 truncate font-mono text-sm sm:text-base font-semibold text-[#17243a] dark:text-white tabular-nums">
                  {formatBytes(metadata.sizeBytes)}
                </div>
              </div>
              {metadata.kind === 'audio' ? (
                <>
                  <div className="ml-card min-w-0 rounded-lg border px-3 py-2.5 dark:border-[#303945]">
                    <div className="text-xs sm:text-sm text-[#52647b] dark:text-slate-400">Sample Rate</div>
                    <div className="mt-0.5 truncate font-mono text-sm sm:text-base font-semibold text-[#066d78] dark:text-[#47d3d5] tabular-nums">
                      {metadata.audioSampleRateHz ?? '—'} Hz
                    </div>
                  </div>
                  <div className="ml-card min-w-0 rounded-lg border px-3 py-2.5 dark:border-[#303945]">
                    <div className="text-xs sm:text-sm text-[#52647b] dark:text-slate-400">Channels</div>
                    <div className="mt-0.5 truncate font-mono text-sm sm:text-base font-semibold text-[#17243a] dark:text-white tabular-nums">
                      {metadata.audioChannels === 1 ? 'Mono (1)' : `${metadata.audioChannels ?? 1} -> Mono`}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="ml-card min-w-0 rounded-lg border px-3 py-2.5 dark:border-[#303945]">
                    <div className="text-xs sm:text-sm text-[#52647b] dark:text-slate-400">Source Res</div>
                    <div className="mt-0.5 truncate font-mono text-sm sm:text-base font-semibold text-[#066d78] dark:text-[#47d3d5] tabular-nums">
                      {metadata.videoWidth}×{metadata.videoHeight}
                    </div>
                  </div>
                  <div className="ml-card min-w-0 rounded-lg border px-3 py-2.5 dark:border-[#303945]">
                    <div className="text-xs sm:text-sm text-[#52647b] dark:text-slate-400">Audio Track</div>
                    <div className="mt-0.5 truncate font-mono text-sm sm:text-base font-semibold text-[#17243a] dark:text-white">
                      {metadata.hasAudioTrack ? 'Detected' : 'Silent'}
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-0.5">
              <button
                type="button"
                onClick={triggerPicker}
                className="ml-card inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#c2cfe0] px-4 py-2 text-sm font-medium text-[#243652] hover:border-[#087f8c]/50 hover:text-[#17243a] dark:border-[#3e4856] dark:bg-[#202833] dark:text-[#f1f4f8] dark:hover:border-[#35c6c8]/60 dark:hover:text-white cursor-pointer"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Replace File</span>
              </button>
              <button
                type="button"
                onClick={onRemoveMedia}
                className="ml-card inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#c2cfe0] px-4 py-2 text-sm font-medium text-[#52647b] hover:border-rose-500/50 hover:text-rose-700 dark:border-[#303945] dark:bg-transparent dark:text-[#b5bfcc] dark:hover:border-rose-500/40 dark:hover:text-rose-300 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Remove</span>
              </button>
            </div>
          </div>

          <div className="min-w-0 lg:col-span-6">
            <div className="ml-card rounded-xl border p-3.5 sm:p-4">
              <div className="mb-2 text-sm font-medium text-[#243652] dark:text-slate-300">
                Original Uploaded Preview
              </div>
              {metadata.kind === 'audio' ? (
                <audio
                  controls
                  src={metadata.objectUrl}
                  aria-label="Original uploaded audio preview"
                  className="w-full"
                />
              ) : (
                <video
                  controls
                  playsInline
                  src={metadata.objectUrl}
                  aria-label="Original uploaded video preview"
                  className="max-h-52 sm:max-h-56 w-full rounded bg-black object-contain"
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
          className={`rounded-2xl border-2 border-dashed p-5 sm:p-10 text-center transition-colors ${
            isDragOver
              ? 'border-[#087f8c] bg-[#e3f4f6] dark:border-[#35c6c8] dark:bg-[#35c6c8]/10'
              : 'ml-panel border-[#c2cfe0] hover:border-[#087f8c]/60 dark:border-[#3e4856] dark:hover:border-[#4e5b6b]'
          }`}
        >
          <UploadCloud className="mx-auto h-8 w-8 sm:h-10 sm:w-10 text-[#087f8c] dark:text-[#47d3d5]" aria-hidden="true" />
          <div className="mt-2.5 sm:mt-3.5 font-display text-base sm:text-xl font-semibold text-[#17243a] dark:text-white">
            {mediaKind === 'audio'
              ? 'Drop an audio file here or browse from your device'
              : 'Drop a short video clip (<= 30s) here or browse'}
          </div>
          <p className="mt-1.5 text-xs sm:text-[15px] text-[#344763] dark:text-slate-300">
            {mediaKind === 'audio'
              ? `Supported: MP3, WAV, M4A, OGG · Max ${MAX_MEDIA_DURATION_SEC}s duration · Up to ${maxSizeMb} MB`
              : `Supported: MP4, WebM, MOV · Strict ${MAX_MEDIA_DURATION_SEC}s max duration · Up to ${maxSizeMb} MB`}
          </p>
          <button
            type="button"
            onClick={triggerPicker}
            className="ml-btn-primary mt-4 sm:mt-6 inline-flex min-h-[46px] items-center gap-2 rounded-xl px-5 sm:px-6 py-2.5 text-[15px] font-semibold transition-colors cursor-pointer"
          >
            <UploadCloud className="h-4.5 w-4.5" aria-hidden="true" />
            <span>Select {mediaKind === 'audio' ? 'Audio File' : 'Video Clip'}</span>
          </button>
        </div>
      )}

      {/* Local Privacy Notice */}
      <div className="flex items-start sm:items-center gap-2 text-xs sm:text-sm text-[#52647b] dark:text-slate-400">
        <ShieldCheck className="mt-0.5 sm:mt-0 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
        <span>
          All media decoding, modulation, channel noise injection, and demodulation execute locally inside your browser—your files are never uploaded to external servers.
        </span>
      </div>
    </section>
  );
}
