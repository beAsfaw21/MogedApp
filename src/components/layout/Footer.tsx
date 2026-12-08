import type { AppRoute } from './Navbar';
import { MogedLabLogoMark } from '../ui/MogedLabLogo';

interface FooterProps {
  onNavigate: (route: AppRoute, options?: { chapterId?: string }) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="relative border-t ml-footer py-8 sm:py-10 lg:py-12 dark:border-t-0 dark:pt-0 dark:pb-8 dark:sm:pb-10 text-[#f1f5f9]">
      {/* Dark mode subtle waveform-inspired top transition separator */}
      <div aria-hidden="true" className="hidden dark:block relative mb-7 sm:mb-9">
        <div className="h-px w-full bg-gradient-to-r from-transparent via-[#59465a]/65 to-transparent" />
        <div className="moged-container relative">
          <svg
            viewBox="0 0 640 24"
            preserveAspectRatio="none"
            className="mx-auto -mt-[12.5px] block h-6 w-full max-w-2xl"
          >
            <defs>
              <linearGradient id="mlFooterWaveStroke" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#8d6d94" stopOpacity="0" />
                <stop offset="28%" stopColor="#9d7da5" stopOpacity="0.48" />
                <stop offset="50%" stopColor="#47d3d5" stopOpacity="0.72" />
                <stop offset="72%" stopColor="#9d7da5" stopOpacity="0.48" />
                <stop offset="100%" stopColor="#8d6d94" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              d="M 20 12 L 220 12 C 242 12, 250 4, 266 4 C 282 4, 288 20, 304 20 C 320 20, 326 3, 342 3 C 358 3, 366 12, 388 12 L 620 12"
              fill="none"
              stroke="url(#mlFooterWaveStroke)"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </svg>
        </div>
      </div>

      <div className="moged-container">
        <div className="grid grid-cols-2 gap-x-5 gap-y-7 md:grid-cols-4 md:gap-10 dark:md:gap-12">
          <div className="col-span-2">
            <div className="flex items-center gap-2.5">
              <MogedLabLogoMark
                size="md"
                className="border-[#2dd4bf]/45 bg-[#0f1d32] shadow-none group-hover:border-[#2dd4bf]/70 dark:border-[#59465a]/75 dark:bg-[#211926] dark:group-hover:border-[#35c6c8]/65"
              />
              <div>
                <div className="font-display text-lg sm:text-xl font-bold tracking-tight text-white dark:text-[#f5edf4] leading-tight">
                  Moged<span className="text-[#2dd4bf] dark:text-[#47d3d5]">Lab</span>{' '}
                  <span className="font-semibold text-[#5eead4] dark:text-[#47d3d5]">(ሞገድ)</span>
                </div>
                <div className="text-xs font-medium italic text-[#9fb0c7] dark:text-[#b8afc2]">
                  Communications Engineering Studio
                </div>
              </div>
            </div>
            <p className="mt-3 sm:mt-3.5 max-w-xl dark:max-w-md text-sm sm:text-base dark:sm:text-[15px] leading-relaxed text-[#cbd5e1] dark:text-[#aca4b6]">
              An interactive Electrical and Computer Engineering platform built to help students understand the theory, visualize the science, and verify communication systems through real numerical simulation.
            </p>
          </div>

          <div className="dark:lg:pl-4">
            <h3 className="font-display text-sm sm:text-base font-semibold text-white dark:text-[#f5edf4]">
              Platform
            </h3>
            <ul className="mt-2 sm:mt-3 space-y-0.5 sm:space-y-2 dark:sm:space-y-1.5 text-sm sm:text-[15px] text-[#cbd5e1] dark:text-[#b8afc2]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('chapters')}
                  className="inline-flex min-h-[44px] sm:min-h-[34px] items-center text-left hover:text-[#2dd4bf] dark:hover:text-[#47d3d5] transition-colors cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35c6c8]"
                >
                  Chapters
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('laboratory')}
                  className="inline-flex min-h-[44px] sm:min-h-[34px] items-center text-left hover:text-[#2dd4bf] dark:hover:text-[#47d3d5] transition-colors cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35c6c8]"
                >
                  Interactive Laboratory
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('media-lab')}
                  className="inline-flex min-h-[44px] sm:min-h-[34px] items-center text-left hover:text-[#2dd4bf] dark:hover:text-[#47d3d5] transition-colors cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35c6c8]"
                >
                  Real-World Media Lab
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('tradeoffs')}
                  className="inline-flex min-h-[44px] sm:min-h-[34px] items-center text-left hover:text-[#2dd4bf] dark:hover:text-[#47d3d5] transition-colors cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35c6c8]"
                >
                  Engineering Trade-off Lab
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('applications')}
                  className="inline-flex min-h-[44px] sm:min-h-[34px] items-center text-left hover:text-[#2dd4bf] dark:hover:text-[#47d3d5] transition-colors cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35c6c8]"
                >
                  Engineering Applications
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('assessments')}
                  className="inline-flex min-h-[44px] sm:min-h-[34px] items-center text-left hover:text-[#2dd4bf] dark:hover:text-[#47d3d5] transition-colors cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35c6c8]"
                >
                  Chapter Assessments
                </button>
              </li>
            </ul>
          </div>

          <div className="dark:lg:pl-4">
            <h3 className="font-display text-sm sm:text-base font-semibold text-white dark:text-[#f5edf4]">
              Reference &amp; Docs
            </h3>
            <ul className="mt-2 sm:mt-3 space-y-0.5 sm:space-y-2 dark:sm:space-y-1.5 text-sm sm:text-[15px] text-[#cbd5e1] dark:text-[#b8afc2]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('resources')}
                  className="inline-flex min-h-[44px] sm:min-h-[34px] items-center text-left hover:text-[#2dd4bf] dark:hover:text-[#47d3d5] transition-colors cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35c6c8]"
                >
                  Reference &amp; Equation Sheet
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('architecture')}
                  className="inline-flex min-h-[44px] sm:min-h-[34px] items-center text-left hover:text-[#2dd4bf] dark:hover:text-[#47d3d5] transition-colors cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35c6c8]"
                >
                  Expansion &amp; AI Guide
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('architecture')}
                  className="inline-flex min-h-[44px] sm:min-h-[34px] items-center text-left hover:text-[#2dd4bf] dark:hover:text-[#47d3d5] transition-colors cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35c6c8]"
                >
                  Free-Tier &amp; Cost Notes
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-7 sm:mt-9 border-t border-[var(--ml-border-footer)] pt-5 text-xs sm:text-sm text-[#9fb0c7] dark:text-[#9c92a7]">
          <p>MogedLab (ሞገድ) — Interactive Engineering Learning &amp; Simulation Platform.</p>
        </div>
      </div>
    </footer>
  );
}
