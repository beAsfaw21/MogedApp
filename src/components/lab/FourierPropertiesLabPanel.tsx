import { useEffect, useMemo, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { useChartTheme } from '../../context/ThemeContext';
import {
  computeNonZeroScale,
  createDefaultFourierPropertiesConfig,
  runFourierPropertiesLab,
  type DualMode,
  type FourierPropertiesConfig,
  type FourierPropertyId,
  type FreqShiftMode,
  type PropertyPulseShape,
} from '../../simulation-engine/fourierPropertiesLab';
import { MathFormula } from '../ui/MathFormula';
import { ParameterSlider } from '../ui/ParameterSlider';

export interface FourierPropertiesLabPanelProps {
  compactMobileMode?: boolean;
}

type SpectrumInspectMode = 'mag-phase' | 're-im';

const PROPERTY_TABS: Array<{ id: FourierPropertyId; shortLabel: string; num: string }> = [
  { id: 'time-shifting', shortLabel: 'Time Shift', num: '1' },
  { id: 'freq-shifting', shortLabel: 'Freq Shift', num: '2' },
  { id: 'linearity', shortLabel: 'Linearity', num: '3' },
  { id: 'time-diff', shortLabel: 'Time Diff', num: '4' },
  { id: 'time-scaling', shortLabel: 'Time Scale', num: '5' },
  { id: 'freq-diff', shortLabel: 'Freq Diff', num: '6' },
  { id: 'duality-shift', shortLabel: 'Duality & Dual', num: '7' },
];

const SCALE_PRESETS = [-2, -1, -0.5, 0.5, 1, 2];

function formatFreqAxisValue(siVal: number, unitLabel: string): string {
  if (unitLabel === 'V') return `${siVal.toFixed(1)}`;
  if (unitLabel === 'µV·s²') return `${(siVal * 1e6).toFixed(1)}`;
  return `${(siVal * 1e3).toFixed(1)}`;
}

function formatEnergy(joules: number | null): string {
  if (joules === null) return '∞ (Ideal Dirac)';
  if (joules >= 1) return `${joules.toFixed(2)} J`;
  if (joules >= 1e-3) return `${(joules * 1e3).toFixed(2)} mJ`;
  return `${(joules * 1e6).toFixed(2)} µJ`;
}

export function FourierPropertiesLabPanel({
  compactMobileMode = false,
}: FourierPropertiesLabPanelProps = {}) {
  const palette = useChartTheme();
  const isLight = palette.mode === 'light';

  const [config, setConfig] = useState<FourierPropertiesConfig>(() =>
    createDefaultFourierPropertiesConfig()
  );
  const [specView, setSpecView] = useState<SpectrumInspectMode>('mag-phase');
  const [showPhaseStrip, setShowPhaseStrip] = useState<boolean>(true);
  const [showDefinitions, setShowDefinitions] = useState<boolean>(!compactMobileMode);
  const [hoverTimeMs, setHoverTimeMs] = useState<number | null>(null);
  const [hoverFreqHz, setHoverFreqHz] = useState<number | null>(null);
  const [isAnimating, setIsAnimating] = useState<boolean>(false);

  const updateConfig = <K extends keyof FourierPropertiesConfig>(
    key: K,
    value: FourierPropertiesConfig[K]
  ) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
  };

  // Optional smooth parameter sweep for dynamic demonstration
  const canAnimateProperty =
    config.activeProperty === 'time-shifting' ||
    config.activeProperty === 'freq-shifting' ||
    config.activeProperty === 'time-scaling' ||
    (config.activeProperty === 'duality-shift' && config.dualMode === 'combined-shift');

  useEffect(() => {
    if (!canAnimateProperty && isAnimating) {
      setIsAnimating(false);
    }
  }, [canAnimateProperty, isAnimating]);

  useEffect(() => {
    if (!isAnimating) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      setIsAnimating(false);
      return;
    }

    let rafId = 0;
    let lastTs = performance.now();
    let phase = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;
      phase += dt * 1.1;

      setConfig((prev) => {
        if (prev.activeProperty === 'time-shifting') {
          const nextT0 = Number((5.0 * Math.sin(phase)).toFixed(2));
          return { ...prev, timeShiftMs: nextT0 };
        }
        if (prev.activeProperty === 'freq-shifting') {
          const nextF0 = Math.round(550 * Math.sin(phase));
          return { ...prev, freqShiftHz: nextF0 };
        }
        if (prev.activeProperty === 'time-scaling') {
          const rawA = 1.65 + 1.15 * Math.sin(phase);
          return { ...prev, timeScaleA: Number(computeNonZeroScale(rawA).toFixed(2)) };
        }
        if (prev.activeProperty === 'duality-shift' && prev.dualMode === 'combined-shift') {
          return {
            ...prev,
            timeShiftMs: Number((4.0 * Math.sin(phase)).toFixed(2)),
            freqShiftHz: Math.round(450 * Math.cos(phase * 0.7)),
          };
        }
        return prev;
      });

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isAnimating]);

  const result = useMemo(() => runFourierPropertiesLab(config), [config]);
  const { meta } = result;

  const resetCurrentProperty = () => {
    const def = createDefaultFourierPropertiesConfig();
    setIsAnimating(false);
    setConfig((prev) => ({
      ...def,
      pulseShape: prev.pulseShape,
      amplitude: prev.amplitude,
      durationMs: prev.durationMs,
      baseShiftMs: prev.baseShiftMs,
      maxFreqHz: prev.maxFreqHz,
      activeProperty: prev.activeProperty,
    }));
  };

  const resetAll = () => {
    setIsAnimating(false);
    setConfig(createDefaultFourierPropertiesConfig());
  };

  // --- Geometry: Time-Domain Graph ---
  const gw = 560;
  const gh = 264;
  const padL = 58;
  const padR = meta.usesSeparateTransTimeAxis ? 58 : 18;
  const padT = 22;
  const padB = 34;
  const plotW = gw - padL - padR;
  const plotH = gh - padT - padB;

  const tMin = result.timeSamples[0]?.tMs ?? -15;
  const tMax = result.timeSamples[result.timeSamples.length - 1]?.tMs ?? 15;
  const toTX = (tMs: number) =>
    padL + ((tMs - tMin) / Math.max(1e-6, tMax - tMin)) * plotW;

  // Determine signed symmetric vs unipolar range cleanly for Time-Domain
  const hasNegativeTimeValues = useMemo(() => {
    for (const s of result.timeSamples) {
      if (s.origReal < -1e-6 || s.transReal < -1e-6 || s.transImag < -1e-6) return true;
      if ((s.aux1Real ?? 0) < -1e-6 || (s.aux2Real ?? 0) < -1e-6) return true;
    }
    return result.impulses.some((imp) => imp.weightV < 0);
  }, [result.timeSamples, result.impulses]);

  const sharedTimeMax = useMemo(() => {
    let mx = result.origPeakTime;
    if (!meta.usesSeparateTransTimeAxis) {
      mx = Math.max(mx, result.transPeakTime);
    }
    if (config.activeProperty === 'linearity') {
      for (const s of result.timeSamples) {
        mx = Math.max(mx, Math.abs(s.aux1Real ?? 0), Math.abs(s.aux2Real ?? 0));
      }
    }
    return Math.max(0.5, mx * 1.15);
  }, [result, meta.usesSeparateTransTimeAxis, config.activeProperty]);

  const transTimeMax = Math.max(1e-6, result.transPeakTime * 1.18);

  const toOrigTY = (v: number) => {
    if (hasNegativeTimeValues) {
      return padT + plotH / 2 - (v / sharedTimeMax) * (plotH / 2);
    }
    return padT + plotH - (v / sharedTimeMax) * plotH;
  };

  const toTransTY = (v: number) => {
    const scale = meta.usesSeparateTransTimeAxis ? transTimeMax : sharedTimeMax;
    if (hasNegativeTimeValues) {
      return padT + plotH / 2 - (v / scale) * (plotH / 2);
    }
    return padT + plotH - (v / scale) * plotH;
  };

  const origTimePath = useMemo(
    () =>
      result.timeSamples
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toTX(p.tMs).toFixed(1)} ${toOrigTY(p.origReal).toFixed(1)}`)
        .join(' '),
    [result.timeSamples, tMin, tMax, sharedTimeMax, hasNegativeTimeValues]
  );

  const transTimePath = useMemo(
    () =>
      result.timeSamples
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toTX(p.tMs).toFixed(1)} ${toTransTY(p.transReal).toFixed(1)}`)
        .join(' '),
    [result.timeSamples, tMin, tMax, sharedTimeMax, transTimeMax, hasNegativeTimeValues, meta.usesSeparateTransTimeAxis]
  );

  const transTimeImagPath = useMemo(() => {
    if (!meta.isTransTimeComplex) return '';
    return result.timeSamples
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toTX(p.tMs).toFixed(1)} ${toTransTY(p.transImag).toFixed(1)}`)
      .join(' ');
  }, [result.timeSamples, meta.isTransTimeComplex, tMin, tMax, sharedTimeMax, transTimeMax, hasNegativeTimeValues]);

  const aux1TimePath = useMemo(() => {
    if (config.activeProperty !== 'linearity') return '';
    return result.timeSamples
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toTX(p.tMs).toFixed(1)} ${toOrigTY(p.aux1Real ?? 0).toFixed(1)}`)
      .join(' ');
  }, [result.timeSamples, config.activeProperty, tMin, tMax, sharedTimeMax, hasNegativeTimeValues]);

  const aux2TimePath = useMemo(() => {
    if (config.activeProperty !== 'linearity') return '';
    return result.timeSamples
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toTX(p.tMs).toFixed(1)} ${toOrigTY(p.aux2Real ?? 0).toFixed(1)}`)
      .join(' ');
  }, [result.timeSamples, config.activeProperty, tMin, tMax, sharedTimeMax, hasNegativeTimeValues]);

  // --- Geometry: Frequency-Domain Graph ---
  const fPadR = meta.usesSeparateTransFreqAxis ? 58 : 18;
  const fPlotW = gw - padL - fPadR;
  const maxF = Math.max(200, config.maxFreqHz);
  const toFX = (f: number) => padL + ((f + maxF) / (2 * maxF)) * fPlotW;

  const sharedMagMax = useMemo(() => {
    if (meta.usesSeparateTransFreqAxis) {
      return Math.max(1e-6, result.origPeakMag * 1.15);
    }
    return Math.max(1e-6, Math.max(result.origPeakMag, result.transPeakMag) * 1.15);
  }, [result.origPeakMag, result.transPeakMag, meta.usesSeparateTransFreqAxis]);

  const transMagMax = Math.max(1e-9, result.transPeakMag * 1.15);

  const toOrigMagY = (mag: number) => padT + plotH - (mag / sharedMagMax) * plotH;
  const toTransMagY = (mag: number) => {
    const scale = meta.usesSeparateTransFreqAxis ? transMagMax : sharedMagMax;
    return padT + plotH - (mag / scale) * plotH;
  };
  const toOrigSignedFY = (val: number) => padT + plotH / 2 - (val / sharedMagMax) * (plotH / 2);
  const toTransSignedFY = (val: number) => {
    const scale = meta.usesSeparateTransFreqAxis ? transMagMax : sharedMagMax;
    return padT + plotH / 2 - (val / scale) * (plotH / 2);
  };

  const origMagPath = useMemo(
    () =>
      result.spectrum
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toFX(p.freqHz).toFixed(1)} ${toOrigMagY(p.origMag).toFixed(1)}`)
        .join(' '),
    [result.spectrum, maxF, sharedMagMax, fPlotW]
  );

  const transMagPath = useMemo(
    () =>
      result.spectrum
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toFX(p.freqHz).toFixed(1)} ${toTransMagY(p.transMag).toFixed(1)}`)
        .join(' '),
    [result.spectrum, maxF, sharedMagMax, transMagMax, meta.usesSeparateTransFreqAxis, fPlotW]
  );

  const origRePath = useMemo(
    () =>
      result.spectrum
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toFX(p.freqHz).toFixed(1)} ${toOrigSignedFY(p.origReal).toFixed(1)}`)
        .join(' '),
    [result.spectrum, maxF, sharedMagMax, fPlotW]
  );

  const transRePath = useMemo(
    () =>
      result.spectrum
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toFX(p.freqHz).toFixed(1)} ${toTransSignedFY(p.transReal).toFixed(1)}`)
        .join(' '),
    [result.spectrum, maxF, sharedMagMax, transMagMax, meta.usesSeparateTransFreqAxis, fPlotW]
  );

  const transImPath = useMemo(
    () =>
      result.spectrum
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toFX(p.freqHz).toFixed(1)} ${toTransSignedFY(p.transImag).toFixed(1)}`)
        .join(' '),
    [result.spectrum, maxF, sharedMagMax, transMagMax, meta.usesSeparateTransFreqAxis, fPlotW]
  );

  // Phase strip geometry
  const phH = 112;
  const phPadT = 12;
  const phPadB = 22;
  const phPlotH = phH - phPadT - phPadB;
  const toPhaseY = (deg: number) => phPadT + ((180 - deg) / 360) * phPlotH;

  // Hover snapshots
  const hoveredTimeSample = useMemo(() => {
    if (hoverTimeMs === null || result.timeSamples.length === 0) return null;
    return result.timeSamples.reduce((best, curr) =>
      Math.abs(curr.tMs - hoverTimeMs) < Math.abs(best.tMs - hoverTimeMs) ? curr : best
    );
  }, [hoverTimeMs, result.timeSamples]);

  const hoveredFreqSample = useMemo(() => {
    if (hoverFreqHz === null || result.spectrum.length === 0) return null;
    return result.spectrum.reduce((best, curr) =>
      Math.abs(curr.freqHz - hoverFreqHz) < Math.abs(best.freqHz - hoverFreqHz) ? curr : best
    );
  }, [hoverFreqHz, result.spectrum]);

  const handleTimeHover = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xSvg = ((e.clientX - rect.left) / rect.width) * gw;
    const t = tMin + ((xSvg - padL) / plotW) * (tMax - tMin);
    setHoverTimeMs(Math.max(tMin, Math.min(tMax, t)));
  };

  const handleFreqHover = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xSvg = ((e.clientX - rect.left) / rect.width) * gw;
    const f = -maxF + ((xSvg - padL) / fPlotW) * (2 * maxF);
    setHoverFreqHz(Math.max(-maxF, Math.min(maxF, f)));
  };

  const origStroke = palette.traceSecondary;
  const transStroke = palette.tracePrimary;
  const imagStroke = palette.traceFourier;
  const aux1Stroke = palette.traceMessage;
  const aux2Stroke = palette.traceDemod;
  const hoverStroke = isLight ? 'rgba(217, 119, 6, 0.8)' : 'rgba(251, 191, 36, 0.78)';

  const timeTicks = useMemo(() => {
    const mid = (tMax - tMin) / 4;
    return [tMin, tMin + mid, 0, tMax - mid, tMax];
  }, [tMin, tMax]);

  const freqTicks = useMemo(() => [-maxF, -maxF / 2, 0, maxF / 2, maxF], [maxF]);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header & Property Selector */}
      <div className="ml-panel rounded-2xl border p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--ml-accent-text)]">
              Continuous-Time Fourier Transform (CTFT) Properties Explorer
            </div>
            <h3 className="mt-1 font-display text-lg sm:text-xl font-bold text-[var(--ml-text-primary)]">
              {meta.title}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canAnimateProperty && (
              <button
                type="button"
                onClick={() => setIsAnimating((v) => !v)}
                className={`ml-btn-secondary !min-h-[36px] !px-3 !py-1.5 text-xs ${
                  isAnimating ? '!border-[var(--ml-accent)] !text-[var(--ml-accent-text)]' : ''
                }`}
              >
                {isAnimating ? <Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
                <span>{isAnimating ? 'Pause Sweep' : 'Animate Parameter'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={resetCurrentProperty}
              className="ml-btn-secondary !min-h-[36px] !px-3 !py-1.5 text-xs"
              title="Reset current property parameters while preserving pulse selection"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset Property</span>
            </button>
            <button
              type="button"
              onClick={resetAll}
              className="ml-btn-secondary !min-h-[36px] !px-3 !py-1.5 text-xs"
            >
              Reset All
            </button>
          </div>
        </div>

        {/* 7 Property Selector Tabs */}
        <div
          role="tablist"
          aria-label="Fourier Transform Properties"
          className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-7"
        >
          {PROPERTY_TABS.map((tab) => {
            const active = config.activeProperty === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => updateConfig('activeProperty', tab.id)}
                className={`rounded-xl border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)] shadow-sm'
                    : 'border-[var(--ml-border)] bg-[var(--ml-bg-surface)] text-[var(--ml-text-body)] hover:border-[var(--ml-border-strong)] hover:text-[var(--ml-text-primary)]'
                }`}
              >
                <div className="font-mono text-[10px] font-semibold uppercase tracking-wider opacity-75">
                  Prop {tab.num}
                </div>
                <div className="mt-0.5 truncate text-xs sm:text-[13px] font-semibold">
                  {tab.shortLabel}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Initial Signal Selection & Mathematical Convention */}
      <div className="ml-card rounded-2xl border p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-[var(--ml-text-primary)]">
              Initial Pulse x(t):
            </span>
            <div className="ml-segmented inline-flex rounded-xl p-1" role="group" aria-label="Initial pulse shape">
              {(['rect', 'tri'] as PropertyPulseShape[]).map((shape) => {
                const selected = config.pulseShape === shape;
                return (
                  <button
                    key={shape}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => updateConfig('pulseShape', shape)}
                    className={`rounded-lg px-3 py-1.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[var(--ml-accent)] text-[#061217]'
                        : 'text-[var(--ml-text-secondary)] hover:text-[var(--ml-text-primary)]'
                    }`}
                  >
                    {shape === 'rect' ? 'Rectangular Pulse rect(t/T)' : 'Triangular Pulse tri(t/T)'}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowDefinitions((v) => !v)}
            aria-expanded={showDefinitions}
            className="ml-chip cursor-pointer text-xs font-medium text-[var(--ml-accent-text)]"
          >
            {showDefinitions ? 'Hide Pulse & CTFT Convention' : 'Show Pulse & CTFT Convention'}
          </button>
        </div>

        {showDefinitions && (
          <div className="ml-panel grid gap-3 rounded-xl border p-3.5 sm:p-4 lg:grid-cols-2">
            <div className="min-w-0">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">
                CTFT Analysis & Synthesis Convention
              </div>
              <div className="ml-plot mt-2 rounded-lg border px-3 py-2">
                <MathFormula
                  latex={String.raw`X(f) = \int_{-\infty}^{\infty} x(t)\,e^{-j2\pi f t}\,dt, \qquad x(t) = \int_{-\infty}^{\infty} X(f)\,e^{j2\pi f t}\,df`}
                  displayMode
                />
              </div>
            </div>
            <div className="min-w-0">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">
                {config.pulseShape === 'rect' ? 'Rectangular Pulse Convention' : 'Triangular Pulse Convention'}
              </div>
              <div className="ml-plot mt-2 rounded-lg border px-3 py-2">
                <MathFormula
                  latex={
                    config.pulseShape === 'rect'
                      ? String.raw`\operatorname{rect}\!\left(\frac{t}{T}\right)=\begin{cases}1,&|t|\le \tfrac{T}{2}\\0,&|t|>\tfrac{T}{2}\end{cases} \;\Longrightarrow\; A\,\operatorname{rect}\!\left(\frac{t}{T}\right) \leftrightarrow A T\,\operatorname{sinc}(f T)`
                      : String.raw`\operatorname{tri}\!\left(\frac{t}{T}\right)=\begin{cases}1-\tfrac{|t|}{T},&|t|\le T\\0,&|t|>T\end{cases} \;\Longrightarrow\; A\,\operatorname{tri}\!\left(\frac{t}{T}\right) \leftrightarrow A T\,\operatorname{sinc}^2(f T)`
                  }
                  displayMode
                />
              </div>
              <p className="mt-1.5 text-xs text-[var(--ml-text-muted)]">
                {config.pulseShape === 'rect'
                  ? 'Total pulse duration is T (first spectral null at f = ±1/T), with sinc(u) = sin(πu)/(πu).'
                  : 'Half-width is T (total base support 2T; first spectral null at f = ±1/T), with area A·T.'}
              </p>
            </div>
          </div>
        )}

        {/* Persistent Base Pulse Controls + Property-Specific Controls */}
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <ParameterSlider
            label="Amplitude (A)"
            value={config.amplitude}
            min={0.5}
            max={5.0}
            step={0.25}
            defaultValue={2.0}
            unit="V"
            precision={2}
            showNumericInput={!compactMobileMode}
            onChange={(v) => updateConfig('amplitude', v)}
          />
          <ParameterSlider
            label={config.pulseShape === 'rect' ? 'Pulse Duration (T)' : 'Half-Width (T)'}
            value={config.durationMs}
            min={1.0}
            max={10.0}
            step={0.5}
            defaultValue={4.0}
            unit="ms"
            precision={1}
            showNumericInput={!compactMobileMode}
            onChange={(v) => updateConfig('durationMs', v)}
          />
          <ParameterSlider
            label="Base Time Position (t_base)"
            value={config.baseShiftMs}
            min={-6.0}
            max={6.0}
            step={0.5}
            defaultValue={0.0}
            unit="ms"
            precision={1}
            showNumericInput={!compactMobileMode}
            onChange={(v) => updateConfig('baseShiftMs', v)}
          />
          <ParameterSlider
            label="Frequency Span (±f_max)"
            value={config.maxFreqHz}
            min={400}
            max={2500}
            step={100}
            defaultValue={1000}
            unit="Hz"
            precision={0}
            showNumericInput={!compactMobileMode}
            onChange={(v) => updateConfig('maxFreqHz', v)}
          />
        </div>

        {/* Property-Specific Controls */}
        {config.activeProperty === 'time-shifting' && (
          <div className="ml-panel rounded-xl border p-3.5 sm:p-4">
            <ParameterSlider
              label="Time Shift (t₀)"
              value={config.timeShiftMs}
              min={-6.0}
              max={6.0}
              step={0.25}
              defaultValue={2.5}
              unit="ms"
              precision={2}
              showNumericInput
              hint="Positive t₀ delays x(t) rightward and adds a negative phase slope −2πf t₀."
              onChange={(v) => updateConfig('timeShiftMs', v)}
            />
          </div>
        )}

        {config.activeProperty === 'freq-shifting' && (
          <div className="ml-panel grid gap-3.5 rounded-xl border p-3.5 sm:p-4 md:grid-cols-2">
            <ParameterSlider
              label="Modulation Frequency Shift (f₀)"
              value={config.freqShiftHz}
              min={-600}
              max={600}
              step={25}
              defaultValue={350}
              unit="Hz"
              precision={0}
              showNumericInput
              onChange={(v) => updateConfig('freqShiftHz', v)}
            />
            <div className="ml-panel rounded-xl border p-3.5 sm:p-4">
              <div className="text-sm font-medium text-[var(--ml-text-primary)]">
                Carrier Modulation Form
              </div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {(
                  [
                    { id: 'complex-exp', label: 'Complex Exponential e^{j2πf₀t}' },
                    { id: 'real-cosine', label: 'Real Cosine cos(2πf₀t)' },
                  ] as Array<{ id: FreqShiftMode; label: string }>
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    aria-pressed={config.freqShiftMode === mode.id}
                    onClick={() => updateConfig('freqShiftMode', mode.id)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      config.freqShiftMode === mode.id
                        ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]'
                        : 'border-[var(--ml-border)] bg-[var(--ml-bg-surface)] text-[var(--ml-text-body)]'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-[var(--ml-text-muted)]">
                {config.freqShiftMode === 'complex-exp'
                  ? 'Single-sided translation X(f − f₀) with complex time envelope.'
                  : 'Double-sided real modulation ½[X(f − f₀) + X(f + f₀)] splits energy across ±f₀.'}
              </p>
            </div>
          </div>
        )}

        {config.activeProperty === 'linearity' && (
          <div className="ml-panel grid gap-3.5 rounded-xl border p-3.5 sm:p-4 sm:grid-cols-2 lg:grid-cols-5">
            <ParameterSlider
              label="Scalar Weight (a)"
              value={config.weightA}
              min={-2.0}
              max={2.0}
              step={0.2}
              defaultValue={1.0}
              precision={1}
              onChange={(v) => updateConfig('weightA', v)}
            />
            <ParameterSlider
              label="Scalar Weight (b)"
              value={config.weightB}
              min={-2.0}
              max={2.0}
              step={0.2}
              defaultValue={0.8}
              precision={1}
              onChange={(v) => updateConfig('weightB', v)}
            />
            <div className="ml-panel rounded-xl border p-3.5">
              <label htmlFor="ft-prop-second-pulse" className="block text-sm font-medium text-[var(--ml-text-primary)]">
                Second Pulse x₂(t)
              </label>
              <select
                id="ft-prop-second-pulse"
                value={config.secondPulseShape}
                onChange={(e) => updateConfig('secondPulseShape', e.target.value as PropertyPulseShape)}
                className="ml-select mt-2 w-full"
              >
                <option value="rect" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Rectangular rect</option>
                <option value="tri" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Triangular tri</option>
              </select>
            </div>
            <ParameterSlider
              label="x₂ Width (T₂)"
              value={config.secondDurationMs}
              min={1.0}
              max={10.0}
              step={0.5}
              defaultValue={2.5}
              unit="ms"
              precision={1}
              onChange={(v) => updateConfig('secondDurationMs', v)}
            />
            <ParameterSlider
              label="x₂ Position (t₂)"
              value={config.secondShiftMs}
              min={-6.0}
              max={6.0}
              step={0.5}
              defaultValue={2.0}
              unit="ms"
              precision={1}
              onChange={(v) => updateConfig('secondShiftMs', v)}
            />
          </div>
        )}

        {config.activeProperty === 'time-scaling' && (
          <div className="ml-panel space-y-3 rounded-xl border p-3.5 sm:p-4">
            <ParameterSlider
              label="Time Scaling Factor (a ≠ 0)"
              value={config.timeScaleA}
              min={-3.0}
              max={3.0}
              step={0.25}
              defaultValue={2.0}
              precision={2}
              showNumericInput
              hint="Values near 0 snap cleanly to ±0.25 to avoid singular division by zero."
              onChange={(v) => updateConfig('timeScaleA', computeNonZeroScale(v))}
            />
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-[var(--ml-text-muted)]">Quick Scale Presets:</span>
              {SCALE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => updateConfig('timeScaleA', preset)}
                  className={`ml-chip cursor-pointer font-mono text-xs ${
                    Math.abs(config.timeScaleA - preset) < 1e-6
                      ? '!border-[var(--ml-accent)] !bg-[var(--ml-accent-soft)] !text-[var(--ml-accent-text)]'
                      : ''
                  }`}
                >
                  a = {preset > 0 ? `+${preset}` : preset}
                </button>
              ))}
            </div>
          </div>
        )}

        {config.activeProperty === 'duality-shift' && (
          <div className="ml-panel space-y-3 rounded-xl border p-3.5 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium text-[var(--ml-text-primary)]">
                Mode:
              </span>
              <div className="ml-segmented inline-flex rounded-xl p-1">
                {(
                  [
                    { id: 'duality', label: 'Time–Frequency Duality' },
                    { id: 'combined-shift', label: 'Combined Time + Freq Shift' },
                  ] as Array<{ id: DualMode; label: string }>
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    aria-pressed={config.dualMode === m.id}
                    onClick={() => updateConfig('dualMode', m.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      config.dualMode === m.id
                        ? 'bg-[var(--ml-accent)] text-[#061217]'
                        : 'text-[var(--ml-text-secondary)] hover:text-[var(--ml-text-primary)]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {config.dualMode === 'duality' ? (
              <div className="space-y-2.5">
                <ParameterSlider
                  label="Dual Spectral Bandwidth (B)"
                  value={config.dualityBandwidthHz}
                  min={100}
                  max={600}
                  step={25}
                  defaultValue={250}
                  unit="Hz"
                  precision={0}
                  showNumericInput
                  hint="Sets brick-wall rect(f/B) or tri(f/B) support in frequency and zero crossings at k/B in time."
                  onChange={(v) => updateConfig('dualityBandwidthHz', v)}
                />
                <button
                  type="button"
                  onClick={() =>
                    updateConfig(
                      'dualityBandwidthHz',
                      Math.min(600, Math.max(100, Math.round(1000 / config.durationMs)))
                    )
                  }
                  className="ml-chip cursor-pointer text-xs font-mono text-[var(--ml-accent-text)]"
                >
                  Sync B = 1/T ({Math.round(1000 / config.durationMs)} Hz)
                </button>
              </div>
            ) : (
              <div className="grid gap-3.5 sm:grid-cols-2">
                <ParameterSlider
                  label="Time Shift (t₀)"
                  value={config.timeShiftMs}
                  min={-6.0}
                  max={6.0}
                  step={0.25}
                  defaultValue={2.5}
                  unit="ms"
                  precision={2}
                  showNumericInput
                  onChange={(v) => updateConfig('timeShiftMs', v)}
                />
                <ParameterSlider
                  label="Frequency Shift (f₀)"
                  value={config.freqShiftHz}
                  min={-600}
                  max={600}
                  step={25}
                  defaultValue={350}
                  unit="Hz"
                  precision={0}
                  showNumericInput
                  onChange={(v) => updateConfig('freqShiftHz', v)}
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Mathematical Relationship & Invariance Summary */}
      <div className="ml-panel rounded-2xl border p-4 sm:p-5 space-y-3.5">
        <div className="grid gap-3 lg:grid-cols-3">
          <div className="ml-plot rounded-xl border px-3 py-2.5">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">
              Governing Property
            </div>
            <div className="mt-1 overflow-x-auto">
              <MathFormula latex={meta.identityLatex} displayMode />
            </div>
          </div>
          <div className="ml-plot rounded-xl border px-3 py-2.5">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">
              Original Pair x(t) ↔ X(f)
            </div>
            <div className="mt-1 overflow-x-auto">
              <MathFormula latex={meta.originalLatex} displayMode />
            </div>
          </div>
          <div className="ml-plot rounded-xl border px-3 py-2.5">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-accent-text)]">
              Transformed Pair y(t) ↔ Y(f)
            </div>
            <div className="mt-1 overflow-x-auto">
              <MathFormula latex={meta.transformedLatex} displayMode />
            </div>
          </div>
        </div>

        <p className="text-sm leading-relaxed text-[var(--ml-text-body)]">
          {meta.explanation}
        </p>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5">
            <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
              What Changes
            </div>
            <p className="mt-1 text-xs sm:text-[13px] leading-relaxed text-[var(--ml-text-body)]">
              {meta.whatChanges}
            </p>
          </div>
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5">
            <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              What Remains Unchanged
            </div>
            <p className="mt-1 text-xs sm:text-[13px] leading-relaxed text-[var(--ml-text-body)]">
              {meta.whatStaysUnchanged}
            </p>
          </div>
        </div>
      </div>

      {/* Synchronized Dual-Domain Graphs (Side-by-Side on lg+, Stacked on Mobile) */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* 1. Time-Domain Graph */}
        <div className="ml-panel min-w-0 rounded-2xl border p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="ml-h3">Time Domain: Original x(t) vs Transformed y(t)</h4>
              <p className="text-xs text-[var(--ml-text-muted)]">
                {meta.usesSeparateTransTimeAxis
                  ? `Left axis: x(t) [${meta.timeUnitsLabel}] · Right axis: y(t) [${meta.transTimeUnitsLabel}]`
                  : `Shared vertical scale [${meta.timeUnitsLabel}]`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono">
              <span className="inline-flex items-center gap-1.5 text-[var(--ml-text-secondary)]">
                <span className="inline-block h-0.5 w-4 border-t-2 border-dashed" style={{ borderColor: origStroke }} />
                x(t)
              </span>
              <span className="inline-flex items-center gap-1.5 text-[var(--ml-text-primary)]">
                <span className="inline-block h-0.5 w-4" style={{ backgroundColor: transStroke }} />
                {meta.isTransTimeComplex ? 'Re{y(t)}' : 'y(t)'}
              </span>
              {meta.isTransTimeComplex && (
                <span className="inline-flex items-center gap-1.5 text-[var(--ml-text-primary)]">
                  <span className="inline-block h-0.5 w-4" style={{ backgroundColor: imagStroke }} />
                  Im{'{y(t)}'}
                </span>
              )}
            </div>
          </div>

          <svg
            viewBox={`0 0 ${gw} ${gh}`}
            onMouseMove={handleTimeHover}
            onMouseLeave={() => setHoverTimeMs(null)}
            className="h-56 sm:h-64 w-full cursor-crosshair rounded-xl border ml-plot"
            role="img"
            aria-label="Synchronized Time-Domain Graph comparing original x(t) and transformed y(t)"
          >
            {/* Grid lines */}
            {hasNegativeTimeValues
              ? [-1, -0.5, 0, 0.5, 1].map((frac) => {
                  const y = toOrigTY(frac * sharedTimeMax);
                  const val = frac * sharedTimeMax;
                  return (
                    <g key={frac}>
                      <line
                        x1={padL}
                        y1={y}
                        x2={gw - padR}
                        y2={y}
                        stroke={frac === 0 ? palette.axis : palette.grid}
                      />
                      <text
                        x={padL - 6}
                        y={y + 4}
                        textAnchor="end"
                        fill={origStroke}
                        fontSize="10.5"
                        fontFamily="IBM Plex Mono, monospace"
                      >
                        {val.toFixed(1)}
                      </text>
                      {meta.usesSeparateTransTimeAxis && (
                        <text
                          x={gw - padR + 6}
                          y={y + 4}
                          textAnchor="start"
                          fill={transStroke}
                          fontSize="10.5"
                          fontFamily="IBM Plex Mono, monospace"
                        >
                          {(frac * transTimeMax).toFixed(1)}
                        </text>
                      )}
                    </g>
                  );
                })
              : [0, 0.5, 1].map((frac) => {
                  const y = toOrigTY(frac * sharedTimeMax);
                  const val = frac * sharedTimeMax;
                  return (
                    <g key={frac}>
                      <line
                        x1={padL}
                        y1={y}
                        x2={gw - padR}
                        y2={y}
                        stroke={frac === 0 ? palette.axis : palette.grid}
                      />
                      <text
                        x={padL - 6}
                        y={y + 4}
                        textAnchor="end"
                        fill={origStroke}
                        fontSize="10.5"
                        fontFamily="IBM Plex Mono, monospace"
                      >
                        {val.toFixed(1)}
                      </text>
                    </g>
                  );
                })}

            {/* t = 0 axis */}
            <line
              x1={toTX(0)}
              y1={padT}
              x2={toTX(0)}
              y2={gh - padB}
              stroke={palette.axis}
              strokeDasharray="3 3"
            />

            {/* Time ticks */}
            {timeTicks.map((t, idx) => (
              <text
                key={`${t}-${idx}`}
                x={toTX(t)}
                y={gh - 10}
                textAnchor={idx === 0 ? 'start' : idx === 4 ? 'end' : 'middle'}
                fill={palette.tick}
                fontSize="10.5"
                fontFamily="IBM Plex Mono, monospace"
              >
                {t.toFixed(1)} ms
              </text>
            ))}

            {/* Axis unit tags */}
            <text x={padL - 6} y={padT - 7} textAnchor="end" fill={origStroke} fontSize="10" fontFamily="IBM Plex Mono, monospace">
              {meta.timeUnitsLabel}
            </text>
            {meta.usesSeparateTransTimeAxis && (
              <text x={gw - padR + 6} y={padT - 7} textAnchor="start" fill={transStroke} fontSize="10" fontFamily="IBM Plex Mono, monospace">
                {meta.transTimeUnitsLabel}
              </text>
            )}

            {/* Auxiliary linearity traces */}
            {aux1TimePath && (
              <path d={aux1TimePath} fill="none" stroke={aux1Stroke} strokeWidth="1.3" strokeOpacity="0.65" />
            )}
            {aux2TimePath && (
              <path d={aux2TimePath} fill="none" stroke={aux2Stroke} strokeWidth="1.3" strokeOpacity="0.65" />
            )}

            {/* Original signal x(t) */}
            <path
              d={origTimePath}
              fill="none"
              stroke={origStroke}
              strokeWidth="2"
              strokeDasharray="5 4"
            />

            {/* Transformed signal y(t) */}
            <path d={transTimePath} fill="none" stroke={transStroke} strokeWidth="2.3" />
            {transTimeImagPath && (
              <path d={transTimeImagPath} fill="none" stroke={imagStroke} strokeWidth="1.9" />
            )}

            {/* Distributional Dirac impulses for rectangular time differentiation */}
            {result.impulses.map((imp, idx) => {
              const xPos = toTX(imp.tMs);
              const yZero = toTransTY(0);
              const yTip = toTransTY(imp.weightV);
              const isUp = imp.weightV >= 0;
              const arrowPts = isUp
                ? `${xPos},${yTip} ${xPos - 5},${yTip + 8} ${xPos + 5},${yTip + 8}`
                : `${xPos},${yTip} ${xPos - 5},${yTip - 8} ${xPos + 5},${yTip - 8}`;
              return (
                <g key={`${imp.tMs}-${idx}`}>
                  <line
                    x1={xPos}
                    y1={yZero}
                    x2={xPos}
                    y2={yTip}
                    stroke={transStroke}
                    strokeWidth="2.8"
                  />
                  <polygon points={arrowPts} fill={transStroke} />
                  <text
                    x={xPos + (idx === 0 ? 6 : -6)}
                    y={isUp ? yTip + 14 : yTip - 8}
                    textAnchor={idx === 0 ? 'start' : 'end'}
                    fill={transStroke}
                    fontSize="10.5"
                    fontWeight="600"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {imp.label}
                  </text>
                </g>
              );
            })}

            {/* Hover crosshair */}
            {hoveredTimeSample && (
              <>
                <line
                  x1={toTX(hoveredTimeSample.tMs)}
                  y1={padT}
                  x2={toTX(hoveredTimeSample.tMs)}
                  y2={gh - padB}
                  stroke={hoverStroke}
                  strokeWidth="1.3"
                />
                <circle
                  cx={toTX(hoveredTimeSample.tMs)}
                  cy={toOrigTY(hoveredTimeSample.origReal)}
                  r="3.8"
                  fill={origStroke}
                />
                <circle
                  cx={toTX(hoveredTimeSample.tMs)}
                  cy={toTransTY(hoveredTimeSample.transReal)}
                  r="4"
                  fill={transStroke}
                />
              </>
            )}
          </svg>

          <div className="ml-metric-tile flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            {hoveredTimeSample ? (
              <>
                <span className="text-[var(--ml-text-muted)]">
                  t = {hoveredTimeSample.tMs.toFixed(2)} ms
                </span>
                <span style={{ color: origStroke }}>
                  x(t) = {hoveredTimeSample.origReal.toFixed(2)} {meta.timeUnitsLabel}
                </span>
                <span style={{ color: transStroke }}>
                  y(t) = {hoveredTimeSample.transReal.toFixed(2)}
                  {meta.isTransTimeComplex ? ` ${hoveredTimeSample.transImag >= 0 ? '+' : '−'} j${Math.abs(hoveredTimeSample.transImag).toFixed(2)}` : ''}{' '}
                  {meta.transTimeUnitsLabel}
                </span>
              </>
            ) : (
              <span className="text-[var(--ml-text-muted)]">
                Hover over the time-domain graph to inspect exact x(t) and y(t) samples.
              </span>
            )}
          </div>
        </div>

        {/* 2. Frequency-Domain Graph (Magnitude primary + Phase / Re-Im) */}
        <div className="ml-panel min-w-0 rounded-2xl border p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="ml-h3">
                Frequency Domain:{' '}
                {specView === 'mag-phase' ? 'Magnitude |X(f)| vs |Y(f)|' : 'Real & Imaginary Parts'}
              </h4>
              <p className="text-xs text-[var(--ml-text-muted)]">
                {meta.usesSeparateTransFreqAxis
                  ? `Left axis: |X(f)| [${meta.freqUnitsLabel}] · Right axis: |Y(f)| [${meta.transFreqUnitsLabel}]`
                  : `Units [${meta.freqUnitsLabel}]`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <div className="ml-segmented inline-flex rounded-lg p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setSpecView('mag-phase')}
                  className={`rounded-md px-2 py-1 font-semibold cursor-pointer ${
                    specView === 'mag-phase'
                      ? 'bg-[var(--ml-accent)] text-[#061217]'
                      : 'text-[var(--ml-text-secondary)]'
                  }`}
                >
                  Magnitude
                </button>
                <button
                  type="button"
                  onClick={() => setSpecView('re-im')}
                  className={`rounded-md px-2 py-1 font-semibold cursor-pointer ${
                    specView === 're-im'
                      ? 'bg-[var(--ml-accent)] text-[#061217]'
                      : 'text-[var(--ml-text-secondary)]'
                  }`}
                >
                  Re / Im
                </button>
              </div>
              <button
                type="button"
                aria-pressed={showPhaseStrip}
                onClick={() => setShowPhaseStrip((v) => !v)}
                className={`ml-chip cursor-pointer !py-1 text-[11px] font-mono ${
                  showPhaseStrip ? '!border-[var(--ml-accent)] !text-[var(--ml-accent-text)]' : ''
                }`}
              >
                {showPhaseStrip ? 'Phase: On' : 'Phase: Off'}
              </button>
            </div>
          </div>

          {/* Primary Magnitude or Re/Im Plot */}
          <svg
            viewBox={`0 0 ${gw} ${gh}`}
            onMouseMove={handleFreqHover}
            onMouseLeave={() => setHoverFreqHz(null)}
            className="h-56 sm:h-64 w-full cursor-crosshair rounded-xl border ml-plot"
            role="img"
            aria-label="Synchronized Frequency-Domain Spectrum comparing X(f) and Y(f)"
          >
            {specView === 'mag-phase'
              ? [0, 0.5, 1].map((frac) => {
                  const y = toOrigMagY(frac * sharedMagMax);
                  return (
                    <g key={frac}>
                      <line
                        x1={padL}
                        y1={y}
                        x2={gw - fPadR}
                        y2={y}
                        stroke={frac === 0 ? palette.axis : palette.grid}
                      />
                      <text
                        x={padL - 6}
                        y={y + 4}
                        textAnchor="end"
                        fill={origStroke}
                        fontSize="10.5"
                        fontFamily="IBM Plex Mono, monospace"
                      >
                        {formatFreqAxisValue(frac * sharedMagMax, meta.freqUnitsLabel)}
                      </text>
                      {meta.usesSeparateTransFreqAxis && (
                        <text
                          x={gw - fPadR + 6}
                          y={y + 4}
                          textAnchor="start"
                          fill={transStroke}
                          fontSize="10.5"
                          fontFamily="IBM Plex Mono, monospace"
                        >
                          {formatFreqAxisValue(frac * transMagMax, meta.transFreqUnitsLabel)}
                        </text>
                      )}
                    </g>
                  );
                })
              : [-1, 0, 1].map((frac) => {
                  const y = toOrigSignedFY(frac * sharedMagMax);
                  return (
                    <g key={frac}>
                      <line
                        x1={padL}
                        y1={y}
                        x2={gw - fPadR}
                        y2={y}
                        stroke={frac === 0 ? palette.axis : palette.grid}
                      />
                      <text
                        x={padL - 6}
                        y={y + 4}
                        textAnchor="end"
                        fill={origStroke}
                        fontSize="10.5"
                        fontFamily="IBM Plex Mono, monospace"
                      >
                        {formatFreqAxisValue(frac * sharedMagMax, meta.freqUnitsLabel)}
                      </text>
                      {meta.usesSeparateTransFreqAxis && (
                        <text
                          x={gw - fPadR + 6}
                          y={y + 4}
                          textAnchor="start"
                          fill={transStroke}
                          fontSize="10.5"
                          fontFamily="IBM Plex Mono, monospace"
                        >
                          {formatFreqAxisValue(frac * transMagMax, meta.transFreqUnitsLabel)}
                        </text>
                      )}
                    </g>
                  );
                })}

            {/* f = 0 line */}
            <line
              x1={toFX(0)}
              y1={padT}
              x2={toFX(0)}
              y2={gh - padB}
              stroke={palette.axis}
              strokeDasharray="3 3"
            />

            {/* Freq ticks */}
            {freqTicks.map((f, idx) => (
              <text
                key={`${f}-${idx}`}
                x={toFX(f)}
                y={gh - 10}
                textAnchor={idx === 0 ? 'start' : idx === 4 ? 'end' : 'middle'}
                fill={palette.tick}
                fontSize="10.5"
                fontFamily="IBM Plex Mono, monospace"
              >
                {f.toFixed(0)} Hz
              </text>
            ))}

            {/* Axis unit tags */}
            <text x={padL - 6} y={padT - 7} textAnchor="end" fill={origStroke} fontSize="10" fontFamily="IBM Plex Mono, monospace">
              {meta.freqUnitsLabel}
            </text>
            {meta.usesSeparateTransFreqAxis && (
              <text x={gw - fPadR + 6} y={padT - 7} textAnchor="start" fill={transStroke} fontSize="10" fontFamily="IBM Plex Mono, monospace">
                {meta.transFreqUnitsLabel}
              </text>
            )}

            {specView === 'mag-phase' ? (
              <>
                <path
                  d={origMagPath}
                  fill="none"
                  stroke={origStroke}
                  strokeWidth="2"
                  strokeDasharray="5 4"
                />
                <path d={transMagPath} fill="none" stroke={transStroke} strokeWidth="2.3" />
              </>
            ) : (
              <>
                <path
                  d={origRePath}
                  fill="none"
                  stroke={origStroke}
                  strokeWidth="1.8"
                  strokeDasharray="5 4"
                />
                <path d={transRePath} fill="none" stroke={transStroke} strokeWidth="2.2" />
                <path d={transImPath} fill="none" stroke={imagStroke} strokeWidth="1.9" />
              </>
            )}

            {hoveredFreqSample && (
              <>
                <line
                  x1={toFX(hoveredFreqSample.freqHz)}
                  y1={padT}
                  x2={toFX(hoveredFreqSample.freqHz)}
                  y2={gh - padB}
                  stroke={hoverStroke}
                  strokeWidth="1.3"
                />
                <circle
                  cx={toFX(hoveredFreqSample.freqHz)}
                  cy={
                    specView === 'mag-phase'
                      ? toOrigMagY(hoveredFreqSample.origMag)
                      : toOrigSignedFY(hoveredFreqSample.origReal)
                  }
                  r="3.8"
                  fill={origStroke}
                />
                <circle
                  cx={toFX(hoveredFreqSample.freqHz)}
                  cy={
                    specView === 'mag-phase'
                      ? toTransMagY(hoveredFreqSample.transMag)
                      : toTransSignedFY(hoveredFreqSample.transReal)
                  }
                  r="4"
                  fill={transStroke}
                />
              </>
            )}
          </svg>

          {/* Compact Inspectable Phase Spectrum Strip */}
          {showPhaseStrip && (
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[var(--ml-text-muted)]">
                <span>Phase Spectrum ∠X(f) (dashed/dots) vs ∠Y(f) (teal) [°]</span>
                <span>Null-masked</span>
              </div>
              <svg
                viewBox={`0 0 ${gw} ${phH}`}
                onMouseMove={handleFreqHover}
                onMouseLeave={() => setHoverFreqHz(null)}
                className="h-28 w-full cursor-crosshair rounded-xl border ml-plot"
                role="img"
                aria-label="Phase spectrum comparing original and transformed phase in degrees"
              >
                {[-180, 0, 180].map((deg) => (
                  <g key={deg}>
                    <line
                      x1={padL}
                      y1={toPhaseY(deg)}
                      x2={gw - fPadR}
                      y2={toPhaseY(deg)}
                      stroke={deg === 0 ? palette.axis : palette.grid}
                    />
                    <text
                      x={padL - 6}
                      y={toPhaseY(deg) + 3.5}
                      textAnchor="end"
                      fill={palette.tick}
                      fontSize="9.5"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {deg}°
                    </text>
                  </g>
                ))}
                <line
                  x1={toFX(0)}
                  y1={phPadT}
                  x2={toFX(0)}
                  y2={phH - phPadB}
                  stroke={palette.axis}
                  strokeDasharray="3 3"
                />
                {result.spectrum.map((pt, idx) =>
                  idx % 2 === 0 ? (
                    <g key={pt.freqHz}>
                      {pt.origPhaseDeg !== null && (
                        <circle
                          cx={toFX(pt.freqHz)}
                          cy={toPhaseY(pt.origPhaseDeg)}
                          r="1.4"
                          fill={origStroke}
                          opacity="0.7"
                        />
                      )}
                      {pt.transPhaseDeg !== null && (
                        <circle
                          cx={toFX(pt.freqHz)}
                          cy={toPhaseY(pt.transPhaseDeg)}
                          r="1.8"
                          fill={transStroke}
                        />
                      )}
                    </g>
                  ) : null
                )}
                {hoveredFreqSample && (
                  <>
                    <line
                      x1={toFX(hoveredFreqSample.freqHz)}
                      y1={phPadT}
                      x2={toFX(hoveredFreqSample.freqHz)}
                      y2={phH - phPadB}
                      stroke={hoverStroke}
                      strokeWidth="1.3"
                    />
                    {hoveredFreqSample.transPhaseDeg !== null && (
                      <circle
                        cx={toFX(hoveredFreqSample.freqHz)}
                        cy={toPhaseY(hoveredFreqSample.transPhaseDeg)}
                        r="3.8"
                        fill={hoverStroke}
                      />
                    )}
                  </>
                )}
              </svg>
            </div>
          )}

          {/* Hover & Legend Readout */}
          <div className="ml-metric-tile flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            {hoveredFreqSample ? (
              <>
                <span className="text-[var(--ml-text-muted)]">
                  f = {hoveredFreqSample.freqHz.toFixed(0)} Hz
                </span>
                <span style={{ color: origStroke }}>
                  |X| = {formatFreqAxisValue(hoveredFreqSample.origMag, meta.freqUnitsLabel)} {meta.freqUnitsLabel} (
                  {hoveredFreqSample.origPhaseDeg !== null ? `${hoveredFreqSample.origPhaseDeg.toFixed(0)}°` : 'Null'})
                </span>
                <span style={{ color: transStroke }}>
                  |Y| = {formatFreqAxisValue(hoveredFreqSample.transMag, meta.transFreqUnitsLabel)} {meta.transFreqUnitsLabel} (
                  {hoveredFreqSample.transPhaseDeg !== null ? `${hoveredFreqSample.transPhaseDeg.toFixed(0)}°` : 'Null'})
                </span>
              </>
            ) : (
              <span className="text-[var(--ml-text-muted)]">
                Hover over the spectrum or phase strip to read synchronized |X(f)|, |Y(f)|, ∠X(f), and ∠Y(f).
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Live Energy & Peak Summary */}
      <div className="ml-card grid grid-cols-2 gap-3 rounded-2xl border p-4 sm:grid-cols-4">
        <div className="ml-metric-tile min-w-0">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">
            Original Peak |X|max
          </div>
          <div className="mt-1 font-mono text-sm font-bold tabular-nums" style={{ color: origStroke }}>
            {formatFreqAxisValue(result.origPeakMag, meta.freqUnitsLabel)} {meta.freqUnitsLabel}
          </div>
        </div>
        <div className="ml-metric-tile min-w-0">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">
            Transformed Peak |Y|max
          </div>
          <div className="mt-1 font-mono text-sm font-bold tabular-nums" style={{ color: transStroke }}>
            {formatFreqAxisValue(result.transPeakMag, meta.transFreqUnitsLabel)} {meta.transFreqUnitsLabel}
          </div>
        </div>
        <div className="ml-metric-tile min-w-0">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">
            Original Energy Eₓ
          </div>
          <div className="mt-1 font-mono text-sm font-bold text-[var(--ml-text-primary)] tabular-nums">
            {formatEnergy(result.origEnergyJ)}
          </div>
        </div>
        <div className="ml-metric-tile min-w-0">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">
            Transformed Energy Eᵧ
          </div>
          <div className="mt-1 font-mono text-sm font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
            {formatEnergy(result.transEnergyJ)}
          </div>
        </div>
      </div>
    </div>
  );
}
