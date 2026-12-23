import { useEffect, useId, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
} from 'lucide-react';
import type { SimulationExplanationCalloutData } from '../../features/virtual-lab/learningExperience';
import type { LearningMode } from '../../types/virtualLab';

interface SimulationExplanationCalloutProps {
  data: SimulationExplanationCalloutData;
  learningMode: LearningMode;
}

/**
 * Compact, live simulation-derived interpretation callout for AM, DSB-SC, SSB, FM, PM, filters, and AWGN.
 * Placed outside waveform plot canvases so charts stay uncluttered.
 */
export function SimulationExplanationCallout({
  data,
  learningMode,
}: SimulationExplanationCalloutProps) {
  const detailsId = useId();
  const [expanded, setExpanded] = useState(learningMode === 'advanced');

  useEffect(() => {
    setExpanded(learningMode === 'advanced');
  }, [learningMode]);

  const ToneIcon =
    data.tone === 'warning'
      ? AlertTriangle
      : data.tone === 'good'
      ? CheckCircle2
      : Info;

  const containerClass =
    data.tone === 'warning'
      ? 'border-amber-500/35 bg-amber-500/8'
      : data.tone === 'good'
      ? 'border-emerald-500/30 bg-emerald-500/7'
      : 'border-[var(--ml-accent)]/30 bg-[var(--ml-accent-soft)]/50';

  const iconClass =
    data.tone === 'warning'
      ? 'text-amber-700 dark:text-amber-300'
      : data.tone === 'good'
      ? 'text-emerald-700 dark:text-emerald-300'
      : 'text-[var(--ml-accent-text)]';

  return (
    <div
      role="region"
      aria-label={`Simulation explanation for ${data.sourceComponentName}`}
      className={`rounded-lg border px-2.5 py-2 text-[11px] ${containerClass}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2 min-w-0 flex-1">
          <ToneIcon className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${iconClass}`} aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wide text-[var(--ml-text-secondary)]">
                {data.badge}
              </span>
              <span className="font-semibold text-[var(--ml-text-primary)]">
                {data.title}
              </span>
              <span className="text-[10px] text-[var(--ml-text-muted)]">
                ({data.sourceComponentName})
              </span>
            </div>
            <p className="mt-0.5 leading-snug text-[var(--ml-text-body)]">
              {data.summary}
            </p>
          </div>
        </div>

        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={detailsId}
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-[var(--ml-border)] bg-[var(--ml-bg-surface)]/80 px-2 py-0.5 text-[10.5px] font-semibold text-[var(--ml-text-primary)] hover:bg-[var(--ml-bg-surface)] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--ml-accent)]"
        >
          <span>{expanded ? 'Less detail' : 'Why & math'}</span>
          {expanded ? (
            <ChevronUp className="h-3 w-3" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3 w-3" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Live metric strip */}
      <dl className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 border-t border-[var(--ml-border-subtle)]/70 pt-1.5">
        {data.keyFacts.map((fact) => (
          <div key={fact.label} className="flex items-baseline gap-1.5">
            <dt className="text-[10px] text-[var(--ml-text-muted)]">{fact.label}:</dt>
            <dd className="font-mono text-[10.5px] font-semibold tabular-nums text-[var(--ml-text-primary)]">
              {fact.value}
            </dd>
          </div>
        ))}
      </dl>

      {expanded && (
        <div
          id={detailsId}
          className="mt-2 space-y-1.5 border-t border-[var(--ml-border-subtle)] pt-1.5 text-[10.5px]"
        >
          <ul className="list-disc pl-4 space-y-0.5 text-[var(--ml-text-body)] leading-relaxed">
            {data.takeaways.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
          <div className="space-y-0.5 rounded bg-[var(--ml-bg-surface)]/70 px-2 py-1.5 font-mono text-[10px] text-[var(--ml-text-secondary)]">
            {data.technicalDetails.map((detail) => (
              <p key={detail}>{detail}</p>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
