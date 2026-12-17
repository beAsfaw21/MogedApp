import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Pause,
  Play,
  RefreshCw,
  Shuffle,
  Sliders,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useChartTheme } from '../../context/ThemeContext';
import { useSimulationPlayback } from '../../hooks/useSimulationPlayback';
import {
  type Ch4ModulationScheme,
  type Ch4WaveformType,
  type SsbSideband,
} from '../../simulation-engine/analogNoiseCore';
import {
  createDefaultAwgnChannelConfig,
  runAwgnChannelLab,
  updateConfigFromAttenuationDb,
  updateConfigFromLinearGain,
  updateConfigFromNoiseVariance,
  updateConfigFromTargetSnrDb,
  updateConfigFromTwoSidedPsd,
  type AttenuationInputMode,
  type AwgnChannelLabConfig,
  type AwgnPsdEstimationMode,
} from '../../simulation-engine/awgnChannelLab';
import { MathFormula } from '../ui/MathFormula';
import { ParameterSlider } from '../ui/ParameterSlider';
import { SimulationPlaybackBar } from './SimulationPlaybackBar';

export interface AwgnChannelLabPanelProps {
  compactMobileMode?: boolean;
}

const WAVEFORM_OPTIONS: Array<{ id: Ch4WaveformType; label: string; badge: string }> = [
  { id: 'sine', label: 'Sinusoidal', badge: 'Tone' },
  { id: 'triangle', label: 'Triangular', badge: 'Odd Harm.' },
  { id: 'pulse', label: 'Rectangular Pulse', badge: 'Unipolar [0, Aₘ]' },
  { id: 'square', label: 'Square Wave', badge: 'Bipolar [−Aₘ, +Aₘ]' },
];

const SCHEME_OPTIONS: Array<{ id: Ch4ModulationScheme; label: string }> = [
  { id: 'am', label: 'Conventional AM' },
  { id: 'dsb-sc', label: 'DSB-SC' },
  { id: 'ssb', label: 'SSB' },
  { id: 'pm', label: 'PM' },
  { id: 'fm', label: 'FM' },
];

export function AwgnChannelLabPanel({
  compactMobileMode = false,
}: AwgnChannelLabPanelProps = {}) {
  const chart = useChartTheme();
  const [config, setConfig] = useState<AwgnChannelLabConfig>(() =>
    createDefaultAwgnChannelConfig()
  );
  const [attenInputMode, setAttenInputMode] = useState<AttenuationInputMode>('db');
  const [rfScaleMode, setRfScaleMode] = useState<'shared' | 'auto'>('shared');
  const [specSideMode, setSpecSideMode] = useState<'single' | 'double'>('single');
  const [specUnitMode, setSpecUnitMode] = useState<'linear' | 'db'>('linear');
  const [zoomLevel, setZoomLevel] = useState<number>(4); // 1x..16x
  const [panFraction, setPanFraction] = useState<number>(0); // 0..1 of remaining window
  const [hoveredViewIdx, setHoveredViewIdx] = useState<number | null>(null);
  const [controlsTab, setControlsTab] = useState<'message' | 'modulator' | 'channel'>('message');
  const [realizationProgress, setRealizationProgress] = useState<number | null>(null);
  const [isAveragingPlaying, setIsAveragingPlaying] = useState(false);

  const result = useMemo(() => runAwgnChannelLab(config), [config]);
  const m = result.measurements;
  const psdExp = result.psdExperiment;

  const maxRealizations = Math.max(1, psdExp.cumulativeSingleSidedFrames.length);
  const activeRealizationCount =
    realizationProgress === null
      ? maxRealizations
      : Math.min(maxRealizations, Math.max(1, realizationProgress));

  useEffect(() => {
    if (!isAveragingPlaying || config.psdEstimationMode !== 'ensemble-averaging') return;
    const timer = window.setInterval(() => {
      setRealizationProgress((prev) => {
        const current = prev === null ? 1 : prev;
        if (current >= maxRealizations) {
          setIsAveragingPlaying(false);
          return maxRealizations;
        }
        return current + 1;
      });
    }, 140);
    return () => window.clearInterval(timer);
  }, [isAveragingPlaying, maxRealizations, config.psdEstimationMode]);

  // Determine visible sample window based on zoom & pan
  const totalSamples = result.timeSec.length;
  const visibleCount = Math.max(64, Math.floor(totalSamples / zoomLevel));
  const maxStart = Math.max(0, totalSamples - visibleCount);
  const windowStart = Math.min(maxStart, Math.round(panFraction * maxStart));
  const windowEnd = Math.min(totalSamples, windowStart + visibleCount);

  const playback = useSimulationPlayback({
    totalSteps: Math.max(1, visibleCount),
    stepsPerSecond: Math.max(24, Math.round(visibleCount / 5)),
    defaultMode: 'dynamic',
    wrap: true,
    initialStep: 0,
    fpsCap: 30,
  });

  const isDynamic = playback.mode === 'dynamic';
  const activeLocalIdx =
    hoveredViewIdx !== null
      ? Math.min(visibleCount - 1, Math.max(0, hoveredViewIdx))
      : isDynamic
        ? Math.min(visibleCount - 1, playback.cursorIndex)
        : null;
  const activeGlobalIdx =
    activeLocalIdx !== null ? windowStart + activeLocalIdx : null;

  const activeTimeMs =
    activeGlobalIdx !== null ? result.timeSec[activeGlobalIdx] * 1000 : null;

  const pipelineStages = [
    {
      key: 'msg',
      label: '1. Message m(t)',
      val:
        activeGlobalIdx !== null
          ? `${result.message[activeGlobalIdx].toFixed(2)} V`
          : `Pₘ=${m.messagePowerTotalW.toFixed(3)} W`,
    },
    {
      key: 'mod',
      label: `2. ${SCHEME_OPTIONS.find((s) => s.id === config.scheme)?.label ?? ''} s(t)`,
      val:
        activeGlobalIdx !== null
          ? `${result.transmitted[activeGlobalIdx].toFixed(2)} V`
          : `Pₛ=${m.transmittedSignalPowerW.toFixed(3)} W`,
    },
    {
      key: 'att',
      label: `3. Attenuated a·s(t)`,
      val:
        activeGlobalIdx !== null
          ? `${result.attenuated[activeGlobalIdx].toFixed(2)} V`
          : `a=${m.attenuationLinearGain.toFixed(3)}`,
    },
    {
      key: 'awgn',
      label: '4. Band-Limited AWGN n(t)',
      val:
        activeGlobalIdx !== null
          ? `${result.noise[activeGlobalIdx].toFixed(3)} V`
          : `σ²=${m.noiseVarianceMeasuredW.toFixed(4)} W`,
    },
    {
      key: 'rx',
      label: '5. Received r(t)',
      val:
        activeGlobalIdx !== null
          ? `${result.received[activeGlobalIdx].toFixed(2)} V`
          : `SNR=${m.preDetectionSnrMeasuredDb.toFixed(1)} dB`,
    },
  ];

  // Shared amplitude scale across RF signals so attenuation & noise are visually accurate
  const sharedRfMaxAbs = useMemo(() => {
    let maxV = 0.25;
    for (let i = windowStart; i < windowEnd; i++) {
      const a1 = Math.abs(result.transmitted[i]);
      const a2 = Math.abs(result.attenuated[i]);
      const a3 = Math.abs(result.noise[i]);
      const a4 = Math.abs(result.received[i]);
      if (a1 > maxV) maxV = a1;
      if (a2 > maxV) maxV = a2;
      if (a3 > maxV) maxV = a3;
      if (a4 > maxV) maxV = a4;
    }
    return maxV * 1.1;
  }, [result, windowStart, windowEnd]);

  const timeLanes: Array<{
    id: string;
    title: string;
    data: number[];
    color: string;
    sharedRf: boolean;
  }> = [
    {
      id: 'message',
      title: '1. Original Message Signal m(t)',
      data: result.message,
      color: chart.traceMessage,
      sharedRf: false,
    },
    {
      id: 'transmitted',
      title: '2. Modulated Transmitted Signal s(t)',
      data: result.transmitted,
      color: chart.tracePrimary,
      sharedRf: true,
    },
    {
      id: 'attenuated',
      title: `3. Attenuated Signal a·s(t) (a = ${m.attenuationLinearGain.toFixed(3)}, −${config.attenuationDb.toFixed(1)} dB)`,
      data: result.attenuated,
      color: chart.traceSecondary,
      sharedRf: true,
    },
    {
      id: 'noise',
      title: `4. Band-Limited AWGN n(t) (B = ${Math.round(m.channelNoiseBandwidthHz)} Hz, σ² = ${m.noiseVarianceMeasuredW.toFixed(4)} W)`,
      data: result.noise,
      color: chart.traceDemod,
      sharedRf: true,
    },
    {
      id: 'received',
      title: '5. Received Noisy Signal r(t) = a·s(t) + n(t)',
      data: result.received,
      color: chart.traceFourier,
      sharedRf: true,
    },
  ];

  // Build SVG path helper for a visible slice with decimation when zoomed out
  const buildTimeLaneSvg = (
    data: number[],
    sharedRf: boolean,
    color: string
  ) => {
    const W = 720;
    const H = compactMobileMode ? 84 : 94;
    const padL = 44;
    const padR = 12;
    const padY = 10;
    const plotW = W - padL - padR;
    const plotH = H - 2 * padY;

    let minY = Infinity;
    let maxY = -Infinity;
    if (sharedRf && rfScaleMode === 'shared') {
      minY = -sharedRfMaxAbs;
      maxY = sharedRfMaxAbs;
    } else {
      for (let i = windowStart; i < windowEnd; i++) {
        if (data[i] < minY) minY = data[i];
        if (data[i] > maxY) maxY = data[i];
      }
      const absLim = Math.max(0.1, Math.abs(minY), Math.abs(maxY)) * 1.12;
      if (minY >= 0 && maxY > 0) {
        // Keep unipolar signals grounded with small negative pad so 0V baseline stays clear
        minY = -0.15 * absLim;
        maxY = absLim;
      } else {
        minY = -absLim;
        maxY = absLim;
      }
    }

    const spanY = Math.max(1e-6, maxY - minY);
    const toY = (v: number) => padY + ((maxY - v) / spanY) * plotH;
    const toX = (localIdx: number) =>
      padL + (localIdx / Math.max(1, visibleCount - 1)) * plotW;

    const stride = Math.max(1, Math.floor(visibleCount / 420));
    let d = '';
    for (let local = 0; local < visibleCount; local += stride) {
      const globalIdx = windowStart + local;
      const x = toX(local).toFixed(1);
      const y = toY(data[globalIdx]).toFixed(1);
      d += local === 0 ? `M ${x} ${y}` : ` L ${x} ${y}`;
    }
    if ((visibleCount - 1) % stride !== 0) {
      const lastLocal = visibleCount - 1;
      d += ` L ${toX(lastLocal).toFixed(1)} ${toY(data[windowStart + lastLocal]).toFixed(1)}`;
    }

    const zeroY = toY(0);
    const cursorX = activeLocalIdx !== null ? toX(activeLocalIdx) : null;
    const cursorY = activeGlobalIdx !== null ? toY(data[activeGlobalIdx]) : null;

    return { W, H, padL, padR, plotW, zeroY, minY, maxY, d, cursorX, cursorY, color };
  };

  // Frequency-domain helper for both Message baseband & RF channel spectra
  const renderSpectrumBox = (
    title: string,
    spec: typeof result.spectra.transmitted,
    yKind: 'mag' | 'psd',
    fMinHz: number,
    fMaxHz: number,
    primaryColor: string,
    overlaySpec?: typeof result.spectra.received,
    overlayColor?: string,
    overlayLabel?: string,
    shadePassband?: { lowHz: number; highHz: number }
  ) => {
    const W = 540;
    const H = compactMobileMode ? 175 : 205;
    const padL = 52;
    const padR = 14;
    const padT = 16;
    const padB = 28;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const freqs =
      specSideMode === 'single' ? spec.singleSidedFreqs : spec.twoSidedFreqs;
    const valsRaw =
      yKind === 'mag'
        ? specSideMode === 'single'
          ? spec.singleSidedMagV
          : spec.twoSidedMagV
        : specSideMode === 'single'
          ? spec.singleSidedPsdWPerHz
          : spec.twoSidedPsdWPerHz;

    const ovRaw = overlaySpec
      ? yKind === 'mag'
        ? specSideMode === 'single'
          ? overlaySpec.singleSidedMagV
          : overlaySpec.twoSidedMagV
        : specSideMode === 'single'
          ? overlaySpec.singleSidedPsdWPerHz
          : overlaySpec.twoSidedPsdWPerHz
      : null;

    const xLo = specSideMode === 'single' ? Math.max(0, fMinHz) : -fMaxHz;
    const xHi = fMaxHz;

    const indices: number[] = [];
    for (let i = 0; i < freqs.length; i++) {
      if (freqs[i] >= xLo && freqs[i] <= xHi) indices.push(i);
    }

    const toDisplayY = (val: number) => {
      if (specUnitMode === 'linear') return val;
      const floor = yKind === 'mag' ? -80 : -110;
      const safe = Math.max(1e-12, val);
      const db = yKind === 'mag' ? 20 * Math.log10(safe) : 10 * Math.log10(safe);
      return Math.max(floor, db);
    };

    let yMin = specUnitMode === 'linear' ? 0 : yKind === 'mag' ? -80 : -110;
    let yMax = specUnitMode === 'linear' ? 1e-6 : 5;

    if (specUnitMode === 'linear') {
      for (const idx of indices) {
        if (valsRaw[idx] > yMax) yMax = valsRaw[idx];
        if (ovRaw && ovRaw[idx] > yMax) yMax = ovRaw[idx];
      }
      yMax *= 1.15;
    } else {
      yMax = -120;
      for (const idx of indices) {
        const dy = toDisplayY(valsRaw[idx]);
        if (dy > yMax) yMax = dy;
        if (ovRaw) {
          const dy2 = toDisplayY(ovRaw[idx]);
          if (dy2 > yMax) yMax = dy2;
        }
      }
      yMax = Math.max(yMin + 20, yMax + 6);
    }

    const toX = (f: number) =>
      padL + ((f - xLo) / Math.max(1, xHi - xLo)) * plotW;
    const toY = (v: number) =>
      padT + ((yMax - v) / Math.max(1e-9, yMax - yMin)) * plotH;

    // Bin-bucket downsample so peaks never get skipped
    const maxPts = 260;
    const bucketSize = Math.max(1, Math.floor(indices.length / maxPts));
    const buildPath = (arr: number[]) => {
      let path = '';
      for (let b = 0; b < indices.length; b += bucketSize) {
        let bestIdx = indices[b];
        let bestVal = arr[bestIdx];
        for (let j = b + 1; j < Math.min(indices.length, b + bucketSize); j++) {
          const candidate = indices[j];
          if (arr[candidate] > bestVal) {
            bestVal = arr[candidate];
            bestIdx = candidate;
          }
        }
        const x = toX(freqs[bestIdx]).toFixed(1);
        const y = toY(toDisplayY(bestVal)).toFixed(1);
        path += b === 0 ? `M ${x} ${y}` : ` L ${x} ${y}`;
      }
      return path;
    };

    const primaryPath = buildPath(valsRaw);
    const overlayPath = ovRaw ? buildPath(ovRaw) : '';

    const xTicks =
      specSideMode === 'single'
        ? [xLo, (xLo + xHi) / 2, xHi]
        : [-xHi, -config.carrierFreqHz, 0, config.carrierFreqHz, xHi];

    return (
      <div className="ml-panel rounded-xl border p-3 sm:p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs sm:text-sm font-semibold text-[var(--ml-text-primary)]">
            {title}
          </h4>
          {overlayLabel && (
            <span className="font-mono text-[11px] text-[var(--ml-text-muted)]">
              Overlay: {overlayLabel}
            </span>
          )}
        </div>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full overflow-visible rounded-lg border border-[var(--ml-border-subtle)]"
          style={{ background: chart.plotBg }}
        >
          {/* Passband shading for band-limited noise */}
          {shadePassband && (
            <>
              <rect
                x={Math.max(padL, toX(shadePassband.lowHz))}
                y={padT}
                width={Math.max(
                  0,
                  Math.min(padL + plotW, toX(shadePassband.highHz)) -
                    Math.max(padL, toX(shadePassband.lowHz))
                )}
                height={plotH}
                fill={chart.bwShadeFill}
                stroke={chart.bwShadeStroke}
                strokeDasharray="4 3"
              />
              {specSideMode === 'double' && (
                <rect
                  x={Math.max(padL, toX(-shadePassband.highHz))}
                  y={padT}
                  width={Math.max(
                    0,
                    Math.min(padL + plotW, toX(-shadePassband.lowHz)) -
                      Math.max(padL, toX(-shadePassband.highHz))
                  )}
                  height={plotH}
                  fill={chart.bwShadeFill}
                  stroke={chart.bwShadeStroke}
                  strokeDasharray="4 3"
                />
              )}
            </>
          )}

          {/* Gridlines */}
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
              />
            );
          })}

          {overlayPath && (
            <path
              d={overlayPath}
              fill="none"
              stroke={overlayColor}
              strokeWidth={1.35}
              opacity={0.75}
            />
          )}
          {primaryPath && (
            <path
              d={primaryPath}
              fill="none"
              stroke={primaryColor}
              strokeWidth={1.8}
            />
          )}

          {/* Y axis labels */}
          <text
            x={padL - 6}
            y={padT + 9}
            textAnchor="end"
            fill={chart.tick}
            fontSize={10}
            fontFamily="monospace"
          >
            {specUnitMode === 'db'
              ? `${yMax.toFixed(0)} dB`
              : yMax < 0.01
                ? yMax.toExponential(1)
                : yMax.toFixed(2)}
          </text>
          <text
            x={padL - 6}
            y={padT + plotH}
            textAnchor="end"
            fill={chart.tick}
            fontSize={10}
            fontFamily="monospace"
          >
            {specUnitMode === 'db' ? `${yMin.toFixed(0)} dB` : '0'}
          </text>

          {/* X ticks */}
          {xTicks.map((tickHz, idx) => {
            const tx = toX(tickHz);
            if (tx < padL - 4 || tx > padL + plotW + 4) return null;
            return (
              <text
                key={`${tickHz}-${idx}`}
                x={tx}
                y={H - 8}
                textAnchor="middle"
                fill={chart.tick}
                fontSize={10}
                fontFamily="monospace"
              >
                {Math.round(tickHz)} Hz
              </text>
            );
          })}
        </svg>
      </div>
    );
  };

  // RF Spectrum view span around carrier
  const rfSpanHz = Math.min(
    m.sampleRateHz / 2,
    Math.max(
      config.carrierFreqHz + m.occupiedBandwidthHz * 1.15 + 300,
      config.carrierFreqHz + m.channelNoiseBandwidthHz * 0.9 + 300
    )
  );
  const rfLowFocus =
    specSideMode === 'single'
      ? Math.max(0, config.carrierFreqHz - Math.max(m.occupiedBandwidthHz, m.channelNoiseBandwidthHz) * 0.9 - 250)
      : 0;

  return (
    <div className="space-y-5">
      {/* Architecture Chain Overview */}
      <div className="ml-panel rounded-xl border p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-[var(--ml-accent-text)]" aria-hidden="true" />
            <span className="text-xs sm:text-sm font-semibold text-[var(--ml-text-primary)]">
              AWGN Channel Signal Chain:{' '}
              <span className="font-mono text-[var(--ml-accent-text)]">r(t) = a·s(t) + n(t)</span>
            </span>
          </div>
          <span className="text-[11px] font-mono text-[var(--ml-text-muted)]">
            Noise n(t) is added after modulation &amp; attenuation (not to m(t))
          </span>
        </div>
        <div className="grid gap-2 sm:grid-cols-5">
          {pipelineStages.map((stage) => (
            <div
              key={stage.key}
              className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] px-2.5 py-2"
            >
              <div className="text-[11px] font-medium text-[var(--ml-text-muted)]">
                {stage.label}
              </div>
              <div className="mt-0.5 font-mono text-xs font-semibold text-[var(--ml-text-primary)] tabular-nums">
                {stage.val}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Controls Tabs */}
      <div className="ml-card rounded-2xl border p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="ml-segmented">
            <button
              type="button"
              data-active={controlsTab === 'message'}
              aria-pressed={controlsTab === 'message'}
              onClick={() => setControlsTab('message')}
              className="ml-segmented-tab !min-h-[38px]"
            >
              1. Message Signal
            </button>
            <button
              type="button"
              data-active={controlsTab === 'modulator'}
              aria-pressed={controlsTab === 'modulator'}
              onClick={() => setControlsTab('modulator')}
              className="ml-segmented-tab !min-h-[38px]"
            >
              2. Modulator
            </button>
            <button
              type="button"
              data-active={controlsTab === 'channel'}
              aria-pressed={controlsTab === 'channel'}
              onClick={() => setControlsTab('channel')}
              className="ml-segmented-tab !min-h-[38px]"
            >
              3. Attenuation &amp; AWGN Channel
            </button>
          </div>

          <button
            type="button"
            onClick={() => setConfig(createDefaultAwgnChannelConfig())}
            className="ml-btn-secondary !min-h-[36px] !px-3 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset Parameters
          </button>
        </div>

        {controlsTab === 'message' && (
          <div className="space-y-4">
            <div className="grid gap-2 sm:grid-cols-4">
              {WAVEFORM_OPTIONS.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => setConfig((c) => ({ ...c, waveform: w.id }))}
                  aria-pressed={config.waveform === w.id}
                  className={`rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                    config.waveform === w.id
                      ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)]'
                      : 'border-[var(--ml-border)] bg-[var(--ml-bg-surface)] hover:border-[var(--ml-border-strong)]'
                  }`}
                >
                  <div className="text-xs font-semibold text-[var(--ml-text-primary)]">
                    {w.label}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-[var(--ml-text-muted)]">
                    {w.badge}
                  </div>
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
                onChange={(v) => setConfig((c) => ({ ...c, messageAmplitude: v }))}
              />
              <ParameterSlider
                label="Message Frequency (fₘ)"
                value={config.messageFreqHz}
                min={20}
                max={140}
                step={4}
                defaultValue={50}
                unit="Hz"
                precision={0}
                onChange={(v) => setConfig((c) => ({ ...c, messageFreqHz: v }))}
              />
              <ParameterSlider
                label="DC Offset"
                value={config.dcOffset}
                min={-1.0}
                max={1.0}
                step={0.1}
                defaultValue={0}
                unit="V"
                precision={1}
                onChange={(v) => setConfig((c) => ({ ...c, dcOffset: v }))}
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
                  hint={
                    config.waveform === 'pulse'
                      ? 'Unipolar pulse: 0 to +Aₘ'
                      : 'Bipolar square: −Aₘ to +Aₘ'
                  }
                  onChange={(v) => setConfig((c) => ({ ...c, dutyCycle: v }))}
                />
              )}
            </div>
          </div>
        )}

        {controlsTab === 'modulator' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="ml-segmented">
                {SCHEME_OPTIONS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    data-active={config.scheme === s.id}
                    aria-pressed={config.scheme === s.id}
                    onClick={() => setConfig((c) => ({ ...c, scheme: s.id }))}
                    className="ml-segmented-tab !min-h-[38px]"
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              {config.scheme === 'ssb' && (
                <div className="ml-segmented">
                  {(['usb', 'lsb'] as SsbSideband[]).map((sb) => (
                    <button
                      key={sb}
                      type="button"
                      data-active={config.ssbSideband === sb}
                      aria-pressed={config.ssbSideband === sb}
                      onClick={() => setConfig((c) => ({ ...c, ssbSideband: sb }))}
                      className="ml-segmented-tab !min-h-[38px]"
                    >
                      {sb.toUpperCase()} ({sb === 'usb' ? 'Upper' : 'Lower'})
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <ParameterSlider
                label="Carrier Amplitude (A_c)"
                value={config.carrierAmplitude}
                min={0.4}
                max={2.0}
                step={0.1}
                defaultValue={1.0}
                unit="V"
                precision={1}
                onChange={(v) => setConfig((c) => ({ ...c, carrierAmplitude: v }))}
              />
              <ParameterSlider
                label="Carrier Frequency (f_c)"
                value={config.carrierFreqHz}
                min={600}
                max={3600}
                step={100}
                defaultValue={1200}
                unit="Hz"
                precision={0}
                onChange={(v) => setConfig((c) => ({ ...c, carrierFreqHz: v }))}
              />

              {config.scheme === 'am' && (
                <ParameterSlider
                  label="AM Modulation Index (μ)"
                  value={config.amModulationIndex}
                  min={0.1}
                  max={1.6}
                  step={0.05}
                  defaultValue={0.75}
                  precision={2}
                  hint={
                    m.isOvermodulated
                      ? 'Overmodulated (1 + kₐm(t) < 0): phase reversals present!'
                      : 'Values > 1.0 demonstrate AM overmodulation'
                  }
                  onChange={(v) => setConfig((c) => ({ ...c, amModulationIndex: v }))}
                />
              )}
              {config.scheme === 'pm' && (
                <ParameterSlider
                  label="Phase Sensitivity (k_p)"
                  value={config.pmKpRadPerV}
                  min={0.2}
                  max={5.0}
                  step={0.1}
                  defaultValue={1.5}
                  unit="rad/V"
                  precision={1}
                  hint={`Peak phase deviation Δφ = ${m.peakPhaseDeviationRad.toFixed(2)} rad`}
                  onChange={(v) => setConfig((c) => ({ ...c, pmKpRadPerV: v }))}
                />
              )}
              {config.scheme === 'fm' && (
                <ParameterSlider
                  label="Frequency Sensitivity (k_f)"
                  value={config.fmKfHzPerV}
                  min={20}
                  max={400}
                  step={10}
                  defaultValue={150}
                  unit="Hz/V"
                  precision={0}
                  hint={`Peak Δf = ${m.peakFreqDeviationHz.toFixed(0)} Hz · β_FM = ${m.effectiveModIndex.toFixed(2)}`}
                  onChange={(v) => setConfig((c) => ({ ...c, fmKfHzPerV: v }))}
                />
              )}
            </div>

            {m.isOvermodulated && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/45 bg-amber-500/10 p-3 text-xs sm:text-sm text-amber-800 dark:text-amber-200">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  <strong>AM Overmodulation active:</strong> The envelope term{' '}
                  <code>1 + kₐm(t)</code> crosses below zero, causing carrier phase inversions that an
                  ideal envelope detector cannot track without distortion.
                </span>
              </div>
            )}
          </div>
        )}

        {controlsTab === 'channel' && (
          <div className="space-y-4">
            {/* Attenuation + Noise mode selectors */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-[var(--ml-text-muted)]">
                  Attenuation input:
                </span>
                <div className="ml-segmented">
                  <button
                    type="button"
                    data-active={attenInputMode === 'db'}
                    onClick={() => setAttenInputMode('db')}
                    className="ml-segmented-tab !min-h-[34px] !text-xs"
                  >
                    dB (A_dB)
                  </button>
                  <button
                    type="button"
                    data-active={attenInputMode === 'linear'}
                    onClick={() => setAttenInputMode('linear')}
                    className="ml-segmented-tab !min-h-[34px] !text-xs"
                  >
                    Linear Gain (a)
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-[var(--ml-text-muted)]">
                  Noise calibration:
                </span>
                <div className="ml-segmented">
                  <button
                    type="button"
                    data-active={config.noiseInputMode === 'psd-sigma-snr'}
                    onClick={() =>
                      setConfig((c) => ({ ...c, noiseInputMode: 'psd-sigma-snr' }))
                    }
                    className="ml-segmented-tab !min-h-[34px] !text-xs"
                  >
                    Coupled N₀/2 · σ² · SNR
                  </button>
                  <button
                    type="button"
                    data-active={config.noiseInputMode === 'thermal-ktb'}
                    onClick={() =>
                      setConfig((c) => ({ ...c, noiseInputMode: 'thermal-ktb' }))
                    }
                    className="ml-segmented-tab !min-h-[34px] !text-xs"
                  >
                    Thermal Noise (Pₙ = kTB)
                  </button>
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {attenInputMode === 'db' ? (
                <ParameterSlider
                  label="Channel Attenuation (A_dB)"
                  value={config.attenuationDb}
                  min={0}
                  max={24}
                  step={0.5}
                  defaultValue={3}
                  unit="dB"
                  precision={1}
                  hint={`a = 10^(−A_dB/20) = ${m.attenuationLinearGain.toFixed(3)} · Rx signal power = ${m.receivedSignalPowerW.toFixed(4)} W`}
                  onChange={(v) => setConfig((c) => updateConfigFromAttenuationDb(c, v))}
                />
              ) : (
                <ParameterSlider
                  label="Channel Amplitude Factor (a)"
                  value={Number(m.attenuationLinearGain.toFixed(3))}
                  min={0.06}
                  max={1.0}
                  step={0.02}
                  defaultValue={0.708}
                  precision={3}
                  hint={`Equivalent attenuation A_dB = ${config.attenuationDb.toFixed(2)} dB`}
                  onChange={(v) => setConfig((c) => updateConfigFromLinearGain(c, v))}
                />
              )}

              {/* Bandwidth mode */}
              <div className="ml-panel rounded-xl border p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-[var(--ml-text-primary)]">
                    Noise Bandwidth (B)
                  </span>
                  <div className="ml-segmented">
                    <button
                      type="button"
                      data-active={config.bandwidthMode === 'auto'}
                      onClick={() =>
                        setConfig((c) => ({ ...c, bandwidthMode: 'auto' }))
                      }
                      className="ml-segmented-tab !min-h-[30px] !px-2.5 !text-xs"
                    >
                      Auto
                    </button>
                    <button
                      type="button"
                      data-active={config.bandwidthMode === 'manual'}
                      onClick={() =>
                        setConfig((c) => ({ ...c, bandwidthMode: 'manual' }))
                      }
                      className="ml-segmented-tab !min-h-[30px] !px-2.5 !text-xs"
                    >
                      Manual
                    </button>
                  </div>
                </div>
                {config.bandwidthMode === 'auto' ? (
                  <p className="text-xs leading-relaxed text-[var(--ml-text-body)]">
                    Matched to occupied signal bandwidth:{' '}
                    <strong className="font-mono text-[var(--ml-accent-text)]">
                      B = {Math.round(m.channelNoiseBandwidthHz)} Hz
                    </strong>{' '}
                    ({Math.round(m.passbandLowHz)}–{Math.round(m.passbandHighHz)} Hz)
                  </p>
                ) : (
                  <ParameterSlider
                    variant="compact"
                    label="Manual Channel BW"
                    value={config.manualBandwidthHz}
                    min={60}
                    max={2800}
                    step={20}
                    defaultValue={400}
                    unit="Hz"
                    precision={0}
                    onChange={(v) =>
                      setConfig((c) => ({ ...c, manualBandwidthHz: v }))
                    }
                  />
                )}
              </div>

              {/* Random seed */}
              <div className="ml-panel rounded-xl border p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="awgn-seed-input"
                    className="text-sm font-medium text-[var(--ml-text-primary)]"
                  >
                    PRNG Seed
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setConfig((c) => ({
                        ...c,
                        seed: Math.floor(100 + Math.random() * 9800),
                      }))
                    }
                    className="ml-btn-secondary !min-h-[30px] !px-2.5 !text-xs"
                  >
                    New Seed
                  </button>
                </div>
                <input
                  id="awgn-seed-input"
                  type="number"
                  value={config.seed}
                  onChange={(e) => {
                    const parsed = Number(e.target.value);
                    if (Number.isFinite(parsed)) {
                      setConfig((c) => ({ ...c, seed: Math.round(parsed) }));
                    }
                  }}
                  className="ml-input w-full !py-1.5 font-mono text-sm"
                />
                <p className="text-[11px] text-[var(--ml-text-muted)]">
                  Fixes Gaussian realization for repeatable tests
                </p>
              </div>
            </div>

            {config.noiseInputMode === 'psd-sigma-snr' ? (
              <div className="grid gap-4 sm:grid-cols-3">
                <ParameterSlider
                  label="Noise PSD (N₀ / 2)"
                  value={Number((config.twoSidedPsdWPerHz * 1e5).toFixed(2))}
                  min={0.2}
                  max={40}
                  step={0.2}
                  defaultValue={4.0}
                  unit="×10⁻⁵ W/Hz"
                  precision={2}
                  hint={`N₀ = ${m.oneSidedN0WPerHz.toExponential(2)} W/Hz`}
                  onChange={(v) =>
                    setConfig((c) => updateConfigFromTwoSidedPsd(c, v * 1e-5))
                  }
                />
                <ParameterSlider
                  label="Noise Variance (σ² = N₀B)"
                  value={Number(m.noiseVarianceTheoreticalW.toFixed(4))}
                  min={0.001}
                  max={0.4}
                  step={0.002}
                  precision={4}
                  unit="W"
                  hint={`Adjusts N₀/2 and SNR(dB) consistently`}
                  onChange={(v) => setConfig((c) => updateConfigFromNoiseVariance(c, v))}
                />
                <ParameterSlider
                  label="Target Pre-Detection SNR"
                  value={Number(
                    Math.min(35, Math.max(-5, m.preDetectionSnrTheoreticalDb)).toFixed(1)
                  )}
                  min={-5}
                  max={35}
                  step={0.5}
                  unit="dB"
                  precision={1}
                  hint={`SNR_pre = a²Pₛ / Pₙ = ${m.preDetectionSnrTheoreticalLinear.toFixed(2)} (linear)`}
                  onChange={(v) => setConfig((c) => updateConfigFromTargetSnrDb(c, v))}
                />
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <ParameterSlider
                  label="Receiver Noise Temperature (T)"
                  value={config.temperatureK}
                  min={20}
                  max={1200}
                  step={10}
                  defaultValue={290}
                  unit="K"
                  precision={0}
                  hint={`N₀ = k_B·T = ${m.thermalN0WPerHz.toExponential(2)} W/Hz · Pₙ = ${m.thermalNoisePowerDbm.toFixed(1)} dBm`}
                  onChange={(v) => setConfig((c) => ({ ...c, temperatureK: v }))}
                />
                <ParameterSlider
                  label="TX Reference Level (for kTB calibration)"
                  value={config.txReferencePowerDbm}
                  min={-136}
                  max={-106}
                  step={1}
                  defaultValue={-124}
                  unit="dBm"
                  precision={0}
                  hint={`Rx Signal = ${m.thermalRxSignalPowerDbm.toFixed(1)} dBm · Physical Pₙ = kTB = ${m.thermalNoisePowerW.toExponential(2)} W`}
                  onChange={(v) => setConfig((c) => ({ ...c, txReferencePowerDbm: v }))}
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Dynamic / Static Playback Bar */}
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
        totalSteps={Math.max(1, visibleCount)}
        currentStep={playback.cursorIndex}
        onSeekStep={playback.scrubToIndex}
        seekLabel="Scrub AWGN time window"
        compact={compactMobileMode}
        stageLabel={
          activeTimeMs !== null
            ? `Inspection Cursor · t = ${activeTimeMs.toFixed(2)} ms`
            : 'Static Full-Window Inspection'
        }
        readoutText={
          activeGlobalIdx !== null
            ? `m=${result.message[activeGlobalIdx].toFixed(2)}V · a·s=${result.attenuated[activeGlobalIdx].toFixed(2)}V · n=${result.noise[activeGlobalIdx].toFixed(3)}V · r=${result.received[activeGlobalIdx].toFixed(2)}V`
            : `SNR_pre = ${m.preDetectionSnrMeasuredDb.toFixed(2)} dB`
        }
        description="Toggle Dynamic Flow vs Static View at any time — all channel and waveform parameters remain preserved."
      />

      {/* Synchronized Time-Domain Plots (5 stacked lanes with Zoom, Pan, and Inspection) */}
      <div className="ml-card rounded-2xl border p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <h3 className="font-display text-base sm:text-lg font-bold text-[var(--ml-text-primary)]">
              Synchronized Time-Domain Signals
            </h3>
            <p className="text-xs text-[var(--ml-text-muted)]">
              Window: {(result.timeSec[windowStart] * 1000).toFixed(1)}–
              {(result.timeSec[windowEnd - 1] * 1000).toFixed(1)} ms ({visibleCount} samples)
              {config.scheme === 'fm' && activeGlobalIdx !== null
                ? ` · Instantaneous f_i(t) = ${result.instFreqHz[activeGlobalIdx].toFixed(1)} Hz`
                : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="ml-segmented">
              <button
                type="button"
                data-active={rfScaleMode === 'shared'}
                onClick={() => setRfScaleMode('shared')}
                className="ml-segmented-tab !min-h-[32px] !px-2.5 !text-xs"
              >
                Shared RF Scale
              </button>
              <button
                type="button"
                data-active={rfScaleMode === 'auto'}
                onClick={() => setRfScaleMode('auto')}
                className="ml-segmented-tab !min-h-[32px] !px-2.5 !text-xs"
              >
                Auto-Fit Lanes
              </button>
            </div>

            <button
              type="button"
              onClick={() => setZoomLevel((z) => Math.max(1, z / 2))}
              disabled={zoomLevel <= 1}
              aria-label="Zoom out time axis"
              className="ml-btn-secondary !min-h-[32px] !px-2.5 !text-xs disabled:opacity-45"
            >
              <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <span className="font-mono text-xs text-[var(--ml-text-primary)] tabular-nums">
              {zoomLevel}×
            </span>
            <button
              type="button"
              onClick={() => setZoomLevel((z) => Math.min(16, z * 2))}
              disabled={zoomLevel >= 16}
              aria-label="Zoom in time axis"
              className="ml-btn-secondary !min-h-[32px] !px-2.5 !text-xs disabled:opacity-45"
            >
              <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {zoomLevel > 1 && (
          <div className="flex items-center gap-3 px-1">
            <Sliders className="h-3.5 w-3.5 text-[var(--ml-accent-text)]" aria-hidden="true" />
            <span className="text-xs font-medium text-[var(--ml-text-muted)] shrink-0">
              Pan Time Window:
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={panFraction}
              onChange={(e) => setPanFraction(Number(e.target.value))}
              aria-label="Pan zoomed time window"
              className="h-2 w-full cursor-pointer accent-[var(--ml-accent)]"
            />
          </div>
        )}

        <div className="space-y-2.5">
          {timeLanes.map((lane) => {
            const svg = buildTimeLaneSvg(lane.data, lane.sharedRf, lane.color);
            const activeVal =
              activeGlobalIdx !== null ? lane.data[activeGlobalIdx] : null;
            return (
              <div
                key={lane.id}
                className="rounded-xl border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-2.5"
              >
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[var(--ml-text-primary)]">
                    {lane.title}
                  </span>
                  {activeVal !== null && (
                    <span className="font-mono font-semibold text-[var(--ml-accent-text)] tabular-nums">
                      {activeVal >= 0 ? '+' : ''}
                      {activeVal.toFixed(3)} V
                    </span>
                  )}
                </div>
                <svg
                  viewBox={`0 0 ${svg.W} ${svg.H}`}
                  className="w-full cursor-crosshair select-none rounded-lg"
                  style={{ background: chart.plotBg }}
                  onMouseMove={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const relX =
                      ((e.clientX - rect.left) / rect.width) * svg.W - svg.padL;
                    const frac = Math.min(1, Math.max(0, relX / svg.plotW));
                    setHoveredViewIdx(Math.round(frac * (visibleCount - 1)));
                  }}
                  onMouseLeave={() => setHoveredViewIdx(null)}
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const relX =
                      ((e.clientX - rect.left) / rect.width) * svg.W - svg.padL;
                    const frac = Math.min(1, Math.max(0, relX / svg.plotW));
                    const localIdx = Math.round(frac * (visibleCount - 1));
                    playback.pause();
                    playback.setMode('dynamic');
                    playback.pause();
                    playback.setCursorIndex(localIdx);
                  }}
                >
                  <line
                    x1={svg.padL}
                    y1={svg.zeroY}
                    x2={svg.padL + svg.plotW}
                    y2={svg.zeroY}
                    stroke={chart.axis}
                    strokeDasharray="3 3"
                  />
                  <path
                    d={svg.d}
                    fill="none"
                    stroke={svg.color}
                    strokeWidth={1.6}
                  />
                  <text
                    x={svg.padL - 5}
                    y={16}
                    textAnchor="end"
                    fill={chart.tick}
                    fontSize={9}
                    fontFamily="monospace"
                  >
                    {svg.maxY.toFixed(1)}V
                  </text>
                  <text
                    x={svg.padL - 5}
                    y={svg.H - 8}
                    textAnchor="end"
                    fill={chart.tick}
                    fontSize={9}
                    fontFamily="monospace"
                  >
                    {svg.minY.toFixed(1)}V
                  </text>
                  {svg.cursorX !== null && svg.cursorY !== null && (
                    <>
                      <line
                        x1={svg.cursorX}
                        y1={4}
                        x2={svg.cursorX}
                        y2={svg.H - 4}
                        stroke={chart.crosshair}
                        strokeWidth={1.2}
                      />
                      <circle
                        cx={svg.cursorX}
                        cy={svg.cursorY}
                        r={3.5}
                        fill={svg.color}
                        stroke={chart.plotBg}
                        strokeWidth={1.2}
                      />
                    </>
                  )}
                </svg>
              </div>
            );
          })}
        </div>
      </div>

      {/* Frequency-Domain Plots */}
      <div className="ml-card rounded-2xl border p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base sm:text-lg font-bold text-[var(--ml-text-primary)]">
              Frequency-Domain Spectra &amp; Noise Power Spectral Density
            </h3>
            <p className="text-xs text-[var(--ml-text-muted)]">
              Band-limited AWGN uses a true zero-phase bandpass filter over [{Math.round(m.passbandLowHz)},{' '}
              {Math.round(m.passbandHighHz)}] Hz (B = {Math.round(m.channelNoiseBandwidthHz)} Hz).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="ml-segmented">
              <button
                type="button"
                data-active={specSideMode === 'single'}
                onClick={() => setSpecSideMode('single')}
                className="ml-segmented-tab !min-h-[34px] !px-2.5 !text-xs"
              >
                Single-Sided
              </button>
              <button
                type="button"
                data-active={specSideMode === 'double'}
                onClick={() => setSpecSideMode('double')}
                className="ml-segmented-tab !min-h-[34px] !px-2.5 !text-xs"
              >
                Double-Sided
              </button>
            </div>
            <div className="ml-segmented">
              <button
                type="button"
                data-active={specUnitMode === 'linear'}
                onClick={() => setSpecUnitMode('linear')}
                className="ml-segmented-tab !min-h-[34px] !px-2.5 !text-xs"
              >
                Linear
              </button>
              <button
                type="button"
                data-active={specUnitMode === 'db'}
                onClick={() => setSpecUnitMode('db')}
                className="ml-segmented-tab !min-h-[34px] !px-2.5 !text-xs"
              >
                dB Scale
              </button>
            </div>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          {renderSpectrumBox(
            'Message Signal Spectrum |M(f)|',
            result.spectra.message,
            'mag',
            0,
            Math.max(400, m.messageBandwidthHz * 2.4),
            chart.traceMessage
          )}
          {renderSpectrumBox(
            'Modulated Transmitted |S(f)| vs Received |R(f)|',
            result.spectra.transmitted,
            'mag',
            rfLowFocus,
            rfSpanHz,
            chart.tracePrimary,
            result.spectra.received,
            chart.traceFourier,
            'r(t) = a·s(t) + n(t)'
          )}
          {renderSpectrumBox(
            'Received Signal Total PSD S_r(f)',
            result.spectra.received,
            'psd',
            rfLowFocus,
            rfSpanHz,
            chart.traceFourier,
            result.spectra.noise,
            chart.traceDemod,
            'Noise floor S_n(f)',
            { lowHz: m.passbandLowHz, highHz: m.passbandHighHz }
          )}
        </div>

        {/* Dedicated Band-Limited AWGN PSD & Ensemble Averaging Card */}
        {(() => {
          const psdMode: AwgnPsdEstimationMode =
            config.psdEstimationMode ?? 'ensemble-averaging';
          const frameIdx = Math.max(
            0,
            Math.min(psdExp.cumulativeSingleSidedFrames.length - 1, activeRealizationCount - 1)
          );

          const singleFreqs =
            specSideMode === 'single' ? psdExp.singleSidedFreqs : psdExp.twoSidedFreqs;
          const singleArr =
            psdMode === 'ensemble-averaging'
              ? specSideMode === 'single'
                ? Array.from(psdExp.realizationSingleSidedFrames[frameIdx])
                : Array.from(psdExp.realizationTwoSidedFrames[frameIdx])
              : specSideMode === 'single'
                ? psdExp.singleRealizationSingleSidedPsd
                : psdExp.singleRealizationTwoSidedPsd;

          const avgFreqs = singleFreqs;
          const avgArr =
            psdMode === 'ensemble-averaging'
              ? specSideMode === 'single'
                ? Array.from(psdExp.cumulativeSingleSidedFrames[frameIdx])
                : Array.from(psdExp.cumulativeTwoSidedFrames[frameIdx])
              : null;

          const theoArr =
            specSideMode === 'single'
              ? psdExp.theoreticalSingleSidedPsd
              : psdExp.theoreticalTwoSidedPsd;

          const parsevalActiveAvgW =
            psdMode === 'ensemble-averaging'
              ? (() => {
                  const frame = psdExp.cumulativeSingleSidedFrames[frameIdx];
                  let sum = 0;
                  for (let i = 0; i < frame.length; i++) sum += frame[i] * psdExp.dfHz;
                  return sum;
                })()
              : psdExp.parsevalSingleW;

          const W = 860;
          const H = compactMobileMode ? 210 : 250;
          const padL = 58;
          const padR = 16;
          const padT = 18;
          const padB = 30;
          const plotW = W - padL - padR;
          const plotH = H - padT - padB;

          const xLo = specSideMode === 'single' ? Math.max(0, rfLowFocus) : -rfSpanHz;
          const xHi = rfSpanHz;

          const singleIndices: number[] = [];
          for (let i = 0; i < singleFreqs.length; i++) {
            if (singleFreqs[i] >= xLo && singleFreqs[i] <= xHi) singleIndices.push(i);
          }
          const avgIndices: number[] = [];
          for (let i = 0; i < avgFreqs.length; i++) {
            if (avgFreqs[i] >= xLo && avgFreqs[i] <= xHi) avgIndices.push(i);
          }

          const floorDb = -110;
          const toDisplayY = (val: number) => {
            if (specUnitMode === 'linear') return val;
            return Math.max(floorDb, 10 * Math.log10(Math.max(1e-12, val)));
          };

          let yMin = specUnitMode === 'linear' ? 0 : floorDb;
          let yMax = specUnitMode === 'linear' ? 1e-6 : -120;

          if (specUnitMode === 'linear') {
            for (const idx of singleIndices) {
              if (singleArr[idx] > yMax) yMax = singleArr[idx];
              if (theoArr[idx] > yMax) yMax = theoArr[idx];
            }
            if (avgArr) {
              for (const idx of avgIndices) {
                if (avgArr[idx] > yMax) yMax = avgArr[idx];
              }
            }
            yMax *= 1.18;
          } else {
            for (const idx of singleIndices) {
              const sDb = toDisplayY(singleArr[idx]);
              const tDb = toDisplayY(theoArr[idx]);
              if (sDb > yMax) yMax = sDb;
              if (tDb > yMax) yMax = tDb;
            }
            if (avgArr) {
              for (const idx of avgIndices) {
                const aDb = toDisplayY(avgArr[idx]);
                if (aDb > yMax) yMax = aDb;
              }
            }
            yMax = Math.max(yMin + 20, yMax + 6);
          }

          const toX = (f: number) =>
            padL + ((f - xLo) / Math.max(1, xHi - xLo)) * plotW;
          const toY = (v: number) =>
            padT + ((yMax - v) / Math.max(1e-9, yMax - yMin)) * plotH;

          const buildPathFor = (freqs: number[], vals: number[], indices: number[]) => {
            const maxPts = 320;
            const bucketSize = Math.max(1, Math.floor(indices.length / maxPts));
            let path = '';
            for (let b = 0; b < indices.length; b += bucketSize) {
              let bestIdx = indices[b];
              let bestVal = vals[bestIdx];
              for (let j = b + 1; j < Math.min(indices.length, b + bucketSize); j++) {
                const cand = indices[j];
                if (vals[cand] > bestVal) {
                  bestVal = vals[cand];
                  bestIdx = cand;
                }
              }
              const x = toX(freqs[bestIdx]).toFixed(1);
              const y = toY(toDisplayY(bestVal)).toFixed(1);
              path += b === 0 ? `M ${x} ${y}` : ` L ${x} ${y}`;
            }
            return path;
          };

          const singlePath = buildPathFor(singleFreqs, singleArr, singleIndices);
          const avgPath = avgArr ? buildPathFor(avgFreqs, avgArr, avgIndices) : '';
          const theoPath = singleIndices
            .map((idx, pos) => {
              const x = toX(singleFreqs[idx]).toFixed(1);
              const y = toY(toDisplayY(theoArr[idx])).toFixed(1);
              return pos === 0 ? `M ${x} ${y}` : ` L ${x} ${y}`;
            })
            .join(' ');

          const xTicks =
            specSideMode === 'single'
              ? [xLo, (xLo + xHi) / 2, xHi]
              : [-xHi, -config.carrierFreqHz, 0, config.carrierFreqHz, xHi];

          return (
            <div className="ml-panel rounded-2xl border p-4 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h4 className="font-display text-sm sm:text-base font-bold text-[var(--ml-text-primary)]">
                    Band-Limited AWGN PSD &amp; Statistical Averaging ({specSideMode === 'single' ? 'One-Sided N₀' : 'Two-Sided N₀/2'})
                  </h4>
                  <p className="text-xs text-[var(--ml-text-muted)]">
                    Compare a single random noise periodogram against averaged PSD estimates and the Theoretical Band-Limited AWGN PSD{' '}
                    <MathFormula latex="S_y(f)=|H(f)|^2 S_n(f)" />.
                  </p>
                </div>

                {/* Mode Switcher */}
                <div className="ml-segmented">
                  {(
                    [
                      { id: 'single', label: 'Single Periodogram' },
                      { id: 'ensemble-averaging', label: 'Noise Realization and PSD Averaging' },
                    ] as Array<{ id: AwgnPsdEstimationMode; label: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      data-active={psdMode === opt.id}
                      aria-pressed={psdMode === opt.id}
                      onClick={() => {
                        setIsAveragingPlaying(false);
                        setRealizationProgress(null);
                        setConfig((c) => ({ ...c, psdEstimationMode: opt.id }));
                      }}
                      className="ml-segmented-tab !min-h-[34px] !px-2.5 !text-xs"
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Experiment Action Toolbar */}
              <div className="grid gap-3 md:grid-cols-12 items-end">
                <div className="md:col-span-3 space-y-1">
                  <label
                    htmlFor="awgn-psd-seed"
                    className="block text-[11px] font-medium text-[var(--ml-text-muted)]"
                  >
                    PRNG Seed (Effective: {psdExp.effectiveSeed})
                  </label>
                  <input
                    id="awgn-psd-seed"
                    type="number"
                    value={config.seed}
                    onChange={(e) => {
                      const parsed = Number(e.target.value);
                      if (Number.isFinite(parsed)) {
                        setIsAveragingPlaying(false);
                        setRealizationProgress(null);
                        setConfig((c) => ({
                          ...c,
                          seed: Math.round(parsed),
                          realizationOffset: 0,
                        }));
                      }
                    }}
                    className="ml-input w-full !py-1.5 font-mono text-xs tabular-nums"
                  />
                </div>

                {psdMode === 'ensemble-averaging' && (
                  <div className="md:col-span-4">
                    <ParameterSlider
                      variant="compact"
                      label="Number of Realizations (M)"
                      value={config.averagingCount ?? 10}
                      min={1}
                      max={100}
                      step={1}
                      defaultValue={10}
                      precision={0}
                      hint={`Showing ${activeRealizationCount} / ${psdExp.averagingCount} averaged`}
                      onChange={(v) => {
                        setIsAveragingPlaying(false);
                        setRealizationProgress(null);
                        setConfig((c) => ({ ...c, averagingCount: Math.round(v) }));
                      }}
                    />
                  </div>
                )}

                <div
                  className={`${
                    psdMode === 'single' ? 'md:col-span-9' : 'md:col-span-5'
                  } flex flex-wrap items-center justify-end gap-2`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setIsAveragingPlaying(false);
                      setRealizationProgress(null);
                      setConfig((c) => ({
                        ...c,
                        realizationOffset: (c.realizationOffset ?? 0) + 1,
                      }));
                    }}
                    className="ml-btn-secondary !min-h-[34px] !px-3 text-xs"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    Generate New Realization
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAveragingPlaying(false);
                      setRealizationProgress(null);
                      setConfig((c) => ({
                        ...c,
                        seed: Math.floor(100 + Math.random() * 9800),
                        realizationOffset: 0,
                      }));
                    }}
                    className="ml-btn-secondary !min-h-[34px] !px-3 text-xs"
                  >
                    <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                    Generate New Seed Sequence
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAveragingPlaying(false);
                      setRealizationProgress(null);
                      setConfig((c) => ({
                        ...c,
                        seed: 1337,
                        averagingCount: 10,
                        realizationOffset: 0,
                      }));
                    }}
                    className="ml-btn-secondary !min-h-[34px] !px-3 text-xs"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Reset Experiment
                  </button>
                </div>
              </div>

              {/* Progressive Ensemble Averaging Playback Scrubber */}
              {psdMode === 'ensemble-averaging' && psdExp.cumulativeSingleSidedFrames.length > 1 && (
                <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] px-3 py-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (isAveragingPlaying) {
                        setIsAveragingPlaying(false);
                      } else {
                        if (activeRealizationCount >= maxRealizations) {
                          setRealizationProgress(1);
                        }
                        setIsAveragingPlaying(true);
                      }
                    }}
                    className="ml-btn-secondary !min-h-[30px] !px-2.5 text-xs"
                  >
                    {isAveragingPlaying ? (
                      <>
                        <Pause className="h-3 w-3" aria-hidden="true" /> Pause
                      </>
                    ) : (
                      <>
                        <Play className="h-3 w-3" aria-hidden="true" /> Animate Averaging
                      </>
                    )}
                  </button>
                  <input
                    type="range"
                    min={1}
                    max={maxRealizations}
                    step={1}
                    value={activeRealizationCount}
                    aria-label="Progressive realization averaging count"
                    onChange={(e) => {
                      setIsAveragingPlaying(false);
                      setRealizationProgress(Number(e.target.value));
                    }}
                    className="h-2 flex-1 min-w-[140px] cursor-pointer accent-[var(--ml-accent)]"
                  />
                  <span className="font-mono text-xs text-[var(--ml-text-primary)] tabular-nums">
                    k = {activeRealizationCount} / {maxRealizations} realizations
                  </span>
                </div>
              )}

              {/* SVG Chart */}
              <div className="ml-plot rounded-xl border p-2">
                <svg
                  viewBox={`0 0 ${W} ${H}`}
                  className="w-full overflow-visible rounded-lg"
                  style={{ background: chart.plotBg }}
                >
                  {/* Passband highlight */}
                  <rect
                    x={Math.max(padL, toX(m.passbandLowHz))}
                    y={padT}
                    width={Math.max(
                      0,
                      Math.min(padL + plotW, toX(m.passbandHighHz)) -
                        Math.max(padL, toX(m.passbandLowHz))
                    )}
                    height={plotH}
                    fill={chart.bwShadeFill}
                    stroke={chart.bwShadeStroke}
                    strokeDasharray="4 3"
                  />
                  {specSideMode === 'double' && (
                    <rect
                      x={Math.max(padL, toX(-m.passbandHighHz))}
                      y={padT}
                      width={Math.max(
                        0,
                        Math.min(padL + plotW, toX(-m.passbandLowHz)) -
                          Math.max(padL, toX(-m.passbandHighHz))
                      )}
                      height={plotH}
                      fill={chart.bwShadeFill}
                      stroke={chart.bwShadeStroke}
                      strokeDasharray="4 3"
                    />
                  )}

                  {[0.25, 0.5, 0.75].map((frac) => (
                    <line
                      key={frac}
                      x1={padL}
                      y1={padT + frac * plotH}
                      x2={padL + plotW}
                      y2={padT + frac * plotH}
                      stroke={chart.grid}
                    />
                  ))}

                  {/* 1. Single-Realization Noise Periodogram */}
                  {singlePath && (
                    <path
                      d={singlePath}
                      fill="none"
                      stroke={chart.traceDemod}
                      strokeWidth={psdMode === 'single' ? 1.8 : 1.1}
                      opacity={psdMode === 'single' ? 0.95 : 0.42}
                    />
                  )}

                  {/* 2. Averaged PSD Estimate */}
                  {avgPath && (
                    <path
                      d={avgPath}
                      fill="none"
                      stroke={chart.tracePrimary}
                      strokeWidth={2.2}
                    />
                  )}

                  {/* 3. Theoretical Band-Limited AWGN PSD */}
                  {theoPath && (
                    <path
                      d={theoPath}
                      fill="none"
                      stroke={chart.traceMessage}
                      strokeWidth={2.0}
                      strokeDasharray="6 4"
                    />
                  )}

                  <text
                    x={padL - 6}
                    y={padT + 9}
                    textAnchor="end"
                    fill={chart.tick}
                    fontSize={10}
                    fontFamily="monospace"
                  >
                    {specUnitMode === 'db' ? `${yMax.toFixed(0)} dB` : yMax.toExponential(1)}
                  </text>
                  <text
                    x={padL - 6}
                    y={padT + plotH}
                    textAnchor="end"
                    fill={chart.tick}
                    fontSize={10}
                    fontFamily="monospace"
                  >
                    {specUnitMode === 'db' ? `${yMin.toFixed(0)} dB` : '0'}
                  </text>

                  {xTicks.map((tickHz, idx) => {
                    const tx = toX(tickHz);
                    if (tx < padL - 4 || tx > padL + plotW + 4) return null;
                    return (
                      <text
                        key={`${tickHz}-${idx}`}
                        x={tx}
                        y={H - 8}
                        textAnchor="middle"
                        fill={chart.tick}
                        fontSize={10}
                        fontFamily="monospace"
                      >
                        {Math.round(tickHz)} Hz
                      </text>
                    );
                  })}
                </svg>
              </div>

              {/* Exact Required Trace Legend */}
              <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--ml-text-body)]">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <span
                    className="inline-block h-0.5 w-5"
                    style={{
                      backgroundColor: chart.traceDemod,
                      opacity: psdMode === 'single' ? 1 : 0.65,
                    }}
                  />
                  Single-Realization Noise Periodogram
                </span>
                {psdMode !== 'single' && (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--ml-text-primary)]">
                    <span
                      className="inline-block h-0.5 w-5"
                      style={{ backgroundColor: chart.tracePrimary }}
                    />
                    Averaged PSD Estimate
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <span
                    className="inline-block h-0.5 w-5 border-t-2 border-dashed"
                    style={{ borderColor: chart.traceMessage }}
                  />
                  Theoretical Band-Limited AWGN PSD
                </span>
              </div>

              {/* Parseval Verification & Comparison Note */}
              <div className="grid gap-3 md:grid-cols-4 text-xs">
                <div className="ml-metric-tile rounded-xl border p-2.5">
                  <div className="text-[11px] text-[var(--ml-text-muted)]">
                    Parseval ∫ Periodogram df
                  </div>
                  <div className="mt-0.5 font-mono font-semibold text-[var(--ml-text-primary)] tabular-nums">
                    {psdExp.parsevalSingleW.toFixed(5)} W
                  </div>
                </div>
                <div className="ml-metric-tile rounded-xl border p-2.5">
                  <div className="text-[11px] text-[var(--ml-text-muted)]">
                    Parseval ∫ Averaged PSD df
                  </div>
                  <div className="mt-0.5 font-mono font-semibold text-[var(--ml-text-primary)] tabular-nums">
                    {parsevalActiveAvgW.toFixed(5)} W
                  </div>
                </div>
                <div className="ml-metric-tile rounded-xl border p-2.5">
                  <div className="text-[11px] text-[var(--ml-text-muted)]">
                    Time Variance σ² (Meas / Theo)
                  </div>
                  <div className="mt-0.5 font-mono font-semibold text-[var(--ml-text-primary)] tabular-nums">
                    {m.noiseVarianceMeasuredW.toFixed(5)} / {m.noiseVarianceTheoreticalW.toFixed(5)} W
                  </div>
                </div>
                <div className="ml-metric-tile rounded-xl border p-2.5">
                  <div className="text-[11px] text-[var(--ml-text-muted)]">
                    Frequency Resolution Δf
                  </div>
                  <div className="mt-0.5 font-mono font-semibold text-[var(--ml-text-primary)] tabular-nums">
                    {psdExp.dfHz.toFixed(1)} Hz (N={m.sampleCount})
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
      </div>

      {/* Statistical Noise Verification & Quantitative Measurements */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Gaussian Histogram + PDF */}
        <div className="ml-card rounded-2xl border p-4 sm:p-5 lg:col-span-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-[var(--ml-text-primary)]">
                AWGN Amplitude Histogram &amp; Gaussian PDF
              </h3>
              <p className="text-xs text-[var(--ml-text-muted)]">
                Empirical sample distribution compared with{' '}
                <MathFormula latex="p(n)=\frac{1}{\sqrt{2\pi\sigma^2}}e^{-n^2/(2\sigma^2)}" />
              </p>
            </div>
          </div>

          {result.noiseHistogram.length > 0 ? (
            (() => {
              const W = 500;
              const H = 205;
              const padL = 42;
              const padR = 14;
              const padT = 14;
              const padB = 28;
              const plotW = W - padL - padR;
              const plotH = H - padT - padB;
              const bins = result.noiseHistogram;
              let maxPdf = 1e-6;
              for (const b of bins) {
                if (b.empiricalPdf > maxPdf) maxPdf = b.empiricalPdf;
                if (b.theoreticalPdf > maxPdf) maxPdf = b.theoreticalPdf;
              }
              maxPdf *= 1.15;
              const minC = bins[0].center;
              const maxC = bins[bins.length - 1].center;
              const barW = plotW / bins.length;
              const toX = (c: number) =>
                padL + ((c - minC) / Math.max(1e-6, maxC - minC)) * plotW;
              const toY = (p: number) => padT + (1 - p / maxPdf) * plotH;
              const pdfPath = bins
                .map((b, idx) => {
                  const x = toX(b.center).toFixed(1);
                  const y = toY(b.theoreticalPdf).toFixed(1);
                  return idx === 0 ? `M ${x} ${y}` : `L ${x} ${y}`;
                })
                .join(' ');

              return (
                <svg
                  viewBox={`0 0 ${W} ${H}`}
                  className="w-full rounded-lg border border-[var(--ml-border-subtle)]"
                  style={{ background: chart.plotBg }}
                >
                  {bins.map((b, idx) => {
                    const bx = padL + idx * barW + 1;
                    const by = toY(b.empiricalPdf);
                    const bh = Math.max(0, padT + plotH - by);
                    return (
                      <rect
                        key={idx}
                        x={bx}
                        y={by}
                        width={Math.max(2, barW - 2)}
                        height={bh}
                        fill={chart.tracePrimary}
                        opacity={0.45}
                      />
                    );
                  })}
                  <path
                    d={pdfPath}
                    fill="none"
                    stroke={chart.traceDemod}
                    strokeWidth={2.2}
                  />
                  <text
                    x={padL + plotW / 2}
                    y={H - 8}
                    textAnchor="middle"
                    fill={chart.tick}
                    fontSize={10}
                    fontFamily="monospace"
                  >
                    Noise Amplitude n (V) · ±4σ range
                  </text>
                </svg>
              );
            })()
          ) : (
            <p className="text-xs text-[var(--ml-text-muted)]">Noise variance is zero.</p>
          )}

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="ml-panel rounded-lg border p-2.5">
              <div className="text-[var(--ml-text-muted)]">Mean (Measured / Theory)</div>
              <div className="mt-0.5 font-mono font-semibold text-[var(--ml-text-primary)] tabular-nums">
                {m.noiseMeanMeasuredV.toFixed(5)} V / 0.00000 V
              </div>
            </div>
            <div className="ml-panel rounded-lg border p-2.5">
              <div className="text-[var(--ml-text-muted)]">Variance σ² (Meas / Theory)</div>
              <div className="mt-0.5 font-mono font-semibold text-[var(--ml-text-primary)] tabular-nums">
                {m.noiseVarianceMeasuredW.toFixed(5)} / {m.noiseVarianceTheoreticalW.toFixed(5)} W
              </div>
            </div>
          </div>
        </div>

        {/* Quantitative Measurements Table */}
        <div className="ml-card rounded-2xl border p-4 sm:p-5 lg:col-span-6 space-y-3">
          <h3 className="font-display text-base font-bold text-[var(--ml-text-primary)]">
            Quantitative Signal, Noise &amp; Power Breakdown
          </h3>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 text-xs">
            {[
              { label: 'Message Power Pₘ', val: `${m.messagePowerTotalW.toFixed(4)} W` },
              { label: 'Tx Modulated Power Pₛ', val: `${m.transmittedSignalPowerW.toFixed(4)} W` },
              { label: 'Rx Signal Power a²Pₛ', val: `${m.receivedSignalPowerW.toFixed(4)} W` },
              { label: 'Channel Noise Power Pₙ', val: `${m.noiseVarianceMeasuredW.toFixed(4)} W` },
              { label: 'Total Rx Power E[r²]', val: `${m.totalReceivedPowerW.toFixed(4)} W` },
              {
                label: 'Attenuation (A_dB / a)',
                val: `${m.attenuationDb.toFixed(1)} dB / ${m.attenuationLinearGain.toFixed(3)}`,
              },
              {
                label: 'SNR_pre (Measured)',
                val: `${m.preDetectionSnrMeasuredDb.toFixed(2)} dB (${m.preDetectionSnrMeasuredLinear.toFixed(1)}×)`,
              },
              {
                label: 'SNR_pre (Theory)',
                val: `${m.preDetectionSnrTheoreticalDb.toFixed(2)} dB`,
              },
              {
                label: 'Occupied / Noise BW',
                val: `${Math.round(m.occupiedBandwidthHz)} / ${Math.round(m.channelNoiseBandwidthHz)} Hz`,
              },
            ].map((item) => (
              <div key={item.label} className="ml-panel rounded-lg border p-2.5">
                <div className="text-[11px] text-[var(--ml-text-muted)]">{item.label}</div>
                <div className="mt-0.5 font-mono font-semibold text-[var(--ml-text-primary)] tabular-nums">
                  {item.val}
                </div>
              </div>
            ))}
          </div>

          <div className="ml-panel rounded-xl border p-3 text-xs leading-relaxed text-[var(--ml-text-body)] space-y-1.5">
            <p>
              <strong>Thermal Noise vs. AWGN:</strong> Physical thermal agitation in a receiver
              front-end produces flat noise PSD{' '}
              <MathFormula latex="N_0 = k_B T" /> and band-limited power{' '}
              <MathFormula latex="P_n = k_B T B" /> ({m.thermalNoisePowerDbm.toFixed(1)} dBm at{' '}
              {config.temperatureK} K over {Math.round(m.channelNoiseBandwidthHz)} Hz). Because
              receiver noise originates inside the front-end, attenuation{' '}
              <MathFormula latex="a" /> scales <MathFormula latex="s(t)" /> only — never{' '}
              <MathFormula latex="n(t)" />.
            </p>
            <p>
              <strong>Ideal White vs. Band-Limited AWGN:</strong> Theoretical white noise has a flat
              PSD over <MathFormula latex="(-\infty, +\infty)" /> (infinite power). Real receivers
              filter input noise to channel bandwidth <MathFormula latex="B" />, yielding finite
              variance <MathFormula latex="\sigma^2 = N_0 B" />.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
