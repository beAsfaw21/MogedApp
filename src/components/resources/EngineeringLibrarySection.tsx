import { useMemo, useState } from 'react';
import { ExternalLink, Library } from 'lucide-react';
import {
  EXTERNAL_LIBRARY_CATEGORIES,
  externalLibraryResources,
} from '../../content/externalLibrary';
import type { ExternalLibraryCategory } from '../../types/curriculum';

interface EngineeringLibrarySectionProps {
  globalSearchQuery?: string;
}

export function EngineeringLibrarySection({
  globalSearchQuery = '',
}: EngineeringLibrarySectionProps) {
  const [selectedCategory, setSelectedCategory] = useState<'all' | ExternalLibraryCategory>('all');

  const filteredResources = useMemo(() => {
    const q = globalSearchQuery.trim().toLowerCase();
    return externalLibraryResources.filter((item) => {
      const catMatch = selectedCategory === 'all' || item.category === selectedCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.source.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.topics.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [selectedCategory, globalSearchQuery]);

  return (
    <section
      id="engineering-library-section"
      aria-labelledby="engineering-library-heading"
      className="mt-6 sm:mt-10"
    >
      <div className="flex flex-col gap-3 sm:gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs sm:text-[15px] font-medium text-cyan-700 dark:text-cyan-400">
            <Library className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
            <span>Section 1 · Reference Library</span>
          </div>
          <h2 id="engineering-library-heading" className="mt-1.5 font-display text-xl sm:text-[32px] font-bold tracking-tight text-slate-900 dark:text-white">
            Curated Open Textbooks, Standards &amp; Engineering Documentation
          </h2>
          <p className="mt-1.5 sm:mt-2 max-w-3xl text-sm sm:text-[17px] leading-relaxed text-slate-600 dark:text-slate-300">
            Verified, freely accessible engineering textbooks, university lecture series, and standards portals organized by their matching MogedLab chapter and topic.
          </p>
        </div>
      </div>

      {/* Category Filter Buttons */}
      <div
        className="mt-4 sm:mt-6 flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full rounded-xl border border-slate-200 bg-slate-100 p-1.5 dark:border-transparent dark:bg-slate-900 sm:w-fit sm:flex-wrap"
        role="group"
        aria-label="Filter reference library by category"
      >
        {EXTERNAL_LIBRARY_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setSelectedCategory(cat.id)}
            className={`min-h-[44px] sm:min-h-[38px] rounded-lg px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedCategory === cat.id
                ? 'bg-cyan-700 text-white font-semibold dark:bg-cyan-500 dark:text-slate-950'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Resource Grid */}
      <div className="mt-4 sm:mt-6 grid gap-4 sm:gap-5 md:grid-cols-2 xl:grid-cols-3">
        {filteredResources.map((res) => (
          <article
            key={res.id}
            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-2xs transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none dark:hover:border-slate-700 min-w-0"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                <span className="font-mono font-medium text-cyan-700 dark:text-cyan-400">{res.source}</span>
                <span aria-hidden="true">·</span>
                <span>{res.accessLabel}</span>
              </div>

              <h3 className="mt-2 font-display text-lg sm:text-xl font-semibold text-slate-900 dark:text-white leading-snug">
                {res.title}
              </h3>

              <div className="mt-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs sm:text-sm text-cyan-800 dark:border-slate-800/80 dark:bg-[#070b16] dark:text-cyan-300">
                <span className="text-slate-600 dark:text-slate-400">Relevant Topic: </span>
                <span className="font-medium">{res.relevantChapterOrTopic}</span>
              </div>

              <p className="mt-2.5 sm:mt-3 text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300">
                {res.description}
              </p>

              <div className="mt-3 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Topics: {res.topics.join(' · ')}
              </div>
            </div>

            <div className="mt-4 sm:mt-5 border-t border-slate-200 dark:border-slate-800/80 pt-3 sm:pt-4">
              <a
                href={res.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2 text-sm sm:text-[15px] font-semibold text-cyan-700 hover:text-cyan-600 dark:text-cyan-300 dark:hover:text-cyan-200"
              >
                <span>Open External Resource</span>
                <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
              </a>
            </div>
          </article>
        ))}

        {filteredResources.length === 0 && (
          <div className="col-span-full rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 text-center text-base text-slate-600 shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:text-slate-400 dark:shadow-none">
            No reference materials match the current filter and search query.
          </div>
        )}
      </div>
    </section>
  );
}
