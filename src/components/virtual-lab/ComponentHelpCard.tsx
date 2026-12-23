import { useEffect, useId, useRef } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BookOpen,
  Lightbulb,
  Plus,
  X,
} from 'lucide-react';
import { getCategoryMeta } from '../../content/virtualLab/componentRegistry';
import { getSafeComponentEducation } from '../../features/virtual-lab/learningExperience';
import type {
  LearningMode,
  VirtualComponentDefinition,
} from '../../types/virtualLab';
import { CATEGORY_ACCENT_STYLES, ComponentSymbol } from './ComponentSymbol';

interface ComponentHelpCardProps {
  definition: VirtualComponentDefinition;
  learningMode: LearningMode;
  onClose: () => void;
  onAddComponent?: (definitionType: string) => void;
}

/**
 * Non-blocking, accessible educational help card for any Virtual Lab component.
 * Works across desktop, keyboard (Escape to close), touch, and mobile screens.
 */
export function ComponentHelpCard({
  definition,
  learningMode,
  onClose,
  onAddComponent,
}: ComponentHelpCardProps) {
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const titleId = useId();
  const education = getSafeComponentEducation(definition);
  const accent = CATEGORY_ACCENT_STYLES[definition.category];

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeBtnRef.current?.focus();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('keydown', handleKey);
      previousFocusRef.current?.focus();
    };
  }, []);

  const showDetailedParams = learningMode !== 'beginner';
  const showTechnicalNote = Boolean(education.technicalNote) && learningMode !== 'beginner';

  return (
    <aside
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      className="ml-card fixed right-3 bottom-3 z-40 flex max-h-[min(78vh,620px)] w-[min(calc(100vw-1.5rem),380px)] flex-col overflow-hidden rounded-2xl border border-[var(--ml-border-strong)] bg-[var(--ml-bg-surface)] shadow-xl"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2.5 border-b border-[var(--ml-border-subtle)] px-4 py-3 shrink-0">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="flex h-10 w-12 shrink-0 items-center justify-center rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-plot)]">
            <ComponentSymbol
              symbolCode={definition.symbolCode}
              category={definition.category}
              className="h-6.5 w-10"
            />
          </div>
          <div className="min-w-0">
            <div className={`text-[11px] font-semibold ${accent.labelClass}`}>
              {getCategoryMeta(definition.category).label}
            </div>
            <h2 id={titleId} className="font-display text-sm font-bold text-[var(--ml-text-primary)] leading-snug">
              {definition.displayName}
            </h2>
          </div>
        </div>
        <button
          ref={closeBtnRef}
          type="button"
          onClick={onClose}
          aria-label={`Close help for ${definition.displayName}`}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--ml-text-muted)] hover:bg-[var(--ml-bg-subtle)] hover:text-[var(--ml-text-primary)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--ml-accent)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Scrollable educational content */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3.5 text-xs">
        {/* Purpose */}
        <section className="space-y-1">
          <h3 className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-[var(--ml-text-muted)] uppercase">
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>What it does</span>
          </h3>
          <p className="leading-relaxed text-[var(--ml-text-primary)]">
            {education.purpose}
          </p>
        </section>

        {/* Inputs & Outputs */}
        <section className="grid grid-cols-1 gap-2 rounded-xl border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/60 p-2.5">
          <div className="flex items-start gap-2">
            <ArrowDownRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--ml-indigo)]" aria-hidden="true" />
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-[var(--ml-text-primary)]">Input</div>
              <p className="leading-relaxed text-[var(--ml-text-body)]">{education.inputExplanation}</p>
            </div>
          </div>
          <div className="flex items-start gap-2 border-t border-[var(--ml-border-subtle)] pt-2">
            <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--ml-accent-text)]" aria-hidden="true" />
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-[var(--ml-text-primary)]">Output</div>
              <p className="leading-relaxed text-[var(--ml-text-body)]">{education.outputExplanation}</p>
            </div>
          </div>
        </section>

        {/* Common mistakes — prioritized early for beginners */}
        {education.commonMistakes.length > 0 && (
          <section className="space-y-1.5 rounded-xl border border-amber-500/30 bg-amber-500/8 p-2.5">
            <h3 className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-800 dark:text-amber-200">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Common mistakes to avoid</span>
            </h3>
            <ul className="list-disc pl-4 space-y-1 text-[11.5px] leading-relaxed text-[var(--ml-text-body)]">
              {education.commonMistakes.map((mistake) => (
                <li key={mistake}>{mistake}</li>
              ))}
            </ul>
          </section>
        )}

        {/* Key Parameters */}
        <section className="space-y-1.5">
          <h3 className="text-[11px] font-semibold tracking-wide text-[var(--ml-text-muted)] uppercase">
            Key parameters
          </h3>
          <ul className="divide-y divide-[var(--ml-border-subtle)] rounded-xl border border-[var(--ml-border-subtle)] px-2.5">
            {definition.parameters.map((param) => {
              const pEd = education.parameterExplanations[param.id];
              return (
                <li key={param.id} className="py-2 space-y-0.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold text-[var(--ml-text-primary)]">
                      {param.label}
                    </span>
                    <span className="font-mono text-[10.5px] text-[var(--ml-text-muted)]">
                      {param.unit ?? param.type}
                    </span>
                  </div>
                  <p className="leading-relaxed text-[var(--ml-text-body)]">
                    {pEd?.shortExplanation ?? param.description ?? 'Adjustable block setting.'}
                  </p>
                  {showDetailedParams && pEd && (
                    <p className="text-[11px] leading-relaxed text-[var(--ml-text-muted)]">
                      <span className="font-medium text-[var(--ml-text-secondary)]">Physical meaning:</span>{' '}
                      {pEd.physicalMeaning}
                    </p>
                  )}
                  {pEd?.recommendedStarterValue && (
                    <p className="text-[11px] text-[var(--ml-accent-text)]">
                      Starter tip: {pEd.recommendedStarterValue}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        {/* Practical example */}
        <section className="space-y-1 rounded-xl border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-plot)] p-2.5">
          <h3 className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ml-text-secondary)]">
            <Lightbulb className="h-3.5 w-3.5 shrink-0 text-[var(--ml-accent-text)]" aria-hidden="true" />
            <span>Where it is used</span>
          </h3>
          <p className="leading-relaxed text-[var(--ml-text-body)]">
            {education.practicalExample}
          </p>
        </section>

        {/* Intermediate/Advanced technical equation */}
        {showTechnicalNote && (
          <section className="space-y-1 border-t border-[var(--ml-border-subtle)] pt-2.5">
            <h3 className="text-[11px] font-semibold tracking-wide text-[var(--ml-text-muted)] uppercase">
              Technical reference
            </h3>
            <p className="font-mono text-[11px] leading-relaxed text-[var(--ml-text-secondary)]">
              {education.technicalNote}
            </p>
          </section>
        )}
      </div>

      {/* Footer */}
      {onAddComponent && (
        <div className="border-t border-[var(--ml-border-subtle)] px-4 py-2.5 flex items-center justify-end gap-2 shrink-0 bg-[var(--ml-bg-subtle)]/50">
          <button
            type="button"
            onClick={() => onAddComponent(definition.type)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[var(--ml-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--ml-on-accent)] hover:brightness-95 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ml-accent)]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add to Workbench</span>
          </button>
        </div>
      )}
    </aside>
  );
}
