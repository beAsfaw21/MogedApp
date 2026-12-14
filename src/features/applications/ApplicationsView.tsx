import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, BookOpen, ChevronDown, ChevronUp, Cpu, Radio, SlidersHorizontal } from 'lucide-react';
import { AdvancedApplicationGuideView } from '../../components/applications/AdvancedApplicationGuideView';
import { BeginnerApplicationsView } from '../../components/applications/BeginnerApplicationsView';
import { HorizontalCarousel } from '../../components/ui/HorizontalCarousel';
import { ResilientImage } from '../../components/ui/ResilientImage';
import { engineeringApplications } from '../../content/applications';
import {
  getExperimentByApplicationId,
  getExperimentById,
} from '../../content/experiments/experimentRegistry';
import { getChapterById } from '../../content/registry/curriculumRegistry';
import type { NavigateFn } from '../../content/resourceNavigation';
import { handleRovingTabKeyDown } from '../../utils/a11y';
import { scrollIntoViewRespectingMotion } from '../../utils/motion';
import type { EngineeringApplication } from '../../types/curriculum';

type ApplicationsViewMode = 'beginner' | 'advanced';

interface ApplicationsViewProps {
  onNavigate: NavigateFn;
  onSimulateApplication: (app: EngineeringApplication) => void;
}

const CHAPTER_FILTERS = [
  { id: 'all', label: 'All Systems' },
  { id: 'dc-ch1', label: 'Ch 1 · Signals & Pulses' },
  { id: 'dc-ch2', label: 'Ch 2 · AM, DSB & SSB' },
  { id: 'dc-ch3', label: 'Ch 3 · Angle Modulation' },
  { id: 'dc-ch4', label: 'Ch 4 · AWGN Links' },
  { id: 'dc-ch5', label: 'Ch 5 · Digital Systems' },
];

export function ApplicationsView({
  onNavigate,
  onSimulateApplication,
}: ApplicationsViewProps) {
  const [viewMode, setViewMode] = useState<ApplicationsViewMode>('beginner');
  const [selectedChapterFilter, setSelectedChapterFilter] = useState<string>('all');
  const [expandedChainIds, setExpandedChainIds] = useState<Record<string, boolean>>({});
  const [selectedAdvancedAppId, setSelectedAdvancedAppId] = useState<string>(
    () => engineeringApplications[0]?.id ?? 'app-satellite-comms'
  );
  const advancedGuideRef = useRef<HTMLDivElement | null>(null);

  const filteredApplications = useMemo(() => {
    if (selectedChapterFilter === 'all') return engineeringApplications;
    return engineeringApplications.filter((app) =>
      app.relatedChapterIds.includes(selectedChapterFilter)
    );
  }, [selectedChapterFilter]);

  useEffect(() => {
    if (
      filteredApplications.length > 0 &&
      !filteredApplications.some((a) => a.id === selectedAdvancedAppId)
    ) {
      setSelectedAdvancedAppId(filteredApplications[0].id);
    }
  }, [filteredApplications, selectedAdvancedAppId]);

  const activeAdvancedApp = useMemo(
    () =>
      filteredApplications.find((a) => a.id === selectedAdvancedAppId) ??
      filteredApplications[0],
    [filteredApplications, selectedAdvancedAppId]
  );

  const toggleChain = (appId: string) => {
    setExpandedChainIds((prev) => ({ ...prev, [appId]: !prev[appId] }));
  };

  const handleSelectAdvancedGuide = (appId: string) => {
    setSelectedAdvancedAppId(appId);
    window.requestAnimationFrame(() => {
      scrollIntoViewRespectingMotion(advancedGuideRef.current, 'start');
    });
  };

  return (
    <div className="moged-container py-5 sm:py-8 lg:py-10">
      {/* Top Hero Banner */}
      <header className="rounded-2xl border ml-feature-band p-4 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 sm:gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-4xl min-w-0">
            <div className="ml-kicker flex items-center gap-2">
              <Radio className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">
                Real-World Communication Systems · Explore. Understand. Simulate.
              </span>
            </div>
            <h1 className="ml-h1 mt-2">
              Engineering Applications
            </h1>
            <p className="ml-body mt-2.5 sm:mt-3 max-w-[65ch]">
              {viewMode === 'beginner'
                ? 'Discover how everyday technologies—satellites, radar, fiber internet, mobile networks, radio, and SDR—carry signals from place to place, why engineers start with intuitive methods, and how to test each one in the laboratory.'
                : 'Explore how Fourier transforms, analytic I/Q envelopes, linear/angle modulation, and AWGN link budgets operate inside real aerospace, optical, radar, and cellular hardware. Launch any system directly in the Interactive Laboratory with its calibrated link model.'}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:gap-3 border-t border-[var(--ml-border)] pt-3.5 sm:pt-4 text-left lg:border-t-0 lg:pt-0 shrink-0">
            <div className="ml-metric-tile !bg-[var(--ml-bg-surface)] !py-2.5 !px-3">
              <div className="font-mono text-lg sm:text-xl font-bold text-[var(--ml-text-primary)] tabular-nums">
                {filteredApplications.length}/{engineeringApplications.length}
              </div>
              <div className="font-mono text-[10px] sm:text-[11px] uppercase tracking-wider text-[var(--ml-text-muted)]">
                Systems
              </div>
            </div>
            <div className="ml-metric-tile !bg-[var(--ml-bg-surface)] !py-2.5 !px-3">
              <div className="font-mono text-lg sm:text-xl font-bold text-[var(--ml-accent-text)] tabular-nums">
                6
              </div>
              <div className="font-mono text-[10px] sm:text-[11px] uppercase tracking-wider text-[var(--ml-text-muted)]">
                Guided Labs
              </div>
            </div>
            <div className="ml-metric-tile !bg-[var(--ml-bg-surface)] !py-2.5 !px-3">
              <div className="font-mono text-lg sm:text-xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                12
              </div>
              <div className="font-mono text-[10px] sm:text-[11px] uppercase tracking-wider text-[var(--ml-text-muted)]">
                Resources
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Control Bar: Level Toggle + Horizontally Scrollable Chapter Filters on Mobile */}
        <div className="mt-4 sm:mt-6 flex flex-col-reverse gap-3 sm:gap-4 border-t border-[var(--ml-border)] pt-4 sm:pt-5 lg:flex-row lg:items-center lg:justify-between">
          <div
            className="ml-segmented flex-nowrap overflow-x-auto no-scrollbar max-w-full md:w-fit md:flex-wrap"
            role="tablist"
            aria-label="Filter applications by chapter"
          >
            {CHAPTER_FILTERS.map((f) => {
              const active = selectedChapterFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  tabIndex={active ? 0 : -1}
                  data-active={active}
                  onClick={() => setSelectedChapterFilter(f.id)}
                  onKeyDown={(e) => handleRovingTabKeyDown(e, 'horizontal', true)}
                  className="ml-segmented-tab min-h-[44px] sm:min-h-[38px] shrink-0"
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          <div
            className="ml-segmented grid grid-cols-2 w-full md:inline-flex md:w-fit shrink-0"
            role="group"
            aria-label="Application explanation level"
          >
            <button
              type="button"
              onClick={() => setViewMode('beginner')}
              aria-pressed={viewMode === 'beginner'}
              data-active={viewMode === 'beginner'}
              className="ml-segmented-tab min-h-[44px] sm:min-h-[38px]"
            >
              Beginner Level
            </button>
            <button
              type="button"
              onClick={() => setViewMode('advanced')}
              aria-pressed={viewMode === 'advanced'}
              data-active={viewMode === 'advanced'}
              className="ml-segmented-tab min-h-[44px] sm:min-h-[38px]"
            >
              Advanced Level
            </button>
          </div>
        </div>
      </header>

      {viewMode === 'beginner' ? (
        <BeginnerApplicationsView
          applications={filteredApplications}
          onNavigate={onNavigate}
          onSimulateApplication={onSimulateApplication}
        />
      ) : (
        <div className="mt-5 sm:mt-8 space-y-6 sm:space-y-8">
          <div>
            <div className="mb-4 flex items-center justify-between gap-2 text-xs font-mono uppercase tracking-wider text-[var(--ml-text-muted)]">
              <span>System Architectures &amp; Undergraduate Engineering Guides</span>
              <span className="tabular-nums">{filteredApplications.length} systems shown</span>
            </div>
            <HorizontalCarousel
              ariaLabel="System architectures"
              mobileLayout="vertical"
              recalcKey={`${selectedChapterFilter}-${filteredApplications.length}`}
              hintLabel={`${filteredApplications.length} Systems`}
            >
              {filteredApplications.map((app) => {
                const isChainOpen = Boolean(expandedChainIds[app.id]);
                const isGuideSelected = activeAdvancedApp?.id === app.id;
                const linkedExp = app.experimentId
                  ? getExperimentById(app.experimentId)
                  : getExperimentByApplicationId(app.id);
                return (
                  <article
                    key={app.id}
                    className={`group flex flex-col justify-between overflow-hidden rounded-2xl border ml-card ml-card-interactive min-w-0 md:w-[440px] lg:w-[485px] xl:w-[515px] md:shrink-0 md:snap-start ${
                      isGuideSelected
                        ? 'border-[var(--ml-accent)] ring-1 ring-[var(--ml-accent)]/35'
                        : ''
                    }`}
                  >
              <div className="min-w-0">
                {app.imageUrl && (
                  <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-[var(--ml-border)] bg-[var(--ml-bg-subtle)]">
                    <ResilientImage
                      src={app.imageUrl}
                      alt={app.title}
                      fallbackTitle={app.domain}
                      className="h-full w-full transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                    <div
                      className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent"
                      aria-hidden="true"
                    />
                  </div>
                )}
                <div className="p-4 sm:p-6 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="ml-kicker">{app.domain}</div>
                    {linkedExp ? (
                      <div className="rounded-md bg-[var(--ml-bg-subtle)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--ml-text-muted)]">
                        Lab: {linkedExp.experimentTitle}
                      </div>
                    ) : (
                      app.labPreset && (
                        <div className="rounded-md bg-[var(--ml-bg-subtle)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--ml-text-muted)]">
                          {app.labPreset.modulation.toUpperCase()} · {app.labPreset.demodulation}
                        </div>
                      )
                    )}
                  </div>

                  <h2 className="ml-h3 mt-2 leading-snug">
                    {app.title}
                  </h2>
                  <p className="ml-body-sm mt-2 sm:mt-3">
                    {app.summary}
                  </p>

                  {/* Unboxed middot-separated concepts */}
                  <div className="mt-3 text-xs font-medium text-[var(--ml-text-muted)]">
                    {app.keyConcepts.join(' · ')}
                  </div>

                  <div className="mt-4 sm:mt-5 grid grid-cols-2 sm:grid-cols-3 gap-2.5 border-y border-[var(--ml-border-subtle)] py-3.5 sm:py-4">
                    {app.typicalParameters.map((param) => (
                      <div key={param.label} className="ml-metric-tile !py-2 !px-3 min-w-0">
                        <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--ml-text-muted)] truncate">
                          {param.label}
                        </div>
                        <div className="mt-0.5 font-mono text-xs sm:text-sm font-semibold text-[var(--ml-text-primary)] tabular-nums truncate">
                          {param.value}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-3.5 sm:mt-4 space-y-2.5 text-sm leading-relaxed">
                    <div>
                      <span className="font-semibold text-[var(--ml-text-primary)]">Engineering Challenge: </span>
                      <span className="text-[var(--ml-text-body)]">{app.engineeringChallenge}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-[var(--ml-text-primary)]">Theoretical Link: </span>
                      <span className="text-[var(--ml-text-body)]">{app.systemRole}</span>
                    </div>
                  </div>

                  {/* Interactive Expandable Signal-Chain Breakdown */}
                  {app.signalChainSteps && app.signalChainSteps.length > 0 && (
                    <div className="mt-4 sm:mt-5 border-t border-[var(--ml-border-subtle)] pt-3.5 sm:pt-4">
                      <button
                        type="button"
                        onClick={() => toggleChain(app.id)}
                        aria-expanded={isChainOpen}
                        className="flex min-h-[44px] w-full items-center justify-between text-left text-sm font-semibold text-[var(--ml-text-secondary)] hover:text-[var(--ml-accent-text)] cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-2 min-w-0">
                          <Cpu className="h-4 w-4 shrink-0 text-[var(--ml-accent)]" aria-hidden="true" />
                          <span className="truncate">Signal Chain &amp; DSP Architecture (4 Stages)</span>
                        </span>
                        {isChainOpen ? (
                          <ChevronUp className="h-4 w-4 shrink-0 text-[var(--ml-text-muted)]" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-4 w-4 shrink-0 text-[var(--ml-text-muted)]" aria-hidden="true" />
                        )}
                      </button>

                      {isChainOpen && (
                        <div className="mt-3 ml-panel rounded-xl border divide-y sm:divide-y-0 sm:grid sm:grid-cols-2 divide-[var(--ml-border-subtle)]">
                          {app.signalChainSteps.map((step, idx) => (
                            <div
                              key={step.stage}
                              className={`p-3.5 ${idx >= 2 ? 'sm:border-t sm:border-[var(--ml-border-subtle)]' : ''} ${idx % 2 === 1 ? 'sm:border-l sm:border-[var(--ml-border-subtle)]' : ''}`}
                            >
                              <div className="font-mono text-xs font-semibold text-[var(--ml-accent-text)]">
                                {step.stage}
                              </div>
                              <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-[var(--ml-text-body)]">
                                {step.detail}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-2.5 border-t border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)] px-4 py-3.5 sm:px-6 sm:py-4">
                <div className="flex flex-wrap items-center gap-1.5 text-sm text-[var(--ml-text-muted)]">
                  <span>Chapters:</span>
                  {app.relatedChapterIds.map((chId) => {
                    const ch = getChapterById(chId);
                    if (!ch) return null;
                    return (
                      <button
                        key={chId}
                        type="button"
                        onClick={() => onNavigate('chapter-detail', { chapterId: chId })}
                        className="ml-btn-quiet !px-2 font-mono text-[var(--ml-accent-text)] hover:underline"
                      >
                        Ch {ch.number}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSelectAdvancedGuide(app.id)}
                    aria-pressed={isGuideSelected}
                    className={
                      isGuideSelected
                        ? 'ml-btn-secondary !border-[var(--ml-accent)] !text-[var(--ml-accent-text)] min-h-[44px] w-full sm:w-auto justify-center whitespace-nowrap'
                        : 'ml-btn-secondary min-h-[44px] w-full sm:w-auto justify-center whitespace-nowrap'
                    }
                  >
                    <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{isGuideSelected ? 'Viewing Guide Below' : 'Open Engineering Guide'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onSimulateApplication(app)}
                    data-experiment-id={linkedExp?.experimentId ?? ''}
                    aria-label={
                      linkedExp
                        ? `Simulate ${app.title} in ${linkedExp.experimentTitle}`
                        : `Simulate ${app.title} in Laboratory`
                    }
                    className="ml-btn-primary min-h-[44px] w-full sm:flex-1 rounded-xl px-4 py-2 text-sm whitespace-nowrap"
                  >
                    <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                    <span>Simulate in Lab</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
          </HorizontalCarousel>
          </div>

          {activeAdvancedApp && (
            <div ref={advancedGuideRef} id="advanced-guide-workspace" className="scroll-mt-24">
              <AdvancedApplicationGuideView
                application={activeAdvancedApp}
                onNavigate={onNavigate}
                onSimulateApplication={onSimulateApplication}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
