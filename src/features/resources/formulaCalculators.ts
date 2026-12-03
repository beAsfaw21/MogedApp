import type { FormulaCalculatorId } from '../../types/curriculum';

export interface CalculatorField {
  key: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
}

export interface CalculatorMetric {
  label: string;
  value: string;
  emphasis?: 'cyan' | 'emerald' | 'amber' | 'neutral';
  note?: string;
}

export interface FormulaCalculatorSpec {
  id: FormulaCalculatorId;
  title: string;
  subtitle: string;
  fields: CalculatorField[];
  evaluate: (inputs: Record<string, number>) => {
    metrics: CalculatorMetric[];
    interpretation: string;
    warning?: string;
  };
}

const BOLTZMANN_K = 1.380649e-23; // J/K

/** Compute sinc(u) = sin(pi*u)/(pi*u) with removable singularity at 0. */
export function normalizedSinc(u: number): number {
  if (Math.abs(u) < 1e-9) return 1;
  const x = Math.PI * u;
  return Math.sin(x) / x;
}

/** Exact engineering computation for Conventional AM efficiency & power split (sinusoidal m(t)). */
export function computeAmMetrics(mu: number, carrierPowerW: number) {
  const muSq = mu * mu;
  const efficiencyRatio = muSq / (2 + muSq);
  const sidebandPowerW = carrierPowerW * (muSq / 2);
  const totalTxPowerW = carrierPowerW + sidebandPowerW;
  const envelopeMinRatio = 1 - mu;
  return {
    efficiencyPct: efficiencyRatio * 100,
    sidebandPowerW,
    totalTxPowerW,
    envelopeMinRatio,
    isOverModulated: mu > 1,
  };
}

/** Exact Carson's FM Bandwidth calculation. */
export function computeCarsonMetrics(deltaFreqKhz: number, messageFreqKhz: number) {
  const fm = Math.max(0.1, messageFreqKhz);
  const beta = deltaFreqKhz / fm;
  const bandwidthKhz = 2 * (deltaFreqKhz + fm);
  const regime = beta < 0.3 ? 'Narrowband FM (NBFM)' : beta >= 1 ? 'Wideband FM (WBFM)' : 'Intermediate FM';
  return { beta, bandwidthKhz, regime };
}

/** Exact AWGN noise power N = kB * Tsys * B and WBFM FoM. */
export function computeAwgnWbfmMetrics(
  noiseTempK: number,
  bandwidthKhz: number,
  fmBeta: number,
  receivedPowerDbm: number,
  messageBwKhz: number
) {
  const bwHz = Math.max(1, bandwidthKhz * 1e3);
  const msgHz = Math.max(1, messageBwKhz * 1e3);
  const n0WPerHz = BOLTZMANN_K * noiseTempK;
  const noisePowerW = n0WPerHz * bwHz;
  const noisePowerDbm = 10 * Math.log10(noisePowerW * 1e3);
  const preDetectionSnrDb = receivedPowerDbm - noisePowerDbm;
  const gammaSnrDb = receivedPowerDbm - 10 * Math.log10(n0WPerHz * msgHz * 1e3);
  const fom = 1.5 * fmBeta * fmBeta;
  const fomDb = 10 * Math.log10(Math.max(1e-6, fom));
  const aboveThreshold = preDetectionSnrDb >= 10;
  const postDetectionSnrDb = aboveThreshold ? gammaSnrDb + fomDb : preDetectionSnrDb - 3;
  return {
    n0WPerHz,
    noisePowerW,
    noisePowerDbm,
    preDetectionSnrDb,
    gammaSnrDb,
    fom,
    fomDb,
    postDetectionSnrDb,
    aboveThreshold,
  };
}

export const FORMULA_CALCULATORS: Record<FormulaCalculatorId, FormulaCalculatorSpec> = {
  'parseval-power': {
    id: 'parseval-power',
    title: 'Harmonic RMS & Parseval Power Explorer',
    subtitle: 'Find total average power from DC and the first two sine harmonics (into a 1 Ω load).',
    fields: [
      { key: 'a0', label: 'DC Component (c₀)', unit: 'V', min: 0, max: 3, step: 0.1, defaultValue: 0 },
      { key: 'a1', label: 'Fundamental Peak (A₁)', unit: 'V', min: 0, max: 5, step: 0.1, defaultValue: 2.0 },
      { key: 'a3', label: '3rd Harmonic Peak (A₃)', unit: 'V', min: 0, max: 3, step: 0.1, defaultValue: 0.67 },
    ],
    evaluate: (v) => {
      const p0 = v.a0 * v.a0;
      const p1 = (v.a1 * v.a1) / 2;
      const p3 = (v.a3 * v.a3) / 2;
      const pTotal = p0 + p1 + p3;
      const vRms = Math.sqrt(pTotal);
      const fundSharePct = pTotal > 0 ? (p1 / pTotal) * 100 : 0;
      return {
        metrics: [
          { label: 'Total Average Power (Pₓ)', value: `${pTotal.toFixed(3)} W`, emphasis: 'cyan' },
          { label: 'Effective RMS Voltage', value: `${vRms.toFixed(3)} Vrms`, emphasis: 'emerald' },
          { label: 'Fundamental Power (A₁²/2)', value: `${p1.toFixed(3)} W` },
          { label: 'Fundamental Power Share', value: `${fundSharePct.toFixed(1)} %` },
        ],
        interpretation:
          'Because different harmonic frequencies never cancel or boost each other on average, you simply square and add each harmonic’s power to get the total power.',
      };
    },
  },

  'rect-sinc': {
    id: 'rect-sinc',
    title: 'Rectangular Pulse Time–Bandwidth Explorer',
    subtitle: 'Find the first spectral zero 1/τ and spectral height at any frequency f.',
    fields: [
      { key: 'tauMs', label: 'Pulse Duration (τ)', unit: 'ms', min: 0.2, max: 10, step: 0.2, defaultValue: 2.0 },
      { key: 'probeFreqKhz', label: 'Probe Frequency (f)', unit: 'kHz', min: 0, max: 2.5, step: 0.05, defaultValue: 0.25 },
    ],
    evaluate: (v) => {
      const tauSec = v.tauMs * 1e-3;
      const firstNullKhz = 1 / v.tauMs;
      const fHz = v.probeFreqKhz * 1e3;
      const amp = tauSec * normalizedSinc(fHz * tauSec);
      const relDb = Math.abs(amp) > 1e-12 ? 20 * Math.log10(Math.abs(amp / tauSec)) : -120;
      return {
        metrics: [
          { label: 'First Spectral Null (1/τ)', value: `${firstNullKhz.toFixed(3)} kHz`, emphasis: 'cyan' },
          { label: 'DC Spectral Density (τ)', value: `${tauSec.toExponential(2)} V·s` },
          { label: '|X(f)| Magnitude', value: `${Math.abs(amp).toExponential(2)} V/Hz`, emphasis: 'emerald' },
          { label: 'Normalized Level', value: `${relDb.toFixed(1)} dB` },
        ],
        interpretation: `Cutting pulse width τ in half doubles the first spectral zero (1/τ = ${firstNullKhz.toFixed(2)} kHz)—shorter pulses always need wider frequency bands.`,
      };
    },
  },

  'analytic-iq': {
    id: 'analytic-iq',
    title: 'Complex Envelope Polar & Quadrature Explorer',
    subtitle: 'Convert In-Phase I(t) and Quadrature Q(t) values into wave envelope |z̃(t)| and angle θ(t).',
    fields: [
      { key: 'iVal', label: 'In-Phase Amplitude I(t)', unit: 'V', min: -2, max: 2, step: 0.1, defaultValue: 0.8 },
      { key: 'qVal', label: 'Quadrature Amplitude Q(t)', unit: 'V', min: -2, max: 2, step: 0.1, defaultValue: 0.6 },
    ],
    evaluate: (v) => {
      const env = Math.hypot(v.iVal, v.qVal);
      const phaseRad = Math.atan2(v.qVal, v.iVal);
      const phaseDeg = (phaseRad * 180) / Math.PI;
      const powerW = 0.5 * env * env;
      return {
        metrics: [
          { label: 'Envelope |z̃(t)|', value: `${env.toFixed(3)} V`, emphasis: 'cyan' },
          { label: 'Instantaneous Phase θ(t)', value: `${phaseDeg.toFixed(1)}°`, emphasis: 'emerald' },
          { label: 'Phase (rad)', value: `${phaseRad.toFixed(3)} rad` },
          { label: 'Passband Inst. Power', value: `${powerW.toFixed(3)} W` },
        ],
        interpretation:
          'Every modulated radio wave equals I(t)cos(ωc t) − Q(t)sin(ωc t), where I² + Q² gives the outer wave height squared.',
      };
    },
  },

  'am-efficiency': {
    id: 'am-efficiency',
    title: 'Conventional AM Index & Efficiency Calculator',
    subtitle: 'Check useful sideband power share η = μ²/(2 + μ²) and diode envelope safety.',
    fields: [
      { key: 'mu', label: 'Modulation Index (μ)', unit: '', min: 0.1, max: 1.6, step: 0.05, defaultValue: 0.85 },
      { key: 'pc', label: 'Unmodulated Carrier Power (Pc)', unit: 'W', min: 10, max: 1000, step: 10, defaultValue: 100 },
    ],
    evaluate: (v) => {
      const m = computeAmMetrics(v.mu, v.pc);
      return {
        metrics: [
          { label: 'Transmission Efficiency (η)', value: `${m.efficiencyPct.toFixed(2)} %`, emphasis: m.isOverModulated ? 'amber' : 'cyan' },
          { label: 'Useful Sideband Power (Psb)', value: `${m.sidebandPowerW.toFixed(1)} W`, emphasis: 'emerald' },
          { label: 'Total Tx Power (Pt)', value: `${m.totalTxPowerW.toFixed(1)} W` },
          { label: 'Min Normalized Envelope (1−μ)', value: `${m.envelopeMinRatio.toFixed(2)}`, emphasis: m.isOverModulated ? 'amber' : 'neutral' },
        ],
        interpretation: m.isOverModulated
          ? 'Since μ > 1.0, the envelope drops below zero and flips phase, distorting simple diode envelope receivers.'
          : `At μ = ${v.mu.toFixed(2)}, ${(100 - m.efficiencyPct).toFixed(1)}% of transmitter power stays in the empty carrier; top clean efficiency at μ = 1 is 33.33%.`,
        warning: m.isOverModulated
          ? 'Over-modulation warning (μ > 1): phase reversal causes harsh audio distortion.'
          : undefined,
      };
    },
  },

  'lo-phase-error': {
    id: 'lo-phase-error',
    title: 'Coherent LO Phase Error Attenuation Calculator',
    subtitle: 'See how much DSB-SC output voltage cos(φ_err) and power drop when receiver phase is off.',
    fields: [
      { key: 'phiDeg', label: 'LO Phase Error (φ_err)', unit: 'deg', min: 0, max: 90, step: 5, defaultValue: 30 },
      { key: 'ac', label: 'Rx Signal Amplitude Scale (Ac)', unit: 'V', min: 0.5, max: 5, step: 0.1, defaultValue: 1.0 },
    ],
    evaluate: (v) => {
      const phiRad = (v.phiDeg * Math.PI) / 180;
      const cosPhi = Math.cos(phiRad);
      const outputScale = v.ac * cosPhi;
      const powerFactor = cosPhi * cosPhi;
      const lossDb = powerFactor > 1e-8 ? -10 * Math.log10(powerFactor) : 80;
      return {
        metrics: [
          { label: 'Cosine Attenuation cos(φ)', value: cosPhi.toFixed(4), emphasis: v.phiDeg >= 75 ? 'amber' : 'cyan' },
          { label: 'Demodulated Scale', value: `${outputScale.toFixed(3)} V`, emphasis: 'emerald' },
          { label: 'Output Power Fraction', value: `${(powerFactor * 100).toFixed(1)} %` },
          { label: 'SNR / Signal Power Loss', value: `${lossDb.toFixed(2)} dB`, emphasis: lossDb > 6 ? 'amber' : 'neutral' },
        ],
        interpretation:
          v.phiDeg === 90
            ? 'At 90°, the receiver oscillator is completely perpendicular to the incoming wave, wiping out the recovered signal to zero.'
            : `When transmitter and receiver phases differ by ${v.phiDeg}°, only ${(cosPhi * 100).toFixed(1)}% of the voltage height remains (${lossDb.toFixed(2)} dB power loss).`,
        warning: v.phiDeg >= 85 ? 'Near total signal drop: use a Costas loop or Phase-Locked Loop (PLL) to align phase.' : undefined,
      };
    },
  },

  'carson-fm': {
    id: 'carson-fm',
    title: "Carson's FM Bandwidth & Modulation Index Calculator",
    subtitle: 'Find FM modulation index β = Δf/fm and 98%-power Carson bandwidth BT = 2(Δf + fm).',
    fields: [
      { key: 'deltaFKhz', label: 'Peak Frequency Deviation (Δf)', unit: 'kHz', min: 2, max: 100, step: 1, defaultValue: 75 },
      { key: 'fmKhz', label: 'Max Message Frequency (fm)', unit: 'kHz', min: 1, max: 30, step: 0.5, defaultValue: 15 },
    ],
    evaluate: (v) => {
      const c = computeCarsonMetrics(v.deltaFKhz, v.fmKhz);
      const ratioToDsb = c.bandwidthKhz / (2 * v.fmKhz);
      return {
        metrics: [
          { label: 'Modulation Index (β)', value: c.beta.toFixed(2), emphasis: 'cyan' },
          { label: 'Carson Bandwidth (BT)', value: `${c.bandwidthKhz.toFixed(1)} kHz`, emphasis: 'emerald' },
          { label: 'FM Operating Regime', value: c.regime },
          { label: 'BW Expansion vs. DSB (BT / 2fm)', value: `${ratioToDsb.toFixed(2)}×` },
        ],
        interpretation: `With β = ${c.beta.toFixed(2)}, Carson’s rule gives ${c.bandwidthKhz.toFixed(1)} kHz (for example, FM radio uses Δf = 75 kHz and fm = 15 kHz → β = 5.0, BT = 180 kHz inside a 200 kHz channel).`,
      };
    },
  },

  'awgn-wbfm': {
    id: 'awgn-wbfm',
    title: 'AWGN Thermal Noise Floor & WBFM Figure of Merit',
    subtitle: 'Compute thermal noise N = kB·Tsys·B and WBFM processing gain (3/2)β² above threshold.',
    fields: [
      { key: 'tempK', label: 'System Noise Temp (Tsys)', unit: 'K', min: 20, max: 500, step: 5, defaultValue: 55 },
      { key: 'bwKhz', label: 'IF Receiver Bandwidth (B)', unit: 'kHz', min: 10, max: 500, step: 10, defaultValue: 180 },
      { key: 'beta', label: 'WBFM Modulation Index (β)', unit: '', min: 1.0, max: 6.0, step: 0.1, defaultValue: 3.5 },
      { key: 'rxDbm', label: 'Received Carrier Power (SR)', unit: 'dBm', min: -125, max: -80, step: 1, defaultValue: -102 },
    ],
    evaluate: (v) => {
      const msgBwKhz = Math.max(1, v.bwKhz / (2 * (v.beta + 1)));
      const a = computeAwgnWbfmMetrics(v.tempK, v.bwKhz, v.beta, v.rxDbm, msgBwKhz);
      return {
        metrics: [
          { label: 'Noise Power (N = kB·T·B)', value: `${a.noisePowerDbm.toFixed(1)} dBm`, emphasis: 'cyan' },
          { label: 'Pre-Detection SNR', value: `${a.preDetectionSnrDb.toFixed(1)} dB`, emphasis: a.aboveThreshold ? 'emerald' : 'amber' },
          { label: 'WBFM Figure of Merit (3/2·β²)', value: `${a.fom.toFixed(2)} (${a.fomDb.toFixed(1)} dB)` },
          { label: 'Post-Detection Output SNR', value: `${a.postDetectionSnrDb.toFixed(1)} dB`, emphasis: a.aboveThreshold ? 'emerald' : 'amber' },
        ],
        interpretation: a.aboveThreshold
          ? `Above FM threshold (SNR_pre ≥ 10 dB): widening β to ${v.beta.toFixed(1)} adds ${a.fomDb.toFixed(1)} dB of clarity over baseband SNR γ = ${a.gammaSnrDb.toFixed(1)} dB.`
          : 'Below FM threshold (~10 dB): random noise causes sudden 2π phase clicks, wiping out the WBFM SNR gain.',
        warning: !a.aboveThreshold
          ? 'Below FM threshold: narrow the IF filter, raise transmit power, or cool the receiver front end.'
          : undefined,
      };
    },
  },

  'ssb-hilbert': {
    id: 'ssb-hilbert',
    title: 'SSB Spectral Efficiency & Hilbert Sideband Balance',
    subtitle: 'Compare Single-Sideband (SSB) width against DSB-SC/AM and check image cancellation IRR.',
    fields: [
      { key: 'fmKhz', label: 'Baseband Bandwidth (W)', unit: 'kHz', min: 1, max: 20, step: 0.5, defaultValue: 4.0 },
      { key: 'phaseErrDeg', label: '90° Phase Network Error (Δθ)', unit: 'deg', min: 0, max: 20, step: 1, defaultValue: 2 },
    ],
    evaluate: (v) => {
      const thetaRad = (v.phaseErrDeg * Math.PI) / 180;
      const sinHalf = Math.sin(thetaRad / 2);
      const irrDb = sinHalf > 1e-6 ? 20 * Math.log10(Math.cos(thetaRad / 2) / sinHalf) : 99;
      return {
        metrics: [
          { label: 'SSB Occupied Bandwidth', value: `${v.fmKhz.toFixed(1)} kHz`, emphasis: 'cyan' },
          { label: 'DSB-SC / AM Bandwidth (2W)', value: `${(2 * v.fmKhz).toFixed(1)} kHz` },
          { label: 'Bandwidth Saved', value: '50.0 %', emphasis: 'emerald' },
          { label: 'Image Rejection Ratio (IRR)', value: irrDb > 90 ? '∞ dB (Ideal)' : `${irrDb.toFixed(1)} dB` },
        ],
        interpretation:
          'SSB uses exactly half the radio width of AM or DSB-SC with 100% power efficiency; clean cancellation depends on accurate gain and 90° phase balance.',
      };
    },
  },

  'pm-deviation': {
    id: 'pm-deviation',
    title: 'Phase Modulation Deviation & Carson Analog Explorer',
    subtitle: 'Connect peak phase swing Δθ = kp·Am to equivalent frequency swing Δf = Δθ·fm.',
    fields: [
      { key: 'deltaTheta', label: 'Peak Phase Deviation (Δθ)', unit: 'rad', min: 0.2, max: 6.0, step: 0.1, defaultValue: 1.8 },
      { key: 'fmKhz', label: 'Message Tone Frequency (fm)', unit: 'kHz', min: 1, max: 25, step: 0.5, defaultValue: 5.0 },
    ],
    evaluate: (v) => {
      const eqDeltaFKhz = v.deltaTheta * v.fmKhz;
      const pmBwKhz = 2 * (v.deltaTheta + 1) * v.fmKhz;
      return {
        metrics: [
          { label: 'Equivalent Peak Δf (Δθ·fm)', value: `${eqDeltaFKhz.toFixed(1)} kHz`, emphasis: 'cyan' },
          { label: 'Carson Bandwidth B_PM', value: `${pmBwKhz.toFixed(1)} kHz`, emphasis: 'emerald' },
          { label: 'Peak Phase Shift (deg)', value: `${((v.deltaTheta * 180) / Math.PI).toFixed(1)}°` },
          { label: 'Expansion Ratio (Δθ + 1)', value: `${(v.deltaTheta + 1).toFixed(2)}×` },
        ],
        interpretation:
          'Unlike FM where Δf stays fixed across audio pitches, PM holds Δθ fixed so equivalent frequency swing Δf = Δθ·fm grows linearly with pitch fm.',
      };
    },
  },

  'snr-processing': {
    id: 'snr-processing',
    title: 'Modulation Figure of Merit Comparison (γ vs. Output SNR)',
    subtitle: 'Compare DSB-SC/SSB, Conventional AM, and WBFM at the same baseband benchmark SNR γ.',
    fields: [
      { key: 'gammaDb', label: 'Baseband Channel SNR (γ)', unit: 'dB', min: 6, max: 30, step: 1, defaultValue: 18 },
      { key: 'mu', label: 'AM Index (μ)', unit: '', min: 0.2, max: 1.0, step: 0.05, defaultValue: 0.85 },
      { key: 'beta', label: 'WBFM Index (β)', unit: '', min: 1.5, max: 6.0, step: 0.5, defaultValue: 4.0 },
    ],
    evaluate: (v) => {
      const amFom = (v.mu * v.mu) / (2 + v.mu * v.mu);
      const amSnrDb = v.gammaDb + 10 * Math.log10(amFom);
      const fmFom = 1.5 * v.beta * v.beta;
      const fmSnrDb = v.gammaDb + 10 * Math.log10(fmFom);
      return {
        metrics: [
          { label: 'DSB-SC / SSB Output SNR', value: `${v.gammaDb.toFixed(1)} dB`, note: 'FoM = 1 (0 dB)' },
          { label: 'Conventional AM Output SNR', value: `${amSnrDb.toFixed(1)} dB`, emphasis: 'amber', note: `FoM = ${amFom.toFixed(2)}` },
          { label: 'WBFM Output SNR', value: `${fmSnrDb.toFixed(1)} dB`, emphasis: 'emerald', note: `FoM = ${fmFom.toFixed(1)}` },
          { label: 'WBFM Gain Over AM', value: `+${(fmSnrDb - amSnrDb).toFixed(1)} dB`, emphasis: 'cyan' },
        ],
        interpretation:
          'DSB-SC and SSB match baseband SNR (FoM = 1), Conventional AM loses power to its carrier (FoM ≤ 1/3), and WBFM uses extra bandwidth to gain (3/2)β² higher output clarity.',
      };
    },
  },
};
