import { useEffect, useMemo, useState } from 'react';
import { FlaskConical, PlayCircle, Scale } from 'lucide-react';
import { ParameterSlider } from '../ui/ParameterSlider';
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
    description: 'Tests 1.1 kHz, 2.4 kHz, and 4.8 kHz frequency limits on your uploaded audio.',
  },
  {
    id: 'exp-b-noise-immunity',
    shortLabel: 'Exp B · Noise Protection',
    description: 'Compares AM, DSB-SC, SSB-USB, and Wideband FM at the same channel noise level.',
  },
  {
    id: 'exp-c-power-efficiency',
    shortLabel: 'Exp C · Power Efficiency',
    description: 'Shows how much power standard AM spends on its carrier vs. 100% sideband power in DSB-SC.',
  },
  {
    id: 'exp-d-digital-reliability',
    shortLabel: 'Exp D · BPSK vs QPSK vs 16-QAM',
    description: 'Measures real Bit Error Rate (BER) and sound glitches across digital constellations.',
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
      className="w-full rounded border border-slate-800 bg-black aspect-video object-contain"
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
      <div className="rounded-xl border border-slate-800 bg-[#0b1120] p-6 text-center space-y-2.5">
        <Scale className="mx-auto h-8 w-8 text-cyan-400" aria-hidden="true" />
        <h3 className="moged-card-title text-white">
          Upload Audio or Video to Run Controlled Experiments (A–E)
        </h3>
        <p className="mx-auto max-w-2xl moged-body text-slate-300">
          These guided experiments test your own clip under matched channel settings so you can hear and see bandwidth limits, carrier power waste, FM noise resistance, digital Bit Error Rate (BER), and video quality trade-offs side by side.
        </p>
      </div>
    );
  }

  return (
    <section
      className="rounded-xl border border-slate-800 bg-[#0b1120] p-5 sm:p-6 space-y-5"
      aria-label="Real-media engineering trade-off experiments"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 moged-support font-semibold text-cyan-400">
            <FlaskConical className="h-4 w-4" aria-hidden="true" />
            <span>Controlled Experiments on Your Uploaded Clip</span>
          </div>
          <h2 className="mt-1 moged-section-title text-white">
            {showingVideoExp
              ? 'Experiment E: Video Bitrate, Reliability & Quality Trade-off'
              : 'Experiments A–D: Real-Audio Engineering Trade-off Lab'}
          </h2>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="w-full sm:w-72">
            <ParameterSlider
              label="Test Channel SNR"
              value={experimentSnrDb}
              displayValue={`${experimentSnrDb} dB`}
              unit="dB"
              min={2}
              max={26}
              step={1}
              defaultValue={11}
              compact
              description="Sets the same background noise strength for every comparison run."
              higherEffect="Cleaner channel with fewer noise hiss or bit errors."
              lowerEffect="Stronger noise that quickly exposes weak links."
              onChange={setExperimentSnrDb}
            />
          </div>

          <button
            type="button"
            onClick={handleRunExperiment}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-cyan-500 px-5 py-2.5 moged-control font-semibold text-slate-950 hover:bg-cyan-400 cursor-pointer shrink-0"
          >
            <PlayCircle className="h-4 w-4" aria-hidden="true" />
            <span>{showingVideoExp ? 'Run Experiment E' : 'Run Selected Experiment'}</span>
          </button>
        </div>
      </div>

      {/* Audio Experiment Selector */}
      {!showingVideoExp && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {AUDIO_EXPERIMENTS.map((exp) => {
            const active = selectedAudioExp === exp.id;
            return (
              <button
                key={exp.id}
                type="button"
                onClick={() => setSelectedAudioExp(exp.id)}
                className={`min-h-[88px] rounded-lg border p-3.5 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-cyan-500/70 bg-cyan-500/10 text-white'
                    : 'border-slate-800 bg-[#070b16] text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="text-[15px] font-semibold text-cyan-300">{exp.shortLabel}</div>
                <p className="mt-1.5 text-[14px] leading-relaxed text-slate-300">{exp.description}</p>
              </button>
            );
          })}
        </div>
      )}

      {/* Results Comparison Cards + Structured Engineering Decision Matrix */}
      {report && (
        <div className="space-y-5 border-t border-slate-800 pt-5">
          <h3 className="moged-subsection-title text-white">{report.title}</h3>

          <div className={`grid gap-4 ${report.runs.length === 2 ? 'md:grid-cols-2' : report.runs.length === 4 ? 'md:grid-cols-2 lg:grid-cols-4' : 'md:grid-cols-3'}`}>
            {report.runs.map((run, idx) => {
              const audioUrl = runAudioUrls[idx];
              return (
                <div
                  key={run.label}
                  className="flex flex-col justify-between rounded-lg border border-slate-800 bg-[#070b16] p-4 space-y-3"
                >
                  <div className="space-y-2.5">
                    <div>
                      <div className="text-[16px] font-semibold text-white">{run.label}</div>
                      <div className="text-[13px] text-slate-400">{run.subtitle}</div>
                    </div>

                    {run.videoSampleFrame && <SampleFrameCanvas frame={run.videoSampleFrame} />}

                    <dl className="space-y-2 border-t border-slate-800/80 pt-3 text-[14px]">
                      {Object.entries(run.metrics).map(([k, v]) => (
                        <div key={k} className="flex items-center justify-between gap-2">
                          <dt className="text-slate-400">{k}</dt>
                          <dd className="font-mono font-semibold text-cyan-300 tabular-nums">{v}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>

                  {audioUrl && (
                    <div className="pt-2">
                      <audio controls src={audioUrl} aria-label={`${run.label} recovered audio`} className="w-full h-10" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="grid gap-4 rounded-lg border border-slate-800 bg-[#070b16] p-4 sm:grid-cols-2 lg:grid-cols-3 moged-support">
            <div>
              <div className="font-semibold text-cyan-300">What Changed</div>
              <p className="mt-1 text-slate-300">{report.analysis.whatChanged}</p>
            </div>
            <div>
              <div className="font-semibold text-slate-200">Kept the Same</div>
              <p className="mt-1 text-slate-300">{report.analysis.whatRemainedConstant}</p>
            </div>
            <div>
              <div className="font-semibold text-emerald-300">What Improved</div>
              <p className="mt-1 text-slate-300">{report.analysis.whatImproved}</p>
            </div>
            <div>
              <div className="font-semibold text-amber-300">What Got Worse</div>
              <p className="mt-1 text-slate-300">{report.analysis.whatDeteriorated}</p>
            </div>
            <div>
              <div className="font-semibold text-slate-200">Why It Happened</div>
              <p className="mt-1 text-slate-300">{report.analysis.whyItHappened}</p>
            </div>
            <div>
              <div className="font-semibold text-cyan-300">When to Choose Each</div>
              <p className="mt-1 text-slate-300">{report.analysis.engineerChoice}</p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
