import { useMemo, useState } from 'react';
import { AlertTriangle, BookOpen, Download, Info, Printer } from 'lucide-react';
import type { LearningMode } from '../../types/virtualLab';
import type {
  FrequencySweepConfig,
  FrequencySweepPoint,
} from '../../types/virtualLabComplexImpedance';
import {
  MAX_RF_SWEEP_POINTS,
  MIN_RF_SWEEP_POINTS,
} from '../../types/virtualLabComplexImpedance';
import {
  SPEED_OF_LIGHT_M_PER_S,
  type AttenuationUnit,
  type TransmissionLineConfig,
  type TransmissionLineReportData,
} from '../../types/virtualLabTransmissionLine';
import {
  complex,
  formatComplex,
  formatComplexOhm,
  formatFrequencyHz,
  toComplexImpedance,
} from '../../features/virtual-lab/complexImpedance';
import {
  TRANSMISSION_LINE_PRESETS,
  analyzeTransmissionLine,
  buildTransmissionLineReportData,
  runTransmissionLineSweep,
  sampleLineRotationArc,
} from '../../features/virtual-lab/transmissionLine';
import { SmithChart } from './SmithChart';
import { StandingWaveChart } from './StandingWaveChart';

const FREQ_UNITS = [
  { label: 'Hz', scale: 1 },
  { label: 'kHz', scale: 1e3 },
  { label: 'MHz', scale: 1e6 },
  { label: 'GHz', scale: 1e9 },
] as const;

function pickUnit(value: number) {
  for (let i = FREQ_UNITS.length - 1; i >= 0; i -= 1) {
    if (Math.abs(value) >= FREQ_UNITS[i].scale) return FREQ_UNITS[i];
  }
  return FREQ_UNITS[0];
}

function fmtNum(val: number | null | undefined, digits = 2, suffix = ''): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  if (!Number.isFinite(val)) return val > 0 ? `∞${suffix}` : `−∞${suffix}`;
  return `${val.toFixed(digits)}${suffix}`;
}

interface TransmissionLinePanelProps {
  learningMode?: LearningMode;
  onOpenGlossary?: () => void;
  onExportCsv?: (data: TransmissionLineReportData) => void;
  onPrintReport?: (data: TransmissionLineReportData) => void;
}

export function TransmissionLinePanel({
  learningMode = 'beginner',
  onOpenGlossary,
  onExportCsv,
  onPrintReport,
}: TransmissionLinePanelProps) {
  const defaultPreset = TRANSMISSION_LINE_PRESETS[0];
  const [activePresetId, setActivePresetId] = useState(defaultPreset.id);
  const [label, setLabel] = useState(defaultPreset.label);
  const [config, setConfig] = useState<TransmissionLineConfig>({ ...defaultPreset.config });
  const [sweep, setSweep] = useState<FrequencySweepConfig>({ ...defaultPreset.sweep });
  const [selectedSweepIdx, setSelectedSweepIdx] = useState(0);

  const analysis = useMemo(() => analyzeTransmissionLine(config), [config]);
  const lineArc = useMemo(
    () => (analysis.ok ? sampleLineRotationArc(analysis, 72) : []),
    [analysis]
  );
  const sweepResult = useMemo(
    () => runTransmissionLineSweep(config, sweep),
    [config, sweep]
  );

  // Adapt TL sweep points to SmithChart's FrequencySweepPoint shape
  const smithPoints: FrequencySweepPoint[] = useMemo(() => {
    if (!sweepResult.ok) return [];
    return sweepResult.points.map((pt) => {
      const z = pt.inputImpedance ?? complex(1e9, 0);
      return {
        frequencyHz: pt.frequencyHz,
        loadImpedance: toComplexImpedance(z, pt.frequencyHz),
        normalizedImpedance: pt.normalizedInputImpedance ?? complex(1e9, 0),
        reflectionCoefficient: pt.gammaInput,
        reflectionMagnitude: pt.reflectionMagnitudeInput,
        reflectionPhaseDeg: pt.reflectionPhaseInputDeg,
        returnLossDb: pt.returnLossInputDb,
        vswr: pt.vswrInput,
        reflectedPowerFraction:
          analysis.isRealZ0 && analysis.isPassiveLoad
            ? pt.reflectionMagnitudeInput * pt.reflectionMagnitudeInput
            : null,
        mismatchLossDb: pt.mismatchLossInputDb,
        smithX: pt.smithX,
        smithY: pt.smithY,
        isPassiveLoad: analysis.isPassiveLoad,
        warnings: [],
      };
    });
  }, [analysis.isPassiveLoad, analysis.isRealZ0, sweepResult]);

  const safeSweepIdx =
    smithPoints.length > 0 ? Math.max(0, Math.min(selectedSweepIdx, smithPoints.length - 1)) : 0;

  const reportData = useMemo(() => {
    if (!analysis.ok) return null;
    return buildTransmissionLineReportData({
      label,
      analysis,
      sweepResult,
    });
  }, [analysis, label, sweepResult]);

  const applyPreset = (id: string) => {
    const preset = TRANSMISSION_LINE_PRESETS.find((p) => p.id === id);
    if (!preset) return;
    setActivePresetId(preset.id);
    setLabel(preset.label);
    setConfig({ ...preset.config });
    setSweep({ ...preset.sweep });
    setSelectedSweepIdx(Math.floor(preset.sweep.points / 3));
  };

  const patchConfig = (patch: Partial<TransmissionLineConfig>) => {
    setActivePresetId('custom');
    setConfig((prev) => ({ ...prev, ...patch }));
  };

  const freqUnit = pickUnit(config.frequencyHz);
  const startUnit = pickUnit(sweep.startHz);
  const stopUnit = pickUnit(sweep.stopHz);

  return (
    <div className="space-y-2.5 text-xs">
      {/* Honest scope banner */}
      <div className="flex items-start gap-2 rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)]/70 px-2.5 py-1.5 text-[11px] text-[var(--ml-text-body)]">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--ml-accent-text)]" aria-hidden="true" />
        <p className="leading-snug">
          <strong className="text-[var(--ml-text-primary)]">Analytical transmission-line model:</strong>{' '}
          Computes steady-state TEM propagation, standing waves, Z<sub>in</sub>, and Γ<sub>in</sub> = Γ<sub>L</sub>e<sup>−2γl</sup>.
          Does <strong>not</strong> alter the time-domain numerical waveform solver or invent material losses.
        </p>
      </div>

      {learningMode === 'beginner' && (
        <div className="rounded-lg border border-[var(--ml-accent)]/30 bg-[var(--ml-accent-soft)]/50 px-2.5 py-1.5 text-[11px] leading-snug text-[var(--ml-text-body)]">
          <strong className="text-[var(--ml-text-primary)]">Beginner view:</strong>{' '}
          A matched load (Z<sub>L</sub> = Z<sub>0</sub>) gives reflection coefficient Γ = 0 and VSWR = 1 (no standing-wave ripples). Try the presets below to compare matched, open, short, and quarter-wave cases.
        </div>
      )}

      {/* Top preset & export bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/40 px-2.5 py-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--ml-text-muted)]">
            <span className="font-medium">Preset</span>
            <select
              aria-label="Transmission line preset"
              value={activePresetId}
              onChange={(e) => applyPreset(e.target.value)}
              className="ml-select !min-h-[30px] !py-0.5 !pl-2 !pr-6 !text-[11px] !rounded-md"
            >
              {TRANSMISSION_LINE_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
              {activePresetId === 'custom' && <option value="custom">Custom Line</option>}
            </select>
          </label>
          {onOpenGlossary && (
            <button
              type="button"
              onClick={onOpenGlossary}
              className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-2 text-[10.5px] font-medium text-[var(--ml-text-body)] hover:border-[var(--ml-accent)]/60 hover:text-[var(--ml-accent-text)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--ml-accent)]"
            >
              <BookOpen className="h-3 w-3 text-[var(--ml-accent-text)]" aria-hidden="true" />
              <span>Glossary</span>
            </button>
          )}
        </div>

        {reportData && (onExportCsv || onPrintReport) && (
          <div className="flex items-center gap-1">
            {onExportCsv && (
              <button
                type="button"
                onClick={() => onExportCsv(reportData)}
                className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-2 text-[10.5px] font-medium text-[var(--ml-text-body)] hover:bg-[var(--ml-bg-subtle)] cursor-pointer"
              >
                <Download className="h-3 w-3" aria-hidden="true" />
                <span>CSV</span>
              </button>
            )}
            {onPrintReport && (
              <button
                type="button"
                onClick={() => onPrintReport(reportData)}
                className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-2 text-[10.5px] font-medium text-[var(--ml-text-body)] hover:bg-[var(--ml-bg-subtle)] cursor-pointer"
              >
                <Printer className="h-3 w-3" aria-hidden="true" />
                <span>Print Report</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Main 3-column layout */}
      <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-12">
        {/* Left: Line, Velocity, Loss & Load Controls */}
        <div className="space-y-2 lg:col-span-4">
          <div className="rounded-xl border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[var(--ml-text-primary)]">
                Line Parameters
              </span>
              <div className="inline-flex rounded border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] p-0.5 text-[10px]">
                {(['lossless', 'lossy'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={config.mode === m}
                    onClick={() =>
                      patchConfig({
                        mode: m,
                        attenuationValue: m === 'lossy' && config.attenuationValue === 0 ? 0.1 : config.attenuationValue,
                      })
                    }
                    className={`rounded px-1.5 py-0.5 capitalize cursor-pointer ${
                      config.mode === m
                        ? 'bg-[var(--ml-bg-surface)] font-semibold text-[var(--ml-accent-text)] shadow-sm'
                        : 'text-[var(--ml-text-muted)]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            {/* Z0 */}
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-[var(--ml-text-muted)]">Characteristic Z<sub>0</sub> (Ω)</span>
                <div className="flex gap-1">
                  {[50, 75].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => patchConfig({ characteristicImpedance: complex(r, 0) })}
                      className="rounded border border-[var(--ml-border)] px-1 py-0.5 font-mono text-[9.5px] text-[var(--ml-text-muted)] hover:text-[var(--ml-text-primary)] cursor-pointer"
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-1 font-mono text-[10.5px]">
                <input
                  type="number"
                  step="any"
                  aria-label="Characteristic resistance Z0 real"
                  value={config.characteristicImpedance.re}
                  onChange={(e) =>
                    patchConfig({
                      characteristicImpedance: complex(Number(e.target.value), config.characteristicImpedance.im),
                    })
                  }
                  className="ml-input !min-h-[24px] !w-[72px] !px-1.5 !py-0 !text-[10.5px] tabular-nums"
                />
                {config.mode === 'lossy' && (
                  <>
                    <span className="text-[var(--ml-text-muted)]">+ j</span>
                    <input
                      type="number"
                      step="any"
                      aria-label="Characteristic reactance Z0 imaginary"
                      value={config.characteristicImpedance.im}
                      onChange={(e) =>
                        patchConfig({
                          characteristicImpedance: complex(config.characteristicImpedance.re, Number(e.target.value)),
                        })
                      }
                      className="ml-input !min-h-[24px] !w-[62px] !px-1.5 !py-0 !text-[10.5px] tabular-nums"
                    />
                  </>
                )}
                <span className="text-[var(--ml-text-muted)]">Ω</span>
              </div>
            </div>

            {/* Length & Operating Frequency */}
            <div className="grid grid-cols-2 gap-1.5">
              <label className="space-y-0.5 text-[10px] text-[var(--ml-text-muted)]">
                <span>Length l (m)</span>
                <input
                  type="number"
                  min={0}
                  step="any"
                  aria-label="Physical line length in meters"
                  value={config.lengthM}
                  onChange={(e) => patchConfig({ lengthM: Number(e.target.value) })}
                  className="ml-input !min-h-[24px] w-full !px-1.5 !py-0 !text-[10.5px] font-mono tabular-nums"
                />
              </label>
              <label className="space-y-0.5 text-[10px] text-[var(--ml-text-muted)]">
                <span>Frequency f</span>
                <div className="flex gap-1">
                  <input
                    type="number"
                    min={0.001}
                    step="any"
                    aria-label="Operating frequency"
                    value={Number((config.frequencyHz / freqUnit.scale).toPrecision(5))}
                    onChange={(e) =>
                      patchConfig({ frequencyHz: Number(e.target.value) * freqUnit.scale })
                    }
                    className="ml-input !min-h-[24px] w-full !px-1.5 !py-0 !text-[10.5px] font-mono tabular-nums"
                  />
                  <select
                    aria-label="Operating frequency unit"
                    value={freqUnit.label}
                    onChange={(e) => {
                      const u = FREQ_UNITS.find((it) => it.label === e.target.value);
                      if (!u) return;
                      patchConfig({ frequencyHz: (config.frequencyHz / freqUnit.scale) * u.scale });
                    }}
                    className="ml-select !min-h-[24px] !py-0 !pl-1 !pr-4 !text-[10px] font-mono"
                  >
                    {FREQ_UNITS.map((u) => (
                      <option key={u.label} value={u.label}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                </div>
              </label>
            </div>

            {/* Velocity factor / phase velocity */}
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-[var(--ml-text-muted)]">
              <select
                aria-label="Velocity input mode"
                value={config.velocityInputMode}
                onChange={(e) =>
                  patchConfig({
                    velocityInputMode: e.target.value as TransmissionLineConfig['velocityInputMode'],
                  })
                }
                className="ml-select !min-h-[24px] !py-0 !pl-1.5 !pr-5 !text-[10px]"
              >
                <option value="velocity-factor">VF (v_p/c)</option>
                <option value="phase-velocity">v_p (m/s)</option>
              </select>
              {config.velocityInputMode === 'velocity-factor' ? (
                <input
                  type="number"
                  min={0.01}
                  max={1}
                  step={0.01}
                  aria-label="Velocity factor"
                  value={config.velocityFactor}
                  onChange={(e) => {
                    const vf = Number(e.target.value);
                    patchConfig({ velocityFactor: vf, phaseVelocityMPerS: vf * SPEED_OF_LIGHT_M_PER_S });
                  }}
                  className="ml-input !min-h-[24px] !w-[72px] !px-1.5 !py-0 !text-[10.5px] font-mono tabular-nums"
                />
              ) : (
                <input
                  type="number"
                  min={1}
                  max={SPEED_OF_LIGHT_M_PER_S}
                  step="any"
                  aria-label="Phase velocity in m/s"
                  value={Math.round(config.phaseVelocityMPerS)}
                  onChange={(e) => {
                    const vp = Number(e.target.value);
                    patchConfig({ phaseVelocityMPerS: vp, velocityFactor: vp / SPEED_OF_LIGHT_M_PER_S });
                  }}
                  className="ml-input !min-h-[24px] !w-[108px] !px-1.5 !py-0 !text-[10.5px] font-mono tabular-nums"
                />
              )}
            </div>

            {/* Lossy attenuation */}
            {config.mode === 'lossy' && (
              <div className="flex items-center gap-1.5 text-[10px] text-[var(--ml-text-muted)]">
                <span className="font-medium">Atten α</span>
                <input
                  type="number"
                  min={0}
                  step="any"
                  aria-label="Attenuation constant"
                  value={config.attenuationValue}
                  onChange={(e) => patchConfig({ attenuationValue: Number(e.target.value) })}
                  className="ml-input !min-h-[24px] !w-[68px] !px-1.5 !py-0 !text-[10.5px] font-mono tabular-nums"
                />
                <select
                  aria-label="Attenuation unit"
                  value={config.attenuationUnit}
                  onChange={(e) => patchConfig({ attenuationUnit: e.target.value as AttenuationUnit })}
                  className="ml-select !min-h-[24px] !py-0 !pl-1.5 !pr-5 !text-[10px] font-mono"
                >
                  <option value="db-per-m">dB/m</option>
                  <option value="db-per-100m">dB/100m</option>
                  <option value="np-per-m">Np/m</option>
                </select>
              </div>
            )}

            {/* Load termination */}
            <div className="border-t border-[var(--ml-border-subtle)] pt-1.5 space-y-1">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-semibold text-[var(--ml-text-secondary)]">
                  Load Z<sub>L</sub> (Ω)
                </span>
                <div className="flex gap-1 text-[9.5px]">
                  <button
                    type="button"
                    onClick={() => patchConfig({ loadIsOpenCircuit: false, loadImpedance: complex(0, 0) })}
                    className="rounded border border-[var(--ml-border)] px-1 py-0.5 cursor-pointer hover:text-[var(--ml-accent-text)]"
                  >
                    Short
                  </button>
                  <button
                    type="button"
                    onClick={() => patchConfig({ loadIsOpenCircuit: true })}
                    className="rounded border border-[var(--ml-border)] px-1 py-0.5 cursor-pointer hover:text-[var(--ml-accent-text)]"
                  >
                    Open
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      patchConfig({ loadIsOpenCircuit: false, loadImpedance: { ...config.characteristicImpedance } })
                    }
                    className="rounded border border-[var(--ml-border)] px-1 py-0.5 cursor-pointer hover:text-[var(--ml-accent-text)]"
                  >
                    Match
                  </button>
                </div>
              </div>
              {config.loadIsOpenCircuit ? (
                <div className="rounded bg-[var(--ml-bg-subtle)] px-2 py-1 font-mono text-[10.5px] text-[var(--ml-text-secondary)]">
                  Ideal Open Circuit (Z<sub>L</sub> → ∞, Γ<sub>L</sub> = +1)
                </div>
              ) : (
                <div className="flex items-center gap-1 font-mono text-[10.5px]">
                  <input
                    type="number"
                    step="any"
                    aria-label="Load resistance RL"
                    value={config.loadImpedance.re}
                    onChange={(e) =>
                      patchConfig({ loadImpedance: complex(Number(e.target.value), config.loadImpedance.im) })
                    }
                    className="ml-input !min-h-[24px] !w-[68px] !px-1.5 !py-0 !text-[10.5px] tabular-nums"
                  />
                  <span className="text-[var(--ml-text-muted)]">+ j</span>
                  <input
                    type="number"
                    step="any"
                    aria-label="Load reactance XL"
                    value={config.loadImpedance.im}
                    onChange={(e) =>
                      patchConfig({ loadImpedance: complex(config.loadImpedance.re, Number(e.target.value)) })
                    }
                    className="ml-input !min-h-[24px] !w-[68px] !px-1.5 !py-0 !text-[10.5px] tabular-nums"
                  />
                  <span className="text-[var(--ml-text-muted)]">Ω</span>
                </div>
              )}
            </div>

            {/* Optional Incident RMS Voltage */}
            <label className="flex items-center justify-between gap-2 border-t border-[var(--ml-border-subtle)] pt-1.5 text-[10px] text-[var(--ml-text-muted)]">
              <span>Input |V<sup>+</sup>| (Vrms, optional)</span>
              <input
                type="number"
                min={0}
                step="any"
                placeholder="—"
                aria-label="Optional input incident RMS voltage"
                value={config.incidentVoltageVrms ?? ''}
                onChange={(e) =>
                  patchConfig({
                    incidentVoltageVrms: e.target.value === '' ? null : Number(e.target.value),
                  })
                }
                className="ml-input !min-h-[22px] !w-[64px] !px-1.5 !py-0 !text-[10px] font-mono tabular-nums"
              />
            </label>
          </div>

          {/* Sweep controls */}
          <div className="rounded-xl border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] p-2.5 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-[var(--ml-text-primary)]">
                Frequency Sweep
              </span>
              <div className="inline-flex rounded border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] p-0.5 text-[10px]">
                {(['linear', 'logarithmic'] as const).map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    aria-pressed={sweep.spacing === sp}
                    onClick={() => setSweep((prev) => ({ ...prev, spacing: sp }))}
                    className={`rounded px-1.5 py-0.5 cursor-pointer ${
                      sweep.spacing === sp
                        ? 'bg-[var(--ml-bg-surface)] font-semibold text-[var(--ml-accent-text)] shadow-sm'
                        : 'text-[var(--ml-text-muted)]'
                    }`}
                  >
                    {sp === 'linear' ? 'Lin' : 'Log'}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-3 gap-1">
              <input
                type="number"
                min={0.001}
                step="any"
                aria-label="Sweep start frequency"
                value={Number((sweep.startHz / startUnit.scale).toPrecision(4))}
                onChange={(e) => setSweep((p) => ({ ...p, startHz: Number(e.target.value) * startUnit.scale }))}
                className="ml-input !min-h-[22px] !px-1 !py-0 !text-[10px] font-mono tabular-nums"
              />
              <input
                type="number"
                min={0.001}
                step="any"
                aria-label="Sweep stop frequency"
                value={Number((sweep.stopHz / stopUnit.scale).toPrecision(4))}
                onChange={(e) => setSweep((p) => ({ ...p, stopHz: Number(e.target.value) * stopUnit.scale }))}
                className="ml-input !min-h-[22px] !px-1 !py-0 !text-[10px] font-mono tabular-nums"
              />
              <input
                type="number"
                min={MIN_RF_SWEEP_POINTS}
                max={MAX_RF_SWEEP_POINTS}
                step={1}
                aria-label="Sweep point count"
                value={sweep.points}
                onChange={(e) => setSweep((p) => ({ ...p, points: Number(e.target.value) }))}
                className="ml-input !min-h-[22px] !px-1 !py-0 !text-[10px] font-mono tabular-nums"
              />
            </div>
            <div className="flex justify-between font-mono text-[9.5px] text-[var(--ml-text-muted)]">
              <span>{formatFrequencyHz(sweep.startHz)}</span>
              <span>{formatFrequencyHz(sweep.stopHz)}</span>
              <span>{sweep.points} pts</span>
            </div>
          </div>
        </div>

        {/* Center + Right: Wave Viz, Smith Chart & Readouts */}
        <div className="space-y-2.5 lg:col-span-8">
          {!analysis.ok ? (
            <div
              role="alert"
              className="flex min-h-[200px] flex-col items-center justify-center rounded-xl border border-rose-500/35 bg-rose-500/10 p-4 text-center text-rose-800 dark:text-rose-200"
            >
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              <div className="mt-1.5 text-xs font-semibold">Invalid Transmission-Line Configuration</div>
              <p className="mt-1 max-w-sm text-[11px] leading-relaxed">{analysis.error}</p>
            </div>
          ) : (
            <>
              {/* Standing-wave propagation visualization */}
              <StandingWaveChart analysis={analysis} />

              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                {/* Smith Chart showing Γ_L -> Γ_in line rotation + sweep */}
                <SmithChart
                  title="Smith Chart (Line Rotation & Sweep)"
                  points={smithPoints}
                  selectedIndex={safeSweepIdx}
                  onSelectIndex={setSelectedSweepIdx}
                  lineRotationPoints={lineArc}
                  loadMarker={{ x: analysis.gammaLoad.re, y: analysis.gammaLoad.im, label: 'ΓL' }}
                  inputMarker={{ x: analysis.gammaInput.re, y: analysis.gammaInput.im, label: 'Γin' }}
                />

                {/* Key Transmission-Line Metrics */}
                <div className="rounded-xl border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] p-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[var(--ml-text-primary)]">
                      Propagation &amp; Transformation
                    </span>
                    <div className="flex gap-1 text-[9.5px] font-semibold">
                      {analysis.isQuarterWaveOddMultiple && (
                        <span className="rounded bg-[var(--ml-accent-soft)] px-1.5 py-0.5 text-[var(--ml-accent-text)]">
                          λ/4
                        </span>
                      )}
                      {analysis.isHalfWaveMultiple && (
                        <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-emerald-700 dark:text-emerald-300">
                          λ/2
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-x-2 gap-y-1 font-mono text-[10.5px] tabular-nums">
                    <span className="text-[var(--ml-text-muted)]">Wavelength λ</span>
                    <span className="text-right text-[var(--ml-text-primary)]">{analysis.wavelengthM.toFixed(4)} m</span>
                    <span className="text-[var(--ml-text-muted)]">Electrical l/λ</span>
                    <span className="text-right font-semibold text-[var(--ml-text-primary)]">
                      {analysis.electricalLengthWavelengths.toFixed(4)} λ ({analysis.electricalLengthDeg.toFixed(1)}°)
                    </span>
                    <span className="text-[var(--ml-text-muted)]">β = 2π/λ</span>
                    <span className="text-right text-[var(--ml-text-primary)]">{analysis.betaRadPerM.toFixed(3)} rad/m</span>
                    <span className="text-[var(--ml-text-muted)]">Attenuation αl</span>
                    <span className="text-right text-[var(--ml-text-primary)]">
                      {analysis.mode === 'lossless' ? '0.00 dB' : `${analysis.attenuationTotalDb.toFixed(3)} dB (${analysis.attenuationTotalNp.toFixed(3)} Np)`}
                    </span>
                    <span className="text-[var(--ml-text-muted)]">Z<sub>in</sub></span>
                    <span className="text-right font-semibold text-[var(--ml-accent-text)]">
                      {analysis.inputIsOpenCircuit
                        ? '∞ Ω (Open)'
                        : analysis.inputImpedance
                        ? formatComplexOhm(analysis.inputImpedance, 2)
                        : '—'}
                    </span>
                    <span className="text-[var(--ml-text-muted)]">Γ<sub>L</sub> → Γ<sub>in</sub></span>
                    <span className="text-right text-[var(--ml-text-primary)]">
                      {analysis.reflectionMagnitudeLoad.toFixed(3)} → {analysis.reflectionMagnitudeInput.toFixed(3)}
                    </span>
                    <span className="text-[var(--ml-text-muted)]">VSWR<sub>L</sub> / VSWR<sub>in</sub></span>
                    <span className="text-right font-semibold text-[var(--ml-text-primary)]">
                      {fmtNum(analysis.vswrLoad, 2)} / {fmtNum(analysis.vswrInput, 2)}
                    </span>
                    <span className="text-[var(--ml-text-muted)]">RL<sub>L</sub> / RL<sub>in</sub></span>
                    <span className="text-right text-[var(--ml-text-primary)]">
                      {fmtNum(analysis.returnLossLoadDb, 2, ' dB')} / {fmtNum(analysis.returnLossInputDb, 2, ' dB')}
                    </span>
                    <span className="text-[var(--ml-text-muted)]">V<sub>max</sub> / V<sub>min</sub> (norm)</span>
                    <span className="text-right text-[var(--ml-text-primary)]">
                      {analysis.standingWave.vMaxNormalized.toFixed(3)} / {analysis.standingWave.vMinNormalized.toFixed(3)}
                    </span>
                    {analysis.standingWave.firstMaxFromLoadM !== null && (
                      <>
                        <span className="text-[var(--ml-text-muted)]">1st V<sub>max</sub> / V<sub>min</sub></span>
                        <span className="text-right text-[var(--ml-text-primary)]">
                          {analysis.standingWave.firstMaxFromLoadM.toFixed(3)} m / {analysis.standingWave.firstMinFromLoadM?.toFixed(3) ?? '—'} m
                        </span>
                      </>
                    )}
                  </div>

                  {analysis.power && (
                    <div className="border-t border-[var(--ml-border-subtle)] pt-1.5 space-y-0.5 font-mono text-[10px] tabular-nums">
                      <div className="font-sans text-[10px] font-semibold text-[var(--ml-text-secondary)]">
                        Power Accounting (Input vs. Load)
                      </div>
                      <div className="grid grid-cols-2 gap-x-2">
                        <span className="text-[var(--ml-text-muted)]">P<sub>inc,in</sub> / P<sub>ref,in</sub></span>
                        <span className="text-right text-[var(--ml-text-primary)]">
                          {(analysis.power.incidentPowerAtInputW * 1e3).toFixed(2)} / {(analysis.power.reflectedPowerAtInputW * 1e3).toFixed(2)} mW
                        </span>
                        <span className="text-[var(--ml-text-muted)]">P<sub>net,in</sub> → P<sub>load</sub></span>
                        <span className="text-right text-[var(--ml-text-primary)]">
                          {(analysis.power.netPowerAtInputW * 1e3).toFixed(2)} → {(analysis.power.deliveredPowerAtLoadW * 1e3).toFixed(2)} mW
                        </span>
                        {analysis.mode === 'lossy' && (
                          <>
                            <span className="text-[var(--ml-text-muted)]">Line Loss P<sub>loss</sub></span>
                            <span className="text-right font-semibold text-amber-700 dark:text-amber-300">
                              {(analysis.power.dissipatedLinePowerW * 1e3).toFixed(2)} mW
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  )}

                  {analysis.warnings.length > 0 && (
                    <div className="rounded border border-amber-500/35 bg-amber-500/10 px-2 py-1 text-[10px] text-amber-900 dark:text-amber-200 space-y-0.5">
                      {analysis.warnings.map((w, i) => (
                        <p key={i} className="leading-snug">{w}</p>
                      ))}
                    </div>
                  )}

                  {sweepResult.ok && sweepResult.bestMatchPoint && sweepResult.worstMatchPoint && (
                    <div className="border-t border-[var(--ml-border-subtle)] pt-1 flex flex-wrap justify-between gap-1 font-mono text-[9.5px] text-[var(--ml-text-muted)]">
                      <span>
                        Sweep best:{' '}
                        <strong className="text-emerald-700 dark:text-emerald-300">
                          {formatFrequencyHz(sweepResult.bestMatchPoint.frequencyHz)}
                        </strong>{' '}
                        (|Γ<sub>in</sub>|={sweepResult.bestMatchPoint.reflectionMagnitudeInput.toFixed(3)})
                      </span>
                      <span>
                        worst:{' '}
                        <strong className="text-[var(--ml-text-primary)]">
                          {formatFrequencyHz(sweepResult.worstMatchPoint.frequencyHz)}
                        </strong>
                      </span>
                    </div>
                  )}

                  <div className="font-mono text-[9.5px] text-[var(--ml-text-muted)]">
                    γ = {formatComplex(analysis.gamma, 3)} m⁻¹
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
