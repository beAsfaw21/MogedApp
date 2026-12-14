import { besselJ } from './modulation';

export type BesselCouplingMode = 'synchronized' | 'fixed-sensitivity' | 'independent';

export interface BesselCarsonConfig {
  beta: number;
  pmDeltaPhiRad: number;
  couplingMode: BesselCouplingMode;
  referenceFmHz: number;
  messageFreqHz: number;
  carrierFreqHz: number;
  carrierAmpV: number;
  loadResistanceOhm: number;
  specifiedBandwidthHz: number;
}

export interface BesselSpectralLine {
  order: number;
  freqHz: number;
  offsetHz: number;
  besselJn: number;
  absBesselJn: number;
  amplitudeV: number;
  phaseRad: number;
  powerW: number;
  powerPct: number;
  isSignificant: boolean;
  insideSelectedBw: boolean;
  insideCarsonBw: boolean;
}

export interface BesselPairRow {
  order: number;
  besselJn: number;
  absBesselJn: number;
  lineAmplitudeV: number;
  pairPowerW: number;
  pairPowerPct: number;
  cumulativePowerPct: number;
  freqLowerHz: number;
  freqUpperHz: number;
  isSignificant: boolean;
  insideSelectedBw: boolean;
  insideCarsonBw: boolean;
}

export interface SchemeBesselSummary {
  scheme: 'fm' | 'pm';
  label: string;
  modIndex: number;
  peakPhaseDevRad: number;
  peakFreqDeviationHz: number;
  messageFreqHz: number;
  carrierFreqHz: number;
  totalPowerW: number;
  carsonBandwidthHz: number;
  carsonMaxOrder: number;
  carsonPowerW: number;
  carsonPowerPct: number;
  selectedBandwidthHz: number;
  selectedMaxOrder: number;
  powerInsideW: number;
  powerOutsideW: number;
  powerInsidePct: number;
  significantMaxOrder: number;
  significantSidebandPairs: number;
  significantTotalLines: number;
  significantBandwidthHz: number;
  significantPowerPct: number;
  carrierAmplitudeV: number;
  carrierPowerW: number;
  carrierPowerPct: number;
  isCarrierNull: boolean;
  components: BesselSpectralLine[];
  pairRows: BesselPairRow[];
}

export interface BesselCarsonResult {
  config: BesselCarsonConfig;
  fm: SchemeBesselSummary;
  pm: SchemeBesselSummary;
}

export const BETA_SWEEP_PRESETS = [0.5, 1, 2, 2.405, 3, 5, 10] as const;

export function createDefaultBesselCarsonConfig(): BesselCarsonConfig {
  return {
    beta: 2.0,
    pmDeltaPhiRad: 2.0,
    couplingMode: 'synchronized',
    referenceFmHz: 5000,
    messageFreqHz: 5000,
    carrierFreqHz: 200000,
    carrierAmpV: 1.0,
    loadResistanceOhm: 1.0,
    specifiedBandwidthHz: 30000,
  };
}

function wrapAnglePi(rad: number): number {
  let a = rad % (2 * Math.PI);
  if (a > Math.PI) a -= 2 * Math.PI;
  if (a <= -Math.PI) a += 2 * Math.PI;
  return a;
}

function analyzeSingleScheme(
  scheme: 'fm' | 'pm',
  modIndex: number,
  cfg: BesselCarsonConfig
): SchemeBesselSummary {
  const beta = Math.max(0, modIndex);
  const fm = Math.max(100, cfg.messageFreqHz);
  const fc = cfg.carrierFreqHz;
  const Ac = cfg.carrierAmpV;
  const R = Math.max(0.1, cfg.loadResistanceOhm);

  const totalPowerW = (Ac * Ac) / (2 * R);
  const peakFreqDeviationHz = beta * fm;
  const carsonBandwidthHz = 2 * (peakFreqDeviationHz + fm); // 2(beta + 1) * fm
  const carsonMaxOrder = Math.floor(beta + 1 + 1e-9);

  const selectedBandwidthHz = Math.max(0, cfg.specifiedBandwidthHz);
  const selectedMaxOrder = Math.floor(selectedBandwidthHz / (2 * fm) + 1e-9);

  // Sum up to sufficiently high order so Parseval power J0^2 + 2*sum(Jn^2) = 1.000000
  const maxCalcOrder = Math.max(35, Math.ceil(beta + 22));
  const jSeries = new Array<number>(maxCalcOrder + 1);
  for (let n = 0; n <= maxCalcOrder; n++) {
    jSeries[n] = besselJ(n, beta);
  }

  let significantMaxOrder = 0;
  for (let n = 1; n <= maxCalcOrder; n++) {
    if (Math.abs(jSeries[n]) >= 0.01) {
      significantMaxOrder = n;
    }
  }

  const significantBandwidthHz = 2 * significantMaxOrder * fm;

  const computeFractionInside = (maxOrder: number): number => {
    if (maxOrder < 0) return 0;
    let frac = jSeries[0] * jSeries[0];
    const limit = Math.min(maxOrder, maxCalcOrder);
    for (let n = 1; n <= limit; n++) {
      frac += 2 * jSeries[n] * jSeries[n];
    }
    return Math.min(1, Math.max(0, frac));
  };

  const carsonFrac = computeFractionInside(carsonMaxOrder);
  const selectedFrac = computeFractionInside(selectedMaxOrder);
  const significantFrac = computeFractionInside(significantMaxOrder);

  const carsonPowerW = totalPowerW * carsonFrac;
  const carsonPowerPct = carsonFrac * 100;

  const powerInsideW = totalPowerW * selectedFrac;
  const powerOutsideW = Math.max(0, totalPowerW - powerInsideW);
  const powerInsidePct = selectedFrac * 100;

  // Plot range covers max of Carson, significant, selected, or beta + 5
  const plotMaxOrder = Math.min(
    maxCalcOrder,
    Math.max(
      6,
      significantMaxOrder + 2,
      carsonMaxOrder + 2,
      Math.min(22, selectedMaxOrder + 1)
    )
  );

  const components: BesselSpectralLine[] = [];
  for (let n = -plotMaxOrder; n <= plotMaxOrder; n++) {
    const absN = Math.abs(n);
    // J_{-n}(beta) = (-1)^n J_n(beta)
    const jn = n < 0 && absN % 2 !== 0 ? -jSeries[absN] : jSeries[absN];
    const absJn = Math.abs(jn);
    const amplitudeV = Ac * absJn;

    // Two-sided component share of total signal power:
    // n=0 contributes J0^2 * P_total; each +/-n contributes Jn^2 * P_total (so pair = 2 Jn^2 * P_total)
    const powerW = totalPowerW * jn * jn;
    const powerPct = jn * jn * 100;

    // Phase of positive-frequency spectral line fc + n*fm:
    // FM: cos(wc*t + beta*sin(wm*t)) -> sum Jn(beta) cos((wc + n*wm)t) -> phase 0 or pi
    // PM: cos(wc*t + deltaPhi*cos(wm*t)) -> sum Jn(deltaPhi) cos((wc + n*wm)t + n*pi/2) -> phase n*pi/2 (+ pi if Jn < 0)
    const baseSignPhase = jn < 0 ? Math.PI : 0;
    const phaseRad =
      scheme === 'fm'
        ? wrapAnglePi(baseSignPhase)
        : wrapAnglePi(n * (Math.PI / 2) + baseSignPhase);

    components.push({
      order: n,
      freqHz: fc + n * fm,
      offsetHz: n * fm,
      besselJn: jn,
      absBesselJn: absJn,
      amplitudeV,
      phaseRad,
      powerW,
      powerPct,
      isSignificant: absJn >= 0.01,
      insideSelectedBw: absN <= selectedMaxOrder,
      insideCarsonBw: absN <= carsonMaxOrder,
    });
  }

  const pairRows: BesselPairRow[] = [];
  let runningFrac = 0;
  for (let n = 0; n <= plotMaxOrder; n++) {
    const jn = jSeries[n];
    const absJn = Math.abs(jn);
    const pairFrac = n === 0 ? jn * jn : 2 * jn * jn;
    runningFrac = Math.min(1, runningFrac + pairFrac);
    pairRows.push({
      order: n,
      besselJn: jn,
      absBesselJn: absJn,
      lineAmplitudeV: Ac * absJn,
      pairPowerW: totalPowerW * pairFrac,
      pairPowerPct: pairFrac * 100,
      cumulativePowerPct: runningFrac * 100,
      freqLowerHz: fc - n * fm,
      freqUpperHz: fc + n * fm,
      isSignificant: absJn >= 0.01,
      insideSelectedBw: n <= selectedMaxOrder,
      insideCarsonBw: n <= carsonMaxOrder,
    });
  }

  const j0 = jSeries[0];
  const carrierAmplitudeV = Ac * Math.abs(j0);
  const carrierPowerW = totalPowerW * j0 * j0;
  const carrierPowerPct = j0 * j0 * 100;

  return {
    scheme,
    label: scheme === 'fm' ? 'Frequency Modulation (FM)' : 'Phase Modulation (PM)',
    modIndex: beta,
    peakPhaseDevRad: beta,
    peakFreqDeviationHz,
    messageFreqHz: fm,
    carrierFreqHz: fc,
    totalPowerW,
    carsonBandwidthHz,
    carsonMaxOrder,
    carsonPowerW,
    carsonPowerPct,
    selectedBandwidthHz,
    selectedMaxOrder,
    powerInsideW,
    powerOutsideW,
    powerInsidePct,
    significantMaxOrder,
    significantSidebandPairs: significantMaxOrder,
    significantTotalLines: 1 + 2 * significantMaxOrder,
    significantBandwidthHz,
    significantPowerPct: significantFrac * 100,
    carrierAmplitudeV,
    carrierPowerW,
    carrierPowerPct,
    isCarrierNull: Math.abs(j0) < 0.06,
    components,
    pairRows,
  };
}

export function runBesselCarsonLab(cfg: BesselCarsonConfig): BesselCarsonResult {
  const fmSafe = Math.max(100, cfg.messageFreqHz);
  const refFmSafe = Math.max(100, cfg.referenceFmHz);

  let fmBeta = cfg.beta;
  let pmBeta = cfg.pmDeltaPhiRad;

  if (cfg.couplingMode === 'synchronized') {
    fmBeta = cfg.beta;
    pmBeta = cfg.beta;
  } else if (cfg.couplingMode === 'fixed-sensitivity') {
    // Fixed hardware kf*Am = beta_ref * f_m_ref (constant Delta f_FM)
    // Fixed hardware kp*Am = beta_ref (constant Delta phi_PM)
    const fixedDeltaF = cfg.beta * refFmSafe;
    fmBeta = fixedDeltaF / fmSafe;
    pmBeta = cfg.beta;
  }

  return {
    config: cfg,
    fm: analyzeSingleScheme('fm', fmBeta, cfg),
    pm: analyzeSingleScheme('pm', pmBeta, cfg),
  };
}
