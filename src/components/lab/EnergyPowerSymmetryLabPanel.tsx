import { useEffect, useMemo, useState } from 'react';
import { Eye, FlipHorizontal2, Pause, Play, RotateCcw } from 'lucide-react';
import { useChartTheme } from '../../context/ThemeContext';
import {
  createDefaultEnergyPowerConfig,
  createDefaultSymmetryConfig,
  evalSymmetrySignal,
  runEnergyPowerLab,
  runSymmetryDecompLab,
  type ElementaryComboType,
  type EnergyPowerConfig,
  type EnergyPowerSignalType,
  type SymmetryDecompConfig,
  type SymmetrySignalType,
} from '../../simulation-engine/energyPowerSymmetryLab';
import { MathFormula } from '../ui/MathFormula';
import { ParameterSlider } from '../ui/ParameterSlider';

export interface EnergyPowerSymmetryLabPanelProps {
  compactMobileMode?: boolean;
}

type ActiveModule = 'energy-power' | 'even-odd';
type SymmetryStep = 1 | 2 | 3 | 4;

function formatCompactVal(v: number): string {
  const abs = Math.abs(v);
  if (abs === 0) return '0.0';
  if (abs >= 1e6) return `${(v / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `${(v / 1e3).toFixed(1)}k`;
  if (abs < 0.01) return v.toExponential(1);
  return v.toFixed(2);
}

export function EnergyPowerSymmetryLabPanel({
  compactMobileMode = false,
}: EnergyPowerSymmetryLabPanelProps = {}) {
  const palette = useChartTheme();
  const isLight = palette.mode === 'light';
  const [activeModule, setActiveModule] = useState<ActiveModule>('energy-power');

  // --- Module A state ---
  const [epConfig, setEpConfig] = useState<EnergyPowerConfig>(() =>
    createDefaultEnergyPowerConfig()
  );
  const [hoverEpTime, setHoverEpTime] = useState<number | null>(null);
  const [hoverEpTau, setHoverEpTau] = useState<number | null>(null);

  const epResult = useMemo(() => runEnergyPowerLab(epConfig), [epConfig]);

  const updateEp = <K extends keyof EnergyPowerConfig>(key: K, val: EnergyPowerConfig[K]) => {
    setEpConfig((prev) => ({ ...prev, [key]: val }));
  };

  // --- Module B state ---
  const [symConfig, setSymConfig] = useState<SymmetryDecompConfig>(() =>
    createDefaultSymmetryConfig()
  );
  const [symStep, setSymStep] = useState<SymmetryStep>(3);
  const [reflectionProgress, setReflectionProgress] = useState<number>(1.0); // 0 => x(t), 1 => x(-t)
  const [isReflectingAnim, setIsReflectingAnim] = useState<boolean>(false);
  const [showDoubledComponents, setShowDoubledComponents] = useState<boolean>(false);
  const [showReconstruction, setShowReconstruction] = useState<boolean>(true);
  const [hoverSymTime, setHoverSymTime] = useState<number | null>(null);

  const symResult = useMemo(() => runSymmetryDecompLab(symConfig), [symConfig]);

  const updateSym = <K extends keyof SymmetryDecompConfig>(
    key: K,
    val: SymmetryDecompConfig[K]
  ) => {
    setSymConfig((prev) => ({ ...prev, [key]: val }));
  };

  const applySymStep = (step: SymmetryStep) => {
    setSymStep(step);
    if (step === 1) {
      setReflectionProgress(1.0);
      setShowDoubledComponents(false);
    } else if (step === 2) {
      setReflectionProgress(1.0);
      setShowDoubledComponents(true);
    } else if (step === 3) {
      setReflectionProgress(1.0);
      setShowDoubledComponents(false);
    } else {
      setReflectionProgress(1.0);
      setShowDoubledComponents(false);
      setShowReconstruction(true);
    }
  };

  useEffect(() => {
    if (!isReflectingAnim) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      setReflectionProgress(1.0);
      setIsReflectingAnim(false);
      return;
    }

    let rafId = 0;
    let progress = 0;
    let lastTs = performance.now();

    const stepAnim = (now: number) => {
      const dt = Math.min(0.08, (now - lastTs) / 1000);
      lastTs = now;
      progress += dt * 0.7;
      if (progress >= 1.0) {
        setReflectionProgress(1.0);
        setIsReflectingAnim(false);
        return;
      }
      setReflectionProgress(progress);
      rafId = window.requestAnimationFrame(stepAnim);
    };

    setReflectionProgress(0);
    rafId = window.requestAnimationFrame(stepAnim);
    return () => window.cancelAnimationFrame(rafId);
  }, [isReflectingAnim]);

  // Animated intermediate reflected waveform: x((1 - 2r) * t) visually compresses & flips across t=0,
  // or equivalently smoothly flips coordinate via x((1 - 2r)*t) for r in [0, 1]
  // Note: At r=0 => x(t), at r=1 => x(-t). To avoid collapsing to constant x(0) at r=0.5,
  // we render horizontal reflection as scaling x-coordinates by cos(pi * r) on the plotted points!
  const reflectedPreviewCoords = useMemo(() => {
    const scaleX = Math.cos(Math.PI * reflectionProgress); // +1 -> 0 -> -1
    return symResult.samples.map((p) => ({
      tVisual: p.t * scaleX,
      val: p.x,
    }));
  }, [symResult.samples, reflectionProgress]);

  // --- Shared SVG geometry ---
  const gw = 520;
  const gh = 224;
  const padL = 54;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const plotW = gw - padL - padR;
  const plotH = gh - padT - padB;

  // --- Module A geometry ---
  const tObs = epConfig.obsHalfSpan;
  const toEpTX = (t: number) => padL + ((t + tObs) / (2 * tObs)) * plotW;
  const toEpTauX = (tau: number) => padL + (tau / Math.max(1e-6, tObs)) * plotW;

  const epPeakX = useMemo(() => {
    let mx = 0.5;
    for (const s of epResult.timeSamples) mx = Math.max(mx, Math.abs(s.x));
    return mx * 1.15;
  }, [epResult.timeSamples]);

  const epPeakXSq = useMemo(() => {
    let mx = 0.5;
    for (const s of epResult.timeSamples) mx = Math.max(mx, s.xSq);
    return mx * 1.15;
  }, [epResult.timeSamples]);

  const epPeakEnergy = useMemo(() => {
    let mx = epResult.analyticEnergyInf ?? 0;
    for (const p of epResult.intervalCurve) mx = Math.max(mx, p.energyAnalytic);
    return Math.max(0.5, mx * 1.15);
  }, [epResult]);

  const epPeakPower = useMemo(() => {
    let mx = epResult.analyticPowerInf ?? 0;
    for (const p of epResult.intervalCurve) mx = Math.max(mx, p.powerAnalytic);
    return Math.max(0.5, mx * 1.15);
  }, [epResult]);

  const toEpXY = (v: number) => padT + plotH / 2 - (v / epPeakX) * (plotH / 2);
  const toEpSqY = (v: number) => padT + plotH - (v / epPeakXSq) * plotH;
  const toEpEnY = (v: number) => padT + plotH - (v / epPeakEnergy) * plotH;
  const toEpPwY = (v: number) => padT + plotH - (v / epPeakPower) * plotH;

  const epXPath = useMemo(
    () =>
      epResult.timeSamples
        .map((s, i) => `${i === 0 ? 'M' : 'L'} ${toEpTX(s.t).toFixed(1)} ${toEpXY(s.x).toFixed(1)}`)
        .join(' '),
    [epResult.timeSamples, tObs, epPeakX]
  );

  const epSqPath = useMemo(
    () =>
      epResult.timeSamples
        .map((s, i) => `${i === 0 ? 'M' : 'L'} ${toEpTX(s.t).toFixed(1)} ${toEpSqY(s.xSq).toFixed(1)}`)
        .join(' '),
    [epResult.timeSamples, tObs, epPeakXSq]
  );

  const epSqAreaPath = useMemo(() => {
    if (epResult.timeSamples.length === 0) return '';
    const zeroY = toEpSqY(0).toFixed(1);
    const firstX = toEpTX(epResult.timeSamples[0].t).toFixed(1);
    const lastX = toEpTX(epResult.timeSamples[epResult.timeSamples.length - 1].t).toFixed(1);
    const pts = epResult.timeSamples
      .map((s) => `${toEpTX(s.t).toFixed(1)} ${toEpSqY(s.xSq).toFixed(1)}`)
      .join(' L ');
    return `M ${firstX} ${zeroY} L ${pts} L ${lastX} ${zeroY} Z`;
  }, [epResult.timeSamples, tObs, epPeakXSq]);

  const epEnergyPath = useMemo(
    () =>
      epResult.intervalCurve
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toEpTauX(p.tau).toFixed(1)} ${toEpEnY(p.energyAnalytic).toFixed(1)}`)
        .join(' '),
    [epResult.intervalCurve, tObs, epPeakEnergy]
  );

  const epPowerPath = useMemo(
    () =>
      epResult.intervalCurve
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toEpTauX(p.tau).toFixed(1)} ${toEpPwY(p.powerAnalytic).toFixed(1)}`)
        .join(' '),
    [epResult.intervalCurve, tObs, epPeakPower]
  );

  const hoveredEpTimeSample = useMemo(() => {
    if (hoverEpTime === null) return null;
    return epResult.timeSamples.reduce((best, curr) =>
      Math.abs(curr.t - hoverEpTime) < Math.abs(best.t - hoverEpTime) ? curr : best
    );
  }, [hoverEpTime, epResult.timeSamples]);

  const hoveredEpTauSample = useMemo(() => {
    if (hoverEpTau === null || epResult.intervalCurve.length === 0) return null;
    return epResult.intervalCurve.reduce((best, curr) =>
      Math.abs(curr.tau - hoverEpTau) < Math.abs(best.tau - hoverEpTau) ? curr : best
    );
  }, [hoverEpTau, epResult.intervalCurve]);

  // --- Module B geometry ---
  const symSpan = symConfig.timeSpan;
  const symPeak = Math.max(0.5, symResult.peakAbs * 1.12);
  const toSymX = (t: number) => padL + ((t + symSpan) / (2 * symSpan)) * plotW;
  const toSymY = (v: number) => padT + plotH / 2 - (v / symPeak) * (plotH / 2);

  const symOrigPath = useMemo(
    () =>
      symResult.samples
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toSymX(p.t).toFixed(1)} ${toSymY(p.x).toFixed(1)}`)
        .join(' '),
    [symResult.samples, symSpan, symPeak]
  );

  const symReconPath = useMemo(
    () =>
      symResult.samples
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toSymX(p.t).toFixed(1)} ${toSymY(p.reconstructed).toFixed(1)}`)
        .join(' '),
    [symResult.samples, symSpan, symPeak]
  );

  const symRevAnimatedPath = useMemo(
    () =>
      reflectedPreviewCoords
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toSymX(p.tVisual).toFixed(1)} ${toSymY(p.val).toFixed(1)}`)
        .join(' '),
    [reflectedPreviewCoords, symSpan, symPeak]
  );

  const symEvenPath = useMemo(
    () =>
      symResult.samples
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toSymX(p.t).toFixed(1)} ${toSymY(p.xEven).toFixed(1)}`)
        .join(' '),
    [symResult.samples, symSpan, symPeak]
  );

  const symTwoEvenPath = useMemo(
    () =>
      symResult.samples
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toSymX(p.t).toFixed(1)} ${toSymY(p.twoEven).toFixed(1)}`)
        .join(' '),
    [symResult.samples, symSpan, symPeak]
  );

  const symOddPath = useMemo(
    () =>
      symResult.samples
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toSymX(p.t).toFixed(1)} ${toSymY(p.xOdd).toFixed(1)}`)
        .join(' '),
    [symResult.samples, symSpan, symPeak]
  );

  const symTwoOddPath = useMemo(
    () =>
      symResult.samples
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toSymX(p.t).toFixed(1)} ${toSymY(p.twoOdd).toFixed(1)}`)
        .join(' '),
    [symResult.samples, symSpan, symPeak]
  );

  const hoveredSymSample = useMemo(() => {
    if (hoverSymTime === null) return null;
    return symResult.samples.reduce((best, curr) =>
      Math.abs(curr.t - hoverSymTime) < Math.abs(best.t - hoverSymTime) ? curr : best
    );
  }, [hoverSymTime, symResult.samples]);

  const hoverLineStroke = isLight ? 'rgba(217, 119, 6, 0.8)' : 'rgba(251, 191, 36, 0.78)';
  const classColors =
    epResult.classification === 'energy'
      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
      : epResult.classification === 'power'
        ? 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300'
        : 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300';

  const handleEpTimeHover = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xSvg = ((e.clientX - rect.left) / rect.width) * gw;
    const t = -tObs + ((xSvg - padL) / plotW) * (2 * tObs);
    setHoverEpTime(Math.max(-tObs, Math.min(tObs, t)));
  };

  const handleEpTauHover = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xSvg = ((e.clientX - rect.left) / rect.width) * gw;
    const tau = ((xSvg - padL) / plotW) * tObs;
    setHoverEpTau(Math.max(0.01, Math.min(tObs, tau)));
  };

  const handleSymHover = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xSvg = ((e.clientX - rect.left) / rect.width) * gw;
    const t = -symSpan + ((xSvg - padL) / plotW) * (2 * symSpan);
    setHoverSymTime(Math.max(-symSpan, Math.min(symSpan, t)));
  };

  // Unused import guard for evalSymmetrySignal (exported helper available)
  void evalSymmetrySignal;

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Top Module Switcher */}
      <div className="ml-panel rounded-2xl border p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--ml-accent-text)]">
            Chapter 1 Part 2 · Interactive Signal Foundations
          </div>
          <h3 className="mt-1 font-display text-lg sm:text-xl font-bold text-[var(--ml-text-primary)]">
            {activeModule === 'energy-power'
              ? 'Module A: Energy & Power Signals'
              : 'Module B: Even & Odd Signal Decomposition'}
          </h3>
        </div>

        <div className="ml-segmented inline-flex rounded-xl p-1" role="tablist" aria-label="Chapter 1 Part 2 modules">
          <button
            type="button"
            role="tab"
            aria-selected={activeModule === 'energy-power'}
            onClick={() => setActiveModule('energy-power')}
            className={`rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              activeModule === 'energy-power'
                ? 'bg-[var(--ml-accent)] text-[#061217]'
                : 'text-[var(--ml-text-secondary)] hover:text-[var(--ml-text-primary)]'
            }`}
          >
            Module A: Energy &amp; Power
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeModule === 'even-odd'}
            onClick={() => setActiveModule('even-odd')}
            className={`rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              activeModule === 'even-odd'
                ? 'bg-[var(--ml-accent)] text-[#061217]'
                : 'text-[var(--ml-text-secondary)] hover:text-[var(--ml-text-primary)]'
            }`}
          >
            Module B: Even &amp; Odd
          </button>
        </div>
      </div>

      {/* =================================================================== */}
      {/* MODULE A: ENERGY AND POWER SIGNALS                                  */}
      {/* =================================================================== */}
      {activeModule === 'energy-power' && (
        <div className="space-y-4 sm:space-y-5">
          {/* A1. Signal Selection & Parameter Controls */}
          <div className="ml-card rounded-2xl border p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-semibold text-[var(--ml-text-primary)]">
                A1. Elementary Signal Selection
              </div>
              <button
                type="button"
                onClick={() => setEpConfig(createDefaultEnergyPowerConfig())}
                className="ml-btn-secondary !min-h-[34px] !px-3 !py-1 text-xs"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset Module A</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
              {(
                [
                  { id: 'rect', title: 'Rectangular Pulse', sub: 'A rect(t / T)' },
                  { id: 'decay-exp', title: 'Decaying Exponential', sub: 'A e^(−at) u(t)' },
                  { id: 'sinusoid', title: 'Sinusoidal Signal', sub: 'A cos(2πf₀t + φ)' },
                  { id: 'grow-exp', title: 'Growing Exponential', sub: 'A e^(+at) u(t)' },
                ] as Array<{ id: EnergyPowerSignalType; title: string; sub: string }>
              ).map((sig) => {
                const selected = epConfig.signalType === sig.id;
                return (
                  <button
                    key={sig.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => updateEp('signalType', sig.id)}
                    className={`rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]'
                        : 'border-[var(--ml-border)] bg-[var(--ml-bg-surface)] text-[var(--ml-text-body)] hover:border-[var(--ml-border-strong)]'
                    }`}
                  >
                    <div className="text-xs sm:text-sm font-semibold">{sig.title}</div>
                    <div className="mt-0.5 font-mono text-[11px] opacity-80">{sig.sub}</div>
                  </button>
                );
              })}
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              <ParameterSlider
                label="Amplitude (A)"
                value={epConfig.amplitude}
                min={0.5}
                max={4.0}
                step={0.25}
                defaultValue={2.0}
                unit="V"
                precision={2}
                showNumericInput={!compactMobileMode}
                onChange={(v) => updateEp('amplitude', v)}
              />

              {epConfig.signalType === 'rect' && (
                <ParameterSlider
                  label="Pulse Duration (T)"
                  value={epConfig.rectWidth}
                  min={0.4}
                  max={6.0}
                  step={0.2}
                  defaultValue={2.0}
                  unit="s"
                  precision={1}
                  showNumericInput={!compactMobileMode}
                  onChange={(v) => updateEp('rectWidth', v)}
                />
              )}

              {(epConfig.signalType === 'decay-exp' || epConfig.signalType === 'grow-exp') && (
                <ParameterSlider
                  label={epConfig.signalType === 'decay-exp' ? 'Decay Rate (a > 0)' : 'Growth Rate (a > 0)'}
                  value={epConfig.rateA}
                  min={0.2}
                  max={1.8}
                  step={0.1}
                  defaultValue={0.8}
                  unit="s⁻¹"
                  precision={1}
                  showNumericInput={!compactMobileMode}
                  onChange={(v) => updateEp('rateA', v)}
                />
              )}

              {epConfig.signalType === 'sinusoid' && (
                <>
                  <ParameterSlider
                    label="Frequency (f₀)"
                    value={epConfig.freqHz}
                    min={0.2}
                    max={2.0}
                    step={0.1}
                    defaultValue={0.5}
                    unit="Hz"
                    precision={1}
                    showNumericInput={!compactMobileMode}
                    onChange={(v) => updateEp('freqHz', v)}
                  />
                  <ParameterSlider
                    label="Phase Offset (φ)"
                    value={epConfig.phaseDeg}
                    min={-180}
                    max={180}
                    step={15}
                    defaultValue={0}
                    unit="°"
                    precision={0}
                    onChange={(v) => updateEp('phaseDeg', v)}
                  />
                </>
              )}

              <ParameterSlider
                label="Observation Half-Interval (T_obs)"
                value={epConfig.obsHalfSpan}
                min={0.5}
                max={8.0}
                step={0.25}
                defaultValue={4.0}
                unit="s"
                precision={2}
                showNumericInput={!compactMobileMode}
                hint="Integrates over [−T_obs, +T_obs] (total duration 2·T_obs) to show asymptotic convergence."
                onChange={(v) => updateEp('obsHalfSpan', v)}
              />
            </div>
          </div>

          {/* A2. Mathematical Analysis & Classification */}
          <div className="ml-panel rounded-2xl border p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="ml-h3">A2. Mathematical Analysis &amp; Signal Classification</h4>
              <span className={`rounded-lg border px-3 py-1 font-mono text-xs font-bold uppercase ${classColors}`}>
                {epResult.classification === 'energy'
                  ? 'Energy Signal (0 < E < ∞, P = 0)'
                  : epResult.classification === 'power'
                    ? 'Power Signal (E = ∞, 0 < P < ∞)'
                    : 'Neither Energy Nor Power (E = ∞, P = ∞)'}
              </span>
            </div>

            <div className="grid gap-3 lg:grid-cols-3">
              <div className="ml-plot rounded-xl border px-3 py-2.5">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">
                  General Definitions
                </div>
                <div className="mt-1 overflow-x-auto">
                  <MathFormula
                    latex={String.raw`E=\int_{-\infty}^{\infty}|x(t)|^2 dt, \quad P=\lim_{T\to\infty}\frac{1}{2T}\int_{-T}^{T}|x(t)|^2 dt`}
                    displayMode
                  />
                </div>
              </div>
              <div className="ml-plot rounded-xl border px-3 py-2.5">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">
                  Active Signal &amp; Analytical Energy
                </div>
                <div className="mt-1 overflow-x-auto">
                  <MathFormula latex={epResult.energyAnalyticLatex} displayMode />
                </div>
              </div>
              <div className="ml-plot rounded-xl border px-3 py-2.5">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">
                  Analytical Average Power
                </div>
                <div className="mt-1 overflow-x-auto">
                  <MathFormula latex={epResult.powerAnalyticLatex} displayMode />
                </div>
              </div>
            </div>

            <p className="text-sm leading-relaxed text-[var(--ml-text-body)]">
              {epResult.classificationNote}
            </p>
          </div>

          {/* A3. Four Synchronized Visualizations */}
          <div className="grid gap-4 lg:grid-cols-2">
            {/* 1. Original Signal x(t) */}
            <div className="ml-panel min-w-0 rounded-2xl border p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="ml-h3 text-sm sm:text-base">1. Original Signal x(t)</h4>
                <span className="font-mono text-xs text-[var(--ml-text-muted)]">
                  [−{tObs.toFixed(2)}s, +{tObs.toFixed(2)}s]
                </span>
              </div>
              <svg
                viewBox={`0 0 ${gw} ${gh}`}
                onMouseMove={handleEpTimeHover}
                onMouseLeave={() => setHoverEpTime(null)}
                className="h-48 sm:h-52 w-full cursor-crosshair rounded-xl border ml-plot"
                role="img"
                aria-label="Original signal x(t)"
              >
                {[-1, -0.5, 0, 0.5, 1].map((f) => {
                  const y = toEpXY(f * epPeakX);
                  return (
                    <g key={f}>
                      <line x1={padL} y1={y} x2={gw - padR} y2={y} stroke={f === 0 ? palette.axis : palette.grid} />
                      <text x={padL - 6} y={y + 4} textAnchor="end" fill={palette.tick} fontSize="10" fontFamily="IBM Plex Mono, monospace">
                        {formatCompactVal(f * epPeakX)}
                      </text>
                    </g>
                  );
                })}
                <line x1={toEpTX(0)} y1={padT} x2={toEpTX(0)} y2={gh - padB} stroke={palette.axis} strokeDasharray="3 3" />
                {[-tObs, 0, tObs].map((t, i) => (
                  <text key={`${t}-${i}`} x={toEpTX(t)} y={gh - 9} textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'} fill={palette.tick} fontSize="10" fontFamily="IBM Plex Mono, monospace">
                    {t.toFixed(1)}s
                  </text>
                ))}
                <path d={epXPath} fill="none" stroke={palette.traceSecondary} strokeWidth="2.2" />
                {hoveredEpTimeSample && (
                  <>
                    <line x1={toEpTX(hoveredEpTimeSample.t)} y1={padT} x2={toEpTX(hoveredEpTimeSample.t)} y2={gh - padB} stroke={hoverLineStroke} strokeWidth="1.3" />
                    <circle cx={toEpTX(hoveredEpTimeSample.t)} cy={toEpXY(hoveredEpTimeSample.x)} r="4" fill={palette.traceSecondary} />
                  </>
                )}
              </svg>
            </div>

            {/* 2. Squared Magnitude |x(t)|^2 */}
            <div className="ml-panel min-w-0 rounded-2xl border p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="ml-h3 text-sm sm:text-base">2. Instantaneous Power |x(t)|²</h4>
                <span className="font-mono text-xs text-[var(--ml-accent-text)]">
                  Shaded area = E(T_obs)
                </span>
              </div>
              <svg
                viewBox={`0 0 ${gw} ${gh}`}
                onMouseMove={handleEpTimeHover}
                onMouseLeave={() => setHoverEpTime(null)}
                className="h-48 sm:h-52 w-full cursor-crosshair rounded-xl border ml-plot"
                role="img"
                aria-label="Squared magnitude |x(t)|^2"
              >
                {[0, 0.5, 1].map((f) => {
                  const y = toEpSqY(f * epPeakXSq);
                  return (
                    <g key={f}>
                      <line x1={padL} y1={y} x2={gw - padR} y2={y} stroke={f === 0 ? palette.axis : palette.grid} />
                      <text x={padL - 6} y={y + 4} textAnchor="end" fill={palette.tick} fontSize="10" fontFamily="IBM Plex Mono, monospace">
                        {formatCompactVal(f * epPeakXSq)}
                      </text>
                    </g>
                  );
                })}
                <line x1={toEpTX(0)} y1={padT} x2={toEpTX(0)} y2={gh - padB} stroke={palette.axis} strokeDasharray="3 3" />
                {[-tObs, 0, tObs].map((t, i) => (
                  <text key={`${t}-${i}`} x={toEpTX(t)} y={gh - 9} textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'} fill={palette.tick} fontSize="10" fontFamily="IBM Plex Mono, monospace">
                    {t.toFixed(1)}s
                  </text>
                ))}
                {epSqAreaPath && <path d={epSqAreaPath} fill={palette.tracePrimary} fillOpacity="0.2" />}
                <path d={epSqPath} fill="none" stroke={palette.tracePrimary} strokeWidth="2.2" />
                {hoveredEpTimeSample && (
                  <>
                    <line x1={toEpTX(hoveredEpTimeSample.t)} y1={padT} x2={toEpTX(hoveredEpTimeSample.t)} y2={gh - padB} stroke={hoverLineStroke} strokeWidth="1.3" />
                    <circle cx={toEpTX(hoveredEpTimeSample.t)} cy={toEpSqY(hoveredEpTimeSample.xSq)} r="4" fill={palette.tracePrimary} />
                  </>
                )}
              </svg>
            </div>

            {/* 3. Cumulative Energy E(T) */}
            <div className="ml-panel min-w-0 rounded-2xl border p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="ml-h3 text-sm sm:text-base">3. Cumulative Energy E(T) = ∫₋ᵀᵀ |x(t)|² dt</h4>
                <span className="font-mono text-xs text-emerald-700 dark:text-emerald-300">
                  {epResult.analyticEnergyInf !== null ? `Limit: ${epResult.analyticEnergyInf.toFixed(2)} J` : 'Diverges → ∞'}
                </span>
              </div>
              <svg
                viewBox={`0 0 ${gw} ${gh}`}
                onMouseMove={handleEpTauHover}
                onMouseLeave={() => setHoverEpTau(null)}
                className="h-48 sm:h-52 w-full cursor-crosshair rounded-xl border ml-plot"
                role="img"
                aria-label="Cumulative energy E(T) vs observation half-interval T"
              >
                {[0, 0.5, 1].map((f) => {
                  const y = toEpEnY(f * epPeakEnergy);
                  return (
                    <g key={f}>
                      <line x1={padL} y1={y} x2={gw - padR} y2={y} stroke={f === 0 ? palette.axis : palette.grid} />
                      <text x={padL - 6} y={y + 4} textAnchor="end" fill={palette.tick} fontSize="10" fontFamily="IBM Plex Mono, monospace">
                        {formatCompactVal(f * epPeakEnergy)}
                      </text>
                    </g>
                  );
                })}
                {epResult.analyticEnergyInf !== null && (
                  <line
                    x1={padL}
                    y1={toEpEnY(epResult.analyticEnergyInf)}
                    x2={gw - padR}
                    y2={toEpEnY(epResult.analyticEnergyInf)}
                    stroke={palette.traceMessage}
                    strokeWidth="1.5"
                    strokeDasharray="5 4"
                  />
                )}
                {[0, tObs / 2, tObs].map((tau, i) => (
                  <text key={`${tau}-${i}`} x={toEpTauX(tau)} y={gh - 9} textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'} fill={palette.tick} fontSize="10" fontFamily="IBM Plex Mono, monospace">
                    T={tau.toFixed(1)}s
                  </text>
                ))}
                <path d={epEnergyPath} fill="none" stroke={palette.traceMessage} strokeWidth="2.3" />
                {hoveredEpTauSample && (
                  <>
                    <line x1={toEpTauX(hoveredEpTauSample.tau)} y1={padT} x2={toEpTauX(hoveredEpTauSample.tau)} y2={gh - padB} stroke={hoverLineStroke} strokeWidth="1.3" />
                    <circle cx={toEpTauX(hoveredEpTauSample.tau)} cy={toEpEnY(hoveredEpTauSample.energyAnalytic)} r="4" fill={palette.traceMessage} />
                  </>
                )}
              </svg>
            </div>

            {/* 4. Average Power P(T) */}
            <div className="ml-panel min-w-0 rounded-2xl border p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="ml-h3 text-sm sm:text-base">4. Average Power P(T) = E(T) / (2T)</h4>
                <span className="font-mono text-xs text-amber-700 dark:text-amber-300">
                  {epResult.analyticPowerInf !== null ? `Limit: ${epResult.analyticPowerInf.toFixed(2)} W` : 'Diverges → ∞'}
                </span>
              </div>
              <svg
                viewBox={`0 0 ${gw} ${gh}`}
                onMouseMove={handleEpTauHover}
                onMouseLeave={() => setHoverEpTau(null)}
                className="h-48 sm:h-52 w-full cursor-crosshair rounded-xl border ml-plot"
                role="img"
                aria-label="Average power P(T) vs observation half-interval T"
              >
                {[0, 0.5, 1].map((f) => {
                  const y = toEpPwY(f * epPeakPower);
                  return (
                    <g key={f}>
                      <line x1={padL} y1={y} x2={gw - padR} y2={y} stroke={f === 0 ? palette.axis : palette.grid} />
                      <text x={padL - 6} y={y + 4} textAnchor="end" fill={palette.tick} fontSize="10" fontFamily="IBM Plex Mono, monospace">
                        {formatCompactVal(f * epPeakPower)}
                      </text>
                    </g>
                  );
                })}
                {epResult.analyticPowerInf !== null && (
                  <line
                    x1={padL}
                    y1={toEpPwY(epResult.analyticPowerInf)}
                    x2={gw - padR}
                    y2={toEpPwY(epResult.analyticPowerInf)}
                    stroke={palette.traceDemod}
                    strokeWidth="1.5"
                    strokeDasharray="5 4"
                  />
                )}
                {[0, tObs / 2, tObs].map((tau, i) => (
                  <text key={`${tau}-${i}`} x={toEpTauX(tau)} y={gh - 9} textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'} fill={palette.tick} fontSize="10" fontFamily="IBM Plex Mono, monospace">
                    T={tau.toFixed(1)}s
                  </text>
                ))}
                <path d={epPowerPath} fill="none" stroke={palette.traceDemod} strokeWidth="2.3" />
                {hoveredEpTauSample && (
                  <>
                    <line x1={toEpTauX(hoveredEpTauSample.tau)} y1={padT} x2={toEpTauX(hoveredEpTauSample.tau)} y2={gh - padB} stroke={hoverLineStroke} strokeWidth="1.3" />
                    <circle cx={toEpTauX(hoveredEpTauSample.tau)} cy={toEpPwY(hoveredEpTauSample.powerAnalytic)} r="4" fill={palette.traceDemod} />
                  </>
                )}
              </svg>
            </div>
          </div>

          {/* Live Hover Readout Strip */}
          {(hoveredEpTimeSample || hoveredEpTauSample) && (
            <div className="ml-metric-tile flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
              {hoveredEpTimeSample && (
                <span>
                  Time sample: t = {hoveredEpTimeSample.t.toFixed(2)} s · x(t) = {hoveredEpTimeSample.x.toFixed(3)} V · |x(t)|² = {hoveredEpTimeSample.xSq.toFixed(3)} V²
                </span>
              )}
              {hoveredEpTauSample && (
                <span>
                  Interval T = {hoveredEpTauSample.tau.toFixed(2)} s · E(T) = {formatCompactVal(hoveredEpTauSample.energyAnalytic)} J · P(T) = {formatCompactVal(hoveredEpTauSample.powerAnalytic)} W
                </span>
              )}
            </div>
          )}

          {/* Numerical vs Theoretical Results Panel */}
          <div className="ml-card rounded-2xl border p-4 sm:p-5 space-y-3">
            <h4 className="ml-h3 text-sm sm:text-base">
              Numerical vs. Theoretical Results (Observation Window [−{tObs.toFixed(2)}s, +{tObs.toFixed(2)}s])
            </h4>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="ml-metric-tile">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">
                  Theoretical Limit E (T→∞)
                </div>
                <div className="mt-1 font-mono text-base font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                  {epResult.analyticEnergyInf !== null ? `${epResult.analyticEnergyInf.toFixed(4)} J` : '∞ (Unbounded)'}
                </div>
              </div>
              <div className="ml-metric-tile">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">
                  Theoretical Limit P (T→∞)
                </div>
                <div className="mt-1 font-mono text-base font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                  {epResult.analyticPowerInf !== null ? `${epResult.analyticPowerInf.toFixed(4)} W` : '∞ (Unbounded)'}
                </div>
              </div>
              <div className="ml-metric-tile">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">
                  Finite-Window E(T_obs)
                </div>
                <div className="mt-1 font-mono text-sm font-bold text-[var(--ml-text-primary)] tabular-nums">
                  Exact: {formatCompactVal(epResult.windowAnalyticEnergy)} J
                </div>
                <div className="font-mono text-xs text-[var(--ml-text-muted)] tabular-nums">
                  Numeric: {formatCompactVal(epResult.windowNumericEnergy)} J
                </div>
              </div>
              <div className="ml-metric-tile">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">
                  Finite-Window P(T_obs)
                </div>
                <div className="mt-1 font-mono text-sm font-bold text-[var(--ml-text-primary)] tabular-nums">
                  Exact: {formatCompactVal(epResult.windowAnalyticPower)} W
                </div>
                <div className="font-mono text-xs text-[var(--ml-text-muted)] tabular-nums">
                  Numeric: {formatCompactVal(epResult.windowNumericPower)} W
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODULE B: EVEN AND ODD SIGNAL DECOMPOSITION                         */}
      {/* =================================================================== */}
      {activeModule === 'even-odd' && (
        <div className="space-y-4 sm:space-y-5">
          {/* B1. Mathematical Foundation */}
          <div className="ml-panel rounded-2xl border p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="ml-h3">B1. Even &amp; Odd Decomposition Identities</h4>
              <span className="ml-chip font-mono text-xs text-[var(--ml-accent-text)]">
                {symResult.specialCaseBadge}
              </span>
            </div>
            <div className="grid gap-3 lg:grid-cols-2">
              <div className="ml-plot rounded-xl border px-3 py-2.5 overflow-x-auto">
                <MathFormula
                  latex={String.raw`x_e(t)=\frac{x(t)+x(-t)}{2},\qquad x_o(t)=\frac{x(t)-x(-t)}{2},\qquad x(t)=x_e(t)+x_o(t)`}
                  displayMode
                />
              </div>
              <div className="ml-plot rounded-xl border px-3 py-2.5 overflow-x-auto">
                <MathFormula
                  latex={String.raw`x_e(-t)=x_e(t) \;\text{(Even)},\qquad x_o(-t)=-x_o(t) \;\text{(Odd)}`}
                  displayMode
                />
              </div>
            </div>
            <p className="text-sm leading-relaxed text-[var(--ml-text-body)]">
              {symResult.specialCaseNote}
            </p>
          </div>

          {/* B2 & B6. Signal Selection & Special Cases */}
          <div className="ml-card rounded-2xl border p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-semibold text-[var(--ml-text-primary)]">
                B2. Signal Selection &amp; Special Cases
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setSymConfig((prev) => ({ ...prev, signalType: 'cos', shiftT0: 0 }))
                  }
                  className="ml-chip cursor-pointer text-xs font-mono text-emerald-700 dark:text-emerald-300"
                >
                  Cosine (x_o = 0)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSymConfig((prev) => ({ ...prev, signalType: 'sin', shiftT0: 0 }))
                  }
                  className="ml-chip cursor-pointer text-xs font-mono text-sky-700 dark:text-sky-300"
                >
                  Sine (x_e = 0)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSymConfig((prev) => ({ ...prev, signalType: 'shifted-rect', shiftT0: 1.2 }))
                  }
                  className="ml-chip cursor-pointer text-xs font-mono text-amber-700 dark:text-amber-300"
                >
                  Shifted Rect (Mixed)
                </button>
                <button
                  type="button"
                  onClick={() => setSymConfig(createDefaultSymmetryConfig())}
                  className="ml-btn-secondary !min-h-[32px] !px-2.5 !py-1 text-xs"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
              {(
                [
                  { id: 'rect', label: 'Rect Pulse' },
                  { id: 'tri', label: 'Triangular Pulse' },
                  { id: 'exp', label: 'Exponential' },
                  { id: 'cos', label: 'Cosine' },
                  { id: 'sin', label: 'Sine' },
                  { id: 'shifted-rect', label: 'Shifted Rect' },
                  { id: 'custom-combo', label: 'Custom Mix' },
                ] as Array<{ id: SymmetrySignalType; label: string }>
              ).map((item) => {
                const active = symConfig.signalType === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => updateSym('signalType', item.id)}
                    className={`rounded-xl border px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]'
                        : 'border-[var(--ml-border)] bg-[var(--ml-bg-surface)] text-[var(--ml-text-body)]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              <ParameterSlider
                label="Amplitude (A)"
                value={symConfig.amplitude}
                min={0.5}
                max={4.0}
                step={0.25}
                defaultValue={2.0}
                unit="V"
                precision={2}
                onChange={(v) => updateSym('amplitude', v)}
              />
              <ParameterSlider
                label="Pulse Width / Scale (T)"
                value={symConfig.width}
                min={0.5}
                max={4.0}
                step={0.25}
                defaultValue={2.0}
                unit="s"
                precision={2}
                onChange={(v) => updateSym('width', v)}
              />
              <ParameterSlider
                label="Frequency (f₀)"
                value={symConfig.freqHz}
                min={0.2}
                max={1.5}
                step={0.1}
                defaultValue={0.5}
                unit="Hz"
                precision={1}
                onChange={(v) => updateSym('freqHz', v)}
              />
              <ParameterSlider
                label="Time Shift (t₀)"
                value={symConfig.shiftT0}
                min={-3.0}
                max={3.0}
                step={0.2}
                defaultValue={1.2}
                unit="s"
                precision={1}
                onChange={(v) => updateSym('shiftT0', v)}
              />
            </div>

            {symConfig.signalType === 'custom-combo' && (
              <div className="ml-panel grid gap-3.5 rounded-xl border p-3.5 sm:grid-cols-2">
                <div className="space-y-2.5">
                  <div className="font-mono text-xs font-semibold text-[var(--ml-accent-text)]">
                    Component 1: w₁ · g₁(t − t₁)
                  </div>
                  <select
                    aria-label="Component 1 waveform"
                    value={symConfig.comp1Type}
                    onChange={(e) => updateSym('comp1Type', e.target.value as ElementaryComboType)}
                    className="ml-select w-full"
                  >
                    <option value="rect">Rectangular</option>
                    <option value="tri">Triangular</option>
                    <option value="exp">Exponential</option>
                    <option value="cos">Cosine</option>
                    <option value="sin">Sine</option>
                  </select>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <ParameterSlider
                      label="Weight w₁"
                      value={symConfig.comp1Weight}
                      min={-2.0}
                      max={2.0}
                      step={0.2}
                      defaultValue={1.0}
                      precision={1}
                      variant="compact"
                      onChange={(v) => updateSym('comp1Weight', v)}
                    />
                    <ParameterSlider
                      label="Shift t₁"
                      value={symConfig.comp1Shift}
                      min={-3.0}
                      max={3.0}
                      step={0.2}
                      defaultValue={1.0}
                      unit="s"
                      precision={1}
                      variant="compact"
                      onChange={(v) => updateSym('comp1Shift', v)}
                    />
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="font-mono text-xs font-semibold text-[var(--ml-indigo-text)]">
                    Component 2: w₂ · g₂(t − t₂)
                  </div>
                  <select
                    aria-label="Component 2 waveform"
                    value={symConfig.comp2Type}
                    onChange={(e) => updateSym('comp2Type', e.target.value as ElementaryComboType)}
                    className="ml-select w-full"
                  >
                    <option value="rect">Rectangular</option>
                    <option value="tri">Triangular</option>
                    <option value="exp">Exponential</option>
                    <option value="cos">Cosine</option>
                    <option value="sin">Sine</option>
                  </select>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <ParameterSlider
                      label="Weight w₂"
                      value={symConfig.comp2Weight}
                      min={-2.0}
                      max={2.0}
                      step={0.2}
                      defaultValue={0.8}
                      precision={1}
                      variant="compact"
                      onChange={(v) => updateSym('comp2Weight', v)}
                    />
                    <ParameterSlider
                      label="Shift t₂"
                      value={symConfig.comp2Shift}
                      min={-3.0}
                      max={3.0}
                      step={0.2}
                      defaultValue={0.0}
                      unit="s"
                      precision={1}
                      variant="compact"
                      onChange={(v) => updateSym('comp2Shift', v)}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* B4 & B5. Interactive Time-Reversal, Algebra Steps & Reconstruction Controls */}
          <div className="ml-panel rounded-2xl border p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-semibold text-[var(--ml-text-primary)]">
                B4–B5. Interactive Time-Reversal &amp; Reconstruction Walkthrough
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsReflectingAnim((v) => !v)}
                  className="ml-btn-secondary !min-h-[34px] !px-3 !py-1 text-xs"
                >
                  {isReflectingAnim ? <Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
                  <span>{isReflectingAnim ? 'Pause Flip' : 'Animate Flip x(t) → x(−t)'}</span>
                </button>
                <button
                  type="button"
                  aria-pressed={showDoubledComponents}
                  onClick={() => setShowDoubledComponents((v) => !v)}
                  className={`ml-chip cursor-pointer text-xs font-mono ${
                    showDoubledComponents ? '!border-[var(--ml-accent)] !bg-[var(--ml-accent-soft)] !text-[var(--ml-accent-text)]' : ''
                  }`}
                >
                  <FlipHorizontal2 className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                  {showDoubledComponents ? 'Showing 2x_e & 2x_o (÷2)' : 'Show 2x_e & 2x_o'}
                </button>
                <button
                  type="button"
                  aria-pressed={showReconstruction}
                  onClick={() => setShowReconstruction((v) => !v)}
                  className={`ml-chip cursor-pointer text-xs font-mono ${
                    showReconstruction ? '!border-emerald-500/50 !bg-emerald-500/15 !text-emerald-700 dark:!text-emerald-300' : ''
                  }`}
                >
                  <Eye className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                  {showReconstruction ? 'Reconstruction Overlay: On' : 'Reconstruction Overlay: Off'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
              {(
                [
                  { step: 1, title: '1. Reflect x(t) → x(−t)' },
                  { step: 2, title: '2. Sum/Diff → 2x_e, 2x_o' },
                  { step: 3, title: '3. Divide by 2 → x_e, x_o' },
                  { step: 4, title: '4. Reconstruct x_e + x_o' },
                ] as Array<{ step: SymmetryStep; title: string }>
              ).map((item) => (
                <button
                  key={item.step}
                  type="button"
                  onClick={() => applySymStep(item.step)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold text-left transition-colors cursor-pointer ${
                    symStep === item.step
                      ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]'
                      : 'border-[var(--ml-border)] bg-[var(--ml-bg-surface)] text-[var(--ml-text-body)]'
                  }`}
                >
                  {item.title}
                </button>
              ))}
            </div>

            <ParameterSlider
              label="Vertical-Axis Reflection Progress (x(t) → x(−t))"
              value={Math.round(reflectionProgress * 100)}
              min={0}
              max={100}
              step={5}
              defaultValue={100}
              unit="%"
              precision={0}
              variant="compact"
              hint="0% matches x(t); 100% shows full reflection x(−t) about the vertical axis t = 0."
              onChange={(pct) => setReflectionProgress(pct / 100)}
            />
          </div>

          {/* B3. Four Synchronized Graphs */}
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Graph 1: Original x(t) + optional Reconstruction */}
            <div className="ml-panel min-w-0 rounded-2xl border p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="ml-h3 text-sm sm:text-base">
                  Graph 1: Original x(t) {showReconstruction ? '& Reconstruction x_e(t)+x_o(t)' : ''}
                </h4>
                <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-300">
                  Max error: {symResult.maxReconstructionError.toExponential(1)}
                </span>
              </div>
              <svg
                viewBox={`0 0 ${gw} ${gh}`}
                onMouseMove={handleSymHover}
                onMouseLeave={() => setHoverSymTime(null)}
                className="h-48 sm:h-52 w-full cursor-crosshair rounded-xl border ml-plot"
                role="img"
                aria-label="Original signal x(t) and optional reconstruction overlay"
              >
                {[-1, -0.5, 0, 0.5, 1].map((f) => {
                  const y = toSymY(f * symPeak);
                  return (
                    <g key={f}>
                      <line x1={padL} y1={y} x2={gw - padR} y2={y} stroke={f === 0 ? palette.axis : palette.grid} />
                      <text x={padL - 6} y={y + 4} textAnchor="end" fill={palette.tick} fontSize="10" fontFamily="IBM Plex Mono, monospace">
                        {(f * symPeak).toFixed(1)}
                      </text>
                    </g>
                  );
                })}
                <line x1={toSymX(0)} y1={padT} x2={toSymX(0)} y2={gh - padB} stroke={palette.axis} strokeDasharray="3 3" />
                {[-symSpan, 0, symSpan].map((t, i) => (
                  <text key={`${t}-${i}`} x={toSymX(t)} y={gh - 9} textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'} fill={palette.tick} fontSize="10" fontFamily="IBM Plex Mono, monospace">
                    {t.toFixed(1)}s
                  </text>
                ))}
                <path d={symOrigPath} fill="none" stroke={palette.traceSecondary} strokeWidth="2.5" />
                {showReconstruction && (
                  <path d={symReconPath} fill="none" stroke={palette.traceMessage} strokeWidth="2.0" strokeDasharray="5 4" />
                )}
                {hoveredSymSample && (
                  <>
                    <line x1={toSymX(hoveredSymSample.t)} y1={padT} x2={toSymX(hoveredSymSample.t)} y2={gh - padB} stroke={hoverLineStroke} strokeWidth="1.3" />
                    <circle cx={toSymX(hoveredSymSample.t)} cy={toSymY(hoveredSymSample.x)} r="4" fill={palette.traceSecondary} />
                  </>
                )}
              </svg>
            </div>

            {/* Graph 2: Time-Reversed x(-t) */}
            <div className="ml-panel min-w-0 rounded-2xl border p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="ml-h3 text-sm sm:text-base">Graph 2: Time-Reversed Signal x(−t)</h4>
                <span className="font-mono text-[11px] text-[var(--ml-text-muted)]">
                  Reflected about t = 0 ({Math.round(reflectionProgress * 100)}%)
                </span>
              </div>
              <svg
                viewBox={`0 0 ${gw} ${gh}`}
                onMouseMove={handleSymHover}
                onMouseLeave={() => setHoverSymTime(null)}
                className="h-48 sm:h-52 w-full cursor-crosshair rounded-xl border ml-plot"
                role="img"
                aria-label="Time-reversed signal x(-t)"
              >
                {[-1, -0.5, 0, 0.5, 1].map((f) => {
                  const y = toSymY(f * symPeak);
                  return (
                    <g key={f}>
                      <line x1={padL} y1={y} x2={gw - padR} y2={y} stroke={f === 0 ? palette.axis : palette.grid} />
                      <text x={padL - 6} y={y + 4} textAnchor="end" fill={palette.tick} fontSize="10" fontFamily="IBM Plex Mono, monospace">
                        {(f * symPeak).toFixed(1)}
                      </text>
                    </g>
                  );
                })}
                <line x1={toSymX(0)} y1={padT} x2={toSymX(0)} y2={gh - padB} stroke={palette.traceDemod} strokeWidth="1.5" strokeDasharray="4 3" />
                {[-symSpan, 0, symSpan].map((t, i) => (
                  <text key={`${t}-${i}`} x={toSymX(t)} y={gh - 9} textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'} fill={palette.tick} fontSize="10" fontFamily="IBM Plex Mono, monospace">
                    {t.toFixed(1)}s
                  </text>
                ))}
                <path d={symOrigPath} fill="none" stroke={palette.traceSecondary} strokeWidth="1.4" strokeOpacity="0.35" strokeDasharray="4 4" />
                <path d={symRevAnimatedPath} fill="none" stroke={palette.traceFourier} strokeWidth="2.3" />
                {hoveredSymSample && (
                  <>
                    <line x1={toSymX(hoveredSymSample.t)} y1={padT} x2={toSymX(hoveredSymSample.t)} y2={gh - padB} stroke={hoverLineStroke} strokeWidth="1.3" />
                    <circle cx={toSymX(hoveredSymSample.t)} cy={toSymY(hoveredSymSample.xRev)} r="4" fill={palette.traceFourier} />
                  </>
                )}
              </svg>
            </div>

            {/* Graph 3: Even Component x_e(t) */}
            <div className="ml-panel min-w-0 rounded-2xl border p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="ml-h3 text-sm sm:text-base">
                  Graph 3: Even Component x_e(t) = ½[x(t) + x(−t)]
                </h4>
                <span className="font-mono text-[11px] text-[var(--ml-accent-text)]">
                  x_e(−t) = x_e(t)
                </span>
              </div>
              <svg
                viewBox={`0 0 ${gw} ${gh}`}
                onMouseMove={handleSymHover}
                onMouseLeave={() => setHoverSymTime(null)}
                className="h-48 sm:h-52 w-full cursor-crosshair rounded-xl border ml-plot"
                role="img"
                aria-label="Even component x_e(t)"
              >
                {[-1, -0.5, 0, 0.5, 1].map((f) => {
                  const y = toSymY(f * symPeak);
                  return (
                    <g key={f}>
                      <line x1={padL} y1={y} x2={gw - padR} y2={y} stroke={f === 0 ? palette.axis : palette.grid} />
                      <text x={padL - 6} y={y + 4} textAnchor="end" fill={palette.tick} fontSize="10" fontFamily="IBM Plex Mono, monospace">
                        {(f * symPeak).toFixed(1)}
                      </text>
                    </g>
                  );
                })}
                <line x1={toSymX(0)} y1={padT} x2={toSymX(0)} y2={gh - padB} stroke={palette.axis} strokeDasharray="3 3" />
                {[-symSpan, 0, symSpan].map((t, i) => (
                  <text key={`${t}-${i}`} x={toSymX(t)} y={gh - 9} textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'} fill={palette.tick} fontSize="10" fontFamily="IBM Plex Mono, monospace">
                    {t.toFixed(1)}s
                  </text>
                ))}
                {showDoubledComponents && (
                  <path d={symTwoEvenPath} fill="none" stroke={palette.tracePrimary} strokeWidth="1.6" strokeOpacity="0.45" strokeDasharray="4 3" />
                )}
                <path d={symEvenPath} fill="none" stroke={palette.tracePrimary} strokeWidth="2.3" />
                {hoveredSymSample && (
                  <>
                    <line x1={toSymX(hoveredSymSample.t)} y1={padT} x2={toSymX(hoveredSymSample.t)} y2={gh - padB} stroke={hoverLineStroke} strokeWidth="1.3" />
                    <circle cx={toSymX(hoveredSymSample.t)} cy={toSymY(hoveredSymSample.xEven)} r="4" fill={palette.tracePrimary} />
                  </>
                )}
              </svg>
            </div>

            {/* Graph 4: Odd Component x_o(t) */}
            <div className="ml-panel min-w-0 rounded-2xl border p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="ml-h3 text-sm sm:text-base">
                  Graph 4: Odd Component x_o(t) = ½[x(t) − x(−t)]
                </h4>
                <span className="font-mono text-[11px] text-amber-700 dark:text-amber-300">
                  x_o(−t) = −x_o(t)
                </span>
              </div>
              <svg
                viewBox={`0 0 ${gw} ${gh}`}
                onMouseMove={handleSymHover}
                onMouseLeave={() => setHoverSymTime(null)}
                className="h-48 sm:h-52 w-full cursor-crosshair rounded-xl border ml-plot"
                role="img"
                aria-label="Odd component x_o(t)"
              >
                {[-1, -0.5, 0, 0.5, 1].map((f) => {
                  const y = toSymY(f * symPeak);
                  return (
                    <g key={f}>
                      <line x1={padL} y1={y} x2={gw - padR} y2={y} stroke={f === 0 ? palette.axis : palette.grid} />
                      <text x={padL - 6} y={y + 4} textAnchor="end" fill={palette.tick} fontSize="10" fontFamily="IBM Plex Mono, monospace">
                        {(f * symPeak).toFixed(1)}
                      </text>
                    </g>
                  );
                })}
                <line x1={toSymX(0)} y1={padT} x2={toSymX(0)} y2={gh - padB} stroke={palette.axis} strokeDasharray="3 3" />
                {[-symSpan, 0, symSpan].map((t, i) => (
                  <text key={`${t}-${i}`} x={toSymX(t)} y={gh - 9} textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'} fill={palette.tick} fontSize="10" fontFamily="IBM Plex Mono, monospace">
                    {t.toFixed(1)}s
                  </text>
                ))}
                {showDoubledComponents && (
                  <path d={symTwoOddPath} fill="none" stroke={palette.traceDemod} strokeWidth="1.6" strokeOpacity="0.45" strokeDasharray="4 3" />
                )}
                <path d={symOddPath} fill="none" stroke={palette.traceDemod} strokeWidth="2.3" />
                {hoveredSymSample && (
                  <>
                    <line x1={toSymX(hoveredSymSample.t)} y1={padT} x2={toSymX(hoveredSymSample.t)} y2={gh - padB} stroke={hoverLineStroke} strokeWidth="1.3" />
                    <circle cx={toSymX(hoveredSymSample.t)} cy={toSymY(hoveredSymSample.xOdd)} r="4" fill={palette.traceDemod} />
                  </>
                )}
              </svg>
            </div>
          </div>

          {/* Synchronized Hover & Orthogonality Verification */}
          <div className="ml-card rounded-2xl border p-4 space-y-3">
            <div className="ml-metric-tile flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
              {hoveredSymSample ? (
                <>
                  <span>t = {hoveredSymSample.t.toFixed(2)} s</span>
                  <span style={{ color: palette.traceSecondary }}>x(t) = {hoveredSymSample.x.toFixed(3)}</span>
                  <span style={{ color: palette.traceFourier }}>x(−t) = {hoveredSymSample.xRev.toFixed(3)}</span>
                  <span style={{ color: palette.tracePrimary }}>x_e(t) = {hoveredSymSample.xEven.toFixed(3)}</span>
                  <span style={{ color: palette.traceDemod }}>x_o(t) = {hoveredSymSample.xOdd.toFixed(3)}</span>
                  <span className="text-emerald-700 dark:text-emerald-300">
                    x_e + x_o = {hoveredSymSample.reconstructed.toFixed(3)}
                  </span>
                </>
              ) : (
                <span className="text-[var(--ml-text-muted)]">
                  Hover across any of the four graphs to inspect synchronized values of x(t), x(−t), x_e(t), x_o(t), and x_e(t)+x_o(t).
                </span>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-3 text-xs font-mono">
              <div className="ml-metric-tile">
                <div className="text-[10px] uppercase tracking-wider text-[var(--ml-text-muted)]">Total Energy E_x</div>
                <div className="mt-1 text-sm font-bold text-[var(--ml-text-primary)]">{symResult.energyTotal.toFixed(3)} J</div>
              </div>
              <div className="ml-metric-tile">
                <div className="text-[10px] uppercase tracking-wider text-[var(--ml-text-muted)]">Even + Odd Energies</div>
                <div className="mt-1 text-sm font-bold text-[var(--ml-accent-text)]">
                  {symResult.energyEven.toFixed(3)} + {symResult.energyOdd.toFixed(3)} = {(symResult.energyEven + symResult.energyOdd).toFixed(3)} J
                </div>
              </div>
              <div className="ml-metric-tile">
                <div className="text-[10px] uppercase tracking-wider text-[var(--ml-text-muted)]">Orthogonality Check |E_x − (E_e+E_o)|</div>
                <div className="mt-1 text-sm font-bold text-emerald-700 dark:text-emerald-300">
                  {symResult.energyOrthogonalityDiff.toExponential(2)} J
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
