import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Download,
  Info,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import type { LearningMode, VirtualComponentInstance } from '../../types/virtualLab';
import {
  MAX_RF_SWEEP_POINTS,
  MIN_RF_SWEEP_POINTS,
  type FrequencySweepConfig,
  type FrequencySweepPoint,
  type FrequencySweepSpacing,
  type RfAnalysisReportData,
  type RfElementConfig,
  type RfElementKind,
  type RfNetworkConfig,
  type RfNetworkTopology,
} from '../../types/virtualLabComplexImpedance';
import type { TransmissionLineReportData } from '../../types/virtualLabTransmissionLine';
import type { TwoPortReportData } from '../../types/virtualLabSParameters';
import {
  RF_ANALYSIS_PRESETS,
  buildRfAnalysisReportData,
  complex,
  computeComplexMatching,
  formatComplex,
  formatComplexOhm,
  formatFrequencyHz,
  runFrequencySweep,
} from '../../features/virtual-lab/complexImpedance';
import { handleRovingTabKeyDown } from '../../utils/a11y';
import { SmithChart } from './SmithChart';
import { TransmissionLinePanel } from './TransmissionLinePanel';
import { TwoPortAnalysisPanel } from './TwoPortAnalysisPanel';
import { RfGlossaryDrawer } from './RfGlossaryDrawer';
import type { RfGlossaryCategory } from '../../content/virtualLab/rfGlossary';

const INDUCTANCE_UNITS = [
  { label: 'nH', scale: 1e-9 },
  { label: 'µH', scale: 1e-6 },
  { label: 'mH', scale: 1e-3 },
] as const;

const CAPACITANCE_UNITS = [
  { label: 'pF', scale: 1e-12 },
  { label: 'nF', scale: 1e-9 },
  { label: 'µF', scale: 1e-6 },
] as const;

const FREQ_UNITS = [
  { label: 'Hz', scale: 1 },
  { label: 'kHz', scale: 1e3 },
  { label: 'MHz', scale: 1e6 },
  { label: 'GHz', scale: 1e9 },
] as const;

function pickUnitScale(value: number, units: ReadonlyArray<{ label: string; scale: number }>) {
  for (let i = units.length - 1; i >= 0; i -= 1) {
    if (Math.abs(value) >= units[i].scale) return units[i];
  }
  return units[0];
}

function formatMetric(value: number | null | undefined, decimals = 2, suffix = ''): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  if (!Number.isFinite(value)) return value > 0 ? `∞${suffix}` : `−∞${suffix}`;
  return `${value.toFixed(decimals)}${suffix}`;
}

interface RfAnalysisPanelProps {
  selectedComponent?: VirtualComponentInstance | null;
  learningMode?: LearningMode;
  onRfReportChange?: (data: RfAnalysisReportData | null) => void;
  onExportCsv?: (data: RfAnalysisReportData) => void;
  onPrintReport?: (data: RfAnalysisReportData) => void;
  onExportTransmissionLineCsv?: (data: TransmissionLineReportData) => void;
  onPrintTransmissionLineReport?: (data: TransmissionLineReportData) => void;
  onExportTwoPortCsv?: (data: TwoPortReportData) => void;
  onPrintTwoPortReport?: (data: TwoPortReportData) => void;
}

/** Mini SVG magnitude/return-loss response plot across swept frequency points. */
function RfResponseMiniChart({
  points,
  selectedIndex,
  onSelectIndex,
  spacing,
}: {
  points: readonly FrequencySweepPoint[];
  selectedIndex: number;
  onSelectIndex: (idx: number) => void;
  spacing: FrequencySweepSpacing;
}) {
  const [metric, setMetric] = useState<'gamma' | 'rl' | 'zmag'>('gamma');

  const plotData = useMemo(() => {
    if (points.length === 0) return null;
    const fMin = points[0].frequencyHz;
    const fMax = points[points.length - 1].frequencyHz;
    const mapX = (f: number) => {
      if (fMax <= fMin) return 0;
      if (spacing === 'logarithmic' && fMin > 0 && f > 0) {
        return (Math.log10(f) - Math.log10(fMin)) / (Math.log10(fMax) - Math.log10(fMin));
      }
      return (f - fMin) / (fMax - fMin);
    };

    const getRawY = (pt: FrequencySweepPoint): number | null => {
      if (metric === 'gamma') return pt.reflectionMagnitude;
      if (metric === 'zmag') return pt.loadImpedance.magnitudeOhm;
      if (pt.returnLossDb === null) return null;
      return Number.isFinite(pt.returnLossDb) ? Math.min(pt.returnLossDb, 45) : 45;
    };

    const validVals = points
      .map(getRawY)
      .filter((v): v is number => v !== null && Number.isFinite(v));
    if (validVals.length === 0) return null;

    const yMin = metric === 'gamma' ? 0 : metric === 'rl' ? 0 : Math.min(...validVals) * 0.9;
    const yMax =
      metric === 'gamma'
        ? Math.max(1, ...validVals)
        : metric === 'rl'
        ? Math.max(20, Math.ceil(Math.max(...validVals) / 5) * 5)
        : Math.max(...validVals) * 1.08 || 100;
    const ySpan = Math.max(1e-6, yMax - yMin);

    const w = 320;
    const h = 112;
    const padL = 34;
    const padR = 8;
    const padT = 8;
    const padB = 20;
    const innerW = w - padL - padR;
    const innerH = h - padT - padB;

    const coords = points.map((pt, idx) => {
      const val = getRawY(pt);
      const x = padL + mapX(pt.frequencyHz) * innerW;
      const y = val !== null ? padT + (1 - (val - yMin) / ySpan) * innerH : null;
      return { idx, x, y, val, f: pt.frequencyHz };
    });

    const poly = coords
      .filter((c): c is { idx: number; x: number; y: number; val: number; f: number } => c.y !== null)
      .map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`)
      .join(' ');

    return { w, h, padL, padR, padT, padB, innerW, innerH, yMin, yMax, fMin, fMax, coords, poly };
  }, [metric, points, spacing]);

  const active = plotData?.coords[selectedIndex] ?? null;

  return (
    <div className="rounded-xl border border-[var(--ml-border)] bg-[var(--ml-bg-plot)] p-2">
      <div className="mb-1 flex items-center justify-between gap-2 px-0.5">
        <span className="text-[11px] font-semibold text-[var(--ml-text-primary)]">
          Frequency Response
        </span>
        <div className="inline-flex items-center rounded border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] p-0.5 text-[10px]">
          {(
            [
              { id: 'gamma', label: '|Γ|' },
              { id: 'rl', label: 'RL (dB)' },
              { id: 'zmag', label: '|Z| (Ω)' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setMetric(opt.id)}
              aria-pressed={metric === opt.id}
              className={`rounded px-1.5 py-0.5 font-mono cursor-pointer transition-colors ${
                metric === opt.id
                  ? 'bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)] font-semibold'
                  : 'text-[var(--ml-text-muted)] hover:text-[var(--ml-text-primary)]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {plotData ? (
        <svg
          viewBox={`0 0 ${plotData.w} ${plotData.h}`}
          className="h-[112px] w-full select-none"
          role="img"
          aria-label={`Frequency response plot of ${metric === 'gamma' ? 'reflection coefficient magnitude' : metric === 'rl' ? 'return loss in dB' : 'impedance magnitude in ohms'}`}
        >
          {/* Horizontal grid lines */}
          {[0, 0.5, 1].map((t) => {
            const y = plotData.padT + t * plotData.innerH;
            const v = plotData.yMax - t * (plotData.yMax - plotData.yMin);
            return (
              <g key={t}>
                <line
                  x1={plotData.padL}
                  y1={y}
                  x2={plotData.w - plotData.padR}
                  y2={y}
                  stroke="var(--ml-border-subtle)"
                  strokeWidth={0.8}
                />
                <text
                  x={plotData.padL - 4}
                  y={y + 3}
                  textAnchor="end"
                  fontSize={7.5}
                  fontFamily="ui-monospace, monospace"
                  fill="var(--ml-text-muted)"
                >
                  {metric === 'gamma' ? v.toFixed(1) : v >= 100 ? v.toFixed(0) : v.toFixed(1)}
                </text>
              </g>
            );
          })}

          {/* Axis labels */}
          <text
            x={plotData.padL}
            y={plotData.h - 4}
            fontSize={7.5}
            fontFamily="ui-monospace, monospace"
            fill="var(--ml-text-muted)"
          >
            {formatFrequencyHz(plotData.fMin)}
          </text>
          <text
            x={plotData.w - plotData.padR}
            y={plotData.h - 4}
            textAnchor="end"
            fontSize={7.5}
            fontFamily="ui-monospace, monospace"
            fill="var(--ml-text-muted)"
          >
            {formatFrequencyHz(plotData.fMax)}
          </text>

          {/* Curve */}
          <polyline
            points={plotData.poly}
            fill="none"
            stroke="var(--ml-accent)"
            strokeWidth={1.6}
            strokeLinejoin="round"
          />

          {/* Selected frequency cursor */}
          {active && active.y !== null && (
            <g pointerEvents="none">
              <line
                x1={active.x}
                y1={plotData.padT}
                x2={active.x}
                y2={plotData.padT + plotData.innerH}
                stroke="var(--ml-accent)"
                strokeOpacity={0.4}
                strokeDasharray="2 2"
                strokeWidth={0.9}
              />
              <circle
                cx={active.x}
                cy={active.y}
                r={3}
                fill="var(--ml-accent)"
                stroke="var(--ml-bg-surface)"
                strokeWidth={1}
              />
            </g>
          )}

          {/* Clickable overlay */}
          {plotData.coords.map((c) => (
            <rect
              key={c.idx}
              x={c.x - Math.max(2, plotData.innerW / plotData.coords.length / 2)}
              y={plotData.padT}
              width={Math.max(4, plotData.innerW / plotData.coords.length)}
              height={plotData.innerH}
              fill="transparent"
              className="cursor-pointer"
              onClick={() => onSelectIndex(c.idx)}
            />
          ))}
        </svg>
      ) : (
        <div className="flex h-[112px] items-center justify-center text-[11px] text-[var(--ml-text-muted)]">
          Metric unavailable for current Z<sub>0</sub> / load.
        </div>
      )}
    </div>
  );
}

export function RfAnalysisPanel({
  selectedComponent = null,
  learningMode = 'beginner',
  onRfReportChange,
  onExportCsv,
  onPrintReport,
  onExportTransmissionLineCsv,
  onPrintTransmissionLineReport,
  onExportTwoPortCsv,
  onPrintTwoPortReport,
}: RfAnalysisPanelProps) {
  const [subView, setSubView] = useState<'impedance' | 'transmission-line' | 'two-port'>('impedance');
  const [glossaryCategory, setGlossaryCategory] = useState<RfGlossaryCategory | 'all' | null>(null);
  const defaultPreset = RF_ANALYSIS_PRESETS[0];
  const [activePresetId, setActivePresetId] = useState<string>(defaultPreset.id);
  const [networkLabel, setNetworkLabel] = useState<string>(defaultPreset.label);
  const [topology, setTopology] = useState<RfNetworkTopology>(defaultPreset.network.topology);
  const [elements, setElements] = useState<RfElementConfig[]>(() =>
    defaultPreset.network.elements.map((e) => ({ ...e }))
  );
  const [z0Re, setZ0Re] = useState<number>(defaultPreset.network.referenceImpedance.re);
  const [z0Im, setZ0Im] = useState<number>(defaultPreset.network.referenceImpedance.im);
  const [useSourcePower, setUseSourcePower] = useState<boolean>(true);
  const [zsRe, setZsRe] = useState<number>(50);
  const [zsIm, setZsIm] = useState<number>(0);
  const [vsRms, setVsRms] = useState<number>(1);
  const [sweep, setSweep] = useState<FrequencySweepConfig>({ ...defaultPreset.sweep });
  const [selectedIndex, setSelectedIndex] = useState<number>(50);

  const network: RfNetworkConfig = useMemo(
    () => ({
      topology,
      elements,
      referenceImpedance: complex(z0Re, z0Im),
      sourceImpedance: useSourcePower ? complex(zsRe, zsIm) : null,
      openCircuitSourceVrms: useSourcePower ? vsRms : null,
    }),
    [elements, topology, useSourcePower, vsRms, z0Im, z0Re, zsIm, zsRe]
  );

  const sweepResult = useMemo(() => runFrequencySweep(network, sweep), [network, sweep]);

  const clampedIndex =
    sweepResult.points.length > 0
      ? Math.max(0, Math.min(selectedIndex, sweepResult.points.length - 1))
      : 0;

  const selectedPoint = sweepResult.points[clampedIndex] ?? null;

  const selectedMatching = useMemo(() => {
    if (!selectedPoint) return null;
    return (
      computeComplexMatching(
        complex(selectedPoint.loadImpedance.re, selectedPoint.loadImpedance.im),
        network.referenceImpedance,
        {
          sourceImpedance: network.sourceImpedance,
          openCircuitSourceVrms: network.openCircuitSourceVrms,
        }
      ).value ?? null
    );
  }, [network.openCircuitSourceVrms, network.referenceImpedance, network.sourceImpedance, selectedPoint]);

  const reportData = useMemo(() => {
    if (!sweepResult.ok) return null;
    return buildRfAnalysisReportData({
      networkLabel,
      network,
      sweepResult,
      selectedIndex: clampedIndex,
    });
  }, [clampedIndex, network, networkLabel, sweepResult]);

  useEffect(() => {
    onRfReportChange?.(reportData);
  }, [onRfReportChange, reportData]);

  const applyPreset = (presetId: string) => {
    const preset = RF_ANALYSIS_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePresetId(preset.id);
    setNetworkLabel(preset.label);
    setTopology(preset.network.topology);
    setElements(preset.network.elements.map((e) => ({ ...e })));
    setZ0Re(preset.network.referenceImpedance.re);
    setZ0Im(preset.network.referenceImpedance.im);
    setSweep({ ...preset.sweep });
    setSelectedIndex(Math.floor(preset.sweep.points / 2));
  };

  const handleLoadFromProbedNode = () => {
    if (!selectedComponent?.impedance) return;
    const rl = selectedComponent.impedance.loadImpedanceOhm;
    const r0 = selectedComponent.impedance.referenceImpedanceOhm;
    const rs = selectedComponent.impedance.sourceImpedanceOhm;
    if (r0 && r0 > 0) setZ0Re(r0);
    if (r0 && r0 > 0) setZ0Im(0);
    if (rs && rs > 0) {
      setUseSourcePower(true);
      setZsRe(rs);
      setZsIm(0);
    }
    if (rl && rl > 0) {
      setActivePresetId('custom');
      setNetworkLabel(`${selectedComponent.displayName} (RL=${rl} Ω)`);
      setTopology('single');
      setElements([{ id: 'r-node', label: 'R_L', kind: 'resistor', resistanceOhm: rl }]);
    }
  };

  const canImportFromNode = Boolean(
    selectedComponent?.impedance?.loadImpedanceOhm ||
      selectedComponent?.impedance?.referenceImpedanceOhm ||
      selectedComponent?.impedance?.sourceImpedanceOhm
  );

  const handleTopologyChange = (next: RfNetworkTopology) => {
    setActivePresetId('custom');
    setTopology(next);
    if (next === 'single' && elements.length > 1) {
      setElements([elements[0]]);
    } else if ((next === 'series' || next === 'parallel') && elements.length < 2) {
      setElements([
        ...elements,
        {
          id: `el-${Date.now()}`,
          label: `L${elements.length + 1}`,
          kind: 'inductor',
          inductanceH: 100e-9,
        },
      ]);
    }
  };

  const handleAddElement = (kind: RfElementKind) => {
    setActivePresetId('custom');
    const idx = elements.length + 1;
    const nextEl: RfElementConfig =
      kind === 'resistor'
        ? { id: `el-${Date.now()}`, label: `R${idx}`, kind, resistanceOhm: 50 }
        : kind === 'inductor'
        ? { id: `el-${Date.now()}`, label: `L${idx}`, kind, inductanceH: 500e-9 }
        : { id: `el-${Date.now()}`, label: `C${idx}`, kind, capacitanceF: 220e-12 };
    if (topology === 'single') {
      setTopology('series');
    }
    setElements((prev) => [...prev, nextEl]);
  };

  const handleUpdateElement = (id: string, patch: Partial<RfElementConfig>) => {
    setActivePresetId('custom');
    setElements((prev) => prev.map((el) => (el.id === id ? { ...el, ...patch } : el)));
  };

  const handleRemoveElement = (id: string) => {
    if (elements.length <= (topology === 'single' ? 1 : 2)) return;
    setActivePresetId('custom');
    setElements((prev) => prev.filter((el) => el.id !== id));
  };

  const startUnit = pickUnitScale(sweep.startHz, FREQ_UNITS);
  const stopUnit = pickUnitScale(sweep.stopHz, FREQ_UNITS);

  return (
    <div className="space-y-2.5 text-xs">
      {learningMode === 'beginner' && (
        <div className="rounded-lg border border-[var(--ml-accent)]/30 bg-[var(--ml-accent-soft)]/50 px-2.5 py-2 text-[11px] leading-snug text-[var(--ml-text-body)]">
          <strong className="text-[var(--ml-text-primary)]">New to RF / Smith charts?</strong>{' '}
          Start with <strong>Impedance &amp; Smith</strong> to see how close a load is to 50 Ω (the center dot means zero reflection). Switch to <strong>Intermediate</strong> or <strong>Advanced</strong> in the top bar for deeper noise, matching, calibration, and uncertainty tools.
        </div>
      )}
      {/* Sub-view switcher + RF Glossary trigger */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="RF analysis views"
          className="inline-flex flex-wrap items-center gap-0.5 rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] p-0.5 text-[11px]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'impedance'}
            tabIndex={subView === 'impedance' ? 0 : -1}
            onKeyDown={(e) => handleRovingTabKeyDown(e)}
            onClick={() => setSubView('impedance')}
            className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-1px] focus-visible:outline-[var(--ml-accent)] ${
              subView === 'impedance'
                ? 'bg-[var(--ml-bg-surface)] text-[var(--ml-accent-text)] shadow-sm'
                : 'text-[var(--ml-text-muted)] hover:text-[var(--ml-text-primary)]'
            }`}
          >
            Impedance &amp; Smith
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'transmission-line'}
            tabIndex={subView === 'transmission-line' ? 0 : -1}
            onKeyDown={(e) => handleRovingTabKeyDown(e)}
            onClick={() => setSubView('transmission-line')}
            className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-1px] focus-visible:outline-[var(--ml-accent)] ${
              subView === 'transmission-line'
                ? 'bg-[var(--ml-bg-surface)] text-[var(--ml-accent-text)] shadow-sm'
                : 'text-[var(--ml-text-muted)] hover:text-[var(--ml-text-primary)]'
            }`}
          >
            Transmission Line
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subView === 'two-port'}
            tabIndex={subView === 'two-port' ? 0 : -1}
            onKeyDown={(e) => handleRovingTabKeyDown(e)}
            onClick={() => setSubView('two-port')}
            className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-1px] focus-visible:outline-[var(--ml-accent)] ${
              subView === 'two-port'
                ? 'bg-[var(--ml-bg-surface)] text-[var(--ml-accent-text)] shadow-sm'
                : 'text-[var(--ml-text-muted)] hover:text-[var(--ml-text-primary)]'
            }`}
          >
            Two-Port / S-Parameters
          </button>
        </div>

        <button
          type="button"
          onClick={() =>
            setGlossaryCategory(
              subView === 'transmission-line'
                ? 'transmission-line'
                : subView === 'two-port'
                ? 'two-port'
                : 'all'
            )
          }
          aria-expanded={glossaryCategory !== null}
          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ml-text-primary)] hover:border-[var(--ml-accent)]/60 hover:text-[var(--ml-accent-text)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--ml-accent)]"
        >
          <BookOpen className="h-3.5 w-3.5 shrink-0 text-[var(--ml-accent-text)]" aria-hidden="true" />
          <span>RF Glossary</span>
        </button>
      </div>

      {glossaryCategory !== null && (
        <RfGlossaryDrawer
          initialCategory={glossaryCategory}
          learningMode={learningMode}
          onClose={() => setGlossaryCategory(null)}
        />
      )}

      {subView === 'transmission-line' ? (
        <TransmissionLinePanel
          learningMode={learningMode}
          onOpenGlossary={() => setGlossaryCategory('transmission-line')}
          onExportCsv={onExportTransmissionLineCsv}
          onPrintReport={onPrintTransmissionLineReport}
        />
      ) : subView === 'two-port' ? (
        <TwoPortAnalysisPanel
          learningMode={learningMode}
          onOpenGlossary={() => setGlossaryCategory('two-port')}
          onExportCsv={onExportTwoPortCsv}
          onPrintReport={onPrintTwoPortReport}
        />
      ) : (
        <>
          {/* Honest scientific scope banner */}
      <div className="flex items-start gap-2 rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)]/70 px-2.5 py-1.5 text-[11px] text-[var(--ml-text-body)]">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--ml-accent-text)]" aria-hidden="true" />
        <p className="leading-snug">
          <strong className="text-[var(--ml-text-primary)]">Analytical frequency-domain RF model:</strong>{' '}
          Evaluates Z(ω) = R + jX, Γ, VSWR, return loss, and Smith chart trajectories. Does{' '}
          <strong>not</strong> alter the time-domain numerical waveform solver or Friis cascaded
          noise-figure model.
        </p>
      </div>

      {/* Top toolbar: Preset selector + Node import + RF Report export */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/40 px-2.5 py-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--ml-text-muted)]">
            <span className="font-medium">Preset</span>
            <select
              aria-label="RF impedance network preset"
              value={activePresetId}
              onChange={(e) => applyPreset(e.target.value)}
              className="ml-select !min-h-[28px] !py-0.5 !pl-2 !pr-6 !text-[11px] !rounded-md"
            >
              {RF_ANALYSIS_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
              {activePresetId === 'custom' && <option value="custom">Custom Network</option>}
            </select>
          </label>

          {canImportFromNode && selectedComponent && (
            <button
              type="button"
              onClick={handleLoadFromProbedNode}
              className="inline-flex min-h-[28px] items-center rounded-md border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-2 text-[10.5px] font-medium text-[var(--ml-text-body)] hover:border-[var(--ml-accent)]/60 hover:text-[var(--ml-accent-text)] cursor-pointer"
            >
              Use {selectedComponent.displayName} R
            </button>
          )}
        </div>

        {reportData && (onExportCsv || onPrintReport) && (
          <div className="flex items-center gap-1">
            {onExportCsv && (
              <button
                type="button"
                onClick={() => onExportCsv(reportData)}
                className="inline-flex min-h-[28px] items-center gap-1 rounded-md border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-2 text-[10.5px] font-medium text-[var(--ml-text-body)] hover:bg-[var(--ml-bg-subtle)] cursor-pointer"
              >
                <Download className="h-3 w-3" aria-hidden="true" />
                <span>CSV</span>
              </button>
            )}
            {onPrintReport && (
              <button
                type="button"
                onClick={() => onPrintReport(reportData)}
                className="inline-flex min-h-[28px] items-center gap-1 rounded-md border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] px-2 text-[10.5px] font-medium text-[var(--ml-text-body)] hover:bg-[var(--ml-bg-subtle)] cursor-pointer"
              >
                <Printer className="h-3 w-3" aria-hidden="true" />
                <span>Print Report</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Main 3-column responsive grid: Controls | Smith Chart | Readouts & Response */}
      <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-12">
        {/* Left: Network & Sweep Configuration */}
        <div className="space-y-2 lg:col-span-4">
          {/* Topology + Z0 */}
          <div className="rounded-xl border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[var(--ml-text-primary)]">
                Impedance Network
              </span>
              <div className="inline-flex rounded border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] p-0.5 text-[10px]">
                {(['single', 'series', 'parallel'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={topology === t}
                    onClick={() => handleTopologyChange(t)}
                    className={`rounded px-1.5 py-0.5 capitalize cursor-pointer ${
                      topology === t
                        ? 'bg-[var(--ml-bg-surface)] font-semibold text-[var(--ml-accent-text)] shadow-sm'
                        : 'text-[var(--ml-text-muted)] hover:text-[var(--ml-text-primary)]'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {/* Elements list */}
            <div className="space-y-1.5">
              {elements.map((el) => {
                const lUnit =
                  el.kind === 'inductor'
                    ? pickUnitScale(el.inductanceH ?? 1e-6, INDUCTANCE_UNITS)
                    : null;
                const cUnit =
                  el.kind === 'capacitor'
                    ? pickUnitScale(el.capacitanceF ?? 1e-12, CAPACITANCE_UNITS)
                    : null;
                return (
                  <div
                    key={el.id}
                    className="rounded-lg border border-[var(--ml-border-subtle)] bg-[var(--ml-bg-subtle)]/50 p-1.5 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-mono text-[10.5px] font-semibold text-[var(--ml-text-primary)]">
                        {el.label} ({el.kind})
                      </span>
                      {elements.length > (topology === 'single' ? 1 : 2) && (
                        <button
                          type="button"
                          onClick={() => handleRemoveElement(el.id)}
                          aria-label={`Remove ${el.label}`}
                          className="rounded p-0.5 text-[var(--ml-text-muted)] hover:bg-rose-500/10 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {el.kind === 'resistor' && (
                        <label className="inline-flex items-center gap-1 text-[10.5px] text-[var(--ml-text-muted)]">
                          <span>R</span>
                          <input
                            type="number"
                            min={0.01}
                            step="any"
                            aria-label={`${el.label} resistance in ohms`}
                            value={el.resistanceOhm ?? ''}
                            onChange={(e) =>
                              handleUpdateElement(el.id, {
                                resistanceOhm: e.target.value === '' ? null : Number(e.target.value),
                              })
                            }
                            className="ml-input !min-h-[24px] !w-[72px] !px-1.5 !py-0 !text-[10.5px] font-mono tabular-nums"
                          />
                          <span>Ω</span>
                        </label>
                      )}

                      {el.kind === 'inductor' && lUnit && (
                        <>
                          <label className="inline-flex items-center gap-1 text-[10.5px] text-[var(--ml-text-muted)]">
                            <span>L</span>
                            <input
                              type="number"
                              min={0.001}
                              step="any"
                              aria-label={`${el.label} inductance`}
                              value={
                                el.inductanceH
                                  ? Number((el.inductanceH / lUnit.scale).toPrecision(5))
                                  : ''
                              }
                              onChange={(e) =>
                                handleUpdateElement(el.id, {
                                  inductanceH:
                                    e.target.value === ''
                                      ? null
                                      : Number(e.target.value) * lUnit.scale,
                                })
                              }
                              className="ml-input !min-h-[24px] !w-[64px] !px-1.5 !py-0 !text-[10.5px] font-mono tabular-nums"
                            />
                            <select
                              aria-label={`${el.label} inductance unit`}
                              value={lUnit.label}
                              onChange={(e) => {
                                const unit = INDUCTANCE_UNITS.find((u) => u.label === e.target.value);
                                if (!unit || !el.inductanceH) return;
                                const displayed = el.inductanceH / lUnit.scale;
                                handleUpdateElement(el.id, {
                                  inductanceH: displayed * unit.scale,
                                });
                              }}
                              className="ml-select !min-h-[24px] !py-0 !pl-1 !pr-4 !text-[10px] font-mono"
                            >
                              {INDUCTANCE_UNITS.map((u) => (
                                <option key={u.label} value={u.label}>
                                  {u.label}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="inline-flex items-center gap-1 text-[10px] text-[var(--ml-text-muted)]">
                            <span>ESR</span>
                            <input
                              type="number"
                              min={0}
                              step="any"
                              placeholder="0"
                              aria-label={`${el.label} optional ESR in ohms`}
                              value={el.resistanceOhm ?? ''}
                              onChange={(e) =>
                                handleUpdateElement(el.id, {
                                  resistanceOhm:
                                    e.target.value === '' ? null : Number(e.target.value),
                                })
                              }
                              className="ml-input !min-h-[24px] !w-[48px] !px-1 !py-0 !text-[10px] font-mono tabular-nums"
                            />
                            <span>Ω</span>
                          </label>
                        </>
                      )}

                      {el.kind === 'capacitor' && cUnit && (
                        <>
                          <label className="inline-flex items-center gap-1 text-[10.5px] text-[var(--ml-text-muted)]">
                            <span>C</span>
                            <input
                              type="number"
                              min={0.001}
                              step="any"
                              aria-label={`${el.label} capacitance`}
                              value={
                                el.capacitanceF
                                  ? Number((el.capacitanceF / cUnit.scale).toPrecision(5))
                                  : ''
                              }
                              onChange={(e) =>
                                handleUpdateElement(el.id, {
                                  capacitanceF:
                                    e.target.value === ''
                                      ? null
                                      : Number(e.target.value) * cUnit.scale,
                                })
                              }
                              className="ml-input !min-h-[24px] !w-[64px] !px-1.5 !py-0 !text-[10.5px] font-mono tabular-nums"
                            />
                            <select
                              aria-label={`${el.label} capacitance unit`}
                              value={cUnit.label}
                              onChange={(e) => {
                                const unit = CAPACITANCE_UNITS.find((u) => u.label === e.target.value);
                                if (!unit || !el.capacitanceF) return;
                                const displayed = el.capacitanceF / cUnit.scale;
                                handleUpdateElement(el.id, {
                                  capacitanceF: displayed * unit.scale,
                                });
                              }}
                              className="ml-select !min-h-[24px] !py-0 !pl-1 !pr-4 !text-[10px] font-mono"
                            >
                              {CAPACITANCE_UNITS.map((u) => (
                                <option key={u.label} value={u.label}>
                                  {u.label}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="inline-flex items-center gap-1 text-[10px] text-[var(--ml-text-muted)]">
                            <span>ESR</span>
                            <input
                              type="number"
                              min={0}
                              step="any"
                              placeholder="0"
                              aria-label={`${el.label} optional ESR in ohms`}
                              value={el.resistanceOhm ?? ''}
                              onChange={(e) =>
                                handleUpdateElement(el.id, {
                                  resistanceOhm:
                                    e.target.value === '' ? null : Number(e.target.value),
                                })
                              }
                              className="ml-input !min-h-[24px] !w-[48px] !px-1 !py-0 !text-[10px] font-mono tabular-nums"
                            />
                            <span>Ω</span>
                          </label>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {elements.length < 6 && (
              <div className="flex items-center gap-1 pt-0.5">
                {(['resistor', 'inductor', 'capacitor'] as const).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => handleAddElement(kind)}
                    className="inline-flex items-center gap-0.5 rounded border border-dashed border-[var(--ml-border-strong)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--ml-text-muted)] hover:border-[var(--ml-accent)] hover:text-[var(--ml-accent-text)] cursor-pointer"
                  >
                    <Plus className="h-2.5 w-2.5" aria-hidden="true" />
                    <span className="uppercase">{kind[0]}</span>
                  </button>
                ))}
              </div>
            )}

            {/* Reference Z0 */}
            <div className="border-t border-[var(--ml-border-subtle)] pt-1.5 space-y-1">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10.5px] font-semibold text-[var(--ml-text-secondary)]">
                  Reference Z<sub>0</sub> (Ω)
                </span>
                <div className="flex gap-1">
                  {[50, 75, 600].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => {
                        setZ0Re(r);
                        setZ0Im(0);
                      }}
                      className={`rounded border px-1 py-0.5 font-mono text-[9.5px] cursor-pointer ${
                        z0Re === r && z0Im === 0
                          ? 'border-[var(--ml-accent)] bg-[var(--ml-accent-soft)] text-[var(--ml-accent-text)] font-semibold'
                          : 'border-[var(--ml-border)] text-[var(--ml-text-muted)] hover:text-[var(--ml-text-primary)]'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-1.5 font-mono text-[10.5px]">
                <input
                  type="number"
                  step="any"
                  aria-label="Reference resistance R0"
                  value={z0Re}
                  onChange={(e) => setZ0Re(Number(e.target.value))}
                  className="ml-input !min-h-[24px] !w-[68px] !px-1.5 !py-0 !text-[10.5px] tabular-nums"
                />
                <span className="text-[var(--ml-text-muted)]">+ j</span>
                <input
                  type="number"
                  step="any"
                  aria-label="Reference reactance X0"
                  value={z0Im}
                  onChange={(e) => setZ0Im(Number(e.target.value))}
                  className="ml-input !min-h-[24px] !w-[68px] !px-1.5 !py-0 !text-[10.5px] tabular-nums"
                />
                <span className="text-[var(--ml-text-muted)]">Ω</span>
              </div>
            </div>
          </div>

          {/* Sweep controls */}
          <div className="rounded-xl border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] p-2.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[var(--ml-text-primary)]">
                Frequency Sweep
              </span>
              <div className="inline-flex rounded border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] p-0.5 text-[10px]">
                {(['linear', 'logarithmic'] as const).map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    aria-pressed={sweep.spacing === sp}
                    onClick={() => setSweep((prev) => ({ ...prev, spacing: sp }))}
                    className={`rounded px-1.5 py-0.5 cursor-pointer ${
                      sweep.spacing === sp
                        ? 'bg-[var(--ml-bg-surface)] font-semibold text-[var(--ml-accent-text)] shadow-sm'
                        : 'text-[var(--ml-text-muted)]'
                    }`}
                  >
                    {sp === 'linear' ? 'Lin' : 'Log'}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <label className="space-y-0.5 text-[10px] text-[var(--ml-text-muted)]">
                <span>Start</span>
                <div className="flex gap-1">
                  <input
                    type="number"
                    min={0.001}
                    step="any"
                    aria-label="Sweep start frequency"
                    value={Number((sweep.startHz / startUnit.scale).toPrecision(4))}
                    onChange={(e) =>
                      setSweep((prev) => ({
                        ...prev,
                        startHz: Number(e.target.value) * startUnit.scale,
                      }))
                    }
                    className="ml-input !min-h-[24px] w-full !px-1.5 !py-0 !text-[10.5px] font-mono tabular-nums"
                  />
                  <select
                    aria-label="Start frequency unit"
                    value={startUnit.label}
                    onChange={(e) => {
                      const u = FREQ_UNITS.find((item) => item.label === e.target.value);
                      if (!u) return;
                      setSweep((prev) => ({
                        ...prev,
                        startHz: (prev.startHz / startUnit.scale) * u.scale,
                      }));
                    }}
                    className="ml-select !min-h-[24px] !py-0 !pl-1 !pr-4 !text-[10px] font-mono"
                  >
                    {FREQ_UNITS.map((u) => (
                      <option key={u.label} value={u.label}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                </div>
              </label>

              <label className="space-y-0.5 text-[10px] text-[var(--ml-text-muted)]">
                <span>Stop</span>
                <div className="flex gap-1">
                  <input
                    type="number"
                    min={0.001}
                    step="any"
                    aria-label="Sweep stop frequency"
                    value={Number((sweep.stopHz / stopUnit.scale).toPrecision(4))}
                    onChange={(e) =>
                      setSweep((prev) => ({
                        ...prev,
                        stopHz: Number(e.target.value) * stopUnit.scale,
                      }))
                    }
                    className="ml-input !min-h-[24px] w-full !px-1.5 !py-0 !text-[10.5px] font-mono tabular-nums"
                  />
                  <select
                    aria-label="Stop frequency unit"
                    value={stopUnit.label}
                    onChange={(e) => {
                      const u = FREQ_UNITS.find((item) => item.label === e.target.value);
                      if (!u) return;
                      setSweep((prev) => ({
                        ...prev,
                        stopHz: (prev.stopHz / stopUnit.scale) * u.scale,
                      }));
                    }}
                    className="ml-select !min-h-[24px] !py-0 !pl-1 !pr-4 !text-[10px] font-mono"
                  >
                    {FREQ_UNITS.map((u) => (
                      <option key={u.label} value={u.label}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                </div>
              </label>
            </div>

            <label className="flex items-center justify-between gap-2 text-[10px] text-[var(--ml-text-muted)]">
              <span>Points ({MIN_RF_SWEEP_POINTS}–{MAX_RF_SWEEP_POINTS})</span>
              <input
                type="number"
                min={MIN_RF_SWEEP_POINTS}
                max={MAX_RF_SWEEP_POINTS}
                step={1}
                aria-label="Number of sweep points"
                value={sweep.points}
                onChange={(e) =>
                  setSweep((prev) => ({ ...prev, points: Number(e.target.value) }))
                }
                className="ml-input !min-h-[24px] !w-[70px] !px-1.5 !py-0 !text-[10.5px] font-mono tabular-nums"
              />
            </label>
          </div>
        </div>

        {/* Center: Interactive Smith Chart */}
        <div className="lg:col-span-4 flex flex-col gap-2">
          {sweepResult.ok ? (
            <>
              <SmithChart
                points={sweepResult.points}
                selectedIndex={clampedIndex}
                onSelectIndex={setSelectedIndex}
                className="flex-1"
              />
              <label className="flex items-center gap-2 px-1 text-[10.5px] text-[var(--ml-text-muted)]">
                <span className="whitespace-nowrap font-medium">Inspect f</span>
                <input
                  type="range"
                  min={0}
                  max={Math.max(0, sweepResult.points.length - 1)}
                  step={1}
                  aria-label="Selected frequency sweep index"
                  value={clampedIndex}
                  onChange={(e) => setSelectedIndex(Number(e.target.value))}
                  className="flex-1 accent-[var(--ml-accent)] cursor-pointer"
                />
                <span className="font-mono text-[10.5px] font-semibold tabular-nums text-[var(--ml-text-primary)] whitespace-nowrap">
                  {selectedPoint ? formatFrequencyHz(selectedPoint.frequencyHz) : '—'}
                </span>
              </label>
            </>
          ) : (
            <div
              role="alert"
              className="flex h-full min-h-[220px] flex-col items-center justify-center rounded-xl border border-rose-500/35 bg-rose-500/10 p-4 text-center text-rose-800 dark:text-rose-200"
            >
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              <div className="mt-1.5 text-xs font-semibold">Invalid RF Configuration</div>
              <p className="mt-1 max-w-xs text-[11px] leading-relaxed">{sweepResult.error}</p>
            </div>
          )}
        </div>

        {/* Right: Matching Readout & Frequency Response */}
        <div className="space-y-2 lg:col-span-4">
          {sweepResult.ok && (
            <RfResponseMiniChart
              points={sweepResult.points}
              selectedIndex={clampedIndex}
              onSelectIndex={setSelectedIndex}
              spacing={sweep.spacing}
            />
          )}

          {selectedPoint && selectedMatching && (
            <div className="rounded-xl border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] p-2.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[var(--ml-text-primary)]">
                  Matching @ {formatFrequencyHz(selectedPoint.frequencyHz)}
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                    selectedMatching.isMatched
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : !selectedMatching.isRealReference || !selectedMatching.isPassiveLoad
                      ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                      : 'bg-[var(--ml-bg-subtle)] text-[var(--ml-text-secondary)]'
                  }`}
                >
                  {selectedMatching.isMatched
                    ? 'Matched'
                    : !selectedMatching.isRealReference
                    ? 'Complex Z₀'
                    : !selectedMatching.isPassiveLoad
                    ? 'Non-passive'
                    : 'Mismatch'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-x-2 gap-y-1 font-mono text-[10.5px] tabular-nums">
                <div className="text-[var(--ml-text-muted)]">Z<sub>L</sub></div>
                <div className="text-right font-semibold text-[var(--ml-text-primary)]">
                  {formatComplexOhm(selectedPoint.loadImpedance, 2)}
                </div>
                <div className="text-[var(--ml-text-muted)]">|Z<sub>L</sub>| ∠θ</div>
                <div className="text-right text-[var(--ml-text-primary)]">
                  {selectedPoint.loadImpedance.magnitudeOhm.toFixed(2)} Ω ∠
                  {selectedPoint.loadImpedance.phaseDeg.toFixed(1)}°
                </div>
                <div className="text-[var(--ml-text-muted)]">z = Z<sub>L</sub>/Z<sub>0</sub></div>
                <div className="text-right text-[var(--ml-text-primary)]">
                  {formatComplex(selectedPoint.normalizedImpedance, 3)}
                </div>
                <div className="text-[var(--ml-text-muted)]">Γ = (Z<sub>L</sub>−Z<sub>0</sub>)/(Z<sub>L</sub>+Z<sub>0</sub>)</div>
                <div className="text-right text-[var(--ml-text-primary)]">
                  {formatComplex(selectedPoint.reflectionCoefficient, 3)}
                </div>
                <div className="text-[var(--ml-text-muted)]">Return Loss</div>
                <div className="text-right font-semibold text-[var(--ml-text-primary)]">
                  {formatMetric(selectedPoint.returnLossDb, 2, ' dB')}
                </div>
                <div className="text-[var(--ml-text-muted)]">VSWR</div>
                <div className="text-right font-semibold text-[var(--ml-text-primary)]">
                  {formatMetric(selectedPoint.vswr, 2, ':1')}
                </div>
                <div className="text-[var(--ml-text-muted)]">P<sub>ref</sub> / P<sub>inc</sub> (|Γ|²)</div>
                <div className="text-right text-[var(--ml-text-primary)]">
                  {selectedPoint.reflectedPowerFraction !== null
                    ? `${(selectedPoint.reflectedPowerFraction * 100).toFixed(2)}%`
                    : '—'}
                </div>
                <div className="text-[var(--ml-text-muted)]">Mismatch Loss</div>
                <div className="text-right text-[var(--ml-text-primary)]">
                  {formatMetric(selectedPoint.mismatchLossDb, 3, ' dB')}
                </div>
              </div>

              {/* Optional Delivered vs Available Power */}
              <div className="border-t border-[var(--ml-border-subtle)] pt-1.5 space-y-1">
                <label className="flex items-center justify-between gap-2 text-[10px] text-[var(--ml-text-muted)] cursor-pointer">
                  <span className="font-semibold text-[var(--ml-text-secondary)]">
                    Delivered vs. Available Power (Z<sub>S</sub>)
                  </span>
                  <input
                    type="checkbox"
                    checked={useSourcePower}
                    onChange={(e) => setUseSourcePower(e.target.checked)}
                    className="accent-[var(--ml-accent)]"
                  />
                </label>
                {useSourcePower && (
                  <>
                    <div className="flex flex-wrap items-center gap-1 font-mono text-[10px]">
                      <span>V<sub>S</sub></span>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        aria-label="Open-circuit RMS source voltage"
                        value={vsRms}
                        onChange={(e) => setVsRms(Number(e.target.value))}
                        className="ml-input !min-h-[22px] !w-[44px] !px-1 !py-0 !text-[10px] tabular-nums"
                      />
                      <span>V, Z<sub>S</sub></span>
                      <input
                        type="number"
                        step="any"
                        aria-label="Source resistance RS"
                        value={zsRe}
                        onChange={(e) => setZsRe(Number(e.target.value))}
                        className="ml-input !min-h-[22px] !w-[46px] !px-1 !py-0 !text-[10px] tabular-nums"
                      />
                      <span>+j</span>
                      <input
                        type="number"
                        step="any"
                        aria-label="Source reactance XS"
                        value={zsIm}
                        onChange={(e) => setZsIm(Number(e.target.value))}
                        className="ml-input !min-h-[22px] !w-[44px] !px-1 !py-0 !text-[10px] tabular-nums"
                      />
                    </div>
                    {selectedMatching.powerAnalysis && (
                      <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 rounded bg-[var(--ml-bg-subtle)]/70 px-1.5 py-1 font-mono text-[10px] tabular-nums">
                        <span className="text-[var(--ml-text-muted)]">P<sub>delivered</sub></span>
                        <span className="text-right text-[var(--ml-text-primary)]">
                          {(selectedMatching.powerAnalysis.deliveredPowerW * 1e3).toFixed(3)} mW
                        </span>
                        <span className="text-[var(--ml-text-muted)]">P<sub>available</sub></span>
                        <span className="text-right text-[var(--ml-text-primary)]">
                          {selectedMatching.powerAnalysis.availablePowerW !== null
                            ? `${(selectedMatching.powerAnalysis.availablePowerW * 1e3).toFixed(3)} mW`
                            : '—'}
                        </span>
                        <span className="text-[var(--ml-text-muted)]">P<sub>L</sub> / P<sub>av</sub></span>
                        <span className="text-right text-[var(--ml-text-primary)]">
                          {selectedMatching.powerAnalysis.powerTransferEfficiency !== null
                            ? `${(selectedMatching.powerAnalysis.powerTransferEfficiency * 100).toFixed(2)}%${selectedMatching.powerAnalysis.isConjugateMatched ? ' (conj. match)' : ''}`
                            : '—'}
                        </span>
                      </div>
                    )}
                  </>
                )}
              </div>

              {sweepResult.bestMatchPoint && sweepResult.worstMatchPoint && (
                <div className="border-t border-[var(--ml-border-subtle)] pt-1 flex flex-wrap justify-between gap-1 text-[10px] font-mono text-[var(--ml-text-muted)]">
                  <span>
                    Best: <strong className="text-emerald-700 dark:text-emerald-300">{formatFrequencyHz(sweepResult.bestMatchPoint.frequencyHz)}</strong> (|Γ|={sweepResult.bestMatchPoint.reflectionMagnitude.toFixed(3)})
                  </span>
                  <span>
                    Worst: <strong className="text-[var(--ml-text-primary)]">{formatFrequencyHz(sweepResult.worstMatchPoint.frequencyHz)}</strong> (|Γ|={sweepResult.worstMatchPoint.reflectionMagnitude.toFixed(3)})
                  </span>
                </div>
              )}
            </div>
          )}

          {sweepResult.warnings.length > 0 && (
            <div className="space-y-1 rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1.5 text-[10.5px] text-amber-900 dark:text-amber-200">
              {sweepResult.warnings.map((w, idx) => (
                <p key={idx} className="leading-snug">
                  {w}
                </p>
              ))}
            </div>
          )}
        </div>
      </div>
        </>
      )}
    </div>
  );
}
