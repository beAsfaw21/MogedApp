import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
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
import { ApplicationHeroVisual } from '../components/applications/ApplicationHeroVisual';
import { BeginnerParameterExplorer } from '../components/applications/BeginnerParameterExplorer';
import { SignalFlowDiagram } from '../components/applications/SignalFlowDiagram';
import { RealMediaTradeoffPanel } from '../components/media/RealMediaTradeoffPanel';
import { TradeoffComparisonModule } from '../components/tradeoffs/TradeoffComparisonModule';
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
  'app-wireless-mimo': '5G MIMO',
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

  useEffect(() => {
    setMenuOpen(false);
  }, [activeSection]);

  useEffect(() => {
    if (!menuOpen) return;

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
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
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
          <h1 className="font-display text-[24px] font-bold leading-[1.18] tracking-tight text-slate-900 dark:text-white">
            {EXPLORE_SECTION_TITLES[activeSection]}
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          aria-label="Explore sections menu"
          className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
            menuOpen
              ? 'border-cyan-600/60 bg-cyan-50 text-cyan-800 dark:border-cyan-500/70 dark:bg-cyan-500/15 dark:text-cyan-300'
              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:text-slate-900 shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:text-slate-200 dark:hover:border-slate-700 dark:hover:text-white dark:shadow-none'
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
            role="menu"
            aria-label="Explore destinations"
            className="absolute right-0 top-full z-30 mt-2 w-[204px] max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl shadow-slate-900/10 dark:border-slate-700/90 dark:bg-[#0b1120] dark:shadow-2xl dark:shadow-black/70"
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
                  onClick={() => {
                    setMenuOpen(false);
                    onNavigate(item.id);
                  }}
                  className={`flex min-h-[44px] w-full items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-semibold transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-cyan-50 text-cyan-800 dark:bg-cyan-500/15 dark:text-cyan-300'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-slate-800/70 dark:hover:text-white'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5 min-w-0">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {isSelected && (
                    <Check className="h-4 w-4 shrink-0 text-cyan-700 dark:text-cyan-300" aria-hidden="true" />
                  )}
                </button>
              );
            })}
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
              onClick={() => {
                setSelectedAppId(app.id);
                setShowTermsAndUses(false);
                setShowHardwareParts(false);
                setShowParametersExplorer(false);
                setShowArchitectureDetails(false);
              }}
              className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'border-cyan-700 bg-cyan-700 text-white dark:border-cyan-500 dark:bg-cyan-500 dark:text-slate-950'
                  : 'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-[#0b1120] dark:text-slate-300'
              }`}
            >
              {SHORT_APP_LABELS[app.id] ?? app.title}
            </button>
          );
        })}
      </div>

      {/* Hero Summary & Simulation Launch */}
      <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none">
        <ApplicationHeroVisual
          application={activeApp}
          className="aspect-[16/9] w-full border-b border-slate-200 dark:border-slate-800/80"
        />
        <div className="p-4 space-y-3">
          <div className="font-mono text-xs uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
            {activeApp.domain}
          </div>
          <h2 className="font-display text-[23px] font-bold text-slate-900 dark:text-white leading-[1.2] tracking-tight">
            {activeApp.title}
          </h2>
          <p className="text-[15px] leading-relaxed text-slate-700 dark:text-slate-200">
            {guide ? guide.friendlyTagline : activeApp.summary}
          </p>

          <button
            type="button"
            onClick={() => onSimulateApplication(activeApp)}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-cyan-700 text-white hover:bg-cyan-800 dark:bg-cyan-500 px-4 py-2.5 text-base font-semibold dark:text-slate-950 dark:hover:bg-cyan-400 cursor-pointer"
          >
            <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Simulate in Laboratory</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </article>

      {/* Unified Overview & How the System Works */}
      {guide && (
        <section className="rounded-2xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none p-4 space-y-4">
          <div className="space-y-2.5">
            <h3 className="font-display text-[19px] font-bold leading-snug text-slate-900 dark:text-white">
              How It Works
            </h3>
            <div className="space-y-2.5 text-[15px] text-slate-700 dark:text-slate-200 leading-relaxed">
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
                className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#070b16] p-3.5 text-[15px] leading-relaxed text-slate-700 dark:text-slate-200"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-cyan-50 text-cyan-700 dark:bg-cyan-500/15 font-mono text-sm font-bold dark:text-cyan-300">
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
            className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 text-cyan-700 dark:border-slate-800 dark:bg-[#070b16] px-3.5 py-2 text-left text-sm font-semibold dark:text-cyan-300 cursor-pointer"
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
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#070b16] p-3.5">
              <div className="space-y-2.5">
                <div className="text-sm font-semibold text-slate-900 dark:text-white">Real-Life Uses</div>
                {guide.realWorldUses.map((u) => (
                  <div key={u.place} className="rounded-lg border border-slate-200 bg-white dark:border-slate-800/80 dark:bg-[#0b1120] p-3">
                    <div className="text-[15px] font-semibold text-slate-900 dark:text-white">{u.place}</div>
                    <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                      {u.explanation}
                    </p>
                  </div>
                ))}
              </div>
              <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-2.5">
                <div className="text-sm font-semibold text-slate-900 dark:text-white">Key Term Definitions</div>
                {guide.helpfulTerms.map((term) => (
                  <div key={term.term}>
                    <div className="text-[15px] font-semibold text-cyan-700 dark:text-cyan-300">
                      {term.term}
                    </div>
                    <p className="mt-0.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                      {term.plainDefinition}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Expandable Key Hardware Parts */}
          <button
            type="button"
            onClick={() => setShowHardwareParts((v) => !v)}
            aria-expanded={showHardwareParts}
            className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 text-cyan-700 dark:border-slate-800 dark:bg-[#070b16] px-3.5 py-2 text-left text-sm font-semibold dark:text-cyan-300 cursor-pointer"
          >
            <span>Key Hardware Parts ({guide.components.length})</span>
            {showHardwareParts ? (
              <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
          </button>

          {showHardwareParts && (
            <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#070b16] p-3.5">
              {guide.components.map((comp) => (
                <div
                  key={comp.name}
                  className="rounded-lg border border-slate-200 bg-white dark:border-slate-800/80 dark:bg-[#0b1120] p-3"
                >
                  <div className="text-[15px] font-semibold text-cyan-700 dark:text-cyan-300">
                    {comp.name}
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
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
        <section className="rounded-2xl border border-cyan-500/40 bg-white shadow-2xs dark:border-cyan-500/35 dark:bg-[#0b1120] dark:shadow-none p-4 space-y-2.5">
          <div className="font-mono text-xs uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
            Recommended Communication Method
          </div>
          <h3 className="font-display text-[19px] font-bold leading-snug text-slate-900 dark:text-white">
            {guide.recommendedMethod.methodName}
          </h3>
          <p className="text-[15px] text-slate-700 dark:text-slate-200 leading-relaxed">
            {guide.recommendedMethod.whySuitableForBeginners}
          </p>
          <div className="pt-1 space-y-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {guide.recommendedMethod.whatToObserveInSimulation.map((obs) => (
              <div key={obs} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-cyan-700 dark:text-cyan-400" aria-hidden="true" />
                <span>{obs}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Technical Parameters, Units & Interactive Calculator (Expandable) */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none p-4 space-y-3">
        <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2.5">
          {activeApp.typicalParameters.map((p) => (
            <div
              key={p.label}
              className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800/80 dark:bg-[#070b16] p-3"
            >
              <div className="text-xs text-slate-500 dark:text-slate-400">{p.label}</div>
              <div className="mt-0.5 font-mono text-sm font-semibold text-slate-900 dark:text-white">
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
              className="flex min-h-[46px] w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 text-cyan-700 dark:border-slate-800 dark:bg-[#070b16] px-3.5 py-2 text-left text-sm font-semibold dark:text-cyan-300 cursor-pointer"
            >
              <span>Parameter Formulas &amp; Live Calculator ({guide.parameterGuides.length})</span>
              {showParametersExplorer ? (
                <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
            </button>

            {showParametersExplorer && (
              <div className="min-w-0 pt-1">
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
      <section className="rounded-2xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none p-4 space-y-3">
        <button
          type="button"
          onClick={() => setShowArchitectureDetails((v) => !v)}
          aria-expanded={showArchitectureDetails}
          className="flex min-h-[44px] w-full items-center justify-between text-left cursor-pointer"
        >
          <span className="inline-flex items-center gap-2 font-display text-[17px] font-bold text-slate-900 dark:text-white">
            <Cpu className="h-4 w-4 shrink-0 text-cyan-700 dark:text-cyan-400" aria-hidden="true" />
            <span>Technical Architecture &amp; Signal Chain</span>
          </span>
          {showArchitectureDetails ? (
            <ChevronUp className="h-4 w-4 shrink-0 text-cyan-700 dark:text-cyan-400" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0 text-cyan-700 dark:text-cyan-400" aria-hidden="true" />
          )}
        </button>

        {showArchitectureDetails && (
          <div className="space-y-3.5 border-t border-slate-200 dark:border-slate-800 pt-3 leading-relaxed">
            <div>
              <h4 className="font-display text-[17px] font-bold text-slate-900 dark:text-white">
                Engineering Challenge
              </h4>
              <p className="mt-1 text-[15px] text-slate-600 dark:text-slate-300">
                {activeApp.engineeringChallenge}
              </p>
            </div>
            <div className="border-t border-slate-200 dark:border-slate-800 pt-3">
              <h4 className="font-display text-[17px] font-bold text-slate-900 dark:text-white">
                System Architecture Role
              </h4>
              <p className="mt-1 text-[15px] text-slate-600 dark:text-slate-300">{activeApp.systemRole}</p>
            </div>
            {activeApp.signalChainSteps && (
              <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-2.5">
                <h4 className="font-display text-[17px] font-bold text-cyan-700 dark:text-cyan-300">
                  4-Stage Signal Chain
                </h4>
                {activeApp.signalChainSteps.map((s) => (
                  <div
                    key={s.stage}
                    className="rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#070b16] p-3.5"
                  >
                    <div className="text-[16px] font-semibold text-slate-900 dark:text-white">{s.stage}</div>
                    <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                      {s.detail}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Related Chapters & Educational Resources */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none p-4 space-y-3">
        <h3 className="font-display text-[19px] font-bold leading-snug text-slate-900 dark:text-white">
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
                className="flex min-h-[48px] items-center rounded-xl border border-slate-200 bg-slate-50 text-cyan-700 hover:border-cyan-600/50 dark:border-slate-800 dark:bg-[#070b16] px-3.5 py-2.5 text-left text-[15px] font-semibold leading-snug dark:text-cyan-300 cursor-pointer"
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
                className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 hover:border-cyan-600/50 dark:border-slate-800 dark:bg-[#070b16] p-3.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-mono text-xs text-cyan-700 dark:text-cyan-400">
                    {res.actionLabel} · {res.provider}
                  </div>
                  <div className="mt-1 text-[16px] font-semibold leading-snug text-slate-900 dark:text-white">
                    {res.title}
                  </div>
                </div>
                <ExternalLink className="mt-1 h-4 w-4 shrink-0 text-cyan-700 dark:text-cyan-400" aria-hidden="true" />
              </a>
            ))}
          </div>
        )}
      </section>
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
          className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search textbooks, courses, standards..."
          aria-label="Search reference library"
          className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:border-cyan-600 dark:border-slate-700 dark:bg-[#0b1120] py-2 pr-10 pl-10 text-base dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-cyan-500 focus:outline-none"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Clear search"
            className="absolute top-1/2 right-1 -translate-y-1/2 flex h-10 w-10 items-center justify-center text-slate-400 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {EXTERNAL_LIBRARY_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setLibraryCategory(cat.id)}
            className={`min-h-[44px] rounded-xl border px-3.5 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              libraryCategory === cat.id
                ? 'border-cyan-600/60 bg-cyan-50 text-cyan-800 dark:border-cyan-500 dark:bg-cyan-500/15 dark:text-cyan-300'
                : 'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-[#0b1120] dark:text-slate-300'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {filteredLibrary.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none p-5 text-center text-sm text-slate-600 dark:text-slate-300">
          No reference materials match your search. Try clearing filters.
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredLibrary.map((res) => (
            <article
              key={res.id}
              className="rounded-2xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none p-4 space-y-2.5"
            >
              <div className="flex flex-wrap items-center gap-2 text-sm font-mono text-cyan-700 dark:text-cyan-400">
                <span>{res.source}</span>
                <span className="text-slate-400 dark:text-slate-500">·</span>
                <span className="text-slate-500 dark:text-slate-400">{res.accessLabel}</span>
              </div>
              <h2 className="font-display text-[19px] font-bold text-slate-900 dark:text-white leading-snug">
                {res.title}
              </h2>
              <p className="text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
                {res.description}
              </p>
              <a
                href={res.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-cyan-700 dark:text-cyan-300"
              >
                <span>Open External Resource</span>
                <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
              </a>
            </article>
          ))}
        </div>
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
      <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none p-1">
        <button
          type="button"
          onClick={() => setLabMode('curriculum')}
          className={`min-h-[44px] rounded-lg text-sm font-semibold cursor-pointer ${
            labMode === 'curriculum'
              ? 'bg-cyan-700 text-white dark:bg-cyan-500 dark:text-slate-950'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          Architecture ({allTradeoffs.length})
        </button>
        <button
          type="button"
          onClick={() => setLabMode('real-media')}
          className={`min-h-[44px] rounded-lg text-sm font-semibold cursor-pointer ${
            labMode === 'real-media'
              ? 'bg-cyan-700 text-white dark:bg-cyan-500 dark:text-slate-950'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          Real-Media (A–E)
        </button>
      </div>

      {labMode === 'real-media' ? (
        <div className="space-y-3.5">
          {!hasSharedMedia && (
            <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none p-4 space-y-3">
              <p className="text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
                Upload audio or video in Media Lab to test Experiments A–E on your clip.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('media-lab')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-cyan-700 text-white hover:bg-cyan-800 dark:bg-cyan-500 px-4 text-sm font-semibold dark:text-slate-950 cursor-pointer"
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
                  onClick={() => setActiveId(cmp.id)}
                  className={`flex min-h-[54px] min-w-[185px] max-w-[265px] flex-col justify-center rounded-xl border px-3.5 py-2 text-left shrink-0 cursor-pointer ${
                    selected
                      ? 'border-cyan-600 bg-cyan-50 text-slate-900 dark:border-cyan-500 dark:bg-cyan-500/15 dark:text-white'
                      : 'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-[#0b1120] dark:text-slate-300'
                  }`}
                >
                  <div className="font-mono text-xs text-cyan-700 dark:text-cyan-400">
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
            <TradeoffComparisonModule comparison={activeComparison} />
          )}
        </div>
      )}
    </div>
  );
}
