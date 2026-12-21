import { Fragment, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Download,
  Printer,
} from 'lucide-react';
import { analyzeMultiStageLink } from '../../features/virtual-lab/linkAnalysis';
import {
  analyzeSimulationNode,
  buildEngineeringReport,
} from '../../features/virtual-lab/measurementEngine';
import {
  downloadEngineeringReportCsv,
  printEngineeringReport,
} from '../../features/virtual-lab/reportExport';
import type { VirtualComponentInstance, VirtualConnection } from '../../types/virtualLab';
import type {
  MeasurementCategory,
  MeasurementQuality,
  TheoreticalComparison,
} from '../../types/virtualLabMeasurements';
import type { VirtualLabSimulationResult } from '../../types/virtualLabSimulation';
import { LinkAnalysisSection } from './LinkAnalysisSection';

interface MeasurementsAnalysisViewProps {
  simulationResult: VirtualLabSimulationResult;
  activeNodeId: string;
  components: readonly VirtualComponentInstance[];
  connections: readonly VirtualConnection[];
  experimentId?: string | null;
  experimentName?: string | null;
  extraComparisons?: TheoreticalComparison[];
  studentConclusion?: string;
}

const CATEGORY_OPTIONS: Array<{ id: 'all' | MeasurementCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'signal', label: 'Signal' },
  { id: 'physical-power', label: 'Physical Power' },
  { id: 'voltage-current', label: 'V & I' },
  { id: 'impedance', label: 'Impedance' },
  { id: 'matching', label: 'Matching' },
  { id: 'modulation', label: 'Modulation' },
  { id: 'spectrum', label: 'Spectrum' },
  { id: 'filter', label: 'Filter' },
  { id: 'link', label: 'Link' },
];

const QUALITY_BADGE_MAP: Record<MeasurementQuality, { label: string; className: string }> = {
  exact: {
    label: 'exact',
    className:
      'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  },
  precise: {
    label: 'precise',
    className:
      'border-[var(--ml-accent)]/35 bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)]',
  },
  approximate: {
    label: 'approx',
    className:
      'border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  },
  unavailable: {
    label: 'N/A',
    className:
      'border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] text-[var(--ml-text-muted)]',
  },
};

export function MeasurementsAnalysisView({
  simulationResult,
  activeNodeId,
  components,
  connections,
  experimentId = null,
  experimentName = null,
  extraComparisons = [],
  studentConclusion = '',
}: MeasurementsAnalysisViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'link-analysis' | MeasurementCategory>('all');
  const [selectedPathId, setSelectedPathId] = useState<string | null>(null);
  const [referenceNodeOverride, setReferenceNodeOverride] = useState<string>('auto');
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);

  const linkSummary = useMemo(
    () =>
      analyzeMultiStageLink({
        components,
        connections,
        simulationResult,
        selectedPathId,
      }),
    [components, connections, selectedPathId, simulationResult]
  );

  const analysis = useMemo(
    () =>
      analyzeSimulationNode(
        simulationResult,
        components,
        connections,
        activeNodeId,
        referenceNodeOverride === 'auto' ? null : referenceNodeOverride
      ),
    [activeNodeId, components, connections, referenceNodeOverride, simulationResult]
  );

  const otherNodes = useMemo(
    () =>
      simulationResult.nodeOrder
        .filter((id) => id !== activeNodeId)
        .map((id) => ({
          id,
          name: simulationResult.nodeOutputs[id]?.componentName ?? id,
        })),
    [activeNodeId, simulationResult]
  );

  const filteredMeasurements = useMemo(() => {
    if (!analysis) return [];
    if (categoryFilter === 'all') return analysis.measurements;
    return analysis.measurements.filter((m) => m.definition.category === categoryFilter);
  }, [analysis, categoryFilter]);

  const allComparisons = useMemo(() => {
    if (!analysis) return [];
    return [...analysis.comparisons, ...extraComparisons];
  }, [analysis, extraComparisons]);

  if (!analysis) {
    return (
      <div className="py-6 text-center text-xs text-[var(--ml-text-muted)]">
        No measurement data available for the selected node.
      </div>
    );
  }

  const handleExportCsv = () => {
    const report = buildEngineeringReport({
      simulation: simulationResult,
      components,
      analysis,
      experimentId,
      experimentName,
      extraComparisons,
      linkSummary: linkSummary.selectedPath ? linkSummary : null,
      studentConclusion,
    });
    downloadEngineeringReportCsv(report);
  };

  const handlePrintReport = () => {
    const report = buildEngineeringReport({
      simulation: simulationResult,
      components,
      analysis,
      experimentId,
      experimentName,
      extraComparisons,
      linkSummary: linkSummary.selectedPath ? linkSummary : null,
      studentConclusion,
    });
    printEngineeringReport(report);
  };

  return (
    <div className="space-y-2.5 text-xs">
      {/* Compact toolbar: category filter + stage reference + report export */}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/60 px-2 py-1.5">
        <div
          role="group"
          aria-label="Measurement category filter"
          className="flex flex-wrap items-center gap-1"
        >
          {CATEGORY_OPTIONS.map((opt) => {
            const active = categoryFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => setCategoryFilter(opt.id)}
                className={`inline-flex min-h-[24px] items-center rounded border px-2 text-[10.5px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)] font-semibold'
                    : 'border-transparent text-[var(--ml-text-muted)] hover:bg-[var(--ml-bg-surface)] hover:text-[var(--ml-text-primary)]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
          <button
            type="button"
            aria-pressed={categoryFilter === 'link-analysis'}
            onClick={() => setCategoryFilter('link-analysis')}
            className={`inline-flex min-h-[24px] items-center rounded border px-2 text-[10.5px] font-medium transition-colors cursor-pointer ${
              categoryFilter === 'link-analysis'
                ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)] font-semibold'
                : 'border-transparent text-[var(--ml-text-muted)] hover:bg-[var(--ml-bg-surface)] hover:text-[var(--ml-text-primary)]'
            }`}
          >
            Link Analysis
          </button>
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          {otherNodes.length > 0 && (
            <label className="inline-flex items-center gap-1 text-[10.5px] text-[var(--ml-text-muted)]">
              <span className="hidden sm:inline font-medium">Compare vs</span>
              <select
                aria-label="Reference stage for link comparison"
                value={referenceNodeOverride}
                onChange={(e) => setReferenceNodeOverride(e.target.value)}
                className="ml-select !min-h-[24px] !py-0 !pl-1.5 !pr-5 !text-[10.5px] !rounded max-w-[140px]"
              >
                <option value="auto">Auto upstream</option>
                {otherNodes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          <button
            type="button"
            onClick={handleExportCsv}
            title="Export measurements and parameters as CSV"
            className="inline-flex min-h-[24px] items-center gap-1 rounded border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-2 text-[10.5px] font-medium text-[var(--ml-text-body)] hover:border-[var(--ml-accent)] hover:text-[var(--ml-accent-text)] cursor-pointer"
          >
            <Download className="h-3 w-3" aria-hidden="true" />
            <span>CSV</span>
          </button>

          <button
            type="button"
            onClick={handlePrintReport}
            title="Open printable engineering report"
            className="inline-flex min-h-[24px] items-center gap-1 rounded border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-2 text-[10.5px] font-medium text-[var(--ml-text-body)] hover:border-[var(--ml-accent)] hover:text-[var(--ml-accent-text)] cursor-pointer"
          >
            <Printer className="h-3 w-3" aria-hidden="true" />
            <span className="hidden sm:inline">Report</span>
          </button>
        </div>
      </div>

      {/* Dedicated Multi-Stage Link Analysis View */}
      {categoryFilter === 'link-analysis' ? (
        <LinkAnalysisSection
          summary={linkSummary}
          onSelectPath={setSelectedPathId}
        />
      ) : (
        <>
      {/* Basis header */}
      <p className="text-[10.5px] text-[var(--ml-text-muted)]">
        <strong className="text-[var(--ml-text-primary)]">{analysis.nodeName}</strong> · fs ={' '}
        {simulationResult.config.sampleRateHz} Hz · N = {simulationResult.config.sampleCount} · Δf ={' '}
        {simulationResult.config.dfHz.toFixed(2)} Hz ·{' '}
        {analysis.physicalPower
          ? `Normalized power in V²; physical power at R = ${analysis.physicalPower.impedanceOhm} Ω (${analysis.physicalPower.impedanceRole}).`
          : 'Normalized power (V², no load impedance assumed).'}
      </p>

      {/* Physical Power, Thevenin & Matching summary card when impedance is configured */}
      {(analysis.physicalPower || analysis.theveninTransfer || analysis.matching) &&
        (categoryFilter === 'all' ||
          categoryFilter === 'physical-power' ||
          categoryFilter === 'voltage-current' ||
          categoryFilter === 'impedance' ||
          categoryFilter === 'matching') && (
          <div className="rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-plot)] px-2.5 py-2 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[var(--ml-text-primary)]">
              <span>Physical Impedance, Power &amp; Matching</span>
              <span className="font-mono text-[10.5px] font-normal text-[var(--ml-text-muted)]">
                Real resistance only (X = 0)
              </span>
            </div>

            {analysis.physicalPower && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[10.5px] tabular-nums">
                <div>
                  <span className="text-[var(--ml-text-muted)]">P ({analysis.physicalPower.impedanceOhm} Ω): </span>
                  <strong>{analysis.physicalPower.powerW.toFixed(6)} W</strong>
                </div>
                <div>
                  <span className="text-[var(--ml-text-muted)]">dBm: </span>
                  <strong>
                    {analysis.physicalPower.powerDbm !== null
                      ? `${analysis.physicalPower.powerDbm.toFixed(2)} dBm`
                      : '−∞'}
                  </strong>
                </div>
                <div>
                  <span className="text-[var(--ml-text-muted)]">dBW: </span>
                  <strong>
                    {analysis.physicalPower.powerDbw !== null
                      ? `${analysis.physicalPower.powerDbw.toFixed(2)} dBW`
                      : '−∞'}
                  </strong>
                </div>
                <div>
                  <span className="text-[var(--ml-text-muted)]">I_rms: </span>
                  <strong>{analysis.physicalPower.rmsCurrentA.toFixed(5)} A</strong>
                </div>
              </div>
            )}

            {analysis.theveninTransfer && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 border-t border-[var(--ml-border-subtle)] pt-1.5 font-mono text-[10.5px] tabular-nums">
                <div>
                  <span className="text-[var(--ml-text-muted)]">Thevenin V_L: </span>
                  <strong>{analysis.theveninTransfer.loadVoltageVrms.toFixed(4)} Vrms</strong>
                </div>
                <div>
                  <span className="text-[var(--ml-text-muted)]">P_L: </span>
                  <strong>{analysis.theveninTransfer.loadPowerW.toFixed(6)} W</strong>
                </div>
                <div>
                  <span className="text-[var(--ml-text-muted)]">Transfer: </span>
                  <strong>
                    {analysis.theveninTransfer.isMaximumPowerTransfer
                      ? 'Max power (RL = Rs)'
                      : `${(analysis.theveninTransfer.powerTransferEfficiency * 100).toFixed(1)}% of Pmax`}
                  </strong>
                </div>
              </div>
            )}

            {analysis.matching && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 border-t border-[var(--ml-border-subtle)] pt-1.5 font-mono text-[10.5px] tabular-nums">
                <div>
                  <span className="text-[var(--ml-text-muted)]">Γ: </span>
                  <strong>{analysis.matching.reflectionCoefficient.toFixed(4)}</strong>
                </div>
                <div>
                  <span className="text-[var(--ml-text-muted)]">RL: </span>
                  <strong>
                    {analysis.matching.isMatched
                      ? '∞ (matched)'
                      : `${analysis.matching.returnLossDb.toFixed(2)} dB`}
                  </strong>
                </div>
                <div>
                  <span className="text-[var(--ml-text-muted)]">ML: </span>
                  <strong>{analysis.matching.mismatchLossDb.toFixed(3)} dB</strong>
                </div>
                <div>
                  <span className="text-[var(--ml-text-muted)]">VSWR: </span>
                  <strong>
                    {Number.isFinite(analysis.matching.vswr)
                      ? analysis.matching.vswr.toFixed(3)
                      : '∞'}
                  </strong>
                </div>
              </div>
            )}
          </div>
        )}

      {/* Modulation breakdown strip when applicable */}
      {analysis.modulation && (categoryFilter === 'all' || categoryFilter === 'modulation') && (
        <div className="rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-plot)] px-2.5 py-2 space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[var(--ml-text-primary)]">
            <span>
              {analysis.modulation.scheme === 'conventional-am'
                ? 'Conventional AM (DSB-LC) Analysis'
                : analysis.modulation.scheme === 'dsb-sc'
                ? 'DSB-SC Modulation Analysis'
                : analysis.modulation.scheme === 'ssb'
                ? `SSB (${analysis.modulation.targetSideband.toUpperCase()}) Analysis`
                : 'FM Modulation Analysis'}
            </span>
            <span className="font-mono text-[10.5px] font-normal text-[var(--ml-text-muted)]">
              fc = {analysis.modulation.carrierFreqHz.toFixed(1)} Hz
            </span>
          </div>

          {analysis.modulation.scheme === 'conventional-am' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[10.5px] tabular-nums">
              <div>
                <span className="text-[var(--ml-text-muted)]">Pc: </span>
                <strong>{analysis.modulation.carrierPowerV2.toFixed(4)} V²</strong>
              </div>
              <div>
                <span className="text-[var(--ml-text-muted)]">P_USB / P_LSB: </span>
                <strong>
                  {analysis.modulation.usbPowerV2.toFixed(4)} / {analysis.modulation.lsbPowerV2.toFixed(4)}
                </strong>
              </div>
              <div>
                <span className="text-[var(--ml-text-muted)]">Pt: </span>
                <strong>{analysis.modulation.totalTransmittedPowerV2.toFixed(4)} V²</strong>
              </div>
              <div>
                <span className="text-[var(--ml-text-muted)]">η meas: </span>
                <strong>
                  {analysis.modulation.measuredEfficiencyPct !== null
                    ? `${analysis.modulation.measuredEfficiencyPct.toFixed(1)}%`
                    : '—'}
                </strong>
              </div>
            </div>
          )}

          {analysis.modulation.scheme === 'dsb-sc' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono text-[10.5px] tabular-nums">
              <div>
                <span className="text-[var(--ml-text-muted)]">Carrier supp.: </span>
                <strong>
                  {analysis.modulation.carrierSuppressionDb !== null
                    ? `${analysis.modulation.carrierSuppressionDb.toFixed(1)} dB`
                    : '—'}
                </strong>
              </div>
              <div>
                <span className="text-[var(--ml-text-muted)]">P_sb: </span>
                <strong>{analysis.modulation.totalSidebandPowerV2.toFixed(4)} V²</strong>
              </div>
              <div>
                <span className="text-[var(--ml-text-muted)]">Recovery r: </span>
                <strong>
                  {analysis.modulation.coherentRecoveryCorrelation !== null
                    ? analysis.modulation.coherentRecoveryCorrelation.toFixed(3)
                    : '—'}
                </strong>
              </div>
            </div>
          )}

          {analysis.modulation.scheme === 'ssb' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono text-[10.5px] tabular-nums">
              <div>
                <span className="text-[var(--ml-text-muted)]">Rejection: </span>
                <strong>
                  {analysis.modulation.unwantedSidebandRejectionDb !== null
                    ? `${analysis.modulation.unwantedSidebandRejectionDb.toFixed(1)} dB`
                    : '—'}
                </strong>
              </div>
              <div>
                <span className="text-[var(--ml-text-muted)]">P_des: </span>
                <strong>{analysis.modulation.desiredSidebandPowerV2.toFixed(4)} V²</strong>
              </div>
              <div>
                <span className="text-[var(--ml-text-muted)]">OBW: </span>
                <strong>{analysis.modulation.occupiedBandwidthHz.toFixed(1)} Hz</strong>
              </div>
            </div>
          )}

          {analysis.modulation.scheme === 'fm' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[10.5px] tabular-nums">
              <div>
                <span className="text-[var(--ml-text-muted)]">Δf: </span>
                <strong>
                  {analysis.modulation.measuredPeakDeviationHz !== null
                    ? `${analysis.modulation.measuredPeakDeviationHz.toFixed(1)} Hz`
                    : '—'}
                </strong>
              </div>
              <div>
                <span className="text-[var(--ml-text-muted)]">β: </span>
                <strong>
                  {analysis.modulation.modulationIndexBeta !== null
                    ? analysis.modulation.modulationIndexBeta.toFixed(2)
                    : '—'}
                </strong>
              </div>
              <div>
                <span className="text-[var(--ml-text-muted)]">Carson BW: </span>
                <strong>
                  {analysis.modulation.carsonBandwidthHz !== null
                    ? `${Math.round(analysis.modulation.carsonBandwidthHz)} Hz`
                    : '—'}
                </strong>
              </div>
              <div>
                <span className="text-[var(--ml-text-muted)]">Env. ripple: </span>
                <strong>
                  {analysis.modulation.envelopeRipplePct !== null
                    ? `${analysis.modulation.envelopeRipplePct.toFixed(2)}%`
                    : '—'}
                </strong>
              </div>
            </div>
          )}

          <p className="text-[10px] text-[var(--ml-text-muted)]">{analysis.modulation.assumptions}</p>
        </div>
      )}

      {/* Stage / Link summary strip */}
      {analysis.link && (categoryFilter === 'all' || categoryFilter === 'link') && (
        <div className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-plot)] px-2.5 py-2 space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-[var(--ml-text-primary)]">
              Stage Link Comparison
              {analysis.link.referenceNodeName ? ` (${analysis.link.referenceNodeName} → ${analysis.link.targetNodeName})` : ''}
            </span>
            <span className="font-mono text-[10.5px] text-[var(--ml-accent-text)]">
              {analysis.link.qualitySummary}
            </span>
          </div>
          {analysis.link.available ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[10.5px] tabular-nums">
              <div>
                <span className="text-[var(--ml-text-muted)]">RMS in→out: </span>
                <strong>
                  {analysis.link.inputRmsV?.toFixed(3)} → {analysis.link.outputRmsV?.toFixed(3)} V
                </strong>
              </div>
              <div>
                <span className="text-[var(--ml-text-muted)]">Gv (20 log₁₀): </span>
                <strong>
                  {analysis.link.voltageGainDb !== null
                    ? `${analysis.link.voltageGainDb >= 0 ? '+' : ''}${analysis.link.voltageGainDb.toFixed(2)} dB`
                    : '—'}
                </strong>
              </div>
              <div>
                <span className="text-[var(--ml-text-muted)]">Gp (10 log₁₀): </span>
                <strong>
                  {analysis.link.powerRatioDb !== null
                    ? `${analysis.link.powerRatioDb >= 0 ? '+' : ''}${analysis.link.powerRatioDb.toFixed(2)} dB`
                    : '—'}
                </strong>
              </div>
              <div>
                <span className="text-[var(--ml-text-muted)]">ΔSNR: </span>
                <strong>
                  {analysis.link.snrChangeDb !== null
                    ? `${analysis.link.snrChangeDb >= 0 ? '+' : ''}${analysis.link.snrChangeDb.toFixed(1)} dB`
                    : '—'}
                </strong>
              </div>
            </div>
          ) : (
            <p className="text-[10.5px] text-[var(--ml-text-muted)]">
              {analysis.link.unavailableReason}
            </p>
          )}
        </div>
      )}

      {/* Filter tone-response strip */}
      {analysis.filter &&
        analysis.filter.toneMeasurements.length > 0 &&
        (categoryFilter === 'all' || categoryFilter === 'filter') && (
          <div className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-plot)] px-2.5 py-2 space-y-1">
            <div className="text-[11px] font-semibold text-[var(--ml-text-primary)]">
              Filter Tone Attenuation (Order-{analysis.filter.order} {analysis.filter.filterType})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[380px] border-collapse text-left font-mono text-[10.5px]">
                <thead>
                  <tr className="border-b border-[var(--ml-border-subtle)] text-[var(--ml-text-muted)]">
                    <th className="py-1 pr-2">Freq (Hz)</th>
                    <th className="py-1 pr-2">Region</th>
                    <th className="py-1 pr-2">Measured (dB)</th>
                    <th className="py-1">Theory (dB)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ml-border-subtle)] tabular-nums">
                  {analysis.filter.toneMeasurements.map((t) => (
                    <tr key={t.freqHz}>
                      <td className="py-0.5 pr-2">{t.freqHz.toFixed(1)}</td>
                      <td className="py-0.5 pr-2 font-sans text-[var(--ml-text-muted)]">{t.region}</td>
                      <td className="py-0.5 pr-2 font-semibold">{t.measuredGainDb.toFixed(2)}</td>
                      <td className="py-0.5 text-[var(--ml-text-muted)]">
                        {t.theoreticalGainDb !== null ? t.theoreticalGainDb.toFixed(2) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

      {/* Expandable Categorized Measurements Table */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[480px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[var(--ml-border)] text-[var(--ml-text-muted)]">
              <th className="py-1 pr-2 font-medium w-6">
                <span className="sr-only">Expand</span>
              </th>
              <th className="py-1 pr-3 font-medium">Metric</th>
              <th className="py-1 pr-3 font-medium">Value</th>
              <th className="py-1 pr-3 font-medium">Unit</th>
              <th className="py-1 pr-3 font-medium">Quality</th>
              <th className="py-1 font-medium">Basis</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--ml-border-subtle)]">
            {filteredMeasurements.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  className="py-4 text-center text-[11px] text-[var(--ml-text-muted)]"
                >
                  {categoryFilter === 'physical-power' ||
                  categoryFilter === 'voltage-current' ||
                  categoryFilter === 'impedance' ||
                  categoryFilter === 'matching'
                    ? 'No physical impedance configured on this node. Select a supported source, channel, or instrument and set R (Ω) in the Properties Panel to enable physical power, current, and matching metrics (no default 50 Ω is assumed).'
                    : 'No measurements available in this category for the selected node.'}
                </td>
              </tr>
            )}
            {filteredMeasurements.map((m) => {
              const isOpen = expandedRowId === m.id;
              const badge = QUALITY_BADGE_MAP[m.quality];
              return (
                <Fragment key={m.id}>
                  <tr
                    className="hover:bg-[var(--ml-bg-subtle)]/40 transition-colors"
                  >
                    <td className="py-1 pr-1">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-label={`${isOpen ? 'Hide' : 'Show'} technical details for ${m.definition.displayName}`}
                        onClick={() => setExpandedRowId(isOpen ? null : m.id)}
                        className="inline-flex h-5 w-5 items-center justify-center rounded text-[var(--ml-text-muted)] hover:text-[var(--ml-text-primary)] cursor-pointer"
                      >
                        {isOpen ? (
                          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </td>
                    <td className="py-1 pr-3 font-medium text-[var(--ml-text-secondary)]">
                      {m.definition.displayName}
                    </td>
                    <td className="py-1 pr-3 font-mono font-semibold tabular-nums text-[var(--ml-text-primary)]">
                      {m.formattedValue}
                    </td>
                    <td className="py-1 pr-3 font-mono text-[var(--ml-text-muted)]">{m.unit}</td>
                    <td className="py-1 pr-3">
                      <span
                        className={`inline-flex items-center rounded border px-1.5 py-0 font-mono text-[9.5px] font-semibold ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    </td>
                    <td className="py-1 text-[11px] text-[var(--ml-text-muted)]">{m.basis}</td>
                  </tr>
                  {isOpen && (
                    <tr className="bg-[var(--ml-bg-subtle)]/50">
                      <td colSpan={6} className="px-6 py-2 text-[10.5px] space-y-1">
                        <div>
                          <span className="font-semibold text-[var(--ml-text-primary)]">Formula: </span>
                          <code className="font-mono text-[var(--ml-accent-text)]">
                            {m.definition.formula}
                          </code>
                        </div>
                        <div>
                          <span className="font-semibold text-[var(--ml-text-primary)]">Validity: </span>
                          <span className="text-[var(--ml-text-body)]">
                            {m.definition.validityConditions}
                          </span>
                        </div>
                        <div>
                          <span className="font-semibold text-[var(--ml-text-primary)]">Limitations: </span>
                          <span className="text-[var(--ml-text-muted)]">
                            {m.definition.limitations}
                          </span>
                        </div>
                        {m.warning && (
                          <div className="text-amber-700 dark:text-amber-300 font-medium">
                            Warning: {m.warning}
                          </div>
                        )}
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Theoretical Comparisons (if any) */}
      {allComparisons.length > 0 && categoryFilter === 'all' && (
        <div className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-plot)] px-2.5 py-2 space-y-1">
          <div className="text-[11px] font-semibold text-[var(--ml-text-primary)]">
            Theoretical vs Numerical Comparisons
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[460px] border-collapse text-left font-mono text-[10.5px]">
              <thead>
                <tr className="border-b border-[var(--ml-border-subtle)] text-[var(--ml-text-muted)]">
                  <th className="py-1 pr-2 font-sans font-medium">Parameter</th>
                  <th className="py-1 pr-2">Theory</th>
                  <th className="py-1 pr-2">Measured</th>
                  <th className="py-1 pr-2">Δ Diff</th>
                  <th className="py-1 pr-2">Rel Err</th>
                  <th className="py-1 font-sans">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ml-border-subtle)] tabular-nums">
                {allComparisons.map((c) => (
                  <tr key={c.id}>
                    <td className="py-0.5 pr-2 font-sans font-medium text-[var(--ml-text-secondary)]">
                      {c.label}
                    </td>
                    <td className="py-0.5 pr-2">
                      {c.theoreticalValue !== null ? `${c.theoreticalValue.toFixed(3)} ${c.unit}` : '—'}
                    </td>
                    <td className="py-0.5 pr-2 font-semibold">
                      {c.measuredValue !== null ? `${c.measuredValue.toFixed(3)} ${c.unit}` : '—'}
                    </td>
                    <td className="py-0.5 pr-2">
                      {c.absoluteDiff !== null ? `${c.absoluteDiff >= 0 ? '+' : ''}${c.absoluteDiff.toFixed(3)}` : '—'}
                    </td>
                    <td className="py-0.5 pr-2">
                      {c.relativeErrorPct !== null ? `${c.relativeErrorPct.toFixed(1)}%` : '—'}
                    </td>
                    <td
                      className={`py-0.5 font-sans font-semibold ${
                        c.status === 'match'
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : c.status === 'deviation'
                          ? 'text-amber-700 dark:text-amber-300'
                          : 'text-[var(--ml-text-muted)]'
                      }`}
                    >
                      {c.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Warnings & Approximation Notes */}
      {analysis.warnings.length > 0 && (
        <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-2 space-y-1">
          <div className="flex items-center gap-1.5 text-[10.5px] font-semibold text-amber-800 dark:text-amber-200">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Measurement Diagnostics &amp; Limitations</span>
          </div>
          <ul className="space-y-0.5 text-[10.5px] text-amber-900 dark:text-amber-100 list-disc list-inside">
            {analysis.warnings.slice(0, 5).map((w, idx) => (
              <li key={idx}>{w}</li>
            ))}
          </ul>
        </div>
      )}
        </>
      )}
    </div>
  );
}
