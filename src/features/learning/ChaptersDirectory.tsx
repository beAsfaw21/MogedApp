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
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      {/* Subject Header */}
      {subjects.map((subj) => (
        <div
          key={subj.id}
          className="rounded-xl border border-slate-800 bg-[#0b1120] p-6 sm:p-8"
        >
          <div className="flex flex-wrap items-center gap-2 moged-support text-slate-400">
            <span className="font-mono text-cyan-400">{subj.code}</span>
            <span aria-hidden="true">·</span>
            <span>{subj.department}</span>
            <span aria-hidden="true">·</span>
            <span>{subj.chapterIds.length} Chapters</span>
          </div>
          <h1 className="mt-2 moged-page-title text-white">
            {subj.title}
          </h1>
          <p className="mt-3 max-w-3xl moged-lead text-slate-300">
            {subj.description}
          </p>
        </div>
      ))}

      {/* Filter Bar */}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
        <h2 className="moged-section-title text-white">
          Course Chapters
        </h2>
        <div className="inline-flex items-center gap-1 rounded-lg bg-slate-900 p-1">
          {[
            { id: 'all', label: 'All Chapters' },
            { id: 'published', label: 'Available Now' },
            { id: 'planned', label: 'Planned' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id as 'all' | ContentStatus)}
              className={`min-h-[38px] rounded-md px-3.5 py-1.5 text-[14px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
      <div className="mt-6 space-y-5">
        {chapters.map((chapter) => {
          const isPublished = chapter.status === 'published';
          const completedInChapter = chapter.topics.filter((t) =>
            completedTopicIds.includes(t.id)
          ).length;

          return (
            <article
              key={chapter.id}
              className="rounded-xl border border-slate-800 bg-[#0b1120] p-6 transition-colors hover:border-slate-700"
            >
              <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                <div className="max-w-3xl">
                  <div className="flex flex-wrap items-center gap-2 moged-support text-slate-400">
                    <span className="font-mono font-semibold text-cyan-400">
                      Chapter {chapter.number}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={isPublished ? 'text-emerald-400' : 'text-amber-300'}>
                      {isPublished ? 'Available' : 'Planned'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{chapter.difficulty} level</span>
                    {chapter.topics.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {completedInChapter} of {chapter.topics.length} topics done
                        </span>
                      </>
                    )}
                  </div>

                  <h3 className="mt-2 moged-subsection-title text-white">
                    {chapter.title}
                  </h3>
                  <p className="mt-1 moged-support text-slate-400">{chapter.subtitle}</p>
                  <p className="mt-3 moged-body text-slate-300">
                    {chapter.description}
                  </p>

                  {/* Topics quick links */}
                  <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
                    {chapter.topicTitles.map((title, idx) => {
                      const topicObj = chapter.topics[idx];
                      return (
                        <div
                          key={title}
                          className="flex items-center gap-2 moged-support text-slate-300"
                        >
                          <BookOpen className="h-4 w-4 shrink-0 text-cyan-400" aria-hidden="true" />
                          {topicObj ? (
                            <button
                              type="button"
                              onClick={() =>
                                onNavigate('chapter-detail', {
                                  chapterId: chapter.id,
                                  topicId: topicObj.id,
                                })
                              }
                              className="text-left hover:text-cyan-300 hover:underline cursor-pointer"
                            >
                              {idx + 1}. {title}
                            </button>
                          ) : (
                            <span className="text-slate-400">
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
                    className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg px-5 py-2.5 moged-control font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      isPublished
                        ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                        : 'border border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-600'
                    }`}
                  >
                    <span>{isPublished ? 'Open Chapter' : 'View Planned Topics'}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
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
