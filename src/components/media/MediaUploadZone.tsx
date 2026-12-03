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
      className="rounded-xl border border-slate-800 bg-[#0b1120] p-5 sm:p-6 space-y-5"
      aria-label="Real-world media input"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="moged-section-title text-white">
            1. Upload Audio or Video (Max {MAX_MEDIA_DURATION_SEC}s)
          </h2>
          <p className="mt-1.5 moged-body text-slate-300">
            Upload a real sound or video clip to send through modulation, channel noise, and receiver recovery.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Audio / Video Type Toggle */}
          <div
            className="inline-flex rounded-xl border border-slate-800 bg-[#070b16] p-1"
            role="group"
            aria-label="Select media type"
          >
            <button
              type="button"
              onClick={() => onMediaKindChange('audio')}
              disabled={isDecoding}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 py-2 moged-control font-medium transition-colors cursor-pointer ${
                mediaKind === 'audio'
                  ? 'bg-cyan-500/15 text-cyan-300 font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Music className="h-4 w-4" aria-hidden="true" />
              <span>Audio</span>
            </button>
            <button
              type="button"
              onClick={() => onMediaKindChange('video')}
              disabled={isDecoding}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 py-2 moged-control font-medium transition-colors cursor-pointer ${
                mediaKind === 'video'
                  ? 'bg-cyan-500/15 text-cyan-300 font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Film className="h-4 w-4" aria-hidden="true" />
              <span>Video (&le; 30s)</span>
            </button>
          </div>

          {/* Configurable Max File Size */}
          <label className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-800 bg-[#070b16] px-3.5 py-2 moged-control text-slate-300">
            <HardDrive className="h-4 w-4 text-slate-400" aria-hidden="true" />
            <span>Size Limit:</span>
            <select
              value={maxSizeMb}
              onChange={(e) => onMaxSizeMbChange(Number(e.target.value))}
              aria-label="Maximum upload file size limit"
              className="bg-transparent font-mono text-cyan-300 focus:outline-none cursor-pointer"
            >
              <option value={10} className="bg-[#0b1120]">10 MB</option>
              <option value={25} className="bg-[#0b1120]">25 MB</option>
              <option value={50} className="bg-[#0b1120]">50 MB</option>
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
          className="flex items-start justify-between gap-3 rounded-lg border border-rose-500/40 bg-rose-950/30 p-4 moged-support text-rose-200"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" aria-hidden="true" />
            <div className="leading-relaxed">{errorMessage}</div>
          </div>
          <button
            type="button"
            onClick={onDismissError}
            aria-label="Dismiss error message"
            className="shrink-0 rounded p-1.5 text-rose-300 hover:bg-rose-900/40 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Decoding Progress State */}
      {isDecoding ? (
        <div className="rounded-lg border border-cyan-500/30 bg-[#070b16] p-5 space-y-3">
          <div className="flex items-center justify-between gap-3 moged-support">
            <span className="font-medium text-cyan-300">{decodeStatusText || 'Reading media locally...'}</span>
            <span className="font-mono text-slate-300 tabular-nums">{decodeProgressPct}%</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-cyan-400 transition-all duration-150"
              style={{ width: `${Math.min(100, Math.max(4, decodeProgressPct))}%` }}
            />
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onCancelDecoding}
              className="min-h-[40px] rounded-lg border border-slate-700 px-4 py-2 moged-control text-slate-300 hover:border-slate-500 hover:text-white cursor-pointer"
            >
              Cancel Loading
            </button>
          </div>
        </div>
      ) : metadata ? (
        /* Uploaded & Decoded Preview Card */
        <div className="grid gap-5 rounded-lg border border-slate-800 bg-[#070b16] p-4 sm:p-5 lg:grid-cols-12 lg:items-center">
          <div className="min-w-0 lg:col-span-6 space-y-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[14px] font-mono text-emerald-400">
                  Ready: {metadata.kind === 'audio' ? 'Audio' : 'Video'} File · {metadata.durationSec.toFixed(2)}s / {MAX_MEDIA_DURATION_SEC}s max
                </div>
                <h3 className="mt-1 truncate moged-card-title text-white" title={metadata.name}>
                  {metadata.name}
                </h3>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-md border border-slate-800/80 bg-[#0b1120] px-3 py-2.5">
                <div className="text-[13px] text-slate-400">Duration</div>
                <div className="mt-0.5 font-mono text-[15px] font-semibold text-white tabular-nums">
                  {metadata.durationSec.toFixed(2)} s
                </div>
              </div>
              <div className="rounded-md border border-slate-800/80 bg-[#0b1120] px-3 py-2.5">
                <div className="text-[13px] text-slate-400">File Size</div>
                <div className="mt-0.5 font-mono text-[15px] font-semibold text-white tabular-nums">
                  {formatBytes(metadata.sizeBytes)}
                </div>
              </div>
              {metadata.kind === 'audio' ? (
                <>
                  <div className="rounded-md border border-slate-800/80 bg-[#0b1120] px-3 py-2.5">
                    <div className="text-[13px] text-slate-400">Sample Rate</div>
                    <div className="mt-0.5 font-mono text-[15px] font-semibold text-cyan-300 tabular-nums">
                      {metadata.audioSampleRateHz ?? '—'} Hz
                    </div>
                  </div>
                  <div className="rounded-md border border-slate-800/80 bg-[#0b1120] px-3 py-2.5">
                    <div className="text-[13px] text-slate-400">Channels</div>
                    <div className="mt-0.5 font-mono text-[15px] font-semibold text-white tabular-nums">
                      {metadata.audioChannels === 1 ? 'Mono (1)' : `${metadata.audioChannels ?? 1} -> Mono`}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="rounded-md border border-slate-800/80 bg-[#0b1120] px-3 py-2.5">
                    <div className="text-[13px] text-slate-400">Resolution</div>
                    <div className="mt-0.5 font-mono text-[15px] font-semibold text-cyan-300 tabular-nums">
                      {metadata.videoWidth}×{metadata.videoHeight}
                    </div>
                  </div>
                  <div className="rounded-md border border-slate-800/80 bg-[#0b1120] px-3 py-2.5">
                    <div className="text-[13px] text-slate-400">Audio Track</div>
                    <div className="mt-0.5 font-mono text-[15px] font-semibold text-white">
                      {metadata.hasAudioTrack ? 'Yes' : 'Silent'}
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={triggerPicker}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 moged-control font-medium text-slate-200 hover:border-cyan-500/50 hover:text-white cursor-pointer"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Replace File</span>
              </button>
              <button
                type="button"
                onClick={onRemoveMedia}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-800 px-4 py-2 moged-control font-medium text-slate-300 hover:border-rose-500/40 hover:text-rose-300 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Remove</span>
              </button>
            </div>
          </div>

          <div className="min-w-0 lg:col-span-6">
            <div className="rounded-lg border border-slate-800 bg-[#0b1120] p-3.5">
              <div className="mb-2 text-[14px] font-medium text-slate-300">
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
                  className="max-h-52 w-full rounded bg-black object-contain"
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
          className={`rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
            isDragOver
              ? 'border-cyan-400 bg-cyan-500/10'
              : 'border-slate-700 bg-[#070b16] hover:border-slate-600'
          }`}
        >
          <UploadCloud className="mx-auto h-10 w-10 text-cyan-400" aria-hidden="true" />
          <div className="mt-3 moged-card-title text-white">
            {mediaKind === 'audio'
              ? 'Drop an audio file here or choose one from your device'
              : 'Drop a short video clip (30 seconds or less) here or choose a file'}
          </div>
          <p className="mt-2 moged-support text-slate-400">
            {mediaKind === 'audio'
              ? `Formats: MP3, WAV, M4A, OGG · Max ${MAX_MEDIA_DURATION_SEC}s long · Up to ${maxSizeMb} MB`
              : `Formats: MP4, WebM, MOV · Max ${MAX_MEDIA_DURATION_SEC}s long · Up to ${maxSizeMb} MB`}
          </p>
          <button
            type="button"
            onClick={triggerPicker}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-cyan-500 px-6 py-2.5 moged-control font-semibold text-slate-950 transition-colors hover:bg-cyan-400 cursor-pointer"
          >
            <UploadCloud className="h-4 w-4" aria-hidden="true" />
            <span>Choose {mediaKind === 'audio' ? 'Audio File' : 'Video Clip'}</span>
          </button>
        </div>
      )}

      {/* Local Privacy Notice */}
      <div className="flex items-start gap-2.5 text-[14px] leading-relaxed text-slate-400">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
        <span>
          Everything runs privately inside your web browser. Your audio and video files are never uploaded to any external server.
        </span>
      </div>
    </section>
  );
}
