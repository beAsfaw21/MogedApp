import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Copy,
  Download,
  FolderOpen,
  LayoutTemplate,
  Pencil,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { BUILT_IN_CIRCUIT_TEMPLATES } from '../../../content/virtualLab/templates/circuitTemplates';
import {
  CIRCUIT_DESIGN_CATEGORIES,
  filterAndSortDesigns,
  getDesignCategoryMeta,
} from '../../../features/virtual-lab/designEngine';
import type {
  CircuitDesignCategory,
  CircuitDesignSortOption,
  CircuitTemplateDefinition,
  VirtualLabCircuitDesign,
} from '../../../types/virtualLabDesigns';

type LibraryTab = 'saved' | 'templates';

interface CircuitDesignsLibraryViewProps {
  designs: readonly VirtualLabCircuitDesign[];
  activeDesignId: string | null;
  storageWarning?: string | null;
  onBackToWorkbench: () => void;
  onOpenDesign: (design: VirtualLabCircuitDesign) => void;
  onDuplicateDesign: (design: VirtualLabCircuitDesign) => void;
  onEditDesign: (design: VirtualLabCircuitDesign) => void;
  onDeleteDesign: (design: VirtualLabCircuitDesign) => void;
  onExportDesign: (design: VirtualLabCircuitDesign) => void;
  onImportFile: (file: File) => void;
  onOpenTemplate: (template: CircuitTemplateDefinition) => void;
}

function formatShortDate(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return 'Unknown';
  return new Date(ts).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function CircuitDesignsLibraryView({
  designs,
  activeDesignId,
  storageWarning,
  onBackToWorkbench,
  onOpenDesign,
  onDuplicateDesign,
  onEditDesign,
  onDeleteDesign,
  onExportDesign,
  onImportFile,
  onOpenTemplate,
}: CircuitDesignsLibraryViewProps) {
  const [activeTab, setActiveTab] = useState<LibraryTab>(
    designs.length > 0 ? 'saved' : 'templates'
  );
  const [selectedCategory, setSelectedCategory] = useState<CircuitDesignCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<CircuitDesignSortOption>('recent');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filteredDesigns = useMemo(
    () =>
      filterAndSortDesigns(designs, {
        query: searchQuery,
        category: selectedCategory,
        sortBy,
      }),
    [designs, searchQuery, selectedCategory, sortBy]
  );

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return BUILT_IN_CIRCUIT_TEMPLATES.filter((tpl) => {
      if (selectedCategory !== 'all' && tpl.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        tpl.title.toLowerCase().includes(q) ||
        tpl.description.toLowerCase().includes(q) ||
        tpl.learningObjective.toLowerCase().includes(q) ||
        tpl.category.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, selectedCategory]);

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportFile(file);
    }
    e.target.value = '';
  };

  return (
    <div className="flex flex-1 min-h-0 flex-col overflow-hidden bg-[var(--ml-bg-canvas)]">
      {/* Hidden accessible file input for JSON import */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={handleFileSelected}
        aria-label="Import circuit design JSON file"
      />

      {/* Header bar */}
      <div className="border-b border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-4 py-3 sm:px-6 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackToWorkbench}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-2.5 text-xs font-medium text-[var(--ml-text-body)] hover:bg-[var(--ml-bg-subtle)] hover:text-[var(--ml-text-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Workbench</span>
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <FolderOpen className="h-4 w-4 text-[var(--ml-accent-text)] shrink-0" aria-hidden="true" />
                <h2 className="font-display text-base sm:text-lg font-bold tracking-[-0.015em] text-[var(--ml-text-primary)] truncate">
                  Circuit Designs &amp; Templates
                </h2>
              </div>
              <p className="text-xs text-[var(--ml-text-muted)]">
                Manage your saved analog circuits, import/export JSON files, or start from an editable template.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] px-3 text-xs font-semibold text-[var(--ml-text-primary)] hover:border-[var(--ml-accent)]/60 hover:text-[var(--ml-accent-text)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Import JSON</span>
            </button>
          </div>
        </div>

        {storageWarning && (
          <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{storageWarning}</span>
          </div>
        )}

        {/* Primary Tabs + Search + Sort */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5">
          <div
            className="inline-flex items-center rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] p-0.5"
            role="tablist"
            aria-label="Circuit designs sections"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'saved'}
              onClick={() => setActiveTab('saved')}
              className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'saved'
                  ? 'bg-[var(--ml-bg-surface)] text-[var(--ml-accent-text)] shadow-sm'
                  : 'text-[var(--ml-text-muted)] hover:text-[var(--ml-text-primary)]'
              }`}
            >
              <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Saved Designs ({designs.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'templates'}
              onClick={() => setActiveTab('templates')}
              className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'templates'
                  ? 'bg-[var(--ml-bg-surface)] text-[var(--ml-accent-text)] shadow-sm'
                  : 'text-[var(--ml-text-muted)] hover:text-[var(--ml-text-primary)]'
              }`}
            >
              <LayoutTemplate className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Templates ({BUILT_IN_CIRCUIT_TEMPLATES.length})</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            {activeTab === 'saved' && (
              <select
                aria-label="Sort saved designs"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as CircuitDesignSortOption)}
                className="ml-input !min-h-[34px] !rounded-lg !py-1 !px-2.5 !text-xs"
              >
                <option value="recent">Recently modified</option>
                <option value="alpha">Alphabetical (A–Z)</option>
              </select>
            )}

            <div className="relative flex-1 sm:flex-none sm:w-60">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ml-text-muted)]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={activeTab === 'saved' ? 'Search saved designs...' : 'Search templates...'}
                aria-label="Search circuit designs"
                className="ml-input !min-h-[34px] w-full !rounded-lg !py-1 !pr-8 !pl-8 !text-xs"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-1 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--ml-text-muted)] hover:text-[var(--ml-text-primary)] cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Category Filter Bar */}
        <div
          className="mt-2.5 flex flex-wrap gap-1"
          role="group"
          aria-label="Filter designs by category"
        >
          <button
            type="button"
            aria-pressed={selectedCategory === 'all'}
            onClick={() => setSelectedCategory('all')}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              selectedCategory === 'all'
                ? 'bg-[var(--ml-accent)] text-[var(--ml-on-accent)] font-semibold'
                : 'bg-[var(--ml-bg-subtle)] text-[var(--ml-text-body)] hover:text-[var(--ml-text-primary)]'
            }`}
          >
            All Categories
          </button>
          {CIRCUIT_DESIGN_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedCategory(cat.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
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

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        {activeTab === 'saved' ? (
          designs.length === 0 ? (
            <div className="flex min-h-[240px] flex-col items-center justify-center rounded-xl border border-dashed border-[var(--ml-border-strong)] bg-[var(--ml-bg-surface)] px-6 py-8 text-center">
              <FolderOpen className="h-7 w-7 text-[var(--ml-text-muted)]" aria-hidden="true" />
              <h3 className="mt-3 font-display text-sm font-bold text-[var(--ml-text-primary)]">
                No saved circuit designs yet
              </h3>
              <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[var(--ml-text-muted)]">
                Build a circuit on the workbench and click <strong>Save</strong> in the toolbar to
                keep a local copy with all parameters, layout, impedance, and noise settings.
                You can also import a JSON file or start from a built-in template.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('templates')}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[var(--ml-accent)] px-3.5 text-xs font-semibold text-[var(--ml-on-accent)] hover:bg-[var(--ml-accent-hover)] transition-colors cursor-pointer"
                >
                  <LayoutTemplate className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Browse Built-in Templates</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--ml-border)] px-3.5 text-xs font-medium text-[var(--ml-text-body)] hover:bg-[var(--ml-bg-subtle)] cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Import JSON</span>
                </button>
              </div>
            </div>
          ) : filteredDesigns.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center rounded-xl border border-dashed border-[var(--ml-border-strong)] bg-[var(--ml-bg-surface)] px-4 text-center">
              <p className="text-sm font-semibold text-[var(--ml-text-primary)]">
                No saved designs match your filter
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('all');
                  setSearchQuery('');
                }}
                className="mt-2 text-xs font-semibold text-[var(--ml-accent-text)] hover:underline cursor-pointer"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
              {filteredDesigns.map((design) => {
                const catMeta = getDesignCategoryMeta(design.metadata.category);
                const isActive = design.metadata.id === activeDesignId;
                return (
                  <article
                    key={design.metadata.id}
                    className={`ml-card flex flex-col rounded-xl border p-4 transition-shadow hover:shadow-md ${
                      isActive
                        ? 'border-[var(--ml-accent)]/60 bg-[var(--ml-accent-soft)]/30'
                        : 'border-[var(--ml-border)] bg-[var(--ml-bg-surface)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[11px] font-medium text-[var(--ml-accent-text)]">
                        {catMeta.shortLabel}
                      </span>
                      <span className="font-mono text-[10.5px] text-[var(--ml-text-muted)] whitespace-nowrap">
                        {isActive ? 'Open · ' : ''}
                        {formatShortDate(design.metadata.updatedAt)}
                      </span>
                    </div>

                    <h3 className="mt-1.5 font-display text-[15px] font-bold leading-snug text-[var(--ml-text-primary)] break-words">
                      {design.metadata.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--ml-text-body)] line-clamp-2 flex-1">
                      {design.metadata.description || 'No description added.'}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] font-mono text-[var(--ml-text-muted)] tabular-nums">
                      <span>
                        {design.metadata.componentCount} block
                        {design.metadata.componentCount === 1 ? '' : 's'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {design.metadata.connectionCount} wire
                        {design.metadata.connectionCount === 1 ? '' : 's'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>v{design.metadata.schemaVersion}</span>
                    </div>

                    <div className="mt-3.5 flex flex-wrap items-center gap-1.5 border-t border-[var(--ml-border-subtle)] pt-3">
                      <button
                        type="button"
                        onClick={() => onOpenDesign(design)}
                        className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[var(--ml-accent)] px-3 text-xs font-semibold text-[var(--ml-on-accent)] hover:bg-[var(--ml-accent-hover)] transition-colors cursor-pointer"
                      >
                        <span>Open</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onEditDesign(design)}
                        title="Rename or edit description"
                        aria-label={`Edit ${design.metadata.title}`}
                        className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-[var(--ml-border)] text-[var(--ml-text-muted)] hover:bg-[var(--ml-bg-subtle)] hover:text-[var(--ml-text-primary)] transition-colors cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onDuplicateDesign(design)}
                        title="Duplicate design"
                        aria-label={`Duplicate ${design.metadata.title}`}
                        className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-[var(--ml-border)] text-[var(--ml-text-muted)] hover:bg-[var(--ml-bg-subtle)] hover:text-[var(--ml-text-primary)] transition-colors cursor-pointer"
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onExportDesign(design)}
                        title="Export design as JSON"
                        aria-label={`Export ${design.metadata.title}`}
                        className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-[var(--ml-border)] text-[var(--ml-text-muted)] hover:bg-[var(--ml-bg-subtle)] hover:text-[var(--ml-accent-text)] transition-colors cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteDesign(design)}
                        title="Delete design"
                        aria-label={`Delete ${design.metadata.title}`}
                        className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-[var(--ml-border)] text-[var(--ml-text-muted)] hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-700 dark:hover:text-rose-300 transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )
        ) : filteredTemplates.length === 0 ? (
          <div className="flex h-48 flex-col items-center justify-center rounded-xl border border-dashed border-[var(--ml-border-strong)] bg-[var(--ml-bg-surface)] px-4 text-center">
            <p className="text-sm font-semibold text-[var(--ml-text-primary)]">
              No templates match your filter
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all');
                setSearchQuery('');
              }}
              className="mt-2 text-xs font-semibold text-[var(--ml-accent-text)] hover:underline cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredTemplates.map((tpl) => {
              const catMeta = getDesignCategoryMeta(tpl.category);
              return (
                <article
                  key={tpl.id}
                  className="ml-card flex flex-col rounded-xl border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] p-4 transition-shadow hover:shadow-md"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-semibold text-[var(--ml-text-muted)]">
                        TPL {String(tpl.number).padStart(2, '0')}
                      </span>
                      <span className="text-[var(--ml-border-strong)]" aria-hidden="true">·</span>
                      <span className="font-medium text-[var(--ml-accent-text)]">
                        {catMeta.shortLabel}
                      </span>
                    </div>
                    <span className="font-mono text-[var(--ml-text-muted)] tabular-nums">
                      {tpl.snapshot.components.length} blk · {tpl.snapshot.connections.length} wire
                    </span>
                  </div>

                  <h3 className="mt-2 font-display text-[15px] font-bold leading-snug text-[var(--ml-text-primary)]">
                    {tpl.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--ml-text-body)]">
                    {tpl.description}
                  </p>

                  <div className="mt-3 space-y-2 border-t border-[var(--ml-border-subtle)] pt-2.5 text-[11.5px] flex-1">
                    <div>
                      <span className="text-[10.5px] font-semibold uppercase tracking-wide text-[var(--ml-text-muted)]">
                        Learning Objective
                      </span>
                      <p className="mt-0.5 leading-snug text-[var(--ml-text-body)]">
                        {tpl.learningObjective}
                      </p>
                    </div>

                    <div>
                      <span className="text-[10.5px] font-semibold uppercase tracking-wide text-[var(--ml-text-muted)]">
                        Expected Behavior
                      </span>
                      <p className="mt-0.5 leading-snug text-[var(--ml-text-body)]">
                        {tpl.expectedBehavior}
                      </p>
                    </div>

                    <div>
                      <span className="text-[10.5px] font-semibold uppercase tracking-wide text-[var(--ml-text-muted)]">
                        Suggested Measurements
                      </span>
                      <ul className="mt-1 space-y-1 text-[11px] leading-snug text-[var(--ml-text-body)]">
                        {tpl.suggestedMeasurements.map((m, idx) => (
                          <li key={idx} className="flex items-start gap-1.5">
                            <span
                              className="mt-1.5 h-1 w-1 rounded-full bg-[var(--ml-accent)] shrink-0"
                              aria-hidden="true"
                            />
                            <span>{m}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {tpl.modelLimitationNote && (
                      <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-2 text-[11px] leading-snug text-amber-800 dark:text-amber-200">
                        {tpl.modelLimitationNote}
                      </div>
                    )}
                  </div>

                  <div className="mt-4 pt-1">
                    <button
                      type="button"
                      onClick={() => onOpenTemplate(tpl)}
                      className="inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--ml-accent)] px-3 text-xs font-semibold text-[var(--ml-on-accent)] hover:bg-[var(--ml-accent-hover)] transition-colors cursor-pointer"
                    >
                      <span>Open Editable Copy</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
