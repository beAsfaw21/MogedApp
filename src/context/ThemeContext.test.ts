import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getChartPalette, resolveStoredTheme } from './ThemeContext';

describe('ThemeContext persistence & palettes', () => {
  it('defaults to dark mode when stored value is missing or invalid', () => {
    assert.equal(resolveStoredTheme(null), 'dark');
    assert.equal(resolveStoredTheme(undefined), 'dark');
    assert.equal(resolveStoredTheme(''), 'dark');
    assert.equal(resolveStoredTheme('solarized'), 'dark');
    assert.equal(resolveStoredTheme('LIGHT'), 'dark');
    assert.equal(resolveStoredTheme('dark'), 'dark');
    assert.equal(resolveStoredTheme('light'), 'light');
  });

  it('returns distinct, readable plotting palettes for dark and light themes', () => {
    const darkPalette = getChartPalette('dark');
    const lightPalette = getChartPalette('light');

    assert.equal(darkPalette.mode, 'dark');
    assert.equal(lightPalette.mode, 'light');
    assert.notEqual(darkPalette.plotBg, lightPalette.plotBg);
    assert.notEqual(darkPalette.tracePrimary, lightPalette.tracePrimary);
    assert.notEqual(darkPalette.textPrimary, lightPalette.textPrimary);
  });
});
