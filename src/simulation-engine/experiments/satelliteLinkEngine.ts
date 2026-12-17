import type { SatelliteExperimentParams } from '../../types/experiments';
import type { SimulationResult } from '../../types/simulation';
import { createDefaultSimulationConfig, runSimulation } from '../engine';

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
  propagationDelayMs: number;
  dopplerShiftKhz: number;
  preDetectionSnrDb: number;
  postDetectionSnrDb: number;
  fmProcessingGainDb: number;
  linkMarginDb: number;
  occupiedBandwidthKhz: number;
  waveformPreview: Array<{ t: number; tx: number; rx: number; recovered: number }>;
  spectrumPreview: Array<{ freqHz: number; txDb: number; rxDb: number }>;
  iqConstellation: Array<{ i: number; q: number }>;
  analogResult: SimulationResult;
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
  const noisePowerW = BOLTZMANN_K * params.noiseTempK * bwHz;
  const noisePowerDbw = 10 * Math.log10(noisePowerW);
  const noiseSpectralDensityDbwHz = 10 * Math.log10(BOLTZMANN_K * params.noiseTempK);
  const cn0DbHz = receivedPowerDbw - noiseSpectralDensityDbwHz;
  const propagationDelayMs = (distM / SPEED_OF_LIGHT) * 1000;
  const radialVelMps = (params.radialVelocityKms ?? 3.2) * 1000;
  const dopplerShiftKhz = ((radialVelMps / SPEED_OF_LIGHT) * freqHz) / 1000;
  const preDetectionSnrDb = receivedPowerDbw - noisePowerDbw;

  // Map link-budget SNR cleanly into waveform engine (-4 to 35 dB numeric window)
  const clampedSnr = Math.max(-4, Math.min(35, preDetectionSnrDb));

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

  const fmProcessingGainDb =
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
    propagationDelayMs,
    dopplerShiftKhz,
    preDetectionSnrDb,
    postDetectionSnrDb: preDetectionSnrDb + fmProcessingGainDb,
    fmProcessingGainDb,
    linkMarginDb: preDetectionSnrDb - 10.0,
    occupiedBandwidthKhz,
    waveformPreview,
    spectrumPreview,
    iqConstellation: analogResult.iqTrajectory.slice(0, 220),
    analogResult,
  };
}
