import type { AppRoute } from './Navbar';
import { MogedLabLogoMark } from '../ui/MogedLabLogo';

interface FooterProps {
  onNavigate: (route: AppRoute, options?: { chapterId?: string }) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="relative border-t ml-footer py-8 sm:py-10 lg:py-12 dark:border-t-0 dark:pt-0 dark:max-md:pb-3 dark:pb-8 dark:sm:pb-10 text-[#f1f5f9]">
      {/* Dark mode mobile curved wave crest bridging body into Midnight Aubergine footer */}
      <div aria-hidden="true" className="hidden dark:block md:hidden relative px-4 pt-1 pb-2">
        <div className="h-px w-full bg-gradient-to-r from-transparent via-[#a88bbe]/45 to-transparent" />
        <svg
          viewBox="0 0 400 22"
          preserveAspectRatio="none"
          className="mx-auto -mt-[11px] block h-5 w-full max-w-sm"
        >
          <defs>
            <linearGradient id="mlMobileFooterCrest" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#a88bbe" stopOpacity="0" />
              <stop offset="28%" stopColor="#a88bbe" stopOpacity="0.58" />
              <stop offset="50%" stopColor="#79cfc8" stopOpacity="0.78" />
              <stop offset="72%" stopColor="#a88bbe" stopOpacity="0.58" />
              <stop offset="100%" stopColor="#a88bbe" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M 10 11 L 128 11 C 146 11, 152 4, 166 4 C 180 4, 186 18, 200 18 C 214 18, 220 4, 234 4 C 248 4, 254 11, 272 11 L 390 11"
            fill="none"
            stroke="url(#mlMobileFooterCrest)"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {/* Dark mode desktop subtle waveform-inspired top transition separator (md+) */}
      <div aria-hidden="true" className="hidden md:dark:block relative mb-7 sm:mb-9">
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

      <div className="ml-mobile-footer-surface dark:max-md:mx-3 dark:max-md:overflow-hidden dark:max-md:relative dark:max-md:rounded-[22px]">
        {/* Subtle mobile Dark Mode background waveform motif behind brand header */}
        <svg
          aria-hidden="true"
          viewBox="0 0 400 96"
          preserveAspectRatio="none"
          className="pointer-events-none hidden dark:block md:hidden absolute inset-x-0 top-0 h-24 w-full opacity-70"
        >
          <defs>
            <linearGradient id="mlMobileFooterBgWave" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#a88bbe" stopOpacity="0" />
              <stop offset="32%" stopColor="#a88bbe" stopOpacity="0.2" />
              <stop offset="68%" stopColor="#79cfc8" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#79cfc8" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M 0 54 Q 44 36, 88 54 T 176 54 Q 214 28, 252 54 T 340 54 T 400 54"
            fill="none"
            stroke="url(#mlMobileFooterBgWave)"
            strokeWidth="1.25"
          />
          <line
            x1="16"
            y1="54"
            x2="384"
            y2="54"
            stroke="#d2b9dc"
            strokeOpacity="0.1"
            strokeDasharray="3 6"
            strokeWidth="0.75"
          />
        </svg>

        <div className="moged-container relative z-10 dark:max-md:px-4 dark:max-md:pt-4.5 dark:max-md:pb-4">
          <div className="grid grid-cols-2 gap-x-5 gap-y-7 dark:max-md:gap-y-3.5 md:grid-cols-12 md:gap-x-10 lg:gap-x-12">
            <div className="col-span-2 md:col-span-6">
              <div className="flex items-center gap-3 dark:max-md:gap-2.5">
                <MogedLabLogoMark
                  size="md"
                  className="border-[#2dd4bf]/45 bg-[#0f1d32] shadow-none group-hover:border-[#2dd4bf]/70 dark:border-[#59465a]/75 dark:bg-[#211926] dark:group-hover:border-[#35c6c8]/65 dark:max-md:border-[#a88bbe]/45 dark:max-md:bg-[#19121e]/95"
                />
                <div className="min-w-0">
                  <div className="font-display text-lg sm:text-[22px] dark:max-md:text-[18.5px] font-bold tracking-[-0.025em] text-white dark:text-[#f8f2f7] dark:max-md:text-[#f4eff5] leading-tight">
                    <span className="font-extrabold">Moged</span>
                    <span className="font-medium tracking-[-0.01em] text-[#2dd4bf] dark:bg-gradient-to-r dark:from-[#5eead4] dark:to-[#35c6c8] dark:bg-clip-text dark:text-transparent dark:max-md:from-[#79cfc8] dark:max-md:to-[#a88bbe]">
                      Lab
                    </span>{' '}
                    <span className="font-medium text-[0.86em] text-[#cbd5e1] dark:text-[#dfd5e8] dark:max-md:text-[#d9cde0] tracking-normal">
                      (ሞገድ)
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11.5px] dark:max-md:text-[10.5px] min-[360px]:dark:max-md:text-[11.5px] font-normal tracking-[0.055em] dark:max-md:tracking-[0.025em] min-[360px]:dark:max-md:tracking-[0.04em] text-[#9fb0c7] dark:text-[#a89db4] dark:max-md:text-[#beb2c2] whitespace-nowrap">
                    Communications Engineering Studio
                  </div>
                </div>
              </div>
              <div
                aria-hidden="true"
                className="mt-3.5 dark:max-md:mt-2.5 h-px w-16 bg-gradient-to-r from-[#2dd4bf]/65 via-[#4e678f]/45 to-transparent dark:from-[#47d3d5]/65 dark:via-[#9d7da5]/40 dark:to-transparent dark:max-md:from-[#79cfc8]/70 dark:max-md:via-[#a88bbe]/55"
              />
              <p className="mt-3.5 dark:max-md:mt-2 max-w-[40ch] text-[13.5px] sm:text-[14px] dark:max-md:text-[12.5px] leading-[1.68] dark:max-md:leading-[1.52] text-[#bfd0e4] dark:text-[#a49bad] dark:max-md:text-[#beb2c2]">
                An interactive Electrical and Computer Engineering platform built to help students understand the theory, visualize the science, and verify communication systems through real numerical simulation.
              </p>
            </div>

            <div className="dark:max-md:col-span-2 dark:max-md:border-t dark:max-md:border-[rgba(210,185,220,0.16)] dark:max-md:pt-3 md:col-span-3 lg:pl-2">
              <h3 className="font-display text-[14.5px] sm:text-[15px] dark:max-md:text-[13.5px] font-semibold tracking-[0.015em] dark:max-md:tracking-[0.02em] text-white dark:text-[#f7f1f6] dark:max-md:text-[#f4eff5]">
                Platform
              </h3>
              <div
                aria-hidden="true"
                className="mt-2 dark:max-md:mt-1 h-[1.5px] w-7 rounded-full bg-gradient-to-r from-[#2dd4bf]/75 to-transparent dark:from-[#47d3d5]/70 dark:max-md:from-[#79cfc8]/75 dark:max-md:via-[#a88bbe]/50"
              />
              <ul className="mt-2.5 space-y-0.5 sm:space-y-1 dark:max-md:mt-1 dark:max-md:grid dark:max-md:grid-cols-2 dark:max-md:gap-x-2.5 dark:max-md:gap-y-0 dark:max-md:space-y-0 text-[13.5px] sm:text-[14px] dark:max-md:text-[12px] min-[360px]:dark:max-md:text-[12.5px] min-[390px]:dark:max-md:text-[13px] font-normal text-[#cbd5e1] dark:text-[#c4bcd0] dark:max-md:text-[#beb2c2]">
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('chapters')}
                    className="inline-flex min-h-[44px] sm:min-h-[32px] dark:max-md:min-h-[44px] dark:max-md:w-full dark:max-md:py-1 items-center text-left hover:text-[#5eead4] dark:max-md:hover:text-[#79cfc8] hover:underline underline-offset-4 decoration-[#2dd4bf]/50 dark:decoration-[#47d3d5]/45 dark:max-md:decoration-[#a88bbe]/55 transition-colors duration-150 cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35c6c8] dark:max-md:focus-visible:outline-[#79cfc8]"
                  >
                    Chapters
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('laboratory')}
                    className="inline-flex min-h-[44px] sm:min-h-[32px] dark:max-md:min-h-[44px] dark:max-md:w-full dark:max-md:py-1 items-center text-left hover:text-[#5eead4] dark:max-md:hover:text-[#79cfc8] hover:underline underline-offset-4 decoration-[#2dd4bf]/50 dark:decoration-[#47d3d5]/45 dark:max-md:decoration-[#a88bbe]/55 transition-colors duration-150 cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35c6c8] dark:max-md:focus-visible:outline-[#79cfc8]"
                  >
                    Interactive Laboratory
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('media-lab')}
                    className="inline-flex min-h-[44px] sm:min-h-[32px] dark:max-md:min-h-[44px] dark:max-md:w-full dark:max-md:py-1 items-center text-left hover:text-[#5eead4] dark:max-md:hover:text-[#79cfc8] hover:underline underline-offset-4 decoration-[#2dd4bf]/50 dark:decoration-[#47d3d5]/45 dark:max-md:decoration-[#a88bbe]/55 transition-colors duration-150 cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35c6c8] dark:max-md:focus-visible:outline-[#79cfc8]"
                  >
                    Real-World Media Lab
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('tradeoffs')}
                    className="inline-flex min-h-[44px] sm:min-h-[32px] dark:max-md:min-h-[44px] dark:max-md:w-full dark:max-md:py-1 items-center text-left hover:text-[#5eead4] dark:max-md:hover:text-[#79cfc8] hover:underline underline-offset-4 decoration-[#2dd4bf]/50 dark:decoration-[#47d3d5]/45 dark:max-md:decoration-[#a88bbe]/55 transition-colors duration-150 cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35c6c8] dark:max-md:focus-visible:outline-[#79cfc8]"
                  >
                    Engineering Trade-off Lab
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('applications')}
                    className="inline-flex min-h-[44px] sm:min-h-[32px] dark:max-md:min-h-[44px] dark:max-md:w-full dark:max-md:py-1 items-center text-left hover:text-[#5eead4] dark:max-md:hover:text-[#79cfc8] hover:underline underline-offset-4 decoration-[#2dd4bf]/50 dark:decoration-[#47d3d5]/45 dark:max-md:decoration-[#a88bbe]/55 transition-colors duration-150 cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35c6c8] dark:max-md:focus-visible:outline-[#79cfc8]"
                  >
                    Engineering Applications
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('assessments')}
                    className="inline-flex min-h-[44px] sm:min-h-[32px] dark:max-md:min-h-[44px] dark:max-md:w-full dark:max-md:py-1 items-center text-left hover:text-[#5eead4] dark:max-md:hover:text-[#79cfc8] hover:underline underline-offset-4 decoration-[#2dd4bf]/50 dark:decoration-[#47d3d5]/45 dark:max-md:decoration-[#a88bbe]/55 transition-colors duration-150 cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35c6c8] dark:max-md:focus-visible:outline-[#79cfc8]"
                  >
                    Chapter Assessments
                  </button>
                </li>
              </ul>
            </div>

            <div className="dark:max-md:col-span-2 dark:max-md:border-t dark:max-md:border-[rgba(210,185,220,0.16)] dark:max-md:pt-3 md:col-span-3 lg:pl-2">
              <h3 className="font-display text-[14.5px] sm:text-[15px] dark:max-md:text-[13.5px] font-semibold tracking-[0.015em] dark:max-md:tracking-[0.02em] text-white dark:text-[#f7f1f6] dark:max-md:text-[#f4eff5]">
                Reference &amp; Docs
              </h3>
              <div
                aria-hidden="true"
                className="mt-2 dark:max-md:mt-1 h-[1.5px] w-7 rounded-full bg-gradient-to-r from-[#2dd4bf]/75 to-transparent dark:from-[#47d3d5]/70 dark:max-md:from-[#79cfc8]/75 dark:max-md:via-[#a88bbe]/50"
              />
              <ul className="mt-2.5 space-y-0.5 sm:space-y-1 dark:max-md:mt-1 dark:max-md:grid dark:max-md:grid-cols-2 dark:max-md:gap-x-2.5 dark:max-md:gap-y-0 dark:max-md:space-y-0 text-[13.5px] sm:text-[14px] dark:max-md:text-[12px] min-[360px]:dark:max-md:text-[12.5px] min-[390px]:dark:max-md:text-[13px] font-normal text-[#cbd5e1] dark:text-[#c4bcd0] dark:max-md:text-[#beb2c2]">
                <li className="dark:max-md:col-span-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('resources')}
                    className="inline-flex min-h-[44px] sm:min-h-[32px] dark:max-md:min-h-[44px] dark:max-md:w-full dark:max-md:py-1 items-center text-left hover:text-[#5eead4] dark:max-md:hover:text-[#79cfc8] hover:underline underline-offset-4 decoration-[#2dd4bf]/50 dark:decoration-[#47d3d5]/45 dark:max-md:decoration-[#a88bbe]/55 transition-colors duration-150 cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35c6c8] dark:max-md:focus-visible:outline-[#79cfc8]"
                  >
                    Reference &amp; Equation Sheet
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('architecture')}
                    className="inline-flex min-h-[44px] sm:min-h-[32px] dark:max-md:min-h-[44px] dark:max-md:w-full dark:max-md:py-1 items-center text-left hover:text-[#5eead4] dark:max-md:hover:text-[#79cfc8] hover:underline underline-offset-4 decoration-[#2dd4bf]/50 dark:decoration-[#47d3d5]/45 dark:max-md:decoration-[#a88bbe]/55 transition-colors duration-150 cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35c6c8] dark:max-md:focus-visible:outline-[#79cfc8]"
                  >
                    Expansion &amp; AI Guide
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('architecture')}
                    className="inline-flex min-h-[44px] sm:min-h-[32px] dark:max-md:min-h-[44px] dark:max-md:w-full dark:max-md:py-1 items-center text-left hover:text-[#5eead4] dark:max-md:hover:text-[#79cfc8] hover:underline underline-offset-4 decoration-[#2dd4bf]/50 dark:decoration-[#47d3d5]/45 dark:max-md:decoration-[#a88bbe]/55 transition-colors duration-150 cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#35c6c8] dark:max-md:focus-visible:outline-[#79cfc8]"
                  >
                    Free-Tier &amp; Cost Notes
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-7 sm:mt-9 dark:max-md:mt-2.5 border-t border-[var(--ml-border-footer)] dark:border-t-0 dark:pt-0 pt-4 text-[12px] sm:text-[12.5px] dark:max-md:text-[11.5px] tracking-[0.015em] text-[#90a4be] dark:text-[#91879c] dark:max-md:text-[#a89bb0]">
            <div
              aria-hidden="true"
              className="hidden dark:block mb-4 dark:max-md:mb-2.5 h-px w-full bg-gradient-to-r from-[#59465a]/45 via-[#59465a]/25 to-transparent dark:max-md:from-[rgba(210,185,220,0.22)] dark:max-md:via-[rgba(210,185,220,0.14)]"
            />
            <p>MogedLab (ሞገድ) — Interactive Engineering Learning &amp; Simulation Platform.</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
