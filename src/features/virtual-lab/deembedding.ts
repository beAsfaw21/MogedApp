import type { ComplexNumber } from '../../types/virtualLabComplexImpedance';
import type {
  TwoPortAbcdParameters,
  TwoPortDataset,
  TwoPortSParameters,
} from '../../types/virtualLabSParameters';
import type {
  DeembeddingConfig,
  DeembeddingDiagnostic,
  DeembeddingFrequencyPointResult,
  DeembeddingPointMetrics,
  DeembeddingPointStatus,
  DeembeddingReferenceComparison,
  DeembeddingReferencePlanes,
  DeembeddingResult,
  DeembeddingThresholds,
  FixtureContributionMetrics,
  Thru2xCharacterizationResult,
  Thru2xFrequencyPointResult,
  Thru2xPointStatus,
  TwoPortFixturePreset,
} from '../../types/virtualLabDeembedding';
import {
  complex,
  complexAdd,
  complexDiv,
  complexMag,
  complexMul,
  complexPhaseDeg,
  complexPhaseRad,
  complexSub,
  generateFrequencyGrid,
  isComplexFinite,
} from './complexImpedance';
import {
  abcdToS,
  buildTwoPortDataset,
  evaluatePointDiagnostics,
  evaluateStageSParameters,
  multiplyAbcdMatrices,
  sToAbcd,
} from './sParameters';

/**
 * Pure two-port RF fixture de-embedding, simplified symmetric 2x-Thru
 * characterization, and measurement reference-plane analysis engine.
 *
 * Mathematical model (reusing MogedLab's exact equal-Z0 ABCD convention):
 *   [V1; I1] = [A B; C D] · [V2; I2]   (I1 into Port 1, I2 out of Port 2)
 *   M_measured = F_L ★ D ★ F_R  <=>  T_M = T_L · T_D · T_R
 *   T_D = T_L⁻¹ · T_M · T_R⁻¹
 *
 * Never inverts an S-parameter matrix directly as if ordinary matrix inversion
 * represented fixture removal. Uses normalized dimensionless ABCD parameters
 *   T̃ = [[A, B/Z0], [C·Z0, D]]
 * for scale-invariant spectral condition number κ₂(T̃) = σ_max(T̃) / σ_min(T̃).
 */

export const DEFAULT_DEEMBEDDING_THRESHOLDS: DeembeddingThresholds = {
  singularityTolerance: 1e-12,
  illConditionedThreshold: 100,
  frequencyMatchRelTol: 1e-6,
  impedanceMatchAbsTolOhm: 1e-9,
  symmetryTolerance: 1e-3,
  reciprocityTolerance: 1e-3,
};

export const DEFAULT_REFERENCE_PLANES: DeembeddingReferencePlanes = {
  measurementInputLabel: 'Port 1 Measurement Plane',
  leftFixtureBoundaryLabel: 'Left Fixture (F_L)',
  dutInputPlaneLabel: 'DUT Input Plane (P1′)',
  dutOutputPlaneLabel: 'DUT Output Plane (P2′)',
  rightFixtureBoundaryLabel: 'Right Fixture (F_R)',
  measurementOutputLabel: 'Port 2 Measurement Plane',
  physicalNote:
    'De-embedding mathematically shifts the reference planes from the measurement ports to the DUT boundaries using the fixture model. It does not physically alter the DUT or remove noise introduced by the measurement setup.',
};

export const KNOWN_FIXTURE_ASSUMPTIONS: readonly string[] = [
  'All three networks (measured M, left fixture F_L, right fixture F_R) share identical strictly positive real port reference impedance Z0 > 0 Ω.',
  'All networks share an identical, strictly increasing frequency grid (no silent interpolation is performed).',
  'Cascade convention matches MogedLab’s ABCD engine: T_M = T_L · T_D · T_R ⇒ T_D = T_L⁻¹ · T_M · T_R⁻¹.',
  'Left and right fixtures are linear, time-invariant, and invertible (|S21| > tol and |det(T)| = |S12/S21| > tol).',
  'No silent regularization (Tikhonov/damping) is applied to ill-conditioned inversions; conditioning warnings are reported explicitly.',
];

export const KNOWN_FIXTURE_LIMITATIONS: readonly string[] = [
  'De-embedding amplifies measurement noise and fixture model error in proportion to the fixture condition number κ₂(T̃) and insertion loss.',
  'A de-embedded DUT is not guaranteed passive or reciprocal even if the measured network was; physical violations are reported as diagnostics.',
  'Equal real port reference impedance Z0 is required; differential/mixed-mode and multiport (N > 2) fixture removal are outside this two-port module.',
  'Crosstalk leakage between left and right fixtures bypassing the DUT is not modeled by a cascade factorized model F_L ★ D ★ F_R.',
];

export const THRU_2X_ASSUMPTIONS: readonly string[] = [
  'EDUCATIONAL APPROXIMATION — NOT full IEEE 370-compliant 2x-Thru extraction (no time-domain gating, impedance peeling, or asymmetric error-box splitting).',
  'Assumes the 2x-Thru consists of two identical, reciprocal (S21 = S12), symmetric (S11 = S22) fixtures cascaded directly back-to-back: T_2x = T_F².',
  'Uses the closed-form 2×2 complex matrix square root with frequency-sweep branch continuity tracking; a ±180° phase ambiguity exists if the fixture exceeds λ/2 at the lowest frequency.',
  'If symmetry or reciprocity is violated beyond tolerance, extraction refuses to fabricate fixture data at those frequency points.',
];

export const THRU_2X_LIMITATIONS: readonly string[] = [
  'A single 2x-Thru measurement cannot uniquely separate arbitrary asymmetric left and right fixtures without additional assumptions or time-domain gating.',
  'Fixtures with strong reflections or electrical length > λ/2 at the lowest frequency can trigger square-root branch cuts (phase jumps).',
  'Cannot recover fixture characteristic impedance profile or launch-pad discontinuity separation without full IEEE 370 time-domain algorithms.',
];

// ── Complex & Normalized 2×2 Matrix Helpers ──────────────────────────

function isSParamsFinite(s: TwoPortSParameters): boolean {
  return (
    isComplexFinite(s.s11) &&
    isComplexFinite(s.s12) &&
    isComplexFinite(s.s21) &&
    isComplexFinite(s.s22)
  );
}

function isAbcdFinite(t: TwoPortAbcdParameters): boolean {
  return (
    isComplexFinite(t.a) &&
    isComplexFinite(t.b) &&
    isComplexFinite(t.c) &&
    isComplexFinite(t.d)
  );
}

function complexSqrt(z: ComplexNumber): ComplexNumber {
  const r = complexMag(z);
  if (r === 0) return complex(0, 0);
  const re = Math.sqrt(Math.max(0, 0.5 * (r + z.re)));
  const imMag = Math.sqrt(Math.max(0, 0.5 * (r - z.re)));
  const im = z.im < 0 ? -imMag : imMag;
  return complex(re, im);
}

function normalizeAbcd(t: TwoPortAbcdParameters, z0: number): TwoPortAbcdParameters {
  return {
    a: t.a,
    b: complex(t.b.re / z0, t.b.im / z0),
    c: complex(t.c.re * z0, t.c.im * z0),
    d: t.d,
  };
}

function denormalizeAbcd(tNorm: TwoPortAbcdParameters, z0: number): TwoPortAbcdParameters {
  return {
    a: tNorm.a,
    b: complex(tNorm.b.re * z0, tNorm.b.im * z0),
    c: complex(tNorm.c.re / z0, tNorm.c.im / z0),
    d: tNorm.d,
  };
}

function abcdDet(t: TwoPortAbcdParameters): ComplexNumber {
  return complexSub(complexMul(t.a, t.d), complexMul(t.b, t.c));
}

function abcdFrobeniusNorm(t: TwoPortAbcdParameters): number {
  return Math.sqrt(
    t.a.re * t.a.re +
      t.a.im * t.a.im +
      t.b.re * t.b.re +
      t.b.im * t.b.im +
      t.c.re * t.c.re +
      t.c.im * t.c.im +
      t.d.re * t.d.re +
      t.d.im * t.d.im
  );
}

function abcdDiffFrobenius(p: TwoPortAbcdParameters, q: TwoPortAbcdParameters): number {
  const da = complexSub(p.a, q.a);
  const db = complexSub(p.b, q.b);
  const dc = complexSub(p.c, q.c);
  const dd = complexSub(p.d, q.d);
  return abcdFrobeniusNorm({ a: da, b: db, c: dc, d: dd });
}

function abcdIdentityResidual(prod: TwoPortAbcdParameters): number {
  const id: TwoPortAbcdParameters = {
    a: complex(1, 0),
    b: complex(0, 0),
    c: complex(0, 0),
    d: complex(1, 0),
  };
  return abcdDiffFrobenius(prod, id);
}

function sFrobeniusDiff(p: TwoPortSParameters, q: TwoPortSParameters): number {
  const d11 = complexSub(p.s11, q.s11);
  const d12 = complexSub(p.s12, q.s12);
  const d21 = complexSub(p.s21, q.s21);
  const d22 = complexSub(p.s22, q.s22);
  return Math.sqrt(
    d11.re * d11.re +
      d11.im * d11.im +
      d12.re * d12.re +
      d12.im * d12.im +
      d21.re * d21.re +
      d21.im * d21.im +
      d22.re * d22.re +
      d22.im * d22.im
  );
}

/**
 * Exact spectral condition number κ₂(T̃) = σ_max(T̃) / σ_min(T̃) of a
 * normalized dimensionless 2×2 complex ABCD matrix without cancellation.
 */
export function computeNormalizedAbcdConditionNumber(
  t: TwoPortAbcdParameters,
  referenceImpedanceOhm: number
): number | null {
  if (!Number.isFinite(referenceImpedanceOhm) || referenceImpedanceOhm <= 0 || !isAbcdFinite(t)) {
    return null;
  }
  const tn = normalizeAbcd(t, referenceImpedanceOhm);
  const frobSq =
    tn.a.re * tn.a.re +
    tn.a.im * tn.a.im +
    tn.b.re * tn.b.re +
    tn.b.im * tn.b.im +
    tn.c.re * tn.c.re +
    tn.c.im * tn.c.im +
    tn.d.re * tn.d.re +
    tn.d.im * tn.d.im;
  const detMag = complexMag(abcdDet(tn));
  if (!Number.isFinite(frobSq) || !Number.isFinite(detMag)) return null;
  if (detMag === 0) return Number.POSITIVE_INFINITY;
  const disc = Math.sqrt(Math.max(0, frobSq * frobSq - 4 * detMag * detMag));
  const lambdaMax = 0.5 * (frobSq + disc);
  const kappa = lambdaMax / detMag;
  return Number.isFinite(kappa) ? Math.max(1, kappa) : Number.POSITIVE_INFINITY;
}

/**
 * Exact 2×2 ABCD matrix inverse:
 *   T⁻¹ = (1 / det(T)) · [[D, −B], [−C, A]]
 * Rejects singular matrices where |det(T)| <= singularityTolerance.
 */
export function invertAbcdMatrix(
  t: TwoPortAbcdParameters,
  singularityTolerance = DEFAULT_DEEMBEDDING_THRESHOLDS.singularityTolerance
): { ok: true; inverse: TwoPortAbcdParameters; detMag: number } | { ok: false; error: string; detMag: number } {
  if (!isAbcdFinite(t)) {
    return { ok: false, error: 'ABCD matrix contains non-finite values.', detMag: Number.NaN };
  }
  const det = abcdDet(t);
  const detMag = complexMag(det);
  if (!Number.isFinite(detMag) || detMag <= singularityTolerance) {
    return {
      ok: false,
      error: `Singular ABCD matrix: |det(T)| = |AD − BC| = ${Number.isFinite(detMag) ? detMag.toExponential(3) : 'NaN'} ≤ ${singularityTolerance.toExponential(1)}. Cannot invert fixture (likely S12 ≈ 0 or non-invertible network).`,
      detMag,
    };
  }
  const a = complexDiv(t.d, det);
  const b = complexDiv(complex(-t.b.re, -t.b.im), det);
  const c = complexDiv(complex(-t.c.re, -t.c.im), det);
  const d = complexDiv(t.a, det);
  if (!a || !b || !c || !d || !isAbcdFinite({ a, b, c, d })) {
    return { ok: false, error: 'ABCD matrix inversion overflowed to non-finite values.', detMag };
  }
  return { ok: true, inverse: { a, b, c, d }, detMag };
}

function dbFromMag(mag: number): number | null {
  if (!Number.isFinite(mag) || mag <= 1e-15) return null;
  return 20 * Math.log10(mag);
}

function wrapPhaseDeltaDeg(deg: number): number {
  let d = deg;
  while (d > 180) d -= 360;
  while (d < -180) d += 360;
  return d;
}

function computeFixtureMetrics(s: TwoPortSParameters): FixtureContributionMetrics {
  const s21Mag = complexMag(s.s21);
  return {
    insertionLossDb: s21Mag > 1e-15 ? -20 * Math.log10(s21Mag) : Number.POSITIVE_INFINITY,
    s21PhaseDeg: s21Mag > 1e-15 ? complexPhaseDeg(s.s21) : null,
    s21PhaseRad: s21Mag > 1e-15 ? complexPhaseRad(s.s21) : null,
    s11Mag: complexMag(s.s11),
    s22Mag: complexMag(s.s22),
  };
}

function computePointMetrics(
  measured: TwoPortSParameters,
  left: TwoPortSParameters,
  right: TwoPortSParameters,
  dut: TwoPortSParameters | null
): DeembeddingPointMetrics {
  const mS21Db = dbFromMag(complexMag(measured.s21));
  const dS21Db = dut ? dbFromMag(complexMag(dut.s21)) : null;
  const mS21Phase = complexMag(measured.s21) > 1e-15 ? complexPhaseDeg(measured.s21) : null;
  const dS21Phase = dut && complexMag(dut.s21) > 1e-15 ? complexPhaseDeg(dut.s21) : null;
  const mS11Db = dbFromMag(complexMag(measured.s11));
  const dS11Db = dut ? dbFromMag(complexMag(dut.s11)) : null;

  return {
    leftFixture: computeFixtureMetrics(left),
    rightFixture: computeFixtureMetrics(right),
    measuredS21Db: mS21Db,
    dutS21Db: dS21Db,
    deltaS21Db: mS21Db !== null && dS21Db !== null ? dS21Db - mS21Db : null,
    measuredS21PhaseDeg: mS21Phase,
    dutS21PhaseDeg: dS21Phase,
    deltaS21PhaseDeg:
      mS21Phase !== null && dS21Phase !== null ? wrapPhaseDeltaDeg(dS21Phase - mS21Phase) : null,
    measuredS11Db: mS11Db,
    dutS11Db: dS11Db,
    deltaS11Db: mS11Db !== null && dS11Db !== null ? dS11Db - mS11Db : null,
    measuredS12Db: dbFromMag(complexMag(measured.s12)),
    dutS12Db: dut ? dbFromMag(complexMag(dut.s12)) : null,
    measuredS22Db: dbFromMag(complexMag(measured.s22)),
    dutS22Db: dut ? dbFromMag(complexMag(dut.s22)) : null,
  };
}

function buildFrequencyGridSignature(freqs: readonly number[]): string {
  if (freqs.length === 0) return 'empty';
  return `${freqs.length}:${freqs[0].toPrecision(6)}..${freqs[freqs.length - 1].toPrecision(6)}`;
}

function validateCompatibleGrids(
  datasets: ReadonlyArray<{ label: string; ds: TwoPortDataset }>,
  thresholds: DeembeddingThresholds
): { ok: true; referenceImpedanceOhm: number } | { ok: false; error: string } {
  if (datasets.length === 0) {
    return { ok: false, error: 'No datasets supplied for de-embedding.' };
  }
  const base = datasets[0].ds;
  if (base.points.length === 0) {
    return { ok: false, error: `${datasets[0].label} contains zero frequency points.` };
  }
  if (!Number.isFinite(base.referenceImpedanceOhm) || base.referenceImpedanceOhm <= 0) {
    return {
      ok: false,
      error: `${datasets[0].label} has invalid reference impedance Z0 = ${String(base.referenceImpedanceOhm)} Ω.`,
    };
  }

  for (let i = 1; i < datasets.length; i += 1) {
    const item = datasets[i];
    if (item.ds.points.length === 0) {
      return { ok: false, error: `${item.label} contains zero frequency points.` };
    }
    if (!Number.isFinite(item.ds.referenceImpedanceOhm) || item.ds.referenceImpedanceOhm <= 0) {
      return {
        ok: false,
        error: `${item.label} has invalid reference impedance Z0 = ${String(item.ds.referenceImpedanceOhm)} Ω.`,
      };
    }
    if (
      Math.abs(item.ds.referenceImpedanceOhm - base.referenceImpedanceOhm) >
      thresholds.impedanceMatchAbsTolOhm
    ) {
      return {
        ok: false,
        error: `Reference impedance mismatch: ${datasets[0].label} uses Z0 = ${base.referenceImpedanceOhm} Ω while ${item.label} uses Z0 = ${item.ds.referenceImpedanceOhm} Ω. Equal Z0 is required (no silent renormalization).`,
      };
    }
    if (item.ds.points.length !== base.points.length) {
      return {
        ok: false,
        error: `Frequency grid mismatch: ${datasets[0].label} has ${base.points.length} point(s) while ${item.label} has ${item.ds.points.length} point(s). Identical grids are required (no silent interpolation).`,
      };
    }
    for (let k = 0; k < base.points.length; k += 1) {
      const fBase = base.points[k].frequencyHz;
      const fCur = item.ds.points[k].frequencyHz;
      const scale = Math.max(1, Math.abs(fBase));
      if (Math.abs(fCur - fBase) > thresholds.frequencyMatchRelTol * scale) {
        return {
          ok: false,
          error: `Frequency mismatch at index ${k}: ${datasets[0].label} has ${fBase} Hz while ${item.label} has ${fCur} Hz. Identical frequency grids are required (no silent interpolation).`,
        };
      }
    }
  }

  return { ok: true, referenceImpedanceOhm: base.referenceImpedanceOhm };
}

function compareWithReference(
  deembedded: TwoPortSParameters,
  reference: TwoPortSParameters
): DeembeddingReferenceComparison {
  const s11AbsError = complexMag(complexSub(deembedded.s11, reference.s11));
  const s12AbsError = complexMag(complexSub(deembedded.s12, reference.s12));
  const s21AbsError = complexMag(complexSub(deembedded.s21, reference.s21));
  const s22AbsError = complexMag(complexSub(deembedded.s22, reference.s22));
  return {
    s11AbsError,
    s12AbsError,
    s21AbsError,
    s22AbsError,
    maxAbsError: Math.max(s11AbsError, s12AbsError, s21AbsError, s22AbsError),
    frobeniusError: sFrobeniusDiff(deembedded, reference),
  };
}

// ── Known-Fixture Two-Port De-Embedding ──────────────────────────────

export function deembedTwoPortFixtures(config: DeembeddingConfig): DeembeddingResult {
  const thresholds: DeembeddingThresholds = {
    ...DEFAULT_DEEMBEDDING_THRESHOLDS,
    ...(config.thresholds ?? {}),
  };
  const referencePlanes: DeembeddingReferencePlanes = {
    ...DEFAULT_REFERENCE_PLANES,
    ...(config.referencePlanes ?? {}),
  };
  const methodLabel =
    config.method === 'symmetric-2x-thru-educational'
      ? 'Symmetric Reciprocal 2x-Thru De-Embedding (Educational Approximation)'
      : 'Known-Fixture Two-Port De-Embedding (Normalized ABCD)';
  const isEduApprox = config.method === 'symmetric-2x-thru-educational';

  const baseFreqs = config.measuredDataset.points.map((p) => p.frequencyHz);
  const provenanceBase = {
    method: config.method,
    methodLabel,
    measuredDatasetId: config.measuredDataset.id,
    measuredDatasetName: config.measuredDataset.name,
    measuredSourceKind: config.measuredDataset.sourceKind,
    leftFixtureId: config.leftFixture.id,
    leftFixtureName: config.leftFixture.name,
    leftFixtureSourceKind: config.leftFixture.sourceKind,
    rightFixtureId: config.rightFixture.id,
    rightFixtureName: config.rightFixture.name,
    rightFixtureSourceKind: config.rightFixture.sourceKind,
    ...(config.thru2xSourceDataset
      ? {
          thru2xDatasetId: config.thru2xSourceDataset.id,
          thru2xDatasetName: config.thru2xSourceDataset.name,
        }
      : {}),
    ...(config.knownDutReference
      ? {
          knownDutReferenceId: config.knownDutReference.id,
          knownDutReferenceName: config.knownDutReference.name,
        }
      : {}),
    referenceImpedanceOhm: config.measuredDataset.referenceImpedanceOhm,
    pointCount: config.measuredDataset.points.length,
    startHz: baseFreqs.length > 0 ? baseFreqs[0] : null,
    stopHz: baseFreqs.length > 0 ? baseFreqs[baseFreqs.length - 1] : null,
    frequencyGridSignature: buildFrequencyGridSignature(baseFreqs),
    generatedAtIso: new Date().toISOString(),
    isEducationalApproximation: isEduApprox,
  };

  const assumptions = isEduApprox
    ? [...THRU_2X_ASSUMPTIONS, ...KNOWN_FIXTURE_ASSUMPTIONS]
    : [...KNOWN_FIXTURE_ASSUMPTIONS];
  const limitations = isEduApprox
    ? [...THRU_2X_LIMITATIONS, ...KNOWN_FIXTURE_LIMITATIONS]
    : [...KNOWN_FIXTURE_LIMITATIONS];

  const datasetsToCheck: Array<{ label: string; ds: TwoPortDataset }> = [
    { label: `Measured (${config.measuredDataset.name})`, ds: config.measuredDataset },
    { label: `Left Fixture (${config.leftFixture.name})`, ds: config.leftFixture },
    { label: `Right Fixture (${config.rightFixture.name})`, ds: config.rightFixture },
  ];
  if (config.knownDutReference) {
    datasetsToCheck.push({
      label: `Known DUT Ref (${config.knownDutReference.name})`,
      ds: config.knownDutReference,
    });
  }

  const compat = validateCompatibleGrids(datasetsToCheck, thresholds);
  if (!compat.ok) {
    return {
      ok: false,
      fatalError: compat.error,
      provenance: provenanceBase,
      referencePlanes,
      thresholds,
      measuredDataset: config.measuredDataset,
      leftFixture: config.leftFixture,
      rightFixture: config.rightFixture,
      deembeddedDataset: null,
      hasOmittedPointsInDataset: false,
      failedFrequenciesHz: baseFreqs,
      points: [],
      summary: {
        totalPoints: baseFreqs.length,
        validCount: 0,
        illConditionedCount: 0,
        singularCount: 0,
        invalidInputCount: baseFreqs.length,
        unavailableCount: 0,
        maxFixtureConditionNumber: null,
        maxRecascadeResidual: null,
        maxReferenceError: null,
        passiveCount: 0,
        nonPassiveCount: 0,
        reciprocalCount: 0,
        nonReciprocalCount: 0,
        losslessCount: 0,
        overallNote: compat.error,
      },
      diagnostics: [{ severity: 'error', code: 'COMPATIBILITY_ERROR', message: compat.error }],
      assumptions,
      limitations,
    };
  }

  const z0 = compat.referenceImpedanceOhm;
  const pointResults: DeembeddingFrequencyPointResult[] = [];
  const diagnostics: DeembeddingDiagnostic[] = [];
  const validRawPoints: Array<{ frequencyHz: number; sParams: TwoPortSParameters }> = [];
  const failedFrequenciesHz: number[] = [];

  let validCount = 0;
  let illConditionedCount = 0;
  let singularCount = 0;
  let invalidInputCount = 0;
  let unavailableCount = 0;
  let passiveCount = 0;
  let nonPassiveCount = 0;
  let reciprocalCount = 0;
  let nonReciprocalCount = 0;
  let losslessCount = 0;
  let maxCond: number | null = null;
  let maxResidual: number | null = null;
  let maxRefErr: number | null = null;

  for (let i = 0; i < config.measuredDataset.points.length; i += 1) {
    const fHz = config.measuredDataset.points[i].frequencyHz;
    const sM = config.measuredDataset.points[i].sParams;
    const sL = config.leftFixture.points[i].sParams;
    const sR = config.rightFixture.points[i].sParams;
    const sRef = config.knownDutReference?.points[i]?.sParams ?? null;
    const ptWarnings: string[] = [];

    const finiteM = isSParamsFinite(sM);
    const finiteL = isSParamsFinite(sL);
    const finiteR = isSParamsFinite(sR);

    if (!finiteM || !finiteL || !finiteR) {
      invalidInputCount += 1;
      failedFrequenciesHz.push(fHz);
      const reason = `Non-finite S-parameter input (${!finiteM ? 'measured' : !finiteL ? 'left fixture' : 'right fixture'}).`;
      diagnostics.push({ severity: 'error', code: 'NON_FINITE_INPUT', frequencyHz: fHz, message: reason });
      pointResults.push({
        frequencyHz: fHz,
        status: 'invalid-input',
        measuredS: sM,
        leftFixtureS: sL,
        rightFixtureS: sR,
        deembeddedS: null,
        deembeddedAbcd: null,
        metrics: computePointMetrics(sM, sL, sR, null),
        numerical: {
          leftAbcdValid: false,
          rightAbcdValid: false,
          measuredAbcdValid: false,
          leftInvertible: false,
          rightInvertible: false,
          leftDetMag: null,
          rightDetMag: null,
          leftConditionNumber: null,
          rightConditionNumber: null,
          measuredConditionNumber: null,
          maxFixtureConditionNumber: null,
          recascadeResidualFrobenius: null,
          abcdResidualRel: null,
          inverseIdentityResidual: null,
          outputsFinite: false,
        },
        physicalDiagnostics: null,
        referenceComparison: null,
        failureReason: reason,
        warnings: [reason],
      });
      continue;
    }

    const tMRes = sToAbcd(sM, z0);
    const tLRes = sToAbcd(sL, z0);
    const tRRes = sToAbcd(sR, z0);

    const kM = tMRes.ok ? computeNormalizedAbcdConditionNumber(tMRes.value, z0) : null;
    const kL = tLRes.ok ? computeNormalizedAbcdConditionNumber(tLRes.value, z0) : null;
    const kR = tRRes.ok ? computeNormalizedAbcdConditionNumber(tRRes.value, z0) : null;
    const maxFixK =
      kL !== null && kR !== null
        ? Math.max(kL, kR)
        : kL ?? kR;

    if (!tMRes.ok || !tLRes.ok || !tRRes.ok) {
      const status: DeembeddingPointStatus =
        (!tMRes.ok && tMRes.singular) ||
        (!tLRes.ok && tLRes.singular) ||
        (!tRRes.ok && tRRes.singular)
          ? 'singular'
          : 'invalid-input';
      if (status === 'singular') singularCount += 1;
      else invalidInputCount += 1;
      failedFrequenciesHz.push(fHz);
      const reasons: string[] = [];
      if (!tLRes.ok) reasons.push(`Left fixture: ${tLRes.error}`);
      if (!tMRes.ok) reasons.push(`Measured: ${tMRes.error}`);
      if (!tRRes.ok) reasons.push(`Right fixture: ${tRRes.error}`);
      const reason = reasons.join(' | ');
      diagnostics.push({
        severity: 'error',
        code: status === 'singular' ? 'ABCD_CONVERSION_SINGULAR' : 'ABCD_CONVERSION_INVALID',
        frequencyHz: fHz,
        message: reason,
      });
      pointResults.push({
        frequencyHz: fHz,
        status,
        measuredS: sM,
        leftFixtureS: sL,
        rightFixtureS: sR,
        deembeddedS: null,
        deembeddedAbcd: null,
        metrics: computePointMetrics(sM, sL, sR, null),
        numerical: {
          leftAbcdValid: tLRes.ok,
          rightAbcdValid: tRRes.ok,
          measuredAbcdValid: tMRes.ok,
          leftInvertible: false,
          rightInvertible: false,
          leftDetMag: null,
          rightDetMag: null,
          leftConditionNumber: kL,
          rightConditionNumber: kR,
          measuredConditionNumber: kM,
          maxFixtureConditionNumber: maxFixK,
          recascadeResidualFrobenius: null,
          abcdResidualRel: null,
          inverseIdentityResidual: null,
          outputsFinite: false,
        },
        physicalDiagnostics: null,
        referenceComparison: null,
        failureReason: reason,
        warnings: reasons,
      });
      continue;
    }

    const invL = invertAbcdMatrix(tLRes.value, thresholds.singularityTolerance);
    const invR = invertAbcdMatrix(tRRes.value, thresholds.singularityTolerance);

    if (!invL.ok || !invR.ok) {
      singularCount += 1;
      failedFrequenciesHz.push(fHz);
      const reasons: string[] = [];
      if (!invL.ok) reasons.push(`Left fixture inverse failed: ${invL.error}`);
      if (!invR.ok) reasons.push(`Right fixture inverse failed: ${invR.error}`);
      const reason = reasons.join(' | ');
      diagnostics.push({
        severity: 'error',
        code: 'FIXTURE_SINGULAR',
        frequencyHz: fHz,
        message: reason,
      });
      pointResults.push({
        frequencyHz: fHz,
        status: 'singular',
        measuredS: sM,
        leftFixtureS: sL,
        rightFixtureS: sR,
        deembeddedS: null,
        deembeddedAbcd: null,
        metrics: computePointMetrics(sM, sL, sR, null),
        numerical: {
          leftAbcdValid: true,
          rightAbcdValid: true,
          measuredAbcdValid: true,
          leftInvertible: invL.ok,
          rightInvertible: invR.ok,
          leftDetMag: invL.detMag,
          rightDetMag: invR.detMag,
          leftConditionNumber: kL,
          rightConditionNumber: kR,
          measuredConditionNumber: kM,
          maxFixtureConditionNumber: maxFixK,
          recascadeResidualFrobenius: null,
          abcdResidualRel: null,
          inverseIdentityResidual: null,
          outputsFinite: false,
        },
        physicalDiagnostics: null,
        referenceComparison: null,
        failureReason: reason,
        warnings: reasons,
      });
      continue;
    }

    // Exact de-embedding cascade order: T_D = T_L⁻¹ · T_M · T_R⁻¹
    const tD = multiplyAbcdMatrices(multiplyAbcdMatrices(invL.inverse, tMRes.value), invR.inverse);
    const sDRes = abcdToS(tD, z0);

    // Inverse identity check in normalized dimensionless coordinates
    const invIdL = abcdIdentityResidual(
      normalizeAbcd(multiplyAbcdMatrices(tLRes.value, invL.inverse), z0)
    );
    const invIdR = abcdIdentityResidual(
      normalizeAbcd(multiplyAbcdMatrices(tRRes.value, invR.inverse), z0)
    );
    const inverseIdentityResidual = Math.max(invIdL, invIdR);

    if (!sDRes.ok) {
      singularCount += 1;
      failedFrequenciesHz.push(fHz);
      const reason = `De-embedded ABCD-to-S conversion failed: ${sDRes.error}`;
      diagnostics.push({
        severity: 'error',
        code: 'DUT_ABCD_TO_S_SINGULAR',
        frequencyHz: fHz,
        message: reason,
      });
      pointResults.push({
        frequencyHz: fHz,
        status: 'singular',
        measuredS: sM,
        leftFixtureS: sL,
        rightFixtureS: sR,
        deembeddedS: null,
        deembeddedAbcd: null,
        metrics: computePointMetrics(sM, sL, sR, null),
        numerical: {
          leftAbcdValid: true,
          rightAbcdValid: true,
          measuredAbcdValid: true,
          leftInvertible: true,
          rightInvertible: true,
          leftDetMag: invL.detMag,
          rightDetMag: invR.detMag,
          leftConditionNumber: kL,
          rightConditionNumber: kR,
          measuredConditionNumber: kM,
          maxFixtureConditionNumber: maxFixK,
          recascadeResidualFrobenius: null,
          abcdResidualRel: null,
          inverseIdentityResidual,
          outputsFinite: false,
        },
        physicalDiagnostics: null,
        referenceComparison: null,
        failureReason: reason,
        warnings: [reason],
      });
      continue;
    }

    const sD = sDRes.value;
    // Re-cascade verification: T_M_rec = T_L · T_D · T_R
    const tMRec = multiplyAbcdMatrices(multiplyAbcdMatrices(tLRes.value, tD), tRRes.value);
    const tMNorm = normalizeAbcd(tMRes.value, z0);
    const tMRecNorm = normalizeAbcd(tMRec, z0);
    const abcdResidualRel =
      abcdDiffFrobenius(tMRecNorm, tMNorm) / Math.max(1, abcdFrobeniusNorm(tMNorm));

    const sMRecRes = abcdToS(tMRec, z0);
    const recascadeResidualFrobenius = sMRecRes.ok ? sFrobeniusDiff(sMRecRes.value, sM) : null;

    const physicalDiagnostics = evaluatePointDiagnostics(sD);
    if (physicalDiagnostics.isPassive) passiveCount += 1;
    else {
      nonPassiveCount += 1;
      ptWarnings.push(
        `De-embedded DUT violates passivity (min eig(I−S†S) = ${physicalDiagnostics.minPassivityEigenvalue.toExponential(2)}). This may indicate an active DUT, noise amplification, or fixture-model mismatch.`
      );
    }
    if (physicalDiagnostics.isReciprocal) reciprocalCount += 1;
    else nonReciprocalCount += 1;
    if (physicalDiagnostics.isLossless) losslessCount += 1;

    const refCmp = sRef && isSParamsFinite(sRef) ? compareWithReference(sD, sRef) : null;
    if (refCmp !== null) {
      maxRefErr = maxRefErr === null ? refCmp.maxAbsError : Math.max(maxRefErr, refCmp.maxAbsError);
    }

    const isIllConditioned =
      maxFixK !== null && maxFixK >= thresholds.illConditionedThreshold;
    if (isIllConditioned) {
      illConditionedCount += 1;
      const msg = `Ill-conditioned fixture inversion (κ₂(T̃) = ${maxFixK!.toFixed(1)} ≥ ${thresholds.illConditionedThreshold}). Measurement noise and model errors may be significantly amplified. No silent regularization was applied.`;
      ptWarnings.push(msg);
      diagnostics.push({
        severity: 'warning',
        code: 'ILL_CONDITIONED_FIXTURE',
        frequencyHz: fHz,
        message: msg,
      });
    } else {
      validCount += 1;
    }

    if (maxFixK !== null && Number.isFinite(maxFixK)) {
      maxCond = maxCond === null ? maxFixK : Math.max(maxCond, maxFixK);
    }
    if (recascadeResidualFrobenius !== null && Number.isFinite(recascadeResidualFrobenius)) {
      maxResidual =
        maxResidual === null
          ? recascadeResidualFrobenius
          : Math.max(maxResidual, recascadeResidualFrobenius);
    }

    validRawPoints.push({ frequencyHz: fHz, sParams: sD });

    pointResults.push({
      frequencyHz: fHz,
      status: isIllConditioned ? 'ill-conditioned' : 'valid',
      measuredS: sM,
      leftFixtureS: sL,
      rightFixtureS: sR,
      deembeddedS: sD,
      deembeddedAbcd: tD,
      metrics: computePointMetrics(sM, sL, sR, sD),
      numerical: {
        leftAbcdValid: true,
        rightAbcdValid: true,
        measuredAbcdValid: true,
        leftInvertible: true,
        rightInvertible: true,
        leftDetMag: invL.detMag,
        rightDetMag: invR.detMag,
        leftConditionNumber: kL,
        rightConditionNumber: kR,
        measuredConditionNumber: kM,
        maxFixtureConditionNumber: maxFixK,
        recascadeResidualFrobenius,
        abcdResidualRel,
        inverseIdentityResidual,
        outputsFinite: isSParamsFinite(sD),
      },
      physicalDiagnostics,
      referenceComparison: refCmp,
      failureReason: null,
      warnings: ptWarnings,
    });
  }

  const deembeddedDataset =
    validRawPoints.length > 0
      ? buildTwoPortDataset({
          id: `deembedded-${config.measuredDataset.id}`,
          name: `${config.measuredDataset.name} (De-Embedded DUT)`,
          description: `De-embedded DUT recovered from "${config.measuredDataset.name}" after removing left fixture "${config.leftFixture.name}" and right fixture "${config.rightFixture.name}".`,
          referenceImpedanceOhm: z0,
          sourceKind: 'custom-table',
          equationsNote: `Recovered via ${methodLabel}: T_D = T_L⁻¹ · T_M · T_R⁻¹ (equal Z0 = ${z0} Ω).${
            failedFrequenciesHz.length > 0
              ? ` Note: ${failedFrequenciesHz.length} failed/singular frequency point(s) omitted from this dataset; consult DeembeddingResult.points for full audit.`
              : ''
          }`,
          rawPoints: validRawPoints,
        })
      : null;

  if (failedFrequenciesHz.length > 0) {
    diagnostics.push({
      severity: 'warning',
      code: 'PARTIAL_FREQUENCY_FAILURE',
      message: `${failedFrequenciesHz.length} of ${pointResults.length} frequency point(s) failed recovery and are reported explicitly as singular/invalid.`,
    });
  }

  const overallNote = `Recovered ${validCount + illConditionedCount}/${pointResults.length} points (${validCount} well-conditioned, ${illConditionedCount} ill-conditioned, ${singularCount} singular, ${invalidInputCount} invalid).`;

  return {
    ok: validRawPoints.length > 0,
    fatalError: null,
    provenance: provenanceBase,
    referencePlanes,
    thresholds,
    measuredDataset: config.measuredDataset,
    leftFixture: config.leftFixture,
    rightFixture: config.rightFixture,
    deembeddedDataset,
    hasOmittedPointsInDataset: failedFrequenciesHz.length > 0,
    failedFrequenciesHz,
    points: pointResults,
    summary: {
      totalPoints: pointResults.length,
      validCount,
      illConditionedCount,
      singularCount,
      invalidInputCount,
      unavailableCount,
      maxFixtureConditionNumber: maxCond,
      maxRecascadeResidual: maxResidual,
      maxReferenceError: maxRefErr,
      passiveCount,
      nonPassiveCount,
      reciprocalCount,
      nonReciprocalCount,
      losslessCount,
      overallNote,
    },
    diagnostics,
    assumptions,
    limitations,
  };
}

// ── Simplified Symmetric Reciprocal 2x-Thru Characterization ─────────

/**
 * Educational symmetric reciprocal 2x-Thru fixture extraction:
 *   T_2x = T_F²  ⇒  T̃_F = sqrt(T̃_2x) = (T̃_2x + s·I) / t
 * where s = sqrt(det(T̃_2x)) (chosen near +1 for reciprocal two-ports)
 * and t = sqrt(tr(T̃_2x) + 2s).
 *
 * Explicitly NOT claimed as full IEEE 370 2x-Thru. Refuses to extract when
 * symmetry (|S11 - S22|) or reciprocity (|S21 - S12|) exceeds tolerance.
 */
export function characterizeSymmetric2xThru(
  thru2xDataset: TwoPortDataset,
  thresholdOverrides?: Partial<DeembeddingThresholds>
): Thru2xCharacterizationResult {
  const thresholds: DeembeddingThresholds = {
    ...DEFAULT_DEEMBEDDING_THRESHOLDS,
    ...(thresholdOverrides ?? {}),
  };
  const methodLabel = 'Symmetric Reciprocal 2x-Thru (Educational Square-Root Approximation)';
  const diagnostics: DeembeddingDiagnostic[] = [];

  if (!thru2xDataset || thru2xDataset.points.length === 0) {
    return {
      ok: false,
      fatalError: '2x-Thru dataset is empty.',
      methodLabel,
      isEducationalApproximation: true,
      sourceDatasetId: thru2xDataset?.id ?? 'unknown',
      sourceDatasetName: thru2xDataset?.name ?? 'Unknown',
      referenceImpedanceOhm: thru2xDataset?.referenceImpedanceOhm ?? 50,
      leftFixtureDataset: null,
      rightFixtureDataset: null,
      points: [],
      summary: {
        totalPoints: 0,
        validCount: 0,
        illConditionedCount: 0,
        symmetryViolatedCount: 0,
        reciprocityViolatedCount: 0,
        singularCount: 0,
        maxSymmetryDelta: null,
        maxReciprocityDelta: null,
        maxReconstructionResidual: null,
        overallNote: '2x-Thru dataset contains zero frequency points.',
      },
      assumptions: THRU_2X_ASSUMPTIONS,
      limitations: THRU_2X_LIMITATIONS,
      diagnostics: [{ severity: 'error', code: 'EMPTY_2X_THRU', message: '2x-Thru dataset is empty.' }],
    };
  }

  const z0 = thru2xDataset.referenceImpedanceOhm;
  if (!Number.isFinite(z0) || z0 <= 0) {
    const err = `Invalid 2x-Thru reference impedance Z0 = ${String(z0)} Ω.`;
    return {
      ok: false,
      fatalError: err,
      methodLabel,
      isEducationalApproximation: true,
      sourceDatasetId: thru2xDataset.id,
      sourceDatasetName: thru2xDataset.name,
      referenceImpedanceOhm: z0,
      leftFixtureDataset: null,
      rightFixtureDataset: null,
      points: [],
      summary: {
        totalPoints: thru2xDataset.points.length,
        validCount: 0,
        illConditionedCount: 0,
        symmetryViolatedCount: 0,
        reciprocityViolatedCount: 0,
        singularCount: 0,
        maxSymmetryDelta: null,
        maxReciprocityDelta: null,
        maxReconstructionResidual: null,
        overallNote: err,
      },
      assumptions: THRU_2X_ASSUMPTIONS,
      limitations: THRU_2X_LIMITATIONS,
      diagnostics: [{ severity: 'error', code: 'INVALID_Z0', message: err }],
    };
  }

  const points: Thru2xFrequencyPointResult[] = [];
  const extractedRaw: Array<{ frequencyHz: number; sParams: TwoPortSParameters }> = [];
  let prevHalfNorm: TwoPortAbcdParameters | null = null;

  let validCount = 0;
  let illConditionedCount = 0;
  let symmetryViolatedCount = 0;
  let reciprocityViolatedCount = 0;
  let singularCount = 0;
  let maxSymDelta: number | null = null;
  let maxRecipDelta: number | null = null;
  let maxReconRes: number | null = null;

  for (const pt of thru2xDataset.points) {
    const fHz = pt.frequencyHz;
    const s = pt.sParams;
    const warnings: string[] = [];

    if (!isSParamsFinite(s)) {
      points.push({
        frequencyHz: fHz,
        status: 'invalid-input',
        measured2xS: s,
        extractedFixtureS: null,
        symmetryDelta: null,
        reciprocityDelta: null,
        conditionNumber2x: null,
        reconstructionResidualFrobenius: null,
        phaseBranchFlipped: false,
        failureReason: 'Non-finite S-parameters in 2x-Thru dataset.',
        warnings: ['Non-finite S-parameters.'],
      });
      continue;
    }

    const symDelta = complexMag(complexSub(s.s11, s.s22));
    const recipDelta = complexMag(complexSub(s.s21, s.s12));
    maxSymDelta = maxSymDelta === null ? symDelta : Math.max(maxSymDelta, symDelta);
    maxRecipDelta = maxRecipDelta === null ? recipDelta : Math.max(maxRecipDelta, recipDelta);

    if (recipDelta > thresholds.reciprocityTolerance) {
      reciprocityViolatedCount += 1;
      const reason = `Reciprocity violated: |S21 − S12| = ${recipDelta.toExponential(3)} > ${thresholds.reciprocityTolerance.toExponential(1)}. Simplified 2x-Thru square-root extraction requires a reciprocal fixture.`;
      diagnostics.push({ severity: 'error', code: 'THRU_NOT_RECIPROCAL', frequencyHz: fHz, message: reason });
      points.push({
        frequencyHz: fHz,
        status: 'reciprocity-violated',
        measured2xS: s,
        extractedFixtureS: null,
        symmetryDelta: symDelta,
        reciprocityDelta: recipDelta,
        conditionNumber2x: null,
        reconstructionResidualFrobenius: null,
        phaseBranchFlipped: false,
        failureReason: reason,
        warnings: [reason],
      });
      continue;
    }

    if (symDelta > thresholds.symmetryTolerance) {
      symmetryViolatedCount += 1;
      const reason = `Symmetry violated: |S11 − S22| = ${symDelta.toExponential(3)} > ${thresholds.symmetryTolerance.toExponential(1)}. A single 2x-Thru measurement cannot uniquely separate asymmetric left and right fixtures.`;
      diagnostics.push({ severity: 'error', code: 'THRU_NOT_SYMMETRIC', frequencyHz: fHz, message: reason });
      points.push({
        frequencyHz: fHz,
        status: 'symmetry-violated',
        measured2xS: s,
        extractedFixtureS: null,
        symmetryDelta: symDelta,
        reciprocityDelta: recipDelta,
        conditionNumber2x: null,
        reconstructionResidualFrobenius: null,
        phaseBranchFlipped: false,
        failureReason: reason,
        warnings: [reason],
      });
      continue;
    }

    const t2xRes = sToAbcd(s, z0);
    if (!t2xRes.ok) {
      singularCount += 1;
      const reason = `2x-Thru S-to-ABCD failed: ${t2xRes.error}`;
      diagnostics.push({ severity: 'error', code: 'THRU_SINGULAR', frequencyHz: fHz, message: reason });
      points.push({
        frequencyHz: fHz,
        status: 'singular',
        measured2xS: s,
        extractedFixtureS: null,
        symmetryDelta: symDelta,
        reciprocityDelta: recipDelta,
        conditionNumber2x: null,
        reconstructionResidualFrobenius: null,
        phaseBranchFlipped: false,
        failureReason: reason,
        warnings: [reason],
      });
      continue;
    }

    const k2x = computeNormalizedAbcdConditionNumber(t2xRes.value, z0);
    const m = normalizeAbcd(t2xRes.value, z0);
    const trace = complexAdd(m.a, m.d);
    const det = abcdDet(m);
    let sRoot = complexSqrt(det);
    // For reciprocal two-ports det(M) = 1; pick root closest to +1
    if (sRoot.re < 0) {
      sRoot = complex(-sRoot.re, -sRoot.im);
    }

    const tSq = complexAdd(trace, complex(2 * sRoot.re, 2 * sRoot.im));
    const tRoot = complexSqrt(tSq);
    const tMag = complexMag(tRoot);

    if (tMag <= thresholds.singularityTolerance) {
      singularCount += 1;
      const reason =
        '2x-Thru matrix square-root denominator t = √(tr(T̃) + 2√det(T̃)) ≈ 0 (likely near a half-wavelength λ/2 resonance or lossless 180° phase cut where single-point square root is ambiguous).';
      diagnostics.push({ severity: 'error', code: 'THRU_SQRT_SINGULAR', frequencyHz: fHz, message: reason });
      points.push({
        frequencyHz: fHz,
        status: 'singular',
        measured2xS: s,
        extractedFixtureS: null,
        symmetryDelta: symDelta,
        reciprocityDelta: recipDelta,
        conditionNumber2x: k2x,
        reconstructionResidualFrobenius: null,
        phaseBranchFlipped: false,
        failureReason: reason,
        warnings: [reason],
      });
      continue;
    }

    const aP = complexDiv(complexAdd(m.a, sRoot), tRoot);
    const bP = complexDiv(m.b, tRoot);
    const cP = complexDiv(m.c, tRoot);
    const dP = complexDiv(complexAdd(m.d, sRoot), tRoot);
    if (!aP || !bP || !cP || !dP) {
      singularCount += 1;
      points.push({
        frequencyHz: fHz,
        status: 'singular',
        measured2xS: s,
        extractedFixtureS: null,
        symmetryDelta: symDelta,
        reciprocityDelta: recipDelta,
        conditionNumber2x: k2x,
        reconstructionResidualFrobenius: null,
        phaseBranchFlipped: false,
        failureReason: 'Division failure computing 2×2 matrix square root.',
        warnings: ['Square-root division failed.'],
      });
      continue;
    }

    const candPos: TwoPortAbcdParameters = { a: aP, b: bP, c: cP, d: dP };
    const candNeg: TwoPortAbcdParameters = {
      a: complex(-aP.re, -aP.im),
      b: complex(-bP.re, -bP.im),
      c: complex(-cP.re, -cP.im),
      d: complex(-dP.re, -dP.im),
    };

    let chosen = candPos;
    let phaseBranchFlipped = false;

    if (prevHalfNorm) {
      const distPos = abcdDiffFrobenius(candPos, prevHalfNorm);
      const distNeg = abcdDiffFrobenius(candNeg, prevHalfNorm);
      if (distNeg < distPos) {
        chosen = candNeg;
        phaseBranchFlipped = true;
      }
    } else {
      // Initial point: select branch whose S21 has non-negative real part (short-fixture principal branch)
      const sPosRes = abcdToS(denormalizeAbcd(candPos, z0), z0);
      if (sPosRes.ok && sPosRes.value.s21.re < 0) {
        chosen = candNeg;
        phaseBranchFlipped = true;
      }
    }

    if (tMag < 0.05) {
      warnings.push(
        `Near square-root branch cut (|t| = ${tMag.toFixed(4)}): fixture electrical length is approaching ±90° (2x-Thru ≈ ±180°). Phase continuity may be sensitive.`
      );
    }

    const halfAbcd = denormalizeAbcd(chosen, z0);
    const halfSRes = abcdToS(halfAbcd, z0);
    if (!halfSRes.ok) {
      singularCount += 1;
      points.push({
        frequencyHz: fHz,
        status: 'singular',
        measured2xS: s,
        extractedFixtureS: null,
        symmetryDelta: symDelta,
        reciprocityDelta: recipDelta,
        conditionNumber2x: k2x,
        reconstructionResidualFrobenius: null,
        phaseBranchFlipped,
        failureReason: `Extracted half-fixture ABCD-to-S failed: ${halfSRes.error}`,
        warnings,
      });
      continue;
    }

    const reconAbcd = multiplyAbcdMatrices(halfAbcd, halfAbcd);
    const reconSRes = abcdToS(reconAbcd, z0);
    const reconResidual = reconSRes.ok ? sFrobeniusDiff(reconSRes.value, s) : null;
    if (reconResidual !== null) {
      maxReconRes = maxReconRes === null ? reconResidual : Math.max(maxReconRes, reconResidual);
    }

    prevHalfNorm = chosen;
    extractedRaw.push({ frequencyHz: fHz, sParams: halfSRes.value });

    const isIll = k2x !== null && k2x >= thresholds.illConditionedThreshold;
    if (isIll) {
      illConditionedCount += 1;
      warnings.push(
        `2x-Thru is ill-conditioned (κ₂(T̃_2x) = ${k2x!.toFixed(1)} ≥ ${thresholds.illConditionedThreshold}).`
      );
    } else {
      validCount += 1;
    }

    const status: Thru2xPointStatus = isIll ? 'ill-conditioned' : 'valid';
    points.push({
      frequencyHz: fHz,
      status,
      measured2xS: s,
      extractedFixtureS: halfSRes.value,
      symmetryDelta: symDelta,
      reciprocityDelta: recipDelta,
      conditionNumber2x: k2x,
      reconstructionResidualFrobenius: reconResidual,
      phaseBranchFlipped,
      failureReason: null,
      warnings,
    });
  }

  const allExtractedValid = extractedRaw.length === thru2xDataset.points.length && extractedRaw.length > 0;
  const fixtureNote = `Educational symmetric reciprocal 2x-Thru half-fixture extracted from "${thru2xDataset.name}" via T̃_F = √T̃_2x. NOT full IEEE 370.`;

  const leftFixtureDataset =
    extractedRaw.length > 0
      ? buildTwoPortDataset({
          id: `thru2x-half-L-${thru2xDataset.id}`,
          name: `${thru2xDataset.name} — Half-Fixture F_L (2x-Thru)`,
          description: fixtureNote,
          referenceImpedanceOhm: z0,
          sourceKind: 'custom-table',
          equationsNote: fixtureNote,
          rawPoints: extractedRaw,
        })
      : null;

  const rightFixtureDataset =
    extractedRaw.length > 0
      ? buildTwoPortDataset({
          id: `thru2x-half-R-${thru2xDataset.id}`,
          name: `${thru2xDataset.name} — Half-Fixture F_R (2x-Thru)`,
          description: fixtureNote,
          referenceImpedanceOhm: z0,
          sourceKind: 'custom-table',
          equationsNote: fixtureNote,
          rawPoints: extractedRaw,
        })
      : null;

  if (!allExtractedValid && extractedRaw.length > 0) {
    diagnostics.push({
      severity: 'warning',
      code: 'THRU_PARTIAL_EXTRACTION',
      message: `Extracted ${extractedRaw.length}/${thru2xDataset.points.length} frequency point(s); remaining points violated symmetry, reciprocity, or invertibility.`,
    });
  }

  return {
    ok: extractedRaw.length > 0,
    fatalError: null,
    methodLabel,
    isEducationalApproximation: true,
    sourceDatasetId: thru2xDataset.id,
    sourceDatasetName: thru2xDataset.name,
    referenceImpedanceOhm: z0,
    leftFixtureDataset,
    rightFixtureDataset,
    points,
    summary: {
      totalPoints: thru2xDataset.points.length,
      validCount,
      illConditionedCount,
      symmetryViolatedCount,
      reciprocityViolatedCount,
      singularCount,
      maxSymmetryDelta: maxSymDelta,
      maxReciprocityDelta: maxRecipDelta,
      maxReconstructionResidual: maxReconRes,
      overallNote: `Extracted ${validCount + illConditionedCount}/${thru2xDataset.points.length} points (sym violations: ${symmetryViolatedCount}, recip violations: ${reciprocityViolatedCount}, singular: ${singularCount}).`,
    },
    assumptions: THRU_2X_ASSUMPTIONS,
    limitations: THRU_2X_LIMITATIONS,
    diagnostics,
  };
}

// ── Curated Educational Presets (No Fake Hardware Claims) ────────────

function cascadeThree(
  left: TwoPortDataset,
  dut: TwoPortDataset,
  right: TwoPortDataset,
  id: string,
  name: string,
  description: string
): TwoPortDataset {
  const z0 = left.referenceImpedanceOhm;
  const rawPoints = left.points.map((pt, i) => {
    const tL = sToAbcd(pt.sParams, z0);
    const tD = sToAbcd(dut.points[i].sParams, z0);
    const tR = sToAbcd(right.points[i].sParams, z0);
    if (!tL.ok || !tD.ok || !tR.ok) {
      throw new Error(`Preset construction failed at ${pt.frequencyHz} Hz.`);
    }
    const tM = multiplyAbcdMatrices(multiplyAbcdMatrices(tL.value, tD.value), tR.value);
    const sM = abcdToS(tM, z0);
    if (!sM.ok) throw new Error(`Preset ABCD-to-S failed at ${pt.frequencyHz} Hz.`);
    return { frequencyHz: pt.frequencyHz, sParams: sM.value };
  });
  return buildTwoPortDataset({
    id,
    name,
    description,
    referenceImpedanceOhm: z0,
    sourceKind: 'ideal-model',
    equationsNote: 'Synthetic cascaded fixture + DUT model (M = F_L ★ D ★ F_R).',
    rawPoints,
  });
}

function makeStageDataset(
  id: string,
  name: string,
  description: string,
  freqs: readonly number[],
  z0: number,
  evalFn: (fHz: number) => TwoPortSParameters
): TwoPortDataset {
  return buildTwoPortDataset({
    id,
    name,
    description,
    referenceImpedanceOhm: z0,
    sourceKind: 'ideal-model',
    equationsNote: description,
    rawPoints: freqs.map((frequencyHz) => ({ frequencyHz, sParams: evalFn(frequencyHz) })),
  });
}

export function createDeembeddingPresets(): {
  readonly presets: readonly TwoPortFixturePreset[];
  readonly defaultMeasuredId: string;
  readonly defaultLeftFixtureId: string;
  readonly defaultRightFixtureId: string;
  readonly defaultKnownDutId: string;
  readonly defaultThru2xId: string;
} {
  const z0 = 50;
  const freqsRes = generateFrequencyGrid({
    startHz: 100e6,
    stopHz: 3e9,
    points: 25,
    spacing: 'linear',
  });
  if (!freqsRes.ok || !freqsRes.value) {
    throw new Error(freqsRes.error ?? 'Failed to generate preset frequency grid.');
  }
  const freqs = freqsRes.value;

  const leftLine = makeStageDataset(
    'fix-left-line',
    'Left PCB Launch (12 mm, Zc=56 Ω)',
    'Reciprocal mismatched microstrip launch fixture (12 mm, Zc = 56 Ω, vf = 0.68).',
    freqs,
    z0,
    (fHz) => {
      const res = evaluateStageSParameters(
        {
          id: 'fl',
          name: 'FL',
          modelKind: 'transmission-line',
          referenceImpedanceOhm: z0,
          lineImpedanceOhm: 56,
          lineLengthM: 0.012,
          velocityFactor: 0.68,
        },
        fHz
      );
      if (!res.ok) throw new Error(res.error);
      return res.value;
    }
  );

  const rightLine = makeStageDataset(
    'fix-right-line-asym',
    'Right Connector + Pad (18 mm, Zc=45 Ω + 0.5 dB)',
    'Asymmetric right fixture: 18 mm Zc = 45 Ω line cascaded with a 0.5 dB loss pad.',
    freqs,
    z0,
    (fHz) => {
      const lRes = evaluateStageSParameters(
        {
          id: 'fr1',
          name: 'FR1',
          modelKind: 'transmission-line',
          referenceImpedanceOhm: z0,
          lineImpedanceOhm: 45,
          lineLengthM: 0.018,
          velocityFactor: 0.68,
        },
        fHz
      );
      const aRes = evaluateStageSParameters(
        {
          id: 'fr2',
          name: 'FR2',
          modelKind: 'ideal-attenuator',
          referenceImpedanceOhm: z0,
          attenuationDb: 0.5,
        },
        fHz
      );
      if (!lRes.ok || !aRes.ok) throw new Error('Preset error');
      const t1 = sToAbcd(lRes.value, z0);
      const t2 = sToAbcd(aRes.value, z0);
      if (!t1.ok || !t2.ok) throw new Error('Preset error');
      const s = abcdToS(multiplyAbcdMatrices(t1.value, t2.value), z0);
      if (!s.ok) throw new Error('Preset error');
      return s.value;
    }
  );

  const identityThru = makeStageDataset(
    'fix-identity',
    'Ideal Zero-Length Thru (Identity)',
    'Zero-loss, zero-phase matched through reference fixture.',
    freqs,
    z0,
    () => ({ s11: complex(0, 0), s12: complex(1, 0), s21: complex(1, 0), s22: complex(0, 0) })
  );

  const dutAmp = makeStageDataset(
    'dut-ref-shunt-c-pad',
    'Known DUT: 3 dB Pad + 0.8 pF Shunt Cap',
    'Analytical synthetic DUT used strictly to verify de-embedding accuracy.',
    freqs,
    z0,
    (fHz) => {
      const aRes = evaluateStageSParameters(
        {
          id: 'da',
          name: 'DA',
          modelKind: 'ideal-attenuator',
          referenceImpedanceOhm: z0,
          attenuationDb: 3,
        },
        fHz
      );
      const cRes = evaluateStageSParameters(
        {
          id: 'dc',
          name: 'DC',
          modelKind: 'shunt-capacitor',
          referenceImpedanceOhm: z0,
          capacitanceF: 0.8e-12,
        },
        fHz
      );
      if (!aRes.ok || !cRes.ok) throw new Error('Preset error');
      const t1 = sToAbcd(aRes.value, z0);
      const t2 = sToAbcd(cRes.value, z0);
      if (!t1.ok || !t2.ok) throw new Error('Preset error');
      const s = abcdToS(multiplyAbcdMatrices(t1.value, t2.value), z0);
      if (!s.ok) throw new Error('Preset error');
      return s.value;
    }
  );

  const measuredAsym = cascadeThree(
    leftLine,
    dutAmp,
    rightLine,
    'meas-asym-fixture-dut',
    'Measured: Asymmetric Fixtures + DUT',
    'Synthetic measurement M = F_L (12 mm, 56 Ω) ★ DUT ★ F_R (18 mm, 45 Ω + 0.5 dB).'
  );

  // Symmetric reciprocal 2x-Thru fixture pair (leftLine ★ leftLine)
  const sym2xThru = makeStageDataset(
    'thru-2x-symmetric',
    'Measured 2x-Thru (2 × 12 mm, Zc=56 Ω)',
    'Two identical reciprocal symmetric 12 mm Zc = 56 Ω fixtures back-to-back (F_L ★ F_L).',
    freqs,
    z0,
    (fHz) => {
      const lRes = evaluateStageSParameters(
        {
          id: 'f2x',
          name: 'F2x',
          modelKind: 'transmission-line',
          referenceImpedanceOhm: z0,
          lineImpedanceOhm: 56,
          lineLengthM: 0.012,
          velocityFactor: 0.68,
        },
        fHz
      );
      if (!lRes.ok) throw new Error('Preset error');
      const t = sToAbcd(lRes.value, z0);
      if (!t.ok) throw new Error('Preset error');
      const s = abcdToS(multiplyAbcdMatrices(t.value, t.value), z0);
      if (!s.ok) throw new Error('Preset error');
      return s.value;
    }
  );

  const highLossFixture = makeStageDataset(
    'fix-high-loss-22db',
    'High-Loss Fixture (22 dB Attenuator — Ill-Conditioned)',
    'High-loss fixture demonstrating large spectral condition number κ₂(T̃) warning.',
    freqs,
    z0,
    () => ({
      s11: complex(0, 0),
      s12: complex(Math.pow(10, -22 / 20), 0),
      s21: complex(Math.pow(10, -22 / 20), 0),
      s22: complex(0, 0),
    })
  );

  return {
    presets: [
      {
        id: measuredAsym.id,
        label: measuredAsym.name,
        role: 'measured',
        description: measuredAsym.description,
        dataset: measuredAsym,
      },
      {
        id: leftLine.id,
        label: leftLine.name,
        role: 'left-fixture',
        description: leftLine.description,
        dataset: leftLine,
      },
      {
        id: rightLine.id,
        label: rightLine.name,
        role: 'right-fixture',
        description: rightLine.description,
        dataset: rightLine,
      },
      {
        id: identityThru.id,
        label: identityThru.name,
        role: 'left-fixture',
        description: identityThru.description,
        dataset: identityThru,
      },
      {
        id: highLossFixture.id,
        label: highLossFixture.name,
        role: 'left-fixture',
        description: highLossFixture.description,
        dataset: highLossFixture,
      },
      {
        id: dutAmp.id,
        label: dutAmp.name,
        role: 'dut-reference',
        description: dutAmp.description,
        dataset: dutAmp,
      },
      {
        id: sym2xThru.id,
        label: sym2xThru.name,
        role: 'thru-2x',
        description: sym2xThru.description,
        dataset: sym2xThru,
      },
    ],
    defaultMeasuredId: measuredAsym.id,
    defaultLeftFixtureId: leftLine.id,
    defaultRightFixtureId: rightLine.id,
    defaultKnownDutId: dutAmp.id,
    defaultThru2xId: sym2xThru.id,
  };
}
