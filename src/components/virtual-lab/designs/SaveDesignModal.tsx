import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Save, X } from 'lucide-react';
import { CIRCUIT_DESIGN_CATEGORIES } from '../../../features/virtual-lab/designEngine';
import {
  MAX_DESIGN_DESCRIPTION_LENGTH,
  MAX_DESIGN_TITLE_LENGTH,
  type CircuitDesignCategory,
} from '../../../types/virtualLabDesigns';

export type SaveDesignModalMode = 'save-new' | 'update-existing' | 'save-as' | 'edit-metadata';

interface SaveDesignModalProps {
  mode: SaveDesignModalMode;
  initialTitle: string;
  initialDescription: string;
  initialCategory: CircuitDesignCategory;
  componentCount: number;
  connectionCount: number;
  existingTitle?: string | null;
  errorMessage?: string | null;
  onSubmit: (payload: {
    title: string;
    description: string;
    category: CircuitDesignCategory;
  }) => void;
  onCancel: () => void;
}

export function SaveDesignModal({
  mode,
  initialTitle,
  initialDescription,
  initialCategory,
  componentCount,
  connectionCount,
  existingTitle,
  errorMessage,
  onSubmit,
  onCancel,
}: SaveDesignModalProps) {
  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState(initialDescription);
  const [category, setCategory] = useState<CircuitDesignCategory>(initialCategory);
  const [localError, setLocalError] = useState<string | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    titleRef.current?.focus();
    titleRef.current?.select();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancel]);

  const heading =
    mode === 'update-existing'
      ? 'Update Saved Design'
      : mode === 'save-as'
      ? 'Save Design As Copy'
      : mode === 'edit-metadata'
      ? 'Rename & Edit Details'
      : 'Save Circuit Design';

  const submitLabel =
    mode === 'update-existing'
      ? 'Overwrite & Save'
      : mode === 'save-as'
      ? 'Save Copy'
      : mode === 'edit-metadata'
      ? 'Save Changes'
      : 'Save Design';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setLocalError('Please enter a name for this circuit design.');
      titleRef.current?.focus();
      return;
    }
    setLocalError(null);
    onSubmit({
      title: trimmed,
      description: description.trim(),
      category,
    });
  };

  const displayedError = localError ?? errorMessage;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-design-modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="w-full max-w-md rounded-2xl border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--ml-border)] px-5 py-4">
          <div className="min-w-0">
            <h2
              id="save-design-modal-title"
              className="font-display text-base font-bold text-[var(--ml-text-primary)]"
            >
              {heading}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--ml-text-muted)] font-mono tabular-nums">
              {componentCount} component{componentCount === 1 ? '' : 's'} · {connectionCount}{' '}
              wire{connectionCount === 1 ? '' : 's'}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close dialog"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ml-text-muted)] hover:bg-[var(--ml-bg-subtle)] hover:text-[var(--ml-text-primary)] transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-5 py-4">
          {mode === 'update-existing' && existingTitle && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p className="leading-relaxed">
                This will overwrite your saved design{' '}
                <strong className="font-semibold">“{existingTitle}”</strong> with the
                current workbench circuit. Use <strong>Save As</strong> to keep the
                original copy.
              </p>
            </div>
          )}

          <div>
            <label
              htmlFor="circuit-design-title"
              className="block text-xs font-semibold text-[var(--ml-text-primary)]"
            >
              Design Title <span className="text-rose-600 dark:text-rose-400">*</span>
            </label>
            <input
              ref={titleRef}
              id="circuit-design-title"
              type="text"
              value={title}
              maxLength={MAX_DESIGN_TITLE_LENGTH}
              onChange={(e) => {
                setTitle(e.target.value);
                if (localError) setLocalError(null);
              }}
              placeholder="e.g., AM Transmitter with AWGN"
              className="ml-input mt-1.5 w-full !rounded-lg !px-3 !py-2 !text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="circuit-design-category"
              className="block text-xs font-semibold text-[var(--ml-text-primary)]"
            >
              Category
            </label>
            <select
              id="circuit-design-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as CircuitDesignCategory)}
              className="ml-input mt-1.5 w-full !rounded-lg !px-3 !py-2 !text-sm"
            >
              {CIRCUIT_DESIGN_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="circuit-design-description"
                className="block text-xs font-semibold text-[var(--ml-text-primary)]"
              >
                Description <span className="font-normal text-[var(--ml-text-muted)]">(optional)</span>
              </label>
              <span className="text-[11px] font-mono text-[var(--ml-text-muted)] tabular-nums">
                {description.length}/{MAX_DESIGN_DESCRIPTION_LENGTH}
              </span>
            </div>
            <textarea
              id="circuit-design-description"
              value={description}
              maxLength={MAX_DESIGN_DESCRIPTION_LENGTH}
              rows={3}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Notes on modulation settings, filter cutoffs, or expected observations..."
              className="ml-input mt-1.5 w-full resize-none !rounded-lg !px-3 !py-2 !text-xs leading-relaxed"
            />
          </div>

          {displayedError && (
            <div
              role="alert"
              className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300"
            >
              {displayedError}
            </div>
          )}

          <p className="text-[11px] leading-relaxed text-[var(--ml-text-muted)]">
            Saves components, layout, parameters, connections, impedance, and noise settings
            locally in your browser. Simulation results are cleared on reload so runs stay fresh.
          </p>

          <div className="flex items-center justify-end gap-2 border-t border-[var(--ml-border-subtle)] pt-3">
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex min-h-[38px] items-center rounded-lg border border-[var(--ml-border)] px-3.5 text-xs font-medium text-[var(--ml-text-body)] hover:bg-[var(--ml-bg-subtle)] hover:text-[var(--ml-text-primary)] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--ml-accent)] px-4 text-xs font-semibold text-[var(--ml-on-accent)] hover:bg-[var(--ml-accent-hover)] transition-colors cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{submitLabel}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
