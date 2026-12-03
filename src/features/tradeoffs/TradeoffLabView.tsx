import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Layers, Music, Scale } from 'lucide-react';
import type { AppRoute } from '../../components/layout/Navbar';
import { RealMediaTradeoffPanel } from '../../components/media/RealMediaTradeoffPanel';
import { TradeoffComparisonModule } from '../../components/tradeoffs/TradeoffComparisonModule';
import { getAllChapters } from '../../content/registry/curriculumRegistry';
import {
  FUTURE_TRADEOFF_ROADMAP,
  getAllTradeoffs,
  getTradeoffById,
} from '../../content/tradeoffs/tradeoffRegistry';
import type { SharedUploadedMediaState } from '../media-lab/MediaLabView';

interface TradeoffLabViewProps {
  initialTradeoffId?: string;
  sharedMedia?: SharedUploadedMediaState;
  onNavigate: (route: AppRoute, options?: { chapterId?: string; topicId?: string }) => void;
}

const CHAPTER_FILTERS = [
  { id: 'all', label: 'All Chapters' },
  { id: 'dc-ch1', label: 'Ch 1 · Signals' },
  { id: 'dc-ch2', label: 'Ch 2 · Amplitude Mod' },
  { id: 'dc-ch3', label: 'Ch 3 · Angle Mod' },
  { id: 'dc-ch4', label: 'Ch 4 · AWGN & SNR' },
];

export function TradeoffLabView({
  initialTradeoffId,
  sharedMedia,
  onNavigate,
}: TradeoffLabViewProps) {
  const allTradeoffs = useMemo(() => getAllTradeoffs(), []);
  const chapters = useMemo(() => getAllChapters(), []);
  const [labMode, setLabMode] = useState<'curriculum' | 'real-media'>('curriculum');

  const [chapterFilter, setChapterFilter] = useState<string>(() => {
    if (initialTradeoffId) {
      const target = getTradeoffById(initialTradeoffId);
      if (target) return target.chapterId;
    }
    return 'all';
  });

  const [activeId, setActiveId] = useState<string>(
    () => initialTradeoffId || allTradeoffs[0]?.id || ''
  );

  useEffect(() => {
    if (initialTradeoffId) {
      const target = getTradeoffById(initialTradeoffId);
      if (target) {
        setLabMode('curriculum');
        setChapterFilter('all');
        setActiveId(target.id);
      }
    }
  }, [initialTradeoffId]);

  const filteredTradeoffs = useMemo(() => {
    if (chapterFilter === 'all') return allTradeoffs;
    return allTradeoffs.filter((item) => item.chapterId === chapterFilter);
  }, [allTradeoffs, chapterFilter]);

  useEffect(() => {
    if (
      filteredTradeoffs.length > 0 &&
      !filteredTradeoffs.some((item) => item.id === activeId)
    ) {
      setActiveId(filteredTradeoffs[0].id);
    }
  }, [filteredTradeoffs, activeId]);

  const activeComparison = useMemo(
    () =>
      filteredTradeoffs.find((item) => item.id === activeId) ??
      filteredTradeoffs[0] ??
      allTradeoffs[0],
    [filteredTradeoffs, activeId, allTradeoffs]
  );

  const activeChapter = useMemo(
    () => chapters.find((ch) => ch.id === activeComparison?.chapterId),
    [chapters, activeComparison]
  );

  const hasSharedMedia = Boolean(sharedMedia?.audioAsset || sharedMedia?.videoAsset);

  return (
    <main className="moged-container py-8 sm:py-10 space-y-10">
      {/* Top Hero / Philosophy Header */}
      <header className="rounded-xl border border-slate-800 bg-[#0b1120] p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-4xl">
            <div className="flex items-center gap-2 text-sm font-medium text-cyan-400">
              <Scale className="h-4 w-4" aria-hidden="true" />
              <span>Engineering Trade-off Lab · Compare. Experiment. Analyze. Decide.</span>
            </div>
            <h1 className="mt-2 font-display text-[30px] sm:text-[38px] lg:text-[42px] leading-tight font-bold text-white">
              Evaluate Competing Communication Architectures
            </h1>
            <p className="mt-3 text-base sm:text-[18px] leading-[1.7] text-slate-300">
              There is rarely a universally best engineering solution. Optimal design depends on spectral masks, transmitter power budgets, receiver synchronization cost, and channel SNR. Experiment side by side under identical conditions and justify your decisions quantitatively.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-6 border-t border-slate-800 pt-4 text-sm lg:border-t-0 lg:pt-0 lg:text-right shrink-0">
            <div>
              <div className="font-mono text-2xl font-bold text-white tabular-nums">
                {allTradeoffs.length}
              </div>
              <div className="text-slate-400">Active Modules</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-bold text-cyan-300 tabular-nums">A–E</div>
              <div className="text-slate-400">Real-Media Labs</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-bold text-slate-300 tabular-nums">Ch 5–7</div>
              <div className="text-slate-400">Planned Roadmap</div>
            </div>
          </div>
        </div>

        {/* Workspace Mode Switcher + Chapter Filters */}
        <div className="mt-6 flex flex-col gap-4 border-t border-slate-800 pt-5 xl:flex-row xl:items-center xl:justify-between">
          <div
            className="inline-flex flex-wrap rounded-lg border border-slate-800 bg-[#070b16] p-1.5 self-start gap-1"
            role="group"
            aria-label="Trade-off Lab workspace mode"
          >
            <button
              type="button"
              onClick={() => setLabMode('curriculum')}
              className={`inline-flex min-h-[42px] items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                labMode === 'curriculum'
                  ? 'bg-cyan-500/15 text-cyan-300 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Scale className="h-4 w-4" aria-hidden="true" />
              <span>Architecture &amp; DSP Trade-offs ({allTradeoffs.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setLabMode('real-media')}
              className={`inline-flex min-h-[42px] items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                labMode === 'real-media'
                  ? 'bg-cyan-500/15 text-cyan-300 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Music className="h-4 w-4" aria-hidden="true" />
              <span>Real-Media Experiments (A–E)</span>
            </button>
          </div>

          {labMode === 'curriculum' && (
            <div
              className="flex flex-wrap items-center gap-2"
              role="group"
              aria-label="Filter trade-off comparisons by chapter"
            >
              {CHAPTER_FILTERS.map((flt) => {
                const count =
                  flt.id === 'all'
                    ? allTradeoffs.length
                    : allTradeoffs.filter((item) => item.chapterId === flt.id).length;
                const active = chapterFilter === flt.id;
                return (
                  <button
                    key={flt.id}
                    type="button"
                    onClick={() => setChapterFilter(flt.id)}
                    className={`min-h-[42px] rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-cyan-500/60 bg-cyan-500/10 text-cyan-300 font-semibold'
                        : 'border-slate-800 bg-[#070b16] text-slate-300 hover:border-slate-700 hover:text-white'
                    }`}
                  >
                    {flt.label} ({count})
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </header>

      {labMode === 'real-media' ? (
        <div className="space-y-4">
          {!hasSharedMedia && (
            <div className="flex flex-col gap-4 rounded-xl border border-slate-800 bg-[#0b1120] p-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-sm sm:text-base leading-relaxed text-slate-300">
                No audio or video file is currently loaded. Upload a recording or clip in the Real-World Media Lab to run Experiments A–E directly on your media.
              </div>
              <button
                type="button"
                onClick={() => onNavigate('media-lab')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400 cursor-pointer whitespace-nowrap shrink-0 self-start"
              >
                <span>Upload in Media Lab</span>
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
      <div className="grid gap-8 lg:grid-cols-12">
        <aside className="min-w-0 lg:col-span-4 xl:col-span-3 space-y-4" aria-label="Trade-off comparison selector">
          <div className="rounded-xl border border-slate-800 bg-[#0b1120] p-5 space-y-3">
            <div className="px-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Select Comparison ({filteredTradeoffs.length})
            </div>
            <div className="space-y-2">
              {filteredTradeoffs.map((cmp) => {
                const ch = chapters.find((c) => c.id === cmp.chapterId);
                const selected = activeComparison?.id === cmp.id;
                return (
                  <button
                    key={cmp.id}
                    type="button"
                    onClick={() => setActiveId(cmp.id)}
                    className={`min-h-[48px] w-full rounded-lg border px-4 py-3 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-cyan-500/60 bg-cyan-500/10 text-white'
                        : 'border-slate-800/80 bg-[#070b16] text-slate-300 hover:border-slate-700 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-mono text-cyan-400">
                      <span>Chapter {ch?.number ?? '—'}</span>
                      <span className="text-slate-400">
                        {cmp.interactiveComparison.enabled ? 'Interactive Sim' : 'Analytical'}
                      </span>
                    </div>
                    <div className="mt-1.5 text-sm font-semibold leading-snug">{cmp.title}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {activeChapter && (
            <div className="rounded-xl border border-slate-800 bg-[#0b1120] p-5 text-sm">
              <div className="text-slate-400">Related Curriculum Chapter</div>
              <div className="mt-1.5 font-display text-base font-semibold text-white">
                Chapter {activeChapter.number}: {activeChapter.title}
              </div>
              <button
                type="button"
                onClick={() =>
                  onNavigate('chapter-detail', {
                    chapterId: activeChapter.id,
                    topicId: activeComparison?.topicIds[0],
                  })
                }
                className="mt-3 inline-flex min-h-[36px] items-center gap-1.5 font-medium text-cyan-400 hover:text-cyan-300 cursor-pointer"
              >
                <span>Study Underlying Theory</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </aside>

        <div className="min-w-0 lg:col-span-8 xl:col-span-9">
          {activeComparison && <TradeoffComparisonModule comparison={activeComparison} />}
        </div>
      </div>
      )}

      {/* Expandable Chapters 5-7 Trade-off Roadmap */}
      <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-6 sm:p-8">
        <div className="flex items-center gap-2 text-sm font-medium text-slate-400">
          <Layers className="h-4 w-4 text-cyan-400" aria-hidden="true" />
          <span>Expandable Registry Architecture</span>
        </div>
        <h2 className="mt-1.5 font-display text-2xl sm:text-[28px] font-bold text-white">
          Planned Trade-off Modules (Chapters 5–7)
        </h2>
        <p className="mt-1.5 text-sm sm:text-base text-slate-300">
          The Trade-off Lab registry extends modularly alongside upcoming Digital Communications chapters.
        </p>

        <div className="mt-5 grid gap-5 md:grid-cols-3">
          {FUTURE_TRADEOFF_ROADMAP.map((item) => (
            <div
              key={item.chapterId}
              className="rounded-lg border border-slate-800 bg-[#070b16] p-5"
            >
              <div className="font-mono text-sm text-cyan-400">Chapter {item.chapterNumber}</div>
              <div className="mt-1.5 font-display text-base sm:text-lg font-semibold text-white">
                {item.title}
              </div>
              <ul className="mt-3 space-y-2 text-sm text-slate-300">
                {item.plannedComparisons.map((p) => (
                  <li key={p}>• {p}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
