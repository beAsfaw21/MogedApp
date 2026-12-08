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
        <div className="grid grid-cols-2 gap-x-5 gap-y-7 md:grid-cols-12 md:gap-x-10 lg:gap-x-12">
          <div className="col-span-2 md:col-span-6">
            <div className="flex items-center gap-3">
              <MogedLabLogoMark
                size="md"
                className="border-[#2dd4bf]/45 bg-[#0f1d32] shadow-none group-hover:border-[#2dd4bf]/70 dark:border-[#59465a]/75 dark:bg-[#211926] dark:group-hover:border-[#35c6c8]/65"
              />
              <div>
                <div className="font-display text-lg sm:text-[22px] font-bold tracking-[-0.025em] text-white dark:text-[#f8f2f7] leading-tight">
                  <span className="font-extrabold">Moged</span>
                  <span className="font-medium tracking-[-0.01em] text-[#2dd4bf] dark:bg-gradient-to-r dark:from-[#5eead4] dark:to-[#35c6c8] dark:bg-clip-text dark:text-transparent">
                    Lab
                  </span>{' '}
                  <span className="font-medium text-[0.86em] text-[#cbd5e1] dark:text-[#dfd5e8] tracking-normal">
                    (ሞገድ)
                  </span>
                </div>
                <div className="mt-0.5 text-[11.5px] font-normal tracking-[0.055em] text-[#9fb0c7] dark:text-[#a89db4]">
                  Communications Engineering Studio
                </div>
              </div>
            </div>
            <div
              aria-hidden="true"
              className="mt-3.5 h-px w-16 bg-gradient-to-r from-[#2dd4bf]/65 via-[#4e678f]/45 to-transparent dark:from-[#47d3d5]/65 dark:via-[#9d7da5]/40 dark:to-transparent"
            />
            <p className="mt-3.5 max-w-[40ch] text-[13.5px] sm:text-[14px] leading-[1.68] text-[#bfd0e4] dark:text-[#a49bad]">
              An interactive Electrical and Computer Engineering platform built to help students understand the theory, visualize the science, and verify communication systems through real numerical simulation.
            </p>
          </div>

          <div className="md:col-span-3 lg:pl-2">
            <h3 className="font-display text-[14.5px] sm:text-[15px] font-semibold tracking-[0.015em] text-white dark:text-[#f7f1f6]">
              Platform
            </h3>
            <div
              aria-hidden="true"
              className="mt-2 h-[1.5px] w-7 rounded-full bg-gradient-to-r from-[#2dd4bf]/75 to-transparent dark:from-[#47d3d5]/70"
            />
            <ul className="mt-2.5 space-y-0.5 sm:space-y-1 text-[13.5px] sm:text-[14px] font-normal text-[#cbd5e1] dark:text-[#c4bcd0]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('chapters')}
                  className="inline-flex min-h-[44px] sm:min-h-[32px] items-center text-left hover:text-[#5eead4] hover:underline underline-offset-4 decoration-[#2dd4bf]/50 dark:decoration-[#47d3d5]/45 transition-colors duration-150 cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35c6c8]"
                >
                  Chapters
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('laboratory')}
                  className="inline-flex min-h-[44px] sm:min-h-[32px] items-center text-left hover:text-[#5eead4] hover:underline underline-offset-4 decoration-[#2dd4bf]/50 dark:decoration-[#47d3d5]/45 transition-colors duration-150 cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35c6c8]"
                >
                  Interactive Laboratory
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('media-lab')}
                  className="inline-flex min-h-[44px] sm:min-h-[32px] items-center text-left hover:text-[#5eead4] hover:underline underline-offset-4 decoration-[#2dd4bf]/50 dark:decoration-[#47d3d5]/45 transition-colors duration-150 cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35c6c8]"
                >
                  Real-World Media Lab
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('tradeoffs')}
                  className="inline-flex min-h-[44px] sm:min-h-[32px] items-center text-left hover:text-[#5eead4] hover:underline underline-offset-4 decoration-[#2dd4bf]/50 dark:decoration-[#47d3d5]/45 transition-colors duration-150 cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35c6c8]"
                >
                  Engineering Trade-off Lab
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('applications')}
                  className="inline-flex min-h-[44px] sm:min-h-[32px] items-center text-left hover:text-[#5eead4] hover:underline underline-offset-4 decoration-[#2dd4bf]/50 dark:decoration-[#47d3d5]/45 transition-colors duration-150 cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35c6c8]"
                >
                  Engineering Applications
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('assessments')}
                  className="inline-flex min-h-[44px] sm:min-h-[32px] items-center text-left hover:text-[#5eead4] hover:underline underline-offset-4 decoration-[#2dd4bf]/50 dark:decoration-[#47d3d5]/45 transition-colors duration-150 cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35c6c8]"
                >
                  Chapter Assessments
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 lg:pl-2">
            <h3 className="font-display text-[14.5px] sm:text-[15px] font-semibold tracking-[0.015em] text-white dark:text-[#f7f1f6]">
              Reference &amp; Docs
            </h3>
            <div
              aria-hidden="true"
              className="mt-2 h-[1.5px] w-7 rounded-full bg-gradient-to-r from-[#2dd4bf]/75 to-transparent dark:from-[#47d3d5]/70"
            />
            <ul className="mt-2.5 space-y-0.5 sm:space-y-1 text-[13.5px] sm:text-[14px] font-normal text-[#cbd5e1] dark:text-[#c4bcd0]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('resources')}
                  className="inline-flex min-h-[44px] sm:min-h-[32px] items-center text-left hover:text-[#5eead4] hover:underline underline-offset-4 decoration-[#2dd4bf]/50 dark:decoration-[#47d3d5]/45 transition-colors duration-150 cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35c6c8]"
                >
                  Reference &amp; Equation Sheet
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('architecture')}
                  className="inline-flex min-h-[44px] sm:min-h-[32px] items-center text-left hover:text-[#5eead4] hover:underline underline-offset-4 decoration-[#2dd4bf]/50 dark:decoration-[#47d3d5]/45 transition-colors duration-150 cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35c6c8]"
                >
                  Expansion &amp; AI Guide
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('architecture')}
                  className="inline-flex min-h-[44px] sm:min-h-[32px] items-center text-left hover:text-[#5eead4] hover:underline underline-offset-4 decoration-[#2dd4bf]/50 dark:decoration-[#47d3d5]/45 transition-colors duration-150 cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35c6c8]"
                >
                  Free-Tier &amp; Cost Notes
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-7 sm:mt-9 border-t border-[var(--ml-border-footer)] dark:border-t-0 dark:pt-0 pt-4 text-[12px] sm:text-[12.5px] tracking-[0.015em] text-[#90a4be] dark:text-[#91879c]">
          <div
            aria-hidden="true"
            className="hidden dark:block mb-4 h-px w-full bg-gradient-to-r from-[#59465a]/45 via-[#59465a]/25 to-transparent"
          />
          <p>MogedLab (ሞገድ) — Interactive Engineering Learning &amp; Simulation Platform.</p>
        </div>
      </div>
    </footer>
  );
}
