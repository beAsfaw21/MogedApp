import type { OpticalExperimentParams } from '../../types/experiments';
import { fftInPlace } from '../fourier';
import { createSeededRng } from '../signals';

export interface OpticalSimulationOutput {
  launchPowerDbm: number;
  receivedOpticalPowerDbm: number;
  totalAttenuationDb: number;
  osnrDb: number;
  chromaticDispersionPsPerNm: number;
  pulseBroadeningFactor: number;
  bitRateGbps: number;
  evmPct: number;
  measuredBer: number;
  nonlinearPenaltyWarning: string | null;
  txWavePreview: Array<{ idx: number; i: number; q: number }>;
  rxConstellation: Array<{ i: number; q: number }>;
  rawDispersedConstellation: Array<{ i: number; q: number }>;
  spectrumComparison: Array<{ offsetGhz: number; txDb: number; rxDb: number }>;
  pulseBroadeningTrace: Array<{ sampleIdx: number; txPulse: number; dispersedPulse: number; equalizedPulse: number }>;
}

export function runOpticalFiberSimulation(
  params: OpticalExperimentParams
): OpticalSimulationOutput {
  const launchPowerDbm = params.launchPowerDbm ?? 0;
  const totalAttenuationDb = params.fiberLengthKm * params.attenuationDbPerKm;
  const receivedOpticalPowerDbm = launchPowerDbm - totalAttenuationDb;
  // Standard single-span OSNR formula (0.1 nm ref BW -> 58 dBm constant at 1550 nm)
  const osnrDb = Math.max(
    4,
    Math.min(58, launchPowerDbm - totalAttenuationDb + 58 - params.edfaNoiseFigureDb)
  );
  const nonlinearPenaltyWarning =
    launchPowerDbm > 3
      ? `High launch power (+${launchPowerDbm.toFixed(1)} dBm > +3 dBm) increases Kerr self-phase modulation (SPM) nonlinear phase noise—linear OSNR formula overstates real margin.`
      : null;
  const chromaticDispersionPsPerNm = params.dispersionPsPerNmKm * params.fiberLengthKm;

  const bitsPerSym = params.modulation === 'qpsk' ? 2 : 4;
  const bitRateGbps = params.symbolRateGbaud * bitsPerSym;

  const symCount = 128;
  const sps = 4;
  const n = symCount * sps; // 512 power of 2
  const rng = createSeededRng(211);

  const txSymbolsI = new Float64Array(symCount);
  const txSymbolsQ = new Float64Array(symCount);

  for (let s = 0; s < symCount; s++) {
    if (params.modulation === 'qpsk') {
      txSymbolsI[s] = (rng() > 0.5 ? 1 : -1) / Math.SQRT2;
      txSymbolsQ[s] = (rng() > 0.5 ? 1 : -1) / Math.SQRT2;
    } else {
      const levels = [-3, -1, 1, 3];
      const norm = 1 / Math.sqrt(10);
      txSymbolsI[s] = levels[Math.floor(rng() * 4)] * norm;
      txSymbolsQ[s] = levels[Math.floor(rng() * 4)] * norm;
    }
  }

  // Pulse-shape symbols onto complex baseband grid
  const txRe = new Float64Array(n);
  const txIm = new Float64Array(n);
  for (let s = 0; s < symCount; s++) {
    for (let k = -4; k <= 4; k++) {
      const idx = (s * sps + k + n) % n;
      const w = Math.cos((Math.PI * k) / 9) ** 2;
      txRe[idx] += txSymbolsI[s] * w;
      txIm[idx] += txSymbolsQ[s] * w;
    }
  }

  // Normalize average Tx power to 1
  let txPow = 0;
  for (let i = 0; i < n; i++) txPow += txRe[i] ** 2 + txIm[i] ** 2;
  const txScale = Math.sqrt(n / Math.max(1e-9, txPow));
  for (let i = 0; i < n; i++) {
    txRe[i] *= txScale;
    txIm[i] *= txScale;
  }

  // Apply Chromatic Dispersion in frequency domain: H(w) = exp(j * alpha_cd * w^2)
  const fRe = new Float64Array(txRe);
  const fIm = new Float64Array(txIm);
  fftInPlace(fRe, fIm, false);

  // Dimensionless dispersion strength scales with D * L * (symbolRate / 64)^2
  const cdStrength =
    (params.dispersionPsPerNmKm / 17) *
    (params.fiberLengthKm / 80) *
    Math.pow(params.symbolRateGbaud / 64, 2) *
    2.4;

  const dispFRe = new Float64Array(n);
  const dispFIm = new Float64Array(n);
  const eqFRe = new Float64Array(n);
  const eqFIm = new Float64Array(n);

  for (let k = 0; k < n; k++) {
    const signedK = k < n / 2 ? k : k - n;
    const wNorm = signedK / (n / 2); // [-1, 1]
    const cdPhase = cdStrength * wNorm * wNorm * Math.PI;
    const c = Math.cos(cdPhase);
    const s = Math.sin(cdPhase);

    dispFRe[k] = fRe[k] * c - fIm[k] * s;
    dispFIm[k] = fRe[k] * s + fIm[k] * c;

    if (params.cdCompensationEnabled) {
      // Exact inverse DSP chromatic dispersion compensation
      eqFRe[k] = fRe[k];
      eqFIm[k] = fIm[k];
    } else {
      eqFRe[k] = dispFRe[k];
      eqFIm[k] = dispFIm[k];
    }
  }

  const rawDispRe = new Float64Array(dispFRe);
  const rawDispIm = new Float64Array(dispFIm);
  fftInPlace(rawDispRe, rawDispIm, true);

  const rxRe = new Float64Array(eqFRe);
  const rxIm = new Float64Array(eqFIm);
  fftInPlace(rxRe, rxIm, true);

  // Add EDFA ASE AWGN + Laser Phase Noise
  const snrLin = Math.pow(10, osnrDb / 10);
  const noiseStd = Math.sqrt(1 / (2 * snrLin));
  const phaseStepStd = Math.sqrt((params.laserLinewidthKhz / 1e5) * 0.004);
  let laserPhi = 0;

  for (let i = 0; i < n; i++) {
    const u1 = Math.max(1e-9, rng());
    const u2 = rng();
    const g1 = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    const g2 = Math.sqrt(-2 * Math.log(u1)) * Math.sin(2 * Math.PI * u2);

    laserPhi += (rng() - 0.5) * 2 * phaseStepStd;
    const cP = Math.cos(laserPhi);
    const sP = Math.sin(laserPhi);

    const rotI = rxRe[i] * cP - rxIm[i] * sP;
    const rotQ = rxRe[i] * sP + rxIm[i] * cP;
    rxRe[i] = rotI + g1 * noiseStd;
    rxIm[i] = rotQ + g2 * noiseStd;
  }

  // Sample symbols for Constellation, EVM, and BER
  const rxConstellation: Array<{ i: number; q: number }> = [];
  const rawDispersedConstellation: Array<{ i: number; q: number }> = [];
  let errPow = 0;
  let refPow = 0;
  let bitErrors = 0;
  const totalBits = symCount * bitsPerSym;

  for (let s = 0; s < symCount; s++) {
    const idx = s * sps;
    // Normalize sampled amplitude back to symbol scale
    const sampleScale = 1 / (txScale * 1.15);
    const rI = rxRe[idx] * sampleScale;
    const rQ = rxIm[idx] * sampleScale;
    const dI = rawDispRe[idx] * sampleScale;
    const dQ = rawDispIm[idx] * sampleScale;

    rxConstellation.push({ i: rI, q: rQ });
    rawDispersedConstellation.push({ i: dI, q: dQ });

    const refI = txSymbolsI[s];
    const refQ = txSymbolsQ[s];
    errPow += (rI - refI) ** 2 + (rQ - refQ) ** 2;
    refPow += refI ** 2 + refQ ** 2;

    if (params.modulation === 'qpsk') {
      if ((rI >= 0 ? 1 : -1) !== (refI >= 0 ? 1 : -1)) bitErrors++;
      if ((rQ >= 0 ? 1 : -1) !== (refQ >= 0 ? 1 : -1)) bitErrors++;
    } else {
      const quant = (v: number) => {
        const normV = v * Math.sqrt(10);
        if (normV < -2) return 0;
        if (normV < 0) return 1;
        if (normV < 2) return 2;
        return 3;
      };
      const refIdxI = quant(refI);
      const refIdxQ = quant(refQ);
      const decIdxI = quant(rI);
      const decIdxQ = quant(rQ);
      if (decIdxI !== refIdxI) bitErrors += Math.abs(decIdxI - refIdxI) >= 2 ? 2 : 1;
      if (decIdxQ !== refIdxQ) bitErrors += Math.abs(decIdxQ - refIdxQ) >= 2 ? 2 : 1;
    }
  }

  const evmPct = Math.sqrt(errPow / Math.max(1e-9, refPow)) * 100;
  const measuredBer = bitErrors / totalBits;

  // Optical Spectrum Comparison (FFT of noisy Rx vs clean Tx)
  const rxSpecRe = new Float64Array(rxRe);
  const rxSpecIm = new Float64Array(rxIm);
  fftInPlace(rxSpecRe, rxSpecIm, false);

  const spectrumComparison: OpticalSimulationOutput['spectrumComparison'] = [];
  const halfSpan = params.symbolRateGbaud * 1.4;
  for (let k = -n / 2; k < n / 2; k += 8) {
    const idx = (k + n) % n;
    const txM = Math.max(1e-4, Math.hypot(fRe[idx], fIm[idx]) / Math.sqrt(n));
    const rxM = Math.max(1e-4, Math.hypot(rxSpecRe[idx], rxSpecIm[idx]) / Math.sqrt(n));
    spectrumComparison.push({
      offsetGhz: (k / (n / 2)) * halfSpan,
      txDb: Math.max(-45, 20 * Math.log10(txM)),
      rxDb: Math.max(-45, 20 * Math.log10(rxM)),
    });
  }

  // Isolated Gaussian Pulse Dispersion Broadening visualization
  const pulseBroadeningFactor = Math.sqrt(1 + (cdStrength * 0.9) ** 2);
  const pulseBroadeningTrace: OpticalSimulationOutput['pulseBroadeningTrace'] = [];
  for (let i = -32; i <= 32; i++) {
    const sigma0 = 5.0;
    const sigmaDisp = sigma0 * pulseBroadeningFactor;
    const txP = Math.exp(-0.5 * (i / sigma0) ** 2);
    const dispP = (sigma0 / sigmaDisp) * Math.exp(-0.5 * (i / sigmaDisp) ** 2);
    const eqP = params.cdCompensationEnabled ? txP * 0.96 : dispP;
    pulseBroadeningTrace.push({
      sampleIdx: i,
      txPulse: txP,
      dispersedPulse: dispP,
      equalizedPulse: eqP,
    });
  }

  const txWavePreview = Array.from({ length: 120 }, (_, idx) => ({
    idx,
    i: txRe[idx],
    q: txIm[idx],
  }));

  return {
    launchPowerDbm,
    receivedOpticalPowerDbm,
    totalAttenuationDb,
    osnrDb,
    chromaticDispersionPsPerNm,
    pulseBroadeningFactor,
    bitRateGbps,
    evmPct,
    measuredBer,
    nonlinearPenaltyWarning,
    txWavePreview,
    rxConstellation,
    rawDispersedConstellation,
    spectrumComparison,
    pulseBroadeningTrace,
  };
}
