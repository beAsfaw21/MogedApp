import { type ReactNode } from 'react';
import { BookOpen, Compass, Home, PlayCircle } from 'lucide-react';
import type { AppRoute } from '../components/layout/Navbar';
import { MogedLabLogoMark } from '../components/ui/MogedLabLogo';
import { ThemeSwitcher } from '../components/ui/ThemeSwitcher';
import type { NavigateFn } from '../content/resourceNavigation';

export type MobileTabKey = 'home' | 'learn' | 'media' | 'explore';

interface MobileAppShellProps {
  activeRoute: AppRoute;
  onNavigate: NavigateFn;
  children: ReactNode;
}

export function resolveMobileTab(activeRoute: AppRoute): MobileTabKey {
  if (activeRoute === 'home') return 'home';
  if (
    activeRoute === 'chapters' ||
    activeRoute === 'chapter-detail' ||
    activeRoute === 'assessments'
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
      window.scrollTo({ top: 0, behavior: 'smooth' });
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
    <div className="flex min-h-screen flex-col bg-[#f4f7fb] text-slate-900 dark:bg-[#060913] dark:text-slate-100 pb-[calc(5rem+env(safe-area-inset-bottom,0px))]">
      {/* Distinctive compact shared engineering header */}
      <header className="relative overflow-hidden border-b border-slate-200/90 bg-gradient-to-b from-white via-[#f8fbff] to-[#eef4fc] px-3.5 dark:border-slate-800/90 dark:from-[#0a1224] dark:via-[#070d1b] dark:to-[#060a15]">
        {/* Subtle carrier-wave backdrop pattern */}
        <svg
          aria-hidden="true"
          viewBox="0 0 400 56"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full text-cyan-700/20 dark:text-cyan-400/35"
        >
          <path
            d="M 110 28 Q 126 12, 142 28 T 174 28 T 206 28 T 238 28 T 270 28 T 302 28 T 334 28 T 366 28 T 398 28"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.25"
          />
          <line
            x1="0"
            y1="28"
            x2="400"
            y2="28"
            stroke="currentColor"
            strokeDasharray="3 4"
            strokeWidth="0.75"
            opacity="0.35"
          />
        </svg>

        <div className="relative mx-auto flex h-14 max-w-xl items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="group inline-flex min-h-[44px] items-center gap-2.5 cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-500 rounded-lg"
          >
            {/* Precision Oscilloscope Wave Crest Emblem */}
            <MogedLabLogoMark size="sm" />

            <span className="font-display text-[19px] font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
              Moged<span className="text-cyan-700 dark:text-cyan-400">Lab</span>
            </span>
          </button>

          <ThemeSwitcher compact />
        </div>

        {/* Crisp bottom accent hairline */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-cyan-600/35 to-transparent dark:via-cyan-400/45"
        />
      </header>

      <main className="mx-auto w-full max-w-xl flex-1 px-3.5 pt-3.5 pb-6 min-w-0">
        {children}
      </main>

      {/* Fixed 4-destination mobile app bottom bar: Home, Learn, Media, Explore */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 inset-x-0 z-40 border-t border-slate-200/95 bg-white/95 backdrop-blur-md pb-safe dark:border-slate-800/90 dark:bg-[#070b16]/95"
      >
        <div className="mx-auto grid max-w-xl grid-cols-4">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => handleTabPress(tab.key)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex min-h-[58px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer ${
                  isActive
                    ? 'text-cyan-700 bg-cyan-500/8 dark:text-cyan-300 dark:bg-cyan-500/10'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 inset-x-4 h-[2.5px] rounded-b-full bg-cyan-600 dark:bg-cyan-400"
                  />
                )}
                <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span className="leading-none">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
