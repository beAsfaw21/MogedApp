import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FlaskConical,
  Search,
  Sliders,
  X,
} from 'lucide-react';
import { EngineeringLibrarySection } from '../../components/resources/EngineeringLibrarySection';
import { FormulaExplorerSection } from '../../components/resources/FormulaExplorerSection';
import { RelatedResourcesFooter } from '../../components/resources/RelatedResourcesFooter';
import { MathFormula } from '../../components/ui/MathFormula';
import { openLabTarget, openLessonTarget, type NavigateFn } from '../../content/resourceNavigation';
import { formulaReferenceItems, glossaryTerms } from '../../content/resources';
import type { FormulaCategory, GlossaryCategory } from '../../types/curriculum';

interface ResourcesViewProps {
  onNavigate: NavigateFn;
}

const FORMULA_CATEGORY_TABS: Array<{ id: 'all' | FormulaCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'signals', label: 'Signals' },
  { id: 'fourier', label: 'Fourier' },
  { id: 'hilbert', label: 'Hilbert / I-Q' },
  { id: 'amplitude-modulation', label: 'AM' },
  { id: 'angle-modulation', label: 'FM / PM' },
  { id: 'noise', label: 'AWGN & SNR' },
];

const GLOSSARY_CATEGORY_TABS: Array<{ id: 'all' | GlossaryCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'signals', label: 'Signals' },
  { id: 'fourier', label: 'Fourier' },
  { id: 'hilbert', label: 'Hilbert / I-Q' },
  { id: 'amplitude-modulation', label: 'AM' },
  { id: 'angle-modulation', label: 'FM / PM' },
  { id: 'noise', label: 'AWGN & SNR' },
  { id: 'digital-systems', label: 'Digital Systems' },
];

const CHAPTER_FILTERS = [
  { id: 'all', label: 'All Chapters' },
  { id: 'dc-ch1', label: 'Ch 1 · Signals & Fourier' },
  { id: 'dc-ch2', label: 'Ch 2 · Amplitude Modulation' },
  { id: 'dc-ch3', label: 'Ch 3 · Angle Modulation' },
  { id: 'dc-ch4', label: 'Ch 4 · AWGN & Noise' },
];

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

const CATEGORY_LABELS: Record<GlossaryCategory, string> = {
  signals: 'Signals',
  fourier: 'Fourier',
  hilbert: 'Hilbert / I-Q',
  'amplitude-modulation': 'AM',
  'angle-modulation': 'FM / PM',
  noise: 'AWGN & SNR',
  'digital-systems': 'Digital Systems',
};

export function ResourcesView({ onNavigate }: ResourcesViewProps) {
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const [formulaCategory, setFormulaCategory] = useState<'all' | FormulaCategory>('all');
  const [formulaChapter, setFormulaChapter] = useState<string>('all');
  const [expandedFormulaIds, setExpandedFormulaIds] = useState<Record<string, boolean>>({});
  const [copiedFormulaKey, setCopiedFormulaKey] = useState<string | null>(null);

  const [glossaryCategory, setGlossaryCategory] = useState<'all' | GlossaryCategory>('all');
  const [selectedLetter, setSelectedLetter] = useState<string>('ALL');
  const [expandedGlossaryIds, setExpandedGlossaryIds] = useState<Record<string, boolean>>({});
  const [highlightedGlossaryId, setHighlightedGlossaryId] = useState<string | null>(null);
  const [pendingScrollGlossaryId, setPendingScrollGlossaryId] = useState<string | null>(null);

  const [selectedExplorerFormulaId, setSelectedExplorerFormulaId] = useState<string>('fr-6');
  const highlightTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (highlightTimeoutRef.current !== null) {
        window.clearTimeout(highlightTimeoutRef.current);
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

  const glossaryMatchesWithoutLetter = useMemo(() => {
    const q = globalSearchQuery.trim().toLowerCase();
    return glossaryTerms.filter((g) => {
      if (glossaryCategory !== 'all' && g.category !== glossaryCategory) return false;
      if (!q) return true;
      return (
        g.term.toLowerCase().includes(q) ||
        (g.abbreviation?.toLowerCase().includes(q) ?? false) ||
        (g.symbol?.toLowerCase().includes(q) ?? false) ||
        g.definition.toLowerCase().includes(q) ||
        g.whyItMatters.toLowerCase().includes(q) ||
        g.lessonTarget.label.toLowerCase().includes(q)
      );
    });
  }, [globalSearchQuery, glossaryCategory]);

  const availableLetters = useMemo(() => {
    const set = new Set<string>();
    for (const g of glossaryMatchesWithoutLetter) {
      const first = g.term.charAt(0).toUpperCase();
      if (first >= 'A' && first <= 'Z') {
        set.add(first);
      }
    }
    return set;
  }, [glossaryMatchesWithoutLetter]);

  const filteredGlossary = useMemo(() => {
    const base =
      selectedLetter === 'ALL'
        ? glossaryMatchesWithoutLetter
        : glossaryMatchesWithoutLetter.filter(
            (g) => g.term.charAt(0).toUpperCase() === selectedLetter
          );
    return [...base].sort((a, b) => a.term.localeCompare(b.term));
  }, [glossaryMatchesWithoutLetter, selectedLetter]);

  useEffect(() => {
    if (!pendingScrollGlossaryId) return;
    const timer = window.setTimeout(() => {
      const el = document.getElementById(`glossary-card-${pendingScrollGlossaryId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      setPendingScrollGlossaryId(null);
    }, 60);
    return () => window.clearTimeout(timer);
  }, [pendingScrollGlossaryId, filteredGlossary]);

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

  const toggleGlossaryExpanded = (id: string) => {
    setExpandedGlossaryIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleExploreFormula = (formulaId: string) => {
    setSelectedExplorerFormulaId(formulaId);
    const el = document.getElementById('formula-explorer-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleFocusGlossaryTerm = (termId: string) => {
    setGlossaryCategory('all');
    setSelectedLetter('ALL');
    setGlobalSearchQuery('');
    setExpandedGlossaryIds((prev) => ({ ...prev, [termId]: true }));
    setHighlightedGlossaryId(termId);
    setPendingScrollGlossaryId(termId);

    if (highlightTimeoutRef.current !== null) {
      window.clearTimeout(highlightTimeoutRef.current);
    }
    highlightTimeoutRef.current = window.setTimeout(() => {
      setHighlightedGlossaryId(null);
    }, 2600);
  };

  const jumpToSection = (sectionDomId: string) => {
    const el = document.getElementById(sectionDomId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Knowledge Hub Header + Unified Search */}
      <header className="border-b border-slate-800 pb-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Engineering Knowledge Hub
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-300 sm:text-base">
              Verified equations, communications engineering terminology, interactive parameter calculators, and direct links into every chapter lesson and calibrated laboratory experiment.
            </p>
          </div>

          <div className="relative w-full lg:w-96 shrink-0">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={globalSearchQuery}
              onChange={(e) => setGlobalSearchQuery(e.target.value)}
              placeholder="Search formulas, variables, terms (e.g. Carson, μ, QAM)..."
              aria-label="Search Knowledge Hub"
              className="w-full rounded-lg border border-slate-700 bg-[#0b1120] py-2.5 pr-9 pl-10 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
            />
            {globalSearchQuery && (
              <button
                type="button"
                onClick={() => setGlobalSearchQuery('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Section Quick-Jump Bar */}
        <nav
          aria-label="Knowledge Hub sections"
          className="mt-6 flex flex-wrap items-center gap-2 text-xs"
        >
          <button
            type="button"
            onClick={() => jumpToSection('equation-sheet-section')}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-[#0b1120] px-3.5 py-2 font-medium text-slate-200 transition-colors hover:border-cyan-500/50 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Core Equation Sheet</span>
            <span className="font-mono text-cyan-400 tabular-nums">
              {filteredFormulas.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => jumpToSection('terminology-glossary-section')}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-[#0b1120] px-3.5 py-2 font-medium text-slate-200 transition-colors hover:border-cyan-500/50 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Terminology Glossary</span>
            <span className="font-mono text-cyan-400 tabular-nums">
              {filteredGlossary.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => jumpToSection('formula-explorer-section')}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-[#0b1120] px-3.5 py-2 font-medium text-slate-200 transition-colors hover:border-cyan-500/50 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sliders className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
            <span>Formula Explorer</span>
          </button>

          <button
            type="button"
            onClick={() => jumpToSection('engineering-library-section')}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-[#0b1120] px-3.5 py-2 font-medium text-slate-200 transition-colors hover:border-cyan-500/50 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Reference Library</span>
          </button>
        </nav>
      </header>

      {/* SECTION 1: Core Equation Sheet */}
      <section id="equation-sheet-section" aria-labelledby="equation-sheet-heading" className="mt-10">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <h2 id="equation-sheet-heading" className="font-display text-2xl font-bold text-white">
              Core Equation Sheet
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Inspect variable units, validity conditions, worked numerical checks, and jump straight to the matching chapter derivation or calibrated simulation.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-900 p-1"
              role="group"
              aria-label="Filter formulas by topic category"
            >
              {FORMULA_CATEGORY_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFormulaCategory(tab.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    formulaCategory === tab.id
                      ? 'bg-cyan-500 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div>
              <label htmlFor="formula-chapter-filter" className="sr-only">
                Filter formulas by chapter
              </label>
              <select
                id="formula-chapter-filter"
                value={formulaChapter}
                onChange={(e) => setFormulaChapter(e.target.value)}
                className="rounded-lg border border-slate-700 bg-[#0b1120] px-3 py-2 text-xs font-medium text-slate-200 focus:border-cyan-500 focus:outline-none cursor-pointer"
              >
                {CHAPTER_FILTERS.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    {ch.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          {filteredFormulas.map((item) => {
            const isExpanded = Boolean(expandedFormulaIds[item.id]);
            const copiedLatex = copiedFormulaKey === `${item.id}-latex`;
            const copiedText = copiedFormulaKey === `${item.id}-text`;

            return (
              <article
                key={item.id}
                id={`formula-card-${item.id}`}
                className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0b1120] p-5 sm:p-6"
              >
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                        <span className="font-mono text-cyan-400">{item.lessonTarget.label}</span>
                        <span aria-hidden="true">·</span>
                        <span>{CATEGORY_LABELS[item.category]}</span>
                      </div>
                      <h3 className="mt-1 font-display text-lg font-semibold text-white">
                        {item.title}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleFormulaExpanded(item.id)}
                      aria-expanded={isExpanded}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-[#070b16] px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:border-slate-600 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>{isExpanded ? 'Hide Details' : 'Details'}</span>
                      {isExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>

                  <div className="my-4 overflow-x-auto rounded-lg border border-slate-800/80 bg-[#060913] px-4 py-3.5">
                    <MathFormula latex={item.latex} displayMode />
                  </div>

                  <p className="text-xs leading-relaxed text-slate-300">{item.physicalMeaning}</p>
                </div>

                <div className="mt-4">
                  {/* Action Row */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyFormula(item.id, 'latex', item.latex)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#070b16] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-600 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {copiedLatex ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                      )}
                      <span>{copiedLatex ? 'Copied LaTeX' : 'Copy LaTeX'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopyFormula(item.id, 'text', item.plainText)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#070b16] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-600 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {copiedText ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                      )}
                      <span>{copiedText ? 'Copied Text' : 'Copy Text'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleExploreFormula(item.id)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#070b16] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500/60 hover:text-cyan-200 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Sliders className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
                      <span>Explore</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openLessonTarget(onNavigate, item.lessonTarget)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-cyan-300 hover:border-cyan-500/60 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Open Lesson</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openLabTarget(onNavigate, item.labTarget, item.id)}
                      className="inline-flex items-center gap-1.5 rounded-md bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Open in Laboratory</span>
                    </button>
                  </div>

                  {/* Expanded Breakdown */}
                  {isExpanded && (
                    <div className="mt-5 space-y-4 border-t border-slate-800 pt-4 text-xs">
                      {/* Variables */}
                      <div>
                        <h4 className="font-semibold text-cyan-300">Variables &amp; Units</h4>
                        <div className="mt-2 divide-y divide-slate-800/80 rounded-lg border border-slate-800 bg-[#070b16]">
                          {item.variables.map((v) => (
                            <div
                              key={v.symbol}
                              className="flex flex-wrap items-baseline justify-between gap-2 px-3.5 py-2"
                            >
                              <div className="flex items-baseline gap-2">
                                <MathFormula latex={v.symbol} className="font-semibold text-white" />
                                <span className="text-slate-300">{v.meaning}</span>
                              </div>
                              <span className="font-mono text-[11px] text-cyan-400">
                                {v.unit || 'dimensionless'}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Assumptions & Practical Application */}
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="rounded-lg border border-slate-800 bg-[#070b16] p-3.5">
                          <h4 className="font-semibold text-white">Assumptions &amp; Conditions</h4>
                          <ul className="mt-1.5 space-y-1 leading-relaxed text-slate-400">
                            {item.assumptions.map((a) => (
                              <li key={a}>• {a}</li>
                            ))}
                          </ul>
                        </div>

                        <div className="rounded-lg border border-slate-800 bg-[#070b16] p-3.5">
                          <h4 className="font-semibold text-white">Practical Application</h4>
                          <p className="mt-1.5 leading-relaxed text-slate-300">
                            {item.practicalApplication}
                          </p>
                        </div>
                      </div>

                      {/* Worked Example */}
                      <div className="rounded-lg border border-slate-800 bg-[#070b16] p-3.5">
                        <h4 className="font-semibold text-cyan-300">
                          Worked Example · {item.workedExample.title}
                        </h4>
                        <div className="mt-1.5 text-slate-400">
                          Given: {item.workedExample.given.join(' · ')}
                        </div>
                        <ol className="mt-2 space-y-1 leading-relaxed text-slate-300">
                          {item.workedExample.steps.map((step, idx) => (
                            <li key={step}>
                              <span className="font-mono text-cyan-400">{idx + 1}.</span> {step}
                            </li>
                          ))}
                        </ol>
                        <div className="mt-2 font-semibold text-emerald-400">
                          Result: {item.workedExample.finalResult}
                        </div>
                      </div>

                      {/* Common Mistakes */}
                      <div className="rounded-lg border border-slate-800 bg-[#070b16] p-3.5">
                        <h4 className="font-semibold text-amber-300">
                          Common Mistakes &amp; Interpretation Tips
                        </h4>
                        <ul className="mt-1.5 space-y-1 leading-relaxed text-slate-300">
                          {item.commonMistakes.map((mistake) => (
                            <li key={mistake}>• {mistake}</li>
                          ))}
                        </ul>
                      </div>

                      <RelatedResourcesFooter
                        sourceResourceId={item.id}
                        lessonTarget={item.lessonTarget}
                        labTarget={item.labTarget}
                        related={item.related}
                        onNavigate={onNavigate}
                        onSelectFormula={handleExploreFormula}
                        onSelectGlossaryTerm={handleFocusGlossaryTerm}
                      />
                    </div>
                  )}
                </div>
              </article>
            );
          })}

          {filteredFormulas.length === 0 && (
            <div className="col-span-full rounded-xl border border-slate-800 bg-[#0b1120] p-8 text-center">
              <p className="text-sm text-slate-400">
                No equations match the current category, chapter, and search filters.
              </p>
              <button
                type="button"
                onClick={() => {
                  setFormulaCategory('all');
                  setFormulaChapter('all');
                  setGlobalSearchQuery('');
                }}
                className="mt-3 rounded-lg border border-slate-700 bg-[#070b16] px-3.5 py-2 text-xs font-medium text-cyan-300 hover:border-cyan-500/60 cursor-pointer"
              >
                Reset equation filters
              </button>
            </div>
          )}
        </div>
      </section>

      {/* SECTION 2: Engineering Terminology Glossary */}
      <section
        id="terminology-glossary-section"
        aria-labelledby="terminology-glossary-heading"
        className="mt-14 border-t border-slate-800 pt-10"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2
              id="terminology-glossary-heading"
              className="font-display text-2xl font-bold text-white"
            >
              Engineering Terminology Glossary
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              {glossaryTerms.length} communications concepts cross-referenced with mathematical models, chapter lessons, and laboratory setups.
            </p>
          </div>

          <div
            className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-900 p-1"
            role="group"
            aria-label="Filter glossary by category"
          >
            {GLOSSARY_CATEGORY_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setGlossaryCategory(tab.id);
                  setSelectedLetter('ALL');
                }}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  glossaryCategory === tab.id
                    ? 'bg-cyan-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Alphabetical A-Z Index */}
        <div
          className="mt-5 flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-[#0b1120] p-2"
          role="group"
          aria-label="Filter glossary alphabetically"
        >
          <button
            type="button"
            onClick={() => setSelectedLetter('ALL')}
            className={`rounded px-2.5 py-1 text-xs font-mono font-medium transition-colors cursor-pointer ${
              selectedLetter === 'ALL'
                ? 'bg-cyan-500 text-slate-950 font-semibold'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            All
          </button>
          {ALPHABET.map((letter) => {
            const hasTerms = availableLetters.has(letter);
            const active = selectedLetter === letter;
            return (
              <button
                key={letter}
                type="button"
                disabled={!hasTerms}
                onClick={() => setSelectedLetter(letter)}
                className={`rounded px-2 py-1 text-xs font-mono transition-colors ${
                  active
                    ? 'bg-cyan-500 text-slate-950 font-semibold cursor-pointer'
                    : hasTerms
                      ? 'text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer'
                      : 'text-slate-700 cursor-not-allowed'
                }`}
              >
                {letter}
              </button>
            );
          })}
        </div>

        {/* Glossary Cards Grid */}
        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredGlossary.map((g) => {
            const isExpanded = Boolean(expandedGlossaryIds[g.id]);
            const isHighlighted = highlightedGlossaryId === g.id;
            const relatedTerms = (g.relatedTermIds ?? [])
              .map((tid) => glossaryTerms.find((item) => item.id === tid))
              .filter((item): item is NonNullable<typeof item> => Boolean(item));

            return (
              <article
                key={g.id}
                id={`glossary-card-${g.id}`}
                className={`flex flex-col justify-between rounded-xl border bg-[#0b1120] p-5 transition-all ${
                  isHighlighted
                    ? 'border-cyan-400 ring-2 ring-cyan-400/50'
                    : 'border-slate-800 hover:border-slate-700'
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                    <span className="font-mono text-cyan-400">{g.lessonTarget.label}</span>
                    <span>{CATEGORY_LABELS[g.category]}</span>
                  </div>

                  <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-display text-base font-semibold text-white">
                      {g.term}
                      {g.abbreviation && (
                        <span className="ml-1.5 font-mono text-xs font-normal text-cyan-300">
                          ({g.abbreviation})
                        </span>
                      )}
                    </h3>
                    {g.symbol && (
                      <span className="text-xs text-cyan-400">
                        <MathFormula latex={g.symbol} />
                      </span>
                    )}
                  </div>

                  <p className="mt-2.5 text-xs leading-relaxed text-slate-300">{g.definition}</p>

                  {g.formulaLatex && (
                    <div className="mt-3 overflow-x-auto rounded-lg border border-slate-800/80 bg-[#060913] px-3 py-2">
                      <MathFormula latex={g.formulaLatex} />
                    </div>
                  )}
                </div>

                <div className="mt-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openLessonTarget(onNavigate, g.lessonTarget)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-cyan-300 hover:border-cyan-500/60 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Open Lesson</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openLabTarget(onNavigate, g.labTarget, g.id)}
                      className="inline-flex items-center gap-1.5 rounded-md bg-cyan-500 px-2.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Open in Laboratory</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleGlossaryExpanded(g.id)}
                      aria-expanded={isExpanded}
                      className="ml-auto inline-flex items-center gap-1 rounded-md border border-slate-700 bg-[#070b16] px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:border-slate-600 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>{isExpanded ? 'Less' : 'Context'}</span>
                      {isExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="mt-4 space-y-3 border-t border-slate-800 pt-3.5 text-xs">
                      <div className="rounded-lg border border-slate-800 bg-[#070b16] p-3">
                        <div className="font-semibold text-white">Why It Matters</div>
                        <p className="mt-1 leading-relaxed text-slate-300">{g.whyItMatters}</p>
                      </div>

                      {relatedTerms.length > 0 && (
                        <div>
                          <div className="text-[11px] font-semibold text-slate-400">
                            Related Terminology
                          </div>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {relatedTerms.map((rt) => (
                              <button
                                key={rt.id}
                                type="button"
                                onClick={() => handleFocusGlossaryTerm(rt.id)}
                                className="rounded border border-slate-700 bg-[#070b16] px-2 py-1 text-[11px] text-cyan-300 hover:border-cyan-500/60 hover:text-cyan-200 cursor-pointer"
                              >
                                {rt.abbreviation ? `${rt.term} (${rt.abbreviation})` : rt.term}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <RelatedResourcesFooter
                        sourceResourceId={g.id}
                        lessonTarget={g.lessonTarget}
                        labTarget={g.labTarget}
                        related={g.related}
                        onNavigate={onNavigate}
                        onSelectFormula={handleExploreFormula}
                        onSelectGlossaryTerm={handleFocusGlossaryTerm}
                      />
                    </div>
                  )}
                </div>
              </article>
            );
          })}

          {filteredGlossary.length === 0 && (
            <div className="col-span-full rounded-xl border border-slate-800 bg-[#0b1120] p-8 text-center">
              <p className="text-sm text-slate-400">
                No glossary terms match the current category, letter, or search query.
              </p>
              <button
                type="button"
                onClick={() => {
                  setGlossaryCategory('all');
                  setSelectedLetter('ALL');
                  setGlobalSearchQuery('');
                }}
                className="mt-3 rounded-lg border border-slate-700 bg-[#070b16] px-3.5 py-2 text-xs font-medium text-cyan-300 hover:border-cyan-500/60 cursor-pointer"
              >
                Reset glossary filters
              </button>
            </div>
          )}
        </div>
      </section>

      {/* SECTION 3: Interactive Formula Explorer */}
      <FormulaExplorerSection
        selectedFormulaId={selectedExplorerFormulaId}
        onSelectFormula={setSelectedExplorerFormulaId}
        onSelectGlossaryTerm={handleFocusGlossaryTerm}
        onNavigate={onNavigate}
      />

      {/* SECTION 4: Engineering Reference Library */}
      <EngineeringLibrarySection globalSearchQuery={globalSearchQuery} />
    </div>
  );
}
