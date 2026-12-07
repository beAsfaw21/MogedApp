import { useEffect, useMemo, useState } from 'react';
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
  type BeginnerPresetTier,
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

type ChapterFilter = 'all' | 'published' | 'planned';
type LessonTab = 'simulate' | 'read' | 'math' | 'check';
type MobileChartTab = 'time' | 'spectrum' | 'iq';

const CHAPTER_MENU_ITEMS: Array<{
  id: LessonTab;
  label: string;
  description: string;
  icon: typeof SlidersHorizontal;
}> = [
  {
    id: 'simulate',
    label: 'Simulate',
    description: 'Interactive experiment and live signal plots',
    icon: SlidersHorizontal,
  },
  {
    id: 'read',
    label: 'Read',
    description: 'Core intuition, explanations, and real-world roles',
    icon: BookOpen,
  },
  {
    id: 'math',
    label: 'Maths',
    description: 'Equations, symbol units, derivations, and examples',
    icon: Sigma,
  },
  {
    id: 'check',
    label: 'Check',
    description: 'Quick questions, exercises, and knowledge check',
    icon: HelpCircle,
  },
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
  const [filter, setFilter] = useState<ChapterFilter>('all');
  const chapters = useMemo(() => getAllChapters(), []);

  const filteredChapters = useMemo(() => {
    if (filter === 'all') return chapters;
    return chapters.filter((c) => c.status === filter);
  }, [chapters, filter]);

  if (mode === 'directory') {
    const publishedCount = chapters.filter((c) => c.status === 'published').length;
    const plannedCount = chapters.filter((c) => c.status === 'planned').length;

    return (
      <div className="space-y-4">
        <div>
          <h1 className="font-display text-[26px] font-bold leading-[1.18] tracking-tight text-white">
            Course Chapters
          </h1>
          <p className="mt-1.5 text-base leading-relaxed text-slate-300">
            Jump straight into interactive labs for each topic, then explore theory, equations, and quick checks.
          </p>
        </div>

        {/* Filter Bar */}
        <div
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar rounded-xl border border-slate-800 bg-[#0b1120] p-1"
          role="group"
          aria-label="Filter chapters"
        >
          {(
            [
              { id: 'all', label: `All (${chapters.length})` },
              { id: 'published', label: `Published (${publishedCount})` },
              { id: 'planned', label: `Planned (${plannedCount})` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`min-h-[44px] flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                filter === item.id
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Compact Chapter Cards */}
        <div className="space-y-3">
          {filteredChapters.map((ch) => {
            const isPublished = ch.status === 'published';
            const doneTopics = ch.topics.filter((t) =>
              completedTopicIds.includes(t.id)
            ).length;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => onNavigate('chapter-detail', { chapterId: ch.id })}
                className="flex w-full flex-col gap-2 rounded-2xl border border-slate-800 bg-[#0b1120] p-4 text-left transition-colors hover:border-cyan-500/50 cursor-pointer"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-mono">
                  <span className="font-semibold text-cyan-400">
                    Chapter {ch.number}
                  </span>
                  <span
                    className={
                      isPublished ? 'text-emerald-400' : 'text-amber-300'
                    }
                  >
                    {isPublished
                      ? `${doneTopics}/${ch.topics.length} completed`
                      : `Planned · ${ch.milestone}`}
                  </span>
                </div>

                <div className="font-display text-[18px] font-bold leading-snug text-white">
                  {ch.title}
                </div>
                <p className="text-[15px] leading-relaxed text-slate-300">
                  {ch.subtitle}
                </p>

                <div className="mt-1 flex items-center justify-between border-t border-slate-800/80 pt-2.5 text-sm font-semibold text-cyan-300">
                  <span>
                    {isPublished
                      ? `${ch.topics.length} interactive topics`
                      : `${ch.topicTitles.length} planned topics`}
                  </span>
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
      <div className="rounded-2xl border border-slate-800 bg-[#0b1120] p-6 text-center">
        <p className="text-base font-semibold text-white">Chapter Not Found</p>
        <button
          type="button"
          onClick={() => onNavigate('chapters')}
          className="mt-4 min-h-[44px] rounded-xl bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-slate-950 cursor-pointer"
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
          className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-cyan-300 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>All Chapters</span>
        </button>

        <div className="rounded-2xl border border-slate-800 bg-[#0b1120] p-4">
          <div className="text-sm font-mono text-amber-300">
            Chapter {chapter.number} · Planned ({chapter.milestone})
          </div>
          <h1 className="mt-1.5 font-display text-[24px] font-bold text-white leading-[1.18]">
            {chapter.title}
          </h1>
          <p className="mt-2 text-base leading-relaxed text-slate-300">
            {chapter.description}
          </p>
        </div>

        <div className="grid grid-cols-2 rounded-xl border border-slate-800 bg-[#0b1120] p-1">
          <button
            type="button"
            onClick={() => setPlannedTab('topics')}
            className={`min-h-[44px] rounded-lg px-2 text-sm font-semibold cursor-pointer ${
              plannedTab === 'topics' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300'
            }`}
          >
            Topics ({chapter.topicTitles.length})
          </button>
          <button
            type="button"
            onClick={() => setPlannedTab('objectives')}
            className={`min-h-[44px] rounded-lg px-2 text-sm font-semibold cursor-pointer ${
              plannedTab === 'objectives' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300'
            }`}
          >
            Objectives ({chapter.objectives.length})
          </button>
        </div>

        {plannedTab === 'topics' ? (
          <ul className="space-y-2.5 rounded-2xl border border-slate-800 bg-[#0b1120] p-4 text-base leading-relaxed text-slate-200">
            {chapter.topicTitles.map((title, idx) => (
              <li key={title} className="flex items-start gap-2.5">
                <span className="font-mono text-sm text-cyan-400 mt-0.5">{idx + 1}.</span>
                <span>{title}</span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="space-y-3 rounded-2xl border border-slate-800 bg-[#0b1120] p-4">
            <ul className="space-y-3 text-base leading-relaxed text-slate-200">
              {chapter.objectives.map((obj) => (
                <li key={obj.id}>
                  <span className="font-mono text-sm text-cyan-400">{obj.code}: </span>
                  {obj.statement}
                </li>
              ))}
            </ul>
            <div className="border-t border-slate-800 pt-3 text-sm text-slate-400">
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
      {/* Compact Chapter Header with Expandable Section Menu */}
      {activeTopic && (
        <header className="rounded-2xl border border-slate-800 bg-[#0b1120] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onNavigate('chapters')}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-800 bg-[#070b16] px-3 text-sm font-semibold text-slate-200 hover:border-slate-700 cursor-pointer shrink-0"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Chapters</span>
            </button>

            <div className="flex items-center gap-1.5 min-w-0">
              <button
                type="button"
                onClick={() => onToggleTopicComplete(activeTopic.id)}
                aria-label={isCompleted ? 'Mark topic incomplete' : 'Mark topic complete'}
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                  isCompleted
                    ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300'
                    : 'border-slate-800 bg-[#070b16] text-slate-300 hover:text-white'
                }`}
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="hidden min-[360px]:inline">
                  {isCompleted ? 'Done' : 'Complete'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-expanded={menuOpen}
                aria-controls="mobile-chapter-section-menu"
                aria-label="Toggle chapter learning sections"
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 text-sm font-semibold transition-colors cursor-pointer shrink-0 ${
                  menuOpen
                    ? 'border-cyan-400 bg-cyan-500 text-slate-950'
                    : 'border-cyan-500/45 bg-cyan-500/12 text-cyan-200 hover:bg-cyan-500/20'
                }`}
              >
                {menuOpen ? (
                  <X className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <Menu className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>{activeMenuItem.label}</span>
                {menuOpen ? (
                  <ChevronUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <div className="min-w-0 space-y-0.5 px-0.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-mono text-slate-400">
              <span className="font-semibold text-cyan-400">
                Ch {chapter.number}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Topic {activeTopic.order} of {chapter.topics.length}
              </span>
              <span aria-hidden="true">·</span>
              <span>{activeTopic.estimatedMinutes} min</span>
            </div>
            <h1 className="font-display text-[20px] font-bold leading-snug tracking-tight text-white">
              {activeTopic.title}
            </h1>
          </div>

          {/* Compact Expandable 4-Section Chapter Menu */}
          {menuOpen && (
            <nav
              id="mobile-chapter-section-menu"
              aria-label="Chapter learning sections"
              className="grid gap-1.5 border-t border-slate-800/90 pt-2.5"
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
                    className={`flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer ${
                      isActive
                        ? 'border-cyan-500/60 bg-cyan-500/15 text-white'
                        : 'border-slate-800 bg-[#070b16] text-slate-200 hover:border-slate-700'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          isActive ? 'text-cyan-300' : 'text-slate-400'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="min-w-0">
                        <span
                          className={`block text-sm font-semibold ${
                            isActive ? 'text-cyan-200' : 'text-white'
                          }`}
                        >
                          {item.label}
                        </span>
                        <span className="block truncate text-xs text-slate-400">
                          {item.description}
                        </span>
                      </span>
                    </span>
                    {isActive && (
                      <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs font-semibold text-cyan-300">
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Active</span>
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          )}
        </header>
      )}

      {activeTopic && (
        <>
          <MobileTopicWorkspace
            key={activeTopic.id}
            chapterNumber={chapter.number}
            topic={activeTopic}
            lessonTab={lessonTab}
            onChangeLessonTab={handleChangeSection}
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
                className="flex min-h-[52px] min-w-0 items-center gap-2 rounded-xl border border-slate-800 bg-[#0b1120] px-3 py-2 text-left text-slate-200 hover:border-slate-700 cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4 shrink-0 text-cyan-300" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] font-mono text-slate-400">
                    Prev Topic
                  </span>
                  <span className="block truncate text-xs font-semibold text-white">
                    {prevTopic.order}. {prevTopic.title}
                  </span>
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('chapters')}
                className="flex min-h-[52px] min-w-0 items-center gap-2 rounded-xl border border-slate-800 bg-[#0b1120] px-3 py-2 text-left text-slate-300 hover:border-slate-700 cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] font-mono text-slate-400">
                    Curriculum
                  </span>
                  <span className="block truncate text-xs font-semibold text-white">
                    All Chapters
                  </span>
                </span>
              </button>
            )}

            {nextTopic ? (
              <button
                type="button"
                onClick={() => handleSelectTopic(nextTopic.id)}
                className="flex min-h-[52px] min-w-0 items-center justify-end gap-2 rounded-xl bg-cyan-500 px-3 py-2 text-right text-slate-950 hover:bg-cyan-400 cursor-pointer"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] font-mono font-medium text-slate-900/80">
                    Next Topic
                  </span>
                  <span className="block truncate text-xs font-bold text-slate-950">
                    {nextTopic.order}. {nextTopic.title}
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('assessments')}
                className="flex min-h-[52px] min-w-0 items-center justify-end gap-2 rounded-xl bg-cyan-500 px-3 py-2 text-right text-slate-950 hover:bg-cyan-400 cursor-pointer"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] font-mono font-medium text-slate-900/80">
                    Finish Chapter
                  </span>
                  <span className="block truncate text-xs font-bold text-slate-950">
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
  onChangeLessonTab: (tab: LessonTab) => void;
  onNavigate: NavigateFn;
}

function MobileTopicWorkspace({
  chapterNumber,
  topic,
  lessonTab,
  onChangeLessonTab,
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

  const [presetTier, setPresetTier] = useState<BeginnerPresetTier>('basic');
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

  const handleSelectPreset = (tier: BeginnerPresetTier) => {
    setPresetTier(tier);
    if (tier === 'custom') {
      setAdvancedControlsOpen(true);
      return;
    }
    const patch = guide.presets[tier].apply(initialParams);
    applyParamPatch(patch);
    setAdvancedControlsOpen(false);
  };

  const handleResetSimulation = () => {
    setPresetTier('basic');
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

  // Reusable quick action bar to jump between sections without losing state
  const learnMoreLinks = (
    <section className="rounded-2xl border border-slate-800 bg-[#0b1120] p-3.5 space-y-2">
      <div className="text-xs font-semibold text-slate-400">Continue Exploring</div>
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => onChangeLessonTab('read')}
          className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-800 bg-[#070b16] px-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/40 hover:text-cyan-200 cursor-pointer"
        >
          <BookOpen className="h-3.5 w-3.5 shrink-0 text-cyan-300" aria-hidden="true" />
          <span>Read</span>
        </button>
        <button
          type="button"
          onClick={() => onChangeLessonTab('math')}
          className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-800 bg-[#070b16] px-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/40 hover:text-cyan-200 cursor-pointer"
        >
          <Sigma className="h-3.5 w-3.5 shrink-0 text-cyan-300" aria-hidden="true" />
          <span>Maths</span>
        </button>
        <button
          type="button"
          onClick={() => onChangeLessonTab('check')}
          className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-800 bg-[#070b16] px-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/40 hover:text-cyan-200 cursor-pointer"
        >
          <HelpCircle className="h-3.5 w-3.5 shrink-0 text-cyan-300" aria-hidden="true" />
          <span>Check</span>
        </button>
      </div>
    </section>
  );

  // Render primary & secondary standard controls cleanly per preset
  const renderStandardControls = () => {
    const p = simData.preset;

    const waveformSelector = (label = 'Signal Shape') => (
      <div className="rounded-xl border border-slate-800/90 bg-[#070b16] p-3.5">
        <label htmlFor="mobile-topic-waveform" className="block text-sm font-medium text-slate-100">
          {label}
        </label>
        <select
          id="mobile-topic-waveform"
          value={waveform}
          onChange={(e) => {
            setWaveform(e.target.value as WaveformType);
            setPresetTier('custom');
          }}
          className="mt-2 min-h-[44px] w-full rounded-lg border border-slate-700 bg-[#0b1120] px-3 text-sm text-slate-100"
        >
          <option value="sine">Sinusoidal Tone</option>
          <option value="square">Square Wave</option>
          <option value="triangle">Triangle Wave</option>
          <option value="pulse">Rectangular Pulse</option>
        </select>
        {guide.controlHints.waveform && (
          <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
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
        onChange={(v) => {
          setFrequencyHz(v);
          setPresetTier('custom');
        }}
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
        onChange={(v) => {
          setCarrierFreqHz(v);
          setPresetTier('custom');
        }}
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
        onChange={(v) => {
          setHarmonicsCount(v);
          setPresetTier('custom');
        }}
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
        onChange={(v) => {
          setModIndex(v);
          setPresetTier('custom');
        }}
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
        onChange={(v) => {
          setLoPhaseErrorDeg(v);
          setPresetTier('custom');
        }}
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
        onChange={(v) => {
          setSnrDb(v);
          setPresetTier('custom');
        }}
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
          <div className="rounded-xl border border-slate-800/90 bg-[#070b16] p-3.5 space-y-2">
            <div className="text-sm font-medium text-slate-100">Receiver Detector</div>
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-800 bg-[#0b1120] p-1">
              {(
                [
                  { id: 'coherent', label: 'Coherent LO' },
                  { id: 'envelope', label: 'Envelope Det.' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setDemodOverride(opt.id);
                    setPresetTier('custom');
                  }}
                  className={`min-h-[40px] rounded-lg px-2 text-xs font-semibold transition-colors cursor-pointer ${
                    demodOverride === opt.id
                      ? 'bg-cyan-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {guide.controlHints.demodOverride && (
              <p className="text-xs leading-relaxed text-slate-400">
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
          <div className="rounded-xl border border-slate-800/90 bg-[#070b16] p-3.5 space-y-2">
            <div className="text-sm font-medium text-slate-100">Transmitted Sideband</div>
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-800 bg-[#0b1120] p-1">
              {(
                [
                  { id: 'ssb-usb', label: 'Upper (USB)' },
                  { id: 'ssb-lsb', label: 'Lower (LSB)' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setSchemeOverride(opt.id);
                    setPresetTier('custom');
                  }}
                  className={`min-h-[40px] rounded-lg px-2 text-xs font-semibold transition-colors cursor-pointer ${
                    schemeOverride === opt.id
                      ? 'bg-cyan-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {guide.controlHints.schemeOverride && (
              <p className="text-xs leading-relaxed text-slate-400">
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
          <div className="rounded-xl border border-slate-800/90 bg-[#070b16] p-3.5">
            <label htmlFor="mobile-topic-scheme" className="block text-sm font-medium text-slate-100">
              Modulation Scheme
            </label>
            <select
              id="mobile-topic-scheme"
              value={schemeOverride}
              onChange={(e) => {
                setSchemeOverride(
                  e.target.value as 'am' | 'dsb-sc' | 'ssb-usb' | 'fm' | 'pm'
                );
                setPresetTier('custom');
              }}
              className="mt-2 min-h-[44px] w-full rounded-lg border border-slate-700 bg-[#0b1120] px-3 text-sm text-slate-100"
            >
              <option value="fm">Wideband FM</option>
              <option value="pm">Phase Mod (PM)</option>
              <option value="am">Conventional AM</option>
              <option value="dsb-sc">DSB-SC</option>
              <option value="ssb-usb">SSB-USB</option>
            </select>
            {guide.controlHints.schemeOverride && (
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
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

    const showAdvanced = presetTier === 'custom' || advancedControlsOpen;

    return (
      <section className="rounded-2xl border border-slate-800 bg-[#0b1120] p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-300">
            Adjust Parameters
          </span>
          <button
            type="button"
            onClick={handleResetSimulation}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-800 bg-[#070b16] px-2.5 text-xs font-semibold text-slate-300 hover:text-cyan-300 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>

        <div className="space-y-3">{primaryControls}</div>

        {advancedControls && (
          <>
            {showAdvanced && <div className="space-y-3 pt-1">{advancedControls}</div>}

            {presetTier !== 'custom' && (
              <button
                type="button"
                onClick={() => setAdvancedControlsOpen((v) => !v)}
                aria-expanded={advancedControlsOpen}
                className="flex min-h-[42px] w-full items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#070b16] px-3.5 text-xs font-semibold text-slate-300 hover:text-cyan-300 cursor-pointer"
              >
                <span className="truncate">Advanced parameters ({advancedSummary})</span>
                <span className="shrink-0 font-mono text-cyan-400">
                  {advancedControlsOpen ? 'Hide' : 'Show'}
                </span>
              </button>
            )}
          </>
        )}
      </section>
    );
  };

  return (
    <div>
      {/* SIMULATE SECTION — Always mounted to preserve parameters & custom panel state across section switches */}
      <div className={lessonTab === 'simulate' ? 'space-y-3.5' : 'hidden'}>
        {/* 1. Explore: Short plain-language introduction (no wall of equations) */}
        <section className="rounded-2xl border border-slate-800 bg-[#0b1120] p-3.5">
          <div className="flex items-start justify-between gap-2">
            <h2 className="font-display text-[17px] font-bold leading-snug text-white">
              {simMeta.title}
            </h2>
            {!isCustomLabPreset && (
              <button
                type="button"
                onClick={() => onChangeLessonTab('math')}
                className="shrink-0 text-xs font-semibold text-cyan-300 hover:text-cyan-200 cursor-pointer"
              >
                Maths →
              </button>
            )}
          </div>
          <p className="mt-1 text-sm leading-relaxed text-slate-300">
            {guide.exploreSummary}
          </p>
        </section>

        {isCustomLabPreset ? (
          <div className="space-y-3.5">
            {simData.preset === 'fourier-series-complex' && (
              <FourierSeriesLabPanel
                compactMobileMode
                onOpenMaths={() => onChangeLessonTab('math')}
              />
            )}
            {simData.preset === 'fourier-transform-pulse' && (
              <FourierTransformPulsePanel
                compactMobileMode
                onOpenMaths={() => onChangeLessonTab('math')}
              />
            )}
            {simData.preset === 'hilbert-transform-lab' && (
              <HilbertTransformLabPanel
                compactMobileMode
                onOpenMaths={() => onChangeLessonTab('math')}
              />
            )}
            {simData.preset === 'am-family-compare' && (
              <AmComparisonLabPanel
                compactMobileMode
                onOpenMaths={() => onChangeLessonTab('math')}
              />
            )}
            {simData.preset === 'angle-fundamentals' && (
              <AngleModulationPanel
                activeMode={angleMode}
                onModeChange={setAngleMode}
                compactMobileMode
                onOpenMaths={() => onChangeLessonTab('math')}
              />
            )}
            {simData.preset === 'bessel-carson-lab' && (
              <BesselCarsonLabPanel
                compactMobileMode
                onOpenMaths={() => onChangeLessonTab('math')}
              />
            )}
          </div>
        ) : (
          <div className="space-y-3.5">
            {/* Beginner Preset Selector */}
            <section className="rounded-2xl border border-slate-800 bg-[#0b1120] p-3 space-y-2">
              <div
                className="grid grid-cols-3 gap-1 rounded-xl border border-slate-800 bg-[#070b16] p-1"
                role="group"
                aria-label="Simulation preset level"
              >
                {(['basic', 'intermediate', 'custom'] as const).map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => handleSelectPreset(tier)}
                    className={`min-h-[40px] rounded-lg px-2 text-xs font-semibold transition-colors cursor-pointer ${
                      presetTier === tier
                        ? 'bg-cyan-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {guide.presets[tier].label}
                  </button>
                ))}
              </div>
              <p className="px-0.5 text-xs text-slate-400">
                {guide.presets[presetTier].summary}
              </p>
            </section>

            {/* 3. Observe: Generous Live Signal Plots */}
            <div className="space-y-2.5">
              <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-800 bg-[#0b1120] p-1">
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
                    className={`min-h-[42px] rounded-lg px-2 py-1.5 text-sm font-semibold cursor-pointer ${
                      chartTab === tab.id
                        ? 'bg-cyan-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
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
                <div className="min-w-0 rounded-xl border border-slate-800 bg-[#0b1120] p-2.5">
                  <div className="truncate text-[11px] text-slate-400">Bandwidth</div>
                  <div className="mt-0.5 truncate font-mono text-sm font-semibold text-cyan-300 tabular-nums">
                    {simData.result.measurements.carsonBandwidthHz.toFixed(0)} Hz
                  </div>
                </div>
                <div className="min-w-0 rounded-xl border border-slate-800 bg-[#0b1120] p-2.5">
                  <div className="truncate text-[11px] text-slate-400">Tx Power</div>
                  <div className="mt-0.5 truncate font-mono text-sm font-semibold text-white tabular-nums">
                    {simData.result.measurements.txPowerW.toFixed(2)} W
                  </div>
                </div>
                <div className="min-w-0 rounded-xl border border-slate-800 bg-[#0b1120] p-2.5">
                  <div className="truncate text-[11px] text-slate-400">Output SINAD</div>
                  <div className="mt-0.5 truncate font-mono text-sm font-semibold text-emerald-400 tabular-nums">
                    {simData.result.measurements.outputSinadDb.toFixed(1)} dB
                  </div>
                </div>
              </div>
            </div>

            {/* 2. Adjust: Beginner-Friendly Controls */}
            {renderStandardControls()}

            {/* 4. Understand: Dynamic Observation Card */}
            <section
              className={`rounded-2xl border p-3.5 space-y-1.5 ${
                observation.tone === 'warning'
                  ? 'border-amber-500/45 bg-amber-500/8'
                  : observation.tone === 'nominal'
                  ? 'border-emerald-500/35 bg-emerald-500/6'
                  : 'border-cyan-500/35 bg-cyan-500/6'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-mono font-semibold">
                {observation.tone === 'warning' ? (
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                ) : observation.tone === 'nominal' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
                ) : (
                  <Info className="h-4 w-4 shrink-0 text-cyan-300" aria-hidden="true" />
                )}
                <span
                  className={
                    observation.tone === 'warning'
                      ? 'text-amber-300'
                      : observation.tone === 'nominal'
                      ? 'text-emerald-300'
                      : 'text-cyan-300'
                  }
                >
                  What You Are Observing · {observation.statusLabel}
                </span>
              </div>
              <div className="text-[15px] font-semibold leading-snug text-white">
                {observation.headline}
              </div>
              <p className="text-sm leading-relaxed text-slate-300">
                {observation.explanation}
              </p>
            </section>
          </div>
        )}

        {/* 5. Learn more */}
        {learnMoreLinks}
      </div>

      {/* READ SECTION — Conceptual Intuition & Real-World Context */}
      {lessonTab === 'read' && (
        <div className="space-y-4">
          <section className="rounded-2xl border border-slate-800 bg-[#0b1120] p-4 space-y-3">
            <p className="text-base leading-relaxed text-slate-200">
              <MathText text={topic.introduction} />
            </p>

            <button
              type="button"
              onClick={() => setShowObjectives((v) => !v)}
              aria-expanded={showObjectives}
              className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-slate-800 bg-[#070b16] px-3.5 py-2 text-sm font-semibold text-cyan-300 cursor-pointer"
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
              <div className="space-y-3 rounded-xl border border-slate-800 bg-[#070b16] p-3.5 text-[15px]">
                <div>
                  <div className="font-semibold text-white">Learning Objectives</div>
                  <ul className="mt-1.5 space-y-2 text-[15px] leading-relaxed text-slate-300">
                    {topic.objectives.map((obj) => (
                      <li key={obj.id}>
                        <span className="font-mono text-sm text-cyan-400">{obj.code}:</span>{' '}
                        <MathText text={obj.statement} />
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="border-t border-slate-800 pt-2.5">
                  <div className="font-semibold text-white">Prerequisites</div>
                  <p className="mt-1 text-sm text-slate-300">
                    {topic.prerequisites.join(' · ')}
                  </p>
                </div>
              </div>
            )}
          </section>

          {topic.theoryParagraphs.length > 0 && (
            <section className="rounded-2xl border border-slate-800 bg-[#0b1120] p-4 space-y-3">
              <h2 className="font-display text-[20px] font-bold leading-snug text-white">
                Core Theory
              </h2>
              <div className="space-y-3 text-base leading-relaxed text-slate-200">
                {topic.theoryParagraphs.map((p, idx) => (
                  <p key={idx}>
                    <MathText text={p} />
                  </p>
                ))}
              </div>
            </section>
          )}

          <section className="space-y-2.5">
            <h2 className="font-display text-[20px] font-bold leading-snug text-white px-0.5">
              Key Concepts ({topic.concepts.length})
            </h2>
            {topic.concepts.map((c) => {
              const isOpen = expandedConceptId === c.id;
              return (
                <div
                  key={c.id}
                  className="rounded-2xl border border-slate-800 bg-[#0b1120] overflow-hidden"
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
                      <div className="text-[17px] font-bold leading-snug text-cyan-300">
                        {c.title}
                      </div>
                      {!isOpen && (
                        <p className="mt-1 text-sm leading-relaxed text-slate-300">
                          <MathText text={c.summary} />
                        </p>
                      )}
                    </div>
                    {isOpen ? (
                      <ChevronUp className="mt-1 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="mt-1 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                    )}
                  </button>

                  {isOpen && (
                    <div className="border-t border-slate-800/80 bg-[#070b16] p-4 space-y-3 text-[15px]">
                      <p className="text-base leading-relaxed text-slate-200">
                        <MathText text={c.summary} />
                      </p>
                      <div>
                        <div className="text-sm font-semibold text-white">Why it exists</div>
                        <p className="mt-1 text-[15px] leading-relaxed text-slate-300">
                          <MathText text={c.whyItExists} />
                        </p>
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-white">How it works</div>
                        <p className="mt-1 text-[15px] leading-relaxed text-slate-300">
                          <MathText text={c.howItWorks} />
                        </p>
                      </div>
                      <ul className="space-y-1.5 border-t border-slate-800 pt-2.5 text-[15px] leading-relaxed text-slate-300">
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
            <section className="rounded-2xl border border-slate-800 bg-[#0b1120] p-4 space-y-2.5">
              <h2 className="font-display text-[20px] font-bold leading-snug text-white">
                Real-World Role
              </h2>
              <div className="space-y-2.5">
                {topic.practicalApplications.map((app) => (
                  <div
                    key={app.system}
                    className="rounded-xl border border-slate-800 bg-[#070b16] p-3.5"
                  >
                    <div className="text-[17px] font-semibold leading-snug text-cyan-300">
                      {app.system}
                    </div>
                    <p className="mt-1 text-[15px] leading-relaxed text-slate-300">
                      {app.role}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {topic.summary.length > 0 && (
            <section className="rounded-2xl border border-slate-800 bg-[#0b1120] p-4 space-y-2">
              <h2 className="font-display text-[18px] font-bold leading-snug text-white">
                Key Takeaways
              </h2>
              <ul className="space-y-1.5 text-[15px] leading-relaxed text-slate-300">
                {topic.summary.map((item) => (
                  <li key={item}>
                    • <MathText text={item} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Link to Maths & Simulate without repeating derivations here */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onChangeLessonTab('simulate')}
              className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-slate-800 bg-[#0b1120] px-3 text-sm font-semibold text-slate-200 hover:border-cyan-500/40 cursor-pointer"
            >
              <SlidersHorizontal className="h-4 w-4 text-cyan-300" aria-hidden="true" />
              <span>Back to Simulate</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeLessonTab('math')}
              className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/12 px-3 text-sm font-semibold text-cyan-200 hover:bg-cyan-500/20 cursor-pointer"
            >
              <Sigma className="h-4 w-4 text-cyan-300" aria-hidden="true" />
              <span>See Maths →</span>
            </button>
          </div>
        </div>
      )}

      {/* MATHS SECTION — Authoritative Equations, Symbol Units, Derivations & Worked Examples */}
      {lessonTab === 'math' && (
        <div className="space-y-4">
          {topic.id === 'ch3-topic-1' && (
            <div className="grid grid-cols-2 rounded-xl border border-slate-800 bg-[#0b1120] p-1">
              <button
                type="button"
                onClick={() => setAngleMode('fm')}
                className={`min-h-[44px] rounded-lg text-sm font-semibold cursor-pointer ${
                  angleMode === 'fm' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300'
                }`}
              >
                FM Equations
              </button>
              <button
                type="button"
                onClick={() => setAngleMode('pm')}
                className={`min-h-[44px] rounded-lg text-sm font-semibold cursor-pointer ${
                  angleMode === 'pm' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300'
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
                className="min-w-0 rounded-2xl border border-slate-800 bg-[#0b1120] p-4"
              >
                <h2 className="font-display text-[19px] font-bold leading-snug text-white">
                  {eq.name}
                </h2>
                <div className="my-3 min-w-0 max-w-full overflow-x-auto rounded-xl bg-[#050811] px-3 py-2.5">
                  <MathFormula latex={eq.latex} displayMode />
                </div>
                <p className="text-base leading-relaxed text-slate-200">
                  <span className="font-semibold text-cyan-300">Meaning: </span>
                  <MathText text={eq.physicalInterpretation} />
                </p>
                <div className="mt-3 space-y-1.5 border-t border-slate-800/80 pt-3 text-[15px] leading-relaxed text-slate-300">
                  {eq.variables.map((v) => (
                    <div key={v.symbol} className="min-w-0 break-words">
                      <MathFormula latex={v.symbol} className="font-semibold text-white" />:{' '}
                      {v.meaning}
                      {v.unit ? ` (${v.unit})` : ''}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {displayedDerivations.length > 0 && (
            <div className="min-w-0 rounded-2xl border border-slate-800 bg-[#0b1120] p-4">
              <button
                type="button"
                onClick={() => setShowDerivations((v) => !v)}
                aria-expanded={showDerivations}
                className="flex min-h-[44px] w-full items-center justify-between text-left cursor-pointer"
              >
                <span className="font-display text-[17px] font-bold text-white">
                  Step-by-Step Derivation ({displayedDerivations.length} steps)
                </span>
                {showDerivations ? (
                  <ChevronUp className="h-4 w-4 shrink-0 text-cyan-400" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0 text-cyan-400" aria-hidden="true" />
                )}
              </button>

              {showDerivations && (
                <div className="mt-3 space-y-3 border-t border-slate-800 pt-3">
                  {displayedDerivations.map((step) => (
                    <div
                      key={step.stepNumber}
                      className="min-w-0 rounded-xl border border-slate-800 bg-[#070b16] p-3.5"
                    >
                      <div className="font-mono text-sm font-semibold text-cyan-400">
                        Step {step.stepNumber} · {step.title}
                      </div>
                      <p className="mt-1.5 text-[15px] leading-relaxed text-slate-300">
                        <MathText text={step.explanation} />
                      </p>
                      <div className="mt-2.5 min-w-0 max-w-full overflow-x-auto rounded-lg bg-[#050811] px-2.5 py-2">
                        <MathFormula latex={step.latex} displayMode />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {topic.workedExamples.length > 0 && (
            <div className="min-w-0 rounded-2xl border border-slate-800 bg-[#0b1120] p-4">
              <button
                type="button"
                onClick={() => setShowWorkedExamples((v) => !v)}
                aria-expanded={showWorkedExamples}
                className="flex min-h-[44px] w-full items-center justify-between text-left cursor-pointer"
              >
                <span className="font-display text-[17px] font-bold text-white">
                  Worked Numerical Examples ({topic.workedExamples.length})
                </span>
                {showWorkedExamples ? (
                  <ChevronUp className="h-4 w-4 shrink-0 text-cyan-400" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0 text-cyan-400" aria-hidden="true" />
                )}
              </button>

              {showWorkedExamples && (
                <div className="mt-3 space-y-3 border-t border-slate-800 pt-3">
                  {topic.workedExamples.map((ex) => (
                    <div
                      key={ex.id}
                      className="min-w-0 rounded-xl border border-slate-800 bg-[#070b16] p-3.5 space-y-2.5 text-[15px]"
                    >
                      <div className="text-[17px] font-semibold leading-snug text-cyan-300">
                        {ex.title}
                      </div>
                      <p className="text-slate-200 leading-relaxed">
                        <MathText text={ex.problemStatement} />
                      </p>
                      <div className="text-sm text-slate-400">
                        Given: <MathText text={ex.given.join(' · ')} />
                      </div>
                      <div className="space-y-2.5">
                        {ex.steps.map((st, idx) => (
                          <div key={idx} className="min-w-0 rounded-lg bg-[#050811] p-3">
                            <div className="font-semibold text-white">
                              <MathText text={st.label} />
                            </div>
                            {st.mathLatex && (
                              <div className="my-2 min-w-0 max-w-full overflow-x-auto">
                                <MathFormula latex={st.mathLatex} displayMode />
                              </div>
                            )}
                            <p className="text-slate-300 leading-relaxed">
                              <MathText text={st.explanation} />
                            </p>
                          </div>
                        ))}
                      </div>
                      <div className="font-semibold text-emerald-400">
                        Answer: <MathText text={ex.finalAnswer} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => onChangeLessonTab('simulate')}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-cyan-500/45 bg-cyan-500/12 px-4 text-sm font-semibold text-cyan-200 hover:bg-cyan-500/20 cursor-pointer"
          >
            <SlidersHorizontal className="h-4 w-4 text-cyan-300" aria-hidden="true" />
            <span>Test these equations in Simulate →</span>
          </button>
        </div>
      )}

      {/* CHECK SECTION — Knowledge Check, Exercises & Misconceptions */}
      {lessonTab === 'check' && (
        <div className="space-y-4">
          {topic.knowledgeCheck.length === 0 &&
            topic.exercises.length === 0 &&
            topic.misconceptions.length === 0 && (
              <section className="rounded-2xl border border-slate-800 bg-[#0b1120] p-5 space-y-3">
                <h2 className="font-display text-[19px] font-bold text-white">
                  Chapter {chapterNumber} Assessment Ready
                </h2>
                <p className="text-[15px] leading-relaxed text-slate-300">
                  This topic is tested inside the Chapter {chapterNumber} quiz alongside its companion topics. Practice with the simulation first, then test yourself in the chapter assessment.
                </p>
                <div className="grid gap-2.5 pt-1 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('assessments')}
                    className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 text-sm font-semibold text-slate-950 cursor-pointer"
                  >
                    <span>Take Chapter {chapterNumber} Quiz</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeLessonTab('simulate')}
                    className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-[#070b16] px-4 text-sm font-semibold text-slate-200 cursor-pointer"
                  >
                    <SlidersHorizontal className="h-4 w-4 text-cyan-300" aria-hidden="true" />
                    <span>Return to Simulate</span>
                  </button>
                </div>
              </section>
            )}

          {topic.knowledgeCheck.map((q, idx) => {
            const picked = quizAnswers[q.id];
            const answered = picked !== undefined;
            const isCorrect = picked === q.correctIndex;
            return (
              <article
                key={q.id}
                className="min-w-0 rounded-2xl border border-slate-800 bg-[#0b1120] p-4 space-y-3"
              >
                <div className="flex items-center gap-2 text-sm font-mono text-cyan-400">
                  <span>Question {idx + 1}</span>
                  <span className="text-slate-500">·</span>
                  <span className="capitalize text-slate-400">{q.difficulty}</span>
                </div>
                <h2 className="text-[17px] font-semibold leading-relaxed text-white">
                  <MathText text={q.prompt} />
                </h2>
                {q.equationLatex && (
                  <div className="min-w-0 max-w-full overflow-x-auto rounded-lg bg-[#050811] px-3 py-2">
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
                          setQuizAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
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

          {topic.exercises.length > 0 && (
            <section className="rounded-2xl border border-slate-800 bg-[#0b1120] p-4 space-y-3">
              <h2 className="font-display text-[20px] font-bold leading-snug text-white">
                Practice Exercises ({topic.exercises.length})
              </h2>
              {topic.exercises.map((ex, i) => {
                const shown = Boolean(revealedExercises[ex.id]);
                return (
                  <div
                    key={ex.id}
                    className="rounded-xl border border-slate-800 bg-[#070b16] p-3.5 space-y-2.5 text-[15px]"
                  >
                    <div className="font-mono text-sm text-cyan-400">
                      Exercise {i + 1} · {ex.difficulty}
                    </div>
                    <p className="text-base text-slate-200 leading-relaxed">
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
                      className="min-h-[44px] rounded-lg border border-slate-700 bg-[#0b1120] px-3.5 py-2 text-sm font-semibold text-cyan-300 cursor-pointer"
                    >
                      {shown ? 'Hide Hint & Solution' : 'Show Hint & Solution'}
                    </button>
                    {shown && (
                      <div className="space-y-2 border-t border-slate-800 pt-2.5 text-[15px] leading-relaxed text-slate-300">
                        <div>
                          <span className="font-semibold text-white">Hint: </span>
                          <MathText text={ex.hint} />
                        </div>
                        <div>
                          <span className="font-semibold text-emerald-400">Solution: </span>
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
            <div className="rounded-2xl border border-slate-800 bg-[#0b1120] p-4">
              <button
                type="button"
                onClick={() => setShowMisconceptions((v) => !v)}
                aria-expanded={showMisconceptions}
                className="flex min-h-[44px] w-full items-center justify-between text-left cursor-pointer"
              >
                <span className="font-display text-[17px] font-bold text-white">
                  Common Misconceptions ({topic.misconceptions.length})
                </span>
                {showMisconceptions ? (
                  <ChevronUp className="h-4 w-4 shrink-0 text-cyan-400" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0 text-cyan-400" aria-hidden="true" />
                )}
              </button>

              {showMisconceptions && (
                <div className="mt-3 space-y-2.5 border-t border-slate-800 pt-3 text-[15px] leading-relaxed">
                  {topic.misconceptions.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-xl border border-slate-800 bg-[#070b16] p-3.5 space-y-1.5"
                    >
                      <div className="font-semibold text-amber-300">
                        Myth: <MathText text={m.myth} />
                      </div>
                      <div className="text-slate-200">
                        <span className="font-semibold text-emerald-400">Reality: </span>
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
