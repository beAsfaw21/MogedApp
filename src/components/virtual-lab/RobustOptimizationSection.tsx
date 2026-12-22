import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Play,
  RotateCcw,
  Sliders,
  Square,
} from 'lucide-react';
import type { MatchingElementModelMap } from '../../types/virtualLabComponentModels';
import type { EnvironmentalRobustnessConfig } from '../../types/virtualLabEnvironmentalRobustness';
import type {
  MatchingNetworkCandidate,
  MatchingSweepConfig,
} from '../../types/virtualLabMatching';
import type {
  ESeriesName,
  ToleranceAnalysisConfig,
} from '../../types/virtualLabTolerance';
import type {
  RobustOptAlgorithmKind,
  RobustOptComplianceMode,
  RobustOptConstraint,
  RobustOptDecisionVariable,
  RobustOptHistoryPoint,
  RobustOptObjectiveKind,
  RobustOptObjectiveStatistic,
  RobustOptObjectiveWeights,
  RobustOptParetoPoint,
  RobustOptReportSummary,
  RobustOptScenarioMode,
  RobustOptUnit,
  RobustOptimizationConfig,
  RobustOptimizationResult,
} from '../../types/virtualLabRobustOptimization';
import { formatFrequencyHz } from '../../features/virtual-lab/complexImpedance';
import {
  MAX_ROBUST_OPT_EVALUATIONS,
  MAX_ROBUST_OPT_FREQ_POINTS,
  MAX_ROBUST_OPT_ITERATIONS,
  MAX_ROBUST_OPT_TEMP_POINTS,
  MAX_ROBUST_OPT_TOL_SAMPLES,
  MIN_ROBUST_OPT_EVALUATIONS,
  MIN_ROBUST_OPT_ITERATIONS,
  createDefaultRobustOptimizationConfig,
  runRobustOptimization,
} from '../../features/virtual-lab/robustOptimization';

interface RobustOptimizationSectionProps {
  candidate: MatchingNetworkCandidate;
  sweepConfig: MatchingSweepConfig;
  modelMap: MatchingElementModelMap;
  physicalTempK: number;
  noiseAccountingMode: 'component-thermal' | 'equivalent-noise-parameters' | 'none';
  toleranceConfig: ToleranceAnalysisConfig | null;
  envConfig: EnvironmentalRobustnessConfig | null;
  robustConfig: RobustOptimizationConfig;
  onChangeRobustConfig: (next: RobustOptimizationConfig) => void;
  onApplyOptimizedCandidate?: (candidate: MatchingNetworkCandidate) => void;
  onRobustReportChange?: (summary: RobustOptReportSummary | null) => void;
}

const E_SERIES_OPTIONS: ReadonlyArray<{ value: '' | ESeriesName; label: string }> = [
  { value: '', label: 'None' },
  { value: 'E12', label: 'E12' },
  { value: 'E24', label: 'E24' },
  { value: 'E48', label: 'E48' },
  { value: 'E96', label: 'E96' },
];

function fmtDb(v: number | null | undefined): string {
  if (v === null || v === undefined || Number.isNaN(v)) return '—';
  if (!Number.isFinite(v)) return v > 0 ? '∞ dB' : '−∞ dB';
  return `${v.toFixed(2)} dB`;
}

function fmtEng(v: number | null | undefined, unit: RobustOptUnit): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  if (unit === 'H') {
    if (Math.abs(v) >= 1e-6) return `${(v * 1e6).toFixed(3)} µH`;
    if (Math.abs(v) >= 1e-9) return `${(v * 1e9).toFixed(3)} nH`;
    return `${(v * 1e12).toFixed(2)} pH`;
  }
  if (unit === 'F') {
    if (Math.abs(v) >= 1e-9) return `${(v * 1e9).toFixed(3)} nF`;
    if (Math.abs(v) >= 1e-12) return `${(v * 1e12).toFixed(3)} pF`;
    return `${(v * 1e15).toFixed(2)} fF`;
  }
  if (unit === 'Ω') return `${v.toFixed(3)} Ω`;
  if (unit === 'deg') return `${v.toFixed(2)}°`;
  return `${(v * 1000).toFixed(2)} mm`;
}

function ConvergenceChart({ history }: { history: readonly RobustOptHistoryPoint[] }) {
  const valid = history.filter((h) => h.objectiveScore !== null && Number.isFinite(h.objectiveScore));
  const w = 340;
  const h = 148;
  const padL = 42;
  const padR = 12;
  const padT = 14;
  const padB = 26;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  if (valid.length === 0) {
    return (
      <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-2">
        <div className="text-[10px] font-semibold text-[var(--ml-text-primary)]">
          Objective Score vs. Evaluation
        </div>
        <div className="flex h-[108px] items-center justify-center text-[9.5px] text-[var(--ml-text-muted)]">
          No finite objective evaluations recorded.
        </div>
      </div>
    );
  }

  const maxEval = Math.max(2, ...valid.map((p) => p.evalIndex));
  const scores = valid.map((p) => p.objectiveScore!);
  let minS = Math.min(...scores);
  let maxS = Math.max(...scores);
  if (Math.abs(maxS - minS) < 1e-9) {
    minS -= 0.1;
    maxS += 0.1;
  }
  const spanS = maxS - minS;
  const xOf = (idx: number) => padL + ((idx - 1) / Math.max(1, maxEval - 1)) * plotW;
  const yOf = (s: number) => padT + plotH - ((s - minS) / spanS) * plotH;

  const bestLinePts = history
    .filter((p) => p.bestFeasibleScore !== null && Number.isFinite(p.bestFeasibleScore))
    .map((p) => `${xOf(p.evalIndex).toFixed(1)},${yOf(p.bestFeasibleScore!).toFixed(1)}`)
    .join(' ');

  return (
    <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-2 space-y-1">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold text-[var(--ml-text-primary)]">
          Objective Score (↓) vs. Evaluation
        </span>
        <span className="text-[8.5px] text-[var(--ml-text-muted)]">
          Line: best feasible · Dot: feasible · ×: infeasible
        </span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto block" role="img" aria-label="Objective convergence chart">
        <rect x={padL} y={padT} width={plotW} height={plotH} fill="var(--ml-bg-subtle)" stroke="var(--ml-border)" strokeWidth="0.6" />
        {bestLinePts && (
          <polyline
            points={bestLinePts}
            fill="none"
            stroke="#10b981"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        )}
        {valid.map((p) => {
          const cx = xOf(p.evalIndex);
          const cy = yOf(p.objectiveScore!);
          if (p.feasible) {
            return (
              <circle
                key={p.evalIndex}
                cx={cx}
                cy={cy}
                r={p.isPreferredVariant ? 3.5 : 2.3}
                fill={p.isPreferredVariant ? '#0ea5e9' : '#10b981'}
              >
                <title>{`#${p.evalIndex}: score=${p.objectiveScore!.toFixed(4)} (${p.isPreferredVariant ? 'preferred' : 'feasible'})`}</title>
              </circle>
            );
          }
          return (
            <g key={p.evalIndex} stroke="#ef4444" strokeWidth="1.2">
              <line x1={cx - 2.2} y1={cy - 2.2} x2={cx + 2.2} y2={cy + 2.2} />
              <line x1={cx + 2.2} y1={cy - 2.2} x2={cx - 2.2} y2={cy + 2.2} />
              <title>{`#${p.evalIndex}: score=${p.objectiveScore!.toFixed(4)} (INFEASIBLE)`}</title>
            </g>
          );
        })}
        <text x={padL - 4} y={padT + 8} textAnchor="end" fontSize="7.6" fill="var(--ml-text-muted)">
          {maxS.toFixed(2)}
        </text>
        <text x={padL - 4} y={padT + plotH} textAnchor="end" fontSize="7.6" fill="var(--ml-text-muted)">
          {minS.toFixed(2)}
        </text>
        <text x={padL} y={h - 6} textAnchor="start" fontSize="7.6" fill="var(--ml-text-muted)">
          Eval 1
        </text>
        <text x={padL + plotW} y={h - 6} textAnchor="end" fontSize="7.6" fill="var(--ml-text-muted)">
          {`Eval ${maxEval}`}
        </text>
      </svg>
    </div>
  );
}

function ParetoScatterCard({
  points,
  history,
}: {
  points: readonly RobustOptParetoPoint[];
  history: readonly RobustOptHistoryPoint[];
}) {
  const allValid = history.filter(
    (p) =>
      p.worstReturnLossDb !== null &&
      Number.isFinite(p.worstReturnLossDb) &&
      p.worstInsertionLossDb !== null &&
      Number.isFinite(p.worstInsertionLossDb)
  );
  const w = 340;
  const h = 148;
  const padL = 44;
  const padR = 12;
  const padT = 14;
  const padB = 26;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  if (allValid.length === 0) {
    return (
      <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-2">
        <div className="text-[10px] font-semibold text-[var(--ml-text-primary)]">
          Bounded Pareto Sample (RL vs. IL)
        </div>
        <div className="flex h-[108px] items-center justify-center text-[9.5px] text-[var(--ml-text-muted)]">
          Insufficient valid RL/IL pairs to plot trade-off scatter.
        </div>
      </div>
    );
  }

  const rls = allValid.map((p) => p.worstReturnLossDb!);
  const ils = allValid.map((p) => p.worstInsertionLossDb!);
  let minRl = Math.min(...rls);
  let maxRl = Math.max(...rls);
  let minIl = Math.min(...ils);
  let maxIl = Math.max(...ils);
  if (Math.abs(maxRl - minRl) < 1e-6) { minRl -= 1; maxRl += 1; }
  if (Math.abs(maxIl - minIl) < 1e-6) { minIl -= 0.2; maxIl += 0.2; }
  const xOf = (rl: number) => padL + ((rl - minRl) / (maxRl - minRl)) * plotW;
  const yOf = (il: number) => padT + plotH - ((il - minIl) / (maxIl - minIl)) * plotH;

  const paretoPath = points
    .map((p) => `${xOf(p.worstReturnLossDb).toFixed(1)},${yOf(p.worstInsertionLossDb).toFixed(1)}`)
    .join(' ');

  return (
    <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-2 space-y-1">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold text-[var(--ml-text-primary)]">
          Sampled Trade-Off (Worst RL ↑ vs. Worst IL ↓)
        </span>
        <span className="text-[8.5px] text-[var(--ml-text-muted)]">
          Evaluated subset only (not full frontier)
        </span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto block" role="img" aria-label="Sampled RL versus IL Pareto scatter">
        <rect x={padL} y={padT} width={plotW} height={plotH} fill="var(--ml-bg-subtle)" stroke="var(--ml-border)" strokeWidth="0.6" />
        {allValid.map((p) => (
          <circle
            key={p.evalIndex}
            cx={xOf(p.worstReturnLossDb!)}
            cy={yOf(p.worstInsertionLossDb!)}
            r="2.2"
            fill={p.feasible ? 'rgba(16,185,129,0.5)' : 'rgba(239,68,68,0.45)'}
          >
            <title>{`#${p.evalIndex}: RL=${p.worstReturnLossDb!.toFixed(2)} dB, IL=${p.worstInsertionLossDb!.toFixed(2)} dB (${p.feasible ? 'feasible' : 'infeasible'})`}</title>
          </circle>
        ))}
        {points.length > 1 && (
          <polyline points={paretoPath} fill="none" stroke="var(--ml-accent)" strokeWidth="1.5" strokeDasharray="3 2" />
        )}
        {points.map((p) => (
          <circle
            key={`pf-${p.evalIndex}`}
            cx={xOf(p.worstReturnLossDb)}
            cy={yOf(p.worstInsertionLossDb)}
            r="3.2"
            fill="var(--ml-accent)"
            stroke="#ffffff"
            strokeWidth="0.8"
          >
            <title>{`Non-dominated #${p.evalIndex}: RL=${p.worstReturnLossDb.toFixed(2)} dB, IL=${p.worstInsertionLossDb.toFixed(2)} dB`}</title>
          </circle>
        ))}
        <text x={padL - 4} y={padT + 8} textAnchor="end" fontSize="7.4" fill="var(--ml-text-muted)">
          {`${maxIl.toFixed(2)} dB`}
        </text>
        <text x={padL - 4} y={padT + plotH} textAnchor="end" fontSize="7.4" fill="var(--ml-text-muted)">
          {`${minIl.toFixed(2)} dB`}
        </text>
        <text x={padL} y={h - 6} textAnchor="start" fontSize="7.4" fill="var(--ml-text-muted)">
          {`${minRl.toFixed(1)} dB`}
        </text>
        <text x={padL + plotW} y={h - 6} textAnchor="end" fontSize="7.4" fill="var(--ml-text-muted)">
          {`${maxRl.toFixed(1)} dB (RL)`}
        </text>
      </svg>
    </div>
  );
}

function BeforeAfterBars({ result }: { result: RobustOptimizationResult }) {
  const orig = result.originalEvaluation?.metrics;
  const best = result.bestFeasibleEvaluation?.metrics;
  if (!orig || !best) return null;

  const items: ReadonlyArray<{ label: string; before: number | null; after: number | null; unit: string }> = [
    { label: 'Worst RL', before: orig.worstReturnLossDb, after: best.worstReturnLossDb, unit: 'dB' },
    { label: 'Worst IL', before: orig.worstInsertionLossDb, after: best.worstInsertionLossDb, unit: 'dB' },
    { label: 'Worst G_T', before: orig.worstTransducerGainDb, after: best.worstTransducerGainDb, unit: 'dB' },
    { label: 'Worst NF', before: orig.worstNoiseFigureDb, after: best.worstNoiseFigureDb, unit: 'dB' },
  ].filter((x) => x.before !== null || x.after !== null);

  if (items.length === 0) return null;

  return (
    <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-2 space-y-1.5">
      <div className="text-[10px] font-semibold text-[var(--ml-text-primary)]">
        Worst-Case RF Performance: Original vs. Best Feasible
      </div>
      <div className="space-y-1.5">
        {items.map((it) => {
          const maxAbs = Math.max(1, Math.abs(it.before ?? 0), Math.abs(it.after ?? 0));
          const bPct = Math.min(100, (Math.abs(it.before ?? 0) / maxAbs) * 100);
          const aPct = Math.min(100, (Math.abs(it.after ?? 0) / maxAbs) * 100);
          return (
            <div key={it.label} className="space-y-0.5 text-[9px]">
              <div className="flex justify-between font-mono text-[var(--ml-text-secondary)]">
                <span className="font-sans font-medium text-[var(--ml-text-primary)]">{it.label}</span>
                <span>
                  {it.before !== null ? `${it.before.toFixed(2)} ${it.unit}` : '—'} →{' '}
                  <strong className="text-[var(--ml-text-primary)]">
                    {it.after !== null ? `${it.after.toFixed(2)} ${it.unit}` : '—'}
                  </strong>
                </span>
              </div>
              <div className="space-y-0.5">
                <div className="h-1.5 w-full rounded-sm bg-[var(--ml-bg-subtle)] overflow-hidden">
                  <div className="h-full bg-slate-400/70" style={{ width: `${bPct}%` }} />
                </div>
                <div className="h-1.5 w-full rounded-sm bg-[var(--ml-bg-subtle)] overflow-hidden">
                  <div className="h-full bg-emerald-500/80" style={{ width: `${aPct}%` }} />
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div className="text-[8.5px] text-[var(--ml-text-muted)]">
        Top bar: Original · Bottom bar: Best Feasible (bar lengths scaled by magnitude).
      </div>
    </div>
  );
}

export function RobustOptimizationSection({
  candidate,
  sweepConfig,
  modelMap,
  physicalTempK,
  noiseAccountingMode,
  toleranceConfig,
  envConfig,
  robustConfig,
  onChangeRobustConfig,
  onApplyOptimizedCandidate,
  onRobustReportChange,
}: RobustOptimizationSectionProps) {
  const [result, setResult] = useState<RobustOptimizationResult | null>(null);
  const [lastRunKey, setLastRunKey] = useState<string>('');
  const [running, setRunning] = useState(false);
  const cancelRef = useRef(false);

  const inputSignature = useMemo(
    () =>
      JSON.stringify({
        candidateId: candidate.id,
        robustConfig,
        modelMap,
        physicalTempK,
        noiseAccountingMode,
        envConfig,
        tolEntries: toleranceConfig?.entries ?? null,
      }),
    [candidate.id, envConfig, modelMap, noiseAccountingMode, physicalTempK, robustConfig, toleranceConfig]
  );

  const isStale = result !== null && lastRunKey !== inputSignature;

  const updateVariable = (id: string, patch: Partial<RobustOptDecisionVariable>) => {
    onChangeRobustConfig({
      ...robustConfig,
      variables: robustConfig.variables.map((v) => (v.id === id ? { ...v, ...patch } : v)),
    });
  };

  const updateConstraint = (id: string, patch: Partial<RobustOptConstraint>) => {
    onChangeRobustConfig({
      ...robustConfig,
      constraints: robustConfig.constraints.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    });
  };

  const updateWeight = (k: keyof RobustOptObjectiveWeights, value: number) => {
    onChangeRobustConfig({
      ...robustConfig,
      weights: { ...robustConfig.weights, [k]: value },
    });
  };

  const handleRun = () => {
    cancelRef.current = false;
    setRunning(true);
    // Run asynchronously on next frame so UI updates running state cleanly
    requestAnimationFrame(() => {
      try {
        const res = runRobustOptimization({
          candidate,
          sweepConfig,
          modelMap,
          config: robustConfig,
          envConfig,
          tolConfig: toleranceConfig,
          physicalTempK,
          noiseAccountingMode,
          shouldCancel: () => cancelRef.current,
        });
        setResult(res);
        setLastRunKey(inputSignature);
        onRobustReportChange?.(res.ok ? res.reportSummary : null);
      } finally {
        setRunning(false);
      }
    });
  };

  const handleCancel = () => {
    cancelRef.current = true;
  };

  const handleReset = () => {
    cancelRef.current = true;
    const def = createDefaultRobustOptimizationConfig(candidate, sweepConfig);
    onChangeRobustConfig(def);
    setResult(null);
    setLastRunKey('');
    onRobustReportChange?.(null);
  };

  const weightSum = Object.values(robustConfig.weights).reduce((a, b) => a + (Number.isFinite(b) ? Math.max(0, b) : 0), 0);

  return (
    <section
      aria-label="Robust RF Matching Network Optimization"
      className="rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)]/35 p-2 space-y-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Sliders className="h-3.5 w-3.5 text-[var(--ml-accent)]" aria-hidden="true" />
          <div>
            <h4 className="text-[11px] font-semibold text-[var(--ml-text-primary)]">
              Robust Multi-Condition Optimization
            </h4>
            <p className="text-[9.5px] text-[var(--ml-text-muted)]">
              Bounded deterministic search across nominal, frequency, temperature, and tolerance scenarios using existing RF engines.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {running ? (
            <button
              type="button"
              onClick={handleCancel}
              className="inline-flex min-h-[24px] items-center gap-1 rounded border border-rose-500/50 bg-rose-500/15 px-2 text-[9.5px] font-medium text-rose-700 dark:text-rose-200 cursor-pointer"
            >
              <Square className="h-2.5 w-2.5" aria-hidden="true" />
              <span>Cancel</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleRun}
              className="inline-flex min-h-[24px] items-center gap-1 rounded border border-[var(--ml-accent)] bg-[var(--ml-accent)] px-2.5 text-[9.5px] font-semibold text-white hover:opacity-90 cursor-pointer"
            >
              <Play className="h-2.5 w-2.5" aria-hidden="true" />
              <span>Run Robust Optimization</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex min-h-[24px] items-center gap-1 rounded border border-[var(--ml-border-strong)] bg-[var(--ml-bg-surface)] px-2 text-[9px] font-medium text-[var(--ml-text-secondary)] hover:border-[var(--ml-accent)] cursor-pointer"
          >
            <RotateCcw className="h-2.5 w-2.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Scenario, Objective, Algorithm & Budget */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
        <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-2 space-y-1.5 text-[9.5px]">
          <div className="text-[10px] font-semibold text-[var(--ml-text-primary)]">
            Scenario &amp; Objective
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <label className="space-y-0.5">
              <span className="text-[var(--ml-text-muted)]">Scenario Mode</span>
              <select
                value={robustConfig.scenarioMode}
                onChange={(e) =>
                  onChangeRobustConfig({
                    ...robustConfig,
                    scenarioMode: e.target.value as RobustOptScenarioMode,
                  })
                }
                className="w-full rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1 py-0.5"
              >
                <option value="nominal">Nominal</option>
                <option value="frequency">Frequency Sweep</option>
                <option value="environmental">Environmental (f × T)</option>
                <option value="tolerance">Tolerance (Monte Carlo)</option>
                <option value="combined">Combined (f × T × Tol)</option>
              </select>
            </label>
            <label className="space-y-0.5">
              <span className="text-[var(--ml-text-muted)]">Objective Function</span>
              <select
                value={robustConfig.objectiveKind}
                onChange={(e) =>
                  onChangeRobustConfig({
                    ...robustConfig,
                    objectiveKind: e.target.value as RobustOptObjectiveKind,
                  })
                }
                className="w-full rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1 py-0.5"
              >
                <option value="min-worst-reflection">Min Worst Reflection (Max RL)</option>
                <option value="max-worst-transducer-gain">Max Worst Transducer Gain</option>
                <option value="min-worst-insertion-loss">Min Worst Insertion Loss</option>
                <option value="max-min-bandwidth">Max Minimum Bandwidth</option>
                <option value="min-worst-noise-figure">Min Worst Thermal NF</option>
                <option value="max-manufacturing-yield">Max Manufacturing Yield</option>
                <option value="weighted-multi-objective">Weighted Multi-Objective</option>
              </select>
            </label>
            <label className="space-y-0.5">
              <span className="text-[var(--ml-text-muted)]">Objective Statistic</span>
              <select
                value={robustConfig.objectiveStatistic}
                onChange={(e) =>
                  onChangeRobustConfig({
                    ...robustConfig,
                    objectiveStatistic: e.target.value as RobustOptObjectiveStatistic,
                  })
                }
                className="w-full rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1 py-0.5"
              >
                <option value="worst-case">Worst-Case</option>
                <option value="mean">Mean</option>
                <option value="percentile-95">95th Percentile (IL/NF)</option>
                <option value="yield">Yield Mode</option>
              </select>
            </label>
            <label className="space-y-0.5">
              <span className="text-[var(--ml-text-muted)]">Compliance Mode</span>
              <select
                value={robustConfig.complianceMode}
                onChange={(e) =>
                  onChangeRobustConfig({
                    ...robustConfig,
                    complianceMode: e.target.value as RobustOptComplianceMode,
                  })
                }
                className="w-full rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1 py-0.5"
              >
                <option value="all-valid-points">All valid points</option>
                <option value="fraction-threshold">Fraction threshold (%)</option>
              </select>
            </label>
          </div>

          {robustConfig.objectiveKind === 'weighted-multi-objective' && (
            <div className="pt-1 border-t border-[var(--ml-border-subtle)] space-y-1">
              <div className="text-[9px] text-[var(--ml-text-muted)]">
                Normalized Weights (sum = {weightSum.toFixed(2)}; divided by reference scales)
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    ['reflection', 'RL'],
                    ['transducerGain', 'G_T'],
                    ['insertionLoss', 'IL'],
                    ['bandwidth', 'BW'],
                    ['noiseFigure', 'NF'],
                    ['yield', 'Yield'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="flex items-center justify-between gap-1 text-[9px]">
                    <span>{label}</span>
                    <input
                      type="number"
                      step="0.1"
                      min={0}
                      value={robustConfig.weights[key]}
                      onChange={(e) => updateWeight(key, Number(e.target.value))}
                      className="w-12 rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1 py-0.5 font-mono"
                    />
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-2 space-y-1.5 text-[9.5px]">
          <div className="text-[10px] font-semibold text-[var(--ml-text-primary)]">
            Search Algorithm &amp; Budget
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            <label className="space-y-0.5 col-span-2">
              <span className="text-[var(--ml-text-muted)]">Algorithm</span>
              <select
                value={robustConfig.algorithm}
                onChange={(e) =>
                  onChangeRobustConfig({
                    ...robustConfig,
                    algorithm: e.target.value as RobustOptAlgorithmKind,
                  })
                }
                className="w-full rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1 py-0.5"
              >
                <option value="coarse-to-fine">Coarse-to-Fine Local</option>
                <option value="coordinate-search">Coordinate Search</option>
                <option value="multi-start-coordinate">Multi-Start Coordinate</option>
              </select>
            </label>
            <label className="space-y-0.5">
              <span className="text-[var(--ml-text-muted)]">Max Evals</span>
              <input
                type="number"
                min={MIN_ROBUST_OPT_EVALUATIONS}
                max={MAX_ROBUST_OPT_EVALUATIONS}
                value={robustConfig.budget.maxEvaluations}
                onChange={(e) =>
                  onChangeRobustConfig({
                    ...robustConfig,
                    budget: { ...robustConfig.budget, maxEvaluations: Math.round(Number(e.target.value)) },
                  })
                }
                className="w-full rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1 py-0.5 font-mono"
              />
            </label>
            <label className="space-y-0.5">
              <span className="text-[var(--ml-text-muted)]">Max Iters</span>
              <input
                type="number"
                min={MIN_ROBUST_OPT_ITERATIONS}
                max={MAX_ROBUST_OPT_ITERATIONS}
                value={robustConfig.budget.maxIterations}
                onChange={(e) =>
                  onChangeRobustConfig({
                    ...robustConfig,
                    budget: { ...robustConfig.budget, maxIterations: Math.round(Number(e.target.value)) },
                  })
                }
                className="w-full rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1 py-0.5 font-mono"
              />
            </label>
            <label className="space-y-0.5">
              <span className="text-[var(--ml-text-muted)]">Seed</span>
              <input
                type="number"
                value={robustConfig.budget.seed}
                onChange={(e) =>
                  onChangeRobustConfig({
                    ...robustConfig,
                    budget: { ...robustConfig.budget, seed: Math.round(Number(e.target.value)) },
                  })
                }
                className="w-full rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1 py-0.5 font-mono"
              />
            </label>
            <label className="space-y-0.5">
              <span className="text-[var(--ml-text-muted)]">f Cap</span>
              <input
                type="number"
                min={1}
                max={MAX_ROBUST_OPT_FREQ_POINTS}
                value={robustConfig.budget.maxFreqPoints}
                onChange={(e) =>
                  onChangeRobustConfig({
                    ...robustConfig,
                    budget: { ...robustConfig.budget, maxFreqPoints: Math.round(Number(e.target.value)) },
                  })
                }
                className="w-full rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1 py-0.5 font-mono"
              />
            </label>
            <label className="space-y-0.5">
              <span className="text-[var(--ml-text-muted)]">T Cap</span>
              <input
                type="number"
                min={1}
                max={MAX_ROBUST_OPT_TEMP_POINTS}
                value={robustConfig.budget.maxTempPoints}
                onChange={(e) =>
                  onChangeRobustConfig({
                    ...robustConfig,
                    budget: { ...robustConfig.budget, maxTempPoints: Math.round(Number(e.target.value)) },
                  })
                }
                className="w-full rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1 py-0.5 font-mono"
              />
            </label>
            <label className="space-y-0.5">
              <span className="text-[var(--ml-text-muted)]">MC Cap</span>
              <input
                type="number"
                min={1}
                max={MAX_ROBUST_OPT_TOL_SAMPLES}
                value={robustConfig.budget.maxToleranceSamples}
                onChange={(e) =>
                  onChangeRobustConfig({
                    ...robustConfig,
                    budget: { ...robustConfig.budget, maxToleranceSamples: Math.round(Number(e.target.value)) },
                  })
                }
                className="w-full rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1 py-0.5 font-mono"
              />
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <label className="inline-flex items-center gap-1">
              <input
                type="checkbox"
                checked={robustConfig.evaluatePreferredValues}
                onChange={(e) =>
                  onChangeRobustConfig({
                    ...robustConfig,
                    evaluatePreferredValues: e.target.checked,
                  })
                }
              />
              <span>Evaluate E-Series Preferred Variant</span>
            </label>
            <label className="inline-flex items-center gap-1">
              <input
                type="checkbox"
                checked={robustConfig.enforceSrfMargin}
                onChange={(e) =>
                  onChangeRobustConfig({
                    ...robustConfig,
                    enforceSrfMargin: e.target.checked,
                  })
                }
              />
              <span>Enforce SRF/f_max ≥ {robustConfig.minSrfRatio.toFixed(1)}</span>
            </label>
          </div>
        </div>
      </div>

      {/* Decision Variables & Bounds */}
      <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-2 space-y-1">
        <div className="text-[10px] font-semibold text-[var(--ml-text-primary)]">
          Decision Variables, Bounds &amp; Preferred-Value Series
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[9.5px] border-collapse">
            <thead>
              <tr className="border-b border-[var(--ml-border-subtle)] text-left text-[var(--ml-text-muted)]">
                <th className="py-1 pr-2">Opt</th>
                <th className="py-1 pr-2">Variable</th>
                <th className="py-1 pr-2">Nominal</th>
                <th className="py-1 pr-2">Lower Bound ({robustConfig.variables[0]?.unit ? 'SI' : ''})</th>
                <th className="py-1 pr-2">Upper Bound (SI)</th>
                <th className="py-1">E-Series</th>
              </tr>
            </thead>
            <tbody>
              {robustConfig.variables.map((v) => {
                const canESeries =
                  v.field === 'inductanceH' || v.field === 'capacitanceF' || v.field === 'resistanceOhm';
                return (
                  <tr key={v.id} className="border-b border-[var(--ml-border-subtle)]/50">
                    <td className="py-1 pr-2">
                      <input
                        type="checkbox"
                        checked={v.enabled}
                        onChange={(e) => updateVariable(v.id, { enabled: e.target.checked })}
                      />
                    </td>
                    <td className="py-1 pr-2 font-medium text-[var(--ml-text-primary)]">
                      {v.elementLabel}.{v.field}
                    </td>
                    <td className="py-1 pr-2 font-mono">{fmtEng(v.nominalValue, v.unit)}</td>
                    <td className="py-1 pr-2">
                      <input
                        type="number"
                        step="any"
                        value={v.lowerBound}
                        onChange={(e) => updateVariable(v.id, { lowerBound: Number(e.target.value) })}
                        className="w-24 rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1 py-0.5 font-mono text-[9px]"
                      />
                    </td>
                    <td className="py-1 pr-2">
                      <input
                        type="number"
                        step="any"
                        value={v.upperBound}
                        onChange={(e) => updateVariable(v.id, { upperBound: Number(e.target.value) })}
                        className="w-24 rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1 py-0.5 font-mono text-[9px]"
                      />
                    </td>
                    <td className="py-1">
                      {canESeries ? (
                        <select
                          value={v.preferredSeries ?? ''}
                          onChange={(e) =>
                            updateVariable(v.id, {
                              preferredSeries: e.target.value ? (e.target.value as ESeriesName) : null,
                            })
                          }
                          className="rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1 py-0.5 text-[9px]"
                        >
                          {E_SERIES_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-[var(--ml-text-muted)]">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* RF Acceptance Constraints */}
      <details className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] px-2 py-1 text-[9.5px]">
        <summary className="cursor-pointer font-semibold text-[var(--ml-text-primary)]">
          RF Acceptance Constraints ({robustConfig.constraints.filter((c) => c.enabled).length} active)
        </summary>
        <div className="mt-1.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {robustConfig.constraints.map((cr) => (
            <div key={cr.id} className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={cr.enabled}
                onChange={(e) => updateConstraint(cr.id, { enabled: e.target.checked })}
              />
              <span className="flex-1 truncate text-[var(--ml-text-primary)]">{cr.label}</span>
              <span className="text-[var(--ml-text-muted)]">{cr.operator === 'gte' ? '≥' : '≤'}</span>
              <input
                type="number"
                step="any"
                value={cr.threshold}
                onChange={(e) => updateConstraint(cr.id, { threshold: Number(e.target.value) })}
                className="w-16 rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1 py-0.5 font-mono text-[9px]"
              />
              <span className="w-6 text-[var(--ml-text-muted)]">{cr.unit}</span>
            </div>
          ))}
        </div>
      </details>

      {isStale && (
        <div className="flex items-center gap-1.5 rounded border border-amber-500/35 bg-amber-500/10 px-2 py-1 text-[9.5px] text-amber-800 dark:text-amber-200">
          <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Optimization configuration changed since last run. Re-run to refresh comparison and reports.</span>
        </div>
      )}

      {result && !result.ok && (
        <div role="alert" className="rounded border border-rose-500/40 bg-rose-500/10 p-2 text-[9.5px] text-rose-800 dark:text-rose-200">
          <div className="font-semibold">Validation Error</div>
          <ul className="list-disc pl-4">
            {result.errors.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        </div>
      )}

      {result && result.ok && (
        <div className="space-y-2">
          {/* Termination & Feasibility Banner */}
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded border p-2 text-[9.5px] ${
              result.bestFeasibleEvaluation
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200'
                : 'border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200'
            }`}
          >
            <div className="space-y-0.5">
              <div className="flex items-center gap-1 font-semibold">
                {result.bestFeasibleEvaluation ? (
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  Termination: {result.terminationReason} · {result.evaluationsPerformed} evals ({result.cacheHits} cached) · {result.iterationsCompleted} iters
                </span>
              </div>
              <div>{result.terminationMessage}</div>
            </div>
            {result.optimizedCandidate && onApplyOptimizedCandidate && (
              <button
                type="button"
                onClick={() => onApplyOptimizedCandidate(result.optimizedCandidate!)}
                className="rounded border border-emerald-600/50 bg-emerald-600 px-2 py-1 text-[9.5px] font-semibold text-white hover:opacity-90 cursor-pointer"
              >
                Apply Best Feasible Design
              </button>
            )}
          </div>

          {result.warnings.length > 0 && (
            <div className="rounded border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[9px] text-amber-800 dark:text-amber-200 space-y-0.5">
              {result.warnings.map((w, i) => (
                <div key={i}>• {w}</div>
              ))}
            </div>
          )}

          {/* Visualizations */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-2">
            <ConvergenceChart history={result.history} />
            <ParetoScatterCard points={result.paretoSample} history={result.history} />
            <BeforeAfterBars result={result} />
          </div>

          {/* Nominal vs. Robust Comparison */}
          <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-2 space-y-1">
            <div className="text-[10px] font-semibold text-[var(--ml-text-primary)]">
              Nominal vs. Robust Candidate Comparison
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-[9.5px] border-collapse">
                <thead>
                  <tr className="border-b border-[var(--ml-border-subtle)] text-left text-[var(--ml-text-muted)]">
                    <th className="py-1 pr-2">Candidate</th>
                    <th className="py-1 pr-2">Feasible</th>
                    <th className="py-1 pr-2">Obj Score (↓)</th>
                    <th className="py-1 pr-2">Nom RL</th>
                    <th className="py-1 pr-2">Worst RL</th>
                    <th className="py-1 pr-2">Worst IL</th>
                    <th className="py-1 pr-2">Worst G_T</th>
                    <th className="py-1 pr-2">Worst NF</th>
                    <th className="py-1 pr-2">Env %</th>
                    <th className="py-1">Yield %</th>
                  </tr>
                </thead>
                <tbody>
                  {result.comparison.map((row) => (
                    <tr key={row.role} className="border-b border-[var(--ml-border-subtle)]/50 font-mono">
                      <td className="py-1 pr-2 font-sans font-medium text-[var(--ml-text-primary)]">
                        {row.label}
                      </td>
                      <td className={`py-1 pr-2 font-sans font-semibold ${row.feasible ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                        {row.feasible ? 'Yes' : `No (${row.failedConstraintCount})`}
                      </td>
                      <td className="py-1 pr-2">
                        {row.objectiveScore !== null ? row.objectiveScore.toFixed(4) : '—'}
                      </td>
                      <td className="py-1 pr-2">{fmtDb(row.metrics.nominalReturnLossDb)}</td>
                      <td className="py-1 pr-2">{fmtDb(row.metrics.worstReturnLossDb)}</td>
                      <td className="py-1 pr-2">{fmtDb(row.metrics.worstInsertionLossDb)}</td>
                      <td className="py-1 pr-2">{fmtDb(row.metrics.worstTransducerGainDb)}</td>
                      <td className="py-1 pr-2">{fmtDb(row.metrics.worstNoiseFigureDb)}</td>
                      <td className="py-1 pr-2">
                        {row.metrics.envCompliancePct !== null ? `${row.metrics.envCompliancePct.toFixed(1)}%` : '—'}
                      </td>
                      <td className="py-1">
                        {row.metrics.manufacturingYieldPct !== null ? `${row.metrics.manufacturingYieldPct.toFixed(1)}%` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Variable Deltas */}
          <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-2 space-y-1">
            <div className="text-[10px] font-semibold text-[var(--ml-text-primary)]">
              Component Value Changes (Original → Optimized → Preferred E-Series)
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-[9.5px] border-collapse">
                <thead>
                  <tr className="border-b border-[var(--ml-border-subtle)] text-left text-[var(--ml-text-muted)]">
                    <th className="py-1 pr-2">Variable</th>
                    <th className="py-1 pr-2">Original</th>
                    <th className="py-1 pr-2">Optimized</th>
                    <th className="py-1 pr-2">Δ %</th>
                    <th className="py-1">Preferred E-Series (Δ%)</th>
                  </tr>
                </thead>
                <tbody>
                  {result.variableDeltas.map((d) => (
                    <tr key={d.variableId} className="border-b border-[var(--ml-border-subtle)]/50 font-mono">
                      <td className="py-1 pr-2 font-sans text-[var(--ml-text-primary)]">
                        {d.elementLabel}.{d.field}
                      </td>
                      <td className="py-1 pr-2">{fmtEng(d.originalNominal, d.unit)}</td>
                      <td className="py-1 pr-2">{fmtEng(d.optimizedValue, d.unit)}</td>
                      <td className="py-1 pr-2">{`${d.relativeDeltaPct >= 0 ? '+' : ''}${d.relativeDeltaPct.toFixed(2)}%`}</td>
                      <td className="py-1">
                        {d.preferredValue !== null
                          ? `${fmtEng(d.preferredValue, d.unit)} (${d.preferredDeviationPct?.toFixed(2) ?? '—'}%)`
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {result.bestFeasibleEvaluation?.metrics.worstFreqHz != null && (
              <div className="text-[8.5px] text-[var(--ml-text-muted)]">
                Worst operating point: f = {formatFrequencyHz(result.bestFeasibleEvaluation.metrics.worstFreqHz)}
                {result.bestFeasibleEvaluation.metrics.worstTempC != null
                  ? `, T = ${result.bestFeasibleEvaluation.metrics.worstTempC.toFixed(1)} °C`
                  : ''}
                .
              </div>
            )}
          </div>

          <details className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] px-2 py-1 text-[9px] text-[var(--ml-text-secondary)]">
            <summary className="inline-flex items-center gap-1 cursor-pointer font-semibold text-[var(--ml-text-primary)]">
              <Info className="h-3 w-3" aria-hidden="true" />
              <span>Robust Optimization Assumptions &amp; Limitations</span>
            </summary>
            <ul className="mt-1 list-disc pl-4 space-y-0.5">
              {result.assumptions.map((a, i) => <li key={`roa-${i}`}>{a}</li>)}
              {result.limitations.map((l, i) => <li key={`rol-${i}`}>{l}</li>)}
            </ul>
          </details>
        </div>
      )}
    </section>
  );
}
