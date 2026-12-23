import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  Download,
  FileCode2,
  Info,
  Plus,
  Printer,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  MAX_RF_SWEEP_POINTS,
  MIN_RF_SWEEP_POINTS,
  type FrequencySweepConfig,
  type FrequencySweepPoint,
} from '../../types/virtualLabComplexImpedance';
import type {
  TouchstoneDataFormat,
  TouchstoneFrequencyUnit,
  TwoPortDataset,
  TwoPortModelKind,
  TwoPortReportData,
  TwoPortStageConfig,
} from '../../types/virtualLabSParameters';
import type { ComplexNumber } from '../../types/virtualLabComplexImpedance';
import type { StabilityClassification } from '../../types/virtualLabStability';
import type { LearningMode } from '../../types/virtualLab';
import {
  complex,
  complexFromPolar,
  complexMag,
  complexPhaseDeg,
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
import {
  downloadTouchstoneS2P,
  exportTouchstoneS2P,
} from '../../features/virtual-lab/touchstone';
import {
  TOUCHSTONE_V2_SUPPORTED_SUBSET_NOTE,
  downloadTouchstoneV2,
  exportTouchstoneV2,
  parseTouchstoneAuto,
  type UnifiedTouchstoneImportPreview,
} from '../../features/virtual-lab/touchstoneV2';
import type { GainCircleKind } from '../../types/virtualLabGain';
import {
  STABILITY_EDUCATIONAL_NOTES,
  analyzeTwoPortStabilityDataset,
  buildStabilityReportData,
  formatFrequencyIntervalHint,
  getStabilityClassificationLabel,
} from '../../features/virtual-lab/stabilityAnalysis';
import {
  GAIN_EDUCATIONAL_NOTES,
  analyzeTwoPortGainDataset,
  buildGainReportData,
  computeConstantGainCircle,
} from '../../features/virtual-lab/gainAnalysis';
import { SParameterCharts } from './SParameterCharts';
import { SmithChart } from './SmithChart';
import { StabilityCircleChart } from './StabilityCircleChart';
import { GainCircleChart } from './GainCircleChart';
import { NoiseAnalysisSection } from './NoiseAnalysisSection';
import type { NoiseParameterDataset } from '../../types/virtualLabNoiseParameters';
import {
  buildNoiseParameterReportData,
  compareNoiseAndGainMatching,
  findAlignedSParameterPoint,
} from '../../features/virtual-lab/noiseParameters';
import { analyzeTwoPortStabilityPoint } from '../../features/virtual-lab/stabilityAnalysis';
import {
  CascadedNoiseAnalysisSection,
  type CascadedNoiseStageDraft,
} from './CascadedNoiseAnalysisSection';
import {
  analyzeCascadedNoise,
  buildCascadedNoiseReportData,
} from '../../features/virtual-lab/cascadedNoiseAnalysis';
import type { CascadedNoiseStageInput } from '../../types/virtualLabCascadedNoise';
import type { MatchingReportData } from '../../types/virtualLabMatching';
import { MatchingSynthesisSection } from './MatchingSynthesisSection';
import { MultiportAnalysisSection } from './MultiportAnalysisSection';
import { DeembeddingAnalysisSection } from './DeembeddingAnalysisSection';
import { SoltCalibrationSection } from './SoltCalibrationSection';
import { UncertaintyAnalysisSection } from './UncertaintyAnalysisSection';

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

const TOUCHSTONE_FORMATS: TouchstoneDataFormat[] = ['RI', 'MA', 'DB'];
const TOUCHSTONE_UNITS: TouchstoneFrequencyUnit[] = ['Hz', 'kHz', 'MHz', 'GHz'];

function formatByteSize(bytes: number | undefined): string {
  if (bytes === undefined || !Number.isFinite(bytes)) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function sourceBadgeMeta(sourceKind: TwoPortDataset['sourceKind'] | TwoPortModelKind): {
  label: string;
  className: string;
} {
  if (sourceKind === 'imported-touchstone') {
    return {
      label: 'Imported .s2p',
      className: 'bg-sky-500/15 text-sky-800 dark:text-sky-200 border border-sky-500/30',
    };
  }
  if (sourceKind === 'custom-table' || sourceKind === 'custom-dataset') {
    return {
      label: 'Manual Table',
      className: 'bg-violet-500/15 text-violet-800 dark:text-violet-200 border border-violet-500/30',
    };
  }
  return {
    label: 'Idealized Model',
    className: 'bg-[var(--ml-bg-subtle)] text-[var(--ml-text-muted)] border border-[var(--ml-border)]',
  };
}

interface PendingTouchstoneImport {
  filename: string;
  fileSizeBytes: number;
  preview: UnifiedTouchstoneImportPreview;
}

const DEFAULT_CUSTOM_CSV = `# fHz, S11re, S11im, S12re, S12im, S21re, S21im, S22re, S22im
10000000, 0.2, 0.0, 0.7, -0.1, 0.7, -0.1, 0.2, 0.0
50000000, 0.25, -0.1, 0.65, -0.2, 0.65, -0.2, 0.25, -0.1
100000000, 0.3, -0.2, 0.58, -0.28, 0.58, -0.28, 0.3, -0.2`;

interface TwoPortAnalysisPanelProps {
  learningMode?: LearningMode;
  onOpenGlossary?: () => void;
  onExportCsv?: (data: TwoPortReportData) => void;
  onPrintReport?: (data: TwoPortReportData) => void;
}

export function TwoPortAnalysisPanel({
  learningMode = 'beginner',
  onOpenGlossary,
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

  // Touchstone v1 (.s2p) & v2.0 (.s2p / .ts) session-only import/export state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingImport, setPendingImport] = useState<PendingTouchstoneImport | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [exportVersion, setExportVersion] = useState<'1.0' | '2.0'>('2.0');
  const [exportIncludeNoise, setExportIncludeNoise] = useState(true);
  const [exportTarget, setExportTarget] = useState<'active' | string>('active');
  const [exportFormat, setExportFormat] = useState<TouchstoneDataFormat>('RI');
  const [exportUnit, setExportUnit] = useState<TouchstoneFrequencyUnit>('MHz');
  const [exportStatus, setExportStatus] = useState<{
    kind: 'ok' | 'error' | 'warn';
    message: string;
  } | null>(null);

  // RF two-port stability analysis interactive state
  const [stabilityPlane, setStabilityPlane] = useState<'load' | 'source'>('load');
  const [terminationEntryMode, setTerminationEntryMode] = useState<'complex' | 'polar'>('complex');
  const [sourceGamma, setSourceGamma] = useState<ComplexNumber>(() => complex(0, 0));
  const [loadGamma, setLoadGamma] = useState<ComplexNumber>(() => complex(0, 0));

  // RF gain circles & simultaneous conjugate matching interactive state
  const [gainCircleKind, setGainCircleKind] = useState<GainCircleKind>('operating');
  const [gainTargetsDb, setGainTargetsDb] = useState<number[]>([0, -3, -6]);
  const [matchingReportData, setMatchingReportData] = useState<MatchingReportData | null>(null);

  // RF two-port noise parameters & constant-noise-figure circles state
  const [noiseDataset, setNoiseDataset] = useState<NoiseParameterDataset | null>(null);
  const [noiseSelectedIdx, setNoiseSelectedIdx] = useState(0);
  const [noiseTargetsDb, setNoiseTargetsDb] = useState<number[]>([1.0, 1.5, 2.0, 3.0]);
  const [newGainTargetInput, setNewGainTargetInput] = useState('3');

  // Mismatch-aware cascaded RF noise-wave analysis state
  const [cascadeNoiseDrafts, setCascadeNoiseDrafts] = useState<CascadedNoiseStageDraft[]>([]);
  const [cascadeNoiseSelectedIdx, setCascadeNoiseSelectedIdx] = useState(0);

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

  // Build individual stage datasets.
  // CRITICAL: preserve each imported Touchstone stage's explicit R (Z0) instead of overwriting it
  // with the panel's shared Z0 so cascade compatibility checks catch real mismatches honestly.
  const stageBuild = useMemo(() => {
    const built = stages.map((st) => {
      const effectiveStage: TwoPortStageConfig =
        st.modelKind === 'imported-touchstone'
          ? st
          : { ...st, referenceImpedanceOhm: z0Ohm };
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

  const activeZ0Ohm = activeDataset?.referenceImpedanceOhm ?? z0Ohm;

  const isInspectingCombined =
    mode === 'cascade' && Boolean(cascadeResult?.ok && cascadeResult.combined && inspectTarget === 'combined');

  const safeIdx =
    activeDataset && activeDataset.points.length > 0
      ? Math.max(0, Math.min(selectedIndex, activeDataset.points.length - 1))
      : 0;
  const selectedPt = activeDataset?.points[safeIdx] ?? null;

  const handleTouchstoneFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset input so selecting the same file again still triggers onChange
    e.target.value = '';
    if (!file) return;

    setImportError(null);
    setExportStatus(null);
    try {
      const content = await file.text();
      const preview = parseTouchstoneAuto(content, {
        filename: file.name,
        fileSizeBytes: file.size,
      });
      setPendingImport({
        filename: file.name,
        fileSizeBytes: file.size,
        preview,
      });
    } catch (err) {
      setPendingImport(null);
      setImportError(err instanceof Error ? err.message : 'Unable to read selected file.');
    }
  };

  const applyImportedNetwork = (
    metadata: NonNullable<TwoPortStageConfig['importedMetadata']>,
    points: NonNullable<TwoPortStageConfig['customPoints']>,
    action: 'replace-single' | 'add-cascade'
  ) => {
    const newStage: TwoPortStageConfig = {
      id: `ts-${Date.now()}`,
      name: metadata.displayName,
      modelKind: 'imported-touchstone',
      referenceImpedanceOhm: metadata.referenceImpedanceOhm,
      customPoints: [...points],
      importedMetadata: metadata,
    };

    setActivePresetId('custom');
    if (action === 'replace-single') {
      setLabel(`Imported: ${metadata.displayName}`);
      setMode('single');
      setZ0Ohm(metadata.referenceImpedanceOhm);
      setStages([newStage]);
      setInspectTarget('combined');
      setSelectedIndex(Math.floor(points.length / 2));
    } else {
      setStages((prev) => [...prev, newStage]);
      setMode('cascade');
      setInspectTarget('combined');
    }
  };

  const confirmTouchstoneImport = (
    action: 'replace-single' | 'add-cascade' | 'noise-only' | 'both-replace' | 'both-cascade'
  ) => {
    if (!pendingImport || !pendingImport.preview.ok) return;
    const { preview } = pendingImport;

    if (preview.detectedVersion === '1.0') {
      const v1 = preview.v1Result;
      if (!v1 || !v1.ok || !v1.metadata) return;
      if (action === 'replace-single' || action === 'add-cascade') {
        applyImportedNetwork(v1.metadata, v1.points, action);
      }
      setPendingImport(null);
      setImportError(null);
      return;
    }

    const v2 = preview.v2Result;
    if (!v2 || !v2.ok || !v2.networkMetadata) return;

    if (action === 'replace-single' || action === 'add-cascade') {
      applyImportedNetwork(v2.networkMetadata, v2.networkPoints, action);
    } else if (action === 'noise-only') {
      if (v2.noiseDataset) {
        setNoiseDataset(v2.noiseDataset);
        setNoiseSelectedIdx(0);
      }
    } else if (action === 'both-replace' || action === 'both-cascade') {
      applyImportedNetwork(
        v2.networkMetadata,
        v2.networkPoints,
        action === 'both-replace' ? 'replace-single' : 'add-cascade'
      );
      if (v2.noiseDataset) {
        setNoiseDataset(v2.noiseDataset);
        setNoiseSelectedIdx(0);
      }
    }

    setPendingImport(null);
    setImportError(null);
  };

  const handleTouchstoneExport = () => {
    setExportStatus(null);
    const targetDataset =
      exportTarget === 'active'
        ? activeDataset
        : stageBuild.datasets.find((d) => d.id === exportTarget) ?? activeDataset;

    if (!targetDataset) {
      setExportStatus({ kind: 'error', message: 'No valid network dataset is available to export.' });
      return;
    }

    if (exportVersion === '2.0') {
      const attachNoise = exportIncludeNoise ? noiseDataset : null;
      const res = exportTouchstoneV2(targetDataset, {
        format: exportFormat,
        frequencyUnit: exportUnit,
        noiseDataset: attachNoise,
      });
      if (!res.ok) {
        setExportStatus({ kind: 'error', message: res.error ?? 'Touchstone v2 export failed.' });
        return;
      }
      downloadTouchstoneV2(res.filename, res.content);
      const noiseNote = res.includesNoiseData
        ? ` + ${res.noisePointCount} noise pts (file: normalized Rn/Z0)`
        : ' (network-only)';
      if (res.warnings.length > 0) {
        setExportStatus({
          kind: 'warn',
          message: `Exported v2 ${res.filename}${noiseNote}. ${res.warnings.join(' ')}`,
        });
      } else {
        setExportStatus({
          kind: 'ok',
          message: `Exported v2 ${res.filename} (${exportUnit}, S ${exportFormat}, R ${targetDataset.referenceImpedanceOhm} Ω)${noiseNote}.`,
        });
      }
      return;
    }

    const res = exportTouchstoneS2P(targetDataset, {
      format: exportFormat,
      frequencyUnit: exportUnit,
    });
    if (!res.ok) {
      setExportStatus({ kind: 'error', message: res.error ?? 'Touchstone export failed.' });
      return;
    }

    downloadTouchstoneS2P(res.filename, res.content);
    if (res.warnings.length > 0) {
      setExportStatus({
        kind: 'warn',
        message: `Exported ${res.filename}. ${res.warnings.join(' ')}`,
      });
    } else {
      setExportStatus({
        kind: 'ok',
        message: `Exported ${res.filename} (${exportUnit}, S ${exportFormat}, R ${targetDataset.referenceImpedanceOhm} Ω).`,
      });
    }
  };

  // Adapt S11 to SmithChart points for optional visual preview
  const smithPoints: FrequencySweepPoint[] = useMemo(() => {
    if (!activeDataset) return [];
    return activeDataset.points.map((pt) => {
      const gamma = pt.sParams.s11;
      const zNorm = smithCoordToNormalizedImpedance(gamma.re, gamma.im) ?? complex(1e6, 0);
      const zLoad = complex(zNorm.re * activeZ0Ohm, zNorm.im * activeZ0Ohm);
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
  }, [activeDataset, activeZ0Ohm]);

  const stabilityDataset = useMemo(() => {
    if (!activeDataset) return null;
    return analyzeTwoPortStabilityDataset(activeDataset, {
      sourceGamma,
      loadGamma,
    });
  }, [activeDataset, loadGamma, sourceGamma]);

  const selectedStabilityPt =
    stabilityDataset && stabilityDataset.points.length > 0
      ? stabilityDataset.points[Math.max(0, Math.min(safeIdx, stabilityDataset.points.length - 1))]
      : null;

  const stabilityReportData = useMemo(() => {
    if (!stabilityDataset) return null;
    return buildStabilityReportData({
      stability: stabilityDataset,
      selectedIndex: safeIdx,
      sourceGamma,
      loadGamma,
    });
  }, [loadGamma, safeIdx, sourceGamma, stabilityDataset]);

  const gainDataset = useMemo(() => {
    if (!activeDataset) return null;
    return analyzeTwoPortGainDataset(activeDataset, sourceGamma, loadGamma);
  }, [activeDataset, loadGamma, sourceGamma]);

  const selectedGainPt =
    gainDataset && gainDataset.points.length > 0
      ? gainDataset.points[Math.max(0, Math.min(safeIdx, gainDataset.points.length - 1))]
      : null;

  const activeGainCircles = useMemo(() => {
    if (!activeDataset || !selectedGainPt) return [];
    const sPt = activeDataset.points[Math.max(0, Math.min(safeIdx, activeDataset.points.length - 1))];
    if (!sPt) return [];
    const fixedGamma = gainCircleKind === 'transducer-load' ? sourceGamma : loadGamma;
    return gainTargetsDb.map((targetDb) =>
      computeConstantGainCircle({
        kind: gainCircleKind,
        sParams: sPt.sParams,
        targetGainDb: targetDb,
        fixedGamma,
        frequencyHz: sPt.frequencyHz,
      })
    );
  }, [activeDataset, gainCircleKind, gainTargetsDb, loadGamma, safeIdx, selectedGainPt, sourceGamma]);

  const gainReportData = useMemo(() => {
    if (!gainDataset) return null;
    return buildGainReportData({
      gainDataset,
      selectedIndex: safeIdx,
      activeGainCircles,
    });
  }, [activeGainCircles, gainDataset, safeIdx]);

  const noiseReportData = useMemo(() => {
    if (!noiseDataset || noiseDataset.records.length === 0) return null;
    const clampedIdx = Math.max(0, Math.min(noiseSelectedIdx, noiseDataset.records.length - 1));
    const rec = noiseDataset.records[clampedIdx];
    const align = findAlignedSParameterPoint(
      activeDataset,
      rec.frequencyHz,
      noiseDataset.referenceImpedanceOhm
    );
    const stabPt = align.sParams
      ? analyzeTwoPortStabilityPoint(rec.frequencyHz, align.sParams)
      : null;
    const cmp = compareNoiseAndGainMatching({
      record: rec,
      sParams: align.sParams,
      alignmentNote: align.note,
      selectedGammaS: sourceGamma,
      selectedGammaL: loadGamma,
    });
    return buildNoiseParameterReportData({
      dataset: noiseDataset,
      selectedIndex: clampedIdx,
      selectedGammaS: sourceGamma,
      targetNfValuesDb: noiseTargetsDb,
      comparison: cmp,
      networkStabilityClassification: stabPt?.classification ?? null,
      matchedSParamsAtSelectedFreq: align.sParams,
    });
  }, [activeDataset, loadGamma, noiseDataset, noiseSelectedIdx, noiseTargetsDb, sourceGamma]);

  const availableCascadeSParamDatasets = useMemo(() => {
    const list: TwoPortDataset[] = [];
    if (activeDataset) list.push(activeDataset);
    for (const d of stageBuild.datasets) {
      if (!list.some((x) => x.id === d.id)) list.push(d);
    }
    return list;
  }, [activeDataset, stageBuild.datasets]);

  const resolvedCascadeNoiseStages = useMemo<CascadedNoiseStageInput[]>(() => {
    const out: CascadedNoiseStageInput[] = [];
    for (const dr of cascadeNoiseDrafts) {
      const sDs = availableCascadeSParamDatasets.find((d) => d.id === dr.sParamDatasetId);
      if (!sDs || !dr.noiseDataset) continue;
      out.push({
        id: dr.id,
        name: dr.name,
        sParameterDataset: sDs,
        noiseDataset: dr.noiseDataset,
      });
    }
    return out;
  }, [availableCascadeSParamDatasets, cascadeNoiseDrafts]);

  const cascadeNoiseResult = useMemo(() => {
    if (resolvedCascadeNoiseStages.length === 0) return null;
    return analyzeCascadedNoise({
      stages: resolvedCascadeNoiseStages,
      referenceImpedanceOhm: activeZ0Ohm,
      sourceGamma,
      loadGamma,
    });
  }, [activeZ0Ohm, loadGamma, resolvedCascadeNoiseStages, sourceGamma]);

  const cascadedNoiseReportData = useMemo(() => {
    if (!cascadeNoiseResult || resolvedCascadeNoiseStages.length === 0) return null;
    return buildCascadedNoiseReportData({
      label: `${label} — Noise-Wave Cascade`,
      stages: resolvedCascadeNoiseStages,
      result: cascadeNoiseResult,
      selectedIndex: cascadeNoiseSelectedIdx,
    });
  }, [cascadeNoiseResult, cascadeNoiseSelectedIdx, label, resolvedCascadeNoiseStages]);

  const reportData = useMemo(() => {
    if (!activeDataset) return null;
    return buildTwoPortReportData({
      label,
      mode: isInspectingCombined ? 'cascade' : mode,
      referenceImpedanceOhm: activeZ0Ohm,
      sweepConfig: sweep,
      selectedIndex: safeIdx,
      activeDataset,
      cascadeStages: mode === 'cascade' ? stageBuild.datasets : [],
      naiveScalarLossSumDb: cascadeResult?.ok ? cascadeResult.naiveScalarLossSumDb : undefined,
      mismatchInteractionDb: cascadeResult?.ok ? cascadeResult.mismatchInteractionDb : undefined,
      warnings: cascadeResult?.ok ? cascadeResult.warnings : activeDataset.diagnostics.warnings,
      assumptions: cascadeResult?.ok ? cascadeResult.assumptions : undefined,
      stability: stabilityReportData,
      gain: gainReportData,
      noiseParameters: noiseReportData,
      cascadedNoise: cascadedNoiseReportData,
      matchingSynthesis: matchingReportData,
    });
  }, [activeDataset, activeZ0Ohm, cascadeResult, cascadedNoiseReportData, gainReportData, isInspectingCombined, label, matchingReportData, mode, noiseReportData, safeIdx, stabilityReportData, stageBuild.datasets, sweep]);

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

      {learningMode === 'beginner' && (
        <div className="rounded-lg border border-[var(--ml-accent)]/30 bg-[var(--ml-accent-soft)]/50 px-2.5 py-1.5 text-[11px] leading-snug text-[var(--ml-text-body)]">
          <strong className="text-[var(--ml-text-primary)]">Beginner view:</strong>{' '}
          Focus on S<sub>11</sub> (reflection) and S<sub>21</sub> (forward gain/loss) using the preset selector below. Specialist tools (Noise, Matching, Multiport, De-embedding, SOLT Calibration, Uncertainty) are grouped in a collapsible section at the bottom—nothing is removed.
        </div>
      )}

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
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[10.5px] font-semibold text-[var(--ml-text-primary)] truncate">
                        {mode === 'cascade' ? `T${idx + 1}: ` : ''}
                        {st.name}
                      </span>
                      <span
                        className={`shrink-0 rounded px-1 py-px text-[8.5px] font-semibold ${sourceBadgeMeta(st.modelKind).className}`}
                      >
                        {sourceBadgeMeta(st.modelKind).label}
                      </span>
                    </div>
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

                  {st.modelKind === 'imported-touchstone' && st.importedMetadata ? (
                    <div className="space-y-1 rounded border border-sky-500/25 bg-sky-500/5 px-1.5 py-1 text-[9.5px] text-[var(--ml-text-body)]">
                      <div className="flex items-center justify-between gap-1 font-mono text-[var(--ml-text-primary)]">
                        <span className="truncate font-semibold" title={st.importedMetadata.filename}>
                          {st.importedMetadata.filename}
                        </span>
                        <span className="shrink-0">R={st.importedMetadata.referenceImpedanceOhm} Ω</span>
                      </div>
                      <div className="flex flex-wrap gap-x-2 gap-y-0.5 font-mono text-[9px] text-[var(--ml-text-muted)]">
                        <span>{st.importedMetadata.originalFrequencyUnit} S {st.importedMetadata.originalFormat}</span>
                        <span>{st.importedMetadata.pointCount} pts</span>
                        <span>
                          {formatFrequencyHz(st.importedMetadata.startHz)}–{formatFrequencyHz(st.importedMetadata.stopHz)}
                        </span>
                      </div>
                      {st.importedMetadata.validationWarnings.length > 0 && (
                        <div className="text-[9px] text-amber-800 dark:text-amber-300">
                          {st.importedMetadata.validationWarnings.length} validation warning(s)
                        </div>
                      )}
                    </div>
                  ) : (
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
                  )}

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

          {/* Import / Export Touchstone (v1 .s2p / v2.0 .ts) */}
          <div className="rounded-xl border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ml-text-primary)]">
                <FileCode2 className="h-3.5 w-3.5 text-[var(--ml-accent-text)]" aria-hidden="true" />
                <span>Import / Export Touchstone</span>
              </span>
              <span className="font-mono text-[9.5px] text-[var(--ml-text-muted)]">v1 .s2p · v2 .ts</span>
            </div>

            {/* Import */}
            <div className="space-y-1.5">
              <input
                ref={fileInputRef}
                type="file"
                accept=".s2p,.ts,text/plain"
                aria-label="Select Touchstone .s2p or .ts file"
                onChange={handleTouchstoneFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex w-full min-h-[30px] items-center justify-center gap-1.5 rounded-lg border border-dashed border-[var(--ml-border-strong)] bg-[var(--ml-bg-subtle)]/50 px-2 py-1 text-[10.5px] font-medium text-[var(--ml-text-primary)] hover:border-[var(--ml-accent)] hover:text-[var(--ml-accent-text)] cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Select .s2p / .ts File to Validate &amp; Import</span>
              </button>
              <p className="text-[9.5px] leading-snug text-[var(--ml-text-muted)]" title={TOUCHSTONE_V2_SUPPORTED_SUBSET_NOTE}>
                Session-only import. Auto-detects v1.0 &amp; v2.0 (2-port S-params + optional <code className="font-mono">[Noise Data]</code>, field 5 normalized R<sub>n</sub>/Z<sub>0</sub> → internal R<sub>n</sub> in Ω).
              </p>

              {importError && (
                <div
                  role="alert"
                  className="rounded-md border border-rose-500/35 bg-rose-500/10 px-2 py-1 text-[10px] text-rose-800 dark:text-rose-200"
                >
                  {importError}
                </div>
              )}

              {/* Validate-before-confirm preview */}
              {pendingImport && (() => {
                const { preview } = pendingImport;
                const v1 = preview.v1Result;
                const v2 = preview.v2Result;
                const isV2 = preview.detectedVersion === '2.0' && !!v2;
                const diagnostics = isV2 ? v2.diagnostics : v1?.diagnostics ?? [];

                return (
                  <div className="space-y-1.5 rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)]/60 p-2 text-[10px]">
                    <div className="flex items-start justify-between gap-1.5">
                      <div className="min-w-0">
                        <div className="font-mono font-semibold text-[var(--ml-text-primary)] truncate">
                          {pendingImport.filename}
                        </div>
                        <div className="text-[9.5px] text-[var(--ml-text-muted)]">
                          {formatByteSize(pendingImport.fileSizeBytes)} · Detected v{preview.detectedVersion}
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label="Cancel Touchstone import"
                        onClick={() => setPendingImport(null)}
                        className="rounded p-0.5 text-[var(--ml-text-muted)] hover:bg-[var(--ml-bg-surface)] hover:text-[var(--ml-text-primary)] cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    {preview.ok ? (
                      <div className="flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 font-semibold text-emerald-800 dark:text-emerald-200">
                        <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>
                          Valid Touchstone v{preview.detectedVersion}
                          {isV2 && v2.hasNoiseData ? ' (Network + Noise)' : ' (Network)'} — Ready
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1 rounded bg-rose-500/15 px-1.5 py-0.5 font-semibold text-rose-800 dark:text-rose-200">
                        <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>Validation failed — Current datasets unchanged</span>
                      </div>
                    )}

                    {/* Summary grid */}
                    {isV2 ? (
                      <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 font-mono text-[9.5px] text-[var(--ml-text-body)]">
                        <span>Version: {v2.version ?? '—'}</span>
                        <span>Ports: {v2.portCount ?? '—'}</span>
                        <span>Unit: {v2.frequencyUnit ?? '—'}</span>
                        <span>Format: {v2.format ?? '—'}</span>
                        <span>Z₀: {v2.referenceImpedanceOhm !== null ? `${v2.referenceImpedanceOhm} Ω` : '—'}</span>
                        <span>Matrix: {v2.matrixFormat}</span>
                        <span>Order: {v2.twoPortDataOrder}</span>
                        <span>Net pts: {v2.networkMetadata?.pointCount ?? v2.networkPoints.length}</span>
                        <span className="col-span-2">
                          Noise: {v2.hasNoiseData ? `${v2.noiseRecords.length} pts (file Rₙ/Z₀ → internal Rₙ in Ω)` : 'None'}
                        </span>
                        {v2.networkMetadata && (
                          <span className="col-span-2 text-[var(--ml-text-muted)]">
                            Net: {formatFrequencyHz(v2.networkMetadata.startHz)} →{' '}
                            {formatFrequencyHz(v2.networkMetadata.stopHz)}
                          </span>
                        )}
                        {v2.noiseMetadata && (
                          <span className="col-span-2 text-[var(--ml-text-muted)]">
                            Noise: {formatFrequencyHz(v2.noiseMetadata.startHz)} →{' '}
                            {formatFrequencyHz(v2.noiseMetadata.stopHz)}
                          </span>
                        )}
                      </div>
                    ) : (
                      v1?.option && (
                        <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 font-mono text-[9.5px] text-[var(--ml-text-body)]">
                          <span>Unit: {v1.option.frequencyUnit}</span>
                          <span>Format: {v1.option.format}</span>
                          <span>R (Z₀): {v1.option.referenceImpedanceOhm} Ω</span>
                          <span>
                            Points: {v1.metadata?.pointCount ?? v1.points.length}
                          </span>
                          {v1.metadata && (
                            <span className="col-span-2 text-[var(--ml-text-muted)]">
                              {formatFrequencyHz(v1.metadata.startHz)} →{' '}
                              {formatFrequencyHz(v1.metadata.stopHz)}
                            </span>
                          )}
                        </div>
                      )
                    )}

                    {diagnostics.length > 0 && (
                      <ul className="max-h-32 space-y-1 overflow-y-auto rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-1.5 text-[9.5px]">
                        {diagnostics.map((d, i) => (
                          <li
                            key={i}
                            className={
                              d.severity === 'error'
                                ? 'text-rose-700 dark:text-rose-300'
                                : 'text-amber-800 dark:text-amber-300'
                            }
                          >
                            <span className="font-semibold uppercase">{d.severity}</span>
                            {d.line ? ` (line ${d.line})` : ''} · {d.field}: {d.message}
                            {d.suggestion && (
                              <span className="block text-[9px] text-[var(--ml-text-muted)]">
                                Hint: {d.suggestion}
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}

                    {preview.ok && (
                      <div className="space-y-1 pt-0.5">
                        {isV2 && v2.noiseDataset ? (
                          <>
                            <div className="grid grid-cols-2 gap-1">
                              <button
                                type="button"
                                onClick={() => confirmTouchstoneImport('both-replace')}
                                className="rounded-md bg-[var(--ml-accent)] px-2 py-1 text-[10px] font-semibold text-white hover:opacity-90 cursor-pointer"
                              >
                                Import Both
                              </button>
                              <button
                                type="button"
                                onClick={() => confirmTouchstoneImport('both-cascade')}
                                className="rounded-md border border-[var(--ml-border-strong)] bg-[var(--ml-bg-surface)] px-2 py-1 text-[10px] font-semibold text-[var(--ml-text-primary)] hover:bg-[var(--ml-bg-subtle)] cursor-pointer"
                              >
                                Cascade + Noise
                              </button>
                            </div>
                            <div className="grid grid-cols-3 gap-1">
                              <button
                                type="button"
                                onClick={() => confirmTouchstoneImport('replace-single')}
                                className="rounded-md border border-[var(--ml-border-strong)] bg-[var(--ml-bg-surface)] px-1.5 py-1 text-[9.5px] font-medium text-[var(--ml-text-primary)] hover:bg-[var(--ml-bg-subtle)] cursor-pointer"
                              >
                                Net Only
                              </button>
                              <button
                                type="button"
                                onClick={() => confirmTouchstoneImport('add-cascade')}
                                className="rounded-md border border-[var(--ml-border-strong)] bg-[var(--ml-bg-surface)] px-1.5 py-1 text-[9.5px] font-medium text-[var(--ml-text-primary)] hover:bg-[var(--ml-bg-subtle)] cursor-pointer"
                              >
                                + Cascade
                              </button>
                              <button
                                type="button"
                                onClick={() => confirmTouchstoneImport('noise-only')}
                                className="rounded-md border border-[var(--ml-border-strong)] bg-[var(--ml-bg-surface)] px-1.5 py-1 text-[9.5px] font-medium text-[var(--ml-text-primary)] hover:bg-[var(--ml-bg-subtle)] cursor-pointer"
                              >
                                Noise Only
                              </button>
                            </div>
                          </>
                        ) : (
                          <div className="grid grid-cols-2 gap-1">
                            <button
                              type="button"
                              onClick={() => confirmTouchstoneImport('replace-single')}
                              className="rounded-md bg-[var(--ml-accent)] px-2 py-1 text-[10px] font-semibold text-white hover:opacity-90 cursor-pointer"
                            >
                              Import Network
                            </button>
                            <button
                              type="button"
                              onClick={() => confirmTouchstoneImport('add-cascade')}
                              className="rounded-md border border-[var(--ml-border-strong)] bg-[var(--ml-bg-surface)] px-2 py-1 text-[10px] font-semibold text-[var(--ml-text-primary)] hover:bg-[var(--ml-bg-subtle)] cursor-pointer"
                            >
                              Add to Cascade
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* Export */}
            <div className="border-t border-[var(--ml-border-subtle)] pt-2 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold text-[var(--ml-text-secondary)]">
                  Export Current Dataset
                </span>
                <select
                  aria-label="Touchstone export version"
                  value={exportVersion}
                  onChange={(e) => setExportVersion(e.target.value as '1.0' | '2.0')}
                  className="ml-select !min-h-[20px] !py-0 !pl-1.5 !pr-4 !text-[9.5px] font-mono"
                >
                  <option value="2.0">v2.0 (.ts)</option>
                  <option value="1.0">v1.0 (.s2p)</option>
                </select>
              </div>
              <div className="grid grid-cols-3 gap-1">
                <select
                  aria-label="Touchstone export target dataset"
                  value={exportTarget}
                  onChange={(e) => setExportTarget(e.target.value)}
                  className="col-span-3 ml-select !min-h-[24px] w-full !py-0 !pl-1.5 !pr-5 !text-[10px]"
                >
                  <option value="active">
                    Active View ({activeDataset ? activeDataset.name : '—'})
                  </option>
                  {stageBuild.datasets.map((ds, i) => (
                    <option key={ds.id} value={ds.id}>
                      T{i + 1}: {ds.name} ({ds.referenceImpedanceOhm} Ω)
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Touchstone export data format"
                  value={exportFormat}
                  onChange={(e) => setExportFormat(e.target.value as TouchstoneDataFormat)}
                  className="ml-select !min-h-[24px] w-full !py-0 !pl-1.5 !pr-4 !text-[10px] font-mono"
                >
                  {TOUCHSTONE_FORMATS.map((fmt) => (
                    <option key={fmt} value={fmt}>
                      {fmt}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Touchstone export frequency unit"
                  value={exportUnit}
                  onChange={(e) => setExportUnit(e.target.value as TouchstoneFrequencyUnit)}
                  className="ml-select !min-h-[24px] w-full !py-0 !pl-1.5 !pr-4 !text-[10px] font-mono"
                >
                  {TOUCHSTONE_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!activeDataset}
                  onClick={handleTouchstoneExport}
                  className="inline-flex min-h-[24px] items-center justify-center gap-1 rounded border border-[var(--ml-border-strong)] bg-[var(--ml-bg-subtle)] px-1.5 text-[10px] font-semibold text-[var(--ml-text-primary)] hover:border-[var(--ml-accent)] hover:text-[var(--ml-accent-text)] disabled:opacity-40 cursor-pointer"
                >
                  <Download className="h-3 w-3" aria-hidden="true" />
                  <span>{exportVersion === '2.0' ? '.ts' : '.s2p'}</span>
                </button>
              </div>
              {exportVersion === '2.0' && noiseDataset && (
                <label className="flex items-center gap-1.5 text-[9.5px] text-[var(--ml-text-secondary)] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={exportIncludeNoise}
                    onChange={(e) => setExportIncludeNoise(e.target.checked)}
                    className="h-3 w-3 rounded border-[var(--ml-border-strong)]"
                  />
                  <span>
                    Include [Noise Data] ({noiseDataset.records.length} pts, Z₀={noiseDataset.referenceImpedanceOhm} Ω, exported as R<sub>n</sub>/Z<sub>0</sub>)
                  </span>
                </label>
              )}
              {exportStatus && (
                <p
                  role={exportStatus.kind === 'error' ? 'alert' : 'status'}
                  className={`text-[9.5px] leading-snug ${
                    exportStatus.kind === 'error'
                      ? 'text-rose-700 dark:text-rose-300'
                      : exportStatus.kind === 'warn'
                      ? 'text-amber-800 dark:text-amber-300'
                      : 'text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {exportStatus.message}
                </p>
              )}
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
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-[11px] font-semibold text-[var(--ml-text-primary)] truncate">
                          S-Parameters @ {formatFrequencyHz(selectedPt.frequencyHz)}
                        </span>
                        <span
                          className={`shrink-0 rounded px-1 py-px text-[8.5px] font-semibold ${sourceBadgeMeta(activeDataset.sourceKind).className}`}
                        >
                          {sourceBadgeMeta(activeDataset.sourceKind).label}
                        </span>
                      </div>
                      <span className="shrink-0 font-mono text-[10px] text-[var(--ml-text-muted)]">
                        Z₀ = {activeZ0Ohm} Ω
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
                      <div
                        className={`rounded px-1.5 py-0.5 font-medium ${
                          selectedStabilityPt?.classification === 'unconditionally-stable'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : selectedStabilityPt?.classification === 'potentially-unstable'
                            ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                            : selectedStabilityPt?.classification === 'potentially-conditionally-stable'
                            ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                            : 'bg-[var(--ml-bg-subtle)] text-[var(--ml-text-muted)]'
                        }`}
                      >
                        Stability:{' '}
                        {selectedStabilityPt
                          ? getStabilityClassificationLabel(selectedStabilityPt.classification)
                          : 'Unavailable'}
                      </div>
                    </div>

                    <div className="font-mono text-[9.5px] text-[var(--ml-text-muted)]">
                      λ<sub>min</sub>(I − S†S) = {selectedPt.diagnostics.minPassivityEigenvalue.toFixed(4)}
                    </div>
                  </div>
                </div>
              )}

              {/* RF Two-Port Stability Analysis Section */}
              {stabilityDataset && selectedStabilityPt && (() => {
                const badgeClass = (cls: StabilityClassification) => {
                  switch (cls) {
                    case 'unconditionally-stable':
                      return 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border border-emerald-500/30';
                    case 'potentially-conditionally-stable':
                      return 'bg-amber-500/15 text-amber-900 dark:text-amber-200 border border-amber-500/30';
                    case 'potentially-unstable':
                      return 'bg-rose-500/15 text-rose-800 dark:text-rose-200 border border-rose-500/30';
                    default:
                      return 'bg-[var(--ml-bg-subtle)] text-[var(--ml-text-muted)] border border-[var(--ml-border)]';
                  }
                };
                const term = selectedStabilityPt.terminationAnalysis;
                const sMag = complexMag(sourceGamma);
                const sDeg = complexPhaseDeg(sourceGamma);
                const lMag = complexMag(loadGamma);
                const lDeg = complexPhaseDeg(loadGamma);
                const fmtFactor = (v: number | null) =>
                  v === null || !Number.isFinite(v) ? '—' : v.toFixed(4);
                return (
                  <section
                    aria-label="RF Two-Port Stability Analysis"
                    className="rounded-xl border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] p-2.5 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-[11.5px] font-semibold text-[var(--ml-text-primary)]">
                          Stability Analysis (K–|Δ|, μ/μ′ &amp; Circles)
                        </h3>
                        <p className="text-[10px] text-[var(--ml-text-muted)]">
                          {activeDataset.name} · Z₀ = {activeZ0Ohm} Ω · f = {formatFrequencyHz(selectedStabilityPt.frequencyHz)} · Linear small-signal criterion
                        </p>
                      </div>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${badgeClass(selectedStabilityPt.classification)}`}
                      >
                        {getStabilityClassificationLabel(selectedStabilityPt.classification)}
                      </span>
                    </div>

                    {/* Overall sweep summary */}
                    <div className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/50 px-2.5 py-1.5 text-[10px] space-y-0.5">
                      <div className="font-medium text-[var(--ml-text-primary)]">
                        {stabilityDataset.summary.overallSummary}
                      </div>
                      <div className="flex flex-wrap gap-x-3 gap-y-0.5 font-mono text-[9.5px] text-[var(--ml-text-muted)]">
                        <span>
                          Unconditional: {formatFrequencyIntervalHint(stabilityDataset.summary.unconditionallyStableFrequenciesHz)}
                        </span>
                        <span>
                          Not unconditional: {formatFrequencyIntervalHint(stabilityDataset.summary.notUnconditionallyStableFrequenciesHz)}
                        </span>
                        {stabilityDataset.summary.invalidOrSingularFrequenciesHz.length > 0 && (
                          <span>
                            Singular/invalid: {formatFrequencyIntervalHint(stabilityDataset.summary.invalidOrSingularFrequenciesHz)}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Key stability factor cards at selected frequency */}
                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 font-mono text-[10px] tabular-nums">
                      <div className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/40 px-2 py-1.5">
                        <div className="text-[9.5px] text-[var(--ml-text-muted)]">Rollet K</div>
                        <div className="text-[12px] font-semibold text-[var(--ml-text-primary)]">
                          {fmtFactor(selectedStabilityPt.k)}
                        </div>
                        <div className="text-[9px] text-[var(--ml-text-muted)]">Req: &gt; 1 (with |Δ|&lt;1)</div>
                      </div>
                      <div className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/40 px-2 py-1.5">
                        <div className="text-[9.5px] text-[var(--ml-text-muted)]">Determinant |Δ|</div>
                        <div className="text-[12px] font-semibold text-[var(--ml-text-primary)]">
                          {fmtFactor(selectedStabilityPt.deltaMag)}
                        </div>
                        <div className="text-[9px] text-[var(--ml-text-muted)] truncate">
                          {selectedStabilityPt.delta ? formatComplex(selectedStabilityPt.delta, 2) : '—'}
                        </div>
                      </div>
                      <div className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/40 px-2 py-1.5">
                        <div className="text-[9.5px] text-[var(--ml-text-muted)]">μ (Load plane)</div>
                        <div className="text-[12px] font-semibold text-[var(--ml-text-primary)]">
                          {fmtFactor(selectedStabilityPt.mu)}
                        </div>
                        <div className="text-[9px] text-[var(--ml-text-muted)]">Req: &gt; 1</div>
                      </div>
                      <div className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/40 px-2 py-1.5">
                        <div className="text-[9.5px] text-[var(--ml-text-muted)]">μ′ (Source plane)</div>
                        <div className="text-[12px] font-semibold text-[var(--ml-text-primary)]">
                          {fmtFactor(selectedStabilityPt.muPrime)}
                        </div>
                        <div className="text-[9px] text-[var(--ml-text-muted)]">Req: &gt; 1</div>
                      </div>
                    </div>

                    {/* Interactive Γ_S / Γ_L stability circle + K/|Δ|/μ/μ′ sweep plot */}
                    <StabilityCircleChart
                      stability={stabilityDataset}
                      selectedIndex={safeIdx}
                      onSelectIndex={setSelectedIndex}
                      activePlane={stabilityPlane}
                      onChangePlane={setStabilityPlane}
                      sourceGamma={sourceGamma}
                      loadGamma={loadGamma}
                      onChangeSourceGamma={setSourceGamma}
                      onChangeLoadGamma={setLoadGamma}
                      spacing={sweep.spacing}
                    />

                    {/* Source & Load Termination Controls */}
                    <div className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/40 p-2 space-y-2 text-[10px]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[var(--ml-text-primary)]">
                          Source &amp; Load Terminations (Γ<sub>S</sub>, Γ<sub>L</sub>)
                        </span>
                        <div className="flex items-center gap-1.5">
                          <div className="inline-flex rounded border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] p-0.5 text-[9.5px]">
                            {(['complex', 'polar'] as const).map((m) => (
                              <button
                                key={m}
                                type="button"
                                aria-pressed={terminationEntryMode === m}
                                onClick={() => setTerminationEntryMode(m)}
                                className={`rounded px-1.5 py-0.5 font-semibold cursor-pointer ${
                                  terminationEntryMode === m
                                    ? 'bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]'
                                    : 'text-[var(--ml-text-muted)]'
                                }`}
                              >
                                {m === 'complex' ? 'Re + jIm' : '|Γ| ∠°'}
                              </button>
                            ))}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setSourceGamma(complex(0, 0));
                              setLoadGamma(complex(0, 0));
                            }}
                            className="rounded border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-1.5 py-0.5 text-[9.5px] font-medium text-[var(--ml-text-secondary)] hover:bg-[var(--ml-bg-subtle)] cursor-pointer"
                          >
                            Reset 50 Ω
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 font-mono tabular-nums">
                        {/* Γ_S input */}
                        <div className="space-y-1 rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-1.5">
                          <div className="flex justify-between text-[9.5px]">
                            <span className="font-semibold text-[var(--ml-text-primary)]">Source Γ<sub>S</sub></span>
                            <span className={sMag <= 1 + 1e-9 ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'}>
                              {sMag <= 1 + 1e-9 ? 'Passive' : 'Active (|Γ|>1)'}
                            </span>
                          </div>
                          {terminationEntryMode === 'complex' ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                step={0.05}
                                aria-label="Source reflection coefficient real part"
                                value={sourceGamma.re}
                                onChange={(e) => {
                                  const v = Number(e.target.value);
                                  if (Number.isFinite(v)) setSourceGamma(complex(v, sourceGamma.im));
                                }}
                                className="ml-input !min-h-[22px] w-full !px-1.5 !py-0 !text-[10px]"
                              />
                              <span>+j</span>
                              <input
                                type="number"
                                step={0.05}
                                aria-label="Source reflection coefficient imaginary part"
                                value={sourceGamma.im}
                                onChange={(e) => {
                                  const v = Number(e.target.value);
                                  if (Number.isFinite(v)) setSourceGamma(complex(sourceGamma.re, v));
                                }}
                                className="ml-input !min-h-[22px] w-full !px-1.5 !py-0 !text-[10px]"
                              />
                            </div>
                          ) : (
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                min={0}
                                step={0.05}
                                aria-label="Source reflection coefficient magnitude"
                                value={Number(sMag.toFixed(4))}
                                onChange={(e) => {
                                  const mag = Number(e.target.value);
                                  if (Number.isFinite(mag) && mag >= 0) {
                                    setSourceGamma(complexFromPolar(mag, (sDeg * Math.PI) / 180));
                                  }
                                }}
                                className="ml-input !min-h-[22px] w-full !px-1.5 !py-0 !text-[10px]"
                              />
                              <span>∠</span>
                              <input
                                type="number"
                                step={5}
                                aria-label="Source reflection coefficient phase degrees"
                                value={Number(sDeg.toFixed(1))}
                                onChange={(e) => {
                                  const deg = Number(e.target.value);
                                  if (Number.isFinite(deg)) {
                                    setSourceGamma(complexFromPolar(sMag, (deg * Math.PI) / 180));
                                  }
                                }}
                                className="ml-input !min-h-[22px] w-full !px-1.5 !py-0 !text-[10px]"
                              />
                            </div>
                          )}
                        </div>

                        {/* Γ_L input */}
                        <div className="space-y-1 rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-1.5">
                          <div className="flex justify-between text-[9.5px]">
                            <span className="font-semibold text-[var(--ml-text-primary)]">Load Γ<sub>L</sub></span>
                            <span className={lMag <= 1 + 1e-9 ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'}>
                              {lMag <= 1 + 1e-9 ? 'Passive' : 'Active (|Γ|>1)'}
                            </span>
                          </div>
                          {terminationEntryMode === 'complex' ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                step={0.05}
                                aria-label="Load reflection coefficient real part"
                                value={loadGamma.re}
                                onChange={(e) => {
                                  const v = Number(e.target.value);
                                  if (Number.isFinite(v)) setLoadGamma(complex(v, loadGamma.im));
                                }}
                                className="ml-input !min-h-[22px] w-full !px-1.5 !py-0 !text-[10px]"
                              />
                              <span>+j</span>
                              <input
                                type="number"
                                step={0.05}
                                aria-label="Load reflection coefficient imaginary part"
                                value={loadGamma.im}
                                onChange={(e) => {
                                  const v = Number(e.target.value);
                                  if (Number.isFinite(v)) setLoadGamma(complex(loadGamma.re, v));
                                }}
                                className="ml-input !min-h-[22px] w-full !px-1.5 !py-0 !text-[10px]"
                              />
                            </div>
                          ) : (
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                min={0}
                                step={0.05}
                                aria-label="Load reflection coefficient magnitude"
                                value={Number(lMag.toFixed(4))}
                                onChange={(e) => {
                                  const mag = Number(e.target.value);
                                  if (Number.isFinite(mag) && mag >= 0) {
                                    setLoadGamma(complexFromPolar(mag, (lDeg * Math.PI) / 180));
                                  }
                                }}
                                className="ml-input !min-h-[22px] w-full !px-1.5 !py-0 !text-[10px]"
                              />
                              <span>∠</span>
                              <input
                                type="number"
                                step={5}
                                aria-label="Load reflection coefficient phase degrees"
                                value={Number(lDeg.toFixed(1))}
                                onChange={(e) => {
                                  const deg = Number(e.target.value);
                                  if (Number.isFinite(deg)) {
                                    setLoadGamma(complexFromPolar(lMag, (deg * Math.PI) / 180));
                                  }
                                }}
                                className="ml-input !min-h-[22px] w-full !px-1.5 !py-0 !text-[10px]"
                              />
                            </div>
                          )}
                        </div>
                      </div>

                      {term && (
                        <div className="space-y-1 pt-0.5">
                          <div className="grid grid-cols-3 gap-1.5 font-mono text-[9.5px] tabular-nums">
                            <div className="rounded bg-[var(--ml-bg-surface)] px-1.5 py-1">
                              <span className="text-[var(--ml-text-muted)]">|Γ<sub>in</sub>| </span>
                              <span className={term.isInputStable === false ? 'font-semibold text-rose-700 dark:text-rose-300' : 'font-semibold text-[var(--ml-text-primary)]'}>
                                {term.gammaInMag !== null ? term.gammaInMag.toFixed(4) : 'singular'}
                              </span>
                            </div>
                            <div className="rounded bg-[var(--ml-bg-surface)] px-1.5 py-1">
                              <span className="text-[var(--ml-text-muted)]">|Γ<sub>out</sub>| </span>
                              <span className={term.isOutputStable === false ? 'font-semibold text-rose-700 dark:text-rose-300' : 'font-semibold text-[var(--ml-text-primary)]'}>
                                {term.gammaOutMag !== null ? term.gammaOutMag.toFixed(4) : 'singular'}
                              </span>
                            </div>
                            <div className="rounded bg-[var(--ml-bg-surface)] px-1.5 py-1">
                              <span className="text-[var(--ml-text-muted)]">Margin </span>
                              <span className={term.stabilityMargin !== null && term.stabilityMargin < 0 ? 'font-semibold text-rose-700 dark:text-rose-300' : 'font-semibold text-[var(--ml-text-primary)]'}>
                                {term.stabilityMargin !== null ? term.stabilityMargin.toFixed(4) : '—'}
                              </span>
                            </div>
                          </div>
                          <p className="text-[9.5px] leading-snug text-[var(--ml-text-body)]">
                            {term.summary}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Stability diagnostics */}
                    {(selectedStabilityPt.diagnostics.length > 0 || (term && term.diagnostics.length > 0)) && (
                      <div className="space-y-0.5 rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1.5 text-[9.5px] text-amber-900 dark:text-amber-200">
                        {[...selectedStabilityPt.diagnostics, ...(term?.diagnostics ?? [])].map((d, i) => (
                          <p key={i} className="leading-snug">
                            <strong className="uppercase">{d.severity}:</strong> {d.message}
                          </p>
                        ))}
                      </div>
                    )}

                    {/* Collapsible educational stability notes */}
                    <details className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/40 px-2.5 py-1.5 text-[10px] text-[var(--ml-text-secondary)]">
                      <summary className="cursor-pointer font-semibold text-[var(--ml-text-primary)]">
                        Guide: Interpreting K, |Δ|, μ, μ′ &amp; Stability Circles
                      </summary>
                      <div className="mt-1.5 space-y-1 leading-snug">
                        {STABILITY_EDUCATIONAL_NOTES.map((item) => (
                          <p key={item.term}>
                            <strong className="text-[var(--ml-text-primary)]">{item.term}</strong>{' '}
                            <code className="font-mono text-[9.5px]">({item.formula})</code>: {item.explanation}
                          </p>
                        ))}
                      </div>
                    </details>
                  </section>
                );
              })()}

              {/* RF Gain Circles & Simultaneous Conjugate Matching Section */}
              {gainDataset && selectedGainPt && (() => {
                const ev = selectedGainPt.evaluation;
                const scm = selectedGainPt.scm;
                const fmtDbVal = (db: number | null) =>
                  db === null || !Number.isFinite(db) ? '—' : `${db.toFixed(2)} dB`;
                const addTarget = () => {
                  const val = Number(newGainTargetInput);
                  if (!Number.isFinite(val)) return;
                  if (gainTargetsDb.some((g) => Math.abs(g - val) < 1e-6)) return;
                  setGainTargetsDb((prev) => [...prev, Number(val.toFixed(2))].sort((a, b) => b - a));
                };
                const removeTarget = (target: number) => {
                  setGainTargetsDb((prev) => prev.filter((g) => g !== target));
                };
                const recommended = scm.solutions.find((s) => s.id === scm.recommendedSolutionId) ?? null;

                return (
                  <section
                    aria-label="RF Gain Circles and Simultaneous Conjugate Matching"
                    className="rounded-xl border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] p-2.5 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-[11.5px] font-semibold text-[var(--ml-text-primary)]">
                          Gain &amp; Matching (G<sub>P</sub>, G<sub>A</sub>, G<sub>T</sub>, MAG/MSG &amp; SCM)
                        </h3>
                        <p className="text-[10px] text-[var(--ml-text-muted)]">
                          {activeDataset.name} · Z₀ = {activeZ0Ohm} Ω · f = {formatFrequencyHz(selectedGainPt.frequencyHz)} · Reuses Γ<sub>S</sub> / Γ<sub>L</sub> from Stability section
                        </p>
                      </div>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                          scm.status === 'feasible-solution'
                            ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border border-emerald-500/30'
                            : 'bg-amber-500/15 text-amber-900 dark:text-amber-200 border border-amber-500/30'
                        }`}
                      >
                        {scm.status === 'feasible-solution' ? 'SCM Feasible' : 'No Passive SCM'}
                      </span>
                    </div>

                    {/* Power gain cards */}
                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5 font-mono text-[10px] tabular-nums">
                      <div className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/40 px-2 py-1.5">
                        <div className="text-[9.5px] text-[var(--ml-text-muted)]">G<sub>T</sub> (Transducer)</div>
                        <div className="text-[11.5px] font-semibold text-[var(--ml-text-primary)]">
                          {fmtDbVal(ev.transducerGain.db)}
                        </div>
                        <div className="text-[8.5px] text-[var(--ml-text-muted)]">{ev.transducerGain.status}</div>
                      </div>
                      <div className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/40 px-2 py-1.5">
                        <div className="text-[9.5px] text-[var(--ml-text-muted)]">G<sub>A</sub> (Available)</div>
                        <div className="text-[11.5px] font-semibold text-[var(--ml-text-primary)]">
                          {fmtDbVal(ev.availableGain.db)}
                        </div>
                        <div className="text-[8.5px] text-[var(--ml-text-muted)]">{ev.availableGain.status}</div>
                      </div>
                      <div className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/40 px-2 py-1.5">
                        <div className="text-[9.5px] text-[var(--ml-text-muted)]">G<sub>P</sub> (Operating)</div>
                        <div className="text-[11.5px] font-semibold text-[var(--ml-text-primary)]">
                          {fmtDbVal(ev.operatingGain.db)}
                        </div>
                        <div className="text-[8.5px] text-[var(--ml-text-muted)]">{ev.operatingGain.status}</div>
                      </div>
                      <div className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/40 px-2 py-1.5">
                        <div className="text-[9.5px] text-[var(--ml-text-muted)]">MAG</div>
                        <div className="text-[11.5px] font-semibold text-[var(--ml-text-primary)]">
                          {fmtDbVal(ev.mag.db)}
                        </div>
                        <div className="text-[8.5px] text-[var(--ml-text-muted)]">
                          {ev.mag.status === 'valid' ? 'Uncond. valid' : 'Uncond. req.'}
                        </div>
                      </div>
                      <div className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/40 px-2 py-1.5 col-span-2 sm:col-span-1">
                        <div className="text-[9.5px] text-[var(--ml-text-muted)]">MSG (|S21/S12|)</div>
                        <div className="text-[11.5px] font-semibold text-[var(--ml-text-primary)]">
                          {fmtDbVal(ev.msg.db)}
                        </div>
                        <div className="text-[8.5px] text-[var(--ml-text-muted)]">{ev.msg.status}</div>
                      </div>
                    </div>

                    {/* Contour target add/remove chips */}
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/40 px-2 py-1.5 text-[10px]">
                      <div className="flex flex-wrap items-center gap-1">
                        <span className="font-medium text-[var(--ml-text-muted)] mr-1">Contours (dB):</span>
                        {gainTargetsDb.map((dbVal) => (
                          <span
                            key={dbVal}
                            className="inline-flex items-center gap-1 rounded border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-1.5 py-0.5 font-mono text-[9.5px]"
                          >
                            {dbVal.toFixed(1)}
                            <button
                              type="button"
                              aria-label={`Remove ${dbVal} dB gain contour`}
                              onClick={() => removeTarget(dbVal)}
                              className="text-[var(--ml-text-muted)] hover:text-rose-600 cursor-pointer"
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          step={0.5}
                          aria-label="New gain contour target in dB"
                          value={newGainTargetInput}
                          onChange={(e) => setNewGainTargetInput(e.target.value)}
                          className="ml-input !min-h-[22px] !w-[58px] !px-1.5 !py-0 !text-[10px] font-mono"
                        />
                        <button
                          type="button"
                          onClick={addTarget}
                          className="rounded border border-[var(--ml-border-strong)] bg-[var(--ml-bg-surface)] px-1.5 py-0.5 text-[9.5px] font-semibold text-[var(--ml-text-primary)] hover:border-[var(--ml-accent)] cursor-pointer"
                        >
                          + Contour
                        </button>
                      </div>
                    </div>

                    {/* Interactive Gain Circle + Frequency-Dependent Gain Plot */}
                    <GainCircleChart
                      gainDataset={gainDataset}
                      selectedIndex={safeIdx}
                      onSelectIndex={setSelectedIndex}
                      circleKind={gainCircleKind}
                      onChangeCircleKind={setGainCircleKind}
                      circles={activeGainCircles}
                      scm={scm}
                      sourceGamma={sourceGamma}
                      loadGamma={loadGamma}
                      onChangeSourceGamma={setSourceGamma}
                      onChangeLoadGamma={setLoadGamma}
                      spacing={sweep.spacing}
                    />

                    {/* Simultaneous Conjugate Matching (SCM) Results */}
                    <div className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/40 p-2 space-y-1.5 text-[10px]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[var(--ml-text-primary)]">
                          Simultaneous Conjugate Match (SCM) — Coupled Solution
                        </span>
                        {recommended && (
                          <button
                            type="button"
                            onClick={() => {
                              setSourceGamma(recommended.gammaS);
                              setLoadGamma(recommended.gammaL);
                            }}
                            className="rounded bg-[var(--ml-accent)] px-2 py-0.5 text-[9.5px] font-semibold text-white hover:opacity-90 cursor-pointer"
                          >
                            Apply Feasible SCM
                          </button>
                        )}
                      </div>
                      <p className="text-[9.5px] text-[var(--ml-text-body)] leading-snug">{scm.summary}</p>
                      {scm.solutions.length > 0 && (
                        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 font-mono text-[9.5px] tabular-nums">
                          {scm.solutions.map((sol) => (
                            <div
                              key={sol.id}
                              className={`rounded border px-2 py-1.5 space-y-0.5 ${
                                sol.isFeasible
                                  ? 'border-emerald-500/35 bg-emerald-500/5'
                                  : 'border-amber-500/35 bg-amber-500/5'
                              }`}
                            >
                              <div className="flex items-center justify-between font-sans font-semibold text-[10px]">
                                <span className="text-[var(--ml-text-primary)]">{sol.label}</span>
                                <span className={sol.isFeasible ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-800 dark:text-amber-300'}>
                                  {sol.isFeasible ? 'Passive & Stable' : 'Infeasible'}
                                </span>
                              </div>
                              <div>Γ<sub>MS</sub> = {sol.gammaSMag.toFixed(4)} ∠{sol.gammaSPhaseDeg.toFixed(1)}° ({sol.isGammaSPassive ? 'passive' : 'active'})</div>
                              <div>Γ<sub>ML</sub> = {sol.gammaLMag.toFixed(4)} ∠{sol.gammaLPhaseDeg.toFixed(1)}° ({sol.isGammaLPassive ? 'passive' : 'active'})</div>
                              <div>G<sub>T</sub>={fmtDbVal(sol.transducerGain.db)} · G<sub>A</sub>={fmtDbVal(sol.availableGain.db)} · G<sub>P</sub>={fmtDbVal(sol.operatingGain.db)}</div>
                              <div className="text-[9px] text-[var(--ml-text-muted)]">
                                Residuals: |Γ<sub>S</sub>−Γ<sub>in</sub>*|={sol.sourceResidual?.toExponential(1) ?? '—'}, |Γ<sub>L</sub>−Γ<sub>out</sub>*|={sol.loadResidual?.toExponential(1) ?? '—'}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Educational Gain & Matching Notes */}
                    <details className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/40 px-2.5 py-1.5 text-[10px] text-[var(--ml-text-secondary)]">
                      <summary className="cursor-pointer font-semibold text-[var(--ml-text-primary)]">
                        Guide: Power Gains, MAG vs. MSG &amp; Simultaneous Conjugate Matching
                      </summary>
                      <div className="mt-1.5 space-y-1 leading-snug">
                        {GAIN_EDUCATIONAL_NOTES.map((item) => (
                          <p key={item.title}>
                            <strong className="text-[var(--ml-text-primary)]">{item.title}</strong>{' '}
                            <code className="font-mono text-[9.5px]">({item.formula})</code>: {item.detail}
                          </p>
                        ))}
                        <p className="text-[9.5px] text-[var(--ml-text-muted)]">
                          Note: Noise-figure circles require explicit noise parameters (F<sub>min</sub>, Γ<sub>opt</sub>, R<sub>n</sub>) and are not fabricated from plain S-parameters.
                        </p>
                      </div>
                    </details>
                  </section>
                );
              })()}

              {learningMode === 'beginner' ? (
                <details className="rounded-xl border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)]/40 p-2.5">
                  <summary className="cursor-pointer select-none text-[11px] font-semibold text-[var(--ml-text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ml-accent)]">
                    Advanced RF analysis tools (Noise, Matching, Multiport, De-embedding, SOLT Calibration, Uncertainty)
                  </summary>
                  <div className="mt-2.5 space-y-2.5">
                    <NoiseAnalysisSection
                      activeDataset={activeDataset}
                      referenceImpedanceOhm={activeZ0Ohm}
                      selectedFrequencyHz={activeDataset.points[safeIdx]?.frequencyHz ?? null}
                      spacing={sweep.spacing}
                      sourceGamma={sourceGamma}
                      loadGamma={loadGamma}
                      onChangeSourceGamma={setSourceGamma}
                      noiseDataset={noiseDataset}
                      onChangeNoiseDataset={setNoiseDataset}
                      noiseSelectedIdx={noiseSelectedIdx}
                      onChangeNoiseSelectedIdx={setNoiseSelectedIdx}
                      targetNfValuesDb={noiseTargetsDb}
                      onChangeTargetNfValuesDb={setNoiseTargetsDb}
                      noiseReportData={noiseReportData}
                    />
                    <CascadedNoiseAnalysisSection
                      availableSParamDatasets={availableCascadeSParamDatasets}
                      sharedNoiseDataset={noiseDataset}
                      referenceImpedanceOhm={activeZ0Ohm}
                      sourceGamma={sourceGamma}
                      loadGamma={loadGamma}
                      onChangeSourceGamma={setSourceGamma}
                      onChangeLoadGamma={setLoadGamma}
                      stageDrafts={cascadeNoiseDrafts}
                      onChangeStageDrafts={setCascadeNoiseDrafts}
                      selectedFreqIndex={cascadeNoiseSelectedIdx}
                      onChangeSelectedFreqIndex={setCascadeNoiseSelectedIdx}
                      resolvedStages={resolvedCascadeNoiseStages}
                      analysisResult={cascadeNoiseResult}
                    />
                    <MatchingSynthesisSection
                      activeDataset={activeDataset}
                      referenceImpedanceOhm={activeZ0Ohm}
                      selectedFrequencyHz={activeDataset.points[safeIdx]?.frequencyHz ?? null}
                      spacing={sweep.spacing}
                      sourceGamma={sourceGamma}
                      loadGamma={loadGamma}
                      noiseDataset={noiseDataset}
                      onReportChange={setMatchingReportData}
                    />
                    <MultiportAnalysisSection />
                    <DeembeddingAnalysisSection />
                    <SoltCalibrationSection />
                    <UncertaintyAnalysisSection
                      activeDataset={activeDataset}
                      selectedFrequencyIndex={safeIdx}
                      referenceImpedanceOhm={activeZ0Ohm}
                    />
                  </div>
                </details>
              ) : (
                <>
                  {/* Dedicated RF Noise Analysis & Constant-NF Circles Section */}
                  <NoiseAnalysisSection
                    activeDataset={activeDataset}
                    referenceImpedanceOhm={activeZ0Ohm}
                    selectedFrequencyHz={activeDataset.points[safeIdx]?.frequencyHz ?? null}
                    spacing={sweep.spacing}
                    sourceGamma={sourceGamma}
                    loadGamma={loadGamma}
                    onChangeSourceGamma={setSourceGamma}
                    noiseDataset={noiseDataset}
                    onChangeNoiseDataset={setNoiseDataset}
                    noiseSelectedIdx={noiseSelectedIdx}
                    onChangeNoiseSelectedIdx={setNoiseSelectedIdx}
                    targetNfValuesDb={noiseTargetsDb}
                    onChangeTargetNfValuesDb={setNoiseTargetsDb}
                    noiseReportData={noiseReportData}
                  />

                  {/* Dedicated Mismatch-Aware Cascaded RF Noise-Wave Analysis Section */}
                  <CascadedNoiseAnalysisSection
                    availableSParamDatasets={availableCascadeSParamDatasets}
                    sharedNoiseDataset={noiseDataset}
                    referenceImpedanceOhm={activeZ0Ohm}
                    sourceGamma={sourceGamma}
                    loadGamma={loadGamma}
                    onChangeSourceGamma={setSourceGamma}
                    onChangeLoadGamma={setLoadGamma}
                    stageDrafts={cascadeNoiseDrafts}
                    onChangeStageDrafts={setCascadeNoiseDrafts}
                    selectedFreqIndex={cascadeNoiseSelectedIdx}
                    onChangeSelectedFreqIndex={setCascadeNoiseSelectedIdx}
                    resolvedStages={resolvedCascadeNoiseStages}
                    analysisResult={cascadeNoiseResult}
                  />

                  {/* Dedicated Automated RF Impedance-Matching Network Synthesis Section */}
                  <MatchingSynthesisSection
                    activeDataset={activeDataset}
                    referenceImpedanceOhm={activeZ0Ohm}
                    selectedFrequencyHz={activeDataset.points[safeIdx]?.frequencyHz ?? null}
                    spacing={sweep.spacing}
                    sourceGamma={sourceGamma}
                    loadGamma={loadGamma}
                    noiseDataset={noiseDataset}
                    onReportChange={setMatchingReportData}
                  />

                  {/* Dedicated Multiport S-Parameter Analysis & Network Interconnection Section */}
                  <MultiportAnalysisSection />

                  {/* Dedicated RF Fixture De-Embedding & Reference-Plane Analysis Section */}
                  <DeembeddingAnalysisSection />

                  {/* Dedicated Two-Port SOLT Calibration & Error Correction Section */}
                  <SoltCalibrationSection />

                  {/* Dedicated RF Measurement Uncertainty Quantification & Error Propagation Section */}
                  <UncertaintyAnalysisSection
                    activeDataset={activeDataset}
                    selectedFrequencyIndex={safeIdx}
                    referenceImpedanceOhm={activeZ0Ohm}
                  />
                </>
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

              {/* Collapsible Touchstone v1 .s2p educational guide */}
              <details className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/40 px-2.5 py-1.5 text-[10px] text-[var(--ml-text-secondary)]">
                <summary className="cursor-pointer font-semibold text-[var(--ml-text-primary)]">
                  Guide: Touchstone (.s2p) Format, Units &amp; Cascading Compatibility
                </summary>
                <div className="mt-1.5 space-y-1 leading-snug">
                  <p>
                    <strong className="text-[var(--ml-text-primary)]">What .s2p stores:</strong>{' '}
                    Standard Touchstone v1 text files record measured or simulated two-port S-parameters across frequency, prefixed by an option line <code className="font-mono"># &lt;Hz|kHz|MHz|GHz&gt; S &lt;RI|MA|DB&gt; R &lt;Ω&gt;</code> and optional <code className="font-mono">!</code> comments.
                  </p>
                  <p>
                    <strong className="text-[var(--ml-text-primary)]">Port ordering:</strong>{' '}
                    Every two-port frequency record MUST follow the exact Touchstone v1 sequence <code className="font-mono">frequency S11 S21 S12 S22</code> (note that <strong>S21 comes before S12</strong>).
                  </p>
                  <p>
                    <strong className="text-[var(--ml-text-primary)]">Data formats:</strong>{' '}
                    <strong>RI</strong> = Real + Imaginary; <strong>MA</strong> = linear Magnitude + Angle (°); <strong>DB</strong> = 20·log₁₀(|S|) in dB + Angle (°). All are converted internally to complex Cartesian form.
                  </p>
                  <p>
                    <strong className="text-[var(--ml-text-primary)]">Reference impedance (R) &amp; cascading:</strong>{' '}
                    S-parameters depend directly on port reference impedance Z₀ = R. MogedLab never assumes 50 Ω silently and never interpolates mismatched frequency grids when cascading via ABCD multiplication—both stages must share equal positive real Z₀ and identical frequencies.
                  </p>
                </div>
              </details>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
