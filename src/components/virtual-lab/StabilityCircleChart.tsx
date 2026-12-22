import { useId, useMemo, useRef, useState } from 'react';
import type { ComplexNumber, FrequencySweepSpacing } from '../../types/virtualLabComplexImpedance';
import type {
  StabilityCircle,
  StabilityPointResult,
  TwoPortStabilityDataset,
} from '../../types/virtualLabStability';
import {
  complex,
  complexMag,
  complexPhaseDeg,
  formatComplex,
  formatFrequencyHz,
  getReactanceArc,
  getResistanceCircle,
} from '../../features/virtual-lab/complexImpedance';

const CHART_RADIUS = 100;
const BASE_HALF_EXTENT = 132;
const RESISTANCE_GRID = [0, 0.5, 1, 2] as const;
const REACTANCE_GRID = [0.5, 1, 2] as const;

function toSvgX(re: number): number {
  return re * CHART_RADIUS;
}
function toSvgY(im: number): number {
  return -im * CHART_RADIUS;
}

interface StabilityCircleChartProps {
  stability: TwoPortStabilityDataset;
  selectedIndex: number;
  onSelectIndex: (index: number) => void;
  activePlane: 'load' | 'source';
  onChangePlane: (plane: 'load' | 'source') => void;
  sourceGamma: ComplexNumber;
  loadGamma: ComplexNumber;
  onChangeSourceGamma: (gamma: ComplexNumber) => void;
  onChangeLoadGamma: (gamma: ComplexNumber) => void;
  spacing: FrequencySweepSpacing;
}

function buildPolyline(coords: ReadonlyArray<{ x: number; y: number | null }>): string[] {
  const segs: string[] = [];
  let cur: string[] = [];
  for (const pt of coords) {
    if (pt.y === null || !Number.isFinite(pt.y)) {
      if (cur.length >= 2) segs.push(cur.join(' '));
      cur = [];
    } else {
      cur.push(`${pt.x.toFixed(1)},${pt.y.toFixed(1)}`);
    }
  }
  if (cur.length >= 2) segs.push(cur.join(' '));
  return segs;
}

/** Frequency-dependent plot for K, |Δ|, μ, and μ′ with unity threshold line. */
export function StabilityFactorPlot({
  stability,
  selectedIndex,
  onSelectIndex,
  spacing,
}: {
  stability: TwoPortStabilityDataset;
  selectedIndex: number;
  onSelectIndex: (index: number) => void;
  spacing: FrequencySweepSpacing;
}) {
  const [metricView, setMetricView] = useState<'k-delta' | 'mu'>('k-delta');

  const plot = useMemo(() => {
    const pts = stability.points;
    if (pts.length === 0) return null;
    const fMin = pts[0].frequencyHz;
    const fMax = pts[pts.length - 1].frequencyHz;
    const mapX = (f: number) => {
      if (fMax <= fMin) return 0.5;
      if (spacing === 'logarithmic' && fMin > 0 && f > 0) {
        return (Math.log10(f) - Math.log10(fMin)) / (Math.log10(fMax) - Math.log10(fMin));
      }
      return (f - fMin) / (fMax - fMin);
    };

    const series =
      metricView === 'k-delta'
        ? [
            { id: 'k', label: 'K (Rollet)', color: '#0284c7', values: pts.map((p) => p.k) },
            { id: 'delta', label: '|Δ|', color: '#d97706', dashed: true, values: pts.map((p) => p.deltaMag) },
          ]
        : [
            { id: 'mu', label: 'μ (load)', color: '#059669', values: pts.map((p) => p.mu) },
            { id: 'mup', label: "μ' (source)", color: '#7c3aed', dashed: true, values: pts.map((p) => p.muPrime) },
          ];

    const finiteVals: number[] = [1]; // always include threshold = 1
    for (const s of series) {
      for (const v of s.values) {
        if (v !== null && Number.isFinite(v)) finiteVals.push(v);
      }
    }
    let yMin = Math.min(0, ...finiteVals);
    let yMax = Math.max(2, ...finiteVals);
    // Clamp extreme outlier spikes visually while keeping exact cursor readout
    if (yMax > 20) yMax = 20;
    if (yMin < -5) yMin = -5;
    if (Math.abs(yMax - yMin) < 1e-6) {
      yMin -= 1;
      yMax += 1;
    }
    const pad = (yMax - yMin) * 0.08;
    yMin -= pad;
    yMax += pad;

    const W = 440;
    const H = 148;
    const P = { l: 38, r: 12, t: 10, b: 24 };
    const pw = W - P.l - P.r;
    const ph = H - P.t - P.b;

    const xOf = (f: number) => P.l + mapX(f) * pw;
    const yOf = (v: number) => {
      const clamped = Math.max(yMin, Math.min(yMax, v));
      return P.t + (1 - (clamped - yMin) / (yMax - yMin)) * ph;
    };

    const yOne = yOf(1);
    const safeIdx = Math.max(0, Math.min(selectedIndex, pts.length - 1));
    const cursorX = xOf(pts[safeIdx].frequencyHz);

    return {
      W,
      H,
      P,
      pw,
      ph,
      fMin,
      fMax,
      yMin,
      yMax,
      yOne,
      cursorX,
      safeIdx,
      series: series.map((s) => ({
        ...s,
        segments: buildPolyline(
          pts.map((pt, i) => ({
            x: xOf(pt.frequencyHz),
            y: s.values[i] !== null && Number.isFinite(s.values[i]!) ? yOf(s.values[i]!) : null,
          }))
        ),
      })),
      xOf,
    };
  }, [metricView, selectedIndex, spacing, stability.points]);

  if (!plot) return null;

  const handleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * plot.W;
    let best = 0;
    let bestDist = Infinity;
    for (let i = 0; i < stability.points.length; i += 1) {
      const d = Math.abs(plot.xOf(stability.points[i].frequencyHz) - relX);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    onSelectIndex(best);
  };

  return (
    <div className="rounded-xl border border-[var(--ml-border)] bg-[var(--ml-bg-plot)] p-2 space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-1.5 px-0.5">
        <span className="text-[11px] font-semibold text-[var(--ml-text-primary)]">
          Stability Factors vs. Frequency
        </span>
        <div className="inline-flex rounded border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] p-0.5 text-[10px]">
          <button
            type="button"
            aria-pressed={metricView === 'k-delta'}
            onClick={() => setMetricView('k-delta')}
            className={`rounded px-1.5 py-0.5 font-semibold cursor-pointer ${
              metricView === 'k-delta'
                ? 'bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]'
                : 'text-[var(--ml-text-muted)]'
            }`}
          >
            K &amp; |Δ|
          </button>
          <button
            type="button"
            aria-pressed={metricView === 'mu'}
            onClick={() => setMetricView('mu')}
            className={`rounded px-1.5 py-0.5 font-semibold cursor-pointer ${
              metricView === 'mu'
                ? 'bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]'
                : 'text-[var(--ml-text-muted)]'
            }`}
          >
            μ &amp; μ′
          </button>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${plot.W} ${plot.H}`}
        role="img"
        aria-label={
          metricView === 'k-delta'
            ? 'Rollet stability factor K and determinant magnitude across frequency with threshold 1'
            : 'Edwards-Sinsky stability factors mu and mu prime across frequency with threshold 1'
        }
        onClick={handleClick}
        className="w-full h-auto cursor-crosshair select-none"
      >
        <rect
          x={plot.P.l}
          y={plot.P.t}
          width={plot.pw}
          height={plot.ph}
          fill="var(--ml-bg-surface)"
          stroke="var(--ml-border)"
          strokeWidth={0.8}
        />

        {/* Reference threshold = 1 */}
        <line
          x1={plot.P.l}
          y1={plot.yOne}
          x2={plot.P.l + plot.pw}
          y2={plot.yOne}
          stroke="#ef4444"
          strokeWidth={1}
          strokeDasharray="4 3"
          opacity={0.75}
        />
        <text
          x={plot.P.l + 4}
          y={Math.max(plot.P.t + 9, plot.yOne - 3)}
          fontSize={8.5}
          fill="#ef4444"
          fontFamily="ui-monospace, monospace"
        >
          Threshold = 1
        </text>

        {/* Data curves (segments break cleanly on missing/singular intervals) */}
        {plot.series.map((s) =>
          s.segments.map((seg, i) => (
            <polyline
              key={`${s.id}-${i}`}
              points={seg}
              fill="none"
              stroke={s.color}
              strokeWidth={1.7}
              strokeDasharray={s.dashed ? '4 2.5' : undefined}
            />
          ))
        )}

        {/* Active frequency cursor */}
        <line
          x1={plot.cursorX}
          y1={plot.P.t}
          x2={plot.cursorX}
          y2={plot.P.t + plot.ph}
          stroke="var(--ml-accent)"
          strokeWidth={1}
          opacity={0.7}
        />

        {/* Axes labels */}
        <text
          x={plot.P.l - 4}
          y={plot.P.t + 7}
          textAnchor="end"
          fontSize={8.5}
          fill="var(--ml-text-muted)"
          fontFamily="ui-monospace, monospace"
        >
          {plot.yMax.toFixed(1)}
        </text>
        <text
          x={plot.P.l - 4}
          y={plot.P.t + plot.ph}
          textAnchor="end"
          fontSize={8.5}
          fill="var(--ml-text-muted)"
          fontFamily="ui-monospace, monospace"
        >
          {plot.yMin.toFixed(1)}
        </text>
        <text
          x={plot.P.l}
          y={plot.H - 6}
          textAnchor="start"
          fontSize={8.5}
          fill="var(--ml-text-muted)"
          fontFamily="ui-monospace, monospace"
        >
          {formatFrequencyHz(plot.fMin)}
        </text>
        <text
          x={plot.P.l + plot.pw}
          y={plot.H - 6}
          textAnchor="end"
          fontSize={8.5}
          fill="var(--ml-text-muted)"
          fontFamily="ui-monospace, monospace"
        >
          {formatFrequencyHz(plot.fMax)}
        </text>
      </svg>

      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[9.5px] text-[var(--ml-text-muted)]">
        <div className="flex items-center gap-3">
          {plot.series.map((s) => (
            <span key={s.id} className="inline-flex items-center gap-1 font-mono">
              <span
                className="inline-block h-0.5 w-3"
                style={{
                  backgroundColor: s.color,
                  borderTop: s.dashed ? `1.5px dashed ${s.color}` : undefined,
                }}
              />
              <span>{s.label}</span>
            </span>
          ))}
        </div>
        <span className="font-mono">
          {metricView === 'k-delta'
            ? 'Unconditional: K > 1 & |Δ| < 1'
            : "Unconditional: μ > 1 & μ' > 1"}
        </span>
      </div>
    </div>
  );
}

/** Interactive Smith-chart-style visualization of Source (Γ_S) and Load (Γ_L) stability circles. */
export function StabilityCircleChart({
  stability,
  selectedIndex,
  onSelectIndex,
  activePlane,
  onChangePlane,
  sourceGamma,
  loadGamma,
  onChangeSourceGamma,
  onChangeLoadGamma,
  spacing,
}: StabilityCircleChartProps) {
  const unitClipId = useId();
  const unstableMaskId = useId();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const safeIdx =
    stability.points.length > 0
      ? Math.max(0, Math.min(selectedIndex, stability.points.length - 1))
      : 0;
  const pt: StabilityPointResult | null = stability.points[safeIdx] ?? null;
  const circle: StabilityCircle | null = pt
    ? activePlane === 'load'
      ? pt.loadCircle
      : pt.sourceCircle
    : null;
  const activeGamma = activePlane === 'load' ? loadGamma : sourceGamma;
  const onChangeActiveGamma = activePlane === 'load' ? onChangeLoadGamma : onChangeSourceGamma;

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

  // Scale viewBox slightly if center is close enough to show full context,
  // while keeping passive unit disk |Γ| <= 1 crisp and prominent.
  const halfExtent = BASE_HALF_EXTENT;
  const viewBox = `${-halfExtent} ${-halfExtent} ${halfExtent * 2} ${halfExtent * 2}`;

  const updateGammaFromPointer = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const xSvg = ((clientX - rect.left) / rect.width) * (halfExtent * 2) - halfExtent;
    const ySvg = ((clientY - rect.top) / rect.height) * (halfExtent * 2) - halfExtent;
    let re = xSvg / CHART_RADIUS;
    let im = -ySvg / CHART_RADIUS;
    // Clamp gently to interactive chart boundary (allow slight active overshoot up to 1.25 for exploration)
    const mag = Math.hypot(re, im);
    if (mag > 1.25) {
      re = (re / mag) * 1.25;
      im = (im / mag) * 1.25;
    }
    onChangeActiveGamma(complex(Number(re.toFixed(3)), Number(im.toFixed(3))));
  };

  const handleSvgKeyDown = (e: React.KeyboardEvent<SVGSVGElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (e.shiftKey) {
        onChangeActiveGamma(complex(Number((activeGamma.re + 0.05).toFixed(3)), activeGamma.im));
      } else {
        onSelectIndex(Math.min(stability.points.length - 1, safeIdx + 1));
      }
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (e.shiftKey) {
        onChangeActiveGamma(complex(Number((activeGamma.re - 0.05).toFixed(3)), activeGamma.im));
      } else {
        onSelectIndex(Math.max(0, safeIdx - 1));
      }
    } else if (e.key === 'ArrowUp' && e.shiftKey) {
      e.preventDefault();
      onChangeActiveGamma(complex(activeGamma.re, Number((activeGamma.im + 0.05).toFixed(3))));
    } else if (e.key === 'ArrowDown' && e.shiftKey) {
      e.preventDefault();
      onChangeActiveGamma(complex(activeGamma.re, Number((activeGamma.im - 0.05).toFixed(3))));
    }
  };

  const term = pt?.terminationAnalysis ?? null;
  const activeMag = complexMag(activeGamma);
  const activePhase = complexPhaseDeg(activeGamma);
  const isMarkerStable =
    activePlane === 'load' ? term?.isInputStable : term?.isOutputStable;
  const activeResultLabel = activePlane === 'load' ? '|Γ_in|' : '|Γ_out|';
  const activeResultMag =
    activePlane === 'load' ? term?.gammaInMag : term?.gammaOutMag;

  const canDrawCircle =
    circle &&
    (circle.status === 'valid' || circle.status === 'zero-radius') &&
    circle.center !== null &&
    circle.radius !== null &&
    circle.radius < 100; // avoid extreme SVG coordinate blowup

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-1 gap-2 md:grid-cols-12">
        {/* Interactive Γ_S / Γ_L stability circle SVG */}
        <div className="rounded-xl border border-[var(--ml-border)] bg-[var(--ml-bg-plot)] p-2 md:col-span-7 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-1.5 px-0.5">
            <span className="text-[11px] font-semibold text-[var(--ml-text-primary)]">
              {activePlane === 'load' ? 'Load Stability Circle (Γ_L Plane)' : 'Source Stability Circle (Γ_S Plane)'}
            </span>
            <div className="inline-flex rounded border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] p-0.5 text-[10px]">
              {(['load', 'source'] as const).map((plane) => (
                <button
                  key={plane}
                  type="button"
                  aria-pressed={activePlane === plane}
                  onClick={() => onChangePlane(plane)}
                  className={`rounded px-2 py-0.5 font-semibold cursor-pointer ${
                    activePlane === plane
                      ? 'bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]'
                      : 'text-[var(--ml-text-muted)]'
                  }`}
                >
                  {plane === 'load' ? 'Load (Γ_L)' : 'Source (Γ_S)'}
                </button>
              ))}
            </div>
          </div>

          <div className="relative flex items-center justify-center">
            <svg
              ref={svgRef}
              viewBox={viewBox}
              role="application"
              tabIndex={0}
              onKeyDown={handleSvgKeyDown}
              onPointerDown={(e) => {
                setDragging(true);
                e.currentTarget.setPointerCapture(e.pointerId);
                updateGammaFromPointer(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (dragging) updateGammaFromPointer(e.clientX, e.clientY);
              }}
              onPointerUp={() => setDragging(false)}
              onPointerCancel={() => setDragging(false)}
              aria-label={`Interactive ${activePlane} stability circle in the complex reflection plane. Click or drag to place termination marker. Use Left/Right arrows to step frequency, Shift+Arrows to move marker.`}
              className="h-full w-full max-h-[260px] max-w-[260px] select-none outline-none focus-visible:ring-2 focus-visible:ring-[var(--ml-accent)] rounded-lg cursor-crosshair touch-none"
            >
              <defs>
                <clipPath id={unitClipId}>
                  <circle cx="0" cy="0" r={CHART_RADIUS} />
                </clipPath>
                {canDrawCircle && circle.center && circle.radius !== null && circle.stableRegion === 'inside' && (
                  <mask id={unstableMaskId}>
                    <rect
                      x={-halfExtent}
                      y={-halfExtent}
                      width={halfExtent * 2}
                      height={halfExtent * 2}
                      fill="white"
                    />
                    <circle
                      cx={toSvgX(circle.center.re)}
                      cy={toSvgY(circle.center.im)}
                      r={circle.radius * CHART_RADIUS}
                      fill="black"
                    />
                  </mask>
                )}
              </defs>

              {/* Passive unit disk background */}
              <circle
                cx="0"
                cy="0"
                r={CHART_RADIUS}
                fill="var(--ml-bg-surface)"
                stroke="var(--ml-text-muted)"
                strokeWidth={1.1}
              />

              {/* Shaded stable / potentially unstable region clipped to passive |Γ| <= 1 */}
              {canDrawCircle && circle.center && circle.radius !== null && (
                <g clipPath={`url(#${unitClipId})`}>
                  {circle.stableRegion === 'outside' && (
                    <>
                      <circle cx="0" cy="0" r={CHART_RADIUS} fill="rgba(16, 185, 129, 0.10)" />
                      <circle
                        cx={toSvgX(circle.center.re)}
                        cy={toSvgY(circle.center.im)}
                        r={circle.radius * CHART_RADIUS}
                        fill="rgba(239, 68, 68, 0.24)"
                      />
                    </>
                  )}
                  {circle.stableRegion === 'inside' && (
                    <>
                      <circle cx="0" cy="0" r={CHART_RADIUS} fill="rgba(16, 185, 129, 0.12)" />
                      <rect
                        x={-CHART_RADIUS}
                        y={-CHART_RADIUS}
                        width={CHART_RADIUS * 2}
                        height={CHART_RADIUS * 2}
                        fill="rgba(239, 68, 68, 0.24)"
                        mask={`url(#${unstableMaskId})`}
                      />
                    </>
                  )}
                </g>
              )}

              {/* Smith chart resistance/reactance grid */}
              <g clipPath={`url(#${unitClipId})`}>
                {reactanceArcs.map((arc) => (
                  <circle
                    key={`x-${arc.value}`}
                    cx={toSvgX(arc.centerX)}
                    cy={toSvgY(arc.centerY)}
                    r={arc.radius * CHART_RADIUS}
                    fill="none"
                    stroke="var(--ml-border-strong)"
                    strokeOpacity={0.35}
                    strokeWidth={0.55}
                  />
                ))}
                {resistanceCircles.map((c) => (
                  <circle
                    key={`r-${c.value}`}
                    cx={toSvgX(c.centerX)}
                    cy={toSvgY(c.centerY)}
                    r={c.radius * CHART_RADIUS}
                    fill="none"
                    stroke="var(--ml-border-strong)"
                    strokeOpacity={c.value === 1 ? 0.65 : 0.35}
                    strokeWidth={c.value === 1 ? 0.8 : 0.55}
                  />
                ))}
                <line
                  x1={-CHART_RADIUS}
                  y1={0}
                  x2={CHART_RADIUS}
                  y2={0}
                  stroke="var(--ml-text-muted)"
                  strokeOpacity={0.45}
                  strokeWidth={0.7}
                />
              </g>

              {/* Dashed portion of stability circle outside the passive unit disk */}
              {canDrawCircle && circle.center && circle.radius !== null && circle.radius > 0 && (
                <circle
                  cx={toSvgX(circle.center.re)}
                  cy={toSvgY(circle.center.im)}
                  r={circle.radius * CHART_RADIUS}
                  fill="none"
                  stroke="#dc2626"
                  strokeWidth={1.1}
                  strokeDasharray="3 3"
                  opacity={0.45}
                />
              )}

              {/* Solid stability circle boundary clipped inside passive unit disk */}
              {canDrawCircle && circle.center && circle.radius !== null && circle.radius > 0 && (
                <g clipPath={`url(#${unitClipId})`}>
                  <circle
                    cx={toSvgX(circle.center.re)}
                    cy={toSvgY(circle.center.im)}
                    r={circle.radius * CHART_RADIUS}
                    fill="none"
                    stroke="#dc2626"
                    strokeWidth={1.7}
                  />
                </g>
              )}

              {/* Center marker when within chart bounds */}
              {canDrawCircle && circle.center && complexMag(circle.center) <= 1.2 && (
                <g>
                  <circle
                    cx={toSvgX(circle.center.re)}
                    cy={toSvgY(circle.center.im)}
                    r={2.5}
                    fill="#dc2626"
                  />
                  <text
                    x={toSvgX(circle.center.re) + 4}
                    y={toSvgY(circle.center.im) - 4}
                    fontSize={8.5}
                    fill="#dc2626"
                    fontFamily="ui-monospace, monospace"
                  >
                    C_{activePlane === 'load' ? 'L' : 'S'}
                  </text>
                </g>
              )}

              {/* Passive unit boundary ring */}
              <circle
                cx="0"
                cy="0"
                r={CHART_RADIUS}
                fill="none"
                stroke="var(--ml-text-secondary)"
                strokeWidth={1.15}
              />

              {/* Selected frequency label */}
              <text
                x={0}
                y={-CHART_RADIUS - 10}
                textAnchor="middle"
                fontSize={9}
                fill="var(--ml-text-secondary)"
                fontFamily="ui-monospace, monospace"
              >
                {pt ? `|Γ| = 1 passive boundary · f = ${formatFrequencyHz(pt.frequencyHz)}` : '|Γ| = 1'}
              </text>
              <text
                x={0}
                y={CHART_RADIUS + 14}
                textAnchor="middle"
                fontSize={8}
                fill="var(--ml-text-muted)"
                fontFamily="ui-monospace, monospace"
              >
                Click/drag marker · Shift+Arrows nudge
              </text>

              {/* Selected termination marker Γ_L or Γ_S */}
              <g>
                <circle
                  cx={toSvgX(activeGamma.re)}
                  cy={toSvgY(activeGamma.im)}
                  r={5.5}
                  fill={isMarkerStable === false ? '#dc2626' : isMarkerStable === true ? '#059669' : '#0284c7'}
                  stroke="white"
                  strokeWidth={1.4}
                />
                <text
                  x={toSvgX(activeGamma.re) + 8}
                  y={toSvgY(activeGamma.im) + 3}
                  fontSize={9}
                  fontWeight={700}
                  fill="var(--ml-text-primary)"
                  fontFamily="ui-monospace, monospace"
                >
                  {activePlane === 'load' ? 'Γ_L' : 'Γ_S'}
                </text>
              </g>
            </svg>
          </div>

          {/* Readable legend */}
          <div className="flex flex-wrap items-center justify-center gap-3 text-[9.5px] text-[var(--ml-text-muted)]">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-sm bg-emerald-500/30 border border-emerald-500/60" />
              Stable passive region
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-sm bg-rose-500/30 border border-rose-500/70" />
              Potentially unstable
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-0.5 w-3 border-t border-dashed border-rose-600" />
              Outside |Γ|≤1 (active)
            </span>
          </div>
        </div>

        {/* Numerical circle readout & termination state */}
        <div className="rounded-xl border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] p-2.5 md:col-span-5 flex flex-col justify-between space-y-2 text-[10px]">
          <div className="space-y-1.5">
            <div className="font-semibold text-[11px] text-[var(--ml-text-primary)]">
              {activePlane === 'load' ? 'Load Circle (C_L, r_L)' : 'Source Circle (C_S, r_S)'}
            </div>
            {circle ? (
              <div className="space-y-1 font-mono tabular-nums">
                <div className="flex justify-between">
                  <span className="text-[var(--ml-text-muted)]">Status</span>
                  <span className="font-semibold text-[var(--ml-text-primary)]">{circle.status}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--ml-text-muted)]">Center C</span>
                  <span className="text-[var(--ml-text-primary)]">
                    {circle.center ? formatComplex(circle.center, 4) : '—'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--ml-text-muted)]">Radius r</span>
                  <span className="text-[var(--ml-text-primary)]">
                    {circle.radius !== null ? circle.radius.toFixed(4) : '—'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--ml-text-muted)]">Stable side</span>
                  <span className="font-semibold uppercase text-[var(--ml-accent-text)]">
                    {circle.stableRegion}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--ml-text-muted)]">Test Γ=0</span>
                  <span className="text-[var(--ml-text-primary)]">
                    {circle.testPoint.resultingReflectionMag !== null
                      ? `|Γ|=${circle.testPoint.resultingReflectionMag.toFixed(4)}`
                      : '—'}
                  </span>
                </div>
                <p className="font-sans text-[9.5px] leading-snug text-[var(--ml-text-muted)] pt-0.5">
                  {circle.note}
                </p>
              </div>
            ) : (
              <p className="text-[var(--ml-text-muted)]">No stability circle available.</p>
            )}
          </div>

          <div className="border-t border-[var(--ml-border-subtle)] pt-1.5 space-y-1 font-mono tabular-nums">
            <div className="font-sans text-[10px] font-semibold text-[var(--ml-text-primary)]">
              Selected {activePlane === 'load' ? 'Γ_L' : 'Γ_S'} Marker
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--ml-text-muted)]">Complex</span>
              <span className="text-[var(--ml-text-primary)]">{formatComplex(activeGamma, 3)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--ml-text-muted)]">Polar</span>
              <span className="text-[var(--ml-text-primary)]">
                {activeMag.toFixed(3)} ∠{activePhase.toFixed(1)}°
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--ml-text-muted)]">Passive?</span>
              <span className={activeMag <= 1 + 1e-9 ? 'text-emerald-700 dark:text-emerald-300 font-semibold' : 'text-amber-700 dark:text-amber-300 font-semibold'}>
                {activeMag <= 1 + 1e-9 ? 'Yes (|Γ| ≤ 1)' : 'No (Active)'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--ml-text-muted)]">{activeResultLabel}</span>
              <span className={isMarkerStable === false ? 'text-rose-700 dark:text-rose-300 font-semibold' : isMarkerStable === true ? 'text-emerald-700 dark:text-emerald-300 font-semibold' : 'text-[var(--ml-text-primary)]'}>
                {activeResultMag !== null && activeResultMag !== undefined ? activeResultMag.toFixed(4) : '—'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--ml-text-muted)]">Margin (1−|Γ|)</span>
              <span className="text-[var(--ml-text-primary)]">
                {term?.stabilityMargin !== null && term?.stabilityMargin !== undefined
                  ? term.stabilityMargin.toFixed(4)
                  : '—'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Frequency-dependent K, |Δ|, μ, μ′ plot */}
      <StabilityFactorPlot
        stability={stability}
        selectedIndex={safeIdx}
        onSelectIndex={onSelectIndex}
        spacing={spacing}
      />
    </div>
  );
}
