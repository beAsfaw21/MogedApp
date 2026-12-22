import type {
  ComparisonEvaluation,
  NumericalToleranceSpec,
} from '../../../types/virtualLabVerification';

/**
 * Self-contained reference complex arithmetic and mixed absolute-relative
 * numerical comparison helpers.
 *
 * CRITICAL: Zero imports from production RF modules so reference derivations
 * remain strictly independent and immune to circular validation.
 */

export interface RefComplex {
  readonly re: number;
  readonly im: number;
}

export const refC = (re: number, im = 0): RefComplex => ({ re, im });

export const refAdd = (a: RefComplex, b: RefComplex): RefComplex => ({
  re: a.re + b.re,
  im: a.im + b.im,
});

export const refSub = (a: RefComplex, b: RefComplex): RefComplex => ({
  re: a.re - b.re,
  im: a.im - b.im,
});

export const refMul = (a: RefComplex, b: RefComplex): RefComplex => ({
  re: a.re * b.re - a.im * b.im,
  im: a.re * b.im + a.im * b.re,
});

export const refConj = (a: RefComplex): RefComplex => ({ re: a.re, im: -a.im });

export const refMagSq = (a: RefComplex): number => a.re * a.re + a.im * a.im;

export const refMag = (a: RefComplex): number => Math.hypot(a.re, a.im);

export const refDiv = (a: RefComplex, b: RefComplex): RefComplex => {
  const denom = b.re * b.re + b.im * b.im;
  if (denom === 0) return { re: NaN, im: NaN };
  return {
    re: (a.re * b.re + a.im * b.im) / denom,
    im: (a.im * b.re - a.re * b.im) / denom,
  };
};

export const refCosh = (z: RefComplex): RefComplex => ({
  re: Math.cosh(z.re) * Math.cos(z.im),
  im: Math.sinh(z.re) * Math.sin(z.im),
});

export const refSinh = (z: RefComplex): RefComplex => ({
  re: Math.sinh(z.re) * Math.cos(z.im),
  im: Math.cosh(z.re) * Math.sin(z.im),
});

export const refTanh = (z: RefComplex): RefComplex => refDiv(refSinh(z), refCosh(z));

/**
 * Mixed absolute-relative numerical comparison:
 *   |actual - expected| <= eps_abs + eps_rel * |expected|
 *
 * Explicitly handles zero, tiny, huge, infinite, and NaN/missing values.
 */
export function compareScalar(
  actual: number | null | undefined,
  expected: number | null | undefined,
  tol: NumericalToleranceSpec
): ComparisonEvaluation {
  if (expected === null || expected === undefined || Number.isNaN(expected)) {
    return {
      passed: false,
      status: 'unavailable',
      actual: actual ?? null,
      expected: expected ?? null,
      absError: null,
      relError: null,
      allowedError: null,
      message: 'Reference expected value is unavailable or NaN.',
    };
  }
  if (actual === null || actual === undefined || Number.isNaN(actual)) {
    return {
      passed: false,
      status: 'unavailable',
      actual: actual ?? null,
      expected,
      absError: null,
      relError: null,
      allowedError: null,
      message: 'Actual production value is unavailable or NaN.',
    };
  }

  // Exact matching signed infinities pass; mismatched infinities fail
  if (!Number.isFinite(expected) || !Number.isFinite(actual)) {
    const match = actual === expected;
    return {
      passed: match,
      status: match ? 'pass' : 'fail',
      actual,
      expected,
      absError: match ? 0 : Infinity,
      relError: match ? 0 : Infinity,
      allowedError: null,
      message: match
        ? 'Both actual and expected share the same infinite limit.'
        : `Infinity mismatch: actual=${String(actual)}, expected=${String(expected)}.`,
    };
  }

  const absError = Math.abs(actual - expected);
  const allowedError = tol.abs + tol.rel * Math.abs(expected);
  const relError = Math.abs(expected) > 0 ? absError / Math.abs(expected) : null;
  const passed = absError <= allowedError;

  return {
    passed,
    status: passed ? 'pass' : 'fail',
    actual,
    expected,
    absError,
    relError,
    allowedError,
    message: passed
      ? `Within tolerance (${absError.toExponential(2)} <= ${allowedError.toExponential(2)}).`
      : `Exceeded tolerance (${absError.toExponential(2)} > ${allowedError.toExponential(2)}).`,
  };
}
