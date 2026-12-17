import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  Layers,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import { useChartTheme } from '../../context/ThemeContext';
import { createWavObjectUrl } from '../../services/media/browserMediaDecoder';
import { buildVideoStageComparisonMetrics } from '../../simulation-engine/mediaPipelineStages';
import {
  advanceSimulationCursor,
  type PlaybackSpeed,
} from '../../simulation-engine/playbackClock';
import { PlaybackSpeedSelector } from '../lab/PlaybackSpeedSelector';
import type {
  AudioStageArtifact,
  MediaStageIndex,
  VideoFrameSample,
  VideoStageArtifact,
} from '../../types/mediaLab';

interface StageComparisonPanelProps {
  kind: 'audio' | 'video';
  selectedStageIdx: MediaStageIndex;
  audioArtifacts: Array<AudioStageArtifact | null>;
  videoArtifacts: Array<VideoStageArtifact | null>;
  playbackSpeed?: PlaybackSpeed;
  onPlaybackSpeedChange?: (speed: PlaybackSpeed) => void;
  videoFps?: number;
}

function drawFrameToCanvas(
  canvas: HTMLCanvasElement | null,
  frame: VideoFrameSample | undefined
) {
  if (!canvas || !frame) return;
  if (canvas.width !== frame.width) canvas.width = frame.width;
  if (canvas.height !== frame.height) canvas.height = frame.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const img = ctx.createImageData(frame.width, frame.height);
  img.data.set(frame.rgba);
  ctx.putImageData(img, 0, 0);
}

function drawErrorHeatmapToCanvas(
  canvas: HTMLCanvasElement | null,
  frameA: VideoFrameSample | undefined,
  frameB: VideoFrameSample | undefined
) {
  if (!canvas || !frameA || !frameB) return;
  const w = frameA.width;
  const h = frameA.height;
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const img = ctx.createImageData(w, h);
  const out = img.data;
  const len = w * h * 4;
  for (let i = 0; i < len; i += 4) {
    const dR = Math.abs(frameA.rgba[i] - frameB.rgba[i]);
    const dG = Math.abs(frameA.rgba[i + 1] - frameB.rgba[i + 1]);
    const dB = Math.abs(frameA.rgba[i + 2] - frameB.rgba[i + 2]);
    const meanErr = (dR + dG + dB) / 3;
    const amp = Math.min(255, Math.round(meanErr * 4.2));
    out[i] = amp;
    out[i + 1] = amp < 120 ? amp : Math.max(0, 255 - amp);
    out[i + 2] = Math.max(15, 160 - amp);
    out[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

function computeEnvelopePeak(env: Float32Array): number {
  let maxVal = 0;
  for (let i = 0; i < env.length; i++) {
    if (env[i] > maxVal) maxVal = env[i];
  }
  return maxVal;
}

function buildEnvelopePath(
  env: Float32Array,
  scale = 1,
  w = 640,
  h = 150
): string {
  const len = env.length;
  if (len === 0) return '';
  const safeScale = Math.max(0.05, scale);
  const mid = h / 2;
  const ptsTop: string[] = [];
  const ptsBot: string[] = [];
  for (let i = 0; i < len; i++) {
    const x = (i / Math.max(1, len - 1)) * w;
    const norm = Math.min(1, env[i] / safeScale);
    const amp = norm * (h * 0.44);
    ptsTop.push(`${x.toFixed(1)},${(mid - amp).toFixed(1)}`);
    ptsBot.unshift(`${x.toFixed(1)},${(mid + amp).toFixed(1)}`);
  }
  return `M${ptsTop.join(' L')} L${ptsBot.join(' L')} Z`;
}

function buildSpectrumPath(
  bins: Array<{ freqHz: number; db: number }>,
  maxFreqHz: number,
  w = 640,
  h = 160
): string {
  if (bins.length === 0) return '';
  const safeMaxF = Math.max(100, maxFreqHz);
  return bins
    .map((pt, i) => {
      const x = Math.min(w, Math.max(0, (pt.freqHz / safeMaxF) * w));
      const db = Math.max(-70, Math.min(0, pt.db));
      const y = h - 14 - ((db + 70) / 70) * (h - 24);
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

function AudioStageAudioPlayer({
  artifact,
  accentClass,
  playbackSpeed,
  onPlayStart,
}: {
  artifact: AudioStageArtifact;
  accentClass: string;
  playbackSpeed: PlaybackSpeed;
  onPlayStart?: (el: HTMLAudioElement) => void;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const wavUrl = useMemo(() => {
    if (!artifact.isPlayableAudio || !artifact.audioSamples) return null;
    return createWavObjectUrl(artifact.audioSamples, artifact.sampleRateHz);
  }, [artifact.audioSamples, artifact.isPlayableAudio, artifact.sampleRateHz]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed, wavUrl]);

  useEffect(() => {
    return () => {
      if (wavUrl) URL.revokeObjectURL(wavUrl);
    };
  }, [wavUrl]);

  if (!artifact.isPlayableAudio || !wavUrl) {
    return (
      <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs sm:text-sm text-amber-900 dark:text-amber-200 space-y-1">
        <div className="flex items-center gap-2 font-semibold">
          <Radio className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>RF Passband Signal ({artifact.sampleRateHz.toLocaleString()} Hz)</span>
        </div>
        <p className="leading-relaxed opacity-95">{artifact.audioNote}</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
        <span className={`inline-flex items-center gap-1.5 font-semibold ${accentClass}`}>
          <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Playable Baseband WAV ({artifact.sampleRateHz} Hz)</span>
        </span>
      </div>
      <audio
        ref={audioRef}
        controls
        src={wavUrl}
        onPlay={(e) => onPlayStart?.(e.currentTarget)}
        onLoadedMetadata={(e) => {
          e.currentTarget.playbackRate = playbackSpeed;
        }}
        aria-label={`${artifact.label} audio playback`}
        className="w-full max-w-full min-w-0"
      />
      <p className="text-xs text-[var(--ml-text-muted)]">{artifact.audioNote}</p>
    </div>
  );
}

export function StageComparisonPanel({
  kind,
  selectedStageIdx,
  audioArtifacts,
  videoArtifacts,
  playbackSpeed,
  onPlaybackSpeedChange,
  videoFps,
}: StageComparisonPanelProps) {
  const palette = useChartTheme();
  const isLight = palette.mode === 'light';
  const [internalSpeed, setInternalSpeed] = useState<PlaybackSpeed>(1);
  const activeSpeed = playbackSpeed ?? internalSpeed;
  const handleSpeedChange = onPlaybackSpeedChange ?? setInternalSpeed;
  const speedRef = useRef<PlaybackSpeed>(activeSpeed);
  speedRef.current = activeSpeed;

  const completedIndices = useMemo(() => {
    const list: MediaStageIndex[] = [];
    for (const idx of [0, 1, 2, 3] as const) {
      if (kind === 'audio' ? audioArtifacts[idx] : videoArtifacts[idx]) {
        list.push(idx);
      }
    }
    return list;
  }, [audioArtifacts, kind, videoArtifacts]);

  const [viewMode, setViewMode] = useState<'inspect' | 'compare'>('inspect');
  const [stageAIdx, setStageAIdx] = useState<MediaStageIndex>(0);
  const [stageBIdx, setStageBIdx] = useState<MediaStageIndex>(1);

  // Synchronized frame playback state for Video stage inspect / comparison
  const [frameIdx, setFrameIdx] = useState(0);
  const [isPlayingVideo, setIsPlayingVideo] = useState(false);

  const singleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const compCanvasARef = useRef<HTMLCanvasElement | null>(null);
  const compCanvasBRef = useRef<HTMLCanvasElement | null>(null);
  const compDiffCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const frameFloatRef = useRef<number>(0);
  const videoStageAudioRef = useRef<HTMLAudioElement | null>(null);
  const videoAudioARef = useRef<HTMLAudioElement | null>(null);
  const videoAudioBRef = useRef<HTMLAudioElement | null>(null);
  const stageAudioCompareRef = useRef<HTMLAudioElement | null>(null);

  const handleStageAudioPlayStart = (activeEl: HTMLAudioElement) => {
    if (stageAudioCompareRef.current && stageAudioCompareRef.current !== activeEl) {
      stageAudioCompareRef.current.pause();
    }
    stageAudioCompareRef.current = activeEl;
  };

  // Keep stageAIdx / stageBIdx pointing at valid completed stages
  useEffect(() => {
    if (completedIndices.length < 2) {
      if (viewMode === 'compare') setViewMode('inspect');
      return;
    }
    if (!completedIndices.includes(stageAIdx)) {
      setStageAIdx(completedIndices[0]);
    }
    if (!completedIndices.includes(stageBIdx) || stageBIdx === stageAIdx) {
      setStageBIdx(completedIndices[completedIndices.length - 1]);
    }
  }, [completedIndices, stageAIdx, stageBIdx, viewMode]);

  const activeAudioArt = audioArtifacts[selectedStageIdx] ?? null;
  const activeVideoArt = videoArtifacts[selectedStageIdx] ?? null;

  const audioA = audioArtifacts[stageAIdx] ?? null;
  const audioB = audioArtifacts[stageBIdx] ?? null;
  const videoA = videoArtifacts[stageAIdx] ?? null;
  const videoB = videoArtifacts[stageBIdx] ?? null;

  const canCompare = completedIndices.length >= 2;
  const effectiveMode = canCompare ? viewMode : 'inspect';

  // Reset frame index when switching stage or mode
  const maxFrames =
    kind === 'video'
      ? effectiveMode === 'compare' && videoA && videoB
        ? Math.min(videoA.frames.length, videoB.frames.length)
        : activeVideoArt?.frames.length ?? 0
      : 0;
  const safeFrameIdx = maxFrames > 0 ? Math.min(frameIdx, maxFrames - 1) : 0;

  const inferredFps = useMemo(() => {
    const art = effectiveMode === 'compare' ? videoA : activeVideoArt;
    if (art && art.frameMetrics.length >= 2) {
      const dt = art.frameMetrics[1].timestampSec - art.frameMetrics[0].timestampSec;
      if (dt > 0.01) return Math.max(1, Math.min(30, 1 / dt));
    }
    return videoFps ?? 4;
  }, [activeVideoArt, effectiveMode, videoA, videoFps]);

  useEffect(() => {
    setIsPlayingVideo(false);
    setFrameIdx(0);
    frameFloatRef.current = 0;
  }, [kind, selectedStageIdx, stageAIdx, stageBIdx, effectiveMode]);

  // Video rendering effect
  useEffect(() => {
    if (kind !== 'video') return;
    if (effectiveMode === 'inspect' && activeVideoArt) {
      drawFrameToCanvas(singleCanvasRef.current, activeVideoArt.frames[safeFrameIdx]);
    } else if (effectiveMode === 'compare' && videoA && videoB) {
      const fA = videoA.frames[safeFrameIdx];
      const fB = videoB.frames[safeFrameIdx];
      drawFrameToCanvas(compCanvasARef.current, fA);
      drawFrameToCanvas(compCanvasBRef.current, fB);
      drawErrorHeatmapToCanvas(compDiffCanvasRef.current, fA, fB);
    }
  }, [activeVideoArt, effectiveMode, kind, safeFrameIdx, videoA, videoB]);

  // Drift-free requestAnimationFrame video playback timer scaled by activeSpeed
  useEffect(() => {
    if (!isPlayingVideo || maxFrames <= 1) return;
    let rafId = 0;
    let lastNow = performance.now();

    const tick = (now: number) => {
      const dtSec = Math.max(0, Math.min(0.1, (now - lastNow) / 1000));
      lastNow = now;
      const step = advanceSimulationCursor({
        cursorFloat: frameFloatRef.current,
        dtSec,
        stepsPerSecond: inferredFps,
        speed: speedRef.current,
        totalSteps: maxFrames,
        wrap: true,
      });
      frameFloatRef.current = step.nextCursorFloat;
      setFrameIdx((prev) => (prev === step.cursorIndex ? prev : step.cursorIndex));
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlayingVideo, maxFrames, inferredFps]);

  const videoStageAudioUrl = useMemo(() => {
    if (kind !== 'video' || !activeVideoArt?.audioSamples || !activeVideoArt.audioSampleRateHz) {
      return null;
    }
    return createWavObjectUrl(activeVideoArt.audioSamples, activeVideoArt.audioSampleRateHz);
  }, [activeVideoArt, kind]);

  const videoAudioUrlA = useMemo(() => {
    if (kind !== 'video' || !videoA?.audioSamples || !videoA.audioSampleRateHz) return null;
    return createWavObjectUrl(videoA.audioSamples, videoA.audioSampleRateHz);
  }, [kind, videoA]);

  const videoAudioUrlB = useMemo(() => {
    if (kind !== 'video' || !videoB?.audioSamples || !videoB.audioSampleRateHz) return null;
    return createWavObjectUrl(videoB.audioSamples, videoB.audioSampleRateHz);
  }, [kind, videoB]);

  useEffect(() => {
    if (videoStageAudioRef.current) videoStageAudioRef.current.playbackRate = activeSpeed;
    if (videoAudioARef.current) videoAudioARef.current.playbackRate = activeSpeed;
    if (videoAudioBRef.current) videoAudioBRef.current.playbackRate = activeSpeed;
  }, [activeSpeed, videoStageAudioUrl, videoAudioUrlA, videoAudioUrlB]);

  useEffect(() => () => { if (videoStageAudioUrl) URL.revokeObjectURL(videoStageAudioUrl); }, [videoStageAudioUrl]);
  useEffect(() => () => { if (videoAudioUrlA) URL.revokeObjectURL(videoAudioUrlA); }, [videoAudioUrlA]);
  useEffect(() => () => { if (videoAudioUrlB) URL.revokeObjectURL(videoAudioUrlB); }, [videoAudioUrlB]);

  const videoComparisonMetrics = useMemo(() => {
    if (kind !== 'video' || !videoA || !videoB) return null;
    return buildVideoStageComparisonMetrics(videoA, videoB);
  }, [kind, videoA, videoB]);

  const singleSpecMaxFreqHz =
    activeAudioArt && activeAudioArt.spectrumDb.length > 0
      ? activeAudioArt.spectrumDb[activeAudioArt.spectrumDb.length - 1].freqHz
      : activeAudioArt
        ? activeAudioArt.sampleRateHz / 2
        : 4000;

  const compMaxFreqHz = useMemo(() => {
    const maxA =
      audioA && audioA.spectrumDb.length > 0
        ? audioA.spectrumDb[audioA.spectrumDb.length - 1].freqHz
        : audioA
          ? audioA.sampleRateHz / 2
          : 4000;
    const maxB =
      audioB && audioB.spectrumDb.length > 0
        ? audioB.spectrumDb[audioB.spectrumDb.length - 1].freqHz
        : audioB
          ? audioB.sampleRateHz / 2
          : 4000;
    return Math.max(maxA, maxB, 100);
  }, [audioA, audioB]);

  if (completedIndices.length === 0) {
    return null;
  }

  const handleQuickCompare = (preset: 'prev-curr' | 'orig-final') => {
    if (completedIndices.length < 2) return;
    setViewMode('compare');
    if (preset === 'orig-final' && completedIndices.includes(0) && completedIndices.includes(3)) {
      setStageAIdx(0);
      setStageBIdx(3);
    } else {
      const last = completedIndices[completedIndices.length - 1];
      const prev = completedIndices[completedIndices.length - 2];
      setStageAIdx(prev);
      setStageBIdx(last);
    }
  };

  return (
    <section
      className="ml-reveal rounded-2xl border ml-card p-4 sm:p-6 lg:p-7 space-y-5"
      aria-label="Stage artifact inspection and two-stage comparison"
    >
      {/* Header & Mode Switcher */}
      <div className="flex flex-col gap-3 border-b border-[var(--ml-border)] pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[var(--ml-accent-text)]">
            <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Intermediate Buffer Inspection &amp; Two-Stage A/B Diff</span>
          </div>
          <h2 className="mt-1 ml-h2">
            {effectiveMode === 'compare'
              ? 'Compare Any Two Completed Stages'
              : `Inspect Stage 0${selectedStageIdx + 1} Output`}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="ml-segmented" role="group" aria-label="Inspection view mode">
            <button
              type="button"
              aria-pressed={effectiveMode === 'inspect'}
              data-active={effectiveMode === 'inspect'}
              onClick={() => setViewMode('inspect')}
              className="ml-segmented-tab !min-h-[40px] !px-3.5 text-xs sm:text-sm whitespace-nowrap"
            >
              Inspect Stage 0{selectedStageIdx + 1}
            </button>
            <button
              type="button"
              disabled={!canCompare}
              aria-pressed={effectiveMode === 'compare'}
              data-active={effectiveMode === 'compare'}
              onClick={() => setViewMode('compare')}
              className="ml-segmented-tab !min-h-[40px] !px-3.5 text-xs sm:text-sm whitespace-nowrap disabled:opacity-40"
            >
              <ArrowLeftRight className="h-3.5 w-3.5 mr-1.5 shrink-0" aria-hidden="true" />
              Compare Two Stages
            </button>
          </div>

          {canCompare && (
            <>
              <button
                type="button"
                onClick={() => handleQuickCompare('prev-curr')}
                className="ml-chip text-xs whitespace-nowrap"
              >
                Previous vs Current
              </button>
              <button
                type="button"
                disabled={!completedIndices.includes(0) || !completedIndices.includes(3)}
                onClick={() => handleQuickCompare('orig-final')}
                className="ml-chip text-xs whitespace-nowrap disabled:opacity-40"
              >
                Original vs Final
              </button>
            </>
          )}

          <PlaybackSpeedSelector
            compact
            speed={activeSpeed}
            onSpeedChange={handleSpeedChange}
          />
        </div>
      </div>

      {/* Stage A vs Stage B Selectors when comparing */}
      {effectiveMode === 'compare' && canCompare && (
        <div className="grid gap-3 sm:grid-cols-2 rounded-xl border ml-panel p-3.5 sm:p-4">
          <label className="flex flex-col gap-1.5 text-xs sm:text-sm font-medium text-[var(--ml-accent-text)]">
            <span>Stage A (Baseline)</span>
            <select
              aria-label="Compare Stage A"
              value={stageAIdx}
              onChange={(e) => setStageAIdx(Number(e.target.value) as MediaStageIndex)}
              className="ml-select w-full font-mono text-[var(--ml-text-primary)]"
            >
              {completedIndices.map((idx) => {
                const art = kind === 'audio' ? audioArtifacts[idx] : videoArtifacts[idx];
                return (
                  <option key={`a-${idx}`} value={idx} className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">
                    Stage 0{idx + 1}: {art?.label ?? ''}
                  </option>
                );
              })}
            </select>
          </label>

          <label className="flex flex-col gap-1.5 text-xs sm:text-sm font-medium text-amber-700 dark:text-amber-300">
            <span>Stage B (Target Comparison)</span>
            <select
              aria-label="Compare Stage B"
              value={stageBIdx}
              onChange={(e) => setStageBIdx(Number(e.target.value) as MediaStageIndex)}
              className="ml-select w-full font-mono text-[var(--ml-text-primary)]"
            >
              {completedIndices.map((idx) => {
                const art = kind === 'audio' ? audioArtifacts[idx] : videoArtifacts[idx];
                return (
                  <option key={`b-${idx}`} value={idx} className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">
                    Stage 0{idx + 1}: {art?.label ?? ''}
                  </option>
                );
              })}
            </select>
          </label>
        </div>
      )}

      {/* SINGLE-STAGE INSPECT MODE */}
      {effectiveMode === 'inspect' && (
        <>
          {kind === 'audio' ? (
            activeAudioArt ? (
              <div className="space-y-4">
                <div className="rounded-xl border ml-panel p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs sm:text-sm font-semibold text-[var(--ml-accent-text)]">
                      Stage 0{activeAudioArt.stageIndex + 1} · {activeAudioArt.label}
                    </span>
                    <span className="font-mono text-xs text-[var(--ml-text-muted)]">
                      {activeAudioArt.sampleRateHz.toLocaleString()} Hz · Computed in{' '}
                      {Math.max(1, Math.round(activeAudioArt.durationMs))} ms
                    </span>
                  </div>
                  <p className="text-sm text-[var(--ml-text-body)]">{activeAudioArt.summary}</p>
                  <AudioStageAudioPlayer
                    artifact={activeAudioArt}
                    accentClass="text-[var(--ml-accent-text)]"
                    playbackSpeed={activeSpeed}
                  />
                </div>

                <div className="grid gap-4 lg:grid-cols-2">
                  <div className="min-w-0 rounded-xl border ml-panel p-4 space-y-2.5">
                    {(() => {
                      const singleEnvScale = Math.max(1.0, computeEnvelopePeak(activeAudioArt.envelope));
                      return (
                        <>
                          <div className="flex items-center justify-between gap-2 text-xs sm:text-sm font-semibold text-[var(--ml-text-primary)]">
                            <span className="inline-flex items-center gap-2">
                              <Activity className="h-4 w-4 text-[var(--ml-accent-text)] shrink-0" aria-hidden="true" />
                              <span>Stage Envelope Profile</span>
                            </span>
                            <span className="font-mono text-xs font-normal text-[var(--ml-text-muted)]">
                              ±{singleEnvScale.toFixed(2)} V
                            </span>
                          </div>
                          <svg
                            viewBox="0 0 640 150"
                            role="img"
                            className="w-full rounded-xl border ml-plot"
                            aria-label={`Stage ${activeAudioArt.stageIndex + 1} audio envelope`}
                          >
                            <line x1="0" y1="75" x2="640" y2="75" stroke={palette.axis} strokeWidth="1" />
                            <path
                              d={buildEnvelopePath(activeAudioArt.envelope, singleEnvScale)}
                              fill={isLight ? 'rgba(8,127,140,0.22)' : 'rgba(53,198,200,0.24)'}
                              stroke={palette.tracePrimary}
                              strokeWidth="1.4"
                            />
                          </svg>
                        </>
                      );
                    })()}
                  </div>

                  <div className="min-w-0 rounded-xl border ml-panel p-4 space-y-2.5">
                    <div className="flex items-center justify-between text-xs sm:text-sm font-semibold text-[var(--ml-text-primary)]">
                      <span>Magnitude Spectrum (dB)</span>
                      <span className="font-mono text-xs text-[var(--ml-text-muted)]">
                        0 – {(singleSpecMaxFreqHz / 1000).toFixed(1)} kHz
                      </span>
                    </div>
                    <svg
                      viewBox="0 0 640 160"
                      role="img"
                      className="w-full rounded-xl border ml-plot"
                      aria-label={`Stage ${activeAudioArt.stageIndex + 1} magnitude spectrum`}
                    >
                      <line x1="0" y1="40" x2="640" y2="40" stroke={palette.gridStrong} strokeDasharray="3 3" />
                      <line x1="0" y1="95" x2="640" y2="95" stroke={palette.gridStrong} strokeDasharray="3 3" />
                      <path
                        d={buildSpectrumPath(activeAudioArt.spectrumDb, singleSpecMaxFreqHz)}
                        fill="none"
                        stroke={palette.tracePrimary}
                        strokeWidth="1.9"
                      />
                    </svg>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-[var(--ml-border)] p-5 text-sm text-[var(--ml-text-muted)]">
                Stage 0{selectedStageIdx + 1} has not been computed yet. Click{' '}
                <strong>Next Stage</strong> above to process it sequentially from the prior stage.
              </div>
            )
          ) : activeVideoArt ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border ml-panel p-3.5 sm:p-4">
                <div>
                  <div className="font-mono text-xs sm:text-sm font-semibold text-[var(--ml-accent-text)]">
                    Stage 0{activeVideoArt.stageIndex + 1} · {activeVideoArt.label}
                  </div>
                  <p className="mt-1 text-xs sm:text-sm text-[var(--ml-text-body)]">
                    {activeVideoArt.summary}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsPlayingVideo((p) => !p)}
                    aria-pressed={isPlayingVideo}
                    className="ml-btn-primary !min-h-[40px] !rounded-xl !px-3.5 text-xs sm:text-sm"
                  >
                    {isPlayingVideo ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
                    <span>{isPlayingVideo ? 'Pause' : 'Play Frames'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsPlayingVideo(false);
                      setFrameIdx((f) => {
                        const next = Math.max(0, f - 1);
                        frameFloatRef.current = next;
                        return next;
                      });
                    }}
                    aria-label="Previous stage video frame"
                    className="ml-btn-icon !h-10 !w-10 !rounded-xl"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsPlayingVideo(false);
                      setFrameIdx((f) => {
                        const next = Math.min(maxFrames - 1, f + 1);
                        frameFloatRef.current = next;
                        return next;
                      });
                    }}
                    aria-label="Next stage video frame"
                    className="ml-btn-icon !h-10 !w-10 !rounded-xl"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="grid gap-4 lg:grid-cols-12 items-start">
                <div className="min-w-0 lg:col-span-7 rounded-xl border ml-panel p-3.5 sm:p-4 space-y-2.5">
                  <div className="flex items-center justify-between text-xs sm:text-sm">
                    <span className="font-semibold text-[var(--ml-text-primary)]">
                      Frame #{(safeFrameIdx + 1).toString().padStart(2, '0')} / {maxFrames}
                    </span>
                    <span className="font-mono text-[var(--ml-accent-text)] tabular-nums">
                      PSNR {(activeVideoArt.frameMetrics[safeFrameIdx]?.psnrDb ?? 0).toFixed(1)} dB · SSIM{' '}
                      {(activeVideoArt.frameMetrics[safeFrameIdx]?.ssim ?? 0).toFixed(3)}
                    </span>
                  </div>
                  <canvas
                    ref={singleCanvasRef}
                    role="img"
                    aria-label={`${activeVideoArt.label} frame ${safeFrameIdx + 1}`}
                    className="w-full rounded-lg bg-black aspect-video object-contain"
                  />
                  {maxFrames > 1 && (
                    <input
                      type="range"
                      min={0}
                      max={maxFrames - 1}
                      value={safeFrameIdx}
                      aria-label="Stage video frame scrubber"
                      onChange={(e) => {
                        const next = Number(e.target.value);
                        setIsPlayingVideo(false);
                        frameFloatRef.current = next;
                        setFrameIdx(next);
                      }}
                      className="moged-slider w-full"
                    />
                  )}
                </div>

                <div className="min-w-0 lg:col-span-5 space-y-3">
                  <div className="grid grid-cols-2 gap-2.5">
                    {activeVideoArt.metrics.map((m) => (
                      <div key={m.label} className="ml-metric-tile">
                        <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">
                          {m.label}
                        </div>
                        <div className="mt-1 font-mono text-sm sm:text-base font-bold text-[var(--ml-text-primary)]">
                          {m.value}
                        </div>
                      </div>
                    ))}
                  </div>

                  {videoStageAudioUrl ? (
                    <div className="rounded-xl border ml-panel p-3.5 space-y-2">
                      <div className="text-xs sm:text-sm font-semibold text-[var(--ml-accent-text)]">
                        Stage Audio Stream
                      </div>
                      <audio
                        ref={videoStageAudioRef}
                        controls
                        src={videoStageAudioUrl}
                        onLoadedMetadata={(e) => {
                          e.currentTarget.playbackRate = activeSpeed;
                        }}
                        aria-label={`${activeVideoArt.label} audio track`}
                        className="w-full max-w-full min-w-0"
                      />
                      <p className="text-xs text-[var(--ml-text-muted)]">{activeVideoArt.audioNote}</p>
                    </div>
                  ) : (
                    <div className="rounded-xl border ml-panel p-3.5 text-xs sm:text-sm text-[var(--ml-text-muted)]">
                      {activeVideoArt.audioNote}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[var(--ml-border)] p-5 text-sm text-[var(--ml-text-muted)]">
              Stage 0{selectedStageIdx + 1} has not been computed yet. Click{' '}
              <strong>Next Stage</strong> above to process it sequentially from the prior stage.
            </div>
          )}
        </>
      )}

      {/* TWO-STAGE COMPARE MODE */}
      {effectiveMode === 'compare' && canCompare && (
        <>
          {kind === 'audio' && audioA && audioB && (
            <div className="space-y-4">
              <div className="grid gap-3.5 md:grid-cols-2">
                <div className="min-w-0 rounded-xl border ml-panel p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs sm:text-sm font-semibold text-[var(--ml-accent-text)]">
                      Stage A · 0{audioA.stageIndex + 1}: {audioA.label}
                    </span>
                    <span className="font-mono text-xs text-[var(--ml-text-muted)]">
                      {audioA.metrics[0]?.value}
                    </span>
                  </div>
                  <AudioStageAudioPlayer
                    artifact={audioA}
                    accentClass="text-[var(--ml-accent-text)]"
                    playbackSpeed={activeSpeed}
                    onPlayStart={handleStageAudioPlayStart}
                  />
                </div>

                <div className="min-w-0 rounded-xl border border-amber-500/35 bg-amber-50/40 dark:bg-[#191d24] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs sm:text-sm font-semibold text-amber-800 dark:text-amber-300">
                      Stage B · 0{audioB.stageIndex + 1}: {audioB.label}
                    </span>
                    <span className="font-mono text-xs text-[var(--ml-text-muted)]">
                      {audioB.metrics[0]?.value}
                    </span>
                  </div>
                  <AudioStageAudioPlayer
                    artifact={audioB}
                    accentClass="text-amber-800 dark:text-amber-300"
                    playbackSpeed={activeSpeed}
                    onPlayStart={handleStageAudioPlayStart}
                  />
                </div>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <div className="min-w-0 rounded-xl border ml-panel p-4 space-y-2.5">
                  {(() => {
                    const sharedEnvScale = Math.max(
                      1.0,
                      computeEnvelopePeak(audioA.envelope),
                      computeEnvelopePeak(audioB.envelope)
                    );
                    return (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                          <span className="font-semibold text-[var(--ml-text-primary)]">
                            Envelope Comparison Overlay (±{sharedEnvScale.toFixed(2)} V shared)
                          </span>
                          <span>
                            <span className="font-medium text-[var(--ml-accent-text)]">Stage A (Teal)</span> ·{' '}
                            <span className="font-medium text-amber-700 dark:text-amber-400">Stage B (Amber)</span>
                          </span>
                        </div>
                        <svg
                          viewBox="0 0 640 150"
                          role="img"
                          className="w-full rounded-xl border ml-plot"
                          aria-label="Stage A vs Stage B audio envelope comparison"
                        >
                          <line x1="0" y1="75" x2="640" y2="75" stroke={palette.axis} strokeWidth="1" />
                          <path
                            d={buildEnvelopePath(audioA.envelope, sharedEnvScale)}
                            fill={isLight ? 'rgba(8,127,140,0.22)' : 'rgba(53,198,200,0.24)'}
                            stroke={palette.tracePrimary}
                            strokeWidth="1.2"
                          />
                          <path
                            d={buildEnvelopePath(audioB.envelope, sharedEnvScale)}
                            fill={isLight ? 'rgba(201,106,9,0.2)' : 'rgba(251,191,36,0.22)'}
                            stroke={palette.traceDemod}
                            strokeWidth="1.2"
                          />
                        </svg>
                      </>
                    );
                  })()}
                </div>

                <div className="min-w-0 rounded-xl border ml-panel p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                    <span className="font-semibold text-[var(--ml-text-primary)]">
                      Spectrum Overlay (0 – {(compMaxFreqHz / 1000).toFixed(1)} kHz)
                    </span>
                    <span>
                      <span className="font-medium text-[var(--ml-accent-text)]">Stage A (Dashed)</span> ·{' '}
                      <span className="font-medium text-emerald-700 dark:text-emerald-400">Stage B (Solid)</span>
                    </span>
                  </div>
                  <svg
                    viewBox="0 0 640 160"
                    role="img"
                    className="w-full rounded-xl border ml-plot"
                    aria-label="Stage A vs Stage B frequency spectrum comparison"
                  >
                    <line x1="0" y1="40" x2="640" y2="40" stroke={palette.gridStrong} strokeDasharray="3 3" />
                    <line x1="0" y1="95" x2="640" y2="95" stroke={palette.gridStrong} strokeDasharray="3 3" />
                    <path
                      d={buildSpectrumPath(audioA.spectrumDb, compMaxFreqHz)}
                      fill="none"
                      stroke={palette.tracePrimary}
                      strokeDasharray="5 3"
                      strokeWidth="1.7"
                    />
                    <path
                      d={buildSpectrumPath(audioB.spectrumDb, compMaxFreqHz)}
                      fill="none"
                      stroke={palette.traceMessage}
                      strokeWidth="1.8"
                    />
                  </svg>
                  {audioA.sampleRateHz !== audioB.sampleRateHz && (
                    <p className="text-xs text-[var(--ml-text-muted)]">
                      Note: Baseband ({audioA.sampleRateHz} Hz) vs RF passband ({audioB.sampleRateHz} Hz) plotted on a unified frequency axis.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {kind === 'video' && videoA && videoB && videoComparisonMetrics && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsPlayingVideo((p) => !p)}
                    aria-pressed={isPlayingVideo}
                    className="ml-btn-primary !min-h-[40px] !rounded-xl !px-3.5 text-xs sm:text-sm"
                  >
                    {isPlayingVideo ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
                    <span>{isPlayingVideo ? 'Pause Sync' : 'Play Synced Stages'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsPlayingVideo(false);
                      setFrameIdx((f) => {
                        const next = Math.max(0, f - 1);
                        frameFloatRef.current = next;
                        return next;
                      });
                    }}
                    aria-label="Previous compared video frame"
                    className="ml-btn-icon !h-10 !w-10 !rounded-xl"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsPlayingVideo(false);
                      setFrameIdx((f) => {
                        const next = Math.min(maxFrames - 1, f + 1);
                        frameFloatRef.current = next;
                        return next;
                      });
                    }}
                    aria-label="Next compared video frame"
                    className="ml-btn-icon !h-10 !w-10 !rounded-xl"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsPlayingVideo(false);
                      frameFloatRef.current = 0;
                      setFrameIdx(0);
                    }}
                    aria-label="Reset compared video frames to start"
                    className="ml-btn-icon !h-10 !w-10 !rounded-xl"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="font-mono text-xs sm:text-sm text-[var(--ml-text-muted)] tabular-nums">
                  Pairwise A↔B PSNR:{' '}
                  <strong className="text-[var(--ml-accent-text)]">
                    {videoComparisonMetrics.meanPairPsnrDb.toFixed(2)} dB
                  </strong>{' '}
                  · SSIM:{' '}
                  <strong className="text-[var(--ml-text-primary)]">
                    {videoComparisonMetrics.meanPairSsim.toFixed(3)}
                  </strong>
                </div>
              </div>

              <div className="grid gap-3.5 md:grid-cols-3">
                <div className="min-w-0 rounded-xl border ml-panel p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                    <span className="font-semibold text-[var(--ml-accent-text)] truncate">
                      A: 0{videoA.stageIndex + 1} {videoA.shortTitle}
                    </span>
                    <span className="font-mono text-xs tabular-nums">
                      {(videoA.frameMetrics[safeFrameIdx]?.psnrDb ?? 0).toFixed(1)} dB
                    </span>
                  </div>
                  <canvas
                    ref={compCanvasARef}
                    role="img"
                    aria-label={`Stage A frame ${safeFrameIdx + 1}`}
                    className="w-full rounded-lg bg-black aspect-video object-contain"
                  />
                </div>

                <div className="min-w-0 rounded-xl border border-amber-500/35 bg-amber-50/40 dark:bg-[#191d24] p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                    <span className="font-semibold text-amber-800 dark:text-amber-300 truncate">
                      B: 0{videoB.stageIndex + 1} {videoB.shortTitle}
                    </span>
                    <span className="font-mono text-xs tabular-nums">
                      {(videoB.frameMetrics[safeFrameIdx]?.psnrDb ?? 0).toFixed(1)} dB
                    </span>
                  </div>
                  <canvas
                    ref={compCanvasBRef}
                    role="img"
                    aria-label={`Stage B frame ${safeFrameIdx + 1}`}
                    className="w-full rounded-lg bg-black aspect-video object-contain"
                  />
                </div>

                <div className="min-w-0 rounded-xl border ml-panel p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                    <span className="font-semibold text-[var(--ml-text-primary)] truncate">
                      |Stage B − Stage A| × 4
                    </span>
                    <span className="font-mono text-xs tabular-nums">
                      SSIM {(videoComparisonMetrics.pairFrameMetrics[safeFrameIdx]?.pairSsim ?? 1).toFixed(3)}
                    </span>
                  </div>
                  <canvas
                    ref={compDiffCanvasRef}
                    role="img"
                    aria-label={`Stage A vs Stage B difference heatmap frame ${safeFrameIdx + 1}`}
                    className="w-full rounded-lg bg-black aspect-video object-contain"
                  />
                </div>
              </div>

              {maxFrames > 1 && (
                <input
                  type="range"
                  min={0}
                  max={maxFrames - 1}
                  value={safeFrameIdx}
                  aria-label="Compared video frame scrubber"
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    setIsPlayingVideo(false);
                    frameFloatRef.current = next;
                    setFrameIdx(next);
                  }}
                  className="moged-slider w-full"
                />
              )}

              {(videoAudioUrlA || videoAudioUrlB) && (
                <div className="grid gap-3 md:grid-cols-2">
                  {videoAudioUrlA && (
                    <div className="rounded-xl border ml-panel p-3.5 space-y-1.5">
                      <div className="text-xs font-semibold text-[var(--ml-accent-text)]">
                        Stage A Embedded Audio
                      </div>
                      <audio
                        ref={videoAudioARef}
                        controls
                        src={videoAudioUrlA}
                        onPlay={() => videoAudioBRef.current?.pause()}
                        onLoadedMetadata={(e) => {
                          e.currentTarget.playbackRate = activeSpeed;
                        }}
                        className="w-full max-w-full min-w-0"
                      />
                    </div>
                  )}
                  {videoAudioUrlB && (
                    <div className="rounded-xl border ml-panel p-3.5 space-y-1.5">
                      <div className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                        Stage B Embedded Audio
                      </div>
                      <audio
                        ref={videoAudioBRef}
                        controls
                        src={videoAudioUrlB}
                        onPlay={() => videoAudioARef.current?.pause()}
                        onLoadedMetadata={(e) => {
                          e.currentTarget.playbackRate = activeSpeed;
                        }}
                        className="w-full max-w-full min-w-0"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
