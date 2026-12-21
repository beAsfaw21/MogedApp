import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  Circle,
  Download,
  Gauge,
  GitBranch,
  Info,
  Play,
  Printer,
  RotateCcw,
  SlidersHorizontal,
  X,
  XCircle,
} from 'lucide-react';
import { getComponentDefinition } from '../../../content/virtualLab/componentRegistry';
import {
  evaluateExperimentMeasurements,
  evaluateExperimentQuestion,
  validateExperimentCircuit,
} from '../../../features/virtual-lab/experimentEngine';
import { analyzeMultiStageLink } from '../../../features/virtual-lab/linkAnalysis';
import {
  analyzeSimulationNode,
  buildEngineeringReport,
} from '../../../features/virtual-lab/measurementEngine';
import {
  downloadEngineeringReportCsv,
  printEngineeringReport,
} from '../../../features/virtual-lab/reportExport';
import type { TheoreticalComparison } from '../../../types/virtualLabMeasurements';
import {
  EXPERIMENT_STEPS,
  type ExperimentProgressRecord,
  type ExperimentQuestion,
  type ExperimentQuestionAttempt,
  type ExperimentStepId,
  type VirtualLabExperimentDefinition,
} from '../../../types/virtualLabExperiments';
import type {
  VirtualComponentInstance,
  VirtualConnection,
  VirtualLabOutputTab,
  VirtualParameterValue,
} from '../../../types/virtualLab';
import type { VirtualLabSimulationResult } from '../../../types/virtualLabSimulation';
import { MathFormula, MathText } from '../../ui/MathFormula';

interface GuidedExperimentPanelProps {
  experiment: VirtualLabExperimentDefinition;
  progress: ExperimentProgressRecord;
  components: readonly VirtualComponentInstance[];
  connections: readonly VirtualConnection[];
  simulationResult: VirtualLabSimulationResult | null;
  onChangeStep: (step: ExperimentStepId) => void;
  onToggleProcedureStep: (index: number) => void;
  onUpdateParam: (componentId: string, paramId: string, value: VirtualParameterValue) => void;
  onRunSimulation: () => void;
  onInspectOutput: (tab: VirtualLabOutputTab, probeNodeId?: string) => void;
  onSaveQuestionAttempt: (questionId: string, attempt: ExperimentQuestionAttempt) => void;
  onUpdateConclusion: (text: string) => void;
  onMarkComplete: () => void;
  onRestart: () => void;
  onOpenLibrary: () => void;
  onExitGuide: () => void;
  onOpenComponentLibrary?: () => void;
  className?: string;
}

export function GuidedExperimentPanel({
  experiment,
  progress,
  components,
  connections,
  simulationResult,
  onChangeStep,
  onToggleProcedureStep,
  onUpdateParam,
  onRunSimulation,
  onInspectOutput,
  onSaveQuestionAttempt,
  onUpdateConclusion,
  onMarkComplete,
  onRestart,
  onOpenLibrary,
  onExitGuide,
  onOpenComponentLibrary,
  className = '',
}: GuidedExperimentPanelProps) {
  const [confirmRestart, setConfirmRestart] = useState(false);
  const [draftAnswers, setDraftAnswers] = useState<Record<string, string>>({});

  const circuitCheck = useMemo(
    () => validateExperimentCircuit(experiment, components, connections),
    [experiment, components, connections]
  );

  const comparisons = useMemo(
    () => evaluateExperimentMeasurements(experiment, simulationResult, components),
    [experiment, simulationResult, components]
  );

  const experimentLinkSummary = useMemo(
    () =>
      simulationResult && simulationResult.status === 'ok'
        ? analyzeMultiStageLink({ components, connections, simulationResult })
        : null,
    [components, connections, simulationResult]
  );

  const currentStepIndex = Math.max(
    0,
    EXPERIMENT_STEPS.findIndex((s) => s.id === progress.currentStep)
  );
  const currentStepMeta = EXPERIMENT_STEPS[currentStepIndex];

  const hasValidSim = simulationResult !== null && simulationResult.status === 'ok';
  const matchedCount = comparisons.filter((c) => c.status === 'match').length;
  const evaluatedCount = comparisons.filter((c) => c.status !== 'unavailable').length;

  const findComponentForParam = (definitionType: string, instanceIndex = 0) =>
    components.filter((c) => c.definitionType === definitionType)[instanceIndex];

  const handleApplyRecommendedToPlaced = () => {
    for (const rec of experiment.recommendedParameters) {
      const comp = findComponentForParam(rec.definitionType, rec.instanceIndex ?? 0);
      if (!comp) continue;
      onUpdateParam(comp.id, rec.paramId, rec.recommendedValue);
    }
  };

  const placedParamMatches = experiment.recommendedParameters.filter((rec) =>
    Boolean(findComponentForParam(rec.definitionType, rec.instanceIndex ?? 0))
  ).length;

  const handleCheckQuestion = (question: ExperimentQuestion) => {
    const existing = progress.questionAttempts[question.id];
    const raw =
      draftAnswers[question.id] !== undefined
        ? draftAnswers[question.id]
        : existing
        ? String(existing.answer)
        : '';
    const evaluated = evaluateExperimentQuestion(question, raw);
    if (!evaluated.validInput) {
      onSaveQuestionAttempt(question.id, {
        answer: raw,
        isCorrect: false,
        checkedAt: Date.now(),
      });
      return;
    }
    onSaveQuestionAttempt(question.id, {
      answer: evaluated.normalizedAnswer,
      isCorrect: evaluated.isCorrect,
      checkedAt: Date.now(),
    });
  };

  const goPrev = () => {
    if (currentStepIndex > 0) {
      onChangeStep(EXPERIMENT_STEPS[currentStepIndex - 1].id);
    }
  };

  const goNext = () => {
    if (currentStepIndex < EXPERIMENT_STEPS.length - 1) {
      onChangeStep(EXPERIMENT_STEPS[currentStepIndex + 1].id);
    }
  };

  return (
    <aside
      aria-label={`Guided experiment: ${experiment.title}`}
      className={`ml-card flex h-full flex-col overflow-hidden bg-[var(--ml-bg-surface)] ${className}`}
    >
      {/* Header */}
      <div className="border-b border-[var(--ml-border)] px-3.5 py-2.5 shrink-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[10.5px] font-mono text-[var(--ml-text-muted)]">
              <button
                type="button"
                onClick={onOpenLibrary}
                className="hover:text-[var(--ml-accent-text)] transition-colors cursor-pointer"
              >
                Experiments
              </button>
              <span aria-hidden="true">/</span>
              <span>EXP {String(experiment.number).padStart(2, '0')}</span>
              {progress.status === 'completed' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-emerald-700 dark:text-emerald-300 font-semibold">
                    Completed
                  </span>
                </>
              )}
            </div>
            <h2 className="mt-0.5 font-display text-sm font-bold leading-snug text-[var(--ml-text-primary)] truncate">
              {experiment.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onExitGuide}
            title="Close guide (keeps workbench intact)"
            aria-label="Close experiment guide"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--ml-text-muted)] hover:bg-[var(--ml-bg-subtle)] hover:text-[var(--ml-text-primary)] shrink-0 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* 7-Step Compact Stepper */}
        <nav
          aria-label="Experiment workflow steps"
          className="mt-2.5 grid grid-cols-7 gap-1"
        >
          {EXPERIMENT_STEPS.map((step) => {
            const active = step.id === progress.currentStep;
            const visited = progress.visitedSteps.includes(step.id);
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => onChangeStep(step.id)}
                title={`Step ${step.number}: ${step.label}`}
                aria-current={active ? 'step' : undefined}
                className={`flex flex-col items-center justify-center rounded-md border py-1 px-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)] font-semibold'
                    : visited
                    ? 'border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] text-[var(--ml-text-secondary)] hover:border-[var(--ml-border-strong)]'
                    : 'border-transparent text-[var(--ml-text-muted)] hover:bg-[var(--ml-bg-subtle)]'
                }`}
              >
                <span className="font-mono text-[10px] leading-none">{step.number}</span>
                <span className="mt-0.5 truncate max-w-full leading-none">{step.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Scrollable Step Content */}
      <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-3.5 text-xs">
        <div className="flex items-center justify-between gap-2 border-b border-[var(--ml-border-subtle)] pb-2">
          <div className="font-display text-[13px] font-bold text-[var(--ml-text-primary)]">
            Step {currentStepMeta.number}: {currentStepMeta.label}
          </div>
          <span className="font-mono text-[10.5px] text-[var(--ml-text-muted)] tabular-nums">
            {currentStepMeta.number}/7
          </span>
        </div>

        {/* Optional honest model limitation banner */}
        {experiment.modelLimitationBanner && progress.currentStep === 'intro' && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 p-2.5 text-[11.5px] leading-relaxed text-amber-900 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{experiment.modelLimitationBanner}</span>
          </div>
        )}

        {/* ── STEP 1: Introduction ── */}
        {progress.currentStep === 'intro' && (
          <div className="space-y-3">
            <section>
              <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ml-text-muted)]">
                Engineering Problem
              </h3>
              <p className="mt-1 leading-relaxed text-[var(--ml-text-body)]">
                {experiment.engineeringProblem}
              </p>
            </section>

            <section>
              <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ml-text-muted)]">
                Learning Objectives
              </h3>
              <ul className="mt-1.5 space-y-1.5 text-[var(--ml-text-body)]">
                {experiment.learningObjectives.map((obj, idx) => (
                  <li key={idx} className="flex items-start gap-2 leading-snug">
                    <CheckCircle2
                      className="mt-0.5 h-3.5 w-3.5 text-[var(--ml-accent-text)] shrink-0"
                      aria-hidden="true"
                    />
                    <span>{obj}</span>
                  </li>
                ))}
              </ul>
            </section>

            {experiment.theorySections.map((sec, idx) => (
              <section
                key={idx}
                className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/60 p-2.5 space-y-2"
              >
                <h3 className="font-display text-xs font-semibold text-[var(--ml-text-primary)]">
                  {sec.heading}
                </h3>
                <p className="leading-relaxed text-[var(--ml-text-body)]">
                  <MathText text={sec.body} />
                </p>
                {sec.latexEquations && sec.latexEquations.length > 0 && (
                  <div className="space-y-1.5 overflow-x-auto rounded-md bg-[var(--ml-bg-plot)] px-2.5 py-2 border border-[var(--ml-border-subtle)]">
                    {sec.latexEquations.map((eq, eqIdx) => (
                      <MathFormula key={eqIdx} latex={eq} displayMode className="text-[11.5px]" />
                    ))}
                  </div>
                )}
              </section>
            ))}

            {experiment.relatedLabNote && (
              <p className="flex items-start gap-1.5 text-[11px] text-[var(--ml-text-muted)]">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--ml-accent-text)]" aria-hidden="true" />
                <span>Related module: {experiment.relatedLabNote}</span>
              </p>
            )}
          </div>
        )}

        {/* ── STEP 2: Equipment ── */}
        {progress.currentStep === 'equipment' && (
          <div className="space-y-3">
            <p className="leading-relaxed text-[var(--ml-text-body)]">
              Place these blocks manually from the <strong>Equipment Library</strong>. The workbench stays live so you can build as you read.
            </p>
            {onOpenComponentLibrary && (
              <button
                type="button"
                onClick={onOpenComponentLibrary}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] px-3 text-xs font-medium text-[var(--ml-text-primary)] hover:border-[var(--ml-accent)] lg:hidden cursor-pointer"
              >
                <span>Open Equipment Library</span>
              </button>
            )}

            <ul className="space-y-2">
              {circuitCheck.componentChecks.map(({ requirement, placedCount, satisfied }) => {
                const def = getComponentDefinition(requirement.definitionType);
                return (
                  <li
                    key={requirement.definitionType}
                    className={`rounded-lg border p-2.5 ${
                      !requirement.optional && satisfied
                        ? 'border-emerald-500/35 bg-emerald-500/5'
                        : 'border-[var(--ml-border)] bg-[var(--ml-bg-surface)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-display text-xs font-semibold text-[var(--ml-text-primary)]">
                            {def?.displayName ?? requirement.definitionType}
                          </span>
                          {requirement.optional && (
                            <span className="text-[10px] font-medium text-[var(--ml-text-muted)]">
                              (optional)
                            </span>
                          )}
                        </div>
                        <div className="text-[10.5px] font-medium text-[var(--ml-accent-text)]">
                          {requirement.role}
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 font-mono text-[10.5px] font-semibold whitespace-nowrap ${
                          requirement.optional
                            ? 'text-[var(--ml-text-muted)]'
                            : satisfied
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : 'text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {!requirement.optional &&
                          (satisfied ? (
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <Circle className="h-3.5 w-3.5" aria-hidden="true" />
                          ))}
                        {placedCount}/{requirement.optional ? 'opt' : requirement.minCount}
                      </span>
                    </div>
                    <p className="mt-1 text-[11.5px] leading-snug text-[var(--ml-text-body)]">
                      {requirement.purpose}
                    </p>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* ── STEP 3: Circuit Construction ── */}
        {progress.currentStep === 'construct' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] px-2.5 py-2">
              <span className="text-[11.5px] font-medium text-[var(--ml-text-primary)]">
                Topology Checklist
              </span>
              <span
                className={`font-mono text-[11px] font-semibold tabular-nums ${
                  circuitCheck.isCircuitComplete
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : 'text-amber-700 dark:text-amber-300'
                }`}
              >
                {circuitCheck.completedChecklistCount}/{circuitCheck.totalChecklistCount} complete
              </span>
            </div>

            {circuitCheck.hasUnsupportedCycles && (
              <div className="flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 p-2.5 text-[11.5px] text-rose-800 dark:text-rose-200">
                <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Remove the feedback loop before running this experiment.</span>
              </div>
            )}

            <section className="space-y-1.5">
              <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ml-text-muted)]">
                Wiring Steps
              </h3>
              <ol className="space-y-1.5 list-decimal list-inside text-[11.5px] leading-relaxed text-[var(--ml-text-body)]">
                {experiment.constructionSteps.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
            </section>

            <section className="space-y-1.5">
              <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ml-text-muted)]">
                Live Connection Verification
              </h3>
              <ul className="space-y-1.5">
                {circuitCheck.connectionChecks.map(({ expected, satisfied }) => (
                  <li
                    key={expected.id}
                    className={`flex items-start gap-2 rounded-lg border p-2 text-[11.5px] ${
                      satisfied
                        ? 'border-emerald-500/35 bg-emerald-500/5 text-[var(--ml-text-primary)]'
                        : 'border-[var(--ml-border)] bg-[var(--ml-bg-surface)] text-[var(--ml-text-body)]'
                    }`}
                  >
                    {satisfied ? (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-300" aria-hidden="true" />
                    ) : (
                      <Circle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--ml-text-muted)]" aria-hidden="true" />
                    )}
                    <div className="min-w-0">
                      <div>
                        {expected.instruction}
                        {!expected.required && (
                          <span className="ml-1 text-[10px] text-[var(--ml-text-muted)]">
                            (optional)
                          </span>
                        )}
                      </div>
                      {expected.signalNote && (
                        <div className="mt-0.5 text-[10.5px] text-[var(--ml-text-muted)]">
                          {expected.signalNote}
                        </div>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            {circuitCheck.isCircuitComplete && (
              <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 p-2.5 text-[11.5px] text-emerald-800 dark:text-emerald-200">
                Required components and wiring verified. Proceed to Step 4 to review or tune parameters.
              </div>
            )}
          </div>
        )}

        {/* ── STEP 4: Configuration ── */}
        {progress.currentStep === 'configure' && (
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <p className="leading-relaxed text-[var(--ml-text-body)]">
                Recommended starting settings are shown below. Editing values changes only your placed blocks—never the experiment definition.
              </p>
            </div>

            {placedParamMatches > 0 && (
              <button
                type="button"
                onClick={handleApplyRecommendedToPlaced}
                className="inline-flex min-h-[34px] w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--ml-accent)]/50 bg-[var(--ml-accent-soft)] px-3 text-xs font-semibold text-[var(--ml-accent-text)] hover:bg-[var(--ml-accent)]/20 transition-colors cursor-pointer"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Apply Suggested Values to Placed Blocks</span>
              </button>
            )}

            <ul className="space-y-2">
              {experiment.recommendedParameters.map((rec, idx) => {
                const def = getComponentDefinition(rec.definitionType);
                const paramDef = def?.parameters.find((p) => p.id === rec.paramId);
                const placed = findComponentForParam(rec.definitionType, rec.instanceIndex ?? 0);
                const liveValue = placed?.params[rec.paramId];
                const matches = placed && String(liveValue) === String(rec.recommendedValue);

                return (
                  <li
                    key={`${rec.definitionType}-${rec.paramId}-${idx}`}
                    className="rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] p-2.5 space-y-1"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-display text-[11.5px] font-semibold text-[var(--ml-text-primary)]">
                          {def?.shortName ?? rec.definitionType} · {paramDef?.label ?? rec.paramId}
                        </div>
                        <div className="font-mono text-[10.5px] text-[var(--ml-text-muted)]">
                          Target: <strong className="text-[var(--ml-accent-text)]">{String(rec.recommendedValue)}</strong>
                          {rec.unit && rec.unit !== '—' ? ` ${rec.unit}` : ''}
                        </div>
                      </div>
                      {placed ? (
                        matches ? (
                          <span className="inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
                            <Check className="h-3 w-3" aria-hidden="true" />
                            Set
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onUpdateParam(placed.id, rec.paramId, rec.recommendedValue)}
                            className="rounded border border-[var(--ml-border)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--ml-text-body)] hover:border-[var(--ml-accent)] hover:text-[var(--ml-accent-text)] cursor-pointer whitespace-nowrap"
                          >
                            Use ({String(liveValue)})
                          </button>
                        )
                      ) : (
                        <span className="text-[10px] text-[var(--ml-text-muted)] whitespace-nowrap">
                          Not placed
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] leading-snug text-[var(--ml-text-muted)]">
                      {rec.rationale}
                    </p>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* ── STEP 5: Simulation ── */}
        {progress.currentStep === 'simulate' && (
          <div className="space-y-3">
            <button
              type="button"
              onClick={onRunSimulation}
              className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--ml-accent)] px-4 text-xs font-semibold text-[var(--ml-on-accent)] hover:bg-[var(--ml-accent-hover)] transition-colors cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Run Circuit Simulation</span>
            </button>

            {simulationResult ? (
              <div
                className={`rounded-lg border p-2.5 space-y-1.5 ${
                  hasValidSim
                    ? 'border-emerald-500/35 bg-emerald-500/5'
                    : 'border-rose-500/35 bg-rose-500/10'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11.5px] font-semibold">
                  <span
                    className={
                      hasValidSim
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : 'text-rose-700 dark:text-rose-300'
                    }
                  >
                    {hasValidSim ? 'Simulation up to date' : 'Simulation returned errors'}
                  </span>
                  <span className="font-mono text-[10.5px] text-[var(--ml-text-muted)]">
                    {simulationResult.elapsedMs.toFixed(1)} ms
                  </span>
                </div>
                <div className="font-mono text-[10.5px] text-[var(--ml-text-muted)]">
                  fs = {simulationResult.config.sampleRateHz} Hz · N = {simulationResult.config.sampleCount} · Δf = {simulationResult.config.dfHz.toFixed(2)} Hz
                </div>
                {simulationResult.diagnostics.some((d) => d.severity !== 'info') && (
                  <ul className="mt-1 space-y-1 border-t border-[var(--ml-border-subtle)] pt-1.5 text-[11px] text-[var(--ml-text-body)]">
                    {simulationResult.diagnostics
                      .filter((d) => d.severity !== 'info')
                      .slice(0, 4)
                      .map((d, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <AlertTriangle
                            className={`mt-0.5 h-3 w-3 shrink-0 ${
                              d.severity === 'error'
                                ? 'text-rose-600 dark:text-rose-300'
                                : 'text-amber-600 dark:text-amber-300'
                            }`}
                            aria-hidden="true"
                          />
                          <span>{d.message}</span>
                        </li>
                      ))}
                  </ul>
                )}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-[var(--ml-border-strong)] bg-[var(--ml-bg-subtle)]/50 p-3 text-center text-[11.5px] text-[var(--ml-text-muted)]">
                Press <strong>Run Circuit Simulation</strong> to execute your circuit through the numerical DSP solver.
              </div>
            )}

            {/* Quick Output Panel View Shortcuts */}
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'time-domain', label: 'Scope', icon: Activity },
                  { id: 'frequency-domain', label: 'Spectrum', icon: BarChart3 },
                  { id: 'measurements', label: 'Metrics', icon: Gauge },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onInspectOutput(id)}
                  className="inline-flex min-h-[34px] items-center justify-center gap-1 rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-2 text-[11px] font-medium text-[var(--ml-text-body)] hover:border-[var(--ml-accent)] hover:text-[var(--ml-accent-text)] cursor-pointer"
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {/* Procedure Checklist */}
            <section className="space-y-1.5">
              <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ml-text-muted)]">
                Procedure Checklist
              </h3>
              <ul className="space-y-1.5">
                {experiment.procedureSteps.map((step, idx) => {
                  const checked = progress.completedProcedureIndices.includes(idx);
                  return (
                    <li key={idx}>
                      <label className="flex items-start gap-2 rounded-lg border border-[var(--ml-border-subtle)] p-2 cursor-pointer hover:bg-[var(--ml-bg-subtle)]/50">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => onToggleProcedureStep(idx)}
                          className="mt-0.5 accent-[var(--ml-accent)]"
                        />
                        <span
                          className={`text-[11.5px] leading-snug ${
                            checked
                              ? 'line-through text-[var(--ml-text-muted)]'
                              : 'text-[var(--ml-text-body)]'
                          }`}
                        >
                          {step}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>
        )}

        {/* ── STEP 6: Analysis ── */}
        {progress.currentStep === 'analyze' && (
          <div className="space-y-3">
            {!hasValidSim && (
              <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 p-2.5 text-[11.5px] text-amber-900 dark:text-amber-200 space-y-2">
                <p>No current simulation results. Run your circuit to compare numerical outputs against theory.</p>
                <button
                  type="button"
                  onClick={onRunSimulation}
                  className="inline-flex min-h-[30px] items-center gap-1 rounded-md bg-[var(--ml-accent)] px-2.5 text-[11px] font-semibold text-[var(--ml-on-accent)] cursor-pointer"
                >
                  <Play className="h-3 w-3" aria-hidden="true" />
                  <span>Run Simulation</span>
                </button>
              </div>
            )}

            {hasValidSim && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] px-2.5 py-2 text-[11.5px]">
                  <span className="font-medium text-[var(--ml-text-primary)]">
                    Theory vs Numerical Check
                  </span>
                  <span className="font-mono font-semibold text-[var(--ml-accent-text)] tabular-nums">
                    {matchedCount}/{evaluatedCount} within tolerance
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onInspectOutput('measurements')}
                    className="inline-flex min-h-[28px] items-center gap-1 rounded-md border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-2 text-[10.5px] font-medium text-[var(--ml-text-body)] hover:border-[var(--ml-accent)] hover:text-[var(--ml-accent-text)] cursor-pointer"
                  >
                    <Gauge className="h-3 w-3" aria-hidden="true" />
                    <span>Full Metrics</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!simulationResult) return;
                      const nodeId =
                        simulationResult.nodeOrder[simulationResult.nodeOrder.length - 1];
                      const analysis = nodeId
                        ? analyzeSimulationNode(simulationResult, components, connections, nodeId)
                        : null;
                      if (!analysis) return;
                      const extraComparisons: TheoreticalComparison[] = comparisons.map((row) => ({
                        id: row.objective.id,
                        label: row.objective.label,
                        category: 'signal',
                        unit: row.objective.unit,
                        formula: row.objective.theoreticalFormula,
                        theoreticalValue: row.theoreticalValue,
                        measuredValue: row.measuredValue,
                        absoluteDiff: row.delta,
                        relativeErrorPct: row.percentError,
                        toleranceAbs: row.objective.toleranceAbs,
                        toleranceRel: row.objective.toleranceRel ?? 0,
                        status: row.status,
                        explanation: row.objective.discrepancyNote,
                      }));
                      downloadEngineeringReportCsv(
                        buildEngineeringReport({
                          simulation: simulationResult,
                          components,
                          analysis,
                          experimentId: experiment.id,
                          experimentName: experiment.title,
                          extraComparisons,
                          linkSummary: experimentLinkSummary?.hasValidMultiStageLink
                            ? experimentLinkSummary
                            : null,
                          studentConclusion: progress.conclusionText,
                        })
                      );
                    }}
                    className="inline-flex min-h-[28px] items-center gap-1 rounded-md border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-2 text-[10.5px] font-medium text-[var(--ml-text-body)] hover:border-[var(--ml-accent)] hover:text-[var(--ml-accent-text)] cursor-pointer"
                  >
                    <Download className="h-3 w-3" aria-hidden="true" />
                    <span>CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!simulationResult) return;
                      const nodeId =
                        simulationResult.nodeOrder[simulationResult.nodeOrder.length - 1];
                      const analysis = nodeId
                        ? analyzeSimulationNode(simulationResult, components, connections, nodeId)
                        : null;
                      if (!analysis) return;
                      const extraComparisons: TheoreticalComparison[] = comparisons.map((row) => ({
                        id: row.objective.id,
                        label: row.objective.label,
                        category: 'signal',
                        unit: row.objective.unit,
                        formula: row.objective.theoreticalFormula,
                        theoreticalValue: row.theoreticalValue,
                        measuredValue: row.measuredValue,
                        absoluteDiff: row.delta,
                        relativeErrorPct: row.percentError,
                        toleranceAbs: row.objective.toleranceAbs,
                        toleranceRel: row.objective.toleranceRel ?? 0,
                        status: row.status,
                        explanation: row.objective.discrepancyNote,
                      }));
                      printEngineeringReport(
                        buildEngineeringReport({
                          simulation: simulationResult,
                          components,
                          analysis,
                          experimentId: experiment.id,
                          experimentName: experiment.title,
                          extraComparisons,
                          linkSummary: experimentLinkSummary?.hasValidMultiStageLink
                            ? experimentLinkSummary
                            : null,
                          studentConclusion: progress.conclusionText,
                        })
                      );
                    }}
                    className="inline-flex min-h-[28px] items-center gap-1 rounded-md border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-2 text-[10.5px] font-medium text-[var(--ml-text-body)] hover:border-[var(--ml-accent)] hover:text-[var(--ml-accent-text)] cursor-pointer"
                  >
                    <Printer className="h-3 w-3" aria-hidden="true" />
                    <span>Report</span>
                  </button>
                </div>

                {experimentLinkSummary?.hasValidMultiStageLink &&
                  experimentLinkSummary.selectedPath && (
                    <div className="rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-plot)] px-2.5 py-2 space-y-1 text-[10.5px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 font-semibold text-[var(--ml-text-primary)]">
                          <GitBranch className="h-3 w-3 text-[var(--ml-accent-text)]" aria-hidden="true" />
                          Multi-Stage Link ({experimentLinkSummary.selectedPath.stageCount} stages)
                        </span>
                        <button
                          type="button"
                          onClick={() => onInspectOutput('measurements')}
                          className="text-[10px] font-semibold text-[var(--ml-accent-text)] hover:underline cursor-pointer"
                        >
                          Open Link Analysis
                        </button>
                      </div>
                      <p className="text-[var(--ml-text-muted)] truncate">
                        {experimentLinkSummary.selectedPath.label}
                      </p>
                      {experimentLinkSummary.bottlenecks.length > 0 && (
                        <p className="text-amber-700 dark:text-amber-300">
                          Top bottleneck: {experimentLinkSummary.bottlenecks[0].title}
                        </p>
                      )}
                    </div>
                  )}
              </div>
            )}

            <ul className="space-y-2">
              {comparisons.map((row) => {
                const { objective } = row;
                const fmt = (v: number | null) =>
                  v === null ? '—' : v.toFixed(objective.precision);
                return (
                  <li
                    key={objective.id}
                    className={`rounded-lg border p-2.5 space-y-1 ${
                      row.status === 'match'
                        ? 'border-emerald-500/35 bg-emerald-500/5'
                        : row.status === 'deviation'
                        ? 'border-amber-500/35 bg-amber-500/5'
                        : 'border-[var(--ml-border)] bg-[var(--ml-bg-surface)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-display text-[11.5px] font-semibold text-[var(--ml-text-primary)]">
                        {objective.label}
                      </span>
                      {row.status === 'match' ? (
                        <span className="text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
                          Match
                        </span>
                      ) : row.status === 'deviation' ? (
                        <span className="text-[10.5px] font-semibold text-amber-700 dark:text-amber-300 whitespace-nowrap">
                          Outside tol.
                        </span>
                      ) : (
                        <span className="text-[10.5px] text-[var(--ml-text-muted)] whitespace-nowrap">
                          Pending
                        </span>
                      )}
                    </div>
                    <div className="font-mono text-[10.5px] text-[var(--ml-text-muted)]">
                      Formula: {objective.theoreticalFormula}
                    </div>
                    <div className="grid grid-cols-3 gap-2 pt-1 font-mono text-[11px] tabular-nums">
                      <div>
                        <div className="text-[9.5px] uppercase text-[var(--ml-text-muted)]">Theory</div>
                        <div className="font-semibold text-[var(--ml-text-primary)]">
                          {fmt(row.theoreticalValue)}{row.theoreticalValue !== null && objective.unit !== '—' ? ` ${objective.unit}` : ''}
                        </div>
                      </div>
                      <div>
                        <div className="text-[9.5px] uppercase text-[var(--ml-text-muted)]">Measured</div>
                        <div className="font-semibold text-[var(--ml-accent-text)]">
                          {fmt(row.measuredValue)}{row.measuredValue !== null && objective.unit !== '—' ? ` ${objective.unit}` : ''}
                        </div>
                      </div>
                      <div>
                        <div className="text-[9.5px] uppercase text-[var(--ml-text-muted)]">Δ Error</div>
                        <div className="text-[var(--ml-text-body)]">
                          {row.delta === null ? '—' : `${row.delta >= 0 ? '+' : ''}${row.delta.toFixed(objective.precision)}`}
                        </div>
                      </div>
                    </div>
                    <p className="pt-0.5 text-[10.5px] leading-snug text-[var(--ml-text-muted)]">
                      {objective.discrepancyNote}
                    </p>
                  </li>
                );
              })}
            </ul>

            <section className="space-y-1.5">
              <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ml-text-muted)]">
                Expected Observations
              </h3>
              {experiment.expectedObservations.map((obs) => (
                <div
                  key={obs.id}
                  className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/50 p-2.5 space-y-1"
                >
                  <div className="font-semibold text-[11.5px] text-[var(--ml-text-primary)]">
                    {obs.title}
                  </div>
                  <p className="text-[11px] leading-snug text-[var(--ml-text-body)]">
                    {obs.expectation}
                  </p>
                  {obs.modelLimitNote && (
                    <p className="text-[10.5px] text-amber-800 dark:text-amber-300">
                      Model note: {obs.modelLimitNote}
                    </p>
                  )}
                </div>
              ))}
            </section>

            <section className="space-y-1.5">
              <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ml-text-muted)]">
                Why Theory &amp; Simulation Differ
              </h3>
              {experiment.analysisNotes.map((note, idx) => (
                <div key={idx} className="text-[11px] leading-snug text-[var(--ml-text-body)]">
                  <strong className="text-[var(--ml-text-primary)]">{note.factor}:</strong>{' '}
                  {note.explanation}
                </div>
              ))}
            </section>
          </div>
        )}

        {/* ── STEP 7: Questions & Conclusion ── */}
        {progress.currentStep === 'conclude' && (
          <div className="space-y-3.5">
            <section className="space-y-2.5">
              <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ml-text-muted)]">
                Conceptual &amp; Analytical Check
              </h3>

              {experiment.questions.map((q, qIdx) => {
                const attempt = progress.questionAttempts[q.id];
                const draftVal =
                  draftAnswers[q.id] !== undefined
                    ? draftAnswers[q.id]
                    : attempt
                    ? String(attempt.answer)
                    : '';
                const evalPreview = attempt
                  ? evaluateExperimentQuestion(q, attempt.answer)
                  : null;

                return (
                  <div
                    key={q.id}
                    className="rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] p-2.5 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono text-[10px] uppercase text-[var(--ml-text-muted)]">
                        Q{qIdx + 1} · {q.category}
                      </span>
                      {attempt && (
                        <span
                          className={`text-[10.5px] font-semibold ${
                            attempt.isCorrect
                              ? 'text-emerald-700 dark:text-emerald-300'
                              : 'text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          {attempt.isCorrect ? 'Correct' : 'Review'}
                        </span>
                      )}
                    </div>
                    <p className="text-[11.5px] font-medium leading-snug text-[var(--ml-text-primary)]">
                      {q.prompt}
                    </p>

                    {q.kind === 'mcq' ? (
                      <div className="space-y-1">
                        {q.options.map((opt, oIdx) => {
                          const selected = String(draftVal) === String(oIdx);
                          return (
                            <label
                              key={oIdx}
                              className={`flex items-start gap-2 rounded-md border px-2 py-1.5 text-[11px] cursor-pointer ${
                                selected
                                  ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)] text-[var(--ml-text-primary)]'
                                  : 'border-[var(--ml-border-subtle)] text-[var(--ml-text-body)] hover:bg-[var(--ml-bg-subtle)]'
                              }`}
                            >
                              <input
                                type="radio"
                                name={`q-${q.id}`}
                                checked={selected}
                                onChange={() =>
                                  setDraftAnswers((prev) => ({
                                    ...prev,
                                    [q.id]: String(oIdx),
                                  }))
                                }
                                className="mt-0.5 accent-[var(--ml-accent)]"
                              />
                              <span>{opt}</span>
                            </label>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          step="any"
                          value={draftVal}
                          onChange={(e) =>
                            setDraftAnswers((prev) => ({
                              ...prev,
                              [q.id]: e.target.value,
                            }))
                          }
                          placeholder={q.hint ?? `Value (${q.unit})`}
                          aria-label={q.prompt}
                          className="ml-input !min-h-[34px] flex-1 !rounded-md !px-2.5 !py-1 !text-xs font-mono"
                        />
                        <span className="font-mono text-[11px] text-[var(--ml-text-muted)]">
                          {q.unit}
                        </span>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => handleCheckQuestion(q)}
                      className="inline-flex min-h-[30px] items-center rounded-md border border-[var(--ml-accent)]/50 bg-[var(--ml-accent-soft)] px-2.5 text-[11px] font-semibold text-[var(--ml-accent-text)] hover:bg-[var(--ml-accent)]/20 cursor-pointer"
                    >
                      Check Answer
                    </button>

                    {evalPreview && (
                      <p
                        className={`rounded-md px-2 py-1.5 text-[11px] leading-snug ${
                          attempt?.isCorrect
                            ? 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                            : 'bg-rose-500/10 text-rose-800 dark:text-rose-200'
                        }`}
                      >
                        {evalPreview.feedback}
                      </p>
                    )}
                  </div>
                );
              })}
            </section>

            {/* Conclusion notes */}
            <section className="space-y-1.5">
              <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ml-text-muted)]">
                Your Conclusion Notes
              </h3>
              <p className="text-[11px] text-[var(--ml-text-muted)]">
                {experiment.conclusionGuidance.summaryPrompt}
              </p>
              <textarea
                rows={4}
                value={progress.conclusionText}
                onChange={(e) => onUpdateConclusion(e.target.value)}
                placeholder={experiment.conclusionGuidance.placeholder}
                aria-label="Experiment conclusion notes"
                className="ml-input w-full !rounded-lg !p-2.5 !text-xs leading-relaxed resize-y"
              />
              <ul className="space-y-1 text-[11px] text-[var(--ml-text-muted)] pt-1">
                {experiment.conclusionGuidance.keyTakeaways.map((tip, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <span className="mt-1.5 h-1 w-1 rounded-full bg-[var(--ml-accent)] shrink-0" aria-hidden="true" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* Complete / Restart controls */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={onMarkComplete}
                className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--ml-accent)] px-4 text-xs font-semibold text-[var(--ml-on-accent)] hover:bg-[var(--ml-accent-hover)] transition-colors cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>
                  {progress.status === 'completed'
                    ? 'Completed (Saved Locally)'
                    : 'Mark Experiment Complete'}
                </span>
              </button>

              {confirmRestart ? (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-2 text-[11px]">
                  <span className="text-amber-900 dark:text-amber-200 font-medium">
                    Reset answers &amp; restart?
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmRestart(false);
                        setDraftAnswers({});
                        onRestart();
                      }}
                      className="rounded bg-amber-600 px-2 py-1 text-[10.5px] font-semibold text-white cursor-pointer"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmRestart(false)}
                      className="rounded border border-[var(--ml-border)] px-2 py-1 text-[10.5px] text-[var(--ml-text-body)] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmRestart(true)}
                  className="inline-flex min-h-[34px] w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--ml-border)] px-3 text-xs font-medium text-[var(--ml-text-body)] hover:bg-[var(--ml-bg-subtle)] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Restart &amp; Repeat Experiment</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Footer Prev / Next */}
      <div className="flex items-center justify-between gap-2 border-t border-[var(--ml-border)] bg-[var(--ml-bg-subtle)]/50 px-3 py-2 shrink-0">
        <button
          type="button"
          onClick={goPrev}
          disabled={currentStepIndex === 0}
          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-2.5 text-xs font-medium text-[var(--ml-text-body)] hover:bg-[var(--ml-bg-subtle)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back</span>
        </button>

        <span className="font-mono text-[10.5px] text-[var(--ml-text-muted)]">
          Attempt #{Math.max(1, progress.attemptCount)}
        </span>

        <button
          type="button"
          onClick={goNext}
          disabled={currentStepIndex === EXPERIMENT_STEPS.length - 1}
          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[var(--ml-accent)] px-3 text-xs font-semibold text-[var(--ml-on-accent)] hover:bg-[var(--ml-accent-hover)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          <span>Next</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
