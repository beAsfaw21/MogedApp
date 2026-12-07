import { type ReactNode } from 'react';
import { BookOpen, Compass, Home, PlayCircle } from 'lucide-react';
import type { AppRoute } from '../components/layout/Navbar';
import type { NavigateFn } from '../content/resourceNavigation';

export type MobileTabKey = 'home' | 'learn' | 'media' | 'explore';

interface MobileAppShellProps {
  activeRoute: AppRoute;
  onNavigate: NavigateFn;
  children: ReactNode;
}

const ROUTE_SECTION_LABELS: Record<AppRoute, string> = {
  home: 'Signal Studio',
  chapters: 'Curriculum',
  'chapter-detail': 'Chapter Lab',
  laboratory: 'Signal Lab',
  'media-lab': 'Media Lab',
  applications: 'Applications',
  resources: 'Library',
  tradeoffs: 'Trade-off Lab',
  assessments: 'Quizzes',
  architecture: 'Architecture',
};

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
  const headerSubtitle = ROUTE_SECTION_LABELS[activeRoute];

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
    // Explore opens Applications by default whenever entering Explore from another destination;
    // when already inside an Explore destination (Applications / Resources / Trade-off Lab), keep it.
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
    <div className="flex min-h-screen flex-col bg-[#060913] text-slate-100 pb-[calc(5rem+env(safe-area-inset-bottom,0px))]">
      {/* Distinctive compact shared engineering header */}
      <header className="relative overflow-hidden border-b border-slate-800/90 bg-gradient-to-b from-[#0a1224] via-[#070d1b] to-[#060a15] px-3.5">
        {/* Subtle carrier-wave backdrop pattern (purely structural, zero text clutter) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 400 56"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-35"
        >
          <defs>
            <linearGradient id="mogedHeaderWaveGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#06b6d4" stopOpacity="0" />
              <stop offset="45%" stopColor="#22d3ee" stopOpacity="0.28" />
              <stop offset="78%" stopColor="#38bdf8" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#06b6d4" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M 110 28 Q 126 12, 142 28 T 174 28 T 206 28 T 238 28 T 270 28 T 302 28 T 334 28 T 366 28 T 398 28"
            fill="none"
            stroke="url(#mogedHeaderWaveGrad)"
            strokeWidth="1.25"
          />
          <line
            x1="0"
            y1="28"
            x2="400"
            y2="28"
            stroke="rgba(148, 163, 184, 0.08)"
            strokeDasharray="3 4"
            strokeWidth="1"
          />
        </svg>

        <div className="relative mx-auto flex h-14 max-w-xl items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="group inline-flex min-h-[44px] items-center gap-2.5 cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 rounded-lg"
          >
            {/* Precision Oscilloscope Wave Crest Emblem */}
            <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-cyan-400/35 bg-[#0b1326] shadow-inner shadow-cyan-500/15 transition-colors group-hover:border-cyan-400/65">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-5 w-5"
              >
                <defs>
                  <linearGradient id="mogedLogoStroke" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#38bdf8" />
                    <stop offset="50%" stopColor="#22d3ee" />
                    <stop offset="100%" stopColor="#818cf8" />
                  </linearGradient>
                </defs>
                <line
                  x1="2"
                  y1="12"
                  x2="22"
                  y2="12"
                  stroke="rgba(148, 163, 184, 0.25)"
                  strokeWidth="1"
                />
                <path
                  d="M2.5 12 C4.5 12, 5.5 6.5, 7.5 6.5 C9.5 6.5, 10 17.5, 12 17.5 C14 17.5, 14.5 5, 16.5 5 C18.5 5, 19.5 12, 21.5 12"
                  fill="none"
                  stroke="url(#mogedLogoStroke)"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>

            <span className="font-display text-[19px] font-bold tracking-tight text-white whitespace-nowrap">
              Moged<span className="text-cyan-400">Lab</span>
            </span>
          </button>

          <span className="min-w-0 truncate text-right font-mono text-[12px] min-[360px]:text-[13px] font-medium tracking-tight text-cyan-300/90">
            {headerSubtitle}
          </span>
        </div>

        {/* Crisp bottom accent hairline */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-cyan-400/45 to-transparent"
        />
      </header>

      <main className="mx-auto w-full max-w-xl flex-1 px-3.5 pt-3.5 pb-6 min-w-0">
        {children}
      </main>

      {/* Fixed 4-destination mobile app bottom bar: Home, Learn, Media, Explore */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 inset-x-0 z-40 border-t border-slate-800/90 bg-[#070b16]/95 backdrop-blur-md pb-safe"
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
                    ? 'text-cyan-300 bg-cyan-500/10'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 inset-x-4 h-[2.5px] rounded-b-full bg-cyan-400"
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
