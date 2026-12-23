import { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Copy,
  HelpCircle,
  PanelRightClose,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Unlink,
} from 'lucide-react';
import {
  getCategoryMeta,
  getComponentDefinition,
  getTerminalMaxConnections,
  validateComponentParams,
} from '../../content/virtualLab/componentRegistry';
import { formatSignalDomainLabel } from '../../features/virtual-lab/circuitGraph';
import {
  componentSupportsAnyImpedance,
  getComponentImpedanceSupport,
  validateImpedanceOhm,
} from '../../features/virtual-lab/impedanceModel';
import {
  getParameterVisibilityLevel,
  getSafeComponentEducation,
  isLevelVisibleInMode,
} from '../../features/virtual-lab/learningExperience';
import { ParameterSlider } from '../ui/ParameterSlider';
import type {
  CircuitGraphAnalysis,
  LearningMode,
  ParameterEducationMeta,
  VirtualComponentInstance,
  VirtualConnection,
  VirtualParameterDef,
  VirtualParameterValue,
} from '../../types/virtualLab';
import {
  componentSupportsAnyNoise,
  getComponentNoiseSupport,
  validateNoiseBandwidthHz,
  validateNoiseFigureDb,
  validateTemperatureK,
} from '../../features/virtual-lab/noiseModel';
import {
  IMPEDANCE_PRESETS_OHM,
  type ComponentImpedanceConfig,
} from '../../types/virtualLabImpedance';
import type { ComponentNoiseConfig } from '../../types/virtualLabNoise';
import { CATEGORY_ACCENT_STYLES, ComponentSymbol } from './ComponentSymbol';

interface ImpedanceFieldControlProps {
  id: string;
  label: string;
  shortLabel: string;
  value: number | null | undefined;
  onCommit: (nextValue: number | null) => void;
}

function ImpedanceFieldControl({
  id,
  label,
  shortLabel,
  value,
  onCommit,
}: ImpedanceFieldControlProps) {
  const isPreset =
    value !== null &&
    value !== undefined &&
    (IMPEDANCE_PRESETS_OHM as readonly number[]).includes(value);
  const initialMode = value == null ? 'none' : isPreset ? String(value) : 'custom';

  const [mode, setMode] = useState<string>(initialMode);
  const [customDraft, setCustomDraft] = useState<string>(
    value != null ? String(value) : ''
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const nextIsPreset =
      value !== null &&
      value !== undefined &&
      (IMPEDANCE_PRESETS_OHM as readonly number[]).includes(value);
    setMode(value == null ? 'none' : nextIsPreset ? String(value) : 'custom');
    setCustomDraft(value != null ? String(value) : '');
    setError(null);
  }, [value, id]);

  const handleModeChange = (nextMode: string) => {
    setMode(nextMode);
    setError(null);
    if (nextMode === 'none') {
      setCustomDraft('');
      onCommit(null);
      return;
    }
    if (nextMode === 'custom') {
      if (value != null) {
        setCustomDraft(String(value));
      }
      return;
    }
    const presetOhm = Number(nextMode);
    setCustomDraft(String(presetOhm));
    onCommit(presetOhm);
  };

  const handleCustomChange = (raw: string) => {
    setCustomDraft(raw);
    if (raw.trim() === '') {
      setError(null);
      onCommit(null);
      return;
    }
    const res = validateImpedanceOhm(raw);
    if (!res.valid) {
      setError(res.error ?? 'Invalid resistance value.');
      return;
    }
    setError(null);
    onCommit(res.value);
  };

  return (
    <div className="py-2 space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={`${id}-preset`}
          className="text-xs font-medium text-[var(--ml-text-secondary)]"
        >
          {label} <span className="font-mono text-[10.5px] text-[var(--ml-text-muted)]">({shortLabel})</span>
        </label>
        <span className="font-mono text-[11px] text-[var(--ml-text-muted)] tabular-nums">
          {value != null ? `${value} Ω` : 'Unset'}
        </span>
      </div>

      <div className="flex items-center gap-1.5">
        <select
          id={`${id}-preset`}
          value={mode}
          onChange={(e) => handleModeChange(e.target.value)}
          className="ml-select !min-h-[34px] !py-1 !pl-2 !pr-6 !text-xs !rounded-lg flex-1 min-w-0"
        >
          <option value="none">None (unset)</option>
          {IMPEDANCE_PRESETS_OHM.map((ohm) => (
            <option key={ohm} value={String(ohm)}>
              {ohm} Ω
            </option>
          ))}
          <option value="custom">Custom…</option>
        </select>

        {mode === 'custom' && (
          <div className="flex items-center gap-1 shrink-0 w-[108px]">
            <input
              id={`${id}-custom`}
              type="number"
              inputMode="decimal"
              step="any"
              min="0"
              placeholder="e.g. 100"
              aria-label={`${label} in ohms`}
              aria-invalid={error !== null}
              value={customDraft}
              onChange={(e) => handleCustomChange(e.target.value)}
              className={`ml-input !min-h-[34px] w-full !rounded-lg !px-2 !py-1 font-mono !text-xs tabular-nums ${
                error ? '!border-rose-500' : ''
              }`}
            />
            <span className="font-mono text-xs text-[var(--ml-text-muted)] shrink-0">Ω</span>
          </div>
        )}
      </div>

      {error && (
        <p role="alert" className="text-[10.5px] font-medium text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}
    </div>
  );
}

interface PropertiesPanelProps {
  components: VirtualComponentInstance[];
  connections: VirtualConnection[];
  selectedComponent: VirtualComponentInstance | null;
  selectedConnection: VirtualConnection | null;
  graphAnalysis: CircuitGraphAnalysis;
  totalComponentCount: number;
  onUpdateParam: (componentId: string, paramId: string, value: VirtualParameterValue) => void;
  onUpdateImpedance?: (componentId: string, impedance: ComponentImpedanceConfig) => void;
  onUpdateNoise?: (componentId: string, noise: ComponentNoiseConfig) => void;
  onRenameComponent: (componentId: string, displayName: string) => void;
  onResetParams: (componentId: string) => void;
  onDuplicateComponent: (componentId: string) => void;
  onDeleteComponent: (componentId: string) => void;
  onDeleteConnection: (connectionId: string) => void;
  learningMode?: LearningMode;
  onOpenHelp?: (definitionType: string) => void;
  onCollapse?: () => void;
  className?: string;
}

export function PropertiesPanel({
  components,
  connections,
  selectedComponent,
  selectedConnection,
  graphAnalysis,
  totalComponentCount,
  onUpdateParam,
  onUpdateImpedance,
  onUpdateNoise,
  onRenameComponent,
  onResetParams,
  onDuplicateComponent,
  onDeleteComponent,
  onDeleteConnection,
  learningMode = 'beginner',
  onOpenHelp,
  onCollapse,
  className = '',
}: PropertiesPanelProps) {
  const [showMoreParams, setShowMoreParams] = useState(false);
  const [showPhysicalModels, setShowPhysicalModels] = useState(false);

  useEffect(() => {
    setShowMoreParams(false);
    setShowPhysicalModels(false);
  }, [selectedComponent?.id, learningMode]);

  const definition = selectedComponent
    ? getComponentDefinition(selectedComponent.definitionType)
    : undefined;
  const education = definition ? getSafeComponentEducation(definition) : null;
  const validationErrors =
    selectedComponent && definition
      ? validateComponentParams(definition, selectedComponent.params)
      : {};
  const validationErrorCount = Object.keys(validationErrors).length;

  const selectedConnectionSource = selectedConnection
    ? components.find((c) => c.id === selectedConnection.sourceComponentId)
    : undefined;
  const selectedConnectionTarget = selectedConnection
    ? components.find((c) => c.id === selectedConnection.targetComponentId)
    : undefined;
  const selectedConnectionSourceTerm =
    selectedConnection && selectedConnectionSource
      ? getComponentDefinition(selectedConnectionSource.definitionType)?.terminals.find(
          (t) => t.id === selectedConnection.sourceTerminalId
        )
      : undefined;
  const selectedConnectionTargetTerm =
    selectedConnection && selectedConnectionTarget
      ? getComponentDefinition(selectedConnectionTarget.definitionType)?.terminals.find(
          (t) => t.id === selectedConnection.targetTerminalId
        )
      : undefined;
  const selectedConnectionCycle = selectedConnection
    ? graphAnalysis.cycles.find((c) => c.connectionIds.includes(selectedConnection.id))
    : undefined;

  const renderParamEducationNote = (
    param: VirtualParameterDef,
    pEd?: ParameterEducationMeta
  ) => {
    if (!pEd) return null;
    return (
      <div className="mt-1.5 rounded-md bg-[var(--ml-bg-subtle)]/70 px-2 py-1.5 text-[10.5px] leading-snug text-[var(--ml-text-muted)] space-y-0.5">
        <p className="text-[var(--ml-text-body)]">{pEd.shortExplanation}</p>
        {learningMode !== 'beginner' && (
          <p>
            <span className="font-semibold text-[var(--ml-text-secondary)]">Physical meaning:</span>{' '}
            {pEd.physicalMeaning}
          </p>
        )}
        <p>
          <span className="font-medium text-[var(--ml-text-secondary)]">↑ </span>
          {pEd.increaseEffect}{' '}
          <span className="font-medium text-[var(--ml-text-secondary)]">↓ </span>
          {pEd.decreaseEffect}
        </p>
        {pEd.recommendedStarterValue && (
          <p className="text-[var(--ml-accent-text)]">
            Starter: {pEd.recommendedStarterValue}
          </p>
        )}
      </div>
    );
  };

  const renderParamControl = (
    comp: VirtualComponentInstance,
    param: VirtualParameterDef
  ) => {
    const rawValue = comp.params[param.id] ?? param.defaultValue;
    const errorMsg = validationErrors[param.id];
    const pEd = education?.parameterExplanations[param.id];

    if (param.type === 'number') {
      const numericValue =
        typeof rawValue === 'number' && Number.isFinite(rawValue)
          ? rawValue
          : Number(param.defaultValue);
      return (
        <div key={`${comp.id}-${param.id}`} className="py-3 first:pt-0 last:pb-0">
          <ParameterSlider
            label={param.label}
            value={numericValue}
            min={param.min ?? 0}
            max={param.max ?? 100}
            step={param.step ?? 1}
            defaultValue={Number(param.defaultValue)}
            unit={param.unit}
            precision={param.precision ?? 1}
            hint={pEd ? undefined : param.description}
            showNumericInput
            variant="compact"
            onChange={(nextVal) => onUpdateParam(comp.id, param.id, nextVal)}
          />
          {renderParamEducationNote(param, pEd)}
          {errorMsg && (
            <p role="alert" className="mt-1.5 flex items-center gap-1 text-[11px] font-medium text-rose-700 dark:text-rose-300">
              <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{errorMsg}</span>
            </p>
          )}
        </div>
      );
    }

    if (param.type === 'select') {
      const selectId = `vlab-param-${comp.id}-${param.id}`;
      return (
        <div
          key={`${comp.id}-${param.id}`}
          className="py-3 border-b border-[var(--ml-border-subtle)] last:border-b-0 space-y-1.5"
        >
          <label
            htmlFor={selectId}
            className="block text-xs font-medium text-[var(--ml-text-primary)]"
          >
            {param.label}
          </label>
          <select
            id={selectId}
            value={String(rawValue)}
            aria-invalid={Boolean(errorMsg)}
            onChange={(e) => onUpdateParam(comp.id, param.id, e.target.value)}
            className={`ml-select !min-h-[38px] w-full !rounded-lg !py-1.5 !text-xs ${
              errorMsg ? '!border-rose-500/70' : ''
            }`}
          >
            {(param.options ?? []).map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          {errorMsg ? (
            <p role="alert" className="flex items-center gap-1 text-[11px] font-medium text-rose-700 dark:text-rose-300">
              <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{errorMsg}</span>
            </p>
          ) : pEd ? (
            renderParamEducationNote(param, pEd)
          ) : (
            param.description && (
              <p className="text-[11px] leading-relaxed text-[var(--ml-text-muted)]">
                {param.description}
              </p>
            )
          )}
        </div>
      );
    }

    if (param.type === 'boolean') {
      const checked = Boolean(rawValue);
      const toggleId = `vlab-param-${comp.id}-${param.id}`;
      return (
        <div
          key={`${comp.id}-${param.id}`}
          className="py-3 border-b border-[var(--ml-border-subtle)] last:border-b-0 space-y-1"
        >
          <div className="flex items-center justify-between gap-3">
            <label
              htmlFor={toggleId}
              className="text-xs font-medium text-[var(--ml-text-primary)] cursor-pointer"
            >
              {param.label}
            </label>
            <button
              id={toggleId}
              type="button"
              role="switch"
              aria-checked={checked}
              onClick={() => onUpdateParam(comp.id, param.id, !checked)}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ml-accent)] ${
                checked
                  ? 'border-[var(--ml-accent)] bg-[var(--ml-accent)]'
                  : 'border-[var(--ml-border-strong)] bg-[var(--ml-bg-inset)]'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-150 ${
                  checked ? 'translate-x-5.5' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>
          {pEd
            ? renderParamEducationNote(param, pEd)
            : param.description && (
                <p className="text-[11px] leading-relaxed text-[var(--ml-text-muted)]">
                  {param.description}
                </p>
              )}
        </div>
      );
    }

    const textId = `vlab-param-${comp.id}-${param.id}`;
    return (
      <div
        key={`${comp.id}-${param.id}`}
        className="py-3 border-b border-[var(--ml-border-subtle)] last:border-b-0 space-y-1.5"
      >
        <label
          htmlFor={textId}
          className="block text-xs font-medium text-[var(--ml-text-primary)]"
        >
          {param.label}
        </label>
        <input
          id={textId}
          type="text"
          value={String(rawValue)}
          aria-invalid={Boolean(errorMsg)}
          placeholder={param.placeholder}
          onChange={(e) => onUpdateParam(comp.id, param.id, e.target.value)}
          className={`ml-input !min-h-[38px] w-full !rounded-lg !py-1.5 !text-xs font-mono ${
            errorMsg ? '!border-rose-500/70' : ''
          }`}
        />
        {errorMsg ? (
          <p role="alert" className="flex items-center gap-1 text-[11px] font-medium text-rose-700 dark:text-rose-300">
            <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </p>
        ) : pEd ? (
          renderParamEducationNote(param, pEd)
        ) : (
          param.description && (
            <p className="text-[11px] leading-relaxed text-[var(--ml-text-muted)]">
              {param.description}
            </p>
          )
        )}
      </div>
    );
  };

  return (
    <aside
      aria-label="Component properties panel"
      className={`ml-card flex h-full flex-col overflow-hidden ${className}`}
    >
      <div className="border-b border-[var(--ml-border-subtle)] px-3.5 py-2.5 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-baseline gap-2 min-w-0">
          <h2 className="font-display text-sm font-semibold text-[var(--ml-text-primary)] truncate">
            {selectedConnection ? 'Wire Properties' : 'Properties'}
          </h2>
          {(selectedComponent || selectedConnection) && (
            <span className="font-mono text-[10.5px] text-[var(--ml-text-muted)] truncate max-w-[115px]">
              {selectedConnection ? selectedConnection.id : selectedComponent?.id}
            </span>
          )}
        </div>
        {onCollapse && (
          <button
            type="button"
            onClick={onCollapse}
            aria-label="Collapse Properties panel"
            title="Collapse Properties panel"
            className="hidden lg:inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[var(--ml-text-muted)] hover:bg-[var(--ml-bg-subtle)] hover:text-[var(--ml-text-primary)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--ml-accent)]"
          >
            <PanelRightClose className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {selectedConnection ? (
        <>
          <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-4">
            <div className="space-y-2">
              <div className="text-[11px] font-semibold tracking-wide text-[var(--ml-text-muted)]">
                Signal Path
              </div>
              <div className="rounded-xl border border-[var(--ml-border)] bg-[var(--ml-bg-plot)] p-3 space-y-2.5 text-xs">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--ml-text-muted)]">
                    Source (OUT)
                  </div>
                  <div className="mt-0.5 font-semibold text-[var(--ml-text-primary)]">
                    {selectedConnectionSource?.displayName ?? selectedConnection.sourceComponentId}
                  </div>
                  <div className="font-mono text-[11px] text-[var(--ml-text-muted)]">
                    {selectedConnectionSourceTerm?.name ?? selectedConnection.sourceTerminalId}
                    {selectedConnectionSourceTerm
                      ? ` · ${selectedConnectionSourceTerm.domain}`
                      : ''}
                  </div>
                </div>

                <div className="flex items-center justify-center border-y border-[var(--ml-border-subtle)] py-1.5 text-[var(--ml-accent-text)]">
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </div>

                <div>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--ml-text-muted)]">
                    Destination (IN)
                  </div>
                  <div className="mt-0.5 font-semibold text-[var(--ml-text-primary)]">
                    {selectedConnectionTarget?.displayName ?? selectedConnection.targetComponentId}
                  </div>
                  <div className="font-mono text-[11px] text-[var(--ml-text-muted)]">
                    {selectedConnectionTargetTerm?.name ?? selectedConnection.targetTerminalId}
                    {selectedConnectionTargetTerm
                      ? ` · ${selectedConnectionTargetTerm.domain}`
                      : ''}
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-1 border-t border-[var(--ml-border-subtle)] pt-3 text-xs">
              <div className="flex items-center justify-between gap-2 py-1">
                <span className="text-[var(--ml-text-muted)]">Resolved Domain</span>
                <span className="font-mono font-medium text-[var(--ml-text-primary)]">
                  {formatSignalDomainLabel(selectedConnection.signalDomain)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 py-1">
                <span className="text-[var(--ml-text-muted)]">Connection ID</span>
                <span className="font-mono text-[11px] text-[var(--ml-text-body)]">
                  {selectedConnection.id}
                </span>
              </div>
            </div>

            {selectedConnectionCycle && (
              <div
                role="alert"
                className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300 space-y-1"
              >
                <div className="flex items-center gap-1.5 font-semibold">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Unsupported feedback loop</span>
                </div>
                <p className="leading-relaxed">{selectedConnectionCycle.reason}</p>
              </div>
            )}
          </div>

          <div className="border-t border-[var(--ml-border-subtle)] px-3.5 py-2.5 flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onDeleteConnection(selectedConnection.id)}
              className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-500/8 px-2.5 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-500/16 transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500"
            >
              <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Delete Wire</span>
            </button>
          </div>
        </>
      ) : !selectedComponent || !definition ? (
        <div className="flex flex-1 flex-col items-center justify-center px-5 py-8 text-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] text-[var(--ml-text-muted)]">
            <SlidersHorizontal className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <div className="mt-3 text-sm font-semibold text-[var(--ml-text-primary)]">
            Nothing selected
          </div>
          <p className="mt-1 max-w-[23ch] text-xs leading-relaxed text-[var(--ml-text-muted)]">
            {totalComponentCount === 0
              ? 'Place a component from the Equipment Library to inspect and wire its terminals.'
              : 'Select any block or wire on the workbench to inspect its parameters, terminals, or signal path.'}
          </p>
        </div>
      ) : (
        <>
          <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-4">
            {/* Identity & type summary */}
            <div className="space-y-2.5">
              <div className="flex items-start gap-2.5">
                <div className="flex h-10 w-12 shrink-0 items-center justify-center rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-plot)]">
                  <ComponentSymbol
                    symbolCode={definition.symbolCode}
                    category={definition.category}
                    className="h-6.5 w-10"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div
                    className={`text-[11px] font-semibold ${CATEGORY_ACCENT_STYLES[definition.category].labelClass}`}
                  >
                    {getCategoryMeta(definition.category).label}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-[var(--ml-text-muted)] truncate">
                    {definition.type}
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor={`vlab-name-${selectedComponent.id}`}
                  className="block text-[11px] font-medium text-[var(--ml-text-muted)]"
                >
                  Label
                </label>
                <input
                  id={`vlab-name-${selectedComponent.id}`}
                  type="text"
                  value={selectedComponent.displayName}
                  onChange={(e) =>
                    onRenameComponent(selectedComponent.id, e.target.value)
                  }
                  className="ml-input !min-h-[38px] w-full !rounded-lg !py-1.5 !text-xs font-semibold"
                />
              </div>

              <p className="text-xs leading-relaxed text-[var(--ml-text-muted)]">
                {learningMode === 'beginner' && education ? education.purpose : definition.description}
              </p>

              {onOpenHelp && (
                <button
                  type="button"
                  onClick={() => onOpenHelp(definition.type)}
                  className="inline-flex min-h-[32px] w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--ml-accent)]/35 bg-[var(--ml-accent-soft)]/55 px-2.5 py-1 text-[11px] font-semibold text-[var(--ml-accent-text)] hover:bg-[var(--ml-accent-soft)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--ml-accent)]"
                >
                  <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Learn about {definition.shortName}</span>
                </button>
              )}

              {/* Coordinate & footprint readout (shown in Intermediate/Advanced) */}
              {learningMode !== 'beginner' && (
                <div className="grid grid-cols-2 gap-2 border-y border-[var(--ml-border-subtle)] py-2 font-mono text-[11px] tabular-nums">
                  <div>
                    <span className="text-[var(--ml-text-muted)]">Pos: </span>
                    <span className="font-medium text-[var(--ml-text-primary)]">
                      ({selectedComponent.position.x}, {selectedComponent.position.y})
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[var(--ml-text-muted)]">Size: </span>
                    <span className="font-medium text-[var(--ml-text-primary)]">
                      {selectedComponent.dimensions.width}×{selectedComponent.dimensions.height}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Configurable parameters (progressive disclosure, nothing ever removed) */}
            {(() => {
              const primaryParams = definition.parameters.filter((param) =>
                isLevelVisibleInMode(
                  getParameterVisibilityLevel(education?.parameterExplanations[param.id]),
                  learningMode
                )
              );
              const extraParams = definition.parameters.filter(
                (param) =>
                  !isLevelVisibleInMode(
                    getParameterVisibilityLevel(education?.parameterExplanations[param.id]),
                    learningMode
                  )
              );

              return (
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[11px] font-semibold tracking-wide text-[var(--ml-text-muted)]">
                      {learningMode === 'beginner' ? 'Essential Parameters' : 'Parameters'}
                      {validationErrorCount > 0 && (
                        <span className="ml-1.5 text-rose-700 dark:text-rose-300">
                          · {validationErrorCount} invalid
                        </span>
                      )}
                    </h3>
                    <button
                      type="button"
                      onClick={() => onResetParams(selectedComponent.id)}
                      className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-[var(--ml-accent-text)] hover:bg-[var(--ml-accent-soft)] transition-colors cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      <span>Defaults</span>
                    </button>
                  </div>
                  <div className="divide-y divide-[var(--ml-border-subtle)]">
                    {(primaryParams.length > 0 ? primaryParams : definition.parameters).map((param) =>
                      renderParamControl(selectedComponent, param)
                    )}
                  </div>

                  {primaryParams.length > 0 && extraParams.length > 0 && (
                    <div className="pt-2 border-t border-[var(--ml-border-subtle)]">
                      <button
                        type="button"
                        aria-expanded={showMoreParams}
                        onClick={() => setShowMoreParams((prev) => !prev)}
                        className="flex w-full items-center justify-between rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)]/70 px-2.5 py-1.5 text-[11px] font-semibold text-[var(--ml-text-body)] hover:text-[var(--ml-text-primary)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--ml-accent)]"
                      >
                        <span>
                          {showMoreParams
                            ? 'Hide additional parameters'
                            : `More parameters (${extraParams.length})`}
                        </span>
                        {showMoreParams ? (
                          <ChevronUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                      </button>
                      {showMoreParams && (
                        <div className="mt-2 divide-y divide-[var(--ml-border-subtle)]">
                          {extraParams.map((param) =>
                            renderParamControl(selectedComponent, param)
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Beginner toggle to reach physical Impedance & Noise sections effortlessly */}
            {learningMode === 'beginner' &&
              ((onUpdateImpedance && componentSupportsAnyImpedance(definition.type)) ||
                (onUpdateNoise && componentSupportsAnyNoise(definition.type))) && (
                <div className="pt-2 border-t border-[var(--ml-border-subtle)]">
                  <button
                    type="button"
                    aria-expanded={showPhysicalModels}
                    onClick={() => setShowPhysicalModels((prev) => !prev)}
                    className="flex w-full items-center justify-between rounded-lg border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)]/70 px-2.5 py-1.5 text-[11px] font-semibold text-[var(--ml-text-body)] hover:text-[var(--ml-text-primary)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--ml-accent)]"
                  >
                    <span>
                      {showPhysicalModels
                        ? 'Hide impedance & noise models'
                        : 'Advanced: Impedance & noise (Ω / NF)'}
                    </span>
                    {showPhysicalModels ? (
                      <ChevronUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                  </button>
                </div>
              )}

            {/* Physical Resistive Impedance (only for components with valid physical port models) */}
            {(learningMode !== 'beginner' || showPhysicalModels) &&
              onUpdateImpedance &&
              componentSupportsAnyImpedance(definition.type) && (() => {
              const impSupport = getComponentImpedanceSupport(definition.type);
              const currentImp = selectedComponent.impedance ?? {};
              const updateField = (
                field: keyof ComponentImpedanceConfig,
                nextVal: number | null
              ) => {
                onUpdateImpedance(selectedComponent.id, {
                  ...currentImp,
                  [field]: nextVal,
                });
              };
              const hasAnySet =
                currentImp.sourceImpedanceOhm != null ||
                currentImp.loadImpedanceOhm != null ||
                currentImp.referenceImpedanceOhm != null ||
                currentImp.portImpedanceOhm != null;

              return (
                <div className="space-y-1 pt-2 border-t border-[var(--ml-border-subtle)]">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[11px] font-semibold tracking-wide text-[var(--ml-text-muted)]">
                      Impedance (Ω)
                    </h3>
                    {hasAnySet && (
                      <button
                        type="button"
                        onClick={() => onUpdateImpedance(selectedComponent.id, {})}
                        className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-[var(--ml-accent-text)] hover:bg-[var(--ml-accent-soft)] transition-colors cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <div className="divide-y divide-[var(--ml-border-subtle)]">
                    {impSupport.supportsSource && (
                      <ImpedanceFieldControl
                        id={`vlab-imp-rs-${selectedComponent.id}`}
                        label="Output / Source"
                        shortLabel="Rs"
                        value={currentImp.sourceImpedanceOhm}
                        onCommit={(v) => updateField('sourceImpedanceOhm', v)}
                      />
                    )}
                    {impSupport.supportsLoad && (
                      <ImpedanceFieldControl
                        id={`vlab-imp-rl-${selectedComponent.id}`}
                        label="Input / Load"
                        shortLabel="RL"
                        value={currentImp.loadImpedanceOhm}
                        onCommit={(v) => updateField('loadImpedanceOhm', v)}
                      />
                    )}
                    {impSupport.supportsReference && (
                      <ImpedanceFieldControl
                        id={`vlab-imp-r0-${selectedComponent.id}`}
                        label="Reference"
                        shortLabel="R0"
                        value={currentImp.referenceImpedanceOhm}
                        onCommit={(v) => updateField('referenceImpedanceOhm', v)}
                      />
                    )}
                    {impSupport.supportsPort && (
                      <ImpedanceFieldControl
                        id={`vlab-imp-rp-${selectedComponent.id}`}
                        label="Port Resistance"
                        shortLabel="Rport"
                        value={currentImp.portImpedanceOhm}
                        onCommit={(v) => updateField('portImpedanceOhm', v)}
                      />
                    )}
                  </div>
                  <p className="text-[10.5px] leading-relaxed text-[var(--ml-text-muted)]">
                    {impSupport.note}
                  </p>
                </div>
              );
            })()}

            {/* Physical Noise Model (only for stages with defensible noise-figure/thermal specs) */}
            {(learningMode !== 'beginner' || showPhysicalModels) &&
              onUpdateNoise &&
              componentSupportsAnyNoise(definition.type) && (() => {
              const noiseSupport = getComponentNoiseSupport(definition.type);
              const currentNoise = selectedComponent.noise ?? {};
              const updateNoiseField = (
                field: keyof ComponentNoiseConfig,
                raw: string,
                validator: (val: unknown) => { valid: boolean; value: number | null }
              ) => {
                if (raw.trim() === '') {
                  onUpdateNoise(selectedComponent.id, { ...currentNoise, [field]: null });
                  return;
                }
                const res = validator(raw);
                if (res.valid) {
                  onUpdateNoise(selectedComponent.id, { ...currentNoise, [field]: res.value });
                }
              };
              const hasAnyNoise =
                currentNoise.noiseFigureDb != null ||
                currentNoise.noiseTemperatureK != null ||
                currentNoise.referenceTempK != null ||
                currentNoise.noiseBandwidthHz != null;

              const nfInvalid =
                currentNoise.noiseFigureDb != null &&
                !validateNoiseFigureDb(currentNoise.noiseFigureDb).valid;
              const teInvalid =
                currentNoise.noiseTemperatureK != null &&
                !validateTemperatureK(currentNoise.noiseTemperatureK, true).valid;
              const t0Invalid =
                currentNoise.referenceTempK != null &&
                !validateTemperatureK(currentNoise.referenceTempK, false).valid;
              const bwInvalid =
                currentNoise.noiseBandwidthHz != null &&
                !validateNoiseBandwidthHz(currentNoise.noiseBandwidthHz).valid;

              return (
                <div className="space-y-1.5 pt-2 border-t border-[var(--ml-border-subtle)]">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[11px] font-semibold tracking-wide text-[var(--ml-text-muted)]">
                      Noise Model (Friis / Thermal)
                    </h3>
                    {hasAnyNoise && (
                      <button
                        type="button"
                        onClick={() => onUpdateNoise(selectedComponent.id, {})}
                        className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-[var(--ml-accent-text)] hover:bg-[var(--ml-accent-soft)] transition-colors cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  {noiseSupport.supportsNoiseFigure && (
                    <label className="block space-y-1">
                      <span className="flex items-center justify-between text-xs text-[var(--ml-text-secondary)]">
                        <span>Noise Figure (NF)</span>
                        <span className="font-mono text-[10.5px] text-[var(--ml-text-muted)]">dB</span>
                      </span>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="any"
                        min="0"
                        placeholder="e.g. 3.0"
                        aria-invalid={nfInvalid}
                        value={currentNoise.noiseFigureDb ?? ''}
                        onChange={(e) =>
                          updateNoiseField('noiseFigureDb', e.target.value, validateNoiseFigureDb)
                        }
                        className={`ml-input !min-h-[34px] w-full !rounded-lg !px-2 !py-1 font-mono !text-xs tabular-nums ${
                          nfInvalid ? '!border-rose-500' : ''
                        }`}
                      />
                    </label>
                  )}

                  {noiseSupport.supportsNoiseTemp && (
                    <label className="block space-y-1">
                      <span className="flex items-center justify-between text-xs text-[var(--ml-text-secondary)]">
                        <span>Noise Temp (Tₑ, optional)</span>
                        <span className="font-mono text-[10.5px] text-[var(--ml-text-muted)]">K</span>
                      </span>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="any"
                        min="0"
                        placeholder="e.g. 290"
                        aria-invalid={teInvalid}
                        value={currentNoise.noiseTemperatureK ?? ''}
                        onChange={(e) =>
                          updateNoiseField('noiseTemperatureK', e.target.value, (v) =>
                            validateTemperatureK(v, true)
                          )
                        }
                        className={`ml-input !min-h-[34px] w-full !rounded-lg !px-2 !py-1 font-mono !text-xs tabular-nums ${
                          teInvalid ? '!border-rose-500' : ''
                        }`}
                      />
                    </label>
                  )}

                  {noiseSupport.supportsReferenceTemp && (
                    <label className="block space-y-1">
                      <span className="flex items-center justify-between text-xs text-[var(--ml-text-secondary)]">
                        <span>
                          {noiseSupport.supportsPassiveThermal
                            ? 'Physical Temp (T)'
                            : 'Reference Temp (T₀)'}
                        </span>
                        <span className="font-mono text-[10.5px] text-[var(--ml-text-muted)]">K</span>
                      </span>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="any"
                        min="0.1"
                        placeholder="290"
                        aria-invalid={t0Invalid}
                        value={currentNoise.referenceTempK ?? ''}
                        onChange={(e) =>
                          updateNoiseField('referenceTempK', e.target.value, (v) =>
                            validateTemperatureK(v, false)
                          )
                        }
                        className={`ml-input !min-h-[34px] w-full !rounded-lg !px-2 !py-1 font-mono !text-xs tabular-nums ${
                          t0Invalid ? '!border-rose-500' : ''
                        }`}
                      />
                    </label>
                  )}

                  {noiseSupport.supportsNoiseFigure && (
                    <label className="block space-y-1">
                      <span className="flex items-center justify-between text-xs text-[var(--ml-text-secondary)]">
                        <span>Noise BW (B, optional)</span>
                        <span className="font-mono text-[10.5px] text-[var(--ml-text-muted)]">Hz</span>
                      </span>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="any"
                        min="1"
                        placeholder="e.g. 1000"
                        aria-invalid={bwInvalid}
                        value={currentNoise.noiseBandwidthHz ?? ''}
                        onChange={(e) =>
                          updateNoiseField(
                            'noiseBandwidthHz',
                            e.target.value,
                            validateNoiseBandwidthHz
                          )
                        }
                        className={`ml-input !min-h-[34px] w-full !rounded-lg !px-2 !py-1 font-mono !text-xs tabular-nums ${
                          bwInvalid ? '!border-rose-500' : ''
                        }`}
                      />
                    </label>
                  )}

                  <p className="text-[10.5px] leading-relaxed text-[var(--ml-text-muted)]">
                    {noiseSupport.note}
                  </p>
                </div>
              );
            })()}

            {/* Terminals manifest with live connection state & disconnect actions */}
            <div className="space-y-1.5 pt-1 border-t border-[var(--ml-border-subtle)]">
              <h3 className="text-[11px] font-semibold tracking-wide text-[var(--ml-text-muted)]">
                Terminals
              </h3>
              <ul className="divide-y divide-[var(--ml-border-subtle)] text-xs">
                {definition.terminals.map((term) => {
                  const attached = connections.filter((conn) =>
                    term.direction === 'output'
                      ? conn.sourceComponentId === selectedComponent.id &&
                        conn.sourceTerminalId === term.id
                      : conn.targetComponentId === selectedComponent.id &&
                        conn.targetTerminalId === term.id
                  );
                  const maxConn = getTerminalMaxConnections(term);
                  const statusLabel =
                    attached.length === 0
                      ? term.required
                        ? 'Required'
                        : 'Open'
                      : Number.isFinite(maxConn)
                      ? `${attached.length}/${maxConn}`
                      : `${attached.length} wire${attached.length === 1 ? '' : 's'}`;

                  return (
                    <li key={term.id} className="py-2 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="font-medium text-[var(--ml-text-primary)]">
                            {term.name}
                          </span>
                          <span className="ml-1.5 text-[11px] text-[var(--ml-text-muted)]">
                            · {term.domain}
                          </span>
                        </div>
                        <span
                          className={`font-mono text-[10.5px] shrink-0 ${
                            attached.length === 0 && term.required
                              ? 'text-amber-700 dark:text-amber-300'
                              : attached.length > 0
                              ? 'text-[var(--ml-accent-text)]'
                              : 'text-[var(--ml-text-muted)]'
                          }`}
                        >
                          {term.direction === 'input' ? 'IN' : 'OUT'} · {statusLabel}
                        </span>
                      </div>

                      {attached.length > 0 && (
                        <ul className="space-y-1 pl-2 border-l border-[var(--ml-border)]">
                          {attached.map((conn) => {
                            const peerId =
                              term.direction === 'output'
                                ? conn.targetComponentId
                                : conn.sourceComponentId;
                            const peerTermId =
                              term.direction === 'output'
                                ? conn.targetTerminalId
                                : conn.sourceTerminalId;
                            const peerComp = components.find((c) => c.id === peerId);
                            const peerTerm = peerComp
                              ? getComponentDefinition(
                                  peerComp.definitionType
                                )?.terminals.find((t) => t.id === peerTermId)
                              : undefined;

                            return (
                              <li
                                key={conn.id}
                                className="flex items-center justify-between gap-2 text-[11px] text-[var(--ml-text-muted)]"
                              >
                                <span className="truncate">
                                  {term.direction === 'output' ? '→ ' : '← '}
                                  {peerComp?.displayName ?? peerId} (
                                  {peerTerm?.name ?? peerTermId})
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onDeleteConnection(conn.id)}
                                  title="Disconnect wire"
                                  aria-label={`Disconnect ${conn.id}`}
                                  className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-[var(--ml-text-muted)] hover:bg-rose-500/12 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                                >
                                  <Unlink className="h-3 w-3" aria-hidden="true" />
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>
              <p className="text-[11px] leading-relaxed text-[var(--ml-text-muted)]">
                Click any output terminal on the workbench, then select a highlighted input to wire.
              </p>
            </div>
          </div>

          {/* Actions footer */}
          <div className="border-t border-[var(--ml-border-subtle)] px-3.5 py-2.5 flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onDuplicateComponent(selectedComponent.id)}
              className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-[var(--ml-border-strong)] bg-[var(--ml-bg-surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--ml-text-primary)] hover:bg-[var(--ml-bg-subtle)] transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ml-accent)]"
            >
              <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Duplicate</span>
            </button>
            <button
              type="button"
              onClick={() => onDeleteComponent(selectedComponent.id)}
              className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-500/8 px-2.5 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-500/16 transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500"
            >
              <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Delete</span>
            </button>
          </div>
        </>
      )}
    </aside>
  );
}
