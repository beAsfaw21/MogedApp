import { useMemo, useState } from 'react';
import { useChartTheme } from '../../context/ThemeContext';
import type {
  ModulationSchemeLabConfig,
  ModulationSchemeLabResult,
  ProbeNodeId,
} from '../../simulation-engine/modulationSchemeLab';

interface ModulationSchemeChartsProps {
  config: ModulationSchemeLabConfig;
  result: ModulationSchemeLabResult;
  activeProbe: ProbeNodeId;
  onSelectProbe: (probe: ProbeNodeId) => void;
  compactMobileMode?: boolean;
}

type TimeSpanMs = 25 | 50 | 100;
type SpectrumSpanMode = 'auto' | 'baseband' | 'carrier' | 'wide';

export function ModulationSchemeCharts({
  config,
  result,
  activeProbe,
  onSelectProbe,
  compactMobileMode = false,
}: ModulationSchemeChartsProps) {
  const palette = useChartTheme();
  const [timeSpanMs, setTimeSpanMs] = useState<TimeSpanMs>(50);
  const [spectrumScale, setSpectrumScale] = useState<'db' | 'linear'>('db');
  const [spectrumSpanMode, setSpectrumSpanMode] = useState<SpectrumSpanMode>('auto');
  const [showAmEnvelopeOverlay, setShowAmEnvelopeOverlay] = useState(true);
  const [showErrorTrace, setShowErrorTrace] = useState(false);

  const [probeHoverIdx, setProbeHoverIdx] = useState<number | null>(null);
  const [specHoverIdx, setSpecHoverIdx] = useState<number | null>(null);
  const [cmpHoverIdx, setCmpHoverIdx] = useState<number | null>(null);

  const probe = result.probes[activeProbe];

  // Time-domain window
  const sampleCount = useMemo(() => {
    const count = Math.round((timeSpanMs / 1000) * result.sampleRateHz);
    return Math.min(result.fftSize, Math.max(64, count));
  }, [timeSpanMs, result.sampleRateHz, result.fftSize]);

  const probeStats = useMemo(() => {
    let minVal = Infinity;
    let maxVal = -Infinity;
    for (let i = 0; i < sampleCount; i++) {
      const v = probe.samples[i];
      if (v < minVal) minVal = v;
      if (v > maxVal) maxVal = v;
    }
    if (activeProbe === 'modulated' && config.scheme === 'am' && showAmEnvelopeOverlay) {
      for (let i = 0; i < sampleCount; i++) {
        const env = result.envelopeTrace[i];
        if (env > maxVal) maxVal = env;
        if (-env < minVal) minVal = -env;
      }
    }
    const absMax = Math.max(0.5, Math.abs(minVal), Math.abs(maxVal)) * 1.15;
    return { absMax };
  }, [probe.samples, sampleCount, activeProbe, config.scheme, showAmEnvelopeOverlay, result.envelopeTrace]);

  const svgW = 640;
  const svgH = 230;
  const padL = 48;
  const padR = 16;
  const padT = 18;
  const padB = 32;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const toTimeX = (idx: number) => padL + (idx / Math.max(1, sampleCount - 1)) * plotW;
  const toProbeY = (val: number) =>
    padT + plotH / 2 - (val / probeStats.absMax) * (plotH / 2);

  const probeStep = Math.max(1, Math.floor(sampleCount / 460));
  const probePath = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i < sampleCount; i += probeStep) {
      pts.push(
        `${pts.length === 0 ? 'M' : 'L'} ${toTimeX(i).toFixed(1)} ${toProbeY(probe.samples[i]).toFixed(1)}`
      );
    }
    return pts.join(' ');
  }, [probe.samples, sampleCount, probeStep, probeStats.absMax]);

  const showReceivedOverlay =
    activeProbe === 'modulated' &&
    ((config.channelAttenuationDb ?? 0) > 0 || Boolean(config.awgnEnabled));

  const rxOverlayPath = useMemo(() => {
    if (!showReceivedOverlay) return '';
    const pts: string[] = [];
    for (let i = 0; i < sampleCount; i += probeStep) {
      pts.push(
        `${pts.length === 0 ? 'M' : 'L'} ${toTimeX(i).toFixed(1)} ${toProbeY(result.received[i]).toFixed(1)}`
      );
    }
    return pts.join(' ');
  }, [showReceivedOverlay, result.received, sampleCount, probeStep, probeStats.absMax]);

  const amEnvPaths = useMemo(() => {
    if (!(activeProbe === 'modulated' && config.scheme === 'am' && showAmEnvelopeOverlay)) {
      return null;
    }
    const upper: string[] = [];
    const lower: string[] = [];
    for (let i = 0; i < sampleCount; i += probeStep) {
      const x = toTimeX(i).toFixed(1);
      const env = result.envelopeTrace[i];
      upper.push(`${upper.length === 0 ? 'M' : 'L'} ${x} ${toProbeY(env).toFixed(1)}`);
      lower.push(`${lower.length === 0 ? 'M' : 'L'} ${x} ${toProbeY(-env).toFixed(1)}`);
    }
    return { upper: upper.join(' '), lower: lower.join(' ') };
  }, [activeProbe, config.scheme, showAmEnvelopeOverlay, sampleCount, probeStep, result.envelopeTrace, probeStats.absMax]);

  // --- SPECTRUM DOMAIN ---
  const freqRange = useMemo(() => {
    const isBasebandProbe =
      activeProbe === 'message' ||
      activeProbe === 'recovered' ||
      (activeProbe === 'pre-mod' &&
        ((config.scheme === 'ssb' && config.implementation === 'phasing-method') ||
          config.scheme === 'nbfm' ||
          config.scheme === 'pm' ||
          (config.scheme === 'wbfm' && config.implementation === 'direct-vco-wideband')));

    const isWideAmPreMod = activeProbe === 'pre-mod' && config.scheme === 'am';

    if (spectrumSpanMode === 'baseband' || (spectrumSpanMode === 'auto' && isBasebandProbe)) {
      return {
        minHz: 0,
        maxHz: Math.max(360, Math.min(1200, config.messageFreqHz * 8)),
      };
    }
    if (
      spectrumSpanMode === 'wide' ||
      (spectrumSpanMode === 'auto' && (activeProbe === 'demod-raw' || isWideAmPreMod))
    ) {
      return {
        minHz: 0,
        maxHz: Math.min(result.sampleRateHz / 2, Math.max(1800, Math.round(config.carrierFreqHz * 3.4))),
      };
    }
    const halfSpan = Math.max(
      320,
      result.metrics.bandwidthHz * 1.15,
      config.messageFreqHz * 4
    );
    const minHz = Math.max(0, Math.floor((config.carrierFreqHz - halfSpan) / 50) * 50);
    const maxHz = Math.min(
      result.sampleRateHz / 2,
      Math.ceil((config.carrierFreqHz + halfSpan) / 50) * 50
    );
    return { minHz, maxHz };
  }, [
    activeProbe,
    spectrumSpanMode,
    config.scheme,
    config.implementation,
    config.messageFreqHz,
    config.carrierFreqHz,
    result.metrics.bandwidthHz,
    result.sampleRateHz,
  ]);

  const visibleSpecIndices = useMemo(() => {
    const out: number[] = [];
    for (let k = 0; k < probe.spectrumFreqsHz.length; k++) {
      const f = probe.spectrumFreqsHz[k];
      if (f >= freqRange.minHz && f <= freqRange.maxHz) {
        out.push(k);
      }
    }
    return out;
  }, [probe.spectrumFreqsHz, freqRange]);

  const maxLinSpec = useMemo(() => {
    let m = 0.2;
    for (const k of visibleSpecIndices) {
      if (probe.spectrumMagLinear[k] > m) m = probe.spectrumMagLinear[k];
    }
    return m * 1.15;
  }, [visibleSpecIndices, probe.spectrumMagLinear]);

  const minDb = -65;
  const maxDb = 8;
  const toFreqX = (f: number) =>
    padL +
    ((f - freqRange.minHz) / Math.max(1, freqRange.maxHz - freqRange.minHz)) * plotW;
  const toSpecY = (k: number) => {
    if (spectrumScale === 'db') {
      const db = Math.max(minDb, Math.min(maxDb, probe.spectrumMagDb[k]));
      return padT + ((maxDb - db) / (maxDb - minDb)) * plotH;
    }
    const lin = probe.spectrumMagLinear[k];
    return padT + plotH - (lin / maxLinSpec) * plotH;
  };

  const specPath = useMemo(() => {
    return visibleSpecIndices
      .map(
        (k, idx) =>
          `${idx === 0 ? 'M' : 'L'} ${toFreqX(probe.spectrumFreqsHz[k]).toFixed(1)} ${toSpecY(k).toFixed(1)}`
      )
      .join(' ');
  }, [visibleSpecIndices, probe.spectrumFreqsHz, probe.spectrumMagDb, probe.spectrumMagLinear, spectrumScale, freqRange, maxLinSpec]);

  // --- ORIGINAL VS RECOVERED MESSAGE COMPARISON ---
  const cmpMaxAbs = useMemo(() => {
    let m = Math.max(0.5, config.messageAmpV);
    for (let i = 0; i < sampleCount; i++) {
      const a = Math.abs(result.message[i]);
      const b = Math.abs(result.recovered[i]);
      if (a > m) m = a;
      if (b > m) m = b;
    }
    return m * 1.15;
  }, [config.messageAmpV, result.message, result.recovered, sampleCount]);

  const toCmpY = (v: number) => padT + plotH / 2 - (v / cmpMaxAbs) * (plotH / 2);

  const cmpPaths = useMemo(() => {
    const orig: string[] = [];
    const rec: string[] = [];
    const err: string[] = [];
    for (let i = 0; i < sampleCount; i += probeStep) {
      const x = toTimeX(i).toFixed(1);
      orig.push(`${orig.length === 0 ? 'M' : 'L'} ${x} ${toCmpY(result.message[i]).toFixed(1)}`);
      rec.push(`${rec.length === 0 ? 'M' : 'L'} ${x} ${toCmpY(result.recovered[i]).toFixed(1)}`);
      err.push(
        `${err.length === 0 ? 'M' : 'L'} ${x} ${toCmpY(result.recovered[i] - result.message[i]).toFixed(1)}`
      );
    }
    return { orig: orig.join(' '), rec: rec.join(' '), err: err.join(' ') };
  }, [sampleCount, probeStep, result.message, result.recovered, cmpMaxAbs]);

  const freqTicks = useMemo(() => {
    const ticks: number[] = [];
    for (let i = 0; i <= 4; i++) {
      ticks.push(
        Math.round(freqRange.minHz + ((freqRange.maxHz - freqRange.minHz) * i) / 4)
      );
    }
    return ticks;
  }, [freqRange]);

  const showCarrierMarkers =
    activeProbe === 'modulated' ||
    activeProbe === 'demod-raw' ||
    (activeProbe === 'pre-mod' &&
      (config.scheme === 'am' ||
        (config.scheme === 'ssb' && config.implementation === 'filter-method')));

  const bwLeft = Math.max(
    freqRange.minHz,
    Math.min(freqRange.maxHz, result.metrics.bandwidthStartHz)
  );
  const bwRight = Math.max(
    freqRange.minHz,
    Math.min(freqRange.maxHz, result.metrics.bandwidthEndHz)
  );

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Probe Switcher Bar + Window Controls */}
      <div className="ml-card rounded-2xl border p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="ml-h3">
              Synchronized Node Inspection: {probe.label}
            </h3>
            <p className="ml-label mt-0.5">{probe.description}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="ml-segmented" role="group" aria-label="Select inspection probe node">
              {(
                [
                  { id: 'message', label: 'm(t)' },
                  { id: 'pre-mod', label: result.probes['pre-mod'].shortLabel },
                  { id: 'modulated', label: 's(t)' },
                  { id: 'demod-raw', label: result.probes['demod-raw'].shortLabel },
                  { id: 'recovered', label: 'm̂(t)' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={activeProbe === p.id}
                  data-active={activeProbe === p.id}
                  onClick={() => onSelectProbe(p.id)}
                  className="ml-segmented-tab whitespace-nowrap"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Two Synchronized Plots: Time-Domain Probe + Frequency-Domain Spectrum */}
        <div className="grid gap-4 lg:grid-cols-2">
          {/* 1. Time-Domain Probe Plot */}
          <div className="ml-panel rounded-xl border p-3 sm:p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-semibold text-[var(--ml-text-primary)]">
                Time-Domain Waveform · {probe.shortLabel}
              </div>
              <div className="flex items-center gap-2">
                {activeProbe === 'modulated' && config.scheme === 'am' && (
                  <button
                    type="button"
                    aria-pressed={showAmEnvelopeOverlay}
                    onClick={() => setShowAmEnvelopeOverlay((v) => !v)}
                    className={`rounded-md border px-2 py-1 text-[11px] font-medium cursor-pointer transition-colors ${
                      showAmEnvelopeOverlay
                        ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]'
                        : 'border-[var(--ml-border)] text-[var(--ml-text-muted)]'
                    }`}
                  >
                    Envelope ±|e(t)|
                  </button>
                )}
                <div className="ml-segmented" role="group" aria-label="Time span">
                  {([25, 50, 100] as const).map((ms) => (
                    <button
                      key={ms}
                      type="button"
                      aria-pressed={timeSpanMs === ms}
                      data-active={timeSpanMs === ms}
                      onClick={() => setTimeSpanMs(ms)}
                      className="ml-segmented-tab !min-h-[30px] !px-2 !py-0.5 !text-[11px]"
                    >
                      {ms}ms
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className={`relative w-full ${compactMobileMode ? 'h-56' : 'h-64'} rounded-xl border ml-plot p-1.5`}>
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="h-full w-full cursor-crosshair"
                preserveAspectRatio="none"
                onMouseMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const xNorm = (e.clientX - rect.left) / rect.width;
                  const plotNorm = (xNorm * svgW - padL) / plotW;
                  const idx = Math.round(
                    Math.max(0, Math.min(1, plotNorm)) * (sampleCount - 1)
                  );
                  setProbeHoverIdx(idx);
                }}
                onMouseLeave={() => setProbeHoverIdx(null)}
                role="img"
                aria-label={`Time-domain waveform for ${probe.label}`}
              >
                {[-1, -0.5, 0, 0.5, 1].map((frac) => {
                  const val = frac * probeStats.absMax;
                  const y = toProbeY(val);
                  return (
                    <g key={frac}>
                      <line
                        x1={padL}
                        y1={y}
                        x2={padL + plotW}
                        y2={y}
                        stroke={frac === 0 ? palette.gridStrong : palette.grid}
                        strokeWidth={frac === 0 ? 1.2 : 1}
                        strokeDasharray={frac === 0 ? undefined : '3 3'}
                      />
                      <text
                        x={padL - 6}
                        y={y + 3}
                        textAnchor="end"
                        fill={palette.tick}
                        fontSize="10"
                        fontFamily="IBM Plex Mono, monospace"
                      >
                        {val.toFixed(1)}
                      </text>
                    </g>
                  );
                })}

                {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                  const tVal = frac * timeSpanMs;
                  const x = padL + frac * plotW;
                  return (
                    <g key={frac}>
                      <line
                        x1={x}
                        y1={padT}
                        x2={x}
                        y2={padT + plotH}
                        stroke={palette.grid}
                        strokeWidth="1"
                        strokeDasharray="3 3"
                      />
                      <text
                        x={x}
                        y={padT + plotH + 16}
                        textAnchor="middle"
                        fill={palette.tick}
                        fontSize="10"
                        fontFamily="IBM Plex Mono, monospace"
                      >
                        {tVal.toFixed(0)} ms
                      </text>
                    </g>
                  );
                })}

                {amEnvPaths && (
                  <>
                    <path
                      d={amEnvPaths.upper}
                      fill="none"
                      stroke={palette.traceEnvelope}
                      strokeWidth="1.7"
                      strokeDasharray="5 3"
                    />
                    <path
                      d={amEnvPaths.lower}
                      fill="none"
                      stroke={palette.traceEnvelope}
                      strokeWidth="1.4"
                      strokeDasharray="5 3"
                      opacity="0.7"
                    />
                  </>
                )}

                <path
                  d={probePath}
                  fill="none"
                  stroke={palette.tracePrimary}
                  strokeWidth="1.8"
                  opacity={showReceivedOverlay ? 0.45 : 1}
                />

                {showReceivedOverlay && rxOverlayPath && (
                  <path
                    d={rxOverlayPath}
                    fill="none"
                    stroke={palette.traceSecondary}
                    strokeWidth="1.8"
                  />
                )}

                {probeHoverIdx !== null && (
                  <>
                    <line
                      x1={toTimeX(probeHoverIdx)}
                      y1={padT}
                      x2={toTimeX(probeHoverIdx)}
                      y2={padT + plotH}
                      stroke={palette.tick}
                      strokeWidth="1"
                      strokeDasharray="3 3"
                    />
                    <circle
                      cx={toTimeX(probeHoverIdx)}
                      cy={toProbeY(probe.samples[probeHoverIdx])}
                      r="4"
                      fill={palette.tracePrimary}
                    />
                  </>
                )}

                <text
                  x={10}
                  y={padT + 10}
                  fill={palette.tick}
                  fontSize="10"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  ({probe.unit})
                </text>
              </svg>

              {probeHoverIdx !== null && (
                <div className="pointer-events-none absolute top-2 right-2 rounded-md border border-[var(--ml-border)] bg-[var(--ml-bg-surface)]/95 px-2.5 py-1 font-mono text-[11px] tabular-nums text-[var(--ml-text-primary)] shadow-sm">
                  t = {result.timeMs[probeHoverIdx].toFixed(2)} ms · {probe.shortLabel} ={' '}
                  {probe.samples[probeHoverIdx].toFixed(3)} {probe.unit}
                </div>
              )}
            </div>
          </div>

          {/* 2. Frequency-Domain Spectrum Plot */}
          <div className="ml-panel rounded-xl border p-3 sm:p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-semibold text-[var(--ml-text-primary)]">
                Frequency-Domain Spectrum · {probe.shortLabel}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <div className="ml-segmented" role="group" aria-label="Spectrum amplitude scale">
                  {(['db', 'linear'] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      aria-pressed={spectrumScale === s}
                      data-active={spectrumScale === s}
                      onClick={() => setSpectrumScale(s)}
                      className="ml-segmented-tab !min-h-[30px] !px-2 !py-0.5 !text-[11px]"
                    >
                      {s === 'db' ? 'dBV' : 'Linear'}
                    </button>
                  ))}
                </div>
                <select
                  aria-label="Frequency span mode"
                  value={spectrumSpanMode}
                  onChange={(e) => setSpectrumSpanMode(e.target.value as SpectrumSpanMode)}
                  className="ml-select !min-h-[30px] !py-0.5 !px-2 !text-[11px]"
                >
                  <option value="auto">Auto Span</option>
                  <option value="baseband">Baseband</option>
                  <option value="carrier">Carrier Band</option>
                  <option value="wide">Wideband (0–3.4fc)</option>
                </select>
              </div>
            </div>

            <div className={`relative w-full ${compactMobileMode ? 'h-56' : 'h-64'} rounded-xl border ml-plot p-1.5`}>
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="h-full w-full cursor-crosshair"
                preserveAspectRatio="none"
                onMouseMove={(e) => {
                  if (visibleSpecIndices.length === 0) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const xNorm = (e.clientX - rect.left) / rect.width;
                  const fTarget =
                    freqRange.minHz +
                    ((xNorm * svgW - padL) / plotW) * (freqRange.maxHz - freqRange.minHz);
                  let best = visibleSpecIndices[0];
                  let bestDiff = Infinity;
                  for (const k of visibleSpecIndices) {
                    const diff = Math.abs(probe.spectrumFreqsHz[k] - fTarget);
                    if (diff < bestDiff) {
                      bestDiff = diff;
                      best = k;
                    }
                  }
                  setSpecHoverIdx(best);
                }}
                onMouseLeave={() => setSpecHoverIdx(null)}
                role="img"
                aria-label={`Frequency spectrum for ${probe.label}`}
              >
                {/* Occupied Bandwidth Highlight */}
                {showCarrierMarkers && bwRight > bwLeft && (
                  <rect
                    x={toFreqX(bwLeft)}
                    y={padT}
                    width={Math.max(2, toFreqX(bwRight) - toFreqX(bwLeft))}
                    height={plotH}
                    fill={palette.bwShadeFill}
                  />
                )}

                {/* Horizontal Grid */}
                {(spectrumScale === 'db' ? [-60, -40, -20, 0] : [0.25, 0.5, 0.75, 1]).map(
                  (tick, idx) => {
                    const y =
                      spectrumScale === 'db'
                        ? padT + ((maxDb - tick) / (maxDb - minDb)) * plotH
                        : padT + plotH - tick * plotH;
                    const label =
                      spectrumScale === 'db'
                        ? `${tick}`
                        : (tick * maxLinSpec).toFixed(2);
                    return (
                      <g key={idx}>
                        <line
                          x1={padL}
                          y1={y}
                          x2={padL + plotW}
                          y2={y}
                          stroke={palette.grid}
                          strokeWidth="1"
                          strokeDasharray="3 3"
                        />
                        <text
                          x={padL - 6}
                          y={y + 3}
                          textAnchor="end"
                          fill={palette.tick}
                          fontSize="10"
                          fontFamily="IBM Plex Mono, monospace"
                        >
                          {label}
                        </text>
                      </g>
                    );
                  }
                )}

                {/* Vertical Frequency Ticks */}
                {freqTicks.map((f, idx) => (
                  <g key={idx}>
                    <line
                      x1={toFreqX(f)}
                      y1={padT}
                      x2={toFreqX(f)}
                      y2={padT + plotH}
                      stroke={palette.grid}
                      strokeWidth="1"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={toFreqX(f)}
                      y={padT + plotH + 16}
                      textAnchor="middle"
                      fill={palette.tick}
                      fontSize="10"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {f} Hz
                    </text>
                  </g>
                ))}

                {/* Carrier fc Marker */}
                {showCarrierMarkers &&
                  config.carrierFreqHz >= freqRange.minHz &&
                  config.carrierFreqHz <= freqRange.maxHz && (
                    <g>
                      <line
                        x1={toFreqX(config.carrierFreqHz)}
                        y1={padT}
                        x2={toFreqX(config.carrierFreqHz)}
                        y2={padT + plotH}
                        stroke={palette.carrierMarker}
                        strokeWidth="1.2"
                        strokeDasharray="4 4"
                      />
                      <text
                        x={toFreqX(config.carrierFreqHz) + 4}
                        y={padT + 12}
                        fill={palette.carrierMarker}
                        fontSize="10"
                        fontFamily="IBM Plex Mono, monospace"
                      >
                        fc={config.carrierFreqHz}Hz
                      </text>
                    </g>
                  )}

                {specPath && (
                  <path
                    d={specPath}
                    fill="none"
                    stroke={palette.traceSecondary}
                    strokeWidth="1.9"
                  />
                )}

                {specHoverIdx !== null && (
                  <>
                    <line
                      x1={toFreqX(probe.spectrumFreqsHz[specHoverIdx])}
                      y1={padT}
                      x2={toFreqX(probe.spectrumFreqsHz[specHoverIdx])}
                      y2={padT + plotH}
                      stroke={palette.tick}
                      strokeWidth="1"
                      strokeDasharray="3 3"
                    />
                    <circle
                      cx={toFreqX(probe.spectrumFreqsHz[specHoverIdx])}
                      cy={toSpecY(specHoverIdx)}
                      r="4"
                      fill={palette.tracePrimary}
                    />
                  </>
                )}

                <text
                  x={10}
                  y={padT + 10}
                  fill={palette.tick}
                  fontSize="10"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {spectrumScale === 'db' ? 'dBV' : probe.unit}
                </text>
              </svg>

              {specHoverIdx !== null && (
                <div className="pointer-events-none absolute top-2 right-2 rounded-md border border-[var(--ml-border)] bg-[var(--ml-bg-surface)]/95 px-2.5 py-1 font-mono text-[11px] tabular-nums text-[var(--ml-text-primary)] shadow-sm">
                  f = {probe.spectrumFreqsHz[specHoverIdx].toFixed(0)} Hz ·{' '}
                  {probe.spectrumMagDb[specHoverIdx].toFixed(1)} dBV (
                  {probe.spectrumMagLinear[specHoverIdx].toFixed(3)} {probe.unit})
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Original Message m(t) vs Recovered Message m̂(t) Synchronized Comparison */}
      <div className="ml-card rounded-2xl border p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <h3 className="ml-h3">Original Message m(t) vs. Recovered Output m̂(t)</h3>
            <p className="ml-label mt-0.5">
              Compare amplitude, phase alignment, and waveform fidelity between input and demodulator output.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-3 text-xs font-mono text-[var(--ml-text-secondary)]">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-0.5 w-4"
                  style={{ backgroundColor: palette.traceMessage }}
                />
                Original m(t)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-0.5 w-4 border-t-2 border-dashed"
                  style={{ borderColor: palette.traceDemod }}
                />
                Recovered m̂(t)
              </span>
            </div>
            <button
              type="button"
              aria-pressed={showErrorTrace}
              onClick={() => setShowErrorTrace((v) => !v)}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                showErrorTrace
                  ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]'
                  : 'border-[var(--ml-border)] text-[var(--ml-text-muted)]'
              }`}
            >
              {showErrorTrace ? 'Hide Error e(t)' : 'Show Error e(t)'}
            </button>
          </div>
        </div>

        <div className={`relative w-full ${compactMobileMode ? 'h-52' : 'h-60'} rounded-xl border ml-plot p-1.5`}>
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="h-full w-full cursor-crosshair"
            preserveAspectRatio="none"
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const xNorm = (e.clientX - rect.left) / rect.width;
              const plotNorm = (xNorm * svgW - padL) / plotW;
              const idx = Math.round(
                Math.max(0, Math.min(1, plotNorm)) * (sampleCount - 1)
              );
              setCmpHoverIdx(idx);
            }}
            onMouseLeave={() => setCmpHoverIdx(null)}
            role="img"
            aria-label="Comparison of original message m(t) and recovered message m-hat(t)"
          >
            {[-1, -0.5, 0, 0.5, 1].map((frac) => {
              const val = frac * cmpMaxAbs;
              const y = toCmpY(val);
              return (
                <g key={frac}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={padL + plotW}
                    y2={y}
                    stroke={frac === 0 ? palette.gridStrong : palette.grid}
                    strokeWidth={frac === 0 ? 1.2 : 1}
                    strokeDasharray={frac === 0 ? undefined : '3 3'}
                  />
                  <text
                    x={padL - 6}
                    y={y + 3}
                    textAnchor="end"
                    fill={palette.tick}
                    fontSize="10"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {val.toFixed(1)}
                  </text>
                </g>
              );
            })}

            {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
              const tVal = frac * timeSpanMs;
              const x = padL + frac * plotW;
              return (
                <g key={frac}>
                  <line
                    x1={x}
                    y1={padT}
                    x2={x}
                    y2={padT + plotH}
                    stroke={palette.grid}
                    strokeWidth="1"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={x}
                    y={padT + plotH + 16}
                    textAnchor="middle"
                    fill={palette.tick}
                    fontSize="10"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {tVal.toFixed(0)} ms
                  </text>
                </g>
              );
            })}

            <path
              d={cmpPaths.orig}
              fill="none"
              stroke={palette.traceMessage}
              strokeWidth="2.1"
            />
            <path
              d={cmpPaths.rec}
              fill="none"
              stroke={palette.traceDemod}
              strokeWidth="2.0"
              strokeDasharray="6 4"
            />
            {showErrorTrace && (
              <path
                d={cmpPaths.err}
                fill="none"
                stroke={palette.traceFourier}
                strokeWidth="1.4"
                opacity="0.8"
              />
            )}

            {cmpHoverIdx !== null && (
              <>
                <line
                  x1={toTimeX(cmpHoverIdx)}
                  y1={padT}
                  x2={toTimeX(cmpHoverIdx)}
                  y2={padT + plotH}
                  stroke={palette.tick}
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <circle
                  cx={toTimeX(cmpHoverIdx)}
                  cy={toCmpY(result.message[cmpHoverIdx])}
                  r="4"
                  fill={palette.traceMessage}
                />
                <circle
                  cx={toTimeX(cmpHoverIdx)}
                  cy={toCmpY(result.recovered[cmpHoverIdx])}
                  r="4"
                  fill={palette.traceDemod}
                />
              </>
            )}

            <text
              x={10}
              y={padT + 10}
              fill={palette.tick}
              fontSize="10"
              fontFamily="IBM Plex Mono, monospace"
            >
              (V)
            </text>
          </svg>

          {cmpHoverIdx !== null && (
            <div className="pointer-events-none absolute top-2 right-2 rounded-md border border-[var(--ml-border)] bg-[var(--ml-bg-surface)]/95 px-2.5 py-1 font-mono text-[11px] tabular-nums text-[var(--ml-text-primary)] shadow-sm">
              t = {result.timeMs[cmpHoverIdx].toFixed(2)} ms · m ={' '}
              {result.message[cmpHoverIdx].toFixed(3)} V · m̂ ={' '}
              {result.recovered[cmpHoverIdx].toFixed(3)} V
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
