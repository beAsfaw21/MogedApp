import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  Mountain,
  RadioTower,
  RefreshCw,
  Target,
} from 'lucide-react';
import { useChartTheme } from '../../context/ThemeContext';
import {
  convertDbmToUnit,
  convertTxPowerToDbm,
  createDefaultRadioLinkConfig,
  ENGINEERING_CHALLENGES,
  FREQUENCY_PRESETS,
  runRadioLinkBudgetLab,
  type LinkBlockId,
  type LinkPowerUnit,
  type PropagationModelId,
  type RadioLinkConfig,
} from '../../simulation-engine/radioLinkBudgetLab';
import { MathFormula } from '../ui/MathFormula';
import { ParameterSlider } from '../ui/ParameterSlider';

export interface RadioLinkBudgetLabPanelProps {
  compactMobileMode?: boolean;
}

const BLOCK_ORDER: LinkBlockId[] = ['tx', 'tx-ant', 'channel', 'rx-ant', 'rx'];

const PROPAGATION_MODELS: Array<{ id: PropagationModelId; label: string; desc: string }> = [
  { id: 'free-space', label: 'Free-Space (Friis)', desc: 'Ideal unobstructed LOS (R⁻²)' },
  { id: 'log-distance', label: 'Log-Distance', desc: 'Adjustable exponent n + shadowing' },
  { id: 'two-ray', label: 'Two-Ray Ground', desc: 'Direct + ground reflection fringes' },
  { id: 'rayleigh', label: 'Rayleigh Fading', desc: 'NLOS multipath deep fades' },
  { id: 'rician', label: 'Rician Fading', desc: 'LOS + scattered K-factor' },
];

export function RadioLinkBudgetLabPanel({
  compactMobileMode = false,
}: RadioLinkBudgetLabPanelProps = {}) {
  const chart = useChartTheme();
  const [config, setConfig] = useState<RadioLinkConfig>(() => createDefaultRadioLinkConfig());
  const [selectedBlock, setSelectedBlock] = useState<LinkBlockId>('channel');
  const [powerUnit, setPowerUnit] = useState<LinkPowerUnit>('dBm');
  const [controlTab, setControlTab] = useState<'tx-freq' | 'channel-los' | 'rx-budget'>('tx-freq');

  const result = useMemo(() => runRadioLinkBudgetLab(config), [config]);

  const updateConfig = (updater: (prev: RadioLinkConfig) => RadioLinkConfig) => {
    setConfig(updater);
  };

  const applyChallenge = (challengeId: string) => {
    const ch = ENGINEERING_CHALLENGES.find((c) => c.id === challengeId);
    if (!ch) return;
    setConfig((prev) => ({
      ...prev,
      activeChallengeId: ch.id,
      freqGhz: ch.freqGhz,
      distanceKm: ch.distanceKm,
      obstacleFraction: ch.obstacleFraction,
      obstacleHeightM: ch.obstacleHeightM,
      targetFadeMarginDb: ch.minLinkMarginDb,
      includeDiffractionLoss: true,
    }));
  };

  const txValInUnit = convertDbmToUnit(config.txPowerDbm, powerUnit);
  const blockDetail = result.blocks[selectedBlock];

  // Link status badge (icon + text, never hue alone)
  const linkBadge =
    result.linkMarginDb >= config.targetFadeMarginDb && result.fresnel60Cleared && result.withinHorizon
      ? {
          label: `LINK CLOSED (+${result.linkMarginDb.toFixed(1)} dB Margin)`,
          Icon: CheckCircle2,
          cls: 'border-emerald-600/35 bg-emerald-50/70 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300',
        }
      : result.linkMarginDb > 0
        ? {
            label: !result.fresnel60Cleared
              ? `FRESNEL OBSTRUCTED (${result.clearancePct.toFixed(0)}% of r₁)`
              : !result.withinHorizon
                ? 'BEYOND 4/3-EARTH HORIZON'
                : `LOW FADE MARGIN (${result.linkMarginDb.toFixed(1)} dB)`,
            Icon: AlertTriangle,
            cls: 'border-amber-600/40 bg-amber-50/70 text-amber-800 dark:bg-amber-950/30 dark:text-amber-300',
          }
        : {
            label: `LINK DOWN (${result.linkMarginDb.toFixed(1)} dB Margin)`,
            Icon: AlertTriangle,
            cls: 'border-rose-600/40 bg-rose-50/70 text-rose-800 dark:bg-rose-950/30 dark:text-rose-300',
          };

  // 1. Received Power vs Distance SVG Geometry
  const distW = 840;
  const distH = 260;
  const dPadL = 54;
  const dPadR = 20;
  const dPadT = 22;
  const dPadB = 34;
  const dPlotW = distW - dPadL - dPadR;
  const dPlotH = distH - dPadT - dPadB;

  const curve = result.distanceCurve;
  const maxSweepKm = curve.length > 0 ? curve[curve.length - 1].distanceKm : 40;
  const minRsl = -135;
  const maxRsl = -15;

  const distToX = (km: number) => dPadL + (Math.max(0, Math.min(maxSweepKm, km)) / maxSweepKm) * dPlotW;
  const rslToY = (dbm: number) =>
    dPadT + ((maxRsl - Math.max(minRsl, Math.min(maxRsl, dbm))) / (maxRsl - minRsl)) * dPlotH;

  const buildDistPath = (pick: (p: (typeof curve)[number]) => number) =>
    curve
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${distToX(p.distanceKm).toFixed(1)} ${rslToY(pick(p)).toFixed(1)}`)
      .join(' ');

  const handleDistanceGraphClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * distW;
    const frac = Math.max(0.02, Math.min(1, (relX - dPadL) / dPlotW));
    const clickedKm = Number(Math.max(0.5, frac * maxSweepKm).toFixed(1));
    updateConfig((p) => ({ ...p, distanceKm: clickedKm }));
  };

  // 2. Fresnel & 4/3-Earth Profile SVG Geometry
  const fresW = 840;
  const fresH = 215;
  const fPadL = 54;
  const fPadR = 20;
  const fPadT = 18;
  const fPadB = 30;
  const fPlotW = fresW - fPadL - fPadR;
  const fPlotH = fresH - fPadT - fPadB;

  const prof = result.fresnelProfile;
  const maxElevM = Math.max(
    65,
    ...prof.map((p) => p.fresnelUpperM + p.earthBulgeM + 8),
    config.obstacleHeightM + result.earthBulgeAtObsM + 15
  );
  const fDistToX = (km: number) => fPadL + (km / Math.max(0.1, config.distanceKm)) * fPlotW;
  const fHeightToY = (m: number) => fPadT + ((maxElevM - Math.max(0, m)) / maxElevM) * fPlotH;

  const earthPath = prof
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${fDistToX(p.distKm).toFixed(1)} ${fHeightToY(p.earthBulgeM).toFixed(1)}`)
    .join(' ');
  const losPath = prof
    .map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'} ${fDistToX(p.distKm).toFixed(1)} ${fHeightToY(
          p.losHeightM
        ).toFixed(1)}`
    )
    .join(' ');
  const fresnelUpperPath = prof
    .map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'} ${fDistToX(p.distKm).toFixed(1)} ${fHeightToY(
          p.fresnelUpperM
        ).toFixed(1)}`
    )
    .join(' ');
  const fresnelLowerPath = prof
    .map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'} ${fDistToX(p.distKm).toFixed(1)} ${fHeightToY(
          p.fresnelLowerM
        ).toFixed(1)}`
    )
    .join(' ');
  const fresnel60Path = prof
    .map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'} ${fDistToX(p.distKm).toFixed(1)} ${fHeightToY(
          p.fresnel60LowerM
        ).toFixed(1)}`
    )
    .join(' ');

  const obsDistKm = config.obstacleFraction * config.distanceKm;
  const obsX = fDistToX(obsDistKm);
  const obsBaseY = fHeightToY(result.earthBulgeAtObsM);
  const obsTopY = fHeightToY(result.earthBulgeAtObsM + config.obstacleHeightM);

  return (
    <div className="space-y-4">
      {/* Header & Status */}
      <div className="rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-white/85 dark:bg-slate-900/75 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <RadioTower className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Radio Propagation, Friis Equation & Link Budget Engineering Simulator
              </h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Design end-to-end RF links across Friis free-space, log-distance, two-ray ground, Rayleigh, and Rician channels with 4/3-Earth Fresnel clearance.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-[11px] font-semibold tabular-nums ${linkBadge.cls}`}>
              <linkBadge.Icon className="w-3.5 h-3.5" />
              {linkBadge.label}
            </span>
            <button
              type="button"
              onClick={() => setConfig(createDefaultRadioLinkConfig())}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-600 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <RefreshCw className="w-3 h-3" />
              Reset
            </button>
          </div>
        </div>

        {/* Clickable 5-Stage Link Architecture */}
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
          {BLOCK_ORDER.map((id, idx) => {
            const blk = result.blocks[id];
            const active = selectedBlock === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSelectedBlock(id)}
                className={`text-left rounded-lg border p-2.5 transition-colors ${
                  active
                    ? 'border-sky-600 bg-sky-50/90 dark:border-sky-400 dark:bg-sky-950/40'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 hover:border-slate-400'
                }`}
              >
                <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                  Stage {idx + 1}
                </div>
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {blk.title}
                </div>
                <div className="text-[11px] font-mono tabular-nums text-sky-700 dark:text-sky-300 mt-0.5 truncate">
                  {blk.headline}
                </div>
              </button>
            );
          })}
        </div>

        <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/50 px-3 py-2 text-xs text-slate-700 dark:text-slate-300">
          <span className="font-semibold text-slate-900 dark:text-slate-100">{blockDetail.title}: </span>
          {blockDetail.detail}
        </div>
      </div>

      {/* Main Workspace */}
      <div className={`grid gap-4 ${compactMobileMode ? 'grid-cols-1' : 'grid-cols-1 xl:grid-cols-12'}`}>
        {/* Controls Column */}
        <div className={`${compactMobileMode ? '' : 'xl:col-span-4'} rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-white/85 dark:bg-slate-900/75 p-4 space-y-3`}>
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
            {[
              { id: 'tx-freq', label: 'Tx & Freq' },
              { id: 'channel-los', label: 'Channel & LOS' },
              { id: 'rx-budget', label: 'Rx & Challenge' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setControlTab(t.id as typeof controlTab)}
                className={`rounded-md py-1.5 text-[11px] font-semibold transition-colors ${
                  controlTab === t.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {controlTab === 'tx-freq' && (
            <div className="space-y-3">
              {/* Power Unit Converter */}
              <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-2.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                    Transmit Power & Unit Converter
                  </span>
                  <div className="flex gap-1">
                    {(['dBm', 'dBW', 'W', 'mW'] as LinkPowerUnit[]).map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => setPowerUnit(u)}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                          powerUnit === u
                            ? 'bg-sky-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="any"
                    value={Number(txValInUnit.toFixed(powerUnit === 'W' ? 4 : 2))}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (!Number.isFinite(val)) return;
                      const nextDbm = Math.max(-10, Math.min(60, convertTxPowerToDbm(val, powerUnit)));
                      updateConfig((p) => ({ ...p, txPowerDbm: nextDbm }));
                    }}
                    className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2 py-1 text-xs font-mono tabular-nums"
                  />
                  <span className="text-xs font-mono text-slate-500 w-10">{powerUnit}</span>
                </div>

                <div className="grid grid-cols-2 gap-1 text-[10px] font-mono tabular-nums text-slate-600 dark:text-slate-400">
                  <span>{config.txPowerDbm.toFixed(2)} dBm</span>
                  <span>{result.txPowerDbw.toFixed(2)} dBW</span>
                  <span>{result.txPowerW.toFixed(4)} W</span>
                  <span>{result.txPowerMw.toFixed(1)} mW</span>
                </div>

                <ParameterSlider
                  label="Tx Power Slider"
                  value={config.txPowerDbm}
                  min={0}
                  max={50}
                  step={0.5}
                  unit=" dBm"
                  onChange={(v) => updateConfig((p) => ({ ...p, txPowerDbm: v }))}
                />
              </div>

              {/* Frequency Presets */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                  Carrier Frequency Presets (λ = {(result.wavelengthM * 100).toFixed(2)} cm)
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {FREQUENCY_PRESETS.map((fp) => (
                    <button
                      key={fp.label}
                      type="button"
                      onClick={() => updateConfig((p) => ({ ...p, freqGhz: fp.freqGhz }))}
                      className={`rounded border py-1 text-[11px] font-mono font-medium ${
                        Math.abs(config.freqGhz - fp.freqGhz) < 0.01
                          ? 'border-sky-600 bg-sky-50 text-sky-900 dark:border-sky-400 dark:bg-sky-950/40 dark:text-sky-200'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {fp.label}
                    </button>
                  ))}
                </div>
                <ParameterSlider
                  label="Carrier Frequency"
                  value={config.freqGhz}
                  min={0.1}
                  max={30}
                  step={0.1}
                  unit=" GHz"
                  onChange={(v) => updateConfig((p) => ({ ...p, freqGhz: v }))}
                />
              </div>

              <ParameterSlider
                label="Link Distance (R)"
                value={config.distanceKm}
                min={0.5}
                max={60}
                step={0.5}
                unit=" km"
                onChange={(v) => updateConfig((p) => ({ ...p, distanceKm: v }))}
              />

              <ParameterSlider
                label="Tx Antenna Gain (G_t)"
                value={config.txGainDbi}
                min={0}
                max={42}
                step={0.5}
                unit=" dBi"
                onChange={(v) => updateConfig((p) => ({ ...p, txGainDbi: v }))}
              />
              <ParameterSlider
                label="Tx Cable & Connector Loss (L_tx)"
                value={config.txCableLossDb}
                min={0}
                max={10}
                step={0.2}
                unit=" dB"
                onChange={(v) => updateConfig((p) => ({ ...p, txCableLossDb: v }))}
              />
            </div>
          )}

          {controlTab === 'channel-los' && (
            <div className="space-y-3">
              {/* Propagation Model Selector */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                  Propagation Channel Model
                </div>
                <div className="grid grid-cols-1 gap-1">
                  {PROPAGATION_MODELS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => updateConfig((p) => ({ ...p, propagationModel: m.id }))}
                      className={`flex items-center justify-between rounded border px-2.5 py-1.5 text-left text-[11px] ${
                        config.propagationModel === m.id
                          ? 'border-sky-600 bg-sky-50 text-sky-900 dark:border-sky-400 dark:bg-sky-950/40 dark:text-sky-200'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <span className="font-semibold">{m.label}</span>
                      <span className="text-[10px] opacity-80">{m.desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              {(config.propagationModel === 'log-distance' ||
                config.propagationModel === 'rayleigh') && (
                <ParameterSlider
                  label="Path-Loss Exponent (n)"
                  value={config.pathLossExponent}
                  min={2.0}
                  max={4.8}
                  step={0.1}
                  onChange={(v) => updateConfig((p) => ({ ...p, pathLossExponent: v }))}
                />
              )}

              {config.propagationModel === 'log-distance' && (
                <ParameterSlider
                  label="Shadowing Std Dev (σ)"
                  value={config.shadowingSigmaDb}
                  min={0}
                  max={10}
                  step={0.5}
                  unit=" dB"
                  onChange={(v) => updateConfig((p) => ({ ...p, shadowingSigmaDb: v }))}
                />
              )}

              {config.propagationModel === 'rician' && (
                <ParameterSlider
                  label="Rician K-Factor"
                  value={config.ricianKDb}
                  min={0}
                  max={20}
                  step={0.5}
                  unit=" dB"
                  onChange={(v) => updateConfig((p) => ({ ...p, ricianKDb: v }))}
                />
              )}

              {/* Tower Heights & Obstacle Fresnel Geometry */}
              <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-2.5 space-y-2">
                <div className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                  4/3-Earth & First Fresnel Geometry
                </div>
                <ParameterSlider
                  label="Tx Tower Height (h_t)"
                  value={config.txHeightM}
                  min={3}
                  max={140}
                  step={1}
                  unit=" m"
                  onChange={(v) => updateConfig((p) => ({ ...p, txHeightM: v }))}
                />
                <ParameterSlider
                  label="Rx Tower Height (h_r)"
                  value={config.rxHeightM}
                  min={3}
                  max={140}
                  step={1}
                  unit=" m"
                  onChange={(v) => updateConfig((p) => ({ ...p, rxHeightM: v }))}
                />
                <ParameterSlider
                  label="Obstacle Height"
                  value={config.obstacleHeightM}
                  min={0}
                  max={120}
                  step={1}
                  unit=" m"
                  onChange={(v) => updateConfig((p) => ({ ...p, obstacleHeightM: v }))}
                />
                <ParameterSlider
                  label="Obstacle Position (d₁ / R)"
                  value={config.obstacleFraction}
                  min={0.1}
                  max={0.9}
                  step={0.05}
                  onChange={(v) => updateConfig((p) => ({ ...p, obstacleFraction: v }))}
                />
                <label className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300">
                  <span>Include Knife-Edge Diffraction Loss</span>
                  <input
                    type="checkbox"
                    checked={config.includeDiffractionLoss}
                    onChange={(e) =>
                      updateConfig((p) => ({ ...p, includeDiffractionLoss: e.target.checked }))
                    }
                  />
                </label>
              </div>

              <ParameterSlider
                label="Atmospheric / Rain Loss"
                value={config.atmosphericLossDb}
                min={0}
                max={15}
                step={0.2}
                unit=" dB"
                onChange={(v) => updateConfig((p) => ({ ...p, atmosphericLossDb: v }))}
              />
              <ParameterSlider
                label="Polarization Misalignment (ψ)"
                value={config.polarizationMismatchDeg}
                min={0}
                max={85}
                step={1}
                unit="°"
                onChange={(v) => updateConfig((p) => ({ ...p, polarizationMismatchDeg: v }))}
              />
            </div>
          )}

          {controlTab === 'rx-budget' && (
            <div className="space-y-3">
              <ParameterSlider
                label="Rx Antenna Gain (G_r)"
                value={config.rxGainDbi}
                min={0}
                max={42}
                step={0.5}
                unit=" dBi"
                onChange={(v) => updateConfig((p) => ({ ...p, rxGainDbi: v }))}
              />
              <ParameterSlider
                label="Rx Cable Loss (L_rx)"
                value={config.rxCableLossDb}
                min={0}
                max={10}
                step={0.2}
                unit=" dB"
                onChange={(v) => updateConfig((p) => ({ ...p, rxCableLossDb: v }))}
              />
              <ParameterSlider
                label="Receiver Noise Figure (NF)"
                value={config.rxNoiseFigureDb}
                min={0.5}
                max={14}
                step={0.5}
                unit=" dB"
                onChange={(v) => updateConfig((p) => ({ ...p, rxNoiseFigureDb: v }))}
              />
              <ParameterSlider
                label="Receiver Bandwidth (B)"
                value={config.rxBandwidthMhz}
                min={0.1}
                max={100}
                step={0.5}
                unit=" MHz"
                onChange={(v) => updateConfig((p) => ({ ...p, rxBandwidthMhz: v }))}
              />
              <ParameterSlider
                label="Required Fade Margin"
                value={config.targetFadeMarginDb}
                min={3}
                max={35}
                step={1}
                unit=" dB"
                onChange={(v) => updateConfig((p) => ({ ...p, targetFadeMarginDb: v }))}
              />

              <label className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300">
                <span>Manual Sensitivity Override</span>
                <input
                  type="checkbox"
                  checked={config.manualSensitivityOverride}
                  onChange={(e) =>
                    updateConfig((p) => ({
                      ...p,
                      manualSensitivityOverride: e.target.checked,
                      rxSensitivityDbm: Math.round(result.effectiveSensitivityDbm),
                    }))
                  }
                />
              </label>

              {config.manualSensitivityOverride ? (
                <ParameterSlider
                  label="Receiver Sensitivity (S_min)"
                  value={config.rxSensitivityDbm}
                  min={-125}
                  max={-50}
                  step={1}
                  unit=" dBm"
                  onChange={(v) => updateConfig((p) => ({ ...p, rxSensitivityDbm: v }))}
                />
              ) : (
                <ParameterSlider
                  label="Required Demod SNR"
                  value={config.requiredSnrDb}
                  min={3}
                  max={28}
                  step={0.5}
                  unit=" dB"
                  onChange={(v) => updateConfig((p) => ({ ...p, requiredSnrDb: v }))}
                />
              )}

              {/* Engineering Design Challenges */}
              <div className="rounded-lg border border-sky-300/60 dark:border-sky-700/60 bg-sky-50/40 dark:bg-sky-950/20 p-2.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-sky-900 dark:text-sky-200">
                    <Target className="w-3.5 h-3.5" />
                    Engineering Design Challenges
                  </span>
                  {config.activeChallengeId && (
                    <button
                      type="button"
                      onClick={() => updateConfig((p) => ({ ...p, activeChallengeId: null }))}
                      className="text-[10px] underline text-slate-500"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <div className="space-y-1.5">
                  {ENGINEERING_CHALLENGES.map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => applyChallenge(ch.id)}
                      className={`w-full text-left rounded border p-2 text-[11px] transition-colors ${
                        config.activeChallengeId === ch.id
                          ? 'border-sky-600 bg-white dark:bg-slate-900'
                          : 'border-slate-200 dark:border-slate-700 bg-white/60 dark:bg-slate-900/40'
                      }`}
                    >
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {ch.title}
                      </div>
                      <div className="text-[10px] text-slate-600 dark:text-slate-400 mt-0.5">
                        {ch.description}
                      </div>
                    </button>
                  ))}
                </div>

                {result.challengeStatus.active && (
                  <div className="pt-1 space-y-1">
                    <div
                      className={`text-xs font-semibold ${
                        result.challengeStatus.passed
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : 'text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {result.challengeStatus.passed
                        ? 'DESIGN PASSED ALL CONSTRAINTS'
                        : 'ADJUST DESIGN TO SATISFY ALL CONSTRAINTS:'}
                    </div>
                    {result.challengeStatus.checks.map((chk) => (
                      <div
                        key={chk.label}
                        className="flex items-center justify-between text-[11px] font-mono tabular-nums"
                      >
                        <span className={chk.passed ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'}>
                          {chk.passed ? 'PASS' : 'FAIL'} · {chk.label}
                        </span>
                        <span className="text-slate-600 dark:text-slate-400">{chk.detail}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-2.5">
            <MathFormula
              latex="P_r = P_t G_t G_r \left(\frac{\lambda}{4\pi R}\right)^2, \quad r_1 = \sqrt{\frac{\lambda d_1 d_2}{d_1+d_2}}"
              displayMode={false}
            />
          </div>
        </div>

        {/* Visuals Column */}
        <div className={`${compactMobileMode ? '' : 'xl:col-span-8'} space-y-4`}>
          {/* 1. Central Clickable Received Power vs Distance Plot */}
          <div className="rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-white/85 dark:bg-slate-900/75 p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                  <Compass className="w-3.5 h-3.5 text-sky-600" />
                  Received Power (P_r / RSL) vs Distance — Click graph to set distance R
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Distinguishes average channel path loss (solid) from instantaneous multipath/two-ray fading (cyan) and ideal Friis reference (dashed).
                </p>
              </div>
              <div className="text-xs font-mono tabular-nums text-slate-700 dark:text-slate-200">
                R = {config.distanceKm.toFixed(1)} km · Avg RSL = {result.avgRslDbm.toFixed(1)} dBm · Inst = {result.instRslDbm.toFixed(1)} dBm
              </div>
            </div>

            <svg
              viewBox={`0 0 ${distW} ${distH}`}
              onClick={handleDistanceGraphClick}
              className="w-full h-auto cursor-crosshair overflow-visible"
            >
              {[-120, -100, -80, -60, -40, -20].map((dbm) => (
                <g key={dbm}>
                  <line
                    x1={dPadL}
                    x2={distW - dPadR}
                    y1={rslToY(dbm)}
                    y2={rslToY(dbm)}
                    stroke={chart.grid}
                    strokeDasharray="3 3"
                  />
                  <text
                    x={dPadL - 6}
                    y={rslToY(dbm) + 3}
                    textAnchor="end"
                    fontSize={10}
                    fill={chart.tick}
                    className="font-mono tabular-nums"
                  >
                    {dbm}
                  </text>
                </g>
              ))}

              {/* Receiver sensitivity threshold line */}
              <line
                x1={dPadL}
                x2={distW - dPadR}
                y1={rslToY(result.effectiveSensitivityDbm)}
                y2={rslToY(result.effectiveSensitivityDbm)}
                stroke="#e11d48"
                strokeWidth={1.3}
                strokeDasharray="5 3"
              />
              <text
                x={distW - dPadR - 4}
                y={rslToY(result.effectiveSensitivityDbm) - 5}
                textAnchor="end"
                fontSize={9.5}
                fill="#e11d48"
                className="font-mono font-semibold"
              >
                Sensitivity S_min ({result.effectiveSensitivityDbm.toFixed(1)} dBm)
              </text>

              {/* Friis Free-Space Baseline */}
              <path
                d={buildDistPath((p) => p.friisRslDbm)}
                fill="none"
                stroke={chart.traceSecondary}
                strokeWidth={1.3}
                strokeDasharray="4 3"
              />

              {/* Instantaneous Faded RSL */}
              {config.propagationModel !== 'free-space' && (
                <path
                  d={buildDistPath((p) => p.instRslDbm)}
                  fill="none"
                  stroke={chart.traceDemod}
                  strokeWidth={1.3}
                  opacity={0.78}
                />
              )}

              {/* Average RSL */}
              <path
                d={buildDistPath((p) => p.avgRslDbm)}
                fill="none"
                stroke={chart.tracePrimary}
                strokeWidth={2.2}
              />

              {/* Selected Distance Vertical Marker */}
              <line
                x1={distToX(config.distanceKm)}
                x2={distToX(config.distanceKm)}
                y1={dPadT}
                y2={distH - dPadB}
                stroke={chart.carrierMarker}
                strokeWidth={1.4}
              />
              <circle
                cx={distToX(config.distanceKm)}
                cy={rslToY(result.avgRslDbm)}
                r={4.5}
                fill={chart.carrierMarker}
              />

              {[0, 0.25, 0.5, 0.75, 1].map((f) => (
                <text
                  key={f}
                  x={dPadL + f * dPlotW}
                  y={distH - 10}
                  textAnchor="middle"
                  fontSize={10}
                  fill={chart.tick}
                  className="font-mono tabular-nums"
                >
                  {(f * maxSweepKm).toFixed(1)} km
                </text>
              ))}
            </svg>
          </div>

          {/* 2. First Fresnel Zone & 4/3-Earth Curvature Elevation Profile */}
          <div className="rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-white/85 dark:bg-slate-900/75 p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                <Mountain className="w-3.5 h-3.5 text-sky-600" />
                4/3-Earth Horizon & First Fresnel Zone Clearance Profile
              </div>
              <div className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300">
                r₁ = {result.fresnelR1AtObsM.toFixed(1)} m · Clearance = {result.clearancePct.toFixed(0)}% ({result.clearanceMeters.toFixed(1)} m) · Horizon = {result.radioHorizonKm.toFixed(1)} km
              </div>
            </div>

            <svg viewBox={`0 0 ${fresW} ${fresH}`} className="w-full h-auto overflow-visible">
              {/* 4/3-Earth bulge */}
              <path d={earthPath} fill="none" stroke={chart.tick} strokeWidth={1.4} />
              {/* 100% Fresnel Ellipsoid */}
              <path d={fresnelUpperPath} fill="none" stroke={chart.bwShadeStroke} strokeWidth={1.3} />
              <path d={fresnelLowerPath} fill="none" stroke={chart.bwShadeStroke} strokeWidth={1.3} />
              {/* 60% Minimum Clearance Boundary */}
              <path
                d={fresnel60Path}
                fill="none"
                stroke="#f59e0b"
                strokeWidth={1.3}
                strokeDasharray="4 3"
              />
              {/* Straight LOS Ray */}
              <path d={losPath} fill="none" stroke={chart.tracePrimary} strokeWidth={1.8} />

              {/* Tx & Rx Towers */}
              <line
                x1={fDistToX(0)}
                x2={fDistToX(0)}
                y1={fHeightToY(0)}
                y2={fHeightToY(config.txHeightM)}
                stroke={chart.tracePrimary}
                strokeWidth={3}
              />
              <line
                x1={fDistToX(config.distanceKm)}
                x2={fDistToX(config.distanceKm)}
                y1={fHeightToY(0)}
                y2={fHeightToY(config.rxHeightM)}
                stroke={chart.tracePrimary}
                strokeWidth={3}
              />

              {/* Obstacle vertical bar */}
              <line
                x1={obsX}
                x2={obsX}
                y1={obsBaseY}
                y2={obsTopY}
                stroke={result.fresnel60Cleared ? '#10b981' : '#e11d48'}
                strokeWidth={5}
                strokeLinecap="round"
              />
              <text
                x={obsX}
                y={Math.max(fPadT + 10, obsTopY - 6)}
                textAnchor="middle"
                fontSize={9.5}
                fill={result.fresnel60Cleared ? '#047857' : '#e11d48'}
                className="font-mono font-semibold"
              >
                Obs {config.obstacleHeightM}m (+{result.earthBulgeAtObsM.toFixed(1)}m bulge)
              </text>

              {[0, 0.5, 1].map((f) => (
                <text
                  key={f}
                  x={fDistToX(f * config.distanceKm)}
                  y={fresH - 8}
                  textAnchor="middle"
                  fontSize={10}
                  fill={chart.tick}
                  className="font-mono tabular-nums"
                >
                  {(f * config.distanceKm).toFixed(1)} km
                </text>
              ))}
            </svg>
          </div>

          {/* 3. Key Metrics & Complete Link Budget Sheet */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-white/85 dark:bg-slate-900/75 p-4">
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-2">
                End-to-End Decibel Link Budget Breakdown
              </div>
              <div className="divide-y divide-slate-200/70 dark:divide-slate-700/70 text-xs">
                {result.budgetRows.map((row) => (
                  <div
                    key={row.label}
                    className={`py-1.5 flex items-center justify-between gap-2 ${
                      row.sign === '=' ? 'font-semibold text-slate-900 dark:text-slate-100' : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div>
                      <span>{row.label}</span>
                      <span className="ml-2 text-[10px] font-mono text-slate-500">({row.formula})</span>
                    </div>
                    <div className="font-mono tabular-nums whitespace-nowrap">
                      {row.sign === '=' ? '' : `${row.sign} `}
                      {row.valueDb.toFixed(2)} {row.unit}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 grid grid-cols-2 gap-2.5 content-start">
              {[
                { label: 'EIRP', value: `${result.eirpDbm.toFixed(1)} dBm`, sub: `${result.eirpWatts.toFixed(2)} W` },
                { label: 'FSPL', value: `${result.fsplDb.toFixed(1)} dB`, sub: `f = ${config.freqGhz} GHz` },
                { label: 'Avg Path Loss', value: `${result.totalAvgPathLossDb.toFixed(1)} dB`, sub: `Diff ${result.diffractionLossDb.toFixed(1)} dB` },
                { label: 'Received Power', value: `${result.avgRslDbm.toFixed(1)} dBm`, sub: `${(result.avgRslWatts * 1e9).toFixed(2)} nW` },
                { label: 'Pre-Det SNR', value: `${result.preDetectionSnrDb.toFixed(1)} dB`, sub: `Floor ${result.noiseFloorDbm.toFixed(1)} dBm` },
                { label: 'Link Margin', value: `${result.linkMarginDb.toFixed(1)} dB`, sub: `Target ${config.targetFadeMarginDb} dB` },
              ].map((m) => (
                <div
                  key={m.label}
                  className="rounded-lg border border-slate-200/80 dark:border-slate-700/80 bg-white/85 dark:bg-slate-900/75 p-2.5"
                >
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">{m.label}</div>
                  <div className="text-sm font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                    {m.value}
                  </div>
                  <div className="text-[10px] font-mono tabular-nums text-slate-500">{m.sub}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
