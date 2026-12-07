import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FlaskConical,
  XCircle,
} from 'lucide-react';
import { AmComparisonLabPanel } from '../components/lab/AmComparisonLabPanel';
import { AngleModulationPanel } from '../components/lab/AngleModulationPanel';
import { BesselCarsonLabPanel } from '../components/lab/BesselCarsonLabPanel';
import { FourierSeriesLabPanel } from '../components/lab/FourierSeriesLabPanel';
import { FourierTransformPulsePanel } from '../components/lab/FourierTransformPulsePanel';
import { HilbertTransformLabPanel } from '../components/lab/HilbertTransformLabPanel';
import { MathFormula, MathText } from '../components/ui/MathFormula';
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
type LessonTab = 'read' | 'math' | 'simulate' | 'check';
type MobileChartTab = 'time' | 'spectrum' | 'iq';

function mapSectionToLessonTab(sectionId?: string): LessonTab {
  if (!sectionId) return 'read';
  if (sectionId === 'section-equations' || sectionId === 'section-derivations') {
    return 'math';
  }
  if (sectionId === 'section-simulation') return 'simulate';
  if (sectionId === 'section-check') return 'check';
  return 'read';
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
            Select a chapter to read concise lessons, equations, and live simulations.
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
  const [plannedTab, setPlannedTab] = useState<'topics' | 'objectives'>('topics');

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
    if (initialSectionId) {
      setLessonTab(mapSectionToLessonTab(initialSectionId));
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
          <h1 className="mt-1.5 font-display text-[26px] font-bold text-white leading-[1.18]">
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

  const handleSelectTopic = (topicId: string) => {
    setActiveTopicId(topicId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="space-y-3.5">
      {/* Top Context Bar — cleanly wraps without clipping chapter titles */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onNavigate('chapters')}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0b1120] px-3 text-sm font-semibold text-slate-200 hover:border-slate-700 cursor-pointer shrink-0"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Chapters</span>
          </button>

          {activeTopic && (
            <button
              type="button"
              onClick={() => onToggleTopicComplete(activeTopic.id)}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold transition-colors cursor-pointer shrink-0 ${
                isCompleted
                  ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300'
                  : 'border-slate-700 bg-[#0b1120] text-slate-200'
              }`}
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>{isCompleted ? 'Completed' : 'Mark Complete'}</span>
            </button>
          )}
        </div>

        <div className="px-0.5 text-sm font-medium text-slate-300">
          <span className="font-mono font-semibold text-cyan-400">
            Chapter {chapter.number}
          </span>
          <span className="text-slate-500"> · </span>
          <span className="text-white font-semibold">{chapter.title}</span>
        </div>
      </div>

      {/* Horizontal Topic Selector (wraps titles up to 2 lines cleanly — never ellipsized) */}
      <div
        className="flex items-stretch gap-2 overflow-x-auto no-scrollbar pb-0.5"
        role="tablist"
        aria-label="Chapter topics"
      >
        {chapter.topics.map((t) => {
          const selected = t.id === activeTopic?.id;
          const done = completedTopicIds.includes(t.id);
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => handleSelectTopic(t.id)}
              className={`inline-flex min-h-[48px] min-w-[165px] max-w-[260px] items-center gap-2 rounded-xl border px-3.5 py-2 text-left text-sm font-semibold leading-snug transition-colors shrink-0 cursor-pointer ${
                selected
                  ? 'border-cyan-500 bg-cyan-500/15 text-cyan-300'
                  : 'border-slate-800 bg-[#0b1120] text-slate-300'
              }`}
            >
              <span className="font-mono shrink-0">{t.order}.</span>
              <span className="min-w-0 flex-1 whitespace-normal">{t.title}</span>
              {done && (
                <CheckCircle2
                  className="h-4 w-4 shrink-0 text-emerald-400"
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Focused Lesson Tabs (Eliminates long stacked scrolling) */}
      {activeTopic && (
        <>
          <div className="rounded-2xl border border-slate-800 bg-[#0b1120] p-4">
            <div className="flex flex-wrap items-center gap-2 text-sm font-mono text-slate-400">
              <span className="text-cyan-400">Topic {activeTopic.order}</span>
              <span aria-hidden="true">·</span>
              <span>{activeTopic.estimatedMinutes} min study</span>
            </div>
            <h1 className="mt-1.5 font-display text-[26px] font-bold leading-[1.18] tracking-tight text-white">
              {activeTopic.title}
            </h1>

            <div
              className="mt-3.5 grid grid-cols-4 gap-1 rounded-xl border border-slate-800 bg-[#070b16] p-1"
              role="tablist"
              aria-label="Lesson sections"
            >
              {(
                [
                  { id: 'read', label: 'Read' },
                  { id: 'math', label: 'Math' },
                  { id: 'simulate', label: 'Simulate' },
                  { id: 'check', label: 'Check' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={lessonTab === tab.id}
                  onClick={() => setLessonTab(tab.id)}
                  className={`min-h-[42px] rounded-lg px-1.5 py-1.5 text-sm font-semibold transition-colors cursor-pointer ${
                    lessonTab === tab.id
                      ? 'bg-cyan-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <MobileTopicTabContent
            key={activeTopic.id}
            topic={activeTopic}
            lessonTab={lessonTab}
            onNavigate={onNavigate}
          />

          {/* Bottom Topic Navigation */}
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            {prevTopic ? (
              <button
                type="button"
                onClick={() => handleSelectTopic(prevTopic.id)}
                className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-slate-800 bg-[#0b1120] px-3 py-2 text-sm font-semibold text-slate-200 cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Prev Topic</span>
              </button>
            ) : (
              <div />
            )}

            {nextTopic ? (
              <button
                type="button"
                onClick={() => handleSelectTopic(nextTopic.id)}
                className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-cyan-500 px-3 py-2 text-sm font-semibold text-slate-950 cursor-pointer"
              >
                <span>Next Topic</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('assessments')}
                className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl bg-cyan-500 px-3 py-2 text-sm font-semibold text-slate-950 cursor-pointer"
              >
                <span>Chapter Quiz</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

interface MobileTopicTabContentProps {
  topic: TopicModule;
  lessonTab: LessonTab;
  onNavigate: NavigateFn;
}

function MobileTopicTabContent({
  topic,
  lessonTab,
  onNavigate,
}: MobileTopicTabContentProps) {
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

  // Simulation controls state (mirrors ChapterWorkspace defaults)
  const simDefaults = topic.simulation?.defaultParams;
  const [waveform, setWaveform] = useState<WaveformType>(simDefaults?.waveform ?? 'sine');
  const [frequencyHz, setFrequencyHz] = useState<number>(simDefaults?.frequencyHz ?? 32);
  const [harmonicsCount, setHarmonicsCount] = useState<number>(
    simDefaults?.harmonicsCount ?? 7
  );
  const [modIndex, setModIndex] = useState<number>(simDefaults?.modulationIndex ?? 0.85);
  const [loPhaseErrorDeg, setLoPhaseErrorDeg] = useState<number>(
    simDefaults?.localOscPhaseErrorDeg ?? 0
  );
  const [snrDb, setSnrDb] = useState<number>(simDefaults?.snrDb ?? 18);
  const [demodOverride, setDemodOverride] = useState<'envelope' | 'coherent'>(
    simDefaults?.demodulationScheme === 'envelope' ? 'envelope' : 'coherent'
  );
  const [schemeOverride, setSchemeOverride] = useState<
    'am' | 'dsb-sc' | 'ssb-usb' | 'ssb-lsb' | 'fm' | 'pm'
  >(() => {
    const m = simDefaults?.modulationScheme;
    if (m === 'am' || m === 'dsb-sc' || m === 'ssb-usb' || m === 'ssb-lsb' || m === 'fm' || m === 'pm') {
      return m;
    }
    return 'fm';
  });
  const [chartTab, setChartTab] = useState<MobileChartTab>('time');

  const simData = useMemo(() => {
    const cfg: SimulationConfig = createDefaultSimulationConfig();
    cfg.source.waveform = waveform;
    cfg.source.frequencyHz = frequencyHz;
    cfg.source.harmonicsCount = harmonicsCount;
    cfg.txRx.carrierFrequencyHz = simDefaults?.carrierFreqHz ?? 640;

    const preset = topic.simulation?.presetMode ?? 'waveform-explorer';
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
      cfg.txRx.modulation = 'am';
      cfg.txRx.amModulationIndex = 0.85;
      cfg.txRx.demodulation = 'envelope';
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
    topic.simulation,
    simDefaults,
    waveform,
    frequencyHz,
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

  if (lessonTab === 'read') {
    return (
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

        {/* Core Theory */}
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

        {/* Expandable Concept Cards */}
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

        {/* Practical Applications */}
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
      </div>
    );
  }

  if (lessonTab === 'math') {
    return (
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

        {/* Equations */}
        <div className="space-y-3.5">
          {displayedEquations.map((eq) => (
            <div
              key={eq.id}
              className="min-w-0 rounded-2xl border border-slate-800 bg-[#0b1120] p-4"
            >
              <h2 className="font-display text-[19px] font-bold leading-snug text-white">
                {eq.name}
              </h2>
              <div className="my-3 min-w-0 rounded-xl bg-[#050811] px-3 py-2.5">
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

        {/* Step-by-Step Derivations */}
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
                    <div className="mt-2.5 min-w-0 rounded-lg bg-[#050811] px-2.5 py-2">
                      <MathFormula latex={step.latex} displayMode />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Worked Examples */}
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
                            <div className="my-2 min-w-0">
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
      </div>
    );
  }

  if (lessonTab === 'simulate') {
    if (!topic.simulation) {
      return (
        <div className="rounded-2xl border border-slate-800 bg-[#0b1120] p-5 text-center space-y-3">
          <p className="text-sm text-slate-300">
            Explore this topic interactively in the full Signal Engineering Lab.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('laboratory')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 cursor-pointer"
          >
            <FlaskConical className="h-4 w-4" aria-hidden="true" />
            <span>Open Signal Lab</span>
          </button>
        </div>
      );
    }

    return (
      <div className="space-y-3.5">
        <div className="rounded-2xl border border-slate-800 bg-[#0b1120] p-4">
          <h2 className="font-display text-[18px] font-bold leading-snug text-white">
            {topic.simulation.title}
          </h2>
          <p className="mt-1.5 text-[15px] leading-relaxed text-slate-300">
            <MathText text={topic.visualExplanationNote} />
          </p>
        </div>

        {isCustomLabPreset ? (
          <div>
            {simData.preset === 'fourier-series-complex' && <FourierSeriesLabPanel />}
            {simData.preset === 'fourier-transform-pulse' && (
              <FourierTransformPulsePanel />
            )}
            {simData.preset === 'hilbert-transform-lab' && <HilbertTransformLabPanel />}
            {simData.preset === 'am-family-compare' && <AmComparisonLabPanel />}
            {simData.preset === 'angle-fundamentals' && (
              <AngleModulationPanel activeMode={angleMode} onModeChange={setAngleMode} />
            )}
            {simData.preset === 'bessel-carson-lab' && <BesselCarsonLabPanel />}
          </div>
        ) : (
          <div className="space-y-3.5">
            {/* Plot Switcher */}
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

            {/* Essential Controls */}
            <div className="rounded-2xl border border-slate-800 bg-[#0b1120] p-4 space-y-4">
              <div>
                <label
                  htmlFor="mobile-topic-waveform"
                  className="block text-sm font-medium text-slate-300"
                >
                  Baseband Waveform
                </label>
                <select
                  id="mobile-topic-waveform"
                  value={waveform}
                  onChange={(e) => setWaveform(e.target.value as WaveformType)}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-700 bg-[#070b16] px-3 text-base text-slate-100"
                >
                  <option value="sine">Sinusoidal</option>
                  <option value="square">Square Wave</option>
                  <option value="triangle">Triangle Wave</option>
                  <option value="pulse">Rectangular Pulse</option>
                </select>
              </div>

              <div>
                <div className="flex justify-between text-sm">
                  <label htmlFor="mobile-topic-freq" className="text-slate-300">
                    Message Frequency
                  </label>
                  <span className="font-mono text-cyan-300 tabular-nums">
                    {frequencyHz} Hz
                  </span>
                </div>
                <input
                  id="mobile-topic-freq"
                  type="range"
                  min={16}
                  max={96}
                  step={8}
                  value={frequencyHz}
                  onChange={(e) => setFrequencyHz(Number(e.target.value))}
                  className="moged-slider mt-2.5 w-full"
                />
              </div>

              {(simData.preset === 'fourier-gibbs' ||
                simData.preset === 'waveform-explorer') && (
                <div>
                  <div className="flex justify-between text-sm">
                    <label htmlFor="mobile-topic-harmonics" className="text-slate-300">
                      Fourier Harmonics (N)
                    </label>
                    <span className="font-mono text-cyan-300 tabular-nums">
                      {harmonicsCount}
                    </span>
                  </div>
                  <input
                    id="mobile-topic-harmonics"
                    type="range"
                    min={1}
                    max={35}
                    step={1}
                    value={harmonicsCount}
                    onChange={(e) => setHarmonicsCount(Number(e.target.value))}
                    className="moged-slider mt-2.5 w-full"
                  />
                </div>
              )}

              {(simData.preset === 'am-modulation' ||
                simData.preset === 'fm-modulation' ||
                simData.preset === 'pm-modulation') && (
                <div>
                  <div className="flex justify-between text-sm">
                    <label htmlFor="mobile-topic-mod-idx" className="text-slate-300">
                      {simData.preset === 'am-modulation'
                        ? 'AM Index (μ)'
                        : simData.preset === 'fm-modulation'
                        ? 'FM Index (β)'
                        : 'PM Deviation (rad)'}
                    </label>
                    <span className="font-mono text-cyan-300 tabular-nums">
                      {modIndex.toFixed(2)}
                    </span>
                  </div>
                  <input
                    id="mobile-topic-mod-idx"
                    type="range"
                    min={0.2}
                    max={simData.preset === 'am-modulation' ? 1.6 : 4.5}
                    step={0.05}
                    value={modIndex}
                    onChange={(e) => setModIndex(Number(e.target.value))}
                    className="moged-slider mt-2.5 w-full"
                  />
                </div>
              )}

              {(simData.preset === 'dsb-sc' || simData.preset === 'lo-phase-error') && (
                <>
                  <div>
                    <label
                      htmlFor="mobile-topic-demod"
                      className="block text-sm font-medium text-slate-300"
                    >
                      Receiver Detector
                    </label>
                    <select
                      id="mobile-topic-demod"
                      value={demodOverride}
                      onChange={(e) =>
                        setDemodOverride(e.target.value as 'envelope' | 'coherent')
                      }
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-700 bg-[#070b16] px-3 text-base text-slate-100"
                    >
                      <option value="coherent">Coherent LO</option>
                      <option value="envelope">Envelope Detector</option>
                    </select>
                  </div>
                  <div>
                    <div className="flex justify-between text-sm">
                      <label htmlFor="mobile-topic-phase" className="text-slate-300">
                        LO Phase Error (Δφ)
                      </label>
                      <span className="font-mono text-cyan-300 tabular-nums">
                        {loPhaseErrorDeg}°
                      </span>
                    </div>
                    <input
                      id="mobile-topic-phase"
                      type="range"
                      min={0}
                      max={90}
                      step={5}
                      value={loPhaseErrorDeg}
                      onChange={(e) => setLoPhaseErrorDeg(Number(e.target.value))}
                      className="moged-slider mt-2.5 w-full"
                    />
                  </div>
                </>
              )}

              {(simData.preset === 'awgn-snr' ||
                simData.preset === 'scheme-snr-compare') && (
                <>
                  {simData.preset === 'scheme-snr-compare' && (
                    <div>
                      <label
                        htmlFor="mobile-topic-scheme"
                        className="block text-sm font-medium text-slate-300"
                      >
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
                        className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-700 bg-[#070b16] px-3 text-base text-slate-100"
                      >
                        <option value="am">Conventional AM</option>
                        <option value="dsb-sc">DSB-SC</option>
                        <option value="ssb-usb">SSB-USB</option>
                        <option value="fm">Wideband FM</option>
                        <option value="pm">Phase Mod (PM)</option>
                      </select>
                    </div>
                  )}
                  <div>
                    <div className="flex justify-between text-sm">
                      <label htmlFor="mobile-topic-snr" className="text-slate-300">
                        Channel SNR
                      </label>
                      <span className="font-mono text-cyan-300 tabular-nums">
                        {snrDb} dB
                      </span>
                    </div>
                    <input
                      id="mobile-topic-snr"
                      type="range"
                      min={0}
                      max={30}
                      step={1}
                      value={snrDb}
                      onChange={(e) => setSnrDb(Number(e.target.value))}
                      className="moged-slider mt-2.5 w-full"
                    />
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // 'check' tab: Knowledge Check + Misconceptions + Exercises
  return (
    <div className="space-y-4">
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

      {/* Practice Exercises */}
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

      {/* Common Misconceptions */}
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
  );
}
