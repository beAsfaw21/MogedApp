export type RadioPropagationMode = 'fspl' | 'fresnel';

export interface RadioLinkConfig {
  mode: RadioPropagationMode;
  txPowerDbm: number;
  txGainDbi: number;
  rxGainDbi: number;
  freqGhz: number;
  distanceKm: number;
  txHeightM: number;
  rxHeightM: number;
  obstacleFraction: number; // d1 / R in [0.05, 0.95]
  obstacleHeightM: number;
}

export interface DistanceCurvePoint {
  distanceKm: number;
  fsplDb: number;
  receivedPowerDbm: number;
}

export interface FresnelProfilePoint {
  distKm: number;
  losHeightM: number;
  r1M: number;
  fresnelUpperM: number;
  fresnelLowerM: number;
  fresnel60LowerM: number;
}

export interface RadioLinkResult {
  config: RadioLinkConfig;
  wavelengthM: number;
  freqMhz: number;
  txPowerW: number;
  eirpDbm: number;

  // Free-Space Path Loss & Friis Received Power
  fsplDb: number;
  fsplLinear: number;
  receivedPowerDbm: number;
  receivedPowerWatts: number;

  // First Fresnel Zone geometry
  d1Km: number;
  d2Km: number;
  fresnelR1AtObsM: number;
  fresnelR1MaxMidpointM: number;
  required60ClearanceM: number;
  losHeightAtObsM: number;
  clearanceMeters: number;
  clearancePct: number;
  fresnel60Cleared: boolean;

  distanceCurve: DistanceCurvePoint[];
  fresnelProfile: FresnelProfilePoint[];
}

export const FREQUENCY_PRESETS: Array<{ label: string; freqGhz: number; band: string }> = [
  { label: '900 MHz', freqGhz: 0.9, band: 'UHF ISM' },
  { label: '1.8 GHz', freqGhz: 1.8, band: 'Cellular' },
  { label: '2.4 GHz', freqGhz: 2.4, band: 'ISM / Wi-Fi' },
  { label: '5 GHz', freqGhz: 5.0, band: 'Backhaul' },
];

export function createDefaultRadioLinkConfig(): RadioLinkConfig {
  return {
    mode: 'fspl',
    txPowerDbm: 24,
    txGainDbi: 18,
    rxGainDbi: 18,
    freqGhz: 2.4,
    distanceKm: 10,
    txHeightM: 45,
    rxHeightM: 40,
    obstacleFraction: 0.5,
    obstacleHeightM: 22,
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function computeFsplDb(distanceKm: number, freqGhz: number): number {
  const c = 299792458;
  const dM = Math.max(1, distanceKm * 1000);
  const fHz = Math.max(1e6, freqGhz * 1e9);
  return 20 * Math.log10((4 * Math.PI * dM * fHz) / c);
}

export function computeFirstFresnelRadiusM(
  wavelengthM: number,
  d1Meters: number,
  d2Meters: number
): number {
  const total = d1Meters + d2Meters;
  if (total <= 0 || d1Meters <= 0 || d2Meters <= 0 || wavelengthM <= 0) return 0;
  return Math.sqrt((wavelengthM * d1Meters * d2Meters) / total);
}

export function runRadioLinkBudgetLab(rawCfg: RadioLinkConfig): RadioLinkResult {
  const cfg: RadioLinkConfig = {
    ...rawCfg,
    txPowerDbm: clamp(rawCfg.txPowerDbm, -10, 60),
    txGainDbi: clamp(rawCfg.txGainDbi, 0, 45),
    rxGainDbi: clamp(rawCfg.rxGainDbi, 0, 45),
    freqGhz: clamp(rawCfg.freqGhz, 0.05, 60),
    distanceKm: clamp(rawCfg.distanceKm, 0.1, 200),
    txHeightM: clamp(rawCfg.txHeightM, 2, 300),
    rxHeightM: clamp(rawCfg.rxHeightM, 2, 300),
    obstacleFraction: clamp(rawCfg.obstacleFraction, 0.05, 0.95),
    obstacleHeightM: clamp(rawCfg.obstacleHeightM, 0, 250),
  };

  const c = 299792458;
  const fHz = cfg.freqGhz * 1e9;
  const freqMhz = cfg.freqGhz * 1000;
  const wavelengthM = c / fHz;
  const dMeters = cfg.distanceKm * 1000;

  // A. Free-Space Path Loss & Friis Equation
  const fsplDb = computeFsplDb(cfg.distanceKm, cfg.freqGhz);
  const fsplLinear = Math.pow(10, fsplDb / 10);
  const txPowerW = Math.pow(10, (cfg.txPowerDbm - 30) / 10);
  const eirpDbm = cfg.txPowerDbm + cfg.txGainDbi;
  const receivedPowerDbm = cfg.txPowerDbm + cfg.txGainDbi + cfg.rxGainDbi - fsplDb;
  const receivedPowerWatts = Math.pow(10, (receivedPowerDbm - 30) / 10);

  // B. First Fresnel Zone Geometry
  const d1Km = cfg.obstacleFraction * cfg.distanceKm;
  const d2Km = (1 - cfg.obstacleFraction) * cfg.distanceKm;
  const d1M = d1Km * 1000;
  const d2M = d2Km * 1000;

  const fresnelR1AtObsM = computeFirstFresnelRadiusM(wavelengthM, d1M, d2M);
  const fresnelR1MaxMidpointM = computeFirstFresnelRadiusM(
    wavelengthM,
    dMeters * 0.5,
    dMeters * 0.5
  );
  const required60ClearanceM = 0.6 * fresnelR1AtObsM;

  const losHeightAtObsM =
    cfg.txHeightM * (1 - cfg.obstacleFraction) + cfg.rxHeightM * cfg.obstacleFraction;
  const clearanceMeters = losHeightAtObsM - cfg.obstacleHeightM;
  const clearancePct = (clearanceMeters / Math.max(0.01, fresnelR1AtObsM)) * 100;
  const fresnel60Cleared = clearancePct >= 60;

  // Distance Sweep Curve
  const maxSweepKm = Math.max(30, Math.ceil(cfg.distanceKm * 1.8));
  const numPts = 120;
  const distanceCurve: DistanceCurvePoint[] = [];
  for (let i = 0; i < numPts; i++) {
    const frac = i / (numPts - 1);
    const dKm = 0.2 + frac * (maxSweepKm - 0.2);
    const loss = computeFsplDb(dKm, cfg.freqGhz);
    const pr = cfg.txPowerDbm + cfg.txGainDbi + cfg.rxGainDbi - loss;
    distanceCurve.push({
      distanceKm: dKm,
      fsplDb: loss,
      receivedPowerDbm: pr,
    });
  }

  // First Fresnel Zone Elevation Profile
  const nProf = 65;
  const fresnelProfile: FresnelProfilePoint[] = [];
  for (let i = 0; i < nProf; i++) {
    const u = i / (nProf - 1);
    const distKm = u * cfg.distanceKm;
    const d1 = u * dMeters;
    const d2 = (1 - u) * dMeters;
    const losHeightM = cfg.txHeightM * (1 - u) + cfg.rxHeightM * u;
    const r1M = computeFirstFresnelRadiusM(wavelengthM, d1, d2);
    fresnelProfile.push({
      distKm,
      losHeightM,
      r1M,
      fresnelUpperM: losHeightM + r1M,
      fresnelLowerM: losHeightM - r1M,
      fresnel60LowerM: losHeightM - 0.6 * r1M,
    });
  }

  return {
    config: cfg,
    wavelengthM,
    freqMhz,
    txPowerW,
    eirpDbm,
    fsplDb,
    fsplLinear,
    receivedPowerDbm,
    receivedPowerWatts,
    d1Km,
    d2Km,
    fresnelR1AtObsM,
    fresnelR1MaxMidpointM,
    required60ClearanceM,
    losHeightAtObsM,
    clearanceMeters,
    clearancePct,
    fresnel60Cleared,
    distanceCurve,
    fresnelProfile,
  };
}
