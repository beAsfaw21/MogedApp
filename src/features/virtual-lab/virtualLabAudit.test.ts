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

  it('P1-3: WorkbenchCanvas empty state guides beginners through Place -> Wire -> Run and links Guided Experiments', () => {
    const canvasSrc = readFileSync(path.join(root, 'components/virtual-lab/WorkbenchCanvas.tsx'), 'utf8');
    const viewSrc = readFileSync(path.join(root, 'features/virtual-lab/VirtualLabView.tsx'), 'utf8');
    assert.ok(canvasSrc.includes('Start Building Your Circuit'));
    assert.ok(canvasSrc.includes('Guided Experiments'));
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
