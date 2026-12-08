import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FlaskConical,
  Library,
  Search,
  Sigma,
  X,
} from 'lucide-react';
import { EngineeringLibrarySection } from '../../components/resources/EngineeringLibrarySection';
import { HorizontalCarousel } from '../../components/ui/HorizontalCarousel';
import { MathFormula, MathText } from '../../components/ui/MathFormula';
import { openLabTarget, openLessonTarget, type NavigateFn } from '../../content/resourceNavigation';
import { formulaReferenceItems } from '../../content/resources';
import { scrollIntoViewRespectingMotion } from '../../utils/motion';
import type { FormulaCategory } from '../../types/curriculum';

interface ResourcesViewProps {
  onNavigate: NavigateFn;
}

const FORMULA_CATEGORY_TABS: Array<{ id: 'all' | FormulaCategory; label: string }> = [
  { id: 'all', label: 'All Topics' },
  { id: 'signals', label: 'Signals' },
  { id: 'fourier', label: 'Fourier' },
  { id: 'hilbert', label: 'Hilbert / I-Q' },
  { id: 'amplitude-modulation', label: 'AM' },
  { id: 'angle-modulation', label: 'FM / PM' },
  { id: 'noise', label: 'AWGN & SNR' },
];

const CHAPTER_FILTERS = [
  { id: 'all', label: 'All Chapters' },
  { id: 'dc-ch1', label: 'Ch 1 · Signals & Fourier' },
  { id: 'dc-ch2', label: 'Ch 2 · Amplitude Modulation' },
  { id: 'dc-ch3', label: 'Ch 3 · Angle Modulation' },
  { id: 'dc-ch4', label: 'Ch 4 · AWGN & Noise' },
];

const CATEGORY_LABELS: Record<FormulaCategory, string> = {
  signals: 'Signals',
  fourier: 'Fourier',
  hilbert: 'Hilbert / I-Q',
  'amplitude-modulation': 'AM',
  'angle-modulation': 'FM / PM',
  noise: 'AWGN & SNR',
};

export function ResourcesView({ onNavigate }: ResourcesViewProps) {
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const [formulaCategory, setFormulaCategory] = useState<'all' | FormulaCategory>('all');
  const [formulaChapter, setFormulaChapter] = useState<string>('all');
  const [expandedFormulaIds, setExpandedFormulaIds] = useState<Record<string, boolean>>({});
  const [copiedFormulaKey, setCopiedFormulaKey] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const filteredFormulas = useMemo(() => {
    const q = globalSearchQuery.trim().toLowerCase();
    return formulaReferenceItems.filter((item) => {
      if (formulaCategory !== 'all' && item.category !== formulaCategory) return false;
      if (formulaChapter !== 'all' && item.chapterId !== formulaChapter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.physicalMeaning.toLowerCase().includes(q) ||
        item.notes.toLowerCase().includes(q) ||
        item.plainText.toLowerCase().includes(q) ||
        item.practicalApplication.toLowerCase().includes(q) ||
        item.lessonTarget.label.toLowerCase().includes(q) ||
        item.variables.some(
          (v) =>
            v.symbol.toLowerCase().includes(q) ||
            v.meaning.toLowerCase().includes(q) ||
            (v.unit ?? '').toLowerCase().includes(q)
        )
      );
    });
  }, [globalSearchQuery, formulaCategory, formulaChapter]);

  const handleCopyFormula = async (id: string, mode: 'latex' | 'text', content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      const key = `${id}-${mode}`;
      setCopiedFormulaKey(key);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedFormulaKey((prev) => (prev === key ? null : prev));
        copyTimerRef.current = null;
      }, 1800);
    } catch {
      setCopiedFormulaKey(null);
    }
  };

  const toggleFormulaExpanded = (id: string) => {
    setExpandedFormulaIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const jumpToSection = (sectionDomId: string) => {
    const el = document.getElementById(sectionDomId);
    if (el) {
      scrollIntoViewRespectingMotion(el, 'start');
    }
  };

  return (
    <div className="moged-container py-5 sm:py-10 lg:py-12">
      {/* Header + Unified Search */}
      <header className="ml-feature-band rounded-2xl border p-4 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 sm:gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl min-w-0">
            <div className="ml-kicker flex items-center gap-2">
              <Library className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Reference Hub · Equations &amp; Textbooks</span>
            </div>
            <h1 className="ml-h1 mt-2">
              Resources: Reference Library &amp; Core Equation Sheet
            </h1>
            <p className="ml-body mt-2.5 sm:mt-3 max-w-[65ch]">
              Access curated open-access engineering textbooks and standards alongside verified equations complete with variable units, assumptions, and direct links into lessons and lab simulations.
            </p>
          </div>

          <div className="relative w-full lg:w-[26rem] shrink-0">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-[var(--ml-text-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={globalSearchQuery}
              onChange={(e) => setGlobalSearchQuery(e.target.value)}
              placeholder="Search textbooks, equations, or variables (e.g. Carson, μ, SNR)..."
              aria-label="Search Resources"
              className="ml-input w-full !rounded-xl !bg-[var(--ml-bg-surface)] !pl-11 !pr-11 text-[15px]"
            />
            {globalSearchQuery && (
              <button
                type="button"
                onClick={() => setGlobalSearchQuery('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-1 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-lg text-[var(--ml-text-muted)] hover:text-[var(--ml-text-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Section Quick-Jump Bar (Strictly the 2 main sections) */}
        <nav
          aria-label="Resources sections"
          className="mt-4 sm:mt-6 flex items-center gap-2 sm:gap-3 overflow-x-auto no-scrollbar max-w-full pb-1 sm:pb-0 sm:flex-wrap"
        >
          <button
            type="button"
            onClick={() => jumpToSection('engineering-library-section')}
            className="ml-btn-secondary whitespace-nowrap shrink-0"
          >
            <Library className="h-4 w-4 text-[var(--ml-accent)] shrink-0" aria-hidden="true" />
            <span>Reference Library</span>
          </button>

          <button
            type="button"
            onClick={() => jumpToSection('equation-sheet-section')}
            className="ml-btn-secondary whitespace-nowrap shrink-0"
          >
            <Sigma className="h-4 w-4 text-[var(--ml-accent)] shrink-0" aria-hidden="true" />
            <span>Core Equation Sheet</span>
            <span className="font-mono text-[var(--ml-accent-text)] tabular-nums">
              {filteredFormulas.length}
            </span>
          </button>
        </nav>
      </header>

      {/* SECTION 1: Reference Library */}
      <EngineeringLibrarySection globalSearchQuery={globalSearchQuery} />

      {/* SECTION 2: Core Equation Sheet */}
      <section
        id="equation-sheet-section"
        aria-labelledby="equation-sheet-heading"
        className="mt-8 sm:mt-14 border-t border-[var(--ml-border)] pt-7 sm:pt-10"
      >
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div className="min-w-0">
            <div className="ml-kicker flex items-center gap-2">
              <Sigma className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Section 2 · Core Equation Sheet</span>
            </div>
            <h2 id="equation-sheet-heading" className="ml-h2 mt-1.5">
              Verified Equations, Variables &amp; Engineering Conditions
            </h2>
            <p className="ml-body mt-1.5 sm:mt-2 max-w-3xl">
              Grouped by topic with clear KaTeX typesetting, variable units, applicability conditions, and direct links to matching lessons and live lab simulations.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3 w-full xl:w-auto min-w-0">
            <span className="sr-only" role="status" aria-live="polite">
              {copiedFormulaKey ? 'Formula copied to clipboard.' : ''}
            </span>
            <div
              className="ml-segmented overflow-x-auto no-scrollbar max-w-full sm:flex-wrap"
              role="group"
              aria-label="Filter formulas by topic category"
            >
              {FORMULA_CATEGORY_TABS.map((tab) => {
                const active = formulaCategory === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={active}
                    data-active={active}
                    onClick={() => setFormulaCategory(tab.id)}
                    className="ml-segmented-tab min-h-[44px] sm:min-h-[38px] shrink-0"
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="w-full sm:w-auto">
              <label htmlFor="formula-chapter-filter" className="sr-only">
                Filter formulas by chapter
              </label>
              <select
                id="formula-chapter-filter"
                value={formulaChapter}
                onChange={(e) => setFormulaChapter(e.target.value)}
                className="ml-select w-full sm:w-auto font-medium cursor-pointer"
              >
                {CHAPTER_FILTERS.map((ch) => (
                  <option key={ch.id} value={ch.id} className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">
                    {ch.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="mt-5 sm:mt-8">
          {filteredFormulas.length > 0 ? (
            <HorizontalCarousel
              ariaLabel="Core engineering equations"
              mobileLayout="horizontal-strip"
              recalcKey={`${formulaCategory}-${formulaChapter}-${globalSearchQuery}-${filteredFormulas.length}`}
              hintLabel={`${filteredFormulas.length} Equations`}
            >
              {filteredFormulas.map((item) => {
                const isExpanded = Boolean(expandedFormulaIds[item.id]);
                const copiedLatex = copiedFormulaKey === `${item.id}-latex`;
                const copiedText = copiedFormulaKey === `${item.id}-text`;

                return (
                  <article
                    key={item.id}
                    id={`formula-card-${item.id}`}
                    className="flex flex-col justify-between rounded-2xl border ml-card p-4 sm:p-6 min-w-0 w-[86vw] max-w-[335px] md:w-[430px] lg:w-[465px] xl:w-[500px] shrink-0 snap-start"
                  >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-start justify-between gap-2.5 sm:gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="ml-kicker">
                          {item.lessonTarget.label}
                        </span>
                        <span className="rounded-md bg-[var(--ml-bg-subtle)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--ml-text-muted)]">
                          {CATEGORY_LABELS[item.category]}
                        </span>
                      </div>
                      <h3 className="ml-h3 mt-1.5">
                        {item.title}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleFormulaExpanded(item.id)}
                      aria-expanded={isExpanded}
                      className="ml-btn-secondary !min-h-[44px] sm:!min-h-[40px] !px-3 sm:!px-3.5 !text-xs sm:!text-sm whitespace-nowrap shrink-0"
                    >
                      <span className="hidden md:inline">
                        {isExpanded ? 'Hide Examples & Tips' : 'Examples & Tips'}
                      </span>
                      <span className="md:hidden">
                        {isExpanded ? 'Hide Details' : 'Variables & Example'}
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>

                  {/* Readable Math Display */}
                  <div className="my-3.5 sm:my-5 rounded-xl border ml-plot px-3 py-3 sm:px-4 sm:py-4 min-w-0">
                    <MathFormula latex={item.latex} displayMode />
                  </div>

                  <p className="ml-body-sm">
                    <MathText text={item.physicalMeaning} />
                  </p>

                  {/* Variables & Conditions: Always visible on md+, toggled via card Details button on mobile */}
                  <div className={isExpanded ? 'block' : 'hidden md:block'}>
                    <div className="mt-4">
                      <h4 className="ml-kicker">Variables &amp; Units</h4>
                      <div className="mt-2 divide-y divide-[var(--ml-border-subtle)] rounded-xl border ml-panel">
                        {item.variables.map((v) => (
                          <div
                            key={v.symbol}
                            className="flex flex-wrap items-baseline justify-between gap-2 px-3 py-2 sm:px-4 sm:py-2.5 text-sm sm:text-[15px] min-w-0"
                          >
                            <div className="flex flex-wrap items-baseline gap-2 sm:gap-2.5 min-w-0">
                              <MathFormula latex={v.symbol} className="font-semibold text-[var(--ml-text-primary)]" />
                              <span className="text-[var(--ml-text-body)]">{v.meaning}</span>
                            </div>
                            <span className="font-mono text-xs sm:text-sm text-[var(--ml-accent-text)]">
                              {v.unit || 'dimensionless'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="mt-4 ml-callout-indigo">
                      <h4 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--ml-indigo-text)]">
                        When This Equation Applies
                      </h4>
                      <ul className="mt-1.5 space-y-1 text-sm sm:text-[15px] leading-relaxed text-[var(--ml-text-body)]">
                        {item.assumptions.map((a) => (
                          <li key={a}>• <MathText text={a} /></li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>

                <div className="mt-4 sm:mt-5">
                  {/* Action Row */}
                  <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleCopyFormula(item.id, 'latex', item.latex)}
                      className="ml-btn-secondary !min-h-[44px] sm:!min-h-[40px] !px-3 sm:!px-3.5 !text-xs sm:!text-sm whitespace-nowrap shrink-0"
                    >
                      {copiedLatex ? (
                        <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      ) : (
                        <Copy className="h-4 w-4 text-[var(--ml-text-muted)]" aria-hidden="true" />
                      )}
                      <span>{copiedLatex ? 'Copied LaTeX' : 'Copy LaTeX'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopyFormula(item.id, 'text', item.plainText)}
                      className="ml-btn-secondary !min-h-[44px] sm:!min-h-[40px] !px-3 sm:!px-3.5 !text-xs sm:!text-sm whitespace-nowrap shrink-0"
                    >
                      {copiedText ? (
                        <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      ) : (
                        <Copy className="h-4 w-4 text-[var(--ml-text-muted)]" aria-hidden="true" />
                      )}
                      <span>{copiedText ? 'Copied Text' : 'Copy Text'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openLessonTarget(onNavigate, item.lessonTarget)}
                      className="ml-btn-secondary !min-h-[44px] sm:!min-h-[40px] !px-3 sm:!px-3.5 !text-xs sm:!text-sm text-[var(--ml-accent-text)] whitespace-nowrap shrink-0"
                    >
                      <BookOpen className="h-4 w-4" aria-hidden="true" />
                      <span>Open Lesson</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openLabTarget(onNavigate, item.labTarget, item.id)}
                      className="ml-btn-primary min-h-[44px] sm:min-h-[40px] rounded-xl px-3.5 sm:px-4 py-2 text-xs sm:text-sm whitespace-nowrap shrink-0"
                    >
                      <FlaskConical className="h-4 w-4" aria-hidden="true" />
                      <span>Open in Lab</span>
                    </button>
                  </div>

                  {/* Expanded Worked Example, Practical Use & Mistakes */}
                  {isExpanded && (
                    <div className="ml-reveal mt-5 space-y-4 border-t border-[var(--ml-border-subtle)] pt-4 text-[15px]">
                      <div className="ml-callout-accent">
                        <h4 className="ml-kicker">Practical Engineering Use</h4>
                        <p className="mt-1.5 leading-relaxed text-[var(--ml-text-body)]">
                          {item.practicalApplication}
                        </p>
                      </div>

                      <div className="rounded-xl border ml-panel p-4">
                        <h4 className="ml-kicker">
                          Worked Example · {item.workedExample.title}
                        </h4>
                        <div className="mt-2 text-sm text-[var(--ml-text-muted)]">
                          Given: {item.workedExample.given.join(' · ')}
                        </div>
                        <ol className="mt-2.5 space-y-1.5 leading-relaxed text-[var(--ml-text-secondary)]">
                          {item.workedExample.steps.map((step, idx) => (
                            <li key={step}>
                              <span className="font-mono text-[var(--ml-accent-text)]">{idx + 1}.</span> <MathText text={step} />
                            </li>
                          ))}
                        </ol>
                        <div className="mt-3 inline-block rounded-md bg-emerald-500/15 px-2.5 py-1 font-mono text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                          Result: <MathText text={item.workedExample.finalResult} />
                        </div>
                      </div>

                      <div className="border-t border-[var(--ml-border-subtle)] pt-3.5">
                        <h4 className="font-mono text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                          Common Mistakes &amp; Interpretation Tips
                        </h4>
                        <ul className="mt-2 space-y-1.5 leading-relaxed text-[var(--ml-text-body)]">
                          {item.commonMistakes.map((mistake) => (
                            <li key={mistake}>• <MathText text={mistake} /></li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
            </HorizontalCarousel>
          ) : (
            <div className="rounded-2xl border ml-card p-8 text-center">
              <p className="ml-body text-[var(--ml-text-muted)]">
                No equations match the current category, chapter, and search filters.
              </p>
              <button
                type="button"
                onClick={() => {
                  setFormulaCategory('all');
                  setFormulaChapter('all');
                  setGlobalSearchQuery('');
                }}
                className="ml-btn-secondary mt-4 text-[var(--ml-accent-text)]"
              >
                Reset equation filters
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
