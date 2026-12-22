import type { ComplexNumber } from '../../types/virtualLabComplexImpedance';
import type {
  TouchstoneDataFormat,
  TouchstoneDiagnostic,
  TouchstoneFrequencyUnit,
  TouchstoneImportMetadata,
  TwoPortDataset,
  TwoPortSParameters,
} from '../../types/virtualLabSParameters';
import {
  complex,
  complexFromPolar,
  complexMag,
  complexPhaseDeg,
} from './complexImpedance';
import { buildTwoPortDataset } from './sParameters';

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
const SUPPORTED_PARAMETER = 'S';
const UNSUPPORTED_PARAMETERS = new Set(['Y', 'Z', 'G', 'H']);
const TWO_PORT_TOKENS_PER_RECORD = 9; // frequency + 4 complex pairs (S11, S21, S12, S22)

/** Touchstone v2 bracketed keywords to detect and reject explicitly instead of misparsing. */
const TOUCHSTONE_V2_KEYWORD_RE =
  /^\[(version|number of ports|two-port data order|reference|network data|matrix format|number of frequencies|number of noise frequencies|mixed-mode order|begin information|end information|end|noise data|source)\]/i;

const ZERO_DB_FLOOR = -300; // 10^(-300/20) = 1e-15, numerically zero in finite Touchstone DB output

export interface TouchstoneOptionLine {
  readonly frequencyUnit: TouchstoneFrequencyUnit;
  readonly frequencyScaleHz: number;
  readonly parameter: 'S';
  readonly format: TouchstoneDataFormat;
  readonly referenceImpedanceOhm: number;
  readonly lineNumber: number;
}

export interface TouchstoneParseResult {
  readonly ok: boolean;
  readonly filename: string;
  readonly option: TouchstoneOptionLine | null;
  readonly comments: readonly string[];
  readonly points: ReadonlyArray<{ frequencyHz: number; sParams: TwoPortSParameters }>;
  readonly metadata: TouchstoneImportMetadata | null;
  readonly dataset: TwoPortDataset | null;
  readonly diagnostics: readonly TouchstoneDiagnostic[];
}

export interface TouchstoneExportOptions {
  readonly format: TouchstoneDataFormat;
  readonly frequencyUnit: TouchstoneFrequencyUnit;
  readonly comments?: readonly string[];
}

export interface TouchstoneExportResult {
  readonly ok: boolean;
  readonly error?: string;
  readonly filename: string;
  readonly content: string;
  readonly warnings: readonly string[];
}

// ── Value Format Conversions ─────────────────────────────────────────

/**
 * Converts a Touchstone v1 complex pair (val1, val2) in RI, MA, or DB format
 * into the internal Cartesian ComplexNumber representation (re + j·im).
 * Returns null with an explanatory message on invalid values (e.g. negative MA magnitude).
 */
export function convertTouchstonePairToComplex(
  val1: number,
  val2: number,
  format: TouchstoneDataFormat
): { ok: true; value: ComplexNumber } | { ok: false; error: string } {
  if (!Number.isFinite(val1) || !Number.isFinite(val2)) {
    return { ok: false, error: 'Non-finite numeric value in complex S-parameter pair.' };
  }

  switch (format) {
    case 'RI':
      return { ok: true, value: complex(val1, val2) };

    case 'MA': {
      if (val1 < 0) {
        return {
          ok: false,
          error: `Negative magnitude (${val1}) is invalid in MA (Magnitude-Angle) format.`,
        };
      }
      const rad = (val2 * Math.PI) / 180;
      return { ok: true, value: complexFromPolar(val1, rad) };
    }

    case 'DB': {
      if (val1 > 300) {
        return {
          ok: false,
          error: `dB magnitude (${val1} dB) overflows IEEE double precision during linear conversion.`,
        };
      }
      const mag = Math.pow(10, val1 / 20);
      const rad = (val2 * Math.PI) / 180;
      return { ok: true, value: complexFromPolar(mag, rad) };
    }
  }
}

/**
 * Converts an internal ComplexNumber back into a Touchstone v1 pair [val1, val2]
 * in RI, MA, or DB format. Clamps exact-zero magnitudes in DB mode to -300 dB
 * so output remains finite valid Touchstone syntax.
 */
export function convertComplexToTouchstonePair(
  z: ComplexNumber,
  format: TouchstoneDataFormat
): { val1: number; val2: number; clampedZeroDb: boolean } {
  switch (format) {
    case 'RI':
      return { val1: z.re, val2: z.im, clampedZeroDb: false };
    case 'MA':
      return { val1: complexMag(z), val2: complexPhaseDeg(z), clampedZeroDb: false };
    case 'DB': {
      const mag = complexMag(z);
      if (mag <= 1e-15) {
        return { val1: ZERO_DB_FLOOR, val2: 0, clampedZeroDb: true };
      }
      return { val1: 20 * Math.log10(mag), val2: complexPhaseDeg(z), clampedZeroDb: false };
    }
  }
}

// ── Strict Option-Line Parser ────────────────────────────────────────

function parseOptionLine(
  rawAfterHash: string,
  lineNumber: number
): { ok: true; option: TouchstoneOptionLine } | { ok: false; diagnostics: TouchstoneDiagnostic[] } {
  const tokens = rawAfterHash
    .trim()
    .split(/\s+/)
    .filter((t) => t.length > 0);

  if (tokens.length === 0) {
    return {
      ok: false,
      diagnostics: [
        {
          severity: 'error',
          line: lineNumber,
          field: 'Option line',
          message: 'Option line "#" is empty.',
          suggestion: 'Use standard Touchstone v1 syntax, e.g. "# MHz S MA R 50".',
        },
      ],
    };
  }

  const diagnostics: TouchstoneDiagnostic[] = [];
  let freqEntry: { unit: TouchstoneFrequencyUnit; scale: number } | null = null;
  let parameter: string | null = null;
  let format: TouchstoneDataFormat | null = null;
  let refImpedance: number | null = null;
  let sawRKeyword = false;

  for (let i = 0; i < tokens.length; i += 1) {
    const tok = tokens[i];
    const upper = tok.toUpperCase();

    if (FREQ_UNIT_MAP[upper]) {
      if (freqEntry) {
        diagnostics.push({
          severity: 'error',
          line: lineNumber,
          field: 'Frequency unit',
          message: `Duplicate frequency unit "${tok}" on option line.`,
          suggestion: 'Specify exactly one frequency unit (Hz, kHz, MHz, or GHz).',
        });
      }
      freqEntry = FREQ_UNIT_MAP[upper];
      continue;
    }

    if (upper === SUPPORTED_PARAMETER) {
      if (parameter) {
        diagnostics.push({
          severity: 'error',
          line: lineNumber,
          field: 'Parameter type',
          message: `Duplicate parameter type "${tok}" on option line.`,
        });
      }
      parameter = upper;
      continue;
    }

    if (UNSUPPORTED_PARAMETERS.has(upper)) {
      diagnostics.push({
        severity: 'error',
        line: lineNumber,
        field: 'Parameter type',
        message: `Unsupported parameter type "${upper}". Only S-parameters ("S") are supported.`,
        suggestion: 'Convert the network file to S-parameters before importing.',
      });
      parameter = upper;
      continue;
    }

    if (VALID_FORMATS.has(upper as TouchstoneDataFormat)) {
      if (format) {
        diagnostics.push({
          severity: 'error',
          line: lineNumber,
          field: 'Data format',
          message: `Duplicate data format "${tok}" on option line.`,
        });
      }
      format = upper as TouchstoneDataFormat;
      continue;
    }

    if (upper === 'R') {
      if (sawRKeyword) {
        diagnostics.push({
          severity: 'error',
          line: lineNumber,
          field: 'Reference impedance',
          message: 'Duplicate "R" reference impedance specifier on option line.',
        });
        continue;
      }
      sawRKeyword = true;
      const nextTok = tokens[i + 1];
      if (!nextTok) {
        diagnostics.push({
          severity: 'error',
          line: lineNumber,
          field: 'Reference impedance',
          message: 'Missing numeric impedance value after "R" on option line.',
          suggestion: 'Add a positive real resistance after R, e.g. "R 50".',
        });
        continue;
      }
      const parsedR = Number(nextTok);
      if (!Number.isFinite(parsedR) || parsedR <= 0) {
        diagnostics.push({
          severity: 'error',
          line: lineNumber,
          field: 'Reference impedance',
          message: `Invalid reference impedance "${nextTok}" after "R". Must be a finite positive real resistance (> 0 Ω).`,
          suggestion: 'Use a positive real resistance such as "R 50" or "R 75".',
        });
      } else {
        refImpedance = parsedR;
      }
      i += 1;
      continue;
    }

    diagnostics.push({
      severity: 'error',
      line: lineNumber,
      field: 'Option line',
      message: `Unrecognized option-line token "${tok}".`,
      suggestion: 'Valid Touchstone v1 option syntax: "# <Hz|kHz|MHz|GHz> S <RI|MA|DB> R <ohms>".',
    });
  }

  if (!freqEntry) {
    diagnostics.push({
      severity: 'error',
      line: lineNumber,
      field: 'Frequency unit',
      message: 'Missing frequency unit on option line.',
      suggestion: 'Explicitly include one of: Hz, kHz, MHz, or GHz.',
    });
  }
  if (!parameter) {
    diagnostics.push({
      severity: 'error',
      line: lineNumber,
      field: 'Parameter type',
      message: 'Missing parameter type on option line.',
      suggestion: 'Explicitly include "S" on the option line.',
    });
  }
  if (!format) {
    diagnostics.push({
      severity: 'error',
      line: lineNumber,
      field: 'Data format',
      message: 'Missing data format on option line.',
      suggestion: 'Explicitly include one of: RI, MA, or DB.',
    });
  }
  if (!sawRKeyword) {
    diagnostics.push({
      severity: 'error',
      line: lineNumber,
      field: 'Reference impedance',
      message: 'Missing explicit reference impedance ("R <ohms>") on option line.',
      suggestion: 'Include "R 50" (or the file’s actual positive real port impedance). MogedLab never assumes 50 Ω silently.',
    });
  }

  if (
    diagnostics.length > 0 ||
    !freqEntry ||
    parameter !== SUPPORTED_PARAMETER ||
    !format ||
    refImpedance === null
  ) {
    return { ok: false, diagnostics };
  }

  return {
    ok: true,
    option: {
      frequencyUnit: freqEntry.unit,
      frequencyScaleHz: freqEntry.scale,
      parameter: 'S',
      format,
      referenceImpedanceOhm: refImpedance,
      lineNumber,
    },
  };
}

// ── Filename & Display Name Helpers ──────────────────────────────────

export function isTouchstoneS2PFilename(filename: string): boolean {
  return /\.s2p$/i.test(filename.trim());
}

export function stripS2PExtension(filename: string): string {
  return filename.trim().replace(/\.s2p$/i, '').trim() || 'Imported Two-Port';
}

export function buildTouchstoneFilename(networkName: string): string {
  const slug =
    networkName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64) || 'mogedlab-network';
  return `${slug}.s2p`;
}

// ── Main Touchstone v1 .s2p Parser ───────────────────────────────────

/**
 * Parses and strictly validates a Touchstone v1 two-port (`.s2p`) file.
 *
 * Standards-aware rules:
 * - Requires `.s2p` extension when filename validation is active (default true).
 * - Detects and rejects unsupported Touchstone v2 bracketed syntax.
 * - Requires explicit option line `# <Hz|kHz|MHz|GHz> S <RI|MA|DB> R <ohms>`.
 * - Interprets exact two-port ordering: `frequency S11 S21 S12 S22`.
 * - Supports full-line and inline `!` comments, blank lines, and multi-line records.
 * - Rejects malformed tokens, incomplete records, duplicate/non-increasing frequencies,
 *   negative frequencies, non-finite values, and empty datasets.
 */
export function parseTouchstoneS2P(
  content: string,
  options: {
    filename: string;
    displayName?: string;
    fileSizeBytes?: number;
    importedAtIso?: string;
    datasetId?: string;
    validateExtension?: boolean;
  }
): TouchstoneParseResult {
  const diagnostics: TouchstoneDiagnostic[] = [];
  const comments: string[] = [];
  const validateExt = options.validateExtension ?? true;

  const fail = (extra?: TouchstoneDiagnostic[], parsedOption: TouchstoneOptionLine | null = null): TouchstoneParseResult => ({
    ok: false,
    filename: options.filename,
    option: parsedOption,
    comments,
    points: [],
    metadata: null,
    dataset: null,
    diagnostics: extra ? [...diagnostics, ...extra] : diagnostics,
  });

  if (validateExt && !isTouchstoneS2PFilename(options.filename)) {
    return fail([
      {
        severity: 'error',
        field: 'File extension',
        message: `Unsupported file extension in "${options.filename}". Expected a Touchstone two-port ".s2p" file.`,
        suggestion: 'Select a valid .s2p file (e.g., filter.s2p). One-port (.s1p) and N-port (.s3p/.s4p) files are not supported.',
      },
    ]);
  }

  if (typeof content !== 'string' || content.trim().length === 0) {
    return fail([
      {
        severity: 'error',
        field: 'File content',
        message: 'The Touchstone file is empty.',
        suggestion: 'Provide a valid Touchstone v1 .s2p file containing an option line and frequency data.',
      },
    ]);
  }

  const lines = content.split(/\r?\n/);
  let optionLine: TouchstoneOptionLine | null = null;
  const rawTokens: Array<{ token: string; line: number }> = [];

  for (let idx = 0; idx < lines.length; idx += 1) {
    const lineNum = idx + 1;
    const rawLine = lines[idx];
    const trimmed = rawLine.trim();

    if (trimmed.length === 0) continue;

    if (trimmed.startsWith('!')) {
      comments.push(trimmed.slice(1).trim());
      continue;
    }

    // Strip inline comments beginning with '!'
    const bangIdx = rawLine.indexOf('!');
    const codePart = (bangIdx >= 0 ? rawLine.slice(0, bangIdx) : rawLine).trim();
    if (bangIdx >= 0) {
      const inlineComment = rawLine.slice(bangIdx + 1).trim();
      if (inlineComment) comments.push(inlineComment);
    }
    if (codePart.length === 0) continue;

    // Explicitly detect unsupported Touchstone v2 constructs
    if (TOUCHSTONE_V2_KEYWORD_RE.test(codePart)) {
      return fail(
        [
          {
            severity: 'error',
            line: lineNum,
            field: 'Touchstone version',
            message: `Unsupported Touchstone v2 syntax detected: "${codePart.split(/\s+/)[0]}". Only Touchstone v1 .s2p files are supported.`,
            suggestion: 'Re-export the network from your RF tool in Touchstone v1.0 (.s2p) format before importing.',
          },
        ],
        optionLine
      );
    }

    if (codePart.startsWith('#')) {
      if (optionLine) {
        return fail(
          [
            {
              severity: 'error',
              line: lineNum,
              field: 'Option line',
              message: 'Multiple "#" option lines found. Touchstone v1 allows exactly one option line.',
              suggestion: 'Remove duplicate "#" option lines.',
            },
          ],
          optionLine
        );
      }
      const optRes = parseOptionLine(codePart.slice(1), lineNum);
      if (!optRes.ok) {
        return fail(optRes.diagnostics, null);
      }
      optionLine = optRes.option;
      continue;
    }

    if (!optionLine) {
      return fail([
        {
          severity: 'error',
          line: lineNum,
          field: 'Option line',
          message: 'Data encountered before any Touchstone "#" option line.',
          suggestion: 'Add an option line such as "# MHz S MA R 50" above the numeric data.',
        },
      ]);
    }

    const parts = codePart.split(/\s+/).filter((p) => p.length > 0);
    for (const part of parts) {
      rawTokens.push({ token: part, line: lineNum });
    }
  }

  if (!optionLine) {
    return fail([
      {
        severity: 'error',
        field: 'Option line',
        message: 'Missing Touchstone "#" option line.',
        suggestion: 'Include an option line such as "# GHz S RI R 50" before the frequency records.',
      },
    ]);
  }

  if (rawTokens.length === 0) {
    return fail(
      [
        {
          severity: 'error',
          field: 'Dataset',
          message: 'Touchstone option line was valid, but the file contains no frequency data records.',
          suggestion: 'Add at least one complete 9-value record: frequency S11 S21 S12 S22.',
        },
      ],
      optionLine
    );
  }

  if (rawTokens.length % TWO_PORT_TOKENS_PER_RECORD !== 0) {
    const lastTok = rawTokens[rawTokens.length - 1];
    const remainder = rawTokens.length % TWO_PORT_TOKENS_PER_RECORD;
    diagnostics.push({
      severity: 'error',
      line: lastTok.line,
      field: 'Record completeness',
      message: `Incomplete two-port data record: found ${remainder} of 9 required numeric values (frequency, S11, S21, S12, S22).`,
      suggestion: 'Ensure every frequency point provides all 9 numeric values (4 complex S-parameter pairs).',
    });
    return fail([], optionLine);
  }

  const points: Array<{ frequencyHz: number; sParams: TwoPortSParameters }> = [];
  const seenFreqs = new Set<number>();
  let prevFreqHz: number | null = null;
  const recordCount = rawTokens.length / TWO_PORT_TOKENS_PER_RECORD;

  for (let r = 0; r < recordCount; r += 1) {
    const base = r * TWO_PORT_TOKENS_PER_RECORD;
    const recordLine = rawTokens[base].line;
    const nums: number[] = [];
    let tokenError = false;

    for (let k = 0; k < TWO_PORT_TOKENS_PER_RECORD; k += 1) {
      const entry = rawTokens[base + k];
      const parsed = Number(entry.token);
      if (!Number.isFinite(parsed)) {
        diagnostics.push({
          severity: 'error',
          line: entry.line,
          field: `Record ${r + 1}, value ${k + 1}`,
          message: `Invalid or non-finite numeric token "${entry.token}".`,
          suggestion: 'Replace invalid tokens with finite real numbers (standard decimal or scientific notation).',
        });
        tokenError = true;
      }
      nums.push(parsed);
    }

    if (tokenError) continue;

    const rawFreq = nums[0];
    if (rawFreq <= 0) {
      diagnostics.push({
        severity: 'error',
        line: recordLine,
        field: `Record ${r + 1} frequency`,
        message: `Invalid frequency value ${rawFreq} ${optionLine.frequencyUnit}. Frequencies must be strictly positive (> 0).`,
        suggestion: 'Remove DC (0) or negative frequency values, or use strictly positive sweep frequencies.',
      });
      continue;
    }

    const frequencyHz = rawFreq * optionLine.frequencyScaleHz;
    if (!Number.isFinite(frequencyHz)) {
      diagnostics.push({
        severity: 'error',
        line: recordLine,
        field: `Record ${r + 1} frequency`,
        message: `Converted frequency overflows IEEE double precision (${rawFreq} ${optionLine.frequencyUnit}).`,
      });
      continue;
    }

    if (seenFreqs.has(frequencyHz)) {
      diagnostics.push({
        severity: 'error',
        line: recordLine,
        field: `Record ${r + 1} frequency`,
        message: `Duplicate frequency point ${rawFreq} ${optionLine.frequencyUnit}.`,
        suggestion: 'Remove duplicate frequency rows so every point is unique.',
      });
      continue;
    }

    if (prevFreqHz !== null && frequencyHz <= prevFreqHz) {
      diagnostics.push({
        severity: 'error',
        line: recordLine,
        field: `Record ${r + 1} frequency`,
        message: `Non-increasing frequency ${rawFreq} ${optionLine.frequencyUnit} (must be strictly greater than previous point).`,
        suggestion: 'Sort frequency records in strictly ascending order. Touchstone noise-parameter blocks appended after a frequency drop are not supported here.',
      });
      continue;
    }

    // Touchstone v1 .s2p standard order: frequency S11 S21 S12 S22
    const s11Res = convertTouchstonePairToComplex(nums[1], nums[2], optionLine.format);
    const s21Res = convertTouchstonePairToComplex(nums[3], nums[4], optionLine.format);
    const s12Res = convertTouchstonePairToComplex(nums[5], nums[6], optionLine.format);
    const s22Res = convertTouchstonePairToComplex(nums[7], nums[8], optionLine.format);

    const pairChecks = [
      { label: 'S11', res: s11Res },
      { label: 'S21', res: s21Res },
      { label: 'S12', res: s12Res },
      { label: 'S22', res: s22Res },
    ];
    let pairFailed = false;
    for (const check of pairChecks) {
      if (!check.res.ok) {
        diagnostics.push({
          severity: 'error',
          line: recordLine,
          field: `Record ${r + 1} ${check.label}`,
          message: check.res.error,
        });
        pairFailed = true;
      }
    }
    if (pairFailed || !s11Res.ok || !s21Res.ok || !s12Res.ok || !s22Res.ok) {
      continue;
    }

    seenFreqs.add(frequencyHz);
    prevFreqHz = frequencyHz;
    points.push({
      frequencyHz,
      sParams: {
        s11: s11Res.value,
        s21: s21Res.value,
        s12: s12Res.value,
        s22: s22Res.value,
      },
    });
  }

  const hasErrors = diagnostics.some((d) => d.severity === 'error');
  if (hasErrors || points.length === 0) {
    if (points.length === 0 && !hasErrors) {
      diagnostics.push({
        severity: 'error',
        field: 'Dataset',
        message: 'No valid frequency records could be parsed from the file.',
      });
    }
    return fail([], optionLine);
  }

  const displayName = options.displayName?.trim() || stripS2PExtension(options.filename);
  const importedAtIso = options.importedAtIso ?? new Date().toISOString();

  // Build full TwoPortDataset using existing engine (computes metrics, ABCD, group delay, diagnostics)
  const tempDataset = buildTwoPortDataset({
    id: options.datasetId ?? `ts-${Date.now()}`,
    name: displayName,
    description: `Imported Touchstone v1 (.s2p) file "${options.filename}" (${optionLine.format}, ${optionLine.frequencyUnit}, R=${optionLine.referenceImpedanceOhm} Ω).`,
    referenceImpedanceOhm: optionLine.referenceImpedanceOhm,
    sourceKind: 'imported-touchstone',
    equationsNote: `Imported Touchstone v1 (.s2p) data — original option line: # ${optionLine.frequencyUnit} S ${optionLine.format} R ${optionLine.referenceImpedanceOhm}. Ordering: freq S11 S21 S12 S22.`,
    rawPoints: points,
  });

  const warningMessages = tempDataset.diagnostics.warnings;
  for (const w of warningMessages) {
    diagnostics.push({
      severity: 'warning',
      field: 'Analysis diagnostics',
      message: w,
    });
  }

  if (points.length === 1) {
    diagnostics.push({
      severity: 'warning',
      field: 'Group delay',
      message: 'Single-frequency dataset imported; group delay requires at least 2 frequency points.',
    });
  }

  const metadata: TouchstoneImportMetadata = {
    filename: options.filename,
    displayName,
    importedAtIso,
    originalFormat: optionLine.format,
    originalFrequencyUnit: optionLine.frequencyUnit,
    referenceImpedanceOhm: optionLine.referenceImpedanceOhm,
    pointCount: points.length,
    startHz: points[0].frequencyHz,
    stopHz: points[points.length - 1].frequencyHz,
    fileSizeBytes: options.fileSizeBytes,
    validationWarnings: diagnostics.filter((d) => d.severity === 'warning').map((d) => d.message),
  };

  const dataset: TwoPortDataset = {
    ...tempDataset,
    importedMetadata: metadata,
  };

  return {
    ok: true,
    filename: options.filename,
    option: optionLine,
    comments,
    points,
    metadata,
    dataset,
    diagnostics,
  };
}

// ── Touchstone v1 .s2p Exporter ──────────────────────────────────────

function formatTouchstoneNumber(value: number): string {
  if (Math.abs(value) < 1e-15) return '0';
  return Number(value.toPrecision(9)).toString();
}

/**
 * Exports a validated TwoPortDataset into standards-compliant Touchstone v1 `.s2p` format.
 * Preserves exact two-port ordering: `frequency S11 S21 S12 S22`.
 */
export function exportTouchstoneS2P(
  dataset: TwoPortDataset,
  options: TouchstoneExportOptions
): TouchstoneExportResult {
  const warnings: string[] = [];
  const filename = buildTouchstoneFilename(dataset.name);

  if (!dataset || dataset.points.length === 0) {
    return {
      ok: false,
      error: 'Cannot export an empty two-port dataset.',
      filename,
      content: '',
      warnings,
    };
  }
  if (!Number.isFinite(dataset.referenceImpedanceOhm) || dataset.referenceImpedanceOhm <= 0) {
    return {
      ok: false,
      error: 'Reference impedance Z0 must be a finite positive real resistance (> 0 Ω) to export Touchstone .s2p.',
      filename,
      content: '',
      warnings,
    };
  }
  if (!VALID_FORMATS.has(options.format)) {
    return {
      ok: false,
      error: `Unsupported export format "${options.format}". Use RI, MA, or DB.`,
      filename,
      content: '',
      warnings,
    };
  }

  const freqScale = FREQ_SCALE_BY_UNIT[options.frequencyUnit];
  if (!freqScale) {
    return {
      ok: false,
      error: `Unsupported frequency unit "${options.frequencyUnit}". Use Hz, kHz, MHz, or GHz.`,
      filename,
      content: '',
      warnings,
    };
  }

  let clampedZeroDbCount = 0;
  const dataLines: string[] = [];

  for (const pt of dataset.points) {
    const fScaled = pt.frequencyHz / freqScale;
    // Standard Touchstone v1 .s2p ordering: frequency S11 S21 S12 S22
    const p11 = convertComplexToTouchstonePair(pt.sParams.s11, options.format);
    const p21 = convertComplexToTouchstonePair(pt.sParams.s21, options.format);
    const p12 = convertComplexToTouchstonePair(pt.sParams.s12, options.format);
    const p22 = convertComplexToTouchstonePair(pt.sParams.s22, options.format);

    if (p11.clampedZeroDb || p21.clampedZeroDb || p12.clampedZeroDb || p22.clampedZeroDb) {
      clampedZeroDbCount += 1;
    }

    const row = [
      formatTouchstoneNumber(fScaled),
      formatTouchstoneNumber(p11.val1),
      formatTouchstoneNumber(p11.val2),
      formatTouchstoneNumber(p21.val1),
      formatTouchstoneNumber(p21.val2),
      formatTouchstoneNumber(p12.val1),
      formatTouchstoneNumber(p12.val2),
      formatTouchstoneNumber(p22.val1),
      formatTouchstoneNumber(p22.val2),
    ].join(' ');

    dataLines.push(row);
  }

  if (clampedZeroDbCount > 0) {
    warnings.push(
      `Clamped exact-zero S-parameter magnitudes to ${ZERO_DB_FLOOR} dB at ${clampedZeroDbCount} frequency point(s) so DB-format output remains finite.`
    );
  }

  const headerLines: string[] = [
    `! MogedLab Virtual Lab — Touchstone v1.0 (.s2p) Export`,
    `! Network: ${dataset.name}`,
    `! Source: ${dataset.sourceKind === 'imported-touchstone' ? 'Imported Touchstone Dataset' : dataset.sourceKind === 'custom-table' ? 'User-Supplied Table' : 'Idealized Analytical Model'}`,
    `! Reference Impedance: R = ${dataset.referenceImpedanceOhm} Ohm (equal real positive Z0 at both ports)`,
    `! Format: ${options.format} (${options.format === 'RI' ? 'Real, Imaginary' : options.format === 'MA' ? 'Magnitude, Angle deg' : 'dB Magnitude, Angle deg'})`,
    `! Exported: ${new Date().toISOString()}`,
  ];

  if (dataset.importedMetadata) {
    headerLines.push(`! Original file: ${dataset.importedMetadata.filename}`);
  }
  if (options.comments) {
    for (const c of options.comments) {
      headerLines.push(`! ${c.replace(/\r?\n/g, ' ')}`);
    }
  }
  if (clampedZeroDbCount > 0) {
    headerLines.push(`! Note: Exact-zero magnitudes represented as ${ZERO_DB_FLOOR} dB.`);
  }

  const optionStr = `# ${options.frequencyUnit} S ${options.format} R ${dataset.referenceImpedanceOhm}`;
  const columnHeader =
    options.format === 'RI'
      ? `! Freq(${options.frequencyUnit}) Re(S11) Im(S11) Re(S21) Im(S21) Re(S12) Im(S12) Re(S22) Im(S22)`
      : options.format === 'MA'
      ? `! Freq(${options.frequencyUnit}) |S11| Ang(S11) |S21| Ang(S21) |S12| Ang(S12) |S22| Ang(S22)`
      : `! Freq(${options.frequencyUnit}) dB(S11) Ang(S11) dB(S21) Ang(S21) dB(S12) Ang(S12) dB(S22) Ang(S22)`;

  const content = [...headerLines, optionStr, columnHeader, ...dataLines].join('\n') + '\n';
  return {
    ok: true,
    filename,
    content,
    warnings,
  };
}

/** Triggers a local browser `.s2p` file download without server/cloud storage. */
export function downloadTouchstoneS2P(filename: string, content: string): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.toLowerCase().endsWith('.s2p') ? filename : `${filename}.s2p`;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
