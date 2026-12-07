import { useMemo, useState } from 'react';
import { useChartTheme } from '../../context/ThemeContext';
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
}

export function SpectrumPlot({
  spectrum,
  carrierFreqHz = 640,
  carsonBandwidthHz = 0,
  bandwidthStartHz,
  bandwidthEndHz,
  maxDisplayFreqHz = 1600,
  showRx = true,
  heightClass = 'h-72 sm:h-80',
}: SpectrumPlotProps) {
  const palette = useChartTheme();
  const [hoverBin, setHoverBin] = useState<SpectrumBin | null>(null);

  const visibleBins = useMemo(
    () => spectrum.filter((b) => b.freqHz <= maxDisplayFreqHz),
    [spectrum, maxDisplayFreqHz]
  );

  const width = 660;
  const height = 240;
  const padL = 48;
  const padR = 18;
  const padT = 18;
  const padB = 34;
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
    <div
      className={`relative w-full ${heightClass} rounded-lg border border-slate-200 bg-[#f8fafd] p-2 dark:border-slate-800 dark:bg-[#060913]`}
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
        aria-label="Frequency-domain FFT spectrum plot"
      >
        {/* Horizontal dB grid */}
        {[-60, -40, -20, 0].map((db) => (
          <g key={db}>
            <line
              x1={padL}
              y1={toY(db)}
              x2={padL + plotW}
              y2={toY(db)}
              stroke={palette.grid}
              strokeWidth="1"
            />
            <text
              x={padL - 8}
              y={toY(db) + 4}
              textAnchor="end"
              fill={palette.tick}
              fontSize="12"
              fontFamily="IBM Plex Mono, monospace"
            >
              {db}
            </text>
          </g>
        ))}

        {/* Dynamic vertical frequency ticks */}
        {freqTicks.map((f, idx) => (
          <g key={f}>
            <line
              x1={toX(f)}
              y1={padT}
              x2={toX(f)}
              y2={padT + plotH}
              stroke={palette.grid}
              strokeWidth="1"
            />
            <text
              x={toX(f)}
              y={height - 10}
              textAnchor={idx === 0 ? 'start' : idx === freqTicks.length - 1 ? 'end' : 'middle'}
              fill={palette.tick}
              fontSize="12"
              fontFamily="IBM Plex Mono, monospace"
            >
              {f} Hz
            </text>
          </g>
        ))}

        {/* Occupied / Carson Bandwidth Shaded Region */}
        {hasBwShade && (
          <rect
            x={toX(bwLeft)}
            y={padT}
            width={Math.max(2, toX(bwRight) - toX(bwLeft))}
            height={plotH}
            fill={palette.bwShadeFill}
            stroke={palette.bwShadeStroke}
            strokeDasharray="3 3"
          />
        )}

        {/* Carrier Frequency Reference Line */}
        {carrierFreqHz > 0 && carrierFreqHz <= maxDisplayFreqHz && (
          <line
            x1={toX(carrierFreqHz)}
            y1={padT}
            x2={toX(carrierFreqHz)}
            y2={padT + plotH}
            stroke={palette.carrierMarker}
            strokeWidth="1"
            strokeDasharray="2 4"
          />
        )}

        {/* Rx spectrum (includes AWGN floor) */}
        {showRx && (
          <path d={rxPath} fill="none" stroke={palette.traceSecondary} strokeWidth="1.35" opacity="0.78" />
        )}

        {/* Tx spectrum */}
        <path d={txPath} fill="none" stroke={palette.tracePrimary} strokeWidth="1.85" />

        {/* Crosshair */}
        {hoverBin && (
          <g>
            <line
              x1={toX(hoverBin.freqHz)}
              y1={padT}
              x2={toX(hoverBin.freqHz)}
              y2={padT + plotH}
              stroke={palette.crosshair}
              strokeWidth="1"
            />
            <circle
              cx={toX(hoverBin.freqHz)}
              cy={toY(hoverBin.txMagDb)}
              r="3.5"
              fill={palette.crosshairDot}
            />
          </g>
        )}
      </svg>

      {hoverBin && (
        <div className="pointer-events-none absolute top-3 right-3 max-w-[calc(100%-1.5rem)] rounded-lg border border-slate-200 bg-white/95 px-3 py-2 font-mono text-xs sm:text-sm text-slate-800 shadow-lg dark:border-slate-700/80 dark:bg-[#0b1120]/95 dark:text-slate-200">
          <div className="text-slate-500 dark:text-slate-400">f = {hoverBin.freqHz.toFixed(0)} Hz</div>
          <div className="text-sky-700 dark:text-cyan-300 tabular-nums">Tx: {hoverBin.txMagDb.toFixed(1)} dBV</div>
          {showRx && (
            <div className="text-blue-700 dark:text-blue-400 tabular-nums">Rx: {hoverBin.rxMagDb.toFixed(1)} dBV</div>
          )}
        </div>
      )}
    </div>
  );
}
