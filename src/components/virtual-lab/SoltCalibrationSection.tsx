import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileCode2,
  FileJson,
  FileText,
  Play,
  SlidersHorizontal,
  Upload,
  XCircle,
} from 'lucide-react';
import {
  SOLT_ERROR_MODEL_CONVENTION,
  SOLT_RECORD_SCHEMA_V1,
  type SoltCalibrationSolution,
  type SoltDutCorrectionResult,
  type SoltIsolationMode,
  type SoltPointStatus,
  type SoltUncertaintyResult,
} from '../../types/virtualLabCalibration';
import type { TwoPortDataset } from '../../types/virtualLabSParameters';
import {
  createSyntheticSoltDemoBundle,
  solveSoltCalibration,
} from '../../features/virtual-lab/soltCalibration';
import {
  applySoltCorrection,
  propagateSoltUncertainty,
} from '../../features/virtual-lab/soltCorrection';
import {
  buildSoltRecordV1,
  buildSoltReportData,
  exportSoltRecordV1Json,
  formatSoltReportCsv,
  formatSoltReportHtml,
} from '../../features/virtual-lab/soltReports';
import {
  downloadTouchstoneS2P,
  exportTouchstoneS2P,
  parseTouchstoneS2P,
} from '../../features/virtual-lab/touchstone';
import { parseTouchstoneV2 } from '../../features/virtual-lab/touchstoneV2';
import { complexMag, complexPhaseDeg } from '../../features/virtual-lab/complexImpedance';

type CompareParam = 's21' | 's11' | 's12' | 's22';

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
  if (hz >= 1e9) return `${(hz / 1e9).toFixed(2)} GHz`;
  if (hz >= 1e6) return `${(hz / 1e6).toFixed(1)} MHz`;
  return `${hz.toFixed(0)} Hz`;
}

function fmtDb(mag: number): string {
  return mag > 1e-15 ? `${(20 * Math.log10(mag)).toFixed(2)} dB` : '−∞';
}

function parseAutoTouchstone(text: string, filename: string): { ok: true; dataset: TwoPortDataset } | { ok: false; error: string } {
  const isV2 = /^\[version\]/im.test(text);
  if (isV2) {
    const res = parseTouchstoneV2(text, { filename });
    if (res.ok && res.networkDataset) return { ok: true, dataset: res.networkDataset };
    return { ok: false, error: res.diagnostics.find((d) => d.severity === 'error')?.message ?? 'Invalid Touchstone v2 file.' };
  }
  const res = parseTouchstoneS2P(text, { filename });
  if (res.ok && res.dataset) return { ok: true, dataset: res.dataset };
  return { ok: false, error: res.diagnostics.find((d) => d.severity === 'error')?.message ?? 'Invalid Touchstone v1 file.' };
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

function badge(status: SoltPointStatus) {
  const cls =
    status === 'valid'
      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
      : status === 'ill-conditioned'
        ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
        : 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300';
  const Icon =
    status === 'valid' ? CheckCircle2 : status === 'ill-conditioned' ? AlertTriangle : XCircle;
  return (
    <span className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[9px] font-semibold uppercase ${cls}`}>
      <Icon className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
      {status}
    </span>
  );
}

export const SoltCalibrationSection: React.FC = () => {
  const [kitKind, setKitKind] = useState<'non-ideal' | 'ideal'>('non-ideal');
  const [isolationMode, setIsolationMode] = useState<SoltIsolationMode>('measured-isolation');
  const [selectedFreqIdx, setSelectedFreqIdx] = useState(4);
  const [compareParam, setCompareParam] = useState<CompareParam>('s21');
  const [importedThru, setImportedThru] = useState<TwoPortDataset | null>(null);
  const [importedIso, setImportedIso] = useState<TwoPortDataset | null>(null);
  const [importedDut, setImportedDut] = useState<TwoPortDataset | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [uncertaintyRes, setUncertaintyRes] = useState<SoltUncertaintyResult | null>(null);
  const [stdNoise, setStdNoise] = useState(0.002);
  const [dutNoise, setDutNoise] = useState(0.003);

  const thruRef = useRef<HTMLInputElement>(null);
  const isoRef = useRef<HTMLInputElement>(null);
  const dutRef = useRef<HTMLInputElement>(null);

  const demo = useMemo(() => createSyntheticSoltDemoBundle(kitKind), [kitKind]);

  const effectiveMeasurements = useMemo(
    () => ({
      ...demo.measurements,
      thruMeasurement: importedThru ?? demo.measurements.thruMeasurement,
      isolationMeasurement:
        isolationMode === 'measured-isolation'
          ? importedIso ?? demo.measurements.isolationMeasurement
          : null,
      isolationMode,
    }),
    [demo, importedThru, importedIso, isolationMode]
  );

  const effectiveDut = importedDut ?? demo.measuredDutDataset;

  const solution: SoltCalibrationSolution = useMemo(
    () => solveSoltCalibration({ kit: demo.kit, measurements: effectiveMeasurements }),
    [demo.kit, effectiveMeasurements]
  );

  const correction: SoltDutCorrectionResult = useMemo(
    () => applySoltCorrection({ calibration: solution, rawDutDataset: effectiveDut }),
    [solution, effectiveDut]
  );

  const safeIdx = Math.min(Math.max(0, selectedFreqIdx), Math.max(0, solution.points.length - 1));
  const activePt = solution.points[safeIdx] ?? null;

  const handleFileImport = (
    file: File | undefined,
    target: 'thru' | 'iso' | 'dut'
  ) => {
    if (!file) return;
    setImportError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const parsed = parseAutoTouchstone(text, file.name);
      if (!parsed.ok) {
        setImportError(`${target.toUpperCase()} import failed: ${parsed.error}`);
        return;
      }
      if (target === 'thru') setImportedThru(parsed.dataset);
      else if (target === 'iso') setImportedIso(parsed.dataset);
      else setImportedDut(parsed.dataset);
    };
    reader.readAsText(file);
  };

  const runOptionalUncertainty = () => {
    const res = propagateSoltUncertainty({
      kit: demo.kit,
      measurements: effectiveMeasurements,
      rawDutDataset: effectiveDut,
      standardMeasReImStd: stdNoise,
      dutMeasReImStd: dutNoise,
      sampleCount: 80,
      seed: 42,
      frequencyIndices: [safeIdx],
    });
    setUncertaintyRes(res);
  };

  const handleExportS2p = () => {
    if (!correction.correctedDataset) return;
    const out = exportTouchstoneS2P(correction.correctedDataset, {
      format: 'RI',
      frequencyUnit: 'GHz',
      comments: [
        `SOLT Corrected using ${SOLT_ERROR_MODEL_CONVENTION} (${solution.completeness})`,
        `Kit: ${demo.kit.name} v${demo.kit.version}`,
      ],
    });
    if (out.ok) downloadTouchstoneS2P('solt-corrected-dut.s2p', out.content);
  };

  const handleExportCsv = () => {
    const report = buildSoltReportData({
      title: 'Two-Port SOLT Calibration & DUT Correction Report',
      kit: demo.kit,
      solution,
      correction,
      uncertainty: uncertaintyRes,
    });
    triggerDownload('solt-calibration-report.csv', formatSoltReportCsv(report), 'text/csv;charset=utf-8');
  };

  const handleExportHtml = () => {
    const report = buildSoltReportData({
      title: 'Two-Port SOLT Calibration & DUT Correction Report',
      kit: demo.kit,
      solution,
      correction,
      uncertainty: uncertaintyRes,
    });
    triggerDownload('solt-calibration-report.html', formatSoltReportHtml(report), 'text/html;charset=utf-8');
  };

  const handleExportJson = () => {
    const record = buildSoltRecordV1({
      kit: demo.kit,
      solution,
      notes: [`Schema: ${SOLT_RECORD_SCHEMA_V1}`],
    });
    triggerDownload('solt-calibration-record.json', exportSoltRecordV1Json(record), 'application/json;charset=utf-8');
  };

  // Chart geometry for Raw vs Corrected DUT
  const chartW = 540;
  const chartH = 148;
  const padL = 44;
  const padR = 14;
  const padT = 14;
  const padB = 22;
  const freqs = correction.points.map((p) => p.frequencyHz);
  const rawDb = correction.points.map((p) => {
    const m = complexMag(p.rawS[compareParam]);
    return m > 1e-15 ? 20 * Math.log10(m) : null;
  });
  const corrDb = correction.points.map((p) => {
    if (!p.correctedS) return null;
    const m = complexMag(p.correctedS[compareParam]);
    return m > 1e-15 ? 20 * Math.log10(m) : null;
  });
  const allVals = [...rawDb, ...corrDb].filter((v): v is number => v !== null && Number.isFinite(v));
  const minY = allVals.length ? Math.floor(Math.min(...allVals) - 2) : -25;
  const maxY = allVals.length ? Math.ceil(Math.max(...allVals) + 2) : 5;
  const minX = freqs[0] ?? 0;
  const maxX = freqs[freqs.length - 1] ?? 1;
  const toX = (f: number) => padL + ((f - minX) / Math.max(maxX - minX, 1)) * (chartW - padL - padR);
  const toY = (db: number) => padT + ((maxY - db) / Math.max(maxY - minY, 1)) * (chartH - padT - padB);

  return (
    <details className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] text-[11px] text-[var(--ml-text-primary)]">
      <summary className="flex cursor-pointer items-center justify-between gap-2 px-3 py-2 font-semibold select-none hover:bg-[var(--ml-bg-subtle)]/60">
        <span className="inline-flex items-center gap-1.5">
          <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--ml-accent-primary)]" aria-hidden="true" />
          Two-Port SOLT Calibration &amp; Error Correction
          <span className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)] px-1.5 py-0.5 text-[9px] font-medium text-[var(--ml-text-secondary)]">
            {solution.completeness === 'full-12-term-measured-isolation' ? '12-Term' : '10-Term'}
          </span>
        </span>
        <span className="text-[10px] font-normal text-[var(--ml-text-secondary)]">
          {SOLT_ERROR_MODEL_CONVENTION}
        </span>
      </summary>

      <div className="space-y-3 border-t border-[var(--ml-border-subtle)] px-3 py-2.5">
        {/* Controls */}
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-0.5">
            <span className="text-[9.5px] font-medium text-[var(--ml-text-secondary)]">Calibration Kit</span>
            <select
              value={kitKind}
              onChange={(e) => {
                setKitKind(e.target.value as 'non-ideal' | 'ideal');
                setUncertaintyRes(null);
              }}
              className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-base)] px-2 py-1 text-[10.5px]"
            >
              <option value="non-ideal">Non-Ideal 3.5 mm Demo (Educational)</option>
              <option value="ideal">Ideal SOLT Kit (Educational)</option>
            </select>
          </label>

          <label className="flex flex-col gap-0.5">
            <span className="text-[9.5px] font-medium text-[var(--ml-text-secondary)]">Isolation Model</span>
            <select
              value={isolationMode}
              onChange={(e) => setIsolationMode(e.target.value as SoltIsolationMode)}
              className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-base)] px-2 py-1 text-[10.5px]"
            >
              <option value="measured-isolation">Measured Isolation (Full 12-Term)</option>
              <option value="assumed-zero-10-term">Assumed Zero (10-Term)</option>
            </select>
          </label>

          <label className="flex flex-col gap-0.5">
            <span className="text-[9.5px] font-medium text-[var(--ml-text-secondary)]">Inspect Frequency</span>
            <select
              value={safeIdx}
              onChange={(e) => {
                setSelectedFreqIdx(Number(e.target.value));
                setUncertaintyRes(null);
              }}
              className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-base)] px-2 py-1 font-mono text-[10.5px]"
            >
              {solution.points.map((pt, i) => (
                <option key={pt.frequencyHz} value={i}>
                  {fmtFreq(pt.frequencyHz)} ({pt.status})
                </option>
              ))}
            </select>
          </label>

          <div className="flex flex-wrap items-center gap-1.5">
            <input ref={thruRef} type="file" accept=".s2p,.txt" aria-label="Import Thru standard Touchstone .s2p file" className="hidden" onChange={(e) => handleFileImport(e.target.files?.[0], 'thru')} />
            <input ref={isoRef} type="file" accept=".s2p,.txt" aria-label="Import Isolation measurement Touchstone .s2p file" className="hidden" onChange={(e) => handleFileImport(e.target.files?.[0], 'iso')} />
            <input ref={dutRef} type="file" accept=".s2p,.txt" aria-label="Import measured DUT Touchstone .s2p file" className="hidden" onChange={(e) => handleFileImport(e.target.files?.[0], 'dut')} />
            <button type="button" onClick={() => thruRef.current?.click()} className="inline-flex items-center gap-1 rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)] px-2 py-1 text-[10px] hover:bg-[var(--ml-bg-base)]">
              <Upload className="h-3 w-3" aria-hidden="true" /> Thru .s2p
            </button>
            <button type="button" onClick={() => isoRef.current?.click()} className="inline-flex items-center gap-1 rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)] px-2 py-1 text-[10px] hover:bg-[var(--ml-bg-base)]">
              <Upload className="h-3 w-3" aria-hidden="true" /> Iso .s2p
            </button>
            <button type="button" onClick={() => dutRef.current?.click()} className="inline-flex items-center gap-1 rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)] px-2 py-1 text-[10px] hover:bg-[var(--ml-bg-base)]">
              <Upload className="h-3 w-3" aria-hidden="true" /> DUT .s2p
            </button>
          </div>
        </div>

        {demo.kit.isEducationalPreset && (
          <p className="rounded border border-amber-500/30 bg-amber-500/5 px-2.5 py-1 text-[9.5px] text-amber-800 dark:text-amber-200">
            Educational demo preset active: standard parameters and default measurements are illustrative only (not a laboratory calibration certificate).
          </p>
        )}

        {importError && (
          <div className="rounded border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-[10px] text-rose-700 dark:text-rose-300">
            {importError}
          </div>
        )}

        {(!solution.ok || !correction.ok) && (
          <div className="rounded border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-[10px] text-rose-700 dark:text-rose-300">
            {solution.fatalError ?? correction.fatalError}
          </div>
        )}

        {/* Active frequency summary & error terms */}
        {activePt && (
          <div className="space-y-2 rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/40 p-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {badge(activePt.status)}
                <span className="font-mono text-[10.5px] font-semibold">{fmtFreq(activePt.frequencyHz)}</span>
                <span className="text-[10px] text-[var(--ml-text-secondary)]">
                  max κ₂ = {activePt.conditioning.maxKappa2?.toFixed(2) ?? '—'} · P1 RMS res = {activePt.residuals.port1Rms?.toExponential(2) ?? '—'} · P2 RMS res = {activePt.residuals.port2Rms?.toExponential(2) ?? '—'}
                </span>
              </div>
              <span className="text-[9.5px] text-[var(--ml-text-secondary)]">
                Z₀ = {solution.referenceImpedanceOhm} Ω · {solution.validCount}/{solution.points.length} valid
              </span>
            </div>

            {activePt.errorTerms && (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse font-mono text-[9.5px]">
                  <thead>
                    <tr className="border-b border-[var(--ml-border-subtle)] text-[var(--ml-text-secondary)]">
                      <th className="py-1 text-left">Term</th>
                      <th className="py-1 text-right">Forward</th>
                      <th className="py-1 text-right">Reverse</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      ['Directivity (E_D)', activePt.errorTerms.edf, activePt.errorTerms.edr],
                      ['Source Match (E_S)', activePt.errorTerms.esf, activePt.errorTerms.esr],
                      ['Refl. Tracking (E_R)', activePt.errorTerms.erf, activePt.errorTerms.err],
                      ['Load Match (E_L)', activePt.errorTerms.elf, activePt.errorTerms.elr],
                      ['Trans. Tracking (E_T)', activePt.errorTerms.etf, activePt.errorTerms.etr],
                      ['Isolation (E_X)', activePt.errorTerms.exf, activePt.errorTerms.exr],
                    ].map(([label, fVal, rVal]) => (
                      <tr key={String(label)} className="border-b border-[var(--ml-border-subtle)]/50">
                        <td className="py-0.5 font-sans text-[var(--ml-text-secondary)]">{label as string}</td>
                        <td className="py-0.5 text-right">
                          {fmtDb(complexMag(fVal as { re: number; im: number }))} ∠{complexPhaseDeg(fVal as { re: number; im: number }).toFixed(1)}°
                        </td>
                        <td className="py-0.5 text-right">
                          {fmtDb(complexMag(rVal as { re: number; im: number }))} ∠{complexPhaseDeg(rVal as { re: number; im: number }).toFixed(1)}°
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Raw vs Corrected DUT chart */}
        {correction.points.length > 0 && (
          <div className="space-y-1.5 rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-base)] p-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10.5px] font-semibold">Raw vs. Coupled SOLT Corrected DUT</span>
              <div className="flex items-center gap-1">
                {(['s21', 's11', 's12', 's22'] as CompareParam[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setCompareParam(p)}
                    className={`rounded px-1.5 py-0.5 text-[9.5px] font-semibold uppercase ${
                      compareParam === p
                        ? 'bg-[var(--ml-accent-primary)] text-white'
                        : 'border border-[var(--ml-border-subtle)] text-[var(--ml-text-secondary)]'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
            <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full" role="img" aria-label="Raw vs SOLT Corrected S-parameter magnitude">
              {[0, 0.5, 1].map((t) => {
                const y = padT + t * (chartH - padT - padB);
                const dbVal = maxY - t * (maxY - minY);
                return (
                  <g key={t}>
                    <line x1={padL} y1={y} x2={chartW - padR} y2={y} stroke="var(--ml-border-subtle)" strokeWidth="0.7" />
                    <text x={padL - 5} y={y + 3} textAnchor="end" fontSize="9" fill="var(--ml-text-secondary)">
                      {dbVal.toFixed(0)} dB
                    </text>
                  </g>
                );
              })}
              <path d={buildSegmentedPath(freqs, rawDb, toX, toY)} fill="none" stroke="#94a3b8" strokeWidth="1.6" strokeDasharray="4,3" />
              <path d={buildSegmentedPath(freqs, corrDb, toX, toY)} fill="none" stroke="var(--ml-accent-primary)" strokeWidth="2" />
              <text x={padL} y={chartH - 5} fontSize="9" fill="var(--ml-text-secondary)">{fmtFreq(minX)}</text>
              <text x={chartW - padR} y={chartH - 5} textAnchor="end" fontSize="9" fill="var(--ml-text-secondary)">{fmtFreq(maxX)}</text>
            </svg>
            <div className="flex items-center gap-3 text-[9.5px] text-[var(--ml-text-secondary)]">
              <span className="inline-flex items-center gap-1"><span className="inline-block h-0.5 w-3 border-t border-dashed border-slate-400" /> Raw Uncalibrated</span>
              <span className="inline-flex items-center gap-1"><span className="inline-block h-0.5 w-3 bg-[var(--ml-accent-primary)]" /> Coupled SOLT Corrected</span>
            </div>
          </div>
        )}

        {/* Optional End-to-End Uncertainty Propagation */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/30 px-2.5 py-2">
          <div className="flex flex-wrap items-center gap-2 text-[10px]">
            <span className="font-semibold">Optional Uncertainty (Actual Solver):</span>
            <label className="inline-flex items-center gap-1">
              Std σ
              <input type="number" step="0.001" min="0" value={stdNoise} onChange={(e) => setStdNoise(Math.max(0, Number(e.target.value) || 0))} className="w-16 rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-base)] px-1 py-0.5 font-mono text-[10px]" />
            </label>
            <label className="inline-flex items-center gap-1">
              DUT σ
              <input type="number" step="0.001" min="0" value={dutNoise} onChange={(e) => setDutNoise(Math.max(0, Number(e.target.value) || 0))} className="w-16 rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-base)] px-1 py-0.5 font-mono text-[10px]" />
            </label>
            <button type="button" onClick={runOptionalUncertainty} className="inline-flex items-center gap-1 rounded bg-[var(--ml-accent-primary)] px-2 py-1 text-[10px] font-semibold text-white">
              <Play className="h-3 w-3" /> Propagate (n=80)
            </button>
          </div>
          {uncertaintyRes && uncertaintyRes.points[0] && (
            <span className="font-mono text-[9.5px] text-[var(--ml-text-secondary)]">
              u(|S21|)={uncertaintyRes.points[0].dutS21MagStdDev?.toFixed(4) ?? '—'} · u(|S11|)={uncertaintyRes.points[0].dutS11MagStdDev?.toFixed(4) ?? '—'} · valid {uncertaintyRes.points[0].validCount}/{uncertaintyRes.sampleCount}
            </span>
          )}
        </div>

        {/* Standard Reference Planes & Notes */}
        <details className="rounded border border-[var(--ml-border-subtle)] px-2.5 py-1.5 text-[10px] text-[var(--ml-text-secondary)]">
          <summary className="cursor-pointer font-semibold text-[var(--ml-text-primary)]">
            Standard Reference Planes &amp; Scientific Limitations
          </summary>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {demo.kit.port1Standards.map((s) => (
              <li key={s.id}><strong>{s.label}:</strong> {s.referencePlaneNote}</li>
            ))}
            <li><strong>{demo.kit.thruStandard.label}:</strong> {demo.kit.thruStandard.referencePlaneNote}</li>
            <li>Residuals confirm fit to the standard models — they do <strong>not</strong> guarantee physical accuracy or calibration traceability.</li>
          </ul>
        </details>

        {/* Export actions */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" disabled={!correction.correctedDataset} onClick={handleExportS2p} className="inline-flex items-center gap-1 rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)] px-2 py-1 text-[10px] font-medium disabled:opacity-50">
            <FileCode2 className="h-3 w-3" /> Export Corrected .s2p
          </button>
          <button type="button" onClick={handleExportCsv} className="inline-flex items-center gap-1 rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)] px-2 py-1 text-[10px] font-medium">
            <Download className="h-3 w-3" /> CSV Report
          </button>
          <button type="button" onClick={handleExportHtml} className="inline-flex items-center gap-1 rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)] px-2 py-1 text-[10px] font-medium">
            <FileText className="h-3 w-3" /> HTML Report
          </button>
          <button type="button" onClick={handleExportJson} className="inline-flex items-center gap-1 rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)] px-2 py-1 text-[10px] font-medium">
            <FileJson className="h-3 w-3" /> Record JSON v1
          </button>
        </div>
      </div>
    </details>
  );
};
