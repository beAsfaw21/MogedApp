import type { AppRoute } from './Navbar';
import { MogedLabLogoMark } from '../ui/MogedLabLogo';

interface FooterProps {
  onNavigate: (route: AppRoute, options?: { chapterId?: string }) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="border-t border-slate-200 bg-white py-8 sm:py-12 lg:py-14 dark:border-slate-800/80 dark:bg-[#050811]">
      <div className="moged-container">
        <div className="grid grid-cols-2 gap-x-5 gap-y-7 md:grid-cols-4 md:gap-10">
          <div className="col-span-2">
            <div className="flex items-center gap-2.5">
              <MogedLabLogoMark size="md" />
              <div>
                <div className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
                  Moged<span className="text-cyan-700 dark:text-cyan-400">Lab</span>{' '}
                  <span className="font-semibold text-cyan-700/90 dark:text-cyan-400/90">(ሞገድ)</span>
                </div>
                <div className="text-xs font-medium italic text-slate-500 dark:text-slate-400">
                  Communications Engineering Studio
                </div>
              </div>
            </div>
            <p className="mt-3 sm:mt-3.5 max-w-xl text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-400">
              An interactive Electrical and Computer Engineering platform built to help students understand the theory, visualize the science, and verify communication systems through real numerical simulation.
            </p>
          </div>

          <div>
            <h3 className="font-display text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-200">
              Platform
            </h3>
            <ul className="mt-2 sm:mt-3.5 space-y-0.5 sm:space-y-2.5 text-sm sm:text-[15px] text-slate-600 dark:text-slate-400">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('chapters')}
                  className="inline-flex min-h-[44px] sm:min-h-[36px] items-center text-left hover:text-cyan-700 dark:hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  Chapters
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('laboratory')}
                  className="inline-flex min-h-[44px] sm:min-h-[36px] items-center text-left hover:text-cyan-700 dark:hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  Interactive Laboratory
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('media-lab')}
                  className="inline-flex min-h-[44px] sm:min-h-[36px] items-center text-left hover:text-cyan-700 dark:hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  Real-World Media Lab
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('tradeoffs')}
                  className="inline-flex min-h-[44px] sm:min-h-[36px] items-center text-left hover:text-cyan-700 dark:hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  Engineering Trade-off Lab
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('applications')}
                  className="inline-flex min-h-[44px] sm:min-h-[36px] items-center text-left hover:text-cyan-700 dark:hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  Engineering Applications
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('assessments')}
                  className="inline-flex min-h-[44px] sm:min-h-[36px] items-center text-left hover:text-cyan-700 dark:hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  Chapter Assessments
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-200">
              Reference &amp; Docs
            </h3>
            <ul className="mt-2 sm:mt-3.5 space-y-0.5 sm:space-y-2.5 text-sm sm:text-[15px] text-slate-600 dark:text-slate-400">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('resources')}
                  className="inline-flex min-h-[44px] sm:min-h-[36px] items-center text-left hover:text-cyan-700 dark:hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  Reference &amp; Equation Sheet
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('architecture')}
                  className="inline-flex min-h-[44px] sm:min-h-[36px] items-center text-left hover:text-cyan-700 dark:hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  Expansion &amp; AI Guide
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('architecture')}
                  className="inline-flex min-h-[44px] sm:min-h-[36px] items-center text-left hover:text-cyan-700 dark:hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  Free-Tier &amp; Cost Notes
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-7 sm:mt-10 border-t border-slate-200 pt-5 sm:pt-6 text-xs sm:text-sm text-slate-500 dark:border-slate-800/70">
          <p>MogedLab (ሞገድ) — Interactive Engineering Learning &amp; Simulation Platform.</p>
        </div>
      </div>
    </footer>
  );
}
