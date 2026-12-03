import { useMemo, useState } from 'react';
import { ArrowRight, BookOpen } from 'lucide-react';
import type { AppRoute } from '../../components/layout/Navbar';
import {
  getAllChapters,
  getAllSubjects,
} from '../../content/registry/curriculumRegistry';
import type { ContentStatus } from '../../types/curriculum';

interface ChaptersDirectoryProps {
  onNavigate: (route: AppRoute, options?: { chapterId?: string; topicId?: string }) => void;
  completedTopicIds: string[];
}

export function ChaptersDirectory({
  onNavigate,
  completedTopicIds,
}: ChaptersDirectoryProps) {
  const [filter, setFilter] = useState<'all' | ContentStatus>('all');
  const subjects = useMemo(() => getAllSubjects(), []);
  const chapters = useMemo(() => {
    const all = getAllChapters();
    if (filter === 'all') return all;
    return all.filter((c) => c.status === filter);
  }, [filter]);

  return (
    <div className="moged-container py-10 sm:py-12">
      {/* Subject Header */}
      {subjects.map((subj) => (
        <div
          key={subj.id}
          className="rounded-2xl border border-slate-800 bg-[#0b1120] p-6 sm:p-8 lg:p-10"
        >
          <div className="flex flex-wrap items-center gap-2.5 text-sm text-slate-300">
            <span className="font-mono font-semibold text-cyan-400">{subj.code}</span>
            <span aria-hidden="true">·</span>
            <span>{subj.department}</span>
            <span aria-hidden="true">·</span>
            <span>{subj.chapterIds.length} Chapters</span>
          </div>
          <h1 className="mt-2 font-display text-[30px] sm:text-[38px] lg:text-[42px] font-bold tracking-tight text-white leading-[1.12]">
            {subj.title}
          </h1>
          <p className="mt-3.5 max-w-4xl text-base sm:text-[18px] leading-[1.7] text-slate-300">
            {subj.description}
          </p>
        </div>
      ))}

      {/* Filter Bar */}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
        <h2 className="font-display text-2xl sm:text-[28px] font-semibold text-white">
          Curriculum Modules
        </h2>
        <div className="inline-flex items-center gap-1 rounded-xl bg-slate-900 p-1.5">
          {[
            { id: 'all', label: 'All' },
            { id: 'published', label: 'Published' },
            { id: 'planned', label: 'Planned' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id as 'all' | ContentStatus)}
              className={`min-h-[38px] rounded-lg px-4 py-1.5 text-sm sm:text-[15px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === tab.id
                  ? 'bg-cyan-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Chapters List */}
      <div className="mt-6 space-y-6">
        {chapters.map((chapter) => {
          const isPublished = chapter.status === 'published';
          const completedInChapter = chapter.topics.filter((t) =>
            completedTopicIds.includes(t.id)
          ).length;

          return (
            <article
              key={chapter.id}
              className="rounded-2xl border border-slate-800 bg-[#0b1120] p-6 sm:p-8 transition-colors hover:border-slate-700"
            >
              <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0 flex-1 max-w-5xl">
                  <div className="flex flex-wrap items-center gap-2.5 text-sm text-slate-300">
                    <span className="font-mono font-semibold text-cyan-400">
                      Chapter {chapter.number}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={isPublished ? 'text-emerald-400 font-medium' : 'text-amber-300 font-medium'}>
                      {isPublished ? 'Published' : 'Planned'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{chapter.difficulty}</span>
                    <span aria-hidden="true">·</span>
                    <span>v{chapter.version}</span>
                    {chapter.topics.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-slate-300">
                          {completedInChapter}/{chapter.topics.length} completed
                        </span>
                      </>
                    )}
                  </div>

                  <h3 className="mt-2 font-display text-2xl sm:text-[28px] font-bold text-white">
                    {chapter.title}
                  </h3>
                  <p className="mt-1.5 text-[15px] sm:text-base text-slate-400">{chapter.subtitle}</p>
                  <p className="mt-3 max-w-4xl text-[15px] sm:text-[17px] leading-[1.68] text-slate-300">
                    {chapter.description}
                  </p>

                  {/* Topics quick links */}
                  <div className="mt-5 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                    {chapter.topicTitles.map((title, idx) => {
                      const topicObj = chapter.topics[idx];
                      return (
                        <div
                          key={title}
                          className="flex items-start gap-2.5 text-sm sm:text-[15px] text-slate-200"
                        >
                          <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" aria-hidden="true" />
                          {topicObj ? (
                            <button
                              type="button"
                              onClick={() =>
                                onNavigate('chapter-detail', {
                                  chapterId: chapter.id,
                                  topicId: topicObj.id,
                                })
                              }
                              className="text-left leading-snug hover:text-cyan-300 hover:underline cursor-pointer"
                            >
                              {idx + 1}. {title}
                            </button>
                          ) : (
                            <span className="leading-snug text-slate-400">
                              {idx + 1}. {title}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-start gap-3 lg:items-end">
                  <button
                    type="button"
                    onClick={() => onNavigate('chapter-detail', { chapterId: chapter.id })}
                    className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg px-5 py-2.5 text-[15px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isPublished
                        ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                        : 'border border-slate-700 bg-slate-900 text-slate-100 hover:border-slate-600'
                    }`}
                  >
                    <span>{isPublished ? 'Open Chapter' : 'View Planned Syllabus'}</span>
                    <ArrowRight className="h-4.5 w-4.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
