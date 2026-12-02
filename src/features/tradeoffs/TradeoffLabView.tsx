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
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-10">
      {/* Top Hero / Philosophy Header */}
      <header className="rounded-xl border border-slate-800 bg-[#0b1120] p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <div className="flex items-center gap-2 text-xs font-medium text-cyan-400">
              <Scale className="h-4 w-4" aria-hidden="true" />
              <span>Engineering Trade-off Lab · Compare. Experiment. Analyze. Decide.</span>
            </div>
            <h1 className="mt-2 font-display text-3xl font-bold text-white sm:text-4xl">
              Evaluate Competing Communication Architectures
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
              There is rarely a universally best engineering solution. Optimal design depends on spectral masks, transmitter power budgets, receiver synchronization cost, and channel SNR. Experiment side by side under identical conditions and justify your decisions quantitatively.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4 border-t border-slate-800 pt-4 text-xs lg:border-t-0 lg:pt-0 lg:text-right">
            <div>
              <div className="font-mono text-xl font-bold text-white tabular-nums">
                {allTradeoffs.length}
              </div>
              <div className="text-slate-400">Active Modules</div>
            </div>
            <div>
              <div className="font-mono text-xl font-bold text-cyan-300 tabular-nums">A–E</div>
              <div className="text-slate-400">Real-Media Labs</div>
            </div>
            <div>
              <div className="font-mono text-xl font-bold text-slate-300 tabular-nums">Ch 5–7</div>
              <div className="text-slate-400">Planned Roadmap</div>
            </div>
          </div>
        </div>

        {/* Workspace Mode Switcher + Chapter Filters */}
        <div className="mt-6 flex flex-col gap-4 border-t border-slate-800 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div
            className="inline-flex rounded-lg border border-slate-800 bg-[#070b16] p-1 self-start"
            role="group"
            aria-label="Trade-off Lab workspace mode"
          >
            <button
              type="button"
              onClick={() => setLabMode('curriculum')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                labMode === 'curriculum'
                  ? 'bg-cyan-500/15 text-cyan-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Scale className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Architecture &amp; DSP Trade-offs ({allTradeoffs.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setLabMode('real-media')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                labMode === 'real-media'
                  ? 'bg-cyan-500/15 text-cyan-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Music className="h-3.5 w-3.5" aria-hidden="true" />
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
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-cyan-500/60 bg-cyan-500/10 text-cyan-300'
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
            <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-[#0b1120] p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-xs text-slate-300">
                No audio or video file is currently loaded. Upload a recording or clip in the Real-World Media Lab to run Experiments A–E directly on your media.
              </div>
              <button
                type="button"
                onClick={() => onNavigate('media-lab')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 cursor-pointer shrink-0 self-start"
              >
                <span>Upload in Media Lab</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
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
        <aside className="min-w-0 lg:col-span-4 space-y-3" aria-label="Trade-off comparison selector">
          <div className="rounded-xl border border-slate-800 bg-[#0b1120] p-4 space-y-2">
            <div className="px-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Select Comparison ({filteredTradeoffs.length})
            </div>
            <div className="space-y-1.5">
              {filteredTradeoffs.map((cmp) => {
                const ch = chapters.find((c) => c.id === cmp.chapterId);
                const selected = activeComparison?.id === cmp.id;
                return (
                  <button
                    key={cmp.id}
                    type="button"
                    onClick={() => setActiveId(cmp.id)}
                    className={`w-full rounded-lg border px-3.5 py-3 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-cyan-500/60 bg-cyan-500/10 text-white'
                        : 'border-slate-800/80 bg-[#070b16] text-slate-300 hover:border-slate-700 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-cyan-400">
                      <span>Chapter {ch?.number ?? '—'}</span>
                      <span className="text-slate-400">
                        {cmp.interactiveComparison.enabled ? 'Interactive Sim' : 'Analytical'}
                      </span>
                    </div>
                    <div className="mt-1 text-xs font-semibold leading-snug">{cmp.title}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {activeChapter && (
            <div className="rounded-xl border border-slate-800 bg-[#0b1120] p-4 text-xs">
              <div className="text-slate-400">Related Curriculum Chapter</div>
              <div className="mt-1 font-display text-sm font-semibold text-white">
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
                className="mt-3 inline-flex items-center gap-1.5 font-medium text-cyan-400 hover:text-cyan-300 cursor-pointer"
              >
                <span>Study Underlying Theory</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </aside>

        <div className="min-w-0 lg:col-span-8">
          {activeComparison && <TradeoffComparisonModule comparison={activeComparison} />}
        </div>
      </div>
      )}

      {/* Expandable Chapters 5-7 Trade-off Roadmap */}
      <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-6 sm:p-8">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
          <Layers className="h-4 w-4 text-cyan-400" aria-hidden="true" />
          <span>Expandable Registry Architecture</span>
        </div>
        <h2 className="mt-1 font-display text-xl font-bold text-white">
          Planned Trade-off Modules (Chapters 5–7)
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          The Trade-off Lab registry extends modularly alongside upcoming Digital Communications chapters.
        </p>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {FUTURE_TRADEOFF_ROADMAP.map((item) => (
            <div
              key={item.chapterId}
              className="rounded-lg border border-slate-800 bg-[#070b16] p-4"
            >
              <div className="font-mono text-xs text-cyan-400">Chapter {item.chapterNumber}</div>
              <div className="mt-1 font-display text-sm font-semibold text-white">
                {item.title}
              </div>
              <ul className="mt-3 space-y-1.5 text-xs text-slate-400">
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
