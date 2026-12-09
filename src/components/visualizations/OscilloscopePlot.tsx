import { useEffect, useMemo, useRef, useState } from 'react';
import { useChartTheme, type ChartPalette } from '../../context/ThemeContext';
import type { TimeSample } from '../../types/simulation';

export type TraceKey =
  | 'message'
  | 'fourierApprox'
  | 'transmitted'
  | 'received'
  | 'demodulated'
  | 'envelope';

export interface TraceStyle {
  key: TraceKey;
  label: string;
  color: string;
  dashed?: boolean;
}

export const TRACE_CATALOG: TraceStyle[] = [
  { key: 'transmitted', label: 'Tx s(t)', color: '#35c6c8' },
  { key: 'received', label: 'Rx r(t)', color: '#6fa8ff' },
  { key: 'message', label: 'Message m(t)', color: '#3dd6a3' },
  { key: 'demodulated', label: 'Demodulated', color: '#f5b041' },
  { key: 'envelope', label: 'Envelope |z(t)|', color: '#9185f6', dashed: true },
  { key: 'fourierApprox', label: 'Fourier N-Sum', color: '#e879b9', dashed: true },
];

export function getTraceCatalog(palette: ChartPalette): TraceStyle[] {
  return [
    { key: 'transmitted', label: 'Tx s(t)', color: palette.tracePrimary },
    { key: 'received', label: 'Rx r(t)', color: palette.traceSecondary },
    { key: 'message', label: 'Message m(t)', color: palette.traceMessage },
    { key: 'demodulated', label: 'Demodulated', color: palette.traceDemod },
    { key: 'envelope', label: 'Envelope |z(t)|', color: palette.traceEnvelope, dashed: true },
    { key: 'fourierApprox', label: 'Fourier N-Sum', color: palette.traceFourier, dashed: true },
  ];
}

interface OscilloscopePlotProps {
  samples: TimeSample[];
  visibleTraces: TraceKey[];
  windowCycles?: number;
  heightClass?: string;
  activeSampleIndex?: number | null;
  onSelectSampleIndex?: (index: number) => void;
}

export function OscilloscopePlot({
  samples,
  visibleTraces,
  windowCycles = 320,
  heightClass = 'h-72 sm:h-80',
  activeSampleIndex = null,
  onSelectSampleIndex,
}: OscilloscopePlotProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const palette = useChartTheme();
  const traceCatalog = useMemo(() => getTraceCatalog(palette), [palette]);

  const [hoverInfo, setHoverInfo] = useState<{
    xPct: number;
    tMs: number;
    values: Array<{ label: string; color: string; value: number }>;
  } | null>(null);

  const sliceCount = Math.min(samples.length, windowCycles);
  const clampedActiveIdx =
    activeSampleIndex !== null && sliceCount > 0
      ? Math.min(sliceCount - 1, Math.max(0, activeSampleIndex % sliceCount))
      : null;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || sliceCount === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);

    ctx.save();
    ctx.scale(dpr, dpr);
    const w = rect.width;
    const h = rect.height;
    const padLeft = 52;
    const padRight = 16;
    const padTop = 18;
    const padBottom = 30;
    const plotW = w - padLeft - padRight;
    const plotH = h - padTop - padBottom;

    ctx.clearRect(0, 0, w, h);

    // Find vertical range across visible traces
    let maxAbs = 0.5;
    for (let i = 0; i < sliceCount; i++) {
      const s = samples[i];
      for (const key of visibleTraces) {
        const v = Math.abs(s[key]);
        if (v > maxAbs) maxAbs = v;
      }
    }
    maxAbs *= 1.15;

    // Gridlines
    ctx.strokeStyle = palette.grid;
    ctx.lineWidth = 1;
    for (let c = 0; c <= 8; c++) {
      const x = padLeft + (plotW / 8) * c;
      ctx.beginPath();
      ctx.moveTo(x, padTop);
      ctx.lineTo(x, padTop + plotH);
      ctx.stroke();
    }
    for (let r = 0; r <= 4; r++) {
      const y = padTop + (plotH / 4) * r;
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(padLeft + plotW, y);
      ctx.stroke();
    }

    // Zero axis
    const zeroY = padTop + plotH / 2;
    ctx.strokeStyle = palette.axis;
    ctx.beginPath();
    ctx.moveTo(padLeft, zeroY);
    ctx.lineTo(padLeft + plotW, zeroY);
    ctx.stroke();

    // Axis labels
    ctx.fillStyle = palette.tick;
    ctx.font = '12px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`+${maxAbs.toFixed(1)}V`, padLeft - 7, padTop + 10);
    ctx.fillText('0V', padLeft - 7, zeroY + 4);
    ctx.fillText(`-${maxAbs.toFixed(1)}V`, padLeft - 7, padTop + plotH);

    const endMs = (samples[sliceCount - 1]?.t ?? 0) * 1000;
    ctx.textAlign = 'left';
    ctx.fillText('0 ms', padLeft, h - 8);
    ctx.textAlign = 'center';
    ctx.fillText(`${(endMs / 2).toFixed(1)} ms`, padLeft + plotW / 2, h - 8);
    ctx.textAlign = 'right';
    ctx.fillText(`${endMs.toFixed(1)} ms`, padLeft + plotW, h - 8);

    // Draw each visible trace (progressively from 0..clampedActiveIdx when activeSampleIndex is set)
    const denom = Math.max(1, sliceCount - 1);
    const drawEndIdx = clampedActiveIdx !== null ? clampedActiveIdx : sliceCount - 1;
    for (const trace of traceCatalog) {
      if (!visibleTraces.includes(trace.key)) continue;
      ctx.strokeStyle = trace.color;
      ctx.lineWidth = trace.key === 'transmitted' ? 1.9 : 1.7;
      ctx.setLineDash(trace.dashed ? [5, 4] : []);
      ctx.beginPath();
      for (let i = 0; i <= drawEndIdx; i++) {
        const x = padLeft + (i / denom) * plotW;
        const y = zeroY - (samples[i][trace.key] / maxAbs) * (plotH / 2);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      if (drawEndIdx === 0 && sliceCount > 0) {
        const x0 = padLeft;
        const y0 = zeroY - (samples[0][trace.key] / maxAbs) * (plotH / 2);
        ctx.arc(x0, y0, 1.5, 0, Math.PI * 2);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Synchronized live time cursor + trace sample dots
    if (clampedActiveIdx !== null) {
      const cx = padLeft + (clampedActiveIdx / denom) * plotW;
      ctx.strokeStyle = palette.crosshair;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(cx, padTop);
      ctx.lineTo(cx, padTop + plotH);
      ctx.stroke();

      for (const trace of traceCatalog) {
        if (!visibleTraces.includes(trace.key)) continue;
        const cy = zeroY - (samples[clampedActiveIdx][trace.key] / maxAbs) * (plotH / 2);
        ctx.fillStyle = trace.color;
        ctx.beginPath();
        ctx.arc(cx, cy, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }, [samples, visibleTraces, sliceCount, palette, traceCatalog, clampedActiveIdx]);

  const computeIdxFromEvent = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left - 52) / Math.max(1, rect.width - 68);
    if (relX < 0 || relX > 1 || sliceCount === 0) return null;
    return {
      rect,
      idx: Math.min(sliceCount - 1, Math.max(0, Math.round(relX * (sliceCount - 1)))),
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const hit = computeIdxFromEvent(e);
    if (!hit) {
      setHoverInfo(null);
      return;
    }
    const s = samples[hit.idx];
    setHoverInfo({
      xPct: ((e.clientX - hit.rect.left) / hit.rect.width) * 100,
      tMs: s.t * 1000,
      values: traceCatalog.filter((t) => visibleTraces.includes(t.key)).map((t) => ({
        label: t.label,
        color: t.color,
        value: s[t.key],
      })),
    });
  };

  const liveReadout = useMemo(() => {
    if (hoverInfo) return hoverInfo;
    if (clampedActiveIdx === null) return null;
    const s = samples[clampedActiveIdx];
    if (!s) return null;
    return {
      xPct: 0,
      tMs: s.t * 1000,
      values: traceCatalog.filter((t) => visibleTraces.includes(t.key)).map((t) => ({
        label: t.label,
        color: t.color,
        value: s[t.key],
      })),
    };
  }, [hoverInfo, clampedActiveIdx, samples, traceCatalog, visibleTraces]);

  return (
    <div
      className={`relative w-full ${heightClass} cursor-crosshair select-none rounded-xl border ml-plot`}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setHoverInfo(null)}
      onClick={(e) => {
        if (!onSelectSampleIndex) return;
        const hit = computeIdxFromEvent(e);
        if (hit) onSelectSampleIndex(hit.idx);
      }}
    >
      <canvas ref={canvasRef} role="img" className="block h-full w-full" aria-label="Time-domain oscilloscope plot" />
      {hoverInfo && (
        <div
          className="pointer-events-none absolute top-4 bottom-7 w-px bg-[#087f8c]/55 dark:bg-[#35c6c8]/55"
          style={{ left: `${hoverInfo.xPct}%` }}
        />
      )}
      {liveReadout && (
        <div className="pointer-events-none absolute top-3 right-3 max-w-[calc(100%-1.5rem)] rounded-lg border ml-card px-3 py-2 font-mono text-xs sm:text-sm text-[var(--ml-text-primary)] shadow-lg dark:border-[#303945] dark:bg-[#1c222b]/95 dark:text-[#f1f4f8]">
          <div className="text-[var(--ml-text-muted)] tabular-nums">t = {liveReadout.tMs.toFixed(2)} ms</div>
          {liveReadout.values.map((v) => (
            <div key={v.label} className="flex items-center justify-between gap-4">
              <span style={{ color: v.color }}>{v.label}</span>
              <span className="tabular-nums">{v.value.toFixed(3)} V</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
