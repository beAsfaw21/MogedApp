import type {
  DeembeddingReportData,
  DeembeddingResult,
  Thru2xCharacterizationResult,
} from '../../types/virtualLabDeembedding';

/**
 * CSV and self-contained printable HTML engineering report generators for
 * RF fixture de-embedding, simplified 2x-Thru characterization, and
 * measurement reference-plane analysis.
 *
 * Scientific honesty requirement:
 * Failed, singular, invalid, and unavailable frequency points are NEVER
 * silently omitted from reports.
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

function fmtNum(v: number | null | undefined, digits = 4): string {
  if (v === null || v === undefined || Number.isNaN(v)) return '—';
  if (!Number.isFinite(v)) return v > 0 ? '+∞' : '−∞';
  if (Math.abs(v) < 1e-12) return '0';
  const abs = Math.abs(v);
  return abs >= 1e-4 && abs < 1e5 ? v.toFixed(digits).replace(/\.?0+$/, '') : v.toExponential(3);
}

function fmtFreq(hz: number): string {
  if (hz >= 1e9) return `${(hz / 1e9).toFixed(4).replace(/\.?0+$/, '')} GHz`;
  if (hz >= 1e6) return `${(hz / 1e6).toFixed(4).replace(/\.?0+$/, '')} MHz`;
  if (hz >= 1e3) return `${(hz / 1e3).toFixed(4).replace(/\.?0+$/, '')} kHz`;
  return `${hz.toFixed(2)} Hz`;
}

export function buildDeembeddingReportData(
  result: DeembeddingResult,
  thru2x?: Thru2xCharacterizationResult | null
): DeembeddingReportData {
  return {
    title: `RF Fixture De-Embedding Report: ${result.provenance.measuredDatasetName}`,
    generatedAtIso: new Date().toISOString(),
    result,
    thru2x: thru2x ?? null,
  };
}

export function formatDeembeddingReportCsv(report: DeembeddingReportData): string {
  const { result, thru2x } = report;
  const p = result.provenance;
  const rp = result.referencePlanes;
  const s = result.summary;
  const lines: string[] = [];

  lines.push(['Section', 'Field', 'Value'].map(csvCell).join(','));
  lines.push(['Metadata', 'Title', report.title].map(csvCell).join(','));
  lines.push(['Metadata', 'GeneratedAt', report.generatedAtIso].map(csvCell).join(','));
  lines.push(['Metadata', 'Method', p.methodLabel].map(csvCell).join(','));
  lines.push(['Metadata', 'EducationalApproximation', p.isEducationalApproximation ? 'YES' : 'NO'].map(csvCell).join(','));
  lines.push(['Metadata', 'ReferenceImpedanceOhm', p.referenceImpedanceOhm].map(csvCell).join(','));
  lines.push(['Metadata', 'PointCount', p.pointCount].map(csvCell).join(','));
  lines.push(['Metadata', 'StartFreqHz', p.startHz].map(csvCell).join(','));
  lines.push(['Metadata', 'StopFreqHz', p.stopHz].map(csvCell).join(','));
  lines.push(['Dataset', 'MeasuredDatasetId', p.measuredDatasetId].map(csvCell).join(','));
  lines.push(['Dataset', 'MeasuredDatasetName', p.measuredDatasetName].map(csvCell).join(','));
  lines.push(['Fixture', 'LeftFixtureId', p.leftFixtureId].map(csvCell).join(','));
  lines.push(['Fixture', 'LeftFixtureName', p.leftFixtureName].map(csvCell).join(','));
  lines.push(['Fixture', 'RightFixtureId', p.rightFixtureId].map(csvCell).join(','));
  lines.push(['Fixture', 'RightFixtureName', p.rightFixtureName].map(csvCell).join(','));
  if (p.thru2xDatasetName) {
    lines.push(['Fixture', 'Thru2xSource', `${p.thru2xDatasetName} (${p.thru2xDatasetId ?? ''})`].map(csvCell).join(','));
  }
  if (p.knownDutReferenceName) {
    lines.push(['Verification', 'KnownDutReference', p.knownDutReferenceName].map(csvCell).join(','));
  }
  lines.push(['ReferencePlane', 'Path', `${rp.measurementInputLabel} -> ${rp.leftFixtureBoundaryLabel} -> ${rp.dutInputPlaneLabel} | DUT | ${rp.dutOutputPlaneLabel} -> ${rp.rightFixtureBoundaryLabel} -> ${rp.measurementOutputLabel}`].map(csvCell).join(','));
  lines.push(['Summary', 'ValidCount', s.validCount].map(csvCell).join(','));
  lines.push(['Summary', 'IllConditionedCount', s.illConditionedCount].map(csvCell).join(','));
  lines.push(['Summary', 'SingularCount', s.singularCount].map(csvCell).join(','));
  lines.push(['Summary', 'InvalidInputCount', s.invalidInputCount].map(csvCell).join(','));
  lines.push(['Summary', 'MaxFixtureConditionNumber', s.maxFixtureConditionNumber].map(csvCell).join(','));
  lines.push(['Summary', 'MaxRecascadeResidual', s.maxRecascadeResidual].map(csvCell).join(','));
  lines.push(['Summary', 'PassiveCount', s.passiveCount].map(csvCell).join(','));
  lines.push(['Summary', 'NonPassiveCount', s.nonPassiveCount].map(csvCell).join(','));
  lines.push(['Summary', 'ReciprocalCount', s.reciprocalCount].map(csvCell).join(','));
  lines.push(['Summary', 'NonReciprocalCount', s.nonReciprocalCount].map(csvCell).join(','));

  if (thru2x) {
    lines.push(['Thru2x', 'Method', thru2x.methodLabel].map(csvCell).join(','));
    lines.push(['Thru2x', 'Summary', thru2x.summary.overallNote].map(csvCell).join(','));
    lines.push(['Thru2x', 'MaxSymmetryDelta', thru2x.summary.maxSymmetryDelta].map(csvCell).join(','));
    lines.push(['Thru2x', 'MaxReciprocityDelta', thru2x.summary.maxReciprocityDelta].map(csvCell).join(','));
  }

  for (const a of result.assumptions) {
    lines.push(['Assumption', 'Note', a].map(csvCell).join(','));
  }
  for (const l of result.limitations) {
    lines.push(['Limitation', 'Note', l].map(csvCell).join(','));
  }

  lines.push('');
  lines.push(
    [
      'FrequencyHz',
      'Status',
      'Meas_S21_dB',
      'DUT_S21_dB',
      'Meas_S21_deg',
      'DUT_S21_deg',
      'Meas_S11_dB',
      'DUT_S11_dB',
      'Meas_S12_dB',
      'DUT_S12_dB',
      'Meas_S22_dB',
      'DUT_S22_dB',
      'Left_IL_dB',
      'Right_IL_dB',
      'Kappa_Left',
      'Kappa_Right',
      'Recascade_Residual',
      'IsPassive',
      'IsReciprocal',
      'Ref_MaxAbsErr',
      'FailureReason',
    ]
      .map(csvCell)
      .join(',')
  );

  for (const pt of result.points) {
    lines.push(
      [
        pt.frequencyHz,
        pt.status,
        pt.metrics.measuredS21Db,
        pt.metrics.dutS21Db,
        pt.metrics.measuredS21PhaseDeg,
        pt.metrics.dutS21PhaseDeg,
        pt.metrics.measuredS11Db,
        pt.metrics.dutS11Db,
        pt.metrics.measuredS12Db,
        pt.metrics.dutS12Db,
        pt.metrics.measuredS22Db,
        pt.metrics.dutS22Db,
        pt.metrics.leftFixture.insertionLossDb,
        pt.metrics.rightFixture.insertionLossDb,
        pt.numerical.leftConditionNumber,
        pt.numerical.rightConditionNumber,
        pt.numerical.recascadeResidualFrobenius,
        pt.physicalDiagnostics ? (pt.physicalDiagnostics.isPassive ? 'PASS' : 'FAIL') : 'UNAVAILABLE',
        pt.physicalDiagnostics ? (pt.physicalDiagnostics.isReciprocal ? 'PASS' : 'FAIL') : 'UNAVAILABLE',
        pt.referenceComparison?.maxAbsError ?? null,
        pt.failureReason ?? '',
      ]
        .map(csvCell)
        .join(',')
    );
  }

  return lines.join('\n') + '\n';
}

export function formatDeembeddingReportHtml(report: DeembeddingReportData): string {
  const { result, thru2x } = report;
  const p = result.provenance;
  const rp = result.referencePlanes;
  const s = result.summary;

  const badge = (status: string) => {
    const color =
      status === 'valid'
        ? '#0f766e'
        : status === 'ill-conditioned'
          ? '#a16207'
          : '#b91c1c';
    return `<span style="display:inline-block;background:${color};color:#fff;padding:1px 6px;border-radius:4px;font-size:10px;font-weight:600;text-transform:uppercase">${escapeHtml(status)}</span>`;
  };

  const rowsHtml = result.points
    .map(
      (pt) => `<tr>
        <td class="num">${escapeHtml(fmtFreq(pt.frequencyHz))}</td>
        <td>${badge(pt.status)}</td>
        <td class="num">${escapeHtml(fmtNum(pt.metrics.measuredS21Db, 2))}</td>
        <td class="num">${escapeHtml(fmtNum(pt.metrics.dutS21Db, 2))}</td>
        <td class="num">${escapeHtml(fmtNum(pt.metrics.measuredS11Db, 2))}</td>
        <td class="num">${escapeHtml(fmtNum(pt.metrics.dutS11Db, 2))}</td>
        <td class="num">${escapeHtml(fmtNum(pt.numerical.maxFixtureConditionNumber, 2))}</td>
        <td class="num">${escapeHtml(fmtNum(pt.numerical.recascadeResidualFrobenius, 2))}</td>
        <td>${pt.physicalDiagnostics ? `${pt.physicalDiagnostics.isPassive ? 'P' : 'NP'} / ${pt.physicalDiagnostics.isReciprocal ? 'R' : 'NR'}` : escapeHtml(pt.failureReason ?? '—')}</td>
      </tr>`
    )
    .join('');

  const thru2xHtml = thru2x
    ? `<section class="card">
        <h2>2x-Thru Characterization (Educational Approximation)</h2>
        <p class="meta"><strong>${escapeHtml(thru2x.sourceDatasetName)}</strong> · ${escapeHtml(thru2x.methodLabel)}<br/>
        ${escapeHtml(thru2x.summary.overallNote)} · Max |S11−S22|: ${escapeHtml(fmtNum(thru2x.summary.maxSymmetryDelta, 4))} · Max |S21−S12|: ${escapeHtml(fmtNum(thru2x.summary.maxReciprocityDelta, 4))}</p>
      </section>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(report.title)}</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; color: #18181b; margin: 24px; line-height: 1.45; font-size: 12px; }
  h1 { margin: 0 0 4px; font-size: 20px; }
  h2 { margin: 16px 0 6px; font-size: 14px; border-bottom: 1px solid #d4d4d8; padding-bottom: 3px; }
  .meta { color: #52525b; font-size: 11px; margin: 0 0 10px; }
  .card { border: 1px solid #e4e4e7; border-radius: 6px; padding: 10px 12px; margin-bottom: 12px; background: #fafafa; }
  .plane { font-family: ui-monospace, monospace; font-size: 11px; background: #f4f4f5; padding: 6px 8px; border-radius: 4px; }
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
  <p class="meta">Generated: ${escapeHtml(report.generatedAtIso)} · Method: ${escapeHtml(p.methodLabel)} · Z<sub>0</sub> = ${p.referenceImpedanceOhm} Ω · Points: ${p.pointCount}</p>

  <section class="card">
    <h2>Provenance &amp; Reference-Plane Definition</h2>
    <p class="meta">
      <strong>Measured:</strong> ${escapeHtml(p.measuredDatasetName)} (${escapeHtml(p.measuredDatasetId)})<br/>
      <strong>Left Fixture (F<sub>L</sub>):</strong> ${escapeHtml(p.leftFixtureName)} (${escapeHtml(p.leftFixtureId)})<br/>
      <strong>Right Fixture (F<sub>R</sub>):</strong> ${escapeHtml(p.rightFixtureName)} (${escapeHtml(p.rightFixtureId)})
    </p>
    <div class="plane">${escapeHtml(rp.measurementInputLabel)} → ${escapeHtml(rp.leftFixtureBoundaryLabel)} → [${escapeHtml(rp.dutInputPlaneLabel)} | DUT | ${escapeHtml(rp.dutOutputPlaneLabel)}] → ${escapeHtml(rp.rightFixtureBoundaryLabel)} → ${escapeHtml(rp.measurementOutputLabel)}</div>
    <p class="meta" style="margin-top:6px"><em>${escapeHtml(rp.physicalNote)}</em></p>
  </section>

  ${thru2xHtml}

  <section class="card">
    <h2>Summary &amp; Diagnostics</h2>
    <p class="meta">${escapeHtml(s.overallNote)} · Max fixture κ<sub>2</sub>(T̃): ${escapeHtml(fmtNum(s.maxFixtureConditionNumber, 2))} · Max re-cascade residual: ${escapeHtml(fmtNum(s.maxRecascadeResidual, 2))} · Passive/Non-Passive: ${s.passiveCount}/${s.nonPassiveCount} · Reciprocal/Non-Reciprocal: ${s.reciprocalCount}/${s.nonReciprocalCount}</p>
    ${result.fatalError ? `<p style="color:#b91c1c;font-weight:600">Fatal error: ${escapeHtml(result.fatalError)}</p>` : ''}
  </section>

  <h2>Per-Frequency Results (All Points Retained)</h2>
  <table>
    <thead>
      <tr>
        <th>Frequency</th><th>Status</th><th>Meas S21 (dB)</th><th>DUT S21 (dB)</th>
        <th>Meas S11 (dB)</th><th>DUT S11 (dB)</th><th>max κ<sub>2</sub></th><th>Residual</th><th>Pass/Recip or Error</th>
      </tr>
    </thead>
    <tbody>${rowsHtml || '<tr><td colspan="9">No frequency points available.</td></tr>'}</tbody>
  </table>
  <p class="meta" style="margin-top:4px">Legend: P = Passive, NP = Non-Passive (min eig(I−S†S) &lt; −tol), R = Reciprocal, NR = Non-Reciprocal.</p>

  <h2>Assumptions</h2>
  <ul>${result.assumptions.map((a) => `<li>${escapeHtml(a)}</li>`).join('')}</ul>

  <h2>Scientific Limitations</h2>
  <ul>${result.limitations.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ul>
</body>
</html>`;
}
