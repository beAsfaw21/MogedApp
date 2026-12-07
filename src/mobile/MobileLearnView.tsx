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
  HelpCircle,
  Info,
  Menu,
  RotateCcw,
  Sigma,
  SlidersHorizontal,
  X,
  XCircle,
} from 'lucide-react';
import { AmComparisonLabPanel } from '../components/lab/AmComparisonLabPanel';
import { AngleModulationPanel } from '../components/lab/AngleModulationPanel';
import { BesselCarsonLabPanel } from '../components/lab/BesselCarsonLabPanel';
import { FourierSeriesLabPanel } from '../components/lab/FourierSeriesLabPanel';
import { FourierTransformPulsePanel } from '../components/lab/FourierTransformPulsePanel';
import { HilbertTransformLabPanel } from '../components/lab/HilbertTransformLabPanel';
import { MathFormula, MathText } from '../components/ui/MathFormula';
import { ParameterSlider } from '../components/ui/ParameterSlider';
import { IQPhasorPlot } from '../components/visualizations/IQPhasorPlot';
import {
  OscilloscopePlot,
  type TraceKey,
} from '../components/visualizations/OscilloscopePlot';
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

type LessonTab = 'simulate' | 'read' | 'math' | 'check';
type MobileChartTab = 'time' | 'spectrum' | 'iq';

const CHAPTER_MENU_ITEMS: Array<{
  id: LessonTab;
  label: string;
  icon: typeof SlidersHorizontal;
}> = [
  { id: 'simulate', label: 'Simulate', icon: SlidersHorizontal },
  { id: 'read', label: 'Read', icon: BookOpen },
  { id: 'math', label: 'Maths', icon: Sigma },
  { id: 'check', label: 'Check', icon: HelpCircle },
];

function mapSectionToLessonTab(sectionId?: string): LessonTab {
  if (!sectionId || sectionId === 'section-simulation') return 'simulate';
  if (sectionId === 'section-equations' || sectionId === 'section-derivations') {
    return 'math';
  }
  if (sectionId === 'section-check') return 'check';
  if (
    sectionId === 'section-concepts' ||
    sectionId === 'section-overview' ||
    sectionId === 'section-theory' ||
    sectionId === 'section-applications'
  ) {
    return 'read';
  }
  return 'simulate';
}

function resolveTopicSimulationMeta(topic: TopicModule): {
  preset: SimulationPresetMode;
  guideKey: SimulationPresetMode | 'pre-post-snr-explorer' | 'fm-threshold-tradeoff';
  title: string;
  isSynthesized: boolean;
} {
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
  if (topic.id === 'ch4-topic-4') {
    return {
      preset: 'awgn-snr',
      guideKey: 'fm-threshold-tradeoff',
      title: 'FM Threshold & Noise-Drop Simulator',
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

  return {
    waveform: simDefaults?.waveform ?? 'sine',
    frequencyHz: simDefaults?.frequencyHz ?? 40,
    carrierFreqHz: simDefaults?.carrierFreqHz ?? 640,
    harmonicsCount: simDefaults?.harmonicsCount ?? 7,
    modIndex:
      simDefaults?.modulationIndex ??
      (meta.preset === 'awgn-snr' ? 2.5 : meta.preset === 'fm-modulation' ? 1.5 : 0.85),
    loPhaseErrorDeg: simDefaults?.localOscPhaseErrorDeg ?? 0,
    snrDb: simDefaults?.snrDb ?? 18,
    demodOverride: simDefaults?.demodulationScheme === 'envelope' ? 'envelope' : 'coherent',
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
        <h1 className="font-display text-[25px] font-bold leading-[1.18] tracking-tight text-[#17243a] dark:text-white px-0.5">
          Course Chapters
        </h1>

        <div className="space-y-2.5">
          {availableChapters.map((ch) => {
            const doneTopics = ch.topics.filter((t) =>
              completedTopicIds.includes(t.id)
            ).length;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => onNavigate('chapter-detail', { chapterId: ch.id })}
                className="ml-card flex w-full flex-col gap-1.5 rounded-2xl border p-4 text-left transition-colors hover:border-[#087f8c]/50 active:border-[#087f8c] dark:hover:border-[#35c6c8]/50 dark:active:border-[#35c6c8] cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-mono">
                  <span className="font-semibold text-[#066d78] dark:text-[#47d3d5]">
                    Chapter {ch.number}
                  </span>
                  <span className="text-[#52647b] dark:text-slate-300 tabular-nums">
                    {doneTopics}/{ch.topics.length} completed
                  </span>
                </div>

                <div className="font-display text-[18px] font-bold leading-snug text-[#17243a] dark:text-white">
                  {ch.title}
                </div>
                <p className="text-[14px] leading-relaxed text-[#344763] dark:text-slate-300">
                  {ch.subtitle}
                </p>

                <div className="mt-1 flex items-center justify-between border-t border-[#d8e1ed] dark:border-[#303945] pt-2.5 text-sm font-semibold text-[#066d78] dark:text-[#47d3d5]">
                  <span>{ch.topics.length} interactive topics</span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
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
  const [lessonTab, setLessonTab] = useState<LessonTab>(() =>
    mapSectionToLessonTab(initialSectionId)
  );
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [plannedTab, setPlannedTab] = useState<'topics' | 'objectives'>('topics');
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target;
      if (target instanceof Node && !menuContainerRef.current?.contains(target)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (initialTopicId && chapter?.topics.some((t) => t.id === initialTopicId)) {
      setActiveTopicId(initialTopicId);
    } else if (chapter?.topics[0]) {
      setActiveTopicId(chapter.topics[0].id);
    } else {
      setActiveTopicId('');
    }
    setMenuOpen(false);
    if (!initialSectionId) {
      setLessonTab('simulate');
    }
  }, [chapterId, initialTopicId, initialSectionId, chapter]);

  useEffect(() => {
    if (initialSectionId) {
      setLessonTab(mapSectionToLessonTab(initialSectionId));
      setMenuOpen(false);
    }
  }, [initialSectionId, sectionFocusNonce]);

  const activeTopic = useMemo(() => {
    if (!chapter || chapter.topics.length === 0) return undefined;
    return chapter.topics.find((t) => t.id === activeTopicId) ?? chapter.topics[0];
  }, [chapter, activeTopicId]);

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
          className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-[#066d78] dark:text-[#47d3d5] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>All Chapters</span>
        </button>

        <div className="ml-card rounded-2xl border p-4">
          <div className="text-sm font-mono font-semibold text-amber-700 dark:text-amber-300">
            Chapter {chapter.number} · Planned ({chapter.milestone})
          </div>
          <h1 className="mt-1.5 font-display text-[24px] font-bold text-[#17243a] dark:text-white leading-[1.18]">
            {chapter.title}
          </h1>
          <p className="mt-2 text-base leading-relaxed text-[#344763] dark:text-slate-300">
            {chapter.description}
          </p>
        </div>

        <div className="ml-panel grid grid-cols-2 rounded-xl border p-1">
          <button
            type="button"
            onClick={() => setPlannedTab('topics')}
            className={`min-h-[44px] rounded-lg px-2 text-sm font-semibold cursor-pointer ${
              plannedTab === 'topics'
                ? 'bg-[#087f8c] text-white dark:bg-[#35c6c8] dark:text-[#0c1218]'
                : 'text-[#344763] dark:text-slate-300'
            }`}
          >
            Topics ({chapter.topicTitles.length})
          </button>
          <button
            type="button"
            onClick={() => setPlannedTab('objectives')}
            className={`min-h-[44px] rounded-lg px-2 text-sm font-semibold cursor-pointer ${
              plannedTab === 'objectives'
                ? 'bg-[#087f8c] text-white dark:bg-[#35c6c8] dark:text-[#0c1218]'
                : 'text-[#344763] dark:text-slate-300'
            }`}
          >
            Objectives ({chapter.objectives.length})
          </button>
        </div>

        {plannedTab === 'topics' ? (
          <ul className="ml-card space-y-2.5 rounded-2xl border p-4 text-base leading-relaxed text-[#243652] dark:text-slate-200">
            {chapter.topicTitles.map((title, idx) => (
              <li key={title} className="flex items-start gap-2.5">
                <span className="font-mono text-sm font-semibold text-[#066d78] dark:text-[#47d3d5] mt-0.5">{idx + 1}.</span>
                <span>{title}</span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="ml-card space-y-3 rounded-2xl border p-4">
            <ul className="space-y-3 text-base leading-relaxed text-[#243652] dark:text-slate-200">
              {chapter.objectives.map((obj) => (
                <li key={obj.id}>
                  <span className="font-mono text-sm font-semibold text-[#066d78] dark:text-[#47d3d5]">{obj.code}: </span>
                  {obj.statement}
                </li>
              ))}
            </ul>
            <div className="border-t border-[#d8e1ed] dark:border-[#303945] pt-3 text-sm text-[#52647b] dark:text-slate-400">
              Prerequisites: {chapter.prerequisites.join(' · ')}
            </div>
          </div>
        )}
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

  const activeMenuItem =
    CHAPTER_MENU_ITEMS.find((item) => item.id === lessonTab) ?? CHAPTER_MENU_ITEMS[0];

  const handleSelectTopic = (topicId: string) => {
    setActiveTopicId(topicId);
    setLessonTab('simulate');
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleChangeSection = (nextTab: LessonTab) => {
    setLessonTab(nextTab);
    setMenuOpen(false);
  };

  return (
    <div className="space-y-3">
      {/* Compact Chapter Header with Top-Right Three-Line Menu */}
      {activeTopic && (
        <header className="ml-card relative rounded-2xl border p-3.5 space-y-2">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs font-mono text-[#52647b] dark:text-slate-400">
                <span className="font-semibold text-[#066d78] dark:text-[#47d3d5]">
                  Ch {chapter.number}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Topic {activeTopic.order}/{chapter.topics.length}
                </span>
                <span aria-hidden="true">·</span>
                <span>{activeTopic.estimatedMinutes}m</span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-[#17243a] dark:text-slate-200">
                  {activeMenuItem.label}
                </span>
              </div>
              <h1 className="font-display text-[19px] font-bold leading-snug tracking-tight text-[#17243a] dark:text-white break-words">
                {activeTopic.title}
              </h1>
            </div>

            <div className="relative shrink-0" ref={menuContainerRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                aria-controls="mobile-chapter-section-menu"
                aria-label="Chapter learning sections menu"
                className={`inline-flex h-11 w-11 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                  menuOpen
                    ? 'border-[#087f8c]/60 bg-[#e3f4f6] text-[#066d78] dark:border-[#35c6c8]/70 dark:bg-[#35c6c8]/15 dark:text-[#47d3d5]'
                    : 'ml-panel text-[#243652] hover:border-[#c2cfe0] hover:text-[#17243a] dark:text-slate-200 dark:hover:border-[#3e4856] dark:hover:text-white'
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
                <nav
                  id="mobile-chapter-section-menu"
                  aria-label="Chapter learning sections"
                  className="ml-card absolute right-0 top-full z-50 mt-2 w-[204px] max-w-[calc(100vw-2rem)] rounded-2xl border border-[#c2cfe0] p-1.5 shadow-xl shadow-[#17243a]/10 dark:border-[#3e4856] dark:bg-[#1c222b]/98 dark:shadow-2xl dark:shadow-black/80 backdrop-blur-md space-y-1"
                >
                  {CHAPTER_MENU_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const isActive = lessonTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleChangeSection(item.id)}
                        aria-current={isActive ? 'page' : undefined}
                        className={`flex min-h-[44px] w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-semibold transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-[#e3f4f6] text-[#066d78] dark:bg-[#35c6c8]/18 dark:text-[#5fe0e2]'
                            : 'text-[#243652] hover:bg-[#edf3fa] dark:text-slate-200 dark:hover:bg-[#232b35]'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon
                            className={`h-4 w-4 shrink-0 ${
                              isActive ? 'text-[#087f8c] dark:text-[#47d3d5]' : 'text-[#52647b] dark:text-slate-400'
                            }`}
                            aria-hidden="true"
                          />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {isActive && (
                          <Check
                            className="h-4 w-4 shrink-0 text-[#087f8c] dark:text-[#47d3d5]"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  })}
                </nav>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-[#d8e1ed] dark:border-[#303945] pt-1.5">
            <button
              type="button"
              onClick={() => onNavigate('chapters')}
              className="inline-flex min-h-[44px] items-center gap-1.5 px-1 text-sm font-medium text-[#066d78] hover:text-[#087f8c] dark:text-[#47d3d5] dark:hover:text-[#5fe0e2] cursor-pointer shrink-0"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>All Chapters</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleTopicComplete(activeTopic.id)}
              aria-label={isCompleted ? 'Mark topic incomplete' : 'Mark topic complete'}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                isCompleted
                  ? 'border-emerald-600/45 bg-emerald-50 text-emerald-800 dark:border-emerald-500/45 dark:bg-emerald-500/15 dark:text-emerald-300'
                  : 'ml-panel text-[#243652] hover:text-[#17243a] dark:text-slate-300 dark:hover:text-white'
              }`}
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
                className="ml-card flex min-h-[52px] min-w-0 items-center gap-2 rounded-xl border px-3 py-2 text-left text-[#243652] hover:border-[#c2cfe0] dark:text-slate-200 dark:hover:border-[#3e4856] cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4 shrink-0 text-[#087f8c] dark:text-[#47d3d5]" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] font-mono text-[#52647b] dark:text-slate-400">
                    Prev Topic
                  </span>
                  <span className="block truncate text-xs font-semibold text-[#17243a] dark:text-white">
                    {prevTopic.order}. {prevTopic.title}
                  </span>
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('chapters')}
                className="ml-card flex min-h-[52px] min-w-0 items-center gap-2 rounded-xl border px-3 py-2 text-left text-[#243652] hover:border-[#c2cfe0] dark:text-slate-300 dark:hover:border-[#3e4856] cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4 shrink-0 text-[#52647b] dark:text-slate-400" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] font-mono text-[#52647b] dark:text-slate-400">
                    Curriculum
                  </span>
                  <span className="block truncate text-xs font-semibold text-[#17243a] dark:text-white">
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
                onClick={() => onNavigate('assessments')}
                className="ml-btn-primary flex min-h-[52px] min-w-0 items-center justify-end gap-2 rounded-xl px-3 py-2 text-right cursor-pointer"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] font-mono font-medium text-[#e3f4f6] dark:text-[#0c1218]/80">
                    Finish Chapter
                  </span>
                  <span className="block truncate text-xs font-bold text-white dark:text-[#0c1218]">
                    Chapter {chapter.number} Quiz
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
  onNavigate: NavigateFn;
}

function MobileTopicWorkspace({
  chapterNumber,
  topic,
  lessonTab,
  onNavigate,
}: MobileTopicWorkspaceProps) {
  const [expandedConceptId, setExpandedConceptId] = useState<string | null>(
    topic.concepts[0]?.id ?? null
  );
  const [showObjectives, setShowObjectives] = useState(false);
  const [showDerivations, setShowDerivations] = useState(false);
  const [showWorkedExamples, setShowWorkedExamples] = useState(false);
  const [angleMode, setAngleMode] = useState<AngleMode>('fm');

  // Quiz & exercise state
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [revealedExercises, setRevealedExercises] = useState<Record<string, boolean>>({});
  const [showMisconceptions, setShowMisconceptions] = useState(false);

  // Simulation controls state (kept alive across Read/Maths/Check switches!)
  const simMeta = useMemo(() => resolveTopicSimulationMeta(topic), [topic]);
  const guide = useMemo(() => getMobileSimulationGuide(simMeta.guideKey), [simMeta.guideKey]);
  const initialParams = useMemo(() => buildInitialParams(topic), [topic]);

  const [advancedControlsOpen, setAdvancedControlsOpen] = useState<boolean>(false);
  const [waveform, setWaveform] = useState<WaveformType>(initialParams.waveform);
  const [frequencyHz, setFrequencyHz] = useState<number>(initialParams.frequencyHz);
  const [carrierFreqHz, setCarrierFreqHz] = useState<number>(initialParams.carrierFreqHz);
  const [harmonicsCount, setHarmonicsCount] = useState<number>(initialParams.harmonicsCount);
  const [modIndex, setModIndex] = useState<number>(initialParams.modIndex);
  const [loPhaseErrorDeg, setLoPhaseErrorDeg] = useState<number>(initialParams.loPhaseErrorDeg);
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
    loPhaseErrorDeg,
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
    if (patch.loPhaseErrorDeg !== undefined) setLoPhaseErrorDeg(patch.loPhaseErrorDeg);
    if (patch.snrDb !== undefined) setSnrDb(patch.snrDb);
    if (patch.demodOverride !== undefined) setDemodOverride(patch.demodOverride);
    if (patch.schemeOverride !== undefined) setSchemeOverride(patch.schemeOverride);
  };

  const handleResetSimulation = () => {
    applyParamPatch(initialParams);
    setAdvancedControlsOpen(false);
  };

  const isCustomLabPreset =
    simMeta.preset === 'fourier-series-complex' ||
    simMeta.preset === 'fourier-transform-pulse' ||
    simMeta.preset === 'hilbert-transform-lab' ||
    simMeta.preset === 'am-family-compare' ||
    simMeta.preset === 'angle-fundamentals' ||
    simMeta.preset === 'bessel-carson-lab';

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
      cfg.txRx.demodulation = 'envelope';
      cfg.channel.awgnEnabled = false;
    } else if (preset === 'dsb-sc' || preset === 'lo-phase-error') {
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
    loPhaseErrorDeg,
    snrDb,
    demodOverride,
    schemeOverride,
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
    [guide, waveform, frequencyHz, carrierFreqHz, harmonicsCount, modIndex, loPhaseErrorDeg, snrDb, demodOverride, schemeOverride, simData.result.measurements]
  );

  // Render primary & secondary standard controls cleanly per preset
  const renderStandardControls = () => {
    const p = simData.preset;

    const waveformSelector = (label = 'Signal Shape') => (
      <div className="ml-panel rounded-xl border p-3.5 dark:border-[#303945]">
        <label htmlFor="mobile-topic-waveform" className="block text-sm font-medium text-[#17243a] dark:text-slate-100">
          {label}
        </label>
        <select
          id="mobile-topic-waveform"
          value={waveform}
          onChange={(e) => setWaveform(e.target.value as WaveformType)}
          className="mt-2 min-h-[44px] w-full rounded-lg border border-[#c2cfe0] bg-white px-3 text-sm text-[#17243a] focus:border-[#087f8c] focus:outline-none dark:border-[#3e4856] dark:bg-[#202833] dark:text-[#f1f4f8]"
        >
          <option value="sine" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Sinusoidal Tone</option>
          <option value="square" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Square Wave</option>
          <option value="triangle" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Triangle Wave</option>
          <option value="pulse" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Rectangular Pulse</option>
        </select>
        {guide.controlHints.waveform && (
          <p className="mt-1.5 text-xs leading-relaxed text-[#52647b] dark:text-slate-400">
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

    const phaseErrorSlider = (
      <ParameterSlider
        label="Receiver Phase Error (Δφ)"
        value={loPhaseErrorDeg}
        min={0}
        max={90}
        step={5}
        defaultValue={initialParams.loPhaseErrorDeg}
        unit="°"
        precision={0}
        hint={guide.controlHints.loPhaseErrorDeg}
        onChange={setLoPhaseErrorDeg}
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
          {frequencySlider}
        </>
      );
      advancedControls = (
        <>
          {waveformSelector('Message Waveform')}
          {carrierSlider}
        </>
      );
      advancedSummary = 'Message shape, carrier fc';
    } else if (p === 'dsb-sc') {
      primaryControls = (
        <>
          <div className="ml-panel rounded-xl border p-3.5 space-y-2 dark:border-[#303945]">
            <div className="text-sm font-medium text-[#17243a] dark:text-slate-100">Receiver Detector</div>
            <div className="ml-card grid grid-cols-2 gap-1 rounded-xl border p-1">
              {(
                [
                  { id: 'coherent', label: 'Coherent LO' },
                  { id: 'envelope', label: 'Envelope Det.' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDemodOverride(opt.id)}
                  className={`min-h-[44px] rounded-lg px-2 text-xs font-semibold transition-colors cursor-pointer ${
                    demodOverride === opt.id
                      ? 'bg-[#087f8c] text-white dark:bg-[#35c6c8] dark:text-[#0c1218]'
                      : 'text-[#344763] hover:text-[#17243a] dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {guide.controlHints.demodOverride && (
              <p className="text-xs leading-relaxed text-[#52647b] dark:text-slate-400">
                {guide.controlHints.demodOverride}
              </p>
            )}
          </div>
          {phaseErrorSlider}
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
          {phaseErrorSlider}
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
    } else if (p === 'ssb-usb') {
      primaryControls = (
        <>
          <div className="ml-panel rounded-xl border p-3.5 space-y-2 dark:border-[#303945]">
            <div className="text-sm font-medium text-[#17243a] dark:text-slate-100">Transmitted Sideband</div>
            <div className="ml-card grid grid-cols-2 gap-1 rounded-xl border p-1">
              {(
                [
                  { id: 'ssb-usb', label: 'Upper (USB)' },
                  { id: 'ssb-lsb', label: 'Lower (LSB)' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSchemeOverride(opt.id)}
                  className={`min-h-[44px] rounded-lg px-2 text-xs font-semibold transition-colors cursor-pointer ${
                    schemeOverride === opt.id
                      ? 'bg-[#087f8c] text-white dark:bg-[#35c6c8] dark:text-[#0c1218]'
                      : 'text-[#344763] hover:text-[#17243a] dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {guide.controlHints.schemeOverride && (
              <p className="text-xs leading-relaxed text-[#52647b] dark:text-slate-400">
                {guide.controlHints.schemeOverride}
              </p>
            )}
          </div>
          {phaseErrorSlider}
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
          {frequencySlider}
        </>
      );
      advancedControls = carrierSlider;
      advancedSummary = 'Carrier frequency fc';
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
          <div className="ml-panel rounded-xl border p-3.5 dark:border-[#303945]">
            <label htmlFor="mobile-topic-scheme" className="block text-sm font-medium text-[#17243a] dark:text-slate-100">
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
              className="mt-2 min-h-[44px] w-full rounded-lg border border-[#c2cfe0] bg-white px-3 text-sm text-[#17243a] focus:border-[#087f8c] focus:outline-none dark:border-[#3e4856] dark:bg-[#202833] dark:text-[#f1f4f8]"
            >
              <option value="fm" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Wideband FM</option>
              <option value="pm" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Phase Mod (PM)</option>
              <option value="am" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">Conventional AM</option>
              <option value="dsb-sc" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">DSB-SC</option>
              <option value="ssb-usb" className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">SSB-USB</option>
            </select>
            {guide.controlHints.schemeOverride && (
              <p className="mt-1.5 text-xs leading-relaxed text-[#52647b] dark:text-slate-400">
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
      <section className="ml-card rounded-2xl border p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#52647b] dark:text-slate-300">
            Adjust Parameters
          </span>
          <button
            type="button"
            onClick={handleResetSimulation}
            className="ml-panel inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold text-[#243652] hover:text-[#066d78] dark:text-slate-300 dark:hover:text-[#47d3d5] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>

        <div className="space-y-3">{primaryControls}</div>

        {advancedControls && (
          <>
            {advancedControlsOpen && (
              <div className="space-y-3 pt-1">{advancedControls}</div>
            )}

            <button
              type="button"
              onClick={() => setAdvancedControlsOpen((v) => !v)}
              aria-expanded={advancedControlsOpen}
              className="ml-panel flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border px-3.5 text-xs font-semibold text-[#243652] hover:text-[#066d78] dark:text-slate-300 dark:hover:text-[#47d3d5] cursor-pointer"
            >
              <span className="truncate">Advanced parameters ({advancedSummary})</span>
              <span className="shrink-0 font-mono text-[#066d78] dark:text-[#47d3d5]">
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
      {/* SIMULATE SECTION — Always mounted to preserve parameters & custom panel state across section switches */}
      <div className={lessonTab === 'simulate' ? 'space-y-3' : 'hidden'}>

        {isCustomLabPreset ? (
          <div className="space-y-3.5">
            {simData.preset === 'fourier-series-complex' && (
              <FourierSeriesLabPanel compactMobileMode />
            )}
            {simData.preset === 'fourier-transform-pulse' && (
              <FourierTransformPulsePanel compactMobileMode />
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
          </div>
        ) : (
          <div className="space-y-3">
            {/* 1. Live Signal Visualization First */}
            <div className="space-y-2.5">
              <div className="ml-panel grid grid-cols-3 gap-1 rounded-xl border p-1">
                {(
                  [
                    { id: 'time', label: 'Time Wave' },
                    { id: 'spectrum', label: 'Spectrum' },
                    { id: 'iq', label: 'I/Q Phasor' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setChartTab(tab.id)}
                    className={`min-h-[44px] rounded-lg px-1.5 py-1.5 text-xs min-[360px]:text-sm font-semibold whitespace-nowrap cursor-pointer ${
                      chartTab === tab.id
                        ? 'bg-[#087f8c] text-white dark:bg-[#35c6c8] dark:text-[#0c1218]'
                        : 'text-[#344763] hover:text-[#17243a] dark:text-slate-300 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {chartTab === 'time' && (
                <OscilloscopePlot
                  samples={simData.result.samples}
                  visibleTraces={visibleTraces}
                  windowCycles={320}
                  heightClass="h-56"
                />
              )}
              {chartTab === 'spectrum' && (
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
              {chartTab === 'iq' && (
                <IQPhasorPlot
                  trajectory={simData.result.iqTrajectory}
                  heightClass="h-60"
                />
              )}

              {/* Concise Live Readouts */}
              <div className="grid grid-cols-3 gap-2">
                <div className="ml-card min-w-0 rounded-xl border p-2.5">
                  <div className="truncate text-[11px] text-[#52647b] dark:text-slate-400">Bandwidth</div>
                  <div className="mt-0.5 truncate font-mono text-sm font-semibold text-[#066d78] dark:text-[#47d3d5] tabular-nums">
                    {simData.result.measurements.carsonBandwidthHz.toFixed(0)} Hz
                  </div>
                </div>
                <div className="ml-card min-w-0 rounded-xl border p-2.5">
                  <div className="truncate text-[11px] text-[#52647b] dark:text-slate-400">Tx Power</div>
                  <div className="mt-0.5 truncate font-mono text-sm font-semibold text-[#17243a] dark:text-white tabular-nums">
                    {simData.result.measurements.txPowerW.toFixed(2)} W
                  </div>
                </div>
                <div className="ml-card min-w-0 rounded-xl border p-2.5">
                  <div className="truncate text-[11px] text-[#52647b] dark:text-slate-400">Output SINAD</div>
                  <div className="mt-0.5 truncate font-mono text-sm font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {simData.result.measurements.outputSinadDb.toFixed(1)} dB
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
                  ? 'border-amber-500/45 bg-amber-50 dark:bg-amber-500/8'
                  : observation.tone === 'nominal'
                  ? 'border-emerald-500/40 bg-emerald-50 dark:border-emerald-500/35 dark:bg-emerald-500/6'
                  : 'border-[#087f8c]/40 bg-[#e3f4f6] dark:border-[#35c6c8]/40 dark:bg-[#35c6c8]/8'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-mono font-semibold">
                {observation.tone === 'warning' ? (
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />
                ) : observation.tone === 'nominal' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-300" aria-hidden="true" />
                ) : (
                  <Info className="h-4 w-4 shrink-0 text-[#066d78] dark:text-[#47d3d5]" aria-hidden="true" />
                )}
                <span
                  className={
                    observation.tone === 'warning'
                      ? 'text-amber-800 dark:text-amber-300'
                      : observation.tone === 'nominal'
                      ? 'text-emerald-800 dark:text-emerald-300'
                      : 'text-[#066d78] dark:text-[#47d3d5]'
                  }
                >
                  {observation.statusLabel}
                </span>
              </div>
              <div className="text-[15px] font-semibold leading-snug text-[#17243a] dark:text-white">
                {observation.headline}
              </div>
              <p className="text-sm leading-relaxed text-[#344763] dark:text-slate-300">
                {observation.explanation}
              </p>
            </section>
          </div>
        )}
      </div>

      {/* READ SECTION — Conceptual Intuition & Real-World Context */}
      {lessonTab === 'read' && (
        <div className="space-y-4">
          <section className="ml-card rounded-2xl border p-4 space-y-3">
            <p className="text-base leading-relaxed text-[#243652] dark:text-slate-200">
              <MathText text={topic.introduction} />
            </p>

            <button
              type="button"
              onClick={() => setShowObjectives((v) => !v)}
              aria-expanded={showObjectives}
              className="ml-panel flex min-h-[44px] w-full items-center justify-between rounded-xl border px-3.5 py-2 text-sm font-semibold text-[#066d78] dark:text-[#47d3d5] cursor-pointer"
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
              <div className="ml-panel space-y-3 rounded-xl border p-3.5 text-[15px]">
                <div>
                  <div className="font-semibold text-[#17243a] dark:text-white">Learning Objectives</div>
                  <ul className="mt-1.5 space-y-2 text-[15px] leading-relaxed text-[#344763] dark:text-slate-300">
                    {topic.objectives.map((obj) => (
                      <li key={obj.id}>
                        <span className="font-mono text-sm font-semibold text-[#066d78] dark:text-[#47d3d5]">{obj.code}:</span>{' '}
                        <MathText text={obj.statement} />
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="border-t border-[#d8e1ed] dark:border-[#303945] pt-2.5">
                  <div className="font-semibold text-[#17243a] dark:text-white">Prerequisites</div>
                  <p className="mt-1 text-sm text-[#344763] dark:text-slate-300">
                    {topic.prerequisites.join(' · ')}
                  </p>
                </div>
              </div>
            )}
          </section>

          {topic.theoryParagraphs.length > 0 && (
            <section className="ml-card rounded-2xl border p-4 space-y-3">
              <h2 className="font-display text-[20px] font-bold leading-snug text-[#17243a] dark:text-white">
                Core Theory
              </h2>
              <div className="space-y-3 text-base leading-relaxed text-[#243652] dark:text-slate-200">
                {topic.theoryParagraphs.map((p, idx) => (
                  <p key={idx}>
                    <MathText text={p} />
                  </p>
                ))}
              </div>
            </section>
          )}

          <section className="space-y-2.5">
            <h2 className="font-display text-[20px] font-bold leading-snug text-[#17243a] dark:text-white px-0.5">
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
                      <div className="text-[17px] font-bold leading-snug text-[#066d78] dark:text-[#47d3d5]">
                        {c.title}
                      </div>
                      {!isOpen && (
                        <p className="mt-1 text-sm leading-relaxed text-[#344763] dark:text-slate-300">
                          <MathText text={c.summary} />
                        </p>
                      )}
                    </div>
                    {isOpen ? (
                      <ChevronUp className="mt-1 h-4 w-4 shrink-0 text-[#52647b] dark:text-slate-400" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="mt-1 h-4 w-4 shrink-0 text-[#52647b] dark:text-slate-400" aria-hidden="true" />
                    )}
                  </button>

                  {isOpen && (
                    <div className="ml-panel border-t border-[#d8e1ed] dark:border-[#303945] p-4 space-y-3 text-[15px]">
                      <p className="text-base leading-relaxed text-[#243652] dark:text-slate-200">
                        <MathText text={c.summary} />
                      </p>
                      <div>
                        <div className="text-sm font-semibold text-[#17243a] dark:text-white">Why it exists</div>
                        <p className="mt-1 text-[15px] leading-relaxed text-[#344763] dark:text-slate-300">
                          <MathText text={c.whyItExists} />
                        </p>
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-[#17243a] dark:text-white">How it works</div>
                        <p className="mt-1 text-[15px] leading-relaxed text-[#344763] dark:text-slate-300">
                          <MathText text={c.howItWorks} />
                        </p>
                      </div>
                      <ul className="space-y-1.5 border-t border-[#d8e1ed] dark:border-[#303945] pt-2.5 text-[15px] leading-relaxed text-[#344763] dark:text-slate-300">
                        {c.keyTakeaways.map((kt) => (
                          <li key={kt}>
                            • <MathText text={kt} />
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
              <h2 className="font-display text-[20px] font-bold leading-snug text-[#17243a] dark:text-white">
                Real-World Role
              </h2>
              <div className="space-y-2.5">
                {topic.practicalApplications.map((app) => (
                  <div
                    key={app.system}
                    className="ml-panel rounded-xl border p-3.5"
                  >
                    <div className="text-[17px] font-semibold leading-snug text-[#066d78] dark:text-[#47d3d5]">
                      {app.system}
                    </div>
                    <p className="mt-1 text-[15px] leading-relaxed text-[#344763] dark:text-slate-300">
                      {app.role}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {topic.summary.length > 0 && (
            <section className="ml-card rounded-2xl border p-4 space-y-2">
              <h2 className="font-display text-[18px] font-bold leading-snug text-[#17243a] dark:text-white">
                Key Takeaways
              </h2>
              <ul className="space-y-1.5 text-[15px] leading-relaxed text-[#344763] dark:text-slate-300">
                {topic.summary.map((item) => (
                  <li key={item}>
                    • <MathText text={item} />
                  </li>
                ))}
              </ul>
            </section>
          )}

        </div>
      )}

      {/* MATHS SECTION — Authoritative Equations, Symbol Units, Derivations & Worked Examples */}
      {lessonTab === 'math' && (
        <div className="space-y-4">
          {topic.id === 'ch3-topic-1' && (
            <div className="ml-panel grid grid-cols-2 rounded-xl border p-1">
              <button
                type="button"
                onClick={() => setAngleMode('fm')}
                className={`min-h-[44px] rounded-lg text-sm font-semibold cursor-pointer ${
                  angleMode === 'fm'
                    ? 'bg-[#087f8c] text-white dark:bg-[#35c6c8] dark:text-[#0c1218]'
                    : 'text-[#344763] dark:text-slate-300'
                }`}
              >
                FM Equations
              </button>
              <button
                type="button"
                onClick={() => setAngleMode('pm')}
                className={`min-h-[44px] rounded-lg text-sm font-semibold cursor-pointer ${
                  angleMode === 'pm'
                    ? 'bg-[#087f8c] text-white dark:bg-[#9185f6] dark:text-[#0c1218]'
                    : 'text-[#344763] dark:text-slate-300'
                }`}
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
                <h2 className="font-display text-[19px] font-bold leading-snug text-[#17243a] dark:text-white">
                  {eq.name}
                </h2>
                <div className="ml-plot my-3 min-w-0 max-w-full overflow-x-auto rounded-xl border px-3 py-2.5 dark:border-[#303945] dark:bg-[#0d1219]">
                  <MathFormula latex={eq.latex} displayMode />
                </div>
                <p className="text-base leading-relaxed text-[#243652] dark:text-slate-200">
                  <span className="font-semibold text-[#066d78] dark:text-[#47d3d5]">Meaning: </span>
                  <MathText text={eq.physicalInterpretation} />
                </p>
                <div className="mt-3 space-y-1.5 border-t border-[#d8e1ed] dark:border-[#303945] pt-3 text-[15px] leading-relaxed text-[#344763] dark:text-slate-300">
                  {eq.variables.map((v) => (
                    <div key={v.symbol} className="min-w-0 break-words">
                      <MathFormula latex={v.symbol} className="font-semibold text-[#17243a] dark:text-white" />:{' '}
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
                className="flex min-h-[44px] w-full items-center justify-between text-left cursor-pointer"
              >
                <span className="font-display text-[17px] font-bold text-[#17243a] dark:text-white">
                  Step-by-Step Derivation ({displayedDerivations.length} steps)
                </span>
                {showDerivations ? (
                  <ChevronUp className="h-4 w-4 shrink-0 text-[#087f8c] dark:text-[#47d3d5]" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0 text-[#087f8c] dark:text-[#47d3d5]" aria-hidden="true" />
                )}
              </button>

              {showDerivations && (
                <div className="mt-3 space-y-3 border-t border-[#d8e1ed] dark:border-[#303945] pt-3">
                  {displayedDerivations.map((step) => (
                    <div
                      key={step.stepNumber}
                      className="ml-panel min-w-0 rounded-xl border p-3.5"
                    >
                      <div className="font-mono text-sm font-semibold text-[#066d78] dark:text-[#47d3d5]">
                        Step {step.stepNumber} · {step.title}
                      </div>
                      <p className="mt-1.5 text-[15px] leading-relaxed text-[#344763] dark:text-slate-300">
                        <MathText text={step.explanation} />
                      </p>
                      <div className="ml-card mt-2.5 min-w-0 max-w-full overflow-x-auto rounded-lg border px-2.5 py-2 dark:border-[#303945] dark:bg-[#0d1219]">
                        <MathFormula latex={step.latex} displayMode />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {topic.workedExamples.length > 0 && (
            <div className="ml-card min-w-0 rounded-2xl border p-4">
              <button
                type="button"
                onClick={() => setShowWorkedExamples((v) => !v)}
                aria-expanded={showWorkedExamples}
                className="flex min-h-[44px] w-full items-center justify-between text-left cursor-pointer"
              >
                <span className="font-display text-[17px] font-bold text-[#17243a] dark:text-white">
                  Worked Numerical Examples ({topic.workedExamples.length})
                </span>
                {showWorkedExamples ? (
                  <ChevronUp className="h-4 w-4 shrink-0 text-[#087f8c] dark:text-[#47d3d5]" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0 text-[#087f8c] dark:text-[#47d3d5]" aria-hidden="true" />
                )}
              </button>

              {showWorkedExamples && (
                <div className="mt-3 space-y-3 border-t border-[#d8e1ed] dark:border-[#303945] pt-3">
                  {topic.workedExamples.map((ex) => (
                    <div
                      key={ex.id}
                      className="ml-panel min-w-0 rounded-xl border p-3.5 space-y-2.5 text-[15px]"
                    >
                      <div className="text-[17px] font-semibold leading-snug text-[#066d78] dark:text-[#47d3d5]">
                        {ex.title}
                      </div>
                      <p className="text-[#243652] dark:text-slate-200 leading-relaxed">
                        <MathText text={ex.problemStatement} />
                      </p>
                      <div className="text-sm text-[#52647b] dark:text-slate-400">
                        Given: <MathText text={ex.given.join(' · ')} />
                      </div>
                      <div className="space-y-2.5">
                        {ex.steps.map((st, idx) => (
                          <div key={idx} className="ml-card min-w-0 rounded-lg border p-3 dark:border-[#303945] dark:bg-[#0d1219]">
                            <div className="font-semibold text-[#17243a] dark:text-white">
                              <MathText text={st.label} />
                            </div>
                            {st.mathLatex && (
                              <div className="my-2 min-w-0 max-w-full overflow-x-auto">
                                <MathFormula latex={st.mathLatex} displayMode />
                              </div>
                            )}
                            <p className="text-[#344763] dark:text-slate-300 leading-relaxed">
                              <MathText text={st.explanation} />
                            </p>
                          </div>
                        ))}
                      </div>
                      <div className="font-semibold text-emerald-700 dark:text-emerald-400">
                        Answer: <MathText text={ex.finalAnswer} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

        </div>
      )}

      {/* CHECK SECTION — Knowledge Check, Exercises & Misconceptions */}
      {lessonTab === 'check' && (
        <div className="space-y-4">
          {topic.knowledgeCheck.length === 0 &&
            topic.exercises.length === 0 &&
            topic.misconceptions.length === 0 && (
              <section className="ml-card rounded-2xl border p-5 space-y-3">
                <h2 className="font-display text-[19px] font-bold text-[#17243a] dark:text-white">
                  Chapter {chapterNumber} Assessment Ready
                </h2>
                <p className="text-[15px] leading-relaxed text-[#344763] dark:text-slate-300">
                  This topic is tested inside the Chapter {chapterNumber} quiz alongside its companion topics.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('assessments')}
                  className="ml-btn-primary flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold cursor-pointer"
                >
                  <span>Take Chapter {chapterNumber} Quiz</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </section>
            )}

          {topic.knowledgeCheck.map((q, idx) => {
            const picked = quizAnswers[q.id];
            const answered = picked !== undefined;
            const isCorrect = picked === q.correctIndex;
            return (
              <article
                key={q.id}
                className="ml-card min-w-0 rounded-2xl border p-4 space-y-3"
              >
                <div className="flex items-center gap-2 text-sm font-mono text-[#066d78] dark:text-[#47d3d5]">
                  <span>Question {idx + 1}</span>
                  <span className="text-[#52647b] dark:text-slate-500">·</span>
                  <span className="capitalize text-[#52647b] dark:text-slate-400">{q.difficulty}</span>
                </div>
                <h2 className="text-[17px] font-semibold leading-relaxed text-[#17243a] dark:text-white">
                  <MathText text={q.prompt} />
                </h2>
                {q.equationLatex && (
                  <div className="ml-plot min-w-0 max-w-full overflow-x-auto rounded-lg border px-3 py-2 dark:border-[#303945] dark:bg-[#0d1219]">
                    <MathFormula latex={q.equationLatex} displayMode />
                  </div>
                )}
                <div className="space-y-2">
                  {q.options.map((opt, optIdx) => {
                    let style =
                      'ml-panel text-[#17243a] hover:bg-[#e4edf8] dark:text-slate-200 dark:hover:bg-[#232b35]';
                    if (answered) {
                      if (optIdx === q.correctIndex) {
                        style =
                          'border-emerald-600/50 bg-emerald-50 text-emerald-900 dark:border-emerald-500/60 dark:bg-emerald-500/10 dark:text-emerald-200';
                      } else if (picked === optIdx) {
                        style =
                          'border-rose-600/50 bg-rose-50 text-rose-900 dark:border-rose-500/60 dark:bg-rose-500/10 dark:text-rose-200';
                      }
                    }
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() =>
                          setQuizAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                        }
                        className={`min-h-[46px] w-full rounded-xl border px-3.5 py-2.5 text-left text-[15px] font-medium leading-snug transition-colors cursor-pointer ${style}`}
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
                        ? 'border-emerald-500/40 bg-emerald-50 text-emerald-900 dark:border-emerald-500/35 dark:bg-emerald-500/5 dark:text-emerald-200'
                        : 'border-amber-500/40 bg-amber-50 text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/5 dark:text-amber-200'
                    }`}
                  >
                    {isCorrect ? (
                      <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <XCircle className="mt-1 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                    )}
                    <span>
                      <MathText text={q.explanation} />
                    </span>
                  </div>
                )}
              </article>
            );
          })}

          {topic.exercises.length > 0 && (
            <section className="ml-card rounded-2xl border p-4 space-y-3">
              <h2 className="font-display text-[20px] font-bold leading-snug text-[#17243a] dark:text-white">
                Practice Exercises ({topic.exercises.length})
              </h2>
              {topic.exercises.map((ex, i) => {
                const shown = Boolean(revealedExercises[ex.id]);
                return (
                  <div
                    key={ex.id}
                    className="ml-panel rounded-xl border p-3.5 space-y-2.5 text-[15px]"
                  >
                    <div className="font-mono text-sm font-semibold text-[#066d78] dark:text-[#47d3d5]">
                      Exercise {i + 1} · {ex.difficulty}
                    </div>
                    <p className="text-base text-[#17243a] dark:text-slate-200 leading-relaxed">
                      <MathText text={ex.prompt} />
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setRevealedExercises((prev) => ({
                          ...prev,
                          [ex.id]: !prev[ex.id],
                        }))
                      }
                      className="ml-card min-h-[44px] rounded-lg border border-[#c2cfe0] px-3.5 py-2 text-sm font-semibold text-[#066d78] hover:bg-[#edf3fa] dark:border-[#3e4856] dark:text-[#47d3d5] dark:hover:bg-[#232b35] cursor-pointer"
                    >
                      {shown ? 'Hide Hint & Solution' : 'Show Hint & Solution'}
                    </button>
                    {shown && (
                      <div className="space-y-2 border-t border-[#d8e1ed] dark:border-[#303945] pt-2.5 text-[15px] leading-relaxed text-[#344763] dark:text-slate-300">
                        <div>
                          <span className="font-semibold text-[#17243a] dark:text-white">Hint: </span>
                          <MathText text={ex.hint} />
                        </div>
                        <div>
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">Solution: </span>
                          <MathText text={ex.solutionSummary} />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </section>
          )}

          {topic.misconceptions.length > 0 && (
            <div className="ml-card rounded-2xl border p-4">
              <button
                type="button"
                onClick={() => setShowMisconceptions((v) => !v)}
                aria-expanded={showMisconceptions}
                className="flex min-h-[44px] w-full items-center justify-between text-left cursor-pointer"
              >
                <span className="font-display text-[17px] font-bold text-[#17243a] dark:text-white">
                  Common Misconceptions ({topic.misconceptions.length})
                </span>
                {showMisconceptions ? (
                  <ChevronUp className="h-4 w-4 shrink-0 text-[#087f8c] dark:text-[#47d3d5]" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0 text-[#087f8c] dark:text-[#47d3d5]" aria-hidden="true" />
                )}
              </button>

              {showMisconceptions && (
                <div className="mt-3 space-y-2.5 border-t border-[#d8e1ed] dark:border-[#303945] pt-3 text-[15px] leading-relaxed">
                  {topic.misconceptions.map((m) => (
                    <div
                      key={m.id}
                      className="ml-panel rounded-xl border p-3.5 space-y-1.5"
                    >
                      <div className="font-semibold text-amber-800 dark:text-amber-300">
                        Myth: <MathText text={m.myth} />
                      </div>
                      <div className="text-[#243652] dark:text-slate-200">
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400">Reality: </span>
                        <MathText text={m.reality} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
