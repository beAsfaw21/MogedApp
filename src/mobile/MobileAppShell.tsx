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
  home: 'Signals & Systems',
  chapters: 'Curriculum',
  'chapter-detail': 'Chapter Lab',
  laboratory: 'Signal Lab',
  'media-lab': 'Media Lab',
  applications: 'Explore · Applications',
  resources: 'Explore · Library',
  tradeoffs: 'Explore · Trade-off Lab',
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
      {/* Compact static mobile header so fixed chrome stays minimal */}
      <header className="border-b border-slate-800/80 bg-[#070b16] px-4">
        <div className="mx-auto flex min-h-[48px] max-w-xl flex-wrap items-center justify-between gap-x-3 gap-y-1 py-1">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="inline-flex min-h-[44px] items-center font-display text-[18px] font-bold tracking-tight text-white cursor-pointer shrink-0"
          >
            MogedLab
          </button>
          <span className="font-mono text-[13px] font-medium text-cyan-300 text-right leading-tight">
            {headerSubtitle}
          </span>
        </div>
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
