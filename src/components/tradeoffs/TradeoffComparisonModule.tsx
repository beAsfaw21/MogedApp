import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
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
import { handleRovingTabKeyDown } from '../../utils/a11y';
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
        return '#087f8c';
      case '#34d399':
        return '#0f8a5f';
      case '#a78bfa':
        return '#5556b8';
      case '#f59e0b':
        return '#c96a09';
      case '#f472b6':
        return '#c0266a';
      case '#60a5fa':
        return '#3b5bdb';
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
  const [simResetStatus, setSimResetStatus] = useState(false);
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

  const showCrossSchemeSnr = comparison.chapterId === 'dc-ch4';

  const syncReport = useMemo(() => {
    if (!ic.enabled || ic.comparisonType === 'fourier-convergence' || ic.comparisonType === 'analytical-only') {
      return null;
    }
    return runSynchronizedComparison(activeSimMethods, conditions, {
      includeSnrSweep: Boolean(ic.showSnrSweep) && showCrossSchemeSnr,
    });
  }, [ic.enabled, ic.comparisonType, ic.showSnrSweep, showCrossSchemeSnr, activeSimMethods, conditions]);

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
      <section className="ml-card rounded-2xl border p-4 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-3 sm:gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="ml-kicker flex items-center gap-2">
              <Scale className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Engineering Trade-off Analysis</span>
            </div>
            <h2 className="ml-h2 mt-2">
              {comparison.title}
            </h2>
            <p className="ml-body mt-1.5 sm:mt-2">{comparison.subtitle}</p>
          </div>
          {onOpenInLabHub && (
            <button
              type="button"
              onClick={() => onOpenInLabHub(comparison.id)}
              className="ml-btn-secondary self-start text-[var(--ml-accent-text)] whitespace-nowrap shrink-0"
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
          className="ml-btn-secondary mt-4 flex md:hidden w-full !justify-between text-[var(--ml-accent-text)]"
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
          <div className="ml-panel rounded-xl border p-3.5 sm:p-5">
            <h3 className="text-xs sm:text-sm font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">
              Competing Alternatives
            </h3>
            <p className="ml-body-sm mt-1.5 sm:mt-2">
              {comparison.introduction.overview}
            </p>
          </div>
          <div className="ml-panel rounded-xl border p-3.5 sm:p-5">
            <h3 className="text-xs sm:text-sm font-semibold uppercase tracking-wider text-[var(--ml-accent-text)]">
              Engineering Problem Solved
            </h3>
            <p className="ml-body-sm mt-1.5 sm:mt-2">
              {comparison.introduction.problemSolved}
            </p>
          </div>
          <div className="ml-panel rounded-xl border p-3.5 sm:p-5">
            <h3 className="text-xs sm:text-sm font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              Why Choice Matters
            </h3>
            <p className="ml-body-sm mt-1.5 sm:mt-2">
              {comparison.introduction.whyEngineersChoose}
            </p>
          </div>
        </div>
      </section>

      {/* B. Technical Comparison Matrix (rendered exclusively for Chapter 2's 4-technique AM comparison) */}
      {comparison.id === 'cmp-ch2-am-family' && (
      <section className="ml-card rounded-2xl border p-4 sm:p-6 lg:p-8">
        <h3 className="ml-h2">
          Structured Technical Comparison
        </h3>
        <p className="ml-body-sm mt-1.5">
          Direct side-by-side evaluation across relevant physical, spectral, power, and implementation metrics.
        </p>

        <div className="mt-5 overflow-x-auto rounded-xl border border-[var(--ml-border)]">
          <table className="w-full min-w-[780px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] text-[var(--ml-text-secondary)]">
                <th className="px-3.5 py-3 font-mono text-[11px] font-semibold uppercase tracking-wider">Parameter</th>
                <th className="px-3.5 py-3 font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Unit / Basis</th>
                {comparison.methods.map((m) => (
                  <th key={m.id} className="px-3.5 py-3 font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-text-primary)]">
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
                <th className="min-w-[190px] px-3.5 py-3 font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-accent-text)]">
                  Engineering Insight
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)]">
              {comparison.comparisonParameters.map((row) => (
                <tr key={row.parameter} className="align-top transition-colors hover:bg-[var(--ml-bg-subtle)]/70">
                  <td className="px-3.5 py-3.5 font-medium text-[var(--ml-text-primary)]">{row.parameter}</td>
                  <td className="px-3.5 py-3.5 font-mono text-xs sm:text-sm text-[var(--ml-text-muted)]">
                    {row.unitOrBasis}
                  </td>
                  {comparison.methods.map((m) => (
                    <td
                      key={m.id}
                      className={`px-3.5 py-3.5 ${
                        row.isQualitative ? 'text-[var(--ml-text-body)]' : 'font-mono text-[var(--ml-text-secondary)]'
                      }`}
                    >
                      {row.values[m.id] ?? '—'}
                    </td>
                  ))}
                  <td className="min-w-[190px] px-3.5 py-3.5 leading-relaxed text-[var(--ml-text-body)]">
                    {row.engineeringInsight}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {comparison.assumptions.length > 0 && (
          <div className="ml-callout-indigo mt-4">
            <div className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--ml-indigo-text)]">
              <Info className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Explicit Mathematical &amp; System Assumptions</span>
            </div>
            <ul className="mt-2 space-y-1 text-sm text-[var(--ml-text-body)]">
              {comparison.assumptions.map((a) => (
                <li key={a}>• {a}</li>
              ))}
            </ul>
          </div>
        )}
      </section>
      )}

      {/* C, D, E. Advantages, Limitations, Best-Use Conditions & Explicit Trade-offs */}
      <section className="ml-card rounded-2xl border sm:border-0 sm:bg-transparent sm:shadow-none sm:dark:bg-transparent p-4 sm:p-0 space-y-3 sm:space-y-4">
        <div>
          <h3 className="ml-h2">
            Advantages, Limitations, Best-Use Conditions &amp; Explicit Trade-offs
          </h3>
          <p className="ml-body-sm mt-1">
            Every engineering gain carries a physical or architectural cost. Compare what each choice achieves and what it sacrifices.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setMobileMethodsOpen((v) => !v)}
          aria-expanded={mobileMethodsOpen}
          className="ml-btn-secondary flex md:hidden w-full !justify-between text-[var(--ml-accent-text)]"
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
              className="ml-card flex flex-col justify-between rounded-2xl border p-4 sm:p-6 min-w-0"
            >
              <div>
                <div className="flex items-center gap-2.5 border-b border-[var(--ml-border-subtle)] pb-3">
                  <span
                    className="h-3.5 w-3.5 rounded-sm shrink-0"
                    style={{ backgroundColor: resolveMethodColor(method.color) }}
                    aria-hidden="true"
                  />
                  <h4 className="ml-h3">{method.name}</h4>
                </div>
                <p className="mt-3 text-[15px] leading-relaxed text-[var(--ml-text-body)]">{method.summary}</p>

                {method.equationLatex && (
                  <div className="ml-plot mt-3.5 min-w-0 rounded-xl border px-3.5 py-2.5">
                    <MathFormula latex={method.equationLatex} displayMode />
                  </div>
                )}

                <div className="mt-5 space-y-4 text-sm">
                  <div>
                    <div className="font-mono text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                      Strengths &amp; Advantages
                    </div>
                    <ul className="mt-1.5 space-y-1.5 text-[var(--ml-text-body)]">
                      {method.advantages.map((adv) => (
                        <li key={adv}>+ {adv}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <div className="font-mono text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                      Disadvantages &amp; Practical Limitations
                    </div>
                    <ul className="mt-1.5 space-y-1.5 text-[var(--ml-text-body)]">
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

              <div className="mt-5 space-y-3.5 border-t border-[var(--ml-border-subtle)] pt-4 text-sm">
                <div className="ml-callout-accent">
                  <div className="ml-kicker">Best-Use Conditions</div>
                  <p className="mt-1 leading-relaxed text-[var(--ml-text-body)]">{method.bestUseCondition}</p>
                </div>

                <div className="ml-panel grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[var(--ml-border-subtle)] rounded-xl border">
                  <div className="p-3.5">
                    <div className="font-mono text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                      What You Gain
                    </div>
                    <ul className="mt-1.5 space-y-1 text-[var(--ml-text-body)]">
                      {method.gains.map((g) => (
                        <li key={g}>• {g}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="p-3.5">
                    <div className="font-mono text-xs font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-300">
                      What You Sacrifice
                    </div>
                    <ul className="mt-1.5 space-y-1 text-[var(--ml-text-body)]">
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
      <section className="ml-card rounded-2xl border p-4 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[var(--ml-border-subtle)] pb-4">
          <div>
            <div className="ml-kicker flex items-center gap-2">
              <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Interactive Comparison Simulator</span>
            </div>
            <h3 className="ml-h2 mt-1.5">
              {ic.enabled
                ? 'Experiment Under Identical Operating Conditions'
                : 'Analytical Relationship Notice'}
            </h3>
          </div>
          {ic.enabled && syncReport && (
            <div className="flex items-center gap-2 self-start shrink-0">
              <span className="sr-only" role="status" aria-live="polite">
                {simResetStatus ? 'Simulator operating conditions reset to defaults.' : ''}
              </span>
              <button
                type="button"
                onClick={() => {
                  setConditions(buildDefaultConditions(ic));
                  setSimResetStatus(true);
                  window.setTimeout(() => setSimResetStatus(false), 1200);
                }}
                className="ml-btn-secondary whitespace-nowrap shrink-0"
              >
                Reset Defaults
              </button>
            </div>
          )}
        </div>

        {!ic.enabled ? (
          <div className="ml-callout-indigo mt-4 text-[15px] sm:text-base leading-relaxed text-[var(--ml-text-body)]">
            {ic.nonInteractiveReason}
          </div>
        ) : ic.comparisonType === 'fourier-convergence' && fourierAnalysis ? (
          /* Special Interactive Fourier Convergence Comparison */
          <div className="mt-4 sm:mt-5 space-y-4 sm:space-y-5">
            <p className="text-[15px] sm:text-base leading-relaxed text-[var(--ml-text-body)]">{ic.description}</p>

            <div className="ml-panel grid gap-4 sm:gap-5 rounded-xl border p-4 sm:p-5 sm:grid-cols-2">
              <div>
                <div className="flex items-center justify-between gap-2 text-sm sm:text-[15px]">
                  <label htmlFor={`harmonics-${comparison.id}`} className="font-medium text-[var(--ml-text-secondary)]">
                    Harmonic Truncation Count (N)
                  </label>
                  <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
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
                <div className="flex items-center justify-between gap-2 text-sm sm:text-[15px]">
                  <label htmlFor={`freq-${comparison.id}`} className="font-medium text-[var(--ml-text-secondary)]">
                    Fundamental Frequency (fm)
                  </label>
                  <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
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
                    className="ml-panel rounded-lg border p-3.5 sm:p-5 min-w-0"
                  >
                    <div className="text-sm font-semibold text-[var(--ml-text-primary)]">{panel.title}</div>
                    <svg
                      viewBox={`0 0 ${w} ${h}`}
                      className="mt-2.5 sm:mt-3 h-40 sm:h-48 w-full rounded border border-[var(--ml-border)]"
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
                      <div className="ml-metric-tile min-w-0 !bg-[var(--ml-bg-surface)]">
                        <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--ml-text-muted)]">RMS Error</div>
                        <div className="mt-0.5 font-mono font-semibold text-[var(--ml-text-primary)] tabular-nums">
                          {panel.metrics.rmsErrorV.toFixed(4)} V
                        </div>
                      </div>
                      <div className="ml-metric-tile min-w-0 !bg-[var(--ml-bg-surface)]">
                        <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--ml-text-muted)]">Power</div>
                        <div className="mt-0.5 font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                          {panel.metrics.powerCapturedPct.toFixed(2)}%
                        </div>
                      </div>
                      <div className="ml-metric-tile min-w-0 !bg-[var(--ml-bg-surface)]">
                        <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--ml-text-muted)]">Overshoot</div>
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
            <p className="ml-body-sm">{ic.description}</p>

            {/* Method Toggles + Operating Condition Controls */}
            <div className="ml-panel rounded-xl border p-3.5 sm:p-5 space-y-3.5 sm:space-y-5">
              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[var(--ml-text-secondary)]">
                    Active Methods in Synchronized Run
                  </div>
                  <div className="mt-2 flex items-center gap-2 overflow-x-auto no-scrollbar max-w-full pb-1 sm:flex-wrap sm:pb-0">
                    {comparison.methods.map((method) => {
                      if (!method.simulationPreset) {
                        return (
                          <span
                            key={method.id}
                            className="ml-card inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs sm:text-sm text-[var(--ml-text-muted)] whitespace-nowrap shrink-0"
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
                          data-active={active}
                          onClick={() => toggleMethod(method.id)}
                          className="ml-chip min-h-[44px] shrink-0"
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

                <label className="inline-flex min-h-[44px] items-center gap-2.5 text-sm font-medium text-[var(--ml-text-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={conditions.awgnEnabled}
                    onChange={(e) =>
                      setConditions((prev) => ({ ...prev, awgnEnabled: e.target.checked }))
                    }
                    className="h-4 w-4 rounded border-[var(--ml-border)] accent-[var(--ml-accent)]"
                  />
                  <span>Enable Channel AWGN</span>
                </label>
              </div>

              {/* Mobile Collapsible Controls Button (< lg) */}
              <button
                type="button"
                onClick={() => setMobileControlsOpen((v) => !v)}
                aria-expanded={mobileControlsOpen}
                className="ml-btn-secondary flex lg:hidden w-full !justify-between text-[var(--ml-accent-text)]"
              >
                <span className="inline-flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {mobileControlsOpen
                      ? 'Hide Parameter Sliders'
                      : showCrossSchemeSnr
                        ? 'Adjust Operating Parameters & SNR'
                        : 'Adjust Operating Parameters'}
                  </span>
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
                    <div className="flex items-center justify-between gap-2 text-sm sm:text-[15px]">
                      <label htmlFor={`cmp-mu-${comparison.id}`} className="font-medium text-[var(--ml-text-secondary)]">
                        AM Modulation Index (μ)
                      </label>
                      <span
                        className={`rounded-md px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ${
                          conditions.amModulationIndex > 1
                            ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                            : 'bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]'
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
                    <div className="flex items-center justify-between gap-2 text-sm sm:text-[15px]">
                      <label htmlFor={`cmp-beta-${comparison.id}`} className="font-medium text-[var(--ml-text-secondary)]">
                        FM Modulation Index (β)
                      </label>
                      <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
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
                    <div className="flex items-center justify-between gap-2 text-sm sm:text-[15px]">
                      <label htmlFor={`cmp-pm-${comparison.id}`} className="font-medium text-[var(--ml-text-secondary)]">
                        PM Phase Deviation (Δθ)
                      </label>
                      <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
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
                    <div className="flex items-center justify-between gap-2 text-sm sm:text-[15px]">
                      <label htmlFor={`cmp-lo-${comparison.id}`} className="font-medium text-[var(--ml-text-secondary)]">
                        LO Phase Error (Δφ)
                      </label>
                      <span
                        className={`rounded-md px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ${
                          conditions.loPhaseErrorDeg >= 70
                            ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                            : 'bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]'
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
                    <div className="flex items-center justify-between gap-2 text-sm sm:text-[15px]">
                      <label htmlFor={`cmp-fm-${comparison.id}`} className="font-medium text-[var(--ml-text-secondary)]">
                        Message Frequency (fm)
                      </label>
                      <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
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
                    <div className="flex items-center justify-between gap-2 text-sm sm:text-[15px]">
                      <label htmlFor={`cmp-snr-${comparison.id}`} className="font-medium text-[var(--ml-text-secondary)]">
                        Channel RF SNR (γ)
                      </label>
                      <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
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
            <div className="overflow-x-auto rounded-xl border border-[var(--ml-border)]">
              <table className={`w-full ${showCrossSchemeSnr ? 'min-w-[820px]' : 'min-w-[560px]'} border-collapse text-left text-sm`}>
                <thead>
                  <tr className="border-b border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] text-[var(--ml-text-secondary)] whitespace-nowrap">
                    <th className="px-4 py-3 font-mono text-[11px] font-semibold uppercase tracking-wider">Method</th>
                    <th className="px-4 py-3 font-mono text-[11px] font-semibold uppercase tracking-wider">Theoretical BW</th>
                    <th className="px-4 py-3 font-mono text-[11px] font-semibold uppercase tracking-wider">Simulated BW</th>
                    <th className="px-4 py-3 font-mono text-[11px] font-semibold uppercase tracking-wider">Power Eff. (η)</th>
                    <th className="px-4 py-3 font-mono text-[11px] font-semibold uppercase tracking-wider">Tx Power</th>
                    {showCrossSchemeSnr && (
                      <>
                        <th className="px-4 py-3 font-mono text-[11px] font-semibold uppercase tracking-wider">Pre-Det SNR</th>
                        <th className="px-4 py-3 font-mono text-[11px] font-semibold uppercase tracking-wider">Post-Det SNR</th>
                        <th className="px-4 py-3 font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">Output SNR</th>
                        <th className="px-4 py-3 font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-accent-text)]">Theory FoM</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)]">
                  {syncReport.entries.map((entry) => {
                    const m = entry.result.measurements;
                    return (
                      <tr key={entry.method.id} className="whitespace-nowrap transition-colors hover:bg-[var(--ml-bg-subtle)]/70">
                        <td className="px-4 py-3.5 font-medium text-[var(--ml-text-primary)]">
                          <span className="inline-flex items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 rounded-sm shrink-0"
                              style={{ backgroundColor: resolveMethodColor(entry.method.color) }}
                              aria-hidden="true"
                            />
                            <span>{entry.method.shortLabel}</span>
                          </span>
                        </td>
                        <td className="px-4 py-3.5 font-mono tabular-nums text-[var(--ml-text-body)]">
                          {entry.theoreticalBandwidthHz.toFixed(0)} Hz
                        </td>
                        <td className="px-4 py-3.5 font-mono tabular-nums text-[var(--ml-accent-text)]">
                          {m.carsonBandwidthHz.toFixed(0)} Hz
                        </td>
                        <td className="px-4 py-3.5 font-mono tabular-nums text-[var(--ml-text-body)]">
                          {entry.theoreticalEfficiencyPct !== null
                            ? `${entry.theoreticalEfficiencyPct.toFixed(1)}%`
                            : 'N/A'}
                        </td>
                        <td className="px-4 py-3.5 font-mono tabular-nums text-[var(--ml-text-body)]">
                          {m.txPowerW.toFixed(3)} W
                        </td>
                        {showCrossSchemeSnr && (
                          <>
                            <td className="px-4 py-3.5 font-mono tabular-nums text-[var(--ml-text-muted)]">
                              {conditions.awgnEnabled ? `${m.preDetectionSnrDb.toFixed(1)} dB` : '∞'}
                            </td>
                            <td className="px-4 py-3.5 font-mono tabular-nums text-[var(--ml-text-body)]">
                              {conditions.awgnEnabled ? `${m.postDetectionSnrDb.toFixed(1)} dB` : '∞'}
                            </td>
                            <td className="px-4 py-3.5 font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                              {m.outputSnrDb.toFixed(1)} dB
                            </td>
                            <td className="px-4 py-3.5 font-mono tabular-nums text-[var(--ml-accent-text)]">
                              {entry.theoreticalFomLinear !== null
                                ? entry.theoreticalFomLinear.toFixed(2)
                                : 'Below / Nonlinear'}
                            </td>
                          </>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs sm:text-sm text-[var(--ml-text-muted)]">
              {syncReport.sharedAssumptions.map((line) => (
                <span key={line}>• {line}</span>
              ))}
            </div>

            {/* Visual Charts: Bandwidth (plus Output SNR in Chapter 4) + Optional Channel SNR Sweep Curve */}
            <div
              className={`grid gap-5 ${
                showCrossSchemeSnr && syncReport.snrSweep.length > 0 ? 'lg:grid-cols-2' : 'grid-cols-1'
              }`}
            >
              {/* Bar comparison */}
              <div className="ml-panel rounded-lg border p-4 sm:p-5 min-w-0">
                <div className="text-sm sm:text-base font-semibold text-[var(--ml-text-primary)]">
                  {showCrossSchemeSnr
                    ? 'Bandwidth vs. Output SNR Trade-off (Live Operating Point)'
                    : 'Occupied Bandwidth Comparison (Live Operating Point)'}
                </div>
                <p className="mt-1 text-xs sm:text-sm text-[var(--ml-text-muted)]">
                  {showCrossSchemeSnr
                    ? 'Compare spectral occupancy (Hz) against demodulated fidelity (Output SNR dB) under identical channel power.'
                    : 'Compare spectral occupancy (Hz) across the competing schemes under identical operating parameters.'}
                </p>

                <div className="mt-4 space-y-3.5">
                  {syncReport.entries.map((entry) => {
                    const maxBw = Math.max(
                      1,
                      ...syncReport.entries.map((e) => e.result.measurements.carsonBandwidthHz)
                    );
                    const outSnr = entry.result.measurements.outputSnrDb;
                    const bw = entry.result.measurements.carsonBandwidthHz;
                    const bwPct = Math.max(6, (bw / maxBw) * 100);
                    const outSnrPct = Math.max(4, Math.min(100, ((outSnr + 5) / 45) * 100));

                    return (
                      <div key={entry.method.id} className="space-y-1.5 text-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2 font-medium text-[var(--ml-text-secondary)]">
                          <span>{entry.method.shortLabel}</span>
                          <span className="font-mono text-xs sm:text-sm text-[var(--ml-text-muted)] tabular-nums">
                            {showCrossSchemeSnr
                              ? `BW ${bw.toFixed(0)} Hz · Output SNR ${outSnr.toFixed(1)} dB`
                              : `BW ${bw.toFixed(0)} Hz`}
                          </span>
                        </div>
                        <div className={`grid ${showCrossSchemeSnr ? 'grid-cols-2 gap-2.5' : 'grid-cols-1'}`}>
                          <div className="h-2.5 overflow-hidden rounded bg-[var(--ml-bg-inset)] dark:bg-[#141920]" title={`Bandwidth: ${bw.toFixed(0)} Hz`}>
                            <div
                              className="h-full rounded transition-all"
                              style={{
                                width: `${bwPct}%`,
                                backgroundColor: resolveMethodColor(entry.method.color),
                                opacity: chartTheme.mode === 'light' ? 0.9 : 0.75,
                              }}
                            />
                          </div>
                          {showCrossSchemeSnr && (
                            <div className="h-2.5 overflow-hidden rounded bg-[var(--ml-bg-inset)] dark:bg-[#141920]" title={`Output SNR: ${outSnr.toFixed(1)} dB`}>
                              <div
                                className="h-full rounded bg-emerald-600 dark:bg-emerald-400 transition-all"
                                style={{ width: `${outSnrPct}%` }}
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-4 text-xs sm:text-sm text-[var(--ml-text-muted)]">
                  <span>{showCrossSchemeSnr ? 'Left bar (Scheme hue): Occupied Bandwidth (Hz)' : 'Bar length: Occupied Bandwidth (Hz)'}</span>
                  {showCrossSchemeSnr && (
                    <span className="text-emerald-700 dark:text-emerald-400">Right bar (Green): Output SNR (dB)</span>
                  )}
                </div>
              </div>

              {/* Channel SNR Sweep SVG Plot */}
              {syncReport.snrSweep.length > 0 && (
                <div className="ml-panel rounded-lg border p-4 sm:p-5 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-sm sm:text-base font-semibold text-[var(--ml-text-primary)]">
                        Channel SNR (2–26 dB) vs. Output SNR Curve
                      </div>
                      <p className="mt-1 text-xs sm:text-sm text-[var(--ml-text-muted)]">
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
                          className="h-48 sm:h-60 w-full cursor-crosshair rounded border border-[#d8e1ed] dark:border-[#303945]"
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
                          aria-label="Channel SNR versus Output SNR comparison curve"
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
                                  pt.metricsByMethodId[method.id]?.outputSnrDb ?? 0;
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
                                    pt.metricsByMethodId[method.id]?.outputSnrDb ?? 0;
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
                          <div className="pointer-events-none absolute top-2 right-3 max-w-[calc(100%-1.5rem)] rounded-md border border-[#c2cfe0] bg-white/95 px-3 py-2 font-mono text-xs sm:text-sm text-[#17243a] shadow-lg dark:border-[#303945] dark:bg-[#1c222b]/95 dark:text-[#f1f4f8]">
                            <div className="text-[#52647b] dark:text-[#9aa6b5]">
                              Channel SNR = {hoverSweepPoint.channelSnrDb} dB
                            </div>
                            {activeSimMethods.map((m) => (
                              <div key={m.id} className="flex items-center justify-between gap-4">
                                <span className="inline-flex items-center gap-1.5 text-[#17243a] dark:text-slate-100">
                                  <span
                                    className="h-2 w-2 rounded-xs shrink-0"
                                    style={{ backgroundColor: resolveMethodColor(m.color) }}
                                    aria-hidden="true"
                                  />
                                  <span>{m.shortLabel}</span>
                                </span>
                                <span className="tabular-nums">
                                  {(
                                    hoverSweepPoint.metricsByMethodId[m.id]?.outputSnrDb ?? 0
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
            <div className="ml-panel space-y-4 rounded-xl border p-4 sm:p-5">
              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-3">
                <div className="ml-segmented overflow-x-auto no-scrollbar max-w-full sm:flex-wrap" role="tablist" aria-label="Select method to inspect waveform">
                  {syncReport.entries.map((entry) => {
                    const active = inspectedEntry?.method.id === entry.method.id;
                    return (
                      <button
                        key={entry.method.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        tabIndex={active ? 0 : -1}
                        data-active={active}
                        onClick={() => setInspectedMethodId(entry.method.id)}
                        onKeyDown={(e) => handleRovingTabKeyDown(e)}
                        className="ml-segmented-tab min-h-[44px] sm:min-h-[38px] shrink-0"
                      >
                        Inspect {entry.method.shortLabel}
                      </button>
                    );
                  })}
                </div>

                {syncReport.entries.length >= 2 && (
                  <div
                    className="ml-segmented max-w-full overflow-x-auto no-scrollbar self-start"
                    role="group"
                    aria-label="Comparison view mode"
                  >
                    <button
                      type="button"
                      aria-pressed={spectrumCompareMode === 'single'}
                      data-active={spectrumCompareMode === 'single'}
                      onClick={() => setSpectrumCompareMode('single')}
                      className="ml-segmented-tab min-h-[44px] sm:min-h-[38px] shrink-0"
                    >
                      Time + FFT
                    </button>
                    <button
                      type="button"
                      aria-pressed={spectrumCompareMode === 'side-by-side'}
                      data-active={spectrumCompareMode === 'side-by-side'}
                      onClick={() => setSpectrumCompareMode('side-by-side')}
                      className="ml-segmented-tab min-h-[44px] sm:min-h-[38px] shrink-0"
                    >
                      Side-by-Side Spectra
                    </button>
                  </div>
                )}
              </div>

              {spectrumCompareMode === 'single' && inspectedEntry ? (
                <div className="grid gap-4 sm:gap-5 lg:grid-cols-2">
                  <div className="min-w-0">
                    <div className="mb-2 text-xs sm:text-sm text-[var(--ml-text-muted)]">
                      Oscilloscope ({inspectedEntry.method.shortLabel}): Message (green), Tx s(t) (teal/cyan), Demodulated (amber)
                    </div>
                    <OscilloscopePlot
                      samples={inspectedEntry.result.samples}
                      visibleTraces={visibleTraces}
                      heightClass="h-52 sm:h-64"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="mb-2 text-xs sm:text-sm text-[var(--ml-text-muted)]">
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
                    <div key={entry.method.id} className="min-w-0">
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-[var(--ml-text-body)]">
                        <span className="font-semibold min-w-0">{entry.method.name}</span>
                        <span className="font-mono text-[var(--ml-accent-text)] tabular-nums shrink-0">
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

      {/* References */}
      <div className="ml-card rounded-2xl border px-4 py-3.5 sm:px-6 text-sm text-[var(--ml-text-muted)]">
        References:{' '}
        {comparison.references
          .map((r) => `${r.title} (${r.authorOrSource})`)
          .join(' · ')}
      </div>
    </div>
  );
}
