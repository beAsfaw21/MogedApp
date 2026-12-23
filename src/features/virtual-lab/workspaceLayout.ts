import type { StorageLike } from './learningExperience';

export const WORKSPACE_LAYOUT_STORAGE_KEY = 'mogedlab.virtualLab.workspaceLayout.v1';

export interface WorkspaceLayoutPreferencesV1 {
  version: 1;
  showLibrary: boolean;
  showProperties: boolean;
  outputExpanded: boolean;
}

export const DEFAULT_WORKSPACE_LAYOUT_PREFERENCES: WorkspaceLayoutPreferencesV1 = {
  version: 1,
  showLibrary: true,
  showProperties: true,
  outputExpanded: true,
};

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadWorkspaceLayoutPreferences(
  storage: StorageLike | null = getDefaultStorage()
): WorkspaceLayoutPreferencesV1 {
  if (!storage) return { ...DEFAULT_WORKSPACE_LAYOUT_PREFERENCES };
  try {
    const raw = storage.getItem(WORKSPACE_LAYOUT_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_WORKSPACE_LAYOUT_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<WorkspaceLayoutPreferencesV1> | null;
    if (!parsed || typeof parsed !== 'object') {
      return { ...DEFAULT_WORKSPACE_LAYOUT_PREFERENCES };
    }
    return {
      version: 1,
      showLibrary:
        typeof parsed.showLibrary === 'boolean'
          ? parsed.showLibrary
          : DEFAULT_WORKSPACE_LAYOUT_PREFERENCES.showLibrary,
      showProperties:
        typeof parsed.showProperties === 'boolean'
          ? parsed.showProperties
          : DEFAULT_WORKSPACE_LAYOUT_PREFERENCES.showProperties,
      outputExpanded:
        typeof parsed.outputExpanded === 'boolean'
          ? parsed.outputExpanded
          : DEFAULT_WORKSPACE_LAYOUT_PREFERENCES.outputExpanded,
    };
  } catch {
    return { ...DEFAULT_WORKSPACE_LAYOUT_PREFERENCES };
  }
}

export function saveWorkspaceLayoutPreferences(
  prefs: WorkspaceLayoutPreferencesV1,
  storage: StorageLike | null = getDefaultStorage()
): boolean {
  if (!storage) return false;
  try {
    const normalized: WorkspaceLayoutPreferencesV1 = {
      version: 1,
      showLibrary: Boolean(prefs.showLibrary),
      showProperties: Boolean(prefs.showProperties),
      outputExpanded: Boolean(prefs.outputExpanded),
    };
    storage.setItem(WORKSPACE_LAYOUT_STORAGE_KEY, JSON.stringify(normalized));
    return true;
  } catch {
    return false;
  }
}

// ── Optional Browser Fullscreen Helpers (graceful fallback) ──────────

export interface FullscreenActionResult {
  supported: boolean;
  active: boolean;
  fallbackUsed: boolean;
  reason?: string;
}

interface FullscreenDocumentLike {
  fullscreenEnabled?: boolean;
  fullscreenElement?: Element | null;
  exitFullscreen?: () => Promise<void> | void;
}

interface FullscreenElementLike {
  requestFullscreen?: () => Promise<void> | void;
}

export function isFullscreenApiSupported(
  doc: FullscreenDocumentLike | null = typeof document !== 'undefined'
    ? (document as FullscreenDocumentLike)
    : null,
  el: FullscreenElementLike | null = typeof document !== 'undefined'
    ? (document.documentElement as FullscreenElementLike)
    : null
): boolean {
  if (!doc || !el) return false;
  if (doc.fullscreenEnabled === false) return false;
  return typeof el.requestFullscreen === 'function';
}

export function getActiveFullscreenElement(
  doc: FullscreenDocumentLike | null = typeof document !== 'undefined'
    ? (document as FullscreenDocumentLike)
    : null
): Element | null {
  if (!doc) return null;
  return doc.fullscreenElement ?? null;
}

export async function requestWorkspaceFullscreen(
  el: FullscreenElementLike | null = typeof document !== 'undefined'
    ? (document.documentElement as FullscreenElementLike)
    : null,
  doc: FullscreenDocumentLike | null = typeof document !== 'undefined'
    ? (document as FullscreenDocumentLike)
    : null
): Promise<FullscreenActionResult> {
  if (!isFullscreenApiSupported(doc, el) || !el?.requestFullscreen) {
    return {
      supported: false,
      active: false,
      fallbackUsed: true,
      reason: 'Browser Fullscreen API is unavailable; using viewport Focus Mode.',
    };
  }
  try {
    await el.requestFullscreen();
    return {
      supported: true,
      active: true,
      fallbackUsed: false,
    };
  } catch {
    return {
      supported: true,
      active: false,
      fallbackUsed: true,
      reason: 'Fullscreen request was declined or blocked; using viewport Focus Mode.',
    };
  }
}

export async function exitWorkspaceFullscreen(
  doc: FullscreenDocumentLike | null = typeof document !== 'undefined'
    ? (document as FullscreenDocumentLike)
    : null
): Promise<FullscreenActionResult> {
  if (!doc || !doc.fullscreenElement || typeof doc.exitFullscreen !== 'function') {
    return {
      supported: isFullscreenApiSupported(doc),
      active: false,
      fallbackUsed: false,
    };
  }
  try {
    await doc.exitFullscreen();
    return {
      supported: true,
      active: false,
      fallbackUsed: false,
    };
  } catch {
    return {
      supported: true,
      active: Boolean(doc.fullscreenElement),
      fallbackUsed: true,
      reason: 'Unable to exit browser fullscreen programmatically.',
    };
  }
}
