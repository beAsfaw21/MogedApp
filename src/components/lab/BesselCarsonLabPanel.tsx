import { useEffect, useMemo, useState } from 'react';
import { useChartTheme, type ChartPalette } from '../../context/ThemeContext';
import { useSimulationPlayback } from '../../hooks/useSimulationPlayback';
import {
  BETA_SWEEP_PRESETS,
  createDefaultBesselCarsonConfig,
  runBesselCarsonLab,
  type BesselCarsonConfig,
  type BesselCouplingMode,
  type BesselSpectralLine,
  type SchemeBesselSummary,
} from '../../simulation-engine/besselCarsonLab';
import { prefersReducedMotion } from '../../utils/motion';
import { computeBesselPartialTimeWave } from '../../simulation-engine/dynamicVisualization';
import { MathFormula } from '../ui/MathFormula';
import { ParameterSlider } from '../ui/ParameterSlider';
import { SimulationPlaybackBar } from './SimulationPlaybackBar';

function formatFreqHz(hz: number): string {
  if (Math.abs(hz) >= 1000) {
    const khz = hz / 1000;
    return `${Number.isInteger(khz) ? khz.toFixed(0) : khz.toFixed(1)} kHz`;
  }
  return `${hz.toFixed(0)} Hz`;
}

interface BesselStemChartProps {
  summary: SchemeBesselSummary;
  accentColor: string;
  accentSoft: string;
  carrierColor: string;
  sharedMaxOffsetHz: number;
  carrierAmpV: number;
  palette: ChartPalette;
  activeOrderCap?: number | null;
}

function BesselStemChart({
  summary,
  accentColor,
  accentSoft,
  carrierColor,
  sharedMaxOffsetHz,
  carrierAmpV,
  palette,
  activeOrderCap = null,
}: BesselStemChartProps) {
  const [hoveredLine, setHoveredLine] = useState<BesselSpectralLine | null>(null);
  const isLight = palette.mode === 'light';

  const width = 560;
  const height = 264;
  const padL = 54;
  const padR = 16;
  const padT = 28;
  const padB = 36;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const fc = summary.carrierFreqHz;
  const spanHalf = Math.max(sharedMaxOffsetHz, summary.messageFreqHz * 4);
  const fMin = fc - spanHalf;
  const fMax = fc + spanHalf;

  const toX = (f: number) => padL + ((f - fMin) / Math.max(1, fMax - fMin)) * plotW;
  const yScaleMax = Math.max(carrierAmpV, 0.5);
  const toY = (amp: number) => padT + plotH - (Math.min(yScaleMax, Math.max(0, amp)) / yScaleMax) * plotH;

  const carsonLeft = Math.max(fMin, fc - summary.carsonBandwidthHz / 2);
  const carsonRight = Math.min(fMax, fc + summary.carsonBandwidthHz / 2);
  const selLeft = Math.max(fMin, fc - summary.selectedBandwidthHz / 2);
  const selRight = Math.min(fMax, fc + summary.selectedBandwidthHz / 2);

  const visibleLines = useMemo(
    () => summary.components.filter((c) => c.freqHz >= fMin - 1 && c.freqHz <= fMax + 1),
    [summary.components, fMin, fMax]
  );

  return (
    <div className="min-w-0 rounded-2xl border ml-panel p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h4 className="ml-h3">{summary.label}</h4>
          <p className="mt-0.5 font-mono text-xs sm:text-[13px] text-[var(--ml-text-muted)] tabular-nums">
            {summary.scheme === 'fm' ? 'β_FM' : 'β_PM = Δφ'} = {summary.modIndex.toFixed(2)} · Δf ={' '}
            {formatFreqHz(summary.peakFreqDeviationHz)} · Carson BT = {formatFreqHz(summary.carsonBandwidthHz)} (
            {summary.carsonPowerPct.toFixed(2)}% power)
          </p>
        </div>
        {summary.isCarrierNull && (
          <span className="rounded-lg border border-amber-500/40 bg-amber-50 px-2.5 py-1 font-mono text-xs font-medium text-amber-800 dark:border-amber-500/50 dark:bg-amber-500/10 dark:text-amber-300">
            Carrier Null (J₀ ≈ 0)
          </span>
        )}
      </div>

      <div className="relative mt-3">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-52 sm:h-72 w-full rounded-xl border ml-plot"
          role="img"
          aria-label={`${summary.label} Bessel spectrum`}
        >
          {/* Amplitude grid lines */}
          {[0, 0.25, 0.5, 0.75, 1.0].map((frac) => {
            const val = frac * yScaleMax;
            const y = toY(val);
            return (
              <g key={frac}>
                <line
                  x1={padL}
                  y1={y}
                  x2={width - padR}
                  y2={y}
                  stroke={palette.grid}
                />
                <text
                  x={padL - 6}
                  y={y + 4}
                  textAnchor="end"
                  fill={palette.tick}
                  fontSize="12"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {val.toFixed(2)}
                </text>
              </g>
            );
          })}

          {/* Carson Bandwidth Shaded Region */}
          <rect
            x={toX(carsonLeft)}
            y={padT}
            width={Math.max(2, toX(carsonRight) - toX(carsonLeft))}
            height={plotH}
            fill={isLight ? 'rgba(217, 119, 6, 0.08)' : 'rgba(245, 158, 11, 0.08)'}
            stroke={isLight ? 'rgba(217, 119, 6, 0.55)' : 'rgba(245, 158, 11, 0.45)'}
            strokeDasharray="4 3"
          />

          {/* Selected Specified Bandwidth Bracket */}
          {summary.selectedBandwidthHz > 0 && (
            <rect
              x={toX(selLeft)}
              y={padT + 2}
              width={Math.max(2, toX(selRight) - toX(selLeft))}
              height={plotH - 2}
              fill={isLight ? 'rgba(5, 150, 105, 0.08)' : 'rgba(16, 185, 129, 0.08)'}
              stroke={palette.traceMessage}
              strokeWidth="1.5"
            />
          )}

          {/* Legend inside SVG top */}
          <text x={padL + 6} y={16} fill={isLight ? '#b45309' : '#fbbf24'} fontSize="11.5" fontFamily="IBM Plex Mono, monospace">
            --- Carson BT: {formatFreqHz(summary.carsonBandwidthHz)}
          </text>
          <text x={width - padR - 4} y={16} textAnchor="end" fill={palette.traceMessage} fontSize="11.5" fontFamily="IBM Plex Mono, monospace">
            [Selected B_spec: {formatFreqHz(summary.selectedBandwidthHz)}]
          </text>

          {/* Center Carrier Reference */}
          <line
            x1={toX(fc)}
            y1={padT}
            x2={toX(fc)}
            y2={padT + plotH}
            stroke={palette.axis}
            strokeDasharray="2 3"
          />

          {/* Spectral Stems */}
          {visibleLines.map((line) => {
            const x = toX(line.freqHz);
            const y0 = toY(0);
            const y1 = toY(line.amplitudeV);
            const absOrder = Math.abs(line.order);
            const isIncluded = activeOrderCap === null || absOrder <= activeOrderCap;
            const isActiveFront = activeOrderCap !== null && absOrder === activeOrderCap;
            const isCarrier = line.order === 0;
            const strokeColor = isActiveFront
              ? palette.traceDemod
              : isCarrier
                ? carrierColor
                : line.isSignificant
                  ? accentColor
                  : isLight
                    ? 'rgba(100, 116, 139, 0.45)'
                    : 'rgba(148,163,184,0.35)';

            return (
              <g
                key={line.order}
                opacity={isIncluded ? 1 : 0.2}
                onMouseEnter={() => setHoveredLine(line)}
                onMouseLeave={() => setHoveredLine(null)}
                className="cursor-pointer"
              >
                {/* Invisible wider hit target */}
                <line x1={x} y1={padT} x2={x} y2={y0} stroke="transparent" strokeWidth="10" />
                <line
                  x1={x}
                  y1={y0}
                  x2={x}
                  y2={y1}
                  stroke={strokeColor}
                  strokeWidth={isActiveFront ? 3 : isCarrier ? 2.6 : line.isSignificant ? 2.1 : 1.2}
                />
                <circle
                  cx={x}
                  cy={y1}
                  r={isActiveFront ? 4.4 : isCarrier ? 3.8 : line.isSignificant ? 3 : 2}
                  fill={line.insideSelectedBw || isActiveFront ? strokeColor : palette.plotBg}
                  stroke={strokeColor}
                  strokeWidth="1.5"
                />
                {/* Label carrier & prominent peaks */}
                {(isCarrier || (Math.abs(line.order) <= 3 && line.amplitudeV > 0.08 * yScaleMax)) && (
                  <text
                    x={x}
                    y={Math.max(padT + 12, y1 - 7)}
                    textAnchor="middle"
                    fill={isCarrier ? carrierColor : accentSoft}
                    fontSize="11"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {isCarrier ? 'J₀' : `${line.order > 0 ? '+' : ''}${line.order}`}
                  </text>
                )}
              </g>
            );
          })}

          {/* Frequency Axis Labels */}
          <text x={padL} y={height - 10} textAnchor="start" fill={palette.tick} fontSize="12" fontFamily="IBM Plex Mono, monospace">
            {formatFreqHz(fMin)}
          </text>
          <text x={toX(fc)} y={height - 10} textAnchor="middle" fill={palette.textSecondary} fontSize="12" fontFamily="IBM Plex Mono, monospace">
            fc = {formatFreqHz(fc)}
          </text>
          <text x={width - padR} y={height - 10} textAnchor="end" fill={palette.tick} fontSize="12" fontFamily="IBM Plex Mono, monospace">
            {formatFreqHz(fMax)}
          </text>
        </svg>

        {hoveredLine && (
          <div className="ml-card pointer-events-none absolute top-8 right-3 max-w-[calc(100%-1.5rem)] rounded-xl border px-3.5 py-2.5 font-mono text-xs sm:text-[13px] text-[var(--ml-text-body)] shadow-lg">
            <div className="font-semibold text-[var(--ml-text-primary)]">
              n = {hoveredLine.order > 0 ? `+${hoveredLine.order}` : hoveredLine.order} ({formatFreqHz(hoveredLine.freqHz)})
            </div>
            <div className="text-[var(--ml-accent-text)] tabular-nums">
              Jn(β) = {hoveredLine.besselJn.toFixed(4)} · |Ac·Jn| = {hoveredLine.amplitudeV.toFixed(3)} V
            </div>
            <div className="text-[var(--ml-text-secondary)] tabular-nums">
              Line power: {hoveredLine.powerW.toFixed(4)} W ({hoveredLine.powerPct.toFixed(2)}%)
            </div>
            <div className="text-[var(--ml-text-muted)]">
              {hoveredLine.insideSelectedBw ? 'Inside B_spec' : 'Outside B_spec'} ·{' '}
              {hoveredLine.insideCarsonBw ? 'Inside Carson BT' : 'Outside Carson BT'}
            </div>
          </div>
        )}
      </div>

      {/* Quick Power Readout Under Plot */}
      <div className="mt-3 grid grid-cols-2 gap-2.5 xl:grid-cols-4">
        <div className="ml-metric-tile !bg-[var(--ml-bg-surface)]">
          <div className="truncate font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Total Power</div>
          <div className="mt-0.5 truncate font-mono text-sm sm:text-base font-bold text-[var(--ml-text-primary)] tabular-nums">
            {summary.totalPowerW.toFixed(3)} W
          </div>
        </div>
        <div className="ml-metric-tile !bg-[var(--ml-bg-surface)]">
          <div className="truncate font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Inside B_spec</div>
          <div className="mt-0.5 truncate font-mono text-sm sm:text-base font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
            {summary.powerInsideW.toFixed(3)} W ({summary.powerInsidePct.toFixed(1)}%)
          </div>
        </div>
        <div className="ml-metric-tile !bg-[var(--ml-bg-surface)]">
          <div className="truncate font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Outside B_spec</div>
          <div className="mt-0.5 truncate font-mono text-sm sm:text-base font-bold text-rose-700 dark:text-rose-300 tabular-nums">
            {summary.powerOutsideW.toFixed(3)} W ({(100 - summary.powerInsidePct).toFixed(1)}%)
          </div>
        </div>
        <div className="ml-metric-tile !bg-[var(--ml-bg-surface)]">
          <div className="truncate font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Sidebands</div>
          <div className="mt-0.5 truncate font-mono text-sm sm:text-base font-bold text-[var(--ml-accent-text)] tabular-nums">
            ±{summary.significantMaxOrder} ({summary.significantTotalLines} lines)
          </div>
        </div>
      </div>
    </div>
  );
}

export interface BesselCarsonLabPanelProps {
  compactMobileMode?: boolean;
}

export function BesselCarsonLabPanel({
  compactMobileMode = false,
}: BesselCarsonLabPanelProps = {}) {
  const palette = useChartTheme();
  const isLight = palette.mode === 'light';
  const [cfg, setCfg] = useState<BesselCarsonConfig>(() => createDefaultBesselCarsonConfig());
  const [viewMode, setViewMode] = useState<'compare' | 'fm' | 'pm'>('compare');
  const [showTableOrderCap, setShowTableOrderCap] = useState<number>(12);
  const [mobileSlidersOpen, setMobileSlidersOpen] = useState<boolean>(false);
  const [mobileContributionsOpen, setMobileContributionsOpen] = useState<boolean>(false);

  const result = useMemo(() => runBesselCarsonLab(cfg), [cfg]);

  const maxBuildupOrder = Math.max(
    4,
    result.fm.significantMaxOrder + 2,
    result.pm.significantMaxOrder + 2
  );
  const initialSidebandStep = useMemo(
    () => (prefersReducedMotion() ? maxBuildupOrder : 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const playback = useSimulationPlayback({
    totalSteps: maxBuildupOrder + 1,
    stepsPerSecond: 1.5,
    defaultMode: 'dynamic',
    wrap: false,
    initialStep: initialSidebandStep,
    fpsCap: 15,
  });

  useEffect(() => {
    if (!playback.isPlaying && playback.cursorIndex > maxBuildupOrder) {
      playback.setCursorIndex(maxBuildupOrder);
    }
  }, [maxBuildupOrder, playback.isPlaying, playback.cursorIndex, playback.setCursorIndex]);

  const isDynamic = playback.mode === 'dynamic';
  const activeOrderCap = isDynamic ? Math.min(maxBuildupOrder, playback.cursorIndex) : null;
  const activeRow =
    activeOrderCap !== null
      ? result.fm.pairRows[Math.min(activeOrderCap, result.fm.pairRows.length - 1)]
      : null;
  const activeTimeSummary = viewMode === 'pm' ? result.pm : result.fm;
  const besselTimeRecon = useMemo(
    () =>
      computeBesselPartialTimeWave(
        activeTimeSummary,
        activeOrderCap ?? activeTimeSummary.significantMaxOrder + 2,
        cfg.carrierAmpV,
        300
      ),
    [activeTimeSummary, activeOrderCap, cfg.carrierAmpV]
  );

  const sharedMaxOffsetHz = useMemo(() => {
    const fmNeed = Math.max(
      result.fm.carsonBandwidthHz / 2,
      result.fm.significantBandwidthHz / 2,
      cfg.specifiedBandwidthHz / 2
    );
    const pmNeed = Math.max(
      result.pm.carsonBandwidthHz / 2,
      result.pm.significantBandwidthHz / 2,
      cfg.specifiedBandwidthHz / 2
    );
    return Math.max(fmNeed, pmNeed, cfg.messageFreqHz * 4) * 1.15;
  }, [result, cfg.specifiedBandwidthHz, cfg.messageFreqHz]);

  const maxBandwidthControlHz = Math.max(
    100000,
    Math.ceil((Math.max(result.fm.carsonBandwidthHz, result.pm.carsonBandwidthHz) * 1.6) / 10000) * 10000
  );

  const handleBetaSelect = (newBeta: number) => {
    setCfg((prev) => ({
      ...prev,
      beta: newBeta,
      pmDeltaPhiRad: prev.couplingMode === 'independent' ? prev.pmDeltaPhiRad : newBeta,
    }));
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* 1. Modulation-Index Sweep & Mode Controls */}
      <div className="ml-card rounded-2xl border p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {!compactMobileMode && (
            <div className="min-w-0">
              <h3 className="ml-h3">
                Modulation-Index Sweep (β) &amp; Bandwidth Power Explorer
              </h3>
              <p className="mt-1 hidden text-sm text-[var(--ml-text-muted)] sm:block">
                Select preset β values or sweep continuously to observe Jn(β) sideband growth, carrier nulls, Carson’s Rule, and power capture inside your chosen bandwidth.
              </p>
            </div>
          )}

          <div className="ml-segmented max-w-full flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap">
            <button
              type="button"
              aria-pressed={viewMode === 'compare'}
              onClick={() => setViewMode('compare')}
              data-active={viewMode === 'compare'}
              className={`ml-segmented-tab shrink-0 ${compactMobileMode ? '!min-h-[44px]' : ''}`}
            >
              Side-by-Side (FM &amp; PM)
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'fm'}
              onClick={() => setViewMode('fm')}
              data-active={viewMode === 'fm'}
              className={`ml-segmented-tab shrink-0 ${compactMobileMode ? '!min-h-[44px]' : ''}`}
            >
              FM Only
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'pm'}
              onClick={() => setViewMode('pm')}
              data-active={viewMode === 'pm'}
              className={`ml-segmented-tab shrink-0 ${compactMobileMode ? '!min-h-[44px]' : ''} ${
                viewMode === 'pm' ? '!text-[var(--ml-indigo-text)]' : ''
              }`}
            >
              PM Only
            </button>
          </div>
        </div>

        {/* Quick Preset Modulation Index Buttons */}
        <div className="flex max-w-full flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 sm:flex-wrap sm:pb-0">
          <span className="shrink-0 text-xs sm:text-sm font-medium text-[var(--ml-text-body)] mr-1">β Presets:</span>
          {BETA_SWEEP_PRESETS.map((preset) => {
            const isSelected = Math.abs(cfg.beta - preset) < 0.02;
            const isNull = preset === 2.405;
            return (
              <button
                key={preset}
                type="button"
                aria-pressed={isSelected}
                onClick={() => handleBetaSelect(preset)}
                data-active={isSelected}
                className={`ml-chip shrink-0 font-mono text-xs sm:text-[13px] ${compactMobileMode ? '!min-h-[44px]' : ''} ${
                  !isSelected && isNull
                    ? '!border-amber-500/50 !bg-amber-50 !text-amber-800 hover:!border-amber-600 dark:!border-amber-500/40 dark:!bg-amber-500/10 dark:!text-amber-300 dark:hover:!border-amber-400'
                    : ''
                }`}
              >
                β = {preset}
                {isNull ? ' (J₀=0)' : ''}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() =>
              setCfg((prev) => ({
                ...prev,
                beta: 5.0,
                pmDeltaPhiRad: 5.0,
                messageFreqHz: 15000,
                referenceFmHz: 15000,
                specifiedBandwidthHz: 180000,
              }))
            }
            className={`ml-chip shrink-0 text-xs sm:text-[13px] ${compactMobileMode ? '!min-h-[44px]' : ''}`}
          >
            VHF Broadcast FM (fm = 15 kHz, β = 5)
          </button>
        </div>

        {compactMobileMode ? (
          <>
            {/* Primary Beginner Sliders Immediately Visible */}
            <div className="space-y-3">
              <ParameterSlider
                label={
                  cfg.couplingMode === 'fixed-sensitivity'
                    ? 'Reference β at fm,ref'
                    : 'Modulation Index (β)'
                }
                value={cfg.beta}
                min={0.2}
                max={12.0}
                step={0.05}
                defaultValue={2.0}
                precision={2}
                hint={`Higher β spreads carrier power into more sidebands (J₀(β) = ${result.fm.pairRows[0]?.besselJn.toFixed(3) ?? '0'}).`}
                onChange={handleBetaSelect}
              />

              <ParameterSlider
                label="Filter Bandwidth (B_spec)"
                value={cfg.specifiedBandwidthHz}
                min={0}
                max={maxBandwidthControlHz}
                step={1000}
                defaultValue={30000}
                unit="Hz"
                precision={0}
                hint={`Passes sidebands up to order |n| ≤ ${result.fm.selectedMaxOrder} around fc.`}
                onChange={(v) => setCfg((prev) => ({ ...prev, specifiedBandwidthHz: v }))}
              />
            </div>

            {mobileSlidersOpen && (
              <div className="space-y-3 pt-1">
                <ParameterSlider
                  label="Message Frequency (fm)"
                  value={cfg.messageFreqHz}
                  min={1000}
                  max={20000}
                  step={500}
                  defaultValue={5000}
                  unit="Hz"
                  precision={0}
                  hint={`Sideband spacing = ${formatFreqHz(cfg.messageFreqHz)}`}
                  onChange={(v) => setCfg((prev) => ({ ...prev, messageFreqHz: v }))}
                />

                <ParameterSlider
                  label="Carrier Frequency (fc)"
                  value={cfg.carrierFreqHz}
                  min={100000}
                  max={500000}
                  step={10000}
                  defaultValue={200000}
                  unit="Hz"
                  precision={0}
                  onChange={(v) => setCfg((prev) => ({ ...prev, carrierFreqHz: v }))}
                />

                <ParameterSlider
                  label="Carrier Amplitude (Ac)"
                  value={cfg.carrierAmpV}
                  min={0.5}
                  max={5.0}
                  step={0.25}
                  defaultValue={1.0}
                  unit="V"
                  precision={2}
                  hint={`Total power P = ${result.fm.totalPowerW.toFixed(3)} W`}
                  onChange={(v) => setCfg((prev) => ({ ...prev, carrierAmpV: v }))}
                />

                <div className="ml-panel rounded-xl border p-3.5">
                  <label htmlFor="bessel-coupling-select-mobile" className="block text-sm font-medium text-[var(--ml-text-secondary)]">
                    FM vs. PM Parameter Coupling
                  </label>
                  <select
                    id="bessel-coupling-select-mobile"
                    value={cfg.couplingMode}
                    onChange={(e) => {
                      const mode = e.target.value as BesselCouplingMode;
                      setCfg((prev) => ({
                        ...prev,
                        couplingMode: mode,
                        referenceFmHz: prev.messageFreqHz,
                        pmDeltaPhiRad: mode === 'synchronized' ? prev.beta : prev.pmDeltaPhiRad,
                      }));
                    }}
                    className="ml-select mt-2 w-full"
                  >
                    <option value="synchronized" className="bg-white text-[#17243a] dark:bg-[#1c222b] dark:text-slate-100">Synchronized (β_FM = β_PM = Δφ)</option>
                    <option value="fixed-sensitivity" className="bg-white text-[#17243a] dark:bg-[#1c222b] dark:text-slate-100">Fixed kf, kp (observe fm scaling)</option>
                    <option value="independent" className="bg-white text-[#17243a] dark:bg-[#1c222b] dark:text-slate-100">Independent PM Δφ</option>
                  </select>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileSlidersOpen((v) => !v)}
              aria-expanded={mobileSlidersOpen}
              className="ml-btn-secondary w-full !justify-between !text-xs"
            >
              <span>Advanced settings (fm, fc, Ac, Coupling)</span>
              <span className="font-mono text-[var(--ml-accent-text)]">{mobileSlidersOpen ? 'Hide' : 'Show'}</span>
            </button>
          </>
        ) : (
          <>
            {/* Mobile Toggle for Full Parameter Sliders */}
            <button
              type="button"
              onClick={() => setMobileSlidersOpen((v) => !v)}
              aria-expanded={mobileSlidersOpen}
              className="ml-btn-secondary w-full !justify-between text-left text-[var(--ml-accent-text)] md:hidden"
            >
              <span className="truncate">
                Adjust Parameters (β={cfg.beta.toFixed(2)}, fm={formatFreqHz(cfg.messageFreqHz)}, B_spec={formatFreqHz(cfg.specifiedBandwidthHz)})
              </span>
              <span className="shrink-0 font-mono text-xs text-[var(--ml-text-muted)]">
                {mobileSlidersOpen ? 'Hide' : 'Tune'}
              </span>
            </button>

            {/* Sliders Grid */}
            <div className={`${mobileSlidersOpen ? 'grid' : 'hidden'} gap-4 sm:grid-cols-2 lg:grid-cols-3 md:grid`}>
              <ParameterSlider
                label={
                  cfg.couplingMode === 'fixed-sensitivity'
                    ? 'Reference β at fm,ref'
                    : 'FM Modulation Index (β_FM)'
                }
                value={cfg.beta}
                min={0.2}
                max={12.0}
                step={0.05}
                defaultValue={2.0}
                precision={2}
                showNumericInput
                hint={`J₀(β) = ${result.fm.pairRows[0]?.besselJn.toFixed(4) ?? '0'}`}
                onChange={handleBetaSelect}
              />

              <ParameterSlider
                label="Message Frequency (fm)"
                value={cfg.messageFreqHz}
                min={1000}
                max={20000}
                step={500}
                defaultValue={5000}
                unit="Hz"
                precision={0}
                showNumericInput
                hint={`Sideband spacing = ${formatFreqHz(cfg.messageFreqHz)}`}
                onChange={(v) => setCfg((prev) => ({ ...prev, messageFreqHz: v }))}
              />

              <ParameterSlider
                label="Specified Filter Bandwidth (B_spec)"
                value={cfg.specifiedBandwidthHz}
                min={0}
                max={maxBandwidthControlHz}
                step={1000}
                defaultValue={30000}
                unit="Hz"
                precision={0}
                showNumericInput
                hint={`Includes |n| ≤ ${result.fm.selectedMaxOrder} around fc`}
                onChange={(v) => setCfg((prev) => ({ ...prev, specifiedBandwidthHz: v }))}
              />

              <ParameterSlider
                label="Carrier Frequency (fc)"
                value={cfg.carrierFreqHz}
                min={100000}
                max={500000}
                step={10000}
                defaultValue={200000}
                unit="Hz"
                precision={0}
                onChange={(v) => setCfg((prev) => ({ ...prev, carrierFreqHz: v }))}
              />

              <ParameterSlider
                label="Carrier Amplitude (Ac)"
                value={cfg.carrierAmpV}
                min={0.5}
                max={5.0}
                step={0.25}
                defaultValue={1.0}
                unit="V"
                precision={2}
                hint={`Total power P = Ac²/(2R) = ${result.fm.totalPowerW.toFixed(3)} W (R = 1 Ω)`}
                onChange={(v) => setCfg((prev) => ({ ...prev, carrierAmpV: v }))}
              />

              <div className="ml-panel rounded-xl border p-4 flex flex-col justify-between">
                <div>
                  <label htmlFor="bessel-coupling-select" className="block text-[15px] font-medium text-[var(--ml-text-secondary)]">
                    FM vs. PM Parameter Coupling
                  </label>
                  <select
                    id="bessel-coupling-select"
                    value={cfg.couplingMode}
                    onChange={(e) => {
                      const mode = e.target.value as BesselCouplingMode;
                      setCfg((prev) => ({
                        ...prev,
                        couplingMode: mode,
                        referenceFmHz: prev.messageFreqHz,
                        pmDeltaPhiRad: mode === 'synchronized' ? prev.beta : prev.pmDeltaPhiRad,
                      }));
                    }}
                    className="ml-select mt-2 w-full"
                  >
                    <option value="synchronized" className="bg-white text-[#17243a] dark:bg-[#1c222b] dark:text-slate-100">Synchronized (β_FM = β_PM = Δφ)</option>
                    <option value="fixed-sensitivity" className="bg-white text-[#17243a] dark:bg-[#1c222b] dark:text-slate-100">Fixed kf, kp (observe fm scaling)</option>
                    <option value="independent" className="bg-white text-[#17243a] dark:bg-[#1c222b] dark:text-slate-100">Independent PM Δφ</option>
                  </select>
                </div>
                {cfg.couplingMode === 'independent' ? (
                  <div className="mt-3">
                    <div className="flex justify-between text-xs sm:text-sm">
                      <label htmlFor="bessel-pm-delta-phi" className="text-[var(--ml-indigo-text)]">
                        PM Δφ (rad)
                      </label>
                      <span className="font-mono text-[var(--ml-indigo-text)]">{cfg.pmDeltaPhiRad.toFixed(2)}</span>
                    </div>
                    <input
                      id="bessel-pm-delta-phi"
                      type="range"
                      min={0.2}
                      max={12}
                      step={0.05}
                      value={cfg.pmDeltaPhiRad}
                      onChange={(e) => setCfg((prev) => ({ ...prev, pmDeltaPhiRad: Number(e.target.value) }))}
                      className="moged-slider mt-1.5 w-full"
                    />
                  </div>
                ) : (
                  <p className="mt-2.5 text-[13px] leading-relaxed text-[var(--ml-text-muted)]">
                    {cfg.couplingMode === 'synchronized'
                      ? 'FM and PM share identical β and fm for direct spectral comparison.'
                      : `Anchored at fm,ref = ${formatFreqHz(cfg.referenceFmHz)}: changing fm scales β_FM inversely while Δφ_PM stays fixed.`}
                  </p>
                )}
              </div>
            </div>
          </>
        )}

        {/* Quick Specified-Bandwidth Snap Buttons */}
        <div className="flex max-w-full flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar border-t border-[var(--ml-border)] pt-3 pb-0.5 sm:flex-wrap sm:pb-0">
          <span className="shrink-0 text-xs sm:text-sm font-medium text-[var(--ml-text-muted)]">Quick-Set B_spec:</span>
          <button
            type="button"
            onClick={() =>
              setCfg((prev) => ({ ...prev, specifiedBandwidthHz: Math.round(result.fm.carsonBandwidthHz) }))
            }
            className="ml-chip shrink-0 font-mono text-xs sm:text-[13px] !border-amber-500/40 !bg-amber-50 !text-amber-800 hover:!bg-amber-100 dark:!bg-amber-500/10 dark:!text-amber-200 dark:hover:!bg-amber-500/20"
          >
            Carson BT ({formatFreqHz(result.fm.carsonBandwidthHz)})
          </button>
          <button
            type="button"
            onClick={() =>
              setCfg((prev) => ({ ...prev, specifiedBandwidthHz: Math.round(2 * result.fm.peakFreqDeviationHz) }))
            }
            className="ml-chip shrink-0 font-mono text-xs sm:text-[13px]"
          >
            2·Δf ({formatFreqHz(2 * result.fm.peakFreqDeviationHz)})
          </button>
          <button
            type="button"
            onClick={() =>
              setCfg((prev) => ({ ...prev, specifiedBandwidthHz: Math.round(2 * cfg.messageFreqHz) }))
            }
            className="ml-chip shrink-0 font-mono text-xs sm:text-[13px]"
          >
            2·fm ({formatFreqHz(2 * cfg.messageFreqHz)})
          </button>
          <button
            type="button"
            onClick={() =>
              setCfg((prev) => ({ ...prev, specifiedBandwidthHz: Math.round(result.fm.significantBandwidthHz) }))
            }
            className="ml-chip shrink-0 font-mono text-xs sm:text-[13px] !border-emerald-500/40 !bg-emerald-50 !text-emerald-800 hover:!bg-emerald-100 dark:!bg-emerald-500/10 dark:!text-emerald-200 dark:hover:!bg-emerald-500/20"
          >
            1% Bessel BW ({formatFreqHz(result.fm.significantBandwidthHz)})
          </button>
        </div>
      </div>

      {/* Sideband Pair Accumulation Playback Bar */}
      <SimulationPlaybackBar
        mode={playback.mode}
        onModeChange={playback.setMode}
        isPlaying={playback.isPlaying}
        onTogglePlay={playback.togglePlay}
        onRestart={playback.restart}
        onStepBackward={() => playback.stepBackward(1)}
        onStepForward={() => playback.stepForward(1)}
        speed={playback.speed}
        onSpeedChange={playback.setSpeed}
        totalSteps={maxBuildupOrder + 1}
        currentStep={activeOrderCap ?? maxBuildupOrder}
        onSeekStep={playback.scrubToIndex}
        seekLabel="Step through Bessel sideband order |n|"
        dynamicLabel="Sideband Build"
        staticLabel="Static Full Spectrum"
        compact={compactMobileMode}
        progressPct={((activeOrderCap ?? maxBuildupOrder) / Math.max(1, maxBuildupOrder)) * 100}
        stageLabel={
          activeOrderCap !== null
            ? activeOrderCap === 0
              ? 'Carrier J₀(β) only (fc)'
              : `Sideband Orders |n| ≤ ${activeOrderCap} (fc ± ${formatFreqHz(activeOrderCap * cfg.messageFreqHz)})`
            : `Full Bessel Spectrum (β = ${cfg.beta.toFixed(2)})`
        }
        readoutText={
          activeRow
            ? `J${activeOrderCap}(β)=${activeRow.besselJn.toFixed(3)} · Cumulative ${activeRow.cumulativePowerPct.toFixed(2)}% power`
            : `Carson BT = ${formatFreqHz(result.fm.carsonBandwidthHz)}`
        }
        description={
          activeRow
            ? activeOrderCap === 0
              ? `At carrier fc, J₀(β) holds ${activeRow.cumulativePowerPct.toFixed(1)}% of total power; increasing β shifts carrier energy outward into sideband pairs.`
              : `Sideband pair ±${activeOrderCap} contributes ${activeRow.pairPowerPct.toFixed(2)}% power; cumulative power inside |n| ≤ ${activeOrderCap} reaches ${activeRow.cumulativePowerPct.toFixed(2)}%.`
            : 'Enable Sideband Build to watch how Bessel sideband pairs accumulate toward Carson’s 98% power rule.'
        }
      />

      {/* 2. Bessel Line Spectra (FM & PM) */}
      <div className={`grid gap-4 ${viewMode === 'compare' ? 'lg:grid-cols-2' : 'grid-cols-1'}`}>
        {(viewMode === 'compare' || viewMode === 'fm') && (
          <BesselStemChart
            summary={result.fm}
            accentColor={palette.tracePrimary}
            accentSoft={palette.traceCyanLabel}
            carrierColor={isLight ? '#c96a09' : '#f59e0b'}
            sharedMaxOffsetHz={sharedMaxOffsetHz}
            carrierAmpV={cfg.carrierAmpV}
            palette={palette}
            activeOrderCap={activeOrderCap}
          />
        )}
        {(viewMode === 'compare' || viewMode === 'pm') && (
          <BesselStemChart
            summary={result.pm}
            accentColor={palette.traceEnvelope}
            accentSoft={isLight ? '#5556b8' : '#ddd6fe'}
            carrierColor={isLight ? '#c96a09' : '#f59e0b'}
            sharedMaxOffsetHz={sharedMaxOffsetHz}
            carrierAmpV={cfg.carrierAmpV}
            palette={palette}
            activeOrderCap={activeOrderCap}
          />
        )}
      </div>

      {/* 2B. Time-Domain Sideband Synthesis (Converging toward Constant Envelope ±Ac) */}
      <div className="rounded-2xl border ml-panel p-4 sm:p-5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="ml-h3">
              {activeTimeSummary.scheme.toUpperCase()} Time-Domain Sum Across Sidebands |n| ≤{' '}
              {besselTimeRecon.orderCap}
            </h4>
            <p className="mt-0.5 text-xs sm:text-sm text-[var(--ml-text-muted)]">
              Adding outer Bessel sideband pairs eliminates amplitude ripple and converges toward ideal constant envelope Ac = ±{cfg.carrierAmpV.toFixed(2)} V.
            </p>
          </div>
          <span className="rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-2.5 py-1 font-mono text-xs font-semibold text-[var(--ml-accent-text)] tabular-nums">
            RMSE = {besselTimeRecon.rmsErrorV.toFixed(4)} V
          </span>
        </div>

        <svg
          viewBox="0 0 640 164"
          className="h-40 sm:h-48 w-full rounded-xl border ml-plot"
          role="img"
          aria-label="Time-domain Bessel sideband partial sum converging to constant-envelope FM/PM waveform"
        >
          {(() => {
            const yMax = Math.max(0.5, cfg.carrierAmpV * 1.45);
            const toX = (i: number) => 48 + (i / Math.max(1, besselTimeRecon.partialWave.length - 1)) * 576;
            const toY = (v: number) => 82 - (Math.max(-yMax, Math.min(yMax, v)) / yMax) * 66;
            const idealD = besselTimeRecon.idealWave
              .map((v, i) => `${i === 0 ? 'M' : 'L'}${toX(i).toFixed(1)},${toY(v).toFixed(1)}`)
              .join(' ');
            const partD = besselTimeRecon.partialWave
              .map((v, i) => `${i === 0 ? 'M' : 'L'}${toX(i).toFixed(1)},${toY(v).toFixed(1)}`)
              .join(' ');
            return (
              <>
                <line x1="48" y1={toY(cfg.carrierAmpV)} x2="624" y2={toY(cfg.carrierAmpV)} stroke={palette.gridStrong} strokeDasharray="3 3" />
                <line x1="48" y1="82" x2="624" y2="82" stroke={palette.axis} />
                <line x1="48" y1={toY(-cfg.carrierAmpV)} x2="624" y2={toY(-cfg.carrierAmpV)} stroke={palette.gridStrong} strokeDasharray="3 3" />
                <text x="42" y={toY(cfg.carrierAmpV) + 4} textAnchor="end" fill={palette.tick} fontSize="11" fontFamily="IBM Plex Mono, monospace">+{cfg.carrierAmpV.toFixed(1)}V</text>
                <text x="42" y="86" textAnchor="end" fill={palette.tick} fontSize="11" fontFamily="IBM Plex Mono, monospace">0</text>
                <text x="42" y={toY(-cfg.carrierAmpV) + 4} textAnchor="end" fill={palette.tick} fontSize="11" fontFamily="IBM Plex Mono, monospace">-{cfg.carrierAmpV.toFixed(1)}V</text>
                <path d={idealD} fill="none" stroke={palette.axis} strokeWidth="1.2" opacity="0.55" strokeDasharray="4 3" />
                <path d={partD} fill="none" stroke={activeTimeSummary.scheme === 'fm' ? palette.tracePrimary : palette.traceEnvelope} strokeWidth="2.0" />
              </>
            );
          })()}
        </svg>
      </div>

      {/* 3. Carson's Rule vs. Selected Bandwidth Power Comparison Table */}
      <div className="rounded-2xl border ml-card p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h4 className="ml-h3">
              FM vs. PM Power Distribution &amp; Carson’s Rule Comparison
            </h4>
            {compactMobileMode ? (
              <p className="mt-1 text-xs sm:text-sm text-[var(--ml-text-muted)]">
                Compare how much signal power fits inside your filter bandwidth (B_spec) versus Carson’s 98% rule.
              </p>
            ) : (
              <p className="mt-1 text-sm text-[var(--ml-text-muted)]">
                Exact power sum computed from <MathFormula latex="P_n = P_{\text{total}} J_n^2(\beta)" className="text-[var(--ml-text-secondary)]" /> inside{' '}
                <MathFormula latex="|n| f_m \le B_{\text{spec}}/2" className="text-emerald-700 dark:text-emerald-300" /> versus Carson’s prediction{' '}
                <MathFormula latex="B_T = 2(\Delta f + f_m)" className="text-amber-700 dark:text-amber-300" />.
              </p>
            )}
          </div>
        </div>

        {/* Visual Power Progress Indicators */}
        <div className="grid gap-3 md:grid-cols-2">
          {[result.fm, result.pm].map((s) => {
            const meetsCarson = s.selectedBandwidthHz >= s.carsonBandwidthHz - 1;
            return (
              <div key={s.scheme} className="min-w-0 rounded-xl border ml-panel p-3.5 sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className={`font-semibold ${s.scheme === 'fm' ? 'text-[var(--ml-accent-text)]' : 'text-[var(--ml-indigo-text)]'}`}>
                    {s.scheme.toUpperCase()} Power Captured in B_spec ({formatFreqHz(s.selectedBandwidthHz)})
                  </span>
                  <span className="shrink-0 font-mono font-bold text-[var(--ml-text-primary)] tabular-nums">
                    {s.powerInsidePct.toFixed(2)}%
                  </span>
                </div>
                <div className="mt-2.5 h-3 w-full overflow-hidden rounded-full bg-[var(--ml-bg-inset)]">
                  <div
                    className={`h-full transition-all duration-200 ${
                      s.powerInsidePct >= 98
                        ? 'bg-emerald-600 dark:bg-emerald-400'
                        : s.powerInsidePct >= 85
                          ? 'bg-amber-500 dark:bg-amber-400'
                          : 'bg-rose-600 dark:bg-rose-400'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(0, s.powerInsidePct))}%` }}
                  />
                </div>
                <div className="mt-2.5 flex flex-wrap justify-between gap-2 font-mono text-xs text-[var(--ml-text-muted)] tabular-nums">
                  <span>
                    Carson BT = {formatFreqHz(s.carsonBandwidthHz)} ({s.carsonPowerPct.toFixed(2)}% power)
                  </span>
                  <span className={meetsCarson ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'}>
                    {meetsCarson ? 'B_spec ≥ Carson BT' : 'B_spec < Carson BT (clips sidebands)'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Required Comparison Table */}
        <div className="overflow-x-auto rounded-xl border border-[var(--ml-border)]">
          <table className="w-full min-w-[460px] text-left text-sm">
            <thead className="bg-[var(--ml-bg-inset)] text-[var(--ml-text-primary)]">
              <tr className="border-b border-[var(--ml-border)]">
                <th className="px-3.5 sm:px-4 py-3 font-semibold">Parameter</th>
                <th className="px-3.5 sm:px-4 py-3 text-right font-semibold text-[var(--ml-accent-text)]">FM</th>
                <th className="px-3.5 sm:px-4 py-3 text-right font-semibold text-[var(--ml-indigo-text)]">PM</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ml-border)] bg-[var(--ml-bg-surface)] font-mono tabular-nums">
              <tr>
                <td className="px-3.5 sm:px-4 py-2.5 font-sans text-[var(--ml-text-body)]">Modulation index (β)</td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right text-[var(--ml-accent-text)]">{result.fm.modIndex.toFixed(3)}</td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right text-[var(--ml-indigo-text)]">{result.pm.modIndex.toFixed(3)}</td>
              </tr>
              <tr>
                <td className="px-3.5 sm:px-4 py-2.5 font-sans text-[var(--ml-text-body)]">Maximum frequency deviation (Δf)</td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right text-[var(--ml-text-primary)]">{formatFreqHz(result.fm.peakFreqDeviationHz)}</td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right text-[var(--ml-text-primary)]">{formatFreqHz(result.pm.peakFreqDeviationHz)}</td>
              </tr>
              <tr>
                <td className="px-3.5 sm:px-4 py-2.5 font-sans text-[var(--ml-text-body)]">Message frequency (fm)</td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right text-[var(--ml-text-primary)]">{formatFreqHz(result.fm.messageFreqHz)}</td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right text-[var(--ml-text-primary)]">{formatFreqHz(result.pm.messageFreqHz)}</td>
              </tr>
              <tr>
                <td className="px-3.5 sm:px-4 py-2.5 font-sans text-[var(--ml-text-body)]">Carson bandwidth BT = 2(Δf + fm)</td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right text-amber-700 dark:text-amber-300">
                  {formatFreqHz(result.fm.carsonBandwidthHz)} ({result.fm.carsonPowerPct.toFixed(2)}% pwr)
                </td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right text-amber-700 dark:text-amber-300">
                  {formatFreqHz(result.pm.carsonBandwidthHz)} ({result.pm.carsonPowerPct.toFixed(2)}% pwr)
                </td>
              </tr>
              <tr>
                <td className="px-3.5 sm:px-4 py-2.5 font-sans text-[var(--ml-text-body)]">Selected bandwidth (B_spec)</td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right text-[var(--ml-text-primary)]">{formatFreqHz(result.fm.selectedBandwidthHz)}</td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right text-[var(--ml-text-primary)]">{formatFreqHz(result.pm.selectedBandwidthHz)}</td>
              </tr>
              <tr>
                <td className="px-3.5 sm:px-4 py-2.5 font-sans text-[var(--ml-text-body)]">Total signal power (P_total)</td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right text-[var(--ml-text-primary)]">{result.fm.totalPowerW.toFixed(4)} W</td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right text-[var(--ml-text-primary)]">{result.pm.totalPowerW.toFixed(4)} W</td>
              </tr>
              <tr>
                <td className="px-3.5 sm:px-4 py-2.5 font-sans text-[var(--ml-text-body)]">Power inside bandwidth (P_in)</td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right text-emerald-700 dark:text-emerald-300">{result.fm.powerInsideW.toFixed(4)} W</td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right text-emerald-700 dark:text-emerald-300">{result.pm.powerInsideW.toFixed(4)} W</td>
              </tr>
              <tr>
                <td className="px-3.5 sm:px-4 py-2.5 font-sans text-[var(--ml-text-body)]">Power outside bandwidth (P_out)</td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right text-rose-700 dark:text-rose-300">{result.fm.powerOutsideW.toFixed(4)} W</td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right text-rose-700 dark:text-rose-300">{result.pm.powerOutsideW.toFixed(4)} W</td>
              </tr>
              <tr>
                <td className="px-3.5 sm:px-4 py-2.5 font-sans text-[var(--ml-text-body)]">Percentage power inside B_spec</td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right font-semibold text-emerald-700 dark:text-emerald-300">
                  {result.fm.powerInsidePct.toFixed(2)}%
                </td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right font-semibold text-emerald-700 dark:text-emerald-300">
                  {result.pm.powerInsidePct.toFixed(2)}%
                </td>
              </tr>
              <tr>
                <td className="px-3.5 sm:px-4 py-2.5 font-sans text-[var(--ml-text-body)]">Significant sidebands (|Jn| ≥ 0.01)</td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right text-[var(--ml-text-secondary)]">
                  n ≤ {result.fm.significantMaxOrder} · BW = {formatFreqHz(result.fm.significantBandwidthHz)}
                </td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right text-[var(--ml-text-secondary)]">
                  n ≤ {result.pm.significantMaxOrder} · BW = {formatFreqHz(result.pm.significantBandwidthHz)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Individual Bessel Coefficient & Sideband Power Breakdown */}
      <div className="ml-panel rounded-2xl border p-4 sm:p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h4 className="ml-h3">
              Individual Carrier &amp; Sideband Power Contributions (FM: β = {result.fm.modIndex.toFixed(2)})
            </h4>
            <p className="mt-0.5 text-sm text-[var(--ml-text-muted)]">
              Each sideband pair (fc ± n·fm) carries power 2·P_total·Jn²(β). PM shares identical magnitudes |Jn(β)| when β_PM = β_FM with an extra n·90° phase shift.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileContributionsOpen((v) => !v)}
              aria-expanded={mobileContributionsOpen}
              className="ml-btn-secondary !min-h-[40px] !px-3 !py-1.5 !text-xs text-[var(--ml-accent-text)] md:hidden"
            >
              {mobileContributionsOpen ? 'Hide Table' : 'Show Sideband Table'}
            </button>
            {result.fm.pairRows.length > 10 && (
              <button
                type="button"
                onClick={() => setShowTableOrderCap((prev) => (prev === 12 ? 30 : 12))}
                className={`${mobileContributionsOpen ? 'inline-flex' : 'hidden'} md:inline-flex ml-btn-secondary !min-h-[40px] !px-3 !py-1.5 !text-xs sm:!text-sm`}
              >
                {showTableOrderCap === 12 ? 'Show all computed orders' : 'Show first 12 orders'}
              </button>
            )}
          </div>
        </div>

        <div className={`${mobileContributionsOpen ? 'block' : 'hidden'} md:block overflow-x-auto rounded-xl border border-[var(--ml-border)]`}>
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="bg-[var(--ml-bg-inset)] text-[var(--ml-text-primary)]">
              <tr className="border-b border-[var(--ml-border)]">
                <th className="px-3.5 py-2.5 font-semibold">Order n</th>
                <th className="px-3.5 py-2.5 font-semibold">Frequencies (fc ± n·fm)</th>
                <th className="px-3.5 py-2.5 text-right font-semibold">Jn(β)</th>
                <th className="px-3.5 py-2.5 text-right font-semibold">|Ac·Jn(β)|</th>
                <th className="px-3.5 py-2.5 text-right font-semibold">Pair Power (W)</th>
                <th className="px-3.5 py-2.5 text-right font-semibold">Share (%)</th>
                <th className="px-3.5 py-2.5 text-right font-semibold">Cumulative (%)</th>
                <th className="px-3.5 py-2.5 text-center font-semibold">In B_spec</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ml-border)] bg-[var(--ml-bg-surface)] font-mono tabular-nums">
              {result.fm.pairRows.slice(0, showTableOrderCap + 1).map((row) => (
                <tr key={row.order} className={row.isSignificant ? '' : 'opacity-55'}>
                  <td className="px-3.5 py-2 text-[var(--ml-text-secondary)]">
                    {row.order === 0 ? '0 (Carrier)' : `±${row.order}`}
                  </td>
                  <td className="px-3.5 py-2 text-[var(--ml-text-muted)]">
                    {row.order === 0
                      ? formatFreqHz(row.freqUpperHz)
                      : `${formatFreqHz(row.freqLowerHz)} / ${formatFreqHz(row.freqUpperHz)}`}
                  </td>
                  <td className="px-3.5 py-2 text-right text-[var(--ml-accent-text)]">{row.besselJn.toFixed(4)}</td>
                  <td className="px-3.5 py-2 text-right text-[var(--ml-text-secondary)]">{row.lineAmplitudeV.toFixed(4)} V</td>
                  <td className="px-3.5 py-2 text-right text-[var(--ml-text-secondary)]">{row.pairPowerW.toFixed(4)} W</td>
                  <td className="px-3.5 py-2 text-right text-[var(--ml-text-secondary)]">{row.pairPowerPct.toFixed(2)}%</td>
                  <td className="px-3.5 py-2 text-right text-amber-700 dark:text-amber-300">{row.cumulativePowerPct.toFixed(2)}%</td>
                  <td className="px-3.5 py-2 text-center">
                    <span
                      className={`inline-block rounded-md px-2 py-0.5 text-xs ${
                        row.insideSelectedBw
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                          : 'bg-[var(--ml-bg-subtle)] text-[var(--ml-text-muted)]'
                      }`}
                    >
                      {row.insideSelectedBw ? 'Inside' : 'Clipped'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
