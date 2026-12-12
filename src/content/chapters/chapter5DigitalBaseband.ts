import type { TopicModule } from '../../types/curriculum';

export const topic5Sampling: TopicModule = {
  id: 'ch5-topic-1',
  slug: 'digital-signal-fundamentals-and-sampling',
  chapterId: 'dc-ch5',
  order: 1,
  title: 'Digital Signal Fundamentals & Sampling',
  status: 'published',
  version: '2.0.0',
  estimatedMinutes: 34,
  introduction:
    'Every digital communication system—from voice-over-IP and 5G smartphones to deep-space telemetry—starts with a physical analog signal that varies continuously in time and amplitude. To process, store, error-protect, and transmit that signal as binary digits, we must first convert continuous time into discrete instants via periodic sampling without losing any waveform information.',
  objectives: [
    {
      id: 'ch5-t1-obj1',
      code: 'LO-5.1a',
      statement:
        'Distinguish continuous-time, discrete-time, analog, and digital signals across both time and amplitude discretization.',
      bloomLevel: 'understand',
    },
    {
      id: 'ch5-t1-obj2',
      code: 'LO-5.1b',
      statement:
        'Derive the Nyquist–Shannon sampling theorem from Chapter 1 Fourier spectrum replication and evaluate ideal, natural, and flat-top sampling.',
      bloomLevel: 'analyze',
    },
    {
      id: 'ch5-t1-obj3',
      code: 'LO-5.1c',
      statement:
        'Compute Nyquist rates, aliasing frequencies under under-sampling, anti-aliasing filter cutoffs, and sinc/zero-order-hold reconstruction fidelity.',
      bloomLevel: 'apply',
    },
  ],
  prerequisites: [
    'Chapter 1: Continuous-Time vs. Discrete-Time Signals',
    'Chapter 1: Fourier Transform, Sinc Pulses & Impulse Train Spectra',
  ],
  concepts: [
    {
      id: 'ch5-c1a',
      title: 'Analog vs. Digital & Continuous-Time vs. Discrete-Time',
      summary:
        'Discretizing time produces a discrete-time signal x[n] = x(nTs) whose amplitude can still be continuous (PAM); additionally discretizing amplitude produces a true digital signal.',
      whyItExists:
        'Separating time sampling from amplitude quantization reveals exactly which distortion comes from sampling rate (aliasing) versus bit depth (quantization noise).',
      howItWorks:
        'An analog signal takes uncountably continuous values over continuous time t ∈ ℝ. Periodic sampling captures values every Ts = 1/fs seconds (discrete time, continuous amplitude). A quantizer and encoder then map each sample into one of 2^n finite binary codewords (discrete time, discrete amplitude = digital signal).',
      keyTakeaways: [
        'Discrete-time ≠ digital: sampled analog values (PAM) are discrete in time but still continuous in voltage.',
        'Digital signals can be regenerated identically at repeaters against moderate noise, whereas analog signals accumulate noise irreversibly.',
        'Sampling connects directly to Chapter 1 signal representation: x_s(t) samples x(t) on a uniform time grid.',
      ],
    },
    {
      id: 'ch5-c1b',
      title: 'Sampling Theorem, Spectral Replication & Aliasing',
      summary:
        'Multiplying a bandlimited signal x(t) (X(f) = 0 for |f| > W) by a periodic impulse train shifts copies of X(f) to every integer multiple k fs; if fs ≥ 2W, copies stay separated and an ideal LPF recovers x(t) identically.',
      whyItExists:
        'Defines the exact minimum sampling speed needed so no information disappears between sample instants—and predicts what false frequencies appear if you sample too slowly.',
      howItWorks:
        'From Chapter 1 Fourier theory, an impulse train ∑ δ(t − nTs) transforms into a frequency comb fs ∑ δ(f − k fs). Multiplication in time becomes convolution in frequency, placing copies X(f − k fs) every fs Hz. When fs < 2W (under-sampling), adjacent spectral copies overlap and high frequencies fold down into [−fs/2, +fs/2] as indistinguishable aliases.',
      keyTakeaways: [
        'Nyquist frequency (maximum recoverable signal bandwidth at fixed fs): f_Nyq = fs / 2.',
        'Nyquist rate (minimum sampling rate for bandwidth W): f_s,min = 2W (strictly > 2W if X(f) has an impulse or line at W).',
        'Over-sampling (fs ≫ 2W) widens spectral guard bands, letting practical analog anti-aliasing filters roll off gently instead of requiring unphysical brick-wall cutoffs.',
      ],
    },
    {
      id: 'ch5-c1c',
      title: 'Ideal, Natural & Flat-Top Sampling plus Reconstruction',
      summary:
        'Real sample-and-hold circuits capture finite pulses rather than zero-width Dirac impulses: natural sampling gates x(t) directly, whereas flat-top sampling holds each sample value across width τ, multiplying the spectrum by a sinc(fτ) aperture roll-off.',
      whyItExists:
        'Zero-width impulses carry zero energy and cannot be held steady for an ADC conversion cycle; sample-and-hold flat-top pulses give the quantizer constant voltage to convert.',
      howItWorks:
        'Flat-top sampling models a zero-order hold pulse p_τ(t) convolved with ideally sampled impulses: X_flat(f) = (τ/Ts) sinc(fτ) e^{−jπfτ} ∑ X(f − k fs). Because sinc(fτ) gently droops at higher passband frequencies (aperture effect), a small post-LPF inverse-sinc equalizer restores flat response. Ideal reconstruction sums shifted sinc(t/Ts) pulses; practical DACs use Zero-Order Hold (staircase) followed by an analog smoothing LPF.',
      keyTakeaways: [
        'Ideal impulse sampling yields flat periodic copies of X(f) scaled by fs = 1/Ts.',
        'Natural sampling gates x(t) with pulse train p(t), scaling copy k by Fourier series coefficient c_k (no baseband sinc droop on the k=0 copy).',
        'Flat-top (sample-and-hold) sampling introduces aperture attenuation sinc(fτ), easily corrected if τ ≪ Ts or with an equalizer.',
      ],
    },
  ],
  theoryParagraphs: [
    'To bridge continuous-time waveforms from Chapter 1 into digital bitstreams, consider a real message $x(t)$ strictly bandlimited to $W\\text{ Hz}$ ($X(f) = 0$ for $|f| > W$). Ideal impulse sampling multiplies $x(t)$ by the periodic Dirac comb $\\delta_{T_s}(t) = \\sum_{n=-\\infty}^{\\infty} \\delta(t - n T_s)$, producing $x_\\delta(t) = \\sum_{n=-\\infty}^{\\infty} x(nT_s)\\delta(t - nT_s)$. By Chapter 1 Fourier duality, the transform of $\\delta_{T_s}(t)$ is a frequency comb spaced by $f_s = 1/T_s$, so time-domain multiplication convolves $X(f)$ with $f_s\\sum_k \\delta(f - k f_s)$, replicating $X(f)$ at every harmonic $k f_s$.',
    'Inspecting the replicated spectrum $X_\\delta(f) = f_s \\sum_{k=-\\infty}^{\\infty} X(f - k f_s)$ proves the Whittaker–Kotelnikov–Nyquist–Shannon sampling theorem directly: the baseband copy ($k = 0$, spanning $[-W, +W]$) remains disjoint from its nearest neighbor ($k = \\pm 1$, centered at $\\pm f_s$) if and only if $f_s - W \\ge W$, i.e., $f_s \\ge 2W$. Passing $x_\\delta(t)$ through an ideal low-pass reconstruction filter of gain $T_s$ and cutoff $B_r \\in [W, f_s - W]$ extracts the $k=0$ copy identically, yielding the Whittaker–Shannon interpolation formula $x(t) = \\sum_{n=-\\infty}^{\\infty} x(nT_s)\\,\\text{sinc}(f_s t - n)$.',
    'If $f_s < 2W$, the $k=\\pm 1$ replicas invade $[-f_s/2, +f_s/2]$—a nonlinear irreversible error called aliasing, because an aliased frequency $f_{\\text{alias}} = |f_0 - k f_s| \\le f_s/2$ becomes indistinguishable from a genuine low-frequency tone. Consequently, every practical ADC front end places an analog anti-aliasing low-pass filter before the sampler to strip energy above $f_s/2$, and engineers routinely over-sample ($f_s \\approx 2.2W\\text{ to }10W$) so transition-band attenuation of real Butterworth or Chebyshev filters reaches $-60\\text{ dB}$ before $f_s - W$. Furthermore, practical ADC sample-and-hold hardware produces flat-top pulses of width $\\tau$, introducing a mild $\\text{sinc}(f\\tau)$ aperture droop that stays small when $\\tau \\ll T_s$.',
  ],
  equations: [
    {
      id: 'eq-nyquist-sampling',
      name: 'Nyquist Sampling Theorem & Ideal Impulse Spectrum',
      latex: 'f_s \\ge 2W, \\qquad X_\\delta(f) = f_s \\sum_{k=-\\infty}^{\\infty} X(f - k f_s)',
      variables: [
        { symbol: 'f_s', meaning: 'Sampling frequency (1/Ts)', unit: 'Hz' },
        { symbol: 'W', meaning: 'Maximum message bandwidth', unit: 'Hz' },
        { symbol: 'X_\\delta(f)', meaning: 'Spectrum of ideally sampled waveform' },
      ],
      assumptions: ['Signal x(t) is strictly bandlimited to |f| ≤ W', 'Uniform sampling period Ts = 1/fs'],
      physicalInterpretation:
        'Sampling replicates the message spectrum every fs Hz; keeping fs ≥ 2W prevents adjacent copies from overlapping.',
    },
    {
      id: 'eq-sinc-reconstruction',
      name: 'Ideal Whittaker–Shannon Sinc Interpolation & Aliasing Frequency',
      latex: 'x(t) = \\sum_{n=-\\infty}^{\\infty} x(nT_s)\\,\\text{sinc}\\!\\left(\\frac{t - nT_s}{T_s}\\right), \\qquad f_{\\text{alias}} = \\min_{k \\in \\mathbb{Z}} |f_0 - k f_s|',
      variables: [
        { symbol: 'T_s', meaning: 'Sampling interval (1/fs)', unit: 's' },
        { symbol: 'f_0', meaning: 'Original analog tone frequency', unit: 'Hz' },
        { symbol: 'f_{\\text{alias}}', meaning: 'Folded apparent frequency inside [0, fs/2]', unit: 'Hz' },
      ],
      assumptions: ['Sinc normalized as sinc(u) = sin(πu)/(πu)', 'No anti-aliasing filter prior to under-sampling'],
      physicalInterpretation:
        'Each sample launches a sinc pulse whose zeros coincide with every other sample instant; under-sampled tones fold across multiples of fs into the Nyquist zone.',
    },
    {
      id: 'eq-flattop-aperture',
      name: 'Flat-Top (Sample-and-Hold) Sampling Spectrum & Aperture Effect',
      latex: 'X_{\\text{flat}}(f) = P_\\tau(f)\\,X_\\delta(f) = \\frac{\\tau}{T_s}\\,\\text{sinc}(f\\tau)\\,e^{-j\\pi f\\tau} \\sum_{k=-\\infty}^{\\infty} X(f - k f_s)',
      variables: [
        { symbol: '\\tau', meaning: 'Flat-top hold pulse duration (0 < τ ≤ Ts)', unit: 's' },
        { symbol: 'P_\\tau(f)', meaning: 'Fourier transform of rectangular hold pulse rect((t − τ/2)/τ)' },
      ],
      assumptions: ['Zero-order sample-and-hold pulse of width τ repeated every Ts'],
      physicalInterpretation:
        'Holding each sample flat over τ multiplies the replicated spectrum by sinc(fτ), gently attenuating high frequencies inside [0, W].',
    },
  ],
  derivations: [
    {
      stepNumber: 1,
      title: 'Deriving the Periodic Replicated Spectrum from Chapter 1 Fourier Series',
      explanation:
        'Expand the periodic impulse train δ_Ts(t) in an exponential Fourier series with coefficients c_k = (1/Ts) ∫ δ(t) e^{−j2πk fs t} dt = 1/Ts = fs, then transform term-by-term.',
      latex: '\\delta_{T_s}(t) = f_s \\sum_{k=-\\infty}^{\\infty} e^{j2\\pi k f_s t} \\implies x_\\delta(t) = f_s \\sum_{k=-\\infty}^{\\infty} x(t)e^{j2\\pi k f_s t} \\xrightarrow{\\mathcal{F}} X_\\delta(f) = f_s \\sum_{k=-\\infty}^{\\infty} X(f - k f_s)',
    },
    {
      stepNumber: 2,
      title: 'Deriving Sinc Reconstruction from Frequency-Domain Brick-Wall Filtering',
      explanation:
        'Multiply X_δ(f) by an ideal reconstruction LPF H_r(f) = Ts rect(f / fs) to isolate k = 0, then inverse Fourier transform H_r(f) into h_r(t) = sinc(t/Ts) and convolve with x_δ(t).',
      latex: 'X(f) = H_r(f) X_\\delta(f) \\implies x(t) = x_\\delta(t) * \\text{sinc}\\!\\left(\\frac{t}{T_s}\\right) = \\sum_{n=-\\infty}^{\\infty} x(nT_s)\\,\\text{sinc}\\!\\left(\\frac{t - nT_s}{T_s}\\right)',
    },
    {
      stepNumber: 3,
      title: 'Contrasting Natural Sampling vs. Flat-Top Aperture Attenuation',
      explanation:
        'Natural sampling multiplies x(t) by rectangular pulse train p(t) = ∑ c_k e^{j2πk fs t}, giving X_nat(f) = ∑ c_k X(f − k fs) (exact scaled copy at k=0). Flat-top sampling instead convolves x_δ(t) with a single hold pulse p_τ(t), factoring P_τ(f) outside the sum.',
      latex: 'X_{\\text{nat}}(f) = \\frac{\\tau}{T_s} X(f) + \\sum_{k\\ne 0} c_k X(f - k f_s), \\qquad X_{\\text{flat}}(f) = P_\\tau(f) f_s \\sum_{k=-\\infty}^{\\infty} X(f - k f_s)',
    },
  ],
  visualExplanationNote:
    'Active Simulation Links & Gap Note: Explore baseband waveform harmonics and Chapter 1 pulse spectra below (`waveform-explorer` automatically enforces Nyquist sampling via `ensureAdequateSampling`), or open the Real-Media Lab Audio Pipeline (`mediaAudioDsp.ts` resampling at fs = 8000 Hz with LPF anti-aliasing) and Interactive Lab SDR Platform (`sdr`: tunable `sampleRateKsps`). Note: MogedLab does not yet include an interactive under-sampling aliasing fold-back visualizer or flat-top ZOH aperture equalizer bench.',
  simulation: {
    id: 'sim-ch5-sampling',
    title: 'Baseband Waveform Harmonic Bandwidth & Sampling Margin Explorer',
    description:
      'Inspect baseband bandwidth W across sine, square, triangle, and pulse signals—demonstrating why sharper corners demand higher Nyquist rates.',
    presetMode: 'waveform-explorer',
    defaultParams: {
      waveform: 'pulse',
      frequencyHz: 40,
      amplitude: 1.0,
      harmonicsCount: 7,
      modulationScheme: 'baseband',
      demodulationScheme: 'none',
      awgnEnabled: false,
    },
  },
  practicalApplications: [
    {
      system: 'Digital Audio (CD 44.1 kHz, Telephony 8 kHz) & Software-Defined Radio ADCs',
      role: 'Telephone voice bandlimited to 3.4 kHz uses fs = 8 kHz (over-sampled above 6.8 kHz Nyquist) so inexpensive anti-aliasing filters reject aliases before PCM conversion.',
    },
    {
      system: 'Digital Oscilloscopes & High-Speed RF Sampling',
      role: 'Captures broadband transients without aliasing by enforcing analog front-end anti-alias filtering ahead of gigasample-per-second ADCs.',
    },
  ],
  workedExamples: [
    {
      id: 'ex-ch5-1a',
      title: 'Minimum Sampling Rate & Practical Over-Sampling for Multi-Tone Signals',
      problemStatement:
        'A continuous-time signal is x(t) = 4 cos(2π · 1200 t) + 2 sin(2π · 3500 t) + cos²(2π · 2200 t). Determine the signal bandwidth W, minimum Nyquist sampling frequency fs,min, and minimum anti-aliasing + practical over-sampled clock if a real transition band requires a 25% guard margin.',
      given: ['f1 = 1200 Hz', 'f2 = 3500 Hz', 'cos²(2π·2200t) = ½ + ½ cos(2π·4400t)', '25% practical guard margin'],
      steps: [
        {
          label: '1. Required & Governing Equations: Find true highest frequency W',
          mathLatex: '\\cos^2(2\\pi\\cdot 2200 t) = \\frac{1}{2} + \\frac{1}{2}\\cos(2\\pi\\cdot 4400 t) \\implies W = \\max(1200, 3500, 4400) = 4400\\text{ Hz}',
          explanation: 'Squaring a 2200 Hz cosine doubles its frequency to 4400 Hz (plus DC).',
        },
        {
          label: '2. Compute minimum theoretical Nyquist rate fs,min',
          mathLatex: 'f_{s,\\min} = 2W = 2(4400\\text{ Hz}) = 8800\\text{ samples/s (Hz)}',
          explanation: 'Below 8.8 kHz, the ±1 spectral replicas overlap the 4400 Hz component.',
        },
        {
          label: '3. Apply 25% practical over-sampling guard margin',
          mathLatex: 'f_{s,\\text{prac}} = 1.25 \\times 8800\\text{ Hz} = 11.0\\text{ kHz} \\quad (T_s = 90.91\\,\\mu\\text{s})',
          explanation: 'Gives the analog filter transition band from 4.4 kHz to 6.6 kHz (fs − W) to attenuate cleanly.',
        },
      ],
      finalAnswer: 'Bandwidth W = 4400 Hz; Nyquist rate fs,min = 8.8 kHz; practical 25% over-sampled clock = 11.0 kHz.',
    },
    {
      id: 'ex-ch5-1b',
      title: 'Computing Aliasing Frequency & Anti-Aliasing Filter Cutoff',
      problemStatement:
        'An analog sensor produces a 6.2 kHz interference tone alongside a 1.5 kHz desired signal, but an ADC samples at fs = 8.0 kHz without an anti-aliasing filter. Find the apparent aliased frequency produced by the 6.2 kHz tone, and specify an anti-aliasing LPF cutoff to keep signals up to 3.2 kHz alias-free.',
      given: ['f0 = 6.2 kHz', 'f_sig = 1.5 kHz', 'fs = 8.0 kHz', 'Desired passband = 0–3.2 kHz'],
      steps: [
        {
          label: '1. Find nearest spectral image |f0 − k fs| inside [0, fs/2 = 4.0 kHz]',
          mathLatex: 'f_{\\text{alias}} = |6.2\\text{ kHz} - 1\\cdot (8.0\\text{ kHz})| = 1.8\\text{ kHz}',
          explanation: 'Because 6.2 kHz exceeds fs/2 = 4.0 kHz, the k = −1 spectral replica lands at 1.8 kHz—right beside the 1.5 kHz signal!',
        },
        {
          label: '2. Check Zero-Order Hold (τ = 125 μs) vs. Narrow Flat-Top (τ = 10 μs) Droop at 3.2 kHz',
          mathLatex: '|\\text{sinc}(3200 \\cdot 1.25\\times 10^{-4})| = |\\text{sinc}(0.40)| = 0.757\\;(-2.42\\text{ dB}), \\quad |\\text{sinc}(0.032)| = 0.998\\;(-0.01\\text{ dB})',
          explanation: 'Full-period hold causes −2.4 dB droop near Nyquist, whereas a narrow τ = 10 μs pulse stays within 0.01 dB.',
        },
        {
          label: '3. Specify Anti-Aliasing Filter Transition',
          mathLatex: 'f_{\\text{pass}} = 3.2\\text{ kHz}, \\qquad f_{\\text{stop}} = f_s - f_{\\text{pass}} = 8.0 - 3.2 = 4.8\\text{ kHz}',
          explanation: 'Any tone above 4.8 kHz would fold back inside the 0–3.2 kHz passband, so the LPF stopband must start by 4.8 kHz (stopping 6.2 kHz completely).',
        },
      ],
      finalAnswer: 'Aliased tone appears at 1.8 kHz; anti-aliasing LPF needs passband ≤ 3.2 kHz and stopband rejection starting by 4.8 kHz.',
    },
  ],
  misconceptions: [
    {
      id: 'misc-ch5-1',
      myth: 'Sampling right at f_s = 2 f_0 is always enough to reconstruct any sinusoid of frequency f_0 cleanly.',
      reality:
        'If x(t) = sin(2π f_0 t) is sampled at exact rate f_s = 2 f_0 starting at zero-crossings t = n/(2f_0), every single sample equals 0! Strictly speaking, sampling at f_s > 2W avoids phase-locked cancellation and brick-wall filter impossibility.',
      engineeringConsequence:
        'Real communication systems always choose f_s strictly greater than 2W (e.g., 8 kHz for 3.4 kHz voice, 44.1 kHz for 20 kHz audio).',
    },
  ],
  exercises: [
    {
      id: 'exe-ch5-1a',
      prompt:
        'A signal m(t) = 5 sinc(1000 t) + 2 sinc²(400 t) is sampled uniformly. Find its exact bandwidth W and minimum Nyquist sampling rate fs,min.',
      hint: 'Recall from Chapter 1 that sinc(B t) ↔ (1/B) rect(f/B) has maximum frequency B/2, and squaring in time convolves two rects (doubling bandwidth).',
      solutionSummary:
        'sinc(1000 t) has bandwidth 500 Hz; sinc²(400 t) has triangular spectrum up to 400 Hz. Thus W = 500 Hz and fs,min = 2W = 1000 Hz.',
      difficulty: 'intermediate',
    },
    {
      id: 'exe-ch5-1b',
      prompt:
        'A 14.5 kHz tone is sampled at fs = 10.0 kHz. What frequency does the reconstructed output show after an ideal 5.0 kHz reconstruction LPF?',
      hint: 'Evaluate min_k |14.5 − k·10.0|.',
      solutionSummary: 'For k = 1, |14.5 − 10.0| = 4.5 kHz ≤ 5.0 kHz, so the reconstructed output plays a 4.5 kHz alias.',
      difficulty: 'foundational',
    },
  ],
  knowledgeCheck: [
    {
      id: 'kc-ch5-1a',
      chapterId: 'dc-ch5',
      topicId: 'ch5-topic-1',
      type: 'numerical',
      prompt:
        'A baseband waveform contains frequencies up to 4.2 kHz and is sampled at fs = 6.0 kHz without an anti-aliasing filter. At what frequency does the 4.2 kHz component appear after aliasing?',
      options: ['1.8 kHz', '2.1 kHz', '3.0 kHz', '4.2 kHz'],
      correctIndex: 0,
      explanation: 'The Nyquist limit is fs/2 = 3.0 kHz; f_alias = |4.2 − 6.0| = 1.8 kHz.',
      difficulty: 'foundational',
    },
    {
      id: 'kc-ch5-1b',
      chapterId: 'dc-ch5',
      topicId: 'ch5-topic-1',
      type: 'conceptual',
      prompt:
        'Why do digital audio systems sample 20 kHz music at 44.1 kHz or 48 kHz instead of the exact 40.0 kHz Nyquist boundary?',
      options: [
        'To reduce the number of bits per sample below 1 bit',
        'To provide a 4.1–8 kHz transition guard band so real analog anti-aliasing filters do not require an unphysical brick-wall cutoff',
        'Because Shannon’s theorem only works for odd numbers',
        'To intentionally induce flat-top aliasing',
      ],
      correctIndex: 1,
      explanation: 'Over-sampling separates spectral replicas [−W, W] and [fs−W, fs+W], letting practical causal anti-aliasing LPFs roll off cleanly.',
      difficulty: 'intermediate',
    },
  ],
  summary: [
    'Sampling converts continuous time to discrete time (Ts = 1/fs), while quantization converts continuous amplitude to finite digital levels.',
    'Nyquist requires fs > 2W so spectral copies X(f − k fs) remain disjoint; under-sampling creates irreversible aliases at |f0 − k fs|.',
    'Real systems pair over-sampling and causal anti-aliasing LPFs with flat-top sample-and-hold (sinc(fτ) aperture) and practical ZOH + LPF reconstruction.',
  ],
  references: [
    { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
    { title: 'Modern Digital and Analog Communication Systems (5th Ed.)', authorOrSource: 'B. P. Lathi & Zhi Ding' },
  ],
};

export const topic5Quantization: TopicModule = {
  id: 'ch5-topic-2',
  slug: 'quantization-and-quantization-noise',
  chapterId: 'dc-ch5',
  order: 2,
  title: 'Quantization, SQNR & Companding',
  status: 'published',
  version: '2.0.0',
  estimatedMinutes: 34,
  introduction:
    'Sampling discretizes time, yet each captured voltage still belongs to a continuum of infinitely many real values. An Analog-to-Digital Converter (ADC) must round every sample to one of L = 2^n discrete amplitude levels—introducing an irreversible rounding residual called quantization noise whose power decreases by ~6 dB for every extra bit added.',
  objectives: [
    {
      id: 'ch5-t2-obj1',
      code: 'LO-5.2a',
      statement:
        'Calculate quantization levels L = 2^n, step size Δ, maximum rounding error, overload threshold, and mid-tread vs. mid-rise characteristics.',
      bloomLevel: 'apply',
    },
    {
      id: 'ch5-t2-obj2',
      code: 'LO-5.2b',
      statement:
        'Derive uniform quantization noise power Δ²/12 and the 6.02n + 1.76 dB SQNR law while stating its high-resolution uniform-error assumptions.',
      bloomLevel: 'analyze',
    },
    {
      id: 'ch5-t2-obj3',
      code: 'LO-5.2c',
      statement:
        'Explain why non-uniform companding (μ-law and A-law) keeps speech SQNR nearly constant across wide dynamic ranges.',
      bloomLevel: 'evaluate',
    },
  ],
  prerequisites: ['Topic 5.1 Sampling', 'Chapter 4: Random Variables, Uniform PDF & Signal Power'],
  concepts: [
    {
      id: 'ch5-c2a',
      title: 'Uniform Quantizer Geometry: Mid-Rise vs. Mid-Tread & Overload',
      summary:
        'Spanning a peak-to-peak ADC range [−Vp, +Vp] with L = 2^n intervals gives step size Δ = 2Vp / L; samples inside range incur at most ±Δ/2 error, whereas samples exceeding ±Vp suffer severe overload clipping.',
      whyItExists:
        'Choosing step size Δ trades granular precision (fine steps when Δ is small) against overload headroom (avoiding clipping on loud peaks).',
      howItWorks:
        'A mid-tread quantizer places a flat decision step centered at 0 V (including zero as a reconstruction level, silencing small idle noise), typically supporting L − 1 symmetric levels or L levels with one extra negative code. A mid-rise quantizer places a decision threshold right at 0 V, assigning ±Δ/2 as the innermost levels—natural for symmetric signed L = 2^n binary codes.',
      keyTakeaways: [
        'Number of levels L = 2^n and uniform step width Δ = (Vmax − Vmin) / L = 2Vp / 2^n.',
        'Within the active range, instantaneous quantization error satisfies −Δ/2 ≤ q(t) ≤ +Δ/2.',
        'Signal peaks beyond ±Vp ± Δ/2 saturate into overload distortion, collapsing SQNR far faster than small Δ noise.',
      ],
    },
    {
      id: 'ch5-c2b',
      title: 'Quantization Noise Power Δ²/12 & The 6.02n + 1.76 dB SQNR Law',
      summary:
        'Under Bennett’s high-resolution assumptions (small Δ, non-overloading active input), quantization error acts like zero-mean white noise uniformly distributed on [−Δ/2, +Δ/2] with variance σ_q² = Δ²/12, yielding +6.02 dB SQNR per bit.',
      whyItExists:
        'Gives engineers an instant link between ADC bit depth n and achievable signal-to-noise quality before any channel transmission begins.',
      howItWorks:
        'Integrating e²/Δ from −Δ/2 to +Δ/2 gives noise variance N_q = Δ²/12. Dividing signal power S_m (e.g., Vp²/2 for a full-scale sine) by N_q = (2Vp/2^n)²/12 = Vp²/(3·4^n) yields SQNR = (3/2)·4^n, or 10 log10(1.5) + 20 n log10(2) = 1.76 + 6.02n dB.',
      keyTakeaways: [
        'Each additional bit doubles L, halves Δ, cuts quantization noise power by 4×, and adds +6.02 dB SQNR.',
        'Assumptions: (1) no overload clipping |m| ≤ Vp, (2) many levels L ≫ 1 so error spans [−Δ/2, Δ/2] uniformly, and (3) error is uncorrelated across samples.',
        'For non-sinusoidal signals with RMS σ_m and peak factor K = Vp/σ_m, SQNR_dB = 6.02n + 4.77 − 20 log10(K).',
      ],
    },
    {
      id: 'ch5-c2c',
      title: 'Non-Uniform Quantization & Companding (μ-Law & A-Law)',
      summary:
        'Companding compresses loud amplitudes before a uniform quantizer and expands them after decoding, packing narrow steps near 0 V and coarse steps at large voltages so soft and loud speakers enjoy steady SQNR.',
      whyItExists:
        'Human speech spends most of its time at low amplitudes, where a fixed uniform step Δ creates terrible SNR for quiet whispers while wasting excess precision on rare loud shouts.',
      howItWorks:
        'Equivalent to passing normalized x through logarithmic compressor y = sgn(x) ln(1 + μ|x|)/ln(1 + μ) (North America/Japan μ = 255) or piecewise-linear/log A-law (Europe/ITU-T A = 87.6) prior to 8-bit uniform quantization, achieving ~12–13 bit quiet-signal precision inside an 8-bit (64 kbps) voice channel.',
      keyTakeaways: [
        'μ-law (μ = 255, North America/Japan) and A-law (A = 87.6, Europe/international) are ITU-T G.711 standards.',
        'Small-signal companding gain exceeds +24 dB over 8-bit uniform PCM at −40 dB speech levels.',
        'Digital telephone networks implement 13-segment A-law or 15-segment μ-law purely via piecewise-linear bit logic.',
      ],
    },
  ],
  theoryParagraphs: [
    'Once sampled, each continuous voltage $m(k T_s)$ inside $[-V_p, +V_p]$ is mapped by a scalar quantizer $Q(\\cdot)$ into one of $L = 2^n$ discrete reconstruction levels separated by uniform step size $\\Delta = \\frac{2V_p}{L}$. Notice from Chapter 4 that while channel thermal noise is random external agitation, quantization error $e_q = Q(m) - m$ is a deterministic distortion completely fixed by the input waveform—yet when $L$ is moderately large and $m(t)$ traverses many steps smoothly without saturating $|m| > V_p$, Bennett’s theorem proves $e_q$ is accurately modeled as zero-mean white noise uniformly distributed on $[-\\Delta/2, +\\Delta/2]$.',
    'Evaluating the variance of a uniform random variable on $[-\\Delta/2, +\\Delta/2]$ gives average quantization noise power $N_q = \\frac{1}{\\Delta}\\int_{-\\Delta/2}^{\\Delta/2} e^2\\,de = \\frac{\\Delta^2}{12}$. For an arbitrary signal of average power $P_m = \\sigma_m^2$ and peak loading factor $K = V_p / \\sigma_m$ (meaning $\\Delta = 2 K \\sigma_m / 2^n$), the Signal-to-Quantization-Noise Ratio becomes $\\text{SQNR} = \\frac{\\sigma_m^2}{\\Delta^2/12} = \\frac{3\\cdot 2^{2n}}{K^2}$, or $\\text{SQNR}_{\\text{dB}} = 6.02n + 4.77 - 20\\log_{10}(K)$. Specializing to a full-scale sinusoid ($K = \\sqrt{2}$, $20\\log_{10}\\sqrt{2} = 3.01\\text{ dB}$) yields the famous benchmark $\\text{SQNR}_{\\text{dB}} = 6.02n + 1.76\\text{ dB}$.',
    'When the input signal is speech rather than a full-scale sine wave, amplitude peaks may be $12\\text{–}15\\text{ dB}$ higher than RMS levels ($K \\approx 4\\text{–}6$), and quiet talkers operate $30\\text{–}40\\text{ dB}$ below full scale. Under uniform quantization, $N_q = \\Delta^2/12$ stays fixed while $P_m$ plunges, collapsing quiet-speech SQNR. Non-uniform companding solves this by spacing quantization thresholds tightly near $0\\text{ V}$ and coarsely near $\\pm V_p$ via $\\mu$-law ($\\mu = 255$) or $A$-law ($A = 87.6$) logarithmic compression—keeping quantization error proportional to signal amplitude rather than fixed to peak scale.',
  ],
  equations: [
    {
      id: 'eq-quant-step-power',
      name: 'Uniform Quantization Step Size & Quantization Noise Variance',
      latex: 'L = 2^n, \\qquad \\Delta = \\frac{V_{\\max} - V_{\\min}}{L} = \\frac{2V_p}{2^n}, \\qquad |e_q| \\le \\frac{\\Delta}{2}, \\qquad N_q = \\frac{\\Delta^2}{12}',
      variables: [
        { symbol: 'n', meaning: 'Quantization bit depth (bits per sample)', unit: 'bits' },
        { symbol: 'L', meaning: 'Number of discrete quantization levels' },
        { symbol: '\\Delta', meaning: 'Uniform quantizer step size', unit: 'V' },
        { symbol: 'N_q', meaning: 'Mean-square quantization noise power (in V² or normalized W)', unit: 'V²' },
      ],
      assumptions: [
        'Input stays within non-overload interval [−Vp, +Vp]',
        'High-resolution regime (L >> 1) with signal varying across many steps',
      ],
      physicalInterpretation:
        'Each added bit halves step width Δ and quarters quantization noise power Nq.',
    },
    {
      id: 'eq-sqnr-uniform',
      name: 'Uniform Quantizer SQNR (Full-Scale Sinusoid & General Peak-Factor Form)',
      latex: '\\text{SQNR}_{\\text{sine,dB}} = 6.02\\,n + 1.76\\text{ dB}, \\qquad \\text{SQNR}_{\\text{gen,dB}} = 6.02\\,n + 4.77 - 20\\log_{10}\\!\\left(\\frac{V_p}{\\sigma_m}\\right)\\text{ dB}',
      variables: [
        { symbol: 'V_p', meaning: 'Peak quantizer overload magnitude', unit: 'V' },
        { symbol: '\\sigma_m', meaning: 'RMS voltage of input message', unit: 'V' },
      ],
      assumptions: [
        'Sine formula assumes full-scale loading Vp = Am (crest factor K = √2)',
        'Error e_q is modeled as uniform on [−Δ/2, +Δ/2] and uncorrelated with signal',
      ],
      physicalInterpretation:
        'Adding 1 bit increases SQNR by 6.02 dB; backing off RMS level below full scale (raising K = Vp/σm) sacrifices SQNR dB-for-dB.',
    },
    {
      id: 'eq-companding-laws',
      name: 'ITU-T G.711 μ-Law & A-Law Companding Characteristics',
      latex: 'F_\\mu(x) = \\text{sgn}(x)\\frac{\\ln(1 + \\mu|x|)}{\\ln(1 + \\mu)}, \\qquad F_A(x) = \\begin{cases} \\frac{A|x|}{1+\\ln A}\\text{sgn}(x), & |x| \\le \\frac{1}{A} \\\\ \\frac{1+\\ln(A|x|)}{1+\\ln A}\\text{sgn}(x), & \\frac{1}{A} < |x| \\le 1 \\end{cases}',
      variables: [
        { symbol: 'x', meaning: 'Normalized input amplitude m/Vp ∈ [−1, 1]', unit: 'dimensionless' },
        { symbol: '\\mu', meaning: 'North American/Japanese compression parameter (μ = 255)' },
        { symbol: 'A', meaning: 'European/ITU-T compression parameter (A = 87.6)' },
      ],
      assumptions: ['Followed by an n-bit uniform quantizer and exact inverse expander at Rx'],
      physicalInterpretation:
        'Logarithmic slope flattens large amplitudes and magnifies weak amplitudes, flattening SQNR across 35–40 dB of speech loudness variation.',
    },
  ],
  derivations: [
    {
      stepNumber: 1,
      title: 'Deriving Quantization Noise Power N_q = Δ²/12 from Uniform PDF',
      explanation:
        'Model non-overloading rounding error e_q as a uniform random variable on [−Δ/2, +Δ/2] with PDF p(e) = 1/Δ and zero mean.',
      latex: 'N_q = \\mathbb{E}[e_q^2] = \\int_{-\\Delta/2}^{\\Delta/2} e^2 \\frac{1}{\\Delta}\\,de = \\left[\\frac{e^3}{3\\Delta}\\right]_{-\\Delta/2}^{\\Delta/2} = \\frac{\\Delta^3/4}{3\\Delta} = \\frac{\\Delta^2}{12}',
    },
    {
      stepNumber: 2,
      title: 'Deriving SQNR = 6.02n + 1.76 dB for a Full-Scale Sinusoid',
      explanation:
        'Substitute sinusoid power Pm = Vp²/2 and Δ = 2Vp / 2^n into SNR = Pm / Nq, then take 10 log10.',
      latex: '\\text{SQNR} = \\frac{V_p^2 / 2}{(2V_p / 2^n)^2 / 12} = \\frac{3}{2}\\,2^{2n} \\implies \\text{SQNR}_{\\text{dB}} = 10\\log_{10}(1.5) + 20n\\log_{10}(2) = 1.76 + 6.02n',
    },
    {
      stepNumber: 3,
      title: 'High-Level Companding SQNR Invariance',
      explanation:
        'With logarithmic compressor y = F(x) and uniform step Δ_y = 2/2^n, local input step size scales inversely with slope F′(x), keeping input error proportional to |x|.',
      latex: '\\Delta_x(x) \\approx \\frac{\\Delta_y}{|F\'(x)|} \\propto |x|\\ln(1+\\mu) \\implies \\text{SQNR}_{\\mu\\text{-law}} \\approx \\frac{3\\cdot 2^{2n}}{[\\ln(1+\\mu)]^2}\\;\\text{(nearly flat over } 40\\text{ dB)}',
    },
  ],
  visualExplanationNote:
    'Active Simulation Links & Gap Note: Open the Interactive Lab’s Software-Defined Radio Experiment (`sdr` → `sdrPlatformEngine.ts`) and drag ADC Resolution from 12 bits down to 4 bits to watch theoretical SQNR (`6.02n + 1.76 dB`), measured SQNR, and the wideband quantization noise floor in the FFT respond in real time! Also test `bitsPerSample` in the Real-Media Lab (`mediaAudioDsp.ts` uniform mid-rise PCM quantizer). The panel below lets you inspect additive noise degradation (`awgn-channel-lab`). Note: MogedLab does not yet include an interactive companding curve (μ-law/A-law) or mid-rise vs. mid-tread staircase visualizer.',
  simulation: {
    id: 'sim-ch5-quantization',
    title: 'Quantization Noise Floor Analogy & SDR ADC Bit-Depth Bridge',
    description:
      'Observe additive white-noise degradation in AWGN Channel Lab and launch the Interactive Lab SDR Experiment to vary real ADC bit depth (4–16 bits).',
    presetMode: 'awgn-channel-lab',
    defaultParams: {
      waveform: 'sine',
      frequencyHz: 40,
      amplitude: 1.0,
      modulationScheme: 'baseband',
      demodulationScheme: 'none',
      awgnEnabled: true,
      snrDb: 25,
    },
  },
  practicalApplications: [
    {
      system: 'G.711 Digital Telephony (8-bit μ-Law / A-Law) vs. 16-bit / 24-bit Audio Mastering',
      role: '8-bit companded telephony yields ~38 dB steady SQNR across whispers to shouts, while 16-bit CD audio hits ~98 dB linear SQNR.',
    },
    {
      system: 'SDR Receiver ADCs',
      role: 'Spurious-free dynamic range and quantization floor determine whether weak distant stations survive beside strong nearby interferers.',
    },
  ],
  workedExamples: [
    {
      id: 'ex-ch5-2a',
      title: 'Step Size, Bit Depth Scaling & Full-Scale Sinusoidal SQNR',
      problemStatement:
        'An ADC spans [−5 V, +5 V] and digitizes a full-scale 5 V-peak sinusoid. Compare L, Δ, maximum quantization error, N_q, and SQNR (dB) at n = 8 bits versus n = 12 bits, and verify how much noise drops when adding 4 bits.',
      given: ['Vmin = −5 V, Vmax = +5 V (Vp = 5 V)', 'Full-scale sine Am = 5 V', 'n1 = 8 bits, n2 = 12 bits'],
      steps: [
        {
          label: '1. Compute levels L and step size Δ for n = 8 and n = 12',
          mathLatex: 'L_8 = 256,\\;\\Delta_8 = \\frac{10\\text{ V}}{256} = 39.06\\text{ mV}; \\qquad L_{12} = 4096,\\;\\Delta_{12} = \\frac{10\\text{ V}}{4096} = 2.441\\text{ mV}',
          explanation: 'Maximum rounding errors |e_q| are ±19.53 mV (8-bit) and ±1.221 mV (12-bit).',
        },
        {
          label: '2. Compute quantization noise variance N_q = Δ²/12',
          mathLatex: 'N_{q,8} = \\frac{(0.03906)^2}{12} = 1.272\\times 10^{-4}\\text{ V}^2, \\qquad N_{q,12} = \\frac{(0.002441)^2}{12} = 4.967\\times 10^{-7}\\text{ V}^2',
          explanation: 'Noise power drops by 256× (−24.08 dB) across +4 bits.',
        },
        {
          label: '3. Compute SQNR for full-scale sine (Pm = 5²/2 = 12.5 V²)',
          mathLatex: '\\text{SQNR}_8 = 6.02(8) + 1.76 = 49.92\\text{ dB}, \\qquad \\text{SQNR}_{12} = 6.02(12) + 1.76 = 74.00\\text{ dB}',
          explanation: 'Matches 10 log10(12.5 / 1.272e-4) = 49.92 dB and +24.08 dB = 4 × 6.02 dB gain.',
        },
      ],
      finalAnswer:
        '8-bit: L = 256, Δ = 39.06 mV, SQNR = 49.92 dB; 12-bit: L = 4096, Δ = 2.441 mV, SQNR = 74.00 dB (+24.08 dB gain).',
    },
    {
      id: 'ex-ch5-2b',
      title: 'Choosing Minimum Bit Depth Under Speech Crest Factor (Avoiding Overload)',
      problemStatement:
        'A speech waveform has RMS voltage σ_m = 0.8 V and peak voltage Vp = 3.2 V (4:1 crest factor, 12.04 dB) quantized on [−3.2 V, +3.2 V] without overload. Find the minimum uniform bit depth n required to guarantee SQNR ≥ 50 dB.',
      given: ['σ_m = 0.8 V', 'Vp = 3.2 V (K = Vp / σ_m = 4)', 'Required SQNR ≥ 50 dB'],
      steps: [
        {
          label: '1. Apply general peak-factor SQNR equation',
          mathLatex: '\\text{SQNR}_{\\text{dB}} = 6.02 n + 4.77 - 20\\log_{10}(4) = 6.02 n + 4.77 - 12.04 = 6.02 n - 7.27 \\ge 50',
          explanation: 'Notice that backing off RMS power to fit 4× speech peaks sacrifices 9.03 dB compared to the full-scale sine formula!',
        },
        {
          label: '2. Solve for integer bit depth n',
          mathLatex: 'n \\ge \\frac{50 + 7.27}{6.02} = 9.51 \\implies n = 10\\text{ bits} \\;(\\text{actual SQNR} = 52.93\\text{ dB})',
          explanation: 'A naive 8-bit uniform quantizer would give only 40.9 dB under this 4:1 speech crest factor.',
        },
      ],
      finalAnswer: 'Minimum uniform bit depth n = 10 bits (delivering 52.93 dB SQNR without peak clipping).',
    },
  ],
  misconceptions: [
    {
      id: 'misc-ch5-2',
      myth: 'The 6.02n + 1.76 dB formula gives the exact SQNR for every signal and bit depth, including 1-bit or clipped signals.',
      reality:
        'The 1.76 dB constant holds ONLY for a non-overloading full-scale sinusoid when n is high enough (typically n ≥ 4) that quantization error spans [−Δ/2, +Δ/2] uniformly. Quiet signals lose SQNR linearly with power, and clipping causes severe distortion.',
      engineeringConsequence:
        'Always account for peak-to-average (crest) factor 20 log10(Vp/σm) or apply μ-law/A-law companding for high-dynamic-range audio.',
    },
  ],
  exercises: [
    {
      id: 'exe-ch5-2a',
      prompt:
        'Compact Disc audio uses n = 16 bits/sample. Compute L, the step size Δ across [−1 V, +1 V], and the ideal full-scale sinusoidal SQNR.',
      hint: 'Compute 2¹⁶ and apply 6.02n + 1.76 dB.',
      solutionSummary: 'L = 65,536 levels; Δ = 2/65536 = 30.52 μV; full-scale SQNR = 6.02(16) + 1.76 = 98.08 dB.',
      difficulty: 'foundational',
    },
    {
      id: 'exe-ch5-2b',
      prompt:
        'A μ-law compander (μ = 255) compresses normalized input x = 0.05. Compute compressed output F_μ(0.05) and compare how much the small-signal amplitude is magnified relative to linear.',
      hint: 'Substitute μ = 255 and |x| = 0.05 into ln(1 + μ|x|)/ln(1 + μ).',
      solutionSummary:
        'F_255(0.05) = ln(1 + 12.75)/ln(256) = 2.621/5.545 = 0.473 (nearly 9.5× larger than linear 0.05, preserving 20 dB of extra resolution).',
      difficulty: 'intermediate',
    },
  ],
  knowledgeCheck: [
    {
      id: 'kc-ch5-2a',
      chapterId: 'dc-ch5',
      topicId: 'ch5-topic-2',
      type: 'numerical',
      prompt:
        'Increasing an ADC’s uniform resolution from n = 8 bits to n = 11 bits improves ideal full-scale sinusoidal SQNR by approximately how many dB?',
      options: ['+6.02 dB', '+12.04 dB', '+18.06 dB', '+24.08 dB'],
      correctIndex: 2,
      explanation: 'Adding Δn = 3 bits improves SQNR by 3 × 6.02 = +18.06 dB (noise power drops by 4³ = 64×).',
      difficulty: 'foundational',
    },
    {
      id: 'kc-ch5-2b',
      chapterId: 'dc-ch5',
      topicId: 'ch5-topic-2',
      type: 'conceptual',
      prompt:
        'Under which set of conditions is uniform quantization noise power accurately approximated by Δ²/12?',
      options: [
        'For any 1-bit comparator regardless of clipping',
        'When the input stays within [−Vp, +Vp] (no overload), traverses many steps (L ≫ 1), and sample errors are approximately uniform on [−Δ/2, +Δ/2]',
        'Only when the signal is a pure DC constant equal to 0 V',
        'Only after passing through a μ-law expander without quantization',
      ],
      correctIndex: 1,
      explanation: 'Bennett’s white-uniform noise model requires no overload clipping and fine quantization steps relative to signal variations.',
      difficulty: 'intermediate',
    },
  ],
  summary: [
    'Uniform quantization partitions [−Vp, +Vp] into L = 2^n levels of step size Δ = 2Vp/L, bounding active error to ±Δ/2.',
    'High-resolution uniform quantization noise variance Nq = Δ²/12 yields +6.02 dB SQNR per bit (6.02n + 1.76 dB for full-scale sine).',
    'Non-uniform μ-law (255) and A-law (87.6) companding allocate finer steps near zero to keep speech SQNR steady across wide loudness swings.',
  ],
  references: [
    { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
    { title: 'Pulse, Digital, and Switching Waveforms / Digital Communications', authorOrSource: 'Taub & Schilling' },
  ],
};

export const topic5Pcm: TopicModule = {
  id: 'ch5-topic-3',
  slug: 'pulse-code-modulation-pcm',
  chapterId: 'dc-ch5',
  order: 3,
  title: 'Pulse Code Modulation (PCM)',
  status: 'published',
  version: '2.0.0',
  estimatedMinutes: 32,
  introduction:
    'Invented by Alec Reeves in 1937, Pulse Code Modulation (PCM) unifies sampling, quantization, and binary encoding into the foundational digital waveform representation used across telephone networks, compact discs, studio audio, and digital telemetry. Instead of transmitting fragile analog pulse heights across noisy repeaters, PCM sends robust binary words that can be regenerated cleanly at every hop.',
  objectives: [
    {
      id: 'ch5-t3-obj1',
      code: 'LO-5.3a',
      statement:
        'Trace every block of a complete PCM transmitter and receiver chain—from anti-aliasing filter and sampler to quantizer, binary encoder, regenerative repeater, decoder, and reconstruction LPF.',
      bloomLevel: 'understand',
    },
    {
      id: 'ch5-t3-obj2',
      code: 'LO-5.3b',
      statement:
        'Compute PCM bit rate Rb = n fs, minimum Nyquist transmission bandwidth B_PCM = Rb/2, dynamic range, and end-to-end sample reconstruction error.',
      bloomLevel: 'apply',
    },
    {
      id: 'ch5-t3-obj3',
      code: 'LO-5.3c',
      statement:
        'Evaluate the bandwidth-expansion vs. noise-regeneration trade-off of PCM relative to analog modulation.',
      bloomLevel: 'evaluate',
    },
  ],
  prerequisites: ['Topic 5.1 Sampling Theorem', 'Topic 5.2 Quantization, SQNR & Companding'],
  concepts: [
    {
      id: 'ch5-c3a',
      title: 'End-to-End PCM Architecture & Regenerative Repeaters',
      summary:
        'A PCM transmitter passes m(t) through an anti-aliasing LPF, sampler (fs ≥ 2W), compander/quantizer (L = 2^n levels), and binary n-bit encoder; the receiver reverses this via regenerative slicing, D/A decoding, expansion, and a smoothing LPF.',
      whyItExists:
        'Unlike analog amplifiers that boost signal AND accumulated line noise together, digital regenerative repeaters inspect distorted 1/0 pulses and transmit brand-new clean pulses before errors accumulate.',
      howItWorks:
        'Each quantized index k ∈ {0, …, 2^n − 1} becomes an n-bit serial word (natural binary, offset binary, or signed magnitude). Over long cables, noise drops out at each repeater so end-to-end quality is bounded primarily by quantization SQNR rather than repeater chain length.',
      keyTakeaways: [
        'Tx chain: Anti-aliasing LPF → Sampler (fs) → Compander & Quantizer (2^n levels) → Parallel-to-Serial Encoder.',
        'Rx chain: Regenerative Repeater / Clock & Bit Recovery → Binary Decoder (DAC) → Expander → Reconstruction LPF.',
        'Provided channel SNR keeps repeater BER negligible (< 10⁻⁶), output SNR equals ADC quantization SQNR regardless of distance.',
      ],
    },
    {
      id: 'ch5-c3b',
      title: 'PCM Bit Rate, Minimum Bandwidth & Bandwidth–SNR Trade-Off',
      summary:
        'Encoding L = 2^n levels at fs samples/s creates bit rate Rb = n fs bps, which requires at least B_min = Rb / 2 = ½ n fs Hz for zero-ISI baseband signaling (more if rectangular NRZ pulses are used).',
      whyItExists:
        'Shows the core price of PCM: replacing 1 analog sample with n binary pulses expands required baseband bandwidth by at least n× (e.g. 64 kbps telephony needing ≥ 32 kHz vs. 3.4 kHz analog voice).',
      howItWorks:
        'From Nyquist’s first ISI criterion (introduced further in Chapter 6), the minimum baseband bandwidth carrying Rb binary pulses/s is Rb/2 Hz using ideal sinc pulses, or Rb Hz for practical first-null rectangular NRZ pulses. Multiplexing M channels (TDM, as in 24-channel T1 at 1.544 Mbps or 30-channel E1 at 2.048 Mbps) scales Rb by M plus framing bits.',
      keyTakeaways: [
        'PCM bit rate: Rb = n · fs = n · (2W · over-sampling factor) bps.',
        'Minimum baseband Nyquist bandwidth: B_PCM,min = Rb / 2 = ½ n fs Hz (and practical NRZ null bandwidth = Rb Hz).',
        'PCM trades bandwidth expansion (n×) for exponential SQNR gain (6.02 dB/bit) and repeater regeneration.',
      ],
    },
  ],
  theoryParagraphs: [
    'Pulse Code Modulation combines Topic 5.1 (Nyquist sampling) and Topic 5.2 (amplitude quantization) with binary encoding to convert an analog message $m(t)$ of bandwidth $W$ into a serial bit stream. First, an anti-aliasing LPF removes spectrum above $W$. A sample-and-hold circuit extracts samples every $T_s = 1/f_s$ seconds ($f_s > 2W$). Next, an $n$-bit uniform or companded ($\mu$-law / $A$-law) quantizer maps each voltage into one of $L = 2^n$ levels, and an encoder emits an $n$-bit codeword per sample at aggregate bit rate $R_b = n f_s\\text{ bps}$.',
    'At the receiver, a regenerative detector samples each incoming pulse at symbol center, makes a hard $0/1$ decision, and feeds the $n$-bit word to a Digital-to-Analog Converter (DAC) that restores the quantized voltage level, followed by an expander (if companded) and a reconstruction LPF of cutoff $W$. Because each sample duration $T_s$ must now accommodate $n$ binary pulses of duration $T_b = T_s / n$, minimum distortionless baseband transmission bandwidth expands from $W$ to at least $B_{\\text{PCM,min}} = \\frac{R_b}{2} = \\frac{n f_s}{2} \\ge n W$. In M-ary PCM using $M_L$-level line pulses, symbol rate shrinks to $R_s = R_b / \\log_2 M_L$ and minimum bandwidth drops to $R_s / 2$.',
    'Dynamic range $\\text{DR}_{\\text{dB}} = 20\\log_{10}(V_{\\max}/\\Delta) \\approx 6.02n\\text{ dB}$ defines the ratio between maximum unclipped amplitude and smallest resolvable step. Crucially, if channel bit errors occur ($P_b > 0$), flipping a Most Significant Bit (MSB) creates an error jump of $V_p$—turning bit errors into audible pops unless BER stays below $\\sim 10^{-5}$ to $10^{-6}$, which demonstrates why PCM links connect directly to the digital modulation and SNR theory in Topics 5.6–5.10 and Chapter 4.',
  ],
  equations: [
    {
      id: 'eq-pcm-rate-bw',
      name: 'PCM Bit Rate, Bit Duration & Minimum Baseband Bandwidth',
      latex: 'R_b = n f_s \\;\\text{[bps]}, \\qquad T_b = \\frac{1}{R_b} = \\frac{T_s}{n}, \\qquad B_{\\text{PCM,min}} = \\frac{R_b}{2} = \\frac{n f_s}{2}\\;\\text{[Hz]}',
      variables: [
        { symbol: 'R_b', meaning: 'Serial PCM bit rate', unit: 'bps' },
        { symbol: 'n', meaning: 'Bits per quantized sample (L = 2^n levels)', unit: 'bits/sample' },
        { symbol: 'f_s', meaning: 'Sampling frequency', unit: 'Hz' },
        { symbol: 'B_{\\text{PCM,min}}', meaning: 'Minimum Nyquist zero-ISI binary baseband bandwidth', unit: 'Hz' },
      ],
      assumptions: ['Binary (2-level) baseband pulse transmission without roll-off excess bandwidth α'],
      physicalInterpretation:
        'Every additional quantization bit adds +6.02 dB SQNR while linearly widening bit rate and minimum required channel bandwidth.',
    },
    {
      id: 'eq-pcm-dynamic-range',
      name: 'PCM Dynamic Range & Total Output SNR (With Bit-Error Floor)',
      latex: '\\text{DR}_{\\text{dB}} = 20\\log_{10}(2^n) \\approx 6.02\\,n\\text{ dB}, \\qquad \\text{SNR}_{\\text{PCM,out}} \\approx \\frac{1}{\\frac{1}{\\text{SQNR}} + 4 P_b}',
      variables: [
        { symbol: '\\text{DR}_{\\text{dB}}', meaning: 'Peak-to-LSB quantizer dynamic range', unit: 'dB' },
        { symbol: 'P_b', meaning: 'Channel Bit Error Rate (BER) on natural binary PCM words', unit: 'dimensionless' },
      ],
      assumptions: ['Full-scale sine loading; uniform independent bit errors P_b << 1'],
      physicalInterpretation:
        'When P_b < 10⁻⁶, quantization noise dominates; once P_b exceeds ~10⁻³, MSB bit flips overwhelm the 6.02n quantization floor.',
    },
  ],
  derivations: [
    {
      stepNumber: 1,
      title: 'Deriving PCM Bandwidth Expansion Factor Relative to Analog Baseband',
      explanation:
        'Express sampling rate as fs = (1 + γ_os)·2W (where γ_os ≥ 0 is over-sampling margin) and divide minimum PCM bandwidth Rb/2 by message bandwidth W.',
      latex: 'B_{\\text{PCM,min}} = \\frac{n f_s}{2} = n(1 + \\gamma_{\\text{os}}) W \\implies \\frac{B_{\\text{PCM,min}}}{W} = n(1 + \\gamma_{\\text{os}}) \\ge n',
    },
    {
      stepNumber: 2,
      title: 'Deriving Combined Quantization + Channel Bit-Error Noise Power',
      explanation:
        'Bit k ∈ {0,…,n−1} of a natural binary code carries weight Δ·2^k. Flipping bit k with probability Pb contributes expected squared error Pb(Δ 2^k)²; summing k = 0..n−1 gives ≈ (1/3) Pb (2V_p)².',
      latex: 'N_{\\text{bit-err}} = \\sum_{k=0}^{n-1} P_b (\\Delta\\,2^k)^2 = P_b \\Delta^2 \\frac{4^n - 1}{3} \\approx \\frac{4 P_b V_p^2}{3} \\implies \\text{SNR}_{\\text{out}} = \\frac{V_p^2 / 2}{\\frac{\\Delta^2}{12} + \\frac{4}{3}P_b V_p^2} \\approx \\frac{1}{\\frac{2}{3}\\cdot 4^{-n} + \\frac{8}{3}P_b}',
    },
  ],
  visualExplanationNote:
    'Active Simulation Links & Gap Note: Open the Real-Media Lab (`Audio Pipeline` → `runDigitalAudioTransmission` in `mediaAudioDsp.ts`) to upload real speech or music and step sequentially through Stage 0 (Source sampled at fs = 8 kHz) → Stage 1 (n-bit uniform mid-rise PCM quantizer & kbps bit rate) → Stage 2 (BPSK/QPSK/16-QAM AWGN channel & BER) → Stage 3 (DAC & LPF reconstruction)! Notice in `eq-pcm-dynamic-range` how lowering SNR to inject channel bit errors degrades decoded audio SINAD even with 8-bit PCM. Note: MogedLab does not yet provide a standalone bit-by-bit PCM codeword visualizer in the General Lab; the panel below lets you test baseband-to-passband SNR sensitivity (`awgn-snr`).',
  simulation: {
    id: 'sim-ch5-pcm',
    title: 'Channel SNR Margin for Distortion-Free PCM Recovery',
    description:
      'Explore how channel SNR keeps receiver bit errors below the 10⁻⁵ threshold where PCM matches its theoretical ADC quantization floor.',
    presetMode: 'awgn-snr',
    defaultParams: {
      waveform: 'sine',
      frequencyHz: 40,
      amplitude: 1.0,
      modulationScheme: 'fm',
      demodulationScheme: 'quadrature-fm',
      modulationIndex: 3.0,
      carrierFreqHz: 640,
      awgnEnabled: true,
      snrDb: 18,
    },
  },
  practicalApplications: [
    {
      system: 'DS0 / T1 (1.544 Mbps) & E1 (2.048 Mbps) Telecom Trunks',
      role: '8 kHz × 8-bit companded PCM creates 64 kbps voice channels; 24 channels + framing bit = 24×64 + 8 = 1.544 Mbps (T1).',
    },
    {
      system: 'Red Book CD Digital Audio (1.4112 Mbps Stereo)',
      role: '44.1 kHz × 16 bits × 2 stereo channels produces uncompressed linear PCM with ~98 dB dynamic range.',
    },
  ],
  workedExamples: [
    {
      id: 'ex-ch5-3a',
      title: 'Complete End-to-End PCM Walkthrough: Sampling, Quantization, Binary Coding, Bit Rate & Reconstruction',
      problemStatement:
        'A speech-like analog signal m(t) = 3.5 cos(2π·500 t) V (bandlimited to W = 500 Hz) is digitized by a 3-bit uniform mid-rise PCM system spanning [−4 V, +4 V] at sampling rate fs = 2.0 kHz (4× Nyquist). Trace the first two sample instants t = 0 and t = 0.25 ms from analog voltage through quantization, binary encoding, bit rate/bandwidth, and reconstruction error (assuming error-free channel).',
      given: [
        'm(t) = 3.5 cos(2π·500t) V, W = 500 Hz',
        'Range [−4 V, +4 V], n = 3 bits/sample (L = 8 levels)',
        'fs = 2000 Hz (Ts = 0.5 ms); evaluate t = 0 ms and t = 0.25 ms',
      ],
      steps: [
        {
          label: '1. Compute quantizer step size Δ & mid-rise reconstruction levels',
          mathLatex: '\\Delta = \\frac{4 - (-4)}{8} = 1.0\\text{ V}, \\qquad \\hat{m}_k \\in \\{-3.5, -2.5, -1.5, -0.5, +0.5, +1.5, +2.5, +3.5\\}\\text{ V}',
          explanation: 'Codes 000 through 111 map uniformly to the 8 mid-rise bin centers spaced by 1.0 V.',
        },
        {
          label: '2. Sample, quantize & encode at t0 = 0 ms and t1 = 0.5 ms',
          mathLatex: 'm(0) = +3.50\\text{ V} \\to \\text{Level } 7\\;(111), \\qquad m(0.5\\text{ ms}) = 3.5\\cos(\\pi/2) = 0.00\\text{ V} \\to \\text{Level } 4\\;(100\\text{ at }+0.5\\text{ V})',
          explanation: 'At t0 error = 0 V; at t1 = 0.5 ms mid-rise rounds 0.00 V to +0.50 V (error = +0.50 V = +Δ/2).',
        },
        {
          label: '3. Compute transmitted PCM bit rate, minimum bandwidth & reconstruction',
          mathLatex: 'R_b = n f_s = 3 \\times 2000 = 6.0\\text{ kbps}, \\qquad B_{\\text{PCM,min}} = \\frac{R_b}{2} = 3.0\\text{ kHz}',
          explanation: 'Receiver slices bits 111, 100,…, decodes DAC voltages +3.5 V, +0.5 V,…, and smooths through a 500 Hz reconstruction LPF.',
        },
      ],
      finalAnswer:
        'Transmitted bits = 111 100… at Rb = 6.0 kbps (minimum baseband BW = 3.0 kHz); mid-rise reconstruction yields +3.5 V (0 V err) and +0.5 V (+0.5 V err).',
    },
    {
      id: 'ex-ch5-3b',
      title: 'Standard T1 & Voiceband PCM Bit Rate, Minimum Bandwidth & Dynamic Range',
      problemStatement:
        'A voice message bandlimited to W = 3.4 kHz is sampled at fs = 8.0 kHz and encoded using n = 8 bits/sample. Compute single-channel bit rate Rb, minimum zero-ISI baseband bandwidth, practical rectangular NRZ first-null bandwidth, and 24-channel T1 multiplexed rate (with 1 framing bit per 24-sample frame).',
      given: ['W = 3.4 kHz', 'fs = 8.0 kHz', 'n = 8 bits/sample', '24 TDM channels + 1 framing bit/frame'],
      steps: [
        {
          label: '1. Single-channel PCM bit rate and bandwidths',
          mathLatex: 'R_b = 8 \\times 8000 = 64.0\\text{ kbps}, \\qquad B_{\\min} = \\frac{R_b}{2} = 32.0\\text{ kHz}, \\qquad B_{\\text{NRZ,null}} = 64.0\\text{ kHz}',
          explanation: 'Voice expands from 3.4 kHz analog to ≥ 32 kHz binary Nyquist bandwidth.',
        },
        {
          label: '2. Compute 24-channel T1 trunk rate',
          mathLatex: '\\text{Frame bits} = 24 \\times 8 + 1 = 193\\text{ bits}, \\qquad R_{b,\\text{T1}} = 193 \\times 8000 = 1.544\\text{ Mbps}',
          explanation: 'Matches the historic North American DS1/T1 digital carrier rate identically.',
        },
      ],
      finalAnswer:
        'Single channel = 64 kbps (B_min = 32 kHz, NRZ null = 64 kHz); 24-channel T1 rate = 1.544 Mbps; linear 8-bit DR ≈ 48.2 dB.',
    },
  ],
  misconceptions: [
    {
      id: 'misc-ch5-3',
      myth: 'A 64 kbps PCM voice signal can fit inside the original 4 kHz voice channel bandwidth.',
      reality:
        'Converting each sample into 8 sequential binary pulses shrinks pulse duration by 8× and expands required Nyquist baseband bandwidth to at least 32 kHz (64 kHz for NRZ nulls).',
      engineeringConsequence:
        'To squeeze high bit rates into narrow bandlimited channels, engineers either compress source data (speech codecs) or map multiple bits onto M-ary symbols (QPSK/QAM).',
    },
  ],
  exercises: [
    {
      id: 'exe-ch5-3a',
      prompt:
        'A telemetry transducer (W = 10 kHz) is sampled at 20% above its Nyquist rate and quantized to achieve at least 60 dB sinusoidal SQNR. Find minimum bit depth n, resulting PCM bit rate Rb, and minimum Nyquist baseband bandwidth.',
      hint: 'Solve 6.02n + 1.76 ≥ 60 for integer n, then multiply by fs = 1.2 × 2W.',
      solutionSummary:
        'n ≥ (60 − 1.76)/6.02 = 9.67 ⇒ n = 10 bits; fs = 1.2 × 20 kHz = 24 kHz; Rb = 240 kbps; B_min = 120 kHz.',
      difficulty: 'intermediate',
    },
  ],
  knowledgeCheck: [
    {
      id: 'kc-ch5-3a',
      chapterId: 'dc-ch5',
      topicId: 'ch5-topic-3',
      type: 'numerical',
      prompt:
        'An analog signal of bandwidth W = 5 kHz is sampled at fs = 12 kHz and encoded with 10-bit uniform PCM. What are the serial bit rate Rb and minimum theoretical baseband bandwidth?',
      options: [
        'Rb = 50 kbps, B_min = 25 kHz',
        'Rb = 120 kbps, B_min = 60 kHz',
        'Rb = 120 kbps, B_min = 120 kHz',
        'Rb = 60 kbps, B_min = 30 kHz',
      ],
      correctIndex: 1,
      explanation: 'Rb = n · fs = 10 × 12 kHz = 120 kbps; minimum Nyquist binary baseband bandwidth is Rb/2 = 60 kHz.',
      difficulty: 'foundational',
    },
    {
      id: 'kc-ch5-3b',
      chapterId: 'dc-ch5',
      topicId: 'ch5-topic-3',
      type: 'conceptual',
      prompt:
        'What is the decisive advantage of PCM regenerative repeaters over analog repeaters across a 50-hop cable?',
      options: [
        'PCM repeaters eliminate quantization error completely at every hop',
        'Regenerative repeaters slice distorted pulses back into clean 0/1 bits so channel noise does not accumulate hop-by-hop',
        'PCM requires less bandwidth than SSB voice',
        'PCM needs no synchronization clock at the receiver',
      ],
      correctIndex: 1,
      explanation: 'Analog repeaters amplify prior-hop noise alongside signal, whereas PCM repeaters regenerate fresh binary pulses when hop BER is low.',
      difficulty: 'foundational',
    },
  ],
  summary: [
    'PCM unites Nyquist sampling, uniform/companded quantization, and binary encoding into serial bit streams at rate Rb = n fs.',
    'PCM trades bandwidth expansion (B_min = Rb/2 ≥ nW) for +6.02 dB SQNR per bit and noise-free regenerative repeater hops.',
    'Real-Media Lab Audio Pipeline lets students measure quantization SQNR, bit rate, and AWGN bit-error breakdown end-to-end.',
  ],
  references: [
    { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
    { title: 'Digital Communications (5th Ed.)', authorOrSource: 'John G. Proakis & Masoud Salehi' },
  ],
};

export const topic5DpcmAndDm: TopicModule = {
  id: 'ch5-topic-4',
  slug: 'differential-pcm-and-delta-modulation',
  chapterId: 'dc-ch5',
  order: 4,
  title: 'Differential PCM (DPCM) & Delta Modulation (DM)',
  status: 'published',
  version: '2.0.0',
  estimatedMinutes: 30,
  introduction:
    'Standard PCM encodes every sample independently from scratch, wasting bits on speech and sensor signals whose adjacent samples barely change. Differential PCM (DPCM) and 1-bit Delta Modulation (DM) exploit sample-to-sample correlation via feedback prediction—coding only the small difference between predicted and actual waveforms to cut bit rates or hardware complexity.',
  objectives: [
    {
      id: 'ch5-t4-obj1',
      code: 'LO-5.4a',
      statement:
        'Explain closed-loop DPCM prediction, quantizer-in-loop error control, and why variance reduction lowers required bits per sample.',
      bloomLevel: 'analyze',
    },
    {
      id: 'ch5-t4-obj2',
      code: 'LO-5.4b',
      statement:
        'Analyze 1-bit Delta Modulation staircase tracking, derive the slope-overload limit δ fs ≥ max|dm/dt|, and contrast granular noise and Adaptive DM.',
      bloomLevel: 'apply',
    },
    {
      id: 'ch5-t4-obj3',
      code: 'LO-5.4c',
      statement:
        'Compare PCM, DPCM, and Delta Modulation across complexity, bit rate, SNR, and reconstruction fidelity.',
      bloomLevel: 'evaluate',
    },
  ],
  prerequisites: ['Topic 5.2 Quantization', 'Topic 5.3 PCM'],
  concepts: [
    {
      id: 'ch5-c4a',
      title: 'Differential PCM (DPCM): Predictive Coding & Error Quantization',
      summary:
        'DPCM predicts the next sample m̂[n] from past reconstructed samples, quantizes only the prediction residual e[n] = m[n] − m̂[n] with fewer bits, and updates an identical local predictor inside both Tx and Rx loops so quantization errors do not drift.',
      whyItExists:
        'Because adjacent samples of voice, audio, and video are strongly correlated, variance σ_e² of the residual is typically 4×–16× smaller than σ_m², saving 1–3 bits per sample at equal SQNR.',
      howItWorks:
        'Crucially, the transmitter feeds the QUANTIZED sum m_q[n] = m̂[n] + e_q[n] (not raw m[n]) into its predictor. That ensures m_q[n] − m[n] = e_q[n] − e[n] = q[n], keeping Tx and Rx predictors synchronized without runaway drift.',
      keyTakeaways: [
        'Prediction error e[n] = m[n] − m̂[n] has smaller peak range and smaller variance σ_e² ≪ σ_m².',
        'Putting the quantizer inside the prediction feedback loop prevents quantization error accumulation.',
        'At equal n bits/sample, DPCM achieves +6 to +12 dB higher SQNR than raw uniform PCM (or cuts bit rate by 25–40%).',
      ],
    },
    {
      id: 'ch5-c4b',
      title: 'Delta Modulation (DM): 1-Bit Staircase, Slope Overload & Granular Noise',
      summary:
        'Delta Modulation is the simplest 1-bit DPCM special case using a 1-tap delay predictor and high over-sampling (fs ≫ 2W): each bit simply commands the staircase reconstruction to step +δ or −δ.',
      whyItExists:
        'Eliminates multi-bit flash/SAR ADCs and DACs entirely—building a complete digital voice encoder from one comparator, one flip-flop, and a simple integrator.',
      howItWorks:
        'If input m(t) exceeds staircase m̂(t), DM outputs bit 1 and steps up +δ; otherwise it outputs 0 and steps down −δ. If m(t) rises faster than maximum tracking slew rate δ fs, the staircase lags behind (slope overload distortion). Conversely, when m(t) is nearly flat, the staircase hunts back and forth by ±δ around the constant level (granular noise).',
      keyTakeaways: [
        'Slope overload occurs whenever |dm(t)/dt|_max > δ · fs.',
        'Increasing δ fixes slope overload but worsens granular noise (δ²/3); raising fs fixes both at the expense of higher bit rate Rb = fs.',
        'Adaptive Delta Modulation (ADM / CVSD) scales step size δ dynamically up during steep ramps and down during quiet plateaus.',
      ],
    },
  ],
  theoryParagraphs: [
    'When a baseband message $m(t)$ is bandlimited to $W$ and sampled at or above Nyquist, adjacent samples $m[n]$ and $m[n-1]$ are highly correlated (correlation coefficient $\\rho_1 \\to 0.8\\text{–}0.95$). In Differential PCM, an $N$-tap linear predictor forms estimate $\\hat{m}[n] = \\sum_{k=1}^{N} a_k m_q[n-k]$ from previously decoded values. The difference $e[n] = m[n] - \\hat{m}[n]$ has much lower variance $\\sigma_e^2$ than $\\sigma_m^2$: even an optimal 1-tap predictor $a_1 = R_m(T_s)/R_m(0) = \\rho_1$ achieves prediction gain $G_p = \\sigma_m^2 / \\sigma_e^2 = (1 - \\rho_1^2)^{-1}$. Passing $e[n]$ through an $n_e$-bit quantizer yields total SQNR $\\text{SQNR}_{\\text{DPCM}} = G_p \\cdot \\text{SQNR}_{e}$, saving roughly $\\frac{1}{2}\\log_2 G_p$ bits per sample at fixed quality.',
    'Delta Modulation pushes this principle to its 1-bit hardware limit ($n_e = 1$ bit/sample) while greatly increasing sampling rate $f_s \\gg 2W$. Using $m_q[n] = m_q[n-1] + \\delta\\,\\text{sgn}(m[n] - m_q[n-1])$, the transmitter requires no multi-level quantizer—only a 1-bit comparator—and the receiver is a simple accumulator (integrator) plus low-pass smoothing filter of cutoff $W$. Because the staircase can change by at most $\\pm\\delta$ every $T_s = 1/f_s$ seconds, its maximum tracking slope is $\\delta f_s\\text{ V/s}$.',
    'Consequently, DM faces a sharp dual-distortion trade-off: slope overload ($\\max|dm/dt| > \\delta f_s$) introduces severe amplitude lag and harmonic clipping, whereas excessive $\\delta$ generates irritating granular noise inside baseband $[0, W]$. Maximizing DM SQNR requires choosing $\\delta$ near the onset of slope overload for typical slopes, or deploying Adaptive Delta Modulation (ADM), which inspects consecutive identical bits (e.g., `111` or `000`) to multiply $\\delta$ upward during fast transients and decay $\\delta$ downward during quiet passages.',
  ],
  equations: [
    {
      id: 'eq-dpcm-prediction',
      name: 'DPCM Closed-Loop Predictor & Prediction Gain',
      latex: 'e[n] = m[n] - \\hat{m}[n], \\qquad m_q[n] = \\hat{m}[n] + e_q[n], \\qquad G_p = \\frac{\\sigma_m^2}{\\sigma_e^2} \\;\\xrightarrow{\\text{1-tap opt.}}\\; \\frac{1}{1 - \\rho_1^2}',
      variables: [
        { symbol: 'e[n]', meaning: 'Unquantized prediction error sample', unit: 'V' },
        { symbol: 'e_q[n]', meaning: 'Quantized prediction residual e[n] + q[n]', unit: 'V' },
        { symbol: 'G_p', meaning: 'Prediction SNR gain (linear ratio)' },
        { symbol: '\\rho_1', meaning: 'Lag-1 normalized autocorrelation Rm(Ts)/Rm(0)' },
      ],
      assumptions: ['Zero-mean WSS input m[n]; identical predictors in Tx and Rx without channel bit errors'],
      physicalInterpretation:
        'Using quantized m_q inside both Tx and Rx predictors keeps total reconstructed error equal to single-step error q[n] while gaining 10 log10(Gp) dB.',
    },
    {
      id: 'eq-dm-slope-overload',
      name: 'Delta Modulation Staircase & Slope-Overload / Granular Noise Bounds',
      latex: '\\hat{m}[n] = \\hat{m}[n-1] + \\delta\\,\\text{sgn}(m[n] - \\hat{m}[n-1]), \\qquad \\delta f_s \\ge \\max_t\\!\\left|\\frac{dm(t)}{dt}\\right| \\;(= 2\\pi f_m A_m\\text{ for sine})',
      variables: [
        { symbol: '\\delta', meaning: 'DM staircase step size', unit: 'V' },
        { symbol: 'f_s', meaning: 'DM over-sampling clock rate (equal to bit rate Rb)', unit: 'Hz (or bps)' },
        { symbol: 'A_m, f_m', meaning: 'Sinusoidal amplitude and frequency', unit: 'V, Hz' },
      ],
      assumptions: ['Binary 1-bit comparator with 1-tap unit-delay accumulator', 'Reconstruction LPF cutoff W'],
      physicalInterpretation:
        'Product δ·fs sets maximum tracking slew rate (V/s); keeping δ small minimizes granular noise while raising fs clears slope overload.',
    },
    {
      id: 'eq-dm-sqnr',
      name: 'Linear Delta Modulation Optimum Sinusoidal Output SQNR',
      latex: '\\text{SQNR}_{\\text{DM,sine}} \\approx \\frac{3 f_s^3}{8\\pi^2 f_m^2 W} \\quad \\text{at } \\delta = \\frac{2\\pi f_m A_m}{f_s}',
      variables: [
        { symbol: 'W', meaning: 'Receiver baseband reconstruction LPF cutoff', unit: 'Hz' },
      ],
      assumptions: ['No slope overload (δ fs = 2π fm Am)', 'Uniform granular noise on [−δ, +δ] flat across [0, fs/2]'],
      physicalInterpretation:
        'DM SQNR rises by +9 dB per doubling of over-sampling clock fs (30 log10 fs)—slower than PCM’s exponential 6.02·n bit-depth growth at equal bit rate.',
    },
  ],
  derivations: [
    {
      stepNumber: 1,
      title: 'Proving DPCM Quantization Error Does Not Accumulate in Closed Loop',
      explanation:
        'Subtract original sample m[n] = m̂[n] + e[n] from Tx/Rx reconstructed sample m_q[n] = m̂[n] + e_q[n]. Because both use the same m̂[n], prediction terms cancel identically!',
      latex: 'm_q[n] - m[n] = (\\hat{m}[n] + e_q[n]) - (\\hat{m}[n] + e[n]) = e_q[n] - e[n] = q[n]',
    },
    {
      stepNumber: 2,
      title: 'Deriving Optimal 1-Tap DPCM Predictor Coefficient a1 = ρ1',
      explanation:
        'Minimize E[(m[n] − a1 m[n−1])²] = R_m(0)(1 + a1² − 2 a1 ρ1) with respect to a1.',
      latex: '\\frac{d}{da_1}\\big(1 + a_1^2 - 2 a_1 \\rho_1\\big) = 0 \\implies a_1 = \\rho_1, \\qquad \\sigma_{e,\\min}^2 = \\sigma_m^2(1 - \\rho_1^2)',
    },
    {
      stepNumber: 3,
      title: 'Deriving Delta Modulation Slope-Overload Threshold for a Sinusoid',
      explanation:
        'Differentiate m(t) = Am sin(2π fm t) to find peak slope 2π fm Am and equate to maximum DM tracking rate δ / Ts = δ fs.',
      latex: '\\max_t\\!\\left|\\frac{d}{dt}[A_m\\sin(2\\pi f_m t)]\\right| = 2\\pi f_m A_m \\le \\delta f_s \\implies f_{s,\\min} = \\frac{2\\pi f_m A_m}{\\delta}',
    },
  ],
  visualExplanationNote:
    'Active Simulation Links & Gap Note: Use `waveform-explorer` below to toggle between a smooth Sine wave (small derivative, high sample-to-sample correlation) and a sharp Square/Pulse wave (steep transitions that explain why fixed-step Delta Modulation suffers slope overload!). Note: MogedLab does not yet include an interactive DPCM loop or 1-bit Delta Modulation / Adaptive DM staircase plotter.',
  simulation: {
    id: 'sim-ch5-dpcm-dm',
    title: 'Slope & Waveform Smoothness Explorer (PCM vs. DM Motivation)',
    description:
      'Compare smooth sinusoidal slopes against sharp pulse edges to visualize the physical origin of DPCM correlation and DM slope overload.',
    presetMode: 'waveform-explorer',
    defaultParams: {
      waveform: 'sine',
      frequencyHz: 40,
      amplitude: 1.0,
      harmonicsCount: 7,
      modulationScheme: 'baseband',
      demodulationScheme: 'none',
      awgnEnabled: false,
    },
  },
  practicalApplications: [
    {
      system: 'ADPCM Speech (ITU-T G.726 at 32 kbps) & CVSD Military/Bluetooth Voice',
      role: 'ADPCM cuts 64 kbps PCM voice in half to 32 kbps using 4-bit adaptive DPCM; CVSD uses 1-bit Adaptive Delta Modulation tolerant of burst bit errors.',
    },
    {
      system: 'Lossless & Differential Audio/Image Compression (FLAC, JPEG-LS)',
      role: 'Predictive residuals take far fewer bits to encode than raw samples.',
    },
  ],
  workedExamples: [
    {
      id: 'ex-ch5-4a',
      title: 'DPCM Prediction Error Variance & Bit-Rate Reduction Calculation',
      problemStatement:
        'A correlated speech signal has variance σ_m² = 1.0 V² and adjacent-sample correlation ρ_1 = 0.90. An optimal 1-tap DPCM encoder quantizes the prediction residual. Calculate prediction error variance σ_e², prediction gain G_p (dB), and how many fewer bits per sample DPCM needs compared to uniform PCM at equal SQNR.',
      given: ['σ_m² = 1.0 V²', 'ρ_1 = 0.90', 'Optimal 1-tap predictor a1 = ρ_1 = 0.90'],
      steps: [
        {
          label: '1. Compute residual variance σ_e² and prediction gain G_p',
          mathLatex: '\\sigma_e^2 = \\sigma_m^2(1 - \\rho_1^2) = 1.0(1 - 0.81) = 0.19\\text{ V}^2, \\qquad G_p = \\frac{1}{0.19} = 5.263\\;(+7.21\\text{ dB})',
          explanation: 'Predicting 90% of the previous sample strips away 81% of signal variance before quantization.',
        },
        {
          label: '2. Convert +7.21 dB prediction gain into bit-depth savings',
          mathLatex: '\\Delta n = \\frac{7.21\\text{ dB}}{6.02\\text{ dB/bit}} \\approx 1.20\\text{ bits/sample}',
          explanation: 'Cutting 1–2 bits/sample (e.g. from 8-bit PCM at 64 kbps to 6-bit DPCM at 48 kbps) preserves nearly identical fidelity.',
        },
      ],
      finalAnswer: 'Prediction error variance = 0.19 V²; G_p = +7.21 dB; saves ~1.2 bits/sample at fixed SQNR.',
    },
    {
      id: 'ex-ch5-4b',
      title: 'Delta Modulation Slope-Overload Threshold & Granular SQNR Check',
      problemStatement:
        'A linear Delta Modulator samples a voice tone m(t) = 2.0 sin(2π · 1000 t) V (bandlimited inside W = 3.4 kHz) using step size δ = 0.25 V. Find the minimum sampling frequency fs,min required to avoid slope overload, the resulting bit rate Rb, and check whether lowering δ to 0.10 V causes overload at fs = 64 kHz.',
      given: ['Am = 2.0 V, fm = 1000 Hz', 'W = 3.4 kHz', 'δ1 = 0.25 V; test δ2 = 0.10 V at fs = 64 kHz'],
      steps: [
        {
          label: '1. Compute peak signal slope |dm/dt|_max',
          mathLatex: '\\max_t\\left|\\frac{dm}{dt}\\right| = 2\\pi f_m A_m = 2\\pi(1000)(2.0) = 12{,}566\\text{ V/s}',
          explanation: 'Staircase slew rate δ·fs must equal or exceed 12,566 V/s.',
        },
        {
          label: '2. Solve minimum DM sampling rate and bit rate for δ1 = 0.25 V',
          mathLatex: 'f_{s,\\min} = \\frac{12{,}566\\text{ V/s}}{0.25\\text{ V}} = 50{,}265\\text{ Hz} \\implies R_b = 50.3\\text{ kbps}',
          explanation: 'Because DM emits 1 bit/sample, sampling rate equals transmitted bit rate directly.',
        },
        {
          label: '3. Check δ2 = 0.10 V at fs = 64 kHz',
          mathLatex: '\\delta_2 f_s = (0.10\\text{ V})(64{,}000\\text{ Hz}) = 6400\\text{ V/s} < 12{,}566\\text{ V/s}',
          explanation: 'Reducing step size to 0.10 V at 64 kHz causes severe slope overload unless Adaptive DM increases step size dynamically.',
        },
      ],
      finalAnswer: 'Minimum fs = 50.3 kHz (Rb = 50.3 kbps) for δ = 0.25 V; δ = 0.10 V at 64 kHz suffers slope overload (6400 < 12,566 V/s).',
    },
  ],
  misconceptions: [
    {
      id: 'misc-ch5-4',
      myth: 'Using a tiny Delta Modulation step size δ always produces cleaner audio because granular noise is smaller.',
      reality:
        'Shrinking δ reduces maximum slew rate δ fs. Once signal slope exceeds δ fs, severe slope-overload distortion ruins loud high-frequency transients completely.',
      engineeringConsequence:
        'Fixed-step DM balances granular noise against slope overload; modern systems use Adaptive DM or ADPCM instead.',
    },
  ],
  exercises: [
    {
      id: 'exe-ch5-4a',
      prompt:
        'A Delta Modulator operates at fs = 40 kHz with step size δ = 0.20 V. What is the maximum amplitude Am of a 2.0 kHz sine wave it can track without slope overload?',
      hint: 'Set 2π fm Am ≤ δ fs and solve for Am.',
      solutionSummary: 'Am,max = (δ fs)/(2π fm) = (0.20 × 40,000)/(2π × 2000) = 8000 / 12,566 = 0.637 V.',
      difficulty: 'foundational',
    },
    {
      id: 'exe-ch5-4b',
      prompt:
        'Compare PCM (8 bits, 8 kHz), DPCM (5 bits, 8 kHz), and DM (1 bit, 64 kHz) across bit rate, ADC hardware complexity, and resilience to random channel bit errors.',
      hint: 'Remember MSB weight in PCM vs. residual error in DPCM vs. equal ±δ step weight in DM.',
      solutionSummary:
        'PCM: 64 kbps, high ADC complexity, MSB errors cause huge glitches; DPCM: 40 kbps, predictor + quantizer, moderate error impact; DM: 64 kbps, 1-bit comparator simplicity, single bit error only shifts reconstruction by ±2δ (leaky integrator decays it).',
      difficulty: 'intermediate',
    },
  ],
  knowledgeCheck: [
    {
      id: 'kc-ch5-4a',
      chapterId: 'dc-ch5',
      topicId: 'ch5-topic-4',
      type: 'numerical',
      prompt:
        'A Delta Modulator has step size δ = 0.15 V and clock rate fs = 80 kHz. What is its maximum distortion-free tracking slew rate?',
      options: ['1,200 V/s', '12,000 V/s', '8,000 V/s', '533 V/s'],
      correctIndex: 1,
      explanation: 'Maximum tracking slope equals δ · fs = (0.15 V)(80,000 Hz) = 12,000 V/s.',
      difficulty: 'foundational',
    },
    {
      id: 'kc-ch5-4b',
      chapterId: 'dc-ch5',
      topicId: 'ch5-topic-4',
      type: 'conceptual',
      prompt:
        'Why does a DPCM transmitter feed the quantized residual back through a local decoder rather than predicting directly from the unquantized input?',
      options: [
        'To intentionally double quantization noise at every sample',
        'So the transmitter and receiver predictors share the exact same past reconstructed values, preventing quantization error accumulation',
        'Because DPCM operates without a sampling clock',
        'To convert DPCM into Amplitude Modulation',
      ],
      correctIndex: 1,
      explanation: 'Closed-loop feedback around the quantizer guarantees total error m_q[n] − m[n] equals only the single-step rounding error q[n].',
      difficulty: 'intermediate',
    },
  ],
  summary: [
    'DPCM predicts correlated samples and quantizes only residual e[n] = m[n] − m̂[n], saving bits via prediction gain G_p = σ_m²/σ_e².',
    'Delta Modulation simplifies DPCM to 1 bit/sample at high fs, trading off slope overload (|dm/dt| > δ fs) against granular noise.',
    'Adaptive DM scales δ dynamically; compared to PCM, DPCM lowers bit rate while DM simplifies front-end ADC/DAC hardware.',
  ],
  references: [
    { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
    { title: 'Modern Digital and Analog Communication Systems (5th Ed.)', authorOrSource: 'B. P. Lathi & Zhi Ding' },
  ],
};

export const topic5LineCoding: TopicModule = {
  id: 'ch5-topic-5',
  slug: 'digital-line-coding-and-baseband-psd',
  chapterId: 'dc-ch5',
  order: 5,
  title: 'Digital Line Coding & Baseband Spectra',
  status: 'published',
  version: '2.0.0',
  estimatedMinutes: 36,
  introduction:
    'Once a digital source produces a stream of 1s and 0s, how should those abstract bits become actual voltage pulses on a copper wire, optical fiber, or backplane trace? Digital Line Coding maps bits into shaped baseband voltage waveforms—engineering spectral shape, DC elimination, and embedded clock transitions—before any RF carrier modulation takes place.',
  objectives: [
    {
      id: 'ch5-t5-obj1',
      code: 'LO-5.5a',
      statement:
        'Distinguish baseband line coding from analog pulse modulation (PAM/PWM/PPM) and passband digital modulation (ASK/FSK/PSK/QAM).',
      bloomLevel: 'understand',
    },
    {
      id: 'ch5-t5-obj2',
      code: 'LO-5.5b',
      statement:
        'Sketch and decode Unipolar NRZ, Polar NRZ-L, NRZ-I, RZ, Manchester, Differential Manchester, Bipolar AMI, and Pseudoternary waveforms for arbitrary bit patterns.',
      bloomLevel: 'apply',
    },
    {
      id: 'ch5-t5-obj3',
      code: 'LO-5.5c',
      statement:
        'Compare baseband power spectral densities (PSD), DC wander, transition density for clock recovery, bandwidth efficiency, and error behavior.',
      bloomLevel: 'evaluate',
    },
  ],
  prerequisites: ['Chapter 1: Rectangular Pulses & Sinc Transforms', 'Topic 5.3 PCM'],
  concepts: [
    {
      id: 'ch5-c5a',
      title: 'Line Coding vs. Pulse Modulation vs. Passband Carrier Modulation',
      summary:
        'Line coding converts logical 1/0 bits into baseband voltage pulse trains centered at 0 Hz; analog pulse modulation (PAM/PWM/PPM) encodes unquantized analog samples; passband keying (ASK/FSK/PSK/QAM) translates symbols onto a high-frequency sinusoid fc.',
      whyItExists:
        'Separating baseband pulse shaping from RF frequency translation avoids confusing wired Ethernet/T1 baseband spectra around 0 Hz with passband spectra around fc.',
      howItWorks:
        'In unipolar signaling, voltage switches between +V and 0; in polar signaling, +V and −V eliminate DC bias for equiprobable bits; in bipolar (ternary) signaling, three levels (+V, 0, −V) alternate mark polarity to guarantee zero DC even during long runs of 1s.',
      keyTakeaways: [
        'Line coding operates at baseband (0 Hz up to ~Rb or 2Rb); passband modulation shifts energy to fc ≫ Rb.',
        'Key design goals: minimal bandwidth, zero DC (no transformer/AC-coupling baseline wander), high transition density for clock recovery, and low error propagation.',
      ],
    },
    {
      id: 'ch5-c5b',
      title: 'NRZ-L, NRZ-I, RZ, Manchester & Differential Manchester',
      summary:
        'NRZ holds voltage across the full bit Tb (compact bandwidth Rb Hz, poor clock sync on long runs); RZ drops back to 0 at Tb/2 (doubles bandwidth to 2Rb Hz); Manchester forces a mid-bit edge on every single bit (guaranteed clock recovery, zero DC).',
      whyItExists:
        'Transformers and AC-coupled links block DC, causing baseline wander during long runs of 1s or 0s while starved receivers lose bit-clock lock.',
      howItWorks:
        '• Unipolar NRZ: 1 → +V, 0 → 0 V (large DC + baseline wander). • Polar NRZ-L: 1 → +V, 0 → −V (or vice versa); zero DC on average, loses clock on long strings. • NRZ-I: 1 toggles polarity, 0 holds polarity (polarity-inversion immune). • Polar RZ: 1 → +V for Tb/2 then 0, 0 → −V for Tb/2 then 0 (transition every bit, 2× BW). • Manchester (IEEE 802.3): 0 → High-to-Low, 1 → Low-to-High at Tb/2 (or IEEE inverse convention—always zero DC, self-clocking, 2Rb null BW). • Differential Manchester: mid-bit edge ALWAYS occurs for clock; start-of-bit transition encodes 0 while no start transition encodes 1.',
      keyTakeaways: [
        'Manchester and Differential Manchester guarantee ≥ 1 transition per bit and 0 DC component regardless of bit pattern.',
        'NRZ achieves half the main-lobe bandwidth of Manchester/RZ (Rb vs. 2Rb) when paired with external scrambling (e.g., 8b/10b or B8ZS).',
        'Differential schemes (NRZ-I, Diff. Manchester) tolerate inverted wire pairs cleanly, though a single bit error flips two adjacent decoded bits if decoded differentially.',
      ],
    },
    {
      id: 'ch5-c5c',
      title: 'Bipolar AMI & Pseudoternary Signaling plus Baseband PSD',
      summary:
        'Bipolar AMI maps 0 → 0 V and alternates 1s between +V and −V, crushing DC to zero inside the same Rb Hz bandwidth as NRZ while allowing single-bit violation detection; Pseudoternary reverses the rule (1 → 0 V, 0 alternates ±V).',
      whyItExists:
        'Telecom trunks (T1/E1) need zero DC to pass through repeater isolation transformers without paying the 2× bandwidth penalty of Manchester.',
      howItWorks:
        'By Chapter 1 Fourier pulse shaping, rectangular NRZ of width Tb has sinc²(f Tb) envelope peaking at DC (null at f = Rb). AMI multiplies by (1 − cos 2πfTb) = 2 sin²(πfTb), forcing a clean zero at f = 0 Hz and peaking near Rb/2! Long runs of 0s in AMI still lack transitions, solved in T1/E1 using B8ZS or HDB3 intentional bipolar violations.',
      keyTakeaways: [
        'AMI achieves zero DC AND compact first-null bandwidth Rb Hz (same null as NRZ), plus parity error detection on bipolar violations.',
        'Pseudoternary maps 1 → 0 V and alternates 0 → ±V (used in ISDN basic rate).',
        'NRZ power peaks at 0 Hz (sinc²(fTb)); Manchester & AMI place a spectral null at 0 Hz (peaking near ~0.75 Rb and 0.5 Rb).',
      ],
    },
  ],
  theoryParagraphs: [
    'Consider an uncorrelated equiprobable bit stream at bit rate $R_b = 1/T_b$. Expressing a baseband pulse train as $s(t) = \\sum_{k=-\\infty}^{\\infty} a_k p(t - k T_b)$ links Chapter 1 rectangular pulse transforms directly to Chapter 4 stochastic power spectral density: $S_s(f) = \\frac{1}{T_b}|P(f)|^2 \\sum_{m=-\\infty}^{\\infty} R_a[m] e^{-j 2\\pi f m T_b}$, where $R_a[m] = \\mathbb{E}[a_k a_{k+m}]$ is the symbol autocorrelation sequence.',
    'For Polar NRZ ($a_k = \\pm V$ independent, $R_a[0]=V^2$, $R_a[m\\neq 0]=0$) using pulse $p(t) = \\text{rect}(t/T_b)$, the continuous PSD is $S_{\\text{NRZ}}(f) = V^2 T_b\\,\\text{sinc}^2(f T_b)$—peaking sharply at DC ($f = 0$) with first spectral null at $f = R_b\\text{ Hz}$. Unipolar NRZ ($a_k \\in \\{0, V\\}$) has nonzero mean $V/2$, creating a discrete DC impulse $\\frac{V^2}{4}\\delta(f)$ plus $\\frac{V^2 T_b}{4}\\text{sinc}^2(f T_b)$—so AC-coupled circuits drift downward during long strings of $1$s (baseline wander).',
    'Manchester replaces the flat pulse with a split bi-phase pulse ($+V$ on $[0, T_b/2]$, $-V$ on $[T_b/2, T_b]$), turning $|P(f)|^2$ into $T_b^2\\,\\text{sinc}^2(f T_b/2)\\sin^2(\\pi f T_b/2)$: guaranteed zero at $f = 0\\text{ Hz}$, peak energy near $0.75 R_b$, first null at $2 R_b\\text{ Hz}$, and a mid-bit edge in every single bit for effortless clock recovery. Bipolar AMI keeps full-width $T_b$ pulses yet enforces negative correlation $R_a[\\pm 1] = -V^2/4$ via alternating mark polarity, yielding $S_{\\text{AMI}}(f) = V^2 T_b\\,\\text{sinc}^2(f T_b)\\sin^2(\\pi f T_b)$—achieving zero DC inside the tight $R_b\\text{ Hz}$ NRZ null width (at the cost of needing 3 voltage levels and losing clock sync during long runs of 0s unless B8ZS/HDB3 substitution is added).',
  ],
  equations: [
    {
      id: 'eq-linecode-nrz-manchester',
      name: 'Polar NRZ vs. Manchester Power Spectral Densities',
      latex: 'S_{\\text{Polar-NRZ}}(f) = V^2 T_b\\,\\text{sinc}^2(f T_b), \\qquad S_{\\text{Manch}}(f) = V^2 T_b\\,\\text{sinc}^2\\!\\left(\\frac{f T_b}{2}\\right)\\sin^2\\!\\left(\\frac{\\pi f T_b}{2}\\right)',
      variables: [
        { symbol: 'V', meaning: 'Peak line voltage amplitude', unit: 'V' },
        { symbol: 'T_b', meaning: 'Bit interval (1/Rb)', unit: 's' },
      ],
      assumptions: ['Equiprobable independent random bits (p = 0.5)', 'Normalized sinc(u) = sin(πu)/(πu)'],
      physicalInterpretation:
        'NRZ concentrates power at DC (null at Rb); Manchester nulls DC completely via sin²(πfTb/2) while doubling first-null bandwidth to 2Rb.',
    },
    {
      id: 'eq-linecode-ami-unipolar',
      name: 'Unipolar NRZ vs. Bipolar AMI Power Spectral Densities',
      latex: 'S_{\\text{Uni-NRZ}}(f) = \\frac{V^2}{4}\\delta(f) + \\frac{V^2 T_b}{4}\\text{sinc}^2(f T_b), \\qquad S_{\\text{AMI}}(f) = V^2 T_b\\,\\text{sinc}^2(f T_b)\\sin^2(\\pi f T_b)',
      variables: [
        { symbol: '\\delta(f)', meaning: 'Discrete DC spectral line caused by nonzero average voltage V/2' },
      ],
      assumptions: ['Equiprobable independent bits; 100%-duty rectangular pulse of width Tb'],
      physicalInterpretation:
        'Unipolar NRZ wastes half its power in a DC spike, whereas Bipolar AMI removes DC entirely while staying within first-null width Rb = 1/Tb.',
    },
  ],
  derivations: [
    {
      stepNumber: 1,
      title: 'Deriving the Polar NRZ PSD via Pulse Transform & Bit Autocorrelation',
      explanation:
        'For independent equiprobable Polar NRZ levels a_k ∈ {−V, +V}, E[a_k a_{k+m}] = V² δ_{m,0}. Multiply |P(f)|² = V² Tb² sinc²(f Tb) by 1/Tb.',
      latex: 'S_{\\text{Polar-NRZ}}(f) = \\frac{1}{T_b} |T_b\\,\\text{sinc}(f T_b)|^2 \\cdot V^2 = V^2 T_b\\,\\text{sinc}^2(f T_b)',
    },
    {
      stepNumber: 2,
      title: 'Deriving Bipolar AMI Spectral Null at DC from Alternation Correlation',
      explanation:
        'For equiprobable bits (p = 0.5) with alternating full-width ±V marks on 1s and 0 on 0s, R_a[0] = V²/2, adjacent marks always oppose so R_a[±1] = −V²/4, and even/odd intermediate 1s cancel for |m| ≥ 2 (R_a[m] = 0). Summing R_a[0] + 2 R_a[1] cos(2πfTb) produces sin²(π f Tb).',
      latex: 'S_{\\text{AMI}}(f) = \\frac{|P(f)|^2}{T_b}\\!\\left[\\frac{V^2}{2} - \\frac{V^2}{2}\\cos(2\\pi f T_b)\\right] = V^2 T_b\\,\\text{sinc}^2(f T_b)\\sin^2(\\pi f T_b)',
    },
  ],
  visualExplanationNote:
    'Active Simulation Links & Gap Note: Use `fourier-transform-pulse` below to adjust rectangular pulse width τ = Tb and inspect the exact |P(f)| ∝ τ |sinc(fτ)| spectrum and first null at 1/τ = Rb that governs Unipolar/Polar NRZ and RZ bandwidth! Note: MogedLab does not yet have a dedicated interactive bit-stream line-coding waveform & PSD generator for NRZ-L/I, RZ, Manchester, Differential Manchester, AMI, and Pseudoternary.',
  simulation: {
    id: 'sim-ch5-linecode-pulse',
    title: 'Single-Pulse Sinc Spectrum Explorer (Line-Code Bandwidth Foundation)',
    description:
      'Vary pulse duration τ (= bit period Tb) to verify the inverse time-bandwidth scaling that sets NRZ first-null bandwidth Rb = 1/Tb vs. RZ/Manchester 2Rb.',
    presetMode: 'fourier-transform-pulse',
    defaultParams: {
      waveform: 'pulse',
      frequencyHz: 40,
      amplitude: 1.0,
      modulationScheme: 'baseband',
      demodulationScheme: 'none',
      awgnEnabled: false,
    },
  },
  practicalApplications: [
    {
      system: '10BASE-T Ethernet (Manchester) & T1/E1 Telecom (AMI + B8ZS/HDB3)',
      role: 'Classic 10 Mbps Ethernet uses Manchester for transformer isolation and zero-config clock lock; T1 lines use AMI with B8ZS zero-substitution to guarantee zero DC inside 1.544 MHz.',
    },
    {
      system: 'USB / NRZI (NRZ-I with Bit Stuffing) & Gigabit Ethernet / PCIe (8b/10b, 64b/66b)',
      role: 'High-speed links pair Polar NRZ-I or NRZ with deterministic scramblers/line block codes to keep NRZ bandwidth compact while guaranteeing clock edges.',
    },
  ],
  workedExamples: [
    {
      id: 'ex-ch5-5a',
      title: 'Encoding Bitstream 10110010 Across Unipolar, Polar, Manchester, AMI & Pseudoternary',
      problemStatement:
        'Trace the exact voltage level sequence (per half-bit interval [Tb/2, Tb/2] with ±1 V levels, assuming initial previous state = −1 V for differential/bipolar schemes) for bit sequence b = 10110010 across: Unipolar NRZ, Polar NRZ-L, Polar NRZ-I (1 = invert), Manchester (IEEE: 1 = −→+, 0 = +→−), Differential Manchester (0 = invert at bit start, mid-bit always toggles), Bipolar AMI, and Pseudoternary.',
      given: ['Bitstream: 1 0 1 1 0 0 1 0', 'Nominal level ±1 V', 'Previous mark/level = −1 V'],
      steps: [
        {
          label: '1. Unipolar NRZ, Polar NRZ-L & Polar NRZ-I (full-bit levels per bit)',
          mathLatex: '\\text{Uni-NRZ}: [+1, 0, +1, +1, 0, 0, +1, 0], \\quad \\text{NRZ-L}: [+1, -1, +1, +1, -1, -1, +1, -1], \\quad \\text{NRZ-I}: [+1, +1, -1, +1, +1, +1, -1, -1]',
          explanation: 'Notice NRZ-I toggles only on 1s (from prior −1 → +1, holds +1 on 0, flips to −1 on 1, etc.).',
        },
        {
          label: '2. Manchester & Differential Manchester (half-bit pairs per bit)',
          mathLatex: '\\text{Manch}: (-+, +-, -+, -+, +-, +-, -+, +-), \\quad \\text{Diff-Manch}: (-+, -+, +-, -+, -+, -+, +-, +-)',
          explanation: 'Every single bit contains a mid-bit transition; Diff-Manchester flips at start on 0s and continues same level at start on 1s.',
        },
        {
          label: '3. Bipolar AMI & Pseudoternary (ternary ±1, 0 levels)',
          mathLatex: '\\text{AMI}: [+1, 0, -1, +1, 0, 0, -1, 0], \\qquad \\text{Pseudoternary}: [0, +1, 0, 0, -1, +1, 0, -1]',
          explanation: 'AMI alternates non-zero marks on 1s (net sum = 0 V); Pseudoternary alternates non-zero pulses on 0s (net sum = 0 V).',
        },
      ],
      finalAnswer:
        'Verified full 8-bit encodings: AMI/Manchester eliminate DC completely; Manchester/Diff-Manchester guarantee 8/8 bit clock edges; NRZ-I/Diff-Manchester are polarity-inversion immune.',
    },
    {
      id: 'ex-ch5-5b',
      title: 'Bandwidth & DC Comparison for a 10 Mbps Baseband Cable',
      problemStatement:
        'Compare required first-null baseband bandwidth and average DC power across Polar NRZ, Polar RZ (50% duty), Bipolar AMI, and Manchester when transmitting Rb = 10 Mbps over a transformer-coupled twisted pair.',
      given: ['Rb = 10 Mbps (Tb = 100 ns)', 'Transformer-coupled line (blocks DC f = 0)'],
      steps: [
        {
          label: '1. Compute first-null bandwidths',
          mathLatex: 'B_{\\text{NRZ}} = B_{\\text{AMI}} = R_b = 10\\text{ MHz}, \\qquad B_{\\text{RZ}} = B_{\\text{Manch}} = 2 R_b = 20\\text{ MHz}',
          explanation: 'Half-bit transitions double the main spectral lobe from 10 MHz to 20 MHz.',
        },
        {
          label: '2. Evaluate DC passing through the transformer & clock sync',
          mathLatex: 'S_{\\text{AMI}}(0) = S_{\\text{Manch}}(0) = 0\\;(\\text{No wander}), \\qquad \\text{Polar NRZ/RZ wander under unbalanced 1/0 runs}',
          explanation: 'Only AMI keeps both zero DC AND 10 MHz null width, though Manchester guarantees self-clocking without B8ZS scramblers.',
        },
      ],
      finalAnswer:
        'NRZ & AMI occupy 10 MHz vs. 20 MHz for RZ/Manchester; AMI and Manchester eliminate transformer DC wander.',
    },
  ],
  misconceptions: [
    {
      id: 'misc-ch5-5',
      myth: 'Line coding is a form of RF carrier modulation like AM or FM.',
      reality:
        'Line coding produces baseband voltage pulses centered around 0 Hz with no sinusoidal RF carrier cos(2πfc t). Even Manchester’s square-wave pulse transitions still sit at baseband [0, 2Rb], whereas ASK/FSK/PSK shift baseband symbols up to a high RF carrier fc.',
      engineeringConsequence:
        'Use line coding over direct copper/backplane/fiber baseband links, and reserve passband modulation (ASK/FSK/PSK/QAM) for wireless or FDM channels.',
    },
  ],
  exercises: [
    {
      id: 'exe-ch5-5a',
      prompt:
        'A Bipolar AMI receiver records incoming pulse levels: +1, 0, −1, +1, +1, 0, −1. Identify where a transmission error definitely occurred and explain why.',
      hint: 'Check whether consecutive non-zero pulses strictly alternate polarity.',
      solutionSummary:
        'The two consecutive +1 pulses at positions 4 and 5 violate AMI alternation (bipolar violation), proving at least one error occurred on pulse 4 or 5.',
      difficulty: 'foundational',
    },
    {
      id: 'exe-ch5-5b',
      prompt:
        'Explain why Polar NRZ requires half the voltage amplitude of Unipolar NRZ to achieve the same noise margin between 1 and 0—saving how many dB of transmit power?',
      hint: 'Compare distance d between {0, V} vs. {−V/2, +V/2} and average power V²/2 vs. (V/2)².',
      solutionSummary:
        'At equal Euclidean distance V between levels, Unipolar {0, V} uses average power ½(0 + V²) = V²/2, whereas Polar {−V/2, +V/2} uses V²/4—a 3.01 dB power saving.',
      difficulty: 'intermediate',
    },
  ],
  knowledgeCheck: [
    {
      id: 'kc-ch5-5a',
      chapterId: 'dc-ch5',
      topicId: 'ch5-topic-5',
      type: 'conceptual',
      prompt:
        'Which line coding scheme simultaneously eliminates DC (spectral null at 0 Hz), guarantees at least one clock transition in every bit period, and handles arbitrary runs of 0s and 1s without scramblers?',
      options: ['Unipolar NRZ', 'Polar NRZ-L', 'Bipolar AMI', 'Manchester'],
      correctIndex: 3,
      explanation: 'Manchester enforces a mid-bit high/low or low/high transition on every single bit, guaranteeing zero DC and continuous clock synchronization (at 2Rb bandwidth).',
      difficulty: 'foundational',
    },
    {
      id: 'kc-ch5-5b',
      chapterId: 'dc-ch5',
      topicId: 'ch5-topic-5',
      type: 'numerical',
      prompt:
        'A 2 Mbps bit stream is encoded using Bipolar AMI. What is its first-null baseband bandwidth, and where does its PSD sit at f = 0 Hz?',
      options: [
        '4 MHz null, nonzero DC impulse',
        '2 MHz null, exact zero (spectral null) at f = 0 Hz',
        '1 MHz null, peak at f = 0 Hz',
        '2 MHz null, peak at f = 0 Hz',
      ],
      correctIndex: 1,
      explanation: 'AMI shares NRZ’s Tb pulse width (first null at Rb = 2 MHz) while alternating mark polarity forces a spectral null sin²(0) = 0 at DC.',
      difficulty: 'intermediate',
    },
  ],
  summary: [
    'Line coding shapes abstract bits into baseband pulses around 0 Hz; distinct from passband RF modulation centered at fc.',
    'Unipolar wastes DC power and drifts; Polar NRZ saves 3 dB at Rb null bandwidth but loses clock on long runs; Manchester guarantees sync & zero DC in 2Rb.',
    'Bipolar AMI & Pseudoternary achieve zero DC inside Rb bandwidth with built-in bipolar-violation error detection.',
  ],
  references: [
    { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
    { title: 'Data and Computer Communications', authorOrSource: 'William Stallings' },
  ],
};
