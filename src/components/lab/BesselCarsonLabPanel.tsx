import { useMemo, useState } from 'react';
import {
  BETA_SWEEP_PRESETS,
  createDefaultBesselCarsonConfig,
  runBesselCarsonLab,
  type BesselCarsonConfig,
  type BesselCouplingMode,
  type BesselSpectralLine,
  type SchemeBesselSummary,
} from '../../simulation-engine/besselCarsonLab';
import { MathFormula } from '../ui/MathFormula';
import { ParameterSlider } from '../ui/ParameterSlider';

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
}

function BesselStemChart({
  summary,
  accentColor,
  accentSoft,
  carrierColor,
  sharedMaxOffsetHz,
  carrierAmpV,
}: BesselStemChartProps) {
  const [hoveredLine, setHoveredLine] = useState<BesselSpectralLine | null>(null);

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
    <div className="min-w-0 rounded-xl border border-slate-800 bg-[#070b16] p-3.5 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h4 className="text-base sm:text-lg font-semibold text-white">{summary.label}</h4>
          <p className="mt-0.5 font-mono text-xs sm:text-[13px] text-slate-400 tabular-nums">
            {summary.scheme === 'fm' ? 'β_FM' : 'β_PM = Δφ'} = {summary.modIndex.toFixed(2)} · Δf ={' '}
            {formatFreqHz(summary.peakFreqDeviationHz)} · Carson BT = {formatFreqHz(summary.carsonBandwidthHz)} (
            {summary.carsonPowerPct.toFixed(2)}% power)
          </p>
        </div>
        {summary.isCarrierNull && (
          <span className="rounded border border-amber-500/50 bg-amber-500/10 px-2.5 py-1 font-mono text-xs text-amber-300">
            Carrier Null (J₀ ≈ 0)
          </span>
        )}
      </div>

      <div className="relative mt-3">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-52 sm:h-72 w-full rounded-lg border border-slate-800 bg-[#060913]"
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
                  stroke="rgba(148,163,184,0.12)"
                />
                <text
                  x={padL - 6}
                  y={y + 4}
                  textAnchor="end"
                  fill="#94a3b8"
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
            fill="rgba(245, 158, 11, 0.08)"
            stroke="rgba(245, 158, 11, 0.45)"
            strokeDasharray="4 3"
          />

          {/* Selected Specified Bandwidth Bracket */}
          {summary.selectedBandwidthHz > 0 && (
            <rect
              x={toX(selLeft)}
              y={padT + 2}
              width={Math.max(2, toX(selRight) - toX(selLeft))}
              height={plotH - 2}
              fill="rgba(16, 185, 129, 0.08)"
              stroke="#10b981"
              strokeWidth="1.5"
            />
          )}

          {/* Legend inside SVG top */}
          <text x={padL + 6} y={16} fill="#fbbf24" fontSize="11.5" fontFamily="IBM Plex Mono, monospace">
            --- Carson BT: {formatFreqHz(summary.carsonBandwidthHz)}
          </text>
          <text x={width - padR - 4} y={16} textAnchor="end" fill="#34d399" fontSize="11.5" fontFamily="IBM Plex Mono, monospace">
            [Selected B_spec: {formatFreqHz(summary.selectedBandwidthHz)}]
          </text>

          {/* Center Carrier Reference */}
          <line
            x1={toX(fc)}
            y1={padT}
            x2={toX(fc)}
            y2={padT + plotH}
            stroke="rgba(148,163,184,0.22)"
            strokeDasharray="2 3"
          />

          {/* Spectral Stems */}
          {visibleLines.map((line) => {
            const x = toX(line.freqHz);
            const y0 = toY(0);
            const y1 = toY(line.amplitudeV);
            const isCarrier = line.order === 0;
            const strokeColor = isCarrier
              ? carrierColor
              : line.isSignificant
                ? accentColor
                : 'rgba(148,163,184,0.35)';

            return (
              <g
                key={line.order}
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
                  strokeWidth={isCarrier ? 2.6 : line.isSignificant ? 2.1 : 1.2}
                />
                <circle
                  cx={x}
                  cy={y1}
                  r={isCarrier ? 3.8 : line.isSignificant ? 3 : 2}
                  fill={line.insideSelectedBw ? strokeColor : '#060913'}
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
          <text x={padL} y={height - 10} textAnchor="start" fill="#94a3b8" fontSize="12" fontFamily="IBM Plex Mono, monospace">
            {formatFreqHz(fMin)}
          </text>
          <text x={toX(fc)} y={height - 10} textAnchor="middle" fill="#cbd5e1" fontSize="12" fontFamily="IBM Plex Mono, monospace">
            fc = {formatFreqHz(fc)}
          </text>
          <text x={width - padR} y={height - 10} textAnchor="end" fill="#94a3b8" fontSize="12" fontFamily="IBM Plex Mono, monospace">
            {formatFreqHz(fMax)}
          </text>
        </svg>

        {hoveredLine && (
          <div className="pointer-events-none absolute top-8 right-3 max-w-[calc(100%-1.5rem)] rounded-lg border border-slate-700 bg-[#0b1120]/95 px-3.5 py-2.5 font-mono text-xs sm:text-[13px] text-slate-200 shadow-lg">
            <div className="font-semibold text-white">
              n = {hoveredLine.order > 0 ? `+${hoveredLine.order}` : hoveredLine.order} ({formatFreqHz(hoveredLine.freqHz)})
            </div>
            <div className="text-cyan-300 tabular-nums">
              Jn(β) = {hoveredLine.besselJn.toFixed(4)} · |Ac·Jn| = {hoveredLine.amplitudeV.toFixed(3)} V
            </div>
            <div className="text-slate-300 tabular-nums">
              Line power: {hoveredLine.powerW.toFixed(4)} W ({hoveredLine.powerPct.toFixed(2)}%)
            </div>
            <div className="text-slate-400">
              {hoveredLine.insideSelectedBw ? 'Inside B_spec' : 'Outside B_spec'} ·{' '}
              {hoveredLine.insideCarsonBw ? 'Inside Carson BT' : 'Outside Carson BT'}
            </div>
          </div>
        )}
      </div>

      {/* Quick Power Readout Under Plot */}
      <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="min-w-0 rounded-lg border border-slate-800 bg-[#0b1120] px-3 py-2.5">
          <div className="truncate text-xs text-slate-400">Total Power</div>
          <div className="mt-0.5 truncate font-mono text-sm sm:text-base font-semibold text-white tabular-nums">
            {summary.totalPowerW.toFixed(3)} W
          </div>
        </div>
        <div className="min-w-0 rounded-lg border border-slate-800 bg-[#0b1120] px-3 py-2.5">
          <div className="truncate text-xs text-slate-400">Inside B_spec</div>
          <div className="mt-0.5 truncate font-mono text-sm sm:text-base font-semibold text-emerald-300 tabular-nums">
            {summary.powerInsideW.toFixed(3)} W ({summary.powerInsidePct.toFixed(1)}%)
          </div>
        </div>
        <div className="min-w-0 rounded-lg border border-slate-800 bg-[#0b1120] px-3 py-2.5">
          <div className="truncate text-xs text-slate-400">Outside B_spec</div>
          <div className="mt-0.5 truncate font-mono text-sm sm:text-base font-semibold text-rose-300 tabular-nums">
            {summary.powerOutsideW.toFixed(3)} W ({(100 - summary.powerInsidePct).toFixed(1)}%)
          </div>
        </div>
        <div className="min-w-0 rounded-lg border border-slate-800 bg-[#0b1120] px-3 py-2.5">
          <div className="truncate text-xs text-slate-400">Significant Sidebands</div>
          <div className="mt-0.5 truncate font-mono text-sm sm:text-base font-semibold text-cyan-300 tabular-nums">
            ±{summary.significantMaxOrder} ({summary.significantTotalLines} lines)
          </div>
        </div>
      </div>
    </div>
  );
}

export interface BesselCarsonLabPanelProps {
  compactMobileMode?: boolean;
  onOpenMaths?: () => void;
}

export function BesselCarsonLabPanel({
  compactMobileMode = false,
  onOpenMaths,
}: BesselCarsonLabPanelProps = {}) {
  const [cfg, setCfg] = useState<BesselCarsonConfig>(() => createDefaultBesselCarsonConfig());
  const [viewMode, setViewMode] = useState<'compare' | 'fm' | 'pm'>('compare');
  const [showTableOrderCap, setShowTableOrderCap] = useState<number>(12);
  const [mobileSlidersOpen, setMobileSlidersOpen] = useState<boolean>(false);
  const [mobileContributionsOpen, setMobileContributionsOpen] = useState<boolean>(false);
  const [presetTier, setPresetTier] = useState<'basic' | 'intermediate' | 'custom'>('basic');

  const result = useMemo(() => runBesselCarsonLab(cfg), [cfg]);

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

  const applyPreset = (tier: 'basic' | 'intermediate' | 'custom') => {
    setPresetTier(tier);
    if (tier === 'basic') {
      setCfg((prev) => ({
        ...prev,
        beta: 1.0,
        pmDeltaPhiRad: 1.0,
        messageFreqHz: 5000,
        specifiedBandwidthHz: 20000,
        couplingMode: 'synchronized',
      }));
      setMobileSlidersOpen(false);
    } else if (tier === 'intermediate') {
      setCfg((prev) => ({
        ...prev,
        beta: 2.405,
        pmDeltaPhiRad: 2.405,
        messageFreqHz: 5000,
        specifiedBandwidthHz: 34050,
        couplingMode: 'synchronized',
      }));
      setMobileSlidersOpen(false);
    } else {
      setMobileSlidersOpen(true);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* 1. Modulation-Index Sweep & Mode Controls */}
      <div className="rounded-xl border border-slate-800 bg-[#070b16] p-3.5 sm:p-5 space-y-3.5 sm:space-y-4">
        {compactMobileMode ? (
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-300">Preset Level</span>
            {onOpenMaths && (
              <button
                type="button"
                onClick={onOpenMaths}
                className="text-xs font-semibold text-cyan-300 hover:text-cyan-200 cursor-pointer"
              >
                See Bessel &amp; Carson formulas in Maths →
              </button>
            )}
          </div>
        ) : null}

        {compactMobileMode && (
          <div
            className="grid grid-cols-3 gap-1 rounded-xl border border-slate-800 bg-[#0b1120] p-1"
            role="group"
            aria-label="Simulation preset level"
          >
            {(['basic', 'intermediate', 'custom'] as const).map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => applyPreset(tier)}
                className={`min-h-[40px] rounded-lg px-2 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                  presetTier === tier ? 'bg-cyan-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                {tier}
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          {!compactMobileMode && (
            <div className="min-w-0">
              <h3 className="font-display text-base font-bold text-white sm:text-lg">
                Modulation-Index Sweep (β) &amp; Bandwidth Power Explorer
              </h3>
              <p className="mt-1 hidden text-sm text-slate-400 sm:block">
                Select preset β values or sweep continuously to observe Jn(β) sideband growth, carrier nulls, Carson’s Rule, and power capture inside your chosen bandwidth.
              </p>
            </div>
          )}

          <div className="flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto no-scrollbar rounded-lg border border-slate-800 bg-[#0b1120] p-1 text-sm sm:flex-wrap">
            <button
              type="button"
              onClick={() => setViewMode('compare')}
              className={`min-h-[40px] whitespace-nowrap shrink-0 rounded-md px-3.5 py-1.5 font-medium cursor-pointer transition-colors ${
                viewMode === 'compare' ? 'bg-cyan-500 text-slate-950 font-semibold' : 'text-slate-300 hover:text-white'
              }`}
            >
              Side-by-Side (FM &amp; PM)
            </button>
            <button
              type="button"
              onClick={() => setViewMode('fm')}
              className={`min-h-[40px] whitespace-nowrap shrink-0 rounded-md px-3.5 py-1.5 font-medium cursor-pointer transition-colors ${
                viewMode === 'fm' ? 'bg-cyan-500 text-slate-950 font-semibold' : 'text-slate-300 hover:text-white'
              }`}
            >
              FM Only
            </button>
            <button
              type="button"
              onClick={() => setViewMode('pm')}
              className={`min-h-[40px] whitespace-nowrap shrink-0 rounded-md px-3.5 py-1.5 font-medium cursor-pointer transition-colors ${
                viewMode === 'pm' ? 'bg-violet-500 text-white font-semibold' : 'text-slate-300 hover:text-white'
              }`}
            >
              PM Only
            </button>
          </div>
        </div>

        {/* Quick Preset Modulation Index Buttons */}
        <div className="flex max-w-full flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 sm:flex-wrap sm:pb-0">
          <span className="shrink-0 text-xs sm:text-sm font-medium text-slate-300 mr-1">β Presets:</span>
          {BETA_SWEEP_PRESETS.map((preset) => {
            const isSelected = Math.abs(cfg.beta - preset) < 0.02;
            const isNull = preset === 2.405;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => handleBetaSelect(preset)}
                className={`min-h-[40px] whitespace-nowrap shrink-0 rounded-md border px-3 py-1.5 font-mono text-xs sm:text-[13px] transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200 font-semibold'
                    : isNull
                      ? 'border-amber-500/40 bg-amber-500/10 text-amber-300 hover:border-amber-400'
                      : 'border-slate-700 bg-[#0b1120] text-slate-300 hover:border-slate-500 hover:text-white'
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
            className="min-h-[40px] whitespace-nowrap shrink-0 rounded-md border border-slate-700 bg-[#0b1120] px-3 py-1.5 text-xs sm:text-[13px] text-slate-300 hover:border-cyan-500/50 hover:text-cyan-200 cursor-pointer"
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

            {(presetTier === 'custom' || mobileSlidersOpen) && (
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

                <div className="rounded-lg border border-slate-800/90 bg-[#0b1120] p-3.5">
                  <label htmlFor="bessel-coupling-select-mobile" className="block text-sm font-medium text-slate-200">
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
                    className="mt-2 min-h-[44px] w-full rounded-md border border-slate-700 bg-[#070b16] px-3 py-2 text-sm text-slate-100"
                  >
                    <option value="synchronized">Synchronized (β_FM = β_PM = Δφ)</option>
                    <option value="fixed-sensitivity">Fixed kf, kp (observe fm scaling)</option>
                    <option value="independent">Independent PM Δφ</option>
                  </select>
                </div>
              </div>
            )}

            {presetTier !== 'custom' && (
              <button
                type="button"
                onClick={() => setMobileSlidersOpen((v) => !v)}
                aria-expanded={mobileSlidersOpen}
                className="flex min-h-[42px] w-full items-center justify-between rounded-lg border border-slate-800 bg-[#0b1120] px-3.5 text-xs font-semibold text-slate-300 hover:text-cyan-300 cursor-pointer"
              >
                <span>Advanced settings (fm, fc, Ac, Coupling)</span>
                <span className="font-mono text-cyan-400">{mobileSlidersOpen ? 'Hide' : 'Show'}</span>
              </button>
            )}
          </>
        ) : (
          <>
            {/* Mobile Toggle for Full Parameter Sliders */}
            <button
              type="button"
              onClick={() => setMobileSlidersOpen((v) => !v)}
              aria-expanded={mobileSlidersOpen}
              className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0b1120] px-3.5 py-2 text-left text-sm font-semibold text-cyan-300 md:hidden cursor-pointer"
            >
              <span className="truncate">
                Adjust Parameters (β={cfg.beta.toFixed(2)}, fm={formatFreqHz(cfg.messageFreqHz)}, B_spec={formatFreqHz(cfg.specifiedBandwidthHz)})
              </span>
              <span className="shrink-0 font-mono text-xs text-slate-400">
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

              <div className="rounded-lg border border-slate-800/90 bg-[#0b1120] p-4 flex flex-col justify-between">
                <div>
                  <label htmlFor="bessel-coupling-select" className="block text-[15px] font-medium text-slate-200">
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
                    className="mt-2 min-h-[42px] w-full rounded-md border border-slate-700 bg-[#070b16] px-3 py-2 text-sm text-slate-100"
                  >
                    <option value="synchronized">Synchronized (β_FM = β_PM = Δφ)</option>
                    <option value="fixed-sensitivity">Fixed kf, kp (observe fm scaling)</option>
                    <option value="independent">Independent PM Δφ</option>
                  </select>
                </div>
                {cfg.couplingMode === 'independent' ? (
                  <div className="mt-3">
                    <div className="flex justify-between text-xs sm:text-sm">
                      <span className="text-violet-300">PM Δφ (rad)</span>
                      <span className="font-mono text-violet-200">{cfg.pmDeltaPhiRad.toFixed(2)}</span>
                    </div>
                    <input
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
                  <p className="mt-2.5 text-[13px] leading-relaxed text-slate-400">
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
        <div className="flex max-w-full flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar border-t border-slate-800/80 pt-3 pb-0.5 sm:flex-wrap sm:pb-0">
          <span className="shrink-0 text-xs sm:text-sm font-medium text-slate-400">Quick-Set B_spec:</span>
          <button
            type="button"
            onClick={() =>
              setCfg((prev) => ({ ...prev, specifiedBandwidthHz: Math.round(result.fm.carsonBandwidthHz) }))
            }
            className="min-h-[40px] whitespace-nowrap shrink-0 rounded border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 font-mono text-xs sm:text-[13px] text-amber-200 hover:bg-amber-500/20 cursor-pointer"
          >
            Carson BT ({formatFreqHz(result.fm.carsonBandwidthHz)})
          </button>
          <button
            type="button"
            onClick={() =>
              setCfg((prev) => ({ ...prev, specifiedBandwidthHz: Math.round(2 * result.fm.peakFreqDeviationHz) }))
            }
            className="min-h-[40px] whitespace-nowrap shrink-0 rounded border border-slate-700 bg-[#0b1120] px-3 py-1.5 font-mono text-xs sm:text-[13px] text-slate-300 hover:border-slate-500 cursor-pointer"
          >
            2·Δf ({formatFreqHz(2 * result.fm.peakFreqDeviationHz)})
          </button>
          <button
            type="button"
            onClick={() =>
              setCfg((prev) => ({ ...prev, specifiedBandwidthHz: Math.round(2 * cfg.messageFreqHz) }))
            }
            className="min-h-[40px] whitespace-nowrap shrink-0 rounded border border-slate-700 bg-[#0b1120] px-3 py-1.5 font-mono text-xs sm:text-[13px] text-slate-300 hover:border-slate-500 cursor-pointer"
          >
            2·fm ({formatFreqHz(2 * cfg.messageFreqHz)})
          </button>
          <button
            type="button"
            onClick={() =>
              setCfg((prev) => ({ ...prev, specifiedBandwidthHz: Math.round(result.fm.significantBandwidthHz) }))
            }
            className="min-h-[40px] whitespace-nowrap shrink-0 rounded border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 font-mono text-xs sm:text-[13px] text-emerald-200 hover:bg-emerald-500/20 cursor-pointer"
          >
            1% Bessel BW ({formatFreqHz(result.fm.significantBandwidthHz)})
          </button>
        </div>
      </div>

      {/* 2. Bessel Line Spectra (FM & PM) */}
      <div className={`grid gap-4 ${viewMode === 'compare' ? 'lg:grid-cols-2' : 'grid-cols-1'}`}>
        {(viewMode === 'compare' || viewMode === 'fm') && (
          <BesselStemChart
            summary={result.fm}
            accentColor="#06b6d4"
            accentSoft="#67e8f9"
            carrierColor="#f59e0b"
            sharedMaxOffsetHz={sharedMaxOffsetHz}
            carrierAmpV={cfg.carrierAmpV}
          />
        )}
        {(viewMode === 'compare' || viewMode === 'pm') && (
          <BesselStemChart
            summary={result.pm}
            accentColor="#a78bfa"
            accentSoft="#ddd6fe"
            carrierColor="#f59e0b"
            sharedMaxOffsetHz={sharedMaxOffsetHz}
            carrierAmpV={cfg.carrierAmpV}
          />
        )}
      </div>

      {/* 3. Carson's Rule vs. Selected Bandwidth Power Comparison Table */}
      <div className="rounded-xl border border-slate-800 bg-[#070b16] p-3.5 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h4 className="font-display text-base font-bold text-white sm:text-lg">
              FM vs. PM Power Distribution &amp; Carson’s Rule Comparison
            </h4>
            {compactMobileMode ? (
              <p className="mt-1 text-xs sm:text-sm text-slate-400">
                Compare how much signal power fits inside your filter bandwidth (B_spec) versus Carson’s 98% rule.
                {onOpenMaths && (
                  <>
                    {' '}
                    <button
                      type="button"
                      onClick={onOpenMaths}
                      className="font-semibold text-cyan-300 hover:text-cyan-200 cursor-pointer"
                    >
                      See formulas in Maths →
                    </button>
                  </>
                )}
              </p>
            ) : (
              <p className="mt-1 text-sm text-slate-400">
                Exact power sum computed from <MathFormula latex="P_n = P_{\text{total}} J_n^2(\beta)" className="text-slate-200" /> inside{' '}
                <MathFormula latex="|n| f_m \le B_{\text{spec}}/2" className="text-emerald-300" /> versus Carson’s prediction{' '}
                <MathFormula latex="B_T = 2(\Delta f + f_m)" className="text-amber-300" />.
              </p>
            )}
          </div>
        </div>

        {/* Visual Power Progress Indicators */}
        <div className="grid gap-3 md:grid-cols-2">
          {[result.fm, result.pm].map((s) => {
            const meetsCarson = s.selectedBandwidthHz >= s.carsonBandwidthHz - 1;
            return (
              <div key={s.scheme} className="min-w-0 rounded-lg border border-slate-800 bg-[#0b1120] p-3.5 sm:p-4">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className={`font-semibold ${s.scheme === 'fm' ? 'text-cyan-300' : 'text-violet-300'}`}>
                    {s.scheme.toUpperCase()} Power Captured in B_spec ({formatFreqHz(s.selectedBandwidthHz)})
                  </span>
                  <span className="shrink-0 font-mono font-bold text-white tabular-nums">
                    {s.powerInsidePct.toFixed(2)}%
                  </span>
                </div>
                <div className="mt-2.5 h-3 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full transition-all duration-200 ${
                      s.powerInsidePct >= 98 ? 'bg-emerald-400' : s.powerInsidePct >= 85 ? 'bg-amber-400' : 'bg-rose-400'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(0, s.powerInsidePct))}%` }}
                  />
                </div>
                <div className="mt-2.5 flex flex-wrap justify-between gap-2 font-mono text-xs text-slate-400 tabular-nums">
                  <span>
                    Carson BT = {formatFreqHz(s.carsonBandwidthHz)} ({s.carsonPowerPct.toFixed(2)}% power)
                  </span>
                  <span className={meetsCarson ? 'text-emerald-300' : 'text-amber-300'}>
                    {meetsCarson ? 'B_spec ≥ Carson BT' : 'B_spec < Carson BT (clips sidebands)'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Required Comparison Table */}
        <div className="overflow-x-auto rounded-lg border border-slate-800">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#0b1120] text-slate-200">
              <tr>
                <th className="px-3.5 sm:px-4 py-3 font-semibold">Parameter</th>
                <th className="px-3.5 sm:px-4 py-3 text-right font-semibold text-cyan-300">FM</th>
                <th className="px-3.5 sm:px-4 py-3 text-right font-semibold text-violet-300">PM</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 bg-[#060913] font-mono tabular-nums">
              <tr>
                <td className="px-3.5 sm:px-4 py-2.5 font-sans text-slate-300">Modulation index (β)</td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right text-cyan-200">{result.fm.modIndex.toFixed(3)}</td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right text-violet-200">{result.pm.modIndex.toFixed(3)}</td>
              </tr>
              <tr>
                <td className="px-3.5 sm:px-4 py-2.5 font-sans text-slate-300">Maximum frequency deviation (Δf)</td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right text-slate-100">{formatFreqHz(result.fm.peakFreqDeviationHz)}</td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right text-slate-100">{formatFreqHz(result.pm.peakFreqDeviationHz)}</td>
              </tr>
              <tr>
                <td className="px-3.5 sm:px-4 py-2.5 font-sans text-slate-300">Message frequency (fm)</td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right text-slate-100">{formatFreqHz(result.fm.messageFreqHz)}</td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right text-slate-100">{formatFreqHz(result.pm.messageFreqHz)}</td>
              </tr>
              <tr>
                <td className="px-3.5 sm:px-4 py-2.5 font-sans text-slate-300">Carson bandwidth BT = 2(Δf + fm)</td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right text-amber-300">
                  {formatFreqHz(result.fm.carsonBandwidthHz)} ({result.fm.carsonPowerPct.toFixed(2)}% pwr)
                </td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right text-amber-300">
                  {formatFreqHz(result.pm.carsonBandwidthHz)} ({result.pm.carsonPowerPct.toFixed(2)}% pwr)
                </td>
              </tr>
              <tr>
                <td className="px-3.5 sm:px-4 py-2.5 font-sans text-slate-300">Selected bandwidth (B_spec)</td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right text-slate-100">{formatFreqHz(result.fm.selectedBandwidthHz)}</td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right text-slate-100">{formatFreqHz(result.pm.selectedBandwidthHz)}</td>
              </tr>
              <tr>
                <td className="px-3.5 sm:px-4 py-2.5 font-sans text-slate-300">Total signal power (P_total)</td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right text-slate-100">{result.fm.totalPowerW.toFixed(4)} W</td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right text-slate-100">{result.pm.totalPowerW.toFixed(4)} W</td>
              </tr>
              <tr>
                <td className="px-3.5 sm:px-4 py-2.5 font-sans text-slate-300">Power inside bandwidth (P_in)</td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right text-emerald-300">{result.fm.powerInsideW.toFixed(4)} W</td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right text-emerald-300">{result.pm.powerInsideW.toFixed(4)} W</td>
              </tr>
              <tr>
                <td className="px-3.5 sm:px-4 py-2.5 font-sans text-slate-300">Power outside bandwidth (P_out)</td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right text-rose-300">{result.fm.powerOutsideW.toFixed(4)} W</td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right text-rose-300">{result.pm.powerOutsideW.toFixed(4)} W</td>
              </tr>
              <tr>
                <td className="px-3.5 sm:px-4 py-2.5 font-sans text-slate-300">Percentage power inside B_spec</td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right font-semibold text-emerald-300">
                  {result.fm.powerInsidePct.toFixed(2)}%
                </td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right font-semibold text-emerald-300">
                  {result.pm.powerInsidePct.toFixed(2)}%
                </td>
              </tr>
              <tr>
                <td className="px-3.5 sm:px-4 py-2.5 font-sans text-slate-300">Significant sidebands (|Jn| ≥ 0.01)</td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right text-slate-200">
                  n ≤ {result.fm.significantMaxOrder} · BW = {formatFreqHz(result.fm.significantBandwidthHz)}
                </td>
                <td className="px-3.5 sm:px-4 py-2.5 text-right text-slate-200">
                  n ≤ {result.pm.significantMaxOrder} · BW = {formatFreqHz(result.pm.significantBandwidthHz)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Individual Bessel Coefficient & Sideband Power Breakdown */}
      <div className="rounded-xl border border-slate-800 bg-[#070b16] p-3.5 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h4 className="font-display text-base sm:text-lg font-bold text-white">
              Individual Carrier &amp; Sideband Power Contributions (FM: β = {result.fm.modIndex.toFixed(2)})
            </h4>
            <p className="mt-0.5 text-sm text-slate-400">
              Each sideband pair (fc ± n·fm) carries power 2·P_total·Jn²(β). PM shares identical magnitudes |Jn(β)| when β_PM = β_FM with an extra n·90° phase shift.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileContributionsOpen((v) => !v)}
              aria-expanded={mobileContributionsOpen}
              className="min-h-[40px] whitespace-nowrap shrink-0 rounded-md border border-slate-700 bg-[#0b1120] px-3 py-1.5 text-xs font-semibold text-cyan-300 md:hidden cursor-pointer"
            >
              {mobileContributionsOpen ? 'Hide Table' : 'Show Sideband Table'}
            </button>
            {result.fm.pairRows.length > 10 && (
              <button
                type="button"
                onClick={() => setShowTableOrderCap((prev) => (prev === 12 ? 30 : 12))}
                className={`${mobileContributionsOpen ? 'inline-flex' : 'hidden'} md:inline-flex min-h-[40px] items-center whitespace-nowrap shrink-0 rounded-md border border-slate-700 bg-[#0b1120] px-3 py-1.5 text-xs sm:text-sm text-slate-200 hover:border-slate-500 cursor-pointer`}
              >
                {showTableOrderCap === 12 ? 'Show all computed orders' : 'Show first 12 orders'}
              </button>
            )}
          </div>
        </div>

        <div className={`${mobileContributionsOpen ? 'block' : 'hidden'} md:block overflow-x-auto rounded-lg border border-slate-800`}>
          <table className="w-full text-left text-sm">
            <thead className="bg-[#0b1120] text-slate-200">
              <tr>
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
            <tbody className="divide-y divide-slate-800/80 bg-[#060913] font-mono tabular-nums">
              {result.fm.pairRows.slice(0, showTableOrderCap + 1).map((row) => (
                <tr key={row.order} className={row.isSignificant ? '' : 'opacity-55'}>
                  <td className="px-3.5 py-2 text-slate-200">
                    {row.order === 0 ? '0 (Carrier)' : `±${row.order}`}
                  </td>
                  <td className="px-3.5 py-2 text-slate-300">
                    {row.order === 0
                      ? formatFreqHz(row.freqUpperHz)
                      : `${formatFreqHz(row.freqLowerHz)} / ${formatFreqHz(row.freqUpperHz)}`}
                  </td>
                  <td className="px-3.5 py-2 text-right text-cyan-300">{row.besselJn.toFixed(4)}</td>
                  <td className="px-3.5 py-2 text-right text-slate-200">{row.lineAmplitudeV.toFixed(4)} V</td>
                  <td className="px-3.5 py-2 text-right text-slate-200">{row.pairPowerW.toFixed(4)} W</td>
                  <td className="px-3.5 py-2 text-right text-slate-200">{row.pairPowerPct.toFixed(2)}%</td>
                  <td className="px-3.5 py-2 text-right text-amber-300">{row.cumulativePowerPct.toFixed(2)}%</td>
                  <td className="px-3.5 py-2 text-center">
                    <span
                      className={`inline-block rounded px-2 py-0.5 text-xs ${
                        row.insideSelectedBw
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-slate-800 text-slate-400'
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
