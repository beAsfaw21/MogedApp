import type { ComplexNumber } from '../../types/virtualLabComplexImpedance';
import type {
  InterconnectionDiagnostic,
  InterconnectionPortRef,
  MultiportInterconnectionConfig,
  MultiportInterconnectionResult,
  MultiportNetworkDataset,
} from '../../types/virtualLabMultiport';
import {
  complex,
  complexAdd,
  complexMul,
  complexSub,
  isComplexFinite,
} from './complexImpedance';
import {
  buildMultiportDataset,
  createIdentityMatrix,
  createZeroMatrix,
  MULTIPORT_ILL_CONDITION_THRESHOLD,
  MULTIPORT_SINGULARITY_TOL,
  MULTIPORT_Z0_REL_TOL,
  multiplyComplexMatrices,
  solveComplexLinearSystem,
} from './multiportSParameters';

/**
 * Pure TypeScript generalized N-port scattering-wave interconnection engine.
 *
 * Exact formulation (never multiplies S-matrices independently):
 * Partition all participating network ports into External (E, in explicit user
 * order) and Internal (I, connected pairs + terminated ports):
 *
 *   [ b_E ]   [ S_EE  S_EI ] [ a_E ]
 *   [ b_I ] = [ S_IE  S_II ] [ a_I ],   a_I = Γ_conn · b_I
 *
 * Solving (I − S_II · Γ_conn) · b_I = S_IE · a_E yields:
 *
 *   S_ext = S_EE + S_EI · Γ_conn · (I − S_II · Γ_conn)^{-1} · S_IE
 *
 * where Γ_conn encodes:
 *   - Connected pair (u, v): Γ_conn[u, v] = 1, Γ_conn[v, u] = 1
 *   - Terminated port t with reflection Γ_L: Γ_conn[t, t] = Γ_L
 *
 * This form avoids division by Γ_L = 0 for matched terminations and preserves
 * exact reflected/transmitted waves across arbitrary multi-network topologies.
 */

export const INTERCONNECTION_FREQ_REL_TOL = 1e-6;

export const INTERCONNECTION_ASSUMPTIONS: readonly string[] = [
  'Ideal zero-length, lossless, reflectionless port-to-port interconnections between equal real positive reference impedances.',
  'Exact generalized scattering-wave solution: S_ext = S_EE + S_EI · Γ_conn · (I − S_II · Γ_conn)⁻¹ · S_IE.',
  'Participating networks must share identical strictly increasing frequency grids (relative tolerance 1e−6); no silent interpolation is performed.',
  'Unconnected ports that are neither mapped to an external port nor explicitly terminated default to matched terminations (Γ_L = 0 at port Z0) with an explicit warning.',
];

function portKey(ref: InterconnectionPortRef): string {
  return `${ref.networkId}::${ref.portNumber}`;
}

function freqsMatch(a: number, b: number): boolean {
  return (
    Math.abs(a - b) <=
    Math.max(1e-3, Math.max(Math.abs(a), Math.abs(b)) * INTERCONNECTION_FREQ_REL_TOL)
  );
}

/**
 * Connects selected ports of one or more compatible multiport networks and
 * returns the exact equivalent MultiportNetworkDataset with explicit port mapping.
 */
export function interconnectMultiportNetworks(params: {
  networks: readonly MultiportNetworkDataset[];
  config: MultiportInterconnectionConfig;
}): MultiportInterconnectionResult {
  const { networks, config } = params;
  const diagnostics: InterconnectionDiagnostic[] = [];
  const z0RelTol = config.impedanceMatchRelTol ?? MULTIPORT_Z0_REL_TOL;
  const singularityTol = config.singularityTolerance ?? MULTIPORT_SINGULARITY_TOL;
  const illCondWarn = config.illConditionWarningThreshold ?? MULTIPORT_ILL_CONDITION_THRESHOLD;

  const fail = (
    singularFreqs: number[] = [],
    illCondFreqs: number[] = [],
    maxCond: number | null = null
  ): MultiportInterconnectionResult => ({
    ok: false,
    config,
    equivalentNetwork: null,
    externalPortMap: config.externalPorts,
    internalConnectionCount: config.internalConnections.length,
    terminatedPortCount: config.terminations?.length ?? 0,
    singularFrequenciesHz: singularFreqs,
    illConditionedFrequenciesHz: illCondFreqs,
    maxConditionEstimate: maxCond,
    diagnostics,
    assumptions: INTERCONNECTION_ASSUMPTIONS,
  });

  if (networks.length === 0) {
    diagnostics.push({
      severity: 'error',
      code: 'NO_NETWORKS',
      message: 'Provide at least one multiport network dataset to interconnect.',
    });
    return fail();
  }

  // Index networks by ID and verify uniqueness + validity
  const netMap = new Map<string, MultiportNetworkDataset>();
  const netOffset = new Map<string, number>();
  let totalPorts = 0;

  for (const net of networks) {
    if (netMap.has(net.id)) {
      diagnostics.push({
        severity: 'error',
        code: 'DUPLICATE_NETWORK_ID',
        message: `Duplicate network ID "${net.id}" supplied to interconnection solver.`,
      });
      return fail();
    }
    if (!net.diagnostics.isValid || net.points.length === 0) {
      diagnostics.push({
        severity: 'error',
        code: 'INVALID_INPUT_NETWORK',
        message: `Network "${net.name}" (${net.id}) is invalid or contains no frequency points.`,
      });
      return fail();
    }
    netMap.set(net.id, net);
    netOffset.set(net.id, totalPorts);
    totalPorts += net.portCount;
  }

  // Validate exact frequency grid compatibility across all networks
  const refNet = networks[0];
  const refFreqs = refNet.points.map((p) => p.frequencyHz);
  for (let nIdx = 1; nIdx < networks.length; nIdx += 1) {
    const net = networks[nIdx];
    if (net.points.length !== refFreqs.length) {
      diagnostics.push({
        severity: 'error',
        code: 'FREQUENCY_GRID_MISMATCH',
        message: `Frequency grid length mismatch: "${refNet.name}" has ${refFreqs.length} points, "${net.name}" has ${net.points.length} points. Silent interpolation is disabled.`,
      });
      return fail();
    }
    for (let fIdx = 0; fIdx < refFreqs.length; fIdx += 1) {
      if (!freqsMatch(refFreqs[fIdx], net.points[fIdx].frequencyHz)) {
        diagnostics.push({
          severity: 'error',
          code: 'FREQUENCY_GRID_MISMATCH',
          frequencyHz: net.points[fIdx].frequencyHz,
          message: `Frequency mismatch at point ${fIdx + 1}: "${refNet.name}" = ${refFreqs[fIdx]} Hz vs "${net.name}" = ${net.points[fIdx].frequencyHz} Hz.`,
        });
        return fail();
      }
    }
  }

  const resolveGlobalPort = (ref: InterconnectionPortRef, context: string): number | null => {
    const net = netMap.get(ref.networkId);
    if (!net) {
      diagnostics.push({
        severity: 'error',
        code: 'UNKNOWN_NETWORK',
        message: `${context}: references unknown network ID "${ref.networkId}".`,
      });
      return null;
    }
    if (!Number.isInteger(ref.portNumber) || ref.portNumber < 1 || ref.portNumber > net.portCount) {
      diagnostics.push({
        severity: 'error',
        code: 'PORT_OUT_OF_RANGE',
        message: `${context}: port ${ref.portNumber} out of range for "${net.name}" (${net.portCount} ports).`,
      });
      return null;
    }
    return (netOffset.get(ref.networkId) ?? 0) + (ref.portNumber - 1);
  };

  const getPortZ0 = (ref: InterconnectionPortRef): number => {
    const net = netMap.get(ref.networkId)!;
    return net.referenceImpedancesOhm[ref.portNumber - 1];
  };

  const assignedRole = new Map<string, string>();
  const claimPort = (ref: InterconnectionPortRef, role: string): boolean => {
    const key = portKey(ref);
    const existing = assignedRole.get(key);
    if (existing) {
      diagnostics.push({
        severity: 'error',
        code: 'DUPLICATE_PORT_ASSIGNMENT',
        message: `Port ${ref.networkId}:P${ref.portNumber} is assigned more than once (${existing} and ${role}).`,
      });
      return false;
    }
    assignedRole.set(key, role);
    return true;
  };

  // Validate external port mapping
  if (config.externalPorts.length === 0) {
    diagnostics.push({
      severity: 'error',
      code: 'NO_EXTERNAL_PORTS',
      message: 'Interconnection must expose at least 1 external port.',
    });
    return fail();
  }

  const extGlobalIndices: number[] = [];
  const extZ0s: number[] = [];
  const extLabels: string[] = [];
  const sortedExternal = [...config.externalPorts].sort(
    (a, b) => a.externalPortNumber - b.externalPortNumber
  );

  for (let i = 0; i < sortedExternal.length; i += 1) {
    const ext = sortedExternal[i];
    if (ext.externalPortNumber !== i + 1) {
      diagnostics.push({
        severity: 'error',
        code: 'INVALID_EXTERNAL_ORDER',
        message: `External port numbers must be contiguous 1..${sortedExternal.length} (found ${ext.externalPortNumber}).`,
      });
      return fail();
    }
    const gIdx = resolveGlobalPort(ext.source, `External port ${ext.externalPortNumber}`);
    if (gIdx === null) return fail();
    if (!claimPort(ext.source, `external port ${ext.externalPortNumber}`)) return fail();
    extGlobalIndices.push(gIdx);
    extZ0s.push(getPortZ0(ext.source));
    extLabels.push(ext.label);
  }

  // Validate internal port-to-port connections + Z0 compatibility
  const internalPairs: Array<{ idxA: number; idxB: number; z0A: number; z0B: number }> = [];
  for (const conn of config.internalConnections) {
    const idxA = resolveGlobalPort(conn.from, `Connection ${conn.id} (from)`);
    const idxB = resolveGlobalPort(conn.to, `Connection ${conn.id} (to)`);
    if (idxA === null || idxB === null) return fail();
    if (idxA === idxB) {
      diagnostics.push({
        severity: 'error',
        code: 'SELF_CONNECTION',
        message: `Connection "${conn.id}" cannot connect a port to itself (${conn.from.networkId}:P${conn.from.portNumber}).`,
      });
      return fail();
    }
    if (!claimPort(conn.from, `internal connection "${conn.id}"`)) return fail();
    if (!claimPort(conn.to, `internal connection "${conn.id}"`)) return fail();

    const z0A = getPortZ0(conn.from);
    const z0B = getPortZ0(conn.to);
    const scale = Math.max(z0A, z0B, 1e-12);
    if (Math.abs(z0A - z0B) > z0RelTol * scale) {
      diagnostics.push({
        severity: 'error',
        code: 'IMPEDANCE_MISMATCH',
        message: `Reference impedance mismatch on connection "${conn.id}": ${conn.from.networkId}:P${conn.from.portNumber} (${z0A} Ω) vs ${conn.to.networkId}:P${conn.to.portNumber} (${z0B} Ω). Direct wave connection requires matching Z0.`,
      });
      return fail();
    }
    internalPairs.push({ idxA, idxB, z0A, z0B });
  }

  // Validate explicit terminations
  const termEntries: Array<{ idx: number; gamma: ComplexNumber }> = [];
  for (const term of config.terminations ?? []) {
    const idx = resolveGlobalPort(term.port, `Termination (${term.label ?? 'load'})`);
    if (idx === null) return fail();
    if (!isComplexFinite(term.gammaLoad)) {
      diagnostics.push({
        severity: 'error',
        code: 'INVALID_TERMINATION',
        message: `Non-finite termination Γ_L at ${term.port.networkId}:P${term.port.portNumber}.`,
      });
      return fail();
    }
    if (!claimPort(term.port, 'termination')) return fail();
    termEntries.push({ idx, gamma: term.gammaLoad });
  }

  // Any remaining unassigned port defaults to matched termination (Γ_L = 0) with explicit warning
  const extSet = new Set(extGlobalIndices);
  const internalGlobalSet = new Set<number>();
  for (const p of internalPairs) {
    internalGlobalSet.add(p.idxA);
    internalGlobalSet.add(p.idxB);
  }
  for (const t of termEntries) internalGlobalSet.add(t.idx);

  let implicitMatchedCount = 0;
  for (const net of networks) {
    for (let p = 1; p <= net.portCount; p += 1) {
      const ref: InterconnectionPortRef = { networkId: net.id, portNumber: p };
      const gIdx = (netOffset.get(net.id) ?? 0) + (p - 1);
      if (!extSet.has(gIdx) && !internalGlobalSet.has(gIdx)) {
        implicitMatchedCount += 1;
        internalGlobalSet.add(gIdx);
        termEntries.push({ idx: gIdx, gamma: complex(0, 0) });
      }
    }
  }
  if (implicitMatchedCount > 0) {
    diagnostics.push({
      severity: 'warning',
      code: 'IMPLICIT_MATCHED_TERMINATIONS',
      message: `${implicitMatchedCount} unassigned port(s) defaulted to ideal matched terminations (Γ_L = 0 at port Z0).`,
    });
  }

  // Build Internal index lookup table and constant Γ_conn matrix
  const intGlobalIndices = [...internalGlobalSet].sort((a, b) => a - b);
  const intLocalMap = new Map<number, number>();
  intGlobalIndices.forEach((gIdx, localIdx) => intLocalMap.set(gIdx, localIdx));

  const nExt = extGlobalIndices.length;
  const nInt = intGlobalIndices.length;
  const gammaConn = createZeroMatrix(nInt, nInt);

  for (const pair of internalPairs) {
    const u = intLocalMap.get(pair.idxA)!;
    const v = intLocalMap.get(pair.idxB)!;
    gammaConn[u][v] = complex(1, 0);
    gammaConn[v][u] = complex(1, 0);
  }
  for (const term of termEntries) {
    const t = intLocalMap.get(term.idx)!;
    gammaConn[t][t] = complex(term.gamma.re, term.gamma.im);
  }

  // Solve across every frequency point
  const outPoints: Array<{ frequencyHz: number; sMatrix: ComplexNumber[][] }> = [];
  const singularFreqs: number[] = [];
  const illCondFreqs: number[] = [];
  let maxCond: number | null = null;

  for (let fIdx = 0; fIdx < refFreqs.length; fIdx += 1) {
    const freqHz = refFreqs[fIdx];

    // Assemble block-diagonal aggregate S-matrix of size totalPorts × totalPorts
    const sAll = createZeroMatrix(totalPorts, totalPorts);
    for (const net of networks) {
      const off = netOffset.get(net.id)!;
      const mat = net.points[fIdx].sMatrix;
      for (let r = 0; r < net.portCount; r += 1) {
        for (let c = 0; c < net.portCount; c += 1) {
          sAll[off + r][off + c] = mat[r][c];
        }
      }
    }

    // Extract S_EE
    const sEE = createZeroMatrix(nExt, nExt);
    for (let i = 0; i < nExt; i += 1) {
      for (let j = 0; j < nExt; j += 1) {
        sEE[i][j] = sAll[extGlobalIndices[i]][extGlobalIndices[j]];
      }
    }

    if (nInt === 0) {
      outPoints.push({ frequencyHz: freqHz, sMatrix: sEE });
      continue;
    }

    // Extract S_EI, S_IE, S_II
    const sEI = createZeroMatrix(nExt, nInt);
    const sIE = createZeroMatrix(nInt, nExt);
    const sII = createZeroMatrix(nInt, nInt);
    for (let i = 0; i < nExt; i += 1) {
      for (let j = 0; j < nInt; j += 1) {
        sEI[i][j] = sAll[extGlobalIndices[i]][intGlobalIndices[j]];
        sIE[j][i] = sAll[intGlobalIndices[j]][extGlobalIndices[i]];
      }
    }
    for (let i = 0; i < nInt; i += 1) {
      for (let j = 0; j < nInt; j += 1) {
        sII[i][j] = sAll[intGlobalIndices[i]][intGlobalIndices[j]];
      }
    }

    // A = I − S_II · Γ_conn
    const sIIg = multiplyComplexMatrices(sII, gammaConn);
    const aMat = createIdentityMatrix(nInt);
    for (let i = 0; i < nInt; i += 1) {
      for (let j = 0; j < nInt; j += 1) {
        aMat[i][j] = complexSub(aMat[i][j], sIIg[i][j]);
      }
    }

    // Solve (I − S_II · Γ_conn) · X = S_IE
    const solved = solveComplexLinearSystem(aMat, sIE, singularityTol);
    if (!solved.ok || !solved.x) {
      singularFreqs.push(freqHz);
      diagnostics.push({
        severity: 'error',
        code: 'SINGULAR_INTERCONNECTION',
        frequencyHz: freqHz,
        message: `Singular interconnection at ${freqHz} Hz: ${solved.error ?? 'system (I − S_II·Γ) is singular.'}`,
      });
      continue;
    }

    if (solved.conditionEstimate !== null) {
      maxCond = maxCond === null ? solved.conditionEstimate : Math.max(maxCond, solved.conditionEstimate);
      if (solved.conditionEstimate > illCondWarn) {
        illCondFreqs.push(freqHz);
        diagnostics.push({
          severity: 'warning',
          code: 'ILL_CONDITIONED_INTERCONNECTION',
          frequencyHz: freqHz,
          message: `Ill-conditioned interconnection at ${freqHz} Hz (cond ≈ ${solved.conditionEstimate.toExponential(2)}). Results may have reduced numerical accuracy.`,
        });
      }
    }

    // S_ext = S_EE + (S_EI · Γ_conn) · X
    const sEIg = multiplyComplexMatrices(sEI, gammaConn);
    const corr = multiplyComplexMatrices(sEIg, solved.x);
    const sExt = createZeroMatrix(nExt, nExt);
    for (let i = 0; i < nExt; i += 1) {
      for (let j = 0; j < nExt; j += 1) {
        sExt[i][j] = complexAdd(sEE[i][j], corr[i][j]);
      }
    }

    outPoints.push({ frequencyHz: freqHz, sMatrix: sExt });
  }

  if (singularFreqs.length > 0 || outPoints.length !== refFreqs.length) {
    diagnostics.push({
      severity: 'error',
      code: 'INCOMPLETE_INTERCONNECTION',
      message: `Interconnection failed at ${singularFreqs.length} of ${refFreqs.length} frequency point(s). No partial approximate matrix returned.`,
    });
    return fail(singularFreqs, illCondFreqs, maxCond);
  }

  const eqNet = buildMultiportDataset({
    id: `eq-${config.id}`,
    name: config.name,
    description:
      config.description ??
      `Equivalent ${nExt}-port network formed by interconnecting ${networks.length} network(s) across ${internalPairs.length} internal junction(s).`,
    portCount: nExt,
    referenceImpedancesOhm: extZ0s,
    portLabels: extLabels,
    sourceKind: 'interconnected',
    equationsNote:
      'Exact generalized scattering-wave interconnection: S_ext = S_EE + S_EI·Γ_conn·(I − S_II·Γ_conn)⁻¹·S_IE.',
    rawPoints: outPoints,
  });

  return {
    ok: eqNet.diagnostics.isValid,
    config,
    equivalentNetwork: eqNet,
    externalPortMap: sortedExternal,
    internalConnectionCount: internalPairs.length,
    terminatedPortCount: termEntries.length,
    singularFrequenciesHz: singularFreqs,
    illConditionedFrequenciesHz: illCondFreqs,
    maxConditionEstimate: maxCond,
    diagnostics,
    assumptions: INTERCONNECTION_ASSUMPTIONS,
  };
}
