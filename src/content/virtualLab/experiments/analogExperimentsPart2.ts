import type { VirtualLabExperimentDefinition } from '../../../types/virtualLabExperiments';
import {
  besselJ,
  butterworthGainDb,
  butterworthGainMag,
  readNumericParam,
  sampleSpectrumPeakAt,
} from './measurementHelpers';

/**
 * Experiments 5–7: Angle Modulation, Noise/SNR, and Analog Filtering.
 * All mathematical expectations match `src/features/virtual-lab/numericalEngine.ts`.
 */
export const ANALOG_EXPERIMENTS_PART_2: VirtualLabExperimentDefinition[] = [
  // ── Experiment 5: FM Modulation and Demodulation ──────────────────
  {
    id: 'exp-05-fm',
    number: 5,
    title: 'FM Modulation and Demodulation',
    shortTitle: 'FM Modulation',
    description:
      'Generate constant-envelope FM waves, measure Bessel sideband amplitudes and Carson’s bandwidth, and investigate why non-coherent envelope detection fails without FM-to-AM conversion.',
    engineeringProblem:
      'Angle modulation encodes information in instantaneous frequency instead of amplitude, achieving constant envelope and superior noise immunity—at the cost of expanded RF bandwidth.',
    category: 'angle-modulation',
    difficulty: 'intermediate',
    estimatedMinutes: 30,
    modelLimitationBanner:
      'Honesty note: The current 17-block Virtual Lab library does not yet include a dedicated FM slope discriminator or PLL demodulator. This lab verifies true numerical FM generation, Bessel sidebands, Carson’s rule, and demonstrates why a plain Envelope Detector yields a flat output on constant-envelope FM. For live PLL/discriminator demodulation curves, explore the FM & PLL module in the Interactive Laboratory.',
    relatedLabNote: 'Interactive Laboratory → FM & PLL Threshold Lab',
    learningObjectives: [
      'Confirm constant envelope (Vrms ≈ Ac/√2, Pt ≈ Ac²/2) independent of modulation index β.',
      'Calculate frequency deviation Δf = kf·Am, modulation index β = Δf/fm, and Carson’s bandwidth BC = 2(Δf + fm).',
      'Compare simulated FFT carrier and sideband peaks against Bessel function values Ac|Jn(β)|.',
      'Explain why FM requires frequency-to-amplitude conversion (e.g., discriminator or PLL) before recovery.',
    ],
    prerequisites: ['Experiment 1: Signal Generation and Analysis'],
    theorySections: [
      {
        heading: 'Instantaneous Frequency & Modulation Index',
        body: 'In the Virtual Lab FM VCO, phase is accumulated by trapezoidal numerical integration of $m(t)$:',
        latexEquations: [
          's(t) = A_c \\cos\\!\\left(2\\pi f_c t + 2\\pi k_f \\int_0^t m(\\tau)\\,d\\tau\\right)',
          '\\Delta f = k_f A_m, \\qquad \\beta = \\frac{\\Delta f}{f_m}, \\qquad B_C = 2(\\Delta f + f_m)',
        ],
      },
      {
        heading: 'Bessel Sideband Expansion',
        body: 'For a single-tone message $m(t) = A_m\\cos(2\\pi f_m t)$, the FM spectrum consists of discrete lines spaced by $f_m$ around $f_c$ with amplitudes governed by Bessel functions of the first kind $J_n(\\beta)$:',
        latexEquations: [
          'V_n = A_c \\,|J_n(\\beta)| \\quad \\text{at } f = f_c \\pm n f_m',
        ],
      },
    ],
    requiredComponents: [
      {
        definitionType: 'sine-source',
        role: 'Message Generator',
        purpose: 'Produces the modulating tone m(t) that controls instantaneous frequency.',
        minCount: 1,
      },
      {
        definitionType: 'fm-modulator',
        role: 'FM Modulator (VCO)',
        purpose: 'Integrates m(t) via trapezoidal rule to produce a constant-envelope FM wave.',
        minCount: 1,
      },
      {
        definitionType: 'oscilloscope',
        role: 'Scope',
        purpose: 'Visualizes constant-envelope frequency compression and expansion.',
        minCount: 1,
      },
      {
        definitionType: 'spectrum-analyzer',
        role: 'FFT Analyzer',
        purpose: 'Measures Bessel sidebands around fc and 99% occupied bandwidth.',
        minCount: 1,
      },
      {
        definitionType: 'envelope-detector',
        role: 'Envelope Test (Optional)',
        purpose: 'Optional probe showing that a direct envelope detector cannot recover a constant-envelope FM wave.',
        minCount: 0,
        optional: true,
      },
    ],
    expectedConnections: [
      {
        id: 'exp5-msg-fm',
        sourceType: 'sine-source',
        sourceTerminalId: 'out',
        targetType: 'fm-modulator',
        targetTerminalId: 'message-in',
        instruction: 'Wire Sine Generator (Out) → FM Modulator (Msg).',
        required: true,
      },
      {
        id: 'exp5-fm-scope',
        sourceType: 'fm-modulator',
        sourceTerminalId: 'rf-out',
        targetType: 'oscilloscope',
        targetTerminalId: 'ch1',
        instruction: 'Wire FM Modulator (Out) → Oscilloscope (CH1).',
        required: true,
      },
      {
        id: 'exp5-fm-spec',
        sourceType: 'fm-modulator',
        sourceTerminalId: 'rf-out',
        targetType: 'spectrum-analyzer',
        targetTerminalId: 'in',
        instruction: 'Wire FM Modulator (Out) → Spectrum Analyzer (RF In).',
        required: true,
      },
      {
        id: 'exp5-msg-scope2',
        sourceType: 'sine-source',
        sourceTerminalId: 'out',
        targetType: 'oscilloscope',
        targetTerminalId: 'ch2',
        instruction: 'Optional: Wire Sine Generator (Out) → Oscilloscope (CH2) to compare crests with high/low carrier density.',
        required: false,
      },
    ],
    recommendedParameters: [
      {
        definitionType: 'sine-source',
        paramId: 'frequencyHz',
        recommendedValue: 50,
        unit: 'Hz',
        rationale: 'Yields β = Δf / fm = 100 / 50 = 2.0 (classic wideband FM with clear Bessel lines).',
      },
      {
        definitionType: 'sine-source',
        paramId: 'amplitudeV',
        recommendedValue: 1.0,
        unit: 'V',
        rationale: 'Gives peak deviation Δf = kf·1.0 = 100 Hz.',
      },
      {
        definitionType: 'fm-modulator',
        paramId: 'carrierFreqHz',
        recommendedValue: 1500,
        unit: 'Hz',
        rationale: 'Centers the 300 Hz Carson band well inside [0, 4096 Hz].',
      },
      {
        definitionType: 'fm-modulator',
        paramId: 'freqSensitivityHzPerV',
        recommendedValue: 100,
        unit: 'Hz/V',
        rationale: 'Sets β = 2.0 where J0(2) ≈ 0.224, J1(2) ≈ 0.577, and J2(2) ≈ 0.353.',
      },
      {
        definitionType: 'fm-modulator',
        paramId: 'carrierAmplitudeV',
        recommendedValue: 2.0,
        unit: 'V',
        rationale: 'Produces 2.0 V constant peak and 2.0 V² power regardless of kf.',
      },
      {
        definitionType: 'oscilloscope',
        paramId: 'timebaseMsPerDiv',
        recommendedValue: 2.0,
        unit: 'ms/div',
        rationale: 'Shows one complete 50 Hz message cycle of changing carrier density.',
      },
      {
        definitionType: 'spectrum-analyzer',
        paramId: 'spanHz',
        recommendedValue: 3000,
        unit: 'Hz',
        rationale: 'Displays carrier and multiple Bessel sidebands around 1500 Hz.',
      },
    ],
    constructionSteps: [
      'Place Sine Generator, FM Modulator, Oscilloscope, and Spectrum Analyzer.',
      'Connect Sine Generator (Out) → FM Modulator (Msg).',
      'Connect FM Modulator (Out) → Oscilloscope (CH1) and branch to Spectrum Analyzer (RF In).',
      'Optionally connect Sine Generator (Out) → Oscilloscope (CH2) or attach an Envelope Detector to FM Out to verify zero amplitude variation.',
    ],
    procedureSteps: [
      'Set recommended values (fm = 50 Hz, Am = 1 V, fc = 1500 Hz, kf = 100 Hz/V, Ac = 2 V) and press Run.',
      'Inspect Time Domain: verify the FM waveform maintains constant ±2.0 V amplitude while frequency oscillates between 1400 Hz and 1600 Hz.',
      'Switch to Frequency Domain (Lin V): measure peaks at 1500 Hz (J0), 1550 Hz (J1), and 1600 Hz (J2).',
      'Experiment: change kf to 120 Hz/V (β = 2.405, first Bessel null!) and observe the carrier tone at 1500 Hz nearly vanish!',
      'Compare occupied 99% bandwidth against Carson’s rule BC = 2(Δf + fm) = 300 Hz.',
    ],
    expectedObservations: [
      {
        id: 'exp5-obs-const',
        title: 'Constant envelope with time-varying zero crossings',
        expectation: 'Peak voltage stays constant at 2.0 V and RMS stays at 1.414 V even when kf doubles.',
      },
      {
        id: 'exp5-obs-bessel',
        title: 'Bessel sideband amplitudes at fc ± n·fm',
        expectation: 'At β = 2.0, the first sideband (J1 ≈ 1.15 V) is taller than the carrier (J0 ≈ 0.45 V). At β ≈ 2.405, the carrier drops to a Bessel null.',
      },
    ],
    measurementObjectives: [
      {
        id: 'exp5-m-peak',
        label: 'Constant Envelope Peak',
        componentType: 'fm-modulator',
        metricKey: 'peakAmplitudeV',
        unit: 'V',
        precision: 3,
        theoreticalFormula: 'Ac',
        computeTheoretical: (ctx) =>
          readNumericParam(ctx.getComponentByType('fm-modulator')?.params, 'carrierAmplitudeV', 2),
        toleranceAbs: 0.05,
        discrepancyNote: 'Independent of frequency sensitivity kf and message amplitude Am.',
      },
      {
        id: 'exp5-m-power',
        label: 'Total FM Mean Power',
        componentType: 'fm-modulator',
        metricKey: 'meanPowerV2',
        unit: 'V²',
        precision: 3,
        theoreticalFormula: 'Ac² / 2',
        computeTheoretical: (ctx) => {
          const ac = readNumericParam(ctx.getComponentByType('fm-modulator')?.params, 'carrierAmplitudeV', 2);
          return (ac * ac) / 2;
        },
        toleranceAbs: 0.05,
        toleranceRel: 0.03,
        discrepancyNote: 'Sum of squared Bessel amplitudes satisfies Parseval identity ΣJn(β)² = 1.',
      },
      {
        id: 'exp5-m-j0',
        label: 'Carrier Peak at fc (J₀)',
        componentType: 'spectrum-analyzer',
        extractMeasured: (ctx) => {
          const spec = ctx.getOutputByType('spectrum-analyzer')?.spectrum;
          const fc = readNumericParam(ctx.getComponentByType('fm-modulator')?.params, 'carrierFreqHz', 1500);
          return spec ? sampleSpectrumPeakAt(spec.freqs, spec.magLinear, fc, 10) : null;
        },
        unit: 'V',
        precision: 3,
        theoreticalFormula: 'Ac · |J₀(β)|',
        computeTheoretical: (ctx) => {
          const fmP = ctx.getComponentByType('fm-modulator')?.params;
          const sP = ctx.getComponentByType('sine-source')?.params;
          const ac = readNumericParam(fmP, 'carrierAmplitudeV', 2);
          const kf = readNumericParam(fmP, 'freqSensitivityHzPerV', 100);
          const am = readNumericParam(sP, 'amplitudeV', 1);
          const fm = readNumericParam(sP, 'frequencyHz', 50);
          return ac * Math.abs(besselJ(0, (kf * am) / Math.max(1e-6, fm)));
        },
        toleranceAbs: 0.12,
        toleranceRel: 0.1,
        discrepancyNote: 'Trapezoidal phase integration is very accurate when fs ≫ fc.',
      },
      {
        id: 'exp5-m-j1',
        label: '1st Sideband Peak at fc+fm (J₁)',
        componentType: 'spectrum-analyzer',
        extractMeasured: (ctx) => {
          const spec = ctx.getOutputByType('spectrum-analyzer')?.spectrum;
          const fmP = ctx.getComponentByType('fm-modulator')?.params;
          const sP = ctx.getComponentByType('sine-source')?.params;
          const fc = readNumericParam(fmP, 'carrierFreqHz', 1500);
          const fm = readNumericParam(sP, 'frequencyHz', 50);
          return spec ? sampleSpectrumPeakAt(spec.freqs, spec.magLinear, fc + fm, 10) : null;
        },
        unit: 'V',
        precision: 3,
        theoreticalFormula: 'Ac · |J₁(β)|',
        computeTheoretical: (ctx) => {
          const fmP = ctx.getComponentByType('fm-modulator')?.params;
          const sP = ctx.getComponentByType('sine-source')?.params;
          const ac = readNumericParam(fmP, 'carrierAmplitudeV', 2);
          const kf = readNumericParam(fmP, 'freqSensitivityHzPerV', 100);
          const am = readNumericParam(sP, 'amplitudeV', 1);
          const fm = readNumericParam(sP, 'frequencyHz', 50);
          return ac * Math.abs(besselJ(1, (kf * am) / Math.max(1e-6, fm)));
        },
        toleranceAbs: 0.14,
        toleranceRel: 0.1,
        discrepancyNote: 'Hann window scalloping slightly softens discrete tone heights.',
      },
      {
        id: 'exp5-m-bw',
        label: 'Carson Bandwidth vs 99% BW',
        componentType: 'fm-modulator',
        metricKey: 'occupiedBandwidthHz',
        unit: 'Hz',
        precision: 1,
        theoreticalFormula: '2(Δf + fm)',
        computeTheoretical: (ctx) => {
          const fmP = ctx.getComponentByType('fm-modulator')?.params;
          const sP = ctx.getComponentByType('sine-source')?.params;
          const kf = readNumericParam(fmP, 'freqSensitivityHzPerV', 100);
          const am = readNumericParam(sP, 'amplitudeV', 1);
          const fm = readNumericParam(sP, 'frequencyHz', 50);
          return 2 * (kf * am + fm);
        },
        toleranceAbs: 45,
        toleranceRel: 0.25,
        discrepancyNote: 'Carson’s rule estimates ~98% power bandwidth; 99% occupied BW can be slightly wider at moderate β.',
      },
    ],
    analysisNotes: [
      {
        factor: 'Carson’s Rule vs 99% Power Bandwidth',
        explanation: 'Carson’s rule counts sidebands up to n = β + 1 (~98% of power). At β = 2, the 99% occupied bandwidth includes the J3 sideband pair at fc ± 3fm (300 Hz).',
      },
      {
        factor: 'FM Demodulation Requirement',
        explanation: 'Because amplitude is constant, passing FM directly into an Envelope Detector removes all message information. Real receivers convert frequency variation into amplitude (slope detector / Foster-Seeley discriminator) or track phase with a PLL.',
      },
    ],
    questions: [
      {
        id: 'exp5-q1',
        kind: 'numeric',
        category: 'analytical',
        prompt: 'For Am = 1.0 V, kf = 100 Hz/V, and fm = 50 Hz, compute Carson’s bandwidth BC = 2(Δf + fm) in Hz.',
        expectedValue: 300,
        toleranceAbs: 2,
        unit: 'Hz',
        hint: 'First find Δf = kf · Am.',
        explanation: 'Δf = 100 Hz/V × 1 V = 100 Hz, so BC = 2(100 + 50) = 300 Hz.',
      },
      {
        id: 'exp5-q2',
        kind: 'mcq',
        category: 'conceptual',
        prompt: 'What happens to the total transmitted power of an FM signal when you double the frequency sensitivity kf?',
        options: [
          'It quadruples.',
          'It doubles.',
          'It remains constant at Ac²/2.',
          'It drops by 3 dB.',
        ],
        correctIndex: 2,
        explanation: 'FM has constant envelope Ac, so total power stays Ac²/2; increasing kf simply redistributes power from the carrier into higher-order sidebands.',
      },
    ],
    conclusionGuidance: {
      summaryPrompt: 'Summarize your Bessel sideband measurements, Carson bandwidth comparison, and constant-envelope verification.',
      keyTakeaways: [
        'Total FM power remains Ac²/2 regardless of modulation index β.',
        'At β ≈ 2.405, J0(β) crosses zero producing a carrier null.',
        'FM trades wider bandwidth for noise resilience and requires frequency-to-amplitude conversion or a PLL to demodulate.',
      ],
      placeholder: 'Record your J0/J1 measurements, carrier null test, and Carson bandwidth comparison...',
    },
  },

  // ── Experiment 6: Noise and SNR Investigation ─────────────────────
  {
    id: 'exp-06-noise-snr',
    number: 6,
    title: 'Noise and SNR Investigation',
    shortTitle: 'Noise & SNR',
    description:
      'Inject calibrated additive white Gaussian noise (AWGN), measure signal and noise power across a spectrum floor, and observe out-of-band noise rejection with a low-pass filter.',
    engineeringProblem:
      'Thermal noise sets the fundamental floor on communication link quality. How does white Gaussian noise appear in time and frequency, and how much SNR improvement does receiver filtering provide?',
    category: 'noise-and-channels',
    difficulty: 'intermediate',
    estimatedMinutes: 20,
    learningObjectives: [
      'Measure SNR in dB using the ratio of signal power to injected Gaussian noise power.',
      'Observe the flat broadband noise floor in the single-sided FFT spectrum.',
      'Quantify total power reduction when filtering out-of-band noise with a Low-Pass Filter.',
      'Verify deterministic noise reproducibility using the RNG seed parameter.',
    ],
    prerequisites: ['Experiment 1: Signal Generation and Analysis'],
    theorySections: [
      {
        heading: 'Additive White Gaussian Noise (AWGN)',
        body: 'The AWGN channel adds zero-mean Gaussian samples $n(t) \\sim \\mathcal{N}(0, \\sigma^2)$ calibrated to the input signal power $P_s$:',
        latexEquations: [
          'r(t) = s(t) + n(t), \\qquad \\text{SNR}_{\\text{dB}} = 10\\log_{10}\\!\\left(\\frac{P_s}{P_n}\\right)',
          'P_{\\text{total}} = P_s + P_n = P_s\\!\\left(1 + 10^{-\\text{SNR}_{\\text{dB}}/10}\\right)',
        ],
      },
      {
        heading: 'Out-of-Band Noise Rejection',
        body: 'Because the engine injects full-band white noise evenly from $0$ to $f_{\\text{Nyq}} = f_s/2$, a sharp low-pass filter of cutoff $f_c$ ideally reduces noise power by roughly the bandwidth ratio:',
        latexEquations: [
          '\\Delta\\text{SNR}_{\\text{filter}} \\approx 10\\log_{10}\\!\\left(\\frac{f_{\\text{Nyq}}}{f_c}\\right)',
        ],
      },
    ],
    requiredComponents: [
      {
        definitionType: 'sine-source',
        role: 'Clean Test Signal',
        purpose: 'Generates a reference cosine s(t) with known power Ps = A²/2.',
        minCount: 1,
      },
      {
        definitionType: 'awgn-channel',
        role: 'AWGN Noise Channel',
        purpose: 'Injects zero-mean white Gaussian noise at a configurable SNR and deterministic seed.',
        minCount: 1,
      },
      {
        definitionType: 'lowpass-filter',
        role: 'Noise-Limiting Filter',
        purpose: 'Rejects broadband noise above cutoff fc while preserving the 100 Hz message tone.',
        minCount: 1,
      },
      {
        definitionType: 'oscilloscope',
        role: 'Scope',
        purpose: 'Compares filtered output (CH1) against raw noisy signal (CH2).',
        minCount: 1,
      },
      {
        definitionType: 'spectrum-analyzer',
        role: 'FFT Analyzer',
        purpose: 'Shows the flat white-noise floor relative to the signal tone.',
        minCount: 1,
      },
    ],
    expectedConnections: [
      {
        id: 'exp6-sig-awgn',
        sourceType: 'sine-source',
        sourceTerminalId: 'out',
        targetType: 'awgn-channel',
        targetTerminalId: 'in',
        instruction: 'Wire Sine Generator (Out) → AWGN Channel (Tx In).',
        required: true,
      },
      {
        id: 'exp6-awgn-lpf',
        sourceType: 'awgn-channel',
        sourceTerminalId: 'out',
        targetType: 'lowpass-filter',
        targetTerminalId: 'in',
        instruction: 'Wire AWGN Channel (Rx Out) → Low-Pass Filter (In).',
        required: true,
      },
      {
        id: 'exp6-lpf-scope',
        sourceType: 'lowpass-filter',
        sourceTerminalId: 'out',
        targetType: 'oscilloscope',
        targetTerminalId: 'ch1',
        instruction: 'Wire Low-Pass Filter (Out) → Oscilloscope (CH1).',
        required: true,
      },
      {
        id: 'exp6-awgn-scope2',
        sourceType: 'awgn-channel',
        sourceTerminalId: 'out',
        targetType: 'oscilloscope',
        targetTerminalId: 'ch2',
        instruction: 'Optional: Wire AWGN Channel (Rx Out) → Oscilloscope (CH2) to compare noisy vs filtered waveforms.',
        required: false,
      },
      {
        id: 'exp6-awgn-spec',
        sourceType: 'awgn-channel',
        sourceTerminalId: 'out',
        targetType: 'spectrum-analyzer',
        targetTerminalId: 'in',
        instruction: 'Wire AWGN Channel (Rx Out) → Spectrum Analyzer (RF In).',
        required: true,
      },
    ],
    recommendedParameters: [
      {
        definitionType: 'sine-source',
        paramId: 'frequencyHz',
        recommendedValue: 100,
        unit: 'Hz',
        rationale: 'Comfortably inside the 250 Hz post-channel filter passband.',
      },
      {
        definitionType: 'sine-source',
        paramId: 'amplitudeV',
        recommendedValue: 1.0,
        unit: 'V',
        rationale: 'Gives Ps = 0.500 V² so noisy total power is easy to compute.',
      },
      {
        definitionType: 'awgn-channel',
        paramId: 'snrDb',
        recommendedValue: 10,
        unit: 'dB',
        rationale: 'Makes noise clearly visible in both time and frequency without burying the signal.',
      },
      {
        definitionType: 'awgn-channel',
        paramId: 'noiseSeed',
        recommendedValue: '42',
        rationale: 'Ensures reproducible Gaussian trials across repeated runs.',
      },
      {
        definitionType: 'lowpass-filter',
        paramId: 'cutoffHz',
        recommendedValue: 250,
        unit: 'Hz',
        rationale: 'Rejects ~94% of full-band noise power across [250, 4096 Hz].',
      },
      {
        definitionType: 'lowpass-filter',
        paramId: 'order',
        recommendedValue: 4,
        unit: '—',
        rationale: 'Steep −80 dB/decade roll-off.',
      },
      {
        definitionType: 'spectrum-analyzer',
        paramId: 'spanHz',
        recommendedValue: 4000,
        unit: 'Hz',
        rationale: 'Displays the flat AWGN spectral floor across nearly the entire Nyquist band.',
      },
    ],
    constructionSteps: [
      'Place Sine Generator, AWGN Channel, Low-Pass Filter, Oscilloscope, and Spectrum Analyzer.',
      'Connect Sine Generator → AWGN Channel → Low-Pass Filter → Oscilloscope (CH1).',
      'Branch AWGN Channel (Rx Out) → Spectrum Analyzer (RF In).',
      'Optionally wire AWGN Channel (Rx Out) → Oscilloscope (CH2) to overlay raw noise vs filtered wave.',
    ],
    procedureSteps: [
      'Apply recommended parameters (fm = 100 Hz, A = 1 V, SNR = 10 dB, LPF fc = 250 Hz) and press Run.',
      'Select AWGN Channel in the Measurements tab and verify Measured SNR ≈ 10 dB and total power ≈ 0.55 V².',
      'Inspect Spectrum Analyzer (dBV) to see the flat broadband white-noise floor.',
      'Compare Oscilloscope CH1 (filtered) against CH2 (raw noisy) and inspect Low-Pass Filter power.',
      'Experiment: sweep SNR to 0 dB and 20 dB and observe how the noise floor rises/drops by 10 dB each step.',
    ],
    expectedObservations: [
      {
        id: 'exp6-obs-floor',
        title: 'Flat spectral noise floor across Nyquist',
        expectation: 'White Gaussian noise spreads uniformly across [0, fs/2] with statistical bin-to-bin variance.',
      },
      {
        id: 'exp6-obs-lpf',
        title: 'Dramatically cleaner sine wave after LPF',
        expectation: 'The 4th-order LPF strips out noise above 250 Hz, restoring a smooth 100 Hz sinusoid.',
        modelLimitNote: 'The AWGN block generates full-band noise calibrated to SNR = Ps/Pn across [0, fs/2], not strictly band-limited to the noiseBandwidthHz field.',
      },
    ],
    measurementObjectives: [
      {
        id: 'exp6-m-ps',
        label: 'Clean Signal Power',
        componentType: 'sine-source',
        metricKey: 'meanPowerV2',
        unit: 'V²',
        precision: 3,
        theoreticalFormula: 'A² / 2',
        computeTheoretical: (ctx) => {
          const a = readNumericParam(ctx.getComponentByType('sine-source')?.params, 'amplitudeV', 1);
          return (a * a) / 2;
        },
        toleranceAbs: 0.02,
        discrepancyNote: 'Exact zero-DC sine power.',
      },
      {
        id: 'exp6-m-snr',
        label: 'AWGN Measured SNR',
        componentType: 'awgn-channel',
        metricKey: 'measuredSnrDb',
        unit: 'dB',
        precision: 2,
        theoreticalFormula: 'Target SNR (dB)',
        computeTheoretical: (ctx) =>
          readNumericParam(ctx.getComponentByType('awgn-channel')?.params, 'snrDb', 10),
        toleranceAbs: 0.8,
        discrepancyNote: 'Finite sample count (N = 4096) causes minor Monte-Carlo variance (~±0.2–0.5 dB) around the target SNR.',
      },
      {
        id: 'exp6-m-ptot',
        label: 'Noisy Total Power (Ps + Pn)',
        componentType: 'awgn-channel',
        metricKey: 'meanPowerV2',
        unit: 'V²',
        precision: 3,
        theoreticalFormula: 'Ps · (1 + 10^(−SNR/10))',
        computeTheoretical: (ctx) => {
          const a = readNumericParam(ctx.getComponentByType('sine-source')?.params, 'amplitudeV', 1);
          const snr = readNumericParam(ctx.getComponentByType('awgn-channel')?.params, 'snrDb', 10);
          return ((a * a) / 2) * (1 + Math.pow(10, -snr / 10));
        },
        toleranceAbs: 0.04,
        toleranceRel: 0.06,
        discrepancyNote: 'Zero-mean noise is uncorrelated with s(t), so powers add directly.',
      },
      {
        id: 'exp6-m-lpf-peak',
        label: 'Filtered Tone Peak (fm)',
        componentType: 'lowpass-filter',
        extractMeasured: (ctx) => {
          const node = ctx.getOutputByType('lowpass-filter');
          const fm = readNumericParam(ctx.getComponentByType('sine-source')?.params, 'frequencyHz', 100);
          return node ? sampleSpectrumPeakAt(node.spectrum.freqs, node.spectrum.magLinear, fm, 12) : null;
        },
        unit: 'V',
        precision: 3,
        theoreticalFormula: 'A · |H(fm)|',
        computeTheoretical: (ctx) => {
          const a = readNumericParam(ctx.getComponentByType('sine-source')?.params, 'amplitudeV', 1);
          const fm = readNumericParam(ctx.getComponentByType('sine-source')?.params, 'frequencyHz', 100);
          const lpfP = ctx.getComponentByType('lowpass-filter')?.params;
          const fc = readNumericParam(lpfP, 'cutoffHz', 250);
          const order = readNumericParam(lpfP, 'order', 4);
          return a * butterworthGainMag(fm, fc, order);
        },
        toleranceAbs: 0.1,
        toleranceRel: 0.1,
        discrepancyNote: 'In-band tone passes nearly untouched while residual in-band noise adds slight variance.',
      },
    ],
    analysisNotes: [
      {
        factor: 'Statistical Variance of Finite Noise',
        explanation: 'Changing the RNG seed alters the exact sample-by-sample noise realization and causes slight fluctuations (~±0.3 dB) in measured SNR for N = 4096 samples.',
      },
      {
        factor: 'Processing Gain via Filtering',
        explanation: 'Removing noise above 250 Hz eliminates roughly (4096 − 250)/4096 ≈ 94% of the broadband noise power, yielding ~12 dB of SNR improvement.',
      },
    ],
    questions: [
      {
        id: 'exp6-q1',
        kind: 'numeric',
        category: 'analytical',
        prompt: 'A 1.0 V peak cosine (Ps = 0.50 V²) passes through an AWGN channel with SNR = 10 dB. What is the injected noise power Pn (in V²)?',
        expectedValue: 0.05,
        toleranceAbs: 0.005,
        unit: 'V²',
        hint: '10 dB corresponds to a linear power ratio of 10.',
        explanation: 'SNR_lin = 10^(10/10) = 10, so Pn = Ps / 10 = 0.50 / 10 = 0.05 V².',
      },
      {
        id: 'exp6-q2',
        kind: 'mcq',
        category: 'conceptual',
        prompt: 'How does reducing a low-pass filter cutoff from 1000 Hz to 250 Hz affect white noise power (assuming the signal stays inside 250 Hz)?',
        options: [
          'Noise power increases by 6 dB.',
          'Noise power stays unchanged.',
          'Noise power drops by a factor of 4 (~6 dB SNR improvement).',
          'Noise becomes completely zero.',
        ],
        correctIndex: 2,
        explanation: 'White noise has flat power spectral density N0, so Pn = N0·B shrinks linearly with bandwidth B (10 log10(4) ≈ 6.02 dB).',
      },
    ],
    conclusionGuidance: {
      summaryPrompt: 'Explain how SNR relates to noise power and how receiver bandwidth limiting improved signal clarity.',
      keyTakeaways: [
        'Measured SNR follows 10 log10(Ps/Pn) with small finite-sample variance.',
        'White noise exhibits a flat FFT floor across [0, fs/2]; lowering filter bandwidth directly reduces Pn.',
      ],
      placeholder: 'Record your SNR sweep values, noise floor levels, and filtered vs raw comparisons...',
    },
  },

  // ── Experiment 7: Analog Filter Frequency Response ────────────────
  {
    id: 'exp-07-filter-response',
    number: 7,
    title: 'Analog Filter Frequency Response',
    shortTitle: 'Filter Response',
    description:
      'Drive a causal IIR low-pass filter with a two-tone composite signal to verify passband gain, stopband attenuation, and order-dependent roll-off against Butterworth theory.',
    engineeringProblem:
      'Every communication receiver relies on filters to pass desired message components and reject adjacent-channel interference. How do cutoff frequency fc and filter order N govern attenuation?',
    category: 'filtering',
    difficulty: 'beginner',
    estimatedMinutes: 20,
    learningObjectives: [
      'Measure passband and stopband tone amplitudes simultaneously using a Multi-Tone Source.',
      'Compare simulated attenuation against the ideal Butterworth formula |H(f)| = 1 / √(1 + (f/fc)²ᴺ).',
      'Observe the −20N dB/decade stopband slope as filter order N increases.',
      'Recognize causal IIR startup transients in the time domain.',
    ],
    prerequisites: ['Experiment 1: Signal Generation and Analysis'],
    theorySections: [
      {
        heading: 'Butterworth Magnitude Response',
        body: 'An $N$-th order Butterworth low-pass filter with $-3\\text{ dB}$ cutoff frequency $f_c$ is maximally flat in the passband:',
        latexEquations: [
          '|H(f)| = \\frac{1}{\\sqrt{1 + (f / f_c)^{2N}}}',
          '|H(f)|_{\\text{dB}} = -10\\log_{10}\\!\\left(1 + (f / f_c)^{2N}\\right)',
        ],
      },
      {
        heading: 'Stopband Attenuation Rate',
        body: 'Well above $f_c$ ($f \\gg f_c$), each factor of 2 in frequency (octave) attenuates the signal by $6N\\text{ dB}$, and each factor of 10 (decade) by $20N\\text{ dB}$. At $f = 2f_c$ with $N = 4$, $|H(2f_c)| \\approx -24.1\\text{ dB}$.',
      },
    ],
    requiredComponents: [
      {
        definitionType: 'multi-tone-source',
        role: 'Two-Tone Test Source',
        purpose: 'Injects a passband tone (f1) and stopband tone (f2) simultaneously.',
        minCount: 1,
      },
      {
        definitionType: 'lowpass-filter',
        role: 'Filter Under Test',
        purpose: 'Cascaded causal IIR biquad low-pass filter (Butterworth, Chebyshev, or Bessel).',
        minCount: 1,
      },
      {
        definitionType: 'oscilloscope',
        role: 'Scope',
        purpose: 'Compares filtered output (CH1) against composite input (CH2).',
        minCount: 1,
      },
      {
        definitionType: 'spectrum-analyzer',
        role: 'FFT Analyzer',
        purpose: 'Directly measures output tone heights at f1 and f2.',
        minCount: 1,
      },
    ],
    expectedConnections: [
      {
        id: 'exp7-src-lpf',
        sourceType: 'multi-tone-source',
        sourceTerminalId: 'out',
        targetType: 'lowpass-filter',
        targetTerminalId: 'in',
        instruction: 'Wire Multi-Tone Source (Out) → Low-Pass Filter (In).',
        required: true,
      },
      {
        id: 'exp7-lpf-scope',
        sourceType: 'lowpass-filter',
        sourceTerminalId: 'out',
        targetType: 'oscilloscope',
        targetTerminalId: 'ch1',
        instruction: 'Wire Low-Pass Filter (Out) → Oscilloscope (CH1).',
        required: true,
      },
      {
        id: 'exp7-src-scope2',
        sourceType: 'multi-tone-source',
        sourceTerminalId: 'out',
        targetType: 'oscilloscope',
        targetTerminalId: 'ch2',
        instruction: 'Optional: Wire Multi-Tone Source (Out) → Oscilloscope (CH2) to compare input vs filtered waveforms.',
        required: false,
      },
      {
        id: 'exp7-lpf-spec',
        sourceType: 'lowpass-filter',
        sourceTerminalId: 'out',
        targetType: 'spectrum-analyzer',
        targetTerminalId: 'in',
        instruction: 'Wire Low-Pass Filter (Out) → Spectrum Analyzer (RF In).',
        required: true,
      },
    ],
    recommendedParameters: [
      {
        definitionType: 'multi-tone-source',
        paramId: 'freq1Hz',
        recommendedValue: 60,
        unit: 'Hz',
        rationale: 'Passband probe tone (f1 < fc).',
      },
      {
        definitionType: 'multi-tone-source',
        paramId: 'amp1V',
        recommendedValue: 1.0,
        unit: 'V',
        rationale: 'Reference input amplitude for direct gain reading.',
      },
      {
        definitionType: 'multi-tone-source',
        paramId: 'freq2Hz',
        recommendedValue: 400,
        unit: 'Hz',
        rationale: 'Stopband probe tone at exactly 2×fc (one octave above cutoff).',
      },
      {
        definitionType: 'multi-tone-source',
        paramId: 'amp2V',
        recommendedValue: 1.0,
        unit: 'V',
        rationale: 'Equal input amplitude makes stopband rejection obvious visually and spectrally.',
      },
      {
        definitionType: 'lowpass-filter',
        paramId: 'cutoffHz',
        recommendedValue: 200,
        unit: 'Hz',
        rationale: 'Sits neatly between 60 Hz (passband) and 400 Hz (stopband).',
      },
      {
        definitionType: 'lowpass-filter',
        paramId: 'order',
        recommendedValue: 4,
        unit: '—',
        rationale: 'Gives ~−24.1 dB suppression at 400 Hz (output drops from 1.0 V to ~0.062 V).',
      },
      {
        definitionType: 'lowpass-filter',
        paramId: 'topology',
        recommendedValue: 'butterworth',
        rationale: 'Matches the exact analytical Butterworth magnitude equation.',
      },
      {
        definitionType: 'spectrum-analyzer',
        paramId: 'spanHz',
        recommendedValue: 1000,
        unit: 'Hz',
        rationale: 'Frames both tones clearly in the 0–1000 Hz range.',
      },
    ],
    constructionSteps: [
      'Place Multi-Tone Source, Low-Pass Filter, Oscilloscope, and Spectrum Analyzer.',
      'Connect Multi-Tone Source (Out) → Low-Pass Filter (In).',
      'Connect Low-Pass Filter (Out) → Oscilloscope (CH1) and branch to Spectrum Analyzer (RF In).',
      'Optionally wire Multi-Tone Source (Out) → Oscilloscope (CH2) to observe high-frequency ripple removal.',
    ],
    procedureSteps: [
      'Set Multi-Tone Source (60 Hz @ 1 V, 400 Hz @ 1 V) and Low-Pass Filter (fc = 200 Hz, N = 4, Butterworth).',
      'Press Run and inspect Time Domain: notice the fast 400 Hz ripple disappears from the output, leaving a clean 60 Hz wave.',
      'Inspect Frequency Domain (dBV and Lin V): measure both 60 Hz and 400 Hz peaks.',
      'Experiment: sweep filter order N = 1, 2, 4, 8 and verify ~6 dB more attenuation per order at 400 Hz.',
      'Compare Butterworth against Chebyshev Type I and Bessel topologies to observe Q-scaling differences.',
    ],
    expectedObservations: [
      {
        id: 'exp7-obs-pass',
        title: 'Passband tone preserved near 1.0 V',
        expectation: 'At 60 Hz (0.3 fc), the 4th-order Butterworth response is virtually 0 dB (|H| ≈ 0.9999).',
      },
      {
        id: 'exp7-obs-stop',
        title: 'Stopband tone suppressed by ~24 dB',
        expectation: 'At 400 Hz (2 fc), the tone drops from 1.00 V to ≈ 0.062 V (−24.1 dB).',
        modelLimitNote: 'Chebyshev and Bessel options in the Virtual Lab use simplified biquad Q-scaling approximations rather than full analog prototype tables.',
      },
    ],
    measurementObjectives: [
      {
        id: 'exp7-m-f1',
        label: 'Passband Output Peak (f₁)',
        componentType: 'spectrum-analyzer',
        extractMeasured: (ctx) => {
          const spec = ctx.getOutputByType('spectrum-analyzer')?.spectrum;
          const f1 = readNumericParam(ctx.getComponentByType('multi-tone-source')?.params, 'freq1Hz', 60);
          return spec ? sampleSpectrumPeakAt(spec.freqs, spec.magLinear, f1, 12) : null;
        },
        unit: 'V',
        precision: 3,
        theoreticalFormula: 'A₁ · |H(f₁)| (Butterworth)',
        computeTheoretical: (ctx) => {
          const mt = ctx.getComponentByType('multi-tone-source')?.params;
          const lpf = ctx.getComponentByType('lowpass-filter')?.params;
          return (
            readNumericParam(mt, 'amp1V', 1) *
            butterworthGainMag(
              readNumericParam(mt, 'freq1Hz', 60),
              readNumericParam(lpf, 'cutoffHz', 200),
              readNumericParam(lpf, 'order', 4)
            )
          );
        },
        toleranceAbs: 0.08,
        toleranceRel: 0.08,
        discrepancyNote: 'Causal IIR startup transient and Hann windowing may shift steady-state FFT peak slightly.',
      },
      {
        id: 'exp7-m-f2',
        label: 'Stopband Output Peak (f₂)',
        componentType: 'spectrum-analyzer',
        extractMeasured: (ctx) => {
          const spec = ctx.getOutputByType('spectrum-analyzer')?.spectrum;
          const f2 = readNumericParam(ctx.getComponentByType('multi-tone-source')?.params, 'freq2Hz', 400);
          return spec ? sampleSpectrumPeakAt(spec.freqs, spec.magLinear, f2, 12) : null;
        },
        unit: 'V',
        precision: 3,
        theoreticalFormula: 'A₂ · |H(f₂)| (Butterworth)',
        computeTheoretical: (ctx) => {
          const mt = ctx.getComponentByType('multi-tone-source')?.params;
          const lpf = ctx.getComponentByType('lowpass-filter')?.params;
          return (
            readNumericParam(mt, 'amp2V', 1) *
            butterworthGainMag(
              readNumericParam(mt, 'freq2Hz', 400),
              readNumericParam(lpf, 'cutoffHz', 200),
              readNumericParam(lpf, 'order', 4)
            )
          );
        },
        toleranceAbs: 0.05,
        toleranceRel: 0.2,
        discrepancyNote: 'Small frequency warping near Nyquist occurs in bilinear-transformed digital biquads; minimal when fc ≪ fs/2.',
      },
      {
        id: 'exp7-m-atten-db',
        label: 'Stopband Gain at f₂',
        componentType: 'spectrum-analyzer',
        extractMeasured: (ctx) => {
          const spec = ctx.getOutputByType('spectrum-analyzer')?.spectrum;
          const mt = ctx.getComponentByType('multi-tone-source')?.params;
          if (!spec) return null;
          const f2 = readNumericParam(mt, 'freq2Hz', 400);
          const a2 = Math.max(1e-6, readNumericParam(mt, 'amp2V', 1));
          const outMag = sampleSpectrumPeakAt(spec.freqs, spec.magLinear, f2, 12);
          return 20 * Math.log10(Math.max(outMag / a2, 1e-6));
        },
        unit: 'dB',
        precision: 2,
        theoreticalFormula: '−10 log₁₀(1 + (f₂/fc)²ᴺ)',
        computeTheoretical: (ctx) => {
          const mt = ctx.getComponentByType('multi-tone-source')?.params;
          const lpf = ctx.getComponentByType('lowpass-filter')?.params;
          return butterworthGainDb(
            readNumericParam(mt, 'freq2Hz', 400),
            readNumericParam(lpf, 'cutoffHz', 200),
            readNumericParam(lpf, 'order', 4)
          );
        },
        toleranceAbs: 2.0,
        discrepancyNote: 'Compares exact Butterworth prototype formula with the cascaded digital biquad response.',
      },
    ],
    analysisNotes: [
      {
        factor: 'Causal Startup Transient',
        explanation: 'At t = 0, internal biquad delay registers start at zero, so the first ~10–15 ms show a gentle rise before reaching steady state.',
      },
      {
        factor: 'Filter Topology Approximations',
        explanation: 'Butterworth uses exact pole angles. Chebyshev Type I and Bessel modes in the numerical engine apply simplified Q scaling so students can compare peaking vs damping qualitatively.',
      },
    ],
    questions: [
      {
        id: 'exp7-q1',
        kind: 'numeric',
        category: 'analytical',
        prompt: 'What is the approximate stopband attenuation (in dB, negative value) of a 4th-order Butterworth LPF at f = 2fc (one octave above cutoff)?',
        expectedValue: -24.1,
        toleranceAbs: 1.0,
        unit: 'dB',
        hint: 'Compute −10 log₁₀(1 + 2⁸).',
        explanation: '−10 log₁₀(1 + 256) = −10 log₁₀(257) ≈ −24.10 dB (~6 dB per octave per order).',
      },
      {
        id: 'exp7-q2',
        kind: 'mcq',
        category: 'conceptual',
        prompt: 'Which filter trade-off increases when you raise Butterworth order from N = 2 to N = 8?',
        options: [
          'Stopband roll-off becomes flatter.',
          'Transition band sharpens, at the cost of stronger phase distortion and startup ringing.',
          'The −3 dB cutoff shifts to zero.',
          'Passband DC gain doubles.',
        ],
        correctIndex: 1,
        explanation: 'Higher-order filters steepen the roll-off (−20N dB/dec) while adding pole Q factor, group-delay variation, and longer causal transient settling.',
      },
    ],
    conclusionGuidance: {
      summaryPrompt: 'Compare your measured passband/stopband gains with Butterworth theory and describe how order N shaped the response.',
      keyTakeaways: [
        'Butterworth filters achieve −3 dB at fc and attenuate at −20N dB/decade in the stopband.',
        'Sharper selectivity introduces greater phase lag and longer transient settling.',
      ],
      placeholder: 'Record measured amplitudes and dB attenuation across different filter orders...',
    },
  },
];
