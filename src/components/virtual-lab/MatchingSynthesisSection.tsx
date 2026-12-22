import { useId, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Info,
  Sparkles,
  Upload,
} from 'lucide-react';
import type { ComplexNumber, FrequencySweepSpacing } from '../../types/virtualLabComplexImpedance';
import type {
  MatchingNetworkCandidate,
  MatchingOptimizationResult,
  MatchingReportData,
  MatchingTopologyFamily,
  MatchingTopologyKind,
} from '../../types/virtualLabMatching';
import type { NoiseParameterDataset } from '../../types/virtualLabNoiseParameters';
import type { TwoPortDataset } from '../../types/virtualLabSParameters';
import {
  complex,
  formatComplex,
  formatFrequencyHz,
  getReactanceArc,
  getResistanceCircle,
  impedanceToSmithCoord,
} from '../../features/virtual-lab/complexImpedance';
import {
  MATCHING_ASSUMPTIONS,
  MATCHING_LIMITATIONS,
  buildMatchingReportData,
  compareMatchingTradeoffs,
  describeMatchingElement,
  evaluateMatchingSweep,
  optimizeMatchingForBand,
  synthesizeMatchingNetworks,
} from '../../features/virtual-lab/matchingSynthesis';
import {
  buildMatchingModelReportSummary,
  compareIdealVsNonIdeal,
} from '../../features/virtual-lab/lossAwareMatching';
import {
  createDefaultToleranceConfig,
} from '../../features/virtual-lab/toleranceAnalysis';
import {
  createDefaultEnvironmentalConfig,
} from '../../features/virtual-lab/environmentalRobustness';
import {
  createDefaultRobustOptimizationConfig,
  exportMatchingDesignV5Json,
  importMatchingDesignV1V2V3V4V5Json,
} from '../../features/virtual-lab/robustOptimization';
import type {
  MatchingElementModelMap,
  MatchingModelReportSummary,
} from '../../types/virtualLabComponentModels';
import type {
  ToleranceAnalysisConfig,
  ToleranceReportSummary,
} from '../../types/virtualLabTolerance';
import type {
  EnvironmentalReportSummary,
  EnvironmentalRobustnessConfig,
} from '../../types/virtualLabEnvironmentalRobustness';
import type {
  RobustOptReportSummary,
  RobustOptimizationConfig,
} from '../../types/virtualLabRobustOptimization';
import { ComponentModelEditor } from './ComponentModelEditor';
import { ToleranceAnalysisSection } from './ToleranceAnalysisSection';
import { FrequencyTemperatureRobustnessSection } from './FrequencyTemperatureRobustnessSection';
import { RobustOptimizationSection } from './RobustOptimizationSection';
import { EngineeringVerificationSection } from './EngineeringVerificationSection';
import { getStabilityClassificationLabel } from '../../features/virtual-lab/stabilityAnalysis';

const RESISTANCE_GRID = [0, 0.2, 0.5, 1, 2, 5] as const;
const REACTANCE_GRID = [0.2, 0.5, 1, 2, 5] as const;
const CHART_RADIUS = 100;
const BASE_HALF_EXTENT = 122;

const FREQ_UNITS = [
  { label: 'Hz', scale: 1 },
  { label: 'kHz', scale: 1e3 },
  { label: 'MHz', scale: 1e6 },
  { label: 'GHz', scale: 1e9 },
] as const;

const TOPOLOGY_OPTIONS: Array<{
  value: 'all' | MatchingTopologyFamily | MatchingTopologyKind;
  label: string;
}> = [
  { value: 'all', label: 'All Passive Topologies' },
  { value: 'l', label: 'L-Networks (All)' },
  { value: 'l-shunt-first', label: 'L — Shunt First' },
  { value: 'l-series-first', label: 'L — Series First' },
  { value: 'pi', label: 'Pi-Networks (All)' },
  { value: 'pi-lowpass', label: 'Pi — Low-Pass (C-L-C)' },
  { value: 'pi-highpass', label: 'Pi — High-Pass (L-C-L)' },
  { value: 't', label: 'T-Networks (All)' },
  { value: 't-lowpass', label: 'T — Low-Pass (L-C-L)' },
  { value: 't-highpass', label: 'T — High-Pass (C-L-C)' },
  { value: 'stub', label: 'Single-Stub (All)' },
  { value: 'shunt-stub-open', label: 'Shunt Open Stub' },
  { value: 'shunt-stub-short', label: 'Shunt Short Stub' },
  { value: 'series-stub-open', label: 'Series Open Stub' },
  { value: 'series-stub-short', label: 'Series Short Stub' },
];

function toSvgX(re: number): number {
  return re * CHART_RADIUS;
}
function toSvgY(im: number): number {
  return -im * CHART_RADIUS;
}

function fmtDb(v: number | null | undefined, digits = 2): string {
  if (v === null || v === undefined || Number.isNaN(v)) return '—';
  if (!Number.isFinite(v)) return v > 0 ? '∞ dB' : '−∞ dB';
  return `${v.toFixed(digits)} dB`;
}

function stepStrokeColor(movementType: string): string {
  switch (movementType) {
    case 'series':
      return '#2563eb'; // blue
    case 'shunt':
      return '#059669'; // emerald
    case 'tx-line':
      return '#7c3aed'; // violet
    case 'stub':
      return '#d97706'; // amber
    default:
      return '#475569';
  }
}

interface MatchingSynthesisSectionProps {
  activeDataset: TwoPortDataset | null;
  referenceImpedanceOhm: number;
  selectedFrequencyHz: number | null;
  spacing: FrequencySweepSpacing;
  sourceGamma: ComplexNumber;
  loadGamma: ComplexNumber;
  noiseDataset: NoiseParameterDataset | null;
  onReportChange?: (data: MatchingReportData | null) => void;
}

export function MatchingSynthesisSection({
  activeDataset,
  referenceImpedanceOhm,
  selectedFrequencyHz,
  spacing,
  sourceGamma,
  loadGamma,
  noiseDataset,
  onReportChange,
}: MatchingSynthesisSectionProps) {
  const clipId = useId();
  const designFileRef = useRef<HTMLInputElement | null>(null);

  const [rsOhm, setRsOhm] = useState(50);
  const [xsOhm, setXsOhm] = useState(0);
  const [rlOhm, setRlOhm] = useState(125);
  const [xlOhm, setXlOhm] = useState(-40);
  const [z0Ohm, setZ0Ohm] = useState(referenceImpedanceOhm || 50);
  const [freqVal, setFreqVal] = useState(() =>
    selectedFrequencyHz ? Number((selectedFrequencyHz / 1e6).toPrecision(4)) : 1000
  );
  const [freqScale, setFreqScale] = useState<number>(1e6);
  const [topologyFilter, setTopologyFilter] = useState<
    'all' | MatchingTopologyFamily | MatchingTopologyKind
  >('all');
  const [targetQText, setTargetQText] = useState('3.5');
  const [lineZcOhm, setLineZcOhm] = useState(50);
  const [vf, setVf] = useState(0.66);
  const [minLNh, setMinLNh] = useState('');
  const [maxLNh, setMaxLNh] = useState('');
  const [minCPf, setMinCPf] = useState('');
  const [maxCPf, setMaxCPf] = useState('');
  const [targetRlDb, setTargetRlDb] = useState(15);
  const [sweepSpanPct, setSweepSpanPct] = useState(60);
  const [sweepPoints, setSweepPoints] = useState(81);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [importedCandidate, setImportedCandidate] = useState<MatchingNetworkCandidate | null>(null);
  const [optimization, setOptimization] = useState<MatchingOptimizationResult | null>(null);
  const [designStatus, setDesignStatus] = useState<{ kind: 'ok' | 'error'; msg: string } | null>(
    null
  );
  const [modelMap, setModelMap] = useState<MatchingElementModelMap>({});
  const [physicalTempK, setPhysicalTempK] = useState(290);
  const [noiseAccountingMode, setNoiseAccountingMode] = useState<
    'component-thermal' | 'equivalent-noise-parameters' | 'none'
  >('component-thermal');
  const [toleranceState, setToleranceState] = useState<{
    candidateId: string;
    config: ToleranceAnalysisConfig;
  } | null>(null);
  const [toleranceReport, setToleranceReport] = useState<ToleranceReportSummary | null>(null);
  const [envState, setEnvState] = useState<{
    candidateId: string;
    config: EnvironmentalRobustnessConfig;
  } | null>(null);
  const [envReport, setEnvReport] = useState<EnvironmentalReportSummary | null>(null);
  const [robustState, setRobustState] = useState<{
    candidateId: string;
    config: RobustOptimizationConfig;
  } | null>(null);
  const [robustReport, setRobustReport] = useState<RobustOptReportSummary | null>(null);

  const centerHz = freqVal * freqScale;

  const synthesis = useMemo(() => {
    const qParsed = targetQText.trim() ? Number(targetQText) : undefined;
    return synthesizeMatchingNetworks({
      sourceImpedance: complex(rsOhm, xsOhm),
      loadImpedance: complex(rlOhm, xlOhm),
      referenceImpedanceOhm: z0Ohm,
      centerFrequencyHz: centerHz,
      topologyFilter,
      targetQ: qParsed !== undefined && Number.isFinite(qParsed) ? qParsed : undefined,
      lineCharacteristicImpedanceOhm: lineZcOhm,
      velocityFactor: vf,
      constraints: {
        minInductanceH: minLNh.trim() ? Number(minLNh) * 1e-9 : undefined,
        maxInductanceH: maxLNh.trim() ? Number(maxLNh) * 1e-9 : undefined,
        minCapacitanceF: minCPf.trim() ? Number(minCPf) * 1e-12 : undefined,
        maxCapacitanceF: maxCPf.trim() ? Number(maxCPf) * 1e-12 : undefined,
      },
    });
  }, [
    rsOhm,
    xsOhm,
    rlOhm,
    xlOhm,
    z0Ohm,
    centerHz,
    topologyFilter,
    targetQText,
    lineZcOhm,
    vf,
    minLNh,
    maxLNh,
    minCPf,
    maxCPf,
  ]);

  const allCandidates = useMemo(
    () => (importedCandidate ? [importedCandidate, ...synthesis.candidates] : synthesis.candidates),
    [importedCandidate, synthesis.candidates]
  );

  const activeCandidate = useMemo(() => {
    if (optimization?.ok && selectedId === optimization.optimizedCandidate.id) {
      return optimization.optimizedCandidate;
    }
    return allCandidates.find((c) => c.id === selectedId) ?? allCandidates[0] ?? null;
  }, [allCandidates, optimization, selectedId]);

  const sweepConfig = useMemo(() => {
    const span = Math.max(0.05, Math.min(0.95, sweepSpanPct / 100));
    const startHz = Math.max(1, centerHz * (1 - span));
    const stopHz = centerHz * (1 + span);
    return {
      startHz,
      stopHz,
      points: Math.max(11, Math.min(201, Math.round(sweepPoints))),
      spacing,
      centerFrequencyHz: centerHz,
      targetReturnLossDb: Math.max(1, targetRlDb),
    };
  }, [centerHz, spacing, sweepPoints, sweepSpanPct, targetRlDb]);

  const sweepResult = useMemo(() => {
    if (!activeCandidate) return null;
    return evaluateMatchingSweep(activeCandidate, sweepConfig);
  }, [activeCandidate, sweepConfig]);

  const tradeoff = useMemo(() => {
    if (!activeCandidate) return null;
    return compareMatchingTradeoffs({
      candidate: activeCandidate,
      activeDataset,
      noiseDataset,
      originalSourceGamma: sourceGamma,
      loadGamma,
    });
  }, [activeCandidate, activeDataset, noiseDataset, sourceGamma, loadGamma]);

  const activeToleranceConfig = useMemo<ToleranceAnalysisConfig | null>(() => {
    if (!activeCandidate) return null;
    if (toleranceState && toleranceState.candidateId === activeCandidate.id) {
      return toleranceState.config;
    }
    return createDefaultToleranceConfig(activeCandidate, {
      targetReturnLossDb: sweepConfig.targetReturnLossDb,
    });
  }, [activeCandidate, sweepConfig.targetReturnLossDb, toleranceState]);

  const activeEnvConfig = useMemo<EnvironmentalRobustnessConfig | null>(() => {
    if (!activeCandidate) return null;
    if (envState && envState.candidateId === activeCandidate.id) {
      return envState.config;
    }
    return createDefaultEnvironmentalConfig(activeCandidate, sweepConfig);
  }, [activeCandidate, envState, sweepConfig]);

  const activeRobustConfig = useMemo<RobustOptimizationConfig | null>(() => {
    if (!activeCandidate) return null;
    if (robustState && robustState.candidateId === activeCandidate.id) {
      return robustState.config;
    }
    return createDefaultRobustOptimizationConfig(activeCandidate, sweepConfig);
  }, [activeCandidate, robustState, sweepConfig]);

  // Report sync helper triggered on explicit user selection/actions
  const emitReport = (
    cand: MatchingNetworkCandidate | null,
    opt: MatchingOptimizationResult | null = null,
    explicitModelSummary?: MatchingModelReportSummary | null,
    explicitToleranceReport?: ToleranceReportSummary | null,
    explicitEnvReport?: EnvironmentalReportSummary | null,
    explicitRobustReport?: RobustOptReportSummary | null
  ) => {
    if (!onReportChange) return;
    if (!cand) {
      onReportChange(null);
      return;
    }
    const modelSummary =
      explicitModelSummary !== undefined
        ? explicitModelSummary
        : buildMatchingModelReportSummary({
            candidate: cand,
            modelMap,
            comparison: compareIdealVsNonIdeal({
              candidate: cand,
              sweepConfig,
              modelMap,
              physicalTempK,
              noiseAccountingMode,
            }),
            physicalTempK,
            noiseAccountingMode,
          });
    onReportChange(
      buildMatchingReportData({
        candidate: cand,
        sweep: evaluateMatchingSweep(cand, sweepConfig),
        optimization: opt,
        tradeoff: compareMatchingTradeoffs({
          candidate: cand,
          activeDataset,
          noiseDataset,
          originalSourceGamma: sourceGamma,
          loadGamma,
        }),
        componentModelReport: modelSummary,
        toleranceReport:
          explicitToleranceReport !== undefined ? explicitToleranceReport : toleranceReport,
        environmentalReport:
          explicitEnvReport !== undefined ? explicitEnvReport : envReport,
        robustOptimizationReport:
          explicitRobustReport !== undefined ? explicitRobustReport : robustReport,
      })
    );
  };

  const resistanceCircles = useMemo(
    () =>
      RESISTANCE_GRID.map((r) => getResistanceCircle(r)).filter(
        (c): c is NonNullable<typeof c> => c !== null
      ),
    []
  );
  const reactanceArcs = useMemo(() => {
    const out: Array<NonNullable<ReturnType<typeof getReactanceArc>>> = [];
    for (const x of REACTANCE_GRID) {
      const p = getReactanceArc(x);
      const n = getReactanceArc(-x);
      if (p) out.push(p);
      if (n) out.push(n);
    }
    return out;
  }, []);

  const handleRunOptimization = () => {
    if (!activeCandidate) return;
    const res = optimizeMatchingForBand({
      candidate: activeCandidate,
      sweepConfig,
      constraints: synthesis.request.constraints,
      maxIterations: 45,
    });
    setOptimization(res);
    if (res.ok) {
      setSelectedId(res.optimizedCandidate.id);
      emitReport(res.optimizedCandidate, res);
    }
  };

  const handleExportDesign = () => {
    if (!activeCandidate || typeof document === 'undefined') return;
    const json = exportMatchingDesignV5Json({
      candidate: activeCandidate,
      componentModels: modelMap,
      physicalTempK,
      toleranceConfig: activeToleranceConfig,
      environmentalConfig: activeEnvConfig,
      robustOptimizationConfig: activeRobustConfig,
    });
    const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `matching-${activeCandidate.topology}-v5.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setDesignStatus({
      kind: 'ok',
      msg: `Exported matching-${activeCandidate.topology}-v5.json (v5 schema with models, tolerance, environmental & robust optimization config).`,
    });
  };

  const handleImportDesign = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const res = importMatchingDesignV1V2V3V4V5Json(text);
      if (!res.ok || !res.candidate) {
        setDesignStatus({ kind: 'error', msg: res.error ?? 'Invalid matching design JSON.' });
        return;
      }
      setImportedCandidate(res.candidate);
      setSelectedId(res.candidate.id);
      setModelMap(res.componentModels ?? {});
      if (res.physicalTempK) setPhysicalTempK(res.physicalTempK);
      if (res.toleranceConfig) {
        setToleranceState({ candidateId: res.candidate.id, config: res.toleranceConfig });
      } else {
        setToleranceState(null);
      }
      if (res.environmentalConfig) {
        setEnvState({ candidateId: res.candidate.id, config: res.environmentalConfig });
      } else {
        setEnvState(null);
      }
      if (res.robustOptimizationConfig) {
        setRobustState({ candidateId: res.candidate.id, config: res.robustOptimizationConfig });
      } else {
        setRobustState(null);
      }
      setToleranceReport(null);
      setEnvReport(null);
      setRobustReport(null);
      setOptimization(null);
      setDesignStatus({
        kind: 'ok',
        msg: `Imported ${res.candidate.label} (${res.schemaVersion ?? 'v1'} schema verified${res.toleranceConfig ? ', tolerance config' : ''}${res.environmentalConfig ? ', environmental config' : ''}${res.robustOptimizationConfig ? ', robust optimization config' : ''}).`,
      });
      emitReport(res.candidate, null, undefined, null, null, null);
    } catch {
      setDesignStatus({ kind: 'error', msg: 'Unable to read design file.' });
    }
  };

  const targetSmith = activeCandidate
    ? impedanceToSmithCoord(activeCandidate.targetInputImpedance, complex(activeCandidate.referenceImpedanceOhm, 0))
    : null;
  const loadSmith = activeCandidate
    ? impedanceToSmithCoord(activeCandidate.loadImpedance, complex(activeCandidate.referenceImpedanceOhm, 0))
    : null;
  const finalSmith = activeCandidate
    ? impedanceToSmithCoord(activeCandidate.inputImpedance, complex(activeCandidate.referenceImpedanceOhm, 0))
    : null;

  return (
    <section
      aria-label="Automated RF Impedance-Matching Synthesis"
      className="rounded-xl border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] p-2.5 space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-[11.5px] font-semibold text-[var(--ml-text-primary)]">
            Impedance-Matching Synthesis &amp; Optimization (L, Pi, T &amp; Stubs)
          </h3>
          <p className="text-[10px] text-[var(--ml-text-muted)]">
            Passive synthesis verified via exact ABCD matrices &amp; <code className="font-mono">analyzeTransmissionLine()</code>. Ideal lossless (zero hidden parasitics).
          </p>
        </div>
        <div className="flex items-center gap-1">
          <input
            ref={designFileRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportDesign}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => designFileRef.current?.click()}
            className="inline-flex min-h-[24px] items-center gap-1 rounded border border-[var(--ml-border-strong)] bg-[var(--ml-bg-subtle)] px-2 text-[9.5px] font-medium text-[var(--ml-text-primary)] hover:border-[var(--ml-accent)] cursor-pointer"
          >
            <Upload className="h-3 w-3" aria-hidden="true" />
            <span>Import JSON</span>
          </button>
          <button
            type="button"
            disabled={!activeCandidate}
            onClick={handleExportDesign}
            className="inline-flex min-h-[24px] items-center gap-1 rounded border border-[var(--ml-border-strong)] bg-[var(--ml-bg-subtle)] px-2 text-[9.5px] font-medium text-[var(--ml-text-primary)] hover:border-[var(--ml-accent)] disabled:opacity-40 cursor-pointer"
          >
            <Download className="h-3 w-3" aria-hidden="true" />
            <span>Export JSON</span>
          </button>
        </div>
      </div>

      {designStatus && (
        <div
          role={designStatus.kind === 'error' ? 'alert' : 'status'}
          className={`rounded-md px-2 py-1 text-[9.5px] ${
            designStatus.kind === 'error'
              ? 'border border-rose-500/35 bg-rose-500/10 text-rose-800 dark:text-rose-200'
              : 'border border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
          }`}
        >
          {designStatus.msg}
        </div>
      )}

      {/* Inputs grid */}
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-6 text-[9.5px]">
        <label className="space-y-0.5">
          <span className="text-[var(--ml-text-muted)]">Source R_S (Ω)</span>
          <input type="number" min={0.01} step="any" value={rsOhm} onChange={(e) => setRsOhm(Number(e.target.value))} className="ml-input !min-h-[24px] w-full !px-1.5 !py-0 !text-[10px] font-mono" />
        </label>
        <label className="space-y-0.5">
          <span className="text-[var(--ml-text-muted)]">Source X_S (Ω)</span>
          <input type="number" step="any" value={xsOhm} onChange={(e) => setXsOhm(Number(e.target.value))} className="ml-input !min-h-[24px] w-full !px-1.5 !py-0 !text-[10px] font-mono" />
        </label>
        <label className="space-y-0.5">
          <span className="text-[var(--ml-text-muted)]">Load R_L (Ω)</span>
          <input type="number" min={0.01} step="any" value={rlOhm} onChange={(e) => setRlOhm(Number(e.target.value))} className="ml-input !min-h-[24px] w-full !px-1.5 !py-0 !text-[10px] font-mono" />
        </label>
        <label className="space-y-0.5">
          <span className="text-[var(--ml-text-muted)]">Load X_L (Ω)</span>
          <input type="number" step="any" value={xlOhm} onChange={(e) => setXlOhm(Number(e.target.value))} className="ml-input !min-h-[24px] w-full !px-1.5 !py-0 !text-[10px] font-mono" />
        </label>
        <label className="space-y-0.5">
          <span className="text-[var(--ml-text-muted)]">Ref Z₀ (Ω)</span>
          <input type="number" min={1} step="any" value={z0Ohm} onChange={(e) => setZ0Ohm(Number(e.target.value))} className="ml-input !min-h-[24px] w-full !px-1.5 !py-0 !text-[10px] font-mono" />
        </label>
        <label className="space-y-0.5">
          <span className="text-[var(--ml-text-muted)]">f₀</span>
          <div className="flex gap-0.5">
            <input type="number" min={0.001} step="any" value={freqVal} onChange={(e) => setFreqVal(Number(e.target.value))} className="ml-input !min-h-[24px] min-w-0 flex-1 !px-1 !py-0 !text-[10px] font-mono" />
            <select value={freqScale} onChange={(e) => setFreqScale(Number(e.target.value))} className="ml-select !min-h-[24px] !py-0 !pl-1 !pr-3.5 !text-[9.5px] font-mono">
              {FREQ_UNITS.map((u) => (
                <option key={u.label} value={u.scale}>{u.label}</option>
              ))}
            </select>
          </div>
        </label>
        <label className="col-span-2 space-y-0.5">
          <span className="text-[var(--ml-text-muted)]">Topology</span>
          <select value={topologyFilter} onChange={(e) => setTopologyFilter(e.target.value as typeof topologyFilter)} className="ml-select !min-h-[24px] w-full !py-0 !pl-1.5 !pr-5 !text-[10px]">
            {TOPOLOGY_OPTIONS.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
        </label>
        <label className="space-y-0.5">
          <span className="text-[var(--ml-text-muted)]">Target Q (Pi/T)</span>
          <input type="number" min={0} step="0.1" placeholder="auto" value={targetQText} onChange={(e) => setTargetQText(e.target.value)} className="ml-input !min-h-[24px] w-full !px-1.5 !py-0 !text-[10px] font-mono" />
        </label>
        <label className="space-y-0.5">
          <span className="text-[var(--ml-text-muted)]">Stub Z_C (Ω)</span>
          <input type="number" min={1} step="any" value={lineZcOhm} onChange={(e) => setLineZcOhm(Number(e.target.value))} className="ml-input !min-h-[24px] w-full !px-1.5 !py-0 !text-[10px] font-mono" />
        </label>
        <label className="space-y-0.5">
          <span className="text-[var(--ml-text-muted)]">Velocity factor</span>
          <input type="number" min={0.05} max={1} step="0.01" value={vf} onChange={(e) => setVf(Number(e.target.value))} className="ml-input !min-h-[24px] w-full !px-1.5 !py-0 !text-[10px] font-mono" />
        </label>
        <label className="space-y-0.5">
          <span className="text-[var(--ml-text-muted)]">Target RL (dB)</span>
          <input type="number" min={1} max={60} step="1" value={targetRlDb} onChange={(e) => setTargetRlDb(Number(e.target.value))} className="ml-input !min-h-[24px] w-full !px-1.5 !py-0 !text-[10px] font-mono" />
        </label>
      </div>

      {/* Optional component constraints & sweep span */}
      <details className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/30 px-2 py-1 text-[9.5px]">
        <summary className="cursor-pointer font-semibold text-[var(--ml-text-secondary)]">
          Component Constraints &amp; Sweep Options
        </summary>
        <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-6">
          <label className="space-y-0.5">
            <span className="text-[var(--ml-text-muted)]">Min L (nH)</span>
            <input type="number" min={0} step="any" placeholder="none" value={minLNh} onChange={(e) => setMinLNh(e.target.value)} className="ml-input !min-h-[22px] w-full !px-1 !py-0 !text-[9.5px] font-mono" />
          </label>
          <label className="space-y-0.5">
            <span className="text-[var(--ml-text-muted)]">Max L (nH)</span>
            <input type="number" min={0} step="any" placeholder="none" value={maxLNh} onChange={(e) => setMaxLNh(e.target.value)} className="ml-input !min-h-[22px] w-full !px-1 !py-0 !text-[9.5px] font-mono" />
          </label>
          <label className="space-y-0.5">
            <span className="text-[var(--ml-text-muted)]">Min C (pF)</span>
            <input type="number" min={0} step="any" placeholder="none" value={minCPf} onChange={(e) => setMinCPf(e.target.value)} className="ml-input !min-h-[22px] w-full !px-1 !py-0 !text-[9.5px] font-mono" />
          </label>
          <label className="space-y-0.5">
            <span className="text-[var(--ml-text-muted)]">Max C (pF)</span>
            <input type="number" min={0} step="any" placeholder="none" value={maxCPf} onChange={(e) => setMaxCPf(e.target.value)} className="ml-input !min-h-[22px] w-full !px-1 !py-0 !text-[9.5px] font-mono" />
          </label>
          <label className="space-y-0.5">
            <span className="text-[var(--ml-text-muted)]">Sweep ±span (%)</span>
            <input type="number" min={10} max={90} step={5} value={sweepSpanPct} onChange={(e) => setSweepSpanPct(Number(e.target.value))} className="ml-input !min-h-[22px] w-full !px-1 !py-0 !text-[9.5px] font-mono" />
          </label>
          <label className="space-y-0.5">
            <span className="text-[var(--ml-text-muted)]">Sweep pts</span>
            <input type="number" min={11} max={201} step={10} value={sweepPoints} onChange={(e) => setSweepPoints(Number(e.target.value))} className="ml-input !min-h-[22px] w-full !px-1 !py-0 !text-[9.5px] font-mono" />
          </label>
        </div>
      </details>

      {/* Synthesis diagnostics */}
      {synthesis.diagnostics.length > 0 && (
        <div className="space-y-1">
          {synthesis.diagnostics.map((d, i) => (
            <div
              key={i}
              className={`flex items-start gap-1.5 rounded-md px-2 py-1 text-[9.5px] ${
                d.severity === 'error'
                  ? 'border border-rose-500/35 bg-rose-500/10 text-rose-800 dark:text-rose-200'
                  : 'border border-amber-500/35 bg-amber-500/10 text-amber-900 dark:text-amber-200'
              }`}
            >
              <AlertTriangle className="h-3 w-3 mt-0.5 shrink-0" aria-hidden="true" />
              <span>{d.message}{d.detail ? ` — ${d.detail}` : ''}</span>
            </div>
          ))}
        </div>
      )}

      {/* Candidate solutions + infeasible notes */}
      <div className="grid grid-cols-1 gap-2 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-1.5">
          <div className="flex items-center justify-between text-[10px]">
            <span className="font-semibold text-[var(--ml-text-primary)]">
              Synthesized Candidates ({allCandidates.length})
            </span>
            {activeCandidate && (
              <button
                type="button"
                onClick={handleRunOptimization}
                className="inline-flex items-center gap-1 rounded border border-[var(--ml-accent)]/50 bg-[var(--ml-accent)]/10 px-1.5 py-0.5 text-[9.5px] font-semibold text-[var(--ml-accent-text)] hover:bg-[var(--ml-accent)]/20 cursor-pointer"
              >
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                <span>Optimize Band</span>
              </button>
            )}
          </div>

          <div className="max-h-56 space-y-1 overflow-y-auto pr-0.5">
            {allCandidates.map((c) => {
              const isSelected = activeCandidate?.id === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(c.id);
                    setOptimization(null);
                    emitReport(c, null);
                  }}
                  className={`w-full rounded-lg border px-2 py-1.5 text-left text-[9.5px] transition cursor-pointer ${
                    isSelected
                      ? 'border-[var(--ml-accent)] bg-[var(--ml-accent)]/10'
                      : 'border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/40 hover:border-[var(--ml-border-strong)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 font-semibold text-[var(--ml-text-primary)]">
                    <span className="truncate">{c.label}</span>
                    {c.meetsConstraints ? (
                      <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-600" aria-hidden="true" />
                    ) : (
                      <AlertTriangle className="h-3 w-3 shrink-0 text-amber-600" aria-hidden="true" />
                    )}
                  </div>
                  <div className="mt-0.5 font-mono text-[9px] text-[var(--ml-text-muted)] truncate">
                    {c.summary}
                  </div>
                  <div className="mt-0.5 flex flex-wrap gap-x-2 font-mono text-[8.5px] text-[var(--ml-text-secondary)]">
                    <span>RL: {fmtDb(c.returnLossDb, 1)}</span>
                    <span>VSWR: {c.vswr !== null && Number.isFinite(c.vswr) ? c.vswr.toFixed(3) : '∞'}</span>
                    {c.loadedQ !== null && <span>Q={c.loadedQ.toFixed(2)}</span>}
                    {!c.meetsConstraints && (
                      <span className="text-amber-700 dark:text-amber-300">Constraint warn</span>
                    )}
                  </div>
                </button>
              );
            })}
            {allCandidates.length === 0 && (
              <div className="rounded-lg border border-dashed border-[var(--ml-border)] p-3 text-center text-[10px] text-[var(--ml-text-muted)]">
                No passive candidates satisfy the selected topology and parameters.
              </div>
            )}
          </div>

          {synthesis.infeasibleTopologies.length > 0 && (
            <div className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/30 p-1.5 text-[9px] space-y-0.5">
              <div className="font-semibold text-[var(--ml-text-secondary)]">Infeasible Topologies:</div>
              {synthesis.infeasibleTopologies.map((inf, idx) => (
                <div key={idx} className="text-[var(--ml-text-muted)]">
                  <span className="font-mono font-semibold">{inf.topology}:</span> {inf.reason}
                </div>
              ))}
            </div>
          )}

          {optimization && optimization.ok && (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-1.5 text-[9px] text-emerald-900 dark:text-emerald-200 space-y-0.5">
              <div className="font-semibold">
                Local Band Optimization ({optimization.iterations} iter)
              </div>
              <div className="font-mono">
                J(x): {optimization.objectiveBefore.toExponential(3)} → {optimization.objectiveAfter.toExponential(3)}
              </div>
              <div className="opacity-85">
                Objective: {optimization.objectiveDescription}. Local search only (global optimum not guaranteed).
              </div>
            </div>
          )}
        </div>

        {/* Smith Chart + Selected Solution Transformation Path */}
        <div className="lg:col-span-7 space-y-2">
          {activeCandidate && (
            <div className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/25 p-2 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
                <span className="font-semibold text-[var(--ml-text-primary)]">
                  Smith Chart Path ({activeCandidate.label})
                </span>
                <div className="flex flex-wrap gap-2 text-[8.5px] font-mono text-[var(--ml-text-muted)]">
                  <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-blue-600" />Series</span>
                  <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-600" />Shunt</span>
                  <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-violet-600" />Line</span>
                  <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-amber-600" />Stub</span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-12 items-start">
                <div className="sm:col-span-6">
                  <svg
                    viewBox={`${-BASE_HALF_EXTENT} ${-BASE_HALF_EXTENT} ${BASE_HALF_EXTENT * 2} ${BASE_HALF_EXTENT * 2}`}
                    className="w-full max-w-[260px] mx-auto block"
                    role="img"
                    aria-label="Impedance-matching Smith chart transformation path"
                  >
                    <defs>
                      <clipPath id={clipId}>
                        <circle cx={0} cy={0} r={CHART_RADIUS} />
                      </clipPath>
                    </defs>
                    <circle cx={0} cy={0} r={CHART_RADIUS} fill="var(--ml-bg-surface)" stroke="var(--ml-border-strong)" strokeWidth={1.2} />
                    <g clipPath={`url(#${clipId})`}>
                      {resistanceCircles.map((c, i) => (
                        <circle key={`r-${i}`} cx={toSvgX(c.centerX)} cy={toSvgY(c.centerY)} r={c.radius * CHART_RADIUS} fill="none" stroke="var(--ml-border-subtle)" strokeWidth={0.6} />
                      ))}
                      {reactanceArcs.map((c, i) => (
                        <circle key={`x-${i}`} cx={toSvgX(c.centerX)} cy={toSvgY(c.centerY)} r={c.radius * CHART_RADIUS} fill="none" stroke="var(--ml-border-subtle)" strokeWidth={0.5} strokeDasharray="2 2" />
                      ))}
                      <line x1={-CHART_RADIUS} y1={0} x2={CHART_RADIUS} y2={0} stroke="var(--ml-border)" strokeWidth={0.8} />

                      {/* Frequency sweep trajectory */}
                      {sweepResult?.ok && sweepResult.points.length > 1 && (
                        <polyline
                          fill="none"
                          stroke="#64748b"
                          strokeWidth={1}
                          strokeOpacity={0.55}
                          strokeDasharray="2 2"
                          points={sweepResult.points
                            .filter((p) => p.smithX !== null && p.smithY !== null)
                            .map((p) => `${toSvgX(p.smithX!).toFixed(2)},${toSvgY(p.smithY!).toFixed(2)}`)
                            .join(' ')}
                        />
                      )}

                      {/* Element-by-element transformation paths */}
                      {activeCandidate.transformSteps.slice(1).map((st) => (
                        <polyline
                          key={st.stepIndex}
                          fill="none"
                          stroke={stepStrokeColor(st.movementType)}
                          strokeWidth={2.2}
                          points={st.pathPoints
                            .map((p) => `${toSvgX(p.x).toFixed(2)},${toSvgY(p.y).toFixed(2)}`)
                            .join(' ')}
                        />
                      ))}

                      {/* Step vertices */}
                      {activeCandidate.transformSteps.map((st) => (
                        <circle
                          key={`pt-${st.stepIndex}`}
                          cx={toSvgX(st.smithAfter.x)}
                          cy={toSvgY(st.smithAfter.y)}
                          r={st.stepIndex === 0 ? 3.5 : 2.8}
                          fill={st.stepIndex === 0 ? '#dc2626' : stepStrokeColor(st.movementType)}
                          stroke="#fff"
                          strokeWidth={0.8}
                        />
                      ))}

                      {/* Target Z_S* marker */}
                      {targetSmith && (
                        <circle cx={toSvgX(targetSmith.x)} cy={toSvgY(targetSmith.y)} r={5} fill="none" stroke="#10b981" strokeWidth={1.4} />
                      )}
                      {/* Final verified Z_in marker */}
                      {finalSmith && (
                        <circle cx={toSvgX(finalSmith.x)} cy={toSvgY(finalSmith.y)} r={2.5} fill="#10b981" />
                      )}
                    </g>
                    {loadSmith && (
                      <text x={toSvgX(loadSmith.x) + 5} y={toSvgY(loadSmith.y) - 4} fontSize={7.5} fill="#dc2626" fontWeight={700}>
                        Z_L
                      </text>
                    )}
                    {targetSmith && (
                      <text x={toSvgX(targetSmith.x) + 6} y={toSvgY(targetSmith.y) + 9} fontSize={7.5} fill="#059669" fontWeight={700}>
                        Z_S*
                      </text>
                    )}
                    <text x={0} y={-CHART_RADIUS - 5} textAnchor="middle" fontSize={7} fill="var(--ml-text-muted)">+jX (Inductive)</text>
                    <text x={0} y={CHART_RADIUS + 11} textAnchor="middle" fontSize={7} fill="var(--ml-text-muted)">−jX (Capacitive)</text>
                  </svg>
                </div>

                {/* Selected candidate inspector */}
                <div className="sm:col-span-6 space-y-1.5 text-[9.5px] font-mono">
                  <div className="grid grid-cols-2 gap-1 rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-1.5">
                    <div><span className="text-[var(--ml-text-muted)]">Z_in:</span> {formatComplex(activeCandidate.inputImpedance)} Ω</div>
                    <div><span className="text-[var(--ml-text-muted)]">Z_S*:</span> {formatComplex(activeCandidate.targetInputImpedance)} Ω</div>
                    <div><span className="text-[var(--ml-text-muted)]">RL:</span> {fmtDb(activeCandidate.returnLossDb, 2)}</div>
                    <div><span className="text-[var(--ml-text-muted)]">VSWR:</span> {activeCandidate.vswr !== null && Number.isFinite(activeCandidate.vswr) ? activeCandidate.vswr.toFixed(3) : '∞'}</div>
                    <div><span className="text-[var(--ml-text-muted)]">|Γ_match|:</span> {activeCandidate.gammaMatchMag.toFixed(5)}</div>
                    <div><span className="text-[var(--ml-text-muted)]">Residual:</span> {activeCandidate.residualOhm.toFixed(3)} Ω</div>
                  </div>
                  <div className="space-y-0.5">
                    <div className="font-sans font-semibold text-[var(--ml-text-secondary)]">
                      Elements (Source → Load):
                    </div>
                    {activeCandidate.elements.map((el, idx) => (
                      <div key={el.id} className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] px-1.5 py-0.5">
                        {idx + 1}. {el.label}: <strong>{describeMatchingElement(el)}</strong>
                      </div>
                    ))}
                  </div>
                  <p className="font-sans text-[8.5px] text-[var(--ml-text-muted)]">
                    {activeCandidate.referencePlaneNote}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Frequency-response Return Loss / VSWR & Bandwidth */}
      {sweepResult?.ok && sweepResult.points.length > 1 && (
        <div className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/25 p-2 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
            <span className="font-semibold text-[var(--ml-text-primary)]">
              Frequency Response — Return Loss (RL ≥ {sweepConfig.targetReturnLossDb} dB Band)
            </span>
            <span className="font-mono text-[9.5px] text-[var(--ml-text-secondary)]">
              BW: {sweepResult.bandwidth.bandwidthHz !== null ? `${formatFrequencyHz(sweepResult.bandwidth.bandwidthHz)} (${sweepResult.bandwidth.fractionalBandwidthPct?.toFixed(1)}%)` : 'Not matched at f₀'} ·
              {' '}{sweepResult.bandwidth.matchedPointCount}/{sweepResult.bandwidth.totalPointCount} pts matched
            </span>
          </div>
          {(() => {
            const w = 520;
            const h = 115;
            const padL = 36;
            const padR = 12;
            const padT = 10;
            const padB = 20;
            const fMin = sweepResult.points[0].frequencyHz;
            const fMax = sweepResult.points[sweepResult.points.length - 1].frequencyHz;
            const rlCap = 45;
            const xOf = (f: number) => padL + ((f - fMin) / Math.max(1, fMax - fMin)) * (w - padL - padR);
            const yOf = (rl: number) => padT + (1 - Math.min(rlCap, Math.max(0, rl)) / rlCap) * (h - padT - padB);
            const ptsStr = sweepResult.points
              .map((p) => `${xOf(p.frequencyHz).toFixed(1)},${yOf(Number.isFinite(p.returnLossDb ?? 0) ? (p.returnLossDb ?? 0) : rlCap).toFixed(1)}`)
              .join(' ');
            const threshY = yOf(sweepConfig.targetReturnLossDb);
            return (
              <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-[115px] block">
                <line x1={padL} y1={threshY} x2={w - padR} y2={threshY} stroke="#d97706" strokeWidth={1} strokeDasharray="3 3" />
                <text x={padL - 3} y={threshY + 3} textAnchor="end" fontSize={7.5} fill="#d97706">{sweepConfig.targetReturnLossDb}</text>
                <line x1={xOf(centerHz)} y1={padT} x2={xOf(centerHz)} y2={h - padB} stroke="var(--ml-border)" strokeWidth={0.8} strokeDasharray="2 2" />
                {sweepResult.bandwidth.lowerEdgeHz !== null && sweepResult.bandwidth.upperEdgeHz !== null && (
                  <rect
                    x={xOf(sweepResult.bandwidth.lowerEdgeHz)}
                    y={padT}
                    width={Math.max(1, xOf(sweepResult.bandwidth.upperEdgeHz) - xOf(sweepResult.bandwidth.lowerEdgeHz))}
                    height={h - padT - padB}
                    fill="#10b981"
                    fillOpacity={0.1}
                  />
                )}
                <polyline fill="none" stroke="var(--ml-accent)" strokeWidth={1.8} points={ptsStr} />
                <line x1={padL} y1={h - padB} x2={w - padR} y2={h - padB} stroke="var(--ml-border-strong)" strokeWidth={0.8} />
                <line x1={padL} y1={padT} x2={padL} y2={h - padB} stroke="var(--ml-border-strong)" strokeWidth={0.8} />
                <text x={padL} y={h - 6} fontSize={7.5} fill="var(--ml-text-muted)">{formatFrequencyHz(fMin)}</text>
                <text x={w - padR} y={h - 6} textAnchor="end" fontSize={7.5} fill="var(--ml-text-muted)">{formatFrequencyHz(fMax)}</text>
                <text x={padL - 3} y={padT + 4} textAnchor="end" fontSize={7.5} fill="var(--ml-text-muted)">{rlCap} dB</text>
              </svg>
            );
          })()}
        </div>
      )}

      {/* Active-device Noise, Gain & Stability Trade-offs */}
      {tradeoff && (
        <div className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/25 p-2 space-y-1.5 text-[9.5px]">
          <div className="font-semibold text-[var(--ml-text-primary)]">
            Active-Device Trade-Off Check @ {formatFrequencyHz(tradeoff.frequencyHz)} (Original vs. Matched Γ_S)
          </div>
          {!tradeoff.available ? (
            <p className="text-[var(--ml-text-muted)]">{tradeoff.reasonUnavailable}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono text-[9.5px] border-collapse">
                <thead>
                  <tr className="border-b border-[var(--ml-border-subtle)] text-[var(--ml-text-muted)]">
                    <th className="py-0.5 pr-2">Metric</th>
                    <th className="py-0.5 pr-2">Original Γ_S</th>
                    <th className="py-0.5 pr-2">Matched Γ_S</th>
                  </tr>
                </thead>
                <tbody>
                  <tr><td className="py-0.5 pr-2">Γ_S</td><td className="pr-2">{formatComplex(tradeoff.originalGammaS, 3)}</td><td>{formatComplex(tradeoff.matchedGammaS, 3)}</td></tr>
                  <tr><td className="py-0.5 pr-2">Transducer Gain G_T</td><td className="pr-2">{fmtDb(tradeoff.originalTransducerGainDb)}</td><td>{fmtDb(tradeoff.matchedTransducerGainDb)}</td></tr>
                  <tr><td className="py-0.5 pr-2">Available Gain G_A</td><td className="pr-2">{fmtDb(tradeoff.originalAvailableGainDb)}</td><td>{fmtDb(tradeoff.matchedAvailableGainDb)}</td></tr>
                  <tr><td className="py-0.5 pr-2">Operating Gain G_P</td><td className="pr-2">{fmtDb(tradeoff.originalOperatingGainDb)}</td><td>{fmtDb(tradeoff.matchedOperatingGainDb)}</td></tr>
                  <tr><td className="py-0.5 pr-2">Noise Figure (NF)</td><td className="pr-2">{tradeoff.noiseAvailable ? fmtDb(tradeoff.originalNoiseFigureDb) : 'No aligned noise data'}</td><td>{tradeoff.noiseAvailable ? fmtDb(tradeoff.matchedNoiseFigureDb) : 'No aligned noise data'}</td></tr>
                  <tr><td className="py-0.5 pr-2">Stability</td><td className="pr-2">{tradeoff.originalStabilityClass ? getStabilityClassificationLabel(tradeoff.originalStabilityClass) : '—'}</td><td>{tradeoff.matchedStabilityClass ? getStabilityClassificationLabel(tradeoff.matchedStabilityClass) : '—'}</td></tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Non-Ideal RF Component Models & Loss-Aware Analysis */}
      {activeCandidate && (
        <ComponentModelEditor
          candidate={activeCandidate}
          sweepConfig={sweepConfig}
          constraints={synthesis.request.constraints}
          modelMap={modelMap}
          onChangeModelMap={setModelMap}
          physicalTempK={physicalTempK}
          onChangePhysicalTempK={setPhysicalTempK}
          noiseAccountingMode={noiseAccountingMode}
          onChangeNoiseAccountingMode={setNoiseAccountingMode}
          onApplyOptimizedCandidate={(optCand, optRes) => {
            setOptimization(optRes);
            setSelectedId(optCand.id);
            emitReport(optCand, optRes);
          }}
          onModelReportChange={(summary) => emitReport(activeCandidate, optimization, summary)}
        />
      )}

      {/* Tolerance, E-Series, Monte Carlo, Sensitivity & Yield Analysis */}
      {activeCandidate && activeToleranceConfig && (
        <ToleranceAnalysisSection
          key={activeCandidate.id}
          candidate={activeCandidate}
          sweepConfig={sweepConfig}
          modelMap={modelMap}
          physicalTempK={physicalTempK}
          noiseAccountingMode={noiseAccountingMode}
          toleranceConfig={activeToleranceConfig}
          onChangeToleranceConfig={(next) =>
            setToleranceState({ candidateId: activeCandidate.id, config: next })
          }
          onToleranceReportChange={(summary) => {
            setToleranceReport(summary);
            emitReport(activeCandidate, optimization, undefined, summary);
          }}
        />
      )}

      {/* Frequency–Temperature Robustness & Correlated Tolerance Analysis */}
      {activeCandidate && activeEnvConfig && (
        <FrequencyTemperatureRobustnessSection
          key={`env-${activeCandidate.id}`}
          candidate={activeCandidate}
          sweepConfig={sweepConfig}
          modelMap={modelMap}
          noiseAccountingMode={noiseAccountingMode}
          toleranceConfig={activeToleranceConfig}
          envConfig={activeEnvConfig}
          onChangeEnvConfig={(next) =>
            setEnvState({ candidateId: activeCandidate.id, config: next })
          }
          onEnvironmentalReportChange={(summary) => {
            setEnvReport(summary);
            emitReport(activeCandidate, optimization, undefined, undefined, summary);
          }}
        />
      )}

      {/* Robust Multi-Condition Optimization */}
      {activeCandidate && activeRobustConfig && (
        <RobustOptimizationSection
          key={`rob-${activeCandidate.id}`}
          candidate={activeCandidate}
          sweepConfig={sweepConfig}
          modelMap={modelMap}
          physicalTempK={physicalTempK}
          noiseAccountingMode={noiseAccountingMode}
          toleranceConfig={activeToleranceConfig}
          envConfig={activeEnvConfig}
          robustConfig={activeRobustConfig}
          onChangeRobustConfig={(next) =>
            setRobustState({ candidateId: activeCandidate.id, config: next })
          }
          onApplyOptimizedCandidate={(optCand) => {
            const stamped: MatchingNetworkCandidate = {
              ...optCand,
              id: `${optCand.id}-robust`,
              label: `${optCand.label} (Robust Optimized)`,
            };
            setImportedCandidate(stamped);
            setSelectedId(stamped.id);
            emitReport(stamped, optimization, undefined, undefined, undefined, robustReport);
          }}
          onRobustReportChange={(summary) => {
            setRobustReport(summary);
            emitReport(activeCandidate, optimization, undefined, undefined, undefined, summary);
          }}
        />
      )}

      {/* Engineering Verification, Validation & Reproducible Benchmarks */}
      <EngineeringVerificationSection
        activeCandidate={activeCandidate}
        sweepConfig={sweepConfig}
        modelMap={modelMap}
        physicalTempK={physicalTempK}
        noiseAccountingMode={noiseAccountingMode}
        toleranceConfig={activeToleranceConfig}
        envConfig={activeEnvConfig}
        robustConfig={activeRobustConfig}
      />

      {/* Assumptions & Limitations */}
      <details className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/30 px-2 py-1 text-[9.5px] text-[var(--ml-text-secondary)]">
        <summary className="inline-flex items-center gap-1 cursor-pointer font-semibold text-[var(--ml-text-primary)]">
          <Info className="h-3 w-3" aria-hidden="true" />
          <span>Assumptions, Conventions &amp; Limitations</span>
        </summary>
        <ul className="mt-1 list-disc pl-4 space-y-0.5">
          {MATCHING_ASSUMPTIONS.map((a, i) => <li key={`a-${i}`}>{a}</li>)}
          {MATCHING_LIMITATIONS.map((l, i) => <li key={`l-${i}`}>{l}</li>)}
        </ul>
      </details>
    </section>
  );
}
