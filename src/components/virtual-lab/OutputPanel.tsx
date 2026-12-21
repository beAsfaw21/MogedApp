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
import { handleRovingTabKeyDown } from '../../utils/a11y';

interface OutputPanelProps {
  activeTab: VirtualLabOutputTab;
  isExpanded: boolean;
  messages: VirtualLabMessage[];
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

const MEASUREMENT_SLOTS = [
  { metric: 'RMS Voltage', unit: 'V', note: 'Time-domain probe' },
  { metric: 'Peak-to-Peak Amplitude', unit: 'Vpp', note: 'Time-domain probe' },
  { metric: 'Dominant Frequency', unit: 'Hz', note: 'Spectrum analyzer' },
  { metric: 'Occupied Bandwidth', unit: 'Hz', note: 'Spectrum analyzer' },
  { metric: 'Estimated SNR', unit: 'dB', note: 'Channel probe' },
];

export function OutputPanel({
  activeTab,
  isExpanded,
  messages,
  onSelectTab,
  onToggleExpand,
  onClearMessages,
}: OutputPanelProps) {
  const warningCount = messages.filter((m) => m.severity !== 'info').length;

  return (
    <section
      aria-label="Output and measurement area"
      className="ml-card border-t border-[var(--ml-border)] flex flex-col shrink-0"
    >
      {/* Header / tab bar */}
      <div className="flex items-center justify-between gap-2 px-2.5 sm:px-4 border-b border-[var(--ml-border-subtle)] min-h-[42px]">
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
        <div className="h-[196px] sm:h-[208px] overflow-y-auto px-3.5 py-3 sm:px-4">
          {activeTab === 'time-domain' && (
            <div className="flex h-full flex-col items-center justify-center rounded-xl border border-dashed border-[var(--ml-border-strong)] bg-[var(--ml-bg-plot)] px-4 text-center">
              <Activity className="h-5 w-5 text-[var(--ml-text-muted)]" aria-hidden="true" />
              <div className="mt-2 text-sm font-semibold text-[var(--ml-text-primary)]">
                Time-Domain Waveform Area
              </div>
              <p className="mt-1 max-w-md text-xs leading-relaxed text-[var(--ml-text-muted)]">
                No waveform data is displayed yet. Oscilloscope traces will render here once circuit connections and the numerical simulation engine are implemented.
              </p>
            </div>
          )}

          {activeTab === 'frequency-domain' && (
            <div className="flex h-full flex-col items-center justify-center rounded-xl border border-dashed border-[var(--ml-border-strong)] bg-[var(--ml-bg-plot)] px-4 text-center">
              <BarChart3 className="h-5 w-5 text-[var(--ml-text-muted)]" aria-hidden="true" />
              <div className="mt-2 text-sm font-semibold text-[var(--ml-text-primary)]">
                Frequency-Domain Spectrum Area
              </div>
              <p className="mt-1 max-w-md text-xs leading-relaxed text-[var(--ml-text-muted)]">
                No spectral data is displayed yet. Single-sided FFT magnitude plots will appear here when a connected circuit executes through the solver.
              </p>
            </div>
          )}

          {activeTab === 'measurements' && (
            <div className="space-y-2">
              <p className="text-xs text-[var(--ml-text-muted)]">
                Prepared readout slots. Values remain blank until a real circuit solver is connected.
              </p>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[440px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--ml-border)] text-[var(--ml-text-muted)]">
                      <th className="py-1.5 pr-3 font-medium">Metric</th>
                      <th className="py-1.5 pr-3 font-medium">Value</th>
                      <th className="py-1.5 pr-3 font-medium">Unit</th>
                      <th className="py-1.5 font-medium">Expected Source</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--ml-border-subtle)]">
                    {MEASUREMENT_SLOTS.map((slot) => (
                      <tr key={slot.metric}>
                        <td className="py-1.5 pr-3 font-medium text-[var(--ml-text-secondary)]">
                          {slot.metric}
                        </td>
                        <td className="py-1.5 pr-3 font-mono tabular-nums text-[var(--ml-text-muted)]">
                          —
                        </td>
                        <td className="py-1.5 pr-3 font-mono text-[var(--ml-text-muted)]">
                          {slot.unit}
                        </td>
                        <td className="py-1.5 text-[var(--ml-text-muted)]">{slot.note}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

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
