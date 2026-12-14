import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Info,
  RotateCcw,
  Sliders,
} from 'lucide-react';
import {
  ALL_EXPERIMENT_DEFINITIONS,
} from '../../content/experiments/experimentRegistry';
import { getChapterById } from '../../content/registry/curriculumRegistry';
import type {
  ApplicationExperimentDefinition,
  ApplicationExperimentId,
} from '../../types/experiments';
import type { AppRoute } from '../layout/Navbar';

interface ExperimentContextHeaderProps {
  experiment: ApplicationExperimentDefinition;
  isAdvancedMode: boolean;
  onToggleAdvancedMode: (adv: boolean) => void;
  onResetToDefaults: () => void;
  onSwitchExperiment: (id: ApplicationExperimentId) => void;
  onBackToApplications: () => void;
  onExitToGeneralLab: () => void;
  onNavigate: (route: AppRoute, options?: { chapterId?: string }) => void;
}

export function ExperimentContextHeader({
  experiment,
  isAdvancedMode,
  onToggleAdvancedMode,
  onResetToDefaults,
  onSwitchExperiment,
  onBackToApplications,
  onExitToGeneralLab,
  onNavigate,
}: ExperimentContextHeaderProps) {
  const [showAssumptions, setShowAssumptions] = useState(false);
  const [justReset, setJustReset] = useState(false);
  const resetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  const handleReset = () => {
    onResetToDefaults();
    setJustReset(true);
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
    }
    resetTimerRef.current = window.setTimeout(() => {
      setJustReset(false);
      resetTimerRef.current = null;
    }, 1200);
  };

  return (
    <header
      className="ml-card rounded-2xl border p-4 sm:p-6 space-y-4 sm:space-y-5"
      aria-label="Active application experiment context"
    >
      {/* Top Action Strip: Back to Applications | Switch Experiment | Reset | Beginner/Advanced */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 border-b border-[var(--ml-border)] pb-3.5 sm:pb-4">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onBackToApplications}
            className="ml-btn-secondary !min-h-[40px] !rounded-lg !px-3 !py-2 !text-xs sm:!text-sm whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Applications</span>
          </button>

          <button
            type="button"
            onClick={onExitToGeneralLab}
            className="ml-btn-quiet !min-h-[40px] !text-xs sm:!text-sm whitespace-nowrap shrink-0"
          >
            Open General Signal Lab
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 max-w-full">
          <label className="ml-input inline-flex !min-h-[40px] max-w-full min-w-0 items-center gap-2 !py-1.5 text-xs sm:text-sm focus-within:border-[var(--ml-accent)] focus-within:ring-2 focus-within:ring-[var(--ml-accent)]">
            <Compass className="h-4 w-4 shrink-0 text-[var(--ml-accent-text)]" aria-hidden="true" />
            <span className="sr-only">Change experiment</span>
            <select
              value={experiment.experimentId}
              onChange={(e) => onSwitchExperiment(e.target.value as ApplicationExperimentId)}
              aria-label="Change laboratory experiment"
              className="min-w-0 max-w-full bg-transparent font-medium text-[var(--ml-accent-text)] focus:outline-none cursor-pointer"
            >
              {ALL_EXPERIMENT_DEFINITIONS.map((exp) => (
                <option key={exp.experimentId} value={exp.experimentId} className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">
                  {exp.experimentTitle}
                </option>
              ))}
            </select>
          </label>

          <div
            className="ml-segmented"
            role="group"
            aria-label="Control complexity mode"
          >
            <button
              type="button"
              onClick={() => onToggleAdvancedMode(false)}
              aria-pressed={!isAdvancedMode}
              data-active={!isAdvancedMode}
              className="ml-segmented-tab !min-h-[34px] !px-3 !py-1 !text-xs sm:!text-sm"
            >
              Beginner
            </button>
            <button
              type="button"
              onClick={() => onToggleAdvancedMode(true)}
              aria-pressed={isAdvancedMode}
              data-active={isAdvancedMode}
              className="ml-segmented-tab !min-h-[34px] !px-3 !py-1 !text-xs sm:!text-sm"
            >
              Advanced
            </button>
          </div>

          <button
            type="button"
            onClick={handleReset}
            className={`ml-btn-secondary !min-h-[40px] !rounded-lg !px-3 !py-2 !text-xs sm:!text-sm whitespace-nowrap shrink-0 ${
              justReset
                ? '!border-emerald-500/55 !bg-emerald-500/12 !text-emerald-700 dark:!text-emerald-300'
                : ''
            }`}
          >
            {justReset ? (
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span className="sm:hidden">{justReset ? 'Restored' : 'Reset'}</span>
            <span className="hidden sm:inline">
              {justReset ? 'Defaults Restored' : 'Reset to Application Defaults'}
            </span>
          </button>
          <span role="status" aria-live="polite" className="sr-only">
            {justReset ? 'Application defaults restored.' : ''}
          </span>
        </div>
      </div>

      {/* Main Title + Model Info */}
      <div className="grid gap-5 sm:gap-6 lg:grid-cols-12 lg:items-start">
        <div className="min-w-0 lg:col-span-7 space-y-2.5">
          <div className="ml-kicker">{experiment.applicationTitle}</div>
          <h1 className="ml-h1 !text-[27px] sm:!text-[34px] lg:!text-[38px]">
            {experiment.experimentTitle}
          </h1>
          <p className="ml-body max-w-2xl">{experiment.beginnerOverview}</p>

          <div className="hidden sm:flex flex-wrap items-center gap-3 pt-1 text-sm text-[var(--ml-text-muted)]">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] px-2.5 py-1">
              <Sliders className="h-3.5 w-3.5 text-[var(--ml-accent-text)]" aria-hidden="true" />
              <span>Model: <strong className="font-medium text-[var(--ml-text-primary)]">{experiment.simulationModelName}</strong></span>
            </span>
          </div>
        </div>

        <div className="min-w-0 lg:col-span-5 space-y-3.5">
          <div className="ml-callout-accent hidden md:block text-sm">
            <div className="font-semibold text-[var(--ml-accent-text)]">Recommended Starting Conditions</div>
            <p className="mt-1 leading-relaxed text-[var(--ml-text-body)]">{experiment.recommendedConditions}</p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
            <div className="flex flex-wrap items-center gap-1.5 text-[var(--ml-text-muted)]">
              <BookOpen className="h-4 w-4 text-[var(--ml-accent-text)]" aria-hidden="true" />
              <span>Chapters:</span>
              {experiment.relatedChapterIds.map((chId) => {
                const ch = getChapterById(chId);
                if (!ch) return null;
                return (
                  <button
                    key={chId}
                    type="button"
                    onClick={() => onNavigate('chapter-detail', { chapterId: chId })}
                    className="min-h-[34px] rounded-md border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] px-2 font-mono text-xs font-medium text-[var(--ml-accent-text)] transition-colors hover:border-[var(--ml-accent)] cursor-pointer"
                  >
                    Ch {ch.number}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setShowAssumptions((s) => !s)}
              aria-expanded={showAssumptions}
              className="ml-btn-quiet !text-[var(--ml-text-body)] hover:!text-[var(--ml-accent-text)]"
            >
              <Info className="h-4 w-4 text-[var(--ml-accent-text)]" aria-hidden="true" />
              <span>{showAssumptions ? 'Hide Guide & Assumptions' : 'Guided Steps & Assumptions'}</span>
              {showAssumptions ? <ChevronUp className="h-4 w-4" aria-hidden="true" /> : <ChevronDown className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </div>

      {/* Expandable Guided Experiment Steps & Model Assumptions */}
      {showAssumptions && (
        <div className="ml-reveal grid gap-5 border-t border-[var(--ml-border)] pt-4 sm:pt-5 md:grid-cols-2 text-sm sm:text-[15px]">
          <div className="ml-callout-accent text-sm md:hidden">
            <div className="font-semibold text-[var(--ml-accent-text)]">Recommended Starting Conditions</div>
            <p className="mt-1 leading-relaxed text-[var(--ml-text-body)]">{experiment.recommendedConditions}</p>
          </div>

          <div className="space-y-3">
            <div className="font-display text-sm font-semibold uppercase tracking-wider text-[var(--ml-accent-text)]">
              Guided Experiment Steps
            </div>
            <ol className="space-y-2.5 text-[var(--ml-text-body)]">
              {experiment.guidedSteps.map((step, idx) => (
                <li key={step} className="flex items-start gap-2.5 leading-relaxed">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[var(--ml-accent-soft)] font-mono text-xs font-semibold text-[var(--ml-accent-text)]">
                    {idx + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="space-y-3 md:border-l md:border-[var(--ml-border-subtle)] md:pl-5">
            <div className="font-display text-sm font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              Engineering &amp; Modeling Assumptions
            </div>
            <ul className="space-y-2 list-disc pl-5 text-[var(--ml-text-body)]">
              {experiment.assumptions.map((a) => (
                <li key={a} className="leading-relaxed">{a}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </header>
  );
}
