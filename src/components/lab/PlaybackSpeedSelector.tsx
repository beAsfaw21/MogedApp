import { Gauge } from 'lucide-react';
import {
  formatPlaybackSpeed,
  PLAYBACK_SPEEDS,
  type PlaybackSpeed,
} from '../../simulation-engine/playbackClock';

interface PlaybackSpeedSelectorProps {
  speed: PlaybackSpeed;
  onSpeedChange: (speed: PlaybackSpeed) => void;
  ariaLabel?: string;
  compact?: boolean;
  showIcon?: boolean;
  disabled?: boolean;
}

export function PlaybackSpeedSelector({
  speed,
  onSpeedChange,
  ariaLabel = 'Playback speed',
  compact = false,
  showIcon = false,
  disabled = false,
}: PlaybackSpeedSelectorProps) {
  return (
    <div
      className="ml-segmented inline-flex max-w-full items-center overflow-x-auto no-scrollbar"
      role="group"
      aria-label={ariaLabel}
      title={`Playback speed: ${formatPlaybackSpeed(speed)}`}
    >
      {showIcon && (
        <span
          className="inline-flex items-center pl-1.5 pr-1 text-[var(--ml-text-muted)] shrink-0"
          aria-hidden="true"
        >
          <Gauge className="h-3.5 w-3.5" />
        </span>
      )}
      {PLAYBACK_SPEEDS.map((sp) => {
        const active = speed === sp;
        return (
          <button
            key={sp}
            type="button"
            disabled={disabled}
            aria-pressed={active}
            aria-label={`Playback speed ${formatPlaybackSpeed(sp)}`}
            data-active={active}
            onClick={() => onSpeedChange(sp)}
            className={`ml-segmented-tab font-mono whitespace-nowrap shrink-0 tabular-nums disabled:opacity-40 ${
              compact
                ? '!min-h-[34px] !px-1.5 text-[11px]'
                : '!min-h-[36px] !px-2 text-xs'
            }`}
          >
            {formatPlaybackSpeed(sp)}
          </button>
        );
      })}
    </div>
  );
}
