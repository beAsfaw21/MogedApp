import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Download,
  Info,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  ComplexNumber,
  FrequencySweepSpacing,
} from '../../types/virtualLabComplexImpedance';
import type { TwoPortDataset } from '../../types/virtualLabSParameters';
import type {
  NoiseParameterDataset,
  NoiseParameterDiagnostic,
  NoiseParameterRecord,
  NoiseParameterReportData,
} from '../../types/virtualLabNoiseParameters';
import {
  complex,
  complexFromPolar,
  complexMag,
  complexPhaseDeg,
  formatComplex,
  formatFrequencyHz,
} from '../../features/virtual-lab/complexImpedance';
import {
  NOISE_CSV_FORMAT_DOC,
  analyzeNoiseParameterDataset,
  buildNoiseParameterDataset,
  compareNoiseAndGainMatching,
  exportNoiseParametersCsv,
  findAlignedSParameterPoint,
  parseNoiseParametersCsv,
  validateAndBuildNoiseRecord,
} from '../../features/virtual-lab/noiseParameters';
import {
  analyzeTwoPortStabilityPoint,
  getStabilityClassificationLabel,
} from '../../features/virtual-lab/stabilityAnalysis';
import { NoiseCircleChart } from './NoiseCircleChart';

const FREQ_UNITS = [
  { label: 'Hz', scale: 1 },
  { label: 'kHz', scale: 1e3 },
  { label: 'MHz', scale: 1e6 },
  { label: 'GHz', scale: 1e9 },
] as const;

interface NoiseAnalysisSectionProps {
  activeDataset: TwoPortDataset | null;
  referenceImpedanceOhm: number;
  selectedFrequencyHz: number | null;
  spacing: FrequencySweepSpacing;
  sourceGamma: ComplexNumber;
  loadGamma: ComplexNumber;
  onChangeSourceGamma: (gamma: ComplexNumber) => void;
  noiseDataset: NoiseParameterDataset | null;
  onChangeNoiseDataset: (dataset: NoiseParameterDataset | null) => void;
  noiseSelectedIdx: number;
  onChangeNoiseSelectedIdx: (idx: number) => void;
  targetNfValuesDb: number[];
  onChangeTargetNfValuesDb: (targets: number[]) => void;
  noiseReportData: NoiseParameterReportData | null;
}

function fmtDb(v: number | null | undefined, digits = 2): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  return `${v.toFixed(digits)} dB`;
}

export function NoiseAnalysisSection({
  activeDataset,
  referenceImpedanceOhm,
  selectedFrequencyHz,
  spacing,
  sourceGamma,
  loadGamma,
  onChangeSourceGamma,
  noiseDataset,
  onChangeNoiseDataset,
  noiseSelectedIdx,
  onChangeNoiseSelectedIdx,
  targetNfValuesDb,
  onChangeTargetNfValuesDb,
}: NoiseAnalysisSectionProps) {
  const csvFileRef = useRef<HTMLInputElement | null>(null);

  // Manual entry form state (empty / user-driven — never fabricated from S-parameters)
  const [freqVal, setFreqVal] = useState(() =>
    selectedFrequencyHz && selectedFrequencyHz > 0 ? String(selectedFrequencyHz / 1e6) : '1000'
  );
  const [freqUnitScale, setFreqUnitScale] = useState<number>(1e6);
  const [fMinMode, setFMinMode] = useState<'db' | 'linear'>('db');
  const [fMinInput, setFMinInput] = useState('1.0');
  const [gammaOptMode, setGammaOptMode] = useState<'polar' | 'cartesian'>('polar');
  const [gammaOptA, setGammaOptA] = useState('0.45');
  const [gammaOptB, setGammaOptB] = useState('60');
  const [rnInput, setRnInput] = useState('15');
  const [z0Input, setZ0Input] = useState(String(referenceImpedanceOhm || 50));

  const [formDiagnostics, setFormDiagnostics] = useState<NoiseParameterDiagnostic[]>([]);
  const [csvFeedback, setCsvFeedback] = useState<{
    kind: 'ok' | 'error';
    message: string;
    diagnostics: readonly NoiseParameterDiagnostic[];
  } | null>(null);
  const [newTargetInput, setNewTargetInput] = useState('2.0');
  const [selectedTargetNfDb, setSelectedTargetNfDb] = useState<number | null>(null);
  const [sourceEntryMode, setSourceEntryMode] = useState<'cartesian' | 'polar'>('polar');

  const analysis = useMemo(() => {
    if (!noiseDataset || noiseDataset.records.length === 0) return null;
    return analyzeNoiseParameterDataset({
      dataset: noiseDataset,
      gammaS: sourceGamma,
      targetNfValuesDb,
    });
  }, [noiseDataset, sourceGamma, targetNfValuesDb]);

  const safeIdx = analysis
    ? Math.max(0, Math.min(noiseSelectedIdx, analysis.points.length - 1))
    : 0;
  const activePt = analysis?.points[safeIdx] ?? null;

  const alignment = useMemo(() => {
    if (!activePt || !noiseDataset) return null;
    return findAlignedSParameterPoint(
      activeDataset,
      activePt.frequencyHz,
      noiseDataset.referenceImpedanceOhm
    );
  }, [activeDataset, activePt, noiseDataset]);

  const networkStability = useMemo(() => {
    if (!activePt || !alignment?.sParams) return null;
    return analyzeTwoPortStabilityPoint(activePt.frequencyHz, alignment.sParams);
  }, [activePt, alignment]);

  const comparison = useMemo(() => {
    if (!activePt) return null;
    return compareNoiseAndGainMatching({
      record: activePt.record,
      sParams: alignment?.sParams ?? null,
      alignmentNote: alignment?.note ?? 'No S-parameter dataset available.',
      selectedGammaS: sourceGamma,
      selectedGammaL: loadGamma,
    });
  }, [activePt, alignment, loadGamma, sourceGamma]);

  const handleAddRecord = () => {
    const built = validateAndBuildNoiseRecord({
      frequencyHz: Number(freqVal) * freqUnitScale,
      fMinMode,
      fMinValue: Number(fMinInput),
      gammaOptMode,
      gammaOptA: Number(gammaOptA),
      gammaOptB: Number(gammaOptB),
      rnOhm: Number(rnInput),
      referenceImpedanceOhm: Number(z0Input),
    });

    if (!built.ok) {
      setFormDiagnostics(built.diagnostics);
      return;
    }

    setFormDiagnostics(built.warnings);
    const existing = noiseDataset?.sourceKind === 'manual' ? [...noiseDataset.records] : [];
    const filtered = existing.filter(
      (r) => Math.abs(r.frequencyHz - built.record.frequencyHz) > 1e-3
    );
    filtered.push(built.record);
    filtered.sort((a, b) => a.frequencyHz - b.frequencyHz);

    const nextDs = buildNoiseParameterDataset({
      id: noiseDataset?.sourceKind === 'manual' ? noiseDataset.id : `noise-manual-${Date.now()}`,
      name: noiseDataset?.sourceKind === 'manual' ? noiseDataset.name : 'Manual Noise Parameters',
      sourceKind: 'manual',
      records: filtered,
      extraDiagnostics: built.warnings,
    });
    if (!nextDs.isValid) {
      setFormDiagnostics([...nextDs.diagnostics]);
      return;
    }
    onChangeNoiseDataset(nextDs);
    const newIdx = nextDs.records.findIndex(
      (r) => Math.abs(r.frequencyHz - built.record.frequencyHz) <= 1e-3
    );
    if (newIdx >= 0) onChangeNoiseSelectedIdx(newIdx);
    setCsvFeedback(null);
  };

  const handleRemoveRecord = (freqHz: number) => {
    if (!noiseDataset) return;
    const remaining = noiseDataset.records.filter(
      (r) => Math.abs(r.frequencyHz - freqHz) > 1e-3
    );
    if (remaining.length === 0) {
      onChangeNoiseDataset(null);
      onChangeNoiseSelectedIdx(0);
      return;
    }
    const nextDs = buildNoiseParameterDataset({
      id: noiseDataset.id,
      name: noiseDataset.name,
      sourceKind: noiseDataset.sourceKind,
      records: remaining,
    });
    onChangeNoiseDataset(nextDs);
    onChangeNoiseSelectedIdx(Math.min(safeIdx, Math.max(0, remaining.length - 1)));
  };

  const handleImportCsvFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const result = parseNoiseParametersCsv(text, file.name, file.size);
    if (!result.ok || !result.dataset) {
      setCsvFeedback({
        kind: 'error',
        message: `Import failed for "${file.name}". Fix the errors below and retry.`,
        diagnostics: result.diagnostics,
      });
    } else {
      onChangeNoiseDataset(result.dataset);
      onChangeNoiseSelectedIdx(0);
      setCsvFeedback({
        kind: 'ok',
        message: `Imported ${result.dataset.records.length} record(s) from "${file.name}" (Z₀ = ${result.dataset.referenceImpedanceOhm} Ω).`,
        diagnostics: result.diagnostics,
      });
    }
    e.target.value = '';
  };

  const handleExportCsv = () => {
    if (!noiseDataset) return;
    const content = exportNoiseParametersCsv(noiseDataset);
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${noiseDataset.name.replace(/[^a-z0-9_-]+/gi, '_')}_noise_params.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleAddTargetContour = () => {
    const val = Number(newTargetInput);
    if (!Number.isFinite(val) || val < 0) return;
    const rounded = Number(val.toFixed(2));
    if (targetNfValuesDb.some((t) => Math.abs(t - rounded) < 1e-6)) return;
    const next = [...targetNfValuesDb, rounded].sort((a, b) => a - b);
    onChangeTargetNfValuesDb(next);
    setSelectedTargetNfDb(rounded);
  };

  const handleRemoveTargetContour = (val: number) => {
    onChangeTargetNfValuesDb(targetNfValuesDb.filter((t) => Math.abs(t - val) > 1e-6));
    if (selectedTargetNfDb !== null && Math.abs(selectedTargetNfDb - val) < 1e-6) {
      setSelectedTargetNfDb(null);
    }
  };

  const gSMag = complexMag(sourceGamma);
  const gSPhase = complexPhaseDeg(sourceGamma);
  const isSourcePassive = gSMag <= 1 + 1e-9;

  return (
    <section
      className="rounded-xl border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] p-2.5 space-y-2.5"
      data-testid="rf-noise-analysis-section"
    >
      {/* Header & Provenance */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <h3 className="text-[11.5px] font-semibold text-[var(--ml-text-primary)]">
            RF Noise Analysis &amp; Constant-NF Circles
          </h3>
          {noiseDataset ? (
            <span
              className={`rounded-full px-1.5 py-0.5 text-[9.5px] font-semibold ${
                noiseDataset.sourceKind === 'imported-csv'
                  ? 'bg-sky-500/15 text-sky-800 dark:text-sky-200 border border-sky-500/30'
                  : 'bg-violet-500/15 text-violet-800 dark:text-violet-200 border border-violet-500/30'
              }`}
            >
              {noiseDataset.sourceKind === 'imported-csv' ? 'Imported CSV' : 'Manual Entry'}
            </span>
          ) : (
            <span className="rounded-full border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] px-1.5 py-0.5 text-[9.5px] font-medium text-[var(--ml-text-muted)]">
              No noise data loaded
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <input
            ref={csvFileRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={handleImportCsvFile}
          />
          <button
            type="button"
            onClick={() => csvFileRef.current?.click()}
            className="inline-flex items-center gap-1 rounded border border-[var(--ml-border-strong)] bg-[var(--ml-bg-surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--ml-text-primary)] hover:border-[var(--ml-accent)] cursor-pointer"
          >
            <Upload className="h-3 w-3" aria-hidden="true" />
            Import Noise CSV
          </button>
          {noiseDataset && (
            <>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1 rounded border border-[var(--ml-border-strong)] bg-[var(--ml-bg-surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--ml-text-primary)] hover:border-[var(--ml-accent)] cursor-pointer"
              >
                <Download className="h-3 w-3" aria-hidden="true" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={() => {
                  onChangeNoiseDataset(null);
                  onChangeNoiseSelectedIdx(0);
                  setCsvFeedback(null);
                }}
                className="inline-flex items-center gap-1 rounded border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] px-2 py-0.5 text-[10px] text-[var(--ml-text-muted)] hover:text-rose-600 cursor-pointer"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
                Clear
              </button>
            </>
          )}
        </div>
      </div>

      {/* Honest scientific notice */}
      <div className="flex items-start gap-1.5 rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/60 px-2 py-1.5 text-[10px] text-[var(--ml-text-secondary)]">
        <Info className="mt-0.5 h-3 w-3 shrink-0 text-[var(--ml-accent-text)]" aria-hidden="true" />
        <p className="leading-snug">
          Enter measured or datasheet noise parameters (F<sub>min</sub>, Γ<sub>opt</sub>, R<sub>n</sub>) manually or import a CSV with header{' '}
          <code className="font-mono text-[9.5px]">{NOISE_CSV_FORMAT_DOC}</code> (distinct from Touchstone <code className="font-mono">.s2p</code>). Noise parameters are never invented from S-parameters.
        </p>
      </div>

      {/* CSV import feedback */}
      {csvFeedback && (
        <div
          className={`rounded-lg border px-2.5 py-1.5 text-[10px] space-y-0.5 ${
            csvFeedback.kind === 'error'
              ? 'border-rose-500/40 bg-rose-500/10 text-rose-900 dark:text-rose-200'
              : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200'
          }`}
        >
          <div className="font-semibold">{csvFeedback.message}</div>
          {csvFeedback.diagnostics.length > 0 && (
            <ul className="list-disc list-inside space-y-0.5">
              {csvFeedback.diagnostics.slice(0, 8).map((d, i) => (
                <li key={i}>
                  {d.line ? `Line ${d.line}: ` : ''}
                  {d.message}
                  {d.suggestion ? ` (${d.suggestion})` : ''}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Manual Noise Parameter Record Entry */}
      <details
        open={!noiseDataset}
        className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/30 px-2.5 py-1.5 text-[10px]"
      >
        <summary className="cursor-pointer font-semibold text-[var(--ml-text-primary)]">
          Manual Noise Parameter Entry (Add / Update Frequency Record)
        </summary>
        <div className="mt-2 space-y-2">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5">
            <label className="space-y-0.5">
              <span className="text-[9.5px] font-medium text-[var(--ml-text-muted)]">Frequency</span>
              <div className="flex gap-1">
                <input
                  type="number"
                  step="any"
                  aria-label="Noise parameter frequency value"
                  value={freqVal}
                  onChange={(e) => setFreqVal(e.target.value)}
                  className="ml-input !min-h-[24px] !px-1.5 !py-0 !text-[10px] font-mono w-full"
                />
                <select
                  aria-label="Noise parameter frequency unit"
                  value={freqUnitScale}
                  onChange={(e) => setFreqUnitScale(Number(e.target.value))}
                  className="ml-select !min-h-[24px] !py-0 !pl-1 !pr-4 !text-[9.5px]"
                >
                  {FREQ_UNITS.map((u) => (
                    <option key={u.label} value={u.scale}>
                      {u.label}
                    </option>
                  ))}
                </select>
              </div>
            </label>

            <label className="space-y-0.5">
              <span className="text-[9.5px] font-medium text-[var(--ml-text-muted)]">
                {fMinMode === 'db' ? 'NFmin (dB)' : 'Fmin (lin)'}
              </span>
              <div className="flex gap-1">
                <input
                  type="number"
                  step="any"
                  aria-label="Minimum noise parameter value"
                  value={fMinInput}
                  onChange={(e) => setFMinInput(e.target.value)}
                  className="ml-input !min-h-[24px] !px-1.5 !py-0 !text-[10px] font-mono w-full"
                />
                <select
                  aria-label="Minimum noise parameter unit mode"
                  value={fMinMode}
                  onChange={(e) => setFMinMode(e.target.value as 'db' | 'linear')}
                  className="ml-select !min-h-[24px] !py-0 !pl-1 !pr-4 !text-[9.5px]"
                >
                  <option value="db">dB</option>
                  <option value="linear">lin</option>
                </select>
              </div>
            </label>

            <label className="space-y-0.5">
              <span className="text-[9.5px] font-medium text-[var(--ml-text-muted)]">
                Γopt ({gammaOptMode === 'polar' ? 'mag' : 're'})
              </span>
              <input
                type="number"
                step="0.01"
                aria-label={gammaOptMode === 'polar' ? 'Gamma opt magnitude' : 'Gamma opt real part'}
                value={gammaOptA}
                onChange={(e) => setGammaOptA(e.target.value)}
                className="ml-input !min-h-[24px] !px-1.5 !py-0 !text-[10px] font-mono w-full"
              />
            </label>

            <label className="space-y-0.5">
              <span className="text-[9.5px] font-medium text-[var(--ml-text-muted)]">
                Γopt ({gammaOptMode === 'polar' ? 'deg' : 'im'})
              </span>
              <div className="flex gap-1">
                <input
                  type="number"
                  step="any"
                  aria-label={gammaOptMode === 'polar' ? 'Gamma opt phase degrees' : 'Gamma opt imaginary part'}
                  value={gammaOptB}
                  onChange={(e) => setGammaOptB(e.target.value)}
                  className="ml-input !min-h-[24px] !px-1.5 !py-0 !text-[10px] font-mono w-full"
                />
                <select
                  aria-label="Gamma opt representation"
                  value={gammaOptMode}
                  onChange={(e) => setGammaOptMode(e.target.value as 'polar' | 'cartesian')}
                  className="ml-select !min-h-[24px] !py-0 !pl-1 !pr-4 !text-[9.5px]"
                >
                  <option value="polar">∠</option>
                  <option value="cartesian">RI</option>
                </select>
              </div>
            </label>

            <label className="space-y-0.5">
              <span className="text-[9.5px] font-medium text-[var(--ml-text-muted)]">Rn (Ω)</span>
              <input
                type="number"
                step="0.5"
                min={0}
                aria-label="Equivalent noise resistance Rn in ohms"
                value={rnInput}
                onChange={(e) => setRnInput(e.target.value)}
                className="ml-input !min-h-[24px] !px-1.5 !py-0 !text-[10px] font-mono w-full"
              />
            </label>

            <label className="space-y-0.5">
              <span className="text-[9.5px] font-medium text-[var(--ml-text-muted)]">Z₀ (Ω)</span>
              <div className="flex gap-1">
                <input
                  type="number"
                  step="any"
                  min={0.01}
                  aria-label="Noise parameter reference impedance Z0 in ohms"
                  value={z0Input}
                  onChange={(e) => setZ0Input(e.target.value)}
                  className="ml-input !min-h-[24px] !px-1.5 !py-0 !text-[10px] font-mono w-full"
                />
                <button
                  type="button"
                  onClick={handleAddRecord}
                  className="inline-flex items-center gap-0.5 rounded bg-[var(--ml-accent)] px-2 py-0.5 text-[10px] font-semibold text-white hover:opacity-90 cursor-pointer shrink-0"
                >
                  <Plus className="h-3 w-3" aria-hidden="true" />
                  Add
                </button>
              </div>
            </label>
          </div>

          {formDiagnostics.length > 0 && (
            <ul className="space-y-0.5 rounded border border-amber-500/35 bg-amber-500/10 px-2 py-1 text-[10px] text-amber-900 dark:text-amber-100 list-disc list-inside">
              {formDiagnostics.map((d, i) => (
                <li key={i}>
                  <strong>{d.severity}:</strong> {d.message}
                  {d.suggestion ? ` — ${d.suggestion}` : ''}
                </li>
              ))}
            </ul>
          )}
        </div>
      </details>

      {/* Active noise analysis results */}
      {analysis && activePt && noiseDataset && (
        <div className="space-y-2.5">
          {/* Selected frequency record bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-[var(--ml-text-secondary)]">Frequency record:</span>
              <select
                aria-label="Select noise parameter frequency record"
                value={safeIdx}
                onChange={(e) => onChangeNoiseSelectedIdx(Number(e.target.value))}
                className="ml-select !min-h-[24px] !py-0 !pl-1.5 !pr-5 !text-[10px] font-mono"
              >
                {analysis.points.map((p, idx) => (
                  <option key={p.frequencyHz} value={idx}>
                    {formatFrequencyHz(p.frequencyHz)} (NFmin {p.record.nfMinDb.toFixed(2)} dB)
                  </option>
                ))}
              </select>
              {noiseDataset.sourceKind === 'manual' && (
                <button
                  type="button"
                  onClick={() => handleRemoveRecord(activePt.frequencyHz)}
                  className="text-[9.5px] text-[var(--ml-text-muted)] hover:text-rose-600 cursor-pointer"
                >
                  Remove record
                </button>
              )}
            </div>
            <span className="font-mono text-[9.5px] text-[var(--ml-text-muted)]">
              Z₀ = {noiseDataset.referenceImpedanceOhm} Ω · {analysis.summary.pointCount} record{analysis.summary.pointCount === 1 ? '' : 's'}
            </span>
          </div>

          {/* KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            <div className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/50 px-2 py-1.5">
              <div className="text-[9.5px] uppercase tracking-wider text-[var(--ml-text-muted)]">NFmin / Fmin</div>
              <div className="font-mono text-[11.5px] font-semibold tabular-nums text-[var(--ml-text-primary)]">
                {activePt.record.nfMinDb.toFixed(2)} dB
              </div>
              <div className="font-mono text-[9px] text-[var(--ml-text-muted)]">
                F = {activePt.record.fMin.toFixed(4)}
              </div>
            </div>
            <div className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/50 px-2 py-1.5">
              <div className="text-[9.5px] uppercase tracking-wider text-[var(--ml-text-muted)]">Γopt</div>
              <div className="font-mono text-[11.5px] font-semibold tabular-nums text-[var(--ml-text-primary)]">
                {activePt.record.gammaOptMag.toFixed(3)} ∠{activePt.record.gammaOptPhaseDeg.toFixed(1)}°
              </div>
              <div className="font-mono text-[9px] text-[var(--ml-text-muted)]">
                {formatComplex(activePt.record.gammaOpt, 3)}
              </div>
            </div>
            <div className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/50 px-2 py-1.5">
              <div className="text-[9.5px] uppercase tracking-wider text-[var(--ml-text-muted)]">Rn / rn</div>
              <div className="font-mono text-[11.5px] font-semibold tabular-nums text-[var(--ml-text-primary)]">
                {activePt.record.rnOhm.toFixed(2)} Ω
              </div>
              <div className="font-mono text-[9px] text-[var(--ml-text-muted)]">
                rₙ = {activePt.record.rnNormalized.toFixed(3)}
              </div>
            </div>
            <div className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/50 px-2 py-1.5">
              <div className="text-[9.5px] uppercase tracking-wider text-[var(--ml-text-muted)]">NF(ΓS)</div>
              <div className="font-mono text-[11.5px] font-semibold tabular-nums text-[var(--ml-text-primary)]">
                {activePt.evaluation.noiseFigureDb !== null
                  ? `${activePt.evaluation.noiseFigureDb.toFixed(3)} dB`
                  : activePt.evaluation.status}
              </div>
              <div className="font-mono text-[9px] text-[var(--ml-text-muted)]">
                {activePt.evaluation.excessNoiseDb !== null
                  ? `+${activePt.evaluation.excessNoiseDb.toFixed(3)} dB excess`
                  : activePt.evaluation.isGammaSPassive
                  ? 'singular'
                  : 'active |ΓS| > 1'}
              </div>
            </div>
          </div>

          {/* Source termination ΓS & contour controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/35 p-2 text-[10px]">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="font-semibold text-[var(--ml-text-primary)]">Source Termination (ΓS)</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onChangeSourceGamma(activePt.record.gammaOpt)}
                    className="rounded border border-emerald-500/40 bg-emerald-500/10 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-800 dark:text-emerald-200 cursor-pointer"
                  >
                    Set Γopt
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeSourceGamma(complex(0, 0))}
                    className="rounded border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-1.5 py-0.5 text-[9px] text-[var(--ml-text-secondary)] cursor-pointer"
                  >
                    ΓS = 0
                  </button>
                  {comparison?.gainOptimal.available && comparison.gainOptimal.gammaS && (
                    <button
                      type="button"
                      onClick={() => onChangeSourceGamma(comparison.gainOptimal.gammaS!)}
                      className="rounded border border-orange-500/40 bg-orange-500/10 px-1.5 py-0.5 text-[9px] font-semibold text-orange-800 dark:text-orange-200 cursor-pointer"
                    >
                      Set ΓMS
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setSourceEntryMode((m) => (m === 'polar' ? 'cartesian' : 'polar'))
                    }
                    className="rounded border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-1.5 py-0.5 text-[9px] font-mono cursor-pointer"
                  >
                    {sourceEntryMode === 'polar' ? '∠' : 'RI'}
                  </button>
                </div>
              </div>
              {sourceEntryMode === 'polar' ? (
                <div className="grid grid-cols-2 gap-1.5 font-mono">
                  <label className="flex items-center gap-1">
                    <span className="text-[9.5px] text-[var(--ml-text-muted)]">|ΓS|</span>
                    <input
                      type="number"
                      step={0.02}
                      min={0}
                      max={1.5}
                      aria-label="Noise source reflection magnitude"
                      value={Number(gSMag.toFixed(3))}
                      onChange={(e) => {
                        const mag = Math.max(0, Number(e.target.value) || 0);
                        onChangeSourceGamma(complexFromPolar(mag, (gSPhase * Math.PI) / 180));
                      }}
                      className="ml-input !min-h-[22px] !px-1.5 !py-0 !text-[10px] w-full"
                    />
                  </label>
                  <label className="flex items-center gap-1">
                    <span className="text-[9.5px] text-[var(--ml-text-muted)]">∠°</span>
                    <input
                      type="number"
                      step={1}
                      aria-label="Noise source reflection phase degrees"
                      value={Number(gSPhase.toFixed(1))}
                      onChange={(e) => {
                        const deg = Number(e.target.value) || 0;
                        onChangeSourceGamma(complexFromPolar(gSMag, (deg * Math.PI) / 180));
                      }}
                      className="ml-input !min-h-[22px] !px-1.5 !py-0 !text-[10px] w-full"
                    />
                  </label>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-1.5 font-mono">
                  <label className="flex items-center gap-1">
                    <span className="text-[9.5px] text-[var(--ml-text-muted)]">Re</span>
                    <input
                      type="number"
                      step={0.02}
                      aria-label="Noise source reflection real part"
                      value={Number(sourceGamma.re.toFixed(3))}
                      onChange={(e) =>
                        onChangeSourceGamma(complex(Number(e.target.value) || 0, sourceGamma.im))
                      }
                      className="ml-input !min-h-[22px] !px-1.5 !py-0 !text-[10px] w-full"
                    />
                  </label>
                  <label className="flex items-center gap-1">
                    <span className="text-[9.5px] text-[var(--ml-text-muted)]">Im</span>
                    <input
                      type="number"
                      step={0.02}
                      aria-label="Noise source reflection imaginary part"
                      value={Number(sourceGamma.im.toFixed(3))}
                      onChange={(e) =>
                        onChangeSourceGamma(complex(sourceGamma.re, Number(e.target.value) || 0))
                      }
                      className="ml-input !min-h-[22px] !px-1.5 !py-0 !text-[10px] w-full"
                    />
                  </label>
                </div>
              )}
              {!isSourcePassive && (
                <p className="text-[9.5px] text-amber-800 dark:text-amber-200 flex items-center gap-1">
                  <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Active termination (|ΓS| &gt; 1): passive NF calculation withheld.</span>
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-1">
                <span className="font-semibold text-[var(--ml-text-primary)]">Target NF Circles (dB)</span>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    step={0.1}
                    min={0}
                    aria-label="New constant noise figure target in dB"
                    value={newTargetInput}
                    onChange={(e) => setNewTargetInput(e.target.value)}
                    className="ml-input !min-h-[22px] !w-[58px] !px-1.5 !py-0 !text-[10px] font-mono"
                  />
                  <button
                    type="button"
                    onClick={handleAddTargetContour}
                    className="rounded border border-[var(--ml-border-strong)] bg-[var(--ml-bg-surface)] px-1.5 py-0.5 text-[9.5px] font-semibold text-[var(--ml-text-primary)] hover:border-[var(--ml-accent)] cursor-pointer"
                  >
                    + Circle
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-1 font-mono text-[9.5px]">
                {targetNfValuesDb.map((dbVal) => (
                  <span
                    key={dbVal}
                    className="inline-flex items-center gap-1 rounded border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-1.5 py-0.5"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedTargetNfDb(dbVal)}
                      className="cursor-pointer hover:text-[var(--ml-accent-text)]"
                    >
                      {dbVal.toFixed(2)} dB
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${dbVal} dB NF circle`}
                      onClick={() => handleRemoveTargetContour(dbVal)}
                      className="text-[var(--ml-text-muted)] hover:text-rose-600 cursor-pointer"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Interactive Noise Circles & Frequency-Dependent Plots */}
          <NoiseCircleChart
            points={analysis.points}
            selectedIndex={safeIdx}
            onSelectIndex={onChangeNoiseSelectedIdx}
            circles={activePt.circles}
            selectedTargetNfDb={selectedTargetNfDb}
            onSelectTargetNfDb={setSelectedTargetNfDb}
            onRemoveTargetNfDb={handleRemoveTargetContour}
            sourceGamma={sourceGamma}
            onChangeSourceGamma={onChangeSourceGamma}
            scmGammaS={comparison?.gainOptimal.gammaS ?? null}
            spacing={spacing}
          />

          {/* Gain/Noise & Stability-Aware Comparison */}
          {comparison && (
            <div className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/35 p-2 space-y-1.5 text-[10px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[var(--ml-text-primary)]">
                  Noise-Optimal vs. Gain-Optimal Source Matching &amp; Stability
                </span>
                {networkStability && (
                  <span className="rounded border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-1.5 py-0.5 text-[9.5px] font-semibold text-[var(--ml-text-secondary)]">
                    Network: {getStabilityClassificationLabel(networkStability.classification)}
                  </span>
                )}
              </div>
              <p className="text-[9.5px] text-[var(--ml-text-secondary)] leading-snug">
                {comparison.summary}
              </p>

              <div className="overflow-x-auto rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)]">
                <table className="w-full text-[9.5px] font-mono tabular-nums border-collapse">
                  <thead>
                    <tr className="bg-[var(--ml-bg-subtle)] text-[var(--ml-text-muted)] text-left">
                      <th className="px-2 py-1 font-sans font-semibold">Operating Point</th>
                      <th className="px-2 py-1 font-semibold">ΓS</th>
                      <th className="px-2 py-1 font-semibold text-right">NF</th>
                      <th className="px-2 py-1 font-semibold text-right">G_A</th>
                      <th className="px-2 py-1 font-semibold text-right">G_P</th>
                      <th className="px-2 py-1 font-semibold text-right">G_T</th>
                      <th className="px-2 py-1 font-sans font-semibold">Stability</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[comparison.noiseOptimal, comparison.gainOptimal, comparison.selected].map(
                      (op) => (
                        <tr
                          key={op.id}
                          className="border-t border-[var(--ml-border-subtle)]"
                        >
                          <td className="px-2 py-1 font-sans font-medium text-[var(--ml-text-primary)] whitespace-nowrap">
                            {op.label}
                          </td>
                          <td className="px-2 py-1 whitespace-nowrap">
                            {op.gammaSMag !== null && op.gammaSPhaseDeg !== null
                              ? `${op.gammaSMag.toFixed(3)} ∠${op.gammaSPhaseDeg.toFixed(1)}°${op.isGammaSPassive === false ? ' (act)' : ''}`
                              : '—'}
                          </td>
                          <td className="px-2 py-1 text-right">{fmtDb(op.noiseFigureDb, 3)}</td>
                          <td className="px-2 py-1 text-right">{fmtDb(op.availableGain?.db)}</td>
                          <td className="px-2 py-1 text-right">{fmtDb(op.operatingGain?.db)}</td>
                          <td className="px-2 py-1 text-right">{fmtDb(op.transducerGain?.db)}</td>
                          <td className="px-2 py-1 font-sans whitespace-nowrap">
                            {getStabilityClassificationLabel(
                              op.terminationStability ?? op.networkStability
                            )}
                          </td>
                        </tr>
                      )
                    )}
                  </tbody>
                </table>
              </div>

              <p className="text-[9.5px] text-[var(--ml-text-muted)]">
                <strong>Engineering reminder:</strong> Optimum noise match (Γ<sub>opt</sub>) and simultaneous conjugate gain match (Γ<sub>MS</sub>) generally differ, and a low noise figure does <em>not</em> guarantee RF stability.
              </p>
            </div>
          )}

          {/* Diagnostics */}
          {(noiseDataset.diagnostics.length > 0 || activePt.evaluation.diagnostics.length > 0) && (
            <ul className="space-y-0.5 rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1.5 text-[10px] text-amber-900 dark:text-amber-100 list-disc list-inside">
              {[...noiseDataset.diagnostics, ...activePt.evaluation.diagnostics].map((d, idx) => (
                <li key={idx}>{d.message}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Educational Guide */}
      <details className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/40 px-2.5 py-1.5 text-[10px] text-[var(--ml-text-secondary)]">
        <summary className="cursor-pointer font-semibold text-[var(--ml-text-primary)]">
          Guide: RF Noise Parameters, Constant-NF Circles &amp; Noise/Gain Trade-Off
        </summary>
        <div className="mt-1.5 space-y-1 leading-snug">
          <p>
            <strong className="text-[var(--ml-text-primary)]">Two-port noise factor:</strong>{' '}
            <code className="font-mono text-[9.5px]">F = Fmin + 4(Rn/Z₀)|ΓS − Γopt|² / [(1 − |ΓS|²)|1 + Γopt|²]</code>, with{' '}
            <code className="font-mono text-[9.5px]">NF = 10 log₁₀(F)</code>. At ΓS = Γopt, F reaches Fmin exactly.
          </p>
          <p>
            <strong className="text-[var(--ml-text-primary)]">Constant-NF circles:</strong>{' '}
            For any target F &gt; Fmin, <code className="font-mono text-[9.5px]">N = (F − Fmin)|1 + Γopt|² / [4(Rn/Z₀)]</code> yields center{' '}
            <code className="font-mono text-[9.5px]">CF = Γopt / (1 + N)</code> and radius{' '}
            <code className="font-mono text-[9.5px]">rF = √(N(N + 1 − |Γopt|²)) / (1 + N)</code>. Dashed segments outside |ΓS| = 1 are active (non-passive).
          </p>
          <p>
            <strong className="text-[var(--ml-text-primary)]">Noise vs. Gain vs. Stability:</strong>{' '}
            Rn controls how rapidly NF degrades away from Γopt. Practical LNA designs compromise between constant-NF circles, constant-available-gain circles, and stability circles.
          </p>
        </div>
      </details>
    </section>
  );
}
