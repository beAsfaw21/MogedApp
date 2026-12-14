import { useEffect, useMemo, useState } from 'react';
import { Pause, Play, RotateCcw, SkipBack, SkipForward } from 'lucide-react';
import { useChartTheme } from '../../context/ThemeContext';
import {
  computeConvolutionBounds,
  createDefaultConvolutionConfig,
  runContinuousConvolutionLab,
  type ContinuousConvolutionConfig,
  type ConvSignalSpec,
  type ConvSignalType,
} from '../../simulation-engine/continuousConvolutionLab';
import { MathFormula } from '../ui/MathFormula';
import { ParameterSlider } from '../ui/ParameterSlider';

export interface ContinuousConvolutionLabPanelProps {
  compactMobileMode?: boolean;
}

type FoldShiftStep = 1 | 2 | 3 | 4 | 5 | 6;

const SIGNAL_TYPES: Array<{ id: ConvSignalType; label: string; expr: string }> = [
  { id: 'rect', label: 'Rectangular Pulse', expr: 'A rect((t−t₀)/T)' },
  { id: 'tri', label: 'Triangular Pulse', expr: 'A tri((t−t₀)/T)' },
  { id: 'exp', label: 'Decaying Exponential', expr: 'A e^(−a(t−t₀)) u(t−t₀)' },
  { id: 'step', label: 'Unit Step', expr: 'A u(t−t₀)' },
  { id: 'impulse', label: 'Unit Impulse', expr: 'A δ(t−t₀)' },
];

const WALKTHROUGH_STEPS: Array<{ step: FoldShiftStep; short: string; desc: string }> = [
  { step: 1, short: '1. Original', desc: 'Display x(τ) and h(τ) vs integration variable τ.' },
  { step: 2, short: '2. Fold', desc: 'Reflect impulse response around τ = 0: h(τ) → h(−τ).' },
  { step: 3, short: '3. Shift', desc: 'Displace folded response by t: h(−τ) → h(t − τ).' },
  { step: 4, short: '4. Multiply', desc: 'Compute pointwise product x(τ)·h(t − τ) on overlap [L(t), U(t)].' },
  { step: 5, short: '5. Integrate', desc: 'Evaluate signed area ∫ x(τ)h(t − τ) dτ at current t.' },
  { step: 6, short: '6. Build y(t)', desc: 'Sweep t across time to trace complete output waveform y(t).' },
];

export function ContinuousConvolutionLabPanel({
  compactMobileMode = false,
}: ContinuousConvolutionLabPanelProps = {}) {
  const palette = useChartTheme();
  const isLight = palette.mode === 'light';

  const [config, setConfig] = useState<ContinuousConvolutionConfig>(() =>
    createDefaultConvolutionConfig()
  );
  const [activeStep, setActiveStep] = useState<FoldShiftStep>(5);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<number>(1);
  const [showFullOutputGuide, setShowFullOutputGuide] = useState<boolean>(true);

  const updateSignalSpec = (
    which: 'xSpec' | 'hSpec',
    patch: Partial<ConvSignalSpec>
  ) => {
    setConfig((prev) => {
      const nextX = which === 'xSpec' ? { ...prev.xSpec, ...patch } : prev.xSpec;
      const nextH = which === 'hSpec' ? { ...prev.hSpec, ...patch } : prev.hSpec;
      const bounds = computeConvolutionBounds(nextX, nextH);
      const clampedT = Math.min(bounds.tMax, Math.max(bounds.tMin, prev.currentT));
      return {
        ...prev,
        xSpec: nextX,
        hSpec: nextH,
        ...bounds,
        currentT: clampedT,
      };
    });
  };

  const applyPreset = (
    name: 'default-rect' | 'rect-exp' | 'tri-rect' | 'step-exp' | 'sifting'
  ) => {
    setIsPlaying(false);
    if (name === 'default-rect') {
      setConfig(createDefaultConvolutionConfig());
      setActiveStep(5);
      return;
    }
    let nextX: ConvSignalSpec;
    let nextH: ConvSignalSpec;
    let targetT = 1.0;
    if (name === 'rect-exp') {
      nextX = { type: 'rect', amplitude: 1.5, duration: 2.0, shift: 1.0, decayRate: 1.0 };
      nextH = { type: 'exp', amplitude: 1.0, duration: 2.0, shift: 0.0, decayRate: 1.0 };
      targetT = 1.5;
    } else if (name === 'tri-rect') {
      nextX = { type: 'tri', amplitude: 1.5, duration: 1.5, shift: 0.0, decayRate: 1.0 };
      nextH = { type: 'rect', amplitude: 1.0, duration: 2.0, shift: 0.0, decayRate: 1.0 };
      targetT = 0.0;
    } else if (name === 'step-exp') {
      nextX = { type: 'step', amplitude: 1.0, duration: 2.0, shift: 0.0, decayRate: 1.0 };
      nextH = { type: 'exp', amplitude: 1.2, duration: 2.0, shift: 0.0, decayRate: 1.0 };
      targetT = 1.5;
    } else {
      nextX = { type: 'tri', amplitude: 2.0, duration: 1.5, shift: 0.0, decayRate: 1.0 };
      nextH = { type: 'impulse', amplitude: 1.5, duration: 2.0, shift: 1.0, decayRate: 1.0 };
      targetT = 1.0;
    }
    const bounds = computeConvolutionBounds(nextX, nextH);
    setConfig({
      xSpec: nextX,
      hSpec: nextH,
      ...bounds,
      currentT: targetT,
    });
    setActiveStep(5);
  };

  const handleSelectStep = (step: FoldShiftStep) => {
    setActiveStep(step);
    if (step === 1 || step === 2) {
      setIsPlaying(false);
    } else if (step === 6) {
      setConfig((prev) => ({
        ...prev,
        currentT: prev.currentT >= prev.tMax - 0.1 ? prev.tMin : prev.currentT,
      }));
      setIsPlaying(true);
    }
  };

  const handleReset = () => {
    setIsPlaying(false);
    setConfig((prev) => ({ ...prev, currentT: prev.tMin }));
    setActiveStep(1);
  };

  useEffect(() => {
    if (!isPlaying) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      setIsPlaying(false);
      return;
    }

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.08, (now - lastTs) / 1000);
      lastTs = now;
      setConfig((prev) => {
        const span = prev.tMax - prev.tMin;
        const rate = (span / 7.5) * speed;
        let nextT = prev.currentT + rate * dt;
        if (nextT > prev.tMax) {
          nextT = prev.tMin;
        }
        return { ...prev, currentT: Number(nextT.toFixed(2)) };
      });
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying, speed]);

  const result = useMemo(() => runContinuousConvolutionLab(config), [config]);

  // --- SVG Geometry ---
  const gw = 540;
  const gh = 218;
  const padL = 52;
  const padR = 16;
  const padT = 20;
  const padB = 30;
  const plotW = gw - padL - padR;
  const plotH = gh - padT - padB;

  const { tauMin, tauMax, tMin, tMax, currentT } = config;
  const toTauX = (tau: number) =>
    padL + ((tau - tauMin) / Math.max(1e-6, tauMax - tauMin)) * plotW;
  const toOutX = (t: number) =>
    padL + ((t - tMin) / Math.max(1e-6, tMax - tMin)) * plotW;

  const symY = (v: number, peak: number) =>
    padT + plotH / 2 - (v / Math.max(0.25, peak * 1.15)) * (plotH / 2);

  const xPath = useMemo(
    () =>
      result.tauSamples
        .map((s, i) => `${i === 0 ? 'M' : 'L'} ${toTauX(s.tau).toFixed(1)} ${symY(s.xVal, result.peakTauX).toFixed(1)}`)
        .join(' '),
    [result.tauSamples, result.peakTauX, tauMin, tauMax]
  );

  const hOrigPath = useMemo(
    () =>
      result.tauSamples
        .map((s, i) => `${i === 0 ? 'M' : 'L'} ${toTauX(s.tau).toFixed(1)} ${symY(s.hOrigVal, result.peakTauH).toFixed(1)}`)
        .join(' '),
    [result.tauSamples, result.peakTauH, tauMin, tauMax]
  );

  const hFoldedPath = useMemo(
    () =>
      result.tauSamples
        .map((s, i) => `${i === 0 ? 'M' : 'L'} ${toTauX(s.tau).toFixed(1)} ${symY(s.hFoldedVal, result.peakTauH).toFixed(1)}`)
        .join(' '),
    [result.tauSamples, result.peakTauH, tauMin, tauMax]
  );

  const hShiftedPath = useMemo(
    () =>
      result.tauSamples
        .map((s, i) => `${i === 0 ? 'M' : 'L'} ${toTauX(s.tau).toFixed(1)} ${symY(s.hShiftedVal, result.peakTauH).toFixed(1)}`)
        .join(' '),
    [result.tauSamples, result.peakTauH, tauMin, tauMax]
  );

  const productPath = useMemo(
    () =>
      result.tauSamples
        .map((s, i) => `${i === 0 ? 'M' : 'L'} ${toTauX(s.tau).toFixed(1)} ${symY(s.productVal, result.peakProduct).toFixed(1)}`)
        .join(' '),
    [result.tauSamples, result.peakProduct, tauMin, tauMax]
  );

  const productAreaPath = useMemo(() => {
    if (result.tauSamples.length === 0) return '';
    const zeroY = symY(0, result.peakProduct).toFixed(1);
    const firstX = toTauX(result.tauSamples[0].tau).toFixed(1);
    const lastX = toTauX(result.tauSamples[result.tauSamples.length - 1].tau).toFixed(1);
    const pts = result.tauSamples
      .map((s) => `${toTauX(s.tau).toFixed(1)} ${symY(s.productVal, result.peakProduct).toFixed(1)}`)
      .join(' L ');
    return `M ${firstX} ${zeroY} L ${pts} L ${lastX} ${zeroY} Z`;
  }, [result.tauSamples, result.peakProduct, tauMin, tauMax]);

  const fullOutputPath = useMemo(
    () =>
      result.outputCurve
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toOutX(p.t).toFixed(1)} ${symY(p.y, result.peakOutput).toFixed(1)}`)
        .join(' '),
    [result.outputCurve, result.peakOutput, tMin, tMax]
  );

  const revealedOutputSamples = useMemo(() => {
    const filtered = result.outputCurve.filter((p) => p.t <= currentT + 1e-6);
    if (filtered.length === 0) return [{ t: currentT, y: result.currentY }];
    const last = filtered[filtered.length - 1];
    if (Math.abs(last.t - currentT) > 1e-4) {
      return [...filtered, { t: currentT, y: result.currentY }];
    }
    return filtered;
  }, [result.outputCurve, result.currentY, currentT]);

  const revealedOutputPath = useMemo(
    () =>
      revealedOutputSamples
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toOutX(p.t).toFixed(1)} ${symY(p.y, result.peakOutput).toFixed(1)}`)
        .join(' '),
    [revealedOutputSamples, result.peakOutput, tMin, tMax]
  );

  const revealedOutputAreaPath = useMemo(() => {
    if (revealedOutputSamples.length < 2) return '';
    const zeroY = symY(0, result.peakOutput).toFixed(1);
    const firstX = toOutX(revealedOutputSamples[0].t).toFixed(1);
    const lastX = toOutX(revealedOutputSamples[revealedOutputSamples.length - 1].t).toFixed(1);
    const pts = revealedOutputSamples
      .map((p) => `${toOutX(p.t).toFixed(1)} ${symY(p.y, result.peakOutput).toFixed(1)}`)
      .join(' L ');
    return `M ${firstX} ${zeroY} L ${pts} L ${lastX} ${zeroY} Z`;
  }, [revealedOutputSamples, result.peakOutput, tMin, tMax]);

  const handleOutputScrub = (e: React.MouseEvent<SVGSVGElement>) => {
    if (e.buttons !== 1 && e.type === 'mousemove') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const xSvg = ((e.clientX - rect.left) / rect.width) * gw;
    const nextT = tMin + ((xSvg - padL) / plotW) * (tMax - tMin);
    setIsPlaying(false);
    setConfig((prev) => ({
      ...prev,
      currentT: Number(Math.min(tMax, Math.max(tMin, nextT)).toFixed(2)),
    }));
  };

  const renderImpulseArrow = (
    xPx: number,
    zeroY: number,
    tipY: number,
    area: number,
    color: string,
    label: string
  ) => {
    const isUp = area >= 0;
    const arrowPts = isUp
      ? `${xPx},${tipY} ${xPx - 5},${tipY + 8} ${xPx + 5},${tipY + 8}`
      : `${xPx},${tipY} ${xPx - 5},${tipY - 8} ${xPx + 5},${tipY - 8}`;
    return (
      <g>
        <line x1={xPx} y1={zeroY} x2={xPx} y2={tipY} stroke={color} strokeWidth="2.8" />
        <polygon points={arrowPts} fill={color} />
        <text
          x={xPx + 6}
          y={isUp ? tipY + 13 : tipY - 7}
          fill={color}
          fontSize="10.5"
          fontWeight="600"
          fontFamily="IBM Plex Mono, monospace"
        >
          {label}
        </text>
      </g>
    );
  };

  const renderSignalPanel = (
    title: string,
    which: 'xSpec' | 'hSpec',
    spec: ConvSignalSpec,
    accentClass: string
  ) => (
    <div className="ml-panel rounded-xl border p-3.5 sm:p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={`font-display text-sm sm:text-base font-bold ${accentClass}`}>
          {title}
        </span>
        <span className="font-mono text-[11px] text-[var(--ml-text-muted)]">
          {SIGNAL_TYPES.find((s) => s.id === spec.type)?.expr}
        </span>
      </div>

      <div>
        <label htmlFor={`conv-type-${which}`} className="sr-only">
          {title} signal type
        </label>
        <select
          id={`conv-type-${which}`}
          value={spec.type}
          onChange={(e) =>
            updateSignalSpec(which, { type: e.target.value as ConvSignalType })
          }
          className="ml-select w-full"
        >
          {SIGNAL_TYPES.map((st) => (
            <option
              key={st.id}
              value={st.id}
              className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]"
            >
              {st.label} — {st.expr}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2">
        <ParameterSlider
          label={spec.type === 'impulse' ? 'Impulse Weight (A)' : 'Amplitude (A)'}
          value={spec.amplitude}
          min={0.5}
          max={3.0}
          step={0.25}
          defaultValue={1.0}
          precision={2}
          variant="compact"
          onChange={(v) => updateSignalSpec(which, { amplitude: v })}
        />

        {(spec.type === 'rect' || spec.type === 'tri') && (
          <ParameterSlider
            label={spec.type === 'rect' ? 'Duration (T)' : 'Half-Width (T)'}
            value={spec.duration}
            min={0.5}
            max={4.0}
            step={0.25}
            defaultValue={2.0}
            unit="s"
            precision={2}
            variant="compact"
            onChange={(v) => updateSignalSpec(which, { duration: v })}
          />
        )}

        {spec.type === 'exp' && (
          <ParameterSlider
            label="Decay Rate (a > 0)"
            value={spec.decayRate}
            min={0.3}
            max={2.5}
            step={0.1}
            defaultValue={1.0}
            unit="s⁻¹"
            precision={1}
            variant="compact"
            onChange={(v) => updateSignalSpec(which, { decayRate: v })}
          />
        )}

        <ParameterSlider
          label="Time Shift (t₀)"
          value={spec.shift}
          min={-3.0}
          max={3.0}
          step={0.25}
          defaultValue={0.0}
          unit="s"
          precision={2}
          variant="compact"
          onChange={(v) => updateSignalSpec(which, { shift: v })}
        />
      </div>
    </div>
  );

  const overlapLeftPx =
    result.overlapInfo.hasOverlap &&
    !result.overlapInfo.isImpulseSifting &&
    result.overlapInfo.lowerLimit !== null
      ? toTauX(Math.max(tauMin, result.overlapInfo.lowerLimit))
      : null;
  const overlapRightPx =
    result.overlapInfo.hasOverlap &&
    !result.overlapInfo.isImpulseSifting &&
    result.overlapInfo.upperLimit !== null
      ? toTauX(Math.min(tauMax, result.overlapInfo.upperLimit))
      : null;

  const hoverBadgeColor = isLight
    ? 'border-teal-600/35 bg-teal-50 text-teal-800'
    : 'border-teal-400/35 bg-teal-500/10 text-teal-200';

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* C1. Mathematical Foundation */}
      <div className="ml-panel rounded-2xl border p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--ml-accent-text)]">
              Continuous-Time Convolution Integral
            </div>
            <h3 className="mt-0.5 font-display text-lg sm:text-xl font-bold text-[var(--ml-text-primary)]">
              Fold, Shift, Multiply &amp; Integrate in Continuous Time
            </h3>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => applyPreset('default-rect')}
              className="ml-chip cursor-pointer text-xs font-mono text-[var(--ml-accent-text)]"
            >
              Rect * Rect (Default)
            </button>
            <button
              type="button"
              onClick={() => applyPreset('rect-exp')}
              className="ml-chip cursor-pointer text-xs font-mono"
            >
              Rect * Exp
            </button>
            <button
              type="button"
              onClick={() => applyPreset('tri-rect')}
              className="ml-chip cursor-pointer text-xs font-mono"
            >
              Tri * Rect
            </button>
            <button
              type="button"
              onClick={() => applyPreset('step-exp')}
              className="ml-chip cursor-pointer text-xs font-mono"
            >
              Step * Exp
            </button>
            <button
              type="button"
              onClick={() => applyPreset('sifting')}
              className="ml-chip cursor-pointer text-xs font-mono"
            >
              Tri * δ(t−t₀)
            </button>
          </div>
        </div>

        <div className="ml-plot rounded-xl border px-3 sm:px-4 py-3 overflow-x-auto">
          <MathFormula
            latex={String.raw`\boxed{y(t) = x(t) * h(t) = \int_{-\infty}^{\infty} x(\tau)\,h(t - \tau)\,d\tau}`}
            displayMode
          />
        </div>

        <div className="grid gap-2.5 text-xs sm:text-[13px] text-[var(--ml-text-body)] sm:grid-cols-2 lg:grid-cols-5">
          <div className="ml-metric-tile">
            <span className="font-mono font-bold text-[var(--ml-accent-text)]">x(τ):</span> Fixed input signal plotted vs integration variable τ.
          </div>
          <div className="ml-metric-tile">
            <span className="font-mono font-bold text-[var(--ml-indigo-text)]">h(t−τ):</span> Impulse response folded to h(−τ) and shifted by t.
          </div>
          <div className="ml-metric-tile">
            <span className="font-mono font-bold text-[var(--ml-text-primary)]">τ:</span> Dummy integration variable swept inside the integral.
          </div>
          <div className="ml-metric-tile">
            <span className="font-mono font-bold text-amber-700 dark:text-amber-300">t:</span> Independent output time controlling shift displacement.
          </div>
          <div className="ml-metric-tile">
            <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">y(t):</span> Area under x(τ)h(t−τ) at shift instant t.
          </div>
        </div>
      </div>

      {/* C2. Two Independent Signal-Selection Panels */}
      <div className="ml-card rounded-2xl border p-4 sm:p-5 space-y-4">
        <div className="text-sm font-semibold text-[var(--ml-text-primary)]">
          C2. Continuous-Time Signal Selection
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          {renderSignalPanel('Input Signal x(t)', 'xSpec', config.xSpec, 'text-[var(--ml-accent-text)]')}
          {renderSignalPanel('Impulse Response h(t)', 'hSpec', config.hSpec, 'text-[var(--ml-indigo-text)]')}
        </div>
      </div>

      {/* C4. Interactive Fold-and-Shift Process & Transport Controls */}
      <div className="ml-card rounded-2xl border p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--ml-accent-text)]">
              Interactive Fold-and-Shift Walkthrough
            </div>
            <p className="mt-0.5 text-xs sm:text-sm text-[var(--ml-text-muted)]">
              {WALKTHROUGH_STEPS.find((s) => s.step === activeStep)?.desc}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setConfig((p) => ({ ...p, currentT: Math.max(p.tMin, Number((p.currentT - 0.25).toFixed(2))) }));
              }}
              aria-label="Step backward"
              className="ml-btn-icon !h-9 !w-9"
            >
              <SkipBack className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (activeStep <= 2) setActiveStep(6);
                setIsPlaying((v) => !v);
              }}
              className="ml-btn-primary !min-h-[36px] !px-3.5 !py-1.5 text-xs"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
              <span>{isPlaying ? 'Pause' : 'Play Sweep'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setConfig((p) => ({ ...p, currentT: Math.min(p.tMax, Number((p.currentT + 0.25).toFixed(2))) }));
              }}
              aria-label="Step forward"
              className="ml-btn-icon !h-9 !w-9"
            >
              <SkipForward className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="ml-btn-secondary !min-h-[36px] !px-3 !py-1.5 text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
            <div className="ml-segmented inline-flex rounded-lg p-0.5 text-[11px] font-mono">
              {[0.5, 1, 2].map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => setSpeed(sp)}
                  className={`rounded-md px-2 py-1 cursor-pointer ${
                    speed === sp ? 'bg-[var(--ml-accent)] text-[#061217] font-bold' : 'text-[var(--ml-text-secondary)]'
                  }`}
                >
                  {sp}×
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 6-Step Selector */}
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6">
          {WALKTHROUGH_STEPS.map((st) => (
            <button
              key={st.step}
              type="button"
              onClick={() => handleSelectStep(st.step)}
              className={`rounded-xl border px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                activeStep === st.step
                  ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]'
                  : 'border-[var(--ml-border)] bg-[var(--ml-bg-surface)] text-[var(--ml-text-body)]'
              }`}
            >
              {st.short}
            </button>
          ))}
        </div>

        {/* Shift Parameter t Slider */}
        <ParameterSlider
          label="Shift Parameter (t)"
          value={config.currentT}
          min={config.tMin}
          max={config.tMax}
          step={0.05}
          defaultValue={0.0}
          unit="s"
          precision={2}
          showNumericInput={!compactMobileMode}
          hint="Moves h(t − τ) rightward as t increases and evaluates y(t) = ∫ x(τ)h(t − τ) dτ."
          onChange={(v) => {
            setIsPlaying(false);
            if (activeStep <= 2) setActiveStep(3);
            setConfig((prev) => ({ ...prev, currentT: v }));
          }}
        />
      </div>

      {/* C5. Dynamic Integration Limits & Live Overlap Phase */}
      <div className="ml-panel rounded-2xl border p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">
              Dynamic Integration Limits:
            </span>
            <span className={`rounded-lg border px-2.5 py-1 font-mono text-xs font-bold ${hoverBadgeColor}`}>
              {result.overlapInfo.phaseLabel}
            </span>
          </div>
          <div className="font-mono text-sm sm:text-base font-bold text-[var(--ml-accent-text)] tabular-nums">
            y({currentT.toFixed(2)} s) = {result.currentY.toFixed(4)}
          </div>
        </div>

        <div className="ml-plot rounded-xl border px-3 py-2.5 overflow-x-auto">
          <MathFormula latex={result.overlapInfo.limitsLatex} displayMode />
        </div>

        <p className="text-xs sm:text-sm leading-relaxed text-[var(--ml-text-body)]">
          {result.overlapInfo.phaseDescription}
          {result.overlapInfo.hasOverlap &&
            !result.overlapInfo.isImpulseSifting &&
            result.overlapInfo.lowerLimit !== null &&
            result.overlapInfo.upperLimit !== null && (
              <span className="ml-1 font-mono font-semibold text-[var(--ml-accent-text)]">
                Active interval: [{result.overlapInfo.lowerLimit.toFixed(2)}, {result.overlapInfo.upperLimit.toFixed(2)}] s
                (width {(result.overlapInfo.upperLimit - result.overlapInfo.lowerLimit).toFixed(2)} s).
              </span>
            )}
        </p>
      </div>

      {/* C3. Four Synchronized Continuous-Time Graphs */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* GRAPH 1: Original Input Signal x(tau) */}
        <div className="ml-panel min-w-0 rounded-2xl border p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h4 className="ml-h3 text-sm sm:text-base">Graph 1: Input Signal x(τ)</h4>
            <span className="font-mono text-xs text-[var(--ml-text-muted)]">Fixed vs τ</span>
          </div>
          <svg
            viewBox={`0 0 ${gw} ${gh}`}
            className="h-48 sm:h-52 w-full rounded-xl border ml-plot"
            role="img"
            aria-label="Continuous-time input signal x(tau)"
          >
            {[-1, -0.5, 0, 0.5, 1].map((f) => {
              const y = symY(f * result.peakTauX, result.peakTauX);
              return (
                <g key={f}>
                  <line x1={padL} y1={y} x2={gw - padR} y2={y} stroke={f === 0 ? palette.axis : palette.grid} />
                  <text x={padL - 6} y={y + 4} textAnchor="end" fill={palette.tick} fontSize="10" fontFamily="IBM Plex Mono, monospace">
                    {(f * result.peakTauX * 1.15).toFixed(1)}
                  </text>
                </g>
              );
            })}
            <line x1={toTauX(0)} y1={padT} x2={toTauX(0)} y2={gh - padB} stroke={palette.axis} strokeDasharray="3 3" />
            {[tauMin, 0, tauMax].map((t, i) => (
              <text key={`${t}-${i}`} x={toTauX(t)} y={gh - 9} textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'} fill={palette.tick} fontSize="10" fontFamily="IBM Plex Mono, monospace">
                τ={t.toFixed(1)}s
              </text>
            ))}
            {result.xImpulse ? (
              renderImpulseArrow(
                toTauX(result.xImpulse.position),
                symY(0, result.peakTauX),
                symY(result.xImpulse.area, result.peakTauX),
                result.xImpulse.area,
                palette.tracePrimary,
                result.xImpulse.label
              )
            ) : (
              <path d={xPath} fill="none" stroke={palette.tracePrimary} strokeWidth="2.3" />
            )}
          </svg>
        </div>

        {/* GRAPH 2: Folded & Shifted Impulse Response h(tau), h(-tau), h(t-tau) */}
        <div className="ml-panel min-w-0 rounded-2xl border p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="ml-h3 text-sm sm:text-base">
              {activeStep === 1
                ? 'Graph 2: Impulse Response h(τ)'
                : activeStep === 2
                  ? 'Graph 2: Folded h(−τ) vs h(τ)'
                  : `Graph 2: Folded & Shifted h(${currentT.toFixed(2)} − τ)`}
            </h4>
            <span className="font-mono text-xs text-[var(--ml-indigo-text)]">
              {activeStep <= 2 ? (activeStep === 1 ? 'Original' : 'Folded around τ=0') : `Shift t = ${currentT.toFixed(2)} s`}
            </span>
          </div>
          <svg
            viewBox={`0 0 ${gw} ${gh}`}
            className="h-48 sm:h-52 w-full rounded-xl border ml-plot"
            role="img"
            aria-label="Impulse response folding and shifting h(t - tau)"
          >
            {[-1, -0.5, 0, 0.5, 1].map((f) => {
              const y = symY(f * result.peakTauH, result.peakTauH);
              return (
                <g key={f}>
                  <line x1={padL} y1={y} x2={gw - padR} y2={y} stroke={f === 0 ? palette.axis : palette.grid} />
                  <text x={padL - 6} y={y + 4} textAnchor="end" fill={palette.tick} fontSize="10" fontFamily="IBM Plex Mono, monospace">
                    {(f * result.peakTauH * 1.15).toFixed(1)}
                  </text>
                </g>
              );
            })}
            <line x1={toTauX(0)} y1={padT} x2={toTauX(0)} y2={gh - padB} stroke={palette.axis} strokeDasharray="3 3" />
            {[tauMin, 0, tauMax].map((t, i) => (
              <text key={`${t}-${i}`} x={toTauX(t)} y={gh - 9} textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'} fill={palette.tick} fontSize="10" fontFamily="IBM Plex Mono, monospace">
                τ={t.toFixed(1)}s
              </text>
            ))}

            {result.hOrigImpulse ? (
              <>
                {(activeStep === 1 || activeStep === 2) &&
                  renderImpulseArrow(
                    toTauX(result.hOrigImpulse.position),
                    symY(0, result.peakTauH),
                    symY(result.hOrigImpulse.area, result.peakTauH),
                    result.hOrigImpulse.area,
                    palette.traceSecondary,
                    result.hOrigImpulse.label
                  )}
                {activeStep >= 2 && result.hShiftedImpulse && (
                  renderImpulseArrow(
                    toTauX(activeStep === 2 ? -result.hOrigImpulse.position : result.hShiftedImpulse.position),
                    symY(0, result.peakTauH),
                    symY(result.hShiftedImpulse.area, result.peakTauH),
                    result.hShiftedImpulse.area,
                    palette.traceEnvelope,
                    activeStep === 2 ? `h(−τ)` : result.hShiftedImpulse.label
                  )
                )}
              </>
            ) : (
              <>
                {activeStep === 1 && (
                  <path d={hOrigPath} fill="none" stroke={palette.traceSecondary} strokeWidth="2.3" />
                )}
                {activeStep === 2 && (
                  <>
                    <path d={hOrigPath} fill="none" stroke={palette.traceSecondary} strokeWidth="1.5" strokeOpacity="0.4" strokeDasharray="4 4" />
                    <path d={hFoldedPath} fill="none" stroke={palette.traceEnvelope} strokeWidth="2.3" />
                  </>
                )}
                {activeStep >= 3 && (
                  <>
                    <path d={hFoldedPath} fill="none" stroke={palette.traceSecondary} strokeWidth="1.3" strokeOpacity="0.32" strokeDasharray="4 4" />
                    <path d={hShiftedPath} fill="none" stroke={palette.traceEnvelope} strokeWidth="2.3" />
                  </>
                )}
              </>
            )}
          </svg>
        </div>

        {/* GRAPH 3: Product x(tau) * h(t - tau) & Overlap Region */}
        <div className="ml-panel min-w-0 rounded-2xl border p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="ml-h3 text-sm sm:text-base">Graph 3: Product x(τ)·h(t − τ)</h4>
            <span className="font-mono text-xs text-amber-700 dark:text-amber-300">
              {result.overlapInfo.hasOverlap &&
              !result.overlapInfo.isImpulseSifting &&
              result.overlapInfo.lowerLimit !== null &&
              result.overlapInfo.upperLimit !== null
                ? `Nonzero on [${result.overlapInfo.lowerLimit.toFixed(2)}, ${result.overlapInfo.upperLimit.toFixed(2)}] s`
                : result.overlapInfo.isImpulseSifting
                  ? `Sifting at τ = ${result.overlapInfo.lowerLimit?.toFixed(2)} s`
                  : 'Zero overlap'}
            </span>
          </div>
          <svg
            viewBox={`0 0 ${gw} ${gh}`}
            className="h-48 sm:h-52 w-full rounded-xl border ml-plot"
            role="img"
            aria-label="Product waveform x(tau)h(t - tau) and shaded overlap region"
          >
            {overlapLeftPx !== null && overlapRightPx !== null && overlapRightPx > overlapLeftPx && (
              <g>
                <rect
                  x={overlapLeftPx}
                  y={padT}
                  width={overlapRightPx - overlapLeftPx}
                  height={plotH}
                  fill={palette.bwShadeFill}
                />
                <line x1={overlapLeftPx} y1={padT} x2={overlapLeftPx} y2={gh - padB} stroke={palette.bwShadeStroke} strokeDasharray="3 3" />
                <line x1={overlapRightPx} y1={padT} x2={overlapRightPx} y2={gh - padB} stroke={palette.bwShadeStroke} strokeDasharray="3 3" />
              </g>
            )}
            {[-1, -0.5, 0, 0.5, 1].map((f) => {
              const y = symY(f * result.peakProduct, result.peakProduct);
              return (
                <g key={f}>
                  <line x1={padL} y1={y} x2={gw - padR} y2={y} stroke={f === 0 ? palette.axis : palette.grid} />
                  <text x={padL - 6} y={y + 4} textAnchor="end" fill={palette.tick} fontSize="10" fontFamily="IBM Plex Mono, monospace">
                    {(f * result.peakProduct * 1.15).toFixed(1)}
                  </text>
                </g>
              );
            })}
            <line x1={toTauX(0)} y1={padT} x2={toTauX(0)} y2={gh - padB} stroke={palette.axis} strokeDasharray="3 3" />
            {[tauMin, 0, tauMax].map((t, i) => (
              <text key={`${t}-${i}`} x={toTauX(t)} y={gh - 9} textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'} fill={palette.tick} fontSize="10" fontFamily="IBM Plex Mono, monospace">
                τ={t.toFixed(1)}s
              </text>
            ))}

            {result.overlapInfo.isImpulseSifting && result.overlapInfo.lowerLimit !== null ? (
              renderImpulseArrow(
                toTauX(result.overlapInfo.lowerLimit),
                symY(0, result.peakProduct),
                symY(Math.sign(result.currentY || 1) * Math.max(0.4, Math.abs(result.currentY)), Math.max(result.peakProduct, Math.abs(result.currentY))),
                result.currentY,
                palette.traceDemod,
                `Area = ${result.currentY.toFixed(2)}`
              )
            ) : (
              <>
                {productAreaPath && <path d={productAreaPath} fill={palette.traceDemod} fillOpacity="0.28" />}
                <path d={productPath} fill="none" stroke={palette.traceDemod} strokeWidth="2.3" />
              </>
            )}
          </svg>
        </div>

        {/* GRAPH 4: Convolution Output y(t) */}
        <div className="ml-panel min-w-0 rounded-2xl border p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="ml-h3 text-sm sm:text-base">Graph 4: Convolution Output y(t)</h4>
            <button
              type="button"
              onClick={() => setShowFullOutputGuide((v) => !v)}
              className="ml-chip cursor-pointer !py-0.5 text-[11px] font-mono"
            >
              {showFullOutputGuide ? 'Preview Guide: On' : 'Preview Guide: Off'}
            </button>
          </div>
          <svg
            viewBox={`0 0 ${gw} ${gh}`}
            onMouseDown={handleOutputScrub}
            onMouseMove={handleOutputScrub}
            className="h-48 sm:h-52 w-full cursor-ew-resize rounded-xl border ml-plot"
            role="img"
            aria-label="Continuous-time convolution output y(t)"
          >
            {[-1, -0.5, 0, 0.5, 1].map((f) => {
              const y = symY(f * result.peakOutput, result.peakOutput);
              return (
                <g key={f}>
                  <line x1={padL} y1={y} x2={gw - padR} y2={y} stroke={f === 0 ? palette.axis : palette.grid} />
                  <text x={padL - 6} y={y + 4} textAnchor="end" fill={palette.tick} fontSize="10" fontFamily="IBM Plex Mono, monospace">
                    {(f * result.peakOutput * 1.15).toFixed(1)}
                  </text>
                </g>
              );
            })}
            <line x1={toOutX(0)} y1={padT} x2={toOutX(0)} y2={gh - padB} stroke={palette.axis} strokeDasharray="3 3" />
            {[tMin, 0, tMax].map((t, i) => (
              <text key={`${t}-${i}`} x={toOutX(t)} y={gh - 9} textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'} fill={palette.tick} fontSize="10" fontFamily="IBM Plex Mono, monospace">
                t={t.toFixed(1)}s
              </text>
            ))}

            {result.outputImpulse ? (
              renderImpulseArrow(
                toOutX(result.outputImpulse.position),
                symY(0, result.peakOutput),
                symY(result.outputImpulse.area, result.peakOutput),
                result.outputImpulse.area,
                palette.traceMessage,
                result.outputImpulse.label
              )
            ) : (
              <>
                {showFullOutputGuide && (
                  <path d={fullOutputPath} fill="none" stroke={palette.traceMessage} strokeWidth="1.5" strokeOpacity="0.32" strokeDasharray="4 4" />
                )}
                {revealedOutputAreaPath && <path d={revealedOutputAreaPath} fill={palette.traceMessage} fillOpacity="0.18" />}
                {revealedOutputPath && <path d={revealedOutputPath} fill="none" stroke={palette.traceMessage} strokeWidth="2.5" />}
                <line
                  x1={toOutX(currentT)}
                  y1={padT}
                  x2={toOutX(currentT)}
                  y2={gh - padB}
                  stroke={palette.traceDemod}
                  strokeWidth="1.4"
                  strokeDasharray="3 3"
                />
                <circle
                  cx={toOutX(currentT)}
                  cy={symY(result.currentY, result.peakOutput)}
                  r="4.5"
                  fill={palette.traceDemod}
                />
              </>
            )}
          </svg>
        </div>
      </div>

      {/* C6. Analytical Summary & Equal-Rect Triangle Explanation */}
      <div className="ml-card rounded-2xl border p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="ml-h3 text-sm sm:text-base">
            {result.isDefaultEqualRect
              ? 'C6. Default Demonstration: Equal Rectangular Pulses → Triangular Output'
              : 'Analytical & Numerical Convolution Summary'}
          </h4>
          {result.analyticalCurrentY !== null && (
            <span className="font-mono text-xs text-emerald-700 dark:text-emerald-300">
              Analytical y(t) = {result.analyticalCurrentY.toFixed(4)} · Quadrature = {result.currentY.toFixed(4)}
            </span>
          )}
        </div>

        <div className="ml-plot rounded-xl border px-3 py-2.5 overflow-x-auto">
          <MathFormula latex={result.pairSummaryLatex} displayMode />
        </div>

        {result.isDefaultEqualRect && (
          <p className="text-sm leading-relaxed text-[var(--ml-text-body)]">
            When two centered rectangular pulses of duration T = {config.xSpec.duration.toFixed(1)} s convolve,
            for t &lt; −T there is zero overlap (y = 0). As t rises from −T to 0, the overlap width grows linearly
            from 0 to T, driving y(t) linearly up to its peak AₓAₕT = {(config.xSpec.amplitude * config.hSpec.amplitude * config.xSpec.duration).toFixed(2)} at t = 0.
            For 0 &lt; t &lt; T, the trailing edge exits x(τ), shrinking overlap linearly back down to 0 at t = +T.
          </p>
        )}
      </div>
    </div>
  );
}
