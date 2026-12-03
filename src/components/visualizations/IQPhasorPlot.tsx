import type { IQSample } from '../../types/simulation';

interface IQPhasorPlotProps {
  trajectory: IQSample[];
  heightClass?: string;
  observationNote?: string;
}

export function IQPhasorPlot({
  trajectory,
  heightClass = 'h-64',
  observationNote,
}: IQPhasorPlotProps) {
  const size = 260;
  const cx = size / 2;
  const cy = size / 2;

  let maxMag = 1.2;
  for (const pt of trajectory) {
    const r = Math.max(Math.abs(pt.i), Math.abs(pt.q));
    if (r > maxMag) maxMag = r;
  }
  maxMag *= 1.15;
  const scale = (size * 0.39) / maxMag;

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
    <div className="space-y-2">
      <div
        className={`relative flex items-center justify-center rounded-lg border border-slate-800 bg-[#060913] p-2.5 ${heightClass}`}
      >
        <svg
          viewBox={`0 0 ${size} ${size}`}
          className="h-full max-h-full w-auto"
          role="img"
          aria-label="In-Phase and Quadrature (I/Q) complex signal path diagram"
        >
          {/* Reference Circles */}
          <circle cx={cx} cy={cy} r={scale * 0.5} fill="none" stroke="rgba(148,163,184,0.14)" strokeDasharray="3 3" />
          <circle cx={cx} cy={cy} r={scale * 1.0} fill="none" stroke="rgba(148,163,184,0.24)" />

          {/* Orthogonal Axes */}
          <line x1={14} y1={cy} x2={size - 14} y2={cy} stroke="rgba(148,163,184,0.28)" />
          <line x1={cx} y1={14} x2={cx} y2={size - 14} stroke="rgba(148,163,184,0.28)" />

          <text
            x={size - 12}
            y={cy - 8}
            textAnchor="end"
            fill="#cbd5e1"
            fontSize="13"
            fontFamily="IBM Plex Mono, monospace"
          >
            +I (In-Phase)
          </text>
          <text
            x={cx + 8}
            y={22}
            fill="#cbd5e1"
            fontSize="13"
            fontFamily="IBM Plex Mono, monospace"
          >
            +Q (Quad)
          </text>
          <text
            x={cx + scale * 1.0 + 4}
            y={cy + 14}
            fill="#94a3b8"
            fontSize="12"
            fontFamily="IBM Plex Mono, monospace"
          >
            1.0
          </text>

          {/* Trajectory */}
          <path d={pathData} fill="none" stroke="#a78bfa" strokeWidth="2" strokeLinecap="round" />

          {/* Active tip sample */}
          {cleanTraj.length > 0 && (
            <circle
              cx={cx + cleanTraj[cleanTraj.length - 1].i * scale}
              cy={cy - cleanTraj[cleanTraj.length - 1].q * scale}
              r="4.5"
              fill="#22d3ee"
            />
          )}
        </svg>
      </div>
      <p className="moged-support text-slate-400">
        <span className="font-semibold text-violet-300">How to read:</span>{' '}
        {observationNote ??
          'Distance from the center shows signal strength (amplitude), and angle shows carrier phase.'}
      </p>
    </div>
  );
}
