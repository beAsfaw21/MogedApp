import { useEffect, useState, type ReactNode } from 'react';
import { BookOpen, Compass, Home, LayoutGrid, SlidersHorizontal } from 'lucide-react';
import type { AppRoute } from '../components/layout/Navbar';
import type { NavigateFn } from '../content/resourceNavigation';

export type MobileTabKey = 'home' | 'learn' | 'lab' | 'explore' | 'more';

interface MobileAppShellProps {
  activeRoute: AppRoute;
  moreHubOpen: boolean;
  onSetMoreHubOpen: (open: boolean) => void;
  onNavigate: NavigateFn;
  children: ReactNode;
}

const ROUTE_SECTION_LABELS: Record<AppRoute, string> = {
  home: 'Signals & Systems',
  chapters: 'Curriculum',
  'chapter-detail': 'Lesson Reader',
  laboratory: 'Signal Lab',
  applications: 'Applications',
  'media-lab': 'Media Lab',
  resources: 'Resources',
  tradeoffs: 'Trade-offs',
  assessments: 'Quizzes',
  architecture: 'Architecture',
};

export function resolveMobileTab(activeRoute: AppRoute, moreHubOpen: boolean): MobileTabKey {
  if (moreHubOpen) return 'more';
  if (activeRoute === 'home') return 'home';
  if (activeRoute === 'chapters' || activeRoute === 'chapter-detail') return 'learn';
  if (activeRoute === 'laboratory') return 'lab';
  if (activeRoute === 'applications' || activeRoute === 'media-lab') return 'explore';
  return 'more';
}

export function MobileAppShell({
  activeRoute,
  moreHubOpen,
  onSetMoreHubOpen,
  onNavigate,
  children,
}: MobileAppShellProps) {
  const [lastExploreRoute, setLastExploreRoute] = useState<'applications' | 'media-lab'>(
    activeRoute === 'media-lab' ? 'media-lab' : 'applications'
  );

  useEffect(() => {
    if (activeRoute === 'applications' || activeRoute === 'media-lab') {
      setLastExploreRoute(activeRoute);
    }
  }, [activeRoute]);

  const activeTab = resolveMobileTab(activeRoute, moreHubOpen);
  const headerSubtitle = moreHubOpen ? 'More Tools' : ROUTE_SECTION_LABELS[activeRoute];

  const handleTabPress = (tab: MobileTabKey) => {
    if (tab === 'more') {
      onSetMoreHubOpen(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    onSetMoreHubOpen(false);
    if (tab === 'home') {
      onNavigate('home');
    } else if (tab === 'learn') {
      onNavigate('chapters');
    } else if (tab === 'lab') {
      onNavigate('laboratory');
    } else if (tab === 'explore') {
      const target =
        activeRoute === 'applications' || activeRoute === 'media-lab'
          ? activeRoute
          : lastExploreRoute;
      onNavigate(target);
    }
  };

  const tabs: Array<{
    key: MobileTabKey;
    label: string;
    icon: typeof Home;
  }> = [
    { key: 'home', label: 'Home', icon: Home },
    { key: 'learn', label: 'Learn', icon: BookOpen },
    { key: 'lab', label: 'Lab', icon: SlidersHorizontal },
    { key: 'explore', label: 'Explore', icon: Compass },
    { key: 'more', label: 'More', icon: LayoutGrid },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[#060913] text-slate-100 pb-[calc(5rem+env(safe-area-inset-bottom,0px))]">
      {/* Compact static mobile header so fixed chrome stays minimal */}
      <header className="border-b border-slate-800/80 bg-[#070b16] px-4">
        <div className="mx-auto flex min-h-[48px] max-w-xl flex-wrap items-center justify-between gap-x-3 gap-y-1 py-1">
          <button
            type="button"
            onClick={() => {
              onSetMoreHubOpen(false);
              onNavigate('home');
            }}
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

      {/* Fixed 5-destination mobile app bottom bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 inset-x-0 z-40 border-t border-slate-800/90 bg-[#070b16]/95 backdrop-blur-md pb-safe"
      >
        <div className="mx-auto grid max-w-xl grid-cols-5">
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
                    className="absolute top-0 inset-x-3 h-[2.5px] rounded-b-full bg-cyan-400"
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
