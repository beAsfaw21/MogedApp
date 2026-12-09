import { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, ChevronDown, ChevronUp, HelpCircle, Play, Square, Volume2 } from 'lucide-react';
import { useChartTheme } from '../../context/ThemeContext';
import { createWavObjectUrl } from '../../services/media/browserMediaDecoder';
import type { PlaybackSpeed } from '../../simulation-engine/playbackClock';
import { PlaybackSpeedSelector } from '../lab/PlaybackSpeedSelector';
import type { AudioTransmissionResult } from '../../types/mediaLab';

interface AudioComparisonPanelProps {
  result: AudioTransmissionResult;
  playbackSpeed?: PlaybackSpeed;
  onPlaybackSpeedChange?: (speed: PlaybackSpeed) => void;
}

function formatModeTitle(mode: AudioTransmissionResult['config']['mode']): string {
  switch (mode) {
    case 'am':
      return 'Conventional AM (Envelope Detection)';
    case 'dsb-sc':
      return 'DSB-SC (Coherent Detection)';
    case 'ssb-usb':
      return 'SSB-USB (Single Sideband)';
    case 'fm':
      return 'Frequency Modulation (FM)';
    case 'pm':
      return 'Phase Modulation (PM)';
    case 'digital-bpsk':
      return 'Digital PCM + BPSK';
    case 'digital-qpsk':
      return 'Digital PCM + QPSK';
    case 'digital-16qam':
      return 'Digital PCM + 16-QAM';
  }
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
  const [isPlayingBoth, setIsPlayingBoth] = useState(false);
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
    if (originalAudioRef.current) {
      originalAudioRef.current.playbackRate = activeSpeed;
    }
    if (recoveredAudioRef.current) {
      recoveredAudioRef.current.playbackRate = activeSpeed;
    }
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

  const handleTogglePlayComparison = async () => {
    const orig = originalAudioRef.current;
    const rec = recoveredAudioRef.current;
    if (!orig || !rec) return;

    if (isPlayingBoth) {
      orig.pause();
      rec.pause();
      setIsPlayingBoth(false);
      return;
    }

    // Play recovered immediately after resetting both cleanly; user can inspect A/B players directly
    orig.pause();
    rec.currentTime = 0;
    rec.playbackRate = activeSpeed;
    try {
      await rec.play();
      setIsPlayingBoth(true);
    } catch {
      setIsPlayingBoth(false);
    }
  };

  // Build SVG path for peak envelopes (Original cyan vs Recovered amber)
  const waveformPaths = useMemo(() => {
    const w = 640;
    const h = 150;
    const mid = h / 2;

    const buildMirrorPath = (env: Float32Array) => {
      const len = env.length;
      if (len === 0) return '';
      const ptsTop: string[] = [];
      const ptsBot: string[] = [];
      for (let i = 0; i < len; i++) {
        const x = (i / Math.max(1, len - 1)) * w;
        const amp = Math.min(1, env[i]) * (h * 0.44);
        ptsTop.push(`${x.toFixed(1)},${(mid - amp).toFixed(1)}`);
        ptsBot.unshift(`${x.toFixed(1)},${(mid + amp).toFixed(1)}`);
      }
      return `M${ptsTop.join(' L')} L${ptsBot.join(' L')} Z`;
    };

    return {
      orig: buildMirrorPath(result.originalEnvelope),
      rec: buildMirrorPath(result.recoveredEnvelope),
    };
  }, [result.originalEnvelope, result.recoveredEnvelope]);

  // Build SVG paths for Original vs Recovered Spectra (dB scale -70 to 0)
  const spectrumPaths = useMemo(() => {
    const w = 640;
    const h = 160;
    const toPath = (bins: Array<{ freqHz: number; db: number }>) => {
      if (bins.length === 0) return '';
      return bins
        .map((pt, i) => {
          const x = (i / Math.max(1, bins.length - 1)) * w;
          const db = Math.max(-70, Math.min(0, pt.db));
          const y = h - 14 - ((db + 70) / 70) * (h - 24);
          return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(' ');
    };
    return {
      orig: toPath(result.originalSpectrum),
      rec: toPath(result.recoveredSpectrum),
      nyquistKhz: (result.sampleRateHz / 2000).toFixed(1),
    };
  }, [result.originalSpectrum, result.recoveredSpectrum, result.sampleRateHz]);

  const m = result.metrics;

  // Dynamic post-experiment reflection questions tailored to this run
  const questions = useMemo(() => {
    const list: Array<{ q: string; a: string }> = [
      {
        q: 'Why did the recovered audio differ from the original recording?',
        a: m.isDigital
          ? `Your audio was quantized to ${result.config.bitsPerSample}-bit PCM (${(m.quantizationSnrDb ?? 0).toFixed(1)} dB SQNR) and transmitted over ${formatModeTitle(m.mode)}. Measured channel bit errors (${m.bitErrors ?? 0} errors, BER ${(m.measuredBer ?? 0).toExponential(2)}) and packet erasures (${(m.packetLossMeasuredPct ?? 0).toFixed(1)}%) introduce impulsive clicks or stale interpolated segments.`
          : `Additive Gaussian channel noise (pre-detection SNR ${m.preDetectionSnrDb.toFixed(1)} dB), ${result.config.channel.bandwidthLimitEnabled ? `a ${result.config.channel.bandwidthHz} Hz channel passband cutoff, ` : ''}and ${result.config.channel.phaseOffsetDeg !== 0 || result.config.channel.carrierFreqOffsetHz !== 0 ? 'carrier phase/frequency synchronization mismatch' : 'demodulator noise'} altered the reconstructed audio waveform, yielding ${m.outputSinadDb.toFixed(1)} dB output SINAD.`,
      },
      {
        q: 'How did channel bandwidth or constellation choice shape high-frequency detail?',
        a: m.isDigital
          ? `Digital transmission occupied ${(m.effectiveBandwidthHz / 1000).toFixed(1)} kHz of symbol bandwidth at ${((m.bitRateBps ?? 0) / 1000).toFixed(1)} kbps. Spectral correlation with the original baseband audio measured ${(m.spectralCorrelation * 100).toFixed(1)}%.`
          : `Occupied RF bandwidth was ${Math.round(m.effectiveBandwidthHz)} Hz. When the channel passband trims upper audio harmonics, speech consonants and treble instruments roll off on the recovered green spectrum curve (spectral correlation: ${(m.spectralCorrelation * 100).toFixed(1)}%).`,
      },
      {
        q: 'What does this experiment reveal about power efficiency vs. noise immunity?',
        a: m.isDigital
          ? 'Digital PCM + BPSK/QPSK/16-QAM stays clean down to a sharp SNR cliff—above threshold, quantization noise dominates; below threshold, bit-flip clicks erupt suddenly.'
          : m.mode === 'am'
            ? `Conventional AM devoted ${(m.carrierPowerPct ?? 0).toFixed(1)}% of transmitted power to the carrier alone, leaving only ${(m.sidebandPowerPct ?? 0).toFixed(1)}% for information-bearing sidebands.`
            : m.mode === 'fm' || m.mode === 'pm'
              ? 'Angle modulation (FM/PM) expands RF bandwidth above baseband width to trade extra spectrum for stronger noise suppression above threshold.'
              : 'Suppressed-carrier schemes (DSB-SC / SSB) put 100% of RF power into information sidebands at the cost of requiring coherent receiver synchronization.',
      },
    ];
    return list;
  }, [m, result.config]);

  return (
    <section
      className="ml-reveal rounded-2xl border ml-card p-4 sm:p-6 lg:p-7 space-y-4 sm:space-y-6"
      aria-label="Audio transmission comparison results"
    >
      {/* Header + Quick Listen */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[var(--ml-border)] pb-4 sm:pb-5">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-emerald-700 dark:text-emerald-400">
            <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{formatModeTitle(m.mode)} · Simulation Complete ({Math.round(m.processingTimeMs)} ms)</span>
          </div>
          <h2 className="mt-1 sm:mt-1.5 ml-h2">
            Original vs. Recovered Audio Evaluation
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <PlaybackSpeedSelector
            compact
            speed={activeSpeed}
            onSpeedChange={handleSpeedChange}
          />
          <button
            type="button"
            onClick={handleTogglePlayComparison}
            aria-pressed={isPlayingBoth}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-4 sm:px-5 py-2.5 text-sm sm:text-[15px] font-semibold text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400 cursor-pointer"
          >
            {isPlayingBoth ? <Square className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
            <span>{isPlayingBoth ? 'Stop Recovered Playback' : 'Listen to Recovered Audio'}</span>
          </button>
        </div>
      </div>

      {/* Side-by-Side Audio Players */}
      <div className="grid gap-3.5 sm:gap-5 md:grid-cols-2">
        <div className="min-w-0 rounded-xl border ml-panel p-3.5 sm:p-5 space-y-2.5 sm:space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-[15px]">
            <span className="font-semibold text-[var(--ml-accent-text)]">Original Reference ({result.sampleRateHz} Hz)</span>
            <span className="font-mono text-[var(--ml-text-muted)]">Clean Input</span>
          </div>
          <audio
            ref={originalAudioRef}
            controls
            src={originalWavUrl}
            onLoadedMetadata={(e) => {
              e.currentTarget.playbackRate = activeSpeed;
            }}
            aria-label="Original resampled audio player"
            className="w-full max-w-full min-w-0"
          />
        </div>

        <div className="min-w-0 rounded-xl border border-emerald-600/35 bg-emerald-50/40 p-3.5 sm:p-5 space-y-2.5 sm:space-y-3 dark:border-emerald-500/30 dark:bg-[#141920]">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-[15px]">
            <span className="font-semibold text-emerald-800 dark:text-emerald-300">Recovered Output After Channel</span>
            <span className="font-mono text-emerald-700 dark:text-emerald-400">SINAD {m.outputSinadDb.toFixed(1)} dB</span>
          </div>
          <audio
            ref={recoveredAudioRef}
            controls
            src={recoveredWavUrl}
            onLoadedMetadata={(e) => {
              e.currentTarget.playbackRate = activeSpeed;
            }}
            onEnded={() => setIsPlayingBoth(false)}
            onPause={() => setIsPlayingBoth(false)}
            aria-label="Recovered demodulated audio player"
            className="w-full max-w-full min-w-0"
          />
        </div>
      </div>

      {/* Quantitative Telemetry Cards */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 sm:grid-cols-3 lg:grid-cols-6">
        <div className="ml-metric-tile">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Output SINAD</div>
          <div className="mt-1 truncate font-mono text-base sm:text-xl font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
            {m.outputSinadDb.toFixed(1)} dB
          </div>
        </div>
        <div className="ml-metric-tile">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Spectral Corr</div>
          <div className="mt-1 truncate font-mono text-base sm:text-xl font-bold text-[var(--ml-accent-text)] tabular-nums">
            {(m.spectralCorrelation * 100).toFixed(1)}%
          </div>
        </div>
        <div className="ml-metric-tile">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Occupied RF BW</div>
          <div className="mt-1 truncate font-mono text-base sm:text-xl font-bold text-[var(--ml-text-primary)] tabular-nums">
            {m.effectiveBandwidthHz >= 1000
              ? `${(m.effectiveBandwidthHz / 1000).toFixed(1)} kHz`
              : `${Math.round(m.effectiveBandwidthHz)} Hz`}
          </div>
        </div>
        <div className="ml-metric-tile">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Pre-Det SNR</div>
          <div className="mt-1 truncate font-mono text-base sm:text-xl font-bold text-[var(--ml-text-primary)] tabular-nums">
            {m.preDetectionSnrDb.toFixed(1)} dB
          </div>
        </div>
        {m.isDigital ? (
          <>
            <div className="ml-metric-tile">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Measured BER</div>
              <div className="mt-1 truncate font-mono text-base sm:text-xl font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                {(m.measuredBer ?? 0).toExponential(2)}
              </div>
            </div>
            <div className="ml-metric-tile">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">PCM Bit Rate</div>
              <div className="mt-1 truncate font-mono text-base sm:text-xl font-bold text-[var(--ml-text-primary)] tabular-nums">
                {((m.bitRateBps ?? 0) / 1000).toFixed(1)} kbps
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="ml-metric-tile">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Sideband Power</div>
              <div className="mt-1 truncate font-mono text-base sm:text-xl font-bold text-[var(--ml-accent-text)] tabular-nums">
                {(m.sidebandPowerPct ?? 100).toFixed(1)}%
              </div>
            </div>
            <div className="ml-metric-tile">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--ml-text-muted)]">Clipping Dist.</div>
              <div className="mt-1 truncate font-mono text-base sm:text-xl font-bold text-[var(--ml-text-primary)] tabular-nums">
                {m.clippingPct.toFixed(2)}%
              </div>
            </div>
          </>
        )}
      </div>

      {/* Waveform Envelope & Spectrum Overlay */}
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
        <div className="min-w-0 rounded-xl border ml-panel p-3.5 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ml-border-subtle)] pb-2 text-xs sm:text-[15px]">
            <span className="flex items-center gap-2 font-semibold text-[var(--ml-text-primary)]">
              <Activity className="h-4 w-4 text-[var(--ml-accent-text)] shrink-0" aria-hidden="true" />
              Time-Domain Envelope Overlay
            </span>
            <span className="text-xs sm:text-sm text-[var(--ml-text-body)]">
              <span className="font-medium text-[var(--ml-accent-text)]">Original Input (Teal band)</span> · <span className="font-medium text-amber-700 dark:text-amber-400">Recovered Output (Amber overlay)</span>
            </span>
          </div>
          <svg viewBox="0 0 640 150" role="img" className="w-full rounded-xl border ml-plot" aria-label="Original vs recovered audio waveform envelope">
            <line x1="0" y1="75" x2="640" y2="75" stroke={palette.axis} strokeWidth="1" />
            {waveformPaths.orig && (
              <path
                d={waveformPaths.orig}
                fill={isLight ? 'rgba(8,127,140,0.22)' : 'rgba(53,198,200,0.24)'}
                stroke={palette.tracePrimary}
                strokeWidth="1.2"
              />
            )}
            {waveformPaths.rec && (
              <path
                d={waveformPaths.rec}
                fill={isLight ? 'rgba(201,106,9,0.2)' : 'rgba(251,191,36,0.22)'}
                stroke={palette.traceDemod}
                strokeWidth="1.2"
              />
            )}
          </svg>
        </div>

        <div className="min-w-0 rounded-xl border ml-panel p-3.5 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ml-border-subtle)] pb-2 text-xs sm:text-[15px]">
            <span className="font-semibold text-[var(--ml-text-primary)]">Magnitude Spectrum Comparison (dB)</span>
            <span className="text-xs sm:text-sm text-[var(--ml-text-body)]">
              <span className="font-medium text-[var(--ml-accent-text)]">Original Input (Dashed Teal)</span> · <span className="font-medium text-emerald-700 dark:text-emerald-400">Recovered Output (Solid Green)</span>
            </span>
          </div>
          <svg viewBox="0 0 640 160" role="img" className="w-full rounded-xl border ml-plot" aria-label="Original vs recovered audio frequency spectrum">
            <line x1="0" y1="40" x2="640" y2="40" stroke={palette.gridStrong} strokeDasharray="3 3" strokeWidth="1" />
            <line x1="0" y1="95" x2="640" y2="95" stroke={palette.gridStrong} strokeDasharray="3 3" strokeWidth="1" />
            {spectrumPaths.orig && <path d={spectrumPaths.orig} fill="none" stroke={palette.tracePrimary} strokeDasharray="5 3" strokeWidth="1.7" opacity="0.88" />}
            {spectrumPaths.rec && <path d={spectrumPaths.rec} fill="none" stroke={palette.traceMessage} strokeWidth="1.8" />}
          </svg>
          <div className="flex justify-between font-mono text-xs sm:text-sm text-[var(--ml-text-muted)]">
            <span>0 Hz</span>
            <span>{(Number(spectrumPaths.nyquistKhz) / 2).toFixed(1)} kHz</span>
            <span>{spectrumPaths.nyquistKhz} kHz (Nyquist)</span>
          </div>
        </div>
      </div>

      {/* Mobile accordion trigger for assumptions & Q&A */}
      <div className="md:hidden">
        <button
          type="button"
          onClick={() => setMobileNotesOpen((o) => !o)}
          aria-expanded={mobileNotesOpen}
          className="ml-btn-secondary w-full !justify-between text-[var(--ml-accent-text)]"
        >
          <span>{mobileNotesOpen ? 'Hide Assumptions & Engineering Analysis' : 'Show Assumptions & Engineering Q&A'}</span>
          {mobileNotesOpen ? <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" /> : <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />}
        </button>
      </div>

      {/* Explicit Assumptions & Engineering Analysis Q&A */}
      <div className={`gap-4 sm:gap-6 lg:grid-cols-12 ${mobileNotesOpen ? 'grid ml-reveal' : 'hidden md:grid'}`}>
        <div className="min-w-0 lg:col-span-5 ml-callout-indigo space-y-2.5">
          <div className="text-[15px] sm:text-base font-semibold text-[var(--ml-indigo-text)]">Explicit Simulation Assumptions</div>
          <ul className="space-y-1.5 ml-body-sm">
            {result.assumptions.map((item) => (
              <li key={item}>• {item}</li>
            ))}
          </ul>
        </div>

        <div className="min-w-0 lg:col-span-7 rounded-xl border ml-panel p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2 border-b border-[var(--ml-border-subtle)] pb-2.5 text-[15px] sm:text-base font-semibold text-[var(--ml-accent-text)]">
            <HelpCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Engineering Analysis &amp; Interpretation</span>
          </div>
          <div className="divide-y divide-[var(--ml-border-subtle)]">
            {questions.map((item) => (
              <div key={item.q} className="py-3 first:pt-0 last:pb-0">
                <div className="text-sm sm:text-base font-semibold text-[var(--ml-text-primary)]">{item.q}</div>
                <p className="mt-1 ml-body-sm">{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
