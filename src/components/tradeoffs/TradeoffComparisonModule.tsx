import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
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
import { MathFormula } from '../ui/MathFormula';
import { ParameterSlider } from '../ui/ParameterSlider';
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
  const ic = comparison.interactiveComparison;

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

  // Reset interactive state whenever switching to a different comparison module
  useEffect(() => {
    setConditions(buildDefaultConditions(ic));
    const simIds = comparison.methods.filter((m) => Boolean(m.simulationPreset)).map((m) => m.id);
    setSelectedMethodIds(simIds);
    setInspectedMethodId(simIds[0] ?? '');
    setHoverSweepPoint(null);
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
    <div className="min-w-0 space-y-8">
      {/* Header & Introduction */}
      <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-6 sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex items-center gap-2 moged-support font-medium text-cyan-400">
              <Scale className="h-4 w-4" aria-hidden="true" />
              <span>Side-by-Side Comparison</span>
            </div>
            <h2 className="mt-2 moged-section-title text-white">
              {comparison.title}
            </h2>
            <p className="mt-1.5 moged-body text-slate-400">{comparison.subtitle}</p>
          </div>
          {onOpenInLabHub && (
            <button
              type="button"
              onClick={() => onOpenInLabHub(comparison.id)}
              className="inline-flex min-h-[40px] items-center gap-1.5 self-start rounded-lg border border-slate-700 bg-[#070b16] px-4 py-2 text-[14px] font-medium text-cyan-300 transition-colors hover:border-cyan-500/60 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Open in Trade-off Lab</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* A. Introduction Breakdown */}
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <div className="rounded-lg border border-slate-800/90 bg-[#070b16] p-4">
            <h3 className="moged-support font-semibold text-slate-300">
              Methods Compared
            </h3>
            <p className="mt-2 moged-support text-slate-300">
              {comparison.introduction.overview}
            </p>
          </div>
          <div className="rounded-lg border border-slate-800/90 bg-[#070b16] p-4">
            <h3 className="moged-support font-semibold text-cyan-400">
              What Problem It Solves
            </h3>
            <p className="mt-2 moged-support text-slate-300">
              {comparison.introduction.problemSolved}
            </p>
          </div>
          <div className="rounded-lg border border-slate-800/90 bg-[#070b16] p-4">
            <h3 className="moged-support font-semibold text-amber-300">
              Why the Choice Matters
            </h3>
            <p className="mt-2 moged-support text-slate-300">
              {comparison.introduction.whyEngineersChoose}
            </p>
          </div>
        </div>
      </section>

      {/* B. Technical Comparison Matrix */}
      <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-6 sm:p-8">
        <h3 className="moged-subsection-title text-white">
          Technical Comparison Table
        </h3>
        <p className="mt-1 moged-support text-slate-400">
          Compare each option across bandwidth, power use, cost, and signal quality.
        </p>

        <div className="mt-5 overflow-x-auto rounded-lg border border-slate-800">
          <table className="w-full min-w-[680px] border-collapse text-left text-[15px]">
            <thead>
              <tr className="border-b border-slate-800 bg-[#070b16] text-slate-300">
                <th className="px-4 py-3.5 font-semibold">Feature</th>
                <th className="px-4 py-3.5 font-semibold text-slate-400">Unit / Basis</th>
                {comparison.methods.map((m) => (
                  <th key={m.id} className="px-4 py-3.5 font-semibold text-white">
                    <span className="inline-flex items-center gap-2">
                      <span
                        className="inline-block h-3 w-3 rounded-sm shrink-0"
                        style={{ backgroundColor: m.color }}
                        aria-hidden="true"
                      />
                      <span>{m.shortLabel}</span>
                    </span>
                  </th>
                ))}
                <th className="px-4 py-3.5 font-semibold text-cyan-300">Key Takeaway</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 bg-[#090f1d]">
              {comparison.comparisonParameters.map((row) => (
                <tr key={row.parameter} className="align-top">
                  <td className="px-4 py-3.5 font-medium text-white">{row.parameter}</td>
                  <td className="px-4 py-3.5 font-mono text-[14px] text-slate-400">
                    {row.unitOrBasis}
                  </td>
                  {comparison.methods.map((m) => (
                    <td
                      key={m.id}
                      className={`px-4 py-3.5 ${
                        row.isQualitative ? 'text-slate-200' : 'font-mono text-slate-200'
                      }`}
                    >
                      {row.values[m.id] ?? '—'}
                    </td>
                  ))}
                  <td className="px-4 py-3.5 leading-relaxed text-slate-300">
                    {row.engineeringInsight}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {comparison.assumptions.length > 0 && (
          <div className="mt-4 rounded-lg border border-slate-800 bg-[#070b16] p-4">
            <div className="flex items-center gap-2 moged-control font-semibold text-slate-200">
              <Info className="h-4 w-4 text-cyan-400" aria-hidden="true" />
              <span>Conditions Used for This Comparison</span>
            </div>
            <ul className="mt-2 space-y-1.5 moged-support text-slate-400">
              {comparison.assumptions.map((a) => (
                <li key={a}>• {a}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* C, D, E. Strengths, Limits & Trade-offs */}
      <section className="space-y-4">
        <div>
          <h3 className="moged-subsection-title text-white">
            Strengths, Limits &amp; What Each Method Trades Off
          </h3>
          <p className="mt-1 moged-support text-slate-400">
            Every engineering advantage has a cost in spectrum, power, or receiver complexity.
          </p>
        </div>

        <div
          className={`grid gap-5 ${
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
              className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0b1120] p-5"
            >
              <div>
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-3 w-3 rounded-sm shrink-0"
                    style={{ backgroundColor: method.color }}
                    aria-hidden="true"
                  />
                  <h4 className="moged-card-title text-white">{method.name}</h4>
                </div>
                <p className="mt-2 moged-support text-slate-300">{method.summary}</p>

                {method.equationLatex && (
                  <div className="moged-math-box mt-3">
                    <MathFormula latex={method.equationLatex} displayMode />
                  </div>
                )}

                <div className="mt-4 space-y-3 moged-support">
                  <div>
                    <div className="font-semibold text-emerald-400">Strengths</div>
                    <ul className="mt-1 space-y-1 text-slate-300">
                      {method.advantages.map((adv) => (
                        <li key={adv}>+ {adv}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <div className="font-semibold text-amber-300">
                      Drawbacks &amp; Limits
                    </div>
                    <ul className="mt-1 space-y-1 text-slate-400">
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

              <div className="mt-5 space-y-3 border-t border-slate-800 pt-4 moged-support">
                <div>
                  <div className="font-semibold text-cyan-300">When to Use It</div>
                  <p className="mt-1 text-slate-300">{method.bestUseCondition}</p>
                </div>

                <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-800 bg-[#070b16] p-3">
                  <div>
                    <div className="font-semibold text-emerald-400">What You Gain</div>
                    <ul className="mt-1 space-y-1 text-slate-300">
                      {method.gains.map((g) => (
                        <li key={g}>• {g}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <div className="font-semibold text-rose-300">What You Give Up</div>
                    <ul className="mt-1 space-y-1 text-slate-400">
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
      <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-6 sm:p-8">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 moged-support font-medium text-cyan-400">
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              <span>Interactive Side-by-Side Test</span>
            </div>
            <h3 className="mt-1 moged-subsection-title text-white">
              {ic.enabled
                ? 'Test Methods Under Identical Conditions'
                : 'Analytical Comparison Note'}
            </h3>
          </div>
          {ic.enabled && syncReport && (
            <button
              type="button"
              onClick={() => setConditions(buildDefaultConditions(ic))}
              className="min-h-[38px] self-start rounded-md border border-slate-700 bg-[#070b16] px-3.5 py-1.5 text-[14px] font-medium text-slate-300 hover:border-cyan-500/50 hover:text-white cursor-pointer"
            >
              Reset Defaults
            </button>
          )}
        </div>

        {!ic.enabled ? (
          <div className="mt-4 rounded-lg border border-slate-800 bg-[#070b16] p-4 moged-body text-slate-300">
            {ic.nonInteractiveReason}
          </div>
        ) : ic.comparisonType === 'fourier-convergence' && fourierAnalysis ? (
          /* Special Interactive Fourier Convergence Comparison */
          <div className="mt-5 space-y-5">
            <p className="moged-body text-slate-300">{ic.description}</p>

            <div className="grid gap-4 rounded-lg border border-slate-800 bg-[#070b16] p-4 sm:grid-cols-2">
              <ParameterSlider
                label="Number of Fourier Harmonics (N)"
                value={conditions.harmonicsCount}
                displayValue={`N = ${conditions.harmonicsCount}`}
                min={1}
                max={35}
                step={2}
                defaultValue={9}
                description="How many sine waves are added together to build the signal."
                higherEffect="Makes corners sharper, though square wave edge overshoot stays around 9%."
                lowerEffect="Smooths out fast jumps and rounds sharp corners."
                onChange={(v) => setConditions((prev) => ({ ...prev, harmonicsCount: v }))}
              />

              <ParameterSlider
                label="Fundamental Frequency (fm)"
                value={conditions.messageFreqHz}
                displayValue={`${conditions.messageFreqHz} Hz`}
                unit="Hz"
                min={20}
                max={100}
                step={5}
                defaultValue={40}
                description="How many complete wave cycles occur per second."
                higherEffect="Packs more wave cycles inside the window."
                lowerEffect="Shows fewer, wider wave cycles."
                onChange={(v) => setConditions((prev) => ({ ...prev, messageFreqHz: v }))}
              />
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              {[
                {
                  title: 'Square Wave (Sharp Jumps · 1/n Harmonic Drop)',
                  metrics: fourierAnalysis.sqMetrics,
                  samples: fourierAnalysis.squareWave,
                  accent: '#06b6d4',
                },
                {
                  title: 'Triangle Wave (Smooth Corners · 1/n² Harmonic Drop)',
                  metrics: fourierAnalysis.triMetrics,
                  samples: fourierAnalysis.triangleWave,
                  accent: '#34d399',
                },
              ].map((panel) => {
                const w = 480;
                const h = 176;
                const padL = 46;
                const padR = 14;
                const padT = 14;
                const padB = 26;
                const plotW = w - padL - padR;
                const plotH = h - padT - padB;
                const toX = (idx: number) =>
                  padL + (idx / Math.max(1, panel.samples.length - 1)) * plotW;
                const toY = (v: number) => padT + plotH / 2 - (v / 1.35) * (plotH / 2);
                const exactPath = panel.samples
                  .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(idx).toFixed(1)} ${toY(p.exact).toFixed(1)}`)
                  .join(' ');
                const approxPath = panel.samples
                  .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(idx).toFixed(1)} ${toY(p.approx).toFixed(1)}`)
                  .join(' ');

                return (
                  <div
                    key={panel.title}
                    className="rounded-lg border border-slate-800 bg-[#070b16] p-4"
                  >
                    <div className="moged-control font-semibold text-white">{panel.title}</div>
                    <svg
                      viewBox={`0 0 ${w} ${h}`}
                      className="mt-3 h-44 w-full rounded border border-slate-800/80 bg-[#060913]"
                      role="img"
                      aria-label={panel.title}
                    >
                      <line x1={padL} y1={toY(1)} x2={w - padR} y2={toY(1)} stroke="rgba(148,163,184,0.12)" strokeDasharray="3 3" />
                      <line x1={padL} y1={toY(0)} x2={w - padR} y2={toY(0)} stroke="rgba(148,163,184,0.25)" />
                      <line x1={padL} y1={toY(-1)} x2={w - padR} y2={toY(-1)} stroke="rgba(148,163,184,0.12)" strokeDasharray="3 3" />
                      <text x={padL - 6} y={toY(1) + 4} textAnchor="end" fill="#cbd5e1" fontSize="13" fontFamily="IBM Plex Mono, monospace">+1V</text>
                      <text x={padL - 6} y={toY(0) + 4} textAnchor="end" fill="#94a3b8" fontSize="13" fontFamily="IBM Plex Mono, monospace">0V</text>
                      <text x={padL - 6} y={toY(-1) + 4} textAnchor="end" fill="#cbd5e1" fontSize="13" fontFamily="IBM Plex Mono, monospace">-1V</text>
                      <text x={padL} y={h - 6} textAnchor="start" fill="#94a3b8" fontSize="12" fontFamily="IBM Plex Mono, monospace">0 ms</text>
                      <text x={w - padR} y={h - 6} textAnchor="end" fill="#94a3b8" fontSize="12" fontFamily="IBM Plex Mono, monospace">Time (ms)</text>
                      <path
                        d={exactPath}
                        fill="none"
                        stroke="rgba(148,163,184,0.5)"
                        strokeWidth="1.5"
                        strokeDasharray="4 3"
                      />
                      <path d={approxPath} fill="none" stroke={panel.accent} strokeWidth="2.2" />
                    </svg>

                    <div className="mt-3 grid grid-cols-3 gap-2">
                      <div className="rounded bg-[#0b1120] p-2.5">
                        <div className="text-[13px] text-slate-400">RMS Error</div>
                        <div className="font-mono text-[15px] font-semibold text-white tabular-nums">
                          {panel.metrics.rmsErrorV.toFixed(4)} V
                        </div>
                      </div>
                      <div className="rounded bg-[#0b1120] p-2.5">
                        <div className="text-[13px] text-slate-400">Power Match</div>
                        <div className="font-mono text-[15px] font-semibold text-emerald-400 tabular-nums">
                          {panel.metrics.powerCapturedPct.toFixed(2)}%
                        </div>
                      </div>
                      <div className="rounded bg-[#0b1120] p-2.5">
                        <div className="text-[13px] text-slate-400">Peak Overshoot</div>
                        <div className="font-mono text-[15px] font-semibold text-amber-300 tabular-nums">
                          {panel.metrics.peakOvershootPct.toFixed(1)}%
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="moged-support text-slate-400">
              <span className="font-semibold text-cyan-300">What to look for:</span> Increase N to 35 and compare how quickly the green triangle approximation hugs the ideal wave while the cyan square wave keeps tiny horns at every vertical jump (Gibbs phenomenon).
            </p>
          </div>
        ) : syncReport ? (
          /* Synchronized Multi-Method DSP Comparison Simulator */
          <div className="mt-5 space-y-6">
            <p className="moged-body text-slate-300">{ic.description}</p>

            {/* Method Toggles + Operating Condition Controls */}
            <div className="rounded-lg border border-slate-800 bg-[#070b16] p-4 sm:p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="moged-support font-semibold text-slate-300">
                    Methods Included in This Run
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {comparison.methods.map((method) => {
                      if (!method.simulationPreset) {
                        return (
                          <span
                            key={method.id}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-slate-800 bg-[#0b1120] px-3 py-1.5 text-[14px] text-slate-500"
                            title="Compared in the table above"
                          >
                            {method.shortLabel} (Table only)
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
                          className={`inline-flex min-h-[38px] items-center gap-2 rounded-md border px-3.5 py-1.5 text-[14px] font-medium transition-colors cursor-pointer ${
                            active
                              ? 'border-cyan-500/60 bg-cyan-500/10 text-white'
                              : 'border-slate-800 bg-[#0b1120] text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          <span
                            className="h-3 w-3 rounded-sm shrink-0"
                            style={{ backgroundColor: method.color }}
                            aria-hidden="true"
                          />
                          <span>{method.shortLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="inline-flex min-h-[40px] items-center gap-2.5 moged-control text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={conditions.awgnEnabled}
                    onChange={(e) =>
                      setConditions((prev) => ({ ...prev, awgnEnabled: e.target.checked }))
                    }
                    className="h-5 w-5 rounded border-slate-700 accent-cyan-400"
                  />
                  <span>Add Channel Noise (AWGN)</span>
                </label>
              </div>

              {/* Dynamic Operating Sliders */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {ic.controls.includes('amModulationIndex') && (
                  <ParameterSlider
                    label="AM Modulation Index (μ)"
                    value={conditions.amModulationIndex}
                    displayValue={`${conditions.amModulationIndex.toFixed(2)}${conditions.amModulationIndex > 1 ? ' (Over-mod!)' : ''}`}
                    min={0.2}
                    max={1.6}
                    step={0.05}
                    defaultValue={0.8}
                    accent={conditions.amModulationIndex > 1 ? 'amber' : 'cyan'}
                    compact
                    description="Keep μ <= 1.0 for clean envelope detection."
                    onChange={(v) => setConditions((prev) => ({ ...prev, amModulationIndex: v }))}
                  />
                )}

                {ic.controls.includes('fmBeta') && (
                  <ParameterSlider
                    label="FM Modulation Index (β)"
                    value={conditions.fmBeta}
                    displayValue={conditions.fmBeta.toFixed(2)}
                    min={0.3}
                    max={6.0}
                    step={0.1}
                    defaultValue={3.0}
                    compact
                    description="Higher β widens bandwidth and improves noise immunity above threshold."
                    onChange={(v) => setConditions((prev) => ({ ...prev, fmBeta: v }))}
                  />
                )}

                {ic.controls.includes('pmDeviationRad') && (
                  <ParameterSlider
                    label="PM Phase Swing (Δθ)"
                    value={conditions.pmDeviationRad}
                    displayValue={`${conditions.pmDeviationRad.toFixed(2)} rad`}
                    unit="rad"
                    min={0.3}
                    max={4.5}
                    step={0.1}
                    defaultValue={2.0}
                    compact
                    description="Peak carrier phase swing in radians."
                    onChange={(v) => setConditions((prev) => ({ ...prev, pmDeviationRad: v }))}
                  />
                )}

                {ic.controls.includes('loPhaseErrorDeg') && (
                  <ParameterSlider
                    label="Receiver Phase Error (Δφ)"
                    value={conditions.loPhaseErrorDeg}
                    displayValue={`${conditions.loPhaseErrorDeg}° (cos=${Math.cos((conditions.loPhaseErrorDeg * Math.PI) / 180).toFixed(2)})`}
                    unit="deg"
                    min={0}
                    max={90}
                    step={5}
                    defaultValue={0}
                    accent={conditions.loPhaseErrorDeg >= 70 ? 'amber' : 'cyan'}
                    compact
                    description="Angle mismatch shrinks coherent recovery by cos(Δφ)."
                    onChange={(v) => setConditions((prev) => ({ ...prev, loPhaseErrorDeg: v }))}
                  />
                )}

                {ic.controls.includes('messageFreqHz') && (
                  <ParameterSlider
                    label="Message Frequency (fm)"
                    value={conditions.messageFreqHz}
                    displayValue={`${conditions.messageFreqHz} Hz`}
                    unit="Hz"
                    min={20}
                    max={100}
                    step={5}
                    defaultValue={40}
                    compact
                    description="Frequency of the baseband audio tone."
                    onChange={(v) => setConditions((prev) => ({ ...prev, messageFreqHz: v }))}
                  />
                )}

                {ic.controls.includes('snrDb') && conditions.awgnEnabled && (
                  <ParameterSlider
                    label="Channel SNR (γ)"
                    value={conditions.snrDb}
                    displayValue={`${conditions.snrDb} dB`}
                    unit="dB"
                    min={2}
                    max={28}
                    step={1}
                    defaultValue={14}
                    compact
                    description="Higher Signal-to-Noise Ratio means less static on the link."
                    onChange={(v) => setConditions((prev) => ({ ...prev, snrDb: v }))}
                  />
                )}
              </div>
            </div>

            {/* Synchronized Numerical Performance Table */}
            <div className="overflow-x-auto rounded-lg border border-slate-800">
              <table className="w-full min-w-[780px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-slate-800 bg-[#070b16] text-slate-300 whitespace-nowrap">
                    <th className="px-4 py-3.5 font-semibold">Method</th>
                    <th className="px-4 py-3.5 font-semibold">Theory BW</th>
                    <th className="px-4 py-3.5 font-semibold">Measured BW</th>
                    <th className="px-4 py-3.5 font-semibold">Power Eff. (η)</th>
                    <th className="px-4 py-3.5 font-semibold">Tx Power</th>
                    <th className="px-4 py-3.5 font-semibold">Pre-Det SNR</th>
                    <th className="px-4 py-3.5 font-semibold">Post-Det SNR</th>
                    <th className="px-4 py-3.5 font-semibold text-emerald-400">Output SINAD</th>
                    <th className="px-4 py-3.5 font-semibold text-cyan-300">Theory FoM</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 bg-[#090f1d]">
                  {syncReport.entries.map((entry) => {
                    const m = entry.result.measurements;
                    return (
                      <tr key={entry.method.id} className="whitespace-nowrap">
                        <td className="px-4 py-3.5 font-medium text-white">
                          <span className="inline-flex items-center gap-2">
                            <span
                              className="h-3 w-3 rounded-sm shrink-0"
                              style={{ backgroundColor: entry.method.color }}
                              aria-hidden="true"
                            />
                            <span>{entry.method.shortLabel}</span>
                          </span>
                        </td>
                        <td className="px-4 py-3.5 font-mono tabular-nums text-slate-200">
                          {entry.theoreticalBandwidthHz.toFixed(0)} Hz
                        </td>
                        <td className="px-4 py-3.5 font-mono tabular-nums text-cyan-300">
                          {m.carsonBandwidthHz.toFixed(0)} Hz
                        </td>
                        <td className="px-4 py-3.5 font-mono tabular-nums text-slate-200">
                          {entry.theoreticalEfficiencyPct !== null
                            ? `${entry.theoreticalEfficiencyPct.toFixed(1)}%`
                            : 'N/A'}
                        </td>
                        <td className="px-4 py-3.5 font-mono tabular-nums text-slate-200">
                          {m.txPowerW.toFixed(3)} W
                        </td>
                        <td className="px-4 py-3.5 font-mono tabular-nums text-slate-300">
                          {conditions.awgnEnabled ? `${m.preDetectionSnrDb.toFixed(1)} dB` : '∞'}
                        </td>
                        <td className="px-4 py-3.5 font-mono tabular-nums text-slate-200">
                          {conditions.awgnEnabled ? `${m.postDetectionSnrDb.toFixed(1)} dB` : '∞'}
                        </td>
                        <td className="px-4 py-3.5 font-mono font-semibold tabular-nums text-emerald-400">
                          {m.outputSinadDb.toFixed(1)} dB
                        </td>
                        <td className="px-4 py-3.5 font-mono tabular-nums text-cyan-300">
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

            <div className="flex flex-wrap gap-x-5 gap-y-1.5 moged-support text-slate-400">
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
              <div className="rounded-lg border border-slate-800 bg-[#070b16] p-4 sm:p-5">
                <div className="moged-card-title text-white">
                  Bandwidth vs. Signal Quality (SINAD)
                </div>
                <p className="mt-1 moged-support text-slate-400">
                  Compare frequency space used (Hz) against output clarity (SINAD in dB) at the same channel power.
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
                      <div key={entry.method.id} className="space-y-1.5">
                        <div className="flex items-center justify-between text-[15px] font-medium text-slate-200">
                          <span>{entry.method.shortLabel}</span>
                          <span className="font-mono text-[14px] text-slate-300 tabular-nums">
                            BW {bw.toFixed(0)} Hz · SINAD {sinad.toFixed(1)} dB
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2.5">
                          <div className="h-2.5 overflow-hidden rounded bg-slate-900" title={`Bandwidth: ${bw.toFixed(0)} Hz`}>
                            <div
                              className="h-full rounded transition-all"
                              style={{
                                width: `${bwPct}%`,
                                backgroundColor: entry.method.color,
                                opacity: 0.8,
                              }}
                            />
                          </div>
                          <div className="h-2.5 overflow-hidden rounded bg-slate-900" title={`SINAD: ${sinad.toFixed(1)} dB`}>
                            <div
                              className="h-full rounded bg-emerald-400 transition-all"
                              style={{ width: `${sinadPct}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-5 moged-support text-slate-400">
                  <span>Left bar: Occupied Bandwidth (Hz)</span>
                  <span className="text-emerald-400">Right bar: Output SINAD (dB)</span>
                </div>
              </div>

              {/* Channel SNR Sweep SVG Plot */}
              {syncReport.snrSweep.length > 0 && (
                <div className="rounded-lg border border-slate-800 bg-[#070b16] p-4 sm:p-5">
                  <div>
                    <div className="moged-card-title text-white">
                      Output Quality Across Channel SNR (2–26 dB)
                    </div>
                    <p className="mt-1 moged-support text-slate-400">
                      Move your cursor over the curve to compare FM threshold drop-off against linear AM, DSB-SC, and SSB slopes.
                    </p>
                  </div>

                  {(() => {
                    const w = 540;
                    const h = 228;
                    const padL = 56;
                    const padR = 14;
                    const padT = 16;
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
                          className="h-56 w-full cursor-crosshair rounded border border-slate-800 bg-[#060913]"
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
                                stroke="rgba(148,163,184,0.14)"
                              />
                              <text
                                x={padL - 8}
                                y={toY(yVal) + 4}
                                textAnchor="end"
                                fill="#cbd5e1"
                                fontSize="13"
                                fontFamily="IBM Plex Mono, monospace"
                              >
                                {yVal} dB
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
                                stroke="rgba(148,163,184,0.1)"
                              />
                              <text
                                x={toX(pt.channelSnrDb)}
                                y={h - 10}
                                textAnchor="middle"
                                fill="#cbd5e1"
                                fontSize="12.5"
                                fontFamily="IBM Plex Mono, monospace"
                              >
                                {pt.channelSnrDb}dB
                              </text>
                            </g>
                          ))}

                          {activeSimMethods.map((method) => {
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
                                  stroke={method.color}
                                  strokeWidth="2.4"
                                />
                                {syncReport.snrSweep.map((pt) => {
                                  const val =
                                    pt.metricsByMethodId[method.id]?.outputSinadDb ?? 0;
                                  return (
                                    <circle
                                      key={pt.channelSnrDb}
                                      cx={toX(pt.channelSnrDb)}
                                      cy={toY(val)}
                                      r="3.5"
                                      fill={method.color}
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
                              stroke="rgba(34,211,238,0.75)"
                              strokeWidth="1.5"
                            />
                          )}
                        </svg>

                        {hoverSweepPoint && (
                          <div className="pointer-events-none absolute top-2 right-3 rounded-md border border-slate-700/90 bg-[#0b1120]/95 px-3 py-2 font-mono text-[13px] text-slate-200 shadow-lg">
                            <div className="text-slate-400">
                              Channel SNR = {hoverSweepPoint.channelSnrDb} dB
                            </div>
                            {activeSimMethods.map((m) => (
                              <div key={m.id} className="flex items-center justify-between gap-3">
                                <span style={{ color: m.color }}>{m.shortLabel}</span>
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

                  <div className="mt-3 flex flex-wrap gap-4 text-[14px]">
                    {activeSimMethods.map((m) => (
                      <span key={m.id} className="inline-flex items-center gap-1.5 text-slate-200">
                        <span
                          className="h-2.5 w-3 rounded-sm"
                          style={{ backgroundColor: m.color }}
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
            <div className="space-y-4 rounded-lg border border-slate-800 bg-[#070b16] p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Select method to inspect waveform">
                  {syncReport.entries.map((entry) => {
                    const active = inspectedEntry?.method.id === entry.method.id;
                    return (
                      <button
                        key={entry.method.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setInspectedMethodId(entry.method.id)}
                        className={`min-h-[38px] rounded-md px-3.5 py-1.5 text-[14px] font-medium transition-colors cursor-pointer ${
                          active
                            ? 'bg-slate-800 text-cyan-300'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Inspect {entry.method.shortLabel}
                      </button>
                    );
                  })}
                </div>

                {syncReport.entries.length >= 2 && (
                  <div className="inline-flex rounded-md bg-slate-900 p-1 text-[14px]">
                    <button
                      type="button"
                      onClick={() => setSpectrumCompareMode('single')}
                      className={`min-h-[34px] rounded px-3 py-1 cursor-pointer ${
                        spectrumCompareMode === 'single'
                          ? 'bg-slate-800 text-cyan-300'
                          : 'text-slate-400'
                      }`}
                    >
                      Time + Frequency
                    </button>
                    <button
                      type="button"
                      onClick={() => setSpectrumCompareMode('side-by-side')}
                      className={`min-h-[34px] rounded px-3 py-1 cursor-pointer ${
                        spectrumCompareMode === 'side-by-side'
                          ? 'bg-slate-800 text-cyan-300'
                          : 'text-slate-400'
                      }`}
                    >
                      Side-by-Side Spectra
                    </button>
                  </div>
                )}
              </div>

              {spectrumCompareMode === 'single' && inspectedEntry ? (
                <div className="grid gap-5 lg:grid-cols-2">
                  <div>
                    <div className="mb-2 moged-support text-slate-300">
                      Wave View ({inspectedEntry.method.shortLabel})
                    </div>
                    <OscilloscopePlot
                      samples={inspectedEntry.result.samples}
                      visibleTraces={visibleTraces}
                      heightClass="h-56"
                    />
                  </div>
                  <div>
                    <div className="mb-2 moged-support text-slate-300">
                      Frequency Spectrum ({inspectedEntry.method.shortLabel}) · Bandwidth{' '}
                      {inspectedEntry.result.measurements.carsonBandwidthHz.toFixed(0)} Hz
                    </div>
                    <SpectrumPlot
                      spectrum={inspectedEntry.result.spectrum}
                      carrierFreqHz={inspectedEntry.config.txRx.carrierFrequencyHz}
                      carsonBandwidthHz={inspectedEntry.result.measurements.carsonBandwidthHz}
                      bandwidthStartHz={inspectedEntry.result.measurements.bandwidthStartHz}
                      bandwidthEndHz={inspectedEntry.result.measurements.bandwidthEndHz}
                      heightClass="h-56"
                    />
                  </div>
                </div>
              ) : (
                <div className="grid gap-5 md:grid-cols-2">
                  {syncReport.entries.slice(0, 2).map((entry) => (
                    <div key={entry.method.id}>
                      <div className="mb-2 flex items-center justify-between moged-support text-slate-300">
                        <span className="font-semibold">{entry.method.name}</span>
                        <span className="font-mono text-cyan-300">
                          Bandwidth {entry.result.measurements.carsonBandwidthHz.toFixed(0)} Hz
                        </span>
                      </div>
                      <SpectrumPlot
                        spectrum={entry.result.spectrum}
                        carrierFreqHz={entry.config.txRx.carrierFrequencyHz}
                        carsonBandwidthHz={entry.result.measurements.carsonBandwidthHz}
                        bandwidthStartHz={entry.result.measurements.bandwidthStartHz}
                        bandwidthEndHz={entry.result.measurements.bandwidthEndHz}
                        heightClass="h-52"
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
      <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-6 sm:p-8">
        <div className="flex items-center gap-2 moged-support font-medium text-cyan-400">
          <Compass className="h-4 w-4" aria-hidden="true" />
          <span>Design Practice Scenarios</span>
        </div>
        <h3 className="mt-1 moged-subsection-title text-white">
          Pick the Best Method for Real Constraints
        </h3>
        <p className="mt-1 moged-support text-slate-400">
          Choose the option that fits the problem below, then see how changing one requirement flips the best answer.
        </p>

        <div className="mt-5 space-y-5">
          {comparison.decisionScenarios.map((scenario) => {
            const chosenId = scenarioSelections[scenario.id];
            const isAnswered = Boolean(chosenId);
            const isRecommended = chosenId === scenario.recommendedMethodId;

            return (
              <div
                key={scenario.id}
                className="rounded-xl border border-slate-800 bg-[#070b16] p-5"
              >
                <h4 className="moged-card-title text-white">
                  {scenario.title}
                </h4>
                <p className="mt-2 moged-body text-slate-300">
                  {scenario.scenarioPrompt}
                </p>

                <div className="mt-4">
                  <div className="moged-support font-semibold text-slate-300">Project Limits &amp; Goals</div>
                  <ul className="mt-2 grid gap-2 moged-support text-slate-300 sm:grid-cols-2">
                    {scenario.constraints.map((c) => (
                      <li key={c} className="rounded border border-slate-800/80 bg-[#0b1120] px-3.5 py-2.5">
                        • {c}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {scenario.options.map((opt) => {
                    const isPicked = chosenId === opt.methodId;
                    const isTarget = opt.methodId === scenario.recommendedMethodId;
                    let cardStyle =
                      'border-slate-800 bg-[#0b1120] text-slate-200 hover:border-cyan-500/50';
                    if (isAnswered) {
                      if (isTarget) {
                        cardStyle = 'border-emerald-500/60 bg-emerald-500/10 text-emerald-100';
                      } else if (isPicked) {
                        cardStyle = 'border-amber-500/60 bg-amber-500/10 text-amber-100';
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
                        className={`min-h-[68px] rounded-lg border p-4 text-left transition-colors cursor-pointer ${cardStyle}`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[15px] font-semibold">
                          <span>{opt.label}</span>
                          {isAnswered && isTarget && (
                            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                          )}
                          {isAnswered && isPicked && !isTarget && (
                            <AlertTriangle className="h-4 w-4 text-amber-300 shrink-0" aria-hidden="true" />
                          )}
                        </div>
                        <p className="mt-1.5 text-[14px] leading-relaxed text-slate-400">
                          {opt.quickSummary}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {isAnswered && chosenId && (
                  <div className="mt-4 space-y-3 border-t border-slate-800 pt-4 moged-support">
                    <div
                      className={`font-medium leading-relaxed ${
                        isRecommended ? 'text-emerald-300' : 'text-amber-300'
                      }`}
                    >
                      {isRecommended ? 'Best Fit: ' : 'Trade-off Note: '}
                      {scenario.optionFeedback[chosenId]}
                    </div>
                    <p className="leading-relaxed text-slate-300">
                      <span className="font-semibold text-white">Why this works best: </span>
                      {scenario.detailedAnalysis}
                    </p>
                    <p className="rounded-lg border border-slate-800 bg-[#0b1120] p-3.5 leading-relaxed text-cyan-200">
                      <span className="font-semibold text-cyan-300">
                        When another option wins:{' '}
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
        <div className="mt-6 border-t border-slate-800 pt-4 moged-support text-slate-400">
          Further Reading:{' '}
          {comparison.references
            .map((r) => `${r.title} (${r.authorOrSource})`)
            .join(' · ')}
        </div>
      </section>
    </div>
  );
}
