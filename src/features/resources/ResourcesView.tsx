import { useMemo, useState } from 'react';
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
import { MathFormula, MathText } from '../../components/ui/MathFormula';
import { openLabTarget, openLessonTarget, type NavigateFn } from '../../content/resourceNavigation';
import { formulaReferenceItems } from '../../content/resources';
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
      window.setTimeout(() => {
        setCopiedFormulaKey((prev) => (prev === key ? null : prev));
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
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="moged-container py-5 sm:py-10 lg:py-12">
      {/* Header + Unified Search */}
      <header className="border-b border-slate-200 dark:border-slate-800 pb-5 sm:pb-8">
        <div className="flex flex-col gap-4 sm:gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl min-w-0">
            <h1 className="font-display text-[24px] sm:text-[38px] lg:text-[42px] leading-tight font-bold tracking-tight text-slate-900 dark:text-white">
              Resources: Reference Library &amp; Core Equation Sheet
            </h1>
            <p className="mt-2 sm:mt-3 text-[15px] sm:text-[18px] leading-relaxed text-slate-600 dark:text-slate-300">
              Access curated open-access engineering textbooks and standards alongside verified equations complete with variable units, assumptions, and direct links into lessons and lab simulations.
            </p>
          </div>

          <div className="relative w-full lg:w-[26rem] shrink-0">
            <Search
              className="pointer-events-none absolute top-1/2 left-4 h-4.5 w-4.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={globalSearchQuery}
              onChange={(e) => setGlobalSearchQuery(e.target.value)}
              placeholder="Search textbooks, equations, or variables (e.g. Carson, μ, SNR)..."
              aria-label="Search Resources"
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white shadow-2xs dark:shadow-none py-2.5 pr-11 pl-11 text-[15px] text-slate-900 placeholder:text-slate-400 focus:border-cyan-600 dark:border-slate-700 dark:bg-[#0b1120] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-cyan-500 focus:outline-none"
            />
            {globalSearchQuery && (
              <button
                type="button"
                onClick={() => setGlobalSearchQuery('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-1 -translate-y-1/2 flex h-[40px] w-[40px] items-center justify-center rounded text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Section Quick-Jump Bar (Strictly the 2 main sections) */}
        <nav
          aria-label="Resources sections"
          className="mt-4 sm:mt-6 flex items-center gap-2 sm:gap-3 overflow-x-auto no-scrollbar max-w-full pb-1 sm:pb-0 sm:flex-wrap text-sm sm:text-[15px]"
        >
          <button
            type="button"
            onClick={() => jumpToSection('engineering-library-section')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white shadow-2xs dark:shadow-none px-4 py-2 font-medium text-slate-700 transition-colors hover:border-cyan-600/50 hover:text-slate-900 dark:border-slate-800 dark:bg-[#0b1120] dark:text-slate-200 dark:hover:border-cyan-500/50 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Library className="h-4 w-4 text-cyan-700 dark:text-cyan-400 shrink-0" aria-hidden="true" />
            <span>Reference Library</span>
          </button>

          <button
            type="button"
            onClick={() => jumpToSection('equation-sheet-section')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white shadow-2xs dark:shadow-none px-4 py-2 font-medium text-slate-700 transition-colors hover:border-cyan-600/50 hover:text-slate-900 dark:border-slate-800 dark:bg-[#0b1120] dark:text-slate-200 dark:hover:border-cyan-500/50 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sigma className="h-4 w-4 text-cyan-700 dark:text-cyan-400 shrink-0" aria-hidden="true" />
            <span>Core Equation Sheet</span>
            <span className="font-mono text-cyan-700 dark:text-cyan-400 tabular-nums">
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
        className="mt-8 sm:mt-14 border-t border-slate-200 dark:border-slate-800 pt-7 sm:pt-10"
      >
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs sm:text-[15px] font-medium text-cyan-700 dark:text-cyan-400">
              <Sigma className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
              <span>Section 2 · Core Equation Sheet</span>
            </div>
            <h2 id="equation-sheet-heading" className="mt-1.5 font-display text-xl sm:text-[32px] font-bold tracking-tight text-slate-900 dark:text-white">
              Verified Equations, Variables &amp; Engineering Conditions
            </h2>
            <p className="mt-1.5 sm:mt-2 max-w-3xl text-sm sm:text-[17px] leading-relaxed text-slate-600 dark:text-slate-300">
              Grouped by topic with clear KaTeX typesetting, variable units, applicability conditions, and direct links to matching lessons and live lab simulations.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3 w-full xl:w-auto min-w-0">
            <div
              className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full rounded-xl border border-slate-200 bg-slate-100 dark:border-transparent dark:bg-slate-900 p-1.5 sm:flex-wrap"
              role="group"
              aria-label="Filter formulas by topic category"
            >
              {FORMULA_CATEGORY_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFormulaCategory(tab.id)}
                  className={`min-h-[44px] sm:min-h-[38px] rounded-lg px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    formulaCategory === tab.id
                      ? 'bg-cyan-700 text-white dark:bg-cyan-500 dark:text-slate-950 font-semibold'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="w-full sm:w-auto">
              <label htmlFor="formula-chapter-filter" className="sr-only">
                Filter formulas by chapter
              </label>
              <select
                id="formula-chapter-filter"
                value={formulaChapter}
                onChange={(e) => setFormulaChapter(e.target.value)}
                className="min-h-[44px] w-full sm:w-auto rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm sm:text-[15px] font-medium text-slate-800 focus:border-cyan-600 dark:border-slate-700 dark:bg-[#0b1120] dark:text-slate-200 dark:focus:border-cyan-500 focus:outline-none cursor-pointer"
              >
                {CHAPTER_FILTERS.map((ch) => (
                  <option key={ch.id} value={ch.id} className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">
                    {ch.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="mt-5 sm:mt-8 grid gap-4 sm:gap-6 lg:grid-cols-2">
          {filteredFormulas.map((item) => {
            const isExpanded = Boolean(expandedFormulaIds[item.id]);
            const copiedLatex = copiedFormulaKey === `${item.id}-latex`;
            const copiedText = copiedFormulaKey === `${item.id}-text`;

            return (
              <article
                key={item.id}
                id={`formula-card-${item.id}`}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] p-4 sm:p-7 min-w-0"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-start justify-between gap-2.5 sm:gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                        <span className="font-mono font-medium text-cyan-700 dark:text-cyan-400">
                          {item.lessonTarget.label}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{CATEGORY_LABELS[item.category]}</span>
                      </div>
                      <h3 className="mt-1 sm:mt-1.5 font-display text-lg sm:text-xl font-semibold text-slate-900 dark:text-white">
                        {item.title}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleFormulaExpanded(item.id)}
                      aria-expanded={isExpanded}
                      className="inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 sm:px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 hover:border-slate-400 hover:text-slate-900 dark:border-slate-700 dark:bg-[#070b16] dark:text-slate-200 dark:hover:border-slate-600 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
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
                  <div className="my-3.5 sm:my-5 rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800/80 dark:bg-[#060913] px-3 py-3 sm:px-4 sm:py-4 min-w-0">
                    <MathFormula latex={item.latex} displayMode />
                  </div>

                  <p className="text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-200">
                    <MathText text={item.physicalMeaning} />
                  </p>

                  {/* Variables & Conditions: Always visible on md+, toggled via card Details button on mobile */}
                  <div className={isExpanded ? 'block' : 'hidden md:block'}>
                    <div className="mt-4">
                      <h4 className="text-sm font-semibold text-cyan-800 dark:text-cyan-300">Variables &amp; Units</h4>
                      <div className="mt-2 divide-y divide-slate-200 dark:divide-slate-800/80 rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#070b16]">
                        {item.variables.map((v) => (
                          <div
                            key={v.symbol}
                            className="flex flex-wrap items-baseline justify-between gap-2 px-3 py-2 sm:px-4 sm:py-2.5 text-sm sm:text-[15px] min-w-0"
                          >
                            <div className="flex flex-wrap items-baseline gap-2 sm:gap-2.5 min-w-0">
                              <MathFormula latex={v.symbol} className="font-semibold text-slate-900 dark:text-white" />
                              <span className="text-slate-600 dark:text-slate-300">{v.meaning}</span>
                            </div>
                            <span className="font-mono text-xs sm:text-sm text-cyan-700 dark:text-cyan-400">
                              {v.unit || 'dimensionless'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#070b16] p-3.5 sm:p-4">
                      <h4 className="text-sm font-semibold text-slate-900 dark:text-white">When This Equation Applies</h4>
                      <ul className="mt-2 space-y-1.5 text-sm sm:text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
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
                      className="inline-flex min-h-[44px] sm:min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 sm:px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:bg-[#070b16] dark:text-slate-200 dark:hover:border-slate-600 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {copiedLatex ? (
                        <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      ) : (
                        <Copy className="h-4 w-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                      )}
                      <span>{copiedLatex ? 'Copied LaTeX' : 'Copy LaTeX'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopyFormula(item.id, 'text', item.plainText)}
                      className="inline-flex min-h-[44px] sm:min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 sm:px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:bg-[#070b16] dark:text-slate-200 dark:hover:border-slate-600 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {copiedText ? (
                        <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      ) : (
                        <Copy className="h-4 w-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                      )}
                      <span>{copiedText ? 'Copied Text' : 'Copy Text'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openLessonTarget(onNavigate, item.lessonTarget)}
                      className="inline-flex min-h-[44px] sm:min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 sm:px-3.5 py-2 text-xs sm:text-sm font-medium text-cyan-700 hover:border-cyan-600/60 dark:border-slate-700 dark:bg-slate-900 dark:text-cyan-300 dark:hover:border-cyan-500/60 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <BookOpen className="h-4 w-4" aria-hidden="true" />
                      <span>Open Lesson</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openLabTarget(onNavigate, item.labTarget, item.id)}
                      className="inline-flex min-h-[44px] sm:min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-cyan-700 px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-cyan-800 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <FlaskConical className="h-4 w-4" aria-hidden="true" />
                      <span>Open in Lab</span>
                    </button>
                  </div>

                  {/* Expanded Worked Example, Practical Use & Mistakes */}
                  {isExpanded && (
                    <div className="mt-5 space-y-4 border-t border-slate-200 dark:border-slate-800 pt-4 text-[15px]">
                      <div className="rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#070b16] p-4">
                        <h4 className="font-semibold text-slate-900 dark:text-white">Practical Engineering Use</h4>
                        <p className="mt-1.5 leading-relaxed text-slate-600 dark:text-slate-300">
                          {item.practicalApplication}
                        </p>
                      </div>

                      <div className="rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#070b16] p-4">
                        <h4 className="font-semibold text-cyan-800 dark:text-cyan-300">
                          Worked Example · {item.workedExample.title}
                        </h4>
                        <div className="mt-2 text-slate-500 dark:text-slate-400">
                          Given: {item.workedExample.given.join(' · ')}
                        </div>
                        <ol className="mt-2.5 space-y-1.5 leading-relaxed text-slate-700 dark:text-slate-200">
                          {item.workedExample.steps.map((step, idx) => (
                            <li key={step}>
                              <span className="font-mono text-cyan-700 dark:text-cyan-400">{idx + 1}.</span> <MathText text={step} />
                            </li>
                          ))}
                        </ol>
                        <div className="mt-2.5 font-semibold text-emerald-700 dark:text-emerald-400">
                          Result: <MathText text={item.workedExample.finalResult} />
                        </div>
                      </div>

                      <div className="rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#070b16] p-4">
                        <h4 className="font-semibold text-amber-800 dark:text-amber-300">
                          Common Mistakes &amp; Interpretation Tips
                        </h4>
                        <ul className="mt-2 space-y-1.5 leading-relaxed text-slate-600 dark:text-slate-300">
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

          {filteredFormulas.length === 0 && (
            <div className="col-span-full rounded-2xl border border-slate-200 bg-white shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] p-8 text-center">
              <p className="text-base text-slate-500 dark:text-slate-400">
                No equations match the current category, chapter, and search filters.
              </p>
              <button
                type="button"
                onClick={() => {
                  setFormulaCategory('all');
                  setFormulaChapter('all');
                  setGlobalSearchQuery('');
                }}
                className="mt-4 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm font-medium text-cyan-700 hover:border-cyan-600/60 dark:border-slate-700 dark:bg-[#070b16] dark:text-cyan-300 dark:hover:border-cyan-500/60 cursor-pointer"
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
