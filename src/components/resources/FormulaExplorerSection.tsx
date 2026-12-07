import { useEffect, useMemo, useState } from 'react';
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
      window.setTimeout(() => setCopiedMode(null), 1800);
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
  };

  return (
    <section
      id="formula-explorer-section"
      aria-labelledby="formula-explorer-heading"
      className="mt-14 border-t border-[#d8e1ed] dark:border-[#303945] pt-10"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#066d78] dark:text-[#47d3d5]">
            <Sliders className="h-4 w-4" aria-hidden="true" />
            <span>Interactive Formula Explorer</span>
          </div>
          <h2 id="formula-explorer-heading" className="mt-1 font-display text-2xl font-bold text-[#17243a] dark:text-white">
            Inspect Derivations, Units &amp; Live Engineering Parameters
          </h2>
          <p className="mt-1.5 max-w-3xl text-sm text-[#52647b] dark:text-slate-400">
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
            className="w-full rounded-lg border border-[var(--ml-border-strong)] bg-[var(--ml-bg-subtle)] px-3 py-2 text-sm text-[#17243a] focus:border-[#087f8c] focus:outline-none dark:border-[#3e4856] dark:bg-[#202833] dark:text-[#f1f4f8] dark:focus:border-[#35c6c8] lg:w-80 cursor-pointer"
          >
            {formulaReferenceItems.map((item) => (
              <option key={item.id} value={item.id} className="bg-white text-slate-900 dark:bg-[#1c222b] dark:text-[#f1f4f8]">
                {item.chapterId.replace('dc-', 'Ch ').toUpperCase()} · {item.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Formula Selector Strip */}
      <div className="mt-5 flex flex-wrap gap-1.5" role="tablist" aria-label="Core formulas">
        {formulaReferenceItems.map((item) => {
          const active = item.id === formula.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelectFormula(item.id)}
              className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'border-[#087f8c]/60 bg-[#e3f4f6] text-[#066974] dark:border-[#35c6c8]/55 dark:bg-[#35c6c8]/12 dark:text-[#47d3d5]'
                  : 'ml-card text-[#344763] hover:border-[#087f8c]/40 hover:text-[#17243a] dark:text-[#8793a3] dark:hover:border-[#3e4856] dark:hover:text-[#f1f4f8]'
              }`}
            >
              {item.title}
            </button>
          );
        })}
      </div>

      {/* Main Explorer Workspace */}
      <div className="ml-card mt-6 rounded-xl border p-6 sm:p-8">
        <div className="flex flex-col gap-4 border-b border-[#d8e1ed] pb-6 dark:border-[#303945] lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#52647b] dark:text-slate-400">
              <span className="font-mono text-[#066d78] dark:text-[#47d3d5]">{formula.lessonTarget.label}</span>
              <span aria-hidden="true">·</span>
              <span>{formula.category.replace('-', ' ')}</span>
            </div>
            <h3 className="mt-1.5 font-display text-xl font-bold text-[#17243a] dark:text-white sm:text-2xl">
              {formula.title}
            </h3>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#344763] dark:text-slate-300">
              <MathText text={formula.physicalMeaning} />
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleCopy('latex')}
              className="ml-panel inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium text-[#243652] hover:border-[#087f8c]/50 dark:border-[#3e4856] dark:text-[#e2e8f0] dark:hover:border-[#35c6c8]/55 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedMode === 'latex' ? (
                <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-[#52647b] dark:text-slate-400" aria-hidden="true" />
              )}
              <span>{copiedMode === 'latex' ? 'Copied LaTeX' : 'Copy LaTeX'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleCopy('text')}
              className="ml-panel inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium text-[#243652] hover:border-[#087f8c]/50 dark:border-[#3e4856] dark:text-[#e2e8f0] dark:hover:border-[#35c6c8]/55 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedMode === 'text' ? (
                <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-[#52647b] dark:text-slate-400" aria-hidden="true" />
              )}
              <span>{copiedMode === 'text' ? 'Copied Text' : 'Copy Text'}</span>
            </button>

            <button
              type="button"
              onClick={() => openLessonTarget(onNavigate, formula.lessonTarget)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#c2cfe0] bg-white px-3.5 py-2 text-xs font-medium text-[#066d78] hover:border-[#087f8c] dark:border-[#3e4856] dark:bg-[#202833] dark:text-[#47d3d5] dark:hover:border-[#35c6c8]/60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Open Lesson</span>
            </button>

            <button
              type="button"
              onClick={() => openLabTarget(onNavigate, formula.labTarget, formula.id)}
              className="ml-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Open in Laboratory</span>
            </button>
          </div>
        </div>

        {/* Full-Size Equation Stage */}
        <div className="ml-plot mt-6 overflow-x-auto rounded-xl border px-6 py-5 text-center dark:border-[#303945]">
          <MathFormula latex={formula.latex} displayMode className="text-lg sm:text-xl" />
        </div>

        {/* Two-Column Breakdown: Variables/Assumptions vs. Interactive Calculator */}
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-6">
            <div>
              <h4 className="text-xs font-semibold text-[#066d78] dark:text-[#47d3d5]">
                Variable Definitions &amp; Units
              </h4>
              <div className="ml-panel mt-2.5 divide-y divide-[#d8e1ed] rounded-lg border dark:divide-[#303945]">
                {formula.variables.map((v) => (
                  <div
                    key={v.symbol}
                    className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-2.5 text-xs"
                  >
                    <div className="flex items-baseline gap-2.5">
                      <MathFormula latex={v.symbol} className="font-semibold text-[#17243a] dark:text-white" />
                      <span className="text-[#344763] dark:text-slate-300">{v.meaning}</span>
                    </div>
                    <span className="font-mono text-[11px] text-[#066d78] dark:text-[#47d3d5]">
                      {v.unit || 'dimensionless'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="ml-panel rounded-lg border p-4">
                <h4 className="text-xs font-semibold text-[#17243a] dark:text-white">Assumptions &amp; Validity</h4>
                <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#52647b] dark:text-slate-400">
                  {formula.assumptions.map((a) => (
                    <li key={a}>• <MathText text={a} /></li>
                  ))}
                </ul>
              </div>

              <div className="ml-panel rounded-lg border p-4">
                <h4 className="text-xs font-semibold text-[#17243a] dark:text-white">Common Pitfalls</h4>
                <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#52647b] dark:text-slate-400">
                  {formula.commonMistakes.map((m) => (
                    <li key={m}>• <MathText text={m} /></li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="ml-panel rounded-lg border p-4 text-xs">
              <div className="font-semibold text-[#17243a] dark:text-white">Practical Engineering Application</div>
              <p className="mt-1.5 leading-relaxed text-[#344763] dark:text-slate-300">
                {formula.practicalApplication}
              </p>
            </div>
          </div>

          {/* Right Column: Interactive Parameter Explorer OR Worked Example */}
          <div className="space-y-5 lg:col-span-6">
            {explorerModel && computed ? (
              <div className="ml-panel rounded-xl border border-[#087f8c]/35 p-5 dark:border-[#35c6c8]/35">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h4 className="font-display text-sm font-semibold text-[#066d78] dark:text-[#47d3d5]">
                      Interactive Parameter Calculator
                    </h4>
                    <p className="mt-1 text-xs text-[#52647b] dark:text-slate-400">{explorerModel.summary}</p>
                  </div>
                  <button
                    type="button"
                    onClick={resetCalculator}
                    className="ml-card inline-flex items-center gap-1 rounded-md border border-[#c2cfe0] px-2.5 py-1.5 text-[11px] font-medium text-[#243652] hover:border-[#087f8c] dark:border-[#3e4856] dark:text-[#e2e8f0] dark:hover:border-[#35c6c8]/55 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    <span>Reset</span>
                  </button>
                </div>

                {/* Parameter Sliders */}
                <div className="mt-4 space-y-4">
                  {explorerModel.inputs.map((inp) => {
                    const val = paramValues[inp.id] ?? inp.defaultValue;
                    return (
                      <div key={inp.id}>
                        <div className="flex items-center justify-between text-xs">
                          <label
                            htmlFor={`exp-input-${inp.id}`}
                            className="font-medium text-[#243652] dark:text-slate-200"
                          >
                            {inp.label} ({inp.symbol})
                          </label>
                          <span className="font-mono font-semibold text-[#066d78] dark:text-[#47d3d5] tabular-nums">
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
                          <p className="mt-1 text-[11px] text-[#52647b] dark:text-slate-400">{inp.description}</p>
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
                      className={`ml-card rounded-lg border p-3.5 ${
                        out.highlight
                          ? 'border-[#087f8c]/50 dark:border-[#35c6c8]/45'
                          : ''
                      }`}
                    >
                      <div className="text-[11px] text-[#52647b] dark:text-slate-400">{out.label}</div>
                      <div className="mt-1 font-mono text-lg font-semibold text-[#17243a] dark:text-white tabular-nums">
                        {out.value}{' '}
                        {out.unit && <span className="text-xs text-[#066d78] dark:text-[#47d3d5]">{out.unit}</span>}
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
                            <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                          ) : (
                            <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                          )}
                          <span>{out.statusNote}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Live Interpretation */}
                <div className="ml-plot mt-4 rounded-lg border p-3.5 text-xs leading-relaxed text-[#344763] dark:text-slate-300">
                  <span className="font-semibold text-[#066d78] dark:text-[#47d3d5]">Engineering Interpretation: </span>
                  {computed.interpretation}
                </div>
              </div>
            ) : (
              <div className="ml-panel rounded-xl border p-5">
                <h4 className="font-display text-sm font-semibold text-[#066d78] dark:text-[#47d3d5]">
                  Worked Numerical Verification
                </h4>
                <div className="mt-2 text-sm font-semibold text-[#17243a] dark:text-white">
                  {formula.workedExample.title}
                </div>
                <div className="mt-2 text-xs text-[#52647b] dark:text-slate-400">
                  Given: {formula.workedExample.given.join(' · ')}
                </div>
                <ol className="mt-3 space-y-2 text-xs leading-relaxed text-[#344763] dark:text-slate-300">
                  {formula.workedExample.steps.map((s, idx) => (
                    <li key={s}>
                      <span className="font-mono text-[#066d78] dark:text-[#47d3d5]">{idx + 1}.</span> <MathText text={s} />
                    </li>
                  ))}
                </ol>
                <div className="mt-3 border-t border-[#d8e1ed] dark:border-[#303945] pt-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  Result: <MathText text={formula.workedExample.finalResult} />
                </div>
              </div>
            )}

            {/* Laboratory Connection Summary */}
            <div className="ml-panel rounded-lg border p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[#17243a] dark:text-white">
                  Matching Simulation: {formula.labTarget.label}
                </span>
                <button
                  type="button"
                  onClick={() => openLabTarget(onNavigate, formula.labTarget, formula.id)}
                  className="font-medium text-[#066d78] hover:text-[#087f8c] dark:text-[#47d3d5] dark:hover:text-[#5fe0e2] cursor-pointer"
                >
                  Launch →
                </button>
              </div>
              <p className="mt-1 text-[#52647b] dark:text-slate-400">{formula.labTarget.description}</p>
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
    </section>
  );
}
