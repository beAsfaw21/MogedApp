import type { RadarExperimentParams } from '../../types/experiments';
import { fftInPlace } from '../fourier';
import { createSeededRng } from '../signals';

const SPEED_OF_LIGHT = 299_792_458;

export interface RadarSimulationOutput {
  uncompressedRangeResM: number;
  effectiveRangeResM: number;
  timeBandwidthProduct: number;
  compressionGainDb: number;
  unambiguousRangeKm: number;
  unambiguousVelocityMps: number;
  isRangeAmbiguous: boolean;
  isVelocityAmbiguous: boolean;
  apparentRangeKm: number;
  dopplerShiftHz: number;
  estimatedRangeKm: number;
  estimatedVelocityMps: number;
  peakToSidelobeDb: number;
  beamwidthDeg: number;
  hasGratingLobe: boolean;
  gratingLobeAngleDeg: number | null;
  clutterEnabled: boolean;
  beamPattern: Array<{ angleDeg: number; gainDb: number }>;
  rangeProfile: Array<{ rangeKm: number; txEnv: number; echoEnv: number; compressedMag: number }>;
  chirpWaveform: Array<{ tUs: number; txRe: number; txIm: number; rxEchoRe: number }>;
  dopplerSpectrum: Array<{ velocityMps: number; magDb: number }>;
}

function computeUlaGain(
  thetaDeg: number,
  steerDeg: number,
  elements: number,
  dOverLambda: number
): number {
  const sinDiff =
    Math.sin((thetaDeg * Math.PI) / 180) - Math.sin((steerDeg * Math.PI) / 180);
  const psi = 2 * Math.PI * dOverLambda * sinDiff;
  const denom = Math.sin(psi / 2);
  if (Math.abs(denom) < 1e-6) return 1.0;
  return Math.min(1.0, Math.abs(Math.sin((elements * psi) / 2) / (elements * denom)));
}

export function runRadarPulseDopplerSimulation(
  params: RadarExperimentParams
): RadarSimulationOutput {
  const tauSec = params.pulseWidthUs * 1e-6;
  const chirpBwHz = params.pulseCompressionEnabled ? params.chirpBandwidthMhz * 1e6 : 1 / tauSec;
  const uncompressedRangeResM = (SPEED_OF_LIGHT * tauSec) / 2;
  const effectiveRangeResM = params.pulseCompressionEnabled
    ? SPEED_OF_LIGHT / (2 * chirpBwHz)
    : uncompressedRangeResM;

  const timeBandwidthProduct = Math.max(1, chirpBwHz * tauSec);
  const compressionGainDb = 10 * Math.log10(timeBandwidthProduct);

  const unambiguousRangeKm = SPEED_OF_LIGHT / (2 * params.prfKhz * 1e3 * 1000);
  const lambdaM = SPEED_OF_LIGHT / (params.carrierFreqGhz * 1e9);
  const unambiguousVelocityMps = (lambdaM * (params.prfKhz * 1e3)) / 4;
  const dopplerShiftHz =
    (2 * params.targetVelocityMps * (params.carrierFreqGhz * 1e9)) / SPEED_OF_LIGHT;

  const isRangeAmbiguous = params.targetRangeKm > unambiguousRangeKm;
  const apparentRangeKm = isRangeAmbiguous
    ? params.targetRangeKm % unambiguousRangeKm
    : params.targetRangeKm;
  const isVelocityAmbiguous = Math.abs(params.targetVelocityMps) > unambiguousVelocityMps;

  // ULA Phased-Array Angular Beamforming Pattern & Grating Lobe Analysis
  const arrayElementCount = params.arrayElementCount ?? 16;
  const elementSpacingLambda = params.elementSpacingLambda ?? 0.5;
  const steeringAngleDeg = params.steeringAngleDeg ?? 15;
  const clutterEnabled = params.clutterEnabled ?? true;

  const beamPattern: RadarSimulationOutput['beamPattern'] = [];
  for (let angleDeg = -90; angleDeg <= 90; angleDeg += 2) {
    const af = computeUlaGain(
      angleDeg,
      steeringAngleDeg,
      arrayElementCount,
      elementSpacingLambda
    );
    beamPattern.push({
      angleDeg,
      gainDb: Math.max(-40, 20 * Math.log10(Math.max(1e-3, af))),
    });
  }

  // Numerical 3-dB HPBW around steering angle using 0.5 deg grid
  let leftEdge = steeringAngleDeg;
  let rightEdge = steeringAngleDeg;
  for (let a = steeringAngleDeg; a >= -90; a -= 0.5) {
    const db =
      20 *
      Math.log10(
        Math.max(1e-3, computeUlaGain(a, steeringAngleDeg, arrayElementCount, elementSpacingLambda))
      );
    if (db < -3) break;
    leftEdge = a;
  }
  for (let a = steeringAngleDeg; a <= 90; a += 0.5) {
    const db =
      20 *
      Math.log10(
        Math.max(1e-3, computeUlaGain(a, steeringAngleDeg, arrayElementCount, elementSpacingLambda))
      );
    if (db < -3) break;
    rightEdge = a;
  }
  const beamwidthDeg = Math.max(1.5, rightEdge - leftEdge);

  let gratingLobeAngleDeg: number | null = null;
  for (const m of [-1, 1]) {
    const sinG = Math.sin((steeringAngleDeg * Math.PI) / 180) + m / elementSpacingLambda;
    if (Math.abs(sinG) <= 0.995) {
      const candidate = (Math.asin(sinG) * 180) / Math.PI;
      if (Math.abs(candidate - steeringAngleDeg) > beamwidthDeg) {
        gratingLobeAngleDeg = Math.round(candidate * 10) / 10;
        break;
      }
    }
  }
  const hasGratingLobe = gratingLobeAngleDeg !== null;

  // Build 512 range bins spanning [0, 50 km]
  const nBins = 512;
  const maxWindowKm = 50;
  const kmPerBin = maxWindowKm / nBins;

  // Pulse length in range bins (scaled visually so chirp is clearly inspectable)
  const pulseBins = Math.max(
    12,
    Math.min(110, Math.round((uncompressedRangeResM / 1000) / kmPerBin * 4.5))
  );
  const targetBin = Math.max(
    10,
    Math.min(nBins - pulseBins - 6, Math.round(apparentRangeKm / kmPerBin))
  );

  const txRe = new Float64Array(nBins);
  const txIm = new Float64Array(nBins);
  const rxRe = new Float64Array(nBins);
  const rxIm = new Float64Array(nBins);

  // Normalized chirp bandwidth within FFT grid
  const chirpCycles = params.pulseCompressionEnabled
    ? Math.max(4, Math.min(pulseBins * 0.44, (params.chirpBandwidthMhz / 50) * pulseBins * 0.42))
    : 0;

  for (let i = 0; i < pulseBins; i++) {
    const u = i / pulseBins - 0.5;
    // Slight Hamming taper when compressed to avoid extreme rectangular sidelobes
    const win = 0.54 + 0.46 * Math.cos(2 * Math.PI * u);
    const phase = Math.PI * chirpCycles * (i / pulseBins - 0.5) ** 2 * 4;
    txRe[i] = win * Math.cos(phase);
    txIm[i] = win * Math.sin(phase);
  }

  // Place delayed echo + Doppler rotation + AWGN
  const snrLin = Math.pow(10, params.snrDb / 10);
  // Signal power inside pulse window is ~0.5
  const noiseStd = Math.sqrt(0.45 / (2 * Math.max(0.02, snrLin)));
  const rng = createSeededRng(109);

  for (let i = 0; i < nBins; i++) {
    const u1 = Math.max(1e-9, rng());
    const u2 = rng();
    const g1 = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    const g2 = Math.sqrt(-2 * Math.log(u1)) * Math.sin(2 * Math.PI * u2);
    rxRe[i] = g1 * noiseStd;
    rxIm[i] = g2 * noiseStd;
  }

  const dopplerEchoPhaseRate = (dopplerShiftHz / 15000) * 0.35;
  for (let i = 0; i < pulseBins; i++) {
    const idx = targetBin + i;
    if (idx >= nBins) break;
    const dPhase = dopplerEchoPhaseRate * i;
    const c = Math.cos(dPhase);
    const s = Math.sin(dPhase);
    rxRe[idx] += txRe[i] * c - txIm[i] * s;
    rxIm[idx] += txRe[i] * s + txIm[i] * c;
  }

  // Exact FFT-domain Matched Filter: IFFT( FFT(rx) * conj(FFT(tx)) )
  const fTxRe = new Float64Array(txRe);
  const fTxIm = new Float64Array(txIm);
  const fRxRe = new Float64Array(rxRe);
  const fRxIm = new Float64Array(rxIm);
  fftInPlace(fTxRe, fTxIm, false);
  fftInPlace(fRxRe, fRxIm, false);

  const mfRe = new Float64Array(nBins);
  const mfIm = new Float64Array(nBins);
  for (let k = 0; k < nBins; k++) {
    // rx * conj(tx)
    mfRe[k] = fRxRe[k] * fTxRe[k] + fRxIm[k] * fTxIm[k];
    mfIm[k] = fRxIm[k] * fTxRe[k] - fRxRe[k] * fTxIm[k];
  }
  fftInPlace(mfRe, mfIm, true);

  // Normalize matched filter magnitude
  let maxMf = 1e-6;
  let peakBin = 0;
  const mfMag = new Float64Array(nBins);
  for (let i = 0; i < nBins; i++) {
    mfMag[i] = Math.hypot(mfRe[i], mfIm[i]);
    if (mfMag[i] > maxMf) {
      maxMf = mfMag[i];
      peakBin = i;
    }
  }

  // Measure sidelobe ratio outside +/- 10 bins of peak
  let maxNoiseSidelobe = 1e-6;
  for (let i = 0; i < nBins; i++) {
    if (Math.abs(i - peakBin) > 10 && mfMag[i] > maxNoiseSidelobe) {
      maxNoiseSidelobe = mfMag[i];
    }
  }
  const peakToSidelobeDb = 20 * Math.log10(maxMf / maxNoiseSidelobe);

  const rangeProfile: RadarSimulationOutput['rangeProfile'] = [];
  for (let i = 0; i < nBins; i += 2) {
    rangeProfile.push({
      rangeKm: i * kmPerBin,
      txEnv: Math.hypot(txRe[i], txIm[i]),
      echoEnv: Math.min(1.5, Math.hypot(rxRe[i], rxIm[i])),
      compressedMag: mfMag[i] / maxMf,
    });
  }

  const chirpWaveform: RadarSimulationOutput['chirpWaveform'] = [];
  const stepUs = params.pulseWidthUs / Math.max(1, pulseBins);
  for (let i = 0; i < Math.min(nBins, pulseBins + 24); i++) {
    chirpWaveform.push({
      tUs: i * stepUs,
      txRe: txRe[i],
      txIm: txIm[i],
      rxEchoRe: rxRe[targetBin + Math.min(pulseBins - 1, i)] ?? rxRe[i],
    });
  }

  // Coherent Pulse Integration (CPI) Doppler FFT over 64 points
  const nDop = 64;
  const dopRe = new Float64Array(nDop);
  const dopIm = new Float64Array(nDop);
  const vMax = unambiguousVelocityMps;
  const slowTimePulses = 16;
  const pulseNormFreq = dopplerShiftHz / (params.prfKhz * 1e3);

  for (let p = 0; p < slowTimePulses; p++) {
    const win = 0.5 - 0.5 * Math.cos((2 * Math.PI * p) / (slowTimePulses - 1));
    const u1 = Math.max(1e-9, rng());
    const u2 = rng();
    const g1 = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    const g2 = Math.sqrt(-2 * Math.log(u1)) * Math.sin(2 * Math.PI * u2);
    const phi = 2 * Math.PI * pulseNormFreq * p;
    const clutterRe = clutterEnabled ? 1.35 * win : 0;
    dopRe[p] = win * Math.cos(phi) + clutterRe + g1 * noiseStd * 0.45;
    dopIm[p] = win * Math.sin(phi) + g2 * noiseStd * 0.45;
  }
  fftInPlace(dopRe, dopIm, false);

  let maxDop = 1e-6;
  let maxMovingDop = 1e-6;
  let peakDopShiftIdx = nDop / 2;
  const shiftedMag = new Float64Array(nDop);
  for (let k = 0; k < nDop; k++) {
    const srcIdx = (k + nDop / 2) % nDop;
    shiftedMag[k] = Math.hypot(dopRe[srcIdx], dopIm[srcIdx]);
    if (shiftedMag[k] > maxDop) {
      maxDop = shiftedMag[k];
    }
    const isZeroClutterNotch = clutterEnabled && Math.abs(k - nDop / 2) <= 2;
    if (!isZeroClutterNotch && shiftedMag[k] > maxMovingDop) {
      maxMovingDop = shiftedMag[k];
      peakDopShiftIdx = k;
    }
  }

  const dopplerSpectrum: RadarSimulationOutput['dopplerSpectrum'] = [];
  for (let k = 0; k < nDop; k++) {
    const v = ((k - nDop / 2) / (nDop / 2)) * vMax;
    dopplerSpectrum.push({
      velocityMps: v,
      magDb: Math.max(-45, 20 * Math.log10(Math.max(1e-4, shiftedMag[k] / maxDop))),
    });
  }

  const estimatedRangeKm = peakBin * kmPerBin;
  const estimatedVelocityMps = ((peakDopShiftIdx - nDop / 2) / (nDop / 2)) * vMax;

  return {
    uncompressedRangeResM,
    effectiveRangeResM,
    timeBandwidthProduct,
    compressionGainDb,
    unambiguousRangeKm,
    unambiguousVelocityMps,
    isRangeAmbiguous,
    isVelocityAmbiguous,
    apparentRangeKm,
    dopplerShiftHz,
    estimatedRangeKm,
    estimatedVelocityMps,
    peakToSidelobeDb,
    beamwidthDeg,
    hasGratingLobe,
    gratingLobeAngleDeg,
    clutterEnabled,
    beamPattern,
    rangeProfile,
    chirpWaveform,
    dopplerSpectrum,
  };
}
