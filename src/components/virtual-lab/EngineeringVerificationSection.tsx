import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Play,
  Download,
  FileCode2,
  FileText,
  ShieldCheck,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import type {
  VerificationBenchmarkResult,
  VerificationDomain,
  VerificationMethodKind,
  VerificationStatus,
  VerificationSuiteId,
  VerificationSuiteResult,
} from '../../types/virtualLabVerification';
import type {
  MatchingNetworkCandidate,
  MatchingSweepConfig,
} from '../../types/virtualLabMatching';
import type { MatchingElementModelMap } from '../../types/virtualLabComponentModels';
import type { ToleranceAnalysisConfig } from '../../types/virtualLabTolerance';
import type { EnvironmentalRobustnessConfig } from '../../types/virtualLabEnvironmentalRobustness';
import type { RobustOptimizationConfig } from '../../types/virtualLabRobustOptimization';
import { runVerificationSuite } from '../../features/virtual-lab/verification/verificationEngine';
import {
  createRfAnalysisRecordV1,
  exportRfAnalysisRecordV1Json,
  formatVerificationReportHtml,
  formatVerificationReportJson,
} from '../../features/virtual-lab/verification/verificationRecords';

export interface EngineeringVerificationSectionProps {
  readonly activeCandidate?: MatchingNetworkCandidate | null;
  readonly sweepConfig?: MatchingSweepConfig;
  readonly modelMap?: MatchingElementModelMap;
  readonly physicalTempK?: number;
  readonly noiseAccountingMode?: 'component-thermal' | 'equivalent-noise-parameters' | 'none';
  readonly toleranceConfig?: ToleranceAnalysisConfig | null;
  readonly envConfig?: EnvironmentalRobustnessConfig | null;
  readonly robustConfig?: RobustOptimizationConfig | null;
}

const SUITE_OPTIONS: ReadonlyArray<{ id: VerificationSuiteId; label: string }> = [
  { id: 'all', label: 'All Verification Suites' },
  { id: 'independent-references', label: 'Independent Analytical References' },
  { id: 'cross-module-consistency', label: 'Cross-Module Consistency Checks' },
  { id: 'numerical-stability', label: 'Numerical Stability & Boundaries' },
];

const DOMAIN_OPTIONS: ReadonlyArray<{ id: VerificationDomain | 'all'; label: string }> = [
  { id: 'all', label: 'All Domains' },
  { id: 'impedance', label: 'Impedance' },
  { id: 'transmission-line', label: 'Transmission Line' },
  { id: 'two-port', label: 'Two-Port / ABCD' },
  { id: 'stability', label: 'Stability' },
  { id: 'gain', label: 'Gain' },
  { id: 'noise', label: 'Noise' },
  { id: 'matching', label: 'Matching' },
  { id: 'tolerance', label: 'Tolerance' },
  { id: 'environmental', label: 'Environmental' },
  { id: 'robust-optimization', label: 'Robust Optimization' },
  { id: 'touchstone', label: 'Touchstone' },
  { id: 'boundary', label: 'Boundaries' },
];

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function fmtScalar(v: number | null): string {
  if (v === null || Number.isNaN(v)) return '—';
  if (!Number.isFinite(v)) return v > 0 ? '+∞' : '−∞';
  if (v === 0) return '0';
  const abs = Math.abs(v);
  return abs >= 1e-4 && abs < 1e5 ? v.toFixed(6).replace(/\.?0+$/, '') : v.toExponential(3);
}

function methodBadgeLabel(kind: VerificationMethodKind): string {
  switch (kind) {
    case 'independent-reference':
      return 'Independent Reference';
    case 'cross-module-consistency':
      return 'Cross-Module Consistency';
    case 'numerical-stability':
      return 'Numerical Stability';
  }
}

function methodBadgeClass(kind: VerificationMethodKind): string {
  switch (kind) {
    case 'independent-reference':
      return 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
    case 'cross-module-consistency':
      return 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300';
    case 'numerical-stability':
      return 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300';
  }
}

function statusIcon(status: VerificationStatus) {
  if (status === 'pass') {
    return <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />;
  }
  if (status === 'fail') {
    return <XCircle className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400 shrink-0" aria-hidden="true" />;
  }
  return <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />;
}

export const EngineeringVerificationSection: React.FC<EngineeringVerificationSectionProps> = ({
  activeCandidate = null,
  sweepConfig,
  modelMap,
  physicalTempK = 290,
  noiseAccountingMode = 'component-thermal',
  toleranceConfig = null,
  envConfig = null,
  robustConfig = null,
}) => {
  const [suiteId, setSuiteId] = useState<VerificationSuiteId>('all');
  const [domainFilter, setDomainFilter] = useState<VerificationDomain | 'all'>('all');
  const [lastResult, setLastResult] = useState<VerificationSuiteResult | null>(null);
  const [expandedIds, setExpandedIds] = useState<ReadonlySet<string>>(new Set());

  const handleRun = (targetSuite: VerificationSuiteId, targetDomain: VerificationDomain | 'all') => {
    const res = runVerificationSuite({ suiteId: targetSuite, domainFilter: targetDomain });
    setLastResult(res);
  };

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const methodBreakdown = useMemo(() => {
    if (!lastResult) return null;
    const count = (kind: VerificationMethodKind) =>
      lastResult.results.filter((r) => r.methodKind === kind).length;
    return {
      independent: count('independent-reference'),
      consistency: count('cross-module-consistency'),
      boundary: count('numerical-stability'),
    };
  }, [lastResult]);

  const handleExportRecord = () => {
    const centerHz = activeCandidate?.centerFrequencyHz ?? 1e9;
    const record = createRfAnalysisRecordV1({
      analysisType: lastResult ? 'rf-benchmark-suite' : 'matching-synthesis',
      referenceImpedanceOhm: activeCandidate?.referenceImpedanceOhm ?? 50,
      frequencyConfig: {
        startHz: sweepConfig?.startHz ?? centerHz * 0.8,
        stopHz: sweepConfig?.stopHz ?? centerHz * 1.2,
        points: sweepConfig?.points ?? 21,
        spacing: sweepConfig?.spacing ?? 'linear',
        centerFrequencyHz: centerHz,
      },
      temperatureConfig: {
        physicalTempK,
        referenceTempK: 290,
        ...(envConfig
          ? {
              sweepStartC: envConfig.grid.tempStartC,
              sweepStopC: envConfig.grid.tempStopC,
              sweepPoints: envConfig.grid.tempPoints,
            }
          : {}),
      },
      noiseAccountingMode,
      seed: toleranceConfig?.seed ?? robustConfig?.budget.seed ?? null,
      samplingAssumptions: [
        ...(toleranceConfig ? [`Tolerance distribution sampling with seed=${toleranceConfig.seed}`] : []),
        'Compact reproducibility record: excludes large waveform, grid, and Monte Carlo arrays.',
      ],
      matchingDesignConfig: activeCandidate
        ? {
            id: activeCandidate.id,
            label: activeCandidate.label,
            topology: activeCandidate.topology,
            centerFrequencyHz: activeCandidate.centerFrequencyHz,
            sourceImpedance: activeCandidate.sourceImpedance,
            loadImpedance: activeCandidate.loadImpedance,
            elementCount: activeCandidate.elements.length,
          }
        : null,
      componentModelsConfig: modelMap ? { configuredElementCount: Object.keys(modelMap).length } : null,
      toleranceConfig: toleranceConfig
        ? {
            sampleCount: toleranceConfig.sampleCount,
            seed: toleranceConfig.seed,
            entryCount: toleranceConfig.entries.length,
          }
        : null,
      correlationConfig:
        envConfig && envConfig.correlationGroups.length > 0
          ? { groupCount: envConfig.correlationGroups.length }
          : null,
      optimizationConfig: robustConfig
        ? {
            scenarioMode: robustConfig.scenarioMode,
            objectiveKind: robustConfig.objectiveKind,
            maxIterations: robustConfig.budget.maxIterations,
            maxEvaluations: robustConfig.budget.maxEvaluations,
            seed: robustConfig.budget.seed,
          }
        : null,
      resultSummary: lastResult
        ? {
            status: lastResult.failCount > 0 ? 'fail' : lastResult.unavailableCount > 0 ? 'unavailable' : 'pass',
            metrics: {
              reportId: lastResult.reportId,
              suiteId: lastResult.suiteId,
              totalCount: lastResult.totalCount,
              passCount: lastResult.passCount,
              failCount: lastResult.failCount,
              unavailableCount: lastResult.unavailableCount,
            },
          }
        : {
            status: 'recorded',
            metrics: { note: 'Configuration exported prior to running verification suite.' },
          },
    });
    triggerDownload(
      `${record.recordId}.json`,
      exportRfAnalysisRecordV1Json(record),
      'application/json'
    );
  };

  return (
    <section
      className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-card)] p-2.5 space-y-2"
      aria-label="Engineering Verification and Benchmark Suite"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ml-text-primary)]">
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--ml-accent-primary)]" aria-hidden="true" />
            <span>Engineering Verification &amp; Reproducible Benchmarks</span>
          </div>
          <p className="text-[9.5px] text-[var(--ml-text-secondary)]">
            Separates standalone analytical references from cross-module consistency checks and numerical boundary tests. Internal software verification only — not external certification or lab measurement validation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => handleRun(suiteId, domainFilter)}
            className="inline-flex items-center gap-1 rounded border border-[var(--ml-accent-primary)] bg-[var(--ml-accent-primary)] px-2 py-1 text-[9.5px] font-semibold text-white hover:opacity-90 cursor-pointer"
          >
            <Play className="h-2.5 w-2.5" aria-hidden="true" />
            <span>Run Selected</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSuiteId('all');
              setDomainFilter('all');
              handleRun('all', 'all');
            }}
            className="inline-flex items-center gap-1 rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)] px-2 py-1 text-[9.5px] font-semibold text-[var(--ml-text-primary)] hover:opacity-90 cursor-pointer"
          >
            <Play className="h-2.5 w-2.5" aria-hidden="true" />
            <span>Run All</span>
          </button>
        </div>
      </div>

      {/* Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        <label className="flex flex-col gap-0.5 text-[9.5px] text-[var(--ml-text-secondary)]">
          <span>Benchmark Suite</span>
          <select
            value={suiteId}
            onChange={(e) => setSuiteId(e.target.value as VerificationSuiteId)}
            className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-input)] px-1.5 py-1 text-[10px] text-[var(--ml-text-primary)]"
          >
            {SUITE_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-0.5 text-[9.5px] text-[var(--ml-text-secondary)]">
          <span>Domain Filter</span>
          <select
            value={domainFilter}
            onChange={(e) => setDomainFilter(e.target.value as VerificationDomain | 'all')}
            className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-input)] px-1.5 py-1 text-[10px] text-[var(--ml-text-primary)]"
          >
            {DOMAIN_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Export bar */}
      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
        <button
          type="button"
          disabled={!lastResult}
          onClick={() => {
            if (!lastResult) return;
            triggerDownload(
              `${lastResult.reportId}.json`,
              formatVerificationReportJson(lastResult),
              'application/json'
            );
          }}
          className="inline-flex items-center gap-1 rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)] px-2 py-0.5 text-[9.5px] font-medium text-[var(--ml-text-primary)] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
        >
          <FileCode2 className="h-3 w-3" aria-hidden="true" />
          <span>Export JSON Report</span>
        </button>
        <button
          type="button"
          disabled={!lastResult}
          onClick={() => {
            if (!lastResult) return;
            triggerDownload(
              `${lastResult.reportId}.html`,
              formatVerificationReportHtml(lastResult),
              'text/html'
            );
          }}
          className="inline-flex items-center gap-1 rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)] px-2 py-0.5 text-[9.5px] font-medium text-[var(--ml-text-primary)] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
        >
          <FileText className="h-3 w-3" aria-hidden="true" />
          <span>Export HTML Report</span>
        </button>
        <button
          type="button"
          onClick={handleExportRecord}
          className="inline-flex items-center gap-1 rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)] px-2 py-0.5 text-[9.5px] font-medium text-[var(--ml-text-primary)] cursor-pointer"
        >
          <Download className="h-3 w-3" aria-hidden="true" />
          <span>Export Reproducibility Record (v1)</span>
        </button>
      </div>

      {/* Results Summary */}
      {lastResult ? (
        <div className="space-y-2 pt-1">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-center">
            <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/50 p-1.5">
              <div className="text-[9px] text-[var(--ml-text-secondary)]">Total Checks</div>
              <div className="text-[13px] font-semibold font-mono text-[var(--ml-text-primary)]">
                {lastResult.totalCount}
              </div>
            </div>
            <div className="rounded border border-emerald-500/30 bg-emerald-500/5 p-1.5">
              <div className="text-[9px] text-emerald-700 dark:text-emerald-300">Pass</div>
              <div className="text-[13px] font-semibold font-mono text-emerald-700 dark:text-emerald-300">
                {lastResult.passCount}
              </div>
            </div>
            <div className="rounded border border-rose-500/30 bg-rose-500/5 p-1.5">
              <div className="text-[9px] text-rose-700 dark:text-rose-300">Fail</div>
              <div className="text-[13px] font-semibold font-mono text-rose-700 dark:text-rose-300">
                {lastResult.failCount}
              </div>
            </div>
            <div className="rounded border border-amber-500/30 bg-amber-500/5 p-1.5">
              <div className="text-[9px] text-amber-700 dark:text-amber-300">Unavailable</div>
              <div className="text-[13px] font-semibold font-mono text-amber-700 dark:text-amber-300">
                {lastResult.unavailableCount}
              </div>
            </div>
          </div>

          {methodBreakdown && (
            <div className="text-[9px] text-[var(--ml-text-secondary)]">
              Independent references: <strong>{methodBreakdown.independent}</strong> · Cross-module consistency: <strong>{methodBreakdown.consistency}</strong> · Numerical boundaries: <strong>{methodBreakdown.boundary}</strong> · Unavailable checks are never counted as passing.
            </div>
          )}

          {/* Benchmark rows */}
          <div className="divide-y divide-[var(--ml-border-subtle)] rounded border border-[var(--ml-border-subtle)]">
            {lastResult.results.length === 0 ? (
              <div className="p-2 text-[10px] text-[var(--ml-text-secondary)]">
                No benchmark cases match the selected suite and domain filter.
              </div>
            ) : (
              lastResult.results.map((item: VerificationBenchmarkResult) => {
                const isOpen = expandedIds.has(item.id);
                return (
                  <div key={item.id} className="bg-[var(--ml-bg-card)]">
                    <button
                      type="button"
                      onClick={() => toggleExpand(item.id)}
                      className="w-full flex items-center justify-between gap-2 px-2 py-1.5 text-left hover:bg-[var(--ml-bg-subtle)]/40 cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        {isOpen ? (
                          <ChevronDown className="h-3 w-3 text-[var(--ml-text-secondary)] shrink-0" aria-hidden="true" />
                        ) : (
                          <ChevronRight className="h-3 w-3 text-[var(--ml-text-secondary)] shrink-0" aria-hidden="true" />
                        )}
                        {statusIcon(item.status)}
                        <span className="text-[9.5px] font-mono text-[var(--ml-text-secondary)] shrink-0">
                          {item.id}
                        </span>
                        <span className="text-[10px] font-medium text-[var(--ml-text-primary)] truncate">
                          {item.title}
                        </span>
                      </div>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[8.5px] font-semibold shrink-0 ${methodBadgeClass(item.methodKind)}`}
                      >
                        {methodBadgeLabel(item.methodKind)}
                      </span>
                    </button>

                    {isOpen && (
                      <div className="px-3 pb-2 pt-1 space-y-1.5 bg-[var(--ml-bg-subtle)]/20 text-[9.5px] text-[var(--ml-text-secondary)]">
                        <p>{item.description}</p>
                        <div>
                          <strong className="text-[var(--ml-text-primary)]">Inputs:</strong> {item.inputSummary}
                        </div>
                        <div>
                          <strong className="text-[var(--ml-text-primary)]">Derivation:</strong> {item.derivation}
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-[9px] border-collapse">
                            <thead>
                              <tr className="border-b border-[var(--ml-border-subtle)] text-left text-[var(--ml-text-primary)]">
                                <th className="py-0.5 pr-2">Metric</th>
                                <th className="py-0.5 pr-2">Unit</th>
                                <th className="py-0.5 pr-2 text-right">Actual</th>
                                <th className="py-0.5 pr-2 text-right">Expected</th>
                                <th className="py-0.5 pr-2 text-right">Abs Err</th>
                                <th className="py-0.5 pr-2 text-right">Rel Err</th>
                                <th className="py-0.5 pr-2">Tolerance</th>
                                <th className="py-0.5">Status</th>
                              </tr>
                            </thead>
                            <tbody>
                              {item.metrics.map((m, idx) => (
                                <tr key={idx} className="border-b border-[var(--ml-border-subtle)]/50">
                                  <td className="py-0.5 pr-2 text-[var(--ml-text-primary)]">{m.metric}</td>
                                  <td className="py-0.5 pr-2">{m.unit}</td>
                                  <td className="py-0.5 pr-2 text-right font-mono">{fmtScalar(m.actual)}</td>
                                  <td className="py-0.5 pr-2 text-right font-mono">{fmtScalar(m.expected)}</td>
                                  <td className="py-0.5 pr-2 text-right font-mono">{fmtScalar(m.absError)}</td>
                                  <td className="py-0.5 pr-2 text-right font-mono">
                                    {m.relError !== null ? `${(m.relError * 100).toExponential(1)}%` : '—'}
                                  </td>
                                  <td className="py-0.5 pr-2 font-mono">
                                    abs≤{m.tolerance.abs.toExponential(0)}, rel≤{m.tolerance.rel.toExponential(0)}
                                  </td>
                                  <td className="py-0.5 font-semibold uppercase">{m.status}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        {item.assumptions.length > 0 && (
                          <div>
                            <strong className="text-[var(--ml-text-primary)]">Assumptions:</strong>{' '}
                            {item.assumptions.join('; ')}
                          </div>
                        )}
                        {item.diagnostics.length > 0 && (
                          <div className="text-amber-700 dark:text-amber-300">
                            <strong>Diagnostics:</strong> {item.diagnostics.join(' | ')}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : (
        <div className="rounded border border-dashed border-[var(--ml-border-subtle)] p-2 text-[9.5px] text-[var(--ml-text-secondary)]">
          Click <strong>Run Selected</strong> or <strong>Run All</strong> to execute deterministic RF verification checks.
        </div>
      )}
    </section>
  );
};
