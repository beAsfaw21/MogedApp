import { useMemo } from 'react';
import { useChartTheme } from '../../context/ThemeContext';

export interface MultiTraceSeries {
  label: string;
  color: string;
  values: number[];
}

interface MultiTraceSvgPlotProps {
  title: string;
  subtitle?: string;
  series: MultiTraceSeries[];
  xLeftLabel: string;
  xMidLabel?: string;
  xRightLabel: string;
  minY?: number;
  maxY?: number;
  heightClass?: string;
  ariaLabel: string;
}

export function MultiTraceSvgPlot({
  title,
  subtitle,
  series,
  xLeftLabel,
  xMidLabel,
  xRightLabel,
  minY,
  maxY,
  heightClass = 'h-48 sm:h-64',
  ariaLabel,
}: MultiTraceSvgPlotProps) {
  const palette = useChartTheme();
  const { paths, yZeroRatio } = useMemo(() => {
    let lo = minY ?? Infinity;
    let hi = maxY ?? -Infinity;
    if (minY === undefined || maxY === undefined) {
      for (const s of series) {
        for (const v of s.values) {
          if (v < lo) lo = v;
          if (v > hi) hi = v;
        }
      }
      if (!Number.isFinite(lo) || !Number.isFinite(hi) || hi - lo < 1e-6) {
        lo = -1;
        hi = 1;
      } else {
        const pad = (hi - lo) * 0.08;
        lo -= pad;
        hi += pad;
      }
    }

    const w = 640;
    const h = 180;
    const span = Math.max(1e-6, hi - lo);
    const built = series.map((s) => {
      const len = s.values.length;
      if (len === 0) return { ...s, d: '' };
      const d = s.values
        .map((v, i) => {
          const x = (i / Math.max(1, len - 1)) * w;
          const clamped = Math.max(lo, Math.min(hi, v));
          const y = h - 10 - ((clamped - lo) / span) * (h - 20);
          return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(' ');
      return { ...s, d };
    });

    const zeroRatio = lo < 0 && hi > 0 ? 1 - (0 - lo) / span : null;
    return { paths: built, yZeroRatio: zeroRatio };
  }, [series, minY, maxY]);

  return (
    <div className="min-w-0 rounded-2xl border ml-card p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--ml-border-subtle)] pb-2.5 text-sm">
        <div className="min-w-0">
          <h3 className="ml-h3">{title}</h3>
          {subtitle && <div className="mt-0.5 text-xs sm:text-[13px] text-[var(--ml-text-muted)]">{subtitle}</div>}
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs sm:text-[13px]">
          {series.map((s) => (
            <span key={s.label} className="inline-flex items-center gap-1.5 font-medium text-[var(--ml-text-body)]">
              <span
                className="inline-block h-2.5 w-3.5 rounded-sm"
                style={{ backgroundColor: s.color }}
                aria-hidden="true"
              />
              {s.label}
            </span>
          ))}
        </div>
      </div>

      <svg
        viewBox="0 0 640 180"
        className={`w-full rounded-xl border ml-plot ${heightClass}`}
        role="img"
        aria-label={ariaLabel}
      >
        <line x1="0" y1="45" x2="640" y2="45" stroke={palette.gridStrong} strokeDasharray="3 3" strokeWidth="1" />
        <line x1="0" y1="135" x2="640" y2="135" stroke={palette.gridStrong} strokeDasharray="3 3" strokeWidth="1" />
        {yZeroRatio !== null && (
          <line
            x1="0"
            y1={10 + yZeroRatio * 160}
            x2="640"
            y2={10 + yZeroRatio * 160}
            stroke={palette.axis}
            strokeWidth="1"
          />
        )}
        {paths.map((p) =>
          p.d ? (
            <path key={p.label} d={p.d} fill="none" stroke={p.color} strokeWidth="2" />
          ) : null
        )}
      </svg>

      <div className="flex justify-between font-mono text-xs sm:text-[13px] text-[var(--ml-text-muted)]">
        <span>{xLeftLabel}</span>
        {xMidLabel && <span>{xMidLabel}</span>}
        <span>{xRightLabel}</span>
      </div>
    </div>
  );
}

interface IqScatterSvgPlotProps {
  title: string;
  subtitle?: string;
  points: Array<{ i: number; q: number }>;
  secondaryPoints?: Array<{ i: number; q: number }>;
  ariaLabel: string;
}

export function IqScatterSvgPlot({
  title,
  subtitle,
  points,
  secondaryPoints,
  ariaLabel,
}: IqScatterSvgPlotProps) {
  const palette = useChartTheme();
  const bound = 1.6;
  const toCoord = (v: number) => 110 + (Math.max(-bound, Math.min(bound, v)) / bound) * 90;

  return (
    <div className="min-w-0 rounded-2xl border ml-card p-4 sm:p-5 space-y-3">
      <div className="flex items-start justify-between gap-2 border-b border-[var(--ml-border-subtle)] pb-2.5 text-sm">
        <div className="min-w-0">
          <h3 className="ml-h3">{title}</h3>
          {subtitle && <div className="mt-0.5 text-xs sm:text-[13px] text-[var(--ml-text-muted)]">{subtitle}</div>}
        </div>
        <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--ml-accent-text)] whitespace-nowrap shrink-0">
          I / Q Plane
        </span>
      </div>

      <svg
        viewBox="0 0 220 220"
        className="mx-auto h-52 sm:h-68 w-full max-w-[300px] rounded-xl border ml-plot"
        role="img"
        aria-label={ariaLabel}
      >
        <line x1="110" y1="10" x2="110" y2="210" stroke={palette.axis} strokeWidth="1" />
        <line x1="10" y1="110" x2="210" y2="110" stroke={palette.axis} strokeWidth="1" />
        <circle cx="110" cy="110" r="56" fill="none" stroke={palette.gridStrong} strokeDasharray="3 3" />
        <text x="198" y="104" textAnchor="end" fill={palette.tick} fontSize="11" fontFamily="IBM Plex Mono, monospace">I</text>
        <text x="116" y="22" fill={palette.tick} fontSize="11" fontFamily="IBM Plex Mono, monospace">Q</text>
        {secondaryPoints?.slice(0, 140).map((pt, idx) => (
          <circle
            key={`s-${idx}`}
            cx={toCoord(pt.i)}
            cy={220 - toCoord(pt.q)}
            r="2.1"
            fill={palette.tick}
            opacity="0.45"
          />
        ))}
        {points.slice(0, 180).map((pt, idx) => (
          <circle
            key={`p-${idx}`}
            cx={toCoord(pt.i)}
            cy={220 - toCoord(pt.q)}
            r="2.5"
            fill={palette.tracePrimary}
            opacity="0.9"
          />
        ))}
      </svg>
    </div>
  );
}
