import { useEffect, useMemo, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import type { TransmissionLineAnalysisResult } from '../../types/virtualLabTransmissionLine';
import { sampleTransmissionLineWaves } from '../../features/virtual-lab/transmissionLine';

interface StandingWaveChartProps {
  analysis: TransmissionLineAnalysisResult;
  className?: string;
}

export function StandingWaveChart({ analysis, className = '' }: StandingWaveChartProps) {
  const [phaseDeg, setPhaseDeg] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [showIncident, setShowIncident] = useState(true);
  const [showReflected, setShowReflected] = useState(true);
  const [showEnvelope, setShowEnvelope] = useState(true);

  useEffect(() => {
    if (!playing) return;
    let rafId = 0;
    let lastTime = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.08, (now - lastTime) / 1000);
      lastTime = now;
      // 90°/sec smooth analytical phase progression
      setPhaseDeg((prev) => (prev + dt * 90) % 360);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing]);

  const samples = useMemo(
    () =>
      sampleTransmissionLineWaves(analysis, {
        phaseRad: (phaseDeg * Math.PI) / 180,
        sampleCount: 121,
        incidentScale: 1,
      }),
    [analysis, phaseDeg]
  );

  const svgGeom = useMemo(() => {
    if (samples.length === 0) return null;
    const w = 480;
    const h = 152;
    const padL = 44; // Source block
    const padR = 44; // Load block
    const padT = 18;
    const padB = 26;
    const innerW = w - padL - padR;
    const innerH = h - padT - padB;
    const midY = padT + innerH / 2;

    let maxEnv = 1.05;
    for (const s of samples) {
      if (s.envelopeMax > maxEnv) maxEnv = s.envelopeMax;
    }
    const yScale = (innerH / 2 - 6) / Math.max(0.5, maxEnv);

    const mapX = (x: number) =>
      analysis.lengthM > 0 ? padL + (x / analysis.lengthM) * innerW : padL;
    const mapY = (v: number) => midY - v * yScale;

    const toPoly = (pick: (s: (typeof samples)[number]) => number) =>
      samples
        .map((s) => `${mapX(s.positionFromSourceM).toFixed(1)},${mapY(pick(s)).toFixed(1)}`)
        .join(' ');

    const envUpper = samples.map(
      (s) => `${mapX(s.positionFromSourceM).toFixed(1)},${mapY(s.envelopeMax).toFixed(1)}`
    );
    const envLower = [...samples]
      .reverse()
      .map((s) => `${mapX(s.positionFromSourceM).toFixed(1)},${mapY(s.envelopeMin).toFixed(1)}`);

    return {
      w,
      h,
      padL,
      padR,
      padT,
      padB,
      innerW,
      innerH,
      midY,
      maxEnv,
      incidentPoly: toPoly((s) => s.incidentV),
      reflectedPoly: toPoly((s) => s.reflectedV),
      totalPoly: toPoly((s) => s.totalV),
      envUpperPoly: toPoly((s) => s.envelopeMax),
      envLowerPoly: toPoly((s) => s.envelopeMin),
      envAreaPoints: [...envUpper, ...envLower].join(' '),
      mapX,
    };
  }, [analysis.lengthM, samples]);

  return (
    <div
      className={`rounded-xl border border-[var(--ml-border)] bg-[var(--ml-bg-plot)] p-2 space-y-1.5 ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
        <span className="text-[11px] font-semibold text-[var(--ml-text-primary)]">
          Wave Propagation &amp; Standing-Wave Envelope
        </span>
        <div className="flex flex-wrap items-center gap-1 text-[10px]">
          <button
            type="button"
            onClick={() => setShowIncident((v) => !v)}
            aria-pressed={showIncident}
            className={`rounded border px-1.5 py-0.5 cursor-pointer ${
              showIncident
                ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold'
                : 'border-[var(--ml-border)] text-[var(--ml-text-muted)]'
            }`}
          >
            v⁺ Inc
          </button>
          <button
            type="button"
            onClick={() => setShowReflected((v) => !v)}
            aria-pressed={showReflected}
            className={`rounded border px-1.5 py-0.5 cursor-pointer ${
              showReflected
                ? 'border-amber-500/50 bg-amber-500/10 text-amber-800 dark:text-amber-300 font-semibold'
                : 'border-[var(--ml-border)] text-[var(--ml-text-muted)]'
            }`}
          >
            v⁻ Ref
          </button>
          <button
            type="button"
            onClick={() => setShowEnvelope((v) => !v)}
            aria-pressed={showEnvelope}
            className={`rounded border px-1.5 py-0.5 cursor-pointer ${
              showEnvelope
                ? 'border-[var(--ml-accent)]/50 bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)] font-semibold'
                : 'border-[var(--ml-border)] text-[var(--ml-text-muted)]'
            }`}
          >
            ±|V(x)|
          </button>
        </div>
      </div>

      {svgGeom && analysis.lengthM > 0 ? (
        <svg
          viewBox={`0 0 ${svgGeom.w} ${svgGeom.h}`}
          role="img"
          aria-label="Analytical voltage wave propagation showing incident wave, reflected wave, total voltage wave, and standing-wave envelope between source and load"
          className="h-[152px] w-full select-none rounded-lg bg-[var(--ml-bg-surface)] border border-[var(--ml-border-subtle)]"
        >
          {/* Line center axis */}
          <line
            x1={svgGeom.padL}
            y1={svgGeom.midY}
            x2={svgGeom.w - svgGeom.padR}
            y2={svgGeom.midY}
            stroke="var(--ml-border-strong)"
            strokeWidth={0.9}
          />

          {/* Standing-wave envelope band */}
          {showEnvelope && (
            <>
              <polygon
                points={svgGeom.envAreaPoints}
                fill="var(--ml-accent)"
                fillOpacity={0.09}
              />
              <polyline
                points={svgGeom.envUpperPoly}
                fill="none"
                stroke="var(--ml-accent)"
                strokeOpacity={0.55}
                strokeDasharray="3 2"
                strokeWidth={0.9}
              />
              <polyline
                points={svgGeom.envLowerPoly}
                fill="none"
                stroke="var(--ml-accent)"
                strokeOpacity={0.55}
                strokeDasharray="3 2"
                strokeWidth={0.9}
              />
            </>
          )}

          {/* Incident wave v+ */}
          {showIncident && (
            <polyline
              points={svgGeom.incidentPoly}
              fill="none"
              stroke="#10b981"
              strokeWidth={1.15}
              strokeDasharray="4 2.5"
              strokeOpacity={0.9}
            />
          )}

          {/* Reflected wave v- */}
          {showReflected && (
            <polyline
              points={svgGeom.reflectedPoly}
              fill="none"
              stroke="#f59e0b"
              strokeWidth={1.15}
              strokeDasharray="2.5 2"
              strokeOpacity={0.9}
            />
          )}

          {/* Total instantaneous voltage wave v(x, φ) */}
          <polyline
            points={svgGeom.totalPoly}
            fill="none"
            stroke="var(--ml-accent)"
            strokeWidth={1.9}
            strokeLinejoin="round"
          />

          {/* Source block */}
          <rect
            x={4}
            y={svgGeom.midY - 22}
            width={svgGeom.padL - 8}
            height={44}
            rx={6}
            fill="var(--ml-bg-subtle)"
            stroke="var(--ml-border-strong)"
            strokeWidth={1}
          />
          <text
            x={4 + (svgGeom.padL - 8) / 2}
            y={svgGeom.midY - 2}
            textAnchor="middle"
            fontSize={7.5}
            fontWeight="bold"
            fill="var(--ml-text-primary)"
          >
            SRC
          </text>
          <text
            x={4 + (svgGeom.padL - 8) / 2}
            y={svgGeom.midY + 9}
            textAnchor="middle"
            fontSize={6.5}
            fontFamily="ui-monospace, monospace"
            fill="var(--ml-text-muted)"
          >
            x=0
          </text>

          {/* Load block */}
          <rect
            x={svgGeom.w - svgGeom.padR + 4}
            y={svgGeom.midY - 22}
            width={svgGeom.padR - 8}
            height={44}
            rx={6}
            fill="var(--ml-bg-subtle)"
            stroke="var(--ml-border-strong)"
            strokeWidth={1}
          />
          <text
            x={svgGeom.w - svgGeom.padR + 4 + (svgGeom.padR - 8) / 2}
            y={svgGeom.midY - 2}
            textAnchor="middle"
            fontSize={7.5}
            fontWeight="bold"
            fill="var(--ml-text-primary)"
          >
            {analysis.loadIsOpenCircuit ? 'OPEN' : 'LOAD'}
          </text>
          <text
            x={svgGeom.w - svgGeom.padR + 4 + (svgGeom.padR - 8) / 2}
            y={svgGeom.midY + 9}
            textAnchor="middle"
            fontSize={6.5}
            fontFamily="ui-monospace, monospace"
            fill="var(--ml-text-muted)"
          >
            d=0
          </text>

          {/* Top & bottom info labels */}
          <text
            x={svgGeom.padL + 2}
            y={12}
            fontSize={7}
            fontFamily="ui-monospace, monospace"
            fill="var(--ml-text-muted)"
          >
            Normalized to |V⁺(input)| = 1.0 · max envelope ≈ {svgGeom.maxEnv.toFixed(2)}
          </text>
          <text
            x={svgGeom.padL + svgGeom.innerW / 2}
            y={svgGeom.h - 7}
            textAnchor="middle"
            fontSize={7.5}
            fontFamily="ui-monospace, monospace"
            fill="var(--ml-text-muted)"
          >
            l = {analysis.lengthM.toFixed(3)} m ({analysis.electricalLengthWavelengths.toFixed(3)} λ ·{' '}
            {analysis.electricalLengthDeg.toFixed(1)}°)
          </text>
          <text
            x={svgGeom.padL}
            y={svgGeom.h - 7}
            fontSize={7}
            fontFamily="ui-monospace, monospace"
            fill="var(--ml-text-muted)"
          >
            Input
          </text>
          <text
            x={svgGeom.w - svgGeom.padR}
            y={svgGeom.h - 7}
            textAnchor="end"
            fontSize={7}
            fontFamily="ui-monospace, monospace"
            fill="var(--ml-text-muted)"
          >
            Load
          </text>
        </svg>
      ) : (
        <div className="flex h-[152px] items-center justify-center rounded-lg border border-dashed border-[var(--ml-border-strong)] bg-[var(--ml-bg-surface)] text-[11px] text-[var(--ml-text-muted)]">
          Set line length l &gt; 0 m to inspect spatial wave propagation.
        </div>
      )}

      {/* Playback / phase control */}
      <div className="flex items-center gap-2 px-0.5 text-[10.5px]">
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          disabled={analysis.lengthM <= 0}
          aria-label={playing ? 'Pause wave phase animation' : 'Play wave phase animation'}
          className="inline-flex h-6 items-center gap-1 rounded border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-2 text-[10.5px] font-semibold text-[var(--ml-text-primary)] hover:bg-[var(--ml-bg-subtle)] disabled:opacity-40 cursor-pointer"
        >
          {playing ? <Pause className="h-3 w-3" aria-hidden="true" /> : <Play className="h-3 w-3" aria-hidden="true" />}
          <span>{playing ? 'Pause' : 'Play'}</span>
        </button>
        <span className="text-[var(--ml-text-muted)] whitespace-nowrap">ωt Phase</span>
        <input
          type="range"
          min={0}
          max={360}
          step={1}
          aria-label="Wave propagation phase in degrees"
          value={Math.round(phaseDeg)}
          onChange={(e) => {
            setPlaying(false);
            setPhaseDeg(Number(e.target.value));
          }}
          className="flex-1 accent-[var(--ml-accent)] cursor-pointer"
        />
        <span className="w-[38px] text-right font-mono font-semibold tabular-nums text-[var(--ml-text-primary)]">
          {Math.round(phaseDeg)}°
        </span>
      </div>
    </div>
  );
}
