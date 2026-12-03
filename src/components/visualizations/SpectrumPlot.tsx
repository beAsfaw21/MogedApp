import { useMemo, useState } from 'react';
import type { SpectrumBin } from '../../types/simulation';

interface SpectrumPlotProps {
  spectrum: SpectrumBin[];
  carrierFreqHz?: number;
  carsonBandwidthHz?: number;
  bandwidthStartHz?: number;
  bandwidthEndHz?: number;
  maxDisplayFreqHz?: number;
  showRx?: boolean;
  heightClass?: string;
  observationNote?: string;
}

export function SpectrumPlot({
  spectrum,
  carrierFreqHz = 640,
  carsonBandwidthHz = 0,
  bandwidthStartHz,
  bandwidthEndHz,
  maxDisplayFreqHz = 1600,
  showRx = true,
  heightClass = 'h-64',
  observationNote,
}: SpectrumPlotProps) {
  const [hoverBin, setHoverBin] = useState<SpectrumBin | null>(null);

  const visibleBins = useMemo(
    () => spectrum.filter((b) => b.freqHz <= maxDisplayFreqHz),
    [spectrum, maxDisplayFreqHz]
  );

  const width = 680;
  const height = 250;
  const padL = 62;
  const padR = 18;
  const padT = 20;
  const padB = 42;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const minDb = -70;
  const maxDb = 5;

  const toX = (f: number) => padL + (f / maxDisplayFreqHz) * plotW;
  const toY = (db: number) => {
    const clamped = Math.max(minDb, Math.min(maxDb, db));
    return padT + ((maxDb - clamped) / (maxDb - minDb)) * plotH;
  };

  const txPath = useMemo(() => {
    return visibleBins
      .map(
        (b, i) =>
          `${i === 0 ? 'M' : 'L'} ${toX(b.freqHz).toFixed(1)} ${toY(b.txMagDb).toFixed(1)}`
      )
      .join(' ');
  }, [visibleBins, maxDisplayFreqHz]);

  const rxPath = useMemo(() => {
    return visibleBins
      .map(
        (b, i) =>
          `${i === 0 ? 'M' : 'L'} ${toX(b.freqHz).toFixed(1)} ${toY(b.rxMagDb).toFixed(1)}`
      )
      .join(' ');
  }, [visibleBins, maxDisplayFreqHz]);

  const freqTicks = useMemo(() => {
    const steps = 4;
    return Array.from({ length: steps + 1 }, (_, i) =>
      Math.round((maxDisplayFreqHz / steps) * i)
    );
  }, [maxDisplayFreqHz]);

  const rawLeft =
    bandwidthStartHz !== undefined
      ? bandwidthStartHz
      : Math.max(0, carrierFreqHz - carsonBandwidthHz / 2);
  const rawRight =
    bandwidthEndHz !== undefined
      ? bandwidthEndHz
      : carrierFreqHz + carsonBandwidthHz / 2;

  const bwLeft = Math.max(0, Math.min(maxDisplayFreqHz, rawLeft));
  const bwRight = Math.max(0, Math.min(maxDisplayFreqHz, rawRight));
  const hasBwShade = bwRight > bwLeft && (carsonBandwidthHz > 0 || bandwidthEndHz !== undefined);

  return (
    <div className="space-y-2">
      <div
        className={`relative w-full ${heightClass} rounded-lg border border-slate-800 bg-[#060913] p-2`}
      >
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-full w-full cursor-crosshair"
          preserveAspectRatio="none"
          onMouseMove={(e) => {
            if (visibleBins.length === 0) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const xNorm = (e.clientX - rect.left) / rect.width;
            const fTarget = ((xNorm * width - padL) / plotW) * maxDisplayFreqHz;
            const nearest = visibleBins.reduce((best, curr) =>
              Math.abs(curr.freqHz - fTarget) < Math.abs(best.freqHz - fTarget) ? curr : best
            );
            setHoverBin(nearest);
          }}
          onMouseLeave={() => setHoverBin(null)}
          role="img"
          aria-label="Frequency-domain spectrum plot showing signal level in dBV versus frequency in Hertz"
        >
          {/* Horizontal dB grid */}
          {[-60, -40, -20, 0].map((db) => (
            <g key={db}>
              <line
                x1={padL}
                y1={toY(db)}
                x2={padL + plotW}
                y2={toY(db)}
                stroke="rgba(148,163,184,0.13)"
                strokeWidth="1"
              />
              <text
                x={padL - 8}
                y={toY(db) + 4}
                textAnchor="end"
                fill="#cbd5e1"
                fontSize="13"
                fontFamily="IBM Plex Mono, monospace"
              >
                {db}
              </text>
            </g>
          ))}

          {/* Y-axis unit label */}
          <text
            x={padL - 8}
            y={padT - 5}
            textAnchor="end"
            fill="#94a3b8"
            fontSize="12"
            fontFamily="IBM Plex Mono, monospace"
          >
            dBV
          </text>

          {/* Dynamic vertical frequency ticks */}
          {freqTicks.map((f, idx) => (
            <g key={f}>
              <line
                x1={toX(f)}
                y1={padT}
                x2={toX(f)}
                y2={padT + plotH}
                stroke="rgba(148,163,184,0.11)"
                strokeWidth="1"
              />
              <text
                x={toX(f)}
                y={padT + plotH + 17}
                textAnchor={idx === 0 ? 'start' : idx === freqTicks.length - 1 ? 'end' : 'middle'}
                fill="#cbd5e1"
                fontSize="13"
                fontFamily="IBM Plex Mono, monospace"
              >
                {f} Hz
              </text>
            </g>
          ))}

          {/* X-axis title */}
          <text
            x={padL + plotW / 2}
            y={height - 5}
            textAnchor="middle"
            fill="#94a3b8"
            fontSize="13"
            fontFamily="DM Sans, sans-serif"
          >
            Frequency (Hz)
          </text>

          {/* Occupied / Carson Bandwidth Shaded Region */}
          {hasBwShade && (
            <rect
              x={toX(bwLeft)}
              y={padT}
              width={Math.max(2, toX(bwRight) - toX(bwLeft))}
              height={plotH}
              fill="rgba(6, 182, 212, 0.09)"
              stroke="rgba(6, 182, 212, 0.35)"
              strokeDasharray="4 3"
            />
          )}

          {/* Carrier Frequency Reference Line */}
          {carrierFreqHz > 0 && carrierFreqHz <= maxDisplayFreqHz && (
            <line
              x1={toX(carrierFreqHz)}
              y1={padT}
              x2={toX(carrierFreqHz)}
              y2={padT + plotH}
              stroke="rgba(167, 139, 250, 0.45)"
              strokeWidth="1.2"
              strokeDasharray="3 4"
            />
          )}

          {/* Rx spectrum (includes AWGN floor) */}
          {showRx && (
            <path d={rxPath} fill="none" stroke="#60a5fa" strokeWidth="1.4" opacity="0.75" />
          )}

          {/* Tx spectrum */}
          <path d={txPath} fill="none" stroke="#06b6d4" strokeWidth="2" />

          {/* Crosshair */}
          {hoverBin && (
            <g>
              <line
                x1={toX(hoverBin.freqHz)}
                y1={padT}
                x2={toX(hoverBin.freqHz)}
                y2={padT + plotH}
                stroke="rgba(34,211,238,0.65)"
                strokeWidth="1.2"
              />
              <circle
                cx={toX(hoverBin.freqHz)}
                cy={toY(hoverBin.txMagDb)}
                r="4"
                fill="#22d3ee"
              />
            </g>
          )}
        </svg>

        {hoverBin && (
          <div className="pointer-events-none absolute top-2.5 right-3 rounded-lg border border-slate-700/90 bg-[#0b1120]/95 px-3 py-2 font-mono text-[13px] text-slate-200 shadow-lg">
            <div className="mb-0.5 text-slate-300 font-semibold">
              Freq = {hoverBin.freqHz.toFixed(0)} Hz
            </div>
            <div className="text-cyan-300 tabular-nums">Tx Level: {hoverBin.txMagDb.toFixed(1)} dBV</div>
            {showRx && (
              <div className="text-blue-400 tabular-nums">Rx Level: {hoverBin.rxMagDb.toFixed(1)} dBV</div>
            )}
          </div>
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
