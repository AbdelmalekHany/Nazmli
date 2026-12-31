import test from 'node:test';
import assert from 'node:assert/strict';
import { getBackgroundPreviewStyle, getCanvasBackgroundStyle } from './backgroundStyles';
import { resolveThemeTokens } from './theme';
import type { BackgroundStyle, PatternIntensity, ThemeMode } from '../types/nazmli';

const ALL_STYLES: BackgroundStyle[] = [
  'geometric',
  'moving-glow',
  'soft-glow',
  'dots',
  'grid',
  'waves',
  'constellation',
  'lattice',
  'rings',
  'plain',
];

const INTENSITIES: PatternIntensity[] = ['subtle', 'medium', 'vivid'];
const THEMES: ThemeMode[] = ['dark', 'light'];

test('all 10 background styles produce valid SVG-safe CSS layers in dark and light themes', () => {
  for (const theme of THEMES) {
    const tokens = resolveThemeTokens({
      theme,
      bgColor: theme === 'dark' ? '#071310' : '#F2F9F6',
      accentColor: '#36CE8F',
      secondaryColorMode: 'auto',
      secondaryColor: '#E6C37A',
    });

    for (const bgStyle of ALL_STYLES) {
      for (const patternIntensity of INTENSITIES) {
        const canvas = getCanvasBackgroundStyle({ bgStyle, patternIntensity, theme, tokens });
        const preview = getBackgroundPreviewStyle({ bgStyle, patternIntensity, theme, tokens });

        for (const styleObj of [canvas, preview]) {
          assert.ok(typeof styleObj.backgroundImage === 'string' && styleObj.backgroundImage.length > 0);
          assert.ok(typeof styleObj.backgroundSize === 'string' && styleObj.backgroundSize.length > 0);
          // Ensure no raw '#' leaks inside SVG data URLs (must be %23)
          if (styleObj.backgroundImage.includes('data:image/svg+xml')) {
            const svgSegments = styleObj.backgroundImage.match(/data:image\/svg\+xml[^")]+/g) ?? [];
            assert.ok(svgSegments.length > 0);
            for (const segment of svgSegments) {
              assert.equal(segment.includes('#'), false, `Raw # found in ${bgStyle} SVG data URL`);
            }
          }
        }
      }
    }
  }
});

test('purple and violet accents resolve to warm gold companion instead of green', () => {
  const darkPurple = resolveThemeTokens({
    theme: 'dark',
    bgColor: '#15101C',
    accentColor: '#B297F5',
    secondaryColorMode: 'auto',
  });
  const lightPurple = resolveThemeTokens({
    theme: 'light',
    bgColor: '#FAF8F3',
    accentColor: '#B297F5',
    secondaryColorMode: 'auto',
  });
  const customViolet = resolveThemeTokens({
    theme: 'dark',
    bgColor: '#111113',
    accentColor: '#9333EA',
    secondaryColorMode: 'auto',
  });

  assert.equal(darkPurple.gold, '#E6C37A');
  assert.notEqual(darkPurple.gold, '#54D1BE');
  assert.notEqual(lightPurple.gold, '#0D7064');
  assert.equal(customViolet.gold, '#E6C37A');
});
