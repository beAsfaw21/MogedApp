import type { KeyboardEvent } from 'react';
import {
  LEARNING_MODES,
  LEARNING_MODE_META,
} from '../../features/virtual-lab/learningExperience';
import type { LearningMode } from '../../types/virtualLab';

interface LearningModeSelectorProps {
  mode: LearningMode;
  onChange: (nextMode: LearningMode) => void;
  compact?: boolean;
}

export function LearningModeSelector({
  mode,
  onChange,
  compact = false,
}: LearningModeSelectorProps) {
  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    let nextIdx = idx;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      nextIdx = (idx + 1) % LEARNING_MODES.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      nextIdx = (idx - 1 + LEARNING_MODES.length) % LEARNING_MODES.length;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = LEARNING_MODES.length - 1;
    } else {
      return;
    }
    e.preventDefault();
    const nextMode = LEARNING_MODES[nextIdx];
    onChange(nextMode);
    const group = e.currentTarget.parentElement;
    const buttons = group?.querySelectorAll<HTMLButtonElement>('[role="radio"]');
    buttons?.[nextIdx]?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label="Virtual Lab learning mode"
      title={LEARNING_MODE_META[mode].description}
      className="inline-flex items-center rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] p-0.5 shrink-0"
    >
      {LEARNING_MODES.map((id, idx) => {
        const meta = LEARNING_MODE_META[id];
        const active = mode === id;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            title={meta.description}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            onClick={() => onChange(id)}
            className={`min-h-[34px] rounded-md px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--ml-accent)] ${
              active
                ? 'bg-[var(--ml-bg-surface)] text-[var(--ml-accent-text)] shadow-sm'
                : 'text-[var(--ml-text-muted)] hover:text-[var(--ml-text-primary)]'
            }`}
          >
            {compact ? meta.shortLabel : (
              <>
                <span className="hidden xl:inline">{meta.label}</span>
                <span className="xl:hidden">{meta.shortLabel}</span>
              </>
            )}
          </button>
        );
      })}
    </div>
  );
}
