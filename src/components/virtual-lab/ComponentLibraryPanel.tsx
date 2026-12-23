import { useMemo, useState } from 'react';
import { HelpCircle, PanelLeftClose, Plus, Search, X } from 'lucide-react';
import {
  VIRTUAL_LAB_CATEGORIES,
  filterComponentDefinitions,
  getCategoryMeta,
} from '../../content/virtualLab/componentRegistry';
import type {
  LearningMode,
  VirtualComponentDefinition,
  VirtualLabCategory,
} from '../../types/virtualLab';
import { getSafeComponentEducation } from '../../features/virtual-lab/learningExperience';
import { CATEGORY_ACCENT_STYLES, ComponentSymbol } from './ComponentSymbol';

export const VIRTUAL_LAB_DRAG_MIME = 'application/x-mogedlab-component';

interface ComponentLibraryPanelProps {
  onAddComponent: (definitionType: string) => void;
  onOpenHelp?: (definitionType: string) => void;
  learningMode?: LearningMode;
  activeDragType?: string | null;
  onDragTypeChange?: (definitionType: string | null) => void;
  onCollapse?: () => void;
  className?: string;
}

export function ComponentLibraryPanel({
  onAddComponent,
  onOpenHelp,
  learningMode = 'beginner',
  activeDragType = null,
  onDragTypeChange,
  onCollapse,
  className = '',
}: ComponentLibraryPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<VirtualLabCategory | 'all'>('all');

  const filteredComponents = useMemo(
    () => filterComponentDefinitions(searchQuery, selectedCategory),
    [searchQuery, selectedCategory]
  );

  // Group by category order when showing "All"
  const groupedSections = useMemo(() => {
    if (selectedCategory !== 'all') {
      return [
        {
          meta: getCategoryMeta(selectedCategory),
          items: filteredComponents,
        },
      ];
    }
    return VIRTUAL_LAB_CATEGORIES.map((meta) => ({
      meta,
      items: filteredComponents.filter((item) => item.category === meta.id),
    })).filter((group) => group.items.length > 0);
  }, [filteredComponents, selectedCategory]);

  const handleDragStart = (
    e: React.DragEvent<HTMLButtonElement>,
    def: VirtualComponentDefinition
  ) => {
    e.dataTransfer.setData(VIRTUAL_LAB_DRAG_MIME, def.type);
    e.dataTransfer.setData('text/plain', def.type);
    e.dataTransfer.effectAllowed = 'copy';
    onDragTypeChange?.(def.type);
  };

  const handleDragEnd = () => {
    onDragTypeChange?.(null);
  };

  return (
    <aside
      aria-label="Component library"
      className={`ml-card flex h-full flex-col overflow-hidden ${className}`}
    >
      <div className="border-b border-[var(--ml-border-subtle)] px-2.5 pt-2.5 pb-2 space-y-2 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-2 min-w-0">
            <h2 className="font-display text-base font-semibold text-[var(--ml-text-primary)] truncate">
              Equipment Library
            </h2>
            <span className="font-mono text-xs tabular-nums text-[var(--ml-text-muted)] shrink-0">
              {filteredComponents.length}
            </span>
          </div>
          {onCollapse && (
            <button
              type="button"
              onClick={onCollapse}
              aria-label="Collapse Equipment Library"
              title="Collapse Equipment Library"
              className="hidden lg:inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[var(--ml-text-muted)] hover:bg-[var(--ml-bg-subtle)] hover:text-[var(--ml-text-primary)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--ml-accent)]"
            >
              <PanelLeftClose className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Search input */}
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ml-text-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter components..."
            aria-label="Search equipment library"
            className="ml-input !min-h-[34px] w-full !rounded-lg !py-1 !pr-8 !pl-8 !text-[13px]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear library search"
              className="absolute top-1/2 right-1 -translate-y-1/2 inline-flex h-6 w-6 items-center justify-center rounded-md text-[var(--ml-text-muted)] hover:text-[var(--ml-text-primary)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Category filter tabs */}
        <div
          className="flex flex-wrap gap-1"
          role="group"
          aria-label="Filter equipment by category"
        >
          <button
            type="button"
            aria-pressed={selectedCategory === 'all'}
            onClick={() => setSelectedCategory('all')}
            className={`min-h-[32px] rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--ml-accent)] ${
              selectedCategory === 'all'
                ? 'bg-[var(--ml-accent)] text-[var(--ml-on-accent)] font-semibold'
                : 'bg-[var(--ml-bg-subtle)] text-[var(--ml-text-body)] hover:text-[var(--ml-text-primary)]'
            }`}
          >
            All
          </button>
          {VIRTUAL_LAB_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedCategory(cat.id)}
                className={`min-h-[32px] rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--ml-accent)] ${
                  active
                    ? 'bg-[var(--ml-accent)] text-[var(--ml-on-accent)] font-semibold'
                    : 'bg-[var(--ml-bg-subtle)] text-[var(--ml-text-body)] hover:text-[var(--ml-text-primary)]'
                }`}
              >
                {cat.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Component list */}
      <div className="flex-1 min-h-0 overflow-y-auto px-2.5 py-2.5 space-y-3">
        {groupedSections.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[var(--ml-border)] px-3 py-5 text-center text-xs text-[var(--ml-text-muted)]">
            No components match &ldquo;{searchQuery}&rdquo;.
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('all');
              }}
              className="mt-2 block w-full font-semibold text-[var(--ml-accent-text)] hover:underline cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        ) : (
          groupedSections.map(({ meta, items }) => (
            <div key={meta.id} className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-2 px-0.5">
                <h3 className="text-xs font-semibold tracking-wide text-[var(--ml-text-muted)]">
                  {meta.label}
                </h3>
                <span className="font-mono text-xs tabular-nums text-[var(--ml-text-muted)]">
                  {items.length}
                </span>
              </div>

              <div className="space-y-1.5">
                {items.map((def) => {
                  const accent = CATEGORY_ACCENT_STYLES[def.category];
                  const inCount = def.terminals.filter((t) => t.direction === 'input').length;
                  const outCount = def.terminals.filter((t) => t.direction === 'output').length;
                  const isBeingDragged = activeDragType === def.type;
                  const education = getSafeComponentEducation(def);

                  return (
                    <div
                      key={def.type}
                      className={`group flex items-stretch gap-1 rounded-lg border transition-all ${
                        isBeingDragged
                          ? 'border-[var(--ml-accent)] border-dashed bg-[var(--ml-accent-soft)]/60 opacity-65'
                          : `border-[var(--ml-border)] bg-[var(--ml-bg-subtle)]/70 ${accent.borderHover} hover:bg-[var(--ml-bg-surface)]`
                      }`}
                    >
                      <button
                        type="button"
                        draggable
                        onDragStart={(e) => handleDragStart(e, def)}
                        onDragEnd={handleDragEnd}
                        onClick={() => onAddComponent(def.type)}
                        aria-label={`Add ${def.displayName} to workbench`}
                        className="flex min-h-[48px] min-w-0 flex-1 items-center gap-1.5 rounded-l-lg px-1.5 py-1.5 text-left cursor-grab active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-[-1px] focus-visible:outline-[var(--ml-accent)]"
                      >
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-plot)]">
                          <ComponentSymbol
                            symbolCode={def.symbolCode}
                            category={def.category}
                            className="h-5 w-6"
                          />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="line-clamp-2 break-words text-[13px] font-semibold text-[var(--ml-text-primary)] leading-tight">
                            {def.displayName}
                          </div>
                          {learningMode === 'beginner' ? (
                            <div className="mt-0.5 line-clamp-2 text-xs leading-snug text-[var(--ml-text-muted)]">
                              {education.purpose}
                            </div>
                          ) : (
                            <div className="mt-0.5 flex flex-wrap items-center gap-x-1 font-mono text-xs text-[var(--ml-text-muted)] tabular-nums">
                              <span>{inCount} in</span>
                              <span aria-hidden="true">·</span>
                              <span>{outCount} out</span>
                            </div>
                          )}
                        </div>

                        <Plus
                          className="h-3 w-3 shrink-0 text-[var(--ml-text-muted)] transition-colors group-hover:text-[var(--ml-accent-text)]"
                          aria-hidden="true"
                        />
                      </button>

                      {onOpenHelp && (
                        <button
                          type="button"
                          onClick={() => onOpenHelp(def.type)}
                          aria-label={`Learn about ${def.displayName}`}
                          className="inline-flex w-7 shrink-0 items-center justify-center rounded-r-lg border-l border-[var(--ml-border-subtle)] text-[var(--ml-text-muted)] hover:bg-[var(--ml-accent-soft)] hover:text-[var(--ml-accent-text)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-1px] focus-visible:outline-[var(--ml-accent)]"
                        >
                          <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      <div className="border-t border-[var(--ml-border-subtle)] px-2.5 py-1.5 text-xs text-[var(--ml-text-muted)] shrink-0">
        <span className="hidden lg:inline">Drag onto workbench or click to place.</span>
        <span className="lg:hidden">Tap any component to place on workbench.</span>
      </div>
    </aside>
  );
}
