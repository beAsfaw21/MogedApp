import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  ChevronDown,
  ChevronUp,
  Gauge,
  Info,
  MessageSquare,
  Trash2,
  XCircle,
} from 'lucide-react';
import type {
  VirtualLabMessage,
  VirtualLabOutputTab,
} from '../../types/virtualLab';
import type {
  SpectrumDisplayScale,
  VirtualLabSimulationResult,
} from '../../types/virtualLabSimulation';
import { handleRovingTabKeyDown } from '../../utils/a11y';
import { FrequencyDomainPlot, TimeDomainPlot } from './SimulationCharts';

interface OutputPanelProps {
  activeTab: VirtualLabOutputTab;
  isExpanded: boolean;
  messages: VirtualLabMessage[];
  simulationResult: VirtualLabSimulationResult | null;
  selectedProbeNodeId: string | null;
  onSelectProbeNode: (nodeId: string) => void;
  onSelectTab: (tab: VirtualLabOutputTab) => void;
  onToggleExpand: () => void;
  onClearMessages: () => void;
}

const OUTPUT_TABS: Array<{
  id: VirtualLabOutputTab;
  label: string;
  icon: typeof Activity;
}> = [
  { id: 'time-domain', label: 'Time Domain', icon: Activity },
  { id: 'frequency-domain', label: 'Frequency Domain', icon: BarChart3 },
  { id: 'measurements', label: 'Measurements', icon: Gauge },
  { id: 'messages', label: 'Messages', icon: MessageSquare },
];

export function OutputPanel({
  activeTab,
  isExpanded,
  messages,
  simulationResult,
  selectedProbeNodeId,
  onSelectProbeNode,
  onSelectTab,
  onToggleExpand,
  onClearMessages,
}: OutputPanelProps) {
  const [compareInput, setCompareInput] = useState(true);
  const [spectrumScaleOverride, setSpectrumScaleOverride] =
    useState<SpectrumDisplayScale | null>(null);
  const [spanOverrideHz, setSpanOverrideHz] = useState<number | null>(null);

  const warningCount = messages.filter((m) => m.severity !== 'info').length;
  const hasValidResult =
    simulationResult !== null &&
    simulationResult.status === 'ok' &&
    simulationResult.nodeOrder.length > 0;

  const activeNode = useMemo(() => {
    if (!hasValidResult || !simulationResult) return null;
    if (selectedProbeNodeId && simulationResult.nodeOutputs[selectedProbeNodeId]) {
      return simulationResult.nodeOutputs[selectedProbeNodeId];
    }
    const fallbackId = simulationResult.nodeOrder[simulationResult.nodeOrder.length - 1];
    return fallbackId ? simulationResult.nodeOutputs[fallbackId] : null;
  }, [hasValidResult, selectedProbeNodeId, simulationResult]);

  const effectiveScale: SpectrumDisplayScale =
    spectrumScaleOverride ?? activeNode?.analyzerScale ?? 'db';

  const defaultSpanHz = useMemo(() => {
    if (!simulationResult || !activeNode) return 2000;
    if (activeNode.analyzerSpanHz) return activeNode.analyzerSpanHz;
    const nyquist = simulationResult.config.nyquistHz;
    const carrier = activeNode.measurements.nominalCarrierHz;
    const peak = activeNode.spectrum.peakFreqHz;
    if (carrier && carrier > 0) {
      return Math.min(nyquist, Math.max(1000, Math.ceil((carrier * 2.2) / 500) * 500));
    }
    if (peak > 0 && peak < 400) {
      return Math.min(nyquist, Math.max(500, Math.ceil((peak * 5) / 250) * 250));
    }
    return Math.min(nyquist, 2500);
  }, [activeNode, simulationResult]);

  const effectiveSpanHz = spanOverrideHz
    ? Math.min(spanOverrideHz, simulationResult?.config.nyquistHz ?? 8192)
    : defaultSpanHz;

  const measurementRows = useMemo(() => {
    if (!activeNode) return [];
    const m = activeNode.measurements;
    const rows: Array<{ metric: string; value: string; unit: string; note: string }> = [
      {
        metric: 'Peak Amplitude',
        value: m.peakAmplitudeV.toFixed(3),
        unit: 'V',
        note: 'Max |x[n]| across buffer',
      },
      {
        metric: 'Peak-to-Peak',
        value: m.peakToPeakV.toFixed(3),
        unit: 'Vpp',
        note: `${m.minV.toFixed(2)} to ${m.maxV.toFixed(2)} V`,
      },
      {
        metric: 'RMS Voltage',
        value: m.rmsV.toFixed(3),
        unit: 'Vrms',
        note: '√(mean(x[n]²))',
      },
      {
        metric: 'DC Offset',
        value: m.dcOffsetV.toFixed(3),
        unit: 'V',
        note: 'Arithmetic sample mean',
      },
      {
        metric: 'Mean Power (1 Ω)',
        value: m.meanPowerV2.toFixed(4),
        unit: 'V²',
        note: `${m.powerDbv.toFixed(1)} dBV RMS`,
      },
      {
        metric: 'Dominant Frequency',
        value: m.dominantFreqHz.toFixed(1),
        unit: 'Hz',
        note: `${activeNode.spectrum.windowFunction} FFT peak (AC)`,
      },
      {
        metric: 'Occupied Bandwidth (99%)',
        value: m.occupiedBandwidthHz.toFixed(1),
        unit: 'Hz',
        note: '99% cumulative AC power',
      },
    ];

    if (m.measuredSnrDb !== undefined) {
      rows.push({
        metric: 'Measured SNR',
        value: m.measuredSnrDb.toFixed(2),
        unit: 'dB',
        note: '10 log₁₀(Ps / Pn) injected',
      });
    }
    if (m.estimatedModulationIndex !== undefined) {
      rows.push({
        metric: 'Modulation Index (μ)',
        value: m.estimatedModulationIndex.toFixed(2),
        unit: '—',
        note: m.estimatedModulationIndex > 1 ? 'Over-modulated (> 1.0)' : 'AM envelope depth',
      });
    }
    if (m.appliedDelayMs !== undefined && m.appliedDelayMs > 0) {
      rows.push({
        metric: 'Propagation Delay',
        value: m.appliedDelayMs.toFixed(2),
        unit: 'ms',
        note: 'Causal sample shift',
      });
    }
    return rows;
  }, [activeNode]);

  const showPlotControls =
    isExpanded &&
    hasValidResult &&
    activeNode !== null &&
    (activeTab === 'time-domain' ||
      activeTab === 'frequency-domain' ||
      activeTab === 'measurements');

  const spanOptions = useMemo(() => {
    const nyquist = simulationResult?.config.nyquistHz ?? 8192;
    return [500, 1000, 2000, 4000, 8000, nyquist]
      .filter((v, idx, arr) => v <= nyquist && arr.indexOf(v) === idx)
      .sort((a, b) => a - b);
  }, [simulationResult]);

  return (
    <section
      aria-label="Output and measurement area"
      className="ml-card border-t border-[var(--ml-border)] flex flex-col shrink-0"
    >
      {/* Header / tab bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 sm:px-4 border-b border-[var(--ml-border-subtle)] min-h-[42px]">
        <div
          role="tablist"
          aria-label="Output views"
          className="flex items-center gap-0.5 overflow-x-auto no-scrollbar"
        >
          {OUTPUT_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            const showCount = tab.id === 'messages' && messages.length > 0;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                tabIndex={active ? 0 : -1}
                onClick={() => {
                  onSelectTab(tab.id);
                  if (!isExpanded) onToggleExpand();
                }}
                onKeyDown={(e) => handleRovingTabKeyDown(e)}
                className={`relative inline-flex min-h-[40px] items-center gap-1.5 px-2.5 sm:px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--ml-accent)] ${
                  active
                    ? 'text-[var(--ml-accent-text)]'
                    : 'text-[var(--ml-text-muted)] hover:text-[var(--ml-text-primary)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
                {showCount && (
                  <span
                    className={`font-mono text-[10.5px] tabular-nums ${
                      warningCount > 0
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-[var(--ml-text-muted)]'
                    }`}
                  >
                    ({messages.length})
                  </span>
                )}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-1.5 bottom-0 h-[2px] bg-[var(--ml-accent)]"
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Active probe node selector when simulation outputs exist */}
          {showPlotControls && simulationResult && (
            <div className="flex items-center gap-1.5">
              <label htmlFor="vlab-probe-select" className="sr-only">
                Inspect circuit node
              </label>
              <select
                id="vlab-probe-select"
                value={activeNode.componentId}
                onChange={(e) => onSelectProbeNode(e.target.value)}
                className="ml-select !min-h-[30px] !py-0.5 !pl-2 !pr-6 !text-[11px] !rounded-md max-w-[165px]"
              >
                {simulationResult.nodeOrder.map((id) => {
                  const node = simulationResult.nodeOutputs[id];
                  return (
                    <option key={id} value={id}>
                      {node.componentName}
                    </option>
                  );
                })}
              </select>

              {activeTab === 'time-domain' &&
                !activeNode.scopeCapture?.ch2 &&
                activeNode.primaryInputSignal && (
                  <button
                    type="button"
                    aria-pressed={compareInput}
                    onClick={() => setCompareInput((prev) => !prev)}
                    className={`inline-flex min-h-[28px] items-center rounded-md border px-2 text-[10.5px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                      compareInput
                        ? 'border-[var(--ml-indigo)]/50 bg-[var(--ml-indigo-soft)] text-[var(--ml-indigo)]'
                        : 'border-[var(--ml-border)] text-[var(--ml-text-muted)] hover:text-[var(--ml-text-primary)]'
                    }`}
                  >
                    Compare in
                  </button>
                )}

              {activeTab === 'frequency-domain' && (
                <>
                  <select
                    aria-label="Frequency span"
                    value={effectiveSpanHz}
                    onChange={(e) => setSpanOverrideHz(Number(e.target.value))}
                    className="ml-select !min-h-[30px] !py-0.5 !pl-2 !pr-6 !text-[11px] !rounded-md"
                  >
                    {spanOptions.map((hz) => (
                      <option key={hz} value={hz}>
                        {hz >= 1000 ? `${(hz / 1000).toFixed(hz % 1000 === 0 ? 0 : 1)} kHz` : `${hz} Hz`}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      setSpectrumScaleOverride(effectiveScale === 'db' ? 'linear' : 'db')
                    }
                    className="inline-flex min-h-[28px] items-center rounded-md border border-[var(--ml-border)] px-2 font-mono text-[10.5px] font-medium text-[var(--ml-text-body)] hover:bg-[var(--ml-bg-subtle)] cursor-pointer"
                  >
                    {effectiveScale === 'db' ? 'dBV' : 'Lin V'}
                  </button>
                </>
              )}
            </div>
          )}

          {activeTab === 'messages' && isExpanded && messages.length > 0 && (
            <button
              type="button"
              onClick={onClearMessages}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-md px-2 text-[11px] font-medium text-[var(--ml-text-muted)] hover:bg-[var(--ml-bg-subtle)] hover:text-[var(--ml-text-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
              <span className="hidden sm:inline">Clear log</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleExpand}
            aria-expanded={isExpanded}
            aria-label={isExpanded ? 'Collapse output panel' : 'Expand output panel'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--ml-text-muted)] hover:bg-[var(--ml-bg-subtle)] hover:text-[var(--ml-text-primary)] transition-colors cursor-pointer"
          >
            {isExpanded ? (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Expandable body */}
      {isExpanded && (
        <div
          className={`${
            hasValidResult && activeTab !== 'messages'
              ? 'h-[236px] sm:h-[248px]'
              : 'h-[196px] sm:h-[208px]'
          } overflow-y-auto px-3.5 py-2.5 sm:px-4`}
        >
          {activeTab === 'time-domain' &&
            (activeNode && activeNode.primarySignal ? (
              <div className="flex h-full flex-col gap-1">
                <div className="flex-1 min-h-0">
                  <TimeDomainPlot
                    primary={activeNode.scopeCapture?.ch1 ?? activeNode.primarySignal}
                    secondary={
                      activeNode.scopeCapture?.ch2 ??
                      (compareInput ? activeNode.primaryInputSignal : null)
                    }
                    secondaryLabel={
                      activeNode.scopeCapture?.ch2
                        ? activeNode.scopeCapture.ch2.metadata.label
                        : activeNode.primaryInputSignal?.metadata.label ?? 'Input'
                    }
                    startIndex={activeNode.scopeCapture?.triggerSampleIndex ?? 0}
                    windowSampleCount={activeNode.scopeCapture?.windowSampleCount}
                  />
                </div>
                <p className="truncate text-[10.5px] text-[var(--ml-text-muted)]">
                  {activeNode.modelNote}
                </p>
              </div>
            ) : (
              <div className="flex h-full flex-col items-center justify-center rounded-xl border border-dashed border-[var(--ml-border-strong)] bg-[var(--ml-bg-plot)] px-4 text-center">
                <Activity className="h-5 w-5 text-[var(--ml-text-muted)]" aria-hidden="true" />
                <div className="mt-2 text-sm font-semibold text-[var(--ml-text-primary)]">
                  No current waveform results
                </div>
                <p className="mt-1 max-w-md text-xs leading-relaxed text-[var(--ml-text-muted)]">
                  Wire an analog circuit and press <strong>Run</strong> to compute and plot real time-domain samples. Editing parameters or wiring clears outdated outputs automatically.
                </p>
              </div>
            ))}

          {activeTab === 'frequency-domain' &&
            (activeNode ? (
              <div className="flex h-full flex-col gap-1">
                <div className="flex-1 min-h-0">
                  <FrequencyDomainPlot
                    spectrum={activeNode.spectrum}
                    scale={effectiveScale}
                    spanHz={effectiveSpanHz}
                    label={activeNode.componentName}
                  />
                </div>
                <p className="truncate text-[10.5px] text-[var(--ml-text-muted)]">
                  FFT size N = {activeNode.spectrum.fftSize} · Δf ={' '}
                  {activeNode.spectrum.dfHz.toFixed(2)} Hz · Nyquist ={' '}
                  {activeNode.spectrum.nyquistHz} Hz
                </p>
              </div>
            ) : (
              <div className="flex h-full flex-col items-center justify-center rounded-xl border border-dashed border-[var(--ml-border-strong)] bg-[var(--ml-bg-plot)] px-4 text-center">
                <BarChart3 className="h-5 w-5 text-[var(--ml-text-muted)]" aria-hidden="true" />
                <div className="mt-2 text-sm font-semibold text-[var(--ml-text-primary)]">
                  No current spectrum results
                </div>
                <p className="mt-1 max-w-md text-xs leading-relaxed text-[var(--ml-text-muted)]">
                  Press <strong>Run</strong> to compute calibrated single-sided FFT spectra (dBV or linear peak V) for every node in your circuit.
                </p>
              </div>
            ))}

          {activeTab === 'measurements' &&
            (activeNode ? (
              <div className="space-y-1.5">
                <p className="text-[11px] text-[var(--ml-text-muted)]">
                  Derived numerically from <strong className="text-[var(--ml-text-primary)]">{activeNode.componentName}</strong> ({activeNode.primarySignal?.sampleCount ?? 0} samples at fs = {simulationResult?.config.sampleRateHz} Hz).
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[460px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--ml-border)] text-[var(--ml-text-muted)]">
                        <th className="py-1 pr-3 font-medium">Metric</th>
                        <th className="py-1 pr-3 font-medium">Value</th>
                        <th className="py-1 pr-3 font-medium">Unit</th>
                        <th className="py-1 font-medium">Basis</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--ml-border-subtle)]">
                      {measurementRows.map((row) => (
                        <tr key={row.metric}>
                          <td className="py-1 pr-3 font-medium text-[var(--ml-text-secondary)]">
                            {row.metric}
                          </td>
                          <td className="py-1 pr-3 font-mono font-semibold tabular-nums text-[var(--ml-text-primary)]">
                            {row.value}
                          </td>
                          <td className="py-1 pr-3 font-mono text-[var(--ml-text-muted)]">
                            {row.unit}
                          </td>
                          <td className="py-1 text-[var(--ml-text-muted)]">{row.note}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="flex h-full flex-col items-center justify-center rounded-xl border border-dashed border-[var(--ml-border-strong)] bg-[var(--ml-bg-plot)] px-4 text-center">
                <Gauge className="h-5 w-5 text-[var(--ml-text-muted)]" aria-hidden="true" />
                <div className="mt-2 text-sm font-semibold text-[var(--ml-text-primary)]">
                  No measurements available
                </div>
                <p className="mt-1 max-w-md text-xs leading-relaxed text-[var(--ml-text-muted)]">
                  Run the circuit to compute RMS, peak-to-peak, power, dominant frequency, occupied bandwidth, and SNR/modulation metrics directly from simulated samples.
                </p>
              </div>
            ))}

          {activeTab === 'messages' && (
            <div className="space-y-2">
              {messages.length === 0 ? (
                <div className="flex h-[156px] items-center justify-center text-xs text-[var(--ml-text-muted)]">
                  No workspace messages logged.
                </div>
              ) : (
                <ul className="divide-y divide-[var(--ml-border-subtle)]">
                  {messages.map((msg) => {
                    const SeverityIcon =
                      msg.severity === 'error'
                        ? XCircle
                        : msg.severity === 'warning'
                        ? AlertTriangle
                        : Info;
                    const colorClass =
                      msg.severity === 'error'
                        ? 'text-rose-700 dark:text-rose-300'
                        : msg.severity === 'warning'
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-[var(--ml-accent-text)]';

                    return (
                      <li key={msg.id} className="flex items-start gap-2.5 py-2 first:pt-0 last:pb-0">
                        <SeverityIcon
                          className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${colorClass}`}
                          aria-hidden="true"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <span className="text-xs font-semibold text-[var(--ml-text-primary)]">
                              {msg.title}
                            </span>
                            <span className="font-mono text-[10.5px] tabular-nums text-[var(--ml-text-muted)]">
                              {msg.timestamp}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs leading-relaxed text-[var(--ml-text-muted)]">
                            {msg.detail}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
