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
    'Topic 1.1–1.2: Baseband/Passband Links & Continuous vs. Discrete-Time Signals (x[n] = x(nTs))',
    'Topic 1.3–1.4: Impulse/Pulse Train Fourier Series (eq-pulse-train-cn) & Rectangular-Sinc Duality (eq-rect-sinc)',
    'Topic 1.5: Ideal vs. Causal LTI Low-Pass Filters (ch1-topic-lti)',
  ],
  concepts: [
    {
      id: 'ch5-c1a',
      title: 'Analog vs. Digital & Continuous-Time vs. Discrete-Time',
      summary:
        'Extending Topic 1.2 (ch1-topic-1), time discretization produces a discrete-time signal x[n] = x(nTs) whose amplitudes may still be continuous (PAM); adding amplitude quantization yields a true digital signal.',
      whyItExists:
        'Separating time sampling from amplitude quantization isolates which distortion stems from sampling rate (aliasing) versus bit depth (quantization noise, Topic 5.2).',
      howItWorks:
        'An analog signal varies continuously over t ∈ ℝ and V ∈ ℝ. Periodic sampling captures snapshots every Ts = 1/fs seconds (discrete time, continuous amplitude). A quantizer and binary encoder (Topics 5.2–5.3) then map each sample into 2^n discrete codewords for regenerative transmission (Topic 1.1).',
      keyTakeaways: [
        'Discrete-time ≠ digital: sampled analog pulses (PAM) are discrete in time yet continuous in amplitude.',
        'Sampling links directly to Topic 1.2–1.3: multiplying x(t) by a periodic comb shifts spectra onto a uniform frequency grid.',
      ],
    },
    {
      id: 'ch5-c1b',
      title: 'Sampling Theorem, Spectral Replication & Aliasing',
      summary:
        'Multiplying a bandlimited signal x(t) (X(f) = 0 for |f| > W) by an impulse train shifts copies of X(f) to every multiple k fs; if fs ≥ 2W, copies stay disjoint so an ideal LPF recovers x(t) exactly.',
      whyItExists:
        'Fixes the minimum sampling speed required to avoid irreversible frequency fold-back (aliasing).',
      howItWorks:
        'Expanding the periodic impulse comb via Topic 1.3 Fourier series (eq-pulse-train-cn) gives frequency comb fs ∑ δ(f − k fs). Time multiplication convolves X(f) with that comb, placing replicas X(f − k fs) every fs Hz. When fs < 2W, adjacent replicas invade [−fs/2, +fs/2], folding high tones to f_alias = min_k |f0 − k fs|.',
      keyTakeaways: [
        'Nyquist frequency (max recoverable bandwidth at fixed fs): f_Nyq = fs / 2.',
        'Nyquist rate (minimum sampling rate for bandwidth W): f_s,min = 2W (strictly > 2W if X(f) has a line at W).',
        'Over-sampling (fs ≫ 2W) opens a transition guard band so causal analog anti-aliasing LPFs (Topic 1.5) roll off cleanly.',
      ],
    },
    {
      id: 'ch5-c1c',
      title: 'Ideal, Natural & Flat-Top Sampling plus Reconstruction',
      summary:
        'Real sample-and-hold circuits capture finite pulses rather than zero-width impulses: natural sampling gates x(t) directly, whereas flat-top sampling holds each sample across width τ, imposing a sinc(fτ) aperture roll-off (eq-rect-sinc).',
      whyItExists:
        'Zero-width Dirac impulses carry zero energy and cannot sit steady for an ADC conversion; flat-top holding keeps voltage constant during conversion.',
      howItWorks:
        'Convolving ideally sampled impulses with a hold pulse rect((t − τ/2)/τ) multiplies the replicated spectrum by P_τ(f) = τ sinc(fτ) e^{−jπfτ} (Topic 1.4 · eq-rect-sinc), creating gentle high-frequency droop corrected via an inverse-sinc equalizer if τ ~ Ts. Ideal sinc interpolation sums shifted sinc(t/Ts) kernels; real DACs use a Zero-Order Hold staircase plus analog smoothing LPF.',
      keyTakeaways: [
        'Ideal impulse sampling replicates flat copies scaled by fs = 1/Ts.',
        'Natural sampling scales replica k by pulse-train Fourier coefficient c_k (no baseband sinc droop on k = 0).',
        'Flat-top sampling applies sinc(fτ) aperture attenuation across all copies, negligible when τ ≪ Ts.',
      ],
    },
  ],
  theoryParagraphs: [
    'To bridge continuous-time waveforms from Topic 1.2 into digital bitstreams, consider a real message $x(t)$ strictly bandlimited to $W\\text{ Hz}$ ($X(f) = 0$ for $|f| > W$). Ideal impulse sampling multiplies $x(t)$ by the periodic Dirac comb $\\delta_{T_s}(t) = \\sum_{n=-\\infty}^{\\infty} \\delta(t - n T_s)$, producing $x_\\delta(t) = \\sum_{n=-\\infty}^{\\infty} x(nT_s)\\delta(t - nT_s)$. By Topic 1.3–1.4 Fourier duality (expanding $\\delta_{T_s}(t)$ into harmonics at $k f_s$ via `eq-pulse-train-cn`), time multiplication becomes frequency convolution with $f_s\\sum_k \\delta(f - k f_s)$, replicating $X(f)$ at every harmonic $k f_s$.',
    'Inspecting the replicated spectrum $X_\\delta(f) = f_s \\sum_{k=-\\infty}^{\\infty} X(f - k f_s)$ proves the Whittaker–Kotelnikov–Nyquist–Shannon sampling theorem: the baseband copy ($k = 0$, spanning $[-W, +W]$) remains disjoint from its nearest neighbor ($k = \\pm 1$, centered at $\\pm f_s$) if and only if $f_s - W \\ge W$, i.e., $f_s \\ge 2W$. Passing $x_\\delta(t)$ through an ideal reconstruction filter (Topic 1.5) of gain $T_s$ and cutoff $B_r \\in [W, f_s - W]$ extracts the $k=0$ copy identically, yielding the Whittaker–Shannon interpolation formula $x(t) = \\sum_{n=-\\infty}^{\\infty} x(nT_s)\\,\\text{sinc}(f_s t - n)$.',
    'If $f_s < 2W$, the $k=\\pm 1$ replicas invade $[-f_s/2, +f_s/2]$—an irreversible error called aliasing, because $f_{\\text{alias}} = \\min_k |f_0 - k f_s| \\le f_s/2$ becomes indistinguishable from a genuine low-frequency tone. Consequently, practical ADC front ends place a causal anti-aliasing LPF (Topic 1.5) before the sampler and routinely over-sample ($f_s \\approx 2.2W\\text{ to }10W$) so filter roll-off clears $f_s - W$ cleanly. Furthermore, sample-and-hold hardware produces flat-top pulses of width $\\tau$, multiplying the spectrum by $\\text{sinc}(f\\tau)$ aperture droop (from `eq-rect-sinc` in Topic 1.4), which stays tiny when $\\tau \\ll T_s$.',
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
  prerequisites: [
    'Topic 5.1: Periodic Sampling (ch5-topic-1)',
    'Topic 4.1–4.2: Random Variables, Moments (eq-rv-pdf-moments) & AWGN Channel Noise (ch4-topic-1)',
  ],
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
        'Applying the variance integral from Topic 4.1 (eq-rv-pdf-moments) across p(e) = 1/Δ on [−Δ/2, +Δ/2] gives N_q = Δ²/12. Dividing signal power S_m (e.g., Vp²/2 for a full-scale sine) by N_q = (2Vp/2^n)²/12 = Vp²/(3·4^n) yields SQNR = (3/2)·4^n, or 1.76 + 6.02n dB.',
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
    'Once Topic 5.1 samples are captured, each continuous voltage $m(k T_s)$ inside $[-V_p, +V_p]$ is mapped by a scalar quantizer $Q(\\cdot)$ into one of $L = 2^n$ discrete reconstruction levels separated by uniform step size $\\Delta = \\frac{2V_p}{L}$. Unlike external thermal AWGN studied in Topic 4.2, quantization error $e_q = Q(m) - m$ is deterministic distortion created inside the ADC—yet when $L$ is moderately large and $m(t)$ traverses many steps without saturating $|m| > V_p$, Bennett’s theorem models $e_q$ as zero-mean white noise uniformly distributed on $[-\\Delta/2, +\\Delta/2]$.',
    'Evaluating the uniform variance integral (Topic 4.1 · `eq-rv-pdf-moments`) on $[-\\Delta/2, +\\Delta/2]$ gives average quantization noise power $N_q = \\frac{1}{\\Delta}\\int_{-\\Delta/2}^{\\Delta/2} e^2\\,de = \\frac{\\Delta^2}{12}$. For a signal of average power $P_m = \\sigma_m^2$ and peak factor $K = V_p / \\sigma_m$ (so $\\Delta = 2 K \\sigma_m / 2^n$), the Signal-to-Quantization-Noise Ratio becomes $\\text{SQNR}_{\\text{dB}} = 6.02n + 4.77 - 20\\log_{10}(K)$. Specializing to a full-scale sinusoid ($K = \\sqrt{2}$, $20\\log_{10}\\sqrt{2} = 3.01\\text{ dB}$) yields the benchmark $\\text{SQNR}_{\\text{dB}} = 6.02n + 1.76\\text{ dB}$.',
    'When the input is speech rather than a full-scale tone, amplitude peaks sit $12\\text{–}15\\text{ dB}$ above RMS ($K \\approx 4\\text{–}6$) and quiet talkers drop $30\\text{–}40\\text{ dB}$ below full scale. Under uniform quantization, fixed $N_q = \\Delta^2/12$ drowns quiet whispers. Non-uniform companding solves this by spacing thresholds tightly near $0\\text{ V}$ and coarsely near $\\pm V_p$ via $\\mu$-law ($\\mu = 255$) or $A$-law ($A = 87.6$) compression—keeping error proportional to instantaneous signal magnitude.',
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
  prerequisites: [
    'Topic 5.1: Sampling Theorem & Anti-Aliasing Filtering (eq-nyquist-sampling)',
    'Topic 5.2: Quantization Levels, SQNR & Companding (eq-quant-step-power, eq-companding-laws)',
    'Topic 1.1: Digital Regenerative Repeaters (ch1-topic-0)',
  ],
  concepts: [
    {
      id: 'ch5-c3a',
      title: 'Binary Encoding, Parallel-to-Serial Framing & Regenerative Repeaters',
      summary:
        'PCM completes digitization by encoding each quantized level from Topic 5.2 into an n-bit serial word for transmission, letting intermediate repeaters slice noisy pulses back into clean binary symbols.',
      whyItExists:
        'Unlike analog repeaters that amplify prior-hop noise alongside signal, digital regenerative repeaters reset channel noise to zero at every hop whenever bit error rate stays low.',
      howItWorks:
        'Building on Topic 5.1 (anti-aliasing + sampler at fs) and Topic 5.2 (companded or uniform 2^n quantizer), PCM assigns an n-bit codeword (natural, offset, or signed binary) and serializes bits onto the line (via Topic 5.5 line coding). Each receiver/repeater recovers bit timing, slices 1/0 pulses, reconstructs fresh pulses, and finally runs a DAC + expander + smoothing LPF.',
      keyTakeaways: [
        'PCM Tx adds binary encoding & parallel-to-serial framing onto Topic 5.1–5.2 sampling and quantization.',
        'Regenerative repeaters prevent cumulative hop-by-hop noise buildup over long cables.',
        'When channel BER < 10⁻⁶, total PCM fidelity is governed cleanly by ADC SQNR (Topic 5.2) rather than link length.',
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
        'Under Nyquist’s baseband pulse-rate limit (developed further in Chapter 6), the minimum baseband bandwidth carrying Rb binary pulses/s is Rb/2 Hz using ideal sinc pulses, or Rb Hz for first-null rectangular NRZ pulses (Topic 5.5). Time-Division Multiplexing M channels (e.g., 24-channel T1 at 1.544 Mbps or 30-channel E1 at 2.048 Mbps) scales Rb by M plus framing bits.',
      keyTakeaways: [
        'PCM bit rate: Rb = n · fs = n · (2W · over-sampling factor) bps.',
        'Minimum baseband Nyquist bandwidth: B_PCM,min = Rb / 2 = ½ n fs Hz (NRZ null bandwidth = Rb Hz).',
        'PCM trades linear bandwidth expansion (n×) for exponential SQNR growth (+6.02 dB/bit) and repeater regeneration.',
      ],
    },
  ],
  theoryParagraphs: [
    'Pulse Code Modulation unites sampling (Topic 5.1 · `eq-nyquist-sampling`) and quantization/companding (Topic 5.2 · `eq-quant-step-power`, `eq-companding-laws`) with binary codeword serialization to turn an analog message $m(t)$ of bandwidth $W$ into a serial bit stream. Briefly, the front end bandlimits $m(t)$ to $W$, samples at $f_s > 2W$, and rounds each voltage to one of $2^n$ levels; the PCM encoder then converts each quantized index into an $n$-bit binary word transmitted sequentially at aggregate bit rate $R_b = n f_s\\text{ bps}$.',
    'At the receiver (or intermediate regenerative repeater), a bit slicer samples each incoming pulse at symbol center, decides $0$ vs. $1$, and drives a Digital-to-Analog Converter (DAC), inverse expander (if companded), and smoothing LPF of cutoff $W$. Because each sample interval $T_s$ must now carry $n$ binary pulses of duration $T_b = T_s / n$, minimum distortionless baseband bandwidth expands from $W$ to $B_{\\text{PCM,min}} = \\frac{R_b}{2} = \\frac{n f_s}{2} \\ge n W$ (or $M_L$-ary pulses reduce symbol rate to $R_b / \\log_2 M_L$).',
    'Dynamic range $\\text{DR}_{\\text{dB}} = 20\\log_{10}(V_{\\max}/\\Delta) \\approx 6.02n\\text{ dB}$ measures the span from peak amplitude down to one LSB step. Crucially, channel bit errors ($P_b > 0$) strike differently from quantization noise: flipping a Most Significant Bit (MSB) creates an error spike of size $V_p$—driving output SNR sharply downward once $P_b > 10^{-5}$, which motivates the baseband line codes and passband modulation schemes in Topics 5.5–5.10 and the link budgets of Topic 4.6.',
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
    'Active Simulation Links & Gap Note: Open the Real-Media Lab (`Audio Pipeline` → `runDigitalAudioTransmission` in `mediaAudioDsp.ts`) to upload real speech or music and step sequentially through Stage 0 (Source sampled at fs = 8 kHz) → Stage 1 (n-bit uniform mid-rise PCM quantizer & kbps bit rate) → Stage 2 (BPSK/QPSK/16-QAM AWGN channel & BER) → Stage 3 (DAC & LPF reconstruction)! Notice in `eq-pcm-dynamic-range` how lowering SNR to inject channel bit errors degrades decoded audio Output SNR even with 8-bit PCM. Note: MogedLab does not yet provide a standalone bit-by-bit PCM codeword visualizer in the General Lab; the panel below lets you test baseband-to-passband SNR sensitivity (`awgn-snr`).',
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
  prerequisites: [
    'Topic 5.2–5.3: Quantization Noise & PCM Bit Rate (eq-quant-step-power, eq-pcm-rate-bw)',
    'Topic 4.1: WSS Autocorrelation R_X(τ) (eq-wss-autocorr)',
  ],
  concepts: [
    {
      id: 'ch5-c4a',
      title: 'Differential PCM (DPCM): Predictive Coding & Error Quantization',
      summary:
        'DPCM predicts the next sample m̂[n] from past reconstructed samples, quantizes only the prediction residual e[n] = m[n] − m̂[n] with fewer bits than PCM, and runs an identical local predictor inside both Tx and Rx loops so errors never accumulate.',
      whyItExists:
        'Adjacent voice and sensor samples exhibit strong statistical correlation (Topic 4.1 · eq-wss-autocorr), so residual variance σ_e² is typically 4×–16× smaller than raw sample variance σ_m²—saving 1–3 bits/sample vs. Topic 5.3 PCM at equal SQNR.',
      howItWorks:
        'Crucially, the transmitter feeds the QUANTIZED sum m_q[n] = m̂[n] + e_q[n] (never raw m[n]) into its predictor. That keeps Tx and Rx predictors synchronized identically so total reconstructed error equals only the single-step rounding error q[n].',
      keyTakeaways: [
        'Prediction error e[n] = m[n] − m̂[n] has smaller peak swing and smaller variance σ_e² ≪ σ_m².',
        'Putting the quantizer inside the prediction feedback loop prevents quantization error drift.',
        'At equal n bits/sample, DPCM achieves +6 to +12 dB higher SQNR than memoryless PCM (or cuts bit rate 25–40%).',
      ],
    },
    {
      id: 'ch5-c4b',
      title: 'Delta Modulation (DM): 1-Bit Staircase, Slope Overload & Granular Noise',
      summary:
        'Delta Modulation reduces DPCM to 1 bit/sample using high over-sampling (fs ≫ 2W) and a unit-delay integrator: each transmitted bit simply commands the staircase reconstruction to step +δ or −δ.',
      whyItExists:
        'Replaces multi-bit ADCs/DACs (Topic 5.2–5.3) with one comparator, one flip-flop, and a simple integrator for ultra-low-cost voice links.',
      howItWorks:
        'If m(t) exceeds staircase m̂(t), DM emits bit 1 and steps +δ; otherwise it emits 0 and steps −δ. If m(t) rises faster than slew rate δ fs, the staircase lags behind (slope overload). Conversely, across flat plateaus the staircase hunts ±δ around the steady voltage (granular noise). Adaptive DM (ADM/CVSD) scales δ dynamically between steep ramps and quiet segments.',
      keyTakeaways: [
        'Slope overload occurs whenever |dm(t)/dt|_max > δ · fs.',
        'Raising δ clears slope overload but worsens granular noise (∝ δ²); raising fs fixes both while raising bit rate Rb = fs.',
        'Adaptive DM (ADM) grows δ on repeated `111`/`000` runs and shrinks δ on alternating `1010` idle runs.',
      ],
    },
  ],
  theoryParagraphs: [
    'Unlike Topic 5.3 memoryless PCM—which quantizes every sample independently at rate $R_b = n f_s$—Differential PCM exploits temporal correlation $R_m(\\tau)$ (Topic 4.1 · `eq-wss-autocorr`) between adjacent samples ($\\rho_1 = R_m(T_s)/R_m(0) \\to 0.8\\text{–}0.95$). An $N$-tap linear predictor forms $\\hat{m}[n] = \\sum_{k=1}^{N} a_k m_q[n-k]$ from previously decoded values. The residual $e[n] = m[n] - \\hat{m}[n]$ has reduced variance $\\sigma_e^2$: an optimal 1-tap predictor $a_1 = \\rho_1$ delivers prediction gain $G_p = \\sigma_m^2 / \\sigma_e^2 = (1 - \\rho_1^2)^{-1}$, boosting total SQNR to $G_p \\cdot \\text{SQNR}_{e}$ and saving $\\approx \\frac{1}{2}\\log_2 G_p$ bits per sample.',
    'Delta Modulation pushes predictive coding to its 1-bit hardware limit ($n_e = 1\\text{ bit/sample}$) paired with heavy over-sampling ($f_s \\gg 2W$). Using $m_q[n] = m_q[n-1] + \\delta\\,\\text{sgn}(m[n] - m_q[n-1])$, the transmitter reduces to a 1-bit comparator and the receiver to a simple accumulator plus smoothing LPF (Topic 1.5). Because the staircase changes by at most $\\pm\\delta$ every $T_s = 1/f_s$ seconds, its maximum tracking slew rate is $\\delta f_s\\text{ V/s}$.',
    'Consequently, DM balances two opposing distortions: slope overload ($\\max|dm/dt| > \\delta f_s$) causes lagging amplitude clipping on fast edges, whereas oversized $\\delta$ raises granular hunting noise inside $[0, W]$. Linear DM SQNR scales cubically with over-sampling ($+9\\text{ dB}$ per doubling of $f_s$, vs. PCM’s exponential $+6.02\\text{ dB}$ per added bit), while Adaptive DM resolves the fixed-step trade-off dynamically across wide speech swings.',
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
  prerequisites: [
    'Topic 1.4: Rectangular Pulse Sinc Transform (eq-rect-sinc)',
    'Topic 4.1: Wiener–Khinchin PSD Theorem (eq-wiener-khinchin)',
    'Topic 5.3: PCM Serial Bitstreams & Bandwidth Expansion (eq-pcm-rate-bw)',
  ],
  concepts: [
    {
      id: 'ch5-c5a',
      title: 'Line-Coding Categories vs. Analog Pulse & Passband Carrier Modulation',
      summary:
        'Line coding maps binary 1/0 digits into shaped baseband voltage pulses around 0 Hz (Unipolar, Polar, Bipolar/Ternary, Biphase/Differential)—distinct from unquantized analog pulse modulation (PAM/PWM/PPM) and RF carrier keying (Topics 5.6–5.9).',
      whyItExists:
        'Establishing signaling polarities and baseband-vs.-passband boundaries once prevents conflating Ethernet/T1 baseband spectra at DC with RF passband spectra centered at fc (Topic 1.1).',
      howItWorks:
        'Unipolar codes use {0, +V} (retaining DC); Polar codes use {±V} (eliminating average DC for balanced bits and saving 3 dB power); Bipolar/Ternary codes use {−V, 0, +V} to cancel DC deterministically; Biphase/Differential codes guarantee transitions or polarity-inversion immunity for clock recovery.',
      keyTakeaways: [
        'Baseband line coding occupies [0, ~Rb or 2Rb] around 0 Hz; passband modulation shifts symbols to ±fc.',
        'Core evaluation axes: spectral bandwidth, DC wander rejection, bit-transition density for clock recovery, and error sensitivity.',
      ],
    },
    {
      id: 'ch5-c5b',
      title: 'Two-Level Formats: NRZ-L, NRZ-I, Polar RZ, Manchester & Differential Manchester',
      summary:
        'Full-bit NRZ formats hold pulses across Tb for compact Rb Hz null bandwidth, whereas half-bit RZ and Manchester schemes inject intra-bit transitions that double null bandwidth to 2Rb Hz to guarantee clock sync.',
      whyItExists:
        'Transformer-coupled copper links block DC (causing baseline wander on unbalanced runs) while phase-locked clock extractors lose sync across long strings of identical bits.',
      howItWorks:
        '• Unipolar NRZ: 1 → +V, 0 → 0 V (DC spike + baseline wander). • Polar NRZ-L: 1 → +V, 0 → −V (zero average DC, loses clock on long runs). • Polar NRZ-I: 1 toggles polarity, 0 holds (polarity-inversion immune). • Polar RZ: ±V for Tb/2 then 0 V (transition every bit, 2Rb width). • Manchester (IEEE 802.3): 0 → High-to-Low, 1 → Low-to-High at Tb/2 (self-clocking, exact 0 DC). • Differential Manchester: always toggles mid-bit for clock; start-of-bit edge encodes 0 while no start edge encodes 1 (polarity-inversion immune).',
      keyTakeaways: [
        'Manchester and Differential Manchester guarantee ≥ 1 transition per bit and exact 0 DC for any data pattern.',
        'NRZ achieves half the bandwidth of Manchester/RZ (Rb vs. 2Rb) when paired with scramblers or block codes (e.g., 8b/10b).',
        'Differential rules (NRZ-I, Diff. Manchester) resist swapped wire pairs, though one channel bit flip can affect two decoded bits.',
      ],
    },
    {
      id: 'ch5-c5c',
      title: 'Bipolar AMI, Pseudoternary & Baseband Power Spectral Density',
      summary:
        'Bipolar AMI maps 0 → 0 V and alternates 1s between +V and −V—eliminating DC inside the tight Rb Hz NRZ null bandwidth while enabling bipolar-violation error detection; Pseudoternary inverts the rule (1 → 0 V, 0 alternates ±V).',
      whyItExists:
        'Telecom trunks (T1/E1) require transformer isolation (zero DC) without paying Manchester’s 2× bandwidth penalty.',
      howItWorks:
        'Combining Topic 1.4 pulse spectrum |P(f)|² (eq-rect-sinc) with Topic 4.1 Wiener–Khinchin symbol autocorrelation (eq-wiener-khinchin) governs every line-code PSD. Full-width Tb pulses give sinc²(fTb) (null at Rb), while AMI’s alternating mark polarity multiplies by 2 sin²(πfTb) to force a clean spectral zero at f = 0 Hz. Long runs of 0s in AMI are broken via B8ZS/HDB3 zero-substitution.',
      keyTakeaways: [
        'AMI achieves zero DC AND compact first-null bandwidth Rb Hz, plus built-in single-error violation checks.',
        'Pseudoternary maps 1 → 0 V and alternates 0 → ±V (used in ISDN basic rate).',
        'Polar NRZ peaks at 0 Hz (sinc²(fTb)); Manchester & AMI place exact nulls at 0 Hz (peaking near ~0.75 Rb and 0.5 Rb).',
      ],
    },
  ],
  theoryParagraphs: [
    'Consider an uncorrelated equiprobable bit stream at bit rate $R_b = 1/T_b$ (from Topic 5.3 PCM). Expressing any baseband pulse train as $s(t) = \\sum_{k=-\\infty}^{\\infty} a_k p(t - k T_b)$ connects Topic 1.4 rectangular pulse transforms (`eq-rect-sinc`) directly to Topic 4.1 stochastic PSD (`eq-wiener-khinchin`): $S_s(f) = \\frac{1}{T_b}|P(f)|^2 \\sum_{m=-\\infty}^{\\infty} R_a[m] e^{-j 2\\pi f m T_b}$, where $R_a[m] = \\mathbb{E}[a_k a_{k+m}]$ is the discrete symbol autocorrelation.',
    'For Polar NRZ ($a_k = \\pm V$ independent, $R_a[0]=V^2$, $R_a[m\\neq 0]=0$) with pulse $p(t) = \\text{rect}(t/T_b)$, the continuous PSD is $S_{\\text{NRZ}}(f) = V^2 T_b\\,\\text{sinc}^2(f T_b)$—peaking sharply at DC ($f = 0$) with first spectral null at $f = R_b\\text{ Hz}$. Unipolar NRZ ($a_k \\in \\{0, V\\}$) has nonzero mean $V/2$, creating a discrete DC impulse $\\frac{V^2}{4}\\delta(f)$ plus $\\frac{V^2 T_b}{4}\\text{sinc}^2(f T_b)$—inducing baseline wander across AC-coupled transformers.',
    'Manchester replaces the flat pulse with a split bi-phase pulse ($+V$ on $[0, T_b/2]$, $-V$ on $[T_b/2, T_b]$), turning $|P(f)|^2$ into $T_b^2\\,\\text{sinc}^2(f T_b/2)\\sin^2(\\pi f T_b/2)$: zero at $f = 0\\text{ Hz}$, peak energy near $0.75 R_b$, first null at $2 R_b\\text{ Hz}$, and a guaranteed mid-bit edge for clock extraction. Bipolar AMI retains full-width $T_b$ pulses yet enforces negative lag-1 correlation $R_a[\\pm 1] = -V^2/4$ via alternating marks, yielding $S_{\\text{AMI}}(f) = V^2 T_b\\,\\text{sinc}^2(f T_b)\\sin^2(\\pi f T_b)$—achieving zero DC inside the compact $R_b\\text{ Hz}$ NRZ null width (requiring 3 voltage levels and B8ZS/HDB3 substitution for long 0-runs).',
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
