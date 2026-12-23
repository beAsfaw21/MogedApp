import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { runUncertaintyVerificationSuite } from './uncertaintyVerification.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

describe('uncertaintyVerification — independent reference isolation & 14 benchmarks', () => {
  it('referenceUncertainty.ts has zero imports from production RF or uncertainty modules', () => {
    const refPath = path.join(__dirname, 'referenceUncertainty.ts');
    const source = readFileSync(refPath, 'utf8');
    const forbidden = [
      '../uncertaintyAnalysis',
      '../sParameters',
      '../deembedding',
      '../toleranceAnalysis',
      '../environmentalRobustness',
      '../complexImpedance',
      '../lossAwareMatching',
    ];
    for (const mod of forbidden) {
      assert.equal(
        source.includes(mod),
        false,
        `referenceUncertainty.ts must not import production module "${mod}"`
      );
    }
  });

  it('passes all 14 classified uncertainty verification benchmarks', () => {
    const results = runUncertaintyVerificationSuite();
    assert.equal(results.length, 14);

    const independentCount = results.filter((r) => r.methodKind === 'independent-reference').length;
    const crossModCount = results.filter((r) => r.methodKind === 'cross-module-consistency').length;
    const numStabCount = results.filter((r) => r.methodKind === 'numerical-stability').length;

    assert.equal(independentCount, 8);
    assert.equal(crossModCount, 3);
    assert.equal(numStabCount, 3);

    const failed = results.filter((r) => r.status !== 'pass');
    assert.equal(
      failed.length,
      0,
      `Failed benchmarks: ${failed.map((f) => `${f.id} (${f.metrics.filter((m) => m.status !== 'pass').map((m) => `${m.metric}: ${m.note}`).join('; ')})`).join(' | ')}`
    );
  });
});
