import { useEffect, useMemo, useRef, useState } from 'react';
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

export function BeginnerApplicationsView({
  applications,
  onNavigate,
  onSimulateApplication,
}: BeginnerApplicationsViewProps) {
  const [selectedAppId, setSelectedAppId] = useState<string>(
    () => applications[0]?.id ?? 'app-satellite-comms'
  );
  const [showTerms, setShowTerms] = useState<boolean>(false);
  const [showComponents, setShowComponents] = useState<boolean>(true);
  const guidePanelRef = useRef<HTMLElement | null>(null);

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

  const handleSelectApplication = (appId: string, scrollIntoView = false) => {
    setSelectedAppId(appId);
    if (scrollIntoView) {
      window.requestAnimationFrame(() => {
        guidePanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  };

  if (!activeApp || !activeGuide) {
    return (
      <div className="mt-8 rounded-2xl border border-slate-800 bg-[#0b1120] p-8 text-center text-base text-slate-300">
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

  return (
    <div className="mt-8 space-y-10">
      {/* Friendly Orientation Strip */}
      <div className="rounded-2xl border border-slate-800 bg-[#0b1120] px-6 py-5 sm:px-7">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <Compass className="mt-0.5 h-5 w-5 shrink-0 text-cyan-400" aria-hidden="true" />
            <div>
              <h2 className="font-display text-lg sm:text-xl font-semibold text-white">
                New to communication engineering? Start right here.
              </h2>
              <p className="mt-1.5 text-[15px] sm:text-base leading-[1.65] text-slate-300">
                Select any real-world system below to read a plain-language guide covering how it works, why engineers start with a gentle method, every technical parameter with units, and how to test it live in the lab.
              </p>
            </div>
          </div>
          <div className="font-mono text-xs sm:text-sm text-cyan-300 shrink-0 tabular-nums">
            System {activeIndex + 1} of {applications.length}
          </div>
        </div>
      </div>

      {/* Overview Selector Cards Grid */}
      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {applications.map((app) => {
          const guide = getBeginnerGuideByApplicationId(app.id);
          if (!guide) return null;
          const isSelected = app.id === activeApp.id;
          return (
            <article
              key={app.id}
              className={`flex flex-col justify-between overflow-hidden rounded-2xl border bg-[#0b1120] transition-colors ${
                isSelected
                  ? 'border-cyan-500/75 ring-1 ring-cyan-500/35'
                  : 'border-slate-800 hover:border-slate-700'
              }`}
            >
              <div>
                <ApplicationHeroVisual
                  application={app}
                  className="aspect-[16/9] w-full border-b border-slate-800/80"
                />

                <div className="p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                    <span className="font-medium text-cyan-400">{app.domain}</span>
                    <span
                      className={`font-mono text-xs ${
                        isSelected ? 'font-semibold text-cyan-300' : 'text-slate-400'
                      }`}
                    >
                      {isSelected ? 'Currently Viewing' : 'Select Guide'}
                    </span>
                  </div>

                  <h3 className="mt-2.5 font-display text-xl sm:text-[22px] font-bold text-white leading-snug">
                    {app.title}
                  </h3>
                  <p className="mt-2.5 text-[15px] leading-[1.65] text-slate-300">
                    {guide.friendlyTagline}
                  </p>

                  {/* Recommended Starting Method Callout */}
                  <div className="mt-5 rounded-xl border border-slate-800 bg-[#070b16] p-4">
                    <div className="font-mono text-xs uppercase tracking-wider text-slate-400">
                      Recommended Starting Method
                    </div>
                    <div className="mt-1.5 text-[15px] font-semibold text-cyan-300">
                      {guide.recommendedMethod.methodName}
                    </div>
                    <p className="mt-1.5 text-sm leading-[1.6] text-slate-300">
                      {guide.recommendedMethod.whySuitableForBeginners}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 bg-[#070b16] px-6 py-4">
                <button
                  type="button"
                  onClick={() => handleSelectApplication(app.id, true)}
                  aria-pressed={isSelected}
                  className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-cyan-500 text-slate-950'
                      : 'border border-slate-700 bg-[#0b1120] text-slate-200 hover:border-cyan-500/60 hover:text-white'
                  }`}
                >
                  <BookOpen className="h-4 w-4" aria-hidden="true" />
                  <span>{isSelected ? 'Viewing Guide' : 'Open Beginner Guide'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onSimulateApplication(app)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-4 py-2 text-sm font-semibold text-cyan-300 transition-colors hover:bg-cyan-500 hover:text-slate-950 whitespace-nowrap shrink-0 cursor-pointer"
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
        className="scroll-mt-24 rounded-2xl border border-slate-800 bg-[#0b1120] p-6 sm:p-8 lg:p-10"
      >
        {/* Visual Hero Introduction Banner */}
        <div className="grid gap-6 border-b border-slate-800 pb-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7 space-y-4">
            <div className="font-mono text-xs sm:text-sm uppercase tracking-wider text-cyan-400">
              Beginner Learning Guide · {activeApp.domain}
            </div>
            <h2 className="font-display text-2xl sm:text-[30px] lg:text-[34px] font-bold leading-tight text-white">
              {activeApp.title}
            </h2>
            <p className="text-base sm:text-[17px] leading-[1.68] text-slate-200">
              {activeGuide.friendlyTagline}
            </p>

            <div className="rounded-xl border border-slate-800 bg-[#070b16] p-4">
              <div className="font-mono text-xs uppercase tracking-wider text-slate-400">
                Recommended Starting Method
              </div>
              <div className="mt-1 text-base font-semibold text-cyan-300">
                {activeGuide.recommendedMethod.methodName}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {prevApp && (
                <button
                  type="button"
                  onClick={() => handleSelectApplication(prevApp.id, false)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-700 bg-[#070b16] px-3.5 py-2 text-sm font-medium text-slate-200 hover:border-slate-500 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Previous</span>
                </button>
              )}
              {nextApp && (
                <button
                  type="button"
                  onClick={() => handleSelectApplication(nextApp.id, false)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-700 bg-[#070b16] px-3.5 py-2 text-sm font-medium text-slate-200 hover:border-slate-500 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Next System</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onSimulateApplication(activeApp)}
                data-experiment-id={linkedExp?.experimentId ?? ''}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                <span>Simulate in Laboratory</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <ApplicationHeroVisual
              application={activeApp}
              className="aspect-[16/10] w-full rounded-xl border border-slate-800 shadow-lg shadow-black/30"
            />
          </div>
        </div>

        {/* 1. Application Overview */}
        <div className="mt-10 space-y-5">
          <div>
            <div className="font-mono text-xs sm:text-sm uppercase tracking-wider text-cyan-400">
              1. Application Overview
            </div>
            <h3 className="mt-1.5 font-display text-xl sm:text-2xl font-bold text-white">
              What Is It &amp; Where Is It Used?
            </h3>
          </div>

          <div className="grid gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7 space-y-4">
              <div className="space-y-3.5 text-[15px] sm:text-base leading-[1.7] text-slate-200">
                {activeGuide.whatIsIt.map((paragraph, idx) => (
                  <p key={idx}>{paragraph}</p>
                ))}
              </div>

              {/* Optional Beginner Term Helper */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setShowTerms((v) => !v)}
                  aria-expanded={showTerms}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-800 bg-[#070b16] px-4 py-2 text-sm font-semibold text-cyan-400 hover:border-cyan-500/50 hover:text-cyan-300 cursor-pointer"
                >
                  <HelpCircle className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {showTerms ? 'Hide' : 'Show'} Simple Word Definitions (
                    {activeGuide.helpfulTerms.length} everyday terms)
                  </span>
                  {showTerms ? (
                    <ChevronUp className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>

                {showTerms && (
                  <dl className="mt-4 grid gap-4 rounded-2xl border border-slate-800 bg-[#070b16] p-5 sm:grid-cols-3">
                    {activeGuide.helpfulTerms.map((item) => (
                      <div key={item.term}>
                        <dt className="text-[15px] font-semibold text-cyan-300">
                          {item.term}
                        </dt>
                        <dd className="mt-1.5 text-sm sm:text-[15px] leading-[1.65] text-slate-300">
                          {item.plainDefinition}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            </div>

            <div className="lg:col-span-5 space-y-4">
              <p className="text-[15px] sm:text-base leading-[1.68] text-slate-300">
                {activeGuide.whereUsedIntro}
              </p>
              <ul className="space-y-3.5">
                {activeGuide.realWorldUses.map((use) => (
                  <li
                    key={use.place}
                    className="rounded-xl border border-slate-800 bg-[#070b16] p-4"
                  >
                    <div className="text-base font-semibold text-white">
                      {use.place}
                    </div>
                    <p className="mt-1.5 text-[15px] leading-[1.65] text-slate-300">
                      {use.explanation}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* 2. How It Works */}
        <div className="mt-12 border-t border-slate-800/80 pt-10 space-y-6">
          <div>
            <div className="font-mono text-xs sm:text-sm uppercase tracking-wider text-cyan-400">
              2. How It Works
            </div>
            <h3 className="mt-1.5 font-display text-xl sm:text-2xl font-bold text-white">
              How Communication Happens Step by Step
            </h3>
            <p className="mt-2 max-w-4xl text-[15px] sm:text-base leading-[1.68] text-slate-300">
              {activeGuide.howItWorksIntro}
            </p>
          </div>

          <SignalFlowDiagram
            nodes={activeGuide.flowNodes}
            systemTitle={activeApp.title}
          />

          <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {activeGuide.howItWorksSteps.map((step, index) => (
              <li
                key={index}
                className="flex items-start gap-3.5 rounded-xl border border-slate-800 bg-[#070b16] p-5"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-cyan-500/15 font-mono text-sm font-bold text-cyan-300">
                  {index + 1}
                </span>
                <p className="text-[15px] leading-[1.65] text-slate-200">{step}</p>
              </li>
            ))}
          </ol>
        </div>

        {/* 3. Main Components */}
        <div className="mt-12 border-t border-slate-800/80 pt-10">
          <button
            type="button"
            onClick={() => setShowComponents((v) => !v)}
            aria-expanded={showComponents}
            className="flex min-h-[48px] w-full items-center justify-between gap-4 text-left cursor-pointer"
          >
            <div>
              <div className="font-mono text-xs sm:text-sm uppercase tracking-wider text-cyan-400">
                3. Main Components
              </div>
              <h3 className="mt-1.5 inline-flex items-center gap-2 font-display text-xl sm:text-2xl font-bold text-white">
                <Cpu className="h-5 w-5 text-cyan-400" aria-hidden="true" />
                <span>Important Hardware &amp; What Each Part Does</span>
              </h3>
              <p className="mt-1.5 text-[15px] sm:text-base leading-[1.65] text-slate-300">
                {activeGuide.componentsIntro}
              </p>
            </div>
            <span className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-700 bg-[#070b16] px-3.5 py-2 text-sm font-semibold text-cyan-400 shrink-0 whitespace-nowrap">
              <span>{showComponents ? 'Collapse' : 'Show Parts'}</span>
              {showComponents ? (
                <ChevronUp className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              )}
            </span>
          </button>

          {showComponents && (
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {activeGuide.components.map((component) => (
                <div
                  key={component.name}
                  className="rounded-xl border border-slate-800 bg-[#070b16] p-5"
                >
                  <div className="text-base font-semibold text-cyan-300">
                    {component.name}
                  </div>
                  <p className="mt-2 text-[15px] leading-[1.65] text-slate-300">
                    {component.plainRole}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 4. Recommended Beginner Method */}
        <div className="mt-12 border-t border-slate-800/80 pt-10 space-y-6">
          <div className="rounded-2xl border border-cyan-500/40 bg-gradient-to-br from-cyan-950/35 via-[#070b16] to-[#070b16] p-6 sm:p-7">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="inline-flex items-center gap-2 font-mono text-xs sm:text-sm uppercase tracking-wider text-cyan-400">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>4. Recommended Beginner Method</span>
                </div>
                <h3 className="mt-2 font-display text-2xl sm:text-[26px] font-bold text-white">
                  {activeGuide.recommendedMethod.methodName}
                </h3>
              </div>
              <div className="font-mono text-xs sm:text-sm text-cyan-300 shrink-0">
                Recommended Starting Point
              </div>
            </div>

            <p className="mt-3.5 text-[15px] sm:text-base leading-[1.7] text-slate-200">
              {activeGuide.recommendedMethod.introductoryNote}
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-slate-800 bg-[#070b16] p-5">
              <div className="font-mono text-xs uppercase tracking-wider text-cyan-400">
                What problem does it solve?
              </div>
              <p className="mt-2.5 text-[15px] leading-[1.68] text-slate-200">
                {activeGuide.recommendedMethod.problemItSolves}
              </p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#070b16] p-5">
              <div className="font-mono text-xs uppercase tracking-wider text-cyan-400">
                How does it work in simple terms?
              </div>
              <p className="mt-2.5 text-[15px] leading-[1.68] text-slate-200">
                {activeGuide.recommendedMethod.howItWorksSimple}
              </p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#070b16] p-5">
              <div className="font-mono text-xs uppercase tracking-wider text-cyan-400">
                Why is it suitable for beginners here?
              </div>
              <p className="mt-2.5 text-[15px] leading-[1.68] text-slate-200">
                {activeGuide.recommendedMethod.whySuitableForBeginners}
              </p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#070b16] p-5">
              <div className="font-mono text-xs uppercase tracking-wider text-cyan-400">
                Why engineers upgrade later
              </div>
              <p className="mt-2.5 text-[15px] leading-[1.68] text-slate-200">
                {activeGuide.recommendedMethod.whyAdvancedDiffers}
              </p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#070b16] p-5">
              <div className="font-mono text-xs uppercase tracking-wider text-emerald-400">
                Main Advantages
              </div>
              <ul className="mt-2.5 space-y-2 text-[15px] leading-[1.65] text-slate-200 list-disc pl-5">
                {activeGuide.recommendedMethod.advantages.map((adv) => (
                  <li key={adv}>{adv}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#070b16] p-5">
              <div className="font-mono text-xs uppercase tracking-wider text-amber-300">
                Key Limitations
              </div>
              <ul className="mt-2.5 space-y-2 text-[15px] leading-[1.65] text-slate-200 list-disc pl-5">
                {activeGuide.recommendedMethod.limitations.map((lim) => (
                  <li key={lim}>{lim}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-800 bg-[#070b16] p-5">
              <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-cyan-400">
                <Layers className="h-4 w-4" aria-hidden="true" />
                <span>Familiar Real-World Example</span>
              </div>
              <p className="mt-2.5 text-[15px] leading-[1.68] text-slate-200">
                {activeGuide.recommendedMethod.realWorldExample}
              </p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#070b16] p-5">
              <div className="font-mono text-xs uppercase tracking-wider text-cyan-400">
                What to Observe in the Simulation
              </div>
              <ul className="mt-2.5 space-y-2.5">
                {activeGuide.recommendedMethod.whatToObserveInSimulation.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2.5 text-[15px] leading-[1.6] text-slate-200"
                  >
                    <CheckCircle2
                      className="mt-1 h-4 w-4 shrink-0 text-cyan-400"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* 5. Understand the Parameters (Terms, Formulas, Concept Diagram & Live Sandbox) */}
        <div className="mt-12 border-t border-slate-800/80 pt-10">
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
        <div className="mt-12 border-t border-slate-800/80 pt-10">
          <div className="flex flex-col gap-6 rounded-2xl border border-cyan-500/35 bg-[#070b16] p-6 sm:p-7 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <div className="font-mono text-xs sm:text-sm uppercase tracking-wider text-cyan-400">
                6. Explore the Simulation
              </div>
              <h3 className="mt-1.5 font-display text-xl sm:text-2xl font-bold text-white">
                {linkedExp
                  ? `Try the ${linkedExp.experimentTitle} Simulation`
                  : `Try ${activeApp.title} in the Laboratory`}
              </h3>
              <p className="mt-2 text-[15px] sm:text-base leading-[1.68] text-slate-300">
                {activeGuide.explorePrompt}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-2.5 text-[15px] text-slate-300">
                <span>Related Course Chapters:</span>
                {activeApp.relatedChapterIds.map((chId) => {
                  const ch = getChapterById(chId);
                  if (!ch) return null;
                  return (
                    <button
                      key={chId}
                      type="button"
                      onClick={() => onNavigate('chapter-detail', { chapterId: chId })}
                      className="min-h-[44px] rounded-lg border border-slate-800 bg-[#0b1120] px-3 py-1.5 font-mono text-sm text-cyan-400 hover:border-cyan-500/50 hover:text-cyan-300 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Ch {ch.number} · {ch.title}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onSimulateApplication(activeApp)}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-lg bg-cyan-500 px-5 py-3 text-sm sm:text-base font-semibold text-slate-950 transition-colors hover:bg-cyan-400 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              <span>Simulate in Laboratory</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* 7. Learn More — Two Free Curated Resources */}
        <div className="mt-12 border-t border-slate-800/80 pt-10">
          <div>
            <div className="font-mono text-xs sm:text-sm uppercase tracking-wider text-cyan-400">
              7. Learn More
            </div>
            <h3 className="mt-1.5 font-display text-xl sm:text-2xl font-bold text-white">
              Two Beginner-Friendly Free Resources
            </h3>
            <p className="mt-1.5 text-[15px] sm:text-base leading-[1.65] text-slate-300">
              One clear YouTube explanation to watch and one written article to read—both completely free with no login required.
            </p>
          </div>

          <div className="mt-5 grid gap-5 md:grid-cols-2">
            {activeGuide.learnMoreResources.map((res) => {
              const isVideo = res.kind === 'youtube';
              return (
                <a
                  key={res.url}
                  href={res.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#070b16] p-6 transition-colors hover:border-cyan-500/60"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 font-mono text-xs sm:text-sm uppercase tracking-wider text-cyan-400">
                        {isVideo ? (
                          <PlayCircle className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <BookOpen className="h-4 w-4" aria-hidden="true" />
                        )}
                        <span>{res.actionLabel}</span>
                      </span>
                      <span className="text-xs sm:text-sm text-slate-400">{res.provider}</span>
                    </div>

                    <h4 className="mt-3 font-display text-lg sm:text-xl font-semibold text-white group-hover:text-cyan-300 transition-colors">
                      {res.title}
                    </h4>
                    <p className="mt-2.5 text-[15px] leading-[1.65] text-slate-300">
                      {res.description}
                    </p>
                  </div>

                  <div className="mt-5 inline-flex min-h-[44px] items-center gap-2 text-sm sm:text-[15px] font-semibold text-cyan-400 group-hover:text-cyan-300">
                    <span>{isVideo ? 'Watch on YouTube' : 'Read Free Article'}</span>
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </div>
                </a>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
