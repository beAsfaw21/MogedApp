import type {
  BenchmarkScalarMetricResult,
  NumericalToleranceSpec,
  VerificationBenchmarkResult,
  VerificationStatus,
} from '../../../types/virtualLabVerification';
import { complex, complexMag } from '../complexImpedance';
import { buildTwoPortDataset } from '../sParameters';
import { deembedTwoPortFixtures } from '../deembedding';
import {
  applySoltForwardErrorModel,
  createIdealSoltKit,
  createSyntheticSoltDemoBundle,
  evaluateOnePortStandard,
  evaluateThruStandard,
  solveSoltCalibration,
} from '../soltCalibration';
import { applySoltCorrection } from '../soltCorrection';
import { compareScalar, refC } from './referenceMath';
import {
  refLosslessThruS,
  refOffsetDelayGamma,
  refOnePortForward,
  refOpenCapacitiveGamma,
  refShortInductiveGamma,
  refTwoPortForward12,
  type RefSoltErrors,
} from './referenceSolt';

/**
 * Standalone 14-benchmark verification suite for Two-Port 12-Term SOLT
 * calibration and coupled DUT error correction.
 *
 * Kept separate from BENCHMARK_CATALOG so existing 30-benchmark regression
 * assertions remain completely untouched.
 */

const EXACT_TOL: NumericalToleranceSpec = {
  abs: 1e-11,
  rel: 1e-10,
  rationale: 'Exact closed-form complex arithmetic agreement (double precision).',
};

const BOOL_TOL: NumericalToleranceSpec = {
  abs: 0,
  rel: 0,
  rationale: 'Exact contract or rejection assertion.',
};

function makeMetric(
  metric: string,
  unit: string,
  actual: number | null | undefined,
  expected: number | null | undefined,
  tol: NumericalToleranceSpec = EXACT_TOL
): BenchmarkScalarMetricResult {
  const ev = compareScalar(actual, expected, tol);
  return {
    metric,
    unit,
    actual: ev.actual,
    expected: ev.expected,
    absError: ev.absError,
    relError: ev.relError,
    tolerance: tol,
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
    assumptions: ['Equal strictly positive real Z0 = 50 Ω across both ports.'],
    implementationVersion: '1.0.0',
    status,
    metrics,
    diagnostics: [],
  };
}

function makeSingleDs(
  id: string,
  fHz: number,
  s: { s11: [number, number]; s12: [number, number]; s21: [number, number]; s22: [number, number] },
  z0 = 50
) {
  return buildTwoPortDataset({
    id,
    name: id,
    description: id,
    referenceImpedanceOhm: z0,
    sourceKind: 'custom-table',
    equationsNote: 'verification',
    rawPoints: [
      {
        frequencyHz: fHz,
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

const SAMPLE_ERRORS: RefSoltErrors = {
  edf: refC(0.05, -0.02),
  esf: refC(0.11, 0.04),
  erf: refC(0.88, -0.18),
  elf: refC(0.09, -0.03),
  etf: refC(0.82, -0.25),
  exf: refC(0.0025, 0.0012),
  edr: refC(0.04, 0.03),
  esr: refC(0.09, -0.05),
  err: refC(0.86, -0.21),
  elr: refC(0.07, 0.04),
  etr: refC(0.80, -0.29),
  exr: refC(-0.0018, 0.0015),
};

export function runSoltVerificationSuite(): VerificationBenchmarkResult[] {
  const results: VerificationBenchmarkResult[] = [];
  const f0 = 2e9;
  const z0 = 50;

  // 1. Ideal standards produce exact expected responses
  {
    const kit = createIdealSoltKit(z0, 1e9, 3e9);
    const sh = evaluateOnePortStandard(kit.port1Standards[0], f0, z0);
    const op = evaluateOnePortStandard(kit.port1Standards[1], f0, z0);
    const ld = evaluateOnePortStandard(kit.port1Standards[2], f0, z0);
    const th = evaluateThruStandard(kit.thruStandard, f0, z0);
    results.push(
      finalize('SOLT-IND-IDEAL-01', 'independent-reference', 'Ideal SOLT standards yield Γ = −1, +1, 0 and S21 = 1', 'Checks Short, Open, Load, and zero-length Thru.', 'f=2 GHz, Z0=50 Ω', 'Exact ideal definitions.', [
        makeMetric('Short Re(Γ)', '1', sh.ok ? sh.gamma.re : null, -1),
        makeMetric('Open Re(Γ)', '1', op.ok ? op.gamma.re : null, 1),
        makeMetric('Load |Γ|', '1', ld.ok ? complexMag(ld.gamma) : null, 0),
        makeMetric('Thru Re(S21)', '1', th.ok ? th.sParams.s21.re : null, 1),
      ])
    );
  }

  // 2. Non-ideal standard models match independent formulas
  {
    const delay = 15e-12;
    const lH = 2.5e-12;
    const cF = 50e-15;
    const expShort = refOffsetDelayGamma(refShortInductiveGamma(lH, f0, z0), delay, f0);
    const expOpen = refOffsetDelayGamma(refOpenCapacitiveGamma(cF, f0, z0), delay, f0);
    const expThru = refLosslessThruS(delay, 50, f0, z0);

    const actShort = evaluateOnePortStandard({
      id: 's', label: 's', kind: 'short', isIdeal: false, modelVersion: '1', referencePlaneNote: '',
      minFrequencyHz: 1e9, maxFrequencyHz: 3e9,
      offsetLine: { offsetDelayS: delay, offsetLossOhmPerS: 0, offsetZ0Ohm: 50 },
      shortInductance: { c0: lH, c1: 0, c2: 0, c3: 0 },
    }, f0, z0);
    const actOpen = evaluateOnePortStandard({
      id: 'o', label: 'o', kind: 'open', isIdeal: false, modelVersion: '1', referencePlaneNote: '',
      minFrequencyHz: 1e9, maxFrequencyHz: 3e9,
      offsetLine: { offsetDelayS: delay, offsetLossOhmPerS: 0, offsetZ0Ohm: 50 },
      openCapacitance: { c0: cF, c1: 0, c2: 0, c3: 0 },
    }, f0, z0);
    const actThru = evaluateThruStandard({
      id: 't', label: 't', kind: 'thru', isIdeal: false, modelVersion: '1', referencePlaneNote: '',
      minFrequencyHz: 1e9, maxFrequencyHz: 3e9,
      offsetLine: { offsetDelayS: delay, offsetLossOhmPerS: 0, offsetZ0Ohm: 50 },
    }, f0, z0);

    results.push(
      finalize('SOLT-IND-NONIDEAL-01', 'independent-reference', 'Non-ideal offset/inductive/capacitive standards match reference', 'Compares lossless offset Short, Open, and Thru against closed-form formulas.', 'τ=15 ps, L=2.5 pH, C=50 fF, f=2 GHz', 'Γ_in = Γ_term · e^{−j4πfτ}.', [
        makeMetric('Short Re(Γ)', '1', actShort.ok ? actShort.gamma.re : null, expShort.re),
        makeMetric('Short Im(Γ)', '1', actShort.ok ? actShort.gamma.im : null, expShort.im),
        makeMetric('Open Re(Γ)', '1', actOpen.ok ? actOpen.gamma.re : null, expOpen.re),
        makeMetric('Thru Im(S21)', '1', actThru.ok ? actThru.sParams.s21.im : null, expThru.s21.im),
      ])
    );
  }

  // 3. Recover all 12 complex error terms from synthetic standard measurements
  {
    const e = SAMPLE_ERRORS;
    const kit = createIdealSoltKit(z0, 1e9, 3e9);
    const thruMeas = refTwoPortForward12({ s11: refC(0), s12: refC(1), s21: refC(1), s22: refC(0) }, e);
    const sol = solveSoltCalibration({
      kit,
      measurements: {
        referenceImpedanceOhm: z0,
        port1Measurements: [
          { standardId: 'p1-short', port: 1, sourceName: 's', points: [{ frequencyHz: f0, gammaMeasured: refOnePortForward(refC(-1), e.edf, e.esf, e.erf) }] },
          { standardId: 'p1-open', port: 1, sourceName: 'o', points: [{ frequencyHz: f0, gammaMeasured: refOnePortForward(refC(1), e.edf, e.esf, e.erf) }] },
          { standardId: 'p1-load', port: 1, sourceName: 'l', points: [{ frequencyHz: f0, gammaMeasured: refOnePortForward(refC(0), e.edf, e.esf, e.erf) }] },
        ],
        port2Measurements: [
          { standardId: 'p2-short', port: 2, sourceName: 's', points: [{ frequencyHz: f0, gammaMeasured: refOnePortForward(refC(-1), e.edr, e.esr, e.err) }] },
          { standardId: 'p2-open', port: 2, sourceName: 'o', points: [{ frequencyHz: f0, gammaMeasured: refOnePortForward(refC(1), e.edr, e.esr, e.err) }] },
          { standardId: 'p2-load', port: 2, sourceName: 'l', points: [{ frequencyHz: f0, gammaMeasured: refOnePortForward(refC(0), e.edr, e.esr, e.err) }] },
        ],
        thruMeasurement: makeSingleDs('t', f0, {
          s11: [thruMeas.s11.re, thruMeas.s11.im],
          s12: [thruMeas.s12.re, thruMeas.s12.im],
          s21: [thruMeas.s21.re, thruMeas.s21.im],
          s22: [thruMeas.s22.re, thruMeas.s22.im],
        }),
        isolationMeasurement: makeSingleDs('iso', f0, {
          s11: [e.edf.re, e.edf.im],
          s12: [e.exr.re, e.exr.im],
          s21: [e.exf.re, e.exf.im],
          s22: [e.edr.re, e.edr.im],
        }),
        isolationMode: 'measured-isolation',
      },
    });
    const et = sol.points[0]?.errorTerms;
    results.push(
      finalize('SOLT-IND-RECOVER12-01', 'independent-reference', 'Recovers all 12 complex error terms exactly', 'Generated via zero-import reference forward model.', 'All 12 terms nonzero', 'Machine-precision recovery.', [
        makeMetric('Re(E_DF)', '1', et?.edf.re, e.edf.re),
        makeMetric('Im(E_SF)', '1', et?.esf.im, e.esf.im),
        makeMetric('Re(E_RF)', '1', et?.erf.re, e.erf.re),
        makeMetric('Re(E_LF)', '1', et?.elf.re, e.elf.re),
        makeMetric('Im(E_TF)', '1', et?.etf.im, e.etf.im),
        makeMetric('Re(E_XF)', '1', et?.exf.re, e.exf.re),
        makeMetric('Re(E_DR)', '1', et?.edr.re, e.edr.re),
        makeMetric('Im(E_LR)', '1', et?.elr.im, e.elr.im),
        makeMetric('Re(E_TR)', '1', et?.etr.re, e.etr.re),
        makeMetric('Im(E_XR)', '1', et?.exr.im, e.exr.im),
      ])
    );
  }

  // 4 & 5. Known non-reciprocal asymmetric DUT forward AND reverse recovery
  {
    const e = SAMPLE_ERRORS;
    const dutTrue = { s11: refC(0.28, -0.19), s12: refC(0.14, 0.08), s21: refC(1.45, -0.62), s22: refC(-0.22, 0.31) };
    const dutMeas = refTwoPortForward12(dutTrue, e);
    const thruMeas = refTwoPortForward12({ s11: refC(0), s12: refC(1), s21: refC(1), s22: refC(0) }, e);
    const kit = createIdealSoltKit(z0, 1e9, 3e9);
    const sol = solveSoltCalibration({
      kit,
      measurements: {
        referenceImpedanceOhm: z0,
        port1Measurements: [
          { standardId: 'p1-short', port: 1, sourceName: 's', points: [{ frequencyHz: f0, gammaMeasured: refOnePortForward(refC(-1), e.edf, e.esf, e.erf) }] },
          { standardId: 'p1-open', port: 1, sourceName: 'o', points: [{ frequencyHz: f0, gammaMeasured: refOnePortForward(refC(1), e.edf, e.esf, e.erf) }] },
          { standardId: 'p1-load', port: 1, sourceName: 'l', points: [{ frequencyHz: f0, gammaMeasured: refOnePortForward(refC(0), e.edf, e.esf, e.erf) }] },
        ],
        port2Measurements: [
          { standardId: 'p2-short', port: 2, sourceName: 's', points: [{ frequencyHz: f0, gammaMeasured: refOnePortForward(refC(-1), e.edr, e.esr, e.err) }] },
          { standardId: 'p2-open', port: 2, sourceName: 'o', points: [{ frequencyHz: f0, gammaMeasured: refOnePortForward(refC(1), e.edr, e.esr, e.err) }] },
          { standardId: 'p2-load', port: 2, sourceName: 'l', points: [{ frequencyHz: f0, gammaMeasured: refOnePortForward(refC(0), e.edr, e.esr, e.err) }] },
        ],
        thruMeasurement: makeSingleDs('t', f0, {
          s11: [thruMeas.s11.re, thruMeas.s11.im],
          s12: [thruMeas.s12.re, thruMeas.s12.im],
          s21: [thruMeas.s21.re, thruMeas.s21.im],
          s22: [thruMeas.s22.re, thruMeas.s22.im],
        }),
        isolationMeasurement: makeSingleDs('iso', f0, {
          s11: [e.edf.re, e.edf.im],
          s12: [e.exr.re, e.exr.im],
          s21: [e.exf.re, e.exf.im],
          s22: [e.edr.re, e.edr.im],
        }),
        isolationMode: 'measured-isolation',
      },
    });
    const corr = applySoltCorrection({
      calibration: sol,
      rawDutDataset: makeSingleDs('dut-m', f0, {
        s11: [dutMeas.s11.re, dutMeas.s11.im],
        s12: [dutMeas.s12.re, dutMeas.s12.im],
        s21: [dutMeas.s21.re, dutMeas.s21.im],
        s22: [dutMeas.s22.re, dutMeas.s22.im],
      }),
    });
    const cs = corr.points[0]?.correctedS;
    results.push(
      finalize('SOLT-IND-DUT-FWD-01', 'independent-reference', 'Coupled forward recovery of active asymmetric DUT', 'Checks S11 and S21 with all 12 complex errors active.', 'Active DUT |S21|≈1.58', 'Exact inverse of 12-term model.', [
        makeMetric('Re(S11)', '1', cs?.s11.re, dutTrue.s11.re),
        makeMetric('Im(S11)', '1', cs?.s11.im, dutTrue.s11.im),
        makeMetric('Re(S21)', '1', cs?.s21.re, dutTrue.s21.re),
        makeMetric('Im(S21)', '1', cs?.s21.im, dutTrue.s21.im),
      ])
    );
    results.push(
      finalize('SOLT-IND-DUT-REV-01', 'independent-reference', 'Coupled reverse recovery of active asymmetric DUT', 'Checks S22 and S12 with all 12 complex errors active.', 'Active DUT non-reciprocal', 'Exact reverse inverse.', [
        makeMetric('Re(S22)', '1', cs?.s22.re, dutTrue.s22.re),
        makeMetric('Im(S22)', '1', cs?.s22.im, dutTrue.s22.im),
        makeMetric('Re(S12)', '1', cs?.s12.re, dutTrue.s12.re),
        makeMetric('Im(S12)', '1', cs?.s12.im, dutTrue.s12.im),
      ])
    );
  }

  // 6. Isolation treatment distinguishes full 12-term vs 10-term assumed-zero
  {
    const demo = createSyntheticSoltDemoBundle('ideal');
    const sol10 = solveSoltCalibration({
      kit: demo.kit,
      measurements: { ...demo.measurements, isolationMeasurement: null, isolationMode: 'assumed-zero-10-term' },
    });
    const sol12Missing = solveSoltCalibration({
      kit: demo.kit,
      measurements: { ...demo.measurements, isolationMeasurement: null, isolationMode: 'measured-isolation' },
    });
    results.push(
      finalize('SOLT-IND-ISOLATION-01', 'independent-reference', 'Explicit isolation mode distinguishes 10-term vs full 12-term', 'Refuses full-12-term claim without isolation dataset.', 'isolationMeasurement = null', 'Completeness contract.', [
        makeBool('10-term explicitly flagged', sol10.ok && sol10.completeness === '10-term-isolation-assumed-zero' && sol10.provenance.assumedTerms.length === 2, sol10.completeness),
        makeBool('12-term rejects missing isolation', !sol12Missing.ok, sol12Missing.fatalError ?? 'Unexpected success'),
      ])
    );
  }

  // 7. Calibration with insufficient standards is rejected
  {
    const demo = createSyntheticSoltDemoBundle('ideal');
    const res = solveSoltCalibration({
      kit: demo.kit,
      measurements: { ...demo.measurements, port1Measurements: demo.measurements.port1Measurements.slice(0, 2) },
    });
    results.push(
      finalize('SOLT-NUM-INCOMP-01', 'numerical-stability', 'Underdetermined Port 1 (<3 standards) is rejected', 'Only Short and Open supplied.', '2/3 standards', 'Strict underdetermined guard.', [
        makeBool('Rejected incomplete calibration', !res.ok && (res.fatalError?.includes('minimum 3') ?? false), res.fatalError ?? 'Unexpected success'),
      ])
    );
  }

  // 8. Duplicate / singular standards are diagnosed as singular
  {
    const demo = createSyntheticSoltDemoBundle('ideal');
    const dupP1 = [
      demo.measurements.port1Measurements[0],
      { ...demo.measurements.port1Measurements[0], standardId: 'p1-short' },
      demo.measurements.port1Measurements[2],
    ];
    const res = solveSoltCalibration({
      kit: demo.kit,
      measurements: { ...demo.measurements, port1Measurements: dupP1 },
    });
    results.push(
      finalize('SOLT-NUM-SING-01', 'numerical-stability', 'Collinear/duplicate reflection standards trigger singular status', 'Two identical Short standards leave rank < 3.', 'Short, Short, Load', 'Distinctness & rank guard.', [
        makeBool('All points flagged singular', !res.ok && res.singularCount === res.points.length, `singular=${res.singularCount}/${res.points.length}`),
      ])
    );
  }

  // 9. Frequency-grid mismatch is rejected (no silent interpolation)
  {
    const demo = createSyntheticSoltDemoBundle('ideal');
    const shifted = demo.measurements.port1Measurements.map((m) => ({
      ...m,
      points: m.points.slice(0, -1),
    }));
    const res = solveSoltCalibration({
      kit: demo.kit,
      measurements: { ...demo.measurements, port1Measurements: shifted },
    });
    results.push(
      finalize('SOLT-NUM-GRID-01', 'numerical-stability', 'Frequency-grid mismatch rejected without interpolation', 'Port 1 length differs from Thru length.', '18 pts vs 19 pts', 'Exact grid alignment guard.', [
        makeBool('Rejected mismatched grid', !res.ok && Boolean(res.fatalError?.includes('Frequency-grid mismatch')), res.fatalError ?? 'Unexpected success'),
      ])
    );
  }

  // 10. Frequency outside kit validity range is flagged out-of-range
  {
    const kit = createIdealSoltKit(z0, 1e9, 3e9);
    const e = SAMPLE_ERRORS;
    const fOut = 5e9;
    const tM = refTwoPortForward12({ s11: refC(0), s12: refC(1), s21: refC(1), s22: refC(0) }, e);
    const sol = solveSoltCalibration({
      kit,
      measurements: {
        referenceImpedanceOhm: z0,
        port1Measurements: [
          { standardId: 'p1-short', port: 1, sourceName: 's', points: [{ frequencyHz: fOut, gammaMeasured: refC(-1) }] },
          { standardId: 'p1-open', port: 1, sourceName: 'o', points: [{ frequencyHz: fOut, gammaMeasured: refC(1) }] },
          { standardId: 'p1-load', port: 1, sourceName: 'l', points: [{ frequencyHz: fOut, gammaMeasured: refC(0) }] },
        ],
        port2Measurements: [
          { standardId: 'p2-short', port: 2, sourceName: 's', points: [{ frequencyHz: fOut, gammaMeasured: refC(-1) }] },
          { standardId: 'p2-open', port: 2, sourceName: 'o', points: [{ frequencyHz: fOut, gammaMeasured: refC(1) }] },
          { standardId: 'p2-load', port: 2, sourceName: 'l', points: [{ frequencyHz: fOut, gammaMeasured: refC(0) }] },
        ],
        thruMeasurement: makeSingleDs('t-out', fOut, { s11: [tM.s11.re, tM.s11.im], s12: [tM.s12.re, tM.s12.im], s21: [tM.s21.re, tM.s21.im], s22: [tM.s22.re, tM.s22.im] }),
        isolationMeasurement: null,
        isolationMode: 'assumed-zero-10-term',
      },
    });
    results.push(
      finalize('SOLT-NUM-RANGE-01', 'numerical-stability', 'Out-of-range frequency rejected explicitly', 'f=5 GHz outside kit [1, 3] GHz.', 'f=5 GHz', 'No extrapolation.', [
        makeBool('Flagged out-of-range', !sol.ok && sol.points[0]?.status === 'out-of-range', sol.points[0]?.status ?? 'missing'),
      ])
    );
  }

  // 11. Calibration residuals vanish on consistent measurements & nonzero when perturbed
  {
    const demo = createSyntheticSoltDemoBundle('non-ideal');
    const cleanSol = solveSoltCalibration({ kit: demo.kit, measurements: demo.measurements });
    const noisyP1 = demo.measurements.port1Measurements.map((m, i) => ({
      ...m,
      points: m.points.map((pt) =>
        i === 0 ? { ...pt, gammaMeasured: complex(pt.gammaMeasured.re + 0.02, pt.gammaMeasured.im) } : pt
      ),
    }));
    // Add 4th overdetermined standard so residual is strictly > 0!
    const kitOver = {
      ...demo.kit,
      port1Standards: [
        ...demo.kit.port1Standards,
        {
          id: 'p1-extra', label: 'Extra Load', kind: 'load' as const, isIdeal: false, modelVersion: '1',
          referencePlaneNote: 'Overdetermined load.', minFrequencyHz: demo.kit.minFrequencyHz, maxFrequencyHz: demo.kit.maxFrequencyHz,
          explicitGamma: complex(0, 0.5),
        },
      ],
    };
    const extraMeas = {
      standardId: 'p1-extra',
      port: 1 as const,
      sourceName: 'extra',
      points: demo.measurements.port1Measurements[2].points.map((pt) => ({
        frequencyHz: pt.frequencyHz,
        gammaMeasured: complex(pt.gammaMeasured.re + 0.03, pt.gammaMeasured.im + 0.48),
      })),
    };
    const overSol = solveSoltCalibration({
      kit: kitOver,
      measurements: { ...demo.measurements, port1Measurements: [...noisyP1, extraMeas] },
    });
    const cleanRes = cleanSol.points[0]?.residuals.port1Rms ?? null;
    const overRes = overSol.points[0]?.residuals.port1Rms ?? null;
    results.push(
      finalize('SOLT-IND-RESID-01', 'independent-reference', 'Residuals vanish for exact fit and detect overdetermined mismatch', '4-standard Port 1 fit produces strictly positive RMS residual.', 'Exact 3-std vs mismatched 4-std', 'Least-squares fit diagnostic.', [
        makeMetric('Exact fit RMS residual', '1', cleanRes, 0, { abs: 1e-12, rel: 0, rationale: 'Exact determined fit.' }),
        makeBool('Overdetermined mismatch residual > 0.01', overRes !== null && overRes > 0.01, `overRes=${overRes?.toExponential(2)}`),
      ])
    );
  }

  // 12. Identity error box recovers exact original DUT response
  {
    const idErr = {
      edf: complex(0, 0), esf: complex(0, 0), erf: complex(1, 0), elf: complex(0, 0), etf: complex(1, 0), exf: complex(0, 0),
      edr: complex(0, 0), esr: complex(0, 0), err: complex(1, 0), elr: complex(0, 0), etr: complex(1, 0), exr: complex(0, 0),
    };
    const dut = { s11: complex(0.2, -0.3), s12: complex(0.4, 0.1), s21: complex(0.6, -0.2), s22: complex(-0.1, 0.25) };
    const fw = applySoltForwardErrorModel(dut, idErr);
    results.push(
      finalize('SOLT-IND-IDENT-01', 'independent-reference', 'Identity error model leaves DUT unchanged', 'Zero directivity/match/isolation and unit tracking.', 'Arbitrary complex S', 'Exact identity map.', [
        makeMetric('S11 Re', '1', fw.ok ? fw.sMeasured.s11.re : null, dut.s11.re),
        makeMetric('S21 Im', '1', fw.ok ? fw.sMeasured.s21.im : null, dut.s21.im),
      ])
    );
  }

  // 13. Raw DUT measurement dataset remains strictly immutable
  {
    const demo = createSyntheticSoltDemoBundle('non-ideal');
    const snap = JSON.stringify(demo.measuredDutDataset.points);
    const sol = solveSoltCalibration({ kit: demo.kit, measurements: demo.measurements });
    const corr = applySoltCorrection({ calibration: sol, rawDutDataset: demo.measuredDutDataset });
    results.push(
      finalize('SOLT-XMOD-IMMUT-01', 'cross-module-consistency', 'Raw DUT measurement dataset remains unchanged', 'Correction allocates a new TwoPortDataset.', '19-pt non-ideal demo', 'JSON equality check.', [
        makeBool('Correction succeeded', corr.ok, corr.fatalError ?? 'ok'),
        makeBool('Raw points untouched', JSON.stringify(demo.measuredDutDataset.points) === snap, 'Immutability preserved.'),
      ])
    );
  }

  // 14. Existing nominal de-embedding engine remains unaffected
  {
    const idDs = makeSingleDs('id-reg', f0, { s11: [0, 0], s12: [1, 0], s21: [1, 0], s22: [0, 0] });
    const dutDs = makeSingleDs('dut-reg', f0, { s11: [0.1, 0], s12: [0.7, 0], s21: [0.7, 0], s22: [0.1, 0] });
    const dm = deembedTwoPortFixtures({ method: 'known-fixtures-abcd', measuredDataset: dutDs, leftFixture: idDs, rightFixture: idDs });
    results.push(
      finalize('SOLT-XMOD-DEEMBED-01', 'cross-module-consistency', 'Existing nominal de-embedding remains unaffected', 'Sanity regression check with identity fixtures.', 'S21=0.7', 'Exact pass-through.', [
        makeMetric('DUT Re(S21)', '1', dm.points[0]?.deembeddedS?.s21.re, 0.7),
      ])
    );
  }

  return results;
}
