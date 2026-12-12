import { useMemo, useState } from 'react';
import { CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import { MathFormula, MathText } from '../../components/ui/MathFormula';
import { getAllChapters } from '../../content/registry/curriculumRegistry';
import type { AssessmentQuestion } from '../../types/curriculum';

const SUPPLEMENTAL_QUESTIONS: AssessmentQuestion[] = [
  {
    id: 'assess-ch2-lo',
    chapterId: 'dc-ch2',
    type: 'conceptual',
    prompt: 'In coherent demodulation of a DSB-SC signal, if the receiver local oscillator has a constant 90° phase error relative to the transmitter carrier, what happens to the recovered baseband output?',
    equationLatex: 'y(t) = A_c m(t) \\cos(\\phi_{\\text{err}})',
    options: [
      'Output doubles in amplitude',
      'Output vanishes completely (quadrature null effect)',
      'Output shifts upward in frequency',
      'Output becomes an FM signal',
    ],
    correctIndex: 1,
    explanation: 'Because cos(90°) = 0, a 90° local oscillator phase mismatch produces complete signal cancellation.',
    difficulty: 'intermediate',
  },
  {
    id: 'assess-ch3-bessel',
    chapterId: 'dc-ch3',
    type: 'conceptual',
    prompt: 'What happens to the carrier spectral line at fc in single-tone FM when the modulation index β reaches approximately 2.405?',
    options: [
      'Carrier amplitude reaches its maximum',
      'The carrier component disappears because J0(2.405) ≈ 0',
      'Carson bandwidth drops to zero',
      'FM turns into conventional AM',
    ],
    correctIndex: 1,
    explanation: 'At β ≈ 2.405 (the first root of J0), all signal power resides in the sidebands and the carrier line vanishes.',
    difficulty: 'intermediate',
  },
  {
    id: 'assess-ch4-awgn',
    chapterId: 'dc-ch4',
    type: 'numerical',
    prompt: 'An AWGN channel has single-sided noise power spectral density N0 = 2 × 10⁻¹⁰ W/Hz. How much noise power passes through an ideal receiver bandpass filter of bandwidth B = 200 kHz?',
    options: ['4 × 10⁻⁵ W', '2 × 10⁻⁵ W', '1 × 10⁻⁴ W', '4 × 10⁻⁶ W'],
    correctIndex: 0,
    explanation: 'Total noise power N = N0 · B = (2 × 10⁻¹⁰ W/Hz)(2 × 10⁵ Hz) = 4 × 10⁻⁵ W.',
    difficulty: 'foundational',
  },
  {
    id: 'assess-ch1-fundamentals',
    chapterId: 'dc-ch1',
    type: 'conceptual',
    prompt: 'Why is passband modulation physically essential for long-range wireless voice broadcasting (300–3400 Hz) compared to direct baseband transmission?',
    equationLatex: 'L_{\\lambda/4} = \\frac{c}{4 f_c}',
    options: [
      'Baseband transmission violates Parseval’s theorem',
      'Low frequencies require impractically huge antennas (kilometers tall) and all stations would collide in [0, 4 kHz]',
      'Modulation reduces transmitted signal bandwidth below zero',
      'Thermal noise vanishes completely above 1 MHz',
    ],
    correctIndex: 1,
    explanation: 'Upconverting to a high RF carrier fc shrinks λ/4 antennas to practical centimeter/meter dimensions and separates stations via Frequency-Division Multiplexing.',
    difficulty: 'foundational',
  },
  {
    id: 'assess-ch1-lti-distortionless',
    chapterId: 'dc-ch1',
    type: 'conceptual',
    prompt: 'What two frequency-response conditions define distortionless LTI transmission across a signal’s passband?',
    equationLatex: 'H(f) = K e^{-j 2\\pi f t_0}',
    options: [
      'Constant magnitude |H(f)| = K and strictly linear phase ∠H(f) = −2π f t0 (constant group delay)',
      'Zero magnitude at DC and quadratic phase response',
      'Impulse response h(t) must be infinitely wide in time',
      'Cutoff frequency must equal zero',
    ],
    correctIndex: 0,
    explanation: 'Scaling all spectral components equally (|H(f)| = K) and delaying them identically (τg = −(1/2π) d∠H/df = t0) reproduces y(t) = K x(t − t0) without shape distortion.',
    difficulty: 'intermediate',
  },
  {
    id: 'assess-ch3-superhet',
    chapterId: 'dc-ch3',
    type: 'numerical',
    prompt: 'An AM superheterodyne receiver with f_IF = 455 kHz and high-side LO tunes to fc = 1200 kHz. At what frequency is the unwanted image station located?',
    equationLatex: 'f_{\\text{image}} = f_c + 2 f_{\\text{IF}}',
    options: ['745 kHz', '1655 kHz', '2110 kHz', '1455 kHz'],
    correctIndex: 2,
    explanation: 'With high-side LO f_LO = 1200 + 455 = 1655 kHz, f_image = fc + 2 f_IF = 1200 + 910 = 2110 kHz (note 2110 − 1655 = 455 kHz).',
    difficulty: 'foundational',
  },
  {
    id: 'assess-ch3-stereo',
    chapterId: 'dc-ch3',
    type: 'conceptual',
    prompt: 'How does an FM Stereo broadcast receiver reconstruct Left and Right channels while letting older mono radios play balanced audio?',
    options: [
      'It sends L on AM and R on FM simultaneously',
      'It places L+R in 0–15 kHz for mono radios, a 19 kHz pilot tone, and DSB-SC (L−R) on 38 kHz recovered by doubling the 19 kHz pilot',
      'It transmits Left in odd seconds and Right in even seconds',
      'It uses a 455 kHz intermediate frequency to separate L and R',
    ],
    correctIndex: 1,
    explanation: 'Mono radios low-pass 0–15 kHz (L+R); stereo decoders double the 19 kHz pilot to 38 kHz to demodulate (L−R) and sum/subtract in the stereo matrix.',
    difficulty: 'intermediate',
  },
  {
    id: 'assess-ch4-stochastic',
    chapterId: 'dc-ch4',
    type: 'conceptual',
    prompt: 'By the Wiener–Khinchin theorem, what do the autocorrelation function Rx(τ) and power spectral density Sx(f) of a wide-sense stationary (WSS) random process tell a communications engineer?',
    equationLatex: 'S_X(f) = \\int_{-\\infty}^{\\infty} R_X(\\tau)\\,e^{-j2\\pi f \\tau}\\,d\\tau, \\qquad R_X(0) = \\int_{-\\infty}^{\\infty} S_X(f)\\,df',
    options: [
      'Rx(τ) measures deterministic phase shift while Sx(f) measures antenna dish diameter',
      'Rx(τ) quantifies time-domain correlation across lag τ, while its Fourier transform Sx(f) shows how average signal or noise power distributes across frequency',
      'They apply exclusively to periodic square waves',
      'Rx(0) equals zero for every nonzero white-noise process',
    ],
    correctIndex: 1,
    explanation: 'Rx(τ) and Sx(f) form an exact Fourier transform pair for WSS processes, linking temporal memory (correlation width) to spectral bandwidth and total average power Rx(0).',
    difficulty: 'intermediate',
  },
  {
    id: 'assess-ch4-johnson-psd',
    chapterId: 'dc-ch4',
    type: 'numerical',
    prompt: 'An engineer models thermal noise across an ideal bandpass receiver filter of bandwidth B = 2 MHz using the two-sided PSD Sn(f) = N0/2 = kB T / 2 (with N0 = 4.0 × 10⁻²¹ W/Hz at 290 K). What total noise power enters the receiver?',
    equationLatex: 'P_n = 2 \\cdot B \\cdot \\left(\\frac{N_0}{2}\\right) = N_0 B',
    options: ['4.0 × 10⁻¹⁵ W', '8.0 × 10⁻¹⁵ W', '1.6 × 10⁻¹⁴ W', '2.0 × 10⁻¹⁵ W'],
    correctIndex: 1,
    explanation: 'A real bandpass filter of width B passes both [+fc ± B/2] and [−fc ± B/2] (total two-sided width 2B), so Pn = 2B(N0/2) = N0 B = (4.0 × 10⁻²¹)(2 × 10⁶) = 8.0 × 10⁻¹⁵ W.',
    difficulty: 'foundational',
  },
  {
    id: 'assess-ch4-multipath',
    chapterId: 'dc-ch4',
    type: 'conceptual',
    prompt: 'A wireless channel has an RMS multipath delay spread of σ_τ = 1.2 μs (coherence bandwidth Bc ≈ 1/(5 σ_τ) ≈ 167 kHz). If you transmit a 4 MHz wideband signal through it, what impairment dominates?',
    options: [
      'Flat fading across the entire 4 MHz band',
      'Frequency-selective fading and intersymbol interference (ISI) because signal bandwidth B ≫ Bc',
      'Zero attenuation because multipath always doubles SNR',
      'Only thermal Johnson–Nyquist noise inside the receiver',
    ],
    correctIndex: 1,
    explanation: 'When signal bandwidth B exceeds coherence bandwidth Bc, different frequency sub-bands fade independently (frequency-selective distortion) and delayed echoes smear adjacent symbols (ISI).',
    difficulty: 'intermediate',
  },
  {
    id: 'assess-ch4-friis-dish',
    chapterId: 'dc-ch4',
    type: 'conceptual',
    prompt: 'Holding link distance R and transmit power Pt fixed in free space, why does doubling carrier frequency from f to 2f increase path loss by +6 dB between fixed-gain dipoles yet INCREASE received power by +6 dB between fixed-diameter parabolic dishes?',
    equationLatex: 'P_{r,\\text{fixed }G} \\propto \\lambda^2 \\propto f^{-2}, \\qquad P_{r,\\text{fixed }A} = \\frac{P_t \\eta^2 A_t A_r}{\\lambda^2 R^2} \\propto f^{2}',
    options: [
      'Higher frequencies heat up the ionosphere',
      'Fixed-gain dipole capture area shrinks as λ², whereas fixed-diameter dishes keep capture area constant while both Tx and Rx gains rise as 1/λ² ∝ f²',
      'Free space absorbs low frequencies faster than high frequencies',
      'Parabolic dishes violate Friis’s equation',
    ],
    correctIndex: 1,
    explanation: 'Empty space is lossless; FSPL grows as f² only because an isotropic reference aperture Ae = λ²/(4π) shrinks. Fixed-area dishes focus narrower beams as frequency rises, boosting Pr ∝ f².',
    difficulty: 'advanced',
  },
  {
    id: 'assess-ch5-sampling-aliasing',
    chapterId: 'dc-ch5',
    type: 'numerical',
    prompt:
      'A telephone speech band spans [0, 3.4 kHz] and is sampled at fs = 8.0 kHz. Up to what maximum stopband-edge frequency f_stop can a practical anti-aliasing lowpass filter attenuate out-of-band energy before aliasing folds directly into the 0–3.4 kHz voice band?',
    equationLatex: 'f_s - f_{\\text{stop}} \\ge W \\implies f_{\\text{stop}} \\le f_s - W',
    options: ['3.4 kHz', '4.0 kHz', '4.6 kHz', '8.0 kHz'],
    correctIndex: 2,
    explanation:
      'Any out-of-band component above f_stop = fs − W = 8.0 − 3.4 = 4.6 kHz aliases into fs − f < 3.4 kHz and corrupts speech. Energy in [3.4, 4.6 kHz] falls into the upper guard band [3.4, 4.0 kHz] and can be removed digitally after sampling.',
    difficulty: 'intermediate',
  },
  {
    id: 'assess-ch5-companding-pcm',
    chapterId: 'dc-ch5',
    type: 'conceptual',
    prompt:
      'Why do digital telephone trunks (G.711 at 64 kbps) apply μ-law or A-law companding before 8-bit quantization instead of using uniform 8-bit quantization?',
    options: [
      'To eliminate the need for an anti-aliasing filter before sampling',
      'To allocate narrower quantization steps near 0 V and coarser steps near peak scale, keeping quiet-speaker SQNR steady across ~40 dB of loudness variation',
      'To cut sampling frequency from 8 kHz down to 2 kHz',
      'To guarantee zero bit rate expansion compared to analog voice',
    ],
    correctIndex: 1,
    explanation:
      'Human speech spends most of its time at low amplitudes; logarithmic companding (Topic 5.2) keeps quantization error proportional to signal amplitude inside 8-bit PCM trunks (Topic 5.3) so quiet talkers do not drown in fixed Δ²/12 noise.',
    difficulty: 'intermediate',
  },
  {
    id: 'assess-ch5-linecode-ami',
    chapterId: 'dc-ch5',
    type: 'conceptual',
    prompt:
      'Besides removing DC power (Topic 5.5), what built-in physical-layer diagnostic advantage does Bipolar AMI offer over Polar NRZ-L when a single isolated bit error occurs on a cable?',
    options: [
      'It automatically doubles the bit rate without changing symbol width',
      'A dropped or falsely inserted binary 1 breaks strict +V/−V pulse alternation, creating an immediately detectable bipolar violation without extra parity bits',
      'It guarantees clock transitions during unlimited consecutive 0s with zero scrambling',
      'It eliminates all thermal noise in the receiver equalizer',
    ],
    correctIndex: 1,
    explanation:
      'Because valid binary 1s strictly alternate between +V and −V, any isolated mark deletion or insertion causes two consecutive non-zero pulses of the same polarity (a bipolar violation) that line repeaters flag immediately.',
    difficulty: 'intermediate',
  },
  {
    id: 'assess-ch5-qpsk-qam-link',
    chapterId: 'dc-ch5',
    type: 'conceptual',
    prompt:
      'When both deliver 4 bits/symbol at identical average symbol energy Es, why do broadband RF modems choose 16-QAM over 16-PSK even though 16-QAM requires a more linear power amplifier?',
    equationLatex: 'd_{\\min,\\text{16-PSK}} = 2\\sqrt{E_s}\\sin\\!\\left(\\frac{\\pi}{16}\\right) < d_{\\min,\\text{16-QAM}} = \\sqrt{\\frac{2}{5}E_s}',
    options: [
      '16-QAM occupies one-quarter of the symbol bandwidth of 16-PSK',
      '16-PSK crowds all 16 points onto one circle, shrinking d_min and costing ~4.2 dB more Eb/N0 than 16-QAM’s uniform 2D amplitude-and-phase grid',
      '16-QAM uses non-coherent envelope detection with zero carrier phase sync',
      '16-PSK cannot be Gray-coded',
    ],
    correctIndex: 1,
    explanation:
      'At equal average energy and bandwidth (Topics 5.8–5.10), spreading 16 points across a 4×4 I/Q lattice yields much larger Euclidean spacing d_min than packing 16 phases onto a single ring (g_mod = 0.80 vs. ~0.305 for 16-PSK), saving over 4 dB of transmit power despite higher PAPR.',
    difficulty: 'advanced',
  },
];

export function AssessmentsView() {
  const [chapterFilter, setChapterFilter] = useState<string>('all');
  const [answers, setAnswers] = useState<Record<string, number>>({});

  const chapters = useMemo(
    () => getAllChapters().filter((c) => c.status === 'published'),
    []
  );

  const questions = useMemo(() => {
    const fromTopics = chapters.flatMap((ch) =>
      ch.topics.flatMap((t) => t.knowledgeCheck)
    );
    const combined = [...fromTopics, ...SUPPLEMENTAL_QUESTIONS];
    if (chapterFilter === 'all') return combined;
    return combined.filter((q) => q.chapterId === chapterFilter);
  }, [chapters, chapterFilter]);

  const answeredCount = questions.filter((q) => answers[q.id] !== undefined).length;
  const correctCount = questions.filter(
    (q) => answers[q.id] === q.correctIndex
  ).length;
  const completionPct =
    questions.length > 0 ? Math.round((answeredCount / questions.length) * 100) : 0;

  return (
    <div className="moged-container py-5 sm:py-10">
      <div className="ml-feature-band rounded-2xl border p-5 sm:p-6 lg:p-8 flex flex-col gap-4 sm:gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-3xl min-w-0">
          <p className="ml-kicker">Self-Evaluation</p>
          <h1 className="ml-h1 mt-1.5">
            Chapter Assessments
          </h1>
          <p className="ml-body mt-2 sm:mt-2.5">
            Test conceptual understanding and numerical problem-solving with immediate feedback and step-by-step explanations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 shrink-0 w-full sm:w-auto">
          <div className="rounded-xl border ml-card px-4 py-2.5 font-mono text-xs sm:text-sm w-full sm:w-auto sm:min-w-[205px]">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[var(--ml-text-muted)]">Score</span>
              <span className="font-bold text-[var(--ml-accent-text)] tabular-nums">
                {correctCount} / {questions.length}
              </span>
            </div>
            <div
              className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--ml-border)]/75"
              role="progressbar"
              aria-label="Assessment completion"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={completionPct}
            >
              <div
                className="h-full rounded-full bg-[var(--ml-accent)] transition-[width] duration-300"
                style={{ width: `${completionPct}%` }}
              />
            </div>
            <div className="mt-1 text-[11px] text-[var(--ml-text-muted)] tabular-nums">
              {answeredCount} of {questions.length} answered ({completionPct}%)
            </div>
          </div>

          <button
            type="button"
            onClick={() => setAnswers({})}
            className="ml-btn-secondary whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div
        className="ml-segmented mt-5 sm:mt-6 overflow-x-auto no-scrollbar max-w-full sm:w-fit sm:flex-wrap"
        role="group"
        aria-label="Filter assessments by chapter"
      >
        <button
          type="button"
          aria-pressed={chapterFilter === 'all'}
          data-active={chapterFilter === 'all'}
          onClick={() => setChapterFilter('all')}
          className="ml-segmented-tab min-h-[44px] sm:min-h-[38px] shrink-0"
        >
          All Chapters
        </button>
        {chapters.map((ch) => (
          <button
            key={ch.id}
            type="button"
            aria-pressed={chapterFilter === ch.id}
            data-active={chapterFilter === ch.id}
            onClick={() => setChapterFilter(ch.id)}
            className="ml-segmented-tab min-h-[44px] sm:min-h-[38px] shrink-0"
          >
            Chapter {ch.number}
          </button>
        ))}
      </div>

      {/* Question Cards */}
      <div className="mt-5 sm:mt-8 grid gap-5 sm:gap-6 xl:grid-cols-2">
        {questions.map((q, idx) => {
          const picked = answers[q.id];
          const hasAnswered = picked !== undefined;
          const isCorrect = picked === q.correctIndex;

          return (
            <article
              key={q.id}
              className="rounded-2xl border ml-card p-5 sm:p-6 min-w-0 flex flex-col justify-between"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="rounded-md bg-[var(--ml-accent-soft)] px-2 py-0.5 font-mono font-semibold text-[var(--ml-accent-text)]">
                    Question {String(idx + 1).padStart(2, '0')}
                  </span>
                  <div className="flex items-center gap-2 font-mono uppercase tracking-wider text-[var(--ml-text-muted)]">
                    <span>{q.type.replace('-', ' ')}</span>
                    <span aria-hidden="true">·</span>
                    <span>{q.difficulty}</span>
                  </div>
                </div>

                <h2 className="ml-h3 mt-3 leading-relaxed">
                  <MathText text={q.prompt} />
                </h2>

                {q.equationLatex && (
                  <div className="mt-3 sm:mt-3.5 min-w-0 overflow-x-auto rounded-xl border ml-plot px-3 sm:px-4 py-2.5">
                    <MathFormula latex={q.equationLatex} displayMode />
                  </div>
                )}

                <div className="mt-4 sm:mt-5 grid gap-2.5 sm:gap-3 sm:grid-cols-2">
                  {q.options.map((opt, optIdx) => {
                    const isSelected = picked === optIdx;
                    const optionLetter = String.fromCharCode(65 + optIdx);
                    let style =
                      'ml-panel text-[var(--ml-text-secondary)] hover:border-[var(--ml-accent)] hover:bg-[var(--ml-bg-surface)]';
                    let badgeStyle =
                      'border-[var(--ml-border-strong)] bg-[var(--ml-bg-surface)] text-[var(--ml-text-muted)]';

                    if (hasAnswered) {
                      if (optIdx === q.correctIndex) {
                        style = 'border-emerald-600/60 bg-emerald-50 text-emerald-900 dark:border-emerald-500/60 dark:bg-emerald-500/12 dark:text-emerald-200';
                        badgeStyle = 'border-emerald-600/40 bg-emerald-600 text-white dark:border-emerald-400/50';
                      } else if (isSelected) {
                        style = 'border-rose-600/60 bg-rose-50 text-rose-900 dark:border-rose-500/60 dark:bg-rose-500/12 dark:text-rose-200';
                        badgeStyle = 'border-rose-600/40 bg-rose-600 text-white dark:border-rose-400/50';
                      }
                    }

                    return (
                      <button
                        key={opt}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() =>
                          setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                        }
                        className={`flex min-h-[48px] items-start gap-2.5 rounded-xl border px-3.5 py-2.5 sm:px-4 sm:py-3 text-left text-sm sm:text-[15px] font-medium transition-all cursor-pointer ${style}`}
                      >
                        <span
                          className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border font-mono text-xs font-bold ${badgeStyle}`}
                          aria-hidden="true"
                        >
                          {optionLetter}
                        </span>
                        <span className="leading-snug">{opt}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {hasAnswered && (
                <div
                  role="status"
                  aria-live="polite"
                  className={`mt-4 sm:mt-5 flex items-start gap-2.5 rounded-xl border px-3.5 py-3 sm:px-4 sm:py-3.5 text-sm sm:text-[15px] leading-relaxed ${
                    isCorrect
                      ? 'border-emerald-600/30 bg-emerald-50 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200'
                      : 'border-amber-600/30 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200'
                  }`}
                >
                  {isCorrect ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                  )}
                  <div className="min-w-0">
                    <span className="font-semibold">
                      {isCorrect ? 'Correct: ' : 'Explanation: '}
                    </span>
                    <MathText text={q.explanation} />
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
