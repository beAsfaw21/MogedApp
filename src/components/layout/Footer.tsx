import type { AppRoute } from './Navbar';
import { MogedLabLogoMark } from '../ui/MogedLabLogo';

interface FooterProps {
  onNavigate: (route: AppRoute, options?: { chapterId?: string }) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="border-t ml-footer py-8 sm:py-12 lg:py-14">
      <div className="moged-container">
        <div className="grid grid-cols-2 gap-x-5 gap-y-7 md:grid-cols-4 md:gap-10">
          <div className="col-span-2">
            <div className="flex items-center gap-2.5">
              <MogedLabLogoMark size="md" />
              <div>
                <div className="font-display text-lg sm:text-xl font-bold tracking-tight text-[var(--ml-text-primary)] leading-tight">
                  Moged<span className="text-[var(--ml-accent)] dark:text-cyan-400">Lab</span>{' '}
                  <span className="font-semibold text-[var(--ml-accent-text)] dark:text-cyan-400/90">(ሞገድ)</span>
                </div>
                <div className="text-xs font-medium italic text-[var(--ml-text-muted)]">
                  Communications Engineering Studio
                </div>
              </div>
            </div>
            <p className="mt-3 sm:mt-3.5 max-w-xl text-sm sm:text-base leading-relaxed text-[var(--ml-text-body)] dark:text-slate-400">
              An interactive Electrical and Computer Engineering platform built to help students understand the theory, visualize the science, and verify communication systems through real numerical simulation.
            </p>
          </div>

          <div>
            <h3 className="font-display text-sm sm:text-base font-semibold text-[var(--ml-text-primary)] dark:text-slate-200">
              Platform
            </h3>
            <ul className="mt-2 sm:mt-3.5 space-y-0.5 sm:space-y-2.5 text-sm sm:text-[15px] text-[var(--ml-text-body)] dark:text-slate-400">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('chapters')}
                  className="inline-flex min-h-[44px] sm:min-h-[36px] items-center text-left hover:text-[var(--ml-accent-text)] dark:hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  Chapters
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('laboratory')}
                  className="inline-flex min-h-[44px] sm:min-h-[36px] items-center text-left hover:text-[var(--ml-accent-text)] dark:hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  Interactive Laboratory
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('media-lab')}
                  className="inline-flex min-h-[44px] sm:min-h-[36px] items-center text-left hover:text-[var(--ml-accent-text)] dark:hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  Real-World Media Lab
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('tradeoffs')}
                  className="inline-flex min-h-[44px] sm:min-h-[36px] items-center text-left hover:text-[var(--ml-accent-text)] dark:hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  Engineering Trade-off Lab
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('applications')}
                  className="inline-flex min-h-[44px] sm:min-h-[36px] items-center text-left hover:text-[var(--ml-accent-text)] dark:hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  Engineering Applications
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('assessments')}
                  className="inline-flex min-h-[44px] sm:min-h-[36px] items-center text-left hover:text-[var(--ml-accent-text)] dark:hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  Chapter Assessments
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-sm sm:text-base font-semibold text-[var(--ml-text-primary)] dark:text-slate-200">
              Reference &amp; Docs
            </h3>
            <ul className="mt-2 sm:mt-3.5 space-y-0.5 sm:space-y-2.5 text-sm sm:text-[15px] text-[var(--ml-text-body)] dark:text-slate-400">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('resources')}
                  className="inline-flex min-h-[44px] sm:min-h-[36px] items-center text-left hover:text-[var(--ml-accent-text)] dark:hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  Reference &amp; Equation Sheet
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('architecture')}
                  className="inline-flex min-h-[44px] sm:min-h-[36px] items-center text-left hover:text-[var(--ml-accent-text)] dark:hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  Expansion &amp; AI Guide
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('architecture')}
                  className="inline-flex min-h-[44px] sm:min-h-[36px] items-center text-left hover:text-[var(--ml-accent-text)] dark:hover:text-cyan-300 transition-colors cursor-pointer"
                >
                  Free-Tier &amp; Cost Notes
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-7 sm:mt-10 border-t border-[var(--ml-border-footer)] pt-5 sm:pt-6 text-xs sm:text-sm text-[var(--ml-text-muted)]">
          <p>MogedLab (ሞገድ) — Interactive Engineering Learning &amp; Simulation Platform.</p>
        </div>
      </div>
    </footer>
  );
}
