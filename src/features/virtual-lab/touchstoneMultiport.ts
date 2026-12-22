import type { ComplexNumber } from '../../types/virtualLabComplexImpedance';
import type {
  TouchstoneDataFormat,
  TouchstoneDiagnostic,
  TouchstoneFrequencyUnit,
} from '../../types/virtualLabSParameters';
import type {
  MultiportNetworkDataset,
  MultiportTouchstoneExportResult,
  MultiportTouchstoneParseResult,
} from '../../types/virtualLabMultiport';
import { complex } from './complexImpedance';
import {
  buildMultiportDataset,
  twoPortDatasetToMultiport,
  multiportToTwoPortDataset,
} from './multiportSParameters';
import {
  convertComplexToTouchstonePair,
  convertTouchstonePairToComplex,
  exportTouchstoneS2P,
  parseTouchstoneS2P,
} from './touchstone';
import {
  exportTouchstoneV2,
  isTouchstoneV2Content,
  parseTouchstoneV2,
} from './touchstoneV2';

/**
 * Multiport Touchstone v1 (.s2p, .s3p, .s4p) and v2.0 (.s2p, .s3p, .s4p, .ts)
 * parser & exporter.
 *
 * Matrix ordering (IEEE Touchstone standard):
 * - v1 2-port (.s2p): delegates directly to existing `parseTouchstoneS2P`
 *   (preserves exact legacy ordering: `freq S11 S21 S12 S22`).
 * - v1 3-port (.s3p) & 4-port (.s4p): row-major order:
 *     freq  S11 S12 S13 [S14]
 *           S21 S22 S23 [S24]
 *           S31 S32 S33 [S34]
 *          [S41 S42 S43  S44]
 *   (Note: Sij and Sji are always stored and parsed independently — never assumed equal.)
 * - v2.0 3-port & 4-port: supports `[Version] 2.0`, `[Number of Ports]`,
 *   `[Number of Frequencies]`, `[Reference]`, `[Matrix Format] Full`,
 *   `[Begin Information] ... [End Information]`, `[Network Data]`, and `[End]`.
 *   Unsupported matrix formats (`Lower`/`Upper` for N>=3) and unsupported keywords
 *   (e.g. `[Mixed-Mode Order]`, `[Noise Data]` for N>=3) are explicitly rejected.
 */

const FREQ_UNIT_MAP: Record<string, { unit: TouchstoneFrequencyUnit; scale: number }> = {
  HZ: { unit: 'Hz', scale: 1 },
  KHZ: { unit: 'kHz', scale: 1e3 },
  MHZ: { unit: 'MHz', scale: 1e6 },
  GHZ: { unit: 'GHz', scale: 1e9 },
};

const FREQ_SCALE_BY_UNIT: Record<TouchstoneFrequencyUnit, number> = {
  Hz: 1,
  kHz: 1e3,
  MHz: 1e6,
  GHz: 1e9,
};

const VALID_FORMATS = new Set<TouchstoneDataFormat>(['RI', 'MA', 'DB']);
const SUPPORTED_PORTS = new Set([2, 3, 4]);
const V2_KEYWORD_RE =
  /^\[(version|number of ports|two-port data order|reference|network data|matrix format|number of frequencies|number of noise frequencies|mixed-mode order|begin information|end information|end|noise data|source)\]/i;

function fmtNum(v: number): string {
  if (Math.abs(v) < 1e-15) return '0';
  return Number(v.toPrecision(9)).toString();
}

export function inferPortCountFromFilename(filename: string): number | null {
  const m = /\.s([1-9]\d*)p$/i.exec(filename.trim());
  return m ? Number(m[1]) : null;
}

function stripExt(filename: string): string {
  return filename.trim().replace(/\.(s\d+p|ts)$/i, '').trim() || 'Imported Multiport Network';
}

function parseOptionTokens(
  rawAfterHash: string,
  lineNumber: number
):
  | {
      ok: true;
      freqUnit: TouchstoneFrequencyUnit;
      freqScaleHz: number;
      format: TouchstoneDataFormat;
      refImpedanceOhm: number;
    }
  | { ok: false; diagnostics: TouchstoneDiagnostic[] } {
  const tokens = rawAfterHash
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const diags: TouchstoneDiagnostic[] = [];
  let freqUnit: TouchstoneFrequencyUnit = 'GHz';
  let freqScaleHz = 1e9;
  let sawFreq = false;
  let parameter: string | null = null;
  let format: TouchstoneDataFormat = 'MA';
  let sawFormat = false;
  let refOhm = 50;
  let sawR = false;

  for (let i = 0; i < tokens.length; i += 1) {
    const t = tokens[i];
    const up = t.toUpperCase();
    if (up in FREQ_UNIT_MAP && !sawFreq) {
      freqUnit = FREQ_UNIT_MAP[up].unit;
      freqScaleHz = FREQ_UNIT_MAP[up].scale;
      sawFreq = true;
    } else if (['S', 'Y', 'Z', 'G', 'H'].includes(up) && parameter === null) {
      parameter = up;
      if (up !== 'S') {
        diags.push({
          severity: 'error',
          line: lineNumber,
          field: 'Parameter',
          message: `Unsupported network parameter "${up}". Only S-parameters ("S") are supported.`,
        });
      }
    } else if (VALID_FORMATS.has(up as TouchstoneDataFormat) && !sawFormat) {
      format = up as TouchstoneDataFormat;
      sawFormat = true;
    } else if (up === 'R' && !sawR) {
      sawR = true;
      const next = tokens[i + 1];
      const val = next !== undefined ? Number(next) : NaN;
      if (!Number.isFinite(val) || val <= 0) {
        diags.push({
          severity: 'error',
          line: lineNumber,
          field: 'R',
          message: `Invalid reference impedance "${next ?? ''}" after R keyword; must be finite and > 0 Ω.`,
        });
      } else {
        refOhm = val;
        i += 1;
      }
    } else {
      diags.push({
        severity: 'error',
        line: lineNumber,
        field: 'Option line',
        message: `Unrecognized or duplicate option token "${t}".`,
      });
    }
  }

  if (diags.some((d) => d.severity === 'error')) {
    return { ok: false, diagnostics: diags };
  }
  return { ok: true, freqUnit, freqScaleHz, format, refImpedanceOhm: refOhm };
}

function reconstructMatrixPoints(params: {
  rawTokens: ReadonlyArray<{ token: string; line: number }>;
  portCount: number;
  freqScaleHz: number;
  format: TouchstoneDataFormat;
  declaredFreqCount?: number | null;
  diagnostics: TouchstoneDiagnostic[];
}): Array<{ frequencyHz: number; sMatrix: ComplexNumber[][] }> {
  const { rawTokens, portCount, freqScaleHz, format, declaredFreqCount, diagnostics } = params;
  const tokensPerRecord = 1 + 2 * portCount * portCount;
  const points: Array<{ frequencyHz: number; sMatrix: ComplexNumber[][] }> = [];

  if (rawTokens.length === 0) {
    diagnostics.push({
      severity: 'error',
      field: 'Network data',
      message: 'No S-parameter frequency records found.',
    });
    return points;
  }

  if (rawTokens.length % tokensPerRecord !== 0) {
    const lastLine = rawTokens[rawTokens.length - 1].line;
    diagnostics.push({
      severity: 'error',
      line: lastLine,
      field: 'Record length',
      message: `Expected multiples of ${tokensPerRecord} tokens per ${portCount}-port record (1 freq + ${portCount * portCount} complex pairs), found ${rawTokens.length} total tokens.`,
    });
    return points;
  }

  const recordCount = rawTokens.length / tokensPerRecord;
  if (declaredFreqCount !== undefined && declaredFreqCount !== null && recordCount !== declaredFreqCount) {
    diagnostics.push({
      severity: 'error',
      field: '[Number of Frequencies]',
      message: `Declared [Number of Frequencies] = ${declaredFreqCount}, but parsed ${recordCount} frequency record(s).`,
    });
    return points;
  }

  for (let rec = 0; rec < recordCount; rec += 1) {
    const base = rec * tokensPerRecord;
    const fTok = rawTokens[base];
    const fVal = Number(fTok.token);
    if (!Number.isFinite(fVal) || fVal <= 0) {
      diagnostics.push({
        severity: 'error',
        line: fTok.line,
        field: 'Frequency',
        message: `Invalid frequency "${fTok.token}" (must be finite and > 0).`,
      });
      return [];
    }
    const freqHz = fVal * freqScaleHz;

    // Row-major reconstruction: S11..S1N, S21..S2N, ..., SN1..SNN
    const sMatrix: ComplexNumber[][] = [];
    for (let r = 0; r < portCount; r += 1) {
      const row: ComplexNumber[] = [];
      for (let c = 0; c < portCount; c += 1) {
        const idx = base + 1 + 2 * (r * portCount + c);
        const t1 = rawTokens[idx];
        const t2 = rawTokens[idx + 1];
        const v1 = Number(t1.token);
        const v2 = Number(t2.token);
        const conv = convertTouchstonePairToComplex(v1, v2, format);
        if (!conv.ok) {
          diagnostics.push({
            severity: 'error',
            line: t1.line,
            field: `S${r + 1}${c + 1}`,
            message: `${conv.error} (tokens "${t1.token}", "${t2.token}").`,
          });
          return [];
        }
        row.push(conv.value);
      }
      sMatrix.push(row);
    }
    points.push({ frequencyHz: freqHz, sMatrix });
  }

  return points;
}

// ── Touchstone v1 Multiport Parser (.s2p / .s3p / .s4p) ─────────────

export function parseMultiportTouchstoneV1(
  content: string,
  options: {
    filename: string;
    displayName?: string;
    portCountOverride?: number;
    validateExtension?: boolean;
  }
): MultiportTouchstoneParseResult {
  const diagnostics: TouchstoneDiagnostic[] = [];
  const comments: string[] = [];
  const inferredPorts = options.portCountOverride ?? inferPortCountFromFilename(options.filename);

  const fail = (extra?: TouchstoneDiagnostic[]): MultiportTouchstoneParseResult => ({
    ok: false,
    version: '1.0',
    filename: options.filename,
    portCount: inferredPorts,
    frequencyUnit: null,
    parameter: null,
    format: null,
    referenceImpedancesOhm: [],
    matrixFormat: null,
    declaredFrequencyCount: null,
    informationLines: [],
    comments,
    matrixOrderNote: '',
    dataset: null,
    diagnostics: extra ? [...diagnostics, ...extra] : diagnostics,
  });

  if (inferredPorts === null || !SUPPORTED_PORTS.has(inferredPorts)) {
    return fail([
      {
        severity: 'error',
        field: 'File extension / port count',
        message: `Unsupported Touchstone v1 port count (${inferredPorts ?? 'unknown'}) for "${options.filename}". Supported extensions: .s2p, .s3p, .s4p.`,
      },
    ]);
  }

  // Delegate 2-port strictly to existing proven parser
  if (inferredPorts === 2) {
    const res = parseTouchstoneS2P(content, {
      filename: options.filename,
      displayName: options.displayName,
      validateExtension: options.validateExtension,
    });
    return {
      ok: res.ok,
      version: '1.0',
      filename: res.filename,
      portCount: 2,
      frequencyUnit: res.option?.frequencyUnit ?? null,
      parameter: res.option?.parameter ?? null,
      format: res.option?.format ?? null,
      referenceImpedancesOhm: res.option ? [res.option.referenceImpedanceOhm, res.option.referenceImpedanceOhm] : [],
      matrixFormat: 'Full',
      declaredFrequencyCount: res.points.length || null,
      informationLines: [],
      comments: res.comments,
      matrixOrderNote: 'Touchstone v1 2-port order: freq S11 S21 S12 S22.',
      dataset: res.dataset ? twoPortDatasetToMultiport(res.dataset) : null,
      diagnostics: res.diagnostics,
    };
  }

  if (typeof content !== 'string' || content.trim().length === 0) {
    return fail([{ severity: 'error', field: 'File content', message: 'Touchstone file is empty.' }]);
  }

  const lines = content.split(/\r?\n/);
  let option: {
    freqUnit: TouchstoneFrequencyUnit;
    freqScaleHz: number;
    format: TouchstoneDataFormat;
    refImpedanceOhm: number;
  } | null = null;
  const rawTokens: Array<{ token: string; line: number }> = [];

  for (let i = 0; i < lines.length; i += 1) {
    const lineNum = i + 1;
    const raw = lines[i];
    const bang = raw.indexOf('!');
    if (bang >= 0) comments.push(raw.slice(bang + 1).trim());
    const code = (bang >= 0 ? raw.slice(0, bang) : raw).trim();
    if (!code) continue;

    if (V2_KEYWORD_RE.test(code)) {
      return fail([
        {
          severity: 'error',
          line: lineNum,
          field: 'Version',
          message: `Touchstone v2 keyword "${code.split(/\s+/)[0]}" detected in v1 parser. Use Touchstone v2 parser or remove v2 directives.`,
        },
      ]);
    }

    if (code.startsWith('#')) {
      if (option) {
        diagnostics.push({
          severity: 'error',
          line: lineNum,
          field: 'Option line',
          message: 'Duplicate "#" option line found.',
        });
        return fail();
      }
      const optRes = parseOptionTokens(code.slice(1), lineNum);
      if (!optRes.ok) return fail(optRes.diagnostics);
      option = optRes;
      continue;
    }

    if (!option) {
      return fail([
        {
          severity: 'error',
          line: lineNum,
          field: 'Option line',
          message: 'Data encountered before "#" option line.',
        },
      ]);
    }

    for (const tok of code.split(/\s+/).filter(Boolean)) {
      rawTokens.push({ token: tok, line: lineNum });
    }
  }

  if (!option) {
    return fail([{ severity: 'error', field: 'Option line', message: 'Missing "#" option line.' }]);
  }

  const points = reconstructMatrixPoints({
    rawTokens,
    portCount: inferredPorts,
    freqScaleHz: option.freqScaleHz,
    format: option.format,
    diagnostics,
  });
  if (diagnostics.some((d) => d.severity === 'error')) return fail();

  const refZ0s = Array.from({ length: inferredPorts }, () => option.refImpedanceOhm);
  const orderNote = `Touchstone v1 ${inferredPorts}-port row-major order: S11..S1${inferredPorts}, S21..S2${inferredPorts}, ..., S${inferredPorts}1..S${inferredPorts}${inferredPorts}.`;
  const dataset = buildMultiportDataset({
    id: `ts-v1-${stripExt(options.filename).toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    name: options.displayName ?? stripExt(options.filename),
    description: `Imported Touchstone v1 ${inferredPorts}-port S-parameter file (${options.filename}).`,
    portCount: inferredPorts,
    referenceImpedancesOhm: refZ0s,
    sourceKind: 'imported-touchstone',
    equationsNote: `${orderNote} Format=${option.format}, Unit=${option.freqUnit}.`,
    importedMetadata: {
      filename: options.filename,
      displayName: options.displayName ?? stripExt(options.filename),
      importedAtIso: new Date().toISOString(),
      originalFormat: option.format,
      originalFrequencyUnit: option.freqUnit,
      referenceImpedanceOhm: option.refImpedanceOhm,
      referenceImpedancesOhm: refZ0s,
      pointCount: points.length,
      startHz: points[0].frequencyHz,
      stopHz: points[points.length - 1].frequencyHz,
      validationWarnings: [],
      version: '1.0',
      portCount: inferredPorts,
      matrixFormat: 'Full',
      matrixOrderNote: orderNote,
    },
    rawPoints: points,
  });

  if (!dataset.diagnostics.isValid) {
    for (const err of dataset.diagnostics.errors) {
      diagnostics.push({ severity: 'error', field: 'Dataset validation', message: err });
    }
    return fail();
  }

  return {
    ok: true,
    version: '1.0',
    filename: options.filename,
    portCount: inferredPorts,
    frequencyUnit: option.freqUnit,
    parameter: 'S',
    format: option.format,
    referenceImpedancesOhm: refZ0s,
    matrixFormat: 'Full',
    declaredFrequencyCount: points.length,
    informationLines: [],
    comments,
    matrixOrderNote: orderNote,
    dataset,
    diagnostics,
  };
}

// ── Touchstone v2.0 Multiport Parser (2/3/4 ports) ───────────────────

export function parseMultiportTouchstoneV2(
  content: string,
  options: {
    filename: string;
    displayName?: string;
    validateExtension?: boolean;
  }
): MultiportTouchstoneParseResult {
  const diagnostics: TouchstoneDiagnostic[] = [];
  const comments: string[] = [];
  const infoLines: string[] = [];
  const lines = content.split(/\r?\n/);

  let version: string | null = null;
  let portCount: number | null = null;
  let declaredFreqCount: number | null = null;
  let matrixFormat: 'Full' | 'Lower' | 'Upper' = 'Full';
  let refZ0s: number[] = [];
  let option: {
    freqUnit: TouchstoneFrequencyUnit;
    freqScaleHz: number;
    format: TouchstoneDataFormat;
    refImpedanceOhm: number;
  } | null = null;
  let inInfo = false;
  let inNetworkData = false;
  let sawEnd = false;
  const rawTokens: Array<{ token: string; line: number }> = [];

  const fail = (extra?: TouchstoneDiagnostic[]): MultiportTouchstoneParseResult => ({
    ok: false,
    version: version === '2.0' ? '2.0' : version === '1.0' ? '1.0' : null,
    filename: options.filename,
    portCount,
    frequencyUnit: option?.freqUnit ?? null,
    parameter: 'S',
    format: option?.format ?? null,
    referenceImpedancesOhm: refZ0s,
    matrixFormat,
    declaredFrequencyCount: declaredFreqCount,
    informationLines: infoLines,
    comments,
    matrixOrderNote: '',
    dataset: null,
    diagnostics: extra ? [...diagnostics, ...extra] : diagnostics,
  });

  // Pre-detect [Number of Ports] == 2 to delegate to existing proven Touchstone v2 parser
  const portMatch = /^\[number of ports\]\s+(\d+)/im.exec(content);
  if (portMatch && Number(portMatch[1]) === 2) {
    const res = parseTouchstoneV2(content, {
      filename: options.filename,
      displayName: options.displayName,
      validateExtension: options.validateExtension,
    });
    return {
      ok: res.ok,
      version: res.version === '2.0' ? '2.0' : res.version === '1.0' ? '1.0' : null,
      filename: res.filename,
      portCount: 2,
      frequencyUnit: res.frequencyUnit,
      parameter: res.parameter,
      format: res.format,
      referenceImpedancesOhm: res.referenceImpedanceOhm ? [res.referenceImpedanceOhm, res.referenceImpedanceOhm] : [],
      matrixFormat: res.matrixFormat,
      declaredFrequencyCount: res.declaredFrequencyCount,
      informationLines: res.informationLines,
      comments: res.comments,
      matrixOrderNote: `Touchstone v2.0 2-port order: ${res.twoPortDataOrder}.`,
      dataset: res.networkDataset ? twoPortDatasetToMultiport(res.networkDataset) : null,
      diagnostics: res.diagnostics,
    };
  }

  for (let i = 0; i < lines.length; i += 1) {
    const lineNum = i + 1;
    const raw = lines[i];
    const bang = raw.indexOf('!');
    if (bang >= 0) comments.push(raw.slice(bang + 1).trim());
    const code = (bang >= 0 ? raw.slice(0, bang) : raw).trim();
    if (!code) continue;

    if (inInfo) {
      if (/^\[end information\]$/i.test(code)) {
        inInfo = false;
      } else {
        infoLines.push(code);
      }
      continue;
    }

    if (sawEnd) {
      return fail([
        {
          severity: 'error',
          line: lineNum,
          field: '[End]',
          message: `Unexpected content after [End]: "${code}".`,
        },
      ]);
    }

    if (code.startsWith('[')) {
      const m = /^\[([^\]]+)\]\s*(.*)$/.exec(code);
      if (!m) {
        return fail([
          { severity: 'error', line: lineNum, field: 'Keyword', message: `Malformed bracketed keyword: "${code}".` },
        ]);
      }
      const kw = m[1].trim().toLowerCase();
      const arg = m[2].trim();
      inNetworkData = false;

      if (kw === 'version') {
        version = arg;
        if (arg !== '2.0') {
          return fail([
            { severity: 'error', line: lineNum, field: '[Version]', message: `Unsupported Touchstone version "${arg}". Expected "2.0".` },
          ]);
        }
      } else if (kw === 'number of ports') {
        const p = Number(arg);
        if (!Number.isInteger(p) || !SUPPORTED_PORTS.has(p)) {
          return fail([
            { severity: 'error', line: lineNum, field: '[Number of Ports]', message: `Unsupported port count "${arg}". Supported values: 2, 3, 4.` },
          ]);
        }
        portCount = p;
      } else if (kw === 'number of frequencies') {
        const n = Number(arg);
        if (!Number.isInteger(n) || n < 1) {
          return fail([
            { severity: 'error', line: lineNum, field: '[Number of Frequencies]', message: `Invalid frequency count "${arg}".` },
          ]);
        }
        declaredFreqCount = n;
      } else if (kw === 'reference') {
        const vals = arg.split(/\s+/).filter(Boolean).map(Number);
        if (vals.length === 0 || vals.some((v) => !Number.isFinite(v) || v <= 0)) {
          return fail([
            { severity: 'error', line: lineNum, field: '[Reference]', message: `Invalid [Reference] impedances "${arg}". Must be finite and > 0 Ω.` },
          ]);
        }
        refZ0s = vals;
      } else if (kw === 'matrix format') {
        const up = arg.toUpperCase();
        if (up === 'FULL') {
          matrixFormat = 'Full';
        } else if (up === 'LOWER' || up === 'UPPER') {
          return fail([
            {
              severity: 'error',
              line: lineNum,
              field: '[Matrix Format]',
              message: `Matrix format "${arg}" is not supported for 3- and 4-port Touchstone v2.0 files. Use "Full" to preserve non-reciprocal Sij/Sji.`,
            },
          ]);
        } else {
          return fail([
            { severity: 'error', line: lineNum, field: '[Matrix Format]', message: `Unsupported [Matrix Format] "${arg}".` },
          ]);
        }
      } else if (kw === 'begin information') {
        inInfo = true;
      } else if (kw === 'network data') {
        inNetworkData = true;
      } else if (kw === 'end') {
        sawEnd = true;
      } else {
        return fail([
          {
            severity: 'error',
            line: lineNum,
            field: `[${m[1]}]`,
            message: `Unsupported Touchstone v2.0 keyword "[${m[1]}]" for multiport networks.`,
          },
        ]);
      }
      continue;
    }

    if (code.startsWith('#')) {
      const optRes = parseOptionTokens(code.slice(1), lineNum);
      if (!optRes.ok) return fail(optRes.diagnostics);
      option = optRes;
      continue;
    }

    if (!inNetworkData) {
      return fail([
        {
          severity: 'error',
          line: lineNum,
          field: 'Network data',
          message: `Unexpected data outside [Network Data] block: "${code}".`,
        },
      ]);
    }

    for (const tok of code.split(/\s+/).filter(Boolean)) {
      rawTokens.push({ token: tok, line: lineNum });
    }
  }

  if (version !== '2.0') {
    return fail([{ severity: 'error', field: '[Version]', message: 'Missing required "[Version] 2.0" directive.' }]);
  }
  if (!portCount) {
    return fail([{ severity: 'error', field: '[Number of Ports]', message: 'Missing required "[Number of Ports]" directive.' }]);
  }
  if (!option) {
    return fail([{ severity: 'error', field: 'Option line', message: 'Missing required "#" option line.' }]);
  }
  if (!sawEnd) {
    return fail([{ severity: 'error', field: '[End]', message: 'Missing required "[End]" directive.' }]);
  }

  // Resolve reference impedances
  if (refZ0s.length === 0) {
    refZ0s = Array.from({ length: portCount }, () => option.refImpedanceOhm);
  } else if (refZ0s.length === 1) {
    refZ0s = Array.from({ length: portCount }, () => refZ0s[0]);
  } else if (refZ0s.length !== portCount) {
    return fail([
      {
        severity: 'error',
        field: '[Reference]',
        message: `[Reference] lists ${refZ0s.length} values, expected 1 or ${portCount} for a ${portCount}-port network.`,
      },
    ]);
  }

  const points = reconstructMatrixPoints({
    rawTokens,
    portCount,
    freqScaleHz: option.freqScaleHz,
    format: option.format,
    declaredFreqCount,
    diagnostics,
  });
  if (diagnostics.some((d) => d.severity === 'error')) return fail();

  const orderNote = `Touchstone v2.0 ${portCount}-port Full row-major order: S11..S1${portCount}, ..., S${portCount}1..S${portCount}${portCount}.`;
  const dataset = buildMultiportDataset({
    id: `ts-v2-${stripExt(options.filename).toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    name: options.displayName ?? stripExt(options.filename),
    description: `Imported Touchstone v2.0 ${portCount}-port S-parameter file (${options.filename}).`,
    portCount,
    referenceImpedancesOhm: refZ0s,
    sourceKind: 'imported-touchstone',
    equationsNote: `${orderNote} Format=${option.format}, Unit=${option.freqUnit}.`,
    importedMetadata: {
      filename: options.filename,
      displayName: options.displayName ?? stripExt(options.filename),
      importedAtIso: new Date().toISOString(),
      originalFormat: option.format,
      originalFrequencyUnit: option.freqUnit,
      referenceImpedanceOhm: refZ0s[0],
      referenceImpedancesOhm: refZ0s,
      pointCount: points.length,
      startHz: points[0].frequencyHz,
      stopHz: points[points.length - 1].frequencyHz,
      validationWarnings: [],
      version: '2.0',
      portCount,
      matrixFormat: 'Full',
      informationLines: infoLines,
      matrixOrderNote: orderNote,
    },
    rawPoints: points,
  });

  if (!dataset.diagnostics.isValid) {
    for (const err of dataset.diagnostics.errors) {
      diagnostics.push({ severity: 'error', field: 'Dataset validation', message: err });
    }
    return fail();
  }

  return {
    ok: true,
    version: '2.0',
    filename: options.filename,
    portCount,
    frequencyUnit: option.freqUnit,
    parameter: 'S',
    format: option.format,
    referenceImpedancesOhm: refZ0s,
    matrixFormat: 'Full',
    declaredFrequencyCount: declaredFreqCount ?? points.length,
    informationLines: infoLines,
    comments,
    matrixOrderNote: orderNote,
    dataset,
    diagnostics,
  };
}

export function parseMultiportTouchstoneAuto(
  content: string,
  options: { filename: string; displayName?: string; validateExtension?: boolean }
): MultiportTouchstoneParseResult {
  if (isTouchstoneV2Content(content)) {
    return parseMultiportTouchstoneV2(content, options);
  }
  return parseMultiportTouchstoneV1(content, options);
}

// ── Multiport Touchstone Exporters (v1 & v2.0) ───────────────────────

export function exportMultiportTouchstoneV1(
  dataset: MultiportNetworkDataset,
  options: { format: TouchstoneDataFormat; frequencyUnit: TouchstoneFrequencyUnit; comments?: readonly string[] }
): MultiportTouchstoneExportResult {
  const warnings: string[] = [];
  const slug =
    dataset.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'multiport';
  const filename = `${slug}.s${dataset.portCount}p`;

  if (!SUPPORTED_PORTS.has(dataset.portCount)) {
    return {
      ok: false,
      error: `Touchstone v1 export supports 2, 3, or 4 ports (received ${dataset.portCount}).`,
      filename,
      content: '',
      warnings,
    };
  }
  if (!dataset.diagnostics.isValid || dataset.points.length === 0) {
    return { ok: false, error: 'Cannot export an invalid or empty multiport dataset.', filename, content: '', warnings };
  }
  if (dataset.portCount === 2) {
    const adapted = multiportToTwoPortDataset(dataset);
    if (!adapted.ok) return { ok: false, error: adapted.error, filename, content: '', warnings };
    return exportTouchstoneS2P(adapted.dataset, options);
  }
  if (!dataset.diagnostics.hasEqualReferenceImpedances) {
    return {
      ok: false,
      error: 'Touchstone v1 requires a single shared reference impedance R across all ports. Use Touchstone v2.0 export for heterogeneous port Z0.',
      filename,
      content: '',
      warnings,
    };
  }

  const scale = FREQ_SCALE_BY_UNIT[options.frequencyUnit];
  const lines: string[] = [];
  lines.push(`! MogedLab Touchstone v1 ${dataset.portCount}-port export: ${dataset.name}`);
  for (const c of options.comments ?? []) lines.push(`! ${c}`);
  lines.push(`# ${options.frequencyUnit} S ${options.format} R ${fmtNum(dataset.referenceImpedancesOhm[0])}`);

  for (const pt of dataset.points) {
    const fOut = fmtNum(pt.frequencyHz / scale);
    for (let r = 0; r < dataset.portCount; r += 1) {
      const pairs: string[] = [];
      for (let c = 0; c < dataset.portCount; c += 1) {
        const pair = convertComplexToTouchstonePair(pt.sMatrix[r][c], options.format);
        if (pair.clampedZeroDb) {
          warnings.push(`Clamped zero magnitude to -300 dB at ${pt.frequencyHz} Hz S${r + 1}${c + 1}.`);
        }
        pairs.push(`${fmtNum(pair.val1)} ${fmtNum(pair.val2)}`);
      }
      lines.push(r === 0 ? `${fOut} ${pairs.join(' ')}` : `    ${pairs.join(' ')}`);
    }
  }

  return { ok: true, filename, content: lines.join('\n') + '\n', warnings: [...new Set(warnings)] };
}

export function exportMultiportTouchstoneV2(
  dataset: MultiportNetworkDataset,
  options: {
    format: TouchstoneDataFormat;
    frequencyUnit: TouchstoneFrequencyUnit;
    comments?: readonly string[];
    informationLines?: readonly string[];
  }
): MultiportTouchstoneExportResult {
  const warnings: string[] = [];
  const slug =
    dataset.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'multiport';
  const filename = `${slug}.s${dataset.portCount}p`;

  if (!SUPPORTED_PORTS.has(dataset.portCount)) {
    return {
      ok: false,
      error: `Touchstone v2.0 export supports 2, 3, or 4 ports (received ${dataset.portCount}).`,
      filename,
      content: '',
      warnings,
    };
  }
  if (!dataset.diagnostics.isValid || dataset.points.length === 0) {
    return { ok: false, error: 'Cannot export an invalid or empty multiport dataset.', filename, content: '', warnings };
  }
  if (dataset.portCount === 2 && dataset.diagnostics.hasEqualReferenceImpedances) {
    const adapted = multiportToTwoPortDataset(dataset);
    if (adapted.ok) {
      const res = exportTouchstoneV2(adapted.dataset, options);
      return { ok: res.ok, error: res.error, filename: res.filename, content: res.content, warnings: res.warnings };
    }
  }

  const scale = FREQ_SCALE_BY_UNIT[options.frequencyUnit];
  const lines: string[] = [];
  lines.push('[Version] 2.0');
  lines.push(`! MogedLab Touchstone v2.0 ${dataset.portCount}-port export: ${dataset.name}`);
  for (const c of options.comments ?? []) lines.push(`! ${c}`);
  lines.push(`# ${options.frequencyUnit} S ${options.format} R ${fmtNum(dataset.referenceImpedancesOhm[0])}`);
  lines.push(`[Number of Ports] ${dataset.portCount}`);
  lines.push(`[Number of Frequencies] ${dataset.points.length}`);
  lines.push(`[Reference] ${dataset.referenceImpedancesOhm.map(fmtNum).join(' ')}`);
  lines.push('[Matrix Format] Full');
  if (options.informationLines && options.informationLines.length > 0) {
    lines.push('[Begin Information]');
    for (const info of options.informationLines) lines.push(info);
    lines.push('[End Information]');
  }
  lines.push('[Network Data]');

  for (const pt of dataset.points) {
    const fOut = fmtNum(pt.frequencyHz / scale);
    for (let r = 0; r < dataset.portCount; r += 1) {
      const pairs: string[] = [];
      for (let c = 0; c < dataset.portCount; c += 1) {
        const pair = convertComplexToTouchstonePair(pt.sMatrix[r][c], options.format);
        if (pair.clampedZeroDb) {
          warnings.push(`Clamped zero magnitude to -300 dB at ${pt.frequencyHz} Hz S${r + 1}${c + 1}.`);
        }
        pairs.push(`${fmtNum(pair.val1)} ${fmtNum(pair.val2)}`);
      }
      lines.push(r === 0 ? `${fOut} ${pairs.join(' ')}` : `    ${pairs.join(' ')}`);
    }
  }
  lines.push('[End]');

  return { ok: true, filename, content: lines.join('\n') + '\n', warnings: [...new Set(warnings)] };
}
