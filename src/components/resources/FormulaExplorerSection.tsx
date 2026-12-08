import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  FlaskConical,
  RotateCcw,
  Sliders,
} from 'lucide-react';
import { formulaExplorerModels } from '../../content/formulaExplorers';
import {
  openLabTarget,
  openLessonTarget,
  type NavigateFn,
} from '../../content/resourceNavigation';
import { formulaReferenceItems } from '../../content/resources';
import type { FormulaReferenceItem } from '../../types/curriculum';
import { handleRovingTabKeyDown } from '../../utils/a11y';
import { MathFormula, MathText } from '../ui/MathFormula';
import { RelatedResourcesFooter } from './RelatedResourcesFooter';

interface FormulaExplorerSectionProps {
  selectedFormulaId: string;
  onSelectFormula: (id: string) => void;
  onSelectGlossaryTerm: (id: string) => void;
  onNavigate: NavigateFn;
}

export function FormulaExplorerSection({
  selectedFormulaId,
  onSelectFormula,
  onSelectGlossaryTerm,
  onNavigate,
}: FormulaExplorerSectionProps) {
  const formula: FormulaReferenceItem = useMemo(
    () =>
      formulaReferenceItems.find((f) => f.id === selectedFormulaId) ??
      formulaReferenceItems[0],
    [selectedFormulaId]
  );

  const explorerModel = formula.explorerId
    ? formulaExplorerModels[formula.explorerId]
    : undefined;

  const [paramValues, setParamValues] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    if (explorerModel) {
      for (const inp of explorerModel.inputs) {
        initial[inp.id] = inp.defaultValue;
      }
    }
    return initial;
  });

  const [copiedMode, setCopiedMode] = useState<'latex' | 'text' | null>(null);
  const [justReset, setJustReset] = useState(false);
  const copyTimerRef = useRef<number | null>(null);
  const resetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      if (resetTimerRef.current !== null) window.clearTimeout(resetTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!explorerModel) {
      setParamValues({});
      return;
    }
    const defaults: Record<string, number> = {};
    for (const inp of explorerModel.inputs) {
      defaults[inp.id] = inp.defaultValue;
    }
    setParamValues(defaults);
  }, [explorerModel?.id]);

  const computed = useMemo(() => {
    if (!explorerModel) return null;
    const safeValues: Record<string, number> = {};
    for (const inp of explorerModel.inputs) {
      safeValues[inp.id] = paramValues[inp.id] ?? inp.defaultValue;
    }
    return explorerModel.compute(safeValues);
  }, [explorerModel, paramValues]);

  const handleCopy = async (mode: 'latex' | 'text') => {
    const content = mode === 'latex' ? formula.latex : formula.plainText;
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMode(mode);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedMode(null);
        copyTimerRef.current = null;
      }, 1800);
    } catch {
      setCopiedMode(null);
    }
  };

  const resetCalculator = () => {
    if (!explorerModel) return;
    const defaults: Record<string, number> = {};
    for (const inp of explorerModel.inputs) {
      defaults[inp.id] = inp.defaultValue;
    }
    setParamValues(defaults);
    setJustReset(true);
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
    }
    resetTimerRef.current = window.setTimeout(() => {
      setJustReset(false);
      resetTimerRef.current = null;
    }, 1100);
  };

  return (
    <section
      id="formula-explorer-section"
      aria-labelledby="formula-explorer-heading"
      className="mt-14 border-t border-[#d8e1ed] dark:border-[#303945] pt-10"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="ml-kicker flex items-center gap-2">
            <Sliders className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Interactive Formula Explorer</span>
          </div>
          <h2 id="formula-explorer-heading" className="ml-h2 mt-1.5">
            Inspect Derivations, Units &amp; Live Engineering Parameters
          </h2>
          <p className="ml-body-sm mt-1.5 max-w-3xl text-[var(--ml-text-muted)]">
            Select any core equation to examine variable units, physical assumptions, and real-time parameter calculations before launching the matching lesson or laboratory simulation.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="explorer-formula-select" className="sr-only">
            Select formula to explore
          </label>
          <select
            id="explorer-formula-select"
            value={formula.id}
            onChange={(e) => onSelectFormula(e.target.value)}
            className="ml-select w-full lg:w-80 cursor-pointer"
          >
            {formulaReferenceItems.map((item) => (
              <option key={item.id} value={item.id} className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">
                {item.chapterId.replace('dc-', 'Ch ').toUpperCase()} · {item.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Formula Selector Strip */}
      <div className="mt-5 flex flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar pb-1.5 lg:flex-wrap lg:overflow-visible lg:pb-0" role="tablist" aria-label="Core formulas">
        {formulaReferenceItems.map((item) => {
          const active = item.id === formula.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              data-active={active}
              onClick={() => onSelectFormula(item.id)}
              onKeyDown={(e) => handleRovingTabKeyDown(e)}
              className="ml-chip shrink-0"
            >
              {item.title}
            </button>
          );
        })}
      </div>

      {/* Main Explorer Workspace */}
      <div className="ml-card mt-6 rounded-2xl border p-4 sm:p-6 lg:p-8 min-w-0">
        <div key={formula.id} className="ml-tab-panel min-w-0">
        <div className="flex flex-col gap-4 border-b border-[var(--ml-border)] pb-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="ml-kicker">{formula.lessonTarget.label}</span>
              <span className="rounded-md bg-[var(--ml-bg-subtle)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--ml-text-muted)] capitalize">
                {formula.category.replace('-', ' ')}
              </span>
            </div>
            <h3 className="ml-h2 mt-1.5">
              {formula.title}
            </h3>
            <p className="ml-body-sm mt-2 max-w-3xl">
              <MathText text={formula.physicalMeaning} />
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className="sr-only" role="status" aria-live="polite">
              {copiedMode === 'latex'
                ? 'Formula LaTeX copied to clipboard.'
                : copiedMode === 'text'
                  ? 'Formula text copied to clipboard.'
                  : justReset
                    ? 'Calculator parameters reset to default values.'
                    : ''}
            </span>
            <button
              type="button"
              onClick={() => handleCopy('latex')}
              className="ml-btn-secondary !min-h-[40px] !px-3 !text-xs whitespace-nowrap shrink-0"
            >
              {copiedMode === 'latex' ? (
                <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4 text-[var(--ml-text-muted)]" aria-hidden="true" />
              )}
              <span>{copiedMode === 'latex' ? 'Copied LaTeX' : 'Copy LaTeX'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleCopy('text')}
              className="ml-btn-secondary !min-h-[40px] !px-3 !text-xs whitespace-nowrap shrink-0"
            >
              {copiedMode === 'text' ? (
                <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4 text-[var(--ml-text-muted)]" aria-hidden="true" />
              )}
              <span>{copiedMode === 'text' ? 'Copied Text' : 'Copy Text'}</span>
            </button>

            <button
              type="button"
              onClick={() => openLessonTarget(onNavigate, formula.lessonTarget)}
              className="ml-btn-secondary !min-h-[40px] !px-3.5 !text-xs text-[var(--ml-accent-text)] whitespace-nowrap shrink-0"
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              <span>Open Lesson</span>
            </button>

            <button
              type="button"
              onClick={() => openLabTarget(onNavigate, formula.labTarget, formula.id)}
              className="ml-btn-primary min-h-[40px] rounded-xl px-3.5 py-2 text-xs whitespace-nowrap shrink-0"
            >
              <FlaskConical className="h-4 w-4" aria-hidden="true" />
              <span>Open in Laboratory</span>
            </button>
          </div>
        </div>

        {/* Full-Size Equation Stage */}
        <div className="ml-plot mt-6 overflow-x-auto rounded-xl border px-3 sm:px-6 py-4 sm:py-5 text-center min-w-0">
          <MathFormula latex={formula.latex} displayMode className="text-lg sm:text-xl" />
        </div>

        {/* Two-Column Breakdown: Variables/Assumptions vs. Interactive Calculator */}
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-6 min-w-0">
            <div>
              <h4 className="ml-kicker">
                Variable Definitions &amp; Units
              </h4>
              <div className="ml-panel mt-2.5 divide-y divide-[var(--ml-border-subtle)] rounded-xl border">
                {formula.variables.map((v) => (
                  <div
                    key={v.symbol}
                    className="flex flex-wrap items-baseline justify-between gap-2 px-3.5 sm:px-4 py-2.5 text-xs min-w-0"
                  >
                    <div className="flex flex-wrap items-baseline gap-2.5 min-w-0">
                      <MathFormula latex={v.symbol} className="font-semibold text-[var(--ml-text-primary)]" />
                      <span className="text-[var(--ml-text-body)]">{v.meaning}</span>
                    </div>
                    <span className="font-mono text-[11px] text-[var(--ml-accent-text)]">
                      {v.unit || 'dimensionless'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="ml-callout-indigo">
                <h4 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-indigo-text)]">
                  Assumptions &amp; Validity
                </h4>
                <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[var(--ml-text-body)]">
                  {formula.assumptions.map((a) => (
                    <li key={a}>• <MathText text={a} /></li>
                  ))}
                </ul>
              </div>

              <div className="ml-panel rounded-xl border p-4">
                <h4 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  Common Pitfalls
                </h4>
                <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[var(--ml-text-body)]">
                  {formula.commonMistakes.map((m) => (
                    <li key={m}>• <MathText text={m} /></li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="ml-callout-accent text-xs">
              <div className="ml-kicker">Practical Engineering Application</div>
              <p className="mt-1.5 leading-relaxed text-[var(--ml-text-body)]">
                {formula.practicalApplication}
              </p>
            </div>
          </div>

          {/* Right Column: Interactive Parameter Explorer OR Worked Example */}
          <div className="space-y-5 lg:col-span-6 min-w-0">
            {explorerModel && computed ? (
              <div className="ml-panel rounded-xl border p-4 sm:p-5 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h4 className="font-display text-sm font-semibold text-[var(--ml-accent-text)]">
                      Interactive Parameter Calculator
                    </h4>
                    <p className="mt-1 text-xs text-[var(--ml-text-muted)]">{explorerModel.summary}</p>
                  </div>
                  <button
                    type="button"
                    onClick={resetCalculator}
                    className={`ml-btn-secondary !min-h-[36px] !px-2.5 !py-1.5 !text-xs whitespace-nowrap shrink-0 ${
                      justReset
                        ? '!border-emerald-500/55 !bg-emerald-500/12 !text-emerald-700 dark:!text-emerald-300'
                        : ''
                    }`}
                  >
                    {justReset ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Reset</span>
                      </>
                    ) : (
                      <>
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Reset</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Parameter Sliders */}
                <div className="mt-4 space-y-4">
                  {explorerModel.inputs.map((inp) => {
                    const val = paramValues[inp.id] ?? inp.defaultValue;
                    return (
                      <div key={inp.id}>
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <label
                            htmlFor={`exp-input-${inp.id}`}
                            className="font-medium text-[var(--ml-text-secondary)]"
                          >
                            {inp.label} ({inp.symbol})
                          </label>
                          <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
                            {val} {inp.unit}
                          </span>
                        </div>
                        <input
                          id={`exp-input-${inp.id}`}
                          type="range"
                          min={inp.min}
                          max={inp.max}
                          step={inp.step}
                          value={val}
                          onChange={(e) =>
                            setParamValues((prev) => ({
                              ...prev,
                              [inp.id]: Number(e.target.value),
                            }))
                          }
                          className="moged-slider mt-2 w-full"
                        />
                        {inp.description && (
                          <p className="mt-1 text-[11px] text-[var(--ml-text-muted)]">{inp.description}</p>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Computed Outputs */}
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {computed.outputs.map((out) => (
                    <div
                      key={out.label}
                      className={`ml-metric-tile !bg-[var(--ml-bg-surface)] ${
                        out.highlight
                          ? 'border-[var(--ml-accent)] ring-1 ring-[var(--ml-accent)]/25'
                          : ''
                      }`}
                    >
                      <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">
                        {out.label}
                      </div>
                      <div className="mt-1 font-mono text-lg font-semibold text-[var(--ml-text-primary)] tabular-nums">
                        {out.value}{' '}
                        {out.unit && <span className="text-xs text-[var(--ml-accent-text)]">{out.unit}</span>}
                      </div>
                      {out.statusNote && (
                        <div
                          className={`mt-1.5 flex items-center gap-1 text-[11px] font-medium ${
                            out.statusTone === 'danger'
                              ? 'text-rose-600 dark:text-rose-300'
                              : out.statusTone === 'warning'
                                ? 'text-amber-700 dark:text-amber-300'
                                : 'text-emerald-700 dark:text-emerald-300'
                          }`}
                        >
                          {out.statusTone === 'nominal' ? (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          ) : (
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          )}
                          <span>{out.statusNote}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Live Interpretation */}
                <div className="ml-callout-accent mt-4 text-xs leading-relaxed text-[var(--ml-text-body)]">
                  <span className="font-semibold text-[var(--ml-accent-text)]">Engineering Interpretation: </span>
                  {computed.interpretation}
                </div>
              </div>
            ) : (
              <div className="ml-panel rounded-xl border p-5">
                <h4 className="font-display text-sm font-semibold text-[var(--ml-accent-text)]">
                  Worked Numerical Verification
                </h4>
                <div className="mt-2 text-sm font-semibold text-[var(--ml-text-primary)]">
                  {formula.workedExample.title}
                </div>
                <div className="mt-2 text-xs text-[var(--ml-text-muted)]">
                  Given: {formula.workedExample.given.join(' · ')}
                </div>
                <ol className="mt-3 space-y-2 text-xs leading-relaxed text-[var(--ml-text-body)]">
                  {formula.workedExample.steps.map((s, idx) => (
                    <li key={s}>
                      <span className="font-mono text-[var(--ml-accent-text)]">{idx + 1}.</span> <MathText text={s} />
                    </li>
                  ))}
                </ol>
                <div className="mt-3 border-t border-[var(--ml-border)] pt-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  Result: <MathText text={formula.workedExample.finalResult} />
                </div>
              </div>
            )}

            {/* Laboratory Connection Summary */}
            <div className="ml-panel rounded-lg border p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[var(--ml-text-primary)]">
                  Matching Simulation: {formula.labTarget.label}
                </span>
                <button
                  type="button"
                  onClick={() => openLabTarget(onNavigate, formula.labTarget, formula.id)}
                  className="font-medium text-[var(--ml-accent-text)] hover:underline cursor-pointer"
                >
                  Launch →
                </button>
              </div>
              <p className="mt-1 text-[var(--ml-text-muted)]">{formula.labTarget.description}</p>
            </div>
          </div>
        </div>

        <RelatedResourcesFooter
          sourceResourceId={formula.id}
          lessonTarget={formula.lessonTarget}
          labTarget={formula.labTarget}
          related={formula.related}
          onNavigate={onNavigate}
          onSelectFormula={onSelectFormula}
          onSelectGlossaryTerm={onSelectGlossaryTerm}
        />
        </div>
      </div>
    </section>
  );
}
