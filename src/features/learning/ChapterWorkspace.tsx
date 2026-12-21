import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FlaskConical,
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
import { AnalogNoisePerformancePanel } from '../../components/lab/AnalogNoisePerformancePanel';
import { AngleModulationPanel } from '../../components/lab/AngleModulationPanel';
import { AwgnChannelLabPanel } from '../../components/lab/AwgnChannelLabPanel';
import { BesselCarsonLabPanel } from '../../components/lab/BesselCarsonLabPanel';
import { ContinuousConvolutionLabPanel } from '../../components/lab/ContinuousConvolutionLabPanel';
import { EnergyPowerSymmetryLabPanel } from '../../components/lab/EnergyPowerSymmetryLabPanel';
import { FmPreDeEmphasisLabPanel } from '../../components/lab/FmPreDeEmphasisLabPanel';
import { FourierPropertiesLabPanel } from '../../components/lab/FourierPropertiesLabPanel';
import { FourierSeriesLabPanel } from '../../components/lab/FourierSeriesLabPanel';
import { FourierTransformPulsePanel } from '../../components/lab/FourierTransformPulsePanel';
import { HilbertTransformLabPanel } from '../../components/lab/HilbertTransformLabPanel';
import { PllFmThresholdLabPanel } from '../../components/lab/PllFmThresholdLabPanel';
import { RadioLinkBudgetLabPanel } from '../../components/lab/RadioLinkBudgetLabPanel';
import { SignalChainAnimator } from '../../components/lab/SignalChainAnimator';
import { SimulationPlaybackBar } from '../../components/lab/SimulationPlaybackBar';
import { SuperhetReceiverLabPanel } from '../../components/lab/SuperhetReceiverLabPanel';
import { useSimulationPlayback } from '../../hooks/useSimulationPlayback';
import { getChapterById } from '../../content/registry/curriculumRegistry';
import { getTradeoffsByTopicId } from '../../content/tradeoffs/tradeoffRegistry';
import type { AngleMode } from '../../simulation-engine/angleModulation';
import {
  createDefaultSimulationConfig,
  ensureAdequateSampling,
  runSimulation,
} from '../../simulation-engine/engine';
import { QuizModal } from '../../components/quiz/QuizModal';
import { QuizTriggerCard } from '../../components/quiz/QuizTriggerCard';
import {
  getQuizByTopicId,
  getSectionQuiz,
  loadQuizProgress,
} from '../../content/quizzes/quizRegistry';
import { scrollIntoViewRespectingMotion } from '../../utils/motion';
import type { TopicModule } from '../../types/curriculum';
import type { QuizBestResult, QuizModule, QuizProgressMap, QuizStudyLink } from '../../types/quiz';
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
        scrollIntoViewRespectingMotion(el, 'center');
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
        <h1 className="ml-h1">Chapter Not Found</h1>
        <button
          type="button"
          onClick={() => onNavigate('chapters')}
          className="ml-btn-primary mt-5 min-h-[44px] rounded-xl px-5 py-2.5 text-[15px]"
        >
          Back to Chapters
        </button>
      </div>
    );
  }

  // Planned chapter syllabus view (Chapters 5-7)
  if (chapter.status === 'planned' || chapter.topics.length === 0) {
    return (
      <div className="moged-container py-6 sm:py-8 lg:py-10 space-y-5 sm:space-y-6">
        <button
          type="button"
          onClick={() => onNavigate('chapters')}
          className="ml-btn-quiet !px-0 hover:!bg-transparent hover:!text-[var(--ml-accent-text)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>All Chapters</span>
        </button>

        <div className="ml-card rounded-2xl border p-5 sm:p-8 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[var(--ml-text-muted)]">
            <span className="font-mono font-semibold text-[var(--ml-accent-text)]">Chapter {chapter.number}</span>
            <span aria-hidden="true">·</span>
            <span className="text-amber-700 dark:text-amber-300 font-medium">Planned ({chapter.milestone})</span>
            <span aria-hidden="true">·</span>
            <span>Schema v{chapter.version}</span>
          </div>
          <h1 className="ml-h1 mt-2">
            {chapter.title}
          </h1>
          <p className="ml-label mt-1.5 sm:mt-2">{chapter.subtitle}</p>
          <p className="ml-body mt-3 sm:mt-4 max-w-4xl">
            {chapter.description}
          </p>

          <div className="mt-6 sm:mt-8 grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2">
            <div
              id="planned-syllabus"
              className={`ml-panel min-w-0 rounded-xl border p-4 sm:p-6 transition-all duration-500 ${
                highlightedPlannedId === 'planned-syllabus'
                  ? 'border-[#087f8c] ring-2 ring-[#087f8c]/45 dark:border-[#35c6c8] dark:ring-[#35c6c8]/65'
                  : 'border-[var(--ml-border)]'
              }`}
            >
              <h2 className="ml-h3">Planned Topic Outline</h2>
              <ul className="ml-body-sm mt-3 sm:mt-4 space-y-2">
                {chapter.topicTitles.map((t, i) => (
                  <li key={t}>
                    {i + 1}. {t}
                  </li>
                ))}
              </ul>
            </div>
            <div
              id="planned-objectives"
              className={`ml-panel min-w-0 rounded-xl border p-4 sm:p-6 transition-all duration-500 ${
                highlightedPlannedId === 'planned-objectives'
                  ? 'border-[#087f8c] ring-2 ring-[#087f8c]/45 dark:border-[#35c6c8] dark:ring-[#35c6c8]/65'
                  : 'border-[var(--ml-border)]'
              }`}
            >
              <h2 className="ml-h3">Learning Objectives &amp; Prerequisites</h2>
              <ul className="ml-body-sm mt-3 sm:mt-4 space-y-2">
                {chapter.objectives.map((obj) => (
                  <li key={obj.id}>
                    <span className="font-mono text-[var(--ml-accent-text)]">{obj.code}:</span> {obj.statement}
                  </li>
                ))}
              </ul>
              <div className="ml-label mt-4 sm:mt-5 border-t border-[var(--ml-border)] pt-3">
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
    <div className="moged-container py-5 sm:py-8 lg:py-10">
      {/* Top Breadcrumb */}
      <div className="mb-5 sm:mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ml-border)] pb-3.5 sm:pb-4">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-sm sm:text-[15px] min-w-0">
          <button
            type="button"
            onClick={() => onNavigate('chapters')}
            className="ml-btn-quiet !px-0 hover:!bg-transparent hover:!text-[var(--ml-accent-text)] shrink-0"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Chapters</span>
          </button>
          <span className="text-[var(--ml-text-muted)]" aria-hidden="true">/</span>
          <span className="font-medium text-[var(--ml-text-primary)] truncate max-w-[170px] sm:max-w-none">
            Ch {chapter.number}: {chapter.title}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('laboratory')}
          className="ml-btn-secondary !min-h-[40px] !rounded-lg !px-3.5 !py-1.5 !text-xs sm:!text-sm !text-[var(--ml-accent-text)] whitespace-nowrap shrink-0"
        >
          <FlaskConical className="h-4 w-4" aria-hidden="true" />
          <span className="sm:hidden">Signal Lab</span>
          <span className="hidden sm:inline">Open Full Signal Laboratory</span>
        </button>
      </div>

      {/* Mobile Compact Topic Switcher & Objectives Bar (< lg only) */}
      <div className="lg:hidden mb-4 space-y-2.5">
        <div className="ml-card rounded-2xl border p-3.5">
          <div className="flex items-center justify-between gap-2 text-xs text-[var(--ml-text-muted)] mb-2">
            <span className="font-mono font-semibold text-[var(--ml-accent-text)]">
              Topic {activeIndex + 1} of {chapter.topics.length}
            </span>
            <button
              type="button"
              onClick={() => setShowMobileObjectives((v) => !v)}
              aria-expanded={showMobileObjectives}
              className="ml-btn-quiet !min-h-[36px] !px-2.5 !py-1 !text-xs border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)]"
            >
              <span>Objectives ({chapter.objectives.length})</span>
              {showMobileObjectives ? (
                <ChevronUp className="h-4 w-4 text-[var(--ml-accent-text)]" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 text-[var(--ml-accent-text)]" aria-hidden="true" />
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
              className="ml-select flex-1 min-w-0 font-medium cursor-pointer"
            >
              {chapter.topics.map((t, idx) => (
                <option key={t.id} value={t.id} className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">
                  {idx + 1}. {t.title} {completedTopicIds.includes(t.id) ? '✓' : ''}
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={!prevTopic}
              onClick={() => prevTopic && onSelectTopic(prevTopic.id)}
              aria-label="Previous topic"
              className="ml-btn-icon !h-11 !w-11 shrink-0"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={!nextTopic}
              onClick={() => nextTopic && onSelectTopic(nextTopic.id)}
              aria-label="Next topic"
              className="ml-btn-icon !h-11 !w-11 shrink-0 !border-[#087f8c]/45 !bg-[#e3f4f6] !text-[var(--ml-accent-text)] dark:!border-[#35c6c8]/45 dark:!bg-[#35c6c8]/12"
            >
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {showMobileObjectives && (
            <ul className="mt-3 space-y-2 border-t border-[var(--ml-border)] pt-3 text-xs sm:text-sm text-[var(--ml-text-body)]">
              {chapter.objectives.map((o) => (
                <li key={o.id} className="leading-relaxed">
                  <span className="font-mono text-[var(--ml-accent-text)]">{o.code}</span> — {o.statement}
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
            <div className="ml-card rounded-2xl border p-5">
              <div className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">
                Topics · Chapter {chapter.number}
              </div>
              <nav className="mt-3.5 space-y-1.5" aria-label="Chapter topics">
                {chapter.topics.map((topic, idx) => {
                  const selected = topic.id === activeTopic?.id;
                  const done = completedTopicIds.includes(topic.id);
                  return (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => onSelectTopic(topic.id)}
                      aria-current={selected ? 'page' : undefined}
                      className={`flex w-full min-h-[42px] items-start gap-2.5 rounded-lg border-l-2 px-3 py-2 text-left text-sm font-medium transition-colors cursor-pointer ${
                        selected
                          ? 'border-l-[var(--ml-accent)] bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)] font-semibold'
                          : 'border-l-transparent text-[var(--ml-text-secondary)] hover:bg-[var(--ml-bg-subtle)] hover:text-[var(--ml-text-primary)]'
                      }`}
                    >
                      <span className="font-mono text-xs pt-0.5 opacity-75">{String(idx + 1).padStart(2, '0')}</span>
                      <span className="flex-1 leading-snug">{topic.title}</span>
                      {done && (
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400"
                          aria-label="Completed"
                        />
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="ml-card rounded-2xl border p-5 text-sm text-[var(--ml-text-body)]">
              <div className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">
                Chapter Objectives
              </div>
              <ul className="mt-3 divide-y divide-[var(--ml-border-subtle)]">
                {chapter.objectives.map((o) => (
                  <li key={o.id} className="py-2 first:pt-0 last:pb-0 leading-relaxed">
                    <span className="font-mono text-xs font-semibold text-[var(--ml-accent-text)]">{o.code}</span>
                    <span className="mx-1.5 text-[var(--ml-text-muted)]">—</span>
                    <span>{o.statement}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </aside>

        {/* Main Topic Content Workspace */}
        {activeTopic && (
          <div className="min-w-0 space-y-5 sm:space-y-8 lg:col-span-9">
            <TopicRenderer
              topic={activeTopic}
              initialSectionId={initialSectionId}
              sectionFocusNonce={sectionFocusNonce}
              isCompleted={completedTopicIds.includes(activeTopic.id)}
              onToggleComplete={() => onToggleTopicComplete(activeTopic.id)}
              onOpenInTradeoffLab={(tradeoffId) => onNavigate('tradeoffs', { tradeoffId })}
            />

            {/* Topic Pagination */}
            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-between gap-3 sm:gap-4 border-t border-[var(--ml-border)] pt-5 sm:pt-6">
              {prevTopic ? (
                <button
                  type="button"
                  onClick={() => onSelectTopic(prevTopic.id)}
                  className="ml-btn-secondary !rounded-xl sm:justify-start"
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
                  className="ml-btn-primary min-h-[44px] rounded-xl px-5 py-2.5 text-sm sm:text-[15px]"
                >
                  <span className="truncate">Next: {nextTopic.title}</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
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
        className="ml-panel flex md:hidden min-h-[48px] w-full max-w-full items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-left transition-colors hover:border-[#c2cfe0] dark:hover:border-[#3e4856] cursor-pointer"
      >
        <div className="min-w-0 flex-1">
          <div className="font-display text-base font-bold text-[#17243a] dark:text-white leading-snug">{title}</div>
          {subtitle && !isOpen && (
            <div className="mt-0.5 text-xs text-[#52647b] dark:text-[#8793a3] truncate">{subtitle}</div>
          )}
        </div>
        {isOpen ? (
          <ChevronUp className="h-4 w-4 shrink-0 text-[#087f8c] dark:text-[#47d3d5]" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-4 w-4 shrink-0 text-[#087f8c] dark:text-[#47d3d5]" aria-hidden="true" />
        )}
      </button>

      <div className={isOpen ? 'mt-3.5 ml-reveal md:mt-0 min-w-0' : 'hidden md:block min-w-0'}>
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
  const [mobileOpenSections, setMobileOpenSections] = useState<Record<string, boolean>>({});
  const [activeQuiz, setActiveQuiz] = useState<QuizModule | null>(null);
  const [quizProgress, setQuizProgress] = useState<QuizProgressMap>(() => loadQuizProgress());

  const topicQuiz = useMemo(() => getQuizByTopicId(topic.id), [topic.id]);
  const conceptsQuiz = useMemo(() => getSectionQuiz(topic.id, 'section-concepts'), [topic.id]);
  const equationsQuiz = useMemo(() => getSectionQuiz(topic.id, 'section-equations'), [topic.id]);
  const simulationQuiz = useMemo(() => getSectionQuiz(topic.id, 'section-simulation'), [topic.id]);

  const handleQuizResultSaved = (quizId: string, result: QuizBestResult) => {
    setQuizProgress((prev) => ({ ...prev, [quizId]: result }));
  };

  const handleNavigateFromQuiz = (link: QuizStudyLink) => {
    if (!link.sectionId) return;
    if (link.sectionId === 'section-concepts' || link.sectionId === 'section-derivations') {
      setMobileOpenSections((prev) => ({
        ...prev,
        ...(link.sectionId === 'section-concepts' ? { concepts: true } : { derivations: true }),
      }));
    }
    window.setTimeout(() => {
      const target = document.getElementById(link.sectionId!);
      if (target) {
        scrollIntoViewRespectingMotion(target, 'center');
        setHighlightedId(link.sectionId!);
        window.setTimeout(() => {
          setHighlightedId((curr) => (curr === link.sectionId ? null : curr));
        }, 2800);
      }
    }, 60);
  };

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
  const [loPhaseErrorEnabled, setLoPhaseErrorEnabled] = useState<boolean>(
    Boolean(
      topic.simulation?.defaultParams.localOscPhaseErrorDeg &&
        topic.simulation.defaultParams.localOscPhaseErrorDeg !== 0
    )
  );
  const [loPhaseErrorDeg, setLoPhaseErrorDeg] = useState<number>(
    topic.simulation?.defaultParams.localOscPhaseErrorDeg ?? 0
  );
  const [loFreqErrorEnabled, setLoFreqErrorEnabled] = useState<boolean>(false);
  const [loFreqErrorHz, setLoFreqErrorHz] = useState<number>(0);
  const [attenuationDb, setAttenuationDb] = useState<number>(0);
  const [awgnEnabled, setAwgnEnabled] = useState<boolean>(
    topic.simulation?.defaultParams.awgnEnabled ?? false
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
    const defaultLoPhase = topic.simulation?.defaultParams.localOscPhaseErrorDeg ?? 0;
    setLoPhaseErrorEnabled(defaultLoPhase !== 0);
    setLoPhaseErrorDeg(defaultLoPhase);
    setLoFreqErrorEnabled(false);
    setLoFreqErrorHz(0);
    setAttenuationDb(0);
    setAwgnEnabled(topic.simulation?.defaultParams.awgnEnabled ?? false);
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
        scrollIntoViewRespectingMotion(target, 'center');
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
      cfg.txRx.demodulation = demodOverride;
      cfg.txRx.localOscPhaseErrorEnabled = loPhaseErrorEnabled;
      cfg.txRx.localOscPhaseErrorDeg = loPhaseErrorEnabled ? loPhaseErrorDeg : 0;
      cfg.txRx.localOscFreqErrorEnabled = loFreqErrorEnabled;
      cfg.txRx.localOscFreqErrorHz = loFreqErrorEnabled ? loFreqErrorHz : 0;
      cfg.channel.attenuationDb = attenuationDb;
      cfg.channel.awgnEnabled = awgnEnabled;
      cfg.channel.snrDb = snrDb;
    } else if (preset === 'dsb-sc') {
      cfg.txRx.modulation = 'dsb-sc';
      cfg.txRx.demodulation = demodOverride;
      cfg.txRx.localOscPhaseErrorEnabled = loPhaseErrorEnabled;
      cfg.txRx.localOscPhaseErrorDeg = loPhaseErrorEnabled ? loPhaseErrorDeg : 0;
      cfg.txRx.localOscFreqErrorEnabled = loFreqErrorEnabled;
      cfg.txRx.localOscFreqErrorHz = loFreqErrorEnabled ? loFreqErrorHz : 0;
      cfg.channel.attenuationDb = attenuationDb;
      cfg.channel.awgnEnabled = awgnEnabled;
      cfg.channel.snrDb = snrDb;
    } else if (preset === 'ssb-usb') {
      cfg.txRx.modulation = schemeOverride === 'ssb-lsb' ? 'ssb-lsb' : 'ssb-usb';
      cfg.txRx.demodulation = 'coherent';
      cfg.txRx.localOscPhaseErrorEnabled = loPhaseErrorEnabled;
      cfg.txRx.localOscPhaseErrorDeg = loPhaseErrorEnabled ? loPhaseErrorDeg : 0;
      cfg.txRx.localOscFreqErrorEnabled = loFreqErrorEnabled;
      cfg.txRx.localOscFreqErrorHz = loFreqErrorEnabled ? loFreqErrorHz : 0;
      cfg.channel.attenuationDb = attenuationDb;
      cfg.channel.awgnEnabled = awgnEnabled;
      cfg.channel.snrDb = snrDb;
    } else if (preset === 'vsb-modulation') {
      cfg.txRx.modulation = 'vsb';
      cfg.txRx.demodulation = 'coherent';
      cfg.txRx.localOscPhaseErrorEnabled = loPhaseErrorEnabled;
      cfg.txRx.localOscPhaseErrorDeg = loPhaseErrorEnabled ? loPhaseErrorDeg : 0;
      cfg.txRx.localOscFreqErrorEnabled = loFreqErrorEnabled;
      cfg.txRx.localOscFreqErrorHz = loFreqErrorEnabled ? loFreqErrorHz : 0;
      cfg.channel.attenuationDb = attenuationDb;
      cfg.channel.awgnEnabled = awgnEnabled;
      cfg.channel.snrDb = snrDb;
    } else if (preset === 'lo-phase-error') {
      cfg.txRx.modulation = 'dsb-sc';
      cfg.txRx.demodulation = 'coherent';
      cfg.txRx.localOscPhaseErrorEnabled = loPhaseErrorEnabled;
      cfg.txRx.localOscPhaseErrorDeg = loPhaseErrorEnabled ? loPhaseErrorDeg : 0;
      cfg.txRx.localOscFreqErrorEnabled = loFreqErrorEnabled;
      cfg.txRx.localOscFreqErrorHz = loFreqErrorEnabled ? loFreqErrorHz : 0;
      cfg.channel.attenuationDb = attenuationDb;
      cfg.channel.awgnEnabled = awgnEnabled;
      cfg.channel.snrDb = snrDb;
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
    loPhaseErrorEnabled,
    loPhaseErrorDeg,
    loFreqErrorEnabled,
    loFreqErrorHz,
    attenuationDb,
    awgnEnabled,
    snrDb,
    schemeOverride,
    demodOverride,
  ]);

  const visibleTraces: TraceKey[] = useMemo(() => {
    const showReceived = attenuationDb > 0 || awgnEnabled;
    switch (simData.preset) {
      case 'fourier-gibbs':
        return ['message', 'fourierApprox'];
      case 'am-modulation':
        if (demodOverride === 'coherent') {
          return showReceived
            ? ['transmitted', 'received', 'message', 'demodulated']
            : ['transmitted', 'message', 'demodulated'];
        }
        return showReceived
          ? ['transmitted', 'received', 'envelope', 'demodulated']
          : ['transmitted', 'envelope', 'demodulated'];
      case 'dsb-sc':
      case 'ssb-usb':
      case 'vsb-modulation':
      case 'lo-phase-error':
        return showReceived
          ? ['message', 'received', 'demodulated', 'transmitted']
          : ['message', 'demodulated', 'transmitted'];
      case 'fm-modulation':
      case 'pm-modulation':
        return ['transmitted', 'message', 'demodulated'];
      case 'awgn-snr':
      case 'scheme-snr-compare':
        return ['received', 'message', 'demodulated'];
      default:
        return ['message', 'fourierApprox'];
    }
  }, [simData.preset, attenuationDb, awgnEnabled, demodOverride]);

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
    simData.preset === 'signals-energy-power-symmetry' ||
    simData.preset === 'continuous-convolution-lab' ||
    simData.preset === 'fourier-series-complex' ||
    simData.preset === 'fourier-transform-pulse' ||
    simData.preset === 'hilbert-transform-lab' ||
    simData.preset === 'am-family-compare' ||
    simData.preset === 'angle-fundamentals' ||
    simData.preset === 'bessel-carson-lab' ||
    simData.preset === 'awgn-channel-lab' ||
    simData.preset === 'analog-noise-fom-lab' ||
    simData.preset === 'fm-pre-de-emphasis-lab' ||
    simData.preset === 'pll-fm-threshold-lab' ||
    simData.preset === 'superhet-receiver-lab' ||
    simData.preset === 'radio-link-budget-lab';

  const topicWindowSamples = Math.min(320, simData.result.samples.length);
  const topicPlayback = useSimulationPlayback({
    totalSteps: !isCustomLabPreset && topic.simulation ? Math.max(1, topicWindowSamples) : 1,
    stepsPerSecond: 48,
    defaultMode: 'dynamic',
    wrap: true,
    fpsCap: 30,
  });
  const topicActiveSampleIndex =
    topicPlayback.mode === 'dynamic' ? topicPlayback.cursorIndex : null;
  const topicActiveSample =
    topicActiveSampleIndex !== null
      ? simData.result.samples[Math.min(simData.result.samples.length - 1, topicActiveSampleIndex)]
      : undefined;
  const topicPlaybackReadout = topicActiveSample
    ? `t = ${(topicActiveSample.t * 1000).toFixed(2)} ms · m(t) = ${topicActiveSample.message.toFixed(2)} V · Tx = ${topicActiveSample.transmitted.toFixed(2)} V · Out = ${topicActiveSample.demodulated.toFixed(2)} V`
    : 'Static full waveform inspection';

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
      ? 'border-[#087f8c] ring-2 ring-[#087f8c]/50 shadow-[0_0_24px_rgba(8,127,140,0.14)] dark:border-[#35c6c8] dark:ring-[#35c6c8]/65 dark:shadow-[0_0_24px_rgba(53,198,200,0.14)]'
      : 'border-[#d8e1ed] dark:border-[#303945]';

  return (
    <div className="min-w-0 space-y-5 sm:space-y-8">
      {/* 1. Introduction & Metadata */}
      <section
        id="section-overview"
        className={`ml-feature-band min-w-0 rounded-2xl border p-5 sm:p-8 transition-all duration-500 ${getHighlightClass('section-overview')}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[var(--ml-text-muted)]">
            <span className="font-mono font-semibold text-[var(--ml-accent-text)]">Topic {topic.order}</span>
            <span aria-hidden="true">·</span>
            <span>{topic.estimatedMinutes} min study</span>
            <span className="hidden sm:inline" aria-hidden="true">·</span>
            <span className="hidden sm:inline">v{topic.version}</span>
          </div>

          <button
            type="button"
            aria-pressed={isCompleted}
            onClick={onToggleComplete}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg border px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isCompleted
                ? 'border-emerald-600/40 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-300'
                : 'ml-panel border-[var(--ml-border-strong)] text-[var(--ml-text-primary)] hover:border-[var(--ml-accent)]'
            }`}
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>{isCompleted ? 'Completed' : 'Mark Complete'}</span>
          </button>
        </div>

        <h1 className="ml-h1 !text-[27px] sm:!text-[34px] lg:!text-[38px] mt-2.5 sm:mt-3">
          {topic.title}
        </h1>
        <p className="ml-body mt-2.5 sm:mt-4 max-w-4xl">
          {topic.introduction}
        </p>

        {/* 2 & 3. Objectives & Prerequisites (collapsible on mobile, open on md+) */}
        <div className="mt-5 sm:mt-6 border-t border-[var(--ml-border)] pt-4 sm:pt-6">
          <MobileCollapsibleBlock
            title="Learning Objectives & Prerequisites"
            subtitle={`${topic.objectives.length} objectives · ${topic.prerequisites.length} prerequisites`}
            isOpen={Boolean(mobileOpenSections.objectives)}
            onToggle={() => toggleMobileSection('objectives')}
          >
            <div className="grid gap-4 sm:gap-5 md:grid-cols-2">
              <div>
                <h2 className="ml-h3">Learning Objectives</h2>
                <ul className="ml-body-sm mt-2 sm:mt-2.5 space-y-1.5 sm:space-y-2">
                  {topic.objectives.map((obj) => (
                    <li key={obj.id}>
                      <span className="font-mono text-[var(--ml-accent-text)]">{obj.code}</span> · <MathText text={obj.statement} />
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h2 className="ml-h3">Prerequisites</h2>
                <ul className="ml-body-sm mt-2 sm:mt-2.5 space-y-1.5 sm:space-y-2 list-disc pl-5">
                  {topic.prerequisites.map((pre) => (
                    <li key={pre}>{pre}</li>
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
        className={`ml-card rounded-2xl border p-5 sm:p-8 transition-all duration-500 ${getHighlightClass('section-concepts')}`}
      >
        <h2 className="ml-h2">Concept Explorer &amp; Theory</h2>
        {topic.theoryParagraphs.length > 0 && (
          <p className="ml-body mt-2.5 sm:hidden">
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
            <div className="ml-body max-w-4xl space-y-3.5 sm:space-y-4">
              {topic.theoryParagraphs.map((p, i) => (
                <p key={i} className={i === 0 ? 'hidden md:block' : ''}><MathText text={p} /></p>
              ))}
            </div>

            <div className="mt-6 sm:mt-8 divide-y divide-[var(--ml-border)] border-t border-[var(--ml-border-subtle)]">
              {topic.concepts.map((concept) => (
                <div
                  key={concept.id}
                  id={concept.id}
                  className={`py-5 sm:py-6 first:pt-5 last:pb-0 transition-all duration-500 ${
                    highlightedId === concept.id
                      ? 'rounded-xl px-4 bg-[var(--ml-accent-soft)]/35 ring-2 ring-[#087f8c]/50'
                      : ''
                  }`}
                >
                  <h3 className="ml-h3 !text-[var(--ml-accent-text)]">
                    {concept.title}
                  </h3>
                  <p className="ml-body-sm mt-2 !text-[var(--ml-text-primary)]"><MathText text={concept.summary} /></p>
                  <div className="mt-4 grid gap-4 sm:gap-6 text-sm sm:text-[15px] text-[var(--ml-text-body)] sm:grid-cols-2">
                    <div className="ml-callout-accent">
                      <div className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--ml-accent-text)]">
                        Why it exists
                      </div>
                      <p className="mt-1 leading-relaxed text-[var(--ml-text-body)]"><MathText text={concept.whyItExists} /></p>
                    </div>
                    <div className="ml-callout-indigo">
                      <div className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--ml-indigo-text)]">
                        How it works
                      </div>
                      <p className="mt-1 leading-relaxed text-[var(--ml-text-body)]"><MathText text={concept.howItWorks} /></p>
                    </div>
                  </div>
                  <ul className="mt-3.5 space-y-1.5 list-disc pl-5 text-sm text-[var(--ml-text-body)]">
                    {concept.keyTakeaways.map((kt) => (
                      <li key={kt}><MathText text={kt} /></li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </MobileCollapsibleBlock>
        </div>
        {conceptsQuiz && (
          <QuizTriggerCard
            quiz={conceptsQuiz}
            variant="section"
            bestResult={quizProgress[conceptsQuiz.id]}
            onOpen={setActiveQuiz}
          />
        )}
      </section>

      {/* 6 & 7. Mathematical Equations & Derivations */}
      <section
        id="section-equations"
        className={`ml-card min-w-0 rounded-2xl border p-5 sm:p-8 transition-all duration-500 ${getHighlightClass('section-equations')}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="ml-h2">
            Mathematical Equations &amp; Derivations
          </h2>

          {topic.id === 'ch3-topic-1' && (
            <div
              className="ml-segmented"
              role="group"
              aria-label="Select active angle modulation mode for equations"
            >
              <button
                type="button"
                aria-pressed={angleMode === 'fm'}
                data-active={angleMode === 'fm'}
                onClick={() => setAngleMode('fm')}
                className="ml-segmented-tab"
              >
                FM Equations
              </button>
              <button
                type="button"
                aria-pressed={angleMode === 'pm'}
                data-active={angleMode === 'pm'}
                onClick={() => setAngleMode('pm')}
                className="ml-segmented-tab"
              >
                PM Equations
              </button>
            </div>
          )}
        </div>

        <div className="mt-5 sm:mt-6 space-y-5 min-w-0">
          {displayedEquations.map((eq) => (
            <div
              key={eq.id}
              id={eq.id}
              className={`ml-panel min-w-0 rounded-xl border p-4 sm:p-6 transition-all duration-500 ${getHighlightClass(eq.id)}`}
            >
              <div className="font-display text-base sm:text-lg font-semibold text-[var(--ml-text-primary)]">{eq.name}</div>
              <div className="ml-plot my-3 sm:my-3.5 max-w-full overflow-x-auto rounded-xl border px-3 sm:px-5 py-3">
                <MathFormula latex={eq.latex} displayMode />
              </div>
              <p className="text-sm sm:text-base leading-relaxed text-[var(--ml-text-body)]">
                <span className="font-semibold text-[var(--ml-accent-text)]">Physical Meaning:</span>{' '}
                {eq.physicalInterpretation}
              </p>
              <div className="mt-3.5 border-t border-[var(--ml-border-subtle)] pt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs sm:text-sm text-[var(--ml-text-body)]">
                {eq.variables.map((v) => (
                  <span key={v.symbol} className="inline-flex items-baseline gap-1.5">
                    <MathFormula latex={v.symbol} className="font-semibold text-[var(--ml-text-primary)]" />
                    <span className="text-[var(--ml-text-muted)]">:</span>
                    <span>{v.meaning}{v.unit ? ` (${v.unit})` : ''}</span>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>

        {displayedDerivations.length > 0 && (
          <div id="section-derivations" className="mt-6 sm:mt-8 border-t border-[var(--ml-border)] pt-6 sm:pt-7">
            <MobileCollapsibleBlock
              title={`Step-by-Step Derivation (${displayedDerivations.length} steps)`}
              subtitle="Expand proof steps & intermediate math"
              isOpen={Boolean(mobileOpenSections.derivations)}
              onToggle={() => toggleMobileSection('derivations')}
            >
              <h3 className="hidden md:block ml-h3 !text-xl">
                Step-by-Step Derivation
              </h3>
              <div className="mt-2 md:mt-4 divide-y divide-[var(--ml-border-subtle)] border-t border-[var(--ml-border-subtle)]">
                {displayedDerivations.map((step) => {
                  const stepDomId = `${topic.id}-step-${step.stepNumber}`;
                  return (
                    <div
                      key={step.stepNumber}
                      id={stepDomId}
                      className={`py-4 sm:py-5 transition-all duration-500 ${
                        highlightedId === stepDomId
                          ? 'rounded-xl px-4 bg-[var(--ml-accent-soft)]/35 ring-2 ring-[#087f8c]/50'
                          : ''
                      }`}
                    >
                      <div className="flex items-center gap-2.5 text-xs sm:text-sm font-mono font-semibold text-[var(--ml-accent-text)]">
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[var(--ml-accent-soft)] text-xs">
                          {step.stepNumber}
                        </span>
                        <span>{step.title}</span>
                      </div>
                      <p className="mt-2 text-sm sm:text-base leading-relaxed text-[var(--ml-text-body)]"><MathText text={step.explanation} /></p>
                      <div className="ml-plot mt-3 rounded-xl border px-3 sm:px-4 py-2.5 sm:py-3 min-w-0">
                        <MathFormula latex={step.latex} displayMode />
                      </div>
                    </div>
                  );
                })}
              </div>
            </MobileCollapsibleBlock>
          </div>
        )}
        {equationsQuiz && (
          <QuizTriggerCard
            quiz={equationsQuiz}
            variant="section"
            bestResult={quizProgress[equationsQuiz.id]}
            onOpen={setActiveQuiz}
          />
        )}
      </section>

      {/* 8, 9, 10. Visual Explanation & Interactive Topic Simulation */}
      {topic.simulation && (
        <section
          id="section-simulation"
          className={`ml-card min-w-0 rounded-2xl border p-4 sm:p-8 transition-all duration-500 ${getHighlightClass('section-simulation')}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
            <div>
              {simData.preset === 'fm-pre-de-emphasis-lab' && (
                <div className="mb-1 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--ml-accent-text)]">
                  Additional Simulation Subsection · Chapter 4 Part 3
                </div>
              )}
              <h2 className="font-display text-xl sm:text-[28px] font-bold text-[#17243a] dark:text-white">
                {topic.simulation.title}
              </h2>
              <p className="mt-1 sm:mt-1.5 text-sm sm:text-base text-[var(--ml-text-muted)]">{topic.visualExplanationNote}</p>
            </div>
          </div>

          {isCustomLabPreset ? (
            <div className="mt-6">
              {simData.preset === 'signals-energy-power-symmetry' && (
                <EnergyPowerSymmetryLabPanel />
              )}
              {simData.preset === 'continuous-convolution-lab' && (
                <ContinuousConvolutionLabPanel />
              )}
              {simData.preset === 'fourier-series-complex' && <FourierSeriesLabPanel />}
              {simData.preset === 'fourier-transform-pulse' && (
                <div className="space-y-8">
                  <FourierTransformPulsePanel />

                  <div className="border-t border-[var(--ml-border-subtle)] pt-8 space-y-4">
                    <div>
                      <div className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--ml-accent-text)]">
                        Additional Interactive Simulation · Chapter 1
                      </div>
                      <h3 className="mt-1 font-display text-lg sm:text-2xl font-bold text-[#17243a] dark:text-white">
                        Fourier Transform Properties Explorer
                      </h3>
                      <p className="mt-1 text-sm sm:text-base text-[var(--ml-text-muted)]">
                        Compare original and transformed signals simultaneously in the time and frequency domains across seven core continuous-time Fourier transform properties.
                      </p>
                    </div>
                    <FourierPropertiesLabPanel />
                  </div>
                </div>
              )}
              {simData.preset === 'hilbert-transform-lab' && <HilbertTransformLabPanel />}
              {simData.preset === 'am-family-compare' && <AmComparisonLabPanel />}
              {simData.preset === 'angle-fundamentals' && (
                <AngleModulationPanel activeMode={angleMode} onModeChange={setAngleMode} />
              )}
              {simData.preset === 'bessel-carson-lab' && <BesselCarsonLabPanel />}
              {simData.preset === 'awgn-channel-lab' && <AwgnChannelLabPanel />}
              {simData.preset === 'analog-noise-fom-lab' && <AnalogNoisePerformancePanel />}
              {simData.preset === 'fm-pre-de-emphasis-lab' && <FmPreDeEmphasisLabPanel />}
              {simData.preset === 'pll-fm-threshold-lab' && <PllFmThresholdLabPanel />}
              {simData.preset === 'superhet-receiver-lab' && <SuperhetReceiverLabPanel />}
              {simData.preset === 'radio-link-budget-lab' && <RadioLinkBudgetLabPanel />}
            </div>
          ) : (
            <>
              {/* Topic Parameter Controls */}
              <div className="ml-panel mt-6 grid gap-4 rounded-xl border p-4 sm:p-5 sm:grid-cols-2 xl:grid-cols-4">
                <div className="min-w-0">
                  <label htmlFor="topic-waveform-select" className="block text-sm font-medium text-[var(--ml-text-secondary)]">
                    Baseband Waveform
                  </label>
                  <select
                    id="topic-waveform-select"
                    value={waveform}
                    onChange={(e) => setWaveform(e.target.value as WaveformType)}
                    className="ml-select mt-2 w-full"
                  >
                    <option value="sine" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Sinusoidal</option>
                    <option value="square" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Square Wave</option>
                    <option value="triangle" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Triangle Wave</option>
                    <option value="pulse" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Rectangular Pulse</option>
                  </select>
                </div>

                <div className="min-w-0">
                  <div className="flex justify-between text-xs sm:text-sm">
                    <label htmlFor="topic-freq-slider" className="font-medium text-[var(--ml-text-secondary)]">
                      Message Frequency
                    </label>
                    <span className="font-mono font-semibold text-[var(--ml-accent-text)] tabular-nums">{frequencyHz} Hz</span>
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
                  <div className="min-w-0">
                    <div className="flex justify-between text-xs sm:text-sm">
                      <label htmlFor="topic-harmonics-slider" className="font-medium text-[var(--ml-text-secondary)]">
                        Fourier Harmonics (N)
                      </label>
                      <span className="font-mono font-semibold text-[var(--ml-accent-text)] tabular-nums">{harmonicsCount}</span>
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
                  <div>
                    <label htmlFor="topic-demod-select" className="block text-xs sm:text-sm font-medium text-[var(--ml-text-secondary)]">
                      Receiver Detector
                    </label>
                    <select
                      id="topic-demod-select"
                      value={demodOverride}
                      onChange={(e) => setDemodOverride(e.target.value as 'envelope' | 'coherent')}
                      className="ml-select mt-1.5 w-full !text-xs sm:!text-sm"
                    >
                      <option value="coherent" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Coherent LO (Exact Recovery)</option>
                      <option value="envelope" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Envelope Detector (Rectified Distortion)</option>
                    </select>
                  </div>
                ) : simData.preset === 'ssb-usb' ? (
                  <div>
                    <label htmlFor="topic-ssb-select" className="block text-xs sm:text-sm font-medium text-[var(--ml-text-secondary)]">
                      Sideband Selection
                    </label>
                    <select
                      id="topic-ssb-select"
                      value={schemeOverride === 'ssb-lsb' ? 'ssb-lsb' : 'ssb-usb'}
                      onChange={(e) => setSchemeOverride(e.target.value as 'ssb-usb' | 'ssb-lsb')}
                      className="ml-select mt-1.5 w-full !text-xs sm:!text-sm"
                    >
                      <option value="ssb-usb" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Upper Sideband (fc + fm)</option>
                      <option value="ssb-lsb" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Lower Sideband (fc − fm)</option>
                    </select>
                  </div>
                ) : simData.preset === 'vsb-modulation' ? (
                  <div className="ml-card rounded-lg border p-3 text-xs text-[var(--ml-text-body)]">
                    <div className="font-semibold text-[var(--ml-accent-text)]">VSB Filter Condition</div>
                    <div className="mt-1 font-mono text-[var(--ml-text-muted)]">
                      H(fc + f) + H(fc − f) = 1
                    </div>
                  </div>
                ) : simData.preset === 'lo-phase-error' ? (
                  <div className="ml-card rounded-lg border p-3 text-xs text-[var(--ml-text-body)]">
                    <div className="font-semibold text-[var(--ml-accent-text)]">Coherent LO Sync</div>
                    <div className="mt-1 font-mono text-[var(--ml-text-muted)]">
                      y(t) ∝ m(t)cos(2πΔf·t + Δφ)
                    </div>
                  </div>
                ) : simData.preset === 'scheme-snr-compare' ? (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-1 min-w-0">
                    <div className="min-w-0">
                      <label htmlFor="topic-scheme-select" className="block text-xs sm:text-sm font-medium text-[var(--ml-text-secondary)]">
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
                        className="ml-select mt-1.5 w-full !px-2.5 !text-xs sm:!text-sm"
                      >
                        <option value="am" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Conventional AM</option>
                        <option value="dsb-sc" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">DSB-SC</option>
                        <option value="ssb-usb" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">SSB-USB</option>
                        <option value="vsb" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">VSB</option>
                        <option value="fm" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Wideband FM</option>
                        <option value="pm" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Phase Mod (PM)</option>
                      </select>
                    </div>
                    <div className="min-w-0">
                      <div className="flex justify-between text-xs sm:text-sm">
                        <label htmlFor="topic-cmp-snr" className="font-medium text-[var(--ml-text-secondary)]">
                          Channel SNR
                        </label>
                        <span className="font-mono font-semibold text-[var(--ml-accent-text)] tabular-nums">{snrDb} dB</span>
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
                    <div className="flex justify-between text-xs sm:text-sm">
                      <label htmlFor="topic-snr-slider" className="font-medium text-[var(--ml-text-secondary)]">
                        Channel SNR
                      </label>
                      <span className="font-mono font-semibold text-[var(--ml-accent-text)] tabular-nums">{snrDb} dB</span>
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
                    <div className="flex justify-between text-xs sm:text-sm">
                      <label htmlFor="topic-mod-slider" className="font-medium text-[var(--ml-text-secondary)]">
                        {simData.preset === 'am-modulation'
                          ? 'Modulation Index (μ)'
                          : simData.preset === 'pm-modulation'
                          ? 'Phase Deviation (kp·Am)'
                          : 'FM Index (β)'}
                      </label>
                      <span className="font-mono font-semibold text-[var(--ml-accent-text)] tabular-nums">{modIndex.toFixed(2)}</span>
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
                  <div className="min-w-0">
                    <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                      <label htmlFor="topic-fc-slider" className="font-medium text-[var(--ml-text-secondary)]">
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
                          className="ml-input !min-h-[34px] w-20 !px-2 !py-0.5 text-right font-mono text-xs sm:text-sm font-semibold text-[var(--ml-accent-text)] tabular-nums"
                        />
                        <span className="font-mono text-xs text-[var(--ml-text-muted)]">Hz</span>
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

              {(simData.preset === 'am-modulation' ||
                simData.preset === 'dsb-sc' ||
                simData.preset === 'ssb-usb' ||
                simData.preset === 'vsb-modulation' ||
                simData.preset === 'lo-phase-error') && (
                <div className="ml-panel mt-3 rounded-xl border p-4 sm:p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm font-semibold text-[var(--ml-text-primary)]">
                      Channel Attenuation &amp; Receiver LO Impairments
                    </div>
                    {simData.preset === 'am-modulation' && (
                      <div className="flex items-center gap-2 text-xs">
                        <label htmlFor="topic-am-demod-select" className="font-medium text-[var(--ml-text-secondary)]">
                          AM Detector:
                        </label>
                        <select
                          id="topic-am-demod-select"
                          value={demodOverride}
                          onChange={(e) => setDemodOverride(e.target.value as 'envelope' | 'coherent')}
                          className="ml-select !min-h-[34px] !py-1 !text-xs"
                        >
                          <option value="envelope" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Envelope (Noncoherent)</option>
                          <option value="coherent" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Coherent LO</option>
                        </select>
                      </div>
                    )}
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {/* A. Phase Error Toggle */}
                    <div className="ml-card rounded-xl border p-3.5 space-y-2">
                      <label className="flex min-h-[36px] items-center justify-between gap-2 text-xs sm:text-sm font-medium text-[var(--ml-text-primary)] cursor-pointer">
                        <span>Phase Error Toggle (Δφ)</span>
                        <input
                          type="checkbox"
                          checked={loPhaseErrorEnabled}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setLoPhaseErrorEnabled(checked);
                            if (checked && loPhaseErrorDeg === 0) setLoPhaseErrorDeg(45);
                          }}
                          className="h-4 w-4 accent-[var(--ml-accent)] cursor-pointer"
                        />
                      </label>
                      {loPhaseErrorEnabled ? (
                        <div>
                          <div className="flex justify-between text-xs">
                            <span className="text-[var(--ml-text-muted)]">LO Phase Offset</span>
                            <span className="font-mono font-semibold text-[var(--ml-accent-text)] tabular-nums">{loPhaseErrorDeg}°</span>
                          </div>
                          <input
                            type="range"
                            aria-label="LO Phase Error in degrees"
                            min={-180}
                            max={180}
                            step={5}
                            value={loPhaseErrorDeg}
                            onChange={(e) => setLoPhaseErrorDeg(Number(e.target.value))}
                            className="moged-slider mt-2 w-full"
                          />
                        </div>
                      ) : (
                        <div className="text-xs text-[var(--ml-text-muted)]">Off (Δφ = 0°)</div>
                      )}
                    </div>

                    {/* B. Frequency Error Toggle */}
                    <div className="ml-card rounded-xl border p-3.5 space-y-2">
                      <label className="flex min-h-[36px] items-center justify-between gap-2 text-xs sm:text-sm font-medium text-[var(--ml-text-primary)] cursor-pointer">
                        <span>Frequency Error Toggle (Δf)</span>
                        <input
                          type="checkbox"
                          checked={loFreqErrorEnabled}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setLoFreqErrorEnabled(checked);
                            if (checked && loFreqErrorHz === 0) setLoFreqErrorHz(12);
                          }}
                          className="h-4 w-4 accent-[var(--ml-accent)] cursor-pointer"
                        />
                      </label>
                      {loFreqErrorEnabled ? (
                        <div>
                          <div className="flex justify-between text-xs">
                            <span className="text-[var(--ml-text-muted)]">LO Frequency Offset</span>
                            <span className="font-mono font-semibold text-[var(--ml-accent-text)] tabular-nums">{loFreqErrorHz} Hz</span>
                          </div>
                          <input
                            type="range"
                            aria-label="LO Frequency Error in Hz"
                            min={-40}
                            max={40}
                            step={2}
                            value={loFreqErrorHz}
                            onChange={(e) => setLoFreqErrorHz(Number(e.target.value))}
                            className="moged-slider mt-2 w-full"
                          />
                        </div>
                      ) : (
                        <div className="text-xs text-[var(--ml-text-muted)]">Off (Δf = 0 Hz)</div>
                      )}
                    </div>

                    {/* C. Channel Attenuation Dial */}
                    <div className="ml-card rounded-xl border p-3.5 space-y-2">
                      <div className="flex justify-between text-xs sm:text-sm">
                        <label htmlFor="topic-atten-slider" className="font-medium text-[var(--ml-text-primary)]">
                          Channel Attenuation
                        </label>
                        <span className="font-mono font-semibold text-[var(--ml-accent-text)] tabular-nums">{attenuationDb} dB</span>
                      </div>
                      <input
                        id="topic-atten-slider"
                        type="range"
                        min={0}
                        max={24}
                        step={1}
                        value={attenuationDb}
                        onChange={(e) => setAttenuationDb(Number(e.target.value))}
                        className="moged-slider mt-2 w-full"
                      />
                      <div className="text-[11px] text-[var(--ml-text-muted)]">
                        Attenuates r(t) before demodulation; equal signal &amp; channel noise scaling preserves SNR.
                      </div>
                    </div>

                    {/* Channel AWGN Toggle */}
                    <div className="ml-card rounded-xl border p-3.5 space-y-2">
                      <label className="flex min-h-[36px] items-center justify-between gap-2 text-xs sm:text-sm font-medium text-[var(--ml-text-primary)] cursor-pointer">
                        <span>Channel AWGN</span>
                        <input
                          type="checkbox"
                          checked={awgnEnabled}
                          onChange={(e) => setAwgnEnabled(e.target.checked)}
                          className="h-4 w-4 accent-[var(--ml-accent)] cursor-pointer"
                        />
                      </label>
                      {awgnEnabled ? (
                        <div>
                          <div className="flex justify-between text-xs">
                            <span className="text-[var(--ml-text-muted)]">Channel SNR</span>
                            <span className="font-mono font-semibold text-[var(--ml-accent-text)] tabular-nums">{snrDb} dB</span>
                          </div>
                          <input
                            type="range"
                            aria-label="Channel SNR in dB"
                            min={4}
                            max={30}
                            step={1}
                            value={snrDb}
                            onChange={(e) => setSnrDb(Number(e.target.value))}
                            className="moged-slider mt-2 w-full"
                          />
                        </div>
                      ) : (
                        <div className="text-xs text-[var(--ml-text-muted)]">Noiseless channel</div>
                      )}
                    </div>
                  </div>

                  {simData.cfg.txRx.demodulation === 'envelope' && (loPhaseErrorEnabled || loFreqErrorEnabled) && (
                    <div className="rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] px-3 py-2 text-xs text-[var(--ml-text-secondary)]">
                      Noncoherent Envelope Detector selected: LO phase/frequency mismatches do not affect envelope detection. Select Coherent LO to inspect synchronous phase/frequency errors.
                    </div>
                  )}
                </div>
              )}

              {/* Live Plots & Dynamic Propagation */}
              <div className="mt-4 sm:mt-6 space-y-4 sm:space-y-5">
                <SimulationPlaybackBar
                  mode={topicPlayback.mode}
                  onModeChange={topicPlayback.setMode}
                  isPlaying={topicPlayback.isPlaying}
                  onTogglePlay={topicPlayback.togglePlay}
                  onRestart={topicPlayback.restart}
                  onStepBackward={() => topicPlayback.stepBackward(4)}
                  onStepForward={() => topicPlayback.stepForward(4)}
                  speed={topicPlayback.speed}
                  onSpeedChange={topicPlayback.setSpeed}
                  totalSteps={topicWindowSamples}
                  currentStep={topicPlayback.cursorIndex}
                  onSeekStep={topicPlayback.scrubToIndex}
                  seekLabel="Timeline sample position"
                  progressPct={
                    topicWindowSamples > 1
                      ? (topicPlayback.cursorIndex / (topicWindowSamples - 1)) * 100
                      : 0
                  }
                  stageLabel={
                    simData.cfg.txRx.modulation === 'baseband'
                      ? `Baseband Waveform Synthesis (${simData.cfg.source.harmonicsCount} harmonics)`
                      : `Source m(t) → ${simData.cfg.txRx.modulation.toUpperCase()} Tx → Channel → ${simData.cfg.txRx.demodulation} Rx`
                  }
                  readoutText={topicPlaybackReadout}
                />

                {simData.cfg.txRx.modulation !== 'baseband' && (
                  <SignalChainAnimator
                    compact
                    config={simData.cfg}
                    result={simData.result}
                    cursorIndex={topicPlayback.cursorIndex}
                    isPlaying={topicPlayback.isPlaying && topicPlayback.mode === 'dynamic'}
                    windowSamples={topicWindowSamples}
                    onSelectSampleIndex={topicPlayback.scrubToIndex}
                  />
                )}

                <OscilloscopePlot
                  samples={simData.result.samples}
                  visibleTraces={visibleTraces}
                  heightClass="h-56 sm:h-80"
                  activeSampleIndex={topicActiveSampleIndex}
                  onSelectSampleIndex={topicPlayback.scrubToIndex}
                />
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
                  <IQPhasorPlot
                    trajectory={simData.result.iqTrajectory}
                    heightClass="h-52 sm:h-76"
                    activeSampleIndex={topicActiveSampleIndex}
                  />
                </div>
              </div>

              {/* Real-time Numerical Readouts */}
              <div className="ml-panel mt-4 sm:mt-5 grid grid-cols-2 gap-3 sm:gap-4 rounded-xl border p-3.5 sm:p-5 sm:grid-cols-3 xl:grid-cols-5">
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm text-[var(--ml-text-muted)]">Tx Power</div>
                  <div className="mt-0.5 sm:mt-1 font-mono text-base sm:text-lg font-semibold text-[#17243a] dark:text-white tabular-nums truncate">
                    {simData.result.measurements.txPowerW.toFixed(3)} W
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm text-[var(--ml-text-muted)]">Rx Power</div>
                  <div className="mt-0.5 sm:mt-1 font-mono text-base sm:text-lg font-semibold text-[#17243a] dark:text-white tabular-nums truncate">
                    {simData.result.measurements.rxSignalPowerW.toFixed(4)} W
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm text-[var(--ml-text-muted)]">Carson / Occ. BW</div>
                  <div className="mt-0.5 sm:mt-1 font-mono text-base sm:text-lg font-semibold text-[#066d78] dark:text-[#47d3d5] tabular-nums truncate">
                    {simData.result.measurements.carsonBandwidthHz.toFixed(0)} Hz
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm text-[var(--ml-text-muted)]">Pre-Det SNR</div>
                  <div className="mt-0.5 sm:mt-1 font-mono text-base sm:text-lg font-semibold text-[#17243a] dark:text-white tabular-nums truncate">
                    {simData.cfg.channel.awgnEnabled
                      ? `${simData.result.measurements.preDetectionSnrDb.toFixed(1)} dB`
                      : '∞ (Noiseless)'}
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm text-[var(--ml-text-muted)]">Output SNR</div>
                  <div className="mt-0.5 sm:mt-1 font-mono text-base sm:text-lg font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums truncate">
                    {simData.result.measurements.outputSnrDb.toFixed(1)} dB
                  </div>
                </div>
              </div>
            </>
          )}
          {simulationQuiz && (
            <QuizTriggerCard
              quiz={simulationQuiz}
              variant="section"
              bestResult={quizProgress[simulationQuiz.id]}
              onOpen={setActiveQuiz}
            />
          )}
        </section>
      )}

      {/* 11. Practical Applications */}
      {topic.practicalApplications.length > 0 && (
        <section className="ml-card min-w-0 rounded-2xl border p-5 sm:p-7">
          <MobileCollapsibleBlock
            title={`Practical Applications (${topic.practicalApplications.length})`}
            subtitle={topic.practicalApplications[0]?.system}
            isOpen={Boolean(mobileOpenSections.apps)}
            onToggle={() => toggleMobileSection('apps')}
          >
            <h2 className="hidden md:block ml-h2">Practical Applications</h2>
            <div className="mt-1 md:mt-4 divide-y divide-[var(--ml-border-subtle)]">
              {topic.practicalApplications.map((app) => (
                <div key={app.system} className="min-w-0 py-3.5 first:pt-0 last:pb-0">
                  <div className="text-sm sm:text-base font-semibold text-[var(--ml-accent-text)]">{app.system}</div>
                  <p className="mt-1 text-sm sm:text-[15px] leading-relaxed text-[var(--ml-text-body)]">{app.role}</p>
                </div>
              ))}
            </div>
          </MobileCollapsibleBlock>
        </section>
      )}

      {/* 12.5 Engineering Trade-off Lab Comparison for Topic */}
      {topicComparisons.length > 0 && (
        <section className="min-w-0 space-y-4">
          {topicComparisons.length > 1 && (
            <div className="ml-card flex items-center gap-2 overflow-x-auto no-scrollbar rounded-2xl border p-3 sm:p-3.5 md:flex-wrap">
              <span className="px-2 text-xs sm:text-sm font-medium text-[var(--ml-text-muted)] whitespace-nowrap shrink-0">
                Topic Comparisons:
              </span>
              {topicComparisons.map((cmp, idx) => (
                <button
                  key={cmp.id}
                  type="button"
                  onClick={() => setActiveCmpIndex(idx)}
                  aria-pressed={activeCmpIndex === idx}
                  className="ml-chip"
                  data-active={activeCmpIndex === idx}
                >
                  {cmp.title}
                </button>
              ))}
            </div>
          )}
          <div key={(topicComparisons[activeCmpIndex] ?? topicComparisons[0])?.id} className="ml-tab-panel">
            <TradeoffComparisonModule
              comparison={topicComparisons[activeCmpIndex] ?? topicComparisons[0]}
              onOpenInLabHub={onOpenInTradeoffLab}
            />
          </div>
        </section>
      )}

      {/* 13. Common Misconceptions */}
      {topic.misconceptions.length > 0 && (
        <section className="ml-card min-w-0 rounded-2xl border p-5 sm:p-7">
          <MobileCollapsibleBlock
            title={`Common Misconceptions (${topic.misconceptions.length})`}
            subtitle={topic.misconceptions[0]?.myth}
            isOpen={Boolean(mobileOpenSections.misconceptions)}
            onToggle={() => toggleMobileSection('misconceptions')}
          >
            <h2 className="hidden md:block ml-h2">Common Misconceptions</h2>
            <div className="mt-1 md:mt-4 divide-y divide-[var(--ml-border-subtle)]">
              {topic.misconceptions.map((m) => (
                <div key={m.id} className="min-w-0 py-4 first:pt-0 last:pb-0 text-sm sm:text-[15px] space-y-1.5">
                  <div className="text-amber-700 dark:text-amber-300 font-semibold">Misconception: {m.myth}</div>
                  <div className="text-[var(--ml-text-primary)] leading-relaxed">Engineering Reality: <MathText text={m.reality} /></div>
                  <div className="text-[var(--ml-text-muted)] leading-relaxed">Impact: {m.engineeringConsequence}</div>
                </div>
              ))}
            </div>
          </MobileCollapsibleBlock>
        </section>
      )}

      {/* 16. Summary & References */}
      {(topic.summary.length > 0 || topic.references.length > 0) && (
      <section className="ml-card rounded-2xl border p-5 sm:p-8">
        <MobileCollapsibleBlock
          title="Topic Summary & References"
          subtitle={`${topic.summary.length} key takeaways · ${topic.references.length} refs`}
          isOpen={Boolean(mobileOpenSections.summary)}
          onToggle={() => toggleMobileSection('summary')}
        >
          <h2 className="hidden md:block ml-h2">Topic Summary &amp; References</h2>
          <ul className="ml-body-sm mt-1 md:mt-3.5 space-y-2 list-disc pl-5">
            {topic.summary.map((s) => (
              <li key={s}><MathText text={s} /></li>
            ))}
          </ul>
          <div className="ml-label mt-4 border-t border-[var(--ml-border)] pt-3.5">
            References:{' '}
            {topic.references.map((r) => `${r.title} (${r.authorOrSource})`).join(' · ')}
          </div>
        </MobileCollapsibleBlock>
      </section>
      )}

      {/* Optional Topic Knowledge Check */}
      {topicQuiz && (
        <QuizTriggerCard
          quiz={topicQuiz}
          variant="topic"
          bestResult={quizProgress[topicQuiz.id]}
          onOpen={setActiveQuiz}
        />
      )}

      <QuizModal
        quiz={activeQuiz}
        onClose={() => setActiveQuiz(null)}
        onResultSaved={handleQuizResultSaved}
        onNavigateToStudyLink={handleNavigateFromQuiz}
      />
    </div>
  );
}
