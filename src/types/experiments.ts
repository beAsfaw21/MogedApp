export type ApplicationExperimentId =
  | 'satellite-telemetry'
  | 'pulse-doppler-radar'
  | 'optical-fiber'
  | 'massive-mimo'
  | 'radio-broadcasting'
  | 'sdr';

export type ExperimentEngineType =
  | 'satellite-link'
  | 'radar-pulse-doppler'
  | 'optical-coherent'
  | 'wireless-ofdm-mimo'
  | 'broadcast-cw'
  | 'sdr-dsp';

export type SatelliteModulation = 'fm' | 'pm' | 'bpsk' | 'qpsk';
export type SatelliteBand = 's-band' | 'ka-band';

export interface SatelliteExperimentParams {
  band: SatelliteBand;
  carrierFreqGHz: number; // 2.2-2.3 GHz (S) or 26.5-32.0 GHz (Ka)
  modulation: SatelliteModulation;
  txPowerDbw: number; // 10 to 30 dBW
  slantRangeKm: number; // 500 to 36000 km
  rxAntennaGainDbi: number; // 20 to 55 dBi
  noiseTempK: number; // 20 to 290 K
  channelBandwidthKhz: number; // 20 to 500 kHz
  fmBeta: number;
  messageFreqHz: number;
}

export interface RadarExperimentParams {
  pulseWidthUs: number; // 1 to 25 us
  chirpBandwidthMhz: number; // 1 to 50 MHz (0 = unmodulated pulse)
  pulseCompressionEnabled: boolean;
  prfKhz: number; // 2 to 20 kHz
  carrierFreqGhz: number; // 1 to 12 GHz
  targetRangeKm: number; // 2 to 45 km
  targetVelocityMps: number; // -300 to +300 m/s
  snrDb: number; // -10 to 25 dB
}

export interface OpticalExperimentParams {
  wavelengthNm: 1550 | 1310;
  fiberLengthKm: number; // 10 to 160 km
  attenuationDbPerKm: number; // 0.16 to 0.45 dB/km
  symbolRateGbaud: number; // 32 to 128 GBaud
  dispersionPsPerNmKm: number; // 0 to 20 ps/(nm*km)
  modulation: 'qpsk' | '16qam';
  edfaNoiseFigureDb: number; // 3.5 to 8.0 dB
  cdCompensationEnabled: boolean;
  laserLinewidthKhz: number; // 0 to 500 kHz
}

export interface WirelessMimoExperimentParams {
  carrierBandGhz: 3.5 | 28;
  bandwidthMhz: 100 | 200 | 400;
  antennaCount: 4 | 8 | 16 | 32 | 64;
  steeringAngleDeg: number; // -60 to +60 deg
  userAngleDeg: number; // -60 to +60 deg
  modulation: 'qpsk' | '16qam' | '64qam';
  delaySpreadNs: number; // 20 to 400 ns
  channelSnrDb: number; // 2 to 30 dB
  ofdmEqualizationEnabled: boolean;
}

export interface BroadcastExperimentParams {
  mode: 'am' | 'fm';
  amStationKhz: number; // 540 to 1700 kHz
  fmStationMhz: number; // 88.1 to 107.9 MHz
  amModulationIndex: number; // 0.2 to 1.4
  fmDeviationKhz: number; // 15 to 75 kHz
  messageFreqHz: number; // 24 to 96 Hz (scaled DSP audio tone)
  channelBandwidthKhz: number; // 10 kHz (AM) or 200 kHz (FM)
  snrDb: number; // 4 to 32 dB
  multipathEnabled: boolean;
}

export interface SdrExperimentParams {
  tuningFreqMhz: number; // 70 to 6000 MHz
  sampleRateKsps: 4096 | 8192 | 16384;
  adcBits: 4 | 6 | 8 | 12 | 16;
  modulation: 'am' | 'dsb-sc' | 'ssb-usb' | 'fm' | 'qpsk';
  lpfCutoffRatio: number; // 0.1 to 0.45 of sampleRate
  iqGainImbalancePct: number; // 0 to 25 %
  iqPhaseImbalanceDeg: number; // 0 to 25 deg
  snrDb: number; // 6 to 34 dB
  hilbertEnabled: boolean;
}

export type ExperimentParamsById = {
  'satellite-telemetry': SatelliteExperimentParams;
  'pulse-doppler-radar': RadarExperimentParams;
  'optical-fiber': OpticalExperimentParams;
  'massive-mimo': WirelessMimoExperimentParams;
  'radio-broadcasting': BroadcastExperimentParams;
  sdr: SdrExperimentParams;
};

export interface ApplicationExperimentDefinition<
  TId extends ApplicationExperimentId = ApplicationExperimentId,
> {
  experimentId: TId;
  applicationId: string;
  applicationTitle: string;
  domain: string;
  experimentTitle: string;
  shortSubtitle: string;
  engineType: ExperimentEngineType;
  simulationModelName: string;
  beginnerOverview: string;
  recommendedConditions: string;
  guidedSteps: string[];
  assumptions: string[];
  relatedChapterIds: string[];
  defaultParams: ExperimentParamsById[TId];
}
