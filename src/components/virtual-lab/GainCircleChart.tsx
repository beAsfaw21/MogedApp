import { useId, useMemo, useRef, useState } from 'react';
import type { ComplexNumber, FrequencySweepSpacing } from '../../types/virtualLabComplexImpedance';
import type {
  GainCircle,
  GainCircleKind,
  ScmAnalysisResult,
  TwoPortGainDataset,
} from '../../types/virtualLabGain';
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
const CONTOUR_COLORS = ['#0284c7', '#059669', '#7c3aed', '#d97706', '#db2777'] as const;

function toSvgX(re: number): number {
  return re * CHART_RADIUS;
}
function toSvgY(im: number): number {
  return -im * CHART_RADIUS;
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

/** Frequency-dependent plot of G_T, G_A, G_P, MAG (where valid), and MSG (where valid). */
export function GainFrequencyPlot({
  gainDataset,
  selectedIndex,
  onSelectIndex,
  spacing,
}: {
  gainDataset: TwoPortGainDataset;
  selectedIndex: number;
  onSelectIndex: (idx: number) => void;
  spacing: FrequencySweepSpacing;
}) {
  const [showMaxCurves, setShowMaxCurves] = useState(true);

  const plot = useMemo(() => {
    const pts = gainDataset.points;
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

    const series = [
      {
        id: 'gt',
        label: 'G_T (dB)',
        color: '#0284c7',
        dashed: false,
        values: pts.map((p) => p.evaluation.transducerGain.db),
      },
      {
        id: 'ga',
        label: 'G_A (dB)',
        color: '#059669',
        dashed: true,
        values: pts.map((p) => p.evaluation.availableGain.db),
      },
      {
        id: 'gp',
        label: 'G_P (dB)',
        color: '#7c3aed',
        dashed: true,
        values: pts.map((p) => p.evaluation.operatingGain.db),
      },
      ...(showMaxCurves
        ? [
            {
              id: 'mag',
              label: 'MAG (valid only)',
              color: '#ea580c',
              dashed: false,
              values: pts.map((p) => p.evaluation.mag.db),
            },
            {
              id: 'msg',
              label: 'MSG (|S21/S12|)',
              color: '#dc2626',
              dashed: true,
              values: pts.map((p) => p.evaluation.msg.db),
            },
          ]
        : []),
    ];

    const finiteVals: number[] = [0];
    for (const s of series) {
      for (const v of s.values) {
        if (v !== null && Number.isFinite(v)) finiteVals.push(v);
      }
    }
    let yMin = Math.min(...finiteVals);
    let yMax = Math.max(...finiteVals);
    if (yMax - yMin < 4) {
      const mid = (yMax + yMin) / 2;
      yMin = mid - 2;
      yMax = mid + 2;
    }
    const pad = (yMax - yMin) * 0.1;
    yMin -= pad;
    yMax += pad;

    const W = 440;
    const H = 152;
    const P = { l: 42, r: 12, t: 10, b: 24 };
    const pw = W - P.l - P.r;
    const ph = H - P.t - P.b;
    const xOf = (f: number) => P.l + mapX(f) * pw;
    const yOf = (v: number) => P.t + (1 - (v - yMin) / (yMax - yMin)) * ph;

    const safeIdx = Math.max(0, Math.min(selectedIndex, pts.length - 1));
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
      yZero: yOf(0),
      cursorX: xOf(pts[safeIdx].frequencyHz),
      xOf,
      series: series.map((s) => ({
        ...s,
        segments: buildPolyline(
          pts.map((pt, i) => ({
            x: xOf(pt.frequencyHz),
            y: s.values[i] !== null && Number.isFinite(s.values[i]!) ? yOf(s.values[i]!) : null,
          }))
        ),
      })),
    };
  }, [gainDataset.points, selectedIndex, showMaxCurves, spacing]);

  if (!plot) return null;

  const handleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * plot.W;
    let best = 0;
    let bestDist = Infinity;
    for (let i = 0; i < gainDataset.points.length; i += 1) {
      const d = Math.abs(plot.xOf(gainDataset.points[i].frequencyHz) - relX);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    onSelectIndex(best);
  };

  return (
    <div className="rounded-xl border border-[var(--ml-border)] bg-[var(--ml-bg-plot)] p-2 space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
        <span className="text-[11px] font-semibold text-[var(--ml-text-primary)]">
          Power Gains vs. Frequency (dB)
        </span>
        <button
          type="button"
          aria-pressed={showMaxCurves}
          onClick={() => setShowMaxCurves((v) => !v)}
          className="rounded border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-1.5 py-0.5 text-[9.5px] font-medium text-[var(--ml-text-secondary)] cursor-pointer"
        >
          {showMaxCurves ? 'Hide MAG/MSG' : 'Show MAG/MSG'}
        </button>
      </div>

      <svg
        viewBox={`0 0 ${plot.W} ${plot.H}`}
        role="img"
        aria-label="Power gains G_T, G_A, G_P, MAG, and MSG in dB across frequency"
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

        {plot.yZero >= plot.P.t && plot.yZero <= plot.P.t + plot.ph && (
          <line
            x1={plot.P.l}
            y1={plot.yZero}
            x2={plot.P.l + plot.pw}
            y2={plot.yZero}
            stroke="var(--ml-text-muted)"
            strokeWidth={0.75}
            strokeDasharray="3 3"
            opacity={0.65}
          />
        )}

        {plot.series.map((s) =>
          s.segments.map((seg, i) => (
            <polyline
              key={`${s.id}-${i}`}
              points={seg}
              fill="none"
              stroke={s.color}
              strokeWidth={s.dashed ? 1.4 : 1.8}
              strokeDasharray={s.dashed ? '4 2.5' : undefined}
            />
          ))
        )}

        <line
          x1={plot.cursorX}
          y1={plot.P.t}
          x2={plot.cursorX}
          y2={plot.P.t + plot.ph}
          stroke="var(--ml-accent)"
          strokeWidth={1}
          opacity={0.75}
        />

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

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-[9.5px] text-[var(--ml-text-muted)]">
        {plot.series.map((s) => (
          <span key={s.id} className="inline-flex items-center gap-1 font-mono">
            <span
              className="inline-block h-0.5 w-3"
              style={{
                backgroundColor: s.dashed ? 'transparent' : s.color,
                borderTop: s.dashed ? `1.5px dashed ${s.color}` : undefined,
              }}
            />
            <span>{s.label}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

interface GainCircleChartProps {
  gainDataset: TwoPortGainDataset;
  selectedIndex: number;
  onSelectIndex: (index: number) => void;
  circleKind: GainCircleKind;
  onChangeCircleKind: (kind: GainCircleKind) => void;
  circles: readonly GainCircle[];
  scm: ScmAnalysisResult;
  sourceGamma: ComplexNumber;
  loadGamma: ComplexNumber;
  onChangeSourceGamma: (gamma: ComplexNumber) => void;
  onChangeLoadGamma: (gamma: ComplexNumber) => void;
  spacing: FrequencySweepSpacing;
}

/** Interactive Smith-chart-plane visualization for constant-gain circles and SCM markers. */
export function GainCircleChart({
  gainDataset,
  selectedIndex,
  onSelectIndex,
  circleKind,
  onChangeCircleKind,
  circles,
  scm,
  sourceGamma,
  loadGamma,
  onChangeSourceGamma,
  onChangeLoadGamma,
  spacing,
}: GainCircleChartProps) {
  const unitClipId = useId();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const isSourcePlane = circleKind === 'available' || circleKind === 'transducer-source';
  const activeGamma = isSourcePlane ? sourceGamma : loadGamma;
  const onChangeActiveGamma = isSourcePlane ? onChangeSourceGamma : onChangeLoadGamma;
  const safeIdx =
    gainDataset.points.length > 0
      ? Math.max(0, Math.min(selectedIndex, gainDataset.points.length - 1))
      : 0;
  const pt = gainDataset.points[safeIdx] ?? null;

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
    const mag = Math.hypot(re, im);
    if (mag > 1.2) {
      re = (re / mag) * 1.2;
      im = (im / mag) * 1.2;
    }
    onChangeActiveGamma(complex(Number(re.toFixed(3)), Number(im.toFixed(3))));
  };

  const handleSvgKeyDown = (e: React.KeyboardEvent<SVGSVGElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (e.shiftKey) {
        onChangeActiveGamma(complex(Number((activeGamma.re + 0.05).toFixed(3)), activeGamma.im));
      } else {
        onSelectIndex(Math.min(gainDataset.points.length - 1, safeIdx + 1));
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

  const recommendedScm = scm.solutions.find((s) => s.id === scm.recommendedSolutionId) ?? null;
  const scmMarker = recommendedScm
    ? isSourcePlane
      ? recommendedScm.gammaS
      : recommendedScm.gammaL
    : null;

  const activeMag = complexMag(activeGamma);
  const activePhase = complexPhaseDeg(activeGamma);

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-1 gap-2 md:grid-cols-12">
        <div className="rounded-xl border border-[var(--ml-border)] bg-[var(--ml-bg-plot)] p-2 md:col-span-7 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-1.5 px-0.5">
            <span className="text-[11px] font-semibold text-[var(--ml-text-primary)]">
              {isSourcePlane ? 'Source Plane (Γ_S)' : 'Load Plane (Γ_L)'} Gain Contours
            </span>
            <select
              aria-label="Constant gain circle type"
              value={circleKind}
              onChange={(e) => onChangeCircleKind(e.target.value as GainCircleKind)}
              className="ml-select !min-h-[24px] !py-0 !pl-1.5 !pr-5 !text-[10px]"
            >
              <option value="operating">G_P (Load Γ_L)</option>
              <option value="available">G_A (Source Γ_S)</option>
              <option value="transducer-load">G_T (Load, fixed Γ_S)</option>
              <option value="transducer-source">G_T (Source, fixed Γ_L)</option>
            </select>
          </div>

          <div className="flex items-center justify-center">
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
              aria-label={`Interactive constant-gain circles in the ${isSourcePlane ? 'source' : 'load'} reflection plane. Click or drag to position marker. Use Left/Right arrows for frequency and Shift+Arrows to nudge marker.`}
              className="h-full w-full max-h-[260px] max-w-[260px] select-none outline-none focus-visible:ring-2 focus-visible:ring-[var(--ml-accent)] rounded-lg cursor-crosshair touch-none"
            >
              <defs>
                <clipPath id={unitClipId}>
                  <circle cx="0" cy="0" r={CHART_RADIUS} />
                </clipPath>
              </defs>

              <circle
                cx="0"
                cy="0"
                r={CHART_RADIUS}
                fill="var(--ml-bg-surface)"
                stroke="var(--ml-text-secondary)"
                strokeWidth={1.1}
              />

              {/* Smith chart grid */}
              <g clipPath={`url(#${unitClipId})`}>
                {reactanceArcs.map((arc) => (
                  <circle
                    key={`gx-${arc.value}`}
                    cx={toSvgX(arc.centerX)}
                    cy={toSvgY(arc.centerY)}
                    r={arc.radius * CHART_RADIUS}
                    fill="none"
                    stroke="var(--ml-border-strong)"
                    strokeOpacity={0.32}
                    strokeWidth={0.55}
                  />
                ))}
                {resistanceCircles.map((c) => (
                  <circle
                    key={`gr-${c.value}`}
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

              {/* Constant-gain circles (dashed outside passive unit disk, solid inside) */}
              {circles.map((c, idx) => {
                if ((c.status !== 'valid' && c.status !== 'point-match') || !c.center || c.radius === null || c.radius > 100) {
                  return null;
                }
                const color = CONTOUR_COLORS[idx % CONTOUR_COLORS.length];
                if (c.status === 'point-match' || c.radius <= 1e-4) {
                  return (
                    <circle
                      key={`gc-${c.targetGainDb}-${idx}`}
                      cx={toSvgX(c.center.re)}
                      cy={toSvgY(c.center.im)}
                      r={3.5}
                      fill={color}
                      stroke="white"
                      strokeWidth={1}
                    />
                  );
                }
                return (
                  <g key={`gc-${c.targetGainDb}-${idx}`}>
                    <circle
                      cx={toSvgX(c.center.re)}
                      cy={toSvgY(c.center.im)}
                      r={c.radius * CHART_RADIUS}
                      fill="none"
                      stroke={color}
                      strokeWidth={1}
                      strokeDasharray="3 3"
                      opacity={0.38}
                    />
                    <g clipPath={`url(#${unitClipId})`}>
                      <circle
                        cx={toSvgX(c.center.re)}
                        cy={toSvgY(c.center.im)}
                        r={c.radius * CHART_RADIUS}
                        fill="none"
                        stroke={color}
                        strokeWidth={1.7}
                      />
                    </g>
                  </g>
                );
              })}

              {/* Feasible SCM marker */}
              {scmMarker && (
                <g>
                  <polygon
                    points={`${toSvgX(scmMarker.re)},${toSvgY(scmMarker.im) - 6} ${toSvgX(scmMarker.re) + 6},${toSvgY(scmMarker.im)} ${toSvgX(scmMarker.re)},${toSvgY(scmMarker.im) + 6} ${toSvgX(scmMarker.re) - 6},${toSvgY(scmMarker.im)}`}
                    fill="#ea580c"
                    stroke="white"
                    strokeWidth={1.2}
                  />
                  <text
                    x={toSvgX(scmMarker.re) + 8}
                    y={toSvgY(scmMarker.im) - 4}
                    fontSize={8.5}
                    fontWeight={700}
                    fill="#ea580c"
                    fontFamily="ui-monospace, monospace"
                  >
                    {isSourcePlane ? 'Γ_MS' : 'Γ_ML'}
                  </text>
                </g>
              )}

              {/* Active user termination marker */}
              <g>
                <circle
                  cx={toSvgX(activeGamma.re)}
                  cy={toSvgY(activeGamma.im)}
                  r={5.2}
                  fill={activeMag <= 1 + 1e-9 ? '#0284c7' : '#d97706'}
                  stroke="white"
                  strokeWidth={1.3}
                />
                <text
                  x={toSvgX(activeGamma.re) + 8}
                  y={toSvgY(activeGamma.im) + 4}
                  fontSize={9}
                  fontWeight={700}
                  fill="var(--ml-text-primary)"
                  fontFamily="ui-monospace, monospace"
                >
                  {isSourcePlane ? 'Γ_S' : 'Γ_L'}
                </text>
              </g>

              <text
                x={0}
                y={-CHART_RADIUS - 10}
                textAnchor="middle"
                fontSize={9}
                fill="var(--ml-text-secondary)"
                fontFamily="ui-monospace, monospace"
              >
                {pt ? `|Γ| = 1 passive disk · f = ${formatFrequencyHz(pt.frequencyHz)}` : '|Γ| = 1'}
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
            </svg>
          </div>
        </div>

        {/* Numerical contour readout & marker comparison */}
        <div className="rounded-xl border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] p-2.5 md:col-span-5 space-y-2 text-[10px]">
          <div className="space-y-1">
            <div className="font-semibold text-[11px] text-[var(--ml-text-primary)]">
              Contour Table ({isSourcePlane ? 'Γ_S' : 'Γ_L'})
            </div>
            <div className="space-y-1 max-h-[155px] overflow-y-auto pr-0.5 font-mono text-[9.5px] tabular-nums">
              {circles.map((c, idx) => (
                <div
                  key={`${c.targetGainDb}-${idx}`}
                  className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/50 px-1.5 py-1"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="inline-flex items-center gap-1 font-semibold text-[var(--ml-text-primary)]">
                      <span
                        className="inline-block h-2 w-2 rounded-full"
                        style={{ backgroundColor: CONTOUR_COLORS[idx % CONTOUR_COLORS.length] }}
                      />
                      {c.targetGainDb.toFixed(1)} dB
                    </span>
                    <span className={c.status === 'valid' || c.status === 'point-match' ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'}>
                      {c.status}
                    </span>
                  </div>
                  {c.center && c.radius !== null ? (
                    <div className="text-[9px] text-[var(--ml-text-muted)]">
                      C={formatComplex(c.center, 3)} · r={c.radius.toFixed(3)}
                    </div>
                  ) : (
                    <div className="font-sans text-[9px] text-[var(--ml-text-muted)] leading-snug">
                      {c.note}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-[var(--ml-border-subtle)] pt-1.5 space-y-1 font-mono text-[9.5px] tabular-nums">
            <div className="font-sans text-[10px] font-semibold text-[var(--ml-text-primary)]">
              Marker {isSourcePlane ? 'Γ_S' : 'Γ_L'} vs. Match
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--ml-text-muted)]">Selected</span>
              <span>
                {activeMag.toFixed(3)} ∠{activePhase.toFixed(1)}° ({activeMag <= 1 + 1e-9 ? 'passive' : 'active'})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--ml-text-muted)]">SCM {isSourcePlane ? 'Γ_MS' : 'Γ_ML'}</span>
              <span>
                {scmMarker
                  ? `${complexMag(scmMarker).toFixed(3)} ∠${complexPhaseDeg(scmMarker).toFixed(1)}°`
                  : 'No passive match'}
              </span>
            </div>
            {pt && (
              <>
                <div className="flex justify-between">
                  <span className="text-[var(--ml-text-muted)]">G_T / G_A / G_P</span>
                  <span>
                    {pt.evaluation.transducerGain.db !== null ? pt.evaluation.transducerGain.db.toFixed(2) : '—'} /{' '}
                    {pt.evaluation.availableGain.db !== null ? pt.evaluation.availableGain.db.toFixed(2) : '—'} /{' '}
                    {pt.evaluation.operatingGain.db !== null ? pt.evaluation.operatingGain.db.toFixed(2) : '—'} dB
                  </span>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Frequency-dependent gain curves */}
      <GainFrequencyPlot
        gainDataset={gainDataset}
        selectedIndex={safeIdx}
        onSelectIndex={onSelectIndex}
        spacing={spacing}
      />
    </div>
  );
}
