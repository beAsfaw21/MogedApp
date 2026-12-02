import { ArrowRight } from 'lucide-react';
import type { AppRoute } from '../../components/layout/Navbar';
import { ResilientImage } from '../../components/ui/ResilientImage';
import { engineeringApplications } from '../../content/applications';
import { getChapterById } from '../../content/registry/curriculumRegistry';

interface ApplicationsViewProps {
  onNavigate: (route: AppRoute, options?: { chapterId?: string }) => void;
}

export function ApplicationsView({ onNavigate }: ApplicationsViewProps) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <h1 className="font-display text-3xl font-bold text-white">
          Engineering Applications
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
          Explore how Fourier transforms, analytic I/Q envelopes, linear/angle modulation, and AWGN link budgets operate inside real aerospace, optical, radar, and cellular hardware.
        </p>
      </div>

      <div className="mt-10 grid gap-8 md:grid-cols-2">
        {engineeringApplications.map((app) => (
          <article
            key={app.id}
            className="flex flex-col justify-between overflow-hidden rounded-xl border border-slate-800 bg-[#0b1120]"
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
                <div className="text-xs font-medium text-cyan-400">{app.domain}</div>
                <h2 className="mt-1.5 font-display text-xl font-bold text-white">
                  {app.title}
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
                  {app.summary}
                </p>

                <div className="mt-5 grid grid-cols-3 gap-3 border-y border-slate-800/80 py-4">
                  {app.typicalParameters.map((param) => (
                    <div key={param.label}>
                      <div className="text-[11px] text-slate-400">{param.label}</div>
                      <div className="mt-0.5 font-mono text-xs font-semibold text-white tabular-nums">
                        {param.value}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-4 space-y-3 text-xs leading-relaxed">
                  <div>
                    <span className="font-semibold text-slate-200">Engineering Challenge: </span>
                    <span className="text-slate-400">{app.engineeringChallenge}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-200">Theoretical Link: </span>
                    <span className="text-slate-400">{app.systemRole}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 bg-[#070b16] px-6 py-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span>Chapters:</span>
                {app.relatedChapterIds.map((chId) => {
                  const ch = getChapterById(chId);
                  if (!ch) return null;
                  return (
                    <button
                      key={chId}
                      type="button"
                      onClick={() => onNavigate('chapter-detail', { chapterId: chId })}
                      className="font-mono text-cyan-400 hover:text-cyan-300 hover:underline cursor-pointer"
                    >
                      Ch {ch.number}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => onNavigate('laboratory')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200 hover:text-cyan-300 cursor-pointer"
              >
                <span>Simulate Concepts in Lab</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
