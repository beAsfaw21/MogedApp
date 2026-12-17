import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  Mountain,
  RadioTower,
  RefreshCw,
} from 'lucide-react';
import { useChartTheme } from '../../context/ThemeContext';
import {
  createDefaultRadioLinkConfig,
  FREQUENCY_PRESETS,
  runRadioLinkBudgetLab,
  type RadioLinkConfig,
  type RadioPropagationMode,
} from '../../simulation-engine/radioLinkBudgetLab';
import { MathFormula } from '../ui/MathFormula';
import { ParameterSlider } from '../ui/ParameterSlider';

export interface RadioLinkBudgetLabPanelProps {
  compactMobileMode?: boolean;
}

export function RadioLinkBudgetLabPanel({
  compactMobileMode = false,
}: RadioLinkBudgetLabPanelProps = {}) {
  const chart = useChartTheme();
  const [config, setConfig] = useState<RadioLinkConfig>(() => createDefaultRadioLinkConfig());
  const [hoveredCurveIdx, setHoveredCurveIdx] = useState<number | null>(null);

  const result = useMemo(() => runRadioLinkBudgetLab(config), [config]);

  const setMode = (mode: RadioPropagationMode) => {
    setConfig((prev) => ({ ...prev, mode }));
  };

  // 1. Free-Space Path Loss & Received Power vs Distance SVG Geometry
  const distW = 820;
  const distH = compactMobileMode ? 225 : 265;
  const dPadL = 58;
  const dPadR = 54;
  const dPadT = 22;
  const dPadB = 34;
  const dPlotW = distW - dPadL - dPadR;
  const dPlotH = distH - dPadT - dPadB;

  const curve = result.distanceCurve;
  const maxSweepKm = curve.length > 0 ? curve[curve.length - 1].distanceKm : 40;
  const minRsl = -125;
  const maxRsl = 5;
  const minFspl = 60;
  const maxFspl = 165;

  const distToX = (km: number) =>
    dPadL + (Math.max(0, Math.min(maxSweepKm, km)) / maxSweepKm) * dPlotW;
  const rslToY = (dbm: number) =>
    dPadT + ((maxRsl - Math.max(minRsl, Math.min(maxRsl, dbm))) / (maxRsl - minRsl)) * dPlotH;
  const fsplToY = (db: number) =>
    dPadT + ((maxFspl - Math.max(minFspl, Math.min(maxFspl, db))) / (maxFspl - minFspl)) * dPlotH;

  const receivedPath = curve
    .map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'} ${distToX(p.distanceKm).toFixed(1)} ${rslToY(p.receivedPowerDbm).toFixed(1)}`
    )
    .join(' ');

  const fsplPath = curve
    .map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'} ${distToX(p.distanceKm).toFixed(1)} ${fsplToY(p.fsplDb).toFixed(1)}`
    )
    .join(' ');

  const handleDistanceGraphClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * distW;
    const frac = Math.max(0.02, Math.min(1, (relX - dPadL) / dPlotW));
    const clickedKm = Number(Math.max(0.5, frac * maxSweepKm).toFixed(1));
    setConfig((p) => ({ ...p, distanceKm: clickedKm }));
  };

  // 2. First Fresnel Zone Clearance Profile SVG Geometry
  const fresW = 820;
  const fresH = compactMobileMode ? 225 : 265;
  const fPadL = 54;
  const fPadR = 24;
  const fPadT = 22;
  const fPadB = 34;
  const fPlotW = fresW - fPadL - fPadR;
  const fPlotH = fresH - fPadT - fPadB;

  const prof = result.fresnelProfile;
  const maxElevM = Math.max(
    75,
    ...prof.map((p) => p.fresnelUpperM + 10),
    config.obstacleHeightM + 16
  );
  const minElevM = Math.min(0, ...prof.map((p) => p.fresnelLowerM - 4));
  const elevSpanM = Math.max(10, maxElevM - minElevM);

  const fDistToX = (km: number) =>
    fPadL + (km / Math.max(0.1, config.distanceKm)) * fPlotW;
  const fHeightToY = (m: number) =>
    fPadT + ((maxElevM - m) / elevSpanM) * fPlotH;

  const losPath = prof
    .map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'} ${fDistToX(p.distKm).toFixed(1)} ${fHeightToY(p.losHeightM).toFixed(1)}`
    )
    .join(' ');
  const fresnelUpperPath = prof
    .map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'} ${fDistToX(p.distKm).toFixed(1)} ${fHeightToY(p.fresnelUpperM).toFixed(1)}`
    )
    .join(' ');
  const fresnelLowerPath = prof
    .map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'} ${fDistToX(p.distKm).toFixed(1)} ${fHeightToY(p.fresnelLowerM).toFixed(1)}`
    )
    .join(' ');
  const fresnel60Path = prof
    .map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'} ${fDistToX(p.distKm).toFixed(1)} ${fHeightToY(p.fresnel60LowerM).toFixed(1)}`
    )
    .join(' ');

  const fresnelEnvelopeFill =
    prof.length > 0
      ? `${prof
          .map(
            (p, i) =>
              `${i === 0 ? 'M' : 'L'} ${fDistToX(p.distKm).toFixed(1)} ${fHeightToY(p.fresnelUpperM).toFixed(1)}`
          )
          .join(' ')} ${[...prof]
          .reverse()
          .map(
            (p) =>
              `L ${fDistToX(p.distKm).toFixed(1)} ${fHeightToY(p.fresnelLowerM).toFixed(1)}`
          )
          .join(' ')} Z`
      : '';

  const obsDistKm = result.d1Km;
  const obsX = fDistToX(obsDistKm);
  const groundY = fHeightToY(0);
  const obsTopY = fHeightToY(config.obstacleHeightM);
  const losObsY = fHeightToY(result.losHeightAtObsM);

  const clearanceBadge = result.fresnel60Cleared
    ? {
        Icon: CheckCircle2,
        label: `CLEAR (${result.clearancePct.toFixed(0)}% of r₁ ≥ 60%)`,
        cls: 'border-emerald-600/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
      }
    : result.clearanceMeters >= 0
      ? {
          Icon: AlertTriangle,
          label: `FRESNEL INTRUSION (${result.clearancePct.toFixed(0)}% of r₁ < 60%)`,
          cls: 'border-amber-600/40 bg-amber-500/10 text-amber-800 dark:text-amber-300',
        }
      : {
          Icon: AlertTriangle,
          label: `LOS BLOCKED (${result.clearanceMeters.toFixed(1)} m below LOS)`,
          cls: 'border-rose-600/40 bg-rose-500/10 text-rose-700 dark:text-rose-300',
        };

  const hoveredPoint =
    hoveredCurveIdx !== null && curve[hoveredCurveIdx] ? curve[hoveredCurveIdx] : null;

  return (
    <div className="space-y-4">
      {/* Header & Mechanism Mode Switcher */}
      <div className="ml-card rounded-2xl border p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <RadioTower className="w-4 h-4 text-[var(--ml-accent-text)]" aria-hidden="true" />
              <h3 className="font-display text-base font-bold text-[var(--ml-text-primary)]">
                Radio Propagation: Free-Space Path Loss &amp; First Fresnel Zone
              </h3>
            </div>
            <p className="text-xs text-[var(--ml-text-muted)] mt-0.5">
              Explore spherical wave spreading via Friis Free-Space Path Loss and line-of-sight clearance across the First Fresnel Zone ellipsoid.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="ml-segmented">
              <button
                type="button"
                data-active={config.mode === 'fspl'}
                aria-pressed={config.mode === 'fspl'}
                onClick={() => setMode('fspl')}
                className="ml-segmented-tab !min-h-[36px] !text-xs"
              >
                A. Free-Space Path Loss
              </button>
              <button
                type="button"
                data-active={config.mode === 'fresnel'}
                aria-pressed={config.mode === 'fresnel'}
                onClick={() => setMode('fresnel')}
                className="ml-segmented-tab !min-h-[36px] !text-xs"
              >
                B. First Fresnel Zone
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                setConfig((prev) => ({
                  ...createDefaultRadioLinkConfig(),
                  mode: prev.mode,
                }))
              }
              className="ml-btn-secondary !min-h-[36px] !px-3 text-xs"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Reset
            </button>
          </div>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className={`grid gap-4 ${compactMobileMode ? 'grid-cols-1' : 'grid-cols-1 xl:grid-cols-12'}`}>
        {/* Controls Column */}
        <div className={`${compactMobileMode ? '' : 'xl:col-span-4'} ml-card rounded-2xl border p-4 space-y-3.5`}>
          {/* Shared Frequency & Distance Controls */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-[var(--ml-text-primary)]">
              <span>Carrier Frequency Presets</span>
              <span className="font-mono text-[11px] text-[var(--ml-text-muted)] tabular-nums">
                λ = {(result.wavelengthM * 100).toFixed(2)} cm
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {FREQUENCY_PRESETS.map((fp) => {
                const active = Math.abs(config.freqGhz - fp.freqGhz) < 0.01;
                return (
                  <button
                    key={fp.label}
                    type="button"
                    onClick={() => setConfig((p) => ({ ...p, freqGhz: fp.freqGhz }))}
                    aria-pressed={active}
                    className={`rounded-lg border py-1.5 text-[11px] font-mono font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]'
                        : 'border-[var(--ml-border)] bg-[var(--ml-bg-surface)] text-[var(--ml-text-body)] hover:border-[var(--ml-border-strong)]'
                    }`}
                  >
                    {fp.label}
                  </button>
                );
              })}
            </div>
            <ParameterSlider
              label="Carrier Frequency (f)"
              value={config.freqGhz}
              min={0.1}
              max={30}
              step={0.1}
              defaultValue={2.4}
              unit="GHz"
              precision={1}
              hint={`${result.freqMhz.toFixed(0)} MHz`}
              onChange={(v) => setConfig((p) => ({ ...p, freqGhz: v }))}
            />
          </div>

          <ParameterSlider
            label="Link Distance (R)"
            value={config.distanceKm}
            min={0.5}
            max={60}
            step={0.5}
            defaultValue={10}
            unit="km"
            precision={1}
            onChange={(v) => setConfig((p) => ({ ...p, distanceKm: v }))}
          />

          {config.mode === 'fspl' ? (
            <div className="space-y-3 pt-1 border-t border-[var(--ml-border-subtle)]">
              <ParameterSlider
                label="Transmit Power (P_t)"
                value={config.txPowerDbm}
                min={0}
                max={50}
                step={0.5}
                defaultValue={24}
                unit="dBm"
                precision={1}
                hint={`${result.txPowerW.toFixed(3)} W`}
                onChange={(v) => setConfig((p) => ({ ...p, txPowerDbm: v }))}
              />
              <ParameterSlider
                label="Tx Antenna Gain (G_t)"
                value={config.txGainDbi}
                min={0}
                max={42}
                step={0.5}
                defaultValue={18}
                unit="dBi"
                precision={1}
                onChange={(v) => setConfig((p) => ({ ...p, txGainDbi: v }))}
              />
              <ParameterSlider
                label="Rx Antenna Gain (G_r)"
                value={config.rxGainDbi}
                min={0}
                max={42}
                step={0.5}
                defaultValue={18}
                unit="dBi"
                precision={1}
                onChange={(v) => setConfig((p) => ({ ...p, rxGainDbi: v }))}
              />

              <div className="ml-panel rounded-xl border p-3">
                <MathFormula
                  latex="\text{FSPL}_{\text{dB}} = 32.44 + 20\log_{10}(d_{\text{km}}) + 20\log_{10}(f_{\text{MHz}})"
                  displayMode={false}
                />
                <div className="mt-2">
                  <MathFormula
                    latex="P_r\text{ (dBm)} = P_t + G_t + G_r - \text{FSPL}_{\text{dB}}"
                    displayMode={false}
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3 pt-1 border-t border-[var(--ml-border-subtle)]">
              <ParameterSlider
                label="Tx Antenna Height (h_t)"
                value={config.txHeightM}
                min={3}
                max={140}
                step={1}
                defaultValue={45}
                unit="m"
                precision={0}
                onChange={(v) => setConfig((p) => ({ ...p, txHeightM: v }))}
              />
              <ParameterSlider
                label="Rx Antenna Height (h_r)"
                value={config.rxHeightM}
                min={3}
                max={140}
                step={1}
                defaultValue={40}
                unit="m"
                precision={0}
                onChange={(v) => setConfig((p) => ({ ...p, rxHeightM: v }))}
              />
              <ParameterSlider
                label="Obstacle Position (d₁ / R)"
                value={config.obstacleFraction}
                min={0.1}
                max={0.9}
                step={0.05}
                defaultValue={0.5}
                precision={2}
                hint={`d₁ = ${result.d1Km.toFixed(1)} km · d₂ = ${result.d2Km.toFixed(1)} km`}
                onChange={(v) => setConfig((p) => ({ ...p, obstacleFraction: v }))}
              />
              <ParameterSlider
                label="Obstacle Height"
                value={config.obstacleHeightM}
                min={0}
                max={120}
                step={1}
                defaultValue={22}
                unit="m"
                precision={0}
                onChange={(v) => setConfig((p) => ({ ...p, obstacleHeightM: v }))}
              />

              <div className="ml-panel rounded-xl border p-3">
                <MathFormula
                  latex="r_1 = \sqrt{\frac{\lambda\,d_1 d_2}{d_1 + d_2}}, \qquad \text{Clearance Target} \ge 0.6\,r_1"
                  displayMode={false}
                />
              </div>
            </div>
          )}
        </div>

        {/* Visualization & Readouts Column */}
        <div className={`${compactMobileMode ? '' : 'xl:col-span-8'} space-y-4`}>
          {config.mode === 'fspl' ? (
            <>
              <div className="ml-card rounded-2xl border p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-[var(--ml-text-primary)]">
                      <Compass className="w-4 h-4 text-[var(--ml-accent-text)]" aria-hidden="true" />
                      Free-Space Path Loss &amp; Friis Received Power vs. Distance
                    </div>
                    <p className="text-xs text-[var(--ml-text-muted)]">
                      Click anywhere along the plot to update distance <span className="font-mono">R</span>. Doubling distance adds +6.02 dB of spreading loss.
                    </p>
                  </div>
                  <div className="font-mono text-xs tabular-nums text-[var(--ml-text-primary)]">
                    {hoveredPoint
                      ? `Hover R = ${hoveredPoint.distanceKm.toFixed(1)} km · FSPL = ${hoveredPoint.fsplDb.toFixed(1)} dB · P_r = ${hoveredPoint.receivedPowerDbm.toFixed(1)} dBm`
                      : `R = ${config.distanceKm.toFixed(1)} km · FSPL = ${result.fsplDb.toFixed(2)} dB · P_r = ${result.receivedPowerDbm.toFixed(2)} dBm`}
                  </div>
                </div>

                <div className="ml-plot rounded-xl border p-2">
                  <svg
                    viewBox={`0 0 ${distW} ${distH}`}
                    onClick={handleDistanceGraphClick}
                    onMouseMove={(e) => {
                      if (curve.length === 0) return;
                      const rect = e.currentTarget.getBoundingClientRect();
                      const relX = ((e.clientX - rect.left) / rect.width) * distW;
                      const frac = Math.max(0, Math.min(1, (relX - dPadL) / dPlotW));
                      const idx = Math.min(curve.length - 1, Math.round(frac * (curve.length - 1)));
                      setHoveredCurveIdx(idx);
                    }}
                    onMouseLeave={() => setHoveredCurveIdx(null)}
                    className="w-full h-auto cursor-crosshair overflow-visible rounded-lg"
                    style={{ background: chart.plotBg }}
                  >
                    {[-120, -100, -80, -60, -40, -20, 0].map((dbm) => (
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
                          fill={chart.tracePrimary}
                          fontFamily="monospace"
                        >
                          {dbm} dBm
                        </text>
                      </g>
                    ))}

                    {[80, 100, 120, 140, 160].map((db) => (
                      <text
                        key={db}
                        x={distW - dPadR + 6}
                        y={fsplToY(db) + 3}
                        textAnchor="start"
                        fontSize={10}
                        fill={chart.traceDemod}
                        fontFamily="monospace"
                      >
                        {db} dB
                      </text>
                    ))}

                    {/* FSPL curve */}
                    <path
                      d={fsplPath}
                      fill="none"
                      stroke={chart.traceDemod}
                      strokeWidth={1.9}
                      strokeDasharray="5 3"
                    />

                    {/* Friis Received Power curve */}
                    <path
                      d={receivedPath}
                      fill="none"
                      stroke={chart.tracePrimary}
                      strokeWidth={2.4}
                    />

                    {/* Active Distance Marker */}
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
                      cy={rslToY(result.receivedPowerDbm)}
                      r={4.5}
                      fill={chart.tracePrimary}
                      stroke={chart.plotBg}
                      strokeWidth={1.5}
                    />
                    <circle
                      cx={distToX(config.distanceKm)}
                      cy={fsplToY(result.fsplDb)}
                      r={4.5}
                      fill={chart.traceDemod}
                      stroke={chart.plotBg}
                      strokeWidth={1.5}
                    />

                    {[0, 0.25, 0.5, 0.75, 1].map((f) => (
                      <text
                        key={f}
                        x={dPadL + f * dPlotW}
                        y={distH - 10}
                        textAnchor="middle"
                        fontSize={10}
                        fill={chart.tick}
                        fontFamily="monospace"
                      >
                        {(f * maxSweepKm).toFixed(1)} km
                      </text>
                    ))}
                  </svg>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--ml-text-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="inline-block h-0.5 w-5"
                      style={{ backgroundColor: chart.tracePrimary }}
                    />
                    Received Power <span className="font-mono">P_r (dBm)</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="inline-block h-0.5 w-5 border-t-2 border-dashed"
                      style={{ borderColor: chart.traceDemod }}
                    />
                    Free-Space Path Loss <span className="font-mono">FSPL (dB)</span>
                  </span>
                </div>
              </div>

              {/* Metric Tiles */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  {
                    label: 'Free-Space Path Loss',
                    value: `${result.fsplDb.toFixed(2)} dB`,
                    sub: `${result.fsplLinear.toExponential(2)}× ratio`,
                  },
                  {
                    label: 'EIRP',
                    value: `${result.eirpDbm.toFixed(1)} dBm`,
                    sub: `P_t + G_t`,
                  },
                  {
                    label: 'Received Power (P_r)',
                    value: `${result.receivedPowerDbm.toFixed(2)} dBm`,
                    sub: `${(result.receivedPowerWatts * 1e9).toFixed(2)} nW`,
                  },
                  {
                    label: 'Wavelength (λ = c/f)',
                    value: `${(result.wavelengthM * 100).toFixed(2)} cm`,
                    sub: `f = ${result.freqMhz.toFixed(0)} MHz`,
                  },
                ].map((tile) => (
                  <div key={tile.label} className="ml-metric-tile rounded-xl border p-3">
                    <div className="text-[11px] font-medium text-[var(--ml-text-muted)]">
                      {tile.label}
                    </div>
                    <div className="mt-1 font-mono text-sm font-bold text-[var(--ml-text-primary)] tabular-nums">
                      {tile.value}
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-[var(--ml-text-muted)] tabular-nums">
                      {tile.sub}
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="ml-card rounded-2xl border p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-[var(--ml-text-primary)]">
                      <Mountain className="w-4 h-4 text-[var(--ml-accent-text)]" aria-hidden="true" />
                      First Fresnel Zone &amp; Obstacle Clearance Profile
                    </div>
                    <p className="text-xs text-[var(--ml-text-muted)]">
                      Maintain at least <span className="font-mono">60%</span> of the First Fresnel Zone radius (<span className="font-mono">0.6 r₁</span>) clear above obstacles to avoid diffraction fading.
                    </p>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold tabular-nums ${clearanceBadge.cls}`}
                  >
                    <clearanceBadge.Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    {clearanceBadge.label}
                  </span>
                </div>

                <div className="ml-plot rounded-xl border p-2">
                  <svg
                    viewBox={`0 0 ${fresW} ${fresH}`}
                    className="w-full h-auto overflow-visible rounded-lg"
                    style={{ background: chart.plotBg }}
                  >
                    {/* Ground line */}
                    <line
                      x1={fPadL}
                      x2={fresW - fPadR}
                      y1={groundY}
                      y2={groundY}
                      stroke={chart.axis}
                      strokeWidth={1.2}
                    />

                    {/* First Fresnel Ellipsoid Shading */}
                    {fresnelEnvelopeFill && (
                      <path
                        d={fresnelEnvelopeFill}
                        fill={chart.bwShadeFill}
                        stroke="none"
                      />
                    )}
                    <path
                      d={fresnelUpperPath}
                      fill="none"
                      stroke={chart.bwShadeStroke}
                      strokeWidth={1.4}
                    />
                    <path
                      d={fresnelLowerPath}
                      fill="none"
                      stroke={chart.bwShadeStroke}
                      strokeWidth={1.4}
                    />

                    {/* 60% Minimum Clearance Boundary */}
                    <path
                      d={fresnel60Path}
                      fill="none"
                      stroke={chart.traceDemod}
                      strokeWidth={1.6}
                      strokeDasharray="5 3"
                    />

                    {/* Straight Line-of-Sight Ray */}
                    <path
                      d={losPath}
                      fill="none"
                      stroke={chart.tracePrimary}
                      strokeWidth={2}
                    />

                    {/* Tx & Rx Antenna Towers */}
                    <line
                      x1={fDistToX(0)}
                      x2={fDistToX(0)}
                      y1={groundY}
                      y2={fHeightToY(config.txHeightM)}
                      stroke={chart.tracePrimary}
                      strokeWidth={3.5}
                    />
                    <line
                      x1={fDistToX(config.distanceKm)}
                      x2={fDistToX(config.distanceKm)}
                      y1={groundY}
                      y2={fHeightToY(config.rxHeightM)}
                      stroke={chart.tracePrimary}
                      strokeWidth={3.5}
                    />

                    {/* Obstacle Bar */}
                    <line
                      x1={obsX}
                      x2={obsX}
                      y1={groundY}
                      y2={obsTopY}
                      stroke={result.fresnel60Cleared ? '#10b981' : '#e11d48'}
                      strokeWidth={6}
                      strokeLinecap="round"
                    />

                    {/* Clearance vertical guide between obstacle top and LOS */}
                    <line
                      x1={obsX + 10}
                      x2={obsX + 10}
                      y1={obsTopY}
                      y2={losObsY}
                      stroke={chart.carrierMarker}
                      strokeWidth={1.4}
                      strokeDasharray="2 2"
                    />

                    <text
                      x={obsX}
                      y={Math.max(fPadT + 10, Math.min(obsTopY, losObsY) - 8)}
                      textAnchor="middle"
                      fontSize={10}
                      fill={result.fresnel60Cleared ? '#10b981' : '#e11d48'}
                      fontFamily="monospace"
                      fontWeight={600}
                    >
                      Obs {config.obstacleHeightM} m @ {result.d1Km.toFixed(1)} km
                    </text>

                    {[0, 0.25, 0.5, 0.75, 1].map((f) => (
                      <text
                        key={f}
                        x={fDistToX(f * config.distanceKm)}
                        y={fresH - 10}
                        textAnchor="middle"
                        fontSize={10}
                        fill={chart.tick}
                        fontFamily="monospace"
                      >
                        {(f * config.distanceKm).toFixed(1)} km
                      </text>
                    ))}
                  </svg>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--ml-text-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="inline-block h-0.5 w-5"
                      style={{ backgroundColor: chart.tracePrimary }}
                    />
                    Direct LOS Ray
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="inline-block h-0.5 w-5"
                      style={{ backgroundColor: chart.bwShadeStroke }}
                    />
                    1st Fresnel Zone (±r₁)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="inline-block h-0.5 w-5 border-t-2 border-dashed"
                      style={{ borderColor: chart.traceDemod }}
                    />
                    60% Clearance Boundary (0.6 r₁)
                  </span>
                </div>
              </div>

              {/* Fresnel Metric Tiles */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  {
                    label: '1st Fresnel Radius (r₁)',
                    value: `${result.fresnelR1AtObsM.toFixed(2)} m`,
                    sub: `Midpoint max ${result.fresnelR1MaxMidpointM.toFixed(2)} m`,
                  },
                  {
                    label: '60% Min Clearance',
                    value: `${result.required60ClearanceM.toFixed(2)} m`,
                    sub: `0.6 × r₁ at obstacle`,
                  },
                  {
                    label: 'Actual Clearance',
                    value: `${result.clearanceMeters.toFixed(2)} m`,
                    sub: `${result.clearancePct.toFixed(1)}% of r₁`,
                  },
                  {
                    label: 'LOS Height at Obstacle',
                    value: `${result.losHeightAtObsM.toFixed(1)} m`,
                    sub: `Obs = ${config.obstacleHeightM.toFixed(0)} m`,
                  },
                ].map((tile) => (
                  <div key={tile.label} className="ml-metric-tile rounded-xl border p-3">
                    <div className="text-[11px] font-medium text-[var(--ml-text-muted)]">
                      {tile.label}
                    </div>
                    <div className="mt-1 font-mono text-sm font-bold text-[var(--ml-text-primary)] tabular-nums">
                      {tile.value}
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-[var(--ml-text-muted)] tabular-nums">
                      {tile.sub}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
