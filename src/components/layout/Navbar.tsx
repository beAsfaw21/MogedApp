import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CircuitBoard,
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
import { trapDialogFocusKeyDown } from '../../utils/a11y';
import {
  createInitialSmartHeaderState,
  stepSmartHeaderScroll,
  type SmartHeaderState,
} from '../../utils/smartHeader';

export type AppRoute =
  | 'home'
  | 'chapters'
  | 'chapter-detail'
  | 'laboratory'
  | 'virtual-lab'
  | 'media-lab'
  | 'tradeoffs'
  | 'applications'
  | 'resources'
  | 'architecture';

interface NavbarProps {
  activeRoute: AppRoute;
  onNavigate: (
    route: AppRoute,
    options?: { chapterId?: string; topicId?: string; tradeoffId?: string }
  ) => void;
  /** Compact full-width navigation bar used strictly by standalone workspace routes like /virtual-lab. */
  compact?: boolean;
}

const NAV_ITEMS: Array<{ route: AppRoute; label: string }> = [
  { route: 'chapters', label: 'Chapters' },
  { route: 'laboratory', label: 'Laboratory' },
  { route: 'virtual-lab', label: 'Virtual Lab' },
  { route: 'media-lab', label: 'Media Lab' },
  { route: 'tradeoffs', label: 'Trade-offs' },
  { route: 'applications', label: 'Applications' },
  { route: 'resources', label: 'Resources' },
];

const MORE_SHEET_ROUTES: Array<{
  route: AppRoute;
  label: string;
  subtitle: string;
  icon: typeof Scale;
}> = [
  {
    route: 'virtual-lab',
    label: 'Virtual Lab',
    subtitle: 'Modular circuit workbench & component library',
    icon: CircuitBoard,
  },
  {
    route: 'tradeoffs',
    label: 'Trade-off Lab',
    subtitle: 'Compare AM, FM & real-media DSP side by side',
    icon: Scale,
  },
  {
    route: 'applications',
    label: 'Applications',
    subtitle: 'Satellite, radar, optical, wireless, radio & SDR guides',
    icon: Compass,
  },
  {
    route: 'resources',
    label: 'Resources',
    subtitle: 'Textbooks, standards & interactive equation sheet',
    icon: Library,
  },
  {
    route: 'architecture',
    label: 'Architecture Docs',
    subtitle: 'Platform roadmap, AI boundary & free-tier guide',
    icon: FileCode2,
  },
];

const DESKTOP_MEDIA_QUERY = '(min-width: 1024px)';

export function Navbar({ activeRoute, onNavigate, compact = false }: NavbarProps) {
  const headerRef = useRef<HTMLElement | null>(null);
  const headerStateRef = useRef<SmartHeaderState>(createInitialSmartHeaderState(0));
  const isHoveredRef = useRef(false);
  const isKeyboardFocusWithinRef = useRef(false);

  const [isDesktop, setIsDesktop] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return true;
    }
    return window.matchMedia(DESKTOP_MEDIA_QUERY).matches;
  });
  const [isHeaderVisible, setIsHeaderVisible] = useState(true);

  const revealHeaderNow = useCallback(() => {
    const currentY = typeof window !== 'undefined' ? Math.max(0, window.scrollY) : 0;
    headerStateRef.current = {
      visible: true,
      lastScrollY: currentY,
      downProgress: 0,
      upProgress: 0,
    };
    setIsHeaderVisible((prev) => (prev ? prev : true));
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }

    const mediaQuery = window.matchMedia(DESKTOP_MEDIA_QUERY);
    const updateMatch = () => {
      const matches = mediaQuery.matches;
      setIsDesktop(matches);
      if (!matches) {
        revealHeaderNow();
      } else {
        headerStateRef.current = createInitialSmartHeaderState(window.scrollY);
      }
    };
    updateMatch();

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', updateMatch);
      return () => mediaQuery.removeEventListener('change', updateMatch);
    }

    mediaQuery.addListener(updateMatch);
    return () => mediaQuery.removeListener(updateMatch);
  }, [revealHeaderNow]);

  useEffect(() => {
    revealHeaderNow();
  }, [activeRoute, revealHeaderNow]);

  useEffect(() => {
    if (!isDesktop || typeof window === 'undefined') {
      return;
    }

    headerStateRef.current = {
      visible: true,
      lastScrollY: Math.max(0, window.scrollY),
      downProgress: 0,
      upProgress: 0,
    };

    let rafId: number | null = null;

    const evaluateScroll = () => {
      rafId = null;
      const maxScrollY = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const hasOpenMenu = Boolean(
        headerRef.current?.querySelector('[aria-expanded="true"]')
      );
      const next = stepSmartHeaderScroll(headerStateRef.current, {
        scrollY: window.scrollY,
        maxScrollY,
        isInteracting:
          isHoveredRef.current ||
          isKeyboardFocusWithinRef.current ||
          hasOpenMenu,
      });
      headerStateRef.current = next;
      setIsHeaderVisible((prev) => (prev === next.visible ? prev : next.visible));
    };

    const handleScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(evaluateScroll);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [isDesktop]);

  const isNavActive = (route: AppRoute) => {
    if (route === 'chapters' && activeRoute === 'chapter-detail') return true;
    return activeRoute === route;
  };

  const isHiddenOnDesktop = isDesktop && !isHeaderVisible;

  return (
    <header
      ref={headerRef}
      data-header-visible={isHiddenOnDesktop ? 'false' : 'true'}
      onFocusCapture={(e) => {
        let keyboardFocused = false;
        try {
          keyboardFocused = e.target.matches(':focus-visible');
        } catch {
          keyboardFocused = true;
        }
        if (keyboardFocused) {
          isKeyboardFocusWithinRef.current = true;
          revealHeaderNow();
        }
      }}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          isKeyboardFocusWithinRef.current = false;
        }
      }}
      className={`relative ${compact ? '' : 'lg:sticky lg:top-0'} z-40 ml-header ${
        compact ? 'px-2 sm:px-3 pt-1 pb-1 shrink-0' : 'px-3 sm:px-5 lg:px-3 xl:px-6 2xl:px-8 pt-2.5 pb-1'
      } ${
        !compact
          ? 'lg:will-change-[translate,opacity] motion-safe:lg:transition-[translate,transform,opacity] motion-safe:lg:duration-300 motion-safe:lg:ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:lg:transition-none'
          : ''
      } ${
        !compact && isHiddenOnDesktop
          ? 'lg:-translate-y-[calc(100%+12px)] lg:opacity-0 lg:pointer-events-none'
          : 'lg:translate-y-0 lg:opacity-100 lg:pointer-events-auto'
      }`}
    >
      <div
        onPointerEnter={(e) => {
          if (e.pointerType === 'touch') return;
          isHoveredRef.current = true;
          revealHeaderNow();
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === 'touch') return;
          isHoveredRef.current = false;
        }}
        className={`relative overflow-hidden flex items-center justify-between ml-header-surface ${
          compact
            ? 'w-full px-3 sm:px-4 h-[2.875rem] gap-2 lg:gap-2 xl:gap-4 rounded-xl'
            : 'moged-container max-w-[1520px] h-[3.5rem] lg:h-[3.875rem] gap-4 lg:gap-1.5 xl:gap-4 2xl:gap-7 rounded-2xl'
        }`}
      >
        {/* Light mode delicate pale-teal waveform backdrop & top specular hairline */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1200 64"
          preserveAspectRatio="none"
          className="pointer-events-none dark:hidden absolute inset-0 h-full w-full"
        >
          <defs>
            <linearGradient id="mlLightHdrWave" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#a9d9cf" stopOpacity="0" />
              <stop offset="18%" stopColor="#d5e3e1" stopOpacity="0.14" />
              <stop offset="52%" stopColor="#a9d9cf" stopOpacity="0.22" />
              <stop offset="82%" stopColor="#d5e3e1" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#a9d9cf" stopOpacity="0" />
            </linearGradient>
          </defs>
          <line
            x1="0"
            y1="44"
            x2="1200"
            y2="44"
            stroke="#f7f8f5"
            strokeOpacity="0.09"
            strokeDasharray="4 6"
            strokeWidth="0.75"
          />
          <path
            d="M 150 44 Q 195 32, 240 44 T 330 44 T 420 44 Q 455 26, 490 44 T 580 44 T 670 44 Q 705 29, 740 44 T 830 44 T 920 44 T 1010 44 T 1100 44"
            fill="none"
            stroke="url(#mlLightHdrWave)"
            strokeWidth="1.25"
          />
        </svg>
        <div
          aria-hidden="true"
          className="pointer-events-none dark:hidden absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-[#d5e3e1]/30 to-transparent"
        />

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
            className="group inline-flex min-h-[44px] items-center gap-2.5 lg:gap-2 xl:gap-2.5 rounded-lg whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#a9d9cf] dark:focus-visible:outline-[#35c6c8]"
          >
            <MogedLabLogoMark
              size={compact ? 'sm' : 'md'}
              className="border-white/40 bg-[#f7f8f5] shadow-[0_2px_6px_rgba(10,28,31,0.22)] group-hover:border-[#a9d9cf] dark:border-[#745a7a]/65 dark:bg-[#2a1f2e]/90 dark:shadow-none dark:group-hover:border-[#35c6c8]/70"
            />
            <span
              className={`font-display font-extrabold tracking-[-0.025em] text-[#f7f8f5] dark:text-[#f8f2f7] transition-colors group-hover:text-white ${
                compact
                  ? 'text-[16px] sm:text-[17px]'
                  : 'text-lg sm:text-[21px] lg:text-[18.5px] xl:text-[21.5px]'
              }`}
            >
              Moged
              <span className="font-medium tracking-[-0.015em] text-[#a9d9cf] dark:bg-gradient-to-r dark:from-[#5eead4] dark:to-[#35c6c8] dark:bg-clip-text dark:text-transparent">
                Lab
              </span>{' '}
              {!compact && (
                <span className="dark:hidden font-medium text-[0.78em] tracking-normal text-[#d5e3e1]">
                  (ሞገድ)
                </span>
              )}
            </span>
          </button>
          {!compact && (
            <span
              aria-hidden="true"
              className="hidden xl:block ml-4 2xl:ml-5 h-5 w-px bg-gradient-to-b from-transparent via-white/22 to-transparent dark:via-[#f5edf4]/20"
            />
          )}
        </div>

        {/* Zone 2: Clean single-line text nav links (Desktop lg+) */}
        <nav
          className={`relative z-10 hidden lg:flex items-center ${
            compact
              ? 'gap-2 xl:gap-3.5 2xl:gap-4.5'
              : 'gap-1.5 xl:gap-3 2xl:gap-5 dark:xl:gap-3.5 dark:2xl:gap-5'
          }`}
          aria-label="Primary navigation"
        >
          {NAV_ITEMS.map((item) => {
            const active = isNavActive(item.route);
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => onNavigate(item.route)}
                aria-current={active ? 'page' : undefined}
                className={`group/nav relative ${
                  compact
                    ? 'py-1 text-[12px] xl:text-[12.5px]'
                    : 'py-1.5 text-sm lg:text-[12px] xl:text-[13.5px] 2xl:text-[14.5px]'
                } tracking-[0.008em] dark:tracking-[0.01em] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#a9d9cf] dark:focus-visible:outline-[#35c6c8] ${
                  active
                    ? 'font-semibold text-[#a9d9cf] dark:text-[#5ce0e2]'
                    : 'font-medium text-[#d5e3e1] hover:text-[#f7f8f5] dark:text-[#ece3eb]/82 dark:hover:text-white'
                }`}
              >
                {item.label}
                {active ? (
                  <span
                    className="absolute inset-x-0.5 -bottom-0.5 h-[2px] rounded-full bg-gradient-to-r from-[#a9d9cf]/35 via-[#a9d9cf] to-[#a9d9cf]/35 dark:from-[#35c6c8]/20 dark:via-[#5eead4] dark:to-[#35c6c8]/20"
                    aria-hidden="true"
                  />
                ) : (
                  <span
                    className="pointer-events-none block absolute inset-x-1 -bottom-0.5 h-[1.5px] dark:h-px origin-center scale-x-0 bg-gradient-to-r from-transparent via-[#a9d9cf]/65 to-transparent dark:via-[#f5edf4]/45 opacity-0 transition-all duration-150 group-hover/nav:scale-x-100 group-hover/nav:opacity-100"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Theme Switcher + optional primary action (hidden in compact workspace mode) */}
        <div className="relative z-10 flex items-center gap-2 sm:gap-3 lg:gap-2 xl:gap-3 shrink-0">
          <ThemeSwitcher compact={compact} />
          {!compact && (
            <button
              type="button"
              onClick={() => onNavigate('chapter-detail', { chapterId: 'dc-ch1' })}
              className="group/cta inline-flex min-h-[38px] sm:min-h-[40px] items-center justify-center gap-1.5 lg:gap-1 xl:gap-1.5 rounded-xl border border-white/60 bg-[#f4f7f5] hover:bg-[#e5f1ee] text-[#183b40] px-4 sm:px-4.5 lg:px-2.5 xl:px-4 2xl:px-4.5 py-2 text-sm lg:text-[12.5px] xl:text-[14px] 2xl:text-[14.5px] font-semibold tracking-[-0.005em] shadow-[0_2px_10px_-2px_rgba(10,28,31,0.32),inset_0_1px_0_rgba(255,255,255,0.9)] dark:border-transparent dark:bg-[#35c6c8] dark:hover:bg-[#47d3d5] dark:text-[#0c1218] dark:shadow-[0_1px_2px_rgba(0,0,0,0.28)] dark:ring-1 dark:ring-inset dark:ring-white/20 transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a9d9cf] dark:focus-visible:outline-[#35c6c8] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Start Learning</span>
              <ArrowRight
                className="inline-block h-3.5 w-3.5 shrink-0 transition-transform duration-150 group-hover/cta:translate-x-0.5"
                aria-hidden="true"
              />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

export function MobileBottomNav({ activeRoute, onNavigate }: NavbarProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const moreButtonRef = useRef<HTMLButtonElement | null>(null);
  const sheetCloseButtonRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const wasMoreOpenRef = useRef(false);

  useEffect(() => {
    if (!moreOpen) {
      if (wasMoreOpenRef.current) {
        wasMoreOpenRef.current = false;
        window.requestAnimationFrame(() => moreButtonRef.current?.focus());
      }
      return;
    }

    wasMoreOpenRef.current = true;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.requestAnimationFrame(() => {
      sheetCloseButtonRef.current?.focus();
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setMoreOpen(false);
        return;
      }
      if (e.key === 'Tab') {
        trapDialogFocusKeyDown(e, dialogRef.current);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [moreOpen]);

  const isSecondaryRoute =
    activeRoute === 'virtual-lab' ||
    activeRoute === 'tradeoffs' ||
    activeRoute === 'applications' ||
    activeRoute === 'resources' ||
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
          ref={dialogRef}
          id="mobile-more-workspaces-dialog"
          className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="More engineering workspaces"
        >
          <button
            type="button"
            aria-label="Close workspace menu"
            onClick={() => setMoreOpen(false)}
            className="ml-overlay-backdrop absolute inset-0 bg-slate-950/45 dark:bg-black/65 backdrop-blur-[2px] cursor-pointer"
          />

          <div className="ml-sheet-enter relative z-10 max-h-[82vh] overflow-y-auto rounded-t-2xl border-t ml-card px-4 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] shadow-2xl">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--ml-border-strong)]" aria-hidden="true" />

            <div className="flex items-center justify-between gap-3 pb-3 border-b border-[var(--ml-border)]">
              <div>
                <h2 className="font-display text-base font-bold text-[var(--ml-text-primary)]">
                  Explore Workspaces
                </h2>
                <p className="text-xs text-[var(--ml-text-muted)]">
                  Trade-offs, real systems &amp; equation sheet
                </p>
              </div>
              <button
                ref={sheetCloseButtonRef}
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close menu"
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg border ml-panel text-[var(--ml-text-body)] hover:text-[var(--ml-text-primary)] cursor-pointer active:scale-95 transition-transform"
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
                ref={tab.key === 'more' ? moreButtonRef : undefined}
                type="button"
                onClick={tab.onPress}
                aria-current={tab.active && tab.key !== 'more' ? 'page' : undefined}
                aria-expanded={tab.key === 'more' ? moreOpen : undefined}
                aria-controls={tab.key === 'more' ? 'mobile-more-workspaces-dialog' : undefined}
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
