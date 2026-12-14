import { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, ChevronDown, ChevronUp } from 'lucide-react';
import type { AppRoute } from '../../components/layout/Navbar';
import { HorizontalCarousel } from '../../components/ui/HorizontalCarousel';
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
    <div className="moged-container py-6 sm:py-8 lg:py-10 space-y-6 sm:space-y-8">
      {/* Subject Header */}
      {subjects.map((subj) => (
        <div
          key={subj.id}
          className="ml-feature-band rounded-2xl border p-5 sm:p-8"
        >
          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[var(--ml-text-body)]">
            <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono font-semibold text-[var(--ml-accent-text)]">
              {subj.code}
            </span>
            <span aria-hidden="true">·</span>
            <span>{subj.department}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{subj.chapterIds.length} Chapters</span>
          </div>
          <h1 className="ml-h1 mt-2 sm:mt-2.5">
            {subj.title}
          </h1>
          <p className="ml-body mt-2.5 sm:mt-3.5 max-w-4xl">
            {subj.description}
          </p>
        </div>
      ))}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
        <div>
          <h2 className="ml-h2">
            Curriculum Modules
          </h2>
          <p className="ml-label mt-0.5">
            Showing {chapters.length} {filter === 'all' ? 'chapters' : `${filter} chapters`}
          </p>
        </div>
        <div className="ml-segmented max-w-full overflow-x-auto no-scrollbar" role="group" aria-label="Filter chapters by status">
          {[
            { id: 'all', label: 'All' },
            { id: 'published', label: 'Published' },
            { id: 'planned', label: 'Planned' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={filter === tab.id}
              data-active={filter === tab.id}
              onClick={() => setFilter(tab.id as 'all' | ContentStatus)}
              className="ml-segmented-tab"
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Chapters Carousel (stacked on < md, horizontal row on md+) */}
      <HorizontalCarousel
        ariaLabel="Curriculum chapters"
        mobileLayout="vertical"
        recalcKey={`${filter}-${chapters.length}`}
        hintLabel={`${chapters.length} Chapters`}
      >
        {chapters.map((chapter) => {
          const isPublished = chapter.status === 'published';
          const completedInChapter = chapter.topics.filter((t) =>
            completedTopicIds.includes(t.id)
          ).length;
          const totalTopics = chapter.topics.length;
          const progressPct = totalTopics > 0 ? Math.round((completedInChapter / totalTopics) * 100) : 0;
          const isTopicsExpanded = Boolean(expandedTopicsByChapter[chapter.id]);
          const hasExtraTopics = chapter.topicTitles.length > 2;

          return (
            <article
              key={chapter.id}
              className={`ml-card ml-card-interactive flex flex-col justify-between rounded-2xl border p-5 sm:p-6 min-w-0 md:w-[430px] lg:w-[465px] xl:w-[495px] md:shrink-0 md:snap-start ${
                !isPublished ? 'opacity-90' : ''
              }`}
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                  <div className="flex flex-wrap items-center gap-2 text-[var(--ml-text-muted)]">
                    <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono font-semibold text-[var(--ml-accent-text)]">
                      Chapter {String(chapter.number).padStart(2, '0')}
                    </span>
                    <span className={isPublished ? 'text-emerald-700 dark:text-emerald-400 font-semibold' : 'text-amber-700 dark:text-amber-300 font-medium'}>
                      {isPublished ? 'Published' : 'Planned'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{chapter.difficulty}</span>
                    <span className="hidden sm:inline" aria-hidden="true">·</span>
                    <span className="hidden sm:inline font-mono text-xs">v{chapter.version}</span>
                  </div>

                  {totalTopics > 0 && (
                    <span className="font-mono text-xs font-semibold tabular-nums text-[var(--ml-text-body)]">
                      {completedInChapter}/{totalTopics} done
                    </span>
                  )}
                </div>

                {totalTopics > 0 && (
                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[var(--ml-border)]/70" aria-hidden="true">
                    <div
                      className="h-full rounded-full bg-[var(--ml-accent)] transition-[width] duration-300"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                )}

                <h3 className="ml-h3 mt-3 !text-[18px] sm:!text-[20px]">
                  {chapter.title}
                </h3>
                <p className="ml-label mt-1">{chapter.subtitle}</p>
                <p className="ml-body-sm mt-2.5">
                  {chapter.description}
                </p>

                {/* Topics quick links: show top 2 on < sm unless expanded; always show all on sm+ */}
                <div className="mt-4 border-t border-[var(--ml-border-subtle)] pt-4 grid gap-2 sm:gap-2.5 sm:grid-cols-2">
                  {chapter.topicTitles.map((title, idx) => {
                    const topicObj = chapter.topics[idx];
                    const isTopicDone = topicObj ? completedTopicIds.includes(topicObj.id) : false;
                    const hiddenOnMobile = !isTopicsExpanded && idx >= 2;
                    return (
                      <div
                        key={title}
                        className={`${hiddenOnMobile ? 'hidden sm:flex' : 'flex'} items-center sm:items-start gap-2 text-sm text-[var(--ml-text-secondary)]`}
                      >
                        {isTopicDone ? (
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                        ) : (
                          <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ml-accent-text)]" aria-hidden="true" />
                        )}
                        {topicObj ? (
                          <button
                            type="button"
                            onClick={() =>
                              onNavigate('chapter-detail', {
                                chapterId: chapter.id,
                                topicId: topicObj.id,
                              })
                            }
                            className="inline-flex min-h-[40px] sm:min-h-0 items-center py-1 sm:py-0 text-left leading-snug hover:text-[var(--ml-accent-text)] hover:underline cursor-pointer"
                          >
                            {idx + 1}. {title}
                          </button>
                        ) : (
                          <span className="leading-snug text-[var(--ml-text-muted)]">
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
                    className="ml-btn-quiet mt-2 sm:hidden !px-0 !text-xs font-semibold !text-[var(--ml-accent-text)]"
                  >
                    <span>
                      {isTopicsExpanded
                        ? 'Show fewer topics'
                        : `Show all ${chapter.topicTitles.length} topics`}
                    </span>
                    {isTopicsExpanded ? (
                      <ChevronUp className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                )}
              </div>

              <div className="mt-5 border-t border-[var(--ml-border-subtle)] pt-4 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('chapter-detail', { chapterId: chapter.id })}
                  className={
                    isPublished
                      ? 'ml-btn-primary min-h-[44px] w-full sm:w-auto rounded-xl px-5 py-2.5 text-sm sm:text-[15px] whitespace-nowrap shrink-0'
                      : 'ml-btn-secondary w-full sm:w-auto !rounded-xl whitespace-nowrap shrink-0'
                  }
                >
                  <span>{isPublished ? 'Open Chapter' : 'View Planned Syllabus'}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </article>
          );
        })}
      </HorizontalCarousel>
    </div>
  );
}
