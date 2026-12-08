import { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, ChevronDown, ChevronUp } from 'lucide-react';
import type { AppRoute } from '../../components/layout/Navbar';
import {
  getAllChapters,
  getAllSubjects,
} from '../../content/registry/curriculumRegistry';
import { HorizontalCarousel } from '../../components/ui/HorizontalCarousel';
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
          className="rounded-2xl border ml-feature-band p-4 sm:p-8 lg:p-10"
        >
          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[#344763] dark:text-slate-300">
            <span className="font-mono font-semibold text-[#066d78] dark:text-[#47d3d5]">{subj.code}</span>
            <span aria-hidden="true">·</span>
            <span>{subj.department}</span>
            <span aria-hidden="true">·</span>
            <span>{subj.chapterIds.length} Chapters</span>
          </div>
          <h1 className="mt-1.5 sm:mt-2 font-display text-[24px] sm:text-[38px] lg:text-[42px] font-bold tracking-tight text-[#17243a] dark:text-white leading-[1.12]">
            {subj.title}
          </h1>
          <p className="mt-2 sm:mt-3.5 max-w-4xl text-sm sm:text-[18px] leading-[1.6] sm:leading-[1.7] text-[#344763] dark:text-slate-300">
            {subj.description}
          </p>
        </div>
      ))}

      {/* Filter Bar */}
      <div className="mt-5 sm:mt-8 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
        <h2 className="font-display text-xl sm:text-[28px] font-semibold text-[#17243a] dark:text-white">
          Curriculum Modules
        </h2>
        <div className="inline-flex items-center gap-1 rounded-xl border ml-panel dark:border-[#303945] dark:bg-[#141920] p-1 sm:p-1.5 overflow-x-auto no-scrollbar max-w-full">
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
                  ? 'ml-btn-primary font-semibold'
                  : 'text-[#52647b] hover:text-[#17243a] dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Chapters List */}
      <div className="mt-4 sm:mt-6">
        <HorizontalCarousel
          ariaLabel="Curriculum chapters"
          mobileLayout="vertical"
          recalcKey={`${filter}-${chapters.length}`}
          hintLabel={`${chapters.length} course modules`}
        >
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
                className="md:shrink-0 md:snap-start md:w-[430px] lg:w-[465px] xl:w-[495px] flex flex-col justify-between rounded-2xl border ml-card p-4 sm:p-6 md:p-7 transition-colors hover:border-[#b6c6db] dark:hover:border-[#3e4856] min-w-0"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[#344763] dark:text-slate-300">
                    <span className="font-mono font-semibold text-[#066d78] dark:text-[#47d3d5]">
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
                        <span className="font-mono tabular-nums text-[#344763] dark:text-slate-300">
                          {completedInChapter}/{chapter.topics.length} done
                        </span>
                      </>
                    )}
                  </div>

                  <h3 className="mt-1.5 sm:mt-2 font-display text-xl sm:text-[24px] font-bold text-[#17243a] dark:text-white leading-snug">
                    {chapter.title}
                  </h3>
                  <p className="mt-1 sm:mt-1.5 text-xs sm:text-sm text-[#52647b] dark:text-slate-400">{chapter.subtitle}</p>
                  <p className="mt-2 sm:mt-3 text-sm sm:text-[15.5px] leading-[1.6] sm:leading-[1.65] text-[#344763] dark:text-slate-300">
                    {chapter.description}
                  </p>

                  {/* Topics quick links: show top 2 on < sm unless expanded; always show all on sm+ */}
                  <div className="mt-3.5 sm:mt-4 grid gap-2 sm:gap-2.5 sm:grid-cols-2">
                    {chapter.topicTitles.map((title, idx) => {
                      const topicObj = chapter.topics[idx];
                      const hiddenOnMobile = !isTopicsExpanded && idx >= 2;
                      return (
                        <div
                          key={title}
                          className={`${hiddenOnMobile ? 'hidden sm:flex' : 'flex'} items-center sm:items-start gap-2 text-xs sm:text-[15px] text-[#243652] dark:text-slate-200`}
                        >
                          <BookOpen className="mt-0.5 h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-[#087f8c] dark:text-[#47d3d5]" aria-hidden="true" />
                          {topicObj ? (
                            <button
                              type="button"
                              onClick={() =>
                                onNavigate('chapter-detail', {
                                  chapterId: chapter.id,
                                  topicId: topicObj.id,
                                })
                              }
                              className="inline-flex min-h-[44px] sm:min-h-0 items-center py-1 sm:py-0 text-left leading-snug hover:text-[#066d78] dark:hover:text-[#5fe0e2] hover:underline cursor-pointer"
                            >
                              {idx + 1}. {title}
                            </button>
                          ) : (
                            <span className="leading-snug text-[#52647b] dark:text-slate-400">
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
                      className="mt-1.5 sm:hidden inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-[#066d78] hover:text-[#066974] dark:text-[#47d3d5] dark:hover:text-[#5fe0e2] cursor-pointer"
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

                <div className="mt-5 border-t border-[#d8e1ed] dark:border-[#303945] pt-4 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onNavigate('chapter-detail', { chapterId: chapter.id })}
                    className={`inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm sm:text-[15px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isPublished
                        ? 'ml-btn-primary'
                        : 'border ml-panel border-[#c2cfe0] text-[#243652] hover:border-[#087f8c]/50 dark:border-[#3e4856] dark:bg-[#202833] dark:text-[#f1f4f8] dark:hover:border-[#35c6c8]/50'
                    }`}
                  >
                    <span>{isPublished ? 'Open Chapter' : 'View Planned Syllabus'}</span>
                    <ArrowRight className="h-4 w-4 sm:h-4.5 sm:w-4.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </HorizontalCarousel>
      </div>
    </div>
  );
}
