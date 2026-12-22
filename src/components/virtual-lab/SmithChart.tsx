import { useId, useMemo, useState } from 'react';
import { RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import type { FrequencySweepPoint } from '../../types/virtualLabComplexImpedance';
import {
  formatComplex,
  formatFrequencyHz,
  getReactanceArc,
  getResistanceCircle,
} from '../../features/virtual-lab/complexImpedance';

const RESISTANCE_GRID = [0, 0.2, 0.5, 1, 2, 5] as const;
const REACTANCE_GRID = [0.2, 0.5, 1, 2, 5] as const;
const ZOOM_LEVELS = [1, 1.5, 2.5, 4] as const;

// SVG coordinate mapping: unit circle radius = 100 in mathematical space
const CHART_RADIUS = 100;
const BASE_HALF_EXTENT = 122; // Leaves room for crisp axis labels around |Γ|=1

function toSvgX(gammaRe: number): number {
  return gammaRe * CHART_RADIUS;
}
function toSvgY(gammaIm: number): number {
  // SVG Y grows downward, mathematical Im(Γ) grows upward
  return -gammaIm * CHART_RADIUS;
}

interface SmithChartProps {
  points: readonly FrequencySweepPoint[];
  selectedIndex: number;
  onSelectIndex: (index: number) => void;
  className?: string;
  /** Optional transmission-line rotation trajectory tracing Γ_L → Γ_in at operating frequency. */
  lineRotationPoints?: ReadonlyArray<{ x: number; y: number }>;
  /** Optional load reflection marker (Γ_L). */
  loadMarker?: { x: number; y: number; label?: string } | null;
  /** Optional input reflection marker (Γ_in). */
  inputMarker?: { x: number; y: number; label?: string } | null;
  /** Optional custom heading text. */
  title?: string;
}

export function SmithChart({
  points,
  selectedIndex,
  onSelectIndex,
  className = '',
  lineRotationPoints,
  loadMarker = null,
  inputMarker = null,
  title = 'Smith Chart (Normalized Γ-Plane)',
}: SmithChartProps) {
  const clipId = useId();
  const [zoomIdx, setZoomIdx] = useState(0);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const zoom = ZOOM_LEVELS[zoomIdx];
  const safeSelectedIndex =
    points.length > 0 ? Math.max(0, Math.min(selectedIndex, points.length - 1)) : 0;
  const activeIndex = hoveredIndex ?? safeSelectedIndex;
  const activePoint = points[activeIndex] ?? null;

  const resistanceCircles = useMemo(
    () =>
      RESISTANCE_GRID.map((r) => getResistanceCircle(r)).filter(
        (c): c is NonNullable<typeof c> => c !== null
      ),
    []
  );

  const reactanceArcs = useMemo(() => {
    const out: Array<NonNullable<ReturnType<typeof getReactanceArc>>> = [];
    for (const x of REACTANCE_GRID) {
      const pos = getReactanceArc(x);
      const neg = getReactanceArc(-x);
      if (pos) out.push(pos);
      if (neg) out.push(neg);
    }
    return out;
  }, []);

  const trajectoryPoints = useMemo(() => {
    if (points.length === 0) return '';
    return points
      .filter((pt) => Number.isFinite(pt.smithX) && Number.isFinite(pt.smithY))
      .map((pt) => `${toSvgX(pt.smithX).toFixed(2)},${toSvgY(pt.smithY).toFixed(2)}`)
      .join(' ');
  }, [points]);

  const lineArcPoints = useMemo(() => {
    if (!lineRotationPoints || lineRotationPoints.length < 2) return '';
    return lineRotationPoints
      .filter((pt) => Number.isFinite(pt.x) && Number.isFinite(pt.y))
      .map((pt) => `${toSvgX(pt.x).toFixed(2)},${toSvgY(pt.y).toFixed(2)}`)
      .join(' ');
  }, [lineRotationPoints]);

  // ViewBox centers on the selected point when zoomed in so students can inspect near-match loops
  const halfExtent = BASE_HALF_EXTENT / zoom;
  const centerX =
    zoom > 1 && activePoint && Math.abs(activePoint.smithX) <= 1.2
      ? toSvgX(activePoint.smithX)
      : 0;
  const centerY =
    zoom > 1 && activePoint && Math.abs(activePoint.smithY) <= 1.2
      ? toSvgY(activePoint.smithY)
      : 0;
  const viewBox = `${(centerX - halfExtent).toFixed(2)} ${(centerY - halfExtent).toFixed(2)} ${(halfExtent * 2).toFixed(2)} ${(halfExtent * 2).toFixed(2)}`;

  const handleSvgKeyDown = (e: React.KeyboardEvent<SVGSVGElement>) => {
    if (points.length === 0) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      onSelectIndex(Math.min(points.length - 1, safeSelectedIndex + 1));
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      onSelectIndex(Math.max(0, safeSelectedIndex - 1));
    } else if (e.key === 'Home') {
      e.preventDefault();
      onSelectIndex(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      onSelectIndex(points.length - 1);
    }
  };

  const hasNonPassivePoints = points.some((pt) => pt.reflectionMagnitude > 1 + 1e-6);

  return (
    <div
      className={`flex flex-col rounded-xl border border-[var(--ml-border)] bg-[var(--ml-bg-plot)] p-2 ${className}`}
    >
      {/* Chart header + zoom controls */}
      <div className="mb-1 flex items-center justify-between gap-2 px-1">
        <div className="min-w-0">
          <span className="text-[11px] font-semibold text-[var(--ml-text-primary)]">
            {title}
          </span>
          <span className="ml-1.5 font-mono text-[10px] text-[var(--ml-text-muted)]">
            z = Z / Z<sub>0</sub> · {zoom}×
          </span>
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setZoomIdx((i) => Math.max(0, i - 1))}
            disabled={zoomIdx === 0}
            aria-label="Zoom out Smith chart"
            title="Zoom out"
            className="inline-flex h-6 w-6 items-center justify-center rounded border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] text-[var(--ml-text-body)] hover:bg-[var(--ml-bg-subtle)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <ZoomOut className="h-3 w-3" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setZoomIdx((i) => Math.min(ZOOM_LEVELS.length - 1, i + 1))}
            disabled={zoomIdx === ZOOM_LEVELS.length - 1}
            aria-label="Zoom in Smith chart"
            title="Zoom in around selected point"
            className="inline-flex h-6 w-6 items-center justify-center rounded border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] text-[var(--ml-text-body)] hover:bg-[var(--ml-bg-subtle)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <ZoomIn className="h-3 w-3" aria-hidden="true" />
          </button>
          {zoomIdx > 0 && (
            <button
              type="button"
              onClick={() => setZoomIdx(0)}
              aria-label="Reset Smith chart zoom"
              title="Reset zoom"
              className="inline-flex h-6 w-6 items-center justify-center rounded border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] text-[var(--ml-text-body)] hover:bg-[var(--ml-bg-subtle)] cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Exact SVG Smith Chart */}
      <div className="relative flex flex-1 items-center justify-center min-h-[210px]">
        <svg
          viewBox={viewBox}
          role="img"
          tabIndex={0}
          onKeyDown={handleSvgKeyDown}
          aria-label="Interactive Smith chart showing normalized impedance trajectory in the complex reflection coefficient plane. Use Left and Right arrow keys to step through sweep frequencies."
          className="h-full w-full max-h-[270px] max-w-[270px] select-none outline-none focus-visible:ring-2 focus-visible:ring-[var(--ml-accent)] rounded-lg"
        >
          <defs>
            <clipPath id={clipId}>
              <circle cx="0" cy="0" r={CHART_RADIUS} />
            </clipPath>
          </defs>

          {/* Outer passive unit circle background */}
          <circle
            cx="0"
            cy="0"
            r={CHART_RADIUS}
            fill="var(--ml-bg-surface)"
            stroke="var(--ml-border-strong)"
            strokeWidth={1.1 / Math.sqrt(zoom)}
          />

          {/* Exact constant-reactance arcs clipped to |Γ| <= 1 */}
          <g clipPath={`url(#${clipId})`}>
            {reactanceArcs.map((arc) => (
              <circle
                key={`x-${arc.value}`}
                cx={toSvgX(arc.centerX)}
                cy={toSvgY(arc.centerY)}
                r={arc.radius * CHART_RADIUS}
                fill="none"
                stroke="var(--ml-border-strong)"
                strokeOpacity={Math.abs(arc.value) === 1 ? 0.6 : 0.35}
                strokeWidth={(Math.abs(arc.value) === 1 ? 0.8 : 0.55) / Math.sqrt(zoom)}
              />
            ))}

            {/* Exact constant-resistance circles */}
            {resistanceCircles.map((circle) => (
              <circle
                key={`r-${circle.value}`}
                cx={toSvgX(circle.centerX)}
                cy={toSvgY(circle.centerY)}
                r={circle.radius * CHART_RADIUS}
                fill="none"
                stroke="var(--ml-border-strong)"
                strokeOpacity={circle.value === 1 || circle.value === 0 ? 0.72 : 0.42}
                strokeWidth={
                  (circle.value === 0 ? 1.1 : circle.value === 1 ? 0.85 : 0.55) / Math.sqrt(zoom)
                }
              />
            ))}

            {/* Horizontal real axis (X = 0) */}
            <line
              x1={-CHART_RADIUS}
              y1={0}
              x2={CHART_RADIUS}
              y2={0}
              stroke="var(--ml-text-muted)"
              strokeOpacity={0.55}
              strokeWidth={0.75 / Math.sqrt(zoom)}
            />
          </g>

          {/* Subtle unit-circle perimeter on top */}
          <circle
            cx="0"
            cy="0"
            r={CHART_RADIUS}
            fill="none"
            stroke="var(--ml-text-muted)"
            strokeOpacity={0.65}
            strokeWidth={0.9 / Math.sqrt(zoom)}
          />

          {/* Resistance circle labels along real axis */}
          {[0.2, 0.5, 1, 2, 5].map((r) => {
            const u = (r - 1) / (r + 1);
            return (
              <text
                key={`rlbl-${r}`}
                x={toSvgX(u) + 1.5}
                y={-2.5}
                fontSize={5.8 / Math.sqrt(zoom)}
                fill="var(--ml-text-muted)"
                fontFamily="ui-monospace, monospace"
              >
                {r}
              </text>
            );
          })}

          {/* Reactance arc labels around the unit circle perimeter */}
          {[
            { x: 0.5, label: '+j0.5' },
            { x: 1, label: '+j1' },
            { x: 2, label: '+j2' },
            { x: -0.5, label: '−j0.5' },
            { x: -1, label: '−j1' },
            { x: -2, label: '−j2' },
          ].map(({ x, label }) => {
            const denom = 1 + x * x;
            const u = (x * x - 1) / denom;
            const v = (2 * x) / denom;
            return (
              <text
                key={`xlbl-${x}`}
                x={toSvgX(u * 1.1)}
                y={toSvgY(v * 1.1) + 2}
                textAnchor="middle"
                fontSize={5.6 / Math.sqrt(zoom)}
                fill="var(--ml-text-muted)"
                fontFamily="ui-monospace, monospace"
              >
                {label}
              </text>
            );
          })}

          {/* Short / Open labels */}
          <text
            x={-105}
            y={2}
            textAnchor="end"
            fontSize={5.8 / Math.sqrt(zoom)}
            fill="var(--ml-text-secondary)"
            fontFamily="ui-monospace, monospace"
          >
            0
          </text>
          <text
            x={105}
            y={2}
            textAnchor="start"
            fontSize={5.8 / Math.sqrt(zoom)}
            fill="var(--ml-text-secondary)"
            fontFamily="ui-monospace, monospace"
          >
            ∞
          </text>
          <text
            x={0}
            y={-108}
            textAnchor="middle"
            fontSize={5.2 / Math.sqrt(zoom)}
            fill="var(--ml-text-muted)"
          >
            Inductive (+jX)
          </text>
          <text
            x={0}
            y={113}
            textAnchor="middle"
            fontSize={5.2 / Math.sqrt(zoom)}
            fill="var(--ml-text-muted)"
          >
            Capacitive (−jX)
          </text>

          {/* Center matched reference marker z = 1 + j0 */}
          <circle
            cx={0}
            cy={0}
            r={2 / Math.sqrt(zoom)}
            fill="var(--ml-bg-surface)"
            stroke="var(--ml-accent)"
            strokeWidth={0.9 / Math.sqrt(zoom)}
          />

          {/* Frequency sweep trajectory */}
          {trajectoryPoints && (
            <polyline
              points={trajectoryPoints}
              fill="none"
              stroke="var(--ml-accent)"
              strokeWidth={1.9 / Math.sqrt(zoom)}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Optional transmission-line rotation arc Γ_L → Γ_in */}
          {lineArcPoints && (
            <polyline
              points={lineArcPoints}
              fill="none"
              stroke="#10b981"
              strokeWidth={1.7 / Math.sqrt(zoom)}
              strokeDasharray={`${3.2 / Math.sqrt(zoom)} ${2 / Math.sqrt(zoom)}`}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Optional load (Γ_L) and input (Γ_in) markers */}
          {loadMarker && (
            <g pointerEvents="none">
              <circle
                cx={toSvgX(loadMarker.x)}
                cy={toSvgY(loadMarker.y)}
                r={3.6 / Math.sqrt(zoom)}
                fill="#f59e0b"
                stroke="var(--ml-bg-surface)"
                strokeWidth={0.9 / Math.sqrt(zoom)}
              >
                <title>{loadMarker.label ?? 'Load Γ_L'}</title>
              </circle>
              <text
                x={toSvgX(loadMarker.x) + 4.5 / Math.sqrt(zoom)}
                y={toSvgY(loadMarker.y) - 3.5 / Math.sqrt(zoom)}
                fontSize={5.4 / Math.sqrt(zoom)}
                fontFamily="ui-monospace, monospace"
                fontWeight="bold"
                fill="#d97706"
              >
                {loadMarker.label ?? 'ΓL'}
              </text>
            </g>
          )}
          {inputMarker && (
            <g pointerEvents="none">
              <circle
                cx={toSvgX(inputMarker.x)}
                cy={toSvgY(inputMarker.y)}
                r={3.6 / Math.sqrt(zoom)}
                fill="#10b981"
                stroke="var(--ml-bg-surface)"
                strokeWidth={0.9 / Math.sqrt(zoom)}
              >
                <title>{inputMarker.label ?? 'Input Γ_in'}</title>
              </circle>
              <text
                x={toSvgX(inputMarker.x) + 4.5 / Math.sqrt(zoom)}
                y={toSvgY(inputMarker.y) + 6 / Math.sqrt(zoom)}
                fontSize={5.4 / Math.sqrt(zoom)}
                fontFamily="ui-monospace, monospace"
                fontWeight="bold"
                fill="#059669"
              >
                {inputMarker.label ?? 'Γin'}
              </text>
            </g>
          )}

          {/* Start / Stop sweep markers */}
          {points.length >= 2 && (
            <>
              <circle
                cx={toSvgX(points[0].smithX)}
                cy={toSvgY(points[0].smithY)}
                r={2.8 / Math.sqrt(zoom)}
                fill="#10b981"
                stroke="var(--ml-bg-surface)"
                strokeWidth={0.8 / Math.sqrt(zoom)}
              >
                <title>Start: {formatFrequencyHz(points[0].frequencyHz)}</title>
              </circle>
              <circle
                cx={toSvgX(points[points.length - 1].smithX)}
                cy={toSvgY(points[points.length - 1].smithY)}
                r={2.8 / Math.sqrt(zoom)}
                fill="#f59e0b"
                stroke="var(--ml-bg-surface)"
                strokeWidth={0.8 / Math.sqrt(zoom)}
              >
                <title>Stop: {formatFrequencyHz(points[points.length - 1].frequencyHz)}</title>
              </circle>
            </>
          )}

          {/* Interactive hit targets along sweep trajectory */}
          {points.map((pt, idx) => (
            <circle
              key={`hit-${idx}`}
              cx={toSvgX(pt.smithX)}
              cy={toSvgY(pt.smithY)}
              r={4.2 / Math.sqrt(zoom)}
              fill="transparent"
              className="cursor-pointer"
              onMouseEnter={() => setHoveredIndex(idx)}
              onMouseLeave={() => setHoveredIndex(null)}
              onClick={() => onSelectIndex(idx)}
            >
              <title>
                {formatFrequencyHz(pt.frequencyHz)} · z={formatComplex(pt.normalizedImpedance, 2)} ·
                |Γ|={pt.reflectionMagnitude.toFixed(3)}
              </title>
            </circle>
          ))}

          {/* Active / selected frequency marker */}
          {activePoint && (
            <g pointerEvents="none">
              <circle
                cx={toSvgX(activePoint.smithX)}
                cy={toSvgY(activePoint.smithY)}
                r={5.2 / Math.sqrt(zoom)}
                fill="var(--ml-accent)"
                fillOpacity={0.22}
                stroke="var(--ml-accent)"
                strokeWidth={1.1 / Math.sqrt(zoom)}
              />
              <circle
                cx={toSvgX(activePoint.smithX)}
                cy={toSvgY(activePoint.smithY)}
                r={2.6 / Math.sqrt(zoom)}
                fill="var(--ml-accent)"
                stroke="var(--ml-bg-surface)"
                strokeWidth={0.9 / Math.sqrt(zoom)}
              />
            </g>
          )}
        </svg>
      </div>

      {/* Compact legend & selected point readout */}
      <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 border-t border-[var(--ml-border-subtle)] px-1 pt-1 text-[10px] text-[var(--ml-text-muted)]">
        <div className="flex flex-wrap items-center gap-2">
          {lineArcPoints ? (
            <>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden="true" />
                Γ<sub>L</sub>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                Γ<sub>in</sub>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[var(--ml-accent)]" aria-hidden="true" />
                Sweep
              </span>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                f<sub>start</sub>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden="true" />
                f<sub>stop</sub>
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[var(--ml-accent)]" aria-hidden="true" />
                Selected
              </span>
            </>
          )}
        </div>
        {hasNonPassivePoints && (
          <span className="font-semibold text-amber-700 dark:text-amber-300">
            Points outside |Γ|=1 (non-passive)
          </span>
        )}
      </div>

      {activePoint && (
        <div className="mt-1 grid grid-cols-2 sm:grid-cols-3 gap-x-2 gap-y-0.5 rounded-lg bg-[var(--ml-bg-surface)] px-2 py-1 font-mono text-[10px] tabular-nums border border-[var(--ml-border-subtle)]">
          <div>
            <span className="text-[var(--ml-text-muted)]">f </span>
            <strong className="text-[var(--ml-text-primary)]">
              {formatFrequencyHz(activePoint.frequencyHz)}
            </strong>
          </div>
          <div>
            <span className="text-[var(--ml-text-muted)]">z </span>
            <strong className="text-[var(--ml-text-primary)]">
              {formatComplex(activePoint.normalizedImpedance, 2)}
            </strong>
          </div>
          <div>
            <span className="text-[var(--ml-text-muted)]">|Γ| </span>
            <strong className="text-[var(--ml-text-primary)]">
              {activePoint.reflectionMagnitude.toFixed(3)} ∠{activePoint.reflectionPhaseDeg.toFixed(1)}°
            </strong>
          </div>
        </div>
      )}
    </div>
  );
}
