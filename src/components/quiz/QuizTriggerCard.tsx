import { CheckCircle2, ClipboardCheck, ArrowRight } from 'lucide-react';
import type { QuizBestResult, QuizModule } from '../../types/quiz';

interface QuizTriggerCardProps {
  quiz: QuizModule;
  variant: 'section' | 'topic' | 'experiment';
  bestResult?: QuizBestResult;
  onOpen: (quiz: QuizModule) => void;
  className?: string;
}

export function QuizTriggerCard({
  quiz,
  variant,
  bestResult,
  onOpen,
  className = '',
}: QuizTriggerCardProps) {
  const qCount = quiz.questions.length;
  const qLabel = `${qCount} ${qCount === 1 ? 'question' : 'questions'}`;
  const passed = bestResult && bestResult.percentage >= 70;

  if (variant === 'section') {
    return (
      <div
        className={`mt-5 sm:mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-[var(--ml-border-strong)] bg-[var(--ml-bg-subtle)]/70 px-3.5 py-2.5 sm:px-4 sm:py-3 ${className}`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]">
            <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs sm:text-sm font-semibold text-[var(--ml-text-primary)]">
              <span>Test Your Understanding</span>
              <span className="font-mono text-[11px] font-medium text-[var(--ml-text-muted)]">
                · Optional · {qLabel}
              </span>
            </div>
            {bestResult && (
              <div className="mt-0.5 flex items-center gap-1 font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>
                  Best: {bestResult.score}/{bestResult.total} ({bestResult.percentage}%)
                </span>
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onOpen(quiz)}
          className="ml-btn-secondary !min-h-[38px] !rounded-lg !px-3.5 !py-1.5 !text-xs sm:!text-sm !text-[var(--ml-accent-text)] shrink-0"
        >
          <span>{bestResult ? 'Retake Check' : 'Quick Check'}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    );
  }

  if (variant === 'experiment') {
    return (
      <div
        className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-4 py-3.5 sm:px-5 sm:py-4 shadow-[var(--ml-shadow-card)] ${className}`}
      >
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]">
            <ClipboardCheck className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="font-display text-sm sm:text-base font-semibold text-[var(--ml-text-primary)]">
                Test Your Understanding
              </span>
              <span className="font-mono text-[11px] font-medium text-[var(--ml-text-muted)]">
                {qLabel} · ~{quiz.estimatedMinutes} min
              </span>
            </div>
            <p className="mt-0.5 text-xs sm:text-sm text-[var(--ml-text-muted)] leading-snug">
              Optional prediction &amp; engineering check for this experiment.
              {bestResult && (
                <span className={`ml-2 font-mono font-semibold ${passed ? 'text-emerald-700 dark:text-emerald-400' : 'text-[var(--ml-accent-text)]'}`}>
                  Best: {bestResult.score}/{bestResult.total} ({bestResult.percentage}%)
                </span>
              )}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onOpen(quiz)}
          className="ml-btn-secondary !min-h-[42px] !rounded-xl !px-4 !text-sm !text-[var(--ml-accent-text)] shrink-0 self-start sm:self-center"
        >
          <span>{bestResult ? 'Retry Quiz' : 'Start Quiz'}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    );
  }

  // Topic variant
  return (
    <section
      aria-label="Optional topic knowledge check"
      className={`ml-feature-band rounded-2xl border p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 ${className}`}
    >
      <div className="flex items-start gap-3.5 min-w-0">
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)] border border-[var(--ml-accent)]/20">
          <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[var(--ml-text-muted)]">
            <span className="font-semibold uppercase tracking-wider text-[var(--ml-accent-text)]">
              Optional Knowledge Check
            </span>
            <span aria-hidden="true">·</span>
            <span>{qLabel}</span>
            <span aria-hidden="true">·</span>
            <span>~{quiz.estimatedMinutes} min</span>
          </div>
          <h2 className="ml-h3 mt-1">
            Test Your Understanding
          </h2>
          <p className="ml-body-sm mt-1 max-w-2xl">
            {quiz.subtitle}
          </p>
          {bestResult && (
            <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-emerald-600/30 bg-emerald-50 px-2.5 py-1 font-mono text-xs font-semibold text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-500/12 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                Best Score: {bestResult.score}/{bestResult.total} ({bestResult.percentage}%)
              </span>
            </div>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={() => onOpen(quiz)}
        className="ml-btn-primary min-h-[44px] rounded-xl px-5 py-2.5 text-sm sm:text-[15px] shrink-0 self-start sm:self-center"
      >
        <span>{bestResult ? 'Retry Topic Quiz' : 'Start Topic Quiz'}</span>
        <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
      </button>
    </section>
  );
}
