import {
  MAX_RF_SWEEP_POINTS,
  MIN_RF_SWEEP_POINTS,
  type ComplexImpedance,
  type ComplexMatchingResult,
  type ComplexNumber,
  type ComplexPowerTransferAnalysis,
  type FrequencySweepConfig,
  type FrequencySweepPoint,
  type FrequencySweepResult,
  type RfAnalysisReportData,
  type RfElementConfig,
  type RfEvaluationResult,
  type RfNetworkConfig,
  type RfPresetDefinition,
  type SmithCircleGeometry,
} from '../../types/virtualLabComplexImpedance';

const TWO_PI = 2 * Math.PI;
const ZERO_TOL = 1e-12;
const MATCH_TOL = 1e-6;

// ── Pure Complex Arithmetic (no implicit coercion) ───────────────────

export function complex(re: number, im: number = 0): ComplexNumber {
  return { re: re === 0 ? 0 : re, im: im === 0 ? 0 : im };
}

export function isComplexFinite(z: ComplexNumber | null | undefined): z is ComplexNumber {
  return (
    z !== null &&
    z !== undefined &&
    typeof z.re === 'number' &&
    typeof z.im === 'number' &&
    Number.isFinite(z.re) &&
    Number.isFinite(z.im)
  );
}

/** Converts an existing real resistance (Ω) into a complex impedance R + j0 Ω. */
export function fromRealImpedanceOhm(resistanceOhm: number): ComplexNumber | null {
  if (!Number.isFinite(resistanceOhm) || resistanceOhm <= 0) return null;
  return complex(resistanceOhm, 0);
}

export function complexAdd(a: ComplexNumber, b: ComplexNumber): ComplexNumber {
  return complex(a.re + b.re, a.im + b.im);
}

export function complexSub(a: ComplexNumber, b: ComplexNumber): ComplexNumber {
  return complex(a.re - b.re, a.im - b.im);
}

export function complexMul(a: ComplexNumber, b: ComplexNumber): ComplexNumber {
  return complex(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
}

/**
 * Returns `a / b`, or `null` when the denominator magnitude squared is zero
 * (explicit singularity handling instead of silently producing NaN/Infinity).
 */
export function complexDiv(a: ComplexNumber, b: ComplexNumber): ComplexNumber | null {
  const denom = b.re * b.re + b.im * b.im;
  if (!Number.isFinite(denom) || denom <= 1e-30) return null;
  return complex((a.re * b.re + a.im * b.im) / denom, (a.im * b.re - a.re * b.im) / denom);
}

export function complexConj(a: ComplexNumber): ComplexNumber {
  return complex(a.re, -a.im);
}

export function complexMag(a: ComplexNumber): number {
  return Math.hypot(a.re, a.im);
}

export function complexPhaseRad(a: ComplexNumber): number {
  return Math.atan2(a.im, a.re);
}

export function complexPhaseDeg(a: ComplexNumber): number {
  return (Math.atan2(a.im, a.re) * 180) / Math.PI;
}

export function complexFromPolar(magnitude: number, phaseRad: number): ComplexNumber {
  return complex(magnitude * Math.cos(phaseRad), magnitude * Math.sin(phaseRad));
}

export function toComplexImpedance(z: ComplexNumber, frequencyHz: number): ComplexImpedance {
  const magnitudeOhm = complexMag(z);
  const phaseRad = complexPhaseRad(z);
  return {
    re: z.re === 0 ? 0 : z.re,
    im: z.im === 0 ? 0 : z.im,
    frequencyHz,
    magnitudeOhm,
    phaseRad,
    phaseDeg: (phaseRad * 180) / Math.PI,
  };
}

// ── Formatting Helpers ───────────────────────────────────────────────

export function formatComplex(z: ComplexNumber, decimals = 2): string {
  if (!isComplexFinite(z)) return '—';
  const re = Math.abs(z.re) < 1e-10 ? 0 : z.re;
  const im = Math.abs(z.im) < 1e-10 ? 0 : z.im;
  const sign = im >= 0 ? '+' : '−';
  return `${re.toFixed(decimals)} ${sign} j${Math.abs(im).toFixed(decimals)}`;
}

export function formatComplexOhm(z: ComplexNumber, decimals = 2): string {
  return `${formatComplex(z, decimals)} Ω`;
}

export function formatFrequencyHz(hz: number): string {
  if (!Number.isFinite(hz)) return '—';
  if (hz >= 1e9) return `${(hz / 1e9).toFixed(hz % 1e9 === 0 ? 0 : 2)} GHz`;
  if (hz >= 1e6) return `${(hz / 1e6).toFixed(hz % 1e6 === 0 ? 0 : 2)} MHz`;
  if (hz >= 1e3) return `${(hz / 1e3).toFixed(hz % 1e3 === 0 ? 0 : 2)} kHz`;
  return `${hz.toFixed(hz >= 100 ? 0 : 1)} Hz`;
}

// ── Frequency-Dependent RLC Component Models ─────────────────────────

/**
 * Ideal resistor impedance: Z_R = R + j0 Ω (frequency-independent).
 */
export function evaluateResistorImpedance(
  resistanceOhm: number,
  frequencyHz: number
): RfEvaluationResult<ComplexImpedance> {
  if (!Number.isFinite(resistanceOhm) || resistanceOhm <= 0) {
    return {
      ok: false,
      error: 'Resistor value R must be a finite number strictly greater than 0 Ω.',
      warnings: [],
    };
  }
  if (!Number.isFinite(frequencyHz) || frequencyHz < 0) {
    return {
      ok: false,
      error: 'Frequency must be a finite non-negative number (Hz).',
      warnings: [],
    };
  }
  return {
    ok: true,
    value: toComplexImpedance(complex(resistanceOhm, 0), frequencyHz),
    warnings: [],
  };
}

/**
 * Inductor impedance: Z_L = R_s + j 2π f L.
 * Explicit series resistance R_s is only included when configured (default 0).
 */
export function evaluateInductorImpedance(
  inductanceH: number,
  frequencyHz: number,
  seriesResistanceOhm?: number | null
): RfEvaluationResult<ComplexImpedance> {
  if (!Number.isFinite(inductanceH) || inductanceH <= 0) {
    return {
      ok: false,
      error: 'Inductance L must be a finite number strictly greater than 0 H.',
      warnings: [],
    };
  }
  if (!Number.isFinite(frequencyHz) || frequencyHz < 0) {
    return {
      ok: false,
      error: 'Frequency must be a finite non-negative number (Hz).',
      warnings: [],
    };
  }
  let rs = 0;
  if (seriesResistanceOhm !== undefined && seriesResistanceOhm !== null) {
    if (!Number.isFinite(seriesResistanceOhm) || seriesResistanceOhm < 0) {
      return {
        ok: false,
        error: 'Inductor series resistance (ESR) must be a finite number ≥ 0 Ω.',
        warnings: [],
      };
    }
    rs = seriesResistanceOhm;
  }

  const xl = TWO_PI * frequencyHz * inductanceH;
  const warnings: string[] = [];
  if (frequencyHz === 0) {
    warnings.push('At DC (f = 0 Hz), an ideal inductor acts as a short circuit (X_L = 0 Ω).');
  }
  return {
    ok: true,
    value: toComplexImpedance(complex(rs, xl), frequencyHz),
    warnings,
  };
}

/**
 * Capacitor impedance: Z_C = R_s + 1 / (j 2π f C) = R_s − j / (2π f C).
 * Explicit series resistance (ESR) is only included when configured (default 0).
 * Rejects f <= 0 Hz to prevent division by zero at DC.
 */
export function evaluateCapacitorImpedance(
  capacitanceF: number,
  frequencyHz: number,
  seriesResistanceOhm?: number | null
): RfEvaluationResult<ComplexImpedance> {
  if (!Number.isFinite(capacitanceF) || capacitanceF <= 0) {
    return {
      ok: false,
      error: 'Capacitance C must be a finite number strictly greater than 0 F.',
      warnings: [],
    };
  }
  if (!Number.isFinite(frequencyHz) || frequencyHz <= 0) {
    return {
      ok: false,
      error:
        frequencyHz === 0
          ? 'Capacitor impedance is singular (open circuit, |Z_C| → ∞) at DC (f = 0 Hz).'
          : 'Frequency must be strictly greater than 0 Hz for capacitor evaluation.',
      warnings: [],
    };
  }
  let rs = 0;
  if (seriesResistanceOhm !== undefined && seriesResistanceOhm !== null) {
    if (!Number.isFinite(seriesResistanceOhm) || seriesResistanceOhm < 0) {
      return {
        ok: false,
        error: 'Capacitor series resistance (ESR) must be a finite number ≥ 0 Ω.',
        warnings: [],
      };
    }
    rs = seriesResistanceOhm;
  }

  const denom = TWO_PI * frequencyHz * capacitanceF;
  if (!Number.isFinite(denom) || denom <= 1e-30) {
    return {
      ok: false,
      error: '2πfC underflows near zero; capacitor impedance cannot be evaluated safely.',
      warnings: [],
    };
  }
  const xc = -1 / denom;
  return {
    ok: true,
    value: toComplexImpedance(complex(rs, xc), frequencyHz),
    warnings: [],
  };
}

export function evaluateRfElementImpedance(
  element: RfElementConfig,
  frequencyHz: number
): RfEvaluationResult<ComplexImpedance> {
  switch (element.kind) {
    case 'resistor':
      return evaluateResistorImpedance(element.resistanceOhm ?? Number.NaN, frequencyHz);
    case 'inductor':
      return evaluateInductorImpedance(
        element.inductanceH ?? Number.NaN,
        frequencyHz,
        element.resistanceOhm
      );
    case 'capacitor':
      return evaluateCapacitorImpedance(
        element.capacitanceF ?? Number.NaN,
        frequencyHz,
        element.resistanceOhm
      );
    default:
      return {
        ok: false,
        error: `Unsupported RF element kind: "${String((element as { kind?: unknown }).kind)}".`,
        warnings: [],
      };
  }
}

// ── Series & Parallel Impedance Networks ─────────────────────────────

export function combineSeriesImpedances(
  impedances: readonly ComplexNumber[]
): RfEvaluationResult<ComplexNumber> {
  if (impedances.length === 0) {
    return {
      ok: false,
      error: 'At least one impedance is required for a series network.',
      warnings: [],
    };
  }
  let acc = complex(0, 0);
  for (const z of impedances) {
    if (!isComplexFinite(z)) {
      return { ok: false, error: 'Series network contains a non-finite impedance.', warnings: [] };
    }
    acc = complexAdd(acc, z);
  }
  return { ok: true, value: acc, warnings: [] };
}

/**
 * Computes exact parallel equivalent impedance by folding:
 *   Z_eq = (Z_1 · Z_2) / (Z_1 + Z_2)
 * Handles zero-impedance short circuits and resonance cancellation (Z1 + Z2 = 0).
 */
export function combineParallelImpedances(
  impedances: readonly ComplexNumber[]
): RfEvaluationResult<ComplexNumber> {
  if (impedances.length === 0) {
    return {
      ok: false,
      error: 'At least one impedance is required for a parallel network.',
      warnings: [],
    };
  }
  for (const z of impedances) {
    if (!isComplexFinite(z)) {
      return { ok: false, error: 'Parallel network contains a non-finite impedance.', warnings: [] };
    }
  }
  if (impedances.length === 1) {
    return { ok: true, value: impedances[0], warnings: [] };
  }

  let acc = impedances[0];
  const warnings: string[] = [];

  for (let i = 1; i < impedances.length; i += 1) {
    const next = impedances[i];
    const accMag = complexMag(acc);
    const nextMag = complexMag(next);

    // If either branch is an exact short (0 Ω), check for parallel anti-short
    if (accMag <= ZERO_TOL && nextMag <= ZERO_TOL) {
      acc = complex(0, 0);
      continue;
    }
    if (accMag <= ZERO_TOL || nextMag <= ZERO_TOL) {
      acc = complex(0, 0);
      warnings.push('Zero-impedance branch shorts the parallel network (Z_eq = 0 Ω).');
      continue;
    }

    const sum = complexAdd(acc, next);
    if (complexMag(sum) <= ZERO_TOL) {
      return {
        ok: false,
        error:
          'Parallel network singularity: Z_1 + Z_2 = 0 (ideal parallel resonance yields |Z_eq| → ∞).',
        warnings,
      };
    }

    const eq = complexDiv(complexMul(acc, next), sum);
    if (!eq || !isComplexFinite(eq)) {
      return {
        ok: false,
        error: 'Parallel equivalent impedance overflowed or hit a numerical singularity.',
        warnings,
      };
    }
    acc = eq;
  }

  return { ok: true, value: acc, warnings };
}

export function evaluateRfNetwork(
  network: RfNetworkConfig,
  frequencyHz: number
): RfEvaluationResult<ComplexImpedance> {
  if (!network.elements || network.elements.length === 0) {
    return {
      ok: false,
      error: 'Configure at least one RLC element for the RF network.',
      warnings: [],
    };
  }
  if (network.topology === 'single' && network.elements.length !== 1) {
    return {
      ok: false,
      error: 'Single-element topology requires exactly 1 RLC element.',
      warnings: [],
    };
  }
  if (
    (network.topology === 'series' || network.topology === 'parallel') &&
    network.elements.length < 2
  ) {
    return {
      ok: false,
      error: `A ${network.topology} network requires at least 2 RLC elements.`,
      warnings: [],
    };
  }

  const branchImpedances: ComplexNumber[] = [];
  const warnings: string[] = [];
  for (const el of network.elements) {
    const res = evaluateRfElementImpedance(el, frequencyHz);
    if (!res.ok || !res.value) {
      return { ok: false, error: `${el.label}: ${res.error ?? 'Invalid element.'}`, warnings };
    }
    branchImpedances.push(complex(res.value.re, res.value.im));
    warnings.push(...res.warnings);
  }

  if (network.topology === 'single') {
    return { ok: true, value: toComplexImpedance(branchImpedances[0], frequencyHz), warnings };
  }
  const combined =
    network.topology === 'series'
      ? combineSeriesImpedances(branchImpedances)
      : combineParallelImpedances(branchImpedances);
  if (!combined.ok || !combined.value) {
    return {
      ok: false,
      error: combined.error ?? 'Failed to combine network impedances.',
      warnings: [...warnings, ...combined.warnings],
    };
  }
  return {
    ok: true,
    value: toComplexImpedance(combined.value, frequencyHz),
    warnings: [...warnings, ...combined.warnings],
  };
}

// ── Reflection Coefficient, Matching & Power Analysis ────────────────

function computePowerTransfer(
  openCircuitSourceVrms: number,
  sourceImpedance: ComplexNumber,
  loadImpedance: ComplexNumber
): ComplexPowerTransferAnalysis | null {
  if (!Number.isFinite(openCircuitSourceVrms) || openCircuitSourceVrms < 0) return null;
  if (!isComplexFinite(sourceImpedance) || !isComplexFinite(loadImpedance)) return null;

  const totalZ = complexAdd(sourceImpedance, loadImpedance);
  const current = complexDiv(complex(openCircuitSourceVrms, 0), totalZ);
  if (!current) return null;

  const iMag = complexMag(current);
  const deliveredPowerW = iMag * iMag * loadImpedance.re;

  let availablePowerW: number | null = null;
  let powerTransferEfficiency: number | null = null;
  let transducerMismatchLossDb: number | null = null;
  if (sourceImpedance.re > ZERO_TOL) {
    availablePowerW = (openCircuitSourceVrms * openCircuitSourceVrms) / (4 * sourceImpedance.re);
    if (availablePowerW > 1e-18 && loadImpedance.re >= 0) {
      powerTransferEfficiency = deliveredPowerW / availablePowerW;
      transducerMismatchLossDb =
        powerTransferEfficiency <= 1e-15
          ? Number.POSITIVE_INFINITY
          : Math.max(0, -10 * Math.log10(powerTransferEfficiency));
    }
  }

  const conjSource = complexConj(sourceImpedance);
  const sMag = complexMag(sourceImpedance);
  const isConjugateMatched =
    sMag > ZERO_TOL && complexMag(complexSub(loadImpedance, conjSource)) / sMag < 1e-3;

  return {
    sourceImpedance,
    loadImpedance,
    openCircuitSourceVrms,
    loadCurrentPhasor: current,
    loadCurrentMagnitudeA: iMag,
    deliveredPowerW,
    availablePowerW,
    powerTransferEfficiency,
    transducerMismatchLossDb,
    isConjugateMatched,
    note: 'Analytical complex Thevenin power transfer: P_L = |V_S / (Z_S + Z_L)|² · Re(Z_L) vs. available power P_av = V_S² / (4 Re(Z_S)). Distinct from voltage gain.',
  };
}

/**
 * Computes complex reflection coefficient and matching metrics for load Z_L
 * referenced to Z_0:
 *   Γ = (Z_L − Z_0) / (Z_L + Z_0)
 *
 * Scientific honesty:
 * - Standard VSWR, |Γ|² reflected power fraction, and mismatch loss
 *   −10 log10(1 − |Γ|²) are strictly reported only for a positive real Z_0
 *   and passive load (Re(Z_L) >= 0).
 */
export function computeComplexMatching(
  loadImpedance: ComplexNumber,
  referenceImpedance: ComplexNumber,
  options?: {
    sourceImpedance?: ComplexNumber | null;
    openCircuitSourceVrms?: number | null;
  }
): RfEvaluationResult<ComplexMatchingResult> {
  if (!isComplexFinite(loadImpedance)) {
    return { ok: false, error: 'Load impedance Z_L must have finite real and imaginary parts.', warnings: [] };
  }
  if (!isComplexFinite(referenceImpedance)) {
    return { ok: false, error: 'Reference impedance Z_0 must have finite real and imaginary parts.', warnings: [] };
  }
  if (complexMag(referenceImpedance) <= ZERO_TOL) {
    return { ok: false, error: 'Reference impedance Z_0 cannot be zero.', warnings: [] };
  }

  const normalizedImpedance = complexDiv(loadImpedance, referenceImpedance);
  if (!normalizedImpedance) {
    return { ok: false, error: 'Failed to normalize Z_L / Z_0 (division by zero).', warnings: [] };
  }

  const denom = complexAdd(loadImpedance, referenceImpedance);
  const reflectionCoefficient = complexDiv(complexSub(loadImpedance, referenceImpedance), denom);
  if (!reflectionCoefficient) {
    return {
      ok: false,
      error: 'Reflection coefficient singularity: Z_L + Z_0 = 0.',
      warnings: [],
    };
  }

  const reflectionMagnitude = complexMag(reflectionCoefficient);
  const reflectionPhaseRad = complexPhaseRad(reflectionCoefficient);
  const reflectionPhaseDeg = (reflectionPhaseRad * 180) / Math.PI;
  const isRealReference = Math.abs(referenceImpedance.im) <= ZERO_TOL && referenceImpedance.re > 0;
  const isPassiveLoad = loadImpedance.re >= -ZERO_TOL;
  const isMatched = reflectionMagnitude < MATCH_TOL;

  const warnings: string[] = [];
  const assumptions: string[] = [
    'Steady-state sinusoidal frequency-domain analytical model Z(ω) = R + jX.',
    'Does not alter the Virtual Lab time-domain numerical waveform solver or Friis cascaded noise-figure calculation.',
  ];

  let returnLossDb: number | null = null;
  let vswr: number | null = null;
  let reflectedPowerFraction: number | null = null;
  let mismatchLossDb: number | null = null;

  if (!isRealReference) {
    warnings.push(
      'Complex reference impedance Z_0 selected: Γ = (Z_L − Z_0)/(Z_L + Z_0) is exact, while P_ref/P_inc = |Γ|², VSWR, and mismatch loss apply strictly to positive real Z_0.'
    );
  }
  if (!isPassiveLoad) {
    warnings.push(
      'Load has negative real part (Re(Z_L) < 0, non-passive): |Γ| may exceed 1, so passive VSWR, reflected power fraction, and mismatch loss are omitted.'
    );
  }

  if (reflectionMagnitude <= 1 + 1e-9) {
    const clampedGamma = Math.min(1, reflectionMagnitude);
    returnLossDb = isMatched ? Number.POSITIVE_INFINITY : -20 * Math.log10(clampedGamma);

    if (isRealReference && isPassiveLoad) {
      reflectedPowerFraction = clampedGamma * clampedGamma;
      const transmittedFraction = Math.max(0, 1 - reflectedPowerFraction);
      mismatchLossDb = isMatched
        ? 0
        : transmittedFraction <= 1e-15
        ? Number.POSITIVE_INFINITY
        : -10 * Math.log10(transmittedFraction);
      vswr =
        clampedGamma >= 1 - 1e-12
          ? Number.POSITIVE_INFINITY
          : (1 + clampedGamma) / (1 - clampedGamma);
      assumptions.push(
        `Passive load with real reference Z_0 = ${referenceImpedance.re} Ω: P_ref / P_inc = |Γ|² and ML = −10 log₁₀(1 − |Γ|²).`
      );
    }
  } else {
    warnings.push('|Γ| > 1 indicates active/non-passive reflection.');
  }

  const powerAnalysis =
    options?.sourceImpedance &&
    options?.openCircuitSourceVrms !== undefined &&
    options?.openCircuitSourceVrms !== null
      ? computePowerTransfer(
          options.openCircuitSourceVrms,
          options.sourceImpedance,
          loadImpedance
        )
      : null;

  return {
    ok: true,
    value: {
      loadImpedance,
      referenceImpedance,
      isRealReference,
      isPassiveLoad,
      normalizedImpedance,
      reflectionCoefficient,
      reflectionMagnitude,
      reflectionPhaseRad,
      reflectionPhaseDeg,
      returnLossDb,
      vswr,
      reflectedPowerFraction,
      mismatchLossDb,
      powerAnalysis,
      isMatched,
      assumptions,
      warnings,
    },
    warnings,
  };
}

// ── Frequency Sweep Generation & Evaluation ──────────────────────────

export function generateFrequencyGrid(
  config: FrequencySweepConfig
): RfEvaluationResult<number[]> {
  if (!Number.isFinite(config.startHz) || !Number.isFinite(config.stopHz)) {
    return { ok: false, error: 'Start and stop frequencies must be finite numbers.', warnings: [] };
  }
  if (config.startHz <= 0 || config.stopHz <= 0) {
    return {
      ok: false,
      error: 'Start and stop frequencies must be strictly greater than 0 Hz.',
      warnings: [],
    };
  }
  if (config.stopHz <= config.startHz) {
    return {
      ok: false,
      error: 'Stop frequency must be strictly greater than start frequency.',
      warnings: [],
    };
  }
  const n = Math.floor(config.points);
  if (!Number.isFinite(n) || n < MIN_RF_SWEEP_POINTS || n > MAX_RF_SWEEP_POINTS) {
    return {
      ok: false,
      error: `Sweep point count must be between ${MIN_RF_SWEEP_POINTS} and ${MAX_RF_SWEEP_POINTS}.`,
      warnings: [],
    };
  }

  const freqs: number[] = [];
  if (config.spacing === 'logarithmic') {
    const logStart = Math.log10(config.startHz);
    const logStop = Math.log10(config.stopHz);
    const step = (logStop - logStart) / (n - 1);
    for (let i = 0; i < n; i += 1) {
      freqs.push(i === n - 1 ? config.stopHz : 10 ** (logStart + i * step));
    }
  } else {
    const step = (config.stopHz - config.startHz) / (n - 1);
    for (let i = 0; i < n; i += 1) {
      freqs.push(i === n - 1 ? config.stopHz : config.startHz + i * step);
    }
  }

  return { ok: true, value: freqs, warnings: [] };
}

export function runFrequencySweep(
  network: RfNetworkConfig,
  sweepConfig: FrequencySweepConfig
): FrequencySweepResult {
  const baseWarnings: string[] = [];
  const baseAssumptions = [
    'Analytical steady-state frequency-domain model Z(ω) = R + jX.',
    'Time-domain numerical waveform simulation and Friis cascaded noise-figure models are NOT modified by this sweep.',
    'RLC elements use ideal lumped equations unless explicit series resistance (ESR) is configured; no hidden parasitics are invented.',
  ];

  const fail = (error: string): FrequencySweepResult => ({
    ok: false,
    error,
    config: sweepConfig,
    referenceImpedance: network.referenceImpedance,
    isRealReference:
      isComplexFinite(network.referenceImpedance) &&
      Math.abs(network.referenceImpedance.im) <= ZERO_TOL &&
      network.referenceImpedance.re > 0,
    topology: network.topology,
    points: [],
    bestMatchPoint: null,
    worstMatchPoint: null,
    assumptions: baseAssumptions,
    warnings: baseWarnings,
  });

  if (!isComplexFinite(network.referenceImpedance) || complexMag(network.referenceImpedance) <= ZERO_TOL) {
    return fail('Reference impedance Z_0 must be finite and non-zero.');
  }

  const gridRes = generateFrequencyGrid(sweepConfig);
  if (!gridRes.ok || !gridRes.value) {
    return fail(gridRes.error ?? 'Invalid frequency sweep configuration.');
  }

  const points: FrequencySweepPoint[] = [];
  const uniqueWarnings = new Set<string>();
  let skippedCount = 0;

  for (const fHz of gridRes.value) {
    const netRes = evaluateRfNetwork(network, fHz);
    if (!netRes.ok || !netRes.value) {
      skippedCount += 1;
      uniqueWarnings.add(netRes.error ?? `Singularity encountered at ${formatFrequencyHz(fHz)}.`);
      continue;
    }

    const matchRes = computeComplexMatching(
      complex(netRes.value.re, netRes.value.im),
      network.referenceImpedance
    );
    if (!matchRes.ok || !matchRes.value) {
      skippedCount += 1;
      uniqueWarnings.add(matchRes.error ?? `Matching singularity at ${formatFrequencyHz(fHz)}.`);
      continue;
    }

    const m = matchRes.value;
    const ptWarnings = [...netRes.warnings, ...m.warnings];
    ptWarnings.forEach((w) => uniqueWarnings.add(w));

    points.push({
      frequencyHz: fHz,
      loadImpedance: netRes.value,
      normalizedImpedance: m.normalizedImpedance,
      reflectionCoefficient: m.reflectionCoefficient,
      reflectionMagnitude: m.reflectionMagnitude,
      reflectionPhaseDeg: m.reflectionPhaseDeg,
      returnLossDb: m.returnLossDb,
      vswr: m.vswr,
      reflectedPowerFraction: m.reflectedPowerFraction,
      mismatchLossDb: m.mismatchLossDb,
      smithX: m.reflectionCoefficient.re,
      smithY: m.reflectionCoefficient.im,
      isPassiveLoad: m.isPassiveLoad,
      warnings: ptWarnings,
    });
  }

  if (points.length === 0) {
    return fail(
      [...uniqueWarnings][0] ?? 'No valid frequency points could be evaluated.'
    );
  }
  if (skippedCount > 0) {
    uniqueWarnings.add(
      `Skipped ${skippedCount} singular frequency point${skippedCount === 1 ? '' : 's'} during sweep.`
    );
  }

  let bestMatchPoint = points[0];
  let worstMatchPoint = points[0];
  for (const pt of points) {
    if (pt.reflectionMagnitude < bestMatchPoint.reflectionMagnitude) bestMatchPoint = pt;
    if (pt.reflectionMagnitude > worstMatchPoint.reflectionMagnitude) worstMatchPoint = pt;
  }

  const isRealReference =
    Math.abs(network.referenceImpedance.im) <= ZERO_TOL && network.referenceImpedance.re > 0;
  if (isRealReference) {
    baseAssumptions.push(
      `Real positive reference Z_0 = ${network.referenceImpedance.re} Ω: reflected power fraction |Γ|², VSWR, and mismatch loss follow standard passive transmission-line equations.`
    );
  }

  return {
    ok: true,
    config: sweepConfig,
    referenceImpedance: network.referenceImpedance,
    isRealReference,
    topology: network.topology,
    points,
    bestMatchPoint,
    worstMatchPoint,
    assumptions: baseAssumptions,
    warnings: [...uniqueWarnings],
  };
}

// ── Exact Smith Chart Coordinate Transformations ─────────────────────

/**
 * Exact bilinear conformal mapping from load impedance to Smith chart Γ-plane:
 *   z = Z_L / Z_0
 *   Γ = (z − 1) / (z + 1)
 */
export function impedanceToSmithCoord(
  loadImpedance: ComplexNumber,
  referenceImpedance: ComplexNumber
): { x: number; y: number; normalized: ComplexNumber; gamma: ComplexNumber } | null {
  const z = complexDiv(loadImpedance, referenceImpedance);
  if (!z) return null;
  const gamma = complexDiv(complexSub(z, complex(1, 0)), complexAdd(z, complex(1, 0)));
  if (!gamma) return null;
  return { x: gamma.re, y: gamma.im, normalized: z, gamma };
}

/**
 * Inverse mapping from Smith chart Γ-plane coordinate back to normalized impedance:
 *   z = (1 + Γ) / (1 − Γ)
 */
export function smithCoordToNormalizedImpedance(u: number, v: number): ComplexNumber | null {
  const gamma = complex(u, v);
  return complexDiv(complexAdd(complex(1, 0), gamma), complexSub(complex(1, 0), gamma));
}

/** Exact constant normalized resistance circle: center (r / (1 + r), 0), radius 1 / (1 + r). */
export function getResistanceCircle(r: number): SmithCircleGeometry | null {
  if (!Number.isFinite(r) || r < 0) return null;
  return {
    value: r,
    centerX: r / (1 + r),
    centerY: 0,
    radius: 1 / (1 + r),
  };
}

/** Exact constant normalized reactance circle (arc clipped to |Γ| <= 1): center (1, 1/x), radius 1/|x|. */
export function getReactanceArc(x: number): SmithCircleGeometry | null {
  if (!Number.isFinite(x) || Math.abs(x) <= ZERO_TOL) return null;
  return {
    value: x,
    centerX: 1,
    centerY: 1 / x,
    radius: 1 / Math.abs(x),
  };
}

// ── Educational Presets ──────────────────────────────────────────────

export const RF_ANALYSIS_PRESETS: readonly RfPresetDefinition[] = [
  {
    id: 'series-rlc-10mhz',
    label: 'Series RLC (10 MHz Resonance)',
    description: '50 Ω resistor + 796 nH inductor + 318 pF capacitor crossing exact match at 10 MHz.',
    network: {
      topology: 'series',
      referenceImpedance: complex(50, 0),
      sourceImpedance: complex(50, 0),
      openCircuitSourceVrms: 1,
      elements: [
        { id: 'r1', label: 'R1', kind: 'resistor', resistanceOhm: 50 },
        { id: 'l1', label: 'L1', kind: 'inductor', inductanceH: 796e-9 },
        { id: 'c1', label: 'C1', kind: 'capacitor', capacitanceF: 318e-12 },
      ],
    },
    sweep: { startHz: 1e6, stopHz: 50e6, points: 101, spacing: 'logarithmic' },
  },
  {
    id: 'parallel-rlc-tank',
    label: 'Parallel RLC Tank (10 MHz)',
    description: '50 Ω termination in parallel with a resonant LC tank around 10 MHz.',
    network: {
      topology: 'parallel',
      referenceImpedance: complex(50, 0),
      sourceImpedance: complex(50, 0),
      openCircuitSourceVrms: 1,
      elements: [
        { id: 'r1', label: 'R1', kind: 'resistor', resistanceOhm: 50 },
        { id: 'l1', label: 'L1', kind: 'inductor', inductanceH: 500e-9 },
        { id: 'c1', label: 'C1', kind: 'capacitor', capacitanceF: 506.6e-12 },
      ],
    },
    sweep: { startHz: 2e6, stopHz: 40e6, points: 101, spacing: 'logarithmic' },
  },
  {
    id: 'inductive-load',
    label: 'Series RL (Inductive Arc)',
    description: '50 Ω + j2πfL tracing the upper inductive half of the Smith chart.',
    network: {
      topology: 'series',
      referenceImpedance: complex(50, 0),
      sourceImpedance: complex(50, 0),
      openCircuitSourceVrms: 1,
      elements: [
        { id: 'r1', label: 'R1', kind: 'resistor', resistanceOhm: 50 },
        { id: 'l1', label: 'L1', kind: 'inductor', inductanceH: 1e-6 },
      ],
    },
    sweep: { startHz: 1e6, stopHz: 30e6, points: 61, spacing: 'linear' },
  },
  {
    id: 'capacitive-load',
    label: 'Series RC (Capacitive Arc)',
    description: '50 Ω − j/(2πfC) tracing the lower capacitive half of the Smith chart.',
    network: {
      topology: 'series',
      referenceImpedance: complex(50, 0),
      sourceImpedance: complex(50, 0),
      openCircuitSourceVrms: 1,
      elements: [
        { id: 'r1', label: 'R1', kind: 'resistor', resistanceOhm: 50 },
        { id: 'c1', label: 'C1', kind: 'capacitor', capacitanceF: 330e-12 },
      ],
    },
    sweep: { startHz: 1e6, stopHz: 50e6, points: 61, spacing: 'logarithmic' },
  },
  {
    id: 'matched-50',
    label: 'Matched 50 Ω Load',
    description: 'Pure real 50 Ω load sitting at the exact center (Γ = 0, VSWR = 1.0).',
    network: {
      topology: 'single',
      referenceImpedance: complex(50, 0),
      sourceImpedance: complex(50, 0),
      openCircuitSourceVrms: 1,
      elements: [{ id: 'r1', label: 'R_load', kind: 'resistor', resistanceOhm: 50 }],
    },
    sweep: { startHz: 1e6, stopHz: 100e6, points: 21, spacing: 'logarithmic' },
  },
  {
    id: 'mismatch-75-in-50',
    label: '75 Ω Load in 50 Ω System',
    description: 'Classic real mismatch (Γ = +0.20, VSWR = 1.50, RL = 13.98 dB).',
    network: {
      topology: 'single',
      referenceImpedance: complex(50, 0),
      sourceImpedance: complex(50, 0),
      openCircuitSourceVrms: 1,
      elements: [{ id: 'r1', label: 'R_load', kind: 'resistor', resistanceOhm: 75 }],
    },
    sweep: { startHz: 1e6, stopHz: 100e6, points: 21, spacing: 'logarithmic' },
  },
];

// ── Report Summary Builder ───────────────────────────────────────────

export function describeElementValue(el: RfElementConfig): string {
  const esr =
    el.kind !== 'resistor' && el.resistanceOhm && el.resistanceOhm > 0
      ? ` (ESR=${el.resistanceOhm} Ω)`
      : '';
  if (el.kind === 'resistor') {
    return `${el.label}: R=${el.resistanceOhm ?? '—'} Ω`;
  }
  if (el.kind === 'inductor') {
    const h = el.inductanceH;
    if (!h || !Number.isFinite(h)) return `${el.label}: L=—`;
    const formatted =
      h >= 1e-3 ? `${(h * 1e3).toFixed(2)} mH` : h >= 1e-6 ? `${(h * 1e6).toFixed(2)} µH` : `${(h * 1e9).toFixed(2)} nH`;
    return `${el.label}: L=${formatted}${esr}`;
  }
  const f = el.capacitanceF;
  if (!f || !Number.isFinite(f)) return `${el.label}: C=—`;
  const formatted =
    f >= 1e-6 ? `${(f * 1e6).toFixed(2)} µF` : f >= 1e-9 ? `${(f * 1e9).toFixed(2)} nF` : `${(f * 1e12).toFixed(2)} pF`;
  return `${el.label}: C=${formatted}${esr}`;
}

export function buildRfAnalysisReportData(params: {
  networkLabel: string;
  network: RfNetworkConfig;
  sweepResult: FrequencySweepResult;
  selectedIndex: number;
}): RfAnalysisReportData {
  const { networkLabel, network, sweepResult, selectedIndex } = params;
  const clampedIdx = Math.max(0, Math.min(selectedIndex, sweepResult.points.length - 1));
  const selectedPoint = sweepResult.points[clampedIdx] ?? null;

  let powerAnalysis: ComplexPowerTransferAnalysis | null = null;
  if (
    selectedPoint &&
    network.sourceImpedance &&
    network.openCircuitSourceVrms !== undefined &&
    network.openCircuitSourceVrms !== null
  ) {
    const m = computeComplexMatching(
      complex(selectedPoint.loadImpedance.re, selectedPoint.loadImpedance.im),
      network.referenceImpedance,
      {
        sourceImpedance: network.sourceImpedance,
        openCircuitSourceVrms: network.openCircuitSourceVrms,
      }
    );
    powerAnalysis = m.value?.powerAnalysis ?? null;
  }

  return {
    networkLabel,
    topology: network.topology,
    elementsSummary: network.elements.map(describeElementValue).join('; '),
    referenceImpedance: network.referenceImpedance,
    isRealReference: sweepResult.isRealReference,
    sweepConfig: sweepResult.config,
    selectedPoint,
    bestMatchPoint: sweepResult.bestMatchPoint,
    worstMatchPoint: sweepResult.worstMatchPoint,
    points: sweepResult.points,
    powerAnalysis,
    assumptions: sweepResult.assumptions,
    warnings: sweepResult.warnings,
  };
}
