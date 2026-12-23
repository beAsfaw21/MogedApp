import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { VIRTUAL_COMPONENT_DEFINITIONS } from '../../content/virtualLab/componentRegistry.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, '../..');

describe('Virtual Lab release-audit P1 regressions', () => {
  it('P1-1: RfAnalysisPanel tabs support roving arrow-key navigation and wrap on narrow viewports', () => {
    const src = readFileSync(path.join(root, 'components/virtual-lab/RfAnalysisPanel.tsx'), 'utf8');
    assert.ok(src.includes('handleRovingTabKeyDown'));
    assert.ok(src.includes('inline-flex flex-wrap'));
    assert.ok(src.includes('tabIndex={subView === \'impedance\' ? 0 : -1}'));
    assert.ok(src.includes('tabIndex={subView === \'transmission-line\' ? 0 : -1}'));
    assert.ok(src.includes('tabIndex={subView === \'two-port\' ? 0 : -1}'));
  });

  it('P1-2: VirtualLabView mobile/tablet workspace tabs support roving arrow-key navigation', () => {
    const src = readFileSync(path.join(root, 'features/virtual-lab/VirtualLabView.tsx'), 'utf8');
    assert.ok(src.includes('handleRovingTabKeyDown'));
    assert.ok(src.includes('tabIndex={active ? 0 : -1}'));
  });

  it('P1-3: WorkbenchCanvas empty state shows dismissible workspace-first intro and links beginner guidance', () => {
    const canvasSrc = readFileSync(path.join(root, 'components/virtual-lab/WorkbenchCanvas.tsx'), 'utf8');
    const viewSrc = readFileSync(path.join(root, 'features/virtual-lab/VirtualLabView.tsx'), 'utf8');
    assert.ok(canvasSrc.includes('Build your first communication circuit'));
    assert.ok(canvasSrc.includes('Place → Connect → Configure → Run'));
    assert.ok(canvasSrc.includes('Need guidance?'));
    assert.ok(canvasSrc.includes('onOpenExperiments'));
    assert.ok(viewSrc.includes('onOpenExperiments={handleToggleExperimentsLibrary}'));
  });

  it('P1-4: SoltCalibrationSection labels hidden file inputs and clarifies educational preset status', () => {
    const src = readFileSync(path.join(root, 'components/virtual-lab/SoltCalibrationSection.tsx'), 'utf8');
    assert.ok(src.includes('aria-label="Import Thru standard Touchstone .s2p file"'));
    assert.ok(src.includes('aria-label="Import Isolation measurement Touchstone .s2p file"'));
    assert.ok(src.includes('aria-label="Import measured DUT Touchstone .s2p file"'));
    assert.ok(src.includes('Educational demo preset active'));
  });

  it('P1-5: RfGlossaryDrawer and ComponentHelpCard stabilize onClose across live-simulation re-renders', () => {
    const glossarySrc = readFileSync(path.join(root, 'components/virtual-lab/RfGlossaryDrawer.tsx'), 'utf8');
    const helpSrc = readFileSync(path.join(root, 'components/virtual-lab/ComponentHelpCard.tsx'), 'utf8');
    for (const src of [glossarySrc, helpSrc]) {
      assert.ok(src.includes('const onCloseRef = useRef(onClose);'));
      assert.ok(src.includes('onCloseRef.current()'));
      assert.ok(src.includes("window.addEventListener('keydown'"));
      assert.ok(src.includes('}, []);'), 'Dialog mount/focus effect must run only once on mount');
    }
  });

  it('P1-6: OutputPanel tablist wraps on narrow viewports so all tabs remain visible', () => {
    const src = readFileSync(path.join(root, 'components/virtual-lab/OutputPanel.tsx'), 'utf8');
    assert.ok(src.includes('flex flex-wrap items-center gap-0.5'));
    assert.ok(!src.includes('overflow-x-auto no-scrollbar'));
  });

  it('P1-7: Toolbar playback speed and library category pills maintain practical hit targets', () => {
    const toolbarSrc = readFileSync(path.join(root, 'components/virtual-lab/ExperimentToolbar.tsx'), 'utf8');
    const libSrc = readFileSync(path.join(root, 'components/virtual-lab/ComponentLibraryPanel.tsx'), 'utf8');
    assert.ok(toolbarSrc.includes('min-h-[34px] min-w-[34px]'));
    assert.ok(libSrc.includes('min-h-[32px] rounded-md px-2.5 py-1'));
  });

  it('preserves analog-only component registry integrity and units', () => {
    assert.ok(VIRTUAL_COMPONENT_DEFINITIONS.length > 0);
    for (const def of VIRTUAL_COMPONENT_DEFINITIONS) {
      assert.ok(def.type.length > 0);
      assert.ok(def.displayName.length > 0);
      assert.ok(def.description.length > 0);
      assert.ok(def.terminals.length > 0);
    }
  });
});
