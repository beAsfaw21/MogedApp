import { useEffect, useMemo, useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import { useChartTheme } from '../../context/ThemeContext';
import {
  computeAmFormationSnapshot,
  describeSignalChainSnapshot,
} from '../../simulation-engine/dynamicVisualization';
import type { SimulationConfig, SimulationResult } from '../../types/simulation';

interface SignalChainAnimatorProps {
  config: SimulationConfig;
  result: SimulationResult;
  cursorIndex: number;
  isPlaying: boolean;
  windowSamples?: number;
  onSelectSampleIndex?: (idx: number) => void;
  compact?: boolean;
}

export function SignalChainAnimator({
  config,
  result,
  cursorIndex,
  isPlaying,
  windowSamples = 256,
  onSelectSampleIndex,
  compact = false,
}: SignalChainAnimatorProps) {
  const palette = useChartTheme();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const sliceCount = Math.min(result.samples.length, windowSamples);
  const safeCursor =
    sliceCount > 0 ? Math.min(sliceCount - 1, Math.max(0, cursorIndex % sliceCount)) : 0;
  const activeSample = result.samples[safeCursor];
  const isAmFamily =
    config.txRx.modulation === 'am' ||
    config.txRx.modulation === 'dsb-sc' ||
    config.txRx.modulation === 'ssb-usb' ||
    config.txRx.modulation === 'ssb-lsb' ||
    config.txRx.modulation === 'vsb';

  const stages = useMemo(
    () =>
      activeSample
        ? describeSignalChainSnapshot(config, result.measurements, activeSample)
        : [],
    [config, result.measurements, activeSample]
  );

  const amFormation = useMemo(
    () =>
      isAmFamily
        ? computeAmFormationSnapshot(result.samples, config, safeCursor, sliceCount)
        : null,
    [isAmFamily, result.samples, config, safeCursor, sliceCount]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || sliceCount < 2) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const targetW = Math.round(rect.width * dpr);
    const targetH = Math.round(rect.height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    const w = rect.width;
    const h = rect.height;
    ctx.clearRect(0, 0, w, h);

    const isFourCol = w >= 680;
    const cols = isFourCol ? 4 : 2;
    const rows = isFourCol ? 1 : 2;
    const colGap = isFourCol ? 22 : 14;
    const rowGap = isFourCol ? 0 : 14;
    const padX = 10;
    const padY = 10;
    const boxW = (w - padX * 2 - colGap * (cols - 1)) / cols;
    const boxH = (h - padY * 2 - rowGap * (rows - 1)) / rows;

    const slices = result.samples.slice(0, sliceCount);
    const attenGain = Math.pow(10, -config.channel.attenuationDb / 20);
    const maxMsg = Math.max(
      0.5,
      config.source.amplitude * 1.3,
      ...slices.map((s) => Math.max(Math.abs(s.message), Math.abs(s.demodulated)))
    );
    const maxRf = Math.max(
      0.5,
      config.txRx.carrierAmplitude * 1.4,
      ...slices.map((s) => Math.max(Math.abs(s.transmitted), Math.abs(s.received)))
    );

    const stageSpecs = [
      {
        title: '1. Message m(t)',
        color: palette.traceMessage,
        values: slices.map((s) => s.message),
        refValues: null as number[] | null,
        refColor: palette.gridStrong,
        yScale: maxMsg,
        badge: `${config.source.frequencyHz} Hz`,
      },
      {
        title: `2. Tx ${config.txRx.modulation.toUpperCase()} s(t)`,
        color: palette.tracePrimary,
        values: slices.map((s) => s.transmitted),
        refValues:
          config.txRx.modulation === 'am'
            ? slices.map((s) => s.envelope)
            : null,
        refColor: palette.traceEnvelope,
        yScale: maxRf,
        badge:
          config.txRx.modulation === 'baseband'
            ? 'Baseband'
            : config.txRx.modulation === 'fm'
              ? `fᵢ ${Math.round(activeSample?.instFreqHz ?? config.txRx.carrierFrequencyHz)} Hz`
              : `fc ${config.txRx.carrierFrequencyHz} Hz`,
      },
      {
        title: '3. Channel r(t)',
        color: palette.traceSecondary,
        values: slices.map((s) => s.received),
        refValues:
          config.channel.attenuationDb > 0
            ? slices.map((s) => s.transmitted)
            : null,
        refColor: palette.axis,
        yScale: maxRf,
        badge: config.channel.awgnEnabled
          ? `SNR ${result.measurements.preDetectionSnrDb.toFixed(1)} dB`
          : `Loss -${config.channel.attenuationDb} dB`,
      },
      {
        title: '4. Rx Output m̂(t)',
        color: palette.traceDemod,
        values: slices.map((s) => s.demodulated),
        refValues: slices.map((s) => s.message),
        refColor: palette.traceMessage,
        yScale: maxMsg,
        badge: `SINAD ${result.measurements.outputSinadDb.toFixed(1)} dB`,
      },
    ];

    const denom = Math.max(1, sliceCount - 1);

    stageSpecs.forEach((stage, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const bx = padX + col * (boxW + colGap);
      const by = padY + row * (boxH + rowGap);

      ctx.fillStyle =
        palette.mode === 'light'
          ? 'rgba(255, 255, 255, 0.72)'
          : 'rgba(18, 24, 33, 0.72)';
      ctx.strokeStyle = palette.gridStrong;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx, by, boxW, boxH, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = palette.tick;
      ctx.font = '600 11px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(stage.title, bx + 10, by + 16);

      ctx.fillStyle = stage.color;
      ctx.font = '600 10.5px "IBM Plex Mono", monospace';
      ctx.fillText(stage.badge, bx + 10, by + 31);

      const px = bx + 8;
      const py = by + 39;
      const pw = boxW - 16;
      const ph = boxH - 47;
      const midY = py + ph / 2;

      ctx.strokeStyle = palette.grid;
      ctx.beginPath();
      ctx.moveTo(px, midY);
      ctx.lineTo(px + pw, midY);
      ctx.stroke();

      // Progressively build reference overlay 0 -> safeCursor
      if (stage.refValues) {
        ctx.save();
        ctx.strokeStyle = stage.refColor;
        ctx.globalAlpha = 0.52;
        ctx.lineWidth = 1.25;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        for (let i = 0; i <= safeCursor; i++) {
          const x = px + (i / denom) * pw;
          const v = Math.max(-stage.yScale, Math.min(stage.yScale, stage.refValues[i]));
          const y = midY - (v / stage.yScale) * (ph * 0.43);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Progressively build computed waveform 0 -> safeCursor from empty plot
      ctx.strokeStyle = stage.color;
      ctx.lineWidth = 1.85;
      ctx.beginPath();
      for (let i = 0; i <= safeCursor; i++) {
        const x = px + (i / denom) * pw;
        const v = Math.max(-stage.yScale, Math.min(stage.yScale, stage.values[i]));
        const y = midY - (v / stage.yScale) * (ph * 0.43);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Synchronized live time cursor + instantaneous sample dot
      const cx = px + (safeCursor / denom) * pw;
      const curVal = Math.max(-stage.yScale, Math.min(stage.yScale, stage.values[safeCursor]));
      const cy = midY - (curVal / stage.yScale) * (ph * 0.43);

      ctx.strokeStyle = palette.crosshair;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx, py);
      ctx.lineTo(cx, py + ph);
      ctx.stroke();

      ctx.fillStyle = stage.color;
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fill();

      // Directional propagation arrow between bays
      if (col < cols - 1 && idx < 3) {
        const arrowX = bx + boxW + colGap / 2;
        const arrowY = by + boxH / 2;
        const pulseOffset = isPlaying ? ((safeCursor % 16) / 16) * 4 - 2 : 0;
        ctx.strokeStyle = palette.tracePrimary;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(arrowX - 5 + pulseOffset, arrowY);
        ctx.lineTo(arrowX + 4 + pulseOffset, arrowY);
        ctx.moveTo(arrowX + 1 + pulseOffset, arrowY - 3.5);
        ctx.lineTo(arrowX + 4.5 + pulseOffset, arrowY);
        ctx.lineTo(arrowX + 1 + pulseOffset, arrowY + 3.5);
        ctx.stroke();
      }

      if (idx === 2 && config.channel.attenuationDb > 0) {
        ctx.fillStyle = palette.tick;
        ctx.font = '10px "IBM Plex Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillText(`×${attenGain.toFixed(2)}`, bx + boxW - 10, by + 31);
      }
    });

    ctx.restore();
  }, [config, result, sliceCount, safeCursor, isPlaying, palette, activeSample]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!onSelectSampleIndex || sliceCount <= 1) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    const isFourCol = rect.width >= 680;
    const cols = isFourCol ? 4 : 2;
    const padX = 10;
    const colGap = isFourCol ? 22 : 14;
    const boxW = (rect.width - padX * 2 - colGap * (cols - 1)) / cols;

    for (let col = 0; col < cols; col++) {
      const bx = padX + col * (boxW + colGap) + 8;
      const pw = boxW - 16;
      if (relX >= bx && relX <= bx + pw) {
        const norm = Math.max(0, Math.min(1, (relX - bx) / Math.max(1, pw)));
        onSelectSampleIndex(Math.round(norm * (sliceCount - 1)));
        return;
      }
    }
  };

  // AM Signal Formation compact progressive SVG (shows message -> carrier -> envelope -> modulated wave)
  const amFormationSvg = useMemo(() => {
    if (!amFormation || amFormation.points.length === 0) return null;
    const pts = amFormation.points;
    const w = 520;
    const h = 110;
    const midY = h / 2;
    const denom = Math.max(1, sliceCount - 1);
    const maxY = amFormation.maxAbsY;
    const toY = (v: number) => midY - (Math.max(-maxY, Math.min(maxY, v)) / maxY) * (h * 0.41);

    const buildPath = (pick: (p: typeof pts[number]) => number) =>
      pts
        .map((p, i) => `${i === 0 ? 'M' : 'L'}${((i / denom) * w).toFixed(1)},${toY(pick(p)).toFixed(1)}`)
        .join(' ');

    return {
      carrierPath: buildPath((p) => p.carrier),
      envUpperPath: buildPath((p) => p.upperEnvelope),
      envLowerPath: buildPath((p) => p.lowerEnvelope),
      modulatedPath: buildPath((p) => p.modulated),
      cursorX: ((pts.length - 1) / denom) * w,
      current: amFormation.current,
    };
  }, [amFormation, sliceCount]);

  return (
    <div className="space-y-3">
      <div className="rounded-xl border ml-plot p-1.5 sm:p-2">
        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          role="img"
          aria-label="Live end-to-end Source, Transmitter, Channel, and Receiver progressive waveform flow"
          className={`block w-full ${compact ? 'h-[285px] sm:h-[235px]' : 'h-[290px] sm:h-[245px]'} cursor-pointer`}
        />
      </div>

      {amFormationSvg && amFormationSvg.current && (
        <div className="rounded-xl border ml-panel px-3.5 py-2.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[var(--ml-accent-text)]">
              AM Envelope &amp; Carrier Formation
            </span>
            <span className="font-mono text-[11px] text-[var(--ml-text-body)] tabular-nums">
              c(t)={amFormationSvg.current.carrier.toFixed(2)}V · Env=
              {amFormationSvg.current.upperEnvelope.toFixed(2)}V → s(t)=
              {amFormationSvg.current.modulated.toFixed(2)}V
              {amFormationSvg.current.phaseInversionActive ? ' · PHASE REVERSAL (μ>1)' : ''}
            </span>
          </div>
          <svg
            viewBox="0 0 520 110"
            className="h-24 w-full rounded-lg border ml-plot"
            role="img"
            aria-label="Progressive AM formation showing unmodulated carrier, amplitude envelope, and modulated wave"
          >
            <line x1="0" y1="55" x2="520" y2="55" stroke={palette.grid} strokeWidth="1" />
            <path d={amFormationSvg.carrierPath} fill="none" stroke={palette.axis} strokeWidth="1" opacity="0.5" />
            <path d={amFormationSvg.envUpperPath} fill="none" stroke={palette.traceEnvelope} strokeWidth="1.5" strokeDasharray="4 3" />
            <path d={amFormationSvg.envLowerPath} fill="none" stroke={palette.traceEnvelope} strokeWidth="1.5" strokeDasharray="4 3" />
            <path d={amFormationSvg.modulatedPath} fill="none" stroke={palette.tracePrimary} strokeWidth="1.8" />
            <line x1={amFormationSvg.cursorX} y1="4" x2={amFormationSvg.cursorX} y2="106" stroke={palette.crosshair} strokeWidth="1.2" />
          </svg>
        </div>
      )}

      <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
        {stages.map((st, idx) => (
          <div
            key={st.id}
            className="relative rounded-xl border ml-panel px-3.5 py-2.5 space-y-1 min-w-0"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-semibold text-[var(--ml-accent-text)] truncate">
                {st.title}
              </span>
              <span className="font-mono text-xs font-bold text-[var(--ml-text-primary)] tabular-nums shrink-0">
                {st.instantValue}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[var(--ml-text-body)]">
              {st.explanation}
            </p>
            {idx < 3 && (
              <ArrowRight
                className="hidden xl:block pointer-events-none absolute -right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--ml-text-muted)] z-10"
                aria-hidden="true"
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
