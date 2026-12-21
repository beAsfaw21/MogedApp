import { readNumericParam } from '../../content/virtualLab/experiments/measurementHelpers';
import type { VirtualComponentInstance } from '../../types/virtualLab';
import type {
  CommunicationLinkPath,
  CommunicationLinkStage,
} from '../../types/virtualLabLinkAnalysis';
import {
  BOLTZMANN_CONSTANT,
  STANDARD_REFERENCE_TEMP_K,
  type ComponentNoiseConfig,
  type FriisCascadeResult,
  type FriisStageInput,
  type FriisStageResult,
  type NoiseSupportSpec,
  type NoiseValidationResult,
  type StageNoiseSpecSource,
  type ThermalNoiseResult,
} from '../../types/virtualLabNoise';
import { validateImpedanceOhm } from './impedanceModel';

// ── Component Noise Capability Matrix ────────────────────────────────

const AMPLIFIER_TYPES = new Set(['gain-stage']);
const PASSIVE_ATTEN_TYPES = new Set(['attenuator-channel']);

const NO_NOISE_SUPPORT: NoiseSupportSpec = {
  supportsNoiseFigure: false,
  supportsNoiseTemp: false,
  supportsReferenceTemp: false,
  supportsPassiveThermal: false,
  note: 'Noise figure is not assigned to abstract DSP blocks, nonlinear modulators/detectors, AWGN channels, or passive probes.',
};

/**
 * Returns which physical noise-figure / thermal-noise parameters legitimately
 * apply to a component type. Never assigns arbitrary noise figures to
 * unsupported blocks.
 */
export function getComponentNoiseSupport(definitionType: string): NoiseSupportSpec {
  if (AMPLIFIER_TYPES.has(definitionType)) {
    return {
      supportsNoiseFigure: true,
      supportsNoiseTemp: true,
      supportsReferenceTemp: true,
      supportsPassiveThermal: false,
      note: 'Configure stage noise figure NF (dB) or equivalent input noise temperature Te (K) for Friis cascade analysis.',
    };
  }
  if (PASSIVE_ATTEN_TYPES.has(definitionType)) {
    return {
      supportsNoiseFigure: false,
      supportsNoiseTemp: false,
      supportsReferenceTemp: true,
      supportsPassiveThermal: true,
      note: 'Passive attenuator at thermal equilibrium: F = 1 + (L − 1)(T / T0), where L = 10^(A_dB/10). At T = T0 (290 K), NF = A_dB.',
    };
  }
  return NO_NOISE_SUPPORT;
}

export function componentSupportsAnyNoise(definitionType: string): boolean {
  const s = getComponentNoiseSupport(definitionType);
  return (
    s.supportsNoiseFigure ||
    s.supportsNoiseTemp ||
    s.supportsReferenceTemp ||
    s.supportsPassiveThermal
  );
}

// ── Validation Helpers ───────────────────────────────────────────────

export function validateNoiseFigureDb(raw: unknown): NoiseValidationResult {
  if (raw === null || raw === undefined || raw === '') {
    return { valid: true, value: null };
  }
  const num = typeof raw === 'number' ? raw : Number(String(raw).trim());
  if (!Number.isFinite(num)) {
    return { valid: false, value: null, error: 'Noise figure must be a finite number (dB).' };
  }
  if (num < 0) {
    return { valid: false, value: null, error: 'Noise figure cannot be negative (F ≥ 1, NF ≥ 0 dB).' };
  }
  return { valid: true, value: num };
}

export function validateTemperatureK(raw: unknown, allowZero = false): NoiseValidationResult {
  if (raw === null || raw === undefined || raw === '') {
    return { valid: true, value: null };
  }
  const num = typeof raw === 'number' ? raw : Number(String(raw).trim());
  if (!Number.isFinite(num)) {
    return { valid: false, value: null, error: 'Temperature must be a finite number (K).' };
  }
  if (allowZero ? num < 0 : num <= 0) {
    return {
      valid: false,
      value: null,
      error: allowZero
        ? 'Noise temperature cannot be negative (Te ≥ 0 K).'
        : 'Temperature must be strictly positive (T > 0 K).',
    };
  }
  return { valid: true, value: num };
}

export function validateNoiseBandwidthHz(raw: unknown): NoiseValidationResult {
  if (raw === null || raw === undefined || raw === '') {
    return { valid: true, value: null };
  }
  const num = typeof raw === 'number' ? raw : Number(String(raw).trim());
  if (!Number.isFinite(num) || num <= 0) {
    return {
      valid: false,
      value: null,
      error: 'Equivalent noise bandwidth must be a finite positive frequency (Hz).',
    };
  }
  return { valid: true, value: num };
}

// ── Fundamental Conversions ──────────────────────────────────────────

/** Converts noise figure NF (dB, >= 0) to linear noise factor F (>= 1). */
export function nfDbToNoiseFactor(nfDb: number): number | null {
  if (!Number.isFinite(nfDb) || nfDb < 0) return null;
  return Math.pow(10, nfDb / 10);
}

/** Converts linear noise factor F (>= 1) to noise figure NF (dB, >= 0). */
export function noiseFactorToNfDb(f: number): number | null {
  if (!Number.isFinite(f) || f < 1 - 1e-12) return null;
  return 10 * Math.log10(Math.max(1, f));
}

/** Converts equivalent input noise temperature Te (K) to noise factor F at reference T0 (K). */
export function noiseTempToFactor(
  noiseTempK: number,
  referenceTempK: number = STANDARD_REFERENCE_TEMP_K
): number | null {
  if (!Number.isFinite(noiseTempK) || noiseTempK < 0) return null;
  if (!Number.isFinite(referenceTempK) || referenceTempK <= 0) return null;
  return 1 + noiseTempK / referenceTempK;
}

/** Converts linear noise factor F (>= 1) to equivalent input noise temperature Te (K) at T0. */
export function noiseFactorToTemp(
  f: number,
  referenceTempK: number = STANDARD_REFERENCE_TEMP_K
): number | null {
  if (!Number.isFinite(f) || f < 1 - 1e-12) return null;
  if (!Number.isFinite(referenceTempK) || referenceTempK <= 0) return null;
  return referenceTempK * Math.max(0, f - 1);
}

/**
 * Passive attenuator thermal-equilibrium noise factor:
 * F = 1 + (L - 1) · (T_phys / T0), where L = 1 / G >= 1.
 * When T_phys = T0, this reduces to F = L (NF = Attenuation in dB).
 */
export function passiveLossToNoiseFactor(
  lossLinear: number,
  physicalTempK: number = STANDARD_REFERENCE_TEMP_K,
  referenceTempK: number = STANDARD_REFERENCE_TEMP_K
): number | null {
  if (!Number.isFinite(lossLinear) || lossLinear < 1 - 1e-12) return null;
  if (!Number.isFinite(physicalTempK) || physicalTempK <= 0) return null;
  if (!Number.isFinite(referenceTempK) || referenceTempK <= 0) return null;
  const clampedL = Math.max(1, lossLinear);
  return 1 + (clampedL - 1) * (physicalTempK / referenceTempK);
}

// ── Thermal Noise Calculations ───────────────────────────────────────

/**
 * Computes available thermal noise power Pn = k·T·B (W), PSD k·T (W/Hz),
 * and (ONLY when explicit positive R is provided) open-circuit resistor
 * noise voltage Vn,rms = sqrt(4·k·T·R·B). Never assumes a default 50 Ω.
 */
export function computeThermalNoise(params: {
  temperatureK: number;
  bandwidthHz: number;
  resistanceOhm?: number | null;
}): ThermalNoiseResult | null {
  const { temperatureK, bandwidthHz, resistanceOhm = null } = params;
  if (!Number.isFinite(temperatureK) || temperatureK <= 0) return null;
  if (!Number.isFinite(bandwidthHz) || bandwidthHz <= 0) return null;

  const availableNoisePsdWPerHz = BOLTZMANN_CONSTANT * temperatureK;
  const availableNoisePowerW = availableNoisePsdWPerHz * bandwidthHz;
  const availableNoisePowerDbm =
    availableNoisePowerW > 0 ? 10 * Math.log10(availableNoisePowerW / 1e-3) : null;

  let validR: number | null = null;
  let openCircuitVoltageVarianceV2: number | null = null;
  let openCircuitVoltageRmsV: number | null = null;

  if (resistanceOhm !== null && resistanceOhm !== undefined) {
    const rCheck = validateImpedanceOhm(resistanceOhm);
    if (!rCheck.valid || rCheck.value === null) return null;
    validR = rCheck.value;
    openCircuitVoltageVarianceV2 = 4 * availableNoisePowerW * validR;
    openCircuitVoltageRmsV = Math.sqrt(openCircuitVoltageVarianceV2);
  }

  return {
    temperatureK,
    bandwidthHz,
    resistanceOhm: validR,
    availableNoisePowerW,
    availableNoisePowerDbm,
    availableNoisePsdWPerHz,
    openCircuitVoltageRmsV,
    openCircuitVoltageVarianceV2,
    assumptionNote:
      validR !== null
        ? `Available thermal power Pn = kTB (matched load receives Pn; open-circuit resistor voltage Vn,rms = sqrt(4kTRB) for R = ${validR} Ω).`
        : 'Available thermal power Pn = kTB (no resistance R provided, so open-circuit voltage noise Vn,rms is unavailable).',
  };
}

// ── Friis Cascaded Noise-Figure Formula ──────────────────────────────

function resolveStageNoiseFactor(
  stage: FriisStageInput,
  referenceTempK: number
): {
  noiseFactor: number | null;
  source: StageNoiseSpecSource;
  note: string;
} {
  if (stage.isPassiveAttenuator) {
    if (stage.linearPowerGain === null || !Number.isFinite(stage.linearPowerGain) || stage.linearPowerGain <= 0) {
      return {
        noiseFactor: null,
        source: 'unavailable',
        note: 'Attenuator power gain unavailable or non-positive.',
      };
    }
    const lossLinear = Math.max(1, 1 / stage.linearPowerGain);
    const physTemp =
      stage.physicalTempK !== null && stage.physicalTempK !== undefined
        ? stage.physicalTempK
        : referenceTempK;
    const f = passiveLossToNoiseFactor(lossLinear, physTemp, referenceTempK);
    if (f === null) {
      return {
        noiseFactor: null,
        source: 'unavailable',
        note: 'Invalid temperature for passive attenuator thermal-noise model.',
      };
    }
    const nf = noiseFactorToNfDb(f) ?? 0;
    return {
      noiseFactor: f,
      source: 'passive-thermal-loss',
      note:
        Math.abs(physTemp - referenceTempK) < 1e-6
          ? `Passive thermal equilibrium at T = ${physTemp} K (NF = Loss = ${nf.toFixed(2)} dB).`
          : `Passive loss L = ${(10 * Math.log10(lossLinear)).toFixed(2)} dB at T = ${physTemp} K (ref T0 = ${referenceTempK} K).`,
    };
  }

  if (stage.noiseFigureDb !== null && stage.noiseFigureDb !== undefined) {
    const f = nfDbToNoiseFactor(stage.noiseFigureDb);
    if (f === null) {
      return {
        noiseFactor: null,
        source: 'unavailable',
        note: `Invalid noise figure (${stage.noiseFigureDb} dB). Must be ≥ 0 dB.`,
      };
    }
    return {
      noiseFactor: f,
      source: 'configured-nf',
      note: `Configured NF = ${stage.noiseFigureDb.toFixed(2)} dB (F = ${f.toFixed(4)}).`,
    };
  }

  if (stage.noiseTemperatureK !== null && stage.noiseTemperatureK !== undefined) {
    const f = noiseTempToFactor(stage.noiseTemperatureK, referenceTempK);
    if (f === null) {
      return {
        noiseFactor: null,
        source: 'unavailable',
        note: `Invalid noise temperature (${stage.noiseTemperatureK} K). Must be ≥ 0 K.`,
      };
    }
    return {
      noiseFactor: f,
      source: 'configured-te',
      note: `Configured Te = ${stage.noiseTemperatureK.toFixed(1)} K at T0 = ${referenceTempK} K.`,
    };
  }

  return {
    noiseFactor: null,
    source: 'unavailable',
    note: `Missing noise figure (NF) or noise temperature (Te) on ${stage.componentName}.`,
  };
}

/**
 * Pure analytical Friis cascade calculation:
 *   F_total = F1 + (F2 - 1)/G1 + (F3 - 1)/(G1·G2) + ...
 *
 * Uses strictly LINEAR AVAILABLE POWER GAINS (never voltage gain).
 * Never fabricates a total noise figure if any linear stage is missing
 * required gain/noise data or if unsupported nonlinear stages exist.
 */
export function computeFriisCascade(
  stages: readonly FriisStageInput[],
  options?: {
    referenceTempK?: number;
    noiseBandwidthHz?: number | null;
    referencePlane?: string | null;
  }
): FriisCascadeResult {
  const referenceTempK = options?.referenceTempK ?? STANDARD_REFERENCE_TEMP_K;
  const noiseBandwidthHz =
    options?.noiseBandwidthHz !== undefined &&
    options.noiseBandwidthHz !== null &&
    Number.isFinite(options.noiseBandwidthHz) &&
    options.noiseBandwidthHz > 0
      ? options.noiseBandwidthHz
      : null;

  const warnings: string[] = [];
  const missingSpecifications: string[] = [];
  const unsupportedStages: string[] = [];
  const assumptions: string[] = [
    `IEEE standard reference temperature plane T0 = ${referenceTempK} K.`,
    'Friis formula uses strictly linear available power gains G_i (never voltage gain ratios).',
    'Assumes linear, impedance-matched, time-invariant two-port stages with uncorrelated internal noise.',
  ];

  if (!Number.isFinite(referenceTempK) || referenceTempK <= 0) {
    return {
      valid: false,
      referenceTempK,
      noiseBandwidthHz,
      referencePlane: options?.referencePlane ?? null,
      totalNoiseFactor: null,
      totalNoiseFigureDb: null,
      totalNoiseTemperatureK: null,
      totalInputReferredNoisePowerW: null,
      totalExcessNoisePowerW: null,
      dominantStageId: null,
      dominantStageName: null,
      stages: [],
      missingSpecifications: ['Valid positive reference temperature T0 (K)'],
      unsupportedStages: [],
      assumptions,
      warnings: ['Reference temperature T0 must be strictly positive (K).'],
    };
  }

  if (stages.length === 0) {
    return {
      valid: false,
      referenceTempK,
      noiseBandwidthHz,
      referencePlane: options?.referencePlane ?? null,
      totalNoiseFactor: null,
      totalNoiseFigureDb: null,
      totalNoiseTemperatureK: null,
      totalInputReferredNoisePowerW: null,
      totalExcessNoisePowerW: null,
      dominantStageId: null,
      dominantStageName: null,
      stages: [],
      missingSpecifications: ['At least one linear receiver stage'],
      unsupportedStages: [],
      assumptions,
      warnings: ['No linear amplifier or passive attenuator stages available for Friis cascade analysis.'],
    };
  }

  const resolved: Array<{
    input: FriisStageInput;
    f: number;
    gain: number;
    source: StageNoiseSpecSource;
    note: string;
  }> = [];

  for (const st of stages) {
    if (st.isLinearSupported === false) {
      unsupportedStages.push(
        `${st.componentName}${st.unsupportedReason ? ` (${st.unsupportedReason})` : ''}`
      );
      continue;
    }

    if (
      st.linearPowerGain === null ||
      !Number.isFinite(st.linearPowerGain) ||
      st.linearPowerGain <= 0
    ) {
      missingSpecifications.push(`${st.componentName}: positive linear power gain G`);
      continue;
    }

    const noiseRes = resolveStageNoiseFactor(st, referenceTempK);
    if (noiseRes.noiseFactor === null) {
      missingSpecifications.push(`${st.componentName}: ${noiseRes.note}`);
      continue;
    }

    resolved.push({
      input: st,
      f: noiseRes.noiseFactor,
      gain: st.linearPowerGain,
      source: noiseRes.source,
      note: noiseRes.note,
    });
  }

  if (unsupportedStages.length > 0 || missingSpecifications.length > 0) {
    if (unsupportedStages.length > 0) {
      warnings.push(
        `Cascade contains unsupported stage(s): ${unsupportedStages.join(', ')}. Friis formula cannot combine nonlinear or external-noise stages directly.`
      );
    }
    if (missingSpecifications.length > 0) {
      warnings.push(
        `Missing required noise or gain specification(s): ${missingSpecifications.join('; ')}.`
      );
    }
    return {
      valid: false,
      referenceTempK,
      noiseBandwidthHz,
      referencePlane: options?.referencePlane ?? null,
      totalNoiseFactor: null,
      totalNoiseFigureDb: null,
      totalNoiseTemperatureK: null,
      totalInputReferredNoisePowerW: null,
      totalExcessNoisePowerW: null,
      dominantStageId: null,
      dominantStageName: null,
      stages: [],
      missingSpecifications,
      unsupportedStages,
      assumptions,
      warnings,
    };
  }

  // Forward pass: accumulate Friis terms
  const intermediate: Array<{
    r: (typeof resolved)[number];
    index: number;
    precedingGainProduct: number;
    friisTerm: number;
    excessNoiseContribution: number;
    cumulativeF: number;
  }> = [];

  let precedingGainProduct = 1;
  let cumulativeF = 0;

  for (let i = 0; i < resolved.length; i++) {
    const r = resolved[i];
    const excess = (r.f - 1) / precedingGainProduct;
    const friisTerm = i === 0 ? r.f : excess;
    cumulativeF = i === 0 ? r.f : cumulativeF + excess;

    intermediate.push({
      r,
      index: i,
      precedingGainProduct,
      friisTerm,
      excessNoiseContribution: excess,
      cumulativeF,
    });

    precedingGainProduct *= r.gain;
  }

  const totalNoiseFactor = cumulativeF;
  const totalNoiseFigureDb = noiseFactorToNfDb(totalNoiseFactor) ?? 0;
  const totalNoiseTemperatureK = noiseFactorToTemp(totalNoiseFactor, referenceTempK) ?? 0;
  const totalExcessF = Math.max(0, totalNoiseFactor - 1);

  const stageResults: FriisStageResult[] = intermediate.map((item) => {
    const { r, index, precedingGainProduct: gPrev, friisTerm, excessNoiseContribution } = item;
    const sharePct =
      totalExcessF > 1e-12 ? (excessNoiseContribution / totalExcessF) * 100 : 0;

    // Sensitivity: ΔNF_total (dB) if this stage's NF improves by 1 dB (clamped to >= 0 dB)
    const currentStageNfDb = noiseFactorToNfDb(r.f) ?? 0;
    const improvedStageNfDb = Math.max(0, currentStageNfDb - 1);
    const improvedStageF = Math.pow(10, improvedStageNfDb / 10);
    const improvedTotalF = totalNoiseFactor - (r.f - improvedStageF) / gPrev;
    const improvedTotalNfDb = noiseFactorToNfDb(Math.max(1, improvedTotalF)) ?? 0;
    const sensitivityDbPer1DbStageNf = improvedTotalNfDb - totalNoiseFigureDb;

    const eqInputTeK = referenceTempK * excessNoiseContribution;
    const equivalentInputNoisePowerW =
      noiseBandwidthHz !== null
        ? BOLTZMANN_CONSTANT * eqInputTeK * noiseBandwidthHz
        : null;
    const equivalentOutputNoisePowerW =
      equivalentInputNoisePowerW !== null
        ? equivalentInputNoisePowerW * gPrev * r.gain
        : null;

    return {
      index,
      componentId: r.input.componentId,
      componentName: r.input.componentName,
      definitionType: r.input.definitionType,
      linearPowerGain: r.gain,
      powerGainDb: 10 * Math.log10(r.gain),
      precedingGainProduct: gPrev,
      noiseFactor: r.f,
      noiseFigureDb: currentStageNfDb,
      noiseTemperatureK: noiseFactorToTemp(r.f, referenceTempK) ?? 0,
      friisTerm,
      excessNoiseContribution,
      contributionSharePct: sharePct,
      cumulativeNoiseFactor: item.cumulativeF,
      cumulativeNoiseFigureDb: noiseFactorToNfDb(item.cumulativeF) ?? 0,
      equivalentInputNoisePowerW,
      equivalentOutputNoisePowerW,
      sensitivityDbPer1DbStageNf,
      source: r.source,
      note: r.note,
    };
  });

  // Dominant noise-contributing stage (highest excess noise contribution)
  let dominant: FriisStageResult | null = null;
  for (const s of stageResults) {
    if (!dominant || s.excessNoiseContribution > dominant.excessNoiseContribution) {
      dominant = s;
    }
  }

  const totalInputReferredNoisePowerW =
    noiseBandwidthHz !== null
      ? BOLTZMANN_CONSTANT * (referenceTempK + totalNoiseTemperatureK) * noiseBandwidthHz
      : null;
  const totalExcessNoisePowerW =
    noiseBandwidthHz !== null
      ? BOLTZMANN_CONSTANT * totalNoiseTemperatureK * noiseBandwidthHz
      : null;

  if (noiseBandwidthHz === null) {
    warnings.push(
      'No equivalent noise bandwidth B (Hz) configured; input-referred noise power (W) is omitted (never assumed equal to sampling bandwidth).'
    );
  }

  return {
    valid: true,
    referenceTempK,
    noiseBandwidthHz,
    referencePlane: options?.referencePlane ?? resolved[0].input.componentName,
    totalNoiseFactor,
    totalNoiseFigureDb,
    totalNoiseTemperatureK,
    totalInputReferredNoisePowerW,
    totalExcessNoisePowerW,
    dominantStageId: dominant && dominant.excessNoiseContribution > 1e-12 ? dominant.componentId : null,
    dominantStageName: dominant && dominant.excessNoiseContribution > 1e-12 ? dominant.componentName : null,
    stages: stageResults,
    missingSpecifications,
    unsupportedStages,
    assumptions,
    warnings,
  };
}

// ── Link Analysis Integration Helper ─────────────────────────────────

const PASSIVE_PROBE_TYPES = new Set(['oscilloscope', 'spectrum-analyzer']);
const NON_LINEAR_STAGE_TYPES = new Set([
  'am-modulator',
  'dsb-sc-modulator',
  'ssb-modulator',
  'fm-modulator',
  'pm-modulator',
  'envelope-detector',
  'coherent-demodulator',
]);

/**
 * Extracts linear receiver cascade stages from a Multi-Stage Link path and
 * evaluates the analytical Friis noise figure without double-counting AWGN
 * channel noise already injected in time-domain waveforms.
 */
export function analyzeLinkNoiseFigure(params: {
  path: CommunicationLinkPath;
  stages: readonly CommunicationLinkStage[];
  components: readonly VirtualComponentInstance[];
  noiseBandwidthHz?: number | null;
}): FriisCascadeResult {
  const { path, stages, components, noiseBandwidthHz = null } = params;
  const compMap = new Map(components.map((c) => [c.id, c]));

  const friisInputs: FriisStageInput[] = [];
  let referenceTempK = STANDARD_REFERENCE_TEMP_K;
  let explicitBwHz = noiseBandwidthHz;

  for (const st of stages) {
    const comp = compMap.get(st.targetComponentId);
    if (!comp) continue;
    const type = comp.definitionType;
    if (PASSIVE_PROBE_TYPES.has(type)) continue;

    const cfg: ComponentNoiseConfig = comp.noise ?? {};
    if (
      type !== 'attenuator-channel' &&
      type !== 'lowpass-filter' &&
      type !== 'bandpass-filter' &&
      cfg.referenceTempK != null &&
      Number.isFinite(cfg.referenceTempK) &&
      cfg.referenceTempK > 0
    ) {
      referenceTempK = cfg.referenceTempK;
    }
    if (
      explicitBwHz === null &&
      cfg.noiseBandwidthHz != null &&
      Number.isFinite(cfg.noiseBandwidthHz) &&
      cfg.noiseBandwidthHz > 0
    ) {
      explicitBwHz = cfg.noiseBandwidthHz;
    }

    if (type === 'awgn-channel') {
      friisInputs.push({
        componentId: comp.id,
        componentName: comp.displayName,
        definitionType: type,
        linearPowerGain: null,
        isLinearSupported: false,
        unsupportedReason: 'External AWGN channel (modeled separately in time domain, never double-counted in Friis NF)',
      });
      continue;
    }

    if (NON_LINEAR_STAGE_TYPES.has(type)) {
      friisInputs.push({
        componentId: comp.id,
        componentName: comp.displayName,
        definitionType: type,
        linearPowerGain: null,
        isLinearSupported: false,
        unsupportedReason: 'Nonlinear / frequency-translating stage',
      });
      continue;
    }

    if (type === 'gain-stage') {
      const gainDb = readNumericParam(comp.params, 'gainDb', 0);
      const linearPowerGain = Math.pow(10, gainDb / 10);
      friisInputs.push({
        componentId: comp.id,
        componentName: comp.displayName,
        definitionType: type,
        linearPowerGain,
        noiseFigureDb: cfg.noiseFigureDb ?? null,
        noiseTemperatureK: cfg.noiseTemperatureK ?? null,
        isLinearSupported: true,
      });
      continue;
    }

    if (type === 'attenuator-channel') {
      const attenDb = Math.max(0, readNumericParam(comp.params, 'attenuationDb', 0));
      const linearPowerGain = Math.pow(10, -attenDb / 10);
      friisInputs.push({
        componentId: comp.id,
        componentName: comp.displayName,
        definitionType: type,
        linearPowerGain,
        physicalTempK: cfg.referenceTempK ?? referenceTempK,
        isPassiveAttenuator: true,
        isLinearSupported: true,
      });
      continue;
    }

    if (type === 'lowpass-filter' || type === 'bandpass-filter') {
      const lossDb =
        st.metrics.filterPassbandAttenuationDb !== null
          ? Math.max(0, st.metrics.filterPassbandAttenuationDb)
          : null;
      if (lossDb !== null) {
        friisInputs.push({
          componentId: comp.id,
          componentName: comp.displayName,
          definitionType: type,
          linearPowerGain: Math.pow(10, -lossDb / 10),
          physicalTempK: cfg.referenceTempK ?? referenceTempK,
          isPassiveAttenuator: true,
          isLinearSupported: true,
        });
      } else {
        friisInputs.push({
          componentId: comp.id,
          componentName: comp.displayName,
          definitionType: type,
          linearPowerGain: null,
          isLinearSupported: false,
          unsupportedReason: 'Filter insertion loss unavailable for Friis thermal-noise calculation',
        });
      }
      continue;
    }
  }

  return computeFriisCascade(friisInputs, {
    referenceTempK,
    noiseBandwidthHz: explicitBwHz,
    referencePlane:
      friisInputs.length > 0
        ? `Input of ${friisInputs[0].componentName} (${path.label})`
        : null,
  });
}
