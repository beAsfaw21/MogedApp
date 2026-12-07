import { useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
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

  return (
    <header
      className="ml-card rounded-xl border p-3.5 sm:p-6 space-y-3.5 sm:space-y-5"
      aria-label="Active application experiment context"
    >
      {/* Top Action Strip: Back to Applications | Switch Experiment | Reset | Beginner/Advanced */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 border-b border-[var(--ml-border)] pb-3 sm:pb-4">
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onBackToApplications}
            className="ml-panel inline-flex min-h-[42px] whitespace-nowrap shrink-0 items-center gap-1.5 rounded-lg border px-3 py-2 text-xs sm:text-sm font-medium text-[var(--ml-text-body)] hover:border-[#087f8c]/50 hover:text-[var(--ml-accent-text)] dark:border-[#3e4856] dark:text-slate-200 dark:hover:border-[#35c6c8]/50 dark:hover:text-[#47d3d5] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Applications</span>
          </button>

          <button
            type="button"
            onClick={onExitToGeneralLab}
            className="min-h-[42px] whitespace-nowrap shrink-0 text-xs sm:text-sm font-medium text-[var(--ml-text-muted)] hover:text-[var(--ml-text-primary)] cursor-pointer"
          >
            Open General Signal Lab
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 max-w-full">
          <label className="ml-panel inline-flex min-h-[42px] max-w-full min-w-0 items-center gap-2 rounded-lg border px-3 py-1.5 text-xs sm:text-sm text-[var(--ml-text-body)]">
            <Compass className="h-4 w-4 shrink-0 text-[var(--ml-accent-text)]" aria-hidden="true" />
            <span className="sr-only">Change experiment</span>
            <select
              value={experiment.experimentId}
              onChange={(e) => onSwitchExperiment(e.target.value as ApplicationExperimentId)}
              aria-label="Change laboratory experiment"
              className="min-w-0 max-w-full bg-transparent font-medium text-[var(--ml-accent-text)] focus:outline-none cursor-pointer"
            >
              {ALL_EXPERIMENT_DEFINITIONS.map((exp) => (
                <option key={exp.experimentId} value={exp.experimentId} className="bg-white text-[#17243a] dark:bg-[#1c222b] dark:text-[#f1f4f8]">
                  {exp.experimentTitle}
                </option>
              ))}
            </select>
          </label>

          <div
            className="ml-inset inline-flex rounded-lg border p-1"
            role="group"
            aria-label="Control complexity mode"
          >
            <button
              type="button"
              onClick={() => onToggleAdvancedMode(false)}
              className={`min-h-[38px] whitespace-nowrap shrink-0 rounded-md px-3 py-1 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                !isAdvancedMode
                  ? 'bg-[#087f8c] text-white font-semibold dark:bg-[#35c6c8] dark:text-[#0c1218]'
                  : 'text-[var(--ml-text-muted)] hover:text-[var(--ml-text-primary)]'
              }`}
            >
              Beginner
            </button>
            <button
              type="button"
              onClick={() => onToggleAdvancedMode(true)}
              className={`min-h-[38px] whitespace-nowrap shrink-0 rounded-md px-3 py-1 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                isAdvancedMode
                  ? 'bg-[#087f8c] text-white font-semibold dark:bg-[#35c6c8] dark:text-[#0c1218]'
                  : 'text-[var(--ml-text-muted)] hover:text-[var(--ml-text-primary)]'
              }`}
            >
              Advanced
            </button>
          </div>

          <button
            type="button"
            onClick={onResetToDefaults}
            className="ml-panel inline-flex min-h-[42px] whitespace-nowrap shrink-0 items-center gap-1.5 rounded-lg border px-3 py-2 text-xs sm:text-sm font-medium text-[var(--ml-text-body)] hover:border-[#087f8c]/50 hover:text-[var(--ml-text-primary)] dark:border-[#3e4856] dark:bg-[#202833] dark:text-slate-200 dark:hover:border-[#35c6c8]/50 dark:hover:text-white cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span className="sm:hidden">Reset</span>
            <span className="hidden sm:inline">Reset to Application Defaults</span>
          </button>
        </div>
      </div>

      {/* Main Title + Model Info */}
      <div className="grid gap-3.5 sm:gap-5 lg:grid-cols-12 lg:items-start">
        <div className="min-w-0 lg:col-span-7 space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[var(--ml-accent-text)]">
            <span className="font-semibold">{experiment.applicationTitle}</span>
            <span className="hidden sm:inline text-slate-400 dark:text-slate-600" aria-hidden="true">·</span>
            <span className="hidden sm:inline font-mono text-[var(--ml-text-muted)]">{experiment.experimentTitle}</span>
          </div>
          <h1 className="font-display text-[22px] font-bold leading-tight text-[var(--ml-text-primary)] sm:text-[34px]">
            {experiment.experimentTitle}
          </h1>
          <p className="text-sm sm:text-base leading-relaxed text-[var(--ml-text-body)]">{experiment.beginnerOverview}</p>

          <div className="hidden sm:flex flex-wrap items-center gap-3 pt-1 text-sm text-[var(--ml-text-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <Sliders className="h-4 w-4 text-[var(--ml-accent-text)]" aria-hidden="true" />
              <span>Model: <strong className="font-medium text-[var(--ml-text-primary)]">{experiment.simulationModelName}</strong></span>
            </span>
          </div>
        </div>

        <div className="min-w-0 lg:col-span-5 space-y-2.5 sm:space-y-3">
          <div className="ml-panel hidden md:block rounded-lg border p-4 text-sm">
            <div className="font-semibold text-emerald-700 dark:text-emerald-300">Recommended Starting Conditions</div>
            <p className="mt-1.5 leading-relaxed text-[var(--ml-text-body)]">{experiment.recommendedConditions}</p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
            <div className="flex flex-wrap items-center gap-2 text-[var(--ml-text-muted)]">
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
                    className="min-h-[36px] px-1 font-mono text-[var(--ml-accent-text)] hover:underline cursor-pointer"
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
              className="inline-flex min-h-[40px] items-center gap-1.5 font-medium text-[var(--ml-text-body)] hover:text-[var(--ml-accent-text)] cursor-pointer"
            >
              <Info className="h-4 w-4 text-[var(--ml-accent-text)]" aria-hidden="true" />
              <span>{showAssumptions ? 'Hide Guide & Assumptions' : 'Guided Steps & Assumptions'}</span>
              {showAssumptions ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Expandable Guided Experiment Steps & Model Assumptions */}
      {showAssumptions && (
        <div className="grid gap-3.5 sm:gap-4 border-t border-[var(--ml-border)] pt-4 sm:pt-5 md:grid-cols-2 text-sm sm:text-[15px]">
          <div className="ml-panel rounded-lg border p-3.5 sm:p-4 text-sm md:hidden">
            <div className="font-semibold text-emerald-700 dark:text-emerald-300">Recommended Starting Conditions</div>
            <p className="mt-1.5 leading-relaxed text-[var(--ml-text-body)]">{experiment.recommendedConditions}</p>
          </div>

          <div className="ml-panel rounded-lg border p-3.5 sm:p-4 space-y-2.5">
            <div className="font-semibold text-[var(--ml-accent-text)]">Guided Experiment Steps</div>
            <ol className="space-y-2 list-decimal list-inside text-[var(--ml-text-body)]">
              {experiment.guidedSteps.map((step) => (
                <li key={step} className="leading-relaxed">{step}</li>
              ))}
            </ol>
          </div>

          <div className="ml-panel rounded-lg border p-3.5 sm:p-4 space-y-2.5">
            <div className="font-semibold text-amber-700 dark:text-amber-300">Engineering &amp; Modeling Assumptions</div>
            <ul className="space-y-2 text-[var(--ml-text-body)]">
              {experiment.assumptions.map((a) => (
                <li key={a} className="leading-relaxed">• {a}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </header>
  );
}
