import { useState } from 'react';
import {
  Check,
  FlaskConical,
  PanelLeft,
  PanelRight,
  Pause,
  Play,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import type { VirtualLabRunState } from '../../types/virtualLab';

interface ExperimentToolbarProps {
  componentCount: number;
  connectionCount: number;
  cycleCount?: number;
  openRequiredCount?: number;
  runState: VirtualLabRunState;
  showLibrary: boolean;
  showProperties: boolean;
  activeExperimentLabel?: string | null;
  showExperimentGuide?: boolean;
  isLibraryOpen?: boolean;
  onOpenExperiments?: () => void;
  onToggleExperimentGuide?: () => void;
  onToggleLibrary: () => void;
  onToggleProperties: () => void;
  onRun: () => void;
  onReset: () => void;
  onClear: () => void;
}

export function ExperimentToolbar({
  componentCount,
  connectionCount,
  cycleCount = 0,
  openRequiredCount = 0,
  runState,
  showLibrary,
  showProperties,
  activeExperimentLabel = null,
  showExperimentGuide = false,
  isLibraryOpen = false,
  onOpenExperiments,
  onToggleExperimentGuide,
  onToggleLibrary,
  onToggleProperties,
  onRun,
  onReset,
  onClear,
}: ExperimentToolbarProps) {
  const [confirmClear, setConfirmClear] = useState(false);

  const handleClearClick = () => {
    if (componentCount === 0) return;
    setConfirmClear(true);
  };

  const handleConfirmClear = () => {
    setConfirmClear(false);
    onClear();
  };

  return (
    <div className="ml-card flex flex-wrap items-center justify-between gap-2.5 border-b px-3 py-2 sm:px-4">
      {/* Left: Workspace title + honest topology/phase status */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="min-w-0">
          <div className="flex items-baseline gap-2.5">
            <h1 className="font-display text-base sm:text-lg font-bold tracking-[-0.015em] text-[var(--ml-text-primary)] whitespace-nowrap">
              Virtual Lab
            </h1>
            <span className="hidden sm:inline text-xs text-[var(--ml-text-muted)] whitespace-nowrap">
              Analog DSP simulation workbench
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono text-[var(--ml-text-muted)] tabular-nums">
            <span>{componentCount} placed</span>
            <span aria-hidden="true">·</span>
            <span>{connectionCount} wire{connectionCount === 1 ? '' : 's'}</span>
            {cycleCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-rose-700 dark:text-rose-300 font-semibold">
                  {cycleCount} cycle{cycleCount === 1 ? '' : 's'}
                </span>
              </>
            )}
            {cycleCount === 0 && openRequiredCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-700 dark:text-amber-300">
                  {openRequiredCount} open req
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>{runState === 'paused' ? 'Paused' : 'Standby'}</span>
          </div>
        </div>
      </div>

      {/* Center/Right: Experiment controls + panel visibility toggles */}
      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
        {onOpenExperiments && (
          <div className="flex items-center gap-1 pr-1 sm:pr-2 border-r border-[var(--ml-border)]">
            <button
              type="button"
              onClick={onOpenExperiments}
              aria-pressed={isLibraryOpen}
              title="Browse guided analog communication experiments"
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ml-accent)] ${
                isLibraryOpen
                  ? 'border-[var(--ml-accent)] bg-[var(--ml-accent)] text-[var(--ml-on-accent)]'
                  : 'border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] text-[var(--ml-text-primary)] hover:border-[var(--ml-accent)]/60 hover:text-[var(--ml-accent-text)]'
              }`}
            >
              <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Experiments</span>
            </button>
            {activeExperimentLabel && onToggleExperimentGuide && !isLibraryOpen && (
              <button
                type="button"
                onClick={onToggleExperimentGuide}
                aria-pressed={showExperimentGuide}
                title={showExperimentGuide ? 'Hide experiment guide' : 'Show experiment guide'}
                className={`hidden sm:inline-flex min-h-[38px] items-center rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer max-w-[160px] truncate ${
                  showExperimentGuide
                    ? 'border-[var(--ml-accent)]/50 bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]'
                    : 'border-[var(--ml-border)] text-[var(--ml-text-body)] hover:bg-[var(--ml-bg-subtle)]'
                }`}
              >
                <span className="truncate">{activeExperimentLabel}</span>
              </button>
            )}
          </div>
        )}

        <div
          className="flex items-center gap-1 pr-1 sm:pr-2 border-r border-[var(--ml-border)]"
          role="group"
          aria-label="Experiment execution controls"
        >
          <button
            type="button"
            onClick={onRun}
            title="Validate topology and execute numerical signal simulation"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--ml-accent)]/60 bg-[var(--ml-accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--ml-accent-text)] hover:bg-[var(--ml-accent)]/18 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ml-accent)]"
          >
            <Play className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Run</span>
          </button>

          <button
            type="button"
            disabled
            aria-disabled="true"
            title="Pause will become active once live simulation execution is implemented"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--ml-border)] bg-transparent px-2.5 py-1.5 text-xs font-medium text-[var(--ml-text-muted)] opacity-55 cursor-not-allowed whitespace-nowrap shrink-0"
          >
            <Pause className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Pause</span>
          </button>

          <button
            type="button"
            onClick={onReset}
            title="Reset viewport and restore component parameters to defaults"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-transparent px-2.5 py-1.5 text-xs font-medium text-[var(--ml-text-body)] hover:bg-[var(--ml-bg-subtle)] hover:text-[var(--ml-text-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ml-accent)]"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Reset</span>
          </button>

          {confirmClear ? (
            <div className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-1.5 py-0.5">
              <span className="text-[11px] font-medium text-rose-700 dark:text-rose-300 px-1 whitespace-nowrap">
                Clear all?
              </span>
              <button
                type="button"
                onClick={handleConfirmClear}
                aria-label="Confirm clear workspace"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-rose-600 text-white hover:bg-rose-700 transition-colors cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                aria-label="Cancel clear workspace"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--ml-text-body)] hover:bg-[var(--ml-bg-surface)] transition-colors cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleClearClick}
              disabled={componentCount === 0}
              title={
                componentCount === 0
                  ? 'Workbench is already empty'
                  : 'Remove all placed components from the workbench'
              }
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-transparent px-2.5 py-1.5 text-xs font-medium text-[var(--ml-text-body)] hover:bg-rose-500/10 hover:text-rose-700 dark:hover:text-rose-300 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-[var(--ml-text-body)] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ml-accent)]"
            >
              <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Clear</span>
            </button>
          )}
        </div>

        {/* Desktop panel collapse toggles */}
        <div className="hidden lg:flex items-center gap-1" role="group" aria-label="Toggle workspace panels">
          <button
            type="button"
            onClick={onToggleLibrary}
            aria-pressed={showLibrary}
            title={showLibrary ? 'Hide component library' : 'Show component library'}
            className={`inline-flex h-[38px] w-[38px] items-center justify-center rounded-lg border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ml-accent)] ${
              showLibrary
                ? 'border-[var(--ml-accent)]/50 bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]'
                : 'border-[var(--ml-border)] text-[var(--ml-text-muted)] hover:bg-[var(--ml-bg-subtle)] hover:text-[var(--ml-text-primary)]'
            }`}
          >
            <PanelLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onToggleProperties}
            aria-pressed={showProperties}
            title={showProperties ? 'Hide properties panel' : 'Show properties panel'}
            className={`inline-flex h-[38px] w-[38px] items-center justify-center rounded-lg border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ml-accent)] ${
              showProperties
                ? 'border-[var(--ml-accent)]/50 bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]'
                : 'border-[var(--ml-border)] text-[var(--ml-text-muted)] hover:bg-[var(--ml-bg-subtle)] hover:text-[var(--ml-text-primary)]'
            }`}
          >
            <PanelRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
