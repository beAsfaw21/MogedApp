import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, RefreshCw } from 'lucide-react';
import { useChartTheme } from '../../context/ThemeContext';
import { useSimulationPlayback } from '../../hooks/useSimulationPlayback';
import {
  createDefaultPllFmConfig,
  PLL_EXPERIMENTS,
  reconcilePllFmCoupling,
  runPllFmThresholdLab,
  type PllDemoId,
  type PllFmConfig,
  type PllMessageWaveform,
} from '../../simulation-engine/pllFmThresholdLab';
import { MathFormula } from '../ui/MathFormula';
import { ParameterSlider } from '../ui/ParameterSlider';
import { SimulationPlaybackBar } from './SimulationPlaybackBar';

export interface PllFmThresholdLabPanelProps {
  compactMobileMode?: boolean;
}

export function PllFmThresholdLabPanel({
  compactMobileMode = false,
}: PllFmThresholdLabPanelProps = {}) {
  const chart = useChartTheme();
  const [config, setConfig] = useState<PllFmConfig>(() => createDefaultPllFmConfig());

  const result = useMemo(() => runPllFmThresholdLab(config), [config]);
  const activeDemo = PLL_EXPERIMENTS.find((e) => e.id === config.demoId) ?? PLL_EXPERIMENTS[0];

  const totalSamples = result.samples.length;

  const playback = useSimulationPlayback({
    totalSteps: Math.max(1, totalSamples),
    stepsPerSecond: Math.max(60, Math.round(totalSamples / 5)),
    defaultMode: 'dynamic',
    wrap: true,
    initialStep: 0,
    fpsCap: 30,
  });

  const isDynamic = playback.mode === 'dynamic';
  const cursorIdx = isDynamic ? Math.min(totalSamples - 1, playback.cursorIndex) : null;
  const cursorSample = cursorIdx !== null ? result.samples[cursorIdx] : null;

  const selectDemo = (demoId: PllDemoId) => {
    const found = PLL_EXPERIMENTS.find((e) => e.id === demoId);
    if (!found) return;
    const merged = reconcilePllFmCoupling(
      { ...createDefaultPllFmConfig(), ...found.patch, demoId },
      'kf'
    );
    setConfig(merged);
    playback.restart();
  };

  const updateConfig = (updater: (prev: PllFmConfig) => PllFmConfig) => {
    setConfig(updater);
  };

  const { metrics } = result;
  const isDemoD = config.demoId === 'pll-demo-d';
  const isLockedOverall = isDemoD
    ? metrics.stage4ReacquiredLocked && !metrics.stage3MidLocked
    : metrics.lockState === 'locked';

  const statusBadge = isDemoD
    ? metrics.stage4ReacquiredLocked
      ? {
          label: metrics.stage3MidLocked
            ? 'LOCKED (RAISE Δf_mid ABOVE CAPTURE)'
            : 'LOST LOCK → REACQUIRED INSIDE CAPTURE',
          Icon: CheckCircle2,
          cls: 'border-[var(--ml-accent)]/40 bg-[var(--ml-accent-soft)]/60 text-[var(--ml-accent-text)]',
        }
      : {
          label: 'UNLOCKED (OUTSIDE CAPTURE RANGE)',
          Icon: AlertTriangle,
          cls: 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300',
        }
    : metrics.lockState === 'locked'
      ? {
          label: 'PLL LOCKED',
          Icon: CheckCircle2,
          cls: 'border-emerald-600/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
        }
      : metrics.lockState === 'slipping'
        ? {
            label: 'TRACKING LOSS / SLIPPING',
            Icon: AlertTriangle,
            cls: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300',
          }
        : {
            label: 'UNLOCKED',
            Icon: AlertTriangle,
            cls: 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300',
          };

  const StatusIcon = statusBadge.Icon;

  const renderTimePlot = (
    title: string,
    unitLabel: string,
    series: Array<{
      id: string;
      label: string;
      color: string;
      getVal: (idx: number) => number;
      dashed?: boolean;
      strokeWidth?: number;
    }>,
    fixedRange?: [number, number],
    extraHorizontalLines?: Array<{ y: number; label: string; color: string; dashed?: boolean }>,
    showLockZones = false
  ) => {
    const W = 640;
    const H = compactMobileMode ? 168 : 196;
    const padL = 54;
    const padR = 16;
    const padT = 18;
    const padB = 24;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    let yLo = fixedRange ? fixedRange[0] : Infinity;
    let yHi = fixedRange ? fixedRange[1] : -Infinity;
    if (!fixedRange) {
      for (const s of series) {
        for (let i = 0; i < totalSamples; i++) {
          const v = s.getVal(i);
          if (v < yLo) yLo = v;
          if (v > yHi) yHi = v;
        }
      }
      if (extraHorizontalLines) {
        for (const hl of extraHorizontalLines) {
          if (hl.y < yLo) yLo = hl.y;
          if (hl.y > yHi) yHi = hl.y;
        }
      }
      const span = Math.max(0.15, yHi - yLo);
      yLo -= span * 0.14;
      yHi += span * 0.14;
    }
    const spanY = Math.max(1e-6, yHi - yLo);
    const toX = (idx: number) => padL + (idx / Math.max(1, totalSamples - 1)) * plotW;
    const toY = (val: number) =>
      padT + ((yHi - Math.max(yLo, Math.min(yHi, val))) / spanY) * plotH;

    const stride = Math.max(1, Math.floor(totalSamples / 420));
    const tEndMs = (result.samples[totalSamples - 1]?.t ?? 0) * 1000;

    return (
      <div className="ml-plot rounded-xl border p-3">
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
            playback.scrubToIndex(Math.round(frac * (totalSamples - 1)));
          }}
        >
          {/* Optional Demo D Lock/Capture stage bands */}
          {showLockZones && (
            <g>
              {[
                { start: 0, end: 0.2, label: '1. Locked', fill: 'rgba(16,185,129,0.08)' },
                { start: 0.2, end: 0.46, label: '2. > Δf_L (Lost)', fill: 'rgba(244,63,94,0.10)' },
                { start: 0.46, end: 0.72, label: '3. Δf_C..Δf_L (Still Unlocked)', fill: 'rgba(245,158,11,0.09)' },
                { start: 0.72, end: 1.0, label: '4. < Δf_C (Reacquired)', fill: 'rgba(14,165,233,0.08)' },
              ].map((z) => {
                const x1 = padL + z.start * plotW;
                const x2 = padL + z.end * plotW;
                return (
                  <g key={z.label}>
                    <rect x={x1} y={padT} width={x2 - x1} height={plotH} fill={z.fill} />
                    <text
                      x={(x1 + x2) / 2}
                      y={padT + 10}
                      textAnchor="middle"
                      fontSize="8.5"
                      fill={chart.tick}
                      className="font-mono font-semibold"
                    >
                      {z.label}
                    </text>
                  </g>
                );
              })}
            </g>
          )}

          {/* Grid lines */}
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
                  strokeDasharray={hl.dashed === false ? undefined : '4 3'}
                />
                <text
                  x={padL + plotW - 4}
                  y={y - 3}
                  textAnchor="end"
                  fontSize="8.5"
                  fill={hl.color}
                  className="font-mono font-semibold"
                >
                  {hl.label}
                </text>
              </g>
            );
          })}

          {/* Traces */}
          {series.map((s) => {
            let d = '';
            for (let i = 0; i < totalSamples; i += stride) {
              const x = toX(i);
              const y = toY(s.getVal(i));
              d += i === 0 ? `M${x.toFixed(1)},${y.toFixed(1)}` : ` L${x.toFixed(1)},${y.toFixed(1)}`;
            }
            if ((totalSamples - 1) % stride !== 0) {
              const x = toX(totalSamples - 1);
              const y = toY(s.getVal(totalSamples - 1));
              d += ` L${x.toFixed(1)},${y.toFixed(1)}`;
            }
            return (
              <path
                key={s.id}
                d={d}
                fill="none"
                stroke={s.color}
                strokeWidth={s.strokeWidth ?? 1.9}
                strokeDasharray={s.dashed ? '5 3' : undefined}
              />
            );
          })}

          {cursorIdx !== null && (
            <g>
              <line
                x1={toX(cursorIdx)}
                y1={padT}
                x2={toX(cursorIdx)}
                y2={padT + plotH}
                stroke={chart.carrierMarker}
                strokeWidth={1.3}
                strokeDasharray="3 2"
              />
              {series.map((s) => (
                <circle
                  key={`pt-${s.id}`}
                  cx={toX(cursorIdx)}
                  cy={toY(s.getVal(cursorIdx))}
                  r={3.2}
                  fill={s.color}
                  stroke="#fff"
                  strokeWidth={0.9}
                />
              ))}
            </g>
          )}

          <text x={padL} y={H - 5} fontSize="9" fill={chart.tick} className="font-mono tabular-nums">
            0.0 ms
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

  const initialOffsetHz = config.carrierFreqHz - config.vcoFreeFreqHz;

  return (
    <div className="space-y-4 sm:space-y-5 min-w-0">
      {/* 1. Focused 4-Demonstration Selector */}
      <div className="ml-panel rounded-2xl border p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-accent-text)]">
              Phase-Locked Loop (PLL) Core Demonstrations
            </div>
            <p className="text-xs sm:text-sm text-[var(--ml-text-muted)] mt-0.5">
              Select one of the four targeted PLL behaviors to inspect acquisition, tracking bandwidth, linear demodulation, and lock vs. capture range.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-mono font-semibold ${statusBadge.cls}`}
            >
              <StatusIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{statusBadge.label}</span>
            </div>
            <button
              type="button"
              onClick={() => selectDemo(config.demoId)}
              className="ml-btn-secondary !min-h-[34px] !px-2.5 !text-xs"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset Demo</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {PLL_EXPERIMENTS.map((demo) => {
            const active = config.demoId === demo.id;
            return (
              <button
                key={demo.id}
                type="button"
                onClick={() => selectDemo(demo.id)}
                className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)]/70 text-[var(--ml-text-primary)]'
                    : 'border-[var(--ml-border)] bg-[var(--ml-bg-surface)] text-[var(--ml-text-secondary)] hover:border-[var(--ml-border-strong)]'
                }`}
              >
                <div className="text-xs font-semibold text-[var(--ml-accent-text)]">{demo.title}</div>
                <div className="mt-1 text-[11px] leading-snug text-[var(--ml-text-muted)]">
                  {demo.subtitle}
                </div>
              </button>
            );
          })}
        </div>

        <div className="ml-card rounded-xl border p-3 text-xs sm:text-sm text-[var(--ml-text-body)] space-y-1">
          <div>
            <span className="font-semibold text-[var(--ml-text-primary)]">Demonstration Goal:</span>{' '}
            {activeDemo.goal}
          </div>
          <div className="text-[var(--ml-text-muted)]">
            <span className="font-semibold text-[var(--ml-accent-text)]">What to Observe:</span>{' '}
            {activeDemo.whatToWatch}
          </div>
        </div>
      </div>

      {/* 2. Demo-Specific Focused Parameter Controls */}
      <div className="ml-card rounded-2xl border p-4 sm:p-5 space-y-3">
        {config.demoId === 'pll-demo-a' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <ParameterSlider
              label="Initial Frequency Offset (fc − f_free)"
              value={initialOffsetHz}
              min={-420}
              max={420}
              step={20}
              defaultValue={260}
              unit="Hz"
              precision={0}
              hint={`VCO starts at ${config.vcoFreeFreqHz} Hz vs carrier ${config.carrierFreqHz} Hz.`}
              onChange={(offset) =>
                updateConfig((c) => ({ ...c, vcoFreeFreqHz: c.carrierFreqHz - offset }))
              }
            />
            <ParameterSlider
              label="Loop Natural Bandwidth (fn)"
              value={config.loopBandwidthHz}
              min={50}
              max={350}
              step={5}
              defaultValue={145}
              unit="Hz"
              precision={0}
              hint="Higher fn accelerates pull-in acquisition."
              onChange={(v) => updateConfig((c) => ({ ...c, loopBandwidthHz: v }))}
            />
            <ParameterSlider
              label="Damping Factor (ζ)"
              value={config.dampingFactor}
              min={0.3}
              max={1.4}
              step={0.05}
              defaultValue={0.72}
              precision={2}
              hint="Underdamped (ζ < 0.7) rings during acquisition."
              onChange={(v) => updateConfig((c) => ({ ...c, dampingFactor: v }))}
            />
          </div>
        )}

        {config.demoId === 'pll-demo-b' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-[var(--ml-text-body)]">
                Input carries low-frequency ({config.lowToneFreqHz} Hz) + high-frequency ({config.messageFreqHz} Hz) modulation. Compare insufficient vs. sufficient loop bandwidth:
              </div>
              <div className="ml-segmented">
                <button
                  type="button"
                  data-active={config.loopBandwidthHz <= 65}
                  onClick={() => updateConfig((c) => ({ ...c, loopBandwidthHz: 38 }))}
                  className="ml-segmented-tab !text-xs"
                >
                  Narrow B_L (38 Hz · Unlocked/Distorted)
                </button>
                <button
                  type="button"
                  data-active={config.loopBandwidthHz >= 220}
                  onClick={() => updateConfig((c) => ({ ...c, loopBandwidthHz: 280 }))}
                  className="ml-segmented-tab !text-xs"
                >
                  Wide B_L (280 Hz · Locked)
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <ParameterSlider
                label="Loop Bandwidth (fn)"
                value={config.loopBandwidthHz}
                min={25}
                max={380}
                step={5}
                defaultValue={38}
                unit="Hz"
                precision={0}
                hint={
                  config.loopBandwidthHz < config.messageFreqHz * 0.85
                    ? 'Insufficient bandwidth: high-frequency variations are rejected.'
                    : 'Sufficient bandwidth: loop tracks fast variations in lock.'
                }
                onChange={(v) => updateConfig((c) => ({ ...c, loopBandwidthHz: v }))}
              />
              <ParameterSlider
                label="High-Frequency Component (f_high)"
                value={config.messageFreqHz}
                min={90}
                max={260}
                step={10}
                defaultValue={170}
                unit="Hz"
                precision={0}
                onChange={(v) =>
                  updateConfig((c) => reconcilePllFmCoupling({ ...c, messageFreqHz: v }, 'fm'))
                }
              />
              <ParameterSlider
                label="Frequency Sensitivity (Kf)"
                value={config.kfHzPerV}
                min={120}
                max={400}
                step={20}
                defaultValue={320}
                unit="Hz/V"
                precision={0}
                onChange={(v) =>
                  updateConfig((c) => reconcilePllFmCoupling({ ...c, kfHzPerV: v }, 'kf'))
                }
              />
            </div>
          </div>
        )}

        {config.demoId === 'pll-demo-c' && (
          <div className="space-y-3">
            <div className="ml-plot flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5">
              <MathFormula
                latex={String.raw`|\theta_e(t)| \ll 1\text{ rad} \implies \sin\theta_e \approx \theta_e \implies v(t) \approx \frac{K_f}{K_v}\,m(t)`}
                displayMode={false}
              />
              <div className="font-mono text-xs text-[var(--ml-accent-text)] tabular-nums">
                K_f / K_v = {metrics.expectedGainVPerUnitMsg.toFixed(3)} V/unit · max|sin θ_e − θ_e| ={' '}
                {metrics.smallAngleMaxDiff.toFixed(4)} rad
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="ml-panel rounded-xl border p-3 space-y-1.5">
                <label
                  htmlFor="pll-c-waveform"
                  className="block text-xs font-semibold text-[var(--ml-text-primary)]"
                >
                  Message Waveform m(t)
                </label>
                <select
                  id="pll-c-waveform"
                  value={config.waveform}
                  onChange={(e) =>
                    updateConfig((c) => ({ ...c, waveform: e.target.value as PllMessageWaveform }))
                  }
                  className="ml-select w-full !text-xs"
                >
                  <option value="sine">Sinusoidal</option>
                  <option value="triangle">Triangular</option>
                </select>
                <p className="text-[11px] text-[var(--ml-text-muted)]">
                  Under locked small-phase-error conditions, v(t) is directly proportional to m(t).
                </p>
              </div>
              <ParameterSlider
                label="FM Modulator Sensitivity (Kf)"
                value={config.kfHzPerV}
                min={60}
                max={340}
                step={20}
                defaultValue={180}
                unit="Hz/V"
                precision={0}
                onChange={(v) =>
                  updateConfig((c) => reconcilePllFmCoupling({ ...c, kfHzPerV: v }, 'kf'))
                }
              />
              <ParameterSlider
                label="VCO Gain Sensitivity (Kv)"
                value={config.kvHzPerV}
                min={400}
                max={1600}
                step={50}
                defaultValue={900}
                unit="Hz/V"
                precision={0}
                onChange={(v) => updateConfig((c) => ({ ...c, kvHzPerV: v }))}
              />
              <ParameterSlider
                label="Message Amplitude (Am)"
                value={config.messageAmpAm}
                min={0.3}
                max={1.6}
                step={0.1}
                defaultValue={1.0}
                unit="V"
                precision={1}
                onChange={(v) =>
                  updateConfig((c) => reconcilePllFmCoupling({ ...c, messageAmpAm: v }, 'am'))
                }
              />
            </div>
          </div>
        )}

        {config.demoId === 'pll-demo-d' && (
          <div className="space-y-3">
            <div className="ml-plot grid gap-2 rounded-xl border p-3 text-xs sm:grid-cols-2">
              <div>
                <span className="font-semibold text-[var(--ml-text-primary)]">
                  Lock (Hold-In) Range (±Δf_L = ±{metrics.lockRangeHz.toFixed(0)} Hz):
                </span>{' '}
                <span className="text-[var(--ml-text-body)]">
                  Maximum frequency offset from f_free that an already-locked PLL can track before breaking lock.
                </span>
              </div>
              <div>
                <span className="font-semibold text-[var(--ml-accent-text)]">
                  Capture (Pull-In) Range (±Δf_C ≈ ±{metrics.captureRangeHz.toFixed(0)} Hz):
                </span>{' '}
                <span className="text-[var(--ml-text-body)]">
                  Narrower frequency band around f_free required for an unlocked PLL to pull back into lock.
                </span>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <ParameterSlider
                label="Excursion Outside Lock Range (Phase 2)"
                value={config.stepOffsetHz}
                min={400}
                max={1200}
                step={20}
                defaultValue={860}
                unit="Hz"
                precision={0}
                hint={`Must exceed Δf_L = ${metrics.lockRangeHz.toFixed(0)} Hz to break lock.`}
                onChange={(v) => updateConfig((c) => ({ ...c, stepOffsetHz: v }))}
              />
              <ParameterSlider
                label="Return Between Capture & Lock (Phase 3)"
                value={config.midReturnOffsetHz}
                min={150}
                max={750}
                step={20}
                defaultValue={520}
                unit="Hz"
                precision={0}
                hint={`Between Δf_C (${metrics.captureRangeHz.toFixed(0)} Hz) and Δf_L (${metrics.lockRangeHz.toFixed(0)} Hz): loop stays unlocked!`}
                onChange={(v) => updateConfig((c) => ({ ...c, midReturnOffsetHz: v }))}
              />
              <ParameterSlider
                label="Re-entry Inside Capture Range (Phase 4)"
                value={config.insideCaptureOffsetHz}
                min={0}
                max={320}
                step={20}
                defaultValue={110}
                unit="Hz"
                precision={0}
                hint={`Inside ±Δf_C (${metrics.captureRangeHz.toFixed(0)} Hz): PLL reacquires lock.`}
                onChange={(v) => updateConfig((c) => ({ ...c, insideCaptureOffsetHz: v }))}
              />
            </div>
          </div>
        )}
      </div>

      {/* 3. Synchronized Playback & Core Plots (3 plots max — NO Noisy vs Output VCO) */}
      <div className="ml-panel rounded-2xl border p-4 space-y-3">
        <SimulationPlaybackBar
          compact={compactMobileMode}
          mode={playback.mode}
          onModeChange={playback.setMode}
          isPlaying={playback.isPlaying}
          onTogglePlay={playback.togglePlay}
          onRestart={playback.restart}
          onStepBackward={() => playback.stepBackward(10)}
          onStepForward={() => playback.stepForward(10)}
          speed={playback.speed}
          onSpeedChange={playback.setSpeed}
          totalSteps={totalSamples}
          currentStep={playback.cursorIndex}
          onSeekStep={playback.scrubToIndex}
          seekLabel="PLL timeline cursor"
          progressPct={totalSamples > 1 ? (playback.cursorIndex / (totalSamples - 1)) * 100 : 0}
          stageLabel={`${activeDemo.title.slice(0, 2)} ${isLockedOverall ? 'LOCKED' : 'UNLOCKED'} · fn=${config.loopBandwidthHz} Hz`}
          readoutText={
            cursorSample
              ? `t=${(cursorSample.t * 1000).toFixed(1)} ms · θ_e=${cursorSample.phaseErrorRad.toFixed(2)} rad · v(t)=${cursorSample.controlVoltage.toFixed(3)} V`
              : 'Click any waveform to inspect time-aligned PLL variables'
          }
        />

        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
          {renderTimePlot(
            '1. Instantaneous Frequency Tracking: f_i(t) vs. f_VCO(t)',
            'Hz',
            [
              {
                id: 'fin',
                label: 'Input f_i(t)',
                color: chart.traceMessage,
                getVal: (i) => result.samples[i].instInputFreqHz,
                dashed: true,
              },
              {
                id: 'fvco',
                label: 'VCO f_VCO(t)',
                color: chart.traceSecondary,
                getVal: (i) => result.samples[i].instVcoFreqHz,
                strokeWidth: 2.1,
              },
            ],
            undefined,
            isDemoD
              ? [
                  {
                    y: config.vcoFreeFreqHz + metrics.lockRangeHz,
                    label: `+Δf_L (${(config.vcoFreeFreqHz + metrics.lockRangeHz).toFixed(0)} Hz)`,
                    color: '#e11d48',
                  },
                  {
                    y: config.vcoFreeFreqHz + metrics.captureRangeHz,
                    label: `+Δf_C (${(config.vcoFreeFreqHz + metrics.captureRangeHz).toFixed(0)} Hz)`,
                    color: chart.tracePrimary,
                  },
                ]
              : undefined,
            isDemoD
          )}

          {renderTimePlot(
            '2. Phase Error θ_e(t) = wrap(θ_in − θ_VCO)',
            'rad',
            [
              {
                id: 'pe',
                label: 'θ_e(t)',
                color: chart.traceFourier,
                getVal: (i) => result.samples[i].phaseErrorRad,
              },
            ],
            [-3.4, 3.4],
            [
              { y: Math.PI, label: '+π slip', color: '#e11d48' },
              { y: -Math.PI, label: '−π slip', color: '#e11d48' },
            ],
            isDemoD
          )}
        </div>

        {renderTimePlot(
          config.demoId === 'pll-demo-c'
            ? '3. Control Voltage v(t) vs. Theoretical [Kf / Kv] m(t) Reconstruction'
            : '3. Control Voltage v(t) vs. Expected Scaled Message [Kf / Kv] m(t)',
          'Volts',
          [
            {
              id: 'expected-v',
              label: '[Kf/Kv] m(t) + DC',
              color: chart.traceMessage,
              getVal: (i) => result.samples[i].expectedControlV,
              dashed: true,
            },
            {
              id: 'vctrl',
              label: 'PLL Output v(t)',
              color: chart.tracePrimary,
              getVal: (i) => result.samples[i].controlVoltage,
              strokeWidth: 2.1,
            },
          ],
          undefined,
          undefined,
          isDemoD
        )}
      </div>

      {/* 4. Focused Quantitative Summary */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="ml-metric-tile">
          <div className="text-[11px] font-mono uppercase text-[var(--ml-text-muted)]">
            Lock / Capture Range
          </div>
          <div className="mt-0.5 font-mono text-sm sm:text-base font-bold text-[var(--ml-text-primary)] tabular-nums">
            ±{metrics.lockRangeHz.toFixed(0)} / ±{metrics.captureRangeHz.toFixed(0)} Hz
          </div>
        </div>
        <div className="ml-metric-tile">
          <div className="text-[11px] font-mono uppercase text-[var(--ml-text-muted)]">
            Steady RMS Phase Error
          </div>
          <div className="mt-0.5 font-mono text-sm sm:text-base font-bold text-[var(--ml-accent-text)] tabular-nums">
            {metrics.steadyStatePhaseErrorRmsRad.toFixed(3)} rad
          </div>
        </div>
        <div className="ml-metric-tile">
          <div className="text-[11px] font-mono uppercase text-[var(--ml-text-muted)]">
            Proportionality Kf / Kv
          </div>
          <div className="mt-0.5 font-mono text-sm sm:text-base font-bold text-[var(--ml-text-primary)] tabular-nums">
            {metrics.expectedGainVPerUnitMsg.toFixed(3)} V/V
          </div>
        </div>
        <div className="ml-metric-tile">
          <div className="text-[11px] font-mono uppercase text-[var(--ml-text-muted)]">
            {isDemoD ? 'Cycle Slips (Excursion)' : 'Acquisition / Correlation'}
          </div>
          <div className="mt-0.5 font-mono text-sm sm:text-base font-bold text-[var(--ml-text-primary)] tabular-nums">
            {isDemoD
              ? `${metrics.cycleSlipCount} slips`
              : `${metrics.acquisitionTimeMs !== null ? `${metrics.acquisitionTimeMs.toFixed(1)} ms` : 'Unlocked'} · r=${metrics.recoveredCorrelation.toFixed(2)}`}
          </div>
        </div>
      </div>
    </div>
  );
}
