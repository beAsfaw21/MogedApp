import type { EngineeringReportData } from '../../types/virtualLabMeasurements';
import {
  formatEngineeringReportCsv,
  formatEngineeringReportHtml,
} from './measurementEngine';

function sanitizeFilename(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'mogedlab-report';
}

/**
 * Triggers a local browser CSV file download without server/cloud storage.
 */
export function downloadEngineeringReportCsv(report: EngineeringReportData): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const csv = formatEngineeringReportCsv(report);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${sanitizeFilename(report.title)}.csv`;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Prints a self-contained HTML engineering report via a temporary hidden iframe
 * (avoids window.open popups that are blocked inside sandboxed preview iframes).
 */
export function printEngineeringReport(report: EngineeringReportData): void {
  if (typeof document === 'undefined') return;
  const html = formatEngineeringReportHtml(report);
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';

  const cleanup = () => {
    setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 1500);
  };

  iframe.onload = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      cleanup();
    }
  };

  iframe.srcdoc = html;
  document.body.appendChild(iframe);
}
