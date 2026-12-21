import type { VirtualComponentInstance, VirtualConnection } from '../../types/virtualLab';
import type {
  ComponentImpedanceConfig,
  ImpedanceMatchingResult,
  ImpedanceRole,
  ImpedanceSupportSpec,
  ImpedanceValidationResult,
  PhysicalPowerResult,
  ResolvedNodeImpedanceContext,
  TheveninTransferResult,
} from '../../types/virtualLabImpedance';

// ── Physical Impedance Capability Matrix ─────────────────────────────

const SOURCE_TYPES = new Set(['sine-source', 'multi-tone-source', 'carrier-oscillator']);
const CHANNEL_PORT_TYPES = new Set(['gain-stage', 'attenuator-channel']);
const NOISE_CHANNEL_TYPES = new Set(['awgn-channel']);
const INSTRUMENT_TYPES = new Set(['oscilloscope', 'spectrum-analyzer']);

const NO_SUPPORT: ImpedanceSupportSpec = {
  supportsSource: false,
  supportsLoad: false,
  supportsReference: false,
  supportsPort: false,
  note: 'Abstract behavioral DSP block — physical port impedance is not modeled.',
};

/**
 * Returns which physical resistive impedance settings legitimately apply to a
 * component type. Abstract mathematical blocks return all false so meaningless
 * controls are never shown.
 */
export function getComponentImpedanceSupport(definitionType: string): ImpedanceSupportSpec {
  if (SOURCE_TYPES.has(definitionType)) {
    return {
      supportsSource: true,
      supportsLoad: false,
      supportsReference: false,
      supportsPort: false,
      note: 'Optional Thevenin source resistance (Rs) for analytical load-divider calculations. Existing voltage waveform stays ideal open-circuit.',
    };
  }
  if (CHANNEL_PORT_TYPES.has(definitionType)) {
    return {
      supportsSource: true,
      supportsLoad: true,
      supportsReference: false,
      supportsPort: true,
      note: 'Optional resistive input load (RL), output source (Rs), or characteristic port impedance (R0) for power and matching analysis.',
    };
  }
  if (NOISE_CHANNEL_TYPES.has(definitionType)) {
    return {
      supportsSource: false,
      supportsLoad: true,
      supportsReference: true,
      supportsPort: false,
      note: 'Optional resistive termination (RL) and reference impedance (R0) for physical noise/signal power reporting (W, dBm, dBW).',
    };
  }
  if (INSTRUMENT_TYPES.has(definitionType)) {
    return {
      supportsSource: false,
      supportsLoad: true,
      supportsReference: true,
      supportsPort: false,
      note: 'Optional instrument input termination (RL) and measurement reference (R0) for physical power, current, dBm/dBW, and matching.',
    };
  }
  return NO_SUPPORT;
}

export function componentSupportsAnyImpedance(definitionType: string): boolean {
  const s = getComponentImpedanceSupport(definitionType);
  return s.supportsSource || s.supportsLoad || s.supportsReference || s.supportsPort;
}

// ── Validation ───────────────────────────────────────────────────────

/**
 * Validates a real positive resistance value (Ω).
 * Rejects zero, negative, NaN, Infinity, and empty/non-numeric strings.
 */
export function validateImpedanceOhm(raw: unknown): ImpedanceValidationResult {
  if (raw === null || raw === undefined || raw === '') {
    return { valid: true, value: null };
  }
  const num = typeof raw === 'number' ? raw : Number(String(raw).trim());
  if (!Number.isFinite(num)) {
    return {
      valid: false,
      value: null,
      error: 'Impedance must be a finite real number (Ω).',
    };
  }
  if (num <= 0) {
    return {
      valid: false,
      value: null,
      error: 'Resistance must be strictly greater than 0 Ω.',
    };
  }
  return { valid: true, value: num };
}

export function sanitizeImpedanceConfig(
  config: ComponentImpedanceConfig | undefined
): ComponentImpedanceConfig {
  if (!config) return {};
  const check = (v: number | null | undefined) => {
    const res = validateImpedanceOhm(v);
    return res.valid ? res.value : null;
  };
  return {
    sourceImpedanceOhm: check(config.sourceImpedanceOhm),
    loadImpedanceOhm: check(config.loadImpedanceOhm),
    referenceImpedanceOhm: check(config.referenceImpedanceOhm),
    portImpedanceOhm: check(config.portImpedanceOhm),
  };
}

// ── Physical Power & Current Calculations ────────────────────────────

/**
 * Computes resistive physical power, RMS current, dBm, and dBW from RMS voltage
 * and a validated positive resistance (Ω). Never assumes a default impedance.
 */
export function computePhysicalPower(
  rmsVoltageV: number,
  impedanceOhm: number,
  impedanceRole: ImpedanceRole = 'reference'
): PhysicalPowerResult | null {
  const impCheck = validateImpedanceOhm(impedanceOhm);
  if (!impCheck.valid || impCheck.value === null) return null;
  if (!Number.isFinite(rmsVoltageV) || rmsVoltageV < 0) return null;

  const r = impCheck.value;
  const rmsCurrentA = rmsVoltageV / r;
  const powerW = (rmsVoltageV * rmsVoltageV) / r;
  const powerFromCurrentW = rmsCurrentA * rmsCurrentA * r;
  const isZeroPower = powerW <= 1e-18;

  return {
    impedanceOhm: r,
    impedanceRole,
    rmsVoltageV,
    rmsCurrentA,
    powerW,
    powerFromCurrentW,
    powerDbm: isZeroPower ? null : 10 * Math.log10(powerW / 1e-3),
    powerDbw: isZeroPower ? null : 10 * Math.log10(powerW),
    isZeroPower,
    assumptionNote: `Resistive load R = ${r} Ω (${impedanceRole}); real, frequency-independent resistance assumed.`,
  };
}

/**
 * Computes resistive power directly from RMS current: P = I_rms² · R.
 */
export function computePowerFromCurrent(
  rmsCurrentA: number,
  impedanceOhm: number
): { powerW: number; voltageVrms: number; powerDbm: number | null; powerDbw: number | null } | null {
  const impCheck = validateImpedanceOhm(impedanceOhm);
  if (!impCheck.valid || impCheck.value === null) return null;
  if (!Number.isFinite(rmsCurrentA) || rmsCurrentA < 0) return null;
  const r = impCheck.value;
  const powerW = rmsCurrentA * rmsCurrentA * r;
  const isZero = powerW <= 1e-18;
  return {
    powerW,
    voltageVrms: rmsCurrentA * r,
    powerDbm: isZero ? null : 10 * Math.log10(powerW / 1e-3),
    powerDbw: isZero ? null : 10 * Math.log10(powerW),
  };
}

// ── Thevenin Resistive Source & Load Transfer ────────────────────────

/**
 * Analytical resistive Thevenin voltage-divider and power-transfer model.
 * Kept strictly separate from the numerical engine's ideal voltage-source solver.
 */
export function computeTheveninTransfer(
  openCircuitVoltageVrms: number,
  sourceImpedanceOhm: number,
  loadImpedanceOhm: number
): TheveninTransferResult | null {
  const rsCheck = validateImpedanceOhm(sourceImpedanceOhm);
  const rlCheck = validateImpedanceOhm(loadImpedanceOhm);
  if (!rsCheck.valid || rsCheck.value === null || !rlCheck.valid || rlCheck.value === null) {
    return null;
  }
  if (!Number.isFinite(openCircuitVoltageVrms) || openCircuitVoltageVrms < 0) return null;

  const rs = rsCheck.value;
  const rl = rlCheck.value;
  const voltageDividerRatio = rl / (rs + rl);
  const loadVoltageVrms = openCircuitVoltageVrms * voltageDividerRatio;
  const loadCurrentArms = openCircuitVoltageVrms / (rs + rl);
  const loadPowerW = (loadVoltageVrms * loadVoltageVrms) / rl;
  const maxAvailablePowerW = (openCircuitVoltageVrms * openCircuitVoltageVrms) / (4 * rs);
  const powerTransferEfficiency =
    maxAvailablePowerW > 1e-18 ? loadPowerW / maxAvailablePowerW : 0;
  const isMaximumPowerTransfer = Math.abs(rl - rs) / rs < 1e-3;

  return {
    openCircuitVoltageVrms,
    sourceImpedanceOhm: rs,
    loadImpedanceOhm: rl,
    voltageDividerRatio,
    loadVoltageVrms,
    loadCurrentArms,
    loadPowerW,
    maxAvailablePowerW,
    powerTransferEfficiency,
    isMaximumPowerTransfer,
    assumptionNote: `Analytical Thevenin divider: V_L = V_S · R_L/(R_S + R_L) with R_S = ${rs} Ω and R_L = ${rl} Ω (existing simulation waveforms remain open-circuit V_S).`,
  };
}

// ── Simplified Real-Resistance Impedance Matching ────────────────────

/**
 * Computes real-resistance reflection coefficient Γ, return loss (RL),
 * mismatch loss (ML), and VSWR. Applies ONLY to real positive resistances;
 * does not model complex or frequency-dependent RF impedances.
 */
export function computeImpedanceMatching(
  referenceImpedanceOhm: number,
  loadImpedanceOhm: number
): ImpedanceMatchingResult | null {
  const r0Check = validateImpedanceOhm(referenceImpedanceOhm);
  const rlCheck = validateImpedanceOhm(loadImpedanceOhm);
  if (!r0Check.valid || r0Check.value === null || !rlCheck.valid || rlCheck.value === null) {
    return null;
  }

  const r0 = r0Check.value;
  const rl = rlCheck.value;
  const reflectionCoefficient = (rl - r0) / (rl + r0);
  const reflectionMagnitude = Math.abs(reflectionCoefficient);
  const isMatched = reflectionMagnitude < 1e-6;

  const returnLossDb = isMatched
    ? Number.POSITIVE_INFINITY
    : -20 * Math.log10(reflectionMagnitude);
  const oneMinusGammaSq = Math.max(0, 1 - reflectionMagnitude * reflectionMagnitude);
  const mismatchLossDb = isMatched
    ? 0
    : oneMinusGammaSq <= 1e-15
    ? Number.POSITIVE_INFINITY
    : -10 * Math.log10(oneMinusGammaSq);
  const vswr =
    reflectionMagnitude >= 1 - 1e-12
      ? Number.POSITIVE_INFINITY
      : (1 + reflectionMagnitude) / (1 - reflectionMagnitude);

  return {
    referenceImpedanceOhm: r0,
    loadImpedanceOhm: rl,
    reflectionCoefficient,
    reflectionMagnitude,
    isMatched,
    returnLossDb,
    mismatchLossDb,
    vswr,
    assumptionNote: `Simplified real-resistance matching (R_0 = ${r0} Ω, R_L = ${rl} Ω). Assumes zero reactance (X = 0); not a full complex RF network model.`,
  };
}

// ── Topology Impedance Context Resolution ────────────────────────────

/**
 * Resolves effective physical impedances for a probed component without ever
 * inventing default values (e.g., never silently substitutes 50 Ω).
 */
export function resolveNodeImpedanceContext(
  nodeId: string,
  components: readonly VirtualComponentInstance[],
  connections: readonly VirtualConnection[]
): ResolvedNodeImpedanceContext {
  const comp = components.find((c) => c.id === nodeId);
  const warnings: string[] = [];
  const cfg = sanitizeImpedanceConfig(comp?.impedance);

  // Look up direct upstream source impedance (if connected directly to a source/port with Rs)
  let upstreamSourceOhm: number | null = null;
  let sourceOwnerName: string | null = null;
  if (cfg.sourceImpedanceOhm) {
    upstreamSourceOhm = cfg.sourceImpedanceOhm;
    sourceOwnerName = comp?.displayName ?? null;
  } else {
    const incoming = connections.find((c) => c.targetComponentId === nodeId);
    if (incoming) {
      const upComp = components.find((c) => c.id === incoming.sourceComponentId);
      const upCfg = sanitizeImpedanceConfig(upComp?.impedance);
      if (upCfg.sourceImpedanceOhm) {
        upstreamSourceOhm = upCfg.sourceImpedanceOhm;
        sourceOwnerName = upComp?.displayName ?? null;
      } else if (upCfg.portImpedanceOhm) {
        upstreamSourceOhm = upCfg.portImpedanceOhm;
        sourceOwnerName = upComp?.displayName ?? null;
      }
    }
  }

  let activePowerImpedanceOhm: number | null = null;
  let activePowerImpedanceRole: ImpedanceRole | null = null;

  if (cfg.referenceImpedanceOhm) {
    activePowerImpedanceOhm = cfg.referenceImpedanceOhm;
    activePowerImpedanceRole = 'reference';
  } else if (cfg.loadImpedanceOhm) {
    activePowerImpedanceOhm = cfg.loadImpedanceOhm;
    activePowerImpedanceRole = 'load';
  } else if (cfg.portImpedanceOhm) {
    activePowerImpedanceOhm = cfg.portImpedanceOhm;
    activePowerImpedanceRole = 'port';
  } else if (upstreamSourceOhm && comp && getComponentImpedanceSupport(comp.definitionType).supportsLoad) {
    warnings.push('No load or reference impedance configured on this node; physical power (W/dBm/dBW) is unavailable.');
  }

  return {
    sourceImpedanceOhm: upstreamSourceOhm,
    sourceOwnerName,
    loadImpedanceOhm: cfg.loadImpedanceOhm ?? null,
    referenceImpedanceOhm: cfg.referenceImpedanceOhm ?? null,
    portImpedanceOhm: cfg.portImpedanceOhm ?? null,
    activePowerImpedanceOhm,
    activePowerImpedanceRole,
    warnings,
  };
}
