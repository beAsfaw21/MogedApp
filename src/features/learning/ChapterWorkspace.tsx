import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FlaskConical,
  HelpCircle,
  Lightbulb,
} from 'lucide-react';
import type { AppRoute } from '../../components/layout/Navbar';
import { MathFormula, MathText } from '../../components/ui/MathFormula';
import {
  OscilloscopePlot,
  type TraceKey,
} from '../../components/visualizations/OscilloscopePlot';
import { SpectrumPlot } from '../../components/visualizations/SpectrumPlot';
import { IQPhasorPlot } from '../../components/visualizations/IQPhasorPlot';
import { TradeoffComparisonModule } from '../../components/tradeoffs/TradeoffComparisonModule';
import { AmComparisonLabPanel } from '../../components/lab/AmComparisonLabPanel';
import { AngleModulationPanel } from '../../components/lab/AngleModulationPanel';
import { BesselCarsonLabPanel } from '../../components/lab/BesselCarsonLabPanel';
import { FourierSeriesLabPanel } from '../../components/lab/FourierSeriesLabPanel';
import { FourierTransformPulsePanel } from '../../components/lab/FourierTransformPulsePanel';
import { HilbertTransformLabPanel } from '../../components/lab/HilbertTransformLabPanel';
import { getChapterById } from '../../content/registry/curriculumRegistry';
import { getTradeoffsByTopicId } from '../../content/tradeoffs/tradeoffRegistry';
import type { AngleMode } from '../../simulation-engine/angleModulation';
import {
  createDefaultSimulationConfig,
  ensureAdequateSampling,
  runSimulation,
} from '../../simulation-engine/engine';
import type { TopicModule } from '../../types/curriculum';
import type { SimulationConfig, WaveformType } from '../../types/simulation';

interface ChapterWorkspaceProps {
  chapterId: string;
  initialTopicId?: string;
  initialSectionId?: string;
  sectionFocusNonce?: number;
  onNavigate: (
    route: AppRoute,
    options?: { chapterId?: string; topicId?: string; sectionId?: string; tradeoffId?: string }
  ) => void;
  completedTopicIds: string[];
  onToggleTopicComplete: (topicId: string) => void;
}

export function ChapterWorkspace({
  chapterId,
  initialTopicId,
  initialSectionId,
  sectionFocusNonce = 0,
  onNavigate,
  completedTopicIds,
  onToggleTopicComplete,
}: ChapterWorkspaceProps) {
  const chapter = useMemo(() => getChapterById(chapterId), [chapterId]);

  const [activeTopicId, setActiveTopicId] = useState<string>(
    initialTopicId || chapter?.topics[0]?.id || ''
  );
  const [highlightedPlannedId, setHighlightedPlannedId] = useState<string | null>(null);

  useEffect(() => {
    if (initialTopicId && chapter?.topics.some((t) => t.id === initialTopicId)) {
      setActiveTopicId(initialTopicId);
    } else if (chapter?.topics[0]) {
      setActiveTopicId(chapter.topics[0].id);
    } else {
      setActiveTopicId('');
    }
  }, [chapterId, initialTopicId, chapter]);

  useEffect(() => {
    if (!chapter || (chapter.status !== 'planned' && chapter.topics.length > 0)) return;
    if (!initialSectionId) return;
    const t = window.setTimeout(() => {
      const el = document.getElementById(initialSectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setHighlightedPlannedId(initialSectionId);
      }
    }, 90);
    const clear = window.setTimeout(() => {
      setHighlightedPlannedId((curr) => (curr === initialSectionId ? null : curr));
    }, 2800);
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(clear);
    };
  }, [chapter, initialSectionId, sectionFocusNonce]);

  const activeTopic: TopicModule | undefined = useMemo(() => {
    if (!chapter || chapter.topics.length === 0) return undefined;
    return chapter.topics.find((t) => t.id === activeTopicId) ?? chapter.topics[0];
  }, [chapter, activeTopicId]);

  if (!chapter) {
    return (
      <div className="moged-container py-16 text-center">
        <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">Chapter Not Found</h1>
        <button
          type="button"
          onClick={() => onNavigate('chapters')}
          className="mt-5 min-h-[44px] rounded-lg bg-cyan-700 text-white hover:bg-cyan-600 dark:bg-cyan-500 px-5 py-2.5 text-[15px] font-semibold dark:text-slate-950 cursor-pointer"
        >
          Back to Chapters
        </button>
      </div>
    );
  }

  // Planned chapter syllabus view (Chapters 5-7)
  if (chapter.status === 'planned' || chapter.topics.length === 0) {
    return (
      <div className="moged-container py-5 sm:py-10 lg:py-12">
        <button
          type="button"
          onClick={() => onNavigate('chapters')}
          className="inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-2 text-sm sm:text-[15px] text-slate-600 hover:text-cyan-700 dark:text-slate-300 dark:hover:text-cyan-300 cursor-pointer"
        >
          <ArrowLeft className="h-4.5 w-4.5" aria-hidden="true" />
          <span>All Chapters</span>
        </button>

        <div className="mt-4 sm:mt-6 rounded-2xl border border-slate-200 bg-white shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] p-4 sm:p-8 lg:p-10 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            <span className="font-mono font-semibold text-cyan-700 dark:text-cyan-400">Chapter {chapter.number}</span>
            <span aria-hidden="true">·</span>
            <span className="text-amber-700 dark:text-amber-300">Planned ({chapter.milestone})</span>
            <span aria-hidden="true">·</span>
            <span>Schema v{chapter.version}</span>
          </div>
          <h1 className="mt-2 font-display text-[24px] sm:text-[38px] lg:text-[42px] font-bold tracking-tight text-slate-900 dark:text-white leading-[1.12]">
            {chapter.title}
          </h1>
          <p className="mt-1.5 sm:mt-2 text-sm sm:text-base text-slate-500 dark:text-slate-400">{chapter.subtitle}</p>
          <p className="mt-3 sm:mt-4 max-w-4xl text-sm sm:text-[18px] leading-[1.6] sm:leading-[1.7] text-slate-700 dark:text-slate-300">
            {chapter.description}
          </p>

          <div className="mt-5 sm:mt-8 grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2">
            <div
              id="planned-syllabus"
              className={`min-w-0 rounded-xl border bg-slate-50 dark:bg-[#070b16] p-4 sm:p-6 transition-all duration-500 ${
                highlightedPlannedId === 'planned-syllabus'
                  ? 'border-cyan-600 ring-2 ring-cyan-500/50 dark:border-cyan-400 dark:ring-cyan-400/70'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <h2 className="font-display text-lg sm:text-xl font-semibold text-slate-900 dark:text-white">Planned Topic Outline</h2>
              <ul className="mt-3 sm:mt-4 space-y-2 text-sm sm:text-base text-slate-700 dark:text-slate-200">
                {chapter.topicTitles.map((t, i) => (
                  <li key={t}>
                    {i + 1}. {t}
                  </li>
                ))}
              </ul>
            </div>
            <div
              id="planned-objectives"
              className={`min-w-0 rounded-xl border bg-slate-50 dark:bg-[#070b16] p-4 sm:p-6 transition-all duration-500 ${
                highlightedPlannedId === 'planned-objectives'
                  ? 'border-cyan-600 ring-2 ring-cyan-500/50 dark:border-cyan-400 dark:ring-cyan-400/70'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <h2 className="font-display text-lg sm:text-xl font-semibold text-slate-900 dark:text-white">Learning Objectives &amp; Prerequisites</h2>
              <ul className="mt-3 sm:mt-4 space-y-2 text-sm sm:text-base text-slate-700 dark:text-slate-200">
                {chapter.objectives.map((obj) => (
                  <li key={obj.id}>
                    <span className="font-mono text-cyan-700 dark:text-cyan-400">{obj.code}:</span> {obj.statement}
                  </li>
                ))}
              </ul>
              <div className="mt-4 sm:mt-5 border-t border-slate-200 dark:border-slate-800 pt-3 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                Prerequisites: {chapter.prerequisites.join(' · ')}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const activeIndex = chapter.topics.findIndex((t) => t.id === activeTopic?.id);
  const prevTopic = activeIndex > 0 ? chapter.topics[activeIndex - 1] : undefined;
  const nextTopic =
    activeIndex >= 0 && activeIndex < chapter.topics.length - 1
      ? chapter.topics[activeIndex + 1]
      : undefined;

  return (
    <PublishedChapterBody
      chapter={chapter}
      activeTopic={activeTopic}
      activeIndex={activeIndex}
      prevTopic={prevTopic}
      nextTopic={nextTopic}
      initialSectionId={initialSectionId}
      sectionFocusNonce={sectionFocusNonce}
      completedTopicIds={completedTopicIds}
      onSelectTopic={setActiveTopicId}
      onNavigate={onNavigate}
      onToggleTopicComplete={onToggleTopicComplete}
    />
  );
}

interface PublishedChapterBodyProps {
  chapter: NonNullable<ReturnType<typeof getChapterById>>;
  activeTopic?: TopicModule;
  activeIndex: number;
  prevTopic?: TopicModule;
  nextTopic?: TopicModule;
  initialSectionId?: string;
  sectionFocusNonce: number;
  completedTopicIds: string[];
  onSelectTopic: (topicId: string) => void;
  onNavigate: ChapterWorkspaceProps['onNavigate'];
  onToggleTopicComplete: (topicId: string) => void;
}

function PublishedChapterBody({
  chapter,
  activeTopic,
  activeIndex,
  prevTopic,
  nextTopic,
  initialSectionId,
  sectionFocusNonce,
  completedTopicIds,
  onSelectTopic,
  onNavigate,
  onToggleTopicComplete,
}: PublishedChapterBodyProps) {
  const [showMobileObjectives, setShowMobileObjectives] = useState(false);

  return (
    <div className="moged-container py-4 sm:py-8 lg:py-10">
      {/* Top Breadcrumb */}
      <div className="mb-4 sm:mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800/80 pb-3 sm:pb-4">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-sm sm:text-[15px] min-w-0">
          <button
            type="button"
            onClick={() => onNavigate('chapters')}
            className="inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 text-slate-600 hover:text-cyan-700 dark:text-slate-300 dark:hover:text-cyan-300 cursor-pointer shrink-0"
          >
            <ArrowLeft className="h-4 w-4 sm:h-4.5 sm:w-4.5" aria-hidden="true" />
            <span>Chapters</span>
          </button>
          <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">/</span>
          <span className="font-medium text-slate-900 dark:text-slate-100 truncate max-w-[170px] sm:max-w-none">
            Ch {chapter.number}: {chapter.title}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('laboratory')}
          className="inline-flex min-h-[44px] sm:min-h-[42px] items-center gap-1.5 sm:gap-2 rounded-lg border border-slate-300 bg-white text-cyan-800 hover:border-cyan-600/60 shadow-2xs dark:shadow-none dark:border-slate-700 dark:bg-slate-900 px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-[15px] font-medium dark:text-cyan-300 dark:hover:border-cyan-500/60 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FlaskConical className="h-4 w-4" aria-hidden="true" />
          <span className="sm:hidden">Signal Lab</span>
          <span className="hidden sm:inline">Open Full Signal Laboratory</span>
        </button>
      </div>

      {/* Mobile Compact Topic Switcher & Objectives Bar (< lg only) */}
      <div className="lg:hidden mb-4 space-y-2.5">
        <div className="rounded-xl border border-slate-200 bg-white shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] p-3">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 mb-2">
            <span className="font-mono text-cyan-700 dark:text-cyan-400">
              Topic {activeIndex + 1} of {chapter.topics.length}
            </span>
            <button
              type="button"
              onClick={() => setShowMobileObjectives((v) => !v)}
              aria-expanded={showMobileObjectives}
              className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1 rounded-md border border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-[#070b16] px-2.5 py-1 font-medium dark:text-slate-200 dark:hover:border-slate-700 cursor-pointer"
            >
              <span>Objectives ({chapter.objectives.length})</span>
              {showMobileObjectives ? (
                <ChevronUp className="h-3.5 w-3.5 text-cyan-700 dark:text-cyan-400" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 text-cyan-700 dark:text-cyan-400" aria-hidden="true" />
              )}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="mobile-topic-select" className="sr-only">
              Select topic in Chapter {chapter.number}
            </label>
            <select
              id="mobile-topic-select"
              value={activeTopic?.id ?? ''}
              onChange={(e) => onSelectTopic(e.target.value)}
              className="min-h-[44px] flex-1 min-w-0 rounded-lg border border-slate-300 bg-white text-slate-900 dark:border-slate-700 dark:bg-[#070b16] px-3 py-2 text-sm font-medium dark:text-slate-100 focus:border-cyan-600 dark:focus:border-cyan-500 focus:outline-none cursor-pointer"
            >
              {chapter.topics.map((t, idx) => (
                <option key={t.id} value={t.id} className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">
                  {idx + 1}. {t.title} {completedTopicIds.includes(t.id) ? '✓' : ''}
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={!prevTopic}
              onClick={() => prevTopic && onSelectTopic(prevTopic.id)}
              aria-label="Previous topic"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-slate-50 text-slate-800 dark:border-slate-700 dark:bg-[#070b16] dark:text-slate-200 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={!nextTopic}
              onClick={() => nextTopic && onSelectTopic(nextTopic.id)}
              aria-label="Next topic"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-cyan-600/40 bg-cyan-50 text-cyan-800 dark:border-cyan-500/40 dark:bg-cyan-500/10 dark:text-cyan-300 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
            >
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {showMobileObjectives && (
            <ul className="mt-3 space-y-2 border-t border-slate-200 dark:border-slate-800 pt-3 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
              {chapter.objectives.map((o) => (
                <li key={o.id} className="leading-relaxed">
                  <span className="font-mono text-cyan-700 dark:text-cyan-400">{o.code}</span> — {o.statement}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:gap-8 lg:grid-cols-12">
        {/* Left Topic Navigation Sidebar (Desktop lg+ only) */}
        <aside className="hidden lg:block min-w-0 lg:col-span-3">
          <div className="sticky top-24 space-y-5">
            <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] p-5">
              <div className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Topics in Chapter {chapter.number}
              </div>
              <nav className="mt-3.5 space-y-2" aria-label="Chapter topics">
                {chapter.topics.map((topic, idx) => {
                  const selected = topic.id === activeTopic?.id;
                  const done = completedTopicIds.includes(topic.id);
                  return (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => onSelectTopic(topic.id)}
                      className={`flex w-full min-h-[44px] items-start gap-2.5 rounded-lg px-3.5 py-2.5 text-left text-sm sm:text-[15px] font-medium transition-colors cursor-pointer ${
                        selected
                          ? 'bg-cyan-50 text-cyan-800 dark:bg-cyan-500/15 dark:text-cyan-300'
                          : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-slate-800/60 dark:hover:text-white'
                      }`}
                    >
                      <span className="font-mono text-slate-500 dark:text-slate-400">{idx + 1}.</span>
                      <span className="flex-1 leading-snug">{topic.title}</span>
                      {done && (
                        <CheckCircle2
                          className="h-4.5 w-4.5 shrink-0 text-emerald-700 dark:text-emerald-400"
                          aria-label="Completed"
                        />
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] p-5 text-sm text-slate-700 dark:text-slate-300">
              <div className="font-semibold text-slate-900 dark:text-white">Chapter Objectives</div>
              <ul className="mt-3 space-y-2.5">
                {chapter.objectives.map((o) => (
                  <li key={o.id} className="leading-relaxed">
                    <span className="font-mono text-cyan-700 dark:text-cyan-400">{o.code}</span> — {o.statement}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </aside>

        {/* Main Topic Content Workspace */}
        {activeTopic && (
          <main className="min-w-0 space-y-5 sm:space-y-8 lg:col-span-9">
            <TopicRenderer
              topic={activeTopic}
              initialSectionId={initialSectionId}
              sectionFocusNonce={sectionFocusNonce}
              isCompleted={completedTopicIds.includes(activeTopic.id)}
              onToggleComplete={() => onToggleTopicComplete(activeTopic.id)}
              onOpenInTradeoffLab={(tradeoffId) => onNavigate('tradeoffs', { tradeoffId })}
            />

            {/* Topic Pagination */}
            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-between gap-3 sm:gap-4 border-t border-slate-200 dark:border-slate-800 pt-5 sm:pt-6">
              {prevTopic ? (
                <button
                  type="button"
                  onClick={() => onSelectTopic(prevTopic.id)}
                  className="inline-flex min-h-[44px] items-center justify-center sm:justify-start gap-2 rounded-lg border border-slate-300 bg-white text-slate-800 hover:border-slate-400 shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] px-4 sm:px-5 py-2.5 text-sm sm:text-[15px] dark:text-slate-100 dark:hover:border-slate-700 cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">Prev: {prevTopic.title}</span>
                </button>
              ) : (
                <div className="hidden sm:block" />
              )}

              {nextTopic && (
                <button
                  type="button"
                  onClick={() => onSelectTopic(nextTopic.id)}
                  className="inline-flex min-h-[44px] items-center justify-center sm:justify-end gap-2 rounded-lg bg-cyan-700 text-white hover:bg-cyan-600 dark:bg-cyan-500 px-4 sm:px-5 py-2.5 text-sm sm:text-[15px] font-semibold dark:text-slate-950 dark:hover:bg-cyan-400 cursor-pointer"
                >
                  <span className="truncate">Next: {nextTopic.title}</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
              )}
            </div>
          </main>
        )}
      </div>
    </div>
  );
}

interface MobileCollapsibleBlockProps {
  title: string;
  subtitle?: string;
  isOpen: boolean;
  onToggle: () => void;
  children: ReactNode;
}

function MobileCollapsibleBlock({
  title,
  subtitle,
  isOpen,
  onToggle,
  children,
}: MobileCollapsibleBlockProps) {
  return (
    <div className="min-w-0 max-w-full">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className="flex md:hidden min-h-[48px] w-full max-w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-left transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-[#070b16] dark:hover:border-slate-700 cursor-pointer"
      >
        <div className="min-w-0 flex-1">
          <div className="font-display text-base font-bold text-slate-900 dark:text-white leading-snug">{title}</div>
          {subtitle && !isOpen && (
            <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">{subtitle}</div>
          )}
        </div>
        {isOpen ? (
          <ChevronUp className="h-4 w-4 shrink-0 text-cyan-700 dark:text-cyan-400" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-4 w-4 shrink-0 text-cyan-700 dark:text-cyan-400" aria-hidden="true" />
        )}
      </button>

      <div className={isOpen ? 'mt-3.5 md:mt-0 min-w-0' : 'hidden md:block min-w-0'}>
        {children}
      </div>
    </div>
  );
}

interface TopicRendererProps {
  topic: TopicModule;
  initialSectionId?: string;
  sectionFocusNonce?: number;
  isCompleted: boolean;
  onToggleComplete: () => void;
  onOpenInTradeoffLab: (tradeoffId: string) => void;
}

function TopicRenderer({
  topic,
  initialSectionId,
  sectionFocusNonce = 0,
  isCompleted,
  onToggleComplete,
  onOpenInTradeoffLab,
}: TopicRendererProps) {
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [quizSelection, setQuizSelection] = useState<Record<string, number>>({});
  const [revealedHints, setRevealedHints] = useState<Record<string, boolean>>({});
  const [mobileOpenSections, setMobileOpenSections] = useState<Record<string, boolean>>({});
  const toggleMobileSection = (key: string) => {
    setMobileOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };
  const topicComparisons = useMemo(() => {
    if (
      topic.id === 'ch2-topic-1' ||
      topic.id === 'ch2-topic-2' ||
      topic.id === 'ch2-topic-3' ||
      topic.id === 'ch2-topic-4' ||
      topic.id === 'ch4-topic-2'
    ) {
      return [];
    }
    const list = getTradeoffsByTopicId(topic.id);
    if (topic.id === 'ch2-topic-5') {
      return list.filter((c) => c.id === 'cmp-ch2-am-family');
    }
    return list;
  }, [topic.id]);
  const [activeCmpIndex, setActiveCmpIndex] = useState<number>(0);

  // Embedded Interactive Simulation State synced to topic defaults
  const [waveform, setWaveform] = useState<WaveformType>(
    topic.simulation?.defaultParams.waveform ?? 'sine'
  );
  const [frequencyHz, setFrequencyHz] = useState<number>(
    topic.simulation?.defaultParams.frequencyHz ?? 40
  );
  const [carrierFreqHz, setCarrierFreqHz] = useState<number>(
    topic.simulation?.defaultParams.carrierFreqHz ?? 640
  );
  const [harmonicsCount, setHarmonicsCount] = useState<number>(
    topic.simulation?.defaultParams.harmonicsCount ?? 7
  );
  const [modIndex, setModIndex] = useState<number>(
    topic.simulation?.defaultParams.modulationIndex ?? 0.8
  );
  const [loPhaseErrorDeg, setLoPhaseErrorDeg] = useState<number>(
    topic.simulation?.defaultParams.localOscPhaseErrorDeg ?? 0
  );
  const [snrDb, setSnrDb] = useState<number>(
    topic.simulation?.defaultParams.snrDb ?? 18
  );
  const [schemeOverride, setSchemeOverride] = useState<
    'am' | 'dsb-sc' | 'ssb-usb' | 'ssb-lsb' | 'vsb' | 'fm' | 'pm'
  >(
    topic.simulation?.defaultParams.modulationScheme &&
      topic.simulation.defaultParams.modulationScheme !== 'baseband'
      ? topic.simulation.defaultParams.modulationScheme
      : 'fm'
  );
  const [demodOverride, setDemodOverride] = useState<'envelope' | 'coherent'>(
    topic.simulation?.defaultParams.demodulationScheme === 'coherent' ? 'coherent' : 'envelope'
  );
  const [angleMode, setAngleMode] = useState<AngleMode>(
    topic.simulation?.defaultParams.modulationScheme === 'pm' ? 'pm' : 'fm'
  );

  useEffect(() => {
    setWaveform(topic.simulation?.defaultParams.waveform ?? 'sine');
    setFrequencyHz(topic.simulation?.defaultParams.frequencyHz ?? 40);
    setCarrierFreqHz(topic.simulation?.defaultParams.carrierFreqHz ?? 640);
    setHarmonicsCount(topic.simulation?.defaultParams.harmonicsCount ?? 7);
    setModIndex(topic.simulation?.defaultParams.modulationIndex ?? 0.8);
    setLoPhaseErrorDeg(topic.simulation?.defaultParams.localOscPhaseErrorDeg ?? 0);
    setSnrDb(topic.simulation?.defaultParams.snrDb ?? 18);
    const defaultMod = topic.simulation?.defaultParams.modulationScheme;
    setSchemeOverride(defaultMod && defaultMod !== 'baseband' ? defaultMod : 'fm');
    setDemodOverride(
      topic.simulation?.defaultParams.demodulationScheme === 'coherent' ? 'coherent' : 'envelope'
    );
    setAngleMode(
      initialSectionId === 'eq-pm-waveform'
        ? 'pm'
        : initialSectionId === 'eq-fm-waveform'
          ? 'fm'
          : defaultMod === 'pm'
            ? 'pm'
            : 'fm'
    );
    setQuizSelection({});
    setRevealedHints({});
    setActiveCmpIndex(0);
    setMobileOpenSections({
      concepts:
        initialSectionId === 'section-concepts' ||
        topic.concepts.some((c) => c.id === initialSectionId),
      derivations:
        initialSectionId === 'section-derivations' ||
        Boolean(initialSectionId?.startsWith(`${topic.id}-step-`)),
    });
  }, [topic.id, topic.concepts, initialSectionId]);

  useEffect(() => {
    if (!initialSectionId) return;
    if (topic.id === 'ch3-topic-1') {
      if (initialSectionId === 'eq-pm-waveform') setAngleMode('pm');
      if (initialSectionId === 'eq-fm-waveform') setAngleMode('fm');
    }
    if (
      initialSectionId === 'section-concepts' ||
      topic.concepts.some((c) => c.id === initialSectionId)
    ) {
      setMobileOpenSections((prev) => ({ ...prev, concepts: true }));
    }
    if (
      initialSectionId === 'section-derivations' ||
      initialSectionId.startsWith(`${topic.id}-step-`)
    ) {
      setMobileOpenSections((prev) => ({ ...prev, derivations: true }));
    }
    const scrollTimer = window.setTimeout(() => {
      const target = document.getElementById(initialSectionId);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setHighlightedId(initialSectionId);
      }
    }, 90);
    const clearTimer = window.setTimeout(() => {
      setHighlightedId((curr) => (curr === initialSectionId ? null : curr));
    }, 2800);
    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [topic.id, topic.concepts, initialSectionId, sectionFocusNonce]);

  const simData = useMemo(() => {
    const cfg: SimulationConfig = createDefaultSimulationConfig();
    const preset = topic.simulation?.presetMode ?? 'waveform-explorer';
    cfg.source.waveform = waveform;
    cfg.source.frequencyHz = frequencyHz;
    cfg.source.amplitude = topic.simulation?.defaultParams.amplitude ?? 1.0;
    cfg.source.harmonicsCount = harmonicsCount;
    cfg.txRx.carrierFrequencyHz = carrierFreqHz;

    if (preset === 'am-modulation') {
      cfg.txRx.modulation = 'am';
      cfg.txRx.amModulationIndex = modIndex;
      cfg.txRx.demodulation =
        topic.simulation?.defaultParams.demodulationScheme === 'coherent'
          ? demodOverride
          : 'envelope';
      cfg.channel.awgnEnabled = false;
    } else if (preset === 'dsb-sc') {
      cfg.txRx.modulation = 'dsb-sc';
      cfg.txRx.demodulation = demodOverride;
      cfg.txRx.localOscPhaseErrorDeg = loPhaseErrorDeg;
      cfg.channel.awgnEnabled = false;
    } else if (preset === 'ssb-usb') {
      cfg.txRx.modulation = schemeOverride === 'ssb-lsb' ? 'ssb-lsb' : 'ssb-usb';
      cfg.txRx.demodulation = 'coherent';
      cfg.txRx.localOscPhaseErrorDeg = loPhaseErrorDeg;
      cfg.channel.awgnEnabled = false;
    } else if (preset === 'vsb-modulation') {
      cfg.txRx.modulation = 'vsb';
      cfg.txRx.demodulation = 'coherent';
      cfg.channel.awgnEnabled = false;
    } else if (preset === 'lo-phase-error') {
      cfg.txRx.modulation = 'dsb-sc';
      cfg.txRx.demodulation = 'coherent';
      cfg.txRx.localOscPhaseErrorDeg = loPhaseErrorDeg;
      cfg.channel.awgnEnabled = false;
    } else if (preset === 'fm-modulation') {
      cfg.txRx.modulation = 'fm';
      cfg.txRx.fmBeta = modIndex;
      cfg.txRx.demodulation = 'quadrature-fm';
      cfg.channel.awgnEnabled = false;
    } else if (preset === 'pm-modulation') {
      cfg.txRx.modulation = 'pm';
      cfg.txRx.pmDeviationRad = modIndex;
      cfg.txRx.demodulation = 'phase-pm';
      cfg.channel.awgnEnabled = false;
    } else if (preset === 'awgn-snr') {
      cfg.txRx.modulation = 'fm';
      cfg.txRx.fmBeta = modIndex;
      cfg.txRx.demodulation = 'quadrature-fm';
      cfg.channel.awgnEnabled = true;
      cfg.channel.snrDb = snrDb;
    } else if (preset === 'scheme-snr-compare') {
      cfg.txRx.modulation = schemeOverride;
      cfg.txRx.amModulationIndex = 0.85;
      cfg.txRx.fmBeta = 3.0;
      cfg.txRx.pmDeviationRad = 2.0;
      cfg.txRx.demodulation =
        schemeOverride === 'am'
          ? 'envelope'
          : schemeOverride === 'fm'
          ? 'quadrature-fm'
          : schemeOverride === 'pm'
          ? 'phase-pm'
          : 'coherent';
      cfg.channel.awgnEnabled = true;
      cfg.channel.snrDb = snrDb;
    } else {
      cfg.txRx.modulation = 'baseband';
      cfg.txRx.demodulation = 'none';
      cfg.channel.awgnEnabled = false;
    }
    const safeCfg = ensureAdequateSampling(cfg);
    return { cfg: safeCfg, result: runSimulation(safeCfg), preset };
  }, [
    topic,
    waveform,
    frequencyHz,
    carrierFreqHz,
    harmonicsCount,
    modIndex,
    loPhaseErrorDeg,
    snrDb,
    schemeOverride,
    demodOverride,
  ]);

  const visibleTraces: TraceKey[] = useMemo(() => {
    switch (simData.preset) {
      case 'fourier-gibbs':
        return ['message', 'fourierApprox'];
      case 'am-modulation':
        return ['transmitted', 'envelope', 'demodulated'];
      case 'dsb-sc':
      case 'ssb-usb':
      case 'vsb-modulation':
      case 'lo-phase-error':
        return ['message', 'demodulated', 'transmitted'];
      case 'fm-modulation':
      case 'pm-modulation':
        return ['transmitted', 'message', 'demodulated'];
      case 'awgn-snr':
      case 'scheme-snr-compare':
        return ['received', 'message', 'demodulated'];
      default:
        return ['message', 'fourierApprox'];
    }
  }, [simData.preset]);

  const displayedEquations = useMemo(() => {
    if (topic.id !== 'ch3-topic-1') return topic.equations;
    return topic.equations.filter((eq) => {
      if (angleMode === 'fm' && eq.id === 'eq-pm-waveform') return false;
      if (angleMode === 'pm' && eq.id === 'eq-fm-waveform') return false;
      return true;
    });
  }, [topic.id, topic.equations, angleMode]);

  const displayedDerivations = useMemo(() => {
    if (topic.id !== 'ch3-topic-1') return topic.derivations;
    return topic.derivations.filter((step) =>
      angleMode === 'fm' ? step.title.includes('FM') : step.title.includes('PM')
    );
  }, [topic.id, topic.derivations, angleMode]);

  const isCustomLabPreset =
    simData.preset === 'fourier-series-complex' ||
    simData.preset === 'fourier-transform-pulse' ||
    simData.preset === 'hilbert-transform-lab' ||
    simData.preset === 'am-family-compare' ||
    simData.preset === 'angle-fundamentals' ||
    simData.preset === 'bessel-carson-lab';

  const maxSpectrumDisplayHz =
    simData.cfg.txRx.modulation === 'baseband'
      ? undefined
      : Math.min(
          simData.result.measurements.nyquistLimitHz ?? 4096,
          Math.max(
            1200,
            Math.ceil((simData.result.measurements.bandwidthEndHz + 240) / 200) * 200
          )
        );

  const getHighlightClass = (id: string) =>
    highlightedId === id
      ? 'border-cyan-600 ring-2 ring-cyan-500/60 shadow-[0_0_24px_rgba(8,145,178,0.14)] dark:border-cyan-400 dark:ring-cyan-400/75 dark:shadow-[0_0_24px_rgba(34,211,238,0.16)]'
      : 'border-slate-200 dark:border-slate-800';

  return (
    <div className="min-w-0 space-y-5 sm:space-y-8">
      {/* 1. Introduction & Metadata */}
      <section
        id="section-overview"
        className={`min-w-0 rounded-2xl border bg-white shadow-2xs dark:shadow-none dark:bg-[#0b1120] p-4 sm:p-8 transition-all duration-500 ${getHighlightClass('section-overview')}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            <span className="font-mono font-semibold text-cyan-700 dark:text-cyan-400">Topic {topic.order}</span>
            <span aria-hidden="true">·</span>
            <span>{topic.estimatedMinutes} min study</span>
            <span className="hidden sm:inline" aria-hidden="true">·</span>
            <span className="hidden sm:inline">v{topic.version}</span>
          </div>

          <button
            type="button"
            onClick={onToggleComplete}
            className={`inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 sm:gap-2 rounded-lg border px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isCompleted
                ? 'border-emerald-600/40 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-300'
                : 'border-slate-300 bg-slate-50 text-slate-800 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-600'
            }`}
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>{isCompleted ? 'Completed' : 'Mark Complete'}</span>
          </button>
        </div>

        <h1 className="mt-2.5 sm:mt-3 font-display text-[22px] sm:text-[34px] font-bold tracking-tight text-slate-900 dark:text-white leading-[1.15]">
          {topic.title}
        </h1>
        <p className="mt-2.5 sm:mt-4 max-w-4xl text-[15px] sm:text-[18px] leading-[1.6] sm:leading-[1.7] text-slate-700 dark:text-slate-300">
          {topic.introduction}
        </p>

        {/* 2 & 3. Objectives & Prerequisites (collapsible on mobile, open on md+) */}
        <div className="mt-4 sm:mt-6 border-t border-slate-200 dark:border-slate-800/80 pt-4 sm:pt-6">
          <MobileCollapsibleBlock
            title="Learning Objectives & Prerequisites"
            subtitle={`${topic.objectives.length} objectives · ${topic.prerequisites.length} prerequisites`}
            isOpen={Boolean(mobileOpenSections.objectives)}
            onToggle={() => toggleMobileSection('objectives')}
          >
            <div className="grid gap-4 sm:gap-5 md:grid-cols-2">
              <div>
                <h2 className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-white">Learning Objectives</h2>
                <ul className="mt-2 sm:mt-2.5 space-y-1.5 sm:space-y-2 text-sm sm:text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
                  {topic.objectives.map((obj) => (
                    <li key={obj.id}>
                      <span className="font-mono text-cyan-700 dark:text-cyan-400">{obj.code}</span> · <MathText text={obj.statement} />
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h2 className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-white">Prerequisites</h2>
                <ul className="mt-2 sm:mt-2.5 space-y-1.5 sm:space-y-2 text-sm sm:text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
                  {topic.prerequisites.map((pre) => (
                    <li key={pre}>• {pre}</li>
                  ))}
                </ul>
              </div>
            </div>
          </MobileCollapsibleBlock>
        </div>
      </section>

      {/* 4 & 5. Concept Explorer & Theory */}
      <section
        id="section-concepts"
        className={`rounded-2xl border bg-white shadow-2xs dark:shadow-none dark:bg-[#0b1120] p-4 sm:p-8 transition-all duration-500 ${getHighlightClass('section-concepts')}`}
      >
        <h2 className="font-display text-xl sm:text-[28px] font-bold text-slate-900 dark:text-white">Concept Explorer &amp; Theory</h2>
        {topic.theoryParagraphs.length > 0 && (
          <p className="mt-2.5 sm:hidden text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
            <MathText text={topic.theoryParagraphs[0]} />
          </p>
        )}
        <div className="mt-3 sm:mt-4 max-w-4xl">
          <MobileCollapsibleBlock
            title={`Full Theory & Concept Cards (${topic.concepts.length})`}
            subtitle={topic.concepts.map((c) => c.title).join(' · ')}
            isOpen={Boolean(mobileOpenSections.concepts)}
            onToggle={() => toggleMobileSection('concepts')}
          >
            <div className="max-w-4xl space-y-3.5 sm:space-y-4 text-[15px] sm:text-[18px] leading-[1.65] sm:leading-[1.7] text-slate-700 dark:text-slate-300">
              {topic.theoryParagraphs.map((p, i) => (
                <p key={i} className={i === 0 ? 'hidden md:block' : ''}><MathText text={p} /></p>
              ))}
            </div>

            <div className="mt-4 sm:mt-7 space-y-4 sm:space-y-5">
              {topic.concepts.map((concept) => (
                <div
                  key={concept.id}
                  id={concept.id}
                  className={`rounded-xl border bg-slate-50 dark:bg-[#070b16] p-4 sm:p-6 transition-all duration-500 ${getHighlightClass(concept.id)}`}
                >
                  <h3 className="font-display text-lg sm:text-xl font-semibold text-cyan-800 dark:text-cyan-300">
                    {concept.title}
                  </h3>
                  <p className="mt-2 text-sm sm:text-base leading-relaxed text-slate-800 dark:text-slate-100"><MathText text={concept.summary} /></p>
                  <div className="mt-3.5 sm:mt-4 grid gap-3.5 sm:gap-5 text-sm sm:text-[15px] text-slate-700 dark:text-slate-200 sm:grid-cols-2">
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">Why it exists</div>
                      <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-300"><MathText text={concept.whyItExists} /></p>
                    </div>
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">How it works</div>
                      <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-300"><MathText text={concept.howItWorks} /></p>
                    </div>
                  </div>
                  <ul className="mt-3.5 sm:mt-4 space-y-1.5 border-t border-slate-200 dark:border-slate-800/80 pt-3 text-xs sm:text-[15px] text-slate-700 dark:text-slate-300">
                    {concept.keyTakeaways.map((kt) => (
                      <li key={kt}>• <MathText text={kt} /></li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </MobileCollapsibleBlock>
        </div>
      </section>

      {/* 6 & 7. Mathematical Equations & Derivations */}
      <section
        id="section-equations"
        className={`min-w-0 rounded-2xl border bg-white shadow-2xs dark:shadow-none dark:bg-[#0b1120] p-4 sm:p-8 transition-all duration-500 ${getHighlightClass('section-equations')}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl sm:text-[28px] font-bold text-slate-900 dark:text-white">
            Mathematical Equations &amp; Derivations
          </h2>

          {topic.id === 'ch3-topic-1' && (
            <div
              className="inline-flex rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-[#070b16] p-1 text-xs sm:text-sm"
              role="group"
              aria-label="Select active angle modulation mode for equations"
            >
              <button
                type="button"
                onClick={() => setAngleMode('fm')}
                className={`min-h-[44px] sm:min-h-[38px] rounded-lg px-3.5 sm:px-4 py-1.5 font-medium transition-colors cursor-pointer ${
                  angleMode === 'fm'
                    ? 'bg-cyan-700 text-white dark:bg-cyan-500 dark:text-slate-950 font-semibold'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                FM Equations
              </button>
              <button
                type="button"
                onClick={() => setAngleMode('pm')}
                className={`min-h-[44px] sm:min-h-[38px] rounded-lg px-3.5 sm:px-4 py-1.5 font-medium transition-colors cursor-pointer ${
                  angleMode === 'pm'
                    ? 'bg-cyan-700 text-white dark:bg-cyan-500 dark:text-slate-950 font-semibold'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                PM Equations
              </button>
            </div>
          )}
        </div>

        <div className="mt-4 sm:mt-6 space-y-4 sm:space-y-5 min-w-0">
          {displayedEquations.map((eq) => (
            <div
              key={eq.id}
              id={eq.id}
              className={`min-w-0 rounded-xl border bg-slate-50 dark:bg-[#070b16] p-4 sm:p-6 transition-all duration-500 ${getHighlightClass(eq.id)}`}
            >
              <div className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">{eq.name}</div>
              <div className="my-2.5 sm:my-3.5 max-w-full overflow-x-auto rounded-lg border border-slate-200 bg-white text-slate-900 dark:border-transparent dark:bg-[#050811] dark:text-slate-100 px-3 sm:px-4 py-2.5 sm:py-3.5">
                <MathFormula latex={eq.latex} displayMode />
              </div>
              <p className="text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-200">
                <span className="font-semibold text-cyan-800 dark:text-cyan-300">Physical Meaning:</span>{' '}
                {eq.physicalInterpretation}
              </p>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs sm:text-[15px] text-slate-700 dark:text-slate-300">
                {eq.variables.map((v) => (
                  <span key={v.symbol}>
                    <MathFormula latex={v.symbol} className="text-slate-900 dark:text-white" />: {v.meaning}
                    {v.unit ? ` (${v.unit})` : ''}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>

        {displayedDerivations.length > 0 && (
          <div id="section-derivations" className="mt-5 sm:mt-7 border-t border-slate-200 dark:border-slate-800 pt-5 sm:pt-7">
            <MobileCollapsibleBlock
              title={`Step-by-Step Derivation (${displayedDerivations.length} steps)`}
              subtitle="Expand proof steps & intermediate math"
              isOpen={Boolean(mobileOpenSections.derivations)}
              onToggle={() => toggleMobileSection('derivations')}
            >
              <h3 className="hidden md:block font-display text-xl font-semibold text-slate-900 dark:text-white">
                Step-by-Step Derivation
              </h3>
              <div className="mt-2 md:mt-4 space-y-3.5 sm:space-y-4">
                {displayedDerivations.map((step) => {
                  const stepDomId = `${topic.id}-step-${step.stepNumber}`;
                  return (
                    <div
                      key={step.stepNumber}
                      id={stepDomId}
                      className={`rounded-xl border bg-slate-50 dark:bg-[#070b16] p-4 sm:p-5 transition-all duration-500 ${
                        highlightedId === stepDomId
                          ? 'border-cyan-600 ring-2 ring-cyan-500/60 shadow-[0_0_24px_rgba(8,145,178,0.14)] dark:border-cyan-400 dark:ring-cyan-400/75 dark:shadow-[0_0_24px_rgba(34,211,238,0.16)]'
                          : 'border-slate-200 dark:border-slate-800/80'
                      }`}
                    >
                      <div className="text-xs sm:text-sm font-mono font-semibold text-cyan-700 dark:text-cyan-400">
                        Step {step.stepNumber} · {step.title}
                      </div>
                      <p className="mt-1.5 sm:mt-2 text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-200"><MathText text={step.explanation} /></p>
                      <div className="mt-2.5 sm:mt-3 rounded-lg border border-slate-200 bg-white text-slate-900 dark:border-transparent dark:bg-[#050811] dark:text-slate-100 px-3 sm:px-4 py-2.5 sm:py-3 min-w-0">
                        <MathFormula latex={step.latex} displayMode />
                      </div>
                    </div>
                  );
                })}
              </div>
            </MobileCollapsibleBlock>
          </div>
        )}
      </section>

      {/* 8, 9, 10. Visual Explanation & Interactive Topic Simulation */}
      {topic.simulation && (
        <section
          id="section-simulation"
          className={`min-w-0 rounded-2xl border bg-white shadow-2xs dark:shadow-none dark:bg-[#0b1120] p-4 sm:p-8 transition-all duration-500 ${getHighlightClass('section-simulation')}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
            <div>
              <h2 className="font-display text-xl sm:text-[28px] font-bold text-slate-900 dark:text-white">
                {topic.simulation.title}
              </h2>
              <p className="mt-1 sm:mt-1.5 text-sm sm:text-base text-slate-600 dark:text-slate-300">{topic.visualExplanationNote}</p>
            </div>
          </div>

          {isCustomLabPreset ? (
            <div className="mt-6">
              {simData.preset === 'fourier-series-complex' && <FourierSeriesLabPanel />}
              {simData.preset === 'fourier-transform-pulse' && <FourierTransformPulsePanel />}
              {simData.preset === 'hilbert-transform-lab' && <HilbertTransformLabPanel />}
              {simData.preset === 'am-family-compare' && <AmComparisonLabPanel />}
              {simData.preset === 'angle-fundamentals' && (
                <AngleModulationPanel activeMode={angleMode} onModeChange={setAngleMode} />
              )}
              {simData.preset === 'bessel-carson-lab' && <BesselCarsonLabPanel />}
            </div>
          ) : (
            <>
              {/* Topic Parameter Controls */}
              <div className="mt-6 grid gap-4 rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#070b16] p-5 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label htmlFor="topic-waveform-select" className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                    Baseband Waveform
                  </label>
                  <select
                    id="topic-waveform-select"
                    value={waveform}
                    onChange={(e) => setWaveform(e.target.value as WaveformType)}
                className="mt-2 w-full rounded-lg border border-slate-300 bg-white text-slate-900 dark:border-slate-700 dark:bg-[#0b1120] px-3 py-2 text-sm dark:text-slate-100"
              >
                <option value="sine" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Sinusoidal</option>
                <option value="square" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Square Wave</option>
                <option value="triangle" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Triangle Wave</option>
                <option value="pulse" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Rectangular Pulse</option>
              </select>
            </div>

            <div>
              <div className="flex justify-between text-xs">
                <label htmlFor="topic-freq-slider" className="font-medium text-slate-700 dark:text-slate-300">
                  Message Frequency
                </label>
                <span className="font-mono text-cyan-700 dark:text-cyan-300 tabular-nums">{frequencyHz} Hz</span>
              </div>
              <input
                id="topic-freq-slider"
                type="range"
                min={16}
                max={96}
                step={8}
                value={frequencyHz}
                onChange={(e) => setFrequencyHz(Number(e.target.value))}
                className="moged-slider mt-3 w-full"
              />
            </div>

                {simData.preset === 'fourier-gibbs' || simData.preset === 'waveform-explorer' ? (
                  <div>
                    <div className="flex justify-between text-xs">
                      <label htmlFor="topic-harmonics-slider" className="font-medium text-slate-700 dark:text-slate-300">
                        Fourier Harmonics (N)
                      </label>
                      <span className="font-mono text-cyan-700 dark:text-cyan-300 tabular-nums">{harmonicsCount}</span>
                    </div>
                    <input
                      id="topic-harmonics-slider"
                      type="range"
                      min={1}
                      max={35}
                      step={1}
                      value={harmonicsCount}
                      onChange={(e) => setHarmonicsCount(Number(e.target.value))}
                      className="moged-slider mt-3 w-full"
                    />
                  </div>
                ) : simData.preset === 'dsb-sc' ? (
                  <div className="space-y-3">
                    <div>
                      <label htmlFor="topic-demod-select" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Receiver Detector
                      </label>
                      <select
                        id="topic-demod-select"
                        value={demodOverride}
                        onChange={(e) => setDemodOverride(e.target.value as 'envelope' | 'coherent')}
                        className="mt-1.5 w-full rounded-md border border-slate-300 bg-white text-slate-900 dark:border-slate-700 dark:bg-[#0b1120] px-3 py-2 text-xs dark:text-slate-100"
                      >
                        <option value="coherent" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Coherent LO (Exact Recovery)</option>
                        <option value="envelope" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Envelope Detector (Rectified Distortion)</option>
                      </select>
                    </div>
                    <div>
                      <div className="flex justify-between text-xs">
                        <label htmlFor="topic-dsb-lo-slider" className="font-medium text-slate-700 dark:text-slate-300">
                          LO Phase Error (Δφ)
                        </label>
                        <span className="font-mono text-cyan-700 dark:text-cyan-300 tabular-nums">{loPhaseErrorDeg}°</span>
                      </div>
                      <input
                        id="topic-dsb-lo-slider"
                        type="range"
                        min={0}
                        max={90}
                        step={5}
                        value={loPhaseErrorDeg}
                        onChange={(e) => setLoPhaseErrorDeg(Number(e.target.value))}
                        className="moged-slider mt-2 w-full"
                      />
                    </div>
                  </div>
                ) : simData.preset === 'ssb-usb' ? (
                  <div>
                    <label htmlFor="topic-ssb-select" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Sideband Selection
                    </label>
                    <select
                      id="topic-ssb-select"
                      value={schemeOverride === 'ssb-lsb' ? 'ssb-lsb' : 'ssb-usb'}
                      onChange={(e) => setSchemeOverride(e.target.value as 'ssb-usb' | 'ssb-lsb')}
                      className="mt-1.5 w-full rounded-md border border-slate-300 bg-white text-slate-900 dark:border-slate-700 dark:bg-[#0b1120] px-3 py-2 text-xs dark:text-slate-100"
                    >
                      <option value="ssb-usb" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Upper Sideband (fc + fm)</option>
                      <option value="ssb-lsb" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Lower Sideband (fc − fm)</option>
                    </select>
                  </div>
                ) : simData.preset === 'vsb-modulation' ? (
                  <div className="rounded-md border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0b1120] p-2.5 text-[11px] text-slate-700 dark:text-slate-300">
                    <div className="font-medium text-cyan-800 dark:text-cyan-300">VSB Filter Condition</div>
                    <div className="mt-1 font-mono text-slate-600 dark:text-slate-400">
                      H(fc + f) + H(fc − f) = 1
                    </div>
                  </div>
                ) : simData.preset === 'lo-phase-error' ? (
                  <div>
                    <div className="flex justify-between text-xs">
                      <label htmlFor="topic-lo-slider" className="font-medium text-slate-700 dark:text-slate-300">
                        LO Phase Sync Error (Δφ)
                      </label>
                      <span className="font-mono text-cyan-700 dark:text-cyan-300 tabular-nums">{loPhaseErrorDeg}°</span>
                    </div>
                    <input
                      id="topic-lo-slider"
                      type="range"
                      min={0}
                      max={90}
                      step={5}
                      value={loPhaseErrorDeg}
                      onChange={(e) => setLoPhaseErrorDeg(Number(e.target.value))}
                      className="moged-slider mt-3 w-full"
                    />
                  </div>
                ) : simData.preset === 'scheme-snr-compare' ? (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="topic-scheme-select" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Modulation Scheme
                      </label>
                      <select
                        id="topic-scheme-select"
                        value={schemeOverride}
                        onChange={(e) =>
                          setSchemeOverride(
                            e.target.value as 'am' | 'dsb-sc' | 'ssb-usb' | 'vsb' | 'fm' | 'pm'
                          )
                        }
                        className="mt-1.5 w-full rounded-md border border-slate-300 bg-white text-slate-900 dark:border-slate-700 dark:bg-[#0b1120] px-2.5 py-2 text-xs dark:text-slate-100"
                      >
                        <option value="am" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Conventional AM</option>
                        <option value="dsb-sc" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">DSB-SC</option>
                        <option value="ssb-usb" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">SSB-USB</option>
                        <option value="vsb" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">VSB</option>
                        <option value="fm" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Wideband FM</option>
                        <option value="pm" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Phase Mod (PM)</option>
                      </select>
                    </div>
                    <div>
                      <div className="flex justify-between text-xs">
                        <label htmlFor="topic-cmp-snr" className="font-medium text-slate-700 dark:text-slate-300">
                          Channel SNR
                        </label>
                        <span className="font-mono text-cyan-700 dark:text-cyan-300 tabular-nums">{snrDb} dB</span>
                      </div>
                      <input
                        id="topic-cmp-snr"
                        type="range"
                        min={2}
                        max={30}
                        step={1}
                        value={snrDb}
                        onChange={(e) => setSnrDb(Number(e.target.value))}
                        className="moged-slider mt-3 w-full"
                      />
                    </div>
                  </div>
                ) : simData.preset === 'awgn-snr' ? (
                  <div>
                    <div className="flex justify-between text-xs">
                      <label htmlFor="topic-snr-slider" className="font-medium text-slate-700 dark:text-slate-300">
                        Channel SNR
                      </label>
                      <span className="font-mono text-cyan-700 dark:text-cyan-300 tabular-nums">{snrDb} dB</span>
                    </div>
                    <input
                      id="topic-snr-slider"
                      type="range"
                      min={2}
                      max={30}
                      step={1}
                      value={snrDb}
                      onChange={(e) => setSnrDb(Number(e.target.value))}
                      className="moged-slider mt-3 w-full"
                    />
                  </div>
                ) : (
                  <div>
                    <div className="flex justify-between text-xs">
                      <label htmlFor="topic-mod-slider" className="font-medium text-slate-700 dark:text-slate-300">
                        {simData.preset === 'am-modulation'
                          ? 'Modulation Index (μ)'
                          : simData.preset === 'pm-modulation'
                          ? 'Phase Deviation (kp·Am)'
                          : 'FM Index (β)'}
                      </label>
                      <span className="font-mono text-cyan-700 dark:text-cyan-300 tabular-nums">{modIndex.toFixed(2)}</span>
                    </div>
                    <input
                      id="topic-mod-slider"
                      type="range"
                      min={0.2}
                      max={simData.preset === 'am-modulation' ? 1.6 : 5.0}
                      step={0.1}
                      value={modIndex}
                      onChange={(e) => setModIndex(Number(e.target.value))}
                      className="moged-slider mt-3 w-full"
                    />
                  </div>
                )}

                {simData.cfg.txRx.modulation !== 'baseband' && (
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <label htmlFor="topic-fc-slider" className="font-medium text-slate-700 dark:text-slate-300">
                        Carrier Frequency (fc)
                      </label>
                      <div className="flex items-center gap-1">
                        <input
                          id="topic-fc-number"
                          aria-label="Carrier Frequency (fc) in Hz"
                          type="number"
                          min={200}
                          max={2400}
                          step={20}
                          value={carrierFreqHz}
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            if (Number.isFinite(v)) {
                              setCarrierFreqHz(Math.min(2400, Math.max(200, v)));
                            }
                          }}
                          className="w-16 rounded border border-slate-300 bg-white text-cyan-800 dark:border-slate-700 dark:bg-[#0b1120] px-1.5 py-0.5 text-right font-mono text-xs dark:text-cyan-300 tabular-nums"
                        />
                        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">Hz</span>
                      </div>
                    </div>
                    <input
                      id="topic-fc-slider"
                      type="range"
                      min={200}
                      max={2400}
                      step={20}
                      value={carrierFreqHz}
                      onChange={(e) => setCarrierFreqHz(Number(e.target.value))}
                      className="moged-slider mt-2.5 w-full"
                    />
                  </div>
                )}
              </div>

              {/* Live Plots */}
              <div className="mt-4 sm:mt-6 space-y-4 sm:space-y-5">
                <OscilloscopePlot samples={simData.result.samples} visibleTraces={visibleTraces} heightClass="h-56 sm:h-80" />
                <div className="grid gap-4 sm:gap-5 md:grid-cols-2">
                  <SpectrumPlot
                    spectrum={simData.result.spectrum}
                    carrierFreqHz={
                      simData.cfg.txRx.modulation === 'baseband'
                        ? 0
                        : simData.cfg.txRx.carrierFrequencyHz
                    }
                    carsonBandwidthHz={simData.result.measurements.carsonBandwidthHz}
                    bandwidthStartHz={simData.result.measurements.bandwidthStartHz}
                    bandwidthEndHz={simData.result.measurements.bandwidthEndHz}
                    maxDisplayFreqHz={maxSpectrumDisplayHz}
                    heightClass="h-52 sm:h-76"
                  />
                  <IQPhasorPlot trajectory={simData.result.iqTrajectory} heightClass="h-52 sm:h-76" />
                </div>
              </div>

              {/* Real-time Numerical Readouts */}
              <div className="mt-4 sm:mt-5 grid grid-cols-2 gap-3 sm:gap-4 rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#070b16] p-3.5 sm:p-5 sm:grid-cols-4">
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">Tx Power</div>
                  <div className="mt-0.5 sm:mt-1 font-mono text-base sm:text-lg font-semibold text-slate-900 dark:text-white tabular-nums truncate">
                    {simData.result.measurements.txPowerW.toFixed(3)} W
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">Carson / Occ. BW</div>
                  <div className="mt-0.5 sm:mt-1 font-mono text-base sm:text-lg font-semibold text-cyan-700 dark:text-cyan-300 tabular-nums truncate">
                    {simData.result.measurements.carsonBandwidthHz.toFixed(0)} Hz
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">Pre-Det SNR</div>
                  <div className="mt-0.5 sm:mt-1 font-mono text-base sm:text-lg font-semibold text-slate-900 dark:text-white tabular-nums truncate">
                    {simData.cfg.channel.awgnEnabled
                      ? `${simData.result.measurements.preDetectionSnrDb.toFixed(1)} dB`
                      : '∞ (Noiseless)'}
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">Output SINAD</div>
                  <div className="mt-0.5 sm:mt-1 font-mono text-base sm:text-lg font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums truncate">
                    {simData.result.measurements.outputSinadDb.toFixed(1)} dB
                  </div>
                </div>
              </div>
            </>
          )}
        </section>
      )}

      {/* 11 & 12. Practical Applications & Worked Examples */}
      <section className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2 min-w-0">
        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] p-4 sm:p-7">
          <MobileCollapsibleBlock
            title={`Practical Applications (${topic.practicalApplications.length})`}
            subtitle={topic.practicalApplications[0]?.system}
            isOpen={Boolean(mobileOpenSections.apps)}
            onToggle={() => toggleMobileSection('apps')}
          >
            <h2 className="hidden md:block font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">Practical Applications</h2>
            <div className="mt-1 md:mt-4 space-y-3 sm:space-y-3.5">
              {topic.practicalApplications.map((app) => (
                <div key={app.system} className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#070b16] p-3.5 sm:p-4.5">
                  <div className="text-sm sm:text-base font-semibold text-cyan-800 dark:text-cyan-300">{app.system}</div>
                  <p className="mt-1 text-sm sm:text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">{app.role}</p>
                </div>
              ))}
            </div>
          </MobileCollapsibleBlock>
        </div>

        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] p-4 sm:p-7">
          <MobileCollapsibleBlock
            title={`Worked Examples (${topic.workedExamples.length})`}
            subtitle={topic.workedExamples[0]?.title}
            isOpen={Boolean(mobileOpenSections.examples)}
            onToggle={() => toggleMobileSection('examples')}
          >
            <h2 className="hidden md:block font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">Worked Examples</h2>
            <div className="mt-1 md:mt-4 space-y-3.5 sm:space-y-4">
              {topic.workedExamples.map((ex) => (
                <div key={ex.id} className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#070b16] p-3.5 sm:p-4.5">
                  <div className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">{ex.title}</div>
                  <p className="mt-1 text-sm sm:text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">{ex.problemStatement}</p>
                  <div className="mt-3 space-y-2 text-sm sm:text-[15px] text-slate-700 dark:text-slate-200">
                    {ex.steps.map((s) => (
                      <div key={s.label} className="min-w-0">
                        <span className="font-medium text-cyan-800 dark:text-cyan-300"><MathText text={s.label} />:</span> <MathText text={s.explanation} />
                        {s.mathLatex && (
                          <div className="mt-1.5 max-w-full rounded-lg border border-slate-200 bg-white text-slate-900 dark:border-transparent dark:bg-[#050811] dark:text-slate-100 px-3 py-2 min-w-0">
                            <MathFormula latex={s.mathLatex} displayMode />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 border-t border-slate-200 dark:border-slate-800 pt-2.5 text-sm sm:text-[15px] font-semibold text-emerald-700 dark:text-emerald-400">
                    Answer: {ex.finalAnswer}
                  </div>
                </div>
              ))}
            </div>
          </MobileCollapsibleBlock>
        </div>
      </section>

      {/* 12.5 Engineering Trade-off Lab Comparison for Topic */}
      {topicComparisons.length > 0 && (
        <section className="min-w-0 space-y-4">
          {topicComparisons.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar rounded-2xl border border-slate-200 bg-white shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] p-3 sm:p-3.5 md:flex-wrap">
              <span className="px-2 text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0">
                Topic Comparisons:
              </span>
              {topicComparisons.map((cmp, idx) => (
                <button
                  key={cmp.id}
                  type="button"
                  onClick={() => setActiveCmpIndex(idx)}
                  className={`min-h-[44px] sm:min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeCmpIndex === idx
                      ? 'bg-cyan-50 text-cyan-800 dark:bg-cyan-500/15 dark:text-cyan-300'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white'
                  }`}
                >
                  {cmp.title}
                </button>
              ))}
            </div>
          )}
          <TradeoffComparisonModule
            comparison={topicComparisons[activeCmpIndex] ?? topicComparisons[0]}
            onOpenInLabHub={onOpenInTradeoffLab}
          />
        </section>
      )}

      {/* 13 & 14. Common Misconceptions & Exercises */}
      {(topic.misconceptions.length > 0 || topic.exercises.length > 0) && (
      <section className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2 min-w-0">
        {topic.misconceptions.length > 0 && (
        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] p-4 sm:p-7">
          <MobileCollapsibleBlock
            title={`Common Misconceptions (${topic.misconceptions.length})`}
            subtitle={topic.misconceptions[0]?.myth}
            isOpen={Boolean(mobileOpenSections.misconceptions)}
            onToggle={() => toggleMobileSection('misconceptions')}
          >
            <h2 className="hidden md:block font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">Common Misconceptions</h2>
            <div className="mt-1 md:mt-4 space-y-3.5 sm:space-y-4">
              {topic.misconceptions.map((m) => (
                <div key={m.id} className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#070b16] p-3.5 sm:p-4.5 text-sm sm:text-[15px] space-y-1.5 sm:space-y-2">
                  <div className="text-amber-800 dark:text-amber-300 font-semibold">Misconception: {m.myth}</div>
                  <div className="text-slate-800 dark:text-slate-100 leading-relaxed">Engineering Reality: <MathText text={m.reality} /></div>
                  <div className="text-slate-600 dark:text-slate-300 leading-relaxed">Impact: {m.engineeringConsequence}</div>
                </div>
              ))}
            </div>
          </MobileCollapsibleBlock>
        </div>
        )}

        {topic.exercises.length > 0 && (
        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] p-4 sm:p-7">
          <MobileCollapsibleBlock
            title={`Practice Exercises (${topic.exercises.length})`}
            subtitle="Self-study problems with hints & solutions"
            isOpen={Boolean(mobileOpenSections.exercises)}
            onToggle={() => toggleMobileSection('exercises')}
          >
            <h2 className="hidden md:block font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">Practice Exercises</h2>
            <div className="mt-1 md:mt-4 space-y-3.5 sm:space-y-4">
              {topic.exercises.map((exe) => {
                const revealed = Boolean(revealedHints[exe.id]);
                return (
                  <div key={exe.id} className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#070b16] p-3.5 sm:p-4.5 text-sm sm:text-[15px]">
                    <p className="leading-relaxed text-slate-800 dark:text-slate-100"><MathText text={exe.prompt} /></p>
                    <button
                      type="button"
                      onClick={() =>
                        setRevealedHints((prev) => ({ ...prev, [exe.id]: !prev[exe.id] }))
                      }
                      className="mt-2.5 sm:mt-3 inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-2 text-xs sm:text-sm font-semibold text-cyan-700 hover:text-cyan-800 dark:text-cyan-400 dark:hover:text-cyan-300 cursor-pointer"
                    >
                      <Lightbulb className="h-4 w-4" aria-hidden="true" />
                      <span>{revealed ? 'Hide Hint & Solution' : 'Reveal Hint & Solution'}</span>
                    </button>
                    {revealed && (
                      <div className="mt-3 space-y-2 border-t border-slate-200 dark:border-slate-800 pt-3 text-slate-700 dark:text-slate-200 leading-relaxed">
                        <div>Hint: <MathText text={exe.hint} /></div>
                        <div className="text-emerald-700 dark:text-emerald-400">Solution: <MathText text={exe.solutionSummary} /></div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </MobileCollapsibleBlock>
        </div>
        )}
      </section>
      )}

      {/* 15. Knowledge Check */}
      {topic.knowledgeCheck.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] p-4 sm:p-8">
          <div className="flex items-center gap-2.5">
            <HelpCircle className="h-5 w-5 sm:h-5.5 sm:w-5.5 text-cyan-700 dark:text-cyan-400 shrink-0" aria-hidden="true" />
            <h2 className="font-display text-xl sm:text-[26px] font-bold text-slate-900 dark:text-white">Knowledge Check</h2>
          </div>

          <div className="mt-4 sm:mt-5 space-y-4 sm:space-y-6">
            {topic.knowledgeCheck.map((q) => {
              const selectedIdx = quizSelection[q.id];
              const answered = selectedIdx !== undefined;
              const isCorrect = selectedIdx === q.correctIndex;

              return (
                <div key={q.id} className="rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#070b16] p-4 sm:p-6">
                  <p className="text-[15px] sm:text-lg font-medium text-slate-900 dark:text-white leading-relaxed"><MathText text={q.prompt} /></p>
                  <div className="mt-3.5 sm:mt-4 grid gap-2.5 sm:gap-3 sm:grid-cols-2">
                    {q.options.map((opt, idx) => {
                      const isPicked = selectedIdx === idx;
                      let btnStyle =
                        'border-slate-200 bg-white text-slate-800 hover:border-slate-400 dark:border-slate-800 dark:bg-[#0b1120] dark:text-slate-200 dark:hover:border-slate-600';
                      if (answered) {
                        if (idx === q.correctIndex) {
                          btnStyle = 'border-emerald-600/60 bg-emerald-50 text-emerald-900 dark:border-emerald-500/60 dark:bg-emerald-500/10 dark:text-emerald-200';
                        } else if (isPicked) {
                          btnStyle = 'border-rose-600/60 bg-rose-50 text-rose-900 dark:border-rose-500/60 dark:bg-rose-500/10 dark:text-rose-200';
                        }
                      }

                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() =>
                            setQuizSelection((prev) => ({ ...prev, [q.id]: idx }))
                          }
                          className={`min-h-[46px] rounded-xl border px-3.5 sm:px-4 py-2.5 sm:py-3 text-left text-sm sm:text-[15px] font-medium transition-colors cursor-pointer ${btnStyle}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {answered && (
                    <div
                      className={`mt-3.5 sm:mt-4 text-sm sm:text-[15px] leading-relaxed ${
                        isCorrect ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-800 dark:text-amber-300'
                      }`}
                    >
                      {isCorrect ? 'Correct: ' : 'Review: '}
                      <MathText text={q.explanation} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 16. Summary & References */}
      {(topic.summary.length > 0 || topic.references.length > 0) && (
      <section className="rounded-2xl border border-slate-200 bg-white shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] p-4 sm:p-8">
        <MobileCollapsibleBlock
          title="Topic Summary & References"
          subtitle={`${topic.summary.length} key takeaways · ${topic.references.length} refs`}
          isOpen={Boolean(mobileOpenSections.summary)}
          onToggle={() => toggleMobileSection('summary')}
        >
          <h2 className="hidden md:block font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">Topic Summary &amp; References</h2>
          <ul className="mt-1 md:mt-3.5 space-y-2 text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-200">
            {topic.summary.map((s) => (
              <li key={s}>• <MathText text={s} /></li>
            ))}
          </ul>
          <div className="mt-4 border-t border-slate-200 dark:border-slate-800 pt-3.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            References:{' '}
            {topic.references.map((r) => `${r.title} (${r.authorOrSource})`).join(' · ')}
          </div>
        </MobileCollapsibleBlock>
      </section>
      )}
    </div>
  );
}
