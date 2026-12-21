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
}

export function TimeDomainPlot({
  primary,
  secondary = null,
  secondaryLabel = 'Input',
  startIndex = 0,
  windowSampleCount,
}: TimeDomainPlotProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 760;
  const height = 164;
  const padL = 44;
  const padR = 14;
  const padT = 10;
  const padB = 24;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const safeStart = Math.max(0, Math.min(primary.sampleCount - 2, startIndex));
  const safeCount = windowSampleCount
    ? Math.max(16, Math.min(primary.sampleCount - safeStart, windowSampleCount))
    : primary.sampleCount - safeStart;
  const safeEnd = safeStart + safeCount;

  const { yMin, yMax, primaryPath, secondaryPath } = useMemo(() => {
    let minV = primary.samples[safeStart];
    let maxV = minV;
    for (let i = safeStart; i < safeEnd; i++) {
      const v = primary.samples[i];
      if (v < minV) minV = v;
      if (v > maxV) maxV = v;
    }
    if (secondary) {
      const secEnd = Math.min(secondary.sampleCount, safeEnd);
      for (let i = Math.min(secondary.sampleCount - 1, safeStart); i < secEnd; i++) {
        const v = secondary.samples[i];
        if (v < minV) minV = v;
        if (v > maxV) maxV = v;
      }
    }
    const span = Math.max(0.2, maxV - minV);
    const margin = span * 0.14;
    const lo = minV - margin;
    const hi = maxV + margin;

    return {
      yMin: lo,
      yMax: hi,
      primaryPath: buildTimePath(primary.samples, safeStart, safeEnd, plotW, plotH, lo, hi),
      secondaryPath: secondary
        ? buildTimePath(
            secondary.samples,
            Math.min(secondary.sampleCount - 2, safeStart),
            Math.min(secondary.sampleCount, safeEnd),
            plotW,
            plotH,
            lo,
            hi
          )
        : null,
    };
  }, [plotH, plotW, primary, safeEnd, safeStart, secondary]);

  const zeroY =
    yMin < 0 && yMax > 0
      ? plotH - ((0 - yMin) / Math.max(1e-9, yMax - yMin)) * plotH
      : null;

  const startMs = (safeStart / primary.sampleRateHz) * 1000;
  const endMs = (safeEnd / primary.sampleRateHz) * 1000;
  const xTicks = [0, 0.25, 0.5, 0.75, 1];
  const yTicks = [yMax, (yMax + yMin) / 2, yMin];

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xSvg = ((e.clientX - rect.left) / rect.width) * width;
    const frac = (xSvg - padL) / plotW;
    if (frac < 0 || frac > 1) {
      setHoverIdx(null);
      return;
    }
    const idx = Math.min(safeEnd - 1, safeStart + Math.round(frac * (safeCount - 1)));
    setHoverIdx(idx);
  };

  const hoverX =
    hoverIdx !== null ? ((hoverIdx - safeStart) / Math.max(1, safeCount - 1)) * plotW : null;
  const hoverTMs = hoverIdx !== null ? (hoverIdx / primary.sampleRateHz) * 1000 : 0;
  const hoverV1 = hoverIdx !== null ? primary.samples[hoverIdx] : 0;
  const hoverV2 =
    hoverIdx !== null && secondary && hoverIdx < secondary.sampleCount
      ? secondary.samples[hoverIdx]
      : null;

  return (
    <div className="relative h-full w-full flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1 text-[10.5px] font-mono text-[var(--ml-text-muted)]">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-[var(--ml-text-primary)]">
            <span className="h-0.5 w-3 bg-[var(--ml-accent)] inline-block" />
            <span className="truncate max-w-[180px]">{primary.metadata.label}</span>
          </span>
          {secondary && (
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
              fs = {primary.sampleRateHz} Hz · {safeCount} pts · {(endMs - startMs).toFixed(1)} ms
            </span>
          )}
        </div>
      </div>

      <div className="flex-1 min-h-0 rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-plot)] overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
          className="h-full w-full block cursor-crosshair"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverIdx(null)}
          role="img"
          aria-label={`Time-domain waveform for ${primary.metadata.label}`}
        >
          <g transform={`translate(${padL},${padT})`}>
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
              />
            ))}
            {yTicks.map((val, i) => {
              const y = (i / 2) * plotH;
              return (
                <g key={i}>
                  <line
                    x1={0}
                    y1={y}
                    x2={plotW}
                    y2={y}
                    stroke="var(--ml-border)"
                    strokeWidth="0.7"
                    strokeOpacity="0.65"
                  />
                  <text
                    x={-6}
                    y={y + 3}
                    textAnchor="end"
                    fontSize="9.5"
                    fill="var(--ml-text-muted)"
                    fontFamily="ui-monospace, monospace"
                  >
                    {val.toFixed(1)}
                  </text>
                </g>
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
              />
            )}

            {/* Primary trace */}
            <path
              d={primaryPath}
              fill="none"
              stroke="var(--ml-accent)"
              strokeWidth="1.5"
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
              />
            )}

            {/* X-axis ticks */}
            {xTicks.map((t) => (
              <text
                key={`xl-${t}`}
                x={t * plotW}
                y={plotH + 15}
                textAnchor={t === 0 ? 'start' : t === 1 ? 'end' : 'middle'}
                fontSize="9.5"
                fill="var(--ml-text-muted)"
                fontFamily="ui-monospace, monospace"
              >
                {(startMs + t * (endMs - startMs)).toFixed(1)} ms
              </text>
            ))}
          </g>
        </svg>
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
}

export function FrequencyDomainPlot({
  spectrum,
  scale,
  spanHz,
  label,
}: FrequencyDomainPlotProps) {
  const [hoverFreq, setHoverFreq] = useState<{ freq: number; val: number } | null>(null);

  const width = 760;
  const height = 164;
  const padL = 44;
  const padR = 14;
  const padT = 10;
  const padB = 24;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const clampedSpan = Math.max(100, Math.min(spectrum.nyquistHz, spanHz));
  const values = scale === 'db' ? spectrum.magDb : spectrum.magLinear;

  const { yMin, yMax, path, peakX, peakY } = useMemo(() => {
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

    return { yMin: lo, yMax: hi, path: p, peakX: px, peakY: py };
  }, [clampedSpan, plotH, plotW, scale, spectrum, values]);

  const xTicks = [0, 0.25, 0.5, 0.75, 1];
  const yTicks = [yMax, (yMax + yMin) / 2, yMin];

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xSvg = ((e.clientX - rect.left) / rect.width) * width;
    const frac = (xSvg - padL) / plotW;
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
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1 text-[10.5px] font-mono text-[var(--ml-text-muted)]">
        <div className="flex items-center gap-2">
          <span className="text-[var(--ml-text-primary)] truncate max-w-[200px]">
            {label}
          </span>
          <span aria-hidden="true">·</span>
          <span>{spectrum.windowFunction}</span>
          <span aria-hidden="true">·</span>
          <span>RBW {spectrum.rbwHz.toFixed(1)} Hz</span>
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

      <div className="flex-1 min-h-0 rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-plot)] overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
          className="h-full w-full block cursor-crosshair"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverFreq(null)}
          role="img"
          aria-label={`FFT magnitude spectrum for ${label}`}
        >
          <g transform={`translate(${padL},${padT})`}>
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
              />
            ))}
            {yTicks.map((val, i) => {
              const y = (i / 2) * plotH;
              return (
                <g key={i}>
                  <line
                    x1={0}
                    y1={y}
                    x2={plotW}
                    y2={y}
                    stroke="var(--ml-border)"
                    strokeWidth="0.7"
                    strokeOpacity="0.65"
                  />
                  <text
                    x={-6}
                    y={y + 3}
                    textAnchor="end"
                    fontSize="9.5"
                    fill="var(--ml-text-muted)"
                    fontFamily="ui-monospace, monospace"
                  >
                    {scale === 'db' ? `${Math.round(val)}` : val.toFixed(2)}
                  </text>
                </g>
              );
            })}

            {path && (
              <path
                d={path}
                fill="none"
                stroke="var(--ml-indigo)"
                strokeWidth="1.5"
              />
            )}

            {peakX !== null && peakY !== null && (
              <circle
                cx={peakX}
                cy={peakY}
                r="3.2"
                fill="var(--ml-accent)"
                stroke="var(--ml-bg-surface)"
                strokeWidth="1"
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
              />
            )}

            {xTicks.map((t) => (
              <text
                key={`fl-${t}`}
                x={t * plotW}
                y={plotH + 15}
                textAnchor={t === 0 ? 'start' : t === 1 ? 'end' : 'middle'}
                fontSize="9.5"
                fill="var(--ml-text-muted)"
                fontFamily="ui-monospace, monospace"
              >
                {formatFreqTick(t * clampedSpan)} Hz
              </text>
            ))}
          </g>
        </svg>
      </div>
    </div>
  );
}
