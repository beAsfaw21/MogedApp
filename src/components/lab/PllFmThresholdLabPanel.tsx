import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Crosshair,
  RefreshCw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useChartTheme } from '../../context/ThemeContext';
import { useSimulationPlayback } from '../../hooks/useSimulationPlayback';
import {
  createDefaultPllFmConfig,
  PLL_EXPERIMENTS,
  reconcilePllFmCoupling,
  runPllFmThresholdLab,
  type PllBlockId,
  type PllFmConfig,
  type PllLoopFilterTopology,
  type PllMessageWaveform,
} from '../../simulation-engine/pllFmThresholdLab';
import { MathFormula } from '../ui/MathFormula';
import { ParameterSlider } from '../ui/ParameterSlider';
import { SimulationPlaybackBar } from './SimulationPlaybackBar';

export interface PllFmThresholdLabPanelProps {
  compactMobileMode?: boolean;
}

const WAVEFORM_OPTIONS: Array<{ id: PllMessageWaveform; label: string }> = [
  { id: 'sine', label: 'Sinusoidal' },
  { id: 'triangle', label: 'Triangular' },
  { id: 'square', label: 'Square Wave' },
];

const BLOCK_ORDER: Array<{
  id: PllBlockId;
  title: string;
  shortRole: string;
}> = [
  { id: 'fm-input', title: '1. FM Input & Channel', shortRole: 's_FM(t) + n(t)' },
  { id: 'phase-detector', title: '2. Phase Detector', shortRole: 'e(t) = Kd·sin θe' },
  { id: 'loop-filter', title: '3. Loop Filter F(s)', shortRole: '2nd-order LPF' },
  { id: 'control-voltage', title: '4. Control Node v(t)', shortRole: 'm̂(t) output' },
  { id: 'vco', title: '5. VCO (Feedback)', shortRole: 'f_free + Kv·v(t)' },
];

export function PllFmThresholdLabPanel({
  compactMobileMode = false,
}: PllFmThresholdLabPanelProps = {}) {
  const chart = useChartTheme();
  const [config, setConfig] = useState<PllFmConfig>(() => createDefaultPllFmConfig());
  const [activeExpId, setActiveExpId] = useState<string>('');
  const [selectedBlock, setSelectedBlock] = useState<PllBlockId>('control-voltage');
  const [controlTab, setControlTab] = useState<'fm' | 'pll' | 'channel'>('fm');
  const [analysisTab, setAnalysisTab] = useState<'threshold' | 'spectrum' | 'bode'>('threshold');
  const [spectrumView, setSpectrumView] = useState<'recovered' | 'pd' | 'fm'>('recovered');
  const [showRawControlOnMsgPlot, setShowRawControlOnMsgPlot] = useState(false);

  // Synchronized Zoom & Pan over common time axis
  const [zoomFactor, setZoomFactor] = useState<1 | 2 | 4>(1);
  const [panFraction, setPanFraction] = useState<number>(0);

  const result = useMemo(() => runPllFmThresholdLab(config), [config]);
  const activeExp = PLL_EXPERIMENTS.find((e) => e.id === activeExpId) ?? null;

  const totalSamples = result.samples.length;
  const viewLen = Math.max(80, Math.floor(totalSamples / zoomFactor));
  const maxOffset = Math.max(0, totalSamples - viewLen);
  const viewOffset = Math.min(maxOffset, Math.round(panFraction * maxOffset));

  const playback = useSimulationPlayback({
    totalSteps: Math.max(1, viewLen),
    stepsPerSecond: Math.max(48, Math.round(viewLen / 5)),
    defaultMode: 'dynamic',
    wrap: true,
    initialStep: 0,
    fpsCap: 30,
  });

  const isDynamic = playback.mode === 'dynamic';
  const cursorLocalIdx = isDynamic ? Math.min(viewLen - 1, playback.cursorIndex) : null;
  const cursorGlobalIdx =
    cursorLocalIdx !== null ? Math.min(totalSamples - 1, viewOffset + cursorLocalIdx) : null;
  const cursorSample = cursorGlobalIdx !== null ? result.samples[cursorGlobalIdx] : null;

  const updateConfig = (updater: (prev: PllFmConfig) => PllFmConfig) => {
    setActiveExpId('');
    setConfig(updater);
  };

  const applyExperiment = (expId: string) => {
    const found = PLL_EXPERIMENTS.find((e) => e.id === expId);
    if (!found) return;
    setActiveExpId(found.id);
    const merged = reconcilePllFmCoupling(
      { ...createDefaultPllFmConfig(), ...found.patch },
      'kf'
    );
    setConfig(merged);
    if (expId === 'pll-exp-5') setAnalysisTab('threshold');
    if (expId === 'pll-exp-3') setAnalysisTab('bode');
  };

  const { metrics } = result;
  const lockBadge =
    metrics.lockState === 'locked'
      ? {
          label: 'PLL LOCKED',
          color: 'text-emerald-700 dark:text-emerald-300',
          border: 'border-emerald-600/35 bg-emerald-50/70 dark:bg-emerald-950/30',
          Icon: CheckCircle2,
        }
      : metrics.lockState === 'slipping'
        ? {
            label: 'NEAR THRESHOLD / SLIPPING',
            color: 'text-amber-700 dark:text-amber-300',
            border: 'border-amber-600/40 bg-amber-50/70 dark:bg-amber-950/30',
            Icon: AlertTriangle,
          }
        : {
            label: 'UNLOCKED',
            color: 'text-rose-700 dark:text-rose-300',
            border: 'border-rose-600/40 bg-rose-50/70 dark:bg-rose-950/30',
            Icon: AlertTriangle,
          };
  const LockIcon = lockBadge.Icon;

  // Shared SVG Synchronized Time Plot helper (supports zoom/pan, cursor scrub, zero-line, custom unit)
  const renderSyncedTimePlot = (
    title: string,
    unitLabel: string,
    series: Array<{
      id: string;
      label: string;
      color: string;
      getVal: (idx: number) => number;
      dashed?: boolean;
      strokeWidth?: number;
      opacity?: number;
    }>,
    fixedRange?: [number, number],
    extraHorizontalLines?: Array<{ y: number; label: string; color: string }>
  ) => {
    const W = 620;
    const H = compactMobileMode ? 156 : 176;
    const padL = 50;
    const padR = 14;
    const padT = 14;
    const padB = 24;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    let yLo = fixedRange ? fixedRange[0] : Infinity;
    let yHi = fixedRange ? fixedRange[1] : -Infinity;
    if (!fixedRange) {
      for (const s of series) {
        for (let i = 0; i < viewLen; i++) {
          const v = s.getVal(viewOffset + i);
          if (v < yLo) yLo = v;
          if (v > yHi) yHi = v;
        }
      }
      const span = Math.max(0.25, yHi - yLo);
      yLo -= span * 0.12;
      yHi += span * 0.12;
    }
    const spanY = Math.max(1e-6, yHi - yLo);
    const toX = (localIdx: number) => padL + (localIdx / Math.max(1, viewLen - 1)) * plotW;
    const toY = (val: number) =>
      padT + ((yHi - Math.max(yLo, Math.min(yHi, val))) / spanY) * plotH;

    const stride = Math.max(1, Math.floor(viewLen / 380));
    const tStartMs = (result.samples[viewOffset]?.t ?? 0) * 1000;
    const tEndMs = (result.samples[viewOffset + viewLen - 1]?.t ?? 0) * 1000;

    return (
      <div className="ml-plot rounded-xl border p-2.5 sm:p-3">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-[var(--ml-text-primary)]">{title}</span>
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--ml-text-muted)]">
            {series.map((s) => (
              <span key={s.id} className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2 w-3 rounded-[2px]"
                  style={{
                    backgroundColor: s.dashed ? 'transparent' : s.color,
                    borderBottom: s.dashed ? `2px dashed ${s.color}` : 'none',
                  }}
                />
                <span>{s.label}</span>
              </span>
            ))}
          </div>
        </div>

        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-auto cursor-crosshair select-none"
          role="img"
          aria-label={title}
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
            const svgX = relX * W;
            const frac = Math.max(0, Math.min(1, (svgX - padL) / plotW));
            const targetIdx = Math.round(frac * (viewLen - 1));
            playback.scrubToIndex(targetIdx);
          }}
        >
          {/* Horizontal Grid */}
          {[0, 0.25, 0.5, 0.75, 1].map((f) => {
            const y = padT + f * plotH;
            const val = yHi - f * spanY;
            return (
              <g key={f}>
                <line
                  x1={padL}
                  y1={y}
                  x2={padL + plotW}
                  y2={y}
                  stroke={chart.grid}
                  strokeWidth={0.8}
                  strokeDasharray="3 3"
                />
                <text
                  x={padL - 5}
                  y={y + 3}
                  textAnchor="end"
                  fontSize="9"
                  fill={chart.tick}
                  className="font-mono tabular-nums"
                >
                  {Math.abs(val) >= 100 ? val.toFixed(0) : val.toFixed(2)}
                </text>
              </g>
            );
          })}

          {/* Reference horizontal lines (e.g., ±π slip boundaries) */}
          {extraHorizontalLines?.map((hl) => {
            if (hl.y < yLo || hl.y > yHi) return null;
            const y = toY(hl.y);
            return (
              <g key={hl.label}>
                <line
                  x1={padL}
                  y1={y}
                  x2={padL + plotW}
                  y2={y}
                  stroke={hl.color}
                  strokeWidth={1}
                  strokeDasharray="4 3"
                />
                <text
                  x={padL + plotW - 4}
                  y={y - 3}
                  textAnchor="end"
                  fontSize="8.5"
                  fill={hl.color}
                  className="font-mono"
                >
                  {hl.label}
                </text>
              </g>
            );
          })}

          {/* Signal Traces */}
          {series.map((s) => {
            let d = '';
            for (let i = 0; i < viewLen; i += stride) {
              const x = toX(i);
              const y = toY(s.getVal(viewOffset + i));
              d += i === 0 ? `M${x.toFixed(1)},${y.toFixed(1)}` : ` L${x.toFixed(1)},${y.toFixed(1)}`;
            }
            if ((viewLen - 1) % stride !== 0) {
              const x = toX(viewLen - 1);
              const y = toY(s.getVal(viewOffset + viewLen - 1));
              d += ` L${x.toFixed(1)},${y.toFixed(1)}`;
            }
            return (
              <path
                key={s.id}
                d={d}
                fill="none"
                stroke={s.color}
                strokeWidth={s.strokeWidth ?? 1.8}
                strokeDasharray={s.dashed ? '5 3' : undefined}
                opacity={s.opacity ?? 0.95}
              />
            );
          })}

          {/* Synchronized Vertical Time Cursor */}
          {cursorLocalIdx !== null && (
            <g>
              <line
                x1={toX(cursorLocalIdx)}
                y1={padT}
                x2={toX(cursorLocalIdx)}
                y2={padT + plotH}
                stroke={chart.carrierMarker}
                strokeWidth={1.3}
                strokeDasharray="3 2"
              />
              {series.map((s) => {
                const v = s.getVal(viewOffset + cursorLocalIdx);
                return (
                  <circle
                    key={`pt-${s.id}`}
                    cx={toX(cursorLocalIdx)}
                    cy={toY(v)}
                    r={3.2}
                    fill={s.color}
                    stroke="#fff"
                    strokeWidth={0.9}
                  />
                );
              })}
            </g>
          )}

          {/* Axis Labels */}
          <text x={padL} y={H - 5} fontSize="9" fill={chart.tick} className="font-mono tabular-nums">
            {tStartMs.toFixed(1)} ms
          </text>
          <text
            x={padL + plotW / 2}
            y={H - 5}
            textAnchor="middle"
            fontSize="9"
            fill={chart.tick}
            className="font-mono tabular-nums"
          >
            Time ({unitLabel})
          </text>
          <text
            x={padL + plotW}
            y={H - 5}
            textAnchor="end"
            fontSize="9"
            fill={chart.tick}
            className="font-mono tabular-nums"
          >
            {tEndMs.toFixed(1)} ms
          </text>
        </svg>
      </div>
    );
  };

  // Threshold Curve Plot (SNR_out vs CNR_in)
  const renderThresholdChart = () => {
    const W = 620;
    const H = compactMobileMode ? 210 : 240;
    const padL = 48;
    const padR = 16;
    const padT = 18;
    const padB = 30;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const pts = result.thresholdCurve;
    const minY = -10;
    const maxY = Math.max(
      45,
      Math.ceil(
        Math.max(...pts.map((p) => Math.max(p.simulatedSnrOutDb, p.theoreticalSnrOutDb))) / 5
      ) * 5
    );
    const toX = (cnr: number) => padL + (cnr / 26) * plotW;
    const toY = (snr: number) =>
      padT + ((maxY - Math.max(minY, Math.min(maxY, snr))) / (maxY - minY)) * plotH;

    const simPath = pts
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${toX(p.cnrDb).toFixed(1)},${toY(p.simulatedSnrOutDb).toFixed(1)}`)
      .join(' ');
    const theoryPath = pts
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${toX(p.cnrDb).toFixed(1)},${toY(p.theoreticalSnrOutDb).toFixed(1)}`)
      .join(' ');

    return (
      <div className="ml-plot rounded-xl border p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div>
            <span className="font-semibold text-[var(--ml-text-primary)]">
              FM Threshold Curve: Output SNR vs. Input CNR
            </span>
            <p className="text-[11px] text-[var(--ml-text-muted)]">
              Simulated curve runs the actual closed-loop PLL across 0–26 dB CNR. Theory curve assumes high-CNR sinusoidal FM without cycle slips.
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px]">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2 w-3 rounded-[2px]" style={{ backgroundColor: chart.tracePrimary }} />
              <span>Simulated PLL</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2 w-3" style={{ borderBottom: `2px dashed ${chart.traceSecondary}` }} />
              <span>High-CNR Theory</span>
            </span>
          </div>
        </div>

        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="FM Threshold Output SNR vs Input CNR">
          {[minY, 0, 10, 20, 30, 40, 50].filter((v) => v <= maxY).map((yVal) => {
            const y = toY(yVal);
            return (
              <g key={yVal}>
                <line x1={padL} y1={y} x2={padL + plotW} y2={y} stroke={chart.grid} strokeWidth={0.8} strokeDasharray="3 3" />
                <text x={padL - 5} y={y + 3} textAnchor="end" fontSize="9" fill={chart.tick} className="font-mono tabular-nums">
                  {yVal} dB
                </text>
              </g>
            );
          })}
          {[0, 4, 8, 12, 16, 20, 24].map((xVal) => (
            <g key={xVal}>
              <line x1={toX(xVal)} y1={padT} x2={toX(xVal)} y2={padT + plotH} stroke={chart.grid} strokeWidth={0.6} strokeDasharray="2 3" />
              <text x={toX(xVal)} y={H - 8} textAnchor="middle" fontSize="9" fill={chart.tick} className="font-mono tabular-nums">
                {xVal} dB
              </text>
            </g>
          ))}

          {/* Current operating CNR vertical marker */}
          {config.awgnEnabled && (
            <g>
              <line
                x1={toX(Math.min(26, Math.max(0, config.cnrDb)))}
                y1={padT}
                x2={toX(Math.min(26, Math.max(0, config.cnrDb)))}
                y2={padT + plotH}
                stroke={chart.carrierMarker}
                strokeWidth={1.4}
                strokeDasharray="4 2"
              />
              <circle
                cx={toX(Math.min(26, Math.max(0, config.cnrDb)))}
                cy={toY(metrics.recoveredSnrDb)}
                r={4.2}
                fill={chart.carrierMarker}
                stroke="#fff"
                strokeWidth={1.2}
              />
            </g>
          )}

          <path d={theoryPath} fill="none" stroke={chart.traceSecondary} strokeWidth={1.7} strokeDasharray="5 3" />
          <path d={simPath} fill="none" stroke={chart.tracePrimary} strokeWidth={2.2} />
          {pts.map((p) => (
            <circle
              key={p.cnrDb}
              cx={toX(p.cnrDb)}
              cy={toY(p.simulatedSnrOutDb)}
              r={p.cycleSlips > 0 ? 3.5 : 2.4}
              fill={p.cycleSlips > 0 ? '#e11d48' : chart.tracePrimary}
            />
          ))}
        </svg>
      </div>
    );
  };

  // FFT Spectrum Plot
  const renderSpectrumPlot = () => {
    const W = 620;
    const H = compactMobileMode ? 190 : 220;
    const padL = 48;
    const padR = 16;
    const padT = 16;
    const padB = 28;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const maxFreq =
      spectrumView === 'recovered'
        ? Math.max(300, config.messageFreqHz * 8)
        : Math.min(result.spectrum[result.spectrum.length - 1]?.freqHz ?? 4000, Math.max(3200, config.carrierFreqHz * 2.2));
    const pts = result.spectrum.filter((p) => p.freqHz <= maxFreq);
    const minDb = -65;
    const maxDb = 5;

    const toX = (f: number) => padL + (f / Math.max(10, maxFreq)) * plotW;
    const toY = (db: number) =>
      padT + ((maxDb - Math.max(minDb, Math.min(maxDb, db))) / (maxDb - minDb)) * plotH;

    const buildPath = (pick: (p: (typeof pts)[number]) => number) =>
      pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${toX(p.freqHz).toFixed(1)},${toY(pick(p)).toFixed(1)}`).join(' ');

    return (
      <div className="ml-plot rounded-xl border p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-[var(--ml-text-primary)]">
            Frequency-Domain FFT Spectrum
          </span>
          <div className="ml-segmented">
            {(
              [
                { id: 'recovered', label: 'm(t) vs m̂(t)' },
                { id: 'pd', label: 'Phase Det & v(t)' },
                { id: 'fm', label: 'RF Input r(t)' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-active={spectrumView === opt.id}
                onClick={() => setSpectrumView(opt.id)}
                className="ml-segmented-tab !px-2.5 !py-1 !text-[11px]"
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="PLL FFT Spectrum">
          {[-60, -40, -20, 0].map((db) => (
            <g key={db}>
              <line x1={padL} y1={toY(db)} x2={padL + plotW} y2={toY(db)} stroke={chart.grid} strokeWidth={0.8} strokeDasharray="3 3" />
              <text x={padL - 5} y={toY(db) + 3} textAnchor="end" fontSize="9" fill={chart.tick} className="font-mono tabular-nums">
                {db} dB
              </text>
            </g>
          ))}
          {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
            const f = frac * maxFreq;
            return (
              <text key={frac} x={toX(f)} y={H - 7} textAnchor="middle" fontSize="9" fill={chart.tick} className="font-mono tabular-nums">
                {f >= 1000 ? `${(f / 1000).toFixed(1)}k` : `${Math.round(f)} Hz`}
              </text>
            );
          })}

          {spectrumView === 'recovered' && (
            <>
              <path d={buildPath((p) => p.messageMagDb)} fill="none" stroke={chart.traceMessage} strokeWidth={1.6} strokeDasharray="4 3" />
              <path d={buildPath((p) => p.recoveredMagDb)} fill="none" stroke={chart.tracePrimary} strokeWidth={2.0} />
            </>
          )}
          {spectrumView === 'pd' && (
            <>
              <path d={buildPath((p) => p.pdMagDb)} fill="none" stroke={chart.traceFourier} strokeWidth={1.4} opacity={0.85} />
              <path d={buildPath((p) => p.controlMagDb)} fill="none" stroke={chart.tracePrimary} strokeWidth={2.0} />
            </>
          )}
          {spectrumView === 'fm' && (
            <path d={buildPath((p) => p.fmMagDb)} fill="none" stroke={chart.traceSecondary} strokeWidth={1.9} />
          )}
        </svg>
      </div>
    );
  };

  // Loop Filter & Closed-Loop Frequency Response Plot
  const renderBodePlot = () => {
    const W = 620;
    const H = compactMobileMode ? 190 : 220;
    const padL = 48;
    const padR = 16;
    const padT = 16;
    const padB = 28;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const pts = result.filterResponse;
    const minDb = -40;
    const maxDb = 10;

    const toX = (f: number) =>
      padL + (Math.log10(Math.max(5, f) / 5) / Math.log10(3000 / 5)) * plotW;
    const toY = (db: number) =>
      padT + ((maxDb - Math.max(minDb, Math.min(maxDb, db))) / (maxDb - minDb)) * plotH;

    const lfPath = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${toX(p.freqHz).toFixed(1)},${toY(p.loopFilterMagDb).toFixed(1)}`)
      .join(' ');
    const clPath = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${toX(p.freqHz).toFixed(1)},${toY(p.closedLoopMagDb).toFixed(1)}`)
      .join(' ');

    return (
      <div className="ml-plot rounded-xl border p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-[var(--ml-text-primary)]">
            Loop Filter |F(f)| &amp; Closed-Loop |H_PLL(f)| Response
          </span>
          <div className="flex items-center gap-3 text-[11px]">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2 w-3 rounded-[2px]" style={{ backgroundColor: chart.tracePrimary }} />
              <span>Closed-Loop H_PLL(f)</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2 w-3" style={{ borderBottom: `2px dashed ${chart.traceSecondary}` }} />
              <span>Loop Filter F(f)</span>
            </span>
          </div>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="PLL Loop Filter Frequency Response">
          {[-30, -20, -10, -3, 0, 6].map((db) => (
            <g key={db}>
              <line x1={padL} y1={toY(db)} x2={padL + plotW} y2={toY(db)} stroke={chart.grid} strokeWidth={0.8} strokeDasharray="3 3" />
              <text x={padL - 5} y={toY(db) + 3} textAnchor="end" fontSize="9" fill={chart.tick} className="font-mono tabular-nums">
                {db} dB
              </text>
            </g>
          ))}
          {[10, 40, 100, 300, 1000, 3000].map((f) => (
            <g key={f}>
              <line x1={toX(f)} y1={padT} x2={toX(f)} y2={padT + plotH} stroke={chart.grid} strokeWidth={0.6} strokeDasharray="2 3" />
              <text x={toX(f)} y={H - 7} textAnchor="middle" fontSize="9" fill={chart.tick} className="font-mono tabular-nums">
                {f >= 1000 ? `${f / 1000}k` : f} Hz
              </text>
            </g>
          ))}
          {/* fn marker */}
          <line
            x1={toX(config.loopBandwidthHz)}
            y1={padT}
            x2={toX(config.loopBandwidthHz)}
            y2={padT + plotH}
            stroke={chart.carrierMarker}
            strokeWidth={1.2}
            strokeDasharray="3 2"
          />
          <path d={lfPath} fill="none" stroke={chart.traceSecondary} strokeWidth={1.7} strokeDasharray="5 3" />
          <path d={clPath} fill="none" stroke={chart.tracePrimary} strokeWidth={2.2} />
        </svg>
      </div>
    );
  };

  return (
    <div className="space-y-5 min-w-0">
      {/* 1. Guided Experiments Bar */}
      <div className="ml-panel rounded-xl border p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-accent-text)]">
              Guided PLL &amp; FM Threshold Experiments
            </div>
            <p className="text-xs text-[var(--ml-text-muted)]">
              Select an experiment or click any block in the feedback loop below to inspect and tune parameters.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-mono font-semibold ${lockBadge.border} ${lockBadge.color}`}>
              <LockIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{lockBadge.label}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveExpId('');
                setConfig(createDefaultPllFmConfig());
              }}
              className="ml-btn-secondary !min-h-[34px] !px-2.5 !text-xs"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {PLL_EXPERIMENTS.map((exp) => {
            const active = activeExpId === exp.id;
            return (
              <button
                key={exp.id}
                type="button"
                onClick={() => applyExperiment(exp.id)}
                className={`rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)]/70 text-[var(--ml-text-primary)]'
                    : 'border-[var(--ml-border)] bg-[var(--ml-bg-surface)] text-[var(--ml-text-secondary)] hover:border-[var(--ml-border-strong)]'
                }`}
              >
                <div className="text-xs font-semibold text-[var(--ml-accent-text)]">{exp.title}</div>
                <div className="mt-0.5 text-[11px] leading-snug text-[var(--ml-text-muted)]">{exp.subtitle}</div>
              </button>
            );
          })}
        </div>

        {activeExp && (
          <div className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] px-3 py-2 text-xs text-[var(--ml-text-body)] space-y-1">
            <div>
              <span className="font-semibold text-[var(--ml-text-primary)]">Objective:</span> {activeExp.goal}
            </div>
            <div className="text-[var(--ml-text-muted)]">
              <span className="font-semibold text-[var(--ml-accent-text)]">Observe:</span> {activeExp.whatToWatch}
            </div>
          </div>
        )}
      </div>

      {/* 2. Interactive Closed-Loop PLL Block Diagram */}
      <div className="ml-panel rounded-xl border p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--ml-text-muted)] font-mono">
            Interactive Closed-Loop PLL Architecture (Click Any Stage to Inspect)
          </div>
          <div className="font-mono text-[11px] text-[var(--ml-text-muted)] tabular-nums">
            Δf_L = ±{metrics.lockRangeHz.toFixed(0)} Hz · Δf_C ≈ ±{metrics.captureRangeHz.toFixed(0)} Hz
          </div>
        </div>

        {/* Forward Path + Explicit Feedback Return */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-5 items-stretch">
          {BLOCK_ORDER.map((blk, i) => {
            const selected = selectedBlock === blk.id;
            const liveValue =
              blk.id === 'fm-input'
                ? `fc ${config.carrierFreqHz} Hz · β ${config.beta.toFixed(2)}`
                : blk.id === 'phase-detector'
                  ? `σ_θe ${metrics.steadyStatePhaseErrorRmsRad.toFixed(2)} rad`
                  : blk.id === 'loop-filter'
                    ? `fn ${config.loopBandwidthHz} Hz · ζ ${config.dampingFactor.toFixed(2)}`
                    : blk.id === 'control-voltage'
                      ? `v_DC ${metrics.steadyStateControlDcV.toFixed(3)} V`
                      : `f_free ${config.vcoFreeFreqHz} Hz`;
            return (
              <button
                key={blk.id}
                type="button"
                onClick={() => setSelectedBlock(blk.id)}
                className={`relative rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                  selected
                    ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)]/70 ring-1 ring-[var(--ml-accent)]/40'
                    : 'border-[var(--ml-border)] bg-[var(--ml-bg-surface)] hover:border-[var(--ml-border-strong)]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-semibold text-[var(--ml-text-primary)]">{blk.title}</span>
                  {i < BLOCK_ORDER.length - 1 && (
                    <span className="hidden sm:inline font-mono text-xs text-[var(--ml-accent-text)]">→</span>
                  )}
                </div>
                <div className="mt-0.5 text-[11px] text-[var(--ml-text-muted)]">{blk.shortRole}</div>
                <div className="mt-1 font-mono text-[11px] font-semibold text-[var(--ml-accent-text)] tabular-nums">
                  {liveValue}
                </div>
              </button>
            );
          })}
        </div>

        {/* Visual Feedback Loop Return Indicator */}
        <div className="flex items-center justify-between rounded-lg border border-dashed border-[var(--ml-border-strong)] bg-[var(--ml-bg-surface)]/70 px-3 py-1.5 text-[11px] font-mono text-[var(--ml-text-muted)]">
          <span>↑ Feedback to Phase Detector: VCO phase θ_VCO(t) &amp; frequency f_VCO(t) = f_free + K_v·v(t)</span>
          <span className="tabular-nums text-[var(--ml-text-primary)]">
            Slips: {metrics.cycleSlipCount}
          </span>
        </div>

        {/* Selected Block Focused Explanation & Calibration */}
        <div className="rounded-xl border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-3 text-xs text-[var(--ml-text-body)]">
          {selectedBlock === 'fm-input' && (
            <div className="space-y-1.5">
              <div className="font-semibold text-[var(--ml-text-primary)]">Stage 1 · FM Input Generator &amp; AWGN Channel</div>
              <MathFormula latex="s_{\text{FM}}(t) = A_c\cos\!\left(2\pi f_c t + 2\pi k_f \int_0^t m(\tau)\,d\tau + \phi_c\right)" displayMode />
              <p className="text-[var(--ml-text-muted)]">
                Current RF bandwidth B_T ≈ {metrics.rfBandwidthHz.toFixed(0)} Hz, Δf = {config.deltaFHz.toFixed(1)} Hz, β = {config.beta.toFixed(2)}.
                {config.awgnEnabled ? ` AWGN active at CNR = ${config.cnrDb.toFixed(1)} dB.` : ' Noiseless channel.'}
              </p>
            </div>
          )}
          {selectedBlock === 'phase-detector' && (
            <div className="space-y-1.5">
              <div className="font-semibold text-[var(--ml-text-primary)]">Stage 2 · Multiplier Phase Detector &amp; Hard Limiter</div>
              <MathFormula latex="u_{\text{PD}}(t) = 2 K_d \, r_{\text{norm}}(t)\big(-\sin\theta_{\text{VCO}}(t)\big) \approx K_d\sin(\theta_{\text{in}}-\theta_{\text{VCO}}) - K_d\sin(\theta_{\text{in}}+\theta_{\text{VCO}})" displayMode />
              <p className="text-[var(--ml-text-muted)]">
                Multiplying r(t) by the quadrature VCO output produces the slow phase-error signal plus a 2f_c sum component removed by the Loop Filter. Inspect the PD trace below to see both terms directly.
              </p>
            </div>
          )}
          {selectedBlock === 'loop-filter' && (
            <div className="space-y-1.5">
              <div className="font-semibold text-[var(--ml-text-primary)]">Stage 3 · 2nd-Order Loop Filter F(s)</div>
              <MathFormula
                latex={
                  config.filterTopology === 'lag-lead'
                    ? 'F(s) = \\frac{1 + s\\tau_2}{1 + s\\tau_1}, \\qquad \\Delta f_L = K_d K_v,\\; \\Delta f_C \\le \\Delta f_L'
                    : 'F(s) = \\frac{1 + s\\tau_2}{s\\tau_1}, \\qquad H_{\\text{PLL}}(s) = \\frac{2\\zeta\\omega_n s + \\omega_n^2}{s^2 + 2\\zeta\\omega_n s + \\omega_n^2}'
                }
                displayMode
              />
              <p className="text-[var(--ml-text-muted)]">
                τ₁ = {(metrics.loopFilterTau1Sec * 1000).toFixed(2)} ms, τ₂ = {(metrics.loopFilterTau2Sec * 1000).toFixed(2)} ms. Narrow f_n reduces noise &amp; lowers threshold; wider f_n improves fast square/triangle tracking.
              </p>
            </div>
          )}
          {selectedBlock === 'control-voltage' && (
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[var(--ml-text-primary)]">Stage 4 · Control Voltage v(t) &amp; Demodulator Calibration</span>
                <label className="inline-flex items-center gap-1.5 text-[11px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showRawControlOnMsgPlot}
                    onChange={(e) => setShowRawControlOnMsgPlot(e.target.checked)}
                    className="rounded border-[var(--ml-border)]"
                  />
                  <span>Overlay raw DC-coupled v(t) on Message Plot</span>
                </label>
              </div>
              <MathFormula latex="v(t) = \frac{f_i(t) - f_{\text{free}}}{K_v} = \underbrace{\frac{f_c - f_{\text{free}}}{K_v}}_{\text{DC offset}} + \underbrace{\frac{k_f}{K_v}\,m(t)}_{\text{Recovered FM audio}}" displayMode />
              <p className="text-[var(--ml-text-muted)] tabular-nums">
                Expected DC offset: {metrics.expectedControlDcV.toFixed(3)} V (measured steady-state: {metrics.steadyStateControlDcV.toFixed(3)} V) · Expected slope k_f/K_v: {metrics.expectedGainVPerUnitMsg.toFixed(3)} V/unit.
              </p>
            </div>
          )}
          {selectedBlock === 'vco' && (
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[var(--ml-text-primary)]">Stage 5 · Voltage-Controlled Oscillator (VCO)</span>
                <button
                  type="button"
                  onClick={() => updateConfig((c) => ({ ...c, vcoFreeFreqHz: c.carrierFreqHz }))}
                  className="ml-btn-secondary !min-h-[28px] !px-2.5 !text-[11px]"
                >
                  Calibrate f_free = f_c ({config.carrierFreqHz} Hz)
                </button>
              </div>
              <MathFormula latex="f_{\text{VCO}}(t) = f_{\text{free}} + K_v\,v(t), \qquad \theta_{\text{VCO}}(t) = \phi_0 + 2\pi\int_0^t f_{\text{VCO}}(\tau)\,d\tau" displayMode />
              <p className="text-[var(--ml-text-muted)] tabular-nums">
                Initial frequency offset f_c − f_free = {metrics.initialFreqOffsetHz.toFixed(0)} Hz (Hold-in ±{metrics.lockRangeHz.toFixed(0)} Hz, Capture ±{metrics.captureRangeHz.toFixed(0)} Hz).
              </p>
            </div>
          )}
        </div>
      </div>

      {/* 3. Synchronized Control Shelf */}
      <div className="ml-panel rounded-xl border p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="ml-segmented">
            {(
              [
                { id: 'fm', label: 'FM Input & Message' },
                { id: 'pll', label: 'Loop Filter & VCO' },
                { id: 'channel', label: 'AWGN & Step Disturbance' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                data-active={controlTab === t.id}
                onClick={() => setControlTab(t.id)}
                className="ml-segmented-tab !text-xs"
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {controlTab === 'fm' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="ml-card rounded-xl border p-3 space-y-2">
              <label htmlFor="pll-waveform" className="block text-xs font-semibold text-[var(--ml-text-primary)]">
                Message Waveform m(t)
              </label>
              <select
                id="pll-waveform"
                value={config.waveform}
                onChange={(e) =>
                  updateConfig((c) => ({ ...c, waveform: e.target.value as PllMessageWaveform }))
                }
                className="ml-select w-full !text-xs"
              >
                {WAVEFORM_OPTIONS.map((w) => (
                  <option key={w.id} value={w.id}>{w.label}</option>
                ))}
              </select>
              <ParameterSlider
                label="Message Amplitude Am"
                value={config.messageAmpAm}
                min={0.2}
                max={2.0}
                step={0.1}
                defaultValue={1.0}
                unit="V"
                precision={1}
                onChange={(v) => updateConfig((c) => reconcilePllFmCoupling({ ...c, messageAmpAm: v }, 'am'))}
              />
            </div>

            <div className="space-y-3">
              <ParameterSlider
                label="Message Frequency fm"
                value={config.messageFreqHz}
                min={15}
                max={100}
                step={5}
                defaultValue={40}
                unit="Hz"
                precision={0}
                onChange={(v) => updateConfig((c) => reconcilePllFmCoupling({ ...c, messageFreqHz: v }, 'fm'))}
              />
              <ParameterSlider
                label="Carrier Frequency fc"
                value={config.carrierFreqHz}
                min={1000}
                max={3200}
                step={50}
                defaultValue={2000}
                unit="Hz"
                precision={0}
                onChange={(v) => updateConfig((c) => ({ ...c, carrierFreqHz: v }))}
              />
              <ParameterSlider
                label="Carrier Amplitude Ac & Phase φc"
                value={config.carrierAmpAc}
                min={0.3}
                max={2.0}
                step={0.1}
                defaultValue={1.0}
                unit="V"
                precision={1}
                onChange={(v) => updateConfig((c) => ({ ...c, carrierAmpAc: v }))}
              />
            </div>

            <div className="space-y-3">
              <ParameterSlider
                label="Freq Sensitivity kf"
                value={config.kfHzPerV}
                min={20}
                max={400}
                step={10}
                defaultValue={160}
                unit="Hz/V"
                precision={0}
                onChange={(v) => updateConfig((c) => reconcilePllFmCoupling({ ...c, kfHzPerV: v }, 'kf'))}
              />
              <ParameterSlider
                label="Freq Deviation Δf = kf·Am"
                value={config.deltaFHz}
                min={20}
                max={480}
                step={10}
                defaultValue={160}
                unit="Hz"
                precision={0}
                onChange={(v) => updateConfig((c) => reconcilePllFmCoupling({ ...c, deltaFHz: v }, 'deltaF'))}
              />
              <ParameterSlider
                label="Modulation Index β = Δf / fm"
                value={config.beta}
                min={0.4}
                max={10.0}
                step={0.2}
                defaultValue={4.0}
                precision={2}
                onChange={(v) => updateConfig((c) => reconcilePllFmCoupling({ ...c, beta: v }, 'beta'))}
              />
            </div>
          </div>
        )}

        {controlTab === 'pll' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="ml-card rounded-xl border p-3 space-y-2.5">
              <div className="text-xs font-semibold text-[var(--ml-text-primary)]">Loop Filter Topology</div>
              <div className="ml-segmented !grid grid-cols-2 w-full">
                {(
                  [
                    { id: 'lag-lead', label: 'Lag-Lead' },
                    { id: 'active-pi', label: 'Active PI' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    data-active={config.filterTopology === opt.id}
                    onClick={() =>
                      updateConfig((c) => ({ ...c, filterTopology: opt.id as PllLoopFilterTopology }))
                    }
                    className="ml-segmented-tab !text-xs"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <ParameterSlider
                label="Loop Bandwidth fn"
                value={config.loopBandwidthHz}
                min={25}
                max={450}
                step={5}
                defaultValue={220}
                unit="Hz"
                precision={0}
                onChange={(v) => updateConfig((c) => ({ ...c, loopBandwidthHz: v }))}
              />
              <ParameterSlider
                label="Damping Factor ζ"
                value={config.dampingFactor}
                min={0.25}
                max={1.6}
                step={0.05}
                defaultValue={0.72}
                precision={2}
                onChange={(v) => updateConfig((c) => ({ ...c, dampingFactor: v }))}
              />
            </div>

            <div className="space-y-3">
              <ParameterSlider
                label="VCO Free Frequency f_free"
                value={config.vcoFreeFreqHz}
                min={800}
                max={3400}
                step={20}
                defaultValue={2000}
                unit="Hz"
                precision={0}
                onChange={(v) => updateConfig((c) => ({ ...c, vcoFreeFreqHz: v }))}
              />
              <ParameterSlider
                label="VCO Sensitivity Kv"
                value={config.kvHzPerV}
                min={200}
                max={1600}
                step={50}
                defaultValue={900}
                unit="Hz/V"
                precision={0}
                onChange={(v) => updateConfig((c) => ({ ...c, kvHzPerV: v }))}
              />
            </div>

            <div className="space-y-3">
              <ParameterSlider
                label="Phase Detector Gain Kd"
                value={config.kdVPerRad}
                min={0.4}
                max={2.5}
                step={0.1}
                defaultValue={1.2}
                unit="V/rad"
                precision={1}
                onChange={(v) => updateConfig((c) => ({ ...c, kdVPerRad: v }))}
              />
              <ParameterSlider
                label="Initial Carrier Phase φc"
                value={config.carrierPhaseRad}
                min={-3.14}
                max={3.14}
                step={0.1}
                defaultValue={0}
                unit="rad"
                precision={2}
                onChange={(v) => updateConfig((c) => ({ ...c, carrierPhaseRad: v }))}
              />
            </div>
          </div>
        )}

        {controlTab === 'channel' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="ml-card rounded-xl border p-3 space-y-2.5">
              <label className="flex items-center justify-between text-xs font-semibold text-[var(--ml-text-primary)] cursor-pointer">
                <span>Enable Channel AWGN</span>
                <input
                  type="checkbox"
                  checked={config.awgnEnabled}
                  onChange={(e) => updateConfig((c) => ({ ...c, awgnEnabled: e.target.checked }))}
                />
              </label>
              <div className={!config.awgnEnabled ? 'opacity-50 pointer-events-none' : ''}>
                <ParameterSlider
                  label="Input CNR (Pre-Detection)"
                  value={config.cnrDb}
                  min={0}
                  max={28}
                  step={1}
                  defaultValue={18}
                  unit="dB"
                  precision={0}
                  onChange={(v) => updateConfig((c) => ({ ...c, cnrDb: v }))}
                />
              </div>
              <label className="flex items-center justify-between text-xs text-[var(--ml-text-secondary)] cursor-pointer">
                <span>Front-End Bandpass Limiter</span>
                <input
                  type="checkbox"
                  checked={config.limiterEnabled}
                  onChange={(e) => updateConfig((c) => ({ ...c, limiterEnabled: e.target.checked }))}
                />
              </label>
            </div>

            <div className="ml-card rounded-xl border p-3 space-y-2.5 sm:col-span-2">
              <label className="flex items-center justify-between text-xs font-semibold text-[var(--ml-text-primary)] cursor-pointer">
                <span>Mid-Run Frequency Step Disturbance (Loss of Lock &amp; Reacquisition)</span>
                <input
                  type="checkbox"
                  checked={config.stepDisturbanceEnabled}
                  onChange={(e) =>
                    updateConfig((c) => ({
                      ...c,
                      stepDisturbanceEnabled: e.target.checked,
                      stepOffsetHz: e.target.checked && Math.abs(c.stepOffsetHz) < 100 ? 720 : c.stepOffsetHz,
                    }))
                  }
                />
              </label>
              <div className={!config.stepDisturbanceEnabled ? 'opacity-50 pointer-events-none' : ''}>
                <ParameterSlider
                  label="Temporary Frequency Step Δf_step (active 30%–62% of window)"
                  value={config.stepOffsetHz}
                  min={-1200}
                  max={1200}
                  step={40}
                  defaultValue={720}
                  unit="Hz"
                  precision={0}
                  onChange={(v) => updateConfig((c) => ({ ...c, stepOffsetHz: v }))}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 4. Synchronized Playback, Zoom/Pan & Time-Domain Multi-Plot Dashboard */}
      <div className="ml-panel rounded-xl border p-3.5 sm:p-4 space-y-3">
        <SimulationPlaybackBar
          compact={compactMobileMode}
          mode={playback.mode}
          onModeChange={playback.setMode}
          isPlaying={playback.isPlaying}
          onTogglePlay={playback.togglePlay}
          onRestart={playback.restart}
          onStepBackward={() => playback.stepBackward(8)}
          onStepForward={() => playback.stepForward(8)}
          speed={playback.speed}
          onSpeedChange={playback.setSpeed}
          totalSteps={viewLen}
          currentStep={playback.cursorIndex}
          onSeekStep={playback.scrubToIndex}
          seekLabel="Synchronized PLL timeline cursor"
          progressPct={viewLen > 1 ? (playback.cursorIndex / (viewLen - 1)) * 100 : 0}
          stageLabel={`PLL ${metrics.lockState.toUpperCase()} · fn=${config.loopBandwidthHz} Hz`}
          readoutText={
            cursorSample
              ? `t=${(cursorSample.t * 1000).toFixed(2)} ms · m=${cursorSample.message.toFixed(2)} V · m̂=${cursorSample.recoveredMessage.toFixed(2)} V · θe=${cursorSample.phaseErrorRad.toFixed(2)} rad`
              : 'Click any waveform to inspect synchronized cursor across all 4 graphs'
          }
        />

        {/* Shared Time-Axis Zoom & Pan Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] px-3 py-2 text-xs">
          <div className="flex items-center gap-2">
            <Crosshair className="h-3.5 w-3.5 text-[var(--ml-accent-text)]" aria-hidden="true" />
            <span className="font-semibold text-[var(--ml-text-primary)]">Synchronized Time Zoom:</span>
            <div className="ml-segmented">
              {([1, 2, 4] as const).map((z) => (
                <button
                  key={z}
                  type="button"
                  data-active={zoomFactor === z}
                  onClick={() => {
                    setZoomFactor(z);
                    if (z === 1) setPanFraction(0);
                  }}
                  className="ml-segmented-tab !px-2 !py-0.5 !text-[11px]"
                >
                  {z === 1 ? <ZoomOut className="inline h-3 w-3 mr-0.5" /> : <ZoomIn className="inline h-3 w-3 mr-0.5" />}
                  {z}×
                </button>
              ))}
            </div>
          </div>

          {zoomFactor > 1 && (
            <div className="flex items-center gap-2 min-w-[180px] flex-1 max-w-xs">
              <span className="text-[11px] text-[var(--ml-text-muted)]">Pan:</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={panFraction}
                onChange={(e) => setPanFraction(Number(e.target.value))}
                className="moged-slider flex-1"
                aria-label="Pan synchronized time window"
              />
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {renderSyncedTimePlot(
            '1. Original Message m(t) vs. Demodulated Output m̂(t)',
            'm(t) / m̂(t) in V',
            [
              {
                id: 'msg',
                label: 'm(t) original',
                color: chart.traceMessage,
                getVal: (i) => result.samples[i].message,
                dashed: true,
              },
              {
                id: 'rec',
                label: 'm̂(t) PLL recovered',
                color: chart.tracePrimary,
                getVal: (i) => result.samples[i].recoveredMessage,
                strokeWidth: 2.1,
              },
              ...(showRawControlOnMsgPlot
                ? [
                    {
                      id: 'vctrl',
                      label: 'raw v(t) [V]',
                      color: chart.traceFourier,
                      getVal: (i: number) => result.samples[i].controlVoltage,
                    },
                  ]
                : []),
            ]
          )}

          {renderSyncedTimePlot(
            '2. Instantaneous Frequency Tracking: f_i(t) vs. f_VCO(t)',
            'Frequency in Hz',
            [
              {
                id: 'fin',
                label: 'Input fi(t)',
                color: chart.traceMessage,
                getVal: (i) => result.samples[i].instInputFreqHz,
                dashed: true,
              },
              {
                id: 'fvco',
                label: 'VCO f_VCO(t)',
                color: chart.traceSecondary,
                getVal: (i) => result.samples[i].instVcoFreqHz,
                strokeWidth: 2.0,
              },
            ]
          )}

          {renderSyncedTimePlot(
            '3. Phase Error θₑ(t) = wrap(θ_in − θ_VCO)',
            'rad',
            [
              {
                id: 'pe',
                label: 'θₑ(t)',
                color: chart.traceFourier,
                getVal: (i) => result.samples[i].phaseErrorRad,
              },
            ],
            [-3.4, 3.4],
            [
              { y: Math.PI, label: '+π slip', color: '#e11d48' },
              { y: -Math.PI, label: '−π slip', color: '#e11d48' },
            ]
          )}

          {selectedBlock === 'phase-detector'
            ? renderSyncedTimePlot(
                '4. Phase Detector Output u_PD(t) (Diff + 2f_c Sum)',
                'Volts',
                [
                  {
                    id: 'pd',
                    label: 'u_PD(t)',
                    color: chart.traceFourier,
                    getVal: (i) => result.samples[i].phaseDetectorOut,
                    strokeWidth: 1.3,
                  },
                  {
                    id: 'vctrl-node',
                    label: 'Loop Filter v(t)',
                    color: chart.tracePrimary,
                    getVal: (i) => result.samples[i].controlVoltage,
                    strokeWidth: 2.0,
                  },
                ]
              )
            : renderSyncedTimePlot(
                '4. Noisy FM Input r(t) vs. VCO Output cos(θ_VCO)',
                'Volts',
                [
                  {
                    id: 'rf',
                    label: 'r(t) = s_FM + n(t)',
                    color: chart.traceSecondary,
                    getVal: (i) => result.samples[i].channelInput,
                    strokeWidth: 1.2,
                    opacity: 0.75,
                  },
                  {
                    id: 'vco',
                    label: 'VCO cos(θ_VCO)',
                    color: chart.tracePrimary,
                    getVal: (i) => result.samples[i].vcoSignal,
                    strokeWidth: 1.5,
                  },
                ]
              )}
        </div>
      </div>

      {/* 5. Threshold Curve, Spectrum & Bode Plots */}
      <div className="ml-panel rounded-xl border p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ml-text-primary)]">
            <Activity className="h-4 w-4 text-[var(--ml-accent-text)]" aria-hidden="true" />
            <span>Spectral, Loop-Filter &amp; Threshold Effect Analysis</span>
          </div>
          <div className="ml-segmented">
            {(
              [
                { id: 'threshold', label: 'Threshold SNR_out vs CNR' },
                { id: 'spectrum', label: 'FFT Spectrum' },
                { id: 'bode', label: 'Loop Filter & H_PLL(f)' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                data-active={analysisTab === t.id}
                onClick={() => setAnalysisTab(t.id)}
                className="ml-segmented-tab !text-xs"
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {analysisTab === 'threshold' && renderThresholdChart()}
        {analysisTab === 'spectrum' && renderSpectrumPlot()}
        {analysisTab === 'bode' && renderBodePlot()}
      </div>

      {/* 6. Quantitative Performance Metrics Grid */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
        <div className="ml-metric-tile">
          <div className="text-[11px] font-mono uppercase text-[var(--ml-text-muted)]">Recovered SNR</div>
          <div className="mt-0.5 font-mono text-base font-bold text-[var(--ml-accent-text)] tabular-nums">
            {metrics.recoveredSnrDb.toFixed(1)} dB
          </div>
        </div>
        <div className="ml-metric-tile">
          <div className="text-[11px] font-mono uppercase text-[var(--ml-text-muted)]">Correlation / MSE</div>
          <div className="mt-0.5 font-mono text-sm font-bold text-[var(--ml-text-primary)] tabular-nums">
            {metrics.recoveredCorrelation.toFixed(3)} / {metrics.recoveredMse.toFixed(4)}
          </div>
        </div>
        <div className="ml-metric-tile">
          <div className="text-[11px] font-mono uppercase text-[var(--ml-text-muted)]">Cycle Slips</div>
          <div className="mt-0.5 font-mono text-base font-bold text-[var(--ml-text-primary)] tabular-nums">
            {metrics.cycleSlipCount}
          </div>
        </div>
        <div className="ml-metric-tile">
          <div className="text-[11px] font-mono uppercase text-[var(--ml-text-muted)]">Acquisition Time</div>
          <div className="mt-0.5 font-mono text-base font-bold text-[var(--ml-text-primary)] tabular-nums">
            {metrics.acquisitionTimeMs !== null ? `${metrics.acquisitionTimeMs.toFixed(1)} ms` : 'Not locked'}
          </div>
        </div>
        <div className="ml-metric-tile">
          <div className="text-[11px] font-mono uppercase text-[var(--ml-text-muted)]">RMS Phase Error</div>
          <div className="mt-0.5 font-mono text-base font-bold text-[var(--ml-text-primary)] tabular-nums">
            {metrics.steadyStatePhaseErrorRmsRad.toFixed(3)} rad
          </div>
        </div>
        <div className="ml-metric-tile">
          <div className="text-[11px] font-mono uppercase text-[var(--ml-text-muted)]">Threshold Knee</div>
          <div className="mt-0.5 font-mono text-base font-bold text-[var(--ml-text-primary)] tabular-nums">
            ~{metrics.thresholdCnrEstimateDb} dB CNR
          </div>
        </div>
      </div>
    </div>
  );
}
