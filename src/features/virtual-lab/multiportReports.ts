import type {
  MultiportInterconnectionResult,
  MultiportNetworkDataset,
  MultiportReportData,
} from '../../types/virtualLabMultiport';

/**
 * CSV and self-contained printable HTML engineering report generators for
 * multiport N-port S-parameter analysis and network interconnections.
 * Never silently omits unavailable metrics or unvalidated assumptions.
 */

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function csvCell(value: string | number | null | undefined): string {
  const s = value === null || value === undefined ? 'UNAVAILABLE' : String(value);
  if (/[",\n\r]/.test(s)) return `"${s.replaceAll('"', '""')}"`;
  return s;
}

function fmtNum(v: number | null | undefined, digits = 6): string {
  if (v === null || v === undefined || Number.isNaN(v)) return '—';
  if (!Number.isFinite(v)) return v > 0 ? '+∞' : '−∞';
  if (v === 0) return '0';
  const abs = Math.abs(v);
  return abs >= 1e-4 && abs < 1e5 ? v.toFixed(digits).replace(/\.?0+$/, '') : v.toExponential(4);
}

export function buildMultiportReportData(params: {
  dataset: MultiportNetworkDataset;
  selectedFrequencyIndex?: number;
  interconnection?: MultiportInterconnectionResult | null;
  assumptions?: readonly string[];
  warnings?: readonly string[];
}): MultiportReportData {
  const { dataset, interconnection = null } = params;
  const maxIdx = Math.max(0, dataset.points.length - 1);
  const idx = Math.min(Math.max(0, params.selectedFrequencyIndex ?? 0), maxIdx);
  return {
    title: `Multiport S-Parameter Report: ${dataset.name}`,
    generatedAtIso: new Date().toISOString(),
    dataset,
    selectedFrequencyIndex: idx,
    interconnection,
    assumptions: [
      'Scattering parameters use the normalized power-wave convention referenced to per-port positive real Z0.',
      'Passivity uses matrix singular value criterion σ_max(S) <= 1 + tol (not individual |Sij| <= 1).',
      ...(params.assumptions ?? []),
      ...(interconnection?.assumptions ?? []),
    ],
    warnings: [
      ...new Set([
        ...dataset.diagnostics.warnings,
        ...(params.warnings ?? []),
        ...(interconnection?.diagnostics.filter((d) => d.severity !== 'info').map((d) => d.message) ?? []),
      ]),
    ],
  };
}

export function formatMultiportReportCsv(report: MultiportReportData): string {
  const { dataset, interconnection } = report;
  const lines: string[] = [];

  lines.push(['Section', 'Field', 'Value'].map(csvCell).join(','));
  lines.push(['Metadata', 'Title', report.title].map(csvCell).join(','));
  lines.push(['Metadata', 'GeneratedAt', report.generatedAtIso].map(csvCell).join(','));
  lines.push(['Network', 'Name', dataset.name].map(csvCell).join(','));
  lines.push(['Network', 'PortCount', dataset.portCount].map(csvCell).join(','));
  lines.push(['Network', 'SourceKind', dataset.sourceKind].map(csvCell).join(','));
  lines.push(['Network', 'PointCount', dataset.points.length].map(csvCell).join(','));
  if (dataset.points.length > 0) {
    lines.push(['Network', 'StartFreqHz', dataset.points[0].frequencyHz].map(csvCell).join(','));
    lines.push(['Network', 'StopFreqHz', dataset.points[dataset.points.length - 1].frequencyHz].map(csvCell).join(','));
  }
  lines.push(['Network', 'PortReferenceImpedancesOhm', dataset.referenceImpedancesOhm.join(';')].map(csvCell).join(','));
  lines.push(['Properties', 'AllPassive', dataset.diagnostics.allPassive].map(csvCell).join(','));
  lines.push(['Properties', 'AllReciprocal', dataset.diagnostics.allReciprocal].map(csvCell).join(','));
  lines.push(['Properties', 'AllLossless', dataset.diagnostics.allLossless].map(csvCell).join(','));

  if (interconnection) {
    lines.push(['Interconnection', 'Name', interconnection.config.name].map(csvCell).join(','));
    lines.push(['Interconnection', 'Status', interconnection.ok ? 'OK' : 'FAILED'].map(csvCell).join(','));
    lines.push(['Interconnection', 'InternalConnections', interconnection.internalConnectionCount].map(csvCell).join(','));
    lines.push(['Interconnection', 'TerminatedPorts', interconnection.terminatedPortCount].map(csvCell).join(','));
    lines.push(['Interconnection', 'MaxConditionEstimate', interconnection.maxConditionEstimate ?? 'UNAVAILABLE'].map(csvCell).join(','));
    for (const ext of interconnection.externalPortMap) {
      lines.push([
        'ExternalPortMap',
        `ExtP${ext.externalPortNumber}`,
        `${ext.source.networkId}:P${ext.source.portNumber} (${ext.label})`,
      ].map(csvCell).join(','));
    }
  }

  lines.push('');
  // S-parameter data table across all frequency points
  const header = ['FrequencyHz', 'MaxSingularValue', 'Passivity', 'Reciprocity', 'Losslessness'];
  for (let r = 1; r <= dataset.portCount; r += 1) {
    for (let c = 1; c <= dataset.portCount; c += 1) {
      header.push(`S${r}${c}_re`, `S${r}${c}_im`, `S${r}${c}_dB`, `S${r}${c}_deg`);
    }
  }
  lines.push(header.map(csvCell).join(','));

  for (const pt of dataset.points) {
    const row: Array<string | number | null> = [
      pt.frequencyHz,
      pt.diagnostics.maxSingularValue,
      pt.diagnostics.passivity.status,
      pt.diagnostics.reciprocity.status,
      pt.diagnostics.losslessness.status,
    ];
    for (let r = 0; r < dataset.portCount; r += 1) {
      for (let c = 0; c < dataset.portCount; c += 1) {
        const z = pt.sMatrix[r][c];
        const m = pt.entryMetrics[r][c];
        row.push(z.re, z.im, m.magnitudeDb, m.phaseDeg);
      }
    }
    lines.push(row.map(csvCell).join(','));
  }

  return lines.join('\n') + '\n';
}

export function formatMultiportReportHtml(report: MultiportReportData): string {
  const { dataset, selectedFrequencyIndex, interconnection } = report;
  const pt = dataset.points[selectedFrequencyIndex];
  const n = dataset.portCount;

  const badge = (status: string) => {
    const bg =
      status === 'pass' || status === 'OK'
        ? '#0f766e'
        : status === 'fail' || status === 'FAILED'
          ? '#b91c1c'
          : '#a16207';
    return `<span style="display:inline-block;background:${bg};color:#fff;padding:1px 6px;border-radius:4px;font-size:11px;font-weight:600">${escapeHtml(status.toUpperCase())}</span>`;
  };

  const matrixHtml = pt
    ? `<table>
        <thead><tr><th>Out \\ In</th>${Array.from({ length: n }, (_, c) => `<th>P${c + 1} (${escapeHtml(fmtNum(dataset.referenceImpedancesOhm[c], 2))} Ω)</th>`).join('')}</tr></thead>
        <tbody>
          ${Array.from({ length: n }, (_, r) => `<tr><th>P${r + 1}</th>${Array.from({ length: n }, (_, c) => {
            const z = pt.sMatrix[r][c];
            const m = pt.entryMetrics[r][c];
            return `<td class="num"><div>${escapeHtml(fmtNum(m.magnitudeDb, 2))} dB ∠ ${escapeHtml(fmtNum(m.phaseDeg, 1))}°</div><div class="subnum">${escapeHtml(fmtNum(z.re, 4))} ${z.im >= 0 ? '+' : '−'} j${escapeHtml(fmtNum(Math.abs(z.im), 4))}</div></td>`;
          }).join('')}</tr>`).join('')}
        </tbody>
      </table>`
    : '<p>No frequency point available.</p>';

  const interconnectionHtml = interconnection
    ? `<section class="card">
        <h2>Network Interconnection: ${escapeHtml(interconnection.config.name)} ${badge(interconnection.ok ? 'OK' : 'FAILED')}</h2>
        <p class="meta">Internal connections: ${interconnection.internalConnectionCount} | Terminated ports: ${interconnection.terminatedPortCount} | Max condition estimate: ${escapeHtml(fmtNum(interconnection.maxConditionEstimate, 2))}</p>
        <table>
          <thead><tr><th>External Port</th><th>Label</th><th>Source Network : Port</th></tr></thead>
          <tbody>${interconnection.externalPortMap.map((e) => `<tr><td>P${e.externalPortNumber}</td><td>${escapeHtml(e.label)}</td><td class="mono">${escapeHtml(e.source.networkId)}:P${e.source.portNumber}</td></tr>`).join('')}</tbody>
        </table>
      </section>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(report.title)}</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; color: #18181b; margin: 24px; line-height: 1.45; }
  h1 { margin: 0 0 4px; font-size: 20px; }
  h2 { margin: 0 0 8px; font-size: 14px; }
  .meta { color: #52525b; font-size: 12px; margin: 4px 0 10px; }
  .card { border: 1px solid #d4d4d8; border-radius: 6px; padding: 12px 14px; margin-bottom: 14px; }
  .kpis { display: flex; gap: 14px; flex-wrap: wrap; font-size: 13px; }
  table { width: 100%; border-collapse: collapse; font-size: 11.5px; margin-top: 6px; }
  th, td { border: 1px solid #e4e4e7; padding: 5px 7px; text-align: left; }
  th { background: #f4f4f5; }
  td.num { font-family: ui-monospace, monospace; text-align: right; }
  td.mono { font-family: ui-monospace, monospace; }
  .subnum { font-size: 10px; color: #71717a; }
  ul { margin: 4px 0 0 18px; font-size: 12px; }
</style>
</head>
<body>
  <h1>${escapeHtml(report.title)}</h1>
  <div class="meta">Generated: ${escapeHtml(report.generatedAtIso)} | Ports: ${n} | Frequency Points: ${dataset.points.length} | Source: ${escapeHtml(dataset.sourceKind)}</div>
  <section class="card">
    <h2>Network Summary &amp; Matrix Properties</h2>
    <div class="kpis">
      <div>Z<sub>0</sub>: <strong>${dataset.referenceImpedancesOhm.map((z) => `${escapeHtml(fmtNum(z, 2))} Ω`).join(', ')}</strong></div>
      <div>Passivity: ${badge(dataset.diagnostics.allPassive)}</div>
      <div>Reciprocity: ${badge(dataset.diagnostics.allReciprocal)}</div>
      <div>Losslessness: ${badge(dataset.diagnostics.allLossless)}</div>
    </div>
    ${dataset.points.length > 0 ? `<p class="meta">Range: ${escapeHtml(fmtNum(dataset.points[0].frequencyHz / 1e6, 3))} MHz – ${escapeHtml(fmtNum(dataset.points[dataset.points.length - 1].frequencyHz / 1e6, 3))} MHz</p>` : ''}
  </section>
  <section class="card">
    <h2>S-Parameter Matrix at ${pt ? `${escapeHtml(fmtNum(pt.frequencyHz / 1e6, 3))} MHz` : '—'}</h2>
    ${pt ? `<p class="meta">σ<sub>max</sub>(S) = ${escapeHtml(fmtNum(pt.diagnostics.maxSingularValue, 6))} | λ<sub>min</sub>(I − S†S) = ${escapeHtml(fmtNum(pt.diagnostics.minPassivityEigenvalue, 6))} | ||S − S<sup>T</sup>||<sub>F</sub> = ${escapeHtml(fmtNum(pt.diagnostics.reciprocity.value, 6))} | ||I − S†S||<sub>F</sub> = ${escapeHtml(fmtNum(pt.diagnostics.losslessness.value, 6))}</p>` : ''}
    ${matrixHtml}
  </section>
  ${interconnectionHtml}
  <section class="card">
    <h2>Assumptions &amp; Warnings</h2>
    <ul>${report.assumptions.map((a) => `<li>${escapeHtml(a)}</li>`).join('')}</ul>
    ${report.warnings.length > 0 ? `<p class="meta"><strong>Warnings:</strong></p><ul>${report.warnings.map((w) => `<li>${escapeHtml(w)}</li>`).join('')}</ul>` : ''}
  </section>
</body>
</html>`;
}
