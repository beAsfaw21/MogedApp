import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircuitBoard,
  Compass,
  Cpu,
  ExternalLink,
  Library,
  Menu,
  Scale,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { AdvancedApplicationGuideView } from '../components/applications/AdvancedApplicationGuideView';
import { ApplicationHeroVisual } from '../components/applications/ApplicationHeroVisual';
import { BeginnerParameterExplorer } from '../components/applications/BeginnerParameterExplorer';
import { SignalFlowDiagram } from '../components/applications/SignalFlowDiagram';
import { RealMediaTradeoffPanel } from '../components/media/RealMediaTradeoffPanel';
import { TradeoffComparisonModule } from '../components/tradeoffs/TradeoffComparisonModule';
import { HorizontalCarousel } from '../components/ui/HorizontalCarousel';
import { engineeringApplications } from '../content/applications';
import { getBeginnerGuideByApplicationId } from '../content/beginnerApplications';
import {
  EXTERNAL_LIBRARY_CATEGORIES,
  externalLibraryResources,
} from '../content/externalLibrary';
import {
  getAllChapters,
  getChapterById,
} from '../content/registry/curriculumRegistry';
import type { NavigateFn } from '../content/resourceNavigation';
import {
  getAllTradeoffs,
  getTradeoffById,
} from '../content/tradeoffs/tradeoffRegistry';
import type { SharedUploadedMediaState } from '../features/media-lab/MediaLabView';
import type {
  EngineeringApplication,
  ExternalLibraryCategory,
} from '../types/curriculum';
import {
  handleRovingMenuKeyDown,
  handleRovingTabKeyDown,
} from '../utils/a11y';

export type ExploreSectionKey = 'applications' | 'resources' | 'tradeoffs';

interface MobileExploreViewProps {
  activeSection: ExploreSectionKey;
  initialTradeoffId?: string;
  sharedMedia?: SharedUploadedMediaState;
  onSimulateApplication: (app: EngineeringApplication) => void;
  onNavigate: NavigateFn;
}

const EXPLORE_MENU_ITEMS: Array<{
  id: ExploreSectionKey;
  label: string;
  icon: typeof Compass;
}> = [
  { id: 'applications', label: 'Applications', icon: Compass },
  { id: 'resources', label: 'Resources', icon: Library },
  { id: 'tradeoffs', label: 'Trade-off Lab', icon: Scale },
];

const EXPLORE_SECTION_TITLES: Record<ExploreSectionKey, string> = {
  applications: 'Applications',
  resources: 'Reference Library',
  tradeoffs: 'Trade-off Lab',
};

const SHORT_APP_LABELS: Record<string, string> = {
  'app-satellite-comms': 'Satellite',
  'app-radar-systems': 'Radar',
  'app-optical-fiber': 'Optical',
  'app-wireless-mimo': 'MIMO',
  'app-am-fm-broadcast': 'Radio',
  'app-sdr-transceiver': 'SDR',
};

export function MobileExploreView({
  activeSection,
  initialTradeoffId,
  sharedMedia,
  onSimulateApplication,
  onNavigate,
}: MobileExploreViewProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const menuPopoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMenuOpen(false);
  }, [activeSection]);

  useEffect(() => {
    if (!menuOpen) return;

    const focusTimer = window.requestAnimationFrame(() => {
      const items = menuPopoverRef.current?.querySelectorAll<HTMLElement>('[role="menuitemradio"]');
      if (!items || items.length === 0) return;
      const checked = Array.from(items).find((el) => el.getAttribute('aria-checked') === 'true');
      (checked ?? items[0]).focus();
    });

    const handlePointerDown = (e: PointerEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        window.requestAnimationFrame(() => menuButtonRef.current?.focus());
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(focusTimer);
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  return (
    <div className="space-y-4">
      {/* Compact Explore Header + Floating 3-Line Menu */}
      <div
        ref={menuContainerRef}
        className="relative flex items-center justify-between gap-3 px-0.5"
      >
        <div className="min-w-0">
          <div className="ml-kicker !text-[10.5px]">Explore Engineering</div>
          <h1 className="ml-h1 mt-0.5">
            {EXPLORE_SECTION_TITLES[activeSection]}
          </h1>
        </div>

        <button
          ref={menuButtonRef}
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          aria-label="Explore sections menu"
          className={`ml-btn-icon !h-11 !w-11 !rounded-xl shrink-0 ${
            menuOpen
              ? '!border-[var(--ml-accent)] !bg-[var(--ml-accent-soft)] !text-[var(--ml-accent-text)]'
              : ''
          }`}
        >
          {menuOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>

        {menuOpen && (
          <div
            ref={menuPopoverRef}
            role="menu"
            aria-label="Explore destinations"
            className="ml-card ml-popover-enter absolute right-0 top-full z-30 mt-2 w-[204px] max-w-[calc(100vw-2rem)] rounded-2xl border border-[var(--ml-border-strong)] p-1.5 shadow-xl shadow-[#17243a]/10 dark:shadow-2xl dark:shadow-black/70"
          >
            {EXPLORE_MENU_ITEMS.map((item) => {
              const Icon = item.icon;
              const isSelected = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={isSelected}
                  onKeyDown={(e) => handleRovingMenuKeyDown(e, 'vertical')}
                  onClick={() => {
                    setMenuOpen(false);
                    onNavigate(item.id);
                  }}
                  className={`flex min-h-[44px] w-full items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-semibold transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#e3f4f6] text-[#066d78] dark:bg-[#35c6c8]/15 dark:text-[#47d3d5]'
                      : 'text-[#243652] hover:bg-[#edf3fa] hover:text-[#17243a] dark:text-slate-200 dark:hover:bg-[#232b35] dark:hover:text-white'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5 min-w-0">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {isSelected && (
                    <Check className="h-4 w-4 shrink-0 text-[#087f8c] dark:text-[#47d3d5]" aria-hidden="true" />
                  )}
                </button>
              );
            })}
            <div className="my-1 border-t border-[var(--ml-border-subtle)]" />
            <button
              type="button"
              role="menuitem"
              onKeyDown={(e) => handleRovingMenuKeyDown(e, 'vertical')}
              onClick={() => {
                setMenuOpen(false);
                onNavigate('virtual-lab');
              }}
              className="flex min-h-[44px] w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-semibold text-[#243652] hover:bg-[#edf3fa] hover:text-[#17243a] dark:text-slate-200 dark:hover:bg-[#232b35] dark:hover:text-white transition-colors cursor-pointer"
            >
              <CircuitBoard className="h-4 w-4 shrink-0 text-[var(--ml-accent-text)]" aria-hidden="true" />
              <span className="truncate">Virtual Lab</span>
            </button>
          </div>
        )}
      </div>

      {activeSection === 'applications' && (
        <MobileApplicationsPanel
          onSimulateApplication={onSimulateApplication}
          onNavigate={onNavigate}
        />
      )}

      {activeSection === 'resources' && <MobileReferenceLibraryPanel />}

      {activeSection === 'tradeoffs' && (
        <MobileTradeoffsPanel
          initialTradeoffId={initialTradeoffId}
          sharedMedia={sharedMedia}
          onNavigate={onNavigate}
        />
      )}
    </div>
  );
}

function MobileApplicationsPanel({
  onSimulateApplication,
  onNavigate,
}: {
  onSimulateApplication: (app: EngineeringApplication) => void;
  onNavigate: NavigateFn;
}) {
  const [selectedAppId, setSelectedAppId] = useState<string>(
    engineeringApplications[0]?.id ?? 'app-satellite-comms'
  );
  const [mobileLevel, setMobileLevel] = useState<'beginner' | 'advanced'>('beginner');
  const [showTermsAndUses, setShowTermsAndUses] = useState(false);
  const [showHardwareParts, setShowHardwareParts] = useState(false);
  const [showParametersExplorer, setShowParametersExplorer] = useState(false);
  const [showArchitectureDetails, setShowArchitectureDetails] = useState(false);

  const activeApp = useMemo(
    () =>
      engineeringApplications.find((a) => a.id === selectedAppId) ??
      engineeringApplications[0],
    [selectedAppId]
  );
  const guide = activeApp
    ? getBeginnerGuideByApplicationId(activeApp.id)
    : undefined;

  if (!activeApp) return null;

  return (
    <div className="space-y-4">
      {/* Horizontal 6-System Switcher */}
      <div
        className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
        role="tablist"
        aria-label="Choose engineering application"
      >
        {engineeringApplications.map((app) => {
          const active = app.id === activeApp.id;
          return (
            <button
              key={app.id}
              type="button"
              role="tab"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              data-active={active}
              onClick={() => {
                setSelectedAppId(app.id);
                setShowTermsAndUses(false);
                setShowHardwareParts(false);
                setShowParametersExplorer(false);
                setShowArchitectureDetails(false);
              }}
              onKeyDown={(e) => handleRovingTabKeyDown(e)}
              className="ml-chip !min-h-[44px] !px-3.5 shrink-0"
            >
              {SHORT_APP_LABELS[app.id] ?? app.title}
            </button>
          );
        })}
      </div>

      {/* Hero Summary & Simulation Launch */}
      <article key={activeApp.id} className="ml-card ml-tab-panel overflow-hidden rounded-2xl border">
        <ApplicationHeroVisual
          application={activeApp}
          className="aspect-[16/9] w-full border-b border-[var(--ml-border)]"
        />
        <div className="p-4 space-y-3">
          <div className="ml-kicker">
            {activeApp.domain}
          </div>
          <h2 className="ml-h2">
            {activeApp.title}
          </h2>
          <p className="ml-body">
            {guide ? guide.friendlyTagline : activeApp.summary}
          </p>

          <button
            type="button"
            onClick={() => onSimulateApplication(activeApp)}
            className="ml-btn-primary min-h-[48px] w-full rounded-xl px-4 py-2.5 text-sm"
          >
            <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Simulate in Laboratory</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </article>

      {/* Beginner vs. Undergraduate Engineering Depth Switcher */}
      <div
        className="ml-segmented !grid grid-cols-2 w-full"
        role="group"
        aria-label="Application explanation level"
      >
        <button
          type="button"
          onClick={() => setMobileLevel('beginner')}
          aria-pressed={mobileLevel === 'beginner'}
          data-active={mobileLevel === 'beginner'}
          className="ml-segmented-tab !min-h-[44px] w-full"
        >
          Beginner Guide
        </button>
        <button
          type="button"
          onClick={() => setMobileLevel('advanced')}
          aria-pressed={mobileLevel === 'advanced'}
          data-active={mobileLevel === 'advanced'}
          className="ml-segmented-tab !min-h-[44px] w-full"
        >
          Undergraduate Engineering
        </button>
      </div>

      {mobileLevel === 'advanced' ? (
        <AdvancedApplicationGuideView
          application={activeApp}
          onNavigate={onNavigate}
          onSimulateApplication={onSimulateApplication}
          compactHeader
        />
      ) : (
        <>
      {/* Unified Overview & How the System Works */}
      {guide && (
        <section className="ml-card rounded-2xl border p-4 space-y-4">
          <div className="space-y-2.5">
            <h3 className="ml-h3">
              How It Works
            </h3>
            <div className="ml-body space-y-2.5">
              {guide.whatIsIt.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          </div>

          <SignalFlowDiagram
            nodes={guide.flowNodes}
            systemTitle={activeApp.title}
          />

          <ol className="space-y-2.5">
            {guide.howItWorksSteps.map((step, i) => (
              <li
                key={i}
                className="ml-panel flex items-start gap-3 rounded-xl border p-3.5 text-[15px] leading-relaxed text-[var(--ml-text-secondary)]"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)] font-mono text-sm font-bold">
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>

          {/* Expandable Terms & Real-Life Uses */}
          <button
            type="button"
            onClick={() => setShowTermsAndUses((v) => !v)}
            aria-expanded={showTermsAndUses}
            className="ml-btn-secondary w-full justify-between !text-[var(--ml-accent-text)]"
          >
            <span>
              Real-Life Uses &amp; Key Terms ({guide.realWorldUses.length + guide.helpfulTerms.length})
            </span>
            {showTermsAndUses ? (
              <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
          </button>

          {showTermsAndUses && (
            <div className="ml-panel ml-reveal space-y-4 rounded-xl border p-3.5">
              <div>
                <div className="ml-kicker !text-[10.5px]">Real-Life Uses</div>
                <div className="mt-1.5 divide-y divide-[var(--ml-border-subtle)]">
                  {guide.realWorldUses.map((u) => (
                    <div key={u.place} className="py-2.5 first:pt-0 last:pb-0">
                      <div className="text-[15px] font-semibold text-[var(--ml-text-primary)]">{u.place}</div>
                      <p className="ml-body-sm mt-0.5">
                        {u.explanation}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
              <div className="border-t border-[var(--ml-border-subtle)] pt-3">
                <div className="ml-kicker !text-[10.5px] !text-[var(--ml-indigo-text)]">Key Term Definitions</div>
                <div className="mt-1.5 divide-y divide-[var(--ml-border-subtle)]">
                  {guide.helpfulTerms.map((term) => (
                    <div key={term.term} className="py-2.5 first:pt-0 last:pb-0">
                      <div className="text-[15px] font-semibold text-[var(--ml-accent-text)]">
                        {term.term}
                      </div>
                      <p className="ml-body-sm mt-0.5">
                        {term.plainDefinition}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Expandable Key Hardware Parts */}
          <button
            type="button"
            onClick={() => setShowHardwareParts((v) => !v)}
            aria-expanded={showHardwareParts}
            className="ml-btn-secondary w-full justify-between !text-[var(--ml-accent-text)]"
          >
            <span>Key Hardware Parts ({guide.components.length})</span>
            {showHardwareParts ? (
              <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
          </button>

          {showHardwareParts && (
            <div className="ml-panel ml-reveal divide-y divide-[var(--ml-border-subtle)] rounded-xl border px-3.5">
              {guide.components.map((comp) => (
                <div
                  key={comp.name}
                  className="py-3"
                >
                  <div className="text-[15px] font-semibold text-[var(--ml-accent-text)]">
                    {comp.name}
                  </div>
                  <p className="ml-body-sm mt-1">
                    {comp.plainRole}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Recommended Communication Method */}
      {guide && (
        <section className="ml-card rounded-2xl border p-4 space-y-3">
          <div>
            <div className="ml-kicker !text-[10.5px]">
              Recommended Communication Method
            </div>
            <h3 className="ml-h3 mt-0.5">
              {guide.recommendedMethod.methodName}
            </h3>
          </div>
          <p className="ml-callout-accent ml-body-sm">
            {guide.recommendedMethod.whySuitableForBeginners}
          </p>
          <div className="divide-y divide-[var(--ml-border-subtle)] text-sm leading-relaxed text-[var(--ml-text-body)]">
            {guide.recommendedMethod.whatToObserveInSimulation.map((obs) => (
              <div key={obs} className="flex items-start gap-2 py-2 first:pt-0 last:pb-0">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ml-accent)]" aria-hidden="true" />
                <span>{obs}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Technical Parameters, Units & Interactive Calculator (Expandable) */}
      <section className="ml-card rounded-2xl border p-4 space-y-3">
        <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2.5">
          {activeApp.typicalParameters.map((p) => (
            <div
              key={p.label}
              className="ml-metric-tile"
            >
              <div className="ml-label">{p.label}</div>
              <div className="mt-0.5 font-mono text-sm font-semibold text-[var(--ml-text-primary)]">
                {p.value}
              </div>
            </div>
          ))}
        </div>

        {guide && (
          <>
            <button
              type="button"
              onClick={() => setShowParametersExplorer((v) => !v)}
              aria-expanded={showParametersExplorer}
              className="ml-btn-secondary w-full justify-between !text-[var(--ml-accent-text)]"
            >
              <span>Parameter Formulas &amp; Live Calculator ({guide.parameterGuides.length})</span>
              {showParametersExplorer ? (
                <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
            </button>

            {showParametersExplorer && (
              <div className="ml-reveal min-w-0 pt-1">
                <BeginnerParameterExplorer
                  key={activeApp.id}
                  application={activeApp}
                  parameterGuides={guide.parameterGuides}
                  parameterGuidesIntro={guide.parameterGuidesIntro}
                  sandboxIntro={guide.sandboxIntro}
                  onSimulateApplication={onSimulateApplication}
                  hideSectionNumber
                />
              </div>
            )}
          </>
        )}
      </section>

      {/* Expandable Detailed Engineering Challenge & 4-Stage Signal Chain */}
      <section className="ml-card rounded-2xl border p-4 space-y-3">
        <button
          type="button"
          onClick={() => setShowArchitectureDetails((v) => !v)}
          aria-expanded={showArchitectureDetails}
          className="ml-btn-quiet flex !min-h-[44px] w-full justify-between !px-1 text-left"
        >
          <span className="ml-h3 inline-flex items-center gap-2">
            <Cpu className="h-4 w-4 shrink-0 text-[var(--ml-accent-text)]" aria-hidden="true" />
            <span>Technical Architecture &amp; Signal Chain</span>
          </span>
          {showArchitectureDetails ? (
            <ChevronUp className="h-4 w-4 shrink-0 text-[var(--ml-accent-text)]" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0 text-[var(--ml-accent-text)]" aria-hidden="true" />
          )}
        </button>

        {showArchitectureDetails && (
          <div className="ml-reveal space-y-3.5 border-t border-[var(--ml-border)] pt-3 leading-relaxed">
            <div>
              <h4 className="ml-h3">
                Engineering Challenge
              </h4>
              <p className="ml-body mt-1">
                {activeApp.engineeringChallenge}
              </p>
            </div>
            <div className="border-t border-[var(--ml-border)] pt-3">
              <h4 className="ml-h3">
                System Architecture Role
              </h4>
              <p className="ml-body mt-1">{activeApp.systemRole}</p>
            </div>
            {activeApp.signalChainSteps && (
              <div className="border-t border-[var(--ml-border-subtle)] pt-3 space-y-2.5">
                <h4 className="ml-kicker">
                  4-Stage Signal Chain
                </h4>
                <div className="ml-panel divide-y divide-[var(--ml-border-subtle)] rounded-xl border px-3.5">
                  {activeApp.signalChainSteps.map((s, idx) => (
                    <div
                      key={s.stage}
                      className="py-3"
                    >
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-[var(--ml-accent-soft)] px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-[var(--ml-accent-text)]">
                          0{idx + 1}
                        </span>
                        <span className="text-[15px] font-semibold text-[var(--ml-text-primary)]">{s.stage}</span>
                      </div>
                      <p className="ml-body-sm mt-1">
                        {s.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Related Chapters & Educational Resources */}
      <section className="ml-card rounded-2xl border p-4 space-y-3">
        <h3 className="ml-h3">
          Related Chapters &amp; Resources
        </h3>
        <div className="grid grid-cols-1 min-[390px]:grid-cols-2 gap-2.5">
          {activeApp.relatedChapterIds.map((chId) => {
            const ch = getChapterById(chId);
            if (!ch) return null;
            return (
              <button
                key={chId}
                type="button"
                onClick={() => onNavigate('chapter-detail', { chapterId: chId })}
                className="ml-btn-secondary !min-h-[48px] !justify-start !text-left !text-[var(--ml-accent-text)]"
              >
                Ch {ch.number} · {ch.title}
              </button>
            );
          })}
        </div>

        {guide && guide.learnMoreResources.length > 0 && (
          <div className="space-y-2.5 pt-1">
            {guide.learnMoreResources.map((res) => (
              <a
                key={res.url}
                href={res.url}
                target="_blank"
                rel="noopener noreferrer"
                className="relative ml-panel ml-card-interactive flex items-start justify-between gap-3 rounded-xl border p-3.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="ml-kicker !normal-case">
                    {res.actionLabel} · {res.provider}
                  </div>
                  <div className="mt-1 text-[16px] font-semibold leading-snug text-[var(--ml-text-primary)]">
                    {res.title}
                  </div>
                  <span className="sr-only"> (opens in a new tab)</span>
                </div>
                <ExternalLink className="mt-1 h-4 w-4 shrink-0 text-[var(--ml-accent-text)]" aria-hidden="true" />
              </a>
            ))}
          </div>
        )}
      </section>
        </>
      )}
    </div>
  );
}

function MobileReferenceLibraryPanel() {
  const [searchQuery, setSearchQuery] = useState('');
  const [libraryCategory, setLibraryCategory] = useState<'all' | ExternalLibraryCategory>(
    'all'
  );

  const filteredLibrary = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return externalLibraryResources.filter((item) => {
      if (libraryCategory !== 'all' && item.category !== libraryCategory) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.source.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.topics.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [searchQuery, libraryCategory]);

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--ml-text-muted)]"
          aria-hidden="true"
        />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search textbooks, courses, standards..."
          aria-label="Search reference library"
          className="ml-input !min-h-[46px] !rounded-xl !bg-[var(--ml-bg-surface)] w-full !py-2 !pr-10 !pl-10 !text-base"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Clear search"
            className="absolute top-1/2 right-1 -translate-y-1/2 flex h-10 w-10 items-center justify-center text-[var(--ml-text-muted)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <div
        className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
        role="group"
        aria-label="Filter reference library by category"
      >
        {EXTERNAL_LIBRARY_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            aria-pressed={libraryCategory === cat.id}
            onClick={() => setLibraryCategory(cat.id)}
            data-active={libraryCategory === cat.id}
            className="ml-chip !min-h-[44px] !px-3.5 shrink-0"
          >
            {cat.label}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between px-0.5 text-xs font-mono text-[var(--ml-text-muted)]">
        <span>{filteredLibrary.length} curated references</span>
      </div>

      {filteredLibrary.length === 0 ? (
        <div className="ml-card rounded-2xl border p-5 text-center ml-body-sm">
          No reference materials match your search. Try clearing filters.
        </div>
      ) : (
        <HorizontalCarousel
          ariaLabel="Curated engineering references"
          mobileLayout="horizontal-strip"
          recalcKey={`${libraryCategory}-${searchQuery}-${filteredLibrary.length}`}
          hintLabel={`${filteredLibrary.length} Sources`}
        >
          {filteredLibrary.map((res) => (
            <article
              key={res.id}
              className="ml-card ml-card-interactive flex w-[82vw] max-w-[315px] shrink-0 snap-start flex-col justify-between rounded-2xl border p-4 space-y-2.5 min-w-0"
            >
              <div className="space-y-2.5 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="ml-kicker !text-[10.5px]">{res.source}</span>
                  <span className="rounded-md bg-[var(--ml-bg-subtle)] border border-[var(--ml-border)] px-2 py-0.5 font-mono text-[11px] text-[var(--ml-text-muted)]">
                    {res.accessLabel}
                  </span>
                </div>
                <h2 className="ml-h3">
                  {res.title}
                </h2>
                <p className="ml-body-sm">
                  {res.description}
                </p>
              </div>
              <a
                href={res.url}
                target="_blank"
                rel="noopener noreferrer"
                className="relative ml-btn-quiet !min-h-[44px] !px-0 !text-[var(--ml-accent-text)] !font-semibold"
              >
                <span>Open External Resource</span>
                <span className="sr-only"> (opens in a new tab)</span>
                <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
              </a>
            </article>
          ))}
        </HorizontalCarousel>
      )}
    </div>
  );
}

function MobileTradeoffsPanel({
  initialTradeoffId,
  sharedMedia,
  onNavigate,
}: {
  initialTradeoffId?: string;
  sharedMedia?: SharedUploadedMediaState;
  onNavigate: NavigateFn;
}) {
  const allTradeoffs = useMemo(() => getAllTradeoffs(), []);
  const chapters = useMemo(() => getAllChapters(), []);
  const [labMode, setLabMode] = useState<'curriculum' | 'real-media'>('curriculum');
  const [activeId, setActiveId] = useState<string>(
    () => initialTradeoffId || allTradeoffs[0]?.id || ''
  );

  useEffect(() => {
    if (initialTradeoffId) {
      const match = getTradeoffById(initialTradeoffId);
      if (match) {
        setLabMode('curriculum');
        setActiveId(match.id);
      }
    }
  }, [initialTradeoffId]);

  const activeComparison =
    allTradeoffs.find((c) => c.id === activeId) ?? allTradeoffs[0];
  const hasSharedMedia = Boolean(sharedMedia?.audioAsset || sharedMedia?.videoAsset);

  return (
    <div className="space-y-4">
      <div
        className="ml-segmented !grid grid-cols-2 w-full"
        role="group"
        aria-label="Trade-off view mode"
      >
        <button
          type="button"
          aria-pressed={labMode === 'curriculum'}
          onClick={() => setLabMode('curriculum')}
          data-active={labMode === 'curriculum'}
          className="ml-segmented-tab !min-h-[44px] w-full"
        >
          Architecture ({allTradeoffs.length})
        </button>
        <button
          type="button"
          aria-pressed={labMode === 'real-media'}
          onClick={() => setLabMode('real-media')}
          data-active={labMode === 'real-media'}
          className="ml-segmented-tab !min-h-[44px] w-full"
        >
          Real-Media (A–D)
        </button>
      </div>

      {labMode === 'real-media' ? (
        <div key="real-media" className="ml-tab-panel space-y-3.5">
          {!hasSharedMedia && (
            <div className="ml-card rounded-2xl border p-4 space-y-3">
              <p className="ml-body">
                Upload audio or video in Media Lab to test Experiments A–D on your clip.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('media-lab')}
                className="ml-btn-primary min-h-[44px] rounded-xl px-4 text-sm"
              >
                <span>Open Media Lab</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
          <RealMediaTradeoffPanel
            audioAsset={sharedMedia?.audioAsset ?? null}
            videoAsset={sharedMedia?.videoAsset ?? null}
            activeMediaKind={sharedMedia?.mediaKind ?? 'audio'}
          />
        </div>
      ) : (
        <div className="space-y-3.5">
          <div className="flex items-stretch gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {allTradeoffs.map((cmp) => {
              const ch = chapters.find((c) => c.id === cmp.chapterId);
              const selected = cmp.id === activeComparison?.id;
              return (
                <button
                  key={cmp.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setActiveId(cmp.id)}
                  className={`flex min-h-[56px] min-w-[185px] max-w-[265px] flex-col justify-center rounded-xl border px-3.5 py-2 text-left shrink-0 cursor-pointer transition-all ${
                    selected
                      ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)] text-[var(--ml-text-primary)] ring-1 ring-[var(--ml-accent)]/30'
                      : 'ml-card ml-card-interactive text-[var(--ml-text-secondary)]'
                  }`}
                >
                  <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-accent-text)]">
                    Ch {ch?.number ?? '—'}
                  </div>
                  <div className="mt-0.5 text-sm font-semibold leading-snug whitespace-normal">
                    {cmp.title}
                  </div>
                </button>
              );
            })}
          </div>

          {activeComparison && (
            <div key={activeComparison.id} className="ml-tab-panel">
              <TradeoffComparisonModule comparison={activeComparison} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
