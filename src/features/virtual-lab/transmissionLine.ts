import type {
  ComplexNumber,
  FrequencySweepConfig,
} from '../../types/virtualLabComplexImpedance';
import {
  NP_TO_DB,
  SPEED_OF_LIGHT_M_PER_S,
  type AttenuationUnit,
  type TransmissionLineAnalysisResult,
  type TransmissionLineConfig,
  type TransmissionLinePowerAccounting,
  type TransmissionLinePreset,
  type TransmissionLineReportData,
  type TransmissionLineSweepPoint,
  type TransmissionLineSweepResult,
  type WaveSamplePoint,
} from '../../types/virtualLabTransmissionLine';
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

const TWO_PI = 2 * Math.PI;
const ZERO_TOL = 1e-12;
const MATCH_TOL = 1e-6;
const QUARTER_WAVE_TOL = 1e-4;

// ── Complex Exponential & Hyperbolic Helpers ─────────────────────────

/** Computes e^(a + jb) = e^a (cos b + j sin b). */
export function complexExp(z: ComplexNumber): ComplexNumber {
  const mag = Math.exp(Math.max(-700, Math.min(700, z.re)));
  return complex(mag * Math.cos(z.im), mag * Math.sin(z.im));
}

/**
 * Numerically stable complex hyperbolic tangent:
 *   tanh(z) = (1 − e^(−2z)) / (1 + e^(−2z)) for Re(z) >= 0
 *   tanh(z) = (e^(2z) − 1) / (e^(2z) + 1)   for Re(z) < 0
 * Prevents overflow when attenuation αl is large.
 */
export function complexTanh(z: ComplexNumber): ComplexNumber | null {
  if (!isComplexFinite(z)) return null;
  if (z.re >= 0) {
    if (z.re > 350) return complex(1, 0);
    const e = complexExp(complex(-2 * z.re, -2 * z.im));
    return complexDiv(complexSub(complex(1, 0), e), complexAdd(complex(1, 0), e));
  }
  if (z.re < -350) return complex(-1, 0);
  const e = complexExp(complex(2 * z.re, 2 * z.im));
  return complexDiv(complexSub(e, complex(1, 0)), complexAdd(e, complex(1, 0)));
}

// ── Attenuation & Velocity Unit Conversions ──────────────────────────

export function convertAttenuationToNpPerM(value: number, unit: AttenuationUnit): number {
  switch (unit) {
    case 'np-per-m':
      return value;
    case 'db-per-m':
      return value / NP_TO_DB;
    case 'db-per-100m':
      return value / (100 * NP_TO_DB);
  }
}

export function convertNpPerMToDbPerM(npPerM: number): number {
  return npPerM * NP_TO_DB;
}

export function convertDbPerMToNpPerM(dbPerM: number): number {
  return dbPerM / NP_TO_DB;
}

function resolveVelocity(config: TransmissionLineConfig): {
  ok: boolean;
  phaseVelocityMPerS?: number;
  velocityFactor?: number;
  error?: string;
} {
  if (config.velocityInputMode === 'velocity-factor') {
    const vf = config.velocityFactor;
    if (!Number.isFinite(vf) || vf <= 0 || vf > 1) {
      return {
        ok: false,
        error: 'Velocity factor (v_f = v_p / c) must be in the range (0, 1].',
      };
    }
    return { ok: true, velocityFactor: vf, phaseVelocityMPerS: vf * SPEED_OF_LIGHT_M_PER_S };
  }
  const vp = config.phaseVelocityMPerS;
  if (!Number.isFinite(vp) || vp <= 0 || vp > SPEED_OF_LIGHT_M_PER_S) {
    return {
      ok: false,
      error: `Phase velocity v_p must be in (0, ${SPEED_OF_LIGHT_M_PER_S.toLocaleString()} m/s].`,
    };
  }
  return { ok: true, phaseVelocityMPerS: vp, velocityFactor: vp / SPEED_OF_LIGHT_M_PER_S };
}

function computeScalarMatching(
  gammaMag: number,
  isRealZ0: boolean,
  isPassiveLoad: boolean
): {
  returnLossDb: number | null;
  vswr: number | null;
  mismatchLossDb: number | null;
  reflectedPowerFraction: number | null;
} {
  if (gammaMag > 1 + 1e-9) {
    return {
      returnLossDb: null,
      vswr: null,
      mismatchLossDb: null,
      reflectedPowerFraction: null,
    };
  }
  const g = Math.min(1, gammaMag);
  const returnLossDb = g < MATCH_TOL ? Number.POSITIVE_INFINITY : -20 * Math.log10(g);
  if (!isRealZ0 || !isPassiveLoad) {
    return {
      returnLossDb,
      vswr: null,
      mismatchLossDb: null,
      reflectedPowerFraction: null,
    };
  }
  const reflectedPowerFraction = g * g;
  const transmitted = Math.max(0, 1 - reflectedPowerFraction);
  const mismatchLossDb =
    g < MATCH_TOL
      ? 0
      : transmitted <= 1e-15
      ? Number.POSITIVE_INFINITY
      : -10 * Math.log10(transmitted);
  const vswr = g >= 1 - 1e-12 ? Number.POSITIVE_INFINITY : (1 + g) / (1 - g);
  return { returnLossDb, vswr, mismatchLossDb, reflectedPowerFraction };
}

// ── Core Transmission-Line Analytical Solver ─────────────────────────

/**
 * Evaluates a uniform transmission line of length l with characteristic
 * impedance Z_0, load impedance Z_L (or ideal open circuit), frequency f,
 * velocity factor / phase velocity, and explicit attenuation (lossy mode).
 */
export function analyzeTransmissionLine(
  config: TransmissionLineConfig
): TransmissionLineAnalysisResult {
  const assumptions: string[] = [
    'Uniform TEM/quasi-TEM steady-state sinusoidal transmission-line model.',
    'Analytical frequency-domain model only; does NOT modify the Virtual Lab time-domain numerical waveform solver.',
  ];
  const warnings: string[] = [];

  const fail = (error: string): TransmissionLineAnalysisResult => ({
    ok: false,
    error,
    mode: config.mode,
    frequencyHz: config.frequencyHz,
    lengthM: config.lengthM,
    phaseVelocityMPerS: 0,
    velocityFactor: 0,
    wavelengthM: 0,
    betaRadPerM: 0,
    alphaNpPerM: 0,
    alphaDbPerM: 0,
    attenuationTotalNp: 0,
    attenuationTotalDb: 0,
    gamma: complex(0, 0),
    electricalLengthRad: 0,
    electricalLengthDeg: 0,
    electricalLengthWavelengths: 0,
    characteristicImpedance: config.characteristicImpedance,
    loadImpedance: config.loadIsOpenCircuit ? null : config.loadImpedance,
    loadIsOpenCircuit: Boolean(config.loadIsOpenCircuit),
    inputImpedance: null,
    inputIsOpenCircuit: false,
    normalizedLoadImpedance: null,
    normalizedInputImpedance: null,
    gammaLoad: complex(0, 0),
    gammaInput: complex(0, 0),
    reflectionMagnitudeLoad: 0,
    reflectionPhaseLoadDeg: 0,
    reflectionMagnitudeInput: 0,
    reflectionPhaseInputDeg: 0,
    returnLossLoadDb: null,
    returnLossInputDb: null,
    vswrLoad: null,
    vswrInput: null,
    mismatchLossLoadDb: null,
    mismatchLossInputDb: null,
    oneWayPowerFactor: 1,
    roundTripPowerFactor: 1,
    reflectedPowerFractionLoad: null,
    reflectedPowerFractionInput: null,
    standingWave: {
      vMaxNormalized: 0,
      vMinNormalized: 0,
      vMaxVrms: null,
      vMinVrms: null,
      vswr: null,
      firstMaxFromLoadM: null,
      firstMinFromLoadM: null,
    },
    power: null,
    isQuarterWaveOddMultiple: false,
    isHalfWaveMultiple: false,
    isMatched: false,
    isRealZ0: false,
    isPassiveLoad: false,
    assumptions,
    warnings,
  });

  if (!Number.isFinite(config.frequencyHz) || config.frequencyHz <= 0) {
    return fail('Operating frequency f must be a finite number strictly greater than 0 Hz.');
  }
  if (!Number.isFinite(config.lengthM) || config.lengthM < 0) {
    return fail('Physical line length l must be a finite number ≥ 0 m.');
  }
  if (!isComplexFinite(config.characteristicImpedance) || complexMag(config.characteristicImpedance) <= ZERO_TOL) {
    return fail('Characteristic impedance Z_0 must be finite and non-zero.');
  }

  const isRealZ0 =
    Math.abs(config.characteristicImpedance.im) <= ZERO_TOL &&
    config.characteristicImpedance.re > 0;

  if (config.mode === 'lossless' && !isRealZ0) {
    return fail('A lossless transmission line requires a strictly positive real characteristic impedance Z_0 > 0 Ω.');
  }

  if (!config.loadIsOpenCircuit && !isComplexFinite(config.loadImpedance)) {
    return fail('Load impedance Z_L must have finite real and imaginary parts (or select Open Circuit).');
  }

  const vel = resolveVelocity(config);
  if (!vel.ok || !vel.phaseVelocityMPerS || !vel.velocityFactor) {
    return fail(vel.error ?? 'Invalid propagation velocity configuration.');
  }

  let alphaNpPerM = 0;
  if (config.mode === 'lossy') {
    if (!Number.isFinite(config.attenuationValue) || config.attenuationValue < 0) {
      return fail('Attenuation constant α must be a finite number ≥ 0.');
    }
    alphaNpPerM = convertAttenuationToNpPerM(config.attenuationValue, config.attenuationUnit);
  }

  const phaseVelocityMPerS = vel.phaseVelocityMPerS;
  const velocityFactor = vel.velocityFactor;
  const wavelengthM = phaseVelocityMPerS / config.frequencyHz;
  const betaRadPerM = TWO_PI / wavelengthM;
  const alphaDbPerM = convertNpPerMToDbPerM(alphaNpPerM);
  const attenuationTotalNp = alphaNpPerM * config.lengthM;
  const attenuationTotalDb = alphaDbPerM * config.lengthM;
  const gamma = complex(alphaNpPerM, betaRadPerM);

  const electricalLengthRad = betaRadPerM * config.lengthM;
  const electricalLengthDeg = (electricalLengthRad * 180) / Math.PI;
  const electricalLengthWavelengths = config.lengthM / wavelengthM;

  // Detect quarter-wave (0.25, 0.75, ...) and half-wave (0, 0.5, 1.0, ...) multiples
  const modHalf = electricalLengthWavelengths % 0.5;
  const distToHalf = Math.min(modHalf, 0.5 - modHalf);
  const isHalfWaveMultiple = distToHalf <= QUARTER_WAVE_TOL;
  const distToQuarter = Math.abs(modHalf - 0.25);
  const isQuarterWaveOddMultiple = distToQuarter <= QUARTER_WAVE_TOL;

  const Z0 = config.characteristicImpedance;
  const loadIsOpenCircuit = Boolean(config.loadIsOpenCircuit);
  const ZL = loadIsOpenCircuit ? null : config.loadImpedance;
  const isPassiveLoad = loadIsOpenCircuit ? true : ZL!.re >= -ZERO_TOL;

  if (!isPassiveLoad) {
    warnings.push(
      'Load has negative real part (Re(Z_L) < 0, non-passive): VSWR, reflected power fraction, and mismatch loss are omitted.'
    );
  }
  if (!isRealZ0) {
    warnings.push(
      'Complex characteristic impedance Z_0 specified: Γ and Z_in are exact, while standard passive VSWR and |Γ|² power fractions assume real positive Z_0.'
    );
  }

  // Reflection coefficient at load Γ_L
  let gammaLoad: ComplexNumber;
  let normalizedLoadImpedance: ComplexNumber | null = null;
  if (loadIsOpenCircuit) {
    gammaLoad = complex(1, 0);
  } else {
    normalizedLoadImpedance = complexDiv(ZL!, Z0);
    const gl = complexDiv(complexSub(ZL!, Z0), complexAdd(ZL!, Z0));
    if (!gl) {
      return fail('Load reflection coefficient singularity: Z_L + Z_0 = 0.');
    }
    gammaLoad = gl;
  }

  // Reflection coefficient at input Γ_in = Γ_L · e^(−2γl)
  const twoGammaL = complex(2 * attenuationTotalNp, 2 * electricalLengthRad);
  const propFactor = complexExp(complex(-twoGammaL.re, -twoGammaL.im));
  const gammaInput = complexMul(gammaLoad, propFactor);

  // Input impedance Z_in
  let inputImpedance: ComplexNumber | null = null;
  let inputIsOpenCircuit = false;
  let normalizedInputImpedance: ComplexNumber | null = null;

  if (config.mode === 'lossless') {
    assumptions.push(
      `Lossless line (α = 0, Z_0 = ${Z0.re} Ω): Z_in = Z_0 (Z_L + j Z_0 tan βl)/(Z_0 + j Z_L tan βl), Γ_in = Γ_L e^(−j2βl).`
    );
    if (isHalfWaveMultiple) {
      // Half-wave repeater: Z_in = Z_L
      if (loadIsOpenCircuit) {
        inputIsOpenCircuit = true;
      } else {
        inputImpedance = ZL;
      }
    } else if (isQuarterWaveOddMultiple) {
      // Quarter-wave transformer: Z_in = Z_0² / Z_L
      if (loadIsOpenCircuit) {
        inputImpedance = complex(0, 0);
      } else if (complexMag(ZL!) <= ZERO_TOL) {
        inputIsOpenCircuit = true;
        warnings.push(
          'Short-circuit load transformed by λ/4 yields an ideal open-circuit input (|Z_in| → ∞).'
        );
      } else {
        const z0Sq = complexMul(Z0, Z0);
        inputImpedance = complexDiv(z0Sq, ZL!);
      }
    } else {
      const tanBl = Math.tan(electricalLengthRad);
      const jTan = complex(0, tanBl);
      const num = loadIsOpenCircuit ? complexMul(Z0, jTan) : complexAdd(ZL!, complexMul(Z0, jTan));
      const den = loadIsOpenCircuit ? complexMul(complex(1, 0), jTan) : complexAdd(Z0, complexMul(ZL!, jTan));
      if (loadIsOpenCircuit) {
        // Limit as Z_L -> ∞ of Z0*(Z_L + jZ0 tan)/(Z0 + jZ_L tan) = -j Z0 cot(βl)
        if (Math.abs(tanBl) <= ZERO_TOL) {
          inputIsOpenCircuit = true;
        } else {
          inputImpedance = complex(0, -Z0.re / tanBl);
        }
      } else {
        const ratio = complexDiv(num, den);
        if (!ratio) {
          inputIsOpenCircuit = true;
          warnings.push('Input impedance pole reached (|Z_in| → ∞, ideal open circuit at input).');
        } else {
          inputImpedance = complexMul(Z0, ratio);
        }
      }
    }
  } else {
    assumptions.push(
      `Lossy line (α = ${alphaNpPerM.toExponential(3)} Np/m = ${alphaDbPerM.toFixed(4)} dB/m): Z_in = Z_0 (Z_L + Z_0 tanh γl)/(Z_0 + Z_L tanh γl), Γ_in = Γ_L e^(−2γl).`
    );
    const gammaL = complex(attenuationTotalNp, electricalLengthRad);
    const tanhGl = complexTanh(gammaL);
    if (!tanhGl) {
      return fail('Numerical singularity evaluating tanh(γl).');
    }

    if (loadIsOpenCircuit) {
      // Limit Z_L -> ∞: Z_in = Z_0 / tanh(γl)
      const invTanh = complexDiv(complex(1, 0), tanhGl);
      if (!invTanh) {
        inputIsOpenCircuit = true;
      } else {
        inputImpedance = complexMul(Z0, invTanh);
      }
    } else {
      const num = complexAdd(ZL!, complexMul(Z0, tanhGl));
      const den = complexAdd(Z0, complexMul(ZL!, tanhGl));
      const ratio = complexDiv(num, den);
      if (!ratio) {
        inputIsOpenCircuit = true;
        warnings.push('Lossy input impedance pole reached (|Z_in| → ∞).');
      } else {
        inputImpedance = complexMul(Z0, ratio);
      }
    }
  }

  if (inputImpedance) {
    normalizedInputImpedance = complexDiv(inputImpedance, Z0);
  }

  const reflectionMagnitudeLoad = complexMag(gammaLoad);
  const reflectionPhaseLoadDeg = complexPhaseDeg(gammaLoad);
  const reflectionPhaseLoadRad = complexPhaseRad(gammaLoad);
  const reflectionMagnitudeInput = complexMag(gammaInput);
  const reflectionPhaseInputDeg = complexPhaseDeg(gammaInput);

  const loadMetrics = computeScalarMatching(reflectionMagnitudeLoad, isRealZ0, isPassiveLoad);
  const inputMetrics = computeScalarMatching(reflectionMagnitudeInput, isRealZ0, isPassiveLoad);

  const oneWayPowerFactor = Math.exp(-2 * attenuationTotalNp);
  const roundTripPowerFactor = Math.exp(-4 * attenuationTotalNp);

  // Standing-wave positions measured backward from load (d >= 0)
  // First voltage max where 2βd_max − θ_L = 0 (mod 2π)
  let firstMaxFromLoadM: number | null = null;
  let firstMinFromLoadM: number | null = null;
  if (reflectionMagnitudeLoad >= MATCH_TOL) {
    let phaseMax = reflectionPhaseLoadRad % TWO_PI;
    if (phaseMax < 0) phaseMax += TWO_PI;
    firstMaxFromLoadM = (phaseMax / (2 * betaRadPerM));
    let phaseMin = (reflectionPhaseLoadRad + Math.PI) % TWO_PI;
    if (phaseMin < 0) phaseMin += TWO_PI;
    firstMinFromLoadM = (phaseMin / (2 * betaRadPerM));
  }

  // Optional physical power accounting when incident RMS voltage at input is given
  let power: TransmissionLinePowerAccounting | null = null;
  const vInPlus = config.incidentVoltageVrms;
  if (
    isRealZ0 &&
    isPassiveLoad &&
    vInPlus !== undefined &&
    vInPlus !== null &&
    Number.isFinite(vInPlus) &&
    vInPlus >= 0
  ) {
    const z0R = Z0.re;
    const incidentPowerAtInputW = (vInPlus * vInPlus) / z0R;
    const reflectedPowerAtInputW =
      incidentPowerAtInputW * (inputMetrics.reflectedPowerFraction ?? 0);
    const netPowerAtInputW = incidentPowerAtInputW - reflectedPowerAtInputW;

    const incidentPowerAtLoadW = incidentPowerAtInputW * oneWayPowerFactor;
    const reflectedPowerAtLoadW =
      incidentPowerAtLoadW * (loadMetrics.reflectedPowerFraction ?? 0);
    const deliveredPowerAtLoadW = incidentPowerAtLoadW - reflectedPowerAtLoadW;
    const dissipatedLinePowerW = Math.max(0, netPowerAtInputW - deliveredPowerAtLoadW);

    power = {
      incidentPowerAtInputW,
      reflectedPowerAtInputW,
      netPowerAtInputW,
      incidentPowerAtLoadW,
      reflectedPowerAtLoadW,
      deliveredPowerAtLoadW,
      dissipatedLinePowerW,
      note:
        config.mode === 'lossy'
          ? 'P_inc,L = P_inc,in · e^(−2αl); line loss P_loss = P_net,in − P_L clearly separates input and load power.'
          : 'Lossless line: P_net,in = P_L (zero line dissipation).',
    };
  }

  const vScaleAtLoad =
    vInPlus !== undefined && vInPlus !== null && Number.isFinite(vInPlus) && vInPlus >= 0
      ? vInPlus * Math.exp(-attenuationTotalNp)
      : null;

  return {
    ok: true,
    mode: config.mode,
    frequencyHz: config.frequencyHz,
    lengthM: config.lengthM,
    phaseVelocityMPerS,
    velocityFactor,
    wavelengthM,
    betaRadPerM,
    alphaNpPerM,
    alphaDbPerM,
    attenuationTotalNp,
    attenuationTotalDb,
    gamma,
    electricalLengthRad,
    electricalLengthDeg,
    electricalLengthWavelengths,
    characteristicImpedance: Z0,
    loadImpedance: ZL,
    loadIsOpenCircuit,
    inputImpedance,
    inputIsOpenCircuit,
    normalizedLoadImpedance,
    normalizedInputImpedance,
    gammaLoad,
    gammaInput,
    reflectionMagnitudeLoad,
    reflectionPhaseLoadDeg,
    reflectionMagnitudeInput,
    reflectionPhaseInputDeg,
    returnLossLoadDb: loadMetrics.returnLossDb,
    returnLossInputDb: inputMetrics.returnLossDb,
    vswrLoad: loadMetrics.vswr,
    vswrInput: inputMetrics.vswr,
    mismatchLossLoadDb: loadMetrics.mismatchLossDb,
    mismatchLossInputDb: inputMetrics.mismatchLossDb,
    oneWayPowerFactor,
    roundTripPowerFactor,
    reflectedPowerFractionLoad: loadMetrics.reflectedPowerFraction,
    reflectedPowerFractionInput: inputMetrics.reflectedPowerFraction,
    standingWave: {
      vMaxNormalized: 1 + reflectionMagnitudeLoad,
      vMinNormalized: Math.max(0, 1 - reflectionMagnitudeLoad),
      vMaxVrms: vScaleAtLoad !== null ? vScaleAtLoad * (1 + reflectionMagnitudeLoad) : null,
      vMinVrms:
        vScaleAtLoad !== null
          ? vScaleAtLoad * Math.max(0, 1 - reflectionMagnitudeLoad)
          : null,
      vswr: loadMetrics.vswr,
      firstMaxFromLoadM,
      firstMinFromLoadM,
    },
    power,
    isQuarterWaveOddMultiple,
    isHalfWaveMultiple,
    isMatched: reflectionMagnitudeLoad < MATCH_TOL,
    isRealZ0,
    isPassiveLoad,
    assumptions,
    warnings,
  };
}

// ── Spatial Wave & Smith Line-Rotation Samplers ──────────────────────

/**
 * Samples incident, reflected, total instantaneous voltage waves, and
 * standing-wave envelope along the transmission line from source (x = 0)
 * to load (x = l), normalized so |V_in+| = 1 (or scaled by incidentVoltageVrms).
 */
export function sampleTransmissionLineWaves(
  analysis: TransmissionLineAnalysisResult,
  options?: { phaseRad?: number; sampleCount?: number; incidentScale?: number }
): WaveSamplePoint[] {
  if (!analysis.ok || analysis.lengthM <= 0 || analysis.wavelengthM <= 0) return [];
  const sampleCount = Math.max(32, Math.min(241, Math.floor(options?.sampleCount ?? 121)));
  const phase = options?.phaseRad ?? 0;
  const vInPlus = options?.incidentScale ?? 1;
  const alpha = analysis.alphaNpPerM;
  const beta = analysis.betaRadPerM;
  const gl = analysis.gammaLoad;
  const gMag = analysis.reflectionMagnitudeLoad;
  const gPhase = complexPhaseRad(gl);
  const vLoadPlus = vInPlus * Math.exp(-analysis.attenuationTotalNp);

  const out: WaveSamplePoint[] = [];
  for (let i = 0; i < sampleCount; i += 1) {
    const x = (i / (sampleCount - 1)) * analysis.lengthM; // from source
    const d = analysis.lengthM - x; // from load

    const incAmp = vLoadPlus * Math.exp(alpha * d);
    const refAmp = vLoadPlus * gMag * Math.exp(-alpha * d);

    const incidentV = incAmp * Math.cos(phase + beta * d);
    const reflectedV = refAmp * Math.cos(phase - beta * d + gPhase);
    const totalV = incidentV + reflectedV;

    // Exact phasor envelope magnitude: |V(d)| = |V_load+| * |e^(γd) + Γ_L e^(−γd)|
    const incPhasor = complexMul(complex(vLoadPlus, 0), complexExp(complex(alpha * d, beta * d)));
    const refPhasor = complexMul(
      complexMul(complex(vLoadPlus, 0), gl),
      complexExp(complex(-alpha * d, -beta * d))
    );
    const envMag = complexMag(complexAdd(incPhasor, refPhasor));

    out.push({
      distanceFromLoadM: d,
      positionFromSourceM: x,
      distanceWavelengths: d / analysis.wavelengthM,
      incidentV,
      reflectedV,
      totalV,
      envelopeMax: envMag,
      envelopeMin: -envMag,
    });
  }
  return out;
}

/**
 * Generates exact Smith chart reflection-coefficient coordinates tracing
 * movement along the transmission line from Load (d = 0) to Input (d = l):
 *   Γ(d) = Γ_L · e^(−2γd)
 */
export function sampleLineRotationArc(
  analysis: TransmissionLineAnalysisResult,
  steps = 64
): Array<{ x: number; y: number; distanceFromLoadM: number }> {
  if (!analysis.ok) return [];
  const safeSteps = Math.max(8, Math.min(180, Math.floor(steps)));
  const points: Array<{ x: number; y: number; distanceFromLoadM: number }> = [];
  for (let i = 0; i <= safeSteps; i += 1) {
    const d = (i / safeSteps) * analysis.lengthM;
    const rot = complexExp(complex(-2 * analysis.alphaNpPerM * d, -2 * analysis.betaRadPerM * d));
    const g = complexMul(analysis.gammaLoad, rot);
    points.push({ x: g.re, y: g.im, distanceFromLoadM: d });
  }
  return points;
}

// ── Frequency Sweep Across Transmission Line ─────────────────────────

export function runTransmissionLineSweep(
  config: TransmissionLineConfig,
  sweepConfig: FrequencySweepConfig
): TransmissionLineSweepResult {
  const grid = generateFrequencyGrid(sweepConfig);
  if (!grid.ok || !grid.value) {
    return {
      ok: false,
      error: grid.error ?? 'Invalid sweep configuration.',
      config: sweepConfig,
      mode: config.mode,
      points: [],
      bestMatchPoint: null,
      worstMatchPoint: null,
      assumptions: [],
      warnings: [],
    };
  }

  const points: TransmissionLineSweepPoint[] = [];
  const warnings = new Set<string>();
  let assumptions: string[] = [];

  for (const fHz of grid.value) {
    const res = analyzeTransmissionLine({ ...config, frequencyHz: fHz });
    if (!res.ok) {
      return {
        ok: false,
        error: res.error ?? 'Failed to evaluate transmission line during sweep.',
        config: sweepConfig,
        mode: config.mode,
        points: [],
        bestMatchPoint: null,
        worstMatchPoint: null,
        assumptions: res.assumptions,
        warnings: [...warnings, ...res.warnings],
      };
    }
    assumptions = res.assumptions;
    res.warnings.forEach((w) => warnings.add(w));

    points.push({
      frequencyHz: fHz,
      wavelengthM: res.wavelengthM,
      electricalLengthDeg: res.electricalLengthDeg,
      electricalLengthWavelengths: res.electricalLengthWavelengths,
      phaseShiftDeg: res.electricalLengthDeg,
      attenuationDb: res.attenuationTotalDb,
      inputImpedance: res.inputImpedance,
      inputIsOpenCircuit: res.inputIsOpenCircuit,
      normalizedInputImpedance: res.normalizedInputImpedance,
      gammaInput: res.gammaInput,
      reflectionMagnitudeInput: res.reflectionMagnitudeInput,
      reflectionPhaseInputDeg: res.reflectionPhaseInputDeg,
      returnLossInputDb: res.returnLossInputDb,
      vswrInput: res.vswrInput,
      mismatchLossInputDb: res.mismatchLossInputDb,
      smithX: res.gammaInput.re,
      smithY: res.gammaInput.im,
    });
  }

  let bestMatchPoint = points[0] ?? null;
  let worstMatchPoint = points[0] ?? null;
  for (const pt of points) {
    if (bestMatchPoint && pt.reflectionMagnitudeInput < bestMatchPoint.reflectionMagnitudeInput) {
      bestMatchPoint = pt;
    }
    if (worstMatchPoint && pt.reflectionMagnitudeInput > worstMatchPoint.reflectionMagnitudeInput) {
      worstMatchPoint = pt;
    }
  }

  return {
    ok: true,
    config: sweepConfig,
    mode: config.mode,
    points,
    bestMatchPoint,
    worstMatchPoint,
    assumptions,
    warnings: [...warnings],
  };
}

// ── Educational Presets ──────────────────────────────────────────────

export const TRANSMISSION_LINE_PRESETS: readonly TransmissionLinePreset[] = [
  {
    id: 'quarter-wave-transformer',
    label: 'Quarter-Wave (Z₀ = 61.2 Ω, 100 Ω → 50 Ω)',
    description: 'Matches a 100 Ω load to a 50 Ω system at 100 MHz using a λ/4 transformer.',
    config: {
      mode: 'lossless',
      characteristicImpedance: complex(61.2372, 0),
      lengthM: 0.49466, // λ/4 at 100 MHz with vf = 0.66
      frequencyHz: 100e6,
      velocityInputMode: 'velocity-factor',
      velocityFactor: 0.66,
      phaseVelocityMPerS: 0.66 * SPEED_OF_LIGHT_M_PER_S,
      attenuationValue: 0,
      attenuationUnit: 'db-per-m',
      loadImpedance: complex(100, 0),
      loadIsOpenCircuit: false,
      incidentVoltageVrms: 1,
    },
    sweep: { startHz: 25e6, stopHz: 250e6, points: 91, spacing: 'linear' },
  },
  {
    id: 'half-wave-repeater',
    label: 'Half-Wave Repeater (100 + j50 Ω)',
    description: 'Exact λ/2 line repeats Z_L = 100 + j50 Ω identically at the input port.',
    config: {
      mode: 'lossless',
      characteristicImpedance: complex(50, 0),
      lengthM: 0.98931, // λ/2 at 100 MHz with vf = 0.66
      frequencyHz: 100e6,
      velocityInputMode: 'velocity-factor',
      velocityFactor: 0.66,
      phaseVelocityMPerS: 0.66 * SPEED_OF_LIGHT_M_PER_S,
      attenuationValue: 0,
      attenuationUnit: 'db-per-m',
      loadImpedance: complex(100, 50),
      loadIsOpenCircuit: false,
      incidentVoltageVrms: 1,
    },
    sweep: { startHz: 20e6, stopHz: 220e6, points: 81, spacing: 'linear' },
  },
  {
    id: 'lossy-coax',
    label: 'Lossy Coax (10 m, 0.15 dB/m, 100 MHz)',
    description: 'Shows inward Smith chart spiral and input vs. load power dissipation.',
    config: {
      mode: 'lossy',
      characteristicImpedance: complex(50, 0),
      lengthM: 10,
      frequencyHz: 100e6,
      velocityInputMode: 'velocity-factor',
      velocityFactor: 0.66,
      phaseVelocityMPerS: 0.66 * SPEED_OF_LIGHT_M_PER_S,
      attenuationValue: 0.15,
      attenuationUnit: 'db-per-m',
      loadImpedance: complex(125, -40),
      loadIsOpenCircuit: false,
      incidentVoltageVrms: 1,
    },
    sweep: { startHz: 50e6, stopHz: 150e6, points: 81, spacing: 'linear' },
  },
  {
    id: 'short-stub-quarter-wave',
    label: 'Short-Circuit Stub (λ/4 → Open)',
    description: 'Ideal shorted λ/4 stub produces an open-circuit input and standing-wave nulls.',
    config: {
      mode: 'lossless',
      characteristicImpedance: complex(50, 0),
      lengthM: 0.49466,
      frequencyHz: 100e6,
      velocityInputMode: 'velocity-factor',
      velocityFactor: 0.66,
      phaseVelocityMPerS: 0.66 * SPEED_OF_LIGHT_M_PER_S,
      attenuationValue: 0,
      attenuationUnit: 'db-per-m',
      loadImpedance: complex(0, 0),
      loadIsOpenCircuit: false,
      incidentVoltageVrms: 1,
    },
    sweep: { startHz: 20e6, stopHz: 200e6, points: 81, spacing: 'linear' },
  },
  {
    id: 'open-stub-quarter-wave',
    label: 'Open-Circuit Stub (λ/4 → Short)',
    description: 'Ideal open λ/4 stub transforms into a short circuit at the input.',
    config: {
      mode: 'lossless',
      characteristicImpedance: complex(50, 0),
      lengthM: 0.49466,
      frequencyHz: 100e6,
      velocityInputMode: 'velocity-factor',
      velocityFactor: 0.66,
      phaseVelocityMPerS: 0.66 * SPEED_OF_LIGHT_M_PER_S,
      attenuationValue: 0,
      attenuationUnit: 'db-per-m',
      loadImpedance: complex(0, 0),
      loadIsOpenCircuit: true,
      incidentVoltageVrms: 1,
    },
    sweep: { startHz: 20e6, stopHz: 200e6, points: 81, spacing: 'linear' },
  },
  {
    id: 'matched-50-line',
    label: 'Matched 50 Ω Line (VSWR = 1.0)',
    description: 'Pure traveling wave with zero reflection and flat standing-wave envelope.',
    config: {
      mode: 'lossless',
      characteristicImpedance: complex(50, 0),
      lengthM: 2.0,
      frequencyHz: 100e6,
      velocityInputMode: 'velocity-factor',
      velocityFactor: 0.66,
      phaseVelocityMPerS: 0.66 * SPEED_OF_LIGHT_M_PER_S,
      attenuationValue: 0,
      attenuationUnit: 'db-per-m',
      loadImpedance: complex(50, 0),
      loadIsOpenCircuit: false,
      incidentVoltageVrms: 1,
    },
    sweep: { startHz: 10e6, stopHz: 250e6, points: 61, spacing: 'logarithmic' },
  },
];

export function buildTransmissionLineReportData(params: {
  label: string;
  analysis: TransmissionLineAnalysisResult;
  sweepResult: TransmissionLineSweepResult;
}): TransmissionLineReportData {
  return {
    label: params.label,
    analysis: params.analysis,
    sweepConfig: params.sweepResult.config,
    sweepPoints: params.sweepResult.points,
    bestMatchPoint: params.sweepResult.bestMatchPoint,
    worstMatchPoint: params.sweepResult.worstMatchPoint,
  };
}
