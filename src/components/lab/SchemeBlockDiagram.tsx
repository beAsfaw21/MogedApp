import { ArrowRight, Crosshair } from 'lucide-react';
import type {
  BlockDiagramNode,
  ModulationSchemeLabConfig,
  ProbeNodeId,
  ProbeSignalData,
} from '../../simulation-engine/modulationSchemeLab';

interface SchemeBlockDiagramProps {
  config: ModulationSchemeLabConfig;
  nodes: BlockDiagramNode[];
  probes: Record<ProbeNodeId, ProbeSignalData>;
  activeProbe: ProbeNodeId;
  onSelectProbe: (probe: ProbeNodeId) => void;
  compactMobileMode?: boolean;
}

function buildMiniSparklinePath(samples: readonly number[], w: number, h: number): string {
  const count = Math.min(samples.length, 240);
  if (count < 2) return '';
  let maxAbs = 1e-6;
  for (let i = 0; i < count; i++) {
    const a = Math.abs(samples[i]);
    if (a > maxAbs) maxAbs = a;
  }
  const pts: string[] = [];
  const step = Math.max(1, Math.floor(count / 48));
  for (let i = 0; i < count; i += step) {
    const x = (i / (count - 1)) * w;
    const y = h / 2 - (samples[i] / maxAbs) * (h * 0.38);
    pts.push(`${pts.length === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return pts.join(' ');
}

function getAuxiliaryFeedLabel(
  nodeId: string,
  config: ModulationSchemeLabConfig
): string | null {
  if (nodeId === 'mod-pre' && config.scheme === 'am') {
    return config.implementation === 'square-law'
      ? `x(t) = Ac cos(ωct) + md(t)`
      : `gp(t) @ fc = ${config.carrierFreqHz} Hz`;
  }
  if (nodeId === 'mod-out') {
    if (config.scheme === 'am') {
      return `BPF @ fc = ${config.carrierFreqHz} Hz`;
    }
    if (config.scheme === 'dsb-sc') {
      return `Carrier cos(2π·${config.carrierFreqHz}t + ${config.carrierPhaseDeg}°)`;
    }
    if (config.scheme === 'ssb' && config.implementation === 'phasing-method') {
      return `Quadrature Carriers cos/sin(ωct)`;
    }
    if (config.scheme === 'ssb' && config.implementation === 'filter-method') {
      return `${config.ssbSideband.toUpperCase()} Sideband BPF`;
    }
    if (config.scheme === 'nbfm' || config.scheme === 'wbfm') {
      return config.implementation === 'armstrong-multiplier'
        ? `Multiplier ×${config.wbfmMultiplierN}`
        : `VCO Carrier fc = ${config.carrierFreqHz} Hz`;
    }
    if (config.scheme === 'pm') {
      return `Carrier fc = ${config.carrierFreqHz} Hz`;
    }
  }
  if (nodeId === 'demod-core') {
    if (
      config.demodulator === 'coherent-detector' ||
      config.demodulator === 'coherent-product' ||
      config.demodulator === 'phase-discriminator'
    ) {
      const fLo = config.freqErrorEnabled
        ? config.carrierFreqHz + (config.freqErrorHz ?? 0)
        : config.loFreqHz;
      const phiLo = config.phaseErrorEnabled
        ? config.carrierPhaseDeg + (config.phaseErrorDeg ?? 0)
        : config.loPhaseDeg;
      return `LO: ${fLo} Hz, ${phiLo}°`;
    }
    if (config.demodulator === 'envelope-detector') {
      return `τ = RC = ${config.envelopeRcMs.toFixed(1)} ms`;
    }
    if (config.demodulator === 'pll-fm-demod') {
      return `VCO Feedback Loop`;
    }
  }
  return null;
}

export function SchemeBlockDiagram({
  config,
  nodes,
  probes,
  activeProbe,
  onSelectProbe,
  compactMobileMode = false,
}: SchemeBlockDiagramProps) {
  return (
    <div className="ml-card rounded-2xl border p-4 sm:p-5 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="ml-h3">Interactive Communication System Block Diagram</h3>
          <p className="ml-label mt-0.5">
            Click any block below to move the signal probe and inspect its live time waveform and spectrum.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 text-xs font-mono text-[var(--ml-accent-text)]">
          <Crosshair className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Active Probe: {probes[activeProbe].shortLabel}</span>
        </div>
      </div>

      {/* Horizontal Flow Grid on Desktop / Snap Scroller on Mobile */}
      <div
        className={
          compactMobileMode
            ? 'flex items-stretch gap-2 overflow-x-auto pb-1.5 no-scrollbar snap-x snap-mandatory'
            : 'grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5 lg:gap-2'
        }
        role="group"
        aria-label="Communication system block diagram stages"
      >
        {nodes.map((node, index) => {
          const probeId = node.probeId ?? 'modulated';
          const isProbed = activeProbe === probeId;
          const probeData = probes[probeId];
          const auxLabel = getAuxiliaryFeedLabel(node.id, config);
          const sparkPath = buildMiniSparklinePath(probeData.samples, 110, 28);

          return (
            <div
              key={node.id}
              className={`flex items-stretch gap-1.5 ${
                compactMobileMode ? 'min-w-[205px] snap-start shrink-0' : 'min-w-0'
              }`}
            >
              <button
                type="button"
                aria-pressed={isProbed}
                onClick={() => onSelectProbe(probeId)}
                className={`group flex flex-1 flex-col justify-between rounded-xl border p-3 text-left transition-all cursor-pointer min-w-0 ${
                  isProbed
                    ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)] ring-1 ring-[var(--ml-accent)]/35'
                    : 'ml-panel border-[var(--ml-border)] hover:border-[var(--ml-border-strong)]'
                }`}
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[var(--ml-text-muted)]">
                    <span>
                      0{index + 1} · {node.role === 'source' ? 'TX IN' : node.role === 'output' ? 'RX OUT' : node.role.toUpperCase()}
                    </span>
                    <span
                      className={`font-semibold whitespace-nowrap ${
                        isProbed ? 'text-[var(--ml-accent-text)]' : 'text-[var(--ml-text-muted)]'
                      }`}
                    >
                      {isProbed ? 'Probing' : 'Probe'}
                    </span>
                  </div>

                  <div className="font-display text-sm font-semibold text-[var(--ml-text-primary)] leading-snug">
                    {node.title}
                  </div>
                  <div className="text-xs text-[var(--ml-text-muted)] leading-snug">
                    {node.subtitle}
                  </div>
                </div>

                {/* Live Mini Waveform Preview + Auxiliary Feed */}
                <div className="mt-2.5 space-y-1.5">
                  <div className="ml-plot rounded-lg border px-2 py-1">
                    <svg
                      viewBox="0 0 110 28"
                      className="h-7 w-full"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                    >
                      <line
                        x1="0"
                        y1="14"
                        x2="110"
                        y2="14"
                        stroke="currentColor"
                        strokeOpacity="0.14"
                        strokeWidth="1"
                      />
                      {sparkPath && (
                        <path
                          d={sparkPath}
                          fill="none"
                          stroke={isProbed ? 'var(--ml-accent)' : 'var(--ml-indigo)'}
                          strokeWidth="1.5"
                        />
                      )}
                    </svg>
                  </div>

                  <div className="flex items-center justify-between gap-1 text-[11px] font-mono text-[var(--ml-text-secondary)]">
                    <span className="truncate">{node.formula}</span>
                    {auxLabel && (
                      <span className="truncate text-[10px] text-[var(--ml-text-muted)]" title={auxLabel}>
                        + {auxLabel}
                      </span>
                    )}
                  </div>
                </div>
              </button>

              {index < nodes.length - 1 && (
                <div
                  className="hidden lg:flex items-center justify-center text-[var(--ml-text-muted)] shrink-0"
                  aria-hidden="true"
                >
                  <ArrowRight className="h-4 w-4" />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
