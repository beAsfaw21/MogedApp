import { useMemo, useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, Cpu, Radio, SlidersHorizontal } from 'lucide-react';
import { BeginnerApplicationsView } from '../../components/applications/BeginnerApplicationsView';
import type { AppRoute } from '../../components/layout/Navbar';
import { ResilientImage } from '../../components/ui/ResilientImage';
import { engineeringApplications } from '../../content/applications';
import {
  getExperimentByApplicationId,
  getExperimentById,
} from '../../content/experiments/experimentRegistry';
import { getChapterById } from '../../content/registry/curriculumRegistry';
import type { EngineeringApplication } from '../../types/curriculum';

type ApplicationsViewMode = 'beginner' | 'advanced';

interface ApplicationsViewProps {
  onNavigate: (route: AppRoute, options?: { chapterId?: string }) => void;
  onSimulateApplication: (app: EngineeringApplication) => void;
}

const CHAPTER_FILTERS = [
  { id: 'all', label: 'All Systems' },
  { id: 'dc-ch1', label: 'Ch 1 · Signals & Pulses' },
  { id: 'dc-ch2', label: 'Ch 2 · AM, DSB & SSB' },
  { id: 'dc-ch3', label: 'Ch 3 · Angle Modulation' },
  { id: 'dc-ch4', label: 'Ch 4 · AWGN Links' },
];

export function ApplicationsView({
  onNavigate,
  onSimulateApplication,
}: ApplicationsViewProps) {
  const [viewMode, setViewMode] = useState<ApplicationsViewMode>('beginner');
  const [selectedChapterFilter, setSelectedChapterFilter] = useState<string>('all');
  const [expandedChainIds, setExpandedChainIds] = useState<Record<string, boolean>>({});

  const filteredApplications = useMemo(() => {
    if (selectedChapterFilter === 'all') return engineeringApplications;
    return engineeringApplications.filter((app) =>
      app.relatedChapterIds.includes(selectedChapterFilter)
    );
  }, [selectedChapterFilter]);

  const toggleChain = (appId: string) => {
    setExpandedChainIds((prev) => ({ ...prev, [appId]: !prev[appId] }));
  };

  return (
    <main className="moged-container py-5 sm:py-8 lg:py-10">
      {/* Top Hero Banner — Matches TradeoffLabView Studio Header on Desktop, Compact on Mobile */}
      <header className="rounded-2xl border border-slate-200 bg-white shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] p-4 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 sm:gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-4xl min-w-0">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-cyan-700 dark:text-cyan-400">
              <Radio className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">
                Real-World Communication Systems · Explore. Understand. Simulate.
              </span>
            </div>
            <h1 className="mt-1.5 sm:mt-2 font-display text-[26px] sm:text-[38px] lg:text-[42px] leading-tight font-bold text-slate-900 dark:text-white">
              Engineering Applications
            </h1>
            <p className="mt-2 sm:mt-3 text-[15px] sm:text-[18px] leading-[1.6] sm:leading-[1.7] text-slate-600 dark:text-slate-300">
              {viewMode === 'beginner'
                ? 'Discover how everyday technologies—satellites, radar, fiber internet, mobile networks, radio, and SDR—carry signals from place to place, why engineers start with intuitive methods, and how to test each one in the laboratory.'
                : 'Explore how Fourier transforms, analytic I/Q envelopes, linear/angle modulation, and AWGN link budgets operate inside real aerospace, optical, radar, and cellular hardware. Launch any system directly in the Interactive Laboratory with its calibrated link model.'}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 sm:gap-4 border-t border-slate-200 dark:border-slate-800 pt-3 sm:pt-4 text-left lg:border-t-0 lg:border-l lg:pl-6 lg:pt-0 shrink-0">
            <div>
              <div className="font-mono text-lg sm:text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                {filteredApplications.length}/{engineeringApplications.length}
              </div>
              <div className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">Systems Shown</div>
            </div>
            <div>
              <div className="font-mono text-lg sm:text-2xl font-bold text-cyan-700 dark:text-cyan-400 tabular-nums">
                6
              </div>
              <div className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">Guided Labs</div>
            </div>
            <div>
              <div className="font-mono text-lg sm:text-2xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                12
              </div>
              <div className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">Free Resources</div>
            </div>
          </div>
        </div>

        {/* Bottom Control Bar: Level Toggle + Horizontally Scrollable Chapter Filters on Mobile */}
        <div className="mt-4 sm:mt-6 flex flex-col-reverse gap-3 sm:gap-4 border-t border-slate-200 dark:border-slate-800 pt-4 sm:pt-5 lg:flex-row lg:items-center lg:justify-between">
          <div
            className="flex flex-nowrap items-center gap-1.5 overflow-x-auto rounded-lg bg-slate-100 border border-slate-200 dark:bg-[#070b16] p-1.5 dark:border-slate-800/80 max-w-full [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:w-fit md:flex-wrap"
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
                  onClick={() => setSelectedChapterFilter(f.id)}
                  className={`min-h-[44px] rounded-md px-3 sm:px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-cyan-700 text-white dark:bg-cyan-500 dark:text-slate-950 font-semibold'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          <div
            className="grid grid-cols-2 rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-[#070b16] p-1 w-full md:inline-flex md:w-fit shrink-0"
            role="group"
            aria-label="Application explanation level"
          >
            <button
              type="button"
              onClick={() => setViewMode('beginner')}
              aria-pressed={viewMode === 'beginner'}
              className={`min-h-[44px] rounded-md px-3 sm:px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'beginner'
                  ? 'bg-cyan-700 text-white dark:bg-cyan-500 dark:text-slate-950'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              Beginner Level
            </button>
            <button
              type="button"
              onClick={() => setViewMode('advanced')}
              aria-pressed={viewMode === 'advanced'}
              className={`min-h-[44px] rounded-md px-3 sm:px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'advanced'
                  ? 'bg-cyan-700 text-white dark:bg-cyan-500 dark:text-slate-950'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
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
        <div className="mt-5 sm:mt-8 grid gap-4 sm:gap-7 md:grid-cols-2 xl:grid-cols-3">
          {filteredApplications.map((app) => {
          const isChainOpen = Boolean(expandedChainIds[app.id]);
          const linkedExp = app.experimentId
            ? getExperimentById(app.experimentId)
            : getExperimentByApplicationId(app.id);
          return (
            <article
              key={app.id}
              className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs hover:border-slate-300 dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] transition-colors dark:hover:border-slate-700 min-w-0"
            >
              <div className="min-w-0">
                {app.imageUrl && (
                  <div className="aspect-[16/9] w-full overflow-hidden bg-slate-100 dark:bg-slate-900">
                    <ResilientImage
                      src={app.imageUrl}
                      alt={app.title}
                      fallbackTitle={app.domain}
                      className="h-full w-full"
                    />
                  </div>
                )}
                <div className="p-4 sm:p-6 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm font-medium text-cyan-700 dark:text-cyan-400">{app.domain}</div>
                    {linkedExp ? (
                      <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
                        Lab: {linkedExp.experimentTitle}
                      </div>
                    ) : (
                      app.labPreset && (
                        <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
                          {app.labPreset.modulation.toUpperCase()} · {app.labPreset.demodulation}
                        </div>
                      )
                    )}
                  </div>

                  <h2 className="mt-2 font-display text-lg sm:text-[22px] font-bold text-slate-900 dark:text-white leading-snug">
                    {app.title}
                  </h2>
                  <p className="mt-2 sm:mt-3 text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300">
                    {app.summary}
                  </p>

                  {/* Unboxed middot-separated concepts */}
                  <div className="mt-3 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    {app.keyConcepts.join(' · ')}
                  </div>

                  <div className="mt-4 sm:mt-5 grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3 border-y border-slate-200 dark:border-slate-800/80 py-3.5 sm:py-4">
                    {app.typicalParameters.map((param) => (
                      <div key={param.label} className="min-w-0">
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{param.label}</div>
                        <div className="mt-0.5 font-mono text-xs sm:text-sm font-semibold text-slate-900 dark:text-white tabular-nums truncate">
                          {param.value}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-3.5 sm:mt-4 space-y-2.5 sm:space-y-3 text-sm leading-relaxed">
                    <div>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">Engineering Challenge: </span>
                      <span className="text-slate-600 dark:text-slate-300">{app.engineeringChallenge}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">Theoretical Link: </span>
                      <span className="text-slate-600 dark:text-slate-300">{app.systemRole}</span>
                    </div>
                  </div>

                  {/* Interactive Expandable Signal-Chain Breakdown */}
                  {app.signalChainSteps && app.signalChainSteps.length > 0 && (
                    <div className="mt-4 sm:mt-5 border-t border-slate-200 dark:border-slate-800/80 pt-3.5 sm:pt-4">
                      <button
                        type="button"
                        onClick={() => toggleChain(app.id)}
                        aria-expanded={isChainOpen}
                        className="flex min-h-[44px] w-full items-center justify-between text-left text-sm font-semibold text-slate-700 hover:text-cyan-700 dark:text-slate-200 dark:hover:text-cyan-300 cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-2 min-w-0">
                          <Cpu className="h-4 w-4 shrink-0 text-cyan-700 dark:text-cyan-400" aria-hidden="true" />
                          <span className="truncate">Signal Chain &amp; DSP Architecture (4 Stages)</span>
                        </span>
                        {isChainOpen ? (
                          <ChevronUp className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                        )}
                      </button>

                      {isChainOpen && (
                        <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                          {app.signalChainSteps.map((step) => (
                            <div
                              key={step.stage}
                              className="rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#070b16] p-3.5"
                            >
                              <div className="font-mono text-xs font-semibold text-cyan-700 dark:text-cyan-300">
                                {step.stage}
                              </div>
                              <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300">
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

              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2.5 sm:gap-3 border-t border-slate-200 bg-slate-50 dark:border-slate-800/80 dark:bg-[#070b16] px-4 py-3.5 sm:px-6 sm:py-4">
                <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                  <span>Chapters:</span>
                  {app.relatedChapterIds.map((chId) => {
                    const ch = getChapterById(chId);
                    if (!ch) return null;
                    return (
                      <button
                        key={chId}
                        type="button"
                        onClick={() => onNavigate('chapter-detail', { chapterId: chId })}
                        className="min-h-[44px] sm:min-h-[36px] px-1.5 font-mono text-cyan-700 hover:text-cyan-800 dark:text-cyan-400 dark:hover:text-cyan-300 hover:underline cursor-pointer"
                      >
                        Ch {ch.number}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => onSimulateApplication(app)}
                  data-experiment-id={linkedExp?.experimentId ?? ''}
                  aria-label={
                    linkedExp
                      ? `Simulate ${app.title} in ${linkedExp.experimentTitle}`
                      : `Simulate ${app.title} in Laboratory`
                  }
                  className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-lg border border-cyan-600/40 bg-cyan-50 px-4 py-2 text-sm font-semibold text-cyan-800 transition-colors hover:bg-cyan-700 hover:text-white dark:border-cyan-500/40 dark:bg-cyan-500/10 dark:text-cyan-300 dark:hover:bg-cyan-500 dark:hover:text-slate-950 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                  <span>Simulate in Laboratory</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </article>
          );
        })}
        </div>
      )}
    </main>
  );
}
