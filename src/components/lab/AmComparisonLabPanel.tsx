import { useMemo, useState } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { useSimulationPlayback } from '../../hooks/useSimulationPlayback';
import {
  createDefaultSimulationConfig,
  ensureAdequateSampling,
  runSimulation,
} from '../../simulation-engine/engine';
import type { ModulationScheme, WaveformType } from '../../types/simulation';
import { ParameterSlider } from '../ui/ParameterSlider';
import { OscilloscopePlot } from '../visualizations/OscilloscopePlot';
import { SpectrumPlot } from '../visualizations/SpectrumPlot';
import { SignalChainAnimator } from './SignalChainAnimator';
import { SimulationPlaybackBar } from './SimulationPlaybackBar';

interface AmSchemeMeta {
  scheme: Extract<ModulationScheme, 'am' | 'dsb-sc' | 'ssb-usb' | 'vsb'>;
  name: string;
  bwRule: string;
  color: string;
  lightColor: string;
  demod: 'envelope' | 'coherent';
}

const AM_SCHEMES: AmSchemeMeta[] = [
  { scheme: 'am', name: 'Conventional AM', bwRule: '2W', color: '#35c6c8', lightColor: '#087f8c', demod: 'envelope' },
  { scheme: 'dsb-sc', name: 'DSB-SC', bwRule: '2W', color: '#34d399', lightColor: '#0f8a5f', demod: 'coherent' },
  { scheme: 'ssb-usb', name: 'SSB-USB', bwRule: 'W', color: '#9185f6', lightColor: '#5556b8', demod: 'coherent' },
  { scheme: 'vsb', name: 'VSB', bwRule: 'W + fᵥ', color: '#f59e0b', lightColor: '#c96a09', demod: 'coherent' },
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
  const windowLength = Math.min(320, activeRun.result.samples.length);
  const playback = useSimulationPlayback({
    totalSteps: Math.max(1, windowLength),
    stepsPerSecond: 44,
    defaultMode: 'dynamic',
    wrap: true,
    initialStep: 0,
    fpsCap: 30,
  });

  const isDynamic = playback.mode === 'dynamic';
  const activeSampleIndex = isDynamic ? playback.cursorIndex : null;
  const activeSample = isDynamic
    ? activeRun.result.samples[playback.cursorIndex] ?? activeRun.result.samples[0]
    : null;

  const handleSelectSampleIndex = (idx: number) => {
    playback.pause();
    playback.setMode('dynamic');
    playback.pause();
    playback.setCursorIndex(idx);
  };

  const maxSpecFreq = Math.min(
    activeRun.result.measurements.nyquistLimitHz ?? 4096,
    Math.max(1600, carrierFreqHz + messageFreqHz * 4)
  );

  const schemeSelector = (
    <div className="ml-segmented max-w-full flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap">
      {AM_SCHEMES.map((m) => (
        <button
          key={m.scheme}
          type="button"
          aria-pressed={inspectedScheme === m.scheme}
          data-active={inspectedScheme === m.scheme}
          onClick={() => setInspectedScheme(m.scheme)}
          className="ml-segmented-tab !min-h-[40px] shrink-0"
        >
          {m.name}
        </button>
      ))}
    </div>
  );

  const dynamicFlowSection = (
    <div className="space-y-3">
      <SimulationPlaybackBar
        mode={playback.mode}
        onModeChange={playback.setMode}
        isPlaying={playback.isPlaying}
        onTogglePlay={playback.togglePlay}
        onRestart={playback.restart}
        onStepBackward={() => playback.stepBackward(4)}
        onStepForward={() => playback.stepForward(4)}
        speed={playback.speed}
        onSpeedChange={playback.setSpeed}
        totalSteps={Math.max(1, windowLength)}
        currentStep={playback.cursorIndex}
        onSeekStep={playback.scrubToIndex}
        seekLabel="Seek AM waveform timeline"
        compact={compactMobileMode}
        progressPct={
          windowLength > 1 ? (playback.cursorIndex / (windowLength - 1)) * 100 : 0
        }
        stageLabel={
          activeSample
            ? `${activeRun.meta.name} Flow · t = ${(activeSample.t * 1000).toFixed(2)} ms`
            : `${activeRun.meta.name} Static View`
        }
        readoutText={
          activeSample
            ? `m=${activeSample.message.toFixed(2)}V → s=${activeSample.transmitted.toFixed(2)}V → m̂=${activeSample.demodulated.toFixed(2)}V`
            : `η=${activeRun.result.measurements.modulationEfficiencyPct.toFixed(1)}%`
        }
        description={
          isDynamic
            ? `Tracing ${activeRun.meta.name} from message source m(t) through ${activeRun.meta.demod} receiver recovery m̂(t).`
            : 'Enable Dynamic Flow to step through the Tx → Channel → Rx waveform stages.'
        }
      />

      {isDynamic && (
        <SignalChainAnimator
          config={activeRun.cfg}
          result={activeRun.result}
          cursorIndex={playback.cursorIndex}
          isPlaying={playback.isPlaying}
          windowSamples={windowLength}
          onSelectSampleIndex={handleSelectSampleIndex}
          compact={compactMobileMode}
        />
      )}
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
        activeSampleIndex={activeSampleIndex}
        onSelectSampleIndex={handleSelectSampleIndex}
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
    <div className="overflow-x-auto rounded-xl border border-[var(--ml-border)]">
      <table className="w-full min-w-[720px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-[var(--ml-border)] ml-panel text-[var(--ml-text-secondary)] whitespace-nowrap">
            <th className="px-4 py-3.5 font-semibold">AM Technique</th>
            <th className="px-4 py-3.5 font-semibold">Bandwidth Rule</th>
            <th className="px-4 py-3.5 font-semibold">Occupied BW</th>
            <th className="px-4 py-3.5 font-semibold">Carrier Power</th>
            <th className="px-4 py-3.5 font-semibold">Sideband Power</th>
            <th className="px-4 py-3.5 font-semibold">Power Eff. (η)</th>
            <th className="px-4 py-3.5 font-semibold text-emerald-700 dark:text-emerald-400">Output SINAD</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--ml-border)] bg-[var(--ml-bg-surface)] font-mono tabular-nums dark:divide-[#303945] dark:bg-[#1c222b]">
          {runs.map(({ meta, result }) => {
            const selected = meta.scheme === inspectedScheme;
            return (
              <tr
                key={meta.scheme}
                onClick={() => setInspectedScheme(meta.scheme)}
                className={`cursor-pointer transition-colors ${
                  selected
                    ? 'bg-[#e3f4f6] text-[var(--ml-text-primary)] dark:bg-[#35c6c8]/12 dark:text-white'
                    : 'text-[var(--ml-text-body)] hover:bg-[var(--ml-bg-subtle)] dark:text-slate-300 dark:hover:bg-[#232b35]/60'
                }`}
              >
                <td className="px-4 py-3 font-sans font-semibold text-[var(--ml-text-primary)]">
                  <button
                    type="button"
                    aria-pressed={selected}
                    onClick={(e) => {
                      e.stopPropagation();
                      setInspectedScheme(meta.scheme);
                    }}
                    className="inline-flex min-h-[36px] items-center gap-2.5 text-left hover:underline cursor-pointer"
                  >
                    <span
                      className="h-3 w-3 shrink-0 rounded-sm"
                      style={{ backgroundColor: isDark ? meta.color : meta.lightColor }}
                      aria-hidden="true"
                    />
                    <span>{meta.name}</span>
                  </button>
                </td>
                <td className="px-4 py-3 text-[var(--ml-accent-text)]">{meta.bwRule}</td>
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
        <div className="ml-card rounded-2xl border p-4 space-y-3">
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-[var(--ml-text-secondary)]">Select AM Scheme to Inspect</div>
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
              <div className="ml-panel rounded-xl border p-3.5">
                <label htmlFor="am-cmp-waveform-mobile" className="block text-sm font-medium text-[var(--ml-text-primary)]">
                  Baseband Message Shape
                </label>
                <select
                  id="am-cmp-waveform-mobile"
                  value={waveform}
                  onChange={(e) => setWaveform(e.target.value as WaveformType)}
                  className="ml-select mt-2 w-full"
                >
                  <option value="sine" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Sinusoidal Tone</option>
                  <option value="triangle" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Triangle Wave</option>
                  <option value="square" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Square Wave</option>
                  <option value="pulse" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Pulse Train</option>
                </select>
                <label className="mt-3 inline-flex min-h-[40px] items-center gap-2.5 text-sm text-[var(--ml-text-body)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={awgnEnabled}
                    onChange={(e) => setAwgnEnabled(e.target.checked)}
                    className="h-4 w-4 rounded border-[var(--ml-border-strong)] accent-[var(--ml-accent)]"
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
            className="ml-btn-secondary !min-h-[42px] w-full !justify-between !rounded-lg text-xs"
          >
            <span>Advanced settings (Waveform, fm, fc, Noise toggle)</span>
            <span className="font-mono text-[var(--ml-accent-text)]">{mobileControlsOpen ? 'Hide' : 'Show'}</span>
          </button>
        </div>

        {/* Live Metrics Summary for Selected AM Scheme */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="ml-metric-tile !bg-[var(--ml-bg-surface)]">
            <div className="text-xs text-[var(--ml-text-muted)]">Occupied Bandwidth</div>
            <div className="mt-0.5 font-mono text-base font-semibold text-[var(--ml-accent-text)] tabular-nums">
              {m.carsonBandwidthHz.toFixed(0)} Hz ({activeRun.meta.bwRule})
            </div>
          </div>
          <div className="ml-metric-tile !bg-[var(--ml-bg-surface)]">
            <div className="text-xs text-[var(--ml-text-muted)]">Power Efficiency (η)</div>
            <div className="mt-0.5 font-mono text-base font-semibold text-[var(--ml-text-primary)] tabular-nums">
              {m.modulationEfficiencyPct.toFixed(1)}%
            </div>
          </div>
          <div className="ml-metric-tile !bg-[var(--ml-bg-surface)]">
            <div className="text-xs text-[var(--ml-text-muted)]">Carrier vs Sideband</div>
            <div className="mt-0.5 font-mono text-sm font-semibold text-[var(--ml-text-secondary)] tabular-nums">
              {m.carrierPowerW.toFixed(2)}W / {m.sidebandPowerW.toFixed(2)}W
            </div>
          </div>
          <div className="ml-metric-tile !bg-[var(--ml-bg-surface)]">
            <div className="text-xs text-[var(--ml-text-muted)]">Output SINAD</div>
            <div className="mt-0.5 font-mono text-base font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
              {m.outputSinadDb.toFixed(1)} dB
            </div>
          </div>
        </div>

        {/* Dynamic Tx → Channel → Rx Flow */}
        {dynamicFlowSection}

        {/* Live Waveform & Spectrum Plots */}
        {plotsSection}

        {/* Expandable 4-Scheme Comparison Table */}
        <div className="ml-panel rounded-2xl border p-3.5">
          <button
            type="button"
            onClick={() => setMobileTableOpen((v) => !v)}
            aria-expanded={mobileTableOpen}
            className="flex min-h-[42px] w-full items-center justify-between text-left text-sm font-semibold text-[var(--ml-accent-text)] cursor-pointer"
          >
            <span>Compare All 4 AM Schemes Side-by-Side</span>
            <span className="font-mono text-xs text-[var(--ml-text-muted)]">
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
      <div className="ml-card rounded-2xl border p-4 sm:p-5">
        <button
          type="button"
          onClick={() => setMobileControlsOpen((v) => !v)}
          aria-expanded={mobileControlsOpen}
          className="ml-btn-secondary w-full !justify-between sm:hidden"
        >
          <span className="truncate text-[var(--ml-accent-text)]">
            Signal &amp; Channel: {waveform} · fc={carrierFreqHz}Hz · μ={amIndex.toFixed(2)} · SNR={snrDb}dB
          </span>
          <span className="shrink-0 font-mono text-xs text-[var(--ml-text-muted)]">
            {mobileControlsOpen ? 'Hide' : 'Tune'}
          </span>
        </button>

        <div className={`${mobileControlsOpen ? 'mt-3 grid' : 'hidden'} gap-4 sm:grid sm:grid-cols-2 lg:grid-cols-3`}>
          <div className="ml-panel rounded-xl border p-4">
            <label htmlFor="am-cmp-waveform" className="block text-[15px] font-medium text-[var(--ml-text-primary)]">
              Shared Baseband Message m(t)
            </label>
            <select
              id="am-cmp-waveform"
              value={waveform}
              onChange={(e) => setWaveform(e.target.value as WaveformType)}
              className="ml-select mt-2.5 w-full"
            >
              <option value="sine" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Sinusoidal Tone</option>
              <option value="triangle" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Triangle Wave</option>
              <option value="square" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Square Wave</option>
              <option value="pulse" className="bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)]">Pulse Train</option>
            </select>
            <label className="mt-2 inline-flex min-h-[44px] items-center gap-2.5 text-sm text-[var(--ml-text-body)] cursor-pointer">
              <input
                type="checkbox"
                checked={awgnEnabled}
                onChange={(e) => setAwgnEnabled(e.target.checked)}
                className="h-4 w-4 rounded border-[var(--ml-border-strong)] accent-[var(--ml-accent)]"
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

      {/* Scheme Selector + Dynamic Flow + Live Time & Spectrum Plots */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-[15px] font-semibold text-[#17243a] dark:text-slate-200">
            Inspect Live Waveform &amp; Passband Spectrum:
          </div>
          {schemeSelector}
        </div>

        {dynamicFlowSection}

        {plotsSection}
      </div>
    </div>
  );
}
