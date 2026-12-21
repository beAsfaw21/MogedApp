import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  Menu,
  RotateCcw,
  Sigma,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { AmComparisonLabPanel } from '../components/lab/AmComparisonLabPanel';
import { AnalogNoisePerformancePanel } from '../components/lab/AnalogNoisePerformancePanel';
import { AngleModulationPanel } from '../components/lab/AngleModulationPanel';
import { AwgnChannelLabPanel } from '../components/lab/AwgnChannelLabPanel';
import { BesselCarsonLabPanel } from '../components/lab/BesselCarsonLabPanel';
import { ContinuousConvolutionLabPanel } from '../components/lab/ContinuousConvolutionLabPanel';
import { EnergyPowerSymmetryLabPanel } from '../components/lab/EnergyPowerSymmetryLabPanel';
import { FmPreDeEmphasisLabPanel } from '../components/lab/FmPreDeEmphasisLabPanel';
import { FourierPropertiesLabPanel } from '../components/lab/FourierPropertiesLabPanel';
import { FourierSeriesLabPanel } from '../components/lab/FourierSeriesLabPanel';
import { FourierTransformPulsePanel } from '../components/lab/FourierTransformPulsePanel';
import { HilbertTransformLabPanel } from '../components/lab/HilbertTransformLabPanel';
import { PllFmThresholdLabPanel } from '../components/lab/PllFmThresholdLabPanel';
import { RadioLinkBudgetLabPanel } from '../components/lab/RadioLinkBudgetLabPanel';
import { SignalChainAnimator } from '../components/lab/SignalChainAnimator';
import { SimulationPlaybackBar } from '../components/lab/SimulationPlaybackBar';
import { SuperhetReceiverLabPanel } from '../components/lab/SuperhetReceiverLabPanel';
import { MathFormula, MathText } from '../components/ui/MathFormula';
import { ParameterSlider } from '../components/ui/ParameterSlider';
import { IQPhasorPlot } from '../components/visualizations/IQPhasorPlot';
import {
  OscilloscopePlot,
  type TraceKey,
} from '../components/visualizations/OscilloscopePlot';
import { useSimulationPlayback } from '../hooks/useSimulationPlayback';
import { SpectrumPlot } from '../components/visualizations/SpectrumPlot';
import { getAllChapters, getChapterById } from '../content/registry/curriculumRegistry';
import type { NavigateFn } from '../content/resourceNavigation';
import type { AngleMode } from '../simulation-engine/angleModulation';
import {
  createDefaultSimulationConfig,
  ensureAdequateSampling,
  runSimulation,
} from '../simulation-engine/engine';
import type { TopicModule } from '../types/curriculum';
import type { SimulationConfig, WaveformType } from '../types/simulation';
import {
  getMobileSimulationGuide,
  type MobileSimulationParamsState,
  type SimulationPresetMode,
} from './mobileSimulationGuides';
import { QuizModal } from '../components/quiz/QuizModal';
import { QuizTriggerCard } from '../components/quiz/QuizTriggerCard';
import {
  getQuizByTopicId,
  getSectionQuiz,
  loadQuizProgress,
} from '../content/quizzes/quizRegistry';
import type {
  QuizBestResult,
  QuizModule,
  QuizProgressMap,
  QuizStudyLink,
} from '../types/quiz';
import {
  handleRovingMenuKeyDown,
  handleRovingTabKeyDown,
} from '../utils/a11y';
import { scrollToTopRespectingMotion } from '../utils/motion';

interface MobileLearnViewProps {
  mode: 'directory' | 'reader';
  chapterId: string;
  initialTopicId?: string;
  initialSectionId?: string;
  sectionFocusNonce?: number;
  completedTopicIds: string[];
  onToggleTopicComplete: (topicId: string) => void;
  onNavigate: NavigateFn;
}

type LessonTab = 'simulate' | 'read' | 'math';
type MobileChartTab = 'time' | 'chain' | 'spectrum' | 'iq';

const CHAPTER_MENU_ITEMS: Array<{
  id: LessonTab;
  label: string;
  icon: typeof SlidersHorizontal;
}> = [
  { id: 'simulate', label: 'Simulate', icon: SlidersHorizontal },
  { id: 'read', label: 'Read', icon: BookOpen },
  { id: 'math', label: 'Maths', icon: Sigma },
];

function topicHasSimulation(topic?: TopicModule): boolean {
  return Boolean(
    topic && (topic.simulation || topic.id === 'ch4-topic-4' || topic.id === 'ch4-topic-2')
  );
}

function mapSectionToLessonTab(sectionId?: string, hasSimulation = true): LessonTab {
  if (!sectionId || sectionId === 'section-simulation') {
    return hasSimulation ? 'simulate' : 'read';
  }
  if (sectionId === 'section-equations' || sectionId === 'section-derivations') {
    return 'math';
  }
  if (sectionId === 'section-check') return 'read';
  if (
    sectionId === 'section-concepts' ||
    sectionId === 'section-overview' ||
    sectionId === 'section-theory' ||
    sectionId === 'section-applications'
  ) {
    return 'read';
  }
  return hasSimulation ? 'simulate' : 'read';
}

function resolveTopicSimulationMeta(topic: TopicModule): {
  preset: SimulationPresetMode;
  guideKey: SimulationPresetMode | 'pre-post-snr-explorer' | 'fm-threshold-tradeoff';
  title: string;
  isSynthesized: boolean;
} {
  if (topic.id === 'ch4-topic-4') {
    return {
      preset: 'awgn-snr',
      guideKey: 'fm-threshold-tradeoff',
      title: 'FM Threshold & Noise-Drop Simulator',
      isSynthesized: true,
    };
  }
  if (topic.simulation) {
    return {
      preset: topic.simulation.presetMode,
      guideKey: topic.simulation.presetMode,
      title: topic.simulation.title,
      isSynthesized: false,
    };
  }
  if (topic.id === 'ch4-topic-2') {
    return {
      preset: 'scheme-snr-compare',
      guideKey: 'pre-post-snr-explorer',
      title: 'Pre-Detection vs. Post-Detection SNR Explorer',
      isSynthesized: true,
    };
  }
  return {
    preset: 'waveform-explorer',
    guideKey: 'waveform-explorer',
    title: `${topic.title} Explorer`,
    isSynthesized: true,
  };
}

function buildInitialParams(topic: TopicModule): MobileSimulationParamsState {
  const simDefaults = topic.simulation?.defaultParams;
  const meta = resolveTopicSimulationMeta(topic);
  const rawScheme = simDefaults?.modulationScheme;
  let schemeOverride: MobileSimulationParamsState['schemeOverride'] =
    rawScheme === 'am' ||
    rawScheme === 'dsb-sc' ||
    rawScheme === 'ssb-usb' ||
    rawScheme === 'ssb-lsb' ||
    rawScheme === 'vsb' ||
    rawScheme === 'fm' ||
    rawScheme === 'pm'
      ? rawScheme
      : 'fm';

  if (topic.id === 'ch4-topic-2') {
    schemeOverride = 'fm';
  }

  const defaultPhaseDeg = simDefaults?.localOscPhaseErrorDeg ?? 0;

  return {
    waveform: simDefaults?.waveform ?? 'sine',
    frequencyHz: simDefaults?.frequencyHz ?? 40,
    carrierFreqHz: simDefaults?.carrierFreqHz ?? 640,
    harmonicsCount: simDefaults?.harmonicsCount ?? 7,
    modIndex:
      simDefaults?.modulationIndex ??
      (meta.preset === 'awgn-snr' ? 2.5 : meta.preset === 'fm-modulation' ? 1.5 : 0.85),
    loPhaseErrorEnabled: defaultPhaseDeg !== 0,
    loPhaseErrorDeg: defaultPhaseDeg,
    loFreqErrorEnabled: false,
    loFreqErrorHz: 0,
    attenuationDb: 0,
    awgnEnabled: simDefaults?.awgnEnabled ?? false,
    snrDb: simDefaults?.snrDb ?? 18,
    demodOverride: simDefaults?.demodulationScheme === 'coherent' ? 'coherent' : 'envelope',
    schemeOverride,
  };
}

export function MobileLearnView({
  mode,
  chapterId,
  initialTopicId,
  initialSectionId,
  sectionFocusNonce = 0,
  completedTopicIds,
  onToggleTopicComplete,
  onNavigate,
}: MobileLearnViewProps) {
  const chapters = useMemo(() => getAllChapters(), []);
  const availableChapters = useMemo(
    () => chapters.filter((c) => c.status === 'published'),
    [chapters]
  );

  if (mode === 'directory') {
    return (
      <div className="space-y-3.5">
        <div className="px-0.5">
          <div className="ml-kicker">Digital Communications</div>
          <h1 className="ml-h1 mt-0.5">
            Course Chapters
          </h1>
        </div>

        <div className="space-y-3">
          {availableChapters.map((ch) => {
            const doneTopics = ch.topics.filter((t) =>
              completedTopicIds.includes(t.id)
            ).length;
            const chPct =
              ch.topics.length > 0 ? Math.round((doneTopics / ch.topics.length) * 100) : 0;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => onNavigate('chapter-detail', { chapterId: ch.id })}
                className="ml-card ml-card-interactive group flex w-full flex-col gap-2.5 rounded-2xl border p-4 text-left cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-mono">
                  <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-semibold text-[var(--ml-accent-text)]">
                    Chapter {String(ch.number).padStart(2, '0')}
                  </span>
                  <span className="text-[var(--ml-text-muted)] tabular-nums">
                    {doneTopics}/{ch.topics.length} completed
                  </span>
                </div>

                <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--ml-border)]/70" aria-hidden="true">
                  <div
                    className="h-full rounded-full bg-[var(--ml-accent)] transition-[width] duration-300"
                    style={{ width: `${chPct}%` }}
                  />
                </div>

                <div>
                  <div className="ml-h3">
                    {ch.title}
                  </div>
                  <p className="ml-body-sm mt-1">
                    {ch.subtitle}
                  </p>
                </div>

                <div className="mt-0.5 flex items-center justify-between border-t border-[var(--ml-border-subtle)] pt-2.5 text-sm font-semibold text-[var(--ml-accent-text)]">
                  <span>{ch.topics.length} interactive topics</span>
                  <ArrowRight className="h-4 w-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <MobileChapterReader
      chapterId={chapterId}
      initialTopicId={initialTopicId}
      initialSectionId={initialSectionId}
      sectionFocusNonce={sectionFocusNonce}
      completedTopicIds={completedTopicIds}
      onToggleTopicComplete={onToggleTopicComplete}
      onNavigate={onNavigate}
    />
  );
}

interface MobileChapterReaderProps {
  chapterId: string;
  initialTopicId?: string;
  initialSectionId?: string;
  sectionFocusNonce: number;
  completedTopicIds: string[];
  onToggleTopicComplete: (topicId: string) => void;
  onNavigate: NavigateFn;
}

function MobileChapterReader({
  chapterId,
  initialTopicId,
  initialSectionId,
  sectionFocusNonce,
  completedTopicIds,
  onToggleTopicComplete,
  onNavigate,
}: MobileChapterReaderProps) {
  const chapter = useMemo(() => getChapterById(chapterId), [chapterId]);
  const [activeTopicId, setActiveTopicId] = useState<string>(
    initialTopicId || chapter?.topics[0]?.id || ''
  );
  const initialTargetTopic =
    (initialTopicId && chapter?.topics.find((t) => t.id === initialTopicId)) ||
    chapter?.topics[0];
  const [lessonTab, setLessonTab] = useState<LessonTab>(() =>
    mapSectionToLessonTab(initialSectionId, topicHasSimulation(initialTargetTopic))
  );
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [plannedTab, setPlannedTab] = useState<'topics' | 'objectives'>('topics');
  const menuContainerRef = useRef<HTMLDivElement | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const menuPopoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const focusTimer = window.requestAnimationFrame(() => {
      const items = menuPopoverRef.current?.querySelectorAll<HTMLElement>('[role="menuitemradio"]');
      if (!items || items.length === 0) return;
      const checked = Array.from(items).find((el) => el.getAttribute('aria-checked') === 'true');
      (checked ?? items[0]).focus();
    });
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target;
      if (target instanceof Node && !menuContainerRef.current?.contains(target)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        window.requestAnimationFrame(() => menuButtonRef.current?.focus());
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(focusTimer);
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const activeTopic = useMemo(() => {
    if (!chapter || chapter.topics.length === 0) return undefined;
    return chapter.topics.find((t) => t.id === activeTopicId) ?? chapter.topics[0];
  }, [chapter, activeTopicId]);

  const activeTopicHasSim = topicHasSimulation(activeTopic);

  useEffect(() => {
    if (initialTopicId && chapter?.topics.some((t) => t.id === initialTopicId)) {
      setActiveTopicId(initialTopicId);
    } else if (chapter?.topics[0]) {
      setActiveTopicId(chapter.topics[0].id);
    } else {
      setActiveTopicId('');
    }
    setMenuOpen(false);
    const targetTopic =
      (initialTopicId && chapter?.topics.find((t) => t.id === initialTopicId)) ||
      chapter?.topics[0];
    if (!initialSectionId) {
      setLessonTab(topicHasSimulation(targetTopic) ? 'simulate' : 'read');
    }
  }, [chapterId, initialTopicId, initialSectionId, chapter]);

  useEffect(() => {
    if (initialSectionId) {
      setLessonTab(mapSectionToLessonTab(initialSectionId, activeTopicHasSim));
      setMenuOpen(false);
    }
  }, [initialSectionId, sectionFocusNonce, activeTopicHasSim]);

  useEffect(() => {
    if (!activeTopicHasSim && lessonTab === 'simulate') {
      setLessonTab('read');
    }
  }, [activeTopicHasSim, lessonTab]);

  if (!chapter) {
    return (
      <div className="ml-card rounded-2xl border p-6 text-center">
        <p className="text-base font-semibold text-[#17243a] dark:text-white">Chapter Not Found</p>
        <button
          type="button"
          onClick={() => onNavigate('chapters')}
          className="ml-btn-primary mt-4 min-h-[44px] rounded-xl px-5 py-2.5 text-sm font-semibold cursor-pointer"
        >
          Back to Chapters
        </button>
      </div>
    );
  }

  // Planned Chapter View (Chapters 5-7)
  if (chapter.status === 'planned' || chapter.topics.length === 0) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => onNavigate('chapters')}
          className="ml-btn-quiet !min-h-[44px] !px-1 !text-[var(--ml-accent-text)] !font-semibold"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>All Chapters</span>
        </button>

        <div className="ml-card rounded-2xl border p-4">
          <div className="text-sm font-mono font-semibold text-amber-700 dark:text-amber-300">
            Chapter {chapter.number} · Planned ({chapter.milestone})
          </div>
          <h1 className="ml-h1 mt-1.5">
            {chapter.title}
          </h1>
          <p className="ml-body mt-2">
            {chapter.description}
          </p>
        </div>

        <div className="ml-segmented !grid grid-cols-2 w-full">
          <button
            type="button"
            aria-pressed={plannedTab === 'topics'}
            onClick={() => setPlannedTab('topics')}
            data-active={plannedTab === 'topics'}
            className="ml-segmented-tab !min-h-[44px] w-full"
          >
            Topics ({chapter.topicTitles.length})
          </button>
          <button
            type="button"
            aria-pressed={plannedTab === 'objectives'}
            onClick={() => setPlannedTab('objectives')}
            data-active={plannedTab === 'objectives'}
            className="ml-segmented-tab !min-h-[44px] w-full"
          >
            Objectives ({chapter.objectives.length})
          </button>
        </div>

        <div key={plannedTab} className="ml-tab-panel">
          {plannedTab === 'topics' ? (
            <ul className="ml-card divide-y divide-[var(--ml-border-subtle)] rounded-2xl border px-4 ml-body-sm">
              {chapter.topicTitles.map((title, idx) => (
                <li key={title} className="flex items-start gap-2.5 py-3">
                  <span className="font-mono text-xs font-semibold text-[var(--ml-accent-text)] mt-0.5">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span>{title}</span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="ml-card space-y-3 rounded-2xl border p-4">
              <ul className="divide-y divide-[var(--ml-border-subtle)] ml-body-sm">
                {chapter.objectives.map((obj) => (
                  <li key={obj.id} className="py-2.5 first:pt-0 last:pb-0">
                    <span className="font-mono text-xs font-semibold text-[var(--ml-accent-text)]">{obj.code}: </span>
                    {obj.statement}
                  </li>
                ))}
              </ul>
              <div className="ml-callout-indigo ml-label">
                <span className="font-semibold text-[var(--ml-indigo-text)]">Prerequisites: </span>
                {chapter.prerequisites.join(' · ')}
              </div>
            </div>
          )}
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

  const isCompleted = activeTopic
    ? completedTopicIds.includes(activeTopic.id)
    : false;

  const visibleMenuItems = activeTopicHasSim
    ? CHAPTER_MENU_ITEMS
    : CHAPTER_MENU_ITEMS.filter((item) => item.id !== 'simulate');

  const activeMenuItem =
    visibleMenuItems.find((item) => item.id === lessonTab) ?? visibleMenuItems[0];

  const handleSelectTopic = (topicId: string) => {
    const nextT = chapter.topics.find((t) => t.id === topicId);
    setActiveTopicId(topicId);
    setLessonTab(topicHasSimulation(nextT) ? 'simulate' : 'read');
    setMenuOpen(false);
    scrollToTopRespectingMotion();
  };

  const handleChangeSection = (nextTab: LessonTab) => {
    setLessonTab(nextTab);
    setMenuOpen(false);
  };

  return (
    <div className="space-y-3">
      {/* Compact Chapter Header with Top-Right Three-Line Menu */}
      {activeTopic && (
        <header className="ml-card relative rounded-2xl border p-4 space-y-2.5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs font-mono text-[var(--ml-text-muted)]">
                <span className="rounded bg-[var(--ml-accent-soft)] px-1.5 py-0.5 font-semibold text-[var(--ml-accent-text)]">
                  Ch {String(chapter.number).padStart(2, '0')}
                </span>
                <span>
                  Topic {activeTopic.order}/{chapter.topics.length}
                </span>
                <span aria-hidden="true">·</span>
                <span>{activeTopic.estimatedMinutes}m</span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-[var(--ml-text-primary)]">
                  {activeMenuItem.label}
                </span>
              </div>
              <h1 className="ml-h2 !text-[21px] break-words">
                {activeTopic.title}
              </h1>
            </div>

            <div className="relative shrink-0" ref={menuContainerRef}>
              <button
                ref={menuButtonRef}
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                aria-controls="mobile-chapter-section-menu"
                aria-label="Chapter learning sections menu"
                className={`ml-btn-icon !h-11 !w-11 !rounded-xl ${
                  menuOpen
                    ? '!border-[var(--ml-accent)] !bg-[var(--ml-accent-soft)] !text-[var(--ml-accent-text)]'
                    : ''
                }`}
              >
                {menuOpen ? (
                  <X className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Menu className="h-5 w-5" aria-hidden="true" />
                )}
              </button>

              {/* Compact Floating Dropdown Popover */}
              {menuOpen && (
                <div
                  ref={menuPopoverRef}
                  id="mobile-chapter-section-menu"
                  role="menu"
                  aria-label="Chapter learning sections"
                  className="ml-card ml-popover-enter absolute right-0 top-full z-50 mt-2 w-[204px] max-w-[calc(100vw-2rem)] rounded-2xl border border-[var(--ml-border-strong)] p-1.5 shadow-xl shadow-[#17243a]/10 dark:shadow-2xl dark:shadow-black/80 backdrop-blur-md space-y-1"
                >
                  {visibleMenuItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = lessonTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={isActive}
                        onKeyDown={(e) => handleRovingMenuKeyDown(e, 'vertical')}
                        onClick={() => handleChangeSection(item.id)}
                        className={`flex min-h-[44px] w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-semibold transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]'
                            : 'text-[var(--ml-text-secondary)] hover:bg-[var(--ml-bg-subtle)]'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon
                            className={`h-4 w-4 shrink-0 ${
                              isActive ? 'text-[var(--ml-accent-text)]' : 'text-[var(--ml-text-muted)]'
                            }`}
                            aria-hidden="true"
                          />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {isActive && (
                          <Check
                            className="h-4 w-4 shrink-0 text-[var(--ml-accent-text)]"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-[var(--ml-border)] pt-2">
            <button
              type="button"
              onClick={() => onNavigate('chapters')}
              className="ml-btn-quiet !min-h-[44px] !px-1 !text-[var(--ml-accent-text)] !font-semibold shrink-0"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>All Chapters</span>
            </button>

            <button
              type="button"
              aria-pressed={isCompleted}
              onClick={() => onToggleTopicComplete(activeTopic.id)}
              aria-label={isCompleted ? 'Mark topic incomplete' : 'Mark topic complete'}
              className={
                isCompleted
                  ? 'inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-emerald-600/45 bg-emerald-50 text-emerald-800 dark:border-emerald-500/45 dark:bg-emerald-500/15 dark:text-emerald-300 px-3 text-xs font-semibold transition-colors cursor-pointer shrink-0'
                  : 'ml-btn-secondary !min-h-[44px] !px-3 !text-xs shrink-0'
              }
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{isCompleted ? 'Completed' : 'Mark Complete'}</span>
            </button>
          </div>
        </header>
      )}

      {activeTopic && (
        <>
          <MobileTopicWorkspace
            key={activeTopic.id}
            chapterNumber={chapter.number}
            topic={activeTopic}
            lessonTab={lessonTab}
            onSelectLessonTab={handleChangeSection}
            onNavigate={onNavigate}
          />

          {/* Single Bottom Topic Navigation */}
          <nav
            aria-label="Topic navigation"
            className="grid grid-cols-2 gap-2.5 pt-2"
          >
            {prevTopic ? (
              <button
                type="button"
                onClick={() => handleSelectTopic(prevTopic.id)}
                className="ml-card ml-card-interactive flex min-h-[52px] min-w-0 items-center gap-2 rounded-xl border px-3 py-2 text-left text-[var(--ml-text-secondary)] cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4 shrink-0 text-[var(--ml-accent-text)]" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] font-mono text-[var(--ml-text-muted)]">
                    Prev Topic
                  </span>
                  <span className="block truncate text-xs font-semibold text-[var(--ml-text-primary)]">
                    {prevTopic.order}. {prevTopic.title}
                  </span>
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('chapters')}
                className="ml-card ml-card-interactive flex min-h-[52px] min-w-0 items-center gap-2 rounded-xl border px-3 py-2 text-left text-[var(--ml-text-secondary)] cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4 shrink-0 text-[var(--ml-text-muted)]" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] font-mono text-[var(--ml-text-muted)]">
                    Curriculum
                  </span>
                  <span className="block truncate text-xs font-semibold text-[var(--ml-text-primary)]">
                    All Chapters
                  </span>
                </span>
              </button>
            )}

            {nextTopic ? (
              <button
                type="button"
                onClick={() => handleSelectTopic(nextTopic.id)}
                className="ml-btn-primary flex min-h-[52px] min-w-0 items-center justify-end gap-2 rounded-xl px-3 py-2 text-right cursor-pointer"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] font-mono font-medium text-[#e3f4f6] dark:text-[#0c1218]/80">
                    Next Topic
                  </span>
                  <span className="block truncate text-xs font-bold text-white dark:text-[#0c1218]">
                    {nextTopic.order}. {nextTopic.title}
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('chapters')}
                className="ml-btn-primary flex min-h-[52px] min-w-0 items-center justify-end gap-2 rounded-xl px-3 py-2 text-right cursor-pointer"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] font-mono font-medium text-[#e3f4f6] dark:text-[#0c1218]/80">
                    Finish Chapter
                  </span>
                  <span className="block truncate text-xs font-bold text-white dark:text-[#0c1218]">
                    All Chapters
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            )}
          </nav>
        </>
      )}
    </div>
  );
}

interface MobileTopicWorkspaceProps {
  chapterNumber: number;
  topic: TopicModule;
  lessonTab: LessonTab;
  onSelectLessonTab: (tab: LessonTab) => void;
  onNavigate: NavigateFn;
}

function MobileTopicWorkspace({
  chapterNumber,
  topic,
  lessonTab,
  onSelectLessonTab,
  onNavigate,
}: MobileTopicWorkspaceProps) {
  const [expandedConceptId, setExpandedConceptId] = useState<string | null>(
    topic.concepts[0]?.id ?? null
  );
  const [showObjectives, setShowObjectives] = useState(false);
  const [showDerivations, setShowDerivations] = useState(false);
  const [angleMode, setAngleMode] = useState<AngleMode>('fm');
  const [showMisconceptions, setShowMisconceptions] = useState(false);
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
    if (link.topicId && link.topicId !== topic.id) {
      onNavigate('chapter-detail', {
        chapterId: link.chapterId,
        topicId: link.topicId,
        sectionId: link.sectionId,
      });
      return;
    }
    const targetTab = mapSectionToLessonTab(link.sectionId, topicHasSimulation(topic));
    onSelectLessonTab(targetTab);
    scrollToTopRespectingMotion();
  };

  // Simulation controls state (kept alive across Read/Maths/Check switches!)
  const simMeta = useMemo(() => resolveTopicSimulationMeta(topic), [topic]);
  const guide = useMemo(() => getMobileSimulationGuide(simMeta.guideKey), [simMeta.guideKey]);
  const initialParams = useMemo(() => buildInitialParams(topic), [topic]);

  const [advancedControlsOpen, setAdvancedControlsOpen] = useState<boolean>(false);
  const [justReset, setJustReset] = useState<boolean>(false);
  const resetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);
  const [waveform, setWaveform] = useState<WaveformType>(initialParams.waveform);
  const [frequencyHz, setFrequencyHz] = useState<number>(initialParams.frequencyHz);
  const [carrierFreqHz, setCarrierFreqHz] = useState<number>(initialParams.carrierFreqHz);
  const [harmonicsCount, setHarmonicsCount] = useState<number>(initialParams.harmonicsCount);
  const [modIndex, setModIndex] = useState<number>(initialParams.modIndex);
  const [loPhaseErrorEnabled, setLoPhaseErrorEnabled] = useState<boolean>(
    initialParams.loPhaseErrorEnabled
  );
  const [loPhaseErrorDeg, setLoPhaseErrorDeg] = useState<number>(initialParams.loPhaseErrorDeg);
  const [loFreqErrorEnabled, setLoFreqErrorEnabled] = useState<boolean>(
    initialParams.loFreqErrorEnabled
  );
  const [loFreqErrorHz, setLoFreqErrorHz] = useState<number>(initialParams.loFreqErrorHz);
  const [attenuationDb, setAttenuationDb] = useState<number>(initialParams.attenuationDb);
  const [awgnEnabled, setAwgnEnabled] = useState<boolean>(initialParams.awgnEnabled);
  const [snrDb, setSnrDb] = useState<number>(initialParams.snrDb);
  const [demodOverride, setDemodOverride] = useState<'envelope' | 'coherent'>(
    initialParams.demodOverride
  );
  const [schemeOverride, setSchemeOverride] = useState<
    MobileSimulationParamsState['schemeOverride']
  >(initialParams.schemeOverride);
  const [chartTab, setChartTab] = useState<MobileChartTab>('time');

  const currentParams: MobileSimulationParamsState = {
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
    demodOverride,
    schemeOverride,
  };

  const applyParamPatch = (patch: Partial<MobileSimulationParamsState>) => {
    if (patch.waveform !== undefined) setWaveform(patch.waveform);
    if (patch.frequencyHz !== undefined) setFrequencyHz(patch.frequencyHz);
    if (patch.carrierFreqHz !== undefined) setCarrierFreqHz(patch.carrierFreqHz);
    if (patch.harmonicsCount !== undefined) setHarmonicsCount(patch.harmonicsCount);
    if (patch.modIndex !== undefined) setModIndex(patch.modIndex);
    if (patch.loPhaseErrorEnabled !== undefined) setLoPhaseErrorEnabled(patch.loPhaseErrorEnabled);
    if (patch.loPhaseErrorDeg !== undefined) setLoPhaseErrorDeg(patch.loPhaseErrorDeg);
    if (patch.loFreqErrorEnabled !== undefined) setLoFreqErrorEnabled(patch.loFreqErrorEnabled);
    if (patch.loFreqErrorHz !== undefined) setLoFreqErrorHz(patch.loFreqErrorHz);
    if (patch.attenuationDb !== undefined) setAttenuationDb(patch.attenuationDb);
    if (patch.awgnEnabled !== undefined) setAwgnEnabled(patch.awgnEnabled);
    if (patch.snrDb !== undefined) setSnrDb(patch.snrDb);
    if (patch.demodOverride !== undefined) setDemodOverride(patch.demodOverride);
    if (patch.schemeOverride !== undefined) setSchemeOverride(patch.schemeOverride);
  };

  const handleResetSimulation = () => {
    applyParamPatch(initialParams);
    setAdvancedControlsOpen(false);
    setJustReset(true);
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
    }
    resetTimerRef.current = window.setTimeout(() => setJustReset(false), 1100);
  };

  const isCustomLabPreset =
    simMeta.preset === 'signals-energy-power-symmetry' ||
    simMeta.preset === 'continuous-convolution-lab' ||
    simMeta.preset === 'fourier-series-complex' ||
    simMeta.preset === 'fourier-transform-pulse' ||
    simMeta.preset === 'hilbert-transform-lab' ||
    simMeta.preset === 'am-family-compare' ||
    simMeta.preset === 'angle-fundamentals' ||
    simMeta.preset === 'bessel-carson-lab' ||
    simMeta.preset === 'awgn-channel-lab' ||
    simMeta.preset === 'analog-noise-fom-lab' ||
    simMeta.preset === 'fm-pre-de-emphasis-lab' ||
    simMeta.preset === 'pll-fm-threshold-lab' ||
    simMeta.preset === 'superhet-receiver-lab' ||
    simMeta.preset === 'radio-link-budget-lab';

  const simData = useMemo(() => {
    const cfg: SimulationConfig = createDefaultSimulationConfig();
    cfg.source.waveform = waveform;
    cfg.source.frequencyHz = frequencyHz;
    cfg.source.harmonicsCount = harmonicsCount;
    cfg.txRx.carrierFrequencyHz = carrierFreqHz;

    const preset = simMeta.preset;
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
    } else if (preset === 'dsb-sc' || preset === 'lo-phase-error') {
      cfg.txRx.modulation = 'dsb-sc';
      cfg.txRx.demodulation = preset === 'lo-phase-error' ? 'coherent' : demodOverride;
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
    simMeta.preset,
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
    demodOverride,
    schemeOverride,
  ]);

  const mobileTopicWindow = Math.min(320, simData.result.samples.length);
  const topicPlayback = useSimulationPlayback({
    totalSteps: !isCustomLabPreset ? Math.max(1, mobileTopicWindow) : 1,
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
    ? `t=${(topicActiveSample.t * 1000).toFixed(1)}ms · m=${topicActiveSample.message.toFixed(2)}V · r=${topicActiveSample.received.toFixed(2)}V · Out=${topicActiveSample.demodulated.toFixed(2)}V`
    : 'Static full waveform inspection';
  const showTxRxChainTab = simData.cfg.txRx.modulation !== 'baseband';
  const effectiveChartTab: MobileChartTab =
    chartTab === 'chain' && !showTxRxChainTab ? 'time' : chartTab;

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

  const observation = useMemo(
    () => guide.observe(currentParams, simData.result.measurements),
    [
      guide,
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
      demodOverride,
      schemeOverride,
      simData.result.measurements,
    ]
  );

  // Render primary & secondary standard controls cleanly per preset
  const renderStandardControls = () => {
    const p = simData.preset;

    const waveformSelector = (label = 'Signal Shape') => (
      <div className="ml-panel rounded-xl border p-3.5">
        <label htmlFor="mobile-topic-waveform" className="block text-sm font-medium text-[var(--ml-text-primary)]">
          {label}
        </label>
        <select
          id="mobile-topic-waveform"
          value={waveform}
          onChange={(e) => setWaveform(e.target.value as WaveformType)}
          className="ml-select mt-2 w-full !bg-[var(--ml-bg-surface)]"
        >
          <option value="sine" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Sinusoidal Tone</option>
          <option value="square" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Square Wave</option>
          <option value="triangle" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Triangle Wave</option>
          <option value="pulse" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Rectangular Pulse</option>
        </select>
        {guide.controlHints.waveform && (
          <p className="ml-label mt-1.5 leading-relaxed">
            {guide.controlHints.waveform}
          </p>
        )}
      </div>
    );

    const frequencySlider = (
      <ParameterSlider
        label="Message Frequency (fm)"
        value={frequencyHz}
        min={16}
        max={96}
        step={8}
        defaultValue={initialParams.frequencyHz}
        unit="Hz"
        precision={0}
        hint={guide.controlHints.frequencyHz}
        onChange={setFrequencyHz}
      />
    );

    const carrierSlider = (
      <ParameterSlider
        label="Carrier Frequency (fc)"
        value={carrierFreqHz}
        min={320}
        max={1600}
        step={40}
        defaultValue={initialParams.carrierFreqHz}
        unit="Hz"
        precision={0}
        hint={
          guide.controlHints.carrierFreqHz ??
          'Shifts the radio carrier center frequency without changing the message.'
        }
        onChange={setCarrierFreqHz}
      />
    );

    const harmonicsSlider = (
      <ParameterSlider
        label="Harmonics Added (N)"
        value={harmonicsCount}
        min={1}
        max={35}
        step={1}
        defaultValue={initialParams.harmonicsCount}
        precision={0}
        hint={guide.controlHints.harmonicsCount}
        onChange={setHarmonicsCount}
      />
    );

    const modIndexSlider = (
      <ParameterSlider
        label={
          p === 'am-modulation'
            ? 'Modulation Strength (μ)'
            : p === 'fm-modulation' || p === 'awgn-snr'
            ? 'FM Index (β)'
            : 'Phase Swing (Δφ)'
        }
        value={modIndex}
        min={0.2}
        max={p === 'am-modulation' ? 1.6 : 4.5}
        step={0.05}
        defaultValue={initialParams.modIndex}
        unit={p === 'am-modulation' ? '' : 'rad'}
        precision={2}
        hint={guide.controlHints.modIndex}
        onChange={setModIndex}
      />
    );

    const phaseErrorControl = (
      <div className="ml-panel rounded-xl border p-3.5 space-y-2.5">
        <label className="flex min-h-[38px] items-center justify-between gap-2 text-sm font-medium text-[var(--ml-text-primary)] cursor-pointer">
          <span>LO Phase Error Toggle (Δφ)</span>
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
        {loPhaseErrorEnabled && (
          <ParameterSlider
            label="Receiver Phase Error (Δφ)"
            value={loPhaseErrorDeg}
            min={-180}
            max={180}
            step={5}
            defaultValue={initialParams.loPhaseErrorDeg || 45}
            unit="°"
            precision={0}
            hint={guide.controlHints.loPhaseErrorDeg}
            onChange={setLoPhaseErrorDeg}
          />
        )}
      </div>
    );

    const freqErrorControl = (
      <div className="ml-panel rounded-xl border p-3.5 space-y-2.5">
        <label className="flex min-h-[38px] items-center justify-between gap-2 text-sm font-medium text-[var(--ml-text-primary)] cursor-pointer">
          <span>LO Frequency Error Toggle (Δf)</span>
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
        {loFreqErrorEnabled && (
          <ParameterSlider
            label="LO Frequency Offset (Δf)"
            value={loFreqErrorHz}
            min={-40}
            max={40}
            step={2}
            defaultValue={12}
            unit="Hz"
            precision={0}
            hint={guide.controlHints.loFreqErrorHz}
            onChange={setLoFreqErrorHz}
          />
        )}
      </div>
    );

    const attenuationControl = (
      <ParameterSlider
        label="Channel Attenuation"
        value={attenuationDb}
        min={0}
        max={24}
        step={1}
        defaultValue={0}
        unit="dB"
        precision={0}
        hint={
          guide.controlHints.attenuationDb ??
          'Scales r(t) and Rx power before demodulation; signal and channel noise attenuate equally.'
        }
        onChange={setAttenuationDb}
      />
    );

    const snrSlider = (
      <ParameterSlider
        label="Channel SNR"
        value={snrDb}
        min={0}
        max={30}
        step={1}
        defaultValue={initialParams.snrDb}
        unit="dB"
        precision={0}
        hint={guide.controlHints.snrDb}
        onChange={setSnrDb}
      />
    );

    let primaryControls: React.ReactNode = null;
    let advancedControls: React.ReactNode = null;
    let advancedSummary = 'Waveform, carrier settings';

    if (p === 'waveform-explorer' || p === 'fourier-gibbs') {
      primaryControls = (
        <>
          {waveformSelector('Signal Shape')}
          {harmonicsSlider}
        </>
      );
      advancedControls = frequencySlider;
      advancedSummary = 'Message frequency';
    } else if (p === 'am-modulation') {
      primaryControls = (
        <>
          {modIndexSlider}
          <div className="ml-panel rounded-xl border p-3.5 space-y-2">
            <div className="text-sm font-medium text-[var(--ml-text-primary)]">AM Receiver Detector</div>
            <div className="ml-segmented !grid grid-cols-2 w-full">
              {(
                [
                  { id: 'envelope', label: 'Envelope Det.' },
                  { id: 'coherent', label: 'Coherent LO' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={demodOverride === opt.id}
                  onClick={() => setDemodOverride(opt.id)}
                  data-active={demodOverride === opt.id}
                  className="ml-segmented-tab !min-h-[42px] w-full !px-2 !text-xs"
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          {phaseErrorControl}
          {freqErrorControl}
          {attenuationControl}
        </>
      );
      advancedControls = (
        <>
          {frequencySlider}
          {waveformSelector('Message Waveform')}
          {carrierSlider}
        </>
      );
      advancedSummary = 'Message fm, waveform, carrier fc';
    } else if (p === 'dsb-sc') {
      primaryControls = (
        <>
          <div className="ml-panel rounded-xl border p-3.5 space-y-2">
            <div className="text-sm font-medium text-[var(--ml-text-primary)]">Receiver Detector</div>
            <div className="ml-segmented !grid grid-cols-2 w-full">
              {(
                [
                  { id: 'coherent', label: 'Coherent LO' },
                  { id: 'envelope', label: 'Envelope Det.' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={demodOverride === opt.id}
                  onClick={() => setDemodOverride(opt.id)}
                  data-active={demodOverride === opt.id}
                  className="ml-segmented-tab !min-h-[44px] w-full !px-2 !text-xs"
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {guide.controlHints.demodOverride && (
              <p className="ml-label leading-relaxed">
                {guide.controlHints.demodOverride}
              </p>
            )}
          </div>
          {phaseErrorControl}
          {freqErrorControl}
          {attenuationControl}
        </>
      );
      advancedControls = (
        <>
          {waveformSelector('Message Waveform')}
          {frequencySlider}
          {carrierSlider}
        </>
      );
      advancedSummary = 'Waveform, message fm, carrier fc';
    } else if (p === 'lo-phase-error') {
      primaryControls = (
        <>
          {phaseErrorControl}
          {freqErrorControl}
          {attenuationControl}
        </>
      );
      advancedControls = (
        <>
          {frequencySlider}
          {waveformSelector('Message Waveform')}
          {carrierSlider}
        </>
      );
      advancedSummary = 'Message fm, waveform, carrier fc';
    } else if (p === 'ssb-usb') {
      primaryControls = (
        <>
          <div className="ml-panel rounded-xl border p-3.5 space-y-2">
            <div className="text-sm font-medium text-[var(--ml-text-primary)]">Transmitted Sideband</div>
            <div className="ml-segmented !grid grid-cols-2 w-full">
              {(
                [
                  { id: 'ssb-usb', label: 'Upper (USB)' },
                  { id: 'ssb-lsb', label: 'Lower (LSB)' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={schemeOverride === opt.id}
                  onClick={() => setSchemeOverride(opt.id)}
                  data-active={schemeOverride === opt.id}
                  className="ml-segmented-tab !min-h-[44px] w-full !px-2 !text-xs"
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {guide.controlHints.schemeOverride && (
              <p className="ml-label leading-relaxed">
                {guide.controlHints.schemeOverride}
              </p>
            )}
          </div>
          {phaseErrorControl}
          {freqErrorControl}
          {attenuationControl}
        </>
      );
      advancedControls = (
        <>
          {waveformSelector('Message Waveform')}
          {frequencySlider}
          {carrierSlider}
        </>
      );
      advancedSummary = 'Waveform, message fm, carrier fc';
    } else if (p === 'vsb-modulation') {
      primaryControls = (
        <>
          {waveformSelector('Message Waveform')}
          {phaseErrorControl}
          {freqErrorControl}
          {attenuationControl}
        </>
      );
      advancedControls = (
        <>
          {frequencySlider}
          {carrierSlider}
        </>
      );
      advancedSummary = 'Message fm, carrier fc';
    } else if (p === 'fm-modulation' || p === 'pm-modulation') {
      primaryControls = (
        <>
          {modIndexSlider}
          {frequencySlider}
        </>
      );
      advancedControls = (
        <>
          {waveformSelector('Message Waveform')}
          {carrierSlider}
        </>
      );
      advancedSummary = 'Waveform, carrier fc';
    } else if (p === 'awgn-snr') {
      primaryControls = (
        <>
          {snrSlider}
          {modIndexSlider}
        </>
      );
      advancedControls = (
        <>
          {frequencySlider}
          {waveformSelector('Message Waveform')}
          {carrierSlider}
        </>
      );
      advancedSummary = 'Message fm, waveform, carrier fc';
    } else if (p === 'scheme-snr-compare') {
      primaryControls = (
        <>
          <div className="ml-panel rounded-xl border p-3.5">
            <label htmlFor="mobile-topic-scheme" className="block text-sm font-medium text-[var(--ml-text-primary)]">
              Modulation Scheme
            </label>
            <select
              id="mobile-topic-scheme"
              value={schemeOverride}
              onChange={(e) =>
                setSchemeOverride(
                  e.target.value as 'am' | 'dsb-sc' | 'ssb-usb' | 'fm' | 'pm'
                )
              }
              className="ml-select mt-2 w-full !bg-[var(--ml-bg-surface)]"
            >
              <option value="fm" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Wideband FM</option>
              <option value="pm" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Phase Mod (PM)</option>
              <option value="am" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Conventional AM</option>
              <option value="dsb-sc" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">DSB-SC</option>
              <option value="ssb-usb" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">SSB-USB</option>
            </select>
            {guide.controlHints.schemeOverride && (
              <p className="ml-label mt-1.5 leading-relaxed">
                {guide.controlHints.schemeOverride}
              </p>
            )}
          </div>
          {snrSlider}
        </>
      );
      advancedControls = (
        <>
          {frequencySlider}
          {waveformSelector('Message Waveform')}
          {carrierSlider}
        </>
      );
      advancedSummary = 'Message fm, waveform, carrier fc';
    }

    return (
      <section className="ml-card rounded-2xl border p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="ml-kicker !text-[var(--ml-text-muted)]">
            Adjust Parameters
          </span>
          <button
            type="button"
            onClick={handleResetSimulation}
            className={`ml-btn-secondary !min-h-[40px] !px-3 !text-xs ${
              justReset
                ? '!border-emerald-500/50 !text-emerald-700 dark:!text-emerald-300'
                : ''
            }`}
          >
            {justReset ? (
              <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            ) : (
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            )}
            <span>Reset</span>
          </button>
        </div>

        <div className="space-y-3">{primaryControls}</div>

        {advancedControls && (
          <>
            {advancedControlsOpen && (
              <div className="ml-reveal space-y-3 pt-1">{advancedControls}</div>
            )}

            <button
              type="button"
              onClick={() => setAdvancedControlsOpen((v) => !v)}
              aria-expanded={advancedControlsOpen}
              className="ml-btn-secondary w-full justify-between !text-xs"
            >
              <span className="truncate">Advanced parameters ({advancedSummary})</span>
              <span className="shrink-0 font-mono text-[var(--ml-accent-text)]">
                {advancedControlsOpen ? 'Hide' : 'Show'}
              </span>
            </button>
          </>
        )}
      </section>
    );
  };

  return (
    <div>
      {/* SIMULATE SECTION — Always mounted when topic has a simulation to preserve state */}
      {topicHasSimulation(topic) && (
      <div className={lessonTab === 'simulate' ? 'space-y-3' : 'hidden'}>

        {isCustomLabPreset ? (
          <div className="space-y-3.5">
            {simData.preset === 'signals-energy-power-symmetry' && (
              <EnergyPowerSymmetryLabPanel compactMobileMode />
            )}
            {simData.preset === 'continuous-convolution-lab' && (
              <ContinuousConvolutionLabPanel compactMobileMode />
            )}
            {simData.preset === 'fourier-series-complex' && (
              <FourierSeriesLabPanel compactMobileMode />
            )}
            {simData.preset === 'fourier-transform-pulse' && (
              <div className="space-y-5">
                <FourierTransformPulsePanel compactMobileMode />
                <div className="border-t border-[var(--ml-border-subtle)] pt-4 space-y-3">
                  <div>
                    <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-accent-text)]">
                      Additional Simulation · Chapter 1
                    </div>
                    <h3 className="mt-0.5 font-display text-base font-bold text-[#17243a] dark:text-white">
                      Fourier Transform Properties Explorer
                    </h3>
                  </div>
                  <FourierPropertiesLabPanel compactMobileMode />
                </div>
              </div>
            )}
            {simData.preset === 'hilbert-transform-lab' && (
              <HilbertTransformLabPanel compactMobileMode />
            )}
            {simData.preset === 'am-family-compare' && (
              <AmComparisonLabPanel compactMobileMode />
            )}
            {simData.preset === 'angle-fundamentals' && (
              <AngleModulationPanel
                activeMode={angleMode}
                onModeChange={setAngleMode}
                compactMobileMode
              />
            )}
            {simData.preset === 'bessel-carson-lab' && (
              <BesselCarsonLabPanel compactMobileMode />
            )}
            {simData.preset === 'awgn-channel-lab' && (
              <AwgnChannelLabPanel compactMobileMode />
            )}
            {simData.preset === 'analog-noise-fom-lab' && (
              <AnalogNoisePerformancePanel compactMobileMode />
            )}
            {simData.preset === 'fm-pre-de-emphasis-lab' && (
              <FmPreDeEmphasisLabPanel compactMobileMode />
            )}
            {simData.preset === 'pll-fm-threshold-lab' && (
              <PllFmThresholdLabPanel compactMobileMode />
            )}
            {simData.preset === 'superhet-receiver-lab' && (
              <SuperhetReceiverLabPanel compactMobileMode />
            )}
            {simData.preset === 'radio-link-budget-lab' && (
              <RadioLinkBudgetLabPanel compactMobileMode />
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {/* 1. Live Signal Visualization First */}
            <div className="space-y-2.5">
              <SimulationPlaybackBar
                compact
                mode={topicPlayback.mode}
                onModeChange={topicPlayback.setMode}
                isPlaying={topicPlayback.isPlaying}
                onTogglePlay={topicPlayback.togglePlay}
                onRestart={topicPlayback.restart}
                onStepBackward={() => topicPlayback.stepBackward(4)}
                onStepForward={() => topicPlayback.stepForward(4)}
                speed={topicPlayback.speed}
                onSpeedChange={topicPlayback.setSpeed}
                totalSteps={mobileTopicWindow}
                currentStep={topicPlayback.cursorIndex}
                onSeekStep={topicPlayback.scrubToIndex}
                seekLabel="Timeline sample position"
                progressPct={
                  mobileTopicWindow > 1
                    ? (topicPlayback.cursorIndex / (mobileTopicWindow - 1)) * 100
                    : 0
                }
                stageLabel={
                  showTxRxChainTab
                    ? `${simData.cfg.txRx.modulation.toUpperCase()} → ${simData.cfg.txRx.demodulation}`
                    : `Baseband (${simData.cfg.source.harmonicsCount} harmonics)`
                }
                readoutText={topicPlaybackReadout}
              />

              <div
                className={`ml-segmented !grid ${showTxRxChainTab ? 'grid-cols-4' : 'grid-cols-3'} w-full`}
                role="tablist"
                aria-label="Lesson signal plots"
              >
                {(
                  showTxRxChainTab
                    ? ([
                        { id: 'time', label: 'Time' },
                        { id: 'chain', label: 'Tx→Rx' },
                        { id: 'spectrum', label: 'Spectrum' },
                        { id: 'iq', label: 'I/Q' },
                      ] as const)
                    : ([
                        { id: 'time', label: 'Time Wave' },
                        { id: 'spectrum', label: 'Spectrum' },
                        { id: 'iq', label: 'I/Q Phasor' },
                      ] as const)
                ).map((tab) => {
                  const active = effectiveChartTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      tabIndex={active ? 0 : -1}
                      onClick={() => setChartTab(tab.id)}
                      onKeyDown={(e) => handleRovingTabKeyDown(e)}
                      data-active={active}
                      className="ml-segmented-tab !min-h-[42px] w-full !px-1 !text-xs min-[360px]:!text-[13px]"
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div key={effectiveChartTab} className="ml-tab-panel">
                {effectiveChartTab === 'time' && (
                  <OscilloscopePlot
                    samples={simData.result.samples}
                    visibleTraces={visibleTraces}
                    windowCycles={320}
                    heightClass="h-56"
                    activeSampleIndex={topicActiveSampleIndex}
                    onSelectSampleIndex={topicPlayback.scrubToIndex}
                  />
                )}
                {effectiveChartTab === 'chain' && showTxRxChainTab && (
                  <SignalChainAnimator
                    compact
                    config={simData.cfg}
                    result={simData.result}
                    cursorIndex={topicPlayback.cursorIndex}
                    isPlaying={topicPlayback.isPlaying && topicPlayback.mode === 'dynamic'}
                    windowSamples={mobileTopicWindow}
                    onSelectSampleIndex={topicPlayback.scrubToIndex}
                  />
                )}
                {effectiveChartTab === 'spectrum' && (
                  <SpectrumPlot
                    spectrum={simData.result.spectrum}
                    carrierFreqHz={simData.cfg.txRx.carrierFrequencyHz}
                    carsonBandwidthHz={simData.result.measurements.carsonBandwidthHz}
                    bandwidthStartHz={simData.result.measurements.bandwidthStartHz}
                    bandwidthEndHz={simData.result.measurements.bandwidthEndHz}
                    maxDisplayFreqHz={maxSpectrumDisplayHz}
                    heightClass="h-56"
                  />
                )}
                {effectiveChartTab === 'iq' && (
                  <IQPhasorPlot
                    trajectory={simData.result.iqTrajectory}
                    heightClass="h-60"
                    activeSampleIndex={topicActiveSampleIndex}
                  />
                )}
              </div>

              {/* Concise Live Readouts */}
              <div className="grid grid-cols-2 gap-2">
                <div className="ml-metric-tile !bg-[var(--ml-bg-surface)] !p-2.5">
                  <div className="truncate font-mono text-[10px] uppercase tracking-wider text-[var(--ml-text-muted)]">Bandwidth</div>
                  <div className="mt-0.5 truncate font-mono text-sm font-bold text-[var(--ml-accent-text)] tabular-nums">
                    {simData.result.measurements.carsonBandwidthHz.toFixed(0)} Hz
                  </div>
                </div>
                <div className="ml-metric-tile !bg-[var(--ml-bg-surface)] !p-2.5">
                  <div className="truncate font-mono text-[10px] uppercase tracking-wider text-[var(--ml-text-muted)]">Tx / Rx Power</div>
                  <div className="mt-0.5 truncate font-mono text-xs font-bold text-[var(--ml-text-primary)] tabular-nums">
                    {simData.result.measurements.txPowerW.toFixed(2)}W / {simData.result.measurements.rxSignalPowerW.toFixed(3)}W
                  </div>
                </div>
                <div className="ml-metric-tile col-span-2 !bg-[var(--ml-bg-surface)] !p-2.5">
                  <div className="truncate font-mono text-[10px] uppercase tracking-wider text-[var(--ml-text-muted)]">Output SNR</div>
                  <div className="mt-0.5 truncate font-mono text-sm font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {simData.result.measurements.outputSnrDb.toFixed(1)} dB
                  </div>
                </div>
              </div>
            </div>

            {/* 2. Essential Controls */}
            {renderStandardControls()}

            {/* 3. Dynamic Signal Observation */}
            <section
              className={`rounded-2xl border p-3.5 space-y-1.5 ${
                observation.tone === 'warning'
                  ? 'border-amber-500/45 bg-amber-50 dark:bg-amber-500/10'
                  : observation.tone === 'nominal'
                  ? 'border-emerald-500/40 bg-emerald-50 dark:border-emerald-500/35 dark:bg-emerald-500/10'
                  : 'ml-callout-accent border border-[var(--ml-border)] !rounded-2xl'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-mono font-semibold">
                {observation.tone === 'warning' ? (
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />
                ) : observation.tone === 'nominal' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-300" aria-hidden="true" />
                ) : (
                  <Info className="h-4 w-4 shrink-0 text-[var(--ml-accent-text)]" aria-hidden="true" />
                )}
                <span
                  className={
                    observation.tone === 'warning'
                      ? 'text-amber-800 dark:text-amber-300'
                      : observation.tone === 'nominal'
                      ? 'text-emerald-800 dark:text-emerald-300'
                      : 'text-[var(--ml-accent-text)]'
                  }
                >
                  {observation.statusLabel}
                </span>
              </div>
              <div className="text-[15px] font-semibold leading-snug text-[var(--ml-text-primary)]">
                {observation.headline}
              </div>
              <p className="ml-body-sm">
                {observation.explanation}
              </p>
            </section>

            {topic.id === 'ch4-topic-4' && (
              <section className="ml-card rounded-2xl border p-4 space-y-3">
                <div>
                  <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-accent-text)]">
                    Additional Simulation Subsection · Chapter 4 Part 3
                  </div>
                  <h2 className="ml-h2 mt-0.5">
                    FM Pre-Emphasis &amp; De-Emphasis Channel Simulation
                  </h2>
                </div>
                <FmPreDeEmphasisLabPanel compactMobileMode />
              </section>
            )}
          </div>
        )}
        {simulationQuiz && (
          <QuizTriggerCard
            quiz={simulationQuiz}
            variant="section"
            bestResult={quizProgress[simulationQuiz.id]}
            onOpen={setActiveQuiz}
          />
        )}
      </div>
      )}

      {/* READ SECTION — Conceptual Intuition & Real-World Context */}
      {lessonTab === 'read' && (
        <div key="read" className="ml-tab-panel space-y-4">
          <section className="ml-card rounded-2xl border p-4 space-y-3">
            <p className="ml-body">
              <MathText text={topic.introduction} />
            </p>

            <button
              type="button"
              onClick={() => setShowObjectives((v) => !v)}
              aria-expanded={showObjectives}
              className="ml-btn-secondary w-full justify-between !text-[var(--ml-accent-text)]"
            >
              <span>
                Objectives &amp; Prerequisites ({topic.objectives.length})
              </span>
              {showObjectives ? (
                <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
            </button>

            {showObjectives && (
              <div className="ml-reveal ml-panel space-y-3 rounded-xl border p-3.5 text-[15px]">
                <div>
                  <div className="font-semibold text-[var(--ml-text-primary)]">Learning Objectives</div>
                  <ul className="mt-1.5 space-y-2 text-[15px] leading-relaxed text-[var(--ml-text-body)]">
                    {topic.objectives.map((obj) => (
                      <li key={obj.id}>
                        <span className="font-mono text-sm font-semibold text-[var(--ml-accent-text)]">{obj.code}:</span>{' '}
                        <MathText text={obj.statement} />
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="border-t border-[var(--ml-border)] pt-2.5">
                  <div className="font-semibold text-[var(--ml-text-primary)]">Prerequisites</div>
                  <p className="ml-body-sm mt-1">
                    {topic.prerequisites.join(' · ')}
                  </p>
                </div>
              </div>
            )}
          </section>

          {topic.theoryParagraphs.length > 0 && (
            <section className="ml-card rounded-2xl border p-4 space-y-3">
              <h2 className="ml-h2">
                Core Theory
              </h2>
              <div className="ml-body space-y-3">
                {topic.theoryParagraphs.map((p, idx) => (
                  <p key={idx}>
                    <MathText text={p} />
                  </p>
                ))}
              </div>
            </section>
          )}

          <section className="space-y-2.5">
            <h2 className="ml-h2 px-0.5">
              Key Concepts ({topic.concepts.length})
            </h2>
            {topic.concepts.map((c) => {
              const isOpen = expandedConceptId === c.id;
              return (
                <div
                  key={c.id}
                  className="ml-card rounded-2xl border overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedConceptId((curr) => (curr === c.id ? null : c.id))
                    }
                    aria-expanded={isOpen}
                    className="flex min-h-[54px] w-full items-start justify-between gap-3 p-4 text-left cursor-pointer"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="ml-h3 !text-[var(--ml-accent-text)]">
                        {c.title}
                      </div>
                      {!isOpen && (
                        <p className="ml-body-sm mt-1">
                          <MathText text={c.summary} />
                        </p>
                      )}
                    </div>
                    {isOpen ? (
                      <ChevronUp className="mt-1 h-4 w-4 shrink-0 text-[var(--ml-text-muted)]" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="mt-1 h-4 w-4 shrink-0 text-[var(--ml-text-muted)]" aria-hidden="true" />
                    )}
                  </button>

                  {isOpen && (
                    <div className="ml-reveal ml-panel border-t border-[var(--ml-border-subtle)] p-4 space-y-3 text-[15px]">
                      <p className="ml-body">
                        <MathText text={c.summary} />
                      </p>
                      <div className="ml-callout-indigo">
                        <div className="ml-kicker !text-[10.5px] !text-[var(--ml-indigo-text)]">Why it exists</div>
                        <p className="ml-body-sm mt-1">
                          <MathText text={c.whyItExists} />
                        </p>
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-[var(--ml-text-primary)]">How it works</div>
                        <p className="ml-body-sm mt-1">
                          <MathText text={c.howItWorks} />
                        </p>
                      </div>
                      <ul className="space-y-1.5 border-t border-[var(--ml-border-subtle)] pt-2.5 text-[14px] leading-relaxed text-[var(--ml-text-body)]">
                        {c.keyTakeaways.map((kt) => (
                          <li key={kt} className="flex items-start gap-2">
                            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--ml-accent)]" aria-hidden="true" />
                            <span><MathText text={kt} /></span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })}
          </section>

          {topic.practicalApplications.length > 0 && (
            <section className="ml-card rounded-2xl border p-4 space-y-2.5">
              <div className="ml-kicker !text-[10.5px]">Engineering Systems</div>
              <h2 className="ml-h2">
                Real-World Role
              </h2>
              <div className="divide-y divide-[var(--ml-border-subtle)]">
                {topic.practicalApplications.map((app) => (
                  <div
                    key={app.system}
                    className="py-3 first:pt-1 last:pb-0"
                  >
                    <div className="ml-h3 !text-[var(--ml-accent-text)]">
                      {app.system}
                    </div>
                    <p className="ml-body-sm mt-1">
                      {app.role}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {topic.summary.length > 0 && (
            <section className="ml-card rounded-2xl border p-4 space-y-2.5">
              <h2 className="ml-h2">
                Key Takeaways
              </h2>
              <ul className="ml-callout-accent space-y-2 text-[14.5px] leading-relaxed text-[var(--ml-text-body)]">
                {topic.summary.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--ml-accent)]" aria-hidden="true" />
                    <span><MathText text={item} /></span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {topic.misconceptions.length > 0 && (
            <div className="ml-card rounded-2xl border p-4">
              <button
                type="button"
                onClick={() => setShowMisconceptions((v) => !v)}
                aria-expanded={showMisconceptions}
                className="ml-btn-quiet flex !min-h-[44px] w-full justify-between !px-1 text-left"
              >
                <span className="ml-h3">
                  Common Misconceptions ({topic.misconceptions.length})
                </span>
                {showMisconceptions ? (
                  <ChevronUp className="h-4 w-4 shrink-0 text-[var(--ml-accent-text)]" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0 text-[var(--ml-accent-text)]" aria-hidden="true" />
                )}
              </button>

              {showMisconceptions && (
                <div className="ml-reveal mt-3 divide-y divide-[var(--ml-border-subtle)] border-t border-[var(--ml-border-subtle)] pt-1 text-[14.5px] leading-relaxed">
                  {topic.misconceptions.map((m) => (
                    <div
                      key={m.id}
                      className="py-3 space-y-2"
                    >
                      <div className="font-semibold text-amber-800 dark:text-amber-300">
                        Myth: <MathText text={m.myth} />
                      </div>
                      <div className="ml-callout-accent text-[var(--ml-text-body)]">
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400">Reality: </span>
                        <MathText text={m.reality} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {conceptsQuiz && (
            <QuizTriggerCard
              quiz={conceptsQuiz}
              variant="section"
              bestResult={quizProgress[conceptsQuiz.id]}
              onOpen={setActiveQuiz}
            />
          )}

          {topicQuiz && (
            <QuizTriggerCard
              quiz={topicQuiz}
              variant="topic"
              bestResult={quizProgress[topicQuiz.id]}
              onOpen={setActiveQuiz}
            />
          )}
        </div>
      )}

      {/* MATHS SECTION — Authoritative Equations, Symbol Units & Derivations */}
      {lessonTab === 'math' && (
        <div key="math" className="ml-tab-panel space-y-4">
          {topic.id === 'ch3-topic-1' && (
            <div
              className="ml-segmented !grid grid-cols-2 w-full"
              role="group"
              aria-label="Angle modulation equation view"
            >
              <button
                type="button"
                aria-pressed={angleMode === 'fm'}
                onClick={() => setAngleMode('fm')}
                data-active={angleMode === 'fm'}
                className="ml-segmented-tab !min-h-[44px] w-full"
              >
                FM Equations
              </button>
              <button
                type="button"
                aria-pressed={angleMode === 'pm'}
                onClick={() => setAngleMode('pm')}
                data-active={angleMode === 'pm'}
                className="ml-segmented-tab !min-h-[44px] w-full"
              >
                PM Equations
              </button>
            </div>
          )}

          <div className="space-y-3.5">
            {displayedEquations.map((eq) => (
              <div
                key={eq.id}
                className="ml-card min-w-0 rounded-2xl border p-4"
              >
                <h2 className="ml-h3">
                  {eq.name}
                </h2>
                <div className="ml-plot my-3 min-w-0 max-w-full overflow-x-auto rounded-xl border px-3 py-2.5">
                  <MathFormula latex={eq.latex} displayMode />
                </div>
                <p className="ml-callout-accent ml-body-sm">
                  <span className="font-semibold text-[var(--ml-accent-text)]">Meaning: </span>
                  <MathText text={eq.physicalInterpretation} />
                </p>
                <div className="mt-3 divide-y divide-[var(--ml-border-subtle)] border-t border-[var(--ml-border-subtle)] pt-1 text-[14px] leading-relaxed text-[var(--ml-text-body)]">
                  {eq.variables.map((v) => (
                    <div key={v.symbol} className="min-w-0 break-words py-2">
                      <MathFormula latex={v.symbol} className="font-semibold text-[var(--ml-text-primary)]" />:{' '}
                      {v.meaning}
                      {v.unit ? ` (${v.unit})` : ''}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {displayedDerivations.length > 0 && (
            <div className="ml-card min-w-0 rounded-2xl border p-4">
              <button
                type="button"
                onClick={() => setShowDerivations((v) => !v)}
                aria-expanded={showDerivations}
                className="ml-btn-quiet flex !min-h-[44px] w-full justify-between !px-1 text-left"
              >
                <span className="ml-h3">
                  Step-by-Step Derivation ({displayedDerivations.length} steps)
                </span>
                {showDerivations ? (
                  <ChevronUp className="h-4 w-4 shrink-0 text-[var(--ml-accent-text)]" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0 text-[var(--ml-accent-text)]" aria-hidden="true" />
                )}
              </button>

              {showDerivations && (
                <div className="ml-reveal mt-3 space-y-3 border-t border-[var(--ml-border-subtle)] pt-3">
                  {displayedDerivations.map((step) => (
                    <div
                      key={step.stepNumber}
                      className="ml-panel min-w-0 rounded-xl border p-3.5"
                    >
                      <div className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--ml-accent-text)]">
                        Step {String(step.stepNumber).padStart(2, '0')} · {step.title}
                      </div>
                      <p className="ml-body-sm mt-1.5">
                        <MathText text={step.explanation} />
                      </p>
                      <div className="ml-plot mt-2.5 min-w-0 max-w-full overflow-x-auto rounded-lg border px-2.5 py-2">
                        <MathFormula latex={step.latex} displayMode />
                      </div>
                    </div>
                  ))}
                </div>
              )}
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
        </div>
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
