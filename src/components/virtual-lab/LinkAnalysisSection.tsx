import { Fragment, useEffect, useState } from 'react';
import { Activity, AlertTriangle, ArrowRight, GitBranch, Layers } from 'lucide-react';
import type {
  CommunicationLinkStage,
  LinkBottleneckFinding,
  LinkPerformanceSummary,
} from '../../types/virtualLabLinkAnalysis';

interface LinkAnalysisSectionProps {
  summary: LinkPerformanceSummary;
  onSelectPath: (pathId: string) => void;
}

const SEVERITY_STYLES: Record<LinkBottleneckFinding['severity'], string> = {
  high: 'border-rose-500/40 bg-rose-500/8 text-rose-800 dark:text-rose-200',
  medium: 'border-amber-500/40 bg-amber-500/8 text-amber-800 dark:text-amber-200',
  info: 'border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] text-[var(--ml-text-secondary)]',
};

const CONFIDENCE_LABELS: Record<LinkBottleneckFinding['confidence'], string> = {
  exact: 'exact',
  approximate: 'approx',
  guidance: 'guidance',
};

export function LinkAnalysisSection({ summary, onSelectPath }: LinkAnalysisSectionProps) {
  const [selectedStageId, setSelectedStageId] = useState<string | null>(
    summary.stages[0]?.id ?? null
  );

  useEffect(() => {
    if (!summary.stages.some((s) => s.id === selectedStageId)) {
      setSelectedStageId(summary.stages[0]?.id ?? null);
    }
  }, [selectedStageId, summary.stages]);

  const selectedStage: CommunicationLinkStage | null =
    summary.stages.find((s) => s.id === selectedStageId) ?? summary.stages[0] ?? null;

  if (!summary.selectedPath) {
    return (
      <div className="rounded-lg border border-dashed border-[var(--ml-border-strong)] bg-[var(--ml-bg-plot)] px-4 py-6 text-center space-y-1.5">
        <GitBranch className="mx-auto h-5 w-5 text-[var(--ml-text-muted)]" aria-hidden="true" />
        <p className="text-xs font-semibold text-[var(--ml-text-primary)]">
          No connected signal path found
        </p>
        <p className="text-[11px] text-[var(--ml-text-muted)]">
          Connect a source through one or more stages to an output or instrument to inspect end-to-end link performance.
        </p>
      </div>
    );
  }

  const { selectedPath, budget } = summary;

  return (
    <div className="space-y-3 text-xs">
      {/* Path selector when multiple valid paths exist (never silently pick one) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)]/70 px-2.5 py-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <GitBranch className="h-3.5 w-3.5 shrink-0 text-[var(--ml-accent-text)]" aria-hidden="true" />
          <span className="font-semibold text-[var(--ml-text-primary)]">
            {summary.requiresPathSelection
              ? `Select Signal Path (${summary.availablePaths.length} found)`
              : 'Active Signal Path'}
          </span>
        </div>

        {summary.availablePaths.length > 1 ? (
          <select
            aria-label="Select communication signal path to analyze"
            value={selectedPath.id}
            onChange={(e) => onSelectPath(e.target.value)}
            className="ml-select !min-h-[26px] !py-0.5 !pl-2 !pr-6 !text-[11px] !rounded max-w-full sm:max-w-[380px]"
          >
            {summary.availablePaths.map((p, idx) => (
              <option key={p.id} value={p.id}>
                Path {idx + 1}: {p.label} ({p.stageCount} stage{p.stageCount === 1 ? '' : 's'})
              </option>
            ))}
          </select>
        ) : (
          <span className="font-mono text-[10.5px] text-[var(--ml-text-muted)]">
            {selectedPath.stageCount} stage{selectedPath.stageCount === 1 ? '' : 's'}
            {selectedPath.containsMultiInputStage ? ' · multi-input' : ''}
            {selectedPath.containsBranching ? ' · branched' : ''}
          </span>
        )}
      </div>

      {/* A. Link Overview — visual ordered chain */}
      <div className="rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-plot)] px-2.5 py-2 space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[var(--ml-text-primary)]">
          <span className="inline-flex items-center gap-1.5">
            <Layers className="h-3.5 w-3.5 text-[var(--ml-accent-text)]" aria-hidden="true" />
            Link Overview
          </span>
          <span className="font-mono text-[10px] font-normal text-[var(--ml-text-muted)]">
            {selectedPath.isComplete ? 'Complete path' : 'Partial path'}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 py-0.5">
          {selectedPath.nodeNames.map((name, idx) => {
            const stageEndingHere = idx > 0 ? summary.stages[idx - 1] : null;
            const isSelected = stageEndingHere && stageEndingHere.id === selectedStage?.id;
            return (
              <Fragment key={`${selectedPath.componentIds[idx]}-${idx}`}>
                {idx > 0 && (
                  <ArrowRight className="h-3 w-3 shrink-0 text-[var(--ml-text-muted)]" aria-hidden="true" />
                )}
                {stageEndingHere ? (
                  <button
                    type="button"
                    onClick={() => setSelectedStageId(stageEndingHere.id)}
                    className={`rounded-md border px-2 py-1 text-[10.5px] font-medium transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)] font-semibold'
                        : 'border-[var(--ml-border)] bg-[var(--ml-bg-surface)] text-[var(--ml-text-primary)] hover:border-[var(--ml-accent)]'
                    }`}
                  >
                    {name}
                  </button>
                ) : (
                  <span className="rounded-md border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)] px-2 py-1 text-[10.5px] font-semibold text-[var(--ml-text-primary)]">
                    {name}
                  </span>
                )}
              </Fragment>
            );
          })}
        </div>
      </div>

      {/* B. Stage Performance Table */}
      <div className="rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] overflow-hidden">
        <div className="border-b border-[var(--ml-border-subtle)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--ml-text-primary)]">
          Stage Performance Table
          <span className="ml-2 font-normal text-[10.5px] text-[var(--ml-text-muted)]">
            (Select a row to inspect)
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] border-collapse text-left text-[11px]">
            <thead>
              <tr className="border-b border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/50 text-[var(--ml-text-muted)]">
                <th className="py-1.5 pl-2.5 pr-2 font-medium">#</th>
                <th className="py-1.5 pr-2 font-medium">Stage Transition</th>
                <th className="py-1.5 pr-2 font-medium text-right">V_in (Vrms)</th>
                <th className="py-1.5 pr-2 font-medium text-right">V_out (Vrms)</th>
                <th className="py-1.5 pr-2 font-medium text-right">Gv (dB)</th>
                <th className="py-1.5 pr-2 font-medium text-right">ΔSNR (dB)</th>
                <th className="py-1.5 pr-2.5 font-medium">Class</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ml-border-subtle)] font-mono tabular-nums">
              {summary.stages.map((st) => {
                const m = st.metrics;
                const active = st.id === selectedStage?.id;
                return (
                  <tr
                    key={st.id}
                    onClick={() => setSelectedStageId(st.id)}
                    className={`cursor-pointer transition-colors ${
                      active
                        ? 'bg-[var(--ml-accent-soft)]/70'
                        : 'hover:bg-[var(--ml-bg-subtle)]/40'
                    }`}
                  >
                    <td className="py-1.5 pl-2.5 pr-2 text-[var(--ml-text-muted)]">{st.index + 1}</td>
                    <td className="py-1.5 pr-2 font-sans text-[var(--ml-text-primary)]">
                      <span className="text-[var(--ml-text-muted)]">{st.sourceComponentName} → </span>
                      <span className="font-semibold">{st.targetComponentName}</span>
                    </td>
                    <td className="py-1.5 pr-2 text-right">
                      {m.inputRmsV !== null ? m.inputRmsV.toFixed(4) : '—'}
                    </td>
                    <td className="py-1.5 pr-2 text-right">
                      {m.outputRmsV !== null ? m.outputRmsV.toFixed(4) : '—'}
                    </td>
                    <td className="py-1.5 pr-2 text-right font-semibold">
                      {m.voltageGainDb !== null
                        ? `${m.voltageGainDb >= 0 ? '+' : ''}${m.voltageGainDb.toFixed(2)}`
                        : '—'}
                    </td>
                    <td className="py-1.5 pr-2 text-right">
                      {m.snrDeltaDb !== null
                        ? `${m.snrDeltaDb >= 0 ? '+' : ''}${m.snrDeltaDb.toFixed(1)}`
                        : '—'}
                    </td>
                    <td className="py-1.5 pr-2.5 font-sans text-[10.5px] text-[var(--ml-text-muted)]">
                      {m.isPassiveProbe
                        ? 'Probe'
                        : m.isLinearCascadeStage
                        ? 'Linear'
                        : 'Non-linear'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* C. Cumulative Link Budget */}
      {budget && (
        <div className="rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-plot)] px-2.5 py-2 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[var(--ml-text-primary)]">
            <span>Cumulative Link Budget</span>
            <span className="font-mono text-[10px] font-normal text-[var(--ml-text-muted)]">
              {budget.hasNonLinearStages ? 'Contains non-linear stage(s)' : 'Linear cascade'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 font-mono text-[10.5px] tabular-nums">
            <div>
              <span className="text-[var(--ml-text-muted)]">V_in → V_out: </span>
              <strong>
                {budget.initialRmsV !== null && budget.finalRmsV !== null
                  ? `${budget.initialRmsV.toFixed(3)} → ${budget.finalRmsV.toFixed(3)} V`
                  : '—'}
              </strong>
            </div>
            <div>
              <span className="text-[var(--ml-text-muted)]">End-to-end Gv: </span>
              <strong>
                {budget.endToEndVoltageGainDb !== null
                  ? `${budget.endToEndVoltageGainDb >= 0 ? '+' : ''}${budget.endToEndVoltageGainDb.toFixed(2)} dB`
                  : '—'}
              </strong>
            </div>
            <div>
              <span className="text-[var(--ml-text-muted)]">Linear ΣGv: </span>
              <strong>
                {budget.additiveLinearGainDb !== null
                  ? `${budget.additiveLinearGainDb >= 0 ? '+' : ''}${budget.additiveLinearGainDb.toFixed(2)} dB`
                  : '—'}
              </strong>
            </div>
            <div>
              <span className="text-[var(--ml-text-muted)]">P_norm (V²): </span>
              <strong>
                {budget.initialNormalizedPowerV2 !== null && budget.finalNormalizedPowerV2 !== null
                  ? `${budget.initialNormalizedPowerV2.toFixed(3)} → ${budget.finalNormalizedPowerV2.toFixed(3)}`
                  : '—'}
              </strong>
            </div>
            {(budget.initialPhysicalPowerW !== null || budget.finalPhysicalPowerW !== null) && (
              <div>
                <span className="text-[var(--ml-text-muted)]">P_phys (W): </span>
                <strong>
                  {budget.initialPhysicalPowerW !== null ? budget.initialPhysicalPowerW.toFixed(5) : '—'} →{' '}
                  {budget.finalPhysicalPowerW !== null ? budget.finalPhysicalPowerW.toFixed(5) : '—'}
                </strong>
              </div>
            )}
            <div>
              <span className="text-[var(--ml-text-muted)]">Channel loss: </span>
              <strong>
                {budget.channelAttenuationDb !== null
                  ? `${budget.channelAttenuationDb.toFixed(2)} dB`
                  : 'None'}
              </strong>
            </div>
            <div>
              <span className="text-[var(--ml-text-muted)]">Injected noise: </span>
              <strong>
                {budget.totalInjectedNoisePowerV2 !== null
                  ? `${budget.totalInjectedNoisePowerV2.toExponential(2)} V²`
                  : 'None'}
              </strong>
            </div>
            <div>
              <span className="text-[var(--ml-text-muted)]">Bandwidth: </span>
              <strong>
                {budget.overallBandwidthHz !== null
                  ? `${budget.overallBandwidthHz.toFixed(1)} Hz`
                  : '—'}
              </strong>
            </div>
          </div>

          {budget.bandwidthBasis && (
            <p className="text-[10px] text-[var(--ml-text-muted)]">
              Bandwidth basis: {budget.bandwidthBasis}
              {budget.totalDelayMs > 0 ? ` · Total delay: ${budget.totalDelayMs.toFixed(2)} ms` : ''}.
            </p>
          )}
          {budget.warnings.length > 0 && (
            <ul className="space-y-0.5 text-[10px] text-amber-800 dark:text-amber-200 list-disc list-inside">
              {budget.warnings.map((w, idx) => (
                <li key={idx}>{w}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* D. Bottleneck Analysis */}
      <div className="space-y-1.5">
        <h4 className="text-[11px] font-semibold text-[var(--ml-text-primary)]">
          Bottleneck Analysis ({summary.bottlenecks.length})
        </h4>
        {summary.bottlenecks.length === 0 ? (
          <p className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/40 px-2.5 py-2 text-[10.5px] text-[var(--ml-text-muted)]">
            No major attenuation, noise-injection, distortion, mismatch, or bandwidth bottlenecks detected along this path.
          </p>
        ) : (
          <ul className="space-y-1.5">
            {summary.bottlenecks.map((bn) => (
              <li
                key={bn.id}
                className={`rounded-lg border px-2.5 py-2 space-y-0.5 ${SEVERITY_STYLES[bn.severity]}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold">{bn.title}</span>
                  <span className="font-mono text-[10px] uppercase">
                    {bn.measuredValueLabel} · {CONFIDENCE_LABELS[bn.confidence]}
                  </span>
                </div>
                <p className="text-[10.5px] opacity-90">{bn.whyItMatters}</p>
                <p className="font-mono text-[9.5px] opacity-75">{bn.calculationNote}</p>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* E. Stage Inspector */}
      {selectedStage && (
        <div className="rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-2.5 py-2 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-[var(--ml-text-primary)]">
              Stage {selectedStage.index + 1} Inspector: {selectedStage.sourceComponentName} →{' '}
              {selectedStage.targetComponentName}
            </span>
            <span className="font-mono text-[10px] text-[var(--ml-text-muted)]">
              {selectedStage.signalDomain} · {selectedStage.quality}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[10.5px] tabular-nums">
            <div>
              <span className="text-[var(--ml-text-muted)]">Peak in/out: </span>
              <strong>
                {selectedStage.metrics.inputPeakV?.toFixed(3) ?? '—'} /{' '}
                {selectedStage.metrics.outputPeakV?.toFixed(3) ?? '—'} V
              </strong>
            </div>
            <div>
              <span className="text-[var(--ml-text-muted)]">Gp (10 log₁₀): </span>
              <strong>
                {selectedStage.metrics.powerRatioDb !== null
                  ? `${selectedStage.metrics.powerRatioDb >= 0 ? '+' : ''}${selectedStage.metrics.powerRatioDb.toFixed(2)} dB`
                  : '—'}
              </strong>
            </div>
            <div>
              <span className="text-[var(--ml-text-muted)]">SNR in/out: </span>
              <strong>
                {selectedStage.metrics.inputSnrDb?.toFixed(1) ?? '—'} /{' '}
                {selectedStage.metrics.outputSnrDb?.toFixed(1) ?? '—'} dB
              </strong>
            </div>
            <div>
              <span className="text-[var(--ml-text-muted)]">Delay align: </span>
              <strong>{selectedStage.metrics.appliedDelayMs.toFixed(2)} ms</strong>
            </div>
          </div>

          {selectedStage.metrics.modulationSummary && (
            <p className="text-[10.5px] font-medium text-[var(--ml-accent-text)]">
              {selectedStage.metrics.modulationSummary}
            </p>
          )}
          <p className="text-[10px] text-[var(--ml-text-muted)]">
            {selectedStage.metrics.linearCascadeNote}
          </p>

          {selectedStage.dependencies.length > 0 && (
            <div className="pt-1 border-t border-[var(--ml-border-subtle)] text-[10px]">
              <span className="font-semibold text-[var(--ml-text-secondary)]">Input dependencies: </span>
              {selectedStage.dependencies.map((d, i) => (
                <span key={d.terminalId} className="text-[var(--ml-text-muted)]">
                  {i > 0 ? ' · ' : ''}
                  <code className="font-mono">{d.terminalId}</code> ({d.role}):{' '}
                  {d.sourceComponentName ?? 'unconnected'}
                </span>
              ))}
            </div>
          )}

          {selectedStage.warnings.length > 0 && (
            <ul className="space-y-0.5 text-[10px] text-amber-800 dark:text-amber-200 list-disc list-inside">
              {selectedStage.warnings.map((w, idx) => (
                <li key={idx}>{w}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Cascaded Noise Figure (Friis) Analysis */}
      {summary.friisNoise && (
        <div
          className="rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] p-2.5 space-y-2"
          data-testid="friis-noise-section"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ml-text-primary)]">
              <Activity className="h-3.5 w-3.5 text-[var(--ml-accent-text)]" aria-hidden="true" />
              <span>Cascaded Noise Figure (Friis)</span>
            </div>
            <span className="text-[10px] font-mono text-[var(--ml-text-muted)]">
              T₀ = {summary.friisNoise.referenceTempK} K
              {summary.friisNoise.noiseBandwidthHz !== null
                ? ` · B = ${summary.friisNoise.noiseBandwidthHz >= 1e3 ? `${(summary.friisNoise.noiseBandwidthHz / 1e3).toFixed(2)} kHz` : `${summary.friisNoise.noiseBandwidthHz.toFixed(0)} Hz`}`
                : ' · B unset'}
            </span>
          </div>

          <p className="text-[10px] text-[var(--ml-text-muted)] leading-snug">
            Analytical matched linear-cascade noise model (separate from time-domain AWGN injection and measured waveform SNR).
          </p>

          {summary.friisNoise.valid && summary.friisNoise.totalNoiseFigureDb !== null ? (
            <div className="space-y-2">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] px-2 py-1.5">
                  <div className="text-[9.5px] uppercase tracking-wider text-[var(--ml-text-muted)]">
                    Total NF
                  </div>
                  <div className="text-[12px] font-mono font-semibold tabular-nums text-[var(--ml-text-primary)]">
                    {summary.friisNoise.totalNoiseFigureDb.toFixed(2)} dB
                  </div>
                </div>
                <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] px-2 py-1.5">
                  <div className="text-[9.5px] uppercase tracking-wider text-[var(--ml-text-muted)]">
                    Noise Factor F
                  </div>
                  <div className="text-[12px] font-mono font-semibold tabular-nums text-[var(--ml-text-primary)]">
                    {summary.friisNoise.totalNoiseFactor?.toFixed(4) ?? '—'}
                  </div>
                </div>
                <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] px-2 py-1.5">
                  <div className="text-[9.5px] uppercase tracking-wider text-[var(--ml-text-muted)]">
                    Equiv. Temp Tₑ
                  </div>
                  <div className="text-[12px] font-mono font-semibold tabular-nums text-[var(--ml-text-primary)]">
                    {summary.friisNoise.totalNoiseTemperatureK?.toFixed(1) ?? '—'} K
                  </div>
                </div>
                <div className="rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] px-2 py-1.5">
                  <div className="text-[9.5px] uppercase tracking-wider text-[var(--ml-text-muted)]">
                    Input Noise Pₙ
                  </div>
                  <div className="text-[11px] font-mono font-semibold tabular-nums text-[var(--ml-text-primary)]">
                    {summary.friisNoise.totalInputReferredNoisePowerW !== null
                      ? `${summary.friisNoise.totalInputReferredNoisePowerW.toExponential(2)} W`
                      : 'Set B (Hz)'}
                  </div>
                </div>
              </div>

              {summary.friisNoise.referencePlane && (
                <div className="text-[10px] text-[var(--ml-text-secondary)]">
                  <span className="font-semibold">Reference plane:</span> {summary.friisNoise.referencePlane}
                  {summary.friisNoise.dominantStageName && (
                    <>
                      {' · '}
                      <span className="font-semibold text-[var(--ml-accent-text)]">
                        Dominant stage: {summary.friisNoise.dominantStageName}
                      </span>
                    </>
                  )}
                </div>
              )}

              {/* Stage-by-stage Friis Table */}
              <div className="overflow-x-auto rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)]">
                <table className="w-full text-[10px] font-mono tabular-nums border-collapse">
                  <thead>
                    <tr className="bg-[var(--ml-bg-subtle)] text-[var(--ml-text-muted)] text-left">
                      <th className="px-2 py-1 font-semibold">#</th>
                      <th className="px-2 py-1 font-semibold font-sans">Stage</th>
                      <th className="px-2 py-1 font-semibold text-right">G (dB)</th>
                      <th className="px-2 py-1 font-semibold text-right">Gₗᵢₙ</th>
                      <th className="px-2 py-1 font-semibold text-right">NF (dB)</th>
                      <th className="px-2 py-1 font-semibold text-right">F</th>
                      <th className="px-2 py-1 font-semibold text-right">Prev G</th>
                      <th className="px-2 py-1 font-semibold text-right">Term</th>
                      <th className="px-2 py-1 font-semibold text-right">Share</th>
                      <th className="px-2 py-1 font-semibold text-right" title="Total NF change when stage NF improves by 1 dB">
                        ΔNF (−1 dB)
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.friisNoise.stages.map((st) => {
                      const isDominant = summary.friisNoise?.dominantStageId === st.componentId;
                      return (
                        <tr
                          key={st.componentId}
                          className={`border-t border-[var(--ml-border-subtle)] ${
                            isDominant ? 'bg-[var(--ml-accent-soft)]' : ''
                          }`}
                        >
                          <td className="px-2 py-1 text-[var(--ml-text-muted)]">{st.index + 1}</td>
                          <td className="px-2 py-1 font-sans font-medium text-[var(--ml-text-primary)] whitespace-nowrap">
                            {st.componentName}
                            {isDominant && (
                              <span className="ml-1 text-[9px] font-semibold uppercase text-[var(--ml-accent-text)]">
                                dom
                              </span>
                            )}
                          </td>
                          <td className="px-2 py-1 text-right">
                            {st.powerGainDb >= 0 ? '+' : ''}
                            {st.powerGainDb.toFixed(2)}
                          </td>
                          <td className="px-2 py-1 text-right">
                            {st.linearPowerGain >= 100
                              ? st.linearPowerGain.toFixed(0)
                              : st.linearPowerGain.toFixed(3)}
                          </td>
                          <td className="px-2 py-1 text-right">{st.noiseFigureDb.toFixed(2)}</td>
                          <td className="px-2 py-1 text-right">{st.noiseFactor.toFixed(3)}</td>
                          <td className="px-2 py-1 text-right">
                            {st.precedingGainProduct >= 100
                              ? st.precedingGainProduct.toFixed(0)
                              : st.precedingGainProduct.toFixed(3)}
                          </td>
                          <td className="px-2 py-1 text-right">{st.friisTerm.toFixed(4)}</td>
                          <td className="px-2 py-1 text-right font-semibold">
                            {st.contributionSharePct.toFixed(1)}%
                          </td>
                          <td className="px-2 py-1 text-right text-[var(--ml-text-secondary)]">
                            {st.sensitivityDbPer1DbStageNf.toFixed(3)} dB
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Horizontal Excess Noise Contribution Bar Chart */}
              <div className="space-y-1">
                <div className="text-[10px] font-semibold text-[var(--ml-text-secondary)]">
                  Excess Noise Contribution Share (Fₜₒₜₐₗ − 1)
                </div>
                <div className="space-y-1">
                  {summary.friisNoise.stages.map((st) => {
                    const isDominant = summary.friisNoise?.dominantStageId === st.componentId;
                    const clampedPct = Math.max(0, Math.min(100, st.contributionSharePct));
                    return (
                      <div key={st.componentId} className="flex items-center gap-2 text-[10px]">
                        <span className="w-28 truncate text-[var(--ml-text-secondary)]">
                          {st.index + 1}. {st.componentName}
                        </span>
                        <div className="flex-1 h-3 rounded overflow-hidden border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)]">
                          <svg
                            viewBox="0 0 100 10"
                            preserveAspectRatio="none"
                            className="w-full h-full block"
                            aria-hidden="true"
                          >
                            <rect
                              x={0}
                              y={0}
                              width={clampedPct}
                              height={10}
                              className={
                                isDominant
                                  ? 'fill-[var(--ml-accent)]'
                                  : 'fill-slate-400 dark:fill-slate-500'
                              }
                            />
                          </svg>
                        </div>
                        <span className="w-11 text-right font-mono tabular-nums text-[var(--ml-text-primary)]">
                          {st.contributionSharePct.toFixed(1)}%
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <p className="text-[10px] text-[var(--ml-text-secondary)] leading-relaxed">
                <strong>Why early stages dominate:</strong> Friis divides each stage&apos;s excess noise factor (Fᵢ − 1) by the cumulative linear power gain of all preceding stages (G₁·G₂·…·Gᵢ₋₁). High low-noise gain in stage 1 suppresses noise added by downstream amplifiers and attenuators, while early loss directly raises total NF.
              </p>

              {summary.friisNoise.warnings.length > 0 && (
                <ul className="space-y-0.5 text-[10px] text-amber-800 dark:text-amber-200 list-disc list-inside">
                  {summary.friisNoise.warnings.map((w, idx) => (
                    <li key={idx}>{w}</li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <div className="rounded border border-amber-500/35 bg-amber-500/10 px-2.5 py-2 space-y-1">
              <div className="text-[10.5px] font-semibold text-amber-800 dark:text-amber-200">
                Friis total noise figure unavailable for this path
              </div>
              {summary.friisNoise.unsupportedStages.length > 0 && (
                <div className="text-[10px] text-amber-900 dark:text-amber-100">
                  <span className="font-semibold">Unsupported stages:</span>{' '}
                  {summary.friisNoise.unsupportedStages.join(' · ')}
                </div>
              )}
              {summary.friisNoise.missingSpecifications.length > 0 && (
                <div className="text-[10px] text-amber-900 dark:text-amber-100">
                  <span className="font-semibold">Missing specifications:</span>{' '}
                  {summary.friisNoise.missingSpecifications.join(' · ')}
                </div>
              )}
              {summary.friisNoise.warnings.length > 0 && (
                <ul className="space-y-0.5 text-[10px] text-amber-900 dark:text-amber-100 list-disc list-inside">
                  {summary.friisNoise.warnings.map((w, idx) => (
                    <li key={idx}>{w}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}

      {/* Graph / Link Diagnostics */}
      {summary.diagnostics.some((d) => d.severity === 'error' || d.severity === 'warning') && (
        <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-2 space-y-1">
          <div className="flex items-center gap-1.5 text-[10.5px] font-semibold text-amber-800 dark:text-amber-200">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Link Graph Diagnostics</span>
          </div>
          <ul className="space-y-0.5 text-[10.5px] text-amber-900 dark:text-amber-100 list-disc list-inside">
            {summary.diagnostics
              .filter((d) => d.severity === 'error' || d.severity === 'warning')
              .map((d) => (
                <li key={d.id}>
                  <strong>{d.title}:</strong> {d.detail}
                </li>
              ))}
          </ul>
        </div>
      )}
    </div>
  );
}
