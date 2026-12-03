import { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { createDefaultSimulationConfig, runSimulation } from '../../simulation-engine/engine';
import type { SimulationConfig } from '../../types/simulation';

type HeroPreset = 'am' | 'fm' | 'gibbs';

export function HeroSignalCanvas() {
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
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.09)';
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
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
        ctx.beginPath();
        ctx.moveTo(0, h / 2);
        ctx.lineTo(w, h / 2);
        ctx.stroke();

        const windowLen = 256;
        const samples = simResult.samples;
        const sampleLen = Math.max(1, samples.length - 1);
        const startIdx = Math.max(0, Math.floor(phaseOffsetRef.current));
        const maxY = preset === 'am' ? Math.max(2.2, 1 + paramValue) : 1.7;
        const yScale = (h * 0.36) / maxY;

        // Primary modulated or Fourier waveform
        ctx.strokeStyle = '#06b6d4';
        ctx.lineWidth = 2.1;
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

        // Secondary reference curve
        ctx.strokeStyle = preset === 'am' ? '#a78bfa' : '#38bdf8';
        ctx.lineWidth = 1.75;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        for (let i = 0; i < windowLen; i++) {
          const idx = ((startIdx + i) % sampleLen + sampleLen) % sampleLen;
          const s = samples[idx];
          const x = (i / (windowLen - 1)) * w;
          const val = preset === 'am' ? s.envelope : s.message;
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
  }, [simResult, isPlaying, preset, paramValue]);

  const sliderMeta =
    preset === 'am'
      ? {
          label: 'AM Modulation Index (μ)',
          hint: 'Raise μ above 1.0 to see the envelope invert and distort.',
          min: 0.2,
          max: 1.5,
          step: 0.05,
          unit: '',
        }
      : preset === 'fm'
      ? {
          label: 'FM Modulation Index (β)',
          hint: 'Higher β spreads signal energy into wider frequency sidebands.',
          min: 0.5,
          max: 6.0,
          step: 0.1,
          unit: '',
        }
      : {
          label: 'Fourier Sine Harmonics (N)',
          hint: 'Add more sine waves to sharpen the square edge and see corner overshoot.',
          min: 1,
          max: 25,
          step: 1,
          unit: 'waves',
        };

  const spectrumBars = useMemo(() => {
    return simResult.spectrum.slice(0, 128).filter((_, idx) => idx % 2 === 0).slice(0, 44);
  }, [simResult.spectrum]);

  return (
    <div
      className="rounded-xl border border-slate-800 bg-[#0b1120] p-5 sm:p-6 shadow-2xl"
      data-testid="hero-signal-visualizer"
    >
      {/* Interactive Preset Tabs + Play/Pause */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-900 p-1" role="tablist" aria-label="Interactive signal examples">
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
              className={`min-h-[36px] rounded-md px-3 py-1.5 text-[15px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                preset === tab.id
                  ? 'bg-cyan-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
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
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900 px-3.5 py-1.5 text-[15px] font-medium text-slate-200 hover:border-cyan-500/60 hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          <span>{isPlaying ? 'Pause' : 'Play'}</span>
        </button>
      </div>

      {/* Signal Flow Chain (Tx -> Channel -> Rx) */}
      <div className="mt-4 flex items-center justify-between gap-2 rounded-lg border border-slate-800/70 bg-[#070b16] px-3.5 py-2.5 text-[14px] text-slate-300">
        <span className="font-mono text-slate-200">Message m(t)</span>
        <span className="h-px flex-1 bg-gradient-to-r from-cyan-500/60 to-blue-500/60" aria-hidden="true" />
        <span className="font-mono text-cyan-300 font-medium">
          {preset === 'am' ? 'AM Modulator' : preset === 'fm' ? 'FM Modulator' : 'Fourier Sum'}
        </span>
        <span className="h-px flex-1 bg-gradient-to-r from-blue-500/60 to-violet-500/60" aria-hidden="true" />
        <span className="font-mono text-slate-200">Live Spectrum</span>
      </div>

      {/* Main Oscilloscope Canvas */}
      <div className="relative mt-4 h-52 w-full overflow-hidden rounded-lg border border-slate-800/80 bg-[#060913]">
        <canvas
          ref={canvasRef}
          className="h-full w-full block"
          aria-label="Live interactive signal waveform oscilloscope"
        />
        <div className="pointer-events-none absolute top-2.5 left-3 flex flex-wrap items-center gap-4 text-[13px] font-mono bg-[#060913]/80 px-2 py-0.5 rounded">
          <span className="text-cyan-300">
            ― {preset === 'gibbs' ? 'Fourier Sum' : 'Transmitted s(t)'}
          </span>
          <span className={preset === 'am' ? 'text-violet-300' : 'text-sky-300'}>
            -- {preset === 'am' ? 'Envelope |z(t)|' : preset === 'fm' ? 'Message m(t)' : 'Target Square'}
          </span>
        </div>
      </div>

      {/* Live FFT Spectrum Mini-Bars */}
      <div className="mt-3 rounded-lg border border-slate-800/70 bg-[#060913] px-3.5 pt-2.5 pb-2.5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[14px] font-mono text-slate-300">
          <span>Frequency Spectrum (0 – 1.4 kHz)</span>
          <span className="text-cyan-300">Strongest: {simResult.measurements.dominantTxFreqHz.toFixed(0)} Hz</span>
        </div>
        <div className="flex h-12 items-end gap-[2px]">
          {spectrumBars.map((bin, idx) => {
            const norm = Math.max(0.04, Math.min(1, (bin.txMagDb + 70) / 72));
            return (
              <div
                key={idx}
                style={{ height: `${Math.round(norm * 100)}%` }}
                className="flex-1 rounded-t-[1px] bg-gradient-to-t from-blue-600/80 to-cyan-400/90"
              />
            );
          })}
        </div>
      </div>

      {/* Parameter Slider & Live Measurements */}
      <div className="mt-4 space-y-4">
        <div>
          <div className="mb-1 flex items-center justify-between gap-2">
            <label htmlFor="hero-param-slider" className="moged-control font-medium text-slate-200">
              {sliderMeta.label}
            </label>
            <span className="font-mono text-[15px] font-semibold text-cyan-300 tabular-nums">
              {preset === 'gibbs' ? Math.round(paramValue) : paramValue.toFixed(2)}{' '}
              {sliderMeta.unit}
            </span>
          </div>
          <p className="mb-2 moged-support text-slate-400">{sliderMeta.hint}</p>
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

        <div className="grid grid-cols-3 gap-3 border-t border-slate-800/80 pt-3.5">
          <div>
            <div className="moged-support text-slate-400">Bandwidth</div>
            <div className="font-mono text-base font-semibold text-slate-100 tabular-nums">
              {simResult.measurements.carsonBandwidthHz.toFixed(0)} Hz
            </div>
          </div>
          <div>
            <div className="moged-support text-slate-400">Signal Power</div>
            <div className="font-mono text-base font-semibold text-slate-100 tabular-nums">
              {simResult.measurements.txPowerW.toFixed(3)} W
            </div>
          </div>
          <div>
            <div className="moged-support text-slate-400">
              {preset === 'am' ? 'Condition' : preset === 'fm' ? 'FM Mode' : 'Waves'}
            </div>
            <div
              className={`font-mono text-base font-semibold ${
                simResult.measurements.isOverModulated ? 'text-amber-400' : 'text-emerald-400'
              }`}
            >
              {preset === 'am'
                ? simResult.measurements.isOverModulated
                  ? 'Over-Mod'
                  : 'Clean'
                : preset === 'fm'
                ? paramValue >= 1
                  ? 'Wideband'
                  : 'Narrowband'
                : `${Math.round(paramValue)} waves`}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
