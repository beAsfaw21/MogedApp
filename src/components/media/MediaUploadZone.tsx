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
      className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 lg:p-7 space-y-4 sm:space-y-5 shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none"
      aria-label="Real-world media input"
    >
      <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="font-display text-lg sm:text-2xl font-bold text-slate-900 dark:text-white">
            1. Media Source Input (Max {MAX_MEDIA_DURATION_SEC}s)
          </h2>
          <p className="mt-1 text-sm sm:text-base text-slate-600 dark:text-slate-300">
            Upload real audio or video clips to process through modulation, noisy channels, and receiver recovery.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          {/* Audio / Video Type Toggle */}
          <div
            className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-[#070b16]"
            role="group"
            aria-label="Select media type"
          >
            <button
              type="button"
              onClick={() => onMediaKindChange('audio')}
              disabled={isDecoding}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg px-3.5 sm:px-4 py-2 text-sm sm:text-[15px] font-medium transition-colors cursor-pointer ${
                mediaKind === 'audio'
                  ? 'bg-cyan-700 text-white font-semibold dark:bg-cyan-500/15 dark:text-cyan-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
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
                  ? 'bg-cyan-700 text-white font-semibold dark:bg-cyan-500/15 dark:text-cyan-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <Film className="h-4 w-4" aria-hidden="true" />
              <span>Video (&le; 30s)</span>
            </button>
          </div>

          {/* Configurable Max File Size */}
          <label className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 sm:px-3.5 py-2 text-sm sm:text-[15px] text-slate-700 dark:border-slate-800 dark:bg-[#070b16] dark:text-slate-200">
            <HardDrive className="h-4 w-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
            <span>Limit:</span>
            <select
              value={maxSizeMb}
              onChange={(e) => onMaxSizeMbChange(Number(e.target.value))}
              aria-label="Maximum upload file size limit"
              className="bg-transparent text-base sm:text-[15px] font-mono text-cyan-800 dark:text-cyan-300 focus:outline-none cursor-pointer"
            >
              <option value={10} className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">10 MB</option>
              <option value={25} className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">25 MB</option>
              <option value={50} className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">50 MB</option>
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
        <div className="rounded-xl border border-cyan-600/35 bg-cyan-50/40 p-4 sm:p-6 space-y-3 dark:border-cyan-500/30 dark:bg-[#070b16]">
          <div className="flex items-center justify-between gap-3 text-sm sm:text-[15px]">
            <span className="font-medium text-cyan-800 dark:text-cyan-300">{decodeStatusText || 'Decoding media locally...'}</span>
            <span className="font-mono text-slate-600 dark:text-slate-300 tabular-nums">{decodeProgressPct}%</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-cyan-600 dark:bg-cyan-400 transition-all duration-150"
              style={{ width: `${Math.min(100, Math.max(4, decodeProgressPct))}%` }}
            />
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onCancelDecoding}
              className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-700 hover:border-slate-400 hover:text-slate-900 dark:border-slate-700 dark:bg-transparent dark:text-slate-300 dark:hover:border-slate-500 dark:hover:text-white cursor-pointer"
            >
              Cancel Decoding
            </button>
          </div>
        </div>
      ) : metadata ? (
        /* Uploaded & Decoded Preview Card */
        <div className="grid gap-4 sm:gap-6 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:p-6 lg:grid-cols-12 lg:items-center dark:border-slate-800 dark:bg-[#070b16]">
          <div className="min-w-0 lg:col-span-6 space-y-3.5 sm:space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-mono text-emerald-700 dark:text-emerald-400">
                  Validated {metadata.kind === 'audio' ? 'Audio' : 'Video'} Source · {metadata.durationSec.toFixed(2)}s / {MAX_MEDIA_DURATION_SEC}s max
                </div>
                <h3 className="mt-1 truncate font-display text-base sm:text-xl font-semibold text-slate-900 dark:text-white" title={metadata.name}>
                  {metadata.name}
                </h3>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:gap-3 text-sm sm:grid-cols-4">
              <div className="min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2.5 dark:border-slate-800/80 dark:bg-[#0b1120]">
                <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">Duration</div>
                <div className="mt-0.5 truncate font-mono text-sm sm:text-base font-semibold text-slate-900 dark:text-white tabular-nums">
                  {metadata.durationSec.toFixed(2)} s
                </div>
              </div>
              <div className="min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2.5 dark:border-slate-800/80 dark:bg-[#0b1120]">
                <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">File Size</div>
                <div className="mt-0.5 truncate font-mono text-sm sm:text-base font-semibold text-slate-900 dark:text-white tabular-nums">
                  {formatBytes(metadata.sizeBytes)}
                </div>
              </div>
              {metadata.kind === 'audio' ? (
                <>
                  <div className="min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2.5 dark:border-slate-800/80 dark:bg-[#0b1120]">
                    <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">Sample Rate</div>
                    <div className="mt-0.5 truncate font-mono text-sm sm:text-base font-semibold text-cyan-800 dark:text-cyan-300 tabular-nums">
                      {metadata.audioSampleRateHz ?? '—'} Hz
                    </div>
                  </div>
                  <div className="min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2.5 dark:border-slate-800/80 dark:bg-[#0b1120]">
                    <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">Channels</div>
                    <div className="mt-0.5 truncate font-mono text-sm sm:text-base font-semibold text-slate-900 dark:text-white tabular-nums">
                      {metadata.audioChannels === 1 ? 'Mono (1)' : `${metadata.audioChannels ?? 1} -> Mono`}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2.5 dark:border-slate-800/80 dark:bg-[#0b1120]">
                    <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">Source Res</div>
                    <div className="mt-0.5 truncate font-mono text-sm sm:text-base font-semibold text-cyan-800 dark:text-cyan-300 tabular-nums">
                      {metadata.videoWidth}×{metadata.videoHeight}
                    </div>
                  </div>
                  <div className="min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2.5 dark:border-slate-800/80 dark:bg-[#0b1120]">
                    <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">Audio Track</div>
                    <div className="mt-0.5 truncate font-mono text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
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
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:border-cyan-600/50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-cyan-500/50 dark:hover:text-white cursor-pointer"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Replace File</span>
              </button>
              <button
                type="button"
                onClick={onRemoveMedia}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-600 hover:border-rose-500/50 hover:text-rose-700 dark:border-slate-800 dark:bg-transparent dark:text-slate-300 dark:hover:border-rose-500/40 dark:hover:text-rose-300 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Remove</span>
              </button>
            </div>
          </div>

          <div className="min-w-0 lg:col-span-6">
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 sm:p-4 dark:border-slate-800 dark:bg-[#0b1120]">
              <div className="mb-2 text-sm font-medium text-slate-700 dark:text-slate-300">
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
              ? 'border-cyan-600 bg-cyan-50 dark:border-cyan-400 dark:bg-cyan-500/10'
              : 'border-slate-300 bg-slate-50 hover:border-slate-400 dark:border-slate-700 dark:bg-[#070b16] dark:hover:border-slate-600'
          }`}
        >
          <UploadCloud className="mx-auto h-8 w-8 sm:h-10 sm:w-10 text-cyan-700 dark:text-cyan-400" aria-hidden="true" />
          <div className="mt-2.5 sm:mt-3.5 font-display text-base sm:text-xl font-semibold text-slate-900 dark:text-white">
            {mediaKind === 'audio'
              ? 'Drop an audio file here or browse from your device'
              : 'Drop a short video clip (<= 30s) here or browse'}
          </div>
          <p className="mt-1.5 text-xs sm:text-[15px] text-slate-600 dark:text-slate-300">
            {mediaKind === 'audio'
              ? `Supported: MP3, WAV, M4A, OGG · Max ${MAX_MEDIA_DURATION_SEC}s duration · Up to ${maxSizeMb} MB`
              : `Supported: MP4, WebM, MOV · Strict ${MAX_MEDIA_DURATION_SEC}s max duration · Up to ${maxSizeMb} MB`}
          </p>
          <button
            type="button"
            onClick={triggerPicker}
            className="mt-4 sm:mt-6 inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-cyan-700 px-5 sm:px-6 py-2.5 text-[15px] font-semibold text-white transition-colors hover:bg-cyan-800 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400 cursor-pointer"
          >
            <UploadCloud className="h-4.5 w-4.5" aria-hidden="true" />
            <span>Select {mediaKind === 'audio' ? 'Audio File' : 'Video Clip'}</span>
          </button>
        </div>
      )}

      {/* Local Privacy Notice */}
      <div className="flex items-start sm:items-center gap-2 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
        <ShieldCheck className="mt-0.5 sm:mt-0 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
        <span>
          All media decoding, modulation, channel noise injection, and demodulation execute locally inside your browser—your files are never uploaded to external servers.
        </span>
      </div>
    </section>
  );
}
