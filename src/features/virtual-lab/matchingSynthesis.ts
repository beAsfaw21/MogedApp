import type { ComplexNumber } from '../../types/virtualLabComplexImpedance';
import type {
  MatchingBandwidthSummary,
  MatchingComponentConstraints,
  MatchingDesignExportV1,
  MatchingDiagnostic,
  MatchingElement,
  MatchingElementKind,
  MatchingNetworkCandidate,
  MatchingOptimizationResult,
  MatchingReportData,
  MatchingSmithPoint,
  MatchingSweepConfig,
  MatchingSweepPoint,
  MatchingSweepResult,
  MatchingSynthesisRequest,
  MatchingSynthesisResult,
  MatchingTopologyKind,
  MatchingTradeoffComparison,
  MatchingTransformStep,
} from '../../types/virtualLabMatching';
import type { NoiseParameterDataset } from '../../types/virtualLabNoiseParameters';
import type {
  TwoPortAbcdParameters,
  TwoPortDataset,
  TwoPortSParameters,
} from '../../types/virtualLabSParameters';
import {
  complex,
  complexAdd,
  complexConj,
  complexDiv,
  complexMag,
  complexMul,
  complexSub,
  formatComplex,
  formatFrequencyHz,
  generateFrequencyGrid,
  impedanceToSmithCoord,
  isComplexFinite,
} from './complexImpedance';
import { evaluateTwoPortGainPoint } from './gainAnalysis';
import { evaluateNoiseFigureAtSource, findAlignedSParameterPoint } from './noiseParameters';
import {
  abcdToS,
  buildTwoPortDataset,
  multiplyAbcdMatrices,
} from './sParameters';
import { analyzeTwoPortStabilityPoint } from './stabilityAnalysis';
import { analyzeTransmissionLine } from './transmissionLine';

const SPEED_OF_LIGHT_M_PER_S = 299792458;
const TWO_PI = 2 * Math.PI;
const ZERO_TOL = 1e-10;
const MATCH_RESISTANCE_TOL = 1e-9;
const SINGULAR_TOL = 1e-12;
const DEFAULT_TARGET_Q_OFFSET = 1.5;
const DEFAULT_VELOCITY_FACTOR = 0.66;
const MAX_PATH_SAMPLES = 24;

export const MATCHING_ASSUMPTIONS: readonly string[] = [
  'All synthesized matching networks use idealized passive components (zero hidden ESR/ESL or dielectric loss unless an explicit resistor is present).',
  'Conjugate power-transfer matching targets Z_in = Z_S* looking from the source port into the matching network terminated in Z_L.',
  'Transmission-line and stub matching sections use lossless uniform TEM equations evaluated via MogedLab analyzeTransmissionLine(), referenced from the load plane toward the source.',
  'S-parameters of the matching network are referenced to the explicit positive real reference impedance Z0 using exact ABCD-to-S conversion.',
  'Active-device noise figure, gain, and stability trade-offs evaluate existing MogedLab analytical engines without assuming maximum power match equals minimum noise match or improves stability.',
];

export const MATCHING_LIMITATIONS: readonly string[] = [
  'Only passive two-port matching networks (positive real resistances, positive L/C, nonnegative electrical lengths) are synthesized.',
  'L-network feasibility depends strictly on load/source equivalent resistance ratio; Pi/T networks require target loaded Q > Q_min.',
  'Local frequency-band optimization improves a weighted sum of |Γ_in(f_k)|² inside component bounds and does not guarantee global optimality.',
  'Parasitic self-resonance, pad capacitance, dispersion, and finite component Q are not modeled automatically.',
];

// ── Value Formatting Helpers ─────────────────────────────────────────

export function formatInductance(henries: number): string {
  if (!Number.isFinite(henries)) return '—';
  const a = Math.abs(henries);
  if (a >= 1e-3) return `${(henries * 1e3).toFixed(3)} mH`;
  if (a >= 1e-6) return `${(henries * 1e6).toFixed(3)} µH`;
  if (a >= 1e-9) return `${(henries * 1e9).toFixed(3)} nH`;
  return `${(henries * 1e12).toFixed(2)} pH`;
}

export function formatCapacitance(farads: number): string {
  if (!Number.isFinite(farads)) return '—';
  const a = Math.abs(farads);
  if (a >= 1e-6) return `${(farads * 1e6).toFixed(3)} µF`;
  if (a >= 1e-9) return `${(farads * 1e9).toFixed(3)} nF`;
  if (a >= 1e-12) return `${(farads * 1e12).toFixed(3)} pF`;
  return `${(farads * 1e15).toFixed(2)} fF`;
}

export function describeMatchingElement(el: MatchingElement): string {
  switch (el.kind) {
    case 'series-r':
    case 'shunt-r':
      return `${(el.resistanceOhm ?? 0).toFixed(3)} Ω`;
    case 'series-l':
    case 'shunt-l':
      return formatInductance(el.inductanceH ?? 0);
    case 'series-c':
    case 'shunt-c':
      return formatCapacitance(el.capacitanceF ?? 0);
    case 'tx-line':
    case 'open-stub-shunt':
    case 'short-stub-shunt':
    case 'open-stub-series':
    case 'short-stub-series': {
      const deg = el.electricalLengthDeg ?? 0;
      const wl = el.electricalLengthWavelengths ?? deg / 360;
      const zc = el.characteristicImpedanceOhm ?? 50;
      return `Z₀=${zc.toFixed(1)} Ω, θ=${deg.toFixed(2)}° (${wl.toFixed(4)} λ)`;
    }
  }
}

// ── Element Impedance / Admittance / ABCD Math ───────────────────────

function identityAbcd(): TwoPortAbcdParameters {
  return { a: complex(1, 0), b: complex(0, 0), c: complex(0, 0), d: complex(1, 0) };
}

function seriesAbcd(z: ComplexNumber): TwoPortAbcdParameters {
  return { a: complex(1, 0), b: z, c: complex(0, 0), d: complex(1, 0) };
}

function shuntAbcd(y: ComplexNumber): TwoPortAbcdParameters {
  return { a: complex(1, 0), b: complex(0, 0), c: y, d: complex(1, 0) };
}

/**
 * Evaluates a lossless transmission line or stub impedance at `frequencyHz`
 * by reusing MogedLab's `analyzeTransmissionLine`.
 */
function evaluateLosslessLineSection(
  z0Ohm: number,
  lengthM: number,
  frequencyHz: number,
  velocityFactor: number,
  load: ComplexNumber,
  loadIsOpenCircuit = false
): ComplexNumber | null {
  const res = analyzeTransmissionLine({
    mode: 'lossless',
    characteristicImpedance: complex(z0Ohm, 0),
    lengthM: Math.max(0, lengthM),
    frequencyHz,
    velocityInputMode: 'velocity-factor',
    velocityFactor,
    phaseVelocityMPerS: velocityFactor * SPEED_OF_LIGHT_M_PER_S,
    attenuationValue: 0,
    attenuationUnit: 'np-per-m',
    loadImpedance: load,
    loadIsOpenCircuit,
    incidentVoltageVrms: null,
  });
  if (!res.ok || res.inputIsOpenCircuit || !res.inputImpedance) return null;
  return res.inputImpedance;
}

function stubPhysicalLengthM(
  electricalLengthDeg: number,
  centerFrequencyHz: number,
  velocityFactor: number
): number {
  const wavelengthM = (SPEED_OF_LIGHT_M_PER_S * velocityFactor) / centerFrequencyHz;
  return (electricalLengthDeg / 360) * wavelengthM;
}

/** Exact complex ABCD matrix of a single matching element at `frequencyHz`. */
export function evaluateMatchingElementAbcd(
  el: MatchingElement,
  frequencyHz: number
): TwoPortAbcdParameters | null {
  if (!Number.isFinite(frequencyHz) || frequencyHz <= 0) return null;
  const omega = TWO_PI * frequencyHz;

  switch (el.kind) {
    case 'series-r': {
      const r = el.resistanceOhm ?? 0;
      if (!Number.isFinite(r) || r < 0) return null;
      return seriesAbcd(complex(r, 0));
    }
    case 'series-l': {
      const l = el.inductanceH ?? 0;
      if (!Number.isFinite(l) || l <= 0) return null;
      return seriesAbcd(complex(0, omega * l));
    }
    case 'series-c': {
      const c = el.capacitanceF ?? 0;
      if (!Number.isFinite(c) || c <= 0) return null;
      const denom = omega * c;
      if (denom <= SINGULAR_TOL) return null;
      return seriesAbcd(complex(0, -1 / denom));
    }
    case 'shunt-r': {
      const r = el.resistanceOhm ?? 0;
      if (!Number.isFinite(r) || r <= 0) return null;
      return shuntAbcd(complex(1 / r, 0));
    }
    case 'shunt-l': {
      const l = el.inductanceH ?? 0;
      if (!Number.isFinite(l) || l <= 0) return null;
      const denom = omega * l;
      if (denom <= SINGULAR_TOL) return null;
      return shuntAbcd(complex(0, -1 / denom));
    }
    case 'shunt-c': {
      const c = el.capacitanceF ?? 0;
      if (!Number.isFinite(c) || c <= 0) return null;
      return shuntAbcd(complex(0, omega * c));
    }
    case 'tx-line': {
      const zc = el.characteristicImpedanceOhm ?? 0;
      const lengthM = el.lengthM ?? 0;
      const vf = el.velocityFactor ?? DEFAULT_VELOCITY_FACTOR;
      if (!Number.isFinite(zc) || zc <= 0 || !Number.isFinite(lengthM) || lengthM < 0) return null;
      const beta = omega / (SPEED_OF_LIGHT_M_PER_S * vf);
      const theta = beta * lengthM;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      return {
        a: complex(cosT, 0),
        b: complex(0, zc * sinT),
        c: complex(0, sinT / zc),
        d: complex(cosT, 0),
      };
    }
    case 'open-stub-shunt': {
      const zc = el.characteristicImpedanceOhm ?? 0;
      const lengthM = el.lengthM ?? 0;
      const vf = el.velocityFactor ?? DEFAULT_VELOCITY_FACTOR;
      if (!Number.isFinite(zc) || zc <= 0 || !Number.isFinite(lengthM) || lengthM < 0) return null;
      const beta = omega / (SPEED_OF_LIGHT_M_PER_S * vf);
      const yStub = complex(0, Math.tan(beta * lengthM) / zc);
      if (!isComplexFinite(yStub)) return null;
      return shuntAbcd(yStub);
    }
    case 'short-stub-shunt': {
      const zc = el.characteristicImpedanceOhm ?? 0;
      const lengthM = el.lengthM ?? 0;
      const vf = el.velocityFactor ?? DEFAULT_VELOCITY_FACTOR;
      if (!Number.isFinite(zc) || zc <= 0 || !Number.isFinite(lengthM) || lengthM < 0) return null;
      const beta = omega / (SPEED_OF_LIGHT_M_PER_S * vf);
      const sinT = Math.sin(beta * lengthM);
      if (Math.abs(sinT) <= SINGULAR_TOL) return null;
      const yStub = complex(0, -Math.cos(beta * lengthM) / (zc * sinT));
      if (!isComplexFinite(yStub)) return null;
      return shuntAbcd(yStub);
    }
    case 'open-stub-series': {
      const zc = el.characteristicImpedanceOhm ?? 0;
      const lengthM = el.lengthM ?? 0;
      const vf = el.velocityFactor ?? DEFAULT_VELOCITY_FACTOR;
      if (!Number.isFinite(zc) || zc <= 0 || !Number.isFinite(lengthM) || lengthM < 0) return null;
      const beta = omega / (SPEED_OF_LIGHT_M_PER_S * vf);
      const sinT = Math.sin(beta * lengthM);
      if (Math.abs(sinT) <= SINGULAR_TOL) return null;
      const zStub = complex(0, (-zc * Math.cos(beta * lengthM)) / sinT);
      if (!isComplexFinite(zStub)) return null;
      return seriesAbcd(zStub);
    }
    case 'short-stub-series': {
      const zc = el.characteristicImpedanceOhm ?? 0;
      const lengthM = el.lengthM ?? 0;
      const vf = el.velocityFactor ?? DEFAULT_VELOCITY_FACTOR;
      if (!Number.isFinite(zc) || zc <= 0 || !Number.isFinite(lengthM) || lengthM < 0) return null;
      const beta = omega / (SPEED_OF_LIGHT_M_PER_S * vf);
      const zStub = complex(0, zc * Math.tan(beta * lengthM));
      if (!isComplexFinite(zStub)) return null;
      return seriesAbcd(zStub);
    }
  }
}

/** Cascades element ABCD matrices in source→load order (`T_total = T_0 · T_1 · … · T_{n-1}`). */
export function evaluateMatchingNetworkAbcd(
  elements: readonly MatchingElement[],
  frequencyHz: number
): TwoPortAbcdParameters | null {
  let acc = identityAbcd();
  for (const el of elements) {
    const mat = evaluateMatchingElementAbcd(el, frequencyHz);
    if (!mat) return null;
    acc = multiplyAbcdMatrices(acc, mat);
  }
  return acc;
}

/** Computes input impedance looking into Port 1 when Port 2 is terminated in `zLoad`. */
export function computeInputImpedanceFromAbcd(
  abcd: TwoPortAbcdParameters,
  zLoad: ComplexNumber
): ComplexNumber | null {
  const num = complexAdd(complexMul(abcd.a, zLoad), abcd.b);
  const den = complexAdd(complexMul(abcd.c, zLoad), abcd.d);
  return complexDiv(num, den);
}

/** Computes output impedance looking into Port 2 when Port 1 is terminated in `zSource`. */
export function computeOutputImpedanceFromAbcd(
  abcd: TwoPortAbcdParameters,
  zSource: ComplexNumber
): ComplexNumber | null {
  const num = complexAdd(complexMul(abcd.d, zSource), abcd.b);
  const den = complexAdd(complexMul(abcd.c, zSource), abcd.a);
  return complexDiv(num, den);
}

/**
 * Generalized power-wave reflection coefficient for complex source impedance Z_S:
 *   Γ_match = (Z_in − Z_S*) / (Z_in + Z_S)
 * Reduces to (Z_in − R_S) / (Z_in + R_S) for real Z_S.
 */
export function computeGeneralizedReflection(
  zIn: ComplexNumber,
  zSource: ComplexNumber
): ComplexNumber | null {
  const num = complexSub(zIn, complexConj(zSource));
  const den = complexAdd(zIn, zSource);
  return complexDiv(num, den);
}

function reflectionToReturnLossDb(gammaMag: number): number | null {
  if (!Number.isFinite(gammaMag) || gammaMag < 0) return null;
  if (gammaMag <= 1e-12) return Infinity;
  return -20 * Math.log10(gammaMag);
}

function reflectionToVswr(gammaMag: number): number | null {
  if (!Number.isFinite(gammaMag) || gammaMag < 0) return null;
  if (gammaMag >= 1 - 1e-12) return Infinity;
  return (1 + gammaMag) / (1 - gammaMag);
}

/**
 * Converts a matching network into a standard MogedLab `TwoPortDataset`
 * using exact ABCD multiplication and `abcdToS` conversion.
 */
export function matchingCandidateToTwoPortDataset(
  candidate: MatchingNetworkCandidate,
  frequenciesHz: readonly number[]
): TwoPortDataset {
  const rawPoints: Array<{ frequencyHz: number; sParams: TwoPortSParameters }> = [];
  for (const fHz of frequenciesHz) {
    if (!Number.isFinite(fHz) || fHz <= 0) continue;
    const abcd = evaluateMatchingNetworkAbcd(candidate.elements, fHz);
    if (!abcd) continue;
    const sRes = abcdToS(abcd, candidate.referenceImpedanceOhm);
    if (!sRes.ok) continue;
    rawPoints.push({ frequencyHz: fHz, sParams: sRes.value });
  }
  return buildTwoPortDataset({
    id: `match-${candidate.id}`,
    name: candidate.label,
    description: candidate.summary,
    referenceImpedanceOhm: candidate.referenceImpedanceOhm,
    sourceKind: 'ideal-model',
    equationsNote: `Synthesized passive ${candidate.topology} matching network at f0=${formatFrequencyHz(candidate.centerFrequencyHz)}, Z_S=${formatComplex(candidate.sourceImpedance)} Ω → Z_L=${formatComplex(candidate.loadImpedance)} Ω.`,
    rawPoints,
  });
}

// ── Element Builders & Constraint Checks ─────────────────────────────

function createReactiveSeriesElement(
  id: string,
  reactanceOhm: number,
  centerFrequencyHz: number,
  placement: string
): MatchingElement | null {
  if (Math.abs(reactanceOhm) <= ZERO_TOL) return null;
  const omega = TWO_PI * centerFrequencyHz;
  if (reactanceOhm > 0) {
    const l = reactanceOhm / omega;
    return {
      id,
      kind: 'series-l',
      label: `L (${placement})`,
      inductanceH: l,
      placement,
      isLossless: true,
    };
  }
  const c = -1 / (omega * reactanceOhm);
  return {
    id,
    kind: 'series-c',
    label: `C (${placement})`,
    capacitanceF: c,
    placement,
    isLossless: true,
  };
}

function createReactiveShuntElement(
  id: string,
  susceptanceS: number,
  centerFrequencyHz: number,
  placement: string
): MatchingElement | null {
  if (Math.abs(susceptanceS) <= ZERO_TOL) return null;
  const omega = TWO_PI * centerFrequencyHz;
  if (susceptanceS > 0) {
    const c = susceptanceS / omega;
    return {
      id,
      kind: 'shunt-c',
      label: `C (${placement})`,
      capacitanceF: c,
      placement,
      isLossless: true,
    };
  }
  const l = -1 / (omega * susceptanceS);
  return {
    id,
    kind: 'shunt-l',
    label: `L (${placement})`,
    inductanceH: l,
    placement,
    isLossless: true,
  };
}

function evaluateConstraints(
  elements: readonly MatchingElement[],
  constraints?: MatchingComponentConstraints
): string[] {
  if (!constraints) return [];
  const violations: string[] = [];
  for (const el of elements) {
    if (el.inductanceH !== undefined) {
      if (constraints.minInductanceH !== undefined && el.inductanceH < constraints.minInductanceH) {
        violations.push(`${el.label}: ${formatInductance(el.inductanceH)} < min ${formatInductance(constraints.minInductanceH)}`);
      }
      if (constraints.maxInductanceH !== undefined && el.inductanceH > constraints.maxInductanceH) {
        violations.push(`${el.label}: ${formatInductance(el.inductanceH)} > max ${formatInductance(constraints.maxInductanceH)}`);
      }
    }
    if (el.capacitanceF !== undefined) {
      if (constraints.minCapacitanceF !== undefined && el.capacitanceF < constraints.minCapacitanceF) {
        violations.push(`${el.label}: ${formatCapacitance(el.capacitanceF)} < min ${formatCapacitance(constraints.minCapacitanceF)}`);
      }
      if (constraints.maxCapacitanceF !== undefined && el.capacitanceF > constraints.maxCapacitanceF) {
        violations.push(`${el.label}: ${formatCapacitance(el.capacitanceF)} > max ${formatCapacitance(constraints.maxCapacitanceF)}`);
      }
    }
    if (el.electricalLengthDeg !== undefined) {
      if (constraints.minElectricalLengthDeg !== undefined && el.electricalLengthDeg < constraints.minElectricalLengthDeg) {
        violations.push(`${el.label}: ${el.electricalLengthDeg.toFixed(2)}° < min ${constraints.minElectricalLengthDeg.toFixed(2)}°`);
      }
      if (constraints.maxElectricalLengthDeg !== undefined && el.electricalLengthDeg > constraints.maxElectricalLengthDeg) {
        violations.push(`${el.label}: ${el.electricalLengthDeg.toFixed(2)}° > max ${constraints.maxElectricalLengthDeg.toFixed(2)}°`);
      }
    }
  }
  return violations;
}

// ── Smith Chart Transformation Path Tracer ─────────────────────────────

function toSmithCoordSafe(z: ComplexNumber, z0Ohm: number): { x: number; y: number } {
  const s = impedanceToSmithCoord(z, complex(z0Ohm, 0));
  if (!s) return { x: 1, y: 0 };
  return { x: s.x, y: s.y };
}

function buildTransformSteps(
  elementsSourceToLoad: readonly MatchingElement[],
  zLoad: ComplexNumber,
  z0Ohm: number,
  centerFrequencyHz: number
): MatchingTransformStep[] {
  const z0 = complex(z0Ohm, 0);
  const steps: MatchingTransformStep[] = [];
  let currentZ = zLoad;
  const startNorm = complexDiv(currentZ, z0) ?? complex(0, 0);
  const startGamma = computeGeneralizedReflection(currentZ, z0) ?? complex(1, 0);
  const startSmith = toSmithCoordSafe(currentZ, z0Ohm);

  steps.push({
    stepIndex: 0,
    elementId: null,
    elementKind: 'load-start',
    description: `Load Z_L = ${formatComplex(zLoad)} Ω`,
    movementType: 'start',
    impedanceAfter: currentZ,
    normalizedImpedanceAfter: startNorm,
    gammaAfter: startGamma,
    smithAfter: startSmith,
    pathPoints: [{ x: startSmith.x, y: startSmith.y, impedance: currentZ, label: 'Z_L' }],
  });

  const omega = TWO_PI * centerFrequencyHz;
  // Walk elements from LOAD → SOURCE so each transformation moves toward Z_S*
  const reversed = [...elementsSourceToLoad].reverse();
  for (let i = 0; i < reversed.length; i += 1) {
    const el = reversed[i];
    const pathPoints: MatchingSmithPoint[] = [];
    let movementType: MatchingTransformStep['movementType'] = 'series';
    let nextZ = currentZ;

    if (el.kind === 'series-r' || el.kind === 'series-l' || el.kind === 'series-c' || el.kind === 'open-stub-series' || el.kind === 'short-stub-series') {
      movementType = el.kind.includes('stub') ? 'stub' : 'series';
      const abcd = evaluateMatchingElementAbcd(el, centerFrequencyHz);
      const deltaZ = abcd ? abcd.b : complex(0, 0);
      for (let s = 0; s <= MAX_PATH_SAMPLES; s += 1) {
        const frac = s / MAX_PATH_SAMPLES;
        const zi = complex(currentZ.re + deltaZ.re * frac, currentZ.im + deltaZ.im * frac);
        const sc = toSmithCoordSafe(zi, z0Ohm);
        pathPoints.push({ x: sc.x, y: sc.y, impedance: zi });
      }
      nextZ = complexAdd(currentZ, deltaZ);
    } else if (el.kind === 'shunt-r' || el.kind === 'shunt-l' || el.kind === 'shunt-c' || el.kind === 'open-stub-shunt' || el.kind === 'short-stub-shunt') {
      movementType = el.kind.includes('stub') ? 'stub' : 'shunt';
      const currentY = complexDiv(complex(1, 0), currentZ) ?? complex(0, 0);
      const abcd = evaluateMatchingElementAbcd(el, centerFrequencyHz);
      const deltaY = abcd ? abcd.c : complex(0, 0);
      for (let s = 0; s <= MAX_PATH_SAMPLES; s += 1) {
        const frac = s / MAX_PATH_SAMPLES;
        const yi = complex(currentY.re + deltaY.re * frac, currentY.im + deltaY.im * frac);
        const zi = complexDiv(complex(1, 0), yi);
        if (zi) {
          const sc = toSmithCoordSafe(zi, z0Ohm);
          pathPoints.push({ x: sc.x, y: sc.y, impedance: zi });
        }
      }
      const finalY = complexAdd(currentY, deltaY);
      nextZ = complexDiv(complex(1, 0), finalY) ?? currentZ;
    } else if (el.kind === 'tx-line') {
      movementType = 'tx-line';
      const zc = el.characteristicImpedanceOhm ?? z0Ohm;
      const vf = el.velocityFactor ?? DEFAULT_VELOCITY_FACTOR;
      const totalLengthM = el.lengthM ?? stubPhysicalLengthM(el.electricalLengthDeg ?? 0, centerFrequencyHz, vf);
      for (let s = 0; s <= MAX_PATH_SAMPLES; s += 1) {
        const frac = s / MAX_PATH_SAMPLES;
        const zi =
          evaluateLosslessLineSection(zc, totalLengthM * frac, centerFrequencyHz, vf, currentZ) ??
          currentZ;
        const sc = toSmithCoordSafe(zi, z0Ohm);
        pathPoints.push({ x: sc.x, y: sc.y, impedance: zi });
      }
      nextZ =
        evaluateLosslessLineSection(zc, totalLengthM, centerFrequencyHz, vf, currentZ) ??
        currentZ;
    }

    const norm = complexDiv(nextZ, z0) ?? complex(0, 0);
    const gamma = computeGeneralizedReflection(nextZ, z0) ?? complex(1, 0);
    const smith = toSmithCoordSafe(nextZ, z0Ohm);
    steps.push({
      stepIndex: i + 1,
      elementId: el.id,
      elementKind: el.kind,
      description: `${el.label}: ${describeMatchingElement(el)} (ω=${(omega / 1e9).toFixed(2)} Grad/s)`,
      movementType,
      impedanceAfter: nextZ,
      normalizedImpedanceAfter: norm,
      gammaAfter: gamma,
      smithAfter: smith,
      pathPoints,
    });
    currentZ = nextZ;
  }

  return steps;
}

// ── Candidate Builder & Independent ABCD Verification ────────────────

function finalizeCandidate(params: {
  id: string;
  family: MatchingNetworkCandidate['family'];
  topology: MatchingTopologyKind;
  responseKind: MatchingNetworkCandidate['responseKind'];
  label: string;
  elementsSourceToLoad: MatchingElement[];
  request: MatchingSynthesisRequest;
  loadedQ: number | null;
  minimumQ: number | null;
  referencePlaneNote: string;
  notes?: string[];
  extraDiagnostics?: MatchingDiagnostic[];
}): MatchingNetworkCandidate | null {
  const { request, elementsSourceToLoad } = params;
  const f0 = request.centerFrequencyHz;
  const zS = request.sourceImpedance;
  const zL = request.loadImpedance;
  const z0 = request.referenceImpedanceOhm;
  const zTarget = complexConj(zS);

  const abcd = evaluateMatchingNetworkAbcd(elementsSourceToLoad, f0);
  if (!abcd) return null;

  const zIn = computeInputImpedanceFromAbcd(abcd, zL);
  const zOut = computeOutputImpedanceFromAbcd(abcd, zS);
  if (!zIn || !zOut) return null;

  const sRes = abcdToS(abcd, z0);
  const s11Z0 = sRes.ok ? sRes.value.s11 : complex(1, 0);
  const gammaMatch = computeGeneralizedReflection(zIn, zS);
  if (!gammaMatch) return null;
  const gammaMatchMag = complexMag(gammaMatch);
  const residualOhm = complexMag(complexSub(zIn, zTarget));
  const isIdealMatch = gammaMatchMag < 1e-3 || residualOhm < 0.05;
  const isLossless = elementsSourceToLoad.every((el) => el.isLossless);
  const violations = evaluateConstraints(elementsSourceToLoad, request.constraints);
  const transformSteps = buildTransformSteps(elementsSourceToLoad, zL, z0, f0);

  const diagnostics: MatchingDiagnostic[] = [...(params.extraDiagnostics ?? [])];
  if (!isIdealMatch) {
    diagnostics.push({
      severity: 'warning',
      code: 'NON_IDEAL_MATCH',
      message: `Verified |Γ_match| = ${gammaMatchMag.toFixed(4)} (residual ${residualOhm.toFixed(3)} Ω).`,
    });
  }
  if (violations.length > 0) {
    diagnostics.push({
      severity: 'warning',
      code: 'CONSTRAINT_VIOLATION',
      message: `${violations.length} component constraint violation(s).`,
      detail: violations.join('; '),
    });
  }

  const summary =
    elementsSourceToLoad.length > 0
      ? elementsSourceToLoad.map((e) => `${e.label} ${describeMatchingElement(e)}`).join(' → ')
      : 'Direct connection (already matched)';

  return {
    id: params.id,
    family: params.family,
    topology: params.topology,
    responseKind: params.responseKind,
    label: params.label,
    summary,
    centerFrequencyHz: f0,
    referenceImpedanceOhm: z0,
    sourceImpedance: zS,
    loadImpedance: zL,
    targetInputImpedance: zTarget,
    elements: elementsSourceToLoad,
    inputImpedance: zIn,
    outputImpedance: zOut,
    gammaMatch,
    gammaMatchMag,
    s11Z0,
    returnLossDb: reflectionToReturnLossDb(gammaMatchMag),
    vswr: reflectionToVswr(gammaMatchMag),
    loadedQ: params.loadedQ,
    minimumQ: params.minimumQ,
    residualOhm,
    isLossless,
    isIdealMatch,
    meetsConstraints: violations.length === 0,
    constraintViolations: violations,
    transformSteps,
    referencePlaneNote: params.referencePlaneNote,
    notes: params.notes ?? [],
    diagnostics,
  };
}

// ── L-Network Synthesis (General Complex Z_S and Z_L) ────────────────

function classifyResponseKind(elements: readonly MatchingElement[]): 'lowpass' | 'highpass' | 'stub-line' {
  const hasSeriesL = elements.some((e) => e.kind === 'series-l');
  const hasShuntC = elements.some((e) => e.kind === 'shunt-c');
  const hasSeriesC = elements.some((e) => e.kind === 'series-c');
  const hasShuntL = elements.some((e) => e.kind === 'shunt-l');
  if (hasSeriesL && hasShuntC && !hasSeriesC && !hasShuntL) return 'lowpass';
  if (hasSeriesC && hasShuntL && !hasSeriesL && !hasShuntC) return 'highpass';
  return hasSeriesL || hasShuntC ? 'lowpass' : 'highpass';
}

function synthesizeLNetworks(
  req: MatchingSynthesisRequest,
  infeasible: Array<{ topology: MatchingTopologyKind; reason: string }>
): MatchingNetworkCandidate[] {
  const candidates: MatchingNetworkCandidate[] = [];
  const f0 = req.centerFrequencyHz;
  const zS = req.sourceImpedance;
  const zL = req.loadImpedance;
  const rS = zS.re;
  const xS = zS.im;
  const rL = zL.re;
  const xL = zL.im;

  const yL = complexDiv(complex(1, 0), zL);
  const yS = complexDiv(complex(1, 0), zS);
  if (!yL || !yS) return candidates;
  const gL = yL.re;
  const bL = yL.im;
  const gS = yS.re;
  const bS = yS.im;

  // Topology 1: Shunt-first (shunt B_p across Z_L, then series X_s toward Z_S)
  // Feasible iff G_L * R_S <= 1 (equivalently R_L,eq = 1/G_L >= R_S)
  if (req.topologyFilter === 'all' || req.topologyFilter === 'l' || req.topologyFilter === 'l-shunt-first') {
    const rad = gL / rS - gL * gL;
    if (rad < -MATCH_RESISTANCE_TOL) {
      infeasible.push({
        topology: 'l-shunt-first',
        reason: `Shunt-first L network cannot match passively: R_L,eq = ${(1 / gL).toFixed(2)} Ω < R_S = ${rS.toFixed(2)} Ω (requires R_L,eq ≥ R_S). Use series-first topology.`,
      });
    } else {
      const sqrtRad = Math.sqrt(Math.max(0, rad));
      const b1Roots = sqrtRad <= ZERO_TOL ? [0] : [sqrtRad, -sqrtRad];
      const qVal = gL > ZERO_TOL ? Math.abs(sqrtRad / gL) : 0;

      b1Roots.forEach((b1, idx) => {
        const bP = b1 - bL;
        const z1Den = gL * gL + b1 * b1;
        const x1 = -b1 / z1Den;
        const xS_el = -xS - x1;

        const elSeries = createReactiveSeriesElement(`l-sf-${idx}-ser`, xS_el, f0, 'Series (source)');
        const elShunt = createReactiveShuntElement(`l-sf-${idx}-sh`, bP, f0, 'Shunt (load)');
        const elements = [elSeries, elShunt].filter((e): e is MatchingElement => e !== null);
        if (elements.length === 0) {
          // Already conjugate matched
          const c = finalizeCandidate({
            id: `l-shunt-first-direct-${idx}`,
            family: 'l',
            topology: 'l-shunt-first',
            responseKind: 'lowpass',
            label: 'Direct Match (No Elements Needed)',
            elementsSourceToLoad: [],
            request: req,
            loadedQ: 0,
            minimumQ: 0,
            referencePlaneNote: 'Source and load are already conjugate matched at f0.',
          });
          if (c) candidates.push(c);
          return;
        }
        const resp = classifyResponseKind(elements);
        const c = finalizeCandidate({
          id: `l-shunt-first-${resp}-${idx}`,
          family: 'l',
          topology: 'l-shunt-first',
          responseKind: resp,
          label: `L-Network Shunt-First (${resp === 'lowpass' ? 'Low-Pass' : 'High-Pass'} #${idx + 1})`,
          elementsSourceToLoad: elements,
          request: req,
          loadedQ: qVal,
          minimumQ: qVal,
          referencePlaneNote: 'Element order: Source → Series element → Shunt element across Load.',
          notes: [
            `Exact shunt-at-load solution: B_p = ${bP.toExponential(3)} S, X_s = ${xS_el.toFixed(3)} Ω.`,
            resp === 'lowpass'
              ? 'Passes DC and attenuates high-frequency harmonics.'
              : 'Blocks DC and attenuates low-frequency interference.',
          ],
        });
        if (c && c.isIdealMatch) candidates.push(c);
      });
    }
  }

  // Topology 2: Series-first (series X_s in series with Z_L, then shunt B_p toward Z_S)
  // Feasible iff R_L * G_S <= 1 (equivalently R_L <= 1/G_S = R_S,eq)
  if (req.topologyFilter === 'all' || req.topologyFilter === 'l' || req.topologyFilter === 'l-series-first') {
    const rad = rL / gS - rL * rL;
    if (rad < -MATCH_RESISTANCE_TOL) {
      infeasible.push({
        topology: 'l-series-first',
        reason: `Series-first L network cannot match passively: R_L = ${rL.toFixed(2)} Ω > R_S,eq = ${(1 / gS).toFixed(2)} Ω (requires R_L ≤ R_S,eq). Use shunt-first topology.`,
      });
    } else {
      const sqrtRad = Math.sqrt(Math.max(0, rad));
      const x1Roots = sqrtRad <= ZERO_TOL ? [0] : [sqrtRad, -sqrtRad];
      const qVal = rL > ZERO_TOL ? Math.abs(sqrtRad / rL) : 0;

      x1Roots.forEach((x1, idx) => {
        const xS_el = x1 - xL;
        const y1Den = rL * rL + x1 * x1;
        const b1 = -x1 / y1Den;
        const bP = -bS - b1;

        const elShunt = createReactiveShuntElement(`l-srf-${idx}-sh`, bP, f0, 'Shunt (source)');
        const elSeries = createReactiveSeriesElement(`l-srf-${idx}-ser`, xS_el, f0, 'Series (load)');
        const elements = [elShunt, elSeries].filter((e): e is MatchingElement => e !== null);
        if (elements.length === 0) return;

        const resp = classifyResponseKind(elements);
        const c = finalizeCandidate({
          id: `l-series-first-${resp}-${idx}`,
          family: 'l',
          topology: 'l-series-first',
          responseKind: resp,
          label: `L-Network Series-First (${resp === 'lowpass' ? 'Low-Pass' : 'High-Pass'} #${idx + 1})`,
          elementsSourceToLoad: elements,
          request: req,
          loadedQ: qVal,
          minimumQ: qVal,
          referencePlaneNote: 'Element order: Source → Shunt element → Series element into Load.',
          notes: [
            `Exact series-at-load solution: X_s = ${xS_el.toFixed(3)} Ω, B_p = ${bP.toExponential(3)} S.`,
            resp === 'lowpass'
              ? 'Passes DC and attenuates high-frequency harmonics.'
              : 'Blocks DC and attenuates low-frequency interference.',
          ],
        });
        if (c && c.isIdealMatch) candidates.push(c);
      });
    }
  }

  return candidates;
}

// ── Pi and T Network Synthesis (Target Loaded Q) ─────────────────────

function synthesizePiNetworks(
  req: MatchingSynthesisRequest,
  infeasible: Array<{ topology: MatchingTopologyKind; reason: string }>
): MatchingNetworkCandidate[] {
  const candidates: MatchingNetworkCandidate[] = [];
  const f0 = req.centerFrequencyHz;
  const zS = req.sourceImpedance;
  const zL = req.loadImpedance;
  const yL = complexDiv(complex(1, 0), zL);
  const yS = complexDiv(complex(1, 0), zS);
  if (!yL || !yS) return candidates;
  const gL = yL.re;
  const bL = yL.im;
  const gS = yS.re;
  const bS = yS.im;

  const rLeq = 1 / gL;
  const rSeq = 1 / gS;
  const rMax = Math.max(rLeq, rSeq);
  const rMin = Math.min(rLeq, rSeq);
  const qMin = Math.sqrt(Math.max(0, rMax / rMin - 1));
  const targetQ = req.targetQ ?? Math.max(3, qMin + DEFAULT_TARGET_Q_OFFSET);

  if (targetQ <= qMin + 1e-6) {
    const reason = `Pi network requires target Q > Q_min = ${qMin.toFixed(3)} (requested Q = ${targetQ.toFixed(3)}).`;
    if (req.topologyFilter === 'all' || req.topologyFilter === 'pi' || req.topologyFilter === 'pi-lowpass') {
      infeasible.push({ topology: 'pi-lowpass', reason });
    }
    if (req.topologyFilter === 'all' || req.topologyFilter === 'pi' || req.topologyFilter === 'pi-highpass') {
      infeasible.push({ topology: 'pi-highpass', reason });
    }
    return candidates;
  }

  // Virtual intermediate resistance R_v < min(R_S,eq, R_L,eq)
  const rV = rMax / (1 + targetQ * targetQ);
  const qL = Math.sqrt(Math.max(0, rLeq / rV - 1));
  const qS = Math.sqrt(Math.max(0, rSeq / rV - 1));

  // Two symmetric branches: low-pass (C-L-C) and high-pass (L-C-L)
  const modes: Array<{ topology: 'pi-lowpass' | 'pi-highpass'; label: string; sign: 1 | -1 }> = [
    { topology: 'pi-lowpass', label: 'Pi-Network (Low-Pass C-L-C)', sign: 1 },
    { topology: 'pi-highpass', label: 'Pi-Network (High-Pass L-C-L)', sign: -1 },
  ];

  for (const mode of modes) {
    if (req.topologyFilter !== 'all' && req.topologyFilter !== 'pi' && req.topologyFilter !== mode.topology) {
      continue;
    }
    // Load side: shunt B_load brings Y_L to virtual resistance R_v in series with ±j·Q_L·R_v
    const bLoad = mode.sign * qL * gL - bL;
    // Source side: shunt B_source brings Y2 to Y_S* = G_S - j·B_S
    const bSource = mode.sign * qS * gS - bS;
    // Series middle reactance cancels both virtual reactances
    const xMid = mode.sign * (qL + qS) * rV;

    const elShuntSource = createReactiveShuntElement(`${mode.topology}-sh-src`, bSource, f0, 'Shunt (source)');
    const elSeriesMid = createReactiveSeriesElement(`${mode.topology}-ser-mid`, xMid, f0, 'Series (center)');
    const elShuntLoad = createReactiveShuntElement(`${mode.topology}-sh-load`, bLoad, f0, 'Shunt (load)');
    const elements = [elShuntSource, elSeriesMid, elShuntLoad].filter(
      (e): e is MatchingElement => e !== null
    );
    if (elements.length === 0) continue;

    const c = finalizeCandidate({
      id: `${mode.topology}-q${targetQ.toFixed(2)}`,
      family: 'pi',
      topology: mode.topology,
      responseKind: mode.topology === 'pi-lowpass' ? 'lowpass' : 'highpass',
      label: `${mode.label} · Q=${targetQ.toFixed(2)}`,
      elementsSourceToLoad: elements,
      request: req,
      loadedQ: targetQ,
      minimumQ: qMin,
      referencePlaneNote: 'Element order: Source → Shunt (source) → Series (center) → Shunt (load) → Load.',
      notes: [
        `Virtual resistance R_v = ${rV.toFixed(3)} Ω (Q_L = ${qL.toFixed(2)}, Q_S = ${qS.toFixed(2)}, Q_min = ${qMin.toFixed(2)}).`,
        'Three-element topology allows independent loaded Q selection for bandwidth and harmonic control.',
      ],
    });
    if (c && c.isIdealMatch) {
      candidates.push(c);
    } else {
      infeasible.push({
        topology: mode.topology,
        reason: `Calculated ${mode.label} did not satisfy passive verification for the given reactive source/load.`,
      });
    }
  }

  return candidates;
}

function synthesizeTNetworks(
  req: MatchingSynthesisRequest,
  infeasible: Array<{ topology: MatchingTopologyKind; reason: string }>
): MatchingNetworkCandidate[] {
  const candidates: MatchingNetworkCandidate[] = [];
  const f0 = req.centerFrequencyHz;
  const zS = req.sourceImpedance;
  const zL = req.loadImpedance;
  const rS = zS.re;
  const xS = zS.im;
  const rL = zL.re;
  const xL = zL.im;

  const rMax = Math.max(rL, rS);
  const rMin = Math.min(rL, rS);
  const qMin = Math.sqrt(Math.max(0, rMax / rMin - 1));
  const targetQ = req.targetQ ?? Math.max(3, qMin + DEFAULT_TARGET_Q_OFFSET);

  if (targetQ <= qMin + 1e-6) {
    const reason = `T network requires target Q > Q_min = ${qMin.toFixed(3)} (requested Q = ${targetQ.toFixed(3)}).`;
    if (req.topologyFilter === 'all' || req.topologyFilter === 't' || req.topologyFilter === 't-lowpass') {
      infeasible.push({ topology: 't-lowpass', reason });
    }
    if (req.topologyFilter === 'all' || req.topologyFilter === 't' || req.topologyFilter === 't-highpass') {
      infeasible.push({ topology: 't-highpass', reason });
    }
    return candidates;
  }

  // Virtual intermediate resistance R_v > max(R_S, R_L)
  const rV = rMin * (1 + targetQ * targetQ);
  const qL = Math.sqrt(Math.max(0, rV / rL - 1));
  const qS = Math.sqrt(Math.max(0, rV / rS - 1));

  const modes: Array<{ topology: 't-lowpass' | 't-highpass'; label: string; sign: 1 | -1 }> = [
    { topology: 't-lowpass', label: 'T-Network (Low-Pass L-C-L)', sign: 1 },
    { topology: 't-highpass', label: 'T-Network (High-Pass C-L-C)', sign: -1 },
  ];

  for (const mode of modes) {
    if (req.topologyFilter !== 'all' && req.topologyFilter !== 't' && req.topologyFilter !== mode.topology) {
      continue;
    }
    // Load side: series X_load absorbs Z_L reactance and adds ±Q_L·R_L
    const xLoad = mode.sign * qL * rL - xL;
    // Source side: series X_source absorbs Z_S* reactance and adds ±Q_S·R_S
    const xSource = mode.sign * qS * rS - xS;
    // Center shunt susceptance cancels both parallel branches from virtual R_v
    const bMid = (mode.sign * (qL + qS)) / rV;

    const elSeriesSource = createReactiveSeriesElement(`${mode.topology}-ser-src`, xSource, f0, 'Series (source)');
    const elShuntMid = createReactiveShuntElement(`${mode.topology}-sh-mid`, bMid, f0, 'Shunt (center)');
    const elSeriesLoad = createReactiveSeriesElement(`${mode.topology}-ser-load`, xLoad, f0, 'Series (load)');
    const elements = [elSeriesSource, elShuntMid, elSeriesLoad].filter(
      (e): e is MatchingElement => e !== null
    );
    if (elements.length === 0) continue;

    const c = finalizeCandidate({
      id: `${mode.topology}-q${targetQ.toFixed(2)}`,
      family: 't',
      topology: mode.topology,
      responseKind: mode.topology === 't-lowpass' ? 'lowpass' : 'highpass',
      label: `${mode.label} · Q=${targetQ.toFixed(2)}`,
      elementsSourceToLoad: elements,
      request: req,
      loadedQ: targetQ,
      minimumQ: qMin,
      referencePlaneNote: 'Element order: Source → Series (source) → Shunt (center) → Series (load) → Load.',
      notes: [
        `Virtual resistance R_v = ${rV.toFixed(3)} Ω (Q_L = ${qL.toFixed(2)}, Q_S = ${qS.toFixed(2)}, Q_min = ${qMin.toFixed(2)}).`,
        'T topology is well suited for low-to-low impedance transforms requiring controlled Q.',
      ],
    });
    if (c && c.isIdealMatch) {
      candidates.push(c);
    } else {
      infeasible.push({
        topology: mode.topology,
        reason: `Calculated ${mode.label} did not satisfy passive verification for the given reactive source/load.`,
      });
    }
  }

  return candidates;
}

// ── Transmission-Line & Single-Stub Matching (Reusing transmissionLine.ts) ─

function normalizeDegHalfWave(deg: number): number {
  let d = deg % 180;
  if (d < 0) d += 180;
  if (Math.abs(d - 180) < 1e-9) d = 0;
  return d;
}

function solveQuadraticReal(a: number, b: number, c: number): number[] {
  if (Math.abs(a) <= 1e-12) {
    if (Math.abs(b) <= 1e-12) return [];
    return [-c / b];
  }
  const disc = b * b - 4 * a * c;
  if (disc < -1e-10) return [];
  if (disc <= 1e-10) return [-b / (2 * a)];
  const sqrtD = Math.sqrt(disc);
  return [(-b + sqrtD) / (2 * a), (-b - sqrtD) / (2 * a)];
}

function synthesizeStubNetworks(
  req: MatchingSynthesisRequest,
  infeasible: Array<{ topology: MatchingTopologyKind; reason: string }>
): MatchingNetworkCandidate[] {
  const candidates: MatchingNetworkCandidate[] = [];
  const f0 = req.centerFrequencyHz;
  const zC = req.lineCharacteristicImpedanceOhm ?? req.referenceImpedanceOhm;
  const vf = req.velocityFactor ?? DEFAULT_VELOCITY_FACTOR;
  const zS = req.sourceImpedance;
  const zL = req.loadImpedance;

  const yS = complexDiv(complex(1, 0), zS);
  if (!yS) return candidates;
  const gS = yS.re;
  const bS = yS.im;

  // ── Single SHUNT stub (Load → tx-line d → shunt stub → Source) ─────
  // Find t = tan(βd) such that Re(Y_line(d)) = G_S
  // Using Pozar general formula normalized to Z_C (g_target = G_S * Z_C):
  const wantsShuntOpen =
    req.topologyFilter === 'all' || req.topologyFilter === 'stub' || req.topologyFilter === 'shunt-stub-open';
  const wantsShuntShort =
    req.topologyFilter === 'all' || req.topologyFilter === 'stub' || req.topologyFilter === 'shunt-stub-short';

  if (wantsShuntOpen || wantsShuntShort) {
    const rLn = zL.re / zC;
    const xLn = zL.im / zC;
    const gTarget = gS * zC;
    // Exact equation for Re(Y_in(d) * Z_C) = gTarget:
    //   a·t² + b·t + c = 0
    // where a = gTarget * (1 + rLn^2 + xLn^2) - 2*xLn*gTarget? No, derive cleanly:
    //   Z_in/Z_C = (r + j(x + t)) / ((1 - x*t) + j(r*t))
    //   Y_in*Z_C = ((1 - x*t) + j(r*t)) / (r + j(x + t))
    //   Re(Y_in*Z_C) = [r*(1 - x*t) + r*t*(x + t)] / [r^2 + (x + t)^2]
    //                = r*(1 + t^2) / [r^2 + x^2 + 2*x*t + t^2] = gTarget
    //   => (r - gTarget)*t^2 - 2*gTarget*x*t + (r - gTarget*(r^2 + x^2)) = 0
    const a = rLn - gTarget;
    const b = -2 * gTarget * xLn;
    const c = rLn - gTarget * (rLn * rLn + xLn * xLn);
    const tRoots = solveQuadraticReal(a, b, c);

    if (tRoots.length === 0) {
      const reason = `Single shunt stub with Z_C=${zC} Ω has no real line-length solution for this load/source pair.`;
      if (wantsShuntOpen) infeasible.push({ topology: 'shunt-stub-open', reason });
      if (wantsShuntShort) infeasible.push({ topology: 'shunt-stub-short', reason });
    } else {
      tRoots.forEach((t, idx) => {
        const dDeg = normalizeDegHalfWave((Math.atan(t) * 180) / Math.PI);
        const dLenM = stubPhysicalLengthM(dDeg, f0, vf);
        // Independently evaluate line input impedance using analyzeTransmissionLine()
        const zAfterLine = evaluateLosslessLineSection(zC, dLenM, f0, vf, zL);
        if (!zAfterLine) return;
        const yAfterLine = complexDiv(complex(1, 0), zAfterLine);
        if (!yAfterLine) return;
        // Required shunt stub susceptance to reach Y_S* = G_S - j·B_S
        const bStub = -bS - yAfterLine.im;
        const bStubNorm = bStub * zC;

        if (wantsShuntOpen) {
          // Open shunt stub: b_norm = tan(β·l_s)
          const lsDeg = normalizeDegHalfWave((Math.atan(bStubNorm) * 180) / Math.PI);
          const lsLenM = stubPhysicalLengthM(lsDeg, f0, vf);
          const stubEl: MatchingElement = {
            id: `sh-open-stub-${idx}`,
            kind: 'open-stub-shunt',
            label: 'Open Shunt Stub',
            characteristicImpedanceOhm: zC,
            electricalLengthDeg: lsDeg,
            electricalLengthWavelengths: lsDeg / 360,
            velocityFactor: vf,
            lengthM: lsLenM,
            placement: 'Shunt (source side)',
            isLossless: true,
          };
          const lineEl: MatchingElement = {
            id: `sh-open-line-${idx}`,
            kind: 'tx-line',
            label: 'Series Line d',
            characteristicImpedanceOhm: zC,
            electricalLengthDeg: dDeg,
            electricalLengthWavelengths: dDeg / 360,
            velocityFactor: vf,
            lengthM: dLenM,
            placement: 'Between Load & Stub',
            isLossless: true,
          };
          const cand = finalizeCandidate({
            id: `shunt-stub-open-${idx}`,
            family: 'stub',
            topology: 'shunt-stub-open',
            responseKind: 'stub-line',
            label: `Shunt Open Stub (#${idx + 1}: d=${dDeg.toFixed(1)}°, lₛ=${lsDeg.toFixed(1)}°)`,
            elementsSourceToLoad: [stubEl, lineEl],
            request: req,
            loadedQ: null,
            minimumQ: null,
            referencePlaneNote: `Load plane → series lossless line (d = ${dDeg.toFixed(2)}° = ${(dDeg / 360).toFixed(4)}λ) → open shunt stub (lₛ = ${lsDeg.toFixed(2)}° = ${(lsDeg / 360).toFixed(4)}λ) → Source.`,
            notes: [
              `Verified via analyzeTransmissionLine() at Z_C=${zC} Ω, v_f=${vf}.`,
              `Physical lengths at ${formatFrequencyHz(f0)}: d = ${(dLenM * 1000).toFixed(2)} mm, lₛ = ${(lsLenM * 1000).toFixed(2)} mm.`,
            ],
          });
          if (cand && cand.isIdealMatch) candidates.push(cand);
        }

        if (wantsShuntShort) {
          // Short shunt stub: b_norm = -cot(β·l_s) => tan(β·l_s) = -1 / b_norm
          const lsDeg =
            Math.abs(bStubNorm) <= ZERO_TOL
              ? 90
              : normalizeDegHalfWave((Math.atan(-1 / bStubNorm) * 180) / Math.PI);
          const lsLenM = stubPhysicalLengthM(lsDeg, f0, vf);
          const stubEl: MatchingElement = {
            id: `sh-short-stub-${idx}`,
            kind: 'short-stub-shunt',
            label: 'Short Shunt Stub',
            characteristicImpedanceOhm: zC,
            electricalLengthDeg: lsDeg,
            electricalLengthWavelengths: lsDeg / 360,
            velocityFactor: vf,
            lengthM: lsLenM,
            placement: 'Shunt (source side)',
            isLossless: true,
          };
          const lineEl: MatchingElement = {
            id: `sh-short-line-${idx}`,
            kind: 'tx-line',
            label: 'Series Line d',
            characteristicImpedanceOhm: zC,
            electricalLengthDeg: dDeg,
            electricalLengthWavelengths: dDeg / 360,
            velocityFactor: vf,
            lengthM: dLenM,
            placement: 'Between Load & Stub',
            isLossless: true,
          };
          const cand = finalizeCandidate({
            id: `shunt-stub-short-${idx}`,
            family: 'stub',
            topology: 'shunt-stub-short',
            responseKind: 'stub-line',
            label: `Shunt Short Stub (#${idx + 1}: d=${dDeg.toFixed(1)}°, lₛ=${lsDeg.toFixed(1)}°)`,
            elementsSourceToLoad: [stubEl, lineEl],
            request: req,
            loadedQ: null,
            minimumQ: null,
            referencePlaneNote: `Load plane → series lossless line (d = ${dDeg.toFixed(2)}° = ${(dDeg / 360).toFixed(4)}λ) → short-circuit shunt stub (lₛ = ${lsDeg.toFixed(2)}° = ${(lsDeg / 360).toFixed(4)}λ) → Source.`,
            notes: [
              `Verified via analyzeTransmissionLine() at Z_C=${zC} Ω, v_f=${vf}.`,
              `Physical lengths at ${formatFrequencyHz(f0)}: d = ${(dLenM * 1000).toFixed(2)} mm, lₛ = ${(lsLenM * 1000).toFixed(2)} mm.`,
            ],
          });
          if (cand && cand.isIdealMatch) candidates.push(cand);
        }
      });
    }
  }

  // ── Single SERIES stub (Load → tx-line d → series stub → Source) ────
  // Dual equation: Re(Z_line(d) / Z_C) = R_S / Z_C = rTarget
  const wantsSeriesOpen =
    req.topologyFilter === 'all' || req.topologyFilter === 'stub' || req.topologyFilter === 'series-stub-open';
  const wantsSeriesShort =
    req.topologyFilter === 'all' || req.topologyFilter === 'stub' || req.topologyFilter === 'series-stub-short';

  if (wantsSeriesOpen || wantsSeriesShort) {
    const yL = complexDiv(complex(1, 0), zL);
    if (yL) {
      const gLn = yL.re * zC;
      const bLn = yL.im * zC;
      const rTarget = zS.re / zC;
      const a = gLn - rTarget;
      const b = -2 * rTarget * bLn;
      const c = gLn - rTarget * (gLn * gLn + bLn * bLn);
      const tRoots = solveQuadraticReal(a, b, c);

      if (tRoots.length === 0) {
        const reason = `Single series stub with Z_C=${zC} Ω has no real line-length solution for this load/source pair.`;
        if (wantsSeriesOpen) infeasible.push({ topology: 'series-stub-open', reason });
        if (wantsSeriesShort) infeasible.push({ topology: 'series-stub-short', reason });
      } else {
        tRoots.forEach((t, idx) => {
          const dDeg = normalizeDegHalfWave((Math.atan(t) * 180) / Math.PI);
          const dLenM = stubPhysicalLengthM(dDeg, f0, vf);
          const zAfterLine = evaluateLosslessLineSection(zC, dLenM, f0, vf, zL);
          if (!zAfterLine) return;
          // Required series stub reactance to hit Z_S* = R_S - j·X_S
          const xStub = -zS.im - zAfterLine.im;
          const xStubNorm = xStub / zC;

          if (wantsSeriesShort) {
            // Short series stub: x_norm = tan(β·l_s)
            const lsDeg = normalizeDegHalfWave((Math.atan(xStubNorm) * 180) / Math.PI);
            const lsLenM = stubPhysicalLengthM(lsDeg, f0, vf);
            const stubEl: MatchingElement = {
              id: `sr-short-stub-${idx}`,
              kind: 'short-stub-series',
              label: 'Short Series Stub',
              characteristicImpedanceOhm: zC,
              electricalLengthDeg: lsDeg,
              electricalLengthWavelengths: lsDeg / 360,
              velocityFactor: vf,
              lengthM: lsLenM,
              placement: 'Series (source side)',
              isLossless: true,
            };
            const lineEl: MatchingElement = {
              id: `sr-short-line-${idx}`,
              kind: 'tx-line',
              label: 'Series Line d',
              characteristicImpedanceOhm: zC,
              electricalLengthDeg: dDeg,
              electricalLengthWavelengths: dDeg / 360,
              velocityFactor: vf,
              lengthM: dLenM,
              placement: 'Between Load & Stub',
              isLossless: true,
            };
            const cand = finalizeCandidate({
              id: `series-stub-short-${idx}`,
              family: 'stub',
              topology: 'series-stub-short',
              responseKind: 'stub-line',
              label: `Series Short Stub (#${idx + 1}: d=${dDeg.toFixed(1)}°, lₛ=${lsDeg.toFixed(1)}°)`,
              elementsSourceToLoad: [stubEl, lineEl],
              request: req,
              loadedQ: null,
              minimumQ: null,
              referencePlaneNote: `Load plane → series lossless line (d = ${dDeg.toFixed(2)}° = ${(dDeg / 360).toFixed(4)}λ) → short-circuit series stub (lₛ = ${lsDeg.toFixed(2)}° = ${(lsDeg / 360).toFixed(4)}λ) → Source.`,
              notes: [
                `Verified via analyzeTransmissionLine() at Z_C=${zC} Ω, v_f=${vf}.`,
                `Physical lengths at ${formatFrequencyHz(f0)}: d = ${(dLenM * 1000).toFixed(2)} mm, lₛ = ${(lsLenM * 1000).toFixed(2)} mm.`,
              ],
            });
            if (cand && cand.isIdealMatch) candidates.push(cand);
          }

          if (wantsSeriesOpen) {
            // Open series stub: x_norm = -cot(β·l_s) => tan(β·l_s) = -1 / x_norm
            const lsDeg =
              Math.abs(xStubNorm) <= ZERO_TOL
                ? 90
                : normalizeDegHalfWave((Math.atan(-1 / xStubNorm) * 180) / Math.PI);
            const lsLenM = stubPhysicalLengthM(lsDeg, f0, vf);
            const stubEl: MatchingElement = {
              id: `sr-open-stub-${idx}`,
              kind: 'open-stub-series',
              label: 'Open Series Stub',
              characteristicImpedanceOhm: zC,
              electricalLengthDeg: lsDeg,
              electricalLengthWavelengths: lsDeg / 360,
              velocityFactor: vf,
              lengthM: lsLenM,
              placement: 'Series (source side)',
              isLossless: true,
            };
            const lineEl: MatchingElement = {
              id: `sr-open-line-${idx}`,
              kind: 'tx-line',
              label: 'Series Line d',
              characteristicImpedanceOhm: zC,
              electricalLengthDeg: dDeg,
              electricalLengthWavelengths: dDeg / 360,
              velocityFactor: vf,
              lengthM: dLenM,
              placement: 'Between Load & Stub',
              isLossless: true,
            };
            const cand = finalizeCandidate({
              id: `series-stub-open-${idx}`,
              family: 'stub',
              topology: 'series-stub-open',
              responseKind: 'stub-line',
              label: `Series Open Stub (#${idx + 1}: d=${dDeg.toFixed(1)}°, lₛ=${lsDeg.toFixed(1)}°)`,
              elementsSourceToLoad: [stubEl, lineEl],
              request: req,
              loadedQ: null,
              minimumQ: null,
              referencePlaneNote: `Load plane → series lossless line (d = ${dDeg.toFixed(2)}° = ${(dDeg / 360).toFixed(4)}λ) → open-circuit series stub (lₛ = ${lsDeg.toFixed(2)}° = ${(lsDeg / 360).toFixed(4)}λ) → Source.`,
              notes: [
                `Verified via analyzeTransmissionLine() at Z_C=${zC} Ω, v_f=${vf}.`,
                `Physical lengths at ${formatFrequencyHz(f0)}: d = ${(dLenM * 1000).toFixed(2)} mm, lₛ = ${(lsLenM * 1000).toFixed(2)} mm.`,
              ],
            });
            if (cand && cand.isIdealMatch) candidates.push(cand);
          }
        });
      }
    }
  }

  return candidates;
}

// ── Main Synthesis Entry Point ───────────────────────────────────────

export function synthesizeMatchingNetworks(
  request: MatchingSynthesisRequest
): MatchingSynthesisResult {
  const diagnostics: MatchingDiagnostic[] = [];
  const infeasibleTopologies: Array<{ topology: MatchingTopologyKind; reason: string }> = [];

  const fail = (code: string, message: string): MatchingSynthesisResult => ({
    ok: false,
    request,
    candidates: [],
    infeasibleTopologies,
    diagnostics: [...diagnostics, { severity: 'error', code, message }],
    assumptions: MATCHING_ASSUMPTIONS,
  });

  if (!isComplexFinite(request.sourceImpedance) || request.sourceImpedance.re <= 0) {
    return fail(
      'INVALID_SOURCE_Z',
      'Source impedance Z_S must be finite with strictly positive real part (R_S > 0 Ω) for passive synthesis.'
    );
  }
  if (!isComplexFinite(request.loadImpedance) || request.loadImpedance.re <= 0) {
    return fail(
      'INVALID_LOAD_Z',
      'Load impedance Z_L must be finite with strictly positive real part (R_L > 0 Ω) for passive synthesis.'
    );
  }
  if (!Number.isFinite(request.referenceImpedanceOhm) || request.referenceImpedanceOhm <= 0) {
    return fail('INVALID_Z0', 'Reference impedance Z0 must be finite and strictly positive (> 0 Ω).');
  }
  if (!Number.isFinite(request.centerFrequencyHz) || request.centerFrequencyHz <= 0) {
    return fail('INVALID_FREQ', 'Operating frequency f0 must be finite and strictly positive (> 0 Hz).');
  }
  if (
    request.targetQ !== undefined &&
    (!Number.isFinite(request.targetQ) || request.targetQ < 0)
  ) {
    return fail('INVALID_Q', 'Target loaded Q must be finite and nonnegative.');
  }
  if (
    request.lineCharacteristicImpedanceOhm !== undefined &&
    (!Number.isFinite(request.lineCharacteristicImpedanceOhm) ||
      request.lineCharacteristicImpedanceOhm <= 0)
  ) {
    return fail('INVALID_LINE_ZC', 'Transmission-line characteristic impedance Z_C must be > 0 Ω.');
  }
  if (
    request.velocityFactor !== undefined &&
    (!Number.isFinite(request.velocityFactor) ||
      request.velocityFactor <= 0 ||
      request.velocityFactor > 1)
  ) {
    return fail('INVALID_VF', 'Velocity factor v_f must lie in (0, 1].');
  }

  // Validate optional component constraint bounds
  const c = request.constraints;
  if (c) {
    if (c.minInductanceH !== undefined && c.minInductanceH < 0) {
      return fail('INVALID_CONSTRAINT', 'Minimum inductance cannot be negative.');
    }
    if (c.maxInductanceH !== undefined && c.maxInductanceH < 0) {
      return fail('INVALID_CONSTRAINT', 'Maximum inductance cannot be negative.');
    }
    if (
      c.minInductanceH !== undefined &&
      c.maxInductanceH !== undefined &&
      c.minInductanceH > c.maxInductanceH
    ) {
      return fail('INVALID_CONSTRAINT', 'Minimum inductance exceeds maximum inductance.');
    }
    if (c.minCapacitanceF !== undefined && c.minCapacitanceF < 0) {
      return fail('INVALID_CONSTRAINT', 'Minimum capacitance cannot be negative.');
    }
    if (c.maxCapacitanceF !== undefined && c.maxCapacitanceF < 0) {
      return fail('INVALID_CONSTRAINT', 'Maximum capacitance cannot be negative.');
    }
    if (
      c.minCapacitanceF !== undefined &&
      c.maxCapacitanceF !== undefined &&
      c.minCapacitanceF > c.maxCapacitanceF
    ) {
      return fail('INVALID_CONSTRAINT', 'Minimum capacitance exceeds maximum capacitance.');
    }
    if (c.minElectricalLengthDeg !== undefined && c.minElectricalLengthDeg < 0) {
      return fail('INVALID_CONSTRAINT', 'Minimum electrical length cannot be negative.');
    }
    if (
      c.minElectricalLengthDeg !== undefined &&
      c.maxElectricalLengthDeg !== undefined &&
      c.minElectricalLengthDeg > c.maxElectricalLengthDeg
    ) {
      return fail('INVALID_CONSTRAINT', 'Minimum electrical length exceeds maximum electrical length.');
    }
  }

  const lCandidates = synthesizeLNetworks(request, infeasibleTopologies);
  const piCandidates = synthesizePiNetworks(request, infeasibleTopologies);
  const tCandidates = synthesizeTNetworks(request, infeasibleTopologies);
  const stubCandidates = synthesizeStubNetworks(request, infeasibleTopologies);

  const candidates = [...lCandidates, ...piCandidates, ...tCandidates, ...stubCandidates];

  if (candidates.length === 0) {
    diagnostics.push({
      severity: 'warning',
      code: 'NO_PASSIVE_SOLUTION',
      message: 'No passive matching solution was found for the selected topology and parameters.',
    });
  } else {
    const constraintRejected = candidates.filter((cand) => !cand.meetsConstraints).length;
    if (constraintRejected > 0) {
      diagnostics.push({
        severity: 'warning',
        code: 'SOME_OUT_OF_BOUNDS',
        message: `${constraintRejected} of ${candidates.length} candidate(s) exceed specified component constraints.`,
      });
    }
  }

  return {
    ok: candidates.length > 0,
    request,
    candidates,
    infeasibleTopologies,
    diagnostics,
    assumptions: MATCHING_ASSUMPTIONS,
  };
}

// ── Frequency-Sweep Evaluation & Matching Bandwidth ──────────────────

export function evaluateMatchingSweep(
  candidate: MatchingNetworkCandidate,
  config: MatchingSweepConfig
): MatchingSweepResult {
  const warnings: string[] = [];
  const maxGammaMag =
    config.maxGammaMag !== undefined && Number.isFinite(config.maxGammaMag) && config.maxGammaMag > 0
      ? config.maxGammaMag
      : Math.pow(10, -config.targetReturnLossDb / 20);

  const gridRes = generateFrequencyGrid({
    startHz: config.startHz,
    stopHz: config.stopHz,
    points: config.points,
    spacing: config.spacing,
  });

  if (!gridRes.ok || !gridRes.value) {
    return {
      ok: false,
      error: gridRes.ok ? 'Unable to generate frequency grid.' : gridRes.error,
      config,
      points: [],
      bandwidth: {
        targetReturnLossDb: config.targetReturnLossDb,
        maxGammaMag,
        centerMatched: false,
        lowerEdgeHz: null,
        upperEdgeHz: null,
        bandwidthHz: null,
        fractionalBandwidthPct: null,
        matchedPointCount: 0,
        totalPointCount: 0,
        bestReturnLossDb: null,
        bestReturnLossHz: null,
      },
      warnings,
    };
  }

  const points: MatchingSweepPoint[] = [];
  let bestRl: number | null = null;
  let bestRlHz: number | null = null;
  let matchedCount = 0;

  for (const fHz of gridRes.value) {
    const abcd = evaluateMatchingNetworkAbcd(candidate.elements, fHz);
    if (!abcd) {
      points.push({
        frequencyHz: fHz,
        sParams: { s11: complex(1, 0), s21: complex(0, 0), s12: complex(0, 0), s22: complex(1, 0) },
        inputImpedance: null,
        outputImpedance: null,
        gammaMatch: null,
        gammaMatchMag: null,
        returnLossDb: null,
        insertionLossDb: null,
        vswr: null,
        transducerGainDb: null,
        smithX: null,
        smithY: null,
        isMatched: false,
      });
      continue;
    }

    const sRes = abcdToS(abcd, candidate.referenceImpedanceOhm);
    const sParams = sRes.ok
      ? sRes.value
      : { s11: complex(1, 0), s21: complex(0, 0), s12: complex(0, 0), s22: complex(1, 0) };
    const zIn = computeInputImpedanceFromAbcd(abcd, candidate.loadImpedance);
    const zOut = computeOutputImpedanceFromAbcd(abcd, candidate.sourceImpedance);
    const gammaMatch = zIn ? computeGeneralizedReflection(zIn, candidate.sourceImpedance) : null;
    const gMag = gammaMatch ? complexMag(gammaMatch) : null;
    const rlDb = gMag !== null ? reflectionToReturnLossDb(gMag) : null;
    const vswr = gMag !== null ? reflectionToVswr(gMag) : null;
    // Transducer gain into load: G_T = 1 - |Γ_match|² (for lossless matching network)
    const pTransmitted = gMag !== null ? Math.max(0, 1 - gMag * gMag) : null;
    const gtDb =
      pTransmitted !== null && pTransmitted > 1e-15
        ? 10 * Math.log10(pTransmitted)
        : pTransmitted === 0
        ? -Infinity
        : null;
    const ilDb = gtDb !== null && Number.isFinite(gtDb) ? -gtDb : null;
    const smith = zIn ? toSmithCoordSafe(zIn, candidate.referenceImpedanceOhm) : null;
    const isMatched = gMag !== null && gMag <= maxGammaMag;

    if (isMatched) matchedCount += 1;
    if (rlDb !== null && (bestRl === null || rlDb > bestRl)) {
      bestRl = rlDb;
      bestRlHz = fHz;
    }

    points.push({
      frequencyHz: fHz,
      sParams,
      inputImpedance: zIn,
      outputImpedance: zOut,
      gammaMatch,
      gammaMatchMag: gMag,
      returnLossDb: rlDb,
      insertionLossDb: ilDb,
      vswr,
      transducerGainDb: gtDb,
      smithX: smith?.x ?? null,
      smithY: smith?.y ?? null,
      isMatched,
    });
  }

  // Locate passband edges contiguous around centerFrequencyHz
  let centerIdx = 0;
  let minDiff = Infinity;
  for (let i = 0; i < points.length; i += 1) {
    const d = Math.abs(points[i].frequencyHz - config.centerFrequencyHz);
    if (d < minDiff) {
      minDiff = d;
      centerIdx = i;
    }
  }
  const centerMatched = points[centerIdx]?.isMatched ?? false;
  let lowerEdgeHz: number | null = null;
  let upperEdgeHz: number | null = null;
  if (centerMatched) {
    let lo = centerIdx;
    while (lo > 0 && points[lo - 1].isMatched) lo -= 1;
    let hi = centerIdx;
    while (hi < points.length - 1 && points[hi + 1].isMatched) hi += 1;
    lowerEdgeHz = points[lo].frequencyHz;
    upperEdgeHz = points[hi].frequencyHz;
    if (lo === 0 || hi === points.length - 1) {
      warnings.push(
        'Passband reaches the edge of the selected frequency sweep; widen the sweep range for true band edges.'
      );
    }
  }

  const bandwidthHz =
    lowerEdgeHz !== null && upperEdgeHz !== null ? upperEdgeHz - lowerEdgeHz : null;
  const fractionalBandwidthPct =
    bandwidthHz !== null && config.centerFrequencyHz > 0
      ? (bandwidthHz / config.centerFrequencyHz) * 100
      : null;

  return {
    ok: true,
    config,
    points,
    bandwidth: {
      targetReturnLossDb: config.targetReturnLossDb,
      maxGammaMag,
      centerMatched,
      lowerEdgeHz,
      upperEdgeHz,
      bandwidthHz,
      fractionalBandwidthPct,
      matchedPointCount: matchedCount,
      totalPointCount: points.length,
      bestReturnLossDb: bestRl,
      bestReturnLossHz: bestRlHz,
    },
    warnings,
  };
}

// ── Bounded Frequency-Band Local Optimization ────────────────────────

function computeWeightedObjective(
  elements: readonly MatchingElement[],
  zSource: ComplexNumber,
  zLoad: ComplexNumber,
  freqsHz: readonly number[],
  weights: readonly number[]
): number {
  let sum = 0;
  for (let i = 0; i < freqsHz.length; i += 1) {
    const abcd = evaluateMatchingNetworkAbcd(elements, freqsHz[i]);
    if (!abcd) return Infinity;
    const zIn = computeInputImpedanceFromAbcd(abcd, zLoad);
    if (!zIn) return Infinity;
    const g = computeGeneralizedReflection(zIn, zSource);
    if (!g) return Infinity;
    const gMag = complexMag(g);
    sum += weights[i] * gMag * gMag;
  }
  return sum;
}

/**
 * Bounded local coordinate pattern search minimizing the weighted sum:
 *   J(x) = Σ w_k · |Γ_in(f_k, x)|²
 * Searches strictly within passive positive bounds (does NOT guarantee global optimality).
 */
export function optimizeMatchingForBand(params: {
  candidate: MatchingNetworkCandidate;
  sweepConfig: MatchingSweepConfig;
  weights?: readonly number[];
  constraints?: MatchingComponentConstraints;
  maxIterations?: number;
}): MatchingOptimizationResult {
  const { candidate, sweepConfig, constraints } = params;
  const maxIter = Math.max(5, Math.min(200, params.maxIterations ?? 40));
  const initialSweep = evaluateMatchingSweep(candidate, sweepConfig);

  if (!initialSweep.ok || initialSweep.points.length === 0) {
    return {
      ok: false,
      error: initialSweep.error ?? 'Invalid frequency sweep for optimization.',
      objectiveDescription: 'J(x) = Σ w_k · |Γ_in(f_k, x)|²',
      objectiveBefore: Infinity,
      objectiveAfter: Infinity,
      iterations: 0,
      improved: false,
      optimizedCandidate: candidate,
      optimizedSweep: initialSweep,
      isGlobalOptimumGuaranteed: false,
      notes: [],
    };
  }

  const freqs = initialSweep.points.map((p) => p.frequencyHz);
  const weights =
    params.weights && params.weights.length === freqs.length
      ? params.weights
      : freqs.map(() => 1 / freqs.length);

  // Extract tunable positive reactive / line-length parameters
  type ParamEntry = { index: number; field: 'inductanceH' | 'capacitanceF' | 'electricalLengthDeg'; min: number; max: number };
  const tunable: ParamEntry[] = [];
  candidate.elements.forEach((el, index) => {
    if (el.inductanceH !== undefined && el.inductanceH > 0) {
      tunable.push({
        index,
        field: 'inductanceH',
        min: Math.max(1e-13, constraints?.minInductanceH ?? el.inductanceH * 0.25),
        max: constraints?.maxInductanceH ?? el.inductanceH * 4,
      });
    } else if (el.capacitanceF !== undefined && el.capacitanceF > 0) {
      tunable.push({
        index,
        field: 'capacitanceF',
        min: Math.max(1e-16, constraints?.minCapacitanceF ?? el.capacitanceF * 0.25),
        max: constraints?.maxCapacitanceF ?? el.capacitanceF * 4,
      });
    } else if (el.electricalLengthDeg !== undefined && el.electricalLengthDeg > 0) {
      tunable.push({
        index,
        field: 'electricalLengthDeg',
        min: Math.max(0.5, constraints?.minElectricalLengthDeg ?? 0.5),
        max: Math.min(179.5, constraints?.maxElectricalLengthDeg ?? 179.5),
      });
    }
  });

  const objBefore = computeWeightedObjective(
    candidate.elements,
    candidate.sourceImpedance,
    candidate.loadImpedance,
    freqs,
    weights
  );

  if (tunable.length === 0) {
    return {
      ok: true,
      objectiveDescription: 'J(x) = Σ w_k · |Γ_in(f_k, x)|²',
      objectiveBefore: objBefore,
      objectiveAfter: objBefore,
      iterations: 0,
      improved: false,
      optimizedCandidate: candidate,
      optimizedSweep: initialSweep,
      isGlobalOptimumGuaranteed: false,
      notes: ['No tunable passive reactive or line-length parameters available for optimization.'],
    };
  }

  let bestElements = candidate.elements.map((e) => ({ ...e }));
  let bestObj = objBefore;
  let stepRel = 0.12;
  let iter = 0;

  while (iter < maxIter && stepRel > 1e-4) {
    let improvedThisRound = false;
    for (const p of tunable) {
      const curVal = bestElements[p.index][p.field] ?? 0;
      const trials =
        p.field === 'electricalLengthDeg'
          ? [curVal + stepRel * 25, curVal - stepRel * 25]
          : [curVal * (1 + stepRel), curVal / (1 + stepRel)];
      for (const rawNext of trials) {
        const clamped = Math.max(p.min, Math.min(p.max, rawNext));
        if (Math.abs(clamped - curVal) <= 1e-18) continue;
        const trialElements = bestElements.map((e, i) => {
          if (i !== p.index) return e;
          if (p.field === 'electricalLengthDeg') {
            const vf = e.velocityFactor ?? DEFAULT_VELOCITY_FACTOR;
            return {
              ...e,
              electricalLengthDeg: clamped,
              electricalLengthWavelengths: clamped / 360,
              lengthM: stubPhysicalLengthM(clamped, candidate.centerFrequencyHz, vf),
            };
          }
          return { ...e, [p.field]: clamped };
        });
        const obj = computeWeightedObjective(
          trialElements,
          candidate.sourceImpedance,
          candidate.loadImpedance,
          freqs,
          weights
        );
        if (obj < bestObj - 1e-12) {
          bestObj = obj;
          bestElements = trialElements;
          improvedThisRound = true;
        }
      }
    }
    if (!improvedThisRound) stepRel *= 0.5;
    iter += 1;
  }

  const req: MatchingSynthesisRequest = {
    sourceImpedance: candidate.sourceImpedance,
    loadImpedance: candidate.loadImpedance,
    referenceImpedanceOhm: candidate.referenceImpedanceOhm,
    centerFrequencyHz: candidate.centerFrequencyHz,
    topologyFilter: candidate.topology,
    constraints,
  };
  const optimizedCandidate =
    finalizeCandidate({
      id: `${candidate.id}-opt`,
      family: candidate.family,
      topology: candidate.topology,
      responseKind: candidate.responseKind,
      label: `${candidate.label} (Band-Optimized)`,
      elementsSourceToLoad: bestElements,
      request: req,
      loadedQ: candidate.loadedQ,
      minimumQ: candidate.minimumQ,
      referencePlaneNote: candidate.referencePlaneNote,
      notes: [
        ...candidate.notes,
        `Local coordinate pattern search reduced J(x) from ${objBefore.toExponential(3)} to ${bestObj.toExponential(3)} over ${iter} iteration(s). Global optimality is NOT guaranteed.`,
      ],
    }) ?? candidate;

  const optimizedSweep = evaluateMatchingSweep(optimizedCandidate, sweepConfig);

  return {
    ok: true,
    objectiveDescription: 'J(x) = Σ w_k · |Γ_in(f_k, x)|²',
    objectiveBefore: objBefore,
    objectiveAfter: bestObj,
    iterations: iter,
    improved: bestObj < objBefore - 1e-12,
    optimizedCandidate,
    optimizedSweep,
    isGlobalOptimumGuaranteed: false,
    notes: [
      'Bounded local optimization adjusts passive element values within constraints to minimize weighted mean-squared reflection over the selected sweep band.',
      'Does not claim global optimality; compare against the original center-frequency analytical match.',
    ],
  };
}

// ── Noise, Gain & Stability Trade-Off Comparison ─────────────────────

/**
 * Compares an active two-port device's original termination (Γ_S, Γ_L) against
 * the termination presented by the selected matching network at `frequencyHz`.
 * Uses existing MogedLab gain, stability, and noise engines without modifying them.
 */
export function compareMatchingTradeoffs(params: {
  candidate: MatchingNetworkCandidate;
  activeDataset: TwoPortDataset | null;
  noiseDataset?: NoiseParameterDataset | null;
  originalSourceGamma: ComplexNumber;
  loadGamma: ComplexNumber;
}): MatchingTradeoffComparison {
  const { candidate, activeDataset, noiseDataset, originalSourceGamma, loadGamma } = params;
  const f0 = candidate.centerFrequencyHz;
  const z0 = candidate.referenceImpedanceOhm;
  const matchedGammaS =
    computeGeneralizedReflection(candidate.inputImpedance, complex(z0, 0)) ?? complex(0, 0);

  if (!activeDataset || activeDataset.points.length === 0) {
    return {
      available: false,
      frequencyHz: f0,
      referenceImpedanceOhm: z0,
      reasonUnavailable: 'Load or select an active two-port S-parameter dataset to evaluate gain, noise, and stability trade-offs.',
      originalGammaS: originalSourceGamma,
      matchedGammaS,
      originalTransducerGainDb: null,
      matchedTransducerGainDb: null,
      originalAvailableGainDb: null,
      matchedAvailableGainDb: null,
      originalOperatingGainDb: null,
      matchedOperatingGainDb: null,
      originalNoiseFigureDb: null,
      matchedNoiseFigureDb: null,
      noiseAvailable: false,
      originalStabilityClass: null,
      matchedStabilityClass: null,
      originalStabilityMargin: null,
      matchedStabilityMargin: null,
      notes: [],
    };
  }

  if (Math.abs(activeDataset.referenceImpedanceOhm - z0) > 1e-6) {
    return {
      available: false,
      frequencyHz: f0,
      referenceImpedanceOhm: z0,
      reasonUnavailable: `Active dataset Z0 (${activeDataset.referenceImpedanceOhm} Ω) does not match matching network Z0 (${z0} Ω).`,
      originalGammaS: originalSourceGamma,
      matchedGammaS,
      originalTransducerGainDb: null,
      matchedTransducerGainDb: null,
      originalAvailableGainDb: null,
      matchedAvailableGainDb: null,
      originalOperatingGainDb: null,
      matchedOperatingGainDb: null,
      originalNoiseFigureDb: null,
      matchedNoiseFigureDb: null,
      noiseAvailable: false,
      originalStabilityClass: null,
      matchedStabilityClass: null,
      originalStabilityMargin: null,
      matchedStabilityMargin: null,
      notes: [],
    };
  }

  // Require strict frequency alignment (never silently interpolate)
  const aligned = findAlignedSParameterPoint(activeDataset, f0, z0);
  if (!aligned.sParams) {
    return {
      available: false,
      frequencyHz: f0,
      referenceImpedanceOhm: z0,
      reasonUnavailable: aligned.note || `Active dataset has no S-parameter point aligned to f0 = ${formatFrequencyHz(f0)} (zero silent interpolation).`,
      originalGammaS: originalSourceGamma,
      matchedGammaS,
      originalTransducerGainDb: null,
      matchedTransducerGainDb: null,
      originalAvailableGainDb: null,
      matchedAvailableGainDb: null,
      originalOperatingGainDb: null,
      matchedOperatingGainDb: null,
      originalNoiseFigureDb: null,
      matchedNoiseFigureDb: null,
      noiseAvailable: false,
      originalStabilityClass: null,
      matchedStabilityClass: null,
      originalStabilityMargin: null,
      matchedStabilityMargin: null,
      notes: [],
    };
  }

  const origGain = evaluateTwoPortGainPoint(f0, z0, aligned.sParams, originalSourceGamma, loadGamma);
  const matchGain = evaluateTwoPortGainPoint(f0, z0, aligned.sParams, matchedGammaS, loadGamma);

  const origStab = analyzeTwoPortStabilityPoint(f0, aligned.sParams, {
    sourceGamma: originalSourceGamma,
    loadGamma,
  });
  const matchStab = analyzeTwoPortStabilityPoint(f0, aligned.sParams, {
    sourceGamma: matchedGammaS,
    loadGamma,
  });

  let origNfDb: number | null = null;
  let matchNfDb: number | null = null;
  let noiseAvailable = false;
  if (
    noiseDataset &&
    noiseDataset.isValid &&
    Math.abs(noiseDataset.referenceImpedanceOhm - z0) <= 1e-6
  ) {
    const nRec = noiseDataset.records.find(
      (r) => Math.abs(r.frequencyHz - f0) <= Math.max(1e-3, f0 * 1e-6)
    );
    if (nRec) {
      noiseAvailable = true;
      origNfDb = evaluateNoiseFigureAtSource(nRec, originalSourceGamma).noiseFigureDb;
      matchNfDb = evaluateNoiseFigureAtSource(nRec, matchedGammaS).noiseFigureDb;
    }
  }

  return {
    available: true,
    frequencyHz: f0,
    referenceImpedanceOhm: z0,
    originalGammaS: originalSourceGamma,
    matchedGammaS,
    originalTransducerGainDb: origGain.transducerGain.db,
    matchedTransducerGainDb: matchGain.transducerGain.db,
    originalAvailableGainDb: origGain.availableGain.db,
    matchedAvailableGainDb: matchGain.availableGain.db,
    originalOperatingGainDb: origGain.operatingGain.db,
    matchedOperatingGainDb: matchGain.operatingGain.db,
    originalNoiseFigureDb: origNfDb,
    matchedNoiseFigureDb: matchNfDb,
    noiseAvailable,
    originalStabilityClass: origStab.classification,
    matchedStabilityClass: matchStab.classification,
    originalStabilityMargin: origStab.terminationAnalysis?.stabilityMargin ?? null,
    matchedStabilityMargin: matchStab.terminationAnalysis?.stabilityMargin ?? null,
    notes: [
      'Passive matching network performance is distinct from active-device performance.',
      'Maximum power-transfer match does not necessarily minimize noise figure (Γ_opt ≠ Γ_MS).',
      'Changing Γ_S or Γ_L can move a conditionally stable device across stability circle boundaries; always check recalculated stability.',
    ],
  };
}

// ── Versioned JSON Design Export & Strict Import ─────────────────────

export function exportMatchingDesignJson(candidate: MatchingNetworkCandidate): string {
  const payload: MatchingDesignExportV1 = {
    schema: 'mogedlab-matching-design/v1',
    exportedAtIso: new Date().toISOString(),
    label: candidate.label,
    family: candidate.family,
    topology: candidate.topology,
    responseKind: candidate.responseKind,
    centerFrequencyHz: candidate.centerFrequencyHz,
    referenceImpedanceOhm: candidate.referenceImpedanceOhm,
    sourceImpedance: candidate.sourceImpedance,
    loadImpedance: candidate.loadImpedance,
    elements: candidate.elements,
    notes: candidate.notes,
  };
  return JSON.stringify(payload, null, 2);
}

export function importMatchingDesignJson(rawJson: string): {
  ok: boolean;
  error?: string;
  design?: MatchingDesignExportV1;
  candidate?: MatchingNetworkCandidate;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'Invalid JSON syntax in matching design file.' };
  }
  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Matching design JSON must be an object.' };
  }
  const obj = parsed as Record<string, unknown>;
  if (obj.schema !== 'mogedlab-matching-design/v1') {
    return {
      ok: false,
      error: `Unsupported matching design schema "${String(obj.schema)}". Expected "mogedlab-matching-design/v1".`,
    };
  }
  const f0 = Number(obj.centerFrequencyHz);
  const z0 = Number(obj.referenceImpedanceOhm);
  const zS = obj.sourceImpedance as ComplexNumber;
  const zL = obj.loadImpedance as ComplexNumber;
  if (!Number.isFinite(f0) || f0 <= 0 || !Number.isFinite(z0) || z0 <= 0) {
    return { ok: false, error: 'Design centerFrequencyHz and referenceImpedanceOhm must be finite and > 0.' };
  }
  if (!isComplexFinite(zS) || zS.re <= 0 || !isComplexFinite(zL) || zL.re <= 0) {
    return { ok: false, error: 'Design sourceImpedance and loadImpedance must be finite with positive real parts.' };
  }
  if (!Array.isArray(obj.elements)) {
    return { ok: false, error: 'Design elements must be an array.' };
  }
  const elements = obj.elements as MatchingElement[];
  for (let i = 0; i < elements.length; i += 1) {
    const el = elements[i];
    if (
      (el.resistanceOhm !== undefined && (!Number.isFinite(el.resistanceOhm) || el.resistanceOhm < 0)) ||
      (el.inductanceH !== undefined && (!Number.isFinite(el.inductanceH) || el.inductanceH <= 0)) ||
      (el.capacitanceF !== undefined && (!Number.isFinite(el.capacitanceF) || el.capacitanceF <= 0)) ||
      (el.characteristicImpedanceOhm !== undefined &&
        (!Number.isFinite(el.characteristicImpedanceOhm) || el.characteristicImpedanceOhm <= 0)) ||
      (el.electricalLengthDeg !== undefined &&
        (!Number.isFinite(el.electricalLengthDeg) || el.electricalLengthDeg < 0))
    ) {
      return { ok: false, error: `Element ${i + 1} (${String(el.label ?? el.kind)}) contains invalid/negative values.` };
    }
  }

  const design = obj as unknown as MatchingDesignExportV1;
  const candidate = finalizeCandidate({
    id: `imported-${Date.now()}`,
    family: design.family,
    topology: design.topology,
    responseKind: design.responseKind,
    label: design.label || 'Imported Matching Network',
    elementsSourceToLoad: [...design.elements],
    request: {
      sourceImpedance: design.sourceImpedance,
      loadImpedance: design.loadImpedance,
      referenceImpedanceOhm: design.referenceImpedanceOhm,
      centerFrequencyHz: design.centerFrequencyHz,
      topologyFilter: design.topology,
    },
    loadedQ: null,
    minimumQ: null,
    referencePlaneNote: 'Imported from mogedlab-matching-design/v1 JSON.',
    notes: Array.isArray(design.notes) ? design.notes : [],
  });
  if (!candidate) {
    return { ok: false, error: 'Imported elements could not form a valid two-port ABCD network.' };
  }
  return { ok: true, design, candidate };
}

export function buildMatchingReportData(params: {
  candidate: MatchingNetworkCandidate;
  sweep?: MatchingSweepResult | null;
  optimization?: MatchingOptimizationResult | null;
  tradeoff?: MatchingTradeoffComparison | null;
  componentModelReport?: import('../../types/virtualLabComponentModels').MatchingModelReportSummary | null;
  toleranceReport?: import('../../types/virtualLabTolerance').ToleranceReportSummary | null;
  environmentalReport?: import('../../types/virtualLabEnvironmentalRobustness').EnvironmentalReportSummary | null;
  robustOptimizationReport?: import('../../types/virtualLabRobustOptimization').RobustOptReportSummary | null;
}): MatchingReportData {
  return {
    candidate: params.candidate,
    sweep: params.sweep ?? null,
    optimization: params.optimization ?? null,
    tradeoff: params.tradeoff ?? null,
    componentModelReport: params.componentModelReport ?? null,
    toleranceReport: params.toleranceReport ?? null,
    environmentalReport: params.environmentalReport ?? null,
    robustOptimizationReport: params.robustOptimizationReport ?? null,
    assumptions: MATCHING_ASSUMPTIONS,
    limitations: MATCHING_LIMITATIONS,
  };
}
