import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { runSoltVerificationSuite } from './soltVerification.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

describe('soltVerification — independent reference isolation & 14 benchmarks', () => {
  it('referenceSolt.ts has zero imports from production RF or calibration modules', () => {
    const refPath = path.join(__dirname, 'referenceSolt.ts');
    const source = readFileSync(refPath, 'utf8');
    const forbidden = [
      '../soltCalibration',
      '../soltCorrection',
      '../sParameters',
      '../deembedding',
      '../complexImpedance',
      '../touchstone',
      '../uncertaintyAnalysis',
    ];
    for (const mod of forbidden) {
      assert.equal(
        source.includes(mod),
        false,
        `referenceSolt.ts must not import production module "${mod}"`
      );
    }
  });

  it('passes all 14 classified SOLT verification benchmarks', () => {
    const results = runSoltVerificationSuite();
    assert.equal(results.length, 14);

    const independentCount = results.filter((r) => r.methodKind === 'independent-reference').length;
    const crossModCount = results.filter((r) => r.methodKind === 'cross-module-consistency').length;
    const numStabCount = results.filter((r) => r.methodKind === 'numerical-stability').length;

    assert.equal(independentCount, 8);
    assert.equal(crossModCount, 2);
    assert.equal(numStabCount, 4);

    const failed = results.filter((r) => r.status !== 'pass');
    assert.equal(
      failed.length,
      0,
      `Failed SOLT benchmarks: ${failed.map((f) => `${f.id} (${f.metrics.filter((m) => m.status !== 'pass').map((m) => `${m.metric}: ${m.note}`).join('; ')})`).join(' | ')}`
    );
  });
});
