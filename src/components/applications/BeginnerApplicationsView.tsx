import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Cpu,
  ExternalLink,
  HelpCircle,
  Layers,
  PlayCircle,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import type { AppRoute } from '../layout/Navbar';
import { ApplicationHeroVisual } from './ApplicationHeroVisual';
import { BeginnerParameterExplorer } from './BeginnerParameterExplorer';
import { SignalFlowDiagram } from './SignalFlowDiagram';
import { getBeginnerGuideByApplicationId } from '../../content/beginnerApplications';
import {
  getExperimentByApplicationId,
  getExperimentById,
} from '../../content/experiments/experimentRegistry';
import { getChapterById } from '../../content/registry/curriculumRegistry';
import type { EngineeringApplication } from '../../types/curriculum';

interface BeginnerApplicationsViewProps {
  applications: EngineeringApplication[];
  onNavigate: (route: AppRoute, options?: { chapterId?: string }) => void;
  onSimulateApplication: (app: EngineeringApplication) => void;
}

const MOBILE_APP_SHORT_LABELS: Record<string, string> = {
  'app-satellite-comms': 'Satellite',
  'app-radar-systems': 'Radar',
  'app-optical-fiber': 'Optical Fiber',
  'app-wireless-mimo': '5G MIMO',
  'app-am-fm-broadcast': 'AM / FM Radio',
  'app-sdr-transceiver': 'SDR',
};

interface ProgressiveGuideSectionProps {
  kicker: string;
  title: string;
  subtitle?: string;
  preview: string;
  isOpen: boolean;
  onToggle: () => void;
  hasTopDivider?: boolean;
  children: ReactNode;
}

function ProgressiveGuideSection({
  kicker,
  title,
  subtitle,
  preview,
  isOpen,
  onToggle,
  hasTopDivider = true,
  children,
}: ProgressiveGuideSectionProps) {
  return (
    <div
      className={
        hasTopDivider
          ? 'mt-5 border-t border-slate-200 dark:border-slate-800/80 pt-5 md:mt-12 md:pt-10'
          : 'mt-6 md:mt-10'
      }
    >
      {/* Mobile-only progressive accordion button (< md) */}
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className={`flex md:hidden min-h-[56px] w-full items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-left transition-colors cursor-pointer ${
          isOpen
            ? 'border-cyan-600/45 bg-slate-50 dark:border-cyan-500/45 dark:bg-[#070b16]'
            : 'border-slate-200 bg-slate-50 hover:border-slate-300 dark:border-slate-800 dark:bg-[#070b16] dark:hover:border-slate-700'
        }`}
      >
        <div className="min-w-0 flex-1">
          <div className="font-mono text-[11px] uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
            {kicker}
          </div>
          <div className="mt-0.5 font-display text-[17px] font-bold text-slate-900 dark:text-white leading-snug">
            {title}
          </div>
          {!isOpen && preview && (
            <p className="mt-1 text-sm leading-snug text-slate-600 dark:text-slate-300 line-clamp-2">
              {preview}
            </p>
          )}
        </div>
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-cyan-700 dark:border-slate-700 dark:bg-[#0b1120] dark:text-cyan-400">
          {isOpen ? (
            <ChevronUp className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          )}
        </span>
      </button>

      {/* Body: always rendered open on md+ desktop, progressively toggled on < md mobile */}
      <div className={isOpen ? 'mt-4 md:mt-0 space-y-5' : 'hidden md:block space-y-5'}>
        <div className="hidden md:block">
          <div className="font-mono text-xs sm:text-sm uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
            {kicker}
          </div>
          <h3 className="mt-1.5 font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
            {title}
          </h3>
          {subtitle && (
            <p className="mt-2 max-w-4xl text-[15px] sm:text-base leading-[1.68] text-slate-600 dark:text-slate-300">
              {subtitle}
            </p>
          )}
        </div>
        {subtitle && isOpen && (
          <p className="md:hidden text-[15px] leading-[1.62] text-slate-600 dark:text-slate-300">
            {subtitle}
          </p>
        )}
        {children}
      </div>
    </div>
  );
}

export function BeginnerApplicationsView({
  applications,
  onNavigate,
  onSimulateApplication,
}: BeginnerApplicationsViewProps) {
  const [selectedAppId, setSelectedAppId] = useState<string>(
    () => applications[0]?.id ?? 'app-satellite-comms'
  );
  const [showTerms, setShowTerms] = useState<boolean>(false);
  const [showMobileUses, setShowMobileUses] = useState<boolean>(false);
  const [showComponents, setShowComponents] = useState<boolean>(true);
  const [showMethodDetailsMobile, setShowMethodDetailsMobile] = useState<boolean>(false);
  const [mobileOpenSections, setMobileOpenSections] = useState<{
    overview: boolean;
    howItWorks: boolean;
    components: boolean;
    learnMore: boolean;
  }>({
    overview: true,
    howItWorks: false,
    components: false,
    learnMore: false,
  });

  const guidePanelRef = useRef<HTMLElement | null>(null);
  const mobileScrollerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (applications.length > 0 && !applications.some((a) => a.id === selectedAppId)) {
      setSelectedAppId(applications[0].id);
    }
  }, [applications, selectedAppId]);

  const activeIndex = useMemo(() => {
    const idx = applications.findIndex((a) => a.id === selectedAppId);
    return idx >= 0 ? idx : 0;
  }, [applications, selectedAppId]);

  const activeApp = applications[activeIndex] ?? applications[0];
  const activeGuide = activeApp ? getBeginnerGuideByApplicationId(activeApp.id) : undefined;

  const centerMobileNavButton = (appId: string) => {
    const container = mobileScrollerRef.current;
    if (!container) return;
    const target = container.querySelector<HTMLButtonElement>(
      `button[data-app-tab="${appId}"]`
    );
    if (!target) return;
    const offset =
      target.offsetLeft - (container.clientWidth - target.clientWidth) / 2;
    container.scrollTo({ left: Math.max(0, offset), behavior: 'smooth' });
  };

  const handleSelectApplication = (
    appId: string,
    options: { scrollDesktopGrid?: boolean; isMobileBar?: boolean } = {}
  ) => {
    setSelectedAppId(appId);
    setShowTerms(false);
    setShowMobileUses(false);
    setShowMethodDetailsMobile(false);
    setMobileOpenSections({
      overview: true,
      howItWorks: false,
      components: false,
      learnMore: false,
    });

    if (options.isMobileBar) {
      centerMobileNavButton(appId);
      const rect = guidePanelRef.current?.getBoundingClientRect();
      if (rect && rect.top < 110) {
        guidePanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      return;
    }

    if (options.scrollDesktopGrid) {
      window.requestAnimationFrame(() => {
        guidePanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  };

  if (!activeApp || !activeGuide) {
    return (
      <div className="mt-6 md:mt-8 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 text-center text-base text-slate-600 shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:text-slate-300 dark:shadow-none">
        No communication systems match this chapter filter. Choose &ldquo;All Systems&rdquo; above to explore every beginner guide.
      </div>
    );
  }

  const linkedExp = activeApp.experimentId
    ? getExperimentById(activeApp.experimentId)
    : getExperimentByApplicationId(activeApp.id);

  const prevApp = activeIndex > 0 ? applications[activeIndex - 1] : null;
  const nextApp =
    activeIndex < applications.length - 1 ? applications[activeIndex + 1] : null;

  const toggleMobileSection = (key: keyof typeof mobileOpenSections) => {
    setMobileOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="mt-4 md:mt-8 space-y-4 md:space-y-10">
      {/* Mobile Horizontal Application Switcher (< md) */}
      <nav
        aria-label="Choose engineering application"
        className="md:hidden rounded-xl border border-slate-200 bg-white/95 px-3 py-2 shadow-2xs dark:border-slate-800/90 dark:bg-[#060913]/95 dark:shadow-none"
      >
        <div className="mb-1.5 flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400">
          <span>Select System ({activeIndex + 1}/{applications.length})</span>
          <span className="text-cyan-700 dark:text-cyan-400">Swipe horizontally</span>
        </div>
        <div
          ref={mobileScrollerRef}
          className="flex flex-nowrap items-center gap-2 overflow-x-auto snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {applications.map((app) => {
            const isSelected = app.id === activeApp.id;
            const shortLabel = MOBILE_APP_SHORT_LABELS[app.id] ?? app.title;
            return (
              <button
                key={app.id}
                type="button"
                data-app-tab={app.id}
                aria-label={app.title}
                aria-pressed={isSelected}
                onClick={() => handleSelectApplication(app.id, { isMobileBar: true })}
                className={`snap-start inline-flex min-h-[44px] items-center rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isSelected
                    ? 'bg-cyan-700 text-white shadow-sm dark:bg-cyan-500 dark:text-slate-950'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-[#0b1120] dark:text-slate-200 dark:hover:border-slate-600'
                }`}
              >
                {shortLabel}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Friendly Orientation Strip (Desktop/Tablet md+ only) */}
      <div className="hidden md:block rounded-2xl border border-slate-200 bg-white px-6 py-5 shadow-2xs sm:px-7 dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <Compass className="mt-0.5 h-5 w-5 shrink-0 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
            <div>
              <h2 className="font-display text-lg sm:text-xl font-semibold text-slate-900 dark:text-white">
                New to communication engineering? Start right here.
              </h2>
              <p className="mt-1.5 text-[15px] sm:text-base leading-[1.65] text-slate-600 dark:text-slate-300">
                Select any real-world system below to read a plain-language guide covering how it works, why engineers start with a gentle method, every technical parameter with units, and how to test it live in the lab.
              </p>
            </div>
          </div>
          <div className="font-mono text-xs sm:text-sm text-cyan-700 dark:text-cyan-300 shrink-0 tabular-nums">
            System {activeIndex + 1} of {applications.length}
          </div>
        </div>
      </div>

      {/* Overview Selector Cards Grid (Desktop/Tablet md+ only — mobile uses horizontal switcher above) */}
      <div className="hidden md:grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {applications.map((app) => {
          const guide = getBeginnerGuideByApplicationId(app.id);
          if (!guide) return null;
          const isSelected = app.id === activeApp.id;
          return (
            <article
              key={app.id}
              className={`flex flex-col justify-between overflow-hidden rounded-2xl border bg-white shadow-2xs transition-colors dark:bg-[#0b1120] dark:shadow-none ${
                isSelected
                  ? 'border-cyan-600/75 ring-1 ring-cyan-600/30 dark:border-cyan-500/75 dark:ring-cyan-500/35'
                  : 'border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700'
              }`}
            >
              <div>
                <ApplicationHeroVisual
                  application={app}
                  className="aspect-[16/9] w-full border-b border-slate-200 dark:border-slate-800/80"
                />

                <div className="p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                    <span className="font-medium text-cyan-700 dark:text-cyan-400">{app.domain}</span>
                    <span
                      className={`font-mono text-xs ${
                        isSelected ? 'font-semibold text-cyan-700 dark:text-cyan-300' : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {isSelected ? 'Currently Viewing' : 'Select Guide'}
                    </span>
                  </div>

                  <h3 className="mt-2.5 font-display text-xl sm:text-[22px] font-bold text-slate-900 dark:text-white leading-snug">
                    {app.title}
                  </h3>
                  <p className="mt-2.5 text-[15px] leading-[1.65] text-slate-600 dark:text-slate-300">
                    {guide.friendlyTagline}
                  </p>

                  {/* Recommended Starting Method Callout */}
                  <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#070b16]">
                    <div className="font-mono text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Recommended Starting Method
                    </div>
                    <div className="mt-1.5 text-[15px] font-semibold text-cyan-700 dark:text-cyan-300">
                      {guide.recommendedMethod.methodName}
                    </div>
                    <p className="mt-1.5 text-sm leading-[1.6] text-slate-600 dark:text-slate-300">
                      {guide.recommendedMethod.whySuitableForBeginners}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4 dark:border-slate-800/80 dark:bg-[#070b16]">
                <button
                  type="button"
                  onClick={() => handleSelectApplication(app.id, { scrollDesktopGrid: true })}
                  aria-pressed={isSelected}
                  className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-cyan-700 text-white dark:bg-cyan-500 dark:text-slate-950'
                      : 'border border-slate-300 bg-white text-slate-800 hover:border-cyan-600/60 hover:text-cyan-800 dark:border-slate-700 dark:bg-[#0b1120] dark:text-slate-200 dark:hover:border-cyan-500/60 dark:hover:text-white'
                  }`}
                >
                  <BookOpen className="h-4 w-4" aria-hidden="true" />
                  <span>{isSelected ? 'Viewing Guide' : 'Open Beginner Guide'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onSimulateApplication(app)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-cyan-600/40 bg-cyan-50 px-4 py-2 text-sm font-semibold text-cyan-800 transition-colors hover:bg-cyan-700 hover:text-white dark:border-cyan-500/40 dark:bg-cyan-500/10 dark:text-cyan-300 dark:hover:bg-cyan-500 dark:hover:text-slate-950 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                  <span>Simulate in Lab</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Detailed Step-by-Step Beginner Learning Guide Workspace */}
      <section
        ref={guidePanelRef}
        id="beginner-guide-workspace"
        aria-label={`Beginner guide for ${activeApp.title}`}
        className="scroll-mt-4 md:scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-8 lg:p-10 min-w-0 dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none"
      >
        {/* Visual Hero Introduction Banner */}
        <div className="grid gap-5 sm:gap-6 border-b border-slate-200 pb-6 sm:pb-8 dark:border-slate-800 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5 lg:order-2">
            <ApplicationHeroVisual
              application={activeApp}
              className="aspect-[16/9] lg:aspect-[16/10] w-full rounded-xl border border-slate-200 shadow-md shadow-slate-900/10 dark:border-slate-800 dark:shadow-lg dark:shadow-black/30"
            />
          </div>

          <div className="lg:col-span-7 lg:order-1 space-y-3 sm:space-y-4 min-w-0">
            <div className="font-mono text-xs sm:text-sm uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
              Beginner Guide · {activeApp.domain}
            </div>
            <h2 className="font-display text-[22px] sm:text-[30px] lg:text-[34px] font-bold leading-tight text-slate-900 dark:text-white">
              {activeApp.title}
            </h2>
            <p className="text-[15px] sm:text-[17px] leading-[1.62] sm:leading-[1.68] text-slate-700 dark:text-slate-200">
              {activeGuide.friendlyTagline}
            </p>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:p-4 dark:border-slate-800 dark:bg-[#070b16]">
              <div className="font-mono text-[11px] sm:text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Recommended Starting Method
              </div>
              <div className="mt-1 text-[15px] sm:text-base font-semibold text-cyan-700 dark:text-cyan-300">
                {activeGuide.recommendedMethod.methodName}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onSimulateApplication(activeApp)}
                data-experiment-id={linkedExp?.experimentId ?? ''}
                className="inline-flex min-h-[46px] sm:min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-cyan-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-cyan-600 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400 whitespace-nowrap shrink-0 cursor-pointer sm:order-3"
              >
                <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                <span>Simulate in Laboratory</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              {(prevApp || nextApp) && (
                <div
                  className={`grid gap-2 sm:flex sm:items-center sm:order-1 ${
                    prevApp && nextApp ? 'grid-cols-2' : 'grid-cols-1'
                  }`}
                >
                  {prevApp && (
                    <button
                      type="button"
                      onClick={() => handleSelectApplication(prevApp.id, { isMobileBar: true })}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 hover:border-slate-400 hover:text-slate-900 dark:border-slate-700 dark:bg-[#070b16] dark:text-slate-200 dark:hover:border-slate-500 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      <span>Previous</span>
                    </button>
                  )}
                  {nextApp && (
                    <button
                      type="button"
                      onClick={() => handleSelectApplication(nextApp.id, { isMobileBar: true })}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 hover:border-slate-400 hover:text-slate-900 dark:border-slate-700 dark:bg-[#070b16] dark:text-slate-200 dark:hover:border-slate-500 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>Next System</span>
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 1. Application Overview */}
        <ProgressiveGuideSection
          kicker="1. Application Overview"
          title="What Is It & Where Is It Used?"
          preview={activeGuide.whatIsIt[0] ?? ''}
          isOpen={mobileOpenSections.overview}
          onToggle={() => toggleMobileSection('overview')}
          hasTopDivider={false}
        >
          <div className="grid gap-5 md:gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7 space-y-3.5 min-w-0">
              <div className="space-y-3 text-[15px] sm:text-base leading-[1.68] text-slate-700 dark:text-slate-200">
                {activeGuide.whatIsIt.map((paragraph, idx) => (
                  <p key={idx}>{paragraph}</p>
                ))}
              </div>

              {/* Simple Word Definitions & Mobile Real-World Uses Controls */}
              <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setShowTerms((v) => !v)}
                  aria-expanded={showTerms}
                  className="inline-flex min-h-[44px] items-center justify-between sm:justify-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-semibold text-cyan-700 hover:border-cyan-600/50 hover:text-cyan-800 dark:border-slate-800 dark:bg-[#070b16] dark:text-cyan-400 dark:hover:border-cyan-500/50 dark:hover:text-cyan-300 cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <HelpCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {showTerms ? 'Hide' : 'Simple'} Word Definitions ({activeGuide.helpfulTerms.length})
                    </span>
                  </span>
                  {showTerms ? (
                    <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setShowMobileUses((v) => !v)}
                  aria-expanded={showMobileUses}
                  className="inline-flex md:hidden min-h-[44px] items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-semibold text-slate-800 hover:border-cyan-600/50 hover:text-cyan-800 dark:border-slate-800 dark:bg-[#070b16] dark:text-slate-200 dark:hover:border-cyan-500/50 dark:hover:text-cyan-300 cursor-pointer"
                >
                  <span>
                    {showMobileUses ? 'Hide' : 'Where It’s Used in Real Life'} (
                    {activeGuide.realWorldUses.length})
                  </span>
                  {showMobileUses ? (
                    <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                </button>
              </div>

              {showTerms && (
                <dl className="grid gap-3.5 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5 sm:grid-cols-3 dark:border-slate-800 dark:bg-[#070b16]">
                  {activeGuide.helpfulTerms.map((item) => (
                    <div key={item.term} className="min-w-0">
                      <dt className="text-[15px] font-semibold text-cyan-700 dark:text-cyan-300">{item.term}</dt>
                      <dd className="mt-1 text-sm sm:text-[15px] leading-[1.6] text-slate-600 dark:text-slate-300">
                        {item.plainDefinition}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>

            <div
              className={`lg:col-span-5 space-y-3.5 min-w-0 ${
                showMobileUses ? 'block' : 'hidden md:block'
              }`}
            >
              <p className="text-[15px] sm:text-base leading-[1.65] text-slate-600 dark:text-slate-300">
                {activeGuide.whereUsedIntro}
              </p>
              <ul className="space-y-3">
                {activeGuide.realWorldUses.map((use) => (
                  <li
                    key={use.place}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#070b16]"
                  >
                    <div className="text-[15px] sm:text-base font-semibold text-slate-900 dark:text-white">
                      {use.place}
                    </div>
                    <p className="mt-1 text-sm sm:text-[15px] leading-[1.6] text-slate-600 dark:text-slate-300">
                      {use.explanation}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </ProgressiveGuideSection>

        {/* 2. How It Works */}
        <ProgressiveGuideSection
          kicker="2. How It Works"
          title="How Communication Happens Step by Step"
          subtitle={activeGuide.howItWorksIntro}
          preview={`${activeGuide.flowNodes.length}-stage signal path: ${activeGuide.flowNodes
            .map((n) => n.label)
            .join(' → ')}`}
          isOpen={mobileOpenSections.howItWorks}
          onToggle={() => toggleMobileSection('howItWorks')}
        >
          <SignalFlowDiagram
            nodes={activeGuide.flowNodes}
            systemTitle={activeApp.title}
          />

          <ol className="grid gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {activeGuide.howItWorksSteps.map((step, index) => (
              <li
                key={index}
                className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5 min-w-0 dark:border-slate-800 dark:bg-[#070b16]"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-cyan-600/10 font-mono text-sm font-bold text-cyan-800 dark:bg-cyan-500/15 dark:text-cyan-300">
                  {index + 1}
                </span>
                <p className="text-[15px] leading-[1.6] text-slate-700 dark:text-slate-200">{step}</p>
              </li>
            ))}
          </ol>
        </ProgressiveGuideSection>

        {/* 3. Main Components */}
        <div className="mt-5 border-t border-slate-200 dark:border-slate-800/80 pt-5 md:mt-12 md:pt-10">
          {/* Mobile Accordion Header (< md) */}
          <button
            type="button"
            onClick={() => toggleMobileSection('components')}
            aria-expanded={mobileOpenSections.components}
            className={`flex md:hidden min-h-[56px] w-full items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-left transition-colors cursor-pointer ${
              mobileOpenSections.components
                ? 'border-cyan-600/45 bg-slate-50 dark:border-cyan-500/45 dark:bg-[#070b16]'
                : 'border-slate-200 bg-slate-50 hover:border-slate-300 dark:border-slate-800 dark:bg-[#070b16] dark:hover:border-slate-700'
            }`}
          >
            <div className="min-w-0 flex-1">
              <div className="font-mono text-[11px] uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
                3. Main Components
              </div>
              <div className="mt-0.5 font-display text-[17px] font-bold text-slate-900 dark:text-white leading-snug">
                Important Hardware ({activeGuide.components.length} Parts)
              </div>
              {!mobileOpenSections.components && (
                <p className="mt-1 text-sm leading-snug text-slate-600 dark:text-slate-300 line-clamp-2">
                  {activeGuide.components.map((c) => c.name).join(' · ')}
                </p>
              )}
            </div>
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-cyan-700 dark:border-slate-700 dark:bg-[#0b1120] dark:text-cyan-400">
              {mobileOpenSections.components ? (
                <ChevronUp className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              )}
            </span>
          </button>

          {/* Desktop Expandable Header (md+) */}
          <button
            type="button"
            onClick={() => setShowComponents((v) => !v)}
            aria-expanded={showComponents}
            className="hidden md:flex min-h-[48px] w-full items-center justify-between gap-4 text-left cursor-pointer"
          >
            <div>
              <div className="font-mono text-xs sm:text-sm uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
                3. Main Components
              </div>
              <h3 className="mt-1.5 inline-flex items-center gap-2 font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                <Cpu className="h-5 w-5 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
                <span>Important Hardware &amp; What Each Part Does</span>
              </h3>
              <p className="mt-1.5 text-[15px] sm:text-base leading-[1.65] text-slate-600 dark:text-slate-300">
                {activeGuide.componentsIntro}
              </p>
            </div>
            <span className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm font-semibold text-cyan-700 dark:border-slate-700 dark:bg-[#070b16] dark:text-cyan-400 shrink-0 whitespace-nowrap">
              <span>{showComponents ? 'Collapse' : 'Show Parts'}</span>
              {showComponents ? (
                <ChevronUp className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              )}
            </span>
          </button>

          <div
            className={
              mobileOpenSections.components
                ? 'mt-3.5 md:mt-5'
                : showComponents
                  ? 'hidden md:block mt-5'
                  : 'hidden'
            }
          >
            <div className="grid gap-3.5 sm:gap-4 sm:grid-cols-2">
              {activeGuide.components.map((component) => (
                <div
                  key={component.name}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5 min-w-0 dark:border-slate-800 dark:bg-[#070b16]"
                >
                  <div className="text-[15px] sm:text-base font-semibold text-cyan-700 dark:text-cyan-300">
                    {component.name}
                  </div>
                  <p className="mt-1.5 sm:mt-2 text-sm sm:text-[15px] leading-[1.6] text-slate-600 dark:text-slate-300">
                    {component.plainRole}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 4. Recommended Beginner Method (Spotlight Always Visible; Deep Breakdown Expandable on Mobile) */}
        <div className="mt-5 border-t border-slate-200 dark:border-slate-800/80 pt-5 md:mt-12 md:pt-10 space-y-4 md:space-y-6">
          <div className="rounded-2xl border border-cyan-600/35 bg-gradient-to-br from-cyan-50 via-slate-50 to-white p-4 sm:p-6 lg:p-7 dark:border-cyan-500/40 dark:from-cyan-950/35 dark:via-[#070b16] dark:to-[#070b16]">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-2 font-mono text-[11px] sm:text-sm uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
                  <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>4. Recommended Beginner Method</span>
                </div>
                <h3 className="mt-1.5 sm:mt-2 font-display text-xl sm:text-[26px] font-bold text-slate-900 dark:text-white leading-snug">
                  {activeGuide.recommendedMethod.methodName}
                </h3>
              </div>
              <div className="hidden sm:block font-mono text-xs sm:text-sm text-cyan-700 dark:text-cyan-300 shrink-0">
                Recommended Starting Point
              </div>
            </div>

            <p className="mt-2.5 sm:mt-3.5 text-[15px] sm:text-base leading-[1.65] sm:leading-[1.7] text-slate-700 dark:text-slate-200">
              {activeGuide.recommendedMethod.introductoryNote}
            </p>

            <p className="mt-2 md:hidden text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              <span className="font-semibold text-cyan-700 dark:text-cyan-300">Why start here: </span>
              {activeGuide.recommendedMethod.whySuitableForBeginners}
            </p>

            <button
              type="button"
              onClick={() => setShowMethodDetailsMobile((v) => !v)}
              aria-expanded={showMethodDetailsMobile}
              className="mt-3.5 flex md:hidden min-h-[44px] w-full items-center justify-between gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-cyan-700 dark:border-slate-700/80 dark:bg-[#0b1120] dark:text-cyan-300 cursor-pointer"
            >
              <span>
                {showMethodDetailsMobile
                  ? 'Hide Detailed Pros, Cons & Tips'
                  : 'Read Why It Works, Pros/Cons & Tips'}
              </span>
              {showMethodDetailsMobile ? (
                <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
            </button>
          </div>

          <div
            className={
              showMethodDetailsMobile
                ? 'space-y-4 md:space-y-6'
                : 'hidden md:block space-y-6'
            }
          >
            <div className="grid gap-3.5 sm:gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5 min-w-0 dark:border-slate-800 dark:bg-[#070b16]">
                <div className="font-mono text-xs uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
                  What problem does it solve?
                </div>
                <p className="mt-2 text-[15px] leading-[1.65] text-slate-700 dark:text-slate-200">
                  {activeGuide.recommendedMethod.problemItSolves}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5 min-w-0 dark:border-slate-800 dark:bg-[#070b16]">
                <div className="font-mono text-xs uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
                  How does it work in simple terms?
                </div>
                <p className="mt-2 text-[15px] leading-[1.65] text-slate-700 dark:text-slate-200">
                  {activeGuide.recommendedMethod.howItWorksSimple}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5 min-w-0 dark:border-slate-800 dark:bg-[#070b16]">
                <div className="font-mono text-xs uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
                  Why is it suitable for beginners here?
                </div>
                <p className="mt-2 text-[15px] leading-[1.65] text-slate-700 dark:text-slate-200">
                  {activeGuide.recommendedMethod.whySuitableForBeginners}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5 min-w-0 dark:border-slate-800 dark:bg-[#070b16]">
                <div className="font-mono text-xs uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
                  Why engineers upgrade later
                </div>
                <p className="mt-2 text-[15px] leading-[1.65] text-slate-700 dark:text-slate-200">
                  {activeGuide.recommendedMethod.whyAdvancedDiffers}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5 min-w-0 dark:border-slate-800 dark:bg-[#070b16]">
                <div className="font-mono text-xs uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  Main Advantages
                </div>
                <ul className="mt-2 space-y-2 text-[15px] leading-[1.6] text-slate-700 dark:text-slate-200 list-disc pl-5">
                  {activeGuide.recommendedMethod.advantages.map((adv) => (
                    <li key={adv}>{adv}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5 min-w-0 dark:border-slate-800 dark:bg-[#070b16]">
                <div className="font-mono text-xs uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  Key Limitations
                </div>
                <ul className="mt-2 space-y-2 text-[15px] leading-[1.6] text-slate-700 dark:text-slate-200 list-disc pl-5">
                  {activeGuide.recommendedMethod.limitations.map((lim) => (
                    <li key={lim}>{lim}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="grid gap-3.5 sm:gap-4 lg:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5 min-w-0 dark:border-slate-800 dark:bg-[#070b16]">
                <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
                  <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Familiar Real-World Example</span>
                </div>
                <p className="mt-2 text-[15px] leading-[1.65] text-slate-700 dark:text-slate-200">
                  {activeGuide.recommendedMethod.realWorldExample}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5 min-w-0 dark:border-slate-800 dark:bg-[#070b16]">
                <div className="font-mono text-xs uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
                  What to Observe in the Simulation
                </div>
                <ul className="mt-2 space-y-2">
                  {activeGuide.recommendedMethod.whatToObserveInSimulation.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2.5 text-[15px] leading-[1.6] text-slate-700 dark:text-slate-200"
                    >
                      <CheckCircle2
                        className="mt-1 h-4 w-4 shrink-0 text-cyan-600 dark:text-cyan-400"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* 5. Understand the Parameters (Terms, Formulas, Concept Diagram & Live Sandbox) */}
        <div className="mt-5 border-t border-slate-200 dark:border-slate-800/80 pt-5 md:mt-12 md:pt-10 min-w-0">
          <BeginnerParameterExplorer
            key={activeApp.id}
            application={activeApp}
            parameterGuides={activeGuide.parameterGuides}
            parameterGuidesIntro={activeGuide.parameterGuidesIntro}
            sandboxIntro={activeGuide.sandboxIntro}
            onSimulateApplication={onSimulateApplication}
          />
        </div>

        {/* 6. Explore the Simulation */}
        <div className="mt-5 border-t border-slate-200 dark:border-slate-800/80 pt-5 md:mt-12 md:pt-10">
          <div className="flex flex-col gap-5 rounded-2xl border border-cyan-600/35 bg-slate-50 p-4 sm:p-6 lg:p-7 dark:border-cyan-500/35 dark:bg-[#070b16] lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl min-w-0">
              <div className="font-mono text-[11px] sm:text-sm uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
                6. Explore the Simulation
              </div>
              <h3 className="mt-1.5 font-display text-lg sm:text-2xl font-bold text-slate-900 dark:text-white">
                {linkedExp
                  ? `Try the ${linkedExp.experimentTitle} Simulation`
                  : `Try ${activeApp.title} in the Laboratory`}
              </h3>
              <p className="mt-2 text-[15px] sm:text-base leading-[1.62] sm:leading-[1.68] text-slate-600 dark:text-slate-300">
                {activeGuide.explorePrompt}
              </p>

              <div className="mt-3.5 space-y-2 sm:space-y-0 sm:flex sm:flex-wrap sm:items-center sm:gap-2.5 text-sm sm:text-[15px] text-slate-600 dark:text-slate-300">
                <span className="block sm:inline text-slate-500 dark:text-slate-400">Related Chapters:</span>
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
                  {activeApp.relatedChapterIds.map((chId) => {
                    const ch = getChapterById(chId);
                    if (!ch) return null;
                    return (
                      <button
                        key={chId}
                        type="button"
                        onClick={() => onNavigate('chapter-detail', { chapterId: chId })}
                        className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-2.5 sm:px-3 py-1.5 font-mono text-xs sm:text-sm text-cyan-700 hover:border-cyan-600/50 hover:text-cyan-800 dark:border-slate-800 dark:bg-[#0b1120] dark:text-cyan-400 dark:hover:border-cyan-500/50 dark:hover:text-cyan-300 cursor-pointer truncate sm:whitespace-nowrap sm:shrink-0 text-left sm:text-center"
                        title={`Ch ${ch.number} · ${ch.title}`}
                      >
                        Ch {ch.number} · {ch.title}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onSimulateApplication(activeApp)}
              className="inline-flex min-h-[48px] w-full lg:w-auto items-center justify-center gap-2 rounded-lg bg-cyan-700 px-5 py-3 text-sm sm:text-base font-semibold text-white transition-colors hover:bg-cyan-600 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              <span>Simulate in Laboratory</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* 7. Learn More — Two Free Curated Resources */}
        <ProgressiveGuideSection
          kicker="7. Learn More"
          title="Two Beginner-Friendly Free Resources"
          subtitle="One clear YouTube explanation to watch and one written article to read—both completely free with no login required."
          preview="1 YouTube video & 1 free beginner article (no login required)"
          isOpen={mobileOpenSections.learnMore}
          onToggle={() => toggleMobileSection('learnMore')}
        >
          <div className="grid gap-4 sm:gap-5 md:grid-cols-2">
            {activeGuide.learnMoreResources.map((res) => {
              const isVideo = res.kind === 'youtube';
              return (
                <a
                  key={res.url}
                  href={res.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-6 transition-colors hover:border-cyan-600/60 dark:border-slate-800 dark:bg-[#070b16] dark:hover:border-cyan-500/60 min-w-0"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 font-mono text-xs sm:text-sm uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
                        {isVideo ? (
                          <PlayCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                        ) : (
                          <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                        )}
                        <span>{res.actionLabel}</span>
                      </span>
                      <span className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 truncate">
                        {res.provider}
                      </span>
                    </div>

                    <h4 className="mt-2.5 sm:mt-3 font-display text-[17px] sm:text-xl font-semibold text-slate-900 group-hover:text-cyan-700 dark:text-white dark:group-hover:text-cyan-300 transition-colors">
                      {res.title}
                    </h4>
                    <p className="mt-2 text-sm sm:text-[15px] leading-[1.6] sm:leading-[1.65] text-slate-600 dark:text-slate-300">
                      {res.description}
                    </p>
                  </div>

                  <div className="mt-4 sm:mt-5 inline-flex min-h-[44px] items-center gap-2 text-sm sm:text-[15px] font-semibold text-cyan-700 group-hover:text-cyan-600 dark:text-cyan-400 dark:group-hover:text-cyan-300">
                    <span>{isVideo ? 'Watch on YouTube' : 'Read Free Article'}</span>
                    <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </div>
                </a>
              );
            })}
          </div>
        </ProgressiveGuideSection>
      </section>
    </div>
  );
}
