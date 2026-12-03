import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  HelpCircle,
  Lightbulb,
} from 'lucide-react';
import type { AppNavigateFn } from '../../utils/navigation';
import { MathFormula } from '../../components/ui/MathFormula';
import { ParameterSlider } from '../../components/ui/ParameterSlider';
import {
  OscilloscopePlot,
  type TraceKey,
} from '../../components/visualizations/OscilloscopePlot';
import { SpectrumPlot } from '../../components/visualizations/SpectrumPlot';
import { IQPhasorPlot } from '../../components/visualizations/IQPhasorPlot';
import { TradeoffComparisonModule } from '../../components/tradeoffs/TradeoffComparisonModule';
import { getChapterById } from '../../content/registry/curriculumRegistry';
import { getTradeoffsByTopicId } from '../../content/tradeoffs/tradeoffRegistry';
import {
  createDefaultSimulationConfig,
  runSimulation,
} from '../../simulation-engine/engine';
import type { TopicModule } from '../../types/curriculum';
import type { SimulationConfig, WaveformType } from '../../types/simulation';

interface ChapterWorkspaceProps {
  chapterId: string;
  initialTopicId?: string;
  targetSectionId?: string;
  highlightNonce?: number;
  onNavigate: AppNavigateFn;
  completedTopicIds: string[];
  onToggleTopicComplete: (topicId: string) => void;
}

export function ChapterWorkspace({
  chapterId,
  initialTopicId,
  targetSectionId,
  highlightNonce = 0,
  onNavigate,
  completedTopicIds,
  onToggleTopicComplete,
}: ChapterWorkspaceProps) {
  const chapter = useMemo(() => getChapterById(chapterId), [chapterId]);

  const [activeTopicId, setActiveTopicId] = useState<string>(
    initialTopicId || chapter?.topics[0]?.id || ''
  );
  const [highlightedSectionId, setHighlightedSectionId] = useState<string | null>(null);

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
    if (!targetSectionId || typeof document === 'undefined') return;
    let clearTimer: ReturnType<typeof setTimeout> | undefined;
    const scrollTimer = setTimeout(() => {
      const el = document.getElementById(targetSectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setHighlightedSectionId(targetSectionId);
        clearTimer = setTimeout(() => {
          setHighlightedSectionId((cur) => (cur === targetSectionId ? null : cur));
        }, 2800);
      }
    }, 90);

    return () => {
      clearTimeout(scrollTimer);
      if (clearTimer) clearTimeout(clearTimer);
    };
  }, [chapterId, activeTopicId, targetSectionId, highlightNonce]);

  const activeTopic: TopicModule | undefined = useMemo(() => {
    if (!chapter || chapter.topics.length === 0) return undefined;
    return chapter.topics.find((t) => t.id === activeTopicId) ?? chapter.topics[0];
  }, [chapter, activeTopicId]);

  if (!chapter) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 text-center">
        <h1 className="moged-section-title text-white">Chapter Not Found</h1>
        <p className="mt-2 moged-body text-slate-400">
          We could not find that chapter. Return to the chapters list to pick an available lesson.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('chapters')}
          className="mt-5 min-h-[42px] rounded-lg bg-cyan-500 px-5 py-2.5 moged-control font-semibold text-slate-950 cursor-pointer"
        >
          Back to All Chapters
        </button>
      </div>
    );
  }

  // Planned chapter syllabus view (Chapters 5-7)
  if (chapter.status === 'planned' || chapter.topics.length === 0) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => onNavigate('chapters')}
          className="inline-flex min-h-[38px] items-center gap-1.5 moged-control text-slate-300 hover:text-cyan-300 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>All Chapters</span>
        </button>

        <div className="mt-6 rounded-xl border border-slate-800 bg-[#0b1120] p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-2 moged-support text-slate-400">
            <span className="font-mono text-cyan-400">Chapter {chapter.number}</span>
            <span aria-hidden="true">·</span>
            <span className="text-amber-300">Planned ({chapter.milestone})</span>
          </div>
          <h1 className="mt-2 moged-page-title text-white">{chapter.title}</h1>
          <p className="mt-2 moged-page-subtitle text-slate-400">{chapter.subtitle}</p>
          <p className="mt-4 moged-body text-slate-300">{chapter.description}</p>

          <div className="mt-8 grid gap-6 md:grid-cols-2">
            <div className="rounded-lg border border-slate-800 bg-[#070b16] p-5">
              <h2 className="moged-card-title text-white">Planned Topics</h2>
              <ul className="mt-3 space-y-2 moged-body text-slate-300">
                {chapter.topicTitles.map((t, i) => {
                  const plannedId = `planned-topic-${i}`;
                  const isHighlighted = highlightedSectionId === plannedId;
                  return (
                    <li
                      key={t}
                      id={plannedId}
                      className={`scroll-mt-24 rounded-md px-3 py-2 transition-all duration-500 ${
                        isHighlighted
                          ? 'bg-cyan-500/15 text-cyan-200 ring-2 ring-cyan-400/70'
                          : ''
                      }`}
                    >
                      {i + 1}. {t}
                    </li>
                  );
                })}
              </ul>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#070b16] p-5">
              <h2 className="moged-card-title text-white">What You Will Learn &amp; Prerequisites</h2>
              <ul className="mt-3 space-y-2.5 moged-body text-slate-300">
                {chapter.objectives.map((obj) => (
                  <li key={obj.id}>
                    <span className="font-mono text-cyan-400">{obj.code}:</span> {obj.statement}
                  </li>
                ))}
              </ul>
              <div className="mt-4 border-t border-slate-800 pt-3 moged-support text-slate-400">
                Recommended first: {chapter.prerequisites.join(' · ')}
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
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Top Breadcrumb */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div className="flex flex-wrap items-center gap-2.5 moged-control">
          <button
            type="button"
            onClick={() => onNavigate('chapters')}
            className="inline-flex min-h-[36px] items-center gap-1.5 text-slate-300 hover:text-cyan-300 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>All Chapters</span>
          </button>
          <span className="text-slate-600" aria-hidden="true">/</span>
          <span className="font-medium text-slate-200">
            Chapter {chapter.number}: {chapter.title}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('laboratory')}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-[14px] font-medium text-cyan-300 hover:border-cyan-500/60 cursor-pointer"
        >
          <FlaskConical className="h-4 w-4" aria-hidden="true" />
          <span>Open Full Signal Laboratory</span>
        </button>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left Topic Navigation Sidebar */}
        <aside className="min-w-0 lg:col-span-3">
          <div className="sticky top-24 space-y-5">
            <div className="rounded-xl border border-slate-800 bg-[#0b1120] p-4">
              <div className="moged-support font-semibold text-slate-300">
                Lessons in Chapter {chapter.number}
              </div>
              <nav className="mt-3 space-y-1.5" aria-label="Chapter topics">
                {chapter.topics.map((topic, idx) => {
                  const selected = topic.id === activeTopic?.id;
                  const done = completedTopicIds.includes(topic.id);
                  return (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => setActiveTopicId(topic.id)}
                      className={`flex min-h-[42px] w-full items-start gap-2.5 rounded-lg px-3 py-2.5 text-left text-[14px] font-medium transition-colors cursor-pointer ${
                        selected
                          ? 'bg-cyan-500/15 text-cyan-200'
                          : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                      }`}
                    >
                      <span className="font-mono text-slate-400">{idx + 1}.</span>
                      <span className="flex-1 leading-snug">{topic.title}</span>
                      {done && (
                        <CheckCircle2
                          className="h-4 w-4 shrink-0 text-emerald-400"
                          aria-label="Completed"
                        />
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#0b1120] p-4 moged-support text-slate-400">
              <div className="font-semibold text-slate-200">Chapter Goals</div>
              <ul className="mt-2.5 space-y-2.5">
                {chapter.objectives.map((o) => (
                  <li key={o.id} className="leading-relaxed">
                    <span className="font-mono text-cyan-400">{o.code}</span> — {o.statement}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </aside>

        {/* Main Topic Content Workspace */}
        {activeTopic && (
          <main className="min-w-0 space-y-8 lg:col-span-9">
            <TopicRenderer
              topic={activeTopic}
              highlightedSectionId={highlightedSectionId}
              targetSectionId={targetSectionId}
              isCompleted={completedTopicIds.includes(activeTopic.id)}
              onToggleComplete={() => onToggleTopicComplete(activeTopic.id)}
              onOpenInTradeoffLab={(tradeoffId) => onNavigate('tradeoffs', { tradeoffId })}
            />

            {/* Topic Pagination */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-800 pt-6">
              {prevTopic ? (
                <button
                  type="button"
                  onClick={() => setActiveTopicId(prevTopic.id)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-800 bg-[#0b1120] px-4 py-2.5 moged-control text-slate-200 hover:border-slate-700 cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Previous: {prevTopic.title}</span>
                </button>
              ) : (
                <div />
              )}

              {nextTopic && (
                <button
                  type="button"
                  onClick={() => setActiveTopicId(nextTopic.id)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-cyan-500 px-5 py-2.5 moged-control font-semibold text-slate-950 hover:bg-cyan-400 cursor-pointer"
                >
                  <span>Next: {nextTopic.title}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </main>
        )}
      </div>
    </div>
  );
}

interface TopicRendererProps {
  topic: TopicModule;
  highlightedSectionId: string | null;
  targetSectionId?: string;
  isCompleted: boolean;
  onToggleComplete: () => void;
  onOpenInTradeoffLab: (tradeoffId: string) => void;
}

function TopicRenderer({
  topic,
  highlightedSectionId,
  targetSectionId,
  isCompleted,
  onToggleComplete,
  onOpenInTradeoffLab,
}: TopicRendererProps) {
  const [quizSelection, setQuizSelection] = useState<Record<string, number>>({});
  const [revealedHints, setRevealedHints] = useState<Record<string, boolean>>({});
  const topicComparisons = useMemo(() => getTradeoffsByTopicId(topic.id), [topic.id]);
  const [activeCmpIndex, setActiveCmpIndex] = useState<number>(0);

  // Embedded Interactive Simulation State synced to topic defaults
  const [waveform, setWaveform] = useState<WaveformType>(
    topic.simulation?.defaultParams.waveform ?? 'sine'
  );
  const [frequencyHz, setFrequencyHz] = useState<number>(
    topic.simulation?.defaultParams.frequencyHz ?? 40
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
    'am' | 'dsb-sc' | 'ssb-usb' | 'ssb-lsb' | 'fm' | 'pm'
  >(
    (topic.simulation?.defaultParams.modulationScheme &&
    topic.simulation.defaultParams.modulationScheme !== 'baseband'
      ? topic.simulation.defaultParams.modulationScheme
      : 'fm')
  );
  const [demodOverride, setDemodOverride] = useState<'envelope' | 'coherent'>(
    topic.simulation?.defaultParams.demodulationScheme === 'coherent' ? 'coherent' : 'envelope'
  );

  useEffect(() => {
    setWaveform(topic.simulation?.defaultParams.waveform ?? 'sine');
    setFrequencyHz(topic.simulation?.defaultParams.frequencyHz ?? 40);
    setHarmonicsCount(topic.simulation?.defaultParams.harmonicsCount ?? 7);
    setModIndex(topic.simulation?.defaultParams.modulationIndex ?? 0.8);
    setLoPhaseErrorDeg(topic.simulation?.defaultParams.localOscPhaseErrorDeg ?? 0);
    setSnrDb(topic.simulation?.defaultParams.snrDb ?? 18);
    const defaultMod = topic.simulation?.defaultParams.modulationScheme;
    setSchemeOverride(defaultMod && defaultMod !== 'baseband' ? defaultMod : 'fm');
    setDemodOverride(
      topic.simulation?.defaultParams.demodulationScheme === 'coherent' ? 'coherent' : 'envelope'
    );
    setQuizSelection({});
    setRevealedHints(
      targetSectionId && targetSectionId.startsWith('exe-')
        ? { [targetSectionId]: true }
        : {}
    );
    setActiveCmpIndex(0);
  }, [topic.id, targetSectionId]);

  const simData = useMemo(() => {
    const cfg: SimulationConfig = createDefaultSimulationConfig();
    const preset = topic.simulation?.presetMode ?? 'waveform-explorer';
    cfg.source.waveform = waveform;
    cfg.source.frequencyHz = frequencyHz;
    cfg.source.amplitude = topic.simulation?.defaultParams.amplitude ?? 1.0;
    cfg.source.harmonicsCount = harmonicsCount;
    cfg.txRx.carrierFrequencyHz = topic.simulation?.defaultParams.carrierFreqHz ?? 640;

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
    } else if (preset === 'lo-phase-error') {
      cfg.txRx.modulation = 'dsb-sc';
      cfg.txRx.demodulation = 'coherent';
      cfg.txRx.localOscPhaseErrorDeg = loPhaseErrorDeg;
      cfg.channel.awgnEnabled = false;
    } else if (preset === 'fm-modulation' || preset === 'hilbert-iq') {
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
    return { cfg, result: runSimulation(cfg), preset };
  }, [
    topic,
    waveform,
    frequencyHz,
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
      case 'lo-phase-error':
        return ['message', 'demodulated', 'transmitted'];
      case 'fm-modulation':
      case 'pm-modulation':
      case 'hilbert-iq':
        return ['transmitted', 'message', 'demodulated'];
      case 'awgn-snr':
      case 'scheme-snr-compare':
        return ['received', 'message', 'demodulated'];
      default:
        return ['message', 'fourierApprox'];
    }
  }, [simData.preset]);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="space-y-8">
      {/* 1. Introduction & Metadata */}
      <section
        id="section-intro"
        className={`scroll-mt-24 rounded-xl border bg-[#0b1120] p-6 sm:p-8 transition-all duration-500 ${
          highlightedSectionId === 'section-intro'
            ? 'border-cyan-400 ring-2 ring-cyan-400/50 bg-cyan-500/[0.04]'
            : 'border-slate-800'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2 moged-support text-slate-400">
            <span className="font-mono text-cyan-400">Lesson {topic.order}</span>
            <span aria-hidden="true">·</span>
            <span>About {topic.estimatedMinutes} min study</span>
          </div>

          <button
            type="button"
            onClick={onToggleComplete}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg border px-4 py-1.5 text-[14px] font-medium transition-colors cursor-pointer ${
              isCompleted
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-600'
            }`}
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>{isCompleted ? 'Completed' : 'Mark Lesson Complete'}</span>
          </button>
        </div>

        <h1 className="mt-3 moged-page-title text-white">
          {topic.title}
        </h1>
        <p className="mt-4 moged-lead text-slate-300">
          {topic.introduction}
        </p>

        {/* Objectives & Prerequisites */}
        <div className="mt-6 grid gap-5 border-t border-slate-800/80 pt-6 md:grid-cols-2">
          <div>
            <h2 className="moged-card-title text-white">What You Will Learn</h2>
            <ul className="mt-2.5 space-y-2 moged-support text-slate-300">
              {topic.objectives.map((obj) => (
                <li key={obj.id}>
                  <span className="font-mono text-cyan-400">{obj.code}</span> · {obj.statement}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="moged-card-title text-white">Before You Start</h2>
            <ul className="mt-2.5 space-y-2 moged-support text-slate-400">
              {topic.prerequisites.map((pre) => (
                <li key={pre}>• {pre}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* 2. Concept Explorer & Structured Six-Part Theory */}
      <section
        id="section-theory"
        className={`scroll-mt-24 rounded-xl border bg-[#0b1120] p-6 sm:p-8 transition-all duration-500 ${
          highlightedSectionId === 'section-theory'
            ? 'border-cyan-400 ring-2 ring-cyan-400/50 bg-cyan-500/[0.04]'
            : 'border-slate-800'
        }`}
      >
        <h2 className="moged-section-title text-white">Core Concepts &amp; Theory</h2>
        <div className="mt-4 space-y-4 moged-body text-slate-300">
          {topic.theoryParagraphs.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>

        <div className="mt-8 space-y-6">
          {topic.concepts.map((concept, cIdx) => {
            const isHighlighted = highlightedSectionId === concept.id;
            const linkedEquation = topic.equations[cIdx] ?? topic.equations[0];
            const linkedExample = topic.workedExamples[cIdx] ?? topic.workedExamples[0];
            const linkedApp = topic.practicalApplications[cIdx] ?? topic.practicalApplications[0];

            return (
              <div
                key={concept.id}
                id={concept.id}
                className={`scroll-mt-24 rounded-xl border p-5 sm:p-6 transition-all duration-500 space-y-5 ${
                  isHighlighted
                    ? 'border-cyan-400 bg-cyan-500/10 ring-2 ring-cyan-400/60'
                    : 'border-slate-800 bg-[#070b16]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
                  <h3 className="moged-subsection-title text-cyan-300">
                    {concept.title}
                  </h3>
                  {isHighlighted && (
                    <span className="rounded bg-cyan-500/20 px-2.5 py-1 font-mono text-[13px] font-semibold text-cyan-200">
                      Referenced Concept
                    </span>
                  )}
                </div>

                {/* 1. What is it? */}
                <div>
                  <div className="moged-support font-semibold text-cyan-400">
                    1. What is it?
                  </div>
                  <p className="mt-1 moged-body text-slate-100">{concept.summary}</p>
                </div>

                {/* 2. Why does it matter? & 3. How does it work? */}
                <div className="grid gap-5 md:grid-cols-2">
                  <div className="rounded-lg border border-slate-800/80 bg-[#0b1120] p-4">
                    <div className="moged-support font-semibold text-emerald-300">
                      2. Why does it matter?
                    </div>
                    <p className="mt-1.5 moged-body text-slate-300">{concept.whyItExists}</p>
                  </div>
                  <div className="rounded-lg border border-slate-800/80 bg-[#0b1120] p-4">
                    <div className="moged-support font-semibold text-sky-300">
                      3. How does it work?
                    </div>
                    <p className="mt-1.5 moged-body text-slate-300">{concept.howItWorks}</p>
                    {concept.keyTakeaways.length > 0 && (
                      <ul className="mt-3 space-y-1.5 border-t border-slate-800 pt-2.5 moged-support text-slate-300">
                        {concept.keyTakeaways.map((kt) => (
                          <li key={kt}>• {kt}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {/* 4. Mathematics */}
                {linkedEquation && (
                  <div className="rounded-lg border border-slate-800/80 bg-[#0b1120] p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="moged-support font-semibold text-cyan-300">
                        4. Mathematics — {linkedEquation.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => scrollToSection(linkedEquation.id)}
                        className="text-[14px] text-cyan-400 hover:text-cyan-300 hover:underline cursor-pointer"
                      >
                        See variables &amp; proof below
                      </button>
                    </div>
                    <div className="moged-math-box">
                      <MathFormula
                        latex={linkedEquation.latex}
                        displayMode
                        ariaLabel={`Equation for ${linkedEquation.name}`}
                      />
                    </div>
                    <p className="moged-support text-slate-300">
                      {linkedEquation.physicalInterpretation}
                    </p>
                  </div>
                )}

                {/* 5. Practical example & 6. Try it yourself */}
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-lg border border-slate-800/80 bg-[#0b1120] p-4 space-y-2">
                    <div className="moged-support font-semibold text-amber-300">
                      5. Practical example
                    </div>
                    {linkedApp ? (
                      <p className="moged-support text-slate-300">
                        <span className="font-semibold text-white">{linkedApp.system}:</span>{' '}
                        {linkedApp.role}
                      </p>
                    ) : linkedExample ? (
                      <p className="moged-support text-slate-300">
                        <span className="font-semibold text-white">{linkedExample.title}:</span>{' '}
                        {linkedExample.finalAnswer}
                      </p>
                    ) : null}
                    {linkedExample && (
                      <button
                        type="button"
                        onClick={() => scrollToSection('section-examples')}
                        className="inline-flex items-center gap-1 text-[14px] font-medium text-amber-300 hover:underline cursor-pointer"
                      >
                        <span>View full worked calculation</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  {topic.simulation && (
                    <div className="flex flex-col justify-between rounded-lg border border-cyan-500/30 bg-cyan-500/[0.04] p-4 space-y-3">
                      <div>
                        <div className="moged-support font-semibold text-cyan-300">
                          6. Try it yourself
                        </div>
                        <p className="mt-1 moged-support text-slate-300">
                          Test this concept live in the interactive simulation below.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => scrollToSection('topic-sim')}
                        className="inline-flex min-h-[40px] self-start items-center gap-2 rounded-lg bg-cyan-500/15 border border-cyan-500/40 px-4 py-2 text-[14px] font-semibold text-cyan-200 hover:bg-cyan-500 hover:text-slate-950 transition-colors cursor-pointer"
                      >
                        <FlaskConical className="h-4 w-4" aria-hidden="true" />
                        <span>Jump to Interactive Simulation</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Mathematical Equations & Derivations */}
      <section
        id="section-equations"
        className={`scroll-mt-24 rounded-xl border bg-[#0b1120] p-6 sm:p-8 transition-all duration-500 ${
          highlightedSectionId === 'section-equations'
            ? 'border-cyan-400 ring-2 ring-cyan-400/50 bg-cyan-500/[0.04]'
            : 'border-slate-800'
        }`}
      >
        <h2 className="moged-section-title text-white">
          Key Equations &amp; Step-by-Step Derivations
        </h2>
        <p className="mt-2 moged-support text-slate-400">
          Every formula below explains what each symbol stands for and its measurement unit.
        </p>

        <div className="mt-6 space-y-6">
          {topic.equations.map((eq) => {
            const isHighlighted = highlightedSectionId === eq.id;
            return (
              <div
                key={eq.id}
                id={eq.id}
                className={`scroll-mt-24 rounded-xl border p-5 transition-all duration-500 ${
                  isHighlighted
                    ? 'border-cyan-400 bg-cyan-500/10 ring-2 ring-cyan-400/60'
                    : 'border-slate-800 bg-[#070b16]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="moged-card-title text-white">{eq.name}</div>
                  {isHighlighted && (
                    <span className="rounded bg-cyan-500/20 px-2.5 py-1 font-mono text-[13px] font-semibold text-cyan-200">
                      Referenced Equation
                    </span>
                  )}
                </div>

                <div className="moged-math-box my-4">
                  <MathFormula latex={eq.latex} displayMode ariaLabel={eq.name} />
                </div>

                <p className="moged-body text-slate-200">
                  <span className="font-semibold text-cyan-300">What this means: </span>
                  {eq.physicalInterpretation}
                </p>

                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {eq.variables.map((v) => (
                    <div
                      key={v.symbol}
                      className="flex items-center justify-between gap-3 rounded-lg border border-slate-800/80 bg-[#0b1120] px-3.5 py-2.5 text-[15px]"
                    >
                      <span className="text-slate-200">
                        <MathFormula latex={v.symbol} className="text-cyan-200 font-semibold" /> — {v.meaning}
                      </span>
                      {v.unit && (
                        <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[13px] text-slate-300 shrink-0">
                          {v.unit}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {topic.derivations.length > 0 && (
          <div className="mt-8 border-t border-slate-800 pt-6">
            <h3 className="moged-subsection-title text-white">
              Step-by-Step Proof
            </h3>
            <div className="mt-4 space-y-4">
              {topic.derivations.map((step) => (
                <div key={step.stepNumber} className="rounded-xl border border-slate-800/80 bg-[#070b16] p-5">
                  <div className="text-[14px] font-mono font-semibold text-cyan-400">
                    Step {step.stepNumber} · {step.title}
                  </div>
                  <p className="mt-2 moged-body text-slate-300">{step.explanation}</p>
                  <div className="moged-math-box mt-3">
                    <MathFormula latex={step.latex} displayMode />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 4. Visual Explanation & Interactive Topic Simulation */}
      {topic.simulation && (
        <section
          id="topic-sim"
          className="scroll-mt-24 rounded-xl border border-slate-800 bg-[#0b1120] p-6 sm:p-8"
        >
          <div>
            <h2 className="moged-section-title text-white">
              Try It Yourself: {topic.simulation.title}
            </h2>
            <p className="mt-2 moged-body text-slate-300">{topic.visualExplanationNote}</p>
          </div>

          {/* Topic Parameter Controls */}
          <div className="mt-5 grid gap-4 rounded-xl border border-slate-800 bg-[#070b16] p-4 sm:grid-cols-3">
            <div className="space-y-1.5 rounded-lg border border-slate-800/75 bg-[#060913]/55 p-3">
              <label htmlFor="topic-waveform-select" className="block moged-control font-medium text-slate-200">
                Message Wave Shape
              </label>
              <select
                id="topic-waveform-select"
                value={waveform}
                onChange={(e) => setWaveform(e.target.value as WaveformType)}
                className="min-h-[42px] w-full rounded-md border border-slate-700 bg-[#0b1120] px-3 py-2 text-[15px] text-slate-100 cursor-pointer"
              >
                <option value="sine">Sine Wave</option>
                <option value="square">Square Wave</option>
                <option value="triangle">Triangle Wave</option>
                <option value="pulse">Rectangular Pulse</option>
              </select>
              <p className="moged-support text-slate-400">
                Choose the shape of the information signal m(t).
              </p>
            </div>

            <ParameterSlider
              label="Message Frequency (fm)"
              value={frequencyHz}
              displayValue={`${frequencyHz} Hz`}
              unit="Hz"
              min={16}
              max={96}
              step={8}
              defaultValue={topic.simulation?.defaultParams.frequencyHz ?? 40}
              description="How many times per second the message wave repeats."
              higherEffect="Packs more wave cycles into the screen and spreads sidebands further out."
              lowerEffect="Stretches the wave cycles wider and narrows bandwidth."
              onChange={setFrequencyHz}
            />

            {simData.preset === 'fourier-gibbs' || simData.preset === 'waveform-explorer' ? (
              <ParameterSlider
                label="Fourier Harmonics (N)"
                value={harmonicsCount}
                displayValue={`${harmonicsCount}`}
                min={1}
                max={35}
                step={1}
                defaultValue={topic.simulation?.defaultParams.harmonicsCount ?? 7}
                description="How many sine-wave building blocks are added together."
                higherEffect="Makes sharp corners cleaner, though square-wave overshoot stays near 9%."
                lowerEffect="Smooths out sharp edges into simpler curves."
                onChange={setHarmonicsCount}
              />
            ) : simData.preset === 'dsb-sc' ? (
              <div className="space-y-1.5 rounded-lg border border-slate-800/75 bg-[#060913]/55 p-3">
                <label htmlFor="topic-demod-select" className="block moged-control font-medium text-slate-200">
                  Receiver Detector Type
                </label>
                <select
                  id="topic-demod-select"
                  value={demodOverride}
                  onChange={(e) => setDemodOverride(e.target.value as 'envelope' | 'coherent')}
                  className="min-h-[42px] w-full rounded-md border border-slate-700 bg-[#0b1120] px-3 py-2 text-[15px] text-slate-100 cursor-pointer"
                >
                  <option value="coherent">Coherent LO (Clean Recovery)</option>
                  <option value="envelope">Envelope Detector (Distorted)</option>
                </select>
                <p className="moged-support text-slate-400">
                  DSB-SC needs a phase-locked coherent receiver because its wave flips sign.
                </p>
              </div>
            ) : simData.preset === 'ssb-usb' ? (
              <div className="space-y-1.5 rounded-lg border border-slate-800/75 bg-[#060913]/55 p-3">
                <label htmlFor="topic-ssb-select" className="block moged-control font-medium text-slate-200">
                  Sideband to Keep
                </label>
                <select
                  id="topic-ssb-select"
                  value={schemeOverride === 'ssb-lsb' ? 'ssb-lsb' : 'ssb-usb'}
                  onChange={(e) => setSchemeOverride(e.target.value as 'ssb-usb' | 'ssb-lsb')}
                  className="min-h-[42px] w-full rounded-md border border-slate-700 bg-[#0b1120] px-3 py-2 text-[15px] text-slate-100 cursor-pointer"
                >
                  <option value="ssb-usb">Upper Sideband (fc + fm)</option>
                  <option value="ssb-lsb">Lower Sideband (fc − fm)</option>
                </select>
                <p className="moged-support text-slate-400">
                  Watch the frequency plot switch between the upper and lower frequency side.
                </p>
              </div>
            ) : simData.preset === 'lo-phase-error' ? (
              <ParameterSlider
                label="Receiver Phase Error (Δφ)"
                value={loPhaseErrorDeg}
                displayValue={`${loPhaseErrorDeg}°`}
                unit="deg"
                min={0}
                max={90}
                step={5}
                defaultValue={topic.simulation?.defaultParams.localOscPhaseErrorDeg ?? 0}
                description="Angle mismatch between transmitter carrier and receiver oscillator."
                higherEffect="Shrinks recovered signal strength by cos(Δφ), reaching 0 at 90°."
                lowerEffect="Brings the recovered wave back to full size."
                onChange={setLoPhaseErrorDeg}
              />
            ) : simData.preset === 'scheme-snr-compare' ? (
              <div className="space-y-3 rounded-lg border border-slate-800/75 bg-[#060913]/55 p-3">
                <div>
                  <label htmlFor="topic-scheme-select" className="block moged-control font-medium text-slate-200">
                    Modulation Method
                  </label>
                  <select
                    id="topic-scheme-select"
                    value={schemeOverride}
                    onChange={(e) =>
                      setSchemeOverride(
                        e.target.value as 'am' | 'dsb-sc' | 'ssb-usb' | 'fm' | 'pm'
                      )
                    }
                    className="mt-1.5 min-h-[40px] w-full rounded-md border border-slate-700 bg-[#0b1120] px-2.5 py-1.5 text-[14px] text-slate-100 cursor-pointer"
                  >
                    <option value="am">Conventional AM</option>
                    <option value="dsb-sc">DSB-SC</option>
                    <option value="ssb-usb">SSB-USB</option>
                    <option value="fm">Wideband FM</option>
                    <option value="pm">Phase Mod (PM)</option>
                  </select>
                </div>
                <ParameterSlider
                  label="Channel SNR"
                  value={snrDb}
                  displayValue={`${snrDb} dB`}
                  unit="dB"
                  min={2}
                  max={30}
                  step={1}
                  compact
                  onChange={setSnrDb}
                />
              </div>
            ) : simData.preset === 'awgn-snr' ? (
              <ParameterSlider
                label="Channel SNR"
                value={snrDb}
                displayValue={`${snrDb} dB`}
                unit="dB"
                min={2}
                max={30}
                step={1}
                defaultValue={topic.simulation?.defaultParams.snrDb ?? 18}
                description="Signal-to-Noise Ratio: how strong the signal is compared to background noise."
                higherEffect="Makes the received signal much cleaner."
                lowerEffect="Adds heavy random static and raises output noise."
                onChange={setSnrDb}
              />
            ) : (
              <ParameterSlider
                label={
                  simData.preset === 'am-modulation'
                    ? 'AM Modulation Index (μ)'
                    : simData.preset === 'pm-modulation'
                    ? 'PM Phase Swing (kp·Am)'
                    : 'FM Modulation Index (β)'
                }
                value={modIndex}
                displayValue={modIndex.toFixed(2)}
                min={0.2}
                max={simData.preset === 'am-modulation' ? 1.6 : 5.0}
                step={0.1}
                defaultValue={topic.simulation?.defaultParams.modulationIndex ?? 0.8}
                description={
                  simData.preset === 'am-modulation'
                    ? 'Controls modulation depth. Keep at or below 1.0 to avoid over-modulation.'
                    : 'Controls how strongly the message swings the carrier frequency or phase.'
                }
                higherEffect="Creates wider sidebands and stronger modulation."
                lowerEffect="Keeps the signal narrower with milder modulation."
                onChange={setModIndex}
              />
            )}
          </div>

          {/* Live Plots */}
          <div className="mt-5 space-y-5">
            <OscilloscopePlot
              samples={simData.result.samples}
              visibleTraces={visibleTraces}
              heightClass="h-64"
              observationNote="Move your mouse across the wave to inspect exact voltage values at any millisecond."
            />
            <div className="grid gap-5 md:grid-cols-2">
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
                heightClass="h-56"
                observationNote="Tall spikes show where the signal's energy sits in frequency (Hz)."
              />
              <IQPhasorPlot
                trajectory={simData.result.iqTrajectory}
                heightClass="h-56"
                observationNote="Angle modulation stays on a steady circle, while amplitude modulation moves in and out."
              />
            </div>
          </div>

          {/* Real-time Numerical Readouts */}
          <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-slate-800 bg-[#070b16] p-4 sm:grid-cols-4">
            <div>
              <div className="moged-support text-slate-400">Transmitted Power</div>
              <div className="font-mono text-lg font-bold text-white tabular-nums">
                {simData.result.measurements.txPowerW.toFixed(3)} W
              </div>
            </div>
            <div>
              <div className="moged-support text-slate-400">Used Bandwidth</div>
              <div className="font-mono text-lg font-bold text-cyan-300 tabular-nums">
                {simData.result.measurements.carsonBandwidthHz.toFixed(0)} Hz
              </div>
            </div>
            <div>
              <div className="moged-support text-slate-400">Channel SNR</div>
              <div className="font-mono text-lg font-bold text-white tabular-nums">
                {simData.cfg.channel.awgnEnabled
                  ? `${simData.result.measurements.preDetectionSnrDb.toFixed(1)} dB`
                  : 'No Noise'}
              </div>
            </div>
            <div>
              <div className="moged-support text-slate-400">Recovered Quality (SINAD)</div>
              <div className="font-mono text-lg font-bold text-emerald-400 tabular-nums">
                {simData.result.measurements.outputSinadDb.toFixed(1)} dB
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 5. Practical Applications & Worked Examples */}
      <section id="section-examples" className="scroll-mt-24 grid gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-[#0b1120] p-6">
          <h2 className="moged-subsection-title text-white">Real-World Uses</h2>
          <div className="mt-4 space-y-3">
            {topic.practicalApplications.map((app) => (
              <div key={app.system} className="rounded-lg border border-slate-800 bg-[#070b16] p-4">
                <div className="moged-control font-semibold text-cyan-300">{app.system}</div>
                <p className="mt-1.5 moged-support text-slate-300">{app.role}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0b1120] p-6">
          <h2 className="moged-subsection-title text-white">Worked Numerical Examples</h2>
          <div className="mt-4 space-y-4">
            {topic.workedExamples.map((ex) => (
              <div key={ex.id} className="rounded-lg border border-slate-800 bg-[#070b16] p-4">
                <div className="moged-control font-semibold text-white">{ex.title}</div>
                <p className="mt-1.5 moged-support text-slate-300">{ex.problemStatement}</p>
                <div className="mt-3 space-y-2.5">
                  {ex.steps.map((s) => (
                    <div key={s.label} className="moged-support text-slate-300">
                      <span className="font-semibold text-cyan-300">{s.label}:</span> {s.explanation}
                      {s.mathLatex && (
                        <div className="moged-math-box mt-2">
                          <MathFormula latex={s.mathLatex} displayMode />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                <div className="mt-3 border-t border-slate-800 pt-2.5 moged-control font-semibold text-emerald-400">
                  Answer: {ex.finalAnswer}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Engineering Trade-off Lab Comparison for Topic */}
      {topicComparisons.length > 0 && (
        <section className="space-y-4">
          {topicComparisons.length > 1 && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-[#0b1120] p-3">
              <span className="px-2 moged-support font-medium text-slate-400">
                Compare Methods:
              </span>
              {topicComparisons.map((cmp, idx) => (
                <button
                  key={cmp.id}
                  type="button"
                  onClick={() => setActiveCmpIndex(idx)}
                  className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-[14px] font-medium transition-colors cursor-pointer ${
                    activeCmpIndex === idx
                      ? 'bg-cyan-500/15 text-cyan-300'
                      : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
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

      {/* 7. Common Misconceptions & Practice Exercises */}
      <section className="grid gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-[#0b1120] p-6">
          <h2 className="moged-subsection-title text-white">Common Mistakes to Avoid</h2>
          <div className="mt-4 space-y-4">
            {topic.misconceptions.map((m) => (
              <div key={m.id} className="rounded-lg border border-slate-800 bg-[#070b16] p-4 space-y-2">
                <div className="moged-support text-amber-300 font-semibold">Common Myth: {m.myth}</div>
                <div className="moged-support text-slate-200">
                  <span className="font-semibold text-emerald-300">What really happens:</span> {m.reality}
                </div>
                <div className="moged-support text-slate-400">
                  <span className="font-semibold text-slate-300">Why it matters:</span> {m.engineeringConsequence}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div id="section-exercises" className="scroll-mt-24 rounded-xl border border-slate-800 bg-[#0b1120] p-6">
          <h2 className="moged-subsection-title text-white">Practice Exercises</h2>
          <div className="mt-4 space-y-4">
            {topic.exercises.map((exe) => {
              const revealed = Boolean(revealedHints[exe.id]);
              const isHighlighted = highlightedSectionId === exe.id;
              return (
                <div
                  key={exe.id}
                  id={exe.id}
                  className={`scroll-mt-24 rounded-lg border p-4 transition-all duration-500 ${
                    isHighlighted
                      ? 'border-cyan-400 bg-cyan-500/10 ring-2 ring-cyan-400/60'
                      : 'border-slate-800 bg-[#070b16]'
                  }`}
                >
                  <p className="moged-body text-slate-200">{exe.prompt}</p>
                  <button
                    type="button"
                    onClick={() =>
                      setRevealedHints((prev) => ({ ...prev, [exe.id]: !prev[exe.id] }))
                    }
                    className="mt-3 inline-flex min-h-[38px] items-center gap-1.5 moged-control text-cyan-400 hover:text-cyan-300 cursor-pointer"
                  >
                    <Lightbulb className="h-4 w-4" aria-hidden="true" />
                    <span>{revealed ? 'Hide Hint & Answer' : 'Show Hint & Answer'}</span>
                  </button>
                  {revealed && (
                    <div className="mt-3 space-y-2 border-t border-slate-800 pt-3 moged-support text-slate-300">
                      <div>
                        <span className="font-semibold text-slate-200">Hint:</span> {exe.hint}
                      </div>
                      <div className="text-emerald-300">
                        <span className="font-semibold">Solution:</span> {exe.solutionSummary}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 8. Knowledge Check */}
      {topic.knowledgeCheck.length > 0 && (
        <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-6 sm:p-8">
          <div className="flex items-center gap-2.5">
            <HelpCircle className="h-5 w-5 text-cyan-400" aria-hidden="true" />
            <h2 className="moged-subsection-title text-white">Quick Knowledge Check</h2>
          </div>

          <div className="mt-4 space-y-6">
            {topic.knowledgeCheck.map((q) => {
              const selectedIdx = quizSelection[q.id];
              const answered = selectedIdx !== undefined;
              const isCorrect = selectedIdx === q.correctIndex;

              return (
                <div key={q.id} className="rounded-lg border border-slate-800 bg-[#070b16] p-5">
                  <p className="moged-lead font-medium text-white">{q.prompt}</p>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {q.options.map((opt, idx) => {
                      const isPicked = selectedIdx === idx;
                      let btnStyle =
                        'border-slate-800 bg-[#0b1120] text-slate-200 hover:border-slate-600';
                      if (answered) {
                        if (idx === q.correctIndex) {
                          btnStyle = 'border-emerald-500/60 bg-emerald-500/10 text-emerald-200';
                        } else if (isPicked) {
                          btnStyle = 'border-rose-500/60 bg-rose-500/10 text-rose-200';
                        }
                      }

                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() =>
                            setQuizSelection((prev) => ({ ...prev, [q.id]: idx }))
                          }
                          className={`min-h-[44px] rounded-lg border px-4 py-3 text-left text-[15px] font-medium transition-colors cursor-pointer ${btnStyle}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {answered && (
                    <div
                      className={`mt-4 moged-support ${
                        isCorrect ? 'text-emerald-300' : 'text-amber-300'
                      }`}
                    >
                      <span className="font-semibold">{isCorrect ? 'Correct: ' : 'Check this idea: '}</span>
                      {q.explanation}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 9. Summary & References */}
      <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-6">
        <h2 className="moged-subsection-title text-white">Lesson Summary &amp; Textbooks</h2>
        <ul className="mt-3 space-y-2 moged-body text-slate-300">
          {topic.summary.map((s) => (
            <li key={s}>• {s}</li>
          ))}
        </ul>
        <div className="mt-4 border-t border-slate-800 pt-3 moged-support text-slate-400">
          Further Reading:{' '}
          {topic.references.map((r) => `${r.title} (${r.authorOrSource})`).join(' · ')}
        </div>
      </section>
    </div>
  );
}
