import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Sliders,
  Square,
  Volume2,
} from 'lucide-react';
import { useChartTheme } from '../../context/ThemeContext';
import { createWavObjectUrl } from '../../services/media/browserMediaDecoder';
import { getSpectrumWindowExplanation } from '../../simulation-engine/mediaAudioProcessing';
import type { PlaybackSpeed } from '../../simulation-engine/playbackClock';
import { PlaybackSpeedSelector } from '../lab/PlaybackSpeedSelector';
import type { AudioDspOperation, AudioDspResult } from '../../types/mediaLab';

interface AudioDspComparisonPanelProps {
  result: AudioDspResult;
  playbackSpeed?: PlaybackSpeed;
  onPlaybackSpeedChange?: (speed: PlaybackSpeed) => void;
}

type DspCompareViewMode = 'overlay' | 'original' | 'processed';

function formatOperationLabel(op: AudioDspOperation): string {
  switch (op) {
    case 'gain':
      return 'Linear Gain Scaling y[n] = G·x[n]';
    case 'lowpass':
      return 'Zero-Phase 4th-Order Butterworth LPF';
    case 'highpass':
      return 'Zero-Phase 4th-Order Butterworth HPF';
    case 'bandpass':
      return 'Zero-Phase Butterworth Band-Pass Filter';
    case 'bandstop':
      return 'Zero-Phase Notch / Band-Stop Filter';
    case 'awgn':
      return 'Additive White Gaussian Noise y[n] = x[n] + v[n]';
    case 'distortion':
      return 'Nonlinear Clipping / Saturation Distortion';
  }
}

function buildScaledMirrorPath(
  env: Float32Array,
  ampScale: number,
  w = 640,
  h = 156
): string {
  const len = env.length;
  if (len === 0) return '';
  const safeScale = Math.max(0.05, ampScale);
  const mid = h / 2;
  const ptsTop: string[] = [];
  const ptsBot: string[] = [];
  for (let i = 0; i < len; i++) {
    const x = (i / Math.max(1, len - 1)) * w;
    const norm = Math.min(1.04, env[i] / safeScale);
    const amp = norm * (h * 0.43);
    ptsTop.push(`${x.toFixed(1)},${(mid - amp).toFixed(1)}`);
    ptsBot.unshift(`${x.toFixed(1)},${(mid + amp).toFixed(1)}`);
  }
  return `M${ptsTop.join(' L')} L${ptsBot.join(' L')} Z`;
}

function buildSpectrumSvgPath(
  bins: Array<{ freqHz: number; db: number }>,
  minFreqHz: number,
  maxFreqHz: number,
  w = 640,
  h = 166
): string {
  if (bins.length === 0) return '';
  const span = Math.max(1, maxFreqHz - minFreqHz);
  return bins
    .map((pt, i) => {
      const x = Math.min(w, Math.max(0, ((pt.freqHz - minFreqHz) / span) * w));
      const db = Math.max(-90, Math.min(0, pt.db));
      const y = h - 14 - ((db + 90) / 90) * (h - 24);
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

export function AudioDspComparisonPanel({
  result,
  playbackSpeed,
  onPlaybackSpeedChange,
}: AudioDspComparisonPanelProps) {
  const palette = useChartTheme();
  const isLight = palette.mode === 'light';
  const origAudioRef = useRef<HTMLAudioElement | null>(null);
  const procAudioRef = useRef<HTMLAudioElement | null>(null);

  const [activeTrack, setActiveTrack] = useState<'none' | 'original' | 'processed'>('none');
  const [viewMode, setViewMode] = useState<DspCompareViewMode>('overlay');
  const [internalSpeed, setInternalSpeed] = useState<PlaybackSpeed>(1);
  const activeSpeed = playbackSpeed ?? internalSpeed;
  const handleSpeedChange = onPlaybackSpeedChange ?? setInternalSpeed;

  const originalWavUrl = useMemo(
    () => createWavObjectUrl(result.originalSamples, result.sampleRateHz),
    [result.originalSamples, result.sampleRateHz]
  );
  const processedWavUrl = useMemo(
    () => createWavObjectUrl(result.processedSamples, result.sampleRateHz),
    [result.processedSamples, result.sampleRateHz]
  );

  useEffect(() => {
    setActiveTrack('none');
  }, [result]);

  useEffect(() => {
    if (origAudioRef.current) origAudioRef.current.playbackRate = activeSpeed;
    if (procAudioRef.current) procAudioRef.current.playbackRate = activeSpeed;
  }, [activeSpeed, originalWavUrl, processedWavUrl]);

  useEffect(() => {
    return () => {
      URL.revokeObjectURL(originalWavUrl);
    };
  }, [originalWavUrl]);

  useEffect(() => {
    return () => {
      URL.revokeObjectURL(processedWavUrl);
    };
  }, [processedWavUrl]);

  const handleSwitchListen = async (target: 'original' | 'processed') => {
    const orig = origAudioRef.current;
    const proc = procAudioRef.current;
    if (!orig || !proc) return;

    if (activeTrack === target) {
      orig.pause();
      proc.pause();
      setActiveTrack('none');
      return;
    }

    const fromEl = target === 'original' ? proc : orig;
    const toEl = target === 'original' ? orig : proc;
    const syncTime = Number.isFinite(fromEl.currentTime) ? fromEl.currentTime : 0;

    fromEl.pause();
    toEl.playbackRate = activeSpeed;
    if (Number.isFinite(toEl.duration) && syncTime < toEl.duration) {
      toEl.currentTime = syncTime;
    } else {
      toEl.currentTime = 0;
    }

    try {
      await toEl.play();
      setActiveTrack(target);
    } catch {
      setActiveTrack('none');
    }
  };

  const origStats = result.originalStats;
  const procStats = result.processedStats;
  const sharedAmpScale = Math.max(1.0, origStats.peakAmplitude, procStats.peakAmplitude);
  const durationSec = result.originalSamples.length / Math.max(1, result.sampleRateHz);

  const waveformPaths = useMemo(
    () => ({
      orig: buildScaledMirrorPath(result.originalEnvelope, sharedAmpScale),
      proc: buildScaledMirrorPath(result.processedEnvelope, sharedAmpScale),
    }),
    [result.originalEnvelope, result.processedEnvelope, sharedAmpScale]
  );

  const spectrumInfo = useMemo(() => {
    const bins = result.originalSpectrum;
    const minFreq = bins.length > 0 ? bins[0].freqHz : result.spectrumView === 'two-sided' ? -result.sampleRateHz / 2 : 0;
    const maxFreq = bins.length > 0 ? bins[bins.length - 1].freqHz : result.sampleRateHz / 2;
    return {
      minFreq,
      maxFreq,
      origPath: buildSpectrumSvgPath(result.originalSpectrum, minFreq, maxFreq),
      procPath: buildSpectrumSvgPath(result.processedSpectrum, minFreq, maxFreq),
      filterPath: result.filterResponseDb
        ? buildSpectrumSvgPath(result.filterResponseDb, minFreq, maxFreq)
        : '',
    };
  }, [
    result.originalSpectrum,
    result.processedSpectrum,
    result.filterResponseDb,
    result.sampleRateHz,
    result.spectrumView,
  ]);

  const windowNote = useMemo(
    () => getSpectrumWindowExplanation(result.windowType, result.fftSize, result.sampleRateHz),
    [result.windowType, result.fftSize, result.sampleRateHz]
  );

  const clipRailYTop = 78 - (1.0 / sharedAmpScale) * (156 * 0.43);
  const clipRailYBot = 78 + (1.0 / sharedAmpScale) * (156 * 0.43);

  return (
    <section
      className="ml-reveal rounded-2xl border ml-card p-4 sm:p-6 lg:p-7 space-y-4 sm:space-y-6"
      aria-label="Direct audio DSP analysis results"
    >
      {/* Header + View Mode + A/B Switcher */}
      <div className="flex flex-col gap-3.5 xl:flex-row xl:items-center xl:justify-between border-b border-[var(--ml-border)] pb-4 sm:pb-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-medium text-[var(--ml-accent-text)]">
            <Sliders className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {formatOperationLabel(result.config.operation)} · Computed in {Math.max(1, Math.round(result.processingTimeMs))} ms
            </span>
          </div>
          <h2 className="mt-1 sm:mt-1.5 ml-h2">
            Direct Signal Processing Comparison
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="ml-segmented" role="group" aria-label="DSP comparison view mode">
            {(['overlay', 'original', 'processed'] as const).map((vm) => (
              <button
                key={vm}
                type="button"
                aria-pressed={viewMode === vm}
                data-active={viewMode === vm}
                onClick={() => setViewMode(vm)}
                className="ml-segmented-tab !min-h-[38px] !px-3 text-xs sm:text-sm whitespace-nowrap"
              >
                {vm === 'overlay' ? 'Side-by-Side / Overlay' : vm === 'original' ? 'Original Only' : 'Processed Only'}
              </button>
            ))}
          </div>

          <PlaybackSpeedSelector
            compact
            speed={activeSpeed}
            onSpeedChange={handleSpeedChange}
          />

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleSwitchListen('original')}
              aria-pressed={activeTrack === 'original'}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs sm:text-sm font-semibold cursor-pointer transition-colors ${
                activeTrack === 'original'
                  ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]'
                  : 'ml-panel text-[var(--ml-text-primary)] hover:border-[var(--ml-accent)]'
              }`}
            >
              {activeTrack === 'original' ? <Square className="h-3.5 w-3.5" aria-hidden="true" /> : <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />}
              <span>A: Original</span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchListen('processed')}
              aria-pressed={activeTrack === 'processed'}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs sm:text-sm font-semibold cursor-pointer transition-colors ${
                activeTrack === 'processed'
                  ? 'bg-emerald-700 text-white dark:bg-emerald-400 dark:text-slate-950'
                  : 'bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400'
              }`}
            >
              {activeTrack === 'processed' ? <Square className="h-3.5 w-3.5" aria-hidden="true" /> : <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />}
              <span>B: Processed</span>
            </button>
          </div>
        </div>
      </div>

      {/* Warnings */}
      {result.warnings.length > 0 && (
        <div
          role="status"
          className="rounded-xl border border-amber-500/45 bg-amber-50 p-3.5 sm:p-4 text-xs sm:text-sm text-amber-950 dark:bg-amber-500/10 dark:text-amber-200 space-y-1.5"
        >
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <span>Signal Integrity &amp; Clipping Alerts</span>
          </div>
          <ul className="space-y-1 pl-6 list-disc">
            {result.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {/* A/B Audio Players */}
      <div className={`grid gap-3.5 sm:gap-5 ${viewMode === 'overlay' ? 'md:grid-cols-2' : ''}`}>
        {viewMode !== 'processed' && (
          <div className="min-w-0 rounded-xl border ml-panel p-3.5 sm:p-5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-[15px]">
              <span className="font-semibold text-[var(--ml-accent-text)]">
                A · Original Signal ({result.sampleRateHz.toLocaleString()} Hz)
              </span>
              <span className="font-mono text-[var(--ml-text-muted)] tabular-nums">
                Peak {origStats.peakAmplitude.toFixed(3)} V · RMS {origStats.rmsAmplitude.toFixed(3)} V
              </span>
            </div>
            <audio
              ref={origAudioRef}
              controls
              src={originalWavUrl}
              onPlay={() => {
                procAudioRef.current?.pause();
                setActiveTrack('original');
              }}
              onPause={() => setActiveTrack((p) => (p === 'original' ? 'none' : p))}
              onEnded={() => setActiveTrack('none')}
              onLoadedMetadata={(e) => {
                e.currentTarget.playbackRate = activeSpeed;
              }}
              aria-label="Original audio signal player"
              className="w-full max-w-full min-w-0"
            />
          </div>
        )}

        {viewMode !== 'original' && (
          <div className="min-w-0 rounded-xl border border-emerald-600/35 bg-emerald-50/40 p-3.5 sm:p-5 space-y-2.5 dark:border-emerald-500/30 dark:bg-[#141920]">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-[15px]">
              <span className="font-semibold text-emerald-800 dark:text-emerald-300">
                B · Processed Output
              </span>
              <span className="font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
                Peak {procStats.peakAmplitude.toFixed(3)} V · RMS {procStats.rmsAmplitude.toFixed(3)} V
              </span>
            </div>
            <audio
              ref={procAudioRef}
              controls
              src={processedWavUrl}
              onPlay={() => {
                origAudioRef.current?.pause();
                setActiveTrack('processed');
              }}
              onPause={() => setActiveTrack((p) => (p === 'processed' ? 'none' : p))}
              onEnded={() => setActiveTrack('none')}
              onLoadedMetadata={(e) => {
                e.currentTarget.playbackRate = activeSpeed;
              }}
              aria-label="Processed audio signal player"
              className="w-full max-w-full min-w-0"
            />
          </div>
        )}
      </div>

      {/* Telemetry Cards */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 sm:grid-cols-3 lg:grid-cols-6">
        <div className="ml-metric-tile">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Peak (Orig → Proc)</div>
          <div className="mt-1 truncate font-mono text-xs sm:text-base font-bold text-[var(--ml-accent-text)] tabular-nums">
            {origStats.peakAmplitude.toFixed(3)} → {procStats.peakAmplitude.toFixed(3)} V
          </div>
        </div>
        <div className="ml-metric-tile">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">RMS (Orig → Proc)</div>
          <div className="mt-1 truncate font-mono text-xs sm:text-base font-bold text-[var(--ml-text-primary)] tabular-nums">
            {origStats.rmsAmplitude.toFixed(3)} → {procStats.rmsAmplitude.toFixed(3)} V
          </div>
        </div>
        <div className="ml-metric-tile">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Dominant Freq</div>
          <div className="mt-1 truncate font-mono text-xs sm:text-base font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
            {Math.round(origStats.dominantFreqHz)} → {Math.round(procStats.dominantFreqHz)} Hz
          </div>
        </div>
        <div className="ml-metric-tile">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">
            {result.measuredSnrDb !== undefined ? 'Measured SNR' : 'Diff RMSE'}
          </div>
          <div className="mt-1 truncate font-mono text-sm sm:text-lg font-bold text-[var(--ml-accent-text)] tabular-nums">
            {result.measuredSnrDb !== undefined
              ? `${result.measuredSnrDb.toFixed(2)} dB`
              : `${result.reconstructionRmse.toFixed(3)} V`}
          </div>
        </div>
        <div className="ml-metric-tile">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Clipping %</div>
          <div className="mt-1 truncate font-mono text-sm sm:text-lg font-bold text-[var(--ml-text-primary)] tabular-nums">
            {procStats.clippingPct.toFixed(2)}%
          </div>
        </div>
        <div className="ml-metric-tile">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">THD (Orig → Proc)</div>
          <div className="mt-1 truncate font-mono text-xs sm:text-base font-bold text-[var(--ml-text-primary)] tabular-nums">
            {origStats.thdPct !== null ? `${origStats.thdPct.toFixed(1)}%` : '—'} → {procStats.thdPct !== null ? `${procStats.thdPct.toFixed(1)}%` : '—'}
          </div>
        </div>
      </div>

      {/* Waveform & Spectrum with |H(f)| Filter Curve */}
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
        <div className="min-w-0 rounded-xl border ml-panel p-3.5 sm:p-5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ml-border-subtle)] pb-2 text-xs sm:text-[15px]">
            <span className="flex items-center gap-2 font-semibold text-[var(--ml-text-primary)]">
              <Activity className="h-4 w-4 text-[var(--ml-accent-text)] shrink-0" aria-hidden="true" />
              Un-Normalized Waveform Envelope (±{sharedAmpScale.toFixed(2)} V)
            </span>
            <span className="text-xs sm:text-sm text-[var(--ml-text-body)]">
              {viewMode !== 'processed' && <span className="font-medium text-[var(--ml-accent-text)]">Original (Teal)</span>}
              {viewMode === 'overlay' && ' · '}
              {viewMode !== 'original' && <span className="font-medium text-amber-700 dark:text-amber-400">Processed (Amber)</span>}
            </span>
          </div>
          <svg
            viewBox="0 0 640 156"
            role="img"
            className="w-full rounded-xl border ml-plot"
            aria-label="Original vs processed DSP audio envelope"
          >
            <line x1="0" y1="78" x2="640" y2="78" stroke={palette.axis} strokeWidth="1" />
            {procStats.clippingPct > 0 && (
              <>
                <line x1="0" y1={clipRailYTop} x2="640" y2={clipRailYTop} stroke="#ef4444" strokeDasharray="4 3" strokeWidth="1" />
                <line x1="0" y1={clipRailYBot} x2="640" y2={clipRailYBot} stroke="#ef4444" strokeDasharray="4 3" strokeWidth="1" />
              </>
            )}
            <text x="8" y="16" fill={palette.tick} fontSize="10" fontFamily="monospace">+{sharedAmpScale.toFixed(2)} V</text>
            <text x="8" y="148" fill={palette.tick} fontSize="10" fontFamily="monospace">-{sharedAmpScale.toFixed(2)} V</text>
            {viewMode !== 'processed' && waveformPaths.orig && (
              <path
                d={waveformPaths.orig}
                fill={isLight ? 'rgba(8,127,140,0.22)' : 'rgba(53,198,200,0.24)'}
                stroke={palette.tracePrimary}
                strokeWidth="1.2"
              />
            )}
            {viewMode !== 'original' && waveformPaths.proc && (
              <path
                d={waveformPaths.proc}
                fill={isLight ? 'rgba(201,106,9,0.2)' : 'rgba(251,191,36,0.22)'}
                stroke={palette.traceDemod}
                strokeWidth="1.2"
              />
            )}
          </svg>
          <div className="flex justify-between font-mono text-xs text-[var(--ml-text-muted)]">
            <span>0.00 s</span>
            <span>{(durationSec / 2).toFixed(2)} s</span>
            <span>{durationSec.toFixed(2)} s</span>
          </div>
        </div>

        <div className="min-w-0 rounded-xl border ml-panel p-3.5 sm:p-5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ml-border-subtle)] pb-2 text-xs sm:text-[15px]">
            <span className="font-semibold text-[var(--ml-text-primary)]">
              {result.spectrumView === 'two-sided' ? 'Two-Sided Spectrum (dB)' : 'One-Sided Spectrum (dB)'}
              {spectrumInfo.filterPath ? ' + |H(f)|' : ''}
            </span>
            <span className="font-mono text-xs text-[var(--ml-accent-text)]">
              N={result.fftSize} · Δf={result.frequencyResolutionHz.toFixed(2)} Hz
            </span>
          </div>
          <svg
            viewBox="0 0 640 166"
            role="img"
            className="w-full rounded-xl border ml-plot"
            aria-label="DSP audio spectrum comparison with optional filter response"
          >
            <line x1="0" y1="36" x2="640" y2="36" stroke={palette.gridStrong} strokeDasharray="3 3" strokeWidth="1" />
            <line x1="0" y1="96" x2="640" y2="96" stroke={palette.gridStrong} strokeDasharray="3 3" strokeWidth="1" />
            <text x="8" y="20" fill={palette.tick} fontSize="10" fontFamily="monospace">0 dB</text>
            <text x="8" y="92" fill={palette.tick} fontSize="10" fontFamily="monospace">-45 dB</text>
            {viewMode !== 'processed' && spectrumInfo.origPath && (
              <path d={spectrumInfo.origPath} fill="none" stroke={palette.tracePrimary} strokeDasharray="5 3" strokeWidth="1.6" opacity="0.88" />
            )}
            {viewMode !== 'original' && spectrumInfo.procPath && (
              <path d={spectrumInfo.procPath} fill="none" stroke={palette.traceMessage} strokeWidth="1.8" />
            )}
            {spectrumInfo.filterPath && (
              <path d={spectrumInfo.filterPath} fill="none" stroke={palette.traceDemod} strokeDasharray="6 3" strokeWidth="2.0" />
            )}
          </svg>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ml-text-muted)] font-mono">
            <span>{(spectrumInfo.minFreq / 1000).toFixed(2)} kHz</span>
            <span>
              <span className="text-[var(--ml-accent-text)]">Orig (Dashed)</span> ·{' '}
              <span className="text-emerald-700 dark:text-emerald-400">Proc (Solid)</span>
              {spectrumInfo.filterPath ? <span className="text-amber-700 dark:text-amber-300"> · |H(f)| (Amber)</span> : null}
            </span>
            <span>{(spectrumInfo.maxFreq / 1000).toFixed(2)} kHz</span>
          </div>
          <p className="text-xs leading-relaxed text-[var(--ml-text-muted)]">{windowNote}</p>
        </div>
      </div>

      {/* Theory -> Expected -> Actual -> Explanation */}
      <div className="rounded-xl border border-[var(--ml-accent)]/30 bg-[var(--ml-accent-soft)] p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ml-border-subtle)] pb-2.5">
          <div className="flex items-center gap-2 text-sm sm:text-base font-semibold text-[var(--ml-accent-text)]">
            <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Scientific Interpretation: Theory → Expected → Actual → Explanation</span>
          </div>
          <span
            className={`rounded-md px-2 py-0.5 font-mono text-xs font-semibold ${
              result.interpretation.agreesWithTheory
                ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
            }`}
          >
            {result.interpretation.agreesWithTheory ? 'Consistent with Model' : 'Clipping / Variance Present'}
          </span>
        </div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4 text-xs sm:text-sm leading-relaxed">
          <div className="rounded-lg border ml-card p-3 space-y-1">
            <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-accent-text)]">1. Theory</div>
            <p className="text-[var(--ml-text-body)]">{result.interpretation.theory}</p>
          </div>
          <div className="rounded-lg border ml-card p-3 space-y-1">
            <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-indigo-text)]">2. Expected Result</div>
            <p className="text-[var(--ml-text-body)]">{result.interpretation.expectedResult}</p>
          </div>
          <div className="rounded-lg border ml-card p-3 space-y-1">
            <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">3. Actual Measured</div>
            <p className="text-[var(--ml-text-body)]">{result.interpretation.actualResult}</p>
          </div>
          <div className="rounded-lg border ml-card p-3 space-y-1">
            <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-text-primary)]">4. Explanation</div>
            <p className="text-[var(--ml-text-body)]">{result.interpretation.explanation}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
