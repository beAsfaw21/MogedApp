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
  channelFrequencyResponse: Array<{ binIdx: number; txMag: number; channelGainDb: number }>;
  channelImpulse: Array<{ tapIdx: number; delayNs: number; amplitude: number }>;
  rxPhasorTrajectory: Array<{ i: number; q: number }>;
  rawUnequalizedTrajectory: Array<{ i: number; q: number }>;
  distortionPct: number;
  outputSnrDb: number;
  shannonBoundBpsHz: number;
  channelCapacityMbps: number;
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

  // Frequency response H[k] = FFT(h) across 64 channel sub-bands
  const HRe = new Float64Array(hRe);
  const HIm = new Float64Array(hIm);
  fftInPlace(HRe, HIm, false);

  const channelFrequencyResponse: WirelessMimoSimulationOutput['channelFrequencyResponse'] = [];
  for (let k = 0; k < nSub; k++) {
    const hMag = Math.max(0.08, Math.hypot(HRe[k], HIm[k]));
    channelFrequencyResponse.push({
      binIdx: k,
      txMag: 1,
      channelGainDb: 20 * Math.log10(hMag),
    });
  }

  // 3. Pass Continuous-Wave Analog FM / AM Complex Envelope through Multipath Channel H(f) + AWGN
  const nWave = 256;
  const hLongRe = new Float64Array(nWave);
  const hLongIm = new Float64Array(nWave);
  tapOffsetsNs.forEach((ns, idx) => {
    const bin = Math.min(nWave - 1, Math.max(0, Math.round(ns / Math.max(1, samplePeriodNs))));
    const amp = Math.sqrt(tapPowers[idx]) / hNorm;
    const phase = idx * 1.15;
    hLongRe[bin] += amp * Math.cos(phase);
    hLongIm[bin] += amp * Math.sin(phase);
  });
  const HLongRe = new Float64Array(hLongRe);
  const HLongIm = new Float64Array(hLongIm);
  fftInPlace(HLongRe, HLongIm, false);

  const msg = new Float64Array(nWave);
  const txI = new Float64Array(nWave);
  const txQ = new Float64Array(nWave);
  const fmBeta = 2.6;
  const amMu = 0.72;

  for (let i = 0; i < nWave; i++) {
    const u = i / nWave;
    const m = 0.7 * Math.cos(2 * Math.PI * 4 * u) + 0.3 * Math.sin(2 * Math.PI * 9 * u);
    msg[i] = m;
    if (params.modulation === 'fm') {
      const phi = fmBeta * (0.7 * Math.sin(2 * Math.PI * 4 * u) - 0.3 * (4 / 9) * Math.cos(2 * Math.PI * 9 * u));
      txI[i] = Math.cos(phi);
      txQ[i] = Math.sin(phi);
    } else {
      txI[i] = 1 + amMu * m;
      txQ[i] = 0;
    }
  }

  let txPow = 0;
  for (let i = 0; i < nWave; i++) txPow += txI[i] ** 2 + txQ[i] ** 2;
  const txNorm = Math.sqrt(nWave / Math.max(1e-9, txPow));
  for (let i = 0; i < nWave; i++) {
    txI[i] *= txNorm;
    txQ[i] *= txNorm;
  }

  const TxFRe = new Float64Array(txI);
  const TxFIm = new Float64Array(txQ);
  fftInPlace(TxFRe, TxFIm, false);

  const rng = createSeededRng(313);
  const effSnrLin = Math.pow(10, Math.max(-6, Math.min(40, effectiveSnrDb)) / 10);
  const noiseStd = Math.sqrt(1 / (2 * effSnrLin));

  // Frequency-domain multipath transfer + noise
  const YRawFRe = new Float64Array(nWave);
  const YRawFIm = new Float64Array(nWave);
  for (let k = 0; k < nWave; k++) {
    YRawFRe[k] = TxFRe[k] * HLongRe[k] - TxFIm[k] * HLongIm[k];
    YRawFIm[k] = TxFRe[k] * HLongIm[k] + TxFIm[k] * HLongRe[k];
  }
  const yTimeRe = new Float64Array(YRawFRe);
  const yTimeIm = new Float64Array(YRawFIm);
  fftInPlace(yTimeRe, yTimeIm, true);

  for (let i = 0; i < nWave; i++) {
    const u1 = Math.max(1e-9, rng());
    const u2 = rng();
    yTimeRe[i] += Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2) * noiseStd;
    yTimeIm[i] += Math.sqrt(-2 * Math.log(u1)) * Math.sin(2 * Math.PI * u2) * noiseStd;
  }

  // Optional Frequency-Domain LTI Channel Equalizer H*(f) / (|H(f)|^2 + reg)
  let eqTimeRe = new Float64Array(yTimeRe);
  let eqTimeIm = new Float64Array(yTimeIm);
  if (params.channelEqualizerEnabled) {
    const YNoisyFRe = new Float64Array(yTimeRe);
    const YNoisyFIm = new Float64Array(yTimeIm);
    fftInPlace(YNoisyFRe, YNoisyFIm, false);
    const reg = 0.04;
    for (let k = 0; k < nWave; k++) {
      const denom = HLongRe[k] ** 2 + HLongIm[k] ** 2 + reg;
      const eRe = (YNoisyFRe[k] * HLongRe[k] + YNoisyFIm[k] * HLongIm[k]) / denom;
      const eIm = (YNoisyFIm[k] * HLongRe[k] - YNoisyFRe[k] * HLongIm[k]) / denom;
      YNoisyFRe[k] = eRe;
      YNoisyFIm[k] = eIm;
    }
    eqTimeRe = YNoisyFRe;
    eqTimeIm = YNoisyFIm;
    fftInPlace(eqTimeRe, eqTimeIm, true);
  }

  const rxPhasorTrajectory: Array<{ i: number; q: number }> = [];
  const rawUnequalizedTrajectory: Array<{ i: number; q: number }> = [];
  let errPow = 0;
  let refPow = 0;
  for (let i = 0; i < nWave; i += 2) {
    rxPhasorTrajectory.push({ i: eqTimeRe[i], q: eqTimeIm[i] });
    rawUnequalizedTrajectory.push({ i: yTimeRe[i], q: yTimeIm[i] });
    errPow += (eqTimeRe[i] - txI[i]) ** 2 + (eqTimeIm[i] - txQ[i]) ** 2;
    refPow += txI[i] ** 2 + txQ[i] ** 2;
  }
  const distortionPct = Math.sqrt(errPow / Math.max(1e-9, refPow)) * 100;

  // Analog Demodulation (FM phase derivative vs AM envelope)
  const recovered = new Float64Array(nWave);
  if (params.modulation === 'fm') {
    let prevAngle = Math.atan2(eqTimeIm[0], eqTimeRe[0]);
    for (let i = 1; i < nWave; i++) {
      const ang = Math.atan2(eqTimeIm[i], eqTimeRe[i]);
      let d = ang - prevAngle;
      if (d > Math.PI) d -= 2 * Math.PI;
      if (d < -Math.PI) d += 2 * Math.PI;
      recovered[i] = d;
      prevAngle = ang;
    }
    recovered[0] = recovered[1];
  } else {
    let meanEnv = 0;
    for (let i = 0; i < nWave; i++) {
      recovered[i] = Math.hypot(eqTimeRe[i], eqTimeIm[i]);
      meanEnv += recovered[i];
    }
    meanEnv /= nWave;
    for (let i = 0; i < nWave; i++) recovered[i] -= meanEnv;
  }

  let msgPow = 0;
  let dot = 0;
  for (let i = 8; i < nWave - 8; i++) {
    msgPow += msg[i] ** 2;
    dot += recovered[i] * msg[i];
  }
  const gain = dot / Math.max(1e-9, msgPow);
  let sigErr = 0;
  let sigRef = 0;
  for (let i = 8; i < nWave - 8; i++) {
    const target = gain * msg[i];
    sigRef += target ** 2;
    sigErr += (recovered[i] - target) ** 2;
  }
  const outputSnrDb = Math.max(
    -5,
    Math.min(48, 10 * Math.log10(Math.max(1e-9, sigRef) / Math.max(1e-9, sigErr)))
  );

  const coherenceBandwidthMhz = 1000 / Math.max(10, 5 * params.delaySpreadNs);
  const shannonBoundBpsHz = Math.log2(1 + Math.max(0.05, effSnrLin));
  const channelCapacityMbps = params.bandwidthMhz * shannonBoundBpsHz;

  return {
    arrayFactorPattern,
    beamGainDb,
    pointingErrorDeg,
    fsplDb,
    excessAttenuationDb,
    effectiveSnrDb,
    coherenceBandwidthMhz,
    channelFrequencyResponse,
    channelImpulse,
    rxPhasorTrajectory,
    rawUnequalizedTrajectory,
    distortionPct,
    outputSnrDb,
    shannonBoundBpsHz,
    channelCapacityMbps,
  };
}
