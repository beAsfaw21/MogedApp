import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Radio,
  Square,
  Volume2,
} from 'lucide-react';
import { useChartTheme } from '../../context/ThemeContext';
import { createWavObjectUrl } from '../../services/media/browserMediaDecoder';
import { getSpectrumWindowExplanation } from '../../simulation-engine/mediaAudioProcessing';
import type { PlaybackSpeed } from '../../simulation-engine/playbackClock';
import { PlaybackSpeedSelector } from '../lab/PlaybackSpeedSelector';
import type { AudioTransmissionResult } from '../../types/mediaLab';

interface AudioComparisonPanelProps {
  result: AudioTransmissionResult;
  playbackSpeed?: PlaybackSpeed;
  onPlaybackSpeedChange?: (speed: PlaybackSpeed) => void;
}

type AudioCompareViewMode = 'overlay' | 'original' | 'recovered';

function formatModeTitle(mode: AudioTransmissionResult['config']['mode']): string {
  switch (mode) {
    case 'am':
      return 'Conventional AM';
    case 'dsb-sc':
      return 'DSB-SC (Coherent Detection)';
    case 'ssb-usb':
      return 'SSB-USB (Upper Sideband)';
    case 'ssb-lsb':
      return 'SSB-LSB (Lower Sideband)';
    case 'vsb-am':
      return 'VSB-AM (Vestigial Sideband)';
    case 'fm':
      return 'Frequency Modulation (FM)';
    case 'pm':
      return 'Phase Modulation (PM)';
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

export function AudioComparisonPanel({
  result,
  playbackSpeed,
  onPlaybackSpeedChange,
}: AudioComparisonPanelProps) {
  const palette = useChartTheme();
  const isLight = palette.mode === 'light';
  const originalAudioRef = useRef<HTMLAudioElement | null>(null);
  const recoveredAudioRef = useRef<HTMLAudioElement | null>(null);
  const [activeListenTrack, setActiveListenTrack] = useState<'none' | 'original' | 'recovered'>('none');
  const [viewMode, setViewMode] = useState<AudioCompareViewMode>('overlay');
  const [mobileNotesOpen, setMobileNotesOpen] = useState(false);
  const [internalSpeed, setInternalSpeed] = useState<PlaybackSpeed>(1);
  const activeSpeed = playbackSpeed ?? internalSpeed;
  const handleSpeedChange = onPlaybackSpeedChange ?? setInternalSpeed;

  const originalWavUrl = useMemo(
    () => createWavObjectUrl(result.originalResampled, result.sampleRateHz),
    [result.originalResampled, result.sampleRateHz]
  );
  const recoveredWavUrl = useMemo(
    () => createWavObjectUrl(result.recoveredSamples, result.sampleRateHz),
    [result.recoveredSamples, result.sampleRateHz]
  );

  useEffect(() => {
    setActiveListenTrack('none');
  }, [result]);

  useEffect(() => {
    if (originalAudioRef.current) originalAudioRef.current.playbackRate = activeSpeed;
    if (recoveredAudioRef.current) recoveredAudioRef.current.playbackRate = activeSpeed;
  }, [activeSpeed, originalWavUrl, recoveredWavUrl]);

  useEffect(() => {
    return () => {
      URL.revokeObjectURL(originalWavUrl);
    };
  }, [originalWavUrl]);

  useEffect(() => {
    return () => {
      URL.revokeObjectURL(recoveredWavUrl);
    };
  }, [recoveredWavUrl]);

  // Synchronized A/B audio switcher: pauses inactive player and aligns playback timestamp
  const handleSwitchListenTrack = async (target: 'original' | 'recovered') => {
    const orig = originalAudioRef.current;
    const rec = recoveredAudioRef.current;
    if (!orig || !rec) return;

    if (activeListenTrack === target) {
      orig.pause();
      rec.pause();
      setActiveListenTrack('none');
      return;
    }

    const fromEl = target === 'original' ? rec : orig;
    const toEl = target === 'original' ? orig : rec;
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
      setActiveListenTrack(target);
    } catch {
      setActiveListenTrack('none');
    }
  };

  const m = result.metrics;
  const durationSec = result.originalResampled.length / Math.max(1, result.sampleRateHz);
  const sharedAmpScale = useMemo(() => {
    return Math.max(1.0, m.originalPeakAmplitude, m.recoveredPeakAmplitude);
  }, [m.originalPeakAmplitude, m.recoveredPeakAmplitude]);

  const waveformPaths = useMemo(() => {
    return {
      orig: buildScaledMirrorPath(result.originalEnvelope, sharedAmpScale),
      rec: buildScaledMirrorPath(result.recoveredEnvelope, sharedAmpScale),
    };
  }, [result.originalEnvelope, result.recoveredEnvelope, sharedAmpScale]);

  const spectrumInfo = useMemo(() => {
    const bins = result.originalSpectrum;
    const minFreq = bins.length > 0 ? bins[0].freqHz : result.spectrumView === 'two-sided' ? -result.sampleRateHz / 2 : 0;
    const maxFreq = bins.length > 0 ? bins[bins.length - 1].freqHz : result.sampleRateHz / 2;
    return {
      minFreq,
      maxFreq,
      origPath: buildSpectrumSvgPath(result.originalSpectrum, minFreq, maxFreq),
      recPath: buildSpectrumSvgPath(result.recoveredSpectrum, minFreq, maxFreq),
    };
  }, [result.originalSpectrum, result.recoveredSpectrum, result.sampleRateHz, result.spectrumView]);

  const amEnvelopePath = useMemo(() => {
    if (!result.txAmEnvelopePreview || result.txAmEnvelopePreview.length === 0) return '';
    const arr = result.txAmEnvelopePreview;
    let peak = 1;
    for (let i = 0; i < arr.length; i++) {
      if (Math.abs(arr[i]) > peak) peak = Math.abs(arr[i]);
    }
    const w = 640;
    const h = 110;
    const mid = h / 2;
    return arr
      .map((val, i) => {
        const x = (i / Math.max(1, arr.length - 1)) * w;
        const y = mid - (val / peak) * (h * 0.4);
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [result.txAmEnvelopePreview]);

  const rfSpectrumInfo = useMemo(() => {
    if (!result.rfSpectrum || result.rfSpectrum.length === 0) return null;
    const bins = result.rfSpectrum;
    const minF = bins[0].freqHz;
    const maxF = bins[bins.length - 1].freqHz;
    return {
      minF,
      maxF,
      path: buildSpectrumSvgPath(bins, minF, maxF, 640, 110),
    };
  }, [result.rfSpectrum]);

  const windowNote = useMemo(
    () => getSpectrumWindowExplanation(result.windowType, m.fftSize, result.sampleRateHz),
    [result.windowType, m.fftSize, result.sampleRateHz]
  );

  const detectorLabel =
    m.mode === 'am'
      ? result.config.amDetectorType === 'coherent'
        ? 'Coherent Sync Detector'
        : 'Envelope Detector'
      : null;

  return (
    <section
      className="ml-reveal rounded-2xl border ml-card p-4 sm:p-6 lg:p-7 space-y-4 sm:space-y-6"
      aria-label="Audio transmission comparison results"
    >
      {/* Header + A/B Switcher & View Modes */}
      <div className="flex flex-col gap-3.5 xl:flex-row xl:items-center xl:justify-between border-b border-[var(--ml-border)] pb-4 sm:pb-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-medium text-emerald-700 dark:text-emerald-400">
            <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {formatModeTitle(m.mode)}
              {detectorLabel ? ` · ${detectorLabel}` : ''} · Computed in {Math.round(m.processingTimeMs)} ms
            </span>
          </div>
          <h2 className="mt-1 sm:mt-1.5 ml-h2">
            Original vs. Recovered Audio Evaluation
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="ml-segmented" role="group" aria-label="Waveform comparison view mode">
            {(['overlay', 'original', 'recovered'] as const).map((vm) => (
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
              onClick={() => handleSwitchListenTrack('original')}
              aria-pressed={activeListenTrack === 'original'}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs sm:text-sm font-semibold cursor-pointer transition-colors ${
                activeListenTrack === 'original'
                  ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]'
                  : 'ml-panel text-[var(--ml-text-primary)] hover:border-[var(--ml-accent)]'
              }`}
            >
              {activeListenTrack === 'original' ? <Square className="h-3.5 w-3.5" aria-hidden="true" /> : <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />}
              <span>A: Original</span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchListenTrack('recovered')}
              aria-pressed={activeListenTrack === 'recovered'}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-xs sm:text-sm font-semibold cursor-pointer transition-colors ${
                activeListenTrack === 'recovered'
                  ? 'bg-emerald-700 text-white dark:bg-emerald-400 dark:text-slate-950'
                  : 'bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400'
              }`}
            >
              {activeListenTrack === 'recovered' ? <Square className="h-3.5 w-3.5" aria-hidden="true" /> : <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />}
              <span>B: Recovered</span>
            </button>
          </div>
        </div>
      </div>

      {/* Scientific Warnings Banner */}
      {result.warnings.length > 0 && (
        <div
          role="status"
          className="rounded-xl border border-amber-500/45 bg-amber-50 p-3.5 sm:p-4 text-xs sm:text-sm text-amber-950 dark:bg-amber-500/10 dark:text-amber-200 space-y-1.5"
        >
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <span>Physical Link &amp; Assumption Warnings</span>
          </div>
          <ul className="space-y-1 pl-6 list-disc">
            {result.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Synchronized Audio Players (A/B Never Overlap) */}
      <div className={`grid gap-3.5 sm:gap-5 ${viewMode === 'overlay' ? 'md:grid-cols-2' : ''}`}>
        {viewMode !== 'recovered' && (
          <div className="min-w-0 rounded-xl border ml-panel p-3.5 sm:p-5 space-y-2.5 sm:space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-[15px]">
              <span className="font-semibold text-[var(--ml-accent-text)]">
                A · Original Reference ({result.sampleRateHz.toLocaleString()} Hz)
              </span>
              <span className="font-mono text-[var(--ml-text-muted)] tabular-nums">
                Peak {m.originalPeakAmplitude.toFixed(3)} V · RMS {m.originalRmsAmplitude.toFixed(3)} V
              </span>
            </div>
            <audio
              ref={originalAudioRef}
              controls
              src={originalWavUrl}
              onPlay={() => {
                recoveredAudioRef.current?.pause();
                setActiveListenTrack('original');
              }}
              onPause={() => setActiveListenTrack((prev) => (prev === 'original' ? 'none' : prev))}
              onEnded={() => setActiveListenTrack('none')}
              onLoadedMetadata={(e) => {
                e.currentTarget.playbackRate = activeSpeed;
              }}
              aria-label="Original audio player"
              className="w-full max-w-full min-w-0"
            />
          </div>
        )}

        {viewMode !== 'original' && (
          <div className="min-w-0 rounded-xl border border-emerald-600/35 bg-emerald-50/40 p-3.5 sm:p-5 space-y-2.5 sm:space-y-3 dark:border-emerald-500/30 dark:bg-[#141920]">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-[15px]">
              <span className="font-semibold text-emerald-800 dark:text-emerald-300">
                B · Recovered Output After Channel
              </span>
              <span className="font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
                Peak {m.recoveredPeakAmplitude.toFixed(3)} V · RMS {m.recoveredRmsAmplitude.toFixed(3)} V
              </span>
            </div>
            <audio
              ref={recoveredAudioRef}
              controls
              src={recoveredWavUrl}
              onPlay={() => {
                originalAudioRef.current?.pause();
                setActiveListenTrack('recovered');
              }}
              onPause={() => setActiveListenTrack((prev) => (prev === 'recovered' ? 'none' : prev))}
              onEnded={() => setActiveListenTrack('none')}
              onLoadedMetadata={(e) => {
                e.currentTarget.playbackRate = activeSpeed;
              }}
              aria-label="Recovered demodulated audio player"
              className="w-full max-w-full min-w-0"
            />
          </div>
        )}
      </div>

      {/* Quantitative Telemetry Cards */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-8">
        <div className="ml-metric-tile">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Output SNR</div>
          <div className="mt-1 truncate font-mono text-sm sm:text-lg font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
            {m.outputSnrDb.toFixed(1)} dB
          </div>
        </div>
        <div className="ml-metric-tile">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Pre-Det SNR</div>
          <div className="mt-1 truncate font-mono text-sm sm:text-lg font-bold text-[var(--ml-text-primary)] tabular-nums">
            {m.preDetectionSnrDb.toFixed(1)} dB
          </div>
        </div>
        <div className="ml-metric-tile">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Dominant Freq</div>
          <div className="mt-1 truncate font-mono text-xs sm:text-sm font-bold text-[var(--ml-accent-text)] tabular-nums">
            {Math.round(m.dominantFreqOriginalHz)}→{Math.round(m.dominantFreqRecoveredHz)} Hz
          </div>
        </div>
        <div className="ml-metric-tile">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Occupied RF BW</div>
          <div className="mt-1 truncate font-mono text-sm sm:text-lg font-bold text-[var(--ml-text-primary)] tabular-nums">
            {m.effectiveBandwidthHz >= 1000
              ? `${(m.effectiveBandwidthHz / 1000).toFixed(2)} kHz`
              : `${Math.round(m.effectiveBandwidthHz)} Hz`}
          </div>
        </div>
        <div className="ml-metric-tile">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">RMSE / Rel Err</div>
          <div className="mt-1 truncate font-mono text-xs sm:text-sm font-bold text-[var(--ml-text-primary)] tabular-nums">
            {m.reconstructionRmse.toFixed(3)} V · {m.relativeErrorPct.toFixed(1)}%
          </div>
        </div>
        <div className="ml-metric-tile">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Spectral Corr</div>
          <div className="mt-1 truncate font-mono text-sm sm:text-lg font-bold text-[var(--ml-accent-text)] tabular-nums">
            {(m.spectralCorrelation * 100).toFixed(1)}%
          </div>
        </div>
        <div className="ml-metric-tile">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">
            {m.unwantedSidebandSuppressionDb !== undefined ? 'Image Supp.' : 'Sideband Pwr'}
          </div>
          <div className="mt-1 truncate font-mono text-sm sm:text-lg font-bold text-[var(--ml-accent-text)] tabular-nums">
            {m.unwantedSidebandSuppressionDb !== undefined
              ? `${m.unwantedSidebandSuppressionDb.toFixed(1)} dB`
              : `${m.sidebandPowerPct.toFixed(1)}%`}
          </div>
        </div>
        <div className="ml-metric-tile">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">
            {m.thdRecoveredPct !== null ? 'Rec THD / Clip' : 'Clipping Dist.'}
          </div>
          <div className="mt-1 truncate font-mono text-xs sm:text-sm font-bold text-[var(--ml-text-primary)] tabular-nums">
            {m.thdRecoveredPct !== null
              ? `${m.thdRecoveredPct.toFixed(1)}% / ${m.clippingPct.toFixed(1)}%`
              : `${m.clippingPct.toFixed(2)}%`}
          </div>
        </div>
      </div>

      {/* Calibrated Waveform & Spectrum Plots */}
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
        <div className="min-w-0 rounded-xl border ml-panel p-3.5 sm:p-5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ml-border-subtle)] pb-2 text-xs sm:text-[15px]">
            <span className="flex items-center gap-2 font-semibold text-[var(--ml-text-primary)]">
              <Activity className="h-4 w-4 text-[var(--ml-accent-text)] shrink-0" aria-hidden="true" />
              Time-Domain Envelope (±{sharedAmpScale.toFixed(2)} V shared scale)
            </span>
            <span className="text-xs sm:text-sm text-[var(--ml-text-body)]">
              {viewMode !== 'recovered' && <span className="font-medium text-[var(--ml-accent-text)]">Original (Teal)</span>}
              {viewMode === 'overlay' && ' · '}
              {viewMode !== 'original' && <span className="font-medium text-amber-700 dark:text-amber-400">Recovered (Amber)</span>}
            </span>
          </div>
          <svg
            viewBox="0 0 640 156"
            role="img"
            className="w-full rounded-xl border ml-plot"
            aria-label="Original vs recovered audio waveform envelope on shared amplitude scale"
          >
            <line x1="0" y1="78" x2="640" y2="78" stroke={palette.axis} strokeWidth="1" />
            <text x="8" y="16" fill={palette.tick} fontSize="10" fontFamily="monospace">+{sharedAmpScale.toFixed(2)} V</text>
            <text x="8" y="148" fill={palette.tick} fontSize="10" fontFamily="monospace">-{sharedAmpScale.toFixed(2)} V</text>
            {viewMode !== 'recovered' && waveformPaths.orig && (
              <path
                d={waveformPaths.orig}
                fill={isLight ? 'rgba(8,127,140,0.22)' : 'rgba(53,198,200,0.24)'}
                stroke={palette.tracePrimary}
                strokeWidth="1.2"
              />
            )}
            {viewMode !== 'original' && waveformPaths.rec && (
              <path
                d={waveformPaths.rec}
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
              {result.spectrumView === 'two-sided' ? 'Two-Sided Spectrum (dB)' : 'One-Sided Magnitude Spectrum (dB)'}
            </span>
            <span className="font-mono text-xs text-[var(--ml-accent-text)]">
              N={m.fftSize} · Δf={m.frequencyResolutionHz.toFixed(2)} Hz
            </span>
          </div>
          <svg
            viewBox="0 0 640 166"
            role="img"
            className="w-full rounded-xl border ml-plot"
            aria-label="Original vs recovered audio frequency spectrum"
          >
            <line x1="0" y1="36" x2="640" y2="36" stroke={palette.gridStrong} strokeDasharray="3 3" strokeWidth="1" />
            <line x1="0" y1="96" x2="640" y2="96" stroke={palette.gridStrong} strokeDasharray="3 3" strokeWidth="1" />
            <text x="8" y="20" fill={palette.tick} fontSize="10" fontFamily="monospace">0 dB</text>
            <text x="8" y="92" fill={palette.tick} fontSize="10" fontFamily="monospace">-45 dB</text>
            {viewMode !== 'recovered' && spectrumInfo.origPath && (
              <path d={spectrumInfo.origPath} fill="none" stroke={palette.tracePrimary} strokeDasharray="5 3" strokeWidth="1.7" opacity="0.88" />
            )}
            {viewMode !== 'original' && spectrumInfo.recPath && (
              <path d={spectrumInfo.recPath} fill="none" stroke={palette.traceMessage} strokeWidth="1.8" />
            )}
          </svg>
          <div className="flex justify-between font-mono text-xs text-[var(--ml-text-muted)]">
            <span>{(spectrumInfo.minFreq / 1000).toFixed(2)} kHz</span>
            <span>{(((spectrumInfo.minFreq + spectrumInfo.maxFreq) / 2) / 1000).toFixed(2)} kHz</span>
            <span>{(spectrumInfo.maxFreq / 1000).toFixed(2)} kHz</span>
          </div>
          <p className="text-xs leading-relaxed text-[var(--ml-text-muted)]">{windowNote}</p>
        </div>
      </div>

      {/* RF Carrier Spectrum / AM Envelope / FM Bessel Sidebands */}
      {(rfSpectrumInfo || amEnvelopePath || (result.besselSidebands && result.besselSidebands.length > 0)) && (
        <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
          {rfSpectrumInfo && (
            <div className="min-w-0 rounded-xl border ml-panel p-3.5 sm:p-5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--ml-accent-text)]">
                  <Radio className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>RF Passband Spectrum (fc = {(m.carrierFrequencyHz / 1000).toFixed(1)} kHz)</span>
                </span>
                <span className="font-mono text-xs text-[var(--ml-text-muted)]">
                  fs_RF = {(m.rfSampleRateHz / 1000).toFixed(0)} kHz
                </span>
              </div>
              <svg viewBox="0 0 640 110" role="img" className="w-full rounded-xl border ml-plot" aria-label="RF passband carrier spectrum">
                <line x1="0" y1="55" x2="640" y2="55" stroke={palette.gridStrong} strokeDasharray="3 3" />
                <path d={rfSpectrumInfo.path} fill="none" stroke={palette.traceEnvelope} strokeWidth="1.7" />
              </svg>
              <div className="flex justify-between font-mono text-xs text-[var(--ml-text-muted)]">
                <span>{(rfSpectrumInfo.minF / 1000).toFixed(1)} kHz</span>
                <span>fc = {(m.carrierFrequencyHz / 1000).toFixed(1)} kHz</span>
                <span>{(rfSpectrumInfo.maxF / 1000).toFixed(1)} kHz</span>
              </div>
            </div>
          )}

          {amEnvelopePath && (
            <div className="min-w-0 rounded-xl border ml-panel p-3.5 sm:p-5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                <span className="font-semibold text-[var(--ml-text-primary)]">
                  Transmitted AM Envelope A_c(1 + μ·m_n(t))
                </span>
                <span className="font-mono text-xs text-[var(--ml-accent-text)]">
                  μ_meas = {(m.measuredAmModIndex ?? result.config.amModulationIndex).toFixed(2)}
                </span>
              </div>
              <svg viewBox="0 0 640 110" role="img" className="w-full rounded-xl border ml-plot" aria-label="Transmitted AM modulated envelope preview">
                <line x1="0" y1="55" x2="640" y2="55" stroke={palette.axis} strokeWidth="1" />
                <path d={amEnvelopePath} fill="none" stroke={palette.traceDemod} strokeWidth="2" />
              </svg>
              <p className="text-xs text-[var(--ml-text-muted)]">
                When 1 + μ·m_n(t) dips below zero (μ &gt; 1), phase reversal occurs and an envelope diode detector clips/distorts the negative troughs.
              </p>
            </div>
          )}

          {result.besselSidebands && result.besselSidebands.length > 0 && (
            <div className="min-w-0 rounded-xl border ml-panel p-3.5 sm:p-5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                <span className="font-semibold text-[var(--ml-text-primary)]">
                  FM Bessel Sideband Check |J_n(β)|
                </span>
                <span className="font-mono text-xs text-[var(--ml-accent-text)]">
                  β = {(m.fmBetaActual ?? result.config.fmBeta).toFixed(2)} · Δf = {Math.round(m.fmDeviationHzActual ?? 0)} Hz
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-xs">
                  <thead className="border-b border-[var(--ml-border-subtle)] text-[var(--ml-text-muted)]">
                    <tr>
                      <th className="py-1.5 pr-3">Order n</th>
                      <th className="py-1.5 pr-3">Freq (kHz)</th>
                      <th className="py-1.5 pr-3">Theory |Jn(β)|</th>
                      <th className="py-1.5">Measured</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--ml-border-subtle)]">
                    {result.besselSidebands.slice(0, 6).map((b) => (
                      <tr key={b.order}>
                        <td className="py-1 pr-3 font-semibold text-[var(--ml-accent-text)]">n={b.order}</td>
                        <td className="py-1 pr-3">{(b.freqHz / 1000).toFixed(2)}</td>
                        <td className="py-1 pr-3">{b.theoreticalRelAmp.toFixed(3)}</td>
                        <td className="py-1">{b.measuredRelAmp.toFixed(3)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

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
            {result.interpretation.agreesWithTheory ? 'Consistent with Model' : 'Non-Ideal Impairment Active'}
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

      {/* Mobile accordion trigger for explicit assumptions */}
      <div className="md:hidden">
        <button
          type="button"
          onClick={() => setMobileNotesOpen((o) => !o)}
          aria-expanded={mobileNotesOpen}
          className="ml-btn-secondary w-full !justify-between text-[var(--ml-accent-text)]"
        >
          <span>{mobileNotesOpen ? 'Hide Simulation Assumptions' : 'Show Explicit Simulation Assumptions'}</span>
          {mobileNotesOpen ? <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" /> : <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />}
        </button>
      </div>

      <div className={`${mobileNotesOpen ? 'block ml-reveal' : 'hidden md:block'} ml-callout-indigo space-y-2.5`}>
        <div className="flex items-center gap-2 text-[15px] sm:text-base font-semibold text-[var(--ml-indigo-text)]">
          <HelpCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Explicit Simulation Assumptions</span>
        </div>
        <ul className="space-y-1.5 ml-body-sm">
          {result.assumptions.map((item) => (
            <li key={item}>• {item}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
