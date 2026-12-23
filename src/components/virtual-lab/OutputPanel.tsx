import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  ChevronDown,
  ChevronUp,
  Compass,
  Gauge,
  Info,
  MessageSquare,
  Trash2,
  XCircle,
} from 'lucide-react';
import type {
  LearningMode,
  VirtualComponentInstance,
  VirtualConnection,
  VirtualLabMessage,
  VirtualLabOutputTab,
} from '../../types/virtualLab';
import type {
  LiveSpectrumFrame,
  OscilloscopeControlState,
  OscilloscopeWindowFrame,
  SpectrumControlState,
  SpectrumRefreshIntervalMs,
  TriggerSweepMode,
} from '../../types/virtualLabRealtime';
import { SPECTRUM_REFRESH_INTERVALS_MS } from '../../types/virtualLabRealtime';
import type {
  SignalWindowFunction,
  SpectrumDisplayScale,
  VirtualLabSimulationResult,
} from '../../types/virtualLabSimulation';
import type { RfAnalysisReportData } from '../../types/virtualLabComplexImpedance';
import type { TransmissionLineReportData } from '../../types/virtualLabTransmissionLine';
import type { TwoPortReportData } from '../../types/virtualLabSParameters';
import {
  analyzeSimulationNode,
  buildEngineeringReport,
  buildRfStandaloneEngineeringReport,
  buildTransmissionLineStandaloneReport,
  buildTwoPortStandaloneReport,
} from '../../features/virtual-lab/measurementEngine';
import {
  downloadEngineeringReportCsv,
  printEngineeringReport,
} from '../../features/virtual-lab/reportExport';
import { buildSimulationExplanation } from '../../features/virtual-lab/learningExperience';
import type {
  OutputBannerKind,
  SimulationLifecyclePhase,
} from '../../features/virtual-lab/outputLifecycle';
import { handleRovingTabKeyDown } from '../../utils/a11y';
import { MeasurementsAnalysisView } from './MeasurementsAnalysisView';
import { RfAnalysisPanel } from './RfAnalysisPanel';
import { FrequencyDomainPlot, TimeDomainPlot } from './SimulationCharts';
import { SimulationExplanationCallout } from './SimulationExplanationCallout';

const TIMEBASE_OPTIONS_MS_PER_DIV = [0.5, 1, 2, 4, 5, 10, 20, 50] as const;
const VERTICAL_SCALE_OPTIONS_V_PER_DIV = [0.2, 0.5, 1, 2, 5] as const;
const WINDOW_OPTIONS: Array<{ value: SignalWindowFunction; label: string }> = [
  { value: 'hann', label: 'Hann' },
  { value: 'hamming', label: 'Hamming' },
  { value: 'rectangular', label: 'Rect' },
];

const TRIGGER_BADGE_MAP = {
  triggered: {
    label: "TRIG'D",
    className:
      'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  },
  waiting: {
    label: 'WAIT',
    className:
      'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  },
  'free-run': {
    label: 'FREE',
    className:
      'border-[var(--ml-border-strong)] bg-[var(--ml-bg-subtle)] text-[var(--ml-text-muted)]',
  },
  captured: {
    label: 'CAPTURED',
    className:
      'border-[var(--ml-accent)]/40 bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]',
  },
} as const;

interface OutputPanelProps {
  activeTab: VirtualLabOutputTab;
  isExpanded: boolean;
  messages: VirtualLabMessage[];
  simulationResult: VirtualLabSimulationResult | null;
  selectedProbeNodeId: string | null;
  scopeFrame?: OscilloscopeWindowFrame | null;
  oscControls?: OscilloscopeControlState;
  onUpdateOscControls?: (patch: Partial<OscilloscopeControlState>) => void;
  onSetSweepMode?: (mode: TriggerSweepMode) => void;
  onArmSingleTrigger?: () => void;
  liveSpectrumFrame?: LiveSpectrumFrame | null;
  specControls?: SpectrumControlState;
  onUpdateSpecControls?: (patch: Partial<SpectrumControlState>) => void;
  isStale?: boolean;
  isUpdating?: boolean;
  errorMessage?: string | null;
  lifecyclePhase?: SimulationLifecyclePhase;
  bannerKind?: OutputBannerKind;
  suppressPlots?: boolean;
  onHidePanel?: () => void;
  onRunSimulation?: () => void;
  components?: readonly VirtualComponentInstance[];
  connections?: readonly VirtualConnection[];
  experimentId?: string | null;
  experimentName?: string | null;
  studentConclusion?: string;
  onSelectProbeNode: (nodeId: string) => void;
  onSelectTab: (tab: VirtualLabOutputTab) => void;
  onToggleExpand: () => void;
  onClearMessages: () => void;
  learningMode?: LearningMode;
}

const OUTPUT_TABS: Array<{
  id: VirtualLabOutputTab;
  label: string;
  icon: typeof Activity;
}> = [
  { id: 'time-domain', label: 'Time Domain', icon: Activity },
  { id: 'frequency-domain', label: 'Frequency Domain', icon: BarChart3 },
  { id: 'measurements', label: 'Measurements', icon: Gauge },
  { id: 'rf-analysis', label: 'RF / Smith', icon: Compass },
  { id: 'messages', label: 'Messages', icon: MessageSquare },
];

export function OutputPanel({
  activeTab,
  isExpanded,
  messages,
  simulationResult,
  selectedProbeNodeId,
  scopeFrame = null,
  oscControls,
  onUpdateOscControls,
  onSetSweepMode,
  onArmSingleTrigger,
  liveSpectrumFrame = null,
  specControls,
  onUpdateSpecControls,
  isStale = false,
  isUpdating = false,
  errorMessage = null,
  lifecyclePhase,
  bannerKind = 'none',
  suppressPlots = false,
  onHidePanel,
  onRunSimulation,
  components,
  connections,
  experimentId = null,
  experimentName = null,
  studentConclusion = '',
  onSelectProbeNode,
  onSelectTab,
  onToggleExpand,
  onClearMessages,
  learningMode = 'beginner',
}: OutputPanelProps) {
  const [compareInput, setCompareInput] = useState(true);
  const [spectrumScaleOverride, setSpectrumScaleOverride] =
    useState<SpectrumDisplayScale | null>(null);
  const [spanOverrideHz, setSpanOverrideHz] = useState<number | null>(null);

  const warningCount = messages.filter((m) => m.severity !== 'info').length;
  const hasValidResult =
    !suppressPlots &&
    simulationResult !== null &&
    simulationResult.status === 'ok' &&
    simulationResult.nodeOrder.length > 0;
  const showStaleOverlay = isStale || isUpdating;
  const isResetBar =
    (bannerKind === 'reset' || lifecyclePhase === 'reset') && !isExpanded;

  const activeNode = useMemo(() => {
    if (!hasValidResult || !simulationResult) return null;
    if (selectedProbeNodeId && simulationResult.nodeOutputs[selectedProbeNodeId]) {
      return simulationResult.nodeOutputs[selectedProbeNodeId];
    }
    const fallbackId = simulationResult.nodeOrder[simulationResult.nodeOrder.length - 1];
    return fallbackId ? simulationResult.nodeOutputs[fallbackId] : null;
  }, [hasValidResult, selectedProbeNodeId, simulationResult]);

  const simulationExplanation = useMemo(
    () =>
      buildSimulationExplanation({
        activeNode,
        components: components ?? [],
        connections: connections ?? [],
        simulationResult,
      }),
    [activeNode, components, connections, simulationResult]
  );

  const effectiveScale: SpectrumDisplayScale =
    specControls?.scale ?? spectrumScaleOverride ?? activeNode?.analyzerScale ?? 'db';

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

  const requestedSpanHz = specControls?.spanHz ?? spanOverrideHz;
  const effectiveSpanHz = requestedSpanHz
    ? Math.min(requestedSpanHz, simulationResult?.config.nyquistHz ?? 8192)
    : defaultSpanHz;

  const activeSpectrum = useMemo(() => {
    if (!activeNode) return null;
    if (liveSpectrumFrame && liveSpectrumFrame.sourceNodeId === activeNode.componentId) {
      return liveSpectrumFrame.spectrum;
    }
    return activeNode.spectrum;
  }, [activeNode, liveSpectrumFrame]);

  const activeNoiseFloorDb =
    liveSpectrumFrame && activeNode && liveSpectrumFrame.sourceNodeId === activeNode.componentId
      ? liveSpectrumFrame.noiseFloorDb
      : null;

  const handleChangeSpan = (nextHz: number) => {
    if (onUpdateSpecControls) {
      onUpdateSpecControls({ spanHz: nextHz });
    } else {
      setSpanOverrideHz(nextHz);
    }
  };

  const handleToggleScale = () => {
    const next: SpectrumDisplayScale = effectiveScale === 'db' ? 'linear' : 'db';
    if (onUpdateSpecControls) {
      onUpdateSpecControls({ scale: next });
    } else {
      setSpectrumScaleOverride(next);
    }
  };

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

  if (isResetBar) {
    return (
      <section
        aria-label="Output and measurement area"
        className="flex flex-wrap items-center justify-between gap-2 shrink-0 border-t border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] px-3 py-2 sm:px-4"
      >
        <div role="status" className="flex items-center gap-2 min-w-0 text-[13px] text-[var(--ml-text-primary)]">
          <Info className="h-4 w-4 shrink-0 text-[var(--ml-accent-text)]" aria-hidden="true" />
          <span className="truncate font-medium">
            Simulation was reset and results were cleared.
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {onRunSimulation && (
            <button
              type="button"
              onClick={onRunSimulation}
              className="inline-flex min-h-[32px] items-center rounded-md border border-[var(--ml-accent)]/60 bg-[var(--ml-accent-soft)] px-2.5 text-xs font-semibold text-[var(--ml-accent-text)] hover:bg-[var(--ml-accent)]/20 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--ml-accent)]"
            >
              Run / Play
            </button>
          )}
          <button
            type="button"
            onClick={onToggleExpand}
            className="inline-flex min-h-[32px] items-center rounded-md border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-2.5 text-xs font-medium text-[var(--ml-text-body)] hover:text-[var(--ml-text-primary)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--ml-accent)]"
          >
            Show panel
          </button>
          {onHidePanel && (
            <button
              type="button"
              onClick={onHidePanel}
              aria-label="Hide simulation reset notice"
              className="inline-flex min-h-[32px] items-center rounded-md px-2 text-xs font-medium text-[var(--ml-text-muted)] hover:bg-[var(--ml-bg-surface)] hover:text-[var(--ml-text-primary)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--ml-accent)]"
            >
              Hide
            </button>
          )}
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Output and measurement area"
      className="flex flex-col shrink-0 border-t border-[var(--ml-border)] bg-[var(--ml-bg-surface)]"
    >
      {/* Header / tab bar */}
      <div className="flex items-start sm:items-center justify-between gap-2 px-2.5 sm:px-3 border-b border-[var(--ml-border-subtle)] min-h-[42px]">
        <div
          role="tablist"
          aria-label="Output views"
          className="min-w-0 flex-1 flex flex-wrap items-center gap-0.5"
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
                className={`relative inline-flex min-h-[42px] items-center gap-1.5 px-2.5 sm:px-3 text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--ml-accent)] ${
                  active
                    ? 'text-[var(--ml-accent-text)]'
                    : 'text-[var(--ml-text-muted)] hover:text-[var(--ml-text-primary)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
                {showCount && (
                  <span
                    className={`font-mono text-xs tabular-nums ${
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

        <div className="flex items-center gap-1.5 shrink-0 pt-1 sm:pt-0">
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
                className="ml-select !min-h-[32px] !py-0.5 !pl-2 !pr-6 !text-xs !rounded-md max-w-[175px]"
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
                    className={`inline-flex min-h-[30px] items-center rounded-md border px-2 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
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
                    onChange={(e) => handleChangeSpan(Number(e.target.value))}
                    className="ml-select !min-h-[32px] !py-0.5 !pl-2 !pr-6 !text-xs !rounded-md"
                  >
                    {spanOptions.map((hz) => (
                      <option key={hz} value={hz}>
                        {hz >= 1000 ? `${(hz / 1000).toFixed(hz % 1000 === 0 ? 0 : 1)} kHz` : `${hz} Hz`}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleToggleScale}
                    className="inline-flex min-h-[30px] items-center rounded-md border border-[var(--ml-border)] px-2 font-mono text-xs font-medium text-[var(--ml-text-body)] hover:bg-[var(--ml-bg-subtle)] cursor-pointer"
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
              className="inline-flex min-h-[32px] items-center gap-1 rounded-md px-2 text-xs font-medium text-[var(--ml-text-muted)] hover:bg-[var(--ml-bg-subtle)] hover:text-[var(--ml-text-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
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
            activeTab === 'rf-analysis'
              ? 'h-[360px] sm:h-[420px] lg:max-h-[46vh]'
              : hasValidResult && activeTab !== 'messages'
              ? (oscControls && activeTab === 'time-domain') ||
                (specControls && activeTab === 'frequency-domain')
                ? 'h-[248px] sm:h-[264px] lg:max-h-[34vh]'
                : 'h-[214px] sm:h-[226px] lg:max-h-[32vh]'
              : activeTab === 'messages'
              ? 'h-[132px] sm:h-[144px] lg:max-h-[24vh]'
              : 'h-[108px] sm:h-[116px] lg:max-h-[20vh]'
          } overflow-y-auto px-2.5 py-2 sm:px-3.5`}
        >
          {/* Honest error notice when circuit or parameter validation fails (never shows stale plots as current) */}
          {(errorMessage || bannerKind === 'error') && activeTab !== 'messages' && (
            <div
              role="alert"
              className="mb-2 flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-[13px] text-rose-800 dark:text-rose-200"
            >
              <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="min-w-0 flex-1 leading-snug">
                {errorMessage ?? 'Simulation failed. Check circuit connections and component parameters, then run again.'}
              </span>
            </div>
          )}

          {/* Clear out-of-date banner when circuit changed after last valid run */}
          {bannerKind === 'stale' && activeTab !== 'rf-analysis' && activeTab !== 'messages' && (
            <div
              role="status"
              className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-[13px] text-amber-800 dark:text-amber-200"
            >
              <div className="flex items-center gap-2 min-w-0">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="font-medium">
                  Out of date — circuit changed since the last simulation run.
                </span>
              </div>
              {onRunSimulation && (
                <button
                  type="button"
                  onClick={onRunSimulation}
                  className="inline-flex min-h-[28px] items-center rounded-md border border-amber-500/50 bg-[var(--ml-bg-surface)] px-2 text-xs font-semibold text-amber-800 dark:text-amber-200 hover:bg-amber-500/15 cursor-pointer"
                >
                  Re-run
                </button>
              )}
            </div>
          )}

          {activeTab === 'time-domain' &&
            (activeNode && activeNode.primarySignal ? (
              <div className="flex min-h-full flex-col gap-1.5">
                {/* Compact Oscilloscope Control Strip */}
                {oscControls && onUpdateOscControls && (
                  <div
                    role="group"
                    aria-label="Oscilloscope controls"
                    className="flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/70 px-2.5 py-1.5 text-xs"
                  >
                    <label className="inline-flex items-center gap-1 text-[var(--ml-text-muted)]">
                      <span className="font-medium">Time</span>
                      <select
                        aria-label="Oscilloscope timebase"
                        value={oscControls.timebaseMsPerDiv}
                        onChange={(e) =>
                          onUpdateOscControls({ timebaseMsPerDiv: Number(e.target.value) })
                        }
                        className="ml-select !min-h-[28px] !py-0 !pl-1.5 !pr-5 !text-xs !rounded font-mono"
                      >
                        {TIMEBASE_OPTIONS_MS_PER_DIV.map((ms) => (
                          <option key={ms} value={ms}>
                            {ms} ms/div
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="inline-flex items-center gap-1 text-[var(--ml-text-muted)]">
                      <span className="font-medium">Scale</span>
                      <select
                        aria-label="Oscilloscope vertical scale"
                        value={oscControls.autoScaleY ? 'auto' : String(oscControls.verticalVPerDiv)}
                        onChange={(e) => {
                          if (e.target.value === 'auto') {
                            onUpdateOscControls({ autoScaleY: true });
                          } else {
                            onUpdateOscControls({
                              autoScaleY: false,
                              verticalVPerDiv: Number(e.target.value),
                            });
                          }
                        }}
                        className="ml-select !min-h-[28px] !py-0 !pl-1.5 !pr-5 !text-xs !rounded font-mono"
                      >
                        <option value="auto">Auto</option>
                        {VERTICAL_SCALE_OPTIONS_V_PER_DIV.map((v) => (
                          <option key={v} value={String(v)}>
                            {v} V/div
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="inline-flex items-center gap-1 text-[var(--ml-text-muted)]">
                      <span className="font-medium">Trig</span>
                      <input
                        type="number"
                        step={0.1}
                        aria-label="Trigger level in volts"
                        value={oscControls.triggerLevelV}
                        onChange={(e) => {
                          const parsed = Number.parseFloat(e.target.value);
                          if (Number.isFinite(parsed)) {
                            onUpdateOscControls({ triggerLevelV: parsed });
                          }
                        }}
                        className="ml-input !min-h-[28px] !w-[62px] !py-0 !px-1.5 !text-xs !rounded font-mono tabular-nums"
                      />
                      <span className="font-mono text-xs">V</span>
                    </label>

                    <button
                      type="button"
                      aria-label={`Trigger edge: ${oscControls.triggerEdge}`}
                      title="Toggle trigger edge"
                      onClick={() =>
                        onUpdateOscControls({
                          triggerEdge: oscControls.triggerEdge === 'rising' ? 'falling' : 'rising',
                        })
                      }
                      className="inline-flex min-h-[28px] items-center rounded border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-2 font-mono text-xs font-medium text-[var(--ml-text-body)] hover:bg-[var(--ml-bg-subtle)] cursor-pointer"
                    >
                      {oscControls.triggerEdge === 'rising' ? '↑ Rise' : '↓ Fall'}
                    </button>

                    {onSetSweepMode && (
                      <label className="inline-flex items-center gap-1 text-[var(--ml-text-muted)]">
                        <span className="font-medium">Mode</span>
                        <select
                          aria-label="Trigger sweep mode"
                          value={oscControls.sweepMode}
                          onChange={(e) => onSetSweepMode(e.target.value as TriggerSweepMode)}
                          className="ml-select !min-h-[28px] !py-0 !pl-1.5 !pr-5 !text-xs !rounded font-mono"
                        >
                          <option value="auto">Auto</option>
                          <option value="normal">Normal</option>
                          <option value="single">Single</option>
                        </select>
                      </label>
                    )}

                    {oscControls.sweepMode === 'single' && onArmSingleTrigger && (
                      <button
                        type="button"
                        onClick={onArmSingleTrigger}
                        className={`inline-flex min-h-[28px] items-center rounded border px-2 font-mono text-xs font-semibold cursor-pointer transition-colors ${
                          oscControls.singleArmed
                            ? 'border-amber-500/50 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            : 'border-[var(--ml-accent)]/50 bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)] hover:brightness-95'
                        }`}
                      >
                        {oscControls.singleArmed ? 'Armed…' : 'Arm'}
                      </button>
                    )}

                    {scopeFrame && (
                      <span
                        aria-live="polite"
                        className={`ml-auto inline-flex items-center rounded border px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ${
                          TRIGGER_BADGE_MAP[scopeFrame.triggerStatus].className
                        }`}
                      >
                        {TRIGGER_BADGE_MAP[scopeFrame.triggerStatus].label}
                      </span>
                    )}
                  </div>
                )}

                <div className="h-[175px] sm:h-[188px] shrink-0">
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
                    overridePrimarySamples={scopeFrame?.primarySamples}
                    overrideSecondarySamples={
                      scopeFrame
                        ? activeNode.scopeCapture?.ch2 || compareInput
                          ? scopeFrame.secondarySamples
                          : null
                        : undefined
                    }
                    overrideWindowStartMs={scopeFrame?.windowStartMs}
                    overrideWindowDurationMs={scopeFrame?.windowDurationMs}
                    verticalVPerDiv={oscControls?.verticalVPerDiv}
                    autoScaleY={oscControls?.autoScaleY ?? true}
                    triggerLevelV={oscControls ? oscControls.triggerLevelV : null}
                    triggerEdge={oscControls?.triggerEdge ?? 'rising'}
                    isStale={showStaleOverlay}
                  />
                </div>
                <p className="truncate text-xs text-[var(--ml-text-muted)]">
                  {activeNode.modelNote}
                  {scopeFrame ? ` · Window ${scopeFrame.windowDurationMs.toFixed(1)} ms (${scopeFrame.windowSampleCount} pts)` : ''}
                </p>
                {simulationExplanation && (
                  <SimulationExplanationCallout
                    data={simulationExplanation}
                    learningMode={learningMode}
                  />
                )}
              </div>
            ) : (
              <div className="flex h-full flex-col sm:flex-row items-center justify-center gap-2 sm:gap-3 rounded-xl border border-dashed border-[var(--ml-border-strong)] bg-[var(--ml-bg-plot)] px-4 py-3 text-center sm:text-left">
                <Activity className="h-4.5 w-4.5 shrink-0 text-[var(--ml-text-muted)]" aria-hidden="true" />
                <div className="min-w-0">
                  <div className="text-[13.5px] font-semibold text-[var(--ml-text-primary)]">
                    No current waveform results
                  </div>
                  <p className="mt-0.5 max-w-xl text-xs leading-relaxed text-[var(--ml-text-muted)]">
                    {suppressPlots && bannerKind === 'error'
                      ? 'Previous plots are hidden until the error above is resolved and the simulation succeeds.'
                      : 'Wire a circuit and press Run / Play to inspect time-domain waveforms.'}
                  </p>
                </div>
              </div>
            ))}

          {activeTab === 'frequency-domain' &&
            (activeNode && activeSpectrum ? (
              <div className="flex min-h-full flex-col gap-1.5">
                {/* Compact Spectrum Analyzer Control Strip */}
                {specControls && onUpdateSpecControls && (
                  <div
                    role="group"
                    aria-label="Spectrum analyzer controls"
                    className="flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/70 px-2.5 py-1.5 text-xs"
                  >
                    <label className="inline-flex items-center gap-1 text-[var(--ml-text-muted)]">
                      <span className="font-medium">Window</span>
                      <select
                        aria-label="FFT window function"
                        value={specControls.windowFunction}
                        onChange={(e) =>
                          onUpdateSpecControls({
                            windowFunction: e.target.value as SignalWindowFunction,
                          })
                        }
                        className="ml-select !min-h-[28px] !py-0 !pl-1.5 !pr-5 !text-xs !rounded font-mono"
                      >
                        {WINDOW_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="inline-flex items-center gap-1 text-[var(--ml-text-muted)]">
                      <span className="font-medium">Refresh</span>
                      <select
                        aria-label="Spectrum refresh interval"
                        value={specControls.refreshIntervalMs}
                        onChange={(e) =>
                          onUpdateSpecControls({
                            refreshIntervalMs: Number(e.target.value) as SpectrumRefreshIntervalMs,
                          })
                        }
                        className="ml-select !min-h-[28px] !py-0 !pl-1.5 !pr-5 !text-xs !rounded font-mono"
                      >
                        {SPECTRUM_REFRESH_INTERVALS_MS.map((ms) => (
                          <option key={ms} value={ms}>
                            {ms >= 1000 ? `${ms / 1000} s` : `${ms} ms`}
                          </option>
                        ))}
                      </select>
                    </label>

                    {activeNoiseFloorDb !== null && (
                      <span className="ml-auto font-mono text-xs tabular-nums text-[var(--ml-text-muted)]">
                        Noise floor:{' '}
                        <strong className="text-[var(--ml-text-primary)]">
                          {activeNoiseFloorDb.toFixed(1)} dBV
                        </strong>
                      </span>
                    )}
                  </div>
                )}

                <div className="h-[175px] sm:h-[188px] shrink-0">
                  <FrequencyDomainPlot
                    spectrum={activeSpectrum}
                    scale={effectiveScale}
                    spanHz={effectiveSpanHz}
                    label={activeNode.componentName}
                    noiseFloorDb={activeNoiseFloorDb}
                    isStale={showStaleOverlay}
                  />
                </div>
                <p className="truncate text-xs text-[var(--ml-text-muted)]">
                  FFT size N = {activeSpectrum.fftSize} · Δf ={' '}
                  {activeSpectrum.dfHz.toFixed(2)} Hz · Nyquist ={' '}
                  {activeSpectrum.nyquistHz} Hz · Window: {activeSpectrum.windowFunction}
                </p>
                {simulationExplanation && (
                  <SimulationExplanationCallout
                    data={simulationExplanation}
                    learningMode={learningMode}
                  />
                )}
              </div>
            ) : (
              <div className="flex h-full flex-col sm:flex-row items-center justify-center gap-2 sm:gap-3 rounded-xl border border-dashed border-[var(--ml-border-strong)] bg-[var(--ml-bg-plot)] px-4 py-3 text-center sm:text-left">
                <BarChart3 className="h-4.5 w-4.5 shrink-0 text-[var(--ml-text-muted)]" aria-hidden="true" />
                <div className="min-w-0">
                  <div className="text-[13.5px] font-semibold text-[var(--ml-text-primary)]">
                    No current spectrum results
                  </div>
                  <p className="mt-0.5 max-w-xl text-xs leading-relaxed text-[var(--ml-text-muted)]">
                    {suppressPlots && bannerKind === 'error'
                      ? 'Previous spectrum plots are hidden until the error above is resolved and the simulation succeeds.'
                      : 'Press Run / Play to compute single-sided FFT spectra (dBV or linear peak V) for every circuit node.'}
                  </p>
                </div>
              </div>
            ))}

          {activeTab === 'measurements' &&
            (activeNode && simulationResult ? (
              components && connections ? (
                <div className="space-y-2.5">
                  {simulationExplanation && (
                    <SimulationExplanationCallout
                      data={simulationExplanation}
                      learningMode={learningMode}
                    />
                  )}
                  <MeasurementsAnalysisView
                    simulationResult={simulationResult}
                    activeNodeId={activeNode.componentId}
                    components={components}
                    connections={connections}
                    experimentId={experimentId}
                    experimentName={experimentName}
                    studentConclusion={studentConclusion}
                  />
                </div>
              ) : (
                <div className="space-y-1.5">
                  <p className="text-xs text-[var(--ml-text-muted)]">
                    Derived numerically from <strong className="text-[var(--ml-text-primary)]">{activeNode.componentName}</strong> ({activeNode.primarySignal?.sampleCount ?? 0} samples at fs = {simulationResult.config.sampleRateHz} Hz). Normalized power (V², no impedance assumed).
                  </p>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[460px] border-collapse text-left text-[13px]">
                      <thead>
                        <tr className="border-b border-[var(--ml-border)] text-[var(--ml-text-muted)]">
                          <th className="py-1.5 pr-3 font-medium">Metric</th>
                          <th className="py-1.5 pr-3 font-medium">Value</th>
                          <th className="py-1.5 pr-3 font-medium">Unit</th>
                          <th className="py-1.5 font-medium">Basis</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--ml-border-subtle)]">
                        {measurementRows.map((row) => (
                          <tr key={row.metric}>
                            <td className="py-1.5 pr-3 font-medium text-[var(--ml-text-secondary)]">
                              {row.metric}
                            </td>
                            <td className="py-1.5 pr-3 font-mono font-semibold tabular-nums text-[var(--ml-text-primary)]">
                              {row.value}
                            </td>
                            <td className="py-1.5 pr-3 font-mono text-[var(--ml-text-muted)]">
                              {row.unit}
                            </td>
                            <td className="py-1.5 text-[var(--ml-text-muted)]">{row.note}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )
            ) : (
              <div className="flex h-full flex-col sm:flex-row items-center justify-center gap-2 sm:gap-3 rounded-xl border border-dashed border-[var(--ml-border-strong)] bg-[var(--ml-bg-plot)] px-4 py-3 text-center sm:text-left">
                <Gauge className="h-4.5 w-4.5 shrink-0 text-[var(--ml-text-muted)]" aria-hidden="true" />
                <div className="min-w-0">
                  <div className="text-[13.5px] font-semibold text-[var(--ml-text-primary)]">
                    No measurements available
                  </div>
                  <p className="mt-0.5 max-w-xl text-xs leading-relaxed text-[var(--ml-text-muted)]">
                    {suppressPlots && bannerKind === 'error'
                      ? 'Measurements are hidden until the error above is resolved and the simulation succeeds.'
                      : 'Run / Play to compute RMS, peak-to-peak, power, dominant frequency, occupied bandwidth, and SNR/modulation metrics.'}
                  </p>
                </div>
              </div>
            ))}

          {activeTab === 'rf-analysis' && (
            <RfAnalysisPanel
              learningMode={learningMode}
              selectedComponent={
                components?.find((c) => c.id === (selectedProbeNodeId ?? activeNode?.componentId)) ??
                null
              }
              onExportCsv={(rfData: RfAnalysisReportData) => {
                if (simulationResult && activeNode && components && connections) {
                  const nodePerf = analyzeSimulationNode(
                    simulationResult,
                    components,
                    connections,
                    activeNode.componentId
                  );
                  if (nodePerf) {
                    downloadEngineeringReportCsv(
                      buildEngineeringReport({
                        simulation: simulationResult,
                        components,
                        analysis: nodePerf,
                        experimentId,
                        experimentName,
                        studentConclusion,
                        rfAnalysis: rfData,
                      })
                    );
                    return;
                  }
                }
                downloadEngineeringReportCsv(buildRfStandaloneEngineeringReport(rfData));
              }}
              onPrintReport={(rfData: RfAnalysisReportData) => {
                if (simulationResult && activeNode && components && connections) {
                  const nodePerf = analyzeSimulationNode(
                    simulationResult,
                    components,
                    connections,
                    activeNode.componentId
                  );
                  if (nodePerf) {
                    printEngineeringReport(
                      buildEngineeringReport({
                        simulation: simulationResult,
                        components,
                        analysis: nodePerf,
                        experimentId,
                        experimentName,
                        studentConclusion,
                        rfAnalysis: rfData,
                      })
                    );
                    return;
                  }
                }
                printEngineeringReport(buildRfStandaloneEngineeringReport(rfData));
              }}
              onExportTransmissionLineCsv={(tlData: TransmissionLineReportData) => {
                if (simulationResult && activeNode && components && connections) {
                  const nodePerf = analyzeSimulationNode(
                    simulationResult,
                    components,
                    connections,
                    activeNode.componentId
                  );
                  if (nodePerf) {
                    downloadEngineeringReportCsv(
                      buildEngineeringReport({
                        simulation: simulationResult,
                        components,
                        analysis: nodePerf,
                        experimentId,
                        experimentName,
                        studentConclusion,
                        transmissionLine: tlData,
                      })
                    );
                    return;
                  }
                }
                downloadEngineeringReportCsv(buildTransmissionLineStandaloneReport(tlData));
              }}
              onPrintTransmissionLineReport={(tlData: TransmissionLineReportData) => {
                if (simulationResult && activeNode && components && connections) {
                  const nodePerf = analyzeSimulationNode(
                    simulationResult,
                    components,
                    connections,
                    activeNode.componentId
                  );
                  if (nodePerf) {
                    printEngineeringReport(
                      buildEngineeringReport({
                        simulation: simulationResult,
                        components,
                        analysis: nodePerf,
                        experimentId,
                        experimentName,
                        studentConclusion,
                        transmissionLine: tlData,
                      })
                    );
                    return;
                  }
                }
                printEngineeringReport(buildTransmissionLineStandaloneReport(tlData));
              }}
              onExportTwoPortCsv={(tpData: TwoPortReportData) => {
                if (simulationResult && activeNode && components && connections) {
                  const nodePerf = analyzeSimulationNode(
                    simulationResult,
                    components,
                    connections,
                    activeNode.componentId
                  );
                  if (nodePerf) {
                    downloadEngineeringReportCsv(
                      buildEngineeringReport({
                        simulation: simulationResult,
                        components,
                        analysis: nodePerf,
                        experimentId,
                        experimentName,
                        studentConclusion,
                        twoPortSParameters: tpData,
                      })
                    );
                    return;
                  }
                }
                downloadEngineeringReportCsv(buildTwoPortStandaloneReport(tpData));
              }}
              onPrintTwoPortReport={(tpData: TwoPortReportData) => {
                if (simulationResult && activeNode && components && connections) {
                  const nodePerf = analyzeSimulationNode(
                    simulationResult,
                    components,
                    connections,
                    activeNode.componentId
                  );
                  if (nodePerf) {
                    printEngineeringReport(
                      buildEngineeringReport({
                        simulation: simulationResult,
                        components,
                        analysis: nodePerf,
                        experimentId,
                        experimentName,
                        studentConclusion,
                        twoPortSParameters: tpData,
                      })
                    );
                    return;
                  }
                }
                printEngineeringReport(buildTwoPortStandaloneReport(tpData));
              }}
            />
          )}

          {activeTab === 'messages' && (
            <div className="space-y-2">
              {messages.length === 0 ? (
                <div className="flex h-[108px] items-center justify-center text-[13px] text-[var(--ml-text-muted)]">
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
                          className={`mt-0.5 h-4 w-4 shrink-0 ${colorClass}`}
                          aria-hidden="true"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <span className="text-[13px] font-semibold text-[var(--ml-text-primary)]">
                              {msg.title}
                            </span>
                            <span className="font-mono text-xs tabular-nums text-[var(--ml-text-muted)]">
                              {msg.timestamp}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--ml-text-muted)]">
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
