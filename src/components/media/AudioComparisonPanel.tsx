import { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, HelpCircle, Play, Square, Volume2 } from 'lucide-react';
import { createWavObjectUrl } from '../../services/media/browserMediaDecoder';
import type { AudioTransmissionResult } from '../../types/mediaLab';

interface AudioComparisonPanelProps {
  result: AudioTransmissionResult;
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

export function AudioComparisonPanel({ result }: AudioComparisonPanelProps) {
  const originalAudioRef = useRef<HTMLAudioElement | null>(null);
  const recoveredAudioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlayingBoth, setIsPlayingBoth] = useState(false);

  const originalWavUrl = useMemo(
    () => createWavObjectUrl(result.originalResampled, result.sampleRateHz),
    [result.originalResampled, result.sampleRateHz]
  );
  const recoveredWavUrl = useMemo(
    () => createWavObjectUrl(result.recoveredSamples, result.sampleRateHz),
    [result.recoveredSamples, result.sampleRateHz]
  );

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
        q: 'Why does the recovered audio sound different from the original clip?',
        a: m.isDigital
          ? `Your sound was converted into ${result.config.bitsPerSample}-bit Pulse-Code Modulation (PCM) numbers (${(m.quantizationSnrDb ?? 0).toFixed(1)} dB Signal-to-Quantization-Noise Ratio) and sent using ${formatModeTitle(m.mode)}. Channel bit errors (${m.bitErrors ?? 0} errors, Bit Error Rate ${(m.measuredBer ?? 0).toExponential(2)}) and lost packets (${(m.packetLossMeasuredPct ?? 0).toFixed(1)}%) create sharp clicks or brief repeated gaps.`
          : `Random Gaussian channel noise (pre-detection Signal-to-Noise Ratio ${m.preDetectionSnrDb.toFixed(1)} dB), ${result.config.channel.bandwidthLimitEnabled ? `a ${result.config.channel.bandwidthHz} Hz channel filter limit, ` : ''}and ${result.config.channel.phaseOffsetDeg !== 0 || result.config.channel.carrierFreqOffsetHz !== 0 ? 'carrier phase or frequency mismatch at the receiver' : 'receiver noise'} changed the waveform, giving ${m.outputSinadDb.toFixed(1)} dB output SINAD (Signal-to-Noise-and-Distortion ratio).`,
      },
      {
        q: 'How did channel bandwidth or modulation choice change the high-pitched audio details?',
        a: m.isDigital
          ? `This digital link used ${(m.effectiveBandwidthHz / 1000).toFixed(1)} kHz of bandwidth at ${((m.bitRateBps ?? 0) / 1000).toFixed(1)} kbps. Its frequency match (spectral correlation) with the original audio measured ${(m.spectralCorrelation * 100).toFixed(1)}%.`
          : `Occupied radio bandwidth was ${Math.round(m.effectiveBandwidthHz)} Hz. When a narrow channel cuts off high audio frequencies, speech consonants and bright treble sounds drop out on the green recovered spectrum curve (frequency match: ${(m.spectralCorrelation * 100).toFixed(1)}%).`,
      },
      {
        q: 'What does this test show about power efficiency vs. noise protection?',
        a: m.isDigital
          ? 'Digital PCM with Binary/Quadrature Phase Shift Keying (BPSK/QPSK) or 16-QAM stays clean until Signal-to-Noise Ratio drops past a sharp cliff—above that threshold, quantization steps set the quality; below it, sudden bit-flip clicks appear.'
          : m.mode === 'am'
            ? `Standard Amplitude Modulation (AM) spent ${(m.carrierPowerPct ?? 0).toFixed(1)}% of total transmitter power just sending the carrier wave, leaving only ${(m.sidebandPowerPct ?? 0).toFixed(1)}% for the actual audio message sidebands.`
            : m.mode === 'fm' || m.mode === 'pm'
              ? 'Angle modulation (Frequency and Phase Modulation, FM/PM) uses extra radio bandwidth so it can push down background noise much better when channel quality is strong enough.'
              : 'Suppressed-carrier methods (Double-Sideband Suppressed-Carrier DSB-SC and Single Sideband SSB) put 100% of transmit power into the message sidebands, but the receiver must lock accurately onto the carrier phase.',
      },
    ];
    return list;
  }, [m, result.config]);

  return (
    <section
      className="rounded-xl border border-slate-800 bg-[#0b1120] p-5 sm:p-6 space-y-6"
      aria-label="Audio transmission comparison results"
    >
      {/* Header + Quick Listen */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2 moged-support font-semibold text-emerald-400">
            <Volume2 className="h-4 w-4" aria-hidden="true" />
            <span>{formatModeTitle(m.mode)} · Finished ({Math.round(m.processingTimeMs)} ms)</span>
          </div>
          <h2 className="mt-1 moged-section-title text-white">
            Original vs. Recovered Audio Results
          </h2>
        </div>

        <button
          type="button"
          onClick={handleTogglePlayComparison}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2.5 moged-control font-semibold text-slate-950 hover:bg-emerald-400 cursor-pointer self-start"
        >
          {isPlayingBoth ? <Square className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          <span>{isPlayingBoth ? 'Stop Recovered Audio' : 'Play Recovered Audio'}</span>
        </button>
      </div>

      {/* Side-by-Side Audio Players */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-slate-800 bg-[#070b16] p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[14px]">
            <span className="font-semibold text-cyan-300">Original Reference ({result.sampleRateHz} Hz)</span>
            <span className="font-mono text-slate-400">Clean Input</span>
          </div>
          <audio
            ref={originalAudioRef}
            controls
            src={originalWavUrl}
            aria-label="Original resampled audio player"
            className="w-full"
          />
        </div>

        <div className="rounded-lg border border-emerald-500/30 bg-[#070b16] p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[14px]">
            <span className="font-semibold text-emerald-300">Recovered Output After Channel &amp; Receiver</span>
            <span className="font-mono text-emerald-400">SINAD {m.outputSinadDb.toFixed(1)} dB</span>
          </div>
          <audio
            ref={recoveredAudioRef}
            controls
            src={recoveredWavUrl}
            onEnded={() => setIsPlayingBoth(false)}
            onPause={() => setIsPlayingBoth(false)}
            aria-label="Recovered demodulated audio player"
            className="w-full"
          />
        </div>
      </div>

      {/* Quantitative Telemetry Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-lg border border-slate-800 bg-[#070b16] p-3.5">
          <div className="text-[13px] text-slate-400">Output SINAD</div>
          <div className="mt-1 font-mono text-lg font-bold text-emerald-300 tabular-nums">
            {m.outputSinadDb.toFixed(1)} dB
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#070b16] p-3.5">
          <div className="text-[13px] text-slate-400">Frequency Match</div>
          <div className="mt-1 font-mono text-lg font-bold text-cyan-300 tabular-nums">
            {(m.spectralCorrelation * 100).toFixed(1)}%
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#070b16] p-3.5">
          <div className="text-[13px] text-slate-400">Used RF Bandwidth</div>
          <div className="mt-1 font-mono text-lg font-bold text-white tabular-nums">
            {m.effectiveBandwidthHz >= 1000
              ? `${(m.effectiveBandwidthHz / 1000).toFixed(1)} kHz`
              : `${Math.round(m.effectiveBandwidthHz)} Hz`}
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#070b16] p-3.5">
          <div className="text-[13px] text-slate-400">Channel SNR</div>
          <div className="mt-1 font-mono text-lg font-bold text-white tabular-nums">
            {m.preDetectionSnrDb.toFixed(1)} dB
          </div>
        </div>
        {m.isDigital ? (
          <>
            <div className="rounded-lg border border-slate-800 bg-[#070b16] p-3.5">
              <div className="text-[13px] text-slate-400">Measured BER</div>
              <div className="mt-1 font-mono text-lg font-bold text-amber-300 tabular-nums">
                {(m.measuredBer ?? 0).toExponential(2)}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#070b16] p-3.5">
              <div className="text-[13px] text-slate-400">PCM Bit Rate</div>
              <div className="mt-1 font-mono text-lg font-bold text-white tabular-nums">
                {((m.bitRateBps ?? 0) / 1000).toFixed(1)} kbps
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="rounded-lg border border-slate-800 bg-[#070b16] p-3.5">
              <div className="text-[13px] text-slate-400">Sideband Power</div>
              <div className="mt-1 font-mono text-lg font-bold text-cyan-300 tabular-nums">
                {(m.sidebandPowerPct ?? 100).toFixed(1)}%
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#070b16] p-3.5">
              <div className="text-[13px] text-slate-400">Clipping Dist.</div>
              <div className="mt-1 font-mono text-lg font-bold text-white tabular-nums">
                {m.clippingPct.toFixed(2)}%
              </div>
            </div>
          </>
        )}
      </div>

      {/* Waveform Envelope & Spectrum Overlay */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-lg border border-slate-800 bg-[#070b16] p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[14px]">
            <span className="flex items-center gap-1.5 font-semibold text-white">
              <Activity className="h-4 w-4 text-cyan-400" aria-hidden="true" />
              Time-Domain Envelope Overlay (Normalized Amplitude)
            </span>
            <span className="text-[13px] text-slate-300">
              <span className="text-cyan-400">Cyan: Original</span> · <span className="text-amber-400">Amber: Recovered</span>
            </span>
          </div>
          <svg viewBox="0 0 640 164" className="w-full rounded bg-[#050811] border border-slate-800/80" aria-label="Original vs recovered audio waveform envelope">
            <line x1="56" y1="75" x2="632" y2="75" stroke="#1e293b" strokeWidth="1" />
            <line x1="56" y1="12" x2="56" y2="142" stroke="#334155" strokeWidth="1" />
            <text x="50" y="20" textAnchor="end" fill="#94a3b8" fontSize="12" fontFamily="monospace">+1.0</text>
            <text x="50" y="79" textAnchor="end" fill="#94a3b8" fontSize="12" fontFamily="monospace">0.0</text>
            <text x="50" y="138" textAnchor="end" fill="#94a3b8" fontSize="12" fontFamily="monospace">-1.0</text>
            <g transform="translate(56,0) scale(0.9,1)">
              {waveformPaths.orig && <path d={waveformPaths.orig} fill="rgba(34,211,238,0.28)" stroke="#22d3ee" strokeWidth="1.2" />}
              {waveformPaths.rec && <path d={waveformPaths.rec} fill="rgba(251,191,36,0.22)" stroke="#fbbf24" strokeWidth="1.2" />}
            </g>
            <text x="56" y="158" fill="#94a3b8" fontSize="12" fontFamily="monospace">0 s</text>
            <text x="344" y="158" textAnchor="middle" fill="#cbd5e1" fontSize="12">Normalized Time Across Clip</text>
            <text x="632" y="158" textAnchor="end" fill="#94a3b8" fontSize="12" fontFamily="monospace">End</text>
          </svg>
          <p className="moged-support text-slate-400">
            <strong className="text-slate-200">What to look for:</strong> When the amber shape matches the cyan shape closely, loudness and timing were preserved well. Extra thickness or spikes show noise or clipping.
          </p>
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#070b16] p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[14px]">
            <span className="font-semibold text-white">Frequency Spectrum Comparison (dB)</span>
            <span className="text-[13px] text-slate-300">
              <span className="text-cyan-400">Cyan: Original</span> · <span className="text-emerald-400">Green: Recovered</span>
            </span>
          </div>
          <svg viewBox="0 0 640 174" className="w-full rounded bg-[#050811] border border-slate-800/80" aria-label="Original vs recovered audio frequency spectrum">
            <line x1="60" y1="16" x2="632" y2="16" stroke="#1e293b" strokeDasharray="3 3" strokeWidth="1" />
            <line x1="60" y1="80" x2="632" y2="80" stroke="#1e293b" strokeDasharray="3 3" strokeWidth="1" />
            <line x1="60" y1="146" x2="632" y2="146" stroke="#334155" strokeWidth="1" />
            <line x1="60" y1="12" x2="60" y2="146" stroke="#334155" strokeWidth="1" />
            <text x="54" y="21" textAnchor="end" fill="#94a3b8" fontSize="12" fontFamily="monospace">0 dB</text>
            <text x="54" y="84" textAnchor="end" fill="#94a3b8" fontSize="12" fontFamily="monospace">-35 dB</text>
            <text x="54" y="146" textAnchor="end" fill="#94a3b8" fontSize="12" fontFamily="monospace">-70 dB</text>
            <g transform="translate(60,0) scale(0.89,1)">
              {spectrumPaths.orig && <path d={spectrumPaths.orig} fill="none" stroke="#22d3ee" strokeWidth="1.6" opacity="0.88" />}
              {spectrumPaths.rec && <path d={spectrumPaths.rec} fill="none" stroke="#34d399" strokeWidth="1.7" />}
            </g>
            <text x="60" y="166" fill="#94a3b8" fontSize="12" fontFamily="monospace">0 Hz</text>
            <text x="346" y="166" textAnchor="middle" fill="#94a3b8" fontSize="12" fontFamily="monospace">
              {(Number(spectrumPaths.nyquistKhz) / 2).toFixed(1)} kHz
            </text>
            <text x="632" y="166" textAnchor="end" fill="#94a3b8" fontSize="12" fontFamily="monospace">
              {spectrumPaths.nyquistKhz} kHz (Nyquist)
            </text>
          </svg>
          <p className="moged-support text-slate-400">
            <strong className="text-slate-200">What to look for:</strong> If the green line sits higher than cyan in quiet regions, channel noise raised the noise floor. A sharp drop at higher frequencies shows channel bandwidth filtering.
          </p>
        </div>
      </div>

      {/* Explicit Assumptions & Engineering Analysis Q&A */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-5 rounded-lg border border-slate-800 bg-[#070b16] p-4 space-y-2.5">
          <div className="moged-control font-semibold text-slate-200">Simulation Rules &amp; Assumptions</div>
          <ul className="space-y-2 moged-support text-slate-300">
            {result.assumptions.map((item) => (
              <li key={item}>• {item}</li>
            ))}
          </ul>
        </div>

        <div className="lg:col-span-7 rounded-lg border border-slate-800 bg-[#070b16] p-4 space-y-3">
          <div className="flex items-center gap-2 moged-control font-semibold text-cyan-300">
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
            <span>What Happened &amp; Why</span>
          </div>
          <div className="space-y-3">
            {questions.map((item) => (
              <div key={item.q} className="rounded-md border border-slate-800/80 bg-[#0b1120] p-3.5">
                <div className="text-[15px] font-semibold text-white">{item.q}</div>
                <p className="mt-1.5 moged-support text-slate-300">{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
