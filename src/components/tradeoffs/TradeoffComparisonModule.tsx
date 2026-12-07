import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Info,
  Scale,
  SlidersHorizontal,
} from 'lucide-react';
import {
  buildDefaultConditions,
  computeFourierConvergenceMetrics,
  runSynchronizedComparison,
  type SharedComparisonConditions,
  type SnrSweepPoint,
} from '../../simulation-engine/tradeoffComparison';
import { createDefaultSimulationConfig } from '../../simulation-engine/engine';
import { generateFourierPartialSum, generateSignalSample } from '../../simulation-engine/signals';
import type { EngineeringComparisonModule } from '../../types/tradeoff';
import { useChartTheme } from '../../context/ThemeContext';
import { MathFormula } from '../ui/MathFormula';
import { OscilloscopePlot, type TraceKey } from '../visualizations/OscilloscopePlot';
import { SpectrumPlot } from '../visualizations/SpectrumPlot';

interface TradeoffComparisonModuleProps {
  comparison: EngineeringComparisonModule;
  onOpenInLabHub?: (tradeoffId: string) => void;
}

export function TradeoffComparisonModule({
  comparison,
  onOpenInLabHub,
}: TradeoffComparisonModuleProps) {
  const chartTheme = useChartTheme();
  const ic = comparison.interactiveComparison;

  const resolveMethodColor = (hex: string) => {
    if (chartTheme.mode !== 'light') return hex;
    switch (hex.toLowerCase()) {
      case '#22d3ee':
      case '#06b6d4':
        return '#0284c7';
      case '#34d399':
        return '#059669';
      case '#a78bfa':
        return '#7c3aed';
      case '#f59e0b':
        return '#d97706';
      case '#f472b6':
        return '#db2777';
      case '#60a5fa':
        return '#2563eb';
      default:
        return hex;
    }
  };

  const simulatableMethods = useMemo(
    () => comparison.methods.filter((m) => Boolean(m.simulationPreset)),
    [comparison.methods]
  );

  const [conditions, setConditions] = useState<SharedComparisonConditions>(() =>
    buildDefaultConditions(ic)
  );
  const [selectedMethodIds, setSelectedMethodIds] = useState<string[]>(() =>
    simulatableMethods.map((m) => m.id)
  );
  const [inspectedMethodId, setInspectedMethodId] = useState<string>(
    () => simulatableMethods[0]?.id ?? ''
  );
  const [spectrumCompareMode, setSpectrumCompareMode] = useState<'single' | 'side-by-side'>('single');
  const [hoverSweepPoint, setHoverSweepPoint] = useState<SnrSweepPoint | null>(null);
  const [scenarioSelections, setScenarioSelections] = useState<Record<string, string>>({});
  const [mobileIntroOpen, setMobileIntroOpen] = useState(false);
  const [mobileMethodsOpen, setMobileMethodsOpen] = useState(false);
  const [mobileControlsOpen, setMobileControlsOpen] = useState(false);

  // Reset interactive state whenever switching to a different comparison module
  useEffect(() => {
    setConditions(buildDefaultConditions(ic));
    const simIds = comparison.methods.filter((m) => Boolean(m.simulationPreset)).map((m) => m.id);
    setSelectedMethodIds(simIds);
    setInspectedMethodId(simIds[0] ?? '');
    setHoverSweepPoint(null);
    setMobileIntroOpen(false);
    setMobileMethodsOpen(false);
    setMobileControlsOpen(false);
  }, [comparison.id, ic, comparison.methods]);

  const activeSimMethods = useMemo(() => {
    const filtered = simulatableMethods.filter((m) => selectedMethodIds.includes(m.id));
    return filtered.length > 0 ? filtered : simulatableMethods.slice(0, 1);
  }, [simulatableMethods, selectedMethodIds]);

  const syncReport = useMemo(() => {
    if (!ic.enabled || ic.comparisonType === 'fourier-convergence' || ic.comparisonType === 'analytical-only') {
      return null;
    }
    return runSynchronizedComparison(activeSimMethods, conditions, {
      includeSnrSweep: Boolean(ic.showSnrSweep),
    });
  }, [ic.enabled, ic.comparisonType, ic.showSnrSweep, activeSimMethods, conditions]);

  const fourierAnalysis = useMemo(() => {
    if (!ic.enabled || ic.comparisonType !== 'fourier-convergence') return null;

    const sqMetrics = computeFourierConvergenceMetrics(
      'square',
      conditions.messageFreqHz,
      conditions.harmonicsCount
    );
    const triMetrics = computeFourierConvergenceMetrics(
      'triangle',
      conditions.messageFreqHz,
      conditions.harmonicsCount
    );

    const baseCfg = createDefaultSimulationConfig();
    baseCfg.source.frequencyHz = conditions.messageFreqHz;
    baseCfg.source.harmonicsCount = conditions.harmonicsCount;

    const sampleCount = 240;
    const squareWave: Array<{ tMs: number; exact: number; approx: number }> = [];
    const triangleWave: Array<{ tMs: number; exact: number; approx: number }> = [];

    for (let i = 0; i < sampleCount; i++) {
      const t = i / baseCfg.sampleRateHz;
      const tMs = t * 1000;
      const sqSrc = { ...baseCfg.source, waveform: 'square' as const };
      const triSrc = { ...baseCfg.source, waveform: 'triangle' as const };
      squareWave.push({
        tMs,
        exact: generateSignalSample(t, sqSrc),
        approx: generateFourierPartialSum(t, sqSrc),
      });
      triangleWave.push({
        tMs,
        exact: generateSignalSample(t, triSrc),
        approx: generateFourierPartialSum(t, triSrc),
      });
    }

    return { sqMetrics, triMetrics, squareWave, triangleWave };
  }, [ic.enabled, ic.comparisonType, conditions.messageFreqHz, conditions.harmonicsCount]);

  const inspectedEntry = useMemo(() => {
    if (!syncReport || syncReport.entries.length === 0) return undefined;
    return (
      syncReport.entries.find((e) => e.method.id === inspectedMethodId) ??
      syncReport.entries[0]
    );
  }, [syncReport, inspectedMethodId]);

  const toggleMethod = (id: string) => {
    setSelectedMethodIds((prev) => {
      if (prev.includes(id)) {
        if (prev.length <= 1) return prev;
        const next = prev.filter((item) => item !== id);
        if (inspectedMethodId === id && next[0]) setInspectedMethodId(next[0]);
        return next;
      }
      return [...prev, id];
    });
  };

  const visibleTraces: TraceKey[] = ['message', 'demodulated', 'transmitted'];

  return (
    <div className="min-w-0 space-y-5 sm:space-y-8">
      {/* Header & Introduction */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none p-4 sm:p-8">
        <div className="flex flex-col gap-3 sm:gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-cyan-700 dark:text-cyan-400">
              <Scale className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Engineering Trade-off Analysis</span>
            </div>
            <h2 className="mt-1.5 sm:mt-2 font-display text-[22px] sm:text-[30px] font-bold text-slate-900 dark:text-white leading-tight">
              {comparison.title}
            </h2>
            <p className="mt-1.5 sm:mt-2 text-[15px] sm:text-base text-slate-600 dark:text-slate-300">{comparison.subtitle}</p>
          </div>
          {onOpenInLabHub && (
            <button
              type="button"
              onClick={() => onOpenInLabHub(comparison.id)}
              className="inline-flex min-h-[44px] items-center gap-2 self-start rounded-lg border border-slate-300 bg-slate-50 px-4 py-2 text-sm font-medium text-cyan-700 transition-colors hover:border-cyan-600/60 hover:text-slate-900 dark:border-slate-700 dark:bg-[#070b16] dark:text-cyan-300 dark:hover:border-cyan-500/60 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Open in Trade-off Lab</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Mobile Toggle for Introduction Breakdown (< md) */}
        <button
          type="button"
          onClick={() => setMobileIntroOpen((v) => !v)}
          aria-expanded={mobileIntroOpen}
          className="mt-4 flex md:hidden min-h-[44px] w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-semibold text-cyan-700 dark:border-slate-800 dark:bg-[#070b16] dark:text-cyan-300 cursor-pointer"
        >
          <span>{mobileIntroOpen ? 'Hide Engineering Context' : 'Why This Trade-off Matters (3 Notes)'}</span>
          {mobileIntroOpen ? (
            <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
        </button>

        {/* A. Introduction Breakdown */}
        <div
          className={
            mobileIntroOpen
              ? 'mt-3 grid gap-3 md:grid-cols-3'
              : 'hidden md:grid mt-6 gap-4 md:grid-cols-3'
          }
        >
          <div className="rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800/90 dark:bg-[#070b16] p-3.5 sm:p-5">
            <h3 className="text-xs sm:text-sm font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Competing Alternatives
            </h3>
            <p className="mt-1.5 sm:mt-2 text-[15px] sm:text-base leading-relaxed text-slate-700 dark:text-slate-300">
              {comparison.introduction.overview}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800/90 dark:bg-[#070b16] p-3.5 sm:p-5">
            <h3 className="text-xs sm:text-sm font-semibold uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
              Engineering Problem Solved
            </h3>
            <p className="mt-1.5 sm:mt-2 text-[15px] sm:text-base leading-relaxed text-slate-700 dark:text-slate-300">
              {comparison.introduction.problemSolved}
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800/90 dark:bg-[#070b16] p-3.5 sm:p-5">
            <h3 className="text-xs sm:text-sm font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              Why Choice Matters
            </h3>
            <p className="mt-1.5 sm:mt-2 text-[15px] sm:text-base leading-relaxed text-slate-700 dark:text-slate-300">
              {comparison.introduction.whyEngineersChoose}
            </p>
          </div>
        </div>
      </section>

      {/* B. Technical Comparison Matrix (rendered exclusively for Chapter 2's 4-technique AM comparison) */}
      {comparison.id === 'cmp-ch2-am-family' && (
      <section className="rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none p-4 sm:p-8">
        <h3 className="font-display text-lg sm:text-2xl font-bold text-slate-900 dark:text-white">
          Structured Technical Comparison
        </h3>
        <p className="mt-1.5 text-sm sm:text-base text-slate-600 dark:text-slate-300">
          Direct side-by-side evaluation across relevant physical, spectral, power, and implementation metrics.
        </p>

        <div className="mt-5 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="w-full min-w-[780px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-[#070b16] dark:text-slate-300">
                <th className="px-3.5 py-3.5 font-semibold">Parameter</th>
                <th className="px-3 py-3.5 font-semibold text-slate-500 dark:text-slate-400">Unit / Basis</th>
                {comparison.methods.map((m) => (
                  <th key={m.id} className="px-3 py-3.5 font-semibold text-slate-900 dark:text-white">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: resolveMethodColor(m.color) }}
                        aria-hidden="true"
                      />
                      <span>{m.shortLabel}</span>
                    </span>
                  </th>
                ))}
                <th className="min-w-[190px] px-3.5 py-3.5 font-semibold text-cyan-700 dark:text-cyan-300">
                  Engineering Insight
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white dark:divide-slate-800/80 dark:bg-[#090f1d]">
              {comparison.comparisonParameters.map((row) => (
                <tr key={row.parameter} className="align-top">
                  <td className="px-3.5 py-3.5 font-medium text-slate-900 dark:text-white">{row.parameter}</td>
                  <td className="px-3 py-3.5 font-mono text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    {row.unitOrBasis}
                  </td>
                  {comparison.methods.map((m) => (
                    <td
                      key={m.id}
                      className={`px-3 py-3.5 ${
                        row.isQualitative ? 'text-slate-700 dark:text-slate-200' : 'font-mono text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {row.values[m.id] ?? '—'}
                    </td>
                  ))}
                  <td className="min-w-[190px] px-3.5 py-3.5 leading-relaxed text-slate-600 dark:text-slate-300">
                    {row.engineeringInsight}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {comparison.assumptions.length > 0 && (
          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#070b16] p-4 sm:p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-200">
              <Info className="h-4 w-4 text-cyan-700 dark:text-cyan-400" aria-hidden="true" />
              <span>Explicit Mathematical &amp; System Assumptions</span>
            </div>
            <ul className="mt-2.5 space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
              {comparison.assumptions.map((a) => (
                <li key={a}>• {a}</li>
              ))}
            </ul>
          </div>
        )}
      </section>
      )}

      {/* C, D, E. Advantages, Limitations, Best-Use Conditions & Explicit Trade-offs */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none p-4 sm:border-0 sm:bg-transparent sm:shadow-none sm:dark:bg-transparent sm:p-0 space-y-3 sm:space-y-4">
        <div>
          <h3 className="font-display text-lg sm:text-2xl font-bold text-slate-900 dark:text-white">
            Advantages, Limitations, Best-Use Conditions &amp; Explicit Trade-offs
          </h3>
          <p className="mt-1 text-sm sm:text-base text-slate-600 dark:text-slate-300">
            Every engineering gain carries a physical or architectural cost. Compare what each choice achieves and what it sacrifices.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setMobileMethodsOpen((v) => !v)}
          aria-expanded={mobileMethodsOpen}
          className="flex md:hidden min-h-[44px] w-full items-center justify-between gap-2 rounded-lg border border-slate-300 bg-slate-50 px-4 py-2 text-sm font-semibold text-cyan-700 dark:border-slate-700 dark:bg-[#070b16] dark:text-cyan-300 cursor-pointer"
        >
          <span>
            {mobileMethodsOpen
              ? 'Hide Method Pros, Cons & Formulas'
              : `Compare Method Pros, Cons & Formulas (${comparison.methods.length} schemes)`}
          </span>
          {mobileMethodsOpen ? (
            <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
        </button>

        <div
          className={`${mobileMethodsOpen ? 'grid' : 'hidden md:grid'} gap-4 sm:gap-5 ${
            comparison.methods.length === 2
              ? 'lg:grid-cols-2'
              : comparison.methods.length === 3
              ? 'lg:grid-cols-3'
              : 'md:grid-cols-2'
          }`}
        >
          {comparison.methods.map((method) => (
            <article
              key={method.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50 md:bg-white md:shadow-2xs dark:border-slate-800 dark:bg-[#070b16] dark:md:bg-[#0b1120] dark:md:shadow-none p-4 sm:p-6 min-w-0"
            >
              <div>
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-3.5 w-3.5 rounded-sm shrink-0"
                    style={{ backgroundColor: resolveMethodColor(method.color) }}
                    aria-hidden="true"
                  />
                  <h4 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">{method.name}</h4>
                </div>
                <p className="mt-2.5 text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">{method.summary}</p>

                {method.equationLatex && (
                  <div className="mt-3.5 min-w-0 rounded-lg border border-slate-200 bg-slate-100/80 dark:border-slate-800 dark:bg-[#070b16] px-3.5 py-2.5">
                    <MathFormula latex={method.equationLatex} displayMode />
                  </div>
                )}

                <div className="mt-5 space-y-4 text-sm">
                  <div>
                    <div className="font-semibold text-emerald-700 dark:text-emerald-400">Strengths &amp; Advantages</div>
                    <ul className="mt-1.5 space-y-1.5 text-slate-700 dark:text-slate-300">
                      {method.advantages.map((adv) => (
                        <li key={adv}>+ {adv}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <div className="font-semibold text-amber-700 dark:text-amber-300">
                      Disadvantages &amp; Practical Limitations
                    </div>
                    <ul className="mt-1.5 space-y-1.5 text-slate-700 dark:text-slate-300">
                      {method.disadvantages.map((dis) => (
                        <li key={dis}>− {dis}</li>
                      ))}
                      {method.limitations.map((lim) => (
                        <li key={lim}>! {lim}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              <div className="mt-5 space-y-3.5 border-t border-slate-200 dark:border-slate-800 pt-4 text-sm">
                <div>
                  <div className="font-semibold text-cyan-700 dark:text-cyan-300">Best-Use Conditions</div>
                  <p className="mt-1.5 leading-relaxed text-slate-600 dark:text-slate-300">{method.bestUseCondition}</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#070b16] p-3.5">
                  <div>
                    <div className="font-semibold text-emerald-700 dark:text-emerald-400">What You Gain</div>
                    <ul className="mt-1.5 space-y-1 text-slate-700 dark:text-slate-300">
                      {method.gains.map((g) => (
                        <li key={g}>• {g}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <div className="font-semibold text-rose-700 dark:text-rose-300">What You Sacrifice</div>
                    <ul className="mt-1.5 space-y-1 text-slate-700 dark:text-slate-300">
                      {method.sacrifices.map((s) => (
                        <li key={s}>• {s}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Interactive Synchronized Comparison Simulator */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none p-4 sm:p-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-cyan-700 dark:text-cyan-400">
              <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Interactive Comparison Simulator</span>
            </div>
            <h3 className="mt-1 sm:mt-1.5 font-display text-lg sm:text-2xl font-bold text-slate-900 dark:text-white">
              {ic.enabled
                ? 'Experiment Under Identical Operating Conditions'
                : 'Analytical Relationship Notice'}
            </h3>
          </div>
          {ic.enabled && syncReport && (
            <button
              type="button"
              onClick={() => setConditions(buildDefaultConditions(ic))}
              className="self-start min-h-[44px] rounded-md border border-slate-300 bg-slate-50 px-4 py-2 text-sm font-medium text-slate-700 hover:border-cyan-600/60 hover:text-slate-900 dark:border-slate-700 dark:bg-[#070b16] dark:text-slate-200 dark:hover:border-cyan-500/50 dark:hover:text-white cursor-pointer whitespace-nowrap shrink-0"
            >
              Reset Defaults
            </button>
          )}
        </div>

        {!ic.enabled ? (
          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#070b16] p-4 sm:p-5 text-[15px] sm:text-base leading-relaxed text-slate-700 dark:text-slate-300">
            {ic.nonInteractiveReason}
          </div>
        ) : ic.comparisonType === 'fourier-convergence' && fourierAnalysis ? (
          /* Special Interactive Fourier Convergence Comparison */
          <div className="mt-4 sm:mt-5 space-y-4 sm:space-y-5">
            <p className="text-[15px] sm:text-base leading-relaxed text-slate-600 dark:text-slate-300">{ic.description}</p>

            <div className="grid gap-4 sm:gap-5 rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#070b16] p-4 sm:p-5 sm:grid-cols-2">
              <div>
                <div className="flex justify-between text-sm sm:text-[15px]">
                  <label htmlFor={`harmonics-${comparison.id}`} className="font-medium text-slate-800 dark:text-slate-200">
                    Harmonic Truncation Count (N)
                  </label>
                  <span className="font-mono text-cyan-700 dark:text-cyan-300 tabular-nums">
                    N = {conditions.harmonicsCount}
                  </span>
                </div>
                <input
                  id={`harmonics-${comparison.id}`}
                  type="range"
                  min={1}
                  max={35}
                  step={2}
                  value={conditions.harmonicsCount}
                  onChange={(e) =>
                    setConditions((prev) => ({
                      ...prev,
                      harmonicsCount: Number(e.target.value),
                    }))
                  }
                  className="moged-slider mt-3 w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-sm sm:text-[15px]">
                  <label htmlFor={`freq-${comparison.id}`} className="font-medium text-slate-800 dark:text-slate-200">
                    Fundamental Frequency (fm)
                  </label>
                  <span className="font-mono text-cyan-700 dark:text-cyan-300 tabular-nums">
                    {conditions.messageFreqHz} Hz
                  </span>
                </div>
                <input
                  id={`freq-${comparison.id}`}
                  type="range"
                  min={20}
                  max={100}
                  step={5}
                  value={conditions.messageFreqHz}
                  onChange={(e) =>
                    setConditions((prev) => ({
                      ...prev,
                      messageFreqHz: Number(e.target.value),
                    }))
                  }
                  className="moged-slider mt-3 w-full"
                />
              </div>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              {[
                {
                  title: 'Square Wave (Jump Discontinuity · 1/n Roll-off)',
                  metrics: fourierAnalysis.sqMetrics,
                  samples: fourierAnalysis.squareWave,
                  accent: chartTheme.tracePrimary,
                },
                {
                  title: 'Triangle Wave (Continuous Slope · 1/n² Roll-off)',
                  metrics: fourierAnalysis.triMetrics,
                  samples: fourierAnalysis.triangleWave,
                  accent: chartTheme.traceMessage,
                },
              ].map((panel) => {
                const w = 440;
                const h = 180;
                const pad = 18;
                const toX = (idx: number) =>
                  pad + (idx / Math.max(1, panel.samples.length - 1)) * (w - pad * 2);
                const toY = (v: number) => h / 2 - (v / 1.35) * (h / 2 - pad);
                const exactPath = panel.samples
                  .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(idx).toFixed(1)} ${toY(p.exact).toFixed(1)}`)
                  .join(' ');
                const approxPath = panel.samples
                  .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(idx).toFixed(1)} ${toY(p.approx).toFixed(1)}`)
                  .join(' ');

                return (
                  <div
                    key={panel.title}
                    className="rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#070b16] p-3.5 sm:p-5 min-w-0"
                  >
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">{panel.title}</div>
                    <svg
                      viewBox={`0 0 ${w} ${h}`}
                      className="mt-2.5 sm:mt-3 h-40 sm:h-48 w-full rounded border border-slate-200 dark:border-slate-800/80"
                      style={{ backgroundColor: chartTheme.plotBg }}
                      role="img"
                      aria-label={panel.title}
                    >
                      <line
                        x1={pad}
                        y1={h / 2}
                        x2={w - pad}
                        y2={h / 2}
                        stroke={chartTheme.axis}
                      />
                      <path
                        d={exactPath}
                        fill="none"
                        stroke={chartTheme.tick}
                        strokeOpacity={0.65}
                        strokeWidth="1.25"
                        strokeDasharray="4 3"
                      />
                      <path d={approxPath} fill="none" stroke={panel.accent} strokeWidth="2.2" />
                    </svg>

                    <div className="mt-3 grid grid-cols-1 min-[360px]:grid-cols-3 gap-2 sm:gap-2.5 text-sm">
                      <div className="rounded border border-slate-200 bg-white dark:border-transparent dark:bg-[#0b1120] p-2.5 sm:p-3 min-w-0">
                        <div className="text-xs text-slate-500 dark:text-slate-400">RMS Error</div>
                        <div className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                          {panel.metrics.rmsErrorV.toFixed(4)} V
                        </div>
                      </div>
                      <div className="rounded border border-slate-200 bg-white dark:border-transparent dark:bg-[#0b1120] p-2.5 sm:p-3 min-w-0">
                        <div className="text-xs text-slate-500 dark:text-slate-400">Power</div>
                        <div className="mt-0.5 font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                          {panel.metrics.powerCapturedPct.toFixed(2)}%
                        </div>
                      </div>
                      <div className="rounded border border-slate-200 bg-white dark:border-transparent dark:bg-[#0b1120] p-2.5 sm:p-3 min-w-0">
                        <div className="text-xs text-slate-500 dark:text-slate-400">Overshoot</div>
                        <div className="mt-0.5 font-mono font-semibold text-amber-700 dark:text-amber-300 tabular-nums">
                          {panel.metrics.peakOvershootPct.toFixed(1)}%
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : syncReport ? (
          /* Synchronized Multi-Method DSP Comparison Simulator */
          <div className="mt-4 sm:mt-5 space-y-4 sm:space-y-6">
            <p className="text-[15px] sm:text-base leading-relaxed text-slate-600 dark:text-slate-300">{ic.description}</p>

            {/* Method Toggles + Operating Condition Controls */}
            <div className="rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#070b16] p-3.5 sm:p-5 space-y-3.5 sm:space-y-5">
              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    Active Methods in Synchronized Run
                  </div>
                  <div className="mt-2 flex items-center gap-2 overflow-x-auto no-scrollbar max-w-full pb-1 sm:flex-wrap sm:pb-0">
                    {comparison.methods.map((method) => {
                      if (!method.simulationPreset) {
                        return (
                          <span
                            key={method.id}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-2 text-xs sm:text-sm text-slate-500 dark:border-slate-800 dark:bg-[#0b1120] dark:text-slate-400 whitespace-nowrap shrink-0"
                            title="Analyzed theoretically in table above"
                          >
                            {method.shortLabel} (Analytical)
                          </span>
                        );
                      }
                      const active = activeSimMethods.some((m) => m.id === method.id);
                      return (
                        <button
                          key={method.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => toggleMethod(method.id)}
                          className={`inline-flex min-h-[44px] items-center gap-2 rounded-md border px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            active
                              ? 'border-cyan-600/60 bg-cyan-50 text-cyan-900 dark:border-cyan-500/60 dark:bg-cyan-500/10 dark:text-white'
                              : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900 dark:border-slate-800 dark:bg-[#0b1120] dark:text-slate-400 dark:hover:text-slate-200'
                          }`}
                        >
                          <span
                            className="h-2.5 w-2.5 rounded-sm shrink-0"
                            style={{ backgroundColor: resolveMethodColor(method.color) }}
                            aria-hidden="true"
                          />
                          <span>{method.shortLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="inline-flex min-h-[44px] items-center gap-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={conditions.awgnEnabled}
                    onChange={(e) =>
                      setConditions((prev) => ({ ...prev, awgnEnabled: e.target.checked }))
                    }
                    className="h-4 w-4 rounded border-slate-300 dark:border-slate-700 accent-cyan-600 dark:accent-cyan-400"
                  />
                  <span>Enable Channel AWGN</span>
                </label>
              </div>

              {/* Mobile Collapsible Controls Button (< lg) */}
              <button
                type="button"
                onClick={() => setMobileControlsOpen((v) => !v)}
                aria-expanded={mobileControlsOpen}
                className="flex lg:hidden min-h-[44px] w-full items-center justify-between gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-cyan-700 dark:border-slate-700/90 dark:bg-[#0b1120] dark:text-cyan-300 cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{mobileControlsOpen ? 'Hide Parameter Sliders' : 'Adjust Operating Parameters & SNR'}</span>
                </span>
                {mobileControlsOpen ? (
                  <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
              </button>

              {/* Dynamic Operating Sliders */}
              <div
                className={
                  mobileControlsOpen
                    ? 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3'
                    : 'hidden lg:grid gap-5 sm:grid-cols-2 lg:grid-cols-3'
                }
              >
                {ic.controls.includes('amModulationIndex') && (
                  <div>
                    <div className="flex justify-between text-sm sm:text-[15px]">
                      <label htmlFor={`cmp-mu-${comparison.id}`} className="font-medium text-slate-800 dark:text-slate-200">
                        AM Modulation Index (μ)
                      </label>
                      <span
                        className={`font-mono tabular-nums ${
                          conditions.amModulationIndex > 1 ? 'text-amber-700 dark:text-amber-300' : 'text-cyan-700 dark:text-cyan-300'
                        }`}
                      >
                        {conditions.amModulationIndex.toFixed(2)}
                        {conditions.amModulationIndex > 1 ? ' (Over-mod!)' : ''}
                      </span>
                    </div>
                    <input
                      id={`cmp-mu-${comparison.id}`}
                      type="range"
                      min={0.2}
                      max={1.6}
                      step={0.05}
                      value={conditions.amModulationIndex}
                      onChange={(e) =>
                        setConditions((prev) => ({
                          ...prev,
                          amModulationIndex: Number(e.target.value),
                        }))
                      }
                      className="moged-slider mt-2.5 w-full"
                    />
                  </div>
                )}

                {ic.controls.includes('fmBeta') && (
                  <div>
                    <div className="flex justify-between text-sm sm:text-[15px]">
                      <label htmlFor={`cmp-beta-${comparison.id}`} className="font-medium text-slate-800 dark:text-slate-200">
                        FM Modulation Index (β)
                      </label>
                      <span className="font-mono text-cyan-700 dark:text-cyan-300 tabular-nums">
                        {conditions.fmBeta.toFixed(2)}
                      </span>
                    </div>
                    <input
                      id={`cmp-beta-${comparison.id}`}
                      type="range"
                      min={0.3}
                      max={6.0}
                      step={0.1}
                      value={conditions.fmBeta}
                      onChange={(e) =>
                        setConditions((prev) => ({ ...prev, fmBeta: Number(e.target.value) }))
                      }
                      className="moged-slider mt-2.5 w-full"
                    />
                  </div>
                )}

                {ic.controls.includes('pmDeviationRad') && (
                  <div>
                    <div className="flex justify-between text-sm sm:text-[15px]">
                      <label htmlFor={`cmp-pm-${comparison.id}`} className="font-medium text-slate-800 dark:text-slate-200">
                        PM Phase Deviation (Δθ)
                      </label>
                      <span className="font-mono text-cyan-700 dark:text-cyan-300 tabular-nums">
                        {conditions.pmDeviationRad.toFixed(2)} rad
                      </span>
                    </div>
                    <input
                      id={`cmp-pm-${comparison.id}`}
                      type="range"
                      min={0.3}
                      max={4.5}
                      step={0.1}
                      value={conditions.pmDeviationRad}
                      onChange={(e) =>
                        setConditions((prev) => ({
                          ...prev,
                          pmDeviationRad: Number(e.target.value),
                        }))
                      }
                      className="moged-slider mt-2.5 w-full"
                    />
                  </div>
                )}

                {ic.controls.includes('loPhaseErrorDeg') && (
                  <div>
                    <div className="flex justify-between text-sm sm:text-[15px]">
                      <label htmlFor={`cmp-lo-${comparison.id}`} className="font-medium text-slate-800 dark:text-slate-200">
                        LO Phase Error (Δφ)
                      </label>
                      <span
                        className={`font-mono tabular-nums ${
                          conditions.loPhaseErrorDeg >= 70 ? 'text-amber-700 dark:text-amber-300' : 'text-cyan-700 dark:text-cyan-300'
                        }`}
                      >
                        {conditions.loPhaseErrorDeg}° (cos={Math.cos((conditions.loPhaseErrorDeg * Math.PI) / 180).toFixed(2)})
                      </span>
                    </div>
                    <input
                      id={`cmp-lo-${comparison.id}`}
                      type="range"
                      min={0}
                      max={90}
                      step={5}
                      value={conditions.loPhaseErrorDeg}
                      onChange={(e) =>
                        setConditions((prev) => ({
                          ...prev,
                          loPhaseErrorDeg: Number(e.target.value),
                        }))
                      }
                      className="moged-slider mt-2.5 w-full"
                    />
                  </div>
                )}

                {ic.controls.includes('messageFreqHz') && (
                  <div>
                    <div className="flex justify-between text-sm sm:text-[15px]">
                      <label htmlFor={`cmp-fm-${comparison.id}`} className="font-medium text-slate-800 dark:text-slate-200">
                        Message Frequency (fm)
                      </label>
                      <span className="font-mono text-cyan-700 dark:text-cyan-300 tabular-nums">
                        {conditions.messageFreqHz} Hz
                      </span>
                    </div>
                    <input
                      id={`cmp-fm-${comparison.id}`}
                      type="range"
                      min={20}
                      max={100}
                      step={5}
                      value={conditions.messageFreqHz}
                      onChange={(e) =>
                        setConditions((prev) => ({
                          ...prev,
                          messageFreqHz: Number(e.target.value),
                        }))
                      }
                      className="moged-slider mt-2.5 w-full"
                    />
                  </div>
                )}

                {ic.controls.includes('snrDb') && (
                  <div>
                    <div className="flex justify-between text-sm sm:text-[15px]">
                      <label htmlFor={`cmp-snr-${comparison.id}`} className="font-medium text-slate-800 dark:text-slate-200">
                        Channel RF SNR (γ)
                      </label>
                      <span className="font-mono text-cyan-700 dark:text-cyan-300 tabular-nums">
                        {conditions.awgnEnabled ? `${conditions.snrDb} dB` : 'Noise Off'}
                      </span>
                    </div>
                    <input
                      id={`cmp-snr-${comparison.id}`}
                      type="range"
                      min={2}
                      max={28}
                      step={1}
                      disabled={!conditions.awgnEnabled}
                      value={conditions.snrDb}
                      onChange={(e) =>
                        setConditions((prev) => ({ ...prev, snrDb: Number(e.target.value) }))
                      }
                      className="moged-slider mt-2.5 w-full disabled:opacity-40"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Synchronized Numerical Performance Table */}
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
              <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-[#070b16] dark:text-slate-300 whitespace-nowrap">
                    <th className="px-4 py-3.5 font-semibold">Method</th>
                    <th className="px-4 py-3.5 font-semibold">Theoretical BW</th>
                    <th className="px-4 py-3.5 font-semibold">Simulated BW</th>
                    <th className="px-4 py-3.5 font-semibold">Power Eff. (η)</th>
                    <th className="px-4 py-3.5 font-semibold">Tx Power</th>
                    <th className="px-4 py-3.5 font-semibold">Pre-Det SNR</th>
                    <th className="px-4 py-3.5 font-semibold">Post-Det SNR</th>
                    <th className="px-4 py-3.5 font-semibold text-emerald-700 dark:text-emerald-400">Output SINAD</th>
                    <th className="px-4 py-3.5 font-semibold text-cyan-700 dark:text-cyan-300">Theory FoM</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white dark:divide-slate-800/80 dark:bg-[#090f1d]">
                  {syncReport.entries.map((entry) => {
                    const m = entry.result.measurements;
                    return (
                      <tr key={entry.method.id} className="whitespace-nowrap">
                        <td className="px-4 py-3.5 font-medium text-slate-900 dark:text-white">
                          <span className="inline-flex items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 rounded-sm shrink-0"
                              style={{ backgroundColor: resolveMethodColor(entry.method.color) }}
                              aria-hidden="true"
                            />
                            <span>{entry.method.shortLabel}</span>
                          </span>
                        </td>
                        <td className="px-4 py-3.5 font-mono tabular-nums text-slate-700 dark:text-slate-200">
                          {entry.theoreticalBandwidthHz.toFixed(0)} Hz
                        </td>
                        <td className="px-4 py-3.5 font-mono tabular-nums text-cyan-700 dark:text-cyan-300">
                          {m.carsonBandwidthHz.toFixed(0)} Hz
                        </td>
                        <td className="px-4 py-3.5 font-mono tabular-nums text-slate-700 dark:text-slate-200">
                          {entry.theoreticalEfficiencyPct !== null
                            ? `${entry.theoreticalEfficiencyPct.toFixed(1)}%`
                            : 'N/A'}
                        </td>
                        <td className="px-4 py-3.5 font-mono tabular-nums text-slate-700 dark:text-slate-200">
                          {m.txPowerW.toFixed(3)} W
                        </td>
                        <td className="px-4 py-3.5 font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          {conditions.awgnEnabled ? `${m.preDetectionSnrDb.toFixed(1)} dB` : '∞'}
                        </td>
                        <td className="px-4 py-3.5 font-mono tabular-nums text-slate-700 dark:text-slate-200">
                          {conditions.awgnEnabled ? `${m.postDetectionSnrDb.toFixed(1)} dB` : '∞'}
                        </td>
                        <td className="px-4 py-3.5 font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                          {m.outputSinadDb.toFixed(1)} dB
                        </td>
                        <td className="px-4 py-3.5 font-mono tabular-nums text-cyan-700 dark:text-cyan-300">
                          {entry.theoreticalFomLinear !== null
                            ? entry.theoreticalFomLinear.toFixed(2)
                            : 'Below / Nonlinear'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              {syncReport.sharedAssumptions.map((line) => (
                <span key={line}>• {line}</span>
              ))}
            </div>

            {/* Visual Charts: Bandwidth vs Output SINAD + Optional Channel SNR Sweep Curve */}
            <div
              className={`grid gap-5 ${
                syncReport.snrSweep.length > 0 ? 'lg:grid-cols-2' : 'grid-cols-1'
              }`}
            >
              {/* Bar comparison: Bandwidth vs Output SINAD */}
              <div className="rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#070b16] p-4 sm:p-5 min-w-0">
                <div className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
                  Bandwidth vs. Output SINAD Trade-off (Live Operating Point)
                </div>
                <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                  Compare spectral occupancy (Hz) against demodulated fidelity (SINAD dB) under identical channel power.
                </p>

                <div className="mt-4 space-y-3.5">
                  {syncReport.entries.map((entry) => {
                    const maxBw = Math.max(
                      1,
                      ...syncReport.entries.map((e) => e.result.measurements.carsonBandwidthHz)
                    );
                    const sinad = entry.result.measurements.outputSinadDb;
                    const bw = entry.result.measurements.carsonBandwidthHz;
                    const bwPct = Math.max(6, (bw / maxBw) * 100);
                    const sinadPct = Math.max(4, Math.min(100, ((sinad + 5) / 45) * 100));

                    return (
                      <div key={entry.method.id} className="space-y-1.5 text-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2 font-medium text-slate-800 dark:text-slate-200">
                          <span>{entry.method.shortLabel}</span>
                          <span className="font-mono text-xs sm:text-sm text-slate-600 dark:text-slate-300 tabular-nums">
                            BW {bw.toFixed(0)} Hz · SINAD {sinad.toFixed(1)} dB
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2.5">
                          <div className="h-2.5 overflow-hidden rounded bg-slate-200 dark:bg-slate-900" title={`Bandwidth: ${bw.toFixed(0)} Hz`}>
                            <div
                              className="h-full rounded transition-all"
                              style={{
                                width: `${bwPct}%`,
                                backgroundColor: resolveMethodColor(entry.method.color),
                                opacity: chartTheme.mode === 'light' ? 0.9 : 0.75,
                              }}
                            />
                          </div>
                          <div className="h-2.5 overflow-hidden rounded bg-slate-200 dark:bg-slate-900" title={`SINAD: ${sinad.toFixed(1)} dB`}>
                            <div
                              className="h-full rounded bg-emerald-600 dark:bg-emerald-400 transition-all"
                              style={{ width: `${sinadPct}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-4 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                  <span>Left bar: Occupied Bandwidth (Hz)</span>
                  <span className="text-emerald-700 dark:text-emerald-400">Right bar: Output SINAD (dB)</span>
                </div>
              </div>

              {/* Channel SNR Sweep SVG Plot */}
              {syncReport.snrSweep.length > 0 && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#070b16] p-4 sm:p-5 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
                        Channel SNR (2–26 dB) vs. Output SINAD Curve
                      </div>
                      <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                        Hover across SNR points to observe FM threshold effect vs. linear AM/DSB-SC/SSB slopes.
                      </p>
                    </div>
                  </div>

                  {(() => {
                    const w = 540;
                    const h = 230;
                    const padL = 48;
                    const padR = 16;
                    const padT = 18;
                    const padB = 34;
                    const plotW = w - padL - padR;
                    const plotH = h - padT - padB;
                    const minSnr = 2;
                    const maxSnr = 26;
                    const minOut = -5;
                    const maxOut = 42;

                    const toX = (snr: number) =>
                      padL + ((snr - minSnr) / (maxSnr - minSnr)) * plotW;
                    const toY = (val: number) => {
                      const c = Math.max(minOut, Math.min(maxOut, val));
                      return padT + ((maxOut - c) / (maxOut - minOut)) * plotH;
                    };

                    return (
                      <div className="relative mt-3">
                        <svg
                          viewBox={`0 0 ${w} ${h}`}
                          className="h-48 sm:h-60 w-full cursor-crosshair rounded border border-slate-200 dark:border-slate-800"
                          style={{ backgroundColor: chartTheme.plotBg }}
                          onMouseMove={(e) => {
                            const rect = e.currentTarget.getBoundingClientRect();
                            const relX = ((e.clientX - rect.left) / rect.width) * w;
                            const targetSnr =
                              minSnr + ((relX - padL) / plotW) * (maxSnr - minSnr);
                            const nearest = syncReport.snrSweep.reduce((best, curr) =>
                              Math.abs(curr.channelSnrDb - targetSnr) <
                              Math.abs(best.channelSnrDb - targetSnr)
                                ? curr
                                : best
                            );
                            setHoverSweepPoint(nearest);
                          }}
                          onMouseLeave={() => setHoverSweepPoint(null)}
                          role="img"
                          aria-label="Channel SNR versus Output SINAD comparison curve"
                        >
                          {[0, 10, 20, 30, 40].map((yVal) => (
                            <g key={yVal}>
                              <line
                                x1={padL}
                                y1={toY(yVal)}
                                x2={padL + plotW}
                                y2={toY(yVal)}
                                stroke={chartTheme.gridStrong}
                              />
                              <text
                                x={padL - 8}
                                y={toY(yVal) + 4}
                                textAnchor="end"
                                fill={chartTheme.tick}
                                fontSize="11.5"
                                fontFamily="IBM Plex Mono, monospace"
                              >
                                {yVal}
                              </text>
                            </g>
                          ))}

                          {syncReport.snrSweep.map((pt) => (
                            <g key={pt.channelSnrDb}>
                              <line
                                x1={toX(pt.channelSnrDb)}
                                y1={padT}
                                x2={toX(pt.channelSnrDb)}
                                y2={padT + plotH}
                                stroke={chartTheme.grid}
                              />
                              <text
                                x={toX(pt.channelSnrDb)}
                                y={h - 10}
                                textAnchor="middle"
                                fill={chartTheme.tick}
                                fontSize="11.5"
                                fontFamily="IBM Plex Mono, monospace"
                              >
                                {pt.channelSnrDb}dB
                              </text>
                            </g>
                          ))}

                          {activeSimMethods.map((method) => {
                            const strokeColor = resolveMethodColor(method.color);
                            const d = syncReport.snrSweep
                              .map((pt, idx) => {
                                const val =
                                  pt.metricsByMethodId[method.id]?.outputSinadDb ?? 0;
                                return `${idx === 0 ? 'M' : 'L'} ${toX(pt.channelSnrDb).toFixed(1)} ${toY(val).toFixed(1)}`;
                              })
                              .join(' ');
                            return (
                              <g key={method.id}>
                                <path
                                  d={d}
                                  fill="none"
                                  stroke={strokeColor}
                                  strokeWidth="2.2"
                                />
                                {syncReport.snrSweep.map((pt) => {
                                  const val =
                                    pt.metricsByMethodId[method.id]?.outputSinadDb ?? 0;
                                  return (
                                    <circle
                                      key={pt.channelSnrDb}
                                      cx={toX(pt.channelSnrDb)}
                                      cy={toY(val)}
                                      r="3"
                                      fill={strokeColor}
                                    />
                                  );
                                })}
                              </g>
                            );
                          })}

                          {hoverSweepPoint && (
                            <line
                              x1={toX(hoverSweepPoint.channelSnrDb)}
                              y1={padT}
                              x2={toX(hoverSweepPoint.channelSnrDb)}
                              y2={padT + plotH}
                              stroke={chartTheme.crosshair}
                              strokeWidth="1.2"
                            />
                          )}
                        </svg>

                        {hoverSweepPoint && (
                          <div className="pointer-events-none absolute top-2 right-3 max-w-[calc(100%-1.5rem)] rounded-md border border-slate-200 bg-white/95 px-3 py-2 font-mono text-xs sm:text-sm text-slate-800 shadow-lg dark:border-slate-700/90 dark:bg-[#0b1120]/95 dark:text-slate-200">
                            <div className="text-slate-500 dark:text-slate-400">
                              Channel SNR = {hoverSweepPoint.channelSnrDb} dB
                            </div>
                            {activeSimMethods.map((m) => (
                              <div key={m.id} className="flex items-center justify-between gap-4">
                                <span className="inline-flex items-center gap-1.5 text-slate-900 dark:text-slate-100">
                                  <span
                                    className="h-2 w-2 rounded-xs shrink-0"
                                    style={{ backgroundColor: resolveMethodColor(m.color) }}
                                    aria-hidden="true"
                                  />
                                  <span>{m.shortLabel}</span>
                                </span>
                                <span className="tabular-nums">
                                  {(
                                    hoverSweepPoint.metricsByMethodId[m.id]?.outputSinadDb ?? 0
                                  ).toFixed(1)}{' '}
                                  dB
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  <div className="mt-3 flex flex-wrap gap-4 text-xs sm:text-sm">
                    {activeSimMethods.map((m) => (
                      <span key={m.id} className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                        <span
                          className="h-2.5 w-2.5 rounded-sm"
                          style={{ backgroundColor: resolveMethodColor(m.color) }}
                          aria-hidden="true"
                        />
                        <span>{m.shortLabel}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Waveform & Spectrum Visual Verification */}
            <div className="space-y-4 rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#070b16] p-4 sm:p-5">
              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-3">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full pb-1 sm:flex-wrap sm:pb-0" role="tablist" aria-label="Select method to inspect waveform">
                  {syncReport.entries.map((entry) => {
                    const active = inspectedEntry?.method.id === entry.method.id;
                    return (
                      <button
                        key={entry.method.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setInspectedMethodId(entry.method.id)}
                        className={`min-h-[44px] rounded-md px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-cyan-50 text-cyan-800 border border-cyan-600/40 dark:border-transparent dark:bg-slate-800 dark:text-cyan-300'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                        }`}
                      >
                        Inspect {entry.method.shortLabel}
                      </button>
                    );
                  })}
                </div>

                {syncReport.entries.length >= 2 && (
                  <div className="inline-flex max-w-full overflow-x-auto no-scrollbar rounded-md border border-slate-200 bg-slate-100 p-1 text-xs sm:text-sm dark:border-transparent dark:bg-slate-900 self-start">
                    <button
                      type="button"
                      onClick={() => setSpectrumCompareMode('single')}
                      className={`min-h-[44px] sm:min-h-[38px] rounded px-3 py-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                        spectrumCompareMode === 'single'
                          ? 'bg-white text-cyan-800 shadow-2xs dark:bg-slate-800 dark:text-cyan-300 dark:shadow-none font-medium'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                      }`}
                    >
                      Time + FFT
                    </button>
                    <button
                      type="button"
                      onClick={() => setSpectrumCompareMode('side-by-side')}
                      className={`min-h-[44px] sm:min-h-[38px] rounded px-3 py-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                        spectrumCompareMode === 'side-by-side'
                          ? 'bg-white text-cyan-800 shadow-2xs dark:bg-slate-800 dark:text-cyan-300 dark:shadow-none font-medium'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                      }`}
                    >
                      Side-by-Side Spectra
                    </button>
                  </div>
                )}
              </div>

              {spectrumCompareMode === 'single' && inspectedEntry ? (
                <div className="grid gap-4 sm:gap-5 lg:grid-cols-2">
                  <div>
                    <div className="mb-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                      Oscilloscope ({inspectedEntry.method.shortLabel}): Message (green), Tx s(t) (cyan), Demodulated (amber)
                    </div>
                    <OscilloscopePlot
                      samples={inspectedEntry.result.samples}
                      visibleTraces={visibleTraces}
                      heightClass="h-52 sm:h-64"
                    />
                  </div>
                  <div>
                    <div className="mb-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                      FFT Spectrum ({inspectedEntry.method.shortLabel}) · Occupied BW{' '}
                      {inspectedEntry.result.measurements.carsonBandwidthHz.toFixed(0)} Hz
                    </div>
                    <SpectrumPlot
                      spectrum={inspectedEntry.result.spectrum}
                      carrierFreqHz={inspectedEntry.config.txRx.carrierFrequencyHz}
                      carsonBandwidthHz={inspectedEntry.result.measurements.carsonBandwidthHz}
                      bandwidthStartHz={inspectedEntry.result.measurements.bandwidthStartHz}
                      bandwidthEndHz={inspectedEntry.result.measurements.bandwidthEndHz}
                      heightClass="h-52 sm:h-64"
                    />
                  </div>
                </div>
              ) : (
                <div className="grid gap-4 sm:gap-5 md:grid-cols-2">
                  {syncReport.entries.slice(0, 2).map((entry) => (
                    <div key={entry.method.id}>
                      <div className="mb-2 flex items-center justify-between text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                        <span className="font-semibold">{entry.method.name}</span>
                        <span className="font-mono text-cyan-700 dark:text-cyan-300 tabular-nums">
                          BW {entry.result.measurements.carsonBandwidthHz.toFixed(0)} Hz
                        </span>
                      </div>
                      <SpectrumPlot
                        spectrum={entry.result.spectrum}
                        carrierFreqHz={entry.config.txRx.carrierFrequencyHz}
                        carsonBandwidthHz={entry.result.measurements.carsonBandwidthHz}
                        bandwidthStartHz={entry.result.measurements.bandwidthStartHz}
                        bandwidthEndHz={entry.result.measurements.bandwidthEndHz}
                        heightClass="h-48 sm:h-60"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </section>

      {/* Engineering Decision Scenarios */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none p-4 sm:p-8">
        <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-cyan-700 dark:text-cyan-400">
          <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Engineering Decision Scenarios</span>
        </div>
        <h3 className="mt-1.5 font-display text-lg sm:text-2xl font-bold text-slate-900 dark:text-white">
          Evaluate Real Constraints &amp; Justify Your Design Choice
        </h3>
        <p className="mt-1.5 text-sm sm:text-base text-slate-600 dark:text-slate-300">
          Select the architecture that best satisfies the stated constraints, then examine how changing constraints reverses the optimal choice.
        </p>

        <div className="mt-4 sm:mt-5 space-y-4 sm:space-y-5">
          {comparison.decisionScenarios.map((scenario) => {
            const chosenId = scenarioSelections[scenario.id];
            const isAnswered = Boolean(chosenId);
            const isRecommended = chosenId === scenario.recommendedMethodId;

            return (
              <div
                key={scenario.id}
                className="rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#070b16] p-4 sm:p-6"
              >
                <h4 className="font-display text-base sm:text-xl font-bold text-slate-900 dark:text-white">
                  {scenario.title}
                </h4>
                <p className="mt-2 text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-300">
                  {scenario.scenarioPrompt}
                </p>

                <div className="mt-3.5 sm:mt-4">
                  <div className="text-xs sm:text-sm font-semibold text-slate-500 dark:text-slate-400">System Constraints</div>
                  <ul className="mt-2 grid gap-2 text-xs sm:text-sm text-slate-700 dark:text-slate-300 sm:grid-cols-2">
                    {scenario.constraints.map((c) => (
                      <li key={c} className="rounded border border-slate-200 bg-white dark:border-slate-800/80 dark:bg-[#0b1120] px-3 py-2 sm:px-3.5 sm:py-2.5">
                        • {c}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-4 sm:mt-5 grid gap-2.5 sm:gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {scenario.options.map((opt) => {
                    const isPicked = chosenId === opt.methodId;
                    const isTarget = opt.methodId === scenario.recommendedMethodId;
                    let cardStyle =
                      'border-slate-200 bg-white text-slate-800 hover:border-cyan-600/50 dark:border-slate-800 dark:bg-[#0b1120] dark:text-slate-200 dark:hover:border-cyan-500/50';
                    if (isAnswered) {
                      if (isTarget) {
                        cardStyle = 'border-emerald-600/60 bg-emerald-50 text-emerald-950 dark:border-emerald-500/60 dark:bg-emerald-500/10 dark:text-emerald-100';
                      } else if (isPicked) {
                        cardStyle = 'border-amber-600/60 bg-amber-50 text-amber-950 dark:border-amber-500/60 dark:bg-amber-500/10 dark:text-amber-100';
                      }
                    }

                    return (
                      <button
                        key={opt.methodId}
                        type="button"
                        onClick={() =>
                          setScenarioSelections((prev) => ({
                            ...prev,
                            [scenario.id]: opt.methodId,
                          }))
                        }
                        className={`min-h-[48px] rounded-lg border p-3.5 sm:p-4 text-left transition-colors cursor-pointer ${cardStyle}`}
                      >
                        <div className="flex items-center justify-between gap-2 text-sm sm:text-[15px] font-semibold">
                          <span>{opt.label}</span>
                          {isAnswered && isTarget && (
                            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                          )}
                          {isAnswered && isPicked && !isTarget && (
                            <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-300 shrink-0" aria-hidden="true" />
                          )}
                        </div>
                        <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                          {opt.quickSummary}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {isAnswered && chosenId && (
                  <div className="mt-5 space-y-3 border-t border-slate-200 dark:border-slate-800 pt-4 text-sm">
                    <div
                      className={`font-medium leading-relaxed ${
                        isRecommended ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {isRecommended ? 'Recommended Choice: ' : 'Trade-off Feedback: '}
                      {scenario.optionFeedback[chosenId]}
                    </div>
                    <p className="leading-relaxed text-slate-700 dark:text-slate-300">
                      <span className="font-semibold text-slate-900 dark:text-white">Engineering Justification: </span>
                      {scenario.detailedAnalysis}
                    </p>
                    <p className="rounded-lg border border-slate-200 bg-white text-cyan-900 dark:border-slate-800 dark:bg-[#0b1120] p-3.5 leading-relaxed dark:text-cyan-200">
                      <span className="font-semibold text-cyan-700 dark:text-cyan-300">
                        When Another Solution Wins:{' '}
                      </span>
                      {scenario.whenAnotherWins}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* References */}
        <div className="mt-6 border-t border-slate-200 dark:border-slate-800 pt-4 text-sm text-slate-500 dark:text-slate-400">
          References:{' '}
          {comparison.references
            .map((r) => `${r.title} (${r.authorOrSource})`)
            .join(' · ')}
        </div>
      </section>
    </div>
  );
}
