import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Calculator,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  FlaskConical,
  GitCompare,
  Library,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { MathFormula } from '../../components/ui/MathFormula';
import {
  EXTERNAL_RESOURCE_CATEGORIES,
  FORMULA_CATEGORY_OPTIONS,
  GLOSSARY_CATEGORY_OPTIONS,
  GLOSSARY_SORTED,
  externalEngineeringResources,
  formulaReferenceItems,
  getFormulaById,
  getGlossaryTermById,
  getRelatedResourcesForFormula,
  getRelatedResourcesForGlossary,
} from '../../content/resources';
import type {
  ExternalResourceCategory,
  FormulaReferenceItem,
  GlossaryCategory,
  GlossaryTerm,
} from '../../types/curriculum';
import {
  navigateToLabFromResource,
  navigateToLesson,
  navigateToResourceItem,
  navigateToTradeoff,
  type AppNavigateFn,
  type ResourceHubTab,
} from '../../utils/navigation';
import { FormulaExplorerPanel } from './FormulaExplorerPanel';

interface ResourcesViewProps {
  onNavigate?: AppNavigateFn;
  activeTab?: ResourceHubTab;
  selectedFormulaId?: string;
  selectedGlossaryId?: string;
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

const CHAPTER_FILTERS = [
  { id: 'all', label: 'All Chapters' },
  { id: 'dc-ch1', label: 'Ch. 1: Signals & Fourier' },
  { id: 'dc-ch2', label: 'Ch. 2: Amplitude Mod' },
  { id: 'dc-ch3', label: 'Ch. 3: Angle Mod (FM/PM)' },
  { id: 'dc-ch4', label: 'Ch. 4: Noise & SNR' },
];

export function ResourcesView({
  onNavigate,
  activeTab = 'equations',
  selectedFormulaId,
  selectedGlossaryId,
}: ResourcesViewProps) {
  const [hubTab, setHubTab] = useState<ResourceHubTab>(activeTab);
  const [searchQuery, setSearchQuery] = useState('');

  // Formula filters & expansion state
  const [formulaCategory, setFormulaCategory] = useState<
    'all' | FormulaReferenceItem['category']
  >('all');
  const [formulaChapter, setFormulaChapter] = useState<string>('all');
  const [expandedFormulaIds, setExpandedFormulaIds] = useState<Record<string, boolean>>({
    'fr-4': true,
    'fr-6': true,
  });
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Explorer selection
  const [explorerFormulaId, setExplorerFormulaId] = useState<string>(
    selectedFormulaId && getFormulaById(selectedFormulaId)
      ? selectedFormulaId
      : formulaReferenceItems[0].id
  );

  // Glossary filters & highlight state
  const [glossaryCategory, setGlossaryCategory] = useState<'all' | GlossaryCategory>('all');
  const [glossaryLetter, setGlossaryLetter] = useState<string>('ALL');
  const [highlightedGlossaryId, setHighlightedGlossaryId] = useState<string | null>(null);

  // Reference Library filter
  const [libraryCategory, setLibraryCategory] = useState<'all' | ExternalResourceCategory>('all');

  useEffect(() => {
    setHubTab(activeTab);
  }, [activeTab]);

  useEffect(() => {
    if (selectedFormulaId && getFormulaById(selectedFormulaId)) {
      setExplorerFormulaId(selectedFormulaId);
      setHubTab('explorer');
    }
  }, [selectedFormulaId]);

  useEffect(() => {
    if (!selectedGlossaryId || !getGlossaryTermById(selectedGlossaryId)) return;
    setHubTab('glossary');
    setGlossaryCategory('all');
    setGlossaryLetter('ALL');
    setSearchQuery('');

    let clearTimer: ReturnType<typeof setTimeout> | undefined;
    const scrollTimer = setTimeout(() => {
      const el = document.getElementById(`glossary-card-${selectedGlossaryId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setHighlightedGlossaryId(selectedGlossaryId);
        clearTimer = setTimeout(() => {
          setHighlightedGlossaryId((cur) => (cur === selectedGlossaryId ? null : cur));
        }, 2800);
      }
    }, 80);

    return () => {
      clearTimeout(scrollTimer);
      if (clearTimer) clearTimeout(clearTimer);
    };
  }, [selectedGlossaryId]);

  const switchHubTab = (tab: ResourceHubTab) => {
    setHubTab(tab);
    if (onNavigate) {
      navigateToResourceItem(onNavigate, {
        resourceTab: tab,
        formulaId: tab === 'explorer' ? explorerFormulaId : undefined,
      });
    }
  };

  const openFormulaInExplorer = (id: string) => {
    setExplorerFormulaId(id);
    setHubTab('explorer');
    if (onNavigate) {
      navigateToResourceItem(onNavigate, {
        resourceTab: 'explorer',
        formulaId: id,
      });
    }
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const focusGlossaryTerm = (termId: string) => {
    if (!getGlossaryTermById(termId)) return;
    setHubTab('glossary');
    setGlossaryCategory('all');
    setGlossaryLetter('ALL');
    setSearchQuery('');
    if (onNavigate) {
      navigateToResourceItem(onNavigate, {
        resourceTab: 'glossary',
        glossaryId: termId,
      });
    }
    setTimeout(() => {
      const el = document.getElementById(`glossary-card-${termId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setHighlightedGlossaryId(termId);
        setTimeout(() => {
          setHighlightedGlossaryId((cur) => (cur === termId ? null : cur));
        }, 2600);
      }
    }, 90);
  };

  const handleCopyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 1800);
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredFormulas = useMemo(() => {
    return formulaReferenceItems.filter((f) => {
      if (formulaCategory !== 'all' && f.category !== formulaCategory) return false;
      if (formulaChapter !== 'all' && f.chapterId !== formulaChapter) return false;
      if (!normalizedQuery) return true;
      const haystack = [
        f.title,
        f.notes,
        f.physicalMeaning,
        f.practicalApplication,
        f.chapterReferenceLabel,
        f.lessonLabel,
        ...f.variables.map((v) => `${v.symbol} ${v.meaning} ${v.unit}`),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [formulaCategory, formulaChapter, normalizedQuery]);

  const availableGlossaryLetters = useMemo(() => {
    const set = new Set<string>();
    for (const term of GLOSSARY_SORTED) {
      if (glossaryCategory !== 'all' && term.category !== glossaryCategory) continue;
      set.add(term.term.charAt(0).toUpperCase());
    }
    return set;
  }, [glossaryCategory]);

  const filteredGlossary = useMemo(() => {
    return GLOSSARY_SORTED.filter((g) => {
      if (glossaryCategory !== 'all' && g.category !== glossaryCategory) return false;
      if (
        glossaryLetter !== 'ALL' &&
        g.term.charAt(0).toUpperCase() !== glossaryLetter
      ) {
        return false;
      }
      if (!normalizedQuery) return true;
      const haystack = [
        g.term,
        g.abbreviation ?? '',
        g.symbol ?? '',
        g.definition,
        g.whyItMatters,
        g.lessonLabel,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [glossaryCategory, glossaryLetter, normalizedQuery]);

  const filteredLibrary = useMemo(() => {
    return externalEngineeringResources.filter((r) => {
      if (libraryCategory !== 'all' && r.category !== libraryCategory) return false;
      if (!normalizedQuery) return true;
      const haystack = [r.title, r.sourceAttribution, r.description, r.category]
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [libraryCategory, normalizedQuery]);

  const activeExplorerFormula = useMemo(
    () => getFormulaById(explorerFormulaId) ?? formulaReferenceItems[0],
    [explorerFormulaId]
  );

  const toggleFormulaExpanded = (id: string) => {
    setExpandedFormulaIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const allShownExpanded =
    filteredFormulas.length > 0 &&
    filteredFormulas.every((f) => Boolean(expandedFormulaIds[f.id]));

  const toggleExpandAllFormulas = () => {
    const nextVal = !allShownExpanded;
    const nextState: Record<string, boolean> = { ...expandedFormulaIds };
    for (const f of filteredFormulas) {
      nextState[f.id] = nextVal;
    }
    setExpandedFormulaIds(nextState);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      {/* 1. Page Introduction + Hub Overview */}
      <header className="rounded-2xl border border-slate-800 bg-[#0b1120] p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 font-mono text-[14px] text-cyan-400">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>Communications Engineering Study Hub</span>
            </div>
            <h1 className="mt-2 moged-page-title text-white">
              Formulas, Calculators &amp; Engineering Glossary
            </h1>
            <p className="mt-3 moged-lead text-slate-300">
              Browse key formulas, test real numbers with interactive calculators, look up engineering terms from A to Z, and jump straight into matching lessons and labs.
            </p>
          </div>

          {/* Search Bar */}
          <div className="w-full lg:w-96 shrink-0">
            <label htmlFor="hub-global-search" className="sr-only">
              Search formulas, variables, concepts, glossary, or references
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="hub-global-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search formulas, symbols, or terms (e.g. Carson, β, QAM)..."
                className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-[#070b16] py-2.5 pr-9 pl-10 text-[15px] text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search query"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1.5 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[14px] text-slate-400">
              <span>{formulaReferenceItems.length} Equations</span>
              <span>·</span>
              <span>{GLOSSARY_SORTED.length} Terms</span>
              <span>·</span>
              <span>{externalEngineeringResources.length} Open References</span>
            </div>
          </div>
        </div>

        {/* 2. Quick Section Navigation */}
        <nav
          aria-label="Knowledge Hub sections"
          className="mt-6 flex flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-[#070b16] p-2"
        >
          {(
            [
              {
                id: 'equations',
                label: 'Core Equation Sheet',
                icon: BookOpen,
                count: normalizedQuery ? filteredFormulas.length : formulaReferenceItems.length,
              },
              {
                id: 'explorer',
                label: 'Interactive Calculators',
                icon: Calculator,
                count: null,
              },
              {
                id: 'glossary',
                label: 'Engineering Glossary',
                icon: Sparkles,
                count: normalizedQuery ? filteredGlossary.length : GLOSSARY_SORTED.length,
              },
              {
                id: 'library',
                label: 'Reference Library',
                icon: Library,
                count: normalizedQuery
                  ? filteredLibrary.length
                  : externalEngineeringResources.length,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = hubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => switchHubTab(tab.id)}
                className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg px-4 py-2 text-[15px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-cyan-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{tab.label}</span>
                {tab.count !== null && (
                  <span
                    className={`rounded px-2 py-0.5 font-mono text-[13px] ${
                      active ? 'bg-slate-950/20 text-slate-950' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </header>

      {/* SECTION 1: CORE EQUATION SHEET */}
      {hubTab === 'equations' && (
        <section aria-labelledby="heading-equations" className="space-y-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 id="heading-equations" className="moged-section-title text-white">
                Core Equation Sheet
              </h2>
              <p className="mt-1 moged-support text-slate-400">
                Open any card to see symbol meanings, units, worked examples, and links to lessons or simulations.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <label htmlFor="formula-chapter-filter" className="sr-only">
                Filter formulas by chapter
              </label>
              <select
                id="formula-chapter-filter"
                value={formulaChapter}
                onChange={(e) => setFormulaChapter(e.target.value)}
                className="min-h-[40px] rounded-lg border border-slate-700 bg-[#0b1120] px-3.5 py-2 text-[14px] text-slate-200 focus:border-cyan-500 focus:outline-none cursor-pointer"
              >
                {CHAPTER_FILTERS.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    {ch.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={toggleExpandAllFormulas}
                className="min-h-[40px] rounded-lg border border-slate-700 bg-[#0b1120] px-4 py-2 text-[14px] font-medium text-slate-200 hover:border-slate-600 cursor-pointer"
              >
                {allShownExpanded ? 'Collapse All' : 'Expand All'}
              </button>
            </div>
          </div>

          {/* Preserved 7 Formula Category Tabs */}
          <div
            role="tablist"
            aria-label="Formula categories"
            className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-900 p-1.5 w-fit max-w-full"
          >
            {FORMULA_CATEGORY_OPTIONS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={formulaCategory === tab.id}
                onClick={() => setFormulaCategory(tab.id)}
                className={`min-h-[38px] rounded-md px-3.5 py-1.5 text-[14px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  formulaCategory === tab.id
                    ? 'bg-cyan-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {filteredFormulas.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#0b1120] p-10 text-center space-y-4">
              <p className="moged-body text-slate-300">
                No formulas match your current filters or search text.
              </p>
              <button
                type="button"
                onClick={() => {
                  setFormulaCategory('all');
                  setFormulaChapter('all');
                  setSearchQuery('');
                }}
                className="min-h-[42px] rounded-lg bg-cyan-500 px-5 py-2 moged-control font-semibold text-slate-950 hover:bg-cyan-400 cursor-pointer"
              >
                Show All Formulas
              </button>
            </div>
          ) : (
            <div className="grid gap-5">
              {filteredFormulas.map((item) => (
                <FormulaCard
                  key={item.id}
                  item={item}
                  expanded={Boolean(expandedFormulaIds[item.id])}
                  copiedKey={copiedKey}
                  onToggleExpand={() => toggleFormulaExpanded(item.id)}
                  onCopy={handleCopyText}
                  onExplore={() => openFormulaInExplorer(item.id)}
                  onSelectGlossaryTerm={focusGlossaryTerm}
                  onNavigate={onNavigate}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* SECTION 2: INTERACTIVE FORMULA EXPLORER */}
      {hubTab === 'explorer' && (
        <section aria-labelledby="heading-explorer" className="space-y-4">
          <div>
            <h2 id="heading-explorer" className="moged-section-title text-white">
              Interactive Formula Calculators
            </h2>
            <p className="mt-1 moged-support text-slate-400">
              Move the sliders to calculate real engineering answers, read practical tips, and launch matching lessons or labs.
            </p>
          </div>

          <FormulaExplorerPanel
            formula={activeExplorerFormula}
            allFormulas={formulaReferenceItems}
            onSelectFormula={(id) => openFormulaInExplorer(id)}
            onSelectGlossaryTerm={focusGlossaryTerm}
            onNavigate={onNavigate}
          />
        </section>
      )}

      {/* SECTION 3: ENGINEERING TERMINOLOGY GLOSSARY */}
      {hubTab === 'glossary' && (
        <section aria-labelledby="heading-glossary" className="space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 id="heading-glossary" className="moged-section-title text-white">
                Engineering Terminology Glossary
              </h2>
              <p className="mt-1 moged-support text-slate-400">
                Showing {filteredGlossary.length} of {GLOSSARY_SORTED.length} plain-English terms with equations, lessons, and lab links.
              </p>
            </div>
          </div>

          {/* Glossary Category Filter */}
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-900 p-1.5 w-fit max-w-full">
            {GLOSSARY_CATEGORY_OPTIONS.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setGlossaryCategory(cat.id);
                  setGlossaryLetter('ALL');
                }}
                className={`min-h-[38px] rounded-md px-3.5 py-1.5 text-[14px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  glossaryCategory === cat.id
                    ? 'bg-cyan-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Alphabetical Quick Navigation */}
          <div
            aria-label="Alphabetical glossary filter"
            className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0b1120] p-2.5"
          >
            <button
              type="button"
              onClick={() => setGlossaryLetter('ALL')}
              className={`min-h-[34px] rounded px-3 py-1 font-mono text-[14px] font-medium cursor-pointer ${
                glossaryLetter === 'ALL'
                  ? 'bg-cyan-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              All
            </button>
            {ALPHABET.map((letter) => {
              const hasTerms = availableGlossaryLetters.has(letter);
              const active = glossaryLetter === letter;
              return (
                <button
                  key={letter}
                  type="button"
                  disabled={!hasTerms}
                  onClick={() => setGlossaryLetter(letter)}
                  className={`h-8 w-8 rounded font-mono text-[14px] transition-colors ${
                    active
                      ? 'bg-cyan-500 text-slate-950 font-semibold cursor-pointer'
                      : hasTerms
                      ? 'text-slate-200 hover:bg-slate-800 cursor-pointer'
                      : 'text-slate-600 cursor-not-allowed'
                  }`}
                >
                  {letter}
                </button>
              );
            })}
          </div>

          {filteredGlossary.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#0b1120] p-10 text-center space-y-4">
              <p className="moged-body text-slate-300">
                No glossary terms match your active filters or search text.
              </p>
              <button
                type="button"
                onClick={() => {
                  setGlossaryCategory('all');
                  setGlossaryLetter('ALL');
                  setSearchQuery('');
                }}
                className="min-h-[42px] rounded-lg bg-cyan-500 px-5 py-2 moged-control font-semibold text-slate-950 hover:bg-cyan-400 cursor-pointer"
              >
                Show All Glossary Terms
              </button>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredGlossary.map((term) => (
                <GlossaryCard
                  key={term.id}
                  term={term}
                  isHighlighted={highlightedGlossaryId === term.id}
                  onSelectRelatedTerm={focusGlossaryTerm}
                  onExploreFormula={openFormulaInExplorer}
                  onNavigate={onNavigate}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* SECTION 4: ENGINEERING REFERENCE LIBRARY */}
      {hubTab === 'library' && (
        <section aria-labelledby="heading-library" className="space-y-5">
          <div>
            <h2 id="heading-library" className="moged-section-title text-white">
              Engineering Reference Library
            </h2>
            <p className="mt-1 moged-support text-slate-400">
              Trusted free textbooks, university course notes, international wireless standards, and math handbooks.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-900 p-1.5 w-fit max-w-full">
            {EXTERNAL_RESOURCE_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setLibraryCategory(cat.id)}
                className={`min-h-[38px] rounded-md px-3.5 py-1.5 text-[14px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  libraryCategory === cat.id
                    ? 'bg-cyan-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {filteredLibrary.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#0b1120] p-10 text-center space-y-4">
              <p className="moged-body text-slate-300">
                No external references match your current search.
              </p>
              <button
                type="button"
                onClick={() => {
                  setLibraryCategory('all');
                  setSearchQuery('');
                }}
                className="min-h-[42px] rounded-lg bg-cyan-500 px-5 py-2 moged-control font-semibold text-slate-950 hover:bg-cyan-400 cursor-pointer"
              >
                Reset Reference Filter
              </button>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredLibrary.map((ref) => (
                <article
                  key={ref.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0b1120] p-5"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 moged-support">
                      <span className="font-mono text-cyan-400">{ref.sourceAttribution}</span>
                      <span className="rounded border border-slate-700 bg-[#070b16] px-2.5 py-0.5 text-[13px] text-slate-300 uppercase">
                        {ref.category.replace('-', ' ')}
                      </span>
                    </div>
                    <h3 className="mt-2 moged-card-title text-white">
                      {ref.title}
                    </h3>
                    <p className="mt-2 moged-body text-slate-300">
                      {ref.description}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-3">
                    <div className="flex flex-wrap gap-1.5">
                      {ref.relatedChapterIds.map((chId) => (
                        <button
                          key={chId}
                          type="button"
                          onClick={() =>
                            onNavigate?.('chapter-detail', { chapterId: chId })
                          }
                          className="rounded border border-slate-700 bg-[#070b16] px-2.5 py-1 font-mono text-[13px] text-slate-300 hover:border-cyan-500/50 hover:text-cyan-300 cursor-pointer"
                        >
                          {chId.replace('dc-', '').toUpperCase()}
                        </button>
                      ))}
                    </div>

                    <a
                      href={ref.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3.5 py-1.5 text-[14px] font-medium text-cyan-200 hover:bg-cyan-500/20"
                    >
                      <span>Open Resource</span>
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    </a>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

interface FormulaCardProps {
  item: FormulaReferenceItem;
  expanded: boolean;
  copiedKey: string | null;
  onToggleExpand: () => void;
  onCopy: (key: string, text: string) => void;
  onExplore: () => void;
  onSelectGlossaryTerm: (id: string) => void;
  onNavigate?: AppNavigateFn;
}

function FormulaCard({
  item,
  expanded,
  copiedKey,
  onToggleExpand,
  onCopy,
  onExplore,
  onSelectGlossaryTerm,
  onNavigate,
}: FormulaCardProps) {
  const related = useMemo(() => getRelatedResourcesForFormula(item), [item]);
  const latexCopied = copiedKey === `${item.id}-latex`;
  const textCopied = copiedKey === `${item.id}-text`;

  return (
    <article className="rounded-xl border border-slate-800 bg-[#0b1120] p-5 sm:p-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 moged-support">
            <span className="font-mono text-cyan-400">{item.chapterReferenceLabel}</span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className="text-slate-400">{item.lessonLabel}</span>
          </div>
          <h3 className="mt-1 moged-card-title text-white">{item.title}</h3>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onCopy(`${item.id}-latex`, item.latex)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-slate-700 bg-[#070b16] px-3 py-1.5 text-[13px] text-slate-200 hover:border-slate-600 cursor-pointer"
          >
            {latexCopied ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            )}
            <span>{latexCopied ? 'Copied LaTeX' : 'Copy LaTeX'}</span>
          </button>
          <button
            type="button"
            onClick={() => onCopy(`${item.id}-text`, item.plainTextFormula)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-slate-700 bg-[#070b16] px-3 py-1.5 text-[13px] text-slate-200 hover:border-slate-600 cursor-pointer"
          >
            {textCopied ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            )}
            <span>{textCopied ? 'Copied Text' : 'Copy Text'}</span>
          </button>
          <button
            type="button"
            onClick={onExplore}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-[13px] font-medium text-cyan-200 hover:bg-cyan-500/20 cursor-pointer"
          >
            <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Calculate</span>
          </button>
          {onNavigate && (
            <>
              <button
                type="button"
                onClick={() =>
                  navigateToLesson(onNavigate, {
                    chapterId: item.chapterId,
                    topicId: item.topicId,
                    sectionId: item.sectionId,
                  })
                }
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-[13px] font-medium text-slate-100 hover:border-cyan-500/50 cursor-pointer"
              >
                <BookOpen className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
                <span>Open Lesson</span>
              </button>
              <button
                type="button"
                onClick={() => navigateToLabFromResource(onNavigate, item.id, item.labLaunch)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-cyan-500 px-3.5 py-1.5 text-[13px] font-semibold text-slate-950 hover:bg-cyan-400 cursor-pointer"
              >
                <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Open in Lab</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* KaTeX Expression */}
      <div className="moged-math-box my-4">
        <MathFormula latex={item.latex} displayMode ariaLabel={item.title} />
      </div>

      <p className="moged-body text-slate-200">
        <span className="font-semibold text-cyan-300">What it means: </span>
        {item.physicalMeaning}
      </p>

      {/* Compact Variable Strip + Expand Toggle */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-x-4 gap-y-1.5 moged-support text-slate-300">
          {item.variables.map((v) => (
            <span key={v.symbol}>
              <MathFormula latex={v.symbol} className="text-white" /> ({v.unit})
            </span>
          ))}
        </div>

        <button
          type="button"
          onClick={onToggleExpand}
          aria-expanded={expanded}
          className="inline-flex min-h-[36px] items-center gap-1.5 text-[14px] font-medium text-cyan-300 hover:text-cyan-200 cursor-pointer shrink-0"
        >
          <span>{expanded ? 'Hide Details & Example' : 'Show Symbols, Rules & Example'}</span>
          {expanded ? (
            <ChevronUp className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Expanded Details */}
      {expanded && (
        <div className="mt-5 space-y-4 border-t border-slate-800 pt-5">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-slate-800 bg-[#070b16] p-4 space-y-4">
              <div>
                <h4 className="moged-control font-semibold text-cyan-300">
                  Symbols &amp; Units
                </h4>
                <ul className="mt-2.5 space-y-2 moged-support text-slate-200">
                  {item.variables.map((v) => (
                    <li key={v.symbol} className="flex items-start justify-between gap-2">
                      <span>
                        <MathFormula latex={v.symbol} className="text-white" /> — {v.meaning}
                      </span>
                      <span className="font-mono text-[13px] text-slate-400 shrink-0">
                        {v.unit}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="border-t border-slate-800 pt-3">
                <h4 className="moged-control font-semibold text-white">When This Formula Applies</h4>
                <ul className="mt-2 space-y-1.5 moged-support text-slate-300">
                  {item.assumptions.map((a) => (
                    <li key={a}>• {a}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="rounded-lg border border-slate-800 bg-[#070b16] p-4 space-y-4">
              <div>
                <h4 className="moged-control font-semibold text-white">Where Engineers Use It</h4>
                <p className="mt-1.5 moged-support text-slate-300">
                  {item.practicalApplication}
                </p>
              </div>

              <div className="border-t border-slate-800 pt-3">
                <h4 className="moged-control font-semibold text-emerald-300">Worked Example</h4>
                <p className="mt-1.5 moged-support text-slate-200">{item.workedExample.problem}</p>
                <ol className="mt-2 space-y-1.5 moged-support text-slate-300">
                  {item.workedExample.steps.map((s, idx) => (
                    <li key={s}>
                      <span className="font-mono text-cyan-400">{idx + 1}. </span>
                      {s}
                    </li>
                  ))}
                </ol>
                <div className="mt-2.5 font-mono text-[14px] font-semibold text-emerald-400">
                  Answer: {item.workedExample.result}
                </div>
              </div>

              <div className="border-t border-slate-800 pt-3">
                <h4 className="moged-control font-semibold text-amber-300">
                  Common Mistakes &amp; Study Tips
                </h4>
                <ul className="mt-1.5 space-y-1.5 moged-support text-slate-300">
                  {item.commonMistakes.map((m) => (
                    <li key={m}>• {m}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Related Resources Strip */}
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-800 bg-[#070b16] px-4 py-3 moged-support">
            <span className="font-medium text-slate-400">Related Topics:</span>
            {related.glossary.map((gt) => (
              <button
                key={gt.id}
                type="button"
                onClick={() => onSelectGlossaryTerm(gt.id)}
                className="rounded border border-slate-700 bg-[#0b1120] px-2.5 py-1 text-[13px] text-slate-200 hover:border-cyan-500/50 hover:text-cyan-200 cursor-pointer"
              >
                {gt.term}
              </button>
            ))}
            {onNavigate &&
              related.tradeoffs.map((cmp) => (
                <button
                  key={cmp.id}
                  type="button"
                  onClick={() => navigateToTradeoff(onNavigate, cmp.id)}
                  className="inline-flex items-center gap-1.5 rounded border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[13px] text-emerald-300 hover:border-emerald-400 cursor-pointer"
                >
                  <GitCompare className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{cmp.title}</span>
                </button>
              ))}
          </div>
        </div>
      )}
    </article>
  );
}

interface GlossaryCardProps {
  term: GlossaryTerm;
  isHighlighted: boolean;
  onSelectRelatedTerm: (id: string) => void;
  onExploreFormula: (id: string) => void;
  onNavigate?: AppNavigateFn;
}

function GlossaryCard({
  term,
  isHighlighted,
  onSelectRelatedTerm,
  onExploreFormula,
  onNavigate,
}: GlossaryCardProps) {
  const related = useMemo(() => getRelatedResourcesForGlossary(term), [term]);

  return (
    <article
      id={`glossary-card-${term.id}`}
      className={`scroll-mt-24 flex flex-col justify-between rounded-xl border p-5 transition-all duration-500 ${
        isHighlighted
          ? 'border-cyan-400 bg-cyan-500/10 ring-2 ring-cyan-400/60'
          : 'border-slate-800 bg-[#0b1120]'
      }`}
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex flex-wrap items-baseline gap-2">
            <h3 className="moged-card-title text-white">{term.term}</h3>
            {term.abbreviation && (
              <span className="rounded border border-slate-700 bg-[#070b16] px-2 py-0.5 font-mono text-[13px] text-slate-300">
                {term.abbreviation}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 font-mono text-[13px]">
            {term.symbol && <span className="text-cyan-300">{term.symbol}</span>}
            <span className="text-slate-400 uppercase">
              {term.chapterId.replace('dc-', '')}
            </span>
          </div>
        </div>

        <p className="moged-body text-slate-200">{term.definition}</p>

        {term.formulaLatex && (
          <div className="moged-math-box">
            <MathFormula latex={term.formulaLatex} displayMode />
          </div>
        )}

        <p className="moged-support text-slate-300">
          <span className="font-semibold text-cyan-300">Why it matters: </span>
          {term.whyItMatters}
        </p>

        {/* Related Terms & Connected Formulas / Tradeoffs */}
        {(related.terms.length > 0 || related.formulas.length > 0 || related.tradeoffs.length > 0) && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[13px]">
            <span className="text-slate-400 mr-1">Related:</span>
            {related.terms.map((rt) => (
              <button
                key={rt.id}
                type="button"
                onClick={() => onSelectRelatedTerm(rt.id)}
                className="rounded border border-slate-700 bg-[#070b16] px-2.5 py-1 text-slate-200 hover:border-cyan-500/50 hover:text-cyan-200 cursor-pointer"
              >
                {rt.term}
              </button>
            ))}
            {related.formulas.map((rf) => (
              <button
                key={rf.id}
                type="button"
                onClick={() => onExploreFormula(rf.id)}
                className="inline-flex items-center gap-1 rounded border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-cyan-200 hover:bg-cyan-500/20 cursor-pointer"
              >
                <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{rf.title}</span>
              </button>
            ))}
            {onNavigate &&
              related.tradeoffs.map((cmp) => (
                <button
                  key={cmp.id}
                  type="button"
                  onClick={() => navigateToTradeoff(onNavigate, cmp.id)}
                  className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-emerald-300 hover:border-emerald-400 cursor-pointer"
                >
                  <GitCompare className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Compare</span>
                </button>
              ))}
          </div>
        )}
      </div>

      {/* Lesson & Lab Direct Action Footer */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3">
        <span className="text-[13px] text-slate-400">{term.lessonLabel}</span>

        {onNavigate && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                navigateToLesson(onNavigate, {
                  chapterId: term.chapterId,
                  topicId: term.topicId,
                  sectionId: term.sectionId,
                })
              }
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-[13px] font-medium text-slate-200 hover:border-cyan-500/50 cursor-pointer"
            >
              <BookOpen className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
              <span>Open Lesson</span>
            </button>
            <button
              type="button"
              onClick={() =>
                navigateToLabFromResource(onNavigate, term.id, term.labLaunch)
              }
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-cyan-500 px-3 py-1.5 text-[13px] font-semibold text-slate-950 hover:bg-cyan-400 cursor-pointer"
            >
              <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Open in Lab</span>
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
