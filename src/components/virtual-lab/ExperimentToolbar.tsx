import { useState } from 'react';
import {
  Check,
  Compass,
  CopyPlus,
  FlaskConical,
  FolderOpen,
  HelpCircle,
  Maximize2,
  Minimize2,
  PanelLeft,
  PanelRight,
  Pause,
  Play,
  Redo2,
  RotateCcw,
  Save,
  TimerReset,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import type { LearningMode, VirtualLabRunState } from '../../types/virtualLab';
import {
  REALTIME_SPEEDS,
  type RealtimeExecutionStatus,
  type RealtimeSpeed,
} from '../../types/virtualLabRealtime';
import { LearningModeSelector } from './LearningModeSelector';

interface ExperimentToolbarProps {
  componentCount: number;
  connectionCount: number;
  cycleCount?: number;
  openRequiredCount?: number;
  runState: VirtualLabRunState;
  realtimeStatus?: RealtimeExecutionStatus;
  realtimeIsUpdating?: boolean;
  realtimeSpeed?: RealtimeSpeed;
  simTimeSec?: number;
  showLibrary: boolean;
  showProperties: boolean;
  isFocusMode?: boolean;
  activeExperimentLabel?: string | null;
  showExperimentGuide?: boolean;
  isLibraryOpen?: boolean;
  isDesignsOpen?: boolean;
  activeDesignTitle?: string | null;
  hasUnsavedChanges?: boolean;
  onOpenExperiments?: () => void;
  onOpenDesigns?: () => void;
  onSaveDesign?: () => void;
  onSaveDesignAs?: () => void;
  onToggleExperimentGuide?: () => void;
  onToggleLibrary: () => void;
  onToggleProperties: () => void;
  onToggleFocusMode?: () => void;
  onRun: () => void;
  onTogglePlayPause?: () => void;
  onResetSimulation?: () => void;
  onChangeSpeed?: (speed: RealtimeSpeed) => void;
  onReset: () => void;
  onClear: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  undoLabel?: string | null;
  redoLabel?: string | null;
  onUndo?: () => void;
  onRedo?: () => void;
  learningMode?: LearningMode;
  onChangeLearningMode?: (mode: LearningMode) => void;
  isChecklistDismissed?: boolean;
  onReopenChecklist?: () => void;
  isRfToolsOpen?: boolean;
  onToggleRfTools?: () => void;
}

export function ExperimentToolbar({
  componentCount,
  connectionCount,
  cycleCount = 0,
  openRequiredCount = 0,
  runState,
  realtimeStatus = 'idle',
  realtimeIsUpdating = false,
  realtimeSpeed = 1,
  simTimeSec = 0,
  showLibrary,
  showProperties,
  isFocusMode = false,
  activeExperimentLabel = null,
  showExperimentGuide = false,
  isLibraryOpen = false,
  isDesignsOpen = false,
  activeDesignTitle = null,
  hasUnsavedChanges = false,
  onOpenExperiments,
  onOpenDesigns,
  onSaveDesign,
  onSaveDesignAs,
  onToggleExperimentGuide,
  onToggleLibrary,
  onToggleProperties,
  onToggleFocusMode,
  onRun,
  onTogglePlayPause,
  onResetSimulation,
  onChangeSpeed,
  onReset,
  onClear,
  canUndo = false,
  canRedo = false,
  undoLabel = null,
  redoLabel = null,
  onUndo,
  onRedo,
  learningMode = 'beginner',
  onChangeLearningMode,
  isChecklistDismissed = false,
  onReopenChecklist,
  isRfToolsOpen = false,
  onToggleRfTools,
}: ExperimentToolbarProps) {
  const [confirmClear, setConfirmClear] = useState(false);

  const isRunning = realtimeStatus === 'running';
  const isPaused = realtimeStatus === 'paused' || runState === 'paused';
  const isError = realtimeStatus === 'error';

  const statusLabel = realtimeIsUpdating
    ? 'Updating…'
    : isError
    ? 'Error'
    : isRunning
    ? 'Live'
    : isPaused
    ? 'Paused'
    : 'Standby';

  const statusColorClass = realtimeIsUpdating
    ? 'text-amber-700 dark:text-amber-300 font-semibold'
    : isError
    ? 'text-rose-700 dark:text-rose-300 font-semibold'
    : isRunning
    ? 'text-emerald-700 dark:text-emerald-300 font-semibold'
    : isPaused
    ? 'text-[var(--ml-accent-text)] font-semibold'
    : 'text-[var(--ml-text-muted)]';

  const handleClearClick = () => {
    if (componentCount === 0) return;
    setConfirmClear(true);
  };

  const handleConfirmClear = () => {
    setConfirmClear(false);
    onClear();
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-b border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-2 py-1.5 sm:px-2.5 shrink-0">
      {/* Left: Compact workspace title + live topology/clock status */}
      <div className="flex items-center gap-1.5 min-w-0">
        <div className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <h1 className="font-display text-base font-bold tracking-[-0.015em] text-[var(--ml-text-primary)] whitespace-nowrap leading-tight">
            Virtual Lab
          </h1>
          <div
            className="flex flex-wrap items-center gap-1 text-xs font-mono text-[var(--ml-text-muted)] tabular-nums"
            aria-live="polite"
          >
            <span>{componentCount}p</span>
            <span aria-hidden="true">·</span>
            <span>{connectionCount}w</span>
            {cycleCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-rose-700 dark:text-rose-300 font-semibold">
                  {cycleCount} cyc
                </span>
              </>
            )}
            {cycleCount === 0 && openRequiredCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-700 dark:text-amber-300">
                  {openRequiredCount} open
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className={statusColorClass}>{statusLabel}</span>
            <span className="hidden xl:inline" aria-hidden="true">·</span>
            <span className="hidden xl:inline">t={simTimeSec.toFixed(3)}s</span>
          </div>
        </div>
      </div>

      {/* Right: 6 logical control groups */}
      <div className="flex flex-wrap items-center gap-x-1 gap-y-1">
        {/* Group 1: Designs & Experiments */}
        {(onOpenExperiments || onOpenDesigns || onSaveDesign) && (
          <div
            className="flex flex-wrap items-center gap-1 lg:pr-1 lg:border-r lg:border-[var(--ml-border)]"
            role="group"
            aria-label="Designs and experiments"
          >
            {onOpenDesigns && (
              <button
                type="button"
                onClick={onOpenDesigns}
                aria-pressed={isDesignsOpen}
                title="Open saved circuit designs and built-in analog templates"
                className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ml-accent)] ${
                  isDesignsOpen
                    ? 'border-[var(--ml-accent)] bg-[var(--ml-accent)] text-[var(--ml-on-accent)]'
                    : 'border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] text-[var(--ml-text-primary)] hover:border-[var(--ml-accent)]/60 hover:text-[var(--ml-accent-text)]'
                }`}
              >
                <FolderOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Designs</span>
                {activeDesignTitle && hasUnsavedChanges && !isDesignsOpen && (
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-amber-500"
                    aria-label="Unsaved changes"
                  />
                )}
              </button>
            )}

            {onSaveDesign && !isDesignsOpen && (
              <button
                type="button"
                onClick={onSaveDesign}
                disabled={componentCount === 0}
                title={
                  componentCount === 0
                    ? 'Place at least one component to save a design'
                    : activeDesignTitle
                    ? `Update saved design "${activeDesignTitle}"`
                    : 'Save current circuit design locally'
                }
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-2 py-1 text-xs font-semibold text-[var(--ml-text-primary)] hover:border-[var(--ml-accent)]/60 hover:text-[var(--ml-accent-text)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ml-accent)]"
              >
                <Save className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden xl:inline">Save</span>
                {hasUnsavedChanges && componentCount > 0 && (
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-amber-500"
                    aria-label="Unsaved changes"
                  />
                )}
              </button>
            )}

            {onSaveDesignAs && activeDesignTitle && !isDesignsOpen && (
              <button
                type="button"
                onClick={onSaveDesignAs}
                disabled={componentCount === 0}
                title="Save a separate copy of the current circuit design"
                aria-label="Save design as a new copy"
                className="inline-flex h-[34px] items-center gap-1 rounded-lg border border-transparent px-1.5 py-1 text-xs font-medium text-[var(--ml-text-body)] hover:bg-[var(--ml-bg-subtle)] hover:text-[var(--ml-text-primary)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ml-accent)]"
              >
                <CopyPlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden 2xl:inline">Save As</span>
              </button>
            )}

            {onOpenExperiments && (
              <button
                type="button"
                onClick={onOpenExperiments}
                aria-pressed={isLibraryOpen}
                title="Browse guided analog communication experiments"
                className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ml-accent)] ${
                  isLibraryOpen
                    ? 'border-[var(--ml-accent)] bg-[var(--ml-accent)] text-[var(--ml-on-accent)]'
                    : 'border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] text-[var(--ml-text-primary)] hover:border-[var(--ml-accent)]/60 hover:text-[var(--ml-accent-text)]'
                }`}
              >
                <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Experiments</span>
              </button>
            )}
            {activeExperimentLabel && onToggleExperimentGuide && !isLibraryOpen && !isDesignsOpen && (
              <button
                type="button"
                onClick={onToggleExperimentGuide}
                aria-pressed={showExperimentGuide}
                title={showExperimentGuide ? 'Hide experiment guide' : 'Show experiment guide'}
                className={`hidden sm:inline-flex min-h-[34px] items-center rounded-lg border px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer max-w-[126px] truncate ${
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

        {/* Group 2: Undo & Redo */}
        {(onUndo || onRedo) && !isDesignsOpen && !isLibraryOpen && (
          <div
            className="flex items-center gap-0.5 lg:pr-1.5 lg:border-r lg:border-[var(--ml-border)]"
            role="group"
            aria-label="Circuit editing history"
          >
            {onUndo && (
              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo}
                aria-label={undoLabel ? `Undo: ${undoLabel}` : 'Undo'}
                title={
                  canUndo && undoLabel
                    ? `Undo: ${undoLabel} (Ctrl+Z)`
                    : 'Nothing to undo (Ctrl+Z)'
                }
                className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-transparent text-[var(--ml-text-body)] hover:bg-[var(--ml-bg-subtle)] hover:text-[var(--ml-text-primary)] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-[var(--ml-text-body)] transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ml-accent)]"
              >
                <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            {onRedo && (
              <button
                type="button"
                onClick={onRedo}
                disabled={!canRedo}
                aria-label={redoLabel ? `Redo: ${redoLabel}` : 'Redo'}
                title={
                  canRedo && redoLabel
                    ? `Redo: ${redoLabel} (Ctrl+Y / Ctrl+Shift+Z)`
                    : 'Nothing to redo (Ctrl+Y / Ctrl+Shift+Z)'
                }
                className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-transparent text-[var(--ml-text-body)] hover:bg-[var(--ml-bg-subtle)] hover:text-[var(--ml-text-primary)] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-[var(--ml-text-body)] transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ml-accent)]"
              >
                <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {/* Group 3: Simulation controls */}
        <div
          className="flex flex-wrap items-center gap-1 lg:pr-1 lg:border-r lg:border-[var(--ml-border)]"
          role="group"
          aria-label="Simulation execution controls"
        >
          {onTogglePlayPause ? (
            <button
              type="button"
              onClick={onTogglePlayPause}
              title={
                isRunning
                  ? 'Pause live oscilloscope and spectrum playback'
                  : isPaused
                  ? 'Resume live playback'
                  : 'Run numerical simulation and start live playback'
              }
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ml-accent)] ${
                isRunning
                  ? 'border-amber-500/60 bg-amber-500/15 text-amber-800 dark:text-amber-200 hover:bg-amber-500/25'
                  : 'border-[var(--ml-accent)]/60 bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)] hover:bg-[var(--ml-accent)]/20'
              }`}
            >
              {isRunning ? (
                <>
                  <Pause className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{isPaused ? 'Resume' : 'Run / Play'}</span>
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={onRun}
              title="Validate topology and execute numerical signal simulation"
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--ml-accent)]/60 bg-[var(--ml-accent-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--ml-accent-text)] hover:bg-[var(--ml-accent)]/18 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ml-accent)]"
            >
              <Play className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Run</span>
            </button>
          )}

          {onChangeSpeed && (
            <div
              className="inline-flex items-center rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] p-0.5"
              role="group"
              aria-label="Playback speed (does not alter sample rate)"
              title="Playback cursor speed (solver sample rate fs stays constant)"
            >
              {REALTIME_SPEEDS.map((spd) => {
                const active = realtimeSpeed === spd;
                return (
                  <button
                    key={spd}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChangeSpeed(spd)}
                    className={`min-h-[34px] min-w-[34px] rounded-md px-1 font-mono text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--ml-bg-surface)] text-[var(--ml-accent-text)] shadow-sm'
                        : 'text-[var(--ml-text-muted)] hover:text-[var(--ml-text-primary)]'
                    }`}
                  >
                    {spd}×
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Group 4: Reset & Clear actions */}
        <div
          className="flex items-center gap-0.5 lg:pr-1 lg:border-r lg:border-[var(--ml-border)]"
          role="group"
          aria-label="Reset and clear actions"
        >
          {onResetSimulation && (
            <button
              type="button"
              onClick={onResetSimulation}
              title="Reset simulation clock and clear output buffers (keeps circuit and experiment progress)"
              aria-label="Reset simulation clock"
              className="inline-flex h-[34px] items-center gap-1 rounded-lg border border-transparent px-2 text-xs font-medium text-[var(--ml-text-body)] hover:bg-[var(--ml-bg-subtle)] hover:text-[var(--ml-text-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <TimerReset className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden 2xl:inline">Reset Sim</span>
            </button>
          )}

          <button
            type="button"
            onClick={onReset}
            aria-label="Reset parameters"
            title="Reset viewport and restore component parameters to defaults"
            className="inline-flex h-[34px] items-center gap-1 rounded-lg border border-transparent px-2 text-xs font-medium text-[var(--ml-text-body)] hover:bg-[var(--ml-bg-subtle)] hover:text-[var(--ml-text-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ml-accent)]"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden 2xl:inline">Reset Params</span>
          </button>

          {confirmClear ? (
            <div className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-1.5 py-0.5">
              <span className="text-xs font-medium text-rose-700 dark:text-rose-300 px-1 whitespace-nowrap">
                Clear?
              </span>
              <button
                type="button"
                onClick={handleConfirmClear}
                aria-label="Confirm clear workspace"
                className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-rose-600 text-white hover:bg-rose-700 transition-colors cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                aria-label="Cancel clear workspace"
                className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[var(--ml-text-body)] hover:bg-[var(--ml-bg-surface)] transition-colors cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleClearClick}
              disabled={componentCount === 0}
              aria-label="Clear workspace"
              title={
                componentCount === 0
                  ? 'Workbench is already empty'
                  : 'Remove all placed components from the workbench'
              }
              className="inline-flex h-[34px] items-center gap-1 rounded-lg border border-transparent px-2 text-xs font-medium text-[var(--ml-text-body)] hover:bg-rose-500/10 hover:text-rose-700 dark:hover:text-rose-300 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-[var(--ml-text-body)] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ml-accent)]"
            >
              <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden 2xl:inline">Clear</span>
            </button>
          )}
        </div>

        {/* Group 5: Learning mode & checklist */}
        {(onChangeLearningMode || (isChecklistDismissed && onReopenChecklist)) && (
          <div
            className="flex flex-wrap items-center gap-1 lg:pr-1 lg:border-r lg:border-[var(--ml-border)]"
            role="group"
            aria-label="Learning mode and checklist"
          >
            {onChangeLearningMode && (
              <LearningModeSelector mode={learningMode} onChange={onChangeLearningMode} compact />
            )}
            {isChecklistDismissed && onReopenChecklist && (
              <button
                type="button"
                onClick={onReopenChecklist}
                title="Open getting started checklist"
                aria-label="Open getting started checklist"
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] px-2 text-xs font-semibold text-[var(--ml-text-body)] hover:border-[var(--ml-accent)]/60 hover:text-[var(--ml-accent-text)] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ml-accent)]"
              >
                <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden 2xl:inline">Checklist</span>
              </button>
            )}
          </div>
        )}

        {/* Group 6: Workspace layout, RF Tools & Focus Mode */}
        <div className="flex items-center gap-1" role="group" aria-label="Workspace layout and focus mode">
          {onToggleRfTools && (
            <button
              type="button"
              onClick={onToggleRfTools}
              aria-pressed={isRfToolsOpen}
              aria-label={isRfToolsOpen ? 'Close RF and Smith chart tools' : 'Open RF and Smith chart tools'}
              title="Open standalone RF impedance, transmission line, and S-parameter tools"
              className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg border px-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ml-accent)] ${
                isRfToolsOpen
                  ? 'border-[var(--ml-accent)]/60 bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]'
                  : 'border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] text-[var(--ml-text-body)] hover:border-[var(--ml-accent)]/60 hover:text-[var(--ml-accent-text)]'
              }`}
            >
              <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">RF Tools</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleLibrary}
            aria-pressed={showLibrary}
            aria-label={showLibrary ? 'Hide Equipment Library' : 'Show Equipment Library'}
            title={showLibrary ? 'Hide Equipment Library' : 'Show Equipment Library'}
            className={`hidden lg:inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ml-accent)] ${
              showLibrary
                ? 'border-[var(--ml-accent)]/50 bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]'
                : 'border-[var(--ml-border)] text-[var(--ml-text-muted)] hover:bg-[var(--ml-bg-subtle)] hover:text-[var(--ml-text-primary)]'
            }`}
          >
            <PanelLeft className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onToggleProperties}
            aria-pressed={showProperties}
            aria-label={showProperties ? 'Hide Properties panel' : 'Show Properties panel'}
            title={showProperties ? 'Hide Properties panel' : 'Show Properties panel'}
            className={`hidden lg:inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ml-accent)] ${
              showProperties
                ? 'border-[var(--ml-accent)]/50 bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]'
                : 'border-[var(--ml-border)] text-[var(--ml-text-muted)] hover:bg-[var(--ml-bg-subtle)] hover:text-[var(--ml-text-primary)]'
            }`}
          >
            <PanelRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          {onToggleFocusMode && (
            <button
              type="button"
              onClick={onToggleFocusMode}
              aria-pressed={isFocusMode}
              aria-label={isFocusMode ? 'Exit Focus Mode' : 'Enter Focus Mode'}
              title={
                isFocusMode
                  ? 'Exit Focus Mode and restore global navigation (Esc)'
                  : 'Enter Focus Mode to hide global navigation and maximize workspace area'
              }
              className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg border px-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ml-accent)] ${
                isFocusMode
                  ? 'border-[var(--ml-accent)] bg-[var(--ml-accent)] text-[var(--ml-on-accent)] shadow-sm'
                  : 'border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] text-[var(--ml-text-primary)] hover:border-[var(--ml-accent)]/60 hover:text-[var(--ml-accent-text)]'
              }`}
            >
              {isFocusMode ? (
                <>
                  <Minimize2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Exit Focus</span>
                </>
              ) : (
                <>
                  <Maximize2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Focus</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
