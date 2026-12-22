import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, Play, RotateCcw } from 'lucide-react';
import type { MatchingElementModelMap } from '../../types/virtualLabComponentModels';
import type {
  MatchingNetworkCandidate,
  MatchingSweepConfig,
} from '../../types/virtualLabMatching';
import type {
  ComponentToleranceEntry,
  ESeriesName,
  MetricStatistics,
  ToleranceAnalysisConfig,
  ToleranceAnalysisResult,
  ToleranceHistogramBin,
  ToleranceMetricKey,
  ToleranceReportSummary,
  ToleranceUnit,
} from '../../types/virtualLabTolerance';
import { formatFrequencyHz } from '../../features/virtual-lab/complexImpedance';
import {
  DEFAULT_TOLERANCE_SAMPLES,
  MAX_TOLERANCE_SAMPLES,
  MAX_TOLERANCE_SWEEP_POINTS,
  MIN_TOLERANCE_SAMPLES,
  MIN_TOLERANCE_SWEEP_POINTS,
  createDefaultToleranceConfig,
  runToleranceAnalysis,
  selectNearestESeriesValue,
} from '../../features/virtual-lab/toleranceAnalysis';

interface ToleranceAnalysisSectionProps {
  candidate: MatchingNetworkCandidate;
  sweepConfig: MatchingSweepConfig;
  modelMap: MatchingElementModelMap;
  physicalTempK: number;
  noiseAccountingMode: 'component-thermal' | 'equivalent-noise-parameters' | 'none';
  toleranceConfig: ToleranceAnalysisConfig;
  onChangeToleranceConfig: (next: ToleranceAnalysisConfig) => void;
  onToleranceReportChange?: (summary: ToleranceReportSummary | null) => void;
}

const E_SERIES_OPTIONS: ReadonlyArray<{ value: '' | ESeriesName; label: string }> = [
  { value: '', label: 'None' },
  { value: 'E12', label: 'E12 (10%)' },
  { value: 'E24', label: 'E24 (5%)' },
  { value: 'E48', label: 'E48 (2%)' },
  { value: 'E96', label: 'E96 (1%)' },
];

function fmtValue(v: number | null | undefined, unit: 'dB' | 'Hz', isInf = false): string {
  if (isInf) return '∞ dB';
  if (v === null || v === undefined || Number.isNaN(v)) return '—';
  if (!Number.isFinite(v)) return v > 0 ? '∞' : '−∞';
  return unit === 'Hz' ? formatFrequencyHz(v) : `${v.toFixed(2)} dB`;
}

function fmtEngineeringValue(value: number, unit: ToleranceUnit): string {
  if (!Number.isFinite(value)) return '—';
  if (unit === 'H') {
    if (Math.abs(value) >= 1e-6) return `${(value * 1e6).toFixed(3)} µH`;
    if (Math.abs(value) >= 1e-9) return `${(value * 1e9).toFixed(3)} nH`;
    return `${(value * 1e12).toFixed(2)} pH`;
  }
  if (unit === 'F') {
    if (Math.abs(value) >= 1e-9) return `${(value * 1e9).toFixed(3)} nF`;
    if (Math.abs(value) >= 1e-12) return `${(value * 1e12).toFixed(3)} pF`;
    return `${(value * 1e15).toFixed(2)} fF`;
  }
  if (unit === 'Ω') return `${value.toFixed(3)} Ω`;
  if (unit === 'deg') return `${value.toFixed(2)}°`;
  return value.toPrecision(4);
}

function HistogramCard({
  title,
  stats,
  bins,
  accentColor,
}: {
  title: string;
  stats: MetricStatistics;
  bins: readonly ToleranceHistogramBin[];
  accentColor: string;
}) {
  const w = 320;
  const h = 112;
  const padL = 28;
  const padR = 10;
  const padT = 14;
  const padB = 22;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  if (bins.length === 0) {
    return (
      <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-1.5">
        <div className="text-[9px] font-semibold text-[var(--ml-text-primary)]">{title}</div>
        <div className="flex h-[84px] items-center justify-center text-[9px] text-[var(--ml-text-muted)]">
          No finite valid samples available (invalid: {stats.invalidCount}, non-finite: {stats.nonFiniteCount}).
        </div>
      </div>
    );
  }

  const xMin = bins[0].binStart;
  const xMax = bins[bins.length - 1].binEnd;
  const isDegenerate = Math.abs(xMax - xMin) <= 1e-12;
  const maxCount = Math.max(1, ...bins.map((b) => b.count));

  const xOf = (val: number) =>
    isDegenerate ? padL + plotW / 2 : padL + ((val - xMin) / (xMax - xMin)) * plotW;

  const fmtTick = (v: number) =>
    stats.unit === 'Hz' ? formatFrequencyHz(v) : v.toFixed(1);

  return (
    <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-1.5">
      <div className="flex items-center justify-between gap-1 text-[9px] mb-0.5">
        <span className="font-semibold text-[var(--ml-text-primary)]">{title}</span>
        <span className="font-mono text-[8.5px] text-[var(--ml-text-muted)]">
          n={stats.validCount}
          {stats.nonFiniteCount > 0 ? ` · ${stats.nonFiniteCount} non-finite` : ''}
        </span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto" role="img" aria-label={`${title} histogram`}>
        {isDegenerate ? (
          <rect
            x={padL + plotW / 2 - 14}
            y={padT}
            width={28}
            height={plotH}
            fill={accentColor}
            fillOpacity={0.75}
            rx={1}
          />
        ) : (
          bins.map((b, i) => {
            const x1 = xOf(b.binStart);
            const x2 = xOf(b.binEnd);
            const barH = (b.count / maxCount) * plotH;
            return (
              <rect
                key={i}
                x={x1 + 0.5}
                y={padT + plotH - barH}
                width={Math.max(1, x2 - x1 - 1)}
                height={barH}
                fill={accentColor}
                fillOpacity={0.68}
              />
            );
          })
        )}

        {/* Percentile markers: P5, P50, P95 */}
        {stats.p5 !== null && !isDegenerate && (
          <line x1={xOf(stats.p5)} y1={padT} x2={xOf(stats.p5)} y2={padT + plotH} stroke="#f59e0b" strokeDasharray="2 2" strokeWidth={1} />
        )}
        {stats.p50 !== null && !isDegenerate && (
          <line x1={xOf(stats.p50)} y1={padT} x2={xOf(stats.p50)} y2={padT + plotH} stroke="#10b981" strokeWidth={1.3} />
        )}
        {stats.p95 !== null && !isDegenerate && (
          <line x1={xOf(stats.p95)} y1={padT} x2={xOf(stats.p95)} y2={padT + plotH} stroke="#f59e0b" strokeDasharray="2 2" strokeWidth={1} />
        )}

        {/* Nominal marker */}
        {stats.nominalValue !== null &&
          Number.isFinite(stats.nominalValue) &&
          stats.nominalValue >= xMin &&
          stats.nominalValue <= xMax && (
            <line
              x1={xOf(stats.nominalValue)}
              y1={padT - 3}
              x2={xOf(stats.nominalValue)}
              y2={padT + plotH}
              stroke="#ef4444"
              strokeWidth={1.4}
            />
          )}

        <line x1={padL} y1={padT + plotH} x2={w - padR} y2={padT + plotH} stroke="var(--ml-border-strong)" strokeWidth={0.7} />
        <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="var(--ml-border-strong)" strokeWidth={0.7} />
        <text x={padL} y={h - 6} fontSize={7} fill="var(--ml-text-muted)">
          {fmtTick(xMin)}
        </text>
        <text x={w - padR} y={h - 6} textAnchor="end" fontSize={7} fill="var(--ml-text-muted)">
          {fmtTick(xMax)}
        </text>
        <text x={padL - 3} y={padT + 6} textAnchor="end" fontSize={7} fill="var(--ml-text-muted)">
          {maxCount}
        </text>
        <text x={w - padR} y={padT - 3} textAnchor="end" fontSize={6.5} fill="var(--ml-text-muted)">
          Nom (red) · P50 (green) · P5/P95 (amber)
        </text>
      </svg>
    </div>
  );
}

export function ToleranceAnalysisSection({
  candidate,
  sweepConfig,
  modelMap,
  physicalTempK,
  noiseAccountingMode,
  toleranceConfig,
  onChangeToleranceConfig,
  onToleranceReportChange,
}: ToleranceAnalysisSectionProps) {
  const [result, setResult] = useState<ToleranceAnalysisResult | null>(null);
  const [sensitivityMetric, setSensitivityMetric] = useState<ToleranceMetricKey>('returnLossDb');
  const [isStale, setIsStale] = useState(false);

  const markDirty = (next: ToleranceAnalysisConfig) => {
    onChangeToleranceConfig(next);
    if (result) setIsStale(true);
  };

  const updateEntry = (entryId: string, updater: (e: ComponentToleranceEntry) => ComponentToleranceEntry) => {
    markDirty({
      ...toleranceConfig,
      entries: toleranceConfig.entries.map((e) => (e.id === entryId ? updater(e) : e)),
    });
  };

  const handleRun = () => {
    const res = runToleranceAnalysis({
      candidate,
      sweepConfig,
      modelMap,
      config: toleranceConfig,
      physicalTempK,
      noiseAccountingMode,
    });
    setResult(res);
    setIsStale(false);
    if (onToleranceReportChange) {
      onToleranceReportChange(res.ok ? res.reportSummary : null);
    }
  };

  const handleReset = () => {
    const fresh = createDefaultToleranceConfig(candidate, {
      targetReturnLossDb: sweepConfig.targetReturnLossDb,
      defaultPercent: 5,
      seed: 42,
      sampleCount: DEFAULT_TOLERANCE_SAMPLES,
    });
    onChangeToleranceConfig(fresh);
    setResult(null);
    setIsStale(false);
    if (onToleranceReportChange) onToleranceReportChange(null);
  };

  const rankedSensitivity = useMemo(() => {
    if (!result?.ok) return [];
    const filtered = result.sensitivity.filter(
      (s) => s.metric === sensitivityMetric && s.available && s.normalizedSensitivity !== null
    );
    return filtered.sort(
      (a, b) => Math.abs(b.normalizedSensitivity!) - Math.abs(a.normalizedSensitivity!)
    );
  }, [result, sensitivityMetric]);

  const boxPlotMetrics: readonly ToleranceMetricKey[] = [
    'returnLossDb',
    'insertionLossDb',
    'transducerGainDb',
    'noiseFigureDb',
  ];

  return (
    <div className="rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)]/20 p-2.5 space-y-2.5 text-[10px]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-[11px] font-semibold text-[var(--ml-text-primary)]">
            Tolerance &amp; Robustness (E-Series, Monte Carlo, Sensitivity &amp; Yield)
          </h4>
          <p className="text-[9.5px] text-[var(--ml-text-muted)]">
            Re-evaluates actual ABCD matrices, S-parameters, bandwidth &amp; Bosma thermal noise per sample. Nominal values are never modified silently.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 rounded border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-2 py-1 text-[9.5px] font-medium text-[var(--ml-text-secondary)] hover:bg-[var(--ml-bg-subtle)] cursor-pointer"
          >
            <RotateCcw className="h-2.5 w-2.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={handleRun}
            className="inline-flex items-center gap-1 rounded bg-[var(--ml-accent)] px-2.5 py-1 text-[9.5px] font-semibold text-[var(--ml-on-accent)] hover:bg-[var(--ml-accent-hover)] cursor-pointer"
          >
            <Play className="h-2.5 w-2.5" aria-hidden="true" />
            <span>Run Tolerance Analysis</span>
          </button>
        </div>
      </div>

      {/* Run Settings */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-2 text-[9.5px]">
        <label className="space-y-0.5">
          <span className="text-[var(--ml-text-muted)]">Seed (deterministic)</span>
          <input
            type="number"
            step={1}
            value={toleranceConfig.seed}
            onChange={(e) => markDirty({ ...toleranceConfig, seed: Math.trunc(Number(e.target.value) || 0) })}
            className="ml-input !min-h-[24px] w-full !px-1.5 !py-0 !text-[9.5px] font-mono"
          />
        </label>
        <label className="space-y-0.5">
          <span className="text-[var(--ml-text-muted)]">Samples ({MIN_TOLERANCE_SAMPLES}–{MAX_TOLERANCE_SAMPLES})</span>
          <input
            type="number"
            min={MIN_TOLERANCE_SAMPLES}
            max={MAX_TOLERANCE_SAMPLES}
            step={50}
            value={toleranceConfig.sampleCount}
            onChange={(e) =>
              markDirty({
                ...toleranceConfig,
                sampleCount: Math.max(
                  MIN_TOLERANCE_SAMPLES,
                  Math.min(MAX_TOLERANCE_SAMPLES, Math.round(Number(e.target.value) || DEFAULT_TOLERANCE_SAMPLES))
                ),
              })
            }
            className="ml-input !min-h-[24px] w-full !px-1.5 !py-0 !text-[9.5px] font-mono"
          />
        </label>
        <label className="space-y-0.5">
          <span className="text-[var(--ml-text-muted)]">Sweep Pts ({MIN_TOLERANCE_SWEEP_POINTS}–{MAX_TOLERANCE_SWEEP_POINTS})</span>
          <input
            type="number"
            min={MIN_TOLERANCE_SWEEP_POINTS}
            max={MAX_TOLERANCE_SWEEP_POINTS}
            step={4}
            value={toleranceConfig.sweepPoints}
            onChange={(e) =>
              markDirty({
                ...toleranceConfig,
                sweepPoints: Math.max(
                  MIN_TOLERANCE_SWEEP_POINTS,
                  Math.min(MAX_TOLERANCE_SWEEP_POINTS, Math.round(Number(e.target.value) || 31))
                ),
              })
            }
            className="ml-input !min-h-[24px] w-full !px-1.5 !py-0 !text-[9.5px] font-mono"
          />
        </label>
        <label className="space-y-0.5">
          <span className="text-[var(--ml-text-muted)]">Sens. Step Δ (%)</span>
          <input
            type="number"
            min={0.1}
            max={20}
            step={0.5}
            value={toleranceConfig.sensitivityPerturbationPct ?? 1}
            onChange={(e) =>
              markDirty({
                ...toleranceConfig,
                sensitivityPerturbationPct: Math.max(0.1, Math.min(20, Number(e.target.value) || 1)),
              })
            }
            className="ml-input !min-h-[24px] w-full !px-1.5 !py-0 !text-[9.5px] font-mono"
          />
        </label>
      </div>

      {/* Per-Component Tolerance Table */}
      <div className="overflow-x-auto rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)]">
        <table className="w-full text-left text-[9px] border-collapse">
          <thead>
            <tr className="border-b border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/40 text-[var(--ml-text-muted)]">
              <th className="py-1 px-1.5">On</th>
              <th className="py-1 px-1.5">Element (Nominal)</th>
              <th className="py-1 px-1.5">Mode</th>
              <th className="py-1 px-1.5">±Limit</th>
              <th className="py-1 px-1.5">Distribution</th>
              <th className="py-1 px-1.5">E-Series (opt-in)</th>
            </tr>
          </thead>
          <tbody>
            {toleranceConfig.entries.map((entry) => {
              const eSel =
                entry.eSeriesSelection && entry.nominalValue > 0
                  ? selectNearestESeriesValue(entry.nominalValue, entry.eSeriesSelection, entry.unit)
                  : null;
              return (
                <tr key={entry.id} className="border-b border-[var(--ml-border-subtle)]/60 last:border-b-0">
                  <td className="py-1 px-1.5">
                    <input
                      type="checkbox"
                      checked={entry.enabled}
                      aria-label={`Enable tolerance for ${entry.elementLabel}`}
                      onChange={(e) => updateEntry(entry.id, (prev) => ({ ...prev, enabled: e.target.checked }))}
                    />
                  </td>
                  <td className="py-1 px-1.5">
                    <div className="font-semibold text-[var(--ml-text-primary)]">{entry.elementLabel}</div>
                    <div className="font-mono text-[8.5px] text-[var(--ml-text-muted)]">
                      {fmtEngineeringValue(entry.nominalValue, entry.unit)}
                    </div>
                  </td>
                  <td className="py-1 px-1.5">
                    <select
                      aria-label={`${entry.elementLabel} tolerance mode`}
                      value={entry.tolerance.mode}
                      onChange={(e) => {
                        const mode = e.target.value as 'percentage' | 'absolute';
                        updateEntry(entry.id, (prev) => ({
                          ...prev,
                          tolerance:
                            mode === 'percentage'
                              ? { mode: 'percentage', percent: 5 }
                              : { mode: 'absolute', absolute: prev.nominalValue * 0.05 },
                        }));
                      }}
                      className="rounded border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)]/40 px-1 py-0.5 text-[9px]"
                    >
                      <option value="percentage">% Rel</option>
                      <option value="absolute">Abs ({entry.unit})</option>
                    </select>
                  </td>
                  <td className="py-1 px-1.5">
                    {entry.tolerance.mode === 'percentage' ? (
                      <input
                        type="number"
                        min={0}
                        max={99}
                        step={0.5}
                        aria-label={`${entry.elementLabel} percent tolerance`}
                        value={entry.tolerance.percent}
                        onChange={(e) =>
                          updateEntry(entry.id, (prev) => ({
                            ...prev,
                            tolerance: { mode: 'percentage', percent: Math.max(0, Number(e.target.value) || 0) },
                          }))
                        }
                        className="w-14 rounded border border-[var(--ml-border)] px-1 py-0.5 font-mono text-[9px]"
                      />
                    ) : (
                      <input
                        type="number"
                        min={0}
                        step="any"
                        aria-label={`${entry.elementLabel} absolute tolerance`}
                        value={entry.tolerance.absolute}
                        onChange={(e) =>
                          updateEntry(entry.id, (prev) => ({
                            ...prev,
                            tolerance: { mode: 'absolute', absolute: Math.max(0, Number(e.target.value) || 0) },
                          }))
                        }
                        className="w-20 rounded border border-[var(--ml-border)] px-1 py-0.5 font-mono text-[9px]"
                      />
                    )}
                  </td>
                  <td className="py-1 px-1.5">
                    <div className="flex flex-wrap items-center gap-1">
                      <select
                        aria-label={`${entry.elementLabel} distribution`}
                        value={entry.distribution.type}
                        onChange={(e) => {
                          const t = e.target.value as 'uniform' | 'normal-truncated';
                          updateEntry(entry.id, (prev) => ({
                            ...prev,
                            distribution:
                              t === 'uniform'
                                ? { type: 'uniform' }
                                : { type: 'normal-truncated', sigmaDivisor: 3, truncationSigma: 3 },
                          }));
                        }}
                        className="rounded border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)]/40 px-1 py-0.5 text-[9px]"
                      >
                        <option value="uniform">Uniform</option>
                        <option value="normal-truncated">Normal (±3σ trunc)</option>
                      </select>
                    </div>
                  </td>
                  <td className="py-1 px-1.5">
                    <div className="flex flex-wrap items-center gap-1">
                      <select
                        aria-label={`${entry.elementLabel} E-series`}
                        value={entry.eSeriesSelection ?? ''}
                        onChange={(e) => {
                          const v = e.target.value as '' | ESeriesName;
                          updateEntry(entry.id, (prev) => ({
                            ...prev,
                            eSeriesSelection: v === '' ? null : v,
                            usePreferredAsCenter: v === '' ? false : prev.usePreferredAsCenter,
                          }));
                        }}
                        className="rounded border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)]/40 px-1 py-0.5 text-[9px]"
                      >
                        {E_SERIES_OPTIONS.map((o) => (
                          <option key={o.label} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                      {eSel?.ok && (
                        <>
                          <label className="inline-flex items-center gap-0.5 text-[8px] text-[var(--ml-text-muted)]">
                            <input
                              type="checkbox"
                              checked={Boolean(entry.usePreferredAsCenter)}
                              onChange={(e) =>
                                updateEntry(entry.id, (prev) => ({
                                  ...prev,
                                  usePreferredAsCenter: e.target.checked,
                                }))
                              }
                            />
                            <span>center</span>
                          </label>
                          <div className="w-full font-mono text-[8px] text-[var(--ml-text-secondary)]">
                            {fmtEngineeringValue(eSel.selectedValue, entry.unit)} ({eSel.relativeDeviationPct >= 0 ? '+' : ''}
                            {eSel.relativeDeviationPct.toFixed(2)}%)
                          </div>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Acceptance Criteria */}
      <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-2 space-y-1">
        <div className="font-semibold text-[9.5px] text-[var(--ml-text-primary)]">
          Manufacturing Acceptance Criteria (Simultaneous Yield Gates)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 text-[9px]">
          {toleranceConfig.acceptanceCriteria.map((crit) => (
            <label
              key={crit.id}
              className="flex items-center justify-between gap-1.5 rounded border border-[var(--ml-border-subtle)] px-1.5 py-1"
            >
              <span className="inline-flex items-center gap-1 min-w-0">
                <input
                  type="checkbox"
                  checked={crit.enabled}
                  onChange={(e) =>
                    markDirty({
                      ...toleranceConfig,
                      acceptanceCriteria: toleranceConfig.acceptanceCriteria.map((c) =>
                        c.id === crit.id ? { ...c, enabled: e.target.checked } : c
                      ),
                    })
                  }
                />
                <span className="truncate">{crit.label}</span>
              </span>
              <span className="inline-flex items-center gap-0.5 font-mono shrink-0">
                <span>{crit.operator === 'gte' ? '≥' : '≤'}</span>
                <input
                  type="number"
                  step="any"
                  value={crit.unit === 'Hz' ? Number((crit.threshold / 1e6).toFixed(3)) : crit.threshold}
                  onChange={(e) => {
                    const num = Number(e.target.value);
                    if (!Number.isFinite(num)) return;
                    markDirty({
                      ...toleranceConfig,
                      acceptanceCriteria: toleranceConfig.acceptanceCriteria.map((c) =>
                        c.id === crit.id
                          ? { ...c, threshold: c.unit === 'Hz' ? Math.max(0, num * 1e6) : num }
                          : c
                      ),
                    });
                  }}
                  className="w-14 rounded border border-[var(--ml-border)] px-1 py-0.5 text-[8.5px]"
                />
                <span className="text-[var(--ml-text-muted)]">{crit.unit === 'Hz' ? 'MHz' : 'dB'}</span>
              </span>
            </label>
          ))}
        </div>
      </div>

      {/* Results Area */}
      {!result && (
        <div className="rounded border border-dashed border-[var(--ml-border)] px-3 py-2 text-center text-[9.5px] text-[var(--ml-text-muted)]">
          Configure tolerances, E-series selections, seed, and yield gates above, then click <strong>Run Tolerance Analysis</strong> to evaluate actual RF networks.
        </div>
      )}

      {result && !result.ok && (
        <div role="alert" className="rounded border border-rose-500/40 bg-rose-500/10 p-2 text-[9.5px] text-rose-800 dark:text-rose-200 space-y-0.5">
          <div className="font-semibold">Configuration Validation Error</div>
          {result.errors.map((err, i) => (
            <div key={i}>• {err}</div>
          ))}
        </div>
      )}

      {result && result.ok && (
        <div className="space-y-2.5">
          {isStale && (
            <div className="rounded border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[9px] text-amber-800 dark:text-amber-200">
              Parameters changed since the last run — click <strong>Run Tolerance Analysis</strong> to refresh results.
            </div>
          )}

          {/* Yield Summary Banner */}
          <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-2 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {result.yield.estimatedYieldPct !== null && result.yield.estimatedYieldPct >= 90 ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                )}
                <span className="text-[10.5px] font-semibold text-[var(--ml-text-primary)]">
                  Estimated Manufacturing Yield:{' '}
                  <span className="font-mono text-[var(--ml-accent-text)]">
                    {result.yield.estimatedYieldPct !== null
                      ? `${result.yield.estimatedYieldPct.toFixed(1)}%`
                      : 'Unavailable'}
                  </span>
                </span>
              </div>
              <div className="font-mono text-[9px] text-[var(--ml-text-secondary)]">
                {result.yield.passingSamples} pass · {result.yield.failingSamples} fail · {result.yield.validSamples} valid · {result.yield.invalidSamples} invalid · seed={result.seedUsed}
              </div>
            </div>
            <p className="text-[8.5px] text-[var(--ml-text-muted)]">
              {result.yield.assumptionsNote}
            </p>
            {result.yield.perCriterion.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-[9px] border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--ml-border-subtle)] text-[var(--ml-text-muted)]">
                      <th className="py-0.5 pr-2">Criterion</th>
                      <th className="py-0.5 pr-2">Limit</th>
                      <th className="py-0.5 pr-2">Pass / Fail / Unavail</th>
                      <th className="py-0.5">Pass Rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.yield.perCriterion.map((cr) => (
                      <tr key={cr.criterionId}>
                        <td className="py-0.5 pr-2 font-sans">{cr.label}</td>
                        <td className="pr-2">
                          {cr.operator === 'gte' ? '≥' : '≤'}{' '}
                          {cr.unit === 'Hz' ? formatFrequencyHz(cr.threshold) : `${cr.threshold} dB`}
                        </td>
                        <td className="pr-2">
                          {cr.passCount} / {cr.failCount} / {cr.unavailableCount}
                        </td>
                        <td>{cr.passRatePct !== null ? `${cr.passRatePct.toFixed(1)}%` : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Warnings */}
          {result.warnings.length > 0 && (
            <div className="rounded border border-amber-500/30 bg-amber-500/10 p-1.5 text-[9px] text-amber-900 dark:text-amber-200 space-y-0.5">
              {result.warnings.map((w, i) => (
                <div key={i}>• {w}</div>
              ))}
            </div>
          )}

          {/* Statistical Summary Table */}
          <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-2 space-y-1">
            <div className="font-semibold text-[9.5px] text-[var(--ml-text-primary)]">
              Nominal vs. Tolerance-Varied Statistical Summary (Valid Samples Only)
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono text-[9px] border-collapse">
                <thead>
                  <tr className="border-b border-[var(--ml-border-subtle)] text-[var(--ml-text-muted)]">
                    <th className="py-0.5 pr-2">Metric</th>
                    <th className="py-0.5 pr-2">Nominal</th>
                    <th className="py-0.5 pr-2">Min / Max</th>
                    <th className="py-0.5 pr-2">Mean ± σ</th>
                    <th className="py-0.5 pr-2">P5 / P50 / P95</th>
                    <th className="py-0.5">Valid / Invalid</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.values(result.statistics).map((st) => (
                    <tr key={st.metric} className="border-b border-[var(--ml-border-subtle)]/40 last:border-b-0">
                      <td className="py-0.5 pr-2 font-sans">{st.label}</td>
                      <td className="pr-2">{fmtValue(st.nominalValue, st.unit, st.nominalIsInfinite)}</td>
                      <td className="pr-2">
                        {fmtValue(st.min, st.unit)} / {fmtValue(st.max, st.unit)}
                      </td>
                      <td className="pr-2">
                        {fmtValue(st.mean, st.unit)} ±{' '}
                        {st.stdDev !== null ? (st.unit === 'Hz' ? formatFrequencyHz(st.stdDev) : `${st.stdDev.toFixed(2)} dB`) : '—'}
                      </td>
                      <td className="pr-2">
                        {fmtValue(st.p5, st.unit)} / {fmtValue(st.p50, st.unit)} / {fmtValue(st.p95, st.unit)}
                      </td>
                      <td>
                        {st.validCount} / {st.invalidCount}
                        {st.nonFiniteCount > 0 ? ` (${st.nonFiniteCount} ∞)` : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Distribution Histograms (4 Required Plots) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            <HistogramCard
              title="Return Loss Distribution @ f₀ (dB)"
              stats={result.statistics.returnLossDb}
              bins={result.histograms.returnLossDb}
              accentColor="#087f8c"
            />
            <HistogramCard
              title="Insertion Loss Distribution @ f₀ (dB)"
              stats={result.statistics.insertionLossDb}
              bins={result.histograms.insertionLossDb}
              accentColor="#d97706"
            />
            <HistogramCard
              title="Transducer Gain G_T Distribution @ f₀ (dB)"
              stats={result.statistics.transducerGainDb}
              bins={result.histograms.transducerGainDb}
              accentColor="#2563eb"
            />
            <HistogramCard
              title="Matching Bandwidth Distribution (Hz)"
              stats={result.statistics.bandwidthHz}
              bins={result.histograms.bandwidthHz}
              accentColor="#7c3aed"
            />
          </div>

          {/* Nominal vs Tolerance-Varied Box-and-Whisker Comparison (dB Metrics) */}
          <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-2 space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[9px]">
              <span className="font-semibold text-[var(--ml-text-primary)]">
                Nominal vs. Varied Range (Min–Max, P5–P95 box, P50 tick, Nominal red diamond)
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {boxPlotMetrics.map((mKey) => {
                const st = result.statistics[mKey];
                if (st.validCount === 0 || st.min === null || st.max === null || st.p5 === null || st.p95 === null || st.p50 === null) {
                  return (
                    <div key={mKey} className="rounded border border-[var(--ml-border-subtle)]/70 px-2 py-1 text-[8.5px] text-[var(--ml-text-muted)]">
                      {st.label}: unavailable ({st.invalidCount} invalid, {st.nonFiniteCount} non-finite)
                    </div>
                  );
                }
                const lo = Math.min(st.min, st.nominalValue ?? st.min);
                const hi = Math.max(st.max, st.nominalValue ?? st.max);
                const span = Math.max(1e-6, hi - lo);
                const pct = (v: number) => Math.max(2, Math.min(98, ((v - lo) / span) * 96 + 2));
                return (
                  <div key={mKey} className="space-y-0.5">
                    <div className="flex justify-between font-mono text-[8.5px]">
                      <span className="font-sans text-[var(--ml-text-secondary)]">{st.label}</span>
                      <span className="text-[var(--ml-text-muted)]">
                        {st.min.toFixed(2)} … {st.max.toFixed(2)} dB
                      </span>
                    </div>
                    <svg viewBox="0 0 240 22" className="w-full h-[22px]" role="img" aria-label={`${st.label} whisker plot`}>
                      <line x1={pct(st.min) * 2.4} y1={11} x2={pct(st.max) * 2.4} y2={11} stroke="var(--ml-border-strong)" strokeWidth={1.5} />
                      <rect
                        x={pct(st.p5) * 2.4}
                        y={5}
                        width={Math.max(2, (pct(st.p95) - pct(st.p5)) * 2.4)}
                        height={12}
                        fill="#087f8c"
                        fillOpacity={0.3}
                        stroke="#087f8c"
                        strokeWidth={1}
                        rx={1}
                      />
                      <line x1={pct(st.p50) * 2.4} y1={4} x2={pct(st.p50) * 2.4} y2={18} stroke="#10b981" strokeWidth={2} />
                      {st.nominalValue !== null && (
                        <polygon
                          points={`${pct(st.nominalValue) * 2.4},5 ${pct(st.nominalValue) * 2.4 + 4},11 ${pct(st.nominalValue) * 2.4},17 ${pct(st.nominalValue) * 2.4 - 4},11`}
                          fill="#ef4444"
                        />
                      )}
                    </svg>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Sensitivity Ranking + Worst-Case Corners */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
            {/* Sensitivity Ranking */}
            <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-2 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[9.5px] text-[var(--ml-text-primary)]">
                  Local Sensitivity Ranking S<sub>y,x</sub>
                </span>
                <select
                  aria-label="Sensitivity metric"
                  value={sensitivityMetric}
                  onChange={(e) => setSensitivityMetric(e.target.value as ToleranceMetricKey)}
                  className="rounded border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)]/40 px-1 py-0.5 text-[8.5px]"
                >
                  <option value="returnLossDb">Return Loss</option>
                  <option value="insertionLossDb">Insertion Loss</option>
                  <option value="transducerGainDb">Transducer Gain</option>
                  <option value="bandwidthHz">Bandwidth</option>
                  <option value="noiseFigureDb">Passive NF</option>
                </select>
              </div>
              {rankedSensitivity.length === 0 ? (
                <p className="text-[9px] text-[var(--ml-text-muted)]">
                  Normalized sensitivity unavailable for this metric (e.g., exact ideal match RL = ∞ dB or zero nominal output).
                </p>
              ) : (
                <div className="space-y-1">
                  {(() => {
                    const maxAbs = Math.max(1e-9, ...rankedSensitivity.map((s) => Math.abs(s.normalizedSensitivity!)));
                    return rankedSensitivity.map((s) => {
                      const val = s.normalizedSensitivity!;
                      const widthPct = (Math.abs(val) / maxAbs) * 100;
                      return (
                        <div key={`${s.elementId}-${s.parameter}-${s.metric}`} className="space-y-0.5 text-[8.5px]">
                          <div className="flex justify-between font-mono">
                            <span className="font-sans text-[var(--ml-text-primary)] truncate">
                              {s.elementLabel} ({s.parameter})
                            </span>
                            <span className={val >= 0 ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'}>
                              {val >= 0 ? '+' : ''}{val.toFixed(3)}
                            </span>
                          </div>
                          <div className="h-2 w-full rounded bg-[var(--ml-bg-subtle)] overflow-hidden">
                            <div
                              className={`h-full ${val >= 0 ? 'bg-emerald-500' : 'bg-rose-500'}`}
                              style={{ width: `${Math.max(2, widthPct)}%` }}
                            />
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              )}
              <p className="text-[8px] text-[var(--ml-text-muted)]">
                Local finite-difference derivative around nominal (Δ = {toleranceConfig.sensitivityPerturbationPct ?? 1}%). Distinct from global Monte Carlo correlation.
              </p>
            </div>

            {/* Worst-Case Corners */}
            <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-2 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="font-semibold text-[9.5px] text-[var(--ml-text-primary)]">
                  Worst-Case Corner Analysis
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[8px] font-medium ${
                    result.worstCase.isExhaustiveGlobalSearch
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {result.worstCase.isExhaustiveGlobalSearch ? 'Exhaustive' : 'Bounded (Non-Exhaustive)'} · {result.worstCase.evaluatedCornerCount}/{result.worstCase.totalPossibleCorners}
                </span>
              </div>
              <p className="text-[8.5px] text-[var(--ml-text-muted)]">{result.worstCase.strategyDescription}</p>
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-[8.5px] border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--ml-border-subtle)] text-[var(--ml-text-muted)]">
                      <th className="py-0.5 pr-1">Metric</th>
                      <th className="py-0.5 pr-1">Min Corner</th>
                      <th className="py-0.5">Max Corner</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(['returnLossDb', 'insertionLossDb', 'transducerGainDb', 'bandwidthHz', 'noiseFigureDb'] as ToleranceMetricKey[]).map((mKey) => {
                      const wm = result.worstCase.metrics[mKey];
                      return (
                        <tr key={mKey} className="border-b border-[var(--ml-border-subtle)]/40 last:border-b-0">
                          <td className="py-0.5 pr-1 font-sans">{wm.label}</td>
                          <td className="pr-1">{fmtValue(wm.minValue, wm.unit)}</td>
                          <td>{fmtValue(wm.maxValue, wm.unit)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Invalid Sample Diagnostics */}
          {result.invalidSampleCount > 0 && (
            <div className="rounded border border-rose-500/35 bg-rose-500/10 p-2 text-[9px] text-rose-900 dark:text-rose-200 space-y-1">
              <div className="font-semibold">
                Invalid / Singular Samples ({result.invalidSampleCount} excluded from statistics &amp; yield denominator)
              </div>
              <ul className="list-disc pl-4 space-y-0.5 font-mono text-[8.5px]">
                {Object.entries(result.invalidReasonCounts).map(([reason, count]) => (
                  <li key={reason}>
                    {count}× {reason}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Assumptions & Limitations */}
          <details className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] px-2 py-1 text-[8.5px] text-[var(--ml-text-secondary)]">
            <summary className="inline-flex items-center gap-1 cursor-pointer font-semibold text-[var(--ml-text-primary)]">
              <Info className="h-2.5 w-2.5" aria-hidden="true" />
              <span>Tolerance Assumptions, Distribution Definitions &amp; Limitations</span>
            </summary>
            <ul className="mt-1 list-disc pl-4 space-y-0.5">
              {result.assumptions.map((a, i) => (
                <li key={`ta-${i}`}>{a}</li>
              ))}
              {result.limitations.map((l, i) => (
                <li key={`tl-${i}`}>{l}</li>
              ))}
            </ul>
          </details>
        </div>
      )}
    </div>
  );
}
