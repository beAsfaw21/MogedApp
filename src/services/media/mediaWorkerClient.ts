import {
  isDigitalAudioMode,
  runAnalogAudioTransmission,
  runDigitalAudioTransmission,
} from '../../simulation-engine/mediaAudioDsp';
import { runDigitalVideoTransmission } from '../../simulation-engine/mediaVideoDsp';
import type {
  AudioTransmissionConfig,
  AudioTransmissionResult,
  DecodedAudioAsset,
  VideoFrameSample,
  VideoTransmissionConfig,
  VideoTransmissionResult,
} from '../../types/mediaLab';

export interface MediaWorkerCallbacks {
  onProgress?: (pct: number, label: string) => void;
  signal?: AbortSignal;
}

/**
 * Executes audio transmission inside a dedicated Web Worker with cancellation support
 * and clean main-thread async fallback if Web Workers are unavailable.
 */
export function executeAudioTransmissionAsync(
  samples: Float32Array,
  sampleRateHz: number,
  config: AudioTransmissionConfig,
  callbacks?: MediaWorkerCallbacks
): Promise<AudioTransmissionResult> {
  if (typeof Worker === 'undefined') {
    const res = isDigitalAudioMode(config.mode)
      ? runDigitalAudioTransmission(samples, sampleRateHz, config, callbacks?.onProgress)
      : runAnalogAudioTransmission(samples, sampleRateHz, config, callbacks?.onProgress);
    return Promise.resolve(res);
  }

  return new Promise<AudioTransmissionResult>((resolve, reject) => {
    let worker: Worker;
    try {
      worker = new Worker(
        new URL('../../workers/mediaProcessing.worker.ts', import.meta.url),
        { type: 'module' }
      );
    } catch {
      const res = isDigitalAudioMode(config.mode)
        ? runDigitalAudioTransmission(samples, sampleRateHz, config, callbacks?.onProgress)
        : runAnalogAudioTransmission(samples, sampleRateHz, config, callbacks?.onProgress);
      resolve(res);
      return;
    }

    const cleanup = () => {
      callbacks?.signal?.removeEventListener('abort', onAbort);
      worker.terminate();
    };

    const onAbort = () => {
      cleanup();
      reject(new Error('CANCELLED'));
    };

    if (callbacks?.signal?.aborted) {
      cleanup();
      reject(new Error('CANCELLED'));
      return;
    }

    callbacks?.signal?.addEventListener('abort', onAbort);

    worker.onmessage = (evt: MessageEvent) => {
      const data = evt.data;
      if (data.type === 'progress') {
        callbacks?.onProgress?.(data.pct, data.label);
      } else if (data.type === 'audio-result') {
        cleanup();
        resolve(data.result as AudioTransmissionResult);
      } else if (data.type === 'error') {
        cleanup();
        reject(new Error(data.message || 'Audio processing failed.'));
      }
    };

    worker.onerror = (err) => {
      cleanup();
      reject(new Error(err.message || 'Web Worker error during audio processing.'));
    };

    worker.postMessage({
      type: 'run-audio',
      samples: new Float32Array(samples),
      sampleRateHz,
      config,
    });
  });
}

/**
 * Executes packetized 2D-DCT digital video transmission inside a dedicated Web Worker
 * with cancellation support.
 */
export function executeVideoTransmissionAsync(
  frames: VideoFrameSample[],
  audio: DecodedAudioAsset | null,
  config: VideoTransmissionConfig,
  callbacks?: MediaWorkerCallbacks
): Promise<VideoTransmissionResult> {
  if (typeof Worker === 'undefined') {
    return Promise.resolve(
      runDigitalVideoTransmission(frames, audio, config, callbacks?.onProgress)
    );
  }

  return new Promise<VideoTransmissionResult>((resolve, reject) => {
    let worker: Worker;
    try {
      worker = new Worker(
        new URL('../../workers/mediaProcessing.worker.ts', import.meta.url),
        { type: 'module' }
      );
    } catch {
      resolve(runDigitalVideoTransmission(frames, audio, config, callbacks?.onProgress));
      return;
    }

    const cleanup = () => {
      callbacks?.signal?.removeEventListener('abort', onAbort);
      worker.terminate();
    };

    const onAbort = () => {
      cleanup();
      reject(new Error('CANCELLED'));
    };

    if (callbacks?.signal?.aborted) {
      cleanup();
      reject(new Error('CANCELLED'));
      return;
    }

    callbacks?.signal?.addEventListener('abort', onAbort);

    worker.onmessage = (evt: MessageEvent) => {
      const data = evt.data;
      if (data.type === 'progress') {
        callbacks?.onProgress?.(data.pct, data.label);
      } else if (data.type === 'video-result') {
        cleanup();
        resolve(data.result as VideoTransmissionResult);
      } else if (data.type === 'error') {
        cleanup();
        reject(new Error(data.message || 'Video processing failed.'));
      }
    };

    worker.onerror = (err) => {
      cleanup();
      reject(new Error(err.message || 'Web Worker error during video processing.'));
    };

    worker.postMessage({
      type: 'run-video',
      frames,
      audio,
      config,
    });
  });
}
