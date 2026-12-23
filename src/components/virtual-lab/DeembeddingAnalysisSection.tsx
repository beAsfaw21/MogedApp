import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileCode2,
  FileText,
  Layers,
  Play,
  Upload,
  XCircle,
} from 'lucide-react';
import type {
  DeembeddingMethod,
  DeembeddingPointStatus,
  DeembeddingResult,
  Thru2xCharacterizationResult,
} from '../../types/virtualLabDeembedding';
import type {
  TouchstoneDataFormat,
  TouchstoneFrequencyUnit,
  TwoPortDataset,
} from '../../types/virtualLabSParameters';
import {
  characterizeSymmetric2xThru,
  createDeembeddingPresets,
  deembedTwoPortFixtures,
  KNOWN_FIXTURE_ASSUMPTIONS,
  THRU_2X_ASSUMPTIONS,
} from '../../features/virtual-lab/deembedding';
import {
  buildDeembeddingReportData,
  formatDeembeddingReportCsv,
  formatDeembeddingReportHtml,
} from '../../features/virtual-lab/deembeddingReports';
import {
  downloadTouchstoneS2P,
  exportTouchstoneS2P,
  parseTouchstoneS2P,
} from '../../features/virtual-lab/touchstone';
import { complexMag, complexPhaseDeg } from '../../features/virtual-lab/complexImpedance';

type CompareParam = 's21' | 's11' | 's12' | 's22';
type ChartView = 'mag' | 'phase';

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function fmtFreq(hz: number): string {
  if (hz >= 1e9) return `${(hz / 1e9).toFixed(3).replace(/\.?0+$/, '')} GHz`;
  if (hz >= 1e6) return `${(hz / 1e6).toFixed(3).replace(/\.?0+$/, '')} MHz`;
  if (hz >= 1e3) return `${(hz / 1e3).toFixed(3).replace(/\.?0+$/, '')} kHz`;
  return `${hz.toFixed(1)} Hz`;
}

function fmtNum(v: number | null | undefined, digits = 2): string {
  if (v === null || v === undefined || Number.isNaN(v)) return '—';
  if (!Number.isFinite(v)) return v > 0 ? '+∞' : '−∞';
  if (Math.abs(v) < 1e-12) return '0';
  return Math.abs(v) < 1e-3 || Math.abs(v) >= 1e5 ? v.toExponential(2) : v.toFixed(digits);
}

function statusBadge(status: DeembeddingPointStatus) {
  const cls =
    status === 'valid'
      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
      : status === 'ill-conditioned'
        ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
        : 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300';
  const Icon =
    status === 'valid'
      ? CheckCircle2
      : status === 'ill-conditioned'
        ? AlertTriangle
        : XCircle;
  return (
    <span className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[9.5px] font-semibold uppercase ${cls}`}>
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      {status}
    </span>
  );
}

function getParamVal(
  s: { s11: { re: number; im: number }; s12: { re: number; im: number }; s21: { re: number; im: number }; s22: { re: number; im: number } },
  param: CompareParam,
  view: ChartView
): number | null {
  const z = s[param];
  const mag = complexMag(z);
  if (view === 'mag') return mag > 1e-15 ? 20 * Math.log10(mag) : null;
  return mag > 1e-15 ? complexPhaseDeg(z) : null;
}

function buildSegmentedPath(
  xs: readonly number[],
  ys: ReadonlyArray<number | null>,
  toX: (x: number) => number,
  toY: (y: number) => number
): string {
  const parts: string[] = [];
  let inSeg = false;
  for (let i = 0; i < xs.length; i += 1) {
    const y = ys[i];
    if (y === null || !Number.isFinite(y)) {
      inSeg = false;
      continue;
    }
    parts.push(`${inSeg ? 'L' : 'M'}${toX(xs[i]).toFixed(1)},${toY(y).toFixed(1)}`);
    inSeg = true;
  }
  return parts.join(' ');
}

export const DeembeddingAnalysisSection: React.FC = () => {
  const init = useMemo(() => createDeembeddingPresets(), []);
  const [datasets, setDatasets] = useState<TwoPortDataset[]>(() =>
    init.presets.map((p) => p.dataset)
  );
  const [method, setMethod] = useState<DeembeddingMethod>('known-fixtures-abcd');
  const [measuredId, setMeasuredId] = useState<string>(init.defaultMeasuredId);
  const [leftId, setLeftId] = useState<string>(init.defaultLeftFixtureId);
  const [rightId, setRightId] = useState<string>(init.defaultRightFixtureId);
  const [thru2xId, setThru2xId] = useState<string>(init.defaultThru2xId);
  const [knownDutId, setKnownDutId] = useState<string>(init.defaultKnownDutId);

  const [thru2xResult, setThru2xResult] = useState<Thru2xCharacterizationResult | null>(null);
  const [result, setResult] = useState<DeembeddingResult | null>(null);
  const [freqIdx, setFreqIdx] = useState<number>(12);
  const [compareParam, setCompareParam] = useState<CompareParam>('s21');
  const [chartView, setChartView] = useState<ChartView>('mag');
  const [exportFormat, setExportFormat] = useState<TouchstoneDataFormat>('RI');
  const [exportUnit, setExportUnit] = useState<TouchstoneFrequencyUnit>('GHz');
  const [importError, setImportError] = useState<string | null>(null);
  const [importNotice, setImportNotice] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingRole, setPendingRole] = useState<'measured' | 'left' | 'right' | 'thru2x'>('measured');

  const findDs = (id: string): TwoPortDataset =>
    datasets.find((d) => d.id === id) ?? datasets[0];

  const handleImportClick = (role: 'measured' | 'left' | 'right' | 'thru2x') => {
    setPendingRole(role);
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError(null);
    setImportNotice(null);
    const text = await file.text();
    const parsed = parseTouchstoneS2P(text, { filename: file.name });
    if (!parsed.ok || !parsed.dataset) {
      setImportError(
        parsed.diagnostics.map((d) => `${d.line ? `L${d.line}: ` : ''}${d.message}`).join(' | ') ||
          'Failed to parse .s2p file.'
      );
      return;
    }
    const ds = parsed.dataset;
    setDatasets((prev) => [ds, ...prev.filter((item) => item.id !== ds.id)]);
    if (pendingRole === 'measured') setMeasuredId(ds.id);
    else if (pendingRole === 'left') setLeftId(ds.id);
    else if (pendingRole === 'right') setRightId(ds.id);
    else setThru2xId(ds.id);
    setImportNotice(
      `Imported "${ds.name}" (${ds.points.length} pts, Z0=${ds.referenceImpedanceOhm} Ω) for ${pendingRole}.`
    );
  };

  const handleRun2xThru = () => {
    setImportError(null);
    const ds2x = findDs(thru2xId);
    const ext = characterizeSymmetric2xThru(ds2x);
    setThru2xResult(ext);
    if (ext.ok && ext.leftFixtureDataset && ext.rightFixtureDataset) {
      const lDs = ext.leftFixtureDataset;
      const rDs = ext.rightFixtureDataset;
      setDatasets((prev) => [
        lDs,
        rDs,
        ...prev.filter((d) => d.id !== lDs.id && d.id !== rDs.id),
      ]);
      setLeftId(lDs.id);
      setRightId(rDs.id);
      setImportNotice(
        `Extracted educational symmetric half-fixtures from "${ds2x.name}" (${ext.summary.validCount + ext.summary.illConditionedCount}/${ext.summary.totalPoints} pts).`
      );
    }
  };

  const handleRunDeembedding = () => {
    setImportError(null);
    const measured = findDs(measuredId);
    const left =
      method === 'symmetric-2x-thru-educational' && thru2xResult?.leftFixtureDataset
        ? thru2xResult.leftFixtureDataset
        : findDs(leftId);
    const right =
      method === 'symmetric-2x-thru-educational' && thru2xResult?.rightFixtureDataset
        ? thru2xResult.rightFixtureDataset
        : findDs(rightId);
    const knownDut =
      knownDutId && knownDutId !== 'none' ? datasets.find((d) => d.id === knownDutId) ?? null : null;

    const res = deembedTwoPortFixtures({
      method,
      measuredDataset: measured,
      leftFixture: left,
      rightFixture: right,
      knownDutReference: knownDut,
      thru2xSourceDataset:
        method === 'symmetric-2x-thru-educational' ? findDs(thru2xId) : null,
    });
    setResult(res);
    if (res.points.length > 0) {
      setFreqIdx((prev) => Math.min(prev, res.points.length - 1));
    }
  };

  const handleExportS2P = () => {
    if (!result?.deembeddedDataset) return;
    const exp = exportTouchstoneS2P(result.deembeddedDataset, {
      frequencyUnit: exportUnit,
      format: exportFormat,
      comments: [
        `De-embedding method: ${result.provenance.methodLabel}`,
        `Original measured: ${result.provenance.measuredDatasetName} (${result.provenance.measuredDatasetId})`,
        `Left fixture: ${result.provenance.leftFixtureName}`,
        `Right fixture: ${result.provenance.rightFixtureName}`,
        ...(result.hasOmittedPointsInDataset
          ? [`WARNING: ${result.failedFrequenciesHz.length} failed/singular frequency point(s) omitted.`]
          : []),
      ],
    });
    if (!exp.ok) {
      setImportError(exp.error ?? 'Failed to export Touchstone .s2p.');
      return;
    }
    downloadTouchstoneS2P(exp.filename, exp.content);
  };

  const handleExportCsv = () => {
    if (!result) return;
    const rep = buildDeembeddingReportData(result, thru2xResult);
    triggerDownload(
      `deembedding-report-${result.provenance.measuredDatasetId}.csv`,
      formatDeembeddingReportCsv(rep),
      'text/csv;charset=utf-8;'
    );
  };

  const handleExportHtml = () => {
    if (!result) return;
    const rep = buildDeembeddingReportData(result, thru2xResult);
    triggerDownload(
      `deembedding-report-${result.provenance.measuredDatasetId}.html`,
      formatDeembeddingReportHtml(rep),
      'text/html;charset=utf-8;'
    );
  };

  const safeIdx = result ? Math.min(freqIdx, Math.max(0, result.points.length - 1)) : 0;
  const activePt = result?.points[safeIdx] ?? null;

  // Chart geometry
  const chartW = 540;
  const chartH = 165;
  const padL = 42;
  const padR = 14;
  const padT = 12;
  const padB = 22;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const chartData = useMemo(() => {
    if (!result || result.points.length === 0) return null;
    const freqs = result.points.map((p) => p.frequencyHz);
    const measVals = result.points.map((p) => getParamVal(p.measuredS, compareParam, chartView));
    const dutVals = result.points.map((p) =>
      p.deembeddedS ? getParamVal(p.deembeddedS, compareParam, chartView) : null
    );
    const allFinite = [...measVals, ...dutVals].filter(
      (v): v is number => v !== null && Number.isFinite(v)
    );
    if (allFinite.length === 0) return null;
    const minYRaw = Math.min(...allFinite);
    const maxYRaw = Math.max(...allFinite);
    const spanY = Math.max(1e-3, maxYRaw - minYRaw);
    const minY = minYRaw - spanY * 0.1;
    const maxY = maxYRaw + spanY * 0.1;
    const minX = freqs[0];
    const maxX = freqs.length > 1 ? freqs[freqs.length - 1] : freqs[0] + 1;
    const toX = (f: number) => padL + ((f - minX) / Math.max(1, maxX - minX)) * plotW;
    const toY = (v: number) => padT + plotH - ((v - minY) / Math.max(1e-6, maxY - minY)) * plotH;
    return {
      freqs,
      minY,
      maxY,
      minX,
      maxX,
      measPath: buildSegmentedPath(freqs, measVals, toX, toY),
      dutPath: buildSegmentedPath(freqs, dutVals, toX, toY),
      cursorX: activePt ? toX(activePt.frequencyHz) : padL,
    };
  }, [result, compareParam, chartView, activePt, plotW, plotH]);

  return (
    <section
      className="space-y-2.5 rounded-xl border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-3"
      aria-label="RF Fixture De-Embedding and Reference-Plane Analysis"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".s2p"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Layers className="h-3.5 w-3.5 text-[var(--ml-accent-primary)]" aria-hidden="true" />
          <h3 className="text-[11.5px] font-semibold text-[var(--ml-text-primary)]">
            RF Fixture De-Embedding &amp; Reference-Plane Analysis
          </h3>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setMethod('known-fixtures-abcd')}
            className={`rounded border px-2 py-0.5 text-[9.5px] font-semibold transition ${
              method === 'known-fixtures-abcd'
                ? 'border-[var(--ml-accent-primary)] bg-[var(--ml-accent-primary)]/15 text-[var(--ml-text-primary)]'
                : 'border-[var(--ml-border-subtle)] text-[var(--ml-text-secondary)] hover:bg-[var(--ml-bg-subtle)]'
            }`}
          >
            Known Fixtures (ABCD)
          </button>
          <button
            type="button"
            onClick={() => setMethod('symmetric-2x-thru-educational')}
            className={`rounded border px-2 py-0.5 text-[9.5px] font-semibold transition ${
              method === 'symmetric-2x-thru-educational'
                ? 'border-amber-500/60 bg-amber-500/15 text-[var(--ml-text-primary)]'
                : 'border-[var(--ml-border-subtle)] text-[var(--ml-text-secondary)] hover:bg-[var(--ml-bg-subtle)]'
            }`}
          >
            2x-Thru (Edu. Approx.)
          </button>
        </div>
      </div>

      {/* Assumptions Banner */}
      <div
        className={`rounded-lg border px-2.5 py-1.5 text-[9.5px] leading-snug ${
          method === 'symmetric-2x-thru-educational'
            ? 'border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200'
            : 'border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/50 text-[var(--ml-text-secondary)]'
        }`}
      >
        <p className="font-semibold text-[var(--ml-text-primary)]">
          {method === 'symmetric-2x-thru-educational'
            ? 'Simplified Symmetric 2x-Thru (Educational Approximation — NOT Full IEEE 370)'
            : 'Known-Fixture Model: M_measured = F_L ★ D ★ F_R  ⇒  T_D = T_L⁻¹ · T_M · T_R⁻¹'}
        </p>
        <ul className="mt-1 list-disc space-y-0.5 pl-4">
          {(method === 'symmetric-2x-thru-educational' ? THRU_2X_ASSUMPTIONS : KNOWN_FIXTURE_ASSUMPTIONS)
            .slice(0, 3)
            .map((note, idx) => (
              <li key={idx}>{note}</li>
            ))}
        </ul>
      </div>

      {/* Dataset Selectors & Touchstone Import */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div className="space-y-0.5">
          <div className="flex items-center justify-between text-[9.5px] font-medium text-[var(--ml-text-secondary)]">
            <label htmlFor="deembed-measured">Measured Network (M)</label>
            <button
              type="button"
              onClick={() => handleImportClick('measured')}
              className="inline-flex items-center gap-0.5 text-[9px] text-[var(--ml-accent-primary)] hover:underline"
            >
              <Upload className="h-2.5 w-2.5" aria-hidden="true" /> Import .s2p
            </button>
          </div>
          <select
            id="deembed-measured"
            value={measuredId}
            onChange={(e) => setMeasuredId(e.target.value)}
            className="w-full rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-elevated)] px-1.5 py-1 text-[10px] text-[var(--ml-text-primary)]"
          >
            {datasets.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} ({d.points.length} pts, {d.referenceImpedanceOhm} Ω)
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-0.5">
          <label htmlFor="deembed-ref-dut" className="block text-[9.5px] font-medium text-[var(--ml-text-secondary)]">
            Known DUT Reference (Optional Verification Only)
          </label>
          <select
            id="deembed-ref-dut"
            value={knownDutId}
            onChange={(e) => setKnownDutId(e.target.value)}
            className="w-full rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-elevated)] px-1.5 py-1 text-[10px] text-[var(--ml-text-primary)]"
          >
            <option value="none">None (blind recovery)</option>
            {datasets.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        {method === 'known-fixtures-abcd' ? (
          <>
            <div className="space-y-0.5">
              <div className="flex items-center justify-between text-[9.5px] font-medium text-[var(--ml-text-secondary)]">
                <label htmlFor="deembed-left">Left Fixture (F_L)</label>
                <button
                  type="button"
                  onClick={() => handleImportClick('left')}
                  className="inline-flex items-center gap-0.5 text-[9px] text-[var(--ml-accent-primary)] hover:underline"
                >
                  <Upload className="h-2.5 w-2.5" aria-hidden="true" /> Import .s2p
                </button>
              </div>
              <select
                id="deembed-left"
                value={leftId}
                onChange={(e) => setLeftId(e.target.value)}
                className="w-full rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-elevated)] px-1.5 py-1 text-[10px] text-[var(--ml-text-primary)]"
              >
                {datasets.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.referenceImpedanceOhm} Ω)
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-0.5">
              <div className="flex items-center justify-between text-[9.5px] font-medium text-[var(--ml-text-secondary)]">
                <label htmlFor="deembed-right">Right Fixture (F_R)</label>
                <button
                  type="button"
                  onClick={() => handleImportClick('right')}
                  className="inline-flex items-center gap-0.5 text-[9px] text-[var(--ml-accent-primary)] hover:underline"
                >
                  <Upload className="h-2.5 w-2.5" aria-hidden="true" /> Import .s2p
                </button>
              </div>
              <select
                id="deembed-right"
                value={rightId}
                onChange={(e) => setRightId(e.target.value)}
                className="w-full rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-elevated)] px-1.5 py-1 text-[10px] text-[var(--ml-text-primary)]"
              >
                {datasets.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.referenceImpedanceOhm} Ω)
                  </option>
                ))}
              </select>
            </div>
          </>
        ) : (
          <div className="space-y-1 sm:col-span-2">
            <div className="flex items-center justify-between text-[9.5px] font-medium text-[var(--ml-text-secondary)]">
              <label htmlFor="deembed-2xthru">Measured 2x-Thru Dataset (F_L ★ F_L)</label>
              <button
                type="button"
                onClick={() => handleImportClick('thru2x')}
                className="inline-flex items-center gap-0.5 text-[9px] text-[var(--ml-accent-primary)] hover:underline"
              >
                <Upload className="h-2.5 w-2.5" aria-hidden="true" /> Import .s2p
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <select
                id="deembed-2xthru"
                value={thru2xId}
                onChange={(e) => setThru2xId(e.target.value)}
                className="min-w-[200px] flex-1 rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-elevated)] px-1.5 py-1 text-[10px] text-[var(--ml-text-primary)]"
              >
                {datasets.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.points.length} pts, {d.referenceImpedanceOhm} Ω)
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleRun2xThru}
                className="inline-flex items-center gap-1 rounded border border-amber-500/50 bg-amber-500/15 px-2 py-1 text-[10px] font-semibold text-[var(--ml-text-primary)] hover:bg-amber-500/25"
              >
                Extract Half-Fixtures
              </button>
            </div>
            {thru2xResult && (
              <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/40 px-2 py-1 text-[9.5px] text-[var(--ml-text-secondary)]">
                <strong className="text-[var(--ml-text-primary)]">2x-Thru Result:</strong>{' '}
                {thru2xResult.summary.overallNote} · Max |S11−S22| ={' '}
                {fmtNum(thru2xResult.summary.maxSymmetryDelta, 4)} · Max |S21−S12| ={' '}
                {fmtNum(thru2xResult.summary.maxReciprocityDelta, 4)}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Primary Action */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleRunDeembedding}
          className="inline-flex items-center gap-1 rounded-md bg-[var(--ml-accent-primary)] px-2.5 py-1 text-[10px] font-semibold text-white hover:opacity-90"
        >
          <Play className="h-3 w-3" aria-hidden="true" /> Run De-Embedding
        </button>

        {result?.deembeddedDataset && (
          <div className="flex flex-wrap items-center gap-1">
            <select
              aria-label="Export frequency unit"
              value={exportUnit}
              onChange={(e) => setExportUnit(e.target.value as TouchstoneFrequencyUnit)}
              className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-elevated)] px-1 py-0.5 text-[9.5px]"
            >
              <option value="Hz">Hz</option>
              <option value="kHz">kHz</option>
              <option value="MHz">MHz</option>
              <option value="GHz">GHz</option>
            </select>
            <select
              aria-label="Export Touchstone format"
              value={exportFormat}
              onChange={(e) => setExportFormat(e.target.value as TouchstoneDataFormat)}
              className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-elevated)] px-1 py-0.5 text-[9.5px]"
            >
              <option value="RI">RI</option>
              <option value="MA">MA</option>
              <option value="DB">DB</option>
            </select>
            <button
              type="button"
              onClick={handleExportS2P}
              className="inline-flex items-center gap-0.5 rounded border border-[var(--ml-border-subtle)] px-1.5 py-0.5 text-[9.5px] font-medium hover:bg-[var(--ml-bg-subtle)]"
            >
              <Download className="h-2.5 w-2.5" aria-hidden="true" /> .s2p
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-0.5 rounded border border-[var(--ml-border-subtle)] px-1.5 py-0.5 text-[9.5px] font-medium hover:bg-[var(--ml-bg-subtle)]"
            >
              <FileText className="h-2.5 w-2.5" aria-hidden="true" /> CSV
            </button>
            <button
              type="button"
              onClick={handleExportHtml}
              className="inline-flex items-center gap-0.5 rounded border border-[var(--ml-border-subtle)] px-1.5 py-0.5 text-[9.5px] font-medium hover:bg-[var(--ml-bg-subtle)]"
            >
              <FileCode2 className="h-2.5 w-2.5" aria-hidden="true" /> HTML
            </button>
          </div>
        )}
      </div>

      {importError && (
        <div className="rounded border border-rose-500/40 bg-rose-500/10 px-2 py-1 text-[9.5px] text-rose-700 dark:text-rose-300">
          {importError}
        </div>
      )}
      {importNotice && (
        <div className="rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 text-[9.5px] text-emerald-700 dark:text-emerald-300">
          {importNotice}
        </div>
      )}

      {/* Conceptual Signal-Path & Reference-Plane Visualization */}
      <div className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/35 p-2">
        <div className="mb-1 text-[9.5px] font-semibold text-[var(--ml-text-primary)]">
          Measurement Reference-Plane Shift (Mathematical Only — Does Not Alter Physical DUT)
        </div>
        <svg
          viewBox="0 0 560 76"
          className="h-auto w-full"
          role="img"
          aria-label="Measurement plane to left fixture to DUT input and output reference planes to right fixture to measurement plane"
        >
          {/* Baseline signal path */}
          <line x1="22" y1="36" x2="538" y2="36" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.5" />
          {/* Measurement planes */}
          <line x1="40" y1="12" x2="40" y2="62" stroke="#64748b" strokeDasharray="3 2" strokeWidth="1.5" />
          <line x1="520" y1="12" x2="520" y2="62" stroke="#64748b" strokeDasharray="3 2" strokeWidth="1.5" />
          {/* Left Fixture */}
          <rect x="64" y="18" width="118" height="36" rx="5" fill="#f59e0b" fillOpacity="0.16" stroke="#f59e0b" strokeWidth="1.2" />
          <text x="123" y="33" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="currentColor">Left Fixture F_L</text>
          <text x="123" y="46" textAnchor="middle" fontSize="8" fill="currentColor" opacity="0.75">
            {activePt ? `IL ${fmtNum(activePt.metrics.leftFixture.insertionLossDb, 2)} dB · ${fmtNum(activePt.metrics.leftFixture.s21PhaseDeg, 1)}°` : 'To remove'}
          </text>
          {/* DUT planes */}
          <line x1="200" y1="10" x2="200" y2="64" stroke="#0ea5e9" strokeWidth="1.8" />
          <line x1="360" y1="10" x2="360" y2="64" stroke="#0ea5e9" strokeWidth="1.8" />
          {/* DUT block */}
          <rect x="212" y="16" width="136" height="40" rx="5" fill="#0ea5e9" fillOpacity="0.16" stroke="#0ea5e9" strokeWidth="1.4" />
          <text x="280" y="33" textAnchor="middle" fontSize="10" fontWeight="700" fill="currentColor">Recovered DUT</text>
          <text x="280" y="46" textAnchor="middle" fontSize="8" fill="currentColor" opacity="0.8">
            {activePt ? `S21 ${fmtNum(activePt.metrics.dutS21Db, 2)} dB · κ≤${fmtNum(activePt.numerical.maxFixtureConditionNumber, 1)}` : 'T_L⁻¹ · T_M · T_R⁻¹'}
          </text>
          {/* Right Fixture */}
          <rect x="378" y="18" width="118" height="36" rx="5" fill="#f59e0b" fillOpacity="0.16" stroke="#f59e0b" strokeWidth="1.2" />
          <text x="437" y="33" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="currentColor">Right Fixture F_R</text>
          <text x="437" y="46" textAnchor="middle" fontSize="8" fill="currentColor" opacity="0.75">
            {activePt ? `IL ${fmtNum(activePt.metrics.rightFixture.insertionLossDb, 2)} dB · ${fmtNum(activePt.metrics.rightFixture.s21PhaseDeg, 1)}°` : 'To remove'}
          </text>
          {/* Labels */}
          <text x="40" y="72" textAnchor="middle" fontSize="7.5" fill="currentColor" opacity="0.7">Meas P1</text>
          <text x="200" y="72" textAnchor="middle" fontSize="7.5" fontWeight="600" fill="#0ea5e9">DUT P1′</text>
          <text x="360" y="72" textAnchor="middle" fontSize="7.5" fontWeight="600" fill="#0ea5e9">DUT P2′</text>
          <text x="520" y="72" textAnchor="middle" fontSize="7.5" fill="currentColor" opacity="0.7">Meas P2</text>
        </svg>
      </div>

      {/* Results Area */}
      {result && result.fatalError && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-2 text-[10px] text-rose-700 dark:text-rose-300">
          <strong>Incompatible Inputs:</strong> {result.fatalError}
        </div>
      )}

      {result && !result.fatalError && (
        <div className="space-y-2">
          {/* Summary strip */}
          <div className="grid grid-cols-2 gap-1.5 text-[9.5px] sm:grid-cols-4">
            <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/40 px-2 py-1">
              <div className="text-[var(--ml-text-muted)]">Recovered</div>
              <div className="font-mono font-semibold text-[var(--ml-text-primary)]">
                {result.summary.validCount + result.summary.illConditionedCount}/{result.summary.totalPoints}
              </div>
            </div>
            <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/40 px-2 py-1">
              <div className="text-[var(--ml-text-muted)]">Max κ₂(T̃)</div>
              <div className="font-mono font-semibold text-[var(--ml-text-primary)]">
                {fmtNum(result.summary.maxFixtureConditionNumber, 2)}
              </div>
            </div>
            <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/40 px-2 py-1">
              <div className="text-[var(--ml-text-muted)]">Max Residual</div>
              <div className="font-mono font-semibold text-[var(--ml-text-primary)]">
                {fmtNum(result.summary.maxRecascadeResidual, 2)}
              </div>
            </div>
            <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/40 px-2 py-1">
              <div className="text-[var(--ml-text-muted)]">Passive / Recip</div>
              <div className="font-mono font-semibold text-[var(--ml-text-primary)]">
                {result.summary.passiveCount}P·{result.summary.nonPassiveCount}NP / {result.summary.reciprocalCount}R
              </div>
            </div>
          </div>

          {/* Comparison chart controls */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              {(['s21', 's11', 's12', 's22'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setCompareParam(p)}
                  className={`rounded border px-1.5 py-0.5 font-mono text-[9.5px] font-semibold uppercase ${
                    compareParam === p
                      ? 'border-[var(--ml-accent-primary)] bg-[var(--ml-accent-primary)]/15 text-[var(--ml-text-primary)]'
                      : 'border-[var(--ml-border-subtle)] text-[var(--ml-text-secondary)]'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1">
              {(['mag', 'phase'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setChartView(v)}
                  className={`rounded border px-1.5 py-0.5 text-[9.5px] font-semibold ${
                    chartView === v
                      ? 'border-[var(--ml-accent-primary)] bg-[var(--ml-accent-primary)]/15 text-[var(--ml-text-primary)]'
                      : 'border-[var(--ml-border-subtle)] text-[var(--ml-text-secondary)]'
                  }`}
                >
                  {v === 'mag' ? 'Mag (dB)' : 'Phase (°)'}
                </button>
              ))}
            </div>
          </div>

          {/* SVG Plot */}
          {chartData && (
            <div className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/25 p-1.5">
              <svg viewBox={`0 0 ${chartW} ${chartH}`} className="h-auto w-full" role="img" aria-label={`Measured vs de-embedded ${compareParam.toUpperCase()} plot`}>
                <rect x={padL} y={padT} width={plotW} height={plotH} fill="none" stroke="currentColor" strokeOpacity="0.16" />
                <line x1={chartData.cursorX} y1={padT} x2={chartData.cursorX} y2={padT + plotH} stroke="#64748b" strokeDasharray="3 2" strokeWidth="1" />
                <path d={chartData.measPath} fill="none" stroke="#94a3b8" strokeDasharray="4 2" strokeWidth="1.6" />
                <path d={chartData.dutPath} fill="none" stroke="#0ea5e9" strokeWidth="2" />
                <text x={padL - 4} y={padT + 8} textAnchor="end" fontSize="8" fill="currentColor" opacity="0.7">
                  {fmtNum(chartData.maxY, 1)}
                </text>
                <text x={padL - 4} y={padT + plotH} textAnchor="end" fontSize="8" fill="currentColor" opacity="0.7">
                  {fmtNum(chartData.minY, 1)}
                </text>
                <text x={padL} y={chartH - 5} fontSize="8" fill="currentColor" opacity="0.7">
                  {fmtFreq(chartData.minX)}
                </text>
                <text x={chartW - padR} y={chartH - 5} textAnchor="end" fontSize="8" fill="currentColor" opacity="0.7">
                  {fmtFreq(chartData.maxX)}
                </text>
              </svg>
              <div className="flex items-center gap-3 px-1 text-[9px] text-[var(--ml-text-secondary)]">
                <span className="inline-flex items-center gap-1">
                  <span className="inline-block h-0.5 w-3 border-t-2 border-dashed border-slate-400" /> Original Measured
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="inline-block h-0.5 w-3 bg-sky-500" /> De-Embedded DUT
                </span>
              </div>
            </div>
          )}

          {/* Frequency selector & point inspector */}
          {activePt && (
            <div className="space-y-1.5 rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/30 p-2 text-[9.5px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[var(--ml-text-primary)]">
                  f = {fmtFreq(activePt.frequencyHz)}
                </span>
                {statusBadge(activePt.status)}
              </div>
              {result.points.length > 1 && (
                <input
                  type="range"
                  aria-label="Inspect frequency index"
                  min={0}
                  max={result.points.length - 1}
                  value={safeIdx}
                  onChange={(e) => setFreqIdx(Number(e.target.value))}
                  className="w-full accent-[var(--ml-accent-primary)]"
                />
              )}
              <table className="w-full border-collapse font-mono text-[9.5px]">
                <thead>
                  <tr className="border-b border-[var(--ml-border-subtle)] text-left text-[var(--ml-text-muted)]">
                    <th className="py-0.5">Param</th>
                    <th className="py-0.5 text-right">Measured (dB)</th>
                    <th className="py-0.5 text-right">DUT (dB)</th>
                    <th className="py-0.5 text-right">Δ (dB)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="py-0.5 font-semibold">S21</td>
                    <td className="py-0.5 text-right">{fmtNum(activePt.metrics.measuredS21Db, 2)}</td>
                    <td className="py-0.5 text-right">{fmtNum(activePt.metrics.dutS21Db, 2)}</td>
                    <td className="py-0.5 text-right">{fmtNum(activePt.metrics.deltaS21Db, 2)}</td>
                  </tr>
                  <tr>
                    <td className="py-0.5 font-semibold">S11</td>
                    <td className="py-0.5 text-right">{fmtNum(activePt.metrics.measuredS11Db, 2)}</td>
                    <td className="py-0.5 text-right">{fmtNum(activePt.metrics.dutS11Db, 2)}</td>
                    <td className="py-0.5 text-right">{fmtNum(activePt.metrics.deltaS11Db, 2)}</td>
                  </tr>
                  <tr>
                    <td className="py-0.5 font-semibold">S12</td>
                    <td className="py-0.5 text-right">{fmtNum(activePt.metrics.measuredS12Db, 2)}</td>
                    <td className="py-0.5 text-right">{fmtNum(activePt.metrics.dutS12Db, 2)}</td>
                    <td className="py-0.5 text-right">—</td>
                  </tr>
                  <tr>
                    <td className="py-0.5 font-semibold">S22</td>
                    <td className="py-0.5 text-right">{fmtNum(activePt.metrics.measuredS22Db, 2)}</td>
                    <td className="py-0.5 text-right">{fmtNum(activePt.metrics.dutS22Db, 2)}</td>
                    <td className="py-0.5 text-right">—</td>
                  </tr>
                </tbody>
              </table>
              {activePt.referenceComparison && (
                <div className="rounded border border-sky-500/30 bg-sky-500/10 px-2 py-1 text-[9px] text-[var(--ml-text-primary)]">
                  <strong>Verification vs. Known DUT:</strong> max |ΔS| ={' '}
                  <span className="font-mono">{fmtNum(activePt.referenceComparison.maxAbsError, 3)}</span> · Frobenius error ={' '}
                  <span className="font-mono">{fmtNum(activePt.referenceComparison.frobeniusError, 3)}</span>
                </div>
              )}
              {activePt.failureReason && (
                <div className="text-[9.5px] text-rose-700 dark:text-rose-300">
                  Failure: {activePt.failureReason}
                </div>
              )}
              {activePt.warnings.length > 0 && (
                <div className="space-y-0.5 text-[9px] text-amber-800 dark:text-amber-300">
                  {activePt.warnings.map((w, i) => (
                    <p key={i}>⚠ {w}</p>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Dataset-level diagnostics */}
          {result.diagnostics.length > 0 && (
            <details className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-2 py-1 text-[9.5px] text-amber-900 dark:text-amber-200">
              <summary className="cursor-pointer font-semibold">
                Diagnostics &amp; Conditioning Warnings ({result.diagnostics.length})
              </summary>
              <ul className="mt-1 space-y-0.5 pl-3">
                {result.diagnostics.slice(0, 12).map((d, i) => (
                  <li key={i}>
                    {d.frequencyHz ? `[${fmtFreq(d.frequencyHz)}] ` : ''}{d.message}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </section>
  );
};
