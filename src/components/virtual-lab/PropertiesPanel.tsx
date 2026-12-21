import { AlertCircle, Copy, RotateCcw, SlidersHorizontal, Trash2 } from 'lucide-react';
import {
  getCategoryMeta,
  getComponentDefinition,
  validateComponentParams,
} from '../../content/virtualLab/componentRegistry';
import { ParameterSlider } from '../ui/ParameterSlider';
import type {
  VirtualComponentInstance,
  VirtualParameterDef,
  VirtualParameterValue,
} from '../../types/virtualLab';
import { CATEGORY_ACCENT_STYLES, ComponentSymbol } from './ComponentSymbol';

interface PropertiesPanelProps {
  selectedComponent: VirtualComponentInstance | null;
  totalComponentCount: number;
  onUpdateParam: (componentId: string, paramId: string, value: VirtualParameterValue) => void;
  onRenameComponent: (componentId: string, displayName: string) => void;
  onResetParams: (componentId: string) => void;
  onDuplicateComponent: (componentId: string) => void;
  onDeleteComponent: (componentId: string) => void;
  className?: string;
}

export function PropertiesPanel({
  selectedComponent,
  totalComponentCount,
  onUpdateParam,
  onRenameComponent,
  onResetParams,
  onDuplicateComponent,
  onDeleteComponent,
  className = '',
}: PropertiesPanelProps) {
  const definition = selectedComponent
    ? getComponentDefinition(selectedComponent.definitionType)
    : undefined;
  const validationErrors =
    selectedComponent && definition
      ? validateComponentParams(definition, selectedComponent.params)
      : {};
  const validationErrorCount = Object.keys(validationErrors).length;

  const renderParamControl = (
    comp: VirtualComponentInstance,
    param: VirtualParameterDef
  ) => {
    const rawValue = comp.params[param.id] ?? param.defaultValue;
    const errorMsg = validationErrors[param.id];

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
            hint={param.description}
            showNumericInput
            variant="compact"
            onChange={(nextVal) => onUpdateParam(comp.id, param.id, nextVal)}
          />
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
          {param.description && (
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
      <div className="border-b border-[var(--ml-border-subtle)] px-3.5 py-3 flex items-center justify-between gap-2 shrink-0">
        <h2 className="font-display text-sm font-semibold text-[var(--ml-text-primary)]">
          Properties
        </h2>
        {selectedComponent && (
          <span className="font-mono text-[10.5px] text-[var(--ml-text-muted)] truncate max-w-[140px]">
            {selectedComponent.id}
          </span>
        )}
      </div>

      {!selectedComponent || !definition ? (
        <div className="flex flex-1 flex-col items-center justify-center px-5 py-8 text-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--ml-border)] bg-[var(--ml-bg-subtle)] text-[var(--ml-text-muted)]">
            <SlidersHorizontal className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <div className="mt-3 text-sm font-semibold text-[var(--ml-text-primary)]">
            No component selected
          </div>
          <p className="mt-1 max-w-[22ch] text-xs leading-relaxed text-[var(--ml-text-muted)]">
            {totalComponentCount === 0
              ? 'Place a component from the Equipment Library to inspect and configure its parameters.'
              : 'Select any block on the workbench to inspect its terminals, coordinates, and parameters.'}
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
                {definition.description}
              </p>

              {/* Coordinate & footprint readout */}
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
            </div>

            {/* Configurable parameters */}
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[11px] font-semibold tracking-wide text-[var(--ml-text-muted)]">
                  Parameters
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
                {definition.parameters.map((param) =>
                  renderParamControl(selectedComponent, param)
                )}
              </div>
            </div>

            {/* Terminals manifest (prepared for future wiring) */}
            <div className="space-y-1.5 pt-1 border-t border-[var(--ml-border-subtle)]">
              <h3 className="text-[11px] font-semibold tracking-wide text-[var(--ml-text-muted)]">
                Terminals
              </h3>
              <ul className="divide-y divide-[var(--ml-border-subtle)] text-xs">
                {definition.terminals.map((term) => (
                  <li
                    key={term.id}
                    className="flex items-center justify-between gap-2 py-1.5"
                  >
                    <div className="min-w-0">
                      <span className="font-medium text-[var(--ml-text-primary)]">
                        {term.name}
                      </span>
                      <span className="ml-1.5 text-[11px] text-[var(--ml-text-muted)]">
                        · {term.domain}
                      </span>
                    </div>
                    <span className="font-mono text-[10.5px] text-[var(--ml-text-muted)] shrink-0">
                      {term.direction === 'input' ? 'IN' : 'OUT'}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="text-[11px] leading-relaxed text-[var(--ml-text-muted)]">
                Terminal wiring will be enabled in the circuit connection phase.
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
