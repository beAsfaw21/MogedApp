import { useMemo } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Compass,
  Music,
  Sigma,
  SlidersHorizontal,
} from 'lucide-react';
import { getAllChapters } from '../content/registry/curriculumRegistry';
import type { NavigateFn } from '../content/resourceNavigation';

interface MobileHomeViewProps {
  onNavigate: NavigateFn;
  recentTopicTitle?: string;
  completedTopicIds: string[];
}

export function MobileHomeView({
  onNavigate,
  recentTopicTitle,
  completedTopicIds,
}: MobileHomeViewProps) {
  const chapters = useMemo(() => getAllChapters(), []);
  const publishedChapters = useMemo(
    () => chapters.filter((c) => c.status === 'published'),
    [chapters]
  );

  const { totalTopics, completedCount, resumeChapterId, resumeTopicId, resumeTitle } =
    useMemo(() => {
      const allTopics = publishedChapters.flatMap((c) => c.topics);
      const completed = allTopics.filter((t) => completedTopicIds.includes(t.id)).length;

      if (recentTopicTitle) {
        const matched = allTopics.find((t) => t.title === recentTopicTitle);
        if (matched) {
          return {
            totalTopics: allTopics.length,
            completedCount: completed,
            resumeChapterId: matched.chapterId,
            resumeTopicId: matched.id,
            resumeTitle: matched.title,
          };
        }
      }

      const nextIncomplete =
        allTopics.find((t) => !completedTopicIds.includes(t.id)) ?? allTopics[0];
      return {
        totalTopics: allTopics.length,
        completedCount: completed,
        resumeChapterId: nextIncomplete?.chapterId ?? 'dc-ch1',
        resumeTopicId: nextIncomplete?.id,
        resumeTitle: nextIncomplete?.title ?? 'Start Chapter 1',
      };
    }, [publishedChapters, completedTopicIds, recentTopicTitle]);

  const progressPct =
    totalTopics > 0 ? Math.round((completedCount / totalTopics) * 100) : 0;

  return (
    <div className="space-y-4">
      {/* Compact Welcome & Continue Learning Card */}
      <section className="rounded-2xl border border-slate-800 bg-[#0b1120] p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="font-mono font-semibold text-cyan-400">
            Communications Studio
          </span>
          <span className="font-mono text-slate-300 tabular-nums">
            {completedCount}/{totalTopics} · {progressPct}%
          </span>
        </div>

        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-cyan-400 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <h1 className="mt-2.5 font-display text-[26px] font-bold leading-[1.18] tracking-tight text-white">
          Signal &amp; Modulation Studio
        </h1>
        <p className="mt-1 text-base leading-snug text-slate-300">
          Study core theory, run live waveforms, and inspect real communication links.
        </p>

        {/* Full-wrap Continue / Recently Viewed Lesson */}
        <div className="mt-3 rounded-xl border border-slate-800 bg-[#070b16] px-3 py-2.5">
          <div className="text-sm font-medium text-slate-400">
            {recentTopicTitle ? 'Recently Viewed' : 'Up Next'}
          </div>
          <div className="mt-0.5 text-[17px] font-semibold leading-snug text-white break-words">
            {resumeTitle}
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            onNavigate('chapter-detail', {
              chapterId: resumeChapterId,
              topicId: resumeTopicId,
            })
          }
          className="mt-2.5 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-base font-semibold text-slate-950 transition-colors hover:bg-cyan-400 cursor-pointer"
        >
          <BookOpen className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
          <span>{recentTopicTitle ? 'Continue Learning' : 'Start Learning'}</span>
          <ArrowRight className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
        </button>
      </section>

      {/* 1-Tap Quick Launch Grid */}
      <section aria-label="Quick shortcuts">
        <h2 className="mb-2.5 px-0.5 font-display text-[20px] font-bold leading-snug text-white">
          Quick Launch
        </h2>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('laboratory')}
            className="flex min-h-[82px] flex-col justify-between rounded-xl border border-slate-800 bg-[#0b1120] p-3 text-left transition-colors hover:border-cyan-500/50 active:border-cyan-400 cursor-pointer min-w-0"
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-300">
                <SlidersHorizontal className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <ArrowUpRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </div>
            <div className="mt-2 min-w-0">
              <div className="text-[17px] font-semibold leading-snug text-white">
                Signal Lab
              </div>
              <div className="mt-0.5 text-sm leading-snug text-slate-300">
                Waveforms &amp; FFT
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('applications')}
            className="flex min-h-[82px] flex-col justify-between rounded-xl border border-slate-800 bg-[#0b1120] p-3 text-left transition-colors hover:border-cyan-500/50 active:border-cyan-400 cursor-pointer min-w-0"
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-300">
                <Compass className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <ArrowUpRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </div>
            <div className="mt-2 min-w-0">
              <div className="text-[17px] font-semibold leading-snug text-white">
                Applications
              </div>
              <div className="mt-0.5 text-sm leading-snug text-slate-300">
                6 Real Systems
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('media-lab')}
            className="flex min-h-[82px] flex-col justify-between rounded-xl border border-slate-800 bg-[#0b1120] p-3 text-left transition-colors hover:border-cyan-500/50 active:border-cyan-400 cursor-pointer min-w-0"
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-300">
                <Music className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <ArrowUpRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </div>
            <div className="mt-2 min-w-0">
              <div className="text-[17px] font-semibold leading-snug text-white">
                Media Lab
              </div>
              <div className="mt-0.5 text-sm leading-snug text-slate-300">
                Audio &amp; Video DSP
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('resources')}
            className="flex min-h-[82px] flex-col justify-between rounded-xl border border-slate-800 bg-[#0b1120] p-3 text-left transition-colors hover:border-cyan-500/50 active:border-cyan-400 cursor-pointer min-w-0"
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-300">
                <Sigma className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <ArrowUpRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </div>
            <div className="mt-2 min-w-0">
              <div className="text-[17px] font-semibold leading-snug text-white">
                Equations
              </div>
              <div className="mt-0.5 text-sm leading-snug text-slate-300">
                Formulas &amp; Books
              </div>
            </div>
          </button>
        </div>
      </section>

      {/* Published Chapters Compact List */}
      <section aria-label="Course chapters">
        <div className="mb-2.5 flex items-center justify-between gap-2 px-0.5">
          <h2 className="font-display text-[20px] font-bold leading-snug text-white">
            Course Chapters
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('chapters')}
            className="inline-flex min-h-[44px] items-center px-1 text-[15px] font-semibold text-cyan-300 hover:text-cyan-200 cursor-pointer"
          >
            View All ({chapters.length})
          </button>
        </div>

        <div className="space-y-2.5">
          {publishedChapters.map((ch) => {
            const doneCount = ch.topics.filter((t) =>
              completedTopicIds.includes(t.id)
            ).length;
            const allDone = ch.topics.length > 0 && doneCount === ch.topics.length;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => onNavigate('chapter-detail', { chapterId: ch.id })}
                className="flex min-h-[64px] w-full items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0b1120] px-3.5 py-3 text-left transition-colors hover:border-cyan-500/50 cursor-pointer"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-sm font-mono text-cyan-400">
                    <span>Chapter {ch.number}</span>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span className="text-slate-300 tabular-nums">
                      {doneCount}/{ch.topics.length} done
                    </span>
                  </div>
                  <div className="mt-0.5 text-[17px] font-semibold leading-snug text-white break-words">
                    {ch.title}
                  </div>
                </div>
                {allDone ? (
                  <CheckCircle2
                    className="h-5 w-5 shrink-0 text-emerald-400"
                    aria-hidden="true"
                  />
                ) : (
                  <ArrowRight
                    className="h-4.5 w-4.5 shrink-0 text-slate-400"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
