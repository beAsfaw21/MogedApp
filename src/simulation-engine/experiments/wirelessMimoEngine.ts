import type { WirelessMimoExperimentParams } from '../../types/experiments';
import { fftInPlace } from '../fourier';
import { createSeededRng } from '../signals';

const SPEED_OF_LIGHT = 299_792_458;

export interface WirelessMimoSimulationOutput {
  arrayFactorPattern: Array<{ angleDeg: number; gainLinear: number; gainDb: number }>;
  beamGainDb: number;
  pointingErrorDeg: number;
  fsplDb: number;
  excessAttenuationDb: number;
  effectiveSnrDb: number;
  coherenceBandwidthMhz: number;
  ofdmSubcarriers: Array<{ subcarrierIdx: number; txMag: number; channelGainDb: number }>;
  channelImpulse: Array<{ tapIdx: number; delayNs: number; amplitude: number }>;
  rxConstellation: Array<{ i: number; q: number }>;
  rawUnequalizedConstellation: Array<{ i: number; q: number }>;
  evmPct: number;
  measuredBer: number;
  spectralEfficiencyBpsHz: number;
  shannonBoundBpsHz: number;
  throughputMbps: number;
}

export function runWirelessMimoSimulation(
  params: WirelessMimoExperimentParams
): WirelessMimoSimulationOutput {
  const nAnt = params.antennaCount;
  const steerRad = (params.steeringAngleDeg * Math.PI) / 180;
  const userRad = (params.userAngleDeg * Math.PI) / 180;

  // 1. Uniform Linear Array (lambda/2 spacing) Beam Pattern across [-90, +90] deg
  const evalArrayFactor = (thetaRad: number) => {
    const psi = Math.PI * (Math.sin(thetaRad) - Math.sin(steerRad));
    let sumRe = 0;
    let sumIm = 0;
    for (let m = 0; m < nAnt; m++) {
      sumRe += Math.cos(m * psi);
      sumIm += Math.sin(m * psi);
    }
    return Math.hypot(sumRe, sumIm) / nAnt;
  };

  const arrayFactorPattern: WirelessMimoSimulationOutput['arrayFactorPattern'] = [];
  for (let deg = -90; deg <= 90; deg += 2) {
    const g = evalArrayFactor((deg * Math.PI) / 180);
    arrayFactorPattern.push({
      angleDeg: deg,
      gainLinear: g,
      gainDb: Math.max(-35, 20 * Math.log10(Math.max(1e-4, g))),
    });
  }

  const userAf = Math.max(0.03, evalArrayFactor(userRad));
  const maxArrayGainDb = 10 * Math.log10(nAnt);
  const beamGainDb = maxArrayGainDb + 20 * Math.log10(userAf);
  const pointingErrorDeg = Math.abs(params.steeringAngleDeg - params.userAngleDeg);

  // Path loss from user distance & carrier band, referenced to 100 m @ 28 GHz (101.39 dB)
  const userDistanceM = Math.max(10, params.userDistanceM ?? 120);
  const freqHz = params.carrierBandGhz * 1e9;
  const fsplDb = 20 * Math.log10((4 * Math.PI * userDistanceM * freqHz) / SPEED_OF_LIGHT);
  const cond = params.channelCondition ?? 'los';
  const excessAttenuationDb =
    cond === 'nlos-blocked'
      ? params.carrierBandGhz === 28
        ? 22
        : 8
      : cond === 'rain-fade'
        ? params.carrierBandGhz === 28
          ? 10
          : 0.5
        : 0;
  const pathLossDeltaDb = fsplDb - 101.39 + excessAttenuationDb;
  const effectiveSnrDb = params.channelSnrDb - pathLossDeltaDb + beamGainDb;

  // 2. Multipath Channel Impulse Response (4-tap exponential power delay profile)
  const nSub = 64;
  const samplePeriodNs = 1000 / params.bandwidthMhz; // e.g. 5 ns at 200 MHz
  const hRe = new Float64Array(nSub);
  const hIm = new Float64Array(nSub);
  const tapOffsetsNs = [0, params.delaySpreadNs * 0.45, params.delaySpreadNs * 1.1, params.delaySpreadNs * 1.85];
  const tapPowers = [1.0, 0.55, 0.32, 0.16];
  const channelImpulse: WirelessMimoSimulationOutput['channelImpulse'] = [];

  let hPow = 0;
  const tapBins = tapOffsetsNs.map((ns) =>
    Math.min(nSub - 1, Math.max(0, Math.round(ns / Math.max(1, samplePeriodNs))))
  );
  tapBins.forEach((bin, idx) => {
    const amp = Math.sqrt(tapPowers[idx]);
    const phase = idx * 1.15;
    hRe[bin] += amp * Math.cos(phase);
    hIm[bin] += amp * Math.sin(phase);
    channelImpulse.push({ tapIdx: idx + 1, delayNs: tapOffsetsNs[idx], amplitude: amp });
  });
  for (let i = 0; i < nSub; i++) hPow += hRe[i] ** 2 + hIm[i] ** 2;
  const hNorm = Math.sqrt(Math.max(1e-9, hPow));
  for (let i = 0; i < nSub; i++) {
    hRe[i] /= hNorm;
    hIm[i] /= hNorm;
  }

  // Frequency response H[k] = FFT(h)
  const HRe = new Float64Array(hRe);
  const HIm = new Float64Array(hIm);
  fftInPlace(HRe, HIm, false);

  // 3. Modulate 64 OFDM Subcarriers with QPSK / 16-QAM / 64-QAM
  const bitsPerSym = params.modulation === 'qpsk' ? 2 : params.modulation === '16qam' ? 4 : 6;
  const rng = createSeededRng(313);
  const txI = new Float64Array(nSub);
  const txQ = new Float64Array(nSub);

  const levels =
    params.modulation === 'qpsk'
      ? [-1, 1]
      : params.modulation === '16qam'
        ? [-3, -1, 1, 3]
        : [-7, -5, -3, -1, 1, 3, 5, 7];
  const normScale =
    params.modulation === 'qpsk'
      ? 1 / Math.SQRT2
      : params.modulation === '16qam'
        ? 1 / Math.sqrt(10)
        : 1 / Math.sqrt(42);

  for (let k = 0; k < nSub; k++) {
    const li = levels[Math.floor(rng() * levels.length)];
    const lq = levels[Math.floor(rng() * levels.length)];
    txI[k] = li * normScale;
    txQ[k] = lq * normScale;
  }

  // Pass through H[k] + Calibrated AWGN in subcarrier domain (valid for cyclic-prefix OFDM)
  const effSnrLin = Math.pow(10, Math.max(-6, Math.min(40, effectiveSnrDb)) / 10);
  const noiseStd = Math.sqrt(1 / (2 * effSnrLin));

  const ofdmSubcarriers: WirelessMimoSimulationOutput['ofdmSubcarriers'] = [];
  const rxConstellation: Array<{ i: number; q: number }> = [];
  const rawUnequalizedConstellation: Array<{ i: number; q: number }> = [];

  let errPow = 0;
  let refPow = 0;
  let bitErrors = 0;
  const totalBits = nSub * bitsPerSym;

  for (let k = 0; k < nSub; k++) {
    const hMag = Math.max(0.08, Math.hypot(HRe[k], HIm[k]));
    const yCleanI = txI[k] * HRe[k] - txQ[k] * HIm[k];
    const yCleanQ = txI[k] * HIm[k] + txQ[k] * HRe[k];

    const u1 = Math.max(1e-9, rng());
    const u2 = rng();
    const nI = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2) * noiseStd;
    const nQ = Math.sqrt(-2 * Math.log(u1)) * Math.sin(2 * Math.PI * u2) * noiseStd;

    const yI = yCleanI + nI;
    const yQ = yCleanQ + nQ;
    rawUnequalizedConstellation.push({ i: yI, q: yQ });

    let eqI = yI;
    let eqQ = yQ;
    if (params.ofdmEqualizationEnabled) {
      const denom = HRe[k] ** 2 + HIm[k] ** 2 + 1e-4;
      eqI = (yI * HRe[k] + yQ * HIm[k]) / denom;
      eqQ = (yQ * HRe[k] - yI * HIm[k]) / denom;
    }

    rxConstellation.push({ i: eqI, q: eqQ });
    ofdmSubcarriers.push({
      subcarrierIdx: k,
      txMag: Math.hypot(txI[k], txQ[k]),
      channelGainDb: 20 * Math.log10(hMag),
    });

    errPow += (eqI - txI[k]) ** 2 + (eqQ - txQ[k]) ** 2;
    refPow += txI[k] ** 2 + txQ[k] ** 2;

    // Gray-coded Hamming distance per axis (QPSK 1b, 16-QAM 2b, 64-QAM 3b)
    const sliceAxisIndex = (val: number) => {
      const scaled = val / normScale;
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let idx = 0; idx < levels.length; idx++) {
        const d = Math.abs(scaled - levels[idx]);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = idx;
        }
      }
      return bestIdx;
    };
    const grayCode = (idx: number) => idx ^ (idx >> 1);
    const popCount = (v: number) => {
      let c = 0;
      let x = v;
      while (x) {
        c += x & 1;
        x >>= 1;
      }
      return c;
    };
    const refIdxI = sliceAxisIndex(txI[k]);
    const refIdxQ = sliceAxisIndex(txQ[k]);
    const decIdxI = sliceAxisIndex(eqI);
    const decIdxQ = sliceAxisIndex(eqQ);
    bitErrors += popCount(grayCode(refIdxI) ^ grayCode(decIdxI));
    bitErrors += popCount(grayCode(refIdxQ) ^ grayCode(decIdxQ));
  }

  const evmPct = Math.sqrt(errPow / Math.max(1e-9, refPow)) * 100;
  const measuredBer = bitErrors / totalBits;
  const coherenceBandwidthMhz = 1000 / Math.max(10, 5 * params.delaySpreadNs);
  const shannonBoundBpsHz = Math.log2(1 + Math.max(0.05, effSnrLin));
  const spectralEfficiencyBpsHz = Math.min(
    shannonBoundBpsHz,
    bitsPerSym * 0.78 * Math.max(0, 1 - measuredBer * 3.5)
  );
  const throughputMbps = params.bandwidthMhz * spectralEfficiencyBpsHz;

  return {
    arrayFactorPattern,
    beamGainDb,
    pointingErrorDeg,
    fsplDb,
    excessAttenuationDb,
    effectiveSnrDb,
    coherenceBandwidthMhz,
    ofdmSubcarriers,
    channelImpulse,
    rxConstellation,
    rawUnequalizedConstellation,
    evmPct,
    measuredBer,
    spectralEfficiencyBpsHz,
    shannonBoundBpsHz,
    throughputMbps,
  };
}
