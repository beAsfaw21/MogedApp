import type {
  TouchstoneDataFormat,
  TouchstoneDiagnostic,
  TouchstoneFrequencyUnit,
  TouchstoneImportMetadata,
  TwoPortDataset,
  TwoPortSParameters,
} from '../../types/virtualLabSParameters';
import type {
  NoiseCsvImportMetadata,
  NoiseParameterDataset,
  NoiseParameterRecord,
} from '../../types/virtualLabNoiseParameters';
import {
  complexMag,
  complexPhaseDeg,
} from './complexImpedance';
import { buildTwoPortDataset } from './sParameters';
import { buildNoiseParameterDataset, validateAndBuildNoiseRecord } from './noiseParameters';
import {
  convertComplexToTouchstonePair,
  convertTouchstonePairToComplex,
  parseTouchstoneS2P,
  type TouchstoneParseResult,
} from './touchstone';

/**
 * Touchstone v2.0 Two-Port Network & Noise Data Parser and Exporter.
 *
 * Supported Touchstone v2.0 subset (strictly validated; unsupported keywords rejected):
 * - [Version] 2.0 (required first directive)
 * - Option line: # <Hz|kHz|MHz|GHz> S <RI|MA|DB> [R <ohms>]
 * - [Number of Ports] 2 (required; only 2-port networks supported)
 * - [Two-Port Data Order] 12_21 | 21_12 (defaults to 21_12 with info note when omitted)
 * - [Number of Frequencies] <N> (required; validated against actual network record count)
 * - [Number of Noise Frequencies] <M> (required when [Noise Data] is present)
 * - [Reference] <R> [<R>] (optional; equal strictly positive real Z0 required across ports)
 * - [Matrix Format] Full | Lower | Upper (Lower/Upper enforce reciprocity with explicit warning)
 * - [Begin Information] ... [End Information] (optional provenance metadata block)
 * - [Network Data] (required; multiline records, inline '!' comments)
 * - [Noise Data] (optional, after [Network Data]; 5 values per record:
 *     freq, NFmin_dB, |Γopt|, ∠Γopt_deg, Rn/Z0)
 * - [End] (required final keyword)
 *
 * Noise resistance normalization (IEEE Touchstone v2.0):
 *   Field 5 of [Noise Data] is dimensionless normalized noise resistance Rn/Z0.
 *   MogedLab stores internal noise resistance in physical ohms (`NoiseParameterRecord.rnOhm`):
 *     - Import: rnOhm = (Rn/Z0) * Z0
 *     - Export: (Rn/Z0) = rnOhm / Z0
 *
 * Alignment discipline:
 *   Frequency alignment uses relative tolerance 1e-6 (matching noiseParameters.ts
 *   and cascadedNoiseAnalysis.ts). Missing or unaligned noise records are reported
 *   explicitly — never fabricated or silently interpolated.
 */

export const TOUCHSTONE_V2_FREQ_MATCH_REL_TOL = 1e-6;
export const TOUCHSTONE_V2_SUPPORTED_SUBSET_NOTE =
  'Supports Touchstone v2.0 two-port S-parameter files with [Version], [Number of Ports], [Two-Port Data Order], [Number of Frequencies], [Number of Noise Frequencies], [Reference], [Matrix Format] (Full/Lower/Upper), [Begin Information]/[End Information], [Network Data], [Noise Data] (dimensionless Rn/Z0 converted to/from internal physical Rn in Ω), and [End].';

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
const ZERO_DB_FLOOR = -300;
const NOISE_TOKENS_PER_RECORD = 5; // freq, NFmin_dB, |Γopt|, ∠Γopt_deg, Rn/Z0 (dimensionless)

export type TouchstoneV2MatrixFormat = 'Full' | 'Lower' | 'Upper';
export type TouchstoneV2TwoPortOrder = '12_21' | '21_12';

export interface TouchstoneV2ParseResult {
  readonly ok: boolean;
  readonly version: '2.0' | string | null;
  readonly filename: string;
  readonly portCount: number | null;
  readonly frequencyUnit: TouchstoneFrequencyUnit | null;
  readonly parameter: 'S' | string | null;
  readonly format: TouchstoneDataFormat | null;
  readonly referenceImpedanceOhm: number | null;
  readonly matrixFormat: TouchstoneV2MatrixFormat;
  readonly twoPortDataOrder: TouchstoneV2TwoPortOrder;
  readonly declaredFrequencyCount: number | null;
  readonly declaredNoiseFrequencyCount: number | null;
  readonly informationLines: readonly string[];
  readonly comments: readonly string[];
  readonly networkPoints: ReadonlyArray<{ frequencyHz: number; sParams: TwoPortSParameters }>;
  readonly noiseRecords: readonly NoiseParameterRecord[];
  readonly hasNetworkData: boolean;
  readonly hasNoiseData: boolean;
  readonly unalignedNetworkFrequenciesHz: readonly number[];
  readonly unalignedNoiseFrequenciesHz: readonly number[];
  readonly networkMetadata: TouchstoneImportMetadata | null;
  readonly noiseMetadata: NoiseCsvImportMetadata | null;
  readonly networkDataset: TwoPortDataset | null;
  readonly noiseDataset: NoiseParameterDataset | null;
  readonly diagnostics: readonly TouchstoneDiagnostic[];
}

export interface UnifiedTouchstoneImportPreview {
  readonly detectedVersion: '1.0' | '2.0';
  readonly ok: boolean;
  readonly filename: string;
  readonly v1Result?: TouchstoneParseResult;
  readonly v2Result?: TouchstoneV2ParseResult;
}

export interface TouchstoneV2ExportOptions {
  readonly format: TouchstoneDataFormat;
  readonly frequencyUnit: TouchstoneFrequencyUnit;
  readonly twoPortDataOrder?: TouchstoneV2TwoPortOrder;
  readonly noiseDataset?: NoiseParameterDataset | null;
  readonly comments?: readonly string[];
  readonly informationLines?: readonly string[];
}

export interface TouchstoneV2ExportResult {
  readonly ok: boolean;
  readonly error?: string;
  readonly filename: string;
  readonly content: string;
  readonly includesNoiseData: boolean;
  readonly networkPointCount: number;
  readonly noisePointCount: number;
  readonly warnings: readonly string[];
}

function isSupportedTouchstoneFilename(filename: string): boolean {
  return /\.(s2p|ts)$/i.test(filename.trim());
}

function stripTouchstoneExtension(filename: string): string {
  return filename.trim().replace(/\.(s2p|ts)$/i, '').trim() || 'Imported Two-Port';
}

function buildTouchstoneV2Filename(networkName: string): string {
  const slug =
    networkName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64) || 'mogedlab-network';
  return `${slug}.ts`;
}

function formatTouchstoneNumber(value: number): string {
  if (Math.abs(value) < 1e-15) return '0';
  return Number(value.toPrecision(9)).toString();
}

function freqMatches(a: number, b: number): boolean {
  return (
    Math.abs(a - b) <=
    Math.max(1e-3, Math.max(Math.abs(a), Math.abs(b)) * TOUCHSTONE_V2_FREQ_MATCH_REL_TOL)
  );
}

/** Detects whether a Touchstone text payload begins with a v2 `[Version]` keyword. */
export function isTouchstoneV2Content(content: string): boolean {
  const lines = content.split(/\r?\n/);
  for (const raw of lines) {
    const bang = raw.indexOf('!');
    const code = (bang >= 0 ? raw.slice(0, bang) : raw).trim();
    if (!code) continue;
    return /^\[version\]/i.test(code);
  }
  return false;
}

// ── Option Line Parser for Touchstone v2.0 ───────────────────────────

function parseV2OptionLine(
  rawAfterHash: string,
  lineNumber: number
): {
  ok: boolean;
  frequencyUnit: TouchstoneFrequencyUnit | null;
  frequencyScaleHz: number;
  parameter: string | null;
  format: TouchstoneDataFormat | null;
  referenceImpedanceOhm: number | null;
  diagnostics: TouchstoneDiagnostic[];
} {
  const tokens = rawAfterHash
    .trim()
    .split(/\s+/)
    .filter((t) => t.length > 0);
  const diagnostics: TouchstoneDiagnostic[] = [];

  if (tokens.length === 0) {
    diagnostics.push({
      severity: 'error',
      line: lineNumber,
      field: 'Option line',
      message: 'Option line "#" is empty.',
      suggestion: 'Use Touchstone v2 syntax: "# <Hz|kHz|MHz|GHz> S <RI|MA|DB> R <ohms>".',
    });
    return {
      ok: false,
      frequencyUnit: null,
      frequencyScaleHz: 1,
      parameter: null,
      format: null,
      referenceImpedanceOhm: null,
      diagnostics,
    };
  }

  let freqEntry: { unit: TouchstoneFrequencyUnit; scale: number } | null = null;
  let parameter: string | null = null;
  let format: TouchstoneDataFormat | null = null;
  let refImpedance: number | null = null;
  let sawR = false;

  for (let i = 0; i < tokens.length; i += 1) {
    const tok = tokens[i];
    const upper = tok.toUpperCase();
    if (FREQ_UNIT_MAP[upper]) {
      if (freqEntry) {
        diagnostics.push({
          severity: 'error',
          line: lineNumber,
          field: 'Option line',
          message: `Duplicate frequency unit "${tok}" on option line.`,
        });
      }
      freqEntry = FREQ_UNIT_MAP[upper];
    } else if (upper === 'S') {
      if (parameter) {
        diagnostics.push({
          severity: 'error',
          line: lineNumber,
          field: 'Option line',
          message: `Duplicate parameter "${tok}" on option line.`,
        });
      }
      parameter = 'S';
    } else if (upper === 'Y' || upper === 'Z' || upper === 'G' || upper === 'H') {
      diagnostics.push({
        severity: 'error',
        line: lineNumber,
        field: 'Option line',
        message: `Unsupported parameter type "${upper}". Only S-parameters ("S") are supported.`,
      });
      parameter = upper;
    } else if (VALID_FORMATS.has(upper as TouchstoneDataFormat)) {
      if (format) {
        diagnostics.push({
          severity: 'error',
          line: lineNumber,
          field: 'Option line',
          message: `Duplicate data format "${tok}" on option line.`,
        });
      }
      format = upper as TouchstoneDataFormat;
    } else if (upper === 'R') {
      if (sawR) {
        diagnostics.push({
          severity: 'error',
          line: lineNumber,
          field: 'Option line',
          message: 'Duplicate "R" reference impedance keyword on option line.',
        });
        continue;
      }
      sawR = true;
      const nextTok = tokens[i + 1];
      const parsedR = nextTok ? Number(nextTok) : NaN;
      if (!nextTok || !Number.isFinite(parsedR) || parsedR <= 0) {
        diagnostics.push({
          severity: 'error',
          line: lineNumber,
          field: 'Reference impedance',
          message: `Invalid reference impedance "${nextTok ?? ''}" after "R". Must be strictly positive real (> 0 Ω).`,
        });
      } else {
        refImpedance = parsedR;
      }
      i += 1;
    } else {
      diagnostics.push({
        severity: 'error',
        line: lineNumber,
        field: 'Option line',
        message: `Unrecognized option-line token "${tok}".`,
      });
    }
  }

  if (!freqEntry) {
    diagnostics.push({
      severity: 'error',
      line: lineNumber,
      field: 'Option line',
      message: 'Missing frequency unit (Hz, kHz, MHz, or GHz) on option line.',
    });
  }
  if (!parameter) {
    diagnostics.push({
      severity: 'error',
      line: lineNumber,
      field: 'Option line',
      message: 'Missing parameter type ("S") on option line.',
    });
  }
  if (!format) {
    diagnostics.push({
      severity: 'error',
      line: lineNumber,
      field: 'Option line',
      message: 'Missing data format (RI, MA, or DB) on option line.',
    });
  }

  return {
    ok: diagnostics.length === 0 && freqEntry !== null && parameter === 'S' && format !== null,
    frequencyUnit: freqEntry?.unit ?? null,
    frequencyScaleHz: freqEntry?.scale ?? 1,
    parameter,
    format,
    referenceImpedanceOhm: refImpedance,
    diagnostics,
  };
}

// ── Main Touchstone v2.0 Parser ──────────────────────────────────────

export function parseTouchstoneV2(
  content: string,
  options: {
    filename: string;
    displayName?: string;
    fileSizeBytes?: number;
    importedAtIso?: string;
    networkDatasetId?: string;
    noiseDatasetId?: string;
    validateExtension?: boolean;
  }
): TouchstoneV2ParseResult {
  const diagnostics: TouchstoneDiagnostic[] = [];
  const comments: string[] = [];
  const informationLines: string[] = [];
  const validateExt = options.validateExtension ?? true;

  let version: string | null = null;
  let portCount: number | null = null;
  let frequencyUnit: TouchstoneFrequencyUnit | null = null;
  let frequencyScaleHz = 1;
  let parameter: string | null = null;
  let format: TouchstoneDataFormat | null = null;
  let optionRefZ0: number | null = null;
  let keywordRefZ0: number | null = null;
  let matrixFormat: TouchstoneV2MatrixFormat = 'Full';
  let twoPortDataOrder: TouchstoneV2TwoPortOrder = '21_12';
  let sawTwoPortOrder = false;
  let declaredFrequencyCount: number | null = null;
  let declaredNoiseFrequencyCount: number | null = null;
  let sawOptionLine = false;
  let sawNetworkData = false;
  let sawNoiseData = false;
  let sawEnd = false;

  const seenKeywords = new Set<string>();
  const networkTokens: Array<{ token: string; line: number }> = [];
  const noiseTokens: Array<{ token: string; line: number }> = [];

  const fail = (extra?: TouchstoneDiagnostic[]): TouchstoneV2ParseResult => ({
    ok: false,
    version,
    filename: options.filename,
    portCount,
    frequencyUnit,
    parameter,
    format,
    referenceImpedanceOhm: keywordRefZ0 ?? optionRefZ0,
    matrixFormat,
    twoPortDataOrder,
    declaredFrequencyCount,
    declaredNoiseFrequencyCount,
    informationLines,
    comments,
    networkPoints: [],
    noiseRecords: [],
    hasNetworkData: sawNetworkData,
    hasNoiseData: sawNoiseData,
    unalignedNetworkFrequenciesHz: [],
    unalignedNoiseFrequenciesHz: [],
    networkMetadata: null,
    noiseMetadata: null,
    networkDataset: null,
    noiseDataset: null,
    diagnostics: extra ? [...diagnostics, ...extra] : diagnostics,
  });

  if (validateExt && !isSupportedTouchstoneFilename(options.filename)) {
    return fail([
      {
        severity: 'error',
        field: 'File extension',
        message: `Unsupported file extension in "${options.filename}". Expected ".s2p" or ".ts" for Touchstone v2 two-port files.`,
      },
    ]);
  }

  if (typeof content !== 'string' || content.trim().length === 0) {
    return fail([
      {
        severity: 'error',
        field: 'File content',
        message: 'The Touchstone v2 file is empty.',
      },
    ]);
  }

  type Section = 'header' | 'info' | 'network' | 'noise' | 'ended';
  let section: Section = 'header';
  let sawAnyKeyword = false;

  const lines = content.split(/\r?\n/);
  for (let idx = 0; idx < lines.length; idx += 1) {
    const lineNum = idx + 1;
    const rawLine = lines[idx];
    const bangIdx = rawLine.indexOf('!');
    const codePart = (bangIdx >= 0 ? rawLine.slice(0, bangIdx) : rawLine).trim();
    if (bangIdx >= 0) {
      const c = rawLine.slice(bangIdx + 1).trim();
      if (c) comments.push(c);
    }
    if (!codePart) continue;

    // Information block keeps raw text lines until [End Information]
    if (section === 'info') {
      if (/^\[end information\]$/i.test(codePart)) {
        section = 'header';
      } else {
        informationLines.push(codePart);
      }
      continue;
    }

    // Check if line starts with a bracketed Touchstone v2 keyword
    if (codePart.startsWith('[')) {
      const closeIdx = codePart.indexOf(']');
      if (closeIdx < 0) {
        diagnostics.push({
          severity: 'error',
          line: lineNum,
          field: 'Keyword syntax',
          message: `Unclosed bracket keyword "${codePart}".`,
        });
        continue;
      }

      const rawKeyword = codePart.slice(1, closeIdx).trim();
      const kwKey = rawKeyword.toLowerCase().replace(/\s+/g, ' ');
      const rest = codePart.slice(closeIdx + 1).trim();

      if (section === 'ended') {
        diagnostics.push({
          severity: 'error',
          line: lineNum,
          field: 'Section order',
          message: `Unexpected keyword "[${rawKeyword}]" after [End].`,
        });
        continue;
      }

      if (!sawAnyKeyword && kwKey !== 'version') {
        diagnostics.push({
          severity: 'error',
          line: lineNum,
          field: 'Keyword order',
          message: `"[Version] 2.0" must be the first keyword in a Touchstone v2 file (found "[${rawKeyword}]").`,
        });
      }
      sawAnyKeyword = true;

      // Reject duplicate single-occurrence keywords (information blocks checked via pairing)
      if (
        kwKey !== 'begin information' &&
        kwKey !== 'end information' &&
        seenKeywords.has(kwKey)
      ) {
        diagnostics.push({
          severity: 'error',
          line: lineNum,
          field: `[${rawKeyword}]`,
          message: `Duplicate Touchstone v2 keyword "[${rawKeyword}]".`,
        });
        continue;
      }
      seenKeywords.add(kwKey);

      if (kwKey === 'version') {
        version = rest;
        if (rest !== '2.0') {
          diagnostics.push({
            severity: 'error',
            line: lineNum,
            field: '[Version]',
            message: `Unsupported Touchstone version "${rest}". Expected "2.0".`,
          });
        }
        continue;
      }

      if (kwKey === 'number of ports') {
        const parsed = Number(rest);
        if (!Number.isInteger(parsed) || parsed <= 0) {
          diagnostics.push({
            severity: 'error',
            line: lineNum,
            field: '[Number of Ports]',
            message: `Invalid port count "${rest}". Must be a positive integer.`,
          });
        } else {
          portCount = parsed;
          if (parsed !== 2) {
            diagnostics.push({
              severity: 'error',
              line: lineNum,
              field: '[Number of Ports]',
              message: `Unsupported port count (${parsed}). Only two-port (2) networks are supported.`,
            });
          }
        }
        continue;
      }

      if (kwKey === 'number of frequencies') {
        const parsed = Number(rest);
        if (!Number.isInteger(parsed) || parsed <= 0) {
          diagnostics.push({
            severity: 'error',
            line: lineNum,
            field: '[Number of Frequencies]',
            message: `Invalid frequency count "${rest}". Must be a positive integer.`,
          });
        } else {
          declaredFrequencyCount = parsed;
        }
        continue;
      }

      if (kwKey === 'number of noise frequencies') {
        const parsed = Number(rest);
        if (!Number.isInteger(parsed) || parsed <= 0) {
          diagnostics.push({
            severity: 'error',
            line: lineNum,
            field: '[Number of Noise Frequencies]',
            message: `Invalid noise frequency count "${rest}". Must be a positive integer.`,
          });
        } else {
          declaredNoiseFrequencyCount = parsed;
        }
        continue;
      }

      if (kwKey === 'reference') {
        const rTokens = rest.split(/\s+/).filter(Boolean);
        if (rTokens.length === 0) {
          diagnostics.push({
            severity: 'error',
            line: lineNum,
            field: '[Reference]',
            message: '[Reference] requires at least one strictly positive real impedance (Ω).',
          });
        } else {
          const vals = rTokens.map(Number);
          if (vals.some((v) => !Number.isFinite(v) || v <= 0)) {
            diagnostics.push({
              severity: 'error',
              line: lineNum,
              field: '[Reference]',
              message: `Invalid reference impedance value(s) in "[Reference] ${rest}". All values must be > 0 Ω.`,
            });
          } else if (vals.length === 2 && Math.abs(vals[0] - vals[1]) > 1e-9) {
            diagnostics.push({
              severity: 'error',
              line: lineNum,
              field: '[Reference]',
              message: `Unequal port reference impedances (${vals[0]} Ω and ${vals[1]} Ω) are not supported. MogedLab requires equal real positive Z0 at both ports.`,
            });
          } else if (vals.length > 2) {
            diagnostics.push({
              severity: 'error',
              line: lineNum,
              field: '[Reference]',
              message: `[Reference] specifies ${vals.length} port impedances; expected 1 or 2 equal values for a two-port network.`,
            });
          } else {
            keywordRefZ0 = vals[0];
          }
        }
        continue;
      }

      if (kwKey === 'matrix format') {
        const fmtUpper = rest.toUpperCase();
        if (fmtUpper === 'FULL') matrixFormat = 'Full';
        else if (fmtUpper === 'LOWER') matrixFormat = 'Lower';
        else if (fmtUpper === 'UPPER') matrixFormat = 'Upper';
        else {
          diagnostics.push({
            severity: 'error',
            line: lineNum,
            field: '[Matrix Format]',
            message: `Unsupported matrix format "${rest}". Expected Full, Lower, or Upper.`,
          });
        }
        continue;
      }

      if (kwKey === 'two-port data order') {
        sawTwoPortOrder = true;
        if (rest === '12_21' || rest === '21_12') {
          twoPortDataOrder = rest;
        } else {
          diagnostics.push({
            severity: 'error',
            line: lineNum,
            field: '[Two-Port Data Order]',
            message: `Invalid two-port data order "${rest}". Expected "12_21" or "21_12".`,
          });
        }
        continue;
      }

      if (kwKey === 'begin information') {
        if (section !== 'header') {
          diagnostics.push({
            severity: 'error',
            line: lineNum,
            field: '[Begin Information]',
            message: '[Begin Information] must appear in the header before [Network Data].',
          });
        }
        section = 'info';
        if (rest) informationLines.push(rest);
        continue;
      }

      if (kwKey === 'end information') {
        diagnostics.push({
          severity: 'error',
          line: lineNum,
          field: '[End Information]',
          message: '[End Information] encountered without a matching [Begin Information].',
        });
        continue;
      }

      if (kwKey === 'network data') {
        if (section === 'noise') {
          diagnostics.push({
            severity: 'error',
            line: lineNum,
            field: 'Section order',
            message: '[Network Data] must appear before [Noise Data].',
          });
        }
        sawNetworkData = true;
        section = 'network';
        if (rest) {
          for (const tok of rest.split(/\s+/).filter(Boolean)) {
            networkTokens.push({ token: tok, line: lineNum });
          }
        }
        continue;
      }

      if (kwKey === 'noise data') {
        if (!sawNetworkData) {
          diagnostics.push({
            severity: 'error',
            line: lineNum,
            field: 'Section order',
            message: '[Noise Data] must appear after [Network Data].',
          });
        }
        sawNoiseData = true;
        section = 'noise';
        if (rest) {
          for (const tok of rest.split(/\s+/).filter(Boolean)) {
            noiseTokens.push({ token: tok, line: lineNum });
          }
        }
        continue;
      }

      if (kwKey === 'end') {
        if (!sawNetworkData) {
          diagnostics.push({
            severity: 'error',
            line: lineNum,
            field: 'Section order',
            message: '[End] encountered before [Network Data].',
          });
        }
        sawEnd = true;
        section = 'ended';
        continue;
      }

      // Explicitly reject unsupported Touchstone v2 keywords (never silently discard)
      diagnostics.push({
        severity: 'error',
        line: lineNum,
        field: `[${rawKeyword}]`,
        message: `Unsupported Touchstone v2 keyword "[${rawKeyword}]".`,
        suggestion: TOUCHSTONE_V2_SUPPORTED_SUBSET_NOTE,
      });
      continue;
    }

    // Handle option line '#'
    if (codePart.startsWith('#')) {
      if (section !== 'header') {
        diagnostics.push({
          severity: 'error',
          line: lineNum,
          field: 'Option line',
          message: 'Option line "#" must appear in the header before [Network Data].',
        });
        continue;
      }
      if (sawOptionLine) {
        diagnostics.push({
          severity: 'error',
          line: lineNum,
          field: 'Option line',
          message: 'Duplicate "#" option line found in Touchstone v2 file.',
        });
        continue;
      }
      sawOptionLine = true;
      const opt = parseV2OptionLine(codePart.slice(1), lineNum);
      frequencyUnit = opt.frequencyUnit;
      frequencyScaleHz = opt.frequencyScaleHz;
      parameter = opt.parameter;
      format = opt.format;
      optionRefZ0 = opt.referenceImpedanceOhm;
      diagnostics.push(...opt.diagnostics);
      continue;
    }

    // Numeric data tokens
    if (section === 'network') {
      for (const tok of codePart.split(/\s+/).filter(Boolean)) {
        networkTokens.push({ token: tok, line: lineNum });
      }
    } else if (section === 'noise') {
      for (const tok of codePart.split(/\s+/).filter(Boolean)) {
        noiseTokens.push({ token: tok, line: lineNum });
      }
    } else if (section === 'ended') {
      diagnostics.push({
        severity: 'error',
        line: lineNum,
        field: 'Trailing data',
        message: `Unexpected data "${codePart}" after [End].`,
      });
    } else {
      diagnostics.push({
        severity: 'error',
        line: lineNum,
        field: 'Section order',
        message: `Unexpected numeric data "${codePart}" outside [Network Data] or [Noise Data].`,
      });
    }
  }

  // Required keyword checks
  if (!seenKeywords.has('version')) {
    diagnostics.push({ severity: 'error', field: '[Version]', message: 'Missing required [Version] 2.0 keyword.' });
  }
  if (!sawOptionLine) {
    diagnostics.push({ severity: 'error', field: 'Option line', message: 'Missing required "#" option line.' });
  }
  if (!seenKeywords.has('number of ports')) {
    diagnostics.push({ severity: 'error', field: '[Number of Ports]', message: 'Missing required [Number of Ports] keyword.' });
  }
  if (!seenKeywords.has('number of frequencies')) {
    diagnostics.push({ severity: 'error', field: '[Number of Frequencies]', message: 'Missing required [Number of Frequencies] keyword.' });
  }
  if (!sawNetworkData) {
    diagnostics.push({ severity: 'error', field: '[Network Data]', message: 'Missing required [Network Data] section.' });
  }
  if (sawNoiseData && !seenKeywords.has('number of noise frequencies')) {
    diagnostics.push({
      severity: 'error',
      field: '[Number of Noise Frequencies]',
      message: 'Missing required [Number of Noise Frequencies] keyword for [Noise Data] section.',
    });
  }
  if (!sawEnd) {
    diagnostics.push({ severity: 'error', field: '[End]', message: 'Missing required [End] keyword at end of file.' });
  }
  if (section === 'info') {
    diagnostics.push({
      severity: 'error',
      field: '[End Information]',
      message: 'Unclosed [Begin Information] block (missing [End Information]).',
    });
  }

  // Resolve reference impedance consistency
  if (optionRefZ0 !== null && keywordRefZ0 !== null && Math.abs(optionRefZ0 - keywordRefZ0) > 1e-9) {
    diagnostics.push({
      severity: 'error',
      field: 'Reference impedance',
      message: `Conflicting reference impedances: option line specifies R = ${optionRefZ0} Ω while [Reference] specifies ${keywordRefZ0} Ω.`,
    });
  }
  const referenceImpedanceOhm = keywordRefZ0 ?? optionRefZ0;
  if (referenceImpedanceOhm === null) {
    diagnostics.push({
      severity: 'error',
      field: 'Reference impedance',
      message: 'Missing reference impedance. Specify [Reference] <ohms> or "R <ohms>" on the option line.',
    });
  }

  if (matrixFormat === 'Full' && !sawTwoPortOrder) {
    diagnostics.push({
      severity: 'warning',
      field: '[Two-Port Data Order]',
      message: '[Two-Port Data Order] omitted for Full 2-port matrix; defaulting to 21_12 (freq S11 S21 S12 S22).',
    });
  }

  // Early bail if header/structure already failed severely
  if (!format || !frequencyUnit || referenceImpedanceOhm === null || !sawNetworkData) {
    return fail();
  }

  // Parse [Network Data]
  const networkTokensPerRecord = matrixFormat === 'Full' ? 9 : 7; // freq + 4 pairs (Full) or 3 pairs (Lower/Upper)
  const networkPoints: Array<{ frequencyHz: number; sParams: TwoPortSParameters }> = [];
  if (networkTokens.length === 0) {
    diagnostics.push({
      severity: 'error',
      field: '[Network Data]',
      message: '[Network Data] section contains no frequency records.',
    });
  } else if (networkTokens.length % networkTokensPerRecord !== 0) {
    const remainder = networkTokens.length % networkTokensPerRecord;
    diagnostics.push({
      severity: 'error',
      line: networkTokens[networkTokens.length - 1].line,
      field: '[Network Data]',
      message: `Incomplete network data record (${matrixFormat}): found ${remainder} of ${networkTokensPerRecord} required values.`,
    });
  } else {
    const recCount = networkTokens.length / networkTokensPerRecord;
    if (declaredFrequencyCount !== null && recCount !== declaredFrequencyCount) {
      diagnostics.push({
        severity: 'error',
        field: '[Number of Frequencies]',
        message: `[Number of Frequencies] declares ${declaredFrequencyCount}, but [Network Data] contains ${recCount} record(s).`,
      });
    }

    const seenNetFreq = new Set<number>();
    let prevNetFreq: number | null = null;
    for (let r = 0; r < recCount; r += 1) {
      const base = r * networkTokensPerRecord;
      const line = networkTokens[base].line;
      const nums: number[] = [];
      let bad = false;
      for (let k = 0; k < networkTokensPerRecord; k += 1) {
        const val = Number(networkTokens[base + k].token);
        if (!Number.isFinite(val)) {
          diagnostics.push({
            severity: 'error',
            line: networkTokens[base + k].line,
            field: `Network record ${r + 1}`,
            message: `Non-finite numeric token "${networkTokens[base + k].token}".`,
          });
          bad = true;
        }
        nums.push(val);
      }
      if (bad) continue;

      const fHz = nums[0] * frequencyScaleHz;
      if (nums[0] <= 0 || !Number.isFinite(fHz)) {
        diagnostics.push({
          severity: 'error',
          line,
          field: `Network record ${r + 1}`,
          message: `Frequency must be strictly positive (got ${nums[0]} ${frequencyUnit}).`,
        });
        continue;
      }
      if (seenNetFreq.has(fHz)) {
        diagnostics.push({
          severity: 'error',
          line,
          field: `Network record ${r + 1}`,
          message: `Duplicate network frequency ${nums[0]} ${frequencyUnit}.`,
        });
        continue;
      }
      if (prevNetFreq !== null && fHz <= prevNetFreq) {
        diagnostics.push({
          severity: 'error',
          line,
          field: `Network record ${r + 1}`,
          message: `Non-ascending network frequency ${nums[0]} ${frequencyUnit}.`,
        });
        continue;
      }

      if (matrixFormat === 'Full') {
        const p11 = convertTouchstonePairToComplex(nums[1], nums[2], format);
        const pSecond = convertTouchstonePairToComplex(nums[3], nums[4], format);
        const pThird = convertTouchstonePairToComplex(nums[5], nums[6], format);
        const p22 = convertTouchstonePairToComplex(nums[7], nums[8], format);
        if (!p11.ok || !pSecond.ok || !pThird.ok || !p22.ok) {
          diagnostics.push({
            severity: 'error',
            line,
            field: `Network record ${r + 1}`,
            message: 'Invalid complex S-parameter pair in [Network Data].',
          });
          continue;
        }
        const s21 = twoPortDataOrder === '21_12' ? pSecond.value : pThird.value;
        const s12 = twoPortDataOrder === '21_12' ? pThird.value : pSecond.value;
        networkPoints.push({ frequencyHz: fHz, sParams: { s11: p11.value, s21, s12, s22: p22.value } });
      } else if (matrixFormat === 'Lower') {
        const p11 = convertTouchstonePairToComplex(nums[1], nums[2], format);
        const p21 = convertTouchstonePairToComplex(nums[3], nums[4], format);
        const p22 = convertTouchstonePairToComplex(nums[5], nums[6], format);
        if (!p11.ok || !p21.ok || !p22.ok) {
          diagnostics.push({
            severity: 'error',
            line,
            field: `Network record ${r + 1}`,
            message: 'Invalid complex S-parameter pair in Lower [Network Data].',
          });
          continue;
        }
        networkPoints.push({
          frequencyHz: fHz,
          sParams: { s11: p11.value, s21: p21.value, s12: p21.value, s22: p22.value },
        });
      } else {
        const p11 = convertTouchstonePairToComplex(nums[1], nums[2], format);
        const p12 = convertTouchstonePairToComplex(nums[3], nums[4], format);
        const p22 = convertTouchstonePairToComplex(nums[5], nums[6], format);
        if (!p11.ok || !p12.ok || !p22.ok) {
          diagnostics.push({
            severity: 'error',
            line,
            field: `Network record ${r + 1}`,
            message: 'Invalid complex S-parameter pair in Upper [Network Data].',
          });
          continue;
        }
        networkPoints.push({
          frequencyHz: fHz,
          sParams: { s11: p11.value, s21: p12.value, s12: p12.value, s22: p22.value },
        });
      }

      seenNetFreq.add(fHz);
      prevNetFreq = fHz;
    }

    if (matrixFormat === 'Lower' || matrixFormat === 'Upper') {
      diagnostics.push({
        severity: 'warning',
        field: '[Matrix Format]',
        message: `[Matrix Format] ${matrixFormat} implies reciprocity (S12 = S21); reconstructed symmetric two-port matrix.`,
      });
    }
  }

  // Parse [Noise Data] if present (5 values: freq, NFmin_dB, |Γopt|, ∠Γopt_deg, Rn/Z0 dimensionless)
  const noiseRecords: NoiseParameterRecord[] = [];
  if (sawNoiseData) {
    if (noiseTokens.length === 0) {
      diagnostics.push({
        severity: 'error',
        field: '[Noise Data]',
        message: '[Noise Data] section is present but contains no records.',
      });
    } else if (noiseTokens.length % NOISE_TOKENS_PER_RECORD !== 0) {
      const remainder = noiseTokens.length % NOISE_TOKENS_PER_RECORD;
      diagnostics.push({
        severity: 'error',
        line: noiseTokens[noiseTokens.length - 1].line,
        field: '[Noise Data]',
        message: `Incomplete noise data record: found ${remainder} of 5 required values (freq, NFmin_dB, |Γopt|, ∠Γopt_deg, Rn/Z0).`,
      });
    } else {
      const nCount = noiseTokens.length / NOISE_TOKENS_PER_RECORD;
      if (declaredNoiseFrequencyCount !== null && nCount !== declaredNoiseFrequencyCount) {
        diagnostics.push({
          severity: 'error',
          field: '[Number of Noise Frequencies]',
          message: `[Number of Noise Frequencies] declares ${declaredNoiseFrequencyCount}, but [Noise Data] contains ${nCount} record(s).`,
        });
      }

      const seenNoiseFreq = new Set<number>();
      let prevNoiseFreq: number | null = null;
      for (let r = 0; r < nCount; r += 1) {
        const base = r * NOISE_TOKENS_PER_RECORD;
        const line = noiseTokens[base].line;
        const nums: number[] = [];
        let bad = false;
        for (let k = 0; k < NOISE_TOKENS_PER_RECORD; k += 1) {
          const val = Number(noiseTokens[base + k].token);
          if (!Number.isFinite(val)) {
            diagnostics.push({
              severity: 'error',
              line: noiseTokens[base + k].line,
              field: `Noise record ${r + 1}`,
              message: `Non-finite numeric token "${noiseTokens[base + k].token}".`,
            });
            bad = true;
          }
          nums.push(val);
        }
        if (bad) continue;

        const fHz = nums[0] * frequencyScaleHz;
        if (nums[0] <= 0 || !Number.isFinite(fHz)) {
          diagnostics.push({
            severity: 'error',
            line,
            field: `Noise record ${r + 1}`,
            message: `Noise frequency must be strictly positive (got ${nums[0]} ${frequencyUnit}).`,
          });
          continue;
        }
        if (seenNoiseFreq.has(fHz)) {
          diagnostics.push({
            severity: 'error',
            line,
            field: `Noise record ${r + 1}`,
            message: `Duplicate noise frequency ${nums[0]} ${frequencyUnit}.`,
          });
          continue;
        }
        if (prevNoiseFreq !== null && fHz <= prevNoiseFreq) {
          diagnostics.push({
            severity: 'error',
            line,
            field: `Noise record ${r + 1}`,
            message: `Non-ascending noise frequency ${nums[0]} ${frequencyUnit}.`,
          });
          continue;
        }

        // IEEE Touchstone v2.0 field 5 is dimensionless normalized noise resistance Rn/Z0.
        const rnLine = noiseTokens[base + 4].line;
        const rnNormalizedInput = nums[4];
        if (!Number.isFinite(referenceImpedanceOhm) || referenceImpedanceOhm <= 0) {
          diagnostics.push({
            severity: 'error',
            line: rnLine,
            field: `Noise record ${r + 1} (Reference impedance)`,
            message: `Cannot convert normalized noise resistance Rn/Z0 without a finite strictly positive reference impedance Z0 (got ${referenceImpedanceOhm}).`,
          });
          continue;
        }
        if (!Number.isFinite(rnNormalizedInput) || rnNormalizedInput < 0) {
          diagnostics.push({
            severity: 'error',
            line: rnLine,
            field: `Noise record ${r + 1} (Rn/Z0)`,
            message: `Normalized noise resistance Rn/Z0 must be finite and nonnegative (got ${rnNormalizedInput}).`,
            suggestion: 'Touchstone v2 field 5 is dimensionless Rn/Z0 >= 0 (converted internally via Rn = (Rn/Z0) * Z0).',
          });
          continue;
        }
        const rnOhm = rnNormalizedInput * referenceImpedanceOhm;
        if (!Number.isFinite(rnOhm) || rnOhm < 0) {
          diagnostics.push({
            severity: 'error',
            line: rnLine,
            field: `Noise record ${r + 1} (Rn)`,
            message: `Converted physical noise resistance Rn = (Rn/Z0) * Z0 overflowed or is non-finite (Rn/Z0=${rnNormalizedInput}, Z0=${referenceImpedanceOhm} Ω).`,
          });
          continue;
        }

        const built = validateAndBuildNoiseRecord(
          {
            frequencyHz: fHz,
            fMinMode: 'db',
            fMinValue: nums[1],
            gammaOptMode: 'polar',
            gammaOptA: nums[2],
            gammaOptB: nums[3],
            rnOhm,
            referenceImpedanceOhm,
          },
          line
        );
        if (!built.ok) {
          for (const d of built.diagnostics) {
            diagnostics.push({
              severity: d.severity === 'error' ? 'error' : 'warning',
              line: d.line ?? line,
              field: `Noise record ${r + 1} (${d.field ?? 'value'})`,
              message: d.message,
              suggestion: d.suggestion,
            });
          }
          continue;
        }
        for (const w of built.warnings) {
          diagnostics.push({
            severity: 'warning',
            line: w.line ?? line,
            field: `Noise record ${r + 1} (${w.field ?? 'warning'})`,
            message: w.message,
          });
        }

        seenNoiseFreq.add(fHz);
        prevNoiseFreq = fHz;
        noiseRecords.push(built.record);
      }
    }
  }

  // Check frequency alignment between network and noise datasets (no silent interpolation!)
  const unalignedNetworkFrequenciesHz: number[] = [];
  const unalignedNoiseFrequenciesHz: number[] = [];
  if (sawNoiseData && networkPoints.length > 0 && noiseRecords.length > 0) {
    for (const np of networkPoints) {
      if (!noiseRecords.some((nr) => freqMatches(nr.frequencyHz, np.frequencyHz))) {
        unalignedNetworkFrequenciesHz.push(np.frequencyHz);
      }
    }
    for (const nr of noiseRecords) {
      if (!networkPoints.some((np) => freqMatches(np.frequencyHz, nr.frequencyHz))) {
        unalignedNoiseFrequenciesHz.push(nr.frequencyHz);
      }
    }
    if (unalignedNetworkFrequenciesHz.length > 0 || unalignedNoiseFrequenciesHz.length > 0) {
      diagnostics.push({
        severity: 'warning',
        field: 'Frequency alignment',
        message: `Network and noise frequency grids differ (${unalignedNetworkFrequenciesHz.length} network-only, ${unalignedNoiseFrequenciesHz.length} noise-only point(s); rel tol ${TOUCHSTONE_V2_FREQ_MATCH_REL_TOL}). No silent interpolation is performed.`,
      });
    }
  }

  const hasErrors = diagnostics.some((d) => d.severity === 'error');
  if (hasErrors || networkPoints.length === 0) {
    return fail();
  }

  const displayName = options.displayName?.trim() || stripTouchstoneExtension(options.filename);
  const importedAtIso = options.importedAtIso ?? new Date().toISOString();
  const warningsOnly = diagnostics.filter((d) => d.severity === 'warning').map((d) => d.message);

  const networkMetadata: TouchstoneImportMetadata = {
    filename: options.filename,
    displayName,
    importedAtIso,
    originalFormat: format,
    originalFrequencyUnit: frequencyUnit,
    referenceImpedanceOhm,
    pointCount: networkPoints.length,
    startHz: networkPoints[0].frequencyHz,
    stopHz: networkPoints[networkPoints.length - 1].frequencyHz,
    fileSizeBytes: options.fileSizeBytes,
    validationWarnings: warningsOnly,
    version: '2.0',
    portCount: 2,
    matrixFormat,
    twoPortDataOrder,
    hasNoiseData: sawNoiseData && noiseRecords.length > 0,
    noisePointCount: noiseRecords.length,
    noiseStartHz: noiseRecords.length > 0 ? noiseRecords[0].frequencyHz : undefined,
    noiseStopHz: noiseRecords.length > 0 ? noiseRecords[noiseRecords.length - 1].frequencyHz : undefined,
    informationLines: informationLines.length > 0 ? informationLines : undefined,
    noiseResistanceUnit: sawNoiseData ? 'normalized' : undefined,
  };

  const baseNetDs = buildTwoPortDataset({
    id: options.networkDatasetId ?? `ts2-net-${Date.now()}`,
    name: displayName,
    description: `Imported Touchstone v2.0 file "${options.filename}" (${format}, ${frequencyUnit}, Z0=${referenceImpedanceOhm} Ω, ${matrixFormat}, order ${twoPortDataOrder}${sawNoiseData ? `, ${noiseRecords.length} noise pts` : ', network-only'}).`,
    referenceImpedanceOhm,
    sourceKind: 'imported-touchstone',
    equationsNote: `Imported Touchstone v2.0 — # ${frequencyUnit} S ${format} R ${referenceImpedanceOhm}, Matrix=${matrixFormat}, Order=${twoPortDataOrder}.${sawNoiseData ? ' [Noise Data] file field 5: dimensionless Rn/Z0, converted to internal physical Rn = (Rn/Z0)*Z0 (Ω).' : ''}`,
    rawPoints: networkPoints,
  });

  const networkDataset: TwoPortDataset = {
    ...baseNetDs,
    importedMetadata: networkMetadata,
  };

  let noiseMetadata: NoiseCsvImportMetadata | null = null;
  let noiseDataset: NoiseParameterDataset | null = null;
  if (sawNoiseData && noiseRecords.length > 0) {
    noiseMetadata = {
      filename: options.filename,
      importedAtIso,
      pointCount: noiseRecords.length,
      startHz: noiseRecords[0].frequencyHz,
      stopHz: noiseRecords[noiseRecords.length - 1].frequencyHz,
      referenceImpedanceOhm,
      fileSizeBytes: options.fileSizeBytes,
      validationWarnings: warningsOnly,
      sourceVersion: '2.0',
      sourceFrequencyUnit: frequencyUnit,
      sourceNetworkFormat: format,
      noiseResistanceUnit: 'normalized',
    };
    noiseDataset = buildNoiseParameterDataset({
      id: options.noiseDatasetId ?? `ts2-noise-${Date.now()}`,
      name: `${displayName} Noise`,
      sourceKind: 'imported-touchstone-v2',
      records: noiseRecords,
      importedMetadata: noiseMetadata,
    });
  }

  return {
    ok: true,
    version: '2.0',
    filename: options.filename,
    portCount: 2,
    frequencyUnit,
    parameter: 'S',
    format,
    referenceImpedanceOhm,
    matrixFormat,
    twoPortDataOrder,
    declaredFrequencyCount,
    declaredNoiseFrequencyCount,
    informationLines,
    comments,
    networkPoints,
    noiseRecords,
    hasNetworkData: true,
    hasNoiseData: noiseRecords.length > 0,
    unalignedNetworkFrequenciesHz,
    unalignedNoiseFrequenciesHz,
    networkMetadata,
    noiseMetadata,
    networkDataset,
    noiseDataset,
    diagnostics,
  };
}

/** Auto-dispatches Touchstone v2 (`[Version]`) vs Touchstone v1 files without altering v1 behavior. */
export function parseTouchstoneAuto(
  content: string,
  options: {
    filename: string;
    displayName?: string;
    fileSizeBytes?: number;
    importedAtIso?: string;
    validateExtension?: boolean;
  }
): UnifiedTouchstoneImportPreview {
  if (isTouchstoneV2Content(content)) {
    const v2Result = parseTouchstoneV2(content, options);
    return {
      detectedVersion: '2.0',
      ok: v2Result.ok,
      filename: options.filename,
      v2Result,
    };
  }
  const v1Result = parseTouchstoneS2P(content, options);
  return {
    detectedVersion: '1.0',
    ok: v1Result.ok,
    filename: options.filename,
    v1Result,
  };
}

// ── Touchstone v2.0 Two-Port Exporter ────────────────────────────────

/**
 * Exports a validated TwoPortDataset (and optional NoiseParameterDataset) to
 * Touchstone v2.0 format with explicit `[End]`. Never fabricates noise data.
 */
export function exportTouchstoneV2(
  dataset: TwoPortDataset,
  options: TouchstoneV2ExportOptions
): TouchstoneV2ExportResult {
  const warnings: string[] = [];
  const filename = buildTouchstoneV2Filename(dataset.name);
  const twoPortOrder: TouchstoneV2TwoPortOrder = options.twoPortDataOrder ?? '21_12';

  if (!dataset || dataset.points.length === 0) {
    return {
      ok: false,
      error: 'Cannot export an empty two-port dataset.',
      filename,
      content: '',
      includesNoiseData: false,
      networkPointCount: 0,
      noisePointCount: 0,
      warnings,
    };
  }
  if (!Number.isFinite(dataset.referenceImpedanceOhm) || dataset.referenceImpedanceOhm <= 0) {
    return {
      ok: false,
      error: 'Reference impedance Z0 must be strictly positive real (> 0 Ω).',
      filename,
      content: '',
      includesNoiseData: false,
      networkPointCount: 0,
      noisePointCount: 0,
      warnings,
    };
  }
  const freqScale = FREQ_SCALE_BY_UNIT[options.frequencyUnit];
  if (!freqScale || !VALID_FORMATS.has(options.format)) {
    return {
      ok: false,
      error: 'Unsupported Touchstone v2 export format or frequency unit.',
      filename,
      content: '',
      includesNoiseData: false,
      networkPointCount: 0,
      noisePointCount: 0,
      warnings,
    };
  }

  const noiseDs = options.noiseDataset;
  const includeNoise = Boolean(noiseDs && noiseDs.records.length > 0 && noiseDs.isValid);
  if (noiseDs && noiseDs.records.length > 0) {
    if (!noiseDs.isValid) {
      warnings.push('Attached noise dataset contains validation errors and was omitted from [Noise Data].');
    } else if (Math.abs(noiseDs.referenceImpedanceOhm - dataset.referenceImpedanceOhm) > 1e-6) {
      warnings.push(
        `Noise dataset Z0 (${noiseDs.referenceImpedanceOhm} Ω) does not match network Z0 (${dataset.referenceImpedanceOhm} Ω); [Noise Data] was omitted.`
      );
    }
  }
  const emitNoise =
    includeNoise &&
    noiseDs !== null &&
    noiseDs !== undefined &&
    Math.abs(noiseDs.referenceImpedanceOhm - dataset.referenceImpedanceOhm) <= 1e-6;

  let clampedZeroDbCount = 0;
  const netLines: string[] = [];
  for (const pt of dataset.points) {
    const fScaled = pt.frequencyHz / freqScale;
    const p11 = convertComplexToTouchstonePair(pt.sParams.s11, options.format);
    const p21 = convertComplexToTouchstonePair(pt.sParams.s21, options.format);
    const p12 = convertComplexToTouchstonePair(pt.sParams.s12, options.format);
    const p22 = convertComplexToTouchstonePair(pt.sParams.s22, options.format);
    if (p11.clampedZeroDb || p21.clampedZeroDb || p12.clampedZeroDb || p22.clampedZeroDb) {
      clampedZeroDbCount += 1;
    }
    const pA = twoPortOrder === '21_12' ? p21 : p12;
    const pB = twoPortOrder === '21_12' ? p12 : p21;
    netLines.push(
      [
        formatTouchstoneNumber(fScaled),
        formatTouchstoneNumber(p11.val1),
        formatTouchstoneNumber(p11.val2),
        formatTouchstoneNumber(pA.val1),
        formatTouchstoneNumber(pA.val2),
        formatTouchstoneNumber(pB.val1),
        formatTouchstoneNumber(pB.val2),
        formatTouchstoneNumber(p22.val1),
        formatTouchstoneNumber(p22.val2),
      ].join(' ')
    );
  }
  if (clampedZeroDbCount > 0) {
    warnings.push(
      `Clamped exact-zero S-parameter magnitudes to ${ZERO_DB_FLOOR} dB at ${clampedZeroDbCount} frequency point(s).`
    );
  }

  const lines: string[] = [
    '! MogedLab Virtual Lab — Touchstone v2.0 Export',
    `! Network: ${dataset.name}`,
    `! Source: ${dataset.sourceKind}`,
    `! Exported: ${new Date().toISOString()}`,
    ...(options.comments ?? []).map((c) => `! ${c.replace(/\r?\n/g, ' ')}`),
    '[Version] 2.0',
    `# ${options.frequencyUnit} S ${options.format} R ${dataset.referenceImpedanceOhm}`,
    '[Number of Ports] 2',
    `[Two-Port Data Order] ${twoPortOrder}`,
    `[Number of Frequencies] ${dataset.points.length}`,
  ];

  if (emitNoise && noiseDs) {
    lines.push(`[Number of Noise Frequencies] ${noiseDs.records.length}`);
  }

  lines.push(`[Reference] ${dataset.referenceImpedanceOhm} ${dataset.referenceImpedanceOhm}`);
  lines.push('[Matrix Format] Full');

  const noiseExportLines: string[] = [];
  if (emitNoise && noiseDs) {
    for (let i = 0; i < noiseDs.records.length; i += 1) {
      const r = noiseDs.records[i];
      if (!Number.isFinite(r.rnOhm) || r.rnOhm < 0) {
        return {
          ok: false,
          error: `Noise record ${i + 1} has invalid physical noise resistance Rn (${r.rnOhm} Ω); expected finite >= 0.`,
          filename,
          content: '',
          includesNoiseData: false,
          networkPointCount: dataset.points.length,
          noisePointCount: 0,
          warnings,
        };
      }
      const rnNormalizedExport = r.rnOhm / dataset.referenceImpedanceOhm;
      if (!Number.isFinite(rnNormalizedExport) || rnNormalizedExport < 0) {
        return {
          ok: false,
          error: `Noise record ${i + 1} produced non-finite normalized noise resistance Rn/Z0 (Rn=${r.rnOhm} Ω, Z0=${dataset.referenceImpedanceOhm} Ω).`,
          filename,
          content: '',
          includesNoiseData: false,
          networkPointCount: dataset.points.length,
          noisePointCount: 0,
          warnings,
        };
      }
      const fScaled = r.frequencyHz / freqScale;
      const gMag = complexMag(r.gammaOpt);
      const gAng = complexPhaseDeg(r.gammaOpt);
      noiseExportLines.push(
        [
          formatTouchstoneNumber(fScaled),
          formatTouchstoneNumber(r.nfMinDb),
          formatTouchstoneNumber(gMag),
          formatTouchstoneNumber(gAng),
          formatTouchstoneNumber(rnNormalizedExport),
        ].join(' ')
      );
    }
  }

  const infoLines = [
    ...(options.informationLines ?? []),
    `Exported by MogedLab Virtual Lab (${dataset.sourceKind})`,
    ...(emitNoise
      ? [
          `[Noise Data] field 5 is normalized noise resistance Rn/Z0 (dimensionless); converted from internal physical Rn (ohm) using Z0=${dataset.referenceImpedanceOhm} ohm.`,
        ]
      : ['Network-only export: no noise data attached or fabricated.']),
  ];
  lines.push('[Begin Information]');
  for (const info of infoLines) {
    lines.push(info.replace(/\r?\n/g, ' '));
  }
  lines.push('[End Information]');

  lines.push('[Network Data]');
  lines.push(
    twoPortOrder === '21_12'
      ? `! Freq(${options.frequencyUnit}) S11 S21 S12 S22 (${options.format})`
      : `! Freq(${options.frequencyUnit}) S11 S12 S21 S22 (${options.format})`
  );
  lines.push(...netLines);

  if (emitNoise && noiseDs) {
    lines.push('[Noise Data]');
    lines.push(
      `! Freq(${options.frequencyUnit}) NFmin(dB) |Gamma_opt| Ang(Gamma_opt,deg) Rn/Z0(dimensionless)`
    );
    lines.push(...noiseExportLines);
  }

  lines.push('[End]');
  return {
    ok: true,
    filename,
    content: lines.join('\n') + '\n',
    includesNoiseData: emitNoise,
    networkPointCount: dataset.points.length,
    noisePointCount: emitNoise && noiseDs ? noiseDs.records.length : 0,
    warnings,
  };
}

/** Triggers a local browser download for Touchstone v2 (`.ts` or `.s2p`) files. */
export function downloadTouchstoneV2(filename: string, content: string): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
