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
import { HorizontalCarousel } from '../ui/HorizontalCarousel';
import { ApplicationHeroVisual } from './ApplicationHeroVisual';
import { BeginnerParameterExplorer } from './BeginnerParameterExplorer';
import { SignalFlowDiagram } from './SignalFlowDiagram';
import { getBeginnerGuideByApplicationId } from '../../content/beginnerApplications';
import {
  getExperimentByApplicationId,
  getExperimentById,
} from '../../content/experiments/experimentRegistry';
import { getChapterById } from '../../content/registry/curriculumRegistry';
import { prefersReducedMotion, scrollIntoViewRespectingMotion } from '../../utils/motion';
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
  'app-wireless-mimo': 'Phased MIMO',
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
          ? 'mt-5 border-t border-[var(--ml-border)] pt-5 md:mt-10 md:pt-8'
          : 'mt-6 md:mt-8'
      }
    >
      {/* Mobile-only progressive accordion button (< md) */}
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className={`flex md:hidden min-h-[56px] w-full items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-left transition-colors cursor-pointer ml-panel ${
          isOpen
            ? 'border-[var(--ml-accent)]'
            : 'hover:border-[var(--ml-border-strong)]'
        }`}
      >
        <div className="min-w-0 flex-1">
          <div className="ml-kicker text-[11px]">
            {kicker}
          </div>
          <div className="ml-h3 mt-0.5 leading-snug">
            {title}
          </div>
          {!isOpen && preview && (
            <p className="ml-body-sm mt-1 text-[var(--ml-text-muted)] line-clamp-2">
              {preview}
            </p>
          )}
        </div>
        <span className="ml-btn-icon shrink-0 text-[var(--ml-accent-text)]">
          {isOpen ? (
            <ChevronUp className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          )}
        </span>
      </button>

      {/* Body: always rendered open on md+ desktop, progressively toggled on < md mobile */}
      <div className={isOpen ? 'ml-reveal mt-4 md:mt-0 space-y-5' : 'hidden md:block space-y-5'}>
        <div className="hidden md:block">
          <div className="ml-kicker">
            {kicker}
          </div>
          <h3 className="ml-h2 mt-1.5">
            {title}
          </h3>
          {subtitle && (
            <p className="ml-body mt-2 max-w-4xl text-[var(--ml-text-muted)]">
              {subtitle}
            </p>
          )}
        </div>
        {subtitle && isOpen && (
          <p className="md:hidden ml-body-sm text-[var(--ml-text-muted)]">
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
    container.scrollTo({
      left: Math.max(0, offset),
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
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
        scrollIntoViewRespectingMotion(guidePanelRef.current, 'start');
      }
      return;
    }

    if (options.scrollDesktopGrid) {
      window.requestAnimationFrame(() => {
        scrollIntoViewRespectingMotion(guidePanelRef.current, 'start');
      });
    }
  };

  if (!activeApp || !activeGuide) {
    return (
      <div className="ml-card mt-6 md:mt-8 rounded-2xl border p-6 sm:p-8 text-center ml-body text-[var(--ml-text-muted)]">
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
    <div className="mt-4 md:mt-8 space-y-4 md:space-y-8">
      {/* Mobile Horizontal Application Switcher (< md) */}
      <nav
        aria-label="Choose engineering application"
        className="md:hidden ml-card rounded-2xl border px-3.5 py-2.5"
      >
        <div className="mb-1.5 flex items-center justify-between text-[11px] font-mono text-[var(--ml-text-muted)]">
          <span>Select System ({activeIndex + 1}/{applications.length})</span>
          <span className="text-[var(--ml-accent-text)]">Swipe horizontally</span>
        </div>
        <div
          ref={mobileScrollerRef}
          className="flex flex-nowrap items-center gap-2 overflow-x-auto snap-x snap-mandatory no-scrollbar"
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
                data-active={isSelected}
                onClick={() => handleSelectApplication(app.id, { isMobileBar: true })}
                className="ml-chip snap-start min-h-[44px] shrink-0 text-sm"
              >
                {shortLabel}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Friendly Orientation Strip (Desktop/Tablet md+ only) */}
      <div className="hidden md:block ml-card rounded-2xl border px-6 py-5 sm:px-7">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <Compass className="mt-0.5 h-5 w-5 shrink-0 text-[var(--ml-accent)]" aria-hidden="true" />
            <div>
              <h2 className="ml-h3">
                New to communication engineering? Start right here.
              </h2>
              <p className="ml-body-sm mt-1.5 text-[var(--ml-text-muted)]">
                Select any real-world system below to read a plain-language guide covering how it works, why engineers start with a gentle method, every technical parameter with units, and how to test it live in the lab.
              </p>
            </div>
          </div>
          <div className="font-mono text-xs sm:text-sm text-[var(--ml-accent-text)] shrink-0 tabular-nums">
            System {activeIndex + 1} of {applications.length}
          </div>
        </div>
      </div>

      {/* Overview Selector Carousel (Desktop/Tablet md+ only — mobile uses horizontal switcher above) */}
      <div className="hidden md:block">
        <HorizontalCarousel
          ariaLabel="Engineering application guides"
          mobileLayout="horizontal-strip"
          recalcKey={applications.length}
          hintLabel={`${applications.length} Systems`}
        >
          {applications.map((app) => {
            const guide = getBeginnerGuideByApplicationId(app.id);
            if (!guide) return null;
            const isSelected = app.id === activeApp.id;
            return (
              <article
                key={app.id}
                className={`ml-card ml-card-interactive group flex w-[335px] lg:w-[365px] xl:w-[385px] shrink-0 snap-start flex-col justify-between overflow-hidden rounded-2xl border min-w-0 ${
                  isSelected
                    ? 'border-[var(--ml-accent)] ring-1 ring-[var(--ml-accent)]/35'
                    : ''
                }`}
              >
              <div>
                <div className="overflow-hidden border-b border-[var(--ml-border)]">
                  <ApplicationHeroVisual
                    application={app}
                    className="aspect-[16/9] w-full transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                </div>

                <div className="p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                    <span className="ml-kicker">{app.domain}</span>
                    <span
                      className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold ${
                        isSelected
                          ? 'bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]'
                          : 'bg-[var(--ml-bg-subtle)] text-[var(--ml-text-muted)]'
                      }`}
                    >
                      {isSelected ? 'Currently Viewing' : 'Select Guide'}
                    </span>
                  </div>

                  <h3 className="ml-h3 mt-2.5 leading-snug">
                    {app.title}
                  </h3>
                  <p className="ml-body-sm mt-2 text-[var(--ml-text-muted)]">
                    {guide.friendlyTagline}
                  </p>

                  {/* Recommended Starting Method Callout */}
                  <div className="ml-callout-accent mt-4">
                    <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">
                      Recommended Starting Method
                    </div>
                    <div className="mt-1 text-[15px] font-semibold text-[var(--ml-accent-text)]">
                      {guide.recommendedMethod.methodName}
                    </div>
                    <p className="ml-body-sm mt-1 text-[var(--ml-text-muted)] line-clamp-2">
                      {guide.recommendedMethod.whySuitableForBeginners}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)] px-5 py-3.5 sm:px-6">
                <button
                  type="button"
                  onClick={() => handleSelectApplication(app.id, { scrollDesktopGrid: true })}
                  aria-pressed={isSelected}
                  className={
                    isSelected
                      ? 'ml-btn-primary min-h-[44px] rounded-xl px-4 py-2 text-sm whitespace-nowrap shrink-0'
                      : 'ml-btn-secondary whitespace-nowrap shrink-0'
                  }
                >
                  <BookOpen className="h-4 w-4" aria-hidden="true" />
                  <span>{isSelected ? 'Viewing Guide' : 'Open Guide'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onSimulateApplication(app)}
                  className="ml-btn-secondary whitespace-nowrap shrink-0"
                >
                  <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                  <span>Simulate in Lab</span>
                </button>
              </div>
            </article>
            );
          })}
        </HorizontalCarousel>
      </div>

      {/* Detailed Step-by-Step Beginner Learning Guide Workspace */}
      <section
        ref={guidePanelRef}
        id="beginner-guide-workspace"
        aria-label={`Beginner guide for ${activeApp.title}`}
        className="ml-card scroll-mt-4 md:scroll-mt-24 rounded-2xl border p-4 sm:p-6 lg:p-8 min-w-0"
      >
        {/* Visual Hero Introduction Banner */}
        <div key={activeApp.id} className="ml-tab-panel grid gap-5 sm:gap-6 border-b border-[var(--ml-border)] pb-6 sm:pb-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5 lg:order-2">
            <ApplicationHeroVisual
              application={activeApp}
              className="aspect-[16/9] lg:aspect-[16/10] w-full rounded-xl border border-[var(--ml-border)] shadow-sm"
            />
          </div>

          <div className="lg:col-span-7 lg:order-1 space-y-3 sm:space-y-4 min-w-0">
            <div className="ml-kicker">
              Beginner Guide · {activeApp.domain}
            </div>
            <h2 className="ml-h2 sm:!text-[30px]">
              {activeApp.title}
            </h2>
            <p className="ml-body">
              {activeGuide.friendlyTagline}
            </p>

            <div className="ml-panel rounded-xl border p-3.5 sm:p-4">
              <div className="font-mono text-[11px] sm:text-xs uppercase tracking-wider text-[var(--ml-text-muted)]">
                Recommended Starting Method
              </div>
              <div className="mt-1 text-[15px] sm:text-base font-semibold text-[var(--ml-accent-text)]">
                {activeGuide.recommendedMethod.methodName}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onSimulateApplication(activeApp)}
                data-experiment-id={linkedExp?.experimentId ?? ''}
                className="ml-btn-primary min-h-[44px] w-full sm:w-auto rounded-xl px-5 py-2.5 text-sm sm:text-[15px] whitespace-nowrap shrink-0 sm:order-3"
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
                      className="ml-btn-secondary whitespace-nowrap shrink-0"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      <span>Previous</span>
                    </button>
                  )}
                  {nextApp && (
                    <button
                      type="button"
                      onClick={() => handleSelectApplication(nextApp.id, { isMobileBar: true })}
                      className="ml-btn-secondary whitespace-nowrap shrink-0"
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
              <div className="space-y-3 text-[15px] sm:text-base leading-[1.68] text-[#344763] dark:text-slate-200">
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
                  className="ml-btn-secondary !justify-between sm:!justify-start text-[var(--ml-accent-text)]"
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
                  className="ml-btn-secondary md:hidden !justify-between"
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
                <dl className="ml-panel ml-reveal rounded-xl border divide-y sm:divide-y-0 sm:grid sm:grid-cols-3 sm:divide-x divide-[var(--ml-border-subtle)]">
                  {activeGuide.helpfulTerms.map((item) => (
                    <div key={item.term} className="p-4 min-w-0">
                      <dt className="text-[15px] font-semibold text-[var(--ml-accent-text)]">{item.term}</dt>
                      <dd className="ml-body-sm mt-1 text-[var(--ml-text-muted)]">
                        {item.plainDefinition}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>

            <div
              className={`lg:col-span-5 space-y-3.5 min-w-0 ${
                showMobileUses ? 'block ml-reveal' : 'hidden md:block'
              }`}
            >
              <p className="ml-body-sm text-[var(--ml-text-muted)]">
                {activeGuide.whereUsedIntro}
              </p>
              <ul className="ml-panel rounded-xl border divide-y divide-[var(--ml-border-subtle)]">
                {activeGuide.realWorldUses.map((use) => (
                  <li
                    key={use.place}
                    className="p-4"
                  >
                    <div className="text-[15px] sm:text-base font-semibold text-[var(--ml-text-primary)]">
                      {use.place}
                    </div>
                    <p className="ml-body-sm mt-1 text-[var(--ml-text-muted)]">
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
                className="ml-panel flex items-start gap-3 rounded-xl border p-4 sm:p-5 min-w-0"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[var(--ml-accent-soft)] font-mono text-sm font-bold text-[var(--ml-accent-text)]">
                  {index + 1}
                </span>
                <p className="ml-body-sm text-[var(--ml-text-body)]">{step}</p>
              </li>
            ))}
          </ol>
        </ProgressiveGuideSection>

        {/* 3. Main Components */}
        <div className="mt-5 border-t border-[var(--ml-border)] pt-5 md:mt-10 md:pt-8">
          {/* Mobile Accordion Header (< md) */}
          <button
            type="button"
            onClick={() => toggleMobileSection('components')}
            aria-expanded={mobileOpenSections.components}
            className={`ml-panel flex md:hidden min-h-[56px] w-full items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-left transition-colors cursor-pointer ${
              mobileOpenSections.components
                ? 'border-[var(--ml-accent)]'
                : 'hover:border-[var(--ml-border-strong)]'
            }`}
          >
            <div className="min-w-0 flex-1">
              <div className="ml-kicker text-[11px]">
                3. Main Components
              </div>
              <div className="ml-h3 mt-0.5 leading-snug">
                Important Hardware ({activeGuide.components.length} Parts)
              </div>
              {!mobileOpenSections.components && (
                <p className="ml-body-sm mt-1 text-[var(--ml-text-muted)] line-clamp-2">
                  {activeGuide.components.map((c) => c.name).join(' · ')}
                </p>
              )}
            </div>
            <span className="ml-btn-icon shrink-0 text-[var(--ml-accent-text)]">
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
              <div className="ml-kicker">
                3. Main Components
              </div>
              <h3 className="ml-h2 mt-1.5 inline-flex items-center gap-2">
                <Cpu className="h-5 w-5 text-[var(--ml-accent)]" aria-hidden="true" />
                <span>Important Hardware &amp; What Each Part Does</span>
              </h3>
              <p className="ml-body mt-1.5 text-[var(--ml-text-muted)]">
                {activeGuide.componentsIntro}
              </p>
            </div>
            <span className="ml-btn-secondary shrink-0 whitespace-nowrap">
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
                ? 'ml-reveal mt-3.5 md:mt-5'
                : showComponents
                  ? 'hidden md:block md:ml-reveal mt-5'
                  : 'hidden'
            }
          >
            <div className="grid gap-3.5 sm:gap-4 sm:grid-cols-2">
              {activeGuide.components.map((component) => (
                <div
                  key={component.name}
                  className="ml-panel rounded-xl border p-4 sm:p-5 min-w-0"
                >
                  <div className="text-[15px] sm:text-base font-semibold text-[var(--ml-accent-text)]">
                    {component.name}
                  </div>
                  <p className="ml-body-sm mt-1.5 sm:mt-2 text-[var(--ml-text-muted)]">
                    {component.plainRole}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 4. Recommended Beginner Method (Spotlight Always Visible; Deep Breakdown Expandable on Mobile) */}
        <div className="mt-5 border-t border-[var(--ml-border)] pt-5 md:mt-10 md:pt-8 space-y-4 md:space-y-6">
          <div className="ml-feature-band rounded-2xl border p-4 sm:p-6 lg:p-7">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-2 font-mono text-[11px] sm:text-sm uppercase tracking-wider text-[#066d78] dark:text-[#47d3d5]">
                  <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>4. Recommended Beginner Method</span>
                </div>
                <h3 className="mt-1.5 sm:mt-2 font-display text-xl sm:text-[26px] font-bold text-[#17243a] dark:text-white leading-snug">
                  {activeGuide.recommendedMethod.methodName}
                </h3>
              </div>
              <div className="hidden sm:block font-mono text-xs sm:text-sm text-[#066d78] dark:text-[#47d3d5] shrink-0">
                Recommended Starting Point
              </div>
            </div>

            <p className="mt-2.5 sm:mt-3.5 text-[15px] sm:text-base leading-[1.65] sm:leading-[1.7] text-[#344763] dark:text-slate-200">
              {activeGuide.recommendedMethod.introductoryNote}
            </p>

            <p className="mt-2 md:hidden text-sm leading-relaxed text-[#52647b] dark:text-slate-300">
              <span className="font-semibold text-[#066d78] dark:text-[#47d3d5]">Why start here: </span>
              {activeGuide.recommendedMethod.whySuitableForBeginners}
            </p>

            <button
              type="button"
              onClick={() => setShowMethodDetailsMobile((v) => !v)}
              aria-expanded={showMethodDetailsMobile}
              className="ml-btn-secondary mt-3.5 md:hidden w-full !justify-between text-[var(--ml-accent-text)]"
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
                ? 'ml-reveal space-y-4 md:space-y-5'
                : 'hidden md:block space-y-5'
            }
          >
            <div className="ml-panel rounded-2xl border divide-y md:divide-y-0 md:grid md:grid-cols-2 divide-[var(--ml-border-subtle)]">
              <div className="p-4 sm:p-5 min-w-0">
                <div className="ml-kicker">
                  What problem does it solve?
                </div>
                <p className="mt-2 text-[15px] leading-[1.65] text-[var(--ml-text-body)]">
                  {activeGuide.recommendedMethod.problemItSolves}
                </p>
              </div>

              <div className="p-4 sm:p-5 md:border-l md:border-[var(--ml-border-subtle)] min-w-0">
                <div className="ml-kicker">
                  How does it work in simple terms?
                </div>
                <p className="mt-2 text-[15px] leading-[1.65] text-[var(--ml-text-body)]">
                  {activeGuide.recommendedMethod.howItWorksSimple}
                </p>
              </div>

              <div className="p-4 sm:p-5 md:border-t md:border-[var(--ml-border-subtle)] min-w-0">
                <div className="ml-kicker">
                  Why is it suitable for beginners here?
                </div>
                <p className="mt-2 text-[15px] leading-[1.65] text-[var(--ml-text-body)]">
                  {activeGuide.recommendedMethod.whySuitableForBeginners}
                </p>
              </div>

              <div className="p-4 sm:p-5 md:border-t md:border-l md:border-[var(--ml-border-subtle)] min-w-0">
                <div className="ml-kicker">
                  Why engineers upgrade later
                </div>
                <p className="mt-2 text-[15px] leading-[1.65] text-[var(--ml-text-body)]">
                  {activeGuide.recommendedMethod.whyAdvancedDiffers}
                </p>
              </div>

              <div className="p-4 sm:p-5 md:border-t md:border-[var(--ml-border-subtle)] min-w-0">
                <div className="font-mono text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  Main Advantages
                </div>
                <ul className="mt-2 space-y-2 text-[15px] leading-[1.6] text-[var(--ml-text-body)] list-disc pl-5">
                  {activeGuide.recommendedMethod.advantages.map((adv) => (
                    <li key={adv}>{adv}</li>
                  ))}
                </ul>
              </div>

              <div className="p-4 sm:p-5 md:border-t md:border-l md:border-[var(--ml-border-subtle)] min-w-0">
                <div className="font-mono text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  Key Limitations
                </div>
                <ul className="mt-2 space-y-2 text-[15px] leading-[1.6] text-[var(--ml-text-body)] list-disc pl-5">
                  {activeGuide.recommendedMethod.limitations.map((lim) => (
                    <li key={lim}>{lim}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="grid gap-3.5 sm:gap-4 lg:grid-cols-2">
              <div className="ml-callout-indigo min-w-0">
                <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--ml-indigo-text)]">
                  <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Familiar Real-World Example</span>
                </div>
                <p className="mt-2 text-[15px] leading-[1.65] text-[var(--ml-text-body)]">
                  {activeGuide.recommendedMethod.realWorldExample}
                </p>
              </div>

              <div className="ml-callout-accent min-w-0">
                <div className="ml-kicker">
                  What to Observe in the Simulation
                </div>
                <ul className="mt-2 space-y-2">
                  {activeGuide.recommendedMethod.whatToObserveInSimulation.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2.5 text-[15px] leading-[1.6] text-[var(--ml-text-body)]"
                    >
                      <CheckCircle2
                        className="mt-1 h-4 w-4 shrink-0 text-[var(--ml-accent-text)]"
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
        <div className="mt-5 border-t border-[#d8e1ed] dark:border-[#303945] pt-5 md:mt-12 md:pt-10 min-w-0">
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
        <div className="mt-5 border-t border-[var(--ml-border)] pt-5 md:mt-10 md:pt-8">
          <div className="ml-panel flex flex-col gap-5 rounded-2xl border p-4 sm:p-6 lg:p-7 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl min-w-0">
              <div className="ml-kicker">
                6. Explore the Simulation
              </div>
              <h3 className="ml-h2 mt-1.5">
                {linkedExp
                  ? `Try the ${linkedExp.experimentTitle} Simulation`
                  : `Try ${activeApp.title} in the Laboratory`}
              </h3>
              <p className="ml-body mt-2 text-[var(--ml-text-muted)]">
                {activeGuide.explorePrompt}
              </p>

              <div className="mt-3.5 space-y-2 sm:space-y-0 sm:flex sm:flex-wrap sm:items-center sm:gap-2.5 text-sm text-[var(--ml-text-muted)]">
                <span className="block sm:inline">Related Chapters:</span>
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
                  {activeApp.relatedChapterIds.map((chId) => {
                    const ch = getChapterById(chId);
                    if (!ch) return null;
                    return (
                      <button
                        key={chId}
                        type="button"
                        onClick={() => onNavigate('chapter-detail', { chapterId: chId })}
                        className="ml-chip min-w-0 justify-start sm:justify-center font-mono text-[var(--ml-accent-text)] truncate sm:whitespace-nowrap sm:shrink-0"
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
              className="ml-btn-primary min-h-[44px] w-full lg:w-auto rounded-xl px-5 py-3 text-sm sm:text-[15px] whitespace-nowrap shrink-0"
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
                  className="relative ml-panel ml-card-interactive group flex flex-col justify-between rounded-2xl border p-4 sm:p-6 min-w-0"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="ml-kicker inline-flex items-center gap-2">
                        {isVideo ? (
                          <PlayCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                        ) : (
                          <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                        )}
                        <span>{res.actionLabel}</span>
                        <span className="sr-only"> (opens in a new tab)</span>
                      </span>
                      <span className="ml-label truncate">
                        {res.provider}
                      </span>
                    </div>

                    <h4 className="ml-h3 mt-2.5 sm:mt-3 group-hover:text-[var(--ml-accent-text)] transition-colors">
                      {res.title}
                    </h4>
                    <p className="ml-body-sm mt-2 text-[var(--ml-text-muted)]">
                      {res.description}
                    </p>
                  </div>

                  <div className="mt-4 sm:mt-5 inline-flex min-h-[44px] items-center gap-2 text-sm sm:text-[15px] font-semibold text-[var(--ml-accent-text)]">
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
