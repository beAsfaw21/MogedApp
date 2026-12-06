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
  Radio,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import type { AppRoute } from '../layout/Navbar';
import { ResilientImage } from '../ui/ResilientImage';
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
      <div className="mt-8 rounded-xl border border-slate-800 bg-[#0b1120] p-8 text-center text-slate-300">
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
    <div className="mt-7 space-y-10">
      {/* Friendly Orientation Strip */}
      <div className="rounded-xl border border-slate-800 bg-[#0b1120] px-5 py-4 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <Compass className="mt-0.5 h-5 w-5 shrink-0 text-cyan-400" aria-hidden="true" />
            <div>
              <h2 className="font-display text-base sm:text-lg font-semibold text-white">
                New to communication engineering? Start right here.
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-300">
                Choose any real-world technology below to follow what it does in everyday life, how signals travel step by step, why engineers begin with a gentle starting method, and where to explore it live in the lab.
              </p>
            </div>
          </div>
          <div className="font-mono text-xs text-slate-400 shrink-0">
            6 Guided Systems
          </div>
        </div>
      </div>

      {/* Overview Cards Grid — Every card highlights Recommended Starting Method visibly */}
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {applications.map((app) => {
          const guide = getBeginnerGuideByApplicationId(app.id);
          if (!guide) return null;
          const isSelected = app.id === activeApp.id;
          return (
            <article
              key={app.id}
              className={`flex flex-col justify-between overflow-hidden rounded-xl border bg-[#0b1120] transition-colors ${
                isSelected
                  ? 'border-cyan-500/70 ring-1 ring-cyan-500/30'
                  : 'border-slate-800 hover:border-slate-700'
              }`}
            >
              <div>
                {app.imageUrl ? (
                  <div className="aspect-[16/9] w-full overflow-hidden bg-slate-900">
                    <ResilientImage
                      src={app.imageUrl}
                      alt={app.title}
                      fallbackTitle={app.domain}
                      className="h-full w-full"
                    />
                  </div>
                ) : (
                  <div className="flex aspect-[16/9] w-full flex-col justify-between bg-[#070b16] p-5 border-b border-slate-800/80">
                    <div className="flex items-center justify-between text-xs font-mono text-cyan-400">
                      <span>{app.domain}</span>
                      <Radio className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs text-slate-200">
                      {guide.flowNodes.slice(0, 4).map((node, i) => (
                        <div
                          key={node.id}
                          className="flex items-center gap-2 rounded border border-slate-800 bg-[#0b1120] px-2.5 py-1.5"
                        >
                          <span className="font-mono text-[11px] font-semibold text-cyan-400">
                            {i + 1}.
                          </span>
                          <span className="truncate font-medium">{node.label}</span>
                        </div>
                      ))}
                    </div>
                    <div className="text-xs text-slate-400">
                      Beginner-friendly signal walkthrough
                    </div>
                  </div>
                )}

                <div className="p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-cyan-400">{app.domain}</span>
                    <span className="font-mono text-slate-400">
                      {isSelected ? 'Currently Viewing' : 'Click to Explore'}
                    </span>
                  </div>

                  <h3 className="mt-2 font-display text-xl font-bold text-white leading-snug">
                    {app.title}
                  </h3>
                  <p className="mt-2.5 text-sm sm:text-[15px] leading-relaxed text-slate-300">
                    {guide.friendlyTagline}
                  </p>

                  {/* Recommended Starting Method — Prominently Visible */}
                  <div className="mt-4 rounded-lg border border-slate-800 bg-[#070b16] p-3.5">
                    <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                      Recommended Starting Method
                    </div>
                    <div className="mt-1 text-sm font-semibold text-cyan-300">
                      {guide.recommendedMethod.methodName}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                      {guide.recommendedMethod.whySuitableForBeginners}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-800/80 bg-[#070b16] px-5 py-3.5">
                <button
                  type="button"
                  onClick={() => handleSelectApplication(app.id, true)}
                  aria-pressed={isSelected}
                  className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3.5 py-2 text-sm font-semibold text-cyan-300 transition-colors hover:bg-cyan-500 hover:text-slate-950 whitespace-nowrap shrink-0 cursor-pointer"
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
        className="scroll-mt-24 rounded-2xl border border-slate-800 bg-[#0b1120] p-6 sm:p-8"
      >
        {/* Guide Top Header */}
        <div className="flex flex-col gap-5 border-b border-slate-800 pb-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="font-mono text-xs uppercase tracking-wider text-cyan-400">
              Beginner Learning Guide · {activeApp.domain}
            </div>
            <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-white">
              {activeApp.title}
            </h2>
            <p className="mt-2 max-w-3xl text-base leading-relaxed text-slate-300">
              {activeGuide.friendlyTagline}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {prevApp && (
              <button
                type="button"
                onClick={() => handleSelectApplication(prevApp.id, false)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-slate-700 bg-[#070b16] px-3 py-2 text-sm font-medium text-slate-200 hover:border-slate-500 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                <span>Previous</span>
              </button>
            )}
            {nextApp && (
              <button
                type="button"
                onClick={() => handleSelectApplication(nextApp.id, false)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-slate-700 bg-[#070b16] px-3 py-2 text-sm font-medium text-slate-200 hover:border-slate-500 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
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

        {/* 1. Introduction (What is it?) & 2. Real-World Uses (Where is it used?) */}
        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-4">
            <h3 className="font-display text-lg sm:text-xl font-bold text-white">
              1. What Is It?
            </h3>
            <div className="space-y-3 text-base leading-relaxed text-slate-200">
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
                className="inline-flex min-h-[40px] items-center gap-2 text-sm font-semibold text-cyan-400 hover:text-cyan-300 cursor-pointer"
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
                <dl className="mt-3 grid gap-3 rounded-xl border border-slate-800 bg-[#070b16] p-4 sm:grid-cols-3">
                  {activeGuide.helpfulTerms.map((item) => (
                    <div key={item.term}>
                      <dt className="text-sm font-semibold text-cyan-300">{item.term}</dt>
                      <dd className="mt-1 text-xs sm:text-sm leading-relaxed text-slate-300">
                        {item.plainDefinition}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <h3 className="font-display text-lg sm:text-xl font-bold text-white">
              2. Where Is It Used in Real Life?
            </h3>
            <p className="text-sm leading-relaxed text-slate-300">
              {activeGuide.whereUsedIntro}
            </p>
            <ul className="space-y-3">
              {activeGuide.realWorldUses.map((use) => (
                <li
                  key={use.place}
                  className="rounded-lg border border-slate-800 bg-[#070b16] p-3.5"
                >
                  <div className="text-sm font-semibold text-white">{use.place}</div>
                  <p className="mt-1 text-sm leading-relaxed text-slate-300">
                    {use.explanation}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* 3. How Does It Work? + Visual Signal-Flow Diagram */}
        <div className="mt-10 border-t border-slate-800/80 pt-8 space-y-5">
          <div>
            <h3 className="font-display text-lg sm:text-xl font-bold text-white">
              3. How Does Communication Happen Step by Step?
            </h3>
            <p className="mt-1.5 text-sm sm:text-base leading-relaxed text-slate-300">
              {activeGuide.howItWorksIntro}
            </p>
          </div>

          <SignalFlowDiagram
            nodes={activeGuide.flowNodes}
            systemTitle={activeApp.title}
          />

          <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {activeGuide.howItWorksSteps.map((step, index) => (
              <li
                key={index}
                className="flex items-start gap-3 rounded-lg border border-slate-800 bg-[#070b16] p-4"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-cyan-500/15 font-mono text-xs font-bold text-cyan-300">
                  {index + 1}
                </span>
                <p className="text-sm leading-relaxed text-slate-200">{step}</p>
              </li>
            ))}
          </ol>
        </div>

        {/* 4. Important Components (Expandable for Calm Reading Flow) */}
        <div className="mt-10 border-t border-slate-800/80 pt-6">
          <button
            type="button"
            onClick={() => setShowComponents((v) => !v)}
            aria-expanded={showComponents}
            className="flex min-h-[44px] w-full items-center justify-between gap-4 text-left cursor-pointer"
          >
            <div>
              <h3 className="inline-flex items-center gap-2 font-display text-lg sm:text-xl font-bold text-white">
                <Cpu className="h-5 w-5 text-cyan-400" aria-hidden="true" />
                <span>4. Main Parts of the System</span>
              </h3>
              <p className="mt-1 text-sm text-slate-300">
                {activeGuide.componentsIntro}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-cyan-400 shrink-0 whitespace-nowrap">
              <span>{showComponents ? 'Collapse' : 'Show Parts'}</span>
              {showComponents ? (
                <ChevronUp className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              )}
            </span>
          </button>

          {showComponents && (
            <div className="mt-4 grid gap-3.5 sm:grid-cols-2">
              {activeGuide.components.map((component) => (
                <div
                  key={component.name}
                  className="rounded-lg border border-slate-800 bg-[#070b16] p-4"
                >
                  <div className="text-sm font-semibold text-cyan-300">
                    {component.name}
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                    {component.plainRole}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 4B. Parameter Explanations, Units, Sources, Formulas & Live Sandbox */}
        <BeginnerParameterExplorer
          key={activeApp.id}
          application={activeApp}
          parameterGuides={activeGuide.parameterGuides}
          parameterGuidesIntro={activeGuide.parameterGuidesIntro}
          sandboxIntro={activeGuide.sandboxIntro}
          onSimulateApplication={onSimulateApplication}
        />

        {/* 5. Recommended Starting Method & 6. Why This Method? (Always Prominently Visible) */}
        <div className="mt-10 border-t border-slate-800/80 pt-8 space-y-6">
          <div className="rounded-xl border border-cyan-500/35 bg-[#070b16] p-5 sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-cyan-400">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>5. Recommended Starting Method</span>
                </div>
                <h3 className="mt-1.5 font-display text-xl sm:text-2xl font-bold text-white">
                  {activeGuide.recommendedMethod.methodName}
                </h3>
              </div>
              <div className="text-xs font-mono text-slate-400 shrink-0">
                Beginner Starting Point
              </div>
            </div>

            <p className="mt-3 text-sm sm:text-base leading-relaxed text-slate-200">
              {activeGuide.recommendedMethod.introductoryNote}
            </p>
          </div>

          <div>
            <h4 className="font-display text-lg font-bold text-white">
              6. Why Do We Start With This Method?
            </h4>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div className="rounded-lg border border-slate-800 bg-[#070b16] p-4">
                <div className="text-xs font-mono uppercase tracking-wider text-cyan-400">
                  What problem does it solve?
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-200">
                  {activeGuide.recommendedMethod.problemItSolves}
                </p>
              </div>

              <div className="rounded-lg border border-slate-800 bg-[#070b16] p-4">
                <div className="text-xs font-mono uppercase tracking-wider text-cyan-400">
                  How does it work in simple terms?
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-200">
                  {activeGuide.recommendedMethod.howItWorksSimple}
                </p>
              </div>

              <div className="rounded-lg border border-slate-800 bg-[#070b16] p-4">
                <div className="text-xs font-mono uppercase tracking-wider text-cyan-400">
                  Why is it suitable for beginners here?
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-200">
                  {activeGuide.recommendedMethod.whySuitableForBeginners}
                </p>
              </div>

              <div className="rounded-lg border border-slate-800 bg-[#070b16] p-4">
                <div className="text-xs font-mono uppercase tracking-wider text-cyan-400">
                  Why engineers upgrade later
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-200">
                  {activeGuide.recommendedMethod.whyAdvancedDiffers}
                </p>
              </div>

              <div className="rounded-lg border border-slate-800 bg-[#070b16] p-4">
                <div className="text-xs font-mono uppercase tracking-wider text-emerald-400">
                  Main Advantages
                </div>
                <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-slate-200 list-disc pl-4">
                  {activeGuide.recommendedMethod.advantages.map((adv) => (
                    <li key={adv}>{adv}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-lg border border-slate-800 bg-[#070b16] p-4">
                <div className="text-xs font-mono uppercase tracking-wider text-amber-300">
                  Key Limitations
                </div>
                <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-slate-200 list-disc pl-4">
                  {activeGuide.recommendedMethod.limitations.map((lim) => (
                    <li key={lim}>{lim}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              <div className="rounded-lg border border-slate-800 bg-[#070b16] p-4">
                <div className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-cyan-400">
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Familiar Real-World Example</span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-200">
                  {activeGuide.recommendedMethod.realWorldExample}
                </p>
              </div>

              <div className="rounded-lg border border-slate-800 bg-[#070b16] p-4">
                <div className="text-xs font-mono uppercase tracking-wider text-cyan-400">
                  What to Observe in the Simulation
                </div>
                <ul className="mt-2 space-y-2">
                  {activeGuide.recommendedMethod.whatToObserveInSimulation.map((item) => (
                    <li key={item} className="flex items-start gap-2 text-sm text-slate-200">
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400"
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

        {/* 7. Explore the Signal */}
        <div className="mt-10 border-t border-slate-800/80 pt-8">
          <div className="flex flex-col gap-5 rounded-xl border border-slate-800 bg-[#070b16] p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <div className="font-mono text-xs uppercase tracking-wider text-cyan-400">
                7. Explore the Signal Live
              </div>
              <h3 className="mt-1 font-display text-lg sm:text-xl font-bold text-white">
                {linkedExp
                  ? `Try the ${linkedExp.experimentTitle} Simulation`
                  : `Try ${activeApp.title} in the Laboratory`}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                {activeGuide.explorePrompt}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-slate-400">
                <span>Related Course Chapters:</span>
                {activeApp.relatedChapterIds.map((chId) => {
                  const ch = getChapterById(chId);
                  if (!ch) return null;
                  return (
                    <button
                      key={chId}
                      type="button"
                      onClick={() => onNavigate('chapter-detail', { chapterId: chId })}
                      className="min-h-[36px] px-1.5 font-mono text-cyan-400 hover:text-cyan-300 hover:underline cursor-pointer"
                    >
                      Ch {ch.number}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onSimulateApplication(activeApp)}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              <span>Simulate in Laboratory</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* 8. Learn More — Two Free Curated Resources */}
        <div className="mt-10 border-t border-slate-800/80 pt-8">
          <div>
            <div className="font-mono text-xs uppercase tracking-wider text-cyan-400">
              8. Learn More (Free Resources)
            </div>
            <h3 className="mt-1 font-display text-lg sm:text-xl font-bold text-white">
              Two Beginner-Friendly Next Steps
            </h3>
            <p className="mt-1 text-sm text-slate-300">
              One short video to watch and one clear guide to read, both free and accessible without signing up.
            </p>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {activeGuide.learnMoreResources.map((res) => {
              const isVideo = res.kind === 'youtube';
              return (
                <a
                  key={res.url}
                  href={res.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex flex-col justify-between rounded-xl border border-slate-800 bg-[#070b16] p-5 transition-colors hover:border-cyan-500/60"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-cyan-400">
                        {isVideo ? (
                          <PlayCircle className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <BookOpen className="h-4 w-4" aria-hidden="true" />
                        )}
                        <span>{res.actionLabel}</span>
                      </span>
                      <span className="text-xs text-slate-400">{res.provider}</span>
                    </div>

                    <h4 className="mt-2.5 font-display text-base sm:text-lg font-semibold text-white group-hover:text-cyan-300 transition-colors">
                      {res.title}
                    </h4>
                    <p className="mt-2 text-sm leading-relaxed text-slate-300">
                      {res.description}
                    </p>
                  </div>

                  <div className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-cyan-400 group-hover:text-cyan-300">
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
