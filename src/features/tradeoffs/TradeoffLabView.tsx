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
  { id: 'dc-ch4', label: 'Ch 4 · Noise & SNR' },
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
            <div className="flex items-center gap-2 moged-support font-medium text-cyan-400">
              <Scale className="h-4 w-4" aria-hidden="true" />
              <span>Engineering Trade-off Lab · Compare Methods Side by Side</span>
            </div>
            <h1 className="mt-2 moged-page-title text-white">
              Compare Communication Methods &amp; Design Choices
            </h1>
            <p className="mt-3 moged-lead text-slate-300">
              No single modulation method wins in every situation. Each choice balances radio bandwidth, transmitter power, receiver cost, and background noise. Test competing methods side by side under the same conditions to see why engineers choose one over another.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4 border-t border-slate-800 pt-4 moged-support lg:border-t-0 lg:pt-0 lg:text-right">
            <div>
              <div className="font-mono text-xl font-bold text-white tabular-nums">
                {allTradeoffs.length}
              </div>
              <div className="text-slate-400">Comparisons</div>
            </div>
            <div>
              <div className="font-mono text-xl font-bold text-cyan-300 tabular-nums">A–E</div>
              <div className="text-slate-400">Media Labs</div>
            </div>
            <div>
              <div className="font-mono text-xl font-bold text-slate-300 tabular-nums">Ch 5–7</div>
              <div className="text-slate-400">Coming Next</div>
            </div>
          </div>
        </div>

        {/* Workspace Mode Switcher + Chapter Filters */}
        <div className="mt-6 flex flex-col gap-4 border-t border-slate-800 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div
            className="inline-flex flex-wrap rounded-lg border border-slate-800 bg-[#070b16] p-1 self-start"
            role="group"
            aria-label="Trade-off Lab workspace mode"
          >
            <button
              type="button"
              onClick={() => setLabMode('curriculum')}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-md px-4 py-2 text-[14px] font-medium transition-colors cursor-pointer ${
                labMode === 'curriculum'
                  ? 'bg-cyan-500/15 text-cyan-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Scale className="h-4 w-4" aria-hidden="true" />
              <span>Course Comparisons ({allTradeoffs.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setLabMode('real-media')}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-md px-4 py-2 text-[14px] font-medium transition-colors cursor-pointer ${
                labMode === 'real-media'
                  ? 'bg-cyan-500/15 text-cyan-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Music className="h-4 w-4" aria-hidden="true" />
              <span>Real Audio &amp; Video Tests (A–E)</span>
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
                    className={`min-h-[38px] rounded-lg border px-3.5 py-1.5 text-[14px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
              <div className="moged-body text-slate-300">
                No audio or video clip is loaded yet. Upload a short recording or video in the Media Lab to run Experiments A–E on your own file.
              </div>
              <button
                type="button"
                onClick={() => onNavigate('media-lab')}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 moged-control font-semibold text-slate-950 hover:bg-cyan-400 cursor-pointer shrink-0 self-start"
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
        <aside className="min-w-0 lg:col-span-4 space-y-4" aria-label="Trade-off comparison selector">
          <div className="rounded-xl border border-slate-800 bg-[#0b1120] p-4 space-y-2.5">
            <div className="px-1 moged-support font-semibold text-slate-300">
              Choose Comparison ({filteredTradeoffs.length})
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
                    className={`w-full rounded-lg border px-4 py-3 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-cyan-500/60 bg-cyan-500/10 text-white'
                        : 'border-slate-800/80 bg-[#070b16] text-slate-300 hover:border-slate-700 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[13px] font-mono text-cyan-400">
                      <span>Chapter {ch?.number ?? '—'}</span>
                      <span className="text-slate-400">
                        {cmp.interactiveComparison.enabled ? 'Interactive Sim' : 'Theory View'}
                      </span>
                    </div>
                    <div className="mt-1 text-[15px] font-semibold leading-snug">{cmp.title}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {activeChapter && (
            <div className="rounded-xl border border-slate-800 bg-[#0b1120] p-4 moged-support">
              <div className="text-slate-400">Related Lesson Chapter</div>
              <div className="mt-1 moged-card-title text-white">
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
                className="mt-3 inline-flex min-h-[38px] items-center gap-1.5 moged-control font-medium text-cyan-400 hover:text-cyan-300 cursor-pointer"
              >
                <span>Open Matching Lesson</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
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
        <div className="flex items-center gap-2 moged-support font-medium text-slate-400">
          <Layers className="h-4 w-4 text-cyan-400" aria-hidden="true" />
          <span>Upcoming Curriculum Topics</span>
        </div>
        <h2 className="mt-1 moged-subsection-title text-white">
          Planned Comparisons (Chapters 5–7)
        </h2>
        <p className="mt-1 moged-support text-slate-400">
          More side-by-side comparisons will be added here as Chapters 5 to 7 are released.
        </p>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {FUTURE_TRADEOFF_ROADMAP.map((item) => (
            <div
              key={item.chapterId}
              className="rounded-lg border border-slate-800 bg-[#070b16] p-4"
            >
              <div className="font-mono text-[14px] text-cyan-400">Chapter {item.chapterNumber}</div>
              <div className="mt-1 moged-card-title text-white">
                {item.title}
              </div>
              <ul className="mt-3 space-y-1.5 moged-support text-slate-400">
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
