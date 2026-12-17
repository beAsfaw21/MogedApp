import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FastForward,
  Loader2,
  Pause,
  Play,
  Radio,
  RotateCcw,
  StepForward,
} from 'lucide-react';
import { useChartTheme } from '../../context/ThemeContext';
import {
  formatPlaybackSpeed,
  type PlaybackSpeed,
} from '../../simulation-engine/playbackClock';
import { PlaybackSpeedSelector } from '../lab/PlaybackSpeedSelector';
import type {
  AudioPipelineStageSnapshot,
  AudioStageArtifact,
  MediaPipelineStageStatus,
  MediaStageIndex,
  VideoPipelineStageSnapshot,
  VideoStageArtifact,
} from '../../types/mediaLab';

interface AnimatedMediaPipelineProps {
  kind: 'audio' | 'video';
  hasMedia?: boolean;
  audioStages?: AudioPipelineStageSnapshot[];
  videoStages?: VideoPipelineStageSnapshot[];
  audioArtifacts?: Array<AudioStageArtifact | null>;
  videoArtifacts?: Array<VideoStageArtifact | null>;
  stageStatuses?: [
    MediaPipelineStageStatus,
    MediaPipelineStageStatus,
    MediaPipelineStageStatus,
    MediaPipelineStageStatus,
  ];
  staleFromStage?: MediaStageIndex | null;
  nextStageIdx?: MediaStageIndex | null;
  isRunning: boolean;
  runMode?: 'idle' | 'single' | 'auto';
  isPausedAuto?: boolean;
  activeProgressPct: number;
  activeProgressLabel: string;
  selectedStageIdx?: number;
  onSelectStageIdx?: (idx: number) => void;
  onRunNextStage?: () => void;
  onRunAllStages?: () => void;
  onPauseAuto?: () => void;
  onRestartPipeline?: () => void;
  defaultStageTitles?: string[];
  playbackSpeed?: PlaybackSpeed;
  onPlaybackSpeedChange?: (speed: PlaybackSpeed) => void;
}

const DEFAULT_AUDIO_LABELS = [
  '1. Input Baseband m(t)',
  '2. Analog RF Modulator',
  '3. Physical Channel',
  '4. Demodulator & Output',
];

const DEFAULT_VIDEO_LABELS = [
  '1. Source Frames & YUV',
  '2. Raster Scan & BW Filter',
  '3. Analog RF Channel',
  '4. Demodulator & De-emphasis',
];

function MiniWaveformSvg({
  samples,
  referenceScale = 1,
}: {
  samples: number[];
  referenceScale?: number;
}) {
  const palette = useChartTheme();
  const { path, scale } = useMemo(() => {
    if (!samples || samples.length === 0) return { path: '', scale: referenceScale };
    const w = 320;
    const h = 80;
    const mid = h / 2;
    let maxAbs = 0;
    for (let i = 0; i < samples.length; i++) {
      const a = Math.abs(samples[i]);
      if (a > maxAbs) maxAbs = a;
    }
    const effectiveScale = Math.max(referenceScale, maxAbs, 0.1);
    const d = samples
      .map((v, i) => {
        const x = (i / Math.max(1, samples.length - 1)) * w;
        const clamped = Math.max(-effectiveScale, Math.min(effectiveScale, v));
        const y = mid - (clamped / effectiveScale) * (h * 0.42);
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
    return { path: d, scale: effectiveScale };
  }, [samples, referenceScale]);

  return (
    <div className="space-y-1">
      <svg
        viewBox="0 0 320 80"
        role="img"
        className="h-20 w-full rounded-xl border ml-plot"
        aria-label={`Stage waveform snapshot (±${scale.toFixed(2)} V)`}
      >
        <line x1="0" y1="40" x2="320" y2="40" stroke={palette.axis} strokeWidth="1" />
        {path && <path d={path} fill="none" stroke={palette.tracePrimary} strokeWidth="1.8" />}
      </svg>
      <div className="flex justify-between font-mono text-[11px] text-[var(--ml-text-muted)]">
        <span>±{scale.toFixed(2)} V scale</span>
        <span>Time window</span>
      </div>
    </div>
  );
}

function MiniSpectrumSvg({ bins }: { bins: Array<{ freqHz: number; db: number }> }) {
  const palette = useChartTheme();
  const path = useMemo(() => {
    if (!bins || bins.length === 0) return '';
    const w = 320;
    const h = 80;
    return bins
      .map((pt, i) => {
        const x = (i / Math.max(1, bins.length - 1)) * w;
        const clampedDb = Math.max(-70, Math.min(0, pt.db));
        const y = h - ((clampedDb + 70) / 70) * (h - 10) - 5;
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [bins]);

  const maxFreqKhz = bins.length > 0 ? (bins[bins.length - 1].freqHz / 1000).toFixed(1) : '0';

  return (
    <div className="space-y-1.5">
      <svg
        viewBox="0 0 320 80"
        role="img"
        className="h-20 w-full rounded-xl border ml-plot"
        aria-label="Stage frequency spectrum snapshot"
      >
        {path && <path d={path} fill="none" stroke={palette.traceMessage} strokeWidth="1.8" />}
      </svg>
      <div className="flex justify-between font-mono text-xs sm:text-sm text-[var(--ml-text-muted)]">
        <span>0 kHz</span>
        <span>{maxFreqKhz} kHz</span>
      </div>
    </div>
  );
}

export function AnimatedMediaPipeline({
  kind,
  hasMedia = false,
  audioStages,
  videoStages,
  audioArtifacts,
  videoArtifacts,
  stageStatuses,
  staleFromStage = null,
  nextStageIdx,
  isRunning,
  runMode = 'idle',
  isPausedAuto = false,
  activeProgressPct,
  activeProgressLabel,
  selectedStageIdx: controlledStageIdx,
  onSelectStageIdx,
  onRunNextStage,
  onRunAllStages,
  onPauseAuto,
  onRestartPipeline,
  defaultStageTitles,
  playbackSpeed = 1,
  onPlaybackSpeedChange,
}: AnimatedMediaPipelineProps) {
  const fallbackLabels =
    defaultStageTitles ?? (kind === 'audio' ? DEFAULT_AUDIO_LABELS : DEFAULT_VIDEO_LABELS);
  const [internalIdx, setInternalIdx] = useState(0);
  const selectedIdx = controlledStageIdx ?? internalIdx;
  const setSelectedIdx = onSelectStageIdx ?? setInternalIdx;

  const stageCount = 4;
  const safeSelectedIdx = Math.min(selectedIdx, stageCount - 1);

  const runningStageIdx = Math.min(
    stageCount - 1,
    Math.floor((Math.max(0, activeProgressPct) / 100) * stageCount)
  );

  const activeAudioArt = audioArtifacts?.[safeSelectedIdx] ?? null;
  const activeVideoArt = videoArtifacts?.[safeSelectedIdx] ?? null;
  const activeLegacyAudio = audioStages?.[safeSelectedIdx] ?? null;
  const activeLegacyVideo = videoStages?.[safeSelectedIdx] ?? null;

  const selectedStatus: MediaPipelineStageStatus =
    stageStatuses?.[safeSelectedIdx] ??
    (activeAudioArt || activeVideoArt || activeLegacyAudio || activeLegacyVideo
      ? 'completed'
      : 'pending');

  const completedCount = stageStatuses
    ? stageStatuses.filter((s) => s === 'completed').length
    : (audioStages?.length ?? videoStages?.length ?? 0);

  const allCompleted = completedCount === 4;
  const hasAnyCompletedOrStale = stageStatuses
    ? stageStatuses.some((s) => s === 'completed' || s === 'stale' || s === 'error')
    : false;

  const resolvedNextIdx =
    nextStageIdx !== undefined
      ? nextStageIdx
      : stageStatuses
        ? (([0, 1, 2, 3] as const).find((i) => stageStatuses[i] !== 'completed') ?? null)
        : 0;

  return (
    <section
      aria-busy={isRunning}
      className="rounded-2xl border ml-card p-4 sm:p-6 lg:p-7 space-y-4 sm:space-y-5"
      aria-label="Interactive sequential communication pipeline"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[var(--ml-accent-text)]">
            <Radio className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Sequential Causal Pipeline ({completedCount}/4 Stages Computed)</span>
          </div>
          <h2 className="mt-1 ml-h2">
            Stage-by-Stage Signal Processing Pipeline
          </h2>
        </div>

        <div
          className="flex items-center gap-2 text-xs sm:text-sm font-mono text-[var(--ml-text-muted)]"
          aria-live="polite"
        >
          {isRunning ? (
            <>
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[var(--ml-accent-text)]" aria-hidden="true" />
              <span className="text-[var(--ml-accent-text)] font-medium">
                {activeProgressLabel || 'Processing...'} ({activeProgressPct}%)
              </span>
            </>
          ) : isPausedAuto && resolvedNextIdx !== null ? (
            <span className="text-amber-700 dark:text-amber-300 font-semibold">
              Paused before Stage 0{resolvedNextIdx + 1} — inspect completed outputs or Resume
            </span>
          ) : allCompleted ? (
            <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
              All 4 stages computed — click any stage to inspect or compare below
            </span>
          ) : (
            'Step through one stage at a time or Run All Automatically'
          )}
        </div>
      </div>

      {/* Sequential Execution Control Toolbar */}
      {(onRunNextStage || onRunAllStages) && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border ml-panel p-3 sm:p-3.5">
          <div className="flex flex-wrap items-center gap-2">
            {onRunNextStage && (
              <button
                type="button"
                disabled={!hasMedia || isRunning || allCompleted}
                onClick={onRunNextStage}
                className="ml-btn-primary !min-h-[42px] !rounded-xl !px-3.5 text-xs sm:text-sm whitespace-nowrap shrink-0 disabled:opacity-40"
              >
                <StepForward className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {allCompleted
                    ? 'All 4 Stages Done'
                    : resolvedNextIdx !== null
                      ? `Next Stage (Stage 0${resolvedNextIdx + 1})`
                      : 'Next Stage'}
                </span>
              </button>
            )}

            {isRunning && runMode === 'auto' && onPauseAuto ? (
              <button
                type="button"
                onClick={onPauseAuto}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-amber-500/55 bg-amber-500/15 px-3.5 text-xs sm:text-sm font-semibold text-amber-800 dark:text-amber-200 hover:bg-amber-500/25 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Pause className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Pause / Stop</span>
              </button>
            ) : (
              onRunAllStages && (
                <button
                  type="button"
                  disabled={!hasMedia || isRunning}
                  onClick={onRunAllStages}
                  className="ml-btn-secondary !min-h-[42px] !rounded-xl !px-3.5 text-xs sm:text-sm whitespace-nowrap shrink-0 disabled:opacity-40"
                >
                  {isPausedAuto && resolvedNextIdx !== null ? (
                    <>
                      <Play className="h-4 w-4 shrink-0 text-[var(--ml-accent-text)]" aria-hidden="true" />
                      <span>Resume Remaining</span>
                    </>
                  ) : allCompleted ? (
                    <>
                      <FastForward className="h-4 w-4 shrink-0 text-[var(--ml-accent-text)]" aria-hidden="true" />
                      <span>Re-Run All Stages</span>
                    </>
                  ) : (
                    <>
                      <FastForward className="h-4 w-4 shrink-0 text-[var(--ml-accent-text)]" aria-hidden="true" />
                      <span>Run All Automatically</span>
                    </>
                  )}
                </button>
              )
            )}

            {onRestartPipeline && (
              <button
                type="button"
                disabled={!hasMedia || (!hasAnyCompletedOrStale && !isRunning)}
                onClick={onRestartPipeline}
                className="ml-btn-secondary !min-h-[42px] !rounded-xl !px-3 text-xs sm:text-sm whitespace-nowrap shrink-0 disabled:opacity-40"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Restart Pipeline</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {onPlaybackSpeedChange && (
              <PlaybackSpeedSelector
                compact
                speed={playbackSpeed}
                onSpeedChange={onPlaybackSpeedChange}
              />
            )}
            <div className="font-mono text-xs text-[var(--ml-text-muted)]">
              {!hasMedia
                ? `Upload ${kind} above to enable sequential stages`
                : `Worker DSP runs natively · Stage pacing & media playback: ${formatPlaybackSpeed(playbackSpeed)}`}
            </div>
          </div>
        </div>
      )}

      {/* Downstream Invalidation Notice */}
      {staleFromStage !== null && (
        <div
          role="status"
          aria-live="polite"
          className="ml-reveal flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-amber-500/45 bg-amber-50 px-3.5 py-2.5 text-xs sm:text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200"
        >
          <div className="flex items-start gap-2 min-w-0">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <span>
              Parameters affecting <strong>Stage 0{staleFromStage + 1}</strong> changed — Stages{' '}
              {staleFromStage + 1}–4 are marked stale while valid upstream outputs remain intact.
            </span>
          </div>
          {onRunNextStage && !isRunning && (
            <button
              type="button"
              onClick={onRunNextStage}
              className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 dark:bg-amber-400 dark:text-slate-950 cursor-pointer shrink-0"
            >
              Recompute Stage 0{staleFromStage + 1}
            </button>
          )}
        </div>
      )}

      {/* 4 Interactive Stage Cards */}
      <div className="flex overflow-x-auto no-scrollbar snap-x snap-mandatory gap-2.5 pb-1 sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:gap-3.5 sm:pb-0 sm:overflow-visible">
        {Array.from({ length: stageCount }).map((_, idx) => {
          const artifact = kind === 'audio' ? audioArtifacts?.[idx] : videoArtifacts?.[idx];
          const legacy = kind === 'audio' ? audioStages?.[idx] : videoStages?.[idx];
          const label =
            artifact?.label ??
            legacy?.label ??
            fallbackLabels[idx] ??
            `Stage ${idx + 1}`;
          const status: MediaPipelineStageStatus =
            stageStatuses?.[idx] ??
            (isRunning && idx === runningStageIdx
              ? 'running'
              : artifact || legacy
                ? 'completed'
                : 'pending');

          const isSelected = safeSelectedIdx === idx;
          const isRunningNow = status === 'running';
          const isCompleted = status === 'completed';
          const isStale = status === 'stale';
          const isError = status === 'error';
          const metric0 = artifact?.metrics?.[0] ?? legacy?.metrics?.[0];

          return (
            <button
              key={`stage-card-${idx}`}
              type="button"
              onClick={() => setSelectedIdx(idx)}
              aria-pressed={isSelected}
              aria-current={isRunningNow ? 'step' : undefined}
              className={`relative shrink-0 w-[205px] snap-start sm:w-auto min-w-0 flex flex-col justify-between rounded-xl border p-3.5 sm:p-4 text-left transition-all cursor-pointer ${
                isRunningNow
                  ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)] shadow-sm ring-2 ring-[var(--ml-accent)]/40'
                  : isStale
                    ? isSelected
                      ? 'border-amber-500 bg-amber-500/12 ring-2 ring-amber-500/35'
                      : 'border-amber-500/45 bg-amber-500/8'
                    : isSelected
                      ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)] ring-1 ring-[var(--ml-accent)]/35 shadow-sm'
                      : 'ml-card ml-card-interactive'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs font-mono">
                <span
                  className={
                    isRunningNow || isSelected
                      ? 'text-[var(--ml-accent-text)] font-semibold'
                      : 'text-[var(--ml-text-muted)]'
                  }
                >
                  STAGE 0{idx + 1}
                </span>

                {isRunningNow ? (
                  <span className="inline-flex items-center gap-1 rounded bg-[var(--ml-accent-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--ml-accent-text)]">
                    <Loader2 className="h-3 w-3 animate-spin shrink-0" aria-hidden="true" />
                    Running
                  </span>
                ) : isCompleted ? (
                  <span className="inline-flex items-center gap-1 rounded bg-emerald-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                    {artifact ? `${Math.max(1, Math.round(artifact.durationMs))} ms` : 'Done'}
                  </span>
                ) : isStale ? (
                  <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                    <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                    Stale
                  </span>
                ) : isError ? (
                  <span className="inline-flex items-center gap-1 rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 dark:text-rose-300">
                    Error
                  </span>
                ) : (
                  <span className="rounded bg-[var(--ml-bg-inset)] px-1.5 py-0.5 text-[10px] text-[var(--ml-text-muted)]">
                    Pending
                  </span>
                )}
              </div>

              <div className="mt-1.5 sm:mt-2 ml-h3 leading-snug">
                {label.replace(/^\d+\.\s*/, '')}
              </div>

              {metric0 ? (
                <div className="mt-2 truncate font-mono text-xs sm:text-sm text-[var(--ml-accent-text)]">
                  {metric0.label}: {metric0.value}
                </div>
              ) : (
                <div className="mt-2 truncate font-mono text-xs text-[var(--ml-text-muted)]">
                  {isStale ? 'Needs recompute' : 'Waiting for upstream stage'}
                </div>
              )}

              {idx < stageCount - 1 && (
                <ArrowRight
                  className="pointer-events-none hidden lg:block absolute -right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ml-text-muted)] z-10"
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Quick Inline Telemetry Snapshot for Selected Stage */}
      {(activeAudioArt || activeVideoArt || activeLegacyAudio || activeLegacyVideo) && (
        <div
          key={`${kind}-${safeSelectedIdx}`}
          className="ml-tab-panel rounded-xl border ml-panel p-4 sm:p-5 grid gap-4 sm:gap-6 lg:grid-cols-12 lg:items-center"
        >
          <div className="min-w-0 lg:col-span-6 space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-mono font-semibold text-[var(--ml-accent-text)]">
              <span>
                {activeAudioArt?.label ??
                  activeVideoArt?.label ??
                  activeLegacyAudio?.label ??
                  activeLegacyVideo?.label}
              </span>
              {selectedStatus === 'stale' && (
                <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[11px] text-amber-800 dark:text-amber-300">
                  Stale
                </span>
              )}
            </div>
            <p className="text-sm sm:text-base leading-relaxed text-[var(--ml-text-body)]">
              {activeAudioArt?.summary ??
                activeVideoArt?.summary ??
                activeLegacyAudio?.summary ??
                activeLegacyVideo?.summary}
            </p>
            <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap pt-1">
              {(
                activeAudioArt?.metrics ??
                activeVideoArt?.metrics ??
                activeLegacyAudio?.metrics ??
                activeLegacyVideo?.metrics ??
                []
              ).map((m) => (
                <div
                  key={m.label}
                  className="ml-metric-tile !bg-[var(--ml-bg-surface)] !px-3 !py-2 min-w-0"
                >
                  <span className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">
                    {m.label}
                  </span>
                  <span className="font-mono text-xs sm:text-sm font-bold text-[var(--ml-text-primary)]">
                    {m.value}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {activeAudioArt || activeLegacyAudio ? (
            <div className="min-w-0 lg:col-span-6 grid gap-3 sm:gap-4 sm:grid-cols-2">
              <div className="min-w-0 space-y-1.5">
                <div className="text-xs sm:text-sm font-medium text-[var(--ml-text-secondary)]">
                  Stage Time-Domain Snippet
                </div>
                <MiniWaveformSvg
                  samples={
                    activeAudioArt?.waveformPreview ??
                    activeLegacyAudio?.waveformPreview ??
                    []
                  }
                />
              </div>
              <div className="min-w-0 space-y-1.5">
                <div className="text-xs sm:text-sm font-medium text-[var(--ml-text-secondary)]">
                  Stage Frequency Spectrum
                </div>
                <MiniSpectrumSvg
                  bins={
                    activeAudioArt?.spectrumDb ??
                    activeLegacyAudio?.spectrumPreviewDb ??
                    []
                  }
                />
              </div>
            </div>
          ) : (
            <div className="min-w-0 lg:col-span-6 rounded-xl border ml-card p-3.5 sm:p-4 text-sm sm:text-[15px] leading-relaxed text-[var(--ml-text-body)]">
              Video frames at this stage represent continuous horizontal YUV scanline signals through the analog RF pipeline and are rendered in the Stage Inspector &amp; Comparison Workspace below.
            </div>
          )}
        </div>
      )}
    </section>
  );
}
