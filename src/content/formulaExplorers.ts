import type { FormulaExplorerModel } from '../types/curriculum';

const BOLTZMANN_K = 1.380649e-23;

export const formulaExplorerModels: Record<string, FormulaExplorerModel> = {
  'exp-am-efficiency': {
    id: 'exp-am-efficiency',
    summary:
      'Adjust AM modulation index μ and carrier amplitude Ac (assuming a pure sinusoidal modulating tone) to inspect carrier power, total sideband power, efficiency η, and over-modulation onset.',
    inputs: [
      {
        id: 'mu',
        label: 'Modulation Index',
        symbol: 'μ',
        unit: '',
        min: 0.1,
        max: 1.5,
        step: 0.05,
        defaultValue: 0.8,
        description: 'Linear envelope requires μ ≤ 1.0.',
      },
      {
        id: 'ac',
        label: 'Carrier Amplitude',
        symbol: 'Ac',
        unit: 'V',
        min: 1,
        max: 20,
        step: 1,
        defaultValue: 10,
        description: 'Peak unmodulated carrier amplitude across 1 Ω.',
      },
    ],
    compute: ({ mu, ac }) => {
      const pc = (ac * ac) / 2;
      const psb = (pc * mu * mu) / 2;
      const pt = pc + psb;
      const etaPct = (psb / pt) * 100;
      const overmod = mu > 1.0001;
      return {
        outputs: [
          {
            label: 'Transmission Efficiency (η)',
            value: etaPct.toFixed(2),
            unit: '%',
            highlight: true,
            statusNote: overmod
              ? '▲ OVER-MODULATED (μ > 1): Envelope reverses phase'
              : '● LINEAR ENVELOPE (μ ≤ 1)',
            statusTone: overmod ? 'danger' : 'nominal',
          },
          { label: 'Carrier Power (Pc)', value: pc.toFixed(2), unit: 'W' },
          { label: 'Sideband Power (Psb)', value: psb.toFixed(2), unit: 'W' },
          { label: 'Total Tx Power (Pt)', value: pt.toFixed(2), unit: 'W' },
        ],
        interpretation: overmod
          ? `At μ = ${mu.toFixed(2)}, 1 + μ·cos(ωmt) dips negative during troughs. A diode envelope detector will clip/rectify the waveform even though total sideband power rises to ${psb.toFixed(2)} W.`
          : `At μ = ${mu.toFixed(2)}, ${etaPct.toFixed(1)}% of transmitted power (${psb.toFixed(2)} W out of ${pt.toFixed(2)} W) carries information while ${(100 - etaPct).toFixed(1)}% remains in the unmodulated carrier (max theoretical tone efficiency is 33.33% at μ = 1).`,
      };
    },
  },

  'exp-carson-fm': {
    id: 'exp-carson-fm',
    summary:
      'Vary peak frequency deviation Δf and modulating message frequency fm to compute FM modulation index β and Carson’s 98%-power RF bandwidth BT.',
    inputs: [
      {
        id: 'deltaF',
        label: 'Peak Frequency Deviation',
        symbol: 'Δf',
        unit: 'kHz',
        min: 1,
        max: 100,
        step: 1,
        defaultValue: 75,
        description: 'Broadcast VHF FM standard is Δf = 75 kHz.',
      },
      {
        id: 'fm',
        label: 'Message Bandwidth / Tone',
        symbol: 'fm',
        unit: 'kHz',
        min: 1,
        max: 30,
        step: 1,
        defaultValue: 15,
        description: 'Broadcast FM audio baseband limit is fm = 15 kHz.',
      },
    ],
    compute: ({ deltaF, fm }) => {
      const beta = deltaF / fm;
      const bt = 2 * (deltaF + fm);
      const isNarrowband = beta < 0.3;
      const isWideband = beta >= 1.0;
      const regimeLabel = isNarrowband
        ? '● NBFM (β < 0.3, ≈ 2·fm)'
        : isWideband
          ? '● WBFM (β ≥ 1.0)'
          : '▲ TRANSITION (0.3 ≤ β < 1.0)';
      return {
        outputs: [
          {
            label: 'Carson Bandwidth (BT)',
            value: bt.toFixed(1),
            unit: 'kHz',
            highlight: true,
          },
          {
            label: 'Modulation Index (β = Δf / fm)',
            value: beta.toFixed(2),
            unit: 'rad',
            statusNote: regimeLabel,
            statusTone: isNarrowband ? 'warning' : 'nominal',
          },
          { label: '2·(β + 1)·fm Check', value: (2 * (beta + 1) * fm).toFixed(1), unit: 'kHz' },
          { label: 'AM/DSB Equivalent (2·fm)', value: (2 * fm).toFixed(1), unit: 'kHz' },
        ],
        interpretation: `With Δf = ${deltaF} kHz and fm = ${fm} kHz, β = ${beta.toFixed(2)} and Carson’s rule gives BT = 2(${deltaF} + ${fm}) = ${bt.toFixed(1)} kHz—requiring ${(bt / (2 * fm)).toFixed(2)}× the RF spectrum of DSB-SC (${(2 * fm).toFixed(1)} kHz) in exchange for angle-modulation noise immunity.`,
      };
    },
  },

  'exp-awgn-noise': {
    id: 'exp-awgn-noise',
    summary:
      'Compute one-sided thermal noise power spectral density N0 = kB·Tsys and total bandpass AWGN noise power N = N0·B across a receiver filter bandwidth B.',
    inputs: [
      {
        id: 'tempK',
        label: 'System Noise Temperature',
        symbol: 'Tsys',
        unit: 'K',
        min: 20,
        max: 1000,
        step: 10,
        defaultValue: 290,
        description: 'Room-temperature reference is 290 K; deep-space LNAs run 20–75 K.',
      },
      {
        id: 'bwKhz',
        label: 'Receiver Bandwidth',
        symbol: 'B',
        unit: 'kHz',
        min: 1,
        max: 1000,
        step: 5,
        defaultValue: 200,
        description: 'Positive-frequency noise bandwidth of the IF/RF bandpass filter.',
      },
    ],
    compute: ({ tempK, bwKhz }) => {
      const n0 = BOLTZMANN_K * tempK; // W/Hz
      const n0DbmHz = 10 * Math.log10(n0 * 1000);
      const bHz = bwKhz * 1000;
      const noiseW = n0 * bHz;
      const noiseDbm = 10 * Math.log10(noiseW * 1000);
      return {
        outputs: [
          {
            label: 'Total Noise Power (N = N0·B)',
            value: noiseDbm.toFixed(2),
            unit: 'dBm',
            highlight: true,
          },
          {
            label: 'Linear Noise Power (N)',
            value: noiseW.toExponential(3),
            unit: 'W',
          },
          {
            label: 'One-Sided PSD (N0)',
            value: n0DbmHz.toFixed(2),
            unit: 'dBm/Hz',
          },
          {
            label: 'Two-Sided PSD (N0 / 2)',
            value: (n0 / 2).toExponential(3),
            unit: 'W/Hz',
          },
        ],
        interpretation: `At Tsys = ${tempK} K, thermal noise density is N0 = ${n0DbmHz.toFixed(2)} dBm/Hz. Integrating across B = ${bwKhz} kHz admits N = ${noiseDbm.toFixed(2)} dBm (${noiseW.toExponential(2)} W). Widening B by 10× adds +10 dB to total noise floor.`,
      };
    },
  },

  'exp-lo-phase-error': {
    id: 'exp-lo-phase-error',
    summary:
      'Evaluate how a local oscillator phase offset φerr attenuates coherent DSB-SC demodulated amplitude by cos(φerr) and degrades recovered signal power.',
    inputs: [
      {
        id: 'phiDeg',
        label: 'LO Phase Error',
        symbol: 'φerr',
        unit: 'deg',
        min: 0,
        max: 90,
        step: 1,
        defaultValue: 30,
        description: '0° = ideal phase lock; 90° = complete quadrature null.',
      },
      {
        id: 'ac',
        label: 'Normalized Carrier Scale',
        symbol: 'Ac',
        unit: 'V',
        min: 1,
        max: 10,
        step: 0.5,
        defaultValue: 2,
      },
    ],
    compute: ({ phiDeg, ac }) => {
      const rad = (phiDeg * Math.PI) / 180;
      const cosPhi = Math.cos(rad);
      const sinPhi = Math.sin(rad);
      const recoveredAmp = ac * cosPhi;
      const powerLossDb = cosPhi > 1e-6 ? 20 * Math.log10(cosPhi) : -120;
      const isNull = phiDeg >= 85;
      const isSevere = phiDeg >= 45 && phiDeg < 85;
      return {
        outputs: [
          {
            label: 'Attenuation Factor cos(φerr)',
            value: cosPhi.toFixed(4),
            unit: '×',
            highlight: true,
            statusNote: isNull
              ? '▲ QUADRATURE NULL (Output ≈ 0)'
              : isSevere
                ? '▲ > 3 dB COHERENT LOSS'
                : '● ACCEPTABLE LOCK',
            statusTone: isNull ? 'danger' : isSevere ? 'warning' : 'nominal',
          },
          {
            label: 'Recovered Peak Scale',
            value: recoveredAmp.toFixed(3),
            unit: 'V',
          },
          {
            label: 'Power Loss (20·log10|cos φ|)',
            value: powerLossDb <= -100 ? '< -100' : powerLossDb.toFixed(2),
            unit: 'dB',
          },
          {
            label: 'Quadrature Leakage sin(φerr)',
            value: sinPhi.toFixed(4),
            unit: '×',
          },
        ],
        interpretation: `A ${phiDeg}° LO phase offset multiplies recovered DSB-SC amplitude by cos(${phiDeg}°) = ${cosPhi.toFixed(3)} (${powerLossDb <= -100 ? '< -100' : powerLossDb.toFixed(2)} dB power loss). In SSB/QAM systems, the quadrature component sin(${phiDeg}°) = ${sinPhi.toFixed(3)} simultaneously leaks Hilbert or orthogonal crosstalk.`,
      };
    },
  },

  'exp-rect-pulse': {
    id: 'exp-rect-pulse',
    summary:
      'Explore time-bandwidth reciprocity for a rectangular pulse rect(t/τ) whose Fourier transform is τ·sinc(fτ).',
    inputs: [
      {
        id: 'tauUs',
        label: 'Pulse Duration',
        symbol: 'τ',
        unit: 'μs',
        min: 0.5,
        max: 50,
        step: 0.5,
        defaultValue: 2,
        description: 'Shorter pulses spread energy over wider frequency bands.',
      },
      {
        id: 'amp',
        label: 'Pulse Amplitude',
        symbol: 'A',
        unit: 'V',
        min: 1,
        max: 10,
        step: 0.5,
        defaultValue: 1,
      },
    ],
    compute: ({ tauUs, amp }) => {
      const tauSec = tauUs * 1e-6;
      const firstNullKhz = 1 / (tauSec * 1000);
      const dcSpectralPeak = amp * tauUs; // V * us = uV*s
      const twoSidedMainLobeKhz = 2 * firstNullKhz;
      return {
        outputs: [
          {
            label: 'First-Null Bandwidth (1 / τ)',
            value: firstNullKhz >= 1000 ? `${(firstNullKhz / 1000).toFixed(3)}` : firstNullKhz.toFixed(1),
            unit: firstNullKhz >= 1000 ? 'MHz' : 'kHz',
            highlight: true,
          },
          {
            label: 'Two-Sided Main Lobe (2 / τ)',
            value: twoSidedMainLobeKhz >= 1000 ? `${(twoSidedMainLobeKhz / 1000).toFixed(3)}` : twoSidedMainLobeKhz.toFixed(1),
            unit: twoSidedMainLobeKhz >= 1000 ? 'MHz' : 'kHz',
          },
          {
            label: 'DC Spectral Magnitude |X(0)| = A·τ',
            value: dcSpectralPeak.toFixed(2),
            unit: 'μV·s',
          },
          {
            label: 'Time-Bandwidth Product (τ · Bnull)',
            value: '1.00',
            unit: 'dimensionless',
          },
        ],
        interpretation: `A ${tauUs} μs rectangular pulse places its first spectral zero crossing at f = 1/τ = ${firstNullKhz >= 1000 ? `${(firstNullKhz / 1000).toFixed(2)} MHz` : `${firstNullKhz.toFixed(1)} kHz`}. Halving pulse width τ immediately doubles occupied main-lobe bandwidth.`,
      };
    },
  },

  'exp-wbfm-fom': {
    id: 'exp-wbfm-fom',
    summary:
      'Compute Wideband FM Figure of Merit (3/2)·β² and resulting post-detection output SNR above the FM threshold.',
    inputs: [
      {
        id: 'beta',
        label: 'FM Modulation Index',
        symbol: 'β',
        unit: '',
        min: 0.5,
        max: 8.0,
        step: 0.25,
        defaultValue: 3.5,
      },
      {
        id: 'gammaDb',
        label: 'Baseband Reference SNR',
        symbol: 'γ',
        unit: 'dB',
        min: 4,
        max: 30,
        step: 1,
        defaultValue: 16,
        description: 'γ = SR / (N0 · W). Threshold collapse occurs around ~10–12 dB pre-detection SNR.',
      },
    ],
    compute: ({ beta, gammaDb }) => {
      const fomLinear = 1.5 * beta * beta;
      const fomDb = 10 * Math.log10(fomLinear);
      const gammaLinear = Math.pow(10, gammaDb / 10);
      const snrOutDb = 10 * Math.log10(gammaLinear * fomLinear);
      // Approximate pre-detection SNR = gamma / (2*(beta+1))
      const preDetSnrDb = 10 * Math.log10(gammaLinear / (2 * (beta + 1)));
      const belowThreshold = preDetSnrDb < 10.5;
      return {
        outputs: [
          {
            label: 'WBFM Figure of Merit (3/2·β²)',
            value: fomLinear.toFixed(2),
            unit: `(${fomDb.toFixed(2)} dB)`,
            highlight: true,
          },
          {
            label: 'Ideal Output SNR (γ · FoM)',
            value: belowThreshold ? 'Threshold Collapse' : snrOutDb.toFixed(2),
            unit: belowThreshold ? '' : 'dB',
            statusNote: belowThreshold
              ? '▲ BELOW FM THRESHOLD (Pre-det SNR < 10.5 dB)'
              : '● ABOVE FM THRESHOLD',
            statusTone: belowThreshold ? 'danger' : 'nominal',
          },
          {
            label: 'Pre-Detection SNR in BT',
            value: preDetSnrDb.toFixed(2),
            unit: 'dB',
          },
          {
            label: 'Bandwidth Expansion BT / fm',
            value: (2 * (beta + 1)).toFixed(1),
            unit: '×',
          },
        ],
        interpretation: belowThreshold
          ? `Because Carson bandwidth BT = ${(2 * (beta + 1)).toFixed(1)}·fm admits more pre-detection noise, the pre-detection SNR drops to ${preDetSnrDb.toFixed(1)} dB (< 10.5 dB), triggering impulsive click-noise collapse before the ideal ${fomDb.toFixed(1)} dB FoM gain can be realized.`
          : `At β = ${beta.toFixed(2)}, WBFM provides a Figure of Merit of ${fomLinear.toFixed(2)} (+${fomDb.toFixed(2)} dB over baseband/DSB-SC), boosting γ = ${gammaDb} dB to an output SNR of ${snrOutDb.toFixed(2)} dB while pre-detection SNR (${preDetSnrDb.toFixed(1)} dB) remains safely above threshold.`,
      };
    },
  },

  'exp-parseval-power': {
    id: 'exp-parseval-power',
    summary:
      'Apply Parseval’s Theorem to a ±A square wave by summing harmonic powers ∑|cn|² across the first N odd harmonics and comparing against exact time-domain power A².',
    inputs: [
      {
        id: 'amp',
        label: 'Square Wave Amplitude',
        symbol: 'A',
        unit: 'V',
        min: 0.5,
        max: 10,
        step: 0.5,
        defaultValue: 1,
      },
      {
        id: 'oddTerms',
        label: 'Included Odd Harmonics',
        symbol: 'N',
        unit: 'terms',
        min: 1,
        max: 25,
        step: 1,
        defaultValue: 3,
        description: 'N = 3 includes harmonics n = 1, 3, 5.',
      },
    ],
    compute: ({ amp, oddTerms }) => {
      const totalPower = amp * amp; // For ±A square wave, x^2(t) = A^2 everywhere
      let capturedPower = 0;
      for (let k = 1; k <= oddTerms; k++) {
        const n = 2 * k - 1;
        // |c_n| = 2A / (n*pi), two-sided power = 2 * |c_n|^2 = 8A^2 / (n^2 * pi^2)
        capturedPower += (8 * amp * amp) / (n * n * Math.PI * Math.PI);
      }
      const pct = (capturedPower / totalPower) * 100;
      const highestHarmonic = 2 * oddTerms - 1;
      return {
        outputs: [
          {
            label: 'Captured Harmonic Power',
            value: capturedPower.toFixed(4),
            unit: 'W',
            highlight: true,
          },
          {
            label: 'Exact Total Power (A²)',
            value: totalPower.toFixed(4),
            unit: 'W',
          },
          {
            label: 'Percentage of Total Power',
            value: pct.toFixed(2),
            unit: '%',
            statusNote: pct >= 90 ? '● > 90% ENERGY CAPTURED' : '▲ TRUNCATED SPECTRUM',
            statusTone: pct >= 90 ? 'nominal' : 'warning',
          },
          {
            label: 'Highest Harmonic Order',
            value: `n = ${highestHarmonic}`,
            unit: '·f0',
          },
        ],
        interpretation: `Summing the first ${oddTerms} odd harmonics (up to ${highestHarmonic}·f0) via Parseval’s identity ∑|cn|² recovers ${capturedPower.toFixed(4)} W out of ${totalPower.toFixed(4)} W (${pct.toFixed(2)}% of total square-wave power).`,
      };
    },
  },
};
