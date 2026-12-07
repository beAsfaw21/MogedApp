import { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { useChartTheme } from '../../context/ThemeContext';
import { createDefaultSimulationConfig, runSimulation } from '../../simulation-engine/engine';
import type { SimulationConfig } from '../../types/simulation';

type HeroPreset = 'am' | 'fm' | 'gibbs';

export function HeroSignalCanvas() {
  const palette = useChartTheme();
  const [preset, setPreset] = useState<HeroPreset>('am');
  const [paramValue, setParamValue] = useState<number>(0.8);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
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
        phaseOffsetRef.current = (phaseOffsetRef.current + dt * 48) % 256;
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
      className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-6 shadow-md dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-2xl"
      data-testid="hero-signal-visualizer"
    >
      {/* Interactive Preset Tabs + Play/Pause */}
      <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 border-b border-slate-200 pb-3 sm:pb-4 dark:border-slate-800/80">
        <div
          className="flex items-center gap-1 overflow-x-auto no-scrollbar rounded-lg bg-slate-100 p-1 max-w-full dark:bg-slate-900"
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
              onClick={() => handlePresetChange(tab.id as HeroPreset)}
              className={`min-h-[44px] sm:min-h-[40px] rounded-md px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                preset === tab.id
                  ? 'bg-cyan-700 text-white font-semibold dark:bg-cyan-500 dark:text-slate-950'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setIsPlaying((p) => !p)}
          aria-label={isPlaying ? 'Pause live waveform' : 'Play live waveform'}
          className="inline-flex min-h-[44px] sm:min-h-[40px] items-center gap-1.5 sm:gap-2 rounded-lg border border-slate-300 bg-slate-50 px-3 sm:px-3.5 py-1.5 sm:py-2 text-xs sm:text-sm font-medium text-slate-700 hover:border-cyan-600/60 hover:text-cyan-800 dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-cyan-500/60 dark:hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isPlaying ? <Pause className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> : <Play className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
          <span>{isPlaying ? 'Pause' : 'Play'}</span>
        </button>
      </div>

      {/* Signal Flow Chain (Tx -> Channel -> Rx) */}
      <div className="mt-3 sm:mt-4 flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 sm:px-3.5 py-2 sm:py-2.5 text-xs sm:text-sm text-slate-500 dark:border-slate-800/70 dark:bg-[#070b16] dark:text-slate-400">
        <span className="font-mono text-slate-800 dark:text-slate-200 whitespace-nowrap">m(t) Input</span>
        <span className="hidden sm:block h-px flex-1 bg-gradient-to-r from-cyan-600/50 to-blue-600/50 dark:from-cyan-500/60 dark:to-blue-500/60" aria-hidden="true" />
        <span className="font-mono text-cyan-800 dark:text-cyan-300 whitespace-nowrap">
          {preset === 'am' ? 'AM Modulator' : preset === 'fm' ? 'FM VCO' : 'Fourier Sum'}
        </span>
        <span className="hidden sm:block h-px flex-1 bg-gradient-to-r from-blue-600/50 to-violet-600/50 dark:from-blue-500/60 dark:to-violet-500/60" aria-hidden="true" />
        <span className="font-mono text-slate-800 dark:text-slate-200 whitespace-nowrap">Spectrum &amp; Output</span>
      </div>

      {/* Main Oscilloscope Canvas */}
      <div className="relative mt-3 sm:mt-4 h-44 sm:h-68 w-full overflow-hidden rounded-xl border border-slate-200 bg-[#f8fafd] dark:border-slate-800/80 dark:bg-[#060913]">
        <canvas
          ref={canvasRef}
          className="h-full w-full block"
          aria-label="Live interactive signal waveform oscilloscope"
        />
        <div className="pointer-events-none absolute top-3 left-3.5 flex flex-wrap items-center gap-2 sm:gap-4 text-[13px] font-mono">
          <span className="rounded bg-white/90 px-2 py-0.5 text-sky-700 shadow-2xs dark:bg-[#060913]/85 dark:text-cyan-300 dark:shadow-none">
            ― {preset === 'gibbs' ? 'Fourier Partial Sum' : 'Transmitted s(t)'}
          </span>
          <span className={`rounded bg-white/90 px-2 py-0.5 shadow-2xs dark:bg-[#060913]/85 dark:shadow-none ${preset === 'am' ? 'text-violet-700 dark:text-violet-300' : 'text-blue-700 dark:text-sky-300'}`}>
            -- {preset === 'am' ? 'Envelope |z(t)|' : preset === 'fm' ? 'Message m(t)' : 'Ideal Square'}
          </span>
        </div>
      </div>

      {/* Live FFT Spectrum Mini-Bars */}
      <div className="mt-3 rounded-xl border border-slate-200 bg-[#f8fafd] px-3 sm:px-3.5 pt-2 pb-2.5 dark:border-slate-800/70 dark:bg-[#060913]">
        <div className="mb-1.5 sm:mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-sm font-mono text-slate-500 dark:text-slate-400">
          <span>FFT Magnitude (0 – 1.4 kHz)</span>
          <span className="text-slate-700 dark:text-slate-300">Peak: {simResult.measurements.dominantTxFreqHz.toFixed(0)} Hz</span>
        </div>
        <div className="flex h-10 sm:h-14 items-end gap-[2px]">
          {spectrumBars.map((bin, idx) => {
            const norm = Math.max(0.04, Math.min(1, (bin.txMagDb + 70) / 72));
            return (
              <div
                key={idx}
                style={{ height: `${Math.round(norm * 100)}%` }}
                className="flex-1 rounded-t-[1px] bg-gradient-to-t from-blue-600 to-sky-500 dark:from-blue-600/80 dark:to-cyan-400/90"
              />
            );
          })}
        </div>
      </div>

      {/* Parameter Slider & Live Measurements */}
      <div className="mt-3 sm:mt-4 space-y-3 sm:space-y-4">
        <div>
          <div className="mb-1.5 sm:mb-2 flex items-center justify-between text-xs sm:text-[15px]">
            <label htmlFor="hero-param-slider" className="font-medium text-slate-800 dark:text-slate-200">
              {sliderMeta.label}
            </label>
            <span className="font-mono font-semibold text-cyan-700 dark:text-cyan-300 tabular-nums">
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

        <div className="grid grid-cols-3 gap-2 sm:gap-4 border-t border-slate-200 pt-3 sm:pt-3.5 dark:border-slate-800/80">
          <div className="min-w-0">
            <div className="text-[11px] sm:text-sm text-slate-500 dark:text-slate-400">Carson BW</div>
            <div className="mt-0.5 font-mono text-sm sm:text-lg font-semibold text-slate-900 dark:text-slate-100 tabular-nums truncate">
              {simResult.measurements.carsonBandwidthHz.toFixed(0)} Hz
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-[11px] sm:text-sm text-slate-500 dark:text-slate-400">Tx Power</div>
            <div className="mt-0.5 font-mono text-sm sm:text-lg font-semibold text-slate-900 dark:text-slate-100 tabular-nums truncate">
              {simResult.measurements.txPowerW.toFixed(3)} W
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-[11px] sm:text-sm text-slate-500 dark:text-slate-400">
              {preset === 'am' ? 'State' : preset === 'fm' ? 'FM Regime' : 'Convergence'}
            </div>
            <div
              className={`mt-0.5 font-mono text-sm sm:text-lg font-semibold truncate ${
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
