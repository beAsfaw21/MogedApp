import { useMemo, useState } from 'react';
import { AlertTriangle, FlaskConical, RefreshCw } from 'lucide-react';
import { useChartTheme } from '../../context/ThemeContext';
import { useSimulationPlayback } from '../../hooks/useSimulationPlayback';
import {
  type Ch4ModulationScheme,
  type Ch4WaveformType,
  type SsbSideband,
} from '../../simulation-engine/analogNoiseCore';
import {
  ANALOG_SCHEME_ORDER,
  createDefaultAnalogPerfConfig,
  GUIDED_EXPERIMENTS,
  runAnalogNoisePerformanceLab,
  runModulationParameterSweep,
  SCHEME_DISPLAY_META,
  type AnalogPerfConfig,
  type BasebandBwMode,
  type ComparisonBasis,
  type PerfSweepAxis,
} from '../../simulation-engine/analogNoisePerformanceLab';
import { MathFormula } from '../ui/MathFormula';
import { ParameterSlider } from '../ui/ParameterSlider';
import { SimulationPlaybackBar } from './SimulationPlaybackBar';

export interface AnalogNoisePerformancePanelProps {
  compactMobileMode?: boolean;
}

const WAVEFORM_OPTIONS: Array<{ id: Ch4WaveformType; label: string }> = [
  { id: 'sine', label: 'Sinusoidal' },
  { id: 'triangle', label: 'Triangular' },
  { id: 'pulse', label: 'Rectangular Pulse' },
  { id: 'square', label: 'Square Wave' },
];

export function AnalogNoisePerformancePanel({
  compactMobileMode = false,
}: AnalogNoisePerformancePanelProps = {}) {
  const chart = useChartTheme();
  const [config, setConfig] = useState<AnalogPerfConfig>(() =>
    createDefaultAnalogPerfConfig()
  );
  const [activePresetId, setActivePresetId] = useState<string>('exp-1-baseline');
  const [inspectedScheme, setInspectedScheme] = useState<Ch4ModulationScheme>('fm');
  const [sweepMetric, setSweepMetric] = useState<'postSnrDb' | 'measuredFom'>('postSnrDb');
  const [controlsTab, setControlsTab] = useState<'common' | 'schemes' | 'channel'>('common');

  const result = useMemo(() => runAnalogNoisePerformanceLab(config), [config]);
  const sweep = useMemo(() => runModulationParameterSweep(config), [config]);

  const activePreset = GUIDED_EXPERIMENTS.find((e) => e.id === activePresetId) ?? null;

  // Show ~3-4 message cycles in time window for crisp waveform inspection
  const targetWindowSec = Math.min(
    0.1,
    Math.max(0.04, 3.5 / Math.max(10, config.messageFreqHz))
  );
  const windowSamples = Math.min(
    result.sampleCount,
    Math.max(120, Math.round(targetWindowSec * result.sampleRateHz))
  );
  // Start slightly inside the steady-state interior (skip initial 5% edge)
  const windowOffset = Math.min(
    Math.max(0, result.sampleCount - windowSamples),
    Math.floor(result.sampleCount * 0.08)
  );

  const playback = useSimulationPlayback({
    totalSteps: Math.max(1, windowSamples),
    stepsPerSecond: Math.max(30, Math.round(windowSamples / 5)),
    defaultMode: 'dynamic',
    wrap: true,
    initialStep: 0,
    fpsCap: 30,
  });

  const isDynamic = playback.mode === 'dynamic';
  const activeLocalIdx = isDynamic
    ? Math.min(windowSamples - 1, playback.cursorIndex)
    : null;
  const activeGlobalIdx = activeLocalIdx !== null ? windowOffset + activeLocalIdx : null;

  const inspectedMetrics =
    result.schemes.find((s) => s.scheme === inspectedScheme) ?? result.schemes[0];
  const inspectedWaveforms = result.waveformsByScheme[inspectedScheme];

  const schemeColor = (s: Ch4ModulationScheme) =>
    chart.mode === 'dark'
      ? SCHEME_DISPLAY_META[s].colorDark
      : SCHEME_DISPLAY_META[s].colorLight;

  const updateConfig = (updater: (prev: AnalogPerfConfig) => AnalogPerfConfig) => {
    setActivePresetId('');
    setConfig(updater);
  };

  const applyPreset = (presetId: string) => {
    const found = GUIDED_EXPERIMENTS.find((p) => p.id === presetId);
    if (!found) return;
    setActivePresetId(found.id);
    setInspectedScheme(found.inspectedScheme);
    setConfig({
      ...createDefaultAnalogPerfConfig(),
      ...found.patch,
    });
  };

  // Render Grouped SNR Bar Chart (Pre-detection, Post-detection, Reference SNR in dB)
  const renderSnrBarChart = () => {
    const W = 560;
    const H = compactMobileMode ? 220 : 250;
    const padL = 46;
    const padR = 16;
    const padT = 22;
    const padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const allVals: number[] = [];
    for (const s of result.schemes) {
      allVals.push(s.preDetectionSnrDb, s.postDetectionSnrDb, s.referenceSnrDb);
    }
    const minVal = Math.min(-5, Math.floor(Math.min(...allVals) / 5) * 5);
    const maxVal = Math.max(25, Math.ceil(Math.max(...allVals) / 5) * 5 + 5);
    const toY = (db: number) =>
      padT + ((maxVal - db) / Math.max(1, maxVal - minVal)) * plotH;
    const zeroY = toY(0);

    const groupW = plotW / result.schemes.length;
    const barW = Math.min(20, (groupW - 14) / 3);

    const gridTicks: number[] = [];
    const stepDb = maxVal - minVal > 45 ? 15 : 10;
    for (let db = Math.ceil(minVal / stepDb) * stepDb; db <= maxVal; db += stepDb) {
      gridTicks.push(db);
    }

    return (
      <div className="ml-panel rounded-xl border p-3.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-bold text-[var(--ml-text-primary)]">
            Pre-Detection, Post-Detection &amp; Reference SNR (dB)
          </h4>
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--ml-text-muted)]">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-xs" style={{ background: chart.traceSecondary }} />
              SNR_pre
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-xs" style={{ background: chart.tracePrimary }} />
              SNR_post
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-xs" style={{ background: chart.traceDemod }} />
              SNR_ref
            </span>
          </div>
        </div>

        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full rounded-lg border border-[var(--ml-border-subtle)]"
          style={{ background: chart.plotBg }}
        >
          {gridTicks.map((db) => {
            const gy = toY(db);
            return (
              <g key={db}>
                <line
                  x1={padL}
                  y1={gy}
                  x2={padL + plotW}
                  y2={gy}
                  stroke={db === 0 ? chart.axis : chart.grid}
                  strokeDasharray={db === 0 ? undefined : '3 3'}
                />
                <text
                  x={padL - 6}
                  y={gy + 3}
                  textAnchor="end"
                  fill={chart.tick}
                  fontSize={10}
                  fontFamily="monospace"
                >
                  {db}
                </text>
              </g>
            );
          })}

          {result.schemes.map((s, idx) => {
            const cx = padL + (idx + 0.5) * groupW;
            const bars = [
              { val: s.preDetectionSnrDb, color: chart.traceSecondary, x: cx - 1.5 * barW - 2 },
              { val: s.postDetectionSnrDb, color: chart.tracePrimary, x: cx - 0.5 * barW },
              { val: s.referenceSnrDb, color: chart.traceDemod, x: cx + 0.5 * barW + 2 },
            ];
            return (
              <g key={s.scheme}>
                {bars.map((b, bi) => {
                  const yTop = Math.min(zeroY, toY(b.val));
                  const barH = Math.max(2, Math.abs(toY(b.val) - zeroY));
                  return (
                    <rect
                      key={bi}
                      x={b.x}
                      y={yTop}
                      width={barW}
                      height={barH}
                      rx={2}
                      fill={b.color}
                    />
                  );
                })}
                <text
                  x={cx}
                  y={H - 10}
                  textAnchor="middle"
                  fill={chart.textPrimary}
                  fontSize={11}
                  fontWeight={600}
                >
                  {SCHEME_DISPLAY_META[s.scheme].shortLabel}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    );
  };

  // Render Separate FOM Bar Chart (Linear Ratio)
  const renderFomBarChart = () => {
    const W = 520;
    const H = compactMobileMode ? 220 : 250;
    const padL = 48;
    const padR = 16;
    const padT = 22;
    const padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    let maxFom = 1.5;
    for (const s of result.schemes) {
      if (s.measuredFom > maxFom) maxFom = s.measuredFom;
      if (s.theoreticalFom.applicable && (s.theoreticalFom.value ?? 0) > maxFom) {
        maxFom = s.theoreticalFom.value ?? 0;
      }
    }
    maxFom *= 1.15;

    const toY = (val: number) => padT + (1 - val / Math.max(1e-6, maxFom)) * plotH;
    const groupW = plotW / result.schemes.length;
    const barW = Math.min(24, (groupW - 16) / 2);

    return (
      <div className="ml-panel rounded-xl border p-3.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-bold text-[var(--ml-text-primary)]">
            Figure of Merit (FOM = SNR_post / SNR_ref, Linear)
          </h4>
          <div className="flex items-center gap-3 text-[11px] text-[var(--ml-text-muted)]">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-xs" style={{ background: chart.tracePrimary }} />
              Measured
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-xs" style={{ background: chart.traceEnvelope }} />
              Theoretical (when valid)
            </span>
          </div>
        </div>

        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full rounded-lg border border-[var(--ml-border-subtle)]"
          style={{ background: chart.plotBg }}
        >
          {[0.25, 0.5, 0.75, 1.0].map((frac) => {
            const val = frac * maxFom;
            const gy = toY(val);
            return (
              <g key={frac}>
                <line
                  x1={padL}
                  y1={gy}
                  x2={padL + plotW}
                  y2={gy}
                  stroke={chart.grid}
                  strokeDasharray="3 3"
                />
                <text
                  x={padL - 6}
                  y={gy + 3}
                  textAnchor="end"
                  fill={chart.tick}
                  fontSize={10}
                  fontFamily="monospace"
                >
                  {val >= 10 ? val.toFixed(0) : val.toFixed(1)}
                </text>
              </g>
            );
          })}
          {/* Reference unity line FOM = 1 */}
          <line
            x1={padL}
            y1={toY(1)}
            x2={padL + plotW}
            y2={toY(1)}
            stroke={chart.axis}
            strokeDasharray="5 3"
          />

          {result.schemes.map((s, idx) => {
            const cx = padL + (idx + 0.5) * groupW;
            const measY = toY(s.measuredFom);
            const measH = Math.max(2, padT + plotH - measY);
            const theoVal = s.theoreticalFom.applicable ? s.theoreticalFom.value : null;
            const theoY = theoVal !== null ? toY(theoVal) : null;
            const theoH = theoY !== null ? Math.max(2, padT + plotH - theoY) : 0;

            return (
              <g key={s.scheme}>
                <rect
                  x={theoVal !== null ? cx - barW - 2 : cx - barW / 2}
                  y={measY}
                  width={barW}
                  height={measH}
                  rx={2}
                  fill={schemeColor(s.scheme)}
                />
                {theoY !== null && (
                  <rect
                    x={cx + 2}
                    y={theoY}
                    width={barW}
                    height={theoH}
                    rx={2}
                    fill={chart.traceEnvelope}
                    opacity={0.75}
                  />
                )}
                <text
                  x={cx}
                  y={measY - 4}
                  textAnchor="middle"
                  fill={chart.tick}
                  fontSize={9}
                  fontFamily="monospace"
                >
                  {s.measuredFom >= 10 ? s.measuredFom.toFixed(1) : s.measuredFom.toFixed(2)}
                </text>
                <text
                  x={cx}
                  y={H - 10}
                  textAnchor="middle"
                  fill={chart.textPrimary}
                  fontSize={11}
                  fontWeight={600}
                >
                  {SCHEME_DISPLAY_META[s.scheme].shortLabel}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    );
  };

  // Parameter Sweep Line Plot
  const renderSweepChart = () => {
    const W = 720;
    const H = compactMobileMode ? 220 : 255;
    const padL = 52;
    const padR = 18;
    const padT = 18;
    const padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const pts = sweep.points;
    let yMin = sweepMetric === 'postSnrDb' ? 0 : 0;
    let yMax = sweepMetric === 'postSnrDb' ? 30 : 2;

    if (sweepMetric === 'postSnrDb') {
      const vals: number[] = [];
      for (const p of pts) {
        for (const s of ANALOG_SCHEME_ORDER) vals.push(p.byScheme[s].postSnrDb);
      }
      yMin = Math.floor(Math.min(...vals) / 5) * 5;
      yMax = Math.ceil(Math.max(...vals) / 5) * 5 + 3;
    } else {
      for (const p of pts) {
        for (const s of ANALOG_SCHEME_ORDER) {
          const v = p.byScheme[s].measuredFom;
          if (v > yMax) yMax = v;
        }
      }
      yMax *= 1.12;
    }

    const toX = (idx: number) =>
      padL + (idx / Math.max(1, pts.length - 1)) * plotW;
    const toY = (val: number) =>
      padT + ((yMax - val) / Math.max(1e-6, yMax - yMin)) * plotH;

    return (
      <div className="ml-card rounded-2xl border p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base sm:text-lg font-bold text-[var(--ml-text-primary)]">
              Parameter Sweep Across All 5 Modulation Schemes
            </h3>
            <p className="text-xs text-[var(--ml-text-muted)]">
              Sweeping {sweep.axisLabel} while holding remaining channel &amp; message settings constant.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Sweep parameter"
              value={config.sweepAxis}
              onChange={(e) =>
                updateConfig((c) => ({
                  ...c,
                  sweepAxis: e.target.value as PerfSweepAxis,
                }))
              }
              className="ml-select !min-h-[34px] !py-1 text-xs"
            >
              <option value="fm-dev">FM Deviation Δf</option>
              <option value="pm-dev">PM Deviation Δφ</option>
              <option value="am-index">AM Index μ</option>
              <option value="attenuation">Attenuation A_dB</option>
              <option value="noise-psd">Noise PSD N₀/2</option>
            </select>

            <div className="ml-segmented">
              <button
                type="button"
                data-active={sweepMetric === 'postSnrDb'}
                onClick={() => setSweepMetric('postSnrDb')}
                className="ml-segmented-tab !min-h-[34px] !px-2.5 !text-xs"
              >
                Post-Det SNR (dB)
              </button>
              <button
                type="button"
                data-active={sweepMetric === 'measuredFom'}
                onClick={() => setSweepMetric('measuredFom')}
                className="ml-segmented-tab !min-h-[34px] !px-2.5 !text-xs"
              >
                Measured FOM
              </button>
            </div>
          </div>
        </div>

        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full rounded-lg border border-[var(--ml-border-subtle)]"
          style={{ background: chart.plotBg }}
        >
          {[0.2, 0.4, 0.6, 0.8].map((frac) => {
            const val = yMin + frac * (yMax - yMin);
            const gy = toY(val);
            return (
              <g key={frac}>
                <line
                  x1={padL}
                  y1={gy}
                  x2={padL + plotW}
                  y2={gy}
                  stroke={chart.grid}
                  strokeDasharray="3 3"
                />
                <text
                  x={padL - 6}
                  y={gy + 3}
                  textAnchor="end"
                  fill={chart.tick}
                  fontSize={10}
                  fontFamily="monospace"
                >
                  {val.toFixed(sweepMetric === 'postSnrDb' ? 0 : 1)}
                </text>
              </g>
            );
          })}

          {ANALOG_SCHEME_ORDER.map((scheme) => {
            const path = pts
              .map((p, idx) => {
                const v =
                  sweepMetric === 'postSnrDb'
                    ? p.byScheme[scheme].postSnrDb
                    : p.byScheme[scheme].measuredFom;
                const x = toX(idx).toFixed(1);
                const y = toY(v).toFixed(1);
                return idx === 0 ? `M ${x} ${y}` : `L ${x} ${y}`;
              })
              .join(' ');
            const color = schemeColor(scheme);
            return (
              <g key={scheme}>
                <path d={path} fill="none" stroke={color} strokeWidth={2.2} />
                {pts.map((p, idx) => {
                  const v =
                    sweepMetric === 'postSnrDb'
                      ? p.byScheme[scheme].postSnrDb
                      : p.byScheme[scheme].measuredFom;
                  return (
                    <circle
                      key={idx}
                      cx={toX(idx)}
                      cy={toY(v)}
                      r={3}
                      fill={color}
                    />
                  );
                })}
              </g>
            );
          })}

          {pts.map((p, idx) => (
            <text
              key={idx}
              x={toX(idx)}
              y={H - 10}
              textAnchor="middle"
              fill={chart.tick}
              fontSize={10}
              fontFamily="monospace"
            >
              {p.paramValue}
            </text>
          ))}
        </svg>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          {ANALOG_SCHEME_ORDER.map((s) => (
            <span key={s} className="inline-flex items-center gap-1.5 font-medium">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ background: schemeColor(s) }}
              />
              {SCHEME_DISPLAY_META[s].shortLabel}
            </span>
          ))}
        </div>
      </div>
    );
  };

  // Synchronized time waveform renderer for inspected scheme
  const renderInspectedWaveforms = () => {
    const lanes: Array<{
      id: string;
      label: string;
      data: number[];
      overlay?: number[];
      color: string;
      overlayColor?: string;
    }> = [
      {
        id: 'msg',
        label:
          config.waveform === 'pulse'
            ? 'Message Signal m(t) (Unipolar Source [0, Aₘ])'
            : 'Message Signal m(t)',
        data: result.messageRaw,
        color: chart.traceMessage,
      },
      {
        id: 'tx',
        label: `${inspectedMetrics.label} Modulated s(t)`,
        data: inspectedWaveforms.transmitted,
        color: chart.tracePrimary,
      },
      {
        id: 'rx',
        label: `Received Noisy Signal r(t) = a·s(t) + n(t) (SNR_pre = ${inspectedMetrics.preDetectionSnrDb.toFixed(1)} dB)`,
        data: inspectedWaveforms.received,
        overlay: inspectedWaveforms.noise,
        color: chart.traceFourier,
        overlayColor: chart.traceDemod,
      },
      {
        id: 'rec',
        label: `Recovered m̂(t) vs Clean Message Target (SNR_post = ${inspectedMetrics.postDetectionSnrDb.toFixed(1)} dB)`,
        data: inspectedWaveforms.demodulatedNoisy,
        overlay: result.messageAc,
        color: chart.traceDemod,
        overlayColor: chart.traceMessage,
      },
    ];

    const W = 700;
    const H = compactMobileMode ? 84 : 94;
    const padL = 42;
    const padR = 12;
    const padY = 10;
    const plotW = W - padL - padR;
    const plotH = H - 2 * padY;
    const stride = Math.max(1, Math.floor(windowSamples / 360));

    return (
      <div className="space-y-2.5">
        {lanes.map((lane) => {
          let maxAbs = 0.25;
          for (let i = 0; i < windowSamples; i++) {
            const g = windowOffset + i;
            const v1 = Math.abs(lane.data[g]);
            const v2 = lane.overlay ? Math.abs(lane.overlay[g]) : 0;
            if (v1 > maxAbs) maxAbs = v1;
            if (v2 > maxAbs) maxAbs = v2;
          }
          maxAbs *= 1.12;
          const toX = (localIdx: number) =>
            padL + (localIdx / Math.max(1, windowSamples - 1)) * plotW;
          const toY = (v: number) =>
            padY + ((maxAbs - v) / (2 * maxAbs)) * plotH;

          const buildPath = (arr: number[]) => {
            let p = '';
            for (let i = 0; i < windowSamples; i += stride) {
              const x = toX(i).toFixed(1);
              const y = toY(arr[windowOffset + i]).toFixed(1);
              p += i === 0 ? `M ${x} ${y}` : ` L ${x} ${y}`;
            }
            return p;
          };

          const cursorX = activeLocalIdx !== null ? toX(activeLocalIdx) : null;
          const cursorY =
            activeGlobalIdx !== null ? toY(lane.data[activeGlobalIdx]) : null;

          return (
            <div
              key={lane.id}
              className="ml-panel rounded-xl border p-2.5"
            >
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[var(--ml-text-primary)]">
                  {lane.label}
                </span>
                {activeGlobalIdx !== null && (
                  <span className="font-mono text-[var(--ml-accent-text)] tabular-nums">
                    {lane.data[activeGlobalIdx].toFixed(3)} V
                  </span>
                )}
              </div>
              <svg
                viewBox={`0 0 ${W} ${H}`}
                className="w-full rounded-lg"
                style={{ background: chart.plotBg }}
              >
                <line
                  x1={padL}
                  y1={toY(0)}
                  x2={padL + plotW}
                  y2={toY(0)}
                  stroke={chart.axis}
                  strokeDasharray="3 3"
                />
                {lane.overlay && (
                  <path
                    d={buildPath(lane.overlay)}
                    fill="none"
                    stroke={lane.overlayColor}
                    strokeWidth={1.3}
                    opacity={0.7}
                  />
                )}
                <path
                  d={buildPath(lane.data)}
                  fill="none"
                  stroke={lane.color}
                  strokeWidth={1.7}
                />
                {cursorX !== null && cursorY !== null && (
                  <>
                    <line
                      x1={cursorX}
                      y1={4}
                      x2={cursorX}
                      y2={H - 4}
                      stroke={chart.crosshair}
                      strokeWidth={1.2}
                    />
                    <circle cx={cursorX} cy={cursorY} r={3.5} fill={lane.color} />
                  </>
                )}
              </svg>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Guided Experiments Presets */}
      <div className="ml-card rounded-2xl border p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <FlaskConical className="h-4 w-4 text-[var(--ml-accent-text)]" aria-hidden="true" />
            <h3 className="font-display text-sm sm:text-base font-bold text-[var(--ml-text-primary)]">
              Guided Experiments (10 Presets)
            </h3>
          </div>
          <button
            type="button"
            onClick={() => applyPreset('exp-1-baseline')}
            className="ml-btn-secondary !min-h-[34px] !px-3 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset to Baseline
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {GUIDED_EXPERIMENTS.map((exp) => (
            <button
              key={exp.id}
              type="button"
              onClick={() => applyPreset(exp.id)}
              aria-pressed={activePresetId === exp.id}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                activePresetId === exp.id
                  ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)] font-semibold'
                  : 'border-[var(--ml-border)] bg-[var(--ml-bg-surface)] text-[var(--ml-text-body)] hover:border-[var(--ml-border-strong)]'
              }`}
            >
              {exp.title}
            </button>
          ))}
        </div>

        {activePreset && (
          <div className="ml-panel rounded-xl border p-3 text-xs leading-relaxed text-[var(--ml-text-body)]">
            <p>
              <strong className="text-[var(--ml-text-primary)]">{activePreset.title}:</strong>{' '}
              {activePreset.objective}
            </p>
            <p className="mt-1 text-[var(--ml-text-muted)]">
              <strong>Expected Observation:</strong> {activePreset.expectedObservation}
            </p>
          </div>
        )}
      </div>

      {/* Parameter Controls */}
      <div className="ml-card rounded-2xl border p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="ml-segmented">
            <button
              type="button"
              data-active={controlsTab === 'common'}
              onClick={() => setControlsTab('common')}
              className="ml-segmented-tab !min-h-[36px]"
            >
              Message &amp; Carrier
            </button>
            <button
              type="button"
              data-active={controlsTab === 'schemes'}
              onClick={() => setControlsTab('schemes')}
              className="ml-segmented-tab !min-h-[36px]"
            >
              Modulation Parameters
            </button>
            <button
              type="button"
              data-active={controlsTab === 'channel'}
              onClick={() => setControlsTab('channel')}
              className="ml-segmented-tab !min-h-[36px]"
            >
              Channel, Attenuation &amp; Rx BW
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[var(--ml-accent-text)]">
            <span>β_FM = {result.derivedBetaFm.toFixed(2)}</span>
            <span>·</span>
            <span>β_PM = {result.derivedBetaPm.toFixed(2)} rad</span>
            <span>·</span>
            <span>μ_AM = {config.amModulationIndex.toFixed(2)}</span>
          </div>
        </div>

        {controlsTab === 'common' && (
          <div className="space-y-4">
            <div className="ml-segmented">
              {WAVEFORM_OPTIONS.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  data-active={config.waveform === w.id}
                  onClick={() =>
                    updateConfig((c) => ({ ...c, waveform: w.id }))
                  }
                  className="ml-segmented-tab !min-h-[36px]"
                >
                  {w.label}
                </button>
              ))}
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <ParameterSlider
                label="Message Amplitude (Aₘ)"
                value={config.messageAmplitude}
                min={0.2}
                max={2.0}
                step={0.1}
                defaultValue={1.0}
                unit="V"
                precision={1}
                onChange={(v) =>
                  updateConfig((c) => ({ ...c, messageAmplitude: v }))
                }
              />
              <ParameterSlider
                label="Message Frequency (fₘ)"
                value={config.messageFreqHz}
                min={20}
                max={120}
                step={2}
                defaultValue={50}
                unit="Hz"
                precision={0}
                onChange={(v) =>
                  updateConfig((c) => ({ ...c, messageFreqHz: v }))
                }
              />
              <ParameterSlider
                label="Carrier Frequency (f_c)"
                value={config.carrierFreqHz}
                min={1200}
                max={4800}
                step={200}
                defaultValue={2400}
                unit="Hz"
                precision={0}
                onChange={(v) =>
                  updateConfig((c) => ({ ...c, carrierFreqHz: v }))
                }
              />
              {(config.waveform === 'pulse' || config.waveform === 'square') && (
                <ParameterSlider
                  label="Duty Cycle"
                  value={config.dutyCycle}
                  min={0.1}
                  max={0.9}
                  step={0.05}
                  defaultValue={0.5}
                  precision={2}
                  onChange={(v) => updateConfig((c) => ({ ...c, dutyCycle: v }))}
                />
              )}
            </div>
          </div>
        )}

        {controlsTab === 'schemes' && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <ParameterSlider
              label="AM Modulation Index (μ)"
              value={config.amModulationIndex}
              min={0.1}
              max={1.6}
              step={0.05}
              defaultValue={0.8}
              precision={2}
              hint={
                config.amModulationIndex > 1
                  ? 'Overmodulated (μ > 1)'
                  : 'Linear envelope region'
              }
              onChange={(v) =>
                updateConfig((c) => ({ ...c, amModulationIndex: v }))
              }
            />
            <div className="ml-panel rounded-xl border p-3.5 space-y-2.5">
              <span className="text-sm font-medium text-[var(--ml-text-primary)]">
                SSB Sideband Selection
              </span>
              <div className="ml-segmented">
                {(['usb', 'lsb'] as SsbSideband[]).map((sb) => (
                  <button
                    key={sb}
                    type="button"
                    data-active={config.ssbSideband === sb}
                    onClick={() => updateConfig((c) => ({ ...c, ssbSideband: sb }))}
                    className="ml-segmented-tab !min-h-[34px] !text-xs"
                  >
                    {sb.toUpperCase()}
                  </button>
                ))}
              </div>
              <p className="text-xs text-[var(--ml-text-muted)]">
                Hilbert phasing removes the unwanted sideband and carrier.
              </p>
            </div>
            <ParameterSlider
              label="PM Peak Deviation (Δφ)"
              value={config.pmPeakDeviationRad}
              min={0.4}
              max={4.5}
              step={0.1}
              defaultValue={2.0}
              unit="rad"
              precision={1}
              hint={`β_PM = ${result.derivedBetaPm.toFixed(2)} rad`}
              onChange={(v) =>
                updateConfig((c) => ({ ...c, pmPeakDeviationRad: v }))
              }
            />
            <ParameterSlider
              label="FM Peak Deviation (Δf)"
              value={config.fmPeakDeviationHz}
              min={40}
              max={600}
              step={10}
              defaultValue={250}
              unit="Hz"
              precision={0}
              hint={`β_FM = Δf / fₘ = ${result.derivedBetaFm.toFixed(2)}`}
              onChange={(v) =>
                updateConfig((c) => ({ ...c, fmPeakDeviationHz: v }))
              }
            />
          </div>
        )}

        {controlsTab === 'channel' && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <ParameterSlider
              label="Channel Attenuation (A_dB)"
              value={config.attenuationDb}
              min={0}
              max={24}
              step={0.5}
              defaultValue={0}
              unit="dB"
              precision={1}
              hint="Applied once to s(t) at receiver input; N₀ stays fixed."
              onChange={(v) => updateConfig((c) => ({ ...c, attenuationDb: v }))}
            />
            <ParameterSlider
              label="Noise PSD (N₀ / 2)"
              value={Number((config.twoSidedPsdWPerHz * 1e5).toFixed(2))}
              min={0.2}
              max={15}
              step={0.2}
              defaultValue={1.0}
              unit="×10⁻⁵ W/Hz"
              precision={2}
              onChange={(v) =>
                updateConfig((c) => ({ ...c, twoSidedPsdWPerHz: v * 1e-5 }))
              }
            />
            <div className="ml-panel rounded-xl border p-3.5 space-y-2">
              <span className="text-sm font-medium text-[var(--ml-text-primary)]">
                Power Comparison Basis
              </span>
              <div className="ml-segmented">
                {(
                  [
                    { id: 'equal-rx-power', label: 'Equal S_R' },
                    { id: 'equal-pre-snr', label: 'Equal SNR_pre' },
                  ] as Array<{ id: ComparisonBasis; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    data-active={config.comparisonBasis === opt.id}
                    onClick={() =>
                      updateConfig((c) => ({ ...c, comparisonBasis: opt.id }))
                    }
                    className="ml-segmented-tab !min-h-[32px] !px-2 !text-xs"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-[var(--ml-text-muted)]">
                Standard benchmarks hold S_R equal; Equal SNR_pre scales S_R by B_T.
              </p>
            </div>

            <div className="ml-panel rounded-xl border p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-[var(--ml-text-primary)]">
                  Rx Baseband BW (W)
                </span>
                <div className="ml-segmented">
                  {(['auto', 'manual'] as BasebandBwMode[]).map((bm) => (
                    <button
                      key={bm}
                      type="button"
                      data-active={config.basebandBwMode === bm}
                      onClick={() =>
                        updateConfig((c) => ({ ...c, basebandBwMode: bm }))
                      }
                      className="ml-segmented-tab !min-h-[28px] !px-2 !text-[11px]"
                    >
                      {bm === 'auto' ? 'Auto' : 'Manual'}
                    </button>
                  ))}
                </div>
              </div>
              {config.basebandBwMode === 'manual' ? (
                <ParameterSlider
                  variant="compact"
                  label="Manual W"
                  value={config.manualBasebandBwHz}
                  min={20}
                  max={400}
                  step={10}
                  defaultValue={100}
                  unit="Hz"
                  precision={0}
                  onChange={(v) =>
                    updateConfig((c) => ({ ...c, manualBasebandBwHz: v }))
                  }
                />
              ) : (
                <p className="text-xs text-[var(--ml-text-muted)]">
                  Matched to waveform BW: W = {result.schemes[0].basebandBandwidthHz} Hz
                </p>
              )}
              <div className="flex items-center gap-2 pt-1">
                <label
                  htmlFor="perf-seed-input"
                  className="text-xs text-[var(--ml-text-muted)]"
                >
                  Seed:
                </label>
                <input
                  id="perf-seed-input"
                  type="number"
                  value={config.seed}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    if (Number.isFinite(n)) {
                      updateConfig((c) => ({ ...c, seed: Math.round(n) }));
                    }
                  }}
                  className="ml-input w-24 !py-1 font-mono text-xs"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Quantitative Comparison Table */}
      <div className="ml-card rounded-2xl border p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base sm:text-lg font-bold text-[var(--ml-text-primary)]">
            Side-by-Side Analog Modulation Performance Table
          </h3>
          <span className="text-xs text-[var(--ml-text-muted)]">
            FOM = SNR_post / SNR_ref (linear ratio), where SNR_ref = S_R / (N₀W)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[var(--ml-border)] text-[var(--ml-text-muted)]">
                <th className="py-2 pr-3 font-semibold">Scheme</th>
                <th className="py-2 pr-3 font-semibold">Ch. BW B_T</th>
                <th className="py-2 pr-3 font-semibold">SNR_pre (dB)</th>
                <th className="py-2 pr-3 font-semibold">SNR_post (dB)</th>
                <th className="py-2 pr-3 font-semibold">SNR_ref (dB)</th>
                <th className="py-2 pr-3 font-semibold">Measured FOM</th>
                <th className="py-2 pr-3 font-semibold">Theoretical FOM</th>
                <th className="py-2 font-semibold">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ml-border-subtle)] font-mono text-xs">
              {result.schemes.map((s) => (
                <tr
                  key={s.scheme}
                  className={
                    inspectedScheme === s.scheme
                      ? 'bg-[var(--ml-accent-soft)]/55'
                      : undefined
                  }
                >
                  <td className="py-2.5 pr-3 font-sans">
                    <div className="font-semibold text-[var(--ml-text-primary)]">
                      {s.label}
                    </div>
                    <div className="text-[11px] text-[var(--ml-text-muted)]">
                      {s.demodMethod}
                    </div>
                  </td>
                  <td className="py-2.5 pr-3 tabular-nums">
                    {Math.round(s.channelBandwidthHz)} Hz
                  </td>
                  <td className="py-2.5 pr-3 tabular-nums">
                    {s.preDetectionSnrDb.toFixed(2)}
                    {!s.isAboveThreshold && (
                      <span className="ml-1 text-amber-500" title="Below ~10 dB threshold">
                        *
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 pr-3 font-semibold text-[var(--ml-accent-text)] tabular-nums">
                    {s.postDetectionSnrDb.toFixed(2)}
                  </td>
                  <td className="py-2.5 pr-3 tabular-nums">
                    {s.referenceSnrDb.toFixed(2)}
                  </td>
                  <td className="py-2.5 pr-3 font-semibold tabular-nums">
                    {s.measuredFom.toFixed(3)}
                  </td>
                  <td className="py-2.5 pr-3 font-sans">
                    {s.theoreticalFom.applicable && s.theoreticalFom.value !== null ? (
                      <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                        {s.theoreticalFom.value.toFixed(3)}{' '}
                        <span className="text-[11px] text-[var(--ml-text-muted)]">
                          (<MathFormula latex={s.theoreticalFom.formulaLatex} />)
                        </span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-300">
                        <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                        {s.theoreticalFom.reasonIfInapplicable}
                      </span>
                    )}
                  </td>
                  <td className="py-2.5">
                    <button
                      type="button"
                      onClick={() => setInspectedScheme(s.scheme)}
                      className={`rounded-md border px-2 py-1 font-sans text-xs font-medium cursor-pointer ${
                        inspectedScheme === s.scheme
                          ? 'border-[var(--ml-accent)] bg-[var(--ml-accent)] text-[var(--ml-on-accent)]'
                          : 'border-[var(--ml-border)] bg-[var(--ml-bg-surface)] text-[var(--ml-text-body)]'
                      }`}
                    >
                      {inspectedScheme === s.scheme ? 'Inspecting' : 'View'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Grouped SNR Chart + Separate Linear FOM Chart */}
      <div className="grid gap-5 lg:grid-cols-2">
        {renderSnrBarChart()}
        {renderFomBarChart()}
      </div>

      {/* Parameter Sweep Chart */}
      {renderSweepChart()}

      {/* Dynamic / Static Waveform Inspection for Selected Scheme */}
      <div className="ml-card rounded-2xl border p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base sm:text-lg font-bold text-[var(--ml-text-primary)]">
              Waveform Inspection: {inspectedMetrics.label}
            </h3>
            <p className="text-xs text-[var(--ml-text-muted)]">
              Pre-detection SNR = {inspectedMetrics.preDetectionSnrDb.toFixed(2)} dB ·
              Post-detection SNR = {inspectedMetrics.postDetectionSnrDb.toFixed(2)} dB ·
              Measured FOM = {inspectedMetrics.measuredFom.toFixed(3)}
            </p>
          </div>
          <div className="ml-segmented">
            {ANALOG_SCHEME_ORDER.map((s) => (
              <button
                key={s}
                type="button"
                data-active={inspectedScheme === s}
                onClick={() => setInspectedScheme(s)}
                className="ml-segmented-tab !min-h-[34px] !px-2.5 !text-xs"
              >
                {SCHEME_DISPLAY_META[s].shortLabel}
              </button>
            ))}
          </div>
        </div>

        <SimulationPlaybackBar
          mode={playback.mode}
          onModeChange={playback.setMode}
          isPlaying={playback.isPlaying}
          onTogglePlay={playback.togglePlay}
          onRestart={playback.restart}
          onStepBackward={() => playback.stepBackward(4)}
          onStepForward={() => playback.stepForward(4)}
          speed={playback.speed}
          onSpeedChange={playback.setSpeed}
          totalSteps={Math.max(1, windowSamples)}
          currentStep={playback.cursorIndex}
          onSeekStep={playback.scrubToIndex}
          seekLabel="Scrub demodulation comparison timeline"
          compact={compactMobileMode}
          stageLabel={
            activeGlobalIdx !== null
              ? `${SCHEME_DISPLAY_META[inspectedScheme].shortLabel} · t = ${(result.timeSec[activeGlobalIdx] * 1000).toFixed(2)} ms`
              : `${SCHEME_DISPLAY_META[inspectedScheme].shortLabel} Static View`
          }
          readoutText={
            activeGlobalIdx !== null
              ? `m=${result.messageAc[activeGlobalIdx].toFixed(2)}V · r=${inspectedWaveforms.received[activeGlobalIdx].toFixed(2)}V · m̂=${inspectedWaveforms.demodulatedNoisy[activeGlobalIdx].toFixed(2)}V`
              : `FOM = ${inspectedMetrics.measuredFom.toFixed(3)}`
          }
        />

        {renderInspectedWaveforms()}
      </div>
    </div>
  );
}
