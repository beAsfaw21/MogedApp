import {
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import type { SimulationViewMode } from '../../hooks/useSimulationPlayback';

export interface SimulationPlaybackBarProps {
  mode: SimulationViewMode;
  onModeChange: (mode: SimulationViewMode) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onRestart: () => void;
  onStepBackward?: () => void;
  onStepForward?: () => void;
  speed?: 0.5 | 1 | 2;
  onSpeedChange?: (speed: 0.5 | 1 | 2) => void;
  stageLabel?: string;
  readoutText?: string;
  description?: string;
  progressPct?: number;
  dynamicLabel?: string;
  staticLabel?: string;
  compact?: boolean;
}

export function SimulationPlaybackBar({
  mode,
  onModeChange,
  isPlaying,
  onTogglePlay,
  onRestart,
  onStepBackward,
  onStepForward,
  speed = 1,
  onSpeedChange,
  stageLabel,
  readoutText,
  description,
  progressPct,
  dynamicLabel = 'Dynamic Flow',
  staticLabel = 'Static View',
  compact = false,
}: SimulationPlaybackBarProps) {
  return (
    <div className="rounded-xl border ml-panel p-3 sm:p-4 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause simulation playback' : 'Play simulation playback'}
            className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ml-accent)] ${
              isPlaying && mode === 'dynamic'
                ? 'bg-[var(--ml-accent)] text-[var(--ml-on-accent)] shadow-xs'
                : 'border border-[var(--ml-accent)]/55 bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)] hover:bg-[var(--ml-accent)] hover:text-[var(--ml-on-accent)]'
            }`}
          >
            {isPlaying && mode === 'dynamic' ? (
              <>
                <Pause className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Pause &amp; Inspect</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{mode === 'static' ? 'Play Dynamic' : 'Play'}</span>
              </>
            )}
          </button>

          {onStepBackward && (
            <button
              type="button"
              onClick={onStepBackward}
              aria-label="Step backward"
              title="Step backward"
              className="ml-btn-secondary !min-h-[40px] !px-2.5 whitespace-nowrap shrink-0"
            >
              <SkipBack className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {!compact && <span className="hidden sm:inline text-xs">Step Back</span>}
            </button>
          )}

          {onStepForward && (
            <button
              type="button"
              onClick={onStepForward}
              aria-label="Step forward"
              title="Step forward"
              className="ml-btn-secondary !min-h-[40px] !px-2.5 whitespace-nowrap shrink-0"
            >
              <SkipForward className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {!compact && <span className="hidden sm:inline text-xs">Step</span>}
            </button>
          )}

          <button
            type="button"
            onClick={onRestart}
            aria-label="Restart simulation"
            className="ml-btn-secondary !min-h-[40px] !px-3 text-xs sm:text-sm whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Restart</span>
          </button>

          {onSpeedChange && mode === 'dynamic' && (
            <div
              className="ml-segmented hidden sm:inline-flex"
              role="group"
              aria-label="Playback speed"
            >
              {([0.5, 1, 2] as const).map((sp) => (
                <button
                  key={sp}
                  type="button"
                  aria-pressed={speed === sp}
                  data-active={speed === sp}
                  onClick={() => onSpeedChange(sp)}
                  className="ml-segmented-tab !min-h-[36px] !px-2 font-mono text-xs"
                >
                  {sp}x
                </button>
              ))}
            </div>
          )}
        </div>

        <div
          className="ml-segmented"
          role="group"
          aria-label="Visualization mode"
        >
          <button
            type="button"
            aria-pressed={mode === 'dynamic'}
            data-active={mode === 'dynamic'}
            onClick={() => onModeChange('dynamic')}
            className="ml-segmented-tab !min-h-[38px] !px-3 text-xs sm:text-sm whitespace-nowrap"
          >
            {dynamicLabel}
          </button>
          <button
            type="button"
            aria-pressed={mode === 'static'}
            data-active={mode === 'static'}
            onClick={() => onModeChange('static')}
            className="ml-segmented-tab !min-h-[38px] !px-3 text-xs sm:text-sm whitespace-nowrap"
          >
            {staticLabel}
          </button>
        </div>
      </div>

      {(stageLabel || readoutText || description || typeof progressPct === 'number') && (
        <div className="space-y-1.5 border-t border-[var(--ml-border-subtle)] pt-2.5">
          {typeof progressPct === 'number' && mode === 'dynamic' && (
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--ml-border)]">
              <div
                className="h-full rounded-full bg-[var(--ml-accent)] transition-[width] duration-75"
                style={{ width: `${Math.min(100, Math.max(0, progressPct))}%` }}
              />
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
            {stageLabel && (
              <span className="font-semibold text-[var(--ml-accent-text)]">
                {stageLabel}
              </span>
            )}
            {readoutText && (
              <span className="font-mono text-xs sm:text-[13px] font-medium text-[var(--ml-text-primary)] tabular-nums">
                {readoutText}
              </span>
            )}
          </div>
          {description && (
            <p className="text-xs sm:text-[13px] leading-relaxed text-[var(--ml-text-body)]">
              {description}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
