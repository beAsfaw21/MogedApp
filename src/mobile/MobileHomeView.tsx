import { useMemo } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Library,
  Scale,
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
  completedTopicIds,
}: MobileHomeViewProps) {
  const chapters = useMemo(() => getAllChapters(), []);
  const publishedChapters = useMemo(
    () => chapters.filter((c) => c.status === 'published'),
    [chapters]
  );

  const { totalTopics, completedCount, resumeChapterId, resumeTopicId } =
    useMemo(() => {
      const allTopics = publishedChapters.flatMap((c) => c.topics);
      const completed = allTopics.filter((t) => completedTopicIds.includes(t.id)).length;
      const nextIncomplete =
        allTopics.find((t) => !completedTopicIds.includes(t.id)) ?? allTopics[0];
      return {
        totalTopics: allTopics.length,
        completedCount: completed,
        resumeChapterId: nextIncomplete?.chapterId ?? 'dc-ch1',
        resumeTopicId: nextIncomplete?.id,
      };
    }, [publishedChapters, completedTopicIds]);

  const progressPct =
    totalTopics > 0 ? Math.round((completedCount / totalTopics) * 100) : 0;

  return (
    <div className="space-y-4">
      {/* Compact Welcome & Learning CTA */}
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

        <h1 className="mt-2.5 font-display text-[25px] font-bold leading-[1.18] tracking-tight text-white">
          Signal &amp; Modulation Studio
        </h1>
        <p className="mt-1 text-[15px] leading-snug text-slate-300">
          Experiment with live waveforms, explore core theory, and verify equations.
        </p>

        <button
          type="button"
          onClick={() =>
            onNavigate('chapter-detail', {
              chapterId: resumeChapterId,
              topicId: resumeTopicId,
            })
          }
          className="mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-base font-semibold text-slate-950 transition-colors hover:bg-cyan-400 cursor-pointer"
        >
          <BookOpen className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
          <span>{completedCount > 0 ? 'Continue Learning' : 'Start Learning'}</span>
          <ArrowRight className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
        </button>
      </section>

      {/* Non-duplicate Quick Launch Shortcuts */}
      <section aria-label="Quick shortcuts">
        <h2 className="mb-2.5 px-0.5 font-display text-[19px] font-bold leading-snug text-white">
          Quick Launch
        </h2>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('resources')}
            className="flex min-h-[78px] flex-col justify-between rounded-xl border border-slate-800 bg-[#0b1120] p-3 text-left transition-colors hover:border-cyan-500/50 active:border-cyan-400 cursor-pointer min-w-0"
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-300">
                <Library className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <ArrowUpRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </div>
            <div className="mt-2 min-w-0">
              <div className="text-[16px] font-semibold leading-snug text-white">
                Reference Library
              </div>
              <div className="mt-0.5 text-xs leading-snug text-slate-300">
                Textbooks &amp; Guides
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('tradeoffs')}
            className="flex min-h-[78px] flex-col justify-between rounded-xl border border-slate-800 bg-[#0b1120] p-3 text-left transition-colors hover:border-cyan-500/50 active:border-cyan-400 cursor-pointer min-w-0"
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-300">
                <Scale className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <ArrowUpRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </div>
            <div className="mt-2 min-w-0">
              <div className="text-[16px] font-semibold leading-snug text-white">
                Trade-off Lab
              </div>
              <div className="mt-0.5 text-xs leading-snug text-slate-300">
                Compare AM &amp; FM
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('assessments')}
            className="col-span-2 flex min-h-[56px] items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0b1120] px-3.5 py-2.5 text-left transition-colors hover:border-cyan-500/50 active:border-cyan-400 cursor-pointer min-w-0"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-300">
                <ClipboardCheck className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="text-[16px] font-semibold leading-snug text-white">
                  Chapter Quizzes
                </div>
                <div className="text-xs leading-snug text-slate-300">
                  Test concepts &amp; numerical problems
                </div>
              </div>
            </div>
            <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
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
