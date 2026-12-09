import {
  isDigitalAudioMode,
  runAnalogAudioTransmission,
  runDigitalAudioTransmission,
} from '../simulation-engine/mediaAudioDsp';
import {
  runAudioPipelineStage,
  runVideoPipelineStage,
} from '../simulation-engine/mediaPipelineStages';
import { runDigitalVideoTransmission } from '../simulation-engine/mediaVideoDsp';
import type {
  AudioStageExecutionContext,
  AudioTransmissionConfig,
  DecodedAudioAsset,
  MediaStageIndex,
  VideoFrameSample,
  VideoStageExecutionContext,
  VideoTransmissionConfig,
} from '../types/mediaLab';

export type MediaWorkerRequest =
  | {
      type: 'run-audio';
      samples: Float32Array;
      sampleRateHz: number;
      config: AudioTransmissionConfig;
    }
  | {
      type: 'run-video';
      frames: VideoFrameSample[];
      audio: DecodedAudioAsset | null;
      config: VideoTransmissionConfig;
    }
  | {
      type: 'run-audio-stage';
      stageIndex: MediaStageIndex;
      prevContext: AudioStageExecutionContext | null;
      samples: Float32Array;
      sampleRateHz: number;
      config: AudioTransmissionConfig;
    }
  | {
      type: 'run-video-stage';
      stageIndex: MediaStageIndex;
      prevContext: VideoStageExecutionContext | null;
      frames: VideoFrameSample[];
      audio: DecodedAudioAsset | null;
      config: VideoTransmissionConfig;
    };

self.onmessage = (event: MessageEvent<MediaWorkerRequest>) => {
  const msg = event.data;
  try {
    const onProgress = (pct: number, label: string) => {
      self.postMessage({ type: 'progress', pct, label });
    };

    if (msg.type === 'run-audio') {
      const result = isDigitalAudioMode(msg.config.mode)
        ? runDigitalAudioTransmission(msg.samples, msg.sampleRateHz, msg.config, onProgress)
        : runAnalogAudioTransmission(msg.samples, msg.sampleRateHz, msg.config, onProgress);

      self.postMessage({ type: 'audio-result', result });
      return;
    }

    if (msg.type === 'run-video') {
      const result = runDigitalVideoTransmission(
        msg.frames,
        msg.audio,
        msg.config,
        onProgress
      );
      self.postMessage({ type: 'video-result', result });
      return;
    }

    if (msg.type === 'run-audio-stage') {
      const output = runAudioPipelineStage(
        msg.stageIndex,
        msg.prevContext,
        msg.samples,
        msg.sampleRateHz,
        msg.config,
        onProgress
      );
      self.postMessage({ type: 'audio-stage-result', output });
      return;
    }

    if (msg.type === 'run-video-stage') {
      const output = runVideoPipelineStage(
        msg.stageIndex,
        msg.prevContext,
        msg.frames,
        msg.audio,
        msg.config,
        onProgress
      );
      self.postMessage({ type: 'video-stage-result', output });
    }
  } catch (err) {
    self.postMessage({
      type: 'error',
      message: err instanceof Error ? err.message : 'Media DSP worker execution failed.',
    });
  }
};
