import { useMemo, useState } from 'react';
import type { FrequencySweepSpacing } from '../../types/virtualLabComplexImpedance';
import type { TwoPortDataset } from '../../types/virtualLabSParameters';
import { formatFrequencyHz } from '../../features/virtual-lab/complexImpedance';

export type SParamChartView = 'reflection' | 'transmission' | 'phase' | 'group-delay';
export type SParamMagScale = 'db' | 'linear';

interface SParameterChartsProps {
  activeDataset: TwoPortDataset;
  cascadeStages?: readonly TwoPortDataset[];
  selectedIndex: number;
  onSelectIndex: (index: number) => void;
  spacing: FrequencySweepSpacing;
}

interface ChartSeries {
  id: string;
  label: string;
  color: string;
  dashed?: boolean;
  values: ReadonlyArray<number | null>;
}

function formatDelayShort(sec: number): string {
  const abs = Math.abs(sec);
  if (abs >= 1e-3) return `${(sec * 1e3).toFixed(2)} ms`;
  if (abs >= 1e-6) return `${(sec * 1e6).toFixed(2)} µs`;
  if (abs >= 1e-9) return `${(sec * 1e9).toFixed(2)} ns`;
  return `${(sec * 1e12).toFixed(1)} ps`;
}

function pickDelayUnit(maxAbsSec: number): { label: string; scale: number } {
  if (maxAbsSec >= 1e-3) return { label: 'ms', scale: 1e3 };
  if (maxAbsSec >= 1e-6) return { label: 'µs', scale: 1e6 };
  if (maxAbsSec >= 1e-9) return { label: 'ns', scale: 1e9 };
  return { label: 'ps', scale: 1e12 };
}

function buildPolylineSegments(
  coords: ReadonlyArray<{ x: number; y: number | null }>
): string[] {
  const segments: string[] = [];
  let current: string[] = [];
  for (const pt of coords) {
    if (pt.y === null || !Number.isFinite(pt.y)) {
      if (current.length >= 2) segments.push(current.join(' '));
      current = [];
    } else {
      current.push(`${pt.x.toFixed(1)},${pt.y.toFixed(1)}`);
    }
  }
  if (current.length >= 2) segments.push(current.join(' '));
  return segments;
}

function MultiSeriesSvgChart({
  title,
  unitLabel,
  frequenciesHz,
  series,
  selectedIndex,
  onSelectIndex,
  spacing,
  fixedYRange,
  formatTick,
  emptyMessage,
}: {
  title: string;
  unitLabel: string;
  frequenciesHz: readonly number[];
  series: readonly ChartSeries[];
  selectedIndex: number;
  onSelectIndex: (idx: number) => void;
  spacing: FrequencySweepSpacing;
  fixedYRange?: [number, number];
  formatTick: (v: number) => string;
  emptyMessage: string;
}) {
  const plot = useMemo(() => {
    if (frequenciesHz.length === 0) return null;
    const fMin = frequenciesHz[0];
    const fMax = frequenciesHz[frequenciesHz.length - 1];
    const mapX = (f: number) => {
      if (fMax <= fMin) return 0.5;
      if (spacing === 'logarithmic' && fMin > 0 && f > 0) {
        return (Math.log10(f) - Math.log10(fMin)) / (Math.log10(fMax) - Math.log10(fMin));
      }
      return (f - fMin) / (fMax - fMin);
    };

    const allValid: number[] = [];
    for (const s of series) {
      for (const v of s.values) {
        if (v !== null && Number.isFinite(v)) allValid.push(v);
      }
    }
    if (allValid.length === 0) return null;

    let yMin: number;
    let yMax: number;
    if (fixedYRange) {
      [yMin, yMax] = fixedYRange;
    } else {
      const rawMin = Math.min(...allValid);
      const rawMax = Math.max(...allValid);
      const span = rawMax - rawMin;
      if (span < 1e-6) {
        const pad = Math.max(0.5, Math.abs(rawMin) * 0.15);
        yMin = rawMin - pad;
        yMax = rawMax + pad;
      } else {
        yMin = rawMin - span * 0.1;
        yMax = rawMax + span * 0.1;
      }
    }
    const ySpan = Math.max(1e-9, yMax - yMin);

    const w = 480;
    const h = 162;
    const padL = 44;
    const padR = 12;
    const padT = 10;
    const padB = 24;
    const innerW = w - padL - padR;
    const innerH = h - padT - padB;

    const xCoords = frequenciesHz.map((f) => padL + mapX(f) * innerW);
    const renderedSeries = series.map((s) => {
      const coords = s.values.map((v, idx) => ({
        x: xCoords[idx] ?? padL,
        y: v !== null && Number.isFinite(v) ? padT + (1 - (v - yMin) / ySpan) * innerH : null,
        raw: v,
      }));
      return {
        ...s,
        coords,
        segments: buildPolylineSegments(coords),
      };
    });

    return {
      w,
      h,
      padL,
      padR,
      padT,
      padB,
      innerW,
      innerH,
      fMin,
      fMax,
      yMin,
      yMax,
      xCoords,
      renderedSeries,
    };
  }, [fixedYRange, frequenciesHz, series, spacing]);

  const safeIdx =
    frequenciesHz.length > 0 ? Math.max(0, Math.min(selectedIndex, frequenciesHz.length - 1)) : 0;

  return (
    <div className="rounded-xl border border-[var(--ml-border)] bg-[var(--ml-bg-plot)] p-2.5">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2 px-0.5">
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-semibold text-[var(--ml-text-primary)]">{title}</span>
          <span className="font-mono text-[10px] text-[var(--ml-text-muted)]">({unitLabel})</span>
        </div>
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] font-mono text-[var(--ml-text-secondary)]">
          {series.map((s) => (
            <span key={s.id} className="inline-flex items-center gap-1">
              <span
                className="inline-block h-0.5 w-3 rounded"
                style={{
                  backgroundColor: s.color,
                  borderTop: s.dashed ? `1.5px dashed ${s.color}` : undefined,
                }}
                aria-hidden="true"
              />
              <span>{s.label}</span>
            </span>
          ))}
        </div>
      </div>

      {plot ? (
        <svg
          viewBox={`0 0 ${plot.w} ${plot.h}`}
          className="h-[156px] w-full select-none"
          role="img"
          aria-label={`${title} in ${unitLabel} versus frequency`}
        >
          {/* Horizontal grid lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const y = plot.padT + t * plot.innerH;
            const val = plot.yMax - t * (plot.yMax - plot.yMin);
            return (
              <g key={t}>
                <line
                  x1={plot.padL}
                  y1={y}
                  x2={plot.w - plot.padR}
                  y2={y}
                  stroke="var(--ml-border-subtle)"
                  strokeWidth={t === 0.5 ? 0.9 : 0.7}
                />
                <text
                  x={plot.padL - 5}
                  y={y + 3}
                  textAnchor="end"
                  fontSize={8.5}
                  fontFamily="ui-monospace, monospace"
                  fill="var(--ml-text-muted)"
                >
                  {formatTick(val)}
                </text>
              </g>
            );
          })}

          {/* Frequency axis ticks */}
          <text
            x={plot.padL}
            y={plot.h - 6}
            fontSize={8.5}
            fontFamily="ui-monospace, monospace"
            fill="var(--ml-text-muted)"
          >
            {formatFrequencyHz(plot.fMin)}
          </text>
          <text
            x={plot.padL + plot.innerW / 2}
            y={plot.h - 6}
            textAnchor="middle"
            fontSize={8.5}
            fontFamily="ui-monospace, monospace"
            fill="var(--ml-text-muted)"
          >
            {formatFrequencyHz(
              spacing === 'logarithmic'
                ? Math.sqrt(plot.fMin * plot.fMax)
                : (plot.fMin + plot.fMax) / 2
            )}
          </text>
          <text
            x={plot.w - plot.padR}
            y={plot.h - 6}
            textAnchor="end"
            fontSize={8.5}
            fontFamily="ui-monospace, monospace"
            fill="var(--ml-text-muted)"
          >
            {formatFrequencyHz(plot.fMax)}
          </text>

          {/* Series curves */}
          {plot.renderedSeries.map((s) =>
            s.segments.map((pts, segIdx) => (
              <polyline
                key={`${s.id}-${segIdx}`}
                points={pts}
                fill="none"
                stroke={s.color}
                strokeWidth={s.dashed ? 1.35 : 1.9}
                strokeDasharray={s.dashed ? '4 2.5' : undefined}
                strokeOpacity={s.dashed ? 0.85 : 1}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ))
          )}

          {/* Selected frequency cursor */}
          <g pointerEvents="none">
            <line
              x1={plot.xCoords[safeIdx]}
              y1={plot.padT}
              x2={plot.xCoords[safeIdx]}
              y2={plot.padT + plot.innerH}
              stroke="var(--ml-accent)"
              strokeOpacity={0.45}
              strokeDasharray="3 2"
              strokeWidth={1}
            />
            {plot.renderedSeries.map((s) => {
              const c = s.coords[safeIdx];
              if (!c || c.y === null) return null;
              return (
                <circle
                  key={`dot-${s.id}`}
                  cx={c.x}
                  cy={c.y}
                  r={s.dashed ? 2.4 : 3.2}
                  fill={s.color}
                  stroke="var(--ml-bg-surface)"
                  strokeWidth={1}
                />
              );
            })}
          </g>

          {/* Clickable hit regions */}
          {plot.xCoords.map((x, idx) => (
            <rect
              key={`hit-${idx}`}
              x={x - Math.max(2, plot.innerW / plot.xCoords.length / 2)}
              y={plot.padT}
              width={Math.max(4, plot.innerW / plot.xCoords.length)}
              height={plot.innerH}
              fill="transparent"
              className="cursor-pointer"
              onClick={() => onSelectIndex(idx)}
            >
              <title>{formatFrequencyHz(frequenciesHz[idx])}</title>
            </rect>
          ))}
        </svg>
      ) : (
        <div className="flex h-[156px] items-center justify-center rounded-lg border border-dashed border-[var(--ml-border-subtle)] text-[11px] text-[var(--ml-text-muted)]">
          {emptyMessage}
        </div>
      )}
    </div>
  );
}

const STAGE_OVERLAY_COLORS = ['#94a3b8', '#f59e0b', '#06b6d4', '#ec4899'] as const;

export function SParameterCharts({
  activeDataset,
  cascadeStages = [],
  selectedIndex,
  onSelectIndex,
  spacing,
}: SParameterChartsProps) {
  const [view, setView] = useState<SParamChartView>('transmission');
  const [magScale, setMagScale] = useState<SParamMagScale>('db');
  const [phaseGroup, setPhaseGroup] = useState<'transmission' | 'reflection'>('transmission');
  const [showStageOverlay, setShowStageOverlay] = useState<boolean>(true);

  const freqs = useMemo(
    () => activeDataset.points.map((p) => p.frequencyHz),
    [activeDataset.points]
  );

  const safeIdx =
    activeDataset.points.length > 0
      ? Math.max(0, Math.min(selectedIndex, activeDataset.points.length - 1))
      : 0;
  const selectedPt = activeDataset.points[safeIdx] ?? null;

  const reflectionSeries: ChartSeries[] = useMemo(() => {
    const clampDb = (v: number | null) => (v === null ? null : Math.max(-60, Math.min(10, v)));
    return [
      {
        id: 's11',
        label: 'S11',
        color: '#2563eb',
        values: activeDataset.points.map((p) =>
          magScale === 'db' ? clampDb(p.metrics.s11.magnitudeDb) : p.metrics.s11.magnitude
        ),
      },
      {
        id: 's22',
        label: 'S22',
        color: '#f59e0b',
        dashed: true,
        values: activeDataset.points.map((p) =>
          magScale === 'db' ? clampDb(p.metrics.s22.magnitudeDb) : p.metrics.s22.magnitude
        ),
      },
    ];
  }, [activeDataset.points, magScale]);

  const transmissionSeries: ChartSeries[] = useMemo(() => {
    const clampDb = (v: number | null) => (v === null ? null : Math.max(-60, Math.min(20, v)));
    const base: ChartSeries[] = [
      {
        id: 's21',
        label: cascadeStages.length >= 2 ? 'S21 (Combined)' : 'S21',
        color: '#10b981',
        values: activeDataset.points.map((p) =>
          magScale === 'db' ? clampDb(p.metrics.s21.magnitudeDb) : p.metrics.s21.magnitude
        ),
      },
      {
        id: 's12',
        label: cascadeStages.length >= 2 ? 'S12 (Combined)' : 'S12',
        color: '#6366f1',
        dashed: true,
        values: activeDataset.points.map((p) =>
          magScale === 'db' ? clampDb(p.metrics.s12.magnitudeDb) : p.metrics.s12.magnitude
        ),
      },
    ];

    if (showStageOverlay && cascadeStages.length >= 2) {
      cascadeStages.forEach((st, idx) => {
        if (st.points.length !== activeDataset.points.length) return;
        base.push({
          id: `stg-${st.id}`,
          label: `S21 (${st.name})`,
          color: STAGE_OVERLAY_COLORS[idx % STAGE_OVERLAY_COLORS.length],
          dashed: true,
          values: st.points.map((p) =>
            magScale === 'db' ? clampDb(p.metrics.s21.magnitudeDb) : p.metrics.s21.magnitude
          ),
        });
      });
    }
    return base;
  }, [activeDataset.points, cascadeStages, magScale, showStageOverlay]);

  const phaseSeries: ChartSeries[] = useMemo(() => {
    if (phaseGroup === 'transmission') {
      return [
        {
          id: 'p21',
          label: '∠S21',
          color: '#10b981',
          values: activeDataset.points.map((p) =>
            p.metrics.s21.magnitude > 1e-9 ? p.metrics.s21.phaseDeg : null
          ),
        },
        {
          id: 'p12',
          label: '∠S12',
          color: '#6366f1',
          dashed: true,
          values: activeDataset.points.map((p) =>
            p.metrics.s12.magnitude > 1e-9 ? p.metrics.s12.phaseDeg : null
          ),
        },
      ];
    }
    return [
      {
        id: 'p11',
        label: '∠S11',
        color: '#2563eb',
        values: activeDataset.points.map((p) =>
          p.metrics.s11.magnitude > 1e-9 ? p.metrics.s11.phaseDeg : null
        ),
      },
      {
        id: 'p22',
        label: '∠S22',
        color: '#f59e0b',
        dashed: true,
        values: activeDataset.points.map((p) =>
          p.metrics.s22.magnitude > 1e-9 ? p.metrics.s22.phaseDeg : null
        ),
      },
    ];
  }, [activeDataset.points, phaseGroup]);

  const groupDelayInfo = useMemo(() => {
    const valid = activeDataset.points
      .map((p) => p.groupDelay21Sec)
      .filter((v): v is number => v !== null && Number.isFinite(v));
    const maxAbs = valid.length > 0 ? Math.max(...valid.map((v) => Math.abs(v))) : 1e-9;
    const unit = pickDelayUnit(maxAbs);
    return {
      unit,
      hasValid: valid.length > 0,
      series: [
        {
          id: 'gd21',
          label: 'τ_g21',
          color: '#0ea5e9',
          values: activeDataset.points.map((p) =>
            p.groupDelay21Sec !== null ? p.groupDelay21Sec * unit.scale : null
          ),
        },
        {
          id: 'gd12',
          label: 'τ_g12',
          color: '#a855f7',
          dashed: true,
          values: activeDataset.points.map((p) =>
            p.groupDelay12Sec !== null ? p.groupDelay12Sec * unit.scale : null
          ),
        },
      ] as ChartSeries[],
    };
  }, [activeDataset.points]);

  return (
    <div className="space-y-2">
      {/* Chart view & scale bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="S-parameter chart views"
          className="inline-flex flex-wrap items-center rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] p-0.5 text-[10.5px]"
        >
          {(
            [
              { id: 'transmission', label: 'S21 / S12' },
              { id: 'reflection', label: 'S11 / S22' },
              { id: 'phase', label: 'Phase' },
              { id: 'group-delay', label: 'Group Delay' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={view === tab.id}
              onClick={() => setView(tab.id)}
              className={`rounded-md px-2 py-0.5 font-semibold cursor-pointer transition-colors ${
                view === tab.id
                  ? 'bg-[var(--ml-bg-surface)] text-[var(--ml-accent-text)] shadow-sm'
                  : 'text-[var(--ml-text-muted)] hover:text-[var(--ml-text-primary)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
          {(view === 'reflection' || view === 'transmission') && (
            <div className="inline-flex rounded border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] p-0.5">
              {(['db', 'linear'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={magScale === s}
                  onClick={() => setMagScale(s)}
                  className={`rounded px-1.5 py-0.5 font-mono cursor-pointer ${
                    magScale === s
                      ? 'bg-[var(--ml-bg-surface)] font-semibold text-[var(--ml-accent-text)] shadow-sm'
                      : 'text-[var(--ml-text-muted)]'
                  }`}
                >
                  {s === 'db' ? 'dB' : 'Lin'}
                </button>
              ))}
            </div>
          )}

          {view === 'transmission' && cascadeStages.length >= 2 && (
            <label className="inline-flex items-center gap-1 text-[var(--ml-text-muted)] cursor-pointer">
              <input
                type="checkbox"
                checked={showStageOverlay}
                onChange={(e) => setShowStageOverlay(e.target.checked)}
                className="accent-[var(--ml-accent)]"
              />
              <span>Stages</span>
            </label>
          )}

          {view === 'phase' && (
            <div className="inline-flex rounded border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] p-0.5">
              {(['transmission', 'reflection'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  aria-pressed={phaseGroup === g}
                  onClick={() => setPhaseGroup(g)}
                  className={`rounded px-1.5 py-0.5 capitalize cursor-pointer ${
                    phaseGroup === g
                      ? 'bg-[var(--ml-bg-surface)] font-semibold text-[var(--ml-accent-text)] shadow-sm'
                      : 'text-[var(--ml-text-muted)]'
                  }`}
                >
                  {g === 'transmission' ? 'S21/S12' : 'S11/S22'}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Active plot */}
      {view === 'reflection' && (
        <MultiSeriesSvgChart
          title="Input / Output Reflection Magnitude (|S11|, |S22|)"
          unitLabel={magScale === 'db' ? 'dB' : 'linear'}
          frequenciesHz={freqs}
          series={reflectionSeries}
          selectedIndex={safeIdx}
          onSelectIndex={onSelectIndex}
          spacing={spacing}
          fixedYRange={magScale === 'linear' ? [0, Math.max(1, ...activeDataset.points.map((p) => Math.max(p.metrics.s11.magnitude, p.metrics.s22.magnitude)))] : undefined}
          formatTick={(v) => (magScale === 'db' ? v.toFixed(0) : v.toFixed(2))}
          emptyMessage="Reflection magnitudes are undefined or all zero (|S| = 0 → −∞ dB)."
        />
      )}

      {view === 'transmission' && (
        <MultiSeriesSvgChart
          title={
            cascadeStages.length >= 2
              ? 'Forward / Reverse Transmission (Combined vs. Stages)'
              : 'Forward / Reverse Transmission (|S21|, |S12|)'
          }
          unitLabel={magScale === 'db' ? 'dB' : 'linear'}
          frequenciesHz={freqs}
          series={transmissionSeries}
          selectedIndex={safeIdx}
          onSelectIndex={onSelectIndex}
          spacing={spacing}
          fixedYRange={magScale === 'linear' ? [0, Math.max(1.05, ...activeDataset.points.map((p) => Math.max(p.metrics.s21.magnitude, p.metrics.s12.magnitude) * 1.1))] : undefined}
          formatTick={(v) => (magScale === 'db' ? v.toFixed(1) : v.toFixed(2))}
          emptyMessage="Transmission magnitudes are undefined or zero."
        />
      )}

      {view === 'phase' && (
        <MultiSeriesSvgChart
          title={
            phaseGroup === 'transmission'
              ? 'Transmission Phase (∠S21, ∠S12)'
              : 'Reflection Phase (∠S11, ∠S22)'
          }
          unitLabel="deg"
          frequenciesHz={freqs}
          series={phaseSeries}
          selectedIndex={safeIdx}
          onSelectIndex={onSelectIndex}
          spacing={spacing}
          fixedYRange={[-180, 180]}
          formatTick={(v) => `${v.toFixed(0)}°`}
          emptyMessage="Phase is undefined where parameter magnitude is zero."
        />
      )}

      {view === 'group-delay' && (
        <MultiSeriesSvgChart
          title="Group Delay (τ_g = −dφ_unwrapped / dω)"
          unitLabel={groupDelayInfo.unit.label}
          frequenciesHz={freqs}
          series={groupDelayInfo.series}
          selectedIndex={safeIdx}
          onSelectIndex={onSelectIndex}
          spacing={spacing}
          formatTick={(v) => v.toFixed(2)}
          emptyMessage="Group delay requires ≥ 2 valid, strictly increasing frequency points with non-zero transmission."
        />
      )}

      {/* Frequency cursor slider */}
      {activeDataset.points.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 px-1 text-[10.5px] text-[var(--ml-text-muted)]">
          <span className="font-medium whitespace-nowrap">Cursor f</span>
          <input
            type="range"
            min={0}
            max={Math.max(0, activeDataset.points.length - 1)}
            step={1}
            aria-label="S-parameter frequency cursor"
            value={safeIdx}
            onChange={(e) => onSelectIndex(Number(e.target.value))}
            className="flex-1 min-w-[100px] accent-[var(--ml-accent)] cursor-pointer"
          />
          <span className="font-mono font-semibold tabular-nums text-[var(--ml-text-primary)] whitespace-nowrap">
            {selectedPt ? formatFrequencyHz(selectedPt.frequencyHz) : '—'}
          </span>
          {selectedPt && view === 'group-delay' && (
            <span className="font-mono text-[10px] text-[var(--ml-text-secondary)]">
              τ<sub>g21</sub> ={' '}
              {selectedPt.groupDelay21Sec !== null
                ? formatDelayShort(selectedPt.groupDelay21Sec)
                : '—'}
            </span>
          )}
        </div>
      )}

      {view === 'group-delay' && activeDataset.diagnostics.groupDelayPhaseJumpWarnings > 0 && (
        <p className="rounded border border-amber-500/35 bg-amber-500/10 px-2 py-1 text-[10px] text-amber-900 dark:text-amber-200">
          Phase steps exceed 90° between adjacent sweep points ({activeDataset.diagnostics.groupDelayPhaseJumpWarnings} interval(s)). Increase sweep points to avoid phase-unwrapping aliasing in group delay.
        </p>
      )}
    </div>
  );
}
