import type { SimulationConfig, SimulationResult, WaveformType } from '../types/simulation';
import { createDefaultSimulationConfig, ensureAdequateSampling, runSimulation } from './engine';
import { computeVerifiedTwoSidedSpectrum, type VerifiedTwoSidedSpectrum } from './fourier';

export type AngleMode = 'fm' | 'pm';

export interface AngleLabConfig {
  activeMode: AngleMode;
  waveform: WaveformType;
  messageAmpV: number;
  messageFreqHz: number;
  carrierFreqHz: number;
  carrierAmpV: number;
  fmBeta: number;
  pmDeviationRad: number;
  loadResistanceOhm: number;
  awgnEnabled: boolean;
  channelSnrDb: number;
  noiseSeed: number;
  useHannWindow: boolean;
}

export interface MetricCalculationBreakdown {
  id: 'avg-power' | 'inst-freq' | 'freq-dev' | 'mod-index' | 'snr';
  measurementName: string;
  equationLatex: string;
  variables: Array<{ symbol: string; meaning: string; unit: string }>;
  liveValuesUsed: Array<{ label: string; value: string }>;
  substitutionLatex: string;
  fmResultText: string;
  pmResultText: string;
  activeResultText: string;
  beginnerExplanation: string;
}

export interface AngleLabResult {
  config: AngleLabConfig;
  effectiveSampleRateHz: number;
  effectiveSampleCount: number;
  nyquistLimitHz: number;
  freqResolutionHz: number;
  fmSimConfig: SimulationConfig;
  pmSimConfig: SimulationConfig;
  fmResult: SimulationResult;
  pmResult: SimulationResult;
  activeResult: SimulationResult;
  activeTwoSidedFft: VerifiedTwoSidedSpectrum;
  fmTwoSidedFft: VerifiedTwoSidedSpectrum;
  pmTwoSidedFft: VerifiedTwoSidedSpectrum;
  activeSingleSidedFft: Array<{
    freqHz: number;
    magLinear: number;
    magDb: number;
    phaseDeg: number | null;
  }>;
  breakdowns: MetricCalculationBreakdown[];
}

export function createDefaultAngleLabConfig(): AngleLabConfig {
  return {
    activeMode: 'fm',
    waveform: 'sine',
    messageAmpV: 1.0,
    messageFreqHz: 40,
    carrierFreqHz: 640,
    carrierAmpV: 1.0,
    fmBeta: 2.5,
    pmDeviationRad: 2.5,
    loadResistanceOhm: 1.0,
    awgnEnabled: true,
    channelSnrDb: 18,
    noiseSeed: 42,
    useHannWindow: true,
  };
}

function buildSimConfigForAngleMode(
  cfg: AngleLabConfig,
  mode: AngleMode
): SimulationConfig {
  const base = createDefaultSimulationConfig();
  base.noiseSeed = cfg.noiseSeed;
  base.source = {
    waveform: cfg.waveform,
    amplitude: cfg.messageAmpV,
    frequencyHz: cfg.messageFreqHz,
    phaseDeg: 0,
    dutyCycle: 0.5,
    dcOffset: 0,
    harmonicsCount: 9,
  };
  base.txRx = {
    ...base.txRx,
    modulation: mode,
    demodulation: mode === 'fm' ? 'quadrature-fm' : 'phase-pm',
    carrierFrequencyHz: cfg.carrierFreqHz,
    carrierAmplitude: cfg.carrierAmpV,
    fmBeta: cfg.fmBeta,
    pmDeviationRad: cfg.pmDeviationRad,
  };
  base.channel = {
    ...base.channel,
    awgnEnabled: cfg.awgnEnabled,
    snrDb: cfg.channelSnrDb,
  };
  return ensureAdequateSampling(base);
}

/**
 * Runs matched FM and PM simulations under strictly identical message m(t), Am, fm, fc,
 * sampling rate fs, FFT size N, load resistance R, and AWGN seed, plus computes verified
 * two-sided & single-sided FFTs and 7-part step-by-step metric breakdowns.
 */
export function runAngleModulationLab(cfg: AngleLabConfig): AngleLabResult {
  const fmBase = buildSimConfigForAngleMode(cfg, 'fm');
  const pmBase = buildSimConfigForAngleMode(cfg, 'pm');

  // Ensure both FM and PM execute at the exact same sampleRateHz and sampleCount
  const sharedFs = Math.max(fmBase.sampleRateHz, pmBase.sampleRateHz);
  const sharedN = Math.max(fmBase.sampleCount, pmBase.sampleCount);

  const fmSimConfig: SimulationConfig = { ...fmBase, sampleRateHz: sharedFs, sampleCount: sharedN };
  const pmSimConfig: SimulationConfig = { ...pmBase, sampleRateHz: sharedFs, sampleCount: sharedN };

  const fmResult = runSimulation(fmSimConfig);
  const pmResult = runSimulation(pmSimConfig);
  const activeResult = cfg.activeMode === 'fm' ? fmResult : pmResult;

  const fmTxSeries = fmResult.samples.map((s) => s.transmitted);
  const pmTxSeries = pmResult.samples.map((s) => s.transmitted);

  const fmTwoSidedFft = computeVerifiedTwoSidedSpectrum(fmTxSeries, sharedFs, cfg.useHannWindow);
  const pmTwoSidedFft = computeVerifiedTwoSidedSpectrum(pmTxSeries, sharedFs, cfg.useHannWindow);
  const activeTwoSidedFft = cfg.activeMode === 'fm' ? fmTwoSidedFft : pmTwoSidedFft;

  const halfIdx = activeTwoSidedFft.freqs.findIndex((f) => Math.abs(f) < 1e-9);
  const startSingle = halfIdx >= 0 ? halfIdx : Math.floor(activeTwoSidedFft.freqs.length / 2);
  const activeSingleSidedFft = [];
  for (let i = startSingle; i < activeTwoSidedFft.freqs.length; i++) {
    const f = activeTwoSidedFft.freqs[i];
    const twoSidedMag = activeTwoSidedFft.magLinear[i];
    const singleMag = i === startSingle ? twoSidedMag : 2 * twoSidedMag;
    activeSingleSidedFft.push({
      freqHz: f,
      magLinear: singleMag,
      magDb: 20 * Math.log10(Math.max(singleMag, 1e-6)),
      phaseDeg: activeTwoSidedFft.phaseDeg[i],
    });
  }

  const R = Math.max(0.1, cfg.loadResistanceOhm);
  const Ac = cfg.carrierAmpV;
  const Am = cfg.messageAmpV;
  const fm = cfg.messageFreqHz;
  const fc = cfg.carrierFreqHz;

  const fmPowerW = fmResult.measurements.txPowerW / R;
  const pmPowerW = pmResult.measurements.txPowerW / R;
  const theoPowerW = (Ac * Ac) / (2 * R);

  const fmPeakInstFreq = fmResult.samples.reduce(
    (mx, s) => Math.max(mx, s.instFreqHz ?? fc),
    fc
  );
  const pmPeakInstFreq = pmResult.samples.reduce(
    (mx, s) => Math.max(mx, s.instFreqHz ?? fc),
    fc
  );

  // Sample index near positive message peak for concrete instantaneous frequency substitution
  const fmDeltaF = cfg.fmBeta * fm;
  const pmDeltaF = cfg.pmDeviationRad * fm; // exact for sine; measured peak reflects actual waveform
  const pmMeasuredDeltaF = Math.max(
    0,
    ...pmResult.samples.slice(2, -2).map((s) => Math.abs((s.instFreqHz ?? fc) - fc))
  );
  const fmMeasuredDeltaF = Math.max(
    0,
    ...fmResult.samples.slice(2, -2).map((s) => Math.abs((s.instFreqHz ?? fc) - fc))
  );

  const kfHzPerV = fmDeltaF / Math.max(0.05, Am);
  const kpRadPerV = cfg.pmDeviationRad / Math.max(0.05, Am);

  const fmSnrLinear = fmResult.measurements.noisePowerW > 1e-12
    ? fmResult.measurements.rxSignalPowerW / fmResult.measurements.noisePowerW
    : 1e6;
  const pmSnrLinear = pmResult.measurements.noisePowerW > 1e-12
    ? pmResult.measurements.rxSignalPowerW / pmResult.measurements.noisePowerW
    : 1e6;

  const activePowerW = cfg.activeMode === 'fm' ? fmPowerW : pmPowerW;
  const activeDeltaF = cfg.activeMode === 'fm' ? fmMeasuredDeltaF : pmMeasuredDeltaF;

  const breakdowns: MetricCalculationBreakdown[] = [
    {
      id: 'avg-power',
      measurementName: 'Average Signal Power',
      equationLatex: String.raw`P_{\text{avg}} = \frac{1}{N R} \sum_{n=0}^{N-1} s^2[n] \approx \frac{A_c^2}{2 R}`,
      variables: [
        { symbol: 's[n]', meaning: 'Discrete-time modulated carrier voltage sample', unit: 'V' },
        { symbol: 'N', meaning: 'Number of samples in the observation window', unit: 'samples' },
        { symbol: 'R', meaning: 'Normalized load resistance', unit: 'Ω' },
        { symbol: 'A_c', meaning: 'Constant carrier amplitude', unit: 'V' },
      ],
      liveValuesUsed: [
        { label: 'Ac', value: `${Ac.toFixed(2)} V` },
        { label: 'R', value: `${R.toFixed(2)} Ω` },
        { label: 'N', value: `${sharedN}` },
        { label: 'fs', value: `${sharedFs} Hz` },
      ],
      substitutionLatex: String.raw`P_{\text{avg}} = \frac{1}{${sharedN} \cdot ${R.toFixed(2)}} \sum_{n=0}^{${sharedN - 1}} s^2[n] \approx \frac{${Ac.toFixed(2)}^2}{2 \cdot ${R.toFixed(2)}} = ${theoPowerW.toFixed(4)}\text{ W}`,
      fmResultText: `${fmPowerW.toFixed(4)} W`,
      pmResultText: `${pmPowerW.toFixed(4)} W`,
      activeResultText: `${activePowerW.toFixed(4)} W`,
      beginnerExplanation:
        'Both FM and PM keep the carrier height fixed at Ac while only shifting its angle, so average transmitted power stays constant near Ac² / (2R) regardless of modulation index.',
    },
    {
      id: 'inst-freq',
      measurementName: 'Instantaneous Frequency',
      equationLatex:
        cfg.activeMode === 'fm'
          ? String.raw`f_i(t) = f_c + k_f\,m(t)`
          : String.raw`f_i(t) = f_c + \frac{k_p}{2\pi}\frac{dm(t)}{dt}`,
      variables: [
        { symbol: 'f_c', meaning: 'Unmodulated carrier center frequency', unit: 'Hz' },
        { symbol: 'm(t)', meaning: 'Baseband message signal', unit: 'V' },
        {
          symbol: cfg.activeMode === 'fm' ? 'k_f' : 'k_p',
          meaning: cfg.activeMode === 'fm' ? 'FM frequency sensitivity' : 'PM phase sensitivity',
          unit: cfg.activeMode === 'fm' ? 'Hz/V' : 'rad/V',
        },
        { symbol: 'f_i(t)', meaning: 'Carrier frequency at instant t', unit: 'Hz' },
      ],
      liveValuesUsed: [
        { label: 'fc', value: `${fc.toFixed(0)} Hz` },
        { label: 'Am', value: `${Am.toFixed(2)} V` },
        { label: 'fm', value: `${fm.toFixed(0)} Hz` },
        {
          label: cfg.activeMode === 'fm' ? 'kf' : 'kp',
          value: cfg.activeMode === 'fm' ? `${kfHzPerV.toFixed(1)} Hz/V` : `${kpRadPerV.toFixed(2)} rad/V`,
        },
      ],
      substitutionLatex:
        cfg.activeMode === 'fm'
          ? String.raw`f_{i,\max} = ${fc.toFixed(0)} + (${kfHzPerV.toFixed(1)})(${Am.toFixed(2)}) = ${fmPeakInstFreq.toFixed(1)}\text{ Hz}`
          : String.raw`f_{i,\max} \approx ${fc.toFixed(0)} + \frac{${kpRadPerV.toFixed(2)}}{2\pi}\max\left|\frac{dm}{dt}\right| = ${pmPeakInstFreq.toFixed(1)}\text{ Hz}`,
      fmResultText: `Peak ${fmPeakInstFreq.toFixed(1)} Hz (fc ± ${fmMeasuredDeltaF.toFixed(1)} Hz)`,
      pmResultText: `Peak ${pmPeakInstFreq.toFixed(1)} Hz (fc ± ${pmMeasuredDeltaF.toFixed(1)} Hz)`,
      activeResultText:
        cfg.activeMode === 'fm'
          ? `Peak ${fmPeakInstFreq.toFixed(1)} Hz`
          : `Peak ${pmPeakInstFreq.toFixed(1)} Hz`,
      beginnerExplanation:
        'FM moves the carrier frequency directly with message height m(t), whereas PM shifts the carrier frequency proportionally to how fast m(t) changes (its slope dm/dt).',
    },
    {
      id: 'freq-dev',
      measurementName: 'Peak Frequency Deviation',
      equationLatex:
        cfg.activeMode === 'fm'
          ? String.raw`\Delta f_{\text{FM}} = k_f A_m = \beta f_m`
          : String.raw`\Delta f_{\text{PM}} = \frac{k_p}{2\pi}\max\left|\frac{dm(t)}{dt}\right| \xrightarrow{\text{sine}} \Delta\theta \cdot f_m`,
      variables: [
        { symbol: '\\Delta f', meaning: 'Maximum excursion away from fc', unit: 'Hz' },
        { symbol: 'A_m', meaning: 'Peak message amplitude', unit: 'V' },
        { symbol: 'f_m', meaning: 'Message frequency', unit: 'Hz' },
        {
          symbol: cfg.activeMode === 'fm' ? '\\beta' : '\\Delta\\theta',
          meaning: cfg.activeMode === 'fm' ? 'FM modulation index' : 'PM peak phase deviation',
          unit: 'rad',
        },
      ],
      liveValuesUsed: [
        { label: 'fm', value: `${fm.toFixed(0)} Hz` },
        { label: 'Am', value: `${Am.toFixed(2)} V` },
        {
          label: cfg.activeMode === 'fm' ? 'β' : 'Δθ',
          value:
            cfg.activeMode === 'fm'
              ? `${cfg.fmBeta.toFixed(2)} rad`
              : `${cfg.pmDeviationRad.toFixed(2)} rad`,
        },
      ],
      substitutionLatex:
        cfg.activeMode === 'fm'
          ? String.raw`\Delta f_{\text{FM}} = (${cfg.fmBeta.toFixed(2)})(${fm.toFixed(0)}) = ${fmDeltaF.toFixed(1)}\text{ Hz}`
          : cfg.waveform === 'sine'
            ? String.raw`\Delta f_{\text{PM}} = (${cfg.pmDeviationRad.toFixed(2)})(${fm.toFixed(0)}) = ${pmDeltaF.toFixed(1)}\text{ Hz}`
            : String.raw`\Delta f_{\text{PM,meas}} = \max|f_i(t) - ${fc.toFixed(0)}| = ${pmMeasuredDeltaF.toFixed(1)}\text{ Hz}`,
      fmResultText: `${fmMeasuredDeltaF.toFixed(1)} Hz`,
      pmResultText: `${pmMeasuredDeltaF.toFixed(1)} Hz`,
      activeResultText: `${activeDeltaF.toFixed(1)} Hz`,
      beginnerExplanation:
        'Frequency deviation tells us how wide the carrier swings above and below fc. For FM it depends on message amplitude; for PM it rises whenever message frequency fm or slope increases.',
    },
    {
      id: 'mod-index',
      measurementName: 'Modulation Index (β vs. Δθ) & Carson Bandwidth',
      equationLatex:
        cfg.activeMode === 'fm'
          ? String.raw`\beta_{\text{FM}} = \frac{\Delta f}{f_m},\quad B_{\text{FM}} \approx 2(\beta + 1)f_m`
          : String.raw`\Delta\theta_{\text{PM}} = k_p A_m,\quad B_{\text{PM}} \approx 2(\Delta\theta + 1)f_m`,
      variables: [
        { symbol: '\\beta', meaning: 'FM modulation index (peak phase swing)', unit: 'rad' },
        { symbol: '\\Delta\\theta', meaning: 'PM peak phase deviation', unit: 'rad' },
        { symbol: 'B', meaning: 'Carson 98% power bandwidth', unit: 'Hz' },
        { symbol: 'f_m', meaning: 'Message frequency', unit: 'Hz' },
      ],
      liveValuesUsed: [
        { label: 'β (FM)', value: `${cfg.fmBeta.toFixed(2)} rad` },
        { label: 'Δθ (PM)', value: `${cfg.pmDeviationRad.toFixed(2)} rad` },
        { label: 'fm', value: `${fm.toFixed(0)} Hz` },
      ],
      substitutionLatex:
        cfg.activeMode === 'fm'
          ? String.raw`\beta = \frac{${fmDeltaF.toFixed(1)}}{${fm.toFixed(0)}} = ${cfg.fmBeta.toFixed(2)},\quad B_{\text{FM}} = 2(${cfg.fmBeta.toFixed(2)} + 1)(${fm.toFixed(0)}) = ${fmResult.measurements.carsonBandwidthHz.toFixed(1)}\text{ Hz}`
          : String.raw`\Delta\theta = (${kpRadPerV.toFixed(2)})(${Am.toFixed(2)}) = ${cfg.pmDeviationRad.toFixed(2)},\quad B_{\text{PM}} = 2(${cfg.pmDeviationRad.toFixed(2)} + 1)(${fm.toFixed(0)}) = ${pmResult.measurements.carsonBandwidthHz.toFixed(1)}\text{ Hz}`,
      fmResultText: `β = ${cfg.fmBeta.toFixed(2)} rad · BW = ${fmResult.measurements.carsonBandwidthHz.toFixed(1)} Hz`,
      pmResultText: `Δθ = ${cfg.pmDeviationRad.toFixed(2)} rad · BW = ${pmResult.measurements.carsonBandwidthHz.toFixed(1)} Hz`,
      activeResultText:
        cfg.activeMode === 'fm'
          ? `β = ${cfg.fmBeta.toFixed(2)} rad · BW = ${fmResult.measurements.carsonBandwidthHz.toFixed(1)} Hz`
          : `Δθ = ${cfg.pmDeviationRad.toFixed(2)} rad · BW = ${pmResult.measurements.carsonBandwidthHz.toFixed(1)} Hz`,
      beginnerExplanation:
        'A larger modulation index spreads signal energy into more sidebands around the carrier, trading extra radio bandwidth for much cleaner noise rejection at the receiver.',
    },
    {
      id: 'snr',
      measurementName: 'Signal-to-Noise Ratio (SNR & SNR in dB)',
      equationLatex: String.raw`\text{SNR}_{\text{linear}} = \frac{P_{\text{rx}}}{P_{\text{noise}}},\quad \text{SNR}_{\text{dB}} = 10\log_{10}\!\left(\frac{P_{\text{rx}}}{P_{\text{noise}}}\right)`,
      variables: [
        { symbol: 'P_{\\text{rx}}', meaning: 'Received signal power before noise', unit: 'W' },
        { symbol: 'P_{\\text{noise}}', meaning: 'Measured channel AWGN noise power', unit: 'W' },
        { symbol: '\\text{SNR}_{\\text{dB}}', meaning: 'Channel SNR in decibels', unit: 'dB' },
      ],
      liveValuesUsed: [
        { label: 'AWGN', value: cfg.awgnEnabled ? `Enabled (${cfg.channelSnrDb} dB target)` : 'Disabled' },
        { label: 'Prx', value: `${activeResult.measurements.rxSignalPowerW.toFixed(4)} W` },
        { label: 'Pnoise', value: `${activeResult.measurements.noisePowerW.toExponential(2)} W` },
      ],
      substitutionLatex: cfg.awgnEnabled
        ? String.raw`\text{SNR}_{\text{dB}} = 10\log_{10}\!\left(\frac{${activeResult.measurements.rxSignalPowerW.toFixed(4)}}{${activeResult.measurements.noisePowerW.toExponential(2)}}\right) = ${activeResult.measurements.preDetectionSnrDb.toFixed(2)}\text{ dB}`
        : String.raw`\text{AWGN Disabled} \implies P_{\text{noise}} = 0\text{ W},\quad \text{Post-Det SINAD} = ${activeResult.measurements.outputSinadDb.toFixed(1)}\text{ dB}`,
      fmResultText: cfg.awgnEnabled
        ? `Ch ${fmResult.measurements.preDetectionSnrDb.toFixed(1)} dB (${fmSnrLinear.toFixed(1)}×) · Out SINAD ${fmResult.measurements.outputSinadDb.toFixed(1)} dB`
        : `Noiseless · Out SINAD ${fmResult.measurements.outputSinadDb.toFixed(1)} dB`,
      pmResultText: cfg.awgnEnabled
        ? `Ch ${pmResult.measurements.preDetectionSnrDb.toFixed(1)} dB (${pmSnrLinear.toFixed(1)}×) · Out SINAD ${pmResult.measurements.outputSinadDb.toFixed(1)} dB`
        : `Noiseless · Out SINAD ${pmResult.measurements.outputSinadDb.toFixed(1)} dB`,
      activeResultText: cfg.awgnEnabled
        ? `Ch ${activeResult.measurements.preDetectionSnrDb.toFixed(1)} dB · Out SINAD ${activeResult.measurements.outputSinadDb.toFixed(1)} dB`
        : `Noiseless · Out SINAD ${activeResult.measurements.outputSinadDb.toFixed(1)} dB`,
      beginnerExplanation:
        'Under identical RF carrier power and noise, pre-detection channel SNR is identical for FM and PM, while post-detection output SINAD shows how effectively each demodulator suppresses channel noise.',
    },
  ];

  return {
    config: cfg,
    effectiveSampleRateHz: sharedFs,
    effectiveSampleCount: sharedN,
    nyquistLimitHz: sharedFs / 2,
    freqResolutionHz: sharedFs / sharedN,
    fmSimConfig,
    pmSimConfig,
    fmResult,
    pmResult,
    activeResult,
    activeTwoSidedFft,
    fmTwoSidedFft,
    pmTwoSidedFft,
    activeSingleSidedFft,
    breakdowns,
  };
}
