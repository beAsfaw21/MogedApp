import type { SdrExperimentParams } from '../../types/experiments';
import { fftInPlace } from '../fourier';
import { computeAnalyticAndComplexEnvelope } from '../hilbert';
import { createSeededRng } from '../signals';

export interface SdrSimulationOutput {
  imageRejectionRatioDb: number;
  outputSnrDb: number;
  lpfCutoffHz: number;
  ifSpanHz: number;
  carrierOffsetHz: number;
  fftBinResolutionHz: number;
  toneFreqHz: number;
  iqSamples: Array<{ tMs: number; i: number; q: number; recovered: number; original: number }>;
  iqConstellation: Array<{ i: number; q: number }>;
  spectrumDb: Array<{ freqHz: number; ddcDb: number }>;
  filterResponseDb: Array<{ freqHz: number; magDb: number }>;
}

export function runSdrPlatformSimulation(
  params: SdrExperimentParams
): SdrSimulationOutput {
  const fs = params.sampleRateKsps;
  const n = 512;
  const dt = 1 / fs;
  const toneFreqHz = Math.max(80, Math.min(800, params.toneFreqHz ?? 240));
  const fftBinResolutionHz = fs / n;
  const fcOffset = Math.round(fs * 0.16); // IF offset before complex I/Q down-conversion
  const rng = createSeededRng(409);

  // 1. Generate Continuous-Wave Reference Baseband + Modulated RF/IF Signal
  const baseband = new Float64Array(n);
  const rfReal = new Float64Array(n);

  for (let i = 0; i < n; i++) {
    baseband[i] = Math.cos(2 * Math.PI * toneFreqHz * (i * dt));
  }
  const hilb = computeAnalyticAndComplexEnvelope(Array.from(baseband), fs, fcOffset).hilbert;

  for (let i = 0; i < n; i++) {
    const t = i * dt;
    const wcT = 2 * Math.PI * fcOffset * t;
    if (params.modulation === 'am') {
      rfReal[i] = (1 + 0.75 * baseband[i]) * Math.cos(wcT) * 0.55;
    } else if (params.modulation === 'dsb-sc') {
      rfReal[i] = baseband[i] * Math.cos(wcT);
    } else if (params.modulation === 'ssb-usb') {
      rfReal[i] = baseband[i] * Math.cos(wcT) - hilb[i] * Math.sin(wcT);
    } else {
      // Analog FM
      const phase = 2.4 * Math.sin(2 * Math.PI * toneFreqHz * t);
      rfReal[i] = Math.cos(wcT + phase);
    }
  }

  // 2. Channel AWGN on IF Front-End Signal
  let sigPow = 0;
  for (let i = 0; i < n; i++) sigPow += rfReal[i] ** 2;
  sigPow /= n;
  const snrLin = Math.pow(10, params.snrDb / 10);
  const noiseStd = Math.sqrt(sigPow / Math.max(1e-6, snrLin));

  const noisyRf = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const u1 = Math.max(1e-9, rng());
    const u2 = rng();
    const g = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    noisyRf[i] = rfReal[i] + g * noiseStd;
  }

  // 3. Quadrature Down-Conversion (DDC) + Optional Hilbert Analytic Conversion + Analog I/Q Imbalance
  const iMix = new Float64Array(n);
  const qMix = new Float64Array(n);
  const gainErr = params.iqGainImbalancePct / 100;
  const phiErrRad = (params.iqPhaseImbalanceDeg * Math.PI) / 180;
  const rfHilb = params.hilbertEnabled
    ? computeAnalyticAndComplexEnvelope(Array.from(noisyRf), fs, fcOffset).hilbert
    : null;

  for (let i = 0; i < n; i++) {
    const t = i * dt;
    const wcT = 2 * Math.PI * fcOffset * t;
    let rawI: number;
    let rawQ: number;
    if (rfHilb) {
      // Analytic complex down-conversion z(t) * exp(-j wc t)
      rawI = noisyRf[i] * Math.cos(wcT) + rfHilb[i] * Math.sin(wcT);
      rawQ = rfHilb[i] * Math.cos(wcT) - noisyRf[i] * Math.sin(wcT);
    } else {
      rawI = 2 * noisyRf[i] * Math.cos(wcT);
      rawQ = -2 * noisyRf[i] * Math.sin(wcT);
    }
    iMix[i] = rawI * (1 + gainErr);
    qMix[i] = rawQ * Math.cos(phiErrRad) + rawI * Math.sin(phiErrRad);
  }

  // Exact Image Rejection Ratio (IRR)
  const eps = gainErr / 2;
  const numIrr = 1 + (1 + gainErr) ** 2 - 2 * (1 + gainErr) * Math.cos(phiErrRad);
  const denIrr = 1 + (1 + gainErr) ** 2 + 2 * (1 + gainErr) * Math.cos(phiErrRad);
  const imageRejectionRatioDb =
    gainErr === 0 && params.iqPhaseImbalanceDeg === 0
      ? 65.0
      : Math.max(3, 10 * Math.log10(Math.max(1e-7, denIrr) / Math.max(1e-7, numIrr + eps * 1e-4)));

  // 4. 33-Tap Hann-Windowed Sinc LTI Low-Pass Filter |H(f)|
  const lpfCutoffHz = params.lpfCutoffRatio * fs;
  const numTaps = 33;
  const halfTap = (numTaps - 1) / 2;
  const fcNorm = lpfCutoffHz / fs;
  const taps = new Float64Array(numTaps);
  let tapSum = 0;
  for (let k = 0; k < numTaps; k++) {
    const m = k - halfTap;
    const sinc = m === 0 ? 2 * fcNorm : Math.sin(2 * Math.PI * fcNorm * m) / (Math.PI * m);
    const win = 0.5 - 0.5 * Math.cos((2 * Math.PI * k) / (numTaps - 1));
    taps[k] = sinc * win;
    tapSum += taps[k];
  }
  for (let k = 0; k < numTaps; k++) taps[k] /= tapSum;

  const iFilt = new Float64Array(n);
  const qFilt = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let accI = 0;
    let accQ = 0;
    for (let k = 0; k < numTaps; k++) {
      const idx = i - k + halfTap;
      if (idx >= 0 && idx < n) {
        accI += iMix[idx] * taps[k];
        accQ += qMix[idx] * taps[k];
      }
    }
    iFilt[i] = accI;
    qFilt[i] = accQ;
  }

  // LTI Filter Magnitude Response |H(f)|
  const hPadRe = new Float64Array(n);
  const hPadIm = new Float64Array(n);
  for (let k = 0; k < numTaps; k++) hPadRe[k] = taps[k];
  fftInPlace(hPadRe, hPadIm, false);
  const filterResponseDb: SdrSimulationOutput['filterResponseDb'] = [];
  for (let k = 0; k < n / 2; k += 2) {
    const mag = Math.max(1e-4, Math.hypot(hPadRe[k], hPadIm[k]));
    filterResponseDb.push({
      freqHz: (k * fs) / n,
      magDb: Math.max(-60, 20 * Math.log10(mag)),
    });
  }

  // Complex Baseband Spectrum (two-sided showing image spurs at -f when I/Q imbalanced)
  const specRe = new Float64Array(iMix);
  const specIm = new Float64Array(qMix);
  fftInPlace(specRe, specIm, false);
  const spectrumDb: SdrSimulationOutput['spectrumDb'] = [];
  for (let k = -n / 2; k < n / 2; k += 4) {
    const idx = (k + n) % n;
    const mag = Math.max(1e-5, Math.hypot(specRe[idx], specIm[idx]) / (n / 2));
    spectrumDb.push({
      freqHz: (k * fs) / n,
      ddcDb: Math.max(-70, 20 * Math.log10(mag)),
    });
  }

  // 5. Demodulate Baseband from Filtered I/Q
  const recovered = new Float64Array(n);
  if (params.modulation === 'am') {
    let meanEnv = 0;
    for (let i = 0; i < n; i++) {
      recovered[i] = Math.hypot(iFilt[i], qFilt[i]);
      meanEnv += recovered[i];
    }
    meanEnv /= n;
    for (let i = 0; i < n; i++) recovered[i] -= meanEnv;
  } else if (params.modulation === 'fm') {
    let prevAngle = Math.atan2(qFilt[0], iFilt[0]);
    for (let i = 1; i < n; i++) {
      const ang = Math.atan2(qFilt[i], iFilt[i]);
      let d = ang - prevAngle;
      if (d > Math.PI) d -= 2 * Math.PI;
      if (d < -Math.PI) d += 2 * Math.PI;
      recovered[i] = d * 2.5;
      prevAngle = ang;
    }
  } else {
    for (let i = 0; i < n; i++) recovered[i] = iFilt[i];
  }

  // Compute Output SNR against reference baseband
  let refPow = 0;
  let dot = 0;
  for (let i = 24; i < n - 24; i++) {
    refPow += baseband[i] ** 2;
    dot += recovered[i] * baseband[i];
  }
  const scale = dot / Math.max(1e-9, refPow);
  let errPow = 0;
  let scaledRefPow = 0;
  for (let i = 24; i < n - 24; i++) {
    const rHat = scale * baseband[i];
    scaledRefPow += rHat ** 2;
    errPow += (recovered[i] - rHat) ** 2;
  }
  const outputSnrDb = Math.max(
    -5,
    Math.min(45, 10 * Math.log10(Math.max(1e-9, scaledRefPow) / Math.max(1e-9, errPow)))
  );

  const iqSamples: SdrSimulationOutput['iqSamples'] = [];
  for (let i = 0; i < 160; i++) {
    iqSamples.push({
      tMs: (i * dt) * 1000,
      i: iFilt[i],
      q: qFilt[i],
      recovered: recovered[i],
      original: baseband[i],
    });
  }

  const iqConstellation: Array<{ i: number; q: number }> = [];
  for (let i = 24; i < n - 24; i += 4) {
    iqConstellation.push({ i: iFilt[i], q: qFilt[i] });
  }

  return {
    imageRejectionRatioDb,
    outputSnrDb,
    lpfCutoffHz,
    ifSpanHz: fs,
    carrierOffsetHz: fcOffset,
    fftBinResolutionHz,
    toneFreqHz,
    iqSamples,
    iqConstellation,
    spectrumDb,
    filterResponseDb,
  };
}
