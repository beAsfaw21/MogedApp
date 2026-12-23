import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  FlaskConical,
  X,
} from 'lucide-react';
import type { OnboardingStepStatus } from '../../features/virtual-lab/learningExperience';

interface OnboardingChecklistProps {
  steps: readonly OnboardingStepStatus[];
  collapsed: boolean;
  onToggleCollapse: () => void;
  onDismiss: () => void;
  onOpenExperiments: () => void;
}

/**
 * Non-modal, dismissible first-time user onboarding checklist.
 * Shows live progress without duplicating empty-workbench instructions or auto-building circuits.
 */
export function OnboardingChecklist({
  steps,
  collapsed,
  onToggleCollapse,
  onDismiss,
  onOpenExperiments,
}: OnboardingChecklistProps) {
  const completedCount = steps.filter((s) => s.completed).length;
  const totalCount = steps.length;
  const allComplete = completedCount === totalCount;
  const pct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return (
    <section
      aria-label="Getting started checklist"
      className="border-b border-[var(--ml-border)] bg-[var(--ml-bg-subtle)]/80 px-3 py-2 sm:px-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="font-display text-xs font-bold text-[var(--ml-text-primary)] whitespace-nowrap">
            {allComplete ? 'First circuit complete' : 'First-Time Lab Checklist'}
          </span>
          <span className="font-mono text-[11px] tabular-nums text-[var(--ml-accent-text)] font-semibold whitespace-nowrap">
            {completedCount}/{totalCount}
          </span>
          <div
            className="hidden sm:block h-1.5 w-24 rounded-full bg-[var(--ml-border)] overflow-hidden"
            role="progressbar"
            aria-label="Onboarding checklist progress"
            aria-valuenow={completedCount}
            aria-valuemin={0}
            aria-valuemax={totalCount}
          >
            <div
              className="h-full rounded-full bg-[var(--ml-accent)] transition-all duration-200"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenExperiments}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-[var(--ml-accent)]/40 bg-[var(--ml-accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--ml-accent-text)] hover:brightness-95 transition-all whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--ml-accent)]"
          >
            <FlaskConical className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>Guided Experiments</span>
          </button>
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'Expand getting started checklist' : 'Collapse getting started checklist'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--ml-text-muted)] hover:bg-[var(--ml-bg-surface)] hover:text-[var(--ml-text-primary)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--ml-accent)]"
          >
            {collapsed ? (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss getting started checklist"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--ml-text-muted)] hover:bg-[var(--ml-bg-surface)] hover:text-[var(--ml-text-primary)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--ml-accent)]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {!collapsed && (
        <ol className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {steps.map((step) => (
            <li
              key={step.id}
              className={`flex items-start gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] transition-colors ${
                step.completed
                  ? 'border-emerald-500/30 bg-emerald-500/8 text-[var(--ml-text-body)]'
                  : 'border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]'
              }`}
            >
              {step.completed ? (
                <CheckCircle2
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                  aria-hidden="true"
                />
              ) : (
                <Circle
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--ml-text-muted)]"
                  aria-hidden="true"
                />
              )}
              <div className="min-w-0">
                <div className={`font-semibold leading-tight ${step.completed ? 'line-through opacity-75' : ''}`}>
                  {step.number}. {step.title}
                </div>
                {!step.completed && (
                  <p className="mt-0.5 text-[10.5px] leading-snug text-[var(--ml-text-muted)]">
                    {step.shortHint}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
