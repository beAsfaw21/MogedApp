import { useId, useMemo, useRef, useState } from 'react';
import type { ComplexNumber, FrequencySweepSpacing } from '../../types/virtualLabComplexImpedance';
import type {
  ConstantNoiseCircle,
  NoiseFrequencyAnalysisPoint,
} from '../../types/virtualLabNoiseParameters';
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
const CONTOUR_COLORS = ['#059669', '#0284c7', '#7c3aed', '#d97706', '#db2777'] as const;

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

type NoisePlotTab = 'nf' | 'rn' | 'gamma-opt';

/** Frequency-dependent plots for NFmin / NF(ΓS), Rn, and Γopt (magnitude & phase). */
export function NoiseFrequencyPlot({
  points,
  selectedIndex,
  onSelectIndex,
  spacing,
}: {
  points: readonly NoiseFrequencyAnalysisPoint[];
  selectedIndex: number;
  onSelectIndex: (idx: number) => void;
  spacing: FrequencySweepSpacing;
}) {
  const [tab, setTab] = useState<NoisePlotTab>('nf');

  const plot = useMemo(() => {
    if (points.length === 0) return null;
    const fMin = points[0].frequencyHz;
    const fMax = points[points.length - 1].frequencyHz;
    const mapX = (f: number) => {
      if (fMax <= fMin) return 0.5;
      if (spacing === 'logarithmic' && fMin > 0 && f > 0) {
        return (Math.log10(f) - Math.log10(fMin)) / (Math.log10(fMax) - Math.log10(fMin));
      }
      return (f - fMin) / (fMax - fMin);
    };

    const series =
      tab === 'nf'
        ? [
            {
              id: 'nfmin',
              label: 'NFmin (dB)',
              color: '#059669',
              dashed: false,
              values: points.map((p) => p.record.nfMinDb),
            },
            {
              id: 'nf-sel',
              label: 'NF(ΓS) (dB)',
              color: '#0284c7',
              dashed: true,
              values: points.map((p) =>
                p.evaluation.status === 'valid' ? p.evaluation.noiseFigureDb : null
              ),
            },
          ]
        : tab === 'rn'
        ? [
            {
              id: 'rn',
              label: 'Rn (Ω)',
              color: '#7c3aed',
              dashed: false,
              values: points.map((p) => p.record.rnOhm),
            },
          ]
        : [
            {
              id: 'gmag',
              label: '|Γopt|',
              color: '#0284c7',
              dashed: false,
              values: points.map((p) => p.record.gammaOptMag),
            },
          ];

    const phaseValues = tab === 'gamma-opt' ? points.map((p) => p.record.gammaOptPhaseDeg) : null;

    const finiteVals: number[] = [];
    for (const s of series) {
      for (const v of s.values) {
        if (v !== null && Number.isFinite(v)) finiteVals.push(v);
      }
    }
    if (finiteVals.length === 0) finiteVals.push(0, 1);

    let yMin = Math.min(...finiteVals);
    let yMax = Math.max(...finiteVals);
    if (tab === 'nf') yMin = Math.min(0, yMin);
    if (tab === 'rn') yMin = Math.min(0, yMin);
    if (tab === 'gamma-opt') {
      yMin = 0;
      yMax = Math.max(1, yMax);
    }
    if (yMax - yMin < 1e-6) {
      yMin -= 0.5;
      yMax += 0.5;
    }
    const pad = (yMax - yMin) * 0.1;
    yMin = tab === 'nf' || tab === 'rn' || tab === 'gamma-opt' ? Math.max(0, yMin - pad * 0.25) : yMin - pad;
    yMax += pad;

    const W = 440;
    const H = 148;
    const P = { l: 42, r: phaseValues ? 38 : 12, t: 10, b: 24 };
    const pw = W - P.l - P.r;
    const ph = H - P.t - P.b;
    const xOf = (f: number) => P.l + mapX(f) * pw;
    const yOf = (v: number) => P.t + (1 - (v - yMin) / (yMax - yMin)) * ph;
    const yPhase = (deg: number) => P.t + (1 - (deg - -180) / 360) * ph;

    const safeIdx = Math.max(0, Math.min(selectedIndex, points.length - 1));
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
      cursorX: xOf(points[safeIdx].frequencyHz),
      xOf,
      yOf,
      yPhase,
      series: series.map((s) => ({
        ...s,
        segments: buildPolyline(
          points.map((pt, i) => ({
            x: xOf(pt.frequencyHz),
            y: s.values[i] !== null && Number.isFinite(s.values[i]!) ? yOf(s.values[i]!) : null,
          }))
        ),
        dots: points.map((pt, i) => ({
          x: xOf(pt.frequencyHz),
          y: s.values[i] !== null && Number.isFinite(s.values[i]!) ? yOf(s.values[i]!) : null,
          freq: pt.frequencyHz,
        })),
      })),
      phaseSegments: phaseValues
        ? buildPolyline(
            points.map((pt, i) => ({
              x: xOf(pt.frequencyHz),
              y:
                phaseValues[i] !== null && Number.isFinite(phaseValues[i]!)
                  ? yPhase(phaseValues[i]!)
                  : null,
            }))
          )
        : [],
      phaseDots: phaseValues
        ? points.map((pt, i) => ({
            x: xOf(pt.frequencyHz),
            y:
              phaseValues[i] !== null && Number.isFinite(phaseValues[i]!)
                ? yPhase(phaseValues[i]!)
                : null,
          }))
        : [],
      hasPhase: Boolean(phaseValues),
    };
  }, [points, selectedIndex, spacing, tab]);

  if (!plot) return null;

  const handleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * plot.W;
    let best = 0;
    let bestDist = Infinity;
    for (let i = 0; i < points.length; i += 1) {
      const d = Math.abs(plot.xOf(points[i].frequencyHz) - relX);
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
          Frequency-Dependent Noise Characteristics
        </span>
        <div className="inline-flex rounded border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] p-0.5 text-[9.5px]">
          {([
            { id: 'nf', label: 'NF & NFmin' },
            { id: 'rn', label: 'Rn (Ω)' },
            { id: 'gamma-opt', label: 'Γopt' },
          ] as const).map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`rounded px-1.5 py-0.5 font-semibold cursor-pointer ${
                tab === item.id
                  ? 'bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]'
                  : 'text-[var(--ml-text-muted)]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {points.length === 1 && (
        <p className="px-0.5 text-[9.5px] text-[var(--ml-text-muted)]">
          Single noise record loaded ({formatFrequencyHz(points[0].frequencyHz)}). Add or import multiple frequency records to plot broadband curves (no synthetic interpolation).
        </p>
      )}

      <svg
        viewBox={`0 0 ${plot.W} ${plot.H}`}
        role="img"
        aria-label={
          tab === 'nf'
            ? 'Minimum noise figure and calculated noise figure versus frequency'
            : tab === 'rn'
            ? 'Equivalent noise resistance versus frequency'
            : 'Optimum source reflection coefficient magnitude and phase versus frequency'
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

        {plot.series.map((s) => (
          <g key={s.id}>
            {s.segments.map((seg, i) => (
              <polyline
                key={`${s.id}-${i}`}
                points={seg}
                fill="none"
                stroke={s.color}
                strokeWidth={s.dashed ? 1.5 : 1.8}
                strokeDasharray={s.dashed ? '4 2.5' : undefined}
              />
            ))}
            {s.dots.map((d, i) =>
              d.y !== null ? (
                <circle
                  key={`${s.id}-pt-${i}`}
                  cx={d.x}
                  cy={d.y}
                  r={points.length <= 12 ? 2.5 : 1.4}
                  fill={s.color}
                />
              ) : null
            )}
          </g>
        ))}

        {plot.hasPhase && (
          <g>
            {plot.phaseSegments.map((seg, i) => (
              <polyline
                key={`ph-${i}`}
                points={seg}
                fill="none"
                stroke="#d97706"
                strokeWidth={1.3}
                strokeDasharray="3 2"
              />
            ))}
            {plot.phaseDots.map((d, i) =>
              d.y !== null ? (
                <circle
                  key={`ph-pt-${i}`}
                  cx={d.x}
                  cy={d.y}
                  r={points.length <= 12 ? 2.1 : 1.2}
                  fill="#d97706"
                />
              ) : null
            )}
            <text
              x={plot.P.l + plot.pw + 4}
              y={plot.P.t + 7}
              textAnchor="start"
              fontSize={8}
              fill="#d97706"
              fontFamily="ui-monospace, monospace"
            >
              +180°
            </text>
            <text
              x={plot.P.l + plot.pw + 4}
              y={plot.P.t + plot.ph}
              textAnchor="start"
              fontSize={8}
              fill="#d97706"
              fontFamily="ui-monospace, monospace"
            >
              −180°
            </text>
          </g>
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
          {plot.yMax.toFixed(tab === 'rn' ? 1 : 2)}
        </text>
        <text
          x={plot.P.l - 4}
          y={plot.P.t + plot.ph}
          textAnchor="end"
          fontSize={8.5}
          fill="var(--ml-text-muted)"
          fontFamily="ui-monospace, monospace"
        >
          {plot.yMin.toFixed(tab === 'rn' ? 1 : 2)}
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
            <svg width={14} height={6} aria-hidden="true">
              <line
                x1={0}
                y1={3}
                x2={14}
                y2={3}
                stroke={s.color}
                strokeWidth={2}
                strokeDasharray={s.dashed ? '4 2' : undefined}
              />
            </svg>
            <span>{s.label}</span>
          </span>
        ))}
        {plot.hasPhase && (
          <span className="inline-flex items-center gap-1 font-mono">
            <svg width={14} height={6} aria-hidden="true">
              <line x1={0} y1={3} x2={14} y2={3} stroke="#d97706" strokeWidth={1.8} strokeDasharray="3 2" />
            </svg>
            <span>∠Γopt (°)</span>
          </span>
        )}
        <span className="ml-auto font-sans text-[9px]">Click plot to jump to nearest measured record</span>
      </div>
    </div>
  );
}

interface NoiseCircleChartProps {
  points: readonly NoiseFrequencyAnalysisPoint[];
  selectedIndex: number;
  onSelectIndex: (index: number) => void;
  circles: readonly ConstantNoiseCircle[];
  selectedTargetNfDb: number | null;
  onSelectTargetNfDb: (targetDb: number) => void;
  onRemoveTargetNfDb: (targetDb: number) => void;
  sourceGamma: ComplexNumber;
  onChangeSourceGamma: (gamma: ComplexNumber) => void;
  scmGammaS?: ComplexNumber | null;
  spacing: FrequencySweepSpacing;
}

/**
 * Interactive Smith-chart-plane visualization of constant-noise-figure circles,
 * optimum noise match Γopt, optional SCM ΓMS marker, and user-selectable ΓS.
 */
export function NoiseCircleChart({
  points,
  selectedIndex,
  onSelectIndex,
  circles,
  selectedTargetNfDb,
  onSelectTargetNfDb,
  onRemoveTargetNfDb,
  sourceGamma,
  onChangeSourceGamma,
  scmGammaS = null,
  spacing,
}: NoiseCircleChartProps) {
  const unitClipId = useId();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const safeIdx =
    points.length > 0 ? Math.max(0, Math.min(selectedIndex, points.length - 1)) : 0;
  const pt = points[safeIdx] ?? null;
  const rec = pt?.record ?? null;
  const evalRes = pt?.evaluation ?? null;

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
    onChangeSourceGamma(complex(Number(re.toFixed(3)), Number(im.toFixed(3))));
  };

  const handleSvgKeyDown = (e: React.KeyboardEvent<SVGSVGElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (e.shiftKey) {
        onChangeSourceGamma(complex(Number((sourceGamma.re + 0.05).toFixed(3)), sourceGamma.im));
      } else {
        onSelectIndex(Math.min(points.length - 1, safeIdx + 1));
      }
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (e.shiftKey) {
        onChangeSourceGamma(complex(Number((sourceGamma.re - 0.05).toFixed(3)), sourceGamma.im));
      } else {
        onSelectIndex(Math.max(0, safeIdx - 1));
      }
    } else if (e.key === 'ArrowUp' && e.shiftKey) {
      e.preventDefault();
      onChangeSourceGamma(complex(sourceGamma.re, Number((sourceGamma.im + 0.05).toFixed(3))));
    } else if (e.key === 'ArrowDown' && e.shiftKey) {
      e.preventDefault();
      onChangeSourceGamma(complex(sourceGamma.re, Number((sourceGamma.im - 0.05).toFixed(3))));
    }
  };

  const gSMag = complexMag(sourceGamma);
  const gSPhase = complexPhaseDeg(sourceGamma);
  const isPassive = gSMag <= 1 + 1e-9;

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-1 gap-2 md:grid-cols-12">
        {/* Interactive Smith-chart ΓS Noise Circles SVG */}
        <div className="rounded-xl border border-[var(--ml-border)] bg-[var(--ml-bg-plot)] p-2 md:col-span-7 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-1.5 px-0.5">
            <span className="text-[11px] font-semibold text-[var(--ml-text-primary)]">
              Constant-Noise-Figure Circles (Γ<sub>S</sub> Plane)
            </span>
            {rec && (
              <span className="text-[10px] font-mono text-[var(--ml-text-muted)]">
                NF<sub>min</sub> = {rec.nfMinDb.toFixed(2)} dB
              </span>
            )}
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
              aria-label="Interactive constant-noise-figure circles in the source reflection plane. Click or drag to position ΓS. Use Left/Right arrows to step frequency and Shift+Arrows to nudge ΓS."
              className="h-full w-full max-h-[270px] max-w-[270px] select-none outline-none focus-visible:ring-2 focus-visible:ring-[var(--ml-accent)] rounded-lg cursor-crosshair touch-none"
            >
              <defs>
                <clipPath id={unitClipId}>
                  <circle cx="0" cy="0" r={CHART_RADIUS} />
                </clipPath>
              </defs>

              {/* Passive unit disk background clipped strictly to |ΓS| <= 1 */}
              <circle
                cx="0"
                cy="0"
                r={CHART_RADIUS}
                fill="var(--ml-bg-surface)"
                stroke="var(--ml-text-secondary)"
                strokeWidth={1.15}
              />
              <g clipPath={`url(#${unitClipId})`}>
                <circle cx="0" cy="0" r={CHART_RADIUS} fill="rgba(16, 185, 129, 0.05)" />
                {reactanceArcs.map((arc) => (
                  <circle
                    key={`nx-${arc.value}`}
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
                    key={`nr-${c.value}`}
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

              {/* Constant-NF circles: dashed outside |ΓS|<=1 (active), solid inside passive disk */}
              {circles.map((c, idx) => {
                if (
                  (c.status !== 'valid' && c.status !== 'optimum-point') ||
                  !c.center ||
                  c.radius === null ||
                  c.radius > 100
                ) {
                  return null;
                }
                const color = CONTOUR_COLORS[idx % CONTOUR_COLORS.length];
                const isSelected =
                  selectedTargetNfDb !== null && Math.abs(c.targetNfDb - selectedTargetNfDb) < 1e-6;
                if (c.status === 'optimum-point' || c.radius <= 1e-4) {
                  return (
                    <circle
                      key={`nc-${c.targetNfDb}-${idx}`}
                      cx={toSvgX(c.center.re)}
                      cy={toSvgY(c.center.im)}
                      r={isSelected ? 4.5 : 3.2}
                      fill="none"
                      stroke={color}
                      strokeWidth={isSelected ? 2 : 1.3}
                    />
                  );
                }
                return (
                  <g key={`nc-${c.targetNfDb}-${idx}`}>
                    {/* Dashed outer mathematical contour (active region) */}
                    <circle
                      cx={toSvgX(c.center.re)}
                      cy={toSvgY(c.center.im)}
                      r={c.radius * CHART_RADIUS}
                      fill="none"
                      stroke={color}
                      strokeWidth={isSelected ? 1.4 : 1.0}
                      strokeDasharray="3 3"
                      opacity={isSelected ? 0.6 : 0.35}
                    />
                    {/* Solid passive region contour */}
                    <g clipPath={`url(#${unitClipId})`}>
                      <circle
                        cx={toSvgX(c.center.re)}
                        cy={toSvgY(c.center.im)}
                        r={c.radius * CHART_RADIUS}
                        fill="none"
                        stroke={color}
                        strokeWidth={isSelected ? 2.4 : 1.6}
                      />
                    </g>
                  </g>
                );
              })}

              {/* Gain-optimal SCM ΓMS marker (when aligned S-parameters exist) */}
              {scmGammaS && (
                <g>
                  <polygon
                    points={`${toSvgX(scmGammaS.re)},${toSvgY(scmGammaS.im) - 5.5} ${toSvgX(scmGammaS.re) + 5.5},${toSvgY(scmGammaS.im)} ${toSvgX(scmGammaS.re)},${toSvgY(scmGammaS.im) + 5.5} ${toSvgX(scmGammaS.re) - 5.5},${toSvgY(scmGammaS.im)}`}
                    fill="#ea580c"
                    stroke="white"
                    strokeWidth={1.1}
                  />
                  <text
                    x={toSvgX(scmGammaS.re) + 7}
                    y={toSvgY(scmGammaS.im) + 10}
                    fontSize={8.2}
                    fontWeight={700}
                    fill="#ea580c"
                    fontFamily="ui-monospace, monospace"
                  >
                    Γ_MS
                  </text>
                </g>
              )}

              {/* Optimum noise match Γopt marker */}
              {rec && (
                <g>
                  <circle
                    cx={toSvgX(rec.gammaOpt.re)}
                    cy={toSvgY(rec.gammaOpt.im)}
                    r={4.8}
                    fill="#059669"
                    stroke="white"
                    strokeWidth={1.2}
                  />
                  <text
                    x={toSvgX(rec.gammaOpt.re) + 7}
                    y={toSvgY(rec.gammaOpt.im) - 4}
                    fontSize={8.5}
                    fontWeight={700}
                    fill="#059669"
                    fontFamily="ui-monospace, monospace"
                  >
                    Γopt
                  </text>
                </g>
              )}

              {/* Selected user source termination ΓS */}
              <g>
                <circle
                  cx={toSvgX(sourceGamma.re)}
                  cy={toSvgY(sourceGamma.im)}
                  r={5.2}
                  fill={isPassive ? '#0284c7' : '#d97706'}
                  stroke="white"
                  strokeWidth={1.3}
                />
                <text
                  x={toSvgX(sourceGamma.re) + 7}
                  y={toSvgY(sourceGamma.im) + 4}
                  fontSize={8.8}
                  fontWeight={700}
                  fill="var(--ml-text-primary)"
                  fontFamily="ui-monospace, monospace"
                >
                  ΓS
                </text>
              </g>

              <text
                x={0}
                y={-CHART_RADIUS - 10}
                textAnchor="middle"
                fontSize={8.8}
                fill="var(--ml-text-secondary)"
                fontFamily="ui-monospace, monospace"
              >
                {rec ? `|ΓS| = 1 passive disk · f = ${formatFrequencyHz(rec.frequencyHz)}` : '|ΓS| = 1'}
              </text>
              <text
                x={0}
                y={CHART_RADIUS + 14}
                textAnchor="middle"
                fontSize={7.8}
                fill="var(--ml-text-muted)"
                fontFamily="ui-monospace, monospace"
              >
                Click/drag ΓS · Shift+Arrows nudge · Dashed = active (|ΓS| &gt; 1)
              </text>
            </svg>
          </div>
        </div>

        {/* Contour list + numerical alternative readout */}
        <div className="rounded-xl border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] p-2.5 md:col-span-5 space-y-2 text-[10px]">
          <div className="space-y-1">
            <div className="font-semibold text-[11px] text-[var(--ml-text-primary)]">
              Constant-NF Contours (Click to highlight)
            </div>
            <div className="space-y-1 max-h-[155px] overflow-y-auto pr-0.5 font-mono text-[9.5px] tabular-nums">
              {circles.map((c, idx) => {
                const isSelected =
                  selectedTargetNfDb !== null && Math.abs(c.targetNfDb - selectedTargetNfDb) < 1e-6;
                const color = CONTOUR_COLORS[idx % CONTOUR_COLORS.length];
                return (
                  <div
                    key={`${c.targetNfDb}-${idx}`}
                    className={`rounded border px-1.5 py-1 transition-colors ${
                      isSelected
                        ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)]'
                        : 'border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => onSelectTargetNfDb(c.targetNfDb)}
                        className="inline-flex items-center gap-1 font-semibold text-[var(--ml-text-primary)] cursor-pointer"
                      >
                        <svg width={8} height={8} aria-hidden="true">
                          <circle cx={4} cy={4} r={4} fill={color} />
                        </svg>
                        <span>{c.targetNfDb.toFixed(2)} dB</span>
                      </button>
                      <div className="inline-flex items-center gap-1.5">
                        <span
                          className={
                            c.status === 'valid' || c.status === 'optimum-point'
                              ? 'text-emerald-700 dark:text-emerald-300'
                              : 'text-amber-700 dark:text-amber-300'
                          }
                        >
                          {c.status}
                        </span>
                        <button
                          type="button"
                          aria-label={`Remove ${c.targetNfDb.toFixed(2)} dB noise circle`}
                          onClick={() => onRemoveTargetNfDb(c.targetNfDb)}
                          className="text-[var(--ml-text-muted)] hover:text-rose-600 cursor-pointer leading-none"
                        >
                          ×
                        </button>
                      </div>
                    </div>
                    {c.center && c.radius !== null ? (
                      <div className="text-[9px] text-[var(--ml-text-muted)]">
                        C<sub>F</sub>={formatComplex(c.center, 3)} · r<sub>F</sub>={c.radius.toFixed(3)}
                        {c.noiseParamN !== null ? ` · N=${c.noiseParamN.toFixed(2)}` : ''}
                        {c.extendsOutsidePassiveDisk ? ' · extends active' : ''}
                      </div>
                    ) : (
                      <div className="font-sans text-[9px] text-[var(--ml-text-muted)] leading-snug">
                        {c.note}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="border-t border-[var(--ml-border-subtle)] pt-1.5 space-y-1 font-mono text-[9.5px] tabular-nums">
            <div className="font-sans text-[10px] font-semibold text-[var(--ml-text-primary)]">
              Selected Γ<sub>S</sub> vs. Γ<sub>opt</sub>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--ml-text-muted)]">ΓS (polar)</span>
              <span className={isPassive ? 'text-[var(--ml-text-primary)]' : 'text-amber-700 dark:text-amber-300 font-semibold'}>
                {gSMag.toFixed(3)} ∠{gSPhase.toFixed(1)}° ({isPassive ? 'passive' : 'active'})
              </span>
            </div>
            {rec && (
              <div className="flex justify-between">
                <span className="text-[var(--ml-text-muted)]">Γopt</span>
                <span>
                  {rec.gammaOptMag.toFixed(3)} ∠{rec.gammaOptPhaseDeg.toFixed(1)}°
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[var(--ml-text-muted)]">NF / F</span>
              <span className="font-semibold text-[var(--ml-text-primary)]">
                {evalRes?.noiseFigureDb !== null && evalRes?.noiseFigureDb !== undefined
                  ? `${evalRes.noiseFigureDb.toFixed(3)} dB (F=${evalRes.noiseFactor?.toFixed(3)})`
                  : evalRes?.status ?? '—'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--ml-text-muted)]">Excess ΔNF</span>
              <span>
                {evalRes?.excessNoiseDb !== null && evalRes?.excessNoiseDb !== undefined
                  ? `+${evalRes.excessNoiseDb.toFixed(3)} dB`
                  : '—'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--ml-text-muted)]">Sensitivity</span>
              <span>
                {evalRes?.sensitivityDbPerUnitGamma !== null &&
                evalRes?.sensitivityDbPerUnitGamma !== undefined
                  ? `${evalRes.sensitivityDbPerUnitGamma.toFixed(2)} dB/|ΔΓ|`
                  : '—'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Frequency-dependent plots */}
      <NoiseFrequencyPlot
        points={points}
        selectedIndex={safeIdx}
        onSelectIndex={onSelectIndex}
        spacing={spacing}
      />
    </div>
  );
}
