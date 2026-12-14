export type LinkBlockId = 'tx' | 'tx-ant' | 'channel' | 'rx-ant' | 'rx';
export type LinkPowerUnit = 'dBm' | 'dBW' | 'W' | 'mW';
export type PropagationModelId =
  | 'free-space'
  | 'log-distance'
  | 'two-ray'
  | 'rayleigh'
  | 'rician';

export interface RadioLinkConfig {
  // Transmitter & Tx antenna
  txPowerDbm: number;
  txCableLossDb: number;
  txGainDbi: number;

  // Frequency & Distance
  freqGhz: number;
  distanceKm: number;

  // Channel & Propagation Model
  propagationModel: PropagationModelId;
  pathLossExponent: number; // log-distance n
  shadowingSigmaDb: number; // log-normal std dev
  ricianKDb: number; // Rician K factor in dB
  atmosphericLossDb: number;
  polarizationMismatchDeg: number;

  // Geometry, 4/3 Earth & Fresnel
  txHeightM: number;
  rxHeightM: number;
  obstacleFraction: number; // 0.1..0.9
  obstacleHeightM: number;
  includeDiffractionLoss: boolean;

  // Receiver
  rxGainDbi: number;
  rxCableLossDb: number;
  rxNoiseFigureDb: number;
  rxBandwidthMhz: number;
  requiredSnrDb: number;
  manualSensitivityOverride: boolean;
  rxSensitivityDbm: number;
  targetFadeMarginDb: number;

  // Engineering Design Challenge
  activeChallengeId: string | null;
}

export interface LinkBudgetRow {
  label: string;
  formula: string;
  valueDb: number;
  unit: string;
  sign: '+' | '-' | '=';
}

export interface DistanceCurvePoint {
  distanceKm: number;
  fsplDb: number;
  avgPathLossDb: number;
  instPathLossDb: number;
  avgRslDbm: number;
  instRslDbm: number;
  friisRslDbm: number;
}

export interface FresnelProfilePoint {
  distKm: number;
  earthBulgeM: number;
  losHeightM: number;
  fresnelUpperM: number;
  fresnelLowerM: number;
  fresnel60LowerM: number;
}

export interface LinkChallenge {
  id: string;
  title: string;
  description: string;
  freqGhz: number;
  distanceKm: number;
  minLinkMarginDb: number;
  minFresnelClearancePct: number;
  obstacleFraction: number;
  obstacleHeightM: number;
  maxTxPowerDbm: number;
}

export interface RadioLinkResult {
  config: RadioLinkConfig;
  wavelengthM: number;
  txPowerW: number;
  txPowerMw: number;
  txPowerDbw: number;
  eirpDbm: number;
  eirpWatts: number;
  polarizationLossDb: number;

  // Path Loss breakdown
  fsplDb: number;
  modelAvgPathLossDb: number;
  modelInstPathLossDb: number;
  diffractionLossDb: number;
  totalAvgPathLossDb: number;
  totalInstPathLossDb: number;
  twoRayCrossoverKm: number;

  // Received Power & Link Margin
  friisRslDbm: number;
  avgRslDbm: number;
  instRslDbm: number;
  avgRslWatts: number;
  noiseFloorDbm: number;
  effectiveSensitivityDbm: number;
  preDetectionSnrDb: number;
  linkMarginDb: number;
  instLinkMarginDb: number;
  meetsFadeMargin: boolean;

  // Geometry: 4/3 Earth & 1st Fresnel Zone
  radioHorizonKm: number;
  withinHorizon: boolean;
  earthBulgeAtObsM: number;
  losHeightAtObsM: number;
  fresnelR1AtObsM: number;
  clearanceMeters: number;
  clearancePct: number;
  fresnel60Cleared: boolean;

  // Antenna effective apertures
  txApertureM2: number;
  rxApertureM2: number;

  budgetRows: LinkBudgetRow[];
  distanceCurve: DistanceCurvePoint[];
  fresnelProfile: FresnelProfilePoint[];
  blocks: Record<
    LinkBlockId,
    {
      title: string;
      headline: string;
      detail: string;
    }
  >;
  challengeStatus: {
    active: LinkChallenge | null;
    passed: boolean;
    checks: Array<{ label: string; passed: boolean; detail: string }>;
  };
}

export const FREQUENCY_PRESETS: Array<{ label: string; freqGhz: number; band: string }> = [
  { label: '900 MHz', freqGhz: 0.9, band: 'UHF ISM / Rural' },
  { label: '1.8 GHz', freqGhz: 1.8, band: 'Cellular PCS' },
  { label: '2.4 GHz', freqGhz: 2.4, band: 'ISM / Wi-Fi' },
  { label: '5 GHz', freqGhz: 5.0, band: 'UNII Backhaul' },
];

export const ENGINEERING_CHALLENGES: LinkChallenge[] = [
  {
    id: 'campus-2g4',
    title: 'Challenge 1: 12 km 2.4 GHz Campus Bridge',
    description:
      'Close a 12 km 2.4 GHz link over a 38 m ridge at midpoint with ≥ 15 dB Link Margin and ≥ 60% Fresnel clearance using ≤ 30 dBm Tx power.',
    freqGhz: 2.4,
    distanceKm: 12,
    minLinkMarginDb: 15,
    minFresnelClearancePct: 60,
    obstacleFraction: 0.5,
    obstacleHeightM: 38,
    maxTxPowerDbm: 30,
  },
  {
    id: 'rural-900m',
    title: 'Challenge 2: 28 km 900 MHz Telemetry Link',
    description:
      'Span 28 km at 900 MHz across a 42 m hill (65% path) maintaining ≥ 12 dB margin and ≥ 60% Fresnel clearance under ≤ 33 dBm Tx power.',
    freqGhz: 0.9,
    distanceKm: 28,
    minLinkMarginDb: 12,
    minFresnelClearancePct: 60,
    obstacleFraction: 0.65,
    obstacleHeightM: 42,
    maxTxPowerDbm: 33,
  },
  {
    id: 'urban-5g',
    title: 'Challenge 3: 6 km 5 GHz Urban Rooftop Hop',
    description:
      'Deliver a high-throughput 5 GHz link over 6 km clearing a 32 m building at 40% path with ≥ 18 dB Link Margin (≤ 27 dBm Tx power).',
    freqGhz: 5.0,
    distanceKm: 6,
    minLinkMarginDb: 18,
    minFresnelClearancePct: 60,
    obstacleFraction: 0.4,
    obstacleHeightM: 32,
    maxTxPowerDbm: 27,
  },
];

export function createDefaultRadioLinkConfig(): RadioLinkConfig {
  return {
    txPowerDbm: 24,
    txCableLossDb: 1.5,
    txGainDbi: 18,
    freqGhz: 2.4,
    distanceKm: 10,
    propagationModel: 'free-space',
    pathLossExponent: 2.8,
    shadowingSigmaDb: 3.5,
    ricianKDb: 8.0,
    atmosphericLossDb: 0.4,
    polarizationMismatchDeg: 0,
    txHeightM: 45,
    rxHeightM: 40,
    obstacleFraction: 0.5,
    obstacleHeightM: 22,
    includeDiffractionLoss: true,
    rxGainDbi: 18,
    rxCableLossDb: 1.5,
    rxNoiseFigureDb: 4.5,
    rxBandwidthMhz: 20,
    requiredSnrDb: 14,
    manualSensitivityOverride: false,
    rxSensitivityDbm: -82,
    targetFadeMarginDb: 15,
    activeChallengeId: null,
  };
}

export function convertTxPowerToDbm(value: number, unit: LinkPowerUnit): number {
  const safePos = Math.max(value, 1e-12);
  switch (unit) {
    case 'dBm':
      return value;
    case 'dBW':
      return value + 30;
    case 'W':
      return 10 * Math.log10(safePos) + 30;
    case 'mW':
      return 10 * Math.log10(safePos);
  }
}

export function convertDbmToUnit(dbm: number, unit: LinkPowerUnit): number {
  switch (unit) {
    case 'dBm':
      return dbm;
    case 'dBW':
      return dbm - 30;
    case 'mW':
      return Math.pow(10, dbm / 10);
    case 'W':
      return Math.pow(10, (dbm - 30) / 10);
  }
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createGaussianRng(seed: number): () => number {
  const rand = createMulberry32(seed);
  let spare: number | null = null;
  return () => {
    if (spare !== null) {
      const s = spare;
      spare = null;
      return s;
    }
    const u1 = Math.max(1e-12, rand());
    const u2 = rand();
    const r = Math.sqrt(-2 * Math.log(u1));
    const theta = 2 * Math.PI * u2;
    spare = r * Math.sin(theta);
    return r * Math.cos(theta);
  };
}

export function computeFsplDb(distanceKm: number, freqGhz: number): number {
  const c = 299792458;
  const dM = Math.max(1, distanceKm * 1000);
  const fHz = Math.max(1e6, freqGhz * 1e9);
  return 20 * Math.log10((4 * Math.PI * dM * fHz) / c);
}

/**
 * ITU-R P.526 single knife-edge diffraction loss (dB) as a function of Fresnel parameter v
 */
function knifeEdgeDiffractionLossDb(v: number): number {
  if (v <= -0.78) return 0;
  return 6.9 + 20 * Math.log10(Math.sqrt((v - 0.1) * (v - 0.1) + 1) + v - 0.1);
}

function computeModelPathLossAtDistance(
  dKm: number,
  cfg: RadioLinkConfig,
  wavelengthM: number,
  gaussianSample1: number,
  gaussianSample2: number
): { fsplDb: number; avgLossDb: number; instLossDb: number } {
  const fsplDb = computeFsplDb(dKm, cfg.freqGhz);
  const dM = Math.max(1, dKm * 1000);

  if (cfg.propagationModel === 'free-space') {
    return { fsplDb, avgLossDb: fsplDb, instLossDb: fsplDb };
  }

  if (cfg.propagationModel === 'log-distance') {
    const d0Km = 0.1; // 100 m close-in reference
    const plD0 = computeFsplDb(d0Km, cfg.freqGhz);
    const ratio = Math.max(0.01, dKm / d0Km);
    const avgLossDb = plD0 + 10 * cfg.pathLossExponent * Math.log10(ratio);
    const shadowJitter = cfg.shadowingSigmaDb * gaussianSample1 * 0.65;
    return { fsplDb, avgLossDb, instLossDb: Math.max(0, avgLossDb + shadowJitter) };
  }

  if (cfg.propagationModel === 'two-ray') {
    const ht = Math.max(1, cfg.txHeightM);
    const hr = Math.max(1, cfg.rxHeightM);
    // Exact coherent two-ray sum with ground reflection Γ ≈ -1
    const rDirect = Math.sqrt(dM * dM + (ht - hr) * (ht - hr));
    const rRefl = Math.sqrt(dM * dM + (ht + hr) * (ht + hr));
    const deltaPhi = (2 * Math.PI * (rRefl - rDirect)) / wavelengthM;
    const eMag = Math.abs(
      1 / rDirect - (0.92 * Math.cos(deltaPhi) + 0 * 0) / rRefl
    );
    const eTotalSq =
      1 / (rDirect * rDirect) +
      (0.92 * 0.92) / (rRefl * rRefl) -
      (2 * 0.92 * Math.cos(deltaPhi)) / (rDirect * rRefl);
    const twoRayRatio = Math.max(1e-12, Math.sqrt(Math.max(eTotalSq, eMag * eMag)) * ((4 * Math.PI) / wavelengthM));
    // Smooth asymptotic average envelope
    const dCrossM = (4 * ht * hr) / wavelengthM;
    const avgLossDb =
      dM <= dCrossM
        ? fsplDb
        : 20 * Math.log10((dM * dM) / (ht * hr));
    const instLossDb = Math.max(fsplDb - 5, -20 * Math.log10(1 / twoRayRatio));
    return { fsplDb, avgLossDb, instLossDb };
  }

  if (cfg.propagationModel === 'rayleigh') {
    // NLOS urban/suburban mean decay + Rayleigh complex Gaussian fading
    const d0Km = 0.1;
    const plD0 = computeFsplDb(d0Km, cfg.freqGhz);
    const avgLossDb = plD0 + 10 * Math.max(2.4, cfg.pathLossExponent) * Math.log10(Math.max(0.05, dKm / d0Km));
    const x = gaussianSample1 / Math.SQRT2;
    const y = gaussianSample2 / Math.SQRT2;
    const rayleighAmp = Math.max(0.03, Math.hypot(x, y));
    const fadeDb = -20 * Math.log10(rayleighAmp);
    return { fsplDb, avgLossDb, instLossDb: avgLossDb + fadeDb };
  }

  // Rician fading (LOS + multipath scattered)
  const kLin = Math.pow(10, cfg.ricianKDb / 10);
  const losAmp = Math.sqrt(kLin / (kLin + 1));
  const scatSigma = Math.sqrt(1 / (2 * (kLin + 1)));
  const rAmp = Math.max(
    0.05,
    Math.hypot(losAmp + scatSigma * gaussianSample1, scatSigma * gaussianSample2)
  );
  const fadeDb = -20 * Math.log10(rAmp);
  return { fsplDb, avgLossDb: fsplDb, instLossDb: fsplDb + fadeDb };
}

export function runRadioLinkBudgetLab(rawCfg: RadioLinkConfig): RadioLinkResult {
  const cfg: RadioLinkConfig = {
    ...rawCfg,
    freqGhz: clamp(rawCfg.freqGhz, 0.05, 60),
    distanceKm: clamp(rawCfg.distanceKm, 0.1, 200),
    txHeightM: clamp(rawCfg.txHeightM, 2, 300),
    rxHeightM: clamp(rawCfg.rxHeightM, 2, 300),
    obstacleFraction: clamp(rawCfg.obstacleFraction, 0.05, 0.95),
    obstacleHeightM: clamp(rawCfg.obstacleHeightM, 0, 250),
    rxBandwidthMhz: clamp(rawCfg.rxBandwidthMhz, 0.01, 200),
  };

  const c = 299792458;
  const fHz = cfg.freqGhz * 1e9;
  const wavelengthM = c / fHz;
  const dMeters = cfg.distanceKm * 1000;

  // Tx power conversions & EIRP
  const txPowerMw = Math.pow(10, cfg.txPowerDbm / 10);
  const txPowerW = txPowerMw / 1000;
  const txPowerDbw = cfg.txPowerDbm - 30;
  const eirpDbm = cfg.txPowerDbm - cfg.txCableLossDb + cfg.txGainDbi;
  const eirpWatts = Math.pow(10, (eirpDbm - 30) / 10);

  // Polarization loss: cos^2(psi)
  const psiRad = (clamp(cfg.polarizationMismatchDeg, 0, 89) * Math.PI) / 180;
  const cosSq = Math.max(1e-6, Math.pow(Math.cos(psiRad), 2));
  const polarizationLossDb = -10 * Math.log10(cosSq);

  // 4/3 Earth Radio Horizon & First Fresnel Zone at Obstacle
  const kEarthRadiusM = (4 / 3) * 6371000;
  const radioHorizonKm = 4.12 * (Math.sqrt(cfg.txHeightM) + Math.sqrt(cfg.rxHeightM));
  const withinHorizon = cfg.distanceKm <= radioHorizonKm;

  const d1M = cfg.obstacleFraction * dMeters;
  const d2M = (1 - cfg.obstacleFraction) * dMeters;
  const earthBulgeAtObsM = (d1M * d2M) / (2 * kEarthRadiusM);
  const losHeightAtObsM =
    cfg.txHeightM * (1 - cfg.obstacleFraction) + cfg.rxHeightM * cfg.obstacleFraction;
  const fresnelR1AtObsM = Math.sqrt((wavelengthM * d1M * d2M) / Math.max(1, d1M + d2M));

  // Clearance above effective obstacle height (obstacle + Earth bulge)
  const effectiveObstacleM = cfg.obstacleHeightM + earthBulgeAtObsM;
  const clearanceMeters = losHeightAtObsM - effectiveObstacleM;
  const clearancePct = (clearanceMeters / Math.max(0.01, fresnelR1AtObsM)) * 100;
  const fresnel60Cleared = clearancePct >= 60;

  // Knife-edge Fresnel parameter v = -sqrt(2) * (clearance / r1)
  const vParam = -Math.SQRT2 * (clearanceMeters / Math.max(0.01, fresnelR1AtObsM));
  const diffractionLossDb = cfg.includeDiffractionLoss ? knifeEdgeDiffractionLossDb(vParam) : 0;

  // Propagation path loss at selected distance
  const rngPoint = createGaussianRng(Math.round(cfg.distanceKm * 100) + 1703);
  const modelAtDist = computeModelPathLossAtDistance(
    cfg.distanceKm,
    cfg,
    wavelengthM,
    rngPoint(),
    rngPoint()
  );

  const twoRayCrossoverKm = (4 * cfg.txHeightM * cfg.rxHeightM) / (wavelengthM * 1000);
  const extraChannelLossDb = cfg.atmosphericLossDb + polarizationLossDb + diffractionLossDb;
  const totalAvgPathLossDb = modelAtDist.avgLossDb + extraChannelLossDb;
  const totalInstPathLossDb = modelAtDist.instLossDb + extraChannelLossDb;

  // Friis baseline RSL (strict unobstructed free-space)
  const friisRslDbm =
    eirpDbm - modelAtDist.fsplDb - cfg.atmosphericLossDb - polarizationLossDb + cfg.rxGainDbi - cfg.rxCableLossDb;

  const avgRslDbm =
    eirpDbm - totalAvgPathLossDb + cfg.rxGainDbi - cfg.rxCableLossDb;
  const instRslDbm =
    eirpDbm - totalInstPathLossDb + cfg.rxGainDbi - cfg.rxCableLossDb;
  const avgRslWatts = Math.pow(10, (avgRslDbm - 30) / 10);

  // Receiver Noise Floor & Sensitivity
  const kBoltzmann = 1.380649e-23;
  const bwHz = cfg.rxBandwidthMhz * 1e6;
  const thermalNoiseDbm = 10 * Math.log10(kBoltzmann * 290 * bwHz * 1000);
  const noiseFloorDbm = thermalNoiseDbm + cfg.rxNoiseFigureDb;
  const computedSensitivityDbm = noiseFloorDbm + cfg.requiredSnrDb;
  const effectiveSensitivityDbm = cfg.manualSensitivityOverride
    ? cfg.rxSensitivityDbm
    : computedSensitivityDbm;

  const preDetectionSnrDb = avgRslDbm - noiseFloorDbm;
  const linkMarginDb = avgRslDbm - effectiveSensitivityDbm;
  const instLinkMarginDb = instRslDbm - effectiveSensitivityDbm;
  const meetsFadeMargin = linkMarginDb >= cfg.targetFadeMarginDb;

  // Antenna effective apertures A_e = G * lambda^2 / (4 pi)
  const txGainLin = Math.pow(10, cfg.txGainDbi / 10);
  const rxGainLin = Math.pow(10, cfg.rxGainDbi / 10);
  const txApertureM2 = (txGainLin * wavelengthM * wavelengthM) / (4 * Math.PI);
  const rxApertureM2 = (rxGainLin * wavelengthM * wavelengthM) / (4 * Math.PI);

  // Link Budget Table Rows
  const budgetRows: LinkBudgetRow[] = [
    {
      label: 'Transmitter Output Power (P_t)',
      formula: `${txPowerW.toFixed(3)} W`,
      valueDb: cfg.txPowerDbm,
      unit: 'dBm',
      sign: '+',
    },
    {
      label: 'Tx Feeder & Connector Loss (L_tx)',
      formula: 'Cable + mismatch',
      valueDb: cfg.txCableLossDb,
      unit: 'dB',
      sign: '-',
    },
    {
      label: 'Tx Antenna Gain (G_t)',
      formula: `A_e = ${txApertureM2.toFixed(4)} m²`,
      valueDb: cfg.txGainDbi,
      unit: 'dBi',
      sign: '+',
    },
    {
      label: 'EIRP',
      formula: 'P_t − L_tx + G_t',
      valueDb: eirpDbm,
      unit: 'dBm',
      sign: '=',
    },
    {
      label: `Path Loss (${cfg.propagationModel})`,
      formula: `FSPL ${modelAtDist.fsplDb.toFixed(1)} dB`,
      valueDb: modelAtDist.avgLossDb,
      unit: 'dB',
      sign: '-',
    },
    {
      label: 'Atmospheric, Pol. & Diffraction',
      formula: `Pol ${polarizationLossDb.toFixed(1)} + Diff ${diffractionLossDb.toFixed(1)} dB`,
      valueDb: extraChannelLossDb,
      unit: 'dB',
      sign: '-',
    },
    {
      label: 'Rx Antenna Gain (G_r)',
      formula: `A_e = ${rxApertureM2.toFixed(4)} m²`,
      valueDb: cfg.rxGainDbi,
      unit: 'dBi',
      sign: '+',
    },
    {
      label: 'Rx Feeder & Connector Loss (L_rx)',
      formula: 'Downlead loss',
      valueDb: cfg.rxCableLossDb,
      unit: 'dB',
      sign: '-',
    },
    {
      label: 'Received Signal Level (RSL)',
      formula: 'EIRP − Losses + G_r − L_rx',
      valueDb: avgRslDbm,
      unit: 'dBm',
      sign: '=',
    },
    {
      label: 'Receiver Sensitivity (S_min)',
      formula: `Noise ${noiseFloorDbm.toFixed(1)} dBm + SNR_req`,
      valueDb: effectiveSensitivityDbm,
      unit: 'dBm',
      sign: '-',
    },
    {
      label: 'Gross Link Margin',
      formula: 'RSL − S_min',
      valueDb: linkMarginDb,
      unit: 'dB',
      sign: '=',
    },
  ];

  // Distance Sweep Curve (0.5 km up to max(2*distanceKm, 40 km))
  const maxSweepKm = Math.max(30, Math.ceil(cfg.distanceKm * 1.8));
  const numPts = 120;
  const curveRng = createGaussianRng(8841);
  const distanceCurve: DistanceCurvePoint[] = [];

  for (let i = 0; i < numPts; i++) {
    const frac = i / (numPts - 1);
    const dKm = Math.max(0.2, 0.2 + frac * (maxSweepKm - 0.2));
    const m = computeModelPathLossAtDistance(dKm, cfg, wavelengthM, curveRng(), curveRng());
    const friisPt =
      eirpDbm - m.fsplDb - cfg.atmosphericLossDb - polarizationLossDb + cfg.rxGainDbi - cfg.rxCableLossDb;
    const avgPt = eirpDbm - (m.avgLossDb + extraChannelLossDb) + cfg.rxGainDbi - cfg.rxCableLossDb;
    const instPt = eirpDbm - (m.instLossDb + extraChannelLossDb) + cfg.rxGainDbi - cfg.rxCableLossDb;
    distanceCurve.push({
      distanceKm: dKm,
      fsplDb: m.fsplDb,
      avgPathLossDb: m.avgLossDb,
      instPathLossDb: m.instLossDb,
      avgRslDbm: avgPt,
      instRslDbm: instPt,
      friisRslDbm: friisPt,
    });
  }

  // Fresnel & 4/3-Earth Elevation Profile (65 points)
  const nProf = 65;
  const fresnelProfile: FresnelProfilePoint[] = [];
  for (let i = 0; i < nProf; i++) {
    const u = i / (nProf - 1);
    const distKm = u * cfg.distanceKm;
    const d1 = u * dMeters;
    const d2 = (1 - u) * dMeters;
    const earthBulgeM = (d1 * d2) / (2 * kEarthRadiusM);
    const losHeightM = cfg.txHeightM * (1 - u) + cfg.rxHeightM * u;
    const r1 = d1 > 0 && d2 > 0 ? Math.sqrt((wavelengthM * d1 * d2) / (d1 + d2)) : 0;
    fresnelProfile.push({
      distKm,
      earthBulgeM,
      losHeightM,
      fresnelUpperM: losHeightM + r1,
      fresnelLowerM: losHeightM - r1,
      fresnel60LowerM: losHeightM - 0.6 * r1,
    });
  }

  // Clickable architecture blocks
  const blocks: RadioLinkResult['blocks'] = {
    tx: {
      title: 'Transmitter (PA)',
      headline: `${cfg.txPowerDbm.toFixed(1)} dBm (${txPowerW.toFixed(3)} W)`,
      detail: `Outputs ${txPowerMw.toFixed(1)} mW (${txPowerDbw.toFixed(1)} dBW) before ${cfg.txCableLossDb.toFixed(1)} dB feeder loss.`,
    },
    'tx-ant': {
      title: 'Transmit Antenna',
      headline: `EIRP ${eirpDbm.toFixed(1)} dBm`,
      detail: `Gain ${cfg.txGainDbi.toFixed(1)} dBi (A_e = ${txApertureM2.toFixed(4)} m²) radiates ${eirpWatts.toFixed(2)} W isotropic-equivalent.`,
    },
    channel: {
      title: 'Propagation Channel',
      headline: `-${totalAvgPathLossDb.toFixed(1)} dB total loss`,
      detail: `Model: ${cfg.propagationModel}, FSPL ${modelAtDist.fsplDb.toFixed(1)} dB, Diffraction ${diffractionLossDb.toFixed(1)} dB, Fresnel ${clearancePct.toFixed(0)}%.`,
    },
    'rx-ant': {
      title: 'Receive Antenna',
      headline: `+${cfg.rxGainDbi.toFixed(1)} dBi (${(cfg.rxCableLossDb).toFixed(1)} dB loss)`,
      detail: `Effective capture area A_e = ${rxApertureM2.toFixed(4)} m²; polarization loss ${polarizationLossDb.toFixed(2)} dB.`,
    },
    rx: {
      title: 'Receiver Front End',
      headline: `RSL ${avgRslDbm.toFixed(1)} dBm | Margin ${linkMarginDb.toFixed(1)} dB`,
      detail: `Thermal floor ${noiseFloorDbm.toFixed(1)} dBm (NF ${cfg.rxNoiseFigureDb.toFixed(1)} dB, B=${cfg.rxBandwidthMhz} MHz), Pre-det SNR ${preDetectionSnrDb.toFixed(1)} dB.`,
    },
  };

  // Engineering Challenge evaluation
  const activeChallenge =
    ENGINEERING_CHALLENGES.find((ch) => ch.id === cfg.activeChallengeId) ?? null;
  let challengeStatus: RadioLinkResult['challengeStatus'] = {
    active: null,
    passed: false,
    checks: [],
  };

  if (activeChallenge) {
    const checks = [
      {
        label: `Link Margin ≥ ${activeChallenge.minLinkMarginDb} dB`,
        passed: linkMarginDb >= activeChallenge.minLinkMarginDb,
        detail: `Current: ${linkMarginDb.toFixed(1)} dB`,
      },
      {
        label: `Fresnel Clearance ≥ ${activeChallenge.minFresnelClearancePct}% of r₁`,
        passed: clearancePct >= activeChallenge.minFresnelClearancePct,
        detail: `Current: ${clearancePct.toFixed(1)}% (${clearanceMeters.toFixed(1)} m)`,
      },
      {
        label: `Within 4/3-Earth Horizon`,
        passed: withinHorizon,
        detail: `Horizon ${radioHorizonKm.toFixed(1)} km vs Link ${cfg.distanceKm.toFixed(1)} km`,
      },
      {
        label: `Tx Power ≤ ${activeChallenge.maxTxPowerDbm} dBm`,
        passed: cfg.txPowerDbm <= activeChallenge.maxTxPowerDbm,
        detail: `Current: ${cfg.txPowerDbm.toFixed(1)} dBm`,
      },
    ];
    challengeStatus = {
      active: activeChallenge,
      passed: checks.every((c) => c.passed),
      checks,
    };
  }

  return {
    config: cfg,
    wavelengthM,
    txPowerW,
    txPowerMw,
    txPowerDbw,
    eirpDbm,
    eirpWatts,
    polarizationLossDb,
    fsplDb: modelAtDist.fsplDb,
    modelAvgPathLossDb: modelAtDist.avgLossDb,
    modelInstPathLossDb: modelAtDist.instLossDb,
    diffractionLossDb,
    totalAvgPathLossDb,
    totalInstPathLossDb,
    twoRayCrossoverKm,
    friisRslDbm,
    avgRslDbm,
    instRslDbm,
    avgRslWatts,
    noiseFloorDbm,
    effectiveSensitivityDbm,
    preDetectionSnrDb,
    linkMarginDb,
    instLinkMarginDb,
    meetsFadeMargin,
    radioHorizonKm,
    withinHorizon,
    earthBulgeAtObsM,
    losHeightAtObsM,
    fresnelR1AtObsM,
    clearanceMeters,
    clearancePct,
    fresnel60Cleared,
    txApertureM2,
    rxApertureM2,
    budgetRows,
    distanceCurve,
    fresnelProfile,
    blocks,
    challengeStatus,
  };
}
