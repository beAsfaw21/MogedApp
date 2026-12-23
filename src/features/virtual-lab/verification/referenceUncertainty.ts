/**
 * Independent analytical reference calculations for uncertainty propagation,
 * derivatives, covariance quadratic forms, and exact probability moments.
 *
 * CRITICAL: Zero imports from production RF or uncertainty modules.
 */

export function refLinearFn(x: readonly number[]): number {
  return 2 * x[0] - 3 * x[1];
}

export function refLinearGradient(): readonly number[] {
  return [2, -3];
}

export function refCovarianceVariance(
  jacobian: readonly number[],
  stdU: readonly number[],
  corrMatrix: readonly (readonly number[])[]
): number {
  let v = 0;
  for (let i = 0; i < jacobian.length; i += 1) {
    for (let j = 0; j < jacobian.length; j += 1) {
      v += jacobian[i] * (corrMatrix[i][j] * stdU[i] * stdU[j]) * jacobian[j];
    }
  }
  return v;
}

export function refUniformStdDev(halfWidth: number): number {
  return halfWidth / Math.sqrt(3);
}

/**
 * Exact moments of y = x² when x ~ N(μ, σ²):
 *   E[x²] = μ² + σ²
 *   Var[x²] = 4 μ² σ² + 2 σ⁴
 * First-order linear approximation gives:
 *   Var_FO[x²] = (2μ)² σ² = 4 μ² σ²
 * Notice the exact discrepancy is 2 σ⁴ (huge when μ = 0!).
 */
export function refSquareExactStats(mu: number, sigma: number): {
  mean: number;
  varianceExact: number;
  stdExact: number;
  varianceFirstOrder: number;
  stdFirstOrder: number;
} {
  const varianceFirstOrder = 4 * mu * mu * sigma * sigma;
  const varianceExact = varianceFirstOrder + 2 * sigma * sigma * sigma * sigma;
  return {
    mean: mu * mu + sigma * sigma,
    varianceExact,
    stdExact: Math.sqrt(varianceExact),
    varianceFirstOrder,
    stdFirstOrder: Math.sqrt(varianceFirstOrder),
  };
}
