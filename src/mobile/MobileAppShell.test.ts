import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isExploreSubRoute, resolveMobileTab } from './MobileAppShell';

describe('MobileAppShell 4-tab routing', () => {
  it('maps every route to one of the 4 mobile bottom destinations: home, learn, media, explore', () => {
    assert.equal(resolveMobileTab('home'), 'home');
    assert.equal(resolveMobileTab('chapters'), 'learn');
    assert.equal(resolveMobileTab('chapter-detail'), 'learn');
    assert.equal(resolveMobileTab('media-lab'), 'media');
    assert.equal(resolveMobileTab('applications'), 'explore');
    assert.equal(resolveMobileTab('resources'), 'explore');
    assert.equal(resolveMobileTab('tradeoffs'), 'explore');
    assert.equal(resolveMobileTab('laboratory'), 'explore');
    assert.equal(resolveMobileTab('virtual-lab'), 'explore');
    assert.equal(resolveMobileTab('architecture'), 'explore');
  });

  it('identifies Explore menu destinations cleanly', () => {
    assert.equal(isExploreSubRoute('applications'), true);
    assert.equal(isExploreSubRoute('resources'), true);
    assert.equal(isExploreSubRoute('tradeoffs'), true);
    assert.equal(isExploreSubRoute('media-lab'), false);
    assert.equal(isExploreSubRoute('chapters'), false);
    assert.equal(isExploreSubRoute('home'), false);
  });
});
