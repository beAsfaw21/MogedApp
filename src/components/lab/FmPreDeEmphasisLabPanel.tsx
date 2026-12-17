import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, RefreshCw } from 'lucide-react';
import { useChartTheme } from '../../context/ThemeContext';
import { useSimulationPlayback } from '../../hooks/useSimulationPlayback';
import type { Ch4WaveformType } from '../../simulation-engine/analogNoiseCore';
import {
  createDefaultFmPreDeConfig,
  runFmPreDeEmphasisLab,
  type FmPreDeEmphasisConfig,
  type PreDeChannelBwMode,
  type ReceiverCaseId,
  type TauPresetMode,
} from '../../simulation-engine/fmPreDeEmphasisLab';
import { MathFormula } from '../ui/MathFormula';
import { ParameterSlider } from '../ui/ParameterSlider';
import { SimulationPlaybackBar } from './SimulationPlaybackBar';

export interface FmPreDeEmphasisLabPanelProps {
  compactMobileMode?: boolean;
}

const WAVEFORM_OPTIONS: Array<{ id: Ch4WaveformType; label: string }> = [
  { id: 'sine', label: 'Sinusoidal' },
  { id: 'triangle', label: 'Triangular' },
  { id: 'square', label: 'Square Wave' },
  { id: 'pulse', label: 'Rectangular Pulse' },
];

const ZOOM_PRESETS_US = [80, 160, 350, 800] as const;

function buildSmoothZoomPath(pts: Array<{ x: number; y: number }>): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  if (pts.length === 2) {
    return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)} L ${pts[1].x.toFixed(1)} ${pts[1].y.toFixed(1)}`;
  }
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export function FmPreDeEmphasisLabPanel({
  compactMobileMode = false,
}: FmPreDeEmphasisLabPanelProps = {}) {
  const chart = useChartTheme();
  const [config, setConfig] = useState<FmPreDeEmphasisConfig>(() =>
    createDefaultFmPreDeConfig()
  );
  const [controlsTab, setControlsTab] = useState<'msg-pe' | 'fm-ch' | 'de-rx'>('msg-pe');
  const [focusCase, setFocusCase] = useState<ReceiverCaseId | 'all'>('all');
  const [filterScaleMode, setFilterScaleMode] = useState<'db' | 'linear'>('db');
  const [rfSpecScale, setRfSpecScale] = useState<'linear' | 'db'>('db');
  const [zoomDurationUs, setZoomDurationUs] = useState<number>(160);
  const [zoomPanPct, setZoomPanPct] = useState<number>(15);
  const [overlayFmWaveforms, setOverlayFmWaveforms] = useState<boolean>(false);

  const result = useMemo(() => runFmPreDeEmphasisLab(config), [config]);

  // Choose an interior steady-state time window covering ~2.5-3.5 message cycles
  const targetWindowSec = Math.min(
    0.004,
    Math.max(0.0005, 3.0 / Math.max(400, config.messageFreqHz))
  );
  const windowSamples = Math.min(
    result.sampleCount,
    Math.max(180, Math.round(targetWindowSec * result.sampleRateHz))
  );
  const windowOffset = Math.min(
    Math.max(0, result.sampleCount - windowSamples),
    Math.floor(result.sampleCount * 0.1)
  );

  // Interactive zoom window inside steady-state portion for synchronized m(t), m_p(t), s1(t), s2(t)
  const zoomSamples = Math.min(
    result.sampleCount,
    Math.max(48, Math.round((zoomDurationUs * 1e-6) * result.sampleRateHz))
  );
  const minZoomStart = Math.min(
    Math.max(0, result.sampleCount - zoomSamples),
    Math.floor(result.sampleCount * 0.08)
  );
  const maxZoomStart = Math.max(minZoomStart, result.sampleCount - zoomSamples);
  const zoomStartIdx = Math.min(
    maxZoomStart,
    minZoomStart + Math.round(((maxZoomStart - minZoomStart) * zoomPanPct) / 100)
  );

  const playback = useSimulationPlayback({
    totalSteps: Math.max(1, windowSamples),
    stepsPerSecond: Math.max(32, Math.round(windowSamples / 5)),
    defaultMode: 'dynamic',
    wrap: true,
    initialStep: 0,
    fpsCap: 30,
  });

  const isDynamic = playback.mode === 'dynamic';
  const activeLocalIdx = isDynamic
    ? Math.min(windowSamples - 1, playback.cursorIndex)
    : null;
  const activeGlobalIdx =
    activeLocalIdx !== null ? windowOffset + activeLocalIdx : null;

  const updateConfig = (
    updater: (prev: FmPreDeEmphasisConfig) => FmPreDeEmphasisConfig
  ) => {
    setConfig(updater);
  };

  const resetDefaults = () => {
    setFocusCase('all');
    setConfig(createDefaultFmPreDeConfig());
  };

  const caseColors = {
    A: chart.traceFourier, // amber/orange
    B: chart.traceSecondary, // indigo/blue
    C: chart.tracePrimary, // teal/cyan
    ref: chart.traceMessage, // muted green/slate reference
  };

  const caseA = result.cases[0];
  const caseB = result.cases[1];
  const caseC = result.cases[2];

  // Shared SVG line-plot helper for Panel A & Panel C time waveforms
  const renderTimeOverlayChart = (
    title: string,
    series: Array<{
      id: string;
      label: string;
      data: number[];
      color: string;
      dashed?: boolean;
      opacity?: number;
      strokeWidth?: number;
    }>,
    sampleLen: number,
    unitLabel: string,
    subtractValue = 0
  ) => {
    const W = 580;
    const H = compactMobileMode ? 175 : 200;
    const padL = 48;
    const padR = 14;
    const padT = 16;
    const padB = 26;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    let minY = Infinity;
    let maxY = -Infinity;
    for (const s of series) {
      for (let i = 0; i < sampleLen; i++) {
        const v = s.data[windowOffset + i] - subtractValue;
        if (v < minY) minY = v;
        if (v > maxY) maxY = v;
      }
    }
    const absMax = Math.max(0.25, Math.abs(minY), Math.abs(maxY)) * 1.12;
    const yLo = minY >= 0 ? -0.1 * absMax : -absMax;
    const yHi = absMax;
    const spanY = Math.max(1e-6, yHi - yLo);

    const toX = (idx: number) =>
      padL + (idx / Math.max(1, sampleLen - 1)) * plotW;
    const toY = (v: number) =>
      padT + ((yHi - (v - subtractValue)) / spanY) * plotH;

    const stride = Math.max(1, Math.floor(sampleLen / 340));
    const buildPath = (arr: number[]) => {
      let d = '';
      for (let i = 0; i < sampleLen; i += stride) {
        const x = toX(i).toFixed(1);
        const y = toY(arr[windowOffset + i]).toFixed(1);
        d += i === 0 ? `M ${x} ${y}` : ` L ${x} ${y}`;
      }
      return d;
    };

    const startMs = result.timeSec[windowOffset] * 1000;
    const endMs = result.timeSec[windowOffset + sampleLen - 1] * 1000;
    const cursorX =
      activeLocalIdx !== null && activeLocalIdx < sampleLen
        ? toX(activeLocalIdx)
        : null;

    return (
      <div className="ml-panel rounded-xl border p-3.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs sm:text-sm font-semibold text-[var(--ml-text-primary)]">
            {title}
          </h4>
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--ml-text-muted)]">
            {series.map((s) => (
              <span key={s.id} className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-0.5 w-3.5"
                  style={{
                    background: s.color,
                    borderBottom: s.dashed ? `2px dashed ${s.color}` : undefined,
                  }}
                />
                {s.label}
              </span>
            ))}
          </div>
        </div>

        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full rounded-lg border border-[var(--ml-border-subtle)]"
          style={{ background: chart.plotBg }}
        >
          {[0.25, 0.5, 0.75].map((frac) => {
            const gy = padT + frac * plotH;
            return (
              <line
                key={frac}
                x1={padL}
                y1={gy}
                x2={padL + plotW}
                y2={gy}
                stroke={chart.grid}
                strokeDasharray="3 3"
              />
            );
          })}
          <line
            x1={padL}
            y1={toY(subtractValue)}
            x2={padL + plotW}
            y2={toY(subtractValue)}
            stroke={chart.axis}
          />
          {series.map((s) => (
            <path
              key={s.id}
              d={buildPath(s.data)}
              fill="none"
              stroke={s.color}
              strokeWidth={s.strokeWidth ?? 1.8}
              strokeDasharray={s.dashed ? '5 3' : undefined}
              opacity={s.opacity ?? 1}
            />
          ))}
          {cursorX !== null && (
            <line
              x1={cursorX}
              y1={padT}
              x2={cursorX}
              y2={padT + plotH}
              stroke={chart.crosshair}
              strokeWidth={1.4}
              strokeDasharray="3 2"
            />
          )}
          <text
            x={padL - 5}
            y={padT + 9}
            textAnchor="end"
            fill={chart.tick}
            fontSize={9.5}
            fontFamily="monospace"
          >
            +{yHi >= 1000 ? `${(yHi / 1000).toFixed(1)}k` : yHi.toFixed(2)} {unitLabel}
          </text>
          <text
            x={padL - 5}
            y={padT + plotH}
            textAnchor="end"
            fill={chart.tick}
            fontSize={9.5}
            fontFamily="monospace"
          >
            {yLo <= -1000 ? `${(yLo / 1000).toFixed(1)}k` : yLo.toFixed(2)}
          </text>
          <text
            x={padL}
            y={H - 7}
            textAnchor="start"
            fill={chart.tick}
            fontSize={9.5}
            fontFamily="monospace"
          >
            {startMs.toFixed(2)} ms
          </text>
          <text
            x={padL + plotW}
            y={H - 7}
            textAnchor="end"
            fill={chart.tick}
            fontSize={9.5}
            fontFamily="monospace"
          >
            {endMs.toFixed(2)} ms
          </text>
        </svg>
      </div>
    );
  };

  // Shared Spectrum SVG helper
  const renderSpectrumOverlay = (
    title: string,
    series: Array<{
      id: string;
      label: string;
      freqs: number[];
      vals: number[];
      color: string;
      dashed?: boolean;
      opacity?: number;
    }>,
    fMinHz: number,
    fMaxHz: number,
    yScale: 'linear' | 'db',
    yUnitLabel: string,
    markerFreqHz?: number,
    markerLabel?: string
  ) => {
    const W = 580;
    const H = compactMobileMode ? 175 : 200;
    const padL = 50;
    const padR = 14;
    const padT = 18;
    const padB = 28;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const toDisp = (v: number) => {
      if (yScale === 'linear') return v;
      return Math.max(-80, 20 * Math.log10(Math.max(1e-6, v)));
    };

    let yMin = yScale === 'linear' ? 0 : -80;
    let yMax = yScale === 'linear' ? 1e-4 : 10;

    for (const s of series) {
      for (let i = 0; i < s.freqs.length; i++) {
        if (s.freqs[i] >= fMinHz && s.freqs[i] <= fMaxHz) {
          const val = toDisp(s.vals[i]);
          if (val > yMax) yMax = val;
        }
      }
    }
    if (yScale === 'linear') yMax *= 1.15;
    else yMax = Math.max(yMin + 20, yMax + 6);

    const toX = (f: number) =>
      padL + ((f - fMinHz) / Math.max(1, fMaxHz - fMinHz)) * plotW;
    const toY = (v: number) =>
      padT + ((yMax - v) / Math.max(1e-9, yMax - yMin)) * plotH;

    const buildSpecPath = (freqs: number[], vals: number[]) => {
      const indices: number[] = [];
      for (let i = 0; i < freqs.length; i++) {
        if (freqs[i] >= fMinHz && freqs[i] <= fMaxHz) indices.push(i);
      }
      const bucket = Math.max(1, Math.floor(indices.length / 240));
      let d = '';
      for (let b = 0; b < indices.length; b += bucket) {
        let bestIdx = indices[b];
        let bestVal = vals[bestIdx];
        for (let j = b + 1; j < Math.min(indices.length, b + bucket); j++) {
          const cand = indices[j];
          if (vals[cand] > bestVal) {
            bestVal = vals[cand];
            bestIdx = cand;
          }
        }
        const x = toX(freqs[bestIdx]).toFixed(1);
        const y = toY(toDisp(bestVal)).toFixed(1);
        d += b === 0 ? `M ${x} ${y}` : ` L ${x} ${y}`;
      }
      return d;
    };

    const xTicks = [
      fMinHz,
      fMinHz + (fMaxHz - fMinHz) * 0.25,
      fMinHz + (fMaxHz - fMinHz) * 0.5,
      fMinHz + (fMaxHz - fMinHz) * 0.75,
      fMaxHz,
    ];

    return (
      <div className="ml-panel rounded-xl border p-3.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs sm:text-sm font-semibold text-[var(--ml-text-primary)]">
            {title}
          </h4>
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--ml-text-muted)]">
            {series.map((s) => (
              <span key={s.id} className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-0.5 w-3.5"
                  style={{ background: s.color }}
                />
                {s.label}
              </span>
            ))}
          </div>
        </div>

        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full rounded-lg border border-[var(--ml-border-subtle)]"
          style={{ background: chart.plotBg }}
        >
          {[0.25, 0.5, 0.75].map((frac) => {
            const gy = padT + frac * plotH;
            return (
              <line
                key={frac}
                x1={padL}
                y1={gy}
                x2={padL + plotW}
                y2={gy}
                stroke={chart.grid}
                strokeDasharray="3 3"
              />
            );
          })}
          {markerFreqHz !== undefined &&
            markerFreqHz >= fMinHz &&
            markerFreqHz <= fMaxHz && (
              <g>
                <line
                  x1={toX(markerFreqHz)}
                  y1={padT}
                  x2={toX(markerFreqHz)}
                  y2={padT + plotH}
                  stroke={chart.carrierMarker}
                  strokeDasharray="4 3"
                  strokeWidth={1.3}
                />
                {markerLabel && (
                  <text
                    x={toX(markerFreqHz) + 4}
                    y={padT + 11}
                    fill={chart.carrierMarker}
                    fontSize={9.5}
                    fontFamily="monospace"
                    fontWeight={600}
                  >
                    {markerLabel}
                  </text>
                )}
              </g>
            )}
          {series.map((s) => (
            <path
              key={s.id}
              d={buildSpecPath(s.freqs, s.vals)}
              fill="none"
              stroke={s.color}
              strokeWidth={1.8}
              strokeDasharray={s.dashed ? '5 3' : undefined}
              opacity={s.opacity ?? 0.92}
            />
          ))}
          <text
            x={padL - 5}
            y={padT + 9}
            textAnchor="end"
            fill={chart.tick}
            fontSize={9.5}
            fontFamily="monospace"
          >
            {yMax.toFixed(yScale === 'linear' ? 2 : 0)} {yUnitLabel}
          </text>
          <text
            x={padL - 5}
            y={padT + plotH}
            textAnchor="end"
            fill={chart.tick}
            fontSize={9.5}
            fontFamily="monospace"
          >
            {yMin.toFixed(yScale === 'linear' ? 2 : 0)}
          </text>
          {xTicks.map((f, i) => (
            <text
              key={i}
              x={toX(f)}
              y={H - 7}
              textAnchor={i === 0 ? 'start' : i === xTicks.length - 1 ? 'end' : 'middle'}
              fill={chart.tick}
              fontSize={9.5}
              fontFamily="monospace"
            >
              {(f / 1000).toFixed(0)} kHz
            </text>
          ))}
        </svg>
      </div>
    );
  };

  // Panel B: Filter Magnitude, Phase, Complementary, and Impulse Response SVGs
  const renderFilterMagnitudeSvg = () => {
    const W = 540;
    const H = compactMobileMode ? 185 : 210;
    const padL = 50;
    const padR = 14;
    const padT = 18;
    const padB = 28;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const pts = result.filterCurves;
    const maxF = pts[pts.length - 1]?.freqHz ?? 20_000;

    const getVal = (p: (typeof pts)[number], kind: 'pe' | 'de' | 'comp') => {
      if (filterScaleMode === 'db') {
        return kind === 'pe' ? p.hPeMagDb : kind === 'de' ? p.hDeMagDb : p.hCompMagDb;
      }
      return kind === 'pe' ? p.hPeMag : kind === 'de' ? p.hDeMag : p.hCompMag;
    };

    const yLo = filterScaleMode === 'db' ? -24 : 0;
    const yHi =
      filterScaleMode === 'db'
        ? Math.max(18, Math.ceil((pts[pts.length - 1]?.hPeMagDb ?? 18) / 4) * 4 + 2)
        : Math.max(4, Math.ceil(pts[pts.length - 1]?.hPeMag ?? 4));

    const toX = (f: number) => padL + (f / Math.max(1, maxF)) * plotW;
    const toY = (v: number) =>
      padT + ((yHi - v) / Math.max(1e-6, yHi - yLo)) * plotH;

    const pathFor = (kind: 'pe' | 'de' | 'comp') =>
      pts
        .map((p, idx) => {
          const x = toX(p.freqHz).toFixed(1);
          const y = toY(Math.max(yLo, Math.min(yHi, getVal(p, kind)))).toFixed(1);
          return idx === 0 ? `M ${x} ${y}` : `L ${x} ${y}`;
        })
        .join(' ');

    const f1X = toX(result.cutoffFreqHz);
    const unityVal = filterScaleMode === 'db' ? 0 : 1;

    return (
      <div className="ml-panel rounded-xl border p-3.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs sm:text-sm font-semibold text-[var(--ml-text-primary)]">
            Magnitude Response |H_pe(f)|, |H_de(f)| &amp; Complementary Product
          </h4>
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--ml-text-muted)]">
            <span className="inline-flex items-center gap-1">
              <span className="h-0.5 w-3.5" style={{ background: chart.traceFourier }} />
              |H_pe|
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-0.5 w-3.5" style={{ background: chart.traceSecondary }} />
              |H_de|
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-0.5 w-3.5" style={{ background: chart.tracePrimary }} />
              |H_pe·H_de|=1
            </span>
          </div>
        </div>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full rounded-lg border border-[var(--ml-border-subtle)]"
          style={{ background: chart.plotBg }}
        >
          {[0.25, 0.5, 0.75].map((frac) => (
            <line
              key={frac}
              x1={padL}
              y1={padT + frac * plotH}
              x2={padL + plotW}
              y2={padT + frac * plotH}
              stroke={chart.grid}
              strokeDasharray="3 3"
            />
          ))}
          <line
            x1={padL}
            y1={toY(unityVal)}
            x2={padL + plotW}
            y2={toY(unityVal)}
            stroke={chart.axis}
          />
          <line
            x1={f1X}
            y1={padT}
            x2={f1X}
            y2={padT + plotH}
            stroke={chart.carrierMarker}
            strokeDasharray="4 3"
          />
          <text
            x={f1X + 4}
            y={padT + 12}
            fill={chart.carrierMarker}
            fontSize={9.5}
            fontFamily="monospace"
            fontWeight={600}
          >
            f₁={(result.cutoffFreqHz / 1000).toFixed(2)} kHz (±3 dB)
          </text>
          <path d={pathFor('pe')} fill="none" stroke={chart.traceFourier} strokeWidth={2} />
          <path d={pathFor('de')} fill="none" stroke={chart.traceSecondary} strokeWidth={2} />
          <path
            d={pathFor('comp')}
            fill="none"
            stroke={chart.tracePrimary}
            strokeWidth={2}
            strokeDasharray="5 3"
          />
          <text x={padL - 5} y={padT + 9} textAnchor="end" fill={chart.tick} fontSize={9.5} fontFamily="monospace">
            {yHi} {filterScaleMode === 'db' ? 'dB' : '×'}
          </text>
          <text x={padL - 5} y={toY(unityVal) + 3} textAnchor="end" fill={chart.tick} fontSize={9.5} fontFamily="monospace">
            {unityVal}
          </text>
          <text x={padL - 5} y={padT + plotH} textAnchor="end" fill={chart.tick} fontSize={9.5} fontFamily="monospace">
            {yLo}
          </text>
          {[0, 0.25, 0.5, 0.75, 1].map((fr, i) => (
            <text
              key={i}
              x={padL + fr * plotW}
              y={H - 7}
              textAnchor={i === 0 ? 'start' : i === 4 ? 'end' : 'middle'}
              fill={chart.tick}
              fontSize={9.5}
              fontFamily="monospace"
            >
              {((fr * maxF) / 1000).toFixed(0)} kHz
            </text>
          ))}
        </svg>
      </div>
    );
  };

  const renderFilterPhaseSvg = () => {
    const W = 540;
    const H = compactMobileMode ? 185 : 210;
    const padL = 50;
    const padR = 14;
    const padT = 18;
    const padB = 28;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const pts = result.filterCurves;
    const maxF = pts[pts.length - 1]?.freqHz ?? 20_000;

    const toX = (f: number) => padL + (f / Math.max(1, maxF)) * plotW;
    const toY = (deg: number) => padT + ((95 - deg) / 190) * plotH;

    const pathPhase = (kind: 'pe' | 'de' | 'comp') =>
      pts
        .map((p, idx) => {
          const deg =
            kind === 'pe'
              ? p.hPePhaseDeg
              : kind === 'de'
                ? p.hDePhaseDeg
                : p.hCompPhaseDeg;
          return `${idx === 0 ? 'M' : 'L'} ${toX(p.freqHz).toFixed(1)} ${toY(deg).toFixed(1)}`;
        })
        .join(' ');

    const f1X = toX(result.cutoffFreqHz);

    return (
      <div className="ml-panel rounded-xl border p-3.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs sm:text-sm font-semibold text-[var(--ml-text-primary)]">
            Phase Response ∠H_pe(f), ∠H_de(f) &amp; Net Complementary Phase
          </h4>
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--ml-text-muted)]">
            <span className="inline-flex items-center gap-1">
              <span className="h-0.5 w-3.5" style={{ background: chart.traceFourier }} />
              ∠H_pe (+tan⁻¹)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-0.5 w-3.5" style={{ background: chart.traceSecondary }} />
              ∠H_de (−tan⁻¹)
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-0.5 w-3.5" style={{ background: chart.tracePrimary }} />
              Net = 0°
            </span>
          </div>
        </div>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full rounded-lg border border-[var(--ml-border-subtle)]"
          style={{ background: chart.plotBg }}
        >
          {[-45, 0, 45].map((deg) => (
            <line
              key={deg}
              x1={padL}
              y1={toY(deg)}
              x2={padL + plotW}
              y2={toY(deg)}
              stroke={deg === 0 ? chart.axis : chart.grid}
              strokeDasharray={deg === 0 ? undefined : '3 3'}
            />
          ))}
          <line
            x1={f1X}
            y1={padT}
            x2={f1X}
            y2={padT + plotH}
            stroke={chart.carrierMarker}
            strokeDasharray="4 3"
          />
          <text
            x={f1X + 4}
            y={padT + 12}
            fill={chart.carrierMarker}
            fontSize={9.5}
            fontFamily="monospace"
            fontWeight={600}
          >
            f₁: ±45°
          </text>
          <path d={pathPhase('pe')} fill="none" stroke={chart.traceFourier} strokeWidth={2} />
          <path d={pathPhase('de')} fill="none" stroke={chart.traceSecondary} strokeWidth={2} />
          <path
            d={pathPhase('comp')}
            fill="none"
            stroke={chart.tracePrimary}
            strokeWidth={2}
            strokeDasharray="5 3"
          />
          <text x={padL - 5} y={toY(90) + 4} textAnchor="end" fill={chart.tick} fontSize={9.5} fontFamily="monospace">
            +90°
          </text>
          <text x={padL - 5} y={toY(0) + 3} textAnchor="end" fill={chart.tick} fontSize={9.5} fontFamily="monospace">
            0°
          </text>
          <text x={padL - 5} y={toY(-90) + 3} textAnchor="end" fill={chart.tick} fontSize={9.5} fontFamily="monospace">
            −90°
          </text>
          {[0, 0.5, 1].map((fr, i) => (
            <text
              key={i}
              x={padL + fr * plotW}
              y={H - 7}
              textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'}
              fill={chart.tick}
              fontSize={9.5}
              fontFamily="monospace"
            >
              {((fr * maxF) / 1000).toFixed(0)} kHz
            </text>
          ))}
        </svg>
      </div>
    );
  };

  const renderDeEmphasisImpulseSvg = () => {
    const W = 540;
    const H = compactMobileMode ? 155 : 170;
    const padL = 54;
    const padR = 14;
    const padT = 18;
    const padB = 26;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const pts = result.deEmphasisImpulse;
    const maxT = pts[pts.length - 1]?.timeUs ?? 375;
    const maxVal = (pts[0]?.valuePerMs ?? 13.3) * 1.12;

    const toX = (tUs: number) => padL + (tUs / Math.max(1, maxT)) * plotW;
    const toY = (v: number) => padT + (1 - v / Math.max(1e-6, maxVal)) * plotH;

    const pathD = pts
      .map(
        (p, idx) =>
          `${idx === 0 ? 'M' : 'L'} ${toX(p.timeUs).toFixed(1)} ${toY(p.valuePerMs).toFixed(1)}`
      )
      .join(' ');
    const areaD = `${pathD} L ${toX(maxT).toFixed(1)} ${toY(0).toFixed(1)} L ${toX(0).toFixed(1)} ${toY(0).toFixed(1)} Z`;

    const tauX = toX(result.tauUs);
    const tauVal = pts[0]?.valuePerMs ? pts[0].valuePerMs * Math.exp(-1) : 0;

    return (
      <div className="ml-panel rounded-xl border p-3.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs sm:text-sm font-semibold text-[var(--ml-text-primary)]">
            De-Emphasis Impulse Response h_de(t) = (1/τ) e^(−t/τ) u(t)
          </h4>
          <span className="font-mono text-[11px] text-[var(--ml-text-muted)]">
            h(0⁺) = {(1000 / result.tauUs).toFixed(2)} ms⁻¹ · h(τ) = {tauVal.toFixed(2)} ms⁻¹
          </span>
        </div>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full rounded-lg border border-[var(--ml-border-subtle)]"
          style={{ background: chart.plotBg }}
        >
          <line x1={padL} y1={toY(0)} x2={padL + plotW} y2={toY(0)} stroke={chart.axis} />
          <path d={areaD} fill={chart.traceSecondary} opacity={0.14} />
          <path d={pathD} fill="none" stroke={chart.traceSecondary} strokeWidth={2.2} />
          <line
            x1={tauX}
            y1={padT}
            x2={tauX}
            y2={toY(0)}
            stroke={chart.carrierMarker}
            strokeDasharray="4 3"
          />
          <circle cx={tauX} cy={toY(tauVal)} r={3.5} fill={chart.carrierMarker} />
          <text
            x={tauX + 6}
            y={toY(tauVal) - 4}
            fill={chart.carrierMarker}
            fontSize={9.5}
            fontFamily="monospace"
            fontWeight={600}
          >
            t = τ ({result.tauUs.toFixed(0)} μs) → 36.8%
          </text>
          <text x={padL - 5} y={padT + 9} textAnchor="end" fill={chart.tick} fontSize={9.5} fontFamily="monospace">
            {maxVal.toFixed(1)} ms⁻¹
          </text>
          <text x={padL - 5} y={toY(0) + 3} textAnchor="end" fill={chart.tick} fontSize={9.5} fontFamily="monospace">
            0
          </text>
          {[0, 0.5, 1].map((fr, i) => (
            <text
              key={i}
              x={padL + fr * plotW}
              y={H - 7}
              textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'}
              fill={chart.tick}
              fontSize={9.5}
              fontFamily="monospace"
            >
              {(fr * maxT).toFixed(0)} μs
            </text>
          ))}
        </svg>
      </div>
    );
  };

  // Panel C: Noise PSD (Before vs After De-emphasis, Simulated & Theoretical)
  const renderNoisePsdChart = () => {
    const W = 580;
    const H = compactMobileMode ? 195 : 225;
    const padL = 56;
    const padR = 14;
    const padT = 18;
    const padB = 28;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const pts = result.noisePsdCurves;
    const maxF = result.config.basebandBwHz;

    let yMax = 1e-12;
    for (const p of pts) {
      yMax = Math.max(
        yMax,
        p.simBeforeWPerHz,
        p.simAfterWPerHz,
        p.theoryBeforeWPerHz,
        p.theoryAfterWPerHz
      );
    }
    yMax *= 1.14;

    const toX = (f: number) => padL + (f / Math.max(1, maxF)) * plotW;
    const toY = (v: number) => padT + (1 - v / Math.max(1e-18, yMax)) * plotH;

    const pathFor = (pick: (p: (typeof pts)[number]) => number) =>
      pts
        .map(
          (p, i) =>
            `${i === 0 ? 'M' : 'L'} ${toX(p.freqHz).toFixed(1)} ${toY(pick(p)).toFixed(1)}`
        )
        .join(' ');

    const f1X = toX(result.cutoffFreqHz);

    return (
      <div className="ml-panel rounded-xl border p-3.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs sm:text-sm font-semibold text-[var(--ml-text-primary)]">
            Demodulator Output Noise PSD: Simulated vs. Theoretical (f² vs. f²/[1+(2πfτ)²])
          </h4>
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--ml-text-muted)]">
            <span className="inline-flex items-center gap-1">
              <span className="h-0.5 w-3.5" style={{ background: chart.traceFourier }} />
              Sim Before
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-0.5 w-3.5" style={{ background: chart.traceFourier, borderBottom: `2px dashed ${chart.traceFourier}` }} />
              Theory ∝ f²
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-0.5 w-3.5" style={{ background: chart.tracePrimary }} />
              Sim After
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-0.5 w-3.5" style={{ background: chart.tracePrimary, borderBottom: `2px dashed ${chart.tracePrimary}` }} />
              Theory De-emp
            </span>
          </div>
        </div>

        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full rounded-lg border border-[var(--ml-border-subtle)]"
          style={{ background: chart.plotBg }}
        >
          {[0.25, 0.5, 0.75].map((fr) => (
            <line
              key={fr}
              x1={padL}
              y1={padT + fr * plotH}
              x2={padL + plotW}
              y2={padT + fr * plotH}
              stroke={chart.grid}
              strokeDasharray="3 3"
            />
          ))}
          {result.cutoffFreqHz <= maxF && (
            <g>
              <line
                x1={f1X}
                y1={padT}
                x2={f1X}
                y2={padT + plotH}
                stroke={chart.carrierMarker}
                strokeDasharray="4 3"
              />
              <text
                x={f1X + 4}
                y={padT + 12}
                fill={chart.carrierMarker}
                fontSize={9.5}
                fontFamily="monospace"
                fontWeight={600}
              >
                f₁={(result.cutoffFreqHz / 1000).toFixed(2)} kHz
              </text>
            </g>
          )}
          <path
            d={pathFor((p) => p.theoryBeforeWPerHz)}
            fill="none"
            stroke={chart.traceFourier}
            strokeWidth={1.6}
            strokeDasharray="5 3"
            opacity={0.8}
          />
          <path
            d={pathFor((p) => p.simBeforeWPerHz)}
            fill="none"
            stroke={chart.traceFourier}
            strokeWidth={2}
          />
          <path
            d={pathFor((p) => p.theoryAfterWPerHz)}
            fill="none"
            stroke={chart.tracePrimary}
            strokeWidth={1.6}
            strokeDasharray="5 3"
            opacity={0.85}
          />
          <path
            d={pathFor((p) => p.simAfterWPerHz)}
            fill="none"
            stroke={chart.tracePrimary}
            strokeWidth={2}
          />
          <text
            x={padL - 5}
            y={padT + 9}
            textAnchor="end"
            fill={chart.tick}
            fontSize={9}
            fontFamily="monospace"
          >
            {yMax.toExponential(1)}
          </text>
          <text
            x={padL - 5}
            y={padT + plotH}
            textAnchor="end"
            fill={chart.tick}
            fontSize={9}
            fontFamily="monospace"
          >
            0 W/Hz
          </text>
          {[0, 0.25, 0.5, 0.75, 1].map((fr, i) => (
            <text
              key={i}
              x={padL + fr * plotW}
              y={H - 7}
              textAnchor={i === 0 ? 'start' : i === 4 ? 'end' : 'middle'}
              fill={chart.tick}
              fontSize={9.5}
              fontFamily="monospace"
            >
              {((fr * maxF) / 1000).toFixed(1)} kHz
            </text>
          ))}
        </svg>
      </div>
    );
  };

  // Panel C: Grouped SNR Bar Chart (Case A, B, C)
  const renderSnrBarChart = () => {
    const W = 540;
    const H = compactMobileMode ? 195 : 225;
    const padL = 46;
    const padR = 16;
    const padT = 22;
    const padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const vals = result.cases.flatMap((c) => [c.preDetectionSnrDb, c.postDetectionSnrDb]);
    const minVal = Math.min(0, Math.floor(Math.min(...vals) / 5) * 5);
    const maxVal = Math.max(30, Math.ceil(Math.max(...vals) / 5) * 5 + 5);
    const toY = (db: number) =>
      padT + ((maxVal - db) / Math.max(1, maxVal - minVal)) * plotH;
    const zeroY = toY(0);
    const groupW = plotW / 3;
    const barW = Math.min(28, (groupW - 24) / 2);

    const ticks: number[] = [];
    for (let db = Math.ceil(minVal / 10) * 10; db <= maxVal; db += 10) {
      ticks.push(db);
    }

    return (
      <div className="ml-panel rounded-xl border p-3.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs sm:text-sm font-semibold text-[var(--ml-text-primary)]">
            Pre-Detection vs. Post-Detection SNR Across Cases A, B, C (dB)
          </h4>
          <div className="flex items-center gap-3 text-[11px] text-[var(--ml-text-muted)]">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-xs" style={{ background: chart.traceSecondary }} />
              Pre-Det SNR
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-xs" style={{ background: chart.tracePrimary }} />
              Post-Det SNR
            </span>
          </div>
        </div>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full rounded-lg border border-[var(--ml-border-subtle)]"
          style={{ background: chart.plotBg }}
        >
          {ticks.map((db) => (
            <g key={db}>
              <line
                x1={padL}
                y1={toY(db)}
                x2={padL + plotW}
                y2={toY(db)}
                stroke={db === 0 ? chart.axis : chart.grid}
                strokeDasharray={db === 0 ? undefined : '3 3'}
              />
              <text
                x={padL - 5}
                y={toY(db) + 3}
                textAnchor="end"
                fill={chart.tick}
                fontSize={10}
                fontFamily="monospace"
              >
                {db}
              </text>
            </g>
          ))}
          {result.cases.map((c, idx) => {
            const cx = padL + (idx + 0.5) * groupW;
            const bPreY = Math.min(zeroY, toY(c.preDetectionSnrDb));
            const bPreH = Math.max(2, Math.abs(toY(c.preDetectionSnrDb) - zeroY));
            const bPostY = Math.min(zeroY, toY(c.postDetectionSnrDb));
            const bPostH = Math.max(2, Math.abs(toY(c.postDetectionSnrDb) - zeroY));
            return (
              <g key={c.caseId}>
                <rect
                  x={cx - barW - 3}
                  y={bPreY}
                  width={barW}
                  height={bPreH}
                  rx={2}
                  fill={chart.traceSecondary}
                />
                <text
                  x={cx - barW / 2 - 3}
                  y={bPreY - 4}
                  textAnchor="middle"
                  fill={chart.tick}
                  fontSize={9}
                  fontFamily="monospace"
                >
                  {c.preDetectionSnrDb.toFixed(1)}
                </text>
                <rect
                  x={cx + 3}
                  y={bPostY}
                  width={barW}
                  height={bPostH}
                  rx={2}
                  fill={caseColors[c.caseId]}
                />
                <text
                  x={cx + barW / 2 + 3}
                  y={bPostY - 4}
                  textAnchor="middle"
                  fill={chart.textPrimary}
                  fontSize={9.5}
                  fontWeight={700}
                  fontFamily="monospace"
                >
                  {c.postDetectionSnrDb.toFixed(1)}
                </text>
                <text
                  x={cx}
                  y={H - 10}
                  textAnchor="middle"
                  fill={chart.textPrimary}
                  fontSize={11}
                  fontWeight={600}
                >
                  Case {c.caseId}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    );
  };

  // Build dynamic visible series for Case A / B / C plots
  const recoveredTimeSeries = [
    {
      id: 'ref',
      label: 'Original Target m(t)',
      data: result.messageBasebandRef,
      color: caseColors.ref,
      dashed: true,
      opacity: 0.65,
      strokeWidth: 1.5,
    },
    ...(focusCase === 'all' || focusCase === 'A'
      ? [
          {
            id: 'A',
            label: 'Case A (No Pre / No De)',
            data: result.recoveredA,
            color: caseColors.A,
            opacity: focusCase === 'all' ? 0.85 : 1,
            strokeWidth: focusCase === 'A' ? 2.2 : 1.6,
          },
        ]
      : []),
    ...(focusCase === 'all' || focusCase === 'B'
      ? [
          {
            id: 'B',
            label: 'Case B (De-emphasis Only)',
            data: result.recoveredB,
            color: caseColors.B,
            opacity: focusCase === 'all' ? 0.9 : 1,
            strokeWidth: focusCase === 'B' ? 2.2 : 1.7,
          },
        ]
      : []),
    ...(focusCase === 'all' || focusCase === 'C'
      ? [
          {
            id: 'C',
            label: 'Case C (Matched Pre + De)',
            data: result.recoveredC,
            color: caseColors.C,
            opacity: 1,
            strokeWidth: 2.1,
          },
        ]
      : []),
  ];

  const recoveredSpecSeries = [
    ...(focusCase === 'all' || focusCase === 'A'
      ? [
          {
            id: 'A',
            label: 'Case A Spectrum',
            freqs: result.spectra.recoveredA.singleSidedFreqs,
            vals: result.spectra.recoveredA.singleSidedMagV,
            color: caseColors.A,
          },
        ]
      : []),
    ...(focusCase === 'all' || focusCase === 'B'
      ? [
          {
            id: 'B',
            label: 'Case B Spectrum',
            freqs: result.spectra.recoveredB.singleSidedFreqs,
            vals: result.spectra.recoveredB.singleSidedMagV,
            color: caseColors.B,
          },
        ]
      : []),
    ...(focusCase === 'all' || focusCase === 'C'
      ? [
          {
            id: 'C',
            label: 'Case C Spectrum',
            freqs: result.spectra.recoveredC.singleSidedFreqs,
            vals: result.spectra.recoveredC.singleSidedMagV,
            color: caseColors.C,
          },
        ]
      : []),
  ];

  const activeTimeMs =
    activeGlobalIdx !== null ? result.timeSec[activeGlobalIdx] * 1000 : null;

  const playbackReadout =
    activeGlobalIdx !== null && activeTimeMs !== null
      ? `t=${activeTimeMs.toFixed(2)} ms · m=${result.messageOriginal[activeGlobalIdx].toFixed(2)}V · m_pe=${result.messagePreEmphasized[activeGlobalIdx].toFixed(2)}V · Out_A=${result.recoveredA[activeGlobalIdx].toFixed(2)}V · Out_C=${result.recoveredC[activeGlobalIdx].toFixed(2)}V`
      : `τ=${result.tauUs.toFixed(0)} μs (f₁=${(result.cutoffFreqHz / 1000).toFixed(2)} kHz) · ΔSNR=${result.deltaSnrCMinusADb >= 0 ? '+' : ''}${result.deltaSnrCMinusADb.toFixed(1)} dB`;

  const msgSpecMaxHz = Math.max(16_000, Math.round(result.config.basebandBwHz * 1.35));
  const rfSpanHalfHz = Math.max(
    45_000,
    Math.ceil((Math.max(result.carsonBwOriginalHz, result.carsonBwPreEmphasizedHz) * 0.85) / 10_000) * 10_000
  );

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Parallel Transmitter Architecture Overview */}
      <div className="grid gap-3 md:grid-cols-2">
        <div className="ml-panel rounded-xl border p-3.5 space-y-1">
          <div className="flex items-center gap-2 text-xs font-mono font-semibold text-amber-700 dark:text-amber-300">
            <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: caseColors.A }} />
            Original Message FM · s₁(t) (No Pre-Emphasis)
          </div>
          <p className="text-xs sm:text-sm text-[var(--ml-text-body)]">
            m(t) → FM Modulator → s₁(t) → AWGN Channel n(t) → FM Demodulator → LPF → m̂_A(t)
          </p>
        </div>
        <div className="ml-panel rounded-xl border p-3.5 space-y-1">
          <div className="flex items-center gap-2 text-xs font-mono font-semibold text-[var(--ml-accent-text)]">
            <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: caseColors.C }} />
            Pre-Emphasized Message FM · s₂(t) (With H_pe &amp; H_de)
          </div>
          <p className="text-xs sm:text-sm text-[var(--ml-text-body)]">
            m(t) → H_pe(f) → m_p(t) → FM Modulator → s₂(t) → AWGN n(t) → FM Demod → H_de(f) → m̂_C(t)
          </p>
        </div>
      </div>

      {/* Parameter Control Deck */}
      <div className="ml-panel rounded-xl border p-3.5 sm:p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="ml-segmented" role="tablist" aria-label="FM pre-emphasis control categories">
            {(
              [
                { id: 'msg-pe', label: '1. Message & Pre-Emphasis' },
                { id: 'fm-ch', label: '2. FM & AWGN Channel' },
                { id: 'de-rx', label: '3. De-Emphasis & Receiver' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={controlsTab === tab.id}
                data-active={controlsTab === tab.id}
                onClick={() => setControlsTab(tab.id)}
                className="ml-segmented-tab !min-h-[38px] !px-3 !text-xs sm:!text-sm"
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs text-[var(--ml-text-muted)]">
              τ = {result.tauUs.toFixed(0)} μs · f₁ = {(result.cutoffFreqHz / 1000).toFixed(2)} kHz · Pre-emphasis {config.preEmphasisEnabled ? 'ON' : 'OFF'}
            </span>
            <button
              type="button"
              onClick={() => updateConfig((c) => ({ ...c, seed: ((c.seed * 1103515245 + 12345) >>> 0) % 99991 + 100 }))}
              className="ml-btn-secondary !min-h-[34px] !px-2.5 !text-xs"
            >
              New Noise Seed ({config.seed})
            </button>
            <button
              type="button"
              onClick={resetDefaults}
              className="ml-btn-secondary !min-h-[34px] !px-2.5 !text-xs"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {controlsTab === 'msg-pe' && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="prede-waveform-select"
                  className="block text-xs sm:text-sm font-medium text-[var(--ml-text-secondary)]"
                >
                  Message Waveform Type
                </label>
                <select
                  id="prede-waveform-select"
                  value={config.waveform}
                  onChange={(e) =>
                    updateConfig((c) => ({
                      ...c,
                      waveform: e.target.value as Ch4WaveformType,
                    }))
                  }
                  className="ml-select mt-1.5 w-full"
                >
                  {WAVEFORM_OPTIONS.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.label}
                    </option>
                  ))}
                </select>
              </div>

              <ParameterSlider
                label="Message Amplitude (Aₘ)"
                value={config.messageAmplitude}
                min={0.3}
                max={1.8}
                step={0.1}
                defaultValue={1.0}
                unit="V"
                precision={1}
                onChange={(v) => updateConfig((c) => ({ ...c, messageAmplitude: v }))}
              />
            </div>

            <div className="space-y-3">
              <ParameterSlider
                label="Message Frequency (fₘ)"
                value={config.messageFreqHz / 1000}
                min={0.5}
                max={12.0}
                step={0.5}
                defaultValue={5.0}
                unit="kHz"
                precision={1}
                hint="Compare fₘ < f₁ vs. fₘ > f₁ to see pre-emphasis boost and Case B distortion."
                onChange={(v) =>
                  updateConfig((c) => ({ ...c, messageFreqHz: Math.round(v * 1000) }))
                }
              />
              <ParameterSlider
                label="Message DC Offset"
                value={config.dcOffset}
                min={-0.6}
                max={0.6}
                step={0.1}
                defaultValue={0}
                unit="V"
                precision={1}
                onChange={(v) => updateConfig((c) => ({ ...c, dcOffset: v }))}
              />
              {(config.waveform === 'square' || config.waveform === 'pulse') && (
                <ParameterSlider
                  label="Duty Cycle"
                  value={config.dutyCycle * 100}
                  min={15}
                  max={85}
                  step={5}
                  defaultValue={50}
                  unit="%"
                  precision={0}
                  onChange={(v) => updateConfig((c) => ({ ...c, dutyCycle: v / 100 }))}
                />
              )}
            </div>

            <div className="space-y-3">
              <div>
                <div className="text-xs sm:text-sm font-medium text-[var(--ml-text-secondary)]">
                  Pre-Emphasis Filter H_pe(f)
                </div>
                <div className="ml-segmented mt-1.5 !grid grid-cols-2 w-full">
                  <button
                    type="button"
                    aria-pressed={config.preEmphasisEnabled}
                    data-active={config.preEmphasisEnabled}
                    onClick={() => updateConfig((c) => ({ ...c, preEmphasisEnabled: true }))}
                    className="ml-segmented-tab !min-h-[38px] !text-xs"
                  >
                    Enabled H_pe(f)
                  </button>
                  <button
                    type="button"
                    aria-pressed={!config.preEmphasisEnabled}
                    data-active={!config.preEmphasisEnabled}
                    onClick={() => updateConfig((c) => ({ ...c, preEmphasisEnabled: false }))}
                    className="ml-segmented-tab !min-h-[38px] !text-xs"
                  >
                    Disabled (Bypass)
                  </button>
                </div>
              </div>

              <div>
                <div className="text-xs sm:text-sm font-medium text-[var(--ml-text-secondary)]">
                  Matched Time Constant (τ)
                </div>
                <div className="ml-segmented mt-1.5 !grid grid-cols-3 w-full">
                  {(
                    [
                      { id: '50us', label: '50 μs (EU)' },
                      { id: '75us', label: '75 μs (NA)' },
                      { id: 'custom', label: 'Custom' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={config.tauPreset === opt.id}
                      data-active={config.tauPreset === opt.id}
                      onClick={() =>
                        updateConfig((c) => ({
                          ...c,
                          tauPreset: opt.id as TauPresetMode,
                        }))
                      }
                      className="ml-segmented-tab !min-h-[38px] !px-1.5 !text-xs"
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {config.tauPreset === 'custom' && (
                <ParameterSlider
                  label="Custom Time Constant (τ)"
                  value={config.customTauUs}
                  min={10}
                  max={200}
                  step={5}
                  defaultValue={75}
                  unit="μs"
                  precision={0}
                  onChange={(v) => updateConfig((c) => ({ ...c, customTauUs: v }))}
                />
              )}
            </div>
          </div>
        )}

        {controlsTab === 'fm-ch' && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-3">
              <ParameterSlider
                label="Carrier Frequency (f_c)"
                value={config.carrierFreqHz / 1000}
                min={140}
                max={340}
                step={10}
                defaultValue={240}
                unit="kHz"
                precision={0}
                onChange={(v) =>
                  updateConfig((c) => ({ ...c, carrierFreqHz: Math.round(v * 1000) }))
                }
              />
              <ParameterSlider
                label="Carrier Amplitude (A_c)"
                value={config.carrierAmplitude}
                min={0.5}
                max={2.2}
                step={0.1}
                defaultValue={1.0}
                unit="V"
                precision={1}
                onChange={(v) => updateConfig((c) => ({ ...c, carrierAmplitude: v }))}
              />
            </div>

            <div className="space-y-3">
              <ParameterSlider
                label="Nominal Peak Deviation (Δf)"
                value={config.peakFreqDeviationHz / 1000}
                min={6}
                max={42}
                step={1}
                defaultValue={18}
                unit="kHz"
                precision={0}
                hint={`Sensitivity k_f = ${(result.kfHzPerV / 1000).toFixed(1)} kHz/V`}
                onChange={(v) =>
                  updateConfig((c) => ({
                    ...c,
                    peakFreqDeviationHz: Math.round(v * 1000),
                  }))
                }
              />
              <ParameterSlider
                label="Channel Noise PSD (N₀/2)"
                value={config.twoSidedPsdWPerHz * 1e7}
                min={0.2}
                max={4.0}
                step={0.1}
                defaultValue={1.2}
                unit="×10⁻⁷ W/Hz"
                precision={1}
                hint="Higher N₀/2 raises discriminator hiss and approaches threshold."
                onChange={(v) =>
                  updateConfig((c) => ({ ...c, twoSidedPsdWPerHz: v * 1e-7 }))
                }
              />
            </div>

            <div className="space-y-3">
              <div>
                <div className="text-xs sm:text-sm font-medium text-[var(--ml-text-secondary)]">
                  Channel Noise Bandwidth (B_ch)
                </div>
                <div className="ml-segmented mt-1.5 !grid grid-cols-2 w-full">
                  <button
                    type="button"
                    aria-pressed={config.channelBwMode === 'auto'}
                    data-active={config.channelBwMode === 'auto'}
                    onClick={() =>
                      updateConfig((c) => ({
                        ...c,
                        channelBwMode: 'auto' as PreDeChannelBwMode,
                      }))
                    }
                    className="ml-segmented-tab !min-h-[38px] !text-xs"
                  >
                    Auto ({(result.channelNoiseBwHz / 1000).toFixed(0)} kHz)
                  </button>
                  <button
                    type="button"
                    aria-pressed={config.channelBwMode === 'manual'}
                    data-active={config.channelBwMode === 'manual'}
                    onClick={() =>
                      updateConfig((c) => ({
                        ...c,
                        channelBwMode: 'manual' as PreDeChannelBwMode,
                      }))
                    }
                    className="ml-segmented-tab !min-h-[38px] !text-xs"
                  >
                    Manual
                  </button>
                </div>
              </div>

              {config.channelBwMode === 'manual' && (
                <ParameterSlider
                  label="Manual Channel BW (B_ch)"
                  value={config.manualChannelBwHz / 1000}
                  min={30}
                  max={220}
                  step={5}
                  defaultValue={100}
                  unit="kHz"
                  precision={0}
                  onChange={(v) =>
                    updateConfig((c) => ({
                      ...c,
                      manualChannelBwHz: Math.round(v * 1000),
                    }))
                  }
                />
              )}

              <div>
                <label
                  htmlFor="prede-seed-input"
                  className="block text-xs sm:text-sm font-medium text-[var(--ml-text-secondary)]"
                >
                  Reproducible Noise Seed
                </label>
                <input
                  id="prede-seed-input"
                  type="number"
                  value={config.seed}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (Number.isFinite(val)) {
                      updateConfig((c) => ({ ...c, seed: Math.max(1, Math.round(val)) }));
                    }
                  }}
                  className="ml-input mt-1.5 w-full font-mono text-xs"
                />
              </div>
            </div>
          </div>
        )}

        {controlsTab === 'de-rx' && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-3">
              <div>
                <div className="text-xs sm:text-sm font-medium text-[var(--ml-text-secondary)]">
                  Receiver Output Case Focus
                </div>
                <div className="ml-segmented mt-1.5 !grid grid-cols-2 sm:grid-cols-4 w-full">
                  {(
                    [
                      { id: 'all', label: 'All 3' },
                      { id: 'A', label: 'Case A' },
                      { id: 'B', label: 'Case B' },
                      { id: 'C', label: 'Case C' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={focusCase === opt.id}
                      data-active={focusCase === opt.id}
                      onClick={() => setFocusCase(opt.id)}
                      className="ml-segmented-tab !min-h-[38px] !px-2 !text-xs"
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <ParameterSlider
                label="Baseband LPF Cutoff (W_bb)"
                value={config.basebandBwHz / 1000}
                min={8}
                max={24}
                step={1}
                defaultValue={15}
                unit="kHz"
                precision={0}
                hint="Defines output audio measurement bandwidth W."
                onChange={(v) =>
                  updateConfig((c) => ({ ...c, basebandBwHz: Math.round(v * 1000) }))
                }
              />
            </div>

            <div className="space-y-3">
              <div>
                <div className="text-xs sm:text-sm font-medium text-[var(--ml-text-secondary)]">
                  De-Emphasis Time Constant (τ)
                </div>
                <div className="ml-segmented mt-1.5 !grid grid-cols-3 w-full">
                  {(
                    [
                      { id: '50us', label: '50 μs' },
                      { id: '75us', label: '75 μs' },
                      { id: 'custom', label: 'Custom' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={config.tauPreset === opt.id}
                      data-active={config.tauPreset === opt.id}
                      onClick={() =>
                        updateConfig((c) => ({
                          ...c,
                          tauPreset: opt.id as TauPresetMode,
                        }))
                      }
                      className="ml-segmented-tab !min-h-[38px] !text-xs"
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {config.tauPreset === 'custom' && (
                <ParameterSlider
                  label="Custom τ"
                  value={config.customTauUs}
                  min={10}
                  max={200}
                  step={5}
                  defaultValue={75}
                  unit="μs"
                  precision={0}
                  onChange={(v) => updateConfig((c) => ({ ...c, customTauUs: v }))}
                />
              )}
            </div>

            <div className="ml-callout-indigo text-xs sm:text-sm space-y-1">
              <div className="font-semibold text-[var(--ml-indigo-text)]">
                Matched Time Constants
              </div>
              <p className="text-[var(--ml-text-body)]">
                Both pre-emphasis and de-emphasis use τ = {result.tauUs.toFixed(0)} μs (f₁ = {(result.cutoffFreqHz / 1000).toFixed(2)} kHz), ensuring H_pe(f)H_de(f) = 1 for ideal message restoration in Case C.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Playback Bar */}
      <SimulationPlaybackBar
        compact={compactMobileMode}
        mode={playback.mode}
        onModeChange={playback.setMode}
        isPlaying={playback.isPlaying}
        onTogglePlay={playback.togglePlay}
        onRestart={playback.restart}
        onStepBackward={() => playback.stepBackward(6)}
        onStepForward={() => playback.stepForward(6)}
        speed={playback.speed}
        onSpeedChange={playback.setSpeed}
        totalSteps={windowSamples}
        currentStep={playback.cursorIndex}
        onSeekStep={playback.scrubToIndex}
        seekLabel="Timeline sample position"
        progressPct={
          windowSamples > 1 ? (playback.cursorIndex / (windowSamples - 1)) * 100 : 0
        }
        stageLabel="Original Message FM (s₁) vs. Pre-Emphasized Message FM (s₂)"
        readoutText={playbackReadout}
      />

      {/* Key Top-Line Summary Tiles */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="ml-panel rounded-xl border p-3">
          <div className="text-xs text-[var(--ml-text-muted)]">Cutoff Frequency f₁</div>
          <div className="mt-0.5 font-mono text-base sm:text-lg font-bold text-[var(--ml-text-primary)] tabular-nums">
            {(result.cutoffFreqHz / 1000).toFixed(2)} kHz
          </div>
          <div className="text-[11px] text-[var(--ml-text-muted)]">
            τ = {result.tauUs.toFixed(0)} μs
          </div>
        </div>

        <div className="ml-panel rounded-xl border p-3">
          <div className="text-xs text-[var(--ml-text-muted)]">Peak Dev (s₁ vs. s₂)</div>
          <div className="mt-0.5 font-mono text-base sm:text-lg font-bold text-[var(--ml-text-primary)] tabular-nums">
            {(result.peakDevOriginalHz / 1000).toFixed(1)} vs. {(result.peakDevPreEmphasizedHz / 1000).toFixed(1)} kHz
          </div>
          <div className="text-[11px] text-[var(--ml-text-muted)]">
            Carson BW: {(result.carsonBwOriginalHz / 1000).toFixed(0)} vs. {(result.carsonBwPreEmphasizedHz / 1000).toFixed(0)} kHz
          </div>
        </div>

        <div className="ml-panel rounded-xl border p-3">
          <div className="text-xs text-[var(--ml-text-muted)]">Case B Distortion vs. m(t)</div>
          <div className="mt-0.5 font-mono text-base sm:text-lg font-bold text-amber-700 dark:text-amber-300 tabular-nums">
            {caseB.messageDistortionPct.toFixed(1)}%
          </div>
          <div className="text-[11px] text-[var(--ml-text-muted)]">
            Case C distortion: {caseC.messageDistortionPct.toFixed(1)}%
          </div>
        </div>

        <div className="ml-panel rounded-xl border p-3">
          <div className="text-xs text-[var(--ml-text-muted)]">Net Output Improvement ΔSNR</div>
          <div className="mt-0.5 font-mono text-base sm:text-lg font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
            {result.deltaSnrCMinusADb >= 0 ? '+' : ''}
            {result.deltaSnrCMinusADb.toFixed(2)} dB
          </div>
          <div className="text-[11px] text-[var(--ml-text-muted)]">
            Theory D_de: +{result.theoreticalDeEmphasisGainDb.toFixed(2)} dB
          </div>
        </div>
      </div>

      {/* PANEL A — FM Modulation Comparison */}
      <section className="ml-card rounded-2xl border p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ml-border-subtle)] pb-3">
          <div>
            <div className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--ml-accent-text)]">
              Panel A · FM Modulation Comparison
            </div>
            <h3 className="ml-h3 mt-0.5">
              Message Boosting, Transmitted FM Waveforms &amp; Occupied Bandwidth
            </h3>
          </div>
          <div className="ml-segmented">
            <button
              type="button"
              data-active={rfSpecScale === 'db'}
              onClick={() => setRfSpecScale('db')}
              className="ml-segmented-tab !min-h-[34px] !px-2.5 !text-xs"
            >
              RF dB
            </button>
            <button
              type="button"
              data-active={rfSpecScale === 'linear'}
              onClick={() => setRfSpecScale('linear')}
              className="ml-segmented-tab !min-h-[34px] !px-2.5 !text-xs"
            >
              RF Linear
            </button>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          {renderTimeOverlayChart(
            'Time Domain: Original m(t) vs. Pre-Emphasized m_p(t)',
            [
              {
                id: 'm-orig',
                label: 'Original m(t)',
                data: result.messageOriginal,
                color: caseColors.A,
              },
              {
                id: 'm-pe',
                label: config.preEmphasisEnabled
                  ? 'Pre-emphasized m_p(t)'
                  : 'Pre-emphasis Bypassed',
                data: result.messagePreEmphasized,
                color: caseColors.C,
                dashed: !config.preEmphasisEnabled,
              },
            ],
            windowSamples,
            'V'
          )}

          {renderSpectrumOverlay(
            'Message Spectrum: |M(f)| vs. |M_p(f)|',
            [
              {
                id: 'spec-orig',
                label: '|M(f)| Original',
                freqs: result.spectra.messageOriginal.singleSidedFreqs,
                vals: result.spectra.messageOriginal.singleSidedMagV,
                color: caseColors.A,
              },
              {
                id: 'spec-pe',
                label: '|M_p(f)| Pre-emphasized',
                freqs: result.spectra.messagePreEmphasized.singleSidedFreqs,
                vals: result.spectra.messagePreEmphasized.singleSidedMagV,
                color: caseColors.C,
              },
            ],
            0,
            msgSpecMaxHz,
            'linear',
            'V',
            result.cutoffFreqHz,
            'f₁'
          )}
        </div>

        {/* Synchronized Interactive-Zoom Message & Transmitted FM Waveform Comparison */}
        {(() => {
          const W = 860;
          const HTrack = compactMobileMode ? 128 : 146;
          const padL = 54;
          const padR = 16;
          const padT = 14;
          const padB = 22;
          const plotW = W - padL - padR;
          const plotH = HTrack - padT - padB;

          const startMs = result.timeSec[zoomStartIdx] * 1000;
          const endMs = result.timeSec[zoomStartIdx + zoomSamples - 1] * 1000;
          const stride = Math.max(1, Math.floor(zoomSamples / 360));
          const toX = (localIdx: number) =>
            padL + (localIdx / Math.max(1, zoomSamples - 1)) * plotW;

          const buildWaveformPath = (arr: number[], yMaxVal: number) => {
            const toY = (v: number) =>
              padT + ((yMaxVal - v) / Math.max(1e-6, 2 * yMaxVal)) * plotH;
            const pts: Array<{ x: number; y: number }> = [];
            for (let i = 0; i < zoomSamples; i += stride) {
              pts.push({ x: toX(i), y: toY(arr[zoomStartIdx + i]) });
            }
            if ((zoomSamples - 1) % stride !== 0) {
              pts.push({
                x: toX(zoomSamples - 1),
                y: toY(arr[zoomStartIdx + zoomSamples - 1]),
              });
            }
            return stride === 1
              ? buildSmoothZoomPath(pts)
              : pts
                  .map(
                    (pt, idx) =>
                      `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`
                  )
                  .join(' ');
          };

          let msgPeak = 0.25;
          for (let i = 0; i < zoomSamples; i++) {
            msgPeak = Math.max(
              msgPeak,
              Math.abs(result.messageOriginal[zoomStartIdx + i]),
              Math.abs(result.messagePreEmphasized[zoomStartIdx + i])
            );
          }
          msgPeak *= 1.15;

          const fmPeak = Math.max(0.25, config.carrierAmplitude) * 1.15;
          const msgOrigPath = buildWaveformPath(result.messageOriginal, msgPeak);
          const msgPePath = buildWaveformPath(result.messagePreEmphasized, msgPeak);
          const fmOrigPath = buildWaveformPath(result.fmOriginalSignal, fmPeak);
          const fmPePath = buildWaveformPath(result.fmPreEmphasizedSignal, fmPeak);

          const renderTrack = (
            trackTitle: string,
            yLabelMax: string,
            legendItems: Array<{ label: string; color: string; dashed?: boolean }>,
            paths: Array<{ id: string; d: string; color: string; dashed?: boolean; opacity?: number }>
          ) => (
            <div className="space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[var(--ml-text-primary)]">{trackTitle}</span>
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--ml-text-muted)]">
                  {legendItems.map((item) => (
                    <span key={item.label} className="inline-flex items-center gap-1.5">
                      <span
                        className="inline-block h-0.5 w-3.5"
                        style={{
                          background: item.dashed ? 'transparent' : item.color,
                          borderBottom: item.dashed ? `2px dashed ${item.color}` : undefined,
                        }}
                      />
                      {item.label}
                    </span>
                  ))}
                </div>
              </div>
              <svg
                viewBox={`0 0 ${W} ${HTrack}`}
                className="w-full rounded-lg border border-[var(--ml-border-subtle)]"
                style={{ background: chart.plotBg }}
              >
                {[0.25, 0.5, 0.75].map((frac) => (
                  <line
                    key={frac}
                    x1={padL}
                    y1={padT + frac * plotH}
                    x2={padL + plotW}
                    y2={padT + frac * plotH}
                    stroke={frac === 0.5 ? chart.axis : chart.grid}
                    strokeDasharray={frac === 0.5 ? undefined : '3 3'}
                  />
                ))}
                {paths.map((p) => (
                  <path
                    key={p.id}
                    d={p.d}
                    fill="none"
                    stroke={p.color}
                    strokeWidth={1.7}
                    strokeDasharray={p.dashed ? '5 3' : undefined}
                    opacity={p.opacity ?? 1}
                  />
                ))}
                <text
                  x={padL - 5}
                  y={padT + 9}
                  textAnchor="end"
                  fill={chart.tick}
                  fontSize={9.5}
                  fontFamily="monospace"
                >
                  +{yLabelMax}
                </text>
                <text
                  x={padL - 5}
                  y={padT + plotH}
                  textAnchor="end"
                  fill={chart.tick}
                  fontSize={9.5}
                  fontFamily="monospace"
                >
                  −{yLabelMax}
                </text>
                <text
                  x={padL}
                  y={HTrack - 5}
                  textAnchor="start"
                  fill={chart.tick}
                  fontSize={9.5}
                  fontFamily="monospace"
                >
                  {startMs.toFixed(3)} ms
                </text>
                <text
                  x={padL + plotW / 2}
                  y={HTrack - 5}
                  textAnchor="middle"
                  fill={chart.tick}
                  fontSize={9.5}
                  fontFamily="monospace"
                >
                  Δt = {zoomDurationUs} μs ({zoomSamples} samples @ {(result.sampleRateHz / 1000).toFixed(0)} kHz)
                </text>
                <text
                  x={padL + plotW}
                  y={HTrack - 5}
                  textAnchor="end"
                  fill={chart.tick}
                  fontSize={9.5}
                  fontFamily="monospace"
                >
                  {endMs.toFixed(3)} ms
                </text>
              </svg>
            </div>
          );

          return (
            <div className="ml-panel rounded-xl border p-3.5 sm:p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--ml-border-subtle)] pb-2.5">
                <div>
                  <h4 className="text-xs sm:text-sm font-bold text-[var(--ml-text-primary)]">
                    Synchronized Message &amp; Transmitted FM Waveforms (Identical Time Axis, f_c, A_c, k_f)
                  </h4>
                  <p className="text-xs text-[var(--ml-text-muted)]">
                    Inspect how boosted m_p(t) compresses and stretches carrier cycle spacing in s₂(t) compared to s₁(t).
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="ml-segmented" aria-label="Time zoom window">
                    {ZOOM_PRESETS_US.map((us) => (
                      <button
                        key={us}
                        type="button"
                        data-active={zoomDurationUs === us}
                        onClick={() => setZoomDurationUs(us)}
                        className="ml-segmented-tab !min-h-[32px] !px-2.5 !text-xs"
                      >
                        {us} μs
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    aria-pressed={overlayFmWaveforms}
                    data-active={overlayFmWaveforms}
                    onClick={() => setOverlayFmWaveforms((v) => !v)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      overlayFmWaveforms
                        ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)] font-semibold'
                        : 'border-[var(--ml-border)] bg-[var(--ml-bg-surface)] text-[var(--ml-text-secondary)]'
                    }`}
                  >
                    {overlayFmWaveforms ? 'Split s₁ & s₂ Tracks' : 'Overlay s₁ & s₂'}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="font-medium text-[var(--ml-text-secondary)]">
                  Time Window Pan:
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={zoomPanPct}
                  aria-label="Synchronized waveform time window position"
                  onChange={(e) => setZoomPanPct(Number(e.target.value))}
                  className="h-2 flex-1 min-w-[160px] cursor-pointer accent-[var(--ml-accent)]"
                />
                <span className="font-mono text-[11px] text-[var(--ml-text-muted)] tabular-nums">
                  {startMs.toFixed(3)} – {endMs.toFixed(3)} ms
                </span>
              </div>

              <div className="space-y-3">
                {renderTrack(
                  '1. Message m(t) & Pre-Emphasized Message m_p(t)',
                  `${msgPeak.toFixed(2)} V`,
                  [
                    { label: 'Original m(t)', color: caseColors.A },
                    {
                      label: config.preEmphasisEnabled ? 'Pre-emphasized m_p(t)' : 'm_p(t) (Bypassed)',
                      color: caseColors.C,
                      dashed: !config.preEmphasisEnabled,
                    },
                  ],
                  [
                    { id: 'zoom-m', d: msgOrigPath, color: caseColors.A },
                    {
                      id: 'zoom-mp',
                      d: msgPePath,
                      color: caseColors.C,
                      dashed: !config.preEmphasisEnabled,
                    },
                  ]
                )}

                {overlayFmWaveforms ? (
                  renderTrack(
                    '2. Original Message FM s₁(t) & Pre-Emphasized Message FM s₂(t) (Overlaid)',
                    `${fmPeak.toFixed(2)} V`,
                    [
                      { label: 'Original Message FM s₁(t)', color: caseColors.A },
                      { label: 'Pre-Emphasized Message FM s₂(t)', color: caseColors.C },
                    ],
                    [
                      { id: 'zoom-s1-ov', d: fmOrigPath, color: caseColors.A, opacity: 0.85 },
                      { id: 'zoom-s2-ov', d: fmPePath, color: caseColors.C, opacity: 0.9 },
                    ]
                  )
                ) : (
                  <>
                    {renderTrack(
                      '2. Original Message FM · s₁(t) = A_c cos[2π f_c t + 2π k_f ∫ m(τ) dτ]',
                      `${fmPeak.toFixed(2)} V`,
                      [{ label: `s₁(t) (Δf = ${(result.peakDevOriginalHz / 1000).toFixed(1)} kHz)`, color: caseColors.A }],
                      [{ id: 'zoom-s1', d: fmOrigPath, color: caseColors.A }]
                    )}
                    {renderTrack(
                      '3. Pre-Emphasized Message FM · s₂(t) = A_c cos[2π f_c t + 2π k_f ∫ m_p(τ) dτ]',
                      `${fmPeak.toFixed(2)} V`,
                      [{ label: `s₂(t) (Δf = ${(result.peakDevPreEmphasizedHz / 1000).toFixed(1)} kHz)`, color: caseColors.C }],
                      [{ id: 'zoom-s2', d: fmPePath, color: caseColors.C }]
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })()}

        {renderSpectrumOverlay(
          'FM RF Spectrum Comparison: Original Message FM vs. Pre-Emphasized Message FM',
          [
            {
              id: 'rf-orig',
              label: `Original FM s₁ (BW99=${(result.occupiedBw99OriginalHz / 1000).toFixed(1)} kHz)`,
              freqs: result.spectra.fmOriginal.singleSidedFreqs,
              vals: result.spectra.fmOriginal.singleSidedMagV,
              color: caseColors.A,
            },
            {
              id: 'rf-pe',
              label: `Pre-Emphasized FM s₂ (BW99=${(result.occupiedBw99PreEmphasizedHz / 1000).toFixed(1)} kHz)`,
              freqs: result.spectra.fmPreEmphasized.singleSidedFreqs,
              vals: result.spectra.fmPreEmphasized.singleSidedMagV,
              color: caseColors.C,
            },
          ],
          Math.max(0, config.carrierFreqHz - rfSpanHalfHz),
          Math.min(result.sampleRateHz / 2, config.carrierFreqHz + rfSpanHalfHz),
          rfSpecScale,
          rfSpecScale === 'db' ? 'dBV' : 'V',
          config.carrierFreqHz,
          'f_c'
        )}

        <div className="ml-callout-accent text-xs sm:text-sm">
          <span className="font-semibold text-[var(--ml-accent-text)]">Bandwidth Insight:</span>{' '}
          {config.preEmphasisEnabled ? (
            <>
              Pre-emphasis amplifies message components above f₁ = {(result.cutoffFreqHz / 1000).toFixed(2)} kHz, raising Pre-Emphasized Message FM (s₂) peak frequency deviation from {(result.peakDevOriginalHz / 1000).toFixed(1)} kHz to {(result.peakDevPreEmphasizedHz / 1000).toFixed(1)} kHz and expanding 99%-power occupied RF bandwidth from {(result.occupiedBw99OriginalHz / 1000).toFixed(1)} kHz to {(result.occupiedBw99PreEmphasizedHz / 1000).toFixed(1)} kHz.
            </>
          ) : (
            <>
              Pre-emphasis is currently disabled, so Pre-Emphasized Message FM (s₂) receives the unmodified message m(t) and occupies the exact same {(result.occupiedBw99OriginalHz / 1000).toFixed(1)} kHz RF bandwidth as Original Message FM (s₁).
            </>
          )}
        </div>
      </section>

      {/* PANEL B — Pre-Emphasis & De-Emphasis Filter Analysis */}
      <section className="ml-card rounded-2xl border p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ml-border-subtle)] pb-3">
          <div>
            <div className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--ml-accent-text)]">
              Panel B · Filter Analysis
            </div>
            <h3 className="ml-h3 mt-0.5">
              First-Order Pre-Emphasis, De-Emphasis, Impulse Response &amp; Complementary Unity Product
            </h3>
          </div>

          <div className="ml-segmented">
            <button
              type="button"
              data-active={filterScaleMode === 'db'}
              onClick={() => setFilterScaleMode('db')}
              className="ml-segmented-tab !min-h-[34px] !px-2.5 !text-xs"
            >
              Magnitude (dB)
            </button>
            <button
              type="button"
              data-active={filterScaleMode === 'linear'}
              onClick={() => setFilterScaleMode('linear')}
              className="ml-segmented-tab !min-h-[34px] !px-2.5 !text-xs"
            >
              Magnitude (Linear)
            </button>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-3 text-xs sm:text-sm">
          <div className="ml-panel rounded-xl border p-3 overflow-x-auto">
            <div className="font-semibold text-[var(--ml-text-primary)] mb-1">
              Pre-Emphasis Transfer Function
            </div>
            <MathFormula latex="H_{pe}(f) = 1 + j2\pi f\tau" />
          </div>
          <div className="ml-panel rounded-xl border p-3 overflow-x-auto">
            <div className="font-semibold text-[var(--ml-text-primary)] mb-1">
              De-Emphasis Transfer Function
            </div>
            <MathFormula latex="H_{de}(f) = \frac{1}{1 + j2\pi f\tau}, \quad f_1 = \frac{1}{2\pi\tau}" />
          </div>
          <div className="ml-panel rounded-xl border p-3 overflow-x-auto">
            <div className="font-semibold text-[var(--ml-text-primary)] mb-1">
              Complementary Identity
            </div>
            <MathFormula latex="H_{pe}(f)\,H_{de}(f) = 1 \;\;(0\text{ dB}, \; 0^\circ)" />
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          {renderFilterMagnitudeSvg()}
          {renderFilterPhaseSvg()}
        </div>

        {renderDeEmphasisImpulseSvg()}
      </section>

      {/* PANEL C — Receiver Output, Noise Analysis & SNR Comparison */}
      <section className="ml-card rounded-2xl border p-4 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ml-border-subtle)] pb-3">
          <div>
            <div className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--ml-accent-text)]">
              Panel C · Receiver Output, Noise Spectra &amp; SNR Comparison
            </div>
            <h3 className="ml-h3 mt-0.5">
              Three-Case Recovery Comparison, Demodulator Noise Shaping &amp; Net SNR Improvement
            </h3>
          </div>

          <div className="ml-segmented">
            {(
              [
                { id: 'all', label: 'All 3 Cases' },
                { id: 'A', label: 'Case A' },
                { id: 'B', label: 'Case B' },
                { id: 'C', label: 'Case C' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={focusCase === opt.id}
                data-active={focusCase === opt.id}
                onClick={() => setFocusCase(opt.id)}
                className="ml-segmented-tab !min-h-[34px] !px-2.5 !text-xs"
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Dedicated 3-Case Educational Explanation */}
        <div className="grid gap-3 lg:grid-cols-3 text-xs sm:text-sm">
          <div className="ml-panel rounded-xl border p-3.5 space-y-1">
            <div className="flex items-center gap-2 font-semibold text-[var(--ml-text-primary)]">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: caseColors.A }} />
              Case A · Neither Pre nor De-emphasis
            </div>
            <p className="text-[var(--ml-text-body)]">
              Recovers the message without distortion ({caseA.messageDistortionPct.toFixed(1)}% error), but exposes the full parabolic f² FM discriminator noise at high frequencies (SNR_post = {caseA.postDetectionSnrDb.toFixed(1)} dB).
            </p>
          </div>

          <div className="ml-panel rounded-xl border border-amber-500/40 bg-amber-50/60 dark:bg-amber-500/8 p-3.5 space-y-1">
            <div className="flex items-center gap-2 font-semibold text-amber-800 dark:text-amber-300">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              Case B · De-emphasis Alone (Insufficient)
            </div>
            <p className="text-[var(--ml-text-body)]">
              High-frequency noise drops, but high-frequency components of the wanted message are attenuated to {(caseB.theoreticalMessageGainMag * 100).toFixed(0)}% amplitude ({caseB.messageDistortionPct.toFixed(1)}% waveform distortion vs. m(t)) — muffling audio!
            </p>
          </div>

          <div className="ml-panel rounded-xl border border-emerald-500/40 bg-emerald-50/60 dark:bg-emerald-500/8 p-3.5 space-y-1">
            <div className="flex items-center gap-2 font-semibold text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              Case C · Matched Pre + De-emphasis
            </div>
            <p className="text-[var(--ml-text-body)]">
              {config.preEmphasisEnabled
                ? `Pre-emphasis boosts high frequencies before transmission so de-emphasis restores m(t) cleanly (${caseC.messageDistortionPct.toFixed(1)}% error) while suppressing f² noise (ΔSNR = ${result.deltaSnrCMinusADb >= 0 ? '+' : ''}${result.deltaSnrCMinusADb.toFixed(1)} dB).`
                : 'Pre-emphasis is bypassed, leaving de-emphasis uncompensated so Case C exhibits the same message attenuation as Case B.'}
            </p>
          </div>
        </div>

        {/* Time & Spectrum Comparison of All 3 Recovered Signals */}
        <div className="grid gap-4 lg:grid-cols-2">
          {renderTimeOverlayChart(
            'Recovered Signals in Time Domain (Case A, Case B, Case C vs. Target)',
            recoveredTimeSeries,
            windowSamples,
            'V'
          )}

          {renderSpectrumOverlay(
            'Recovered Signal Spectra in Baseband [0, W_bb]',
            recoveredSpecSeries,
            0,
            result.config.basebandBwHz,
            'linear',
            'V',
            result.cutoffFreqHz,
            'f₁'
          )}
        </div>

        {/* Noise PSD Analysis + Integrated Noise Power */}
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-7">{renderNoisePsdChart()}</div>
          <div className="lg:col-span-5 ml-panel rounded-xl border p-3.5 sm:p-4 flex flex-col justify-between space-y-3">
            <div>
              <h4 className="text-xs sm:text-sm font-bold text-[var(--ml-text-primary)]">
                Integrated Output Noise Power ([0, {(result.config.basebandBwHz / 1000).toFixed(0)} kHz])
              </h4>
              <p className="mt-1 text-xs text-[var(--ml-text-muted)]">
                Simulated noise integrals are measured directly from recovered noise residuals n_out(t); theoretical predictions assume high-CNR discriminator linearization.
              </p>
            </div>

            <div className="space-y-2 text-xs font-mono">
              <div className="flex items-center justify-between border-b border-[var(--ml-border-subtle)] pb-1.5">
                <span className="text-[var(--ml-text-muted)]">Sim Before De-emp (Case A):</span>
                <span className="font-semibold text-[var(--ml-text-primary)]">
                  {result.integratedNoiseSimBeforeW.toExponential(2)} W
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-[var(--ml-border-subtle)] pb-1.5">
                <span className="text-[var(--ml-text-muted)]">Theory Before De-emp (∝ W³):</span>
                <span className="font-semibold text-[var(--ml-text-primary)]">
                  {result.integratedNoiseTheoryBeforeW.toExponential(2)} W
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-[var(--ml-border-subtle)] pb-1.5">
                <span className="text-[var(--ml-text-muted)]">Sim After De-emp (Case C):</span>
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                  {result.integratedNoiseSimAfterW.toExponential(2)} W
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-[var(--ml-border-subtle)] pb-1.5">
                <span className="text-[var(--ml-text-muted)]">Theory After De-emp:</span>
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                  {result.integratedNoiseTheoryAfterW.toExponential(2)} W
                </span>
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-[var(--ml-text-secondary)] font-sans font-semibold">
                  Theoretical Noise Drop D_de:
                </span>
                <span className="font-bold text-[var(--ml-accent-text)]">
                  +{result.theoreticalDeEmphasisGainDb.toFixed(2)} dB
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Grouped SNR Bar Chart & Quantitative Comparison Table */}
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-5">{renderSnrBarChart()}</div>
          <div className="lg:col-span-7 ml-panel rounded-xl border p-3.5 sm:p-4 overflow-x-auto">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs sm:text-sm font-bold text-[var(--ml-text-primary)]">
                Simulated Receiver Performance &amp; SNR Comparison Table
              </h4>
              <span className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                ΔSNR = SNR_post,C − SNR_post,A = {result.deltaSnrCMinusADb >= 0 ? '+' : ''}
                {result.deltaSnrCMinusADb.toFixed(2)} dB
              </span>
            </div>

            <table className="w-full min-w-[560px] text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--ml-border)] text-[var(--ml-text-muted)]">
                  <th className="py-2 pr-2 font-semibold">Case</th>
                  <th className="py-2 px-2 font-semibold">SNR_pre</th>
                  <th className="py-2 px-2 font-semibold">Before De-emp</th>
                  <th className="py-2 px-2 font-semibold">SNR_post</th>
                  <th className="py-2 px-2 font-semibold">P_msg (W)</th>
                  <th className="py-2 px-2 font-semibold">P_noise (W)</th>
                  <th className="py-2 px-2 font-semibold">Msg Err</th>
                  <th className="py-2 pl-2 font-semibold">Δ vs A</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ml-border-subtle)] font-mono">
                {result.cases.map((c) => (
                  <tr key={c.caseId}>
                    <td className="py-2 pr-2 font-sans font-semibold text-[var(--ml-text-primary)]">
                      <span
                        className="mr-1.5 inline-block h-2 w-2 rounded-full"
                        style={{ background: caseColors[c.caseId] }}
                      />
                      Case {c.caseId}
                    </td>
                    <td className="py-2 px-2 tabular-nums">
                      {c.preDetectionSnrDb.toFixed(1)} dB
                    </td>
                    <td className="py-2 px-2 tabular-nums">
                      {c.postDetectionBeforeDeSnrDb.toFixed(1)} dB
                    </td>
                    <td className="py-2 px-2 font-bold tabular-nums text-[var(--ml-text-primary)]">
                      {c.postDetectionSnrDb.toFixed(1)} dB
                    </td>
                    <td className="py-2 px-2 tabular-nums">
                      {c.recoveredMessagePowerW.toFixed(3)}
                    </td>
                    <td className="py-2 px-2 tabular-nums">
                      {c.outputNoisePowerW.toExponential(2)}
                    </td>
                    <td className="py-2 px-2 tabular-nums">
                      {c.messageDistortionPct.toFixed(1)}%
                    </td>
                    <td
                      className={`py-2 pl-2 font-semibold tabular-nums ${
                        c.caseId === 'C' && c.snrImprovementVsADb > 1
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-[var(--ml-text-muted)]'
                      }`}
                    >
                      {c.caseId === 'A'
                        ? '0.0 dB (Ref)'
                        : `${c.snrImprovementVsADb >= 0 ? '+' : ''}${c.snrImprovementVsADb.toFixed(2)} dB`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <p className="mt-2.5 text-[11px] leading-relaxed text-[var(--ml-text-muted)]">
              Note: Pre-emphasis does not improve pre-detection SNR (which depends on constant carrier power A_c²/2 and channel noise N₀B_ch). Its gain arises purely in post-detection SNR when de-emphasis suppresses high-frequency f² discriminator noise while H_pe·H_de = 1 restores the message.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
