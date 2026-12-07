import { useMemo } from 'react';
import {
  ArrowRight,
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

  const { totalTopics, completedCount, resumeChapterId, resumeTopicId, resumeLabel } =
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
            resumeLabel: `Resume · ${matched.title}`,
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
        resumeLabel: nextIncomplete
          ? `Up Next · ${nextIncomplete.title}`
          : 'Start Chapter 1',
      };
    }, [publishedChapters, completedTopicIds, recentTopicTitle]);

  const progressPct =
    totalTopics > 0 ? Math.round((completedCount / totalTopics) * 100) : 0;

  return (
    <div className="space-y-5">
      {/* Compact Welcome & Continue Learning Card */}
      <section className="rounded-2xl border border-slate-800 bg-[#0b1120] p-4">
        <div className="flex items-center justify-between gap-2 text-xs font-mono text-cyan-400">
          <span>Communications Lab</span>
          <span className="text-slate-400 tabular-nums">
            {completedCount}/{totalTopics} topics ({progressPct}%)
          </span>
        </div>

        <h1 className="mt-1.5 font-display text-[22px] font-bold leading-snug text-white">
          Interactive Signal &amp; Modulation Studio
        </h1>
        <p className="mt-1 text-sm leading-relaxed text-slate-300">
          Learn theory, test live waveforms, and explore real communication links.
        </p>

        {/* Progress Bar */}
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-cyan-400 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="mt-3.5 rounded-xl border border-slate-800 bg-[#070b16] p-3">
          <div className="text-xs font-medium text-slate-400">
            {recentTopicTitle ? 'Recently Viewed' : 'Recommended Next Lesson'}
          </div>
          <div className="mt-0.5 text-sm font-semibold text-white line-clamp-1">
            {resumeLabel}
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
          className="mt-3 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400 cursor-pointer"
        >
          <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{recentTopicTitle ? 'Continue Lesson' : 'Start Learning'}</span>
          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>
      </section>

      {/* 1-Tap Quick Launch Grid */}
      <section aria-label="Quick shortcuts">
        <h2 className="mb-2.5 px-0.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
          Quick Launch
        </h2>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('laboratory')}
            className="flex min-h-[68px] flex-col justify-between rounded-xl border border-slate-800 bg-[#0b1120] p-3.5 text-left hover:border-cyan-500/50 cursor-pointer"
          >
            <SlidersHorizontal className="h-4.5 w-4.5 text-cyan-400" aria-hidden="true" />
            <div className="mt-2">
              <div className="text-sm font-semibold text-white">Signal Lab</div>
              <div className="text-[11px] text-slate-400">Waveforms &amp; FFT</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('applications')}
            className="flex min-h-[68px] flex-col justify-between rounded-xl border border-slate-800 bg-[#0b1120] p-3.5 text-left hover:border-cyan-500/50 cursor-pointer"
          >
            <Compass className="h-4.5 w-4.5 text-cyan-400" aria-hidden="true" />
            <div className="mt-2">
              <div className="text-sm font-semibold text-white">Applications</div>
              <div className="text-[11px] text-slate-400">6 Real Systems</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('media-lab')}
            className="flex min-h-[68px] flex-col justify-between rounded-xl border border-slate-800 bg-[#0b1120] p-3.5 text-left hover:border-cyan-500/50 cursor-pointer"
          >
            <Music className="h-4.5 w-4.5 text-cyan-400" aria-hidden="true" />
            <div className="mt-2">
              <div className="text-sm font-semibold text-white">Media Lab</div>
              <div className="text-[11px] text-slate-400">Audio &amp; Video DSP</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('resources')}
            className="flex min-h-[68px] flex-col justify-between rounded-xl border border-slate-800 bg-[#0b1120] p-3.5 text-left hover:border-cyan-500/50 cursor-pointer"
          >
            <Sigma className="h-4.5 w-4.5 text-cyan-400" aria-hidden="true" />
            <div className="mt-2">
              <div className="text-sm font-semibold text-white">Equation Sheet</div>
              <div className="text-[11px] text-slate-400">Formulas &amp; Books</div>
            </div>
          </button>
        </div>
      </section>

      {/* Published Chapters Compact List */}
      <section aria-label="Course chapters">
        <div className="mb-2.5 flex items-center justify-between px-0.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Course Chapters
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('chapters')}
            className="min-h-[36px] px-1 text-xs font-semibold text-cyan-400 hover:text-cyan-300 cursor-pointer"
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
                className="flex min-h-[60px] w-full items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0b1120] px-3.5 py-3 text-left transition-colors hover:border-cyan-500/50 cursor-pointer"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-[11px] font-mono text-cyan-400">
                    <span>Chapter {ch.number}</span>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span className="text-slate-400 tabular-nums">
                      {doneCount}/{ch.topics.length} done
                    </span>
                  </div>
                  <div className="mt-0.5 text-sm font-semibold text-white truncate">
                    {ch.title}
                  </div>
                </div>
                {allDone ? (
                  <CheckCircle2
                    className="h-4.5 w-4.5 shrink-0 text-emerald-400"
                    aria-hidden="true"
                  />
                ) : (
                  <ArrowRight
                    className="h-4 w-4 shrink-0 text-slate-400"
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
