import {
  Activity,
  BookOpen,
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
  const safeIdx = Math.max(0, Math.min(selectedStageIdx, guides.length - 1));
  const activeGuide = guides[safeIdx];
  const liveStage = kind === 'audio' ? audioStages?.[safeIdx] : videoStages?.[safeIdx];

  if (!activeGuide) return null;

  return (
    <section
      className="rounded-2xl border border-slate-800 bg-[#0b1120] p-6 sm:p-8 space-y-6"
      aria-label="Beginner-friendly step-by-step communication process guide"
    >
      {/* Header + Stage Selector Pills/Tabs */}
      <div className="flex flex-col gap-4 border-b border-slate-800 pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          <div className="flex items-center gap-2 text-sm sm:text-[15px] font-medium text-cyan-400">
            <BookOpen className="h-4.5 w-4.5" aria-hidden="true" />
            <span>Step-by-Step Beginner Guide · Synchronized With Pipeline Stage {safeIdx + 1}</span>
          </div>
          <h2 className="mt-1.5 font-display text-2xl sm:text-[30px] font-bold tracking-tight text-white">
            {activeGuide.processTitle}
          </h2>
        </div>

        <div
          className="flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-900 p-1.5"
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
                className={`rounded-lg px-3.5 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-cyan-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {idx + 1}. {g.shortTitle}
              </button>
            );
          })}
        </div>
      </div>

      {/* B. What is happening & C. Why is it needed? */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-[#070b16] p-5 sm:p-6">
          <div className="flex items-center gap-2 text-sm sm:text-[15px] font-semibold text-cyan-300">
            <HelpCircle className="h-4.5 w-4.5" aria-hidden="true" />
            <span>What Is Happening Here? (Plain English)</span>
          </div>
          <p className="mt-3 text-base sm:text-[17px] leading-relaxed text-slate-200">
            {activeGuide.whatIsHappening}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#070b16] p-5 sm:p-6">
          <div className="flex items-center gap-2 text-sm sm:text-[15px] font-semibold text-emerald-300">
            <Sparkles className="h-4.5 w-4.5" aria-hidden="true" />
            <span>Why Do Engineers Need This Stage?</span>
          </div>
          <p className="mt-3 text-base sm:text-[17px] leading-relaxed text-slate-200">
            {activeGuide.whyItIsNeeded}
          </p>
        </div>
      </div>

      {/* D. How Does It Work? + F. Visual Flow Demonstration (Input -> Intermediate -> Output) */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6 rounded-xl border border-slate-800 bg-[#070b16] p-5 sm:p-6">
          <div className="flex items-center gap-2 text-sm sm:text-[15px] font-semibold text-white">
            <ListOrdered className="h-4.5 w-4.5 text-cyan-400" aria-hidden="true" />
            <span>How Does It Work? (Step by Step)</span>
          </div>
          <ol className="mt-4 space-y-3 text-[15px] sm:text-base leading-relaxed text-slate-200">
            {activeGuide.howItWorksSteps.map((step, idx) => (
              <li key={step} className="flex items-start gap-3">
                <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cyan-500/15 font-mono text-sm font-semibold text-cyan-300">
                  {idx + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="lg:col-span-6 rounded-xl border border-slate-800 bg-[#070b16] p-5 sm:p-6 flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center gap-2 text-sm sm:text-[15px] font-semibold text-white">
              <Layers className="h-4.5 w-4.5 text-violet-400" aria-hidden="true" />
              <span>Visual Demonstration: Input → Processing → Output</span>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-slate-800 bg-[#0b1120] p-3.5">
                <div className="text-xs font-mono uppercase tracking-wide text-slate-400">
                  1. Stage Input
                </div>
                <p className="mt-1.5 text-[15px] leading-snug text-slate-200">
                  {activeGuide.visualFlow.input}
                </p>
              </div>
              <div className="rounded-lg border border-cyan-500/30 bg-[#0b1120] p-3.5">
                <div className="text-xs font-mono uppercase tracking-wide text-cyan-400">
                  2. Processing
                </div>
                <p className="mt-1.5 text-[15px] leading-snug text-white font-medium">
                  {activeGuide.visualFlow.intermediate}
                </p>
              </div>
              <div className="rounded-lg border border-emerald-500/30 bg-[#0b1120] p-3.5">
                <div className="text-xs font-mono uppercase tracking-wide text-emerald-400">
                  3. Stage Output
                </div>
                <p className="mt-1.5 text-[15px] leading-snug text-slate-200">
                  {activeGuide.visualFlow.output}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-slate-800/80 bg-[#0b1120] p-4 text-[15px] text-slate-300">
            <div className="flex items-center gap-2 font-semibold text-cyan-300">
              <Activity className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Live Visual Connection</span>
            </div>
            <p className="mt-1.5 leading-relaxed">{activeGuide.visualFlow.visualCue}</p>
            {liveStage && liveStage.metrics.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2.5 border-t border-slate-800 pt-3">
                {liveStage.metrics.map((m) => (
                  <div
                    key={m.label}
                    className="rounded-md border border-slate-800 bg-[#060913] px-3 py-1.5 text-sm"
                  >
                    <span className="text-slate-400">{m.label}: </span>
                    <span className="font-mono font-semibold text-cyan-300">{m.value}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* E. Engineering Equations & Variables Explained */}
      <div className="rounded-xl border border-slate-800 bg-[#070b16] p-5 sm:p-6">
        <div className="flex items-center gap-2 text-sm sm:text-[15px] font-semibold text-cyan-300">
          <Sigma className="h-4.5 w-4.5" aria-hidden="true" />
          <span>Key Engineering Equations &amp; Variable Meanings</span>
        </div>

        <div className={`mt-4 grid gap-5 ${activeGuide.equations.length > 1 ? 'lg:grid-cols-2' : ''}`}>
          {activeGuide.equations.map((eq) => (
            <div
              key={eq.title}
              className="rounded-xl border border-slate-800 bg-[#0b1120] p-5 space-y-4"
            >
              <h3 className="font-display text-lg font-semibold text-white">{eq.title}</h3>
              <div className="overflow-x-auto rounded-lg border border-slate-800 bg-[#060913] px-4 py-3.5">
                <MathFormula latex={eq.latex} displayMode />
              </div>
              <p className="text-[15px] sm:text-base leading-relaxed text-slate-200">
                {eq.plainMeaning}
              </p>
              <div className="divide-y divide-slate-800/80 rounded-lg border border-slate-800 bg-[#070b16]">
                {eq.variables.map((v) => (
                  <div
                    key={v.symbol}
                    className="flex flex-wrap items-baseline justify-between gap-2 px-3.5 py-2 text-[15px]"
                  >
                    <div className="flex flex-wrap items-baseline gap-2.5">
                      <MathFormula latex={v.symbol} className="font-semibold text-white" />
                      <span className="text-slate-300">{v.meaning}</span>
                    </div>
                    <span className="font-mono text-sm text-cyan-400">{v.unit}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* G. What Should I Observe? & H. Real-World Application */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-[#070b16] p-5 sm:p-6">
          <div className="flex items-center gap-2 text-sm sm:text-[15px] font-semibold text-amber-300">
            <Eye className="h-4.5 w-4.5" aria-hidden="true" />
            <span>What Should I Observe &amp; Learn?</span>
          </div>
          <ul className="mt-3 space-y-2.5 text-[15px] sm:text-base leading-relaxed text-slate-200">
            {activeGuide.whatToObserve.map((tip) => (
              <li key={tip}>• {tip}</li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#070b16] p-5 sm:p-6">
          <div className="flex items-center gap-2 text-sm sm:text-[15px] font-semibold text-cyan-300">
            <Compass className="h-4.5 w-4.5" aria-hidden="true" />
            <span>Real-World Engineering Example</span>
          </div>
          <p className="mt-3 text-[15px] sm:text-base leading-relaxed text-slate-200">
            {activeGuide.realWorldApplication}
          </p>
        </div>
      </div>
    </section>
  );
}
