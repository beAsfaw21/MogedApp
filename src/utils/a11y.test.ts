import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeNextTrapIndex,
  computeRovingIndex,
  formatRouteAnnouncement,
  ROUTE_TITLES,
} from './a11y.ts';

test('computeNextTrapIndex wraps cleanly forward and backward', () => {
  assert.equal(computeNextTrapIndex(0, 4, false), 1);
  assert.equal(computeNextTrapIndex(3, 4, false), 0);
  assert.equal(computeNextTrapIndex(0, 4, true), 3);
  assert.equal(computeNextTrapIndex(2, 4, true), 1);
  assert.equal(computeNextTrapIndex(-1, 3, false), 0);
  assert.equal(computeNextTrapIndex(-1, 3, true), 2);
  assert.equal(computeNextTrapIndex(0, 0, false), -1);
});

test('computeRovingIndex handles horizontal, vertical, Home, End, and ignores unrelated keys', () => {
  assert.equal(computeRovingIndex(0, 3, 'ArrowRight', 'horizontal'), 1);
  assert.equal(computeRovingIndex(2, 3, 'ArrowRight', 'horizontal'), 0);
  assert.equal(computeRovingIndex(0, 3, 'ArrowLeft', 'horizontal'), 2);
  assert.equal(computeRovingIndex(1, 3, 'ArrowDown', 'horizontal'), null);

  assert.equal(computeRovingIndex(0, 4, 'ArrowDown', 'vertical'), 1);
  assert.equal(computeRovingIndex(0, 4, 'ArrowUp', 'vertical'), 3);
  assert.equal(computeRovingIndex(1, 4, 'ArrowRight', 'vertical'), null);

  assert.equal(computeRovingIndex(2, 5, 'Home', 'horizontal'), 0);
  assert.equal(computeRovingIndex(2, 5, 'End', 'horizontal'), 4);
  assert.equal(computeRovingIndex(1, 5, 'Enter', 'horizontal'), null);
  assert.equal(computeRovingIndex(0, 0, 'ArrowRight', 'horizontal'), null);
});

test('formatRouteAnnouncement maps all primary app routes and optional detail', () => {
  for (const route of Object.keys(ROUTE_TITLES)) {
    const msg = formatRouteAnnouncement(route);
    assert.ok(msg.startsWith('Navigated to '));
    assert.ok(msg.includes(ROUTE_TITLES[route]));
  }
  assert.equal(
    formatRouteAnnouncement('laboratory', 'Wideband FM Broadcast'),
    'Navigated to Interactive Laboratory: Wideband FM Broadcast'
  );
});
