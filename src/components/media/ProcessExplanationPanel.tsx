import { useState } from 'react';
import {
  Activity,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Compass,
  Eye,
  HelpCircle,
  Layers,
  ListOrdered,
  Sigma,
  Sparkles,
} from 'lucide-react';
import { MathFormula } from '../ui/MathFormula';
import type { MediaProcessStageGuide } from '../../content/mediaProcessGuides';
import type {
  AudioPipelineStageSnapshot,
  VideoPipelineStageSnapshot,
} from '../../types/mediaLab';

interface ProcessExplanationPanelProps {
  kind: 'audio' | 'video';
  guides: MediaProcessStageGuide[];
  selectedStageIdx: number;
  onSelectStageIdx: (idx: number) => void;
  audioStages?: AudioPipelineStageSnapshot[];
  videoStages?: VideoPipelineStageSnapshot[];
}

export function ProcessExplanationPanel({
  kind,
  guides,
  selectedStageIdx,
  onSelectStageIdx,
  audioStages,
  videoStages,
}: ProcessExplanationPanelProps) {
  const [mobileDetailsOpen, setMobileDetailsOpen] = useState(false);
  const safeIdx = Math.max(0, Math.min(selectedStageIdx, guides.length - 1));
  const activeGuide = guides[safeIdx];
  const liveStage = kind === 'audio' ? audioStages?.[safeIdx] : videoStages?.[safeIdx];

  if (!activeGuide) return null;

  return (
    <section
      className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 lg:p-8 space-y-4 sm:space-y-6 shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none"
      aria-label="Beginner-friendly step-by-step communication process guide"
    >
      {/* Header + Stage Selector Tabs */}
      <div className="flex flex-col gap-3.5 sm:gap-4 border-b border-slate-200 pb-4 sm:pb-6 lg:flex-row lg:items-end lg:justify-between dark:border-slate-800">
        <div className="max-w-3xl">
          <div className="flex items-center gap-2 text-sm sm:text-[15px] font-medium text-cyan-700 dark:text-cyan-400">
            <BookOpen className="h-4 w-4 sm:h-4.5 sm:w-4.5" aria-hidden="true" />
            <span>Step-by-Step Guide · Stage {safeIdx + 1}</span>
          </div>
          <h2 className="mt-1 sm:mt-1.5 font-display text-[20px] sm:text-[30px] font-bold tracking-tight text-slate-900 dark:text-white">
            {activeGuide.processTitle}
          </h2>
        </div>

        <div
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full rounded-xl bg-slate-100 p-1.5 sm:flex-wrap dark:bg-slate-900"
          role="tablist"
          aria-label="Select communication process stage explanation"
        >
          {guides.map((g, idx) => {
            const active = idx === safeIdx;
            return (
              <button
                key={g.shortTitle}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectStageIdx(idx)}
                className={`min-h-[40px] rounded-lg px-3 sm:px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-cyan-700 text-white font-semibold dark:bg-cyan-500 dark:text-slate-950'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {idx + 1}. {g.shortTitle}
              </button>
            );
          })}
        </div>
      </div>

      {/* B. What is happening & C. Why is it needed? */}
      <div className="grid gap-3.5 sm:gap-5 lg:grid-cols-2">
        <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-6 dark:border-slate-800 dark:bg-[#070b16]">
          <div className="flex items-center gap-2 text-sm sm:text-[15px] font-semibold text-cyan-800 dark:text-cyan-300">
            <HelpCircle className="h-4 w-4 sm:h-4.5 sm:w-4.5" aria-hidden="true" />
            <span>What Is Happening Here? (Plain English)</span>
          </div>
          <p className="mt-2 sm:mt-3 text-[15px] sm:text-[17px] leading-relaxed text-slate-700 dark:text-slate-200">
            {activeGuide.whatIsHappening}
          </p>
        </div>

        <div className={`min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-6 dark:border-slate-800 dark:bg-[#070b16] ${mobileDetailsOpen ? 'block' : 'hidden md:block'}`}>
          <div className="flex items-center gap-2 text-sm sm:text-[15px] font-semibold text-emerald-800 dark:text-emerald-300">
            <Sparkles className="h-4 w-4 sm:h-4.5 sm:w-4.5" aria-hidden="true" />
            <span>Why Do Engineers Need This Stage?</span>
          </div>
          <p className="mt-2 sm:mt-3 text-[15px] sm:text-[17px] leading-relaxed text-slate-700 dark:text-slate-200">
            {activeGuide.whyItIsNeeded}
          </p>
        </div>
      </div>

      {/* Mobile accordion trigger for deep steps, flow, equations & examples */}
      <div className="md:hidden">
        <button
          type="button"
          onClick={() => setMobileDetailsOpen((o) => !o)}
          aria-expanded={mobileDetailsOpen}
          className="flex w-full min-h-[44px] items-center justify-between gap-2 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm font-medium text-cyan-800 dark:border-slate-700 dark:bg-[#070b16] dark:text-cyan-300 cursor-pointer"
        >
          <span>{mobileDetailsOpen ? 'Hide Step-by-Step Guide & Equations' : 'Show Step-by-Step Guide, Equations & Examples'}</span>
          {mobileDetailsOpen ? <ChevronUp className="h-4 w-4 shrink-0" /> : <ChevronDown className="h-4 w-4 shrink-0" />}
        </button>
      </div>

      <div className={`space-y-4 sm:space-y-6 ${mobileDetailsOpen ? 'block' : 'hidden md:block'}`}>
        {/* D. How Does It Work? + F. Visual Flow Demonstration (Input -> Intermediate -> Output) */}
        <div className="grid gap-4 sm:gap-6 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-6 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-6 dark:border-slate-800 dark:bg-[#070b16]">
            <div className="flex items-center gap-2 text-sm sm:text-[15px] font-semibold text-slate-900 dark:text-white">
              <ListOrdered className="h-4.5 w-4.5 text-cyan-700 dark:text-cyan-400" aria-hidden="true" />
              <span>How Does It Work? (Step by Step)</span>
            </div>
            <ol className="mt-3 sm:mt-4 space-y-2.5 sm:space-y-3 text-[15px] sm:text-base leading-relaxed text-slate-700 dark:text-slate-200">
              {activeGuide.howItWorksSteps.map((step, idx) => (
                <li key={step} className="flex items-start gap-3">
                  <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cyan-50 font-mono text-xs sm:text-sm font-semibold text-cyan-800 dark:bg-cyan-500/15 dark:text-cyan-300">
                    {idx + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="min-w-0 lg:col-span-6 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-6 flex flex-col justify-between space-y-4 dark:border-slate-800 dark:bg-[#070b16]">
            <div>
              <div className="flex items-center gap-2 text-sm sm:text-[15px] font-semibold text-slate-900 dark:text-white">
                <Layers className="h-4.5 w-4.5 text-violet-700 dark:text-violet-400" aria-hidden="true" />
                <span>Visual Demonstration: Input → Processing → Output</span>
              </div>

              <div className="mt-3 sm:mt-4 grid gap-2.5 sm:gap-3 sm:grid-cols-3">
                <div className="min-w-0 rounded-lg border border-slate-200 bg-white p-3 sm:p-3.5 dark:border-slate-800 dark:bg-[#0b1120]">
                  <div className="text-xs font-mono uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    1. Stage Input
                  </div>
                  <p className="mt-1 text-sm sm:text-[15px] leading-snug text-slate-700 dark:text-slate-200">
                    {activeGuide.visualFlow.input}
                  </p>
                </div>
                <div className="min-w-0 rounded-lg border border-cyan-600/35 bg-white p-3 sm:p-3.5 dark:border-cyan-500/30 dark:bg-[#0b1120]">
                  <div className="text-xs font-mono uppercase tracking-wide text-cyan-700 dark:text-cyan-400">
                    2. Processing
                  </div>
                  <p className="mt-1 text-sm sm:text-[15px] leading-snug text-slate-900 dark:text-white font-medium">
                    {activeGuide.visualFlow.intermediate}
                  </p>
                </div>
                <div className="min-w-0 rounded-lg border border-emerald-600/35 bg-white p-3 sm:p-3.5 dark:border-emerald-500/30 dark:bg-[#0b1120]">
                  <div className="text-xs font-mono uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                    3. Stage Output
                  </div>
                  <p className="mt-1 text-sm sm:text-[15px] leading-snug text-slate-700 dark:text-slate-200">
                    {activeGuide.visualFlow.output}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-3.5 sm:p-4 text-sm sm:text-[15px] text-slate-600 dark:border-slate-800/80 dark:bg-[#0b1120] dark:text-slate-300">
              <div className="flex items-center gap-2 font-semibold text-cyan-800 dark:text-cyan-300">
                <Activity className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Live Visual Connection</span>
              </div>
              <p className="mt-1.5 leading-relaxed">{activeGuide.visualFlow.visualCue}</p>
              {liveStage && liveStage.metrics.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                  {liveStage.metrics.map((m) => (
                    <div
                      key={m.label}
                      className="rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs sm:text-sm dark:border-slate-800 dark:bg-[#060913]"
                    >
                      <span className="text-slate-500 dark:text-slate-400">{m.label}: </span>
                      <span className="font-mono font-semibold text-cyan-800 dark:text-cyan-300">{m.value}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* E. Engineering Equations & Variables Explained */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-6 dark:border-slate-800 dark:bg-[#070b16]">
          <div className="flex items-center gap-2 text-sm sm:text-[15px] font-semibold text-cyan-800 dark:text-cyan-300">
            <Sigma className="h-4.5 w-4.5" aria-hidden="true" />
            <span>Key Engineering Equations &amp; Variable Meanings</span>
          </div>

          <div className={`mt-4 grid gap-4 sm:gap-5 ${activeGuide.equations.length > 1 ? 'lg:grid-cols-2' : ''}`}>
            {activeGuide.equations.map((eq) => (
              <div
                key={eq.title}
                className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3 sm:space-y-4 dark:border-slate-800 dark:bg-[#0b1120]"
              >
                <h3 className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-white">{eq.title}</h3>
                <div className="min-w-0 rounded-lg border border-slate-200 bg-slate-100/80 px-3 sm:px-4 py-3 dark:border-slate-800 dark:bg-[#060913]">
                  <MathFormula latex={eq.latex} displayMode />
                </div>
                <p className="text-[15px] sm:text-base leading-relaxed text-slate-700 dark:text-slate-200">
                  {eq.plainMeaning}
                </p>
                <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-slate-50 dark:divide-slate-800/80 dark:border-slate-800 dark:bg-[#070b16]">
                  {eq.variables.map((v) => (
                    <div
                      key={v.symbol}
                      className="flex flex-wrap items-baseline justify-between gap-2 px-3 sm:px-3.5 py-2 text-sm sm:text-[15px]"
                    >
                      <div className="flex flex-wrap items-baseline gap-2 min-w-0">
                        <MathFormula latex={v.symbol} className="font-semibold text-slate-900 dark:text-white" />
                        <span className="text-slate-600 dark:text-slate-300">{v.meaning}</span>
                      </div>
                      <span className="font-mono text-xs sm:text-sm text-cyan-700 dark:text-cyan-400">{v.unit}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* G. What Should I Observe? & H. Real-World Application */}
        <div className="grid gap-4 sm:gap-5 lg:grid-cols-2">
          <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-6 dark:border-slate-800 dark:bg-[#070b16]">
            <div className="flex items-center gap-2 text-sm sm:text-[15px] font-semibold text-amber-800 dark:text-amber-300">
              <Eye className="h-4.5 w-4.5" aria-hidden="true" />
              <span>What Should I Observe &amp; Learn?</span>
            </div>
            <ul className="mt-3 space-y-2 text-[15px] sm:text-base leading-relaxed text-slate-700 dark:text-slate-200">
              {activeGuide.whatToObserve.map((tip) => (
                <li key={tip}>• {tip}</li>
              ))}
            </ul>
          </div>

          <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-6 dark:border-slate-800 dark:bg-[#070b16]">
            <div className="flex items-center gap-2 text-sm sm:text-[15px] font-semibold text-cyan-800 dark:text-cyan-300">
              <Compass className="h-4.5 w-4.5" aria-hidden="true" />
              <span>Real-World Engineering Example</span>
            </div>
            <p className="mt-3 text-[15px] sm:text-base leading-relaxed text-slate-700 dark:text-slate-200">
              {activeGuide.realWorldApplication}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
