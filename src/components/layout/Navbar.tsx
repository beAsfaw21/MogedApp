import { useEffect, useState } from 'react';
import {
  ArrowRight,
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
    <header className="relative lg:sticky lg:top-0 z-40 border-b ml-header backdrop-blur-md dark:border-b-0 dark:backdrop-blur-none dark:px-3 dark:sm:px-5 dark:lg:px-3 dark:xl:px-6 dark:2xl:px-8 dark:pt-2.5 dark:pb-1">
      <div className="moged-container flex h-14 lg:h-[4.5rem] items-center justify-between gap-4 lg:gap-8 dark:relative dark:overflow-hidden dark:max-w-[1520px] dark:h-[3.5rem] dark:lg:h-[3.875rem] dark:rounded-2xl dark:lg:gap-2 dark:xl:gap-4 dark:2xl:gap-7 ml-header-surface">
        {/* Dark mode subtle aubergine-to-cyan waveform backdrop & top specular hairline */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 64"
          preserveAspectRatio="none"
          className="pointer-events-none hidden dark:block absolute inset-0 h-full w-full"
        >
          <defs>
            <linearGradient id="mlDesktopHdrWave" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#d8bfd8" stopOpacity="0" />
              <stop offset="18%" stopColor="#d8bfd8" stopOpacity="0.14" />
              <stop offset="52%" stopColor="#47d3d5" stopOpacity="0.22" />
              <stop offset="82%" stopColor="#d8bfd8" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#d8bfd8" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="mlDesktopHdrWaveFine" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#f5edf4" stopOpacity="0" />
              <stop offset="35%" stopColor="#f5edf4" stopOpacity="0.08" />
              <stop offset="65%" stopColor="#47d3d5" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#f5edf4" stopOpacity="0" />
            </linearGradient>
          </defs>
          <line
            x1="0"
            y1="44"
            x2="1200"
            y2="44"
            stroke="url(#mlDesktopHdrWaveFine)"
            strokeDasharray="4 6"
            strokeWidth="0.75"
          />
          <path
            d="M 140 44 Q 185 32, 230 44 T 320 44 T 410 44 Q 445 25, 480 44 T 570 44 T 660 44 Q 695 28, 730 44 T 820 44 T 910 44 T 1000 44 T 1090 44"
            fill="none"
            stroke="url(#mlDesktopHdrWave)"
            strokeWidth="1.25"
          />
        </svg>
        <div
          aria-hidden="true"
          className="pointer-events-none hidden dark:block absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-[#f5edf4]/20 to-transparent"
        />

        {/* Zone 1: Official MogedLab Logo + Wordmark */}
        <div className="relative z-10 flex items-center shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="group inline-flex min-h-[44px] items-center gap-2.5 dark:lg:gap-2 dark:xl:gap-2.5 rounded-lg whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#087f8c] dark:focus-visible:outline-[#35c6c8]"
          >
            <MogedLabLogoMark
              size="md"
              className="dark:border-[#745a7a]/65 dark:bg-[#2a1f2e]/90 dark:group-hover:border-[#35c6c8]/70"
            />
            <span className="font-display text-lg sm:text-[21px] dark:text-[20px] dark:lg:text-[19px] dark:xl:text-[21.5px] font-bold dark:font-extrabold tracking-tight dark:tracking-[-0.028em] text-[var(--ml-text-primary)] dark:text-[#f8f2f7] transition-colors group-hover:text-[var(--ml-accent-text)] dark:group-hover:text-white">
              Moged
              <span className="text-[var(--ml-accent)] dark:font-medium dark:tracking-[-0.015em] dark:bg-gradient-to-r dark:from-[#5eead4] dark:to-[#35c6c8] dark:bg-clip-text dark:text-transparent">
                Lab
              </span>
            </span>
          </button>
          <span
            aria-hidden="true"
            className="hidden dark:xl:block ml-5 h-5 w-px bg-gradient-to-b from-transparent via-[#f5edf4]/20 to-transparent"
          />
        </div>

        {/* Zone 2: Clean single-line text nav links (Desktop lg+) */}
        <nav className="relative z-10 hidden lg:flex items-center gap-5 xl:gap-7 dark:lg:gap-2 dark:xl:gap-4 dark:2xl:gap-6" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const active = isNavActive(item.route);
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => onNavigate(item.route)}
                aria-current={active ? 'page' : undefined}
                className={`group/nav relative py-1.5 text-sm xl:text-[15px] dark:lg:text-[13px] dark:xl:text-[14px] dark:2xl:text-[14.5px] dark:tracking-[0.01em] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#087f8c] dark:focus-visible:outline-[#35c6c8] ${
                  active
                    ? 'font-semibold text-[#087f8c] dark:text-[#5ce0e2]'
                    : 'font-medium text-[#586779] hover:text-[#17243a] dark:text-[#ece3eb]/82 dark:hover:text-white'
                }`}
              >
                {item.label}
                {active ? (
                  <span
                    className="absolute inset-x-0 -bottom-[22px] h-[2.5px] rounded-t-full bg-[#087f8c] dark:inset-x-0.5 dark:-bottom-0.5 dark:h-[2px] dark:rounded-full dark:bg-gradient-to-r dark:from-[#35c6c8]/20 dark:via-[#5eead4] dark:to-[#35c6c8]/20"
                    aria-hidden="true"
                  />
                ) : (
                  <span
                    className="pointer-events-none hidden dark:block absolute inset-x-1 -bottom-0.5 h-px origin-center scale-x-0 bg-gradient-to-r from-transparent via-[#f5edf4]/45 to-transparent opacity-0 transition-all duration-150 group-hover/nav:scale-x-100 group-hover/nav:opacity-100"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Theme Switcher + 1 primary action */}
        <div className="relative z-10 flex items-center gap-3 sm:gap-3.5 dark:lg:gap-2 dark:xl:gap-3 shrink-0">
          <ThemeSwitcher />
          <button
            type="button"
            onClick={() => onNavigate('chapter-detail', { chapterId: 'dc-ch1' })}
            className="group/cta inline-flex min-h-[40px] sm:min-h-[42px] items-center justify-center gap-1.5 dark:lg:gap-1 dark:xl:gap-1.5 rounded-lg dark:rounded-xl ml-btn-primary px-4 sm:px-5 dark:lg:px-2.5 dark:xl:px-4 dark:2xl:px-4.5 py-2 text-sm sm:text-[15px] dark:lg:text-[12.5px] dark:xl:text-[14px] dark:2xl:text-[14.5px] font-semibold dark:tracking-[-0.005em] shadow-xs dark:shadow-[0_1px_2px_rgba(0,0,0,0.28)] dark:ring-1 dark:ring-inset dark:ring-white/20 transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f8c] dark:focus-visible:outline-[#35c6c8] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Start Learning</span>
            <ArrowRight
              className="hidden dark:inline-block h-3.5 w-3.5 shrink-0 transition-transform duration-150 group-hover/cta:translate-x-0.5"
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      {/* Desktop Light Mode keeps crisp border; Dark Mode floating dock carries its own integrated translucent border */}
      <div
        aria-hidden="true"
        className="pointer-events-none hidden absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#35c6c8]/28 to-transparent"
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

          <div className="relative z-10 max-h-[82vh] overflow-y-auto rounded-t-2xl border-t ml-card px-4 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] shadow-2xl">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--ml-border-strong)]" aria-hidden="true" />

            <div className="flex items-center justify-between gap-3 pb-3 border-b border-[var(--ml-border)]">
              <div>
                <h2 className="font-display text-base font-bold text-[var(--ml-text-primary)]">
                  Explore Workspaces
                </h2>
                <p className="text-xs text-[var(--ml-text-muted)]">
                  Trade-offs, real systems, formulas &amp; assessments
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close menu"
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg border ml-panel text-[var(--ml-text-body)] hover:text-[var(--ml-text-primary)] cursor-pointer"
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
                        ? 'border-[#087f8c]/50 bg-[#e3f4f6] text-[#066974] dark:border-[#35c6c8]/55 dark:bg-[#35c6c8]/10 dark:text-[#47d3d5]'
                        : 'ml-panel text-[var(--ml-text-secondary)] hover:border-[var(--ml-border-strong)] dark:hover:text-[#f1f4f8]'
                    }`}
                  >
                    <span
                      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                        active
                          ? 'bg-[#087f8c]/15 text-[#087f8c] dark:bg-[#35c6c8]/18 dark:text-[#47d3d5]'
                          : 'bg-[var(--ml-bg-surface)] text-[var(--ml-text-muted)] dark:bg-[#202833]'
                      }`}
                    >
                      <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold leading-tight">{item.label}</div>
                      <div className="mt-0.5 text-xs text-[var(--ml-text-muted)] truncate">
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
        className="fixed bottom-0 inset-x-0 z-40 lg:hidden border-t ml-mobile-nav backdrop-blur-md pb-safe"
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
                className={`relative flex min-h-[54px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                  tab.active
                    ? 'text-[var(--ml-accent-text)] bg-[#087f8c]/10 dark:bg-transparent'
                    : 'text-[var(--ml-text-muted)] hover:text-[var(--ml-text-primary)]'
                }`}
              >
                {tab.active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 inset-x-3 h-[2.5px] rounded-b-full bg-[var(--ml-accent)] dark:hidden"
                  />
                )}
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
