import type { VirtualLabExperimentDefinition } from '../../../types/virtualLabExperiments';
import {
  readBooleanParam,
  readNumericParam,
  readStringParam,
  sampleSpectrumPeakAt,
} from './measurementHelpers';

/**
 * Experiments 1–4: Fundamentals & Linear Analog Modulation.
 * All mathematical expectations match `src/features/virtual-lab/numericalEngine.ts`.
 */
export const ANALOG_EXPERIMENTS_PART_1: VirtualLabExperimentDefinition[] = [
  // ── Experiment 1: Signal Generation and Analysis ──────────────────
  {
    id: 'exp-01-signal-generation',
    number: 1,
    title: 'Signal Generation and Analysis',
    shortTitle: 'Signal Analysis',
    description:
      'Generate a sinusoidal test tone, inspect its waveform on a triggered oscilloscope, and verify amplitude, RMS power, and FFT spectral calibration.',
    engineeringProblem:
      'Before modulating or filtering a communication link, an engineer must verify the baseband test source in both time and frequency domains and relate peak voltage, RMS voltage, power, and spectral resolution.',
    category: 'fundamentals',
    difficulty: 'beginner',
    estimatedMinutes: 15,
    learningObjectives: [
      'Measure peak, peak-to-peak, RMS voltage, and normalized 1 Ω mean power from time-domain samples.',
      'Confirm the relationship Vrms = A / √2 and P = A² / 2 for a zero-DC sinusoid.',
      'Interpret single-sided FFT frequency bins, Δf resolution, and windowing effects.',
      'Observe how adding a DC offset shifts Vdc, RMS voltage, and the 0 Hz FFT bin.',
    ],
    prerequisites: ['Basic trigonometry and sinusoidal signal representation'],
    theorySections: [
      {
        heading: 'Time-Domain Signal Metrics',
        body: 'A single-tone baseband message signal with peak amplitude $A$, frequency $f_m$, phase offset $\\phi$, and DC component $V_{\\text{dc}}$ is defined as:',
        latexEquations: [
          'm(t) = A \\cos(2\\pi f_m t + \\phi) + V_{\\text{dc}}',
          'V_{\\text{rms}} = \\sqrt{\\frac{A^2}{2} + V_{\\text{dc}}^2}, \\qquad P = V_{\\text{rms}}^2 = \\frac{A^2}{2} + V_{\\text{dc}}^2',
        ],
      },
      {
        heading: 'Discrete Fourier Transform & Windowing',
        body: 'The Spectrum Analyzer computes a coherent-gain-compensated single-sided FFT over $N$ samples captured at rate $f_s$. A Hann window lowers sidelobes at the expense of a wider resolution bandwidth (RBW $\\approx 1.44\\,\\Delta f$).',
        latexEquations: ['\\Delta f = \\frac{f_s}{N}, \\qquad f_{\\text{Nyq}} = \\frac{f_s}{2}'],
      },
    ],
    requiredComponents: [
      {
        definitionType: 'sine-source',
        role: 'Message Generator',
        purpose: 'Produces the sinusoidal test tone m(t) with controllable frequency, amplitude, phase, and DC offset.',
        minCount: 1,
      },
      {
        definitionType: 'oscilloscope',
        role: 'Time-Domain Probe',
        purpose: 'Captures a triggered window of m(t) for waveform period and amplitude inspection.',
        minCount: 1,
      },
      {
        definitionType: 'spectrum-analyzer',
        role: 'FFT Analyzer',
        purpose: 'Computes the calibrated single-sided amplitude spectrum in dBV or linear peak volts.',
        minCount: 1,
      },
    ],
    expectedConnections: [
      {
        id: 'exp1-sig-scope',
        sourceType: 'sine-source',
        sourceTerminalId: 'out',
        targetType: 'oscilloscope',
        targetTerminalId: 'ch1',
        instruction: 'Wire Sine Generator (Out) → Oscilloscope (CH1).',
        signalNote: 'Baseband voltage waveform',
        required: true,
      },
      {
        id: 'exp1-sig-spec',
        sourceType: 'sine-source',
        sourceTerminalId: 'out',
        targetType: 'spectrum-analyzer',
        targetTerminalId: 'in',
        instruction: 'Wire Sine Generator (Out) → Spectrum Analyzer (RF In).',
        signalNote: 'Output branching feeds both instruments in parallel',
        required: true,
      },
    ],
    recommendedParameters: [
      {
        definitionType: 'sine-source',
        paramId: 'frequencyHz',
        recommendedValue: 100,
        unit: 'Hz',
        rationale: 'Fits 50 exact cycles in the default 0.5 s capture buffer (Δf = 2 Hz), minimizing spectral leakage.',
      },
      {
        definitionType: 'sine-source',
        paramId: 'amplitudeV',
        recommendedValue: 2.0,
        unit: 'V',
        rationale: 'Makes peak (2.0 V), Vpp (4.0 V), RMS (1.414 V), and power (2.0 V²) easy to check mentally.',
      },
      {
        definitionType: 'sine-source',
        paramId: 'dcOffsetV',
        recommendedValue: 0,
        unit: 'V',
        rationale: 'Start with a pure zero-mean sinusoid before exploring DC shift effects.',
      },
      {
        definitionType: 'oscilloscope',
        paramId: 'timebaseMsPerDiv',
        recommendedValue: 2.0,
        unit: 'ms/div',
        rationale: 'Displays 20 ms across 10 horizontal divisions (exactly 2 full periods of a 100 Hz wave).',
      },
      {
        definitionType: 'spectrum-analyzer',
        paramId: 'spanHz',
        recommendedValue: 500,
        unit: 'Hz',
        rationale: 'Zooms in on 0–500 Hz so the 100 Hz fundamental stands out clearly.',
      },
      {
        definitionType: 'spectrum-analyzer',
        paramId: 'windowFunction',
        recommendedValue: 'hann',
        rationale: 'Balances amplitude accuracy and sidelobe suppression across non-integer frequencies.',
      },
    ],
    constructionSteps: [
      'Open the Equipment Library and place a Sine Generator on the workbench.',
      'Place an Oscilloscope and a Spectrum Analyzer to the right of the generator.',
      'Click the Sine Generator output terminal (Out) and connect it to Oscilloscope CH1.',
      'Branch a second wire from Sine Generator (Out) to Spectrum Analyzer (RF In).',
    ],
    procedureSteps: [
      'Set the Sine Generator to 100 Hz, 2.0 V peak, 0° phase, and 0 V DC offset.',
      'Press Run to simulate the circuit and inspect the waveform on the Time Domain tab.',
      'Switch to Frequency Domain and toggle between dBV and Lin V to verify the 100 Hz peak height.',
      'Record RMS voltage, peak-to-peak voltage, and mean power from the Measurements tab.',
      'Experiment: change frequency to 103 Hz (non-integer bin) and compare Hann vs Rectangular window leakage.',
    ],
    expectedObservations: [
      {
        id: 'exp1-obs-time',
        title: 'Two clean cycles per 20 ms scope capture',
        expectation: 'At 100 Hz (T = 10 ms) and 2 ms/div, the 10-division window displays 2 complete cosine cycles oscillating between −2.0 V and +2.0 V.',
      },
      {
        id: 'exp1-obs-fft',
        title: 'Single calibrated spectral line at 100 Hz',
        expectation: 'In Lin V scale, the peak sits at 100 Hz with height ≈ 2.00 V (≈ +6.0 dBV peak reference).',
        modelLimitNote: 'A Hann window spreads energy into ±1 adjacent bins (~2 Hz apart) even at integer frequencies.',
      },
    ],
    measurementObjectives: [
      {
        id: 'exp1-m-peak',
        label: 'Peak Amplitude',
        componentType: 'sine-source',
        metricKey: 'peakAmplitudeV',
        unit: 'V',
        precision: 3,
        theoreticalFormula: '|V_dc| + A',
        computeTheoretical: (ctx) => {
          const p = ctx.getComponentByType('sine-source')?.params;
          return Math.abs(readNumericParam(p, 'dcOffsetV', 0)) + readNumericParam(p, 'amplitudeV', 2);
        },
        toleranceAbs: 0.02,
        discrepancyNote: 'Exact on uniform grid when at least one sample lands near a cosine crest.',
      },
      {
        id: 'exp1-m-rms',
        label: 'RMS Voltage',
        componentType: 'sine-source',
        metricKey: 'rmsV',
        unit: 'Vrms',
        precision: 3,
        theoreticalFormula: '√(A²/2 + V_dc²)',
        computeTheoretical: (ctx) => {
          const p = ctx.getComponentByType('sine-source')?.params;
          const a = readNumericParam(p, 'amplitudeV', 2);
          const dc = readNumericParam(p, 'dcOffsetV', 0);
          return Math.sqrt((a * a) / 2 + dc * dc);
        },
        toleranceAbs: 0.02,
        toleranceRel: 0.02,
        discrepancyNote: 'Finite-length non-integer cycles introduce tiny RMS bias (<1% for ≥4 cycles).',
      },
      {
        id: 'exp1-m-power',
        label: 'Mean Power (1 Ω)',
        componentType: 'sine-source',
        metricKey: 'meanPowerV2',
        unit: 'V²',
        precision: 3,
        theoreticalFormula: 'A²/2 + V_dc²',
        computeTheoretical: (ctx) => {
          const p = ctx.getComponentByType('sine-source')?.params;
          const a = readNumericParam(p, 'amplitudeV', 2);
          const dc = readNumericParam(p, 'dcOffsetV', 0);
          return (a * a) / 2 + dc * dc;
        },
        toleranceAbs: 0.05,
        toleranceRel: 0.03,
        discrepancyNote: 'Equals the mean square of discrete samples across the capture window.',
      },
      {
        id: 'exp1-m-freq',
        label: 'Dominant Frequency',
        componentType: 'spectrum-analyzer',
        metricKey: 'dominantFreqHz',
        unit: 'Hz',
        precision: 1,
        theoreticalFormula: 'f_m',
        computeTheoretical: (ctx) =>
          readNumericParam(ctx.getComponentByType('sine-source')?.params, 'frequencyHz', 100),
        toleranceAbs: 4.0,
        discrepancyNote: 'Quantized to the FFT bin spacing Δf = fs / N (typically 2 Hz).',
      },
      {
        id: 'exp1-m-fft-peak',
        label: 'FFT Peak Magnitude (f_m)',
        componentType: 'spectrum-analyzer',
        extractMeasured: (ctx) => {
          const spec = ctx.getOutputByType('spectrum-analyzer')?.spectrum;
          const fm = readNumericParam(ctx.getComponentByType('sine-source')?.params, 'frequencyHz', 100);
          return spec ? sampleSpectrumPeakAt(spec.freqs, spec.magLinear, fm, 12) : null;
        },
        unit: 'V',
        precision: 3,
        theoreticalFormula: 'A',
        computeTheoretical: (ctx) =>
          readNumericParam(ctx.getComponentByType('sine-source')?.params, 'amplitudeV', 2),
        toleranceAbs: 0.12,
        toleranceRel: 0.08,
        discrepancyNote: 'Scalloping loss with a window function can reduce off-bin peaks slightly below A.',
      },
    ],
    analysisNotes: [
      {
        factor: 'Finite Window & Spectral Leakage',
        explanation: 'When the capture duration does not hold an integer number of periods, energy leaks into neighboring bins. Hann/Hamming windows sharply suppress distant sidelobes.',
      },
      {
        factor: 'FFT Bin Spacing (Δf)',
        explanation: 'Measured dominant frequency is rounded to the nearest multiple of Δf = fs / N. For fs = 8192 Hz and N = 4096, Δf = 2.00 Hz.',
      },
    ],
    questions: [
      {
        id: 'exp1-q1',
        kind: 'numeric',
        category: 'analytical',
        prompt: 'For a zero-DC cosine with peak amplitude A = 2.0 V, what is its theoretical RMS voltage (in Vrms)?',
        expectedValue: 1.414,
        toleranceAbs: 0.02,
        unit: 'Vrms',
        hint: 'Use Vrms = A / √2.',
        explanation: 'For a pure sinusoid, Vrms = A / √2 = 2.0 / 1.4142 ≈ 1.414 Vrms.',
      },
      {
        id: 'exp1-q2',
        kind: 'mcq',
        category: 'conceptual',
        prompt: 'What happens to the total mean power P when a +1.0 V DC offset is added to a 2.0 V peak zero-mean cosine?',
        options: [
          'It stays at 2.0 V² because DC carries no AC information.',
          'It increases to 3.0 V² because orthogonal DC and AC powers add.',
          'It drops to 1.0 V² due to cancellation.',
          'It doubles to 4.0 V².',
        ],
        correctIndex: 1,
        explanation: 'DC and AC components are orthogonal over an integer number of cycles, so P = Vdc² + A²/2 = 1² + 2 = 3.0 V².',
      },
    ],
    conclusionGuidance: {
      summaryPrompt: 'Summarize how your measured time-domain metrics (peak, RMS, power) and FFT spectrum agreed with theory.',
      keyTakeaways: [
        'Mean power equals Vrms² and combines orthogonal DC and AC contributions.',
        'FFT peak amplitudes correspond to single-sided cosine peak volts when coherent-gain compensated.',
        'Finite buffer lengths quantize frequency readings to Δf = fs / N.',
      ],
      placeholder: 'Record your measured values vs theory and note any windowing/leakage effects you observed...',
    },
  },

  // ── Experiment 2: Conventional AM Modulation and Demodulation ────
  {
    id: 'exp-02-conventional-am',
    number: 2,
    title: 'Conventional AM Modulation and Demodulation',
    shortTitle: 'Conventional AM',
    description:
      'Construct a DSB-LC amplitude modulation link with a diode-RC envelope detector. Verify carrier/sideband amplitudes, modulation efficiency, and over-modulation distortion.',
    engineeringProblem:
      'Broadcast AM must allow inexpensive non-coherent receivers to recover audio using only a diode and RC network. How does the modulation index μ govern sideband power, efficiency, and envelope fidelity?',
    category: 'amplitude-modulation',
    difficulty: 'beginner',
    estimatedMinutes: 25,
    learningObjectives: [
      'Generate a conventional AM (DSB-LC) signal and identify its carrier and sideband frequencies.',
      'Relate carrier and sideband amplitudes to Ac and modulation index μ.',
      'Observe how a diode + RC envelope detector recovers the message and identify ripple vs diagonal clipping.',
      'Diagnose over-modulation distortion when μ > 1.0.',
    ],
    prerequisites: ['Experiment 1: Signal Generation and Analysis'],
    theorySections: [
      {
        heading: 'Conventional AM (DSB-LC) Waveform & Spectrum',
        body: 'In MogedLab’s AM Modulator, the incoming message is normalized by its peak amplitude so $\\mu$ directly sets the modulation depth:',
        latexEquations: [
          's(t) = A_c \\left[1 + \\mu\\, m_n(t)\\right] \\cos(2\\pi f_c t)',
          'P_t = \\frac{A_c^2}{2}\\left(1 + \\frac{\\mu^2}{2}\\right), \\qquad B_T = 2 f_m',
        ],
      },
      {
        heading: 'Sideband Amplitudes & Efficiency',
        body: 'For a single-tone message $m_n(t) = \\cos(2\\pi f_m t)$, the carrier has amplitude $A_c$, and the USB/LSB tones at $f_c \\pm f_m$ each have amplitude $\\mu A_c / 2$. Modulation efficiency $\\eta = \\frac{\\mu^2/2}{1+\\mu^2/2}$ reaches at most 33.3% at $\\mu = 1$.',
        latexEquations: [
          'V_{\\text{USB}} = V_{\\text{LSB}} = \\frac{\\mu A_c}{2}, \\qquad \\eta = \\frac{\\mu^2}{2 + \\mu^2}',
          '\\frac{1}{f_c} \\ll RC \\ll \\frac{1}{W} \\quad \\text{(ideal envelope tracking)}',
        ],
      },
    ],
    requiredComponents: [
      {
        definitionType: 'sine-source',
        role: 'Baseband Message',
        purpose: 'Provides the modulating tone m(t).',
        minCount: 1,
      },
      {
        definitionType: 'am-modulator',
        role: 'AM Transmitter',
        purpose: 'Produces DSB-LC passband output with adjustable carrier Ac, fc, and modulation index μ.',
        minCount: 1,
      },
      {
        definitionType: 'envelope-detector',
        role: 'Non-Coherent Receiver',
        purpose: 'Diode + RC discharge detector that tracks the positive AM envelope and blocks DC.',
        minCount: 1,
      },
      {
        definitionType: 'oscilloscope',
        role: 'Waveform Scope',
        purpose: 'Inspects the recovered baseband message (CH1) and compares it to the original source (CH2).',
        minCount: 1,
      },
      {
        definitionType: 'spectrum-analyzer',
        role: 'RF Spectrum Analyzer',
        purpose: 'Measures carrier and sideband peaks at fc and fc ± fm.',
        minCount: 1,
      },
    ],
    expectedConnections: [
      {
        id: 'exp2-msg-am',
        sourceType: 'sine-source',
        sourceTerminalId: 'out',
        targetType: 'am-modulator',
        targetTerminalId: 'message-in',
        instruction: 'Wire Sine Generator (Out) → AM Modulator (Msg).',
        required: true,
      },
      {
        id: 'exp2-am-env',
        sourceType: 'am-modulator',
        sourceTerminalId: 'rf-out',
        targetType: 'envelope-detector',
        targetTerminalId: 'in',
        instruction: 'Wire AM Modulator (Out) → Envelope Detector (RF In).',
        required: true,
      },
      {
        id: 'exp2-env-scope',
        sourceType: 'envelope-detector',
        sourceTerminalId: 'out',
        targetType: 'oscilloscope',
        targetTerminalId: 'ch1',
        instruction: 'Wire Envelope Detector (Msg Out) → Oscilloscope (CH1).',
        required: true,
      },
      {
        id: 'exp2-msg-scope2',
        sourceType: 'sine-source',
        sourceTerminalId: 'out',
        targetType: 'oscilloscope',
        targetTerminalId: 'ch2',
        instruction: 'Optional: Wire Sine Generator (Out) → Oscilloscope (CH2) to compare original vs recovered wave.',
        required: false,
      },
      {
        id: 'exp2-am-spec',
        sourceType: 'am-modulator',
        sourceTerminalId: 'rf-out',
        targetType: 'spectrum-analyzer',
        targetTerminalId: 'in',
        instruction: 'Wire AM Modulator (Out) → Spectrum Analyzer (RF In).',
        required: true,
      },
    ],
    recommendedParameters: [
      {
        definitionType: 'sine-source',
        paramId: 'frequencyHz',
        recommendedValue: 50,
        unit: 'Hz',
        rationale: 'Cleanly separated from the 1000 Hz carrier (fc / fm = 20).',
      },
      {
        definitionType: 'sine-source',
        paramId: 'amplitudeV',
        recommendedValue: 1.0,
        unit: 'V',
        rationale: 'Standard 1 V baseband reference tone.',
      },
      {
        definitionType: 'am-modulator',
        paramId: 'carrierFreqHz',
        recommendedValue: 1000,
        unit: 'Hz',
        rationale: 'Leaves ample margin below the 4096 Hz Nyquist limit.',
      },
      {
        definitionType: 'am-modulator',
        paramId: 'modulationIndex',
        recommendedValue: 0.7,
        unit: '—',
        rationale: 'High modulation depth without over-modulation distortion (μ < 1).',
      },
      {
        definitionType: 'am-modulator',
        paramId: 'carrierAmplitudeV',
        recommendedValue: 2.0,
        unit: 'V',
        rationale: 'Yields clear 2.0 V carrier and 0.70 V sideband FFT peaks.',
      },
      {
        definitionType: 'envelope-detector',
        paramId: 'rcTimeConstantMs',
        recommendedValue: 2.5,
        unit: 'ms',
        rationale: 'Sits between 1/fc (1 ms) and 1/(2πfm) (3.18 ms) to track the envelope cleanly.',
      },
      {
        definitionType: 'envelope-detector',
        paramId: 'removeDc',
        recommendedValue: true,
        rationale: 'Blocks the carrier DC pedestal so the recovered AC tone centers near 0 V.',
      },
      {
        definitionType: 'oscilloscope',
        paramId: 'timebaseMsPerDiv',
        recommendedValue: 4.0,
        unit: 'ms/div',
        rationale: 'Shows 2 cycles of the 50 Hz message across 40 ms.',
      },
      {
        definitionType: 'spectrum-analyzer',
        paramId: 'spanHz',
        recommendedValue: 2000,
        unit: 'Hz',
        rationale: 'Frames the full AM spectrum around 1000 Hz.',
      },
    ],
    constructionSteps: [
      'Place Sine Generator, AM Modulator, Envelope Detector, Oscilloscope, and Spectrum Analyzer.',
      'Connect Sine Generator (Out) → AM Modulator (Msg).',
      'Connect AM Modulator (Out) → Envelope Detector (RF In) → Oscilloscope (CH1).',
      'Branch AM Modulator (Out) → Spectrum Analyzer (RF In).',
      'Optionally connect Sine Generator (Out) → Oscilloscope (CH2) for direct visual comparison.',
    ],
    procedureSteps: [
      'Verify the recommended parameters (fm = 50 Hz, fc = 1000 Hz, Ac = 2.0 V, μ = 0.7, RC = 2.5 ms).',
      'Run the simulation and inspect the Spectrum Analyzer (switch to Lin V) to measure peaks at 950, 1000, and 1050 Hz.',
      'Inspect the AM Modulator node on Time Domain to observe the envelope shape.',
      'Inspect the Envelope Detector output on Time Domain to check ripple and DC removal.',
      'Experiment: raise μ to 1.3 and re-run to observe envelope reversal and the over-modulation warning.',
    ],
    expectedObservations: [
      {
        id: 'exp2-obs-spec',
        title: 'Symmetric carrier + sideband triad',
        expectation: 'FFT displays a 2.00 V carrier at 1000 Hz flanked by equal 0.70 V sidebands at 950 Hz and 1050 Hz.',
      },
      {
        id: 'exp2-obs-env',
        title: 'Recovered 50 Hz tone with mild carrier ripple',
        expectation: 'Envelope Detector outputs a 50 Hz waveform with small tooth-shaped ripple because RC = 2.5 ms discharges slightly between 1 ms carrier crests.',
        modelLimitNote: 'Increasing RC above ~4 ms suppresses ripple further but causes diagonal clipping on steep falling slopes.',
      },
    ],
    measurementObjectives: [
      {
        id: 'exp2-m-carrier',
        label: 'Carrier Peak (fc)',
        componentType: 'spectrum-analyzer',
        extractMeasured: (ctx) => {
          const spec = ctx.getOutputByType('spectrum-analyzer')?.spectrum;
          const fc = readNumericParam(ctx.getComponentByType('am-modulator')?.params, 'carrierFreqHz', 1000);
          return spec ? sampleSpectrumPeakAt(spec.freqs, spec.magLinear, fc, 14) : null;
        },
        unit: 'V',
        precision: 3,
        theoreticalFormula: 'Ac (when carrier injected)',
        computeTheoretical: (ctx) => {
          const p = ctx.getComponentByType('am-modulator')?.params;
          return readBooleanParam(p, 'injectCarrier', true) ? readNumericParam(p, 'carrierAmplitudeV', 2) : 0;
        },
        toleranceAbs: 0.15,
        toleranceRel: 0.08,
        discrepancyNote: 'Hann window scalloping and bin spacing slightly affect measured FFT line peaks.',
      },
      {
        id: 'exp2-m-usb',
        label: 'Upper Sideband Peak (fc + fm)',
        componentType: 'spectrum-analyzer',
        extractMeasured: (ctx) => {
          const spec = ctx.getOutputByType('spectrum-analyzer')?.spectrum;
          const fc = readNumericParam(ctx.getComponentByType('am-modulator')?.params, 'carrierFreqHz', 1000);
          const fm = readNumericParam(ctx.getComponentByType('sine-source')?.params, 'frequencyHz', 50);
          return spec ? sampleSpectrumPeakAt(spec.freqs, spec.magLinear, fc + fm, 14) : null;
        },
        unit: 'V',
        precision: 3,
        theoreticalFormula: 'μ · Ac / 2',
        computeTheoretical: (ctx) => {
          const amP = ctx.getComponentByType('am-modulator')?.params;
          return (readNumericParam(amP, 'modulationIndex', 0.7) * readNumericParam(amP, 'carrierAmplitudeV', 2)) / 2;
        },
        toleranceAbs: 0.1,
        toleranceRel: 0.1,
        discrepancyNote: 'In the AM model, m(t) is normalized to unit peak so sideband height depends solely on μ and Ac.',
      },
      {
        id: 'exp2-m-power',
        label: 'Total AM Mean Power',
        componentType: 'am-modulator',
        metricKey: 'meanPowerV2',
        unit: 'V²',
        precision: 3,
        theoreticalFormula: '(Ac²/2)(1 + μ²/2)',
        computeTheoretical: (ctx) => {
          const p = ctx.getComponentByType('am-modulator')?.params;
          const ac = readNumericParam(p, 'carrierAmplitudeV', 2);
          const mu = readNumericParam(p, 'modulationIndex', 0.7);
          const inject = readBooleanParam(p, 'injectCarrier', true);
          return (ac * ac / 2) * ((inject ? 1 : 0) + (mu * mu) / 2);
        },
        toleranceAbs: 0.1,
        toleranceRel: 0.05,
        discrepancyNote: 'Close match for integer carrier/message cycles.',
      },
      {
        id: 'exp2-m-bw',
        label: 'Occupied Bandwidth (99%)',
        componentType: 'am-modulator',
        metricKey: 'occupiedBandwidthHz',
        unit: 'Hz',
        precision: 1,
        theoreticalFormula: '2 · fm',
        computeTheoretical: (ctx) =>
          2 * readNumericParam(ctx.getComponentByType('sine-source')?.params, 'frequencyHz', 50),
        toleranceAbs: 14,
        discrepancyNote: '99% cumulative power spans from fc−fm to fc+fm plus a small margin for Hann window main-lobe width.',
      },
      {
        id: 'exp2-m-det-freq',
        label: 'Recovered Message Freq',
        componentType: 'envelope-detector',
        metricKey: 'dominantFreqHz',
        unit: 'Hz',
        precision: 1,
        theoreticalFormula: 'fm',
        computeTheoretical: (ctx) =>
          readNumericParam(ctx.getComponentByType('sine-source')?.params, 'frequencyHz', 50),
        toleranceAbs: 4,
        discrepancyNote: 'When μ > 1.0 (over-modulation), envelope folding shifts dominant energy to 2fm.',
      },
    ],
    analysisNotes: [
      {
        factor: 'Carrier Power Overhead',
        explanation: 'At μ = 0.7, total power is 2.49 V², yet 2.00 V² (80.3%) resides in the unmodulated carrier that carries zero information.',
      },
      {
        factor: 'Diode + RC Non-Idealities',
        explanation: 'Because the detector uses a physical RC decay model, small τ produces sawtooth carrier ripple while overly large τ introduces diagonal clipping during rapid downward swings.',
      },
    ],
    questions: [
      {
        id: 'exp2-q1',
        kind: 'numeric',
        category: 'analytical',
        prompt: 'With Ac = 2.0 V and μ = 0.7, what is the theoretical amplitude (in V) of the upper sideband tone at fc + fm?',
        expectedValue: 0.7,
        toleranceAbs: 0.03,
        unit: 'V',
        hint: 'Use V_USB = (μ · Ac) / 2.',
        explanation: 'Each sideband has peak amplitude μAc / 2 = (0.7 × 2.0) / 2 = 0.70 V.',
      },
      {
        id: 'exp2-q2',
        kind: 'mcq',
        category: 'conceptual',
        prompt: 'Why does conventional AM fail to recover cleanly with an envelope detector when μ > 1.0?',
        options: [
          'The carrier frequency doubles.',
          'The envelope crosses zero and reverses phase, so the diode rectifies the folded magnitude.',
          'The sidebands vanish from the spectrum.',
          'The FFT sample rate drops below Nyquist.',
        ],
        correctIndex: 1,
        explanation: 'When 1 + μ·m_n(t) < 0, the carrier flips phase by 180° and the positive envelope folds upward, creating severe harmonic distortion.',
      },
    ],
    conclusionGuidance: {
      summaryPrompt: 'Explain the power-efficiency trade-off of conventional AM and how μ and RC affected your recovered waveform.',
      keyTakeaways: [
        'Conventional AM keeps receiver hardware simple at the cost of carrier power overhead (η ≤ 33.3% for a single tone).',
        'Transmission bandwidth is BT = 2fm regardless of modulation depth μ.',
        'Proper RC selection satisfies 1/fc ≪ RC ≪ 1/(2πfm) to minimize ripple and diagonal clipping.',
      ],
      placeholder: 'Summarize your carrier/sideband measurements, efficiency calculation, and envelope detector behavior...',
    },
  },

  // ── Experiment 3: DSB-SC Modulation and Coherent Detection ────────
  {
    id: 'exp-03-dsb-sc',
    number: 3,
    title: 'DSB-SC Modulation and Coherent Detection',
    shortTitle: 'DSB-SC & Coherent',
    description:
      'Build a balanced product modulator that suppresses the carrier tone, recover the message synchronously, and quantify cos(Δφ) phase-error attenuation.',
    engineeringProblem:
      'Since the AM carrier carries no information, suppressing it reaches 100% power efficiency—but how can a receiver demodulate a signal whose envelope no longer matches m(t)?',
    category: 'amplitude-modulation',
    difficulty: 'intermediate',
    estimatedMinutes: 25,
    learningObjectives: [
      'Confirm carrier suppression in the DSB-SC FFT spectrum.',
      'Recover baseband amplitude accurately using a synchronous (product) detector.',
      'Verify the cos(Δφ) attenuation law when the local oscillator has a phase error.',
      'Observe frequency-offset beating when f_LO ≠ f_c.',
    ],
    prerequisites: ['Experiment 2: Conventional AM Modulation and Demodulation'],
    theorySections: [
      {
        heading: 'Balanced Product Modulation',
        body: 'Unlike conventional AM, the DSB-SC modulator multiplies the unnormalized message $m(t)$ directly by a unit-amplitude carrier scaled by $A_c$:',
        latexEquations: [
          's(t) = A_c\\, m(t) \\cos(2\\pi f_c t)',
          'V_{\\text{USB}} = V_{\\text{LSB}} = \\frac{A_c A_m}{2}, \\qquad P_t = \\frac{A_c^2 A_m^2}{4}',
        ],
      },
      {
        heading: 'Coherent (Synchronous) Recovery',
        body: 'The Coherent Detector multiplies by $2\\cos(2\\pi f_{\\text{LO}} t + \\Delta\\phi)$ and low-pass filters out the $2f_c$ term. When $f_{\\text{LO}} = f_c$:',
        latexEquations: [
          'y(t) = 2 s(t)\\cos(2\\pi f_c t + \\Delta\\phi) \\xrightarrow{\\text{LPF}} A_c\\, m(t)\\cos(\\Delta\\phi)',
        ],
      },
    ],
    requiredComponents: [
      {
        definitionType: 'sine-source',
        role: 'Message Source',
        purpose: 'Generates the unnormalized baseband signal m(t).',
        minCount: 1,
      },
      {
        definitionType: 'dsb-sc-modulator',
        role: 'Product Modulator',
        purpose: 'Forms s(t) = Ac·m(t)·cos(2πfct) with no discrete carrier tone.',
        minCount: 1,
      },
      {
        definitionType: 'coherent-demodulator',
        role: 'Synchronous Detector',
        purpose: 'Multiplies by 2·LO(t) and filters via a 4th-order Butterworth LPF.',
        minCount: 1,
      },
      {
        definitionType: 'oscilloscope',
        role: 'Scope',
        purpose: 'Compares recovered output (CH1) with original message (CH2).',
        minCount: 1,
      },
      {
        definitionType: 'spectrum-analyzer',
        role: 'FFT Analyzer',
        purpose: 'Verifies absent carrier at fc and symmetric sidebands at fc ± fm.',
        minCount: 1,
      },
    ],
    expectedConnections: [
      {
        id: 'exp3-msg-mod',
        sourceType: 'sine-source',
        sourceTerminalId: 'out',
        targetType: 'dsb-sc-modulator',
        targetTerminalId: 'message-in',
        instruction: 'Wire Sine Generator (Out) → DSB-SC Modulator (Msg).',
        required: true,
      },
      {
        id: 'exp3-mod-demod',
        sourceType: 'dsb-sc-modulator',
        sourceTerminalId: 'rf-out',
        targetType: 'coherent-demodulator',
        targetTerminalId: 'rf-in',
        instruction: 'Wire DSB-SC Modulator (Out) → Coherent Detector (RF In).',
        required: true,
      },
      {
        id: 'exp3-demod-scope',
        sourceType: 'coherent-demodulator',
        sourceTerminalId: 'out',
        targetType: 'oscilloscope',
        targetTerminalId: 'ch1',
        instruction: 'Wire Coherent Detector (Out) → Oscilloscope (CH1).',
        required: true,
      },
      {
        id: 'exp3-msg-scope2',
        sourceType: 'sine-source',
        sourceTerminalId: 'out',
        targetType: 'oscilloscope',
        targetTerminalId: 'ch2',
        instruction: 'Optional: Wire Sine Generator (Out) → Oscilloscope (CH2).',
        required: false,
      },
      {
        id: 'exp3-mod-spec',
        sourceType: 'dsb-sc-modulator',
        sourceTerminalId: 'rf-out',
        targetType: 'spectrum-analyzer',
        targetTerminalId: 'in',
        instruction: 'Wire DSB-SC Modulator (Out) → Spectrum Analyzer (RF In).',
        required: true,
      },
    ],
    recommendedParameters: [
      {
        definitionType: 'sine-source',
        paramId: 'frequencyHz',
        recommendedValue: 50,
        unit: 'Hz',
        rationale: 'Clear separation around the 1000 Hz suppressed carrier.',
      },
      {
        definitionType: 'sine-source',
        paramId: 'amplitudeV',
        recommendedValue: 1.0,
        unit: 'V',
        rationale: 'DSB-SC uses raw amplitude, so 1.0 V simplifies checking Ac·Am/2.',
      },
      {
        definitionType: 'dsb-sc-modulator',
        paramId: 'carrierFreqHz',
        recommendedValue: 1000,
        unit: 'Hz',
        rationale: 'Matches the receiver LO frequency for coherent lock.',
      },
      {
        definitionType: 'dsb-sc-modulator',
        paramId: 'carrierAmplitudeV',
        recommendedValue: 1.5,
        unit: 'V',
        rationale: 'Produces 0.75 V sidebands and 1.50 V recovered baseband peak.',
      },
      {
        definitionType: 'coherent-demodulator',
        paramId: 'loFreqHz',
        recommendedValue: 1000,
        unit: 'Hz',
        rationale: 'Must match carrier fc to prevent low-frequency beating.',
      },
      {
        definitionType: 'coherent-demodulator',
        paramId: 'loPhaseDeg',
        recommendedValue: 0,
        unit: 'deg',
        rationale: 'Start in perfect phase alignment (cos 0° = 1), then test 60° and 90°.',
      },
      {
        definitionType: 'coherent-demodulator',
        paramId: 'lpfCutoffHz',
        recommendedValue: 200,
        unit: 'Hz',
        rationale: 'Passes 50 Hz message with negligible attenuation while suppressing the 2000 Hz sum product.',
      },
    ],
    constructionSteps: [
      'Place Sine Generator, DSB-SC Modulator, Coherent Detector, Oscilloscope, and Spectrum Analyzer.',
      'Connect Sine Generator (Out) → DSB-SC Modulator (Msg).',
      'Connect DSB-SC Modulator (Out) → Coherent Detector (RF In) → Oscilloscope (CH1).',
      'Branch DSB-SC Modulator (Out) → Spectrum Analyzer (RF In).',
    ],
    procedureSteps: [
      'Configure the blocks using the recommended values (Δφ = 0°) and press Run.',
      'Check the Spectrum Analyzer (Lin V): verify the carrier at 1000 Hz is suppressed (~0 V) while sidebands sit at 950 Hz and 1050 Hz.',
      'Check the Coherent Detector output peak/RMS vs theoretical Ac·Am = 1.50 V.',
      'Set LO Phase Error to 60° and re-run; verify output amplitude drops by half (cos 60° = 0.5).',
      'Set LO Phase Error to 90° to observe the quadrature null, then try f_LO = 1005 Hz to see beating.',
    ],
    expectedObservations: [
      {
        id: 'exp3-obs-null',
        title: 'Suppressed carrier notch at 1000 Hz',
        expectation: 'Only two equal peaks appear at 950 Hz and 1050 Hz (each 0.75 V); energy at 1000 Hz is near zero.',
      },
      {
        id: 'exp3-obs-phase',
        title: 'Quadrature null at Δφ = 90°',
        expectation: 'Output scales strictly as cos(Δφ) and collapses to near zero at 90°.',
        modelLimitNote: 'The post-detection 4th-order Butterworth LPF exhibits a brief causal startup transient in the first ~10 ms.',
      },
    ],
    measurementObjectives: [
      {
        id: 'exp3-m-carrier',
        label: 'Carrier Tone at fc (Suppressed)',
        componentType: 'spectrum-analyzer',
        extractMeasured: (ctx) => {
          const spec = ctx.getOutputByType('spectrum-analyzer')?.spectrum;
          const fc = readNumericParam(ctx.getComponentByType('dsb-sc-modulator')?.params, 'carrierFreqHz', 1000);
          return spec ? sampleSpectrumPeakAt(spec.freqs, spec.magLinear, fc, 6) : null;
        },
        unit: 'V',
        precision: 3,
        theoreticalFormula: '0 (suppressed)',
        computeTheoretical: () => 0,
        toleranceAbs: 0.05,
        discrepancyNote: 'Tiny residual (<0.02 V) can come from Hann window sidelobes overlapping from fc ± fm.',
      },
      {
        id: 'exp3-m-sb',
        label: 'Upper Sideband Peak (fc + fm)',
        componentType: 'spectrum-analyzer',
        extractMeasured: (ctx) => {
          const spec = ctx.getOutputByType('spectrum-analyzer')?.spectrum;
          const fc = readNumericParam(ctx.getComponentByType('dsb-sc-modulator')?.params, 'carrierFreqHz', 1000);
          const fm = readNumericParam(ctx.getComponentByType('sine-source')?.params, 'frequencyHz', 50);
          return spec ? sampleSpectrumPeakAt(spec.freqs, spec.magLinear, fc + fm, 12) : null;
        },
        unit: 'V',
        precision: 3,
        theoreticalFormula: 'Ac · Am / 2',
        computeTheoretical: (ctx) => {
          const ac = readNumericParam(ctx.getComponentByType('dsb-sc-modulator')?.params, 'carrierAmplitudeV', 1.5);
          const am = readNumericParam(ctx.getComponentByType('sine-source')?.params, 'amplitudeV', 1.0);
          return (ac * am) / 2;
        },
        toleranceAbs: 0.08,
        toleranceRel: 0.08,
        discrepancyNote: 'Exact product modulation preserves unnormalized message scaling.',
      },
      {
        id: 'exp3-m-power',
        label: 'DSB-SC Mean Power',
        componentType: 'dsb-sc-modulator',
        metricKey: 'meanPowerV2',
        unit: 'V²',
        precision: 4,
        theoreticalFormula: 'Ac² · Am² / 4',
        computeTheoretical: (ctx) => {
          const ac = readNumericParam(ctx.getComponentByType('dsb-sc-modulator')?.params, 'carrierAmplitudeV', 1.5);
          const am = readNumericParam(ctx.getComponentByType('sine-source')?.params, 'amplitudeV', 1.0);
          return (ac * ac * am * am) / 4;
        },
        toleranceAbs: 0.04,
        toleranceRel: 0.05,
        discrepancyNote: '100% of transmitted power resides in the two information-bearing sidebands.',
      },
      {
        id: 'exp3-m-rec-amp',
        label: 'Recovered Baseband Peak (FFT)',
        componentType: 'coherent-demodulator',
        extractMeasured: (ctx) => {
          const node = ctx.getOutputByType('coherent-demodulator');
          const fm = readNumericParam(ctx.getComponentByType('sine-source')?.params, 'frequencyHz', 50);
          return node ? sampleSpectrumPeakAt(node.spectrum.freqs, node.spectrum.magLinear, fm, 10) : null;
        },
        unit: 'V',
        precision: 3,
        theoreticalFormula: 'Ac · Am · |cos(Δφ)|',
        computeTheoretical: (ctx) => {
          const ac = readNumericParam(ctx.getComponentByType('dsb-sc-modulator')?.params, 'carrierAmplitudeV', 1.5);
          const am = readNumericParam(ctx.getComponentByType('sine-source')?.params, 'amplitudeV', 1.0);
          const dphi = readNumericParam(ctx.getComponentByType('coherent-demodulator')?.params, 'loPhaseDeg', 0);
          const modPhi = readNumericParam(ctx.getComponentByType('dsb-sc-modulator')?.params, 'carrierPhaseDeg', 0);
          return ac * am * Math.abs(Math.cos(((dphi - modPhi) * Math.PI) / 180));
        },
        toleranceAbs: 0.12,
        toleranceRel: 0.08,
        discrepancyNote: 'Causal LPF startup transient slightly attenuates the windowed FFT estimate near 50 Hz.',
      },
    ],
    analysisNotes: [
      {
        factor: 'Phase Synchronization Sensitivity',
        explanation: 'Coherent detection requires a phase-locked LO (e.g., Costas loop in real radios). A phase error Δφ scales output by cos(Δφ), causing total loss at 90°.',
      },
      {
        factor: 'Filter Startup Transient',
        explanation: 'The detector’s 4th-order Butterworth LPF starts from zero state, creating a short transient before settling to steady-state amplitude.',
      },
    ],
    questions: [
      {
        id: 'exp3-q1',
        kind: 'numeric',
        category: 'analytical',
        prompt: 'If the coherent detector recovers 1.50 V at Δφ = 0°, what peak voltage (in V) does it recover when LO phase error is Δφ = 60°?',
        expectedValue: 0.75,
        toleranceAbs: 0.03,
        unit: 'V',
        hint: 'Multiply by cos(60°).',
        explanation: 'Output amplitude scales by cos(60°) = 0.5, yielding 1.50 × 0.5 = 0.75 V.',
      },
      {
        id: 'exp3-q2',
        kind: 'mcq',
        category: 'conceptual',
        prompt: 'Why is an envelope detector unsuitable for demodulating a DSB-SC signal?',
        options: [
          'DSB-SC occupies twice the bandwidth of AM.',
          'Without a carrier pedestal, the signal envelope equals |m(t)| and loses sign information.',
          'DSB-SC has a constant envelope.',
          'The local oscillator cancels the sidebands.',
        ],
        correctIndex: 1,
        explanation: 'DSB-SC undergoes a 180° carrier phase reversal every time m(t) crosses zero, so its envelope is proportional to |m(t)| instead of m(t).',
      },
    ],
    conclusionGuidance: {
      summaryPrompt: 'Compare DSB-SC power efficiency and receiver complexity against conventional AM using your measurements.',
      keyTakeaways: [
        'Suppressing the carrier achieves 100% power efficiency while maintaining BT = 2fm.',
        'Synchronous detection recovers m(t) scaled by cos(Δφ), making phase/frequency lock essential.',
      ],
      placeholder: 'Document your sideband amplitudes, carrier suppression level, and phase-error observations...',
    },
  },

  // ── Experiment 4: Single-Sideband Modulation ──────────────────────
  {
    id: 'exp-04-ssb',
    number: 4,
    title: 'Single-Sideband Modulation',
    shortTitle: 'SSB (USB/LSB)',
    description:
      'Generate USB and LSB signals via Hilbert phasing or sideband filtering, confirm unwanted-sideband suppression, and demodulate coherently.',
    engineeringProblem:
      'DSB-SC eliminates carrier overhead, yet its two sidebands carry identical redundant information. How can we transmit only half the bandwidth while keeping full message recoverability?',
    category: 'amplitude-modulation',
    difficulty: 'intermediate',
    estimatedMinutes: 25,
    learningObjectives: [
      'Generate Upper Sideband (USB) and Lower Sideband (LSB) signals.',
      'Compare Hilbert phasing vs frequency-domain sideband filter methods.',
      'Verify suppression of both the carrier and the unwanted sideband.',
      'Recover the original message with a coherent detector and compare power/bandwidth against DSB-SC.',
    ],
    prerequisites: ['Experiment 3: DSB-SC Modulation and Coherent Detection'],
    theorySections: [
      {
        heading: 'Hilbert Phasing SSB Formulation',
        body: 'Using the Hilbert transform $\\hat{m}(t)$, the phasing method cancels one sideband by constructive/destructive quadrature interference:',
        latexEquations: [
          's_{\\text{USB}}(t) = A_c\\big[m(t)\\cos(2\\pi f_c t) - \\hat{m}(t)\\sin(2\\pi f_c t)\\big]',
          's_{\\text{LSB}}(t) = A_c\\big[m(t)\\cos(2\\pi f_c t) + \\hat{m}(t)\\sin(2\\pi f_c t)\\big]',
        ],
      },
      {
        heading: 'Single-Tone Spectrum & Bandwidth',
        body: 'For $m(t) = A_m\\cos(2\\pi f_m t)$ with $\\hat{m}(t) = A_m\\sin(2\\pi f_m t)$, USB yields a single tone $A_c A_m\\cos(2\\pi(f_c+f_m)t)$ and LSB yields $A_c A_m\\cos(2\\pi(f_c-f_m)t)$. For a general message of bandwidth $W$, SSB requires only $B_T = W$ (half of AM/DSB-SC).',
        latexEquations: ['P_{\\text{SSB}} = \\frac{(A_c A_m)^2}{2}, \\qquad B_{T,\\text{SSB}} = W'],
      },
    ],
    requiredComponents: [
      {
        definitionType: 'sine-source',
        role: 'Message Generator',
        purpose: 'Generates the baseband tone m(t) (try Multi-Tone Source afterward to inspect sideband bandwidth).',
        minCount: 1,
      },
      {
        definitionType: 'ssb-modulator',
        role: 'SSB Modulator',
        purpose: 'Selects USB or LSB via Hilbert phasing or FFT sideband filtering.',
        minCount: 1,
      },
      {
        definitionType: 'coherent-demodulator',
        role: 'Coherent Detector',
        purpose: 'Shifts the single sideband back to baseband using 2·LO(t) and LPF.',
        minCount: 1,
      },
      {
        definitionType: 'oscilloscope',
        role: 'Scope',
        purpose: 'Displays the recovered baseband tone.',
        minCount: 1,
      },
      {
        definitionType: 'spectrum-analyzer',
        role: 'FFT Analyzer',
        purpose: 'Verifies presence of the desired sideband and suppression of the unwanted one.',
        minCount: 1,
      },
    ],
    expectedConnections: [
      {
        id: 'exp4-msg-ssb',
        sourceType: 'sine-source',
        sourceTerminalId: 'out',
        targetType: 'ssb-modulator',
        targetTerminalId: 'message-in',
        instruction: 'Wire Sine Generator (Out) → SSB Modulator (Msg).',
        required: true,
      },
      {
        id: 'exp4-ssb-demod',
        sourceType: 'ssb-modulator',
        sourceTerminalId: 'rf-out',
        targetType: 'coherent-demodulator',
        targetTerminalId: 'rf-in',
        instruction: 'Wire SSB Modulator (Out) → Coherent Detector (RF In).',
        required: true,
      },
      {
        id: 'exp4-demod-scope',
        sourceType: 'coherent-demodulator',
        sourceTerminalId: 'out',
        targetType: 'oscilloscope',
        targetTerminalId: 'ch1',
        instruction: 'Wire Coherent Detector (Out) → Oscilloscope (CH1).',
        required: true,
      },
      {
        id: 'exp4-ssb-spec',
        sourceType: 'ssb-modulator',
        sourceTerminalId: 'rf-out',
        targetType: 'spectrum-analyzer',
        targetTerminalId: 'in',
        instruction: 'Wire SSB Modulator (Out) → Spectrum Analyzer (RF In).',
        required: true,
      },
    ],
    recommendedParameters: [
      {
        definitionType: 'sine-source',
        paramId: 'frequencyHz',
        recommendedValue: 80,
        unit: 'Hz',
        rationale: 'Produces 40 exact cycles in 0.5 s, minimizing discrete Hilbert edge ripple.',
      },
      {
        definitionType: 'sine-source',
        paramId: 'amplitudeV',
        recommendedValue: 1.0,
        unit: 'V',
        rationale: 'Unit baseband reference.',
      },
      {
        definitionType: 'ssb-modulator',
        paramId: 'sideband',
        recommendedValue: 'usb',
        rationale: 'Start with Upper Sideband (1280 Hz), then switch to LSB (1120 Hz).',
      },
      {
        definitionType: 'ssb-modulator',
        paramId: 'implementation',
        recommendedValue: 'phasing',
        rationale: 'Observe FFT discrete Hilbert transform phasing before comparing with Sideband Filter mode.',
      },
      {
        definitionType: 'ssb-modulator',
        paramId: 'carrierFreqHz',
        recommendedValue: 1200,
        unit: 'Hz',
        rationale: 'Clear margin below Nyquist.',
      },
      {
        definitionType: 'ssb-modulator',
        paramId: 'carrierAmplitudeV',
        recommendedValue: 1.0,
        unit: 'V',
        rationale: 'Produces a 1.0 V single-tone RF output and 1.0 V recovered baseband signal.',
      },
      {
        definitionType: 'coherent-demodulator',
        paramId: 'loFreqHz',
        recommendedValue: 1200,
        unit: 'Hz',
        rationale: 'Aligned to the SSB carrier reference frequency.',
      },
      {
        definitionType: 'coherent-demodulator',
        paramId: 'lpfCutoffHz',
        recommendedValue: 250,
        unit: 'Hz',
        rationale: 'Passes 80 Hz cleanly while blocking 2480 Hz mixer images.',
      },
      {
        definitionType: 'spectrum-analyzer',
        paramId: 'spanHz',
        recommendedValue: 2500,
        unit: 'Hz',
        rationale: 'Displays both sideband positions around 1200 Hz.',
      },
    ],
    constructionSteps: [
      'Place Sine Generator, SSB Modulator, Coherent Detector, Oscilloscope, and Spectrum Analyzer.',
      'Connect Sine Generator (Out) → SSB Modulator (Msg).',
      'Connect SSB Modulator (Out) → Coherent Detector (RF In) → Oscilloscope (CH1).',
      'Branch SSB Modulator (Out) → Spectrum Analyzer (RF In).',
    ],
    procedureSteps: [
      'Apply the recommended parameters (USB, Phasing, fc = 1200 Hz, fm = 80 Hz) and press Run.',
      'Inspect the Spectrum Analyzer (Lin V): verify a strong tone at 1280 Hz and suppression at 1120 Hz and 1200 Hz.',
      'Switch SSB Modulator Sideband to LSB and re-run; verify the peak moves to 1120 Hz.',
      'Compare Phasing (Hilbert) vs Sideband Filter methods, and test a non-integer tone like 83 Hz to see Hilbert edge effects.',
    ],
    expectedObservations: [
      {
        id: 'exp4-obs-usb',
        title: 'Single spectral line in USB mode',
        expectation: 'A single 1.0 V tone appears at fc + fm = 1280 Hz while fc (1200 Hz) and fc − fm (1120 Hz) are suppressed.',
      },
      {
        id: 'exp4-obs-hilbert',
        title: 'Constant envelope for a single-tone message',
        expectation: 'Unlike AM/DSB-SC, a single-tone SSB signal is simply a shifted cosine with constant peak amplitude Ac·Am.',
        modelLimitNote: 'Discrete FFT Hilbert phasing assumes periodic boundaries; non-integer cycles cause slight edge ripples and reduced sideband rejection.',
      },
    ],
    measurementObjectives: [
      {
        id: 'exp4-m-wanted',
        label: 'Wanted Sideband Peak',
        componentType: 'spectrum-analyzer',
        extractMeasured: (ctx) => {
          const spec = ctx.getOutputByType('spectrum-analyzer')?.spectrum;
          const ssbP = ctx.getComponentByType('ssb-modulator')?.params;
          const fc = readNumericParam(ssbP, 'carrierFreqHz', 1200);
          const fm = readNumericParam(ctx.getComponentByType('sine-source')?.params, 'frequencyHz', 80);
          const target = readStringParam(ssbP, 'sideband', 'usb') === 'lsb' ? fc - fm : fc + fm;
          return spec ? sampleSpectrumPeakAt(spec.freqs, spec.magLinear, target, 14) : null;
        },
        unit: 'V',
        precision: 3,
        theoreticalFormula: 'Ac · Am',
        computeTheoretical: (ctx) => {
          const ac = readNumericParam(ctx.getComponentByType('ssb-modulator')?.params, 'carrierAmplitudeV', 1);
          const am = readNumericParam(ctx.getComponentByType('sine-source')?.params, 'amplitudeV', 1);
          return ac * am;
        },
        toleranceAbs: 0.1,
        toleranceRel: 0.08,
        discrepancyNote: 'Matches both phasing and brick-wall FFT sideband filter modes.',
      },
      {
        id: 'exp4-m-unwanted',
        label: 'Unwanted Sideband Peak',
        componentType: 'spectrum-analyzer',
        extractMeasured: (ctx) => {
          const spec = ctx.getOutputByType('spectrum-analyzer')?.spectrum;
          const ssbP = ctx.getComponentByType('ssb-modulator')?.params;
          const fc = readNumericParam(ssbP, 'carrierFreqHz', 1200);
          const fm = readNumericParam(ctx.getComponentByType('sine-source')?.params, 'frequencyHz', 80);
          const target = readStringParam(ssbP, 'sideband', 'usb') === 'lsb' ? fc + fm : fc - fm;
          return spec ? sampleSpectrumPeakAt(spec.freqs, spec.magLinear, target, 14) : null;
        },
        unit: 'V',
        precision: 3,
        theoreticalFormula: '0 (suppressed)',
        computeTheoretical: () => 0,
        toleranceAbs: 0.08,
        discrepancyNote: 'Non-integer message cycles in the capture buffer introduce mild Hilbert leakage into the suppressed sideband.',
      },
      {
        id: 'exp4-m-power',
        label: 'SSB Mean Power',
        componentType: 'ssb-modulator',
        metricKey: 'meanPowerV2',
        unit: 'V²',
        precision: 3,
        theoreticalFormula: '(Ac · Am)² / 2',
        computeTheoretical: (ctx) => {
          const ac = readNumericParam(ctx.getComponentByType('ssb-modulator')?.params, 'carrierAmplitudeV', 1);
          const am = readNumericParam(ctx.getComponentByType('sine-source')?.params, 'amplitudeV', 1);
          return (ac * am * ac * am) / 2;
        },
        toleranceAbs: 0.05,
        toleranceRel: 0.06,
        discrepancyNote: 'For a single tone, SSB is a single shifted cosine with power (Ac·Am)²/2.',
      },
      {
        id: 'exp4-m-domfreq',
        label: 'Dominant RF Frequency',
        componentType: 'spectrum-analyzer',
        metricKey: 'dominantFreqHz',
        unit: 'Hz',
        precision: 1,
        theoreticalFormula: 'fc ± fm',
        computeTheoretical: (ctx) => {
          const ssbP = ctx.getComponentByType('ssb-modulator')?.params;
          const fc = readNumericParam(ssbP, 'carrierFreqHz', 1200);
          const fm = readNumericParam(ctx.getComponentByType('sine-source')?.params, 'frequencyHz', 80);
          return readStringParam(ssbP, 'sideband', 'usb') === 'lsb' ? fc - fm : fc + fm;
        },
        toleranceAbs: 4,
        discrepancyNote: 'Quantized to FFT bin spacing Δf.',
      },
      {
        id: 'exp4-m-rec',
        label: 'Recovered Baseband Peak (FFT)',
        componentType: 'coherent-demodulator',
        extractMeasured: (ctx) => {
          const node = ctx.getOutputByType('coherent-demodulator');
          const fm = readNumericParam(ctx.getComponentByType('sine-source')?.params, 'frequencyHz', 80);
          return node ? sampleSpectrumPeakAt(node.spectrum.freqs, node.spectrum.magLinear, fm, 12) : null;
        },
        unit: 'V',
        precision: 3,
        theoreticalFormula: 'Ac · Am',
        computeTheoretical: (ctx) => {
          const ac = readNumericParam(ctx.getComponentByType('ssb-modulator')?.params, 'carrierAmplitudeV', 1);
          const am = readNumericParam(ctx.getComponentByType('sine-source')?.params, 'amplitudeV', 1);
          return ac * am;
        },
        toleranceAbs: 0.12,
        toleranceRel: 0.1,
        discrepancyNote: 'Coherent detection multiplies by 2·cos(2πfct), restoring exact Ac·Am amplitude after the causal LPF settles.',
      },
    ],
    analysisNotes: [
      {
        factor: 'Single-Tone Occupied Bandwidth Nuance',
        explanation: 'A pure single tone occupies only one spectral line (~Δf wide). To observe SSB halving bandwidth directly (W vs 2W), replace Sine Generator with a Multi-Tone Source (e.g., 40 Hz + 120 Hz).',
      },
      {
        factor: 'Discrete Hilbert Boundary Effects',
        explanation: 'FFT-based Hilbert transforms assume signal periodicity. Non-integer cycle counts produce slight ringing near t = 0 and t = T and reduce opposite-sideband rejection.',
      },
    ],
    questions: [
      {
        id: 'exp4-q1',
        kind: 'mcq',
        category: 'conceptual',
        prompt: 'A speech signal has highest frequency W = 3.4 kHz. What is the minimum theoretical transmission bandwidth for SSB vs conventional AM?',
        options: [
          'SSB: 6.8 kHz, AM: 3.4 kHz',
          'SSB: 3.4 kHz, AM: 6.8 kHz',
          'Both require 6.8 kHz',
          'SSB: 1.7 kHz, AM: 6.8 kHz',
        ],
        correctIndex: 1,
        explanation: 'SSB transmits only one sideband (BT = W = 3.4 kHz), saving 50% of spectrum compared with AM/DSB-SC (BT = 2W = 6.8 kHz).',
      },
      {
        id: 'exp4-q2',
        kind: 'numeric',
        category: 'analytical',
        prompt: 'For fc = 1200 Hz and a single tone fm = 80 Hz in LSB mode, at what frequency (in Hz) does the transmitted tone appear?',
        expectedValue: 1120,
        toleranceAbs: 1,
        unit: 'Hz',
        hint: 'LSB shifts the message to fc − fm.',
        explanation: 'In Lower Sideband (LSB) mode, the upper sideband is suppressed and the tone sits at 1200 − 80 = 1120 Hz.',
      },
    ],
    conclusionGuidance: {
      summaryPrompt: 'Summarize how SSB achieves 50% bandwidth savings and contrast the Hilbert phasing vs sideband filter implementations.',
      keyTakeaways: [
        'SSB cuts RF bandwidth in half relative to AM/DSB-SC while retaining 100% power efficiency.',
        'Coherent demodulation recovers the message without requiring a transmitted carrier.',
      ],
      placeholder: 'Record USB/LSB peak frequencies, unwanted-sideband suppression, and phasing vs filter observations...',
    },
  },
];
