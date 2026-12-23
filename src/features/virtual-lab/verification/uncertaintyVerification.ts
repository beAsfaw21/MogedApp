import type {
  BenchmarkScalarMetricResult,
  NumericalToleranceSpec,
  VerificationBenchmarkResult,
  VerificationStatus,
} from '../../../types/virtualLabVerification';
import type { UncertaintySource } from '../../../types/virtualLabUncertainty';
import { complex } from '../complexImpedance';
import { buildTwoPortDataset } from '../sParameters';
import { deembedTwoPortFixtures } from '../deembedding';
import {
  DEFAULT_UNCERTAINTY_SAMPLING,
  propagateDeembeddingUncertainty,
  propagateUncertainty,
} from '../uncertaintyAnalysis';
import { compareScalar } from './referenceMath';
import {
  refCovarianceVariance,
  refLinearFn,
  refLinearGradient,
  refSquareExactStats,
  refUniformStdDev,
} from './referenceUncertainty';

/**
 * Standalone 14-benchmark verification suite for RF Measurement Uncertainty
 * Quantification & Error Propagation.
 *
 * Kept separate from BENCHMARK_CATALOG so existing 30-benchmark regression
 * assertions in verificationEngine.test.ts remain completely untouched.
 */

const EXACT_TOL: NumericalToleranceSpec = {
  abs: 1e-8,
  rel: 1e-7,
  rationale: 'Central finite-difference agreement with analytical derivatives and covariance propagation.',
};

const MC_TOL: NumericalToleranceSpec = {
  abs: 0.08,
  rel: 0.12,
  rationale: 'Finite-sample deterministic Monte Carlo statistical tolerance (n=2000).',
};

const BOOL_TOL: NumericalToleranceSpec = {
  abs: 0,
  rel: 0,
  rationale: 'Exact contract / rejection assertion.',
};

function makeMetric(
  metric: string,
  unit: string,
  actual: number | null | undefined,
  expected: number | null | undefined,
  tolerance: NumericalToleranceSpec
): BenchmarkScalarMetricResult {
  const ev = compareScalar(actual, expected, tolerance);
  return {
    metric,
    unit,
    actual: ev.actual,
    expected: ev.expected,
    absError: ev.absError,
    relError: ev.relError,
    tolerance,
    status: ev.status,
    note: ev.message,
  };
}

function makeBool(metric: string, passed: boolean, note: string): BenchmarkScalarMetricResult {
  return {
    metric,
    unit: 'flag',
    actual: passed ? 1 : 0,
    expected: 1,
    absError: passed ? 0 : 1,
    relError: null,
    tolerance: BOOL_TOL,
    status: passed ? 'pass' : 'fail',
    note,
  };
}

function finalize(
  id: string,
  methodKind: VerificationBenchmarkResult['methodKind'],
  title: string,
  description: string,
  inputSummary: string,
  derivation: string,
  metrics: readonly BenchmarkScalarMetricResult[]
): VerificationBenchmarkResult {
  const status: VerificationStatus = metrics.some((m) => m.status === 'fail')
    ? 'fail'
    : metrics.some((m) => m.status === 'unavailable')
      ? 'unavailable'
      : 'pass';
  return {
    id,
    domain: 'two-port',
    methodKind,
    title,
    description,
    inputSummary,
    derivation,
    assumptions: ['Deterministic Mulberry32 PRNG seed where sampling is used.'],
    implementationVersion: '1.0.0',
    status,
    metrics,
    diagnostics: [],
  };
}

function mkSrc(id: string, nominal: number, stdU: number, dist: UncertaintySource['distribution'] = 'normal', quant: UncertaintySource['quantifierKind'] = 'standard'): UncertaintySource {
  return {
    id,
    label: id,
    meaning: `Test source ${id}`,
    domain: 's-parameter',
    nominalValue: nominal,
    unit: 'unitless',
    distribution: dist,
    quantifierKind: quant,
    value: stdU,
    enabled: stdU > 0,
  };
}

function singleDs(id: string, s: { s11: [number, number]; s12: [number, number]; s21: [number, number]; s22: [number, number] }) {
  return buildTwoPortDataset({
    id,
    name: id,
    description: id,
    referenceImpedanceOhm: 50,
    sourceKind: 'ideal-model',
    equationsNote: 'test',
    rawPoints: [
      {
        frequencyHz: 1e9,
        sParams: {
          s11: complex(s.s11[0], s.s11[1]),
          s12: complex(s.s12[0], s.s12[1]),
          s21: complex(s.s21[0], s.s21[1]),
          s22: complex(s.s22[0], s.s22[1]),
        },
      },
    ],
  });
}

export function runUncertaintyVerificationSuite(): VerificationBenchmarkResult[] {
  const results: VerificationBenchmarkResult[] = [];
  const linearOut = [{ key: 'y', label: 'y', unit: 'u' }];

  // 1. Zero input uncertainty -> zero propagated uncertainty
  {
    const res = propagateUncertainty({
      label: 'Zero unc',
      sources: [mkSrc('x0', 2, 0), mkSrc('x1', 1, 0)],
      outputs: linearOut,
      correlation: { mode: 'independent' },
      sampling: { ...DEFAULT_UNCERTAINTY_SAMPLING, sampleCount: 50 },
      evaluate: (v) => ({ ok: true, values: { y: refLinearFn(v) } }),
    });
    results.push(
      finalize('UNC-IND-ZERO-01', 'independent-reference', 'Zero input uncertainty yields zero output uncertainty', 'Smooth valid function with u(x)=0.', 'y=2x0-3x1, u=0', 'Exact zero variance.', [
        makeMetric('FO u_y', 'u', res.firstOrderOutputs[0]?.combinedStdUncertainty, 0, EXACT_TOL),
        makeMetric('MC stdDev', 'u', res.monteCarloOutputs[0]?.stdDev, 0, EXACT_TOL),
      ])
    );
  }

  // 2. Linear sensitivity matches analytical derivatives
  {
    const grad = refLinearGradient();
    const res = propagateUncertainty({
      label: 'Linear deriv',
      sources: [mkSrc('x0', 5, 0.2), mkSrc('x1', 2, 0.3)],
      outputs: linearOut,
      correlation: { mode: 'independent' },
      sampling: { ...DEFAULT_UNCERTAINTY_SAMPLING, analysisMode: 'sensitivity' },
      evaluate: (v) => ({ ok: true, values: { y: refLinearFn(v) } }),
    });
    const sens = res.firstOrderOutputs[0]?.sensitivities ?? [];
    results.push(
      finalize('UNC-IND-DERIV-01', 'independent-reference', 'Central-difference sensitivity matches analytical derivatives', 'y=2x0-3x1 -> ∂y/∂x0=2, ∂y/∂x1=-3.', 'x0=5, x1=2', 'Analytical gradient [2, -3].', [
        makeMetric('∂y/∂x0', '1', sens[0]?.partialDerivative, grad[0], EXACT_TOL),
        makeMetric('∂y/∂x1', '1', sens[1]?.partialDerivative, grad[1], EXACT_TOL),
      ])
    );
  }

  // 3. First-order propagation matches independent covariance calculation
  {
    const corr = [[1, 0.6], [0.6, 1]];
    const u = [0.2, 0.3];
    const expStd = Math.sqrt(refCovarianceVariance(refLinearGradient(), u, corr));
    const res = propagateUncertainty({
      label: 'Cov prop',
      sources: [mkSrc('x0', 5, u[0]), mkSrc('x1', 2, u[1])],
      outputs: linearOut,
      correlation: { mode: 'matrix', matrix: corr },
      sampling: { ...DEFAULT_UNCERTAINTY_SAMPLING, analysisMode: 'sensitivity' },
      evaluate: (v) => ({ ok: true, values: { y: refLinearFn(v) } }),
    });
    results.push(
      finalize('UNC-IND-COV-01', 'independent-reference', 'First-order propagation matches J Σ_x Jᵀ with ρ=0.6', 'Tests full off-diagonal covariance term.', 'u=[0.2, 0.3], ρ=0.6', 'u_y = √(J Σ Jᵀ).', [
        makeMetric('u_y', 'u', res.firstOrderOutputs[0]?.combinedStdUncertainty, expStd, EXACT_TOL),
      ])
    );
  }

  // 4. Independent sources produce expected combined variance
  {
    const u = [0.5, 0.4];
    const expStd = Math.sqrt(refCovarianceVariance(refLinearGradient(), u, [[1, 0], [0, 1]]));
    const res = propagateUncertainty({
      label: 'Indep var',
      sources: [mkSrc('x0', 1, u[0]), mkSrc('x1', 1, u[1])],
      outputs: linearOut,
      correlation: { mode: 'independent' },
      sampling: { ...DEFAULT_UNCERTAINTY_SAMPLING, analysisMode: 'sensitivity' },
      evaluate: (v) => ({ ok: true, values: { y: refLinearFn(v) } }),
    });
    results.push(
      finalize('UNC-IND-RSS-01', 'independent-reference', 'Independent sources sum in quadrature (RSS)', 'Off-diagonal covariance = 0.', 'y=2x0-3x1, u=[0.5, 0.4]', '√((2·0.5)² + (−3·0.4)²).', [
        makeMetric('u_y', 'u', res.firstOrderOutputs[0]?.combinedStdUncertainty, expStd, EXACT_TOL),
      ])
    );
  }

  // 5. Perfectly correlated sources (ρ=+1 and ρ=-1)
  {
    const u = [0.5, 0.5];
    const expPos = Math.abs(2 * u[0] - 3 * u[1]); // 0.5
    const expNeg = Math.abs(2 * u[0] + 3 * u[1]); // 2.5
    const rPos = propagateUncertainty({
      label: 'Corr +1',
      sources: [mkSrc('x0', 1, u[0]), mkSrc('x1', 1, u[1])],
      outputs: linearOut,
      correlation: { mode: 'matrix', matrix: [[1, 1], [1, 1]] },
      sampling: { ...DEFAULT_UNCERTAINTY_SAMPLING, analysisMode: 'sensitivity' },
      evaluate: (v) => ({ ok: true, values: { y: refLinearFn(v) } }),
    });
    const rNeg = propagateUncertainty({
      label: 'Corr -1',
      sources: [mkSrc('x0', 1, u[0]), mkSrc('x1', 1, u[1])],
      outputs: linearOut,
      correlation: { mode: 'matrix', matrix: [[1, -1], [-1, 1]] },
      sampling: { ...DEFAULT_UNCERTAINTY_SAMPLING, analysisMode: 'sensitivity' },
      evaluate: (v) => ({ ok: true, values: { y: refLinearFn(v) } }),
    });
    results.push(
      finalize('UNC-IND-PERFCORR-01', 'independent-reference', 'Perfectly correlated singular PSD cases (ρ = +1, −1)', 'Tests algebraic cancellation and addition under singular PSD matrices.', 'y=2x0-3x1, u=[0.5, 0.5]', '|2u0 - 3u1|=0.5, |2u0 + 3u1|=2.5.', [
        makeMetric('u_y (ρ=+1)', 'u', rPos.firstOrderOutputs[0]?.combinedStdUncertainty, expPos, EXACT_TOL),
        makeMetric('u_y (ρ=−1)', 'u', rNeg.firstOrderOutputs[0]?.combinedStdUncertainty, expNeg, EXACT_TOL),
        makeBool('Flagged singular PSD', rPos.correlationIsSingularPsd && rNeg.correlationIsSingularPsd, 'PSD boundary flagged.'),
      ])
    );
  }

  // 6. Fixed-seed sampling is reproducible
  {
    const runOnce = () =>
      propagateUncertainty({
        label: 'Repro',
        sources: [mkSrc('x0', 1, 0.3), mkSrc('x1', 2, 0.2)],
        outputs: linearOut,
        correlation: { mode: 'independent' },
        sampling: { ...DEFAULT_UNCERTAINTY_SAMPLING, sampleCount: 150, seed: 12345 },
        evaluate: (v) => ({ ok: true, values: { y: refLinearFn(v) } }),
      });
    const a = runOnce().monteCarloOutputs[0];
    const b = runOnce().monteCarloOutputs[0];
    results.push(
      finalize('UNC-XMOD-REPRO-01', 'cross-module-consistency', 'Fixed-seed Mulberry32 sampling is strictly reproducible', 'Two identical runs yield bit-identical mean, stdDev, and P95.', 'seed=12345, n=150', 'Identical PRNG stream.', [
        makeMetric('Mean diff', 'u', a.mean, b.mean, { abs: 0, rel: 0, rationale: 'Exact repeatability.' }),
        makeMetric('StdDev diff', 'u', a.stdDev, b.stdDev, { abs: 0, rel: 0, rationale: 'Exact repeatability.' }),
      ])
    );
  }

  // 7. Uniform distribution statistics match theoretical stdDev = a/√3
  {
    const a = 1.0;
    const expStd = refUniformStdDev(a);
    const res = propagateUncertainty({
      label: 'Uniform',
      sources: [mkSrc('x0', 5, a, 'uniform', 'bounded')],
      outputs: [{ key: 'y', label: 'y', unit: 'u' }],
      correlation: { mode: 'independent' },
      sampling: { ...DEFAULT_UNCERTAINTY_SAMPLING, analysisMode: 'monte-carlo', sampleCount: 2000, seed: 77 },
      evaluate: (v) => ({ ok: true, values: { y: v[0] } }),
    });
    const mc = res.monteCarloOutputs[0];
    results.push(
      finalize('UNC-IND-UNIFORM-01', 'independent-reference', 'Uniform[4, 6] moments agree with theory (μ=5, σ=1/√3)', 'Monte Carlo n=2000 check against exact uniform variance.', 'a=1.0, seed=77, n=2000', 'σ = a/√3 ≈ 0.5774.', [
        makeMetric('Mean', 'u', mc.mean, 5, MC_TOL),
        makeMetric('StdDev', 'u', mc.stdDev, expStd, MC_TOL),
      ])
    );
  }

  // 8. Nonlinear y = x² at μ = 0 exposes first-order limitation vs exact 2σ⁴
  {
    const exact = refSquareExactStats(0, 1);
    const res = propagateUncertainty({
      label: 'Nonlinear x²',
      sources: [mkSrc('x', 0, 1, 'normal', 'standard')],
      outputs: [{ key: 'y', label: 'x²', unit: 'u²' }],
      correlation: { mode: 'independent' },
      sampling: { ...DEFAULT_UNCERTAINTY_SAMPLING, sampleCount: 2000, seed: 99 },
      evaluate: (v) => ({ ok: true, values: { y: v[0] * v[0] } }),
    });
    const foStd = res.firstOrderOutputs[0]?.combinedStdUncertainty ?? null;
    const mcStd = res.monteCarloOutputs[0]?.stdDev ?? null;
    results.push(
      finalize('UNC-IND-NONLIN-01', 'independent-reference', 'Nonlinear y=x² at μ=0 demonstrates first-order limitation', 'First-order gives 0 while exact σ=√2≈1.414; MC captures nonlinearity.', 'x~N(0,1), y=x²', 'Exact Var[x²] = 4μ²σ² + 2σ⁴.', [
        makeMetric('First-order u_y (local=0)', 'u²', foStd, exact.stdFirstOrder, EXACT_TOL),
        makeMetric('MC stdDev (captures √2)', 'u²', mcStd, exact.stdExact, { abs: 0.15, rel: 0.15, rationale: 'Chi-square finite-sample variance.' }),
      ])
    );
  }

  // 9. Identity fixture de-embedding uncertainty matches direct S21 uncertainty
  {
    const idS = { s11: [0, 0] as [number, number], s12: [1, 0] as [number, number], s21: [1, 0] as [number, number], s22: [0, 0] as [number, number] };
    const dutS = { s11: [0.1, 0] as [number, number], s12: [0.7, 0] as [number, number], s21: [0.7, 0] as [number, number], s22: [0.1, 0] as [number, number] };
    const res = propagateDeembeddingUncertainty({
      config: {
        method: 'known-fixtures-abcd',
        measuredDataset: singleDs('m-id-u', dutS),
        leftFixture: singleDs('l-id-u', idS),
        rightFixture: singleDs('r-id-u', idS),
      },
      measuredSpec: {
        mode: 're-im',
        distribution: 'normal',
        quantifierKind: 'standard',
        reUncertainty: 0.01,
        imUncertainty: 0,
        magUncertainty: 0,
        magUnit: 'linear',
        phaseUncertainty: 0,
        phaseUnit: 'deg',
        assumeMagPhaseIndependent: true,
      },
      sampling: { ...DEFAULT_UNCERTAINTY_SAMPLING, sampleCount: 300, seed: 11 },
    });
    const s21Stat = res.points[0]?.outputs.find((o) => o.outputKey === 'dutS21Mag');
    results.push(
      finalize('UNC-XMOD-ID-DEEMBED-01', 'cross-module-consistency', 'Identity fixture de-embedding preserves input S21 uncertainty', 'With identity fixtures, σ(DUT |S21|) ≈ σ(Meas Re(S21)) = 0.01.', 'σ_re = 0.01, identity fixtures', 'Unit sensitivity pass-through.', [
        makeMetric('DUT |S21| stdDev', 'lin', s21Stat?.stdDev, 0.01, { abs: 0.003, rel: 0.25, rationale: 'Finite-sample n=300 MC tolerance.' }),
      ])
    );
  }

  // 10. Fixture uncertainty propagates through actual de-embedding engine
  {
    const idS = { s11: [0, 0] as [number, number], s12: [1, 0] as [number, number], s21: [1, 0] as [number, number], s22: [0, 0] as [number, number] };
    const fixS = { s11: [0, 0] as [number, number], s12: [0.5, 0] as [number, number], s21: [0.5, 0] as [number, number], s22: [0, 0] as [number, number] };
    const measS = { s11: [0, 0] as [number, number], s12: [0.4, 0] as [number, number], s21: [0.4, 0] as [number, number], s22: [0, 0] as [number, number] };
    const res = propagateDeembeddingUncertainty({
      config: {
        method: 'known-fixtures-abcd',
        measuredDataset: singleDs('m-fx-u', measS),
        leftFixture: singleDs('l-fx-u', fixS),
        rightFixture: singleDs('r-fx-u', idS),
      },
      leftFixtureSpec: {
        mode: 're-im',
        distribution: 'normal',
        quantifierKind: 'standard',
        reUncertainty: 0.01,
        imUncertainty: 0,
        magUncertainty: 0,
        magUnit: 'linear',
        phaseUncertainty: 0,
        phaseUnit: 'deg',
        assumeMagPhaseIndependent: true,
      },
      sampling: { ...DEFAULT_UNCERTAINTY_SAMPLING, sampleCount: 300, seed: 23 },
    });
    const s21Fo = res.points[0]?.firstOrder.find((o) => o.outputKey === 'dutS21Mag');
    // For matched S21_D = S21_M / S21_L = 0.4 / 0.5 = 0.8, |∂S21_D/∂S21_L| = 0.4 / 0.5² = 1.6 -> u = 1.6 * 0.01 = 0.016
    results.push(
      finalize('UNC-IND-FIXTURE-01', 'independent-reference', 'Left-fixture uncertainty amplifies through actual de-embedding', 'Matched attenuator gives exact derivative |∂S21_D/∂S21_L| = 0.4/0.5² = 1.6.', 'S21_M=0.4, S21_L=0.5±0.01', 'Expected u(DUT |S21|) = 0.016.', [
        makeMetric('First-order u(DUT |S21|)', 'lin', s21Fo?.combinedStdUncertainty, 0.016, { abs: 1e-4, rel: 1e-3, rationale: 'Matched linear amplification.' }),
      ])
    );
  }

  // 11. Near-singular fixture conditioning is flagged in de-embedding uncertainty
  {
    const att22 = Math.pow(10, -22 / 20);
    const idS = { s11: [0, 0] as [number, number], s12: [1, 0] as [number, number], s21: [1, 0] as [number, number], s22: [0, 0] as [number, number] };
    const hiS = { s11: [0, 0] as [number, number], s12: [att22, 0] as [number, number], s21: [att22, 0] as [number, number], s22: [0, 0] as [number, number] };
    const res = propagateDeembeddingUncertainty({
      config: {
        method: 'known-fixtures-abcd',
        measuredDataset: singleDs('m-hi-u', hiS),
        leftFixture: singleDs('l-hi-u', hiS),
        rightFixture: singleDs('r-hi-u', idS),
      },
      sampling: { ...DEFAULT_UNCERTAINTY_SAMPLING, analysisMode: 'sensitivity' },
    });
    results.push(
      finalize('UNC-NUM-COND-01', 'numerical-stability', 'Ill-conditioned fixture sets amplification warning flag', '22 dB attenuator fixture yields κ₂ ≈ 158.5 >= 50.', '22 dB pad as left fixture', 'Threshold check on normalized κ₂.', [
        makeBool('amplificationWarning === true', Boolean(res.points[0]?.amplificationWarning), 'Flagged uncertainty amplification.'),
      ])
    );
  }

  // 12. Invalid indefinite correlation matrix is rejected
  {
    const res = propagateUncertainty({
      label: 'Bad corr',
      sources: [mkSrc('x0', 1, 0.1), mkSrc('x1', 1, 0.1), mkSrc('x2', 1, 0.1)],
      outputs: [{ key: 'y', label: 'y', unit: 'u' }],
      correlation: {
        mode: 'matrix',
        matrix: [
          [1, 0.99, -0.99],
          [0.99, 1, 0.99],
          [-0.99, 0.99, 1],
        ],
      },
      sampling: DEFAULT_UNCERTAINTY_SAMPLING,
      evaluate: (v) => ({ ok: true, values: { y: v[0] } }),
    });
    results.push(
      finalize('UNC-NUM-BADCORR-01', 'numerical-stability', 'Indefinite correlation matrix is explicitly rejected', 'Non-PSD 3×3 matrix must fail validation.', 'Off-diagonals 0.99 / -0.99', 'Jacobi eigendecomposition PSD guard.', [
        makeBool('Rejected indefinite matrix', !res.ok && Boolean(res.fatalError?.includes('positive semidefinite')), res.fatalError ?? 'Unexpected success'),
      ])
    );
  }

  // 13. Invalid samples are counted, classified, and block fake intervals
  {
    const res = propagateUncertainty({
      label: 'Invalid samples',
      sources: [mkSrc('x', 0, 1, 'normal', 'standard')],
      outputs: [{ key: 'y', label: 'sqrt(x)', unit: 'u' }],
      correlation: { mode: 'independent' },
      sampling: { ...DEFAULT_UNCERTAINTY_SAMPLING, analysisMode: 'monte-carlo', sampleCount: 30, seed: 5, minValidSamplesForIntervals: 25 },
      evaluate: (v) => (v[0] < 0 ? { ok: false, reason: 'Domain error x < 0' } : { ok: true, values: { y: Math.sqrt(v[0]) } }),
    });
    const out = res.monteCarloOutputs[0];
    results.push(
      finalize('UNC-NUM-INVALID-01', 'numerical-stability', 'Invalid Monte Carlo samples counted and block unreliable intervals', 'Negative draws rejected; validCount < 25 suppresses [P5, P95].', 'y=√x, x~N(0,1), n=30', 'Strict invalid tracking.', [
        makeBool('Invalid count > 0', res.invalidSampleCount > 0, `invalid=${res.invalidSampleCount}`),
        makeBool('Reason preserved', res.invalidReasons.some((r) => r.reason.includes('Domain error')), 'Domain error recorded.'),
        makeBool('No fake interval when insufficient', out.confidenceInterval === null, `valid=${out.validCount} < 25`),
      ])
    );
  }

  // 14. Existing nominal de-embedding results remain unchanged
  {
    const idS = { s11: [0, 0] as [number, number], s12: [1, 0] as [number, number], s21: [1, 0] as [number, number], s22: [0, 0] as [number, number] };
    const dutS = { s11: [0.15, -0.1] as [number, number], s12: [0.75, -0.2] as [number, number], s21: [0.75, -0.2] as [number, number], s22: [0.1, 0.12] as [number, number] };
    const cfg = {
      method: 'known-fixtures-abcd' as const,
      measuredDataset: singleDs('m-nom-14', dutS),
      leftFixture: singleDs('l-nom-14', idS),
      rightFixture: singleDs('r-nom-14', idS),
    };
    const direct = deembedTwoPortFixtures(cfg);
    const wrapped = propagateDeembeddingUncertainty({
      config: cfg,
      sampling: { ...DEFAULT_UNCERTAINTY_SAMPLING, analysisMode: 'sensitivity' },
    });
    results.push(
      finalize('UNC-XMOD-NOMINAL-01', 'cross-module-consistency', 'Nominal de-embedding output is identical with uncertainty wrapper', 'Wrapper delegates directly to deembedTwoPortFixtures without mutation.', 'Identity fixtures + complex DUT', 'Exact equality check.', [
        makeMetric('DUT Re(S11)', '1', wrapped.nominalDeembedding.points[0]?.deembeddedS?.s11.re, direct.points[0]?.deembeddedS?.s11.re, { abs: 0, rel: 0, rationale: 'Exact identity.' }),
        makeMetric('DUT Im(S21)', '1', wrapped.nominalDeembedding.points[0]?.deembeddedS?.s21.im, direct.points[0]?.deembeddedS?.s21.im, { abs: 0, rel: 0, rationale: 'Exact identity.' }),
      ])
    );
  }

  return results;
}
