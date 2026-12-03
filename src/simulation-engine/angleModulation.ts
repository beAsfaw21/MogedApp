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
  lockIdenticalModulation: boolean;
  loadResistanceOhm: number;
  awgnEnabled: boolean;
  channelSnrDb: number;
  noiseSeed: number;
  useHannWindow: boolean;
}

export interface MetricCalculationBreakdown {
  id: 'avg-power' | 'inst-freq' | 'freq-dev' | 'mod-index';
  measurementName: string;
  equationLatex: string;
  fmEquationLatex: string;
  pmEquationLatex: string;
  variables: Array<{ symbol: string; meaning: string; unit: string }>;
  liveValuesUsed: Array<{ label: string; value: string }>;
  substitutionLatex: string;
  fmSubstitutionLatex: string;
  pmSubstitutionLatex: string;
  fmResultText: string;
  pmResultText: string;
  activeResultText: string;
  beginnerExplanation: string;
}

export interface IdenticalConditionsSummary {
  waveform: WaveformType;
  carrierAmpV: number;
  messageAmpV: number;
  messageFreqHz: number;
  carrierFreqHz: number;
  loadResistanceOhm: number;
  areIndicesMatched: boolean;
  fm: {
    kfHzPerV: number;
    beta: number;
    peakPhaseDevRad: number;
    peakFreqDevHz: number;
    maxInstFreqHz: number;
    minInstFreqHz: number;
    avgPowerW: number;
    carsonBandwidthHz: number;
    doubleFmBeta: number;
    doubleFmDeltaFHz: number;
  };
  pm: {
    kpRadPerV: number;
    beta: number;
    peakPhaseDevRad: number;
    peakFreqDevHz: number;
    maxInstFreqHz: number;
    minInstFreqHz: number;
    avgPowerW: number;
    carsonBandwidthHz: number;
    doubleFmBeta: number;
    doubleFmDeltaFHz: number;
  };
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
  identicalConditions: IdenticalConditionsSummary;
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
    lockIdenticalModulation: true,
    loadResistanceOhm: 1.0,
    awgnEnabled: false,
    channelSnrDb: 18,
    noiseSeed: 42,
    useHannWindow: true,
  };
}

function buildSimConfigForAngleMode(
  cfg: AngleLabConfig,
  mode: AngleMode,
  effectivePmRad: number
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
    pmDeviationRad: effectivePmRad,
  };
  base.channel = {
    ...base.channel,
    awgnEnabled: false,
    snrDb: cfg.channelSnrDb,
  };
  return ensureAdequateSampling(base);
}

/**
 * Runs matched FM and PM simulations under strictly identical message m(t), Am, fm, fc,
 * sampling rate fs, FFT size N, and load resistance R, and builds explicit side-by-side
 * step-by-step mathematical breakdowns for FM and PM (without SNR material in Part 1).
 */
export function runAngleModulationLab(cfg: AngleLabConfig): AngleLabResult {
  const effectivePmRad = cfg.lockIdenticalModulation ? cfg.fmBeta : cfg.pmDeviationRad;

  const fmBase = buildSimConfigForAngleMode(cfg, 'fm', effectivePmRad);
  const pmBase = buildSimConfigForAngleMode(cfg, 'pm', effectivePmRad);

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
  const fmMinInstFreq = fmResult.samples.reduce(
    (mn, s) => Math.min(mn, s.instFreqHz ?? fc),
    fc
  );
  const pmPeakInstFreq = pmResult.samples.reduce(
    (mx, s) => Math.max(mx, s.instFreqHz ?? fc),
    fc
  );
  const pmMinInstFreq = pmResult.samples.reduce(
    (mn, s) => Math.min(mn, s.instFreqHz ?? fc),
    fc
  );

  const fmPeakPhaseRad = fmResult.samples.reduce(
    (mx, s) => Math.max(mx, Math.abs(s.instPhaseRad ?? 0)),
    0
  );
  const pmPeakPhaseRad = pmResult.samples.reduce(
    (mx, s) => Math.max(mx, Math.abs(s.instPhaseRad ?? 0)),
    0
  );

  const fmDeltaF = cfg.fmBeta * fm;
  const pmDeltaF = effectivePmRad * fm; // Exact for sine m(t) = Am cos(2pi fm t)
  const pmMeasuredDeltaF = Math.max(
    0,
    ...pmResult.samples.slice(2, -2).map((s) => Math.abs((s.instFreqHz ?? fc) - fc))
  );
  const fmMeasuredDeltaF = Math.max(
    0,
    ...fmResult.samples.slice(2, -2).map((s) => Math.abs((s.instFreqHz ?? fc) - fc))
  );

  const kfHzPerV = fmDeltaF / Math.max(0.05, Am);
  const kpRadPerV = effectivePmRad / Math.max(0.05, Am);

  const activePowerW = cfg.activeMode === 'fm' ? fmPowerW : pmPowerW;
  const activeDeltaF = cfg.activeMode === 'fm' ? fmMeasuredDeltaF : pmMeasuredDeltaF;

  const identicalConditions: IdenticalConditionsSummary = {
    waveform: cfg.waveform,
    carrierAmpV: Ac,
    messageAmpV: Am,
    messageFreqHz: fm,
    carrierFreqHz: fc,
    loadResistanceOhm: R,
    areIndicesMatched: Math.abs(cfg.fmBeta - effectivePmRad) < 1e-6,
    fm: {
      kfHzPerV,
      beta: cfg.fmBeta,
      peakPhaseDevRad: cfg.waveform === 'sine' ? cfg.fmBeta : fmPeakPhaseRad,
      peakFreqDevHz: fmDeltaF,
      maxInstFreqHz: fc + fmDeltaF,
      minInstFreqHz: fc - fmDeltaF,
      avgPowerW: fmPowerW,
      carsonBandwidthHz: fmResult.measurements.carsonBandwidthHz,
      doubleFmBeta: cfg.fmBeta / 2,
      doubleFmDeltaFHz: fmDeltaF,
    },
    pm: {
      kpRadPerV,
      beta: effectivePmRad,
      peakPhaseDevRad: cfg.waveform === 'sine' ? effectivePmRad : pmPeakPhaseRad,
      peakFreqDevHz: cfg.waveform === 'sine' ? pmDeltaF : pmMeasuredDeltaF,
      maxInstFreqHz: fc + (cfg.waveform === 'sine' ? pmDeltaF : pmMeasuredDeltaF),
      minInstFreqHz: fc - (cfg.waveform === 'sine' ? pmDeltaF : pmMeasuredDeltaF),
      avgPowerW: pmPowerW,
      carsonBandwidthHz: pmResult.measurements.carsonBandwidthHz,
      doubleFmBeta: effectivePmRad,
      doubleFmDeltaFHz: 2 * (cfg.waveform === 'sine' ? pmDeltaF : pmMeasuredDeltaF),
    },
  };

  const breakdowns: MetricCalculationBreakdown[] = [
    {
      id: 'avg-power',
      measurementName: 'Average Transmitted Power (Constant-Envelope Proof)',
      equationLatex: String.raw`P_{\text{avg}} = \frac{1}{N R} \sum_{n=0}^{N-1} s^2[n] \approx \frac{A_c^2}{2 R}`,
      fmEquationLatex: String.raw`P_{\text{avg,FM}} = \frac{1}{T}\int_0^T \frac{A_c^2}{R}\cos^2\!\left(2\pi f_c t + \phi_{\text{FM}}(t)\right)dt \approx \frac{A_c^2}{2R}`,
      pmEquationLatex: String.raw`P_{\text{avg,PM}} = \frac{1}{T}\int_0^T \frac{A_c^2}{R}\cos^2\!\left(2\pi f_c t + k_p m(t)\right)dt \approx \frac{A_c^2}{2R}`,
      variables: [
        { symbol: 'A_c', meaning: 'Constant carrier amplitude', unit: 'V' },
        { symbol: 'R', meaning: 'Normalized load resistance', unit: 'Ω' },
        { symbol: 'N', meaning: 'Samples in simulation window', unit: 'samples' },
        { symbol: 'f_s', meaning: 'Shared sampling rate', unit: 'Hz' },
      ],
      liveValuesUsed: [
        { label: 'Ac', value: `${Ac.toFixed(2)} V` },
        { label: 'R', value: `${R.toFixed(2)} Ω` },
        { label: 'N', value: `${sharedN}` },
        { label: 'fs', value: `${sharedFs} Hz` },
      ],
      substitutionLatex: String.raw`P_{\text{avg}} \approx \frac{${Ac.toFixed(2)}^2}{2 \cdot ${R.toFixed(2)}} = ${theoPowerW.toFixed(4)}\text{ W}`,
      fmSubstitutionLatex: String.raw`P_{\text{avg,FM}} = \frac{(${Ac.toFixed(2)}\text{ V})^2}{2(${R.toFixed(2)}\;\Omega)} = ${theoPowerW.toFixed(4)}\text{ W} \quad (\text{sim: } ${fmPowerW.toFixed(4)}\text{ W})`,
      pmSubstitutionLatex: String.raw`P_{\text{avg,PM}} = \frac{(${Ac.toFixed(2)}\text{ V})^2}{2(${R.toFixed(2)}\;\Omega)} = ${theoPowerW.toFixed(4)}\text{ W} \quad (\text{sim: } ${pmPowerW.toFixed(4)}\text{ W})`,
      fmResultText: `${fmPowerW.toFixed(4)} W`,
      pmResultText: `${pmPowerW.toFixed(4)} W`,
      activeResultText: `${activePowerW.toFixed(4)} W`,
      beginnerExplanation:
        'Because angle modulation only twists the carrier phase θ(t) while holding the envelope fixed at Ac, both FM and PM deliver identical constant power Ac²/(2R) regardless of modulation index or message frequency.',
    },
    {
      id: 'inst-freq',
      measurementName: 'Instantaneous Phase Deviation & Instantaneous Frequency',
      equationLatex:
        cfg.activeMode === 'fm'
          ? String.raw`\phi_{\text{FM}}(t) = 2\pi k_f \int_0^t m(\tau)\,d\tau, \qquad f_{i,\text{FM}}(t) = f_c + k_f\,m(t)`
          : String.raw`\phi_{\text{PM}}(t) = k_p\,m(t), \qquad f_{i,\text{PM}}(t) = f_c + \frac{k_p}{2\pi}\frac{dm(t)}{dt}`,
      fmEquationLatex: String.raw`\theta_{\text{FM}}(t) = 2\pi f_c t + 2\pi k_f \int_0^t m(\tau)\,d\tau, \quad f_{i,\text{FM}}(t) = f_c + k_f\,m(t)`,
      pmEquationLatex: String.raw`\theta_{\text{PM}}(t) = 2\pi f_c t + k_p\,m(t), \quad f_{i,\text{PM}}(t) = f_c + \frac{k_p}{2\pi}\frac{dm(t)}{dt}`,
      variables: [
        { symbol: 'f_c', meaning: 'Unmodulated carrier center frequency', unit: 'Hz' },
        { symbol: 'A_m', meaning: 'Peak message amplitude', unit: 'V' },
        { symbol: 'k_f', meaning: 'FM frequency sensitivity', unit: 'Hz/V' },
        { symbol: 'k_p', meaning: 'PM phase sensitivity', unit: 'rad/V' },
      ],
      liveValuesUsed: [
        { label: 'fc', value: `${fc.toFixed(0)} Hz` },
        { label: 'Am', value: `${Am.toFixed(2)} V` },
        { label: 'kf (FM)', value: `${kfHzPerV.toFixed(1)} Hz/V` },
        { label: 'kp (PM)', value: `${kpRadPerV.toFixed(2)} rad/V` },
      ],
      substitutionLatex:
        cfg.activeMode === 'fm'
          ? String.raw`f_{i,\max} = ${fc.toFixed(0)} + (${kfHzPerV.toFixed(1)})(${Am.toFixed(2)}) = ${(fc + fmDeltaF).toFixed(1)}\text{ Hz}`
          : String.raw`f_{i,\max} \approx ${fc.toFixed(0)} + (${kpRadPerV.toFixed(2)})(${Am.toFixed(2)})(${fm.toFixed(0)}) = ${(fc + pmDeltaF).toFixed(1)}\text{ Hz}`,
      fmSubstitutionLatex: String.raw`\begin{aligned} k_f &= \frac{\Delta f_{\text{FM}}}{A_m} = \frac{${fmDeltaF.toFixed(1)}\text{ Hz}}{${Am.toFixed(2)}\text{ V}} = ${kfHzPerV.toFixed(1)}\text{ Hz/V} \\ f_{i,\text{FM}}(t) &\in \left[${(fc - fmDeltaF).toFixed(1)},\; ${(fc + fmDeltaF).toFixed(1)}\right]\text{ Hz} \quad (\text{sim peak: } ${fmPeakInstFreq.toFixed(1)}\text{ Hz}) \end{aligned}`,
      pmSubstitutionLatex:
        cfg.waveform === 'sine'
          ? String.raw`\begin{aligned} k_p &= \frac{\Delta\phi_{\text{PM}}}{A_m} = \frac{${effectivePmRad.toFixed(2)}\text{ rad}}{${Am.toFixed(2)}\text{ V}} = ${kpRadPerV.toFixed(2)}\text{ rad/V} \\ f_{i,\text{PM}}(t) &= ${fc.toFixed(0)} - (${kpRadPerV.toFixed(2)})(${Am.toFixed(2)})(${fm.toFixed(0)})\sin(2\pi f_m t) \in \left[${(fc - pmDeltaF).toFixed(1)},\; ${(fc + pmDeltaF).toFixed(1)}\right]\text{ Hz} \end{aligned}`
          : String.raw`\begin{aligned} k_p &= \frac{${effectivePmRad.toFixed(2)}\text{ rad}}{${Am.toFixed(2)}\text{ V}} = ${kpRadPerV.toFixed(2)}\text{ rad/V} \\ f_{i,\text{PM},\max} &= ${fc.toFixed(0)} + \frac{${kpRadPerV.toFixed(2)}}{2\pi}\max\left|\frac{dm}{dt}\right| = ${pmPeakInstFreq.toFixed(1)}\text{ Hz} \end{aligned}`,
      fmResultText: `[${fmMinInstFreq.toFixed(1)}, ${fmPeakInstFreq.toFixed(1)}] Hz`,
      pmResultText: `[${pmMinInstFreq.toFixed(1)}, ${pmPeakInstFreq.toFixed(1)}] Hz`,
      activeResultText:
        cfg.activeMode === 'fm'
          ? `Peak ${fmPeakInstFreq.toFixed(1)} Hz`
          : `Peak ${pmPeakInstFreq.toFixed(1)} Hz`,
      beginnerExplanation:
        'Carrier frequency fc sets the center around which instantaneous frequency swings. FM shifts frequency directly in proportion to message height m(t), whereas PM shifts frequency in proportion to the time derivative (slope) dm(t)/dt.',
    },
    {
      id: 'freq-dev',
      measurementName: 'Peak Frequency Deviation (Δf) & Phase Deviation (Δφ)',
      equationLatex:
        cfg.activeMode === 'fm'
          ? String.raw`\Delta f_{\text{FM}} = k_f A_m = \beta_{\text{FM}} f_m`
          : String.raw`\Delta f_{\text{PM}} = \frac{k_p}{2\pi}\max\left|\frac{dm(t)}{dt}\right| \xrightarrow{\text{sine}} \Delta\phi_{\text{PM}}\, f_m`,
      fmEquationLatex: String.raw`\Delta f_{\text{FM}} = k_f A_m, \qquad \Delta\phi_{\text{FM}} = \beta_{\text{FM}} = \frac{\Delta f_{\text{FM}}}{f_m}`,
      pmEquationLatex: String.raw`\Delta\phi_{\text{PM}} = k_p A_m, \qquad \Delta f_{\text{PM}} = \frac{k_p}{2\pi}\max\left|\frac{dm}{dt}\right| \xrightarrow{\text{sine}} \Delta\phi_{\text{PM}} f_m`,
      variables: [
        { symbol: '\\Delta f', meaning: 'Peak frequency excursion around fc', unit: 'Hz' },
        { symbol: '\\Delta\\phi', meaning: 'Peak phase excursion around 2πfct', unit: 'rad' },
        { symbol: 'A_m', meaning: 'Message amplitude', unit: 'V' },
        { symbol: 'f_m', meaning: 'Message frequency', unit: 'Hz' },
      ],
      liveValuesUsed: [
        { label: 'fm', value: `${fm.toFixed(0)} Hz` },
        { label: 'Am', value: `${Am.toFixed(2)} V` },
        { label: 'β (FM)', value: `${cfg.fmBeta.toFixed(2)} rad` },
        { label: 'Δφ (PM)', value: `${effectivePmRad.toFixed(2)} rad` },
      ],
      substitutionLatex:
        cfg.activeMode === 'fm'
          ? String.raw`\Delta f_{\text{FM}} = (${cfg.fmBeta.toFixed(2)})(${fm.toFixed(0)}\text{ Hz}) = ${fmDeltaF.toFixed(1)}\text{ Hz}`
          : String.raw`\Delta f_{\text{PM}} = (${effectivePmRad.toFixed(2)})(${fm.toFixed(0)}\text{ Hz}) = ${pmDeltaF.toFixed(1)}\text{ Hz}`,
      fmSubstitutionLatex: String.raw`\begin{aligned} \Delta f_{\text{FM}} &= k_f A_m = (${kfHzPerV.toFixed(1)}\text{ Hz/V})(${Am.toFixed(2)}\text{ V}) = ${fmDeltaF.toFixed(1)}\text{ Hz} \\ \Delta\phi_{\text{FM}} &= \frac{\Delta f_{\text{FM}}}{f_m} = \frac{${fmDeltaF.toFixed(1)}\text{ Hz}}{${fm.toFixed(0)}\text{ Hz}} = ${cfg.fmBeta.toFixed(2)}\text{ rad} \end{aligned}`,
      pmSubstitutionLatex:
        cfg.waveform === 'sine'
          ? String.raw`\begin{aligned} \Delta\phi_{\text{PM}} &= k_p A_m = (${kpRadPerV.toFixed(2)}\text{ rad/V})(${Am.toFixed(2)}\text{ V}) = ${effectivePmRad.toFixed(2)}\text{ rad} \\ \Delta f_{\text{PM}} &= \Delta\phi_{\text{PM}} \cdot f_m = (${effectivePmRad.toFixed(2)}\text{ rad})(${fm.toFixed(0)}\text{ Hz}) = ${pmDeltaF.toFixed(1)}\text{ Hz} \end{aligned}`
          : String.raw`\begin{aligned} \Delta\phi_{\text{PM}} &= k_p A_m = (${kpRadPerV.toFixed(2)}\text{ rad/V})(${Am.toFixed(2)}\text{ V}) = ${effectivePmRad.toFixed(2)}\text{ rad} \\ \Delta f_{\text{PM,meas}} &= \max|f_i(t) - ${fc.toFixed(0)}| = ${pmMeasuredDeltaF.toFixed(1)}\text{ Hz} \end{aligned}`,
      fmResultText: `Δf = ${fmDeltaF.toFixed(1)} Hz · Δφ = ${cfg.fmBeta.toFixed(2)} rad`,
      pmResultText: `Δf = ${(cfg.waveform === 'sine' ? pmDeltaF : pmMeasuredDeltaF).toFixed(1)} Hz · Δφ = ${effectivePmRad.toFixed(2)} rad`,
      activeResultText: `${activeDeltaF.toFixed(1)} Hz`,
      beginnerExplanation:
        'For a single sine wave at matched modulation index (β_FM = Δφ_PM), FM and PM produce the exact same peak frequency deviation Δf = β·fm. However, if message frequency fm doubles at fixed hardware sensitivities (kf, kp), FM keeps Δf fixed while PM doubles Δf.',
    },
    {
      id: 'mod-index',
      measurementName: 'Modulation Index (β_FM vs. β_PM) & Carson Bandwidth',
      equationLatex:
        cfg.activeMode === 'fm'
          ? String.raw`\beta_{\text{FM}} = \frac{\Delta f_{\text{FM}}}{f_m}, \qquad B_{T,\text{FM}} = 2(\beta_{\text{FM}} + 1)f_m`
          : String.raw`\beta_{\text{PM}} = \Delta\phi = k_p A_m, \qquad B_{T,\text{PM}} = 2(\beta_{\text{PM}} + 1)f_m`,
      fmEquationLatex: String.raw`\beta_{\text{FM}} = \frac{\Delta f_{\text{FM}}}{f_m} = \frac{k_f A_m}{f_m}, \qquad B_{T,\text{FM}} = 2(\Delta f_{\text{FM}} + f_m) = 2(\beta_{\text{FM}} + 1)f_m`,
      pmEquationLatex: String.raw`\beta_{\text{PM}} = \Delta\phi = k_p A_m, \qquad B_{T,\text{PM}} = 2(\Delta f_{\text{PM}} + f_m) = 2(\beta_{\text{PM}} + 1)f_m`,
      variables: [
        { symbol: '\\beta_{\\text{FM}}', meaning: 'FM modulation index (ratio Δf / fm)', unit: 'rad' },
        { symbol: '\\beta_{\\text{PM}}', meaning: 'PM modulation index (equal to peak phase deviation Δφ)', unit: 'rad' },
        { symbol: 'B_T', meaning: 'Carson approximate 98% occupied bandwidth', unit: 'Hz' },
        { symbol: 'f_m', meaning: 'Message frequency', unit: 'Hz' },
      ],
      liveValuesUsed: [
        { label: 'β_FM', value: `${cfg.fmBeta.toFixed(2)} rad` },
        { label: 'β_PM = Δφ', value: `${effectivePmRad.toFixed(2)} rad` },
        { label: 'fm', value: `${fm.toFixed(0)} Hz` },
        { label: 'fc', value: `${fc.toFixed(0)} Hz` },
      ],
      substitutionLatex:
        cfg.activeMode === 'fm'
          ? String.raw`\beta_{\text{FM}} = \frac{${fmDeltaF.toFixed(1)}}{${fm.toFixed(0)}} = ${cfg.fmBeta.toFixed(2)}, \quad B_{T,\text{FM}} = 2(${cfg.fmBeta.toFixed(2)} + 1)(${fm.toFixed(0)}) = ${fmResult.measurements.carsonBandwidthHz.toFixed(1)}\text{ Hz}`
          : String.raw`\beta_{\text{PM}} = ${effectivePmRad.toFixed(2)}, \quad B_{T,\text{PM}} = 2(${effectivePmRad.toFixed(2)} + 1)(${fm.toFixed(0)}) = ${pmResult.measurements.carsonBandwidthHz.toFixed(1)}\text{ Hz}`,
      fmSubstitutionLatex: String.raw`\begin{aligned} \beta_{\text{FM}} &= \frac{${fmDeltaF.toFixed(1)}\text{ Hz}}{${fm.toFixed(0)}\text{ Hz}} = ${cfg.fmBeta.toFixed(2)}\text{ rad} \\ B_{T,\text{FM}} &= 2(${fmDeltaF.toFixed(1)} + ${fm.toFixed(0)}) = 2(${cfg.fmBeta.toFixed(2)} + 1)(${fm.toFixed(0)}) = ${fmResult.measurements.carsonBandwidthHz.toFixed(1)}\text{ Hz} \end{aligned}`,
      pmSubstitutionLatex: String.raw`\begin{aligned} \beta_{\text{PM}} &= \Delta\phi = (${kpRadPerV.toFixed(2)}\text{ rad/V})(${Am.toFixed(2)}\text{ V}) = ${effectivePmRad.toFixed(2)}\text{ rad} \\ B_{T,\text{PM}} &= 2(${pmDeltaF.toFixed(1)} + ${fm.toFixed(0)}) = 2(${effectivePmRad.toFixed(2)} + 1)(${fm.toFixed(0)}) = ${pmResult.measurements.carsonBandwidthHz.toFixed(1)}\text{ Hz} \end{aligned}`,
      fmResultText: `β_FM = ${cfg.fmBeta.toFixed(2)} rad · BT = ${fmResult.measurements.carsonBandwidthHz.toFixed(1)} Hz`,
      pmResultText: `β_PM = ${effectivePmRad.toFixed(2)} rad · BT = ${pmResult.measurements.carsonBandwidthHz.toFixed(1)} Hz`,
      activeResultText:
        cfg.activeMode === 'fm'
          ? `β_FM = ${cfg.fmBeta.toFixed(2)} rad · BT = ${fmResult.measurements.carsonBandwidthHz.toFixed(1)} Hz`
          : `β_PM = ${effectivePmRad.toFixed(2)} rad · BT = ${pmResult.measurements.carsonBandwidthHz.toFixed(1)} Hz`,
      beginnerExplanation:
        'Notice that carrier frequency fc shifts the spectrum center without changing Δf, β, or BT. Meanwhile, increasing β_FM or Δφ_PM spreads power into more sidebands around fc and widens Carson bandwidth BT.',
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
    identicalConditions,
    breakdowns,
  };
}
