import React, { useMemo, useRef, useState } from 'react';
import {
  Network,
  Upload,
  Download,
  FileCode2,
  FileText,
  GitMerge,
  CheckCircle2,
  XCircle,
  AlertTriangle,
} from 'lucide-react';
import type {
  MultiportCheckStatus,
  MultiportInterconnectionResult,
  MultiportNetworkDataset,
} from '../../types/virtualLabMultiport';
import type { TouchstoneDataFormat, TouchstoneFrequencyUnit } from '../../types/virtualLabSParameters';
import { createMultiportPresets } from '../../features/virtual-lab/multiportSParameters';
import { interconnectMultiportNetworks } from '../../features/virtual-lab/multiportInterconnection';
import {
  exportMultiportTouchstoneV1,
  exportMultiportTouchstoneV2,
  parseMultiportTouchstoneAuto,
} from '../../features/virtual-lab/touchstoneMultiport';
import {
  buildMultiportReportData,
  formatMultiportReportCsv,
  formatMultiportReportHtml,
} from '../../features/virtual-lab/multiportReports';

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

function fmtVal(v: number | null, digits = 3): string {
  if (v === null || Number.isNaN(v)) return '—';
  if (!Number.isFinite(v)) return v > 0 ? '+∞' : '−∞';
  if (Math.abs(v) < 1e-12) return '0';
  return Math.abs(v) < 1e-3 || Math.abs(v) >= 1e5 ? v.toExponential(2) : v.toFixed(digits);
}

function statusPill(label: string, status: MultiportCheckStatus, detail?: string) {
  const color =
    status === 'pass'
      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
      : status === 'fail'
        ? 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'
        : 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300';
  const Icon = status === 'pass' ? CheckCircle2 : status === 'fail' ? XCircle : AlertTriangle;
  return (
    <div
      className={`flex items-center gap-1 rounded border px-1.5 py-1 text-[9.5px] font-semibold ${color}`}
      title={detail}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{label}:</span>
      <span className="uppercase">{status}</span>
    </div>
  );
}

const TRACE_COLORS = ['#0ea5e9', '#10b981', '#f59e0b', '#a855f7'];

export const MultiportAnalysisSection: React.FC = () => {
  const initialPresets = useMemo(() => createMultiportPresets(), []);
  const [datasets, setDatasets] = useState<MultiportNetworkDataset[]>(initialPresets);
  const [selectedId, setSelectedId] = useState<string>(initialPresets[0].id);
  const [freqIdx, setFreqIdx] = useState<number>(Math.floor(initialPresets[0].points.length / 2));
  const [selectedPort, setSelectedPort] = useState<number>(1);
  const [importError, setImportError] = useState<string | null>(null);
  const [importInfo, setImportInfo] = useState<string | null>(null);
  const [exportVersion, setExportVersion] = useState<'1.0' | '2.0'>('2.0');
  const [exportFormat, setExportFormat] = useState<TouchstoneDataFormat>('RI');
  const [exportFreqUnit, setExportFreqUnit] = useState<TouchstoneFrequencyUnit>('GHz');
  const [chartMode, setChartMode] = useState<'mag' | 'phase'>('mag');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Interconnection state
  const [netAId, setNetAId] = useState<string>(initialPresets[0].id);
  const [portA, setPortA] = useState<number>(2);
  const [netBId, setNetBId] = useState<string>(initialPresets[0].id);
  const [portB, setPortB] = useState<number>(1);
  const [interconnResult, setInterconnResult] = useState<MultiportInterconnectionResult | null>(null);

  const activeDataset = datasets.find((d) => d.id === selectedId) ?? datasets[0];
  const safeFreqIdx = Math.min(freqIdx, Math.max(0, activeDataset.points.length - 1));
  const activePoint = activeDataset.points[safeFreqIdx] ?? null;
  const safeSelectedPort = Math.min(selectedPort, activeDataset.portCount);

  const netA = datasets.find((d) => d.id === netAId) ?? datasets[0];
  const netB = datasets.find((d) => d.id === netBId) ?? datasets[0];

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    setImportError(null);
    setImportInfo(null);
    const text = await file.text();
    const res = parseMultiportTouchstoneAuto(text, { filename: file.name });
    if (!res.ok || !res.dataset) {
      setImportError(
        res.diagnostics.map((d) => `${d.line ? `L${d.line}: ` : ''}${d.message}`).join(' | ') ||
          'Failed to parse Touchstone file.'
      );
      return;
    }
    const imported = res.dataset;
    setDatasets((prev) => {
      const next = prev.filter((d) => d.id !== imported.id);
      return [imported, ...next];
    });
    setSelectedId(imported.id);
    setFreqIdx(0);
    setSelectedPort(1);
    setImportInfo(
      `Imported ${file.name} (v${res.version}, ${imported.portCount}-port, ${imported.points.length} pts).`
    );
  };

  const handleExportTouchstone = () => {
    const res =
      exportVersion === '1.0'
        ? exportMultiportTouchstoneV1(activeDataset, {
            format: exportFormat,
            frequencyUnit: exportFreqUnit,
          })
        : exportMultiportTouchstoneV2(activeDataset, {
            format: exportFormat,
            frequencyUnit: exportFreqUnit,
          });
    if (!res.ok) {
      setImportError(res.error ?? 'Touchstone export failed.');
      return;
    }
    setImportError(null);
    triggerDownload(res.filename, res.content, 'text/plain');
  };

  const handleRunInterconnection = () => {
    // Instantiate distinct network IDs if connecting two copies of the same preset
    const aNet: MultiportNetworkDataset = { ...netA, id: `A__${netA.id}` };
    const bNet: MultiportNetworkDataset = { ...netB, id: `B__${netB.id}` };
    const pA = Math.min(portA, aNet.portCount);
    const pB = Math.min(portB, bNet.portCount);

    const externalPorts: Array<{
      externalPortNumber: number;
      label: string;
      source: { networkId: string; portNumber: number };
    }> = [];
    let extIdx = 1;
    for (let p = 1; p <= aNet.portCount; p += 1) {
      if (p === pA) continue;
      externalPorts.push({
        externalPortNumber: extIdx++,
        label: `A:P${p}`,
        source: { networkId: aNet.id, portNumber: p },
      });
    }
    for (let p = 1; p <= bNet.portCount; p += 1) {
      if (p === pB) continue;
      externalPorts.push({
        externalPortNumber: extIdx++,
        label: `B:P${p}`,
        source: { networkId: bNet.id, portNumber: p },
      });
    }

    const res = interconnectMultiportNetworks({
      networks: [aNet, bNet],
      config: {
        id: `conn-${Date.now().toString(36)}`,
        name: `${netA.name} (P${pA}) ↔ ${netB.name} (P${pB})`,
        internalConnections: [
          {
            id: 'j1',
            from: { networkId: aNet.id, portNumber: pA },
            to: { networkId: bNet.id, portNumber: pB },
          },
        ],
        externalPorts,
      },
    });
    setInterconnResult(res);
  };

  const handleLoadEquivalent = () => {
    if (!interconnResult?.ok || !interconnResult.equivalentNetwork) return;
    const eq = interconnResult.equivalentNetwork;
    setDatasets((prev) => [eq, ...prev.filter((d) => d.id !== eq.id)]);
    setSelectedId(eq.id);
    setFreqIdx(0);
    setSelectedPort(1);
  };

  const handleExportReport = (kind: 'csv' | 'html') => {
    const report = buildMultiportReportData({
      dataset: activeDataset,
      selectedFrequencyIndex: safeFreqIdx,
      interconnection: interconnResult,
    });
    const slug = activeDataset.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    if (kind === 'csv') {
      triggerDownload(`multiport-${slug}.csv`, formatMultiportReportCsv(report), 'text/csv');
    } else {
      triggerDownload(`multiport-${slug}.html`, formatMultiportReportHtml(report), 'text/html');
    }
  };

  // Compact SVG magnitude (dB) or phase (deg) plot for column = safeSelectedPort across frequency
  const svgChart = useMemo(() => {
    const pts = activeDataset.points;
    if (pts.length < 2) return null;
    const w = 360;
    const h = 110;
    const padL = 34;
    const padR = 10;
    const padT = 10;
    const padB = 20;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const fMin = pts[0].frequencyHz;
    const fMax = pts[pts.length - 1].frequencyHz;
    const fSpan = Math.max(1, fMax - fMin);
    const yMin = chartMode === 'mag' ? -40 : -180;
    const yMax = chartMode === 'mag' ? 5 : 180;
    const ticks = chartMode === 'mag' ? [-40, -20, 0] : [-180, -90, 0, 90, 180];

    const toX = (f: number) => padL + ((f - fMin) / fSpan) * plotW;
    const toY = (val: number) => {
      const clamped = Math.max(yMin, Math.min(yMax, val));
      return padT + ((yMax - clamped) / (yMax - yMin)) * plotH;
    };

    const colIdx = safeSelectedPort - 1;
    const traces = Array.from({ length: activeDataset.portCount }, (_, rIdx) => {
      const d = pts
        .map((p, i) => {
          const metric = p.entryMetrics[rIdx][colIdx];
          const val =
            chartMode === 'mag'
              ? (metric?.magnitudeDb ?? yMin)
              : (metric?.phaseDeg ?? 0);
          return `${i === 0 ? 'M' : 'L'}${toX(p.frequencyHz).toFixed(1)},${toY(val).toFixed(1)}`;
        })
        .join(' ');
      return { rIdx, color: TRACE_COLORS[rIdx % TRACE_COLORS.length], d };
    });

    return (
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-28 rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/20">
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={padL} y1={toY(tick)} x2={w - padR} y2={toY(tick)} stroke="currentColor" strokeOpacity="0.15" strokeDasharray="2 2" />
            <text x={padL - 4} y={toY(tick) + 3} fontSize="8" textAnchor="end" fill="currentColor" opacity="0.65">
              {tick}
            </text>
          </g>
        ))}
        {traces.map((t) => (
          <path key={t.rIdx} d={t.d} fill="none" stroke={t.color} strokeWidth="1.6" />
        ))}
        <text x={padL} y={h - 4} fontSize="8" fill="currentColor" opacity="0.65">
          {fmtFreq(fMin)}
        </text>
        <text x={w - padR} y={h - 4} fontSize="8" textAnchor="end" fill="currentColor" opacity="0.65">
          {fmtFreq(fMax)}
        </text>
      </svg>
    );
  }, [activeDataset, safeSelectedPort, chartMode]);

  return (
    <section
      className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-card)] p-2.5 space-y-2.5"
      aria-label="Multiport S-Parameter Analysis and Network Interconnection"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ml-text-primary)]">
            <Network className="h-3.5 w-3.5 text-[var(--ml-accent-primary)]" aria-hidden="true" />
            <span>Multiport S-Parameter Analysis &amp; Network Interconnection (2/3/4-Port)</span>
          </div>
          <p className="text-[9.5px] text-[var(--ml-text-secondary)]">
            Matrix-based passivity (σ_max(S) ≤ 1), reciprocity (||S − Sᵀ||_F), losslessness (||I − S†S||_F), Touchstone .s2p/.s3p/.s4p, and exact generalized scattering-wave interconnection.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <input
            ref={fileInputRef}
            type="file"
            accept=".s2p,.s3p,.s4p,.ts,text/plain"
            className="hidden"
            onChange={(e) => {
              void handleImportFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)] px-2 py-1 text-[9.5px] font-medium text-[var(--ml-text-primary)] cursor-pointer"
          >
            <Upload className="h-3 w-3" aria-hidden="true" />
            <span>Import .s2p/.s3p/.s4p</span>
          </button>
          <button
            type="button"
            onClick={() => handleExportReport('csv')}
            className="inline-flex items-center gap-1 rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)] px-2 py-1 text-[9.5px] font-medium text-[var(--ml-text-primary)] cursor-pointer"
          >
            <FileCode2 className="h-3 w-3" aria-hidden="true" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={() => handleExportReport('html')}
            className="inline-flex items-center gap-1 rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)] px-2 py-1 text-[9.5px] font-medium text-[var(--ml-text-primary)] cursor-pointer"
          >
            <FileText className="h-3 w-3" aria-hidden="true" />
            <span>HTML</span>
          </button>
        </div>
      </div>

      {importError && (
        <div className="rounded border border-rose-500/40 bg-rose-500/10 px-2 py-1 text-[9.5px] text-rose-700 dark:text-rose-300">
          {importError}
        </div>
      )}
      {importInfo && (
        <div className="rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 text-[9.5px] text-emerald-700 dark:text-emerald-300">
          {importInfo}
        </div>
      )}

      {/* Dataset, Frequency & Port controls */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
        <label className="flex flex-col gap-0.5 text-[9.5px] text-[var(--ml-text-secondary)]">
          <span>Active Multiport Network</span>
          <select
            value={activeDataset.id}
            onChange={(e) => {
              setSelectedId(e.target.value);
              setFreqIdx(0);
              setSelectedPort(1);
            }}
            className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-input)] px-1.5 py-1 text-[10px] text-[var(--ml-text-primary)]"
          >
            {datasets.map((d) => (
              <option key={d.id} value={d.id}>
                [{d.portCount}P] {d.name}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-0.5 text-[9.5px] text-[var(--ml-text-secondary)]">
          <span>Frequency Point</span>
          <select
            value={safeFreqIdx}
            onChange={(e) => setFreqIdx(Number(e.target.value))}
            className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-input)] px-1.5 py-1 text-[10px] text-[var(--ml-text-primary)]"
          >
            {activeDataset.points.map((p, idx) => (
              <option key={idx} value={idx}>
                {fmtFreq(p.frequencyHz)}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-0.5 text-[9.5px] text-[var(--ml-text-secondary)]">
          <span>Inspect Excitation Port</span>
          <select
            value={safeSelectedPort}
            onChange={(e) => setSelectedPort(Number(e.target.value))}
            className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-input)] px-1.5 py-1 text-[10px] text-[var(--ml-text-primary)]"
          >
            {activeDataset.ports.map((p) => (
              <option key={p.portNumber} value={p.portNumber}>
                P{p.portNumber}: {p.label} ({p.referenceImpedanceOhm} Ω)
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Property Status Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
        {statusPill(
          'Passivity',
          activePoint?.diagnostics.passivity.status ?? activeDataset.diagnostics.allPassive,
          activePoint?.diagnostics.passivity.reason
        )}
        {statusPill(
          'Reciprocity',
          activePoint?.diagnostics.reciprocity.status ?? activeDataset.diagnostics.allReciprocal,
          activePoint?.diagnostics.reciprocity.reason
        )}
        {statusPill(
          'Losslessness',
          activePoint?.diagnostics.losslessness.status ?? activeDataset.diagnostics.allLossless,
          activePoint?.diagnostics.losslessness.reason
        )}
      </div>

      {/* S-Matrix Inspector + Touchstone Export */}
      {activePoint && (
        <div className="space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[9.5px] text-[var(--ml-text-secondary)]">
            <span>
              <strong>S-Matrix at {fmtFreq(activePoint.frequencyHz)}</strong> · σ_max(S) ={' '}
              <span className="font-mono text-[var(--ml-text-primary)]">
                {fmtVal(activePoint.diagnostics.maxSingularValue, 5)}
              </span>{' '}
              · ||S−Sᵀ||_F ={' '}
              <span className="font-mono text-[var(--ml-text-primary)]">
                {fmtVal(activePoint.diagnostics.reciprocity.value, 4)}
              </span>{' '}
              · ||I−S†S||_F ={' '}
              <span className="font-mono text-[var(--ml-text-primary)]">
                {fmtVal(activePoint.diagnostics.losslessness.value, 4)}
              </span>
            </span>

            <div className="flex items-center gap-1">
              <select
                value={exportVersion}
                onChange={(e) => setExportVersion(e.target.value as '1.0' | '2.0')}
                className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-input)] px-1 py-0.5 text-[9px] text-[var(--ml-text-primary)]"
              >
                <option value="2.0">TS v2.0</option>
                <option value="1.0">TS v1.0</option>
              </select>
              <select
                value={exportFormat}
                onChange={(e) => setExportFormat(e.target.value as TouchstoneDataFormat)}
                className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-input)] px-1 py-0.5 text-[9px] text-[var(--ml-text-primary)]"
              >
                <option value="RI">RI</option>
                <option value="MA">MA</option>
                <option value="DB">DB</option>
              </select>
              <select
                value={exportFreqUnit}
                onChange={(e) => setExportFreqUnit(e.target.value as TouchstoneFrequencyUnit)}
                className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-input)] px-1 py-0.5 text-[9px] text-[var(--ml-text-primary)]"
              >
                <option value="Hz">Hz</option>
                <option value="kHz">kHz</option>
                <option value="MHz">MHz</option>
                <option value="GHz">GHz</option>
              </select>
              <button
                type="button"
                onClick={handleExportTouchstone}
                className="inline-flex items-center gap-0.5 rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)] px-1.5 py-0.5 text-[9px] font-medium text-[var(--ml-text-primary)] cursor-pointer"
              >
                <Download className="h-2.5 w-2.5" aria-hidden="true" />
                <span>.s{activeDataset.portCount}p</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[9.5px]">
              <thead>
                <tr className="border-b border-[var(--ml-border-subtle)] text-[var(--ml-text-primary)]">
                  <th className="py-1 pr-2 text-left">Out \ In</th>
                  {activeDataset.ports.map((p) => (
                    <th key={p.portNumber} className="py-1 px-1.5 text-right font-semibold">
                      P{p.portNumber} ({p.referenceImpedanceOhm} Ω)
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {activePoint.sMatrix.map((row, rIdx) => (
                  <tr key={rIdx} className="border-b border-[var(--ml-border-subtle)]/50">
                    <td className="py-1 pr-2 font-semibold text-[var(--ml-text-primary)]">
                      P{rIdx + 1}
                    </td>
                    {row.map((z, cIdx) => {
                      const m = activePoint.entryMetrics[rIdx][cIdx];
                      const isColHighlight = cIdx + 1 === safeSelectedPort;
                      return (
                        <td
                          key={cIdx}
                          className={`py-1 px-1.5 text-right font-mono ${isColHighlight ? 'bg-[var(--ml-accent-primary)]/10' : ''}`}
                        >
                          <div className="text-[var(--ml-text-primary)]">
                            {m.magnitudeDb !== null ? `${m.magnitudeDb.toFixed(2)} dB` : '−∞ dB'} ∠ {m.phaseDeg.toFixed(1)}°
                          </div>
                          <div className="text-[8.5px] text-[var(--ml-text-secondary)]">
                            {fmtVal(z.re, 3)} {z.im >= 0 ? '+' : '−'} j{fmtVal(Math.abs(z.im), 3)}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Magnitude / Phase sweep plot */}
      {svgChart && (
        <div className="space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[9px] text-[var(--ml-text-secondary)]">
            <div className="flex flex-wrap items-center gap-2">
              <strong className="text-[var(--ml-text-primary)]">
                {chartMode === 'mag'
                  ? `|S(i, ${safeSelectedPort})| (dB) vs Frequency:`
                  : `∠S(i, ${safeSelectedPort}) (°) vs Frequency:`}
              </strong>
              {Array.from({ length: activeDataset.portCount }, (_, rIdx) => (
                <span key={rIdx} className="inline-flex items-center gap-1 font-mono">
                  <span
                    className="inline-block h-2 w-2 rounded-full"
                    style={{ backgroundColor: TRACE_COLORS[rIdx % TRACE_COLORS.length] }}
                  />
                  S{rIdx + 1}{safeSelectedPort}
                </span>
              ))}
            </div>
            <div className="inline-flex overflow-hidden rounded border border-[var(--ml-border-subtle)]">
              <button
                type="button"
                onClick={() => setChartMode('mag')}
                className={`px-1.5 py-0.5 text-[9px] font-medium cursor-pointer ${
                  chartMode === 'mag'
                    ? 'bg-[var(--ml-accent-primary)] text-white'
                    : 'bg-[var(--ml-bg-subtle)] text-[var(--ml-text-secondary)]'
                }`}
              >
                Mag (dB)
              </button>
              <button
                type="button"
                onClick={() => setChartMode('phase')}
                className={`px-1.5 py-0.5 text-[9px] font-medium cursor-pointer ${
                  chartMode === 'phase'
                    ? 'bg-[var(--ml-accent-primary)] text-white'
                    : 'bg-[var(--ml-bg-subtle)] text-[var(--ml-text-secondary)]'
                }`}
              >
                Phase (°)
              </button>
            </div>
          </div>
          {svgChart}
        </div>
      )}

      {/* Generalized Multiport Interconnection Builder */}
      <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/25 p-2 space-y-1.5">
        <div className="flex items-center gap-1.5 text-[10px] font-semibold text-[var(--ml-text-primary)]">
          <GitMerge className="h-3 w-3 text-[var(--ml-accent-primary)]" aria-hidden="true" />
          <span>Multiport Network Interconnection (Exact Wave Solver)</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 items-end">
          <label className="flex flex-col gap-0.5 text-[9px] text-[var(--ml-text-secondary)] col-span-2 sm:col-span-1">
            <span>Network A</span>
            <select
              value={netA.id}
              onChange={(e) => {
                setNetAId(e.target.value);
                setPortA(1);
              }}
              className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-input)] px-1 py-0.5 text-[9.5px] text-[var(--ml-text-primary)]"
            >
              {datasets.map((d) => (
                <option key={d.id} value={d.id}>
                  [{d.portCount}P] {d.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-0.5 text-[9px] text-[var(--ml-text-secondary)]">
            <span>Connect Port A</span>
            <select
              value={Math.min(portA, netA.portCount)}
              onChange={(e) => setPortA(Number(e.target.value))}
              className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-input)] px-1 py-0.5 text-[9.5px] text-[var(--ml-text-primary)]"
            >
              {netA.ports.map((p) => (
                <option key={p.portNumber} value={p.portNumber}>
                  P{p.portNumber} ({p.referenceImpedanceOhm} Ω)
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-0.5 text-[9px] text-[var(--ml-text-secondary)] col-span-2 sm:col-span-1">
            <span>Network B</span>
            <select
              value={netB.id}
              onChange={(e) => {
                setNetBId(e.target.value);
                setPortB(1);
              }}
              className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-input)] px-1 py-0.5 text-[9.5px] text-[var(--ml-text-primary)]"
            >
              {datasets.map((d) => (
                <option key={d.id} value={d.id}>
                  [{d.portCount}P] {d.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-0.5 text-[9px] text-[var(--ml-text-secondary)]">
            <span>Connect Port B</span>
            <select
              value={Math.min(portB, netB.portCount)}
              onChange={(e) => setPortB(Number(e.target.value))}
              className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-input)] px-1 py-0.5 text-[9.5px] text-[var(--ml-text-primary)]"
            >
              {netB.ports.map((p) => (
                <option key={p.portNumber} value={p.portNumber}>
                  P{p.portNumber} ({p.referenceImpedanceOhm} Ω)
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={handleRunInterconnection}
            className="rounded border border-[var(--ml-accent-primary)] bg-[var(--ml-accent-primary)] px-2 py-1 text-[9.5px] font-semibold text-white cursor-pointer"
          >
            Interconnect
          </button>
        </div>

        {interconnResult && (
          <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-card)] p-1.5 text-[9.5px] space-y-1">
            {interconnResult.ok && interconnResult.equivalentNetwork ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                    Solved {interconnResult.equivalentNetwork.portCount}-port equivalent network
                    {interconnResult.maxConditionEstimate !== null
                      ? ` (max cond ≈ ${interconnResult.maxConditionEstimate.toExponential(2)})`
                      : ''}
                  </span>
                  <button
                    type="button"
                    onClick={handleLoadEquivalent}
                    className="rounded border border-[var(--ml-accent-primary)] px-1.5 py-0.5 text-[9px] font-semibold text-[var(--ml-accent-primary)] cursor-pointer"
                  >
                    Inspect Equivalent Network
                  </button>
                </div>
                <div className="font-mono text-[8.5px] text-[var(--ml-text-secondary)]">
                  External ports:{' '}
                  {interconnResult.externalPortMap
                    .map((e) => `P${e.externalPortNumber}←${e.label}`)
                    .join(', ')}
                </div>
              </>
            ) : (
              <div className="text-rose-700 dark:text-rose-300">
                {interconnResult.diagnostics.map((d) => d.message).join(' | ')}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
