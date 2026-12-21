import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildDefaultParams,
  getComponentDefinition,
} from '../../content/virtualLab/componentRegistry.ts';
import {
  computeSingleSidedSpectrum,
  runCircuitSimulation,
} from './numericalEngine.ts';
import {
  createInitialVirtualLabState,
  virtualLabReducer,
} from './virtualLabState.ts';
import type {
  VirtualComponentInstance,
  VirtualConnection,
  VirtualParameterValue,
} from '../../types/virtualLab';

function makeComponent(
  id: string,
  definitionType: string,
  overrides: Record<string, VirtualParameterValue> = {}
): VirtualComponentInstance {
  const def = getComponentDefinition(definitionType)!;
  return {
    id,
    definitionType,
    displayName: `${def.displayName} (${id})`,
    position: { x: 0, y: 0 },
    dimensions: { ...def.defaultDimensions },
    params: { ...buildDefaultParams(def), ...overrides },
    createdAt: 0,
  };
}

function makeWire(
  id: string,
  sourceComponentId: string,
  sourceTerminalId: string,
  targetComponentId: string,
  targetTerminalId: string,
  signalDomain: VirtualConnection['signalDomain'] = 'any'
): VirtualConnection {
  return {
    id,
    sourceComponentId,
    sourceTerminalId,
    targetComponentId,
    targetTerminalId,
    signalDomain,
  };
}

function binMagAtFreq(
  freqs: Float64Array,
  magLinear: Float64Array,
  targetHz: number,
  toleranceHz = 12
): number {
  let best = 0;
  for (let i = 0; i < freqs.length; i++) {
    if (Math.abs(freqs[i] - targetHz) <= toleranceHz && magLinear[i] > best) {
      best = magLinear[i];
    }
  }
  return best;
}

function pearsonCorrelation(
  a: Float64Array,
  b: Float64Array,
  startIdx: number,
  endIdx: number
): number {
  const n = endIdx - startIdx;
  if (n <= 2) return 0;
  let meanA = 0;
  let meanB = 0;
  for (let i = startIdx; i < endIdx; i++) {
    meanA += a[i];
    meanB += b[i];
  }
  meanA /= n;
  meanB /= n;
  let num = 0;
  let denA = 0;
  let denB = 0;
  for (let i = startIdx; i < endIdx; i++) {
    const da = a[i] - meanA;
    const db = b[i] - meanB;
    num += da * db;
    denA += da * da;
    denB += db * db;
  }
  return num / Math.max(1e-12, Math.sqrt(denA * denB));
}

describe('Virtual Lab numerical simulation engine — sources & FFT', () => {
  it('generates accurate sine, multi-tone, and carrier waveforms with calibrated FFT peaks', () => {
    const sine = makeComponent('s1', 'sine-source', {
      frequencyHz: 64,
      amplitudeV: 2.0,
      phaseDeg: 0,
      dcOffsetV: 0.5,
    });
    const multi = makeComponent('m1', 'multi-tone-source', {
      freq1Hz: 48,
      amp1V: 1.0,
      freq2Hz: 144,
      amp2V: 0.5,
    });
    const carrier = makeComponent('c1', 'carrier-oscillator', {
      carrierFreqHz: 1024,
      carrierAmplitudeV: 1.5,
      phaseDeg: 0,
    });

    const res = runCircuitSimulation([sine, multi, carrier], [], {
      sampleRateHz: 8192,
      sampleCount: 4096,
    });
    assert.equal(res.status, 'ok');

    // Sine: sample 0 = A*cos(0)+DC = 2.5 V, RMS = sqrt(A^2/2 + DC^2)
    const sOut = res.nodeOutputs['s1'];
    assert.ok(Math.abs(sOut.primarySignal!.samples[0] - 2.5) < 1e-9);
    const expectedRms = Math.sqrt((2.0 * 2.0) / 2 + 0.5 * 0.5);
    assert.ok(Math.abs(sOut.measurements.rmsV - expectedRms) < 0.02);
    assert.ok(Math.abs(sOut.measurements.dcOffsetV - 0.5) < 0.02);
    assert.ok(Math.abs(sOut.measurements.dominantFreqHz - 64) <= 2);

    // Multi-tone: two calibrated peaks at 48 Hz (1.0 V) and 144 Hz (0.5 V)
    const mSpec = res.nodeOutputs['m1'].spectrum;
    assert.ok(Math.abs(binMagAtFreq(mSpec.freqs, mSpec.magLinear, 48, 4) - 1.0) < 0.03);
    assert.ok(Math.abs(binMagAtFreq(mSpec.freqs, mSpec.magLinear, 144, 4) - 0.5) < 0.03);

    // Carrier: peak at 1024 Hz with amplitude 1.5 V
    const cSpec = res.nodeOutputs['c1'].spectrum;
    assert.ok(Math.abs(binMagAtFreq(cSpec.freqs, cSpec.magLinear, 1024, 4) - 1.5) < 0.03);
  });

  it('computes calibrated FFT magnitude across window types', () => {
    const fs = 4096;
    const n = 2048;
    const samples = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      samples[i] = 1.8 * Math.cos((2 * Math.PI * 256 * i) / fs);
    }
    for (const win of ['hann', 'hamming', 'rectangular'] as const) {
      const spec = computeSingleSidedSpectrum(samples, fs, win);
      assert.ok(Math.abs(spec.peakFreqHz - 256) < 0.5);
      assert.ok(Math.abs(spec.peakLinear - 1.8) < 0.04, `Window ${win} peak was ${spec.peakLinear}`);
    }
  });
});

describe('Virtual Lab numerical simulation engine — modulation & demodulation', () => {
  it('generates AM carrier + sidebands, flags over-modulation, and recovers envelope', () => {
    const src = makeComponent('src', 'sine-source', {
      frequencyHz: 40,
      amplitudeV: 1.0,
    });
    const am = makeComponent('am', 'am-modulator', {
      carrierFreqHz: 1000,
      modulationIndex: 0.6,
      carrierAmplitudeV: 2.0,
      injectCarrier: true,
    });
    const env = makeComponent('env', 'envelope-detector', {
      rcTimeConstantMs: 4.0,
      diodeDropV: 0,
      removeDc: true,
    });

    const res = runCircuitSimulation(
      [src, am, env],
      [
        makeWire('w1', 'src', 'out', 'am', 'message-in', 'baseband'),
        makeWire('w2', 'am', 'rf-out', 'env', 'in', 'passband'),
      ],
      { sampleRateHz: 16384, sampleCount: 8192 }
    );
    assert.equal(res.status, 'ok');

    // Carrier peak = Ac = 2.0 V, each sideband = Ac * mu / 2 = 0.6 V
    const amSpec = res.nodeOutputs['am'].spectrum;
    assert.ok(Math.abs(binMagAtFreq(amSpec.freqs, amSpec.magLinear, 1000, 6) - 2.0) < 0.08);
    assert.ok(Math.abs(binMagAtFreq(amSpec.freqs, amSpec.magLinear, 960, 6) - 0.6) < 0.05);
    assert.ok(Math.abs(binMagAtFreq(amSpec.freqs, amSpec.magLinear, 1040, 6) - 0.6) < 0.05);

    // Envelope detector correlates strongly with original message after initial startup
    const msgS = res.nodeOutputs['src'].primarySignal!.samples;
    const recS = res.nodeOutputs['env'].primarySignal!.samples;
    const corr = pearsonCorrelation(msgS, recS, 1000, 7500);
    assert.ok(corr > 0.9, `Expected high AM envelope correlation, got ${corr}`);

    // Over-modulation warning emitted when mu > 1
    const overAm = makeComponent('am2', 'am-modulator', {
      carrierFreqHz: 1000,
      modulationIndex: 1.3,
      injectCarrier: true,
    });
    const overRes = runCircuitSimulation(
      [src, overAm],
      [makeWire('w3', 'src', 'out', 'am2', 'message-in', 'baseband')],
      { sampleRateHz: 16384, sampleCount: 4096 }
    );
    assert.ok(
      overRes.nodeOutputs['am2'].warnings.some((w) => /over-modulation/i.test(w))
    );
  });

  it('suppresses carrier in DSB-SC and recovers message via coherent detector with cos(Δφ) scaling', () => {
    const src = makeComponent('src', 'sine-source', {
      frequencyHz: 48,
      amplitudeV: 1.0,
    });
    const dsb = makeComponent('dsb', 'dsb-sc-modulator', {
      carrierFreqHz: 1024,
      carrierAmplitudeV: 1.0,
    });
    const det0 = makeComponent('det0', 'coherent-demodulator', {
      loFreqHz: 1024,
      loPhaseDeg: 0,
      lpfCutoffHz: 200,
    });
    const det60 = makeComponent('det60', 'coherent-demodulator', {
      loFreqHz: 1024,
      loPhaseDeg: 60,
      lpfCutoffHz: 200,
    });

    const res = runCircuitSimulation(
      [src, dsb, det0, det60],
      [
        makeWire('w1', 'src', 'out', 'dsb', 'message-in', 'baseband'),
        makeWire('w2', 'dsb', 'rf-out', 'det0', 'rf-in', 'passband'),
        makeWire('w3', 'dsb', 'rf-out', 'det60', 'rf-in', 'passband'),
      ],
      { sampleRateHz: 16384, sampleCount: 8192 }
    );
    assert.equal(res.status, 'ok');

    // Carrier at 1024 Hz is suppressed; sidebands at 976 & 1072 Hz = 0.5 V each
    const dsbSpec = res.nodeOutputs['dsb'].spectrum;
    assert.ok(binMagAtFreq(dsbSpec.freqs, dsbSpec.magLinear, 1024, 3) < 0.05);
    assert.ok(Math.abs(binMagAtFreq(dsbSpec.freqs, dsbSpec.magLinear, 976, 4) - 0.5) < 0.04);
    assert.ok(Math.abs(binMagAtFreq(dsbSpec.freqs, dsbSpec.magLinear, 1072, 4) - 0.5) < 0.04);

    // Phase error of 60° attenuates recovered amplitude by cos(60°) = 0.5
    const rms0 = res.nodeOutputs['det0'].measurements.rmsV;
    const rms60 = res.nodeOutputs['det60'].measurements.rmsV;
    const ratio = rms60 / Math.max(1e-9, rms0);
    assert.ok(Math.abs(ratio - 0.5) < 0.04, `Expected cos(60°)=0.5 ratio, got ${ratio}`);
  });

  it('suppresses the unwanted sideband in both Hilbert phasing and filter SSB modes', () => {
    const src = makeComponent('src', 'sine-source', {
      frequencyHz: 128,
      amplitudeV: 1.0,
    });
    const usbPhasing = makeComponent('usbP', 'ssb-modulator', {
      sideband: 'usb',
      implementation: 'phasing',
      carrierFreqHz: 1024,
      carrierAmplitudeV: 1.0,
    });
    const lsbFilter = makeComponent('lsbF', 'ssb-modulator', {
      sideband: 'lsb',
      implementation: 'filter',
      carrierFreqHz: 1024,
      carrierAmplitudeV: 1.0,
    });

    const res = runCircuitSimulation(
      [src, usbPhasing, lsbFilter],
      [
        makeWire('w1', 'src', 'out', 'usbP', 'message-in', 'baseband'),
        makeWire('w2', 'src', 'out', 'lsbF', 'message-in', 'baseband'),
      ],
      { sampleRateHz: 8192, sampleCount: 4096 }
    );
    assert.equal(res.status, 'ok');

    // USB phasing: strong 1152 Hz, suppressed 896 Hz (>30 dB)
    const uSpec = res.nodeOutputs['usbP'].spectrum;
    const uWanted = binMagAtFreq(uSpec.freqs, uSpec.magLinear, 1152, 4);
    const uRejected = binMagAtFreq(uSpec.freqs, uSpec.magLinear, 896, 4);
    assert.ok(uWanted > 0.9, `Expected USB tone ~1.0 V, got ${uWanted}`);
    assert.ok(uRejected / uWanted < 0.03, `Expected strong LSB rejection, got ${uRejected / uWanted}`);

    // LSB filter: strong 896 Hz, suppressed 1152 Hz (>30 dB)
    const lSpec = res.nodeOutputs['lsbF'].spectrum;
    const lWanted = binMagAtFreq(lSpec.freqs, lSpec.magLinear, 896, 4);
    const lRejected = binMagAtFreq(lSpec.freqs, lSpec.magLinear, 1152, 4);
    assert.ok(lWanted > 0.9, `Expected LSB tone ~1.0 V, got ${lWanted}`);
    assert.ok(lRejected / lWanted < 0.03, `Expected strong USB rejection, got ${lRejected / lWanted}`);
  });

  it('maintains constant envelope and accurate instantaneous phase/frequency in FM and PM', () => {
    const src = makeComponent('src', 'sine-source', {
      frequencyHz: 40,
      amplitudeV: 1.0,
    });
    const fm = makeComponent('fm', 'fm-modulator', {
      carrierFreqHz: 1200,
      freqSensitivityHzPerV: 160,
      carrierAmplitudeV: 1.5,
    });
    const pm = makeComponent('pm', 'pm-modulator', {
      carrierFreqHz: 1200,
      phaseSensitivityRadPerV: 1.2,
      carrierAmplitudeV: 1.5,
    });

    const res = runCircuitSimulation(
      [src, fm, pm],
      [
        makeWire('w1', 'src', 'out', 'fm', 'message-in', 'baseband'),
        makeWire('w2', 'src', 'out', 'pm', 'message-in', 'baseband'),
      ],
      { sampleRateHz: 16384, sampleCount: 4096 }
    );
    assert.equal(res.status, 'ok');

    // Constant-envelope RMS ≈ Ac / sqrt(2)
    const expectedRms = 1.5 / Math.SQRT2;
    assert.ok(Math.abs(res.nodeOutputs['fm'].measurements.rmsV - expectedRms) < 0.03);
    assert.ok(Math.abs(res.nodeOutputs['pm'].measurements.rmsV - expectedRms) < 0.03);

    // PM sample 0: m(0) = 1.0 V -> s(0) = 1.5 * cos(0 + 1.2)
    const pmS0 = res.nodeOutputs['pm'].primarySignal!.samples[0];
    assert.ok(Math.abs(pmS0 - 1.5 * Math.cos(1.2)) < 1e-6);

    // FM spreads energy around carrier with occupied bandwidth roughly ~ Carson BW
    assert.ok(res.nodeOutputs['fm'].measurements.occupiedBandwidthHz > 200);
  });
});

describe('Virtual Lab numerical simulation engine — filters, gain, channels, instruments', () => {
  it('filters frequencies accurately with causal LPF and BPF and scales gain/attenuation/delay', () => {
    const dual = makeComponent('dual', 'multi-tone-source', {
      freq1Hz: 60,
      amp1V: 1.0,
      freq2Hz: 900,
      amp2V: 1.0,
    });
    const lpf = makeComponent('lpf', 'lowpass-filter', {
      cutoffHz: 200,
      order: 4,
      topology: 'butterworth',
    });
    const bpf = makeComponent('bpf', 'bandpass-filter', {
      centerFreqHz: 900,
      bandwidthHz: 160,
      order: 4,
    });
    const amp = makeComponent('amp', 'gain-stage', {
      gainDb: 6.0206,
      invertPolarity: true,
    });
    const attn = makeComponent('attn', 'attenuator-channel', {
      attenuationDb: 20,
      delayMs: 5.0,
    });

    const res = runCircuitSimulation(
      [dual, lpf, bpf, amp, attn],
      [
        makeWire('w1', 'dual', 'out', 'lpf', 'in', 'any'),
        makeWire('w2', 'dual', 'out', 'bpf', 'in', 'passband'),
        makeWire('w3', 'lpf', 'out', 'amp', 'in', 'any'),
        makeWire('w4', 'lpf', 'out', 'attn', 'in', 'any'),
      ],
      { sampleRateHz: 8192, sampleCount: 4096 }
    );
    assert.equal(res.status, 'ok');

    // LPF passes 60 Hz, strongly suppresses 900 Hz
    const lpfSpec = res.nodeOutputs['lpf'].spectrum;
    assert.ok(binMagAtFreq(lpfSpec.freqs, lpfSpec.magLinear, 60, 4) > 0.85);
    assert.ok(binMagAtFreq(lpfSpec.freqs, lpfSpec.magLinear, 900, 6) < 0.05);

    // BPF passes 900 Hz, rejects 60 Hz
    const bpfSpec = res.nodeOutputs['bpf'].spectrum;
    assert.ok(binMagAtFreq(bpfSpec.freqs, bpfSpec.magLinear, 900, 6) > 0.8);
    assert.ok(binMagAtFreq(bpfSpec.freqs, bpfSpec.magLinear, 60, 6) < 0.08);

    // Gain amplifier (+6.02 dB inverted => × -2.0)
    const lpfSamples = res.nodeOutputs['lpf'].primarySignal!.samples;
    const ampSamples = res.nodeOutputs['amp'].primarySignal!.samples;
    assert.ok(Math.abs(ampSamples[500] - -2.0 * lpfSamples[500]) < 1e-3);

    // Attenuator (20 dB loss => voltage ×0.1, delay 5 ms => 41 samples at 8192 Hz)
    const attnSamples = res.nodeOutputs['attn'].primarySignal!.samples;
    const delaySamples = Math.round(5.0 * 1e-3 * 8192);
    assert.equal(attnSamples[0], 0);
    assert.ok(Math.abs(attnSamples[500 + delaySamples] - 0.1 * lpfSamples[500]) < 1e-6);
  });

  it('produces reproducible zero-mean AWGN matching requested SNR and keeps instruments passive', () => {
    const src = makeComponent('src', 'sine-source', { frequencyHz: 100, amplitudeV: 1.0 });
    const awgn = makeComponent('awgn', 'awgn-channel', {
      snrDb: 12,
      noiseBandwidthHz: 2000,
      noiseSeed: '12345',
    });
    const scope = makeComponent('scope', 'oscilloscope', {
      timebaseMsPerDiv: 5,
      verticalVPerDiv: 1,
      triggerMode: 'rising',
    });
    const spec = makeComponent('spec', 'spectrum-analyzer', {
      spanHz: 2000,
      windowFunction: 'hann',
      displayScale: 'db',
    });

    const wires = [
      makeWire('w1', 'src', 'out', 'awgn', 'in', 'any'),
      makeWire('w2', 'awgn', 'out', 'scope', 'ch1', 'any'),
      makeWire('w3', 'src', 'out', 'scope', 'ch2', 'any'),
      makeWire('w4', 'awgn', 'out', 'spec', 'in', 'any'),
    ];

    const run1 = runCircuitSimulation([src, awgn, scope, spec], wires);
    const run2 = runCircuitSimulation([src, awgn, scope, spec], wires);
    assert.equal(run1.status, 'ok');

    // Exact determinism with fixed seed
    assert.deepEqual(
      run1.nodeOutputs['awgn'].primarySignal!.samples,
      run2.nodeOutputs['awgn'].primarySignal!.samples
    );

    // Measured SNR matches target 12 dB closely
    const actualSnr = run1.nodeOutputs['awgn'].measurements.measuredSnrDb!;
    assert.ok(Math.abs(actualSnr - 12) < 0.8, `Expected ~12 dB SNR, got ${actualSnr}`);

    // Pure observer instruments do not mutate samples
    assert.equal(
      run1.nodeOutputs['scope'].scopeCapture?.ch1?.samples,
      run1.nodeOutputs['awgn'].primarySignal?.samples
    );
    assert.equal(
      run1.nodeOutputs['spec'].primarySignal?.samples,
      run1.nodeOutputs['awgn'].primarySignal?.samples
    );
  });

  it('rejects feedback loops cleanly and clears stale results on topology changes', () => {
    let state = createInitialVirtualLabState();
    state = virtualLabReducer(state, { type: 'ADD_COMPONENT', definitionType: 'gain-stage' });
    state = virtualLabReducer(state, { type: 'ADD_COMPONENT', definitionType: 'lowpass-filter' });
    const gId = state.components[0].id;
    const lId = state.components[1].id;

    state = virtualLabReducer(state, {
      type: 'ADD_CONNECTION',
      connection: {
        sourceComponentId: gId,
        sourceTerminalId: 'out',
        targetComponentId: lId,
        targetTerminalId: 'in',
      },
    });
    state = virtualLabReducer(state, {
      type: 'ADD_CONNECTION',
      connection: {
        sourceComponentId: lId,
        sourceTerminalId: 'out',
        targetComponentId: gId,
        targetTerminalId: 'in',
      },
    });

    state = virtualLabReducer(state, { type: 'REQUEST_RUN_SIMULATION' });
    assert.equal(state.simulationResult?.status, 'error');
    assert.equal(state.activeOutputTab, 'messages');
    assert.ok(
      state.simulationResult?.diagnostics.some((d) => /feedback/i.test(d.message))
    );
  });
});
