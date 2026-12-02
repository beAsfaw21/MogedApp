import {
  isDigitalAudioMode,
  runAnalogAudioTransmission,
  runDigitalAudioTransmission,
} from '../simulation-engine/mediaAudioDsp';
import { runDigitalVideoTransmission } from '../simulation-engine/mediaVideoDsp';
import type {
  AudioTransmissionConfig,
  DecodedAudioAsset,
  VideoFrameSample,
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
    };

self.onmessage = (event: MessageEvent<MediaWorkerRequest>) => {
  const msg = event.data;
  try {
    if (msg.type === 'run-audio') {
      const onProgress = (pct: number, label: string) => {
        self.postMessage({ type: 'progress', pct, label });
      };
      const result = isDigitalAudioMode(msg.config.mode)
        ? runDigitalAudioTransmission(msg.samples, msg.sampleRateHz, msg.config, onProgress)
        : runAnalogAudioTransmission(msg.samples, msg.sampleRateHz, msg.config, onProgress);

      self.postMessage({ type: 'audio-result', result });
      return;
    }

    if (msg.type === 'run-video') {
      const onProgress = (pct: number, label: string) => {
        self.postMessage({ type: 'progress', pct, label });
      };
      const result = runDigitalVideoTransmission(
        msg.frames,
        msg.audio,
        msg.config,
        onProgress
      );
      self.postMessage({ type: 'video-result', result });
    }
  } catch (err) {
    self.postMessage({
      type: 'error',
      message: err instanceof Error ? err.message : 'Media DSP worker execution failed.',
    });
  }
};
