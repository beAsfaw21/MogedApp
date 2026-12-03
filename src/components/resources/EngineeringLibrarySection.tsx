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
      className="mt-14 border-t border-slate-800 pt-10"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-cyan-400">
            <Library className="h-4 w-4" aria-hidden="true" />
            <span>Engineering Reference Library</span>
          </div>
          <h2 id="engineering-library-heading" className="mt-1 font-display text-2xl font-bold text-white">
            Trusted Open Textbooks, Standards &amp; Technical Documentation
          </h2>
          <p className="mt-1.5 max-w-3xl text-sm text-slate-400">
            Curated, freely accessible university lectures, open-source DSP documentation, and standards portals for deeper study beyond the interactive simulator.
          </p>
        </div>
      </div>

      {/* Category Filter Buttons */}
      <div
        className="mt-5 flex flex-wrap items-center gap-1 rounded-lg bg-slate-900 p-1 w-fit max-w-full"
        role="group"
        aria-label="Filter reference library by category"
      >
        {EXTERNAL_LIBRARY_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setSelectedCategory(cat.id)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedCategory === cat.id
                ? 'bg-cyan-500 text-slate-950 font-semibold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Resource Grid */}
      <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filteredResources.map((res) => (
          <article
            key={res.id}
            className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0b1120] p-5 transition-colors hover:border-slate-700"
          >
            <div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                <span className="font-mono text-cyan-400">{res.source}</span>
                <span aria-hidden="true">·</span>
                <span>{res.accessLabel}</span>
              </div>

              <h3 className="mt-2 font-display text-base font-semibold text-white leading-snug">
                {res.title}
              </h3>

              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                {res.description}
              </p>

              <div className="mt-3 text-[11px] text-slate-400">
                Topics: {res.topics.join(' · ')}
              </div>
            </div>

            <div className="mt-4 border-t border-slate-800/80 pt-3">
              <a
                href={res.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-300 hover:text-cyan-200"
              >
                <span>Open Resource</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </article>
        ))}

        {filteredResources.length === 0 && (
          <div className="col-span-full rounded-xl border border-slate-800 bg-[#0b1120] p-8 text-center text-sm text-slate-400">
            No reference materials match the current filter and search query.
          </div>
        )}
      </div>
    </section>
  );
}
