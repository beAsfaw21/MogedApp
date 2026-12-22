import { useEffect } from 'react';
import { AlertCircle, AlertTriangle, X } from 'lucide-react';
import type { CircuitDesignValidationIssue } from '../../../types/virtualLabDesigns';

interface UnsavedChangesDialogProps {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'warning' | 'danger';
  onConfirm: () => void;
  onCancel: () => void;
}

export function UnsavedChangesDialog({
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'warning',
  onConfirm,
  onCancel,
}: UnsavedChangesDialogProps) {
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

  const confirmClasses =
    tone === 'danger'
      ? 'bg-rose-600 text-white hover:bg-rose-700'
      : 'bg-[var(--ml-accent)] text-[var(--ml-on-accent)] hover:bg-[var(--ml-accent-hover)]';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="w-full max-w-md rounded-2xl border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] p-5 shadow-xl">
        <div className="flex items-start gap-3">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
              tone === 'danger'
                ? 'bg-rose-500/12 text-rose-600 dark:text-rose-400'
                : 'bg-amber-500/12 text-amber-700 dark:text-amber-300'
            }`}
          >
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <h2
              id="confirm-dialog-title"
              className="font-display text-base font-bold text-[var(--ml-text-primary)]"
            >
              {title}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--ml-text-body)]">
              {message}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close confirmation dialog"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--ml-text-muted)] hover:bg-[var(--ml-bg-subtle)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex min-h-[38px] items-center rounded-lg border border-[var(--ml-border)] px-3.5 text-xs font-medium text-[var(--ml-text-body)] hover:bg-[var(--ml-bg-subtle)] hover:text-[var(--ml-text-primary)] transition-colors cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`inline-flex min-h-[38px] items-center rounded-lg px-4 text-xs font-semibold transition-colors cursor-pointer ${confirmClasses}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

interface DiagnosticsDialogProps {
  title: string;
  summary: string;
  issues: CircuitDesignValidationIssue[];
  onClose: () => void;
}

export function ValidationDiagnosticsDialog({
  title,
  summary,
  issues,
  onClose,
}: DiagnosticsDialogProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="diagnostics-dialog-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-2xl border border-[var(--ml-border)] bg-[var(--ml-bg-surface)] p-5 shadow-xl">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-500/12 text-rose-600 dark:text-rose-400">
            <AlertCircle className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <h2
              id="diagnostics-dialog-title"
              className="font-display text-base font-bold text-[var(--ml-text-primary)]"
            >
              {title}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[var(--ml-text-body)]">
              {summary}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close diagnostics"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--ml-text-muted)] hover:bg-[var(--ml-bg-subtle)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <ul className="mt-4 max-h-60 space-y-2 overflow-y-auto pr-1">
          {issues.map((issue, idx) => (
            <li
              key={`${issue.code}-${idx}`}
              className={`rounded-lg border px-3 py-2 text-xs leading-relaxed ${
                issue.severity === 'error'
                  ? 'border-rose-500/30 bg-rose-500/8 text-rose-800 dark:text-rose-200'
                  : 'border-amber-500/30 bg-amber-500/8 text-amber-800 dark:text-amber-200'
              }`}
            >
              <span className="font-mono text-[10.5px] font-semibold uppercase tracking-wide opacity-80">
                {issue.severity} · {issue.code}
              </span>
              <p className="mt-0.5">{issue.message}</p>
            </li>
          ))}
        </ul>

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[38px] items-center rounded-lg bg-[var(--ml-accent)] px-4 text-xs font-semibold text-[var(--ml-on-accent)] hover:bg-[var(--ml-accent-hover)] transition-colors cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      </div>
    </div>
  );
}
