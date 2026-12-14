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
import { handleRovingTabKeyDown } from '../../utils/a11y';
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
      className="ml-card rounded-2xl border p-4 sm:p-6 lg:p-8 space-y-4 sm:space-y-6"
      aria-label="Beginner-friendly step-by-step communication process guide"
    >
      {/* Header + Stage Selector Tabs */}
      <div className="flex flex-col gap-3.5 sm:gap-4 border-b border-[var(--ml-border)] pb-4 sm:pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-[var(--ml-accent-text)]">
            <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Step-by-Step Guide · Stage {safeIdx + 1}</span>
          </div>
          <h2 className="mt-1 sm:mt-1.5 ml-h2">
            {activeGuide.processTitle}
          </h2>
        </div>

        <div
          className="ml-segmented max-w-full overflow-x-auto no-scrollbar sm:flex-wrap"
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
                tabIndex={active ? 0 : -1}
                data-active={active}
                onClick={() => onSelectStageIdx(idx)}
                onKeyDown={(e) => handleRovingTabKeyDown(e, 'horizontal', true)}
                className="ml-segmented-tab shrink-0"
              >
                {idx + 1}. {g.shortTitle}
              </button>
            );
          })}
        </div>
      </div>

      {/* B. What is happening & C. Why is it needed? */}
      <div className="grid gap-3.5 sm:gap-5 lg:grid-cols-2">
        <div className="ml-callout-accent min-w-0">
          <div className="flex items-center gap-2 text-sm sm:text-[15px] font-semibold text-[var(--ml-accent-text)]">
            <HelpCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>What Is Happening Here? (Plain English)</span>
          </div>
          <p className="mt-2 ml-body">
            {activeGuide.whatIsHappening}
          </p>
        </div>

        <div className={`ml-callout-indigo min-w-0 ${mobileDetailsOpen ? 'block' : 'hidden md:block'}`}>
          <div className="flex items-center gap-2 text-sm sm:text-[15px] font-semibold text-[var(--ml-indigo-text)]">
            <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Why Do Engineers Need This Stage?</span>
          </div>
          <p className="mt-2 ml-body">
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
          className="ml-btn-secondary w-full !justify-between text-[var(--ml-accent-text)]"
        >
          <span>{mobileDetailsOpen ? 'Hide Step-by-Step Guide & Equations' : 'Show Step-by-Step Guide, Equations & Examples'}</span>
          {mobileDetailsOpen ? <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" /> : <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />}
        </button>
      </div>

      <div className={`space-y-4 sm:space-y-6 ${mobileDetailsOpen ? 'block' : 'hidden md:block'}`}>
        {/* D. How Does It Work? + F. Visual Flow Demonstration (Input -> Intermediate -> Output) */}
        <div className="grid gap-4 sm:gap-6 lg:grid-cols-12">
          <div className="ml-panel min-w-0 lg:col-span-6 rounded-xl border p-4 sm:p-6">
            <div className="flex items-center gap-2 text-sm sm:text-[15px] font-semibold text-[var(--ml-text-primary)]">
              <ListOrdered className="h-4 w-4 text-[var(--ml-accent-text)] shrink-0" aria-hidden="true" />
              <span>How Does It Work? (Step by Step)</span>
            </div>
            <ol className="mt-3 sm:mt-4 space-y-2.5 sm:space-y-3 ml-body">
              {activeGuide.howItWorksSteps.map((step, idx) => (
                <li key={step} className="flex items-start gap-3">
                  <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--ml-accent-soft)] font-mono text-xs sm:text-sm font-semibold text-[var(--ml-accent-text)]">
                    {idx + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="ml-panel min-w-0 lg:col-span-6 rounded-xl border p-4 sm:p-6 flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center gap-2 text-sm sm:text-[15px] font-semibold text-[var(--ml-text-primary)]">
                <Layers className="h-4 w-4 text-[var(--ml-indigo-text)] shrink-0" aria-hidden="true" />
                <span>Visual Demonstration: Input → Processing → Output</span>
              </div>

              <div className="mt-3 sm:mt-4 grid gap-2.5 sm:gap-3 sm:grid-cols-3">
                <div className="ml-card min-w-0 rounded-xl border p-3 sm:p-3.5">
                  <div className="text-xs font-mono uppercase tracking-wide text-[var(--ml-text-muted)]">
                    1. Stage Input
                  </div>
                  <p className="mt-1 text-sm sm:text-[15px] leading-snug text-[var(--ml-text-secondary)]">
                    {activeGuide.visualFlow.input}
                  </p>
                </div>
                <div className="ml-card min-w-0 rounded-xl border border-[var(--ml-accent)]/40 p-3 sm:p-3.5">
                  <div className="text-xs font-mono uppercase tracking-wide text-[var(--ml-accent-text)]">
                    2. Processing
                  </div>
                  <p className="mt-1 text-sm sm:text-[15px] leading-snug text-[var(--ml-text-primary)] font-medium">
                    {activeGuide.visualFlow.intermediate}
                  </p>
                </div>
                <div className="ml-card min-w-0 rounded-xl border border-emerald-600/35 p-3 sm:p-3.5 dark:border-emerald-500/30">
                  <div className="text-xs font-mono uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                    3. Stage Output
                  </div>
                  <p className="mt-1 text-sm sm:text-[15px] leading-snug text-[var(--ml-text-secondary)]">
                    {activeGuide.visualFlow.output}
                  </p>
                </div>
              </div>
            </div>

            <div className="ml-card rounded-xl border p-3.5 sm:p-4 ml-body-sm">
              <div className="flex items-center gap-2 font-semibold text-[var(--ml-accent-text)]">
                <Activity className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Live Visual Connection</span>
              </div>
              <p className="mt-1.5 leading-relaxed">{activeGuide.visualFlow.visualCue}</p>
              {liveStage && liveStage.metrics.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2 border-t border-[var(--ml-border)] pt-3">
                  {liveStage.metrics.map((m) => (
                    <div
                      key={m.label}
                      className="ml-panel rounded-lg border px-3 py-1.5 text-xs sm:text-sm"
                    >
                      <span className="text-[var(--ml-text-muted)]">{m.label}: </span>
                      <span className="font-mono font-semibold text-[var(--ml-accent-text)]">{m.value}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* E. Engineering Equations & Variables Explained */}
        <div className="space-y-3.5 border-t border-[var(--ml-border-subtle)] pt-4 sm:pt-5">
          <div className="flex items-center gap-2 text-sm sm:text-[15px] font-semibold text-[var(--ml-accent-text)]">
            <Sigma className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Key Engineering Equations &amp; Variable Meanings</span>
          </div>

          <div className={`grid gap-4 sm:gap-5 ${activeGuide.equations.length > 1 ? 'lg:grid-cols-2' : ''}`}>
            {activeGuide.equations.map((eq) => (
              <div
                key={eq.title}
                className="ml-panel min-w-0 rounded-xl border p-4 sm:p-5 space-y-3 sm:space-y-4"
              >
                <h3 className="ml-h3">{eq.title}</h3>
                <div className="ml-plot min-w-0 rounded-xl border px-3 sm:px-4 py-3">
                  <MathFormula latex={eq.latex} displayMode />
                </div>
                <p className="ml-body">
                  {eq.plainMeaning}
                </p>
                <div className="divide-y divide-[var(--ml-border-subtle)] border-t border-[var(--ml-border-subtle)] pt-1">
                  {eq.variables.map((v) => (
                    <div
                      key={v.symbol}
                      className="flex flex-wrap items-baseline justify-between gap-2 py-2 text-sm sm:text-[15px] last:pb-0"
                    >
                      <div className="flex flex-wrap items-baseline gap-2 min-w-0">
                        <MathFormula latex={v.symbol} className="font-semibold text-[var(--ml-text-primary)]" />
                        <span className="text-[var(--ml-text-body)]">{v.meaning}</span>
                      </div>
                      <span className="font-mono text-xs sm:text-sm text-[var(--ml-accent-text)]">{v.unit}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* G. What Should I Observe? & H. Real-World Application */}
        <div className="grid gap-4 sm:gap-5 lg:grid-cols-2">
          <div className="ml-callout-accent min-w-0">
            <div className="flex items-center gap-2 text-sm sm:text-[15px] font-semibold text-[var(--ml-accent-text)]">
              <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>What Should I Observe &amp; Learn?</span>
            </div>
            <ul className="mt-2.5 space-y-1.5 ml-body">
              {activeGuide.whatToObserve.map((tip) => (
                <li key={tip}>• {tip}</li>
              ))}
            </ul>
          </div>

          <div className="ml-callout-indigo min-w-0">
            <div className="flex items-center gap-2 text-sm sm:text-[15px] font-semibold text-[var(--ml-indigo-text)]">
              <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Real-World Engineering Example</span>
            </div>
            <p className="mt-2.5 ml-body">
              {activeGuide.realWorldApplication}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
