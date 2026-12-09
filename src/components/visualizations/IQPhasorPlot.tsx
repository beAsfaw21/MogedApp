import { useChartTheme } from '../../context/ThemeContext';
import type { IQSample } from '../../types/simulation';

interface IQPhasorPlotProps {
  trajectory: IQSample[];
  heightClass?: string;
  activeSampleIndex?: number | null;
}

export function IQPhasorPlot({
  trajectory,
  heightClass = 'h-72 sm:h-80',
  activeSampleIndex = null,
}: IQPhasorPlotProps) {
  const palette = useChartTheme();
  const size = 240;
  const cx = size / 2;
  const cy = size / 2;

  let maxMag = 1.2;
  for (const pt of trajectory) {
    const r = Math.max(Math.abs(pt.i), Math.abs(pt.q));
    if (r > maxMag) maxMag = r;
  }
  maxMag *= 1.15;
  const scale = (size * 0.42) / maxMag;

  // Skip first/last 12 samples to avoid Hilbert boundary edge artifacts in trajectory display
  const cleanTraj = trajectory.length > 40 ? trajectory.slice(12, -12) : trajectory;
  const activeTrajIdx =
    cleanTraj.length > 0 && activeSampleIndex !== null
      ? Math.min(cleanTraj.length - 1, Math.max(0, activeSampleIndex % cleanTraj.length))
      : null;

  const drawnTraj =
    activeTrajIdx !== null ? cleanTraj.slice(0, activeTrajIdx + 1) : cleanTraj;

  const pathData = drawnTraj
    .map((pt, idx) => {
      const x = cx + pt.i * scale;
      const y = cy - pt.q * scale;
      return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  const activePt =
    cleanTraj.length > 0
      ? activeTrajIdx !== null
        ? cleanTraj[activeTrajIdx]
        : cleanTraj[cleanTraj.length - 1]
      : null;

  const tipX = activePt ? cx + activePt.i * scale : cx;
  const tipY = activePt ? cy - activePt.q * scale : cy;
  const envMag = activePt ? Math.hypot(activePt.i, activePt.q) : 0;
  const phaseDeg = activePt ? (Math.atan2(activePt.q, activePt.i) * 180) / Math.PI : 0;

  return (
    <div className={`relative flex items-center justify-center rounded-xl border ml-plot p-3 ${heightClass}`}>
      <svg viewBox={`0 0 ${size} ${size}`} className="h-full max-h-full w-auto" role="img" aria-label="I/Q Complex Envelope Phasor Diagram">
        {/* Reference Circles */}
        <circle cx={cx} cy={cy} r={scale * 0.5} fill="none" stroke={palette.grid} strokeDasharray="3 3" />
        <circle cx={cx} cy={cy} r={scale * 1.0} fill="none" stroke={palette.gridStrong} />

        {/* Orthogonal Axes */}
        <line x1={12} y1={cy} x2={size - 12} y2={cy} stroke={palette.axis} />
        <line x1={cx} y1={12} x2={cx} y2={size - 12} stroke={palette.axis} />

        <text x={size - 14} y={cy - 8} textAnchor="end" fill={palette.tick} fontSize="12" fontFamily="IBM Plex Mono, monospace">
          I(t)
        </text>
        <text x={cx + 8} y={22} fill={palette.tick} fontSize="12" fontFamily="IBM Plex Mono, monospace">
          Q(t)
        </text>

        {/* Trajectory */}
        {pathData && (
          <path d={pathData} fill="none" stroke={palette.traceEnvelope} strokeWidth="1.95" strokeLinecap="round" opacity={activeSampleIndex !== null ? 0.85 : 1} />
        )}

        {/* Active Rotating Phasor Vector when dynamic or tip marker in static */}
        {activePt && (
          <g>
            {activeSampleIndex !== null && (
              <>
                <line
                  x1={cx}
                  y1={cy}
                  x2={tipX}
                  y2={tipY}
                  stroke={palette.tracePrimary}
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <circle
                  cx={tipX}
                  cy={tipY}
                  r="6.5"
                  fill="none"
                  stroke={palette.tracePrimary}
                  strokeWidth="1.2"
                  opacity="0.65"
                />
              </>
            )}
            <circle cx={tipX} cy={tipY} r="4" fill={palette.tracePrimary} />
          </g>
        )}
      </svg>

      {activeSampleIndex !== null && activePt && (
        <div className="pointer-events-none absolute bottom-2.5 left-3 right-3 flex items-center justify-between font-mono text-[11px] text-[var(--ml-text-muted)] tabular-nums">
          <span>|z̃| = {envMag.toFixed(2)} V</span>
          <span>∠z̃ = {phaseDeg.toFixed(0)}°</span>
        </div>
      )}
    </div>
  );
}
