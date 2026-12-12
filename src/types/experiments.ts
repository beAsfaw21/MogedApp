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
  txPowerDbw: number; // 0 to 32 dBW
  slantRangeKm: number; // 500 to 36000 km
  rxAntennaGainDbi: number; // 16 to 58 dBi
  noiseTempK: number; // 20 to 290 K
  channelBandwidthKhz: number; // 20 to 500 kHz
  fmBeta: number;
  messageFreqHz: number;
  dataRateKbps?: number; // 8 to 2048 kbps for digital Eb/N0 telemetry budgets
  radialVelocityKms?: number; // -8 to +8 km/s line-of-sight velocity for Doppler calculation
}

export interface RadarExperimentParams {
  pulseWidthUs: number; // 1 to 25 us
  chirpBandwidthMhz: number; // 1 to 50 MHz (0 = unmodulated pulse)
  pulseCompressionEnabled: boolean;
  prfKhz: number; // 2 to 20 kHz
  carrierFreqGhz: number; // 1 to 12 GHz
  targetRangeKm: number; // 2 to 45 km (can exceed R_unamb at high PRF)
  targetVelocityMps: number; // -300 to +300 m/s
  snrDb: number; // -12 to 25 dB
  arrayElementCount?: 8 | 16 | 32; // ULA elements for phased-array electronic steering
  elementSpacingLambda?: number; // d / lambda (0.5 standard, >0.5 demonstrates grating lobes)
  steeringAngleDeg?: number; // -60 to +60 deg electronic steering angle
  clutterEnabled?: boolean; // Stationary 0 m/s clutter return for MTI/Doppler separation
}

export interface OpticalExperimentParams {
  wavelengthNm: 1550 | 1310;
  fiberLengthKm: number; // 10 to 160 km
  attenuationDbPerKm: number; // 0.16 to 0.45 dB/km
  symbolRateGbaud: number; // 32 to 128 GBaud
  dispersionPsPerNmKm: number; // 0 to 20 ps/(nm*km)
  modulation: 'qpsk' | '16qam';
  edfaNoiseFigureDb: number; // 3.5 to 8.5 dB
  cdCompensationEnabled: boolean;
  laserLinewidthKhz: number; // 0 to 500 kHz
  launchPowerDbm?: number; // -6 to +8 dBm per-channel optical launch power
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
  userDistanceM?: number; // 25 to 600 m UE range for FSPL calculation
  channelCondition?: 'los' | 'nlos-blocked' | 'rain-fade'; // Propagation impairment mode
}

export interface BroadcastExperimentParams {
  mode: 'am' | 'fm';
  amService?: 'mw-broadcast' | 'vhf-aviation'; // Separates MW AM Broadcast (540-1700 kHz) from Aviation VHF AM (118-137 MHz)
  amStationKhz: number; // 540 to 1700 kHz (or 118000-137000 kHz in VHF aviation)
  fmStationMhz: number; // 88.1 to 107.9 MHz
  amModulationIndex: number; // 0.2 to 1.4
  fmDeviationKhz: number; // 15 to 75 kHz
  messageFreqHz: number; // 24 to 96 Hz (scaled DSP audio tone)
  channelBandwidthKhz: number; // 10 kHz (MW AM), 8.33/25 kHz (Aviation AM), or 200 kHz (FM)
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
  toneFreqHz?: number; // 120 to 6000 Hz baseband test tone (exceeding fs/2 demonstrates aliasing)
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
