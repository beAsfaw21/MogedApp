import { encodeWavBytes } from '../../simulation-engine/mediaAudioDsp';
import { getTargetDimensionsForTier } from '../../simulation-engine/mediaVideoDsp';
import type {
  DecodedAudioAsset,
  DecodedVideoAsset,
  MediaKind,
  UploadedMediaMetadata,
  VideoFrameSample,
  VideoTransmissionConfig,
} from '../../types/mediaLab';

export const MAX_MEDIA_DURATION_SEC = 30.0;

const AUDIO_EXTENSIONS = new Set(['mp3', 'wav', 'm4a', 'ogg', 'aac', 'flac', 'webm']);
const VIDEO_EXTENSIONS = new Set(['mp4', 'webm', 'mov', 'm4v']);

export function getFileExtension(filename: string): string {
  const parts = filename.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

export function detectMediaKind(file: File): MediaKind | null {
  const mime = (file.type || '').toLowerCase();
  const ext = getFileExtension(file.name);
  if (mime.startsWith('video/') || VIDEO_EXTENSIONS.has(ext)) {
    // Allow .webm audio files if MIME explicitly says audio/webm
    if (mime.startsWith('audio/')) return 'audio';
    return 'video';
  }
  if (mime.startsWith('audio/') || AUDIO_EXTENSIONS.has(ext)) {
    return 'audio';
  }
  return null;
}

export function validateMediaFileBasic(
  file: File,
  expectedKind: MediaKind | 'auto',
  maxFileSizeMb: number
): { ok: true; kind: MediaKind } | { ok: false; error: string } {
  if (!file || file.size === 0) {
    return { ok: false, error: 'The selected file is empty (0 bytes). Choose a valid non-empty audio or video file.' };
  }

  const maxBytes = maxFileSizeMb * 1024 * 1024;
  if (file.size > maxBytes) {
    return {
      ok: false,
      error: `File size (${(file.size / (1024 * 1024)).toFixed(2)} MB) exceeds the configured ${maxFileSizeMb} MB limit. Increase the Size Limit selector above or upload a shorter/compressed clip.`,
    };
  }

  const detected = detectMediaKind(file);
  if (!detected) {
    return {
      ok: false,
      error: `Unsupported file format "${file.name}". Supported formats: MP3, WAV, M4A, OGG (audio) and MP4, WebM, MOV (video).`,
    };
  }

  if (expectedKind !== 'auto' && detected !== expectedKind) {
    return {
      ok: false,
      error: `Expected a ${expectedKind} file for this mode, but "${file.name}" appears to be ${detected}. Switch the Media Type selector or choose another file.`,
    };
  }

  return { ok: true, kind: detected };
}

/**
 * Decodes an uploaded audio file (or audio stream inside a media container) locally
 * in the browser via Web Audio API and mixes channels cleanly to mono Float32Array.
 */
export async function decodeAudioFileInBrowser(
  file: File,
  maxSizeMb: number
): Promise<{ metadata: UploadedMediaMetadata; audio: DecodedAudioAsset }> {
  const check = validateMediaFileBasic(file, 'audio', maxSizeMb);
  if (!check.ok) {
    throw new Error(check.error);
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    throw new Error('Web Audio API is not supported in this browser.');
  }

  const arrayBuffer = await file.arrayBuffer();
  const ctx = new AudioCtx();
  let audioBuffer: AudioBuffer;
  try {
    audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
  } catch {
    await ctx.close().catch(() => {});
    throw new Error(
      `Unable to decode "${file.name}". Export or convert it to standard PCM WAV, MP3, or AAC/M4A and retry.`
    );
  }
  await ctx.close().catch(() => {});

  if (!Number.isFinite(audioBuffer.duration) || audioBuffer.duration <= 0) {
    throw new Error(`"${file.name}" decoded with zero duration. Verify the file plays normally and choose another audio clip.`);
  }
  if (audioBuffer.duration > MAX_MEDIA_DURATION_SEC + 0.25) {
    throw new Error(
      `Audio duration (${audioBuffer.duration.toFixed(1)} s) exceeds the ${MAX_MEDIA_DURATION_SEC} second limit. Trim the clip to 30 seconds or less and upload again.`
    );
  }

  const len = audioBuffer.length;
  const chCount = audioBuffer.numberOfChannels;
  const mono = new Float32Array(len);
  for (let ch = 0; ch < chCount; ch++) {
    const channelData = audioBuffer.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      mono[i] += channelData[i] / chCount;
    }
  }

  const objectUrl = URL.createObjectURL(file);
  return {
    metadata: {
      id: `${file.name}-${Date.now()}`,
      name: file.name,
      sizeBytes: file.size,
      mimeType: file.type || `audio/${getFileExtension(file.name)}`,
      kind: 'audio',
      durationSec: audioBuffer.duration,
      objectUrl,
      audioSampleRateHz: audioBuffer.sampleRate,
      audioChannels: chCount,
      audioSampleCount: len,
    },
    audio: {
      samples: mono,
      sampleRateHz: audioBuffer.sampleRate,
      channels: chCount,
      durationSec: audioBuffer.duration,
    },
  };
}

/**
 * Validates video duration <= 30s, extracts representative frames via offscreen <video> + <canvas>,
 * and optionally extracts the embedded audio track via AudioContext.
 */
export async function decodeVideoFileInBrowser(
  file: File,
  maxSizeMb: number,
  fps: number,
  resolutionTier: VideoTransmissionConfig['resolutionTier'],
  onProgress?: (pct: number, message: string) => void,
  signal?: AbortSignal
): Promise<{ metadata: UploadedMediaMetadata; video: DecodedVideoAsset }> {
  const check = validateMediaFileBasic(file, 'video', maxSizeMb);
  if (!check.ok) {
    throw new Error(check.error);
  }

  const objectUrl = URL.createObjectURL(file);
  const videoEl = document.createElement('video');
  videoEl.preload = 'auto';
  videoEl.muted = true;
  videoEl.playsInline = true;
  videoEl.src = objectUrl;

  try {
    onProgress?.(5, 'Reading video container metadata');
    await new Promise<void>((resolve, reject) => {
      const onLoaded = () => {
        cleanup();
        resolve();
      };
      const onErr = () => {
        cleanup();
        reject(
          new Error(
            `Browser cannot decode video "${file.name}". Re-encode as MP4 (H.264) or WebM (VP8/VP9) and upload again.`
          )
        );
      };
      const onAbort = () => {
        cleanup();
        reject(new Error('CANCELLED'));
      };
      const cleanup = () => {
        videoEl.removeEventListener('loadedmetadata', onLoaded);
        videoEl.removeEventListener('error', onErr);
        signal?.removeEventListener('abort', onAbort);
      };
      videoEl.addEventListener('loadedmetadata', onLoaded);
      videoEl.addEventListener('error', onErr);
      signal?.addEventListener('abort', onAbort);
    });

    const durationSec = videoEl.duration;
    if (!Number.isFinite(durationSec) || durationSec <= 0) {
      throw new Error(`Video "${file.name}" has an invalid or unreadable duration. Try a different MP4 or WebM clip.`);
    }
    if (durationSec > MAX_MEDIA_DURATION_SEC + 0.25) {
      throw new Error(
        `Video duration (${durationSec.toFixed(1)} s) exceeds the strict 30-second limit. Trim the video to 30 seconds or less and retry.`
      );
    }

    const origW = videoEl.videoWidth;
    const origH = videoEl.videoHeight;
    if (origW <= 0 || origH <= 0) {
      throw new Error(`No valid video track found inside "${file.name}". Switch to Audio mode if uploading audio-only media, or pick an MP4/WebM video.`);
    }

    const { width: targetW, height: targetH } = getTargetDimensionsForTier(
      resolutionTier,
      origW / origH
    );

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      throw new Error('Unable to initialize 2D canvas context for frame extraction.');
    }

    // Cap extracted frame count at 90 frames for responsive browser processing while covering full clip
    const safeFps = Math.max(1, Math.min(10, fps));
    const rawCount = Math.max(1, Math.floor(durationSec * safeFps));
    const frameCount = Math.min(90, rawCount);
    const effectiveFps = frameCount / durationSec;

    const frames: VideoFrameSample[] = [];
    for (let i = 0; i < frameCount; i++) {
      if (signal?.aborted) throw new Error('CANCELLED');
      const timestamp = Math.min(Math.max(0, durationSec - 0.02), i / effectiveFps);
      await new Promise<void>((resolve, reject) => {
        const onSeeked = () => {
          videoEl.removeEventListener('seeked', onSeeked);
          videoEl.removeEventListener('error', onSeekErr);
          resolve();
        };
        const onSeekErr = () => {
          videoEl.removeEventListener('seeked', onSeeked);
          videoEl.removeEventListener('error', onSeekErr);
          reject(new Error(`Frame extraction failed at ${timestamp.toFixed(2)}s.`));
        };
        videoEl.addEventListener('seeked', onSeeked);
        videoEl.addEventListener('error', onSeekErr);
        videoEl.currentTime = timestamp;
      });

      ctx.drawImage(videoEl, 0, 0, targetW, targetH);
      const imageData = ctx.getImageData(0, 0, targetW, targetH);
      frames.push({
        index: i,
        timestampSec: timestamp,
        width: targetW,
        height: targetH,
        rgba: new Uint8ClampedArray(imageData.data),
      });

      onProgress?.(
        Math.round(10 + ((i + 1) / frameCount) * 75),
        `Extracting video frame ${i + 1} / ${frameCount}`
      );
    }

    // Attempt optional audio extraction via Web Audio API
    onProgress?.(90, 'Checking embedded audio stream');
    let audio: DecodedAudioAsset | null = null;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const arrBuf = await file.arrayBuffer();
        const actx = new AudioCtx();
        try {
          const decoded = await actx.decodeAudioData(arrBuf.slice(0));
          const len = decoded.length;
          const chCount = decoded.numberOfChannels;
          const mono = new Float32Array(len);
          for (let ch = 0; ch < chCount; ch++) {
            const chData = decoded.getChannelData(ch);
            for (let k = 0; k < len; k++) mono[k] += chData[k] / chCount;
          }
          audio = {
            samples: mono,
            sampleRateHz: decoded.sampleRate,
            channels: chCount,
            durationSec: decoded.duration,
          };
        } finally {
          await actx.close().catch(() => {});
        }
      }
    } catch {
      // Video has no audio track or audio codec is unsupported; proceed cleanly with silent video
      audio = null;
    }

    onProgress?.(100, 'Video ready for analog raster transmission');
    return {
      metadata: {
        id: `${file.name}-${Date.now()}`,
        name: file.name,
        sizeBytes: file.size,
        mimeType: file.type || `video/${getFileExtension(file.name)}`,
        kind: 'video',
        durationSec,
        objectUrl,
        videoWidth: origW,
        videoHeight: origH,
        hasAudioTrack: Boolean(audio),
        audioSampleRateHz: audio?.sampleRateHz,
        audioChannels: audio?.channels,
      },
      video: {
        frames,
        fps: effectiveFps,
        analysisWidth: targetW,
        analysisHeight: targetH,
        originalWidth: origW,
        originalHeight: origH,
        durationSec,
        audio,
      },
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

export function createWavObjectUrl(samples: Float32Array, sampleRateHz: number): string {
  const bytes = encodeWavBytes(samples, sampleRateHz);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: 'audio/wav' });
  return URL.createObjectURL(blob);
}
