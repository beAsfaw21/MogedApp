import { useId, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Info,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import type { ComplexNumber } from '../../types/virtualLabComplexImpedance';
import type {
  CascadedNoiseAnalysisResult,
  CascadedNoiseFrequencyPoint,
  CascadedNoiseStageInput,
} from '../../types/virtualLabCascadedNoise';
import {
  MAX_CASCADE_NOISE_STAGES,
  STANDARD_NOISE_TEMP_K,
} from '../../types/virtualLabCascadedNoise';
import type { NoiseParameterDataset } from '../../types/virtualLabNoiseParameters';
import type { TwoPortDataset } from '../../types/virtualLabSParameters';
import {
  complex,
  complexFromPolar,
  complexMag,
  complexPhaseDeg,
  formatComplex,
  formatFrequencyHz,
  getReactanceArc,
  getResistanceCircle,
} from '../../features/virtual-lab/complexImpedance';
import {
  NOISE_CSV_FORMAT_DOC,
  parseNoiseParametersCsv,
} from '../../features/virtual-lab/noiseParameters';
import { getStabilityClassificationLabel } from '../../features/virtual-lab/stabilityAnalysis';

export interface CascadedNoiseStageDraft {
  readonly id: string;
  readonly name: string;
  readonly sParamDatasetId: string;
  readonly noiseDataset: NoiseParameterDataset | null;
}

interface CascadedNoiseAnalysisSectionProps {
  availableSParamDatasets: readonly TwoPortDataset[];
  sharedNoiseDataset: NoiseParameterDataset | null;
  referenceImpedanceOhm: number;
  sourceGamma: ComplexNumber;
  loadGamma: ComplexNumber;
  onChangeSourceGamma: (gamma: ComplexNumber) => void;
  onChangeLoadGamma: (gamma: ComplexNumber) => void;
  stageDrafts: readonly CascadedNoiseStageDraft[];
  onChangeStageDrafts: (next: CascadedNoiseStageDraft[]) => void;
  selectedFreqIndex: number;
  onChangeSelectedFreqIndex: (idx: number) => void;
  resolvedStages: readonly CascadedNoiseStageInput[];
  analysisResult: CascadedNoiseAnalysisResult | null;
}

type SweepPlotTab = 'nf' | 'gain' | 'stages' | 'friis';

const CHART_RADIUS = 100;
const BASE_HALF_EXTENT = 128;
const RESISTANCE_GRID = [0, 0.5, 1, 2] as const;
const REACTANCE_GRID = [0.5, 1, 2] as const;
const STAGE_COLORS = ['#0284c7', '#059669', '#7c3aed', '#d97706', '#db2777', '#0d9488'] as const;

function fmtDb(v: number | null | undefined, digits = 2): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  return `${v.toFixed(digits)} dB`;
}

function fmtPsd(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  if (v === 0) return '0 W/Hz';
  return `${v.toExponential(2)} W/Hz`;
}

function buildPolylineSegments(coords: ReadonlyArray<{ x: number; y: number | null }>): string[] {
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

/** Interactive Smith-chart mismatch explorer for ΓS, ΓL, and cascade Γopt. */
function CascadeSmithExplorer({
  sourceGamma,
  loadGamma,
  cascadeGammaOpt,
  onChangeSourceGamma,
  onChangeLoadGamma,
}: {
  sourceGamma: ComplexNumber;
  loadGamma: ComplexNumber;
  cascadeGammaOpt: ComplexNumber | null;
  onChangeSourceGamma: (g: ComplexNumber) => void;
  onChangeLoadGamma: (g: ComplexNumber) => void;
}) {
  const clipId = useId();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragTarget, setDragTarget] = useState<'source' | 'load' | null>(null);
  const [activeEdit, setActiveEdit] = useState<'source' | 'load'>('source');

  const updateFromPointer = (clientX: number, clientY: number, target: 'source' | 'load') => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const scaleX = (BASE_HALF_EXTENT * 2) / rect.width;
    const scaleY = (BASE_HALF_EXTENT * 2) / rect.height;
    const x = (clientX - rect.left) * scaleX - BASE_HALF_EXTENT;
    const y = (clientY - rect.top) * scaleY - BASE_HALF_EXTENT;
    let re = x / CHART_RADIUS;
    let im = -y / CHART_RADIUS;
    const mag = Math.hypot(re, im);
    if (mag > 0.98) {
      re = (re / mag) * 0.98;
      im = (im / mag) * 0.98;
    }
    if (target === 'source') onChangeSourceGamma(complex(re, im));
    else onChangeLoadGamma(complex(re, im));
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveEdit('source')}
            className={`rounded px-2 py-0.5 font-semibold border transition-colors ${
              activeEdit === 'source'
                ? 'border-sky-500 bg-sky-500/15 text-sky-800 dark:text-sky-200'
                : 'border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] text-[var(--ml-text-muted)]'
            }`}
          >
            Drag Γ<sub>S</sub>
          </button>
          <button
            type="button"
            onClick={() => setActiveEdit('load')}
            className={`rounded px-2 py-0.5 font-semibold border transition-colors ${
              activeEdit === 'load'
                ? 'border-amber-500 bg-amber-500/15 text-amber-800 dark:text-amber-200'
                : 'border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] text-[var(--ml-text-muted)]'
            }`}
          >
            Drag Γ<sub>L</sub>
          </button>
        </div>
        <span className="text-[var(--ml-text-muted)]">Click or drag inside |Γ| &lt; 1</span>
      </div>

      <svg
        ref={svgRef}
        viewBox={`${-BASE_HALF_EXTENT} ${-BASE_HALF_EXTENT} ${BASE_HALF_EXTENT * 2} ${BASE_HALF_EXTENT * 2}`}
        className="w-full max-w-[270px] mx-auto block select-none rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-base)] cursor-crosshair touch-none"
        role="img"
        aria-label="Cascade source, load, and optimum noise reflection coefficient Smith chart"
        onPointerDown={(e) => {
          setDragTarget(activeEdit);
          (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
          updateFromPointer(e.clientX, e.clientY, activeEdit);
        }}
        onPointerMove={(e) => {
          if (!dragTarget) return;
          updateFromPointer(e.clientX, e.clientY, dragTarget);
        }}
        onPointerUp={() => setDragTarget(null)}
        onPointerCancel={() => setDragTarget(null)}
      >
        <defs>
          <clipPath id={clipId}>
            <circle cx="0" cy="0" r={CHART_RADIUS} />
          </clipPath>
        </defs>

        <circle cx="0" cy="0" r={CHART_RADIUS} fill="none" stroke="currentColor" strokeOpacity="0.4" strokeWidth="1.2" />
        <g clipPath={`url(#${clipId})`} stroke="currentColor" strokeOpacity="0.18" fill="none" strokeWidth="0.7">
          <line x1={-CHART_RADIUS} y1="0" x2={CHART_RADIUS} y2="0" />
          {RESISTANCE_GRID.map((r) => {
            const c = getResistanceCircle(r);
            if (!c) return null;
            return (
              <circle
                key={`r-${r}`}
                cx={c.centerX * CHART_RADIUS}
                cy={-c.centerY * CHART_RADIUS}
                r={c.radius * CHART_RADIUS}
              />
            );
          })}
          {REACTANCE_GRID.flatMap((x) =>
            [x, -x].map((val) => {
              const a = getReactanceArc(val);
              if (!a) return null;
              return (
                <circle
                  key={`x-${val}`}
                  cx={a.centerX * CHART_RADIUS}
                  cy={-a.centerY * CHART_RADIUS}
                  r={a.radius * CHART_RADIUS}
                />
              );
            })
          )}
        </g>

        {/* Equivalent cascade Γopt marker */}
        {cascadeGammaOpt && complexMag(cascadeGammaOpt) <= 1.25 && (
          <g>
            <circle
              cx={cascadeGammaOpt.re * CHART_RADIUS}
              cy={-cascadeGammaOpt.im * CHART_RADIUS}
              r="5"
              fill="#059669"
              fillOpacity="0.25"
              stroke="#059669"
              strokeWidth="1.5"
            />
            <text
              x={cascadeGammaOpt.re * CHART_RADIUS + 7}
              y={-cascadeGammaOpt.im * CHART_RADIUS - 5}
              fontSize="8.5"
              fill="#059669"
              fontWeight="700"
            >
              Γopt
            </text>
          </g>
        )}

        {/* Load ΓL marker */}
        <g>
          <rect
            x={loadGamma.re * CHART_RADIUS - 4}
            y={-loadGamma.im * CHART_RADIUS - 4}
            width="8"
            height="8"
            fill="#d97706"
            stroke="#fff"
            strokeWidth="1.2"
          />
          <text
            x={loadGamma.re * CHART_RADIUS + 6}
            y={-loadGamma.im * CHART_RADIUS + 11}
            fontSize="8.5"
            fill="#d97706"
            fontWeight="700"
          >
            ΓL
          </text>
        </g>

        {/* Source ΓS marker */}
        <g>
          <circle
            cx={sourceGamma.re * CHART_RADIUS}
            cy={-sourceGamma.im * CHART_RADIUS}
            r="4.8"
            fill="#0284c7"
            stroke="#fff"
            strokeWidth="1.3"
          />
          <text
            x={sourceGamma.re * CHART_RADIUS + 7}
            y={-sourceGamma.im * CHART_RADIUS + 3}
            fontSize="8.5"
            fill="#0284c7"
            fontWeight="700"
          >
            ΓS
          </text>
        </g>
      </svg>

      <div className="flex flex-wrap justify-center gap-3 text-[9.5px] text-[var(--ml-text-muted)]">
        <span className="inline-flex items-center gap-1">
          <svg width="10" height="10" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4" fill="#0284c7" /></svg>
          Γ<sub>S</sub> = {complexMag(sourceGamma).toFixed(2)} ∠{complexPhaseDeg(sourceGamma).toFixed(0)}°
        </span>
        <span className="inline-flex items-center gap-1">
          <svg width="10" height="10" viewBox="0 0 10 10"><rect x="1" y="1" width="8" height="8" fill="#d97706" /></svg>
          Γ<sub>L</sub> = {complexMag(loadGamma).toFixed(2)} ∠{complexPhaseDeg(loadGamma).toFixed(0)}°
        </span>
        {cascadeGammaOpt && (
          <span className="inline-flex items-center gap-1">
            <svg width="10" height="10" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4" fill="none" stroke="#059669" strokeWidth="2" /></svg>
            Γ<sub>opt,tot</sub>
          </span>
        )}
      </div>
    </div>
  );
}

/** Broadband frequency-response SVG plot for cascade NF, gains, stage NFs, and Friis delta. */
function CascadeFrequencyPlot({
  points,
  selectedIndex,
  onSelectIndex,
}: {
  points: readonly CascadedNoiseFrequencyPoint[];
  selectedIndex: number;
  onSelectIndex: (idx: number) => void;
}) {
  const [tab, setTab] = useState<SweepPlotTab>('nf');

  const plot = useMemo(() => {
    if (points.length === 0) return null;
    const fMin = points[0].frequencyHz;
    const fMax = points[points.length - 1].frequencyHz;
    const mapX = (f: number) => (fMax <= fMin ? 0.5 : (f - fMin) / (fMax - fMin));

    const stageCount = points.find((p) => p.stageContributions.length > 0)?.stageContributions.length ?? 0;

    const series: Array<{ id: string; label: string; color: string; dashed?: boolean; values: Array<number | null> }> =
      tab === 'nf'
        ? [
            {
              id: 'nf-tot',
              label: 'Total NF (Wave, dB)',
              color: '#0284c7',
              values: points.map((p) => (p.status === 'valid' ? p.totalNoiseFigureDb : null)),
            },
            {
              id: 'nf-min',
              label: 'Equiv. NFmin (dB)',
              color: '#059669',
              dashed: true,
              values: points.map((p) =>
                p.equivalentNoiseParameters?.status === 'valid' ? p.equivalentNoiseParameters.nfMinDb : null
              ),
            },
          ]
        : tab === 'gain'
        ? [
            {
              id: 'ga',
              label: 'Available Gain G_A (dB)',
              color: '#059669',
              values: points.map((p) => p.availableGain?.db ?? null),
            },
            {
              id: 'gt',
              label: 'Transducer Gain G_T (dB)',
              color: '#0284c7',
              dashed: true,
              values: points.map((p) => p.transducerGain?.db ?? null),
            },
          ]
        : tab === 'friis'
        ? [
            {
              id: 'wave',
              label: 'Wave NF (dB)',
              color: '#0284c7',
              values: points.map((p) => (p.status === 'valid' ? p.totalNoiseFigureDb : null)),
            },
            {
              id: 'friis',
              label: 'Matched Friis NF (dB)',
              color: '#d97706',
              dashed: true,
              values: points.map((p) =>
                p.friisReference?.status === 'valid' ? p.friisReference.totalNoiseFigureDb : null
              ),
            },
          ]
        : Array.from({ length: stageCount }, (_, k) => {
            const name = points.find((p) => p.stageContributions[k])?.stageContributions[k].stageName ?? `S${k + 1}`;
            return {
              id: `stage-${k}`,
              label: `${name} (Cumul. dB)`,
              color: STAGE_COLORS[k % STAGE_COLORS.length],
              values: points.map((p) =>
                p.status === 'valid' ? p.stageContributions[k]?.cumulativeNoiseFigureDb ?? null : null
              ),
            };
          });

    const finiteVals = series.flatMap((s) =>
      s.values.filter((v): v is number => v !== null && Number.isFinite(v))
    );
    const yMinRaw = finiteVals.length > 0 ? Math.min(...finiteVals) : 0;
    const yMaxRaw = finiteVals.length > 0 ? Math.max(...finiteVals) : 5;
    const pad = Math.max(0.25, (yMaxRaw - yMinRaw) * 0.14);
    const yMin = yMinRaw - pad;
    const yMax = yMaxRaw + pad;

    const W = 500;
    const H = 170;
    const PL = 46;
    const PR = 14;
    const PT = 14;
    const PB = 26;
    const plotW = W - PL - PR;
    const plotH = H - PT - PB;
    const mapY = (v: number) => PT + (1 - (v - yMin) / (yMax - yMin || 1)) * plotH;

    return {
      W,
      H,
      PL,
      PR,
      PT,
      PB,
      plotW,
      plotH,
      yMin,
      yMax,
      fMin,
      fMax,
      series: series.map((s) => ({
        ...s,
        segments: buildPolylineSegments(
          points.map((p, i) => ({
            x: PL + mapX(p.frequencyHz) * plotW,
            y: s.values[i] !== null && Number.isFinite(s.values[i]!) ? mapY(s.values[i]!) : null,
          }))
        ),
        dots: points
          .map((p, i) => ({
            x: PL + mapX(p.frequencyHz) * plotW,
            y: s.values[i] !== null && Number.isFinite(s.values[i]!) ? mapY(s.values[i]!) : null,
            i,
          }))
          .filter((d): d is { x: number; y: number; i: number } => d.y !== null),
      })),
      cursorX: PL + mapX(points[Math.max(0, Math.min(selectedIndex, points.length - 1))].frequencyHz) * plotW,
    };
  }, [points, selectedIndex, tab]);

  if (!plot) return null;

  return (
    <div className="space-y-2 rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-base)] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              { id: 'nf', label: 'Total NF' },
              { id: 'gain', label: 'G_A & G_T' },
              { id: 'stages', label: 'Cumulative Stages' },
              { id: 'friis', label: 'Wave vs Friis' },
            ] as Array<{ id: SweepPlotTab; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded px-2 py-0.5 text-[10px] font-semibold border transition-colors ${
                tab === t.id
                  ? 'border-[var(--ml-accent)] bg-[var(--ml-accent)]/15 text-[var(--ml-accent)]'
                  : 'border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] text-[var(--ml-text-muted)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[9.5px] text-[var(--ml-text-muted)]">
          {plot.series.map((s) => (
            <span key={s.id} className="inline-flex items-center gap-1">
              <svg width="14" height="6" viewBox="0 0 14 6">
                <line
                  x1="0"
                  y1="3"
                  x2="14"
                  y2="3"
                  stroke={s.color}
                  strokeWidth="2"
                  strokeDasharray={s.dashed ? '3 2' : undefined}
                />
              </svg>
              {s.label}
            </span>
          ))}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${plot.W} ${plot.H}`}
        className="w-full h-auto block cursor-pointer"
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const x = ((e.clientX - rect.left) / rect.width) * plot.W;
          const frac = Math.max(0, Math.min(1, (x - plot.PL) / plot.plotW));
          const targetF = plot.fMin + frac * (plot.fMax - plot.fMin);
          let bestIdx = 0;
          let bestDist = Infinity;
          points.forEach((p, idx) => {
            const d = Math.abs(p.frequencyHz - targetF);
            if (d < bestDist) {
              bestDist = d;
              bestIdx = idx;
            }
          });
          onSelectIndex(bestIdx);
        }}
      >
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = plot.PT + t * plot.plotH;
          const val = plot.yMax - t * (plot.yMax - plot.yMin);
          return (
            <g key={t}>
              <line x1={plot.PL} y1={y} x2={plot.W - plot.PR} y2={y} stroke="currentColor" strokeOpacity="0.12" />
              <text x={plot.PL - 5} y={y + 3} fontSize="8.5" textAnchor="end" fill="currentColor" fillOpacity="0.65">
                {val.toFixed(2)}
              </text>
            </g>
          );
        })}

        <line
          x1={plot.cursorX}
          y1={plot.PT}
          x2={plot.cursorX}
          y2={plot.PT + plot.plotH}
          stroke="currentColor"
          strokeOpacity="0.35"
          strokeDasharray="3 2"
        />

        {plot.series.map((s) => (
          <g key={s.id}>
            {s.segments.map((pts, i) => (
              <polyline
                key={i}
                points={pts}
                fill="none"
                stroke={s.color}
                strokeWidth="1.9"
                strokeDasharray={s.dashed ? '4 3' : undefined}
              />
            ))}
            {points.length <= 20 &&
              s.dots.map((d) => (
                <circle
                  key={`${s.id}-${d.i}`}
                  cx={d.x}
                  cy={d.y}
                  r={d.i === selectedIndex ? 3.5 : 2.3}
                  fill={s.color}
                />
              ))}
          </g>
        ))}

        <text x={plot.PL} y={plot.H - 6} fontSize="8.5" fill="currentColor" fillOpacity="0.65">
          {formatFrequencyHz(plot.fMin)}
        </text>
        <text x={plot.W - plot.PR} y={plot.H - 6} fontSize="8.5" textAnchor="end" fill="currentColor" fillOpacity="0.65">
          {formatFrequencyHz(plot.fMax)}
        </text>
      </svg>
    </div>
  );
}

export function CascadedNoiseAnalysisSection({
  availableSParamDatasets,
  sharedNoiseDataset,
  referenceImpedanceOhm,
  sourceGamma,
  loadGamma,
  onChangeSourceGamma,
  onChangeLoadGamma,
  stageDrafts,
  onChangeStageDrafts,
  selectedFreqIndex,
  onChangeSelectedFreqIndex,
  analysisResult,
}: CascadedNoiseAnalysisSectionProps) {
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadTargetStageId, setUploadTargetStageId] = useState<string | null>(null);
  const [uploadMessage, setUploadMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [sourceEntryMode, setSourceEntryMode] = useState<'polar' | 'cartesian'>('polar');

  const safeIdx =
    analysisResult && analysisResult.points.length > 0
      ? Math.max(0, Math.min(selectedFreqIndex, analysisResult.points.length - 1))
      : 0;
  const pt = analysisResult?.points[safeIdx] ?? null;

  const handleAddStage = () => {
    if (stageDrafts.length >= MAX_CASCADE_NOISE_STAGES) return;
    const defaultS = availableSParamDatasets[0]?.id ?? '';
    const n = stageDrafts.length + 1;
    onChangeStageDrafts([
      ...stageDrafts,
      {
        id: `cn-stage-${Date.now()}-${n}`,
        name: `Stage ${n}`,
        sParamDatasetId: defaultS,
        noiseDataset: sharedNoiseDataset,
      },
    ]);
  };

  const handleRemoveStage = (id: string) => {
    onChangeStageDrafts(stageDrafts.filter((s) => s.id !== id));
  };

  const handleMoveStage = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= stageDrafts.length) return;
    const next = [...stageDrafts];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    onChangeStageDrafts(next);
  };

  const handlePatchStage = (id: string, patch: Partial<CascadedNoiseStageDraft>) => {
    onChangeStageDrafts(stageDrafts.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const handleNoiseCsvFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !uploadTargetStageId) return;
    const text = await file.text();
    const res = parseNoiseParametersCsv(text, file.name, file.size);
    if (!res.ok || !res.dataset) {
      setUploadMessage({
        kind: 'error',
        text: res.diagnostics[0]?.message ?? 'Failed to parse noise parameter CSV.',
      });
      return;
    }
    handlePatchStage(uploadTargetStageId, { noiseDataset: res.dataset });
    setUploadMessage({
      kind: 'ok',
      text: `Loaded ${res.dataset.records.length} noise record(s) from ${file.name}.`,
    });
  };

  const gSMag = complexMag(sourceGamma);
  const gSPhase = complexPhaseDeg(sourceGamma);
  const gLMag = complexMag(loadGamma);
  const gLPhase = complexPhaseDeg(loadGamma);

  const maxContribF =
    pt && pt.stageContributions.length > 0
      ? Math.max(...pt.stageContributions.map((c) => c.inputReferredExcessF), 1e-12)
      : 1;

  return (
    <div className="space-y-4 rounded-xl border border-[var(--ml-border)] bg-[var(--ml-bg-card)] p-4">
      <input
        ref={uploadInputRef}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        onChange={handleNoiseCsvFile}
      />

      {/* Section Header */}
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--ml-border)] pb-3">
        <div>
          <h3 className="text-sm font-bold text-[var(--ml-text-primary)]">
            Mismatch-Aware Cascaded RF Noise-Figure Analysis (Noise-Wave Model)
          </h3>
          <p className="mt-0.5 text-[11px] text-[var(--ml-text-muted)]">
            Exact two-port scattering &amp; noise-wave covariance propagation (<strong>b = Sa + c</strong>,{' '}
            <strong>C = E[cc†]</strong> normalized to <em>k<sub>B</sub>T<sub>0</sub></em>, T<sub>0</sub> = {STANDARD_NOISE_TEMP_K} K, Z<sub>0</sub> = {referenceImpedanceOhm} Ω).
          </p>
        </div>
        <button
          type="button"
          onClick={handleAddStage}
          disabled={stageDrafts.length >= MAX_CASCADE_NOISE_STAGES || availableSParamDatasets.length === 0}
          className="inline-flex items-center gap-1 rounded-md border border-[var(--ml-accent)] bg-[var(--ml-accent)]/10 px-2.5 py-1 text-[11px] font-semibold text-[var(--ml-accent)] hover:bg-[var(--ml-accent)]/20 disabled:opacity-45"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Cascade Stage
        </button>
      </div>

      {/* Upload Feedback */}
      {uploadMessage && (
        <div
          className={`flex items-center justify-between rounded-md border px-2.5 py-1.5 text-[11px] ${
            uploadMessage.kind === 'ok'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
              : 'border-rose-500/30 bg-rose-500/10 text-rose-800 dark:text-rose-200'
          }`}
        >
          <span>{uploadMessage.text}</span>
          <button
            type="button"
            onClick={() => setUploadMessage(null)}
            className="text-[10px] underline ml-2"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Stage Builder Table */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-[var(--ml-text-muted)]">
          <span>
            Configure ordered stages (max {MAX_CASCADE_NOISE_STAGES}). Each stage requires an explicit S-parameter dataset and an explicit noise-parameter CSV/dataset (no silent fabrication).
          </span>
          <code className="rounded bg-[var(--ml-bg-subtle)] px-1.5 py-0.5 text-[9.5px]">
            {NOISE_CSV_FORMAT_DOC}
          </code>
        </div>

        {stageDrafts.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[var(--ml-border)] bg-[var(--ml-bg-subtle)]/40 p-4 text-center text-[11px] text-[var(--ml-text-muted)]">
            No cascade stages configured yet. Click <strong>Add Cascade Stage</strong> to assemble an RF receiver chain (Source → Stage 1 → Stage 2 → … → Load).
          </div>
        ) : (
          <div className="space-y-2">
            {stageDrafts.map((st, idx) => {
              const sDs = availableSParamDatasets.find((d) => d.id === st.sParamDatasetId);
              const validation = analysisResult?.stageValidations[idx];
              return (
                <div
                  key={st.id}
                  className={`flex flex-wrap items-center gap-2 rounded-lg border px-2.5 py-2 text-[11px] ${
                    validation && !validation.isValid
                      ? 'border-rose-500/40 bg-rose-500/5'
                      : 'border-[var(--ml-border)] bg-[var(--ml-bg-base)]'
                  }`}
                >
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--ml-accent)]/15 text-[10px] font-bold text-[var(--ml-accent)]">
                    {idx + 1}
                  </span>
                  <input
                    type="text"
                    value={st.name}
                    onChange={(e) => handlePatchStage(st.id, { name: e.target.value })}
                    aria-label={`Stage ${idx + 1} name`}
                    className="w-28 rounded border border-[var(--ml-border)] bg-[var(--ml-bg-card)] px-1.5 py-1 text-[11px] font-medium"
                  />
                  <label className="flex items-center gap-1 text-[10px] text-[var(--ml-text-muted)]">
                    S-Params:
                    <select
                      value={st.sParamDatasetId}
                      onChange={(e) => handlePatchStage(st.id, { sParamDatasetId: e.target.value })}
                      className="max-w-[160px] rounded border border-[var(--ml-border)] bg-[var(--ml-bg-card)] px-1.5 py-1 text-[10.5px] text-[var(--ml-text-primary)]"
                    >
                      {availableSParamDatasets.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name} ({d.points.length} pts, {d.referenceImpedanceOhm}Ω)
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="flex items-center gap-1.5 text-[10px]">
                    <span className="text-[var(--ml-text-muted)]">Noise Data:</span>
                    {st.noiseDataset ? (
                      <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[9.5px] font-medium text-emerald-800 dark:text-emerald-200">
                        {st.noiseDataset.name} ({st.noiseDataset.records.length} pts)
                      </span>
                    ) : (
                      <span className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[9.5px] font-medium text-amber-800 dark:text-amber-200">
                        Missing
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setUploadTargetStageId(st.id);
                        uploadInputRef.current?.click();
                      }}
                      className="inline-flex items-center gap-1 rounded border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] px-1.5 py-0.5 text-[10px] hover:bg-[var(--ml-bg-card)]"
                    >
                      <Upload className="h-3 w-3" />
                      CSV
                    </button>
                    {sharedNoiseDataset && st.noiseDataset !== sharedNoiseDataset && (
                      <button
                        type="button"
                        onClick={() => handlePatchStage(st.id, { noiseDataset: sharedNoiseDataset })}
                        className="rounded border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] px-1.5 py-0.5 text-[10px] hover:bg-[var(--ml-bg-card)]"
                      >
                        Use Active Noise
                      </button>
                    )}
                  </div>

                  {sDs && (
                    <span className="text-[9.5px] text-[var(--ml-text-muted)]">
                      {sDs.sourceKind}
                    </span>
                  )}

                  <div className="ml-auto flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMoveStage(idx, -1)}
                      aria-label={`Move stage ${idx + 1} up`}
                      className="rounded border border-[var(--ml-border)] p-1 hover:bg-[var(--ml-bg-subtle)] disabled:opacity-35"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === stageDrafts.length - 1}
                      onClick={() => handleMoveStage(idx, 1)}
                      aria-label={`Move stage ${idx + 1} down`}
                      className="rounded border border-[var(--ml-border)] p-1 hover:bg-[var(--ml-bg-subtle)] disabled:opacity-35"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveStage(st.id)}
                      aria-label={`Remove stage ${idx + 1}`}
                      className="rounded border border-[var(--ml-border)] p-1 text-rose-600 hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Diagnostics Banner */}
      {analysisResult && analysisResult.diagnostics.length > 0 && (
        <div className="space-y-1 rounded-lg border border-amber-500/35 bg-amber-500/5 p-2.5 text-[10.5px]">
          {analysisResult.diagnostics.slice(0, 6).map((d, i) => (
            <div
              key={`${d.code}-${i}`}
              className={`flex items-start gap-1.5 ${
                d.severity === 'error'
                  ? 'text-rose-700 dark:text-rose-300'
                  : d.severity === 'warning'
                  ? 'text-amber-800 dark:text-amber-200'
                  : 'text-[var(--ml-text-muted)]'
              }`}
            >
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                <strong>{d.code}:</strong> {d.message}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Results Area */}
      {analysisResult && pt && (
        <div className="space-y-4">
          {/* Frequency Selector */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)]/50 px-3 py-2 text-[11px]">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-[var(--ml-text-primary)]">
                Frequency Point ({safeIdx + 1} / {analysisResult.points.length}):
              </span>
              <select
                value={safeIdx}
                onChange={(e) => onChangeSelectedFreqIndex(Number(e.target.value))}
                className="rounded border border-[var(--ml-border)] bg-[var(--ml-bg-card)] px-2 py-0.5 text-[11px]"
              >
                {analysisResult.points.map((p, i) => (
                  <option key={p.frequencyHz} value={i}>
                    {formatFrequencyHz(p.frequencyHz)} ({p.status})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[10px] text-[var(--ml-text-muted)]">
              <span>Valid: {analysisResult.validPointCount}/{analysisResult.points.length}</span>
              <span>Excluded unaligned: {analysisResult.excludedFrequenciesHz.length}</span>
              <span>Singular: {analysisResult.singularPointCount}</span>
              <span>Stability warnings: {analysisResult.unstablePointCount}</span>
            </div>
          </div>

          {/* A. Cascade Overview Diagram */}
          <div className="rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-base)] p-3">
            <div className="mb-2 flex items-center justify-between">
              <h4 className="text-[11px] font-bold uppercase tracking-wide text-[var(--ml-text-muted)]">
                A. Cascade Overview (Source → Stages → Load)
              </h4>
              {pt.minConnectionDenominatorMag !== null && (
                <span className="text-[10px] text-[var(--ml-text-muted)]">
                  Min |1 − S<sub>22</sub><sup>A</sup>S<sub>11</sub><sup>B</sup>| = {pt.minConnectionDenominatorMag.toFixed(4)}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 overflow-x-auto pb-1">
              <div className="rounded-md border border-sky-500/40 bg-sky-500/10 px-2.5 py-2 text-[10px]">
                <div className="font-bold text-sky-800 dark:text-sky-200">Source (T₀={pt.referenceTempK}K)</div>
                <div className="text-[var(--ml-text-muted)]">
                  |Γ<sub>S</sub>|={complexMag(pt.sourceGamma).toFixed(2)} ∠{complexPhaseDeg(pt.sourceGamma).toFixed(0)}°
                </div>
              </div>
              {pt.stageContributions.map((sc, idx) => {
                const isDom = sc.stageId === pt.dominantStageId;
                const iface = idx > 0 ? pt.interfaceDenominators[idx - 1] : null;
                return (
                  <div key={sc.stageId} className="flex items-center gap-1.5">
                    <div className="flex flex-col items-center">
                      <ArrowRight
                        className={`h-4 w-4 ${
                          sc.isInputInterfaceMismatched ? 'text-amber-500' : 'text-emerald-600'
                        }`}
                      />
                      {iface && (
                        <span
                          className={`text-[8.5px] font-semibold ${
                            iface.isMismatched ? 'text-amber-700 dark:text-amber-300' : 'text-emerald-700 dark:text-emerald-300'
                          }`}
                        >
                          {iface.mismatchLossDb !== null ? `${iface.mismatchLossDb.toFixed(2)}dB` : '—'}
                        </span>
                      )}
                    </div>
                    <div
                      className={`rounded-md border px-2.5 py-1.5 text-[10px] ${
                        isDom
                          ? 'border-rose-500/50 bg-rose-500/10'
                          : 'border-[var(--ml-border)] bg-[var(--ml-bg-card)]'
                      }`}
                    >
                      <div className="flex items-center gap-1 font-bold text-[var(--ml-text-primary)]">
                        <span>{sc.position}. {sc.stageName}</span>
                        {isDom && (
                          <span className="rounded bg-rose-500/20 px-1 text-[8px] text-rose-700 dark:text-rose-200">
                            Dominant
                          </span>
                        )}
                      </div>
                      <div className="text-[var(--ml-text-muted)]">
                        G<sub>A</sub>={fmtDb(sc.availableGain?.db)} · NF={fmtDb(sc.stageNfAtEffectiveSourceDb)}
                      </div>
                      <div className="text-[9px] text-[var(--ml-text-muted)]">
                        Share: {sc.excessNoiseContributionPercent !== null ? `${sc.excessNoiseContributionPercent.toFixed(1)}%` : '—'}
                      </div>
                    </div>
                  </div>
                );
              })}
              <ArrowRight className="h-4 w-4 text-[var(--ml-text-muted)]" />
              <div className="rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-2 text-[10px]">
                <div className="font-bold text-amber-800 dark:text-amber-200">Load</div>
                <div className="text-[var(--ml-text-muted)]">
                  |Γ<sub>L</sub>|={complexMag(pt.loadGamma).toFixed(2)} ∠{complexPhaseDeg(pt.loadGamma).toFixed(0)}°
                </div>
              </div>
            </div>
          </div>

          {/* KPI Summary Grid */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-base)] p-2.5">
              <div className="text-[9.5px] uppercase text-[var(--ml-text-muted)]">Total NF (Wave)</div>
              <div className="text-sm font-bold text-[var(--ml-text-primary)]">{fmtDb(pt.totalNoiseFigureDb, 3)}</div>
              <div className="text-[9.5px] text-[var(--ml-text-muted)]">F = {pt.totalNoiseFactor?.toFixed(4) ?? '—'}</div>
            </div>
            <div className="rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-base)] p-2.5">
              <div className="text-[9.5px] uppercase text-[var(--ml-text-muted)]">Matched Friis Ref</div>
              <div className="text-sm font-bold text-[var(--ml-text-primary)]">{fmtDb(pt.friisReference?.totalNoiseFigureDb, 3)}</div>
              <div className="text-[9.5px] text-[var(--ml-text-muted)]">
                Δ = {pt.friisReference?.deltaVsWaveDb !== null && pt.friisReference?.deltaVsWaveDb !== undefined
                  ? `${pt.friisReference.deltaVsWaveDb >= 0 ? '+' : ''}${pt.friisReference.deltaVsWaveDb.toFixed(3)} dB`
                  : '—'}
              </div>
            </div>
            <div className="rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-base)] p-2.5">
              <div className="text-[9.5px] uppercase text-[var(--ml-text-muted)]">G<sub>A</sub> / G<sub>P</sub> / G<sub>T</sub></div>
              <div className="text-[11px] font-bold text-[var(--ml-text-primary)]">
                {fmtDb(pt.availableGain?.db)} / {fmtDb(pt.operatingGain?.db)} / {fmtDb(pt.transducerGain?.db)}
              </div>
              <div className="text-[9px] text-[var(--ml-text-muted)]">Power gains distinct</div>
            </div>
            <div className="rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-base)] p-2.5">
              <div className="text-[9.5px] uppercase text-[var(--ml-text-muted)]">Equiv. NF<sub>min</sub> / R<sub>n</sub></div>
              <div className="text-sm font-bold text-[var(--ml-text-primary)]">
                {fmtDb(pt.equivalentNoiseParameters?.nfMinDb, 3)}
              </div>
              <div className="text-[9.5px] text-[var(--ml-text-muted)]">
                R<sub>n</sub> = {pt.equivalentNoiseParameters?.rnOhm !== null && pt.equivalentNoiseParameters?.rnOhm !== undefined
                  ? `${pt.equivalentNoiseParameters.rnOhm.toFixed(2)} Ω`
                  : '—'}
              </div>
            </div>
            <div className="rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-base)] p-2.5">
              <div className="text-[9.5px] uppercase text-[var(--ml-text-muted)]">Output Noise PSD</div>
              <div className="text-[11px] font-bold text-[var(--ml-text-primary)]">{fmtPsd(pt.totalOutputNoisePsdWPerHz)}</div>
              <div className="text-[9px] text-[var(--ml-text-muted)]">Src: {fmtPsd(pt.sourceOutputNoisePsdWPerHz)}</div>
            </div>
            <div className="rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-base)] p-2.5">
              <div className="text-[9.5px] uppercase text-[var(--ml-text-muted)]">Cascade Stability</div>
              <div className="flex items-center gap-1 text-[10.5px] font-bold text-[var(--ml-text-primary)]">
                {pt.hasStabilityWarning ? (
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                )}
                <span className="truncate">
                  {pt.cascadeStability
                    ? getStabilityClassificationLabel(pt.cascadeStability.classification)
                    : '—'}
                </span>
              </div>
              <div className="text-[9px] text-[var(--ml-text-muted)]">
                {pt.cascadeTerminationStability
                  ? getStabilityClassificationLabel(pt.cascadeTerminationStability.classification)
                  : '—'}
              </div>
            </div>
          </div>

          {/* B. Stage-by-Stage Contribution Chart + D. Mismatch Investigation */}
          <div className="grid gap-4 lg:grid-cols-2">
            {/* B. Noise Contribution Bar Chart */}
            <div className="space-y-2 rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-base)] p-3">
              <h4 className="text-[11px] font-bold uppercase tracking-wide text-[var(--ml-text-muted)]">
                B. Input-Referred Noise Contributions (ΔF<sub>k</sub>)
              </h4>
              <p className="text-[10px] text-[var(--ml-text-muted)]">
                Exact excess noise contributions referred to the cascade input. Preceding gain and interstage mismatch scale downstream noise—highest standalone NF is not always dominant.
              </p>
              <div className="space-y-2 pt-1">
                {pt.stageContributions.map((sc, idx) => {
                  const pctWidth = Math.max(0, Math.min(100, (sc.inputReferredExcessF / maxContribF) * 100));
                  const barColor = STAGE_COLORS[idx % STAGE_COLORS.length];
                  return (
                    <div key={sc.stageId} className="space-y-0.5 text-[10px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[var(--ml-text-primary)]">
                          {sc.position}. {sc.stageName}
                          <span className="ml-1.5 font-normal text-[var(--ml-text-muted)]">
                            (Standalone NF={fmtDb(sc.standaloneMatchedNfDb)})
                          </span>
                        </span>
                        <span className="font-mono text-[var(--ml-text-primary)]">
                          ΔF={sc.inputReferredExcessF.toFixed(4)}
                          {sc.excessNoiseContributionPercent !== null
                            ? ` (${sc.excessNoiseContributionPercent.toFixed(1)}%)`
                            : ''}
                        </span>
                      </div>
                      <svg width="100%" height="10" viewBox="0 0 100 10" preserveAspectRatio="none" className="rounded bg-[var(--ml-bg-subtle)]">
                        <rect x="0" y="0" width={pctWidth} height="10" rx="2" fill={barColor} />
                      </svg>
                      <div className="flex justify-between text-[9px] text-[var(--ml-text-muted)]">
                        <span>{sc.mismatchNote}</span>
                        <span>Cumul. NF: {fmtDb(sc.cumulativeNoiseFigureDb, 3)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* D. Mismatch Investigation */}
            <div className="space-y-2 rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-base)] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-[11px] font-bold uppercase tracking-wide text-[var(--ml-text-muted)]">
                  D. Mismatch Investigation (Γ<sub>S</sub>, Γ<sub>L</sub>)
                </h4>
                <div className="flex items-center gap-1 text-[9.5px]">
                  <button
                    type="button"
                    onClick={() => onChangeSourceGamma(complex(0, 0))}
                    className="rounded border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] px-1.5 py-0.5 hover:bg-[var(--ml-bg-card)]"
                  >
                    Γ<sub>S</sub>=0
                  </button>
                  {pt.equivalentNoiseParameters?.gammaOpt &&
                    pt.equivalentNoiseParameters.isGammaOptPassive && (
                      <button
                        type="button"
                        onClick={() => onChangeSourceGamma(pt.equivalentNoiseParameters!.gammaOpt!)}
                        className="rounded border border-emerald-500/40 bg-emerald-500/10 px-1.5 py-0.5 text-emerald-800 dark:text-emerald-200"
                      >
                        Γ<sub>S</sub>=Γ<sub>opt,tot</sub>
                      </button>
                    )}
                  <button
                    type="button"
                    onClick={() => onChangeLoadGamma(complex(0, 0))}
                    className="rounded border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] px-1.5 py-0.5 hover:bg-[var(--ml-bg-card)]"
                  >
                    Γ<sub>L</sub>=0
                  </button>
                  <button
                    type="button"
                    onClick={() => setSourceEntryMode((m) => (m === 'polar' ? 'cartesian' : 'polar'))}
                    className="rounded border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] px-1.5 py-0.5"
                  >
                    {sourceEntryMode === 'polar' ? 'Polar' : 'Re/Im'}
                  </button>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 items-center">
                <CascadeSmithExplorer
                  sourceGamma={sourceGamma}
                  loadGamma={loadGamma}
                  cascadeGammaOpt={pt.equivalentNoiseParameters?.gammaOpt ?? null}
                  onChangeSourceGamma={onChangeSourceGamma}
                  onChangeLoadGamma={onChangeLoadGamma}
                />
                <div className="space-y-2 text-[10px]">
                  <div className="rounded border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)]/40 p-2 space-y-1">
                    <div className="font-semibold text-sky-700 dark:text-sky-300">Source Γ<sub>S</sub></div>
                    {sourceEntryMode === 'polar' ? (
                      <div className="grid grid-cols-2 gap-1.5">
                        <label className="block">
                          |Γ<sub>S</sub>|
                          <input
                            type="number"
                            step="0.05"
                            value={Number(gSMag.toFixed(3))}
                            onChange={(e) =>
                              onChangeSourceGamma(
                                complexFromPolar(Number(e.target.value) || 0, (gSPhase * Math.PI) / 180)
                              )
                            }
                            className="mt-0.5 w-full rounded border border-[var(--ml-border)] bg-[var(--ml-bg-card)] px-1.5 py-0.5"
                          />
                        </label>
                        <label className="block">
                          ∠°
                          <input
                            type="number"
                            step="5"
                            value={Number(gSPhase.toFixed(1))}
                            onChange={(e) =>
                              onChangeSourceGamma(
                                complexFromPolar(gSMag, ((Number(e.target.value) || 0) * Math.PI) / 180)
                              )
                            }
                            className="mt-0.5 w-full rounded border border-[var(--ml-border)] bg-[var(--ml-bg-card)] px-1.5 py-0.5"
                          />
                        </label>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-1.5">
                        <label className="block">
                          Re
                          <input
                            type="number"
                            step="0.05"
                            value={Number(sourceGamma.re.toFixed(3))}
                            onChange={(e) =>
                              onChangeSourceGamma(complex(Number(e.target.value) || 0, sourceGamma.im))
                            }
                            className="mt-0.5 w-full rounded border border-[var(--ml-border)] bg-[var(--ml-bg-card)] px-1.5 py-0.5"
                          />
                        </label>
                        <label className="block">
                          Im
                          <input
                            type="number"
                            step="0.05"
                            value={Number(sourceGamma.im.toFixed(3))}
                            onChange={(e) =>
                              onChangeSourceGamma(complex(sourceGamma.re, Number(e.target.value) || 0))
                            }
                            className="mt-0.5 w-full rounded border border-[var(--ml-border)] bg-[var(--ml-bg-card)] px-1.5 py-0.5"
                          />
                        </label>
                      </div>
                    )}
                  </div>

                  <div className="rounded border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)]/40 p-2 space-y-1">
                    <div className="font-semibold text-amber-700 dark:text-amber-300">Load Γ<sub>L</sub></div>
                    {sourceEntryMode === 'polar' ? (
                      <div className="grid grid-cols-2 gap-1.5">
                        <label className="block">
                          |Γ<sub>L</sub>|
                          <input
                            type="number"
                            step="0.05"
                            value={Number(gLMag.toFixed(3))}
                            onChange={(e) =>
                              onChangeLoadGamma(
                                complexFromPolar(Number(e.target.value) || 0, (gLPhase * Math.PI) / 180)
                              )
                            }
                            className="mt-0.5 w-full rounded border border-[var(--ml-border)] bg-[var(--ml-bg-card)] px-1.5 py-0.5"
                          />
                        </label>
                        <label className="block">
                          ∠°
                          <input
                            type="number"
                            step="5"
                            value={Number(gLPhase.toFixed(1))}
                            onChange={(e) =>
                              onChangeLoadGamma(
                                complexFromPolar(gLMag, ((Number(e.target.value) || 0) * Math.PI) / 180)
                              )
                            }
                            className="mt-0.5 w-full rounded border border-[var(--ml-border)] bg-[var(--ml-bg-card)] px-1.5 py-0.5"
                          />
                        </label>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-1.5">
                        <label className="block">
                          Re
                          <input
                            type="number"
                            step="0.05"
                            value={Number(loadGamma.re.toFixed(3))}
                            onChange={(e) =>
                              onChangeLoadGamma(complex(Number(e.target.value) || 0, loadGamma.im))
                            }
                            className="mt-0.5 w-full rounded border border-[var(--ml-border)] bg-[var(--ml-bg-card)] px-1.5 py-0.5"
                          />
                        </label>
                        <label className="block">
                          Im
                          <input
                            type="number"
                            step="0.05"
                            value={Number(loadGamma.im.toFixed(3))}
                            onChange={(e) =>
                              onChangeLoadGamma(complex(loadGamma.re, Number(e.target.value) || 0))
                            }
                            className="mt-0.5 w-full rounded border border-[var(--ml-border)] bg-[var(--ml-bg-card)] px-1.5 py-0.5"
                          />
                        </label>
                      </div>
                    )}
                  </div>

                  {pt.equivalentNoiseParameters && (
                    <div className="rounded border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)]/30 p-2 text-[9.5px] text-[var(--ml-text-muted)]">
                      <div>
                        <strong>Equivalent Parameters:</strong>{' '}
                        {pt.equivalentNoiseParameters.status === 'valid'
                          ? `NFmin=${fmtDb(pt.equivalentNoiseParameters.nfMinDb, 3)}, Γopt=${formatComplex(pt.equivalentNoiseParameters.gammaOpt!, 3)}, Rn=${pt.equivalentNoiseParameters.rnOhm?.toFixed(2)} Ω`
                          : pt.equivalentNoiseParameters.status}
                      </div>
                      <div className="mt-0.5">{pt.equivalentNoiseParameters.note}</div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* C. Frequency Response Plot */}
          <div className="space-y-1.5">
            <h4 className="text-[11px] font-bold uppercase tracking-wide text-[var(--ml-text-muted)]">
              C. Broadband Frequency Response
            </h4>
            <CascadeFrequencyPlot
              points={analysisResult.points}
              selectedIndex={safeIdx}
              onSelectIndex={onChangeSelectedFreqIndex}
            />
          </div>

          {/* Assumptions */}
          <div className="rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)]/40 p-2.5 text-[10px] text-[var(--ml-text-muted)]">
            <div className="mb-1 flex items-center gap-1 font-semibold text-[var(--ml-text-primary)]">
              <Info className="h-3.5 w-3.5" />
              Physical &amp; Mathematical Distinctions
            </div>
            <p>
              <strong>Load Γ<sub>L</sub> vs. Noise Figure:</strong> By IEEE definition, F<sub>total</sub> is independent of passive load Γ<sub>L</sub>; changing Γ<sub>L</sub> changes G<sub>T</sub>, G<sub>P</sub>, source noise delivered to the load (k<sub>B</sub>T<sub>0</sub>G<sub>T</sub>), and total output noise delivered to the load (k<sub>B</sub>T<sub>0</sub>G<sub>T</sub>F<sub>total</sub>). Interstage mismatch and reverse feedback (S<sub>12</sub>) directly change both gain and F<sub>total</sub>.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
