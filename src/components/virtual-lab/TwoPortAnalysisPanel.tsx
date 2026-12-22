import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Download,
  Info,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import {
  MAX_RF_SWEEP_POINTS,
  MIN_RF_SWEEP_POINTS,
  type FrequencySweepConfig,
  type FrequencySweepPoint,
} from '../../types/virtualLabComplexImpedance';
import type {
  TwoPortModelKind,
  TwoPortReportData,
  TwoPortStageConfig,
} from '../../types/virtualLabSParameters';
import {
  complex,
  formatComplex,
  formatFrequencyHz,
  smithCoordToNormalizedImpedance,
  toComplexImpedance,
} from '../../features/virtual-lab/complexImpedance';
import {
  TWO_PORT_PRESETS,
  TWO_PORT_PROPERTY_DISTINCTIONS,
  buildTwoPortDatasetFromStage,
  buildTwoPortReportData,
  cascadeTwoPortDatasets,
  parseCustomSParameterCsv,
} from '../../features/virtual-lab/sParameters';
import { SParameterCharts } from './SParameterCharts';
import { SmithChart } from './SmithChart';

const FREQ_UNITS = [
  { label: 'Hz', scale: 1 },
  { label: 'kHz', scale: 1e3 },
  { label: 'MHz', scale: 1e6 },
  { label: 'GHz', scale: 1e9 },
] as const;

function pickFreqUnit(hz: number) {
  for (let i = FREQ_UNITS.length - 1; i >= 0; i -= 1) {
    if (Math.abs(hz) >= FREQ_UNITS[i].scale) return FREQ_UNITS[i];
  }
  return FREQ_UNITS[0];
}

function fmtDb(v: number | null | undefined, digits = 2): string {
  if (v === null || v === undefined || Number.isNaN(v)) return '—';
  if (!Number.isFinite(v)) return v > 0 ? '∞ dB' : '−∞ dB';
  return `${v.toFixed(digits)} dB`;
}

function fmtDelay(sec: number | null): string {
  if (sec === null || !Number.isFinite(sec)) return '—';
  const abs = Math.abs(sec);
  if (abs >= 1e-6) return `${(sec * 1e6).toFixed(3)} µs`;
  if (abs >= 1e-9) return `${(sec * 1e9).toFixed(3)} ns`;
  return `${(sec * 1e12).toFixed(1)} ps`;
}

const MODEL_OPTIONS: Array<{ value: TwoPortModelKind; label: string }> = [
  { value: 'matched-through', label: 'Matched Through' },
  { value: 'ideal-attenuator', label: 'Ideal Attenuator' },
  { value: 'series-resistor', label: 'Series Resistor' },
  { value: 'shunt-capacitor', label: 'Shunt Capacitor' },
  { value: 'series-inductor', label: 'Series Inductor' },
  { value: 'transmission-line', label: 'Lossless Line' },
  { value: 'constant-s', label: 'Constant S-Matrix' },
  { value: 'custom-dataset', label: 'Custom CSV Table' },
];

const DEFAULT_CUSTOM_CSV = `# fHz, S11re, S11im, S12re, S12im, S21re, S21im, S22re, S22im
10000000, 0.2, 0.0, 0.7, -0.1, 0.7, -0.1, 0.2, 0.0
50000000, 0.25, -0.1, 0.65, -0.2, 0.65, -0.2, 0.25, -0.1
100000000, 0.3, -0.2, 0.58, -0.28, 0.58, -0.28, 0.3, -0.2`;

interface TwoPortAnalysisPanelProps {
  onExportCsv?: (data: TwoPortReportData) => void;
  onPrintReport?: (data: TwoPortReportData) => void;
}

export function TwoPortAnalysisPanel({
  onExportCsv,
  onPrintReport,
}: TwoPortAnalysisPanelProps) {
  const defaultPreset = TWO_PORT_PRESETS[5]; // Start on two-stage cascade to showcase ABCD + comparison
  const [activePresetId, setActivePresetId] = useState(defaultPreset.id);
  const [label, setLabel] = useState(defaultPreset.label);
  const [mode, setMode] = useState<'single' | 'cascade'>(defaultPreset.defaultMode);
  const [z0Ohm, setZ0Ohm] = useState(defaultPreset.referenceImpedanceOhm);
  const [sweep, setSweep] = useState<FrequencySweepConfig>({ ...defaultPreset.sweep });
  const [stages, setStages] = useState<TwoPortStageConfig[]>(() =>
    defaultPreset.stages.map((s) => ({ ...s }))
  );
  const [selectedIndex, setSelectedIndex] = useState(25);
  const [inspectTarget, setInspectTarget] = useState<'combined' | string>('combined');
  const [showSmithPreview, setShowSmithPreview] = useState(false);
  const [customCsvText, setCustomCsvText] = useState<Record<string, string>>({});

  const applyPreset = (id: string) => {
    const preset = TWO_PORT_PRESETS.find((p) => p.id === id);
    if (!preset) return;
    setActivePresetId(preset.id);
    setLabel(preset.label);
    setMode(preset.defaultMode);
    setZ0Ohm(preset.referenceImpedanceOhm);
    setSweep({ ...preset.sweep });
    setStages(preset.stages.map((s) => ({ ...s })));
    setInspectTarget('combined');
    setSelectedIndex(Math.floor(preset.sweep.points / 3));
  };

  const patchStage = (id: string, patch: Partial<TwoPortStageConfig>) => {
    setActivePresetId('custom');
    setStages((prev) => prev.map((st) => (st.id === id ? { ...st, ...patch } : st)));
  };

  const addStage = () => {
    setActivePresetId('custom');
    const idx = stages.length + 1;
    const next: TwoPortStageConfig = {
      id: `stg-${Date.now()}`,
      name: `3 dB Pad ${idx}`,
      modelKind: 'ideal-attenuator',
      referenceImpedanceOhm: z0Ohm,
      attenuationDb: 3,
    };
    setStages((prev) => [...prev, next]);
    setMode('cascade');
  };

  const removeStage = (id: string) => {
    if (stages.length <= 1) return;
    setActivePresetId('custom');
    setStages((prev) => {
      const next = prev.filter((st) => st.id !== id);
      if (next.length < 2) setMode('single');
      return next;
    });
    if (inspectTarget === id) setInspectTarget('combined');
  };

  const moveStage = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= stages.length) return;
    setActivePresetId('custom');
    setStages((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  // Build individual stage datasets using shared Z0 and frequency sweep
  const stageBuild = useMemo(() => {
    const built = stages.map((st) => {
      const effectiveStage: TwoPortStageConfig = { ...st, referenceImpedanceOhm: z0Ohm };
      const res = buildTwoPortDatasetFromStage(effectiveStage, sweep);
      return { stage: effectiveStage, res };
    });
    const firstError = built.find((b) => !b.res.ok);
    return {
      ok: !firstError,
      error: firstError && !firstError.res.ok ? firstError.res.error : undefined,
      datasets: built.flatMap((b) => (b.res.ok ? [b.res.dataset] : [])),
    };
  }, [stages, sweep, z0Ohm]);

  // Evaluate cascaded ABCD result when in cascade mode with >= 2 stages
  const cascadeResult = useMemo(() => {
    if (!stageBuild.ok || mode !== 'cascade' || stageBuild.datasets.length < 2) return null;
    return cascadeTwoPortDatasets(stageBuild.datasets);
  }, [mode, stageBuild]);

  const activeDataset = useMemo(() => {
    if (!stageBuild.ok || stageBuild.datasets.length === 0) return null;
    if (mode === 'cascade' && cascadeResult?.ok && cascadeResult.combined) {
      if (inspectTarget === 'combined') return cascadeResult.combined;
      return stageBuild.datasets.find((d) => d.id === inspectTarget) ?? cascadeResult.combined;
    }
    return stageBuild.datasets[0] ?? null;
  }, [cascadeResult, inspectTarget, mode, stageBuild]);

  const isInspectingCombined =
    mode === 'cascade' && Boolean(cascadeResult?.ok && cascadeResult.combined && inspectTarget === 'combined');

  const safeIdx =
    activeDataset && activeDataset.points.length > 0
      ? Math.max(0, Math.min(selectedIndex, activeDataset.points.length - 1))
      : 0;
  const selectedPt = activeDataset?.points[safeIdx] ?? null;

  // Adapt S11 to SmithChart points for optional visual preview
  const smithPoints: FrequencySweepPoint[] = useMemo(() => {
    if (!activeDataset) return [];
    return activeDataset.points.map((pt) => {
      const gamma = pt.sParams.s11;
      const zNorm = smithCoordToNormalizedImpedance(gamma.re, gamma.im) ?? complex(1e6, 0);
      const zLoad = complex(zNorm.re * z0Ohm, zNorm.im * z0Ohm);
      const mag = pt.metrics.s11.magnitude;
      return {
        frequencyHz: pt.frequencyHz,
        loadImpedance: toComplexImpedance(zLoad, pt.frequencyHz),
        normalizedImpedance: zNorm,
        reflectionCoefficient: gamma,
        reflectionMagnitude: mag,
        reflectionPhaseDeg: pt.metrics.s11.phaseDeg,
        returnLossDb: pt.metrics.returnLossInDb,
        vswr: mag < 1 - 1e-12 ? (1 + mag) / (1 - mag) : Number.POSITIVE_INFINITY,
        reflectedPowerFraction: mag <= 1 ? mag * mag : null,
        mismatchLossDb: mag < 1 - 1e-9 ? -10 * Math.log10(Math.max(1e-15, 1 - mag * mag)) : Number.POSITIVE_INFINITY,
        smithX: gamma.re,
        smithY: gamma.im,
        isPassiveLoad: pt.diagnostics.isPassive,
        warnings: pt.warnings,
      };
    });
  }, [activeDataset, z0Ohm]);

  const reportData = useMemo(() => {
    if (!activeDataset) return null;
    return buildTwoPortReportData({
      label,
      mode: isInspectingCombined ? 'cascade' : mode,
      referenceImpedanceOhm: z0Ohm,
      sweepConfig: sweep,
      selectedIndex: safeIdx,
      activeDataset,
      cascadeStages: mode === 'cascade' ? stageBuild.datasets : [],
      naiveScalarLossSumDb: cascadeResult?.ok ? cascadeResult.naiveScalarLossSumDb : undefined,
      mismatchInteractionDb: cascadeResult?.ok ? cascadeResult.mismatchInteractionDb : undefined,
      warnings: cascadeResult?.ok ? cascadeResult.warnings : activeDataset.diagnostics.warnings,
      assumptions: cascadeResult?.ok ? cascadeResult.assumptions : undefined,
    });
  }, [activeDataset, cascadeResult, isInspectingCombined, label, mode, safeIdx, stageBuild.datasets, sweep, z0Ohm]);

  const startUnit = pickFreqUnit(sweep.startHz);
  const stopUnit = pickFreqUnit(sweep.stopHz);

  const naiveSumAtCursor =
    isInspectingCombined && cascadeResult?.ok ? cascadeResult.naiveScalarLossSumDb[safeIdx] ?? null : null;
  const mismatchDeltaAtCursor =
    isInspectingCombined && cascadeResult?.ok ? cascadeResult.mismatchInteractionDb[safeIdx] ?? null : null;

  return (
    <div className="space-y-2.5 text-xs">
      {/* Honest scientific scope banner */}
      <div className="flex items-start gap-2 rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)]/70 px-2.5 py-1.5 text-[11px] text-[var(--ml-text-body)]">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--ml-accent-text)]" aria-hidden="true" />
        <p className="leading-snug">
          <strong className="text-[var(--ml-text-primary)]">Analytical two-port S-parameter model:</strong>{' '}
          Equal positive real Z<sub>0</sub> at both ports, cascade convention [V<sub>1</sub>; I<sub>1</sub>] = [A B; C D][V<sub>2</sub>; I<sub>2</sub>].
          Built-in presets are idealized math models (not measured component data). Passivity is checked via I − S†S and is distinct from RF stability.
        </p>
      </div>

      {/* Top preset, mode & export toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/40 px-2.5 py-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--ml-text-muted)]">
            <span className="font-medium">Preset</span>
            <select
              aria-label="Two-port network preset"
              value={activePresetId}
              onChange={(e) => applyPreset(e.target.value)}
              className="ml-select !min-h-[28px] !py-0.5 !pl-2 !pr-6 !text-[11px] !rounded-md"
            >
              {TWO_PORT_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
              {activePresetId === 'custom' && <option value="custom">Custom Configuration</option>}
            </select>
          </label>

          <div className="inline-flex rounded border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] p-0.5 text-[10.5px]">
            {(['single', 'cascade'] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => {
                  setMode(m);
                  if (m === 'cascade' && stages.length < 2) {
                    addStage();
                  }
                }}
                className={`rounded px-2 py-0.5 font-semibold capitalize cursor-pointer ${
                  mode === m
                    ? 'bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]'
                    : 'text-[var(--ml-text-muted)] hover:text-[var(--ml-text-primary)]'
                }`}
              >
                {m === 'single' ? 'Single Port' : 'Cascade (ABCD)'}
              </button>
            ))}
          </div>
        </div>

        {reportData && (onExportCsv || onPrintReport) && (
          <div className="flex items-center gap-1">
            {onExportCsv && (
              <button
                type="button"
                onClick={() => onExportCsv(reportData)}
                className="inline-flex min-h-[28px] items-center gap-1 rounded-md border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-2 text-[10.5px] font-medium text-[var(--ml-text-body)] hover:bg-[var(--ml-bg-subtle)] cursor-pointer"
              >
                <Download className="h-3 w-3" aria-hidden="true" />
                <span>CSV</span>
              </button>
            )}
            {onPrintReport && (
              <button
                type="button"
                onClick={() => onPrintReport(reportData)}
                className="inline-flex min-h-[28px] items-center gap-1 rounded-md border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-2 text-[10.5px] font-medium text-[var(--ml-text-body)] hover:bg-[var(--ml-bg-subtle)] cursor-pointer"
              >
                <Printer className="h-3 w-3" aria-hidden="true" />
                <span>Print Report</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Main responsive layout */}
      <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-12">
        {/* Left: Network stages, Z0 & sweep */}
        <div className="space-y-2 lg:col-span-4">
          <div className="rounded-xl border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[var(--ml-text-primary)]">
                {mode === 'cascade' ? 'Cascaded Stages (T₁·T₂·…)' : 'Two-Port Network'}
              </span>
              <button
                type="button"
                onClick={addStage}
                className="inline-flex items-center gap-1 rounded border border-dashed border-[var(--ml-border-strong)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--ml-text-secondary)] hover:border-[var(--ml-accent)] hover:text-[var(--ml-accent-text)] cursor-pointer"
              >
                <Plus className="h-2.5 w-2.5" aria-hidden="true" />
                <span>Stage</span>
              </button>
            </div>

            <div className="space-y-1.5">
              {(mode === 'cascade' ? stages : stages.slice(0, 1)).map((st, idx, arr) => (
                <div
                  key={st.id}
                  className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/50 p-2 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10.5px] font-semibold text-[var(--ml-text-primary)] truncate">
                      {mode === 'cascade' ? `T${idx + 1}: ` : ''}
                      {st.name}
                    </span>
                    <div className="flex items-center gap-0.5 shrink-0">
                      {mode === 'cascade' && (
                        <>
                          <button
                            type="button"
                            disabled={idx === 0}
                            aria-label={`Move ${st.name} earlier`}
                            onClick={() => moveStage(idx, -1)}
                            className="rounded p-0.5 text-[var(--ml-text-muted)] hover:bg-[var(--ml-bg-surface)] disabled:opacity-35 cursor-pointer"
                          >
                            <ArrowUp className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === arr.length - 1}
                            aria-label={`Move ${st.name} later`}
                            onClick={() => moveStage(idx, 1)}
                            className="rounded p-0.5 text-[var(--ml-text-muted)] hover:bg-[var(--ml-bg-surface)] disabled:opacity-35 cursor-pointer"
                          >
                            <ArrowDown className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </>
                      )}
                      {stages.length > 1 && (
                        <button
                          type="button"
                          aria-label={`Remove ${st.name}`}
                          onClick={() => removeStage(st.id)}
                          className="rounded p-0.5 text-[var(--ml-text-muted)] hover:bg-rose-500/10 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>

                  <select
                    aria-label={`Model type for ${st.name}`}
                    value={st.modelKind}
                    onChange={(e) => {
                      const nextKind = e.target.value as TwoPortModelKind;
                      const labelMatch = MODEL_OPTIONS.find((o) => o.value === nextKind)?.label ?? st.name;
                      patchStage(st.id, {
                        modelKind: nextKind,
                        name: labelMatch,
                        attenuationDb: st.attenuationDb ?? 6,
                        resistanceOhm: st.resistanceOhm ?? 50,
                        capacitanceF: st.capacitanceF ?? 31.83e-12,
                        inductanceH: st.inductanceH ?? 100e-9,
                        lineImpedanceOhm: st.lineImpedanceOhm ?? 75,
                        lineLengthM: st.lineLengthM ?? 0.5,
                        velocityFactor: st.velocityFactor ?? 0.66,
                        constantS: st.constantS ?? {
                          s11: complex(0.2, 0),
                          s12: complex(0.7, 0),
                          s21: complex(0.7, 0),
                          s22: complex(0.2, 0),
                        },
                        customPoints:
                          nextKind === 'custom-dataset'
                            ? parseCustomSParameterCsv(customCsvText[st.id] ?? DEFAULT_CUSTOM_CSV).ok
                              ? (parseCustomSParameterCsv(customCsvText[st.id] ?? DEFAULT_CUSTOM_CSV) as { ok: true; points: NonNullable<TwoPortStageConfig['customPoints']> }).points
                              : []
                            : st.customPoints,
                      });
                    }}
                    className="ml-select !min-h-[24px] w-full !py-0 !pl-1.5 !pr-5 !text-[10.5px]"
                  >
                    {MODEL_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  {st.modelKind === 'ideal-attenuator' && (
                    <label className="flex items-center justify-between gap-2 text-[10px] text-[var(--ml-text-muted)]">
                      <span>Attenuation (dB)</span>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={st.attenuationDb ?? 0}
                        onChange={(e) => patchStage(st.id, { attenuationDb: Number(e.target.value) })}
                        className="ml-input !min-h-[22px] !w-[72px] !px-1.5 !py-0 !text-[10.5px] font-mono tabular-nums"
                      />
                    </label>
                  )}

                  {st.modelKind === 'series-resistor' && (
                    <label className="flex items-center justify-between gap-2 text-[10px] text-[var(--ml-text-muted)]">
                      <span>Resistance R (Ω)</span>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={st.resistanceOhm ?? 0}
                        onChange={(e) => patchStage(st.id, { resistanceOhm: Number(e.target.value) })}
                        className="ml-input !min-h-[22px] !w-[72px] !px-1.5 !py-0 !text-[10.5px] font-mono tabular-nums"
                      />
                    </label>
                  )}

                  {st.modelKind === 'shunt-capacitor' && (
                    <label className="flex items-center justify-between gap-2 text-[10px] text-[var(--ml-text-muted)]">
                      <span>Capacitance C (pF)</span>
                      <input
                        type="number"
                        min={0.01}
                        step="any"
                        value={Number(((st.capacitanceF ?? 0) * 1e12).toPrecision(5))}
                        onChange={(e) => patchStage(st.id, { capacitanceF: Number(e.target.value) * 1e-12 })}
                        className="ml-input !min-h-[22px] !w-[72px] !px-1.5 !py-0 !text-[10.5px] font-mono tabular-nums"
                      />
                    </label>
                  )}

                  {st.modelKind === 'series-inductor' && (
                    <label className="flex items-center justify-between gap-2 text-[10px] text-[var(--ml-text-muted)]">
                      <span>Inductance L (nH)</span>
                      <input
                        type="number"
                        min={0.01}
                        step="any"
                        value={Number(((st.inductanceH ?? 0) * 1e9).toPrecision(5))}
                        onChange={(e) => patchStage(st.id, { inductanceH: Number(e.target.value) * 1e-9 })}
                        className="ml-input !min-h-[22px] !w-[72px] !px-1.5 !py-0 !text-[10.5px] font-mono tabular-nums"
                      />
                    </label>
                  )}

                  {st.modelKind === 'transmission-line' && (
                    <div className="grid grid-cols-3 gap-1 text-[10px] text-[var(--ml-text-muted)]">
                      <label className="space-y-0.5">
                        <span>Z<sub>c</sub> (Ω)</span>
                        <input
                          type="number"
                          min={0.1}
                          step="any"
                          value={st.lineImpedanceOhm ?? 50}
                          onChange={(e) => patchStage(st.id, { lineImpedanceOhm: Number(e.target.value) })}
                          className="ml-input !min-h-[22px] w-full !px-1 !py-0 !text-[10px] font-mono tabular-nums"
                        />
                      </label>
                      <label className="space-y-0.5">
                        <span>l (m)</span>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={st.lineLengthM ?? 0.5}
                          onChange={(e) => patchStage(st.id, { lineLengthM: Number(e.target.value) })}
                          className="ml-input !min-h-[22px] w-full !px-1 !py-0 !text-[10px] font-mono tabular-nums"
                        />
                      </label>
                      <label className="space-y-0.5">
                        <span>VF</span>
                        <input
                          type="number"
                          min={0.01}
                          max={1}
                          step={0.01}
                          value={st.velocityFactor ?? 0.66}
                          onChange={(e) => patchStage(st.id, { velocityFactor: Number(e.target.value) })}
                          className="ml-input !min-h-[22px] w-full !px-1 !py-0 !text-[10px] font-mono tabular-nums"
                        />
                      </label>
                    </div>
                  )}

                  {st.modelKind === 'constant-s' && st.constantS && (
                    <div className="space-y-1 font-mono text-[9.5px] text-[var(--ml-text-muted)]">
                      {(['s11', 's12', 's21', 's22'] as const).map((key) => (
                        <div key={key} className="flex items-center justify-between gap-1">
                          <span className="uppercase font-semibold">{key}</span>
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              step="any"
                              aria-label={`${st.name} ${key} real`}
                              value={st.constantS![key].re}
                              onChange={(e) =>
                                patchStage(st.id, {
                                  constantS: {
                                    ...st.constantS!,
                                    [key]: complex(Number(e.target.value), st.constantS![key].im),
                                  },
                                })
                              }
                              className="ml-input !min-h-[20px] !w-[54px] !px-1 !py-0 !text-[10px] tabular-nums"
                            />
                            <span>+j</span>
                            <input
                              type="number"
                              step="any"
                              aria-label={`${st.name} ${key} imaginary`}
                              value={st.constantS![key].im}
                              onChange={(e) =>
                                patchStage(st.id, {
                                  constantS: {
                                    ...st.constantS!,
                                    [key]: complex(st.constantS![key].re, Number(e.target.value)),
                                  },
                                })
                              }
                              className="ml-input !min-h-[20px] !w-[54px] !px-1 !py-0 !text-[10px] tabular-nums"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {st.modelKind === 'custom-dataset' && (
                    <div className="space-y-1">
                      <textarea
                        rows={4}
                        aria-label={`Custom S-parameter CSV for ${st.name}`}
                        value={customCsvText[st.id] ?? DEFAULT_CUSTOM_CSV}
                        onChange={(e) => {
                          const txt = e.target.value;
                          setCustomCsvText((prev) => ({ ...prev, [st.id]: txt }));
                          const parsed = parseCustomSParameterCsv(txt);
                          if (parsed.ok) {
                            patchStage(st.id, { customPoints: parsed.points });
                          }
                        }}
                        className="w-full rounded border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] p-1.5 font-mono text-[9.5px] leading-tight text-[var(--ml-text-primary)]"
                      />
                      <p className="text-[9.5px] text-[var(--ml-text-muted)]">
                        Format: fHz, S11re, S11im, S12re, S12im, S21re, S21im, S22re, S22im
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Shared Reference Z0 */}
            <div className="border-t border-[var(--ml-border-subtle)] pt-1.5 flex items-center justify-between gap-2 text-[10.5px]">
              <span className="font-semibold text-[var(--ml-text-secondary)]">
                Shared Z<sub>0</sub> (real Ω)
              </span>
              <div className="flex items-center gap-1">
                {[50, 75].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setZ0Ohm(r)}
                    className={`rounded border px-1.5 py-0.5 font-mono text-[9.5px] cursor-pointer ${
                      z0Ohm === r
                        ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)] font-semibold'
                        : 'border-[var(--ml-border)] text-[var(--ml-text-muted)]'
                    }`}
                  >
                    {r}
                  </button>
                ))}
                <input
                  type="number"
                  min={0.1}
                  step="any"
                  aria-label="Shared reference impedance Z0 in ohms"
                  value={z0Ohm}
                  onChange={(e) => setZ0Ohm(Number(e.target.value))}
                  className="ml-input !min-h-[22px] !w-[58px] !px-1 !py-0 !text-[10.5px] font-mono tabular-nums"
                />
              </div>
            </div>
          </div>

          {/* Sweep config */}
          <div className="rounded-xl border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] p-2.5 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-[var(--ml-text-primary)]">
                Frequency Grid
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
                aria-label="Two-port sweep start frequency"
                value={Number((sweep.startHz / startUnit.scale).toPrecision(4))}
                onChange={(e) => setSweep((p) => ({ ...p, startHz: Number(e.target.value) * startUnit.scale }))}
                className="ml-input !min-h-[22px] !px-1 !py-0 !text-[10px] font-mono tabular-nums"
              />
              <input
                type="number"
                min={0.001}
                step="any"
                aria-label="Two-port sweep stop frequency"
                value={Number((sweep.stopHz / stopUnit.scale).toPrecision(4))}
                onChange={(e) => setSweep((p) => ({ ...p, stopHz: Number(e.target.value) * stopUnit.scale }))}
                className="ml-input !min-h-[22px] !px-1 !py-0 !text-[10px] font-mono tabular-nums"
              />
              <input
                type="number"
                min={MIN_RF_SWEEP_POINTS}
                max={MAX_RF_SWEEP_POINTS}
                step={1}
                aria-label="Two-port sweep points"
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

        {/* Center + Right: Charts, Inspection, ABCD, Cascade Comparison & Diagnostics */}
        <div className="space-y-2.5 lg:col-span-8">
          {!stageBuild.ok ? (
            <div
              role="alert"
              className="flex min-h-[180px] flex-col items-center justify-center rounded-xl border border-rose-500/35 bg-rose-500/10 p-4 text-center text-rose-800 dark:text-rose-200"
            >
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              <div className="mt-1.5 text-xs font-semibold">Invalid Two-Port Configuration</div>
              <p className="mt-1 max-w-sm text-[11px] leading-relaxed">{stageBuild.error}</p>
            </div>
          ) : cascadeResult && !cascadeResult.ok ? (
            <div
              role="alert"
              className="flex min-h-[180px] flex-col items-center justify-center rounded-xl border border-rose-500/35 bg-rose-500/10 p-4 text-center text-rose-800 dark:text-rose-200"
            >
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              <div className="mt-1.5 text-xs font-semibold">Cascade Compatibility Error</div>
              <p className="mt-1 max-w-sm text-[11px] leading-relaxed">{cascadeResult.error}</p>
            </div>
          ) : activeDataset ? (
            <>
              {/* Stage-by-stage inspection bar (when cascading) */}
              {mode === 'cascade' && cascadeResult?.ok && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-2.5 py-1.5">
                  <div className="flex flex-wrap items-center gap-1 text-[10.5px]">
                    <span className="font-medium text-[var(--ml-text-muted)] mr-1">Inspect:</span>
                    <button
                      type="button"
                      aria-pressed={inspectTarget === 'combined'}
                      onClick={() => setInspectTarget('combined')}
                      className={`rounded px-2 py-0.5 font-semibold cursor-pointer ${
                        inspectTarget === 'combined'
                          ? 'bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]'
                          : 'text-[var(--ml-text-muted)] hover:bg-[var(--ml-bg-subtle)]'
                      }`}
                    >
                      Combined (T<sub>total</sub>)
                    </button>
                    {stageBuild.datasets.map((ds, i) => (
                      <button
                        key={ds.id}
                        type="button"
                        aria-pressed={inspectTarget === ds.id}
                        onClick={() => setInspectTarget(ds.id)}
                        className={`rounded px-2 py-0.5 font-medium cursor-pointer ${
                          inspectTarget === ds.id
                            ? 'bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)] font-semibold'
                            : 'text-[var(--ml-text-muted)] hover:bg-[var(--ml-bg-subtle)]'
                        }`}
                      >
                        T{i + 1}: {ds.name}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    aria-pressed={showSmithPreview}
                    onClick={() => setShowSmithPreview((v) => !v)}
                    className="rounded border border-[var(--ml-border)] px-2 py-0.5 text-[10px] font-medium text-[var(--ml-text-secondary)] hover:bg-[var(--ml-bg-subtle)] cursor-pointer"
                  >
                    {showSmithPreview ? 'Hide S11 Smith' : 'Show S11 Smith'}
                  </button>
                </div>
              )}

              {/* Frequency-response charts */}
              <SParameterCharts
                activeDataset={activeDataset}
                cascadeStages={isInspectingCombined ? stageBuild.datasets : []}
                selectedIndex={safeIdx}
                onSelectIndex={setSelectedIndex}
                spacing={sweep.spacing}
              />

              {/* Optional Smith Chart for S11 */}
              {showSmithPreview && (
                <SmithChart
                  title={`${activeDataset.name} — S11 Smith Chart`}
                  points={smithPoints}
                  selectedIndex={safeIdx}
                  onSelectIndex={setSelectedIndex}
                />
              )}

              {/* Selected frequency S-matrix, ABCD matrix & Cascade comparison */}
              {selectedPt && (
                <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                  {/* S-parameters table */}
                  <div className="rounded-xl border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] p-2.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[var(--ml-text-primary)]">
                        S-Parameters @ {formatFrequencyHz(selectedPt.frequencyHz)}
                      </span>
                      <span className="font-mono text-[10px] text-[var(--ml-text-muted)]">
                        Z₀ = {z0Ohm} Ω
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-x-2 gap-y-1 font-mono text-[10px] tabular-nums">
                      {(['s11', 's12', 's21', 's22'] as const).map((k) => {
                        const m = selectedPt.metrics[k];
                        return (
                          <div key={k} className="rounded bg-[var(--ml-bg-subtle)]/60 px-1.5 py-1">
                            <div className="flex justify-between">
                              <span className="uppercase font-semibold text-[var(--ml-text-secondary)]">{k}</span>
                              <span className="text-[var(--ml-text-primary)] font-semibold">
                                {fmtDb(m.magnitudeDb, 2)}
                              </span>
                            </div>
                            <div className="text-[9.5px] text-[var(--ml-text-muted)]">
                              {m.magnitude.toFixed(4)} ∠{m.phaseDeg.toFixed(1)}° ({m.phaseRad.toFixed(2)} rad)
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 border-t border-[var(--ml-border-subtle)] pt-1 font-mono text-[10px] tabular-nums">
                      <span className="text-[var(--ml-text-muted)]">RL<sub>in</sub> / RL<sub>out</sub></span>
                      <span className="text-right text-[var(--ml-text-primary)]">
                        {fmtDb(selectedPt.metrics.returnLossInDb, 2)} / {fmtDb(selectedPt.metrics.returnLossOutDb, 2)}
                      </span>
                      <span className="text-[var(--ml-text-muted)]">Insertion Loss (IL)</span>
                      <span className="text-right font-semibold text-[var(--ml-text-primary)]">
                        {fmtDb(selectedPt.metrics.insertionLossDb, 2)}
                      </span>
                      <span className="text-[var(--ml-text-muted)]">Group Delay τ<sub>g21</sub></span>
                      <span className="text-right text-[var(--ml-text-primary)]">
                        {fmtDelay(selectedPt.groupDelay21Sec)}
                      </span>
                      {naiveSumAtCursor !== null && mismatchDeltaAtCursor !== null && (
                        <>
                          <span className="text-[var(--ml-text-muted)]">Naive Σ IL (dB)</span>
                          <span className="text-right text-amber-700 dark:text-amber-300 font-semibold">
                            {naiveSumAtCursor.toFixed(2)} dB (Δ={mismatchDeltaAtCursor >= 0 ? '+' : ''}{mismatchDeltaAtCursor.toFixed(2)})
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* ABCD matrix + Diagnostics */}
                  <div className="rounded-xl border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] p-2.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[var(--ml-text-primary)]">
                        ABCD Matrix &amp; Diagnostics
                      </span>
                      <span className="text-[9.5px] font-mono text-[var(--ml-text-muted)]">
                        [V₁;I₁]=T[V₂;I₂]
                      </span>
                    </div>

                    {selectedPt.abcd ? (
                      <div className="grid grid-cols-2 gap-1 font-mono text-[10px] tabular-nums">
                        <div className="rounded bg-[var(--ml-bg-subtle)]/60 px-1.5 py-0.5">
                          <span className="text-[var(--ml-text-muted)]">A </span>
                          <span className="text-[var(--ml-text-primary)]">{formatComplex(selectedPt.abcd.a, 3)}</span>
                        </div>
                        <div className="rounded bg-[var(--ml-bg-subtle)]/60 px-1.5 py-0.5">
                          <span className="text-[var(--ml-text-muted)]">B </span>
                          <span className="text-[var(--ml-text-primary)]">{formatComplex(selectedPt.abcd.b, 2)} Ω</span>
                        </div>
                        <div className="rounded bg-[var(--ml-bg-subtle)]/60 px-1.5 py-0.5">
                          <span className="text-[var(--ml-text-muted)]">C </span>
                          <span className="text-[var(--ml-text-primary)]">{formatComplex(selectedPt.abcd.c, 4)} S</span>
                        </div>
                        <div className="rounded bg-[var(--ml-bg-subtle)]/60 px-1.5 py-0.5">
                          <span className="text-[var(--ml-text-muted)]">D </span>
                          <span className="text-[var(--ml-text-primary)]">{formatComplex(selectedPt.abcd.d, 3)}</span>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded border border-amber-500/35 bg-amber-500/10 px-2 py-1 text-[10px] text-amber-900 dark:text-amber-200">
                        {selectedPt.abcdError ?? 'ABCD conversion singular at this frequency.'}
                      </div>
                    )}

                    {/* Property status pills */}
                    <div className="grid grid-cols-2 gap-1 pt-0.5 text-[10px]">
                      <div className={`rounded px-1.5 py-0.5 font-medium ${selectedPt.diagnostics.isReciprocal ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'bg-[var(--ml-bg-subtle)] text-[var(--ml-text-secondary)]'}`}>
                        Reciprocal: {selectedPt.diagnostics.isReciprocal ? 'Yes' : 'No'}
                      </div>
                      <div className={`rounded px-1.5 py-0.5 font-medium ${selectedPt.diagnostics.isPassive ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'}`}>
                        Passive: {selectedPt.diagnostics.isPassive ? 'Yes' : 'No (Active)'}
                      </div>
                      <div className={`rounded px-1.5 py-0.5 font-medium ${selectedPt.diagnostics.isLossless ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'bg-[var(--ml-bg-subtle)] text-[var(--ml-text-secondary)]'}`}>
                        Lossless: {selectedPt.diagnostics.isLossless ? 'Yes' : 'No'}
                      </div>
                      <div className="rounded bg-[var(--ml-bg-subtle)] px-1.5 py-0.5 font-medium text-[var(--ml-text-muted)]">
                        Stability: Not evaluated
                      </div>
                    </div>

                    <div className="font-mono text-[9.5px] text-[var(--ml-text-muted)]">
                      λ<sub>min</sub>(I − S†S) = {selectedPt.diagnostics.minPassivityEigenvalue.toFixed(4)}
                    </div>
                  </div>
                </div>
              )}

              {/* Warnings */}
              {((cascadeResult?.ok && cascadeResult.warnings.length > 0) ||
                activeDataset.diagnostics.warnings.length > 0) && (
                <div className="space-y-0.5 rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1.5 text-[10px] text-amber-900 dark:text-amber-200">
                  {[
                    ...new Set([
                      ...(cascadeResult?.ok ? cascadeResult.warnings : []),
                      ...activeDataset.diagnostics.warnings,
                    ]),
                  ].map((w, i) => (
                    <p key={i} className="leading-snug">{w}</p>
                  ))}
                </div>
              )}

              {/* Collapsible scientific property distinctions */}
              <details className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/40 px-2.5 py-1.5 text-[10px] text-[var(--ml-text-secondary)]">
                <summary className="cursor-pointer font-semibold text-[var(--ml-text-primary)]">
                  Distinctions: Reciprocity, Passivity, Losslessness &amp; Stability
                </summary>
                <div className="mt-1.5 space-y-1">
                  {TWO_PORT_PROPERTY_DISTINCTIONS.map((item) => (
                    <p key={item.property} className="leading-snug">
                      <strong className="text-[var(--ml-text-primary)]">{item.property}:</strong>{' '}
                      {item.definition}
                    </p>
                  ))}
                </div>
              </details>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
