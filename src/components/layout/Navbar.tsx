import { useState } from 'react';
import { Menu, X } from 'lucide-react';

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

export function Navbar({ activeRoute, onNavigate }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const isNavActive = (route: AppRoute) => {
    if (route === 'chapters' && activeRoute === 'chapter-detail') return true;
    return activeRoute === route;
  };

  const handleNavClick = (route: AppRoute) => {
    setMobileOpen(false);
    onNavigate(route);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#060913]/90 backdrop-blur-md">
      <div className="moged-container flex h-[4.5rem] items-center justify-between gap-6">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => handleNavClick('home')}
          className="font-display text-xl sm:text-[22px] font-bold tracking-tight text-white transition-colors hover:text-cyan-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-400 whitespace-nowrap shrink-0 cursor-pointer"
        >
          MogedLab
        </button>

        {/* Zone 2: Clean single-line text nav links */}
        <nav className="hidden lg:flex items-center gap-5 xl:gap-7" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const active = isNavActive(item.route);
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNavClick(item.route)}
                aria-current={active ? 'page' : undefined}
                className={`relative py-1.5 text-[15px] xl:text-base font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-400 ${
                  active
                    ? 'text-cyan-300'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    className="absolute inset-x-0 -bottom-[22px] h-0.5 bg-cyan-400"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action + mobile/tablet menu toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onNavigate('chapter-detail', { chapterId: 'dc-ch1' });
            }}
            className="hidden sm:inline-flex items-center justify-center rounded-lg bg-cyan-500 px-4.5 py-2.5 text-[15px] font-semibold text-slate-950 transition-colors hover:bg-cyan-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Start Learning
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white lg:hidden cursor-pointer"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Navigation Drawer */}
      {mobileOpen && (
        <nav
          className="border-t border-slate-800 bg-[#080d1b] px-4 py-4 sm:px-6 lg:hidden"
          aria-label="Mobile navigation"
        >
          <div className="flex flex-col gap-1.5">
            {NAV_ITEMS.map((item) => {
              const active = isNavActive(item.route);
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => handleNavClick(item.route)}
                  className={`flex min-h-[48px] items-center rounded-lg px-4 text-left text-base font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-cyan-500/10 text-cyan-300'
                      : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onNavigate('chapter-detail', { chapterId: 'dc-ch1' });
              }}
              className="mt-2 flex min-h-[48px] items-center justify-center rounded-lg bg-cyan-500 px-4 text-base font-semibold text-slate-950 hover:bg-cyan-400 cursor-pointer"
            >
              Start Learning
            </button>
          </div>
        </nav>
      )}
    </header>
  );
}
