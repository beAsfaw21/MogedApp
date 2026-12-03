import type { AppRoute } from './Navbar';

interface FooterProps {
  onNavigate: (route: AppRoute, options?: { chapterId?: string }) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="border-t border-slate-800/80 bg-[#050811] py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="font-display text-lg font-bold tracking-tight text-white">
              MogedLab <span className="font-normal text-cyan-400">(ሞገድ)</span>
            </div>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-400">
              ሞገድ means wave. An interactive Electrical and Computer Engineering platform built to help students understand the theory, visualize the science, and verify communication systems through real numerical simulation.
            </p>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-slate-200">Platform</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-400">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('chapters')}
                  className="hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  Digital Communications Chapters
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('laboratory')}
                  className="hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  Interactive Laboratory
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('media-lab')}
                  className="hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  Real-World Media Lab
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('tradeoffs')}
                  className="hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  Engineering Trade-off Lab
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('applications')}
                  className="hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  Engineering Applications
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('assessments')}
                  className="hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  Chapter Assessments
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-slate-200">Architecture &amp; Docs</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-400">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('resources')}
                  className="hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  Formula Reference &amp; Glossary
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('architecture')}
                  className="hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  Expansion &amp; AI Integration Guide
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('architecture')}
                  className="hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  Free-Tier Deployment &amp; Cost Notes
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-slate-800/70 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p>MogedLab (ሞገድ) — Interactive Engineering Learning &amp; Simulation Platform.</p>
          <p>Local-first scientific computation in TypeScript · No paid external services required.</p>
        </div>
      </div>
    </footer>
  );
}
