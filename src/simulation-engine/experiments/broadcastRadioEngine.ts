import type { BroadcastExperimentParams } from '../../types/experiments';
import type { SimulationResult } from '../../types/simulation';
import { createDefaultSimulationConfig, runSimulation } from '../engine';

export interface BroadcastSimulationOutput {
  activeResult: SimulationResult;
  comparisonCounterpart: {
    mode: 'am' | 'fm';
    postDetectionSnrDb: number;
    outputSinadDb: number;
    occupiedBandwidthKhz: number;
    modulationEfficiencyPct: number;
  };
  amService: 'mw-broadcast' | 'vhf-aviation';
  stationLabel: string;
  occupiedBandwidthKhz: number;
  fmBetaMapped: number;
  aviationSafetyNote: string;
}

export function runBroadcastRadioSimulation(
  params: BroadcastExperimentParams
): BroadcastSimulationOutput {
  const amService = params.amService ?? 'mw-broadcast';

  const buildConfig = (mode: 'am' | 'fm') => {
    const cfg = createDefaultSimulationConfig();
    cfg.source.waveform = 'sine';
    cfg.source.frequencyHz = params.messageFreqHz;
    cfg.txRx.carrierFrequencyHz = mode === 'am' ? 640 : 704;
    cfg.txRx.modulation = mode;
    cfg.txRx.demodulation = mode === 'am' ? 'envelope' : 'quadrature-fm';
    cfg.txRx.amModulationIndex = params.amModulationIndex;
    const fmBeta = Math.max(0.8, Math.min(5.0, params.fmDeviationKhz / 15));
    cfg.txRx.fmBeta = fmBeta;
    cfg.channel.awgnEnabled = true;
    cfg.channel.snrDb = params.snrDb;
    cfg.channel.multipathEnabled = params.multipathEnabled;
    return { cfg, fmBeta };
  };

  const active = buildConfig(params.mode);
  const counterpartMode: 'am' | 'fm' = params.mode === 'am' ? 'fm' : 'am';
  const counterpart = buildConfig(counterpartMode);

  const activeResult = runSimulation(active.cfg);
  const counterpartResult = runSimulation(counterpart.cfg);

  const amBwKhz =
    amService === 'vhf-aviation'
      ? Math.min(params.channelBandwidthKhz, 8.33)
      : Math.min(params.channelBandwidthKhz, 10);

  const activeOccupiedKhz =
    params.mode === 'am' ? amBwKhz : 2 * (params.fmDeviationKhz + 15);
  const counterpartOccupiedKhz =
    counterpartMode === 'am' ? amBwKhz : 2 * (params.fmDeviationKhz + 15);

  const aviationMhz =
    params.amStationKhz >= 100000
      ? params.amStationKhz / 1000
      : 118.0 + ((params.amStationKhz - 540) / 1160) * 18.975;

  const stationLabel =
    params.mode === 'am'
      ? amService === 'vhf-aviation'
        ? `${aviationMhz.toFixed(2)} MHz Aviation VHF AM`
        : `${params.amStationKhz} kHz MW AM Broadcast`
      : `${params.fmStationMhz.toFixed(1)} MHz VHF FM Broadcast`;

  return {
    activeResult,
    comparisonCounterpart: {
      mode: counterpartMode,
      postDetectionSnrDb: counterpartResult.measurements.postDetectionSnrDb,
      outputSinadDb: counterpartResult.measurements.outputSinadDb,
      occupiedBandwidthKhz: counterpartOccupiedKhz,
      modulationEfficiencyPct: counterpartResult.measurements.modulationEfficiencyPct,
    },
    amService,
    stationLabel,
    occupiedBandwidthKhz: activeOccupiedKhz,
    fmBetaMapped: active.fmBeta,
    aviationSafetyNote:
      amService === 'vhf-aviation'
        ? 'Aviation VHF (118–137 MHz, 8.33/25 kHz DSB-AM) intentionally uses AM instead of FM because linear superposition allows pilots to hear two overlapping transmissions (no FM capture effect hiding an emergency call).'
        : 'Medium-wave AM broadcast (540–1700 kHz, 10 kHz channels) prioritizes spectrum density and simple receivers, whereas 88–108 MHz FM trades 200 kHz channel width for wideband SNR gain.',
  };
}
