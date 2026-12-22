import type { ComplexNumber, FrequencySweepSpacing } from '../../types/virtualLabComplexImpedance';
import type {
  CapacitorModelConfig,
  ComponentModelConfig,
  ComponentModelDiagnostic,
  ComponentSweepResult,
  EvaluatedComponentPoint,
  EvaluatedTransmissionLineLossPoint,
  InductorModelConfig,
  MatchingElementModelMap,
  ModelValidityRegion,
  PassiveThermalNoisePoint,
  ResistorModelConfig,
  TransmissionLineModelConfig,
} from '../../types/virtualLabComponentModels';
import type { MatchingElement } from '../../types/virtualLabMatching';
import type { TwoPortAbcdParameters, TwoPortSParameters } from '../../types/virtualLabSParameters';
import { SPEED_OF_LIGHT_M_PER_S } from '../../types/virtualLabTransmissionLine';
import {
  complex,
  complexAdd,
  complexConj,
  complexDiv,
  complexMag,
  complexMul,
  complexSub,
  generateFrequencyGrid,
  isComplexFinite,
} from './complexImpedance';
import { STANDARD_NOISE_TEMP_K } from '../../types/virtualLabCascadedNoise';
import { buildPassiveNoiseWaveCovariance } from './cascadedNoiseAnalysis';
import {
  complexExp,
  convertAttenuationToNpPerM,
  convertNpPerMToDbPerM,
} from './transmissionLine';

const TWO_PI = 2 * Math.PI;
const SINGULAR_TOL = 1e-12;
export const BOLTZMANN_CONSTANT_J_PER_K = 1.380649e-23;

export const COMPONENT_MODEL_ASSUMPTIONS: readonly string[] = [
  'Lumped non-ideal inductor model: (R_s(f) + jωL) ∥ (1 / (jωC_p)). Does NOT capture distributed winding modes, core saturation, or EM coupling.',
  'Lumped non-ideal capacitor model: R_s(f) + jωL_s + 1 / (jωC). Does NOT capture dielectric absorption, voltage coefficient, or multi-resonant fixture modes.',
  'Lumped non-ideal resistor model: (R + jωL_s) ∥ (1 / (jωC_p)). Valid only well below the lead/end-cap self-resonance.',
  'Q-specified ESR uses the exact frequency where Q is stated: R_s = ω_Q L / Q (inductor) or R_s = 1 / (ω_Q C Q) (capacitor). Optional √(f/f_Q) skin-effect scaling is explicit.',
  'Lossy transmission-line model uses uniform TEM propagation γ(f) = α(f) + jβ(f) with real positive Z_c (low-loss TEM approximation) and explicit α(f) scaling.',
  'Passive thermal noise uses Bosma’s fluctuation-dissipation theorem C_norm = (T / T0)·(I − S·S†) at k_B = 1.380649×10⁻²³ J/K and T0 = 290 K.',
  'Models are NOT full-wave electromagnetic simulations and do NOT invent commercial manufacturer part specifications.',
];

// ── Numerically Stable Complex Hyperbolic Helpers ────────────────────

/** Computes cosh(a + jb) = cosh(a)cos(b) + j sinh(a)sin(b). */
export function complexCosh(z: ComplexNumber): ComplexNumber {
  const reClamped = Math.max(-700, Math.min(700, z.re));
  return complex(
    Math.cosh(reClamped) * Math.cos(z.im),
    Math.sinh(reClamped) * Math.sin(z.im)
  );
}

/** Computes sinh(a + jb) = sinh(a)cos(b) + j cosh(a)sin(b). */
export function complexSinh(z: ComplexNumber): ComplexNumber {
  const reClamped = Math.max(-700, Math.min(700, z.re));
  return complex(
    Math.sinh(reClamped) * Math.cos(z.im),
    Math.cosh(reClamped) * Math.sin(z.im)
  );
}

/**
 * Computes coth(z) = (1 + e^(−2z)) / (1 − e^(−2z)) without overflow for large Re(z).
 */
export function complexCoth(z: ComplexNumber): ComplexNumber | null {
  if (!isComplexFinite(z)) return null;
  if (z.re >= 0) {
    if (z.re > 350) return complex(1, 0);
    const e = complexExp(complex(-2 * z.re, -2 * z.im));
    return complexDiv(complexAdd(complex(1, 0), e), complexSub(complex(1, 0), e));
  }
  if (z.re < -350) return complex(-1, 0);
  const e = complexExp(complex(2 * z.re, 2 * z.im));
  return complexDiv(complexAdd(e, complex(1, 0)), complexSub(e, complex(1, 0)));
}

/**
 * Computes tanh(z) = (1 − e^(−2z)) / (1 + e^(−2z)) without overflow for large Re(z).
 */
export function complexTanhStable(z: ComplexNumber): ComplexNumber | null {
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

// ── Default / Ideal Factory Helpers ──────────────────────────────────

export function createIdealComponentModelForElement(el: MatchingElement): ComponentModelConfig {
  switch (el.kind) {
    case 'series-l':
    case 'shunt-l':
      return {
        kind: 'inductor',
        mode: 'ideal',
        lossSpec: 'none',
        parasiticSpec: 'none',
        esrScaling: 'constant',
        temperatureK: STANDARD_NOISE_TEMP_K,
      };
    case 'series-c':
    case 'shunt-c':
      return {
        kind: 'capacitor',
        mode: 'ideal',
        lossSpec: 'none',
        parasiticSpec: 'none',
        esrScaling: 'constant',
        temperatureK: STANDARD_NOISE_TEMP_K,
      };
    case 'series-r':
    case 'shunt-r':
      return {
        kind: 'resistor',
        mode: 'ideal',
        seriesInductanceH: 0,
        parallelCapacitanceF: 0,
        temperatureK: STANDARD_NOISE_TEMP_K,
      };
    case 'tx-line':
    case 'open-stub-shunt':
    case 'short-stub-shunt':
    case 'open-stub-series':
    case 'short-stub-series':
      return {
        kind: 'transmission-line',
        mode: 'ideal',
        attenuationUnit: 'db-per-m',
        attenuationRefValue: 0,
        attenuationRefFreqHz: 1e9,
        lossFrequencyModel: 'constant',
        temperatureK: STANDARD_NOISE_TEMP_K,
      };
  }
}

export function createDefaultNonIdealModelForElement(
  el: MatchingElement,
  centerFrequencyHz: number
): ComponentModelConfig {
  const fRef = Math.max(1e3, centerFrequencyHz);
  switch (el.kind) {
    case 'series-l':
    case 'shunt-l':
      return {
        kind: 'inductor',
        mode: 'non-ideal',
        lossSpec: 'q-at-freq',
        qualityFactor: 45,
        qFrequencyHz: fRef,
        esrScaling: 'sqrt-f',
        parasiticSpec: 'srf',
        selfResonantFrequencyHz: fRef * 4,
        temperatureK: STANDARD_NOISE_TEMP_K,
      };
    case 'series-c':
    case 'shunt-c':
      return {
        kind: 'capacitor',
        mode: 'non-ideal',
        lossSpec: 'esr',
        esrOhm: 0.25,
        esrScaling: 'constant',
        parasiticSpec: 'esl',
        seriesInductanceH: 0.4e-9,
        temperatureK: STANDARD_NOISE_TEMP_K,
      };
    case 'series-r':
    case 'shunt-r':
      return {
        kind: 'resistor',
        mode: 'non-ideal',
        seriesInductanceH: 0.5e-9,
        parallelCapacitanceF: 0.1e-12,
        temperatureK: STANDARD_NOISE_TEMP_K,
      };
    case 'tx-line':
    case 'open-stub-shunt':
    case 'short-stub-shunt':
    case 'open-stub-series':
    case 'short-stub-series':
      return {
        kind: 'transmission-line',
        mode: 'non-ideal',
        attenuationUnit: 'db-per-m',
        attenuationRefValue: 3.5,
        attenuationRefFreqHz: fRef,
        lossFrequencyModel: 'sqrt-f',
        temperatureK: STANDARD_NOISE_TEMP_K,
      };
  }
}

export function getEffectiveModelForElement(
  el: MatchingElement,
  modelMap?: MatchingElementModelMap | null
): ComponentModelConfig {
  const assigned = modelMap?.[el.id];
  if (assigned) return assigned;
  return createIdealComponentModelForElement(el);
}

// ── Validation ───────────────────────────────────────────────────────

export function validateComponentModel(
  model: ComponentModelConfig,
  nominalValue?: number
): ComponentModelDiagnostic[] {
  const diags: ComponentModelDiagnostic[] = [];
  const temp = model.temperatureK ?? STANDARD_NOISE_TEMP_K;
  if (!Number.isFinite(temp) || temp <= 0) {
    diags.push({
      severity: 'error',
      code: 'INVALID_TEMP',
      message: 'Component physical temperature must be strictly positive (K).',
    });
  }

  if (model.mode === 'ideal') {
    return diags;
  }

  if (model.kind === 'inductor') {
    if (nominalValue !== undefined && (!Number.isFinite(nominalValue) || nominalValue <= 0)) {
      diags.push({ severity: 'error', code: 'INVALID_L', message: 'Nominal inductance L must be finite and > 0 H.' });
    }
    if (model.lossSpec === 'esr') {
      if (model.esrOhm === undefined || !Number.isFinite(model.esrOhm) || model.esrOhm < 0) {
        diags.push({ severity: 'error', code: 'INVALID_ESR', message: 'Inductor series resistance R_s must be finite and ≥ 0 Ω.' });
      }
    } else if (model.lossSpec === 'q-at-freq') {
      if (model.qualityFactor === undefined || !Number.isFinite(model.qualityFactor) || model.qualityFactor <= 0) {
        diags.push({ severity: 'error', code: 'INVALID_Q', message: 'Inductor Q factor must be finite and > 0.' });
      }
      if (model.qFrequencyHz === undefined || !Number.isFinite(model.qFrequencyHz) || model.qFrequencyHz <= 0) {
        diags.push({ severity: 'error', code: 'INVALID_Q_FREQ', message: 'Inductor Q specification frequency must be finite and > 0 Hz.' });
      }
    }
    if (model.parasiticSpec === 'cp') {
      if (model.parallelCapacitanceF === undefined || !Number.isFinite(model.parallelCapacitanceF) || model.parallelCapacitanceF < 0) {
        diags.push({ severity: 'error', code: 'INVALID_CP', message: 'Inductor parasitic parallel capacitance C_p must be finite and ≥ 0 F.' });
      }
    } else if (model.parasiticSpec === 'srf') {
      if (model.selfResonantFrequencyHz === undefined || !Number.isFinite(model.selfResonantFrequencyHz) || model.selfResonantFrequencyHz <= 0) {
        diags.push({ severity: 'error', code: 'INVALID_SRF', message: 'Inductor self-resonant frequency f_SRF must be finite and > 0 Hz.' });
      }
    }
  } else if (model.kind === 'capacitor') {
    if (nominalValue !== undefined && (!Number.isFinite(nominalValue) || nominalValue <= 0)) {
      diags.push({ severity: 'error', code: 'INVALID_C', message: 'Nominal capacitance C must be finite and > 0 F.' });
    }
    if (model.lossSpec === 'esr') {
      if (model.esrOhm === undefined || !Number.isFinite(model.esrOhm) || model.esrOhm < 0) {
        diags.push({ severity: 'error', code: 'INVALID_ESR', message: 'Capacitor ESR must be finite and ≥ 0 Ω.' });
      }
    } else if (model.lossSpec === 'q-at-freq') {
      if (model.qualityFactor === undefined || !Number.isFinite(model.qualityFactor) || model.qualityFactor <= 0) {
        diags.push({ severity: 'error', code: 'INVALID_Q', message: 'Capacitor Q factor must be finite and > 0.' });
      }
      if (model.qFrequencyHz === undefined || !Number.isFinite(model.qFrequencyHz) || model.qFrequencyHz <= 0) {
        diags.push({ severity: 'error', code: 'INVALID_Q_FREQ', message: 'Capacitor Q specification frequency must be finite and > 0 Hz.' });
      }
    }
    if (model.parasiticSpec === 'esl') {
      if (model.seriesInductanceH === undefined || !Number.isFinite(model.seriesInductanceH) || model.seriesInductanceH < 0) {
        diags.push({ severity: 'error', code: 'INVALID_ESL', message: 'Capacitor ESL must be finite and ≥ 0 H.' });
      }
    } else if (model.parasiticSpec === 'srf') {
      if (model.selfResonantFrequencyHz === undefined || !Number.isFinite(model.selfResonantFrequencyHz) || model.selfResonantFrequencyHz <= 0) {
        diags.push({ severity: 'error', code: 'INVALID_SRF', message: 'Capacitor self-resonant frequency f_SRF must be finite and > 0 Hz.' });
      }
    }
  } else if (model.kind === 'resistor') {
    if (nominalValue !== undefined && (!Number.isFinite(nominalValue) || nominalValue < 0)) {
      diags.push({ severity: 'error', code: 'INVALID_R', message: 'Nominal resistance R must be finite and ≥ 0 Ω.' });
    }
    if (model.seriesInductanceH !== undefined && (!Number.isFinite(model.seriesInductanceH) || model.seriesInductanceH < 0)) {
      diags.push({ severity: 'error', code: 'INVALID_ESL', message: 'Resistor parasitic inductance L_s must be finite and ≥ 0 H.' });
    }
    if (model.parallelCapacitanceF !== undefined && (!Number.isFinite(model.parallelCapacitanceF) || model.parallelCapacitanceF < 0)) {
      diags.push({ severity: 'error', code: 'INVALID_CP', message: 'Resistor parasitic capacitance C_p must be finite and ≥ 0 F.' });
    }
  } else if (model.kind === 'transmission-line') {
    if (model.lossFrequencyModel === 'conductor-plus-dielectric') {
      const ac = model.conductorAttenuationRefValue ?? 0;
      const ad = model.dielectricAttenuationRefValue ?? 0;
      if (!Number.isFinite(ac) || ac < 0 || !Number.isFinite(ad) || ad < 0) {
        diags.push({ severity: 'error', code: 'INVALID_ALPHA', message: 'Conductor and dielectric attenuation values must be finite and ≥ 0.' });
      }
      if (!model.attenuationRefFreqHz || !Number.isFinite(model.attenuationRefFreqHz) || model.attenuationRefFreqHz <= 0) {
        diags.push({ severity: 'error', code: 'INVALID_ALPHA_FREQ', message: 'Reference frequency for attenuation must be finite and > 0 Hz.' });
      }
    } else {
      const a = model.attenuationRefValue ?? 0;
      if (!Number.isFinite(a) || a < 0) {
        diags.push({ severity: 'error', code: 'INVALID_ALPHA', message: 'Attenuation value must be finite and ≥ 0.' });
      }
      if (model.lossFrequencyModel === 'sqrt-f' && (!model.attenuationRefFreqHz || !Number.isFinite(model.attenuationRefFreqHz) || model.attenuationRefFreqHz <= 0)) {
        diags.push({ severity: 'error', code: 'INVALID_ALPHA_FREQ', message: 'Skin-effect loss requires a finite reference frequency > 0 Hz.' });
      }
    }
  }

  return diags;
}

// ── Derived Parasitic & Validity Helpers ─────────────────────────────

export function resolveInductorParams(
  inductanceH: number,
  model: InductorModelConfig
): {
  esrRefOhm: number;
  esrRefFreqHz: number;
  cpF: number;
  srfHz: number | null;
  dampedResFreqHz: number | null;
  error?: string;
} {
  if (!Number.isFinite(inductanceH) || inductanceH <= 0) {
    return { esrRefOhm: 0, esrRefFreqHz: 1e9, cpF: 0, srfHz: null, dampedResFreqHz: null, error: 'Invalid inductance.' };
  }
  if (model.mode === 'ideal') {
    return { esrRefOhm: 0, esrRefFreqHz: 1e9, cpF: 0, srfHz: null, dampedResFreqHz: null };
  }
  const diags = validateComponentModel(model, inductanceH);
  const err = diags.find((d) => d.severity === 'error');
  if (err) {
    return { esrRefOhm: 0, esrRefFreqHz: 1e9, cpF: 0, srfHz: null, dampedResFreqHz: null, error: err.message };
  }

  let esrRefOhm = 0;
  let esrRefFreqHz = model.qFrequencyHz ?? 1e9;
  if (model.lossSpec === 'esr') {
    esrRefOhm = model.esrOhm ?? 0;
    esrRefFreqHz = model.qFrequencyHz ?? 1e9;
  } else if (model.lossSpec === 'q-at-freq') {
    const fQ = model.qFrequencyHz!;
    const q = model.qualityFactor!;
    esrRefFreqHz = fQ;
    esrRefOhm = (TWO_PI * fQ * inductanceH) / q;
  }

  let cpF = 0;
  let srfHz: number | null = null;
  if (model.parasiticSpec === 'cp') {
    cpF = model.parallelCapacitanceF ?? 0;
    if (cpF > 0) {
      srfHz = 1 / (TWO_PI * Math.sqrt(inductanceH * cpF));
    }
  } else if (model.parasiticSpec === 'srf') {
    srfHz = model.selfResonantFrequencyHz!;
    const wSrf = TWO_PI * srfHz;
    cpF = 1 / (wSrf * wSrf * inductanceH);
  }

  let dampedResFreqHz: number | null = null;
  if (cpF > 0) {
    const disc = 1 / (inductanceH * cpF) - (esrRefOhm * esrRefOhm) / (inductanceH * inductanceH);
    if (disc > 0) {
      dampedResFreqHz = Math.sqrt(disc) / TWO_PI;
    }
  }

  return { esrRefOhm, esrRefFreqHz, cpF, srfHz, dampedResFreqHz };
}

export function resolveCapacitorParams(
  capacitanceF: number,
  model: CapacitorModelConfig
): {
  esrRefOhm: number;
  esrRefFreqHz: number;
  eslH: number;
  srfHz: number | null;
  error?: string;
} {
  if (!Number.isFinite(capacitanceF) || capacitanceF <= 0) {
    return { esrRefOhm: 0, esrRefFreqHz: 1e9, eslH: 0, srfHz: null, error: 'Invalid capacitance.' };
  }
  if (model.mode === 'ideal') {
    return { esrRefOhm: 0, esrRefFreqHz: 1e9, eslH: 0, srfHz: null };
  }
  const diags = validateComponentModel(model, capacitanceF);
  const err = diags.find((d) => d.severity === 'error');
  if (err) {
    return { esrRefOhm: 0, esrRefFreqHz: 1e9, eslH: 0, srfHz: null, error: err.message };
  }

  let esrRefOhm = 0;
  let esrRefFreqHz = model.qFrequencyHz ?? 1e9;
  if (model.lossSpec === 'esr') {
    esrRefOhm = model.esrOhm ?? 0;
    esrRefFreqHz = model.qFrequencyHz ?? 1e9;
  } else if (model.lossSpec === 'q-at-freq') {
    const fQ = model.qFrequencyHz!;
    const q = model.qualityFactor!;
    esrRefFreqHz = fQ;
    esrRefOhm = 1 / (TWO_PI * fQ * capacitanceF * q);
  }

  let eslH = 0;
  let srfHz: number | null = null;
  if (model.parasiticSpec === 'esl') {
    eslH = model.seriesInductanceH ?? 0;
    if (eslH > 0) {
      srfHz = 1 / (TWO_PI * Math.sqrt(eslH * capacitanceF));
    }
  } else if (model.parasiticSpec === 'srf') {
    srfHz = model.selfResonantFrequencyHz!;
    const wSrf = TWO_PI * srfHz;
    eslH = 1 / (wSrf * wSrf * capacitanceF);
  }

  return { esrRefOhm, esrRefFreqHz, eslH, srfHz };
}

function classifySrfRegion(frequencyHz: number, srfHz: number | null): ModelValidityRegion {
  if (srfHz === null || !Number.isFinite(srfHz) || srfHz <= 0) return 'valid';
  const ratio = frequencyHz / srfHz;
  if (ratio > 1.05) return 'beyond-srf';
  if (ratio >= 0.95) return 'near-srf';
  if (ratio >= 0.7) return 'approaching-srf';
  return 'valid';
}

function scaleEsr(
  esrRefOhm: number,
  esrRefFreqHz: number,
  frequencyHz: number,
  scaling: 'constant' | 'sqrt-f' | undefined
): number {
  if (esrRefOhm <= 0) return 0;
  if (scaling === 'sqrt-f' && esrRefFreqHz > 0) {
    return esrRefOhm * Math.sqrt(frequencyHz / esrRefFreqHz);
  }
  return esrRefOhm;
}

// ── Core Point Evaluators ────────────────────────────────────────────

export function evaluateInductorPoint(
  inductanceH: number,
  frequencyHz: number,
  model: InductorModelConfig
): EvaluatedComponentPoint {
  if (!Number.isFinite(frequencyHz) || frequencyHz <= 0 || !Number.isFinite(inductanceH) || inductanceH <= 0) {
    return {
      frequencyHz,
      valid: false,
      validityRegion: 'invalid',
      impedance: null,
      admittance: null,
      esrOhm: null,
      reactanceOhm: null,
      qualityFactor: null,
      signedQualityFactor: null,
      dissipationFactor: null,
      selfResonantFrequencyHz: null,
      dampedResonantFrequencyHz: null,
      parasiticNote: null,
      warnings: ['Frequency and inductance must be strictly positive finite values.'],
    };
  }

  const p = resolveInductorParams(inductanceH, model);
  if (p.error) {
    return {
      frequencyHz,
      valid: false,
      validityRegion: 'invalid',
      impedance: null,
      admittance: null,
      esrOhm: null,
      reactanceOhm: null,
      qualityFactor: null,
      signedQualityFactor: null,
      dissipationFactor: null,
      selfResonantFrequencyHz: null,
      dampedResonantFrequencyHz: null,
      parasiticNote: null,
      warnings: [p.error],
    };
  }

  const omega = TWO_PI * frequencyHz;
  const rs = scaleEsr(p.esrRefOhm, p.esrRefFreqHz, frequencyHz, model.esrScaling);
  const zBranch = complex(rs, omega * inductanceH);
  const yBranch = complexDiv(complex(1, 0), zBranch);
  if (!yBranch) {
    return {
      frequencyHz,
      valid: false,
      validityRegion: 'invalid',
      impedance: null,
      admittance: null,
      esrOhm: rs,
      reactanceOhm: null,
      qualityFactor: null,
      signedQualityFactor: null,
      dissipationFactor: null,
      selfResonantFrequencyHz: p.srfHz,
      dampedResonantFrequencyHz: p.dampedResFreqHz,
      parasiticNote: null,
      warnings: ['Inductor branch admittance is singular.'],
    };
  }
  const yTotal = complex(yBranch.re, yBranch.im + omega * p.cpF);
  const zTotal = complexDiv(complex(1, 0), yTotal);
  const warnings: string[] = [];
  const region = classifySrfRegion(frequencyHz, p.srfHz);
  if (region === 'approaching-srf') {
    warnings.push('Approaching inductor self-resonance (0.7–0.95 f_SRF): effective L increases rapidly.');
  } else if (region === 'near-srf') {
    warnings.push('Near inductor self-resonance (±5% of f_SRF): lumped model exhibits extreme impedance peaking.');
  } else if (region === 'beyond-srf') {
    warnings.push('Above inductor self-resonance (>1.05 f_SRF): component behaves capacitively (simplified lumped model may be inaccurate).');
  }

  if (!zTotal || !isComplexFinite(zTotal)) {
    return {
      frequencyHz,
      valid: false,
      validityRegion: region === 'valid' ? 'invalid' : region,
      impedance: null,
      admittance: yTotal,
      esrOhm: rs,
      reactanceOhm: null,
      qualityFactor: null,
      signedQualityFactor: null,
      dissipationFactor: null,
      selfResonantFrequencyHz: p.srfHz,
      dampedResonantFrequencyHz: p.dampedResFreqHz,
      parasiticNote: null,
      warnings: [...warnings, 'Impedance is singular at resonance.'],
    };
  }

  const re = Math.max(0, zTotal.re);
  const im = zTotal.im;
  const qSigned = re > SINGULAR_TOL ? im / re : null;
  const qMag = qSigned !== null ? Math.abs(qSigned) : null;
  const df = qMag !== null && qMag > SINGULAR_TOL ? 1 / qMag : re === 0 ? 0 : null;

  return {
    frequencyHz,
    valid: true,
    validityRegion: region,
    impedance: zTotal,
    admittance: yTotal,
    esrOhm: rs,
    reactanceOhm: im,
    qualityFactor: qMag,
    signedQualityFactor: qSigned,
    dissipationFactor: df,
    selfResonantFrequencyHz: p.srfHz,
    dampedResonantFrequencyHz: p.dampedResFreqHz,
    parasiticNote:
      region === 'beyond-srf'
        ? 'Capacitive region above SRF'
        : p.cpF > 0
        ? `C_p = ${(p.cpF * 1e12).toFixed(3)} pF`
        : null,
    warnings,
  };
}

export function evaluateCapacitorPoint(
  capacitanceF: number,
  frequencyHz: number,
  model: CapacitorModelConfig
): EvaluatedComponentPoint {
  if (!Number.isFinite(frequencyHz) || frequencyHz <= 0 || !Number.isFinite(capacitanceF) || capacitanceF <= 0) {
    return {
      frequencyHz,
      valid: false,
      validityRegion: 'invalid',
      impedance: null,
      admittance: null,
      esrOhm: null,
      reactanceOhm: null,
      qualityFactor: null,
      signedQualityFactor: null,
      dissipationFactor: null,
      selfResonantFrequencyHz: null,
      dampedResonantFrequencyHz: null,
      parasiticNote: null,
      warnings: ['Frequency and capacitance must be strictly positive finite values.'],
    };
  }

  const p = resolveCapacitorParams(capacitanceF, model);
  if (p.error) {
    return {
      frequencyHz,
      valid: false,
      validityRegion: 'invalid',
      impedance: null,
      admittance: null,
      esrOhm: null,
      reactanceOhm: null,
      qualityFactor: null,
      signedQualityFactor: null,
      dissipationFactor: null,
      selfResonantFrequencyHz: null,
      dampedResonantFrequencyHz: null,
      parasiticNote: null,
      warnings: [p.error],
    };
  }

  const omega = TWO_PI * frequencyHz;
  const rs = scaleEsr(p.esrRefOhm, p.esrRefFreqHz, frequencyHz, model.esrScaling);
  const im = omega * p.eslH - 1 / (omega * capacitanceF);
  const zTotal = complex(rs, im);
  const yTotal = complexDiv(complex(1, 0), zTotal);
  const warnings: string[] = [];
  const region = classifySrfRegion(frequencyHz, p.srfHz);
  if (region === 'approaching-srf') {
    warnings.push('Approaching capacitor series self-resonance (0.7–0.95 f_SRF): effective C increases.');
  } else if (region === 'near-srf') {
    warnings.push('Near capacitor series self-resonance (±5% of f_SRF): reactance crosses zero and Z ≈ ESR.');
  } else if (region === 'beyond-srf') {
    warnings.push('Above capacitor self-resonance (>1.05 f_SRF): component behaves inductively (ESL dominated).');
  }

  const qSigned = rs > SINGULAR_TOL ? im / rs : null;
  const qMag = qSigned !== null ? Math.abs(qSigned) : null;
  const df = qMag !== null && qMag > SINGULAR_TOL ? 1 / qMag : rs === 0 ? 0 : null;

  return {
    frequencyHz,
    valid: true,
    validityRegion: region,
    impedance: zTotal,
    admittance: yTotal,
    esrOhm: rs,
    reactanceOhm: im,
    qualityFactor: qMag,
    signedQualityFactor: qSigned,
    dissipationFactor: df,
    selfResonantFrequencyHz: p.srfHz,
    dampedResonantFrequencyHz: p.srfHz,
    parasiticNote:
      region === 'beyond-srf'
        ? 'Inductive region above SRF'
        : p.eslH > 0
        ? `ESL = ${(p.eslH * 1e9).toFixed(3)} nH`
        : null,
    warnings,
  };
}

export function evaluateResistorPoint(
  resistanceOhm: number,
  frequencyHz: number,
  model: ResistorModelConfig
): EvaluatedComponentPoint {
  if (!Number.isFinite(frequencyHz) || frequencyHz <= 0 || !Number.isFinite(resistanceOhm) || resistanceOhm < 0) {
    return {
      frequencyHz,
      valid: false,
      validityRegion: 'invalid',
      impedance: null,
      admittance: null,
      esrOhm: null,
      reactanceOhm: null,
      qualityFactor: null,
      signedQualityFactor: null,
      dissipationFactor: null,
      selfResonantFrequencyHz: null,
      dampedResonantFrequencyHz: null,
      parasiticNote: null,
      warnings: ['Frequency must be > 0 Hz and resistance must be ≥ 0 Ω.'],
    };
  }
  const diags = validateComponentModel(model, resistanceOhm);
  const err = diags.find((d) => d.severity === 'error');
  if (err) {
    return {
      frequencyHz,
      valid: false,
      validityRegion: 'invalid',
      impedance: null,
      admittance: null,
      esrOhm: null,
      reactanceOhm: null,
      qualityFactor: null,
      signedQualityFactor: null,
      dissipationFactor: null,
      selfResonantFrequencyHz: null,
      dampedResonantFrequencyHz: null,
      parasiticNote: null,
      warnings: [err.message],
    };
  }

  const ls = model.mode === 'non-ideal' ? model.seriesInductanceH ?? 0 : 0;
  const cp = model.mode === 'non-ideal' ? model.parallelCapacitanceF ?? 0 : 0;
  const omega = TWO_PI * frequencyHz;
  const zBranch = complex(resistanceOhm, omega * ls);
  const srfHz = ls > 0 && cp > 0 ? 1 / (TWO_PI * Math.sqrt(ls * cp)) : null;

  let zTotal: ComplexNumber | null;
  let yTotal: ComplexNumber | null;
  if (cp > 0) {
    const yB = complexDiv(complex(1, 0), zBranch);
    if (!yB) {
      return {
        frequencyHz,
        valid: false,
        validityRegion: 'invalid',
        impedance: null,
        admittance: null,
        esrOhm: resistanceOhm,
        reactanceOhm: null,
        qualityFactor: null,
        signedQualityFactor: null,
        dissipationFactor: null,
        selfResonantFrequencyHz: srfHz,
        dampedResonantFrequencyHz: null,
        parasiticNote: null,
        warnings: ['Singular resistor branch admittance (R = 0, L_s = 0 with shunt C_p).'],
      };
    }
    yTotal = complex(yB.re, yB.im + omega * cp);
    zTotal = complexDiv(complex(1, 0), yTotal);
  } else {
    zTotal = zBranch;
    yTotal = complexDiv(complex(1, 0), zBranch);
  }

  const warnings: string[] = [];
  const region = classifySrfRegion(frequencyHz, srfHz);
  if (region === 'near-srf' || region === 'beyond-srf') {
    warnings.push('Resistor parasitic L_s/C_p resonance reached: impedance deviates strongly from nominal R.');
  } else if (zTotal && resistanceOhm > 0 && Math.abs(zTotal.im) / resistanceOhm > 0.5) {
    warnings.push('Parasitic reactance exceeds 50% of nominal resistance R.');
  }

  return {
    frequencyHz,
    valid: zTotal !== null && isComplexFinite(zTotal),
    validityRegion: zTotal ? region : 'invalid',
    impedance: zTotal,
    admittance: yTotal,
    esrOhm: zTotal ? zTotal.re : resistanceOhm,
    reactanceOhm: zTotal ? zTotal.im : null,
    qualityFactor: zTotal && zTotal.re > SINGULAR_TOL ? Math.abs(zTotal.im / zTotal.re) : null,
    signedQualityFactor: zTotal && zTotal.re > SINGULAR_TOL ? zTotal.im / zTotal.re : null,
    dissipationFactor: null,
    selfResonantFrequencyHz: srfHz,
    dampedResonantFrequencyHz: null,
    parasiticNote: ls > 0 || cp > 0 ? `L_s=${(ls * 1e9).toFixed(2)} nH, C_p=${(cp * 1e12).toFixed(2)} pF` : null,
    warnings,
  };
}

export function evaluateTransmissionLineLossPoint(
  lengthM: number,
  velocityFactor: number,
  frequencyHz: number,
  model: TransmissionLineModelConfig
): EvaluatedTransmissionLineLossPoint {
  if (
    !Number.isFinite(frequencyHz) ||
    frequencyHz <= 0 ||
    !Number.isFinite(lengthM) ||
    lengthM < 0 ||
    !Number.isFinite(velocityFactor) ||
    velocityFactor <= 0 ||
    velocityFactor > 1
  ) {
    return {
      frequencyHz,
      valid: false,
      alphaNpPerM: 0,
      alphaDbPerM: 0,
      betaRadPerM: 0,
      gamma: complex(0, 0),
      attenuationTotalNp: 0,
      attenuationTotalDb: 0,
      oneWayPowerFactor: 1,
      electricalLengthDeg: 0,
      warnings: ['Invalid frequency, length, or velocity factor for transmission line.'],
    };
  }

  const diags = validateComponentModel(model);
  const err = diags.find((d) => d.severity === 'error');
  if (err) {
    return {
      frequencyHz,
      valid: false,
      alphaNpPerM: 0,
      alphaDbPerM: 0,
      betaRadPerM: 0,
      gamma: complex(0, 0),
      attenuationTotalNp: 0,
      attenuationTotalDb: 0,
      oneWayPowerFactor: 1,
      electricalLengthDeg: 0,
      warnings: [err.message],
    };
  }

  const omega = TWO_PI * frequencyHz;
  const vp = velocityFactor * SPEED_OF_LIGHT_M_PER_S;
  const betaRadPerM = omega / vp;
  let alphaNpPerM = 0;
  const warnings: string[] = [];

  if (model.mode === 'non-ideal') {
    const fRef = model.attenuationRefFreqHz ?? frequencyHz;
    if (model.lossFrequencyModel === 'constant') {
      alphaNpPerM = convertAttenuationToNpPerM(model.attenuationRefValue ?? 0, model.attenuationUnit);
    } else if (model.lossFrequencyModel === 'sqrt-f') {
      const alphaRef = convertAttenuationToNpPerM(model.attenuationRefValue ?? 0, model.attenuationUnit);
      alphaNpPerM = alphaRef * Math.sqrt(frequencyHz / fRef);
    } else {
      const ac = convertAttenuationToNpPerM(model.conductorAttenuationRefValue ?? 0, model.attenuationUnit);
      const ad = convertAttenuationToNpPerM(model.dielectricAttenuationRefValue ?? 0, model.attenuationUnit);
      const ratio = frequencyHz / fRef;
      alphaNpPerM = ac * Math.sqrt(ratio) + ad * ratio;
    }
  }

  const alphaDbPerM = convertNpPerMToDbPerM(alphaNpPerM);
  const attenuationTotalNp = alphaNpPerM * lengthM;
  const attenuationTotalDb = alphaDbPerM * lengthM;
  const oneWayPowerFactor = Math.exp(-2 * attenuationTotalNp);
  const electricalLengthDeg = (betaRadPerM * lengthM * 180) / Math.PI;

  if (betaRadPerM > 0 && alphaNpPerM / betaRadPerM > 0.1) {
    warnings.push('High loss (α/β > 0.1): real Z_c TEM approximation may become inaccurate.');
  }

  return {
    frequencyHz,
    valid: true,
    alphaNpPerM,
    alphaDbPerM,
    betaRadPerM,
    gamma: complex(alphaNpPerM, betaRadPerM),
    attenuationTotalNp,
    attenuationTotalDb,
    oneWayPowerFactor,
    electricalLengthDeg,
    warnings,
  };
}

// ── Element ABCD Evaluation With Non-Ideal Model Support ─────────────

function seriesAbcd(z: ComplexNumber): TwoPortAbcdParameters {
  return { a: complex(1, 0), b: z, c: complex(0, 0), d: complex(1, 0) };
}

function shuntAbcd(y: ComplexNumber): TwoPortAbcdParameters {
  return { a: complex(1, 0), b: complex(0, 0), c: y, d: complex(1, 0) };
}

/**
 * Evaluates a single matching element's exact ABCD matrix using its configured
 * ideal or non-ideal model. Returns explicit warnings and validity region.
 */
export function evaluateMatchingElementWithModel(
  el: MatchingElement,
  frequencyHz: number,
  model?: ComponentModelConfig | null
): {
  abcd: TwoPortAbcdParameters | null;
  validityRegion: ModelValidityRegion;
  warnings: readonly string[];
} {
  if (!Number.isFinite(frequencyHz) || frequencyHz <= 0) {
    return { abcd: null, validityRegion: 'invalid', warnings: ['Frequency must be > 0 Hz.'] };
  }
  const effModel = model ?? createIdealComponentModelForElement(el);

  switch (el.kind) {
    case 'series-l': {
      if (effModel.kind !== 'inductor') return { abcd: null, validityRegion: 'invalid', warnings: ['Mismatched model kind for inductor.'] };
      const pt = evaluateInductorPoint(el.inductanceH ?? 0, frequencyHz, effModel);
      return { abcd: pt.valid && pt.impedance ? seriesAbcd(pt.impedance) : null, validityRegion: pt.validityRegion, warnings: pt.warnings };
    }
    case 'shunt-l': {
      if (effModel.kind !== 'inductor') return { abcd: null, validityRegion: 'invalid', warnings: ['Mismatched model kind for inductor.'] };
      const pt = evaluateInductorPoint(el.inductanceH ?? 0, frequencyHz, effModel);
      return { abcd: pt.valid && pt.admittance ? shuntAbcd(pt.admittance) : null, validityRegion: pt.validityRegion, warnings: pt.warnings };
    }
    case 'series-c': {
      if (effModel.kind !== 'capacitor') return { abcd: null, validityRegion: 'invalid', warnings: ['Mismatched model kind for capacitor.'] };
      const pt = evaluateCapacitorPoint(el.capacitanceF ?? 0, frequencyHz, effModel);
      return { abcd: pt.valid && pt.impedance ? seriesAbcd(pt.impedance) : null, validityRegion: pt.validityRegion, warnings: pt.warnings };
    }
    case 'shunt-c': {
      if (effModel.kind !== 'capacitor') return { abcd: null, validityRegion: 'invalid', warnings: ['Mismatched model kind for capacitor.'] };
      const pt = evaluateCapacitorPoint(el.capacitanceF ?? 0, frequencyHz, effModel);
      return { abcd: pt.valid && pt.admittance ? shuntAbcd(pt.admittance) : null, validityRegion: pt.validityRegion, warnings: pt.warnings };
    }
    case 'series-r': {
      if (effModel.kind !== 'resistor') return { abcd: null, validityRegion: 'invalid', warnings: ['Mismatched model kind for resistor.'] };
      const pt = evaluateResistorPoint(el.resistanceOhm ?? 0, frequencyHz, effModel);
      return { abcd: pt.valid && pt.impedance ? seriesAbcd(pt.impedance) : null, validityRegion: pt.validityRegion, warnings: pt.warnings };
    }
    case 'shunt-r': {
      if (effModel.kind !== 'resistor') return { abcd: null, validityRegion: 'invalid', warnings: ['Mismatched model kind for resistor.'] };
      const pt = evaluateResistorPoint(el.resistanceOhm ?? 0, frequencyHz, effModel);
      return { abcd: pt.valid && pt.admittance ? shuntAbcd(pt.admittance) : null, validityRegion: pt.validityRegion, warnings: pt.warnings };
    }
    case 'tx-line':
    case 'open-stub-shunt':
    case 'short-stub-shunt':
    case 'open-stub-series':
    case 'short-stub-series': {
      if (effModel.kind !== 'transmission-line') {
        return { abcd: null, validityRegion: 'invalid', warnings: ['Mismatched model kind for transmission line / stub.'] };
      }
      const zc = el.characteristicImpedanceOhm ?? 0;
      const lengthM = el.lengthM ?? 0;
      const vf = el.velocityFactor ?? 1;
      if (!Number.isFinite(zc) || zc <= 0) {
        return { abcd: null, validityRegion: 'invalid', warnings: ['Characteristic impedance Z_c must be > 0 Ω.'] };
      }
      const linePt = evaluateTransmissionLineLossPoint(lengthM, vf, frequencyHz, effModel);
      if (!linePt.valid) {
        return { abcd: null, validityRegion: 'invalid', warnings: linePt.warnings };
      }
      const gammaL = complex(linePt.gamma.re * lengthM, linePt.gamma.im * lengthM);

      if (el.kind === 'tx-line') {
        if (effModel.mode === 'ideal' || linePt.alphaNpPerM === 0) {
          const cosT = Math.cos(gammaL.im);
          const sinT = Math.sin(gammaL.im);
          return {
            abcd: {
              a: complex(cosT, 0),
              b: complex(0, zc * sinT),
              c: complex(0, sinT / zc),
              d: complex(cosT, 0),
            },
            validityRegion: 'valid',
            warnings: linePt.warnings,
          };
        }
        const coshG = complexCosh(gammaL);
        const sinhG = complexSinh(gammaL);
        return {
          abcd: {
            a: coshG,
            b: complex(zc * sinhG.re, zc * sinhG.im),
            c: complex(sinhG.re / zc, sinhG.im / zc),
            d: coshG,
          },
          validityRegion: 'valid',
          warnings: linePt.warnings,
        };
      }

      // Stubs: exact lossy input impedance/admittance using coth/tanh(γl)
      // Open stub: Z_in = Z_c · coth(γl), Y_in = tanh(γl) / Z_c
      // Short stub: Z_in = Z_c · tanh(γl), Y_in = coth(γl) / Z_c
      if (el.kind === 'open-stub-shunt') {
        const th = complexTanhStable(gammaL);
        if (!th) return { abcd: null, validityRegion: 'invalid', warnings: [...linePt.warnings, 'Open stub admittance singular.'] };
        const yStub = complex(th.re / zc, th.im / zc);
        return { abcd: isComplexFinite(yStub) ? shuntAbcd(yStub) : null, validityRegion: 'valid', warnings: linePt.warnings };
      }
      if (el.kind === 'short-stub-shunt') {
        const cth = complexCoth(gammaL);
        if (!cth) return { abcd: null, validityRegion: 'invalid', warnings: [...linePt.warnings, 'Short stub admittance singular.'] };
        const yStub = complex(cth.re / zc, cth.im / zc);
        return { abcd: isComplexFinite(yStub) ? shuntAbcd(yStub) : null, validityRegion: 'valid', warnings: linePt.warnings };
      }
      if (el.kind === 'open-stub-series') {
        const cth = complexCoth(gammaL);
        if (!cth) return { abcd: null, validityRegion: 'invalid', warnings: [...linePt.warnings, 'Series open stub impedance singular.'] };
        const zStub = complex(zc * cth.re, zc * cth.im);
        return { abcd: isComplexFinite(zStub) ? seriesAbcd(zStub) : null, validityRegion: 'valid', warnings: linePt.warnings };
      }
      // short-stub-series
      const th = complexTanhStable(gammaL);
      if (!th) return { abcd: null, validityRegion: 'invalid', warnings: [...linePt.warnings, 'Series short stub impedance singular.'] };
      const zStub = complex(zc * th.re, zc * th.im);
      return { abcd: isComplexFinite(zStub) ? seriesAbcd(zStub) : null, validityRegion: 'valid', warnings: linePt.warnings };
    }
  }
}

// ── Passive Thermal Noise (Exact Bosma FDT) ──────────────────────────

/**
 * Evaluates exact passive thermal noise for a linear two-port network at
 * physical temperature `physicalTempK` referenced to `referenceTempK` (T0 = 290 K).
 *
 * Uses Bosma's exact noise-wave covariance C_norm = (T / T0) · (I − S·S†) and
 * cross-checks the fluctuation-dissipation identity:
 *   F(Γ_S) = 1 + (T / T0) · (1 / G_A(Γ_S) − 1)
 *
 * Pass `noiseAccountingMode = 'equivalent-noise-parameters'` when the caller
 * already accounts for the same network's noise via IEEE noise parameters to
 * prevent double-counting.
 */
export function evaluatePassiveThermalNoise(params: {
  sParams: TwoPortSParameters;
  sourceGamma: ComplexNumber;
  physicalTempK?: number;
  referenceTempK?: number;
  noiseAccountingMode?: 'component-thermal' | 'equivalent-noise-parameters' | 'none';
}): PassiveThermalNoisePoint {
  const {
    sParams,
    sourceGamma,
    physicalTempK = STANDARD_NOISE_TEMP_K,
    referenceTempK = STANDARD_NOISE_TEMP_K,
    noiseAccountingMode = 'component-thermal',
  } = params;

  if (noiseAccountingMode !== 'component-thermal') {
    return {
      frequencyHz: 0,
      valid: false,
      noiseFactor: null,
      noiseFigureDb: null,
      equivalentNoiseTempK: null,
      inputExcessNoisePsdWPerHz: null,
      fdtConsistencyError: null,
      sourceMode: noiseAccountingMode,
      warning:
        noiseAccountingMode === 'equivalent-noise-parameters'
          ? 'Component-level passive thermal noise suppressed to prevent double-counting with IEEE equivalent noise parameters.'
          : 'Passive thermal noise evaluation disabled.',
    };
  }

  if (!Number.isFinite(physicalTempK) || physicalTempK <= 0 || !Number.isFinite(referenceTempK) || referenceTempK <= 0) {
    return {
      frequencyHz: 0,
      valid: false,
      noiseFactor: null,
      noiseFigureDb: null,
      equivalentNoiseTempK: null,
      inputExcessNoisePsdWPerHz: null,
      fdtConsistencyError: null,
      sourceMode: noiseAccountingMode,
      warning: 'Physical and reference temperatures must be strictly positive (K).',
    };
  }

  const gS = sourceGamma;
  const gSMagSq = gS.re * gS.re + gS.im * gS.im;
  if (gSMagSq >= 1 - 1e-12) {
    return {
      frequencyHz: 0,
      valid: false,
      noiseFactor: null,
      noiseFigureDb: null,
      equivalentNoiseTempK: null,
      inputExcessNoisePsdWPerHz: null,
      fdtConsistencyError: null,
      sourceMode: noiseAccountingMode,
      warning: 'Passive source reflection must satisfy |Γ_S| < 1 for finite available source noise power.',
    };
  }

  // Exact Bosma normalized covariance C_norm = (T / T0) · (I − S·S†)
  const cNorm = buildPassiveNoiseWaveCovariance(sParams, physicalTempK, referenceTempK);

  // Output noise-wave projection for open-circuited/arbitrary passive output (Γ_out):
  // Let D = 1 − S11·Γ_S and k = S21·Γ_S / D.
  // Total output-referred internal noise wave variance (normalized to k_B T0):
  //   E[|b_n,out|²] = c22 + 2 Re(k* c12) + |k|² c11
  // Source available noise delivered to output (normalized to k_B T0):
  //   S_out,src = (1 − |Γ_S|²) · |S21 / D|²
  // Wait — exact IEEE noise factor F(Γ_S) = 1 + E[|b_n,out|²] / S_out,src
  const oneMinusS11G = complexSub(complex(1, 0), complexMul(sParams.s11, gS));
  const dMagSq = oneMinusS11G.re * oneMinusS11G.re + oneMinusS11G.im * oneMinusS11G.im;
  if (dMagSq <= SINGULAR_TOL) {
    return {
      frequencyHz: 0,
      valid: false,
      noiseFactor: null,
      noiseFigureDb: null,
      equivalentNoiseTempK: null,
      inputExcessNoisePsdWPerHz: null,
      fdtConsistencyError: null,
      sourceMode: noiseAccountingMode,
      warning: 'Input termination singularity (1 − S11·Γ_S = 0).',
    };
  }
  const s21MagSq = sParams.s21.re * sParams.s21.re + sParams.s21.im * sParams.s21.im;
  if (s21MagSq <= 1e-18) {
    return {
      frequencyHz: 0,
      valid: false,
      noiseFactor: null,
      noiseFigureDb: null,
      equivalentNoiseTempK: null,
      inputExcessNoisePsdWPerHz: null,
      fdtConsistencyError: null,
      sourceMode: noiseAccountingMode,
      warning: 'Zero forward transmission (|S21| = 0): noise factor diverges.',
    };
  }

  const k = complexDiv(complexMul(sParams.s21, gS), oneMinusS11G)!;
  const kMagSq = k.re * k.re + k.im * k.im;
  const kC12 = complexMul(k, cNorm.c12);
  const internalOutNorm = Math.max(0, cNorm.c22.re + 2 * kC12.re + kMagSq * cNorm.c11.re);
  const srcOutNorm = ((1 - gSMagSq) * s21MagSq) / dMagSq;
  const fBosma = 1 + internalOutNorm / srcOutNorm;

  // Independent FDT cross-check via available gain G_A:
  //   Γ_out = S22 + (S12·S21·Γ_S) / (1 − S11·Γ_S)
  //   G_A = [(1 − |Γ_S|²) · |S21|²] / [|1 − S11·Γ_S|² · (1 − |Γ_out|²)]
  const s12s21 = complexMul(sParams.s12, sParams.s21);
  const gammaOut = complexAdd(sParams.s22, complexDiv(complexMul(s12s21, gS), oneMinusS11G)!);
  const gOutMagSq = gammaOut.re * gammaOut.re + gammaOut.im * gammaOut.im;
  const oneMinusGOutSq = Math.max(1e-15, 1 - gOutMagSq);
  const gA = srcOutNorm / oneMinusGOutSq;
  const fFdt = gA > 0 ? 1 + (physicalTempK / referenceTempK) * Math.max(0, 1 / gA - 1) : fBosma;

  // Clamp numerical round-off floor at F >= 1 for passive networks
  const noiseFactor = Math.max(1, fBosma);
  const noiseFigureDb = 10 * Math.log10(noiseFactor);
  const equivalentNoiseTempK = referenceTempK * (noiseFactor - 1);
  const inputExcessNoisePsdWPerHz = BOLTZMANN_CONSTANT_J_PER_K * equivalentNoiseTempK;
  const fdtConsistencyError = Math.abs(fBosma - fFdt);

  return {
    frequencyHz: 0,
    valid: Number.isFinite(noiseFactor) && Number.isFinite(noiseFigureDb),
    noiseFactor,
    noiseFigureDb,
    equivalentNoiseTempK,
    inputExcessNoisePsdWPerHz,
    fdtConsistencyError,
    sourceMode: noiseAccountingMode,
  };
}

// ── Single-Component Frequency Sweep Helper ──────────────────────────

export function evaluateElementModelSweep(
  el: MatchingElement,
  model: ComponentModelConfig,
  sweep: { startHz: number; stopHz: number; points: number; spacing: FrequencySweepSpacing }
): ComponentSweepResult {
  const grid = generateFrequencyGrid(sweep);
  if (!grid.ok || !grid.value) {
    return {
      ok: false,
      error: grid.ok ? 'Failed to generate frequency grid.' : grid.error,
      elementId: el.id,
      label: el.label,
      model,
      selfResonantFrequencyHz: null,
      derivedEsrAtRefOhm: null,
      derivedParasiticValue: null,
      derivedParasiticUnit: null,
      points: [],
      warnings: [],
    };
  }

  const points: EvaluatedComponentPoint[] = [];
  const warningSet = new Set<string>();
  let srfHz: number | null = null;
  let derivedEsr: number | null = null;
  let derivedParasitic: number | null = null;
  let derivedUnit: 'F' | 'H' | null = null;

  if (model.kind === 'inductor' && el.inductanceH) {
    const p = resolveInductorParams(el.inductanceH, model);
    srfHz = p.srfHz;
    derivedEsr = p.esrRefOhm;
    if (p.cpF > 0) {
      derivedParasitic = p.cpF;
      derivedUnit = 'F';
    }
    for (const f of grid.value) {
      const pt = evaluateInductorPoint(el.inductanceH, f, model);
      pt.warnings.forEach((w) => warningSet.add(w));
      points.push(pt);
    }
  } else if (model.kind === 'capacitor' && el.capacitanceF) {
    const p = resolveCapacitorParams(el.capacitanceF, model);
    srfHz = p.srfHz;
    derivedEsr = p.esrRefOhm;
    if (p.eslH > 0) {
      derivedParasitic = p.eslH;
      derivedUnit = 'H';
    }
    for (const f of grid.value) {
      const pt = evaluateCapacitorPoint(el.capacitanceF, f, model);
      pt.warnings.forEach((w) => warningSet.add(w));
      points.push(pt);
    }
  } else if (model.kind === 'resistor' && el.resistanceOhm !== undefined) {
    for (const f of grid.value) {
      const pt = evaluateResistorPoint(el.resistanceOhm, f, model);
      if (pt.selfResonantFrequencyHz !== null) srfHz = pt.selfResonantFrequencyHz;
      pt.warnings.forEach((w) => warningSet.add(w));
      points.push(pt);
    }
  }

  return {
    ok: true,
    elementId: el.id,
    label: el.label,
    model,
    selfResonantFrequencyHz: srfHz,
    derivedEsrAtRefOhm: derivedEsr,
    derivedParasiticValue: derivedParasitic,
    derivedParasiticUnit: derivedUnit,
    points,
    warnings: [...warningSet],
  };
}

// ── Human-Readable Summary Formatter ─────────────────────────────────

export function describeComponentModel(
  el: MatchingElement,
  model: ComponentModelConfig
): string {
  if (model.mode === 'ideal') {
    return model.kind === 'transmission-line' ? 'Ideal lossless line' : 'Ideal lossless';
  }
  if (model.kind === 'inductor') {
    const parts: string[] = [];
    if (model.lossSpec === 'esr') parts.push(`R_s=${(model.esrOhm ?? 0).toFixed(3)} Ω`);
    else if (model.lossSpec === 'q-at-freq') {
      parts.push(`Q=${model.qualityFactor ?? 0} @ ${((model.qFrequencyHz ?? 0) / 1e9).toFixed(3)} GHz`);
    }
    if (model.parasiticSpec === 'cp' && (model.parallelCapacitanceF ?? 0) > 0) {
      parts.push(`C_p=${((model.parallelCapacitanceF ?? 0) * 1e12).toFixed(3)} pF`);
    } else if (model.parasiticSpec === 'srf' && (model.selfResonantFrequencyHz ?? 0) > 0) {
      parts.push(`SRF=${((model.selfResonantFrequencyHz ?? 0) / 1e9).toFixed(3)} GHz`);
    }
    if (el.inductanceH && model.lossSpec === 'q-at-freq' && model.esrScaling === 'sqrt-f') {
      parts.push('√f skin');
    }
    return parts.length ? `Non-ideal (${parts.join(', ')})` : 'Non-ideal (lossless params)';
  }
  if (model.kind === 'capacitor') {
    const parts: string[] = [];
    if (model.lossSpec === 'esr') parts.push(`ESR=${(model.esrOhm ?? 0).toFixed(3)} Ω`);
    else if (model.lossSpec === 'q-at-freq') {
      parts.push(`Q=${model.qualityFactor ?? 0} @ ${((model.qFrequencyHz ?? 0) / 1e9).toFixed(3)} GHz`);
    }
    if (model.parasiticSpec === 'esl' && (model.seriesInductanceH ?? 0) > 0) {
      parts.push(`ESL=${((model.seriesInductanceH ?? 0) * 1e9).toFixed(3)} nH`);
    } else if (model.parasiticSpec === 'srf' && (model.selfResonantFrequencyHz ?? 0) > 0) {
      parts.push(`SRF=${((model.selfResonantFrequencyHz ?? 0) / 1e9).toFixed(3)} GHz`);
    }
    return parts.length ? `Non-ideal (${parts.join(', ')})` : 'Non-ideal (lossless params)';
  }
  if (model.kind === 'resistor') {
    const parts: string[] = [];
    if ((model.seriesInductanceH ?? 0) > 0) parts.push(`L_s=${((model.seriesInductanceH ?? 0) * 1e9).toFixed(2)} nH`);
    if ((model.parallelCapacitanceF ?? 0) > 0) parts.push(`C_p=${((model.parallelCapacitanceF ?? 0) * 1e12).toFixed(2)} pF`);
    return parts.length ? `Non-ideal (${parts.join(', ')})` : 'Non-ideal (pure R)';
  }
  // transmission-line
  if (model.lossFrequencyModel === 'conductor-plus-dielectric') {
    return `Lossy (α_c=${model.conductorAttenuationRefValue ?? 0}, α_d=${model.dielectricAttenuationRefValue ?? 0} ${model.attenuationUnit} @ ${((model.attenuationRefFreqHz ?? 0) / 1e9).toFixed(3)} GHz)`;
  }
  return `Lossy (α=${model.attenuationRefValue ?? 0} ${model.attenuationUnit}${model.lossFrequencyModel === 'sqrt-f' ? ' · √f' : ''})`;
}
