import { useMemo, useState } from 'react';
import type {
  NumericalSignal,
  SignalSpectrum,
  SpectrumDisplayScale,
} from '../../types/virtualLabSimulation';

// ── Helpers ──────────────────────────────────────────────────────────

function formatFreqTick(hz: number): string {
  if (hz >= 1000) {
    const khz = hz / 1000;
    return `${khz % 1 === 0 ? khz.toFixed(0) : khz.toFixed(1)}k`;
  }
  return `${Math.round(hz)}`;
}

/**
 * Min/max bucket decimation converts arbitrarily long Float64Arrays into an
 * SVG polyline path without dropping peaks or envelopes on high-frequency carriers.
 */
function buildTimePath(
  samples: Float64Array,
  startIdx: number,
  endIdx: number,
  plotW: number,
  plotH: number,
  yMin: number,
  yMax: number,
  maxBuckets = 680
): string {
  const count = Math.max(1, endIdx - startIdx);
  const ySpan = Math.max(1e-9, yMax - yMin);
  const toY = (v: number) => plotH - ((v - yMin) / ySpan) * plotH;

  const parts: string[] = [];
  if (count <= maxBuckets) {
    for (let i = 0; i < count; i++) {
      const x = (i / Math.max(1, count - 1)) * plotW;
      const y = toY(samples[startIdx + i]);
      parts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    return parts.join(' ');
  }

  const bucketSize = count / maxBuckets;
  for (let b = 0; b < maxBuckets; b++) {
    const bStart = startIdx + Math.floor(b * bucketSize);
    const bEnd = Math.min(endIdx, startIdx + Math.floor((b + 1) * bucketSize));
    if (bEnd <= bStart) continue;
    let lo = samples[bStart];
    let hi = lo;
    for (let i = bStart + 1; i < bEnd; i++) {
      const v = samples[i];
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    const x = ((b + 0.5) / maxBuckets) * plotW;
    const yLo = toY(lo);
    const yHi = toY(hi);
    if (b === 0) {
      parts.push(`M${x.toFixed(1)} ${yLo.toFixed(1)} L${x.toFixed(1)} ${yHi.toFixed(1)}`);
    } else {
      parts.push(`L${x.toFixed(1)} ${yLo.toFixed(1)} L${x.toFixed(1)} ${yHi.toFixed(1)}`);
    }
  }
  return parts.join(' ');
}

function buildSpectrumPath(
  freqs: Float64Array,
  values: Float64Array,
  spanHz: number,
  plotW: number,
  plotH: number,
  yMin: number,
  yMax: number,
  maxBins = 680
): string {
  const ySpan = Math.max(1e-9, yMax - yMin);
  const toY = (v: number) => plotH - ((Math.max(yMin, Math.min(yMax, v)) - yMin) / ySpan) * plotH;

  let endBin = freqs.length;
  for (let i = 0; i < freqs.length; i++) {
    if (freqs[i] > spanHz) {
      endBin = i;
      break;
    }
  }
  if (endBin <= 1) return '';

  const parts: string[] = [];
  if (endBin <= maxBins) {
    for (let k = 0; k < endBin; k++) {
      const x = (freqs[k] / Math.max(1, spanHz)) * plotW;
      const y = toY(values[k]);
      parts.push(`${k === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    return parts.join(' ');
  }

  // Peak-preserving bucket decimation for FFT bins
  const bucketSize = endBin / maxBins;
  for (let b = 0; b < maxBins; b++) {
    const bStart = Math.floor(b * bucketSize);
    const bEnd = Math.min(endBin, Math.floor((b + 1) * bucketSize));
    if (bEnd <= bStart) continue;
    let peakVal = values[bStart];
    let peakIdx = bStart;
    for (let k = bStart + 1; k < bEnd; k++) {
      if (values[k] > peakVal) {
        peakVal = values[k];
        peakIdx = k;
      }
    }
    const x = (freqs[peakIdx] / Math.max(1, spanHz)) * plotW;
    const y = toY(peakVal);
    parts.push(`${b === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return parts.join(' ');
}

// ── Time-Domain Waveform Plot ────────────────────────────────────────

interface TimeDomainPlotProps {
  primary: NumericalSignal;
  secondary?: NumericalSignal | null;
  secondaryLabel?: string;
  startIndex?: number;
  windowSampleCount?: number;
  /** Optional bounded frame extracted by RealtimeExecutionController. */
  overridePrimarySamples?: Float64Array;
  overrideSecondarySamples?: Float64Array | null;
  overrideWindowStartMs?: number;
  overrideWindowDurationMs?: number;
  /** Fixed vertical scale (±4 * verticalVPerDiv) when autoScaleY is false. */
  verticalVPerDiv?: number;
  autoScaleY?: boolean;
  /** Trigger marker line overlay. */
  triggerLevelV?: number | null;
  triggerEdge?: 'rising' | 'falling';
  /** Visually marks trace as recalculating (never presents stale trace as current). */
  isStale?: boolean;
}

export function TimeDomainPlot({
  primary,
  secondary = null,
  secondaryLabel = 'Input',
  startIndex = 0,
  windowSampleCount,
  overridePrimarySamples,
  overrideSecondarySamples,
  overrideWindowStartMs,
  overrideWindowDurationMs,
  verticalVPerDiv = 1.0,
  autoScaleY = true,
  triggerLevelV = null,
  triggerEdge = 'rising',
  isStale = false,
}: TimeDomainPlotProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 760;
  const height = 168;
  const padL = 54;
  const padR = 16;
  const padT = 12;
  const padB = 28;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const activePrimarySamples = overridePrimarySamples ?? primary.samples;
  const activeSecondarySamples =
    overridePrimarySamples !== undefined
      ? overrideSecondarySamples ?? null
      : secondary?.samples ?? null;

  const safeStart =
    overridePrimarySamples !== undefined
      ? 0
      : Math.max(0, Math.min(activePrimarySamples.length - 2, startIndex));
  const safeCount =
    overridePrimarySamples !== undefined
      ? Math.max(2, activePrimarySamples.length)
      : windowSampleCount
      ? Math.max(16, Math.min(activePrimarySamples.length - safeStart, windowSampleCount))
      : activePrimarySamples.length - safeStart;
  const safeEnd = safeStart + safeCount;

  const { yMin, yMax, primaryPath, secondaryPath } = useMemo(() => {
    let lo: number;
    let hi: number;

    if (!autoScaleY && Number.isFinite(verticalVPerDiv) && verticalVPerDiv > 0) {
      // Standard 8-division oscilloscope vertical span (±4 V/div)
      const halfSpan = verticalVPerDiv * 4;
      lo = -halfSpan;
      hi = halfSpan;
    } else {
      let minV = activePrimarySamples[safeStart];
      let maxV = minV;
      for (let i = safeStart; i < safeEnd; i++) {
        const v = activePrimarySamples[i];
        if (v < minV) minV = v;
        if (v > maxV) maxV = v;
      }
      if (activeSecondarySamples) {
        const secStart = overridePrimarySamples !== undefined ? 0 : Math.min(activeSecondarySamples.length - 1, safeStart);
        const secEnd = Math.min(activeSecondarySamples.length, overridePrimarySamples !== undefined ? safeCount : safeEnd);
        for (let i = secStart; i < secEnd; i++) {
          const v = activeSecondarySamples[i];
          if (v < minV) minV = v;
          if (v > maxV) maxV = v;
        }
      }
      if (triggerLevelV !== null && Number.isFinite(triggerLevelV)) {
        minV = Math.min(minV, triggerLevelV);
        maxV = Math.max(maxV, triggerLevelV);
      }
      const span = Math.max(0.2, maxV - minV);
      const margin = span * 0.14;
      lo = minV - margin;
      hi = maxV + margin;
    }

    return {
      yMin: lo,
      yMax: hi,
      primaryPath: buildTimePath(activePrimarySamples, safeStart, safeEnd, plotW, plotH, lo, hi),
      secondaryPath: activeSecondarySamples
        ? buildTimePath(
            activeSecondarySamples,
            overridePrimarySamples !== undefined ? 0 : Math.min(activeSecondarySamples.length - 2, safeStart),
            Math.min(activeSecondarySamples.length, overridePrimarySamples !== undefined ? safeCount : safeEnd),
            plotW,
            plotH,
            lo,
            hi
          )
        : null,
    };
  }, [
    activePrimarySamples,
    activeSecondarySamples,
    autoScaleY,
    overridePrimarySamples,
    plotH,
    plotW,
    safeCount,
    safeEnd,
    safeStart,
    triggerLevelV,
    verticalVPerDiv,
  ]);

  const toY = (v: number) => plotH - ((v - yMin) / Math.max(1e-9, yMax - yMin)) * plotH;

  const zeroY = yMin < 0 && yMax > 0 ? toY(0) : null;
  const triggerY =
    triggerLevelV !== null && triggerLevelV >= yMin && triggerLevelV <= yMax
      ? toY(triggerLevelV)
      : null;

  const startMs =
    overrideWindowStartMs !== undefined
      ? overrideWindowStartMs
      : (safeStart / primary.sampleRateHz) * 1000;
  const durationMs =
    overrideWindowDurationMs !== undefined
      ? overrideWindowDurationMs
      : (safeCount / primary.sampleRateHz) * 1000;
  const xTicks = [0, 0.25, 0.5, 0.75, 1];
  const yTicks = [yMax, (yMax + yMin) / 2, yMin];

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const frac = (e.clientX - rect.left) / Math.max(1, rect.width);
    if (frac < 0 || frac > 1) {
      setHoverIdx(null);
      return;
    }
    const idx = Math.min(safeEnd - 1, safeStart + Math.round(frac * (safeCount - 1)));
    setHoverIdx(idx);
  };

  const hoverX =
    hoverIdx !== null ? ((hoverIdx - safeStart) / Math.max(1, safeCount - 1)) * plotW : null;
  const hoverTMs =
    hoverIdx !== null
      ? startMs + ((hoverIdx - safeStart) / Math.max(1, safeCount - 1)) * durationMs
      : 0;
  const hoverV1 = hoverIdx !== null ? activePrimarySamples[hoverIdx] : 0;
  const hoverSecIdx = hoverIdx !== null ? (overridePrimarySamples !== undefined ? hoverIdx : hoverIdx) : 0;
  const hoverV2 =
    hoverIdx !== null && activeSecondarySamples && hoverSecIdx < activeSecondarySamples.length
      ? activeSecondarySamples[hoverSecIdx]
      : null;

  return (
    <div className="relative h-full w-full flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1 text-xs font-mono text-[var(--ml-text-muted)]">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-[var(--ml-text-primary)]">
            <span className="h-0.5 w-3 bg-[var(--ml-accent)] inline-block" />
            <span className="truncate max-w-[180px]">{primary.metadata.label}</span>
          </span>
          {activeSecondarySamples && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-3 bg-[var(--ml-indigo)] inline-block opacity-80" />
              <span className="truncate max-w-[160px]">{secondaryLabel}</span>
            </span>
          )}
        </div>
        <div className="tabular-nums">
          {hoverIdx !== null ? (
            <span className="text-[var(--ml-text-primary)]">
              t = {hoverTMs.toFixed(2)} ms · {hoverV1.toFixed(3)} V
              {hoverV2 !== null ? ` · ref ${hoverV2.toFixed(3)} V` : ''}
            </span>
          ) : (
            <span>
              fs = {primary.sampleRateHz} Hz · {safeCount} pts · {durationMs.toFixed(1)} ms
            </span>
          )}
        </div>
      </div>

      <div
        className={`relative flex-1 min-h-0 rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-plot)] overflow-hidden transition-opacity ${
          isStale ? 'opacity-55' : 'opacity-100'
        }`}
        style={{
          paddingTop: `${padT}px`,
          paddingRight: `${padR}px`,
          paddingBottom: `${padB}px`,
          paddingLeft: `${padL}px`,
        }}
      >
        {isStale && (
          <div className="pointer-events-none absolute top-1.5 right-2 z-20 rounded border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 font-mono text-xs font-semibold text-amber-800 dark:text-amber-200">
            Out of date · Updating…
          </div>
        )}
        <div className="relative h-full w-full">
          <svg
            viewBox={`0 0 ${plotW} ${plotH}`}
            preserveAspectRatio="none"
            className="h-full w-full block cursor-crosshair"
            onMouseMove={handleMouseMove}
            onMouseLeave={() => setHoverIdx(null)}
            role="img"
            aria-label={`Time-domain waveform for ${primary.metadata.label}`}
          >
            {/* Subtle grid lines */}
            {xTicks.map((t) => (
              <line
                key={t}
                x1={t * plotW}
                y1={0}
                x2={t * plotW}
                y2={plotH}
                stroke="var(--ml-border)"
                strokeWidth="0.7"
                strokeOpacity="0.65"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {yTicks.map((_, i) => {
              const y = (i / 2) * plotH;
              return (
                <line
                  key={i}
                  x1={0}
                  y1={y}
                  x2={plotW}
                  y2={y}
                  stroke="var(--ml-border)"
                  strokeWidth="0.7"
                  strokeOpacity="0.65"
                  vectorEffect="non-scaling-stroke"
                />
              );
            })}

            {zeroY !== null && (
              <line
                x1={0}
                y1={zeroY}
                x2={plotW}
                y2={zeroY}
                stroke="var(--ml-border-strong)"
                strokeWidth="0.9"
                strokeDasharray="3 3"
                vectorEffect="non-scaling-stroke"
              />
            )}

            {/* Trigger level indicator line */}
            {triggerY !== null && triggerLevelV !== null && (
              <line
                x1={0}
                y1={triggerY}
                x2={plotW}
                y2={triggerY}
                stroke="#f59e0b"
                strokeWidth="0.9"
                strokeOpacity="0.75"
                strokeDasharray="4 4"
                vectorEffect="non-scaling-stroke"
              />
            )}

            {/* Secondary comparison / CH2 trace */}
            {secondaryPath && (
              <path
                d={secondaryPath}
                fill="none"
                stroke="var(--ml-indigo)"
                strokeWidth="1.25"
                strokeOpacity="0.78"
                vectorEffect="non-scaling-stroke"
              />
            )}

            {/* Primary trace */}
            <path
              d={primaryPath}
              fill="none"
              stroke="var(--ml-accent)"
              strokeWidth="1.5"
              vectorEffect="non-scaling-stroke"
            />

            {/* Hover crosshair */}
            {hoverX !== null && (
              <line
                x1={hoverX}
                y1={0}
                x2={hoverX}
                y2={plotH}
                stroke="var(--ml-text-muted)"
                strokeWidth="1"
                strokeDasharray="2 2"
                vectorEffect="non-scaling-stroke"
              />
            )}
          </svg>

          {/* Unscaled Y-axis tick labels */}
          {yTicks.map((val, i) => (
            <span
              key={`yt-${i}`}
              aria-hidden="true"
              style={{ top: `${(i / 2) * 100}%` }}
              className="pointer-events-none absolute right-full mr-2 -translate-y-1/2 whitespace-nowrap text-right font-mono text-[11px] leading-none tabular-nums text-[var(--ml-text-muted)]"
            >
              {val.toFixed(1)}
            </span>
          ))}

          {/* Unscaled trigger annotation */}
          {triggerY !== null && triggerLevelV !== null && (() => {
            const triggerPct = (triggerY / plotH) * 100;
            const placeBelow = triggerPct < 18;
            return (
              <span
                aria-hidden="true"
                style={{ top: `${triggerPct}%` }}
                className={`pointer-events-none absolute right-1 whitespace-nowrap rounded bg-[var(--ml-bg-plot)]/85 px-1 font-mono text-[11px] leading-none tabular-nums text-amber-600 dark:text-amber-400 ${
                  placeBelow ? 'translate-y-1' : '-translate-y-[calc(100%+3px)]'
                }`}
              >
                T {triggerEdge === 'rising' ? '↑' : '↓'} {triggerLevelV.toFixed(2)}V
              </span>
            );
          })()}

          {/* Unscaled X-axis tick labels (hide 0.25/0.75 on narrow mobile widths to prevent overlap) */}
          {xTicks.map((t) => (
            <span
              key={`xl-${t}`}
              aria-hidden="true"
              style={{ left: `${t * 100}%` }}
              className={`pointer-events-none absolute top-full mt-2 whitespace-nowrap font-mono text-[11px] leading-none tabular-nums text-[var(--ml-text-muted)] ${
                t === 0 ? '' : t === 1 ? '-translate-x-full' : '-translate-x-1/2'
              } ${t === 0.25 || t === 0.75 ? 'hidden sm:block' : ''}`}
            >
              {(startMs + t * durationMs).toFixed(1)} ms
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Frequency-Domain FFT Spectrum Plot ───────────────────────────────

interface FrequencyDomainPlotProps {
  spectrum: SignalSpectrum;
  scale: SpectrumDisplayScale;
  spanHz: number;
  label: string;
  noiseFloorDb?: number | null;
  isStale?: boolean;
}

export function FrequencyDomainPlot({
  spectrum,
  scale,
  spanHz,
  label,
  noiseFloorDb = null,
  isStale = false,
}: FrequencyDomainPlotProps) {
  const [hoverFreq, setHoverFreq] = useState<{ freq: number; val: number } | null>(null);

  const width = 760;
  const height = 168;
  const padL = 54;
  const padR = 16;
  const padT = 12;
  const padB = 28;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const clampedSpan = Math.max(100, Math.min(spectrum.nyquistHz, spanHz));
  const values = scale === 'db' ? spectrum.magDb : spectrum.magLinear;

  const { yMin, yMax, path, peakX, peakY, floorY } = useMemo(() => {
    let lo = scale === 'db' ? -80 : 0;
    let hi = scale === 'db' ? 10 : Math.max(0.5, spectrum.peakLinear * 1.15);

    if (scale === 'db') {
      const peakDb = Math.max(-40, spectrum.peakDb);
      hi = Math.ceil((peakDb + 8) / 10) * 10;
      lo = Math.max(-100, hi - 80);
    }

    const p = buildSpectrumPath(
      spectrum.freqs,
      values,
      clampedSpan,
      plotW,
      plotH,
      lo,
      hi
    );

    const pVal = scale === 'db' ? spectrum.peakDb : spectrum.peakLinear;
    const px =
      spectrum.peakFreqHz <= clampedSpan
        ? (spectrum.peakFreqHz / clampedSpan) * plotW
        : null;
    const py =
      px !== null
        ? plotH - ((Math.max(lo, Math.min(hi, pVal)) - lo) / Math.max(1e-9, hi - lo)) * plotH
        : null;

    const fy =
      scale === 'db' && noiseFloorDb !== null && noiseFloorDb >= lo && noiseFloorDb <= hi
        ? plotH - ((noiseFloorDb - lo) / Math.max(1e-9, hi - lo)) * plotH
        : null;

    return { yMin: lo, yMax: hi, path: p, peakX: px, peakY: py, floorY: fy };
  }, [clampedSpan, noiseFloorDb, plotH, plotW, scale, spectrum, values]);

  const xTicks = [0, 0.25, 0.5, 0.75, 1];
  const yTicks = [yMax, (yMax + yMin) / 2, yMin];

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const frac = (e.clientX - rect.left) / Math.max(1, rect.width);
    if (frac < 0 || frac > 1) {
      setHoverFreq(null);
      return;
    }
    const targetHz = frac * clampedSpan;
    const bin = Math.min(
      spectrum.freqs.length - 1,
      Math.max(0, Math.round(targetHz / spectrum.dfHz))
    );
    setHoverFreq({ freq: spectrum.freqs[bin], val: values[bin] });
  };

  return (
    <div className="relative h-full w-full flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1 text-xs font-mono text-[var(--ml-text-muted)]">
        <div className="flex items-center gap-2">
          <span className="text-[var(--ml-text-primary)] truncate max-w-[200px]">
            {label}
          </span>
          <span aria-hidden="true">·</span>
          <span>{spectrum.windowFunction}</span>
          <span aria-hidden="true">·</span>
          <span>RBW {spectrum.rbwHz.toFixed(1)} Hz</span>
          {scale === 'db' && noiseFloorDb !== null && (
            <>
              <span aria-hidden="true">·</span>
              <span>Floor ~{noiseFloorDb.toFixed(0)} dBV</span>
            </>
          )}
        </div>
        <div className="tabular-nums">
          {hoverFreq ? (
            <span className="text-[var(--ml-text-primary)]">
              f = {hoverFreq.freq.toFixed(1)} Hz ·{' '}
              {scale === 'db'
                ? `${hoverFreq.val.toFixed(1)} dBV`
                : `${hoverFreq.val.toFixed(3)} V`}
            </span>
          ) : (
            <span>
              Peak: {spectrum.peakFreqHz.toFixed(1)} Hz (
              {scale === 'db'
                ? `${spectrum.peakDb.toFixed(1)} dBV`
                : `${spectrum.peakLinear.toFixed(3)} V`}
              )
            </span>
          )}
        </div>
      </div>

      <div
        className={`relative flex-1 min-h-0 rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-plot)] overflow-hidden transition-opacity ${
          isStale ? 'opacity-55' : 'opacity-100'
        }`}
        style={{
          paddingTop: `${padT}px`,
          paddingRight: `${padR}px`,
          paddingBottom: `${padB}px`,
          paddingLeft: `${padL}px`,
        }}
      >
        {isStale && (
          <div className="pointer-events-none absolute top-1.5 right-2 z-20 rounded border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 font-mono text-xs font-semibold text-amber-800 dark:text-amber-200">
            Out of date · Updating…
          </div>
        )}
        <div className="relative h-full w-full">
          <svg
            viewBox={`0 0 ${plotW} ${plotH}`}
            preserveAspectRatio="none"
            className="h-full w-full block cursor-crosshair"
            onMouseMove={handleMouseMove}
            onMouseLeave={() => setHoverFreq(null)}
            role="img"
            aria-label={`FFT magnitude spectrum for ${label}`}
          >
            {xTicks.map((t) => (
              <line
                key={t}
                x1={t * plotW}
                y1={0}
                x2={t * plotW}
                y2={plotH}
                stroke="var(--ml-border)"
                strokeWidth="0.7"
                strokeOpacity="0.65"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {yTicks.map((_, i) => {
              const y = (i / 2) * plotH;
              return (
                <line
                  key={i}
                  x1={0}
                  y1={y}
                  x2={plotW}
                  y2={y}
                  stroke="var(--ml-border)"
                  strokeWidth="0.7"
                  strokeOpacity="0.65"
                  vectorEffect="non-scaling-stroke"
                />
              );
            })}

            {floorY !== null && noiseFloorDb !== null && (
              <line
                x1={0}
                y1={floorY}
                x2={plotW}
                y2={floorY}
                stroke="var(--ml-accent)"
                strokeWidth="0.85"
                strokeOpacity="0.55"
                strokeDasharray="3 4"
                vectorEffect="non-scaling-stroke"
              />
            )}

            {path && (
              <path
                d={path}
                fill="none"
                stroke="var(--ml-indigo)"
                strokeWidth="1.5"
                vectorEffect="non-scaling-stroke"
              />
            )}

            {hoverFreq && (
              <line
                x1={(hoverFreq.freq / clampedSpan) * plotW}
                y1={0}
                x2={(hoverFreq.freq / clampedSpan) * plotW}
                y2={plotH}
                stroke="var(--ml-text-muted)"
                strokeWidth="1"
                strokeDasharray="2 2"
                vectorEffect="non-scaling-stroke"
              />
            )}
          </svg>

          {/* Unscaled Y-axis tick labels */}
          {yTicks.map((val, i) => (
            <span
              key={`yf-${i}`}
              aria-hidden="true"
              style={{ top: `${(i / 2) * 100}%` }}
              className="pointer-events-none absolute right-full mr-2 -translate-y-1/2 whitespace-nowrap text-right font-mono text-[11px] leading-none tabular-nums text-[var(--ml-text-muted)]"
            >
              {scale === 'db' ? `${Math.round(val)}` : val.toFixed(2)}
            </span>
          ))}

          {/* Unscaled noise floor annotation */}
          {floorY !== null && noiseFloorDb !== null && (() => {
            const floorPct = (floorY / plotH) * 100;
            const placeBelow = floorPct < 18;
            return (
              <span
                aria-hidden="true"
                style={{ top: `${floorPct}%` }}
                className={`pointer-events-none absolute right-1 whitespace-nowrap rounded bg-[var(--ml-bg-plot)]/85 px-1 font-mono text-[11px] leading-none tabular-nums text-[var(--ml-accent-text)] ${
                  placeBelow ? 'translate-y-1' : '-translate-y-[calc(100%+3px)]'
                }`}
              >
                floor {noiseFloorDb.toFixed(0)} dBV
              </span>
            );
          })()}

          {/* Unscaled circular peak marker */}
          {peakX !== null && peakY !== null && (
            <span
              aria-hidden="true"
              style={{
                left: `${(peakX / plotW) * 100}%`,
                top: `${(peakY / plotH) * 100}%`,
              }}
              className="pointer-events-none absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--ml-accent)] ring-1 ring-[var(--ml-bg-surface)]"
            />
          )}

          {/* Unscaled X-axis tick labels (hide 0.25/0.75 on narrow mobile widths to prevent overlap) */}
          {xTicks.map((t) => (
            <span
              key={`fl-${t}`}
              aria-hidden="true"
              style={{ left: `${t * 100}%` }}
              className={`pointer-events-none absolute top-full mt-2 whitespace-nowrap font-mono text-[11px] leading-none tabular-nums text-[var(--ml-text-muted)] ${
                t === 0 ? '' : t === 1 ? '-translate-x-full' : '-translate-x-1/2'
              } ${t === 0.25 || t === 0.75 ? 'hidden sm:block' : ''}`}
            >
              {formatFreqTick(t * clampedSpan)} Hz
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
