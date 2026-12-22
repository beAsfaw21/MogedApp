// @ts-expect-error bun:test types are provided by the Bun runtime
import { describe, expect, test } from 'bun:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compareScalar } from './referenceMath';
import {
  runCrossModuleConsistencyChecks,
  runNumericalStabilityChecks,
} from './crossValidation';
import {
  runIndependentReferenceChecks,
  runVerificationSuite,
} from './verificationEngine';
import {
  ANALYSIS_RECORD_SCHEMA_V1,
  createRfAnalysisRecordV1,
  exportRfAnalysisRecordV1Json,
  formatVerificationReportHtml,
  formatVerificationReportJson,
  importRfAnalysisRecordV1Json,
} from './verificationRecords';
import { BENCHMARK_CATALOG } from './referenceCases';

describe('RF Verification & Benchmark Suite', () => {
  test('reference modules have zero imports from production RF modules', () => {
    const refDir = path.dirname(fileURLToPath(import.meta.url));
    const refFiles = fs
      .readdirSync(refDir)
      .filter((name) => name.startsWith('reference') && name.endsWith('.ts'));

    expect(refFiles.length).toBeGreaterThanOrEqual(6);
    for (const file of refFiles) {
      const content = fs.readFileSync(path.join(refDir, file), 'utf8');
      const importMatches = [...content.matchAll(/from\s+['"]([^'"]+)['"]/g)];
      for (const m of importMatches) {
        const spec = m[1];
        const allowed = spec.startsWith('./') || spec.startsWith('../../../types/');
        expect(allowed).toBe(true);
      }
      expect(content).not.toMatch(/Math\.random\s*\(/);
    }
  });

  test('compareScalar handles zero, tiny, huge, ±Infinity, and NaN/unavailable correctly', () => {
    const tol = { abs: 1e-9, rel: 1e-6, rationale: 'unit test' };

    expect(compareScalar(0, 0, tol).status).toBe('pass');
    expect(compareScalar(5e-10, 0, tol).status).toBe('pass');
    expect(compareScalar(1e-8, 0, tol).status).toBe('fail');

    expect(compareScalar(1e-20, 1e-20, tol).status).toBe('pass');
    expect(compareScalar(1e15 + 1e8, 1e15, tol).status).toBe('pass');
    expect(compareScalar(1e15 + 1e11, 1e15, tol).status).toBe('fail');

    expect(compareScalar(Infinity, Infinity, tol).status).toBe('pass');
    expect(compareScalar(-Infinity, -Infinity, tol).status).toBe('pass');
    expect(compareScalar(Infinity, -Infinity, tol).status).toBe('fail');
    expect(compareScalar(Infinity, 100, tol).status).toBe('fail');

    expect(compareScalar(NaN, 10, tol).status).toBe('unavailable');
    expect(compareScalar(10, NaN, tol).status).toBe('unavailable');
    expect(compareScalar(null, 10, tol).status).toBe('unavailable');
    expect(compareScalar(undefined, 10, tol).status).toBe('unavailable');
  });

  test('benchmark catalog has unique stable IDs and explicit scientific classification', () => {
    const ids = BENCHMARK_CATALOG.map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);

    const indep = BENCHMARK_CATALOG.filter((d) => d.methodKind === 'independent-reference');
    const xmod = BENCHMARK_CATALOG.filter((d) => d.methodKind === 'cross-module-consistency');
    const bnd = BENCHMARK_CATALOG.filter((d) => d.methodKind === 'numerical-stability');
    expect(indep.length).toBe(11);
    expect(xmod.length).toBe(12);
    expect(bnd.length).toBe(7);
  });

  test('all independent analytical reference checks pass', () => {
    const results = runIndependentReferenceChecks();
    expect(results.length).toBe(11);
    for (const r of results) {
      expect(r.methodKind).toBe('independent-reference');
      if (r.status !== 'pass') {
        console.error(`Independent check failed: ${r.id}`, JSON.stringify(r, null, 2));
      }
      expect(r.status).toBe('pass');
    }
  });

  test('all cross-module consistency checks pass and are NOT labeled independent', () => {
    const results = runCrossModuleConsistencyChecks();
    expect(results.length).toBe(12);
    for (const r of results) {
      expect(r.methodKind).toBe('cross-module-consistency');
      if (r.status !== 'pass') {
        console.error(`Cross-module check failed: ${r.id}`, JSON.stringify(r, null, 2));
      }
      expect(r.status).toBe('pass');
    }
  });

  test('all numerical stability boundary checks pass', () => {
    const results = runNumericalStabilityChecks();
    expect(results.length).toBe(7);
    for (const r of results) {
      expect(r.methodKind).toBe('numerical-stability');
      if (r.status !== 'pass') {
        console.error(`Boundary check failed: ${r.id}`, JSON.stringify(r, null, 2));
      }
      expect(r.status).toBe('pass');
    }
  });

  test('runVerificationSuite filters accurately and preserves unavailable counts', () => {
    const full = runVerificationSuite({ suiteId: 'all', domainFilter: 'all' });
    expect(full.totalCount).toBe(30);
    expect(full.passCount).toBe(30);
    expect(full.failCount).toBe(0);
    expect(full.unavailableCount).toBe(0);

    const noiseOnly = runVerificationSuite({ suiteId: 'independent-references', domainFilter: 'noise' });
    expect(noiseOnly.totalCount).toBe(2);
    expect(noiseOnly.results.every((r) => r.domain === 'noise')).toBe(true);
  });

  test('JSON and HTML verification reports preserve values, units, tolerances, and unavailable semantics', () => {
    const suite = runVerificationSuite({ suiteId: 'independent-references', domainFilter: 'impedance' });
    const json = formatVerificationReportJson(suite);
    const parsed = JSON.parse(json);
    expect(parsed.schemaVersion).toBe('mogedlab-verification-report/v1');
    expect(parsed.totalCount).toBe(suite.totalCount);

    // Inject a synthetic unavailable case to prove HTML report does not disguise it as pass
    const withUnavail = {
      ...suite,
      totalCount: suite.totalCount + 1,
      unavailableCount: 1,
      results: [
        ...suite.results,
        {
          ...suite.results[0],
          id: 'SYN-UNAVAIL-01',
          status: 'unavailable' as const,
          metrics: [
            {
              ...suite.results[0].metrics[0],
              actual: null,
              status: 'unavailable' as const,
            },
          ],
        },
      ],
    };
    const html = formatVerificationReportHtml(withUnavail);
    expect(html).toContain('UNAVAILABLE');
    expect(html).toContain('SYN-UNAVAIL-01');
    expect(html).toContain('does not constitute external certification');
    expect(html).not.toContain('<script>');
  });

  test('mogedlab-rf-analysis-record/v1 round-trips cleanly and rejects invalid/oversized records', () => {
    const record = createRfAnalysisRecordV1({
      recordId: 'test-rec-001',
      analysisType: 'rf-benchmark-suite',
      referenceImpedanceOhm: 50,
      frequencyConfig: {
        startHz: 0.8e9,
        stopHz: 1.2e9,
        points: 11,
        spacing: 'linear',
        centerFrequencyHz: 1e9,
      },
      temperatureConfig: {
        physicalTempK: 300,
        referenceTempK: 290,
      },
      noiseAccountingMode: 'component-thermal',
      seed: 42,
      resultSummary: {
        status: 'pass',
        metrics: { passCount: 30, failCount: 0 },
      },
    });
    expect(record.schema).toBe(ANALYSIS_RECORD_SCHEMA_V1);

    const exported = exportRfAnalysisRecordV1Json(record);
    const reimported = importRfAnalysisRecordV1Json(exported);
    expect(reimported.ok).toBe(true);
    expect(reimported.record?.recordId).toBe('test-rec-001');
    expect(reimported.record?.seed).toBe(42);
    expect(reimported.warnings.length).toBe(0);

    // Unknown extra field emits warning but remains safely ignored
    const withExtra = JSON.stringify({ ...record, unknownExtraField: 'ignored' });
    const extraImp = importRfAnalysisRecordV1Json(withExtra);
    expect(extraImp.ok).toBe(true);
    expect(extraImp.warnings.length).toBeGreaterThan(0);

    // Wrong schema version rejected
    const badSchema = JSON.stringify({ ...record, schema: 'wrong-schema/v9' });
    expect(importRfAnalysisRecordV1Json(badSchema).ok).toBe(false);

    // Negative Z0 rejected
    const badZ0 = JSON.stringify({ ...record, referenceImpedanceOhm: -50 });
    expect(importRfAnalysisRecordV1Json(badZ0).ok).toBe(false);

    // Oversized array (waveform/MC dump) rejected
    const hugeArray = JSON.stringify({
      ...record,
      samplingAssumptions: Array.from({ length: 250 }, (_, i) => `s${i}`),
    });
    expect(importRfAnalysisRecordV1Json(hugeArray).ok).toBe(false);

    // Malformed JSON rejected
    expect(importRfAnalysisRecordV1Json('{not valid json').ok).toBe(false);
  });
});
