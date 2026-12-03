import { useEffect, useRef, useState } from 'react';
import type { TimeSample } from '../../types/simulation';

export type TraceKey =
  | 'message'
  | 'fourierApprox'
  | 'transmitted'
  | 'received'
  | 'demodulated'
  | 'envelope';

interface TraceStyle {
  key: TraceKey;
  label: string;
  color: string;
  dashed?: boolean;
}

export const TRACE_CATALOG: TraceStyle[] = [
  { key: 'transmitted', label: 'Tx Signal s(t)', color: '#06b6d4' },
  { key: 'received', label: 'Rx Signal r(t)', color: '#60a5fa' },
  { key: 'message', label: 'Original Message m(t)', color: '#34d399' },
  { key: 'demodulated', label: 'Recovered Output', color: '#f59e0b' },
  { key: 'envelope', label: 'Envelope |z(t)|', color: '#a78bfa', dashed: true },
  { key: 'fourierApprox', label: 'Fourier Sum', color: '#f472b6', dashed: true },
];

interface OscilloscopePlotProps {
  samples: TimeSample[];
  visibleTraces: TraceKey[];
  windowCycles?: number;
  heightClass?: string;
  observationNote?: string;
}

export function OscilloscopePlot({
  samples,
  visibleTraces,
  windowCycles = 320,
  heightClass = 'h-72',
  observationNote,
}: OscilloscopePlotProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hoverInfo, setHoverInfo] = useState<{
    xPct: number;
    tMs: number;
    values: Array<{ label: string; color: string; value: number }>;
  } | null>(null);

  const sliceCount = Math.min(samples.length, windowCycles);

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
    const padLeft = 64;
    const padRight = 18;
    const padTop = 20;
    const padBottom = 34;
    const plotW = Math.max(40, w - padLeft - padRight);
    const plotH = Math.max(40, h - padTop - padBottom);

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
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.11)';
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
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.beginPath();
    ctx.moveTo(padLeft, zeroY);
    ctx.lineTo(padLeft + plotW, zeroY);
    ctx.stroke();

    // Axis labels (13px-14px high contrast)
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '13px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`+${maxAbs.toFixed(1)} V`, padLeft - 8, padTop + 12);
    ctx.fillText('0 V', padLeft - 8, zeroY + 4);
    ctx.fillText(`-${maxAbs.toFixed(1)} V`, padLeft - 8, padTop + plotH);

    const endMs = (samples[sliceCount - 1]?.t ?? 0) * 1000;
    ctx.textAlign = 'left';
    ctx.fillText('0 ms', padLeft, h - 10);
    ctx.textAlign = 'center';
    ctx.fillText(`Time: ${(endMs / 2).toFixed(1)} ms`, padLeft + plotW / 2, h - 10);
    ctx.textAlign = 'right';
    ctx.fillText(`${endMs.toFixed(1)} ms`, padLeft + plotW, h - 10);

    // Draw each visible trace
    const denom = Math.max(1, sliceCount - 1);
    for (const trace of TRACE_CATALOG) {
      if (!visibleTraces.includes(trace.key)) continue;
      ctx.strokeStyle = trace.color;
      ctx.lineWidth = trace.key === 'transmitted' ? 2.0 : 1.85;
      ctx.setLineDash(trace.dashed ? [6, 4] : []);
      ctx.beginPath();
      for (let i = 0; i < sliceCount; i++) {
        const x = padLeft + (i / denom) * plotW;
        const y = zeroY - (samples[i][trace.key] / maxAbs) * (plotH / 2);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();
  }, [samples, visibleTraces, sliceCount]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left - 64) / Math.max(1, rect.width - 82);
    if (relX < 0 || relX > 1 || sliceCount === 0) {
      setHoverInfo(null);
      return;
    }
    const idx = Math.min(sliceCount - 1, Math.max(0, Math.round(relX * (sliceCount - 1))));
    const s = samples[idx];
    setHoverInfo({
      xPct: ((e.clientX - rect.left) / rect.width) * 100,
      tMs: s.t * 1000,
      values: TRACE_CATALOG.filter((t) => visibleTraces.includes(t.key)).map((t) => ({
        label: t.label,
        color: t.color,
        value: s[t.key],
      })),
    });
  };

  return (
    <div className="space-y-2">
      <div
        className={`relative w-full ${heightClass} cursor-crosshair select-none rounded-lg border border-slate-800 bg-[#060913]`}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoverInfo(null)}
      >
        <canvas
          ref={canvasRef}
          className="block h-full w-full"
          aria-label="Time-domain oscilloscope waveform plot showing voltage in Volts versus time in milliseconds"
        />
        {hoverInfo && (
          <>
            <div
              className="pointer-events-none absolute top-4 bottom-8 w-px bg-cyan-400/60"
              style={{ left: `${hoverInfo.xPct}%` }}
            />
            <div className="pointer-events-none absolute top-2.5 right-3 rounded-lg border border-slate-700/90 bg-[#0b1120]/95 px-3 py-2 font-mono text-[13px] text-slate-200 shadow-lg">
              <div className="mb-1 text-slate-300 font-semibold">
                Time = {hoverInfo.tMs.toFixed(2)} ms
              </div>
              {hoverInfo.values.map((v) => (
                <div key={v.label} className="flex items-center justify-between gap-4">
                  <span style={{ color: v.color }}>{v.label}</span>
                  <span className="tabular-nums font-medium">{v.value.toFixed(3)} V</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
      {observationNote && (
        <p className="moged-support text-slate-400">
          <span className="font-semibold text-cyan-300">What to look for:</span> {observationNote}
        </p>
      )}
    </div>
  );
}
