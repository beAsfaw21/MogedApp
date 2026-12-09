import { useCallback, useEffect, useRef, useState } from 'react';
import { decodeVideoFileInBrowser } from '../services/media/browserMediaDecoder';
import {
  executeAudioStageAsync,
  executeVideoStageAsync,
} from '../services/media/mediaWorkerClient';
import {
  getEarliestInvalidatedAudioStage,
  getEarliestInvalidatedVideoStage,
} from '../simulation-engine/mediaPipelineStages';
import type { PlaybackSpeed } from '../simulation-engine/playbackClock';
import type {
  AudioStageArtifact,
  AudioStageExecutionContext,
  AudioTransmissionConfig,
  AudioTransmissionResult,
  DecodedAudioAsset,
  DecodedVideoAsset,
  MediaKind,
  MediaPipelineStageStatus,
  MediaStageIndex,
  UploadedMediaMetadata,
  VideoStageArtifact,
  VideoStageExecutionContext,
  VideoTransmissionConfig,
  VideoTransmissionResult,
} from '../types/mediaLab';

const INITIAL_STATUSES: [
  MediaPipelineStageStatus,
  MediaPipelineStageStatus,
  MediaPipelineStageStatus,
  MediaPipelineStageStatus,
] = ['pending', 'pending', 'pending', 'pending'];

const INITIAL_NULLS = [null, null, null, null] as const;

function waitScaledMs(
  baseMs: number,
  getSpeed: () => PlaybackSpeed,
  signal?: AbortSignal
): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('CANCELLED'));
      return;
    }
    let accumulated = 0;
    let last = performance.now();
    let timerId: number | null = null;

    const step = () => {
      if (signal?.aborted) {
        reject(new Error('CANCELLED'));
        return;
      }
      const now = performance.now();
      const dt = Math.max(0, Math.min(80, now - last));
      last = now;
      accumulated += dt * getSpeed();
      if (accumulated >= baseMs) {
        signal?.removeEventListener('abort', onAbort);
        resolve();
        return;
      }
      timerId = window.setTimeout(step, 24);
    };

    const onAbort = () => {
      if (timerId !== null) window.clearTimeout(timerId);
      reject(new Error('CANCELLED'));
    };

    signal?.addEventListener('abort', onAbort, { once: true });
    timerId = window.setTimeout(step, 24);
  });
}

export interface UseSequentialMediaPipelineOptions {
  mediaKind: MediaKind;
  audioAsset: DecodedAudioAsset | null;
  videoAsset: DecodedVideoAsset | null;
  videoFile: File | null;
  videoMetadata: UploadedMediaMetadata | null;
  maxSizeMb: number;
  audioConfig: AudioTransmissionConfig;
  videoConfig: VideoTransmissionConfig;
  playbackSpeed?: PlaybackSpeed;
  onVideoReDecoded: (nextVideo: DecodedVideoAsset, nextMeta: UploadedMediaMetadata) => void;
}

export function useSequentialMediaPipeline({
  mediaKind,
  audioAsset,
  videoAsset,
  videoFile,
  videoMetadata,
  maxSizeMb,
  audioConfig,
  videoConfig,
  playbackSpeed = 1,
  onVideoReDecoded,
}: UseSequentialMediaPipelineOptions) {
  const [audioStatuses, setAudioStatuses] =
    useState<[MediaPipelineStageStatus, MediaPipelineStageStatus, MediaPipelineStageStatus, MediaPipelineStageStatus]>(
      [...INITIAL_STATUSES]
    );
  const [videoStatuses, setVideoStatuses] =
    useState<[MediaPipelineStageStatus, MediaPipelineStageStatus, MediaPipelineStageStatus, MediaPipelineStageStatus]>(
      [...INITIAL_STATUSES]
    );

  const [audioArtifacts, setAudioArtifacts] = useState<Array<AudioStageArtifact | null>>([
    ...INITIAL_NULLS,
  ]);
  const [videoArtifacts, setVideoArtifacts] = useState<Array<VideoStageArtifact | null>>([
    ...INITIAL_NULLS,
  ]);
  const [audioResult, setAudioResult] = useState<AudioTransmissionResult | null>(null);
  const [videoResult, setVideoResult] = useState<VideoTransmissionResult | null>(null);

  const [audioStaleFrom, setAudioStaleFrom] = useState<MediaStageIndex | null>(null);
  const [videoStaleFrom, setVideoStaleFrom] = useState<MediaStageIndex | null>(null);

  const [selectedStageIdx, setSelectedStageIdx] = useState<MediaStageIndex>(0);
  const [isRunning, setIsRunning] = useState(false);
  const [runMode, setRunMode] = useState<'idle' | 'single' | 'auto'>('idle');
  const [isPausedAuto, setIsPausedAuto] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [simError, setSimError] = useState<string | null>(null);

  const audioStatusesRef = useRef(audioStatuses);
  const videoStatusesRef = useRef(videoStatuses);
  const audioArtifactsRef = useRef<Array<AudioStageArtifact | null>>([...INITIAL_NULLS]);
  const videoArtifactsRef = useRef<Array<VideoStageArtifact | null>>([...INITIAL_NULLS]);
  const audioContextsRef = useRef<Array<AudioStageExecutionContext | null>>([...INITIAL_NULLS]);
  const videoContextsRef = useRef<Array<VideoStageExecutionContext | null>>([...INITIAL_NULLS]);

  const prevAudioConfigRef = useRef<AudioTransmissionConfig>(audioConfig);
  const prevVideoConfigRef = useRef<VideoTransmissionConfig>(videoConfig);

  const abortRef = useRef<AbortController | null>(null);
  const pauseRequestedRef = useRef(false);
  const playbackSpeedRef = useRef<PlaybackSpeed>(playbackSpeed);
  playbackSpeedRef.current = playbackSpeed;

  const commitAudioStatuses = useCallback(
    (
      next: [
        MediaPipelineStageStatus,
        MediaPipelineStageStatus,
        MediaPipelineStageStatus,
        MediaPipelineStageStatus,
      ]
    ) => {
      audioStatusesRef.current = next;
      setAudioStatuses(next);
    },
    []
  );

  const commitVideoStatuses = useCallback(
    (
      next: [
        MediaPipelineStageStatus,
        MediaPipelineStageStatus,
        MediaPipelineStageStatus,
        MediaPipelineStageStatus,
      ]
    ) => {
      videoStatusesRef.current = next;
      setVideoStatuses(next);
    },
    []
  );

  const resetKind = useCallback(
    (kind: MediaKind) => {
      abortRef.current?.abort();
      pauseRequestedRef.current = false;
      setIsRunning(false);
      setRunMode('idle');
      setIsPausedAuto(false);
      setProgressPct(0);
      setProgressLabel('');
      setSimError(null);
      setSelectedStageIdx(0);

      if (kind === 'audio') {
        commitAudioStatuses([...INITIAL_STATUSES]);
        audioArtifactsRef.current = [...INITIAL_NULLS];
        audioContextsRef.current = [...INITIAL_NULLS];
        setAudioArtifacts([...INITIAL_NULLS]);
        setAudioResult(null);
        setAudioStaleFrom(null);
      } else {
        commitVideoStatuses([...INITIAL_STATUSES]);
        videoArtifactsRef.current = [...INITIAL_NULLS];
        videoContextsRef.current = [...INITIAL_NULLS];
        setVideoArtifacts([...INITIAL_NULLS]);
        setVideoResult(null);
        setVideoStaleFrom(null);
      }
    },
    [commitAudioStatuses, commitVideoStatuses]
  );

  // Automatic downstream stage invalidation on audio config edits
  useEffect(() => {
    const prev = prevAudioConfigRef.current;
    prevAudioConfigRef.current = audioConfig;
    const earliest = getEarliestInvalidatedAudioStage(prev, audioConfig);
    if (earliest === null) return;

    const currentStatuses = audioStatusesRef.current;
    const hasCompletedDownstream = ([0, 1, 2, 3] as const).some(
      (idx) => idx >= earliest && (currentStatuses[idx] === 'completed' || currentStatuses[idx] === 'error')
    );
    if (!hasCompletedDownstream) return;

    const nextStatuses = [...currentStatuses] as typeof currentStatuses;
    const nextArtifacts = [...audioArtifactsRef.current];
    const nextContexts = [...audioContextsRef.current];
    for (let i = earliest; i <= 3; i++) {
      if (nextStatuses[i] === 'completed' || nextStatuses[i] === 'error') {
        nextStatuses[i] = 'stale';
      } else if (nextStatuses[i] === 'running') {
        nextStatuses[i] = 'stale';
      }
      nextArtifacts[i] = null;
      nextContexts[i] = null;
    }

    commitAudioStatuses(nextStatuses);
    audioArtifactsRef.current = nextArtifacts;
    audioContextsRef.current = nextContexts;
    setAudioArtifacts(nextArtifacts);
    setAudioResult(null);
    setAudioStaleFrom((prevStale) =>
      prevStale === null ? earliest : (Math.min(prevStale, earliest) as MediaStageIndex)
    );
    setIsPausedAuto(false);
  }, [audioConfig, commitAudioStatuses]);

  // Automatic downstream stage invalidation on video config edits
  useEffect(() => {
    const prev = prevVideoConfigRef.current;
    prevVideoConfigRef.current = videoConfig;
    const earliest = getEarliestInvalidatedVideoStage(prev, videoConfig);
    if (earliest === null) return;

    const currentStatuses = videoStatusesRef.current;
    const hasCompletedDownstream = ([0, 1, 2, 3] as const).some(
      (idx) => idx >= earliest && (currentStatuses[idx] === 'completed' || currentStatuses[idx] === 'error')
    );
    if (!hasCompletedDownstream) return;

    const nextStatuses = [...currentStatuses] as typeof currentStatuses;
    const nextArtifacts = [...videoArtifactsRef.current];
    const nextContexts = [...videoContextsRef.current];
    for (let i = earliest; i <= 3; i++) {
      if (nextStatuses[i] === 'completed' || nextStatuses[i] === 'error' || nextStatuses[i] === 'running') {
        nextStatuses[i] = 'stale';
      }
      nextArtifacts[i] = null;
      nextContexts[i] = null;
    }

    commitVideoStatuses(nextStatuses);
    videoArtifactsRef.current = nextArtifacts;
    videoContextsRef.current = nextContexts;
    setVideoArtifacts(nextArtifacts);
    setVideoResult(null);
    setVideoStaleFrom((prevStale) =>
      prevStale === null ? earliest : (Math.min(prevStale, earliest) as MediaStageIndex)
    );
    setIsPausedAuto(false);
  }, [videoConfig, commitVideoStatuses]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const executeSingleStageInternal = useCallback(
    async (
      kind: MediaKind,
      stageIdx: MediaStageIndex,
      ctrl: AbortController
    ): Promise<boolean> => {
      if (kind === 'audio') {
        if (!audioAsset) return false;
        const statuses = [...audioStatusesRef.current] as typeof audioStatusesRef.current;
        statuses[stageIdx] = 'running';
        commitAudioStatuses(statuses);
        setSelectedStageIdx(stageIdx);
        setProgressPct(Math.max(8, stageIdx * 25 + 10));
        setProgressLabel(`Running Stage ${stageIdx + 1}/4`);

        try {
          const prevCtx = stageIdx === 0 ? null : audioContextsRef.current[stageIdx - 1];
          const out = await executeAudioStageAsync(
            stageIdx,
            prevCtx,
            audioAsset.samples,
            audioAsset.sampleRateHz,
            audioConfig,
            {
              signal: ctrl.signal,
              onProgress: (pct, label) => {
                setProgressPct(pct);
                setProgressLabel(label);
              },
            }
          );

          const nextArtifacts = [...audioArtifactsRef.current];
          const nextContexts = [...audioContextsRef.current];
          nextArtifacts[stageIdx] = out.artifact;
          nextContexts[stageIdx] = out.context;
          audioArtifactsRef.current = nextArtifacts;
          audioContextsRef.current = nextContexts;
          setAudioArtifacts(nextArtifacts);

          const doneStatuses = [...audioStatusesRef.current] as typeof audioStatusesRef.current;
          doneStatuses[stageIdx] = 'completed';
          commitAudioStatuses(doneStatuses);

          if (out.finalResult) {
            setAudioResult(out.finalResult);
          }
          if (stageIdx === 3) {
            setAudioStaleFrom(null);
          } else {
            const remainingStale = ([0, 1, 2, 3] as const).find(
              (i) => i > stageIdx && doneStatuses[i] === 'stale'
            );
            setAudioStaleFrom(remainingStale ?? null);
          }
          return true;
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Audio stage failed.';
          const errStatuses = [...audioStatusesRef.current] as typeof audioStatusesRef.current;
          errStatuses[stageIdx] = msg === 'CANCELLED' ? 'pending' : 'error';
          commitAudioStatuses(errStatuses);
          if (msg !== 'CANCELLED') {
            setSimError(msg);
          }
          return false;
        }
      }

      // Video path
      if (!videoAsset) return false;
      const statuses = [...videoStatusesRef.current] as typeof videoStatusesRef.current;
      statuses[stageIdx] = 'running';
      commitVideoStatuses(statuses);
      setSelectedStageIdx(stageIdx);
      setProgressPct(Math.max(8, stageIdx * 25 + 10));
      setProgressLabel(`Running Stage ${stageIdx + 1}/4`);

      try {
        let activeVideo = videoAsset;
        if (stageIdx === 0 && videoFile) {
          const targetW =
            videoConfig.resolutionTier === 'compact'
              ? 128
              : videoConfig.resolutionTier === 'standard'
                ? 192
                : 256;
          if (
            Math.abs(videoAsset.fps - videoConfig.fps) > 0.75 ||
            videoAsset.analysisWidth !== targetW
          ) {
            const reDecoded = await decodeVideoFileInBrowser(
              videoFile,
              maxSizeMb,
              videoConfig.fps,
              videoConfig.resolutionTier,
              (pct, msg) => {
                setProgressPct(Math.round(pct * 0.25));
                setProgressLabel(msg);
              },
              ctrl.signal
            );
            if (videoMetadata?.objectUrl) {
              URL.revokeObjectURL(videoMetadata.objectUrl);
            }
            onVideoReDecoded(reDecoded.video, reDecoded.metadata);
            activeVideo = reDecoded.video;
          }
        }

        const prevCtx = stageIdx === 0 ? null : videoContextsRef.current[stageIdx - 1];
        const out = await executeVideoStageAsync(
          stageIdx,
          prevCtx,
          activeVideo.frames,
          activeVideo.audio,
          videoConfig,
          {
            signal: ctrl.signal,
            onProgress: (pct, label) => {
              setProgressPct(pct);
              setProgressLabel(label);
            },
          }
        );

        const nextArtifacts = [...videoArtifactsRef.current];
        const nextContexts = [...videoContextsRef.current];
        nextArtifacts[stageIdx] = out.artifact;
        nextContexts[stageIdx] = out.context;
        videoArtifactsRef.current = nextArtifacts;
        videoContextsRef.current = nextContexts;
        setVideoArtifacts(nextArtifacts);

        const doneStatuses = [...videoStatusesRef.current] as typeof videoStatusesRef.current;
        doneStatuses[stageIdx] = 'completed';
        commitVideoStatuses(doneStatuses);

        if (out.finalResult) {
          setVideoResult(out.finalResult);
        }
        if (stageIdx === 3) {
          setVideoStaleFrom(null);
        } else {
          const remainingStale = ([0, 1, 2, 3] as const).find(
            (i) => i > stageIdx && doneStatuses[i] === 'stale'
          );
          setVideoStaleFrom(remainingStale ?? null);
        }
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Video stage failed.';
        const errStatuses = [...videoStatusesRef.current] as typeof videoStatusesRef.current;
        errStatuses[stageIdx] = msg === 'CANCELLED' ? 'pending' : 'error';
        commitVideoStatuses(errStatuses);
        if (msg !== 'CANCELLED') {
          setSimError(msg);
        }
        return false;
      }
    },
    [
      audioAsset,
      audioConfig,
      commitAudioStatuses,
      commitVideoStatuses,
      maxSizeMb,
      onVideoReDecoded,
      videoAsset,
      videoConfig,
      videoFile,
      videoMetadata,
    ]
  );

  const getNextRunnableStage = useCallback(
    (kind: MediaKind): MediaStageIndex | null => {
      const statuses = kind === 'audio' ? audioStatusesRef.current : videoStatusesRef.current;
      const idx = ([0, 1, 2, 3] as const).find((i) => statuses[i] !== 'completed');
      return idx ?? null;
    },
    []
  );

  const runNextStage = useCallback(async () => {
    if (isRunning) return;
    if (mediaKind === 'audio' && !audioAsset) return;
    if (mediaKind === 'video' && !videoAsset) return;

    const nextIdx = getNextRunnableStage(mediaKind);
    if (nextIdx === null) return;

    setSimError(null);
    setIsPausedAuto(false);
    pauseRequestedRef.current = false;

    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    setIsRunning(true);
    setRunMode('single');
    await executeSingleStageInternal(mediaKind, nextIdx, ctrl);
    setIsRunning(false);
    setRunMode('idle');
  }, [
    audioAsset,
    executeSingleStageInternal,
    getNextRunnableStage,
    isRunning,
    mediaKind,
    videoAsset,
  ]);

  const runAllStages = useCallback(
    async (forceFromStart = false) => {
      if (isRunning) return;
      if (mediaKind === 'audio' && !audioAsset) return;
      if (mediaKind === 'video' && !videoAsset) return;

      let startIdx = forceFromStart ? 0 : getNextRunnableStage(mediaKind);
      if (startIdx === null) {
        // Already all completed -> restart cleanly from Stage 0
        startIdx = 0;
        forceFromStart = true;
      }

      if (forceFromStart) {
        if (mediaKind === 'audio') {
          commitAudioStatuses([...INITIAL_STATUSES]);
          audioArtifactsRef.current = [...INITIAL_NULLS];
          audioContextsRef.current = [...INITIAL_NULLS];
          setAudioArtifacts([...INITIAL_NULLS]);
          setAudioResult(null);
          setAudioStaleFrom(null);
        } else {
          commitVideoStatuses([...INITIAL_STATUSES]);
          videoArtifactsRef.current = [...INITIAL_NULLS];
          videoContextsRef.current = [...INITIAL_NULLS];
          setVideoArtifacts([...INITIAL_NULLS]);
          setVideoResult(null);
          setVideoStaleFrom(null);
        }
      }

      setSimError(null);
      setIsPausedAuto(false);
      pauseRequestedRef.current = false;

      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;

      setIsRunning(true);
      setRunMode('auto');

      for (let s = startIdx; s <= 3; s++) {
        if (pauseRequestedRef.current || ctrl.signal.aborted) {
          setIsPausedAuto(true);
          break;
        }
        const ok = await executeSingleStageInternal(
          mediaKind,
          s as MediaStageIndex,
          ctrl
        );
        if (!ok) break;
        if (s < 3) {
          if (pauseRequestedRef.current || ctrl.signal.aborted) {
            setIsPausedAuto(true);
            break;
          }
          try {
            await waitScaledMs(320, () => playbackSpeedRef.current, ctrl.signal);
          } catch {
            break;
          }
          if (pauseRequestedRef.current || ctrl.signal.aborted) {
            setIsPausedAuto(true);
            break;
          }
        }
      }

      setIsRunning(false);
      setRunMode('idle');
    },
    [
      audioAsset,
      commitAudioStatuses,
      commitVideoStatuses,
      executeSingleStageInternal,
      getNextRunnableStage,
      isRunning,
      mediaKind,
      videoAsset,
    ]
  );

  const pauseAuto = useCallback(() => {
    if (!isRunning) return;
    pauseRequestedRef.current = true;
    setIsPausedAuto(true);
  }, [isRunning]);

  const cancelRun = useCallback(() => {
    pauseRequestedRef.current = false;
    setIsPausedAuto(false);
    abortRef.current?.abort();
    setIsRunning(false);
    setRunMode('idle');
  }, []);

  const currentStatuses = mediaKind === 'audio' ? audioStatuses : videoStatuses;
  const currentStaleFrom = mediaKind === 'audio' ? audioStaleFrom : videoStaleFrom;
  const nextStageIdx = getNextRunnableStage(mediaKind);

  return {
    stageStatuses: currentStatuses,
    audioArtifacts,
    videoArtifacts,
    audioResult,
    videoResult,
    staleFromStage: currentStaleFrom,
    selectedStageIdx,
    setSelectedStageIdx: (idx: number) =>
      setSelectedStageIdx(Math.min(3, Math.max(0, idx)) as MediaStageIndex),
    nextStageIdx,
    isRunning,
    runMode,
    isPausedAuto,
    progressPct,
    progressLabel,
    simError,
    setSimError,
    runNextStage,
    runAllStages,
    pauseAuto,
    cancelRun,
    resetPipeline: () => resetKind(mediaKind),
    resetAll: () => {
      resetKind('audio');
      resetKind('video');
    },
  };
}
