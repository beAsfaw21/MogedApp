import { useId, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Play,
  Plus,
  RotateCcw,
  Thermometer,
  Trash2,
} from 'lucide-react';
import type { FrequencySweepSpacing } from '../../types/virtualLabComplexImpedance';
import type { MatchingElementModelMap } from '../../types/virtualLabComponentModels';
import type {
  MatchingNetworkCandidate,
  MatchingSweepConfig,
} from '../../types/virtualLabMatching';
import type { ToleranceAnalysisConfig } from '../../types/virtualLabTolerance';
import type {
  CorrelationGroup,
  CorrelationGroupKind,
  ElementTempModelConfig,
  ElementTemperatureTrace,
  EnvGridPointMetrics,
  EnvironmentalComplianceCriterion,
  EnvironmentalReportSummary,
  EnvironmentalRobustnessConfig,
  EnvironmentalRobustnessResult,
  OperatingRegionComplianceMode,
  WorstOperatingPointSummary,
} from '../../types/virtualLabEnvironmentalRobustness';
import { formatFrequencyHz } from '../../features/virtual-lab/complexImpedance';
import {
  MAX_ENV_FREQ_POINTS,
  MAX_ENV_GRID_CELLS,
  MAX_ENV_MC_SAMPLES,
  MAX_ENV_TEMP_POINTS,
  MIN_ENV_FREQ_POINTS,
  MIN_ENV_TEMP_POINTS,
  createDefaultEnvironmentalConfig,
  createEducationalTempModelsForCandidate,
  createNeutralTempModelForElement,
  runEnvironmentalRobustnessAnalysis,
} from '../../features/virtual-lab/environmentalRobustness';

interface FrequencyTemperatureRobustnessSectionProps {
  candidate: MatchingNetworkCandidate;
  sweepConfig: MatchingSweepConfig;
  modelMap: MatchingElementModelMap;
  noiseAccountingMode: 'component-thermal' | 'equivalent-noise-parameters' | 'none';
  toleranceConfig: ToleranceAnalysisConfig | null;
  envConfig: EnvironmentalRobustnessConfig;
  onChangeEnvConfig: (next: EnvironmentalRobustnessConfig) => void;
  onEnvironmentalReportChange?: (summary: EnvironmentalReportSummary | null) => void;
}

function fmtDb(v: number | null | undefined): string {
  if (v === null || v === undefined || Number.isNaN(v)) return '—';
  if (!Number.isFinite(v)) return v > 0 ? '∞ dB' : '−∞ dB';
  return `${v.toFixed(2)} dB`;
}

function fmtUnitValue(v: number | null, unit: string): string {
  if (v === null || !Number.isFinite(v)) return '—';
  if (unit === 'H') {
    if (Math.abs(v) >= 1e-6) return `${(v * 1e6).toFixed(3)} µH`;
    if (Math.abs(v) >= 1e-9) return `${(v * 1e9).toFixed(3)} nH`;
    return `${(v * 1e12).toFixed(2)} pH`;
  }
  if (unit === 'F') {
    if (Math.abs(v) >= 1e-9) return `${(v * 1e9).toFixed(3)} nF`;
    if (Math.abs(v) >= 1e-12) return `${(v * 1e12).toFixed(3)} pF`;
    return `${(v * 1e15).toFixed(2)} fF`;
  }
  if (unit === 'Ω') return `${v.toFixed(3)} Ω`;
  if (unit === 'deg') return `${v.toFixed(2)}°`;
  return `${v.toPrecision(4)} ${unit}`;
}

/**
 * Perceptually readable sequential heatmap color ramp.
 * `t ∈ [0, 1]`, where 0 = worse (deep amber/crimson), 1 = better (teal/emerald).
 */
function sequentialHeatColor(t: number): string {
  const u = Math.max(0, Math.min(1, t));
  if (u < 0.33) {
    const k = u / 0.33;
    const r = Math.round(185 + (217 - 185) * k);
    const g = Math.round(28 + (119 - 28) * k);
    const b = Math.round(28 + (6 - 28) * k);
    return `rgb(${r},${g},${b})`;
  }
  if (u < 0.66) {
    const k = (u - 0.33) / 0.33;
    const r = Math.round(217 + (14 - 217) * k);
    const g = Math.round(119 + (165 - 119) * k);
    const b = Math.round(6 + (233 - 6) * k);
    return `rgb(${r},${g},${b})`;
  }
  const k = (u - 0.66) / 0.34;
  const r = Math.round(14 + (5 - 14) * k);
  const g = Math.round(165 + (150 - 165) * k);
  const b = Math.round(233 + (105 - 233) * k);
  return `rgb(${r},${g},${b})`;
}

function MetricHeatmap({
  title,
  metricKey,
  higherIsBetter,
  frequenciesHz,
  temperaturesC,
  gridPoints,
  worstPoint,
}: {
  title: string;
  metricKey: 'returnLossDb' | 'insertionLossDb' | 'transducerGainDb';
  higherIsBetter: boolean;
  frequenciesHz: readonly number[];
  temperaturesC: readonly number[];
  gridPoints: readonly EnvGridPointMetrics[];
  worstPoint: WorstOperatingPointSummary | undefined;
}) {
  const patternId = useId();
  const nF = frequenciesHz.length;
  const nT = temperaturesC.length;

  const { minVal, maxVal, validCount, invalidCount } = useMemo(() => {
    let mn = Infinity;
    let mx = -Infinity;
    let valid = 0;
    let invalid = 0;
    for (const pt of gridPoints) {
      if (!pt.valid) {
        invalid += 1;
        continue;
      }
      const v = pt[metricKey];
      if (v === null || !Number.isFinite(v)) {
        invalid += 1;
        continue;
      }
      valid += 1;
      if (v < mn) mn = v;
      if (v > mx) mx = v;
    }
    return {
      minVal: Number.isFinite(mn) ? mn : null,
      maxVal: Number.isFinite(mx) ? mx : null,
      validCount: valid,
      invalidCount: invalid,
    };
  }, [gridPoints, metricKey]);

  const w = 360;
  const h = 192;
  const padL = 48;
  const padR = 14;
  const padT = 14;
  const padB = 34;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const cellW = nF > 0 ? plotW / nF : plotW;
  const cellH = nT > 0 ? plotH / nT : plotH;

  if (validCount === 0 || minVal === null || maxVal === null) {
    return (
      <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-2">
        <div className="text-[10px] font-semibold text-[var(--ml-text-primary)]">{title}</div>
        <div className="flex h-[120px] items-center justify-center text-[9.5px] text-[var(--ml-text-muted)]">
          No finite valid points available for this metric ({invalidCount} invalid/unavailable).
        </div>
      </div>
    );
  }

  const span = maxVal - minVal;
  const colorFor = (v: number) => {
    const raw = span > 1e-12 ? (v - minVal) / span : 0.5;
    return sequentialHeatColor(higherIsBetter ? raw : 1 - raw);
  };

  const worstFIdx =
    worstPoint?.frequencyHz !== null && worstPoint?.frequencyHz !== undefined
      ? frequenciesHz.findIndex((f) => Math.abs(f - worstPoint.frequencyHz!) < 1e-9 * Math.max(1, f))
      : -1;
  const worstTIdx =
    worstPoint?.temperatureC !== null && worstPoint?.temperatureC !== undefined
      ? temperaturesC.findIndex((t) => Math.abs(t - worstPoint.temperatureC!) < 1e-6)
      : -1;

  const yFreqTicks = [0, Math.floor((nF - 1) / 2), nF - 1].filter(
    (v, i, arr) => v >= 0 && arr.indexOf(v) === i
  );
  const yTempTicks = [0, Math.floor((nT - 1) / 2), nT - 1].filter(
    (v, i, arr) => v >= 0 && arr.indexOf(v) === i
  );

  return (
    <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-2 space-y-1">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold text-[var(--ml-text-primary)]">{title}</span>
        <span className="text-[9px] font-mono text-[var(--ml-text-muted)]">
          {minVal.toFixed(2)} to {maxVal.toFixed(2)} dB
        </span>
      </div>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="w-full h-auto block"
        role="img"
        aria-label={`${title} frequency-temperature heatmap`}
      >
        <defs>
          <pattern
            id={patternId}
            width="6"
            height="6"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width="6" height="6" fill="var(--ml-bg-subtle)" />
            <line x1="0" y1="0" x2="0" y2="6" stroke="#ef4444" strokeWidth="1.5" strokeOpacity="0.6" />
          </pattern>
        </defs>
        <rect
          x={padL}
          y={padT}
          width={plotW}
          height={plotH}
          fill="var(--ml-bg-subtle)"
          stroke="var(--ml-border)"
          strokeWidth="0.7"
        />
        {gridPoints.map((pt) => {
          const val = pt[metricKey];
          const isValid = pt.valid && val !== null && Number.isFinite(val);
          const x = padL + pt.freqIndex * cellW;
          // Higher temperature at top
          const y = padT + (nT - 1 - pt.tempIndex) * cellH;
          return (
            <rect
              key={`${pt.tempIndex}-${pt.freqIndex}`}
              x={x}
              y={y}
              width={cellW + 0.3}
              height={cellH + 0.3}
              fill={isValid ? colorFor(val!) : `url(#${patternId})`}
            >
              <title>
                {`f=${formatFrequencyHz(pt.frequencyHz)}, T=${pt.temperatureC.toFixed(1)} °C: ${
                  isValid ? `${val!.toFixed(2)} dB` : `INVALID (${pt.invalidReason ?? 'unavailable'})`
                }`}
              </title>
            </rect>
          );
        })}
        {worstFIdx >= 0 && worstTIdx >= 0 && (
          <g>
            <circle
              cx={padL + (worstFIdx + 0.5) * cellW}
              cy={padT + (nT - 1 - worstTIdx + 0.5) * cellH}
              r={Math.max(4, Math.min(7, Math.min(cellW, cellH) * 0.45))}
              fill="none"
              stroke="#ffffff"
              strokeWidth="2"
            />
            <circle
              cx={padL + (worstFIdx + 0.5) * cellW}
              cy={padT + (nT - 1 - worstTIdx + 0.5) * cellH}
              r={Math.max(2, Math.min(4, Math.min(cellW, cellH) * 0.22))}
              fill="#111827"
            />
          </g>
        )}
        {yFreqTicks.map((idx) => (
          <text
            key={`fx-${idx}`}
            x={padL + (idx + 0.5) * cellW}
            y={padT + plotH + 12}
            textAnchor="middle"
            fontSize="8.2"
            fill="var(--ml-text-muted)"
          >
            {formatFrequencyHz(frequenciesHz[idx])}
          </text>
        ))}
        <text
          x={padL + plotW / 2}
          y={h - 4}
          textAnchor="middle"
          fontSize="8.2"
          fill="var(--ml-text-secondary)"
        >
          Frequency (Hz)
        </text>
        {yTempTicks.map((idx) => (
          <text
            key={`ty-${idx}`}
            x={padL - 5}
            y={padT + (nT - 1 - idx + 0.5) * cellH + 2.8}
            textAnchor="end"
            fontSize="8.2"
            fill="var(--ml-text-muted)"
          >
            {`${temperaturesC[idx].toFixed(0)}°C`}
          </text>
        ))}
      </svg>
      <div className="flex flex-wrap items-center justify-between gap-2 text-[8.5px] text-[var(--ml-text-muted)]">
        <div className="flex items-center gap-1.5">
          <span>{higherIsBetter ? 'Worse' : 'Better'}</span>
          <span
            className="inline-block h-2 w-20 rounded-sm border border-[var(--ml-border-subtle)]"
            style={{
              background: higherIsBetter
                ? 'linear-gradient(90deg, rgb(185,28,28), rgb(217,119,6), rgb(14,165,233), rgb(5,150,105))'
                : 'linear-gradient(90deg, rgb(5,150,105), rgb(14,165,233), rgb(217,119,6), rgb(185,28,28))',
            }}
          />
          <span>{higherIsBetter ? 'Better' : 'Worse'}</span>
        </div>
        <span>
          Ring: worst · Hatch: invalid ({invalidCount})
        </span>
      </div>
    </div>
  );
}

function TemperatureTraceCard({ trace }: { trace: ElementTemperatureTrace }) {
  const w = 280;
  const h = 104;
  const padL = 44;
  const padR = 10;
  const padT = 12;
  const padB = 22;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const validPts = trace.points.filter(
    (p): p is { temperatureC: number; value: number; valid: true } =>
      p.valid && p.value !== null && Number.isFinite(p.value)
  );
  if (validPts.length === 0) {
    return (
      <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-1.5">
        <div className="text-[9.5px] font-semibold text-[var(--ml-text-primary)] truncate">
          {trace.elementLabel} · {trace.parameterLabel}
        </div>
        <div className="flex h-[74px] items-center justify-center text-[9px] text-[var(--ml-text-muted)]">
          All temperature points invalid.
        </div>
      </div>
    );
  }

  const minT = trace.points[0].temperatureC;
  const maxT = trace.points[trace.points.length - 1].temperatureC;
  const spanT = maxT - minT;
  const vals = validPts.map((p) => p.value);
  let minV = Math.min(...vals);
  let maxV = Math.max(...vals);
  if (Math.abs(maxV - minV) < 1e-18) {
    const pad = Math.max(Math.abs(minV) * 0.05, 1e-9);
    minV -= pad;
    maxV += pad;
  }
  const spanV = maxV - minV;

  const xOf = (t: number) => (spanT > 0 ? padL + ((t - minT) / spanT) * plotW : padL + plotW / 2);
  const yOf = (v: number) => padT + plotH - ((v - minV) / spanV) * plotH;

  // Break polyline segments across invalid points (never interpolate across invalid cells)
  const segments: string[] = [];
  let current: string[] = [];
  for (const pt of trace.points) {
    if (pt.valid && pt.value !== null && Number.isFinite(pt.value)) {
      current.push(`${xOf(pt.temperatureC).toFixed(1)},${yOf(pt.value).toFixed(1)}`);
    } else if (current.length > 0) {
      segments.push(current.join(' '));
      current = [];
    }
  }
  if (current.length > 0) segments.push(current.join(' '));

  return (
    <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-1.5 space-y-0.5">
      <div className="flex items-center justify-between gap-1">
        <span className="text-[9.5px] font-semibold text-[var(--ml-text-primary)] truncate">
          {trace.elementLabel} · {trace.parameterLabel}
        </span>
        <span className="text-[8.5px] font-mono text-[var(--ml-text-muted)] shrink-0">
          {trace.coeffPpmPerC} ppm/°C
        </span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto block" role="img" aria-label={`${trace.elementLabel} ${trace.parameterLabel} vs temperature`}>
        <rect x={padL} y={padT} width={plotW} height={plotH} fill="var(--ml-bg-subtle)" stroke="var(--ml-border)" strokeWidth="0.6" />
        {segments.map((pts, i) => (
          <polyline
            key={i}
            points={pts}
            fill="none"
            stroke="var(--ml-accent)"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        ))}
        {trace.points.map((pt, idx) =>
          pt.valid && pt.value !== null && Number.isFinite(pt.value) ? (
            <circle key={idx} cx={xOf(pt.temperatureC)} cy={yOf(pt.value)} r="2" fill="var(--ml-accent)">
              <title>{`${pt.temperatureC.toFixed(1)} °C: ${fmtUnitValue(pt.value, trace.unit)}`}</title>
            </circle>
          ) : (
            <circle key={idx} cx={xOf(pt.temperatureC)} cy={padT + plotH / 2} r="2.2" fill="#ef4444">
              <title>{`${pt.temperatureC.toFixed(1)} °C: INVALID (${pt.reason ?? ''})`}</title>
            </circle>
          )
        )}
        <text x={padL - 3} y={padT + 7} textAnchor="end" fontSize="7.4" fill="var(--ml-text-muted)">
          {fmtUnitValue(maxV, trace.unit)}
        </text>
        <text x={padL - 3} y={padT + plotH} textAnchor="end" fontSize="7.4" fill="var(--ml-text-muted)">
          {fmtUnitValue(minV, trace.unit)}
        </text>
        <text x={padL} y={h - 6} textAnchor="start" fontSize="7.5" fill="var(--ml-text-muted)">
          {`${minT.toFixed(0)}°C`}
        </text>
        <text x={padL + plotW} y={h - 6} textAnchor="end" fontSize="7.5" fill="var(--ml-text-muted)">
          {`${maxT.toFixed(0)}°C`}
        </text>
      </svg>
    </div>
  );
}

export function FrequencyTemperatureRobustnessSection({
  candidate,
  sweepConfig,
  modelMap,
  noiseAccountingMode,
  toleranceConfig,
  envConfig,
  onChangeEnvConfig,
  onEnvironmentalReportChange,
}: FrequencyTemperatureRobustnessSectionProps) {
  const [result, setResult] = useState<EnvironmentalRobustnessResult | null>(null);
  const [lastRunKey, setLastRunKey] = useState<string>('');

  const inputSignature = useMemo(
    () =>
      JSON.stringify({
        candidateId: candidate.id,
        envConfig,
        modelMap,
        noiseAccountingMode,
        toleranceEntries: toleranceConfig?.entries ?? null,
      }),
    [candidate.id, envConfig, modelMap, noiseAccountingMode, toleranceConfig]
  );

  const isStale = result !== null && lastRunKey !== inputSignature;

  const updateGrid = (patch: Partial<EnvironmentalRobustnessConfig['grid']>) => {
    onChangeEnvConfig({ ...envConfig, grid: { ...envConfig.grid, ...patch } });
  };

  const updateTempModel = (elementId: string, nextModel: ElementTempModelConfig) => {
    onChangeEnvConfig({
      ...envConfig,
      tempModels: { ...envConfig.tempModels, [elementId]: nextModel },
    });
  };

  const handleLoadEducational = () => {
    onChangeEnvConfig({
      ...envConfig,
      tempModels: createEducationalTempModelsForCandidate(candidate),
      usingEducationalExampleCoeffs: true,
    });
  };

  const handleResetNeutral = () => {
    const tempModels: Record<string, ElementTempModelConfig> = {};
    for (const el of candidate.elements) {
      tempModels[el.id] = createNeutralTempModelForElement(el);
    }
    onChangeEnvConfig({
      ...envConfig,
      tempModels,
      usingEducationalExampleCoeffs: false,
    });
  };

  const handleFullReset = () => {
    const def = createDefaultEnvironmentalConfig(candidate, sweepConfig);
    onChangeEnvConfig(def);
    setResult(null);
    setLastRunKey('');
    onEnvironmentalReportChange?.(null);
  };

  const handleAddCorrelationGroup = () => {
    let idx = envConfig.correlationGroups.length + 1;
    let id = `corr-${idx}`;
    const existing = new Set(envConfig.correlationGroups.map((g) => g.id));
    while (existing.has(id)) {
      idx += 1;
      id = `corr-${idx}`;
    }
    const memberIds = toleranceConfig?.entries.slice(0, 2).map((e) => e.id) ?? [];
    const nextGroup: CorrelationGroup = {
      id,
      name: `Group ${idx}`,
      kind: 'manufacturing-batch',
      memberEntryIds: memberIds,
      correlationCoefficient: 0.7,
    };
    onChangeEnvConfig({
      ...envConfig,
      correlationGroups: [...envConfig.correlationGroups, nextGroup],
    });
  };

  const updateCorrelationGroup = (id: string, patch: Partial<CorrelationGroup>) => {
    onChangeEnvConfig({
      ...envConfig,
      correlationGroups: envConfig.correlationGroups.map((g) =>
        g.id === id ? { ...g, ...patch } : g
      ),
    });
  };

  const removeCorrelationGroup = (id: string) => {
    onChangeEnvConfig({
      ...envConfig,
      correlationGroups: envConfig.correlationGroups.filter((g) => g.id !== id),
    });
  };

  const updateCriterion = (
    id: string,
    patch: Partial<EnvironmentalComplianceCriterion>
  ) => {
    onChangeEnvConfig({
      ...envConfig,
      criteria: envConfig.criteria.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    });
  };

  const handleRun = () => {
    const res = runEnvironmentalRobustnessAnalysis({
      candidate,
      modelMap,
      config: envConfig,
      toleranceConfig,
      noiseAccountingMode,
    });
    setResult(res);
    setLastRunKey(inputSignature);
    onEnvironmentalReportChange?.(res.ok ? res.reportSummary : null);
  };

  const gridCellEstimate = Math.max(1, envConfig.grid.freqPoints) * Math.max(1, envConfig.grid.tempPoints);
  const gridTooLarge = gridCellEstimate > MAX_ENV_GRID_CELLS;

  const hasTransducerGain = useMemo(
    () =>
      result?.gridPoints.some(
        (p) => p.valid && p.transducerGainDb !== null && Number.isFinite(p.transducerGainDb)
      ) ?? false,
    [result]
  );

  const worstByMetric = (m: WorstOperatingPointSummary['metric']) =>
    result?.worstPoints.find((w) => w.metric === m);

  return (
    <section
      aria-label="Frequency and Temperature Robustness Analysis"
      className="rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)]/35 p-2 space-y-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Thermometer className="h-3.5 w-3.5 text-[var(--ml-accent)]" aria-hidden="true" />
          <div>
            <h4 className="text-[11px] font-semibold text-[var(--ml-text-primary)]">
              Frequency &amp; Temperature Robustness
            </h4>
            <p className="text-[9.5px] text-[var(--ml-text-muted)]">
              Linear thermal drift <code className="font-mono">X(T)=X(T_ref)[1+α_X(T−T_ref)]</code>, optional correlated tolerances, and worst-case grid compliance.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={handleLoadEducational}
            className="inline-flex min-h-[24px] items-center gap-1 rounded border border-amber-500/40 bg-amber-500/10 px-2 text-[9px] font-medium text-amber-800 dark:text-amber-200 hover:bg-amber-500/20 cursor-pointer"
          >
            <span>Load Educational Example</span>
          </button>
          <button
            type="button"
            onClick={handleResetNeutral}
            className="inline-flex min-h-[24px] items-center gap-1 rounded border border-[var(--ml-border-strong)] bg-[var(--ml-bg-surface)] px-2 text-[9px] font-medium text-[var(--ml-text-secondary)] hover:border-[var(--ml-accent)] cursor-pointer"
          >
            <span>Neutral (0 ppm/°C)</span>
          </button>
          <button
            type="button"
            onClick={handleFullReset}
            className="inline-flex min-h-[24px] items-center gap-1 rounded border border-[var(--ml-border-strong)] bg-[var(--ml-bg-surface)] px-2 text-[9px] font-medium text-[var(--ml-text-secondary)] hover:border-[var(--ml-accent)] cursor-pointer"
          >
            <RotateCcw className="h-2.5 w-2.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={handleRun}
            disabled={gridTooLarge}
            className="inline-flex min-h-[24px] items-center gap-1 rounded border border-[var(--ml-accent)] bg-[var(--ml-accent)] px-2.5 text-[9.5px] font-semibold text-white hover:opacity-90 disabled:opacity-40 cursor-pointer"
          >
            <Play className="h-2.5 w-2.5" aria-hidden="true" />
            <span>Run Robustness Analysis</span>
          </button>
        </div>
      </div>

      {envConfig.usingEducationalExampleCoeffs && (
        <div className="flex items-start gap-1.5 rounded border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[9.5px] text-amber-800 dark:text-amber-200">
          <AlertTriangle className="h-3 w-3 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            <strong>Educational Example Coefficients Active:</strong> Generic illustrative values only — NOT manufacturer datasheet specifications.
          </span>
        </div>
      )}

      {/* Frequency & Temperature Grid Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
        <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-2 space-y-1.5">
          <div className="text-[10px] font-semibold text-[var(--ml-text-primary)]">
            Frequency Axis ({envConfig.grid.freqPoints} pts · {envConfig.grid.freqSpacing})
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 text-[9.5px]">
            <label className="space-y-0.5">
              <span className="text-[var(--ml-text-muted)]">Start (Hz)</span>
              <input
                type="number"
                value={envConfig.grid.freqStartHz}
                onChange={(e) => updateGrid({ freqStartHz: Number(e.target.value) })}
                className="w-full rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1.5 py-0.5 font-mono text-[9.5px]"
              />
            </label>
            <label className="space-y-0.5">
              <span className="text-[var(--ml-text-muted)]">Stop (Hz)</span>
              <input
                type="number"
                value={envConfig.grid.freqStopHz}
                onChange={(e) => updateGrid({ freqStopHz: Number(e.target.value) })}
                className="w-full rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1.5 py-0.5 font-mono text-[9.5px]"
              />
            </label>
            <label className="space-y-0.5">
              <span className="text-[var(--ml-text-muted)]">Points</span>
              <input
                type="number"
                min={MIN_ENV_FREQ_POINTS}
                max={MAX_ENV_FREQ_POINTS}
                value={envConfig.grid.freqPoints}
                onChange={(e) => updateGrid({ freqPoints: Math.round(Number(e.target.value)) })}
                className="w-full rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1.5 py-0.5 font-mono text-[9.5px]"
              />
            </label>
            <label className="space-y-0.5">
              <span className="text-[var(--ml-text-muted)]">Spacing</span>
              <select
                value={envConfig.grid.freqSpacing}
                onChange={(e) =>
                  updateGrid({ freqSpacing: e.target.value as FrequencySweepSpacing })
                }
                className="w-full rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1 py-0.5 text-[9.5px]"
              >
                <option value="linear">Linear</option>
                <option value="logarithmic">Logarithmic</option>
              </select>
            </label>
            <label className="space-y-0.5">
              <span className="text-[var(--ml-text-muted)]">f_ref (Hz)</span>
              <input
                type="number"
                value={envConfig.grid.refFrequencyHz}
                onChange={(e) => updateGrid({ refFrequencyHz: Number(e.target.value) })}
                className="w-full rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1.5 py-0.5 font-mono text-[9.5px]"
              />
            </label>
          </div>
        </div>

        <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-2 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold text-[var(--ml-text-primary)]">
              Ambient Temperature Axis (°C)
            </span>
            <span
              className={`text-[9px] font-mono ${
                gridTooLarge ? 'text-rose-600 dark:text-rose-400 font-semibold' : 'text-[var(--ml-text-muted)]'
              }`}
            >
              Grid: {gridCellEstimate}/{MAX_ENV_GRID_CELLS} cells
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[9.5px]">
            <label className="space-y-0.5">
              <span className="text-[var(--ml-text-muted)]">T_min (°C)</span>
              <input
                type="number"
                value={envConfig.grid.tempStartC}
                onChange={(e) => updateGrid({ tempStartC: Number(e.target.value) })}
                className="w-full rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1.5 py-0.5 font-mono text-[9.5px]"
              />
            </label>
            <label className="space-y-0.5">
              <span className="text-[var(--ml-text-muted)]">T_max (°C)</span>
              <input
                type="number"
                value={envConfig.grid.tempStopC}
                onChange={(e) => updateGrid({ tempStopC: Number(e.target.value) })}
                className="w-full rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1.5 py-0.5 font-mono text-[9.5px]"
              />
            </label>
            <label className="space-y-0.5">
              <span className="text-[var(--ml-text-muted)]">Points</span>
              <input
                type="number"
                min={MIN_ENV_TEMP_POINTS}
                max={MAX_ENV_TEMP_POINTS}
                value={envConfig.grid.tempPoints}
                onChange={(e) => updateGrid({ tempPoints: Math.round(Number(e.target.value)) })}
                className="w-full rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1.5 py-0.5 font-mono text-[9.5px]"
              />
            </label>
            <label className="space-y-0.5">
              <span className="text-[var(--ml-text-muted)]">T_ref (°C)</span>
              <input
                type="number"
                value={envConfig.grid.refTempC}
                onChange={(e) => updateGrid({ refTempC: Number(e.target.value) })}
                className="w-full rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1.5 py-0.5 font-mono text-[9.5px]"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Per-Element Temperature Models */}
      <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-2 space-y-1">
        <div className="text-[10px] font-semibold text-[var(--ml-text-primary)]">
          Per-Element Temperature Coefficients (ppm/°C) &amp; Local Offset ΔT (°C)
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[9.5px] border-collapse">
            <thead>
              <tr className="border-b border-[var(--ml-border-subtle)] text-left text-[var(--ml-text-muted)]">
                <th className="py-1 pr-2">Element</th>
                <th className="py-1 pr-2">Type</th>
                <th className="py-1 pr-2">Primary α (ppm/°C)</th>
                <th className="py-1 pr-2">ESR / Loss α (ppm/°C)</th>
                <th className="py-1 pr-2">Optional α_Q / α_len (ppm/°C)</th>
                <th className="py-1">Offset ΔT (°C)</th>
              </tr>
            </thead>
            <tbody>
              {candidate.elements.map((el) => {
                const tm = envConfig.tempModels[el.id] ?? createNeutralTempModelForElement(el);
                return (
                  <tr key={el.id} className="border-b border-[var(--ml-border-subtle)]/50">
                    <td className="py-1 pr-2 font-medium text-[var(--ml-text-primary)]">
                      {el.label}
                    </td>
                    <td className="py-1 pr-2 text-[var(--ml-text-muted)]">{tm.kind}</td>
                    <td className="py-1 pr-2">
                      {tm.kind === 'inductor' && (
                        <input
                          type="number"
                          aria-label={`${el.label} alpha L`}
                          value={tm.inductanceTempCoeffPpmPerC}
                          onChange={(e) =>
                            updateTempModel(el.id, {
                              ...tm,
                              inductanceTempCoeffPpmPerC: Number(e.target.value),
                            })
                          }
                          className="w-20 rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1 py-0.5 font-mono text-[9.5px]"
                        />
                      )}
                      {tm.kind === 'capacitor' && (
                        <input
                          type="number"
                          aria-label={`${el.label} alpha C`}
                          value={tm.capacitanceTempCoeffPpmPerC}
                          onChange={(e) =>
                            updateTempModel(el.id, {
                              ...tm,
                              capacitanceTempCoeffPpmPerC: Number(e.target.value),
                            })
                          }
                          className="w-20 rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1 py-0.5 font-mono text-[9.5px]"
                        />
                      )}
                      {tm.kind === 'resistor' && (
                        <input
                          type="number"
                          aria-label={`${el.label} alpha R`}
                          value={tm.resistanceTempCoeffPpmPerC}
                          onChange={(e) =>
                            updateTempModel(el.id, {
                              ...tm,
                              resistanceTempCoeffPpmPerC: Number(e.target.value),
                            })
                          }
                          className="w-20 rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1 py-0.5 font-mono text-[9.5px]"
                        />
                      )}
                      {tm.kind === 'transmission-line' && (
                        <span className="text-[9px] text-[var(--ml-text-muted)]">Atten. →</span>
                      )}
                    </td>
                    <td className="py-1 pr-2">
                      {(tm.kind === 'inductor' || tm.kind === 'capacitor') && (
                        <input
                          type="number"
                          aria-label={`${el.label} alpha ESR`}
                          value={tm.esrTempCoeffPpmPerC}
                          onChange={(e) =>
                            updateTempModel(el.id, {
                              ...tm,
                              esrTempCoeffPpmPerC: Number(e.target.value),
                            })
                          }
                          className="w-20 rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1 py-0.5 font-mono text-[9.5px]"
                        />
                      )}
                      {tm.kind === 'transmission-line' && (
                        <input
                          type="number"
                          aria-label={`${el.label} alpha attenuation`}
                          value={tm.attenuationTempCoeffPpmPerC}
                          onChange={(e) =>
                            updateTempModel(el.id, {
                              ...tm,
                              attenuationTempCoeffPpmPerC: Number(e.target.value),
                            })
                          }
                          className="w-20 rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1 py-0.5 font-mono text-[9.5px]"
                        />
                      )}
                      {tm.kind === 'resistor' && <span className="text-[var(--ml-text-muted)]">—</span>}
                    </td>
                    <td className="py-1 pr-2">
                      {(tm.kind === 'inductor' || tm.kind === 'capacitor') && (
                        <input
                          type="number"
                          aria-label={`${el.label} alpha Q`}
                          value={tm.qTempCoeffPpmPerC ?? ''}
                          placeholder="optional"
                          onChange={(e) =>
                            updateTempModel(el.id, {
                              ...tm,
                              qTempCoeffPpmPerC:
                                e.target.value.trim() === '' ? undefined : Number(e.target.value),
                            })
                          }
                          className="w-20 rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1 py-0.5 font-mono text-[9.5px]"
                        />
                      )}
                      {tm.kind === 'transmission-line' && (
                        <input
                          type="number"
                          aria-label={`${el.label} alpha electrical length`}
                          value={tm.electricalLengthTempCoeffPpmPerC ?? ''}
                          placeholder="optional"
                          onChange={(e) =>
                            updateTempModel(el.id, {
                              ...tm,
                              electricalLengthTempCoeffPpmPerC:
                                e.target.value.trim() === '' ? undefined : Number(e.target.value),
                            })
                          }
                          className="w-20 rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1 py-0.5 font-mono text-[9.5px]"
                        />
                      )}
                      {tm.kind === 'resistor' && <span className="text-[var(--ml-text-muted)]">—</span>}
                    </td>
                    <td className="py-1">
                      <input
                        type="number"
                        aria-label={`${el.label} temperature offset`}
                        value={tm.temperatureOffsetC ?? 0}
                        onChange={(e) =>
                          updateTempModel(el.id, {
                            ...tm,
                            temperatureOffsetC: Number(e.target.value),
                          })
                        }
                        className="w-16 rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1 py-0.5 font-mono text-[9.5px]"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Compliance Criteria & Optional Correlated Tolerance Monte Carlo */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
        <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-2 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10px] font-semibold text-[var(--ml-text-primary)]">
              Operating-Region Compliance Criteria
            </span>
            <div className="flex items-center gap-1.5 text-[9.5px]">
              <select
                value={envConfig.complianceMode}
                onChange={(e) =>
                  onChangeEnvConfig({
                    ...envConfig,
                    complianceMode: e.target.value as OperatingRegionComplianceMode,
                  })
                }
                className="rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1 py-0.5 text-[9px]"
              >
                <option value="all-valid-points">All valid points</option>
                <option value="fraction-threshold">Fraction threshold (%)</option>
              </select>
              {envConfig.complianceMode === 'fraction-threshold' && (
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={envConfig.complianceFractionThresholdPct}
                  onChange={(e) =>
                    onChangeEnvConfig({
                      ...envConfig,
                      complianceFractionThresholdPct: Number(e.target.value),
                    })
                  }
                  className="w-14 rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1 py-0.5 font-mono text-[9px]"
                />
              )}
            </div>
          </div>
          <div className="space-y-1">
            {envConfig.criteria.map((cr) => (
              <div key={cr.id} className="flex items-center gap-2 text-[9.5px]">
                <input
                  type="checkbox"
                  checked={cr.enabled}
                  onChange={(e) => updateCriterion(cr.id, { enabled: e.target.checked })}
                />
                <span className="flex-1 text-[var(--ml-text-primary)]">{cr.label}</span>
                <select
                  value={cr.operator}
                  onChange={(e) =>
                    updateCriterion(cr.id, { operator: e.target.value as 'gte' | 'lte' })
                  }
                  className="rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1 py-0.5 text-[9px]"
                >
                  <option value="gte">≥</option>
                  <option value="lte">≤</option>
                </select>
                <input
                  type="number"
                  step="0.5"
                  value={cr.threshold}
                  onChange={(e) => updateCriterion(cr.id, { threshold: Number(e.target.value) })}
                  className="w-16 rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1 py-0.5 font-mono text-[9px]"
                />
                <span className="text-[var(--ml-text-muted)] w-5">{cr.unit}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-2 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-[var(--ml-text-primary)]">
              <input
                type="checkbox"
                checked={envConfig.includeToleranceMonteCarlo}
                onChange={(e) =>
                  onChangeEnvConfig({
                    ...envConfig,
                    includeToleranceMonteCarlo: e.target.checked,
                  })
                }
              />
              <span>Tolerance-Aware Statistical Yield (Separate from Grid Compliance)</span>
            </label>
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-[9.5px]">
            <label className="space-y-0.5">
              <span className="text-[var(--ml-text-muted)]">Samples (max {MAX_ENV_MC_SAMPLES})</span>
              <input
                type="number"
                min={1}
                max={MAX_ENV_MC_SAMPLES}
                disabled={!envConfig.includeToleranceMonteCarlo}
                value={envConfig.monteCarloSampleCount}
                onChange={(e) =>
                  onChangeEnvConfig({
                    ...envConfig,
                    monteCarloSampleCount: Math.round(Number(e.target.value)),
                  })
                }
                className="w-full rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1.5 py-0.5 font-mono text-[9.5px] disabled:opacity-40"
              />
            </label>
            <label className="space-y-0.5">
              <span className="text-[var(--ml-text-muted)]">Seed</span>
              <input
                type="number"
                disabled={!envConfig.includeToleranceMonteCarlo}
                value={envConfig.seed}
                onChange={(e) =>
                  onChangeEnvConfig({ ...envConfig, seed: Math.round(Number(e.target.value)) })
                }
                className="w-full rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1.5 py-0.5 font-mono text-[9.5px] disabled:opacity-40"
              />
            </label>
          </div>

          <div className="pt-1 border-t border-[var(--ml-border-subtle)] space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[9.5px] font-semibold text-[var(--ml-text-primary)]">
                Tolerance Correlation Groups (Independent by Default)
              </span>
              <button
                type="button"
                disabled={!toleranceConfig || toleranceConfig.entries.length < 2}
                onClick={handleAddCorrelationGroup}
                className="inline-flex items-center gap-0.5 rounded border border-[var(--ml-border-strong)] bg-[var(--ml-bg-subtle)] px-1.5 py-0.5 text-[8.5px] text-[var(--ml-text-primary)] disabled:opacity-40 cursor-pointer"
              >
                <Plus className="h-2.5 w-2.5" aria-hidden="true" />
                <span>Add Group</span>
              </button>
            </div>
            {envConfig.correlationGroups.length === 0 ? (
              <p className="text-[9px] text-[var(--ml-text-muted)]">
                No correlation groups configured — manufacturing tolerance draws are statistically independent.
              </p>
            ) : (
              <div className="space-y-1">
                {envConfig.correlationGroups.map((g) => (
                  <div
                    key={g.id}
                    className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/40 p-1.5 space-y-1 text-[9px]"
                  >
                    <div className="flex flex-wrap items-center gap-1">
                      <input
                        type="text"
                        value={g.name}
                        onChange={(e) => updateCorrelationGroup(g.id, { name: e.target.value })}
                        className="w-24 rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1 py-0.5"
                      />
                      <select
                        value={g.kind}
                        onChange={(e) =>
                          updateCorrelationGroup(g.id, {
                            kind: e.target.value as CorrelationGroupKind,
                          })
                        }
                        className="rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1 py-0.5"
                      >
                        <option value="manufacturing-batch">Manufacturing batch</option>
                        <option value="matched-array">Matched array</option>
                        <option value="shared-thermal-env">Shared thermal env</option>
                        <option value="custom">Custom</option>
                      </select>
                      <label className="inline-flex items-center gap-1">
                        <span className="text-[var(--ml-text-muted)]">ρ</span>
                        <input
                          type="number"
                          step="0.1"
                          min={-1}
                          max={1}
                          value={g.correlationCoefficient}
                          onChange={(e) =>
                            updateCorrelationGroup(g.id, {
                              correlationCoefficient: Number(e.target.value),
                            })
                          }
                          className="w-12 rounded border border-[var(--ml-border)] bg-[var(--ml-bg-base)] px-1 py-0.5 font-mono"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => removeCorrelationGroup(g.id)}
                        className="ml-auto text-rose-600 dark:text-rose-400 cursor-pointer"
                        aria-label={`Remove ${g.name}`}
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                    {toleranceConfig && (
                      <div className="flex flex-wrap gap-x-2 gap-y-0.5">
                        {toleranceConfig.entries.map((entry) => {
                          const checked = g.memberEntryIds.includes(entry.id);
                          return (
                            <label key={entry.id} className="inline-flex items-center gap-1">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  const nextIds = e.target.checked
                                    ? [...g.memberEntryIds, entry.id]
                                    : g.memberEntryIds.filter((x) => x !== entry.id);
                                  updateCorrelationGroup(g.id, { memberEntryIds: nextIds });
                                }}
                              />
                              <span>
                                {entry.elementLabel}.{entry.target.field}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Stale Banner */}
      {isStale && (
        <div className="flex items-center gap-1.5 rounded border border-amber-500/35 bg-amber-500/10 px-2 py-1 text-[9.5px] text-amber-800 dark:text-amber-200">
          <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Parameters changed since last execution. Re-run Robustness Analysis to refresh heatmaps and reports.</span>
        </div>
      )}

      {/* Results */}
      {result && !result.ok && (
        <div
          role="alert"
          className="rounded border border-rose-500/40 bg-rose-500/10 p-2 text-[9.5px] text-rose-800 dark:text-rose-200 space-y-0.5"
        >
          <div className="font-semibold">Validation Failed</div>
          <ul className="list-disc pl-4">
            {result.errors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {result && result.ok && (
        <div className="space-y-2">
          {/* Warnings */}
          {result.warnings.length > 0 && (
            <div className="rounded border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[9px] text-amber-800 dark:text-amber-200 space-y-0.5">
              {result.warnings.map((w, i) => (
                <div key={i}>• {w}</div>
              ))}
            </div>
          )}

          {/* Compliance vs Yield Banners (explicitly distinct) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            <div
              className={`rounded border p-2 text-[9.5px] space-y-0.5 ${
                result.compliance.regionCompliant
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200'
                  : 'border-rose-500/40 bg-rose-500/10 text-rose-900 dark:text-rose-200'
              }`}
            >
              <div className="flex items-center gap-1 font-semibold">
                {result.compliance.regionCompliant ? (
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  Deterministic Operating-Region Compliance:{' '}
                  {result.compliance.regionCompliant === null
                    ? 'Indeterminate'
                    : result.compliance.regionCompliant
                      ? 'COMPLIANT'
                      : 'NON-COMPLIANT'}
                </span>
              </div>
              <div>
                {result.compliance.passingGridPoints} / {result.compliance.validGridPoints} valid grid points passing (
                {result.compliance.passingFractionPct !== null
                  ? `${result.compliance.passingFractionPct.toFixed(1)}%`
                  : '—'}
                ) · {result.compliance.invalidGridPoints} invalid excluded.
              </div>
            </div>

            <div className="rounded border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] p-2 text-[9.5px] space-y-0.5">
              <div className="font-semibold text-[var(--ml-text-primary)]">
                Tolerance-Aware Statistical Yield (Separate Metric)
              </div>
              {result.monteCarloYield?.executed ? (
                <div className="text-[var(--ml-text-secondary)]">
                  Estimated yield:{' '}
                  <strong className="font-mono text-[var(--ml-text-primary)]">
                    {result.monteCarloYield.estimatedYieldPct !== null
                      ? `${result.monteCarloYield.estimatedYieldPct.toFixed(1)}%`
                      : '—'}
                  </strong>{' '}
                  ({result.monteCarloYield.passingDesigns}/{result.monteCarloYield.validDesigns} valid designs ·{' '}
                  {result.monteCarloYield.invalidDesigns} invalid · seed={result.monteCarloYield.seedUsed})
                  <div className="text-[8.5px] text-[var(--ml-text-muted)]">
                    {result.monteCarloYield.correlationSummary}
                  </div>
                </div>
              ) : (
                <div className="text-[var(--ml-text-muted)]">
                  Not executed. Enable “Tolerance-Aware Statistical Yield” above to estimate manufacturing yield under component tolerances and correlations.
                </div>
              )}
            </div>
          </div>

          {/* Heatmaps */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
            <MetricHeatmap
              title="Return Loss (dB)"
              metricKey="returnLossDb"
              higherIsBetter={true}
              frequenciesHz={result.frequenciesHz}
              temperaturesC={result.temperaturesC}
              gridPoints={result.gridPoints}
              worstPoint={worstByMetric('returnLossDb')}
            />
            <MetricHeatmap
              title="Insertion Loss (dB)"
              metricKey="insertionLossDb"
              higherIsBetter={false}
              frequenciesHz={result.frequenciesHz}
              temperaturesC={result.temperaturesC}
              gridPoints={result.gridPoints}
              worstPoint={worstByMetric('insertionLossDb')}
            />
            {hasTransducerGain && (
              <MetricHeatmap
                title="Transducer Gain G_T (dB)"
                metricKey="transducerGainDb"
                higherIsBetter={true}
                frequenciesHz={result.frequenciesHz}
                temperaturesC={result.temperaturesC}
                gridPoints={result.gridPoints}
                worstPoint={worstByMetric('transducerGainDb')}
              />
            )}
          </div>

          {/* Worst-Case Operating Points */}
          <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-2 space-y-1">
            <div className="text-[10px] font-semibold text-[var(--ml-text-primary)]">
              Worst-Case Operating Points Across Valid Grid
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-[9.5px] border-collapse">
                <thead>
                  <tr className="border-b border-[var(--ml-border-subtle)] text-left text-[var(--ml-text-muted)]">
                    <th className="py-1 pr-2">Metric</th>
                    <th className="py-1 pr-2">Criterion</th>
                    <th className="py-1 pr-2">Worst Value</th>
                    <th className="py-1 pr-2">f @ Worst</th>
                    <th className="py-1 pr-2">T @ Worst</th>
                    <th className="py-1">Nominal @ Ref</th>
                  </tr>
                </thead>
                <tbody>
                  {result.worstPoints.map((wp) => (
                    <tr key={wp.metric} className="border-b border-[var(--ml-border-subtle)]/50 font-mono">
                      <td className="py-1 pr-2 font-sans font-medium text-[var(--ml-text-primary)]">
                        {wp.label}
                      </td>
                      <td className="py-1 pr-2 text-[var(--ml-text-muted)]">{wp.worstDirection}</td>
                      <td className="py-1 pr-2">{fmtDb(wp.value)}</td>
                      <td className="py-1 pr-2">
                        {wp.frequencyHz !== null ? formatFrequencyHz(wp.frequencyHz) : '—'}
                      </td>
                      <td className="py-1 pr-2">
                        {wp.temperatureC !== null ? `${wp.temperatureC.toFixed(1)} °C` : '—'}
                      </td>
                      <td className="py-1">{fmtDb(wp.nominalAtRefValue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Temperature Response Plots */}
          {result.temperatureTraces.length > 0 && (
            <div className="space-y-1">
              <div className="text-[10px] font-semibold text-[var(--ml-text-primary)]">
                Component Parameter Drift vs. Ambient Temperature
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {result.temperatureTraces.map((tr, i) => (
                  <TemperatureTraceCard key={`${tr.elementId}-${tr.parameterLabel}-${i}`} trace={tr} />
                ))}
              </div>
            </div>
          )}

          {/* Grid Statistics Table */}
          <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-2 space-y-1">
            <div className="text-[10px] font-semibold text-[var(--ml-text-primary)]">
              Grid Summary Statistics (Valid Points Only)
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-[9.5px] border-collapse">
                <thead>
                  <tr className="border-b border-[var(--ml-border-subtle)] text-left text-[var(--ml-text-muted)]">
                    <th className="py-1 pr-2">Metric</th>
                    <th className="py-1 pr-2">Min / Max</th>
                    <th className="py-1 pr-2">Mean</th>
                    <th className="py-1 pr-2">P5 / P50 / P95</th>
                    <th className="py-1">Valid / Invalid</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.values(result.statistics).map((s) => (
                    <tr key={s.metric} className="border-b border-[var(--ml-border-subtle)]/50 font-mono">
                      <td className="py-1 pr-2 font-sans text-[var(--ml-text-primary)]">{s.label}</td>
                      <td className="py-1 pr-2">
                        {s.unit === 'Hz'
                          ? `${s.min !== null ? formatFrequencyHz(s.min) : '—'} / ${s.max !== null ? formatFrequencyHz(s.max) : '—'}`
                          : `${fmtDb(s.min)} / ${fmtDb(s.max)}`}
                      </td>
                      <td className="py-1 pr-2">
                        {s.unit === 'Hz'
                          ? s.mean !== null
                            ? formatFrequencyHz(s.mean)
                            : '—'
                          : fmtDb(s.mean)}
                      </td>
                      <td className="py-1 pr-2">
                        {s.unit === 'Hz'
                          ? `${s.p5 !== null ? formatFrequencyHz(s.p5) : '—'} / ${s.p50 !== null ? formatFrequencyHz(s.p50) : '—'} / ${s.p95 !== null ? formatFrequencyHz(s.p95) : '—'}`
                          : `${fmtDb(s.p5)} / ${fmtDb(s.p50)} / ${fmtDb(s.p95)}`}
                      </td>
                      <td className="py-1">
                        {s.validCount} / {s.invalidCount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Invalid Diagnostics */}
          {result.invalidDiagnostics.length > 0 && (
            <details className="rounded border border-rose-500/30 bg-rose-500/5 px-2 py-1 text-[9.5px] text-[var(--ml-text-secondary)]">
              <summary className="cursor-pointer font-semibold text-rose-700 dark:text-rose-300">
                Invalid / Non-Physical Grid Diagnostics ({result.invalidGridPointCount} total; showing {result.invalidDiagnostics.length})
              </summary>
              <ul className="mt-1 list-disc pl-4 space-y-0.5 font-mono text-[9px]">
                {result.invalidDiagnostics.map((d, idx) => (
                  <li key={idx}>
                    {d.frequencyHz !== null ? formatFrequencyHz(d.frequencyHz) : '—'} @{' '}
                    {d.temperatureC !== null ? `${d.temperatureC.toFixed(1)} °C` : '—'}: {d.reason}
                  </li>
                ))}
              </ul>
            </details>
          )}

          {/* Assumptions & Limitations */}
          <details className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] px-2 py-1 text-[9px] text-[var(--ml-text-secondary)]">
            <summary className="inline-flex items-center gap-1 cursor-pointer font-semibold text-[var(--ml-text-primary)]">
              <Info className="h-3 w-3" aria-hidden="true" />
              <span>Environmental Analysis Assumptions &amp; Limitations</span>
            </summary>
            <ul className="mt-1 list-disc pl-4 space-y-0.5">
              {result.assumptions.map((a, i) => (
                <li key={`ea-${i}`}>{a}</li>
              ))}
              {result.limitations.map((l, i) => (
                <li key={`el-${i}`}>{l}</li>
              ))}
            </ul>
          </details>
        </div>
      )}
    </section>
  );
}
