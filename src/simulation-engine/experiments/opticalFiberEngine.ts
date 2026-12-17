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
  modulationBwGhz: number;
  evmPct: number;
  outputSnrDb: number;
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
  const modulationBwGhz = params.modulationBwGhz;

  const n = 512;
  const rng = createSeededRng(211);

  // Continuous-wave analog baseband test waveform m(t) (bandlimited dual-tone signal)
  const msg = new Float64Array(n);
  const txRe = new Float64Array(n);
  const txIm = new Float64Array(n);
  const amModIndex = 0.65;
  const fmBeta = 2.2;

  for (let i = 0; i < n; i++) {
    const u = i / n;
    const m = 0.65 * Math.cos(2 * Math.PI * 3 * u) + 0.35 * Math.sin(2 * Math.PI * 7 * u);
    msg[i] = m;

    if (params.modulation === 'analog-am') {
      // Optical envelope / intensity modulation around DC carrier
      txRe[i] = 1 + amModIndex * m;
      txIm[i] = 0;
    } else {
      // Constant-envelope optical phase / frequency modulation (analog FM)
      const phi =
        fmBeta *
        (0.65 * Math.sin(2 * Math.PI * 3 * u) - 0.35 * (3 / 7) * Math.cos(2 * Math.PI * 7 * u));
      txRe[i] = Math.cos(phi);
      txIm[i] = Math.sin(phi);
    }
  }

  // Normalize average optical envelope power to 1
  let txPow = 0;
  for (let i = 0; i < n; i++) txPow += txRe[i] ** 2 + txIm[i] ** 2;
  const txScale = Math.sqrt(n / Math.max(1e-9, txPow));
  for (let i = 0; i < n; i++) {
    txRe[i] *= txScale;
    txIm[i] *= txScale;
  }

  // Apply Chromatic Dispersion in frequency domain: H_CD(w) = exp(j * alpha_cd * w^2)
  const fRe = new Float64Array(txRe);
  const fIm = new Float64Array(txIm);
  fftInPlace(fRe, fIm, false);

  // Dispersion phase scales quadratically with modulation bandwidth (D * L * (BW / 40 GHz)^2)
  const cdStrength =
    (params.dispersionPsPerNmKm / 17) *
    (params.fiberLengthKm / 80) *
    Math.pow(modulationBwGhz / 40, 2) *
    2.4;

  const dispFRe = new Float64Array(n);
  const dispFIm = new Float64Array(n);
  const eqFRe = new Float64Array(n);
  const eqFIm = new Float64Array(n);

  for (let k = 0; k < n; k++) {
    const signedK = k < n / 2 ? k : k - n;
    const wNorm = signedK / 24;
    const cdPhase = cdStrength * wNorm * wNorm * Math.PI * 0.85;
    const c = Math.cos(cdPhase);
    const s = Math.sin(cdPhase);

    dispFRe[k] = fRe[k] * c - fIm[k] * s;
    dispFIm[k] = fRe[k] * s + fIm[k] * c;

    if (params.cdCompensationEnabled) {
      // Exact inverse optical dispersion equalization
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

  // Sample complex optical envelope trajectory (with phase tracking removed for FM reference comparison)
  const rxConstellation: Array<{ i: number; q: number }> = [];
  const rawDispersedConstellation: Array<{ i: number; q: number }> = [];
  let errPow = 0;
  let refPow = 0;

  for (let s = 0; s < n; s += 4) {
    rxConstellation.push({ i: rxRe[s], q: rxIm[s] });
    rawDispersedConstellation.push({ i: rawDispRe[s], q: rawDispIm[s] });
    errPow += (rxRe[s] - txRe[s]) ** 2 + (rxIm[s] - txIm[s]) ** 2;
    refPow += txRe[s] ** 2 + txIm[s] ** 2;
  }
  const evmPct = Math.sqrt(errPow / Math.max(1e-9, refPow)) * 100;

  // Analog Demodulation (Envelope Detector for AM, Frequency Discriminator for FM)
  const recovered = new Float64Array(n);
  if (params.modulation === 'analog-am') {
    let meanEnv = 0;
    for (let i = 0; i < n; i++) {
      recovered[i] = Math.hypot(rxRe[i], rxIm[i]);
      meanEnv += recovered[i];
    }
    meanEnv /= n;
    for (let i = 0; i < n; i++) recovered[i] -= meanEnv;
  } else {
    let prevAngle = Math.atan2(rxIm[0], rxRe[0]);
    for (let i = 1; i < n; i++) {
      const ang = Math.atan2(rxIm[i], rxRe[i]);
      let d = ang - prevAngle;
      if (d > Math.PI) d -= 2 * Math.PI;
      if (d < -Math.PI) d += 2 * Math.PI;
      recovered[i] = d;
      prevAngle = ang;
    }
    recovered[0] = recovered[1];
  }

  // Compute Output SNR against reference analog message m(t)
  let msgPow = 0;
  let dot = 0;
  for (let i = 16; i < n - 16; i++) {
    msgPow += msg[i] ** 2;
    dot += recovered[i] * msg[i];
  }
  const gain = dot / Math.max(1e-9, msgPow);
  let sigErr = 0;
  let sigRef = 0;
  for (let i = 16; i < n - 16; i++) {
    const target = gain * msg[i];
    sigRef += target ** 2;
    sigErr += (recovered[i] - target) ** 2;
  }
  const outputSnrDb = Math.max(
    -5,
    Math.min(48, 10 * Math.log10(Math.max(1e-9, sigRef) / Math.max(1e-9, sigErr)))
  );

  // Optical Spectrum Comparison (FFT of noisy Rx vs clean Tx)
  const rxSpecRe = new Float64Array(rxRe);
  const rxSpecIm = new Float64Array(rxIm);
  fftInPlace(rxSpecRe, rxSpecIm, false);

  const spectrumComparison: OpticalSimulationOutput['spectrumComparison'] = [];
  const halfSpan = modulationBwGhz * 1.4;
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
    modulationBwGhz,
    evmPct,
    outputSnrDb,
    nonlinearPenaltyWarning,
    txWavePreview,
    rxConstellation,
    rawDispersedConstellation,
    spectrumComparison,
    pulseBroadeningTrace,
  };
}
