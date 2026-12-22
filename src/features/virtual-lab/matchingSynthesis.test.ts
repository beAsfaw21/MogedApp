// @ts-expect-error bun:test types are provided by the Bun runtime
import { describe, expect, it } from 'bun:test';
import {
  complex,
  complexDiv,
  complexMag,
  complexSub,
} from './complexImpedance';
import {
  buildTwoPortStandaloneReport,
  formatEngineeringReportCsv,
  formatEngineeringReportHtml,
} from './measurementEngine';
import {
  buildNoiseParameterDataset,
  validateAndBuildNoiseRecord,
} from './noiseParameters';
import { buildTwoPortDataset, buildTwoPortReportData } from './sParameters';
import {
  buildMatchingReportData,
  compareMatchingTradeoffs,
  computeGeneralizedReflection,
  computeInputImpedanceFromAbcd,
  evaluateMatchingNetworkAbcd,
  evaluateMatchingSweep,
  exportMatchingDesignJson,
  importMatchingDesignJson,
  matchingCandidateToTwoPortDataset,
  optimizeMatchingForBand,
  synthesizeMatchingNetworks,
} from './matchingSynthesis';
import type { MatchingNetworkCandidate } from '../../types/virtualLabMatching';

const C0 = 299792458;

function expectClose(actual: number, expected: number, tol: number, label = '') {
  const diff = Math.abs(actual - expected);
  if (!(diff <= tol)) {
    throw new Error(`${label ? `${label}: ` : ''}expected ${actual} to be within ${tol} of ${expected} (diff=${diff})`);
  }
}

function makeNoiseRec(params: {
  frequencyHz: number;
  nfMinDb: number;
  gammaOptRe: number;
  gammaOptIm: number;
  rnOhm: number;
  z0?: number;
}) {
  const r = validateAndBuildNoiseRecord({
    frequencyHz: params.frequencyHz,
    fMinMode: 'db',
    fMinValue: params.nfMinDb,
    gammaOptMode: 'cartesian',
    gammaOptA: params.gammaOptRe,
    gammaOptB: params.gammaOptIm,
    rnOhm: params.rnOhm,
    referenceImpedanceOhm: params.z0 ?? 50,
  });
  expect(r.ok).toBe(true);
  if (!r.ok) throw new Error('Failed to build noise record');
  return r.record;
}

describe('Automated RF Impedance-Matching Network Synthesis', () => {
  it('1. synthesizes exact real-to-real L-network matching (50 Ω → 125 Ω @ 1 GHz) against textbook formulas', () => {
    const f0 = 1e9;
    const w0 = 2 * Math.PI * f0;
    const rs = 50;
    const rl = 125;
    // Independent textbook calculation: R_L > R_S => shunt at load, series toward source
    // Q = sqrt(RL / RS - 1) = sqrt(1.5)
    const qRef = Math.sqrt(rl / rs - 1);
    const xSeriesRef = qRef * rs; // 61.23724 Ω
    const xShuntRef = rl / qRef; // 102.06207 Ω
    const lLpRef = xSeriesRef / w0;
    const cLpRef = 1 / (w0 * xShuntRef);
    const cHpRef = 1 / (w0 * xSeriesRef);
    const lHpRef = xShuntRef / w0;

    const res = synthesizeMatchingNetworks({
      sourceImpedance: complex(rs, 0),
      loadImpedance: complex(rl, 0),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: f0,
      topologyFilter: 'l',
    });

    expect(res.ok).toBe(true);
    expect(res.candidates.length).toBe(2);
    const lp = res.candidates.find((c) => c.responseKind === 'lowpass');
    const hp = res.candidates.find((c) => c.responseKind === 'highpass');
    expect(lp).toBeDefined();
    expect(hp).toBeDefined();

    // Low-pass L: series L (port 1) → shunt C (port 2)
    expect(lp!.elements[0].kind).toBe('series-l');
    expect(lp!.elements[1].kind).toBe('shunt-c');
    expectClose(lp!.elements[0].inductanceH!, lLpRef, lLpRef * 1e-6, 'LP L');
    expectClose(lp!.elements[1].capacitanceF!, cLpRef, cLpRef * 1e-6, 'LP C');
    expectClose(lp!.loadedQ!, qRef, 1e-5, 'LP Q');
    expect(lp!.isIdealMatch).toBe(true);
    expect(lp!.gammaMatchMag).toBeLessThan(1e-9);

    // High-pass L: series C (port 1) → shunt L (port 2)
    expect(hp!.elements[0].kind).toBe('series-c');
    expect(hp!.elements[1].kind).toBe('shunt-l');
    expectClose(hp!.elements[0].capacitanceF!, cHpRef, cHpRef * 1e-6, 'HP C');
    expectClose(hp!.elements[1].inductanceH!, lHpRef, lHpRef * 1e-6, 'HP L');
    expect(hp!.isIdealMatch).toBe(true);
    expect(hp!.gammaMatchMag).toBeLessThan(1e-9);
  });

  it('2. matches complex source and complex load impedances to conjugate target Z_in = Z_S*', () => {
    const f0 = 2.4e9;
    const zS = complex(35, 18);
    const zL = complex(90, -45);
    const res = synthesizeMatchingNetworks({
      sourceImpedance: zS,
      loadImpedance: zL,
      referenceImpedanceOhm: 50,
      centerFrequencyHz: f0,
      topologyFilter: 'l',
    });

    expect(res.ok).toBe(true);
    expect(res.candidates.length).toBeGreaterThanOrEqual(2);
    for (const c of res.candidates) {
      expectClose(c.targetInputImpedance.re, zS.re, 1e-9, 'Z_S* re');
      expectClose(c.targetInputImpedance.im, -zS.im, 1e-9, 'Z_S* im');
      expectClose(c.inputImpedance.re, zS.re, 1e-4, `${c.id} Zin.re`);
      expectClose(c.inputImpedance.im, -zS.im, 1e-4, `${c.id} Zin.im`);
      expect(c.gammaMatchMag).toBeLessThan(1e-6);
      expect(c.isIdealMatch).toBe(true);
    }
  });

  it('3. synthesizes series-first L-network when R_L < R_S (20 Ω → 50 Ω @ 500 MHz)', () => {
    const f0 = 500e6;
    const w0 = 2 * Math.PI * f0;
    const rs = 50;
    const rl = 20;
    // Independent: series-first feasible since R_L < R_S
    // Q = sqrt(RS / RL - 1) = sqrt(1.5)
    const qRef = Math.sqrt(rs / rl - 1);
    const xShuntRef = rs / qRef;
    const xSeriesRef = qRef * rl;

    const res = synthesizeMatchingNetworks({
      sourceImpedance: complex(rs, 0),
      loadImpedance: complex(rl, 0),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: f0,
      topologyFilter: 'l-series-first',
    });

    expect(res.ok).toBe(true);
    expect(res.candidates.length).toBe(2);
    const lp = res.candidates.find((c) => c.responseKind === 'lowpass')!;
    expect(lp.topology).toBe('l-series-first');
    expect(lp.elements[0].kind).toBe('shunt-c');
    expect(lp.elements[1].kind).toBe('series-l');
    expectClose(lp.elements[0].capacitanceF!, 1 / (w0 * xShuntRef), 1e-16, 'shunt C');
    expectClose(lp.elements[1].inductanceH!, xSeriesRef / w0, 1e-14, 'series L');
    expect(lp.isIdealMatch).toBe(true);
  });

  it('4. synthesizes shunt-first L-network when R_L > R_S (50 Ω → 200 Ω @ 900 MHz)', () => {
    const res = synthesizeMatchingNetworks({
      sourceImpedance: complex(50, 0),
      loadImpedance: complex(200, 0),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: 900e6,
      topologyFilter: 'l-shunt-first',
    });

    expect(res.ok).toBe(true);
    expect(res.candidates.length).toBe(2);
    for (const c of res.candidates) {
      expect(c.topology).toBe('l-shunt-first');
      expect(c.elements[0].kind.startsWith('series-')).toBe(true);
      expect(c.elements[1].kind.startsWith('shunt-')).toBe(true);
      expect(c.isIdealMatch).toBe(true);
      expect(c.gammaMatchMag).toBeLessThan(1e-9);
    }
  });

  it('5. distinguishes low-pass topology frequency attenuation at high frequency', () => {
    const res = synthesizeMatchingNetworks({
      sourceImpedance: complex(50, 0),
      loadImpedance: complex(150, 0),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: 1e9,
      topologyFilter: 'l',
    });
    const lp = res.candidates.find((c) => c.responseKind === 'lowpass')!;
    const sw = evaluateMatchingSweep(lp, {
      startHz: 100e6,
      stopHz: 5e9,
      points: 41,
      spacing: 'linear',
      centerFrequencyHz: 1e9,
      targetReturnLossDb: 10,
    });
    expect(sw.ok).toBe(true);
    const low = sw.points[0].transducerGainDb!;
    const high = sw.points[sw.points.length - 1].transducerGainDb!;
    expect(low).toBeGreaterThan(high);
  });

  it('6. distinguishes high-pass topology frequency attenuation at low frequency', () => {
    const res = synthesizeMatchingNetworks({
      sourceImpedance: complex(50, 0),
      loadImpedance: complex(150, 0),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: 1e9,
      topologyFilter: 'l',
    });
    const hp = res.candidates.find((c) => c.responseKind === 'highpass')!;
    const sw = evaluateMatchingSweep(hp, {
      startHz: 100e6,
      stopHz: 5e9,
      points: 41,
      spacing: 'linear',
      centerFrequencyHz: 1e9,
      targetReturnLossDb: 10,
    });
    expect(sw.ok).toBe(true);
    const low = sw.points[0].transducerGainDb!;
    const high = sw.points[sw.points.length - 1].transducerGainDb!;
    expect(high).toBeGreaterThan(low);
  });

  it('7. returns multiple valid solutions across all passive topologies', () => {
    const res = synthesizeMatchingNetworks({
      sourceImpedance: complex(50, 0),
      loadImpedance: complex(100, -30),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: 2e9,
      topologyFilter: 'all',
      targetQ: 3.5,
      lineCharacteristicImpedanceOhm: 50,
      velocityFactor: 0.7,
    });
    expect(res.ok).toBe(true);
    const families = new Set(res.candidates.map((c) => c.family));
    expect(families.has('l')).toBe(true);
    expect(families.has('pi')).toBe(true);
    expect(families.has('t')).toBe(true);
    expect(families.has('stub')).toBe(true);
    expect(res.candidates.length).toBeGreaterThanOrEqual(10);
    for (const c of res.candidates) {
      expect(c.isIdealMatch).toBe(true);
    }
  });

  it('8. explicitly reports infeasible L, Pi, and T matching conditions without fabricating solutions', () => {
    // Shunt-first L infeasible when R_L_eq < R_S
    const shuntInfeas = synthesizeMatchingNetworks({
      sourceImpedance: complex(50, 0),
      loadImpedance: complex(15, 0),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: 1e9,
      topologyFilter: 'l-shunt-first',
    });
    expect(shuntInfeas.candidates.length).toBe(0);
    expect(shuntInfeas.infeasibleTopologies.some((t) => t.topology === 'l-shunt-first')).toBe(true);

    // Series-first L infeasible when R_L > R_S_eq
    const seriesInfeas = synthesizeMatchingNetworks({
      sourceImpedance: complex(50, 0),
      loadImpedance: complex(200, 0),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: 1e9,
      topologyFilter: 'l-series-first',
    });
    expect(seriesInfeas.candidates.length).toBe(0);
    expect(seriesInfeas.infeasibleTopologies.some((t) => t.topology === 'l-series-first')).toBe(true);

    // Pi network infeasible when target Q <= Q_min
    // For R_S=50, R_L=200 => Q_min = sqrt(200/50 - 1) = sqrt(3) ≈ 1.732
    const piInfeas = synthesizeMatchingNetworks({
      sourceImpedance: complex(50, 0),
      loadImpedance: complex(200, 0),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: 1e9,
      topologyFilter: 'pi',
      targetQ: 1.0,
    });
    expect(piInfeas.candidates.length).toBe(0);
    expect(piInfeas.infeasibleTopologies.length).toBeGreaterThanOrEqual(1);

    // T network infeasible when target Q <= Q_min
    const tInfeas = synthesizeMatchingNetworks({
      sourceImpedance: complex(50, 0),
      loadImpedance: complex(200, 0),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: 1e9,
      topologyFilter: 't',
      targetQ: 1.0,
    });
    expect(tInfeas.candidates.length).toBe(0);
    expect(tInfeas.infeasibleTopologies.length).toBeGreaterThanOrEqual(1);
  });

  it('9. synthesizes Pi networks (LP C-L-C & HP L-C-L) verified against virtual resistance R_v and ABCD', () => {
    const f0 = 1e9;
    const rs = 50;
    const rl = 100;
    const targetQ = 4;
    // Independent: R_v = R_max / (1 + Q^2) = 100 / 17
    const rMax = Math.max(rs, rl);
    const rV = rMax / (1 + targetQ * targetQ);
    const q1 = Math.sqrt(rs / rV - 1);
    const q2 = Math.sqrt(rl / rV - 1);
    expect(targetQ).toBeGreaterThan(Math.sqrt(rl / rs - 1));

    const res = synthesizeMatchingNetworks({
      sourceImpedance: complex(rs, 0),
      loadImpedance: complex(rl, 0),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: f0,
      topologyFilter: 'pi',
      targetQ,
    });

    expect(res.ok).toBe(true);
    const lp = res.candidates.find((c) => c.topology === 'pi-lowpass')!;
    const hp = res.candidates.find((c) => c.topology === 'pi-highpass')!;
    expect(lp).toBeDefined();
    expect(hp).toBeDefined();
    expect(lp.elements.map((e) => e.kind)).toEqual(['shunt-c', 'series-l', 'shunt-c']);
    expect(hp.elements.map((e) => e.kind)).toEqual(['shunt-l', 'series-c', 'shunt-l']);
    expectClose(lp.elements[1].inductanceH!, (rV * (q1 + q2)) / (2 * Math.PI * f0), 1e-12, 'Pi LP L');
    expect(lp.isIdealMatch).toBe(true);
    expect(hp.isIdealMatch).toBe(true);
    expect(lp.gammaMatchMag).toBeLessThan(1e-8);
    expect(hp.gammaMatchMag).toBeLessThan(1e-8);
    expectClose(lp.loadedQ!, targetQ, 1e-4, 'Pi LP Q');

    // Complex source + load Pi verification
    const cRes = synthesizeMatchingNetworks({
      sourceImpedance: complex(40, 15),
      loadImpedance: complex(120, -35),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: f0,
      topologyFilter: 'pi',
      targetQ: 5,
    });
    expect(cRes.candidates.length).toBe(2);
    for (const c of cRes.candidates) {
      expect(c.isIdealMatch).toBe(true);
      expect(c.gammaMatchMag).toBeLessThan(1e-6);
    }
  });

  it('10. synthesizes T networks (LP L-C-L & HP C-L-C) verified against virtual resistance R_v and ABCD', () => {
    const f0 = 1e9;
    const rs = 50;
    const rl = 100;
    const targetQ = 4;
    // Independent: R_v = R_min * (1 + Q^2) = 50 * 17 = 850 Ω
    const rMin = Math.min(rs, rl);
    const rV = rMin * (1 + targetQ * targetQ);
    const q1 = Math.sqrt(rV / rs - 1);
    const q2 = Math.sqrt(rV / rl - 1);
    const bMidRef = (q1 + q2) / rV;
    const cMidRef = bMidRef / (2 * Math.PI * f0);

    const res = synthesizeMatchingNetworks({
      sourceImpedance: complex(rs, 0),
      loadImpedance: complex(rl, 0),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: f0,
      topologyFilter: 't',
      targetQ,
    });

    expect(res.ok).toBe(true);
    const lp = res.candidates.find((c) => c.topology === 't-lowpass')!;
    const hp = res.candidates.find((c) => c.topology === 't-highpass')!;
    expect(lp).toBeDefined();
    expect(hp).toBeDefined();
    expect(lp.elements.map((e) => e.kind)).toEqual(['series-l', 'shunt-c', 'series-l']);
    expect(hp.elements.map((e) => e.kind)).toEqual(['series-c', 'shunt-l', 'series-c']);
    expectClose(lp.elements[1].capacitanceF!, cMidRef, cMidRef * 1e-5, 'T LP shunt C');
    expect(lp.isIdealMatch).toBe(true);
    expect(hp.isIdealMatch).toBe(true);
    expect(lp.gammaMatchMag).toBeLessThan(1e-8);
    expect(hp.gammaMatchMag).toBeLessThan(1e-8);

    // Complex source + load T verification
    const cRes = synthesizeMatchingNetworks({
      sourceImpedance: complex(30, -20),
      loadImpedance: complex(110, 40),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: f0,
      topologyFilter: 't',
      targetQ: 5,
    });
    expect(cRes.candidates.length).toBe(2);
    for (const c of cRes.candidates) {
      expect(c.isIdealMatch).toBe(true);
      expect(c.gammaMatchMag).toBeLessThan(1e-6);
    }
  });

  it('11. synthesizes shunt open-stub matching with physical length & exact match', () => {
    const f0 = 2.4e9;
    const vf = 0.66;
    const lambdaPhys = (C0 * vf) / f0;
    const res = synthesizeMatchingNetworks({
      sourceImpedance: complex(50, 0),
      loadImpedance: complex(100, -50),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: f0,
      topologyFilter: 'shunt-stub-open',
      lineCharacteristicImpedanceOhm: 50,
      velocityFactor: vf,
    });

    expect(res.ok).toBe(true);
    expect(res.candidates.length).toBe(2);
    for (const c of res.candidates) {
      expect(c.topology).toBe('shunt-stub-open');
      expect(c.isIdealMatch).toBe(true);
      expect(c.gammaMatchMag).toBeLessThan(1e-6);
      const stub = c.elements[0];
      const line = c.elements[1];
      expect(stub.kind).toBe('open-stub-shunt');
      expect(line.kind).toBe('tx-line');
      expectClose(stub.lengthM!, (stub.electricalLengthWavelengths ?? 0) * lambdaPhys, 1e-6, 'open stub length');
      expectClose(line.lengthM!, (line.electricalLengthWavelengths ?? 0) * lambdaPhys, 1e-6, 'line length');
      expect(c.referencePlaneNote.toLowerCase()).toContain('plane');
    }
  });

  it('12. synthesizes shunt short-stub matching with exact conjugate match', () => {
    const res = synthesizeMatchingNetworks({
      sourceImpedance: complex(50, 0),
      loadImpedance: complex(25, 35),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: 1.8e9,
      topologyFilter: 'shunt-stub-short',
      lineCharacteristicImpedanceOhm: 50,
      velocityFactor: 1,
    });

    expect(res.ok).toBe(true);
    expect(res.candidates.length).toBe(2);
    for (const c of res.candidates) {
      expect(c.topology).toBe('shunt-stub-short');
      expect(c.elements[0].kind).toBe('short-stub-shunt');
      expect(c.isIdealMatch).toBe(true);
      expect(c.gammaMatchMag).toBeLessThan(1e-6);
    }
  });

  it('13. synthesizes series open-stub and series short-stub matching for complex loads', () => {
    const res = synthesizeMatchingNetworks({
      sourceImpedance: complex(45, 10),
      loadImpedance: complex(120, -40),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: 3e9,
      topologyFilter: 'stub',
      lineCharacteristicImpedanceOhm: 50,
      velocityFactor: 0.75,
    });

    const serOpen = res.candidates.filter((c) => c.topology === 'series-stub-open');
    const serShort = res.candidates.filter((c) => c.topology === 'series-stub-short');
    expect(serOpen.length).toBe(2);
    expect(serShort.length).toBe(2);
    for (const c of [...serOpen, ...serShort]) {
      expect(c.isIdealMatch).toBe(true);
      expect(c.gammaMatchMag).toBeLessThan(1e-6);
    }
  });

  it('14. evaluates frequency-dependent impedance transformation off center frequency', () => {
    const f0 = 1e9;
    const res = synthesizeMatchingNetworks({
      sourceImpedance: complex(50, 0),
      loadImpedance: complex(125, 0),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: f0,
      topologyFilter: 'l-shunt-first',
    });
    const lp = res.candidates.find((c) => c.responseKind === 'lowpass')!;
    const fOff = 1.5e9;
    const wOff = 2 * Math.PI * fOff;
    const lVal = lp.elements[0].inductanceH!;
    const cVal = lp.elements[1].capacitanceF!;
    // Independent Z_in(fOff) = j*w*L + (1/RL + j*w*C)^-1
    const yLoad = complex(1 / 125, wOff * cVal);
    const zLoadShunt = complexDiv(complex(1, 0), yLoad)!;
    const zInExpected = complex(zLoadShunt.re, zLoadShunt.im + wOff * lVal);

    const abcd = evaluateMatchingNetworkAbcd(lp.elements, fOff);
    expect(abcd).not.toBeNull();
    const zInActual = computeInputImpedanceFromAbcd(abcd!, complex(125, 0))!;
    expectClose(zInActual.re, zInExpected.re, 1e-6, 'off-center Zin.re');
    expectClose(zInActual.im, zInExpected.im, 1e-6, 'off-center Zin.im');
    expect(complexMag(complexSub(zInActual, complex(50, 0)))).toBeGreaterThan(10);
  });

  it('15. converts synthesized passive matching networks to passive, reciprocal two-port S-parameter datasets', () => {
    const res = synthesizeMatchingNetworks({
      sourceImpedance: complex(50, 0),
      loadImpedance: complex(125, -25),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: 1e9,
      topologyFilter: 'all',
      targetQ: 3.5,
      lineCharacteristicImpedanceOhm: 50,
    });
    const sample = [
      res.candidates.find((c) => c.family === 'l')!,
      res.candidates.find((c) => c.family === 'pi')!,
      res.candidates.find((c) => c.family === 't')!,
      res.candidates.find((c) => c.family === 'stub')!,
    ];
    for (const c of sample) {
      const ds = matchingCandidateToTwoPortDataset(c, [0.8e9, 1.0e9, 1.2e9]);
      expect(ds.points.length).toBe(3);
      expect(ds.diagnostics.allReciprocal).toBe(true);
      expect(ds.diagnostics.allPassive).toBe(true);
      expect(ds.diagnostics.allLossless).toBe(true);
    }
  });

  it('16. computes Return Loss consistently as -20 log10(|Γ|)', () => {
    const zS = complex(50, 0);
    const zIn = complex(75, 0);
    // |Γ| = 25 / 125 = 0.2 => RL = -20*log10(0.2) = 13.979400 dB
    const g = computeGeneralizedReflection(zIn, zS)!;
    const gMag = complexMag(g);
    const rlDb = -20 * Math.log10(gMag);
    expectClose(gMag, 0.2, 1e-9, '|Γ|');
    expectClose(rlDb, 13.9794000867, 1e-6, 'RL dB');
    // Verify candidate synthesis agrees with standalone formula
    const syn = synthesizeMatchingNetworks({
      sourceImpedance: complex(50, 0),
      loadImpedance: complex(75, 0),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: 1e9,
      topologyFilter: 'l',
    });
    expect(syn.candidates[0].returnLossDb!).toBeGreaterThan(100);
  });

  it('17. computes VSWR consistently as (1 + |Γ|) / (1 - |Γ|)', () => {
    const zS = complex(50, 0);
    const zIn = complex(150, 0);
    // |Γ| = 100 / 200 = 0.5 => VSWR = 1.5 / 0.5 = 3.0
    const g = computeGeneralizedReflection(zIn, zS)!;
    const gMag = complexMag(g);
    const vswr = (1 + gMag) / (1 - gMag);
    expectClose(gMag, 0.5, 1e-9, '|Γ|');
    expectClose(vswr, 3.0, 1e-9, 'VSWR');
  });

  it('18. validates frequency-sweep configuration and rejects invalid sweep bounds', () => {
    const res = synthesizeMatchingNetworks({
      sourceImpedance: complex(50, 0),
      loadImpedance: complex(125, 0),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: 1e9,
      topologyFilter: 'l-shunt-first',
    });
    const c = res.candidates[0];
    const badRange = evaluateMatchingSweep(c, {
      startHz: 2e9,
      stopHz: 1e9,
      points: 21,
      spacing: 'linear',
      centerFrequencyHz: 1e9,
      targetReturnLossDb: 10,
    });
    expect(badRange.ok).toBe(false);
    expect(badRange.error).toBeTruthy();

    const badPts = evaluateMatchingSweep(c, {
      startHz: 0.5e9,
      stopHz: 1.5e9,
      points: 1,
      spacing: 'linear',
      centerFrequencyHz: 1e9,
      targetReturnLossDb: 10,
    });
    expect(badPts.ok).toBe(false);

    const negFreq = evaluateMatchingSweep(c, {
      startHz: -100e6,
      stopHz: 1.5e9,
      points: 21,
      spacing: 'linear',
      centerFrequencyHz: 1e9,
      targetReturnLossDb: 10,
    });
    expect(negFreq.ok).toBe(false);
  });

  it('19. calculates contiguous matching bandwidth and fractional bandwidth around f0', () => {
    const f0 = 1e9;
    const res = synthesizeMatchingNetworks({
      sourceImpedance: complex(50, 0),
      loadImpedance: complex(125, 0),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: f0,
      topologyFilter: 'l-shunt-first',
    });
    const c = res.candidates.find((x) => x.responseKind === 'lowpass')!;
    const sw10 = evaluateMatchingSweep(c, {
      startHz: 0.2e9,
      stopHz: 2.0e9,
      points: 181,
      spacing: 'linear',
      centerFrequencyHz: f0,
      targetReturnLossDb: 10,
    });
    const sw20 = evaluateMatchingSweep(c, {
      startHz: 0.2e9,
      stopHz: 2.0e9,
      points: 181,
      spacing: 'linear',
      centerFrequencyHz: f0,
      targetReturnLossDb: 20,
    });

    expect(sw10.ok).toBe(true);
    expect(sw10.bandwidth.centerMatched).toBe(true);
    expect(sw10.bandwidth.lowerEdgeHz).toBeLessThan(f0);
    expect(sw10.bandwidth.upperEdgeHz).toBeGreaterThan(f0);
    expect(sw10.bandwidth.bandwidthHz!).toBeGreaterThan(sw20.bandwidth.bandwidthHz!);
    expectClose(
      sw10.bandwidth.fractionalBandwidthPct!,
      (sw10.bandwidth.bandwidthHz! / f0) * 100,
      1e-6,
      'FBW%'
    );
  });

  it('20. rejects invalid physical constraints and inputs cleanly', () => {
    const negRs = synthesizeMatchingNetworks({
      sourceImpedance: complex(-50, 0),
      loadImpedance: complex(100, 0),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: 1e9,
      topologyFilter: 'l',
    });
    expect(negRs.ok).toBe(false);

    const negFreq = synthesizeMatchingNetworks({
      sourceImpedance: complex(50, 0),
      loadImpedance: complex(100, 0),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: 0,
      topologyFilter: 'l',
    });
    expect(negFreq.ok).toBe(false);

    const badVf = synthesizeMatchingNetworks({
      sourceImpedance: complex(50, 0),
      loadImpedance: complex(100, 0),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: 1e9,
      topologyFilter: 'stub',
      velocityFactor: 1.5,
    });
    expect(badVf.ok).toBe(false);

    const badBounds = synthesizeMatchingNetworks({
      sourceImpedance: complex(50, 0),
      loadImpedance: complex(100, 0),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: 1e9,
      topologyFilter: 'l',
      constraints: { minInductanceH: 10e-9, maxInductanceH: 5e-9 },
    });
    expect(badBounds.ok).toBe(false);

    // Valid synthesis with tight L bound flags constraint violation honestly
    const violated = synthesizeMatchingNetworks({
      sourceImpedance: complex(50, 0),
      loadImpedance: complex(125, 0),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: 1e9,
      topologyFilter: 'l-shunt-first',
      constraints: { minInductanceH: 1e-9, maxInductanceH: 2e-9 },
    });
    expect(violated.ok).toBe(true);
    const lp = violated.candidates.find((x) => x.responseKind === 'lowpass')!;
    expect(lp.meetsConstraints).toBe(false);
    expect(lp.constraintViolations.length).toBeGreaterThan(0);
  });

  it('21. compares active-device noise figure and gain before/after matching with strict alignment', () => {
    const f0 = 2e9;
    const sDs = buildTwoPortDataset({
      id: 'active-lna',
      name: 'Sample LNA',
      description: 'Test LNA',
      referenceImpedanceOhm: 50,
      sourceKind: 'custom-table',
      equationsNote: 'Test matrix',
      rawPoints: [
        {
          frequencyHz: f0,
          sParams: {
            s11: complex(0.45, -0.3),
            s12: complex(0.05, 0.02),
            s21: complex(3.2, 1.1),
            s22: complex(0.25, -0.2),
          },
        },
      ],
    });
    const noiseDs = buildNoiseParameterDataset({
      id: 'lna-noise',
      name: 'Sample LNA Noise',
      sourceKind: 'manual',
      records: [
        makeNoiseRec({
          frequencyHz: f0,
          nfMinDb: 1.2,
          gammaOptRe: 0.35,
          gammaOptIm: 0.2,
          rnOhm: 22,
        }),
      ],
    });
    // Match 50 Ω → Γopt-like impedance so matched NF should improve toward NFmin
    const zOptApprox = complex(50 * 1.6, 50 * 0.6);
    const match = synthesizeMatchingNetworks({
      sourceImpedance: zOptApprox,
      loadImpedance: complex(50, 0),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: f0,
      topologyFilter: 'l',
    });
    const comp = compareMatchingTradeoffs({
      candidate: match.candidates[0],
      activeDataset: sDs,
      originalSourceGamma: complex(0, 0),
      loadGamma: complex(0, 0),
      noiseDataset: noiseDs,
    });
    expect(comp.available).toBe(true);
    expect(comp.noiseAvailable).toBe(true);
    expect(comp.originalNoiseFigureDb).not.toBeNull();
    expect(comp.matchedNoiseFigureDb).not.toBeNull();
    expect(comp.originalTransducerGainDb).not.toBeNull();
    expect(comp.matchedTransducerGainDb).not.toBeNull();
    expect(comp.matchedNoiseFigureDb!).toBeLessThan(comp.originalNoiseFigureDb!);

    // Non-aligned frequency must return unavailable (zero silent interpolation)
    const misMatch = synthesizeMatchingNetworks({
      sourceImpedance: complex(50, 0),
      loadImpedance: complex(100, 0),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: 2.5e9,
      topologyFilter: 'l',
    });
    const compMissing = compareMatchingTradeoffs({
      candidate: misMatch.candidates[0],
      activeDataset: sDs,
      originalSourceGamma: complex(0, 0),
      loadGamma: complex(0, 0),
      noiseDataset: noiseDs,
    });
    expect(compMissing.available).toBe(false);
  });

  it('22. recalculates active-device stability when matching moves termination across stability region', () => {
    const f0 = 2e9;
    // Conditionally stable transistor (|S11|=0.75, |S22|=0.72, high S12*S21)
    const sDs = buildTwoPortDataset({
      id: 'cond-amp',
      name: 'Conditionally Stable Amp',
      description: 'Test',
      referenceImpedanceOhm: 50,
      sourceKind: 'custom-table',
      equationsNote: 'Test',
      rawPoints: [
        {
          frequencyHz: f0,
          sParams: {
            s11: complex(0.75, 0.2),
            s12: complex(0.22, 0.1),
            s21: complex(2.8, 1.4),
            s22: complex(0.72, -0.2),
          },
        },
      ],
    });
    const match = synthesizeMatchingNetworks({
      sourceImpedance: complex(18, -45),
      loadImpedance: complex(50, 0),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: f0,
      topologyFilter: 'l',
    });
    const comp = compareMatchingTradeoffs({
      candidate: match.candidates[0],
      activeDataset: sDs,
      originalSourceGamma: complex(0, 0),
      loadGamma: complex(0, 0),
      noiseDataset: null,
    });
    expect(comp.available).toBe(true);
    expect(comp.originalStabilityClass).not.toBeNull();
    expect(comp.matchedStabilityClass).not.toBeNull();
    expect(comp.matchedStabilityMargin).not.toBeNull();
  });

  it('23. integrates into CSV/HTML reports and round-trips versioned JSON design exports cleanly', () => {
    const f0 = 1e9;
    const synth = synthesizeMatchingNetworks({
      sourceImpedance: complex(50, 0),
      loadImpedance: complex(125, -25),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: f0,
      topologyFilter: 'l-shunt-first',
    });
    const cand = synth.candidates[0];
    const sweep = evaluateMatchingSweep(cand, {
      startHz: 0.6e9,
      stopHz: 1.4e9,
      points: 41,
      spacing: 'linear',
      centerFrequencyHz: f0,
      targetReturnLossDb: 10,
    });
    const reportPayload = buildMatchingReportData({ candidate: cand, sweep });
    const ds = matchingCandidateToTwoPortDataset(cand, [f0]);
    const tp = buildTwoPortReportData({
      label: 'Matching Report Test',
      mode: 'single',
      referenceImpedanceOhm: 50,
      sweepConfig: { startHz: f0, stopHz: f0, points: 1, spacing: 'linear' },
      selectedIndex: 0,
      activeDataset: ds,
      matchingSynthesis: reportPayload,
    });
    const report = buildTwoPortStandaloneReport(tp);
    const csv = formatEngineeringReportCsv(report);
    const html = formatEngineeringReportHtml(report);

    expect(csv).toContain('Matching Synthesis Summary');
    expect(csv).toContain('Matching Element');
    expect(csv).toContain('Matching Bandwidth');
    expect(csv).toContain('Matching Assumption');
    expect(html).toContain('Automated RF Impedance-Matching Network Synthesis');
    expect(html).toContain(cand.topology);
    expect(html).toContain('VSWR');

    // Versioned JSON export & import round-trip
    const json = exportMatchingDesignJson(cand);
    const parsed = importMatchingDesignJson(json);
    expect(parsed.ok).toBe(true);
    if (parsed.ok && parsed.candidate) {
      expect(parsed.candidate.topology).toBe(cand.topology);
      expect(parsed.candidate.elements.length).toBe(cand.elements.length);
      expectClose(parsed.candidate.inputImpedance.re, cand.inputImpedance.re, 1e-6, 'round-trip Zin.re');
      expectClose(parsed.candidate.inputImpedance.im, cand.inputImpedance.im, 1e-6, 'round-trip Zin.im');
    }

    // Invalid schema rejection
    const badSchema = importMatchingDesignJson(JSON.stringify({ schema: 'wrong/v0' }));
    expect(badSchema.ok).toBe(false);
    const badJson = importMatchingDesignJson('{not valid json');
    expect(badJson.ok).toBe(false);
  });

  it('24. optimizes band match locally without claiming global optimality and handles edge cases', () => {
    const f0 = 1e9;
    // Already matched edge case (R_S = R_L, X = 0)
    const matched = synthesizeMatchingNetworks({
      sourceImpedance: complex(50, 0),
      loadImpedance: complex(50, 0),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: f0,
      topologyFilter: 'l',
    });
    expect(matched.ok).toBe(true);
    expect(matched.candidates.length).toBeGreaterThanOrEqual(1);
    expect(matched.candidates[0].gammaMatchMag).toBeLessThan(1e-9);

    // Local bounded optimization over wide band lowers or maintains objective J
    const wide = synthesizeMatchingNetworks({
      sourceImpedance: complex(50, 0),
      loadImpedance: complex(150, -30),
      referenceImpedanceOhm: 50,
      centerFrequencyHz: f0,
      topologyFilter: 'l-shunt-first',
    });
    const cand: MatchingNetworkCandidate = wide.candidates[0];
    const opt = optimizeMatchingForBand({
      candidate: cand,
      sweepConfig: {
        startHz: 0.7e9,
        stopHz: 1.4e9,
        points: 35,
        spacing: 'linear',
        centerFrequencyHz: f0,
        targetReturnLossDb: 10,
      },
    });
    expect(opt.ok).toBe(true);
    expect(opt.isGlobalOptimumGuaranteed).toBe(false);
    expect(opt.objectiveAfter).toBeLessThanOrEqual(opt.objectiveBefore + 1e-12);
    expect(opt.optimizedCandidate.isLossless).toBe(true);
  });
});
