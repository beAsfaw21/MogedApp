import { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { useChartTheme } from '../../context/ThemeContext';
import { createDefaultSimulationConfig, runSimulation } from '../../simulation-engine/engine';
import {
  advanceSimulationCursor,
  type PlaybackSpeed,
} from '../../simulation-engine/playbackClock';
import { PlaybackSpeedSelector } from '../lab/PlaybackSpeedSelector';
import { handleRovingTabKeyDown } from '../../utils/a11y';
import { prefersReducedMotion } from '../../utils/motion';
import type { SimulationConfig } from '../../types/simulation';

type HeroPreset = 'am' | 'fm' | 'gibbs';

export function HeroSignalCanvas() {
  const palette = useChartTheme();
  const [preset, setPreset] = useState<HeroPreset>('am');
  const [paramValue, setParamValue] = useState<number>(0.8);
  const [isPlaying, setIsPlaying] = useState<boolean>(() => !prefersReducedMotion());
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const speedRef = useRef<PlaybackSpeed>(1);
  speedRef.current = speed;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const phaseOffsetRef = useRef<number>(0);

  const simConfig: SimulationConfig = useMemo(() => {
    const cfg = createDefaultSimulationConfig();
    cfg.channel.awgnEnabled = false;
    cfg.source.frequencyHz = 32;
    cfg.txRx.carrierFrequencyHz = 480;

    if (preset === 'am') {
      cfg.source.waveform = 'sine';
      cfg.txRx.modulation = 'am';
      cfg.txRx.amModulationIndex = paramValue;
      cfg.txRx.demodulation = 'envelope';
    } else if (preset === 'fm') {
      cfg.source.waveform = 'sine';
      cfg.txRx.modulation = 'fm';
      cfg.txRx.fmBeta = paramValue;
      cfg.txRx.demodulation = 'quadrature-fm';
    } else {
      cfg.source.waveform = 'square';
      cfg.source.harmonicsCount = Math.round(paramValue);
      cfg.txRx.modulation = 'baseband';
      cfg.txRx.demodulation = 'none';
    }
    return cfg;
  }, [preset, paramValue]);

  const simResult = useMemo(() => runSimulation(simConfig), [simConfig]);

  const handlePresetChange = (next: HeroPreset) => {
    setPreset(next);
    if (next === 'am') setParamValue(0.8);
    else if (next === 'fm') setParamValue(2.4);
    else setParamValue(5);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let lastTime = performance.now();

    const draw = (now: number) => {
      const dt = Math.max(0, Math.min(0.05, (now - lastTime) / 1000));
      lastTime = now;

      if (isPlaying && !prefersReducedMotion) {
        phaseOffsetRef.current = advanceSimulationCursor({
          cursorFloat: phaseOffsetRef.current,
          dtSec: dt,
          stepsPerSecond: 48,
          speed: speedRef.current,
          totalSteps: 256,
          wrap: true,
        }).nextCursorFloat;
      }

      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const targetW = Math.round(rect.width * dpr);
        const targetH = Math.round(rect.height * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }

        ctx.save();
        ctx.scale(dpr, dpr);
        const w = rect.width;
        const h = rect.height;

        ctx.clearRect(0, 0, w, h);

        // Subtle oscilloscope grid
        ctx.strokeStyle = palette.grid;
        ctx.lineWidth = 1;
        const cols = 8;
        const rows = 4;
        for (let c = 1; c < cols; c++) {
          const x = (w / cols) * c;
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
          ctx.stroke();
        }
        for (let r = 1; r < rows; r++) {
          const y = (h / rows) * r;
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }

        // Zero centerline
        ctx.strokeStyle = palette.axis;
        ctx.beginPath();
        ctx.moveTo(0, h / 2);
        ctx.lineTo(w, h / 2);
        ctx.stroke();

        const windowLen = 256;
        const samples = simResult.samples;
        const sampleLen = Math.max(1, samples.length - 1);
        const startIdx = Math.max(0, Math.floor(phaseOffsetRef.current));
        const maxY = preset === 'am' ? Math.max(2.2, 1 + paramValue) : 1.7;
        const yScale = (h * 0.4) / maxY;

        // Primary modulated or Fourier waveform
        ctx.strokeStyle = palette.tracePrimary;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < windowLen; i++) {
          const idx = ((startIdx + i) % sampleLen + sampleLen) % sampleLen;
          const s = samples[idx];
          const x = (i / (windowLen - 1)) * w;
          const val = preset === 'gibbs' ? s.fourierApprox : s.transmitted;
          const y = h / 2 - val * yScale;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Secondary reference curve (Envelope for AM, Message for FM, Ideal Square for Gibbs)
        ctx.strokeStyle = preset === 'am' ? palette.traceEnvelope : palette.traceSecondary;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        for (let i = 0; i < windowLen; i++) {
          const idx = ((startIdx + i) % sampleLen + sampleLen) % sampleLen;
          const s = samples[idx];
          const x = (i / (windowLen - 1)) * w;
          const val =
            preset === 'am'
              ? s.envelope
              : preset === 'fm'
              ? s.message
              : s.message;
          const y = h / 2 - val * yScale;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.restore();
      }

      if (isPlaying && !prefersReducedMotion) {
        rafId = requestAnimationFrame(draw);
      }
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [simResult, isPlaying, preset, paramValue, palette]);

  const sliderMeta =
    preset === 'am'
      ? { label: 'Modulation Index (μ)', min: 0.2, max: 1.5, step: 0.05, unit: '' }
      : preset === 'fm'
      ? { label: 'Modulation Index (β)', min: 0.5, max: 6.0, step: 0.1, unit: '' }
      : { label: 'Harmonic Terms (N)', min: 1, max: 25, step: 1, unit: 'terms' };

  const spectrumBars = useMemo(() => {
    return simResult.spectrum.slice(0, 128).filter((_, idx) => idx % 2 === 0).slice(0, 44);
  }, [simResult.spectrum]);

  return (
    <div
      className="ml-card rounded-2xl border p-4 sm:p-6 shadow-md dark:shadow-[0_14px_34px_rgba(0,0,0,0.42)]"
      data-testid="hero-signal-visualizer"
    >
      {/* Interactive Preset Tabs + Play/Pause */}
      <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 border-b border-[var(--ml-border)] pb-3.5 sm:pb-4">
        <div
          className="ml-segmented max-w-full overflow-x-auto no-scrollbar"
          role="tablist"
          aria-label="Hero simulation presets"
        >
          {[
            { id: 'am', label: 'AM Envelope' },
            { id: 'fm', label: 'FM Carrier' },
            { id: 'gibbs', label: 'Fourier Gibbs' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={preset === tab.id}
              tabIndex={preset === tab.id ? 0 : -1}
              data-active={preset === tab.id}
              onClick={() => handlePresetChange(tab.id as HeroPreset)}
              onKeyDown={(e) => handleRovingTabKeyDown(e, 'horizontal', true)}
              className="ml-segmented-tab !min-h-[38px] !px-3 sm:!px-3.5 !text-xs sm:!text-sm"
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PlaybackSpeedSelector
            speed={speed}
            onSpeedChange={setSpeed}
            compact
            ariaLabel="Hero preview playback speed"
          />
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            aria-pressed={isPlaying}
            aria-label={isPlaying ? 'Pause live waveform' : 'Play live waveform'}
            className="ml-btn-secondary !min-h-[38px] !rounded-lg !px-3.5 !py-1.5 !text-xs sm:!text-sm whitespace-nowrap shrink-0"
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 rounded-full transition-colors ${
                isPlaying
                  ? 'bg-emerald-500 dark:bg-emerald-400 motion-safe:animate-pulse'
                  : 'bg-[var(--ml-text-muted)]/55'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Signal Flow Chain (Tx -> Channel -> Rx) */}
      <div
        key={preset}
        className="ml-panel ml-tab-panel mt-3.5 sm:mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 sm:px-3.5 py-2 text-xs sm:text-[13px]"
      >
        <span className="rounded-md bg-[var(--ml-bg-surface)] border border-[var(--ml-border)] px-2 py-0.5 font-mono font-medium text-[var(--ml-text-primary)] whitespace-nowrap">
          m(t) Input
        </span>
        <span className="hidden sm:block h-px flex-1 bg-gradient-to-r from-[var(--ml-accent)]/50 to-[var(--ml-indigo)]/50" aria-hidden="true" />
        <span className="rounded-md bg-[var(--ml-accent-soft)] border border-[var(--ml-accent)]/25 px-2.5 py-0.5 font-mono font-semibold text-[var(--ml-accent-text)] whitespace-nowrap">
          {preset === 'am' ? 'AM Modulator' : preset === 'fm' ? 'FM VCO' : 'Fourier Sum'}
        </span>
        <span className="hidden sm:block h-px flex-1 bg-gradient-to-r from-[var(--ml-indigo)]/50 to-[var(--ml-accent)]/50" aria-hidden="true" />
        <span className="rounded-md bg-[var(--ml-bg-surface)] border border-[var(--ml-border)] px-2 py-0.5 font-mono font-medium text-[var(--ml-text-primary)] whitespace-nowrap">
          Spectrum &amp; Output
        </span>
      </div>

      {/* Main Oscilloscope Canvas */}
      <div className="relative mt-3 sm:mt-4 h-44 sm:h-68 w-full overflow-hidden rounded-xl border ml-plot">
        <canvas
          ref={canvasRef}
          role="img"
          className="h-full w-full block"
          aria-label="Live interactive signal waveform oscilloscope"
        />
        <div className="pointer-events-none absolute top-2.5 left-3 flex flex-wrap items-center gap-2 text-[11px] sm:text-xs font-mono">
          <span className="rounded-md border border-[var(--ml-border)] bg-[var(--ml-bg-surface)]/92 px-2 py-0.5 text-[var(--ml-accent-text)] shadow-2xs backdrop-blur-xs">
            ― {preset === 'gibbs' ? 'Fourier Partial Sum' : 'Transmitted s(t)'}
          </span>
          <span className="rounded-md border border-[var(--ml-border)] bg-[var(--ml-bg-surface)]/92 px-2 py-0.5 text-[var(--ml-indigo-text)] shadow-2xs backdrop-blur-xs">
            -- {preset === 'am' ? 'Envelope |z(t)|' : preset === 'fm' ? 'Message m(t)' : 'Ideal Square'}
          </span>
        </div>
      </div>

      {/* Live FFT Spectrum Mini-Bars */}
      <div className="mt-3 rounded-xl border ml-plot px-3 sm:px-3.5 pt-2.5 pb-2.5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs font-mono text-[var(--ml-text-muted)]">
          <span className="uppercase tracking-wider">FFT Magnitude (0 – 1.4 kHz)</span>
          <span className="font-semibold text-[var(--ml-text-secondary)]">Peak: {simResult.measurements.dominantTxFreqHz.toFixed(0)} Hz</span>
        </div>
        <div className="flex h-10 sm:h-14 items-end gap-[2px]" aria-hidden="true">
          {spectrumBars.map((bin, idx) => {
            const norm = Math.max(0.04, Math.min(1, (bin.txMagDb + 70) / 72));
            return (
              <div
                key={idx}
                style={{ height: `${Math.round(norm * 100)}%` }}
                className="flex-1 rounded-t-[1px] bg-gradient-to-t from-[var(--ml-indigo)] to-[var(--ml-accent)]"
              />
            );
          })}
        </div>
      </div>

      {/* Parameter Slider & Live Measurements */}
      <div className="mt-3.5 sm:mt-4 space-y-3.5">
        <div>
          <div className="mb-2 flex items-center justify-between gap-2 text-xs sm:text-sm">
            <label htmlFor="hero-param-slider" className="font-medium text-[var(--ml-text-secondary)]">
              {sliderMeta.label}
            </label>
            <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono text-xs sm:text-sm font-semibold text-[var(--ml-accent-text)] tabular-nums">
              {preset === 'gibbs' ? Math.round(paramValue) : paramValue.toFixed(2)}{' '}
              {sliderMeta.unit}
            </span>
          </div>
          <input
            id="hero-param-slider"
            type="range"
            min={sliderMeta.min}
            max={sliderMeta.max}
            step={sliderMeta.step}
            value={paramValue}
            onChange={(e) => setParamValue(Number(e.target.value))}
            className="moged-slider w-full"
          />
        </div>

        <div className="grid grid-cols-3 gap-2 sm:gap-3 pt-1">
          <div className="ml-metric-tile !p-2.5 sm:!p-3">
            <div className="text-[10px] sm:text-xs font-mono uppercase tracking-wider text-[var(--ml-text-muted)]">Carson BW</div>
            <div className="mt-1 font-mono text-sm sm:text-base font-bold text-[var(--ml-text-primary)] tabular-nums truncate">
              {simResult.measurements.carsonBandwidthHz.toFixed(0)} Hz
            </div>
          </div>
          <div className="ml-metric-tile !p-2.5 sm:!p-3">
            <div className="text-[10px] sm:text-xs font-mono uppercase tracking-wider text-[var(--ml-text-muted)]">Tx Power</div>
            <div className="mt-1 font-mono text-sm sm:text-base font-bold text-[var(--ml-text-primary)] tabular-nums truncate">
              {simResult.measurements.txPowerW.toFixed(3)} W
            </div>
          </div>
          <div className="ml-metric-tile !p-2.5 sm:!p-3">
            <div className="text-[10px] sm:text-xs font-mono uppercase tracking-wider text-[var(--ml-text-muted)]">
              {preset === 'am' ? 'State' : preset === 'fm' ? 'FM Regime' : 'Convergence'}
            </div>
            <div
              className={`mt-1 font-mono text-sm sm:text-base font-bold truncate ${
                simResult.measurements.isOverModulated
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {preset === 'am'
                ? simResult.measurements.isOverModulated
                  ? 'Over-Mod'
                  : 'Linear'
                : preset === 'fm'
                ? paramValue >= 1
                  ? 'Wideband'
                  : 'Narrowband'
                : `${Math.round(paramValue)} Terms`}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
