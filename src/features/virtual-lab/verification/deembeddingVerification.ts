import type {
  BenchmarkScalarMetricResult,
  NumericalToleranceSpec,
  VerificationBenchmarkResult,
  VerificationStatus,
} from '../../../types/virtualLabVerification';
import { complex } from '../complexImpedance';
import { buildTwoPortDataset } from '../sParameters';
import { exportTouchstoneS2P, parseTouchstoneS2P } from '../touchstone';
import {
  characterizeSymmetric2xThru,
  deembedTwoPortFixtures,
} from '../deembedding';
import { compareScalar, refC } from './referenceMath';
import {
  refCascadeThreeS,
  refDeembedThreeS,
  refLosslessLineS,
  refMaxSError,
} from './referenceDeembedding';
import type { RefSParams } from './referenceTwoPort';

/**
 * Standalone verification benchmark suite for RF Fixture De-Embedding &
 * Measurement Reference-Plane Analysis.
 *
 * Kept separate from BENCHMARK_CATALOG so existing 30-benchmark regression
 * assertions in verificationEngine.test.ts remain completely unchanged.
 *
 * Strictly classifies every benchmark as:
 * - 'independent-reference' (verified against wave-scattering T-parameters)
 * - 'cross-module-consistency' (re-cascade / Touchstone serialization)
 * - 'numerical-stability' (singular, ill-conditioned, mismatch rejection)
 */

const DEEMBED_TOL: NumericalToleranceSpec = {
  abs: 1e-10,
  rel: 1e-9,
  rationale: 'Normalized ABCD de-embedding vs independent wave-scattering T-parameter inverse.',
};

const THRU_TOL: NumericalToleranceSpec = {
  abs: 1e-9,
  rel: 1e-8,
  rationale: 'Closed-form 2×2 matrix square-root recovery for symmetric reciprocal 2x-Thru.',
};

const TS_TOL: NumericalToleranceSpec = {
  abs: 1e-6,
  rel: 1e-6,
  rationale: 'Fixed-precision decimal serialization/parsing in Touchstone v1 .s2p format.',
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
  tolerance: NumericalToleranceSpec,
  note?: string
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
    note: note ?? ev.message,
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

function toProdS(r: RefSParams) {
  return {
    s11: complex(r.s11.re, r.s11.im),
    s12: complex(r.s12.re, r.s12.im),
    s21: complex(r.s21.re, r.s21.im),
    s22: complex(r.s22.re, r.s22.im),
  };
}

function singlePt(id: string, name: string, s: RefSParams, fHz = 1e9, z0 = 50) {
  return buildTwoPortDataset({
    id,
    name,
    description: name,
    referenceImpedanceOhm: z0,
    sourceKind: 'ideal-model',
    equationsNote: 'Independent reference test dataset',
    rawPoints: [{ frequencyHz: fHz, sParams: toProdS(s) }],
  });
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
    assumptions: ['Equal positive real port impedance Z0 unless explicitly testing mismatch.'],
    implementationVersion: '1.0.0',
    status,
    metrics,
    diagnostics: [],
  };
}

export function runDeembeddingVerificationSuite(): VerificationBenchmarkResult[] {
  const results: VerificationBenchmarkResult[] = [];

  const identity: RefSParams = { s11: refC(0), s12: refC(1), s21: refC(1), s22: refC(0) };
  const dutComplex: RefSParams = {
    s11: refC(0.24, -0.18),
    s12: refC(0.08, 0.05),
    s21: refC(1.45, -0.52),
    s22: refC(-0.19, 0.27),
  };
  const fixSym = refLosslessLineS(60, 50, 0.65);
  const fixAsymL: RefSParams = {
    s11: refC(0.18, -0.12),
    s12: refC(0.76, -0.34),
    s21: refC(0.76, -0.34),
    s22: refC(0.09, 0.22),
  };
  const fixAsymR: RefSParams = {
    s11: refC(-0.14, 0.16),
    s12: refC(0.68, -0.41),
    s21: refC(0.68, -0.41),
    s22: refC(0.21, -0.08),
  };

  // 1. Identity fixtures recover original DUT
  {
    const res = deembedTwoPortFixtures({
      method: 'known-fixtures-abcd',
      measuredDataset: singlePt('m-id', 'M', dutComplex),
      leftFixture: singlePt('l-id', 'FL', identity),
      rightFixture: singlePt('r-id', 'FR', identity),
    });
    const d = res.points[0]?.deembeddedS;
    results.push(
      finalize(
        'DEEMBED-IND-IDENTITY-01',
        'independent-reference',
        'Identity fixtures recover original complex DUT exactly',
        'With F_L = F_R = I, T_D = I⁻¹ · T_M · I⁻¹ = T_M.',
        'Non-reciprocal complex DUT with identity left/right fixtures at 1 GHz',
        'Independent wave-T identity T_L = T_R = I.',
        [
          makeMetric('Re(S11)', '1', d?.s11.re, dutComplex.s11.re, DEEMBED_TOL),
          makeMetric('Im(S21)', '1', d?.s21.im, dutComplex.s21.im, DEEMBED_TOL),
          makeMetric('Re(S12)', '1', d?.s12.re, dutComplex.s12.re, DEEMBED_TOL),
          makeMetric('Im(S22)', '1', d?.s22.im, dutComplex.s22.im, DEEMBED_TOL),
        ]
      )
    );
  }

  // 2. Known symmetric fixture pair recovers known DUT
  {
    const measSym = refCascadeThreeS(fixSym, dutComplex, fixSym);
    const res = deembedTwoPortFixtures({
      method: 'known-fixtures-abcd',
      measuredDataset: singlePt('m-sym', 'M', measSym),
      leftFixture: singlePt('l-sym', 'FL', fixSym),
      rightFixture: singlePt('r-sym', 'FR', fixSym),
      knownDutReference: singlePt('d-sym', 'DUT', dutComplex),
    });
    const err = res.points[0]?.referenceComparison?.maxAbsError ?? null;
    results.push(
      finalize(
        'DEEMBED-IND-SYM-01',
        'independent-reference',
        'Symmetric mismatched line fixtures recover known DUT',
        'Measured network generated independently via wave T-parameters.',
        'Zc=60 Ω, θ=0.65 rad symmetric fixtures surrounding non-reciprocal complex DUT',
        'D = T_L⁻¹ · T_M · T_R⁻¹ cross-checked against wave-scattering T-parameters.',
        [makeMetric('Max |ΔS| vs Known DUT', '1', err, 0, DEEMBED_TOL)]
      )
    );
  }

  // 3. Asymmetric fixtures recover known DUT
  {
    const measAsym = refCascadeThreeS(fixAsymL, dutComplex, fixAsymR);
    const res = deembedTwoPortFixtures({
      method: 'known-fixtures-abcd',
      measuredDataset: singlePt('m-asym', 'M', measAsym),
      leftFixture: singlePt('l-asym', 'FL', fixAsymL),
      rightFixture: singlePt('r-asym', 'FR', fixAsymR),
    });
    const d = res.points[0]?.deembeddedS;
    const refRec = refDeembedThreeS(measAsym, fixAsymL, fixAsymR);
    results.push(
      finalize(
        'DEEMBED-IND-ASYM-01',
        'independent-reference',
        'Asymmetric complex fixtures recover non-reciprocal DUT',
        'Verifies ABCD de-embedding against independent wave-T de-embedding.',
        'Distinct complex F_L and F_R with non-reciprocal active DUT',
        'Wave-T inverse: T_D = T_L⁻¹ T_M T_R⁻¹.',
        [
          makeMetric('Re(S11)', '1', d?.s11.re, refRec.s11.re, DEEMBED_TOL),
          makeMetric('Im(S11)', '1', d?.s11.im, refRec.s11.im, DEEMBED_TOL),
          makeMetric('Re(S21)', '1', d?.s21.re, refRec.s21.re, DEEMBED_TOL),
          makeMetric('Im(S22)', '1', d?.s22.im, refRec.s22.im, DEEMBED_TOL),
        ]
      )
    );
  }

  // 4. Complex-valued fixture and DUT phase preservation
  {
    const fL = refLosslessLineS(72, 50, 1.12);
    const fR = refLosslessLineS(38, 50, 0.87);
    const meas = refCascadeThreeS(fL, dutComplex, fR);
    const res = deembedTwoPortFixtures({
      method: 'known-fixtures-abcd',
      measuredDataset: singlePt('m-cpx', 'M', meas),
      leftFixture: singlePt('l-cpx', 'FL', fL),
      rightFixture: singlePt('r-cpx', 'FR', fR),
    });
    const d = res.points[0]?.deembeddedS;
    const maxErr = d
      ? refMaxSError(
          {
            s11: refC(d.s11.re, d.s11.im),
            s12: refC(d.s12.re, d.s12.im),
            s21: refC(d.s21.re, d.s21.im),
            s22: refC(d.s22.re, d.s22.im),
          },
          dutComplex
        )
      : null;
    results.push(
      finalize(
        'DEEMBED-IND-COMPLEX-01',
        'independent-reference',
        'Complex magnitude and phase preservation across mismatched lines',
        'Verifies complex S11, S12, S21, S22 are recovered without phase distortion.',
        'Zc=72 Ω (1.12 rad) left, Zc=38 Ω (0.87 rad) right, complex non-reciprocal DUT',
        'Analytical lossless line S-parameters cascaded with wave T-parameters.',
        [makeMetric('Max complex |ΔS|', '1', maxErr, 0, DEEMBED_TOL)]
      )
    );
  }

  // 5. De-embedding followed by re-cascading reproduces measured network
  {
    const meas = refCascadeThreeS(fixAsymL, dutComplex, fixAsymR);
    const res = deembedTwoPortFixtures({
      method: 'known-fixtures-abcd',
      measuredDataset: singlePt('m-rec', 'M', meas),
      leftFixture: singlePt('l-rec', 'FL', fixAsymL),
      rightFixture: singlePt('r-rec', 'FR', fixAsymR),
    });
    const residual = res.points[0]?.numerical.recascadeResidualFrobenius ?? null;
    results.push(
      finalize(
        'DEEMBED-XMOD-RECASCADE-01',
        'cross-module-consistency',
        'Re-cascading recovered DUT reproduces measured network',
        'Checks ||S(T_L · T_D · T_R) − S_M||_F ≈ 0.',
        'Asymmetric fixtures + complex DUT',
        'Internal round-trip residual check.',
        [makeMetric('Frobenius residual', '1', residual, 0, DEEMBED_TOL)]
      )
    );
  }

  // 6. Fixture ordering sensitivity (F_L ★ D ★ F_R != F_R ★ D ★ F_L)
  {
    const measCorrect = refCascadeThreeS(fixAsymL, dutComplex, fixAsymR);
    const resCorrect = deembedTwoPortFixtures({
      method: 'known-fixtures-abcd',
      measuredDataset: singlePt('m-ord1', 'M', measCorrect),
      leftFixture: singlePt('l-ord1', 'FL', fixAsymL),
      rightFixture: singlePt('r-ord1', 'FR', fixAsymR),
    });
    const resSwapped = deembedTwoPortFixtures({
      method: 'known-fixtures-abcd',
      measuredDataset: singlePt('m-ord2', 'M', measCorrect),
      leftFixture: singlePt('l-ord2', 'FR', fixAsymR),
      rightFixture: singlePt('r-ord2', 'FR2', fixAsymL),
    });
    const sC = resCorrect.points[0]?.deembeddedS;
    const sW = resSwapped.points[0]?.deembeddedS;
    const diff =
      sC && sW
        ? refMaxSError(
            { s11: refC(sC.s11.re, sC.s11.im), s12: refC(sC.s12.re, sC.s12.im), s21: refC(sC.s21.re, sC.s21.im), s22: refC(sC.s22.re, sC.s22.im) },
            { s11: refC(sW.s11.re, sW.s11.im), s12: refC(sW.s12.re, sW.s12.im), s21: refC(sW.s21.re, sW.s21.im), s22: refC(sW.s22.re, sW.s22.im) }
          )
        : 0;
    results.push(
      finalize(
        'DEEMBED-IND-ORDER-01',
        'independent-reference',
        'Swapping left/right asymmetric fixtures alters recovered DUT',
        'Confirms non-commutativity of matrix de-embedding order.',
        'Distinct F_L and F_R swapped intentionally',
        'Matrix multiplication order T_L⁻¹ T_M T_R⁻¹ ≠ T_R⁻¹ T_M T_L⁻¹.',
        [makeBool('Order difference > 0.05', diff > 0.05, `Max |ΔS| between correct and swapped order = ${diff.toFixed(4)}`)]
      )
    );
  }

  // 7. Singular fixture conversion rejected (S21 = 0 and S12 = 0)
  {
    const zeroS21: RefSParams = { s11: refC(0.5), s12: refC(0.5), s21: refC(0), s22: refC(0.5) };
    const zeroS12: RefSParams = { s11: refC(0.1), s12: refC(0), s21: refC(0.9), s22: refC(0.1) };
    const r21 = deembedTwoPortFixtures({
      method: 'known-fixtures-abcd',
      measuredDataset: singlePt('m-s21', 'M', dutComplex),
      leftFixture: singlePt('l-s21', 'FL', zeroS21),
      rightFixture: singlePt('r-s21', 'FR', identity),
    });
    const r12 = deembedTwoPortFixtures({
      method: 'known-fixtures-abcd',
      measuredDataset: singlePt('m-s12', 'M', dutComplex),
      leftFixture: singlePt('l-s12', 'FL', zeroS12),
      rightFixture: singlePt('r-s12', 'FR', identity),
    });
    results.push(
      finalize(
        'DEEMBED-NUM-SINGULAR-01',
        'numerical-stability',
        'Singular fixtures (S21=0 or S12=0) explicitly rejected',
        'Ensures no NaN/Infinity leak or silent regularization on non-invertible fixtures.',
        'Left fixture with S21=0 (ABCD singular) and S12=0 (det(T)=0 inverse singular)',
        'Explicit tolerance checks on |S21| and |det(T)|.',
        [
          makeBool('S21=0 flagged singular', r21.points[0]?.status === 'singular' && r21.points[0]?.deembeddedS === null, 'Rejected S21=0.'),
          makeBool('S12=0 flagged singular', r12.points[0]?.status === 'singular' && r12.points[0]?.deembeddedS === null, 'Rejected S12=0.'),
        ]
      )
    );
  }

  // 8. Near-singular / high-loss fixture triggers conditioning warning without regularization
  {
    const att25 = Math.pow(10, -25 / 20);
    const highLoss: RefSParams = { s11: refC(0), s12: refC(att25), s21: refC(att25), s22: refC(0) };
    const meas = refCascadeThreeS(highLoss, dutComplex, identity);
    const res = deembedTwoPortFixtures({
      method: 'known-fixtures-abcd',
      measuredDataset: singlePt('m-ill', 'M', meas),
      leftFixture: singlePt('l-ill', 'FL', highLoss),
      rightFixture: singlePt('r-ill', 'FR', identity),
    });
    const k = res.points[0]?.numerical.leftConditionNumber ?? 0;
    results.push(
      finalize(
        'DEEMBED-NUM-COND-01',
        'numerical-stability',
        'High-loss fixture triggers ill-conditioned warning without regularization',
        '25 dB attenuator yields κ₂(T̃) ≈ 316.2 > 100 warning threshold.',
        '25 dB matched attenuator as left fixture',
        'Exact normalized ABCD spectral condition number κ₂ = λ_max / |det|.',
        [
          makeBool('Status is ill-conditioned', res.points[0]?.status === 'ill-conditioned', `κ₂ = ${k.toFixed(2)}`),
          makeBool('Condition number > 300', k > 300, `Expected κ₂ ≈ 316.2, got ${k.toFixed(2)}`),
        ]
      )
    );
  }

  // 9. Incompatible reference impedances rejected
  {
    const res = deembedTwoPortFixtures({
      method: 'known-fixtures-abcd',
      measuredDataset: singlePt('m-z50', 'M', dutComplex, 1e9, 50),
      leftFixture: singlePt('l-z75', 'FL', identity, 1e9, 75),
      rightFixture: singlePt('r-z50', 'FR', identity, 1e9, 50),
    });
    results.push(
      finalize(
        'DEEMBED-NUM-Z0-MISMATCH-01',
        'numerical-stability',
        'Incompatible reference impedances rejected explicitly',
        'Measured 50 Ω vs fixture 75 Ω must fail without silent renormalization.',
        'Z0_M=50 Ω, Z0_L=75 Ω, Z0_R=50 Ω',
        'Strict Z0 compatibility guard.',
        [makeBool('Rejected Z0 mismatch', !res.ok && Boolean(res.fatalError?.includes('impedance')), res.fatalError ?? 'Unexpected success')]
      )
    );
  }

  // 10. Incompatible frequency grids rejected
  {
    const res = deembedTwoPortFixtures({
      method: 'known-fixtures-abcd',
      measuredDataset: singlePt('m-f1', 'M', dutComplex, 1e9, 50),
      leftFixture: singlePt('l-f2', 'FL', identity, 1.5e9, 50),
      rightFixture: singlePt('r-f1', 'FR', identity, 1e9, 50),
    });
    results.push(
      finalize(
        'DEEMBED-NUM-FREQ-MISMATCH-01',
        'numerical-stability',
        'Incompatible frequency grids rejected without silent interpolation',
        'Measured 1 GHz vs fixture 1.5 GHz must fail explicitly.',
        'f_M = 1 GHz, f_L = 1.5 GHz, f_R = 1 GHz',
        'Strict frequency grid alignment guard.',
        [makeBool('Rejected freq mismatch', !res.ok && Boolean(res.fatalError?.includes('Frequency')), res.fatalError ?? 'Unexpected success')]
      )
    );
  }

  // 11. Supported symmetric 2x-Thru fixture extraction recovers known fixture
  {
    const halfTrue = refLosslessLineS(60, 50, 0.55);
    const thru2xTrue = refLosslessLineS(60, 50, 1.10);
    const ext = characterizeSymmetric2xThru(singlePt('2x-ind', '2xThru', thru2xTrue, 1e9, 50));
    const got = ext.leftFixtureDataset?.points[0]?.sParams;
    const err = got
      ? refMaxSError(
          { s11: refC(got.s11.re, got.s11.im), s12: refC(got.s12.re, got.s12.im), s21: refC(got.s21.re, got.s21.im), s22: refC(got.s22.re, got.s22.im) },
          halfTrue
        )
      : null;
    results.push(
      finalize(
        'DEEMBED-IND-2XTHRU-01',
        'independent-reference',
        'Symmetric reciprocal 2x-Thru extraction recovers known half-fixture',
        'Educational square-root extraction recovers analytical Zc=60 Ω, θ=0.55 rad line from θ=1.10 rad 2x-Thru.',
        'Lossless symmetric line Zc=60 Ω, 2θ=1.10 rad',
        'Closed-form principal square root of normalized ABCD matrix.',
        [makeMetric('Max |ΔS| vs True Half-Fixture', '1', err, 0, THRU_TOL)]
      )
    );
  }

  // 12. Touchstone export/import preserves de-embedded data
  {
    const meas = refCascadeThreeS(fixAsymL, dutComplex, fixAsymR);
    const res = deembedTwoPortFixtures({
      method: 'known-fixtures-abcd',
      measuredDataset: singlePt('m-ts', 'M', meas),
      leftFixture: singlePt('l-ts', 'FL', fixAsymL),
      rightFixture: singlePt('r-ts', 'FR', fixAsymR),
    });
    const exp = res.deembeddedDataset
      ? exportTouchstoneS2P(res.deembeddedDataset, { frequencyUnit: 'GHz', format: 'RI' })
      : null;
    const imp = exp?.ok ? parseTouchstoneS2P(exp.content, { filename: 'deembedded_dut.s2p' }) : null;
    const got = imp?.ok && imp.dataset ? imp.dataset.points[0]?.sParams : null;
    const err = got
      ? refMaxSError(
          { s11: refC(got.s11.re, got.s11.im), s12: refC(got.s12.re, got.s12.im), s21: refC(got.s21.re, got.s21.im), s22: refC(got.s22.re, got.s22.im) },
          dutComplex
        )
      : null;
    results.push(
      finalize(
        'DEEMBED-XMOD-TOUCHSTONE-01',
        'cross-module-consistency',
        'Touchstone v1 .s2p export/import preserves de-embedded DUT data',
        'Round-trips de-embedded DUT dataset through existing Touchstone v1 RI exporter and parser.',
        'Asymmetric de-embedded complex DUT at 1 GHz, Z0=50 Ω',
        'Serialization fidelity check against known DUT.',
        [makeMetric('Max |ΔS| after .s2p round-trip', '1', err, 0, TS_TOL)]
      )
    );
  }

  return results;
}
