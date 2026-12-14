import type { TopicModule } from '../../types/curriculum';

export const topic1CommunicationFundamentals: TopicModule = {
  id: 'ch1-topic-0',
  slug: 'communication-system-fundamentals',
  chapterId: 'dc-ch1',
  order: 1,
  title: 'Communication System Fundamentals',
  status: 'published',
  version: '1.0.0',
  estimatedMinutes: 25,
  introduction:
    'Communication engineering is the science and technology of transferring information reliably from a source to a destination across a physical medium—despite attenuation, bandwidth scarcity, interference, and thermal noise. Before writing Fourier integrals or modulation equations, every engineer maps the end-to-end signal chain from physical message generation through channel propagation and receiver recovery.',
  objectives: [
    {
      id: 'ch1-t0-obj1',
      code: 'LO-1.0a',
      statement:
        'Trace the complete communication system block diagram and specify the physical role of the information source, transducers, transmitter, channel, receiver, and destination.',
      bloomLevel: 'understand',
    },
    {
      id: 'ch1-t0-obj2',
      code: 'LO-1.0b',
      statement:
        'Contrast analog vs. digital communication and baseband vs. passband transmission, explaining why frequency translation (modulation) is physically required.',
      bloomLevel: 'analyze',
    },
    {
      id: 'ch1-t0-obj3',
      code: 'LO-1.0c',
      statement:
        'Relate transmission media properties, channel bandwidth B, received signal power S_R, and noise power N = N0 B to link quality and capacity limits.',
      bloomLevel: 'apply',
    },
  ],
  prerequisites: ['Basic circuit voltages and sinusoidal waveforms', 'Logarithms and decibel ratios'],
  concepts: [
    {
      id: 'ch1-c0a',
      title: 'General Communication System Block Diagram',
      summary:
        'Every practical link follows seven canonical blocks: Information Source → Input Transducer → Transmitter → Channel → Receiver → Output Transducer → Destination.',
      whyItExists:
        'Separating message generation, RF/optical conditioning, propagation physics, and recovery lets engineers design and budget each stage independently.',
      howItWorks:
        '1) Information Source produces the physical message (voice, video, sensor data, bits). 2) Input Transducer converts physical energy into an electrical baseband signal m(t) (e.g., microphone, camera sensor). 3) Transmitter amplifies, filters, and modulates m(t) onto a channel-compatible carrier s(t). 4) Channel carries s(t) across copper, fiber, or air while adding attenuation, dispersion, and noise. 5) Receiver amplifies the weak input r(t), selects the target band, and demodulates an estimate m̂(t). 6) Output Transducer turns m̂(t) back into acoustic, visual, or digital form for the Destination.',
      keyTakeaways: [
        'Transducers bridge non-electrical physics (sound pressure, light intensity) and electrical voltages/currents.',
        'The transmitter adapts the message to the channel (modulation, impedance matching, power amplification); the receiver inverts those operations in the presence of noise.',
        'Modulation moves baseband spectra around ±fc so antennas stay compact and multiple users share spectrum via Frequency-Division Multiplexing (FDM).',
      ],
    },
    {
      id: 'ch1-c0b',
      title: 'Analog vs. Digital & Baseband vs. Passband Transmission',
      summary:
        'Analog systems map continuous messages continuously onto carrier amplitude, frequency, or phase; digital systems map discrete symbols from a finite alphabet. Baseband links transmit near 0 Hz, whereas passband links translate spectra to high carrier frequencies ±fc.',
      whyItExists:
        'Guided short-haul links (Ethernet, PCB traces, baseband audio) can transmit near DC, whereas wireless, broadcast, and optical FDM links require passband modulation.',
      howItWorks:
        'In baseband transmission, signal energy occupies [0, W] Hz directly on a wire or fiber. In passband transmission, modulation shifts the spectrum to fc ± B/2 so electromagnetic radiation becomes efficient (quarter-wave antenna L = λ/4 = c/(4fc)) and separate channels do not collide.',
      keyTakeaways: [
        'Digital links gain noise immunity through regenerative repeaters and error-control coding, at the cost of ADC quantization and synchronization complexity.',
        'Modulation is the transmitter-side process of encoding m(t) onto a carrier; demodulation is the receiver-side recovery of m̂(t).',
        'Two fundamental finite resources govern every communication system: transmitted signal power and channel bandwidth B.',
      ],
    },
    {
      id: 'ch1-c0c',
      title: 'Transmission Media, Channel Impairments & Fundamental Limits',
      summary:
        'Physical channels—guided (twisted pair, coaxial cable, optical fiber) or unguided (free-space RF, microwave, satellite)—inevitably attenuate, distort, and add noise to every transmitted signal.',
      whyItExists:
        'An ideal wire exists only on paper; real system design is dominated by overcoming path loss, dispersive multipath/frequency roll-off, adjacent-channel interference, and thermal AWGN.',
      howItWorks:
        'Thermal agitation at temperature T generates white noise PSD N0 = kB T across bandwidth B, setting a noise floor Pn = N0 B. Maintaining intelligible recovery requires sufficient received Signal-to-Noise Ratio SNR = S_R / (N0 B), bounded asymptotically by Shannon’s channel capacity C = B log2(1 + SNR).',
      keyTakeaways: [
        'Optical fiber offers huge bandwidth (THz) and low loss (~0.2 dB/km at 1550 nm); wireless RF offers mobility but suffers severe path loss and shared-spectrum interference.',
        'Attenuation shrinks signal amplitude without reducing receiver-generated thermal noise.',
        'Doubling channel bandwidth admits twice as much noise power (+3 dB) unless modulation trades bandwidth for processing gain (as in wideband FM).',
      ],
    },
  ],
  theoryParagraphs: [
    'A communication system transfers information from a source to a user across space or time. At the origin, an information source generates a message—either an analog waveform continuous in time and amplitude (such as speech or temperature) or a digital sequence from a finite symbol alphabet. An input transducer (microphone, photodiode, accelerometer) converts that physical phenomenon into an electrical baseband message $m(t)$. Because raw $m(t)$ rarely propagates efficiently over long distances, the transmitter shapes, filters, amplifies, and typically modulates $m(t)$ into a passband waveform $s(t)$ matched to the transmission medium.',
    'Along the physical channel—whether twisted-pair copper, coaxial waveguide, silica optical fiber, or free-space radio propagation—the transmitted waveform undergoes amplitude attenuation $a < 1$, linear frequency or multipath phase distortion, external interference, and unavoidable thermal Additive White Gaussian Noise $n(t)$, delivering $r(t) = a\\,s(t) + n(t) + i(t)$ at the receiver antenna or port. The receiver must perform three delicate operations on this severely weakened signal: amplify it with minimal added internal noise, isolate the desired frequency channel via selective filtering, and demodulate the signal to reconstruct $\\hat{m}(t)$ before the output transducer (loudspeaker, display, DAC) delivers it to the destination.',
    'Two physical constraints rule every communication design: available channel bandwidth $B$ (measured in Hz) and average received signal power $S_R$ (measured in Watts) relative to noise power $N = N_0 B$. Baseband transmission sends energy directly near $0\\text{ Hz}$ over dedicated guided media, whereas passband transmission translates $m(t)$ around a high carrier frequency $f_c \\gg W$ so practical antennas ($L = \\lambda/4$) can radiate efficiently and dozens of independent stations can share the electromagnetic spectrum side by side without overlapping.',
  ],
  equations: [
    {
      id: 'eq-link-snr',
      name: 'Channel Signal-to-Noise Ratio (SNR)',
      latex: '\\text{SNR} = \\frac{S_R}{N} = \\frac{a^2 P_t}{N_0 B} = \\frac{a^2 P_t}{k_B T B}',
      variables: [
        { symbol: 'S_R', meaning: 'Received signal power after channel attenuation', unit: 'W' },
        { symbol: 'P_t', meaning: 'Transmitted signal power', unit: 'W' },
        { symbol: 'a', meaning: 'Channel linear amplitude attenuation factor', unit: 'dimensionless' },
        { symbol: 'N_0', meaning: 'Single-sided thermal noise power spectral density', unit: 'W/Hz' },
        { symbol: 'B', meaning: 'Receiver channel passband bandwidth', unit: 'Hz' },
        { symbol: 'k_B', meaning: 'Boltzmann constant (1.38 × 10⁻²³)', unit: 'J/K' },
        { symbol: 'T', meaning: 'Effective system noise temperature', unit: 'K' },
      ],
      assumptions: ['Additive white thermal noise flat across passband B', 'Linear distortion-free attenuation factor a'],
      physicalInterpretation:
        'Measures how far received signal power stands above the receiver thermal noise floor inside bandwidth B.',
    },
    {
      id: 'eq-quarter-wave-antenna',
      name: 'Quarter-Wave Dipole / Monopole Antenna Length',
      latex: 'L_{\\lambda/4} = \\frac{\\lambda}{4} = \\frac{c}{4 f_c}',
      variables: [
        { symbol: 'L_{\\lambda/4}', meaning: 'Practical resonant quarter-wavelength antenna height', unit: 'm' },
        { symbol: 'c', meaning: 'Speed of light in free space (3.0 × 10⁸)', unit: 'm/s' },
        { symbol: 'f_c', meaning: 'Carrier radiation frequency', unit: 'Hz' },
      ],
      assumptions: ['Free-space electromagnetic wave propagation'],
      physicalInterpretation:
        'Explains why voice baseband (3 kHz → 25 km antenna) cannot radiate wirelessly without upconversion to RF carriers (100 MHz → 0.75 m antenna).',
    },
    {
      id: 'eq-shannon-hartley-preview',
      name: 'Shannon–Hartley Fundamental Capacity Bound',
      latex: 'C = B \\log_2\\!\\left(1 + \\frac{S_R}{N_0 B}\\right)',
      variables: [
        { symbol: 'C', meaning: 'Maximum error-free information rate over AWGN channel', unit: 'bits/s' },
        { symbol: 'B', meaning: 'Available channel bandwidth', unit: 'Hz' },
      ],
      assumptions: ['Band-limited AWGN channel with average signal power constraint S_R'],
      physicalInterpretation:
        'Demonstrates the fundamental engineering trade-off between signal power S_R and channel bandwidth B.',
    },
  ],
  derivations: [
    {
      stepNumber: 1,
      title: 'Why Baseband Wireless Transmission Is Physically Impractical (Antenna Scaling)',
      explanation:
        'Efficient electromagnetic radiation requires antenna dimensions comparable to at least one-quarter wavelength λ/4 = c/(4f). Evaluate L at baseband speech f = 3 kHz versus VHF FM broadcast fc = 100 MHz.',
      latex: 'L_{\\text{baseband}}(3\\text{ kHz}) = \\frac{3 \\times 10^8}{4(3\\times 10^3)} = 25{,}000\\text{ m} = 25\\text{ km}, \\qquad L_{\\text{RF}}(100\\text{ MHz}) = \\frac{3 \\times 10^8}{4(10^8)} = 0.75\\text{ m}',
    },
    {
      stepNumber: 2,
      title: 'Decibel Power Budget Across Transmitter, Channel & Receiver',
      explanation:
        'Convert the multiplicative attenuation model S_R = P_t / L_ch and thermal floor N = k_B T B into additive decibel arithmetic (in dBm, where P_dBm = 10 log10(P_W / 1 mW)).',
      latex: '\\text{SNR}_{\\text{dB}} = P_{t,\\text{dBm}} - L_{\\text{ch,dB}} - \\big(-174\\text{ dBm/Hz} + 10\\log_{10}B\\big)',
    },
  ],
  visualExplanationNote: '',
  practicalApplications: [
    {
      system: 'FM / AM Broadcast Radio & Cellular Wireless',
      role: 'Translates voice and audio baseband signals [20 Hz – 15 kHz] onto MHz/GHz carriers so compact handheld antennas radiate cleanly and hundreds of channels coexist via FDM.',
    },
    {
      system: 'Subsea & Metro Optical Fiber Backbones',
      role: 'Uses laser intensity/coherent modulation at ~193 THz (1550 nm) inside ultra-low-loss silica fiber to achieve multi-terabit/s capacity across oceans.',
    },
  ],
  misconceptions: [
    {
      id: 'misc-ch1-0',
      myth: 'Modulation creates new information or increases the intrinsic energy of the baseband message.',
      reality: 'Modulation merely translates or reshapes the baseband information onto a high-frequency carrier so the channel and antennas can carry it efficiently; the transmitter power amplifier supplies RF energy.',
      engineeringConsequence: 'Designing a link always starts with the baseband message bandwidth W and required SNR, not carrier frequency alone.',
    },
  ],
  summary: [
    'Communication links follow Source → Input Transducer → Transmitter → Channel → Receiver → Output Transducer → Destination.',
    'Baseband signals reside near 0 Hz; passband modulation shifts spectra to ±fc for compact antennas and multi-user FDM sharing.',
    'Channel attenuation reduces S_R without lowering thermal receiver noise N = kB T B, making SNR and bandwidth B the core design currencies.',
  ],
  references: [
    { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
    { title: 'Modern Digital and Analog Communication Systems (5th Ed.)', authorOrSource: 'B. P. Lathi & Zhi Ding' },
  ],
};

export const topic1LtiSystemsAndFilters: TopicModule = {
  id: 'ch1-topic-lti',
  slug: 'lti-systems-convolution-and-filters',
  chapterId: 'dc-ch1',
  order: 5,
  title: 'LTI Systems, Convolution & Communication Filters',
  status: 'published',
  version: '1.0.0',
  estimatedMinutes: 30,
  introduction:
    'Transmitter pulse shapers, transmission lines, multipath radio channels, and receiver IF filters are all modeled as Linear Time-Invariant (LTI) systems. Every LTI system is completely specified in time by its impulse response h(t) via convolution, and equivalently in frequency by its transfer function H(f), which directly multiplies the input spectrum X(f).',
  objectives: [
    {
      id: 'ch1-tlti-obj1',
      code: 'LO-1.4a',
      statement:
        'Test continuous-time and discrete-time systems for linearity, time-invariance, causality, and BIBO stability.',
      bloomLevel: 'analyze',
    },
    {
      id: 'ch1-tlti-obj2',
      code: 'LO-1.4b',
      statement:
        'Compute system output using the convolution integral y(t) = x(t) * h(t) and transform it to multiplication Y(f) = H(f) X(f) via the frequency response.',
      bloomLevel: 'apply',
    },
    {
      id: 'ch1-tlti-obj3',
      code: 'LO-1.4c',
      statement:
        'Contrast ideal vs. practical filters (LPF, HPF, BPF, BSF), explain distortionless transmission conditions, and apply −3 dB cutoff and noise-equivalent bandwidth in receiver stages.',
      bloomLevel: 'evaluate',
    },
  ],
  prerequisites: ['Topic 1.4 Fourier Transforms', 'Linear differential equations & integration'],
  concepts: [
    {
      id: 'ch1-clti-a',
      title: 'System Properties & Impulse Response h(t)',
      summary:
        'A system satisfying superposition (linearity) and shift symmetry (time-invariance) is completely characterized by its response h(t) to a Dirac delta δ(t). Causality requires h(t) = 0 for t < 0, and BIBO stability requires h(t) to be absolutely integrable.',
      whyItExists:
        'Instead of solving differential equations separately for every arbitrary message waveform, engineers measure or specify h(t) once and predict the output for any input.',
      howItWorks:
        'Any input x(t) = ∫ x(τ) δ(t − τ) dτ decomposes into weighted, shifted impulses. By linearity and time-invariance, the output sums those identically weighted, shifted impulse responses: y(t) = ∫ x(τ) h(t − τ) dτ.',
      keyTakeaways: [
        'Linearity: T{a x1(t) + b x2(t)} = a T{x1(t)} + b T{x2(t)}; Time-invariance: T{x(t − t0)} = y(t − t0).',
        'Causal LTI system: h(t) = 0 for all t < 0 (output cannot anticipate future inputs).',
        'BIBO stable LTI system: ∫ |h(t)| dt < ∞ (every bounded input yields a bounded output).',
      ],
    },
    {
      id: 'ch1-clti-b',
      title: 'Frequency Response H(f) & Distortionless Transmission',
      summary:
        'Because complex exponentials e^{j2πft} are eigenfunctions of LTI systems, time-domain convolution becomes frequency-domain multiplication Y(f) = H(f) X(f). Distortionless transmission requires flat gain |H(f)| = K and linear phase ∠H(f) = −2π f t_d across the signal band.',
      whyItExists:
        'Understanding H(f) reveals how communication channels attenuate high frequencies or delay frequency components unevenly (group-delay dispersion).',
      howItWorks:
        'A system gain H(f) = |H(f)| e^{jθ(f)} scales each frequency magnitude by |H(f)| and shifts its phase by θ(f). Group delay τ_g(f) = −(1/2π) dθ/df measures the arrival delay of narrowband wavepackets around frequency f; constant τ_g(f) = t_d preserves pulse shapes without dispersion.',
      keyTakeaways: [
        'Convolution in time maps to multiplication in frequency: y(t) = x(t) * h(t) ⟺ Y(f) = H(f) X(f).',
        'Output energy spectral density satisfies Ψ_y(f) = |H(f)|² Ψ_x(f); for power signals, S_y(f) = |H(f)|² S_x(f).',
        'Amplitude distortion occurs when |H(f)| varies across the message band; phase distortion occurs when τ_g(f) is non-constant.',
      ],
    },
    {
      id: 'ch1-clti-c',
      title: 'Ideal vs. Practical Filters & Communication Filtering Roles',
      summary:
        'Filters selectively pass or reject frequency bands: Low-Pass (LPF), High-Pass (HPF), Band-Pass (BPF), and Band-Stop (BSF). Ideal brick-wall filters have infinite sinc impulse responses extending into negative time (non-causal), so hardware uses causal approximations such as RC, Butterworth, Chebyshev, and FIR designs.',
      whyItExists:
        'Every transceiver depends on filters: anti-aliasing LPFs before ADCs, bandpass channel preselectors, IF selectivity filters, and post-mixer LPFs that reject 2fc sum harmonics.',
      howItWorks:
        'Practical filters specify a −3 dB cutoff frequency fc (where |H(fc)| = |H_max|/√2, passing half power), passband ripple, transition roll-off slope (−20n dB/decade for n-th order poles), and stopband attenuation. By the Paley–Wiener condition, causal filters cannot possess zero response over a continuous finite band.',
      keyTakeaways: [
        'Ideal LPF H(f) = rect(f / (2B)) has non-causal impulse response h(t) = 2B sinc(2Bt) ≠ 0 for t < 0.',
        '−3 dB half-power cutoff satisfies |H(fc)|² / |H(0)|² = 1/2.',
        'Noise-equivalent bandwidth B_N = (1/|H_max|²) ∫₀^∞ |H(f)|² df gives exact white-noise power admitted by a practical filter.',
      ],
    },
  ],
  theoryParagraphs: [
    'A continuous-time system maps an input waveform $x(t)$ to an output $y(t) = \\mathcal{T}\\{x(t)\\}$, while a discrete-time system maps sequences $x[n] \\to y[n]$. Two structural properties unlock analytical power: linearity (scaling and superposition hold) and time-invariance (shifting input by $t_0$ merely shifts output by $t_0$). When both hold, feeding a unit impulse $\\delta(t)$ yields the impulse response $h(t)$, and any arbitrary input produces $y(t) = (x * h)(t) = \\int_{-\\infty}^{\\infty} x(\\tau)h(t-\\tau)\\,d\\tau$ (or $y[n] = \\sum_{k=-\\infty}^{\\infty} x[k]h[n-k]$ in discrete time). Graphically, evaluating $y(t)$ flips $h(\\tau)$ to $h(-\\tau)$, shifts it by $t$, multiplies point-by-point against $x(\\tau)$, and integrates the overlap area.',
    'Applying the Fourier transform converts convolution into simple algebraic multiplication $Y(f) = H(f)X(f)$, where $H(f) = \\int_{-\\infty}^{\\infty} h(t)e^{-j2\\pi ft}\\,dt$ is the frequency response (obtained by setting $s = j2\\pi f$ in the Laplace transfer function $H(s)$ for stable causal systems). Writing $H(f) = |H(f)|e^{j\\theta(f)}$ separates magnitude attenuation from phase shift. A channel is distortionless across signal band $W$ if $y(t) = K x(t - t_d)$, requiring $|H(f)| = K$ and linear phase $\\theta(f) = -2\\pi f t_d$ so every harmonic arrives shifted by identical delay $t_d$.',
    'Communication filters—low-pass, high-pass, band-pass, and band-stop—sculpt signal and noise spectra at every transceiver stage. An ideal LPF with rectangular passband $|f| \\le B$ has impulse response $h(t) = 2B\\,\\text{sinc}(2Bt)$, which exists for $t < 0$ and is therefore non-causal and unrealizable in real time. Practical filters (first-order RC, Butterworth maximally flat, Chebyshev, or windowed-sinc FIR) trade finite roll-off slope and non-flat group delay for physical causality, characterized by their $-3\\text{ dB}$ cutoff frequency and noise-equivalent bandwidth $B_N$.',
  ],
  equations: [
    {
      id: 'eq-convolution-integral',
      name: 'Continuous & Discrete LTI Convolution',
      latex: 'y(t) = (x * h)(t) = \\int_{-\\infty}^{\\infty} x(\\tau)\\, h(t - \\tau)\\, d\\tau, \\qquad y[n] = \\sum_{k=-\\infty}^{\\infty} x[k]\\, h[n - k]',
      variables: [
        { symbol: 'x(t)', meaning: 'System input signal', unit: 'V' },
        { symbol: 'h(t)', meaning: 'System impulse response', unit: '1/s (continuous)' },
        { symbol: 'y(t)', meaning: 'System output signal', unit: 'V' },
      ],
      assumptions: ['System is linear and time-invariant'],
      physicalInterpretation:
        'Each output sample sums weighted, delayed copies of the impulse response triggered by every past input instant.',
    },
    {
      id: 'eq-frequency-response',
      name: 'Frequency Response, Transfer Function & Spectral Filtering',
      latex: 'Y(f) = H(f)\\, X(f), \\qquad H(f) = H(s)\\big|_{s = j2\\pi f} = |H(f)| e^{j\\angle H(f)}, \\qquad S_y(f) = |H(f)|^2 S_x(f)',
      variables: [
        { symbol: 'H(f)', meaning: 'LTI frequency response (Fourier transform of h(t))' },
        { symbol: '|H(f)|', meaning: 'Magnitude response (amplitude gain vs. frequency)' },
        { symbol: '\\angle H(f)', meaning: 'Phase response', unit: 'rad' },
      ],
      assumptions: ['System is BIBO stable (region of convergence includes jω axis)'],
      physicalInterpretation:
        'Time convolution collapses to pointwise multiplication of complex spectral weights, scaling power spectral density by |H(f)|².',
    },
    {
      id: 'eq-distortionless-rc',
      name: 'Distortionless Transmission & First-Order RC Low-Pass Filter',
      latex: 'H_{\\text{distless}}(f) = K e^{-j2\\pi f t_d}; \\qquad H_{\\text{RC}}(f) = \\frac{1}{1 + j(f/f_c)}, \\quad f_c = \\frac{1}{2\\pi RC}, \\quad B_N = \\frac{\\pi}{2} f_c',
      variables: [
        { symbol: 'K', meaning: 'Passband constant amplitude gain', unit: 'dimensionless' },
        { symbol: 't_d', meaning: 'Constant group / propagation time delay', unit: 's' },
        { symbol: 'f_c', meaning: '−3 dB half-power cutoff frequency', unit: 'Hz' },
        { symbol: 'B_N', meaning: 'Noise-equivalent brick-wall bandwidth', unit: 'Hz' },
      ],
      assumptions: ['Distortionless across signal support |f| ≤ W; causal 1st-order RC network'],
      physicalInterpretation:
        'Flat gain and linear phase keep waveforms undistorted; a 1st-order RC filter admits π/2 ≈ 1.57× more white noise power than an ideal brick-wall LPF at the same −3 dB cutoff.',
    },
  ],
  derivations: [
    {
      stepNumber: 1,
      title: 'Deriving Y(f) = H(f) X(f) Using the Eigenfunction Property',
      explanation:
        'Apply an eternal complex exponential x(t) = e^{j2πft} to an LTI system with impulse response h(τ) and change variables in the convolution integral.',
      latex: 'y(t) = \\int_{-\\infty}^{\\infty} h(\\tau) e^{j2\\pi f (t - \\tau)}\\, d\\tau = e^{j2\\pi f t} \\underbrace{\\int_{-\\infty}^{\\infty} h(\\tau) e^{-j2\\pi f \\tau}\\, d\\tau}_{H(f)} = H(f) e^{j2\\pi f t}',
    },
    {
      stepNumber: 2,
      title: 'Convolving Two Identical Rectangular Pulses of Duration τ',
      explanation:
        'Let x(t) = h(t) = rect(t/τ) (amplitude 1 on [−τ/2, +τ/2]). Slide h(t − τ′) across x(τ′) and integrate their overlap width, which increases linearly from 0 at t = −τ to τ at t = 0 and falls linearly to 0 at t = +τ.',
      latex: 'y(t) = \\int_{-\\infty}^{\\infty} \\text{rect}\\!\\left(\\frac{\\tau\'}{\\tau}\\right)\\text{rect}\\!\\left(\\frac{t-\\tau\'}{\\tau}\\right)d\\tau\' = \\begin{cases} \\tau - |t|, & |t| \\le \\tau \\\\ 0, & |t| > \\tau \\end{cases} = \\tau\\,\\Lambda\\!\\left(\\frac{t}{\\tau}\\right)',
    },
    {
      stepNumber: 3,
      title: 'Noise-Equivalent Bandwidth of a First-Order RC Low-Pass Filter',
      explanation:
        'Integrate |H_RC(f)|² = 1 / [1 + (f/fc)²] from 0 to ∞ using u = f/fc to convert practical filter roll-off into an equivalent rectangular noise width.',
      latex: 'B_N = \\int_0^\\infty \\frac{df}{1 + (f/f_c)^2} = f_c \\Big[\\arctan(u)\\Big]_0^\\infty = \\frac{\\pi}{2} f_c \\approx 1.571\\, f_c',
    },
  ],
  visualExplanationNote:
    'Use the Continuous-Time Convolution Interactive Lab below to select x(t) and h(t), step through folding h(τ) → h(−τ), shifting h(t − τ), multiplying x(τ)h(t − τ), tracking dynamic integration bounds [L(t), U(t)], and tracing y(t) = ∫ x(τ)h(t − τ) dτ.',
  simulation: {
    id: 'sim-ch1-lti-convolution',
    title: 'Continuous-Time Convolution Interactive Lab',
    description:
      'Step through folding h(τ) → h(−τ), shifting h(t − τ), pointwise multiplication, dynamic integration limits, and continuous-time output construction y(t) = ∫ x(τ)h(t − τ) dτ.',
    presetMode: 'continuous-convolution-lab',
    defaultParams: {
      waveform: 'pulse',
      frequencyHz: 1,
      amplitude: 1.0,
      modulationScheme: 'baseband',
      awgnEnabled: false,
    },
  },
  practicalApplications: [
    {
      system: 'Receiver IF Bandpass & Post-Detector Low-Pass Filters',
      role: 'Bandpass filters reject out-of-band stations and noise prior to demodulation, while post-mixer LPFs suppress sum harmonics at 2fc to leave clean baseband audio.',
    },
    {
      system: 'Baseband Pulse-Shaping & Anti-Aliasing Front Ends',
      role: 'Raised-cosine and Butterworth LPFs constrain transmitted pulse spectra inside channel masks and prevent aliasing before ADC sampling.',
    },
  ],
  misconceptions: [
    {
      id: 'misc-ch1-lti',
      myth: 'An ideal brick-wall filter is physically achievable if we simply use high-precision op-amps or long digital filters.',
      reality: 'An ideal rectangular frequency response H(f) = rect(f/2B) transforms to h(t) = 2B sinc(2Bt), which is non-zero for all t < 0 and therefore violates causality; any causal physical filter can only approximate the brick-wall transition using finite roll-off and nonzero delay.',
      engineeringConsequence: 'Real communication channels always require guard bands between adjacent stations to accommodate gradual filter transition skirts.',
    },
  ],
  summary: [
    'LTI systems obey superposition and shift symmetry; their impulse response h(t) determines output via y(t) = x(t) * h(t).',
    'Time convolution corresponds to frequency multiplication Y(f) = H(f) X(f) and power spectral scaling |H(f)|² S_x(f).',
    'Distortionless transmission requires flat magnitude and linear phase (constant group delay).',
    'Ideal brick-wall filters are non-causal; practical filters are specified by −3 dB cutoff, roll-off order, and noise-equivalent bandwidth B_N.',
  ],
  references: [
    { title: 'Signals and Systems (2nd Ed.)', authorOrSource: 'Alan V. Oppenheim & Alan S. Willsky' },
    { title: 'Communication Systems (5th Ed.)', authorOrSource: 'Simon Haykin & Michael Moher' },
  ],
};
