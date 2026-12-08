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
    <div className="flex min-h-screen flex-col ml-canvas pb-[calc(5rem+env(safe-area-inset-bottom,0px))]">
      {/* Distinctive compact shared engineering header */}
      <header className="relative overflow-hidden border-b ml-header px-3.5">
        {/* Subtle carrier-wave backdrop pattern */}
        <svg
          aria-hidden="true"
          viewBox="0 0 400 56"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full text-[#087f8c]/22 dark:text-[#35c6c8]/18"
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
            className="group inline-flex min-h-[44px] items-center gap-2.5 cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f8c] dark:focus-visible:outline-[#35c6c8] rounded-lg"
          >
            {/* Precision Oscilloscope Wave Crest Emblem */}
            <MogedLabLogoMark
              size="sm"
              className="dark:border-[#343a42] dark:bg-[#1c2026] dark:group-hover:border-[#35c6c8]/70"
            />

            <span className="font-display text-[19px] font-bold tracking-tight text-[var(--ml-text-primary)] whitespace-nowrap">
              Moged<span className="text-[var(--ml-accent-text)]">Lab</span>
            </span>
          </button>

          <ThemeSwitcher compact />
        </div>

        {/* Crisp bottom accent hairline */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#087f8c]/40 to-transparent dark:via-[#35c6c8]/28"
        />
      </header>

      <main className="mx-auto w-full max-w-xl flex-1 px-3.5 pt-3.5 pb-6 min-w-0">
        {children}
      </main>

      {/* Fixed 4-destination mobile app bottom bar: Home, Learn, Media, Explore */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 inset-x-0 z-40 border-t ml-mobile-nav backdrop-blur-md pb-safe"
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
                    ? 'text-[var(--ml-accent-text)] bg-[#087f8c]/10 dark:text-[#47d3d5] dark:bg-[#35c6c8]/[0.07]'
                    : 'text-[var(--ml-text-muted)] hover:text-[var(--ml-text-primary)] dark:text-[#8793a3] dark:hover:text-[#f1f4f8]'
                }`}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 inset-x-5 h-[2px] rounded-b-full bg-[var(--ml-accent)] dark:bg-[#35c6c8]"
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
