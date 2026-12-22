import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, RotateCcw, Sparkles } from 'lucide-react';
import type {
  CapacitorModelConfig,
  ComponentModelConfig,
  InductorModelConfig,
  LossAwareObjectiveKind,
  MatchingElementModelMap,
  MatchingModelReportSummary,
  ModelValidityRegion,
  ResistorModelConfig,
  TransmissionLineModelConfig,
} from '../../types/virtualLabComponentModels';
import type {
  MatchingComponentConstraints,
  MatchingNetworkCandidate,
  MatchingSweepConfig,
} from '../../types/virtualLabMatching';
import type { AttenuationUnit } from '../../types/virtualLabTransmissionLine';
import { formatFrequencyHz } from '../../features/virtual-lab/complexImpedance';
import {
  createDefaultNonIdealModelForElement,
  createIdealComponentModelForElement,
  describeComponentModel,
  evaluateElementModelSweep,
  getEffectiveModelForElement,
} from '../../features/virtual-lab/componentModels';
import {
  buildMatchingModelReportSummary,
  compareIdealVsNonIdeal,
  optimizeMatchingLossAware,
  type LossAwareOptimizationResult,
} from '../../features/virtual-lab/lossAwareMatching';

interface ComponentModelEditorProps {
  candidate: MatchingNetworkCandidate;
  sweepConfig: MatchingSweepConfig;
  constraints?: MatchingComponentConstraints;
  modelMap: MatchingElementModelMap;
  onChangeModelMap: (next: MatchingElementModelMap) => void;
  physicalTempK: number;
  onChangePhysicalTempK: (k: number) => void;
  noiseAccountingMode: 'component-thermal' | 'equivalent-noise-parameters' | 'none';
  onChangeNoiseAccountingMode: (m: 'component-thermal' | 'equivalent-noise-parameters' | 'none') => void;
  onApplyOptimizedCandidate: (nextCandidate: MatchingNetworkCandidate, optRes: LossAwareOptimizationResult) => void;
  onModelReportChange?: (summary: MatchingModelReportSummary) => void;
}

/**
 * Splits a series of (x, y, valid) points into separate polyline strings so
 * invalid or singular frequency points visibly BREAK the line instead of
 * connecting across discontinuities.
 */
function buildSegmentedPolylineStrings(
  points: ReadonlyArray<{ x: number; y: number | null; valid: boolean }>
): string[] {
  const segments: string[] = [];
  let current: string[] = [];
  for (const pt of points) {
    if (!pt.valid || pt.y === null || !Number.isFinite(pt.y)) {
      if (current.length >= 2) segments.push(current.join(' '));
      current = [];
    } else {
      current.push(`${pt.x.toFixed(1)},${pt.y.toFixed(1)}`);
    }
  }
  if (current.length >= 2) segments.push(current.join(' '));
  return segments;
}

function fmtDb(v: number | null | undefined, digits = 2): string {
  if (v === null || v === undefined || Number.isNaN(v)) return '—';
  if (!Number.isFinite(v)) return v > 0 ? '∞ dB' : '−∞ dB';
  return `${v.toFixed(digits)} dB`;
}

function validityBadgeClass(region: ModelValidityRegion): string {
  switch (region) {
    case 'valid':
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300';
    case 'approaching-srf':
      return 'bg-amber-500/15 text-amber-700 dark:text-amber-300';
    case 'near-srf':
    case 'beyond-srf':
      return 'bg-rose-500/15 text-rose-700 dark:text-rose-300';
    case 'invalid':
      return 'bg-red-600/20 text-red-700 dark:text-red-300';
  }
}

export function ComponentModelEditor({
  candidate,
  sweepConfig,
  constraints,
  modelMap,
  onChangeModelMap,
  physicalTempK,
  onChangePhysicalTempK,
  noiseAccountingMode,
  onChangeNoiseAccountingMode,
  onApplyOptimizedCandidate,
  onModelReportChange,
}: ComponentModelEditorProps) {
  const [inspectElementId, setInspectElementId] = useState<string>(candidate.elements[0]?.id ?? '');
  const [objectiveKind, setObjectiveKind] = useState<LossAwareObjectiveKind>('weighted-multi-objective');
  const [lossOptResult, setLossOptResult] = useState<LossAwareOptimizationResult | null>(null);

  const comparison = useMemo(() => {
    const res = compareIdealVsNonIdeal({
      candidate,
      sweepConfig,
      modelMap,
      physicalTempK,
      noiseAccountingMode,
    });
    if (onModelReportChange) {
      const summary = buildMatchingModelReportSummary({
        candidate,
        modelMap,
        comparison: res,
        physicalTempK,
        noiseAccountingMode,
      });
      // Notify parent passively on render-derived memo change only via explicit handlers below or effect
      void summary;
    }
    return res;
  }, [candidate, modelMap, noiseAccountingMode, onModelReportChange, physicalTempK, sweepConfig]);

  const emitSummary = (nextMap: MatchingElementModelMap, nextTemp = physicalTempK, nextNoise = noiseAccountingMode) => {
    if (!onModelReportChange) return;
    const comp = compareIdealVsNonIdeal({
      candidate,
      sweepConfig,
      modelMap: nextMap,
      physicalTempK: nextTemp,
      noiseAccountingMode: nextNoise,
    });
    onModelReportChange(
      buildMatchingModelReportSummary({
        candidate,
        modelMap: nextMap,
        comparison: comp,
        physicalTempK: nextTemp,
        noiseAccountingMode: nextNoise,
      })
    );
  };

  const updateElementModel = (elementId: string, model: ComponentModelConfig) => {
    const nextMap = { ...modelMap, [elementId]: model };
    onChangeModelMap(nextMap);
    emitSummary(nextMap);
  };

  const handleApplyDefaultNonIdealAll = () => {
    const next: Record<string, ComponentModelConfig> = {};
    for (const el of candidate.elements) {
      next[el.id] = createDefaultNonIdealModelForElement(el, candidate.centerFrequencyHz);
    }
    onChangeModelMap(next);
    emitSummary(next);
  };

  const handleResetAllIdeal = () => {
    const next: Record<string, ComponentModelConfig> = {};
    for (const el of candidate.elements) {
      next[el.id] = createIdealComponentModelForElement(el);
    }
    onChangeModelMap(next);
    setLossOptResult(null);
    emitSummary(next);
  };

  const handleLossAwareOptimize = () => {
    const res = optimizeMatchingLossAware({
      candidate,
      sweepConfig,
      modelMap,
      objectiveKind,
      constraints,
      physicalTempK,
    });
    setLossOptResult(res);
    if (res.ok) {
      onApplyOptimizedCandidate(res.optimizedCandidate, res);
    }
  };

  const inspectedEl =
    candidate.elements.find((e) => e.id === inspectElementId) ?? candidate.elements[0] ?? null;
  const inspectedModel = inspectedEl ? getEffectiveModelForElement(inspectedEl, modelMap) : null;
  const componentSweep = useMemo(() => {
    if (!inspectedEl || !inspectedModel || inspectedModel.kind === 'transmission-line') return null;
    return evaluateElementModelSweep(inspectedEl, inspectedModel, {
      startHz: sweepConfig.startHz,
      stopHz: sweepConfig.stopHz,
      points: Math.min(81, Math.max(25, sweepConfig.points)),
      spacing: sweepConfig.spacing,
    });
  }, [inspectedEl, inspectedModel, sweepConfig]);

  const idealPts = comparison.ideal.points;
  const nonIdealPts = comparison.nonIdeal.points;
  const fMin = sweepConfig.startHz;
  const fMax = sweepConfig.stopHz;
  const fSpan = Math.max(1, fMax - fMin);

  return (
    <div className="rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)]/20 p-2.5 space-y-2.5 text-[10px]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-[11px] font-semibold text-[var(--ml-text-primary)]">
            Non-Ideal Component Models &amp; Loss-Aware Analysis
          </h4>
          <p className="text-[9.5px] text-[var(--ml-text-muted)]">
            Ideal lossless synthesis stays untouched. Configure finite Q, ESR, parasitics, SRF, and lossy lines per element.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleApplyDefaultNonIdealAll}
            className="rounded border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-2 py-0.5 text-[9.5px] font-medium text-[var(--ml-text-primary)] hover:bg-[var(--ml-bg-subtle)]"
          >
            Apply Realistic Defaults
          </button>
          <button
            type="button"
            onClick={handleResetAllIdeal}
            className="inline-flex items-center gap-1 rounded border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-2 py-0.5 text-[9.5px] font-medium text-[var(--ml-text-secondary)] hover:bg-[var(--ml-bg-subtle)]"
          >
            <RotateCcw className="h-2.5 w-2.5" aria-hidden="true" />
            <span>Reset to Ideal</span>
          </button>
        </div>
      </div>

      {/* Physical temperature & thermal noise accounting mode */}
      <div className="flex flex-wrap items-center gap-3 rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] px-2 py-1.5">
        <label className="inline-flex items-center gap-1 text-[9.5px] text-[var(--ml-text-secondary)]">
          <span>Physical T (K)</span>
          <input
            type="number"
            min={1}
            step={1}
            value={physicalTempK}
            onChange={(e) => {
              const v = Math.max(1, Number(e.target.value) || 290);
              onChangePhysicalTempK(v);
              emitSummary(modelMap, v, noiseAccountingMode);
            }}
            className="w-16 rounded border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)]/40 px-1 py-0.5 font-mono text-[9.5px]"
          />
        </label>
        <label className="inline-flex items-center gap-1 text-[9.5px] text-[var(--ml-text-secondary)]">
          <span>Thermal Noise Mode</span>
          <select
            value={noiseAccountingMode}
            onChange={(e) => {
              const nextMode = e.target.value as 'component-thermal' | 'equivalent-noise-parameters' | 'none';
              onChangeNoiseAccountingMode(nextMode);
              emitSummary(modelMap, physicalTempK, nextMode);
            }}
            className="rounded border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)]/40 px-1 py-0.5 text-[9.5px]"
          >
            <option value="component-thermal">Component Thermal (Bosma FDT)</option>
            <option value="equivalent-noise-parameters">Suppress (Using IEEE Noise Params)</option>
            <option value="none">Disabled</option>
          </select>
        </label>
        <span className="text-[9px] text-[var(--ml-text-muted)]">
          Prevents double-counting passive thermal noise with equivalent IEEE noise parameters.
        </span>
      </div>

      {/* Per-element model cards */}
      <div className="space-y-1.5">
        {candidate.elements.map((el) => {
          const m = getEffectiveModelForElement(el, modelMap);
          const sum = comparison.nonIdeal.elementSummaries.find((s) => s.elementId === el.id);
          const isNonIdeal = m.mode === 'non-ideal';
          return (
            <div
              key={el.id}
              className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-2 space-y-1.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setInspectElementId(el.id)}
                    className={`font-semibold text-left ${inspectedEl?.id === el.id ? 'underline text-[var(--ml-accent)]' : 'text-[var(--ml-text-primary)]'}`}
                  >
                    {el.label}
                  </button>
                  <span className="text-[9px] text-[var(--ml-text-muted)]">({el.placement})</span>
                  {sum && (
                    <span className={`rounded px-1.5 py-0.5 text-[8.5px] font-medium ${validityBadgeClass(sum.validityAtCenter)}`}>
                      {sum.validityAtCenter}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <select
                    aria-label={`${el.label} model mode`}
                    value={m.mode}
                    onChange={(e) => {
                      const nextMode = e.target.value as 'ideal' | 'non-ideal';
                      if (nextMode === 'ideal') {
                        updateElementModel(el.id, createIdealComponentModelForElement(el));
                      } else {
                        updateElementModel(el.id, createDefaultNonIdealModelForElement(el, candidate.centerFrequencyHz));
                      }
                    }}
                    className="rounded border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)]/40 px-1.5 py-0.5 text-[9.5px]"
                  >
                    <option value="ideal">Ideal</option>
                    <option value="non-ideal">Non-Ideal</option>
                  </select>
                </div>
              </div>

              <div className="text-[9px] font-mono text-[var(--ml-text-secondary)]">
                {describeComponentModel(el, m)}
                {sum?.esrAtCenterOhm !== null && sum?.esrAtCenterOhm !== undefined ? ` · ESR@f₀=${sum.esrAtCenterOhm.toFixed(3)} Ω` : ''}
                {sum?.qAtCenter !== null && sum?.qAtCenter !== undefined ? ` · Q@f₀=${sum.qAtCenter.toFixed(1)}` : ''}
                {sum?.selfResonantFrequencyHz ? ` · SRF=${formatFrequencyHz(sum.selfResonantFrequencyHz)}` : ''}
              </div>

              {/* Inductor controls */}
              {isNonIdeal && m.kind === 'inductor' && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[9px]">
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[var(--ml-text-muted)]">Loss Spec</span>
                    <select
                      value={m.lossSpec}
                      onChange={(e) => {
                        const lossSpec = e.target.value as InductorModelConfig['lossSpec'];
                        updateElementModel(el.id, {
                          ...m,
                          lossSpec,
                          esrOhm: lossSpec === 'esr' ? m.esrOhm ?? 0.5 : undefined,
                          qualityFactor: lossSpec === 'q-at-freq' ? m.qualityFactor ?? 45 : undefined,
                          qFrequencyHz: lossSpec === 'q-at-freq' ? m.qFrequencyHz ?? candidate.centerFrequencyHz : undefined,
                        });
                      }}
                      className="rounded border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)]/40 px-1 py-0.5"
                    >
                      <option value="none">Lossless</option>
                      <option value="esr">Series R_s (Ω)</option>
                      <option value="q-at-freq">Finite Q @ f</option>
                    </select>
                  </label>
                  {m.lossSpec === 'esr' && (
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[var(--ml-text-muted)]">R_s (Ω)</span>
                      <input
                        type="number"
                        min={0}
                        step={0.05}
                        value={m.esrOhm ?? 0}
                        onChange={(e) => updateElementModel(el.id, { ...m, esrOhm: Math.max(0, Number(e.target.value) || 0) })}
                        className="rounded border border-[var(--ml-border)] px-1 py-0.5 font-mono"
                      />
                    </label>
                  )}
                  {m.lossSpec === 'q-at-freq' && (
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[var(--ml-text-muted)]">Q Factor</span>
                      <input
                        type="number"
                        min={1}
                        step={1}
                        value={m.qualityFactor ?? 45}
                        onChange={(e) => updateElementModel(el.id, { ...m, qualityFactor: Math.max(0.5, Number(e.target.value) || 1) })}
                        className="rounded border border-[var(--ml-border)] px-1 py-0.5 font-mono"
                      />
                    </label>
                  )}
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[var(--ml-text-muted)]">Parasitic Spec</span>
                    <select
                      value={m.parasiticSpec}
                      onChange={(e) => {
                        const parasiticSpec = e.target.value as InductorModelConfig['parasiticSpec'];
                        updateElementModel(el.id, {
                          ...m,
                          parasiticSpec,
                          parallelCapacitanceF: parasiticSpec === 'cp' ? m.parallelCapacitanceF ?? 0.2e-12 : undefined,
                          selfResonantFrequencyHz: parasiticSpec === 'srf' ? m.selfResonantFrequencyHz ?? candidate.centerFrequencyHz * 4 : undefined,
                        });
                      }}
                      className="rounded border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)]/40 px-1 py-0.5"
                    >
                      <option value="none">None</option>
                      <option value="cp">C_p (pF)</option>
                      <option value="srf">SRF (GHz)</option>
                    </select>
                  </label>
                  {m.parasiticSpec === 'cp' && (
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[var(--ml-text-muted)]">C_p (pF)</span>
                      <input
                        type="number"
                        min={0}
                        step={0.05}
                        value={Number(((m.parallelCapacitanceF ?? 0) * 1e12).toFixed(4))}
                        onChange={(e) => updateElementModel(el.id, { ...m, parallelCapacitanceF: Math.max(0, (Number(e.target.value) || 0) * 1e-12) })}
                        className="rounded border border-[var(--ml-border)] px-1 py-0.5 font-mono"
                      />
                    </label>
                  )}
                  {m.parasiticSpec === 'srf' && (
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[var(--ml-text-muted)]">f_SRF (GHz)</span>
                      <input
                        type="number"
                        min={0.01}
                        step={0.1}
                        value={Number(((m.selfResonantFrequencyHz ?? candidate.centerFrequencyHz * 4) / 1e9).toFixed(4))}
                        onChange={(e) => updateElementModel(el.id, { ...m, selfResonantFrequencyHz: Math.max(1e6, (Number(e.target.value) || 1) * 1e9) })}
                        className="rounded border border-[var(--ml-border)] px-1 py-0.5 font-mono"
                      />
                    </label>
                  )}
                </div>
              )}

              {/* Capacitor controls */}
              {isNonIdeal && m.kind === 'capacitor' && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[9px]">
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[var(--ml-text-muted)]">Loss Spec</span>
                    <select
                      value={m.lossSpec}
                      onChange={(e) => {
                        const lossSpec = e.target.value as CapacitorModelConfig['lossSpec'];
                        updateElementModel(el.id, {
                          ...m,
                          lossSpec,
                          esrOhm: lossSpec === 'esr' ? m.esrOhm ?? 0.25 : undefined,
                          qualityFactor: lossSpec === 'q-at-freq' ? m.qualityFactor ?? 120 : undefined,
                          qFrequencyHz: lossSpec === 'q-at-freq' ? m.qFrequencyHz ?? candidate.centerFrequencyHz : undefined,
                        });
                      }}
                      className="rounded border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)]/40 px-1 py-0.5"
                    >
                      <option value="none">Lossless</option>
                      <option value="esr">ESR (Ω)</option>
                      <option value="q-at-freq">Finite Q @ f</option>
                    </select>
                  </label>
                  {m.lossSpec === 'esr' && (
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[var(--ml-text-muted)]">ESR (Ω)</span>
                      <input
                        type="number"
                        min={0}
                        step={0.05}
                        value={m.esrOhm ?? 0}
                        onChange={(e) => updateElementModel(el.id, { ...m, esrOhm: Math.max(0, Number(e.target.value) || 0) })}
                        className="rounded border border-[var(--ml-border)] px-1 py-0.5 font-mono"
                      />
                    </label>
                  )}
                  {m.lossSpec === 'q-at-freq' && (
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[var(--ml-text-muted)]">Q Factor</span>
                      <input
                        type="number"
                        min={1}
                        step={5}
                        value={m.qualityFactor ?? 120}
                        onChange={(e) => updateElementModel(el.id, { ...m, qualityFactor: Math.max(0.5, Number(e.target.value) || 1) })}
                        className="rounded border border-[var(--ml-border)] px-1 py-0.5 font-mono"
                      />
                    </label>
                  )}
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[var(--ml-text-muted)]">Parasitic Spec</span>
                    <select
                      value={m.parasiticSpec}
                      onChange={(e) => {
                        const parasiticSpec = e.target.value as CapacitorModelConfig['parasiticSpec'];
                        updateElementModel(el.id, {
                          ...m,
                          parasiticSpec,
                          seriesInductanceH: parasiticSpec === 'esl' ? m.seriesInductanceH ?? 0.4e-9 : undefined,
                          selfResonantFrequencyHz: parasiticSpec === 'srf' ? m.selfResonantFrequencyHz ?? candidate.centerFrequencyHz * 4 : undefined,
                        });
                      }}
                      className="rounded border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)]/40 px-1 py-0.5"
                    >
                      <option value="none">None</option>
                      <option value="esl">ESL (nH)</option>
                      <option value="srf">SRF (GHz)</option>
                    </select>
                  </label>
                  {m.parasiticSpec === 'esl' && (
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[var(--ml-text-muted)]">ESL (nH)</span>
                      <input
                        type="number"
                        min={0}
                        step={0.05}
                        value={Number(((m.seriesInductanceH ?? 0) * 1e9).toFixed(4))}
                        onChange={(e) => updateElementModel(el.id, { ...m, seriesInductanceH: Math.max(0, (Number(e.target.value) || 0) * 1e-9) })}
                        className="rounded border border-[var(--ml-border)] px-1 py-0.5 font-mono"
                      />
                    </label>
                  )}
                  {m.parasiticSpec === 'srf' && (
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[var(--ml-text-muted)]">f_SRF (GHz)</span>
                      <input
                        type="number"
                        min={0.01}
                        step={0.1}
                        value={Number(((m.selfResonantFrequencyHz ?? candidate.centerFrequencyHz * 4) / 1e9).toFixed(4))}
                        onChange={(e) => updateElementModel(el.id, { ...m, selfResonantFrequencyHz: Math.max(1e6, (Number(e.target.value) || 1) * 1e9) })}
                        className="rounded border border-[var(--ml-border)] px-1 py-0.5 font-mono"
                      />
                    </label>
                  )}
                </div>
              )}

              {/* Resistor controls */}
              {isNonIdeal && m.kind === 'resistor' && (
                <div className="grid grid-cols-2 gap-1.5 text-[9px]">
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[var(--ml-text-muted)]">Lead ESL (nH)</span>
                    <input
                      type="number"
                      min={0}
                      step={0.1}
                      value={Number(((m.seriesInductanceH ?? 0) * 1e9).toFixed(3))}
                      onChange={(e) =>
                        updateElementModel(el.id, {
                          ...(m as ResistorModelConfig),
                          seriesInductanceH: Math.max(0, (Number(e.target.value) || 0) * 1e-9),
                        })
                      }
                      className="rounded border border-[var(--ml-border)] px-1 py-0.5 font-mono"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[var(--ml-text-muted)]">End-Cap C_p (pF)</span>
                    <input
                      type="number"
                      min={0}
                      step={0.05}
                      value={Number(((m.parallelCapacitanceF ?? 0) * 1e12).toFixed(3))}
                      onChange={(e) =>
                        updateElementModel(el.id, {
                          ...(m as ResistorModelConfig),
                          parallelCapacitanceF: Math.max(0, (Number(e.target.value) || 0) * 1e-12),
                        })
                      }
                      className="rounded border border-[var(--ml-border)] px-1 py-0.5 font-mono"
                    />
                  </label>
                </div>
              )}

              {/* Transmission line / stub controls */}
              {isNonIdeal && m.kind === 'transmission-line' && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[9px]">
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[var(--ml-text-muted)]">Loss Model</span>
                    <select
                      value={m.lossFrequencyModel}
                      onChange={(e) =>
                        updateElementModel(el.id, {
                          ...(m as TransmissionLineModelConfig),
                          lossFrequencyModel: e.target.value as TransmissionLineModelConfig['lossFrequencyModel'],
                        })
                      }
                      className="rounded border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)]/40 px-1 py-0.5"
                    >
                      <option value="constant">Constant α</option>
                      <option value="sqrt-f">Skin Effect (√f)</option>
                      <option value="conductor-plus-dielectric">Conductor + Dielectric</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-[var(--ml-text-muted)]">Unit</span>
                    <select
                      value={m.attenuationUnit}
                      onChange={(e) =>
                        updateElementModel(el.id, {
                          ...(m as TransmissionLineModelConfig),
                          attenuationUnit: e.target.value as AttenuationUnit,
                        })
                      }
                      className="rounded border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)]/40 px-1 py-0.5"
                    >
                      <option value="db-per-m">dB/m</option>
                      <option value="db-per-100m">dB/100m</option>
                      <option value="np-per-m">Np/m</option>
                    </select>
                  </label>
                  {m.lossFrequencyModel !== 'conductor-plus-dielectric' ? (
                    <label className="flex flex-col gap-0.5">
                      <span className="text-[var(--ml-text-muted)]">α @ f₀</span>
                      <input
                        type="number"
                        min={0}
                        step={0.1}
                        value={m.attenuationRefValue ?? 0}
                        onChange={(e) =>
                          updateElementModel(el.id, {
                            ...(m as TransmissionLineModelConfig),
                            attenuationRefValue: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="rounded border border-[var(--ml-border)] px-1 py-0.5 font-mono"
                      />
                    </label>
                  ) : (
                    <>
                      <label className="flex flex-col gap-0.5">
                        <span className="text-[var(--ml-text-muted)]">α_c (√f)</span>
                        <input
                          type="number"
                          min={0}
                          step={0.1}
                          value={m.conductorAttenuationRefValue ?? 0}
                          onChange={(e) =>
                            updateElementModel(el.id, {
                              ...(m as TransmissionLineModelConfig),
                              conductorAttenuationRefValue: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="rounded border border-[var(--ml-border)] px-1 py-0.5 font-mono"
                        />
                      </label>
                      <label className="flex flex-col gap-0.5">
                        <span className="text-[var(--ml-text-muted)]">α_d (f)</span>
                        <input
                          type="number"
                          min={0}
                          step={0.1}
                          value={m.dielectricAttenuationRefValue ?? 0}
                          onChange={(e) =>
                            updateElementModel(el.id, {
                              ...(m as TransmissionLineModelConfig),
                              dielectricAttenuationRefValue: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="rounded border border-[var(--ml-border)] px-1 py-0.5 font-mono"
                        />
                      </label>
                    </>
                  )}
                </div>
              )}

              {sum && sum.warnings.length > 0 && (
                <div className="flex items-start gap-1 text-[9px] text-amber-700 dark:text-amber-300">
                  <AlertTriangle className="h-3 w-3 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{sum.warnings.join(' ')}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Ideal vs Non-Ideal Comparison Summary */}
      <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-2 space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-semibold text-[var(--ml-text-primary)]">
            Ideal vs. Non-Ideal Performance @ {formatFrequencyHz(candidate.centerFrequencyHz)}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <select
              aria-label="Loss-aware optimization objective"
              value={objectiveKind}
              onChange={(e) => setObjectiveKind(e.target.value as LossAwareObjectiveKind)}
              className="rounded border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)]/40 px-1.5 py-0.5 text-[9px]"
            >
              <option value="min-reflection">Min Reflection</option>
              <option value="max-transducer-gain">Max Transducer Gain</option>
              <option value="max-bandwidth">Max Bandwidth</option>
              <option value="min-insertion-loss">Min Insertion Loss</option>
              <option value="weighted-multi-objective">Weighted Multi-Objective</option>
            </select>
            <button
              type="button"
              onClick={handleLossAwareOptimize}
              className="inline-flex items-center gap-1 rounded bg-[var(--ml-accent)] px-2 py-0.5 text-[9px] font-medium text-white hover:opacity-90"
            >
              <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
              <span>Loss-Aware Optimize</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left font-mono text-[9.5px] border-collapse">
            <thead>
              <tr className="border-b border-[var(--ml-border-subtle)] text-[var(--ml-text-muted)]">
                <th className="py-0.5 pr-2">Metric</th>
                <th className="py-0.5 pr-2">Ideal ({comparison.ideal.classification})</th>
                <th className="py-0.5 pr-2">Non-Ideal ({comparison.nonIdeal.classification})</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="py-0.5 pr-2">Return Loss @ f₀</td>
                <td className="pr-2">{fmtDb(comparison.ideal.centerPoint?.returnLossDb)}</td>
                <td>{fmtDb(comparison.nonIdeal.centerPoint?.returnLossDb)}</td>
              </tr>
              <tr>
                <td className="py-0.5 pr-2">Insertion Loss @ f₀</td>
                <td className="pr-2">{fmtDb(comparison.ideal.centerPoint?.insertionLossDb)}</td>
                <td>{fmtDb(comparison.nonIdeal.centerPoint?.insertionLossDb)}</td>
              </tr>
              <tr>
                <td className="py-0.5 pr-2">Transducer Gain G_T</td>
                <td className="pr-2">{fmtDb(comparison.ideal.centerPoint?.transducerGainDb)}</td>
                <td>{fmtDb(comparison.nonIdeal.centerPoint?.transducerGainDb)}</td>
              </tr>
              <tr>
                <td className="py-0.5 pr-2">Available Gain G_A</td>
                <td className="pr-2">{fmtDb(comparison.ideal.centerPoint?.availableGainDb)}</td>
                <td>{fmtDb(comparison.nonIdeal.centerPoint?.availableGainDb)}</td>
              </tr>
              <tr>
                <td className="py-0.5 pr-2">Operating Gain G_P</td>
                <td className="pr-2">{fmtDb(comparison.ideal.centerPoint?.operatingGainDb)}</td>
                <td>{fmtDb(comparison.nonIdeal.centerPoint?.operatingGainDb)}</td>
              </tr>
              <tr>
                <td className="py-0.5 pr-2">Bandwidth (RL ≥ {sweepConfig.targetReturnLossDb} dB)</td>
                <td className="pr-2">{comparison.ideal.bandwidth.bandwidthHz !== null ? formatFrequencyHz(comparison.ideal.bandwidth.bandwidthHz) : '—'}</td>
                <td>{comparison.nonIdeal.bandwidth.bandwidthHz !== null ? formatFrequencyHz(comparison.nonIdeal.bandwidth.bandwidthHz) : '—'}</td>
              </tr>
              <tr>
                <td className="py-0.5 pr-2">Passive Thermal NF</td>
                <td className="pr-2">{fmtDb(comparison.ideal.centerPoint?.thermalNoise?.noiseFigureDb)}</td>
                <td>{fmtDb(comparison.nonIdeal.centerPoint?.thermalNoise?.noiseFigureDb)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {lossOptResult && (
          <div className="flex items-start gap-1.5 rounded bg-emerald-500/10 px-2 py-1 text-[9px] text-emerald-800 dark:text-emerald-200">
            <CheckCircle2 className="h-3 w-3 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              {lossOptResult.improved ? 'Improved' : 'No further improvement'} ({lossOptResult.objectiveKind}): J{' '}
              {lossOptResult.objectiveBefore.toExponential(3)} → {lossOptResult.objectiveAfter.toExponential(3)} in{' '}
              {lossOptResult.iterations} iterations. <strong>Local optimum only</strong> (global optimum not guaranteed).
            </span>
          </div>
        )}
      </div>

      {/* Engine-Driven Comparison Plots (with broken segments at invalid points & SRF markers) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
        {/* Return Loss + Bandwidth */}
        <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-1.5">
          <div className="text-[9px] font-semibold text-[var(--ml-text-primary)] mb-1">
            Return Loss (Ideal dashed vs. Non-Ideal solid)
          </div>
          <svg viewBox="0 0 320 110" className="w-full h-auto" role="img" aria-label="Ideal vs non-ideal return loss">
            {(() => {
              const w = 320;
              const h = 110;
              const padL = 28;
              const padR = 8;
              const padT = 10;
              const padB = 18;
              const rlCap = 35;
              const xOf = (f: number) => padL + ((f - fMin) / fSpan) * (w - padL - padR);
              const yOf = (rl: number) => padT + (1 - Math.max(0, Math.min(rlCap, rl)) / rlCap) * (h - padT - padB);
              const idealSegs = buildSegmentedPolylineStrings(
                idealPts.map((p) => ({
                  x: xOf(p.frequencyHz),
                  y: p.returnLossDb !== null ? yOf(Number.isFinite(p.returnLossDb) ? p.returnLossDb : rlCap) : null,
                  valid: p.valid && p.returnLossDb !== null,
                }))
              );
              const nonIdealSegs = buildSegmentedPolylineStrings(
                nonIdealPts.map((p) => ({
                  x: xOf(p.frequencyHz),
                  y: p.returnLossDb !== null ? yOf(Number.isFinite(p.returnLossDb) ? p.returnLossDb : rlCap) : null,
                  valid: p.valid && p.validityRegion !== 'invalid' && p.returnLossDb !== null,
                }))
              );
              return (
                <>
                  {nonIdealPts.map((p, i) =>
                    p.validityRegion === 'near-srf' || p.validityRegion === 'beyond-srf' ? (
                      <rect key={i} x={xOf(p.frequencyHz) - 1.5} y={padT} width={3} height={h - padT - padB} fill="#ef4444" fillOpacity={0.12} />
                    ) : null
                  )}
                  <line
                    x1={padL}
                    y1={yOf(sweepConfig.targetReturnLossDb)}
                    x2={w - padR}
                    y2={yOf(sweepConfig.targetReturnLossDb)}
                    stroke="#10b981"
                    strokeDasharray="3 2"
                    strokeWidth={0.8}
                  />
                  {idealSegs.map((s, i) => (
                    <polyline key={`i-${i}`} fill="none" stroke="#64748b" strokeDasharray="3 2" strokeWidth={1.1} points={s} />
                  ))}
                  {nonIdealSegs.map((s, i) => (
                    <polyline key={`n-${i}`} fill="none" stroke="#2563eb" strokeWidth={1.6} points={s} />
                  ))}
                  <line x1={padL} y1={h - padB} x2={w - padR} y2={h - padB} stroke="var(--ml-border-strong)" strokeWidth={0.7} />
                  <line x1={padL} y1={padT} x2={padL} y2={h - padB} stroke="var(--ml-border-strong)" strokeWidth={0.7} />
                  <text x={padL} y={h - 5} fontSize={7} fill="var(--ml-text-muted)">{formatFrequencyHz(fMin)}</text>
                  <text x={w - padR} y={h - 5} textAnchor="end" fontSize={7} fill="var(--ml-text-muted)">{formatFrequencyHz(fMax)}</text>
                  <text x={padL - 2} y={padT + 5} textAnchor="end" fontSize={7} fill="var(--ml-text-muted)">{rlCap}</text>
                </>
              );
            })()}
          </svg>
        </div>

        {/* Insertion Loss & Passive Thermal Noise Figure */}
        <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-1.5">
          <div className="text-[9px] font-semibold text-[var(--ml-text-primary)] mb-1">
            Insertion Loss (amber) &amp; Passive Thermal NF (rose)
          </div>
          <svg viewBox="0 0 320 110" className="w-full h-auto" role="img" aria-label="Insertion loss and passive thermal noise figure">
            {(() => {
              const w = 320;
              const h = 110;
              const padL = 28;
              const padR = 8;
              const padT = 10;
              const padB = 18;
              const maxDb = Math.max(
                6,
                ...nonIdealPts
                  .filter((p) => p.valid && p.insertionLossDb !== null && Number.isFinite(p.insertionLossDb))
                  .map((p) => Math.min(30, p.insertionLossDb!))
              );
              const xOf = (f: number) => padL + ((f - fMin) / fSpan) * (w - padL - padR);
              const yOf = (db: number) => padT + (1 - Math.max(0, Math.min(maxDb, db)) / maxDb) * (h - padT - padB);
              const ilSegs = buildSegmentedPolylineStrings(
                nonIdealPts.map((p) => ({
                  x: xOf(p.frequencyHz),
                  y: p.insertionLossDb !== null && Number.isFinite(p.insertionLossDb) ? yOf(p.insertionLossDb) : null,
                  valid: p.valid && p.insertionLossDb !== null && Number.isFinite(p.insertionLossDb),
                }))
              );
              const nfSegs = buildSegmentedPolylineStrings(
                nonIdealPts.map((p) => ({
                  x: xOf(p.frequencyHz),
                  y: p.thermalNoise?.valid && p.thermalNoise.noiseFigureDb !== null ? yOf(p.thermalNoise.noiseFigureDb) : null,
                  valid: Boolean(p.valid && p.thermalNoise?.valid && p.thermalNoise.noiseFigureDb !== null),
                }))
              );
              return (
                <>
                  {ilSegs.map((s, i) => (
                    <polyline key={`il-${i}`} fill="none" stroke="#d97706" strokeWidth={1.5} points={s} />
                  ))}
                  {nfSegs.map((s, i) => (
                    <polyline key={`nf-${i}`} fill="none" stroke="#e11d48" strokeDasharray="3 2" strokeWidth={1.4} points={s} />
                  ))}
                  <line x1={padL} y1={h - padB} x2={w - padR} y2={h - padB} stroke="var(--ml-border-strong)" strokeWidth={0.7} />
                  <line x1={padL} y1={padT} x2={padL} y2={h - padB} stroke="var(--ml-border-strong)" strokeWidth={0.7} />
                  <text x={padL} y={h - 5} fontSize={7} fill="var(--ml-text-muted)">{formatFrequencyHz(fMin)}</text>
                  <text x={w - padR} y={h - 5} textAnchor="end" fontSize={7} fill="var(--ml-text-muted)">{formatFrequencyHz(fMax)}</text>
                  <text x={padL - 2} y={padT + 5} textAnchor="end" fontSize={7} fill="var(--ml-text-muted)">{maxDb.toFixed(0)} dB</text>
                </>
              );
            })()}
          </svg>
        </div>
      </div>

      {/* Selected Component |Z(f)| & Q(f) plot */}
      {componentSweep && componentSweep.ok && componentSweep.points.length > 0 && (
        <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[9px] mb-1">
            <span className="font-semibold text-[var(--ml-text-primary)]">
              {componentSweep.label}: |Z(f)| (blue) &amp; Q(f) (emerald)
            </span>
            {componentSweep.selfResonantFrequencyHz && (
              <span className="text-rose-600 dark:text-rose-400 font-mono">
                SRF = {formatFrequencyHz(componentSweep.selfResonantFrequencyHz)}
              </span>
            )}
          </div>
          <svg viewBox="0 0 640 100" className="w-full h-auto" role="img" aria-label="Component impedance and Q versus frequency">
            {(() => {
              const w = 640;
              const h = 100;
              const padL = 32;
              const padR = 32;
              const padT = 8;
              const padB = 18;
              const xOf = (f: number) => padL + ((f - fMin) / fSpan) * (w - padL - padR);
              const zMags = componentSweep.points
                .filter((p) => p.valid && p.impedance !== null)
                .map((p) => Math.hypot(p.impedance!.re, p.impedance!.im));
              const qVals = componentSweep.points
                .filter((p) => p.valid && p.qualityFactor !== null && Number.isFinite(p.qualityFactor))
                .map((p) => p.qualityFactor!);
              const zMax = Math.max(10, Math.min(5000, Math.max(10, ...zMags)));
              const qMax = Math.max(10, Math.min(500, Math.max(10, ...qVals)));
              const yZ = (z: number) => padT + (1 - Math.max(0, Math.min(zMax, z)) / zMax) * (h - padT - padB);
              const yQ = (q: number) => padT + (1 - Math.max(0, Math.min(qMax, q)) / qMax) * (h - padT - padB);
              const zSegs = buildSegmentedPolylineStrings(
                componentSweep.points.map((p) => ({
                  x: xOf(p.frequencyHz),
                  y: p.valid && p.impedance ? yZ(Math.hypot(p.impedance.re, p.impedance.im)) : null,
                  valid: p.valid && p.impedance !== null,
                }))
              );
              const qSegs = buildSegmentedPolylineStrings(
                componentSweep.points.map((p) => ({
                  x: xOf(p.frequencyHz),
                  y: p.valid && p.qualityFactor !== null ? yQ(p.qualityFactor) : null,
                  valid: p.valid && p.qualityFactor !== null,
                }))
              );
              const srf = componentSweep.selfResonantFrequencyHz;
              return (
                <>
                  {srf && srf >= fMin && srf <= fMax && (
                    <line x1={xOf(srf)} y1={padT} x2={xOf(srf)} y2={h - padB} stroke="#e11d48" strokeDasharray="3 2" strokeWidth={1} />
                  )}
                  {zSegs.map((s, i) => (
                    <polyline key={`z-${i}`} fill="none" stroke="#2563eb" strokeWidth={1.5} points={s} />
                  ))}
                  {qSegs.map((s, i) => (
                    <polyline key={`q-${i}`} fill="none" stroke="#059669" strokeWidth={1.3} strokeDasharray="4 2" points={s} />
                  ))}
                  <line x1={padL} y1={h - padB} x2={w - padR} y2={h - padB} stroke="var(--ml-border-strong)" strokeWidth={0.7} />
                  <text x={padL} y={h - 5} fontSize={7} fill="var(--ml-text-muted)">{formatFrequencyHz(fMin)}</text>
                  <text x={w - padR} y={h - 5} textAnchor="end" fontSize={7} fill="var(--ml-text-muted)">{formatFrequencyHz(fMax)}</text>
                  <text x={padL - 2} y={padT + 5} textAnchor="end" fontSize={7} fill="#2563eb">{zMax.toFixed(0)}Ω</text>
                  <text x={w - padR + 2} y={padT + 5} textAnchor="start" fontSize={7} fill="#059669">Q{qMax.toFixed(0)}</text>
                </>
              );
            })()}
          </svg>
        </div>
      )}
    </div>
  );
}
