import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, FlaskConical, PlayCircle, Scale } from 'lucide-react';
import { createWavObjectUrl } from '../../services/media/browserMediaDecoder';
import {
  runAudioTradeoffExperiment,
  runVideoTradeoffExperiment,
} from '../../simulation-engine/mediaTradeoffExperiments';
import type {
  DecodedAudioAsset,
  DecodedVideoAsset,
  MediaTradeoffExperimentId,
  MediaTradeoffExperimentReport,
  VideoFrameSample,
} from '../../types/mediaLab';

interface RealMediaTradeoffPanelProps {
  audioAsset: DecodedAudioAsset | null;
  videoAsset: DecodedVideoAsset | null;
  activeMediaKind: 'audio' | 'video';
}

const AUDIO_EXPERIMENTS: Array<{
  id: Exclude<MediaTradeoffExperimentId, 'exp-e-video-bitrate-vs-quality'>;
  shortLabel: string;
  description: string;
}> = [
  {
    id: 'exp-a-bw-vs-quality',
    shortLabel: 'Exp A · Bandwidth vs Quality',
    description: 'Compares 1.1 kHz, 2.4 kHz, and 4.8 kHz passband limits on your uploaded audio.',
  },
  {
    id: 'exp-b-noise-immunity',
    shortLabel: 'Exp B · Noise Immunity',
    description: 'Compares AM, DSB-SC, SSB-USB, and Wideband FM at matched channel SNR.',
  },
  {
    id: 'exp-c-power-efficiency',
    shortLabel: 'Exp C · Power Efficiency',
    description: 'Quantifies carrier waste in Conventional AM vs. 100% sideband power in DSB-SC.',
  },
  {
    id: 'exp-d-digital-reliability',
    shortLabel: 'Exp D · BPSK vs QPSK vs 16-QAM',
    description: 'Measures real BER and PCM bit-flip distortion across digital constellations.',
  },
];

function SampleFrameCanvas({ frame }: { frame: VideoFrameSample }) {
  const [canvasEl, setCanvasEl] = useState<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!canvasEl) return;
    canvasEl.width = frame.width;
    canvasEl.height = frame.height;
    const ctx = canvasEl.getContext('2d');
    if (!ctx) return;
    const img = ctx.createImageData(frame.width, frame.height);
    img.data.set(frame.rgba);
    ctx.putImageData(img, 0, 0);
  }, [canvasEl, frame]);

  return (
    <canvas
      ref={setCanvasEl}
      className="w-full rounded border border-[#303945] bg-black aspect-video object-contain"
    />
  );
}

export function RealMediaTradeoffPanel({
  audioAsset,
  videoAsset,
  activeMediaKind,
}: RealMediaTradeoffPanelProps) {
  const [selectedAudioExp, setSelectedAudioExp] = useState<
    Exclude<MediaTradeoffExperimentId, 'exp-e-video-bitrate-vs-quality'>
  >('exp-a-bw-vs-quality');
  const [experimentSnrDb, setExperimentSnrDb] = useState<number>(11);
  const [report, setReport] = useState<MediaTradeoffExperimentReport | null>(null);
  const [mobileAnalysisOpen, setMobileAnalysisOpen] = useState(false);

  const canRunAudio = Boolean(audioAsset);
  const canRunVideo = Boolean(videoAsset);
  const showingVideoExp = activeMediaKind === 'video' ? canRunVideo : !canRunAudio && canRunVideo;

  // Build WAV URLs cleanly for audio comparison runs and revoke when report changes
  const runAudioUrls = useMemo(() => {
    if (!report) return [];
    return report.runs.map((r) =>
      r.audioSamples && r.sampleRateHz ? createWavObjectUrl(r.audioSamples, r.sampleRateHz) : null
    );
  }, [report]);

  useEffect(() => {
    return () => {
      runAudioUrls.forEach((url) => {
        if (url) URL.revokeObjectURL(url);
      });
    };
  }, [runAudioUrls]);

  // Reset report when underlying uploaded asset changes
  useEffect(() => {
    setReport(null);
  }, [audioAsset, videoAsset, showingVideoExp]);

  const handleRunExperiment = () => {
    if (showingVideoExp && videoAsset) {
      setReport(runVideoTradeoffExperiment(videoAsset, experimentSnrDb));
    } else if (audioAsset) {
      setReport(
        runAudioTradeoffExperiment(selectedAudioExp, audioAsset, {
          snrDb: experimentSnrDb,
        })
      );
    }
  };

  if (!audioAsset && !videoAsset) {
    return (
      <div className="ml-card rounded-2xl border p-5 sm:p-8 text-center space-y-2.5 sm:space-y-3">
        <Scale className="mx-auto h-7 w-7 sm:h-8 sm:w-8 text-[#087f8c] dark:text-[#47d3d5]" aria-hidden="true" />
        <h3 className="font-display text-lg sm:text-xl font-semibold text-[#17243a] dark:text-white">
          Upload Real Audio or Video to Run Experiments A–E
        </h3>
        <p className="mx-auto max-w-2xl text-sm sm:text-base leading-relaxed text-[#344763] dark:text-slate-300">
          Real-media trade-off experiments process your uploaded clip under matched channel conditions so you can hear and see bandwidth limits, carrier power waste, FM noise immunity, digital constellation BER, and video PSNR/SSIM trade-offs directly.
        </p>
      </div>
    );
  }

  return (
    <section
      className="ml-card rounded-2xl border p-4 sm:p-6 lg:p-8 space-y-4 sm:space-y-6"
      aria-label="Real-media engineering trade-off experiments"
    >
      <div className="flex flex-col gap-3.5 sm:gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs sm:text-[15px] font-medium text-[#066d78] dark:text-[#47d3d5]">
            <FlaskConical className="h-4 w-4 sm:h-4.5 sm:w-4.5 shrink-0" aria-hidden="true" />
            <span>Controlled Experiments on Your Uploaded Media</span>
          </div>
          <h2 className="mt-1 sm:mt-1.5 font-display text-lg sm:text-[26px] font-bold text-[#17243a] dark:text-white">
            {showingVideoExp
              ? 'Experiment E: Video Bitrate, Reliability & Quality Trade-off'
              : 'Experiments A–D: Real-Audio Engineering Trade-off Lab'}
          </h2>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3">
          <label className="ml-panel flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 w-full sm:w-auto min-h-[44px] rounded-xl border px-3.5 sm:px-4 py-2 text-sm sm:text-[15px] text-[#243652] dark:text-slate-200">
            <span>Test Channel SNR:</span>
            <div className="flex items-center gap-2.5">
              <input
                type="range"
                min={2}
                max={26}
                step={1}
                value={experimentSnrDb}
                onChange={(e) => setExperimentSnrDb(Number(e.target.value))}
                aria-label="Experiment channel SNR in dB"
                className="moged-slider w-24 sm:w-28 cursor-pointer"
              />
              <span className="font-mono font-semibold text-[#066d78] dark:text-[#47d3d5] tabular-nums">
                {experimentSnrDb} dB
              </span>
            </div>
          </label>

          <button
            type="button"
            onClick={handleRunExperiment}
            className="ml-btn-primary inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm sm:text-[15px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <PlayCircle className="h-4.5 w-4.5" aria-hidden="true" />
            <span>{showingVideoExp ? 'Run Experiment E' : 'Run Selected Experiment'}</span>
          </button>
        </div>
      </div>

      {/* Audio Experiment Selector */}
      {!showingVideoExp && (
        <div className="flex overflow-x-auto no-scrollbar snap-x snap-mandatory gap-2.5 pb-1 sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:gap-3 sm:overflow-visible sm:pb-0">
          {AUDIO_EXPERIMENTS.map((exp) => {
            const active = selectedAudioExp === exp.id;
            return (
              <button
                key={exp.id}
                type="button"
                onClick={() => setSelectedAudioExp(exp.id)}
                className={`shrink-0 w-[225px] snap-start sm:w-auto min-w-0 rounded-xl border p-3.5 sm:p-4 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-[#087f8c]/70 bg-[#e3f4f6] text-[#17243a] dark:border-[#35c6c8]/60 dark:bg-[#35c6c8]/12 dark:text-[#f1f4f8]'
                    : 'ml-panel text-[#243652] hover:border-[#087f8c]/40 dark:text-[#b5bfcc] dark:hover:border-[#3e4856]'
                }`}
              >
                <div className="text-sm sm:text-[15px] font-semibold text-[#066d78] dark:text-[#47d3d5]">{exp.shortLabel}</div>
                <p className="mt-1 sm:mt-1.5 text-xs sm:text-sm leading-relaxed text-[#344763] dark:text-slate-300">{exp.description}</p>
              </button>
            );
          })}
        </div>
      )}

      {/* Results Comparison Cards + Structured Engineering Decision Matrix */}
      {report && (
        <div className="space-y-4 sm:space-y-6 border-t border-[#d8e1ed] pt-4 sm:pt-6 dark:border-[#303945]">
          <h3 className="font-display text-lg sm:text-xl font-bold text-[#17243a] dark:text-white">{report.title}</h3>

          <div className={`grid gap-3.5 sm:gap-4 ${report.runs.length === 2 ? 'md:grid-cols-2' : report.runs.length === 4 ? 'md:grid-cols-2 lg:grid-cols-4' : 'md:grid-cols-3'}`}>
            {report.runs.map((run, idx) => {
              const audioUrl = runAudioUrls[idx];
              return (
                <div
                  key={run.label}
                  className="ml-panel min-w-0 flex flex-col justify-between rounded-xl border p-4 sm:p-5 space-y-3"
                >
                  <div className="space-y-2.5 sm:space-y-3">
                    <div>
                      <div className="text-base font-semibold text-[#17243a] dark:text-white">{run.label}</div>
                      <div className="mt-0.5 text-xs sm:text-sm text-[#52647b] dark:text-slate-400">{run.subtitle}</div>
                    </div>

                    {run.videoSampleFrame && <SampleFrameCanvas frame={run.videoSampleFrame} />}

                    <dl className="space-y-2 border-t border-[#d8e1ed] pt-3 text-xs sm:text-sm dark:border-[#303945]">
                      {Object.entries(run.metrics).map(([k, v]) => (
                        <div key={k} className="flex items-center justify-between gap-2">
                          <dt className="text-[#52647b] dark:text-slate-400 truncate">{k}</dt>
                          <dd className="font-mono font-semibold text-[#066d78] dark:text-[#47d3d5] tabular-nums shrink-0">{v}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>

                  {audioUrl && (
                    <div className="pt-2">
                      <audio controls src={audioUrl} aria-label={`${run.label} recovered audio`} className="w-full" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="md:hidden">
            <button
              type="button"
              onClick={() => setMobileAnalysisOpen((o) => !o)}
              aria-expanded={mobileAnalysisOpen}
              className="ml-panel flex w-full min-h-[44px] items-center justify-between gap-2 rounded-xl border border-[#c2cfe0] px-4 py-2.5 text-sm font-medium text-[#066d78] dark:border-[#3e4856] dark:text-[#47d3d5] cursor-pointer"
            >
              <span>{mobileAnalysisOpen ? 'Hide Engineering Decision Breakdown' : 'Show Engineering Decision Breakdown'}</span>
              {mobileAnalysisOpen ? <ChevronUp className="h-4 w-4 shrink-0" /> : <ChevronDown className="h-4 w-4 shrink-0" />}
            </button>
          </div>

          <div className={`ml-panel gap-4 rounded-xl border p-4 sm:p-5 sm:grid-cols-2 lg:grid-cols-3 text-sm sm:text-[15px] ${mobileAnalysisOpen ? 'grid' : 'hidden md:grid'}`}>
            <div className="min-w-0">
              <div className="font-semibold text-[#066d78] dark:text-[#47d3d5]">What Changed</div>
              <p className="mt-1 leading-relaxed text-[#243652] dark:text-slate-200">{report.analysis.whatChanged}</p>
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-[#17243a] dark:text-slate-100">Controlled Constants</div>
              <p className="mt-1 leading-relaxed text-[#243652] dark:text-slate-200">{report.analysis.whatRemainedConstant}</p>
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-emerald-800 dark:text-emerald-300">What Improved</div>
              <p className="mt-1 leading-relaxed text-[#243652] dark:text-slate-200">{report.analysis.whatImproved}</p>
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-amber-800 dark:text-amber-300">What Deteriorated</div>
              <p className="mt-1 leading-relaxed text-[#243652] dark:text-slate-200">{report.analysis.whatDeteriorated}</p>
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-[#17243a] dark:text-slate-100">Underlying Physics &amp; DSP</div>
              <p className="mt-1 leading-relaxed text-[#243652] dark:text-slate-200">{report.analysis.whyItHappened}</p>
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-[#066d78] dark:text-[#47d3d5]">When an Engineer Chooses Each</div>
              <p className="mt-1 leading-relaxed text-[#243652] dark:text-slate-200">{report.analysis.engineerChoice}</p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
