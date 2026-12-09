import {
  isDigitalAudioMode,
  runAnalogAudioTransmission,
  runDigitalAudioTransmission,
} from '../../simulation-engine/mediaAudioDsp';
import {
  runAudioPipelineStage,
  runVideoPipelineStage,
} from '../../simulation-engine/mediaPipelineStages';
import { runDigitalVideoTransmission } from '../../simulation-engine/mediaVideoDsp';
import type {
  AudioStageExecutionContext,
  AudioStageExecutionOutput,
  AudioTransmissionConfig,
  AudioTransmissionResult,
  DecodedAudioAsset,
  MediaStageIndex,
  VideoFrameSample,
  VideoStageExecutionContext,
  VideoStageExecutionOutput,
  VideoTransmissionConfig,
  VideoTransmissionResult,
} from '../../types/mediaLab';

export interface MediaWorkerCallbacks {
  onProgress?: (pct: number, label: string) => void;
  signal?: AbortSignal;
}

function runWorkerRequest<T>(
  requestPayload: unknown,
  expectedResultType: string,
  fallbackCompute: () => T,
  callbacks?: MediaWorkerCallbacks
): Promise<T> {
  if (typeof Worker === 'undefined') {
    try {
      return Promise.resolve(fallbackCompute());
    } catch (err) {
      return Promise.reject(err);
    }
  }

  return new Promise<T>((resolve, reject) => {
    let worker: Worker;
    try {
      worker = new Worker(
        new URL('../../workers/mediaProcessing.worker.ts', import.meta.url),
        { type: 'module' }
      );
    } catch {
      try {
        resolve(fallbackCompute());
      } catch (err) {
        reject(err);
      }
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
      } else if (data.type === expectedResultType) {
        cleanup();
        resolve((data.output ?? data.result) as T);
      } else if (data.type === 'error') {
        cleanup();
        reject(new Error(data.message || 'Media processing failed.'));
      }
    };

    worker.onerror = (err) => {
      cleanup();
      reject(new Error(err.message || 'Web Worker error during media processing.'));
    };

    // Structured clone copies TypedArrays safely without neutering retained upstream artifacts.
    worker.postMessage(requestPayload);
  });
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
  return runWorkerRequest<AudioTransmissionResult>(
    {
      type: 'run-audio',
      samples: new Float32Array(samples),
      sampleRateHz,
      config,
    },
    'audio-result',
    () =>
      isDigitalAudioMode(config.mode)
        ? runDigitalAudioTransmission(samples, sampleRateHz, config, callbacks?.onProgress)
        : runAnalogAudioTransmission(samples, sampleRateHz, config, callbacks?.onProgress),
    callbacks
  );
}

/**
 * Executes a single sequential Audio pipeline stage (0..3) in the Web Worker,
 * consuming the prior stage's execution context.
 */
export function executeAudioStageAsync(
  stageIndex: MediaStageIndex,
  prevContext: AudioStageExecutionContext | null,
  samples: Float32Array,
  sampleRateHz: number,
  config: AudioTransmissionConfig,
  callbacks?: MediaWorkerCallbacks
): Promise<AudioStageExecutionOutput> {
  const stageSamples = stageIndex === 0 ? new Float32Array(samples) : new Float32Array(0);
  return runWorkerRequest<AudioStageExecutionOutput>(
    {
      type: 'run-audio-stage',
      stageIndex,
      prevContext,
      samples: stageSamples,
      sampleRateHz,
      config,
    },
    'audio-stage-result',
    () =>
      runAudioPipelineStage(
        stageIndex,
        prevContext,
        samples,
        sampleRateHz,
        config,
        callbacks?.onProgress,
        () => Boolean(callbacks?.signal?.aborted)
      ),
    callbacks
  );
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
  return runWorkerRequest<VideoTransmissionResult>(
    {
      type: 'run-video',
      frames,
      audio,
      config,
    },
    'video-result',
    () => runDigitalVideoTransmission(frames, audio, config, callbacks?.onProgress),
    callbacks
  );
}

/**
 * Executes a single sequential Video pipeline stage (0..3) in the Web Worker,
 * consuming the prior stage's execution context and real macroblock packets/frames.
 */
export function executeVideoStageAsync(
  stageIndex: MediaStageIndex,
  prevContext: VideoStageExecutionContext | null,
  frames: VideoFrameSample[],
  audio: DecodedAudioAsset | null,
  config: VideoTransmissionConfig,
  callbacks?: MediaWorkerCallbacks
): Promise<VideoStageExecutionOutput> {
  const stageFrames = prevContext ? prevContext.sourceFrames.slice(0, 1) : frames;
  return runWorkerRequest<VideoStageExecutionOutput>(
    {
      type: 'run-video-stage',
      stageIndex,
      prevContext,
      frames: stageFrames,
      audio,
      config,
    },
    'video-stage-result',
    () =>
      runVideoPipelineStage(
        stageIndex,
        prevContext,
        frames,
        audio,
        config,
        callbacks?.onProgress,
        () => Boolean(callbacks?.signal?.aborted)
      ),
    callbacks
  );
}
