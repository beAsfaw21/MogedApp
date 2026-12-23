import { type ReactNode } from 'react';
import { BookOpen, Compass, Home, PlayCircle } from 'lucide-react';
import type { AppRoute } from '../components/layout/Navbar';
import { MogedLabLogoMark } from '../components/ui/MogedLabLogo';
import { ThemeSwitcher } from '../components/ui/ThemeSwitcher';
import type { NavigateFn } from '../content/resourceNavigation';
import { scrollToTopRespectingMotion } from '../utils/motion';
import { formatRouteAnnouncement } from '../utils/a11y';

export type MobileTabKey = 'home' | 'learn' | 'media' | 'explore';

interface MobileAppShellProps {
  activeRoute: AppRoute;
  onNavigate: NavigateFn;
  children: ReactNode;
  compactHeader?: boolean;
  hideChrome?: boolean;
  fullBleed?: boolean;
}

export function resolveMobileTab(activeRoute: AppRoute): MobileTabKey {
  if (activeRoute === 'home') return 'home';
  if (
    activeRoute === 'chapters' ||
    activeRoute === 'chapter-detail'
  ) {
    return 'learn';
  }
  if (activeRoute === 'media-lab') return 'media';
  return 'explore';
}

export function isExploreSubRoute(route: AppRoute): boolean {
  return route === 'applications' || route === 'resources' || route === 'tradeoffs';
}

export function MobileAppShell({
  activeRoute,
  onNavigate,
  children,
  compactHeader = false,
  hideChrome = false,
  fullBleed = false,
}: MobileAppShellProps) {
  const activeTab = resolveMobileTab(activeRoute);

  const handleTabPress = (tab: MobileTabKey) => {
    if (tab === 'home') {
      onNavigate('home');
      return;
    }
    if (tab === 'learn') {
      onNavigate('chapters');
      return;
    }
    if (tab === 'media') {
      onNavigate('media-lab');
      return;
    }
    if (isExploreSubRoute(activeRoute)) {
      scrollToTopRespectingMotion();
      return;
    }
    onNavigate('applications');
  };

  const tabs: Array<{
    key: MobileTabKey;
    label: string;
    icon: typeof Home;
  }> = [
    { key: 'home', label: 'Home', icon: Home },
    { key: 'learn', label: 'Learn', icon: BookOpen },
    { key: 'media', label: 'Media', icon: PlayCircle },
    { key: 'explore', label: 'Explore', icon: Compass },
  ];

  return (
    <div
      className={`flex min-h-[100dvh] flex-col ml-canvas ${
        hideChrome
          ? 'pb-0'
          : fullBleed
          ? 'pb-[calc(4.25rem+env(safe-area-inset-bottom,0px))] dark:pb-[calc(4.75rem+env(safe-area-inset-bottom,0px))]'
          : 'pb-[calc(5rem+env(safe-area-inset-bottom,0px))] dark:pb-[calc(5.75rem+env(safe-area-inset-bottom,0px))]'
      }`}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:rounded-xl focus:border focus:border-[var(--ml-accent)] focus:bg-[var(--ml-bg-surface)] focus:px-3.5 focus:py-2 focus:text-sm focus:font-semibold focus:text-[var(--ml-text-primary)] focus:shadow-lg"
      >
        Skip to main content
      </a>
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {formatRouteAnnouncement(activeRoute)}
      </div>
      {/* Distinctive compact shared engineering header */}
      {!hideChrome && (
      <header
        className={`relative overflow-visible ml-header ${
          compactHeader
            ? 'px-2 pt-[calc(0.25rem+env(safe-area-inset-top,0px))] pb-0.5'
            : 'px-2.5 min-[360px]:px-3 pt-[calc(0.5rem+env(safe-area-inset-top,0px))] pb-1'
        }`}
      >
        <div
          className={`relative mx-auto flex items-center justify-between gap-1.5 min-[360px]:gap-2 overflow-hidden ml-header-surface ${
            compactHeader
              ? 'h-[2.75rem] max-w-none rounded-xl px-2.5'
              : 'h-[3.25rem] max-w-xl sm:max-w-2xl rounded-2xl px-2.5 min-[360px]:px-3'
          }`}
        >
          {/* Light mode inset pale-teal carrier wave */}
          <svg
            aria-hidden="true"
            viewBox="0 0 400 52"
            preserveAspectRatio="none"
            className="pointer-events-none dark:hidden absolute inset-0 h-full w-full"
          >
            <defs>
              <linearGradient id="mlMobileLightHdrWave" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#a9d9cf" stopOpacity="0" />
                <stop offset="28%" stopColor="#d5e3e1" stopOpacity="0.16" />
                <stop offset="68%" stopColor="#a9d9cf" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#a9d9cf" stopOpacity="0" />
              </linearGradient>
            </defs>
            <line
              x1="0"
              y1="30"
              x2="400"
              y2="30"
              stroke="#f7f8f5"
              strokeOpacity="0.1"
              strokeDasharray="3 5"
              strokeWidth="0.75"
            />
            <path
              d="M 105 30 Q 123 16, 141 30 T 177 30 T 213 30 Q 231 15, 249 30 T 285 30 T 321 30 T 357 30 T 393 30"
              fill="none"
              stroke="url(#mlMobileLightHdrWave)"
              strokeWidth="1.25"
            />
          </svg>
          <div
            aria-hidden="true"
            className="pointer-events-none dark:hidden absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-[#d5e3e1]/30 to-transparent"
          />

          {/* Dark mode inset aubergine-to-cyan carrier wave */}
          <svg
            aria-hidden="true"
            viewBox="0 0 400 52"
            preserveAspectRatio="none"
            className="pointer-events-none hidden dark:block absolute inset-0 h-full w-full"
          >
            <defs>
              <linearGradient id="mlMobileHdrWave" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#d8bfd8" stopOpacity="0" />
                <stop offset="28%" stopColor="#d8bfd8" stopOpacity="0.16" />
                <stop offset="68%" stopColor="#47d3d5" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#47d3d5" stopOpacity="0" />
              </linearGradient>
            </defs>
            <line
              x1="0"
              y1="30"
              x2="400"
              y2="30"
              stroke="#f5edf4"
              strokeOpacity="0.09"
              strokeDasharray="3 5"
              strokeWidth="0.75"
            />
            <path
              d="M 88 30 Q 106 16, 124 30 T 160 30 T 196 30 Q 214 15, 232 30 T 268 30 T 304 30 T 340 30 T 376 30"
              fill="none"
              stroke="url(#mlMobileHdrWave)"
              strokeWidth="1.25"
            />
          </svg>
          <div
            aria-hidden="true"
            className="pointer-events-none hidden dark:block absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-[#f5edf4]/20 to-transparent"
          />

          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="relative z-10 group inline-flex min-h-[44px] items-center gap-1.5 min-[360px]:gap-2 cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a9d9cf] dark:focus-visible:outline-[#35c6c8] rounded-lg"
          >
            {/* Precision Oscilloscope Wave Crest Emblem */}
            <MogedLabLogoMark
              size="sm"
              className="border-white/40 bg-[#f7f8f5] shadow-[0_2px_6px_rgba(10,28,31,0.22)] group-hover:border-[#a9d9cf] dark:border-[#745a7a]/65 dark:bg-[#2a1f2e]/90 dark:shadow-none dark:group-hover:border-[#35c6c8]/70"
            />

            <span className="font-display text-[15.5px] min-[360px]:text-[18px] font-extrabold tracking-[-0.025em] text-[#f7f8f5] dark:text-[#f8f2f7] whitespace-nowrap">
              Moged
              <span className="font-medium tracking-[-0.01em] text-[#a9d9cf] dark:bg-gradient-to-r dark:from-[#5eead4] dark:to-[#35c6c8] dark:bg-clip-text dark:text-transparent">
                Lab
              </span>{' '}
              <span className="hidden min-[360px]:inline dark:hidden font-medium text-[0.76em] min-[360px]:text-[0.78em] tracking-normal text-[#d5e3e1]">
                (ሞገድ)
              </span>
            </span>
          </button>

          <div className="relative z-10 shrink-0">
            <ThemeSwitcher compact />
          </div>
        </div>
      </header>
      )}

      <main
        id="main-content"
        tabIndex={-1}
        className={
          fullBleed
            ? 'flex flex-1 min-h-0 w-full flex-col px-0 pt-0.5 pb-1 min-w-0 focus:outline-none'
            : 'mx-auto w-full max-w-xl sm:max-w-2xl flex-1 px-3.5 sm:px-5 pt-3.5 pb-6 min-w-0 focus:outline-none'
        }
      >
        {children}
      </main>

      {/* Fixed 4-destination mobile app bottom bar: Home, Learn, Media, Explore */}
      {!hideChrome && (
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 inset-x-0 z-40 border-t ml-mobile-nav backdrop-blur-md pb-safe dark:pointer-events-none dark:border-t-0 dark:backdrop-blur-none dark:px-3 dark:pt-2 dark:pb-[calc(0.625rem+env(safe-area-inset-bottom,0px))]"
      >
        <div className="ml-mobile-nav-pill mx-auto grid max-w-xl sm:max-w-2xl grid-cols-4 dark:pointer-events-auto dark:max-w-[420px] dark:gap-1 dark:rounded-full dark:p-1.5">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => handleTabPress(tab.key)}
                aria-current={isActive ? 'page' : undefined}
                className={`group relative flex min-h-[58px] dark:min-h-[48px] flex-col items-center justify-center gap-1 px-1 py-1.5 dark:px-1.5 dark:pt-2 dark:pb-1.5 dark:rounded-full text-[12px] dark:text-[11.5px] font-semibold transition-all duration-150 cursor-pointer dark:active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f8c] dark:focus-visible:outline-[#a9d9cf] ${
                  isActive
                    ? 'text-[var(--ml-accent-text)] bg-[#087f8c]/10 dark:bg-[#51415a] dark:text-[#a9d9cf] dark:font-semibold dark:ring-1 dark:ring-inset dark:ring-[rgba(220,200,230,0.18)] dark:shadow-[inset_0_1px_0_rgba(240,226,248,0.14),0_2px_10px_-3px_rgba(169,217,207,0.16)]'
                    : 'text-[var(--ml-text-muted)] hover:text-[var(--ml-text-primary)] dark:font-medium dark:text-[#c7becc] dark:hover:bg-white/[0.04] dark:hover:text-[#f2ecf5]'
                }`}
              >
                {isActive && (
                  <>
                    <span
                      aria-hidden="true"
                      className="absolute top-0 inset-x-5 h-[2px] rounded-b-full bg-[var(--ml-accent)] dark:hidden"
                    />
                    <span
                      aria-hidden="true"
                      className="hidden dark:block absolute top-1 left-1/2 -translate-x-1/2 h-[2px] w-4 rounded-full bg-[#a9d9cf]/85"
                    />
                  </>
                )}
                <Icon
                  className={`h-5 w-5 dark:h-[19px] dark:w-[19px] shrink-0 transition-colors duration-150 ${
                    isActive
                      ? 'dark:text-[#a9d9cf]'
                      : 'dark:text-[#b8aebe] dark:group-hover:text-[#e6ddeb]'
                  }`}
                  strokeWidth={1.9}
                  aria-hidden="true"
                />
                <span className="leading-none">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
      )}
    </div>
  );
}
