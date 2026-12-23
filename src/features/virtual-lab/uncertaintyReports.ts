import {
  UNCERTAINTY_RECORD_SCHEMA_V1,
  type DeembeddingUncertaintyResult,
  type RfUncertaintyRecordV1,
  type UncertaintyCorrelationConfig,
  type UncertaintyPropagationResult,
  type UncertaintyReportData,
  type UncertaintySamplingConfig,
  type UncertaintySource,
} from '../../types/virtualLabUncertainty';
import { REPRODUCIBILITY_NOTE } from './uncertaintyAnalysis';

/**
 * CSV, self-contained printable HTML, and versioned JSON configuration record
 * (`mogedlab-rf-uncertainty-record/v1`) generators for RF measurement
 * uncertainty analysis.
 */

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function csvCell(v: string | number | null | undefined): string {
  const s = v === null || v === undefined ? 'UNAVAILABLE' : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

function fmtNum(v: number | null | undefined, digits = 4): string {
  if (v === null || v === undefined || Number.isNaN(v)) return '—';
  if (!Number.isFinite(v)) return v > 0 ? '+∞' : '−∞';
  if (Math.abs(v) < 1e-12) return '0';
  const abs = Math.abs(v);
  return abs >= 1e-4 && abs < 1e5 ? v.toFixed(digits).replace(/\.?0+$/, '') : v.toExponential(3);
}

export function buildUncertaintyRecordV1(params: {
  targetKind: RfUncertaintyRecordV1['targetKind'];
  targetName: string;
  frequencyHz: number | null;
  referenceImpedanceOhm: number;
  sources: readonly UncertaintySource[];
  correlation: UncertaintyCorrelationConfig;
  sampling: UncertaintySamplingConfig;
  propagation?: UncertaintyPropagationResult | null;
  notes?: readonly string[];
}): RfUncertaintyRecordV1 {
  const prop = params.propagation ?? null;
  return {
    schema: UNCERTAINTY_RECORD_SCHEMA_V1,
    recordId: `unc-${Date.now().toString(36)}-${Math.abs(Math.trunc(params.sampling.seed)).toString(36)}`,
    createdAtIso: new Date().toISOString(),
    targetKind: params.targetKind,
    targetName: params.targetName,
    frequencyHz: params.frequencyHz,
    referenceImpedanceOhm: params.referenceImpedanceOhm,
    sources: params.sources,
    correlation: params.correlation,
    sampling: params.sampling,
    resultSummary: {
      ok: prop?.ok ?? false,
      invalidSampleCount: prop?.invalidSampleCount ?? 0,
      outputs: (prop?.monteCarloOutputs ?? []).map((o) => ({
        outputKey: o.outputKey,
        label: o.label,
        unit: o.unit,
        nominalValue: o.nominalValue,
        mean: o.mean,
        stdDev: o.stdDev,
        expandedUncertainty: o.expandedUncertainty,
        p5: o.p5,
        p50: o.p50,
        p95: o.p95,
        validCount: o.validCount,
        invalidCount: o.invalidCount,
      })),
    },
    warnings: prop?.warnings ?? [],
    reproducibilityNote: REPRODUCIBILITY_NOTE,
    notes: [...(params.notes ?? [])],
  };
}

export function exportUncertaintyRecordV1Json(record: RfUncertaintyRecordV1): string {
  return JSON.stringify(record, null, 2);
}

export function importUncertaintyRecordV1Json(
  rawJson: string
): { ok: true; record: RfUncertaintyRecordV1; warnings: string[] } | { ok: false; error: string } {
  const warnings: string[] = [];
  if (rawJson.length > 250_000) {
    return { ok: false, error: 'Uncertainty record JSON exceeds 250 KB safety limit.' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'Invalid JSON syntax.' };
  }
  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Record root must be a JSON object.' };
  }
  const obj = parsed as Record<string, unknown>;
  if (obj.schema !== UNCERTAINTY_RECORD_SCHEMA_V1) {
    return {
      ok: false,
      error: `Unsupported schema "${String(obj.schema)}". Expected "${UNCERTAINTY_RECORD_SCHEMA_V1}".`,
    };
  }
  if (typeof obj.referenceImpedanceOhm !== 'number' || !Number.isFinite(obj.referenceImpedanceOhm) || obj.referenceImpedanceOhm <= 0) {
    return { ok: false, error: 'referenceImpedanceOhm must be a finite positive real number.' };
  }
  if (!Array.isArray(obj.sources)) {
    return { ok: false, error: 'sources must be an array.' };
  }
  if (!obj.sampling || typeof obj.sampling !== 'object') {
    return { ok: false, error: 'sampling configuration object is required.' };
  }
  const sampling = obj.sampling as Record<string, unknown>;
  if (typeof sampling.seed !== 'number' || !Number.isFinite(sampling.seed)) {
    return { ok: false, error: 'sampling.seed must be a finite number.' };
  }
  if (typeof sampling.sampleCount !== 'number' || sampling.sampleCount < 1 || !Number.isFinite(sampling.sampleCount)) {
    return { ok: false, error: 'sampling.sampleCount must be a finite positive number.' };
  }
  if (!obj.correlation || typeof obj.correlation !== 'object') {
    return { ok: false, error: 'correlation configuration object is required.' };
  }
  const knownKeys = new Set([
    'schema',
    'recordId',
    'createdAtIso',
    'targetKind',
    'targetName',
    'frequencyHz',
    'referenceImpedanceOhm',
    'sources',
    'correlation',
    'sampling',
    'resultSummary',
    'warnings',
    'reproducibilityNote',
    'notes',
  ]);
  for (const key of Object.keys(obj)) {
    if (!knownKeys.has(key)) warnings.push(`Unknown extra field "${key}" preserved during import.`);
  }
  return { ok: true, record: obj as unknown as RfUncertaintyRecordV1, warnings };
}

export function buildUncertaintyReportData(params: {
  title: string;
  propagation: UncertaintyPropagationResult | null;
  deembedding?: DeembeddingUncertaintyResult | null;
  record: RfUncertaintyRecordV1;
}): UncertaintyReportData {
  return {
    title: params.title,
    generatedAtIso: new Date().toISOString(),
    propagation: params.propagation,
    deembedding: params.deembedding ?? null,
    record: params.record,
  };
}

export function formatUncertaintyReportCsv(report: UncertaintyReportData): string {
  const { propagation: prop, deembedding: dm, record } = report;
  const lines: string[] = [];

  lines.push(['Section', 'Field', 'Value'].map(csvCell).join(','));
  lines.push(['Metadata', 'Title', report.title].map(csvCell).join(','));
  lines.push(['Metadata', 'Schema', record.schema].map(csvCell).join(','));
  lines.push(['Metadata', 'GeneratedAt', report.generatedAtIso].map(csvCell).join(','));
  lines.push(['Metadata', 'Seed', record.sampling.seed].map(csvCell).join(','));
  lines.push(['Metadata', 'SampleCount', record.sampling.sampleCount].map(csvCell).join(','));
  lines.push(['Metadata', 'CoverageFactor', record.sampling.coverageFactor].map(csvCell).join(','));
  lines.push(['Metadata', 'CorrelationMode', record.correlation.mode].map(csvCell).join(','));
  lines.push(['Metadata', 'ReferenceImpedanceOhm', record.referenceImpedanceOhm].map(csvCell).join(','));
  lines.push(['Reproducibility', 'Note', record.reproducibilityNote].map(csvCell).join(','));

  for (const src of record.sources) {
    lines.push([
      'Source',
      src.label,
      `nominal=${src.nominalValue} ${src.unit}; ${src.quantifierKind}=${src.value}; dist=${src.distribution}`,
    ].map(csvCell).join(','));
  }

  if (prop) {
    lines.push(['Summary', 'GlobalInvalidSamples', prop.invalidSampleCount].map(csvCell).join(','));
    for (const a of prop.assumptions) lines.push(['Assumption', 'Note', a].map(csvCell).join(','));
    for (const l of prop.limitations) lines.push(['Limitation', 'Note', l].map(csvCell).join(','));
    lines.push('');
    lines.push(['Output', 'Unit', 'Nominal', 'ValidCount', 'InvalidCount', 'Mean', 'Median', 'StdDev_uc', 'Expanded_U', 'P5', 'P50', 'P95', 'Min', 'Max', 'FirstOrder_uy', 'IntervalDefinition'].map(csvCell).join(','));
    for (const o of prop.monteCarloOutputs) {
      const fo = prop.firstOrderOutputs.find((f) => f.outputKey === o.outputKey);
      lines.push([
        o.label, o.unit, o.nominalValue, o.validCount, o.invalidCount,
        o.mean, o.median, o.stdDev, o.expandedUncertainty,
        o.p5, o.p50, o.p95, o.min, o.max,
        fo?.combinedStdUncertainty ?? null,
        o.confidenceInterval?.label ?? 'Insufficient valid samples',
      ].map(csvCell).join(','));
    }
    if (prop.firstOrderOutputs.length > 0) {
      lines.push('');
      lines.push(['Output', 'Source', 'NominalInput', 'dY_dXi', 'NormSensitivity_Si', 'Contribution', 'VarPct', 'Status'].map(csvCell).join(','));
      for (const fo of prop.firstOrderOutputs) {
        for (const s of fo.sensitivities) {
          lines.push([
            fo.label, s.sourceLabel, s.nominalInput, s.partialDerivative,
            s.normalizedSensitivity, s.uncertaintyContribution, s.varianceContributionPct, s.status,
          ].map(csvCell).join(','));
        }
      }
    }
  }

  if (dm) {
    lines.push('');
    lines.push(['DeembeddingFreqHz', 'NominalStatus', 'MaxKappa', 'AmplificationWarning', 'InvalidSamples', 'Output', 'Nominal', 'StdDev_uc', 'P5', 'P95'].map(csvCell).join(','));
    for (const pt of dm.points) {
      for (const o of pt.outputs) {
        lines.push([
          pt.frequencyHz, pt.nominalStatus, pt.maxFixtureConditionNumber,
          pt.amplificationWarning ? 'YES' : 'NO', pt.invalidSampleCount,
          o.label, o.nominalValue, o.stdDev, o.p5, o.p95,
        ].map(csvCell).join(','));
      }
    }
  }

  return lines.join('\n') + '\n';
}

export function formatUncertaintyReportHtml(report: UncertaintyReportData): string {
  const { propagation: prop, deembedding: dm, record } = report;

  const sourceRows = record.sources
    .map(
      (s) => `<tr>
        <td>${escapeHtml(s.label)}</td>
        <td class="num">${escapeHtml(fmtNum(s.nominalValue, 4))} ${escapeHtml(s.unit)}</td>
        <td>${escapeHtml(s.quantifierKind)} (${escapeHtml(fmtNum(s.value, 4))})</td>
        <td>${escapeHtml(s.distribution)}</td>
      </tr>`
    )
    .join('');

  const mcRows = (prop?.monteCarloOutputs ?? [])
    .map((o) => {
      const fo = prop?.firstOrderOutputs.find((f) => f.outputKey === o.outputKey);
      return `<tr>
        <td>${escapeHtml(o.label)} (${escapeHtml(o.unit)})</td>
        <td class="num">${escapeHtml(fmtNum(o.nominalValue, 4))}</td>
        <td class="num">${escapeHtml(fmtNum(o.mean, 4))}</td>
        <td class="num">${escapeHtml(fmtNum(o.stdDev, 4))}</td>
        <td class="num">${escapeHtml(fmtNum(o.expandedUncertainty, 4))}</td>
        <td class="num">${escapeHtml(fmtNum(fo?.combinedStdUncertainty, 4))}</td>
        <td class="num">${o.p5 !== null && o.p95 !== null ? `[${escapeHtml(fmtNum(o.p5, 3))}, ${escapeHtml(fmtNum(o.p95, 3))}]` : '—'}</td>
        <td class="num">${o.validCount} / ${o.invalidCount}</td>
      </tr>`;
    })
    .join('');

  const dmRows = (dm?.points ?? [])
    .map((pt) => {
      const s21 = pt.outputs.find((o) => o.outputKey === 'dutS21Mag');
      return `<tr>
        <td class="num">${(pt.frequencyHz / 1e9).toFixed(3)} GHz</td>
        <td>${escapeHtml(pt.nominalStatus)}${pt.amplificationWarning ? ' ⚠' : ''}</td>
        <td class="num">${escapeHtml(fmtNum(pt.maxFixtureConditionNumber, 2))}</td>
        <td class="num">${escapeHtml(fmtNum(s21?.nominalValue, 4))}</td>
        <td class="num">${escapeHtml(fmtNum(s21?.stdDev, 4))}</td>
        <td class="num">${pt.invalidSampleCount}</td>
      </tr>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(report.title)}</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; color: #18181b; margin: 24px; font-size: 12px; line-height: 1.45; }
  h1 { margin: 0 0 4px; font-size: 20px; }
  h2 { margin: 16px 0 6px; font-size: 14px; border-bottom: 1px solid #d4d4d8; padding-bottom: 3px; }
  .meta { color: #52525b; font-size: 11px; margin-bottom: 10px; }
  .card { border: 1px solid #e4e4e7; border-radius: 6px; padding: 10px 12px; margin-bottom: 12px; background: #fafafa; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 11px; }
  th, td { border: 1px solid #e4e4e7; padding: 4px 6px; text-align: left; }
  th { background: #f4f4f5; font-weight: 600; }
  td.num { font-family: ui-monospace, monospace; text-align: right; white-space: nowrap; }
  ul { margin: 4px 0 8px 18px; padding: 0; font-size: 11px; color: #3f3f46; }
  @media print { body { margin: 12mm; } }
</style>
</head>
<body>
  <h1>${escapeHtml(report.title)}</h1>
  <p class="meta">Schema: ${escapeHtml(record.schema)} · Generated: ${escapeHtml(report.generatedAtIso)} · Seed: ${record.sampling.seed} · Samples: ${record.sampling.sampleCount} · Coverage k=${record.sampling.coverageFactor} · Correlation: ${escapeHtml(record.correlation.mode)}</p>

  <section class="card">
    <h2>Input Uncertainty Sources</h2>
    <table>
      <thead><tr><th>Source</th><th>Nominal</th><th>Quantifier &amp; Value</th><th>Distribution</th></tr></thead>
      <tbody>${sourceRows || '<tr><td colspan="4">None configured.</td></tr>'}</tbody>
    </table>
  </section>

  ${mcRows ? `<h2>Propagated Uncertainty Summary</h2>
  <table>
    <thead><tr><th>Output</th><th>Nominal</th><th>Mean</th><th>u<sub>c</sub> (σ)</th><th>U (k·u<sub>c</sub>)</th><th>1st-Order u<sub>y</sub></th><th>[P5, P95]</th><th>Valid/Invalid</th></tr></thead>
    <tbody>${mcRows}</tbody>
  </table>
  <p class="meta" style="margin-top:4px"><em>[P5, P95] is an empirical 90% central Monte Carlo percentile summary, NOT a guaranteed worst-case bound. First-order u<sub>y</sub> = √(JΣJᵀ) is a local linear approximation.</em></p>` : ''}

  ${dmRows ? `<h2>De-Embedding Frequency-Dependent Uncertainty (Actual Engine)</h2>
  <table>
    <thead><tr><th>Frequency</th><th>Status</th><th>max κ<sub>2</sub></th><th>DUT |S21|</th><th>u(|S21|)</th><th>Invalid</th></tr></thead>
    <tbody>${dmRows}</tbody>
  </table>` : ''}

  <h2>Reproducibility &amp; Limitations</h2>
  <p class="meta">${escapeHtml(record.reproducibilityNote)}</p>
  <ul>${(prop?.limitations ?? []).map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ul>
</body>
</html>`;
}
