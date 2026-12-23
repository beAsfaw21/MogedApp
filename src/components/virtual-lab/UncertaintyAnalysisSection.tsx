import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Download,
  FileCode2,
  FileText,
  Play,
} from 'lucide-react';
import type {
  ComplexUncertaintyMode,
  DeembeddingUncertaintyResult,
  UncertaintyDistributionType,
  UncertaintyPropagationResult,
  UncertaintyQuantifierKind,
  UncertaintySamplingConfig,
} from '../../types/virtualLabUncertainty';
import type { TwoPortDataset } from '../../types/virtualLabSParameters';
import {
  DEFAULT_UNCERTAINTY_SAMPLING,
  propagateDeembeddingUncertainty,
  propagateTwoPortSParameterUncertainty,
} from '../../features/virtual-lab/uncertaintyAnalysis';
import {
  buildUncertaintyRecordV1,
  buildUncertaintyReportData,
  exportUncertaintyRecordV1Json,
  formatUncertaintyReportCsv,
  formatUncertaintyReportHtml,
} from '../../features/virtual-lab/uncertaintyReports';
import { createDeembeddingPresets } from '../../features/virtual-lab/deembedding';

interface UncertaintyAnalysisSectionProps {
  readonly activeDataset: TwoPortDataset;
  readonly selectedFrequencyIndex: number;
  readonly referenceImpedanceOhm: number;
}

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

function fmtNum(v: number | null | undefined, digits = 4): string {
  if (v === null || v === undefined || Number.isNaN(v)) return '—';
  if (!Number.isFinite(v)) return v > 0 ? '+∞' : '−∞';
  if (Math.abs(v) < 1e-12) return '0';
  const abs = Math.abs(v);
  return abs >= 1e-4 && abs < 1e5 ? v.toFixed(digits).replace(/\.?0+$/, '') : v.toExponential(2);
}

export const UncertaintyAnalysisSection: React.FC<UncertaintyAnalysisSectionProps> = ({
  activeDataset,
  selectedFrequencyIndex,
  referenceImpedanceOhm,
}) => {
  const [target, setTarget] = useState<'s-parameters' | 'deembedding'>('s-parameters');
  const [analysisMode, setAnalysisMode] = useState<UncertaintySamplingConfig['analysisMode']>('both');
  const [complexMode, setComplexMode] = useState<ComplexUncertaintyMode>('re-im');
  const [distribution, setDistribution] = useState<UncertaintyDistributionType>('normal');
  const [quantifierKind, setQuantifierKind] = useState<UncertaintyQuantifierKind>('standard');
  const [reStd, setReStd] = useState<number>(0.01);
  const [imStd, setImStd] = useState<number>(0.01);
  const [reImCorr, setReImCorr] = useState<number>(0);
  const [magStd, setMagStd] = useState<number>(0.01);
  const [phaseStdDeg, setPhaseStdDeg] = useState<number>(1.0);
  const [assumeMagPhaseIndep, setAssumeMagPhaseIndep] = useState<boolean>(false);
  const [fixtureStd, setFixtureStd] = useState<number>(0.005);
  const [z0StdOhm, setZ0StdOhm] = useState<number>(0);
  const [sampleCount, setSampleCount] = useState<number>(DEFAULT_UNCERTAINTY_SAMPLING.sampleCount);
  const [seed, setSeed] = useState<number>(DEFAULT_UNCERTAINTY_SAMPLING.seed);
  const [coverageFactor, setCoverageFactor] = useState<number>(2);

  const [propResult, setPropResult] = useState<UncertaintyPropagationResult | null>(null);
  const [dmResult, setDmResult] = useState<DeembeddingUncertaintyResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const deembedPresets = useMemo(() => createDeembeddingPresets(), []);
  const safeIdx = Math.min(selectedFrequencyIndex, Math.max(0, activeDataset.points.length - 1));
  const activePt = activeDataset.points[safeIdx];

  const handleRun = () => {
    setErrorMsg(null);
    const sampling: UncertaintySamplingConfig = {
      analysisMode,
      sampleCount: Math.max(1, Math.min(2000, Math.round(sampleCount))),
      seed: Math.trunc(seed),
      coverageFactor: coverageFactor > 0 ? coverageFactor : 2,
      finiteDiffRelStep: 1e-4,
      minValidSamplesForIntervals: 20,
    };

    if (target === 's-parameters') {
      if (!activePt) {
        setErrorMsg('No active frequency point selected.');
        return;
      }
      const res = propagateTwoPortSParameterUncertainty({
        label: `${activeDataset.name} @ ${(activePt.frequencyHz / 1e9).toFixed(3)} GHz`,
        sParams: activePt.sParams,
        spec: {
          mode: complexMode,
          distribution,
          quantifierKind,
          coverageFactor,
          reUncertainty: reStd,
          imUncertainty: imStd,
          reImCorrelation: reImCorr,
          magUncertainty: magStd,
          magUnit: 'linear',
          phaseUncertainty: phaseStdDeg,
          phaseUnit: 'deg',
          assumeMagPhaseIndependent: assumeMagPhaseIndep,
        },
        sampling,
      });
      setPropResult(res);
      setDmResult(null);
      if (!res.ok) setErrorMsg(res.fatalError);
    } else {
      const mDs = deembedPresets.presets.find((p) => p.id === deembedPresets.defaultMeasuredId)!.dataset;
      const lDs = deembedPresets.presets.find((p) => p.id === deembedPresets.defaultLeftFixtureId)!.dataset;
      const rDs = deembedPresets.presets.find((p) => p.id === deembedPresets.defaultRightFixtureId)!.dataset;
      const midIdx = Math.floor(mDs.points.length / 2);
      const spec = {
        mode: complexMode,
        distribution,
        quantifierKind,
        coverageFactor,
        reUncertainty: reStd,
        imUncertainty: imStd,
        reImCorrelation: reImCorr,
        magUncertainty: magStd,
        magUnit: 'linear' as const,
        phaseUncertainty: phaseStdDeg,
        phaseUnit: 'deg' as const,
        assumeMagPhaseIndependent: assumeMagPhaseIndep,
      };
      const fixSpec = {
        ...spec,
        mode: 're-im' as const,
        reUncertainty: fixtureStd,
        imUncertainty: fixtureStd,
        reImCorrelation: 0,
      };
      const res = propagateDeembeddingUncertainty({
        config: {
          method: 'known-fixtures-abcd',
          measuredDataset: mDs,
          leftFixture: lDs,
          rightFixture: rDs,
        },
        measuredSpec: spec,
        leftFixtureSpec: fixSpec,
        rightFixtureSpec: fixSpec,
        referenceImpedanceSpec:
          z0StdOhm > 0
            ? {
                nominalZ0Ohm: mDs.referenceImpedanceOhm,
                stdUncertaintyOhm: z0StdOhm,
                distribution,
                quantifierKind,
                coverageFactor,
              }
            : null,
        sampling: { ...sampling, sampleCount: Math.min(sampling.sampleCount, 400) },
        frequencyIndices: [0, midIdx, mDs.points.length - 1],
      });
      setDmResult(res);
      setPropResult(null);
      if (!res.ok) setErrorMsg(res.fatalError);
    }
  };

  const buildCurrentReport = () => {
    const record = buildUncertaintyRecordV1({
      targetKind: target === 's-parameters' ? 'two-port-s-parameters' : 'deembedding',
      targetName: target === 's-parameters' ? activeDataset.name : 'De-Embedding Preset (Asymmetric Fixtures)',
      frequencyHz: activePt?.frequencyHz ?? null,
      referenceImpedanceOhm,
      sources: propResult?.sources ?? [],
      correlation: { mode: reImCorr !== 0 ? 'matrix' : 'independent' },
      sampling: {
        analysisMode,
        sampleCount,
        seed,
        coverageFactor,
        finiteDiffRelStep: 1e-4,
        minValidSamplesForIntervals: 20,
      },
      propagation: propResult,
    });
    return buildUncertaintyReportData({
      title: `RF Uncertainty Report: ${record.targetName}`,
      propagation: propResult,
      deembedding: dmResult,
      record,
    });
  };

  return (
    <section
      className="space-y-2.5 rounded-xl border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-surface)] p-3"
      aria-label="RF Measurement Uncertainty Quantification"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <BarChart3 className="h-3.5 w-3.5 text-[var(--ml-accent-primary)]" aria-hidden="true" />
          <h3 className="text-[11.5px] font-semibold text-[var(--ml-text-primary)]">
            RF Measurement Uncertainty &amp; Error Propagation
          </h3>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setTarget('s-parameters')}
            className={`rounded border px-2 py-0.5 text-[9.5px] font-semibold ${
              target === 's-parameters'
                ? 'border-[var(--ml-accent-primary)] bg-[var(--ml-accent-primary)]/15 text-[var(--ml-text-primary)]'
                : 'border-[var(--ml-border-subtle)] text-[var(--ml-text-secondary)]'
            }`}
          >
            Active Two-Port
          </button>
          <button
            type="button"
            onClick={() => setTarget('deembedding')}
            className={`rounded border px-2 py-0.5 text-[9.5px] font-semibold ${
              target === 'deembedding'
                ? 'border-[var(--ml-accent-primary)] bg-[var(--ml-accent-primary)]/15 text-[var(--ml-text-primary)]'
                : 'border-[var(--ml-border-subtle)] text-[var(--ml-text-secondary)]'
            }`}
          >
            De-Embedding (Actual)
          </button>
        </div>
      </div>

      {/* Terminology Notice */}
      <div className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/45 px-2.5 py-1.5 text-[9.5px] leading-snug text-[var(--ml-text-secondary)]">
        <strong className="text-[var(--ml-text-primary)]">Terminology:</strong>{' '}
        Standard uncertainty <em>u</em> = 1σ; expanded uncertainty <em>U = k·u</em>; bounded ±<em>a</em> = hard interval limits; <em>[P5, P95]</em> = empirical 90% Monte Carlo summary (not guaranteed worst-case bounds). Narrow intervals do not imply lab calibration traceability.
      </div>

      {/* Progressive controls */}
      <div className="grid grid-cols-2 gap-2 text-[9.5px] sm:grid-cols-4">
        <label className="space-y-0.5">
          <span className="text-[var(--ml-text-secondary)]">Analysis Mode</span>
          <select
            value={analysisMode}
            onChange={(e) => setAnalysisMode(e.target.value as UncertaintySamplingConfig['analysisMode'])}
            className="w-full rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-elevated)] px-1.5 py-1 text-[10px]"
          >
            <option value="both">Sensitivity + MC</option>
            <option value="sensitivity">Sensitivity Only</option>
            <option value="monte-carlo">Monte Carlo Only</option>
          </select>
        </label>
        <label className="space-y-0.5">
          <span className="text-[var(--ml-text-secondary)]">Representation</span>
          <select
            value={complexMode}
            onChange={(e) => setComplexMode(e.target.value as ComplexUncertaintyMode)}
            className="w-full rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-elevated)] px-1.5 py-1 text-[10px]"
          >
            <option value="re-im">Re / Im Cartesian</option>
            <option value="mag-phase">Mag / Phase Polar</option>
          </select>
        </label>
        <label className="space-y-0.5">
          <span className="text-[var(--ml-text-secondary)]">Distribution</span>
          <select
            value={distribution}
            onChange={(e) => setDistribution(e.target.value as UncertaintyDistributionType)}
            className="w-full rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-elevated)] px-1.5 py-1 text-[10px]"
          >
            <option value="normal">Normal (Gaussian)</option>
            <option value="truncated-normal">Truncated Normal (±3σ)</option>
            <option value="uniform">Uniform (Copula)</option>
          </select>
        </label>
        <label className="space-y-0.5">
          <span className="text-[var(--ml-text-secondary)]">Quantifier</span>
          <select
            value={quantifierKind}
            onChange={(e) => setQuantifierKind(e.target.value as UncertaintyQuantifierKind)}
            className="w-full rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-elevated)] px-1.5 py-1 text-[10px]"
          >
            <option value="standard">Standard (u = 1σ)</option>
            <option value="expanded">Expanded (U = k·u)</option>
            <option value="bounded">Bounded (±a)</option>
          </select>
        </label>

        {complexMode === 're-im' ? (
          <>
            <label className="space-y-0.5">
              <span className="text-[var(--ml-text-secondary)]">Re(S) unc.</span>
              <input
                type="number"
                step="0.001"
                min={0}
                value={reStd}
                onChange={(e) => setReStd(Math.max(0, Number(e.target.value)))}
                className="w-full rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-elevated)] px-1.5 py-1 font-mono text-[10px]"
              />
            </label>
            <label className="space-y-0.5">
              <span className="text-[var(--ml-text-secondary)]">Im(S) unc.</span>
              <input
                type="number"
                step="0.001"
                min={0}
                value={imStd}
                onChange={(e) => setImStd(Math.max(0, Number(e.target.value)))}
                className="w-full rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-elevated)] px-1.5 py-1 font-mono text-[10px]"
              />
            </label>
            <label className="space-y-0.5">
              <span className="text-[var(--ml-text-secondary)]">Corr ρ(Re, Im)</span>
              <input
                type="number"
                step="0.1"
                min={-1}
                max={1}
                value={reImCorr}
                onChange={(e) => setReImCorr(Number(e.target.value))}
                className="w-full rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-elevated)] px-1.5 py-1 font-mono text-[10px]"
              />
            </label>
          </>
        ) : (
          <>
            <label className="space-y-0.5">
              <span className="text-[var(--ml-text-secondary)]">|S| unc. (lin)</span>
              <input
                type="number"
                step="0.001"
                min={0}
                value={magStd}
                onChange={(e) => setMagStd(Math.max(0, Number(e.target.value)))}
                className="w-full rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-elevated)] px-1.5 py-1 font-mono text-[10px]"
              />
            </label>
            <label className="space-y-0.5">
              <span className="text-[var(--ml-text-secondary)]">∠S unc. (deg)</span>
              <input
                type="number"
                step="0.1"
                min={0}
                value={phaseStdDeg}
                onChange={(e) => setPhaseStdDeg(Math.max(0, Number(e.target.value)))}
                className="w-full rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-elevated)] px-1.5 py-1 font-mono text-[10px]"
              />
            </label>
            <label className="col-span-2 flex items-center gap-1.5 pt-3 text-[9.5px] text-[var(--ml-text-primary)]">
              <input
                type="checkbox"
                checked={assumeMagPhaseIndep}
                onChange={(e) => setAssumeMagPhaseIndep(e.target.checked)}
              />
              Explicitly assume |S| and ∠S are independent
            </label>
          </>
        )}

        <label className="space-y-0.5">
          <span className="text-[var(--ml-text-secondary)]">Samples / Seed</span>
          <div className="flex gap-1">
            <input
              type="number"
              aria-label="Monte Carlo sample count"
              min={1}
              max={2000}
              value={sampleCount}
              onChange={(e) => setSampleCount(Number(e.target.value))}
              className="w-1/2 rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-elevated)] px-1 py-1 font-mono text-[10px]"
            />
            <input
              type="number"
              aria-label="PRNG seed"
              value={seed}
              onChange={(e) => setSeed(Number(e.target.value))}
              className="w-1/2 rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-elevated)] px-1 py-1 font-mono text-[10px]"
            />
          </div>
        </label>

        {target === 'deembedding' && (
          <>
            <label className="space-y-0.5">
              <span className="text-[var(--ml-text-secondary)]">Fixture Re/Im u</span>
              <input
                type="number"
                step="0.001"
                min={0}
                value={fixtureStd}
                onChange={(e) => setFixtureStd(Math.max(0, Number(e.target.value)))}
                className="w-full rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-elevated)] px-1.5 py-1 font-mono text-[10px]"
              />
            </label>
            <label className="space-y-0.5">
              <span className="text-[var(--ml-text-secondary)]">System Z₀ u (Ω)</span>
              <input
                type="number"
                step="0.1"
                min={0}
                value={z0StdOhm}
                onChange={(e) => setZ0StdOhm(Math.max(0, Number(e.target.value)))}
                className="w-full rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-elevated)] px-1.5 py-1 font-mono text-[10px]"
              />
            </label>
          </>
        )}

        <label className="space-y-0.5">
          <span className="text-[var(--ml-text-secondary)]">Coverage k</span>
          <input
            type="number"
            step="0.5"
            min={0.5}
            value={coverageFactor}
            onChange={(e) => setCoverageFactor(Number(e.target.value))}
            className="w-full rounded border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-elevated)] px-1.5 py-1 font-mono text-[10px]"
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleRun}
          className="inline-flex items-center gap-1 rounded-md bg-[var(--ml-accent-primary)] px-2.5 py-1 text-[10px] font-semibold text-white hover:opacity-90"
        >
          <Play className="h-3 w-3" aria-hidden="true" /> Run Uncertainty Analysis
        </button>

        {(propResult?.ok || dmResult?.ok) && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                const rep = buildCurrentReport();
                triggerDownload('rf-uncertainty-report.csv', formatUncertaintyReportCsv(rep), 'text/csv;charset=utf-8;');
              }}
              className="inline-flex items-center gap-0.5 rounded border border-[var(--ml-border-subtle)] px-1.5 py-0.5 text-[9.5px] font-medium hover:bg-[var(--ml-bg-subtle)]"
            >
              <FileText className="h-2.5 w-2.5" aria-hidden="true" /> CSV
            </button>
            <button
              type="button"
              onClick={() => {
                const rep = buildCurrentReport();
                triggerDownload('rf-uncertainty-report.html', formatUncertaintyReportHtml(rep), 'text/html;charset=utf-8;');
              }}
              className="inline-flex items-center gap-0.5 rounded border border-[var(--ml-border-subtle)] px-1.5 py-0.5 text-[9.5px] font-medium hover:bg-[var(--ml-bg-subtle)]"
            >
              <FileCode2 className="h-2.5 w-2.5" aria-hidden="true" /> HTML
            </button>
            <button
              type="button"
              onClick={() => {
                const rep = buildCurrentReport();
                triggerDownload('rf-uncertainty-record-v1.json', exportUncertaintyRecordV1Json(rep.record), 'application/json');
              }}
              className="inline-flex items-center gap-0.5 rounded border border-[var(--ml-border-subtle)] px-1.5 py-0.5 text-[9.5px] font-medium hover:bg-[var(--ml-bg-subtle)]"
            >
              <Download className="h-2.5 w-2.5" aria-hidden="true" /> JSON v1
            </button>
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="flex items-start gap-1.5 rounded border border-rose-500/40 bg-rose-500/10 px-2 py-1.5 text-[9.5px] text-rose-700 dark:text-rose-300">
          <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Two-Port S-Parameter Output Table */}
      {propResult?.ok && (
        <div className="space-y-1.5 overflow-x-auto rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/25 p-2 text-[9.5px]">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[var(--ml-text-secondary)]">
            <span className="font-semibold text-[var(--ml-text-primary)]">{propResult.analysisLabel}</span>
            <span>
              Seed: <code className="font-mono">{propResult.seed}</code> · Invalid: <code className="font-mono">{propResult.invalidSampleCount}</code>
            </span>
          </div>
          <table className="w-full border-collapse font-mono text-[9.5px]">
            <thead>
              <tr className="border-b border-[var(--ml-border-subtle)] text-left text-[var(--ml-text-muted)]">
                <th className="py-0.5">Output</th>
                <th className="py-0.5 text-right">Nominal</th>
                <th className="py-0.5 text-right">FO u<sub>y</sub></th>
                <th className="py-0.5 text-right">MC σ</th>
                <th className="py-0.5 text-right">U (k={propResult.coverageFactor})</th>
                <th className="py-0.5 text-right">[P5, P95]</th>
                <th className="py-0.5 text-right">Valid/Inv</th>
              </tr>
            </thead>
            <tbody>
              {(propResult.monteCarloOutputs.length > 0
                ? propResult.monteCarloOutputs
                : propResult.firstOrderOutputs.map((fo) => ({
                    outputKey: fo.outputKey,
                    label: fo.label,
                    unit: fo.unit,
                    nominalValue: fo.nominalValue,
                    stdDev: null,
                    expandedUncertainty: fo.expandedUncertainty,
                    p5: null,
                    p95: null,
                    validCount: 0,
                    invalidCount: 0,
                  }))
              ).map((o) => {
                const fo = propResult.firstOrderOutputs.find((f) => f.outputKey === o.outputKey);
                return (
                  <tr key={o.outputKey} className="border-b border-[var(--ml-border-subtle)]/40">
                    <td className="py-0.5 font-sans font-medium">{o.label} <span className="text-[var(--ml-text-muted)]">({o.unit})</span></td>
                    <td className="py-0.5 text-right">{fmtNum(o.nominalValue, 3)}</td>
                    <td className="py-0.5 text-right">{fmtNum(fo?.combinedStdUncertainty, 4)}</td>
                    <td className="py-0.5 text-right">{fmtNum(o.stdDev, 4)}</td>
                    <td className="py-0.5 text-right">{fmtNum(o.expandedUncertainty ?? fo?.expandedUncertainty, 4)}</td>
                    <td className="py-0.5 text-right">
                      {o.p5 !== null && o.p95 !== null ? `[${fmtNum(o.p5, 3)}, ${fmtNum(o.p95, 3)}]` : '—'}
                    </td>
                    <td className="py-0.5 text-right">{o.validCount}/{o.invalidCount}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* De-Embedding Uncertainty Table */}
      {dmResult?.ok && (
        <div className="space-y-1.5 overflow-x-auto rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/25 p-2 text-[9.5px]">
          <div className="font-semibold text-[var(--ml-text-primary)]">
            De-Embedding Frequency-Dependent Uncertainty (Actual Engine — Low / Mid / High)
          </div>
          <table className="w-full border-collapse font-mono text-[9.5px]">
            <thead>
              <tr className="border-b border-[var(--ml-border-subtle)] text-left text-[var(--ml-text-muted)]">
                <th className="py-0.5">Frequency</th>
                <th className="py-0.5">Status</th>
                <th className="py-0.5 text-right">max κ₂</th>
                <th className="py-0.5 text-right">DUT |S21|</th>
                <th className="py-0.5 text-right">FO u</th>
                <th className="py-0.5 text-right">MC σ</th>
                <th className="py-0.5 text-right">Invalid</th>
              </tr>
            </thead>
            <tbody>
              {dmResult.points.map((pt) => {
                const mcS21 = pt.outputs.find((o) => o.outputKey === 'dutS21Mag');
                const foS21 = pt.firstOrder.find((o) => o.outputKey === 'dutS21Mag');
                return (
                  <tr key={pt.frequencyHz} className="border-b border-[var(--ml-border-subtle)]/40">
                    <td className="py-0.5">{(pt.frequencyHz / 1e9).toFixed(3)} GHz</td>
                    <td className="py-0.5 font-sans">
                      {pt.nominalStatus}{pt.amplificationWarning ? ' ⚠' : ''}
                    </td>
                    <td className="py-0.5 text-right">{fmtNum(pt.maxFixtureConditionNumber, 2)}</td>
                    <td className="py-0.5 text-right">{fmtNum(mcS21?.nominalValue ?? foS21?.nominalValue, 4)}</td>
                    <td className="py-0.5 text-right">{fmtNum(foS21?.combinedStdUncertainty, 4)}</td>
                    <td className="py-0.5 text-right">{fmtNum(mcS21?.stdDev, 4)}</td>
                    <td className="py-0.5 text-right">{pt.invalidSampleCount}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
