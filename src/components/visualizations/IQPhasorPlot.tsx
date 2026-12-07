import { useChartTheme } from '../../context/ThemeContext';
import type { IQSample } from '../../types/simulation';

interface IQPhasorPlotProps {
  trajectory: IQSample[];
  heightClass?: string;
}

export function IQPhasorPlot({ trajectory, heightClass = 'h-72 sm:h-80' }: IQPhasorPlotProps) {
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
  const pathData = cleanTraj
    .map((pt, idx) => {
      const x = cx + pt.i * scale;
      const y = cy - pt.q * scale;
      return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className={`relative flex items-center justify-center rounded-xl border border-slate-200 bg-[#f8fafd] p-3 dark:border-slate-800 dark:bg-[#060913] ${heightClass}`}>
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
        <path d={pathData} fill="none" stroke={palette.traceEnvelope} strokeWidth="1.85" strokeLinecap="round" />

        {/* Active tip sample */}
        {cleanTraj.length > 0 && (
          <circle
            cx={cx + cleanTraj[cleanTraj.length - 1].i * scale}
            cy={cy - cleanTraj[cleanTraj.length - 1].q * scale}
            r="4"
            fill={palette.tracePrimary}
          />
        )}
      </svg>
    </div>
  );
}
