import {
  SOLT_RECORD_SCHEMA_V1,
  type SoltCalibrationKit,
  type SoltCalibrationRecordV1,
  type SoltCalibrationSolution,
  type SoltDutCorrectionResult,
  type SoltReportData,
  type SoltUncertaintyResult,
} from '../../types/virtualLabCalibration';
import { complexMag, complexPhaseDeg } from './complexImpedance';

/**
 * CSV, self-contained printable HTML, and versioned JSON configuration record
 * (`mogedlab-rf-solt-calibration/v1`) generators for Two-Port SOLT calibration
 * and coupled DUT error correction.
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

function fmtDb(mag: number): string {
  return mag > 1e-15 ? `${(20 * Math.log10(mag)).toFixed(2)} dB` : '−∞ dB';
}

export function buildSoltRecordV1(params: {
  kit: SoltCalibrationKit;
  solution: SoltCalibrationSolution;
  notes?: readonly string[];
}): SoltCalibrationRecordV1 {
  const { kit, solution } = params;
  let maxP1Res: number | null = null;
  let maxP2Res: number | null = null;
  let maxK: number | null = null;

  for (const pt of solution.points) {
    if (pt.residuals.port1Max !== null) {
      maxP1Res = maxP1Res === null ? pt.residuals.port1Max : Math.max(maxP1Res, pt.residuals.port1Max);
    }
    if (pt.residuals.port2Max !== null) {
      maxP2Res = maxP2Res === null ? pt.residuals.port2Max : Math.max(maxP2Res, pt.residuals.port2Max);
    }
    if (pt.conditioning.maxKappa2 !== null && Number.isFinite(pt.conditioning.maxKappa2)) {
      maxK = maxK === null ? pt.conditioning.maxKappa2 : Math.max(maxK, pt.conditioning.maxKappa2);
    }
  }

  return {
    schema: SOLT_RECORD_SCHEMA_V1,
    recordId: `solt-${Date.now().toString(36)}-${kit.id.slice(0, 12)}`,
    createdAtIso: new Date().toISOString(),
    provenance: solution.provenance,
    kit,
    frequencyGridHz: solution.frequencyGridHz,
    summary: {
      ok: solution.ok,
      validCount: solution.validCount,
      illConditionedCount: solution.illConditionedCount,
      singularCount: solution.singularCount,
      outOfRangeCount: solution.outOfRangeCount,
      maxPort1Residual: maxP1Res,
      maxPort2Residual: maxP2Res,
      maxKappa2: maxK,
    },
    notes: [...(params.notes ?? [])],
  };
}

export function exportSoltRecordV1Json(record: SoltCalibrationRecordV1): string {
  return JSON.stringify(record, null, 2);
}

export function importSoltRecordV1Json(
  rawJson: string
): { ok: true; record: SoltCalibrationRecordV1; warnings: string[] } | { ok: false; error: string } {
  const warnings: string[] = [];
  if (rawJson.length > 250_000) {
    return { ok: false, error: 'SOLT calibration record exceeds 250 KB safety limit.' };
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
  if (obj.schema !== SOLT_RECORD_SCHEMA_V1) {
    return {
      ok: false,
      error: `Unsupported schema "${String(obj.schema)}". Expected "${SOLT_RECORD_SCHEMA_V1}".`,
    };
  }
  if (!obj.kit || typeof obj.kit !== 'object') {
    return { ok: false, error: 'Missing calibration kit definition object.' };
  }
  const kit = obj.kit as Record<string, unknown>;
  if (typeof kit.referenceImpedanceOhm !== 'number' || !Number.isFinite(kit.referenceImpedanceOhm) || kit.referenceImpedanceOhm <= 0) {
    return { ok: false, error: 'kit.referenceImpedanceOhm must be a finite strictly positive number.' };
  }
  if (!Array.isArray(kit.port1Standards) || !Array.isArray(kit.port2Standards) || !kit.thruStandard) {
    return { ok: false, error: 'kit must define port1Standards, port2Standards, and thruStandard.' };
  }
  if (!obj.provenance || typeof obj.provenance !== 'object') {
    return { ok: false, error: 'Missing calibration provenance object.' };
  }
  if (!Array.isArray(obj.frequencyGridHz)) {
    return { ok: false, error: 'frequencyGridHz must be an array of numbers.' };
  }
  const known = new Set([
    'schema',
    'recordId',
    'createdAtIso',
    'provenance',
    'kit',
    'frequencyGridHz',
    'summary',
    'notes',
  ]);
  for (const k of Object.keys(obj)) {
    if (!known.has(k)) warnings.push(`Unknown extra field "${k}" preserved during import.`);
  }
  return { ok: true, record: obj as unknown as SoltCalibrationRecordV1, warnings };
}

export function buildSoltReportData(params: {
  title: string;
  kit: SoltCalibrationKit;
  solution: SoltCalibrationSolution;
  correction?: SoltDutCorrectionResult | null;
  uncertainty?: SoltUncertaintyResult | null;
  record?: SoltCalibrationRecordV1;
}): SoltReportData {
  return {
    title: params.title,
    generatedAtIso: new Date().toISOString(),
    kit: params.kit,
    solution: params.solution,
    correction: params.correction ?? null,
    uncertainty: params.uncertainty ?? null,
    record: params.record ?? buildSoltRecordV1({ kit: params.kit, solution: params.solution }),
  };
}

export function formatSoltReportCsv(report: SoltReportData): string {
  const { kit, solution, correction, uncertainty } = report;
  const lines: string[] = [];

  lines.push(['Section', 'Field', 'Value'].map(csvCell).join(','));
  lines.push(['Metadata', 'Title', report.title].map(csvCell).join(','));
  lines.push(['Metadata', 'Schema', SOLT_RECORD_SCHEMA_V1].map(csvCell).join(','));
  lines.push(['Metadata', 'ErrorModelConvention', solution.errorModelConvention].map(csvCell).join(','));
  lines.push(['Metadata', 'Completeness', solution.completeness].map(csvCell).join(','));
  lines.push(['Metadata', 'IsolationMode', solution.isolationMode].map(csvCell).join(','));
  lines.push(['Metadata', 'KitName', kit.name].map(csvCell).join(','));
  lines.push(['Metadata', 'KitVersion', kit.version].map(csvCell).join(','));
  lines.push(['Metadata', 'ReferenceImpedanceOhm', solution.referenceImpedanceOhm].map(csvCell).join(','));
  lines.push(['Metadata', 'CalibratedAtIso', solution.provenance.calibratedAtIso].map(csvCell).join(','));
  lines.push(['Metadata', 'AssumedTerms', solution.provenance.assumedTerms.join('; ') || 'None'].map(csvCell).join(','));
  for (const a of solution.assumptions) lines.push(['Assumption', 'Note', a].map(csvCell).join(','));
  for (const l of solution.limitations) lines.push(['Limitation', 'Note', l].map(csvCell).join(','));

  lines.push('');
  lines.push([
    'FreqHz', 'Status', 'MaxKappa2', 'P1_RMS_Res', 'P2_RMS_Res',
    '|E_DF|', '|E_SF|', '|E_RF|', '|E_LF|', '|E_TF|', '|E_XF|',
    '|E_DR|', '|E_SR|', '|E_RR|', '|E_LR|', '|E_TR|', '|E_XR|',
  ].map(csvCell).join(','));
  for (const pt of solution.points) {
    const e = pt.errorTerms;
    lines.push([
      pt.frequencyHz, pt.status, pt.conditioning.maxKappa2,
      pt.residuals.port1Rms, pt.residuals.port2Rms,
      e ? complexMag(e.edf) : null, e ? complexMag(e.esf) : null, e ? complexMag(e.erf) : null,
      e ? complexMag(e.elf) : null, e ? complexMag(e.etf) : null, e ? complexMag(e.exf) : null,
      e ? complexMag(e.edr) : null, e ? complexMag(e.esr) : null, e ? complexMag(e.err) : null,
      e ? complexMag(e.elr) : null, e ? complexMag(e.etr) : null, e ? complexMag(e.exr) : null,
    ].map(csvCell).join(','));
  }

  if (correction) {
    lines.push('');
    lines.push([
      'DUT_FreqHz', 'Status', 'Raw_|S11|', 'Corr_|S11|', 'Raw_|S21|', 'Corr_|S21|',
      'Raw_AngS21_deg', 'Corr_AngS21_deg', 'Corr_|S12|', 'Corr_|S22|', 'DetMag', 'Passive',
    ].map(csvCell).join(','));
    for (const pt of correction.points) {
      const c = pt.correctedS;
      lines.push([
        pt.frequencyHz, pt.status,
        complexMag(pt.rawS.s11), c ? complexMag(c.s11) : null,
        complexMag(pt.rawS.s21), c ? complexMag(c.s21) : null,
        complexPhaseDeg(pt.rawS.s21), c ? complexPhaseDeg(c.s21) : null,
        c ? complexMag(c.s12) : null, c ? complexMag(c.s22) : null,
        pt.correctionDeterminantMag, pt.isPassiveCorrected === null ? 'UNAVAILABLE' : pt.isPassiveCorrected ? 'YES' : 'NO',
      ].map(csvCell).join(','));
    }
  }

  if (uncertainty && uncertainty.points.length > 0) {
    lines.push('');
    lines.push(['Unc_FreqHz', 'Valid', 'Invalid', 'u(|S11|)', 'u(|S21|)', 'u(|S12|)', 'u(|S22|)'].map(csvCell).join(','));
    for (const u of uncertainty.points) {
      lines.push([
        u.frequencyHz, u.validCount, u.invalidCount,
        u.dutS11MagStdDev, u.dutS21MagStdDev, u.dutS12MagStdDev, u.dutS22MagStdDev,
      ].map(csvCell).join(','));
    }
  }

  return lines.join('\n') + '\n';
}

export function formatSoltReportHtml(report: SoltReportData): string {
  const { kit, solution, correction, uncertainty } = report;

  const calRows = solution.points
    .map((pt) => {
      const e = pt.errorTerms;
      return `<tr>
        <td class="num">${(pt.frequencyHz / 1e9).toFixed(3)} GHz</td>
        <td>${escapeHtml(pt.status)}</td>
        <td class="num">${escapeHtml(fmtNum(pt.conditioning.maxKappa2, 2))}</td>
        <td class="num">${escapeHtml(fmtNum(pt.residuals.port1Rms, 4))}</td>
        <td class="num">${escapeHtml(fmtNum(pt.residuals.port2Rms, 4))}</td>
        <td class="num">${e ? escapeHtml(fmtDb(complexMag(e.edf))) : '—'}</td>
        <td class="num">${e ? escapeHtml(fmtDb(complexMag(e.etf))) : '—'}</td>
        <td class="num">${e ? escapeHtml(fmtDb(complexMag(e.exf))) : '—'}</td>
      </tr>`;
    })
    .join('');

  const dutRows = (correction?.points ?? [])
    .map((pt) => {
      const c = pt.correctedS;
      return `<tr>
        <td class="num">${(pt.frequencyHz / 1e9).toFixed(3)} GHz</td>
        <td>${escapeHtml(pt.status)}</td>
        <td class="num">${escapeHtml(fmtDb(complexMag(pt.rawS.s21)))}</td>
        <td class="num">${c ? escapeHtml(fmtDb(complexMag(c.s21))) : '—'}</td>
        <td class="num">${escapeHtml(fmtDb(complexMag(pt.rawS.s11)))}</td>
        <td class="num">${c ? escapeHtml(fmtDb(complexMag(c.s11))) : '—'}</td>
        <td class="num">${pt.isPassiveCorrected === null ? '—' : pt.isPassiveCorrected ? 'Yes' : 'No'}</td>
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
  <p class="meta">Model: ${escapeHtml(solution.errorModelConvention)} · Completeness: ${escapeHtml(solution.completeness)} · Kit: ${escapeHtml(kit.name)} v${escapeHtml(kit.version)} · Z<sub>0</sub> = ${solution.referenceImpedanceOhm} Ω · Calibrated: ${escapeHtml(solution.provenance.calibratedAtIso)}</p>

  <section class="card">
    <h2>Error Terms, Residuals &amp; Conditioning</h2>
    <table>
      <thead><tr><th>Frequency</th><th>Status</th><th>max κ<sub>2</sub></th><th>P1 RMS Res</th><th>P2 RMS Res</th><th>|E<sub>DF</sub>|</th><th>|E<sub>TF</sub>|</th><th>|E<sub>XF</sub>|</th></tr></thead>
      <tbody>${calRows}</tbody>
    </table>
    <p class="meta" style="margin-top:4px"><em>Small calibration residuals confirm mathematical consistency with the supplied standard models — they do NOT prove absolute physical accuracy or lab calibration traceability.</em></p>
  </section>

  ${dutRows ? `<h2>Raw vs. Coupled 12-Term Corrected DUT</h2>
  <table>
    <thead><tr><th>Frequency</th><th>Status</th><th>Raw |S21|</th><th>Corr |S21|</th><th>Raw |S11|</th><th>Corr |S11|</th><th>Passive</th></tr></thead>
    <tbody>${dutRows}</tbody>
  </table>` : ''}

  ${uncertainty && uncertainty.points.length > 0 ? `<h2>Propagated Calibration + DUT Uncertainty</h2>
  <p class="meta">${escapeHtml(uncertainty.note)} Seed=${uncertainty.seed}, n=${uncertainty.sampleCount}.</p>` : ''}

  <h2>Assumptions &amp; Limitations</h2>
  <ul>${solution.assumptions.map((a) => `<li>${escapeHtml(a)}</li>`).join('')}</ul>
  <ul>${solution.limitations.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ul>
</body>
</html>`;
}
