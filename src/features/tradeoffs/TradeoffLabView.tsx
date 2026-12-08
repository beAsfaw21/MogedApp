import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, Layers, Music, Scale } from 'lucide-react';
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
  const [mobileRoadmapOpen, setMobileRoadmapOpen] = useState(false);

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
    <div className="moged-container py-5 sm:py-8 lg:py-10 space-y-5 sm:space-y-10">
      {/* Top Hero / Philosophy Header */}
      <header className="rounded-2xl border ml-feature-band p-4 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 sm:gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-4xl min-w-0">
            <div className="ml-kicker flex items-center gap-2">
              <Scale className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Engineering Trade-off Lab · Compare. Experiment. Decide.</span>
            </div>
            <h1 className="ml-h1 mt-2">
              Evaluate Competing Communication Architectures
            </h1>
            <p className="ml-body mt-2.5 sm:mt-3 max-w-[65ch]">
              There is rarely a universally best engineering solution. Optimal design depends on spectral masks, transmitter power budgets, receiver synchronization cost, and channel SNR. Experiment side by side under identical conditions and justify your decisions quantitatively.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:gap-3 border-t border-[var(--ml-border)] pt-3.5 sm:pt-4 text-sm lg:border-t-0 lg:pt-0 shrink-0">
            <div className="ml-metric-tile !bg-[var(--ml-bg-surface)] !py-2.5 !px-3">
              <div className="font-mono text-lg sm:text-xl font-bold text-[var(--ml-text-primary)] tabular-nums">
                {allTradeoffs.length}
              </div>
              <div className="font-mono text-[10px] sm:text-[11px] uppercase tracking-wider text-[var(--ml-text-muted)]">
                Modules
              </div>
            </div>
            <div className="ml-metric-tile !bg-[var(--ml-bg-surface)] !py-2.5 !px-3">
              <div className="font-mono text-lg sm:text-xl font-bold text-[var(--ml-accent-text)] tabular-nums">
                A–E
              </div>
              <div className="font-mono text-[10px] sm:text-[11px] uppercase tracking-wider text-[var(--ml-text-muted)]">
                Media Labs
              </div>
            </div>
            <div className="ml-metric-tile !bg-[var(--ml-bg-surface)] !py-2.5 !px-3">
              <div className="font-mono text-lg sm:text-xl font-bold text-[var(--ml-indigo-text)] tabular-nums">
                Ch 5–7
              </div>
              <div className="font-mono text-[10px] sm:text-[11px] uppercase tracking-wider text-[var(--ml-text-muted)]">
                Roadmap
              </div>
            </div>
          </div>
        </div>

        {/* Workspace Mode Switcher + Chapter Filters */}
        <div className="mt-4 sm:mt-6 flex flex-col gap-3 sm:gap-4 border-t border-[var(--ml-border)] pt-4 sm:pt-5 xl:flex-row xl:items-center xl:justify-between">
          <div
            className="ml-segmented overflow-x-auto no-scrollbar max-w-full sm:inline-flex sm:flex-wrap sm:self-start"
            role="group"
            aria-label="Trade-off Lab workspace mode"
          >
            <button
              type="button"
              aria-pressed={labMode === 'curriculum'}
              data-active={labMode === 'curriculum'}
              onClick={() => setLabMode('curriculum')}
              className="ml-segmented-tab min-h-[44px] sm:min-h-[38px] shrink-0"
            >
              <Scale className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Architecture &amp; DSP Trade-offs ({allTradeoffs.length})</span>
            </button>
            <button
              type="button"
              aria-pressed={labMode === 'real-media'}
              data-active={labMode === 'real-media'}
              onClick={() => setLabMode('real-media')}
              className="ml-segmented-tab min-h-[44px] sm:min-h-[38px] shrink-0"
            >
              <Music className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Real-Media Experiments (A–E)</span>
            </button>
          </div>

          {labMode === 'curriculum' && (
            <div
              className="flex flex-nowrap items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar max-w-full pb-1 sm:pb-0 sm:overflow-visible sm:flex-wrap"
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
                    aria-pressed={active}
                    data-active={active}
                    onClick={() => setChapterFilter(flt.id)}
                    className="ml-chip min-h-[44px] sm:min-h-[38px] shrink-0"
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
        <div key="real-media" className="ml-tab-panel space-y-4">
          {!hasSharedMedia && (
            <div className="flex flex-col gap-3.5 sm:gap-4 rounded-2xl border ml-card p-4 sm:p-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="ml-body-sm">
                No audio or video file is currently loaded. Upload a recording or clip in the Real-World Media Lab to run Experiments A–E directly on your media.
              </div>
              <button
                type="button"
                onClick={() => onNavigate('media-lab')}
                className="ml-btn-primary min-h-[44px] w-full sm:w-auto rounded-xl px-5 py-2.5 text-sm whitespace-nowrap shrink-0 sm:self-start"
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
      <div key="curriculum" className="ml-tab-panel grid gap-5 lg:gap-8 lg:grid-cols-12">
        <aside className="min-w-0 lg:col-span-4 xl:col-span-3 lg:sticky lg:top-24 lg:self-start space-y-3 sm:space-y-4" aria-label="Trade-off comparison selector">
          <div className="rounded-2xl border ml-card p-4 sm:p-5 space-y-2.5 sm:space-y-3">
            <div className="ml-kicker px-1 border-b border-[var(--ml-border-subtle)] pb-2">
              Select Comparison ({filteredTradeoffs.length})
            </div>
            <div className="flex overflow-x-auto no-scrollbar snap-x snap-mandatory gap-2.5 pb-1 lg:flex-col lg:overflow-visible lg:space-y-2 lg:gap-0 lg:pb-0">
              {filteredTradeoffs.map((cmp) => {
                const ch = chapters.find((c) => c.id === cmp.chapterId);
                const selected = activeComparison?.id === cmp.id;
                return (
                  <button
                    key={cmp.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setActiveId(cmp.id)}
                    className={`shrink-0 w-[235px] sm:w-[260px] lg:w-full snap-start min-h-[48px] rounded-xl border px-3.5 py-2.5 sm:px-4 sm:py-3 text-left transition-all cursor-pointer ${
                      selected
                        ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)] ring-1 ring-[var(--ml-accent)]/30 text-[var(--ml-text-primary)]'
                        : 'ml-panel ml-card-interactive text-[var(--ml-text-body)] hover:text-[var(--ml-text-primary)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-mono text-[var(--ml-accent-text)]">
                      <span>Chapter {ch?.number ?? '—'}</span>
                      <span className="text-[var(--ml-text-muted)]">
                        {cmp.interactiveComparison.enabled ? 'Interactive Sim' : 'Analytical'}
                      </span>
                    </div>
                    <div className="mt-1 sm:mt-1.5 text-sm font-semibold leading-snug line-clamp-2 lg:line-clamp-none">
                      {cmp.title}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {activeChapter && (
            <div className="rounded-2xl border ml-card p-4 sm:p-5 text-sm">
              <div className="ml-kicker">Related Curriculum Chapter</div>
              <div className="ml-h3 mt-1.5">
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
                className="ml-btn-quiet mt-2.5 !px-0 text-[var(--ml-accent-text)] hover:underline"
              >
                <span>Study Underlying Theory</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </aside>

        <div className="min-w-0 lg:col-span-8 xl:col-span-9">
          {activeComparison && (
            <div key={activeComparison.id} className="ml-tab-panel">
              <TradeoffComparisonModule comparison={activeComparison} />
            </div>
          )}
        </div>
      </div>
      )}

      {/* Expandable Chapters 5-7 Trade-off Roadmap */}
      <section className="rounded-2xl border ml-card p-4 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="ml-kicker flex items-center gap-2 !text-[var(--ml-indigo-text)]">
              <Layers className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Expandable Registry Architecture</span>
            </div>
            <h2 className="ml-h2 mt-1.5">
              Planned Trade-off Modules (Chapters 5–7)
            </h2>
            <p className="ml-body-sm mt-1.5">
              The Trade-off Lab registry extends modularly alongside upcoming Digital Communications chapters.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setMobileRoadmapOpen((v) => !v)}
            aria-expanded={mobileRoadmapOpen}
            className="ml-btn-secondary flex md:hidden w-full !justify-between text-[var(--ml-accent-text)]"
          >
            <span>{mobileRoadmapOpen ? 'Hide Chapters 5–7 Roadmap' : 'View Chapters 5–7 Roadmap (3)'}</span>
            {mobileRoadmapOpen ? (
              <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
          </button>
        </div>

        <div className={mobileRoadmapOpen ? 'ml-reveal mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3' : 'hidden md:grid mt-5 gap-5 md:grid-cols-2 lg:grid-cols-3'}>
          {FUTURE_TRADEOFF_ROADMAP.map((item) => (
            <div
              key={item.chapterId}
              className="rounded-xl border ml-panel p-4 sm:p-5 min-w-0"
            >
              <div className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--ml-indigo-text)]">
                Chapter {item.chapterNumber}
              </div>
              <div className="ml-h3 mt-1.5">
                {item.title}
              </div>
              <ul className="mt-2.5 sm:mt-3 space-y-1.5 sm:space-y-2 text-sm text-[var(--ml-text-body)]">
                {item.plannedComparisons.map((p) => (
                  <li key={p}>• {p}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
