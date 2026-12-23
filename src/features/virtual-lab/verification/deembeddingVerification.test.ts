import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';
import { runDeembeddingVerificationSuite } from './deembeddingVerification.ts';

describe('RF Fixture De-Embedding Independent Verification Suite', () => {
  it('referenceDeembedding.ts has zero imports from production RF modules', () => {
    const src = readFileSync(
      resolve('src/features/virtual-lab/verification/referenceDeembedding.ts'),
      'utf8'
    );
    assert.equal(src.includes('../deembedding'), false);
    assert.equal(src.includes('../sParameters'), false);
    assert.equal(src.includes('../complexImpedance'), false);
    assert.equal(src.includes('../touchstone'), false);
  });

  it('passes all 12 classified de-embedding verification benchmarks', () => {
    const results = runDeembeddingVerificationSuite();
    assert.equal(results.length, 12);

    const indep = results.filter((r) => r.methodKind === 'independent-reference');
    const xmod = results.filter((r) => r.methodKind === 'cross-module-consistency');
    const num = results.filter((r) => r.methodKind === 'numerical-stability');

    assert.equal(indep.length, 6);
    assert.equal(xmod.length, 2);
    assert.equal(num.length, 4);

    for (const r of results) {
      assert.equal(
        r.status,
        'pass',
        `Benchmark ${r.id} (${r.title}) failed: ${r.metrics
          .filter((m) => m.status !== 'pass')
          .map((m) => `${m.metric}: ${m.note}`)
          .join(' | ')}`
      );
    }
  });
});
