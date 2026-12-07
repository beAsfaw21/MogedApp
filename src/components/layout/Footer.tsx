import type { AppRoute } from './Navbar';
import { MogedLabLogoMark } from '../ui/MogedLabLogo';

interface FooterProps {
  onNavigate: (route: AppRoute, options?: { chapterId?: string }) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="border-t ml-footer py-8 sm:py-10 lg:py-12 text-[#f1f5f9]">
      <div className="moged-container">
        <div className="grid grid-cols-2 gap-x-5 gap-y-7 md:grid-cols-4 md:gap-10">
          <div className="col-span-2">
            <div className="flex items-center gap-2.5">
              <MogedLabLogoMark
                size="md"
                className="border-[#2dd4bf]/45 bg-[#0f1d32] shadow-none group-hover:border-[#2dd4bf]/70 dark:border-[#303945] dark:bg-[#141920]"
              />
              <div>
                <div className="font-display text-lg sm:text-xl font-bold tracking-tight text-white dark:text-[#f1f4f8] leading-tight">
                  Moged<span className="text-[#2dd4bf] dark:text-[#47d3d5]">Lab</span>{' '}
                  <span className="font-semibold text-[#5eead4] dark:text-[#9185f6]">(ሞገድ)</span>
                </div>
                <div className="text-xs font-medium italic text-[#9fb0c7] dark:text-[#8793a3]">
                  Communications Engineering Studio
                </div>
              </div>
            </div>
            <p className="mt-3 sm:mt-3.5 max-w-xl text-sm sm:text-base leading-relaxed text-[#cbd5e1] dark:text-[#b5bfcc]">
              An interactive Electrical and Computer Engineering platform built to help students understand the theory, visualize the science, and verify communication systems through real numerical simulation.
            </p>
          </div>

          <div>
            <h3 className="font-display text-sm sm:text-base font-semibold text-white dark:text-[#f1f4f8]">
              Platform
            </h3>
            <ul className="mt-2 sm:mt-3 space-y-0.5 sm:space-y-2 text-sm sm:text-[15px] text-[#cbd5e1] dark:text-[#b5bfcc]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('chapters')}
                  className="inline-flex min-h-[44px] sm:min-h-[34px] items-center text-left hover:text-[#2dd4bf] dark:hover:text-[#47d3d5] transition-colors cursor-pointer"
                >
                  Chapters
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('laboratory')}
                  className="inline-flex min-h-[44px] sm:min-h-[34px] items-center text-left hover:text-[#2dd4bf] dark:hover:text-[#47d3d5] transition-colors cursor-pointer"
                >
                  Interactive Laboratory
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('media-lab')}
                  className="inline-flex min-h-[44px] sm:min-h-[34px] items-center text-left hover:text-[#2dd4bf] dark:hover:text-[#47d3d5] transition-colors cursor-pointer"
                >
                  Real-World Media Lab
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('tradeoffs')}
                  className="inline-flex min-h-[44px] sm:min-h-[34px] items-center text-left hover:text-[#2dd4bf] dark:hover:text-[#47d3d5] transition-colors cursor-pointer"
                >
                  Engineering Trade-off Lab
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('applications')}
                  className="inline-flex min-h-[44px] sm:min-h-[34px] items-center text-left hover:text-[#2dd4bf] dark:hover:text-[#47d3d5] transition-colors cursor-pointer"
                >
                  Engineering Applications
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('assessments')}
                  className="inline-flex min-h-[44px] sm:min-h-[34px] items-center text-left hover:text-[#2dd4bf] dark:hover:text-[#47d3d5] transition-colors cursor-pointer"
                >
                  Chapter Assessments
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-sm sm:text-base font-semibold text-white dark:text-[#f1f4f8]">
              Reference &amp; Docs
            </h3>
            <ul className="mt-2 sm:mt-3 space-y-0.5 sm:space-y-2 text-sm sm:text-[15px] text-[#cbd5e1] dark:text-[#b5bfcc]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('resources')}
                  className="inline-flex min-h-[44px] sm:min-h-[34px] items-center text-left hover:text-[#2dd4bf] dark:hover:text-[#47d3d5] transition-colors cursor-pointer"
                >
                  Reference &amp; Equation Sheet
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('architecture')}
                  className="inline-flex min-h-[44px] sm:min-h-[34px] items-center text-left hover:text-[#2dd4bf] dark:hover:text-[#47d3d5] transition-colors cursor-pointer"
                >
                  Expansion &amp; AI Guide
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('architecture')}
                  className="inline-flex min-h-[44px] sm:min-h-[34px] items-center text-left hover:text-[#2dd4bf] dark:hover:text-[#47d3d5] transition-colors cursor-pointer"
                >
                  Free-Tier &amp; Cost Notes
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-7 sm:mt-9 border-t border-[var(--ml-border-footer)] pt-5 text-xs sm:text-sm text-[#9fb0c7] dark:text-[#8793a3]">
          <p>MogedLab (ሞገድ) — Interactive Engineering Learning &amp; Simulation Platform.</p>
        </div>
      </div>
    </footer>
  );
}
