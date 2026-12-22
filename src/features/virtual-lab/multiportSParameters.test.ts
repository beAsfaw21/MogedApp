// @ts-expect-error bun:test types are provided by the Bun runtime
import { describe, expect, test } from 'bun:test';
import { complex } from './complexImpedance';
import { buildTwoPortDataset, cascadeTwoPortDatasets } from './sParameters';
import {
  buildMultiportDataset,
  computeMultiportScalarMetric,
  computeTerminatedInputReflection,
  createMultiportPresets,
  evaluateMultiportExcitation,
  evaluateMultiportPointDiagnostics,
  multiportToTwoPortDataset,
  twoPortDatasetToMultiport,
} from './multiportSParameters';
import { interconnectMultiportNetworks } from './multiportInterconnection';
import {
  exportMultiportTouchstoneV1,
  exportMultiportTouchstoneV2,
  inferPortCountFromFilename,
  parseMultiportTouchstoneAuto,
  parseMultiportTouchstoneV1,
  parseMultiportTouchstoneV2,
} from './touchstoneMultiport';
import {
  buildMultiportReportData,
  formatMultiportReportCsv,
  formatMultiportReportHtml,
} from './multiportReports';
import {
  refCascadeTwoPortExact,
  refCirculator3P,
  refDissipatedPower,
  refFrobeniusDiffTranspose,
  refHybrid90_4P,
  refSubUnityNonPassive2P,
  refTwoPortGammaIn,
  refUnitaryResidual,
  refWilkinson3P,
  refWilkinsonTerminatedPort3,
} from './verification/referenceMultiport';
import { refC, refMag } from './verification/referenceMath';
import type { ComplexMatrix } from '../../types/virtualLabMultiport';
import type { TouchstoneDataFormat, TouchstoneFrequencyUnit } from '../../types/virtualLabSParameters';

function expectComplexClose(
  actual: { re: number; im: number },
  expected: { re: number; im: number },
  tol = 1e-8
) {
  expect(Math.abs(actual.re - expected.re)).toBeLessThanOrEqual(tol);
  expect(Math.abs(actual.im - expected.im)).toBeLessThanOrEqual(tol);
}

function expectMatrixClose(
  actual: ComplexMatrix,
  expected: readonly (readonly { re: number; im: number }[])[],
  tol = 1e-8
) {
  expect(actual.length).toBe(expected.length);
  for (let r = 0; r < actual.length; r += 1) {
    expect(actual[r].length).toBe(expected[r].length);
    for (let c = 0; c < actual[r].length; c += 1) {
      expectComplexClose(actual[r][c], expected[r][c], tol);
    }
  }
}

describe('Independent Multiport Verification (referenceMultiport.ts)', () => {
  test('IND-MP-01: reciprocal 3-port Wilkinson divider matches analytical properties', () => {
    const s = refWilkinson3P().map((row) => row.map((v) => complex(v.re, v.im)));
    const diag = evaluateMultiportPointDiagnostics(s, [50, 50, 50]);

    expect(diag.passivity.status).toBe('pass');
    expect(diag.reciprocity.status).toBe('pass');
    expect(diag.losslessness.status).toBe('fail'); // dissipative when Ports 2 & 3 driven out of phase
    expect(diag.maxSingularValue).not.toBeNull();
    expect(Math.abs((diag.maxSingularValue ?? 0) - 1)).toBeLessThan(1e-9);
    expect(Math.abs((diag.reciprocity.value ?? 1) - refFrobeniusDiffTranspose(refWilkinson3P()))).toBeLessThan(1e-12);
    expect(Math.abs((diag.losslessness.value ?? 0) - refUnitaryResidual(refWilkinson3P()))).toBeLessThan(1e-12);
    expect(Math.abs((diag.losslessness.value ?? 0) - 1)).toBeLessThan(1e-9);
  });

  test('IND-MP-02: reciprocal 4-port 90° hybrid coupler is lossless, reciprocal, passive, and matched', () => {
    const sRef = refHybrid90_4P();
    const s = sRef.map((row) => row.map((v) => complex(v.re, v.im)));
    const diag = evaluateMultiportPointDiagnostics(s, [50, 50, 50, 50]);

    expect(diag.passivity.status).toBe('pass');
    expect(diag.reciprocity.status).toBe('pass');
    expect(diag.losslessness.status).toBe('pass');
    expect(Math.abs((diag.maxSingularValue ?? 0) - 1)).toBeLessThan(1e-9);
    expect(Math.abs(diag.losslessness.value ?? 1)).toBeLessThan(1e-9);
    expect(Math.abs(diag.reciprocity.value ?? 1)).toBeLessThan(1e-9);
    for (let i = 0; i < 4; i += 1) {
      expect(refMag(s[i][i])).toBe(0);
    }
  });

  test('IND-MP-03: non-reciprocal 3-port circulator is passive and lossless yet fails reciprocity', () => {
    const sRef = refCirculator3P();
    const s = sRef.map((row) => row.map((v) => complex(v.re, v.im)));
    const diag = evaluateMultiportPointDiagnostics(s, [50, 50, 50]);

    expect(diag.passivity.status).toBe('pass');
    expect(diag.losslessness.status).toBe('pass');
    expect(diag.reciprocity.status).toBe('fail');
    // ||S − S^T||_F = sqrt(6) for ideal 3-port circulator
    expect(Math.abs((diag.reciprocity.value ?? 0) - Math.sqrt(6))).toBeLessThan(1e-9);
    expect(Math.abs((diag.maxSingularValue ?? 0) - 1)).toBeLessThan(1e-9);
  });

  test('IND-MP-04: passive lossy matched 3-port dissipates exact power b = Sa', () => {
    // Symmetric lossy 3-port with |Sij| = 0.25 (off-diag) -> max singular value = 0.5 < 1
    const s: ComplexMatrix = [
      [complex(0, 0), complex(0.25, 0), complex(0.25, 0)],
      [complex(0.25, 0), complex(0, 0), complex(0.25, 0)],
      [complex(0.25, 0), complex(0.25, 0), complex(0, 0)],
    ];
    const diag = evaluateMultiportPointDiagnostics(s, [50, 50, 50]);
    expect(diag.passivity.status).toBe('pass');
    expect(diag.reciprocity.status).toBe('pass');
    expect(diag.losslessness.status).toBe('fail');
    expect(Math.abs((diag.maxSingularValue ?? 0) - 0.5)).toBeLessThan(1e-9);

    const a = [complex(1, 0), complex(0.5, -0.5), complex(0, 0.25)];
    const ex = evaluateMultiportExcitation(s, a);
    const refP = refDissipatedPower(
      s.map((row) => row.map((v) => refC(v.re, v.im))),
      a.map((v) => refC(v.re, v.im))
    );
    expect(ex.ok).toBe(true);
    expect(Math.abs((ex.totalIncidentPowerW ?? 0) - refP.incidentW)).toBeLessThan(1e-12);
    expect(Math.abs((ex.totalReflectedPowerW ?? 0) - refP.reflectedW)).toBeLessThan(1e-12);
    expect(Math.abs((ex.dissipatedPowerW ?? 0) - refP.dissipatedW)).toBeLessThan(1e-12);
    expect((ex.dissipatedPowerW ?? -1)).toBeGreaterThan(0);
    for (let i = 0; i < 3; i += 1) {
      expectComplexClose(ex.reflectedWaves[i], refP.b[i], 1e-12);
    }
  });

  test('IND-MP-05: matrix passivity catches non-passive network even when every |Sij| < 1', () => {
    const sRef = refSubUnityNonPassive2P();
    const s = sRef.map((row) => row.map((v) => complex(v.re, v.im)));
    // Confirm every individual element has magnitude < 1
    for (const row of s) {
      for (const entry of row) {
        expect(Math.hypot(entry.re, entry.im)).toBeLessThan(1);
      }
    }
    const diag = evaluateMultiportPointDiagnostics(s, [50, 50]);
    expect(diag.passivity.status).toBe('fail');
    expect(diag.losslessness.status).toBe('fail');
    expect(diag.reciprocity.status).toBe('pass');
    // Exact largest singular value of [[0.7, 0.7], [0.7, 0.7]] is 1.4
    expect(Math.abs((diag.maxSingularValue ?? 0) - 1.4)).toBeLessThan(1e-9);
    expect(Math.abs((diag.minPassivityEigenvalue ?? 0) - (1 - 1.96))).toBeLessThan(1e-9);

    // Excitation a = [1, 1] delivers more reflected power than incident power
    const ex = evaluateMultiportExcitation(s, [complex(1, 0), complex(1, 0)]);
    expect(ex.ok).toBe(true);
    expect(ex.dissipatedPowerW ?? 0).toBeLessThan(0);
    expect(ex.warnings.length).toBeGreaterThan(0);
  });

  test('IND-MP-06: independent 2-network interconnection matches Mason closed-form cascade', () => {
    const sA = [
      [refC(0.18, -0.12), refC(0.62, 0.14)],
      [refC(0.74, -0.09), refC(-0.21, 0.16)],
    ];
    const sB = [
      [refC(0.25, 0.11), refC(0.51, -0.19)],
      [refC(0.49, 0.08), refC(0.14, -0.22)],
    ];
    const expected = refCascadeTwoPortExact(sA, sB);

    const netA = buildMultiportDataset({
      id: 'net-a',
      name: 'Stage A',
      description: 'Asymmetric 2P A',
      portCount: 2,
      referenceImpedancesOhm: [50, 50],
      sourceKind: 'custom-table',
      equationsNote: 'test',
      rawPoints: [{ frequencyHz: 1e9, sMatrix: sA.map((r) => r.map((v) => complex(v.re, v.im))) }],
    });
    const netB = buildMultiportDataset({
      id: 'net-b',
      name: 'Stage B',
      description: 'Asymmetric 2P B',
      portCount: 2,
      referenceImpedancesOhm: [50, 50],
      sourceKind: 'custom-table',
      equationsNote: 'test',
      rawPoints: [{ frequencyHz: 1e9, sMatrix: sB.map((r) => r.map((v) => complex(v.re, v.im))) }],
    });

    const res = interconnectMultiportNetworks({
      networks: [netA, netB],
      config: {
        id: 'mason-check',
        name: 'Mason Cascade',
        internalConnections: [
          {
            id: 'j1',
            from: { networkId: 'net-a', portNumber: 2 },
            to: { networkId: 'net-b', portNumber: 1 },
          },
        ],
        externalPorts: [
          { externalPortNumber: 1, label: 'In', source: { networkId: 'net-a', portNumber: 1 } },
          { externalPortNumber: 2, label: 'Out', source: { networkId: 'net-b', portNumber: 2 } },
        ],
      },
    });

    expect(res.ok).toBe(true);
    expect(res.equivalentNetwork?.portCount).toBe(2);
    expectMatrixClose(res.equivalentNetwork!.points[0].sMatrix, expected, 1e-12);
  });

  test('IND-MP-07: terminated 3-port Wilkinson matches closed-form 2-port reduction and Γ_in', () => {
    const t = refC(0, -1 / Math.SQRT2);
    const gamma3 = refC(-0.4, 0.5);
    const expected2p = refWilkinsonTerminatedPort3(t, gamma3);

    const wilk = buildMultiportDataset({
      id: 'wilk',
      name: 'Wilkinson 3P',
      description: 'test',
      portCount: 3,
      referenceImpedancesOhm: [50, 50, 50],
      sourceKind: 'ideal-model',
      equationsNote: 'test',
      rawPoints: [{ frequencyHz: 2e9, sMatrix: refWilkinson3P().map((r) => r.map((v) => complex(v.re, v.im))) }],
    });

    const res = interconnectMultiportNetworks({
      networks: [wilk],
      config: {
        id: 'wilk-term',
        name: 'Terminated Wilkinson',
        internalConnections: [],
        terminations: [{ port: { networkId: 'wilk', portNumber: 3 }, gammaLoad: complex(gamma3.re, gamma3.im) }],
        externalPorts: [
          { externalPortNumber: 1, label: 'Sum', source: { networkId: 'wilk', portNumber: 1 } },
          { externalPortNumber: 2, label: 'OutA', source: { networkId: 'wilk', portNumber: 2 } },
        ],
      },
    });

    expect(res.ok).toBe(true);
    expectMatrixClose(res.equivalentNetwork!.points[0].sMatrix, expected2p, 1e-12);

    // Cross-check terminated Γ_in helper against exact closed-form 2-port formula
    const gamma2 = refC(0.3, -0.2);
    const gammaInRes = computeTerminatedInputReflection(wilk.points[0].sMatrix, 1, {
      2: complex(gamma2.re, gamma2.im),
      3: complex(gamma3.re, gamma3.im),
    });
    expect(gammaInRes.ok).toBe(true);
    expectComplexClose(gammaInRes.gammaIn!, refTwoPortGammaIn(expected2p, gamma2), 1e-12);
  });
});

describe('Two-Port Backward Compatibility & Parity', () => {
  test('twoPortDatasetToMultiport ↔ multiportToTwoPortDataset preserves S-params and properties', () => {
    const legacy = buildTwoPortDataset({
      id: 'legacy-2p',
      name: 'Legacy Asymmetric 2P',
      description: 'Non-reciprocal 2P parity test',
      referenceImpedanceOhm: 75,
      sourceKind: 'custom-table',
      equationsNote: 'test',
      rawPoints: [
        {
          frequencyHz: 1e9,
          sParams: {
            s11: complex(0.12, -0.05),
            s12: complex(0.08, 0.03),
            s21: complex(0.75, -0.11),
            s22: complex(0.19, 0.04),
          },
        },
        {
          frequencyHz: 2e9,
          sParams: {
            s11: complex(0.15, 0.02),
            s12: complex(0.07, -0.02),
            s21: complex(0.71, 0.05),
            s22: complex(0.14, -0.06),
          },
        },
      ],
    });

    const mp = twoPortDatasetToMultiport(legacy);
    expect(mp.portCount).toBe(2);
    expect(mp.referenceImpedancesOhm).toEqual([75, 75]);
    expect(mp.diagnostics.isValid).toBe(true);
    expect(mp.diagnostics.allReciprocal).toBe('fail');
    expect(mp.diagnostics.allPassive).toBe('pass');

    const back = multiportToTwoPortDataset(mp);
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    expect(back.dataset.referenceImpedanceOhm).toBe(75);
    expect(back.dataset.points.length).toBe(legacy.points.length);
    for (let i = 0; i < legacy.points.length; i += 1) {
      const a = legacy.points[i].sParams;
      const b = back.dataset.points[i].sParams;
      expectComplexClose(b.s11, a.s11, 1e-12);
      expectComplexClose(b.s12, a.s12, 1e-12);
      expectComplexClose(b.s21, a.s21, 1e-12);
      expectComplexClose(b.s22, a.s22, 1e-12);
    }

    // Cross-module consistency: 2P+2P multiport interconnection matches cascadeTwoPortDatasets
    const stage2 = buildTwoPortDataset({
      id: 'legacy-stage2',
      name: 'Stage 2',
      description: 'Second stage',
      referenceImpedanceOhm: 75,
      sourceKind: 'custom-table',
      equationsNote: 'test',
      rawPoints: legacy.points.map((p) => ({
        frequencyHz: p.frequencyHz,
        sParams: {
          s11: complex(-0.1, 0.14),
          s12: complex(0.45, -0.06),
          s21: complex(0.55, 0.09),
          s22: complex(0.22, -0.08),
        },
      })),
    });
    const abcdCascade = cascadeTwoPortDatasets([legacy, stage2]);
    const mpCascade = interconnectMultiportNetworks({
      networks: [mp, twoPortDatasetToMultiport(stage2)],
      config: {
        id: 'parity-cas',
        name: 'Parity Cascade',
        internalConnections: [
          {
            id: 'c1',
            from: { networkId: legacy.id, portNumber: 2 },
            to: { networkId: stage2.id, portNumber: 1 },
          },
        ],
        externalPorts: [
          { externalPortNumber: 1, label: 'In', source: { networkId: legacy.id, portNumber: 1 } },
          { externalPortNumber: 2, label: 'Out', source: { networkId: stage2.id, portNumber: 2 } },
        ],
      },
    });
    expect(abcdCascade.ok).toBe(true);
    expect(mpCascade.ok).toBe(true);
    for (let i = 0; i < legacy.points.length; i += 1) {
      const refS = abcdCascade.combined!.points[i].sParams;
      const gotS = mpCascade.equivalentNetwork!.points[i].sMatrix;
      expectComplexClose(gotS[0][0], refS.s11, 1e-10);
      expectComplexClose(gotS[0][1], refS.s12, 1e-10);
      expectComplexClose(gotS[1][0], refS.s21, 1e-10);
      expectComplexClose(gotS[1][1], refS.s22, 1e-10);
    }

    // Reject adapting heterogeneous Z0 or 3-port to legacy TwoPortDataset
    const hetero = buildMultiportDataset({
      id: 'hetero-2p',
      name: 'Hetero',
      description: 'test',
      portCount: 2,
      referenceImpedancesOhm: [50, 75],
      sourceKind: 'custom-table',
      equationsNote: 'test',
      rawPoints: [{ frequencyHz: 1e9, sMatrix: [[complex(0), complex(0.5)], [complex(0.5), complex(0)]] }],
    });
    expect(multiportToTwoPortDataset(hetero).ok).toBe(false);
    expect(multiportToTwoPortDataset(createMultiportPresets()[0]).ok).toBe(false);
  });
});

describe('Generalized Multiport Interconnection & Diagnostics', () => {
  test('connects two 3-port networks into a 4-port equivalent with explicit external port ordering', () => {
    const [wilk] = createMultiportPresets();
    const wA = { ...wilk, id: 'wA' };
    const wB = { ...wilk, id: 'wB' };
    const res = interconnectMultiportNetworks({
      networks: [wA, wB],
      config: {
        id: 'w2w-4p',
        name: 'Back-to-back Wilkinson 4P',
        internalConnections: [
          { id: 'link', from: { networkId: 'wA', portNumber: 2 }, to: { networkId: 'wB', portNumber: 1 } },
        ],
        externalPorts: [
          { externalPortNumber: 1, label: 'A1', source: { networkId: 'wA', portNumber: 1 } },
          { externalPortNumber: 2, label: 'B2', source: { networkId: 'wB', portNumber: 2 } },
          { externalPortNumber: 3, label: 'B3', source: { networkId: 'wB', portNumber: 3 } },
          { externalPortNumber: 4, label: 'A3', source: { networkId: 'wA', portNumber: 3 } },
        ],
      },
    });
    expect(res.ok).toBe(true);
    expect(res.equivalentNetwork?.portCount).toBe(4);
    expect(res.equivalentNetwork?.diagnostics.allPassive).toBe('pass');
    expect(res.equivalentNetwork?.diagnostics.allReciprocal).toBe('pass');
    // At center frequency (index 2 = 2 GHz): A1→B2 passes through two -3 dB splits = 0.5 (-6 dB)
    const sAt2G = res.equivalentNetwork!.points[2].sMatrix;
    expect(Math.abs(Math.hypot(sAt2G[1][0].re, sAt2G[1][0].im) - 0.5)).toBeLessThan(1e-9);
    expect(Math.abs(Math.hypot(sAt2G[2][0].re, sAt2G[2][0].im) - 0.5)).toBeLessThan(1e-9);
    expect(Math.abs(Math.hypot(sAt2G[3][0].re, sAt2G[3][0].im) - 1 / Math.SQRT2)).toBeLessThan(1e-9);
  });

  test('warns on implicit matched terminations for unassigned ports', () => {
    const [wilk] = createMultiportPresets();
    const res = interconnectMultiportNetworks({
      networks: [wilk],
      config: {
        id: 'implicit-term',
        name: 'Implicit Term',
        internalConnections: [],
        externalPorts: [
          { externalPortNumber: 1, label: 'P1', source: { networkId: wilk.id, portNumber: 1 } },
          { externalPortNumber: 2, label: 'P2', source: { networkId: wilk.id, portNumber: 2 } },
        ],
      },
    });
    expect(res.ok).toBe(true);
    expect(res.diagnostics.some((d) => d.code === 'IMPLICIT_MATCHED_TERMINATIONS')).toBe(true);
  });

  test('rejects Z0 mismatch, frequency grid mismatch, self-connection, and duplicate assignment', () => {
    const n50 = buildMultiportDataset({
      id: 'n50',
      name: 'N50',
      description: 'test',
      portCount: 2,
      referenceImpedancesOhm: [50, 50],
      sourceKind: 'custom-table',
      equationsNote: 'test',
      rawPoints: [{ frequencyHz: 1e9, sMatrix: [[complex(0), complex(1)], [complex(1), complex(0)]] }],
    });
    const n75 = buildMultiportDataset({
      id: 'n75',
      name: 'N75',
      description: 'test',
      portCount: 2,
      referenceImpedancesOhm: [75, 75],
      sourceKind: 'custom-table',
      equationsNote: 'test',
      rawPoints: [{ frequencyHz: 1e9, sMatrix: [[complex(0), complex(1)], [complex(1), complex(0)]] }],
    });
    const nDiffFreq = buildMultiportDataset({
      id: 'nDiff',
      name: 'NDiff',
      description: 'test',
      portCount: 2,
      referenceImpedancesOhm: [50, 50],
      sourceKind: 'custom-table',
      equationsNote: 'test',
      rawPoints: [{ frequencyHz: 2e9, sMatrix: [[complex(0), complex(1)], [complex(1), complex(0)]] }],
    });

    const zMismatch = interconnectMultiportNetworks({
      networks: [n50, n75],
      config: {
        id: 'zm',
        name: 'ZM',
        internalConnections: [{ id: 'j', from: { networkId: 'n50', portNumber: 2 }, to: { networkId: 'n75', portNumber: 1 } }],
        externalPorts: [
          { externalPortNumber: 1, label: '1', source: { networkId: 'n50', portNumber: 1 } },
          { externalPortNumber: 2, label: '2', source: { networkId: 'n75', portNumber: 2 } },
        ],
      },
    });
    expect(zMismatch.ok).toBe(false);
    expect(zMismatch.diagnostics.some((d) => d.code === 'IMPEDANCE_MISMATCH')).toBe(true);

    const fMismatch = interconnectMultiportNetworks({
      networks: [n50, nDiffFreq],
      config: {
        id: 'fm',
        name: 'FM',
        internalConnections: [{ id: 'j', from: { networkId: 'n50', portNumber: 2 }, to: { networkId: 'nDiff', portNumber: 1 } }],
        externalPorts: [
          { externalPortNumber: 1, label: '1', source: { networkId: 'n50', portNumber: 1 } },
          { externalPortNumber: 2, label: '2', source: { networkId: 'nDiff', portNumber: 2 } },
        ],
      },
    });
    expect(fMismatch.ok).toBe(false);
    expect(fMismatch.diagnostics.some((d) => d.code === 'FREQUENCY_GRID_MISMATCH')).toBe(true);

    const selfConn = interconnectMultiportNetworks({
      networks: [n50],
      config: {
        id: 'sc',
        name: 'SC',
        internalConnections: [{ id: 'j', from: { networkId: 'n50', portNumber: 2 }, to: { networkId: 'n50', portNumber: 2 } }],
        externalPorts: [{ externalPortNumber: 1, label: '1', source: { networkId: 'n50', portNumber: 1 } }],
      },
    });
    expect(selfConn.ok).toBe(false);
    expect(selfConn.diagnostics.some((d) => d.code === 'SELF_CONNECTION')).toBe(true);

    const dupAssign = interconnectMultiportNetworks({
      networks: [n50],
      config: {
        id: 'dup',
        name: 'DUP',
        internalConnections: [],
        terminations: [{ port: { networkId: 'n50', portNumber: 1 }, gammaLoad: complex(0) }],
        externalPorts: [{ externalPortNumber: 1, label: '1', source: { networkId: 'n50', portNumber: 1 } }],
      },
    });
    expect(dupAssign.ok).toBe(false);
    expect(dupAssign.diagnostics.some((d) => d.code === 'DUPLICATE_PORT_ASSIGNMENT')).toBe(true);
  });

  test('detects exact singular interconnection and ill-conditioned near-singular systems', () => {
    // Two ideal opens (S = [[1, 0], [0, 1]]) connected -> I - S_II * Γ = [[1, -1], [-1, 1]], singular!
    const openA = buildMultiportDataset({
      id: 'openA',
      name: 'Open A',
      description: 'test',
      portCount: 2,
      referenceImpedancesOhm: [50, 50],
      sourceKind: 'custom-table',
      equationsNote: 'test',
      rawPoints: [{ frequencyHz: 1e9, sMatrix: [[complex(1), complex(0)], [complex(0), complex(1)]] }],
    });
    const openB = buildMultiportDataset({
      id: 'openB',
      name: 'Open B',
      description: 'test',
      portCount: 2,
      referenceImpedancesOhm: [50, 50],
      sourceKind: 'custom-table',
      equationsNote: 'test',
      rawPoints: [{ frequencyHz: 1e9, sMatrix: [[complex(1), complex(0)], [complex(0), complex(1)]] }],
    });
    const sing = interconnectMultiportNetworks({
      networks: [openA, openB],
      config: {
        id: 'sing',
        name: 'Singular',
        internalConnections: [{ id: 'j', from: { networkId: 'openA', portNumber: 2 }, to: { networkId: 'openB', portNumber: 1 } }],
        externalPorts: [
          { externalPortNumber: 1, label: '1', source: { networkId: 'openA', portNumber: 1 } },
          { externalPortNumber: 2, label: '2', source: { networkId: 'openB', portNumber: 2 } },
        ],
      },
    });
    expect(sing.ok).toBe(false);
    expect(sing.equivalentNetwork).toBeNull();
    expect(sing.singularFrequenciesHz).toEqual([1e9]);
    expect(sing.diagnostics.some((d) => d.code === 'SINGULAR_INTERCONNECTION')).toBe(true);

    // Near-singular terminated reflection with S22 = 1 - 1e-10 and Γ_L = 1
    const eps = 1e-10;
    const nearRes = buildMultiportDataset({
      id: 'near-res',
      name: 'Near Resonator',
      description: 'test',
      portCount: 2,
      referenceImpedancesOhm: [50, 50],
      sourceKind: 'custom-table',
      equationsNote: 'test',
      rawPoints: [
        {
          frequencyHz: 1e9,
          sMatrix: [
            [complex(0.1), complex(1e-5)],
            [complex(1e-5), complex(1 - eps)],
          ],
        },
      ],
    });
    const illTerm = computeTerminatedInputReflection(nearRes.points[0].sMatrix, 1, { 2: complex(1) });
    expect(illTerm.ok).toBe(true);
    // Exact result: S11 + (1e-10)/eps = 0.1 + 1.0 = 1.1
    expect(Math.abs((illTerm.gammaIn?.re ?? 0) - 1.1)).toBeLessThan(1e-3);
  });
});

describe('Touchstone v1 (.s2p/.s3p/.s4p) & v2.0 Multiport Support', () => {
  const asym3p = buildMultiportDataset({
    id: 'asym-3p',
    name: 'Asym 3P',
    description: 'Strongly non-reciprocal 3-port for matrix ordering verification',
    portCount: 3,
    referenceImpedancesOhm: [50, 50, 50],
    sourceKind: 'custom-table',
    equationsNote: 'test',
    rawPoints: [
      {
        frequencyHz: 1.5e9,
        sMatrix: [
          [complex(0.11, 0.02), complex(0.21, -0.05), complex(0.31, 0.07)],
          [complex(0.42, -0.08), complex(0.12, 0.01), complex(0.52, -0.09)],
          [complex(0.63, 0.11), complex(0.73, -0.13), complex(0.13, 0.03)],
        ],
      },
      {
        frequencyHz: 2.5e9,
        sMatrix: [
          [complex(0.09, -0.01), complex(0.19, 0.04), complex(0.29, -0.06)],
          [complex(0.49, 0.07), complex(0.14, -0.02), complex(0.59, 0.08)],
          [complex(0.69, -0.10), complex(0.79, 0.12), complex(0.15, -0.03)],
        ],
      },
    ],
  });

  const asym4p = buildMultiportDataset({
    id: 'asym-4p',
    name: 'Asym 4P',
    description: 'Non-reciprocal 4-port with heterogeneous Z0',
    portCount: 4,
    referenceImpedancesOhm: [50, 75, 50, 100],
    sourceKind: 'custom-table',
    equationsNote: 'test',
    rawPoints: [
      {
        frequencyHz: 500e6,
        sMatrix: [
          [complex(0.05, 0.01), complex(0.12, 0.02), complex(0.23, -0.03), complex(0.34, 0.04)],
          [complex(0.41, -0.05), complex(0.06, 0.02), complex(0.15, 0.06), complex(0.26, -0.07)],
          [complex(0.51, 0.08), complex(0.62, -0.09), complex(0.07, -0.01), complex(0.17, 0.10)],
          [complex(0.71, -0.11), complex(0.82, 0.12), complex(0.93, -0.13), complex(0.08, 0.02)],
        ],
      },
    ],
  });

  test('round-trips Touchstone v1 .s3p across RI/MA/DB and Hz/kHz/MHz/GHz preserving non-reciprocal ordering', () => {
    const formats: TouchstoneDataFormat[] = ['RI', 'MA', 'DB'];
    const units: TouchstoneFrequencyUnit[] = ['Hz', 'kHz', 'MHz', 'GHz'];
    for (const fmt of formats) {
      for (const unit of units) {
        const exp = exportMultiportTouchstoneV1(asym3p, {
          format: fmt,
          frequencyUnit: unit,
          comments: ['round-trip check'],
        });
        expect(exp.ok).toBe(true);
        expect(exp.filename.endsWith('.s3p')).toBe(true);

        const parsed = parseMultiportTouchstoneAuto(exp.content, { filename: exp.filename });
        expect(parsed.ok).toBe(true);
        expect(parsed.version).toBe('1.0');
        expect(parsed.portCount).toBe(3);
        expect(parsed.frequencyUnit).toBe(unit);
        expect(parsed.format).toBe(fmt);
        const tol = fmt === 'RI' ? 1e-6 : 1e-4;
        for (let p = 0; p < asym3p.points.length; p += 1) {
          expect(Math.abs(parsed.dataset!.points[p].frequencyHz - asym3p.points[p].frequencyHz)).toBeLessThan(1e-2);
          expectMatrixClose(parsed.dataset!.points[p].sMatrix, asym3p.points[p].sMatrix, tol);
        }
      }
    }
  });

  test('round-trips Touchstone v2.0 4-port with heterogeneous [Reference] impedances and info block', () => {
    const exp = exportMultiportTouchstoneV2(asym4p, {
      format: 'RI',
      frequencyUnit: 'MHz',
      informationLines: ['DUT: Asymmetric 4-port benchmark'],
    });
    expect(exp.ok).toBe(true);
    expect(exp.content).toContain('[Reference] 50 75 50 100');
    expect(exp.content).toContain('[Begin Information]');

    const parsed = parseMultiportTouchstoneAuto(exp.content, { filename: 'asym4p.s4p' });
    expect(parsed.ok).toBe(true);
    expect(parsed.version).toBe('2.0');
    expect(parsed.portCount).toBe(4);
    expect(parsed.referenceImpedancesOhm).toEqual([50, 75, 50, 100]);
    expect(parsed.informationLines).toEqual(['DUT: Asymmetric 4-port benchmark']);
    expectMatrixClose(parsed.dataset!.points[0].sMatrix, asym4p.points[0].sMatrix, 1e-6);

    // Touchstone v1 must reject heterogeneous Z0 export
    expect(exportMultiportTouchstoneV1(asym4p, { format: 'RI', frequencyUnit: 'GHz' }).ok).toBe(false);
  });

  test('parses multiline Touchstone records with inline comments and delegates .s2p', () => {
    expect(inferPortCountFromFilename('test.s3p')).toBe(3);
    expect(inferPortCountFromFilename('test.s4p')).toBe(4);
    expect(inferPortCountFromFilename('test.ts')).toBeNull();

    const s3pMultiline = [
      '! Header comment',
      '# GHz S RI R 50 ! inline comment',
      '1.0 0.1 0.0   0.2 0.0   0.3 0.0 ! row 1',
      '    0.4 0.0   0.5 0.0   0.6 0.0 ! row 2',
      '    0.7 0.0   0.8 0.0   0.9 0.0 ! row 3',
    ].join('\n');
    const parsed = parseMultiportTouchstoneV1(s3pMultiline, { filename: 'multi.s3p' });
    expect(parsed.ok).toBe(true);
    expectComplexClose(parsed.dataset!.points[0].sMatrix[1][0], complex(0.4, 0), 1e-12);
    expectComplexClose(parsed.dataset!.points[0].sMatrix[0][1], complex(0.2, 0), 1e-12);

    // 2-port delegation preserves Touchstone v1 column-major order (freq S11 S21 S12 S22)
    const s2p = '# GHz S RI R 50\n1.0 0.1 0.0 0.8 0.0 0.2 0.0 0.3 0.0\n';
    const p2 = parseMultiportTouchstoneV1(s2p, { filename: 'two.s2p' });
    expect(p2.ok).toBe(true);
    expectComplexClose(p2.dataset!.points[0].sMatrix[1][0], complex(0.8, 0), 1e-12); // S21
    expectComplexClose(p2.dataset!.points[0].sMatrix[0][1], complex(0.2, 0), 1e-12); // S12
  });

  test('explicitly rejects malformed tokens, negative MA mag, Y/Z/G/H, Lower/Upper, and unsupported v2 keywords', () => {
    // Malformed token count
    expect(parseMultiportTouchstoneV1('# GHz S RI R 50\n1.0 0.1 0.2 0.3\n', { filename: 'bad.s3p' }).ok).toBe(false);
    // Negative MA magnitude
    const negMa = `# GHz S MA R 50\n1.0 -0.5 0 ${'0 0 '.repeat(8)}\n`;
    expect(parseMultiportTouchstoneV1(negMa, { filename: 'neg.s3p' }).ok).toBe(false);
    // Unsupported parameter Y/Z/G/H
    for (const p of ['Y', 'Z', 'G', 'H']) {
      expect(parseMultiportTouchstoneV1(`# GHz ${p} RI R 50\n1.0 0 0\n`, { filename: 'p.s3p' }).ok).toBe(false);
    }
    // Lower/Upper rejected for 3-port v2
    const lowerV2 = [
      '[Version] 2.0',
      '# GHz S RI R 50',
      '[Number of Ports] 3',
      '[Matrix Format] Lower',
      '[Network Data]',
      '1.0 0 0 0 0 0 0 0 0 0 0 0 0',
      '[End]',
    ].join('\n');
    expect(parseMultiportTouchstoneV2(lowerV2, { filename: 'low.s3p' }).ok).toBe(false);
    // Unsupported keyword [Mixed-Mode Order]
    const mixedV2 = [
      '[Version] 2.0',
      '# GHz S RI R 50',
      '[Number of Ports] 4',
      '[Mixed-Mode Order] D1,2 D3,4 C1,2 C3,4',
      '[Network Data]',
      '[End]',
    ].join('\n');
    expect(parseMultiportTouchstoneV2(mixedV2, { filename: 'mm.s4p' }).ok).toBe(false);
    // Missing [End]
    const noEnd = '[Version] 2.0\n# GHz S RI R 50\n[Number of Ports] 3\n[Network Data]\n1.0 ' + '0 0 '.repeat(9);
    expect(parseMultiportTouchstoneV2(noEnd, { filename: 'noend.s3p' }).ok).toBe(false);
    // v2 keyword passed to v1 parser rejected
    expect(parseMultiportTouchstoneV1('[Version] 2.0\n', { filename: 'v2inv1.s3p' }).ok).toBe(false);
  });
});

describe('Dataset Validation, Robustness & Reports', () => {
  test('rejects invalid Z0, non-finite entries, malformed dims, and duplicate/unsorted frequencies', () => {
    const badZ0 = buildMultiportDataset({
      id: 'bad-z0',
      name: 'Bad Z0',
      description: 'test',
      portCount: 3,
      referenceImpedancesOhm: [50, -50, 50],
      sourceKind: 'custom-table',
      equationsNote: 'test',
      rawPoints: [{ frequencyHz: 1e9, sMatrix: refWilkinson3P().map((r) => r.map((v) => complex(v.re, v.im))) }],
    });
    expect(badZ0.diagnostics.isValid).toBe(false);

    const nanMat = refWilkinson3P().map((r) => r.map((v) => complex(v.re, v.im)));
    nanMat[1][2] = complex(NaN, 0);
    const badNan = buildMultiportDataset({
      id: 'bad-nan',
      name: 'Bad NaN',
      description: 'test',
      portCount: 3,
      referenceImpedancesOhm: [50, 50, 50],
      sourceKind: 'custom-table',
      equationsNote: 'test',
      rawPoints: [{ frequencyHz: 1e9, sMatrix: nanMat }],
    });
    expect(badNan.diagnostics.isValid).toBe(false);

    const dupFreq = buildMultiportDataset({
      id: 'dup-f',
      name: 'Dup Freq',
      description: 'test',
      portCount: 3,
      referenceImpedancesOhm: [50, 50, 50],
      sourceKind: 'custom-table',
      equationsNote: 'test',
      rawPoints: [
        { frequencyHz: 1e9, sMatrix: refWilkinson3P().map((r) => r.map((v) => complex(v.re, v.im))) },
        { frequencyHz: 1e9, sMatrix: refWilkinson3P().map((r) => r.map((v) => complex(v.re, v.im))) },
      ],
    });
    expect(dupFreq.diagnostics.isValid).toBe(false);
    expect(dupFreq.diagnostics.hasDuplicateFrequencies).toBe(true);
  });

  test('handles zero transmission, tiny values (1e-12), and large values (1e6) cleanly', () => {
    const zeroMetric = computeMultiportScalarMetric(complex(0, 0));
    expect(zeroMetric.magnitude).toBe(0);
    expect(zeroMetric.magnitudeDb).toBeNull();

    const tinyMat: ComplexMatrix = [
      [complex(1e-12, 0), complex(0, 1e-12), complex(0, 0)],
      [complex(0, 1e-12), complex(1e-12, 0), complex(0, 0)],
      [complex(0, 0), complex(0, 0), complex(1e-12, 0)],
    ];
    const tinyDiag = evaluateMultiportPointDiagnostics(tinyMat, [50, 50, 50]);
    expect(tinyDiag.passivity.status).toBe('pass');
    expect(Number.isFinite(tinyDiag.maxSingularValue!)).toBe(true);

    const hugeMat: ComplexMatrix = [
      [complex(1e6, 0), complex(0, 0)],
      [complex(0, 0), complex(2e6, 0)],
    ];
    const hugeDiag = evaluateMultiportPointDiagnostics(hugeMat, [50, 50]);
    expect(hugeDiag.passivity.status).toBe('fail');
    expect(Math.abs((hugeDiag.maxSingularValue ?? 0) - 2e6) / 2e6).toBeLessThan(1e-9);
  });

  test('generates valid CSV and safe printable HTML reports with all metadata and unavailable markers', () => {
    const presets = createMultiportPresets();
    expect(presets.length).toBe(4);
    for (const p of presets) {
      expect(p.diagnostics.isValid).toBe(true);
    }
    const wilk = presets[0];
    const inter = interconnectMultiportNetworks({
      networks: [wilk],
      config: {
        id: 'rep-conn',
        name: 'Wilk Report Test',
        internalConnections: [],
        terminations: [{ port: { networkId: wilk.id, portNumber: 3 }, gammaLoad: complex(0) }],
        externalPorts: [
          { externalPortNumber: 1, label: 'Sum', source: { networkId: wilk.id, portNumber: 1 } },
          { externalPortNumber: 2, label: 'OutA', source: { networkId: wilk.id, portNumber: 2 } },
        ],
      },
    });
    const report = buildMultiportReportData({
      dataset: wilk,
      selectedFrequencyIndex: 2,
      interconnection: inter,
    });
    const csv = formatMultiportReportCsv(report);
    expect(csv).toContain('PortCount,3');
    expect(csv).toContain('UNAVAILABLE'); // zero diagonal entries have null dB
    expect(csv).toContain('ExternalPortMap');

    const html = formatMultiportReportHtml(report);
    expect(html).toContain('Ideal 3-Port Wilkinson Divider');
    expect(html).toContain('50 Ω');
    expect(html).toContain('Wilk Report Test');
    expect(html).toContain('Passivity:');
    expect(html).not.toContain('<script>');
  });
});
