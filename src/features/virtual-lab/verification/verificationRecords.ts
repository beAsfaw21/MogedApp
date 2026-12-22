import type {
  ReproducibleAnalysisKind,
  RfAnalysisRecordV1,
  VerificationSuiteResult,
} from '../../../types/virtualLabVerification';

/**
 * Versioned reproducible RF analysis record persistence
 * (`mogedlab-rf-analysis-record/v1`) and self-contained verification report
 * formatters (JSON + printable HTML).
 *
 * SAFETY & STORAGE CONTRACT:
 * - Stores configuration + compact summary ONLY (no large waveform, grid, or MC arrays).
 * - Strict import validation; rejects unknown schema versions and malformed payloads.
 * - Never claims external certification or laboratory measurement validation.
 * - Never executes dynamic code.
 */

export const ANALYSIS_RECORD_SCHEMA_V1 = 'mogedlab-rf-analysis-record/v1' as const;
export const VERIFICATION_REPORT_SCHEMA_V1 = 'mogedlab-verification-report/v1' as const;
export const MOGEDLAB_APP_VERSION = '2026.12';

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Rejects accidentally passed huge arrays (waveform/grid/MC) in summary payloads. */
function containsOversizedArray(obj: unknown, limit = 200): boolean {
  if (Array.isArray(obj)) {
    if (obj.length > limit) return true;
    return obj.some((item) => containsOversizedArray(item, limit));
  }
  if (isPlainObject(obj)) {
    return Object.values(obj).some((val) => containsOversizedArray(val, limit));
  }
  return false;
}

export interface CreateRfAnalysisRecordInput {
  readonly recordId?: string;
  readonly analysisType: ReproducibleAnalysisKind;
  readonly referenceImpedanceOhm: number;
  readonly frequencyConfig: RfAnalysisRecordV1['frequencyConfig'];
  readonly temperatureConfig: RfAnalysisRecordV1['temperatureConfig'];
  readonly noiseAccountingMode: RfAnalysisRecordV1['noiseAccountingMode'];
  readonly seed: number | null;
  readonly samplingAssumptions?: readonly string[];
  readonly matchingDesignConfig?: Readonly<Record<string, unknown>> | null;
  readonly componentModelsConfig?: Readonly<Record<string, unknown>> | null;
  readonly toleranceConfig?: Readonly<Record<string, unknown>> | null;
  readonly correlationConfig?: Readonly<Record<string, unknown>> | null;
  readonly optimizationConfig?: Readonly<Record<string, unknown>> | null;
  readonly resultSummary: RfAnalysisRecordV1['resultSummary'];
  readonly notes?: readonly string[];
}

export function createRfAnalysisRecordV1(
  input: CreateRfAnalysisRecordInput
): RfAnalysisRecordV1 {
  const nowIso = new Date().toISOString();
  const safeId =
    input.recordId ??
    `rec-${input.analysisType}-${Date.now().toString(36)}`;
  return {
    schema: ANALYSIS_RECORD_SCHEMA_V1,
    recordId: safeId,
    createdAtIso: nowIso,
    applicationVersion: MOGEDLAB_APP_VERSION,
    analysisType: input.analysisType,
    referenceImpedanceOhm: input.referenceImpedanceOhm,
    frequencyConfig: { ...input.frequencyConfig },
    temperatureConfig: { ...input.temperatureConfig },
    noiseAccountingMode: input.noiseAccountingMode,
    seed: input.seed,
    samplingAssumptions: [...(input.samplingAssumptions ?? [])],
    matchingDesignConfig: input.matchingDesignConfig ?? null,
    componentModelsConfig: input.componentModelsConfig ?? null,
    toleranceConfig: input.toleranceConfig ?? null,
    correlationConfig: input.correlationConfig ?? null,
    optimizationConfig: input.optimizationConfig ?? null,
    resultSummary: {
      status: input.resultSummary.status,
      metrics: { ...input.resultSummary.metrics },
    },
    notes: [
      ...(input.notes ?? []),
      'Configuration reproducibility record only; exact floating-point bit-identity may vary slightly across JS runtimes.',
    ],
  };
}

export function exportRfAnalysisRecordV1Json(record: RfAnalysisRecordV1): string {
  return JSON.stringify(record, null, 2);
}

const VALID_ANALYSIS_TYPES = new Set<string>([
  'matching-synthesis',
  'tolerance-analysis',
  'environmental-robustness',
  'robust-optimization',
  'rf-benchmark-suite',
]);

const VALID_NOISE_MODES = new Set<string>([
  'component-thermal',
  'equivalent-noise-parameters',
  'none',
]);

const VALID_SUMMARY_STATUS = new Set<string>(['pass', 'fail', 'unavailable', 'recorded']);

export interface AnalysisRecordImportResult {
  readonly ok: boolean;
  readonly record: RfAnalysisRecordV1 | null;
  readonly errors: readonly string[];
  readonly warnings: readonly string[];
}

export function importRfAnalysisRecordV1Json(rawJson: string): AnalysisRecordImportResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (typeof rawJson !== 'string' || rawJson.trim().length === 0) {
    return { ok: false, record: null, errors: ['Input JSON is empty.'], warnings };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (err) {
    return {
      ok: false,
      record: null,
      errors: [`Invalid JSON syntax: ${err instanceof Error ? err.message : String(err)}`],
      warnings,
    };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, record: null, errors: ['Top-level JSON value must be an object.'], warnings };
  }

  if (parsed.schema !== ANALYSIS_RECORD_SCHEMA_V1) {
    errors.push(
      `Unsupported or missing schema "${String(parsed.schema)}". Expected "${ANALYSIS_RECORD_SCHEMA_V1}".`
    );
  }

  if (typeof parsed.recordId !== 'string' || parsed.recordId.trim().length === 0) {
    errors.push('Missing or invalid recordId.');
  }
  if (typeof parsed.createdAtIso !== 'string' || parsed.createdAtIso.trim().length === 0) {
    errors.push('Missing or invalid createdAtIso.');
  }
  if (typeof parsed.applicationVersion !== 'string') {
    errors.push('Missing or invalid applicationVersion.');
  }
  if (typeof parsed.analysisType !== 'string' || !VALID_ANALYSIS_TYPES.has(parsed.analysisType)) {
    errors.push(`Unsupported analysisType "${String(parsed.analysisType)}".`);
  }
  if (
    typeof parsed.referenceImpedanceOhm !== 'number' ||
    !Number.isFinite(parsed.referenceImpedanceOhm) ||
    parsed.referenceImpedanceOhm <= 0
  ) {
    errors.push('referenceImpedanceOhm must be a finite positive number (> 0 Ω).');
  }
  if (
    typeof parsed.noiseAccountingMode !== 'string' ||
    !VALID_NOISE_MODES.has(parsed.noiseAccountingMode)
  ) {
    errors.push(`Unsupported noiseAccountingMode "${String(parsed.noiseAccountingMode)}".`);
  }

  const freq = parsed.frequencyConfig;
  if (
    !isPlainObject(freq) ||
    typeof freq.startHz !== 'number' ||
    !Number.isFinite(freq.startHz) ||
    freq.startHz <= 0 ||
    typeof freq.stopHz !== 'number' ||
    !Number.isFinite(freq.stopHz) ||
    freq.stopHz < freq.startHz ||
    typeof freq.points !== 'number' ||
    !Number.isInteger(freq.points) ||
    freq.points < 1 ||
    (freq.spacing !== 'linear' && freq.spacing !== 'logarithmic') ||
    typeof freq.centerFrequencyHz !== 'number' ||
    !Number.isFinite(freq.centerFrequencyHz) ||
    freq.centerFrequencyHz <= 0
  ) {
    errors.push('frequencyConfig is missing or invalid.');
  }

  const temp = parsed.temperatureConfig;
  if (
    !isPlainObject(temp) ||
    typeof temp.physicalTempK !== 'number' ||
    !Number.isFinite(temp.physicalTempK) ||
    temp.physicalTempK < 0 ||
    typeof temp.referenceTempK !== 'number' ||
    !Number.isFinite(temp.referenceTempK) ||
    temp.referenceTempK <= 0
  ) {
    errors.push('temperatureConfig is missing or invalid.');
  }

  if (parsed.seed !== null && (typeof parsed.seed !== 'number' || !Number.isFinite(parsed.seed))) {
    errors.push('seed must be a finite number or null.');
  }

  const summary = parsed.resultSummary;
  if (
    !isPlainObject(summary) ||
    typeof summary.status !== 'string' ||
    !VALID_SUMMARY_STATUS.has(summary.status) ||
    !isPlainObject(summary.metrics)
  ) {
    errors.push('resultSummary is missing or malformed.');
  }

  if (containsOversizedArray(parsed)) {
    errors.push('Record contains oversized array data (>200 items); store compact summary only.');
  }

  const knownKeys = new Set([
    'schema',
    'recordId',
    'createdAtIso',
    'applicationVersion',
    'analysisType',
    'referenceImpedanceOhm',
    'frequencyConfig',
    'temperatureConfig',
    'noiseAccountingMode',
    'seed',
    'samplingAssumptions',
    'matchingDesignConfig',
    'componentModelsConfig',
    'toleranceConfig',
    'correlationConfig',
    'optimizationConfig',
    'resultSummary',
    'notes',
  ]);
  for (const key of Object.keys(parsed)) {
    if (!knownKeys.has(key)) {
      warnings.push(`Unknown field "${key}" ignored during strict v1 import.`);
    }
  }

  if (errors.length > 0) {
    return { ok: false, record: null, errors, warnings };
  }

  const record: RfAnalysisRecordV1 = {
    schema: ANALYSIS_RECORD_SCHEMA_V1,
    recordId: parsed.recordId as string,
    createdAtIso: parsed.createdAtIso as string,
    applicationVersion: parsed.applicationVersion as string,
    analysisType: parsed.analysisType as ReproducibleAnalysisKind,
    referenceImpedanceOhm: parsed.referenceImpedanceOhm as number,
    frequencyConfig: {
      startHz: (freq as Record<string, unknown>).startHz as number,
      stopHz: (freq as Record<string, unknown>).stopHz as number,
      points: (freq as Record<string, unknown>).points as number,
      spacing: (freq as Record<string, unknown>).spacing as 'linear' | 'logarithmic',
      centerFrequencyHz: (freq as Record<string, unknown>).centerFrequencyHz as number,
    },
    temperatureConfig: {
      physicalTempK: (temp as Record<string, unknown>).physicalTempK as number,
      referenceTempK: (temp as Record<string, unknown>).referenceTempK as number,
      ...((typeof (temp as Record<string, unknown>).sweepStartC === 'number')
        ? { sweepStartC: (temp as Record<string, unknown>).sweepStartC as number }
        : {}),
      ...((typeof (temp as Record<string, unknown>).sweepStopC === 'number')
        ? { sweepStopC: (temp as Record<string, unknown>).sweepStopC as number }
        : {}),
      ...((typeof (temp as Record<string, unknown>).sweepPoints === 'number')
        ? { sweepPoints: (temp as Record<string, unknown>).sweepPoints as number }
        : {}),
    },
    noiseAccountingMode: parsed.noiseAccountingMode as RfAnalysisRecordV1['noiseAccountingMode'],
    seed: parsed.seed as number | null,
    samplingAssumptions: Array.isArray(parsed.samplingAssumptions)
      ? parsed.samplingAssumptions.filter((x): x is string => typeof x === 'string')
      : [],
    matchingDesignConfig: isPlainObject(parsed.matchingDesignConfig)
      ? (parsed.matchingDesignConfig as Record<string, unknown>)
      : null,
    componentModelsConfig: isPlainObject(parsed.componentModelsConfig)
      ? (parsed.componentModelsConfig as Record<string, unknown>)
      : null,
    toleranceConfig: isPlainObject(parsed.toleranceConfig)
      ? (parsed.toleranceConfig as Record<string, unknown>)
      : null,
    correlationConfig: isPlainObject(parsed.correlationConfig)
      ? (parsed.correlationConfig as Record<string, unknown>)
      : null,
    optimizationConfig: isPlainObject(parsed.optimizationConfig)
      ? (parsed.optimizationConfig as Record<string, unknown>)
      : null,
    resultSummary: {
      status: (summary as Record<string, unknown>).status as RfAnalysisRecordV1['resultSummary']['status'],
      metrics: Object.fromEntries(
        Object.entries((summary as Record<string, unknown>).metrics as Record<string, unknown>).filter(
          ([, v]) =>
            v === null || typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean'
        )
      ) as Readonly<Record<string, number | string | boolean | null>>,
    },
    notes: Array.isArray(parsed.notes)
      ? parsed.notes.filter((x): x is string => typeof x === 'string')
      : [],
  };

  return { ok: true, record, errors: [], warnings };
}

// ── Verification Report Generators (JSON & Self-Contained Printable HTML) ──

export function formatVerificationReportJson(suite: VerificationSuiteResult): string {
  return JSON.stringify(suite, null, 2);
}

function fmtNum(v: number | null): string {
  if (v === null || Number.isNaN(v)) return '—';
  if (!Number.isFinite(v)) return v > 0 ? '+∞' : '−∞';
  if (v === 0) return '0';
  const abs = Math.abs(v);
  return abs >= 1e-4 && abs < 1e5 ? v.toFixed(6).replace(/\.?0+$/, '') : v.toExponential(4);
}

export function formatVerificationReportHtml(suite: VerificationSuiteResult): string {
  const rows = suite.results
    .map((r) => {
      const badgeColor =
        r.status === 'pass' ? '#0f766e' : r.status === 'fail' ? '#b91c1c' : '#a16207';
      const metricRows = r.metrics
        .map(
          (m) => `
          <tr>
            <td>${escapeHtml(m.metric)}</td>
            <td>${escapeHtml(m.unit)}</td>
            <td class="num">${escapeHtml(fmtNum(m.actual))}</td>
            <td class="num">${escapeHtml(fmtNum(m.expected))}</td>
            <td class="num">${escapeHtml(fmtNum(m.absError))}</td>
            <td class="num">${escapeHtml(m.relError !== null ? `${(m.relError * 100).toExponential(2)}%` : '—')}</td>
            <td class="num">abs ≤ ${escapeHtml(m.tolerance.abs.toExponential(1))}, rel ≤ ${escapeHtml(m.tolerance.rel.toExponential(1))}</td>
            <td style="font-weight:600;color:${m.status === 'pass' ? '#0f766e' : m.status === 'fail' ? '#b91c1c' : '#a16207'}">${escapeHtml(m.status.toUpperCase())}</td>
          </tr>`
        )
        .join('');

      return `
      <section class="case">
        <div class="case-head">
          <div>
            <strong>${escapeHtml(r.id)}</strong> — ${escapeHtml(r.title)}
            <div class="meta">Domain: ${escapeHtml(r.domain)} | Method: ${escapeHtml(r.methodKind)} | v${escapeHtml(r.implementationVersion)}${r.seed !== undefined ? ` | seed=${r.seed}` : ''}</div>
          </div>
          <span class="badge" style="background:${badgeColor}">${escapeHtml(r.status.toUpperCase())}</span>
        </div>
        <p class="desc">${escapeHtml(r.description)}</p>
        <p class="meta"><strong>Input:</strong> ${escapeHtml(r.inputSummary)}</p>
        <p class="meta"><strong>Derivation:</strong> ${escapeHtml(r.derivation)}</p>
        <table>
          <thead>
            <tr><th>Metric</th><th>Unit</th><th>Actual</th><th>Expected</th><th>Abs Err</th><th>Rel Err</th><th>Tolerance</th><th>Status</th></tr>
          </thead>
          <tbody>${metricRows}</tbody>
        </table>
      </section>`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>MogedLab RF Verification Report — ${escapeHtml(suite.reportId)}</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; color: #18181b; margin: 24px; line-height: 1.45; }
  h1 { margin: 0 0 6px; font-size: 20px; }
  .sub { color: #52525b; font-size: 13px; margin-bottom: 18px; }
  .summary { display: flex; gap: 16px; margin-bottom: 18px; font-size: 14px; }
  .kpi { border: 1px solid #d4d4d8; padding: 8px 14px; border-radius: 6px; }
  .case { border: 1px solid #d4d4d8; border-radius: 6px; padding: 12px 14px; margin-bottom: 14px; break-inside: avoid; }
  .case-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
  .badge { color: #fff; font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 4px; }
  .meta { font-size: 12px; color: #52525b; margin: 4px 0; }
  .desc { font-size: 13px; margin: 6px 0; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 8px; }
  th, td { border: 1px solid #e4e4e7; padding: 4px 6px; text-align: left; }
  th { background: #f4f4f5; }
  td.num { font-family: ui-monospace, monospace; text-align: right; }
  .note { background: #fafafa; border: 1px solid #e4e4e7; padding: 10px 12px; font-size: 12px; margin-top: 18px; }
</style>
</head>
<body>
  <h1>MogedLab RF Analysis Verification Report</h1>
  <div class="sub">
    Report ID: ${escapeHtml(suite.reportId)} | Schema: ${escapeHtml(suite.schemaVersion)} |
    Suite: ${escapeHtml(suite.suiteId)} | Domain: ${escapeHtml(suite.domainFilter)} |
    Generated: ${escapeHtml(suite.generatedAtIso)} | App v${escapeHtml(suite.applicationVersion)}
  </div>
  <div class="summary">
    <div class="kpi">Total: <strong>${suite.totalCount}</strong></div>
    <div class="kpi" style="color:#0f766e">Pass: <strong>${suite.passCount}</strong></div>
    <div class="kpi" style="color:#b91c1c">Fail: <strong>${suite.failCount}</strong></div>
    <div class="kpi" style="color:#a16207">Unavailable: <strong>${suite.unavailableCount}</strong></div>
  </div>
  ${rows}
  <div class="note">
    <strong>Scope & Limitations:</strong> This report documents internal analytical reference checks, cross-module consistency checks, and numerical boundary checks within MogedLab. It does not constitute external certification, NIST traceability, or laboratory hardware measurement validation. Unavailable checks are never counted as passing.
  </div>
</body>
</html>`;
}
