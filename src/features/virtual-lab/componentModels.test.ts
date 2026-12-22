// @ts-expect-error bun:test types are provided by the Bun runtime
import { describe, expect, it } from 'bun:test';
import {
  complex,
  complexDiv,
  complexMag,
} from './complexImpedance';
import {
  buildTwoPortStandaloneReport,
  formatEngineeringReportCsv,
  formatEngineeringReportHtml,
} from './measurementEngine';
import {
  buildMatchingReportData,
  exportMatchingDesignJson,
  matchingCandidateToTwoPortDataset,
  synthesizeMatchingNetworks,
} from './matchingSynthesis';
import { abcdToS } from './sParameters';
import {
  BOLTZMANN_CONSTANT_J_PER_K,
  createDefaultNonIdealModelForElement,
  evaluateCapacitorPoint,
  evaluateInductorPoint,
  evaluateMatchingElementWithModel,
  evaluatePassiveThermalNoise,
  evaluateResistorPoint,
  evaluateTransmissionLineLossPoint,
  resolveCapacitorParams,
  resolveInductorParams,
  validateComponentModel,
} from './componentModels';
import {
  buildMatchingModelReportSummary,
  compareIdealVsNonIdeal,
  evaluateMatchingNetworkLossAware,
  exportMatchingDesignV2Json,
  importMatchingDesignAutoJson,
  optimizeMatchingLossAware,
} from './lossAwareMatching';
import type {
  CapacitorModelConfig,
  InductorModelConfig,
  MatchingElementModelMap,
  ResistorModelConfig,
  TransmissionLineModelConfig,
} from '../../types/virtualLabComponentModels';
import type { MatchingElement } from '../../types/virtualLabMatching';

function expectClose(actual: number, expected: number, tol: number, label = '') {
  const diff = Math.abs(actual - expected);
  if (!(diff <= tol)) {
    throw new Error(`${label ? `${label}: ` : ''}expected ${actual} within ${tol} of ${expected} (diff=${diff})`);
  }
}

describe('Non-Ideal RF Component Models & Loss-Aware Matching', () => {
  it('1. evaluates ideal inductor impedance Z = jωL exactly', () => {
    const f = 1e9;
    const l = 10e-9;
    const m: InductorModelConfig = {
      kind: 'inductor',
      mode: 'ideal',
      lossSpec: 'none',
      parasiticSpec: 'none',
    };
    const pt = evaluateInductorPoint(l, f, m);
    expect(pt.valid).toBe(true);
    expectClose(pt.impedance!.re, 0, 1e-12, 'Re(Z)');
    expectClose(pt.impedance!.im, 2 * Math.PI * f * l, 1e-9, 'Im(Z)');
    expect(pt.validityRegion).toBe('valid');
  });

  it('2. evaluates non-ideal inductor impedance (R_s + jωL) || (1/jωC_p) against independent math', () => {
    const f = 1e9;
    const w = 2 * Math.PI * f;
    const l = 10e-9;
    const rs = 1.5;
    const cp = 0.4e-12;
    const m: InductorModelConfig = {
      kind: 'inductor',
      mode: 'non-ideal',
      lossSpec: 'esr',
      esrOhm: rs,
      esrScaling: 'constant',
      parasiticSpec: 'cp',
      parallelCapacitanceF: cp,
    };
    // Independent: Y = 1/(rs + jwL) + jwCp
    const yL = complexDiv(complex(1, 0), complex(rs, w * l))!;
    const zRef = complexDiv(complex(1, 0), complex(yL.re, yL.im + w * cp))!;
    const pt = evaluateInductorPoint(l, f, m);
    expect(pt.valid).toBe(true);
    expectClose(pt.impedance!.re, zRef.re, 1e-9, 'L Re(Z)');
    expectClose(pt.impedance!.im, zRef.im, 1e-9, 'L Im(Z)');
  });

  it('3. derives inductor ESR from finite Q at f_Q and scales with √f skin effect when selected', () => {
    const l = 8e-9;
    const fQ = 1e9;
    const q = 40;
    const expectedRs = (2 * Math.PI * fQ * l) / q;
    const m: InductorModelConfig = {
      kind: 'inductor',
      mode: 'non-ideal',
      lossSpec: 'q-at-freq',
      qualityFactor: q,
      qFrequencyHz: fQ,
      esrScaling: 'sqrt-f',
      parasiticSpec: 'none',
    };
    const p = resolveInductorParams(l, m);
    expectClose(p.esrRefOhm, expectedRs, 1e-9, 'derived R_s');

    const ptAtQ = evaluateInductorPoint(l, fQ, m);
    expectClose(ptAtQ.qualityFactor!, q, 1e-6, 'Q at f_Q');

    const pt4x = evaluateInductorPoint(l, 4 * fQ, m);
    expectClose(pt4x.esrOhm!, expectedRs * 2, 1e-9, 'sqrt-f scaled R_s at 4*f_Q');
    expectClose(pt4x.qualityFactor!, q * 2, 1e-5, 'Q scales as sqrt(f) when C_p=0');
  });

  it('4. detects inductor self-resonance (SRF) and capacitive region above SRF', () => {
    const l = 10e-9;
    const cp = 0.253302959e-12; // SRF ≈ 3.162 GHz -> pick exact formula
    const srfRef = 1 / (2 * Math.PI * Math.sqrt(l * cp));
    const m: InductorModelConfig = {
      kind: 'inductor',
      mode: 'non-ideal',
      lossSpec: 'esr',
      esrOhm: 2,
      parasiticSpec: 'cp',
      parallelCapacitanceF: cp,
    };
    const ptBelow = evaluateInductorPoint(l, srfRef * 0.5, m);
    const ptNear = evaluateInductorPoint(l, srfRef, m);
    const ptAbove = evaluateInductorPoint(l, srfRef * 1.5, m);

    expect(ptBelow.validityRegion).toBe('valid');
    expect(ptBelow.impedance!.im).toBeGreaterThan(0);
    expect(ptNear.validityRegion).toBe('near-srf');
    expect(ptAbove.validityRegion).toBe('beyond-srf');
    expect(ptAbove.impedance!.im).toBeLessThan(0); // capacitive above SRF
    expect(ptAbove.warnings.length).toBeGreaterThan(0);
  });

  it('5. evaluates ideal capacitor impedance Z = 1/(jωC) exactly', () => {
    const f = 2e9;
    const c = 3.3e-12;
    const m: CapacitorModelConfig = {
      kind: 'capacitor',
      mode: 'ideal',
      lossSpec: 'none',
      parasiticSpec: 'none',
    };
    const pt = evaluateCapacitorPoint(c, f, m);
    expect(pt.valid).toBe(true);
    expectClose(pt.impedance!.re, 0, 1e-12, 'Re(Z)');
    expectClose(pt.impedance!.im, -1 / (2 * Math.PI * f * c), 1e-9, 'Im(Z)');
  });

  it('6. evaluates non-ideal capacitor impedance R_s + jωL_s + 1/(jωC)', () => {
    const f = 2.4e9;
    const w = 2 * Math.PI * f;
    const c = 5e-12;
    const esr = 0.35;
    const esl = 0.6e-9;
    const m: CapacitorModelConfig = {
      kind: 'capacitor',
      mode: 'non-ideal',
      lossSpec: 'esr',
      esrOhm: esr,
      esrScaling: 'constant',
      parasiticSpec: 'esl',
      seriesInductanceH: esl,
    };
    const pt = evaluateCapacitorPoint(c, f, m);
    expect(pt.valid).toBe(true);
    expectClose(pt.impedance!.re, esr, 1e-12, 'C Re(Z)');
    expectClose(pt.impedance!.im, w * esl - 1 / (w * c), 1e-9, 'C Im(Z)');
  });

  it('7. derives capacitor ESR from Q factor and ESL from specified SRF', () => {
    const c = 2e-12;
    const fQ = 1e9;
    const q = 100;
    const srfTarget = 4e9;
    const m: CapacitorModelConfig = {
      kind: 'capacitor',
      mode: 'non-ideal',
      lossSpec: 'q-at-freq',
      qualityFactor: q,
      qFrequencyHz: fQ,
      esrScaling: 'constant',
      parasiticSpec: 'srf',
      selfResonantFrequencyHz: srfTarget,
    };
    const p = resolveCapacitorParams(c, m);
    expectClose(p.esrRefOhm, 1 / (2 * Math.PI * fQ * c * q), 1e-9, 'cap ESR from Q');
    expectClose(p.eslH, 1 / ((2 * Math.PI * srfTarget) ** 2 * c), 1e-16, 'cap ESL from SRF');
  });

  it('8. detects capacitor series self-resonance and inductive region above SRF', () => {
    const c = 10e-12;
    const esl = 0.5e-9;
    const srfRef = 1 / (2 * Math.PI * Math.sqrt(esl * c));
    const m: CapacitorModelConfig = {
      kind: 'capacitor',
      mode: 'non-ideal',
      lossSpec: 'esr',
      esrOhm: 0.2,
      parasiticSpec: 'esl',
      seriesInductanceH: esl,
    };
    const ptAtSrf = evaluateCapacitorPoint(c, srfRef, m);
    const ptAbove = evaluateCapacitorPoint(c, srfRef * 1.4, m);
    expectClose(ptAtSrf.impedance!.re, 0.2, 1e-9, 'Z ≈ ESR at SRF');
    expectClose(ptAtSrf.impedance!.im, 0, 1e-6, 'X = 0 at SRF');
    expect(ptAtSrf.validityRegion).toBe('near-srf');
    expect(ptAbove.validityRegion).toBe('beyond-srf');
    expect(ptAbove.impedance!.im).toBeGreaterThan(0); // inductive above SRF
  });

  it('9. evaluates parasitic resistor (R + jωL_s) || (1/jωC_p)', () => {
    const r = 100;
    const ls = 1e-9;
    const cp = 0.2e-12;
    const f = 1e9;
    const w = 2 * Math.PI * f;
    const m: ResistorModelConfig = {
      kind: 'resistor',
      mode: 'non-ideal',
      seriesInductanceH: ls,
      parallelCapacitanceF: cp,
    };
    const yB = complexDiv(complex(1, 0), complex(r, w * ls))!;
    const zRef = complexDiv(complex(1, 0), complex(yB.re, yB.im + w * cp))!;
    const pt = evaluateResistorPoint(r, f, m);
    expect(pt.valid).toBe(true);
    expectClose(pt.impedance!.re, zRef.re, 1e-9, 'R Re(Z)');
    expectClose(pt.impedance!.im, zRef.im, 1e-9, 'R Im(Z)');
  });

  it('10. rejects invalid negative/non-finite component model parameters', () => {
    expect(
      validateComponentModel({
        kind: 'inductor',
        mode: 'non-ideal',
        lossSpec: 'esr',
        esrOhm: -1,
        parasiticSpec: 'none',
      }).some((d) => d.severity === 'error')
    ).toBe(true);

    expect(
      validateComponentModel({
        kind: 'capacitor',
        mode: 'non-ideal',
        lossSpec: 'q-at-freq',
        qualityFactor: 0,
        qFrequencyHz: 1e9,
        parasiticSpec: 'none',
      }).some((d) => d.severity === 'error')
    ).toBe(true);

    expect(
      validateComponentModel({
        kind: 'transmission-line',
        mode: 'non-ideal',
        attenuationUnit: 'db-per-m',
        attenuationRefValue: -2,
        attenuationRefFreqHz: 1e9,
        lossFrequencyModel: 'sqrt-f',
      }).some((d) => d.severity === 'error')
    ).toBe(true);
  });

  it('11. evaluates frequency-dependent transmission-line attenuation (constant, √f, conductor+dielectric)', () => {
    const fRef = 1e9;
    const len = 0.5;
    const vf = 0.66;
    const mSqrt: TransmissionLineModelConfig = {
      kind: 'transmission-line',
      mode: 'non-ideal',
      attenuationUnit: 'db-per-m',
      attenuationRefValue: 4,
      attenuationRefFreqHz: fRef,
      lossFrequencyModel: 'sqrt-f',
    };
    const p1 = evaluateTransmissionLineLossPoint(len, vf, fRef, mSqrt);
    const p4 = evaluateTransmissionLineLossPoint(len, vf, 4 * fRef, mSqrt);
    expectClose(p1.alphaDbPerM, 4, 1e-9, 'alpha @ fRef');
    expectClose(p4.alphaDbPerM, 8, 1e-9, 'alpha @ 4*fRef (sqrt-f doubles)');
    expectClose(p1.attenuationTotalDb, 2, 1e-9, 'total dB = alpha * len');

    const mComb: TransmissionLineModelConfig = {
      kind: 'transmission-line',
      mode: 'non-ideal',
      attenuationUnit: 'db-per-m',
      attenuationRefFreqHz: fRef,
      lossFrequencyModel: 'conductor-plus-dielectric',
      conductorAttenuationRefValue: 2,
      dielectricAttenuationRefValue: 1,
    };
    const pc4 = evaluateTransmissionLineLossPoint(1, vf, 4 * fRef, mComb);
    // 2 * sqrt(4) + 1 * 4 = 8 dB/m
    expectClose(pc4.alphaDbPerM, 8, 1e-9, 'combined conductor + dielectric');
  });

  it('12. reproduces lossless transmission-line regression when α = 0 or mode = ideal', () => {
    const el: MatchingElement = {
      id: 'tx-1',
      kind: 'tx-line',
      label: 'Line',
      characteristicImpedanceOhm: 50,
      lengthM: 0.05,
      velocityFactor: 0.66,
      placement: 'Series',
      isLossless: true,
    };
    const ideal = evaluateMatchingElementWithModel(el, 1e9, null);
    const zeroLoss = evaluateMatchingElementWithModel(el, 1e9, {
      kind: 'transmission-line',
      mode: 'non-ideal',
      attenuationUnit: 'db-per-m',
      attenuationRefValue: 0,
      attenuationRefFreqHz: 1e9,
      lossFrequencyModel: 'constant',
    });
    expectClose(zeroLoss.abcd!.a.re, ideal.abcd!.a.re, 1e-12, 'A.re');
    expectClose(zeroLoss.abcd!.b.im, ideal.abcd!.b.im, 1e-12, 'B.im');
    expectClose(zeroLoss.abcd!.c.im, ideal.abcd!.c.im, 1e-12, 'C.im');
  });

  it('13. integrates non-ideal elements seamlessly through ABCD matrix multiplication', () => {
    const synth = synthesizeMatchingNetworks({
      sourceImpedance: complex(50, 0),
      loadImpedance: complex(150, 0),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: 1e9,
      topologyFilter: 'l-shunt-first',
    });
    const cand = synth.candidates[0];
    const modelMap: MatchingElementModelMap = Object.fromEntries(
      cand.elements.map((el) => [el.id, createDefaultNonIdealModelForElement(el, 1e9)])
    );
    const res = evaluateMatchingNetworkLossAware({
      candidate: cand,
      sweepConfig: { startHz: 0.6e9, stopHz: 1.4e9, points: 41, spacing: 'linear', centerFrequencyHz: 1e9, targetReturnLossDb: 10 },
      modelMap,
    });
    expect(res.ok).toBe(true);
    expect(res.modelMode).toBe('non-ideal');
    expect(res.centerPoint?.sParams).not.toBeNull();
    expect(res.centerPoint?.inputImpedance).not.toBeNull();
  });

  it('14. preserves S-parameter passivity (I − S†S ⪰ 0) across all non-ideal elements', () => {
    const synth = synthesizeMatchingNetworks({
      sourceImpedance: complex(50, 0),
      loadImpedance: complex(120, -40),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: 2e9,
      topologyFilter: 'all',
      targetQ: 3.5,
      lineCharacteristicImpedanceOhm: 50,
    });
    for (const cand of [synth.candidates[0], synth.candidates.find((c) => c.family === 'stub')!]) {
      const modelMap: MatchingElementModelMap = Object.fromEntries(
        cand.elements.map((el) => [el.id, createDefaultNonIdealModelForElement(el, 2e9)])
      );
      const res = evaluateMatchingNetworkLossAware({
        candidate: cand,
        sweepConfig: { startHz: 1e9, stopHz: 3e9, points: 41, spacing: 'linear', centerFrequencyHz: 2e9, targetReturnLossDb: 10 },
        modelMap,
      });
      expect(res.isPassiveAllPoints).toBe(true);
    }
  });

  it('15. calculates insertion loss IL = −20 log10(|S21|) consistently for a series resistor', () => {
    const el: MatchingElement = {
      id: 'ser-r',
      kind: 'series-r',
      label: 'R',
      resistanceOhm: 50,
      placement: 'Series',
      isLossless: false,
    };
    const mat = evaluateMatchingElementWithModel(el, 1e9, {
      kind: 'resistor',
      mode: 'ideal',
    });
    const sRes = abcdToS(mat.abcd!, 50);
    expect(sRes.ok).toBe(true);
    if (!sRes.ok) throw new Error('abcdToS failed');
    const s = sRes.value;
    // Series 50 Ω in 50 Ω system: S21 = 2*50 / (2*50 + 50) = 2/3
    expectClose(complexMag(s.s21), 2 / 3, 1e-9, '|S21|');
    expectClose(-20 * Math.log10(complexMag(s.s21)), -20 * Math.log10(2 / 3), 1e-7, 'IL dB');
  });

  it('16. degrades return loss appropriately under realistic finite-Q loss and parasitics', () => {
    const synth = synthesizeMatchingNetworks({
      sourceImpedance: complex(50, 0),
      loadImpedance: complex(200, 0),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: 1e9,
      topologyFilter: 'l-shunt-first',
    });
    const cand = synth.candidates[0];
    const modelMap: MatchingElementModelMap = Object.fromEntries(
      cand.elements.map((el) => [el.id, createDefaultNonIdealModelForElement(el, 1e9)])
    );
    const comp = compareIdealVsNonIdeal({
      candidate: cand,
      sweepConfig: { startHz: 0.6e9, stopHz: 1.4e9, points: 41, spacing: 'linear', centerFrequencyHz: 1e9, targetReturnLossDb: 15 },
      modelMap,
    });
    expect(comp.ideal.centerPoint!.returnLossDb!).toBeGreaterThan(100);
    expect(comp.nonIdeal.centerPoint!.returnLossDb!).toBeLessThan(comp.ideal.centerPoint!.returnLossDb!);
    expect(comp.nonIdeal.centerPoint!.transducerGainDb!).toBeLessThan(comp.ideal.centerPoint!.transducerGainDb! - 0.05);
  });

  it('17. clearly distinguishes ideal exact match vs practical lossy match classification', () => {
    const synth = synthesizeMatchingNetworks({
      sourceImpedance: complex(50, 0),
      loadImpedance: complex(125, 0),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: 1e9,
      topologyFilter: 'l-shunt-first',
    });
    const cand = synth.candidates[0];
    const modelMap: MatchingElementModelMap = Object.fromEntries(
      cand.elements.map((el) => [el.id, createDefaultNonIdealModelForElement(el, 1e9)])
    );
    const comp = compareIdealVsNonIdeal({
      candidate: cand,
      sweepConfig: { startHz: 0.6e9, stopHz: 1.4e9, points: 41, spacing: 'linear', centerFrequencyHz: 1e9, targetReturnLossDb: 10 },
      modelMap,
    });
    expect(comp.ideal.classification).toBe('ideal-exact-match');
    expect(comp.nonIdeal.classification).toBe('practical-lossy-match');
  });

  it('18. captures matching bandwidth changes under lossy high-Q/low-Q components', () => {
    const synth = synthesizeMatchingNetworks({
      sourceImpedance: complex(50, 0),
      loadImpedance: complex(150, 0),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: 1e9,
      topologyFilter: 'l-shunt-first',
    });
    const cand = synth.candidates[0];
    const modelMap: MatchingElementModelMap = Object.fromEntries(
      cand.elements.map((el) =>
        el.kind.includes('l')
          ? [el.id, { kind: 'inductor', mode: 'non-ideal', lossSpec: 'q-at-freq', qualityFactor: 12, qFrequencyHz: 1e9, esrScaling: 'constant', parasiticSpec: 'none' }]
          : [el.id, { kind: 'capacitor', mode: 'non-ideal', lossSpec: 'esr', esrOhm: 1.0, esrScaling: 'constant', parasiticSpec: 'none' }]
      )
    );
    const comp = compareIdealVsNonIdeal({
      candidate: cand,
      sweepConfig: { startHz: 0.4e9, stopHz: 1.8e9, points: 141, spacing: 'linear', centerFrequencyHz: 1e9, targetReturnLossDb: 10 },
      modelMap,
    });
    expect(comp.ideal.bandwidth.bandwidthHz).not.toBeNull();
    expect(comp.nonIdeal.bandwidth.bandwidthHz).not.toBeNull();
    expect(comp.nonIdeal.bandwidth.bandwidthHz).not.toBe(comp.ideal.bandwidth.bandwidthHz);
  });

  it('19. satisfies Bosma fluctuation-dissipation theorem F = 1 + (T/T0)(1/G_A − 1) to machine precision', () => {
    const s = {
      s11: complex(0.25, -0.1),
      s12: complex(0.55, 0.2),
      s21: complex(0.55, 0.2),
      s22: complex(0.2, -0.15),
    };
    const tn290 = evaluatePassiveThermalNoise({
      sParams: s,
      sourceGamma: complex(0.3, -0.25),
      physicalTempK: 290,
      referenceTempK: 290,
    });
    expect(tn290.valid).toBe(true);
    expect(tn290.fdtConsistencyError!).toBeLessThan(1e-10);

    const tn580 = evaluatePassiveThermalNoise({
      sParams: s,
      sourceGamma: complex(0.3, -0.25),
      physicalTempK: 580,
      referenceTempK: 290,
    });
    // Excess noise factor (F − 1) scales linearly with T / T0
    expectClose(tn580.noiseFactor! - 1, 2 * (tn290.noiseFactor! - 1), 1e-9, 'T scaling');
    expectClose(
      tn580.inputExcessNoisePsdWPerHz!,
      BOLTZMANN_CONSTANT_J_PER_K * tn580.equivalentNoiseTempK!,
      1e-30,
      'PSD = k_B * T_e'
    );
  });

  it('20. produces NF = loss(dB) for an ideal matched passive attenuator at T0 = 290 K', () => {
    const lossDb = 6;
    const s21 = 10 ** (-lossDb / 20);
    const tn = evaluatePassiveThermalNoise({
      sParams: {
        s11: complex(0, 0),
        s12: complex(s21, 0),
        s21: complex(s21, 0),
        s22: complex(0, 0),
      },
      sourceGamma: complex(0, 0),
      physicalTempK: 290,
      referenceTempK: 290,
    });
    expect(tn.valid).toBe(true);
    expectClose(tn.noiseFigureDb!, lossDb, 1e-9, 'matched attenuator NF = loss dB');
    expectClose(tn.fdtConsistencyError!, 0, 1e-12, 'FDT exact');
  });

  it('21. prevents passive thermal noise double-counting when IEEE equivalent noise mode is active', () => {
    const tnSuppressed = evaluatePassiveThermalNoise({
      sParams: {
        s11: complex(0, 0),
        s12: complex(0.5, 0),
        s21: complex(0.5, 0),
        s22: complex(0, 0),
      },
      sourceGamma: complex(0, 0),
      noiseAccountingMode: 'equivalent-noise-parameters',
    });
    expect(tnSuppressed.valid).toBe(false);
    expect(tnSuppressed.noiseFigureDb).toBeNull();
    expect(tnSuppressed.sourceMode).toBe('equivalent-noise-parameters');
    expect(tnSuppressed.warning!.toLowerCase()).toContain('double-counting');
  });

  it('22. runs bounded loss-aware optimization and keeps isGlobalOptimumGuaranteed === false', () => {
    const synth = synthesizeMatchingNetworks({
      sourceImpedance: complex(50, 0),
      loadImpedance: complex(150, -25),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: 1e9,
      topologyFilter: 'l-shunt-first',
    });
    const cand = synth.candidates[0];
    const modelMap: MatchingElementModelMap = Object.fromEntries(
      cand.elements.map((el) => [el.id, createDefaultNonIdealModelForElement(el, 1e9)])
    );
    const opt = optimizeMatchingLossAware({
      candidate: cand,
      sweepConfig: { startHz: 0.7e9, stopHz: 1.3e9, points: 25, spacing: 'linear', centerFrequencyHz: 1e9, targetReturnLossDb: 10 },
      modelMap,
      objectiveKind: 'weighted-multi-objective',
      maxIterations: 15,
    });
    expect(opt.ok).toBe(true);
    expect(opt.isGlobalOptimumGuaranteed).toBe(false);
    expect(opt.objectiveAfter).toBeLessThanOrEqual(opt.objectiveBefore + 1e-9);
    expect(opt.modelMode).toBe('non-ideal');
  });

  it('23. round-trips v2 JSON design export and stays backward compatible with v1 imports', () => {
    const synth = synthesizeMatchingNetworks({
      sourceImpedance: complex(50, 0),
      loadImpedance: complex(125, -25),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: 1e9,
      topologyFilter: 'l-shunt-first',
    });
    const cand = synth.candidates[0];
    const modelMap: MatchingElementModelMap = Object.fromEntries(
      cand.elements.map((el) => [el.id, createDefaultNonIdealModelForElement(el, 1e9)])
    );

    const v2Json = exportMatchingDesignV2Json({
      candidate: cand,
      componentModels: modelMap,
      physicalTempK: 300,
    });
    const impV2 = importMatchingDesignAutoJson(v2Json);
    expect(impV2.ok).toBe(true);
    expect(impV2.schemaVersion).toBe('v2');
    expect(impV2.physicalTempK).toBe(300);
    expect(Object.keys(impV2.componentModels!).length).toBe(cand.elements.length);

    // Backward-compatibility check for legacy v1 format
    const v1Json = exportMatchingDesignJson(cand);
    const impV1 = importMatchingDesignAutoJson(v1Json);
    expect(impV1.ok).toBe(true);
    expect(impV1.schemaVersion).toBe('v1');
    expect(impV1.candidate!.topology).toBe(cand.topology);
  });

  it('24. includes component models, SRF, ideal-vs-non-ideal comparison, and thermal noise in CSV/HTML reports', () => {
    const synth = synthesizeMatchingNetworks({
      sourceImpedance: complex(50, 0),
      loadImpedance: complex(125, -25),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: 1e9,
      topologyFilter: 'l-shunt-first',
    });
    const cand = synth.candidates[0];
    const modelMap: MatchingElementModelMap = Object.fromEntries(
      cand.elements.map((el) => [el.id, createDefaultNonIdealModelForElement(el, 1e9)])
    );
    const comp = compareIdealVsNonIdeal({
      candidate: cand,
      sweepConfig: { startHz: 0.6e9, stopHz: 1.4e9, points: 41, spacing: 'linear', centerFrequencyHz: 1e9, targetReturnLossDb: 10 },
      modelMap,
    });
    const modelSummary = buildMatchingModelReportSummary({
      candidate: cand,
      modelMap,
      comparison: comp,
    });
    const payload = buildMatchingReportData({
      candidate: cand,
      componentModelReport: modelSummary,
    });
    const ds = matchingCandidateToTwoPortDataset(cand, [1e9]);
    const report = buildTwoPortStandaloneReport({
      label: 'Non-Ideal Report Test',
      mode: 'single',
      referenceImpedanceOhm: 50,
      sweepConfig: { startHz: 1e9, stopHz: 1e9, points: 1, spacing: 'linear' },
      selectedIndex: 0,
      activeDataset: ds,
      cascadeStages: [],
      warnings: [],
      assumptions: [],
      matchingSynthesis: payload,
    });
    const csv = formatEngineeringReportCsv(report);
    const html = formatEngineeringReportHtml(report);
    expect(csv).toContain('Component Models Summary');
    expect(csv).toContain('Component Model');
    expect(csv).toContain('Ideal vs Non-Ideal Comparison');
    expect(html).toContain('Non-Ideal Component Models &amp; Loss-Aware Comparison');
    expect(html).toContain('Passive Thermal NF');
  });
});
