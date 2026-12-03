import { useMemo, useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, Cpu, SlidersHorizontal } from 'lucide-react';
import type { AppRoute } from '../../components/layout/Navbar';
import { ResilientImage } from '../../components/ui/ResilientImage';
import { engineeringApplications } from '../../content/applications';
import {
  getExperimentByApplicationId,
  getExperimentById,
} from '../../content/experiments/experimentRegistry';
import { getChapterById } from '../../content/registry/curriculumRegistry';
import type { EngineeringApplication } from '../../types/curriculum';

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
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-6 border-b border-slate-800 pb-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          <h1 className="moged-page-title text-white">
            Engineering Applications
          </h1>
          <p className="mt-3 moged-lead text-slate-300">
            See how Fourier transforms, in-phase and quadrature (I/Q) signals, analog and angle modulation, and channel noise calculations work inside real aerospace, optical, radar, and cellular hardware. Open any system in the Interactive Laboratory to test its parameters yourself.
          </p>
        </div>
        <div className="font-mono text-[14px] text-slate-400">
          Showing {filteredApplications.length} of {engineeringApplications.length} systems
        </div>
      </div>

      {/* Chapter / Domain Filter Tabs */}
      <div
        className="mt-6 flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-900 p-1.5 w-fit max-w-full"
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
              className={`min-h-[40px] rounded-lg px-4 py-2 moged-control font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-cyan-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      <div className="mt-8 grid gap-8 md:grid-cols-2">
        {filteredApplications.map((app) => {
          const isChainOpen = Boolean(expandedChainIds[app.id]);
          const linkedExp = app.experimentId
            ? getExperimentById(app.experimentId)
            : getExperimentByApplicationId(app.id);
          return (
            <article
              key={app.id}
              className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-800 bg-[#0b1120] transition-colors hover:border-slate-700"
            >
              <div>
                {app.imageUrl && (
                  <div className="aspect-[16/9] w-full overflow-hidden bg-slate-900">
                    <ResilientImage
                      src={app.imageUrl}
                      alt={app.title}
                      fallbackTitle={app.domain}
                      className="h-full w-full"
                    />
                  </div>
                )}
                <div className="p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="moged-support font-semibold text-cyan-400">{app.domain}</div>
                    {linkedExp ? (
                      <div className="font-mono text-[13px] text-slate-400">
                        Lab: {linkedExp.experimentTitle}
                      </div>
                    ) : (
                      app.labPreset && (
                        <div className="font-mono text-[13px] text-slate-400">
                          {app.labPreset.modulation.toUpperCase()} · {app.labPreset.demodulation}
                        </div>
                      )
                    )}
                  </div>

                  <h2 className="mt-2 moged-card-title text-white">
                    {app.title}
                  </h2>
                  <p className="mt-2.5 moged-body text-slate-300">
                    {app.summary}
                  </p>

                  {/* Unboxed middot-separated concepts */}
                  <div className="mt-3 moged-support text-slate-400">
                    {app.keyConcepts.join(' · ')}
                  </div>

                  <div className="mt-5 grid grid-cols-3 gap-3 border-y border-slate-800/80 py-4">
                    {app.typicalParameters.map((param) => (
                      <div key={param.label}>
                        <div className="text-[13px] text-slate-400">{param.label}</div>
                        <div className="mt-0.5 font-mono text-[15px] font-semibold text-white tabular-nums">
                          {param.value}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 space-y-3 moged-support">
                    <div>
                      <span className="font-semibold text-slate-200">Engineering Challenge: </span>
                      <span className="text-slate-300">{app.engineeringChallenge}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-200">Theory Connection: </span>
                      <span className="text-slate-300">{app.systemRole}</span>
                    </div>
                  </div>

                  {/* Interactive Expandable Signal-Chain Breakdown */}
                  {app.signalChainSteps && app.signalChainSteps.length > 0 && (
                    <div className="mt-5 border-t border-slate-800/80 pt-4">
                      <button
                        type="button"
                        onClick={() => toggleChain(app.id)}
                        aria-expanded={isChainOpen}
                        className="flex min-h-[40px] w-full items-center justify-between py-1 text-left moged-control font-semibold text-slate-200 hover:text-cyan-300 cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-2">
                          <Cpu className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                          <span>Step-by-Step Signal Chain (4 Stages)</span>
                        </span>
                        {isChainOpen ? (
                          <ChevronUp className="h-4 w-4 text-slate-400" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-slate-400" aria-hidden="true" />
                        )}
                      </button>

                      {isChainOpen && (
                        <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                          {app.signalChainSteps.map((step) => (
                            <div
                              key={step.stage}
                              className="rounded-lg border border-slate-800 bg-[#070b16] p-3.5"
                            >
                              <div className="font-mono text-[13px] font-semibold text-cyan-300">
                                {step.stage}
                              </div>
                              <p className="mt-1.5 text-[14px] leading-relaxed text-slate-300">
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

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 bg-[#070b16] px-6 py-4">
                <div className="flex flex-wrap items-center gap-2.5 moged-support text-slate-400">
                  <span>Related Chapters:</span>
                  {app.relatedChapterIds.map((chId) => {
                    const ch = getChapterById(chId);
                    if (!ch) return null;
                    return (
                      <button
                        key={chId}
                        type="button"
                        onClick={() => onNavigate('chapter-detail', { chapterId: chId })}
                        className="min-h-[36px] px-1.5 font-mono text-[14px] text-cyan-400 hover:text-cyan-300 hover:underline cursor-pointer"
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
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-4 py-2 moged-control font-semibold text-cyan-300 transition-colors hover:bg-cyan-500 hover:text-slate-950 whitespace-nowrap shrink-0 cursor-pointer"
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
    </div>
  );
}
