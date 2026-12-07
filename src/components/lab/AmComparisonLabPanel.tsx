import { useMemo, useState } from 'react';
import { useTheme } from '../../context/ThemeContext';
import {
  createDefaultSimulationConfig,
  ensureAdequateSampling,
  runSimulation,
} from '../../simulation-engine/engine';
import type { ModulationScheme, WaveformType } from '../../types/simulation';
import { ParameterSlider } from '../ui/ParameterSlider';
import { OscilloscopePlot } from '../visualizations/OscilloscopePlot';
import { SpectrumPlot } from '../visualizations/SpectrumPlot';

interface AmSchemeMeta {
  scheme: Extract<ModulationScheme, 'am' | 'dsb-sc' | 'ssb-usb' | 'vsb'>;
  name: string;
  bwRule: string;
  color: string;
  lightColor: string;
  demod: 'envelope' | 'coherent';
}

const AM_SCHEMES: AmSchemeMeta[] = [
  { scheme: 'am', name: 'Conventional AM', bwRule: '2W', color: '#22d3ee', lightColor: '#0284c7', demod: 'envelope' },
  { scheme: 'dsb-sc', name: 'DSB-SC', bwRule: '2W', color: '#34d399', lightColor: '#059669', demod: 'coherent' },
  { scheme: 'ssb-usb', name: 'SSB-USB', bwRule: 'W', color: '#a78bfa', lightColor: '#7c3aed', demod: 'coherent' },
  { scheme: 'vsb', name: 'VSB', bwRule: 'W + fᵥ', color: '#f59e0b', lightColor: '#d97706', demod: 'coherent' },
];

export interface AmComparisonLabPanelProps {
  compactMobileMode?: boolean;
}

export function AmComparisonLabPanel({
  compactMobileMode = false,
}: AmComparisonLabPanelProps = {}) {
  const { isDark } = useTheme();
  const [waveform, setWaveform] = useState<WaveformType>('sine');
  const [messageFreqHz, setMessageFreqHz] = useState<number>(48);
  const [carrierFreqHz, setCarrierFreqHz] = useState<number>(640);
  const [amIndex, setAmIndex] = useState<number>(0.8);
  const [snrDb, setSnrDb] = useState<number>(18);
  const [awgnEnabled, setAwgnEnabled] = useState<boolean>(true);
  const [inspectedScheme, setInspectedScheme] =
    useState<Extract<ModulationScheme, 'am' | 'dsb-sc' | 'ssb-usb' | 'vsb'>>('am');
  const [mobileControlsOpen, setMobileControlsOpen] = useState<boolean>(false);
  const [mobileTableOpen, setMobileTableOpen] = useState<boolean>(false);

  const runs = useMemo(() => {
    return AM_SCHEMES.map((meta) => {
      const cfg = createDefaultSimulationConfig();
      cfg.source.waveform = waveform;
      cfg.source.frequencyHz = messageFreqHz;
      cfg.txRx.modulation = meta.scheme;
      cfg.txRx.demodulation = meta.demod;
      cfg.txRx.carrierFrequencyHz = carrierFreqHz;
      cfg.txRx.amModulationIndex = amIndex;
      cfg.channel.awgnEnabled = awgnEnabled;
      cfg.channel.snrDb = snrDb;
      const safeCfg = ensureAdequateSampling(cfg);
      return {
        meta,
        cfg: safeCfg,
        result: runSimulation(safeCfg),
      };
    });
  }, [waveform, messageFreqHz, carrierFreqHz, amIndex, snrDb, awgnEnabled]);

  const activeRun = runs.find((r) => r.meta.scheme === inspectedScheme) ?? runs[0];
  const maxSpecFreq = Math.min(
    activeRun.result.measurements.nyquistLimitHz ?? 4096,
    Math.max(1600, carrierFreqHz + messageFreqHz * 4)
  );

  const schemeSelector = (
    <div className="flex max-w-full flex-nowrap gap-1.5 overflow-x-auto no-scrollbar rounded-xl border border-slate-200 bg-slate-100 p-1 sm:flex-wrap dark:border-slate-800 dark:bg-[#070b16]">
      {AM_SCHEMES.map((m) => (
        <button
          key={m.scheme}
          type="button"
          onClick={() => setInspectedScheme(m.scheme)}
          className={`min-h-[42px] whitespace-nowrap shrink-0 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
            inspectedScheme === m.scheme
              ? 'bg-cyan-700 text-white font-semibold dark:bg-cyan-500 dark:text-slate-950'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
          }`}
        >
          {m.name}
        </button>
      ))}
    </div>
  );

  const plotsSection = (
    <div className="grid gap-4 sm:gap-5 lg:grid-cols-2">
      <OscilloscopePlot
        samples={activeRun.result.samples}
        visibleTraces={
          inspectedScheme === 'am'
            ? ['transmitted', 'envelope', 'demodulated']
            : ['transmitted', 'message', 'demodulated']
        }
        heightClass="h-52 sm:h-76"
      />
      <SpectrumPlot
        spectrum={activeRun.result.spectrum}
        carrierFreqHz={carrierFreqHz}
        carsonBandwidthHz={activeRun.result.measurements.carsonBandwidthHz}
        bandwidthStartHz={activeRun.result.measurements.bandwidthStartHz}
        bandwidthEndHz={activeRun.result.measurements.bandwidthEndHz}
        maxDisplayFreqHz={maxSpecFreq}
        heightClass="h-52 sm:h-76"
      />
    </div>
  );

  const comparisonTable = (
    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
      <table className="w-full min-w-[720px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 text-slate-700 whitespace-nowrap dark:border-slate-800 dark:bg-[#070b16] dark:text-slate-200">
            <th className="px-4 py-3.5 font-semibold">AM Technique</th>
            <th className="px-4 py-3.5 font-semibold">Bandwidth Rule</th>
            <th className="px-4 py-3.5 font-semibold">Occupied BW</th>
            <th className="px-4 py-3.5 font-semibold">Carrier Power</th>
            <th className="px-4 py-3.5 font-semibold">Sideband Power</th>
            <th className="px-4 py-3.5 font-semibold">Power Eff. (η)</th>
            <th className="px-4 py-3.5 font-semibold text-emerald-700 dark:text-emerald-400">Output SINAD</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 bg-white font-mono tabular-nums dark:divide-slate-800/80 dark:bg-[#090f1d]">
          {runs.map(({ meta, result }) => {
            const selected = meta.scheme === inspectedScheme;
            return (
              <tr
                key={meta.scheme}
                onClick={() => setInspectedScheme(meta.scheme)}
                className={`cursor-pointer transition-colors ${
                  selected
                    ? 'bg-cyan-50 text-slate-900 dark:bg-cyan-500/10 dark:text-white'
                    : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800/40'
                }`}
              >
                <td className="px-4 py-3 font-sans font-semibold text-slate-900 dark:text-white">
                  <span className="inline-flex items-center gap-2.5">
                    <span
                      className="h-3 w-3 rounded-sm"
                      style={{ backgroundColor: isDark ? meta.color : meta.lightColor }}
                      aria-hidden="true"
                    />
                    <span>{meta.name}</span>
                  </span>
                </td>
                <td className="px-4 py-3 text-cyan-700 dark:text-cyan-300">{meta.bwRule}</td>
                <td className="px-4 py-3">{result.measurements.carsonBandwidthHz.toFixed(0)} Hz</td>
                <td className="px-4 py-3">{result.measurements.carrierPowerW.toFixed(3)} W</td>
                <td className="px-4 py-3">{result.measurements.sidebandPowerW.toFixed(3)} W</td>
                <td className="px-4 py-3">{result.measurements.modulationEfficiencyPct.toFixed(1)}%</td>
                <td className="px-4 py-3 text-emerald-700 dark:text-emerald-400">
                  {result.measurements.outputSinadDb.toFixed(1)} dB
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  if (compactMobileMode) {
    const m = activeRun.result.measurements;
    return (
      <div className="space-y-3.5">
        {/* Preset selector */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-3 dark:border-slate-800 dark:bg-[#070b16]">
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">Select AM Scheme to Inspect</div>
            {schemeSelector}
          </div>

          <div className="space-y-3">
            <ParameterSlider
              label="Conventional AM Index (μ)"
              value={amIndex}
              min={0.2}
              max={1.4}
              step={0.05}
              defaultValue={0.8}
              precision={2}
              hint="Raises envelope depth in Conventional AM (above 1.0 distorts); DSB-SC/SSB/VSB suppress the carrier."
              onChange={setAmIndex}
            />

            {awgnEnabled && (
              <ParameterSlider
                label="Channel Noise SNR"
                value={snrDb}
                min={4}
                max={30}
                step={1}
                defaultValue={18}
                unit="dB"
                precision={0}
                hint="Lower SNR adds stronger channel hiss so you can compare AM noise resistance."
                onChange={setSnrDb}
              />
            )}
          </div>

          {mobileControlsOpen && (
            <div className="space-y-3 pt-1">
              <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs dark:border-slate-800/90 dark:bg-[#0b1120] dark:shadow-none">
                <label htmlFor="am-cmp-waveform-mobile" className="block text-sm font-medium text-slate-900 dark:text-slate-100">
                  Baseband Message Shape
                </label>
                <select
                  id="am-cmp-waveform-mobile"
                  value={waveform}
                  onChange={(e) => setWaveform(e.target.value as WaveformType)}
                  className="mt-2 min-h-[44px] w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-[#070b16] dark:text-slate-100"
                >
                  <option value="sine" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Sinusoidal Tone</option>
                  <option value="triangle" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Triangle Wave</option>
                  <option value="square" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Square Wave</option>
                  <option value="pulse" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Pulse Train</option>
                </select>
                <label className="mt-3 inline-flex min-h-[40px] items-center gap-2.5 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={awgnEnabled}
                    onChange={(e) => setAwgnEnabled(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 accent-cyan-700 dark:border-slate-700 dark:accent-cyan-400"
                  />
                  <span>Include Channel Noise (AWGN)</span>
                </label>
              </div>

              <ParameterSlider
                label="Message Frequency (fm)"
                value={messageFreqHz}
                min={16}
                max={120}
                step={8}
                defaultValue={48}
                unit="Hz"
                precision={0}
                hint="Higher fm pushes sidebands further apart and widens occupied bandwidth."
                onChange={setMessageFreqHz}
              />

              <ParameterSlider
                label="Carrier Frequency (fc)"
                value={carrierFreqHz}
                min={240}
                max={2400}
                step={40}
                defaultValue={640}
                unit="Hz"
                precision={0}
                hint="Shifts the center RF channel left or right without changing bandwidth."
                onChange={setCarrierFreqHz}
              />
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileControlsOpen((v) => !v)}
            aria-expanded={mobileControlsOpen}
            className="flex min-h-[42px] w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:text-cyan-700 dark:border-slate-800 dark:bg-[#0b1120] dark:text-slate-300 dark:hover:text-cyan-300 cursor-pointer"
          >
            <span>Advanced settings (Waveform, fm, fc, Noise toggle)</span>
            <span className="font-mono text-cyan-700 dark:text-cyan-400">{mobileControlsOpen ? 'Hide' : 'Show'}</span>
          </button>
        </div>

        {/* Live Metrics Summary for Selected AM Scheme */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none">
            <div className="text-xs text-slate-500 dark:text-slate-400">Occupied Bandwidth</div>
            <div className="mt-0.5 font-mono text-base font-semibold text-cyan-700 dark:text-cyan-300 tabular-nums">
              {m.carsonBandwidthHz.toFixed(0)} Hz ({activeRun.meta.bwRule})
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none">
            <div className="text-xs text-slate-500 dark:text-slate-400">Power Efficiency (η)</div>
            <div className="mt-0.5 font-mono text-base font-semibold text-slate-900 dark:text-white tabular-nums">
              {m.modulationEfficiencyPct.toFixed(1)}%
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none">
            <div className="text-xs text-slate-500 dark:text-slate-400">Carrier vs Sideband</div>
            <div className="mt-0.5 font-mono text-sm font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
              {m.carrierPowerW.toFixed(2)}W / {m.sidebandPowerW.toFixed(2)}W
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none">
            <div className="text-xs text-slate-500 dark:text-slate-400">Output SINAD</div>
            <div className="mt-0.5 font-mono text-base font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {m.outputSinadDb.toFixed(1)} dB
            </div>
          </div>
        </div>

        {/* Live Waveform & Spectrum Plots */}
        {plotsSection}

        {/* Expandable 4-Scheme Comparison Table */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-[#070b16]">
          <button
            type="button"
            onClick={() => setMobileTableOpen((v) => !v)}
            aria-expanded={mobileTableOpen}
            className="flex min-h-[42px] w-full items-center justify-between text-left text-sm font-semibold text-cyan-700 dark:text-cyan-300 cursor-pointer"
          >
            <span>Compare All 4 AM Schemes Side-by-Side</span>
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
              {mobileTableOpen ? 'Hide' : 'Show'}
            </span>
          </button>
          {mobileTableOpen && <div className="mt-3">{comparisonTable}</div>}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Shared Controls */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:p-5 dark:border-slate-800 dark:bg-[#070b16]">
        <button
          type="button"
          onClick={() => setMobileControlsOpen((v) => !v)}
          aria-expanded={mobileControlsOpen}
          className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-left text-sm font-semibold text-cyan-700 sm:hidden dark:border-slate-800 dark:bg-[#0b1120] dark:text-cyan-300 cursor-pointer"
        >
          <span className="truncate">
            Signal &amp; Channel: {waveform} · fc={carrierFreqHz}Hz · μ={amIndex.toFixed(2)} · SNR={snrDb}dB
          </span>
          <span className="shrink-0 font-mono text-xs text-slate-500 dark:text-slate-400">
            {mobileControlsOpen ? 'Hide' : 'Tune'}
          </span>
        </button>

        <div className={`${mobileControlsOpen ? 'mt-3 grid' : 'hidden'} gap-4 sm:grid sm:grid-cols-2 lg:grid-cols-3`}>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800/90 dark:bg-[#0b1120] dark:shadow-none">
            <label htmlFor="am-cmp-waveform" className="block text-[15px] font-medium text-slate-900 dark:text-slate-100">
              Shared Baseband Message m(t)
            </label>
            <select
              id="am-cmp-waveform"
              value={waveform}
              onChange={(e) => setWaveform(e.target.value as WaveformType)}
              className="mt-2.5 min-h-[42px] w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-[#070b16] dark:text-slate-100"
            >
              <option value="sine" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Sinusoidal Tone</option>
              <option value="triangle" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Triangle Wave</option>
              <option value="square" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Square Wave</option>
              <option value="pulse" className="bg-white text-slate-900 dark:bg-[#0b1120] dark:text-slate-100">Pulse Train</option>
            </select>
            <label className="mt-3.5 inline-flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={awgnEnabled}
                onChange={(e) => setAwgnEnabled(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-cyan-700 dark:border-slate-700 dark:accent-cyan-400"
              />
              <span>Enable Channel AWGN</span>
            </label>
          </div>

          <ParameterSlider
            label="Manual Carrier Frequency (fc)"
            value={carrierFreqHz}
            min={240}
            max={2400}
            step={40}
            defaultValue={640}
            unit="Hz"
            precision={0}
            showNumericInput
            hint="Decoupled from fm; fs scales automatically to avoid aliasing."
            onChange={setCarrierFreqHz}
          />

          <ParameterSlider
            label="Message Frequency (fm)"
            value={messageFreqHz}
            min={16}
            max={120}
            step={8}
            defaultValue={48}
            unit="Hz"
            precision={0}
            onChange={setMessageFreqHz}
          />

          <ParameterSlider
            label="Conventional AM Index (μ)"
            value={amIndex}
            min={0.2}
            max={1.4}
            step={0.05}
            defaultValue={0.8}
            precision={2}
            hint="Applies to Conventional AM only; DSB-SC/SSB/VSB suppress the carrier."
            onChange={setAmIndex}
          />

          <ParameterSlider
            label="Channel SNR"
            value={snrDb}
            min={4}
            max={30}
            step={1}
            defaultValue={18}
            unit="dB"
            precision={0}
            onChange={setSnrDb}
          />
        </div>
      </div>

      {/* Synchronized Live Metrics Across All 4 AM Schemes */}
      {comparisonTable}

      {/* Scheme Selector + Live Time & Spectrum Plots */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-[15px] font-semibold text-slate-800 dark:text-slate-200">
            Inspect Live Waveform &amp; Passband Spectrum:
          </div>
          {schemeSelector}
        </div>

        {plotsSection}
      </div>
    </div>
  );
}
