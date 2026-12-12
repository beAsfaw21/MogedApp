import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Cpu,
  FlaskConical,
  HelpCircle,
  Layers,
  Lightbulb,
  Scale,
  SlidersHorizontal,
  Target,
  XCircle,
} from 'lucide-react';
import { getAdvancedGuideByApplicationId } from '../../content/advancedApplications';
import { getChapterById } from '../../content/registry/curriculumRegistry';
import type { NavigateFn } from '../../content/resourceNavigation';
import type { ReferenceCategory } from '../../types/advancedApplications';
import type { EngineeringApplication } from '../../types/curriculum';
import { MathFormula, MathText } from '../ui/MathFormula';
import { ApplicationHeroVisual } from './ApplicationHeroVisual';
import { SignalFlowDiagram } from './SignalFlowDiagram';

interface AdvancedApplicationGuideViewProps {
  application: EngineeringApplication;
  onNavigate: NavigateFn;
  onSimulateApplication: (app: EngineeringApplication) => void;
  compactHeader?: boolean;
}

const REFERENCE_CATEGORY_LABELS: Record<
  ReferenceCategory,
  { label: string; className: string }
> = {
  standard: {
    label: 'Standard',
    className:
      'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  },
  textbook: {
    label: 'Textbook',
    className:
      'bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)] border-[var(--ml-accent)]/30',
  },
  'simplified-model': {
    label: 'Simplified Model',
    className:
      'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30',
  },
  'emerging-research': {
    label: 'Emerging Research',
    className:
      'bg-[var(--ml-indigo-soft)] text-[var(--ml-indigo-text)] border-[var(--ml-indigo)]/30',
  },
};

const ASSESSMENT_CATEGORY_LABELS: Record<string, string> = {
  conceptual: 'Conceptual',
  numerical: 'Numerical Calculation',
  'design-decision': 'Design Decision',
  interpretation: 'Interpretation',
  misconception: 'Misconception Check',
};

export function AdvancedApplicationGuideView({
  application,
  onNavigate,
  onSimulateApplication,
  compactHeader = false,
}: AdvancedApplicationGuideViewProps) {
  const guide = getAdvancedGuideByApplicationId(application.id);

  const [openExampleIds, setOpenExampleIds] = useState<Record<string, boolean>>({});
  const [openHintIds, setOpenHintIds] = useState<Record<string, boolean>>({});
  const [openSolutionIds, setOpenSolutionIds] = useState<Record<string, boolean>>({});
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});

  useEffect(() => {
    setOpenExampleIds({});
    setOpenHintIds({});
    setOpenSolutionIds({});
    setSelectedAnswers({});
  }, [application.id]);

  if (!guide) return null;

  const answeredCount = guide.knowledgeCheck.filter(
    (q) => selectedAnswers[q.id] !== undefined
  ).length;
  const correctCount = guide.knowledgeCheck.filter(
    (q) => selectedAnswers[q.id] === q.correctIndex
  ).length;

  return (
    <section
      aria-label={`Undergraduate engineering guide for ${application.title}`}
      className="ml-card rounded-2xl border p-4 sm:p-6 lg:p-8 space-y-8 min-w-0"
    >
      {/* 1. Engineering System Hero & Overview */}
      {!compactHeader && (
        <div className="grid gap-5 sm:gap-6 border-b border-[var(--ml-border)] pb-6 sm:pb-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5 lg:order-2">
            <ApplicationHeroVisual
              application={application}
              className="aspect-[16/9] lg:aspect-[16/10] w-full rounded-xl border border-[var(--ml-border)] shadow-sm"
            />
          </div>

          <div className="lg:col-span-7 lg:order-1 space-y-3 min-w-0">
            <div className="ml-kicker">
              Undergraduate System Engineering Guide · {application.domain}
            </div>
            <h2 className="ml-h2 sm:!text-[30px]">{application.title}</h2>
            <p className="ml-body">
              <MathText text={guide.overview.whatItDoes} />
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
              {application.typicalParameters.map((p) => (
                <div key={p.label} className="ml-metric-tile !py-2 !px-3 min-w-0">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--ml-text-muted)] truncate">
                    {p.label}
                  </div>
                  <div className="mt-0.5 font-mono text-xs sm:text-sm font-semibold text-[var(--ml-text-primary)] tabular-nums truncate">
                    {p.value}
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => onSimulateApplication(application)}
                className="ml-btn-primary min-h-[44px] w-full sm:w-auto rounded-xl px-5 py-2.5 text-sm sm:text-[15px]"
              >
                <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Launch in Interactive Laboratory</span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Overview Cards: Operational Context & Why It Matters */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Compass className="h-4 w-4 text-[var(--ml-accent)] shrink-0" aria-hidden="true" />
          <div className="ml-kicker">1. Engineering Overview &amp; Scope</div>
        </div>

        {compactHeader && (
          <p className="ml-body">
            <MathText text={guide.overview.whatItDoes} />
          </p>
        )}

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="ml-panel rounded-xl border p-4 sm:p-5 space-y-2.5 min-w-0">
            <div className="ml-kicker !text-[11px]">Operational Deployments</div>
            <ul className="space-y-1.5 text-sm leading-relaxed text-[var(--ml-text-body)] list-disc pl-5">
              {guide.overview.whereUsed.map((u) => (
                <li key={u}>
                  <MathText text={u} />
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-3 min-w-0">
            <div className="ml-callout-accent">
              <div className="ml-kicker !text-[11px]">Why It Matters in Modern Engineering</div>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--ml-text-body)]">
                <MathText text={guide.overview.whyItMatters} />
              </p>
            </div>
            <div className="ml-callout-indigo">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-indigo-text)]">
                What You Will Master
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--ml-text-body)]">
                <MathText text={guide.overview.whatStudentsLearn} />
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Measurable Learning Objectives */}
      <div className="border-t border-[var(--ml-border)] pt-6 space-y-4">
        <div className="flex items-center gap-2">
          <Target className="h-4 w-4 text-[var(--ml-accent)] shrink-0" aria-hidden="true" />
          <div className="ml-kicker">2. Learning Objectives ({guide.objectives.length})</div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {guide.objectives.map((obj) => (
            <div
              key={obj.id}
              className="ml-panel flex items-start gap-3 rounded-xl border p-3.5 sm:p-4 min-w-0"
            >
              <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-bold text-[var(--ml-accent-text)] shrink-0">
                {obj.code}
              </span>
              <div className="min-w-0">
                <div className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--ml-text-muted)]">
                  {obj.bloomVerb}
                </div>
                <p className="mt-0.5 text-sm leading-relaxed text-[var(--ml-text-body)]">
                  <MathText text={obj.statement} />
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. End-to-End System Architecture */}
      <div className="border-t border-[var(--ml-border)] pt-6 space-y-4">
        <div className="flex items-center gap-2">
          <Cpu className="h-4 w-4 text-[var(--ml-accent)] shrink-0" aria-hidden="true" />
          <div className="ml-kicker">3. End-to-End Hardware &amp; DSP Architecture</div>
        </div>

        <SignalFlowDiagram nodes={guide.architecture.flowNodes} systemTitle={application.title} />

        <div className="grid gap-3 sm:grid-cols-2">
          {guide.architecture.blockRoles.map((blk) => (
            <div
              key={blk.block}
              className="ml-panel rounded-xl border p-4 space-y-1.5 min-w-0"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-[var(--ml-accent-text)]">
                  {blk.stage}
                </span>
                <span className="rounded bg-[var(--ml-bg-subtle)] px-2 py-0.5 font-mono text-[11px] text-[var(--ml-text-muted)]">
                  {blk.keyMetricOrSpec}
                </span>
              </div>
              <div className="text-[15px] font-semibold text-[var(--ml-text-primary)]">
                {blk.block}
              </div>
              <p className="text-sm leading-relaxed text-[var(--ml-text-body)]">
                <MathText text={blk.role} />
              </p>
            </div>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {guide.architecture.domainDistinctions.map((dist) => (
            <div
              key={dist.title}
              className="ml-callout-accent min-w-0"
            >
              <div className="text-sm font-semibold text-[var(--ml-accent-text)]">
                {dist.title}
              </div>
              <p className="mt-1 text-sm leading-relaxed text-[var(--ml-text-body)]">
                <MathText text={dist.detail} />
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* 4. Engineering Principles & Direct Chapter 1-5 Cross-Links */}
      <div className="border-t border-[var(--ml-border)] pt-6 space-y-4">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-[var(--ml-accent)] shrink-0" aria-hidden="true" />
          <div className="ml-kicker">4. Underlying Theory &amp; Chapter 1–5 Connections</div>
        </div>

        <div className="space-y-3">
          {guide.engineeringPrinciples.map((prin) => (
            <div
              key={prin.id}
              className="ml-panel rounded-xl border p-4 sm:p-5 space-y-3 min-w-0"
            >
              <h3 className="ml-h3 text-[var(--ml-text-primary)]">{prin.title}</h3>
              <p className="text-sm sm:text-[15px] leading-relaxed text-[var(--ml-text-body)]">
                <MathText text={prin.explanation} />
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--ml-text-muted)]">
                  Curriculum Links:
                </span>
                {prin.chapterLinks.map((lnk) => {
                  const ch = getChapterById(lnk.chapterId);
                  return (
                    <button
                      key={`${lnk.chapterId}-${lnk.topicId}-${lnk.equationId ?? 't'}`}
                      type="button"
                      onClick={() =>
                        onNavigate('chapter-detail', {
                          chapterId: lnk.chapterId,
                          topicId: lnk.topicId,
                          sectionId: lnk.equationId,
                        })
                      }
                      className="ml-chip min-h-[38px] font-mono text-xs text-[var(--ml-accent-text)]"
                      title={ch ? `Open Ch ${ch.number}: ${ch.title}` : lnk.label}
                    >
                      <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{lnk.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 5. Mathematical Models & Equations */}
      <div className="border-t border-[var(--ml-border)] pt-6 space-y-4">
        <div className="flex items-center gap-2">
          <Scale className="h-4 w-4 text-[var(--ml-accent)] shrink-0" aria-hidden="true" />
          <div className="ml-kicker">5. Quantitative Mathematical Analysis</div>
        </div>

        <div className="space-y-4">
          {guide.equations.map((eq) => (
            <div
              key={eq.id}
              className="ml-panel rounded-xl border p-4 sm:p-5 space-y-3.5 min-w-0"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="ml-h3">{eq.name}</h3>
                <span className="rounded bg-[var(--ml-bg-subtle)] px-2 py-0.5 font-mono text-[11px] text-[var(--ml-text-muted)]">
                  {eq.id}
                </span>
              </div>

              <div className="overflow-x-auto rounded-xl border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] px-4 py-3">
                <MathFormula latex={eq.latex} displayMode />
              </div>

              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {eq.variables.map((v) => (
                  <div
                    key={`${eq.id}-${v.symbol}`}
                    className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] px-3 py-2 text-xs min-w-0"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-[var(--ml-accent-text)]">
                        <MathFormula latex={v.symbol} />
                      </span>
                      <span className="font-mono text-[11px] text-[var(--ml-text-muted)]">
                        {v.unit}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[var(--ml-text-body)]">
                      <MathText text={v.meaning} />
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid gap-3 md:grid-cols-2 text-xs sm:text-sm">
                <div className="space-y-1">
                  <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--ml-text-muted)]">
                    Validity Assumptions &amp; Scope
                  </div>
                  <ul className="list-disc pl-4 space-y-1 text-[var(--ml-text-body)]">
                    {eq.assumptions.map((a) => (
                      <li key={a}>
                        <MathText text={a} />
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="space-y-2">
                  <div>
                    <span className="font-semibold text-[var(--ml-text-primary)]">When to apply: </span>
                    <span className="text-[var(--ml-text-body)]">
                      <MathText text={eq.whenToUse} />
                    </span>
                  </div>
                  <div>
                    <span className="font-semibold text-[var(--ml-text-primary)]">Physical meaning: </span>
                    <span className="text-[var(--ml-text-body)]">
                      <MathText text={eq.physicalInterpretation} />
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 6. System Comparison Matrix */}
      <div className="border-t border-[var(--ml-border)] pt-6 space-y-3">
        <div>
          <div className="ml-kicker">6. Engineering Trade-off Matrix</div>
          <h3 className="ml-h3 mt-1">{guide.systemComparison.title}</h3>
          <p className="ml-body-sm mt-1 text-[var(--ml-text-muted)]">
            {guide.systemComparison.subtitle}
          </p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[var(--ml-border)]">
          <table className="w-full min-w-[540px] border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[var(--ml-border)] bg-[var(--ml-bg-subtle)]">
                <th className="px-3.5 py-2.5 font-mono text-[11px] uppercase tracking-wider text-[var(--ml-text-muted)]">
                  Criterion
                </th>
                {guide.systemComparison.columns.map((col) => (
                  <th
                    key={col}
                    className="px-3.5 py-2.5 font-mono text-[11px] uppercase tracking-wider text-[var(--ml-accent-text)]"
                  >
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)]">
              {guide.systemComparison.rows.map((row) => (
                <tr key={row.criterion}>
                  <td className="px-3.5 py-2.5 font-semibold text-[var(--ml-text-primary)]">
                    {row.criterion}
                  </td>
                  {row.values.map((val, i) => (
                    <td key={i} className="px-3.5 py-2.5 text-[var(--ml-text-body)]">
                      <MathText text={val} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 7. Worked Engineering Case Studies */}
      <div className="border-t border-[var(--ml-border)] pt-6 space-y-4">
        <div className="ml-kicker">
          7. Worked Engineering Case Studies ({guide.workedExamples.length})
        </div>

        <div className="space-y-3.5">
          {guide.workedExamples.map((ex, idx) => {
            const isOpen = openExampleIds[ex.id] ?? idx === 0;
            return (
              <div
                key={ex.id}
                className="ml-panel rounded-xl border overflow-hidden min-w-0"
              >
                <button
                  type="button"
                  onClick={() =>
                    setOpenExampleIds((prev) => ({ ...prev, [ex.id]: !isOpen }))
                  }
                  aria-expanded={isOpen}
                  className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-3 text-left cursor-pointer hover:bg-[var(--ml-bg-subtle)]/50"
                >
                  <div className="min-w-0">
                    <span className="font-mono text-[11px] text-[var(--ml-accent-text)]">
                      Case Study {idx + 1}
                    </span>
                    <div className="text-[15px] font-semibold text-[var(--ml-text-primary)]">
                      {ex.title}
                    </div>
                  </div>
                  {isOpen ? (
                    <ChevronUp className="h-4 w-4 shrink-0 text-[var(--ml-accent-text)]" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4 shrink-0 text-[var(--ml-text-muted)]" aria-hidden="true" />
                  )}
                </button>

                {isOpen && (
                  <div className="border-t border-[var(--ml-border-subtle)] p-4 sm:p-5 space-y-4 text-sm">
                    <p className="leading-relaxed text-[var(--ml-text-body)]">
                      <MathText text={ex.problemStatement} />
                    </p>

                    <div className="grid gap-3 md:grid-cols-2">
                      <div className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-3 space-y-1.5">
                        <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--ml-text-muted)]">
                          Given Parameters
                        </div>
                        <ul className="list-disc pl-4 space-y-1 text-xs sm:text-sm text-[var(--ml-text-body)]">
                          {ex.given.map((g) => (
                            <li key={g}>
                              <MathText text={g} />
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-3 space-y-1.5">
                        <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--ml-text-muted)]">
                          Required
                        </div>
                        <p className="text-xs sm:text-sm font-medium text-[var(--ml-text-primary)]">
                          <MathText text={ex.required} />
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--ml-text-muted)]">
                        Governing Equation &amp; Substitution
                      </div>
                      <div className="overflow-x-auto rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] px-3 py-2.5">
                        <MathFormula latex={ex.equationLatex} displayMode />
                      </div>
                      <div className="overflow-x-auto rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] px-3 py-2.5">
                        <MathFormula latex={ex.substitutionLatex} displayMode />
                      </div>
                    </div>

                    <ol className="space-y-1.5 list-decimal pl-5 text-[var(--ml-text-body)]">
                      {ex.intermediateSteps.map((step, sIdx) => (
                        <li key={sIdx}>
                          <MathText text={step} />
                        </li>
                      ))}
                    </ol>

                    <div className="ml-callout-accent space-y-1.5">
                      <div className="font-mono text-xs font-semibold text-[var(--ml-accent-text)]">
                        Final Answer: <MathText text={ex.finalAnswer} />
                      </div>
                      <p className="text-xs sm:text-sm leading-relaxed text-[var(--ml-text-body)]">
                        <span className="font-semibold text-[var(--ml-text-primary)]">
                          Engineering Interpretation:{' '}
                        </span>
                        <MathText text={ex.engineeringInterpretation} />
                      </p>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 8. Engineering Design Challenges */}
      <div className="border-t border-[var(--ml-border)] pt-6 space-y-4">
        <div className="flex items-center gap-2">
          <Lightbulb className="h-4 w-4 text-[var(--ml-accent)] shrink-0" aria-hidden="true" />
          <div className="ml-kicker">
            8. System Design Challenges ({guide.designChallenges.length})
          </div>
        </div>

        <div className="space-y-4">
          {guide.designChallenges.map((dc, idx) => {
            const hintOpen = Boolean(openHintIds[dc.id]);
            const solOpen = Boolean(openSolutionIds[dc.id]);
            return (
              <div
                key={dc.id}
                className="ml-panel rounded-xl border p-4 sm:p-5 space-y-3 min-w-0"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-[var(--ml-accent-text)]">
                    Design Challenge {idx + 1}
                  </span>
                </div>
                <h3 className="ml-h3">{dc.title}</h3>
                <p className="text-sm leading-relaxed text-[var(--ml-text-body)]">
                  <MathText text={dc.scenario} />
                </p>

                <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm text-[var(--ml-text-body)]">
                  {dc.requirements.map((req) => (
                    <li key={req}>
                      <MathText text={req} />
                    </li>
                  ))}
                </ul>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      setOpenHintIds((prev) => ({ ...prev, [dc.id]: !hintOpen }))
                    }
                    className="ml-btn-secondary !min-h-[38px] text-xs"
                  >
                    <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{hintOpen ? 'Hide Engineering Hints' : 'Show Hints'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setOpenSolutionIds((prev) => ({ ...prev, [dc.id]: !solOpen }))
                    }
                    className="ml-btn-secondary !min-h-[38px] text-xs text-[var(--ml-accent-text)]"
                  >
                    <span>{solOpen ? 'Hide Design Solution' : 'Reveal Design Solution'}</span>
                  </button>
                </div>

                {hintOpen && (
                  <div className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-3 text-xs sm:text-sm space-y-1">
                    <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--ml-text-muted)]">
                      Design Hints
                    </div>
                    <ul className="list-disc pl-4 space-y-1 text-[var(--ml-text-body)]">
                      {dc.hints.map((h) => (
                        <li key={h}>
                          <MathText text={h} />
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {solOpen && (
                  <div className="ml-callout-indigo space-y-2 text-xs sm:text-sm">
                    <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-indigo-text)]">
                      Worked Design Trade-Off Solution
                    </div>
                    <ol className="list-decimal pl-4 space-y-1.5 text-[var(--ml-text-body)]">
                      {dc.workedSolution.map((step, sIdx) => (
                        <li key={sIdx}>
                          <MathText text={step} />
                        </li>
                      ))}
                    </ol>
                    <p className="border-t border-[var(--ml-border-subtle)] pt-2 font-medium text-[var(--ml-text-primary)]">
                      <MathText text={dc.justificationSummary} />
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 9. Interactive Laboratory Experiments Guide */}
      <div className="border-t border-[var(--ml-border)] pt-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FlaskConical className="h-4 w-4 text-[var(--ml-accent)] shrink-0" aria-hidden="true" />
            <div className="ml-kicker">
              9. Interactive Simulation Lab Exercises ({guide.interactiveExperiments.length})
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSimulateApplication(application)}
            className="ml-btn-primary min-h-[40px] rounded-xl px-4 py-2 text-xs sm:text-sm"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Open Lab Simulator</span>
          </button>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          {guide.interactiveExperiments.map((exp) => (
            <div
              key={exp.id}
              className="ml-panel rounded-xl border p-4 space-y-3 min-w-0"
            >
              <h3 className="ml-h3 text-[var(--ml-accent-text)]">{exp.title}</h3>
              <p className="text-xs sm:text-sm text-[var(--ml-text-body)]">
                <MathText text={exp.objective} />
              </p>

              <div className="space-y-1 text-xs">
                <div className="font-mono uppercase tracking-wider text-[var(--ml-text-muted)]">
                  Controls &amp; Computed Metrics
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {exp.controlsUsed.map((c) => (
                    <span
                      key={c}
                      className="rounded bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-[11px] text-[var(--ml-accent-text)]"
                    >
                      {c}
                    </span>
                  ))}
                  {exp.computedMetrics.map((m) => (
                    <span
                      key={m}
                      className="rounded bg-[var(--ml-bg-subtle)] px-2 py-0.5 font-mono text-[11px] text-[var(--ml-text-secondary)]"
                    >
                      {m}
                    </span>
                  ))}
                </div>
              </div>

              <div className="space-y-1 text-xs text-[var(--ml-text-body)]">
                <div className="font-mono uppercase tracking-wider text-[var(--ml-text-muted)]">
                  What to Observe
                </div>
                <ul className="list-disc pl-4 space-y-1">
                  {exp.observationPrompts.map((p) => (
                    <li key={p}>
                      <MathText text={p} />
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-lg border border-amber-500/25 bg-amber-500/5 px-3 py-2 text-[11.5px] text-[var(--ml-text-muted)]">
                <span className="font-semibold text-amber-700 dark:text-amber-300">
                  Model Boundary:{' '}
                </span>
                {exp.simplifiedAssumptions.join(' ')}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 10. Knowledge Check Assessment */}
      <div className="border-t border-[var(--ml-border)] pt-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="ml-kicker">
            10. Engineering Knowledge Check ({guide.knowledgeCheck.length} Questions)
          </div>
          {answeredCount > 0 && (
            <div className="font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
              Score: {correctCount} / {guide.knowledgeCheck.length}
            </div>
          )}
        </div>

        <div className="space-y-4">
          {guide.knowledgeCheck.map((q, qIdx) => {
            const chosen = selectedAnswers[q.id];
            const isAnswered = chosen !== undefined;
            const isCorrect = chosen === q.correctIndex;
            return (
              <div
                key={q.id}
                className="ml-panel rounded-xl border p-4 sm:p-5 space-y-3 min-w-0"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-[var(--ml-accent-text)]">
                    Question {qIdx + 1}
                  </span>
                  <span className="rounded bg-[var(--ml-bg-subtle)] px-2 py-0.5 font-mono text-[11px] text-[var(--ml-text-muted)]">
                    {ASSESSMENT_CATEGORY_LABELS[q.category] ?? q.category}
                  </span>
                </div>

                <p className="text-sm sm:text-[15px] font-medium text-[var(--ml-text-primary)] leading-relaxed">
                  <MathText text={q.prompt} />
                </p>

                {q.equationLatex && (
                  <div className="overflow-x-auto rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] px-3 py-2">
                    <MathFormula latex={q.equationLatex} displayMode />
                  </div>
                )}

                <div className="grid gap-2 sm:grid-cols-2">
                  {q.options.map((opt, optIdx) => {
                    const selectedThis = chosen === optIdx;
                    const correctOpt = optIdx === q.correctIndex;
                    let optionStyle =
                      'border-[var(--ml-border)] bg-[var(--ml-bg-surface)] hover:border-[var(--ml-accent)]';
                    if (isAnswered) {
                      if (correctOpt) {
                        optionStyle =
                          'border-emerald-500/60 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200';
                      } else if (selectedThis) {
                        optionStyle =
                          'border-rose-500/60 bg-rose-500/10 text-rose-900 dark:text-rose-200';
                      }
                    }

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={() =>
                          setSelectedAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                        }
                        className={`flex min-h-[44px] items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-xs sm:text-sm transition-colors cursor-pointer ${optionStyle}`}
                      >
                        <span className="min-w-0">
                          <MathText text={opt} />
                        </span>
                        {isAnswered && correctOpt && (
                          <CheckCircle2
                            className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                            aria-hidden="true"
                          />
                        )}
                        {isAnswered && selectedThis && !correctOpt && (
                          <XCircle
                            className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                {isAnswered && (
                  <div
                    className={`rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed ${
                      isCorrect
                        ? 'border-emerald-500/30 bg-emerald-500/5 text-[var(--ml-text-body)]'
                        : 'border-amber-500/30 bg-amber-500/5 text-[var(--ml-text-body)]'
                    }`}
                  >
                    <span className="font-semibold text-[var(--ml-text-primary)]">
                      {isCorrect ? 'Correct: ' : 'Explanation: '}
                    </span>
                    <MathText text={q.explanation} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 11. Authoritative Technical References */}
      <div className="border-t border-[var(--ml-border)] pt-6 space-y-3">
        <div className="ml-kicker">
          11. Standards, Textbooks &amp; Modeling Scope References
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {guide.references.map((ref) => {
            const meta = REFERENCE_CATEGORY_LABELS[ref.category];
            return (
              <div
                key={ref.title}
                className="ml-panel rounded-xl border p-3.5 sm:p-4 space-y-1.5 min-w-0"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`rounded-md border px-2 py-0.5 font-mono text-[10.5px] font-semibold uppercase tracking-wider ${meta.className}`}
                  >
                    {meta.label}
                  </span>
                  <span className="font-mono text-[11px] text-[var(--ml-text-muted)] truncate">
                    {ref.source}
                  </span>
                </div>
                <div className="text-sm font-semibold text-[var(--ml-text-primary)]">
                  {ref.title}
                </div>
                <p className="text-xs leading-relaxed text-[var(--ml-text-body)]">
                  {ref.scopeNote}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
