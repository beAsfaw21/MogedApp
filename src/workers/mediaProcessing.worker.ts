import { runAnalogAudioTransmission } from '../simulation-engine/mediaAudioDsp';
import { runAudioDspOperation } from '../simulation-engine/mediaAudioProcessing';
import {
  runAudioPipelineStage,
  runVideoPipelineStage,
} from '../simulation-engine/mediaPipelineStages';
import {
  runAnalogVideoTransmission,
  runVideoFrameDspOperation,
} from '../simulation-engine/mediaVideoDsp';
import type {
  AudioDspConfig,
  AudioStageExecutionContext,
  AudioTransmissionConfig,
  DecodedAudioAsset,
  MediaStageIndex,
  VideoFrameDspConfig,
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
      type: 'run-audio-dsp';
      samples: Float32Array;
      sampleRateHz: number;
      config: AudioDspConfig;
    }
  | {
      type: 'run-video';
      frames: VideoFrameSample[];
      audio: DecodedAudioAsset | null;
      config: VideoTransmissionConfig;
    }
  | {
      type: 'run-video-frame-dsp';
      frames: VideoFrameSample[];
      audio: DecodedAudioAsset | null;
      config: VideoFrameDspConfig;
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
      const result = runAnalogAudioTransmission(msg.samples, msg.sampleRateHz, msg.config, onProgress);
      self.postMessage({ type: 'audio-result', result });
      return;
    }

    if (msg.type === 'run-audio-dsp') {
      const result = runAudioDspOperation(msg.samples, msg.sampleRateHz, msg.config);
      self.postMessage({ type: 'audio-dsp-result', result });
      return;
    }

    if (msg.type === 'run-video') {
      const result = runAnalogVideoTransmission(
        msg.frames,
        msg.audio,
        msg.config,
        onProgress
      );
      self.postMessage({ type: 'video-result', result });
      return;
    }

    if (msg.type === 'run-video-frame-dsp') {
      const result = runVideoFrameDspOperation(
        msg.frames,
        msg.audio,
        msg.config,
        onProgress
      );
      self.postMessage({ type: 'video-frame-dsp-result', result });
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
