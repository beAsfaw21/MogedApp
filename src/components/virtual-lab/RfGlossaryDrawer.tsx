import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { BookOpen, ChevronLeft, Search, X } from 'lucide-react';
import {
  filterRfGlossary,
  type RfGlossaryCategory,
  type RfGlossaryEntry,
} from '../../content/virtualLab/rfGlossary';
import type { LearningMode } from '../../types/virtualLab';
import { handleRovingTabKeyDown } from '../../utils/a11y';

interface RfGlossaryDrawerProps {
  initialCategory?: RfGlossaryCategory | 'all';
  learningMode: LearningMode;
  onClose: () => void;
}

/**
 * Non-blocking, accessible RF Glossary dialog for Transmission Line and Two-Port panels.
 * Browses and searches terms one explanation at a time without losing analysis state.
 * Saves and restores focus to the trigger control when closed.
 */
export function RfGlossaryDrawer({
  initialCategory = 'all',
  learningMode,
  onClose,
}: RfGlossaryDrawerProps) {
  const [category, setCategory] = useState<RfGlossaryCategory | 'all'>(initialCategory);
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  const titleId = useId();
  const searchId = useId();

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const previousFocus =
      typeof document !== 'undefined' && document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    closeBtnRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (previousFocus && typeof previousFocus.focus === 'function') {
        previousFocus.focus();
      }
    };
  }, []);

  const entries = useMemo(() => filterRfGlossary(query, category), [query, category]);
  const activeEntry: RfGlossaryEntry | null = useMemo(
    () => (selectedId ? entries.find((e) => e.id === selectedId) ?? null : null),
    [entries, selectedId]
  );

  const showAdvancedDetail = learningMode !== 'beginner';

  return (
    <aside
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      className="ml-card fixed right-3 bottom-3 z-50 flex max-h-[min(80vh,620px)] w-[min(calc(100vw-1.5rem),400px)] flex-col overflow-hidden rounded-2xl border border-[var(--ml-border-strong)] bg-[var(--ml-bg-surface)] shadow-xl"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[var(--ml-border-subtle)] px-4 py-3 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <BookOpen className="h-4 w-4 shrink-0 text-[var(--ml-accent-text)]" aria-hidden="true" />
          <h2
            id={titleId}
            className="font-display text-sm font-bold text-[var(--ml-text-primary)] truncate"
          >
            RF Engineering Glossary
          </h2>
        </div>
        <button
          ref={closeBtnRef}
          type="button"
          onClick={onClose}
          aria-label="Close RF glossary"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--ml-text-muted)] hover:bg-[var(--ml-bg-subtle)] hover:text-[var(--ml-text-primary)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--ml-accent)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Browse/Search controls */}
      {!activeEntry && (
        <div className="border-b border-[var(--ml-border-subtle)] px-3.5 py-2.5 space-y-2 shrink-0">
          <div className="relative">
            <label htmlFor={searchId} className="sr-only">
              Search RF glossary terms
            </label>
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ml-text-muted)]"
              aria-hidden="true"
            />
            <input
              id={searchId}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search terms (e.g. VSWR, S11, Γ)..."
              className="ml-input !min-h-[36px] w-full !rounded-lg !py-1.5 !pr-8 !pl-8 !text-xs"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear glossary search"
                className="absolute top-1/2 right-1 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--ml-text-muted)] hover:text-[var(--ml-text-primary)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div
            role="tablist"
            aria-label="Filter glossary category"
            className="flex flex-wrap gap-1"
          >
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'transmission-line', label: 'Transmission Line' },
                { id: 'two-port', label: 'Two-Port' },
              ] as const
            ).map((tab) => {
              const active = category === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  tabIndex={active ? 0 : -1}
                  onKeyDown={(e) => handleRovingTabKeyDown(e)}
                  onClick={() => {
                    setCategory(tab.id);
                    setSelectedId(null);
                  }}
                  className={`min-h-[30px] rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--ml-accent)] ${
                    active
                      ? 'bg-[var(--ml-accent)] text-[var(--ml-on-accent)]'
                      : 'bg-[var(--ml-bg-subtle)] text-[var(--ml-text-body)] hover:text-[var(--ml-text-primary)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Content area: either list OR single focused entry */}
      <div className="flex-1 overflow-y-auto px-3.5 py-2.5 text-xs">
        {activeEntry ? (
          <article className="space-y-3" aria-live="polite">
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-md px-1.5 text-[11px] font-semibold text-[var(--ml-accent-text)] hover:bg-[var(--ml-accent-soft)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--ml-accent)]"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to terms</span>
            </button>

            <div className="space-y-1">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-[var(--ml-text-primary)]">
                  {activeEntry.term}
                </h3>
                {activeEntry.symbol && (
                  <span className="font-mono text-xs font-semibold text-[var(--ml-accent-text)]">
                    {activeEntry.symbol}
                  </span>
                )}
              </div>
              {activeEntry.units && (
                <div className="font-mono text-[10.5px] text-[var(--ml-text-muted)]">
                  Units: {activeEntry.units}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/60 p-2.5 space-y-1">
              <div className="text-[10.5px] font-semibold uppercase tracking-wide text-[var(--ml-text-muted)]">
                In plain language
              </div>
              <p className="leading-relaxed text-[var(--ml-text-primary)]">
                {activeEntry.plainDefinition}
              </p>
            </div>

            <div className="space-y-1">
              <h4 className="text-[11px] font-semibold text-[var(--ml-text-secondary)]">
                How to read it in practice
              </h4>
              <p className="leading-relaxed text-[var(--ml-text-body)]">
                {activeEntry.practicalInterpretation}
              </p>
            </div>

            <div className="rounded-xl border border-amber-500/30 bg-amber-500/8 p-2.5 space-y-1">
              <h4 className="text-[11px] font-semibold text-amber-800 dark:text-amber-200">
                Common misconception
              </h4>
              <p className="leading-relaxed text-[var(--ml-text-body)]">
                {activeEntry.commonMisconception}
              </p>
            </div>

            {showAdvancedDetail ? (
              <>
                <div className="space-y-1 border-t border-[var(--ml-border-subtle)] pt-2.5">
                  <h4 className="text-[11px] font-semibold text-[var(--ml-text-secondary)]">
                    Physical explanation
                  </h4>
                  <p className="leading-relaxed text-[var(--ml-text-body)]">
                    {activeEntry.physicalExplanation}
                  </p>
                </div>
                {activeEntry.equation && (
                  <div className="rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-plot)] px-2.5 py-2 font-mono text-[11px] text-[var(--ml-text-primary)]">
                    {activeEntry.equation}
                  </div>
                )}
              </>
            ) : (
              <details className="rounded-lg border border-[var(--ml-border-subtle)] px-2.5 py-1.5">
                <summary className="cursor-pointer select-none text-[11px] font-semibold text-[var(--ml-accent-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ml-accent)]">
                  Show equation &amp; physics detail
                </summary>
                <div className="mt-2 space-y-1.5 text-[11px]">
                  <p className="leading-relaxed text-[var(--ml-text-body)]">
                    {activeEntry.physicalExplanation}
                  </p>
                  {activeEntry.equation && (
                    <div className="rounded bg-[var(--ml-bg-plot)] px-2 py-1.5 font-mono text-[10.5px] text-[var(--ml-text-primary)]">
                      {activeEntry.equation}
                    </div>
                  )}
                </div>
              </details>
            )}
          </article>
        ) : entries.length === 0 ? (
          <div className="py-8 text-center text-[var(--ml-text-muted)]">
            No glossary entries match &ldquo;{query}&rdquo;.
          </div>
        ) : (
          <ul className="divide-y divide-[var(--ml-border-subtle)]">
            {entries.map((entry) => (
              <li key={entry.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(entry.id)}
                  className="flex w-full items-start justify-between gap-2 rounded-lg px-2 py-2.5 text-left hover:bg-[var(--ml-bg-subtle)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-1px] focus-visible:outline-[var(--ml-accent)]"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[var(--ml-text-primary)]">
                      {entry.term}
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-[11px] text-[var(--ml-text-muted)]">
                      {entry.plainDefinition}
                    </p>
                  </div>
                  {entry.symbol && (
                    <span className="shrink-0 font-mono text-[11px] font-semibold text-[var(--ml-accent-text)]">
                      {entry.symbol}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="border-t border-[var(--ml-border-subtle)] px-3.5 py-2 text-[10.5px] text-[var(--ml-text-muted)] shrink-0">
        {entries.length} term{entries.length === 1 ? '' : 's'} · Press Esc to close without losing your analysis.
      </div>
    </aside>
  );
}
