// @ts-expect-error bun:test types are provided by the Bun runtime
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_WORKSPACE_LAYOUT_PREFERENCES,
  WORKSPACE_LAYOUT_STORAGE_KEY,
  exitWorkspaceFullscreen,
  isFullscreenApiSupported,
  loadWorkspaceLayoutPreferences,
  requestWorkspaceFullscreen,
  saveWorkspaceLayoutPreferences,
} from './workspaceLayout';
import type { StorageLike } from './learningExperience';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const srcRoot = path.resolve(__dirname, '../..');

function createMemoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
}

describe('Workspace Layout Preferences Persistence', () => {
  test('returns defaults when storage is absent or empty', () => {
    expect(loadWorkspaceLayoutPreferences(null)).toEqual(DEFAULT_WORKSPACE_LAYOUT_PREFERENCES);
    const storage = createMemoryStorage();
    expect(loadWorkspaceLayoutPreferences(storage)).toEqual(DEFAULT_WORKSPACE_LAYOUT_PREFERENCES);
  });

  test('round-trips independent panel visibility and output drawer preferences', () => {
    const storage = createMemoryStorage();
    const ok = saveWorkspaceLayoutPreferences(
      {
        version: 1,
        showLibrary: false,
        showProperties: true,
        outputExpanded: false,
      },
      storage
    );
    expect(ok).toBe(true);
    expect(storage.data.has(WORKSPACE_LAYOUT_STORAGE_KEY)).toBe(true);
    expect(loadWorkspaceLayoutPreferences(storage)).toEqual({
      version: 1,
      showLibrary: false,
      showProperties: true,
      outputExpanded: false,
    });
  });

  test('falls back safely on corrupted JSON or invalid field types', () => {
    const storage = createMemoryStorage();
    storage.setItem(WORKSPACE_LAYOUT_STORAGE_KEY, '{not-json');
    expect(loadWorkspaceLayoutPreferences(storage)).toEqual(DEFAULT_WORKSPACE_LAYOUT_PREFERENCES);

    storage.setItem(
      WORKSPACE_LAYOUT_STORAGE_KEY,
      JSON.stringify({ version: 1, showLibrary: 'yes', showProperties: false, outputExpanded: 42 })
    );
    expect(loadWorkspaceLayoutPreferences(storage)).toEqual({
      version: 1,
      showLibrary: true,
      showProperties: false,
      outputExpanded: true,
    });
  });

  test('handles throwing storage without crashing', () => {
    const broken: StorageLike = {
      getItem: () => {
        throw new Error('Quota / blocked');
      },
      setItem: () => {
        throw new Error('Quota / blocked');
      },
    };
    expect(loadWorkspaceLayoutPreferences(broken)).toEqual(DEFAULT_WORKSPACE_LAYOUT_PREFERENCES);
    expect(saveWorkspaceLayoutPreferences(DEFAULT_WORKSPACE_LAYOUT_PREFERENCES, broken)).toBe(false);
  });
});

describe('Optional Browser Fullscreen API Helpers', () => {
  test('falls back gracefully when Fullscreen API is unavailable or disabled', async () => {
    expect(isFullscreenApiSupported(null, null)).toBe(false);
    expect(isFullscreenApiSupported({ fullscreenEnabled: false }, { requestFullscreen: () => {} })).toBe(false);

    const res = await requestWorkspaceFullscreen({ }, { fullscreenEnabled: false });
    expect(res.supported).toBe(false);
    expect(res.active).toBe(false);
    expect(res.fallbackUsed).toBe(true);
  });

  test('falls back gracefully when fullscreen permission is denied/rejected', async () => {
    const deniedEl = {
      requestFullscreen: async () => {
        throw new Error('NotAllowedError');
      },
    };
    const res = await requestWorkspaceFullscreen(deniedEl, { fullscreenEnabled: true });
    expect(res.supported).toBe(true);
    expect(res.active).toBe(false);
    expect(res.fallbackUsed).toBe(true);
  });

  test('activates and exits fullscreen cleanly when supported', async () => {
    let active = false;
    const mockEl = {
      requestFullscreen: async () => {
        active = true;
      },
    };
    const mockDoc = {
      fullscreenEnabled: true,
      get fullscreenElement() {
        return active ? ({} as Element) : null;
      },
      exitFullscreen: async () => {
        active = false;
      },
    };

    const enterRes = await requestWorkspaceFullscreen(mockEl, mockDoc);
    expect(enterRes.supported).toBe(true);
    expect(enterRes.active).toBe(true);
    expect(enterRes.fallbackUsed).toBe(false);
    expect(active).toBe(true);

    const exitRes = await exitWorkspaceFullscreen(mockDoc);
    expect(exitRes.active).toBe(false);
    expect(active).toBe(false);
  });
});

describe('Virtual Lab Immersive Layout & Navigation Invariants', () => {
  test('App.tsx hides Footer strictly on /virtual-lab and passes compact nav / Focus Mode chrome props', () => {
    const appSrc = readFileSync(path.join(srcRoot, 'App.tsx'), 'utf8');
    expect(appSrc).toContain("const isVirtualLabRoute = activeRoute === 'virtual-lab';");
    expect(appSrc).toContain('{!isVirtualLabRoute && <Footer onNavigate={handleNavigate} />}');
    expect(appSrc).toContain('compact={isVirtualLabRoute}');
    expect(appSrc).toContain('{!hideGlobalChrome && (');
    expect(appSrc).toContain('compactHeader={isVirtualLabRoute}');
    expect(appSrc).toContain('hideChrome={isVirtualLabRoute && isVirtualLabFocusMode}');
    expect(appSrc).toContain('fullBleed={isVirtualLabRoute}');
    expect(appSrc).toContain("if (route !== 'virtual-lab')");
    expect(appSrc).toContain('setIsVirtualLabFocusMode(false)');
  });

  test('Navbar supports compact mode with theme switcher and preserves normal navigation for other routes', () => {
    const navSrc = readFileSync(path.join(srcRoot, 'components/layout/Navbar.tsx'), 'utf8');
    expect(navSrc).toContain('compact?: boolean');
    expect(navSrc).toContain('<ThemeSwitcher compact={compact} />');
    expect(navSrc).toContain('NAV_ITEMS.map');
    expect(navSrc).toContain("aria-label=\"Primary navigation\"");
  });

  test('VirtualLabView persists panel toggles, collapses independently, supports Focus Mode and safe Escape exit', () => {
    const viewSrc = readFileSync(path.join(srcRoot, 'features/virtual-lab/VirtualLabView.tsx'), 'utf8');
    expect(viewSrc).toContain('loadWorkspaceLayoutPreferences()');
    expect(viewSrc).toContain('saveWorkspaceLayoutPreferences(');
    expect(viewSrc).toContain('data-virtual-lab-focus={isFocusMode ? \'true\' : \'false\'}');
    expect(viewSrc).toContain('onCollapse={() => setShowDesktopLibrary(false)}');
    expect(viewSrc).toContain('onCollapse={() => setShowDesktopProperties(false)}');
    expect(viewSrc).toContain("event.key === 'Escape' && isFocusMode && !state.pendingConnection && !helpComponentType");
    // Must not keep legacy max-w-[1680px] constraint
    expect(viewSrc).not.toContain('max-w-[1680px]');
  });

  test('ExperimentToolbar organizes 6 control groups and exposes Exit Focus button', () => {
    const tbSrc = readFileSync(path.join(srcRoot, 'components/virtual-lab/ExperimentToolbar.tsx'), 'utf8');
    expect(tbSrc).toContain('aria-label="Designs and experiments"');
    expect(tbSrc).toContain('aria-label="Circuit editing history"');
    expect(tbSrc).toContain('aria-label="Simulation execution controls"');
    expect(tbSrc).toContain('aria-label="Reset and clear actions"');
    expect(tbSrc).toContain('aria-label="Learning mode and checklist"');
    expect(tbSrc).toContain('aria-label="Workspace layout and focus mode"');
    expect(tbSrc).toContain('Exit Focus');
    expect(tbSrc).toContain('min-h-[34px] min-w-[34px]');
  });

  test('Side panel headers include independent desktop collapse controls', () => {
    const libSrc = readFileSync(path.join(srcRoot, 'components/virtual-lab/ComponentLibraryPanel.tsx'), 'utf8');
    const propSrc = readFileSync(path.join(srcRoot, 'components/virtual-lab/PropertiesPanel.tsx'), 'utf8');
    expect(libSrc).toContain('aria-label="Collapse Equipment Library"');
    expect(propSrc).toContain('aria-label="Collapse Properties panel"');
  });

  test('MobileAppShell supports compact header, full-bleed layout, and hidden chrome in Focus Mode', () => {
    const mobSrc = readFileSync(path.join(srcRoot, 'mobile/MobileAppShell.tsx'), 'utf8');
    expect(mobSrc).toContain('compactHeader?: boolean');
    expect(mobSrc).toContain('hideChrome?: boolean');
    expect(mobSrc).toContain('fullBleed?: boolean');
    expect(mobSrc).toContain('{!hideChrome && (');
  });
});
