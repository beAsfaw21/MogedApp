import { useMemo, useState } from 'react';
import { ExternalLink, Library } from 'lucide-react';
import {
  EXTERNAL_LIBRARY_CATEGORIES,
  externalLibraryResources,
} from '../../content/externalLibrary';
import { HorizontalCarousel } from '../ui/HorizontalCarousel';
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
          <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[var(--ml-accent-text)]">
            <Library className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Section 1 · Reference Library</span>
          </div>
          <h2 id="engineering-library-heading" className="ml-h2 mt-1.5">
            Curated Open Textbooks, Standards &amp; Engineering Documentation
          </h2>
          <p className="ml-body mt-1.5 sm:mt-2 max-w-3xl">
            Verified, freely accessible engineering textbooks, university lecture series, and standards portals organized by their matching MogedLab chapter and topic.
          </p>
        </div>
      </div>

      {/* Category Filter Buttons */}
      <div
        className="ml-segmented mt-4 sm:mt-6 overflow-x-auto no-scrollbar max-w-full sm:w-fit sm:flex-wrap"
        role="group"
        aria-label="Filter reference library by category"
      >
        {EXTERNAL_LIBRARY_CATEGORIES.map((cat) => {
          const active = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              data-active={active}
              onClick={() => setSelectedCategory(cat.id)}
              className="ml-segmented-tab min-h-[44px] sm:min-h-[38px] shrink-0"
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Resource Carousel on Desktop / Vertical on Mobile */}
      <div className="mt-4 sm:mt-6">
        {filteredResources.length > 0 ? (
          <HorizontalCarousel
            ariaLabel="Curated engineering library resources"
            mobileLayout="vertical"
            recalcKey={`${selectedCategory}-${globalSearchQuery}-${filteredResources.length}`}
            hintLabel={`${filteredResources.length} reference ${filteredResources.length === 1 ? 'source' : 'sources'}`}
          >
            {filteredResources.map((res) => (
              <article
                key={res.id}
                className="ml-card ml-card-interactive md:shrink-0 md:snap-start md:w-[345px] lg:w-[365px] xl:w-[375px] flex flex-col justify-between rounded-2xl border p-4 sm:p-6 min-w-0"
              >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[var(--ml-text-muted)]">
                <span className="font-mono font-medium text-[var(--ml-accent-text)]">{res.source}</span>
                <span aria-hidden="true">·</span>
                <span>{res.accessLabel}</span>
              </div>

              <h3 className="ml-h3 mt-2 leading-snug">
                {res.title}
              </h3>

              <div className="ml-panel mt-2.5 rounded-xl border px-3 py-2 text-xs sm:text-sm text-[var(--ml-accent-text)]">
                <span className="text-[var(--ml-text-muted)]">Relevant Topic: </span>
                <span className="font-medium">{res.relevantChapterOrTopic}</span>
              </div>

              <p className="ml-body-sm mt-2.5 sm:mt-3">
                {res.description}
              </p>

              <div className="ml-label mt-3">
                Topics: {res.topics.join(' · ')}
              </div>
            </div>

            <div className="mt-4 sm:mt-5 border-t border-[var(--ml-border)] pt-3 sm:pt-4">
              <a
                href={res.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2 text-sm sm:text-[15px] font-semibold text-[var(--ml-accent-text)] hover:underline"
              >
                <span>Open External Resource</span>
                <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
              </a>
            </div>
              </article>
            ))}
          </HorizontalCarousel>
        ) : (
          <div className="ml-card rounded-2xl border p-6 sm:p-8 text-center ml-body text-[var(--ml-text-muted)]">
            No reference materials match the current filter and search query.
          </div>
        )}
      </div>
    </section>
  );
}
