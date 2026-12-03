import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  FlaskConical,
  GitCompare,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import { MathFormula } from '../../components/ui/MathFormula';
import { ParameterSlider } from '../../components/ui/ParameterSlider';
import { getRelatedResourcesForFormula } from '../../content/resources';
import type { FormulaReferenceItem } from '../../types/curriculum';
import {
  navigateToLabFromResource,
  navigateToLesson,
  navigateToTradeoff,
  type AppNavigateFn,
} from '../../utils/navigation';
import { FORMULA_CALCULATORS } from './formulaCalculators';

interface FormulaExplorerPanelProps {
  formula: FormulaReferenceItem;
  allFormulas: FormulaReferenceItem[];
  onSelectFormula: (id: string) => void;
  onSelectGlossaryTerm: (id: string) => void;
  onNavigate?: AppNavigateFn;
}

export function FormulaExplorerPanel({
  formula,
  allFormulas,
  onSelectFormula,
  onSelectGlossaryTerm,
  onNavigate,
}: FormulaExplorerPanelProps) {
  const [copiedMode, setCopiedMode] = useState<'latex' | 'text' | null>(null);
  const calculator = formula.calculatorId
    ? FORMULA_CALCULATORS[formula.calculatorId]
    : undefined;

  const [inputs, setInputs] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    calculator?.fields.forEach((f) => {
      initial[f.key] = f.defaultValue;
    });
    return initial;
  });

  useEffect(() => {
    if (!calculator) {
      setInputs({});
      return;
    }
    const next: Record<string, number> = {};
    calculator.fields.forEach((f) => {
      next[f.key] = f.defaultValue;
    });
    setInputs(next);
  }, [formula.id, calculator]);

  const calcResult = useMemo(() => {
    if (!calculator) return null;
    const safeInputs: Record<string, number> = {};
    for (const f of calculator.fields) {
      safeInputs[f.key] = inputs[f.key] ?? f.defaultValue;
    }
    return calculator.evaluate(safeInputs);
  }, [calculator, inputs]);

  const related = useMemo(() => getRelatedResourcesForFormula(formula), [formula]);

  const handleCopy = async (mode: 'latex' | 'text') => {
    const content = mode === 'latex' ? formula.latex : formula.plainTextFormula;
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMode(mode);
      setTimeout(() => setCopiedMode((c) => (c === mode ? null : c)), 1800);
    } catch {
      // Clipboard API unavailable in restricted contexts; fail silently
    }
  };

  const resetCalculator = () => {
    if (!calculator) return;
    const next: Record<string, number> = {};
    calculator.fields.forEach((f) => {
      next[f.key] = f.defaultValue;
    });
    setInputs(next);
  };

  return (
    <div className="space-y-6">
      {/* Formula Selector Strip */}
      <div className="rounded-xl border border-slate-800 bg-[#0b1120] p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="moged-support font-medium text-slate-300">
            Choose a Formula ({allFormulas.length} verified equations)
          </span>
          <span className="font-mono text-[14px] text-cyan-400">
            {formula.chapterReferenceLabel}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {allFormulas.map((item) => {
            const active = item.id === formula.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectFormula(item.id)}
                className={`min-h-[38px] rounded-md border px-3 py-1.5 text-[14px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                    : 'border-slate-800 bg-[#070b16] text-slate-300 hover:border-slate-700 hover:text-white'
                }`}
              >
                {item.title}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Explorer Workspace */}
      <div className="rounded-xl border border-slate-800 bg-[#0b1120] p-6 space-y-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 moged-support text-slate-400">
              <span className="font-mono text-cyan-400">{formula.chapterReferenceLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{formula.lessonLabel}</span>
            </div>
            <h2 className="mt-1.5 moged-subsection-title text-white">
              {formula.title}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleCopy('latex')}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-700 bg-[#070b16] px-3 py-1.5 text-[14px] font-medium text-slate-200 hover:border-slate-600 cursor-pointer"
            >
              {copiedMode === 'latex' ? (
                <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4 text-slate-400" aria-hidden="true" />
              )}
              <span>{copiedMode === 'latex' ? 'Copied LaTeX' : 'Copy LaTeX'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleCopy('text')}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-700 bg-[#070b16] px-3 py-1.5 text-[14px] font-medium text-slate-200 hover:border-slate-600 cursor-pointer"
            >
              {copiedMode === 'text' ? (
                <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4 text-slate-400" aria-hidden="true" />
              )}
              <span>{copiedMode === 'text' ? 'Copied Text' : 'Copy Text'}</span>
            </button>
            {onNavigate && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    navigateToLesson(onNavigate, {
                      chapterId: formula.chapterId,
                      topicId: formula.topicId,
                      sectionId: formula.sectionId,
                    })
                  }
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-[14px] font-medium text-slate-100 hover:border-cyan-500/50 cursor-pointer"
                >
                  <BookOpen className="h-4 w-4 text-cyan-400" aria-hidden="true" />
                  <span>Open Lesson</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    navigateToLabFromResource(onNavigate, formula.id, formula.labLaunch)
                  }
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-1.5 text-[14px] font-semibold text-slate-950 hover:bg-cyan-400 cursor-pointer"
                >
                  <FlaskConical className="h-4 w-4" aria-hidden="true" />
                  <span>Open in Laboratory</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Full-size KaTeX Expression */}
        <div className="moged-math-box text-cyan-100">
          <MathFormula latex={formula.latex} displayMode variant="hero" ariaLabel={formula.title} />
        </div>

        {/* Interactive Parameter Calculator */}
        {calculator && calcResult && (
          <div className="rounded-xl border border-cyan-500/30 bg-[#070b16] p-5 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <SlidersHorizontal className="mt-1 h-4 w-4 text-cyan-400 shrink-0" aria-hidden="true" />
                <div>
                  <h3 className="moged-card-title text-white">
                    {calculator.title}
                  </h3>
                  <p className="mt-0.5 moged-support text-slate-400">{calculator.subtitle}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={resetCalculator}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-slate-700 bg-[#0b1120] px-3 py-1.5 text-[14px] text-slate-300 hover:text-white cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset Values</span>
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {calculator.fields.map((field) => {
                const val = inputs[field.key] ?? field.defaultValue;
                const formatted = Number.isInteger(field.step) ? val.toFixed(0) : val.toFixed(2);
                return (
                  <ParameterSlider
                    key={field.key}
                    label={field.label}
                    value={val}
                    displayValue={`${formatted}${field.unit ? ` ${field.unit}` : ''}`}
                    unit={field.unit || undefined}
                    min={field.min}
                    max={field.max}
                    step={field.step}
                    defaultValue={field.defaultValue}
                    compact
                    onChange={(nextVal) =>
                      setInputs((prev) => ({
                        ...prev,
                        [field.key]: nextVal,
                      }))
                    }
                  />
                );
              })}
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {calcResult.metrics.map((metric) => {
                const color =
                  metric.emphasis === 'cyan'
                    ? 'text-cyan-300'
                    : metric.emphasis === 'emerald'
                    ? 'text-emerald-400'
                    : metric.emphasis === 'amber'
                    ? 'text-amber-300'
                    : 'text-white';
                return (
                  <div
                    key={metric.label}
                    className="rounded-lg border border-slate-800 bg-[#0b1120] p-3.5"
                  >
                    <div className="text-[14px] text-slate-400">{metric.label}</div>
                    <div className={`mt-1 font-mono text-lg font-semibold tabular-nums ${color}`}>
                      {metric.value}
                    </div>
                    {metric.note && (
                      <div className="mt-1 text-[13px] text-slate-400">{metric.note}</div>
                    )}
                  </div>
                );
              })}
            </div>

            {calcResult.warning && (
              <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 moged-support text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                <span>{calcResult.warning}</span>
              </div>
            )}

            <p className="moged-body text-slate-300">
              <span className="font-semibold text-cyan-300">What this result means: </span>
              {calcResult.interpretation}
            </p>
          </div>
        )}

        {/* Engineering Meaning & Variables */}
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-[#070b16] p-5 space-y-4">
            <div>
              <h3 className="moged-card-title text-cyan-300">
                Plain-English Meaning
              </h3>
              <p className="mt-2 moged-body text-slate-300">
                {formula.physicalMeaning}
              </p>
            </div>
            <div className="border-t border-slate-800 pt-3">
              <h3 className="moged-control font-semibold text-white">
                Where Engineers Use It
              </h3>
              <p className="mt-1.5 moged-support text-slate-300">
                {formula.practicalApplication}
              </p>
            </div>
            <div className="border-t border-slate-800 pt-3">
              <h3 className="moged-control font-semibold text-white">
                When This Formula Applies
              </h3>
              <ul className="mt-2 space-y-1.5 moged-support text-slate-300">
                {formula.assumptions.map((a) => (
                  <li key={a}>• {a}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#070b16] p-5 space-y-4">
            <div>
              <h3 className="moged-card-title text-cyan-300">
                Symbols &amp; Units
              </h3>
              <div className="mt-3 divide-y divide-slate-800/80 rounded-lg border border-slate-800 bg-[#0b1120]">
                {formula.variables.map((v) => (
                  <div
                    key={v.symbol}
                    className="flex flex-col gap-1 px-4 py-3 text-[15px] sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="min-w-16 font-medium text-cyan-200">
                        <MathFormula latex={v.symbol} />
                      </span>
                      <span className="text-slate-300">{v.meaning}</span>
                    </div>
                    <span className="font-mono text-[13px] text-slate-400 shrink-0">
                      {v.unit}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-slate-800 pt-3">
              <h3 className="moged-control font-semibold text-amber-300">
                Common Mistakes &amp; Study Tips
              </h3>
              <ul className="mt-2 space-y-1.5 moged-support text-slate-300">
                {formula.commonMistakes.map((m) => (
                  <li key={m}>• {m}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Worked Numerical Example */}
        <div className="rounded-xl border border-slate-800 bg-[#070b16] p-5">
          <h3 className="moged-card-title text-white">
            Worked Numerical Example
          </h3>
          <p className="mt-2 moged-body text-slate-200">
            {formula.workedExample.problem}
          </p>
          <ol className="mt-3 space-y-2 moged-support text-slate-300">
            {formula.workedExample.steps.map((step, idx) => (
              <li key={step}>
                <span className="font-mono text-cyan-400">{idx + 1}. </span>
                {step}
              </li>
            ))}
          </ol>
          <div className="mt-3 border-t border-slate-800 pt-2.5 font-mono text-[15px] font-semibold text-emerald-400">
            Answer: {formula.workedExample.result}
          </div>
        </div>

        {/* Related Resources Section */}
        <div className="rounded-xl border border-slate-800 bg-[#070b16] p-5 space-y-4">
          <h3 className="moged-card-title text-white">
            Related Formulas, Terms &amp; Lessons
          </h3>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <div className="text-[14px] font-medium text-slate-400">Related Formulas</div>
              <div className="mt-2 flex flex-wrap gap-2">
                {related.formulas.map((rf) => (
                  <button
                    key={rf.id}
                    type="button"
                    onClick={() => onSelectFormula(rf.id)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-slate-700 bg-[#0b1120] px-3 py-1.5 text-[14px] text-cyan-300 hover:border-cyan-500/60 cursor-pointer"
                  >
                    <span>{rf.title}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[14px] font-medium text-slate-400">Related Glossary Terms</div>
              <div className="mt-2 flex flex-wrap gap-2">
                {related.glossary.map((gt) => (
                  <button
                    key={gt.id}
                    type="button"
                    onClick={() => onSelectGlossaryTerm(gt.id)}
                    className="min-h-[36px] rounded-md border border-slate-700 bg-[#0b1120] px-3 py-1.5 text-[14px] text-slate-200 hover:border-cyan-500/60 hover:text-cyan-200 cursor-pointer"
                  >
                    {gt.term}
                  </button>
                ))}
              </div>
            </div>

            {onNavigate && related.tradeoffs.length > 0 && (
              <div>
                <div className="text-[14px] font-medium text-slate-400">Method Comparisons</div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {related.tradeoffs.map((cmp) => (
                    <button
                      key={cmp.id}
                      type="button"
                      onClick={() => navigateToTradeoff(onNavigate, cmp.id)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-slate-700 bg-[#0b1120] px-3 py-1.5 text-[14px] text-emerald-300 hover:border-emerald-500/50 cursor-pointer"
                    >
                      <GitCompare className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{cmp.title}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {related.external.length > 0 && (
              <div>
                <div className="text-[14px] font-medium text-slate-400">Reference Library</div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {related.external.map((ext) => (
                    <a
                      key={ext.id}
                      href={ext.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-slate-700 bg-[#0b1120] px-3 py-1.5 text-[14px] text-slate-200 hover:border-cyan-500/50 hover:text-cyan-200"
                    >
                      <span>{ext.title}</span>
                      <ExternalLink className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
