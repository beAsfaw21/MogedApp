import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Copy,
  ExternalLink,
  FileCode2,
  FlaskConical,
  Library,
  RotateCcw,
  Scale,
  Search,
  Sigma,
  X,
  XCircle,
} from 'lucide-react';
import type { AppRoute } from '../components/layout/Navbar';
import { RealMediaTradeoffPanel } from '../components/media/RealMediaTradeoffPanel';
import { TradeoffComparisonModule } from '../components/tradeoffs/TradeoffComparisonModule';
import { MathFormula, MathText } from '../components/ui/MathFormula';
import {
  EXTERNAL_LIBRARY_CATEGORIES,
  externalLibraryResources,
} from '../content/externalLibrary';
import { getAllChapters } from '../content/registry/curriculumRegistry';
import {
  openLabTarget,
  openLessonTarget,
  type NavigateFn,
} from '../content/resourceNavigation';
import { formulaReferenceItems } from '../content/resources';
import {
  getAllTradeoffs,
  getTradeoffById,
} from '../content/tradeoffs/tradeoffRegistry';
import type { SharedUploadedMediaState } from '../features/media-lab/MediaLabView';
import type {
  AssessmentQuestion,
  ExternalLibraryCategory,
  FormulaCategory,
} from '../types/curriculum';

interface MobileMoreViewProps {
  moreHubOpen: boolean;
  activeRoute: AppRoute;
  initialTradeoffId?: string;
  sharedMedia?: SharedUploadedMediaState;
  onSetMoreHubOpen: (open: boolean) => void;
  onNavigate: NavigateFn;
}

const HUB_ITEMS: Array<{
  route: 'resources' | 'tradeoffs' | 'assessments' | 'architecture';
  title: string;
  subtitle: string;
  icon: typeof Library;
}> = [
  {
    route: 'resources',
    title: 'Resources & Equation Sheet',
    subtitle: 'Open textbooks, standards & KaTeX formulas with variables',
    icon: Sigma,
  },
  {
    route: 'tradeoffs',
    title: 'Engineering Trade-off Lab',
    subtitle: 'Compare AM, FM, SSB & real-media DSP side by side',
    icon: Scale,
  },
  {
    route: 'assessments',
    title: 'Chapter Assessments',
    subtitle: 'Conceptual & numerical quizzes with instant feedback',
    icon: ClipboardCheck,
  },
  {
    route: 'architecture',
    title: 'Architecture & Platform Guide',
    subtitle: 'Curriculum expansion, AI boundary & free-tier setup',
    icon: FileCode2,
  },
];

const ROUTE_TITLES: Record<string, string> = {
  resources: 'Resources & Equations',
  tradeoffs: 'Trade-off Lab',
  assessments: 'Chapter Quizzes',
  architecture: 'Architecture Docs',
};

export function MobileMoreView({
  moreHubOpen,
  activeRoute,
  initialTradeoffId,
  sharedMedia,
  onSetMoreHubOpen,
  onNavigate,
}: MobileMoreViewProps) {
  const showHub =
    moreHubOpen ||
    (activeRoute !== 'resources' &&
      activeRoute !== 'tradeoffs' &&
      activeRoute !== 'assessments' &&
      activeRoute !== 'architecture');

  if (showHub) {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="font-display text-[26px] font-bold leading-[1.18] tracking-tight text-white">
            More Tools &amp; References
          </h1>
          <p className="mt-1.5 text-base leading-relaxed text-slate-300">
            Formulas, engineering comparisons, chapter quizzes, and docs.
          </p>
        </div>

        <div className="space-y-3">
          {HUB_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => {
                  onSetMoreHubOpen(false);
                  onNavigate(item.route);
                }}
                className="flex min-h-[76px] w-full items-center gap-3.5 rounded-2xl border border-slate-800 bg-[#0b1120] p-4 text-left transition-colors hover:border-cyan-500/50 cursor-pointer"
              >
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[18px] font-bold leading-snug text-white">
                    {item.title}
                  </div>
                  <div className="mt-1 text-[15px] leading-snug text-slate-300">
                    {item.subtitle}
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Sub-route Header with Back Button & Unclipped H1 */}
      <div className="space-y-2">
        <button
          type="button"
          onClick={() => onSetMoreHubOpen(true)}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0b1120] px-3.5 text-sm font-semibold text-cyan-300 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>More Tools</span>
        </button>

        <h1 className="font-display text-[26px] font-bold leading-[1.18] tracking-tight text-white">
          {ROUTE_TITLES[activeRoute] ?? 'Tools'}
        </h1>
      </div>

      {activeRoute === 'resources' && <MobileResourcesPanel onNavigate={onNavigate} />}
      {activeRoute === 'tradeoffs' && (
        <MobileTradeoffsPanel
          initialTradeoffId={initialTradeoffId}
          sharedMedia={sharedMedia}
          onNavigate={onNavigate}
        />
      )}
      {activeRoute === 'assessments' && <MobileAssessmentsPanel />}
      {activeRoute === 'architecture' && (
        <MobileArchitecturePanel onNavigate={onNavigate} />
      )}
    </div>
  );
}

const FORMULA_CATEGORIES: Array<{ id: 'all' | FormulaCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'signals', label: 'Signals' },
  { id: 'fourier', label: 'Fourier' },
  { id: 'hilbert', label: 'Hilbert / I-Q' },
  { id: 'amplitude-modulation', label: 'AM' },
  { id: 'angle-modulation', label: 'FM / PM' },
  { id: 'noise', label: 'AWGN & SNR' },
];

function MobileResourcesPanel({ onNavigate }: { onNavigate: NavigateFn }) {
  const [sectionTab, setSectionTab] = useState<'equations' | 'library'>('equations');
  const [searchQuery, setSearchQuery] = useState('');
  const [formulaCategory, setFormulaCategory] = useState<'all' | FormulaCategory>('all');
  const [libraryCategory, setLibraryCategory] = useState<'all' | ExternalLibraryCategory>(
    'all'
  );
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const filteredFormulas = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return formulaReferenceItems.filter((item) => {
      if (formulaCategory !== 'all' && item.category !== formulaCategory) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.physicalMeaning.toLowerCase().includes(q) ||
        item.plainText.toLowerCase().includes(q) ||
        item.variables.some(
          (v) =>
            v.symbol.toLowerCase().includes(q) || v.meaning.toLowerCase().includes(q)
        )
      );
    });
  }, [searchQuery, formulaCategory]);

  const filteredLibrary = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return externalLibraryResources.filter((item) => {
      if (libraryCategory !== 'all' && item.category !== libraryCategory) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.source.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.topics.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [searchQuery, libraryCategory]);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(id);
      window.setTimeout(() => setCopiedKey((curr) => (curr === id ? null : curr)), 1600);
    } catch {
      setCopiedKey(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Search Bar */}
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search equations, variables, books..."
          aria-label="Search resources"
          className="min-h-[46px] w-full rounded-xl border border-slate-700 bg-[#0b1120] py-2 pr-10 pl-10 text-base text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Clear search"
            className="absolute top-1/2 right-1 -translate-y-1/2 flex h-10 w-10 items-center justify-center text-slate-400 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Section Switcher */}
      <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-800 bg-[#0b1120] p-1">
        <button
          type="button"
          onClick={() => setSectionTab('equations')}
          className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg text-sm font-semibold cursor-pointer ${
            sectionTab === 'equations'
              ? 'bg-cyan-500 text-slate-950'
              : 'text-slate-300'
          }`}
        >
          <Sigma className="h-4 w-4" aria-hidden="true" />
          <span>Equations ({filteredFormulas.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSectionTab('library')}
          className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg text-sm font-semibold cursor-pointer ${
            sectionTab === 'library'
              ? 'bg-cyan-500 text-slate-950'
              : 'text-slate-300'
          }`}
        >
          <Library className="h-4 w-4" aria-hidden="true" />
          <span>Library ({filteredLibrary.length})</span>
        </button>
      </div>

      {sectionTab === 'equations' ? (
        <>
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {FORMULA_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setFormulaCategory(cat.id)}
                className={`min-h-[42px] rounded-xl border px-3.5 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  formulaCategory === cat.id
                    ? 'border-cyan-500 bg-cyan-500/15 text-cyan-300'
                    : 'border-slate-800 bg-[#0b1120] text-slate-300'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="space-y-3.5">
            {filteredFormulas.map((item) => {
              const expanded = Boolean(expandedIds[item.id]);
              const copied = copiedKey === item.id;
              return (
                <article
                  key={item.id}
                  className="min-w-0 rounded-2xl border border-slate-800 bg-[#0b1120] p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-mono text-sm text-cyan-400">
                        {item.lessonTarget.label}
                      </div>
                      <h2 className="mt-1 font-display text-[19px] font-bold leading-snug text-white">
                        {item.title}
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(item.id, item.latex)}
                      aria-label={`Copy LaTeX for ${item.title}`}
                      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-800 bg-[#070b16] text-slate-300 cursor-pointer"
                    >
                      {copied ? (
                        <Check className="h-4 w-4 text-emerald-400" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                  </div>

                  <div className="min-w-0 rounded-xl bg-[#050811] px-3 py-2.5">
                    <MathFormula latex={item.latex} displayMode />
                  </div>

                  <p className="text-base leading-relaxed text-slate-200">
                    <MathText text={item.physicalMeaning} />
                  </p>

                  <button
                    type="button"
                    onClick={() =>
                      setExpandedIds((prev) => ({
                        ...prev,
                        [item.id]: !prev[item.id],
                      }))
                    }
                    aria-expanded={expanded}
                    className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-slate-800 bg-[#070b16] px-3.5 text-sm font-semibold text-cyan-300 cursor-pointer"
                  >
                    <span>
                      {expanded ? 'Hide Details & Example' : 'Variables, Assumptions & Example'}
                    </span>
                    {expanded ? (
                      <ChevronUp className="h-4 w-4 shrink-0" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0" />
                    )}
                  </button>

                  {expanded && (
                    <div className="min-w-0 space-y-3 rounded-xl border border-slate-800 bg-[#070b16] p-3.5 text-[15px]">
                      <div className="space-y-2">
                        {item.variables.map((v) => (
                          <div key={v.symbol} className="flex justify-between gap-2 min-w-0">
                            <span className="text-slate-200 min-w-0 break-words">
                              <MathFormula latex={v.symbol} className="text-white font-semibold" />{' '}
                              {v.meaning}
                            </span>
                            <span className="font-mono text-sm text-cyan-400 shrink-0">
                              {v.unit || '—'}
                            </span>
                          </div>
                        ))}
                      </div>
                      {item.assumptions.length > 0 && (
                        <div className="border-t border-slate-800 pt-2.5 space-y-1 text-slate-300">
                          <div className="text-sm font-semibold text-white">Assumptions</div>
                          {item.assumptions.map((a) => (
                            <div key={a} className="leading-relaxed">
                              • <MathText text={a} />
                            </div>
                          ))}
                        </div>
                      )}
                      <div className="border-t border-slate-800 pt-2.5 space-y-1.5">
                        <div className="font-semibold text-emerald-400">
                          {item.workedExample.title}
                        </div>
                        {item.workedExample.steps.map((st, idx) => (
                          <div key={idx} className="text-slate-300 leading-relaxed">
                            <MathText text={st} />
                          </div>
                        ))}
                        <div className="font-semibold text-emerald-300">
                          Result: <MathText text={item.workedExample.finalResult} />
                        </div>
                      </div>
                      {item.commonMistakes.length > 0 && (
                        <div className="border-t border-slate-800 pt-2.5 space-y-1 text-amber-200/90">
                          <div className="text-sm font-semibold text-amber-300">
                            Common Mistakes
                          </div>
                          {item.commonMistakes.map((m) => (
                            <div key={m} className="leading-relaxed">
                              • <MathText text={m} />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => openLessonTarget(onNavigate, item.lessonTarget)}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-[#070b16] px-3 text-sm font-semibold text-cyan-300 cursor-pointer"
                    >
                      <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Open Lesson</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openLabTarget(onNavigate, item.labTarget, item.id)}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-cyan-500 px-3 text-sm font-semibold text-slate-950 cursor-pointer"
                    >
                      <FlaskConical className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Test in Lab</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      ) : (
        <>
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {EXTERNAL_LIBRARY_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setLibraryCategory(cat.id)}
                className={`min-h-[42px] rounded-xl border px-3.5 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  libraryCategory === cat.id
                    ? 'border-cyan-500 bg-cyan-500/15 text-cyan-300'
                    : 'border-slate-800 bg-[#0b1120] text-slate-300'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="space-y-3.5">
            {filteredLibrary.map((res) => (
              <article
                key={res.id}
                className="rounded-2xl border border-slate-800 bg-[#0b1120] p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-center gap-2 text-sm font-mono text-cyan-400">
                  <span>{res.source}</span>
                  <span className="text-slate-500">·</span>
                  <span className="text-slate-400">{res.accessLabel}</span>
                </div>
                <h2 className="font-display text-[19px] font-bold text-white leading-snug">
                  {res.title}
                </h2>
                <p className="text-[15px] leading-relaxed text-slate-300">
                  {res.description}
                </p>
                <a
                  href={res.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-cyan-300"
                >
                  <span>Open External Resource</span>
                  <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                </a>
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function MobileTradeoffsPanel({
  initialTradeoffId,
  sharedMedia,
  onNavigate,
}: {
  initialTradeoffId?: string;
  sharedMedia?: SharedUploadedMediaState;
  onNavigate: NavigateFn;
}) {
  const allTradeoffs = useMemo(() => getAllTradeoffs(), []);
  const chapters = useMemo(() => getAllChapters(), []);
  const [labMode, setLabMode] = useState<'curriculum' | 'real-media'>('curriculum');
  const [activeId, setActiveId] = useState<string>(
    () => initialTradeoffId || allTradeoffs[0]?.id || ''
  );

  useEffect(() => {
    if (initialTradeoffId) {
      const match = getTradeoffById(initialTradeoffId);
      if (match) {
        setLabMode('curriculum');
        setActiveId(match.id);
      }
    }
  }, [initialTradeoffId]);

  const activeComparison =
    allTradeoffs.find((c) => c.id === activeId) ?? allTradeoffs[0];
  const hasSharedMedia = Boolean(sharedMedia?.audioAsset || sharedMedia?.videoAsset);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-800 bg-[#0b1120] p-1">
        <button
          type="button"
          onClick={() => setLabMode('curriculum')}
          className={`min-h-[44px] rounded-lg text-sm font-semibold cursor-pointer ${
            labMode === 'curriculum'
              ? 'bg-cyan-500 text-slate-950'
              : 'text-slate-300'
          }`}
        >
          Architecture ({allTradeoffs.length})
        </button>
        <button
          type="button"
          onClick={() => setLabMode('real-media')}
          className={`min-h-[44px] rounded-lg text-sm font-semibold cursor-pointer ${
            labMode === 'real-media'
              ? 'bg-cyan-500 text-slate-950'
              : 'text-slate-300'
          }`}
        >
          Real-Media (A–E)
        </button>
      </div>

      {labMode === 'real-media' ? (
        <div className="space-y-3.5">
          {!hasSharedMedia && (
            <div className="rounded-2xl border border-slate-800 bg-[#0b1120] p-4 space-y-3">
              <p className="text-[15px] leading-relaxed text-slate-300">
                Upload audio or video in Media Lab to test Experiments A–E on your clip.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('media-lab')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-cyan-500 px-4 text-sm font-semibold text-slate-950 cursor-pointer"
              >
                <span>Open Media Lab</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
          <RealMediaTradeoffPanel
            audioAsset={sharedMedia?.audioAsset ?? null}
            videoAsset={sharedMedia?.videoAsset ?? null}
            activeMediaKind={sharedMedia?.mediaKind ?? 'audio'}
          />
        </div>
      ) : (
        <div className="space-y-3.5">
          <div className="flex items-stretch gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {allTradeoffs.map((cmp) => {
              const ch = chapters.find((c) => c.id === cmp.chapterId);
              const selected = cmp.id === activeComparison?.id;
              return (
                <button
                  key={cmp.id}
                  type="button"
                  onClick={() => setActiveId(cmp.id)}
                  className={`flex min-h-[54px] min-w-[185px] max-w-[265px] flex-col justify-center rounded-xl border px-3.5 py-2 text-left shrink-0 cursor-pointer ${
                    selected
                      ? 'border-cyan-500 bg-cyan-500/15 text-white'
                      : 'border-slate-800 bg-[#0b1120] text-slate-300'
                  }`}
                >
                  <div className="font-mono text-xs text-cyan-400">
                    Ch {ch?.number ?? '—'}
                  </div>
                  <div className="mt-0.5 text-sm font-semibold leading-snug whitespace-normal">
                    {cmp.title}
                  </div>
                </button>
              );
            })}
          </div>

          {activeComparison && (
            <TradeoffComparisonModule comparison={activeComparison} />
          )}
        </div>
      )}
    </div>
  );
}

const SUPPLEMENTAL_MOBILE_QUESTIONS: AssessmentQuestion[] = [
  {
    id: 'assess-ch2-lo',
    chapterId: 'dc-ch2',
    type: 'conceptual',
    prompt:
      'In coherent demodulation of a DSB-SC signal, if the receiver local oscillator has a constant 90° phase error relative to the transmitter carrier, what happens to the recovered baseband output?',
    equationLatex: 'y(t) = A_c m(t) \\cos(\\phi_{\\text{err}})',
    options: [
      'Output doubles in amplitude',
      'Output vanishes completely (quadrature null effect)',
      'Output shifts upward in frequency',
      'Output becomes an FM signal',
    ],
    correctIndex: 1,
    explanation:
      'Because cos(90°) = 0, a 90° local oscillator phase mismatch produces complete signal cancellation.',
    difficulty: 'intermediate',
  },
  {
    id: 'assess-ch3-bessel',
    chapterId: 'dc-ch3',
    type: 'conceptual',
    prompt:
      'What happens to the carrier spectral line at $f_c$ in single-tone FM when the modulation index $\\beta$ reaches approximately 2.405?',
    options: [
      'Carrier amplitude reaches its maximum',
      'The carrier component disappears because $J_0(2.405) \\approx 0$',
      'Carson bandwidth drops to zero',
      'FM turns into conventional AM',
    ],
    correctIndex: 1,
    explanation:
      'At $\\beta \\approx 2.405$ (the first root of $J_0$), all signal power resides in the sidebands and the carrier line vanishes.',
    difficulty: 'intermediate',
  },
  {
    id: 'assess-ch4-awgn',
    chapterId: 'dc-ch4',
    type: 'numerical',
    prompt:
      'An AWGN channel has single-sided noise power spectral density $N_0 = 2 \\times 10^{-10}$ W/Hz. How much noise power passes through an ideal receiver bandpass filter of bandwidth $B = 200$ kHz?',
    options: ['$4 \\times 10^{-5}$ W', '$2 \\times 10^{-5}$ W', '$1 \\times 10^{-4}$ W', '$4 \\times 10^{-6}$ W'],
    correctIndex: 0,
    explanation:
      'Total noise power $N = N_0 B = (2 \\times 10^{-10}\\text{ W/Hz})(2 \\times 10^5\\text{ Hz}) = 4 \\times 10^{-5}\\text{ W}$.',
    difficulty: 'foundational',
  },
];

function MobileAssessmentsPanel() {
  const [chapterFilter, setChapterFilter] = useState('all');
  const [answers, setAnswers] = useState<Record<string, number>>({});

  const chapters = useMemo(
    () => getAllChapters().filter((c) => c.status === 'published'),
    []
  );

  const questions = useMemo(() => {
    const fromTopics = chapters.flatMap((ch) =>
      ch.topics.flatMap((t) => t.knowledgeCheck)
    );
    const combined = [...fromTopics, ...SUPPLEMENTAL_MOBILE_QUESTIONS];
    if (chapterFilter === 'all') return combined;
    return combined.filter((q) => q.chapterId === chapterFilter);
  }, [chapters, chapterFilter]);

  const correctCount = questions.filter(
    (q) => answers[q.id] === q.correctIndex
  ).length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-[#0b1120] p-4">
        <div className="font-mono text-sm">
          <span className="text-slate-400">Score: </span>
          <span className="font-bold text-cyan-300 tabular-nums">
            {correctCount}/{questions.length}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setAnswers({})}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-700 bg-[#070b16] px-3.5 text-sm font-semibold text-slate-200 cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Reset</span>
        </button>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        <button
          type="button"
          onClick={() => setChapterFilter('all')}
          className={`min-h-[42px] rounded-xl border px-3.5 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
            chapterFilter === 'all'
              ? 'border-cyan-500 bg-cyan-500 text-slate-950'
              : 'border-slate-800 bg-[#0b1120] text-slate-300'
          }`}
        >
          All Chapters
        </button>
        {chapters.map((ch) => (
          <button
            key={ch.id}
            type="button"
            onClick={() => setChapterFilter(ch.id)}
            className={`min-h-[42px] rounded-xl border px-3.5 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              chapterFilter === ch.id
                ? 'border-cyan-500 bg-cyan-500 text-slate-950'
                : 'border-slate-800 bg-[#0b1120] text-slate-300'
            }`}
          >
            Ch {ch.number}
          </button>
        ))}
      </div>

      <div className="space-y-3.5">
        {questions.map((q, idx) => {
          const picked = answers[q.id];
          const answered = picked !== undefined;
          const isCorrect = picked === q.correctIndex;

          return (
            <article
              key={q.id}
              className="min-w-0 rounded-2xl border border-slate-800 bg-[#0b1120] p-4 space-y-3"
            >
              <div className="flex items-center gap-2 text-sm font-mono text-cyan-400">
                <span>Q{idx + 1}</span>
                <span className="text-slate-500">·</span>
                <span className="capitalize text-slate-400">{q.difficulty}</span>
              </div>
              <h2 className="text-[17px] font-semibold leading-relaxed text-white">
                <MathText text={q.prompt} />
              </h2>
              {q.equationLatex && (
                <div className="min-w-0 rounded-lg bg-[#050811] px-3 py-2">
                  <MathFormula latex={q.equationLatex} displayMode />
                </div>
              )}
              <div className="space-y-2">
                {q.options.map((opt, optIdx) => {
                  let style = 'border-slate-800 bg-[#070b16] text-slate-200';
                  if (answered) {
                    if (optIdx === q.correctIndex) {
                      style = 'border-emerald-500/60 bg-emerald-500/10 text-emerald-200';
                    } else if (picked === optIdx) {
                      style = 'border-rose-500/60 bg-rose-500/10 text-rose-200';
                    }
                  }
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() =>
                        setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                      }
                      className={`min-h-[46px] w-full rounded-xl border px-3.5 py-2.5 text-left text-[15px] font-medium leading-snug cursor-pointer ${style}`}
                    >
                      <MathText text={opt} />
                    </button>
                  );
                })}
              </div>
              {answered && (
                <div
                  className={`flex items-start gap-2 rounded-xl border px-3.5 py-3 text-[15px] leading-relaxed ${
                    isCorrect
                      ? 'border-emerald-500/35 bg-emerald-500/5 text-emerald-200'
                      : 'border-amber-500/35 bg-amber-500/5 text-amber-200'
                  }`}
                >
                  {isCorrect ? (
                    <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-emerald-400" />
                  ) : (
                    <XCircle className="mt-1 h-4 w-4 shrink-0 text-amber-400" />
                  )}
                  <span>
                    <MathText text={q.explanation} />
                  </span>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}

function MobileArchitecturePanel({ onNavigate }: { onNavigate: NavigateFn }) {
  return (
    <div className="space-y-4 leading-relaxed">
      <section className="rounded-2xl border border-slate-800 bg-[#0b1120] p-4 space-y-2">
        <h2 className="font-display text-[20px] font-bold leading-snug text-white">
          1. Curriculum Registry Architecture
        </h2>
        <p className="text-base text-slate-300">
          Chapters are modularly typed and separated from presentation views so Chapters 5–7 and new ECE modules plug cleanly into the shared DSP engine.
        </p>
      </section>

      <section className="rounded-2xl border border-slate-800 bg-[#0b1120] p-4 space-y-2">
        <h2 className="font-display text-[20px] font-bold leading-snug text-white">
          2. Deterministic Simulation Engine
        </h2>
        <p className="text-base text-slate-300">
          All waveforms, FFT spectra, Hilbert transforms, and link-budget calculations run locally in deterministic TypeScript DSP engines and Web Workers.
        </p>
      </section>

      <section className="rounded-2xl border border-slate-800 bg-[#0b1120] p-4 space-y-2">
        <h2 className="font-display text-[20px] font-bold leading-snug text-white">
          3. Browser-Local &amp; Free-Tier Friendly
        </h2>
        <p className="text-base text-slate-300">
          Chapters 1–4, Interactive Signal Lab, and Media Lab execute 100% locally in your browser without requiring paid APIs or external accounts.
        </p>
      </section>

      <button
        type="button"
        onClick={() => onNavigate('laboratory')}
        className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 text-base font-semibold text-slate-950 cursor-pointer"
      >
        <span>Open Interactive Lab</span>
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
