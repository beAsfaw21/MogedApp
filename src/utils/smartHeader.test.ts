import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialSmartHeaderState,
  DEFAULT_SMART_HEADER_CONFIG,
  stepSmartHeaderScroll,
} from './smartHeader.ts';

test('stays visible initially and near top of page', () => {
  let state = createInitialSmartHeaderState(0);
  assert.equal(state.visible, true);

  for (const y of [10, 30, 55, DEFAULT_SMART_HEADER_CONFIG.topAlwaysShowY]) {
    state = stepSmartHeaderScroll(state, { scrollY: y });
    assert.equal(state.visible, true, `expected header visible near top at y=${y}`);
  }
});

test('does not hide below hideAfterY even with downward travel', () => {
  let state = createInitialSmartHeaderState(0);
  state = stepSmartHeaderScroll(state, { scrollY: 95 });
  assert.equal(state.visible, true);

  state = stepSmartHeaderScroll(state, { scrollY: 110 });
  assert.equal(state.visible, true);
});

test('hides on sustained downward scroll past thresholds (including smooth 1px steps)', () => {
  let state = createInitialSmartHeaderState(0);
  for (let y = 1; y <= 140; y += 1) {
    state = stepSmartHeaderScroll(state, { scrollY: y });
  }
  assert.equal(state.visible, false);
});

test('reveals immediately when scrolling up beyond show threshold without reaching top', () => {
  let state = createInitialSmartHeaderState(0);
  state = stepSmartHeaderScroll(state, { scrollY: 600 });
  assert.equal(state.visible, false);

  // Small upward micro-jitter (below showThreshold=12) should not reveal
  state = stepSmartHeaderScroll(state, { scrollY: 594 });
  assert.equal(state.visible, false);

  // Intentional upward scroll (>= 12px total) reveals mid-page
  state = stepSmartHeaderScroll(state, { scrollY: 580 });
  assert.equal(state.visible, true);
});

test('ignores bidirectional trackpad jitter without flickering', () => {
  let state = createInitialSmartHeaderState(300);
  assert.equal(state.visible, true);

  // Jitter while visible
  const visibleJitter = [306, 301, 308, 302, 309, 303];
  for (const y of visibleJitter) {
    state = stepSmartHeaderScroll(state, { scrollY: y });
    assert.equal(state.visible, true, `expected no hide flicker at y=${y}`);
  }

  // Hide cleanly, then jitter while hidden
  state = stepSmartHeaderScroll(state, { scrollY: 420 });
  assert.equal(state.visible, false);

  const hiddenJitter = [416, 421, 417, 422, 418, 421];
  for (const y of hiddenJitter) {
    state = stepSmartHeaderScroll(state, { scrollY: y });
    assert.equal(state.visible, false, `expected no show flicker at y=${y}`);
  }
});

test('remains visible while user is interacting with the header', () => {
  let state = createInitialSmartHeaderState(0);
  state = stepSmartHeaderScroll(state, { scrollY: 500 });
  assert.equal(state.visible, false);

  // Interaction forces visible and prevents hiding on subsequent downward scroll
  state = stepSmartHeaderScroll(state, { scrollY: 500, isInteracting: true });
  assert.equal(state.visible, true);

  state = stepSmartHeaderScroll(state, { scrollY: 700, isInteracting: true });
  assert.equal(state.visible, true);

  // Once interaction ends, normal downward scroll hides it again
  state = stepSmartHeaderScroll(state, { scrollY: 740, isInteracting: false });
  assert.equal(state.visible, false);
});

test('guards against negative top overscroll and bottom maxScrollY overscroll bounce', () => {
  let state = createInitialSmartHeaderState(0);
  // Negative iOS/macOS top bounce
  state = stepSmartHeaderScroll(state, { scrollY: -24, maxScrollY: 1200 });
  assert.equal(state.visible, true);
  assert.equal(state.lastScrollY, 0);

  // Scroll near bottom, hide, then simulate rubber-band overscroll past maxScrollY and bounce back
  state = stepSmartHeaderScroll(state, { scrollY: 1200, maxScrollY: 1200 });
  assert.equal(state.visible, false);

  state = stepSmartHeaderScroll(state, { scrollY: 1235, maxScrollY: 1200 });
  assert.equal(state.visible, false);

  state = stepSmartHeaderScroll(state, { scrollY: 1200, maxScrollY: 1200 });
  assert.equal(state.visible, false);
});

test('tolerates 1-2px noise mid-gesture without losing momentum', () => {
  let state = createInitialSmartHeaderState(200);
  state = stepSmartHeaderScroll(state, { scrollY: 214 }); // +14
  state = stepSmartHeaderScroll(state, { scrollY: 213 }); // -1 noise
  state = stepSmartHeaderScroll(state, { scrollY: 225 }); // +12 -> net 25 >= 24
  assert.equal(state.visible, false);
});
