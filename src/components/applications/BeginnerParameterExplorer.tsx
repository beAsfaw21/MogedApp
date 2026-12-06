import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calculator,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
} from 'lucide-react';
import { APPLICATION_EXPERIMENT_REGISTRY } from '../../content/experiments/experimentRegistry';
import { runBroadcastRadioSimulation } from '../../simulation-engine/experiments/broadcastRadioEngine';
import { runOpticalFiberSimulation } from '../../simulation-engine/experiments/opticalFiberEngine';
import { runRadarPulseDopplerSimulation } from '../../simulation-engine/experiments/radarPulseDopplerEngine';
import { runSatelliteLinkSimulation } from '../../simulation-engine/experiments/satelliteLinkEngine';
import { runSdrPlatformSimulation } from '../../simulation-engine/experiments/sdrPlatformEngine';
import { runWirelessMimoSimulation } from '../../simulation-engine/experiments/wirelessMimoEngine';
import type { BeginnerParameterGuide } from '../../types/beginnerApplications';
import type { EngineeringApplication } from '../../types/curriculum';
import { MathFormula } from '../ui/MathFormula';
import { BeginnerConceptDiagram } from './BeginnerConceptDiagram';

interface BeginnerParameterExplorerProps {
  application: EngineeringApplication;
  parameterGuides: BeginnerParameterGuide[];
  parameterGuidesIntro: string;
  sandboxIntro: string;
  onSimulateApplication: (app: EngineeringApplication) => void;
}

export function BeginnerParameterExplorer({
  application,
  parameterGuides,
  parameterGuidesIntro,
  sandboxIntro,
  onSimulateApplication,
}: BeginnerParameterExplorerProps) {
  const [openParamId, setOpenParamId] = useState<string>(parameterGuides[0]?.id ?? '');

  // Satellite live sandbox state (initialized from actual registry defaults)
  const satDefaults = APPLICATION_EXPERIMENT_REGISTRY['satellite-telemetry'].defaultParams;
  const [satTxPowerDbw, setSatTxPowerDbw] = useState<number>(satDefaults.txPowerDbw);
  const [satRxGainDbi, setSatRxGainDbi] = useState<number>(satDefaults.rxAntennaGainDbi);
  const [satSlantRangeKm, setSatSlantRangeKm] = useState<number>(satDefaults.slantRangeKm);

  // Radar live sandbox state
  const radDefaults = APPLICATION_EXPERIMENT_REGISTRY['pulse-doppler-radar'].defaultParams;
  const [radPulseUs, setRadPulseUs] = useState<number>(radDefaults.pulseWidthUs);
  const [radBwMhz, setRadBwMhz] = useState<number>(radDefaults.chirpBandwidthMhz);
  const [radRangeKm, setRadRangeKm] = useState<number>(radDefaults.targetRangeKm);
  const [radVelMps, setRadVelMps] = useState<number>(radDefaults.targetVelocityMps);

  // Optical live sandbox state
  const optDefaults = APPLICATION_EXPERIMENT_REGISTRY['optical-fiber'].defaultParams;
  const [optWaveNm, setOptWaveNm] = useState<1550 | 1310>(optDefaults.wavelengthNm);
  const [optLengthKm, setOptLengthKm] = useState<number>(optDefaults.fiberLengthKm);
  const [optSymGbaud, setOptSymGbaud] = useState<number>(optDefaults.symbolRateGbaud);

  // Cellular live sandbox state
  const celDefaults = APPLICATION_EXPERIMENT_REGISTRY['massive-mimo'].defaultParams;
  const [celBandGhz, setCelBandGhz] = useState<3.5 | 28>(celDefaults.carrierBandGhz);
  const [celAntCount, setCelAntCount] = useState<4 | 8 | 16 | 32 | 64>(celDefaults.antennaCount);
  const [celDelayNs, setCelDelayNs] = useState<number>(celDefaults.delaySpreadNs);

  // Broadcast live sandbox state
  const brdDefaults = APPLICATION_EXPERIMENT_REGISTRY['radio-broadcasting'].defaultParams;
  const [brdMode, setBrdMode] = useState<'am' | 'fm'>(brdDefaults.mode);
  const [brdAmMu, setBrdAmMu] = useState<number>(brdDefaults.amModulationIndex);
  const [brdFmDevKhz, setBrdFmDevKhz] = useState<number>(brdDefaults.fmDeviationKhz);
  const [brdSnrDb, setBrdSnrDb] = useState<number>(brdDefaults.snrDb);

  // SDR live sandbox state
  const sdrDefaults = APPLICATION_EXPERIMENT_REGISTRY.sdr.defaultParams;
  const [sdrBits, setSdrBits] = useState<4 | 6 | 8 | 12 | 16>(sdrDefaults.adcBits);
  const [sdrLpfRatio, setSdrLpfRatio] = useState<number>(sdrDefaults.lpfCutoffRatio);
  const [sdrSnrDb, setSdrSnrDb] = useState<number>(sdrDefaults.snrDb);

  const satLive = useMemo(() => {
    if (application.id !== 'app-satellite-comms') return null;
    const output = runSatelliteLinkSimulation({
      ...satDefaults,
      txPowerDbw: satTxPowerDbw,
      rxAntennaGainDbi: satRxGainDbi,
      slantRangeKm: satSlantRangeKm,
    });
    const txWatts = Math.pow(10, satTxPowerDbw / 10);
    const rxLinear = Math.pow(10, satRxGainDbi / 10);
    return { output, txWatts, rxLinear };
  }, [application.id, satDefaults, satTxPowerDbw, satRxGainDbi, satSlantRangeKm]);

  const radLive = useMemo(() => {
    if (application.id !== 'app-radar-systems') return null;
    const output = runRadarPulseDopplerSimulation({
      ...radDefaults,
      pulseWidthUs: radPulseUs,
      chirpBandwidthMhz: radBwMhz,
      targetRangeKm: radRangeKm,
      targetVelocityMps: radVelMps,
    });
    const roundTripUs = ((2 * radRangeKm * 1000) / 299_792_458) * 1e6;
    return { output, roundTripUs };
  }, [application.id, radDefaults, radPulseUs, radBwMhz, radRangeKm, radVelMps]);

  const optLive = useMemo(() => {
    if (application.id !== 'app-optical-fiber') return null;
    const atten = optWaveNm === 1550 ? 0.2 : 0.35;
    const disp = optWaveNm === 1550 ? 17 : 1;
    const output = runOpticalFiberSimulation({
      ...optDefaults,
      wavelengthNm: optWaveNm,
      attenuationDbPerKm: atten,
      dispersionPsPerNmKm: disp,
      fiberLengthKm: optLengthKm,
      symbolRateGbaud: optSymGbaud,
    });
    return { output, atten };
  }, [application.id, optDefaults, optWaveNm, optLengthKm, optSymGbaud]);

  const celLive = useMemo(() => {
    if (application.id !== 'app-wireless-mimo') return null;
    const output = runWirelessMimoSimulation({
      ...celDefaults,
      carrierBandGhz: celBandGhz,
      antennaCount: celAntCount,
      delaySpreadNs: celDelayNs,
    });
    const fspl200m = 20 * Math.log10(0.2) + 20 * Math.log10(celBandGhz) + 92.45;
    return { output, fspl200m };
  }, [application.id, celDefaults, celBandGhz, celAntCount, celDelayNs]);

  const brdLive = useMemo(() => {
    if (application.id !== 'app-am-fm-broadcast') return null;
    const output = runBroadcastRadioSimulation({
      ...brdDefaults,
      mode: brdMode,
      amModulationIndex: brdAmMu,
      fmDeviationKhz: brdFmDevKhz,
      snrDb: brdSnrDb,
    });
    return { output };
  }, [application.id, brdDefaults, brdMode, brdAmMu, brdFmDevKhz, brdSnrDb]);

  const sdrLive = useMemo(() => {
    if (application.id !== 'app-sdr-transceiver') return null;
    const output = runSdrPlatformSimulation({
      ...sdrDefaults,
      adcBits: sdrBits,
      lpfCutoffRatio: sdrLpfRatio,
      snrDb: sdrSnrDb,
    });
    return { output, levels: Math.pow(2, sdrBits) };
  }, [application.id, sdrDefaults, sdrBits, sdrLpfRatio, sdrSnrDb]);

  return (
    <div className="mt-10 border-t border-slate-800/80 pt-8 space-y-8">
      {/* Subpanel A: Progressive Parameter & Equation Guide Cards */}
      <div>
        <div className="font-mono text-xs uppercase tracking-wider text-cyan-400">
          4B. Key Parameters, Units &amp; How Values Are Obtained
        </div>
        <h3 className="mt-1 font-display text-lg sm:text-xl font-bold text-white">
          Understand Every Term &amp; Calculation Before You Simulate
        </h3>
        <p className="mt-1.5 max-w-3xl text-sm sm:text-base leading-relaxed text-slate-300">
          {parameterGuidesIntro}
        </p>

        <div className="mt-4 space-y-3">
          {parameterGuides.map((param) => {
            const isOpen = openParamId === param.id;
            return (
              <div
                key={param.id}
                className={`rounded-xl border transition-colors ${
                  isOpen
                    ? 'border-cyan-500/50 bg-[#070b16]'
                    : 'border-slate-800 bg-[#070b16] hover:border-slate-700'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setOpenParamId(isOpen ? '' : param.id)}
                  aria-expanded={isOpen}
                  className="flex min-h-[52px] w-full flex-wrap items-center justify-between gap-3 px-4 py-3 text-left cursor-pointer"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <span className="font-display text-base font-semibold text-white">
                        {param.fullName}
                      </span>
                      {param.abbreviation && (
                        <span className="font-mono text-xs text-cyan-400">
                          ({param.abbreviation})
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-400">
                      Unit: {param.unit} · Source: {param.sourceType}
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-400 whitespace-nowrap shrink-0">
                    <span>{isOpen ? 'Hide Explanation' : 'Explain Term & Math'}</span>
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-4 w-4" aria-hidden="true" />
                    )}
                  </span>
                </button>

                {isOpen && (
                  <div className="border-t border-slate-800/80 px-4 py-5 sm:px-5 space-y-4">
                    <div className="grid gap-4 md:grid-cols-2">
                      <div>
                        <div className="font-mono text-[11px] uppercase tracking-wider text-cyan-400">
                          1. Simple Meaning
                        </div>
                        <p className="mt-1.5 text-sm leading-relaxed text-slate-200">
                          {param.simpleMeaning}
                        </p>
                      </div>
                      <div>
                        <div className="font-mono text-[11px] uppercase tracking-wider text-cyan-400">
                          2. Why It Matters
                        </div>
                        <p className="mt-1.5 text-sm leading-relaxed text-slate-200">
                          {param.whyItMatters}
                        </p>
                      </div>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2 border-t border-slate-800/80 pt-4">
                      <div>
                        <div className="font-mono text-[11px] uppercase tracking-wider text-cyan-400">
                          3. Measurement Unit
                        </div>
                        <p className="mt-1 font-mono text-sm text-white">{param.unit}</p>
                      </div>
                      <div>
                        <div className="font-mono text-[11px] uppercase tracking-wider text-cyan-400">
                          4. How This Value Is Obtained ({param.sourceType})
                        </div>
                        <p className="mt-1 text-sm leading-relaxed text-slate-200">
                          {param.howObtained}
                        </p>
                      </div>
                    </div>

                    {param.formulaLatex && (
                      <div className="rounded-lg border border-slate-800 bg-[#0b1120] p-4 space-y-3">
                        <div className="font-mono text-[11px] uppercase tracking-wider text-cyan-400">
                          5. Equation &amp; Every Variable Explained
                        </div>
                        <div className="overflow-x-auto py-1 text-cyan-200">
                          <MathFormula latex={param.formulaLatex} displayMode />
                        </div>
                        {param.formulaVariables && param.formulaVariables.length > 0 && (
                          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 border-t border-slate-800/80 pt-3">
                            {param.formulaVariables.map((v) => (
                              <div key={v.symbol} className="text-xs leading-relaxed">
                                <span className="font-mono font-semibold text-cyan-300">
                                  {v.symbol}
                                </span>{' '}
                                <span className="text-slate-300">— {v.meaning}</span>{' '}
                                <span className="font-mono text-slate-400">({v.unit})</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="rounded-lg border border-slate-800 bg-[#0b1120] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-[11px] uppercase tracking-wider text-emerald-400">
                          6. Step-by-Step Numerical Example
                        </span>
                        <span className="font-mono text-xs font-semibold text-emerald-300">
                          Result: {param.numericalExampleResult}
                        </span>
                      </div>
                      <ol className="mt-2 space-y-1.5 text-sm text-slate-200 list-decimal pl-4">
                        {param.numericalExampleSteps.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ol>
                    </div>

                    <div className="grid gap-4 md:grid-cols-3 border-t border-slate-800/80 pt-4 text-sm">
                      <div>
                        <div className="font-mono text-[11px] uppercase tracking-wider text-emerald-400">
                          When Increased ↑
                        </div>
                        <p className="mt-1 leading-relaxed text-slate-300">
                          {param.effectIfIncreased}
                        </p>
                      </div>
                      <div>
                        <div className="font-mono text-[11px] uppercase tracking-wider text-amber-300">
                          When Decreased ↓
                        </div>
                        <p className="mt-1 leading-relaxed text-slate-300">
                          {param.effectIfDecreased}
                        </p>
                      </div>
                      <div>
                        <div className="font-mono text-[11px] uppercase tracking-wider text-cyan-400">
                          In the Laboratory Simulation
                        </div>
                        <p className="mt-1 leading-relaxed text-slate-200">
                          {param.simulationEffect}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Subpanel B: Visual Concept Diagram + Interactive Real-Engine Sandbox */}
      <div className="rounded-xl border border-cyan-500/30 bg-[#070b16] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-cyan-400">
              <Calculator className="h-4 w-4" aria-hidden="true" />
              <span>Interactive Learning Example · Powered by the Live Lab Model</span>
            </div>
            <h4 className="mt-1 font-display text-lg font-bold text-white">
              Change a Parameter &amp; Watch the Engineering Calculation Update
            </h4>
            <p className="mt-1 text-sm text-slate-300">{sandboxIntro}</p>
          </div>
          <button
            type="button"
            onClick={() => onSimulateApplication(application)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-4 py-2 text-sm font-semibold text-cyan-300 hover:bg-cyan-500 hover:text-slate-950 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            <span>Open Full Lab Plots</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Visual Diagram */}
        <BeginnerConceptDiagram
          applicationId={application.id}
          slantRangeKm={satSlantRangeKm}
          targetRangeKm={radRangeKm}
          fiberLengthKm={optLengthKm}
          antennaCount={celAntCount}
          amModulationIndex={brdAmMu}
          adcBits={sdrBits}
        />

        {/* SATELLITE INTERACTIVE SANDBOX */}
        {satLive && (
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="lg:col-span-5 space-y-4 rounded-xl border border-slate-800 bg-[#0b1120] p-4">
              <div>
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-slate-200">
                    Spacecraft Transmit Power
                  </span>
                  <span className="font-mono text-cyan-300 tabular-nums">
                    {satTxPowerDbw} dBW ({satLive.txWatts.toFixed(2)} W)
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={20}
                  step={1}
                  value={satTxPowerDbw}
                  onChange={(e) => setSatTxPowerDbw(Number(e.target.value))}
                  aria-label="Spacecraft Transmit Power (dBW)"
                  className="mt-2 w-full accent-cyan-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-slate-200">
                    Ground Dish Gain (Rx)
                  </span>
                  <span className="font-mono text-cyan-300 tabular-nums">
                    {satRxGainDbi} dBi ({Math.round(satLive.rxLinear)}× focus)
                  </span>
                </div>
                <input
                  type="range"
                  min={12}
                  max={40}
                  step={1}
                  value={satRxGainDbi}
                  onChange={(e) => setSatRxGainDbi(Number(e.target.value))}
                  aria-label="Ground Dish Gain (dBi)"
                  className="mt-2 w-full accent-cyan-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-slate-200">
                    Slant Range (Orbit Distance)
                  </span>
                  <span className="font-mono text-cyan-300 tabular-nums">
                    {satSlantRangeKm.toLocaleString()} km
                  </span>
                </div>
                <input
                  type="range"
                  min={500}
                  max={36000}
                  step={100}
                  value={satSlantRangeKm}
                  onChange={(e) => setSatSlantRangeKm(Number(e.target.value))}
                  aria-label="Slant Range (km)"
                  className="mt-2 w-full accent-cyan-400 cursor-pointer"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[
                    { label: 'LEO Overhead (1,200 km)', v: 1200 },
                    { label: 'LEO Angled (2,400 km)', v: 2400 },
                    { label: 'GEO Orbit (35,786 km)', v: 35786 },
                  ].map((preset) => (
                    <button
                      key={preset.v}
                      type="button"
                      onClick={() => setSatSlantRangeKm(preset.v)}
                      className={`min-h-[32px] rounded border px-2 py-1 text-[11px] font-mono cursor-pointer ${
                        satSlantRangeKm === preset.v
                          ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                          : 'border-slate-700 bg-[#070b16] text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0b1120] p-4 space-y-3">
              <div className="font-mono text-xs uppercase tracking-wider text-cyan-400">
                Live Step-by-Step Link Budget Calculation (2.25 GHz S-Band)
              </div>
              <div className="space-y-2 text-xs sm:text-sm font-mono text-slate-200 tabular-nums">
                <div className="rounded bg-[#070b16] px-3 py-2">
                  1. FSPL = 20·log10({satSlantRangeKm.toLocaleString()}) + 20·log10(2.25) + 92.45 ={' '}
                  <span className="font-semibold text-amber-300">
                    {satLive.output.fsplDb.toFixed(1)} dB
                  </span>
                </div>
                <div className="rounded bg-[#070b16] px-3 py-2">
                  2. EIRP = {satTxPowerDbw} dBW + 10.0 dBi (craft dish) ={' '}
                  <span className="font-semibold text-cyan-300">
                    {satLive.output.eirpDbw.toFixed(1)} dBW
                  </span>
                </div>
                <div className="rounded bg-[#070b16] px-3 py-2">
                  3. Rx Power = {satLive.output.eirpDbw.toFixed(1)} − {satLive.output.fsplDb.toFixed(1)} − 0.5 (sky) + {satRxGainDbi} ={' '}
                  <span className="font-semibold text-cyan-300">
                    {satLive.output.receivedPowerDbw.toFixed(1)} dBW
                  </span>
                </div>
                <div className="rounded bg-[#070b16] px-3 py-2">
                  4. Pre-Det SNR = {satLive.output.receivedPowerDbw.toFixed(1)} − ({satLive.output.noisePowerDbw.toFixed(1)} noise) ={' '}
                  <span
                    className={`font-semibold ${
                      satLive.output.preDetectionSnrDb >= 10
                        ? 'text-emerald-300'
                        : 'text-rose-300'
                    }`}
                  >
                    {satLive.output.preDetectionSnrDb.toFixed(1)} dB
                  </span>{' '}
                  (FM Post-Det: {satLive.output.postDetectionSnrDb.toFixed(1)} dB)
                </div>
              </div>
              <p className="text-xs leading-relaxed text-slate-300">
                {satLive.output.linkMarginDb >= 5
                  ? `Strong link (+${satLive.output.linkMarginDb.toFixed(1)} dB margin): the ground dish cleanly pulls the satellite message above thermal noise.`
                  : satLive.output.linkMarginDb >= 0
                    ? `Tight link (+${satLive.output.linkMarginDb.toFixed(1)} dB margin): try boosting dish gain or spacecraft power for safety.`
                    : `Weak link (${satLive.output.linkMarginDb.toFixed(1)} dB margin): at ${satSlantRangeKm.toLocaleString()} km, increase Ground Dish Gain or Tx Power so SNR climbs back above +10 dB.`}
              </p>
            </div>
          </div>
        )}

        {/* RADAR INTERACTIVE SANDBOX */}
        {radLive && (
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="lg:col-span-5 space-y-3 rounded-xl border border-slate-800 bg-[#0b1120] p-4">
              <div>
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-slate-200">Target Range (km)</span>
                  <span className="font-mono text-cyan-300 tabular-nums">{radRangeKm} km</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={45}
                  step={1}
                  value={radRangeKm}
                  onChange={(e) => setRadRangeKm(Number(e.target.value))}
                  aria-label="Target Range (km)"
                  className="mt-1.5 w-full accent-cyan-400 cursor-pointer"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-slate-200">Pulse Duration τ (μs)</span>
                  <span className="font-mono text-cyan-300 tabular-nums">{radPulseUs} μs</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={20}
                  step={1}
                  value={radPulseUs}
                  onChange={(e) => setRadPulseUs(Number(e.target.value))}
                  aria-label="Pulse Duration (microseconds)"
                  className="mt-1.5 w-full accent-cyan-400 cursor-pointer"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-slate-200">Chirp Bandwidth B (MHz)</span>
                  <span className="font-mono text-cyan-300 tabular-nums">{radBwMhz} MHz</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={50}
                  step={5}
                  value={radBwMhz}
                  onChange={(e) => setRadBwMhz(Number(e.target.value))}
                  aria-label="Chirp Bandwidth (MHz)"
                  className="mt-1.5 w-full accent-cyan-400 cursor-pointer"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-slate-200">Target Speed v (m/s)</span>
                  <span className="font-mono text-cyan-300 tabular-nums">
                    {radVelMps > 0 ? `+${radVelMps}` : radVelMps} m/s
                  </span>
                </div>
                <input
                  type="range"
                  min={-250}
                  max={250}
                  step={10}
                  value={radVelMps}
                  onChange={(e) => setRadVelMps(Number(e.target.value))}
                  aria-label="Target Speed (m/s)"
                  className="mt-1.5 w-full accent-cyan-400 cursor-pointer"
                />
              </div>
            </div>

            <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0b1120] p-4 space-y-2 text-xs sm:text-sm font-mono text-slate-200 tabular-nums">
              <div className="text-cyan-400 uppercase tracking-wider text-xs">
                Live Radar Physics Calculation (5.6 GHz C-Band)
              </div>
              <div className="rounded bg-[#070b16] px-3 py-2">
                1. Echo Travel Time t = 2R / c = <span className="text-cyan-300 font-semibold">{radLive.roundTripUs.toFixed(1)} μs</span>
              </div>
              <div className="rounded bg-[#070b16] px-3 py-2">
                2. Uncompressed Res (c·τ/2) = <span className="text-amber-300 font-semibold">{Math.round(radLive.output.uncompressedRangeResM)} m</span> · Compressed (c/2B) = <span className="text-emerald-300 font-semibold">{radLive.output.effectiveRangeResM.toFixed(2)} m</span>
              </div>
              <div className="rounded bg-[#070b16] px-3 py-2">
                3. Doppler Shift (2·v·fc/c) = <span className="text-cyan-300 font-semibold">{radLive.output.dopplerShiftHz > 0 ? `+${Math.round(radLive.output.dopplerShiftHz)}` : Math.round(radLive.output.dopplerShiftHz)} Hz</span>
              </div>
              <div className="rounded bg-[#070b16] px-3 py-2">
                4. Max Unambiguous Range (3 kHz PRF) = <span className="text-slate-100 font-semibold">{radLive.output.unambiguousRangeKm.toFixed(1)} km</span>
              </div>
            </div>
          </div>
        )}

        {/* OPTICAL INTERACTIVE SANDBOX */}
        {optLive && (
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="lg:col-span-5 space-y-3 rounded-xl border border-slate-800 bg-[#0b1120] p-4">
              <div className="flex gap-2">
                {([1550, 1310] as const).map((wl) => (
                  <button
                    key={wl}
                    type="button"
                    onClick={() => setOptWaveNm(wl)}
                    className={`min-h-[38px] flex-1 rounded border px-3 py-1.5 text-xs font-mono cursor-pointer ${
                      optWaveNm === wl
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200 font-semibold'
                        : 'border-slate-700 bg-[#070b16] text-slate-300'
                    }`}
                  >
                    {wl} nm ({wl === 1550 ? '0.20' : '0.35'} dB/km)
                  </button>
                ))}
              </div>
              <div>
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-slate-200">Fiber Length (km)</span>
                  <span className="font-mono text-cyan-300 tabular-nums">{optLengthKm} km</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={150}
                  step={5}
                  value={optLengthKm}
                  onChange={(e) => setOptLengthKm(Number(e.target.value))}
                  aria-label="Fiber Length (km)"
                  className="mt-1.5 w-full accent-cyan-400 cursor-pointer"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-slate-200">Symbol Rate (GBaud)</span>
                  <span className="font-mono text-cyan-300 tabular-nums">{optSymGbaud} GBaud</span>
                </div>
                <input
                  type="range"
                  min={16}
                  max={96}
                  step={8}
                  value={optSymGbaud}
                  onChange={(e) => setOptSymGbaud(Number(e.target.value))}
                  aria-label="Symbol Rate (GBaud)"
                  className="mt-1.5 w-full accent-cyan-400 cursor-pointer"
                />
              </div>
            </div>

            <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0b1120] p-4 space-y-2 text-xs sm:text-sm font-mono text-slate-200 tabular-nums">
              <div className="text-cyan-400 uppercase tracking-wider text-xs">
                Live Optical Fiber Calculation
              </div>
              <div className="rounded bg-[#070b16] px-3 py-2">
                1. Total Fiber Loss = {optLive.atten.toFixed(2)} dB/km × {optLengthKm} km = <span className="text-amber-300 font-semibold">{optLive.output.totalAttenuationDb.toFixed(1)} dB</span>
              </div>
              <div className="rounded bg-[#070b16] px-3 py-2">
                2. Optical SNR (OSNR) = 0 − {optLive.output.totalAttenuationDb.toFixed(1)} + 58 − 5.0 = <span className="text-emerald-300 font-semibold">{optLive.output.osnrDb.toFixed(1)} dB</span>
              </div>
              <div className="rounded bg-[#070b16] px-3 py-2">
                3. Bit Rate: <span className="text-cyan-300 font-semibold">{optSymGbaud} Gbps</span> (1-bit OOK) vs <span className="text-cyan-300 font-semibold">{optLive.output.bitRateGbps} Gbps</span> (2-bit QPSK)
              </div>
              <div className="rounded bg-[#070b16] px-3 py-2">
                4. Accumulated Dispersion = <span className="text-slate-100 font-semibold">{optLive.output.chromaticDispersionPsPerNm} ps/nm</span>
              </div>
            </div>
          </div>
        )}

        {/* CELLULAR INTERACTIVE SANDBOX */}
        {celLive && (
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="lg:col-span-5 space-y-3 rounded-xl border border-slate-800 bg-[#0b1120] p-4">
              <div className="flex gap-2">
                {([3.5, 28] as const).map((band) => (
                  <button
                    key={band}
                    type="button"
                    onClick={() => setCelBandGhz(band)}
                    className={`min-h-[38px] flex-1 rounded border px-3 py-1.5 text-xs font-mono cursor-pointer ${
                      celBandGhz === band
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200 font-semibold'
                        : 'border-slate-700 bg-[#070b16] text-slate-300'
                    }`}
                  >
                    {band} GHz ({band === 3.5 ? 'Wide Sub-6' : 'mmWave'})
                  </button>
                ))}
              </div>
              <div>
                <div className="text-xs font-medium text-slate-200 mb-1.5">
                  Tower Antenna Elements (N)
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {([4, 8, 16, 32, 64] as const).map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setCelAntCount(n)}
                      className={`min-h-[36px] rounded border text-xs font-mono cursor-pointer ${
                        celAntCount === n
                          ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200 font-semibold'
                          : 'border-slate-700 bg-[#070b16] text-slate-300'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-slate-200">Multipath Delay Spread (ns)</span>
                  <span className="font-mono text-cyan-300 tabular-nums">{celDelayNs} ns</span>
                </div>
                <input
                  type="range"
                  min={30}
                  max={300}
                  step={10}
                  value={celDelayNs}
                  onChange={(e) => setCelDelayNs(Number(e.target.value))}
                  aria-label="Multipath Delay Spread (ns)"
                  className="mt-1.5 w-full accent-cyan-400 cursor-pointer"
                />
              </div>
            </div>

            <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0b1120] p-4 space-y-2 text-xs sm:text-sm font-mono text-slate-200 tabular-nums">
              <div className="text-cyan-400 uppercase tracking-wider text-xs">
                Live Cellular &amp; MIMO Calculation
              </div>
              <div className="rounded bg-[#070b16] px-3 py-2">
                1. Path Loss at 200 m ({celBandGhz} GHz) = <span className="text-amber-300 font-semibold">{celLive.fspl200m.toFixed(1)} dB</span>
              </div>
              <div className="rounded bg-[#070b16] px-3 py-2">
                2. Array Beam Gain = 10·log10({celAntCount}) = <span className="text-emerald-300 font-semibold">+{celLive.output.beamGainDb.toFixed(1)} dB</span> → Effective SNR: <span className="text-cyan-300 font-semibold">{celLive.output.effectiveSnrDb.toFixed(1)} dB</span>
              </div>
              <div className="rounded bg-[#070b16] px-3 py-2">
                3. Coherence Bandwidth ≈ 1 / (5·{celDelayNs} ns) = <span className="text-cyan-300 font-semibold">{celLive.output.coherenceBandwidthMhz.toFixed(2)} MHz</span>
              </div>
              <div className="rounded bg-[#070b16] px-3 py-2">
                4. Estimated 16-QAM Throughput = <span className="text-emerald-300 font-semibold">{Math.round(celLive.output.throughputMbps)} Mbps</span>
              </div>
            </div>
          </div>
        )}

        {/* BROADCAST INTERACTIVE SANDBOX */}
        {brdLive && (
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="lg:col-span-5 space-y-3 rounded-xl border border-slate-800 bg-[#0b1120] p-4">
              <div className="flex gap-2">
                {(['am', 'fm'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setBrdMode(m)}
                    className={`min-h-[38px] flex-1 rounded border px-3 py-1.5 text-xs font-mono uppercase cursor-pointer ${
                      brdMode === m
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200 font-semibold'
                        : 'border-slate-700 bg-[#070b16] text-slate-300'
                    }`}
                  >
                    {m === 'am' ? 'AM Broadcast' : 'FM Broadcast'}
                  </button>
                ))}
              </div>
              {brdMode === 'am' ? (
                <div>
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-200">AM Modulation Index (μ)</span>
                    <span className="font-mono text-cyan-300 tabular-nums">{brdAmMu.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={1.25}
                    step={0.05}
                    value={brdAmMu}
                    onChange={(e) => setBrdAmMu(Number(e.target.value))}
                    aria-label="AM Modulation Index"
                    className="mt-1.5 w-full accent-cyan-400 cursor-pointer"
                  />
                </div>
              ) : (
                <div>
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-200">FM Peak Deviation (kHz)</span>
                    <span className="font-mono text-cyan-300 tabular-nums">±{brdFmDevKhz} kHz</span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={75}
                    step={5}
                    value={brdFmDevKhz}
                    onChange={(e) => setBrdFmDevKhz(Number(e.target.value))}
                    aria-label="FM Peak Deviation (kHz)"
                    className="mt-1.5 w-full accent-cyan-400 cursor-pointer"
                  />
                </div>
              )}
              <div>
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-slate-200">Channel SNR (dB)</span>
                  <span className="font-mono text-cyan-300 tabular-nums">{brdSnrDb} dB</span>
                </div>
                <input
                  type="range"
                  min={6}
                  max={30}
                  step={1}
                  value={brdSnrDb}
                  onChange={(e) => setBrdSnrDb(Number(e.target.value))}
                  aria-label="Channel SNR (dB)"
                  className="mt-1.5 w-full accent-cyan-400 cursor-pointer"
                />
              </div>
            </div>

            <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0b1120] p-4 space-y-2 text-xs sm:text-sm font-mono text-slate-200 tabular-nums">
              <div className="text-cyan-400 uppercase tracking-wider text-xs">
                Live Broadcast Calculation ({brdMode.toUpperCase()} Mode)
              </div>
              <div className="rounded bg-[#070b16] px-3 py-2">
                1. Occupied Dial Width = <span className="text-cyan-300 font-semibold">{brdLive.output.occupiedBandwidthKhz} kHz</span>
              </div>
              <div className="rounded bg-[#070b16] px-3 py-2">
                2. Useful Sideband Power = <span className="text-amber-300 font-semibold">{brdLive.output.activeResult.measurements.modulationEfficiencyPct.toFixed(1)}%</span>
              </div>
              <div className="rounded bg-[#070b16] px-3 py-2">
                3. Post-Detection Audio SNR = <span className="text-emerald-300 font-semibold">{brdLive.output.activeResult.measurements.postDetectionSnrDb.toFixed(1)} dB</span> (Output SINAD: {brdLive.output.activeResult.measurements.outputSinadDb.toFixed(1)} dB)
              </div>
              <div className="rounded bg-[#070b16] px-3 py-2">
                4. Counterpart ({brdLive.output.comparisonCounterpart.mode.toUpperCase()}) at same {brdSnrDb} dB channel = <span className="text-slate-100 font-semibold">{brdLive.output.comparisonCounterpart.postDetectionSnrDb.toFixed(1)} dB</span>
              </div>
            </div>
          </div>
        )}

        {/* SDR INTERACTIVE SANDBOX */}
        {sdrLive && (
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="lg:col-span-5 space-y-3 rounded-xl border border-slate-800 bg-[#0b1120] p-4">
              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="font-medium text-slate-200">ADC Resolution (Bits)</span>
                  <span className="font-mono text-cyan-300 tabular-nums">
                    {sdrBits} bits ({sdrLive.levels.toLocaleString()} steps)
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {([4, 6, 8, 12, 16] as const).map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setSdrBits(b)}
                      className={`min-h-[36px] rounded border text-xs font-mono cursor-pointer ${
                        sdrBits === b
                          ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200 font-semibold'
                          : 'border-slate-700 bg-[#070b16] text-slate-300'
                      }`}
                    >
                      {b}-bit
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-slate-200">Filter Cutoff Ratio</span>
                  <span className="font-mono text-cyan-300 tabular-nums">{sdrLpfRatio.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={0.4}
                  step={0.02}
                  value={sdrLpfRatio}
                  onChange={(e) => setSdrLpfRatio(Number(e.target.value))}
                  aria-label="Digital Low-Pass Filter Cutoff Ratio"
                  className="mt-1.5 w-full accent-cyan-400 cursor-pointer"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-slate-200">Channel SNR (dB)</span>
                  <span className="font-mono text-cyan-300 tabular-nums">{sdrSnrDb} dB</span>
                </div>
                <input
                  type="range"
                  min={6}
                  max={30}
                  step={1}
                  value={sdrSnrDb}
                  onChange={(e) => setSdrSnrDb(Number(e.target.value))}
                  aria-label="Channel SNR (dB)"
                  className="mt-1.5 w-full accent-cyan-400 cursor-pointer"
                />
              </div>
            </div>

            <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0b1120] p-4 space-y-2 text-xs sm:text-sm font-mono text-slate-200 tabular-nums">
              <div className="text-cyan-400 uppercase tracking-wider text-xs">
                Live SDR Quantization &amp; Filter Calculation
              </div>
              <div className="rounded bg-[#070b16] px-3 py-2">
                1. Ideal ADC SQNR = 6.02({sdrBits}) + 1.76 = <span className="text-emerald-300 font-semibold">{sdrLive.output.theoreticalSqnrDb.toFixed(1)} dB</span>
              </div>
              <div className="rounded bg-[#070b16] px-3 py-2">
                2. Measured Quantization SNR = <span className="text-cyan-300 font-semibold">{sdrLive.output.measuredSqnrDb.toFixed(1)} dB</span>
              </div>
              <div className="rounded bg-[#070b16] px-3 py-2">
                3. Software Filter Cutoff = {sdrLpfRatio.toFixed(2)} × 8,192 Hz = <span className="text-cyan-300 font-semibold">{Math.round(sdrLive.output.lpfCutoffHz)} Hz</span>
              </div>
              <div className="rounded bg-[#070b16] px-3 py-2">
                4. Recovered Output SINAD = <span className="text-emerald-300 font-semibold">{sdrLive.output.outputSinadDb.toFixed(1)} dB</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
