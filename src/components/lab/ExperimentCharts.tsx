import { useMemo } from 'react';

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
  yUnit?: string;
  minY?: number;
  maxY?: number;
  heightClass?: string;
  ariaLabel: string;
  observationNote?: string;
}

export function MultiTraceSvgPlot({
  title,
  subtitle,
  series,
  xLeftLabel,
  xMidLabel,
  xRightLabel,
  yUnit = '',
  minY,
  maxY,
  heightClass = 'h-52',
  ariaLabel,
  observationNote,
}: MultiTraceSvgPlotProps) {
  const { paths, yZeroRatio, loVal, hiVal, midVal } = useMemo(() => {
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

    const padL = 56;
    const padR = 12;
    const padT = 14;
    const padB = 14;
    const w = 680;
    const h = 196;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const span = Math.max(1e-6, hi - lo);
    const built = series.map((s) => {
      const len = s.values.length;
      if (len === 0) return { ...s, d: '' };
      const d = s.values
        .map((v, i) => {
          const x = padL + (i / Math.max(1, len - 1)) * plotW;
          const clamped = Math.max(lo, Math.min(hi, v));
          const y = padT + plotH - ((clamped - lo) / span) * plotH;
          return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(' ');
      return { ...s, d };
    });

    const zeroRatio = lo < 0 && hi > 0 ? 1 - (0 - lo) / span : null;
    return {
      paths: built,
      yZeroRatio: zeroRatio,
      loVal: lo,
      hiVal: hi,
      midVal: (lo + hi) / 2,
    };
  }, [series, minY, maxY]);

  const formatTick = (v: number) => {
    const rounded = Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2);
    return yUnit ? `${rounded} ${yUnit}` : rounded;
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0b1120] p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="moged-card-title text-white">{title}</h3>
          {subtitle && <div className="mt-0.5 moged-support text-slate-400">{subtitle}</div>}
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[14px]">
          {series.map((s) => (
            <span key={s.label} className="inline-flex items-center gap-1.5 text-slate-200">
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
        viewBox="0 0 680 196"
        className={`w-full rounded-lg border border-slate-800/80 bg-[#050811] ${heightClass}`}
        aria-label={ariaLabel}
      >
        <line x1="56" y1="14" x2="668" y2="14" stroke="#1e293b" strokeDasharray="3 3" strokeWidth="1" />
        <line x1="56" y1="98" x2="668" y2="98" stroke="#1e293b" strokeDasharray="3 3" strokeWidth="1" />
        <line x1="56" y1="182" x2="668" y2="182" stroke="#1e293b" strokeDasharray="3 3" strokeWidth="1" />
        {yZeroRatio !== null && (
          <line
            x1="56"
            y1={14 + yZeroRatio * 168}
            x2="668"
            y2={14 + yZeroRatio * 168}
            stroke="#475569"
            strokeWidth="1"
          />
        )}

        {/* Y-Axis Scale Ticks */}
        <text x="50" y="20" textAnchor="end" fill="#cbd5e1" fontSize="13" fontFamily="IBM Plex Mono, monospace">
          {formatTick(hiVal)}
        </text>
        <text x="50" y="102" textAnchor="end" fill="#94a3b8" fontSize="13" fontFamily="IBM Plex Mono, monospace">
          {formatTick(midVal)}
        </text>
        <text x="50" y="184" textAnchor="end" fill="#cbd5e1" fontSize="13" fontFamily="IBM Plex Mono, monospace">
          {formatTick(loVal)}
        </text>

        {paths.map((p) =>
          p.d ? (
            <path key={p.label} d={p.d} fill="none" stroke={p.color} strokeWidth="2" />
          ) : null
        )}
      </svg>

      <div className="flex justify-between font-mono text-[13px] sm:text-[14px] text-slate-300">
        <span>{xLeftLabel}</span>
        {xMidLabel && <span>{xMidLabel}</span>}
        <span>{xRightLabel}</span>
      </div>

      {observationNote && (
        <p className="moged-support text-slate-400">
          <span className="font-semibold text-cyan-300">What to look for:</span> {observationNote}
        </p>
      )}
    </div>
  );
}

interface IqScatterSvgPlotProps {
  title: string;
  subtitle?: string;
  points: Array<{ i: number; q: number }>;
  secondaryPoints?: Array<{ i: number; q: number }>;
  ariaLabel: string;
  observationNote?: string;
}

export function IqScatterSvgPlot({
  title,
  subtitle,
  points,
  secondaryPoints,
  ariaLabel,
  observationNote,
}: IqScatterSvgPlotProps) {
  const bound = 1.6;
  const toCoord = (v: number) => 125 + (Math.max(-bound, Math.min(bound, v)) / bound) * 98;

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0b1120] p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="moged-card-title text-white">{title}</h3>
          {subtitle && <div className="mt-0.5 moged-support text-slate-400">{subtitle}</div>}
        </div>
        <span className="font-mono text-[14px] text-cyan-300">I / Q Signal Map</span>
      </div>

      <svg
        viewBox="0 0 250 250"
        className="mx-auto h-56 w-full max-w-[280px] rounded-lg border border-slate-800/80 bg-[#050811]"
        aria-label={ariaLabel}
      >
        <line x1="125" y1="16" x2="125" y2="234" stroke="#334155" strokeWidth="1" />
        <line x1="16" y1="125" x2="234" y2="125" stroke="#334155" strokeWidth="1" />
        <circle cx="125" cy="125" r="61" fill="none" stroke="#1e293b" strokeDasharray="3 3" />

        <text x="236" y="118" textAnchor="end" fill="#cbd5e1" fontSize="13" fontFamily="IBM Plex Mono, monospace">
          +I
        </text>
        <text x="132" y="26" fill="#cbd5e1" fontSize="13" fontFamily="IBM Plex Mono, monospace">
          +Q
        </text>
        <text x="190" y="140" fill="#94a3b8" fontSize="12" fontFamily="IBM Plex Mono, monospace">
          +1.0
        </text>

        {secondaryPoints?.slice(0, 140).map((pt, idx) => (
          <circle
            key={`s-${idx}`}
            cx={toCoord(pt.i)}
            cy={250 - toCoord(pt.q)}
            r="2.2"
            fill="#64748b"
            opacity="0.45"
          />
        ))}
        {points.slice(0, 180).map((pt, idx) => (
          <circle
            key={`p-${idx}`}
            cx={toCoord(pt.i)}
            cy={250 - toCoord(pt.q)}
            r="2.8"
            fill="#22d3ee"
            opacity="0.9"
          />
        ))}
      </svg>

      {observationNote && (
        <p className="moged-support text-slate-400">
          <span className="font-semibold text-cyan-300">What to look for:</span> {observationNote}
        </p>
      )}
    </div>
  );
}
