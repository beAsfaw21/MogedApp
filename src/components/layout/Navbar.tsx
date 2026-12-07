import { useEffect, useState } from 'react';
import {
  BookOpen,
  ClipboardCheck,
  Compass,
  FileCode2,
  Home,
  LayoutGrid,
  Library,
  Music,
  Scale,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { MogedLabLogoMark } from '../ui/MogedLabLogo';
import { ThemeSwitcher } from '../ui/ThemeSwitcher';

export type AppRoute =
  | 'home'
  | 'chapters'
  | 'chapter-detail'
  | 'laboratory'
  | 'media-lab'
  | 'tradeoffs'
  | 'applications'
  | 'resources'
  | 'assessments'
  | 'architecture';

interface NavbarProps {
  activeRoute: AppRoute;
  onNavigate: (
    route: AppRoute,
    options?: { chapterId?: string; topicId?: string; tradeoffId?: string }
  ) => void;
}

const NAV_ITEMS: Array<{ route: AppRoute; label: string }> = [
  { route: 'chapters', label: 'Chapters' },
  { route: 'laboratory', label: 'Laboratory' },
  { route: 'media-lab', label: 'Media Lab' },
  { route: 'tradeoffs', label: 'Trade-off Lab' },
  { route: 'applications', label: 'Applications' },
  { route: 'resources', label: 'Resources' },
  { route: 'assessments', label: 'Assessments' },
];

const MORE_SHEET_ROUTES: Array<{
  route: AppRoute;
  label: string;
  subtitle: string;
  icon: typeof Scale;
}> = [
  {
    route: 'tradeoffs',
    label: 'Trade-off Lab',
    subtitle: 'Compare AM, FM & real-media DSP side by side',
    icon: Scale,
  },
  {
    route: 'applications',
    label: 'Applications',
    subtitle: 'Satellite, radar, optical, 5G, radio & SDR guides',
    icon: Compass,
  },
  {
    route: 'resources',
    label: 'Resources',
    subtitle: 'Textbooks, standards & interactive equation sheet',
    icon: Library,
  },
  {
    route: 'assessments',
    label: 'Assessments',
    subtitle: 'Conceptual & numerical quizzes with solutions',
    icon: ClipboardCheck,
  },
  {
    route: 'architecture',
    label: 'Architecture Docs',
    subtitle: 'Platform roadmap, AI boundary & free-tier guide',
    icon: FileCode2,
  },
];

export function Navbar({ activeRoute, onNavigate }: NavbarProps) {
  const isNavActive = (route: AppRoute) => {
    if (route === 'chapters' && activeRoute === 'chapter-detail') return true;
    return activeRoute === route;
  };

  return (
    <header className="relative lg:sticky lg:top-0 z-40 border-b border-slate-200/90 bg-gradient-to-b from-white/95 via-[#f8fbff]/95 to-[#eef4fc]/95 backdrop-blur-md dark:border-slate-800/80 dark:from-[#0a1224]/95 dark:via-[#070d1b]/95 dark:to-[#060a15]/95">
      <div className="moged-container flex h-13 sm:h-14 lg:h-[4.5rem] items-center justify-between gap-4 lg:gap-6">
        {/* Zone 1: Official MogedLab Logo + Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="group inline-flex min-h-[44px] items-center gap-2.5 rounded-lg whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-500"
        >
          <MogedLabLogoMark size="md" />
          <span className="font-display text-lg sm:text-[21px] font-bold tracking-tight text-slate-900 transition-colors group-hover:text-cyan-700 dark:text-white dark:group-hover:text-cyan-300">
            Moged<span className="text-cyan-700 dark:text-cyan-400">Lab</span>
          </span>
        </button>

        {/* Zone 2: Clean single-line text nav links (Desktop lg+) */}
        <nav className="hidden lg:flex items-center gap-4 xl:gap-6" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const active = isNavActive(item.route);
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => onNavigate(item.route)}
                aria-current={active ? 'page' : undefined}
                className={`relative py-1.5 text-sm xl:text-[15px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-500 ${
                  active
                    ? 'text-cyan-700 dark:text-cyan-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    className="absolute inset-x-0 -bottom-[22px] h-0.5 bg-cyan-600 dark:bg-cyan-400"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Theme Switcher + 1 primary action */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <ThemeSwitcher />
          <button
            type="button"
            onClick={() => onNavigate('chapter-detail', { chapterId: 'dc-ch1' })}
            className="inline-flex min-h-[40px] sm:min-h-[44px] items-center justify-center rounded-lg bg-cyan-700 px-3.5 sm:px-4.5 py-1.5 sm:py-2.5 text-sm sm:text-[15px] font-semibold text-white transition-colors hover:bg-cyan-800 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-500 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Start Learning
          </button>
        </div>
      </div>

      {/* Subtle accent hairline matching mobile identity */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-cyan-600/35 to-transparent dark:via-cyan-400/45"
      />
    </header>
  );
}

export function MobileBottomNav({ activeRoute, onNavigate }: NavbarProps) {
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    if (!moreOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMoreOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [moreOpen]);

  const isSecondaryRoute =
    activeRoute === 'tradeoffs' ||
    activeRoute === 'applications' ||
    activeRoute === 'resources' ||
    activeRoute === 'assessments' ||
    activeRoute === 'architecture';

  const handleNavigate = (route: AppRoute) => {
    setMoreOpen(false);
    onNavigate(route);
  };

  const primaryTabs: Array<{
    key: string;
    label: string;
    icon: typeof Home;
    active: boolean;
    onPress: () => void;
  }> = [
    {
      key: 'home',
      label: 'Home',
      icon: Home,
      active: !moreOpen && activeRoute === 'home',
      onPress: () => handleNavigate('home'),
    },
    {
      key: 'chapters',
      label: 'Chapters',
      icon: BookOpen,
      active: !moreOpen && (activeRoute === 'chapters' || activeRoute === 'chapter-detail'),
      onPress: () => handleNavigate('chapters'),
    },
    {
      key: 'laboratory',
      label: 'Lab',
      icon: SlidersHorizontal,
      active: !moreOpen && activeRoute === 'laboratory',
      onPress: () => handleNavigate('laboratory'),
    },
    {
      key: 'media-lab',
      label: 'Media',
      icon: Music,
      active: !moreOpen && activeRoute === 'media-lab',
      onPress: () => handleNavigate('media-lab'),
    },
    {
      key: 'more',
      label: 'More',
      icon: LayoutGrid,
      active: moreOpen || isSecondaryRoute,
      onPress: () => setMoreOpen((prev) => !prev),
    },
  ];

  return (
    <>
      {moreOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="More engineering workspaces"
        >
          <button
            type="button"
            aria-label="Close workspace menu"
            onClick={() => setMoreOpen(false)}
            className="absolute inset-0 bg-slate-950/45 dark:bg-black/65 backdrop-blur-[2px] cursor-pointer"
          />

          <div className="relative z-10 max-h-[82vh] overflow-y-auto rounded-t-2xl border-t border-slate-200 bg-white px-4 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] shadow-2xl dark:border-slate-700/80 dark:bg-[#0b1120]">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-300 dark:bg-slate-700" aria-hidden="true" />

            <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Explore Workspaces
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Trade-offs, real systems, formulas &amp; assessments
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close menu"
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:text-slate-950 dark:border-slate-800 dark:bg-[#070b16] dark:text-slate-300 dark:hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <nav className="mt-3 grid gap-2" aria-label="Additional workspaces">
              {MORE_SHEET_ROUTES.map((item) => {
                const Icon = item.icon;
                const active = activeRoute === item.route;
                return (
                  <button
                    key={item.route}
                    type="button"
                    onClick={() => handleNavigate(item.route)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex min-h-[54px] w-full items-center gap-3.5 rounded-xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-cyan-600/50 bg-cyan-50 text-cyan-800 dark:border-cyan-500/60 dark:bg-cyan-500/10 dark:text-cyan-300'
                        : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-300 dark:border-slate-800 dark:bg-[#070b16] dark:text-slate-200 dark:hover:border-slate-700 dark:hover:text-white'
                    }`}
                  >
                    <span
                      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                        active
                          ? 'bg-cyan-600/15 text-cyan-700 dark:bg-cyan-500/20 dark:text-cyan-300'
                          : 'bg-white text-slate-500 dark:bg-slate-900 dark:text-slate-400'
                      }`}
                    >
                      <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold leading-tight">{item.label}</div>
                      <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 truncate">
                        {item.subtitle}
                      </div>
                    </div>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      <nav
        aria-label="Mobile bottom navigation"
        className="fixed bottom-0 inset-x-0 z-40 lg:hidden border-t border-slate-200/90 bg-white/95 backdrop-blur-md pb-safe dark:border-slate-800/90 dark:bg-[#070b16]/95"
      >
        <div className="grid grid-cols-5">
          {primaryTabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={tab.onPress}
                aria-current={tab.active && tab.key !== 'more' ? 'page' : undefined}
                aria-expanded={tab.key === 'more' ? moreOpen : undefined}
                className={`flex min-h-[54px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                  tab.active
                    ? 'text-cyan-700 dark:text-cyan-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span className="truncate max-w-full leading-none">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
