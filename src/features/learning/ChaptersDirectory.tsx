import { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, ChevronDown, ChevronUp } from 'lucide-react';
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
  const [expandedTopicsByChapter, setExpandedTopicsByChapter] = useState<
    Record<string, boolean>
  >({});

  const subjects = useMemo(() => getAllSubjects(), []);
  const chapters = useMemo(() => {
    const all = getAllChapters();
    if (filter === 'all') return all;
    return all.filter((c) => c.status === filter);
  }, [filter]);

  const toggleChapterTopics = (chapterId: string) => {
    setExpandedTopicsByChapter((prev) => ({
      ...prev,
      [chapterId]: !prev[chapterId],
    }));
  };

  return (
    <div className="moged-container py-5 sm:py-10 lg:py-12">
      {/* Subject Header */}
      {subjects.map((subj) => (
        <div
          key={subj.id}
          className="rounded-2xl border border-slate-200 bg-white shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] p-4 sm:p-8 lg:p-10"
        >
          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            <span className="font-mono font-semibold text-cyan-700 dark:text-cyan-400">{subj.code}</span>
            <span aria-hidden="true">·</span>
            <span>{subj.department}</span>
            <span aria-hidden="true">·</span>
            <span>{subj.chapterIds.length} Chapters</span>
          </div>
          <h1 className="mt-1.5 sm:mt-2 font-display text-[24px] sm:text-[38px] lg:text-[42px] font-bold tracking-tight text-slate-900 dark:text-white leading-[1.12]">
            {subj.title}
          </h1>
          <p className="mt-2 sm:mt-3.5 max-w-4xl text-sm sm:text-[18px] leading-[1.6] sm:leading-[1.7] text-slate-700 dark:text-slate-300">
            {subj.description}
          </p>
        </div>
      ))}

      {/* Filter Bar */}
      <div className="mt-5 sm:mt-8 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
        <h2 className="font-display text-xl sm:text-[28px] font-semibold text-slate-900 dark:text-white">
          Curriculum Modules
        </h2>
        <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 dark:border-transparent dark:bg-slate-900 p-1 sm:p-1.5 overflow-x-auto no-scrollbar max-w-full">
          {[
            { id: 'all', label: 'All' },
            { id: 'published', label: 'Published' },
            { id: 'planned', label: 'Planned' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id as 'all' | ContentStatus)}
              className={`min-h-[44px] sm:min-h-[40px] rounded-lg px-3.5 sm:px-4 py-1.5 text-xs sm:text-[15px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === tab.id
                  ? 'bg-cyan-700 text-white dark:bg-cyan-500 dark:text-slate-950 font-semibold'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Chapters List */}
      <div className="mt-4 sm:mt-6 space-y-4 sm:space-y-6">
        {chapters.map((chapter) => {
          const isPublished = chapter.status === 'published';
          const completedInChapter = chapter.topics.filter((t) =>
            completedTopicIds.includes(t.id)
          ).length;
          const isTopicsExpanded = Boolean(expandedTopicsByChapter[chapter.id]);
          const hasExtraTopics = chapter.topicTitles.length > 2;

          return (
            <article
              key={chapter.id}
              className="rounded-2xl border border-slate-200 bg-white shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] p-4 sm:p-8 transition-colors hover:border-slate-300 dark:hover:border-slate-700"
            >
              <div className="flex flex-col gap-4 sm:gap-6 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0 flex-1 max-w-5xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                    <span className="font-mono font-semibold text-cyan-700 dark:text-cyan-400">
                      Chapter {chapter.number}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={isPublished ? 'text-emerald-700 dark:text-emerald-400 font-medium' : 'text-amber-700 dark:text-amber-300 font-medium'}>
                      {isPublished ? 'Published' : 'Planned'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{chapter.difficulty}</span>
                    <span className="hidden sm:inline" aria-hidden="true">·</span>
                    <span className="hidden sm:inline">v{chapter.version}</span>
                    {chapter.topics.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          {completedInChapter}/{chapter.topics.length} done
                        </span>
                      </>
                    )}
                  </div>

                  <h3 className="mt-1.5 sm:mt-2 font-display text-xl sm:text-[28px] font-bold text-slate-900 dark:text-white leading-snug">
                    {chapter.title}
                  </h3>
                  <p className="mt-1 sm:mt-1.5 text-xs sm:text-base text-slate-500 dark:text-slate-400">{chapter.subtitle}</p>
                  <p className="mt-2 sm:mt-3 max-w-4xl text-sm sm:text-[17px] leading-[1.6] sm:leading-[1.68] text-slate-700 dark:text-slate-300">
                    {chapter.description}
                  </p>

                  {/* Topics quick links: show top 2 on < sm unless expanded; always show all on sm+ */}
                  <div className="mt-3.5 sm:mt-5 grid gap-2 sm:gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                    {chapter.topicTitles.map((title, idx) => {
                      const topicObj = chapter.topics[idx];
                      const hiddenOnMobile = !isTopicsExpanded && idx >= 2;
                      return (
                        <div
                          key={title}
                          className={`${hiddenOnMobile ? 'hidden sm:flex' : 'flex'} items-center sm:items-start gap-2 text-xs sm:text-[15px] text-slate-800 dark:text-slate-200`}
                        >
                          <BookOpen className="mt-0.5 h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-cyan-700 dark:text-cyan-400" aria-hidden="true" />
                          {topicObj ? (
                            <button
                              type="button"
                              onClick={() =>
                                onNavigate('chapter-detail', {
                                  chapterId: chapter.id,
                                  topicId: topicObj.id,
                                })
                              }
                              className="inline-flex min-h-[44px] sm:min-h-0 items-center py-1 sm:py-0 text-left leading-snug hover:text-cyan-700 dark:hover:text-cyan-300 hover:underline cursor-pointer"
                            >
                              {idx + 1}. {title}
                            </button>
                          ) : (
                            <span className="leading-snug text-slate-500 dark:text-slate-400">
                              {idx + 1}. {title}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {hasExtraTopics && (
                    <button
                      type="button"
                      onClick={() => toggleChapterTopics(chapter.id)}
                      aria-expanded={isTopicsExpanded}
                      className="mt-1.5 sm:hidden inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-cyan-700 hover:text-cyan-800 dark:text-cyan-400 dark:hover:text-cyan-300 cursor-pointer"
                    >
                      <span>
                        {isTopicsExpanded
                          ? 'Show fewer topics'
                          : `Show all ${chapter.topicTitles.length} topics`}
                      </span>
                      {isTopicsExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                  )}
                </div>

                <div className="flex shrink-0 flex-col items-stretch sm:items-start gap-3 lg:items-end">
                  <button
                    type="button"
                    onClick={() => onNavigate('chapter-detail', { chapterId: chapter.id })}
                    className={`inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm sm:text-[15px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isPublished
                        ? 'bg-cyan-700 text-white hover:bg-cyan-600 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400'
                        : 'border border-slate-300 bg-slate-50 text-slate-800 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-slate-600'
                    }`}
                  >
                    <span>{isPublished ? 'Open Chapter' : 'View Planned Syllabus'}</span>
                    <ArrowRight className="h-4 w-4 sm:h-4.5 sm:w-4.5" aria-hidden="true" />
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
