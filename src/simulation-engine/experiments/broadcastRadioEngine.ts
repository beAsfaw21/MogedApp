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
  stationLabel: string;
  occupiedBandwidthKhz: number;
  fmBetaMapped: number;
}

export function runBroadcastRadioSimulation(
  params: BroadcastExperimentParams
): BroadcastSimulationOutput {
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

  const activeOccupiedKhz =
    params.mode === 'am'
      ? Math.min(params.channelBandwidthKhz, 10)
      : 2 * (params.fmDeviationKhz + 15);
  const counterpartOccupiedKhz =
    counterpartMode === 'am' ? 10 : 2 * (params.fmDeviationKhz + 15);

  return {
    activeResult,
    comparisonCounterpart: {
      mode: counterpartMode,
      postDetectionSnrDb: counterpartResult.measurements.postDetectionSnrDb,
      outputSinadDb: counterpartResult.measurements.outputSinadDb,
      occupiedBandwidthKhz: counterpartOccupiedKhz,
      modulationEfficiencyPct: counterpartResult.measurements.modulationEfficiencyPct,
    },
    stationLabel:
      params.mode === 'am'
        ? `${params.amStationKhz} kHz AM Band`
        : `${params.fmStationMhz.toFixed(1)} MHz FM Band`,
    occupiedBandwidthKhz: activeOccupiedKhz,
    fmBetaMapped: active.fmBeta,
  };
}
