import type { SatelliteExperimentParams } from '../../types/experiments';
import type { SimulationResult } from '../../types/simulation';
import { createDefaultSimulationConfig, runSimulation } from '../engine';
import { fftInPlace } from '../fourier';
import { createSeededRng } from '../signals';

const SPEED_OF_LIGHT = 299_792_458;
const BOLTZMANN_K = 1.380649e-23;

export interface SatelliteLinkSimulationOutput {
  fsplDb: number;
  atmosphericLossDb: number;
  txAntennaGainDbi: number;
  eirpDbw: number;
  receivedPowerDbw: number;
  noisePowerDbw: number;
  noiseSpectralDensityDbwHz: number;
  cn0DbHz: number;
  ebNoDb: number;
  dataRateKbps: number;
  propagationDelayMs: number;
  dopplerShiftKhz: number;
  preDetectionSnrDb: number;
  postDetectionSnrDb: number;
  linkMarginDb: number;
  occupiedBandwidthKhz: number;
  digitalBer: number | null;
  waveformPreview: Array<{ t: number; tx: number; rx: number; recovered: number }>;
  spectrumPreview: Array<{ freqHz: number; txDb: number; rxDb: number }>;
  iqConstellation: Array<{ i: number; q: number }>;
  analogResult: SimulationResult | null;
}

export function runSatelliteLinkSimulation(
  params: SatelliteExperimentParams
): SatelliteLinkSimulationOutput {
  const freqHz = params.carrierFreqGHz * 1e9;
  const distM = params.slantRangeKm * 1000;
  const fsplDb = 20 * Math.log10((4 * Math.PI * distM * freqHz) / SPEED_OF_LIGHT);

  const atmosphericLossDb = params.band === 'ka-band' ? 2.5 : 0.5;
  const txAntennaGainDbi = 10.0; // Spacecraft medium-gain telemetry antenna assumption
  const eirpDbw = params.txPowerDbw + txAntennaGainDbi;
  const receivedPowerDbw =
    eirpDbw - fsplDb - atmosphericLossDb + params.rxAntennaGainDbi;

  const bwHz = Math.max(1000, params.channelBandwidthKhz * 1000);
  const dataRateKbps = Math.max(1, params.dataRateKbps ?? 64);
  const dataRateBps = dataRateKbps * 1000;
  const noisePowerW = BOLTZMANN_K * params.noiseTempK * bwHz;
  const noisePowerDbw = 10 * Math.log10(noisePowerW);
  const noiseSpectralDensityDbwHz = 10 * Math.log10(BOLTZMANN_K * params.noiseTempK);
  const cn0DbHz = receivedPowerDbw - noiseSpectralDensityDbwHz;
  const ebNoDb = cn0DbHz - 10 * Math.log10(dataRateBps);
  const propagationDelayMs = (distM / SPEED_OF_LIGHT) * 1000;
  const radialVelMps = (params.radialVelocityKms ?? 3.2) * 1000;
  const dopplerShiftKhz = ((radialVelMps / SPEED_OF_LIGHT) * freqHz) / 1000;
  const preDetectionSnrDb = receivedPowerDbw - noisePowerDbw;

  // Map link-budget SNR cleanly into waveform engine (-4 to 35 dB numeric window)
  const clampedSnr = Math.max(-4, Math.min(35, preDetectionSnrDb));

  if (params.modulation === 'fm' || params.modulation === 'pm') {
    const simCfg = createDefaultSimulationConfig();
    simCfg.source.waveform = 'sine';
    simCfg.source.frequencyHz = params.messageFreqHz;
    simCfg.txRx.carrierFrequencyHz = 640;
    simCfg.txRx.modulation = params.modulation;
    simCfg.txRx.demodulation =
      params.modulation === 'fm' ? 'quadrature-fm' : 'phase-pm';
    simCfg.txRx.fmBeta = params.fmBeta;
    simCfg.txRx.pmDeviationRad = Math.min(3.5, Math.max(0.5, params.fmBeta * 0.75));
    simCfg.channel.awgnEnabled = true;
    simCfg.channel.snrDb = clampedSnr;
    simCfg.channel.attenuationDb = 4;

    const analogResult = runSimulation(simCfg);
    const occupiedBandwidthKhz =
      (params.modulation === 'fm'
        ? 2 * (params.fmBeta + 1)
        : 2 * (simCfg.txRx.pmDeviationRad + 1)) *
      (params.channelBandwidthKhz / 8);

    const waveformPreview = analogResult.samples.slice(0, 260).map((s) => ({
      t: s.t,
      tx: s.transmitted,
      rx: s.received,
      recovered: s.demodulated,
    }));

    const spectrumPreview = analogResult.spectrum
      .filter((b) => b.freqHz <= 1600)
      .map((b) => ({
        freqHz: b.freqHz,
        txDb: b.txMagDb,
        rxDb: b.rxMagDb,
      }));

    const processingGainDb =
      analogResult.measurements.postDetectionSnrDb -
      analogResult.measurements.preDetectionSnrDb;

    return {
      fsplDb,
      atmosphericLossDb,
      txAntennaGainDbi,
      eirpDbw,
      receivedPowerDbw,
      noisePowerDbw,
      noiseSpectralDensityDbwHz,
      cn0DbHz,
      ebNoDb,
      dataRateKbps,
      propagationDelayMs,
      dopplerShiftKhz,
      preDetectionSnrDb,
      postDetectionSnrDb: preDetectionSnrDb + processingGainDb,
      linkMarginDb: preDetectionSnrDb - 10.0,
      occupiedBandwidthKhz,
      digitalBer: null,
      waveformPreview,
      spectrumPreview,
      iqConstellation: analogResult.iqTrajectory.slice(0, 220),
      analogResult,
    };
  }

  // Digital BPSK / QPSK Satellite Telemetry Chain
  const rng = createSeededRng(73);
  const symCount = 128;
  const bitsPerSym = params.modulation === 'bpsk' ? 1 : 2;
  const snrLin = Math.pow(10, clampedSnr / 10);
  const noiseSigma = Math.sqrt(1 / (2 * snrLin));

  const iqConstellation: Array<{ i: number; q: number }> = [];
  let bitErrors = 0;
  const totalBits = symCount * bitsPerSym;

  const sps = 8;
  const nSamples = symCount * sps; // 1024
  const txBase = new Float64Array(nSamples);
  const rxBase = new Float64Array(nSamples);
  const recWave = new Float64Array(nSamples);

  for (let s = 0; s < symCount; s++) {
    const b0 = rng() > 0.5 ? 1 : 0;
    const b1 = rng() > 0.5 ? 1 : 0;
    const symI = b0 ? 1 : -1;
    const symQ = bitsPerSym === 2 ? (b1 ? 1 : -1) : 0;
    const norm = bitsPerSym === 2 ? 1 / Math.SQRT2 : 1;

    const u1 = Math.max(1e-9, rng());
    const u2 = rng();
    const g1 = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    const g2 = Math.sqrt(-2 * Math.log(u1)) * Math.sin(2 * Math.PI * u2);

    const rxI = symI * norm + g1 * noiseSigma;
    const rxQ = symQ * norm + g2 * noiseSigma;
    iqConstellation.push({ i: rxI, q: rxQ });

    const dec0 = rxI >= 0 ? 1 : 0;
    if (dec0 !== b0) bitErrors++;
    if (bitsPerSym === 2) {
      const dec1 = rxQ >= 0 ? 1 : 0;
      if (dec1 !== b1) bitErrors++;
    }

    for (let k = 0; k < sps; k++) {
      const idx = s * sps + k;
      const t = idx / 8192;
      const carrierCos = Math.cos(2 * Math.PI * 640 * t);
      const carrierSin = Math.sin(2 * Math.PI * 640 * t);
      const txVal = symI * norm * carrierCos - symQ * norm * carrierSin;
      txBase[idx] = txVal;
      rxBase[idx] = rxI * carrierCos - rxQ * carrierSin;
      recWave[idx] = dec0 ? 0.8 : -0.8;
    }
  }

  // Compute FFT spectrum for BPSK/QPSK passband waveform
  const reTx = new Float64Array(txBase);
  const imTx = new Float64Array(nSamples);
  const reRx = new Float64Array(rxBase);
  const imRx = new Float64Array(nSamples);
  fftInPlace(reTx, imTx, false);
  fftInPlace(reRx, imRx, false);

  const spectrumPreview: Array<{ freqHz: number; txDb: number; rxDb: number }> = [];
  for (let k = 0; k < nSamples / 2; k += 2) {
    const f = (k * 8192) / nSamples;
    if (f > 1600) break;
    const magTx = Math.max(1e-5, Math.hypot(reTx[k], imTx[k]) / (nSamples / 2));
    const magRx = Math.max(1e-5, Math.hypot(reRx[k], imRx[k]) / (nSamples / 2));
    spectrumPreview.push({
      freqHz: f,
      txDb: Math.max(-65, 20 * Math.log10(magTx)),
      rxDb: Math.max(-65, 20 * Math.log10(magRx)),
    });
  }

  const waveformPreview: Array<{ t: number; tx: number; rx: number; recovered: number }> = [];
  for (let i = 0; i < 240; i++) {
    waveformPreview.push({
      t: i / 8192,
      tx: txBase[i],
      rx: rxBase[i],
      recovered: recWave[i],
    });
  }

  const digitalBer = bitErrors / totalBits;
  const requiredEbNoDb = 9.6; // Uncoded BER ~ 1e-5 benchmark for BPSK & QPSK

  return {
    fsplDb,
    atmosphericLossDb,
    txAntennaGainDbi,
    eirpDbw,
    receivedPowerDbw,
    noisePowerDbw,
    noiseSpectralDensityDbwHz,
    cn0DbHz,
    ebNoDb,
    dataRateKbps,
    propagationDelayMs,
    dopplerShiftKhz,
    preDetectionSnrDb,
    postDetectionSnrDb: preDetectionSnrDb + (params.modulation === 'bpsk' ? 3.0 : 0),
    linkMarginDb: ebNoDb - requiredEbNoDb,
    occupiedBandwidthKhz: Math.max(dataRateKbps / bitsPerSym, params.channelBandwidthKhz / bitsPerSym),
    digitalBer,
    waveformPreview,
    spectrumPreview,
    iqConstellation,
    analogResult: null,
  };
}
