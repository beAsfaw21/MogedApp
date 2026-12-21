import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  FlaskConical,
  PlayCircle,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import {
  EXPERIMENT_CATEGORIES,
  VIRTUAL_LAB_EXPERIMENTS,
  getExperimentCategoryMeta,
} from '../../../content/virtualLab/experiments';
import { getExperimentProgressRecord } from '../../../features/virtual-lab/experimentEngine';
import type {
  ExperimentCategory,
  ExperimentDifficulty,
  ExperimentsProgressStore,
  VirtualLabExperimentDefinition,
} from '../../../types/virtualLabExperiments';

interface ExperimentLibraryViewProps {
  progressStore: ExperimentsProgressStore;
  onStartExperiment: (experimentId: string) => void;
  onRestartExperiment: (experimentId: string) => void;
  onBackToSandbox: () => void;
}

const DIFFICULTY_STYLES: Record<ExperimentDifficulty, { label: string; className: string }> = {
  beginner: {
    label: 'Beginner',
    className:
      'text-emerald-700 bg-emerald-500/10 border-emerald-500/25 dark:text-emerald-300',
  },
  intermediate: {
    label: 'Intermediate',
    className:
      'text-amber-700 bg-amber-500/10 border-amber-500/25 dark:text-amber-300',
  },
  advanced: {
    label: 'Advanced',
    className:
      'text-rose-700 bg-rose-500/10 border-rose-500/25 dark:text-rose-300',
  },
};

export function ExperimentLibraryView({
  progressStore,
  onStartExperiment,
  onRestartExperiment,
  onBackToSandbox,
}: ExperimentLibraryViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<ExperimentCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const summary = useMemo(() => {
    let completed = 0;
    let inProgress = 0;
    for (const exp of VIRTUAL_LAB_EXPERIMENTS) {
      const rec = getExperimentProgressRecord(progressStore, exp.id);
      if (rec.status === 'completed') completed += 1;
      else if (rec.status === 'in-progress') inProgress += 1;
    }
    return { total: VIRTUAL_LAB_EXPERIMENTS.length, completed, inProgress };
  }, [progressStore]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return VIRTUAL_LAB_EXPERIMENTS.filter((exp) => {
      if (selectedCategory !== 'all' && exp.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        exp.title.toLowerCase().includes(q) ||
        exp.description.toLowerCase().includes(q) ||
        exp.learningObjectives.some((obj) => obj.toLowerCase().includes(q)) ||
        exp.category.toLowerCase().includes(q)
      );
    });
  }, [selectedCategory, searchQuery]);

  return (
    <div className="flex flex-1 min-h-0 flex-col overflow-hidden bg-[var(--ml-bg-canvas)]">
      {/* Header bar */}
      <div className="border-b border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-4 py-3 sm:px-6 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackToSandbox}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-2.5 text-xs font-medium text-[var(--ml-text-body)] hover:bg-[var(--ml-bg-subtle)] hover:text-[var(--ml-text-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Workbench</span>
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <FlaskConical className="h-4 w-4 text-[var(--ml-accent-text)] shrink-0" aria-hidden="true" />
                <h2 className="font-display text-base sm:text-lg font-bold tracking-[-0.015em] text-[var(--ml-text-primary)] truncate">
                  Guided Analog Experiments
                </h2>
              </div>
              <p className="text-xs text-[var(--ml-text-muted)]">
                Structured 7-step labs built directly on the Virtual Lab equipment, topology checker, and numerical engine.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs font-mono tabular-nums">
            <div className="flex items-center gap-1.5 text-[var(--ml-text-muted)]">
              <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                {summary.completed}/{summary.total}
              </span>
              <span>completed</span>
            </div>
            {summary.inProgress > 0 && (
              <div className="flex items-center gap-1.5 text-[var(--ml-text-muted)]">
                <span className="font-semibold text-[var(--ml-accent-text)]">
                  {summary.inProgress}
                </span>
                <span>in progress</span>
              </div>
            )}
          </div>
        </div>

        {/* Filters */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5">
          <div
            className="flex flex-wrap gap-1"
            role="group"
            aria-label="Filter experiments by category"
          >
            <button
              type="button"
              aria-pressed={selectedCategory === 'all'}
              onClick={() => setSelectedCategory('all')}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-[var(--ml-accent)] text-[var(--ml-on-accent)] font-semibold'
                  : 'bg-[var(--ml-bg-subtle)] text-[var(--ml-text-body)] hover:text-[var(--ml-text-primary)]'
              }`}
            >
              All ({VIRTUAL_LAB_EXPERIMENTS.length})
            </button>
            {EXPERIMENT_CATEGORIES.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[var(--ml-accent)] text-[var(--ml-on-accent)] font-semibold'
                      : 'bg-[var(--ml-bg-subtle)] text-[var(--ml-text-body)] hover:text-[var(--ml-text-primary)]'
                  }`}
                >
                  {cat.shortLabel}
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ml-text-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search experiments..."
              aria-label="Search guided experiments"
              className="ml-input !min-h-[34px] w-full !rounded-lg !py-1 !pr-8 !pl-8 !text-xs"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear experiment search"
                className="absolute top-1/2 right-1 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--ml-text-muted)] hover:text-[var(--ml-text-primary)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Cards grid */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        {filtered.length === 0 ? (
          <div className="flex h-48 flex-col items-center justify-center rounded-xl border border-dashed border-[var(--ml-border-strong)] bg-[var(--ml-bg-surface)] text-center px-4">
            <BookOpen className="h-5 w-5 text-[var(--ml-text-muted)]" aria-hidden="true" />
            <p className="mt-2 text-sm font-semibold text-[var(--ml-text-primary)]">
              No experiments match your filter
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all');
                setSearchQuery('');
              }}
              className="mt-2 text-xs font-semibold text-[var(--ml-accent-text)] hover:underline cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((exp: VirtualLabExperimentDefinition) => {
              const record = getExperimentProgressRecord(progressStore, exp.id);
              const catMeta = getExperimentCategoryMeta(exp.category);
              const diff = DIFFICULTY_STYLES[exp.difficulty];
              const isCompleted = record.status === 'completed';
              const isInProgress = record.status === 'in-progress';
              const requiredCount = exp.requiredComponents.filter((r) => !r.optional).length;

              return (
                <article
                  key={exp.id}
                  className="ml-card flex flex-col rounded-xl border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] p-4 transition-shadow hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[11px] font-semibold text-[var(--ml-text-muted)]">
                        EXP {String(exp.number).padStart(2, '0')}
                      </span>
                      <span className="text-[var(--ml-border-strong)]" aria-hidden="true">·</span>
                      <span className="text-[11px] font-medium text-[var(--ml-text-muted)]">
                        {catMeta.shortLabel}
                      </span>
                    </div>

                    {isCompleted ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Completed
                      </span>
                    ) : isInProgress ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--ml-accent-text)] whitespace-nowrap">
                        <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        In progress
                      </span>
                    ) : (
                      <span className="text-[11px] text-[var(--ml-text-muted)] whitespace-nowrap">
                        Not started
                      </span>
                    )}
                  </div>

                  <h3 className="mt-2 font-display text-[15px] font-bold leading-snug text-[var(--ml-text-primary)]">
                    {exp.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--ml-text-body)]">
                    {exp.description}
                  </p>

                  {/* Meta row */}
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
                    <span className={`inline-flex items-center rounded border px-1.5 py-0.5 font-medium ${diff.className}`}>
                      {diff.label}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[var(--ml-text-muted)]">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {exp.estimatedMinutes} min
                    </span>
                    <span className="font-mono text-[var(--ml-text-muted)]">
                      {requiredCount} blocks
                    </span>
                    {exp.modelLimitationBanner && (
                      <span className="text-amber-700 dark:text-amber-300 font-medium">
                        Modulation focus
                      </span>
                    )}
                  </div>

                  {/* Learning objectives preview */}
                  <div className="mt-3 border-t border-[var(--ml-border-subtle)] pt-2.5 flex-1">
                    <div className="text-[10.5px] font-semibold uppercase tracking-wide text-[var(--ml-text-muted)]">
                      Objectives
                    </div>
                    <ul className="mt-1.5 space-y-1 text-[11.5px] leading-snug text-[var(--ml-text-body)]">
                      {exp.learningObjectives.slice(0, 2).map((obj, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <span className="mt-1.5 h-1 w-1 rounded-full bg-[var(--ml-accent)] shrink-0" aria-hidden="true" />
                          <span>{obj}</span>
                        </li>
                      ))}
                      {exp.learningObjectives.length > 2 && (
                        <li className="text-[11px] text-[var(--ml-text-muted)]">
                          +{exp.learningObjectives.length - 2} more objectives
                        </li>
                      )}
                    </ul>
                  </div>

                  {/* Progress footer */}
                  {isInProgress && (
                    <div className="mt-3 space-y-1">
                      <div className="flex justify-between text-[10.5px] font-mono text-[var(--ml-text-muted)]">
                        <span>Progress</span>
                        <span>{record.visitedSteps.length}/7 steps</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--ml-bg-subtle)]">
                        <div
                          className="h-full bg-[var(--ml-accent)] transition-all"
                          style={{ width: `${Math.round((record.visitedSteps.length / 7) * 100)}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="mt-4 flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onStartExperiment(exp.id)}
                      className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[var(--ml-accent)] px-3 text-xs font-semibold text-[var(--ml-on-accent)] hover:bg-[var(--ml-accent-hover)] transition-colors cursor-pointer"
                    >
                      <span>
                        {isCompleted ? 'Review Lab' : isInProgress ? 'Resume Lab' : 'Start Experiment'}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>

                    {(isCompleted || isInProgress) && (
                      <button
                        type="button"
                        onClick={() => onRestartExperiment(exp.id)}
                        title="Restart experiment from Step 1"
                        aria-label={`Restart ${exp.title}`}
                        className="inline-flex min-h-[36px] items-center justify-center rounded-lg border border-[var(--ml-border)] px-2.5 text-xs font-medium text-[var(--ml-text-muted)] hover:bg-[var(--ml-bg-subtle)] hover:text-[var(--ml-text-primary)] transition-colors cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
